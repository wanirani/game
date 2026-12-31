#!/usr/bin/env node
// tools/career/ability_proof.mjs — 도전 모드의 기술(docs/SHOP_SPEC.md 4장 · 9.3 · 10.2 의 S)이 약속대로인지. 담당 sim.
//
//   node tools/career/ability_proof.mjs [--part same,twice,scene,answer,press,promise,cost] [--base 고치기 전 나무] [--json a.json]
//
//   same     기술이 없는 경기 38개의 틱마다의 해시가 적어 둔 지문(또는 --base 의 나무)과 같다. 물건만 입혀도 같다. ability.js 의 글자에 난수 · 시계가 없다
//   twice    기술을 고른 경기 6개: 두 번, JSON 을 거쳐서, 그림 있이와 없이가 같다. 사건의 모양이 맞다
//   scene    기술마다 한 장면: 4.5 의 수 그대로다
//   answer   4.6 의 답이 이긴다
//   press    같은 누름이 키보드 두 방식 · 패드 · 터치에서 같은 기술이다
//   promise  1,000 장면에서 단추에 적힌 것이 나온다. 이름표가 깜빡이지 않는다
//   body     능력치 30 · 60 · 90 의 몸에서 열둘마다 낀 선수가 뺀 선수보다 낫고, 곱하는 기술의 비율이 몸이 없을 때와 같다 (문 G2, docs/GROW_SPEC.md 12.3). 적어야 돈다: SHIP_ALL=grow node --import ./tools/career/ship_all.mjs tools/career/ability_proof.mjs --part body
//   cost     기술이 없는 경기의 한 틱의 명령어 수가 --base 보다 늘지 않는다 (valgrind, 서너 분). --pairs N 이면 시간도 번갈아 잰다. --base 가 있을 때만
// cost 말고는 부분마다 1분 안에 끝난다. 사람 대신이 쓰는 몫은 tools/simtest/humanplay.mjs --only ABIL, 온 경기의 성공 수는 --only MATCH --setup tools/career/human_setup.mjs --try ability.
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadKit } from './ability_kit.mjs';
import { sameSet, careerConfig, monkey } from './ability_same.mjs';
import { prepare } from './grown.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PARTS = arg('part', 'same,twice,scene,answer,press,promise').split(',');
const BASE = arg('base', '');
if (PARTS.includes('body')) prepare({ body: 'fresh' }, ROOT);      // 11.1 의 판을 스스로 켠다 (LEVEL 이 5 보다 작을 때만). 다른 부분까지 켜지므로 body 는 혼자 돌린다
const out = [];
let bad = 0;
const ok = (id, pass, text = '') => { if (!pass) bad += 1; out.push({ id, pass: !!pass, text }); console.log(`${pass ? 'ok  ' : 'FAIL'} ${id}${text ? '  ' + text : ''}`); };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const near = (a, b, e) => Math.abs(a - b) <= e;
const NAME = { ab_phantom: '팬텀', ab_step: '헛다리', ab_burst: '치고 달리기', ab_roulette: '룰렛', ab_cannon: '무쇠 발등', ab_banana: '바나나 슛', ab_knuckle: '춤추는 무회전', ab_long: '중거리 한 방', ab_cut: '길목 가로채기', ab_clean: '깨끗한 태클', ab_through: '낚싯줄 패스', ab_head: '떡메 헤딩' };

// ── 같다는 증거 (9.3) ─────────────────────────────────────────────────────────
// 고치기 전의 나무(시험판 7.1 + 시험판 8 의 첫 묶음)에서 ability_same.mjs 로 적은 지문
// 12.1 먼 슛의 균형에서 6개를 새로 적었다 (hero12 · cup1 · cup2 · dream2 · town2 · area4). 규칙을 일부러 바꾼 것이라 먼 슛이나 코앞의 퍼펙트가 나온 경기만 달라졌고,
// 새 값을 모두 중립(way.perM 0 · goldMax 0 · knuckle.near.aim 1.5 · standPerfect 0 · curlWatch 99 · 기술의 near.aim 1.5 · reach 0 · read 0)으로 두면 서른여덟 모두 옛 지문이 나왔다
const GOLD = `hero1 109dcf80 hero2 8ac94bbf hero3 e6446516 hero4 e8388c94 hero5 c6e7b07e hero6 618f1b42 hero7 e5108db8 hero8 a56d7f02 hero9 c3874196 hero10 343658b0 hero11 824a48fd hero12 6046eaee
drill1 929901cb drill2 674cb601 drill3 613e9ba0 drill4 b5f67d35 drill5 b7429864 drill6 b7c7e666 drill7 c548a472 drill8 2e296084 drill9 eadeb891 drill10 c12942fd
cup1 9c0894f7 cup2 a18fea57 dream1 a8029f78 dream2 8b87d486
town1 21bef0b6 town2 a7f2a387 town3 4847df8f town4 8d622adf town5 17817441 town6 4b12adfe area1 c4fe912a area2 b228bdce area3 33eb84f1 area4 10658780 area5 7374fe46 area6 8bbb8ece`.split(/\s+/).reduce((o, w, i, a) => (i % 2 ? { ...o, [a[i - 1]]: w } : o), {});

async function same() {
  let gold = GOLD;
  const OFF = { drama: 0 };                                 // 골문 앞과 막판의 규칙(options.drama)은 끄고 견준다: 적어 둔 지문은 그 규칙이 없던 판의 것이다 (docs/POLISH_SPEC.md 10.2)
  if (BASE) { gold = {}; await sameSet(path.resolve(BASE), ['hero', 'drill', 'cup', 'career'], (r) => { gold[r.name] = r.hash; }, undefined, OFF); }
  const off = [], seen = {};
  await sameSet(ROOT, ['hero', 'drill', 'cup', 'career'], (r) => { seen[r.name] = r.hash; if (gold[r.name] !== r.hash) off.push(`${r.name} ${gold[r.name]} → ${r.hash}`); }, undefined, OFF);
  const n = (re) => Object.keys(seen).filter((k) => re.test(k)).length;
  ok('SAME-1', !off.some((x) => /^(hero|drill|cup|dream)/.test(x)) && n(/^hero/) === 12 && n(/^drill/) === 10 && n(/^cup/) === 2 && n(/^dream/) === 2, `영웅 12 · 연습 10 · 컵 2 · 드림팀 2 의 틱마다의 해시가 ${BASE ? '--base 의 나무' : '적어 둔 지문'}과 같다${off.length ? ' | 다름: ' + off.join(', ') : ''}`);
  ok('SAME-2', !off.some((x) => /^(town|area)/.test(x)) && n(/^(town|area)/) === 12, '기술 없는 도전 모드 12 (동네 6 · 권역 6)도 같다. 가짜 사람은 전환 단추를 0.6초 안에 두 번 누르지 않는다(두 번 누르기만 일부러 새로 만든 것)');
  // 물건만 입힌다
  const PD = await import(pathToFileURL(path.join(ROOT, 'src/data/playerdef.js')).href);
  const pick = (k, i) => { const l = PD.GEAR_IDS[k]; return l && l.length ? l[i % l.length] : null; };
  const diff = [];
  await sameSet(ROOT, ['career'], (r) => { if (seen[r.name] !== r.hash) diff.push(r.name); }, (c) => {
    for (const side of ['home', 'away']) c[side].lineup.forEach((d, i) => { d.gear = Object.fromEntries(Object.keys(PD.GEAR_IDS).map((k) => [k, pick(k, i)]).filter((x) => x[1])); });
    return c;
  }, OFF);
  ok('SAME-3', diff.length === 0, `같은 12경기에 열 명 모두 물건을 입혀도 같다${diff.length ? ' | 다름: ' + diff.join() : ''}`);
  const src = readFileSync(path.join(ROOT, 'src/sim/ability.js'), 'utf8');
  const hit = ['Math.random', 'Date', 'rng.sim', 'performance.now', 'rand('].filter((w) => src.includes(w));
  ok('SAME-4', hit.length === 0 && src.split('\n')[1] === '//# allFunctionsCalledOnLoad', `ability.js 의 글자에 난수도 시계도 없다${hit.length ? ' | ' + hit.join() : ''}`);
}

const SETS = [['ab_phantom', 'ab_cannon', 'ab_cut'], ['ab_step', 'ab_banana', 'ab_clean'], ['ab_roulette', 'ab_knuckle', 'ab_through'], ['ab_burst', 'ab_long', 'ab_head'], ['ab_phantom', 'ab_long', 'ab_clean'], ['ab_step', 'ab_cannon', 'ab_through']];
const withAbil = (cfg, i) => {
  const c = JSON.parse(JSON.stringify(cfg)), S = SETS[i % 6], my = c.options.mySlot;
  c.home.lineup.forEach((d, k) => { if (k === my) d.abil = S.map((id) => [id, 1 + (i % 3)]); else if (k > 0) d.abilHand = S.slice(0, 2).map((id) => [id, 1]); });
  c.away.lineup[4].abil = SETS[(i + 1) % 6].slice(0, 2).map((id) => [id, 1]);
  c.home.lineup[my].spPow = { shot: 66 };
  return c;
};

/** 반의 길이 90초: 45초로는 드문 기술(치고 달리기 · 헤딩)이 한 번 나올까 말까 했고, 맨손의 고리가 들어와 경기의 차례가 바뀌자 빠졌다 (시험판 9). 바라는 수는 그대로다 */
async function twice() {
  const sim = await import(pathToFileURL(path.join(ROOT, 'src/sim/index.js')).href);
  const D = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  await D.loadData();
  const { stateHash } = await import(pathToFileURL(path.join(ROOT, 'src/sim/debug.js')).href);
  const { eventProblems } = await schema();
  const off = [], shape = [], seen = {}; let n = 0;
  for (let i = 0; i < 6; i++) {
    const cfg = withAbil(await careerConfig(ROOT, i % 2, i, 90), i);
    const go = (c, look) => {
      const m = sim.createMatch(c); const hand = monkey(i * 31 + 7); let h = 0x811c9dc5;
      for (let k = 0; k < 30000 && m.phase !== 'ended'; k++) {
        sim.step(m, [hand()]);
        const w = stateHash(m); for (let q = 0; q < w.length; q++) h = Math.imul(h ^ w.charCodeAt(q), 0x01000193) >>> 0;
        if (look) for (const e of m.events) if (e.type === 'ability') { n += 1; seen[e.id] = (seen[e.id] || 0) + 1; const p = eventProblems(e); if (p) shape.push(p); }
      }
      return h.toString(16);
    };
    const a = go(cfg, true);
    const runs = [a, go(cfg), go(JSON.parse(JSON.stringify(cfg)))], pic = { ...cfg, headless: false }, seen2 = [go(pic), go(JSON.parse(JSON.stringify(pic)))];
    if (new Set(runs).size !== 1 || seen2[0] !== seen2[1]) off.push(`${i + 1}: ${runs.join(' ')} / ${seen2.join(' ')}`);
  }
  ok('TWICE-1', off.length === 0, `기술을 고른 경기 6개: 두 번과 JSON 을 거친 것의 해시가 같다. 연출이 있는 경기(headless 아님)도 두 번이 같다${off.length ? ' | ' + off.join(' | ') : ''}`);
  ok('TWICE-2', shape.length === 0 && n > 60 && Object.keys(seen).length >= 9, `ability 사건 ${n}개의 모양이 맞다 (${Object.keys(seen).length}가지 기술)${shape.length ? ' | ' + shape.slice(0, 3).join(' | ') : ''}`);
}
async function schema() {
  const S = await import(pathToFileURL(path.join(ROOT, 'tools/schema.mjs')).href);
  return { eventProblems: (e) => S.checkEvent(e)[0] || '' };
}

