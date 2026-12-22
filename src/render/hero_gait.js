// 걸음 포즈 순수 함수 (owner: FEEL-MOVE) — feel.md §3.3.2, §3.3.3 · MASTER_PLAN §1.7 drawHero 2·5단계
// render/hero.js 가 부른다 (hero.js 를 import 하면 안 된다: 순환 → TDZ). 자세 객체 P 의 필드는 hero.js 와 같다:
//   py 엉덩이 높이(−41 서 있음, +면 낮아짐) · lean 몸 기울기 · hd 머리 · f1x/f1y f2x/f2y 가까운/먼 발 · t1/t2 발끝(−면 뒤꿈치로 버팀)
//   a1/a2 팔 각도(0 앞, π/2 아래, 커지면 뒤로) · r1/r2 팔 뻗음 · sq 세로 배율 · px 몸 가로 흔들림
//  gaitPose(P, K, anim, p, at)   'walk' | 'sprint' | 'run_start' | 'skid' | 'pivot' | 'land_heavy' 자세를 P 에 쓴다
//                                (at = 애니메이션 경과 초, p.gaitPh 가 숫자면 그 걸음 위상, 아니면 시간으로 돈다)
//  applyFeelOverlay(P, p)        블렌드 뒤·골격 풀이 전: P.sq *= p.feel.sq, P.lean += 가속 기울기 + 벽차기 반동 + 질주 기울기(공중은 더)
//                                (p.feel 이 없거나 p.ride 면 아무것도 하지 않는다; 반환값 없음 = 색 섬광 없음)
//  GAIT_ANIMS {anim: holdFor 모드}  hero.js 가 gaitPose 뒤에 holdFor(P, K, 모드) 로 무기 쥐는 법을 입힌다
// 위상 규약: hero.js poseRun 과 같다 — 가까운 발은 ph = GAIT.contactPh (π/2 − 0.45) + 2kπ, 먼 발은 그 + π 에 땅에 닿는다.
import { clamp, lerp, ease } from '../core/math.js';
import { GAIT, CADENCE, PERSONALITY, SKID, LAND, SPRINT } from '../data/feel_move.js';

const PI = Math.PI, HP = PI / 2, TAU = PI * 2;

export const GAIT_ANIMS = { walk: 'walk', run_start: 'run', sprint: 'dash', skid: 'idle', pivot: 'idle', land_heavy: 'idle' };
/** 전환 블렌드(초) — hero.js gaitBlend 와 같은 값 (feel §3.3.3) */
export const GAIT_BLEND = { skid: 0.085, pivot: 0.06, land_heavy: 0.06, walkRunSprint: 0.12 };

