// src/gfx/chars/shoulder.js — 어깨: 팔을 덜 따라 도는 관절(일반 선수)과 팔을 따라가는 어깨뼈(모든 배우). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// ① 절반 관절: 어깨뼈와 위팔이 130° 벌어지면 두 뼈 사이의 옷은 납작하게 접힌다. 일반 선수의 뼈대에는 어깨마다 관절 하나(LeftArmHalf · RightArmHalf)가 더 있다: 위팔이 흔든 만큼의 3/4, 비튼 만큼의 1/2 을 돌고,
//    팔이 오를수록 부푼다(살이 어깨 위로 뭉친다). 클립도 동작 층도 모르는 뼈다: 행렬을 셈하는 자리(rigfast.js, 또는 three 의 updateMatrix)가 위팔에서 바로 얻는다. 그래서 누가 팔을 돌려도 한 그림도 어긋나지 않는다. 옷의 점이 이 관절을 얼마나 따르는지는 tools/blender/generic_player_shoulder.py
// ② 어깨뼈: 사람의 팔은 어깨뼈와 함께 오른다. 클립의 넷 중 하나는 팔만 들고, 스타일의 자세는 위팔만 돌린다. 자세가 다 섞인 뒤 팔이 뻗은 쪽을 보고 모자란 만큼만 어깨뼈를 올리고 내민다(당긴다). 사람보다 높이 솟은 것은 내린다.
//    팔의 방향은 그대로 두므로 어깨가 오른 만큼 팔이 따라 옮겨 가고, 손이 얼굴 · 머리 · 허리 · 무릎에 닿는 팔은 손의 자리를 지킨다. 시각을 모르는 셈이다: 이어지는 자세면 어깨도 이어진다.
// ③ 팔의 끝: 위팔이 사람의 어깨가 갈 수 있는 것보다 등 뒤로 가면 거기서 멈추고(늘), 달리기 · 서기 · 모으기에서는 팔꿈치가 어깨 위로 오르지 않게 누른다(calm). 한 그림에 갑자기 꺾인 위팔은 두세 그림에 나누어 간다(dt).

import * as THREE from '../three.js';

/** 팔이 결코 가지 않는 쪽(몸속 · 등 뒤)의 반대. 돌림을 흔듦과 비틂으로 가르는 기준이다: 이 반대쪽에서만 끊긴다 */
const REF = [0.9315, 0.2329, 0.2794];

/** 절반 관절 b 를 위팔 arm(같은 부모, 같은 자리)에 맨다. 쉬는 자세의 회전은 모두 0, fore = 아래팔 (위팔이 뻗은 쪽을 안다) */
export function tieHalf(b, arm, fore) {
  const p = fore.position, l = Math.hypot(p.x, p.y, p.z), s = p.x < 0 ? -1 : 1, x = p.x / l, y = p.y / l, z = p.z / l, rx = s * REF[0], ry = REF[1], rz = REF[2];
  const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x, w = 1 + rx * x + ry * y + rz * z, n = Math.sqrt(cx * cx + cy * cy + cz * cz + w * w);
  b.hkHalf = { q: arm.quaternion, x, y, z, rx, ry, rz, ax: -cx / n, ay: -cy / n, az: -cz / n, aw: w / n };      // a = 기준 → 쉬는 팔의 돌림의 거꾸로
  b.hkLoose = true;                                       // rigfast.js: 줄에서 따로 셈한다
  b.updateMatrix = function () { this.scale.setScalar(halfTurn(this.hkHalf, this.quaternion)); THREE.Bone.prototype.updateMatrix.call(this); };
}

/** 부풂: 팔이 늘어뜨린 쪽에서 벌어진 만큼 (어깨뼈의 자리에서 팔의 위아래 -1 … 1). 배 = 1 + SWELL · (0 … 1). 팔이 비틀린 만큼도 조금 (WRING): 소매가 빨래처럼 짜여 가늘어지지 않는다 */
const SWELL = 0.5, WRING = 0.9;

