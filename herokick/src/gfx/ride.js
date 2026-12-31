// src/gfx/ride.js — 말 탄 필살기의 약속 (그림 전용). 말(fx/ents.js · fx/summonrig.js)과 탄 사람(chars/motion.js)이 같은 시계 · 같은 수를
//# allFunctionsCalledOnLoad
// 읽어, 어느 프레임에서도 엉덩이가 안장 위에 있다. 순수 계산만 (three 를 읽지 않는다). 담당 gfx-fx.
//
// 시계 s = 탄 선수의 상태 시계(틱, sim) → 준비 W 틱의 끝에 안장에 앉는다. 히트스톱 · 느린 선수 · 다시보기에서도 둘이 함께 멈추고 함께 간다.
//   준비 0 … jump·W   선수가 뛸 채비, 말은 뒤(카메라 먼 쪽 옆줄)에서 달려온다
//   jump·W … W        선수가 뛰어올라 옆으로 들어온 말 위에 앉는다
//   W …               함께 달린다 (걸음 위상 0 에서 시작 = 네 발이 뜬 순간)
//   내림              선수는 앞으로 뛰어내리고, 말은 그대로 달려 나가며 사라진다
// 자리는 말의 원점 기준 m: x 왼쪽 · y 위 · z 앞.

const TAU = Math.PI * 2, D = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a || 1), 0, 1); return u * u * (3 - 2 * u); };

export const RIDE = Object.freeze({
  speed: 12, stride: 5.4,                           // m/s (BALANCE.special.dribble.ride.speed 와 같다) · 한 걸음 바퀴에 나아가는 거리
  ahead: 0.15,                                      // 말은 선수보다 이만큼 앞 (안장이 선수 자리에 온다)
  seat: Object.freeze({ y: 1.68, z: -0.09, hip: 0.10 }),   // 안장의 가운데 · 엉덩이 뼈는 그 위로
  jump: 0.3, peak: 1.12,                            // 뛰는 때(W 의 몫) · 뛰는 높이(앉는 높이의 배)
  side: 0.85, join: Object.freeze([0.5, 0.95]),     // 달려오는 옆줄 (m) · 옆줄에서 선수 밑으로 들어오는 때(W 의 몫)
  sit: Object.freeze([0.42, 0.92]),                 // 앉은 자세가 드는 때(W 의 몫)
  dip: 0.07, dipT: 9,                               // 앉는 순간 눌림 m · 틱
  hop: 0.16, off: 11,                               // 내릴 때 더 뛰는 높이 m · 땅에 닿는 틱
  run: Object.freeze({ sec: 0.55, veer: 0.75, fade: Object.freeze([0.18, 0.55]) }),   // 내린 뒤 말이 달려 나가는 초 · 비켜 도는 각 rad · 사라지는 때
  stirrup: Object.freeze({ x: 0.47, y: 1.06, z: 0.20 }),   // 발목 (배에 붙인다)
  knee: Object.freeze({ x: 0.75, y: 0.35, z: 1 }),         // 무릎이 향하는 쪽 (왼쪽 다리)
  rein: Object.freeze({ x: 0.15, y: 1.92, z: 0.33, pump: 0.07 }),   // 고삐 쥔 손 · 목이 뻗을 때 따라가는 거리
  elbow: Object.freeze({ x: 0.55, y: -1, z: -0.35 }),      // 팔꿈치가 향하는 쪽 (왼팔)
  point: Object.freeze({ x: -0.44, y: 2.32, z: 0.95 }),    // 앞을 가리키는 오른손
  bit: Object.freeze({ x: 0.13, y: 1.74, z: 1.04 }),       // 재갈 (말 머리 마디가 쉬는 자세일 때) — 고삐가 매인 곳
});

/** 앞으로 숙인 정도 (도): 엉덩이 · 허리 · 등 · 가슴 · 목 · 머리 */
export const RIDE_LEAN = Object.freeze({ hips: 15, spine: 8, spine1: 8, spine2: 6, neck: -14, head: -12 });

