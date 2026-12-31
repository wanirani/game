// list.mjs — 갈래의 표. 이름은 결과 파일의 이름이다
import { pick, CAPS } from './arms.mjs';
export const CAP77 = [0, 44, 50, 57, 65, 74], USE77 = ['C', 'C', 'C', 'B', 'A', 'S'], SLOTS = [0, 1, 1, 2, 2, 3];
const one = (R) => (x, t) => { const id = pick(x); return id ? [{ id, R: typeof R === 'function' ? R(t) : R }] : null; };
export const many = (n, R) => (x, t) => { const L = [], N = typeof n === 'function' ? n(t) : n; for (let i = 0; i < N; i++) { const id = pick(x, null, L.map((q) => q.id), i); if (id) L.push({ id }); } return L.map((q) => ({ id: q.id, R: typeof R === 'function' ? R(t, L.length, L.indexOf(q)) : R })); };
const MID = [28, 33, 38, 43.5, 50, 58.5];
const conv = (cap, o = {}) => (t) => ({ capA: typeof cap === 'function' ? cap(t) : cap, floor: true, ace: true, byRole: true, ...o });
const capt = (R) => (x, t) => { const [, , k, r] = x.id.split('.'); return [{ id: CAPS[(+k * 11 + +r) % CAPS.length], R: R(t) }]; };
// ── 제안하는 규칙의 후보 (등급 g = 0 C … 5 SSS) ──
const rule = (o) => ({ n: (t) => o.slots[t], g: () => o.g, of: (t, g, n = 1) => ({ capA: MID[t] + o.lift[g], add: 0.3 * g, floor: true, ace: true, byRole: true, open: o.open[g], ...(o.powA ? { powA: o.powA[g] } : { power: o.power[g] }), ki: Math.max(0.3, o.ki[g] * (o.share ? o.share[n] : 1)), ult: Boolean(o.ult && g >= 4) }) });
const V1 = { slots: SLOTS, lift: [6, 9, 12, 15, 18, 21], open: [1, 2, 3, 3, 3, 3], power: [-20, -16, -12, -8, -4, 0], ki: [0.6, 0.65, 0.7, 0.75, 0.8, 0.85] };
const S2 = [0, 1, 1, 2, 2, 2];
const V2 = { slots: S2, lift: [10, 13, 16, 19, 22, 25], open: [1, 2, 3, 3, 3, 3], powA: [60, 62, 64, 66, 68, 70], ki: [1, 1, 1, 1, 1, 1], share: { 1: 1, 2: 0.55, 3: 0.4 }, ult: true };
// V3: 첫째(완장)만 등급의 필살기를 다 쓰고, 둘째부터는 첫 필살기 하나를 낮은 위력과 절반의 기력으로 쓴다
export const v3 = (o) => ({ n: (t) => o.slots[t], g: (t, i) => (Array.isArray(o.g) ? o.g[i] : o.g), of: (t, g, n = 1, i = 0) => (i === 0
  ? { capA: MID[t] + o.lift[g], add: 0.3 * g, floor: true, ace: true, byRole: true, open: o.open[g], powA: o.powA[t][g], ki: n > 1 ? o.kiLead : o.kiUlt && g >= 4 ? o.kiUlt : 1, ult: (o.ultFrom ? t >= o.ultFrom || (o.ultLone && n < 2) : o.ult) && g >= 4, ...(o.ultUp ? { ultUp: o.ultUp } : null), ...(o.kiBy && g >= 4 && n < 2 ? { kiBy: o.kiBy } : null) }
  : { capA: MID[t] + o.lift[g], add: 0.3 * g, floor: true, ace: true, byRole: true, open: 1, powA: o.powA[t][g] - o.less, ki: o.kiHelp }) });
