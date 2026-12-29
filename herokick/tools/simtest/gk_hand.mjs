#!/usr/bin/env node
// tools/simtest/gk_hand.mjs — 골키퍼의 손의 장면(docs/GROW_SPEC.md 5장 · 문 G19)과 골키퍼를 모는 사람 대신. 담당 라.
//
//   node tools/simtest/gk_hand.mjs [--n 2400] [--part rules|grade|same|skill] [--seed 1] [--json 파일]
//     rules  넘겨받기 · 돌려주기 · 버리는 스틱 · 전환 단추 · 자동 전환 끔 (5.2), 던지기 · 차기 · 나가기 (5.3)
//     grade  누른 틱마다의 등급과 막은 비율 (5.4), 반대쪽은 정말로 먹힌다, 느낌표 · 고리 · 짧은 느림 (5.5)
//     same   손을 놓으면 지금의 AI 와 같은 비율로 막는다 (골키퍼를 넘겨받지 않는 같은 경기와 한 슛씩 견준다)
//     skill  문 G19 의 첫째 (5.11 의 1): 능숙 - 보통 > 12%p, 보통 ≥ 가만히. n = 종목 d_save 와 같은 설정의 슛 (모형마다)
//   문 G19 의 둘째 (5.11 의 2): 골키퍼 커리어의 경기에서 골문의 순간을 센다 (--n 1 = 60판. 사람 대신은 human_setup.mjs 의 것):
//     SHIP_ALL=gk node --import ./tools/career/ship_all.mjs tools/simtest/humanplay.mjs --only MATCH --setup tools/simtest/gk_hand.mjs --role GK --tier 0 --model plain|weak --n 1 [--json 파일]
//   keeperHand(m, hands, r, model)                  humanplay.mjs 가 부른다: 넘겨받는 경기(core.mineGK)에서 조종 선수가 골키퍼인 틱의 손 → () => 이 틱을 맡았는가
//   keeperWatch()                                   한 경기의 골문의 순간을 센다: .see(m, evs) 틱마다 · .done(m) → 표의 한 줄
//
// KEEPER 는 12.3 의 가정이다 (사람을 잰 값이 아니다): late 가장 좋은 때보다 늦는 틱 (가운데 값), wrong 반대쪽으로 던지는 비율.
//   spread 그 둘레의 흔들림 (±틱, 고르게): 언제나 정확히 9틱 늦는 사람은 없고, 등급의 경계(9 · 15)에 붙은 값 하나로는 등급의 뜻을 잴 수 없다.
//   react 고리가 뜬 뒤 손이 움직이기까지 (5.5 의 0.25 ~ 0.35초): 가까운 슛은 가장 좋은 때가 벌써 지나 있으므로 이것이 바닥이 된다. hold 공을 든 뒤 던지기까지.
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BALANCE, loadData } from '../../src/data/index.js';

export const KEEPER = {
  weak: { late: 22, wrong: 0.25, spread: 8, react: 21, hold: 50, out: 0 },
  normal: { late: 14, wrong: 0.1, spread: 6, react: 18, hold: 38, out: 5 },
  plain: { late: 9, wrong: 0.03, spread: 5, react: 15, hold: 26, out: 6 },          // plain = 능숙 (human_setup.mjs 의 --model 과 같은 이름)
  ace: { late: 0, wrong: 0, spread: 3, react: 15, hold: 20, out: 6 },                // 가장 잘하는 손: 완벽이 닿을 수 있는 곳에 있는가를 볼 때만
};

/** 종목 d_save 의 슛 (4.7.8): 상대 넷이 이 거리의 반원에서, 넷에 셋은 구석(corner m 밖)으로, 딱 맞게 찬 슛의 세기로 (약한 슛은 가만히 있어도 다 막힌다: --part scan) */
export const YARD = { dist: [10, 13], corner: 1.8, charge: [0.8, 0.9] };

const L = 24, hyp = Math.hypot;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };

