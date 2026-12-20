// src/data/fieldmap.js — 44 × 28 m 기준으로 쓴 좌표를 지금 경기장 크기로 옮기는 식 (FOOTBALL2_SPEC 1.3절 · 9.2절 0단계).
//
// 세 종류의 규칙 (L = BALANCE.field.halfLength, W = BALANCE.field.halfWidth, 기준 BASE = { L: 22, W: 14 }):
//   선 기준   골라인까지의 거리를 지킨다            fromLine(d) = L − d            lineX(x) = sign(x)·(L − (22 − |x|))
//   중원 비례 |x| ≤ 14 는 x·kMid, kMid = (L − 8)/14  midX(x)  (14 넘으면 lineX — 두 식은 |x| = 14 에서 이어진다)
//   폭 비례   |z| ≤ 5.5 는 그대로, 넘으면 5.5 + (|z| − 5.5)·kW, kW = (W − 5.5)/8.5      wideZ(z)
//   fieldBox(side) 골 구역(BALANCE.field.goalArea, 크기 불변)의 사각형 { xMin, xMax, zMin, zMax, depth, halfWidth } — side +1 은 +X 골문.
//
// 모든 함수는 BALANCE.field 를 부를 때마다 읽는다. 마지막 인자 f 로 다른 { halfLength, halfWidth, goalArea } 를 줄 수 있다
// (BALANCE 는 얼어 있으므로 pitchfit 같은 검사가 다른 크기를 시험할 때 쓴다).
// 기준 크기(44 × 28)에서는 모든 함수가 받은 값을 비트까지 그대로 돌려준다 — 식을 x + 0, x·1 꼴로 써서 부동소수 오차가 끼지 않는다.
// 그래서 0단계에서 숫자를 이 식으로 바꿔도 경기 결과는 하나도 바뀌지 않는다. sim · gfx · ui · 도구가 같이 쓴다.

import { BALANCE } from './balance.js';

export const BASE = Object.freeze({ L: 22, W: 14 });
const MID_MAX = 14;      // 중원 비례가 끝나는 |x| (44 m 기준)
const MID_INSET = 8;     // kMid = (L − MID_INSET) / MID_MAX  — |x| = 14 가 골라인에서 8 m 를 지킨다
const WIDE_CORE = 5.5;   // 이 안쪽 |z| 는 크기와 무관

/** 중원 비례 배율 kMid (44 m 에서 1, 48 m 에서 1.1429). */
export function kMid(f = BALANCE.field) {
  return (f.halfLength - MID_INSET) / MID_MAX;
}

/** 폭 비례 배율 kW (28 m 에서 1, 30 m 에서 1.1176). */
export function kW(f = BALANCE.field) {
  return (f.halfWidth - WIDE_CORE) / (BASE.W - WIDE_CORE);
}

/** 골라인에서 d m 안쪽의 |x| (= L − d). 부호는 부르는 쪽이 붙인다. */
export function fromLine(d, f = BALANCE.field) {
  return f.halfLength - d;
}

/** 44 m 기준 x 를 선 기준으로 옮긴다: 골라인까지의 거리 22 − |x| 를 지킨다. */
export function lineX(x, f = BALANCE.field) {
  const dL = f.halfLength - BASE.L;
  return x > 0 ? x + dL : x < 0 ? x - dL : x;
}

/** 44 m 기준 x 를 중원 비례로 옮긴다 (|x| > 14 는 선 기준). */
export function midX(x, f = BALANCE.field) {
  if (Math.abs(x) > MID_MAX) return lineX(x, f);
  return x * kMid(f);
}

/** 28 m 기준 z 를 폭 비례로 옮긴다 (|z| ≤ 5.5 는 그대로). */
export function wideZ(z, f = BALANCE.field) {
  const a = Math.abs(z);
  if (a <= WIDE_CORE) return z;
  return z + (z > 0 ? 1 : -1) * (a - WIDE_CORE) * (kW(f) - 1);
}

/** 골 구역 사각형 (side +1: +X 골문 앞, −1: −X 골문 앞). 크기는 BALANCE.field.goalArea 그대로, 자리만 골라인을 따른다. */
export function fieldBox(side = 1, f = BALANCE.field) {
  const ga = f.goalArea;
  const inner = f.halfLength - ga.depth;
  return side >= 0
    ? { xMin: inner, xMax: f.halfLength, zMin: -ga.halfWidth, zMax: ga.halfWidth, depth: ga.depth, halfWidth: ga.halfWidth }
    : { xMin: -f.halfLength, xMax: -inner, zMin: -ga.halfWidth, zMax: ga.halfWidth, depth: ga.depth, halfWidth: ga.halfWidth };
}