const LO = [60, 62, 64, 66, 68, 70], MI = [60, 61, 62, 63, 64, 65], TO = [60, 62, 63, 65, 66, 68];
const V3 = { slots: S2, lift: [10, 12, 14, 16, 18, 20], open: [1, 2, 3, 3, 3, 3], powA: [LO, LO, LO, MI, MI, TO], kiLead: 0.8, kiHelp: 0.5, less: 6, ult: true };
const T34 = [58, 59, 60, 61, 62, 63], T5P = [60, 61, 62, 63, 64, 65];
const V4 = { slots: S2, lift: [10, 12, 14, 16, 18, 20], open: [1, 2, 3, 3, 3, 3], powA: [LO, LO, LO, T34, T34, T5P], kiLead: 0.8, kiHelp: 0.5, less: 6, ultFrom: 5 };
const U5 = [60, 61, 62, 63, 64, 65];
const V5 = { slots: S2, lift: [9, 10.5, 12, 13.5, 15, 16.5], open: [1, 2, 3, 3, 3, 3], powA: [U5, U5, U5, U5, U5, U5], kiLead: 0.7, kiHelp: 0.35, less: 6, ultFrom: 5 };
const P6 = [59, 60, 62, 63, 65, 66];
const V6 = { ...V5, powA: [P6, P6, P6, P6, P6, P6], ultUp: 12 }, V6U = { ...V6, ultLone: true };
const V7 = { ...V6, ultFrom: 9, ultLone: true };      // 궁극기는 영웅이 혼자 선 경기에서만
const V8 = { ...V7, kiUlt: 0.8 };      // 확인하는 규칙(06:48 에 정함)
const P9 = [59, 60, 62, 63, 63, 64], U9 = { GK: 1, DF: 1, MF: 0.5, FW: 0.5 };      // V9: 자리마다 나눈다 (확인하는 경기의 자리별 값을 보고 07:23 에 정함)
const V9 = { ...V8, powA: [P9, P9, P9, P9, P9, P9], ultUp: 8, kiLead: 0.5, kiHelp: 0.3, kiBy: U9 };
const one3 = (V, g) => v3({ ...V, g, slots: [0, 1, 1, 1, 1, 1] }), all3 = (V, g) => v3({ ...V, g });
const by = (v, g, n) => rule({ ...v, g, slots: n ? [0, n, n, n, n, n] : v.slots });
export const RULES = { v1c: by(V1, 0, 1), v1a: by(V1, 2, 1), v1z: by(V1, 5, 1), v1zn: by(V1, 5), v1cn: by(V1, 0), v2c: by(V2, 0, 1), v2z: by(V2, 5, 1), v2zn: by(V2, 5), v2cn: by(V2, 0), v3c: one3(V3, 0), v3z: one3(V3, 5), v3zn: all3(V3, 5), v3cn: all3(V3, 0), v4c: one3(V4, 0), v4b: one3(V4, 1), v4a: one3(V4, 2), v4s: one3(V4, 3), v4ss: one3(V4, 4), v4z: one3(V4, 5), v4zn: all3(V4, 5), v4cn: all3(V4, 0), v5c: one3(V5, 0), v5b: one3(V5, 1), v5a: one3(V5, 2), v5s: one3(V5, 3), v5ss: one3(V5, 4), v5z: one3(V5, 5), v5zn: all3(V5, 5), v5cn: all3(V5, 0), v6c: one3(V6, 0), v6b: one3(V6, 1), v6a: one3(V6, 2), v6s: one3(V6, 3), v6ss: one3(V6, 4), v6z: one3(V6, 5), v6zu: one3(V6U, 5), v6zn: all3(V6, 5), v6cn: all3(V6, 0), v7c: one3(V7, 0), v7b: one3(V7, 1), v7a: one3(V7, 2), v7s: one3(V7, 3), v7ss: one3(V7, 4), v7z: one3(V7, 5), v7zn: all3(V7, 5), v7cn: all3(V7, 0), v8c: one3(V8, 0), v8b: one3(V8, 1), v8a: one3(V8, 2), v8s: one3(V8, 3), v8ss: one3(V8, 4), v8z: one3(V8, 5), v8zn: all3(V8, 5), v8cn: all3(V8, 0) };
const at = (R, wants, n) => ({ heroes: (x, t) => { const L = []; wants.forEach((w, i) => { const id = pick(x, w, L, i); if (id) L.push(id); }); return L.length < n ? null : L.map((id, i) => ({ id, R: R.of(t, R.g(t, i), L.length, i) })); } });
const ruled = (R) => ({ heroes: many((t) => R.n(t), (t, n, i) => R.of(t, R.g(t, i), n, i)) });
export const ARMS = {
  base: {},
  raw3: { heroes: one({ open: 3 }) },                                               // (a) 로스터 그대로: 능력치도 필살기도
  cap77: { heroes: one((t) => ({ grade: USE77[t], cap: CAP77[t], open: { C: 1, B: 2, A: 3, S: 3 }[USE77[t]] })) },     // (b) 7.7 글자 그대로
  cap77n: { heroes: many((t) => SLOTS[t], (t) => ({ grade: USE77[t], cap: CAP77[t], open: { C: 1, B: 2, A: 3, S: 3 }[USE77[t]] })) },      // (c)
  s0: { heroes: one(conv((t) => MID[t] + 12, { open: 0 })) },                       // 능력만, 필살기 없음
  c12: { heroes: one(conv((t) => MID[t] + 12, { open: 1 })) },
  c25: { heroes: one(conv((t) => MID[t] + 25, { open: 1 })) },
  c25k3: { heroes: one(conv((t) => MID[t] + 25, { open: 3 })) },
  u0: { heroes: capt(conv((t) => MID[t] + 25, { open: 3 })) },
  u1: { heroes: capt(conv((t) => MID[t] + 25, { open: 3, ult: true })) },
  p20: { heroes: one(conv((t) => MID[t] + 12, { open: 1, power: -20 })) },
  k60: { heroes: one(conv((t) => MID[t] + 12, { open: 1, ki: 0.6 })) },
  u2: { heroes: capt(conv((t) => MID[t] + 25, { open: 3, ult: true })) },
  m1: { heroes: one({ over: 0, open: 1 }) },                                         // 동료의 능력 그대로, 필살기 하나
  m3: { heroes: one({ over: 0, open: 3 }) },
  n12: { heroes: many((t) => SLOTS[t], conv((t) => MID[t] + 12, { open: 1 })) },
  n25k3: { heroes: many((t) => SLOTS[t], conv((t) => MID[t] + 25, { open: 3 })) },
};
for (const k in RULES) ARMS[k] = ruled(RULES[k]);
const Z9 = v3({ ...V9, g: 5 });
Object.assign(ARMS, { z9f: at(Z9, ['FW'], 1), z9m: at(Z9, ['MF'], 1), z9d: at(Z9, ['DF'], 1), z9g: at(Z9, ['GK'], 1), p9: at(Z9, ['FW', 'MF', 'DF'], 9) });
ARMS.p9 = { heroes: (x, t) => { const L = []; for (const w of ['FW', 'MF', 'FW']) { if (L.length < 2) { const id = pick(x, w, L, L.length); if (id) L.push(id); } } return L.length < 2 ? null : L.map((id, i) => ({ id, R: Z9.of(t, 5, 2, i) })); } };      // 가장 센 둘: 공격수와 미드필더, 내가 그 자리면 공격수 둘