/** 위팔의 회전 → 절반 관절의 회전 (out), 돌려주는 값은 크기. 흔듦(팔이 뻗은 쪽이 옮겨 간 만큼)은 3/4, 비틂은 110° 까지 절반이고 180° 로 가며 0 이 된다 (한 바퀴의 이음매에서 어깨가 튀지 않게) */
export function halfTurn(h, out) {
  const q = h.q, x = q._x, y = q._y, z = q._z, w = q._w, X = h.x, Y = h.y, Z = h.z;
  let tx = 2 * (y * Z - z * Y), ty = 2 * (z * X - x * Z), tz = 2 * (x * Y - y * X);
  const dx = X + w * tx + y * tz - z * ty, dy = Y + w * ty + z * tx - x * tz, dz = Z + w * tz + x * ty - y * tx;      // 지금 팔이 뻗은 쪽
  let bx = h.ry * dz - h.rz * dy, by = h.rz * dx - h.rx * dz, bz = h.rx * dy - h.ry * dx, bw = 1 + h.rx * dx + h.ry * dy + h.rz * dz;
  if (bw < 1e-4) bw = 1e-4;
  let n = 1 / Math.sqrt(bx * bx + by * by + bz * bz + bw * bw); bx *= n; by *= n; bz *= n; bw *= n;
  const ax = h.ax, ay = h.ay, az = h.az, aw = h.aw;
  let fx = bw * ax + bx * aw + by * az - bz * ay, fy = bw * ay - bx * az + by * aw + bz * ax, fz = bw * az + bx * ay - by * ax + bz * aw, fw = bw * aw - bx * ax - by * ay - bz * az;      // 흔듦 전부
  tx = fw * x - fx * w - fy * z + fz * y; ty = fw * y + fx * z - fy * w - fz * x; tz = fw * z - fx * y + fy * x - fz * w; let c = fw * w + fx * x + fy * y + fz * z;      // 남은 것 = 비틂
  let s = tx * X + ty * Y + tz * Z; if (c < 0) { c = -c; s = -s; }
  const g = c < 0.574 ? c * c * 3.035 : 1, t = c < 0.574 ? 0.426 : 1 - c; s *= g; c += 1;
  n = 1 / Math.sqrt(s * s + c * c); s *= n; c *= n;
  // 절반 = (흔듦 + 1) 을 고른 것, 3/4 = (절반 + 흔듦) 을 고른 것 = 흔듦 · (1 + n) + n
  n = 1 / Math.sqrt(2 + 2 * fw); fw = fw * (1 + n) + n; fx *= 1 + n; fy *= 1 + n; fz *= 1 + n; n = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz + fw * fw); fx *= n; fy *= n; fz *= n; fw *= n;
  tx = X * s; ty = Y * s; tz = Z * s;
  out._x = fw * tx + fx * c + fy * tz - fz * ty; out._y = fw * ty - fx * tz + fy * c + fz * tx; out._z = fw * tz + fx * ty - fy * tx + fz * c; out._w = fw * c - fx * tx - fy * ty - fz * tz;
  const u = dy <= -0.9 ? 0 : dy >= 0.6 ? 1 : (dy + 0.9) / 1.5; return (1 + SWELL * u * u * (3 - 2 * u)) * (1 + WRING * t);
}