const persOf = (p) => PERSONALITY[p?.ch?.id ?? p?.hero?.charId] ?? PERSONALITY._default;
const phaseOf = (p, at) => (typeof p?.gaitPh === 'number' ? p.gaitPh : (p?.t ?? at ?? 0) * 12);
// ───────────────────────── 땅을 딛는 걸음 (BODY) ─────────────────────────
// 원칙: 딛은 발은 몸이 나아간 만큼 정확히 뒤로 간다 (세계 좌표에서 안 미끄러진다). 보폭 = 속도 ÷ 박자이므로 속도가 바뀌어도 숫자를 고칠 필요가 없다.
//   한 다리의 주기 u ∈ [0,1): 0 = 닿음 → 디딤(뒤꿈치/발바닥 → 발볼 → 발끝으로 밀기) → us = 떨어짐 → 휘두름(뒤꿈치 접기 → 무릎 앞으로 → 정강이 뻗기) → 1
//   디딤은 발 위치(발볼·뒤꿈치 고정점)로, 휘두름은 허벅지·무릎 각도로 만든다. 두 구간의 이음은 각도·각속도를 맞춘 곡선이다.
//   길이 단위 = 자세 단위(다리 39.8). 화면 px = 단위 × K.ls × hs.
const FOOT = { h: 2.8, ball: 7.2, heel: 2.4 };   // 발목 높이, 발목→발볼, 발목→뒤꿈치
const LEG = 39.8;
/** 엉덩이 관절 자리(골반 기준, 자세 단위): hero.js solve 와 같은 식 */
function hipOff(P, K, near, o) {
  const ux = Math.sin(P.lean), uy = -Math.cos(P.lean), fx = -uy, fy = ux, tw = (P.tw || 0) * (near ? -0.8 : 0.8);
  if (K.pup) { const a = near ? K.pH1 : K.pH2; o.x = (ux * a[0] + fx * (a[1] + tw)) / K.ls; o.y = (uy * a[0] + fy * (a[1] + tw)) / K.ls; }
  else { const s = near ? 1 : -1.4; o.x = fx * (s + tw) / K.ls; o.y = (fy * (s + tw) + 0.5) / K.ls; }
  return o;
}
const HO = { x: 0, y: 0 }, AO = { x: 0, y: 0, t: 0 }, TH = [0, 0];
/** 한쪽 발(leg 1 가까운 · 2 먼)을 딛고 다리 길이의 use 만큼 편 골반 높이. 다른 다리가 모자라면(닿지 않으면) 그만큼 낮춘다 */
export function standOn(P, K, leg, use, useOther = 0.995) {
  let py = -99;
  for (const l of [1, 2]) {
    const near = l === 1, D = LEG * (l === leg ? use : useOther), h = hipOff(P, K, near, HO);
    const dx = (near ? P.f1x : P.f2x) - P.px - h.x, y = (near ? P.f1y : P.f2y) - Math.sqrt(Math.max(1, D * D - dx * dx)) - h.y;
    if (l === leg || y > py) py = Math.max(py, y);
  }
  P.py = py;
}
/** 엉덩이(0,0) → 발목(x,y) 의 허벅지 각(앞 +)·무릎 굽힘 */
function legAng(K, x, y) {
  const a = K.thigh / K.ls, b = K.shin / K.ls, d = clamp(Math.hypot(x, y), Math.abs(a - b) + 0.5, (a + b) * 0.9995);
  const A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), C = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  TH[0] = Math.atan2(x, y) + A; TH[1] = PI - C;
}
/** 발끝 각 t 로 땅에 선 발의 발목 자리. X = 발바닥을 다 댔을 때의 발목 x */
function plantAt(X, t, o) {
  const c = Math.cos(t), s = Math.sin(t);
  if (t >= 0) { o.x = X + FOOT.ball * (1 - c) + FOOT.h * s; o.y = -(FOOT.ball * s + FOOT.h * c); }
  else { o.x = X - FOOT.heel * (1 - c) + FOOT.h * s; o.y = FOOT.heel * s - FOOT.h * c; }
  o.t = t;
  return o;
}
const CY = { L: 40, S: 30, us: 0.39, xf: 10, c: 0, g: null, H0: 40, Ha: 1, Hp: 0.3, py: 0, px: 0 };
const hipH = (s) => CY.H0 - CY.Ha * Math.cos(TAU * (s - CY.Hp));       // s = 걸음 진행(0 = 발 닿음)
/** 디딤: k ∈ [0,1], dX = 자리 고정 보정, hx/hy = 엉덩이 관절(발 중앙 기준) */
function stancePt(k, dX, hx, hy, o) {
  const g = CY.g, X = hx + CY.xf - k * CY.S + dX;
  let t = k < g.flat ? g.t0 * (1 - k / g.flat) : g.tEnd * Math.pow(clamp((k - g.heelUp) / (1 - g.heelUp), 0, 1), 1.7);
  plantAt(X, t, o);
  // 다리가 닿지 않으면 뒤꿈치를 더 든다 (밀어낼 때 무릎이 거의 펴진 채 발끝으로 선다)
  const M = LEG * g.push;
  if (t >= 0 && k > 0.3 && Math.hypot(o.x - hx, o.y - hy) > M) {
    let a = t, b = 1.3;
    for (let i = 0; i < 9; i++) { t = (a + b) / 2; plantAt(X, t, o); if (Math.hypot(o.x - hx, o.y - hy) > M) a = t; else b = t; }
    plantAt(X, b, o);
  }
  return o;
}
/** 매듭 곡선(에르미트): 끝 기울기 m0·m1 은 디딤 구간의 각속도 */
function spline(X, Y, m0, m1, x) {
  const n = X.length;
  let i = 0; while (i < n - 2 && x > X[i + 1]) i++;
  const h = X[i + 1] - X[i], u = clamp((x - X[i]) / h, 0, 1);
  const tan = (j) => (j === 0 ? m0 : j === n - 1 ? m1 : (Y[j + 1] - Y[j - 1]) / (X[j + 1] - X[j - 1]));
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * tan(i) + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * tan(i + 1);
}
const YT = [0, 0, 0, 0, 0, 0], YK = [0, 0, 0, 0, 0, 0], YF = [0, 0, 0, 0, 0, 0];
const SO = { x: 0, y: 0, t: 0 }, ANG = [0, 0, 0, 0, 0, 0, 0, 0];
function stanceAng(k, dX, near, P, K, i) {   // 디딤 k 의 허벅지·무릎 각과 발 각 (엉덩이 높이는 그 순간의 것)
  const h = hipOff(P, K, near, HO), hx = P.px + h.x, hy = -hipH(((k * CY.us * 2) % 1 + 1) % 1);
  stancePt(k, dX, hx, hy, SO); legAng(K, SO.x - hx, SO.y - hy);
  ANG[i] = TH[0]; ANG[i + 1] = TH[1]; ANG[i + 2] = SO.t;
}
/** 다리 하나: 주기 u → 발목 목표와 발 각 */
function legCycle(P, K, near, u, dX, am) {
  const h = hipOff(P, K, near, HO), hx = P.px + h.x, hy = P.py + h.y, g = CY.g, o = AO;
  if (u < CY.us) { stancePt(u / CY.us, dX, hx, hy, o); return o; }
  const w = (u - CY.us) / (1 - CY.us), W = g.W, r = (1 - CY.us) / CY.us;
  stanceAng(1, dX, near, P, K, 0); const th0 = ANG[0], ka0 = ANG[1], t0 = ANG[2];
  stanceAng(0.93, dX, near, P, K, 0); const mt0 = clamp((th0 - ANG[0]) / 0.07 * r, -2.5, 0), mk0 = clamp((ka0 - ANG[1]) / 0.07 * r, 0, 2.2);
  stanceAng(0, 0, near, P, K, 0); const th1 = ANG[0], ka1 = ANG[1], t1 = ANG[2];
  YT[0] = th0; YK[0] = ka0; YT[5] = th1; YK[5] = ka1; YF[0] = t0 - (ka0 - th0); YF[5] = t1 - (ka1 - th1);
  for (let i = 1; i < 5; i++) { YT[i] = g.TH[i - 1] * am; YK[i] = ka1 + (g.KN[i - 1] - ka1) * am; YF[i] = g.FT[i - 1]; }
  const th = spline(W, YT, mt0, -1.2, w), ka = Math.max(0.05, spline(W, YK, mk0, -0.6, w));
  let ft = spline(W, YF, 0, 0, w);
  const a = K.thigh / K.ls, b = K.shin / K.ls;
  o.x = hx + a * Math.sin(th) + b * Math.sin(th - ka); o.y = hy + a * Math.cos(th) + b * Math.cos(th - ka); o.t = ka - th + ft;
  // 흔드는 발은 땅을 스치지 않는다
  const low = Math.max(FOOT.ball * Math.sin(o.t) + FOOT.h * Math.cos(o.t), -FOOT.heel * Math.sin(o.t) + FOOT.h * Math.cos(o.t)), clr = o.y + low + g.clear * Math.min(1, 9 * w, 8 * (1 - w));
  if (clr > 0) o.y -= clr;
  return o;
}
/** 걸음 박자 (걸음/초) — game/feel_move.js cadenceOf 와 같은 식 */
function cadence(r) {
  const R = CADENCE.r, S = CADENCE.steps;
  if (!(r > R[0])) return S[0];
  for (let i = 1; i < R.length; i++) if (r <= R[i]) return S[i - 1] + (S[i] - S[i - 1]) * (r - R[i - 1]) / (R[i] - R[i - 1]);
  return S[S.length - 1];
}
/** 두 다리·골반 높이를 P 에 쓴다. c = {hs, rig, stepPx} (hs 화면 배율, stepPx = 박자를 모르는 동료·미리보기의 한 걸음 px) */
function locomote(P, K, p, ph, g, pe, c) {
  const B = Math.max(1, (p?.ch?.move?.speed ?? 275) * (p?.speedMul ?? 1)), v = Math.max(8, Math.abs(p?.vx ?? B * g.mul));
  const unit = Math.max(0.2, (c?.hs ?? 1.14) * K.ls);
  const stepPx = c?.stepPx ?? v / (cadence(v / B) * (pe.cad ?? 1)), L = clamp(stepPx / unit, 1, 90);
  const S = Math.min(g.Smax * (pe.A ?? 1), L * g.duty), am = clamp(S / (g.Smax * 0.86), 0.2, 1);
  CY.g = g; CY.L = L; CY.S = S; CY.us = S / (2 * L); CY.xf = S * g.ahead;
  const bob = g.bob * (pe.bob ?? 1) * am;
  CY.H0 = g.H - (pe.low ?? 0) + (1 - am) * g.rise; CY.Ha = bob; CY.Hp = g.Hp * (g.fly ? S / L : 1);
  const u1 = (((ph - GAIT.contactPh) / TAU) % 1 + 1) % 1, u2 = (u1 + 0.5) % 1;
  const h = hipOff(P, K, true, HO);
  P.py = -hipH((u1 * 2) % 1) - h.y;
  const LK = c?.rig ? (c.rig.plant || (c.rig.plant = [{ on: false, wx: 0, u: 1, d: 0 }, { on: false, wx: 0, u: 1, d: 0 }])) : null;
  const fac = (p?.facing ?? 1) < 0 ? -1 : 1, knee = am * (pe.knee ?? 1);
  for (let i = 0; i < 2; i++) {
    const u = i ? u2 : u1, near = i === 0;
    let dX = 0;
    if (LK) {   // 자리 고정: 닿은 순간의 세계 좌표를 기억해 속도가 변하는 동안에도 발이 안 밀린다
      const q = LK[i];
      if (u < CY.us) {
        const X = P.px + hipOff(P, K, near, HO).x + CY.xf - (u / CY.us) * S, wx = p.cx + fac * X * unit;
        if (!q.on || u < q.u || q.fac !== fac) { q.on = true; q.wx = wx; q.d = 0; q.fac = fac; }
        else { const d = ((q.wx - p.cx) * fac) / unit - X; if (Math.abs(d) < 9) q.d = d; else { q.wx = wx; q.d = 0; } }
        dX = q.d;
      } else { q.on = false; dX = q.d * Math.max(0, 1 - (u - CY.us) / 0.12); }
      q.u = u;
    }
    const o = legCycle(P, K, near, u, dX, knee);
    if (near) { P.f1x = o.x; P.f1y = o.y; P.t1 = o.t; } else { P.f2x = o.x; P.f2y = o.y; P.t2 = o.t; }
  }
  return am;
}
/** 달리기·질주·걷기 자세 하나로: 다리(locomote) + 몸통 + 팔 */
function gaitBody(P, K, p, ph, g, pe, c) {
  const s = Math.sin(ph + 0.2), s2 = Math.sin(2 * (ph - GAIT.contactPh) - 0.6);
  P.tw = -g.twist * (pe.twist ?? 1) * s;
  P.lean = g.lean * (pe.lean ?? 1) + g.leanBob * s2;
  P.px = 0;
  const am = locomote(P, K, p, ph, g, pe, c);
  P.lean = lerp(0.05, P.lean, clamp(am, 0.3, 1));
  P.hd = g.hd - 0.02 * s2;
  const arm = g.arm * (pe.arm ?? 1) * clamp(am, 0.45, 1), mid = HP - g.armUp;
  // 팔: 팔꿈치를 굽힌 채 어깨에서 흔든다. 앞으로 갈수록 더 접히고(손이 가슴으로) 뒤로 갈수록 조금 펴진다(손이 엉덩이로)
  P.a1 = mid + arm * s; P.r1 = g.reach + g.reachBob * s; P.a2 = mid - arm * s; P.r2 = g.reach - g.reachBob * s;
}

