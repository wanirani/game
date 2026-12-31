// src/career/body.js — 능력치 13개 → 내 선수의 몸(def.body), 화면의 숫자, 마디, 몸 다시 정하기 (docs/GROW_SPEC.md 2 · 7 · 10.1장). 담당 가.
//# allFunctionsCalledOnLoad
// WHY evbd

import { BALANCE, statLerp } from '../data/index.js';
import { BB } from '../data/career/body_balance.js';
import { CB } from '../data/career/career_balance.js';
import { SHIP } from '../data/career/loop.js';
import { ATTRS, attrIndex, clamp, extOf, foldStats, footMul, no, simScale, spreadPoints, startAttrs, weightRange, yes } from './attrs.js';
import { attrCap, clone } from './growth.js';

const P = BALANCE.player, C = BALANCE.combat;
const bulk = (power) => ({ mass: P.massBase + P.massPerPower * power, poiseMax: statLerp(C.poise.max, power), powerScale: 1 + C.powerScalePerPoint * (power - 5) });

const base = {
  drain: 1, regen: 1, ballRun: P.speed.ballSprintScale, slow: C.bodyContest.carrierSlowTicks, accMul: 1, gold: 0, heavy: BALANCE.trap.cushion.heavyScale, passMul: 1,
  duel: 0, jump: P.jump.vel, headV: 1, headE: 1, reach: C.deliberate.ballReach, back: C.deliberate.backWin, down: C.slide.whiffRecovery, lock: C.slide.whiffLockTicks, push: 1, stag: 1,
};
/** 몸이 없을 때의 own. guard · acc · spin 은 그 선수의 접은 막대다 */
export const neutralOwn = (stats) => ({ ...base, guard: stats.tech, acc: stats.shot, spin: stats.tech });

/** src/sim/players.js 의 derived 와 같은 식: [끝 둘, 막대] */
const SPAN = {
  runSpeed: [P.speed.run, 'speed'], sprintSpeed: [P.speed.sprint, 'speed'], passMax: [BALANCE.pass.ground.speedMax, 'pass'], throughLead: [BALANCE.pass.through.lead, 'pass'],
  shotMax: [BALANCE.shot.speedMax, 'shot'], trapMax: [BALANCE.trap.speedMax, 'tech'], turnBallRun: [P.turn.ballRun, 'tech'], turnBallSprint: [P.turn.ballSprint, 'tech'],
  catchSpeed: [BALANCE.gk.catchSpeed, 'defense'], diveSpeed: [BALANCE.gk.diveSpeed, 'defense'], cleanSteal: [C.slide.cleanSteal, 'defense'],
};
const span = (key, of) => statLerp(SPAN[key][0], of(SPAN[key][1]));

/** 접은 막대로 셈한 몸 = 옛 값 (2.1): 붙여도 같은 틱이다. (WHY jbwe) */
export function foldBody(stats, ext) {
  const d = { ...bulk(stats.power), foot: { R: footMul(ext.footR), L: footMul(ext.footL), main: ext.footL > ext.footR ? 'L' : 'R', both: ext.footL === ext.footR } };
  for (const k in SPAN) d[k] = span(k, (stat) => stats[stat]);
  return { d, stats: { power: stats.power, pass: stats.pass, defense: stats.defense }, own: neutralOwn(stats) };
}
export const neutralBody = (def) => foldBody(def.stats, def.ext);

// 숫자의 표 (2.2)

const S = (a, stat) => simScale(a, stat, true), mixed = (a, stat) => S(BB.mix[stat][0] * a + BB.mix[stat][1], stat);
/** 고른 곡선 u */
const even = (from, end, a) => { const [lo, hi] = BB.curve.u; return from + (end - from) * clamp((a - lo) / (hi - lo), 0, 1) * BB.gain; };
/** 늦게 크는 곡선 k: 배수 */
function late(end, a) {
  const L = BB.curve.k;
  let i = 1;
  while (i < L.length - 1 && a > L[i][0]) i += 1;
  const [x, y] = L[i - 1], [x1, y1] = L[i];
  return 1 + (end - 1) * clamp(y + (y1 - y) * (a - x) / (x1 - x), 0, 1) * BB.gain;
}
const T = BB.top, U = (key) => (a) => even(base[key], T[key], a), M = (key) => (a) => base[key] * late(T[key], a), V = (stat) => (a) => S(a, stat);
const R = (key, top) => (a) => span(key, (stat) => (stat === 'speed' ? mixed : S)(a, stat)) * (top ? late(T[top], a) : 1);
function footOf(a) {
  const F = P.foot, full = F.from + F.span * (F.max - F.min) / F.gain;
  return a <= full ? footMul(a) : F.max + (T.foot - F.max) * (a - full) / (CB.caps.attrMax - full) * BB.gain;
}

