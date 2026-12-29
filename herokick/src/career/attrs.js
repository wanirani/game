// src/career/attrs.js — 능력치 13개: 만들 때의 보정, 배분, 종합 능력(OVR), sim 값으로 접기, 팀 막대 (CAREER_SPEC 2.3 · 3.4–3.8 · 4.1 · 4.2). 담당 career.
//# allFunctionsCalledOnLoad
// WHY bakc

import { CB, ATTRS, ROLES } from '../data/career/career_balance.js';
import { SHIP } from '../data/career/loop.js';
import { BALANCE } from '../data/balance.js';

export { ATTRS, ROLES };

const C = CB.create;
const IDX = Object.freeze(Object.fromEntries(ATTRS.map((id, i) => [id, i])));

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** 저장을 다루는 파일들이 함께 쓰는 것: 평범한 객체인가 · 한 일의 대답 (안 됨 · 됨) */
export const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
export const no = (state, code) => ({ ok: false, code, state });
export const yes = (state, more = {}) => ({ ok: true, code: null, state, ...more });
export const attrIndex = (id) => (typeof id === 'number' ? id : IDX[id] ?? -1);
export const zeros = () => ATTRS.map(() => 0);

// ── 몸 (3.6) ──

export function weightBase(h) { return (h - C.wBase.minus) * C.wBase.mul; }

/** 그 키에서 고를 수 있는 몸무게 [최소, 최대] (정수 kg) */
export function weightRange(h) {
  const b = weightBase(h);
  return [Math.ceil(b + C.w[0]), Math.floor(b + C.w[1])];
}

const over = (h, w) => Math.round(w - weightBase(h));
const heightRow = (h, T = C.height) => T.find((r) => h <= r.to) || T[T.length - 1];
const weightRow = (h, w, T = C.weight) => T.find((r) => over(h, w) <= r.to) || T[T.length - 1];
/** 1.5배 체격표로 세는 몸인가 (GROW_SPEC 2.6). (WHY caqh) */
const newBody = ({ t2, rebuild }) => SHIP.body && (t2 === undefined ? rebuild === 2 : t2 === true);

/** 체격 이름의 열쇠: thin · slim · normal · solid · big (글자는 text_career.js 의 body.*) */
export function bodyId(h, w) { return weightRow(h, w).id; }

/** 그림의 몸 너비 0.86 … 1.22 */
export function buildOf(h, w) {
  const B = C.build;
  return Math.round(clamp(1 + (w - weightBase(h)) * B.perKg, B.min, B.max) * 1000) / 1000;
}

// ── 시작 능력치 (3.4 · 3.5 · 3.7) ──

/** 능력치마다 보정이 어디서 왔는지: [{ base, role … (WHY tcwe) */
export function attrSources(body) {
  const { role, foot, h, w } = body, two = newBody(body);
  const R = C.role[role];
  const hr = heightRow(h, two ? C.height2 : C.height)[role === 'GK' ? 'g' : 'f'];
  const wr = weightRow(h, w, two ? C.weight2 : C.weight).m;
  const ft = C.foot[foot] || C.foot.R;
  return ATTRS.map((id) => {
    if (id === 'footR' || id === 'footL') return { base: 0, role: 0, height: 0, weight: 0, foot: ft[id === 'footR' ? 0 : 1] };
    const base = id === 'keeper' && role !== 'GK' ? C.keeperOther : C.base;
    return { base, role: R[id] || 0, height: id === 'keeper' && role !== 'GK' ? 0 : hr[id] || 0, weight: wr[id] || 0, foot: 0 };
  });
}

/** 포인트를 나누기 전의 시작 능력치 13칸 */
export function startAttrs(body) {
  return attrSources(body).map((s) => Math.max(1, s.base + s.role + s.height + s.weight + s.foot));
}

/** 아직 포인트를 줄 수 없는 칸인가 (경기에 조금만 들어가는 능력치, CB.locked) */
export const isLocked = (i) => CB.locked.includes(ATTRS[i]);

/** 화면에 놓는 차례: 지금 경기에 다 들어가는 … (WHY xeas) */
export const attrOrder = () => ATTRS.map((_, i) => i).sort((a, b) => CB.soon.includes(ATTRS[a]) - CB.soon.includes(ATTRS[b]) || a - b);

/** 포인트를 줄 수 있는 한도 (한 능력치 +15, 만들 때 60 까지) */
export function roomFor(start, i) { return isLocked(i) ? 0 : Math.max(0, Math.min(C.perAttr, C.cap - start[i])); }

/** 배분이 규칙에 맞는가 → { ok, left, over: [넘친 칸] } */
export function checkPoints(draft) {
  const start = startAttrs(draft);
  const pts = draft.pts || zeros();
  let used = 0;
  const bad = [];
  for (let i = 0; i < ATTRS.length; i++) {
    const v = pts[i] | 0;
    used += v;
    if (v < 0 || v > roomFor(start, i)) bad.push(i);
  }
  return { ok: bad.length === 0 && used <= C.points, left: C.points - used, over: bad };
}

/** 배분을 마친 능력치 13칸 */
export function draftAttrs(draft) {
  const start = startAttrs(draft);
  return start.map((v, i) => v + ((draft.pts || [])[i] | 0));
}

