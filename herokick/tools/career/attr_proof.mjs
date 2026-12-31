#!/usr/bin/env node
// tools/career/attr_proof.mjs — 능력치 하나씩이 숫자를 움직이는가 (docs/GROW_SPEC.md 2장 · 7.3 · 문 G3 · G4 · G8). 담당 가.
//
//   node tools/career/attr_proof.mjs --table [--set BB.gain=0.8]     경기 없이 셈만: 능력치 13 × 값. 20 에서 80 까지 한 방향, 3점마다 보이는 숫자가 움직임, 올리지 않은 능력치의 숫자는 그대로
//   node tools/career/attr_proof.mjs --bridge                        이어 온 선수의 다리(2.1): 첫날의 몸 = 옛 셈, 올리면 언제나 좋아지고 내리면 나빠짐, 다른 능력치의 숫자는 그대로. 표본 저장과 만든 선수 400명
//   node tools/career/attr_proof.mjs --rebuild                       몸 다시 정하기(7.3): 표본 저장 모두 × 200가지 몸, 만든 저장 1,000벌. 합 · 한도 · 두 번은 안 됨 · at 그대로
//   node tools/career/attr_proof.mjs                                 위의 셋 (몇 초)
//   node tools/career/attr_proof.mjs --scene [--n 300] [--only pass,heading]      장면(경기의 규칙을 그대로 돌림): 능력치 13 × 값 6(20 35 50 65 80 95), 셈한 숫자와 10% 안.
//                                     n 은 흩어짐을 재는 셋(shotAcc · heading · pass)의 횟수이고 나머지 열은 한 번이면 정해진다. --only tags 는 경기의 첫 질주에 뜨는 꼬리표(흙 · 잔디), --only limits 는 한계와 나머지 숫자(가장 센 슛의 틱, 뛰는 높이, 버티기, 밀림, 휘청임, 발 길이 …)
//
// 11.1 의 판(SHIP.body)을 스스로 켠다: 나무의 LEVEL 이 5 보다 작으면 ship_all.mjs 의 'grow'. 게임의 파일은 고치지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setNumbers } from './match_cache.mjs';
import { prepare } from './grown.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
prepare({ body: 'fresh' }, ROOT);
await setNumbers(load, [arg('set', ''), 'BB.on=true'].filter(Boolean).join(','));
await (await load('src/data/index.js')).loadData({ roster: JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8').replace(/^\uFEFF/, '')) });
const { ATTRS } = await load('src/data/career/career_balance.js'), { feelOf, bodyOf } = await load('src/career/body.js');
let bad = 0, n = 0;
const ok = (id, pass, text) => { n += 1; if (!pass) bad += 1; console.log(`${pass ? 'ok  ' : 'FAIL'} ${id}  ${text}`); };

/** 능력치 하나만 a 이고 나머지는 base 인 새 선수의 me */
export const meOf = (id, a, base = 45, role = 'FW') => ({ role, foot: 'R', h: 178, w: 72, lv: 40, attr: ATTRS.map((x) => (x === id ? a : base)), body: { at: null }, sp: { slots: {}, known: {} }, rebuild: 2 });

const flat = (o) => ({ ...o.d, ...o.d.foot, ...o.stats, ...o.own });
/** 표본 저장의 선수들 (11.1 이 처음 연 날: 11.1 이 적은 저장은 이미 body 가 있으므로 열리는지만 본다) + 흩뿌린 선수 n 명. 난수는 이름에서 나온다 */
async function people(n) {
  const S = await load('src/career/state.js'), { hashRng, randInt: int } = await load('src/career/rng.js'), { startAttrs, weightRange, zeros } = await load('src/career/attrs.js'), { attrCap } = await load('src/career/growth.js');
  const dir = path.join(ROOT, 'tools/career/saves'), out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^(t\d+|next)\.json$/.test(x)).sort()) for (const [k, d] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))) { const m = S.migrate(d); if (m.ok) { if (!d.me.body) out.push([`${f}:${k}`, m.doc]); } else ok('G8', false, `${f}:${k} 가 열리지 않는다: ${m.code}`); }
  const real = out.length;
  for (let i = 0; i < n; i++) {
    const r = hashRng('attr_proof', i), role = ['FW', 'MF', 'DF', 'GK'][i % 4], h = int(r, 160, 200), [lo, hi] = weightRange(h), w = int(r, lo, hi), foot = ['R', 'L', 'B'][int(r, 0, 2)], lv = int(r, 1, 40), cap = attrCap(lv);
    const me = { ...out[i % real][1].me, role, h, w, foot, lv, ap: int(r, 0, 9), apUsed: zeros(), rebuild: 1 }, start = startAttrs(me), attr = start.slice();
    for (let left = 60 + lv * 3; left > 0; left--) { const k = int(r, 0, 12); if (attr[k] < cap && (role === 'GK' || ATTRS[k] !== 'keeper')) { attr[k] += 1; if (left <= lv * 2) me.apUsed[k] += 1; } }
    out.push([`만든 ${i}`, { ...out[i % real][1], me: { ...me, attr, body: { at: attr.slice() } } }]);
  }
  return out;
}

/** 두 발과 슛 강도는 한 슛에서 곱해지므로 함께 움직이는 것이 참이다: 화면의 숫자 = 경기의 숫자 (GROW_SPEC 2.4). 나머지 열은 저마다 제 숫자만 움직인다 */
const WITH = { footR: ['shotPower'], footL: ['shotPower'], shotPower: ['footR', 'footL'] };

