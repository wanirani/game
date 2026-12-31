// src/gfx/flightlook.js — 날아가는 공이 눈에 들어오게 하는 그림 전용 값 (PLAY3_SPEC 2.6 · 2.7). 담당 PRES.
//# allFunctionsCalledOnLoad
// 공 그림의 크기 · 필살 슛의 비행 카메라. 킥 종류마다의 꼬리와 길은 fx/flightpath.js 의 KICK_LOOK (경기에서만 읽는다). sim 은 이 파일을 읽지 않는다(경기 결과와 무관).
// 여기의 함수는 모두 순수 함수라 브라우저 없이 도는 검사(tools/feelprobe/flight.mjs)도 같은 값을 쓴다.

import { BALANCE } from '../data/index.js';
import { hyp2, hyp3 } from '../core/math.js';

const RADIUS = BALANCE.ball.radius;                 // 진짜 반지름 0.11 m (그림도 이 크기에서 시작한다)
const DEG = Math.PI / 180;

/** 공 그림의 크기: 화면 지름이 목표 px 아래로 내려가면 그만큼 키운다 (진짜 크기 · 그림자는 그대로) */
export const BALL_LOOK = Object.freeze({
  refH: 720,             // px 는 세로 720 화면 기준. 더 낮은 화면(폰 · 접는 기기)에서는 그 화면의 CSS px 그대로 — 공이 더 작아지지 않는다
  target: 11,            // 평소 목표 지름 (px)
  fast: 14,              // fastFrom 보다 빠른 공
  fastFrom: 20,          // m/s
  shotUntil: 6,          // 슛은 느린 헤딩 · 칩슛 · 먼 하프 슛이라도 끝까지 fast 로 본다 (F15) — 이 빠르기(m/s) 아래로 내려가면 평소로
  special: 18,           // 필살 비행
  cap: 18,               // 낮은 fps 에서 키운 목표 px 의 상한
  max: 2.0,              // 배율 상한
  maxSpecial: 2.6,
  small: 1.3,            // 세로가 720 보다 낮은 화면(접는 기기 609 · 폰 390)에서는 상한을 그 비율만큼, 많아도 이만큼까지 더 연다
  ease: 8,               // 배율은 이만큼의 프레임(1/60초)에 걸쳐 바뀐다
  back: 6,               // 격돌 카메라로 섞이는 동안 1.0 으로 돌아오는 프레임
  lowFps: 1.3,           // 30 fps 이하: 공 · 꼬리 폭 배율
  lowFpsAt: 33,          // 이 fps 이하면 '낮음' (30 fps 화면의 흔들림 몫을 조금 둔다)
  cut: 3,                // 카메라가 한 프레임에 이만큼(m) 뛰면 화면이 끊긴 것 — 배율도 바로 맞춘다
});

/** 화면에서 1 m 가 몇 px 인가 (거리 d, 세로 화각 fovDeg) — 기준 높이는 min(refH, h) */
export function pxPerM(d, fovDeg, h = BALL_LOOK.refH) {
  return Math.min(BALL_LOOK.refH, h || BALL_LOOK.refH) / (2 * Math.max(0.2, d) * Math.tan((fovDeg * DEG) / 2));
}

/** 지금 공의 목표 px. o = { speed, special: 필살 비행인가, shot: 슛으로 찬 공인가, low: 30 fps 이하인가 } */
export function ballTargetPx(o) {
  const B = BALL_LOOK;
  const t = o.special ? B.special : o.shot || (o.speed || 0) >= B.fastFrom ? B.fast : B.target;
  return o.low ? Math.min(B.cap, t * B.lowFps) : t;
}

/**
 * 공 그림의 배율 (진짜 크기 1 에 곱한다). d = 카메라 거리(m), fovDeg, h = 화면 높이(CSS px),
 * o = { speed, special, shot, low, base: ball.scale(거인 슛은 3 을 넘는다) }
 */
export function ballScaleFor(d, fovDeg, h, o) {
  const now = 2 * RADIUS * (o.base || 1) * pxPerM(d, fovDeg, h);
  const k = Math.max(1, ballTargetPx(o) / Math.max(1e-3, now));
  const B = BALL_LOOK, room = Math.min(B.small, B.refH / Math.min(B.refH, h || B.refH));
  return Math.min((o.special ? B.maxSpecial : B.max) * room, k);
}

/** 배율을 8프레임에 걸쳐 옮긴다. dt = 실제 초. 카메라가 끊긴 프레임에는 바로 */
export function easeScale(now, want, dt, cut, frames = BALL_LOOK.ease) {
  if (cut || !(now > 0)) return want;
  const k = 1 - Math.exp((-3 * dt * 60) / Math.max(1, frames));
  return now + (want - now) * k;
}

