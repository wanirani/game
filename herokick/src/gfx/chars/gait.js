// src/gfx/chars/gait.js — 걸음의 손질 (ANIM 14장, 그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// ① 저마다 다른 몸가짐(posture): 선수의 이름에서 팔꿈치 · 팔 벌림 · 숙임 · 속도에 따른 걸음의 버릇을 한 번 정한다.
// ② 드리블의 발(Touch): sim 이 공을 치는 틱(core.touch · touchPush)을 앞서 읽어 걸음 박자를 조금 당기거나 늦추고, 앞으로 나오는 발을 그 틱에 공에 댄다.
// ③ 둘러보기(glance): 공에서 먼 선수는 가끔 어깨 너머를 본다.
// sim 은 읽기만 한다. 난수를 쓰지 않고, 프레임마다 새 객체를 만들지 않는다.

import * as THREE from '../three.js';
import { BALANCE as B, getPitch } from '../../data/index.js';

const PI = Math.PI, D2R = PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const u = clamp((x - a) / (b - a || 1), 0, 1); return u * u * (3 - 2 * u); };
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));
const hyp2 = (x, y) => Math.sqrt(x * x + y * y);
const fract = (x) => x - Math.floor(x);

export const GAIT = Object.freeze({
  /** 몸가짐의 폭 (도): 팔 벌림 · 팔꿈치 · 숙임 · 고개, gait = 속도를 이만큼 빠르게/느리게 보고 걸음을 고른다 */
  posture: Object.freeze({ abd: 6, elbow: 11, lean: 3, head: 4, gait: 0.07 }),
  /** 지친 몸 (도): 숙임 · 팔이 처짐 · 고개 */
  weary: Object.freeze({ lean: 9, elbow: 26, head: 10, tau: 0.6 }),
  /** 달리며 도는 몸: 골반을 낮춘다 (다리 길이의 비) — 옆으로 기운 만큼 · 가속과 감속의 크기 (m/s²) */
  low: Object.freeze({ roll: 0.055, acc: 0.045, accAt: Object.freeze([16, 42]), tau: 0.07 }),
  touch: Object.freeze({
    pre: 7, hold: 1.5, post: 8,          // 틱: 닿기 앞 · 붙어 있는 · 뗀 뒤
    phase: 0.75,                         // 왼발이 공에 닿기 좋은 걸음 위상 (오른발은 반 바퀴 뒤)
    cad: Object.freeze([0.91, 1.34]),    // 박자를 당기고 늦추는 한도 (발의 앞뒤 폭도 같은 비로 줄어 쓸리지 않는다)
    across: Object.freeze([0.16, 0.36]), // m: 공이 몸 가운데에서 다른 발 쪽으로 이만큼 넘어가면 놓고, 다른 발을 고른다
    follow: 0.036,                        // 닿는 틱에 공 쪽으로 밀어 넣는 거리 m
    toeIn: 30, toeOut: 46, dip: 16,      // 도: 발등 바깥으로 칠 때 발끝을 안으로 · 안쪽으로 칠 때 밖으로 · 발끝 숙임
    ball: 0.11, boot: 0.034, lift: 0.045,
    reach: 0.13, sink: 0.035,            // 다리가 모자라면 몸을 옮기는 한도 · 골반을 낮추는 만큼 (m)
  }),
  /** 둘러보기: every 틱마다 한 번 len 틱, 공에서 far m 밖일 때, 고개를 angle rad 돌린다 */
  glance: Object.freeze({ every: 250, len: 54, far: Object.freeze([11, 16]), angle: 1.05 }),
});

const DT = B.dribble.touch, PA = B.player.accel;