const D2R = Math.PI / 180;
/** 팔이 from 도를 넘으면 도마다 rate, 많아야 top (soft = 움직이기 시작하는 곳을 둥글게). 클립이 max 도보다 높이 올린 어깨뼈는 거기까지 내린다 (사람은 30 ~ 40도. 필살의 몇 동작은 60도를 넘어 어깨가 얼굴을 덮었다). shrug = 클립이 사람보다 이만큼(도) 넘게 으쓱하면 그 너머는 많아야 이만큼 더 (목이 어깨에 묻히지 않게). fwd = 팔이 똑바로 앞 · 뒤일 때 내밀고 당기는 도, over = 가슴을 가로지르는 팔이 더 내미는 도. 손을 붙드는 때: 팔꿈치가 bend 만큼 굽었고, 팔이 low 보다 낮거나 손이 머리(head m) · 몸통(body m) 가까이 있을 때 — 허공의 손은 어깨를 따라 옮겨 간다. hero = 영웅의 몫 */
export const GIRDLE = Object.freeze({ from: 28, rate: 0.235, soft: 8, top: 30, max: 38, shrug: 6, fwd: 18, back: 15, over: 8, bend: Object.freeze([18, 58]), low: Object.freeze([60, 90]), head: Object.freeze([0.27, 0.42]), body: Object.freeze([0.2, 0.32]), hero: 0.6 });
/** 팔의 끝 (도): back = 등 뒤로 갈 수 있는 각은 60, 45, 30 …(backOf), 그 soft 앞에서부터 부드럽게 · high = 팔을 드는 동작이 아닐 때 위팔이 멈추는 각, 그 soft 앞에서부터 · jump = 한 틱(1/60초)에 위팔의 빠르기가 바뀔 수 있는 각 (자세에 와서 멈추는 것은 늦추지 않는다) */
export const REACH = Object.freeze({ back: 8, high: 98, soft: 13, jump: 17 });
/** 팔을 lift 도 든 사람이 위팔을 등 뒤로 보낼 수 있는 각 */
const backOf = (lift) => (lift < 60 ? 60 : lift < 90 ? 60 - (lift - 60) * 0.7333 : lift < 120 ? 38 - (lift - 90) * 0.2667 : 30);

/** 배우 하나의 두 어깨. rig = readRig 의 뼈대, share = 몫 (0…1) */
export class Girdle {
  constructor(rig, share = 1) {
    this.share = share; this.k = rig ? rig.hipY / 1.05 : 1;
    this.hands = false;      // 골키퍼: 클립이 으쓱하며 뻗은 만큼 손이 공에 가 있다. 그 어깨는 max 까지만 내린다
    this.neck = rig && rig.bones.neck ? rig.bones.neck.bone : null; this.head = rig && rig.bones.head ? rig.bones.head.bone : null;
    this.side = ['L', 'R'].map((k, i) => {
      const B = rig && rig.bones, S = B && B['shoulder' + k], A = B && B['arm' + k], F = B && B['forearm' + k], H = B && B['hand' + k];
      if (!S || !A || !F || !H || A.bone.parent !== S.bone || F.bone.parent !== A.bone || H.bone.parent !== F.bone) return null;
      const X = S.ax, p = A.bone.position, e = new Float64Array(3); rot(S.Lrest, p.x, p.y, p.z, e);
      const s = i ? -1 : 1, x = s * (e[0] * X[0] + e[1] * X[1] + e[2] * X[2]), y = e[0] * X[3] + e[1] * X[4] + e[2] * X[5], z = e[0] * X[6] + e[1] * X[7] + e[2] * X[8];
      return { s, X, bone: [S.bone, A.bone, F.bone, H.bone], pa: p, pf: F.bone.position, ph: H.bone.position, ps: S.bone.position, up0: Math.atan2(y, Math.hypot(x, z)), fw0: Math.atan2(z, x), was: new Float64Array(16), out: new Float64Array(16).fill(9), n: 0, last: new Float64Array(8) };
    });
  }

  /** 이번 그림의 자세에. hold = 1 이면 편 팔도 손의 자리를 지킨다 (고삐). calm = 팔을 드는 동작이 아닌 만큼 (0 … 1). dt = 앞 그림에서 이어진 시간(초), 0 이면 이어지지 않는다 */
  run(hold = 0, calm = 0, dt = 0) {
    if (dt > 0) { const u = dt * 60; this.cj = Math.cos(0.5 * D2R * REACH.jump * (u < 0.5 ? 0.35 : u * Math.sqrt(u))); }
    for (let i = 0; i < 2; i++) if (this.side[i]) this._one(this.side[i], hold, calm, dt > 0);
  }

