#!/usr/bin/env node
// tools/career/drill_proof.mjs — 훈련장 종목의 규칙 · 메달 · 상 (docs/GROW_SPEC.md 4장 · 문 G16). 담당 다.
//
//   node tools/career/drill_proof.mjs [--only d_aim,d_wall] [--level 4]      규칙: 제한 시간에 끝남 · 씨앗과 입력이 같으면 점수가 같음 · 규칙이 저장을 고치지 않음 · 상의 셈
//   node tools/career/drill_proof.mjs --medal [--n 40] [--from 1] [--out f.json]    메달 (from 첫 씨앗: 정한 메달은 쓰지 않은 씨앗으로 다시 본다. out 점수를 모두 적는다): 사람 대신 셋(HANDS)이 진짜 입력 처리(sim/input.js)로 종목마다 n 판. 동 = 서툰 대신의 가운데, 은 = 보통의 가운데, 금 = 능숙한 대신이 열에 셋 넘는 점수 (4.5). 빈 틀 (다)
//
// 나무의 스위치와 상관없이 grow 의 판에서 돈다. --level 4 는 11.0 의 여섯 종목만.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ship } from './ship_all.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
if (!process.env.SHIP_ALL) ship('grow');
await (await load('src/data/index.js')).loadData({ roster: JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8').replace(/^\uFEFF/, '')) });
const [D, SIM, S, T, L, M, G, GR, { CB }] = await Promise.all(['src/ui/drills.js', 'src/sim/index.js', 'src/career/state.js', 'src/career/transfer.js', 'src/data/career/leagues.js', 'src/career/match.js', 'src/career/gen.js', 'src/career/growth.js', 'src/data/career/career_balance.js'].map(load));
/** 사람 대신 셋: 늦게 보는 틱 · 게이지가 어긋나는 폭 · 방향을 고치는 틱 (humanplay.mjs 의 모형과 같은 말) */
export const HANDS = { weak: { reaction: [20, 32], gaugeSd: 8, steerEvery: [12, 20] }, plain: { reaction: [12, 18], gaugeSd: 3, steerEvery: [7, 11] }, good: { reaction: [8, 12], gaugeSd: 2, steerEvery: [4, 7] } };
let bad = 0, n = 0;
const ok = (id, pass, text) => { n += 1; if (!pass) bad += 1; console.log(`${pass ? 'ok  ' : 'FAIL'} ${id}  ${text}`); };

const d0 = S.presetDraft('striker'); d0.name = '가온'; d0.nameEn = 'GAON';
// --doc 저장.json: 새 선수 대신 이 저장의 선수가 뛴다 (옛 판에서 이어 온 몸은 새 몸과 다르다)
const state = arg('doc', '') ? S.migrate(JSON.parse(fs.readFileSync(arg('doc', ''), 'utf8'))).doc : T.joinClub(S.createCareer(d0, 'drill'), L.clubsOf('kr_l6')[0]).state;
const base = () => { const { intent } = M.kickoff(state, { device: 'touch', plain: true, controlScheme: 'football', intro: false }); return { config: { ...intent.config, headless: true }, venue: intent.context.venue }; };
const Z = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, lob: false, through: false, switch: false, sprint: false, mod1: false, mod2: false };
/** 한 판. hand(match, run, t) → 명령. 화면(ui/screens/drill.js)과 같은 차례: sim.step 뒤에 stepRun. m0 을 주면 그 경기에서 이어서 '한 번 더' 를 뛴다 */
export function play(id, no, hand, m0 = null) {
  const m = m0 || SIM.createMatch(D.yardIntent(state, id, no, { ...base(), back: { me: G.MY_SLOT[state.me.role], career: state.seed, slot: 1 } }).config), run = D.newRun(id, no, !!m0), log = [];
  const top = 60 * (run.left / 60 + 20);
  let t = 0, laid = -1, live = -1;
  for (; t < top && run.status !== 'over'; t++) {
    SIM.step(m, [hand ? hand(m, run, t) : Z]);
    for (const e of D.stepRun(run, m, SIM)) log.push({ t, ...e });
    if (laid < 0 && run.laid && run.t > 0) laid = t;
    if (live < 0 && run.status === 'live') live = t;
  }
  return { run, ticks: t, log, m, laid, live };
}

// ── 사람 대신 (4.5) ─────────────────────────────────────────────────────────
// 화면에 보이는 것(run.look · 공 · 사람의 자리)만 늦게 읽고, 스틱과 단추의 명령만 낸다. 난수는 씨앗에서만 나온다. AI 의 판단은 쓰지 않는다.
function rngOf(seed) {
  let s = (seed >>> 0) || 1;
  const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { u, i: (a, b) => a + Math.floor(u() * (b - a + 1)), g: () => Math.sqrt(-2 * Math.log(Math.max(1e-9, u()))) * Math.cos(2 * Math.PI * u()) };
}
/** 솜씨마다의 버릇: sd 스틱의 어긋남(라디안) · one 바로 차기를 노리는 몫 · smart 더 나은 수를 고르는 몫 */
export const SKILL = { weak: { sd: 0.24, one: 0.15, smart: 0.1, sprint: 0.35 }, plain: { sd: 0.13, one: 0.55, smart: 0.4, sprint: 0.75 }, good: { sd: 0.08, one: 0.9, smart: 0.75, sprint: 1 } };
/** 솜씨 hand 의 손 하나 → (m, run, t) → 명령 */
export function makeHand(id, hand, seed) {
  const H = HANDS[hand], K = SKILL[hand], r = rngOf(seed * 7919 + hand.length * 104729 + 1), c = { ...Z }, S = { key: '', go: 0, until: 0, mx: 0, mz: 0, steer: 0, press: 0, len: 0, btn: '', mode: '' };
  const react = () => r.i(H.reaction[0], H.reaction[1]);
  const steer = (t, x, z, sharp = 1) => { if (t < S.steer) return; S.steer = t + r.i(H.steerEvery[0], H.steerEvery[1]); const l = Math.hypot(x, z); if (l < 0.05) { S.mx = S.mz = 0; return; } const a = Math.atan2(z, x) + r.g() * K.sd * sharp; S.mx = Math.cos(a); S.mz = Math.sin(a); };
  const tap = (t, btn, at, len) => { S.btn = btn; S.press = at; S.len = len; };
  /** 패스의 톡: 터치에서는 손가락을 뗄 때 나간다 (ui/touch.js 의 defer). at 에 닿고 4 ~ 7틱 뒤에 뗀다 */
  const lift = (at) => { S.btn = 'a'; S.press = at + r.i(4, 7); S.len = 1; };
  /** 새로 보이는 것이 있으면 늦게 알아챈다 */
  const seen = (key, t) => { if (S.key !== key) { S.key = key; S.go = t + react(); S.steer = 0; S.done = false; S.mode = ''; } return t >= S.go; };
  const lookOf = (run, name) => run.look.find((q) => q.name === name && q.on);
  return (m, run, t) => {
    Object.assign(c, Z);
    if (run.status !== 'live') { S.key = ''; S.btn = ''; return c; }
    const b = m.ball, me = m.players[run.me], mine = b.owner === run.me;
    if (id === 'd_aim') {
      const L = lookOf(run, 'cell');
      if (L && mine && seen(`${L.n}`, t) && !S.done) {
        const hi = L.y > 1.2, z = Math.sign(L.z); S.done = true;
        const a = r.u() < K.smart ? z * (0.95 + r.g() * K.sd) : Math.atan2(L.z - me.z, L.x - me.x) + r.g() * K.sd; S.mx = Math.cos(a); S.mz = Math.sin(a);      // 경기의 조준을 아는 손은 크게 꺾고, 나머지는 빛나는 칸을 곧게 가리킨다
        tap(t, 'b', t, Math.max(3, Math.round((hi ? 31 : 17) + r.g() * H.gaugeSd)));
      }
    } else if (id === 'd_slalom') {
      const L = lookOf(run, 'lit');
      if (L && seen(`${L.n}`, t)) S.gz = L.z, S.gx = L.x;
      const gx = S.gx ?? L.x, gz = S.gz ?? L.z, dx = gx - me.x, near = Math.abs(dx) < 1.2;
      steer(t, near ? Math.sign(dx || 1) : dx, near ? (gz - me.z) * 1.2 : gz - me.z);
      c.sprint = r.u() < 0 ? false : K.sprint >= 1 || (Math.floor(t / 50) % 4) / 4 < K.sprint;
      for (const q of run.pals) { const o = m.players[q]; if (mine && Math.hypot(o.x - me.x, o.z - me.z) < 2.2 && t > (S.dodge || 0) && r.u() < K.smart * 0.12) { S.dodge = t + 90; tap(t, 'c', t, 3); } }
      if (!mine) steer(t, b.x - me.x, b.z - me.z);
    } else if (id === 'd_wall') {
      const L = lookOf(run, 'litboard');
      if (L && seen(`${L.n}`, t)) { const a = Math.atan2(L.z - me.z, L.x - me.x) + 0; if (!S.done || t > S.redo) { S.done = true; S.redo = t + 60; const e = a + r.g() * K.sd; S.ax = Math.cos(e); S.az = Math.sin(e); S.one = r.u() < K.one; S.late = r.g() * H.gaugeSd * 0.8; S.sent = false; } }
      if (S.done) { S.mx = S.ax; S.mz = S.az; }
      if (S.done && !S.sent) {
        if (mine) { S.sent = true; lift(t + (S.one ? 0 : r.i(6, 26))); }      // one 이 아닌 손은 공을 세우고 본 다음에 찬다
        else if (S.one && b.mode === 'free') { const d = Math.hypot(b.x - me.x, b.z - me.z), v = Math.hypot(b.vx, b.vz) || 1, in_ = d / v * 60; if ((b.x - me.x) * b.vx + (b.z - me.z) * b.vz < 0 && in_ < 4 + S.late) { S.sent = true; lift(t); } }
      } else if (S.sent && mine && !S.btn && t > S.press + 18) S.sent = false;      // 너무 일찍 뗀 손은 다시 누른다
      if (!S.done) S.mx = S.mz = 0;
    } else if (id === 'd_steal') {
      const M = run.mem, foe = m.players[M.foe];
      if (mine) { if (seen(`won${M.k}`, t)) { steer(t, 6, -me.z * 0.3); c.sprint = r.u() < 2 && K.sprint > 0.3; } }
      else if (M.wait > 0 || M.home) { S.mx = S.mz = 0; }
      else if (seen(`foe${M.k}`, t)) {
        const own = b.owner === M.foe, tx = own ? foe.x - 0.9 : b.x, tz = own ? foe.z + foe.vz * 0.15 : b.z, d = Math.hypot(foe.x - me.x, foe.z - me.z), close = d < 3.2;
        steer(t, own && !close ? Math.max(-1, Math.min(tx - me.x, 1.5)) : tx - me.x, tz - me.z);
        c.sprint = !own || (d > 5 && K.sprint >= 1);      // 능숙한 사람은 마중을 나간다
        // 어깨치기(점수를 더 받는 길)는 끝까지 달리며 누른 태클이다
        if (S.how !== M.k) { S.how = M.k; S.barge = r.u() < K.smart; }
        if (S.barge && own && d < 5) c.sprint = true;
        const reach = S.barge ? 2.1 : hand === 'weak' ? 1.9 : 1.5;
        if (own && d < reach + r.g() * 0.25 && t > (S.hit || 0)) { S.hit = t + r.i(26, 44); const slide = !S.barge && r.u() < (hand === 'good' ? 0.1 : 0.45); tap(t, slide ? 'lob' : 'b', t + r.i(0, hand === 'weak' ? 8 : 3), 3); }
      }
    } else if (id === 'd_duel') {
      const M = run.mem, gk = m.players[5];
      if (mine && seen(`k${M.k}`, t)) {
        const dg = 24 - me.x, dk = Math.hypot(gk.x - me.x, gk.z - me.z);
        if (!S.mode) { S.mode = K.force || (r.u() < K.smart ? (r.u() < 0.6 + 0.4 * K.smart ? 'round' : 'chip') : 'shoot'); S.at = 9.5 + r.g() * 1.8; S.side = r.u() < 0.5 ? -1 : 1; S.round = S.chip = 0; }
        c.sprint = K.sprint > 0.5 && dg > (S.mode === 'chip' ? 11 : 9.5);
        const gone = me.x > gk.x + 0.2;
        if (S.mode === 'round') {
          // 가운데로 몰고 가서, 다가온 골키퍼를 비스듬히 앞으로 회피해 지나친 다음에 톡 넣는다
          if (!S.round) { steer(t, 24 - me.x, -me.z * 1.2); if (dk < 3 + r.g() * (hand === 'good' ? 0.3 : 0.6)) { S.round = t; const a = 0.65 + r.g() * K.sd; S.side = me.z >= gk.z ? 1 : -1; S.mx = Math.cos(a); S.mz = S.side * Math.sin(a); S.steer = t + 16; tap(t, 'c', t, 3); } }
          else if (t > S.round + 16 && !S.btn) { S.mx = 1; S.mz = S.side * 0.1; c.sprint = true; if (t > S.round + 21 && (gone || t > S.round + 34)) { const e = 0.7 + r.g() * K.sd; S.mx = Math.cos(e); S.mz = S.side * Math.sin(e); S.steer = t + 60; tap(t, 'b', t + r.i(0, 3), Math.max(3, Math.round(9 + r.g() * H.gaugeSd))); } }
        } else if (S.mode === 'chip') {
          // 15 m 앞에서 멈칫해 골키퍼를 끌어내고 머리 위로 넘긴다
          if (!S.chip) { if (me.x < 15.2) steer(t, 24 - me.x, -me.z); else S.mx = S.mz = 0; }
          if (!S.chip && ((dg < 9.5 && gk.x < 19.6 + r.g() * 0.4) || M.left < 90)) { const a = 0.8 + r.g() * K.sd; S.mx = Math.cos(a); S.mz = (gk.z > me.z ? -1 : 1) * Math.sin(a); S.steer = t + 60; S.chip = t + 40; tap(t, 'b', t, Math.max(6, Math.round(14 + r.g() * H.gaugeSd))); }
        } else {
          steer(t, 24 - me.x, -me.z * 0.7);
          if ((dg < S.at || dk < 3.2) && !S.btn) { const z = gk.z - me.z > 0.4 ? -1 : gk.z - me.z < -0.4 ? 1 : S.side, a = 0.9 * z; S.mx = Math.cos(a); S.mz = Math.sin(a); S.steer = t + 60; tap(t, 'b', t, Math.max(3, Math.round(26 + r.g() * H.gaugeSd))); }
        }
        if (S.chip > t) c.mod2 = true;
      } else if (!mine) { steer(t, b.x - me.x, b.z - me.z); if (M.wait > 0) S.btn = ''; }
    } else if (id === 'd_ring') {
      const W = lookOf(run, 'who'), hi = lookOf(run, 'ringhigh');
      if (W && mine && seen(`${W.n}`, t) && !S.done) {
        S.done = true;
        const a = Math.atan2(W.z - me.z, W.x - me.x) + r.g() * K.sd, wrong = r.u() < (hand === 'weak' ? 0.14 : hand === 'plain' ? 0.05 : 0.01); S.mx = Math.cos(a); S.mz = Math.sin(a);
        if (!!hi !== wrong) tap(t, 'lob', t + 15, r.i(3, 12)); else lift(t + r.i(1, 4));      // 터치의 로빙은 {A} 를 15틱 넘게 누른 뒤 뗀 것이다
      }
      if (!W) S.mx = S.mz = 0;
    } else if (id === 'd_volley') {
      // 고리가 금색이 되는 때를 어림해 슛을 누르고, 골키퍼에게서 먼 구석으로 스틱을 민다
      const q = b.mode === 'free' && b.pass && b.pass.kind === 'cross' && b.pass.to === run.me ? b.pass : null;
      if (q && seen(`x${q.tick}`, t)) {
        if (!S.done) { S.done = true; S.lead = 11 + r.g() * H.gaugeSd * 1.3; S.goal = (m.players[5].z > 0 ? -1 : 1) * (r.u() < K.smart ? 1 : r.u() < 0.5 ? 1 : -1); S.over = r.u() < K.smart; }      // over: 스틱을 뒤로 당겨 누운 채 찬다 (점수를 더 받는 길)
        const left = q.arrive - m.simTick;
        if (left > (S.over ? S.lead + 3 : 26)) { if (Math.hypot(q.tx - me.x, q.tz - me.z) < 0.4) S.mx = S.mz = 0; else steer(t, q.tx - me.x, q.tz - me.z); } else if (S.over) { S.mx = -1; S.mz = 0; } else { S.mx = 0.55; S.mz = 0.83 * S.goal; }
        if (left <= S.lead && !S.sent) { S.sent = true; tap(t, 'b', t, 4); }
      } else if (!q) { S.mx = S.mz = 0; S.sent = false; }
    } else if (id === 'd_save') {
      // 고리가 닫히는 때에 그쪽으로 몸을 던진다. 고리가 없으면(손이 아직 없는 나무) 가만히 있는다
      const g = m.core.gate, sh = b.mode === 'free' && b.shot && b.shot.team === 1 ? b.shot : null;
      S.mx = S.mz = 0;
      if (g && sh) {
        if (S.shot !== sh.tick) { S.shot = sh.tick; S.born = t; S.shut = -1; S.done = false; S.late = Math.round(r.g() * H.gaugeSd) + (hand === 'weak' ? 4 : hand === 'plain' ? 1 : 0); S.wrong = r.u() < (hand === 'weak' ? 0.16 : hand === 'plain' ? 0.06 : 0.02); S.see = react(); }
        if (g.ring && S.shut < 0 && g.k <= 0) S.shut = t;
        if (!S.done && S.shut >= 0 && t >= Math.max(S.born + S.see, S.shut + S.late)) { S.done = true; S.side = Math.abs(g.z - me.z) < 0.6 && !S.wrong ? 0 : (Math.sign(g.z - me.z) || 1) * (S.wrong ? -1 : 1); S.lean = t + 5; tap(t, 'b', t, 4); }
        if (S.done && t < S.lean) S.mz = S.side;
      }
    }
    c.mx = S.mx; c.mz = S.mz;
    if (S.btn && t >= S.press) { if (t < S.press + S.len) c[S.btn] = true; else if (t >= S.press + S.len + 2) S.btn = ''; }
    return c;
  };
}

/** 메달을 재는 셈: 동 = 서툰 대신의 가운데, 은 = 보통의 가운데, 금 = 능숙한 대신이 열에 셋 넘는 점수. 10점 단위로 내린다 */
const at = (list, f) => { const a = [...list].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(f * a.length))]; };
function medals(d, n) {
  const got = {}, from = Number(arg('from', 1)), out = arg('out', '');
  for (const h of Object.keys(HANDS)) { got[h] = []; for (let i = from; i < from + n; i++) { const p = play(d.id, i, makeHand(d.id, h, i)); got[h].push(p.run.score); } }
  if (out) fs.appendFileSync(out, JSON.stringify({ id: d.id, from, n, ...got }) + '\n');
  const ten = (v) => Math.floor(v / 10) * 10, want = [ten(at(got.weak, 0.5)), ten(at(got.plain, 0.5)), ten(at(got.good, 0.7))], share = (l, v) => Math.round(100 * l.filter((x) => x >= v).length / l.length);
  console.log(`     ${d.id}  서툰 ${at(got.weak, 0.1)} / ${at(got.weak, 0.5)} / ${at(got.weak, 0.9)}  보통 ${at(got.plain, 0.1)} / ${at(got.plain, 0.5)} / ${at(got.plain, 0.9)}  능숙 ${at(got.good, 0.1)} / ${at(got.good, 0.5)} / ${at(got.good, 0.9)}  → 메달 ${want.join(' / ')} (지금 ${d.medal.join(' / ')})`);
  const gold = share(got.good, d.medal[2]), bronze = share(got.weak, d.medal[0]), silver = share(got.plain, d.medal[1]);
  ok('G16', bronze >= 40 && bronze <= 60, `${d.id}: 서툰 대신의 동메달 ${bronze}% (50 ± 10)`);
  ok('G16', gold >= 22 && gold <= 38, `${d.id}: 능숙한 대신의 금메달 ${gold}% (30 ± 8), 보통의 은메달 ${silver}%`);
  return want;
}

