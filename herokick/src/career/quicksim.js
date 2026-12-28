// src/career/quicksim.js — 내가 뛰지 않는 경기의 결과 계산 (CAREER_SPEC 5.3). 담당 career.
//# allFunctionsCalledOnLoad

import { CB } from '../data/career/career_balance.js';
import { poisson, rand } from './rng.js';

const Q = CB.quick;

/** 한 팀이 한 판에 넣는 골의 평균. line = 상대 AI 의 이름, 또는 단계의 줄 { ai, goals }: goals 가 있으면 그것이 곧 평균이다 (TOP_SPEC 6.6). 줄에 goals 가 없으면 이름만 준 것과 같다 */
export function goalRate(half, line) {
  if (line && line.goals) return line.goals;
  return Q.g * (half / Q.halfRef) * (Q.aiMul[line && line.ai ? line.ai : line] || 1);
}

/** 두 팀의 골 → [홈, 원정]. r = 난수 상태, line = goalRate 의 것, neutral = 홈 이점 없음 */
export function quickResult(r, ovrHome, ovrAway, half, line, neutral = false) {
  const d = (ovrHome - ovrAway + (neutral ? 0 : Q.home)) / Q.ovrDiv;
  const G = goalRate(half, line);
  const up = Math.round(Math.exp(Q.k * d) * 1e9) / 1e9;
  const a = Math.min(Q.maxGoals, poisson(r, G * up));
  const b = Math.min(Q.maxGoals, poisson(r, G / up));
  return [a, b];
}

/** 토너먼트에서 비겼을 때 이기는 쪽 0 | 1 (골이야컵의 다른 경기: cup.js) */
export function tieWinner(r, ovrA, ovrB) {
  return rand(r) < 1 / (1 + Math.exp(-Q.tieK * (ovrA - ovrB) / Q.ovrDiv)) ? 0 : 1;
}