  /** 위팔(q, 어깨뼈의 자리)이 앞 두 그림의 빠르기에서 한 그림에 너무 크게 꺾이면, 갈 수 있는 데까지만 간다: 다음 그림이 이어서 따라잡는다. 늘 지금 자세를 향해 가고 결코 지나치지 않는다 (옛 빠르기로 밀면 멈추고 되돌아가는 팔이 자세를 지나 머리 위로 넘어갔다): 갑자기 되돌아가는 팔은 한 그림 멈칫한 뒤 되돌아간다 */
  _smooth(d, q, on) {
    const L = d.last;
    if (!on) { d.n = 0; return; }
    if (d.n > 1) {
      // 오던 길 = 앞 그림 · (그 앞 그림)⁻¹, 거기에 앞 그림을 곱하면 같은 빠르기로 더 간 자리
      const ax = L[0], ay = L[1], az = L[2], aw = L[3], bx = -L[4], by = -L[5], bz = -L[6], bw = L[7];
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const p = (w * ax + x * aw + y * az - z * ay) * q._x + (w * ay - x * az + y * aw + z * ax) * q._y + (w * az + x * ay - y * ax + z * aw) * q._z + (w * aw - x * ax - y * ay - z * az) * q._w;
      if (p < this.cj && -p < this.cj) {
        let c = ax * q._x + ay * q._y + az * q._z + aw * q._w; const g = c < 0 ? -1 : 1; c *= g;
        const t = Math.acos(c > 1 ? 1 : c), s = Math.sin(t), l = Math.sqrt(x * x + y * y + z * z);      // t = 앞 그림에서 지금 자세까지 남은 길 (각은 모두 반각)
        if (s > 1e-5) {
          // 오던 빠르기 가운데 갈 길 q · (앞 그림)⁻¹ 쪽의 몫 (되돌아가면 음수) + jump = 이번 그림에 갈 수 있는 만큼
          const v = l > 1e-6 ? Math.atan2(l, w < 0 ? -w : w) * (w < 0 ? -g : g) * (x * (q._x * aw - q._w * ax - q._y * az + q._z * ay) + y * (q._y * aw - q._w * ay - q._z * ax + q._x * az) + z * (q._z * aw - q._w * az - q._x * ay + q._y * ax)) / (l * s) : 0;
          let m = Math.acos(this.cj) + v; if (m < 0) m = 0;
          if (t > m) { const a = Math.sin(t - m) / s, b = g * Math.sin(m) / s; q._x = a * ax + b * q._x; q._y = a * ay + b * q._y; q._z = a * az + b * q._z; q._w = a * aw + b * q._w; }
        }
      }
    }
    L[4] = L[0]; L[5] = L[1]; L[6] = L[2]; L[7] = L[3]; L[0] = q._x; L[1] = q._y; L[2] = q._z; L[3] = q._w; if (d.n < 2) d.n++;
  }

  /** 손이 몸에 닿아 있나 (0 … 1): 낮은 팔이거나, 손이 머리 · 몸통 가까이 (가슴 마디의 좌표, 손바닥까지는 손목에서 한 뼘) */
  _near(d, lift) {
    const G = GIRDLE, X = d.X, u = this.k; let n = 1 - ease(G.low[0], G.low[1], lift);
    if (n >= 1) return 1;
    const x = d.ps.x + E[0] + U[0] + W[0] * 1.3, y = d.ps.y + E[1] + U[1] + W[1] * 1.3, z = d.ps.z + E[2] + U[2] + W[2] * 1.3;      // 손바닥
    if (this.head && this.head.parent === this.neck) {
      const N = this.neck, P = this.head.position; mul(N.quaternion, this.head.quaternion, QH); rot(N.quaternion, P.x, P.y, P.z, V);
      const hx = N.position.x + V[0] - x, hy = N.position.y + V[1] - y, hz = N.position.z + V[2] - z, up = 0.1 * u;      // 머리 마디에서 한 뼘 위가 머리의 가운데 (몸의 위쪽은 X 의 둘째 줄)
      n = Math.max(n, 1 - ease(G.head[0], G.head[1], Math.sqrt((hx + X[3] * up) ** 2 + (hy + X[4] * up) ** 2 + (hz + X[5] * up) ** 2) / u));
    }
    const a = x * X[0] + y * X[1] + z * X[2], b = x * X[6] + y * X[7] + z * X[8], c = x * X[3] + y * X[4] + z * X[5];
    return Math.max(n, (1 - ease(G.body[0], G.body[1], Math.sqrt(a * a * 0.7 + b * b) / u)) * (1 - ease(0.2, 0.3, c / u)));
  }

