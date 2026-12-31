#!/usr/bin/env node
// tools/simtest/range.mjs — 거리마다 슛이 얼마나 들어가는가 (보통 슛 · 감아차기 · 슛 기술 · 필살 슛 · 궁극기). 12.1 '중거리 슛의 균형'.
//
//   node tools/simtest/range.mjs [--set gauge,curl,abil,special,common,ult,save,def] [--n 160] [--jobs 3] [--seed 1] [--gate] [--quick]
//                                [--tune gk.jitterTicks=8] [--shot 2,5,9] [--foe 2,5,8] [--d 8,12,16,20,24,28,32] [--root <다른 나무>] [--json <파일>]
//
// 장면은 simtest shots 의 것이다: 사람 하나(팀 0 의 선수 2)가 골문에서 d m, 정면에서 −16° · 0° · +16° 자리에 공을 가지고 서서 진짜 단추로 찬다.
//   혼자(solo)  상대 골키퍼만 진짜 컴퓨터로 움직인다. 나머지는 먼 구석에 서 있다
//   수비(def)   상대 필드 선수 넷도 진짜 컴퓨터다: 하나는 3.2 m 앞 옆에서 다가오고, 둘은 골문 6–9 m 앞, 하나는 뒤에서 쫓아온다
// 묶음 gauge 의 네 줄: 퍼펙트(금색 한가운데에서 뗌) · 가득(금색 바로 앞에서 뗌) · 손(한가운데를 노린 사람: ±3틱의 정규 흔들림, humanplay 의 HUMAN.gaugeSd) · 반
//   curl 퍼펙트 감아차기(기술 7) · abil 퍼펙트 + '중거리 한 방' · '춤추는 무회전' 1단계와 3단계 (기술 없음과 같은 씨앗)
//   special 영웅의 필살 슛 여덟 원형 × 힘 64 · 72 · 84 · common 배우는 슛 필살기 다섯의 숙련 1 과 5 · ult 궁극기 100 · save 기력이 찬 골키퍼(필살 세이브)와의 힘겨루기
// 필살 슛은 모으지 않고 바로 뗀 것이다(끝까지 모으면 힘 +5). 우리 진영(24 m 밖)에서는 돌파를 가진 선수의 S 가 돌파가 되므로 돌파를 빼고 잰다.
// 뗀 뒤에는 스틱을 놓는다. 칸의 조건 held 는 사람처럼 골문 쪽으로 계속 민다(찬 뒤에 공이 조금 더 휜다), deg 는 자리의 각을 하나로 정한다. --gate 의 줄에 있다.
// 칸의 값은 골의 비율(%). 표본 n 의 ±는 가장 넓은 자리(50%)에서 n 160 ±7.7 · 400 ±4.9 · 1600 ±2.5 %p (95%). --gate 는 정하는 칸만 많이 뽑아 띠를 본다.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fork } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const nums = (s) => String(s).split(',').map(Number);
const ROOT = resolve(opt('root', join(HERE, '../..')));

const DIST = nums(opt('d', '8,12,16,20,24,28,32'));
const DEGS = [-16, 0, 16];
const GAUGE_SD = 3;
const HERO_SP = ['blast', 'curve', 'drop', 'split', 'ground', 'zigzag', 'giant', 'vanish'];
const COMMON = ['blast', 'curve', 'zigzag', 'ground', 'split'];

// ── 한 칸 { how, d, shot, def, sp, pow, ab, foes, n } → { n, goal, save, block, miss, post, no } ─────────────────────────────────────