/** 골키퍼를 쥔 사람의 머리: 화면에 보이는 것(core.gate 의 느낌표와 고리, 선수의 자리)만 본다. → { mx, mz, a, b } 세계 방향의 스틱과 단추, 골키퍼를 쥐고 있지 않으면 null. rnd() = [0, 1) */
export function keeperMind(m, rnd, model = 'plain') {
  const K = KEEPER[model] || KEEPER.plain;
  const S = { shot: -1, seen: 0, shut: -1, late: 0, wrong: false, done: false, one: 0, hold: 0, out: null };
  const out = { mx: 0, mz: 0, a: false, b: false };
  return () => {
    const c = m.teams[0].ctrl;
    if (c < 0 || !m.players[c].isGK) { S.one = 0; S.hold = 0; return null; }
    const gk = m.players[c], b = m.ball, g = m.core.gate;
    out.mx = 0; out.mz = 0; out.a = false; out.b = false;
    if (gk.state === 'gkHold') {                                                   // 막은 뒤: 비어 있는 동료 쪽으로 스틱을 밀고 던진다. 없으면 길게
      S.hold += 1;
      if (S.hold < K.hold) return out;
      let best = null, bs = -99;
      for (let i = 1; i < 5; i++) {
        const q = m.players[i]; if (q.state === 'out') continue;
        const d = hyp(q.x - gk.x, q.z - gk.z); let near = 99;
        for (let j = 5; j < 10; j++) near = Math.min(near, hyp(m.players[j].x - q.x, m.players[j].z - q.z));
        if (d > 16 || near < 3.5) continue;
        const s = Math.min(near, 8) + (q.x - gk.x) * 0.2;
        if (s > bs) { bs = s; best = q; }
      }
      if (best) { const d = hyp(best.x - gk.x, best.z - gk.z) || 1; out.mx = (best.x - gk.x) / d; out.mz = (best.z - gk.z) / d; out.a = S.hold < K.hold + 4; } else { out.mx = 1; out.b = S.hold < K.hold + 4; }
      if (S.hold > K.hold + 12) S.hold = 0;
      return out;
    }
    S.hold = 0;
    const s = b.mode === 'free' && b.shot && b.shot.team === 1 ? b.shot : null;
    if (s && (g.ring || S.shot === s.tick)) {                                         // 공이 난다: 고리가 닫힐 때를 기다렸다가 누른다
      if (S.shot !== s.tick) { S.shot = s.tick; S.seen = m.tick; S.shut = -1; S.done = false; S.late = K.late + Math.round((rnd() * 2 - 1) * K.spread); S.wrong = rnd() < K.wrong; }
      if (S.shut < 0 && g.k <= 0) S.shut = m.tick;
      const go = S.shut >= 0 && m.tick >= Math.max(S.seen + K.react, S.shut + S.late);
      if (go && !S.done) {
        const side = Math.sign(g.z - gk.z) || 1;
        out.mz = Math.abs(g.z - gk.z) < 0.6 && !S.wrong ? 0 : S.wrong ? -side : side;
        out.b = true;
        if (m.tick > Math.max(S.seen + K.react, S.shut + S.late) + 2) S.done = true;
      }
      return out;
    }
    const o = b.mode === 'owned' && b.owner >= 5 ? m.players[b.owner] : null;         // 1대1: 가까워지면 달려 나가 덮친다. 모으기 시작하면 멈추고 기다린다
    if (o && o.state !== 'charge' && o.state !== 'kick' && K.out && hyp(b.x - gk.x, b.z - gk.z) < K.out) { S.one += 1; out.a = S.one > K.react; } else S.one = 0;
    return out;
  };
}

/** hands = humanplay.mjs 의 손(stick(k) · press(글쇠, 틱)), r = 그 도구의 난수. 축구 조작의 글쇠: KeyS 패스(나가기 · 던지기), KeyD 슛(몸 던지기 · 길게 차기) */
export function keeperHand(m, hands, r, model = 'plain') {
  const yaw = arg('frame', 'camera') === 'camera' ? (m.teams[0].dir * (BALANCE.camera.views[arg('view', 'diagonal')].yawDeg || 0) * Math.PI) / 180 : 0;          // 화면이 돌아간 각 (humanplay.mjs 의 pickK 와 같다)
  const mind = keeperMind(m, () => r.f(0, 1), model);
  let a = false;
  return () => {
    const o = mind();
    if (!o) { if (a) { hands.set('KeyS', false); a = false; } return false; }
    const psi = Math.atan2(o.mz, o.mx) - yaw;
    hands.stick(o.mx || o.mz ? ((Math.round(psi / (Math.PI / 4)) % 8) + 8) % 8 : -1);
    if (o.a !== a) { hands.set('KeyS', o.a); a = o.a; }
    if (o.b && !hands.busy('KeyD')) hands.press('KeyD', 4);
    return true;
  };
}

/** 한 경기의 골문의 순간 (5.11 의 2): n 넘어온 횟수 · keep 골키퍼로 있던 틱 · play 경기의 틱 · first 넘어온 때부터 첫 결정까지 · empty 슛도 결정도 없이 끝난 넘김 · flip 20초에 조종이 바뀐 횟수의 가장 큰 값 */
export function keeperWatch() {
  const A = { n: 0, keep: 0, play: 0, first: [], empty: 0, why: {}, dive: {}, saves: 0, shots: 0, conc: 0, turns: [], emptyWhy: {}, live: 0, mine: 0 };
  let cur = null, last = -1, fly = null;
  const end = () => { if (!cur) return; if (cur.first < 0 && !cur.shot) { A.empty += 1; A.emptyWhy[cur.why] = (A.emptyWhy[cur.why] || 0) + 1; } if (cur.first >= 0) A.first.push(cur.first); cur = null; };
  return {
    A,
    see(m, evs) {
      const h = m.core.gkh; if (!h) return;
      for (const e of evs) {
        if (e.type === 'shot' && e.team === 1) { A.shots += 1; if (cur) cur.shot = true; if (e.onTarget) { fly = { on: false }; A.live += 1; } }
        else if (e.type === 'special' && e.by >= 5 && cur) cur.shot = true;
        else if (e.type === 'save' && e.gk === 0) A.saves += 1;
        else if (e.type === 'goal' && e.team === 1) A.conc += 1;
      }
      if (m.phase !== 'play') { if (cur && !h.on) end(); return; }
      A.play += 1;
      const on = h.on && m.teams[0].ctrl === 0;
      if (on) A.keep += 1;
      if (fly) { if (on && !fly.on) { fly.on = true; A.mine += 1; } if (!m.ball.shot) fly = null; }
      if (on && !cur) { cur = { t: A.play, first: -1, shot: !!m.ball.shot || m.ball.mode === 'special', why: h.why, dive: h.n.dive, out: 0 }; A.n += 1; A.why[h.why] = (A.why[h.why] || 0) + 1; A.turns.push(A.play); }
      else if (!on && cur) end();
      if (cur && cur.first < 0) {
        const gk = m.players[0];
        if (h.n.dive > cur.dive || h.a || (gk.state === 'kick' && gk.act && gk.act.mine)) cur.first = A.play - cur.t;
      }
      if (h.grAt !== last && h.gr) { last = h.grAt; A.dive[h.gr] = (A.dive[h.gr] || 0) + 1; }
    },
    done(m) { end(); let flip = 0; for (let i = 0; i < A.turns.length; i++) { let k = 0; while (i + k < A.turns.length && A.turns[i + k] - A.turns[i] <= 1200) k += 1; flip = Math.max(flip, k * 2); } delete A.turns; return { ...A, flip, hand: { ...(m.core.gkh ? m.core.gkh.n : {}) } }; },
  };
}