  /** 팔이 뻗은 쪽(바깥 dx · 앞 dz, 든 각 lift)을 보고 어깨뼈가 더 돌 몫 → R, 돌려주는 값은 그 각. E = 어깨뼈에서 위팔까지. w = 몫, late = 올리기만 한다 */
  _owe(d, lift, dx, dz, w, late) {
    const G = GIRDLE, X = d.X, s = d.s;
    const a = lift - G.from, up = a > 0 ? Math.min(G.top, G.rate * a * a / (a + G.soft)) : 0;
    const fw = (dz > 0 ? G.fwd : G.back) * dz + (dx < 0 && dz > 0 ? -dx * dz * 2 * G.over : 0);
    const ex = s * (E[0] * X[0] + E[1] * X[1] + E[2] * X[2]), ey = E[0] * X[3] + E[1] * X[4] + E[2] * X[5], ez = E[0] * X[6] + E[1] * X[7] + E[2] * X[8];
    const hu = (Math.atan2(ey, Math.sqrt(ex * ex + ez * ez)) - d.up0) / D2R, hf = (Math.atan2(ez, ex) - d.fw0) / D2R;      // 클립이 이미 올리고 내민 도
    let r = up - hu; r = r < 0 ? 0 : r > 4 * up ? 4 * up : r;
    let f = fw - hf; f = fw > 0 ? (f < 0 ? 0 : f > 1.4 * fw ? 1.4 * fw : f) : (f > 0 ? 0 : f < 1.4 * fw ? 1.4 * fw : f);
    const e = hu - up;      // 클립이 사람보다 더 으쓱한 도: shrug 까지는 그대로, 그 위로는 그만큼만 더 (팔짱 · 안기에서 목이 어깨에 묻히지 않게)
    r = e > G.shrug && !this.hands ? Math.min(G.max, up + G.shrug * (2 - Math.exp(1 - e / G.shrug))) - hu : hu > G.max ? G.max - hu : hu < 0 ? Math.min(r, this.share * up - hu) : r * this.share;      // 클립이 어깨를 쉬는 자리보다 떨어뜨린 채 팔을 들면 떨어진 만큼은 몫 없이 되돌린다
    if (late && r < 0) r = 0;
    r *= D2R * s * w; f *= -this.share * D2R * s * w;
    const n = Math.sqrt(r * r + f * f);
    if (n > 1e-5) { const h = Math.sin(0.5 * n) / n; R._x = (X[3] * f + X[6] * r) * h; R._y = (X[4] * f + X[7] * r) * h; R._z = (X[5] * f + X[8] * r) * h; R._w = Math.cos(0.5 * n); }
    return n;
  }

  /**
   * 자세를 다 잡은 뒤에 팔이 또 옮겨 갔다 (안는 두 사람: embrace.js 가 손을 상대의 등에 얹는다). run 이 본 팔은 낮았고 지금의 팔은 높다: 지금 뻗은 쪽을 보고 모자란 어깨뼈만 w (0 … 1) 만큼 더 올린다.
   * i = 0 왼 · 1 오른. true 면 어깨가 옮겨 갔으니 부른 쪽이 손을 제자리에 다시 놓는다. 더한 것은 out 에 적어 다음 그림에 되돌린다
   */
  late(i, w) {
    const d = this.side[i]; if (!d) return false;
    const S = d.bone[0].quaternion, X = d.X, s = d.s;
    mul(S, d.bone[1].quaternion, QA); rot(S, d.pa.x, d.pa.y, d.pa.z, E); rot(QA, d.pf.x, d.pf.y, d.pf.z, U);
    const l = Math.sqrt(U[0] * U[0] + U[1] * U[1] + U[2] * U[2]) || 1, dy = (U[0] * X[3] + U[1] * X[4] + U[2] * X[5]) / l;
    if (this._owe(d, Math.acos(dy < -1 ? 1 : dy > 1 ? -1 : -dy) / D2R, s * (U[0] * X[0] + U[1] * X[1] + U[2] * X[2]) / l, (U[0] * X[6] + U[1] * X[7] + U[2] * X[8]) / l, w, true) <= 1e-5) return false;
    mul(R, S, S); const o = d.out; o[0] = S._x; o[1] = S._y; o[2] = S._z; o[3] = S._w; return true;
  }