/** 이름 → 0…1 (버릇마다 다른 씨) */
function hash(s, k) { let h = 2166136261 ^ (k * 16777619); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

/** 선수마다의 몸가짐 (배우가 처음 움직일 때 한 번): 각은 rad */
export function posture(who, id) {
  const P = GAIT.posture, n = String(who || 'p' + id), r = (k) => 2 * hash(n, k) - 1;
  return { abd: P.abd * r(1) * D2R, elbow: P.elbow * r(2) * D2R, lean: P.lean * r(3) * D2R, head: P.head * r(4) * D2R, gait: 1 + P.gait * r(5), look: Math.floor(hash(n, 6) * GAIT.glance.every) };
}

/** 공에서 먼 선수의 둘러보기 → 고개를 더 돌릴 각(rad, + 왼쪽) */
export function glance(p, match, ps, dist) {
  const G = GAIT.glance, w = smoothstep(G.far[0], G.far[1], dist);
  if (w <= 0 || p.hasBall || match.phase !== 'play') return 0;
  const t = match.tick + ps.look, k = Math.floor(t / G.every), u = (t - k * G.every) / G.len;
  if (u >= 1) return 0;
  return w * G.angle * ((k + ps.look) & 1 ? 1 : -1) * smoothstep(0, 0.28, u) * (1 - smoothstep(0.66, 1, u));
}

const PLAN = { x: 0.5, z: 0.5, yaw: 0.5 };
let pitchId = null, decel = 6, grip = 1;       // 이 구장의 공 감속 · 선수 접지
function surface(id) { if (id === pitchId) return; const f = getPitch(id).physics; pitchId = id; decel = f.slideDecel * DT.decelScale; grip = f.traction; }
/** 공 가진 선수의 n 틱 뒤 자리 (sim 의 physics.js planOwner 를 그대로 옮긴 것 — 입력이 그대로라고 본다) */
function planOwner(match, p, n) {
  const pl = match.core.pl[p.id], tvx = pl.tvx, tvz = pl.tvz, tsp = Math.sqrt(tvx * tvx + tvz * tvz), dt = 1 / 60, turn = pl.turn > 0, along = !!pl.alongYaw, still = tsp < 1e-3, m0 = pl.turn * dt, tyaw = pl.tyaw, run = p.sprinting ? p.d.runSpeed : Infinity;
  let x = p.x, z = p.z, vx = p.vx, vz = p.vz, yaw = p.yaw;
  for (let i = 0; i < n; i++) {
    if (turn) { const a = tyaw - yaw, d = a - 2 * PI * Math.floor((a + PI) / (2 * PI)); yaw += d < -m0 ? -m0 : d > m0 ? m0 : d; }
    let tx = tvx, tz = tvz;
    if (along) { tx = Math.sin(yaw) * tsp; tz = Math.cos(yaw) * tsp; }
    const acc = still ? PA.decel : vx * tx + vz * tz < 0 ? PA.brake : Math.sqrt(vx * vx + vz * vz) > run ? PA.sprint : PA.ground;
    const m = acc * grip * dt, ex = tx - vx, ez = tz - vz, e = Math.sqrt(ex * ex + ez * ez);
    if (e <= m || e < 1e-9) { vx = tx; vz = tz; } else { vx += (ex / e) * m; vz += (ez / e) * m; }
    x += vx * dt; z += vz * dt;
  }
  PLAN.x = x; PLAN.z = z; PLAN.yaw = yaw;
}

/** 부르는 쪽(motion.js 의 _loco)이 적는 수 (Touch.update): 인자로 넘기면 부를 때마다 상자가 일곱 개 생긴다 */
export const TK_IN = new Float64Array(7);

/** 드리블의 발: 언제 · 어느 발로 · 공의 어디를. 자리는 몸 기준(x 왼쪽, z 앞, m), 무게 w 는 두 뼈 IK 의 세기 (motion.js 의 _touchFoot) */
export class Touch {
  constructor() {
    this.w = 0.5; this.x = 0.5; this.z = 0.5; this.dir = 0.5; this.cad = 1.5; this.nx = this.nz = 0.5; this.since = 0.5; this.ex = this.ez = 0.5; this.rem = 0.5; this.planAt = this.planR = this.wx = 0.5; this.sx = this.sz = this.sy = 0.5;
    this.res = 0.5; this.rr = false; this.qr = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];      // 고친 몫(허벅지 · 무릎 · 발목)과 그것을 놓는 무게 (letFoot)
    this.reset();
  }

  reset() {
    this.on = false; this.side = 0;                              // +1 왼발 · −1 오른발
    this.w = 0; this.x = 0; this.z = 0; this.dir = 0; this.cad = 1; this.n = -1; this.at = -1e9; this.ex = this.ez = 0; this.since = 1e3; this.rem = 1e3; this.lock = false; this.inn = false; this.wx = 0; this.rel = false;       // wx = 앞뒤 · 좌우 자리의 세기, rel = 공을 보냈다: 발을 땅에 넘긴다
    this.planAt = -1; this.planR = 0; this.sx = this.sz = this.sy = 0; this.ok = false; this.res = 0;
  }

  /** TK_IN = [alpha, 지금 걸음 위상, 한 틱에 나아가는 위상(박자 1), 보이는 몸 방향, 보이는 뿌리 x · z, sim 시간] */
  update(p, match) {
    const core = match.core, b = match.ball;
    const on = !!core && b.owner === p.id && p.hasBall && (p.state === 'move' || p.state === 'idle') && p.grounded !== false && b.y < 0.35 && core.touchPush > 0 && match.phase === 'play';
    if (!on) {
      this.on = false; this.n = -1; this.rem = 1e3; this.cad = 1; this.lock = false; this.at = -1e9;
      if (this.w > 0) this.w = Math.max(0, this.w - TK_IN[6] * 60 / 5);
      this.rel = true;
      return;
    }
    this._own(p, match, core, b);
  }

  /** 공을 모는 한 사람만 */
  _own(p, match, core, b) {
    const T = GAIT.touch, alpha = TK_IN[0], phi = TK_IN[1], rate = TK_IN[2], yaw = TK_IN[3], x = TK_IN[4], z = TK_IN[5], dt = TK_IN[6];
    if (!this.on) { this.on = true; this.n = core.touchN; }
    const now = match.tick - 1 + alpha, c = Math.cos(yaw), s = Math.sin(yaw);
    // 이번 틱에 쳤다: 닿은 자리 = 치기 직전의 공
    if (core.touchN !== this.n) {
      this.n = core.touchN;
      const px = b.tp ? b.x : b.px, pz = b.tp ? b.z : b.pz, dx = px - p.x, dz = pz - p.z, sp = hyp2(b.vx, b.vz);
      this.at = match.tick; this.ex = dx * c - dz * s; this.ez = dx * s + dz * c;
      this.nx = sp > 0.3 ? wrap(Math.atan2(b.vx, b.vz) - yaw) : 0;
      if (!this.lock) this._pick(phi, this.ex);
      this.lock = false;
    }
    // 다음에 칠 때까지 (틱): 계획한 틱, 자리가 어긋났으면 여섯 틱째
    if (this.planAt !== match.tick) {
      this.planAt = match.tick;
      let rem = core.touchPush - core.touch;
      if (rem > 0) {
        surface(match.cfg.pitch); planOwner(match, p, Math.min(60, Math.round(rem)));
        const gap = p.sprinting && p.speed > p.d.runSpeed * 0.9 ? DT.gapSprint : DT.gapRun, sp = hyp2(b.vx, b.vz), a = decel, t = Math.min(rem / 60, sp / a), go = sp > 1e-6 ? t - (0.5 * a * t * t) / sp : 0;
        if (hyp2(PLAN.x + Math.sin(PLAN.yaw) * gap - b.x - b.vx * go, PLAN.z + Math.cos(PLAN.yaw) * gap - b.z - b.vz * go) > DT.fixMiss) rem = Math.min(rem, Math.max(1, DT.fixMinTicks - core.touch));
      }
      this.planR = Math.max(0, rem);
    }
    const since = now - this.at, next = this.planR + 1 - alpha;
    this.since = since; this.rem = next;
    // 무게와 닿을 자리: 방금 친 공을 놓는 중이면 그쪽, 아니면 다음 공
    const after = since < 0 ? smoothstep(-T.pre, -0.5, since) : 1 - smoothstep(T.hold, T.post, since), before = 1 - smoothstep(0.5, T.pre, next);
    const old = after > 0.02 && (since < T.hold + 1 || after >= before);
    let want = 0, tx = this.x, tz = this.z, dir = this.dir;
    if (old) {
      want = after; const f = T.follow + 0.045 * clamp(since, 0, 2); dir = this.nx;
      tx = this.ex + Math.sin(this.nx) * f; tz = this.ez + Math.cos(this.nx) * f;
    } else if (before > 0) {
      want = before;
      const h = next / 60, g = Math.max(0, next - 1) / 60, dx = b.px + (b.x - b.px) * alpha + b.vx * g - x - p.vx * h, dz = b.pz + (b.z - b.pz) * alpha + b.vz * g - z - p.vz * h, back = 0.022 * next - T.follow;
      tx = dx * c - dz * s; tz = dx * s + dz * c - back; dir = 0;
      if (!this.lock || (this.w < 0.2 && -tx * this.side > T.across[0])) { this._pick(phi + rate * this.cad * next, tx); this.lock = true; }
    } else this.lock = false;
    if (this.w < 0.12) this.inn = dir * this.side + 1.2 * tx * this.side < -0.16;     // 공이 다른 발 쪽에 있거나 그쪽으로 보낸다: 안쪽으로
    want *= smoothstep(0.7, 1.6, p.speed || 0) * (1 - smoothstep(0.75, 1.0, hyp2(tx, tz))) * (1 - smoothstep(T.across[0], T.across[1], -tx * this.side));      // 몸 건너편에 멀리 있는 공은 이 발로 뻗지 않는다 (다리가 꼬인다)
    const step = dt * 60;
    this.w += clamp(want - this.w, -step / 6, step / 4.5);
    this.rel = old && since >= T.hold;
    if (!this.rel) this.wx = Math.min(this.w, this.wx + step / 4.5);
    const near = hyp2(tx - this.x, tz - this.z) < 0.09, k = this.w < 0.12 || dt <= 0 ? 1 : 1 - Math.exp(-dt / (near ? 0.016 : 0.045)), kd = this.w < 0.12 || dt <= 0 ? 1 : 1 - Math.exp(-dt / 0.05);      // 멀리 옮길 때(방향을 틀며 공을 감을 때)는 천천히
    this.x += (tx - this.x) * k; this.z += (tz - this.z) * k; this.dir = wrap(this.dir + wrap(dir - this.dir) * kd);
    // 박자: 다음 공에 어느 발이 알맞은 때에 오나
    let cad = 1;
    if (!old && next > 2.5 && rate > 1e-4) {
      const n = rate * next, px = this.x;
      let best = 9;
      for (let i = 0; i < 4; i++) {
        const left = (i & 1) === 0, d = fract((left ? T.phase : T.phase + 0.5) - phi) + (i >> 1), r = d / n;
        if (this.lock && left !== this.side > 0) continue;
        const cost = Math.abs(Math.log(Math.max(0.05, r))) + (px * (left ? 1 : -1) < -0.08 ? 0.12 : 0);
        if (cost < best) { best = cost; cad = r; }
      }
      cad = clamp(cad, T.cad[0], T.cad[1]);
    }
    this.cad += (cad - this.cad) * (dt > 0 ? 1 - Math.exp(-dt / 0.05) : 0);
  }

  /** 앞으로 나오고 있는 발 (공이 옆으로 멀면 그쪽 발) */
  _pick(phi, bx) {
    const L = fract(phi - GAIT.touch.phase + 0.5) - 0.5, R = fract(phi - GAIT.touch.phase) - 0.5;    // 알맞은 때에서 벗어난 위상
    const cl = Math.abs(L) - clamp(bx, -0.25, 0.25) * 0.5, cr = Math.abs(R) + clamp(bx, -0.25, 0.25) * 0.5;
    const s = cl < cr ? 1 : -1;
    if (this.w > 0.25 && this.side !== 0) return;                 // 이미 공에 가 있는 발을 바꾸지 않는다
    this.side = s;
  }
}