async function makeRunner() {
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  if (opt('tune')) {                                                                         // 얼기 전에 값을 바꿔 재어 보기: --tune gk.jitterTicks=8,shot.knuckle.aimMax=1.7
    const { BALANCE } = await imp('src/data/balance.js');
    for (const kv of opt('tune').split(',')) { const [k, v] = kv.split('='); const path = k.split('.'); let q = BALANCE; while (path.length > 1) q = q[path.shift()]; if (!(path[0] in q)) throw new Error('--tune: 없는 값 ' + k); q[path[0]] = JSON.parse(v); }
  }
  const DATA = await imp('src/data/index.js');
  if (DATA.loadData) await DATA.loadData(async (u) => JSON.parse(readFileSync(typeof u === 'string' && !u.startsWith('file:') ? (u.startsWith('/') ? u : join(ROOT, u.replace(/^\.\//, ''))) : new URL(u), 'utf8')));
  await imp('src/data/playerdef.js');                                                        // 공용 필살기(c_shot_…)를 getSpecial 에 잇는다
  const { makeSim } = await imp('src/sim/core.js');
  const AI = await imp('src/sim/ai/index.js');
  const specials = await imp('src/sim/specials/index.js');
  const T = await imp('tools/simtest/shots.mjs');
  const B = DATA.BALANCE; const L = B.field.halfLength; const SH = B.shot; const GC = SH.sweet.centre;
  const rngOf = (s) => { let a = (Math.imul(s ^ 0x5bd1e995, 0x9e3779b9) >>> 0) || 1; const f = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { f, g: () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()) }; };
  let useSave = false;
  const wrap = (live) => Object.freeze({
    initAI: AI.initAI,
    thinkAI(m) {
      AI.thinkAI(m);
      for (const p of m.players) {
        if (p.ctrl !== -1) continue;
        if (p.id === 5) { p.cmd.s = false; p.cmd.ult = false; continue; }
        if (live && p.team === 1) { p.cmd.s = false; p.cmd.ult = false; continue; }          // 필드 수비는 필살 수비를 쓰지 않는다: 몸과 발로만 막는다
        const c = p.cmd; c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
      }
    },
    aiClashMash: AI.aiClashMash,
    aiGkSpecial(...a) { return useSave ? AI.aiGkSpecial(...a) : { use: false, grade: 'ok' }; },
  });
  const SOLO = makeSim({ ai: wrap(false), specials }); const DEF = makeSim({ ai: wrap(true), specials });
  const NEU = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false };

  function one(c, i, seed) {
    const sim = c.foes ? DEF : SOLO;
    const deg = c.deg !== undefined ? (i % 2 ? c.deg : -c.deg) : DEGS[i % 3] * (c.d > 28 ? 0.6 : 1); const side = i % 2 ? 1 : -1; const r = rngOf(seed);
    useSave = !!c.save;
    const m = T.scene(sim, seed, { at: { d: c.d, deg }, shot: c.shot, def: c.def, settle: c.foes ? 1 : 24 });
    const me = m.players[2];
    if (c.tech) me.stats.tech = c.tech;
    if (c.ab) me.d.ab = { [c.ab[0]]: c.ab[1] };
    const gx = L - me.x; const gz = -me.z; const gd = Math.hypot(gx, gz) || 1;
    if (c.foes) {
      const ux = gx / gd; const uz = gz / gd; const at = (along, off) => ({ x: Math.min(L - 1, me.x + ux * along - uz * off), z: Math.max(-14, Math.min(14, me.z + uz * along + ux * off)) });
      const jig = () => r.f() * 1.2 - 0.6;
      const spots = [at(3.2 + jig() * 0.5, side * (1.9 + jig() * 0.5)), at(Math.max(4.5, gd - 7.5 + jig()), -side * (1.7 + jig())), at(Math.max(4, gd - 6.5 + jig()), side * (3.2 + jig())), at(-3.5 + jig(), -side * 2 + jig())];
      spots.forEach((q, k) => sim.debugScenario(m, { type: 'place', player: 6 + k, x: q.x, z: q.z, yaw: Math.atan2(me.x - q.x, me.z - q.z) }));
      sim.step(m, [NEU]);
    }
    const st = { ...NEU, mx: gx / gd, mz: gz / gd };
    const out = (s) => s;
    if (c.how === 'special') {
      me.d.sp = { ...me.d.sp, dribble: null, shot: c.ult ? null : c.sp, ultimate: c.ult ? c.sp : null };
      me.d.spPow = { shot: c.pow, ultimate: c.pow };
      for (const q of m.players) q.ki = 0;
      me.ki = B.ki.max || 3;
      if (c.save) m.players[5].ki = B.ki.max || 3;
      const go = c.ult ? { ...st, ult: true } : { ...st, s: true };
      const R = T.play(sim, m, [st, go, go, st], { max: 1500, tail: 6 });
      const rel = R.ev.find((x) => x.e.type === 'special' && (x.e.kind === 'shot' || x.e.kind === 'ultimate') && x.e.phase === 'release');
      if (!rel) return out('no');
      if (R.goal) return out('goal');
      if (R.save) return out('save');
      return out('block');
    }
    // 게이지: 단추를 누른 채 want 틱에서 뗀다. 창은 차지가 시작된 틱에 정해진 그 선수의 것(p.pf · p.pt)을 읽는다
    let want = GC; const seq = []; let armed = false;
    if (c.how === 'half') want = SH.bands.halfTo - 3;
    else if (c.how === 'hand') want = Math.max(4, Math.round(GC + r.g() * GAUGE_SD));
    else if (c.how === 'over') want = SH.overchargeTicks + 4;
    for (let k = 0; k < 80; k++) seq.push({ ...st, b: true });
    if (c.how === 'curl') { const a = Math.atan2(gz, gx) + (side * 60 * Math.PI) / 180; const cs = { ...NEU, mx: Math.cos(a), mz: Math.sin(a) }; seq.length = 0; for (let k = 0; k < want; k++) seq.push({ ...cs, b: true }); seq.push({ ...cs, b: true, c: true }); }
    else {
      seq.length = want;
      if (c.how === 'full') { seq.length = 60; seq.fill({ ...st, b: true }); armed = true; }
    }
    if (c.held) for (let k = 0; k < 90; k++) seq.push({ ...st });
    const R = T.play(sim, m, seq, { max: seq.length + 330, tail: 6, watch: armed ? (mm, k) => { if (armed && me.state === 'charge' && me.stateTick >= me.pf - 1 - 1e-6) { armed = false; for (let j = k; j < seq.length; j++) seq[j] = { ...st }; } } : undefined });
    if (!R.shot || R.shot.by !== me.id) return out('no');
    if (c.how === 'perfect' && R.shot.band !== 'perfect') return out('no');
    if (R.goal) return out('goal');
    if (R.save) return out('save');
    if (R.post) return out('post');
    return out(R.cross ? 'miss' : 'block');
  }

  return (c, seed) => {
    const q = { n: 0, goal: 0, save: 0, block: 0, miss: 0, post: 0, no: 0 };
    for (let i = c.from || 0; i < (c.from || 0) + c.n; i++) { q[one(c, i, seed + i * 7 + Math.round(c.d * 1009))]++; q.n++; }
    return q;
  };
}

// ── 일꾼 ──────────────────────────────────────────────────────────────────────

if (process.env.HK_RANGE_WORKER) {
  const run = await makeRunner();
  process.on('message', (m) => { if (!m) process.exit(0); process.send({ k: m.k, q: run(m.c, m.seed) }); });
  process.send({ ready: true });
} else await main();

async function pool(cells, seed, jobs) {
  const parts = [];
  for (let k = 0; k < cells.length; k++) { const c = cells[k]; c.q = { n: 0, goal: 0, save: 0, block: 0, miss: 0, post: 0, no: 0 }; for (let f = 0; f < c.n; f += 40) parts.push({ k, c: { ...c, q: undefined, from: f, n: Math.min(40, c.n - f) }, seed }); }
  let at = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, parts.length) }, () => new Promise((ok, bad) => {
    const w = fork(fileURLToPath(import.meta.url), argv, { env: { ...process.env, HK_RANGE_WORKER: '1' } });
    const next = () => { if (at >= parts.length) { w.send(null); ok(); return; } w.send(parts[at++]); };
    w.on('message', (m) => { if (m.q) for (const x in m.q) cells[m.k].q[x] += m.q[x]; next(); });
    w.on('error', bad); w.on('exit', (code) => { if (code) bad(new Error('range: 일꾼이 멈췄다 ' + code)); });
  })));
  return cells;
}