function walkPose(P, K, p, pe, ph, c) { gaitBody(P, K, p, ph, GAIT.walk, pe, c); }
export function runPose(P, K, p, ph, c) { gaitBody(P, K, p, ph, GAIT.run, persOf(p), c); }
function sprintPose(P, K, p, pe, ph, c) {
  const g = GAIT.sprint;
  gaitBody(P, K, p, ph, g, pe, c);
  if (pe.ninja) {   // 리아·아젤: 두 팔을 뒤로 젖힌 질주
    const n = g.ninja, s = Math.sin(ph);
    P.a1 = n.a1 + 0.1 * s; P.r1 = n.r; P.a2 = n.a2 - 0.1 * s; P.r2 = n.r; P.lean += n.lean;
  }
}
/** 달리기 시작 (처음 0.08초): 뒷발로 밀며 몸을 먼저 앞으로 던진다 */
function runStartPose(P, K, p, pe, ph, at, c, dur = SKID.runStartT) {
  runPose(P, K, p, ph, c);
  const k = ease.outQuad(clamp(at / dur, 0, 1)), e = 1 - k;
  P.lean += 0.16 * (pe.lean ?? 1) * e; P.hd -= 0.06 * e;
  P.a1 = lerp(HP - 0.9, P.a1, k); P.a2 = lerp(HP + 0.9, P.a2, k);
  P.f1x = lerp(9, P.f1x, k); P.f1y = lerp(-6, P.f1y, k); P.t1 = lerp(0, P.t1, k);
  P.f2x = lerp(-13, P.f2x, k); P.f2y = lerp(-6, P.f2y, k); P.t2 = lerp(0.6, P.t2, k);
}
/** 미끄러짐: 앞다리를 거의 편 채 뒤꿈치로 버틴다. 젖힘은 미끄러지는 동안 가장 크고, 끝날 때는 이미 앞으로 돌아온다 (앉지 않는다) */
function skidPose(P, K, pe, at, dur, c) {
  const u = clamp(at / (dur || 0.2), 0, 1), b = Math.sin(PI * Math.pow(u, 0.75)), r = c?.rig;
  P.lean = 0.02 - 0.13 * b; P.hd = 0.02 + 0.1 * b; P.tw = 0.5;
  P.f1x = lerp(12.5, 10, u); P.f2x = lerp(-9.5, -8, u); P.t1 = -0.26 * (1 - 0.6 * u); P.t2 = 0.3;
  if (r) {   // 달리던 두 발 가운데 앞에 있던 발로 버틴다 (먼 발이 앞이면 다리가 엇갈리지 않게 바꿔 디딤)
    if (r.akey !== 'skid' && r.akey !== 'pivot') r.skFar = !!r.last && r.last.f2x > r.last.f1x + 3;
    if (r.skFar) { const x = P.f1x, t = P.t1; P.f1x = P.f2x; P.f2x = x; P.t1 = P.t2; P.t2 = t; P.tw = -0.5; }
  }
  const far = P.f2x > P.f1x, h = (t) => -(t > 0 ? FOOT.ball * Math.sin(t) + FOOT.h * Math.cos(t) : FOOT.h * Math.cos(t) - FOOT.heel * Math.sin(t));
  P.f1y = h(P.t1); P.f2y = h(P.t2);
  P.px = -1.2 * b + Math.sin(at * 95) * 0.35 * (1 - u);   // 바닥을 긁는 떨림
  P.a1 = HP - 0.55 + 0.2 * b; P.r1 = 0.8; P.a2 = HP + 0.25 + 0.2 * b; P.r2 = 0.82;   // 팔은 낮게, 옆으로 벌려 균형
  standOn(P, K, far ? 2 : 1, 0.988 - 0.006 * b);
}
/** 방향 전환: 앞 절반은 미끄러짐(옛 방향), 뒤 절반은 새 방향으로 박차고 나감 */
function pivotPose(P, K, p, pe, ph, at, c) {
  const T = SKID.pivotT, h = T * 0.5;
  if (at < h) {
    skidPose(P, K, pe, at, T, c);
    P.lean = lerp(-0.04, -0.14, at / h);
  } else {
    const k = clamp((at - h) / h, 0, 1);
    runStartPose(P, K, p, pe, ph, at - h, c, h);
    P.lean = lerp(-0.05, 0.28, ease.outQuad(k)); P.py += 2 * (1 - k);
  }
}
/** 무거운 착지: 무릎을 깊게 굽히고 팔을 벌려 버틴다 (k = 1 − t/0.18) */
function landHeavyPose(P, pe, at) {
  const k = 1 - clamp(at / LAND.heavyT, 0, 1), e = ease.outQuad(k);
  P.py = -41 + 9 * e; P.lean = 0.035 + 0.35 * e; P.hd = -0.3 * e;
  P.f1x = lerp(5, 11, e); P.f1y = -2.8; P.f2x = lerp(-6.5, -10, e); P.f2y = -2.8; P.t1 = 0; P.t2 = 0.3 * e;
  P.a1 = lerp(HP - 0.26, 0.6, e); P.r1 = 0.9; P.a2 = lerp(HP + 0.22, 2.6, e); P.r2 = 0.9;
}