const _h = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _o = new THREE.Vector3(), _r = new THREE.Vector3(), _q0 = new THREE.Quaternion(), _b0 = new THREE.Quaternion(), _b1 = new THREE.Quaternion(), _b2 = new THREE.Quaternion();

const WIDTH = new WeakMap();
/** 신발의 바깥 반 너비 (모델 단위 m): 발 뼈를 따라가는 꼭짓점에서 한 번 잰다 (몸을 만들 때, 같은 몸은 한 번) */
export function footWidth(skin, F, E) {
  const g = skin && skin.geometry, A = g && g.attributes; if (!A || !A.skinIndex || !F || !E || !F.bone || !E.bone) return 0.05;
  if (WIDTH.has(g)) return WIDTH.get(g);
  const S = skin.skeleton, iF = S.bones.indexOf(F.bone), iE = S.bones.indexOf(E.bone), m = skin.bindMatrix.elements, L = hyp2(E.pos.x - F.pos.x, E.pos.z - F.pos.z) || 1, fx = (E.pos.x - F.pos.x) / L, fz = (E.pos.z - F.pos.z) / L;
  let w = 0;
  if (iF >= 0 && iE >= 0) for (let i = 0; i < A.position.count; i++) {
    const b = A.skinIndex.getX(i); if ((b !== iF && b !== iE) || A.skinWeight.getX(i) < 0.5) continue;
    const x = A.position.getX(i), y = A.position.getY(i), z = A.position.getZ(i);
    w = Math.max(w, (m[0] * x + m[4] * y + m[8] * z + m[12] - F.pos.x) * fz - (m[2] * x + m[6] * y + m[10] * z + m[14] - F.pos.z) * fx);
  }
  w = clamp(w, 0.04, 0.1); WIDTH.set(g, w);
  return w;
}