// 표의 줄 [이름, 칸의 조건]
function rowsOf(sets, shots, foes, heroIds) {
  const R = []; const add = (set, name, o) => { if (sets.includes(set)) R.push({ set, name, o }); };
  for (const [s, g] of pairs(shots, foes)) add('gauge', `퍼펙트 슛${s}:막${g}`, { how: 'perfect', shot: s, def: g });
  for (const [s, g] of [[5, 5], [9, 5]]) add('gauge', `가득 슛${s}:막${g}`, { how: 'full', shot: s, def: g });
  for (const [s, g] of [[2, 5], [5, 5], [9, 5]]) add('gauge', `손(±3틱) 슛${s}:막${g}`, { how: 'hand', shot: s, def: g });
  add('gauge', '반 슛5:막5', { how: 'half', shot: 5, def: 5 });
  for (const [s, g] of [[5, 5], [9, 5]]) add('curl', `감아차기(퍼펙트) 슛${s}:막${g}`, { how: 'curl', shot: s, def: g, tech: 7 });
  for (const s of [5, 7]) {
    add('abil', `기술 없음 슛${s}:막5`, { how: 'perfect', shot: s, def: 5 });
    for (const [id, nm] of [['ab_long', '중거리 한 방'], ['ab_knuckle', '춤추는 무회전']]) for (const lv of [1, 3]) add('abil', `${nm} ${lv} 슛${s}:막5`, { how: 'perfect', shot: s, def: 5, ab: [id, lv] });
    if (s === 5) { add('abil', '가득, 기술 없음 슛5:막5', { how: 'full', shot: 5, def: 5 }); add('abil', '가득, 중거리 한 방 3 슛5:막5', { how: 'full', shot: 5, def: 5, ab: ['ab_long', 3] }); }
  }
  for (const pow of [64, 72, 84]) for (const a of HERO_SP) add('special', `${a} ${pow} 슛5:막5`, { how: 'special', sp: heroIds[a], pow, shot: 5, def: 5, mean: `필살 슛 여덟 원형 ${pow} 슛5:막5` });
  for (const [s, g] of [[2, 5], [9, 5], [5, 2], [5, 8]]) for (const a of HERO_SP) add('special', `${a} 72 슛${s}:막${g}`, { how: 'special', sp: heroIds[a], pow: 72, shot: s, def: g, mean: `필살 슛 여덟 원형 72 슛${s}:막${g}` });
  for (const lv of [1, 5]) for (const a of COMMON) add('common', `배운 ${a} 숙련${lv} 슛5:막5`, { how: 'special', sp: `c_shot_${a}@wind`, pow: 60 + 2 * lv, shot: 5, def: 5, mean: `배우는 다섯, 숙련 ${lv}` });
  for (const g of [5, 8]) add('ult', `궁극기 100 슛7:막${g}`, { how: 'special', ult: true, sp: heroIds.ult, pow: 100, shot: 7, def: g });
  for (const g of [5]) for (const a of ['blast', 'split', 'giant']) add('save', `${a} 72 대 필살 세이브 막${g}`, { how: 'special', sp: heroIds[a], pow: 72, shot: 5, def: g, save: true, mean: `필살 슛 72 대 필살 세이브 막${g}` });
  for (const [nm, o] of [['퍼펙트 슛5:막5', { how: 'perfect', shot: 5, def: 5 }], ['퍼펙트 슛9:막5', { how: 'perfect', shot: 9, def: 5 }], ['손(±3틱) 슛5:막5', { how: 'hand', shot: 5, def: 5 }], ['가득 슛5:막5', { how: 'full', shot: 5, def: 5 }]]) add('def', `수비 있음 ${nm}`, { ...o, foes: true });
  for (const a of ['blast', 'split', 'zigzag', 'drop']) add('def', `수비 있음 ${a} 72 슛5:막5`, { how: 'special', sp: heroIds[a], pow: 72, shot: 5, def: 5, foes: true, mean: '수비 있음, 필살 슛 72' });
  return R;
}
function pairs(a, b) { const o = []; for (const s of a) for (const g of b) o.push([s, g]); return o; }