const BAND_KEY = Object.freeze({ tap: 'tap', half: 'half', full: 'full', over: 'over', perfect: 'perfect' });

/** kick 사건 → KICK_LOOK(fx/flightpath.js)의 열쇠. 사건의 kind · band · cls 만 본다 (다시 보기에는 pass 사건이 없다) */
export function lookKey(ev) {
  if (!ev) return null;
  const k = ev.kind;
  if (k === 'shot') return ev.cls === 'kick_perfect' ? 'perfect' : BAND_KEY[ev.band] || 'half';
  if (k === 'ground' || k === 'headerPass') return 'short';
  if (k === 'firm' || k === 'through' || k === 'gkThrow') return 'strong';
  if (k === 'lob' || k === 'gkPunt' || k === 'clear' || k === 'cross') return 'loft';
  // 공중 슛: header · volley · diving · overhead …
  return 'air';
}

/** 길을 남기는 킥(슛)인가 */
export const isShotLook = (key) => key === 'tap' || key === 'half' || key === 'full' || key === 'over' || key === 'perfect' || key === 'air' || key === 'special';

/**
 * 필살 슛의 비행 카메라 (2.7): 발사부터 격돌까지 카메라 하나. 자리 = 차는 점에서 골문 반대쪽 back m, 골문 가운데가 보이는 쪽으로 side m.
 *   hold    발사 정지(10틱)의 앞 몫: 발동 샷 그대로 → blendIn 틱에 비행 카메라로. 합이 정지 안이라 공이 움직이는 동안 카메라는 선다
 *   blendOut 격돌 카메라로 섞는 프레임 — 격돌이 서는 틱에 시작한다. 스펙 2.7 은 골라인 5 m 안에서 섞기 시작하라고 하지만, 격돌 카메라는
 *           골키퍼와 공을 크게 잡는 샷이라 골문 전체가 들어온 틱이 32% 뿐이다(flight.mjs detail.clashGoalInView). 미리 섞으면 공이
 *           어디로 들어가는지가 바로 그 순간에 안 보인다
 *   top     공이 화면 위 15% 를 벗어나면(NDC y 0.7) 보는 점만 올린다 (드롭 · 사라짐)
 *   linger  슛이 막혀 죽은 뒤 그 자리를 더 보여 주는 틱
 */
export const FLIGHT_CAM = Object.freeze({
  back: 7, side: 4, height: 4, fov: 50, lookY: 1.2,
  fovMin: 33, fovMax: 56, padX: 1.35, padY: 1.22, head: 0.12, keepX: 0.8,   // 화각은 시전자의 온몸과 골문이 꼭 들어가는 만큼으로 좁힌다(fitFlight). 공이 옆으로 keepX 를 넘게 휘면 그만큼만 다시 넓힌다
  hold: 4, blendIn: 6, blendOut: 6, top: 0.7, liftEase: 5, linger: 20,
  clashFov: 42, clashFovIn: 22,   // 격돌이 서면 화각이 이 값까지 이 틱 동안 한 번에 좁아진다. 격돌의 줌 펀치(20틱)보다 길어야 도중에 되튀지 않는다 (R7)
  minDist: 5,            // 골라인까지 이보다 가까우면 비행 카메라로 갈아타지 않는다 (몇 틱짜리 샷이 번쩍 끼어든다)
  resume: 2,             // 비행 중의 컷인이 끝났을 때 골라인까지 이만큼(m) 넘게 남았으면 비행 카메라로 돌아온다
  margin: 0.3,           // 자기 골라인 뒤로 넘어가지 않게
  // 가까운 슛일수록(nearFrom m 안) 모자란 거리의 nearBack 배만큼 더 물러나고 nearUp 배만큼 더 높이 선다: 꺾이는 공이 화면을 덜 가로지르고, 솟는 공과 골문이 함께 들어온다
  nearFrom: 22, nearBack: 0.45, nearUp: 0.12,
});

