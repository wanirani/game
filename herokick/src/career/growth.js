// src/career/growth.js — 경험치 · 레벨 · 포인트(AP) · 자동 훈련 · 코인 쓰기 (CAREER_SPEC 4.3 – 4.7). 담당 career.
// 이 파일에서 이름이 _ 로 시작하는 함수는 주어진 state 를 고친다(안에서만 쓴다). 나머지는 새 state 를 돌려준다.

import { CB } from '../data/career/career_balance.js';
import { ATTRS, attrIndex, spreadPoints, isLocked, zeros } from './attrs.js';

export const clone = (o) => JSON.parse(JSON.stringify(o));

/** 다음 레벨까지의 경험치 */
export function need(lv) { const [a, b, c] = CB.xp.need; return Math.round(a + b * lv + c * lv * lv); }

/** 그 레벨에서 능력치 하나의 상한 */
export function attrCap(lv) { return Math.min(CB.caps.attrMax, CB.caps.attrBase + Math.ceil(Math.round(lv * CB.caps.attrPerLv * 1000) / 1000)); }

/** 지금 무대의 레벨 상한 */
export function levelCap(state) { return CB.tiers[state.club ? state.club.tier : 0].lvCap; }

/** 레벨 lv 에 닿을 때 받는 포인트 */
export function apFor(lv) { return CB.xp.ap + (lv % 5 === 0 ? CB.xp.apFive : 0); }

/** 경험치를 넣는다 → { gain, from, to, levels: [{ lv, ap }], banked, capped } */
export function _addXp(state, amount) {
  const m = state.me;
  const cap = levelCap(state);
  const from = { lv: m.lv, xp: m.xp };
  const levels = [];
  let left = Math.round(amount);
  while (left > 0 && m.lv < cap) {
    const room = need(m.lv) - m.xp;
    if (left < room) { m.xp += left; left = 0; break; }
    left -= room;
    m.lv += 1;
    m.xp = 0;
    const ap = apFor(m.lv);
    m.ap += ap;
    levels.push({ lv: m.lv, ap });
  }
  let banked = 0;
  if (left > 0 && cap < CB.xp.maxLv) {
    const room = Math.max(0, Math.round(need(m.lv) * CB.caps.bank) - m.bank);
    banked = Math.min(room, left);
    m.bank += banked;
  }
  if (levels.length && state.opts.autoAp) _spend(state, recommendAp(state));
  return { gain: Math.round(amount), from, to: { lv: m.lv, xp: m.xp }, levels, banked, capped: m.lv >= cap };
}

/** 쌓아 둔 경험치를 푼다 (윗단계로 간 날) */
export function _releaseBank(state) {
  const b = state.me.bank;
  state.me.bank = 0;
  return b > 0 ? _addXp(state, b) : null;
}

// ── 포인트 (AP) ───────────────────────────────────────────────────────────────

/** 추천 배분 13칸 (포지션 가중치대로, 상한까지) */
export function recommendAp(state) {
  const cap = attrCap(state.me.lv);
  return spreadPoints(state.me.role, state.me.ap, (i) => Math.max(0, cap - state.me.attr[i]));
}

/** 이대로 쓸 수 있는가 */
export function canSpend(state, pts) {
  const cap = attrCap(state.me.lv);
  let sum = 0;
  for (let i = 0; i < ATTRS.length; i++) {
    const v = pts[i] | 0;
    if (v < 0 || (v > 0 && (state.me.attr[i] + v > cap || isLocked(i)))) return false;
    sum += v;
  }
  return sum > 0 && sum <= state.me.ap;
}

function _spend(state, pts) {
  const m = state.me;
  for (let i = 0; i < ATTRS.length; i++) {
    const v = pts[i] | 0;
    m.attr[i] += v;
    m.apUsed[i] += v;
    m.ap -= v;
  }
}

/** 포인트를 쓴다. pts = 13칸 → { ok, state } */
export function spendAp(state, pts) {
  if (!canSpend(state, pts)) return { ok: false, state };
  const s = clone(state);
  _spend(s, pts);
  return { ok: true, state: s };
}

/** 포인트 초기화의 값 (시즌 끝 한 번은 0) */
export function resetCost(state) { return state.me.freeReset ? 0 : state.me.lv * CB.shop.resetPerLv; }

/** AP 로 올린 것만 돌려받는다 (만들 때의 배분과 훈련으로 오른 것은 그대로) */
export function resetAp(state) {
  const cost = resetCost(state);
  const used = state.me.apUsed.reduce((a, b) => a + b, 0);
  if (!used) return { ok: false, code: 'empty', state };
  if (state.wallet.coin < cost) return { ok: false, code: 'poor', state };
  const s = clone(state);
  s.wallet.coin -= cost;
  s.me.freeReset = false;
  s.me.ap += used;
  for (let i = 0; i < ATTRS.length; i++) s.me.attr[i] -= s.me.apUsed[i];
  s.me.apUsed = zeros();
  return { ok: true, state: s, back: used, cost };
}