// ── 문 (--gate): 정하는 칸만 많이 뽑아 띠를 본다. 띠의 가운데는 12.1 의 목표, 폭은 다시 뽑을 때의 흔들림(±5 %p)보다 넓게 ─────────────────────
// 12.1 의 약속: 보통 슛은 17 m 안과 20 m 밖에서 12.0.4 와 같고(먼 슛이 전보다 잘 들어가면 안 된다) 그 사이의 벽만 비탈이 된다. 필살 슛은 17 m 부터 약해진다.

/** [이름, 칸의 조건, 거리들, { 거리: [낮은 쪽, 높은 쪽] }, 표본 n, 멀어지며 오를 수 있는 흔들림 %p] */
function gateRows(id) {
  const P = (shot, def, more) => ({ how: 'perfect', shot, def, ...more }); const S = (sps, pow, shot, def, more) => sps.map((sp) => ({ how: 'special', sp, pow, shot, def, ...more }));
  const eight = HERO_SP.map((a) => id[a]); const five = COMMON.map((a) => `c_shot_${a}@wind`); const held = { held: true };
  const ab = (k, lv, shot) => P(shot, 5, { ab: [k, lv], held: true });
  return [
    ['p55', '퍼펙트 슛5:막5', [P(5, 5)], { 8: [90, 100], 12: [82, 98], 14: [74, 94], 16: [58, 80], 18: [34, 56], 20: [11, 29], 24: [0, 10], 28: [0, 6] }, 300],
    ['h55', '퍼펙트 슛5:막5, 스틱을 민 채', [P(5, 5, held)], { 14: [74, 94], 16: [58, 80], 17: [56, 79], 18: [36, 58], 19: [18, 40], 20: [9, 26], 21: [6, 25], 24: [0, 8] }, 400, 8],
    ['h95', '퍼펙트 슛9:막5, 스틱을 민 채', [P(9, 5, held)], { 14: [92, 100], 16: [84, 100], 17: [80, 98], 18: [55, 77], 19: [34, 56], 20: [15, 34], 21: [11, 30], 24: [0, 14] }, 400, 8],
    ['p92', '퍼펙트 슛9:막2', [P(9, 2)], { 16: [84, 100], 22: [22, 46], 24: [6, 26], 26: [0, 12] }, 200],
    ['hand', '손(±3틱) 슛5:막5', [{ how: 'hand', shot: 5, def: 5 }], { 12: [70, 96], 16: [50, 72], 20: [9, 29], 24: [0, 8] }, 300],
    ['long1', '중거리 한 방 1 슛5:막5', [ab('ab_long', 1, 5)], { 20: [14, 34], 24: [2, 16] }, 400],
    ['long3', '중거리 한 방 3 슛5:막5', [ab('ab_long', 3, 5)], { 20: [22, 44], 24: [9, 28] }, 400],
    ['long39', '중거리 한 방 3 슛9:막5', [ab('ab_long', 3, 9)], { 18: [54, 80], 20: [36, 62], 22: [24, 48], 24: [13, 34] }, 200, 8],
    ['kn1', '춤추는 무회전 1 슛5:막5', [ab('ab_knuckle', 1, 5)], { 20: [20, 42], 24: [2, 18] }, 400],
    ['kn3', '춤추는 무회전 3 슛5:막5', [ab('ab_knuckle', 3, 5)], { 20: [30, 52], 24: [6, 24] }, 400],
    ['kn17', '춤추는 무회전 1 슛7:막5', [ab('ab_knuckle', 1, 7)], { 16: [74, 96], 17: [72, 94], 18: [45, 70], 19: [36, 62], 20: [32, 57], 21: [28, 52] }, 200, 9],
    ['kn37', '춤추는 무회전 3 슛7:막5', [ab('ab_knuckle', 3, 7)], { 16: [74, 96], 17: [72, 94], 18: [46, 71], 19: [43, 69], 20: [39, 65], 21: [33, 58] }, 200, 9],
    ['kn19', '춤추는 무회전 1 슛9:막5', [ab('ab_knuckle', 1, 9)], { 16: [82, 100], 17: [80, 100], 18: [66, 90], 19: [48, 74], 20: [33, 58], 21: [24, 50] }, 200, 9],
    ['kn39', '춤추는 무회전 3 슛9:막5', [ab('ab_knuckle', 3, 9)], { 16: [82, 100], 17: [80, 100], 18: [66, 90], 19: [53, 79], 20: [38, 64], 21: [33, 59] }, 200, 9],
    ['curl', '감아차기 슛9:막5, 하프라인 뒤', [{ how: 'curl', shot: 9, def: 5, tech: 9, held: true }], { 26: [0, 5], 27: [0, 5], 28: [0, 5] }, 120],
    ['s72', '필살 슛 여덟 원형 72 슛5:막5', S(eight, 72, 5, 5), { 12: [73, 87], 16: [63, 77], 20: [44, 58], 24: [23, 37], 28: [8, 20], 32: [0, 12] }, 100],
    ['s72w', '필살 슛 여덟 원형 72 슛5:막2', S(eight, 72, 5, 2), { 16: [85, 100], 24: [40, 58], 28: [17, 34] }, 60],
    ['s84', '필살 슛 여덟 원형 84 슛5:막5', S(eight, 84, 5, 5), { 16: [85, 100], 24: [38, 57] }, 60],
    ['c5', '배우는 다섯 숙련 5 슛5:막5', S(five, 70, 5, 5), { 12: [60, 78], 16: [52, 70], 20: [34, 54], 24: [17, 35] }, 100],
    ['c1', '배우는 다섯 숙련 1 슛5:막5', S(five, 62, 5, 5), { 12: [32, 52], 24: [8, 26] }, 100],
    ['ult', '궁극기 100 슛7:막5', S([id.ult], 100, 7, 5, { ult: true }), { 16: [95, 100], 20: [84, 100], 24: [62, 82], 28: [44, 64], 32: [22, 44], 36: [6, 28], 40: [3, 25] }, 200, 7],
    ['save', '필살 슛 72 대 필살 세이브', S([id.blast, id.split, id.giant], 72, 5, 5, { save: true }), { 12: [32, 54], 24: [4, 22] }, 140],
  ];
}

