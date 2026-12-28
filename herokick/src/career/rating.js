// src/career/rating.js — 포지션별 평점과 기여 (CAREER_SPEC 6.2). 담당 career.
//# allFunctionsCalledOnLoad
// 횟수 묶음 c = { g, a, p, st, kd, sv, cl, dodge, sh, conc, line, lone } 는 모두 60초 반으로 바꾼 값이다. 끝의 둘(골라인에서 걷어냄 · 1대1을 막음)은 내 선수만 센다.

import { CB } from '../data/career/career_balance.js';
import { clamp } from './attrs.js';

const A = CB.rate;
/** 단계마다의 보정 [평점 바탕에 더하기, 기여에 곱하기]. 낮은 단계의 경기는 골이 적고 포지션마다 기록이 다르다 (career_balance.js 의 rate.tune) */
const tuneOf = (role, tier) => (A.tune[tier] && A.tune[tier][role]) || [0, 1];

/** sim 의 rec + 팀 실점 → 60초 반으로 바꾼 횟수. half = 반 길이(초). mis = 내 선수의 셈(counter.js) | null. 없는 칸은 0 으로 센다 */
export function countsOf(rec, conc, half, mis = null) {
  const k = CB.quick.halfRef / half;
  const v = (x) => (Number.isFinite(x) ? x : 0) * k;
  return {
    g: v(rec.goals), a: v(rec.assists), p: v(rec.passes), st: v(rec.steals), kd: v(rec.knockdowns), sv: v(rec.saves),
    cl: v(rec.clashWins), dodge: v(rec.perfectDodges), sh: v(rec.shots), conc: conc * k,
    line: mis ? v(mis.line) : 0, lone: mis ? v(mis['sv.lone']) : 0,
  };
}

/** 평점 4.0 … 10.0. res 'W' | 'D' | 'L'. tier 를 주면 그 단계의 보정을 넣는다 */
export function ratingOf(role, c, res, tier = -1) {
  const k = A[role];
  const v = k.base + tuneOf(role, tier)[0] + k.g * c.g + k.a * c.a + k.st * c.st + k.kd * c.kd + k.sv * c.sv + k.p * c.p + k.miss * Math.max(0, c.sh - c.g) + k.conc * c.conc
    + A.clash * c.cl + A.dodge * c.dodge + A.line * (c.line || 0) + A.lone * (c.lone || 0) + (res === 'W' ? A.win : res === 'L' ? A.loss : 0);
  return Math.round(clamp(v, A.min, A.max) * 100) / 100;
}

/** 기여 0 … 20. tier 를 주면 그 단계의 보정을 넣는다 */
export function contribOf(role, c, tier = -1) {
  const k = A.contrib[role];
  const v = (k.ga || 0) * ((c.g || 0) + (c.a || 0)) + (k.p || 0) * (c.p || 0) + (k.st || 0) * (c.st || 0) + (k.kd || 0) * (c.kd || 0)
    + (k.sv || 0) * (c.sv || 0) + (k.cl || 0) * (c.cl || 0) + (k.conc || 0) * Math.max(0, A.concFrom - (c.conc || 0));
  return Math.round(clamp(v * tuneOf(role, tier)[1], 0, A.contribMax) * 100) / 100;
}