const only = arg('only', '').split(',').filter(Boolean), list = D.drillList(Number(arg('level', 5))).filter((d) => !only.length || only.includes(d.id));
if (process.argv.includes('--show')) {
  const h = arg('hand', 'plain'), no = Number(arg('no', 1));
  for (const d of list) { const p = play(d.id, no, makeHand(d.id, h, no)); console.log(d.id, h, 'score', p.run.score, 'hits', p.run.hits, 'best', p.run.best, 'live', p.live, 'end', p.ticks); console.log(p.log.map((e) => `${((e.t - p.live) / 60).toFixed(1)}:${e.kind}${e.pts || ''}`).join(' ')); }
} else if (process.argv.includes('--medal')) for (const d of list) medals(d, Number(arg('n', 40)));
else for (const d of list) {
  const was = JSON.stringify(state), rnd = (m, run, t) => ({ ...Z, mx: Math.sin(t / 37), mz: Math.cos(t / 23), a: t % 41 < 3, b: t % 67 < 14, c: t % 97 < 3, sprint: t % 200 < 90 }), a = play(d.id, 1, rnd), b = play(d.id, 1, rnd);
  ok('G16', a.run.status === 'over' && a.ticks <= (d.sec + 6) * 60, `${d.id}: 제한 시간 ${d.sec}초에 끝난다 (${a.run.status === 'over' ? (a.ticks / 60).toFixed(1) + '초' : '끝나지 않는다'})`);
  ok('G16', a.run.score === b.run.score && JSON.stringify(a.log) === JSON.stringify(b.log), `${d.id}: 씨앗과 입력이 같으면 점수가 같다 (${a.run.score})`);
  const c = play(d.id, 2, rnd, a.m), foe = c.m.players.some((p) => p.state === 'out');
  ok('G16', c.live >= 0 && c.live <= 60 && c.run.status === 'over' && !foe, `${d.id}: 한 번 더: 같은 경기에서 ${c.live}틱 뒤에 다시 뛴다 (60 까지)`);
  ok('G16', JSON.stringify(state) === was, `${d.id}: 그만둔 판은 저장을 한 글자도 바꾸지 않는다`);
  // 상 (4.3): 메달마다 막대, 경기와 경기 사이에 30 까지, 코인은 종목마다 평생 30 까지
  let s = state; const got = [];
  for (const p of [0, ...d.medal, d.medal[2]]) { const r = GR.handTrain(s, d.id, p); s = r.state; got.push([r.medal, r.gain, r.coin]); }
  ok('G16', JSON.stringify(got) === JSON.stringify([[0, 0, 0], [1, 10, 10], [2, 10, 10], [3, 10, 10], [3, 0, 0]]) && s.train.hand === CB.hand.cap, `${d.id}: 상은 막대 ${s.train.hand}, 코인 ${s.wallet.coin - state.wallet.coin} (${JSON.stringify(got)})`);
}
// 저장 견본: 골키퍼와 필살기를 배운 사람도 여덟 종목이 다 열린다 (자리를 바꾸면 그 역할이 쓸 수 없는 필살기가 남아 경기가 열리지 않았다: YARD-1)
if (!process.argv.includes('--show') && !process.argv.includes('--medal')) {
  const SE = await load('src/career/season.js'), dir = path.join(ROOT, 'tools/career/saves'), fail = []; let open = 0, who = 0;
  for (const f of ['t7', 't72', 't8', 't9', 't90', 't10']) for (const [k, doc] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f + '.json'), 'utf8')))) {
    const st = S.migrate(JSON.parse(JSON.stringify(doc))).doc;
    if (!st.club) continue;
    const s0 = SE.seasonOver(st) ? { ...st, season: { ...st.season, round: 0 } } : st, { intent } = M.kickoff(s0, { device: 'touch', plain: true, controlScheme: 'football', intro: false }), mine = intent.config.home.lineup[intent.config.options.mySlot | 0];
    if (st.me.role !== 'GK' && !Object.values(mine.specials || {}).some(Boolean)) continue;
    who += 1;
    for (const id of Object.keys(D.DRILLS)) try {
      const m = SIM.createMatch(D.yardIntent(st, id, 0, { config: { ...intent.config, headless: true }, venue: {}, back: {} }).config), run = D.newRun(id);
      for (let i = 0; i < 300 && !run.laid; i++) { SIM.step(m, [Z]); D.stepRun(run, m, SIM); }
      if (!run.laid) throw new Error('놓이지 않음');
      open += 1;
    } catch (err) { fail.push(`${f}.${k} ${id}: ${String(err.message).slice(0, 80)}`); }
  }
  ok('G16', who > 0 && !fail.length, `저장 견본 ${who}명(골키퍼 · 필살기를 배운 사람)의 종목이 다 열린다 (${open}${fail.length ? ', 안 열림 ' + fail.length + ': ' + fail[0] : ''})`);
}
// 옛 저장의 선수로 모든 종목이 열린다: 필살기를 하나 · 둘 · 셋 든 필드 선수가 골문에 서고, 골키퍼가 필드에 선다. 다른 칸에 서는 종목은 필살기를 들고 가지 않는다 (남의 자리의 필살기는 경기가 거절한다)
if (!process.argv.includes('--show') && !process.argv.includes('--medal')) {
  const wrong = [], seen = {}, SE = await load('src/career/season.js'); let k = 0;
  for (const f of ['t6', 't9', 't10', 'next2']) for (const [name, d] of Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, `tools/career/saves/${f}.json`), 'utf8')))) {
    const st = S.migrate(d).doc; if (!st.club) continue;
    const { intent } = M.kickoff(SE.seasonOver(st) ? { ...st, season: { ...st.season, end: null, round: 0 } } : st, { device: 'touch', plain: true, controlScheme: 'football', intro: false }), mine = intent.config.options.mySlot | 0, sp = Object.values(intent.config.home.lineup[mine].specials || {}).filter(Boolean).length;
    for (const { id } of list) try {
      const c = D.yardIntent(st, id, 1, { config: { ...intent.config, headless: true }, venue: intent.context.venue, back: { me: G.MY_SLOT[st.me.role], career: st.seed, slot: 1 } }).config, m = SIM.createMatch(c), r = D.newRun(id, 1), q = m.players[c.options.mySlot]; k += 1;
      for (let i = 0; i < 200; i++) { SIM.step(m, [Z]); D.stepRun(r, m, SIM); }
      if (!r.laid || r.status !== 'live') throw new Error('시작하지 않는다');
      if (c.options.mySlot !== mine && (Object.keys(c.home.lineup[c.options.mySlot].specials).length || c.home.lineup[c.options.mySlot].name !== st.me.name)) throw new Error('다른 칸에 필살기를 들고 섰다');
      if (q.id === undefined) throw new Error('내가 없다');
      const key = `${st.me.role === 'GK' ? 'GK' : '필드'} ${sp}개`; seen[key] = (seen[key] || 0) + 1;
    } catch (e) { wrong.push(`${f} ${name} ${id}: ${e.message.split('\n')[0].slice(0, 90)}`); }
  }
  ok('G16', !wrong.length && k > 0, `옛 저장의 선수로 ${k}판이 열리고 시작한다 (필살기의 수: ${Object.entries(seen).map(([a, b]) => `${a} ${b}판`).join(' · ')})${wrong.length ? ': ' + wrong.length + ' ' + wrong.slice(0, 4).join(' | ') : ''}`);
}
console.log(`drill_proof: ${n - bad} of ${n}`);
process.exit(bad ? 1 : 0);