async function gate(ids, seed, jobs) {
  const EDGE = [[8, 22], [8.5, 22], [8, 30], [8.5, 30], [9, 30], [8.5, 38]];                                                      // 비스듬한 코앞 [m, 도]: 퍼펙트가 가득 찬 슛보다 못하면 안 된다
  const G = gateRows(ids); const cells = []; const at = {}; const put = (key, kinds, d, n) => { at[key] = kinds.map((o) => { const c = { ...o, d, n }; cells.push(c); return c; }); };
  for (const [k, , kinds, bands, n] of G) for (const d of Object.keys(bands)) put(k + d, kinds, Number(d), n);
  for (const [d, deg] of EDGE) for (const how of ['perfect', 'full']) put(`${how}${d}/${deg}`, [{ how, shot: 5, def: 5, deg, held: true }], d, 120);
  await pool(cells, seed, jobs);
  let bad = 0; const ok = (y, text) => { if (!y) bad++; console.log(`  ${y ? 'PASS' : 'FAIL'}  ${text}`); };
  const pc = (k, d) => { let g = 0; let n = 0; for (const c of at[k + d]) { g += c.q.goal; n += c.q.n - c.q.no; } return (100 * g) / n; };
  for (const [k, name, , bands, , slack = 4] of G) {
    const ds = Object.keys(bands).map(Number); const v = ds.map((d) => pc(k, d));
    const low = ds.filter((d, i) => !(v[i] >= bands[d][0] && v[i] <= bands[d][1])); const up = ds.filter((d, i) => i && v[i] > v[i - 1] + slack);
    ok(!low.length, `${name} — ${ds.map((d, i) => `${d} m ${v[i].toFixed(0)}% [${bands[d].join('–')}]`).join(' · ')}${low.length ? '  띠를 벗어남: ' + low.join(' · ') + ' m' : ''}`);
    ok(!up.length, `${name}: 멀수록 덜 들어간다${up.length ? ` — ${up.join(' · ')} m 에서 도로 오른다` : ''}`);
  }
  for (const [k, nm, most] of [['h55', '슛5', 32], ['h95', '슛9', 43]]) {                                                          // 12.0.4 에서는 17 m 와 18 m 사이에서 44 · 61 %p 떨어졌다
    const drop = [17, 18, 19, 20, 21].map((d) => pc(k, d - 1) - pc(k, d)); ok(Math.max(...drop) <= most, `벽이 아니라 비탈: 퍼펙트 ${nm} 이 16 → 21 m 에서 1 m 마다 ${drop.map((x) => x.toFixed(0)).join(' · ')} %p 떨어진다 (가장 큰 것 ≤ ${most})`);
  }
  for (const [k, nm] of [['long', '중거리 한 방'], ['kn', '춤추는 무회전']]) {
    const up = (lv, d) => pc(k + lv, d) - pc('h55', d);
    ok(up(1, 20) >= 2 && up(3, 20) >= 8 && up(1, 24) + up(3, 24) >= 10, `${nm}의 값: 20 m 에서 1단계 +${up(1, 20).toFixed(0)} · 3단계 +${up(3, 20).toFixed(0)} %p, 24 m 에서 +${up(1, 24).toFixed(0)} · +${up(3, 24).toFixed(0)} %p`);
  }
  const E = EDGE.map(([d, deg]) => [`${d} m ${deg}°`, pc('perfect', `${d}/${deg}`), pc('full', `${d}/${deg}`)]);
  ok(E.every(([, a, b]) => a >= b - 12), `비스듬한 코앞에서 퍼펙트가 가득 찬 슛에 뒤지지 않는다 — ${E.map(([t, a, b]) => `${t} ${a.toFixed(0)} 대 ${b.toFixed(0)}%`).join(' · ')}`);
  console.log(bad ? `range FAIL (${bad})` : 'range PASS');
  return bad;
}