const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const mid = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const sumOf = (list, f) => { const o = {}; for (const x of list) for (const [k, v] of Object.entries(f(x))) o[k] = (o[k] || 0) + v; return o; };

/** 문 G19 의 둘째: 판들의 셈(keeperWatch) → 표와 네 줄의 문. → 모두 넘었는가 */
export function keeperTable(list) {
  const n = list.length, S = (f) => list.reduce((a, x) => a + f(x), 0), play = S((x) => x.play), min = play / 3600, takes = S((x) => x.n), first = list.flatMap((x) => x.first), empty = S((x) => x.empty);
  console.log(`\n  골키퍼의 손 ${n}판 (${f2(min)}분): 넘어옴 ${takes} ${JSON.stringify(sumOf(list, (x) => x.why))} · 던진 몸 ${JSON.stringify(sumOf(list, (x) => x.dive))} · 한 일 ${JSON.stringify(sumOf(list, (x) => x.hand))}`);
  console.log(`  상대 슛 1분에 ${f2(S((x) => x.shots) / min)} · 선방 ${f2(S((x) => x.saves) / min)} · 내준 골 ${f2(S((x) => x.conc) / min)} (막은 비율 ${f2(S((x) => x.saves) / Math.max(1, S((x) => x.saves + x.conc)))}) · 유효 슛 가운데 골키퍼로 맞은 것 ${S((x) => x.mine)}/${S((x) => x.live)} · 헛넘김의 까닭 ${JSON.stringify(sumOf(list, (x) => x.emptyWhy))} · 20초에 조종이 가장 많이 바뀐 판의 가운데 값 ${mid(list.map((x) => x.flip))}번`);
  const per = (k, c) => f2((100 * list.filter((x) => (x.hand[k] || 0) >= c).length) / n);
  console.log(`  미션의 달성률: 딱 맞는 때 1번 ${per('fine', 1)}% · 2번 ${per('fine', 2)}% · 내 손에서 시작한 골 1번 ${per('start', 1)}% · 나가서 덮침 1번 ${per('out', 1)}%`);
  const G = [[takes / min > 1.5, `골문의 순간 1분에 ${f2(takes / min)}번 (1.5 넘게)`], [S((x) => x.keep) / play <= 0.2, `골키퍼로 있는 시간 ${f2((100 * S((x) => x.keep)) / play)}% (20 까지)`],
    [mid(first) <= 120, `넘어온 때부터 첫 결정까지 가운데 값 ${f2(mid(first) / 60)}초 (2 까지, ${first.length}번)`], [empty / Math.max(1, takes) < 0.3, `슛도 결정도 없이 끝난 넘김 ${f2((100 * empty) / Math.max(1, takes))}% (30 아래)`]];
  for (const [ok, t] of G) console.log(`${ok ? '  ok ' : 'FAIL '} G19-2 ${t}`);
  return G.every((g) => g[0]);
}

// humanplay.mjs --setup tools/simtest/gk_hand.mjs : human_setup.mjs 를 그대로 쓰면서 골문의 순간을 함께 센다
export let HUMAN, config, watch, done, report;
if (process.argv.includes('--setup') && path.basename(process.argv[process.argv.indexOf('--setup') + 1] || '') === 'gk_hand.mjs') {
  const H = await import('../career/human_setup.mjs'); let W = null;
  HUMAN = H.HUMAN; config = (...a) => { W = keeperWatch(); return H.config(...a); }; watch = (m, evs) => { W.see(m, evs); H.watch(m, evs); }; done = (m) => { const gk = W.done(m); return { ...H.done(m), gk }; };
  report = (list) => { H.report(list); keeperTable(list.map((x) => x.gk)); };
}

// ── 여기부터 장면 ──────────────────────────────────────────────────────────────

