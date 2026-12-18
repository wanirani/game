// src/core/math.js — 작은 수학 함수 (ARCHITECTURE 11.6절). 전부 순수 함수, 할당 없음.
// 시뮬레이션도 쓰므로 Math.random · Date 같은 것은 없다. 쓰는 내장 함수는 floor · sqrt · pow · abs · min · max 뿐이다.

const PI = Math.PI;
const TAU = Math.PI * 2;

/** v 를 [a, b] 로 자른다. */
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/** v 를 [0, 1] 로 자른다. */
export function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

/** a 에서 b 로 t 만큼 (t 는 자르지 않는다). */
export function lerp(a, b, t) { return a + (b - a) * t; }

/** lerp 의 거꾸로: v 가 a…b 의 어디인가. a === b 면 0. 자르지 않는다. */
export function invLerp(a, b, v) { return a === b ? 0 : (v - a) / (b - a); }

/** v 를 a…b 에서 c…d 로 옮긴다 (자르지 않는다). */
export function remap(v, a, b, c, d) { return c + (d - c) * invLerp(a, b, v); }

/** a…b 의 부드러운 계단 (3t² − 2t³). a === b 면 v < a 에서 0, 아니면 1. */
export function smoothstep(a, b, v) {
  if (a === b) return v < a ? 0 : 1;
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** 각을 [−π, π) 로 감는다. */
export function wrapAngle(a) { return a - TAU * Math.floor((a + PI) / TAU); }

/** b − a 의 가장 짧은 쪽 ([−π, π)). */
export function angleDiff(a, b) { return wrapAngle(b - a); }

/** v 를 target 쪽으로 maxStep 이하만큼 옮긴다. 넘치지 않는다. */
export function approach(v, target, maxStep) {
  if (v < target) return v + maxStep >= target ? target : v + maxStep;
  if (v > target) return v - maxStep <= target ? target : v - maxStep;
  return target;
}

/** 각 a 를 target 쪽으로 가장 짧은 길로 maxStep 이하만큼 돌린다. 결과는 [−π, π). */
export function approachAngle(a, target, maxStep) {
  const d = angleDiff(a, target);
  if (d > maxStep) return wrapAngle(a + maxStep);
  if (d < -maxStep) return wrapAngle(a - maxStep);
  return wrapAngle(target);
}

/** 프레임율과 무관한 지수 감쇠: halfLife(dt 와 같은 단위) 마다 남은 차이가 절반이 된다. halfLife ≤ 0 이면 곧바로 target. */
export function damp(v, target, halfLife, dt) {
  if (!(halfLife > 0)) return target;
  return target + (v - target) * Math.pow(2, -dt / halfLife);
}

// 계약과 다름(모호함 해소): 11.6절은 hypot2 · dist2 의 "2" 가 2차원인지 제곱인지 적지 않았다.
// 여기서는 XZ 평면의 길이(제곱근을 취한 값)로 정한다 — hypot2(x, z) = √(x² + z²), dist2 = 두 점의 XZ 거리.
// 제곱 거리가 필요하면 쓰는 쪽에서 dx*dx + dz*dz 를 직접 쓴다.

/** XZ 평면의 길이 √(x² + z²). */
export function hypot2(x, z) { return Math.sqrt(x * x + z * z); }

/** 두 점 (ax, az) · (bx, bz) 의 XZ 거리. */
export function dist2(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.sqrt(dx * dx + dz * dz);
}

/** prev → now 사이에 mark 를 넘었는가 (prev < mark && now >= mark). 실수 시간의 박자 판정 (5.2절 · 10.2절). */
export function crossed(prev, now, mark) { return prev < mark && now >= mark; }