async function bridge() {
  const { foldBody } = await load('src/career/body.js'), { foldStats, extOf, footMul } = await load('src/career/attrs.js'), P = await people(400), bad1 = [], up = [], down = [], other = [], still = [];
  let rises = 0;
  for (const [name, doc] of P) {
    const me = { ...doc.me, sp: { slots: {}, known: {} } }, gk = me.role === 'GK', old = flat(foldBody(foldStats(me.attr, me.role, true), extOf(me.attr))), first = bodyOf({ ...me, sp: { slots: { second: 'x' }, known: {} } });
    if (!me.body || me.body.at.some((v, i) => v !== me.attr[i]) || bodyOf(me) !== null || !first || Object.entries(flat(first)).some(([k, v]) => typeof v === 'object' ? false : v !== old[k])) bad1.push(name);
    ATTRS.forEach((id, i) => {
      if (id === 'keeper' && !gk) return;
      const list = Array.from({ length: 99 }, (_, a) => feelOf(me, id, a + 1).n), dir = Math.sign(feelOf({ ...me, body: { at: null } }, id, 99).n - feelOf({ ...me, body: { at: null } }, id, 1).n), at = me.attr[i];
      if (list.some((v, a) => a && Math.sign(v - list[a - 1]) === -dir)) (list.findIndex((v, a) => a && Math.sign(v - list[a - 1]) === -dir) < at ? down : up).push(`${name} ${id} ${at}`);
      for (let a = at + 3; a <= 99; a += 3) { rises += 1; if (list[a - 1] === list[a - 4]) still.push(`${name} ${id} ${a - 3}`); }
      const now = flat(bodyOf({ ...me, attr: me.attr.map((v, k) => (k === i ? Math.min(99, v + 10) : v)) }) || first), hit = ATTRS.filter((x, k) => k !== i && (gk || x !== 'keeper') && !(WITH[id] || []).includes(x) && feelOf({ ...me, attr: me.attr.map((v, q) => (q === i ? Math.min(99, v + 10) : v)) }, x, me.attr[k]).n !== feelOf(me, x, me.attr[k]).n);
      if (hit.length || Object.values(now).some((v) => typeof v === 'number' && !Number.isFinite(v))) other.push(`${name} ${id} → ${hit.join(' ')}`);
    });
  }
  ok('G1', !bad1.length, `첫날: ${P.length}명 모두 몸이 붙지 않고, 둘째 필살기를 끼워 붙인 몸은 옛 셈과 같은 수다${bad1.length ? ' | ' + bad1.slice(0, 5).join(' · ') : ''}`);
  ok('G3', !up.length, `올리면 나빠지는 숫자가 없다${up.length ? ` | ${up.length}곳: ` + up.slice(0, 5).join(' · ') : ''}`);
  ok('G3', !down.length, `내리면 좋아지는 숫자가 없다${down.length ? ` | ${down.length}곳: ` + down.slice(0, 5).join(' · ') : ''}`);
  ok('G3', !other.length, `하나를 10 올려도 다른 능력치의 숫자는 그대로다${other.length ? ' | ' + other.slice(0, 5).join(' · ') : ''}`);
  const ids = {}; for (const x of still) { const id = x.split(' ').at(-2); ids[id] = (ids[id] || 0) + 1; }
  ok('G3', still.length <= rises * 0.02, `3점에 보이는 숫자가 그대로인 곳 ${still.length} / ${rises} (2% 까지)${still.length ? ' | ' + JSON.stringify(ids) + ' 보기 ' + still.slice(0, 4).join(' · ') : ''}`);
  const shop = { ...meOf('speed', 65, 45), attr: [56, 24, 65, 75, 75, 28, 37, 59, 24, 23, 35, 10, 42] }; shop.body = { at: shop.attr.slice() };
  const SPEC = { speed: [27.70, 28.10, 28.70, 29.90], dribble: [319.9, 322.9, 330.0, 354.0], touch: [78.1, 79.0, 81.0, 86.1], shotPower: [120.3, 121.4, 124.1, 129.5].map((v) => v * footMul(56)), stamina: [5, 5.11, 5.38, 10], heading: [5, 5.29, 5.94, 9.61], pass: [139.8, 131.3, 112.2, 42.6] };
  for (const [id, want] of Object.entries(SPEC)) { const at = shop.attr[ATTRS.indexOf(id)], got = [at, at + 3, at + 10, 99].map((a) => feelOf(shop, id, a).n); ok('2.1', got.every((v, k) => Math.abs(v - want[k]) <= Math.max(0.06, want[k] * 0.01)), `핫케이크의 공격수 ${id}: 오늘 · +3 · +10 · 99 = ${got.join(' · ')} (설계서 ${want.map((v) => +v.toFixed(2)).join(' · ')})`); }
}