async function main() {
  const ROOT = '../../';
  const [SIM, S, T, M, LG] = await Promise.all(['src/sim/index.js', 'src/career/state.js', 'src/career/transfer.js', 'src/career/match.js', 'src/data/career/leagues.js'].map((p) => import(ROOT + p)));
  await loadData();
  const N = Number(arg('n', 2400)), SEED = Number(arg('seed', 1)), PART = arg('part', 'all');
  const out = []; let bad = 0;
  const say = (ok, text) => { if (!ok) bad += 1; out.push(ok); console.log(`${ok ? '  ok ' : 'FAIL '} ${text}`); };
  const rng = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  const state = T.joinClub(S.createCareer(d, 'gk.hand'), LG.clubsOf('kr_l6')[0]).state;
  const base = M.kickoff(state, { device: 'kb', intro: false }).intent.config;
  /** 종목 d_save 의 설정 (4.7.8): 내 정의가 칸 0, 본래의 골키퍼는 내 칸으로. 필드 선수의 골키퍼 능력은 6, body 는 뗀다 */
  function yard(seed, keeper = true) {
    const c = structuredClone(base), my = c.options.mySlot, L0 = c.home.lineup, me = { ...L0[my], stats: { ...L0[my].stats, defense: 6 } };
    const role = me.role; delete me.body; L0[my] = { ...L0[0], role }; L0[0] = { ...me, role: 'GK' };
    const o = { ...c.options, autoSwitch: 'assist', intro: false }; delete o.mySlot; if (keeper) o.keeper = true;
    return { ...c, seed, mode: 'practice', difficulty: ['normal', 'normal'], practice: { infiniteKi: false, dummy: 'still', noClock: true, noGoal: true }, options: o, headless: true, debug: true, controlScheme: 'football' };
  }
  const EMPTY = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, sprint: false, mod2: false, lob: false, through: false, switch: false };
  const cmd = (o) => ({ ...EMPTY, ...o });
  const newYard = (seed, keeper) => { const m = SIM.createMatch(yard(seed, keeper)); for (let i = 0; i < 400 && m.phase !== 'play'; i++) SIM.step(m, [cmd()]); if (m.phase !== 'play') throw new Error('no play: ' + m.phase); return m; };

  /**
   * 슛 하나: 상대 넷이 반원으로 서서 하나가 찬다. hand(m, t) → 그 틱의 cmd (null 이면 손을 놓음). → { out: 'save' | 'goal' | 'off', kind, gr, off, corner, dist }
   */
  function shoot(sc, hand, keeper = true) {
    const m = newYard(sc.seed, keeper);
    const put = (id, x, z, yaw) => SIM.debugScenario(m, { type: 'place', player: id, x, z, yaw, fresh: true });
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.52; put(6 + i, -L + Math.cos(a) * sc.dist, Math.sin(a) * sc.dist, Math.atan2(-Math.cos(a), -Math.sin(a))); }
    for (let i = 1; i < 5; i++) put(i, -L + 6 + i, i % 2 ? 13 : -13, Math.PI / 2);
    put(5, L - 1.5, 0, -Math.PI / 2); put(0, -L + 1.8, 0, Math.PI / 2);
    const by = 6 + sc.who;
    SIM.debugScenario(m, { type: 'give', player: by });
    const mind = typeof hand === 'string' && hand !== 'still' ? keeperMind(m, rng(sc.seed * 7 + 3), hand) : null;
    const R = { out: 'off', kind: '', gr: '', off: 0, tz: sc.tz, dist: sc.dist, ring: 0, warn: 0, slow: 0, t: -1 };
    for (let t = 0; t < 240; t++) {
      if (t === 24) SIM.debugScenario(m, { type: 'shot', player: by, charge: sc.charge, tz: sc.tz });
      const o = mind ? mind() : typeof hand === 'function' ? hand(m, t, R) : null;
      SIM.step(m, [cmd(o || {})]);
      if (m.core.gate) { if (m.core.gate.ring) R.ring += 1; if (m.core.gate.warn >= 0) R.warn += 1; }
      if (process.env.DBG && m.core.gkh && t >= 24) { const h = m.core.gkh, g = m.players[0]; console.log(t, g.state, 'z', g.z.toFixed(2), 'x', g.x.toFixed(2), 'eta', h.eta.toFixed(1), 'need', h.need.toFixed(1), 'hz', h.z.toFixed(2), 'gate', m.core.gate.ring, m.core.gate.k.toFixed(2), m.core.gate.z.toFixed(2), 'gr', h.gr, h.wrong, h.off.toFixed(1), JSON.stringify(o || {})); }
      if (m.time.slows.some((z) => z.tag === 'gkHand')) R.slow += 1;
      const h = m.core.gkh; if (h && h.gr) { R.gr = h.wrong ? 'wrong' : h.gr; R.off = h.off; }
      for (const e of m.events) {
        if (e.type === 'shot' && e.team === 1) { R.t = m.tick; R.on = e.onTarget; }
        if (e.type === 'save' && e.gk === 0) { R.out = 'save'; R.kind = e.kind; R.sp = Math.round(e.speed * 10) / 10; R.cs = m.players[0].d.catchSpeed; return R; }
      }
      const b = m.ball;
      if (R.t >= 0 && b.x < -L - 0.15 && Math.abs(b.z) < 2.75 && b.y < 2.4) { R.out = 'goal'; return R; }
      if (R.t >= 0 && m.tick - R.t > 130) return R;
    }
    return R;
  }
  const Y = arg('yard', '').split(',').map(Number), YD = Y.length >= 3 ? { dist: [Y[0], Y[1]], corner: Y[2], charge: Y.length > 4 ? [Y[3], Y[4]] : YARD.charge } : YARD;          // --yard 10,13,1.5[,0.8,0.9] : 다른 마당으로 재 볼 때
  const scene = (i) => { const r = rng(SEED * 100003 + i); const mid = i % 4 === 3, z = mid ? r() * YD.corner : YD.corner + r() * (2.4 - YD.corner); return { seed: SEED * 1000 + i, who: Math.floor(r() * 4), dist: YD.dist[0] + r() * (YD.dist[1] - YD.dist[0]), tz: z * (r() < 0.5 ? -1 : 1), charge: YD.charge[0] + r() * (YD.charge[1] - YD.charge[0]) }; };
  const rate = (list) => { const s = list.filter((x) => x.out === 'save').length, g = list.filter((x) => x.out === 'goal').length; return { p: s / Math.max(1, s + g), n: s + g, caught: list.filter((x) => x.kind === 'catch').length / Math.max(1, s) }; };
  const pc = (x) => (100 * x).toFixed(1) + '%';
  const dump = {}, GR = process.argv.includes('--grades');

  // ── 규칙의 장면: 두 사람이 앉은 경기. 상대 팀의 사람이 공 가진 선수를 정확히 몬다 ──
  function duel(seed, o = {}, at = {}) {
    const m = SIM.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, halfSeconds: 60, humans: [{ team: 0, device: 'kb' }, { team: 1, device: 'pad0' }], controlScheme: 'football', headless: true, debug: true, options: { keeper: true, intro: false, golden: false, ...o } });
    for (let i = 0; i < 600 && m.phase !== 'play'; i++) SIM.step(m, [cmd(), cmd()]);
    const spots = { 0: [-L + 1.8, 0], 1: [14, -12], 2: [16, 12], 3: [18, -4], 4: [18, 5], 5: [L - 1.5, 0], 6: [12, 10], 7: [-9, 0], 8: [14, -9], 9: [15, 0], ...at };
    for (const [id, [x, z, face]] of Object.entries(spots)) SIM.debugScenario(m, { type: 'place', player: Number(id), x, z, yaw: face ?? (id < 5 ? Math.PI / 2 : -Math.PI / 2), fresh: true });
    SIM.debugScenario(m, { type: 'give', player: 7 });
    SIM.step(m, [cmd(), cmd()]); SIM.step(m, [cmd(), cmd()]);
    return m;
  }
  const run = (m, n, mine = null, foe = null, stop = null) => { for (let t = 0; t < n; t++) { SIM.step(m, [cmd(mine ? mine(t) || {} : {}), cmd(foe ? foe(t) || {} : {})]); if (process.env.DBG) { const h = m.core.gkh || {}, g = m.players[0], c = m.players[7]; console.log('   ', t, 'ctrl', m.teams[0].ctrl, h.on, h.why, 'risk', h.risk, 'back', h.back, 'wait', h.wait - m.simTick, 'eat', h.eat, 'mz', h.mz, 'b', h.b, '| gk', g.state, g.z.toFixed(2), '| foe', c.state, c.sub, c.x.toFixed(1), c.z.toFixed(1), '| ball', m.ball.mode, m.ball.owner, m.events.map((e) => e.type).join(',')); } if (stop && stop(m, t)) return t; } return -1; };
  const ctrl = (m) => m.teams[0].ctrl;
  if (PART === 'all' || PART === 'rules') {
    console.log('규칙 (5.2 · 5.3)');
    { const m = duel(11); const t = run(m, 40, null, () => ({ b: true }), (q) => ctrl(q) === 0);
      say(t >= 0 && t <= 3 && m.players[7].state === 'charge' && m.core.gate.turn === 1, `모으는 상대 15 m: ${t}틱 만에 골키퍼 (상태 ${m.players[7].state}, gate.turn ${m.core.gate.turn})`);
      const k0 = m.core.gate.warnK; run(m, 14, null, () => ({ b: true })); say(m.core.gate.warn === 7 && m.core.gate.warnK > k0 && k0 > 0, `느낌표: ${m.core.gate.warn}번, ${k0.toFixed(2)} → ${m.core.gate.warnK.toFixed(2)}`);
      const h = m.teams[0].hint; say(h.a === 'gkOut' && h.b === 'gkDive', `단추의 이름 ${h.a} · ${h.b}`); }
    { const m = duel(12); run(m, 40, () => ({ b: true, mz: 1 }), () => ({ b: true }), (q) => ctrl(q) === 0); const z0 = m.players[0].z; run(m, 9, () => ({ b: true, mz: 1 }), () => ({ b: true })); const st = m.players[0].state;
      say(ctrl(m) === 0 && st !== 'gkDive' && m.core.gkh.n.dive === 0, `누르고 있던 슛 단추는 몸 던지기가 되지 않는다 (${st})`);
      const z1 = m.players[0].z; run(m, 12, () => ({ b: true, mz: 1 }), () => ({ b: true })); say(Math.abs(z1 - z0) < 0.1 && m.players[0].z > z1 + 0.15, `밀고 있던 스틱은 12틱 뒤에 받는다 (${(z1 - z0).toFixed(2)} m, 그 뒤 ${(m.players[0].z - z1).toFixed(2)} m)`);
const m2 = duel(12); run(m2, 20, null, () => ({ b: true })); run(m2, 3, (t) => ({ b: t < 2, mz: -1 }), () => ({ b: true })); const w = m2.players[0].act; const hand = w && w.hand; let gr = ''; run(m2, 30, null, () => ({}), (q) => { const x = q.players[0].act; if (x && x.hand && x.hand !== 'wait') gr = x.hand; return gr; });
      say(hand === 'wait' && gr !== '' && m2.players[0].z < -0.3, `차기 전에 던진 몸은 (${hand}) 스틱 쪽으로 날고 찬 틱에 등급을 받는다 (${gr}, ${m2.core.gkh.off.toFixed(0)}틱)`); }
    { const m = duel(13, {}, { 2: [-10.5, 1.6] }); const p0 = ctrl(m); const t = run(m, 60, null, (t) => ({ b: t < 26 }), (q) => ctrl(q) === 0); let shotAt = -1; const m2 = duel(13, {}, { 2: [-10.5, 1.6] }); run(m2, 40, null, (t) => ({ b: t < 26 }), (q, i) => { if (q.events.some((e) => e.type === 'shot')) shotAt = i; return false; });
      say(p0 === 2 && shotAt >= 0 && t >= shotAt && t <= shotAt + 1, `3 m 안의 내 선수는 빼앗지 않고, 발을 떠난 틱에 넘긴다 (슛 ${shotAt}틱, 넘김 ${t}틱)`); }
    { const m = duel(14, {}, { 8: [-9, 9] }); run(m, 12, null, () => ({ b: true })); const on = ctrl(m) === 0; let gone = -1; SIM.debugScenario(m, { type: 'give', player: 8 }); const t = run(m, 60, null, null, (q, i) => { if (gone < 0 && !q.players[7].hasBall) gone = i; return ctrl(q) !== 0; });
      say(on && t >= 0 && t - gone <= 1, `모으던 상대가 차지 않으면 바로 돌려준다 (공을 놓음 ${gone}틱, 돌려줌 ${t}틱, ${ctrl(m)}번)`); }
    { const m = duel(15); run(m, 8, null, () => ({ b: true })); let end = -1; const t = run(m, 200, null, (t) => ({ b: t < 18, mz: 0.9, mx: -0.1 }), (q, i) => { if (end < 0 && q.core.gkh.risk === '' && i > 20) end = i; return ctrl(q) !== 0; });
      say(t >= 0 && (t - end >= 29 && t - end <= 32 || m.core.gkh.thr >= 0 || m.ball.owner >= 0), `슛이 끝난 뒤 ${t - end}틱에 돌아온다 (${end} → ${t}, ${ctrl(m)}번, 공 ${m.ball.mode} ${m.ball.owner})`);
      const q0 = m.simTick; SIM.debugScenario(m, { type: 'place', player: 7, x: -11, z: 0, yaw: -Math.PI / 2, fresh: true }); SIM.debugScenario(m, { type: 'give', player: 7 }); const t2 = run(m, 90, null, () => ({ b: true }), (q) => ctrl(q) === 0); say(t2 < 0 || m.simTick - q0 >= 40, `돌아온 뒤 45틱 동안은 모으기로 다시 넘기지 않는다 (${t2 < 0 ? '넘기지 않음' : m.simTick - q0 + '틱'})`); }
    { const m = duel(16); run(m, 8, null, () => ({ b: true })); const on = ctrl(m); run(m, 2, (t) => ({ switch: t === 0 }), () => ({ b: true })); const to = ctrl(m); const t = run(m, 60, null, (t) => ({ b: t < 20 }), (q) => ctrl(q) === 0);
      say(on === 0 && to > 0 && t < 0, `전환 단추로 놓으면 (${to}번) 그 슛이 끝날 때까지 되돌리지 않는다 (${t})`); }
    { const m = duel(17, { autoSwitch: 'manual' }); const t = run(m, 20, null, () => ({ b: true }), (q) => ctrl(q) === 0); run(m, 2, (t) => ({ switch: t === 0 }), () => ({ b: true })); say(t < 0 && ctrl(m) === 0, `자동 전환을 끄면 저절로 넘기지 않고(${t}), 전환 단추로 골키퍼를 잡는다 (${ctrl(m)}번)`); }
    { const m = duel(18, {}, { 7: [-L + 13, 3, -Math.PI / 2] }); const t = run(m, 40, null, () => ({ mx: -1 }), (q) => ctrl(q) === 0); const why = m.core.gkh.why; const t2 = run(m, 120, () => ({ a: true }), () => ({ mx: -0.7 }), (q) => q.players[0].state === 'gkHold'); say(t >= 0 && why === 'one' && t2 >= 0 && m.core.gkh.n.out === 1, `1대1 (${why}) 에 넘어와, 누르고 있으면 달려 나가 ${t2}틱에 덮친다 (골라인에서 ${(m.players[0].x + L).toFixed(1)} m)`); 
      const m2 = duel(18, {}, { 7: [-L + 13, 3, -Math.PI / 2], 1: [-L + 8, 2] }); run(m2, 3, null, () => ({ mx: -1 })); say(ctrl(m2) !== 0, `사이에 동료가 있으면 넘기지 않는다 (${ctrl(m2)}번)`); }
    { const m = duel(19, {}, { 1: [-14, -9], 2: [-12, 10], 3: [-4, 3] }); SIM.debugScenario(m, { type: 'ball', x: -L + 4, y: 0.2, z: 0, vx: -6, vy: 0, vz: 0 }); const t = run(m, 120, null, null, (q) => q.players[0].state === 'gkHold'); const held = m.players[0].state; let to = -1; run(m, 40, (t) => ({ mx: 0.5, mz: 0.85, a: t > 16 && t < 20 }), null, (q) => { for (const e of q.events) if (e.type === 'pass' && e.kind === 'gkThrow') to = e.to; return to >= 0; }); run(m, 2);
      say(t >= 0 && to === 2 && ctrl(m) === 2, `손에 든 공(${held}): 스틱이 가리키는 ${to}번에게 던지고 그 선수를 이어 잡는다 (${ctrl(m)}번)`); }
    const hold = (seed, opt = {}) => { const m = duel(seed, opt); run(m, 2); SIM.debugScenario(m, { type: 'ball', x: -L + 4, y: 0.2, z: 0, vx: -6, vy: 0, vz: 0 }); run(m, 120, null, null, (q) => q.players[0].state === 'gkHold'); return m; };
    { const m = hold(31); const held = m.players[0].state; run(m, 14); const x0 = m.players.map((p) => p.x); run(m, 60, (t) => ({ a: t < 2, mx: 0.8, mz: 0.8 }), null, (q) => q.ball.mode === 'free'); const to = m.core.gkh.to >= 0 ? m.core.gkh.to : ctrl(m); const v = m.players[to].vx; run(m, 2);
      say(held === 'gkHold' && to > 0 && v > m.players[to].d.runSpeed * 0.65 && m.core.gkh.thr >= 0, `잡고 1초 안에 던지면 받는 선수가 벌써 앞으로 달린다 (${to}번, ${v.toFixed(1)} m/s, x ${x0[to].toFixed(1)})`); }
    { const m = hold(32); run(m, 70); run(m, 60, (t) => ({ a: t < 2, mx: 0.8, mz: 0.8 }), null, (q) => q.ball.mode === 'free'); const to = m.core.gkh.to >= 0 ? m.core.gkh.to : ctrl(m); const q = m.players[to];
      say(to > 0 && q.vx < q.d.runSpeed * 0.65, `1초가 지난 뒤에 던지면 그대로다 (${to}번, ${q.vx.toFixed(1)} m/s)`); }
    for (const last of [false, true]) { const m = hold(33); run(m, 14); m.score[1] = 1; m.core.gkh.score = 1; if (last) m.clock.ticks = m.clock.limit - 900;
      let land = -1; run(m, 90, (t) => ({ b: t < 2, mx: 0.05, mz: -1 }), null, (q) => q.ball.mode === 'free'); run(m, 6); const vz = m.ball.vz, vx = m.ball.vx, front = [1, 2, 3, 4].map((k) => m.players[k]).sort((a, b) => b.x - a.x)[0]; land = Math.atan2(vz, vx);
      const goal = Math.atan2(front.z - m.players[0].z, front.x - m.players[0].x); say(m.ball.vy !== 0 && (last ? Math.abs(land - goal) < 0.3 : land < -0.6), `길게 차기: ${last ? '지고 있는 마지막 20초에는 가장 앞선 동료에게' : '스틱이 가리키는 쪽으로'} (${land.toFixed(2)} rad, 앞선 동료 ${goal.toFixed(2)})`); }
    { const m = duel(20); run(m, 4, null, () => ({ b: true })); let n = 0; let fired = -1; const st = []; run(m, 40, null, (t) => ({ b: true, a: t > 2 && t < 6 }), (q, i) => { if (q.players[7].sub === 'chip' && fired < 0) { st.push(ctrl(q)); if (q.events.some((e) => e.type === 'shot')) fired = i; } n = i; return false; });
      say(fired > 0 && st.every((c) => c === 0), `칩슛을 차는 동안에도 골키퍼를 놓지 않는다 (${st.length}틱, 슛 ${fired}틱)`); }
    { const S1 = SIM.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed: 5, halfSeconds: 30, humans: [{ team: 0, device: 'kb' }], headless: true }); let hit = 0; for (let i = 0; i < 1500; i++) { SIM.step(S1, [cmd({ switch: i % 40 === 0 })]); if (S1.teams[0].ctrl === 0) hit += 1; } say(hit === 0 && !S1.core.gkh && !S1.core.gate && S1.core.mineGK === undefined, '골키퍼를 넘겨받지 않는 경기에는 열쇠도 없고 골키퍼를 잡지도 않는다'); }
  }
  if (PART === 'all' || PART === 'same') {
    console.log('손을 놓으면 지금의 AI 와 같다');
    const wide = Array.from({ length: Math.min(N, 400) }, (_, i) => { const r = rng(SEED * 7001 + i); return { seed: SEED * 5000 + i, who: i % 4, dist: 9 + r() * 9, tz: (r() * 2 - 1) * 2.4, charge: 0.3 + r() * 0.7 }; });
    const A = wide.map((sc) => shoot(sc, 'still')), B = wide.map((sc) => shoot(sc, 'still', false)), a = rate(A), b = rate(B), diff = wide.filter((_, i) => A[i].out !== B[i].out).length;
    say(Math.abs(a.p - b.p) <= 0.02, `골키퍼를 쥐고 가만히 ${pc(a.p)}, 넘겨받지 않는 같은 경기 ${pc(b.p)} (${wide.length}개의 슛, 결과가 다른 슛 ${diff}개, 잡음 ${pc(a.caught)} · ${pc(b.caught)})`);
  }
  if (PART === 'all' || PART === 'grade') {
    console.log('때 맞추기 (5.4 · 5.5)');
    const G = { perfect: [], good: [], ok: [], miss: [], wrong: [] };
    const far = Array.from({ length: Math.min(N, 300) }, (_, i) => { const r = rng(SEED * 9001 + i); return { seed: SEED * 6000 + i, who: i % 4, dist: 11 + r() * 5, tz: (1.4 + r()) * (i & 1 ? 1 : -1), charge: 0.8 + r() * 0.1, at: Math.round(r() * 34) - 12, wrong: i % 6 === 5 }; });
    for (const sc of far) { let shut = -1; const x = shoot(sc, (m, t) => { const g = m.core.gate, h = m.core.gkh; if (h.sh >= 0 && shut < 0 && h.eta <= h.need - sc.at * -1) shut = t; const go = shut >= 0 && t - shut < 3 && m.players[0].state !== 'gkDive'; const side = Math.sign(h.z - m.players[0].z) || 1; return go ? { b: true, mz: sc.wrong ? -side : side } : null; }); if (x.gr) G[x.gr].push(x); }
    for (const [k, list] of Object.entries(G)) { const q = rate(list); if (list.length) console.log(`  ${k.padEnd(8)} ${String(list.length).padStart(3)}번 막음 ${pc(q.p)} 잡음 ${pc(q.caught)} · 어긋난 틱 ${Math.min(...list.map((x) => x.off)).toFixed(0)} … ${Math.max(...list.map((x) => x.off)).toFixed(0)}`); }
    const q = (k) => rate(G[k]); say(q('perfect').p >= q('good').p && q('good').p >= q('ok').p && q('ok').p > q('wrong').p, '막는 비율의 차례: 완벽 ≥ 좋음 ≥ 아슬아슬 > 반대쪽');
    say(q('perfect').caught > 0.9 && q('ok').caught < 0.5, `완벽은 두 손으로 잡고 (${pc(q('perfect').caught)}) 아슬아슬은 쳐낸다 (잡음 ${pc(q('ok').caught)})`);
    say(q('wrong').p < 0.25, `반대쪽으로 던지면 정말로 먹힌다 (막음 ${pc(q('wrong').p)})`);
    const soft = Array.from({ length: 40 }, (_, i) => shoot({ seed: 8000 + i, who: i % 4, dist: 13, tz: i % 2 ? 1.8 : -1.8, charge: 0.6 }, 'still')).filter((x) => x.on);
    const hard = Array.from({ length: 40 }, (_, i) => shoot({ seed: 8100 + i, who: i % 4, dist: 18, tz: i % 2 ? 1.8 : -1.8, charge: 0.6 }, 'still')).filter((x) => x.on);
    say(soft.length > 20 && soft.every((x) => x.slow > 0) && hard.every((x) => x.slow === 0), `짧은 느림: 13 m 의 유효 슛 ${soft.filter((x) => x.slow > 0).length}/${soft.length}, 18 m 는 ${hard.filter((x) => x.slow > 0).length}/${hard.length}`);
    say(soft.every((x) => x.ring > 5), `고리가 뜬다 (${Math.min(...soft.map((x) => x.ring))} ~ ${Math.max(...soft.map((x) => x.ring))}틱)`);
  }
  if (PART === 'all' || PART === 'skill') {
    const scs = Array.from({ length: N }, (_, i) => scene(i)), RES = {};
    for (const h of ['still', 'weak', 'normal', 'plain', ...(GR ? ['ace'] : [])]) {
      const list = scs.map((sc) => shoot(sc, h)); RES[h] = rate(list); dump[h] = list;
      const gr = {}; for (const x of list) if (x.gr) gr[x.gr] = (gr[x.gr] || 0) + 1;
      if (GR) console.log('  완벽 가운데 잡음', pc(rate(list.filter((x) => x.gr === 'perfect')).caught), '빠르기', list.filter((x) => x.gr === 'perfect').slice(0, 8).map((x) => x.sp).join(' '));
      console.log(`  ${h.padEnd(7)} 막음 ${pc(RES[h].p)} (골문으로 온 ${RES[h].n}) · 그 가운데 잡음 ${pc(RES[h].caught)} · 등급 ${JSON.stringify(gr)}`);
    }
    say(RES.plain.p - RES.normal.p > 0.12, `G19-1 능숙 - 보통 = ${(100 * (RES.plain.p - RES.normal.p)).toFixed(1)}%p (12 넘게)`);
    say(RES.normal.p >= RES.still.p, `G19-1 보통 - 가만히 = ${(100 * (RES.normal.p - RES.still.p)).toFixed(1)}%p (0 이상)`);
  }
  if (PART === 'scan') {
    for (const h of (arg('hands', 'still')).split(',')) for (const dist of [10, 12, 14, 16]) {
      const row = [];
      for (const charge of arg('charge', '0.8,0.9').split(',').map(Number)) for (const z of [[0, 1], [1, 1.8], [1.8, 2.4]]) {
        const list = []; for (let i = 0; i < N; i++) { const r = rng(i + 77 * dist + 1000 * charge + 9 * z[0]); const tz = (z[0] + r() * (z[1] - z[0])) * (r() < 0.5 ? -1 : 1); const sc = { seed: SEED * 1000 + i, who: i % 4, dist, tz, charge }, x = shoot(sc, h); if (x.gr === 'wrong' && GR && process.env.SHOW) console.log(JSON.stringify(sc)); list.push(x); }
        const q = rate(list); row.push((100 * q.p).toFixed(0).padStart(4)); if (GR) row.push('(' + ['perfect', 'good', 'ok', 'miss', 'wrong'].map((g) => Math.round((100 * list.filter((x) => x.gr === g).length) / N)).join(',') + ')');
      }
      console.log(h.padEnd(7), String(dist).padStart(3), row.join('').replace(/(.{12})/g, '$1 |'));
    }
  }
  if (PART === 'one') { const x = JSON.parse(arg('json')); console.log(shoot(x, arg('hands'))); return; }
  if (arg('json', '')) writeFileSync(arg('json', ''), JSON.stringify(dump));
  console.log(`gk_hand: ${out.filter(Boolean).length} of ${out.length}`);
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
