// src/career/rating.js — 포지션별 평점과 기여 (CAREER_SPEC 6.2). 담당 career.
// 횟수 묶음 c = { g, a, p, st, kd, sv, cl, dodge, sh, conc } 는 모두 60초 반으로 바꾼 값이다.

import { CB } from '../data/career/career_balance.js';
import { clamp } from './attrs.js';

const A = CB.rate;

/** sim 의 rec + 팀 실점 → 60초 반으로 바꾼 횟수. half = 반 길이(초). 없는 칸은 0 으로 센다 */
export function countsOf(rec, conc, half) {
  const k = CB.quick.halfRef / half;
  const v = (x) => (Number.isFinite(x) ? x : 0) * k;
  return {
    g: v(rec.goals), a: v(rec.assists), p: v(rec.passes), st: v(rec.steals), kd: v(rec.knockdowns), sv: v(rec.saves),
    cl: v(rec.clashWins), dodge: v(rec.perfectDodges), sh: v(rec.shots), conc: conc * k,
  };
}

/** 평점 4.0 … 10.0. res 'W' | 'D' | 'L' */
export function ratingOf(role, c, res) {
  const k = A[role];
  const v = k.base + k.g * c.g + k.a * c.a + k.st * c.st + k.kd * c.kd + k.sv * c.sv + k.p * c.p + k.miss * Math.max(0, c.sh - c.g) + k.conc * c.conc
    + A.clash * c.cl + A.dodge * c.dodge + (res === 'W' ? A.win : res === 'L' ? A.loss : 0);
  return Math.round(clamp(v, A.min, A.max) * 100) / 100;
}

/** 기여 0 … 20 */
export function contribOf(role, c) {
  const k = A.contrib[role];
  const v = (k.ga || 0) * ((c.g || 0) + (c.a || 0)) + (k.p || 0) * (c.p || 0) + (k.st || 0) * (c.st || 0) + (k.kd || 0) * (c.kd || 0)
    + (k.sv || 0) * (c.sv || 0) + (k.cl || 0) * (c.cl || 0) + (k.conc || 0) * Math.max(0, A.concFrom - (c.conc || 0));
  return Math.round(clamp(v, 0, A.contribMax) * 100) / 100;
}