const Z10 = v3({ ...V9, ultUp: -12, g: 5 });      // 궁극기는 sim 이 위력 20 을 더하므로(balance_ai.js:393) 52 로 적어야 72 로 나간다
Object.assign(ARMS, { x10f: at(Z10, ['FW'], 1), x10m: at(Z10, ['MF'], 1) });

const P12 = [57, 58, 59, 60, 60, 60];      // T1 · T2: 60초 반이고 골키퍼가 약하다
export const V11 = { ...V9, powA: [P12, P12, P12, P9, P9, P9] }, ult11 = (t) => (t < 3 ? -16 : -12);
const Z11 = v3({ ...V11, ultUp: -16, g: 5 }), C11 = v3({ ...V11, g: 0 });
Object.assign(ARMS, { x11f: at(Z11, ['FW'], 1), x11m: at(Z11, ['MF'], 1), x11c: ruled(C11) });

// ── 권하는 표 (PROBE.md 3장). T1 T2 의 궁극기 없음과 T3 T4 의 둘은 아직 재지 않은 제안이다 ──
export const FINAL = { mid: MID, slots: [0, 1, 1, 2, 2, 2], of(t, g, n = 1, i = 0) {
  const lift = [9, 10.5, 12, 13.5, 15, 16.5][g], pow = P9[g] - (n > 1 && t < 5 ? 4 : 0), base = { capA: MID[t] + lift, add: 0.3 * g, floor: true, ace: true, byRole: true };
  if (n > 1) return i ? { ...base, open: 1, powA: pow - 6, ki: 0.3 } : { ...base, open: [1, 2, 3, 3, 3, 3][g], powA: pow, ki: 0.5 };
  const wake = g >= 4 && t >= 3;
  return { ...base, open: [1, 2, 3, 3, 3, 3][g], powA: pow, ...(wake ? { ult: true, ultUp: 52 - pow, kiBy: U9 } : { ki: 1 }) };
} };