// ── 장면 ──────────────────────────────────────────────────────────────────────

let K = null;
const FWD = Math.PI / 2;
const Z = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, lob: false, through: false, switch: false, sprint: false, mod1: false, mod2: false });

/**
 * 내 공격수(4)가 (-5, 2)에서 +x 로 v m/s 로 몰고 가다가 press 틱에 회피를 누른다. 상대 7 은 d0 m 앞에서 foe(t, m) 의 명령을 따른다.
 * opt.pre 사전 손질 · opt.stick(t) 스틱 · opt.n 본 틱 수
 */
function trick(id, lv, { d0 = 3, v = 6, foe = null, others = [], me = 4, hand = false, press = 0, n = 60, stick = null, pre = null, dz = 0, seed = 1, sprint = v > 6.2, let: rel = 999 } = {}) {
  const m = K.match(hand ? { abil: null, hand: id ? [[id, 1]] : null, seed } : { abil: id ? [[id, lv]] : null, seed });
  if (hand) { m.teams[0].ctrl = me; for (const p of m.players) if (p.team === 0) p.ctrl = p.id === me ? 0 : -1; }
  const keep = [7, ...others.map((_, i) => 8 + i)];
  K.put(m, 7, -5 + d0, 2 + dz, -FWD, 0);
  others.forEach((o, i) => K.put(m, 8 + i, -5 + o[0], 2 + o[1], -FWD, 0));
  K.run(m, me, -5, 2, v, keep);
  if (pre) pre(m);
  const p = m.players[me], o = m.players[7], pl = m.core.pl[me], x0 = p.x, z0 = p.z, st0 = p.stamina;
  const R = { m, hint: m.teams[0].hint.c, hintAb: m.teams[0].hint.ab || '', rows: [], ev: [], start: -1, end: null, hits: [], slow: null, cost: 0, lost: -1, foe: null };
  for (let t = 0; t < n; t++) {
    for (const k of Object.keys(K.act)) delete K.act[k];
    if (foe) K.act[7] = foe(t, m, o, p) || {};
    others.forEach((q, i) => { if (q[2]) K.act[8 + i] = q[2](t, m, m.players[8 + i], p) || {}; });
    const s = stick ? stick(t) : { mx: 1, mz: 0 };
    if (t === press) R.hint = m.teams[0].hint.c;                                     // 누르는 틱에 단추에 적혀 있던 것
    const E = K.step(m, { ...Z, ...s, sprint: sprint && t < rel, c: t >= press && t < press + 3 });
    const b = m.ball;
    if (R.start < 0 && p.state === 'spin') { R.start = t; R.cost = st0 - p.stamina; R.len = p.stateLen; R.sub = p.sub; R.x0 = x0; R.z0 = z0; }
    for (const e of E) {
      if (e.type === 'ability' && e.by === me) { R.ev.push({ t, ...e }); if (e.stage === 'hit') { R.hits.push(e); if (!R.foe && e.victim === 7) R.foe = { t, state: o.state, sub: o.sub, len: o.stateLen, beaten: m.core.pl[7].beatenT, slow: m.core.pl[7].slow2T, burst: p.burst, protect: p.protect }; } if (e.stage === 'end') R.end = { t, ...e, abCd: pl.abCd, cdSpin: p.cdSpin, open: b.exposed, has: p.hasBall, x: p.x, z: p.z }; }
      if (e.type === 'beat' && e.by === me) R.beat = R.beat || { t, how: e.how, victim: e.victim };
      if (e.type === 'steal' && e.by >= 5) { R.stolen = R.stolen || t; }
    }
    for (const q of m.time.slows) if (q.tag === 'ability' && !R.slow) R.slow = { t, scale: q.scale, ticks: q.ticks || q.len || q.dur || q.left || 0 };
    if (R.lost < 0 && !p.hasBall) R.lost = t;
    if (R.start >= 0 && p.state !== 'spin' && !R.back) R.back = { t, open: b.exposed, cdSpin: p.cdSpin, abCd: pl.abCd, x: p.x, z: p.z, stamina: p.stamina };
    R.rows.push({ t, st: p.stateTick, state: p.state, x: p.x - x0, z: p.z - z0, bx: b.x - p.x, bz: b.z - p.z, yaw: p.yaw, inv: !!p.inv, v: Math.hypot(p.vx, p.vz), mode: b.mode, own: b.owner, exp: b.exposed, gap: Math.hypot(o.x - p.x, o.z - p.z), foe: o.state });
  }
  return R;
}
/** 수비가 ang° 쪽(180 = 마주)으로 전력의 k 배로 24틱을 달려온 뒤, 나에게서 앞 d0 · 옆 dz 에 있을 때 누른다. 그 뒤는 foe 가 정한다 */
const coming = (id, d0, dz, ang, k, foe, n) => { const a = (ang * Math.PI) / 180, ux = Math.cos(a), uz = -Math.sin(a), T = 24;
  return trick(id, 1, { d0, dz, press: T, n: T + n, foe: (t, m, o, p) => (t < T ? { mx: ux * Math.min(1, k * 1.2), mz: uz * Math.min(1, k * 1.2), sprint: k >= 1 } : foe(t - T, m, o, p)),
    pre: (m) => { const o = m.players[7], s = o.d.sprintSpeed * k; K.put(m, 7, -5 + d0 + 2.4 - (ux * s * T) / 60, 2 + dz - (uz * s * T) / 60, Math.atan2(ux, uz), s); o.state = 'move'; m.core.pl[4].abHT = -999; } }); };
const rush = () => ({ mx: -1, sprint: true });                                 // 달려들어 발을 뻗는다
const slideAt = (at) => (t) => (t >= at && t < at + 3 ? { mx: -1, b: true } : {});
const inSpin = (R) => R.rows.filter((r) => r.state === 'spin');

async function scene() {
  K = await loadKit(ROOT);
  drib(); shots(); play(); special();
}

