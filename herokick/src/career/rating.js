// src/career/rating.js — 포지션별 평점과 기여 (CAREER_SPEC 6.2). 담당 career.
//# allFunctionsCalledOnLoad
// WHY cves

import { CB } from '../data/career/career_balance.js';
import { clamp } from './attrs.js';

const A = CB.rate;
/** 공격의 시작: 내 골키퍼의 손에서 시작한 공격이 … (WHY bzua) */
const START = 0.2;
/** 단계마다의 보정 [평점 바탕에 더하기 … (WHY mqbd) */
const tuneOf = (role, tier) => (A.tune[tier] && A.tune[tier][role]) || [0, 1];

/** sim 의 rec + 팀 실점 → 60초 반으로 바꾼 횟수. (WHY qbrc) */
export function countsOf(rec, conc, half, mis = null) {
  const k = CB.quick.halfRef / half;
  const v = (x) => (Number.isFinite(x) ? x : 0) * k;
  return {
    g: v(rec.goals), a: v(rec.assists), p: v(rec.passes), st: v(rec.steals), kd: v(rec.knockdowns), sv: v(rec.saves),
    cl: v(rec.clashWins), dodge: v(rec.perfectDodges), sh: v(rec.shots), conc: conc * k,
    line: mis ? v(mis.line) : 0, lone: mis ? v(mis['sv.lone']) : 0, start: mis ? v(mis['sv.start']) : 0,
  };
}

/** 평점 4.0 … 10.0. res 'W' | 'D' | 'L'. tier 를 주면 그 단계의 보정을 넣는다 */
export function ratingOf(role, c, res, tier = -1) {
  const k = A[role];
  const v = k.base + tuneOf(role, tier)[0] + k.g * c.g + k.a * c.a + k.st * c.st + k.kd * c.kd + k.sv * c.sv + k.p * c.p + k.miss * Math.max(0, c.sh - c.g) + k.conc * c.conc
    + A.clash * c.cl + A.dodge * c.dodge + A.line * (c.line || 0) + A.lone * (c.lone || 0) + START * (c.start || 0) + (res === 'W' ? A.win : res === 'L' ? A.loss : 0);
  return Math.round(clamp(v, A.min, A.max) * 100) / 100;
}

/** 기여 0 … 20. tier 를 주면 그 단계의 보정을 넣는다 */
export function contribOf(role, c, tier = -1) {
  const k = A.contrib[role];
  const v = (k.ga || 0) * ((c.g || 0) + (c.a || 0)) + (k.p || 0) * (c.p || 0) + (k.st || 0) * (c.st || 0) + (k.kd || 0) * (c.kd || 0)
    + (k.sv || 0) * (c.sv || 0) + (k.cl || 0) * (c.cl || 0) + (k.conc || 0) * Math.max(0, A.concFrom - (c.conc || 0));
  return Math.round(clamp(v * tuneOf(role, tier)[1], 0, A.contribMax) * 100) / 100;
}