async function rebuild() {
  const { applyRebuild, rebuildPlan } = await load('src/career/body.js'), { attrCap } = await load('src/career/growth.js'), { weightRange, startAttrs, ovrOf } = await load('src/career/attrs.js'), { hashRng, randInt: int } = await load('src/career/rng.js'), { validateCareer } = await load('src/career/state.js');
  const P = await people(1000), out = {}, say = (k, name) => { (out[k] = out[k] || []).push(name); }, sum = (v) => v.reduce((a, b) => a + b, 0), KEYS = ['합', '한도', '두 번', 'at', '받은 저장', '계획', '저장의 검사', '능력치 하나에 15', '되돌리기'];
  let n = 0, most = [0, ''], least = [0, ''];
  for (const [name, doc] of P) {
    const s = { ...doc, me: { ...doc.me, rebuild: 1 } }, text = JSON.stringify(s), made = name.startsWith('만든'), r = hashRng('rebuild', name), cap = attrCap(s.me.lv), whole = sum(s.me.attr) + s.me.ap;
    const okBefore = validateCareer(s).ok;
    for (let i = 0; i < (made ? 1 : 200); i++) {
      const height = int(r, 160, 200), [lo, hi] = weightRange(height), b = { height, weight: int(r, lo, hi), foot: ['R', 'L', 'B'][int(r, 0, 2)] }, plan = rebuildPlan(s.me, b), spread = i % 3 ? null : plan.pts.map((v) => Math.floor(v / 2)), x = applyRebuild(s, b, spread), m = x.state.me;
      n += 1;
      if (!x.ok) { say('계획', `${name} ${x.code}`); continue; }
      if (sum(m.attr) + m.ap !== whole) say('합', name);
      if (m.attr.some((v, k) => v < 1 || v > 99 || !Number.isInteger(v) || v > Math.max(cap, s.me.attr[k]))) say('한도', name);
      if (applyRebuild(x.state, b, null).code !== 'done') say('두 번', name);
      if (JSON.stringify(m.body) !== JSON.stringify(s.me.body)) say('at', name);
      if (JSON.stringify(s) !== text) say('받은 저장', name);
      if (JSON.stringify(plan.attr) !== JSON.stringify(plan.keep.map((v, k) => v + plan.pts[k])) || JSON.stringify(plan.start) !== JSON.stringify(startAttrs({ role: m.role, foot: b.foot, h: height, w: b.weight, t2: true })) && !(height === s.me.h && b.weight === s.me.w && b.foot === s.me.foot) || plan.give < 0) say('계획', name);
      const v = validateCareer(x.state); if (okBefore && !v.ok) say('저장의 검사', `${name} ${JSON.stringify(v).slice(0, 80)}`);
      if (plan.pts.some((q, k) => q > Math.max(15, s.me.attr[k] - plan.keep[k]))) say('능력치 하나에 15', name);      // 지금 값을 되찾는 만큼은 15 를 넘는다 (GROW_SPEC 7.3 의 6)
      if (m.attr.some((v2, k) => v2 - m.apUsed[k] < 1)) say('되돌리기', name);
      const d = ovrOf(plan.attr, m.role) - ovrOf(s.me.attr, m.role); if (d > most[0]) most = [d, `${name} ${height}/${b.weight}`]; if (d < least[0]) least = [d, `${name} ${height}/${b.weight}`];
    }
  }
  for (const k of KEYS) ok('G8', !out[k], `${k}: ${n}번 가운데 어긋난 것 ${(out[k] || []).length}${out[k] ? ' | ' + out[k].slice(0, 5).join(' · ') : ''}`);
  const one = P[0][1], a = { ...one, me: { ...one.me, rebuild: 1 } }, code = (b, sp) => applyRebuild(a, { height: 178, weight: 72, foot: 'R', ...b }, sp).code, over = rebuildPlan(a.me, { height: 178, weight: 72, foot: 'R' }).room.map((v) => v + 1);
  ok('G8', code({ height: 120 }) === 'height' && code({ weight: 200 }) === 'weight' && code({ foot: 'X' }) === 'foot' && code({}, over) === 'points' && code({}, [1]) === 'points' && applyRebuild({ ...one, me: { ...one.me, rebuild: 0 } }, { height: 178, weight: 72, foot: 'R' }).code === 'done', '받을 수 없는 몸과 점수는 까닭을 돌려준다');
  console.log(`     추천대로 다시 정했을 때 종합의 움직임: 가장 많이 오름 +${most[0].toFixed(1)} (${most[1]}), 내림 ${least[0].toFixed(1)} (${least[1]})`);
}

function table() {
  const AT = [15, 20, 35, 50, 65, 80, 95, 99];
  for (const id of ATTRS) {
    const role = id === 'keeper' ? 'GK' : 'FW', f = (a) => feelOf(meOf(id, a, 45, role), id, a), row = AT.map(f);
    console.log(`${id.padEnd(10)} ${row.map((x, i) => `${AT[i]}: ${x.n}`).join('  ')}`);
    const all = []; for (let a = 20; a <= 80; a++) all.push(f(a).n);
    const up = Math.sign(all[60] - all[0]);
    ok('G3', up !== 0 && all.every((v, i) => !i || Math.sign(v - all[i - 1]) !== -up), `${id}: 20 에서 80 까지 한 방향으로 움직인다`);
    ok('G3', all.every((v, i) => i < 3 || v !== all[i - 3]), `${id}: 3점마다 보이는 숫자가 움직인다`);
    const others = ATTRS.filter((x) => x !== id && (role === 'GK' || x !== 'keeper')), moved = others.filter((x) => feelOf(meOf(id, 20, 45, role), x, 45).n !== feelOf(meOf(id, 80, 45, role), x, 45).n);
    ok('G3', moved.every((x) => (WITH[id] || []).includes(x)), `${id}: 다른 능력치의 숫자는 그대로다${moved.length ? ' | 움직임: ' + moved.join(' ') : ''}`);
    ok('G3', bodyOf(meOf(id, 80, 45, role)) !== null, `${id}: 몸(def.body)이 나온다`);
  }
}
// ── 장면 (문 G4 · M11): 경기의 규칙을 그대로 돌려 재고 셈한 숫자와 견준다 ──