/** 비행 카메라의 자리 · 보는 점. out = { px, py, pz, lx, ly, lz } */
export function flightPose(x, z, goalX, out) {
  const F = FLIGHT_CAM;
  let dx = goalX - x, dz = -z;
  const d = hyp2(dx, dz) || 1;
  dx /= d; dz /= d;
  // 옆 = 공 길에 수직인 두 쪽 가운데 z 가 차는 점의 반대쪽(가운데 쪽). 한가운데서 찬 슛은 중계 카메라 쪽(+z)
  const want = Math.abs(z) > 0.3 ? -Math.sign(z) : 1;
  let sx = -dz, sz = dx;
  if (Math.sign(sz || 1) !== want) { sx = -sx; sz = -sz; }
  const lim = BALANCE.field.halfLength - F.margin, near = Math.max(0, F.nearFrom - d), back = F.back + near * F.nearBack;
  out.px = x - dx * back + sx * F.side;
  out.pz = z - dz * back + sz * F.side;
  if (out.px * -Math.sign(goalX || 1) > lim) out.px = -Math.sign(goalX || 1) * lim;
  out.py = F.height + near * F.nearUp;
  out.lx = (x + goalX) / 2; out.ly = F.lookY; out.lz = z / 2;
  return out;
}

/** 비행 카메라의 보는 점과 화각을 시전자(발 · 머리)와 골문(네 귀)에 맞춘다: 셋이 화면에 꽉 차게. o = flightPose 의 값 → 화각(도), o.lx · ly · lz 를 고친다 */
export function fitFlight(o, x, z, goalX, aspect) {
  const F = FLIGHT_CAM, G = BALANCE.field.goal, base = Math.atan2(o.lz - o.pz, o.lx - o.px), L = hyp2(o.lx - o.px, o.lz - o.pz);
  let y0 = 1e9, y1 = -1e9, p0 = 1e9, p1 = -1e9, low = 1e9;
  for (let i = 0; i < 6; i++) {
    const dx = (i < 2 ? x : goalX) - o.px, dz = (i < 2 ? z : i < 4 ? -G.halfWidth : G.halfWidth) - o.pz, dy = (i < 2 ? i * 2.1 : i & 1 ? G.height : 0) - o.py;
    let yaw = Math.atan2(dz, dx) - base; if (yaw > Math.PI) yaw -= 2 * Math.PI; else if (yaw < -Math.PI) yaw += 2 * Math.PI;
    const pitch = Math.atan2(dy, hyp2(dx, dz));
    if (yaw < y0) y0 = yaw; if (yaw > y1) y1 = yaw; if (pitch < p0) p0 = pitch; if (pitch > p1) p1 = pitch; if (i > 1 && pitch < low) low = pitch;
  }
  const t = Math.max(Math.tan((p1 - p0) / 2) * F.padY, (Math.tan((y1 - y0) / 2) * F.padX) / Math.max(1, aspect || 1.6));
  const fov = Math.min(F.fov, Math.max(F.fovMin, (2 * Math.atan(t)) / DEG)), yaw = base + (y0 + y1) / 2, pitch = (p0 + p1) / 2 + F.head * fov * DEG;
  o.lx = o.px + Math.cos(yaw) * L; o.lz = o.pz + Math.sin(yaw) * L; o.ly = o.py + Math.tan(pitch) * L; o.low = low;      // low = 골문 아래 귀의 내려본 각 (camera.js _stepFlight)
  return fov;
}

/** 퍼펙트 슛: 0.25초에 걸쳐 골문을 화면 안으로 더 당긴다 (보는 점을 골문 쪽으로 — camera.js pull). k 는 화면 폭의 8% 가 되는 만큼까지만 */
export const PERFECT_PULL = Object.freeze({ share: 0.08, inSec: 0.25, holdSec: 0.7, outSec: 0.5 });

/** 떠 있는 공이 땅에 닿을 자리 out{ x, z, t 초 } — sim 과 같은 식(중력 · 공기 저항 · 회전의 휨)을 1/60초로 적분한다. 3초 안에 안 닿으면 false */
export function landingOf(b, g, airDrag, phys, out) {
  const B = BALANCE.ball, k = airDrag * ((phys && phys.drag) || 1), mk = B.magnus * ((phys && phys.magnus) || 1) * (airDrag / B.airDragStd);
  const h = 1 / 60, dc = Math.exp(-B.spinDecayAir * h);
  let x = b.x, y = b.y, z = b.z, vx = b.vx || 0, vy = b.vy || 0, vz = b.vz || 0, wx = b.wx || 0, wy = b.wy || 0, wz = b.wz || 0;
  for (let i = 1; i <= 180; i++) {
    const sp = hyp3(vx, vy, vz);
    const ax = -k * sp * vx + mk * (wy * vz - wz * vy), ay = -g - k * sp * vy + mk * (wz * vx - wx * vz), az = -k * sp * vz + mk * (wx * vy - wy * vx);
    vx += ax * h; vy += ay * h; vz += az * h;
    x += vx * h; y += vy * h; z += vz * h;
    wx *= dc; wy *= dc; wz *= dc;
    if (y <= RADIUS && vy < 0) { out.x = x; out.z = z; out.t = i * h; return true; }
  }
  return false;
}