/** 무게(OVR 가중치)대로 points 를 나눈다. (WHY rxmg) */
export function spreadPoints(role, points, room) {
  const W = CB.ovr[role];
  const out = zeros();
  const ids = ATTRS.map((id, i) => i).filter((i) => W[ATTRS[i]] > 0 && !isLocked(i));      // 아직 다 반영되지 않는 능력치에는 권하지 않는다
  let left = points;
  while (left > 0) {
    let best = -1;
    let score = 0;
    for (const i of ids) {
      if (out[i] >= room(i)) continue;
      const s = W[ATTRS[i]] / (out[i] + 1);     // 몫 나누기: 무게가 큰 칸이 먼저, 받을수록 뒤로
      if (s > score + 1e-12) { score = s; best = i; }
    }
    if (best < 0) break;
    out[best] += 1;
    left -= 1;
  }
  return out;
}

/** 추천 배분 (3.7, 만들 때) */
export function recommendPoints(draft) {
  const start = startAttrs(draft);
  return spreadPoints(draft.role, C.points, (i) => roomFor(start, i));
}

/** 정해 둔 배분을 이 몸에 맞춘다 … (WHY nrbv) */
export function fitPoints(draft, pts) {
  const start = startAttrs(draft), out = pts.slice();
  let left = 0;
  for (let i = 0; i < out.length; i++) { const over = out[i] - roomFor(start, i); if (over > 0) { out[i] -= over; left += over; } }
  for (let k = 0; left > 0 && k < 60 * out.length; k++) { const i = k % out.length; if (pts[i] && out[i] < roomFor(start, i)) { out[i] += 1; left -= 1; } }
  return out;
}
/** 프리셋 → 배분 13칸 */
export function pointsFrom(map) {
  const out = zeros();
  for (const id of ATTRS) if (map[id]) out[IDX[id]] = map[id];
  return out;
}

// ── OVR (3.5) ──

/** 종합 능력 1 … 99 (소수). 화면에는 반올림해서 */
export function ovrOf(attr, role) {
  const W = CB.ovr[role];
  let s = 0;
  for (const id of ATTRS) if (W[id]) s += W[id] * attr[IDX[id]];
  return s;
}

// ── sim 과 잇기 (4.1 · 4.2 의 A) ──

/** 능력치 1 … 99 → sim 의 1 … 10 (소수). (WHY vgjf) */
export function simScale(a, stat = '', me = false) {
  const S = CB.scale;
  const [base, mul] = S.by[stat] || [S.softBase, S.softMul];
  return S.soft ? clamp(base + mul * a + (me ? meBonus(a, stat) : 0), 1, 10) : clamp((a + 1) / 10, 1, 10);
}

/** 내 선수의 덤: from 에서 0, full 에서 가장 크고, top 에서 다시 0 (CB.meScale) */
function meBonus(a, stat) {
  const M = CB.meScale;
  return (M.by[stat] || 0) * (a < M.full ? clamp((a - M.from) / (M.full - M.from), 0, 1) : clamp((M.top - a) / (M.top - M.full), 0, 1));
}

const fold = (attr, row, stat, me) => {
  let s = 0;
  for (const id of ATTRS) if (row[id]) s += row[id] * attr[IDX[id]];
  return Math.round(simScale(s, stat, me) * 100) / 100;
};

/** 능력치 13개 → 지금 sim 이 읽는 6개 (def.stats). me = 내 선수 */
export function foldStats(attr, role, me = false) {
  const F = CB.fold;
  const f = (k, row = F[k]) => fold(attr, row, k, me);
  return { speed: f('speed'), power: f('power'), shot: f('shot'), pass: f('pass'), defense: f('defense', role === 'GK' ? F.keeper : F.defense), tech: f('tech') };
}

/** 능력치 13개 → def.ext (CA2 의 sim 이 읽는다) */
export function extOf(attr) {
  const out = {};
  for (const id of ATTRS) out[id] = attr[IDX[id]];
  return out;
}

/** 찬 발의 배수 (S-4). 60 = 1.00. sim 과 같은 표를 읽는다 */
export function footMul(a) {
  const F = BALANCE.player.foot;
  return clamp(F.min + F.gain * (a - F.from) / F.span, F.min, F.max);
}

// ── 팀 비교 막대 (2.3) ──

const back = (s) => clamp(s * 10 - 1, 0, 99);   // sim 의 1 … 10 → 0 … 99. 영웅과 같은 자에 놓으려고 접힌 값으로 잰다

/** 선수 한 명의 막대 넷 0 … 99. 팀 막대(teamBars)와 같은 자로 잰다. 골키퍼의 수비는 선방이다 */
export function playerBars(d) {
  const s = d.stats;
  const raw = { attack: (s.shot + s.tech) / 2, defense: d.role === 'GK' ? s.defense : (s.defense + s.power) / 2, speed: s.speed, tech: (s.pass + s.tech) / 2 };
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Math.round(back(v))]));
}

/** 선수 정의 다섯(GK · DF · MF · FW · FW) … (WHY btdv) */
export function teamBars(defs, spPower) {
  const field = defs.slice(1);
  const avg = (f) => field.reduce((s, d) => s + back(f(d.stats)), 0) / Math.max(1, field.length);
  const powers = spPower ? defs.flatMap((d) => spPower(d) || []) : [];
  const spAvg = powers.length ? powers.reduce((a, b) => a + b, 0) / powers.length : 0;
  const body = avg((s) => (s.defense + s.power) / 2);
  const out = {
    attack: avg((s) => (s.shot + s.tech) / 2),
    defense: body * 0.7 + back(defs[0].stats.defense) * 0.3,
    speed: avg((s) => s.speed),
    tech: avg((s) => (s.pass + s.tech) / 2),
    special: Math.min(1, powers.length / 12) * spAvg,
  };
  for (const k of Object.keys(out)) out[k] = Math.round(clamp(out[k], 0, 99));
  return out;
}