const N = Number(arg('n', 300)), ONLY = arg('only', '') ? arg('only', '').split(',') : null, VALUES = [20, 35, 50, 65, 80, 95], FWD = Math.PI / 2, GRASS = 'grass';
let K, B, Z, FL, C;                                                  // C = src/sim/combat.js · shoot.js 의 함수들
const turnOf = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length, sdOf = (v) => { const m = mean(v); return Math.sqrt(mean(v.map((x) => (x - m) ** 2))); };
const edge = (lo, hi, f) => { for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (f(mid)) lo = mid; else hi = mid; } return lo; };
/** 잔디 위의 경기 하나. 공은 구석에 두고 keep 말고는 치운다 */
function field(keep, opt = {}) {
  const m = K.match({ pitch: GRASS, ...opt, options: { drama: false, ...opt.options } });
  K.clear(m, keep); Object.assign(m.ball, { x: -20, z: 13, vx: 0, vy: 0, vz: 0 }); m.ball.mode = 'free'; m.ball.owner = -1;
  for (const p of m.players) p.hasBall = false;
  return m;
}
/** 내 선수(4)가 스틱을 곧게 민 채 hold 틱을 모아 찬다 → { ev 슛 사건, a 날아간 쪽, m } */
function kick({ z = 0, dist = 16, hold = 45, near = false, curl = false, seed = 1, body, options } = {}) {
  const m = K.match({ pitch: GRASS, seed, body, options: { drama: false, ...options } });
  K.run(m, 4, FL - dist, z, 3, near ? [9] : []);
  K.put(m, 5, FL + 1, 12, -FWD);
  for (let t = 0; t < 120; t++) {
    const p = m.players[4]; if (near) { K.put(m, 9, p.x - 0.4, p.z + 1.3, FWD); p.protect = 9; }      // 상대가 곁에 붙어 있다
    const E = K.step(m, { ...Z, mx: 1, b: t < hold, c: curl && t >= hold - 1 && t < hold + 4 }), ev = E.find((e) => e.type === 'shot' && e.by === 4);
    if (ev) return { ev, a: Math.atan2(m.ball.vz, m.ball.vx), foot: (E.find((e) => e.type === 'kick' && e.by === 4) || {}).foot, m };
  }
  return null;
}
/** 화면의 숫자를 장면에서: 능력치 → (n) → 숫자 */
const SEEN = {
  footR: () => 3.6 * kick({ z: 7 }).ev.speed, footL: () => 3.6 * kick({ z: -7 }).ev.speed, shotPower: () => 3.6 * kick().ev.speed,
  dribble() {
    const m = K.match({ pitch: GRASS }), p = m.players[4]; K.run(m, 4, -10, 0, 7);
    for (let t = 0; t < 30; t++) K.step(m, { ...Z, mx: 1, sprint: true });
    const y = p.yaw; for (let t = 0; t < 10; t++) K.step(m, { ...Z, mx: Math.cos(1.9), mz: Math.sin(1.9), sprint: true });
    return Math.abs(turnOf(p.yaw - y)) * 6 * 180 / Math.PI;
  },
  shotAcc: (n) => 2000 * Math.tan(sdOf(Array.from({ length: n }, (_, i) => kick({ dist: 20, hold: 24, near: true, seed: i + 1 }).a))),
  heading: (n) => 10 * mean(Array.from({ length: n }, (_, i) => duel(i + 1))),
  pass: (n) => 2000 * Math.tan(sdOf(Array.from({ length: n }, (_, i) => passed(i + 1)))),
  speed() { const m = field([4]), p = m.players[4]; K.put(m, 4, -15, 0, FWD); let v = 0; for (let t = 0; t < 120; t++) { K.step(m, { ...Z, mx: 1, sprint: true }); v = Math.max(v, Math.hypot(p.vx, p.vz)); } return 3.6 * v; },
  stamina() { const m = field([4]), p = m.players[4]; K.put(m, 4, -15, 0, FWD, 7); p.stamina = 100; let t = 0; while (t < 900 && !p.exhausted) { K.step(m, { ...Z, mx: 1, sprint: true }); t += 1; if (p.x > 8) { p.x -= 20; p.px -= 20; } } return t / 60; },
  tackle() {
    const m = field([4, 9], { scheme: 'classic' }), p = m.players[4]; K.put(m, 9, 15, 10, FWD); K.give(m, 9); K.put(m, 4, -10, 0, FWD); K.step(m, Z); K.step(m, Z);
    const at = []; let was = ''; for (let t = 0; t < 200 && at.length < 2; t++) { K.step(m, { ...Z, mx: Math.cos(t / 40), mz: -Math.abs(Math.sin(t / 40)), b: t % 2 === 0 }); if (p.state === 'slide' && was !== 'slide') at.push(t); was = p.state; }
    return (at[1] - at[0] - B.combat.slide.startup - B.combat.slide.active) / 60;
  },
  strength() {
    const m = field([4, 9]), v = m.players[9]; K.put(m, 4, 0, 0, FWD); K.put(m, 9, 0.9, 0, -FWD); K.step(m, Z); K.script.debugScenario(m, { type: 'hit', attacker: 4, victim: 9, kind: 'barge' });
    let x0 = null, x = 0, n = 0;                                        // 맞은 틱의 자리에서 22틱 동안 미끄러진 거리 (화면이 멈춘 틱은 자리가 그대로라 세지 않는다)
    for (let t = 0; t < 60 && n < 22; t++) { K.step(m, Z); if (x0 === null) { if (v.state === 'stagger') x0 = x = v.x; } else if (v.x !== x) { x = v.x; n += 1; } }
    return 100 * (x - x0);
  },
  keeper: () => 3.6 * limit((v) => { const m = field([0], { slot: 0 }), g = m.players[0]; K.put(m, 0, -23, 0, FWD); K.script.debugScenario(m, { type: 'ball', x: -14, y: 1, z: 0, vx: -v, vy: 1.4, vz: 0 }); return meet(m, () => g.state === 'gkHold', () => m.ball.vx > -1); }, 14, 34),
  touch: () => 3.6 * limit((v) => {
    const m = field([4, 3]); K.put(m, 3, -9, 0, FWD); K.put(m, 4, 0, 0, -FWD); Object.assign(m.ball, { x: -8, z: 0, y: m.ball.y, vx: v, vy: 0, vz: 0, lastTouch: 3, lastTouchTeam: 0, grounded: true }); m.ball.pass = { from: 3, to: 4, kind: 'ground', tx: 0, tz: 0, tick: m.simTick, near: 0 }; m.players[3].reacq = 40;
    let trapped = false; return meet(m, (E) => (trapped = trapped || E.some((e) => e.type === 'trap' && e.by === 4)), () => m.ball.x > 1.5 || m.ball.vx < 1);
  }, 12, 30),
};
/** 공을 던져 놓고 돌린다 → 닿은 틱의 바로 앞 빠르기 (이루지 못했으면 그 수에 − 를 붙인다) */
function meet(m, done, over) { let v = 0; for (let t = 0; t < 120; t++) { const b = m.ball, s = Math.hypot(b.vx, b.vy, b.vz), E = K.step(m, Z); if (done(E)) return v; if (t > 2 && over()) return -v; if (t > 0) v = s; } return -v; }
/** 이룰 수 있는 가장 빠른 공 */
function limit(f, lo, hi) { let best = 0; edge(lo, hi, (v) => { const r = f(v); if (r > best) best = r; return r > 0; }); return best; }
/** 같은 힘 · 같은 자리 · 같은 때의 두 사람이 뛴 공중볼: 내가 이겼는가 */
function duel(seed) {
  const m = field([4, 9], { seed }), p = m.players[4], o = m.players[9], b = m.ball, at = { x: 0, y: 2.1, z: 0, t: 14 };
  K.put(m, 4, -0.4, 0, FWD); K.put(m, 9, 0.4, 0, -FWD); o.stats.power = p.stats.power;
  C.startAerial(m, p, at, true, 'sloppy'); C.startAerial(m, o, at, true, 'sloppy');
  for (let t = 0; t < 40; t++) { Object.assign(b, { x: 0, y: 2.1, z: 0, vx: 0, vy: 0, vz: 0, mode: 'free', owner: -1 }); const w = K.step(m, Z).find((e) => e.type === 'whiff'); if (w) return w.by === 9 ? 1 : 0; }
  return NaN;
}
/** 상대가 곁에 붙은 채 20 m 앞의 동료에게 준 패스가 날아간 쪽 */
function passed(seed) {
  const m = field([4, 3, 9], { seed, scheme: 'classic' }); K.run(m, 4, -10, 0, 0, [3, 9]); K.put(m, 3, 10, 0, -FWD); K.put(m, 9, -10.2, 1.3, -FWD);
  for (let t = 0; t < 40; t++) { m.players[4].protect = 9; const E = K.step(m, { ...Z, mx: 1, a: t < 3 }); if (E.some((e) => e.type === 'pass' && e.by === 4)) return Math.atan2(m.ball.vz, m.ball.vx); }
  return NaN;
}