// ── 편집자의 합친 규칙 E1 (plan/PROGRESS.md 에 08:00 에 적음) ──
export const E1 = { mid: MID, slots: [0, 1, 1, 2, 2, 2], of(t, g, n = 1, i = 0) {
  const pow = (t < 1 ? 55 : 59 + g) - (n > 1 && (t === 3 || t === 4) ? 4 : 0), base = { mean: MID[t] + (t < 1 ? 6 : 9 + 2 * g), shape: 0.4, floor: true, ace: true, byRole: true };
  if (n > 1) return i ? { ...base, list: 1, powA: pow - 6, ki: 0.3 } : { ...base, list: g + 1, powA: pow, ki: 0.5 };
  const wake = g >= 4 && t >= 3;
  return { ...base, list: t < 1 ? 1 : g + 1, powA: pow, ...(wake ? { ult: true, ultUp: 52 - pow, kiBy: U9 } : { ki: 1 }) };
} };
const e1 = (V, want, g) => ({ heroes: (x, t) => { const id = pick(x, want); return id ? [{ id, R: V.of(t, g, 1, 0) }] : null; } });
const e2 = (V, w, g) => ({ heroes: (x, t) => { const L = []; w.forEach((r, i) => { const id = pick(x, r, L, i); if (id) L.push(id); }); return L.length < w.length ? null : L.map((id, i) => ({ id, R: V.of(t, g, 2, i) })); } });
export const armsOf = (V, k) => ({ [k + 'c']: e1(V, null, 0), [k + 'a']: e1(V, null, 2), [k + 's']: e1(V, null, 3), [k + 'zf']: e1(V, 'FW', 5), [k + 'zm']: e1(V, 'MF', 5), [k + 'zd']: e1(V, 'DF', 5), [k + 'zg']: e1(V, 'GK', 5), [k + 'dz']: e2(V, ['FW', 'MF'], 5), [k + 'dc']: e2(V, ['FW', 'MF'], 0) });
Object.assign(ARMS, armsOf(E1, 'e'));
RULES.ec = { n: () => 1, g: () => 0, of: E1.of }; RULES.ez = { n: () => 1, g: () => 5, of: E1.of }; RULES.ezn = { n: () => 2, g: () => 5, of: E1.of };

// ── 08:06 (UTC) 고침: E1 의 SSS 공격수가 T3 84.1 %, T5 +18.0 으로 기준 ②를 넘음. 앞에 적은 차례대로 E2 = 공격수의 위력을 S 부터 62 로, E3 = E2 에 기력 0.4 ──
const cut = (pmax, ki) => ({ ...E1, of(t, g, n = 1, i = 0) { const R = E1.of(t, g, n, i); if (g < 3) return R; const p = Math.min(R.powA, pmax); return { ...R, powA: p, ...(R.ult ? { ultUp: 52 - p, kiBy: { ...U9, FW: ki } } : null) }; } });
export const E2 = cut(62, 0.5), E3 = cut(62, 0.4);
Object.assign(ARMS, { e2zf: e1(E2, 'FW', 5), e3zf: e1(E3, 'FW', 5) });
RULES.e2z = { n: () => 1, g: () => 5, of: E2.of }; RULES.e3z = { n: () => 1, g: () => 5, of: E3.of };

// ── 08:22 (UTC) E2 와 E3 이 듣지 않음(T3 83.5, 83.4 %). 공격수의 필살기 밖의 골이 C 0.44 → SSS 1.18 이라 능력치가 까닭이다. E4 = E1 에서 공격수 영웅만 등급마다 +1 (위력 59 + 등급, 기력 0.5 는 E1 그대로) ──
const slow = (R, g, role) => (role === 'FW' && R.mean ? { ...R, mean: R.mean - g } : R);
export const E4 = { ...E1, for: (id, t, g, n = 1, i = 0) => slow(E1.of(t, g, n, i), g, roleOf[id]) };
import { BY } from './arms.mjs';
const roleOf = Object.fromEntries(Object.entries(BY).flatMap(([r, L]) => L.map((id) => [id, r])));
const f1 = (want, g) => ({ heroes: (x, t) => { const id = pick(x, want); return id ? [{ id, R: E4.for(id, t, g) }] : null; } });
Object.assign(ARMS, { e4zf: f1('FW', 5), e4a: f1(null, 2), e4dz: { heroes: (x, t) => { const L = []; ['FW', 'MF'].forEach((r, i) => { const id = pick(x, r, L, i); if (id) L.push(id); }); return L.length < 2 ? null : L.map((id, i) => ({ id, R: E4.for(id, t, 5, 2, i) })); } } });