function drib() {
  const T = { ab_phantom: { len: 18, fwd: 2.1, side: 0.95, inv: [2, 12], cd: [90, 80, 70], win: [10, 12, 14], open: [0, 4], stagger: 20 }, ab_step: { len: 20, fwd: 1.9, side: 1.0, inv: [2, 12], cd: [110, 100, 90], win: [10, 12, 14], open: [2, 6], stagger: 16 }, ab_roulette: { len: 26, fwd: 2.8, side: 0, inv: [2, 15], cd: [70, 60, 50], win: [10, 12, 14], stagger: 20 } };
  // 보통 스핀 한 번: 견줄 것
  // 기술이 맞는 거리는 3.4 m 다(심사에서 3.8 m 에 뜬 이름표를 눌러도 아무 일이 없어 줄였다). 그 안에서 닿지 않는 자리는 비스듬한 앞이다: 앞 2.1 옆 2.6 m
  const FREE = { d0: 2.1, v: 6, dz: 2.6 }, S = trick(null, 0, FREE);
  for (const id of Object.keys(T)) {
    const A = T[id], miss = [];
    for (let lv = 1; lv <= 3; lv++) {
      // 완벽: 상대가 누른 뒤 덤빈다. 걸음의 길이는 아무도 닿지 않는 자리에서 잰다
      const free = trick(id, lv, id === 'ab_roulette' ? { d0: 3.95, v: 6, dz: 3 } : { d0: 3.35, v: 6 }); const L = inSpin(free); const last = free.back || L[L.length - 1];
      if (free.start !== 0 || free.len !== A.len) miss.push(`${lv}단계 시작 ${free.start} 길이 ${free.len}`);
      if (!near(last.x - free.x0, A.fwd, 0.12) || !near(Math.abs(last.z - free.z0), A.side, 0.12)) miss.push(`걸음 ${f2(last.x - free.x0)}/${f2(Math.abs(last.z - free.z0))}`);
      const inv = L.filter((r) => r.inv).map((r) => r.st); if (inv[0] !== A.inv[0] || inv[inv.length - 1] !== A.inv[1] - 1) miss.push(`무적 ${inv[0]}–${inv[inv.length - 1]}`);
      const P = trick(id, lv, { d0: 2.4, foe: slideAt(0) });
      const h = P.foe;
      if (!h || P.hits[0].grade !== 'perfect' || P.end.grade !== 'perfect' || !P.end.ok) { miss.push(`${lv}단계 완벽이 아님 ${JSON.stringify(P.ev.map((e) => e.stage + e.grade))}`); continue; }
      if (h.t !== 5 || h.state !== 'stagger' || h.sub !== 'stumble' || h.len < A.stagger || !near(h.beaten, 36, 1.01) || !near(h.burst, 24, 1.01) || h.protect < 15) miss.push(`휘청 ${JSON.stringify(h)}`);
      if (P.end.abCd !== A.cd[lv - 1] || P.end.cdSpin !== 0) miss.push(`쿨다운 ${P.end.abCd}/${P.end.cdSpin}`);
      const openP = id === 'ab_roulette' ? [4, 2, 0][lv - 1] : A.open[0]; if (!near(P.back.open, openP, 1.01)) miss.push(`열림 ${P.back.open}`);
      if (!P.slow || P.slow.scale !== 0.45) miss.push(`느린 장면 ${JSON.stringify(P.slow)}`);
      if (P.lost >= 0) miss.push('공을 잃음');
      // 좋음: 서 있는 상대 곁으로 간다
      const G = trick(id, lv, { d0: 2.2, v: 6 });
      if (!G.end || G.end.grade !== 'good' || !G.end.ok || !near(G.foe.beaten, 24, 1.01) || !near(G.foe.slow, 30, 1.01)) miss.push(`${lv}단계 좋음 ${JSON.stringify(G.end && G.end.grade)} ${JSON.stringify(G.foe)}`);
      const openG = id === 'ab_roulette' ? [4, 2, 0][lv - 1] : A.open[1]; if (G.end && !near(G.end.open, openG, 1.01)) miss.push(`좋음 열림 ${G.end.open}`);
      // win 의 끝: win 틱째에 덤비면 완벽, 두 틱 뒤면 아님
      const w = A.win[lv - 1];
      const at = trick(id, lv, { d0: 3.4, v: 4, foe: slideAt(w - 2) }), late = trick(id, lv, { d0: 3.4, v: 4, foe: slideAt(w) });
      if (at.end.grade !== 'perfect' || late.end.grade === 'perfect') miss.push(`win ${w}: ${at.end.grade}/${late.end.grade}`);
    }
    // 보통 = 보통 스핀
    const Q = trick(id, 1, id === 'ab_roulette' ? { d0: 3.9, v: 6, dz: 3 } : FREE);
    if (Q.end.grade !== 'plain' || Q.end.ok || Q.hits.length || Q.cost !== S.cost || Q.back.open !== S.back.open || Q.back.cdSpin + Q.back.t !== S.back.cdSpin + S.back.t || Q.back.abCd !== Q.back.cdSpin) miss.push(`보통이 스핀과 다름 ${JSON.stringify([Q.end.grade, Q.cost, S.cost, Q.back, S.back])}`);
    ok('SCENE-' + id, miss.length === 0, `${NAME[id]}: ${A.len}틱 · 앞 ${A.fwd} 옆 ${A.side} m · 쿨다운 ${A.cd.join('/')} · win ${A.win.join('/')} · 완벽 6틱째 휘청 · 보통은 스핀과 같음(열림 ${S.back.open}틱, 스태미나 ${S.cost}, 쿨다운 40)${miss.length ? ' | ' + miss.join(' | ') : ''}`);
  }
  // 팬텀의 공: 1–5틱에 옆으로 미끄러지고 6틱에 새 발에
  { const R = trick('ab_phantom', 1, { d0: 3 }); const r = inSpin(R); const side = r.map((q) => Math.abs(q.z + q.bz)); const moved = side[4] - side[0] + (side[0]);
    ok('SCENE-ball', near(moved, 0.7, 0.12) && r.every((q) => q.own === 4 && q.mode === 'owned') && r.slice(0, 5).every((q, i) => i === 0 || side[i] > side[i - 1]) && r.every((q) => Math.hypot(q.bx, q.bz) < 0.75), `팬텀의 공은 1–5틱에 옆으로 ${f2(moved)} m 미끄러져 새 발에 붙고, 내내 내 것이다`); }
  // 방향
  { const deg = (a) => (t) => ({ mx: Math.cos(a * Math.PI / 180), mz: Math.sin(a * Math.PI / 180) });
    const L = trick('ab_phantom', 1, { stick: deg(45), pre: (m) => { m.players[4].yaw = FWD; } }), R = trick('ab_phantom', 1, { stick: deg(-45) }), W = trick('ab_phantom', 1, { d0: 2.0, others: [[2.2, 1.4]] }), W2 = trick('ab_phantom', 1, { d0: 2.0, others: [[2.2, -1.4]] });
    const s = (q) => Math.sign(q.back.z - q.z0);
    ok('SCENE-side', s(L) === 1 && s(R) === -1 && s(W) === -1 && s(W2) === 1, `스틱이 옆이면 그쪽 (${s(L)}/${s(R)}), 곧으면 다른 수비가 없는 쪽 (${s(W)}/${s(W2)})`); }
  // 룰렛: 한 바퀴, 고리 안의 모두
  { const R = trick('ab_roulette', 1, { d0: 2, foe: rush, others: [[1.4, 1.2, rush], [2.4, -1.2, rush]] }); const y = inSpin(R).map((q) => q.yaw); let sum = 0; for (let i = 1; i < y.length; i++) { let d = y[i] - y[i - 1]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; sum += d; }
    ok('SCENE-ring', new Set(R.hits.map((h) => h.victim)).size === 3 && near(Math.abs(sum) * 180 / Math.PI, 360 * 24 / 26, 16) && R.lost < 0, `룰렛: 한 바퀴(${f1(Math.abs(sum) * 180 / Math.PI)}°) 돌며 둘러싼 셋 모두를 속인다 (${R.hits.map((h) => h.grade).join(' ')})`); }
  // 같은 상대에게 다시
  { const seenBy = (m) => { m.core.pl[7].abSeen = 'ab_phantom'; m.core.pl[7].abSeenT = m.simTick - 600; };
    const R = trick('ab_phantom', 1, { d0: 2.4, foe: slideAt(0), pre: seenBy }), R2 = trick('ab_phantom', 1, { d0: 3.4, v: 4, foe: slideAt(8), pre: seenBy }), N = trick('ab_phantom', 1, { d0: 3.4, v: 4, foe: slideAt(8) });
    ok('SCENE-again', R.end.grade === 'good' && R.lost < 0 && R2.end.grade !== 'perfect' && N.end.grade === 'perfect', `한 번 당한 상대에게 1200틱 안에 또 쓰면 완벽이 좋음으로 내려가고(${R.end.grade}) win 이 4틱 준다 (8틱째: 처음 ${N.end.grade}, 두 번째 ${R2.end.grade})`); }
  // 같은 순간에 느린 장면 하나, 300틱에 한 번
  { const R = trick('ab_phantom', 1, { d0: 2.4, foe: slideAt(0), pre: (m) => { m.core.abSlowAt = m.simTick - 200; } });
    ok('SCENE-slow', !R.slow && R.end.grade === 'perfect', '느린 장면은 300틱에 한 번: 200틱 전에 걸렸으면 걸지 않는다'); }
  // 성공한 뒤의 쿨다운 동안 보통 스핀은 나간다
  { const m = trick('ab_phantom', 1, { d0: 2.4, foe: slideAt(0), n: 40 }).m; const p = m.players[4]; const cd = m.core.pl[4].abCd; const had = p.hasBall; K.step(m, Z); const E = K.step(m, { ...Z, mx: 1, c: true });
    ok('SCENE-plain', had && cd > 40 && p.state === 'spin' && !p.act.ab && E.some((e) => e.type === 'dodge' && e.kind === 'spin'), `성공한 뒤 ${f1(cd)}틱이 남아 있어도 보통 스핀은 바로 나간다`); }
  // 치고 달리기
  { const miss = [], txt = [];
    for (let lv = 1; lv <= 3; lv++) {
      const R = trick('ab_burst', lv, { d0: 14, v: 6, n: 110 }); const go = R.rows.find((r) => r.mode === 'free'); const re = R.rows.find((r) => r.t > go.t && r.own === 4 && r.mode === 'owned');
      const roll = re ? re.x + re.bx - (go.x + go.bx) : 0; const N = trick(null, 0, { d0: 14, v: 6, press: 999, n: 60 });
      const fast = R.rows.filter((r) => r.v > 6 * 1.16).length; const vmax = Math.max(...R.rows.slice(8).map((r) => r.v));
      if (R.hint !== 'ab' || R.start !== 0 || R.len !== 8 || !R.end || !R.end.ok || R.end.abCd !== [200, 180, 160][lv - 1] || !near(R.end.open, [10, 8, 6][lv - 1], 1.01) || roll < 3.2 || !(re.t >= 30 && re.t <= 55)) miss.push(`${lv}단계 ${JSON.stringify([R.hint, R.start, R.len, R.end && [R.end.ok, R.end.abCd, R.end.open], f2(roll), re && re.t])}`);
      if (N.rows.some((r) => r.state === 'spin')) miss.push('누르지 않았는데 나감');
      txt.push(`${lv}단계 ${re && re.t}틱 뒤에 다시 잡음 · 공 ${f1(roll)} m · 빠르기 ${f1(vmax)}`);
    }
    const drop = trick('ab_burst', 1, { d0: 14, v: 7, sprint: true, let: 2, n: 100 }), side = trick('ab_burst', 1, { d0: 4.5, dz: 2.4, n: 100, foe: (t, m, o) => ({ mx: Math.sign(m.ball.x - o.x), mz: Math.sign(m.ball.z - o.z), sprint: true }) }), mate = trick('ab_burst', 1, { d0: 14, n: 100, pre: (m) => { K.put(m, 2, m.players[4].x + 3.4, m.players[4].z + 0.3, FWD, 0); } });
    if (!drop.end || !drop.end.ok) miss.push('달리기 단추를 놓으면 못 잡는다');
    if (side.hint !== 'ab' || !side.end || !side.end.ok || side.end.t > 34) miss.push(`옆에서 뛰어드는 수비보다 먼저 잡지 못한다 ${JSON.stringify(side.end)}`);
    if (!mate.end || !mate.end.ok) miss.push('동료가 공을 가로챈다');
    const shut = trick('ab_burst', 1, { d0: 2.2, dz: 1.2 }), wall = trick('ab_burst', 1, { d0: 5 }), stand = trick('ab_burst', 1, { d0: 14, v: 0, stick: () => ({ mx: 0, mz: 0 }) }), rushing = coming('ab_burst', 7, 0, 180, 1, rush, 40);
    if ([shut, wall, stand, rushing].some((q) => q.ev.length || q.hint === 'ab' || q.start < 0)) miss.push('맞지 않는 자리에서 나감 ' + [shut, wall, stand, rushing].map((q) => q.hint + q.ev.length).join());
    ok('SCENE-ab_burst', miss.length === 0, `치고 달리기: ${txt.join(' | ')} | 곁에 상대 · 앞이 막힘 · 서 있음 · 마주 전력으로 달려오는 수비 앞은 보통 스핀 | 달리기 단추를 놓아도, 길에 동료가 서 있어도 다시 잡음 | 옆에서 수비가 뛰어들면 짧게 차 ${side.end && side.end.t}틱 만에 잡음${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  // 내가 조종하는 동료
  { const H = trick('ab_phantom', 1, { hand: true, me: 3, d0: 2.4, foe: slideAt(0) }); const e = H.ev[0];
    const m = K.match({ hand: [['ab_phantom', 1]] }); const ab = m.players[2]; K.put(m, 7, 3, 0, -FWD, 0); K.run(m, 2, 0, 0, 6, [7]); let used = false; for (let t = 0; t < 60; t++) { K.act[2] = { mx: 1, c: t % 8 < 2 }; for (const q of K.step(m, Z)) if (q.type === 'ability') used = true; }
    ok('SCENE-hand', H.end && H.end.ok && e.hum && !used && ab.d.abHand && !ab.d.ab, '내가 움직이는 동료도 1단계로 쓴다. AI 가 모는 동안에는 나오지 않는다'); }
}

// ── 슛 ──
let FL = 24;
function shoot(id, lv, { dist = 16, z = 0, hold = 32, curl = false, wall = [], seed = 3, gk = null, aim = 0, real = false, n = 1, away = 6, foe = null, options = {} } = {}) {
  const m = K.match({ abil: id ? [[id, lv]] : null, seed, real, options });
  FL = K.D.BALANCE.field.halfLength;
  const x = FL - dist, yaw = Math.atan2(FL - x, -z);
  wall.forEach((w, i) => K.put(m, away + i, w[0], w[1], -FWD));
  K.run(m, 4, x, z, 3, wall.map((_, i) => away + i), yaw);
  if (gk) K.put(m, 5, gk[0], gk[1], -FWD);
  const R = { m, ab: [], hitN: 0, path: [] };
  let at = -1;
  for (let t = 0; t < 220; t++) {
    if (gk && at < 0) K.put(m, 5, gk[0], gk[1], -FWD);
    for (const k of Object.keys(K.act)) delete K.act[k];
    if (foe) foe(t, m);
    const E = K.step(m, { ...Z, mx: Math.sin(yaw), mz: Math.cos(yaw) + (t > hold - 10 ? aim : 0), b: t < hold, c: curl && t >= hold - 1 && t < hold + 4 });
    for (const e of E) {
      if (e.type === 'ability' && e.by === 4) R.ab.push(e);
      if (e.type === 'shot' && !R.ev) { R.ev = e; R.v = Math.hypot(m.ball.vx, m.ball.vy, m.ball.vz); R.wy = m.ball.wy; R.shot = { ...m.ball.shot }; at = t; }
      if (at >= 0 && e.type === 'shotThrough') R.hitN += 1;
      if (at >= 0 && (e.type === 'save' || e.type === 'ballBody' || e.type === 'parry' || e.type === 'catch') && !R.stop) R.stop = { t: t - at, type: e.type, ...e };
      if (e.type === 'goal') R.goal = true;
      if (e.type === 'loose' || (e.type === 'steal' && at < 0)) R.lost = true;
    }
    if (at >= 0) { R.path.push([m.ball.x, m.ball.y, m.ball.z, m.players[5].vx, m.players[5].vz, m.players[5].state]); if (t - at >= n) break; }
  }
  return R;
}
const swerve = (P) => { const cut = P.findIndex((q, i) => q[0] >= FL - 0.4 || (i > 0 && (q[0] < P[i - 1][0] - 0.02 || Math.abs(q[1] - P[i - 1][1]) > 0.6))), E = cut > 0 ? P.slice(0, cut) : P, A = E[0], B = E[E.length - 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]); let d = 0; for (const q of E) d = Math.max(d, Math.abs(((q[0] - A[0]) * (B[2] - A[2]) - (q[2] - A[2]) * (B[0] - A[0])) / L)); return d; };

function shots() {
  { const miss = [], N = shoot(null, 0), F = shoot(null, 0, { hold: 26 });
    const men = (lv) => [[FL - 11, 0.0], [FL - 9, 0], [FL - 7, 0]].map(([x, z]) => [x, z]);
    for (let lv = 1; lv <= 3; lv++) {
      const R = shoot('ab_cannon', lv), H = shoot('ab_cannon', lv, { hold: 26 }), k = [1.04, 1.06, 1.08][lv - 1], T = shoot('ab_cannon', lv, { hold: 15 });
      if (!near(R.v / N.v, k, 0.004) || !near(H.v / F.v, k, 0.004)) miss.push(`${lv}단계 빠르기 ×${f2(R.v / N.v)}`);
      if (R.shot.thruMax !== 3 || R.shot.thruKeep !== [0.8, 0.83, 0.85][lv - 1] || H.shot.thruMax) miss.push(`뚫기 ${R.shot.thruMax}/${R.shot.thruKeep}`);
      if (T.ab.length) miss.push('반만 모은 슛에도 나옴');
    }
    // 세 사람이 겹쳐 선 길: 보통 금색 슛은 둘까지, 무쇠 발등은 셋
    const through = (id) => { const y = shoot(id, 1); const u = y.path; const A = u[0]; const v = [y.m.ball.vx, y.m.ball.vz]; const s = Math.hypot(...v); const men = [3, 5, 7].map((d) => [A[0] + (v[0] / s) * d, A[2] + (v[1] / s) * d]); return shoot(id, 1, { wall: men, n: 60 }); };
    const T0 = through(null), T1 = through('ab_cannon'); const cnt = (r) => (r.m.ball.shot ? bits(r.m.ball.shot.thru) : r.hitN);
    ok('SCENE-ab_cannon', miss.length === 0 && Math.max(cnt(T1), T1.hitN) === 3 && Math.max(cnt(T0), T0.hitN) === 2, `무쇠 발등: 빠르기 ×1.04/1.06/1.08 (${f1(N.v)} → ${f1(shoot('ab_cannon', 3).v)} m/s) · 금색이면 겹쳐 선 몸 ${Math.max(cnt(T1), T1.hitN)}명을 뚫음(보통 ${Math.max(cnt(T0), T0.hitN)})${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  { const miss = [], o = { dist: 17, z: 5, hold: 34, curl: true, n: 70, gk: [FL + 2, 12] }, N = shoot(null, 0, o); let last = 0; const sw = [swerve(N.path)];
    for (let lv = 1; lv <= 3; lv++) { const R = shoot('ab_banana', lv, o); if (!near(R.wy / N.wy, [1.2, 1.25, 1.3][lv - 1], 0.004) || !near(R.v / N.v, [1.03, 1.04, 1.05][lv - 1], 0.004) || R.ev.style !== 'curl') miss.push(`${lv}단계 회전 ×${f2(R.wy / N.wy)} 빠르기 ×${f2(R.v / N.v)} ${R.ev.style}`); last = R; sw.push(swerve(R.path)); }
    ok('SCENE-ab_banana', miss.length === 0 && sw[1] > sw[0] * 1.12 && sw[3] > sw[1] && last.goal !== false && !shoot('ab_banana', 1).ab.length, `바나나 슛: 회전 ×1.20/1.25/1.30 · 빠르기 ×1.03/1.04/1.05 · 옆으로 휜 거리 ${sw.map(f2).join(' → ')} m · 곧은 슛에는 나오지 않음${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  { const miss = [], base = shoot(null, 0, { dist: 20 });
    for (let lv = 1; lv <= 3; lv++) {
      const R = shoot('ab_knuckle', lv, { dist: 20 }); if (R.shot.read !== lv + 1 || R.ev.style !== 'knuckle' || !near(R.v, base.v, 0.1) || !R.ab.length) miss.push(`${lv}단계 ${R.shot.read} ${R.ev.style} ${f2(R.v)}`);
    }
    const close = shoot('ab_knuckle', 3, { dist: 14 }), half = shoot('ab_knuckle', 3, { dist: 20, hold: 26 });
    // 진짜 골키퍼가 몸을 던지는 틱 · 골 · 흔들림 (스틱을 앞으로 민 채 차도 춤춘다)
    const T = [0, 1, 3].map((lv) => { const q = { on: 0, goal: 0, dive: [], n: 0, dev: 0 }; for (let i = 0; i < 48; i++) { const o = { dist: [18.5, 20, 23, 26][i % 4], z: [-5, 0, 5][i % 3], seed: i + 1, n: 80 }; const R = shoot(lv ? 'ab_knuckle' : null, lv, { ...o, real: true }); q.n += 1; q.on += R.ev.onTarget ? 1 : 0; q.goal += R.goal ? 1 : 0; const k = R.path.findIndex((x) => /dive/i.test(x[5])); q.dive[i] = k; q.dev += swerve(shoot(lv ? 'ab_knuckle' : null, lv, { ...o, gk: [FL + 3, 14] }).path) / 48; } return q; });
    const later = (q) => { const d = q.dive.map((k, i) => (k >= 0 && T[0].dive[i] >= 0 ? k - T[0].dive[i] : null)).filter((x) => x !== null).sort((x, y) => x - y); return [d[d.length >> 1], d.length]; };
    ok('SCENE-ab_knuckle', miss.length === 0 && !close.ab.length && !half.ab.length && T[2].dev > 0.25 && T[2].on >= T[0].on && T[2].goal > T[0].goal, `춤추는 무회전: 16 m 밖의 금색 슛에만 · 골키퍼가 2/3/4틱 늦음 (진짜 골키퍼가 몸을 던지는 때의 가운데값 +${later(T[1])[0]} · +${later(T[2])[0]}틱) · 옆으로 춤추는 폭 ${T.map((q) => f2(q.dev)).join(' → ')} m · 틀 안 ${T.map((q) => q.on).join(' → ')} · 골 ${T.map((q) => q.goal).join(' → ')} (48번 가운데)${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  { const miss = [], N = shoot(null, 0, { dist: 22 }), sd = (id, lv) => { const v = []; for (let s = 1; s <= 60; s++) { const R = shoot(id, lv, { dist: 22, hold: 26, seed: s, options: { drama: false } }); v.push(Math.atan2(R.m.ball.vz, R.m.ball.vx)); } const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
    for (let lv = 1; lv <= 3; lv++) { const R = shoot('ab_long', lv, { dist: 22 }); if (!near(R.v / N.v, [1.05, 1.07, 1.09][lv - 1], 0.004) || !R.ab.length) miss.push(`${lv}단계 ×${f2(R.v / N.v)}`); }
    const e0 = sd(null, 0), e1 = sd('ab_long', 1) / e0, e3 = sd('ab_long', 3) / e0;      // 흔들림의 크기만 견준다: 아까운 슛의 규칙(POLISH_SPEC 2.3)은 끄고, 그 규칙과의 약속은 바로 아래에서 본다
    ok('SCENE-ab_long', miss.length === 0 && near(e1, 0.8, 0.05) && near(e3, 0.7, 0.05) && !shoot('ab_long', 1, { dist: 16 }).ab.length, `중거리 한 방: 18 m 밖의 모든 슛 · 빠르기 ×1.05/1.07/1.09 · 흔들림 ×${f2(e1)}(1단계) ×${f2(e3)}(3단계)${miss.length ? ' | ' + miss.join(' | ') : ''}`);
    // 도전 모드의 처음 값(토막 모두)에서: 멀다는 까닭만으로는 빗나가지 않는다. 기술이 없으면 같은 자리의 슛이 밀려난다
    const off = (id, lv) => { let far = 0; for (let s = 1; s <= 60; s++) { const R = shoot(id, lv, { dist: 22, hold: 26, seed: s, real: true }); if (R.shot && R.shot.why === 'far') far += 1; } return far; };
    const f0 = off(null, 0), f1 = off('ab_long', 1);
    ok('SCENE-ab_long-steady', f0 >= 10 && f1 === 0, `중거리 한 방: 22 m 에서 덜 모은 슛이 멀다는 까닭으로 밀려난 수 ${f0} → ${f1} (60번)`); }
}
const bits = (n) => { let c = 0; for (let v = n | 0; v; v &= v - 1) c += 1; return c; };

// ── 플레이 ──
/** 상대 8 이 공을 땅으로 v m/s 로 굴리고, 내 선수(4)가 길에서 off m 옆에 서 있다. 받았으면 { t, … } */
function cutPass(id, lv, { off = 0, v = 14, from = 8, me = 4, stand = 6, abThrough = null, ctrl = true } = {}) {
  const m = K.match({ abil: id ? [[id, lv]] : null, foes: abThrough ? { [from]: [['ab_through', abThrough]] } : null });
  K.clear(m, [me, from]); K.put(m, from, 8, 0, -FWD); K.put(m, me, 8 - stand, off, FWD);
  K.give(m, from); K.step(m, Z); K.put(m, me, 8 - stand, off, FWD); m.players[me].protect = 0;
  const b = m.ball, r = b.y;
  b.mode = 'free'; b.owner = -1; for (const p of m.players) p.hasBall = false;
  Object.assign(b, { x: 7.2, z: 0, vx: -v, vy: 0, vz: 0, wx: 0, wy: 0, wz: v / r, lastTouch: from, lastTouchTeam: 1, grounded: true, spin: 0 });
  b.pass = { from, to: -1, kind: 'ground', tx: -10, tz: 0, tick: m.simTick, near: 0 };
  m.players[from].reacq = 30;
  const R = { m, ab: [] };
  for (let t = 0; t < 60; t++) { const E = K.step(m, Z); for (const e of E) { if (e.type === 'ability') R.ab.push(e); if (e.type === 'steal' && e.by === me) R.got = { t, protect: m.players[me].protect }; } if (R.got) break; }
  return R;
}
const edge = (lo, hi, f) => { for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (f(mid)) lo = mid; else hi = mid; } return lo; };

function slideScene(id, lv, { d = 2.6, off = 0, hold = false, me = 4, foeTrick = null, foe = null, n = 70, facing = FWD } = {}) {
  // 상대 9 가 공을 갖고 서 있고, 내 선수가 슬라이딩한다 (축구식: 패스 단추 lob 이 수비 때 슬라이딩)
  const m = K.match({ abil: id ? [[id, lv]] : null, foes: foeTrick ? { 9: [[foeTrick, 1]] } : null, scheme: 'classic' });
  K.clear(m, [me, 9]); K.put(m, 9, 0, 0, -FWD); K.put(m, me, -d, off, FWD); K.give(m, 9); K.step(m, Z); K.step(m, Z);
  K.put(m, 9, 0, 0, -FWD); m.players[9].protect = 0; K.put(m, me, -d, off, FWD, 5); m.ball.x = -0.5; m.ball.z = 0;
  const p = m.players[me], R = { m, ab: [], lock: 0, len: 0 };
  for (let t = 0; t < n; t++) {
    for (const k of Object.keys(K.act)) delete K.act[k];
    if (foe) K.act[9] = foe(t, m) || {};
    const E = K.step(m, { ...Z, mx: 1, b: t < 3 });
    for (const e of E) { if (e.type === 'ability') R.ab.push({ t, ...e }); if (e.type === 'steal' && e.by === me && !R.got) R.got = { t, bx: Math.hypot(m.ball.x - p.x, m.ball.z - p.z) }; if (e.type === 'ability' && e.by === 9 && e.stage === 'hit') R.fooled = e.grade; }
    if (p.state === 'slide') { R.len = p.stateLen; R.slid = t; } else if (R.slid !== undefined && R.up === undefined) { R.up = t; R.lock = m.core.pl[me].slideLock; }
  }
  R.foeHas = m.players[9].hasBall;
  return R;
}

/** 내 선수(4)가 비스듬히 뛰는 동료(3)에게 스루 패스를 준다 → { E 패스 사건 + 날아간 쪽 a, ab 기술의 사건 … } */
function thread(id, lv, seed = 1) { const m = K.match({ abil: id ? [[id, lv]] : null, seed }); K.put(m, 3, 6, 4, FWD, 4); K.run(m, 4, -4, 0, 4, [3]); let E = null; const ab = []; let done = null; for (let t = 0; t < 120; t++) { const q = m.players[3], bb = m.ball, dx = E ? bb.x + bb.vx * 0.35 - q.x : 1, dz = E ? bb.z + bb.vz * 0.35 - q.z : 0, dd = Math.hypot(dx, dz) || 1; K.act[3] = { mx: dx / dd, mz: dz / dd, sprint: true }; const ev = K.step(m, { ...Z, mx: 0.93, mz: 0.37, through: t < 6 }); for (const e of ev) { if (e.type === 'pass' && !E) E = { ...e, a: Math.atan2(m.ball.vz, m.ball.vx), pass: { ...m.ball.pass } }; if (e.type === 'ability') ab.push(e); if (e.type === 'passDone') done = t; } } return { E, ab, done }; }
function play() {
  { const miss = [], e = [0, 1, 2, 3].map((lv) => edge(0.1, 1.6, (off) => !!cutPass(lv ? 'ab_cut' : null, lv, { off }).got)), w = [0, 1, 2, 3].map((lv) => edge(10, 45, (v) => !!cutPass(lv ? 'ab_cut' : null, lv, { v, off: 0 }).got));
    for (let lv = 1; lv <= 3; lv++) if (!near(e[lv] - e[0], [0.12, 0.16, 0.2][lv - 1], 0.04) || !near(w[lv] / w[0], [1.06, 1.08, 1.1][lv - 1], 0.03)) miss.push(`${lv}단계 +${f2(e[lv] - e[0])} m ×${f2(w[lv] / w[0])}`);
    const R = cutPass('ab_cut', 1, { off: 0.3 }); if (!R.got || !near(R.got.protect, 12, 1.01) && R.got.protect < 11 || R.ab.length !== 3 || !R.ab[2].ok) miss.push('보호 ' + JSON.stringify(R.got));
    ok('SCENE-ab_cut', miss.length === 0, `길목 가로채기: 옆으로 닿는 거리 ${e.map(f2).join(' → ')} m · 잡는 공의 빠르기 ${w.map(f1).join(' → ')} m/s · 뒤에 12틱 보호${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  { const miss = [], N = slideScene(null, 0, { d: 6 }); const e = [0, 1, 2, 3].map((lv) => edge(1.5, 7, (d) => !!slideScene(lv ? 'ab_clean' : null, lv, { d, n: 50 }).got));
    for (let lv = 1; lv <= 3; lv++) { const W = slideScene('ab_clean', lv, { d: 6 }); if (!near(W.lock, [20, 15, 10][lv - 1], 1.01)) miss.push(`${lv}단계 묶임 ${W.lock}`); const G = slideScene('ab_clean', lv); if (!G.got || !near(G.got.bx, 0.45, 0.2) || !G.ab.some((x) => x.stage === 'end' && x.ok)) miss.push(`${lv}단계 뺏기 ${JSON.stringify(G.got)}`); if (!near(e[lv] - e[0], [0.12, 0.16, 0.2][lv - 1], 0.03)) miss.push(`${lv}단계 거리 +${f2(e[lv] - e[0])}`); }
    const G0 = slideScene(null, 0), G1 = slideScene('ab_clean', 1);
    if (G0.len - G1.len !== 4) miss.push(`일어나기 ${G0.len}/${G1.len}`);
    ok('SCENE-ab_clean', miss.length === 0 && near(N.lock, 30, 1.01), `깨끗한 태클: 공까지 닿는 거리 ${e.map(f2).join(' → ')} m · 빗나간 뒤 30 → 20/15/10틱 · 뺏으면 4틱 먼저 일어남 · 공은 발 앞 0.45 m${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  { const miss = []; const go = thread;
    const N = go(null, 0);
    if (!N.E || N.E.kind !== 'through') miss.push('스루가 나오지 않음 ' + (N.E && N.E.kind)); else for (let lv = 1; lv <= 3; lv++) { const R = go('ab_through', lv); if (!near(R.E.speed / N.E.speed, [1.04, 1.06, 1.08][lv - 1], 0.01) || R.E.pass.abTrap !== [0.9, 0.86, 0.82][lv - 1]) miss.push(`${lv}단계 ×${f2(R.E.speed / N.E.speed)} ${R.E.pass.abTrap}`); if (!R.ab.length || R.ab[R.ab.length - 1].stage !== 'end') miss.push('끝 사건이 없음'); }
    const sp = (id, lv) => { const v = []; for (let s = 1; s <= 50; s++) v.push(go(id, lv, s).E.a); const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
    const s0 = sp(null, 0), s1 = sp('ab_through', 1) / s0, s3 = sp('ab_through', 3) / s0; const L = go('ab_through', 1);
    ok('SCENE-ab_through', miss.length === 0 && near(s1, 0.8, 0.08) && near(s3, 0.6, 0.08), `낚싯줄 패스: 빠르기 ×1.04/1.06/1.08 · 흔들림 ×${f2(s1)}(1단계) ×${f2(s3)}(3단계) · 이어짐 ${L.ab.length ? L.ab[L.ab.length - 1].ok : ''}${miss.length ? ' | ' + miss.join(' | ') : ''}`); }
  head();
}

/** 옆에서 날아온 공(머리 위 2.1 m)을 골문 앞의 내 선수가 헤딩한다. at 틱에 누른다. btn b 슛 · a 패스 */
function header(lv, { at = 24, seed = 2, btn = 'b', T = 40, y = 2.1 } = {}) {
  const m = K.match({ abil: lv ? [['ab_head', lv]] : null, seed });
  FL = K.D.BALANCE.field.halfLength;
  K.clear(m, [4]); K.put(m, 4, FL - 8, 0, FWD, 0); K.step(m, Z); K.put(m, 4, FL - 8, 0, FWD, 0);
  const s = T / 60;
  K.script.debugScenario(m, { type: 'ball', x: FL - 7.7, y: y - s * 4.2 + 10 * s * s, z: -10 * s, vx: 0, vy: 4.2, vz: 10 });
  const R = { m, ab: [] }, b = m.ball, p = m.players[4];
  for (let t = 0; t < 90; t++) {
    const E = K.step(m, { ...Z, [btn]: t >= at && t < at + 3 });
    if (p.state === 'aerial' && R.timing === undefined) { R.timing = p.act.timing; R.sub = p.sub; }
    if (!p.grounded && R.vy === undefined) R.vy = p.vy;
    for (const e of E) { if (e.type === 'ability') R.ab.push(e); if ((e.type === 'shot' || e.type === 'pass' || (e.type === 'kick' && e.kind === 'headerPass')) && e.by === 4 && !R.ev) { R.ev = e; R.v = Math.hypot(b.vx, b.vy, b.vz); } }
    if (R.ev) break;
  }
  return R;
}
function head() {
  const miss = [], row = (lv) => { const out = {}; for (let at = 8; at <= 44; at++) { const R = header(lv, { at }); if (R.ev) out[at] = R; } return out; };
  const T = [0, 1, 2, 3].map(row); const perf = T.map((o) => Object.keys(o).filter((k) => o[k].timing === 'perfect').length);
  const any = (o) => Object.values(o).find((r) => r.vy) || {};
  const jump = T.map((o) => (any(o).vy || 0)); const j = jump.map((v) => v / (jump[0] || 1));
  const common = Object.keys(T[0]).find((k) => T[1][k] && T[1][k].timing === T[0][k].timing);
  const sp = common ? T[1][common].v / T[0][common].v : 0;
  for (let lv = 1; lv <= 3; lv++) if (!near(j[lv], [5.35, 5.45, 5.55][lv - 1] / 5.2, 0.006)) miss.push(`${lv}단계 점프 ×${f2(j[lv])}`);
  if (!near(sp, 1.05, 0.02)) miss.push(`빠르기 ×${f2(sp)}`);
  if (!(perf[1] === perf[0] + 2 && perf[3] === perf[0] + 4)) miss.push(`완벽의 틱 ${perf.join('/')}`);
  const R = T[1][common]; if (!R || !R.ab.length) miss.push('사건이 없음');
  ok('SCENE-ab_head', miss.length === 0, `떡메 헤딩: 점프 5.35/5.45/5.55 · 완벽의 폭 ${perf.join(' → ')}틱 · 빠르기 ×${f2(sp)}${miss.length ? ' | ' + miss.join(' | ') : ''}`);
}

function special() {
  const get = K.D.getSpecial; const ids = ['c_shot_blast', 'c_dribble_whirl', 'c_defense_wall'];
  const miss = ids.filter((id) => !get(id + '@fire') && !get(id)); const seen = [];
  for (const pow of [62, 66, 70]) {
    const c = JSON.parse(JSON.stringify(K.config())); const d = c.home.lineup[4]; d.specials = { ...d.specials, shot: get('c_shot_blast@fire') ? 'c_shot_blast@fire' : 'c_shot_blast' }; d.spPow = { shot: pow };
    c.options = { ...c.options, mySlot: 4, autoSwitch: 'off', hazards: false };
    const m = K.script.createMatch(c); for (let i = 0; i < 2000 && m.phase !== 'play'; i++) K.script.step(m, [Z]);
    FL = K.D.BALANCE.field.halfLength; K.run(m, 4, FL - 12, 0, 3); m.players[4].ki = 3;
    let p = 0; for (let t = 0; t < 400 && !p; t++) { m.players[4].ki = Math.max(m.players[4].ki, t < 60 ? 3 : 0); K.step(m, { ...Z, mx: 1, s: t < 50 }); for (const s of m.specials || []) p = p || s.power; if (m.ball.sp) p = p || m.ball.sp.power; }
    seen.push(p);
  }
  ok('SCENE-special', miss.length === 0 && seen.join() === '62,66,70', `첫 필살기: 대포 슛의 힘이 단계를 따른다 (62 · 66 · 70 → ${seen.join(' · ')})${miss.length ? ' | 자료 없음 ' + miss.join() : ''}`);
}

// ── 4.6 의 답 ─────────────────────────────────────────────────────────────────
async function answer() {
  K = await loadKit(ROOT);
  FL = K.D.BALANCE.field.halfLength;
  const keep = (t, m, o, p) => ({ mx: Math.sign(o.x - p.x) * (o.x - p.x < 2.7 ? 1 : 0), sprint: true });          // 달려들지 않고 2.6 m 를 지킨다
  { const F = trick('ab_phantom', 3, { d0: 2.9, foe: rush }), A = trick('ab_phantom', 3, { d0: 2.9, foe: (t, m, o, p) => (t < 18 ? keep(t, m, o, p) : { mx: -1, mz: Math.sign(p.z - o.z), b: t < 22 }) }), B = trick('ab_phantom', 3, { d0: 2.4, foe: slideAt(0), others: [[4.4, -0.95, (t) => (t >= 9 && t < 12 ? { mx: -1, b: true } : {})]] });
    ok('ANSWER-ab_phantom', F.end.ok && F.lost < 0 && A.end.grade === 'plain' && A.stolen > 0 && B.stolen > 0, `팬텀: 달려들면 제쳐진다(${F.end.grade}). 2.6 m 를 지키면 ${A.end.grade}이고 끝난 뒤 뺏는다. 뒤에 한 명이 더 서도 뺏는다`); }
  { const F = trick('ab_step', 3, { d0: 2.4, foe: slideAt(0) }), A = trick('ab_step', 3, { d0: 3.4, v: 4.6, pre: (m) => { m.core.pl[7].abSeen = 'ab_step'; m.core.pl[7].abSeenT = m.simTick - 300; }, foe: (t, m, o, p) => (t < 19 ? {} : { mx: Math.sign(p.x - o.x), mz: p.z - o.z, b: t < 23 }) });
    ok('ANSWER-ab_step', F.end.ok && F.lost < 0 && A.end.grade === 'plain' && A.stolen > 0, `헛다리: 달려들면 속는다(${F.end.grade}). 한 번 본 사람이 서서 공을 보면 ${A.end.grade}이고 뺏는다`); }
  { const F = trick('ab_burst', 1, { d0: 14, n: 100 });                                          // 수비가 길목 가까이 있다가 누르는 순간 온 힘을 다해 뛰어든다: 자리 넷 × 방향 넷 × 거리. 이미 전력으로 오던 수비는 단추가 바뀌지 않게 하는 것이 답이다
    const cut = (t, m, o) => { const b = m.ball, dx = b.x + b.vx * 0.25 - o.x, dz = b.z + b.vz * 0.25 - o.z, h = Math.hypot(dx, dz) || 1; return { mx: dx / h, mz: dz / h, sprint: true, a: Math.hypot(b.x - o.x, b.z - o.z) < 1.3 && t % 8 < 2 }; };
    const grid = (k, lanes) => { const g = { all: 0, n: 0, win: 0 };
      for (const ang of k ? [180, 150, 120, 90] : [180]) for (const dz of lanes) for (let d0 = 3; d0 <= 12; d0 += 0.75) {
        const A = k ? coming('ab_burst', d0, dz, ang, k, cut, 60) : trick('ab_burst', 1, { d0, dz, foe: cut, n: 60 });
        g.all++; if (A.hint !== 'ab') continue;
        g.n++; if (A.end && (!A.end.ok || (A.stolen && A.stolen - A.end.t <= 12))) g.win++;          // 굴러갈 때, 또는 다시 잡자마자
      }
      g.p = g.win / g.n; return g; };
    const S = grid(0, [0, 0.75, 1.5]), J = grid(0.35, [0, 0.75, 1.5]), O = grid(0.35, [3, 4.5]), R = grid(1, [0, 0.75, 1.5]); const say = (g) => `${g.win}/${g.n}(${f1(100 * g.p)}%)`;
    ok('ANSWER-ab_burst', F.end.ok && F.stolen === undefined && S.p >= 0.35 && J.p >= 0.35 && J.p > O.p * 1.2, `치고 달리기: 비어 있으면 다시 잡는다. 길목(가는 길 옆 1.5 m 안)에 있던 수비가 누르는 순간 뛰어들면 서 있다가 ${say(S)}, 걷다가 ${say(J)} 뺏는다. 옆으로 3 m 넘게 떨어져 있었으면 ${say(O)}. 이미 전력으로 길목을 달리던 수비 앞에서는 ${R.all}장면 가운데 ${R.all - R.n}번 단추가 바뀌지 않는다`); }
  { const F = trick('ab_roulette', 1, { d0: 2.2, foe: slideAt(0) }), A = trick('ab_roulette', 1, { d0: 4.9, foe: (t) => (t >= 16 && t < 20 ? { mx: -1, b: true } : {}) });
    ok('ANSWER-ab_roulette', F.end.ok && F.lost < 0 && A.end.grade === 'plain' && A.stolen > 0, `룰렛: 도는 곳에 달려들면 당한다. 끝나는 자리에서 기다리다 나오면 뺏는다 (${A.end.grade})`); }
  { const wins = [0, 0]; for (let s = 1; s <= 12; s++) { const A = shoot('ab_cannon', 3, { seed: s, wall: [[FL - 13.2, 0]], foe: (t) => { K.act[6] = t < 26 ? { mx: -1, a: t % 10 === 8 } : {}; } }); if (!A.ev || A.lost) wins[0] += 1; const B = shoot('ab_cannon', 3, { seed: s, n: 80, gk: [FL - 1, -1.2] }); if (B.ev) wins[1] += 1; }
    ok('ANSWER-ab_cannon', wins[0] >= 10 && wins[1] === 12, `무쇠 발등: 모으는 동안 붙으면 12번 가운데 ${wins[0]}번 차지 못한다 (혼자 두면 ${wins[1]}번 찬다)`); }
  { const o = { dist: 17, z: 5, hold: 34, curl: true, n: 90, aim: -0.9 }; const R = shoot('ab_banana', 3, { ...o, gk: [FL + 2, 12] }); const at = R.path.find((q) => q[0] >= FL - 0.9); const A = shoot('ab_banana', 3, { ...o, gk: [FL - 0.9, at ? at[2] : -1.5] });
    ok('ANSWER-ab_banana', !!at && !!A.stop && !A.goal && R.shot.read === undefined, `바나나 슛: 공이 휘어 들어오는 먼 골대 쪽에 선 골키퍼가 막는다 (${A.stop && A.stop.type}). 골키퍼가 늦게 읽지도 않는다`); }
  { const R = shoot('ab_knuckle', 3, { dist: 20, n: 90, gk: [FL + 2, 12] }), A = shoot('ab_knuckle', 3, { dist: 20, n: 90, gk: [FL - 15.5, 0] });
    ok('ANSWER-ab_knuckle', !!R.ev && !!A.stop && !A.goal, `춤추는 무회전: 차기 전에 나온 골키퍼가 막는다 (${A.stop && A.stop.type}, 찬 뒤 ${A.stop && A.stop.t}틱)`); }
  { const y = shoot('ab_long', 3, { dist: 22, hold: 26 }); const A = shoot('ab_long', 3, { dist: 22, hold: 26, n: 40, wall: [[y.path[0][0] + 1.6, y.path[0][2] + 1.6 * Math.tan(Math.atan2(y.m.ball.vz, y.m.ball.vx))]] });
    ok('ANSWER-ab_long', !!A.stop || A.lost || !A.ev, `중거리 한 방: 혼자 두지 않고 앞을 막으면 몸에 맞는다 (${A.stop ? A.stop.type : A.lost ? '차지 못함' : ''})`); }
  { const far = cutPass('ab_cut', 3, { off: 1.6 }), hi = (() => { const R = cutHigh('ab_cut', 3); return R; })(), low = cutPass('ab_cut', 3, { off: 0.7 });
    ok('ANSWER-ab_cut', !!low.got && !far.got && !hi, '길목 가로채기: 길에서 멀 때 일찍 주거나 띄워 주면 끊지 못한다'); }
  { const go = (press) => slideScene('ab_clean', 3, { foeTrick: 'ab_phantom', d: 3, foe: (t, m) => { if (press && t >= 2) m.players[9].ai.abGo = m.simTick + 2; return { mx: -1, c: press && t >= 2 && t < 5 }; } });
    const F = go(false), A = go(true);
    ok('ANSWER-ab_clean', !!F.got && !A.got && A.foeHas && A.fooled === 'perfect', `깨끗한 태클: 가만히 있으면 뺏기지만, 팬텀을 맞춰 쓰면 태클이 헛돈다 (${A.fooled})`); }
  { const on = [throughEdge(0.1, 0), throughEdge(0.1, 1), throughEdge(0.1, 3)], late = [throughEdge(0.1, 0), throughEdge(0.1, 1, false), throughEdge(0.1, 3, false)];
    ok('ANSWER-ab_through', near(on[2], on[0], 0.2) && late[1] < late[0] * 0.95 && late[2] < late[0] * 0.88, `낚싯줄 패스: 찬 순간 길 위에 서 있던 수비는 보통 스루처럼 끊는다 (잡는 빠르기 ${on.map(f1).join(' → ')} m/s). 뒤늦게 뛰어든 수비는 덜 끊는다 (${late.map(f1).join(' → ')} m/s)`); }
  { const lowBall = groundCross();
    ok('ANSWER-ab_head', !lowBall, '떡메 헤딩: 낮은 크로스에는 뛰어오를 일이 없어 나오지 않는다'); }
}
/** 띄운 공이 머리 위로 지나간다 */
function cutHigh(id, lv) {
  const m = K.match({ abil: [[id, lv]] }); K.clear(m, [4, 8]); K.put(m, 8, 8, 0, -FWD); K.put(m, 4, 2, 0, FWD); K.give(m, 8); K.step(m, Z); K.put(m, 4, 2, 0, FWD);
  const b = m.ball; for (const p of m.players) p.hasBall = false;
  Object.assign(b, { mode: 'free', owner: -1, x: 7.2, y: 0.5, z: 0, vx: -12, vy: 10, vz: 0, wx: 0, wy: 0, wz: 0, lastTouch: 8, lastTouchTeam: 1, grounded: false }); b.pass = { from: 8, to: -1, kind: 'lob', tx: -10, tz: 0, tick: m.simTick, near: 0 };
  let got = false; for (let t = 0; t < 50; t++) for (const e of K.step(m, Z)) if (e.type === 'steal' && e.by === 4) got = true; return got;
}
/** 상대가 낚싯줄 패스로 찬 공을 길에서 off m 옆의 우리 선수가 잡을 수 있는 가장 빠른 공. lv 0 = 보통 스루, stood = 찬 순간 길 위에 서 있었다 (아니면 뒤늦게 뛰어들었다) */
function throughEdge(off, lv, stood = true) {
  return edge(8, 45, (v) => {
    const m = K.match({ foes: { 8: [['ab_through', 1]] } }); K.clear(m, [2, 8]); K.put(m, 8, 8, 0, -FWD); K.put(m, 2, 2, off, FWD); K.give(m, 8); K.step(m, Z); K.put(m, 2, 2, off, FWD);
    m.players[2].ctrl = -1; const b = m.ball; for (const p of m.players) p.hasBall = false;
    Object.assign(b, { mode: 'free', owner: -1, x: 7.2, z: 0, vx: -v, vy: 0, vz: 0, wx: 0, wy: 0, wz: v / b.y, lastTouch: 8, lastTouchTeam: 1, grounded: true });
    b.pass = { from: 8, to: -1, kind: 'through', tx: -10, tz: 0, tick: m.simTick, near: 0 }; if (lv) { b.pass.abTrap = [0.9, 0.86, 0.82][lv - 1]; b.pass.abLane = stood ? 1 << 2 : 0; }
    m.players[8].reacq = 40;
    for (let t = 0; t < 50; t++) for (const e of K.step(m, Z)) if (e.type === 'steal' && e.by === 2) return true;
    return false;
  });
}
function groundCross() {
  const m = K.match({ abil: [['ab_head', 3]] }); K.clear(m, [4, 3]); K.put(m, 3, FL - 5, 11, Math.PI); K.put(m, 4, FL - 6, 0, FWD); K.give(m, 3); K.step(m, Z); K.put(m, 4, FL - 6, 0, FWD);
  const b = m.ball; for (const p of m.players) p.hasBall = false;
  Object.assign(b, { mode: 'free', owner: -1, x: FL - 5.5, z: 10, vx: 0, vy: 0, vz: -14, wx: 0, wy: 0, wz: 0, lastTouch: 3, lastTouchTeam: 0, grounded: true }); b.pass = { from: 3, to: 4, kind: 'ground', tx: FL - 6, tz: 0, tick: m.simTick, near: 0 }; m.players[3].reacq = 40;
  let used = false; for (let t = 0; t < 70; t++) for (const e of K.step(m, { ...Z, b: t > 24 && t < 30 })) if (e.type === 'ability' && e.id === 'ab_head') used = true; return used;
}

// ── 같은 누름 ─────────────────────────────────────────────────────────────────
async function press() {
  K = await loadKit(ROOT);
  const { createInput } = await import(pathToFileURL(path.join(ROOT, 'src/core/input.js')).href);
  const { createBus } = await import(pathToFileURL(path.join(ROOT, 'src/core/bus.js')).href);
  const rig = (scheme) => {
    const L = new Map(), st = { b: new Array(17).fill(0), axes: [0, 0, 0, 0] };
    globalThis.window = { addEventListener: (t, f) => L.set(t, f), removeEventListener: (t) => L.delete(t) };
    Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [{ index: 0, connected: true, mapping: 'standard', axes: st.axes.slice(), buttons: st.b.map((v) => ({ pressed: v >= 0.5, value: v })) }, null, null, null], maxTouchPoints: 0 }, configurable: true, writable: true });
    let q = []; globalThis.requestAnimationFrame = (f) => q.push(f); globalThis.cancelAnimationFrame = () => {};
    const input = createInput({ bus: createBus(), settings: { haptics: false, controlScheme: scheme }, params: {}, match: { cfg: { humans: [{ team: 0 }] } }, loop: { running: true, paused: false }, save: null }); input.attach();
    return { input, key: (c, d) => L.get(d ? 'keydown' : 'keyup')({ code: c, target: null, repeat: false, preventDefault() {} }), pad: (i, v) => { st.b[i] = v; }, axis: (x) => { st.axes[0] = x; }, poll: () => { const f = q; q = []; f.forEach((x) => x()); } };
  };
  const WAYS = [
    ['키보드 축구식 C', 'football', 'kb', { right: 'ArrowRight', c: 'KeyC', b: 'KeyD' }], ['키보드 옛 방식 L', 'classic', 'kb', { right: 'KeyD', c: 'KeyL', b: 'KeyK' }],
    ['패드 축구식 LT', 'football', 'pad0', { c: 6, b: 1 }], ['터치 회피', 'football', 'touch', {}],
  ];
  const JOBS = [['ab_phantom', { d0: 3 }], ['ab_step', { d0: 3 }], ['ab_roulette', { d0: 3 }], ['ab_burst', { d0: 14 }], ['ab_cannon', { shot: true }], ['ab_long', { shot: true, dist: 22 }]];
  const off = [], took = [];
  for (const [id, o] of JOBS) {
    const got = [];
    for (const [name, scheme, dev, M] of WAYS) {
      const r = rig(scheme); FL = K.D.BALANCE.field.halfLength;
      const m = K.match({ abil: [[id, 2]], scheme, device: dev });
      const x = o.shot ? FL - (o.dist || 16) : -5;
      K.put(m, 7, x + (o.shot ? 30 : o.d0), o.shot ? 12 : 2, -FWD); K.run(m, 4, x, o.shot ? 0 : 2, 5, o.shot ? [] : [7]);
      const hold = o.shot ? 32 : 3; const E = []; let seenAt = -1;
      for (let t = 0; t < 70; t++) {
        const down = t < hold;
        if (dev === 'kb') { if (t === 0) { r.key(M.right, true); r.key(o.shot ? M.b : M.c, true); } if (t === hold) r.key(o.shot ? M.b : M.c, false); } else if (dev === 'pad0') { r.axis(1); r.pad(o.shot ? M.b : M.c, down ? 1 : 0); r.poll(); } else r.input.setTouch({ mx: 1, mz: 0, [o.shot ? 'b' : 'c']: down });
        for (const e of K.step(m, r.input.sample(dev))) if (e.type === 'ability' && e.by === 4 && e.stage === 'start') { E.push(e.id); if (seenAt < 0) seenAt = t; }
      }
      got.push(`${E.join('+') || '없음'}@${seenAt}`); r.input.detach();
    }
    if (new Set(got).size !== 1 || !got[0].startsWith(id + '@')) off.push(`${NAME[id]}: ${got.join(' / ')}`); else took.push(`${NAME[id]} ${got[0].split('@')[1]}틱`);
  }
  delete globalThis.window;
  ok('PRESS-1', off.length === 0, `같은 누름 = 같은 기술, 같은 틱: ${WAYS.map((w) => w[0]).join(' · ')} (${took.join(', ')})${off.length ? ' | ' + off.join(' | ') : ''}`);
  // 두 번 누르면 내 선수로
  { const m = K.match({ abil: [['ab_phantom', 1]] }); K.put(m, 7, 5, 0, -FWD); K.clear(m, [7]); K.give(m, 7); for (let i = 0; i < 30; i++) K.step(m, Z);
    const seq = []; const tap = (gap) => { K.step(m, { ...Z, switch: true }); K.step(m, Z); seq.push(m.teams[0].ctrl); for (let i = 0; i < gap; i++) K.step(m, Z); };
    m.teams[0].ctrl !== 4 || tap(30); const from = m.teams[0].ctrl; tap(8); tap(40); const after = m.teams[0].ctrl;
    ok('PRESS-2', from !== 4 && after === 4, `전환을 0.3초 안에 두 번 누르면 내 선수(4)로 돌아온다 (${seq.join(' → ')})`); }
}

// ── 단추의 약속 ───────────────────────────────────────────────────────────────
async function promise() {
  K = await loadKit(ROOT);
  let s = 12345; const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const IDS = ['ab_phantom', 'ab_step', 'ab_roulette', 'ab_burst']; const broke = [], cnt = {}; let n = 0, flick = 0;
  const M = IDS.map((id) => K.match({ abil: [[id, 2]], half: 3600 / 10 }));
  for (let i = 0; n < 1000 && i < 4000; i++) {
    const k = i % 4, m = M[k], id = IDS[k];
    if (m.phase !== 'play') { M[k] = K.match({ abil: [[id, 2]], half: 360, seed: i }); continue; }
    const me = 4, p = m.players[me], a = u() * Math.PI * 2, v = u() < 0.2 ? 0 : 2 + u() * 6, X = -14 + u() * 26, Q = -9 + u() * 18;
    for (const o of m.players) if (o.id !== me && !o.isGK) { const r = u() < 0.5 ? 1.2 + u() * 6 : 4 + u() * 14, w = u() * Math.PI * 2; K.put(m, o.id, Math.max(-20, Math.min(20, X + Math.cos(w) * r)), Math.max(-11, Math.min(11, Q + Math.sin(w) * r)), u() * 6.28, u() * 6); m.core.pl[o.id].beatenT = 0; if (o.state !== 'idle' && o.state !== 'move') o.state = 'idle'; }
    K.put(m, me, X, Q, a, v); if (p.state !== 'idle' && p.state !== 'move') p.state = 'idle';
    K.give(m, me); const cmd = { mx: v ? Math.sin(a) : 0, mz: v ? Math.cos(a) : 0, sprint: v > 6 };
    m.core.pl[me].abCd = 0; p.cdSpin = 0; p.stamina = 100; m.core.pl[me].abHT = -999;
    const w = 1 + Math.floor(u() * 14); let lab = '', len = 0, was = '';
    for (let t = 0; t < w; t++) { K.step(m, { ...Z, ...cmd }); const h = m.teams[0].hint; lab = h.c === 'ab' ? h.ab : h.c || ''; if (lab === was) len += 1; else { if (was === 'ab_phantom' && lab === 'spin' && len < 20 && p.hasBall && t) flick += 1; was = lab; len = 1; } }
    if (!p.hasBall || (p.state !== 'idle' && p.state !== 'move') || m.teams[0].ctrl !== me || (lab !== 'spin' && !lab.startsWith('ab_'))) { for (let t = 0; t < 40; t++) K.step(m, Z); continue; }
    K.step(m, { ...Z, ...cmd, c: true });
    const did = p.state === 'spin' ? (p.act.ab || 'spin') : p.state;
    n += 1; const key = lab === 'spin' ? '스핀' : NAME[lab]; cnt[key] = (cnt[key] || 0) + 1;
    if (did !== lab) broke.push(`${id} #${i}: ${lab} → ${did}`);
    for (let t = 0; t < 45; t++) K.step(m, Z);
  }
  ok('PROMISE-1', broke.length === 0 && n >= 1000, `${n} 장면에서 단추에 적힌 것이 나왔다 (${Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join(' · ')})${broke.length ? ' | 어김 ' + broke.length + ': ' + broke.slice(0, 4).join(' | ') : ''}`);
  // 진짜 경기에서 이름표가 머무는 틱
  const stay = []; let early = 0;
  for (let i = 0; i < 6; i++) {
    const m = K.match({ abil: [[IDS[i % 4], 1]], hand: [[IDS[i % 4], 1]], real: true, seed: 50 + i, half: 60, options: { autoSwitch: 'assist' } }), hand = monkey(i + 77); let on = 0, who = -1;
    for (let t = 0; t < 20000 && m.phase !== 'ended'; t++) {
      K.step(m, { ...hand(), c: false }); const T = m.teams[0], h = T.hint, p = m.players[T.ctrl];
      if (h.c === 'ab') { if (who === T.ctrl) on += 1; else { on = 1; who = T.ctrl; } } else { if (on) { stay.push(on); if (on < 20 && h.c === 'spin' && p && p.id === who && p.hasBall && (p.state === 'idle' || p.state === 'move') && IDS[i % 4] !== 'ab_burst') early += 1; } on = 0; who = -1; }
    }
  }
  ok('PROMISE-2', early === 0 && flick === 0 && stay.length > 20, `이름표는 한번 뜨면 20틱 넘게 머문다: 온 경기 6판에서 ${stay.length}번 떴고, 공을 가진 채 그보다 일찍 사라진 것 ${early}번 (치고 달리기는 상대가 1.9 m 안에 붙으면 바로 내린다)`);
}

// ── 값 ────────────────────────────────────────────────────────────────────────
/** 한 나무의 한 틱 (µs): 씨앗 여섯의 같은 경기를 되풀이해 저마다 가장 빠른 것. 컴퓨터가 바빠도 가장 빠른 것은 덜 흔들린다 */
async function timing() {
  const root = path.resolve(arg('root', ROOT)); const worn = process.argv.includes('--worn');
  const sim = await import(pathToFileURL(path.join(root, 'src/sim/index.js')).href); const D = await import(pathToFileURL(path.join(root, 'src/data/index.js')).href); await D.loadData();
  let cfg = await careerConfig(root, 1, 0, 60); if (worn) cfg = withAbil(cfg, 0);
  const time = (seed) => { const m = sim.createMatch({ ...cfg, seed }); const hand = monkey(seed, 40); const t0 = process.hrtime.bigint(); let n = 0; while (m.phase !== 'ended' && n < 30000) { sim.step(m, [hand()]); n += 1; } return Number(process.hrtime.bigint() - t0) / 1e3 / n; };
  for (let i = 0; i < 4; i++) time(900 + i);
  const best = Array(6).fill(Infinity); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) best[i] = Math.min(best[i], time(i + 1));
  console.log('TIMING ' + JSON.stringify(best));
}

/** valgrind 아래에서 도는 한 경기의 앞 --ticks 틱 (cost 가 부른다). 번역기를 끄고(--jitless) 돌리므로 명령어 수가 되풀이해도 같다 */
async function count() {
  const root = path.resolve(arg('root', ROOT)); const sim = await import(pathToFileURL(path.join(root, 'src/sim/index.js')).href); const D = await import(pathToFileURL(path.join(root, 'src/data/index.js')).href); await D.loadData();
  const cfg = await careerConfig(root, 1, 0, 60); const m = sim.createMatch({ ...cfg, seed: 3 }); const hand = monkey(3, 40);
  for (let i = 0, n = Number(arg('ticks', 300)); i < n; i++) sim.step(m, [hand()]);
}

/** 기술이 없는 경기의 한 틱의 값. 명령어 수는 컴퓨터가 얼마나 바쁜지와 상관없다(판정). 시간은 번갈아 재고, 같은 나무끼리의 흔들림이 문턱보다 크면 판정하지 않는다 */
async function cost() {
  if (!BASE) { ok('COST', false, '--base 가 있어야 잰다'); return; }
  const me = fileURLToPath(import.meta.url); const base = path.resolve(BASE);
  const ir = (root, ticks) => new Promise((done, fail) => execFile('valgrind', ['--tool=callgrind', '--callgrind-out-file=/dev/null', process.execPath, '--jitless', '--single-threaded', '--predictable', me, '--part', 'count', '--root', root, '--ticks', String(ticks)], { maxBuffer: 1 << 26 }, (e, o, err) => { const m = /Collected : (\d+)/.exec(err); if (m) done(Number(m[1])); else fail(e || new Error('명령어 수를 읽지 못함')); }));
  try {
    const T = [300, 1500]; const [a0, b0] = await Promise.all([ir(base, T[0]), ir(ROOT, T[0])]); const [a1, b1] = await Promise.all([ir(base, T[1]), ir(ROOT, T[1])]);
    const a = (a1 - a0) / (T[1] - T[0]), b = (b1 - b0) / (T[1] - T[0]);
    ok('COST-1', b / a < 1.02, `기술 없는 경기의 한 틱의 명령어 ${(a / 1e6).toFixed(3)} → ${(b / 1e6).toFixed(3)} 백만 (×${(b / a).toFixed(4)}, 번역기를 끄고 ${T[1] - T[0]}틱)`);
  } catch (e) { ok('COST-1', false, `valgrind 로 세지 못했다: ${e.message.slice(0, 120)}`); }
  const N = Number(arg('pairs', 0)); if (!N) return;
  const one = (root, ...x) => JSON.parse(execFileSync(process.execPath, [me, '--part', 'timing', '--root', root, ...x], { encoding: 'utf8' }).split('\n').find((l) => l.startsWith('TIMING ')).slice(7));
  const low = (L) => L.reduce((p, q) => p.map((v, i) => Math.min(v, q[i]))); const sum = (v) => v.reduce((p, q) => p + q, 0) / v.length;
  const a = [], b = [], w = [];
  for (let i = 0; i < N; i++) { if (i % 2) { b.push(one(ROOT)); a.push(one(base)); } else { a.push(one(base)); b.push(one(ROOT)); } }
  for (let i = 0; i < 2; i++) w.push(one(ROOT, '--worn'));
  const A = sum(low(a)), B = sum(low(b)), W = sum(low(w)); const aa = sum(low(a.filter((_, i) => i % 2))) / sum(low(a.filter((_, i) => !(i % 2)))); const noisy = Math.abs(aa - 1) > 0.05;
  const text = `한 틱 ${A.toFixed(2)} → ${B.toFixed(2)} µs (×${(B / A).toFixed(3)}, 프로세스 ${N}쌍). 같은 나무끼리 ×${aa.toFixed(3)}. 기술 셋을 고른 경기 ${W.toFixed(2)} µs`;
  if (noisy) console.log(`     COST-2 판정하지 않음: 컴퓨터가 바빠 같은 나무끼리도 흔들린다. ${text}`); else ok('COST-2', B / A < 1.05, text);
}

/**
 * 문 G2: 능력치 30 · 60 · 90 의 몸에서 기술 열둘을 낀 선수가 뺀 같은 선수보다 언제나 낫고, 곱하는 기술의 배수는 몸이 달라도 같다 (GROW_SPEC 2.3).
 * 11.1 의 판에서만 몸이 나온다: SHIP_ALL=grow node --import ./tools/career/ship_all.mjs tools/career/ability_proof.mjs --part body
 */
async function body() {
  const { bodyOf } = await import(pathToFileURL(path.join(ROOT, 'src/career/body.js')).href), { ATTRS } = await import(pathToFileURL(path.join(ROOT, 'src/data/career/career_balance.js')).href);
  K = K || await loadKit(ROOT);
  const G = K.D.BALANCE, sdOf = (v) => { const m = v.reduce((x, y) => x + y, 0) / v.length; return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length); }, seeds = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  const at = [30, 60, 90], seen = {}, LV = [0, 1, 3];
  for (const a of at) {
    const now = bodyOf({ role: 'FW', foot: 'R', h: 178, w: 72, lv: 40, attr: ATTRS.map(() => a), body: { at: null }, sp: { slots: {}, known: {} }, rebuild: 2 }), miss = [], txt = [];
    K.body.now = now; ok('BODY-' + a, now !== null, `능력치 ${a} 의 몸이 나온다`); if (!now) continue;
    const put = (id, name, v, better) => { (seen[`${id} ${name}`] = seen[`${id} ${name}`] || []).push(v); if (!better) miss.push(`${NAME[id]} ${name} ${JSON.stringify(v)}`); }, grow = (v) => v[1] > v[0] && v[2] >= v[1];
    // 흔들림은 상대가 곁에 붙은 채 잰다: 혼자 찬 높은 능력치의 슛은 흔들림이 거의 없어 재는 자리의 몫이 더 크다
    const L = (id, f) => LV.map((lv) => f(lv ? id : null, lv));
    // 드리블 셋: 상대가 덤비는 같은 장면에서 기술은 상대를 휘청이게 하고 공을 지킨다. 없으면 보통 스핀이다
    for (const id of ['ab_phantom', 'ab_step', 'ab_roulette']) { const R = L(id, (x, lv) => trick(x, lv, { d0: 2.4, foe: slideAt(0) })); put(id, '휘청인 상대', R.map((r) => r.hits.length), R[0].hits.length === 0 && R.slice(1).every((r) => r.hits.length > 0 && r.end && r.end.ok && r.lost < 0)); }
    { const R = L('ab_burst', (x, lv) => trick(x, lv, { d0: 14, v: 6, press: lv ? 0 : 999, n: 60 })), far = R.map((r) => r.rows[45].x); put('ab_burst', '45틱에 간 거리', far, far[1] > far[0] && far[2] > far[0] && R[1].end.ok && R[2].end.ok); }
    { const v = L('ab_cannon', (x, lv) => shoot(x, lv).v); put('ab_cannon', '빠르기', v, grow(v)); }
    { const R = L('ab_banana', (x, lv) => shoot(x, lv, { dist: 17, z: 5, hold: 34, curl: true })); put('ab_banana', '빠르기', R.map((r) => r.v), grow(R.map((r) => r.v))); put('ab_banana', '회전', R.map((r) => Math.abs(r.wy)), grow(R.map((r) => Math.abs(r.wy)))); }
    { const R = L('ab_knuckle', (x, lv) => shoot(x, lv, { dist: 20 })), read = R.map((r) => r.shot.read || 0); put('ab_knuckle', '골키퍼가 늦는 틱', read, grow(read) && R[1].ev.style === 'knuckle' && near(R[1].v / R[0].v, 1, 0.01)); }
    { const v = L('ab_long', (x, lv) => shoot(x, lv, { dist: 22 }).v), e = L('ab_long', (x, lv) => sdOf(seeds(16, (seed) => { const m = shoot(x, lv, { dist: 22, hold: 24, seed, options: { drama: false }, foe: (t, q) => { const p = q.players[4]; p.protect = 9; K.put(q, 9, p.x - 0.4, p.z + 1.3, FWD); } }).m; return Math.atan2(m.ball.vz, m.ball.vx); }))); put('ab_long', '빠르기', v, grow(v)); put('ab_long', '흔들림', e, e[1] < e[0] && e[2] < e[1]); }
    { const d = L('ab_cut', (x, lv) => edge(0.1, 1.6, (off) => !!cutPass(x, lv, { off }).got)), v = L('ab_cut', (x, lv) => edge(10, 45, (q) => !!cutPass(x, lv, { v: q }).got)); put('ab_cut', '옆으로 닿는 거리', d, grow(d)); put('ab_cut', '잡는 공', v, grow(v)); }
    { const d = L('ab_clean', (x, lv) => edge(1.5, 7, (q) => !!slideScene(x, lv, { d: q, n: 50 }).got)), t = L('ab_clean', (x, lv) => slideScene(x, lv, { d: 9 }).lock); put('ab_clean', '닿는 거리', d, grow(d)); put('ab_clean', '묶인 틱', t, t[1] < t[0] && t[2] < t[1]); }
    { const R = L('ab_through', (x, lv) => seeds(16, (seed) => thread(x, lv, seed).E)), v = R.map((q) => q[0].speed), e = R.map((q) => sdOf(q.map((x) => x.a))); put('ab_through', '빠르기', v, grow(v)); put('ab_through', '흔들림', e, e[1] < e[0] && e[2] < e[1]); }
    { const R = L('ab_head', (x, lv) => { for (let t = 14; t <= 44; t++) { const r = header(lv, { at: t }); if (r.ev && r.timing === 'sloppy') return r; } return {}; }), vy = R.map((r) => r.vy), v = R.map((r) => r.v); put('ab_head', '뛰는 힘', vy, vy[1] > vy[0] && vy[2] >= vy[1] && vy[2] <= G.aerial.jumpCap + 1e-9); put('ab_head', '빠르기', v, v[1] > v[0]); }
    ok('BODY-' + a, miss.length === 0, `능력치 ${a}: 열둘 모두 낀 쪽이 낫다${miss.length ? ' | 아님: ' + miss.join(' | ') : ''}`);
  }
  K.body.now = null;
  for (const [k, rows] of Object.entries(seen)) console.log(`     ${NAME[k.split(' ')[0]]} ${k.split(' ').slice(1).join(' ')} (없음 · 1단계 · 3단계): ${rows.map((v, i) => `${at[i]} → ${v.map((x) => (Math.abs(x) < 0.2 && x ? x.toFixed(4) : f2(x))).join(' ')}`).join(' | ')}`);
  // 곱하는 기술: 배수가 몸과 상관없이 같다
  const WANT = { 'ab_cannon 빠르기': [1.04, 1.08], 'ab_banana 빠르기': [1.03, 1.05], 'ab_banana 회전': [1.2, 1.3], 'ab_long 빠르기': [1.05, 1.09], 'ab_long 흔들림': [0.8, 0.7], 'ab_cut 잡는 공': [1.06, 1.1], 'ab_through 빠르기': [1.04, 1.08], 'ab_through 흔들림': [0.8, 0.6], 'ab_head 빠르기': [1.05, 1.05] };
  for (const [k, w] of Object.entries(WANT)) { const got = (seen[k] || []).map((v) => [v[1] / v[0], v[2] / v[0]]), e = /흔들림/.test(k) ? 0.05 : 0.03; ok('BODY-ratio', got.length === 3 && got.every((g) => near(g[0], w[0], e) && near(g[1], w[1], e)), `${NAME[k.split(' ')[0]]} ${k.split(' ').slice(1).join(' ')} ×${w.join(' · ×')}: 몸 셋에서 ${got.map((g) => g.map(f2).join('/')).join(' · ')}`); }
}

const RUN = { same, twice, scene, answer, press, promise, cost, timing, count, body };
for (const p of PARTS) { const t0 = Date.now(); await RUN[p](); console.log(`     ${p} ${((Date.now() - t0) / 1000).toFixed(0)}초`); }
console.log(`ability_proof: ${out.length - bad} passed, ${bad} failed`);
if (arg('json', '')) writeFileSync(arg('json', ''), JSON.stringify(out, null, 1));
process.exit(bad ? 1 : 0);