/** 한계(16 m 의 24틱 · 뛰는 힘 5.70)와, 화면에 숫자로 적지 않는 나머지 숫자도 경기 안에서 몸이 말한 만큼 움직이는가 */
async function limits() {
  const { foldBody } = await load('src/career/body.js'), { foldStats, extOf } = await load('src/career/attrs.js');
  const all = (a, x = {}) => bodyOf({ ...meOf('speed', a, a), ...x }), wear = (id, a, f, role) => { K.body.now = bodyOf(meOf(id, a, 60, role)); return f(K.body.now); }, two = (id, f, role) => [20, 95].map((a) => wear(id, a, f, role));
  const same = (id, name, got, want, e = 0.03) => ok('G4', got.every((v, i) => Math.abs(v - want[i]) <= Math.max(e * Math.abs(want[i]), 1e-9)), `${id} 의 ${name}: 20 → ${got[0].toFixed(3)} (몸 ${want[0].toFixed(3)}), 95 → ${got[1].toFixed(3)} (몸 ${want[1].toFixed(3)})`);
  // 가장 센 보통 슛 (16 m)
  const old = foldBody(foldStats(ATTRS.map(() => 99), 'FW', true), extOf(ATTRS.map(() => 99)));
  const fly = (body, hold) => { K.body.now = body; const q = kick({ hold }), x = q.m.ball; let n = 0, was = x.x; for (let t = 0; t < 90 && x.x < FL; t++) { K.step(q.m, Z); if (x.x !== was) n += 1; was = x.x; } return [n, q.ev.speed * 3.6, q.ev.grade]; };
  for (const pf of [false, true]) {      // 누르는 길이를 모두 해 보고 가장 빨리 닿은 것 (넘친 슛은 골문 위로 뜬다)
    const best = (body) => Array.from({ length: 31 }, (_, i) => fly(body, 14 + i)).filter((x) => x[2] !== 'over' && (x[2] === 'perfect') === pf).sort((x, y) => x[0] - y[0])[0], a = best(old), b = best(all(99));
    ok('G4', b[0] >= 24 || b[0] >= a[0] - 2, `가장 센 ${pf ? '금색' : '보통'} 슛: 16 m 에서 골라인까지 ${a[0]}틱(${a[1].toFixed(0)} km/h, 능력치 99 의 옛 셈) → ${b[0]}틱(${b[1].toFixed(0)} km/h)`);
  }
  // 뛰는 힘: 기술 3단계 위에 얹어도 5.70 까지
  const vy = (body, abil) => { K.body.now = body; const m = field([4], { abil }), p = m.players[4]; K.put(m, 4, 0, 0, FWD); K.step(m, Z); C.startAerial(m, p, { x: 0, y: 2.1, z: 0, t: 14 }, true, 'sloppy'); return p.vy; }, J = [[all(99), null], [all(99), [['ab_head', 1]]], [all(99), [['ab_head', 3]]], [null, [['ab_head', 3]]]].map(([b, a]) => vy(b, a));
  ok('G4', Math.abs(J[0] - 5.35) < 1e-9 && J[1] > J[0] && J[2] > J[3] && J[2] <= B.aerial.jumpCap + 1e-9, `뛰는 힘: 99 는 ${J[0].toFixed(2)}, 떡메 헤딩 1단계 ${J[1].toFixed(2)}, 3단계 ${J[2].toFixed(2)} (몸이 없는 3단계 ${J[3].toFixed(2)}, 한계 ${B.aerial.jumpCap})`);
  // 드리블: 밀린 뒤 느려지는 틱 · 버티기 · 공을 몰고 뛰는 빠르기
  same('dribble', '밀린 뒤 느려지는 틱', two('dribble', () => { const m = K.match({ pitch: GRASS }), p = m.players[4], o = m.players[9]; K.run(m, 4, 0, 0, 8, [9]); K.put(m, 9, 1, 0, -FWD); p.sprinting = true; p.speed = 8; o.stats.power = 10; p.stats.power = 3; const r = C.bodyContest(m, p, o); return r === 'defender' ? m.core.pl[4].slowT : NaN; }), two('dribble', (b) => b.own.slow));
  same('dribble', '공을 몰고 뛰는 빠르기', two('dribble', () => { const m = K.match({ pitch: GRASS }), p = m.players[4]; K.run(m, 4, -15, 0, 7); let v = 0; for (let t = 0; t < 110; t++) { K.step(m, { ...Z, mx: 1, sprint: true }); if (t > 50) v = Math.max(v, p.speed); } return v; }), two('dribble', (b) => b.d.sprintSpeed * b.own.ballRun));
  { const ST = B.combat.steal, n = Math.max(N, 200), near2 = (m) => { K.put(m, 4, -10, 0, FWD); K.put(m, 9, -8.75, 0, -FWD); }, want = [];
    const lost = two('dribble', (b) => { let k = 0; for (let i = 0; i < n; i++) { const m = K.match({ pitch: GRASS, seed: i + 1 }), p = m.players[4], o = m.players[9]; K.clear(m, [4, 9]); near2(m); K.give(m, 4); K.step(m, Z); near2(m); Object.assign(m.ball, { x: -9.5, z: 0 }); if (!i) want.push(Math.min(ST.contestMax, Math.max(ST.contestMin, ST.contestBase + ST.contestPerStat * (o.stats.defense - b.own.guard)))); for (let t = 0; t < 12; t++) { p.protect = 0; if (K.step(m, Z).some((e) => e.type === 'steal' && e.by === 9)) { k += 1; break; } } } return k / n; });
    ok('G4', lost[0] > lost[1] && lost.every((v, i) => Math.abs(v - want[i]) < 0.05), `dribble 의 버티기: 앞에 선 상대가 발을 한 번 뻗어 공을 가져간 비율 ${lost.map((v) => (100 * v).toFixed(1) + '%').join(' → ')} (셈 ${want.map((v) => (100 * v).toFixed(1) + '%').join(' → ')}, ${n}번씩)`); }
  // 슛 정확도의 금색 칸 · 볼 터치의 회전
  { const S = await load('src/sim/shoot.js'), w = [60, 80, 95].map((a) => wear('shotAcc', a, () => { let k = 0; for (let hold = 14; hold < 45; hold++) if (kick({ hold }).ev.grade === 'perfect') k += 1; return k; })), g = [60, 80, 95].map((a) => bodyOf(meOf('shotAcc', a, 60)).own.gold);
    ok('G4', g.join() === '0,1,2' && w[1] > w[0] && w[2] > w[1] && !!S.sweetWidth, `shotAcc 의 금색 칸: 60 · 80 · 95 에서 금색이 되는 누름의 길이 ${w.join(' · ')}가지 (몸이 더한 틱 ${g.join(' · ')})`); }
  { const wy = two('touch', () => Math.abs(kick({ hold: 45, curl: true, z: 5 }).m.ball.wy)), CU = B.shot.curl, want = two('touch', (b) => CU.spinBase + CU.spinPerStat * (b.own.spin - 1) / 9); ok('G4', wy[1] > wy[0] && Math.abs(wy[1] / wy[0] - want[1] / want[0]) < 0.02, `touch 의 감아차기 회전: ${wy.map((v) => v.toFixed(1)).join(' → ')} rad/s (비율 ${(wy[1] / wy[0]).toFixed(3)}, 몸 ${(want[1] / want[0]).toFixed(3)})`); }
  // 헤딩의 빠르기와 정확도
  const head = (seed) => { const m = field([4], { seed }), p = m.players[4], b = m.ball; K.put(m, 4, FL - 8, 0, FWD); K.put(m, 5, FL + 1, 12, -FWD); K.step(m, Z); C.startAerial(m, p, { x: FL - 7.8, y: 2.1, z: 0, t: 14 }, true, 'sloppy'); for (let t = 0; t < 40; t++) { if (b.mode !== 'free' || !b.shot) Object.assign(b, { x: FL - 7.8, y: 2.1, z: 0, vx: 0, vy: 0, vz: 0, mode: 'free', owner: -1 }); if (K.step(m, Z).some((e) => e.type === 'shot' && e.by === 4)) return [Math.hypot(b.vx, b.vy, b.vz), Math.atan2(b.vz, b.vx)]; } return [NaN, NaN]; };
  { const v = two('heading', () => head(1)[0]), e = two('heading', () => sdOf(Array.from({ length: 24 }, (_, i) => head(i + 1)[1]))), b = two('heading', (x) => x.own); ok('G4', Math.abs(v[1] / v[0] - b[1].headV / b[0].headV) < 0.02 && e[1] < e[0] && Math.abs(e[1] / e[0] - b[1].headE / b[0].headE) < 0.05, `heading 의 슛: 빠르기 ×${(v[1] / v[0]).toFixed(3)} (몸 ×${(b[1].headV / b[0].headV).toFixed(3)}), 흔들림 ×${(e[1] / e[0]).toFixed(3)} (몸 ×${(b[1].headE / b[0].headE).toFixed(3)})`); }
  // 패스의 빠르기 · 지구력의 회복 · 힘의 버팀
  { const v = two('pass', () => { const m = K.match({ pitch: 'dirt', scheme: 'classic', options: { drama: false } }); K.run(m, 4, -14, 0, 0, [3]); K.put(m, 3, 13, 0, -FWD); for (let t = 0; t < 50; t++) { const e = K.step(m, { ...Z, mx: 1, a: t < 3 }).find((q) => q.type === 'pass' && q.by === 4); if (e) return e.speed; } return NaN; }), b = two('pass', (x) => x.d.passMax); ok('G4', v[1] > v[0] && v.every((x, i) => x <= b[i] * 1.001), `pass 의 빠르기: 흙 위에서 27 m 앞의 동료에게 ${v.map((x) => x.toFixed(1)).join(' → ')} m/s (몸의 가장 센 패스 ${b.map((x) => x.toFixed(1)).join(' → ')}. 잔디의 20 m 까지는 누구나 닿는 빠르기라 능력치와 상관없다)`); }
  same('stamina', '1초에 돌아오는 양', two('stamina', () => { const m = field([4]), p = m.players[4]; K.put(m, 4, 0, 0, FWD); p.stamina = 20; p.staminaDelay = 0; K.step(m, Z); const a = p.stamina; for (let t = 0; t < 60; t++) K.step(m, Z); return p.stamina - a; }), two('stamina', (b) => B.player.stamina.regenIdlePerSec * b.own.regen));
  same('strength', '맞고 휘청이는 틱', two('strength', () => { const m = field([4, 9]), p = m.players[4]; K.put(m, 4, 0, 0, FWD); K.put(m, 9, 1, 0, -FWD); K.step(m, Z); K.script.debugScenario(m, { type: 'hit', attacker: 9, victim: 4, kind: 'barge' }); for (let t = 0; t < 5; t++) { K.step(m, Z); if (p.state === 'stagger') return p.stateLen; } return NaN; }), two('strength', (b) => Math.round(B.combat.barge.hitstun * b.own.stag)));
  // 태클: 발의 길이 · 뒤에서 따내기 · 누운 틱
  const slide = (d, { from = 0, seed = 1, n = 60 } = {}) => { const m = field([4, 9], { scheme: 'classic', seed }), p = m.players[4]; K.put(m, 9, 0, 0, from ? FWD : -FWD); K.put(m, 4, -d, 0, FWD); K.give(m, 9); K.step(m, Z); K.put(m, 9, 0, 0, from ? FWD : -FWD); m.players[9].protect = 0; K.put(m, 4, -d, 0, FWD, 5); m.ball.x = from ? 0.5 : -0.5; m.ball.z = 0; const R = { len: 0 }; for (let t = 0; t < n; t++) { const E = K.step(m, { ...Z, mx: 1, b: t < 3 }), k = E.find((e) => e.type === 'tackle' && e.by === 4); if (k && !R.how) R.how = k; if (p.state === 'slide') R.len = p.stateLen; if (E.some((e) => e.type === 'steal' && e.by === 4)) { R.got = true; break; } } return R; };
  { const d = two('tackle', () => edge(1.5, 7.5, (x) => !!slide(x).got)), b = two('tackle', (x) => x.own.reach); ok('G4', Math.abs((d[1] - d[0]) - (b[1] - b[0])) < 0.06, `tackle 의 발: 서 있는 상대의 공을 ${d.map((x) => x.toFixed(2)).join(' → ')} m 밖에서 따낸다 (차이 ${(d[1] - d[0]).toFixed(2)} m, 몸 ${(b[1] - b[0]).toFixed(2)})`); }
  { const n = Math.min(N, 200), w = two('tackle', () => { let k = 0, all2 = 0; for (let i = 0; i < n; i++) { const R = slide(2.4, { from: 1, seed: i + 1, n: 40 }); if (R.how) { all2 += 1; if (R.got) k += 1; } } return all2 ? k / all2 : NaN; }), b = two('tackle', (x) => x.own.back); ok('G4', w.every((x, i) => Math.abs(x - b[i]) < 0.09) && w[1] > w[0], `tackle 의 뒤에서 따내기: ${w.map((x) => (100 * x).toFixed(0) + '%').join(' → ')} (몸 ${b.map((x) => (100 * x).toFixed(0) + '%').join(' → ')}, ${n}번씩)`); }
  same('tackle', '헛친 뒤 누운 틱', two('tackle', () => slide(14).len - B.combat.slide.startup - B.combat.slide.active), two('tackle', (b) => b.own.down));
  // 골키퍼: 몸을 던지는 빠르기
  same('keeper', '몸을 던지는 빠르기', two('keeper', () => { const m = field([0], { slot: 0 }), g = m.players[0]; m.teams[0].ctrl = 4; for (const p of m.players) if (p.team === 0) p.ctrl = p.id === 4 ? 0 : -1; K.put(m, 0, -23, 0, FWD); let q = 0; for (let t = 0; t < 30; t++) { K.act[0] = { gk: { act: 'dive', y: 0.8, z: 2.6 } }; K.step(m, Z); if (g.state === 'gkDive') q = Math.max(q, Math.hypot(g.vx, g.vz)); } return q; }, 'GK'), two('keeper', (x) => x.d.diveSpeed, 'GK'));
  K.body.now = null;
}