  _one(d, hold, calm, on) {
    const B = d.bone, was = d.was, out = d.out, G = GIRDLE;
    // 믹서가 새로 쓰지 않은 뼈(그 클립에 줄이 없다)는 지난 그림에 우리가 쓴 값 그대로다: 더하기 전으로 되돌린다
    for (let j = 0; j < 4; j++) {
      const q = B[j].quaternion, o = 4 * j;
      if (q._x === out[o] && q._y === out[o + 1] && q._z === out[o + 2] && q._w === out[o + 3]) { q._x = was[o]; q._y = was[o + 1]; q._z = was[o + 2]; q._w = was[o + 3]; }
      else { was[o] = q._x; was[o + 1] = q._y; was[o + 2] = q._z; was[o + 3] = q._w; }
    }
    const S = B[0].quaternion, A = B[1].quaternion, F = B[2].quaternion, H = B[3].quaternion, X = d.X, s = d.s;
    this._smooth(d, A, on);
    mul(S, A, QA); rot(S, d.pa.x, d.pa.y, d.pa.z, E); rot(QA, d.pf.x, d.pf.y, d.pf.z, U);
    const l1 = Math.sqrt(U[0] * U[0] + U[1] * U[1] + U[2] * U[2]) || 1;
    let dx = s * (U[0] * X[0] + U[1] * X[1] + U[2] * X[2]) / l1, dy = (U[0] * X[3] + U[1] * X[4] + U[2] * X[5]) / l1, dz = (U[0] * X[6] + U[1] * X[7] + U[2] * X[8]) / l1;      // 위팔: 바깥 · 위 · 앞 (가슴의 좌표)
    let lift = Math.acos(dy < -1 ? 1 : dy > 1 ? -1 : -dy) / D2R;
    if (hold < 1) {
      const K = REACH, b = -dz > 0.4 ? Math.asin(dz < -1 ? 1 : -dz) / D2R - backOf(lift) + K.back : 0, h = calm > 0 ? lift - K.high + K.soft : 0;
      if (b > 0 || h > 0) {
        const ox = dx, oy = dy, oz = dz;
        if (h > 0) { const v = lift + (K.high - K.soft * Math.exp(-h / K.soft) - lift) * calm, g = Math.sin(v * D2R) / Math.max(1e-3, Math.sqrt(dx * dx + dz * dz)); dx *= g; dz *= g; dy = -Math.cos(v * D2R); lift = v; }
        if (b > 0) { const v = Math.asin(-dz > 1 ? 1 : -dz), m = Math.min(v, (backOf(lift) + 2 - (K.back + 2) * Math.exp(-b / (K.back + 2))) * D2R), g = Math.cos(m) / Math.max(1e-3, Math.cos(v)); dx *= g; dy *= g; dz = -Math.sin(m); lift = Math.acos(dy < -1 ? 1 : dy > 1 ? -1 : -dy) / D2R; }
        // 가슴의 좌표 → 뼈의 좌표 (X 의 줄이 가슴의 바깥 · 위 · 앞)
        const ux = s * ox, nx = s * dx; turnTo(ux * X[0] + oy * X[3] + oz * X[6], ux * X[1] + oy * X[4] + oz * X[7], ux * X[2] + oy * X[5] + oz * X[8], nx * X[0] + dy * X[3] + dz * X[6], nx * X[1] + dy * X[4] + dz * X[7], nx * X[2] + dy * X[5] + dz * X[8], T);
        mul(T, QA, QA); back(S, QA, A); rot(QA, d.pf.x, d.pf.y, d.pf.z, U);
      }
    }
    const n = this._owe(d, lift, dx, dz, 1, false);
    if (n > 1e-5) {
      mul(QA, F, QF); rot(QF, d.ph.x, d.ph.y, d.ph.z, W); mul(R, S, S);
      const l2 = Math.sqrt(W[0] * W[0] + W[1] * W[1] + W[2] * W[2]) || 1, cb = (U[0] * W[0] + U[1] * W[1] + U[2] * W[2]) / (l1 * l2), b0 = Math.acos(cb > 1 ? 1 : cb < -1 ? -1 : cb);
      let k = (b0 / D2R - G.bend[0]) / (G.bend[1] - G.bend[0]); k = k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k); if (k > 0) k *= this._near(d, lift); if (hold > k) k = hold;
      let nx = U[1] * W[2] - U[2] * W[1], ny = U[2] * W[0] - U[0] * W[2], nz = U[0] * W[1] - U[1] * W[0]; const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (k > 1e-3 && nl > 1e-6) {
        mul(QF, H, QH); rot(R, E[0], E[1], E[2], V);
        const tx = U[0] + W[0] - k * (V[0] - E[0]), ty = U[1] + W[1] - k * (V[1] - E[1]), tz = U[2] + W[2] - k * (V[2] - E[2]);      // 새 어깨에서 손까지
        const D = Math.min(Math.sqrt(tx * tx + ty * ty + tz * tz), (l1 + l2) * 0.9985), c1 = (D * D - l1 * l1 - l2 * l2) / (2 * l1 * l2), t = 0.5 * (Math.acos(c1 > 1 ? 1 : c1 < -1 ? -1 : c1) - b0), st = Math.sin(t) / nl;
        T._x = nx * st; T._y = ny * st; T._z = nz * st; T._w = Math.cos(t);
        mul(T, QF, QF); rot(T, W[0], W[1], W[2], W);
        turnTo(U[0] + W[0], U[1] + W[1], U[2] + W[2], tx, ty, tz, T);
        mul(T, QA, QA); mul(T, QF, QF); back(QA, QF, F); back(QF, QH, H);
      }
      back(S, QA, A);
    }
    for (let j = 0; j < 4; j++) { const q = B[j].quaternion, o = 4 * j; out[o] = q._x; out[o + 1] = q._y; out[o + 2] = q._z; out[o + 3] = q._w; }
  }
}