/** 신발 바닥의 세 점 (뒤꿈치 · 발볼 · 발끝, 왼발 · 오른발)을 그 뼈의 좌표로: 뼈의 세계 행렬에 바로 곱한다. 몸마다 발 길이가 달라도 비는 거의 같다 */
export function soleOf(skin, RB) {
  if (!skin || !skin.skeleton || !RB || !RB.footL || !RB.toeL || !RB.footR || !RB.toeR) return null;
  const S = skin.skeleton, out = new Float64Array(18), at = (k, b, x, y, z) => { const i = S.bones.indexOf(b.bone); if (i < 0) return false; _h.set(x, y, z).applyMatrix4(S.boneInverses[i]); out[k] = _h.x; out[k + 1] = _h.y; out[k + 2] = _h.z; return true; };
  for (let j = 0; j < 2; j++) {
    const F = RB[j ? 'footR' : 'footL'], E = RB[j ? 'toeR' : 'toeL'], dx = E.pos.x - F.pos.x, dz = E.pos.z - F.pos.z, k = 9 * j;
    if (!at(k, F, F.pos.x - 0.75 * dx, 0.002, F.pos.z - 0.75 * dz) || !at(k + 3, E, E.pos.x, 0, E.pos.z) || !at(k + 6, E, E.pos.x + 0.9 * dx, 0.008, E.pos.z + 0.9 * dz)) return null;
  }
  return out;
}