// ── 08:32 (UTC) E4 도 듣지 않음(T3 85.4 %, 영웅의 골 2.03 그대로): 능력치가 까닭이 아니었다. E1 의 능력치로 돌아간다. 남은 큰 몫은 궁극기(한 경기 0.74번, 83 % 통함)다. E5 = E1 에서 T3 과 T4 의 궁극기를 a: 44, b: 40 으로 적음, c: 궁극기 없음 ──
const e5 = (u) => ({ ...E1, of(t, g, n = 1, i = 0) { const R = E1.of(t, g, n, i); if (!R.ult || (t !== 3 && t !== 4)) return R; if (!u) { const { ult, ultUp, kiBy, ...o } = R; return { ...o, ki: 1 }; } return { ...R, ultUp: u - R.powA }; } });
export const E5a = e5(44), E5b = e5(40), E5c = e5(0);
Object.assign(ARMS, { e5azf: e1(E5a, 'FW', 5), e5bzf: e1(E5b, 'FW', 5), e5czf: e1(E5c, 'FW', 5), e5azm: e1(E5a, 'MF', 5), e5bzm: e1(E5b, 'MF', 5), e5czm: e1(E5c, 'MF', 5) });

// ── 08:42 (UTC) 보통 사람이 그 리그에서 갖는 가장 높은 등급의 혼자 선 공격수 (PLAY 22줄: T3 S, T4 SS). E1 그대로 ──
Object.assign(ARMS, { e1sf: e1(E1, 'FW', 3), e1ssf: e1(E1, 'FW', 4) });
RULES.ea = { n: () => 1, g: () => 2, of: E1.of };

// ── 08:52 (UTC) 사람 대신의 바쁨이 넘음(T1 A 3.64, SSS 3.70 > 3.5. T5 A 6.59, 0.467 > 6.5, 0.4): _2 = 어느 리그나 영웅마다 보통 필살기 2번, _3 = _2 + 모든 필살기 뒤 240틱, 내 필살기 뒤 420틱 ──
for (const k of ['ec', 'ea', 'ez', 'ezn']) for (const v of ['_2', '_3', '_4', '_5']) RULES[k + v] = RULES[k];

// ── 09:04 (UTC) 조종하는 영웅의 쉼 240, 300 은 듣지 않음. 수를 정하는 것은 기력이다. E6 = E1 에서 궁극기 없이 혼자 선 영웅의 기력을 C 1, B 0.9, A 0.8, S 부터 0.7. 둘은 0.4 / 0.3 ──
const K6 = [1, 0.9, 0.8, 0.7, 0.7, 0.7];
export const E6 = { ...E1, of(t, g, n = 1, i = 0) { const R = E1.of(t, g, n, i); return R.kiBy ? R : n > 1 ? { ...R, ki: i ? 0.3 : 0.4 } : { ...R, ki: K6[g] }; } };
for (const [k, n, g] of [['e6a', 1, 2], ['e6s', 1, 3], ['e6z', 1, 5], ['e6zn', 2, 5]]) RULES[k] = { n: () => n, g: () => g, of: E6.of };
RULES.es = { n: () => 1, g: () => 3, of: E1.of };
Object.assign(ARMS, { e6sf: e1(E6, 'FW', 3), e6a: ruled ? e1(E6, null, 2) : null });

// ── 09:11 (UTC) E7: 후반을 세 칸이 아니라 a 2.4칸(tree2), b 1.8칸(tree3) 더해 시작. 혼자 선 SS, SSS 공격수 ──
Object.assign(ARMS, { e7assf: e1(E6, 'FW', 4), e7azf: e1(E6, 'FW', 5), e7bssf: e1(E6, 'FW', 4), e7bzf: e1(E6, 'FW', 5) });
RULES.e7az = RULES.e6z; RULES.e7bz = RULES.e6z;

// ── 09:20 (UTC) 마지막 규칙 = E6 (E7 은 궁극기가 사라지고 사람 대신이 7.4 ~ 7.7번으로 바빠져 버림) ──
Object.assign(ARMS, armsOf(E6, 'f'));

// ── 09:22 (UTC) 혼자 선 SSS 수비수도 T3 에서 83.4 % (704쌍). E8 = E6 에서 수비수의 기력 1 → 0.7 ──
export const E8 = { ...E6, of(t, g, n = 1, i = 0) { const R = E6.of(t, g, n, i); return R.kiBy ? { ...R, kiBy: { ...R.kiBy, DF: 0.7 } } : R; } };
Object.assign(ARMS, { e8zd: e1(E8, 'DF', 5) });

// ── 09:40 (UTC) 마지막 규칙 = E8 (E6 + 혼자 선 SS, SSS 수비수의 기력 0.7) ──
Object.assign(ARMS, armsOf(E8, 'g'));