const QA = new THREE.Quaternion(), QF = new THREE.Quaternion(), QH = new THREE.Quaternion(), R = new THREE.Quaternion(), T = new THREE.Quaternion(), E = new Float64Array(3), U = new Float64Array(3), W = new Float64Array(3), V = new Float64Array(3);
const ease = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
/** o = a · b */
function mul(a, b, o) {
  const x = a._x, y = a._y, z = a._z, w = a._w, X = b._x, Y = b._y, Z = b._z, q = b._w;
  o._x = x * q + w * X + y * Z - z * Y; o._y = y * q + w * Y + z * X - x * Z; o._z = z * q + w * Z + x * Y - y * X; o._w = w * q - x * X - y * Y - z * Z;
}
/** o = a⁻¹ · b */
function back(a, b, o) {
  const x = -a._x, y = -a._y, z = -a._z, w = a._w, X = b._x, Y = b._y, Z = b._z, q = b._w;
  o._x = x * q + w * X + y * Z - z * Y; o._y = y * q + w * Y + z * X - x * Z; o._z = z * q + w * Z + x * Y - y * X; o._w = w * q - x * X - y * Y - z * Z;
}
/** 자리 (x, y, z) 를 q 로 돌린다 */
function rot(q, x, y, z, o) {
  const a = q._x, b = q._y, c = q._z, w = q._w, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx;
}
/** a 쪽을 b 쪽으로 돌리는 가장 짧은 회전 */
function turnTo(ax, ay, az, bx, by, bz, o) {
  const m = Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)) || 1, x = (ay * bz - az * by) / m, y = (az * bx - ax * bz) / m, z = (ax * by - ay * bx) / m, w = Math.max(1e-6, 1 + (ax * bx + ay * by + az * bz) / m), n = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  o._x = x * n; o._y = y * n; o._z = z * n; o._w = w * n;
}