// ── 자동 훈련 (4.4, CA1: B 등급) ──────────────────────────────────────────────

export const drills = () => CB.train.drills;
const drillOf = (id) => CB.train.drills.find((d) => d.id === id) || CB.train.drills[0];

/** 능력치 v 를 1 올리는 데 드는 게이지 */
export function gaugeNeed(v) {
  for (const [lt, n] of CB.train.need) if (v < lt) return n;
  return CB.train.need[CB.train.need.length - 1][1];
}

function _fill(state, id, amount) {
  const m = state.me;
  const i = attrIndex(id);
  const cap = attrCap(m.lv);
  m.gauge[i] += amount;
  let up = 0;
  while (m.gauge[i] >= gaugeNeed(m.attr[i]) && m.attr[i] < cap) { m.gauge[i] -= gaugeNeed(m.attr[i]); m.attr[i] += 1; up += 1; }
  m.gauge[i] = Math.min(m.gauge[i], gaugeNeed(m.attr[i]));   // 상한이면 가득 찬 채로 둔다. 상한이 오르면 바로 오른다
  return { attr: id, add: amount, gauge: m.gauge[i], up, now: m.attr[i] };
}

/** 자동 훈련 n 번 → [{ attr, add, gauge, up, now }] (능력치마다 합쳐서) */
export function _autoTrain(state, n = 1) {
  const d = drillOf(state.train.last);
  const g = CB.train.grade.B;
  const out = [];
  for (let k = 0; k < n; k++) {
    for (const [id, amount] of [[d.main, g], [d.sub, Math.round(g * CB.train.sub)]]) {
      const x = _fill(state, id, amount);
      const had = out.find((o) => o.attr === id);
      if (had) { had.add += x.add; had.up += x.up; had.gauge = x.gauge; had.now = x.now; } else out.push(x);
    }
  }
  return out;
}

/** 훈련 기회를 준다. CA1 은 바로 자동 훈련이 된다(기회가 쌓이지 않는다). 직접 하는 훈련이 있는 CA2 는 auto = false 로 부른다 */
export function _grant(state, n, auto = true) {
  if (auto) return _autoTrain(state, n);
  const T = state.train;
  const all = T.chances + n;
  T.chances = Math.min(CB.train.stack, all);
  return all > CB.train.stack ? _autoTrain(state, all - CB.train.stack) : [];
}

/** 자동 훈련 종목을 바꾼다 */
export function setDrill(state, id) {
  const s = clone(state);
  s.train.last = drillOf(id).id;
  return s;
}

export function trainPrice(state) { return Math.round(CB.train.paid * CB.tiers[state.club ? state.club.tier : 0].W); }

/** 특별 훈련: 코인으로 기회 한 번 더. 경기 사이에 한 번 → { ok, code: 'poor'|'done', state, train } */
export function buyTraining(state) {
  const cost = trainPrice(state);
  if (state.train.paid) return { ok: false, code: 'done', state };
  if (state.wallet.coin < cost) return { ok: false, code: 'poor', state };
  const s = clone(state);
  s.wallet.coin -= cost;
  s.train.paid = true;
  return { ok: true, state: s, cost, train: _autoTrain(s, 1) };
}

/** 가진 장신구들 (없음은 언제나 가지고 있다) */
export const ownAcc = (me) => (Array.isArray(me.ownAcc) ? me.ownAcc : [0]);

/** 이 축구화 색과 장신구로 바꾸는 값: 처음 사는 것만 코인이 든다 */
export const gearCost = (me, { boots = me.look.boots, acc = me.look.acc }) => (me.ownBoots.includes(boots) ? 0 : CB.shop.boots) + (ownAcc(me).includes(acc) ? 0 : CB.shop.acc[acc]);

/** 축구화 색과 장신구: 처음 사는 것은 코인, 가진 것은 그냥 바꾼다 → { ok, code: 'poor'|'bad', state, cost } */
export function buyGear(state, look) {
  const { boots = state.me.look.boots, acc = state.me.look.acc } = look;
  const L = CB.create.look;
  if (!Number.isInteger(boots) || boots < 0 || boots >= L.boots || !Number.isInteger(acc) || acc < 0 || acc >= L.acc) return { ok: false, code: 'bad', state };
  const cost = gearCost(state.me, { boots, acc });
  if (state.wallet.coin < cost) return { ok: false, code: 'poor', state };
  const s = clone(state);
  s.wallet.coin -= cost;
  s.me.look.boots = boots;
  s.me.look.acc = acc;
  if (!s.me.ownBoots.includes(boots)) s.me.ownBoots.push(boots);
  s.me.ownAcc = [...new Set([...ownAcc(s.me), acc])];
  return { ok: true, state: s, cost };
}