/** c = {hs 화면 배율, rig 발 자리 기억(없으면 식만), stepPx 박자를 모를 때의 한 걸음} */
export function gaitPose(P, K, anim, p, at, c) {
  if (!P) return;
  const pe = persOf(p), ph = phaseOf(p, at), t = at ?? 0;
  switch (anim) {
    case 'walk': walkPose(P, K, p, pe, ph, c); break;
    case 'sprint': sprintPose(P, K, p, pe, ph, c); break;
    case 'run_start': runStartPose(P, K, p, pe, ph, t, c); break;
    case 'skid': skidPose(P, K, pe, t, p?.fm?.fxDur || SKID.runT, c); break;
    case 'pivot': pivotPose(P, K, p, pe, ph, t, c); break;
    case 'land_heavy': landHeavyPose(P, pe, t); break;
    default: break;
  }
  if (K?.B >= 1.25 && anim === 'land_heavy') { P.f1x += 1.5; P.f2x -= 1.5; }   // 큰 체격은 발을 더 벌린다
}

export function applyFeelOverlay(P, p, rig, dt) {
  const f = p?.feel;
  if (!P || !f || p.ride) return;
  if (typeof f.sq === 'number' && f.sq > 0) {
    let q = f.sq;
    // 착지 충격값(0.84)은 한 프레임에 몸을 눌러 버린다 → 그림은 60Hz 한 프레임에 0.03 까지만 눌린다 (무거운 착지는 빠르게 깊이)
    if (rig) { const s = rig.sqD ?? 1; if (q < s) q = Math.max(q, s - (p.anim === 'land_heavy' ? 4.8 : 1.8) * (dt || 0)); rig.sqD = q; }
    if (q !== 1) P.sq *= q;
  }
  const lean = (f.accLean || 0) * (p.anim === 'skid' || p.anim === 'idle' ? 0.25 : 1) + (f.leanKick || 0) + (p.sprinting ? SPRINT.lean + (p.onGround ? 0 : SPRINT.airLean) : 0);
  if (lean) P.lean += lean;
}
