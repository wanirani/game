// src/career/growth.js — 경험치 · 레벨 · 포인트(AP) · 자동 훈련 · 코인 쓰기 (CAREER_SPEC 4.3 – 4.7). 담당 career.
//# allFunctionsCalledOnLoad
// WHY rqzf

import { CB } from '../data/career/career_balance.js';
import { SHIP } from '../data/career/loop.js';
import { ATTRS, attrIndex, spreadPoints, isLocked, zeros } from './attrs.js';
import { feelOf } from './body.js';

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

// ── 포인트 (AP) ──

/** 추천 배분 13칸 (포지션 가중치대로, 상한까지) */
export function recommendAp(state) {
  const cap = attrCap(state.me.lv);
  return spreadPoints(state.me.role, state.me.ap, (i) => (isLocked(i) ? 0 : Math.max(0, cap - state.me.attr[i])));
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
  if (SHIP.body) _askFeel(state, pts);
  for (let i = 0; i < ATTRS.length; i++) {
    const v = pts[i] | 0;
    m.attr[i] += v;
    m.apUsed[i] += v;
    m.ap -= v;
  }
}

// 꼬리표를 기다리는 능력치 (GROW_SPEC 2.4) … (WHY jnkv)
const FEEL = /^body\.([A-Za-z]+)_(\d{1,2})(?:_([2-5]))?$/;      // 끝의 수 = 기다리는 몇째 경기 (첫 경기는 없음, 다섯까지)
/** 손으로 넣은 능력치마다 하나, 자동 … (WHY wuau) */
function _askFeel(state, pts) {
  const g = state.gear;
  if (!g) return;
  let list = ATTRS.map((id, i) => ({ id, up: pts[i] | 0, was: state.me.attr[i] })).filter((x) => x.up > 0);
  if (state.opts.autoAp) list = list.sort((a, b) => b.up - a.up).slice(0, 1);
  for (const x of list) {
    const old = g.fresh.map((k) => FEEL.exec(k)).find((y) => y && y[1] === x.id);
    if (old) g.fresh = g.fresh.filter((k) => k !== old[0]);
    g.fresh.push(`body.${x.id}_${old ? old[2] : x.was}`);
  }
}
/** 기다리는 꼬리표 모두 → [{ id 능력치 … (WHY yuue) */
export function feelList(state) {
  const m = state.me, list = (state.gear ? state.gear.fresh : []).map((k) => FEEL.exec(k)).filter((x) => x && m.attr[attrIndex(x[1])] > x[2]);      // 되돌린 점은 칭찬하지 않는다
  return list.map(([, id, was]) => ({ id, was: feelOf(m, id, Number(was)).n, now: feelOf(m, id, m.attr[attrIndex(id)]).n }));
}
/** 경기 뒤: 뜬 것(felt = 능력치 id 들)을 지우고, 남은 것은 한 경기를 센다 (제자리에서) */
export function _feelTurn(state, felt) {
  const g = state.gear;
  g.fresh = g.fresh.map((k) => { const x = FEEL.exec(k); return !x ? k : x[3] === '5' || felt.includes(x[1]) ? '' : `body.${x[1]}_${x[2]}_${Number(x[3] || 1) + 1}`; }).filter(Boolean);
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

/** AP 로 올린 것만 돌려받는다 … (WHY uhxu) */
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

// ── 자동 훈련 (4.4, CA1: B 등급) ──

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

/** 훈련 기회를 준다. (WHY fxkm) */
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

// ── 훈련장 (GROW_SPEC 4.3) ──

/** 그 종목이 올리는 능력치 [큰 쪽, 작은 쪽]. (WHY geqs) */
export function handUp(state, id) {
  const D = CB.hand.drills[id], m = state.me;
  if (!D) return null;
  const weak = m.attr[attrIndex('footL')] <= m.attr[attrIndex('footR')] ? 'footL' : 'footR';
  return (m.role === 'GK' && D.gk ? D.gk : D.up).map((k) => (k === 'weak' ? weak : k));
}
/** 점수의 메달 0 없음 · 1 동 · 2 은 · 3 금 */
export const handMedal = (id, score) => (CB.hand.drills[id] ? CB.hand.drills[id].medal.filter((v) => score >= v).length : 0);
/** 훈련장의 한 판이 끝났다 → { state, medal … (WHY rmxf) */
export function handTrain(state, id, score) {
  const H = CB.hand, pts = Math.max(0, Math.min(H.max, Math.floor(score) || 0)), medal = handMedal(id, pts), none = { state, medal, best: false, gain: 0, coin: 0, train: [] };
  if (!H.drills[id]) return none;
  const s = clone(state), T = s.train, had = Math.max(0, T.best[id] | 0);
  T.rec = T.rec || {};
  const best = pts > (T.rec[id] || 0), gain = medal ? Math.max(0, Math.min(H.cap, H.gain[medal - 1]) - (T.hand || 0)) : 0, coin = Math.max(0, medal - had) * H.coin;
  if (best) T.rec[id] = pts;
  if (medal > had) T.best[id] = medal;
  s.wallet.coin += coin;
  T.hand = (T.hand || 0) + gain;
  const [main, sub] = handUp(s, id);
  return { state: s, medal, best, gain, coin, train: gain ? [_fill(s, main, gain), _fill(s, sub, Math.round(gain * H.sub))] : [] };
}

export function trainPrice(state) { return Math.round(CB.train.paid * CB.tiers[state.club ? state.club.tier : 0].W); }

/** 특별 훈련: 코인으로 기회 한 번 더. (WHY ezkh) */
export function buyTraining(state) {
  const cost = trainPrice(state);
  if (state.train.paid) return { ok: false, code: 'done', state };
  if (state.wallet.coin < cost) return { ok: false, code: 'poor', state };
  const s = clone(state);
  s.wallet.coin -= cost;
  s.train.paid = true;
  return { ok: true, state: s, cost, train: _autoTrain(s, 1) };
}

/** 축구화 색: 처음 사는 색은 코인 … (WHY edja) */
export function buyBoots(state, color) {
  const has = state.me.ownBoots.includes(color);
  if (!Number.isInteger(color) || color < 0 || (color >= CB.create.look.boots && !has)) return { ok: false, code: 'bad', state };
  const cost = has ? 0 : CB.shop.boots;
  if (state.wallet.coin < cost) return { ok: false, code: 'poor', state };
  const s = clone(state);
  s.wallet.coin -= cost;
  s.me.look.boots = color;
  if (!has) s.me.ownBoots.push(color);
  return { ok: true, state: s, cost };
}