/** 이름: [능력치, 그 값 → 새로 만든 선수의 숫자]. whiff = 누운 틱 + 묶인 틱 */
const ROW = {
  footR: ['footR', footOf], footL: ['footL', footOf], shotMax: ['shotPower', R('shotMax', 'shotMax')], passMax: ['pass', R('passMax', 'passMax')],
  guard: ['dribble', V('tech')], spin: ['touch', V('tech')], acc: ['shotAcc', V('shot')], pass: ['pass', V('pass')], defense: ['tackle', V('defense')], power: ['strength', (a) => mixed(a, 'power')],
  gold: ['shotAcc', (a) => Math.max(0, 1 + (a - T.gold[0]) / (T.gold[1] - T.gold[0])) * BB.gain], whiff: ['tackle', (a) => even(base.down + base.lock, T.down + T.lock, a)],
};
for (const [id, make, keys] of [['speed', (k) => R(k, 'speed'), 'runSpeed sprintSpeed'], ['keeper', (k) => R(k, 'keeper'), 'catchSpeed diveSpeed'], ['dribble', R, 'turnBallRun turnBallSprint'], ['dribble', M, 'ballRun'], ['dribble', U, 'slow'], ['shotAcc', M, 'accMul'], ['pass', M, 'passMul'], ['pass', R, 'throughLead'], ['heading', U, 'duel jump headV headE'],
  ['stamina', U, 'drain regen'], ['tackle', U, 'reach back down'], ['tackle', R, 'cleanSteal'], ['strength', M, 'push stag'], ['touch', R, 'trapMax'], ['touch', U, 'heavy']]) for (const k of keys.split(' ')) ROW[k] = [id, make(k)];

/** (이름, 능력치의 값 = 지금) → 숫자. (WHY arxn) */
function reader(me) {
  const gk = me.role === 'GK', at = me.body && me.body.at, o = at ? foldBody(foldStats(at, me.role, true), extOf(at)) : null;
  const old = o && { ...o.d, ...o.stats, ...o.own, footR: o.d.foot.R, footL: o.d.foot.L, whiff: o.own.down + o.own.lock };
  return (name, a) => {
    const [id, f] = ROW[name], i = attrIndex(gk && /^(defense|cleanSteal)$/.test(name) ? 'keeper' : id), x = a === undefined ? me.attr[i] : a;
    if (!old) return f(x);
    const was = old[name], b = at[i];
    if (x === b) return was;
    const lo = f(1), hi = f(CB.caps.attrMax), up = x > b, from = up ? hi : lo, end = (up === hi >= lo ? Math.max : Math.min)(from, was), n = f(b);
    return from === n ? was : was + (end - was) * (f(x) - n) / (from - n);
  };
}

export function bodyOf(me) {
  if (!SHIP.body || !BB.on || !me || !me.body) return null;
  const at = me.body.at, q = (me.sp && me.sp.slots) || {};
  if (at && !q.second && !q.third && me.attr.every((v, i) => v === at[i])) return null;
  const v = reader(me), F = (list) => Object.fromEntries(list.split(' ').map((k) => [k, v(k)])), right = me.attr[attrIndex('footR')], left = me.attr[attrIndex('footL')];
  const stats = F('power pass defense'), down = Math.round(v('down')), keeper = (k) => (me.role === 'GK' ? v(k) : span(k, () => stats.defense));
  return {
    d: {
      ...F('runSpeed sprintSpeed passMax shotMax trapMax turnBallRun turnBallSprint throughLead cleanSteal'), ...bulk(stats.power), catchSpeed: keeper('catchSpeed'), diveSpeed: keeper('diveSpeed'),
      foot: { R: v('footR'), L: v('footL'), main: left > right ? 'L' : 'R', both: left === right },
    },
    stats,
    own: {
      ...F('drain regen ballRun guard acc accMul spin heavy passMul duel jump headV headE reach back push stag'),
      slow: Math.round(v('slow')), gold: Math.min(BB.top.gold.length, Math.floor(v('gold') + 1e-9)), down, lock: Math.round(v('whiff')) - down,
    },
  };
}

// 화면의 숫자 (2.4 · 2.5)

const KMH = 3.6, MISS = 2000;      // 20 m 앞에서 빗나가는 폭 (cm)
// 두 발과 슛 강도는 한 슛에서 곱해진다: 화면도 경기의 사건에 실리는 그 빠르기를 보인다 (GROW_SPEC 2.4)
const kick = (id) => [0, 1, (v, a) => KMH * v('shotMax') * v(id, a)], km = (key, d) => [d, 1, (v, a) => KMH * v(key, a)];
const miss = (key, mul, E, near) => [0, 0, (v, a) => MISS * Math.tan(((10 - v(key, a)) * E.perStat + near) * v(mul, a))], SE = BALANCE.shot.error, PE = BALANCE.pass.error;
/** [짧은 숫자의 소수 자리, 긴 숫자의 자리 … (WHY tbcw) */
const SHOW = {
  footR: kick('footR'), footL: kick('footL'), shotPower: [0, 1, (v, a) => KMH * v('shotMax', a) * Math.max(v('footR'), v('footL'))], speed: km('sprintSpeed', 1), keeper: km('catchSpeed', 0), touch: km('trapMax', 0),
  shotAcc: miss('acc', 'accMul', SE, SE.pressure), pass: miss('pass', 'passMul', PE, PE.pressure),
  dribble: [0, 0, (v, a) => v('turnBallSprint', a) * 180 / Math.PI], heading: [1, 1, (v, a) => 10 * (1 - (1 - v('duel', a) / BALANCE.aerial.duel.noise) ** 2 / 2)],
  stamina: [1, 2, (v, a) => P.stamina.max / P.stamina.sprintDrainPerSec / v('drain', a)], tackle: [2, 2, (v, a) => Math.round(v('whiff', a)) / 60],
  strength: [0, 0, (v, a) => { const G = C.barge, s = (G.knockback + G.knockbackPerPower * (v('power', a) - 5)) * v('push', a), t = G.hitstun / 60; return 100 * (s * t - P.accel.knockbackFriction * t * t / 2); }],
};
const cut = (x, d) => Math.round(x * 10 ** d + 1e-9) / 10 ** d;