async function main() {
  const t0 = Date.now(); const jobs = Number(opt('jobs', 3)); const seed = Number(opt('seed', 1)) * 100003;
  const n = Number(opt('n', has('quick') ? 40 : 160));
  const roster = JSON.parse(readFileSync(join(ROOT, 'src/data/roster.json'), 'utf8')).specials;
  const all = Array.isArray(roster) ? roster : Object.values(roster); const ids = {};
  for (const a of HERO_SP) ids[a] = all.find((s) => s.kind === 'shot' && s.archetype === a).id;
  ids.ult = all.find((s) => s.kind === 'ultimate' && s.archetype === 'blast').id;
  if (has('gate')) { console.log(`range --gate  root ${ROOT}`); const bad = await gate(ids, seed, jobs); console.log(`(${((Date.now() - t0) / 1000).toFixed(0)}초)`); process.exit(bad ? 1 : 0); }
  const sets = opt('set', 'gauge,curl,abil,special,common,ult,save,def').split(',');
  const rows = rowsOf(sets, nums(opt('shot', '2,5,9')), nums(opt('foe', '2,5,8')), ids);
  const cells = [];
  for (const r of rows) r.cells = DIST.map((d) => { const c = { ...r.o, d, n: r.o.mean ? Math.max(20, Math.round(n / 2)) : n }; delete c.mean; cells.push(c); return c; });
  await pool(cells, seed, jobs);
  const pc = (q) => (q.n - q.no > 0 ? (100 * q.goal) / (q.n - q.no) : NaN);
  const cell = (q) => (Number.isFinite(pc(q)) ? pc(q).toFixed(0) : '안 나감').padStart(6);
  const print = (name, qs) => console.log(name.padEnd(38) + qs.map(cell).join('') + '   n ' + qs[0].n);
  console.log(`range  root ${ROOT}  seed ${opt('seed', 1)}\n${'골 %, 골문까지의 m'.padEnd(33)}${DIST.map((d) => String(d).padStart(6)).join('')}`);
  const means = new Map(); let last = '';
  for (const r of rows) {
    if (r.set !== last) { console.log(`── ${r.set}`); last = r.set; }
    if (!has('brief') || !r.o.mean) print(r.name, r.cells.map((c) => c.q));
    if (r.o.mean) { const M = means.get(r.o.mean) || means.set(r.o.mean, DIST.map(() => ({ n: 0, goal: 0, save: 0, block: 0, miss: 0, post: 0, no: 0 }))).get(r.o.mean); r.cells.forEach((c, i) => { for (const k in c.q) M[i][k] += c.q[k]; }); }
  }
  if (means.size) { console.log('── 원형을 모은 줄'); for (const [k, M] of means) print(k, M); }
  if (has('why')) for (const r of rows) console.log(r.name, r.cells.map((c) => `${c.d}m ${JSON.stringify(c.q)}`).join('  '));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify({ root: ROOT, seed, n, rows: rows.map((r) => ({ set: r.set, name: r.name, mean: r.o.mean, cells: r.cells.map((c) => ({ d: c.d, ...c.q })) })), means: [...means].map(([name, M]) => ({ name, cells: M.map((q, i) => ({ d: DIST[i], ...q })) })) }));
  console.log(`(${((Date.now() - t0) / 1000).toFixed(0)}초)`);
}
