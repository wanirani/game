// src/gfx/chars/soft.js — 팔다리의 튐 막이: 뼈가 한 틱에 갑자기 다른 자세로 건너뛰면 몇 틱에 나눠 간다 (그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// _inert 는 클립이 바뀌는 순간만 안다. 그 뒤에 얹는 IK(드리블 발 · 받기 · 디딤발 · 땅)가 켜지고 꺼지는 순간의 튐은 여기서 막는다 (motion.js 의 post 끝).
//   한 틱의 회전 r 이 앞 틱의 회전 W 에서 LIM 보다 더 달라지면 가는 길의 f 만큼만 가고, 못 간 몫(E)은 다음 틱들에 푼다.
//   늘 '앞 자세 → 뜻한 자세' 사이에 있으므로 무릎이 거꾸로 꺾이거나 넘어가 흔들리지 않는다. 공에 닿는 틱의 앞뒤는 건드리지 않는다 (발이 공에 정확히).
// 고를 것이 없는 틱(거의 언제나)에는 읽기만 한다. 프레임마다 새 객체를 만들지 않는다.

export const SOFT = Object.freeze({ leg: 0.58, arm: 0.72, tau: 2.2, free: 2.05, hold: 1.3 });      // leg · arm = 라디안/틱², tau = 못 간 몫을 푸는 틱, free · hold = 닿기 앞 · 뒤로 놓아두는 틱

export class Soft {
  constructor(list) {
    this.b = list; const n = list.length;                                 // [뼈 …] 앞의 여섯은 다리, 나머지는 팔 · 발가락
    this.P = new Float64Array(4 * n); this.W = new Float64Array(3 * n); this.E = new Float64Array(4 * n); this.on = new Uint8Array(n); this.ok = false; this.age = 0;
  }

  reset() { this.ok = false; }

  /** dt = 이 프레임의 초, left = 공에 닿기까지 남은 틱 (닿을 일이 없으면 큰 값). → 1 = 왼다리 · 2 = 오른다리가 뜻한 자세와 다르다 */
  run(dt, left) {
    const n = Math.min(3, dt * 60), g0 = Math.min(2, Math.max(0.75, n)), { b, P, W, E, on } = this, fresh = !this.ok || this.age > 1; this.age = 0; this.ok = true;
    if (fresh) { on.fill(0); W.fill(0); }
    const free = fresh || (left < SOFT.free && left > -SOFT.hold), k = free ? 0 : Math.min(Math.exp(-n / SOFT.tau), left > 0 && left < 1e3 ? (left - 0.5) / (left - 0.5 + n) : 1);
    for (let i = 0; i < b.length; i++) {
      const q = b[i].quaternion, p = 4 * i, w = 3 * i; let x = q._x, y = q._y, z = q._z, c = q._w;
      const tx = x, ty = y, tz = z, tc = c, was = on[i] === 1;
      if (was) {                                                          // 못 간 몫을 얹는다
        const m = n < 0.02 ? 1 : k, ex = E[p] * m, ey = E[p + 1] * m, ez = E[p + 2] * m, l = ex * ex + ey * ey + ez * ez;
        if (l < 1e-6) on[i] = 0;
        else { const ew = Math.sqrt(Math.max(0, 1 - l)); x = ew * tx + ex * tc + ey * tz - ez * ty; y = ew * ty - ex * tz + ey * tc + ez * tx; z = ew * tz + ex * ty - ey * tx + ez * tc; c = ew * tc - ex * tx - ey * ty - ez * tz; E[p] = ex; E[p + 1] = ey; E[p + 2] = ez; }
      }
      if (n < 0.02) { if (on[i]) q.set(x, y, z, c); if (fresh) { P[p] = x; P[p + 1] = y; P[p + 2] = z; P[p + 3] = c; } continue; }      // 멈춘 화면
      if (!fresh) {
        const a = P[p], d = P[p + 1], e = P[p + 2], g = P[p + 3];
        let rx = x * g - c * a - y * e + z * d, ry = y * g - c * d - z * a + x * e, rz = z * g - c * e - x * d + y * a, rw = c * g + x * a + y * d + z * e; if (rw < 0) { rx = -rx; ry = -ry; rz = -rz; rw = -rw; }
        const ss = rx * rx + ry * ry + rz * rz, near = ss < 0.03, s = near ? 0 : Math.sqrt(ss), u = near ? 2 * (1 + ss / 6 * (1 + 0.45 * ss)) / n : 2 * Math.atan2(s, rw) / (s * n); rx *= u; ry *= u; rz *= u;      // 한 틱의 회전 벡터
        const L = (i < 6 ? SOFT.leg : SOFT.arm) * g0, wx = W[w], wy = W[w + 1], wz = W[w + 2], dx = rx - wx, dy = ry - wy, dz = rz - wz;
        if (!free && dx * dx + dy * dy + dz * dz > L * L) {
          const r2 = rx * rx + ry * ry + rz * rz, rw1 = rx * wx + ry * wy + rz * wz, D = rw1 * rw1 - r2 * (wx * wx + wy * wy + wz * wz - L * L), f = r2 > 1e-9 ? Math.min(1, Math.max(0, (rw1 + (D > 0 ? Math.sqrt(D) : 0)) / r2)) : 1;
          if (f < 0.999) {
            const r1 = Math.sqrt(r2) || 1e-9, h = 0.5 * f * r1 * n, sh = Math.sin(h) / r1, vx = rx * sh, vy = ry * sh, vz = rz * sh, vw = Math.cos(h);
            x = vw * a + vx * g + vy * e - vz * d; y = vw * d - vx * e + vy * g + vz * a; z = vw * e + vx * d - vy * a + vz * g; c = vw * g - vx * a - vy * d - vz * e;
            let ex = x * tc - c * tx - y * tz + z * ty, ey = y * tc - c * ty - z * tx + x * tz, ez = z * tc - c * tz - x * ty + y * tx; const ew = c * tc + x * tx + y * ty + z * tz; if (ew < 0) { ex = -ex; ey = -ey; ez = -ez; }
            E[p] = ex; E[p + 1] = ey; E[p + 2] = ez; on[i] = 1; rx *= f; ry *= f; rz *= f;
          }
        }
        W[w] = rx; W[w + 1] = ry; W[w + 2] = rz;
      }
      if (on[i]) q.set(x, y, z, c);
      P[p] = x; P[p + 1] = y; P[p + 2] = z; P[p + 3] = c;
    }
    return (on[0] | on[1] | on[2]) + 2 * (on[3] | on[4] | on[5]);
  }
}