/** 오른손으로 앞을 가리키며 달리는 기술 (나머지는 두 손으로 고삐를 쥔다) */
export const RIDE_POINT = Object.freeze(new Set(['alps_crossing']));

/** 상태 시계 s(틱) · 준비 W → 걸음 위상 (바퀴). 앉는 순간이 0 */
export function rideGait(s, W) { return ((s - W) / 60) * (RIDE.speed / RIDE.stride); }

/** 걸음 위상 → 말 몸통의 { y, p }: 위아래 m, 앞뒤로 끄덕임 rad (+ = 앞이 내려감) */
export function rideBody(u, k, out) {
  const f = TAU * u;
  out.p = k * 3.5 * Math.cos(f - TAU * 0.30) * D;
  out.y = k * (0.045 + 0.04 * (1 + Math.cos(f - TAU * 0.97)));
  return out;
}

/** 말의 몸에 박힌 점 (y, z) → 달리는 말에서의 높이 · 앞 (선수 자리 기준). out = { y, z } */
export function rideAt(body, y, z, out) {
  const c = Math.cos(body.p), s = Math.sin(body.p);
  out.y = body.y + y * c - z * s;
  out.z = RIDE.ahead + y * s + z * c;
  return out;
}

/** 준비 동안의 말: 선수에게서 뒤로 back m · 옆으로 side m (부호는 부르는 쪽이), k = 나타난 정도 0…1 */
export function rideIn(s, W, out) {
  const r = clamp(s / Math.max(1, W), 0, 1);
  out.back = ((1 - r) * W / 60) * RIDE.speed;
  out.side = RIDE.side * (1 - smooth(RIDE.join[0], RIDE.join[1], r));
  out.k = clamp((s + 1) / 4, 0, 1);
  return out;
}

/** 준비 동안의 선수: 띄움(앉는 높이의 배)과 앉은 자세의 무게 */
export function rideUp(s, W, out) {
  const r = clamp(s / Math.max(1, W), 0, 1), v = clamp((r - RIDE.jump) / (1 - RIDE.jump), 0, 1);
  // 포물선: f(0) = 0, f(1) = 1, 꼭대기 peak
  const q = RIDE.peak, a = q * (1 + Math.sqrt(1 - 1 / q)) ** 2;
  out.lift = v * (2 * Math.sqrt(q * a) - a * v);
  out.w = smooth(RIDE.sit[0], RIDE.sit[1], r);
  return out;
}

/** 내린 뒤 t 틱: 띄움(앉은 높이의 배는 l, 거기에 더하는 m 는 hop)과 앉은 자세의 무게 */
export function rideDown(t, out) {
  const v = clamp(t / RIDE.off, 0, 1);
  out.lift = 1 - v * v;
  out.hop = RIDE.hop * 4 * v * (1 - v);
  out.w = 1 - smooth(0.05, 0.75, v);
  return out;
}

/** 고삐 쥔 손이 목을 따라가는 거리 m (앞이 +). 걸음 위상 u */
export function ridePump(u) { return RIDE.rein.pump * Math.cos(TAU * (u - 0.42)); }

/** 앉은 뒤 t 틱의 눌림 m */
export function rideDip(t) { return t <= 0 || t >= RIDE.dipT ? 0 : RIDE.dip * Math.sin((Math.PI * t) / RIDE.dipT) * (1 - t / RIDE.dipT) * 1.6; }

/** 말이 달려올(나갈) 옆줄: 카메라에서 먼 쪽. +1 = 왼쪽 · −1 = 오른쪽 (선수가 보는 쪽 기준) */
export function rideSide(cam, x, z, yaw) { return (cam.x - x) * Math.cos(yaw) - (cam.z - z) * Math.sin(yaw) > 0 ? -1 : 1; }