/** 경기의 첫 질주에 뜨는 꼬리표가 선수 탭의 숫자를 말하는가: 흙(T1)과 잔디(T2). 킥오프가 만든 설정 그대로, 화면의 셈(ui/misline.js)도 진짜다 */
async function tags() {
  globalThis.window ??= globalThis; globalThis.document ??= { createElement: () => ({ style: {}, classList: { add() {}, toggle() {} }, append() {} }), documentElement: { style: {} } };
  const { missionSession } = await load('src/ui/misline.js'), S = await load('src/career/state.js'), { kickoff } = await load('src/career/match.js'), { spendAp } = await load('src/career/growth.js'), DOCS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t10.json'), 'utf8'));
  (await load('src/ui/text.js')).addText((await load('src/ui/text_body.js')).TEXT_BODY);
  for (const name of ['MF_season2', 'T2_r2']) for (const up of [1, 5]) {
    const d = S.migrate(DOCS[name]).doc; d.me.ap = up;
    const me = spendAp(d, ATTRS.map((x) => (x === 'speed' ? up : 0))).state, intent = kickoff(me, { device: 'touch', autoSwitch: 'off', intro: false }).intent, C = intent.context.career, c = JSON.parse(JSON.stringify(intent.config));
    c.headless = true; c.options.hazards = false; c.options.autoSwitch = 'off';
    const T = missionSession({ ctx: { bus: null } }, { ...intent, context: { ...intent.context, career: { ...C, mission: null, special: null } } }), m = K.script.createMatch(c), my = C.mySlot;
    for (let i = 0; i < 3000 && m.phase !== 'play'; i++) K.script.step(m, [Z]);
    T.begin(m); K.clear(m, [my]); for (const p of m.players) p.hasBall = false; Object.assign(m.ball, { x: -20, z: 13, vx: 0, vy: 0, vz: 0, mode: 'free', owner: -1 }); K.put(m, my, -15, -5, FWD); m.players[my].stamina = 100;
    for (let i = 0; i < 135; i++) { K.script.step(m, [{ ...Z, mx: 1, sprint: true }]); T.step(m); }
    const tab = feelOf(me.me, 'speed', me.me.attr[ATTRS.indexOf('speed')]).n, said = String(T.loop.up[0] || '');
    ok('G4', T.loop.felt.join() === 'speed' && said.includes(` ${tab} km/h`), `꼬리표 ${name} (${c.pitch}) 속도 +${up}: 선수 탭 ${tab} km/h, 경기 "${said}"`);
  }
}

