// src/career/quicksim.js — 내가 뛰지 않는 경기의 결과 계산 (CAREER_SPEC 5.3). 담당 career.
//# allFunctionsCalledOnLoad

import { CB } from '../data/career/career_balance.js';
import { poisson, rand } from './rng.js';

const Q = CB.quick;

/** 한 팀이 한 판에 넣는 골의 평균 */
export function goalRate(half, ai) { return Q.g * (half / Q.halfRef) * (Q.aiMul[ai] || 1); }

/** 두 팀의 골 → [홈, 원정]. r = 난수 상태, neutral = 홈 이점 없음 */
export function quickResult(r, ovrHome, ovrAway, half, ai, neutral = false) {
  const d = (ovrHome - ovrAway + (neutral ? 0 : Q.home)) / Q.ovrDiv;
  const G = goalRate(half, ai);
  const up = Math.round(Math.exp(Q.k * d) * 1e9) / 1e9;
  const a = Math.min(Q.maxGoals, poisson(r, G * up));
  const b = Math.min(Q.maxGoals, poisson(r, G / up));
  return [a, b];
}

/** 토너먼트에서 비겼을 때 이기는 쪽 0 | 1 (CA4 의 컵이 쓴다) */
export function tieWinner(r, ovrA, ovrB) {
  return rand(r) < 1 / (1 + Math.exp(-Q.tieK * (ovrA - ovrB) / Q.ovrDiv)) ? 0 : 1;
}