/** 두 마디까지의 세계 행렬만 새로 (뿌리에서). 온몸을 다시 셈하지 않는다 */
export function legsNow(root, a, b) { const r = root.hkRig; if (r) r.pair(a.hkAt, b.hkAt); else { a.updateWorldMatrix(true, false); b.updateWorldMatrix(true, false); } }

/**
 * 공을 치는 발을 공의 뒤에 댄다 (motion.js 의 post 끝, 공 가진 한 사람만). 발등 바깥 또는 안쪽이 공의 겉면에 닿도록 발목의 자리와 발의 방향을 정하고,
 * 다리가 모자라면 골반을 조금 낮추고 몸을 그쪽으로 옮긴다 — 디딘 발은 제자리에 붙들어 둔다
 */
export function touchFoot(M, K) {
  const T = GAIT.touch, w = smoothstep(0, 1, K.w), right = K.side < 0, f = M.feet[right ? 1 : 0], g = M.feet[right ? 0 : 1], bones = M.rig && M.rig.bones, F = bones && bones[right ? 'footR' : 'footL'], E = bones && bones[right ? 'toeR' : 'toeL'];
  if (w < 0.02 || !F || !E || !f.up || !f.kn || !f.ft || !g.up || !g.kn || !g.ft) return;
  const root = M.actor.root, sc = root.scale.y || 1, R = root.position, sn = Math.sin(M.yawV), cs = Math.cos(M.yawV), s = K.side, d = K.dir;
  _b0.copy(f.up.quaternion); _b1.copy(f.kn.quaternion); _b2.copy(f.ft.quaternion);
  const tl = hyp2(E.pos.x - F.pos.x, E.pos.z - F.pos.z) * sc, ah = F.pos.y * sc, rb = T.ball + T.boot * sc, inn = K.inn, psi = (inn ? T.toeOut : T.toeIn) * D2R;
  const fw = (inn ? 0.95 : 0.9) * rb + Math.cos(psi) * tl * (inn ? 0.7 : 0.85) + 0.45 * (M.solW - 0.045) * sc, ow = (inn ? -0.3 : 0.43) * rb + (inn ? 1 : -1) * Math.sin(psi) * tl * (inn ? 0.7 : 0.85) + (inn ? -0.4 : 1) * (M.solW - 0.04) * sc;
  const sd = Math.sin(d), cd = Math.cos(d), lx = K.x - fw * sd - ow * s * cd, lz = K.z - fw * cd + ow * s * sd;
  _p.set(R.x + cs * lx + sn * lz, R.y + ah + T.lift * sc, R.z - sn * lx + cs * lz);
  // 다리가 닿는가
  legsNow(root, f.toe || f.ft, g.ft);
  _h.setFromMatrixPosition(f.up.matrixWorld); _c.setFromMatrixPosition(f.kn.matrixWorld); _o.setFromMatrixPosition(f.ft.matrixWorld);
  _r.copy(_o);                                                             // 걸음대로의 발 자리 (디딘 발 붙들기까지)
  if (K.rel && K.wx > 0) {                                                 // 공을 보낸 발은 그 자리에 디딘다: 어긋남을 디딘 발 붙들기에 넘긴다 (motion.js 의 _stick)
    const i = right ? 6 : 0; M.sk[i] += (_p.x - _o.x) * K.wx; M.sk[i + 1] += (_p.z - _o.z) * K.wx; _r.x += (_p.x - _o.x) * K.wx; _r.z += (_p.z - _o.z) * K.wx; K.wx = 0;
  }
  _p.set(_r.x + (_p.x - _r.x) * K.wx, _r.y + (_p.y - _r.y) * w, _r.z + (_p.z - _r.z) * K.wx);
  const L = 0.965 * (_h.distanceTo(_c) + _c.distanceTo(_o)), sink = T.sink * sc * w, dv = _h.y - sink - _p.y, hx = _p.x - _h.x, hz = _p.z - _h.z, dh = hyp2(hx, hz), can = Math.sqrt(Math.max(0, L * L - dv * dv)), need = dh > 1e-3 ? (Math.min(Math.max(0, dh - can), T.reach * sc) * w) / dh : 0;
  _c.setFromMatrixPosition(g.ft.matrixWorld);
  const hold = 1 - smoothstep(0.02, 0.1, (_c.y - R.y - ah) / sc);          // 디딘 발은 그 자리
  R.x += hx * need; R.z += hz * need; R.y -= sink;
  legsNow(root, f.ft, g.ft);
  _h.setFromMatrixPosition(g.ft.matrixWorld); _h.lerp(_c, hold); if (_h.y < _c.y) _h.y = _c.y;
  M._solve(g.up, g.kn, g.ft, _h, g.kx);
  M._solve(f.up, f.kn, f.ft, _p, f.kx);
  _q0.copy(f.ft.quaternion);
  M._flatFoot(F, T.dip * D2R, d + (inn ? 1 : -1) * s * psi);
  f.ft.quaternion.slerp(_q0, 1 - w);
  // 숙인 발끝이 땅에 묻히면 그만큼 든다
  f.up.updateMatrixWorld(true);
  const dy = -M._sole(right ? 1 : 0, f.ft.matrixWorld.elements, f.toe.matrixWorld.elements, R.y + sink);
  if (dy > 0.004) { _p.y += dy; M._solve(f.up, f.kn, f.ft, _p, f.kx); }
  K.qr[0].copy(f.up.quaternion).multiply(_b0.invert()); K.qr[1].copy(f.kn.quaternion).multiply(_b1.invert()); K.qr[2].copy(f.ft.quaternion).multiply(_b2.invert());
  K.res = 1; K.rr = right;
}

/** 공에 대고 있던 발을 놓는 틱 */
const LET = 5;
/** 걸음에서 차기 · 기술로 곧바로 넘어간 뒤: 공에 대느라 고쳤던 다리를 한 번에 놓지 않고 몇 틱에 걸쳐 놓는다 (발목이 한 틱에 50° 돌던 것) */
export function letFoot(M, K, dt) {
  K.res -= (dt * 60) / LET; if (K.res <= 0) { K.res = 0; return; }
  const f = M.feet[K.rr ? 1 : 0], w = smoothstep(0, 1, K.res); if (!f.up || !f.kn || !f.ft) { K.res = 0; return; }
  f.up.quaternion.premultiply(_b0.identity().slerp(K.qr[0], w)); f.kn.quaternion.premultiply(_b0.identity().slerp(K.qr[1], w)); f.ft.quaternion.premultiply(_b0.identity().slerp(K.qr[2], w));
}