async function scene() {
  const { loadKit } = await import('./ability_kit.mjs');
  K = await loadKit(ROOT); B = K.D.BALANCE; Z = K.REST; FL = B.field.halfLength; C = { ...await load('src/sim/shoot.js'), ...await load('src/sim/combat.js') };
  for (const id of ATTRS) if (!ONLY || ONLY.includes(id)) {
    // step: 받는 순간의 공은 틱마다 0.9 km/h 쯤 느려진다. 닿는 틱이 한 칸 밀린 것은 능력치가 거꾸로 간 것이 아니다
    const role = id === 'keeper' ? 'GK' : 'FW', step = id === 'touch' || id === 'keeper' ? 0.9 : 0, row = VALUES.map((a) => { const me = meOf(id, a, 60, role); K.body.now = bodyOf(me); return [a, SEEN[id](N), feelOf(me, id, a).n]; });
    const off = row.filter(([, x, y]) => !(Math.abs(x / y - 1) <= 0.1)), up = Math.sign(row[5][1] - row[0][1]);
    ok('G4', !off.length && row.every((x, i) => !i || Math.sign(x[1] - row[i - 1][1]) === up || Math.abs(x[1] - row[i - 1][1]) < step), `${id.padEnd(9)} 장면(셈) ${row.map(([a, x, y]) => `${a}: ${x.toFixed(2)}(${y})`).join('  ')}`);
  }
  K.body.now = null;
  if (!ONLY || ONLY.includes('speed') || ONLY.includes('tags')) await tags();
  if (!ONLY || ONLY.includes('limits')) await limits();
}

const PART = { table, bridge, rebuild, scene }, picked = Object.keys(PART).filter((k) => process.argv.includes('--' + k));
for (const k of picked.length ? picked : ['table', 'bridge', 'rebuild']) await PART[k]();
console.log(`attr_proof: ${n - bad} of ${n}`);
process.exit(bad ? 1 : 0);