/** b = 나란히 보일 값: 반올림이 다르면 짧은 숫자, 같으면 한 자리 더. 없으면 긴 숫자. other = 값이 b 일 때의 선수 (두 발과 슛 강도는 한 슛에서 곱해지므로 함께 올리면 서로 달라진다) */
export function feelOf(me, attr, a, b, other = me) {
  const [d, more, f] = SHOW[attr], of = (m) => (attr === 'keeper' && m.role !== 'GK' ? (k, x) => ROW[k][1](x) : reader(m)), x = f(of(me), a);
  const short = b !== undefined && (a === b || cut(x, d) !== cut(f(of(other), b), d));
  return { n: cut(x, short ? d : more), unit: 'career.body.unit.' + attr, text: 'career.body.num.' + attr };
}

export function growOf(me) { return me.attr.map((a) => BB.mark.filter((m) => a >= m).length); }

// 몸 다시 정하기 (7.3)

const sum = (list) => list.reduce((a, b) => a + b, 0), most = (list) => list.indexOf(Math.max(...list));

/** give 돌려받는 점, room 칸마다 더 줄 수 있는 점, pts 처음의 배분(지금의 능력치가 되도록 먼저 채운다. 같은 몸이면 그대로다), attr = keep + pts */
export function rebuildPlan(me, { height, weight, foot }) {
  const from = (foot, h, w, t2) => startAttrs({ role: me.role, foot, h, w, t2 }), was = from(me.foot, me.h, me.w, me.rebuild === 2), start = foot === me.foot && height === me.h && weight === me.w ? was : from(foot, height, weight, true);
  const extra = me.attr.map((v, i) => Math.max(0, v - was[i] - me.apUsed[i])), all = sum(extra), back = Math.min(CB.create.points, all), share = extra.map((v) => v * back / Math.max(1, all)), take = extra.map(() => 0);
  for (let k = 0; k < back; k++) take[most(share.map((v, i) => v - take[i]))] += 1;
  // 능력치의 합 + ap 는 그대로다 … (WHY xuhk)
  const cap = attrCap(me.lv), keep = me.attr.map((v, i) => clamp(v - take[i] + start[i] - was[i], 1, Math.max(v, cap)));
  let give = sum(me.attr) - sum(keep);
  while (give < 0) { keep[most(keep)] -= 1; give += 1; }      // 상한 저장에서만
  const want = keep.map((v, i) => Math.max(0, me.attr[i] - v)), room = keep.map((v, i) => Math.max(0, Math.min(Math.max(CB.create.perAttr, want[i]), Math.max(cap, me.attr[i]) - v)));
  const pts = spreadPoints(me.role, give, (i) => Math.min(room[i], want[i])), left = () => give - sum(pts);
  want.forEach((v, i) => { pts[i] += Math.min(left(), Math.min(room[i], v) - pts[i]); });      // 포지션이 쓰지 않는 능력치도 지금 값까지
  spreadPoints(me.role, left(), (i) => room[i] - pts[i]).forEach((v, i) => { pts[i] += v; });
  return { start, keep, give, room, pts, attr: keep.map((v, i) => v + pts[i]) };
}

/** spread 가 없으면 추천대로, 남긴 점은 ap 로. code: done · height · weight · foot · points */
export function applyRebuild(state, body, spread) {
  const { height, weight, foot } = body, m = state.me, off = (v, [lo, hi]) => !Number.isInteger(v) || v < lo || v > hi;
  if (m.rebuild !== 1) return no(state, 'done');
  if (off(height, CB.create.h)) return no(state, 'height');
  if (off(weight, weightRange(height))) return no(state, 'weight');
  if (!CB.create.foot[foot]) return no(state, 'foot');
  const plan = rebuildPlan(m, body), pts = spread || plan.pts;
  if (pts.length !== ATTRS.length || pts.some((v, i) => off(v, [0, plan.room[i]])) || sum(pts) > plan.give) return no(state, 'points');
  const s = clone(state);
  Object.assign(s.me, { h: height, w: weight, foot, attr: plan.keep.map((v, i) => v + pts[i]), ap: m.ap + plan.give - sum(pts), rebuild: 2 });
  return yes(s);
}
