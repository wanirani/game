// v2g sight - what really stands between the talk's camera and the people (stagecam.js _search asks; docs/v2/ENGINE_API.md 8).
// The boxes of a place know nothing of a railing's bars, a bell's beams, the top of a low wall: here the world's own triangles near the two are drawn into a small picture of depths
// (84 pixels wide, no GPU) as a candidate camera would see them, and it is counted how much of the head, the breast, the hips and the legs lies behind something.
// gather() once when a talk moves to another spot, look() a few times when a picture is chosen. Never per frame.
const W = 84, H = 84, VS = 7;   // VS: floats of a vertex (28 bytes: position, uv, colour, extra)

export class Sight {
  constructor(sc) {
    this.sc = sc; this.T = new Float32Array(9 * 4096); this.F = new Uint8Array(4096); this.n = 0; this.x = 1e9; this.z = 1e9; this.r = 0.5; this.nMesh = -1;
    this.D = new Float32Array(W * H); this.K = new Uint8Array(W * H); this.P = new Float64Array(24); this.Q = new Float64Array(24);
    this.head = new Float64Array(2); this.chest = new Float64Array(2); this.hips = new Float64Array(2); this.legs = new Float64Array(2);   // share of each part that is behind something: [he who speaks, he who listens]
    this.clut = 0.5; this.far = 0.5; this.floor = 0.5; this.cut = 0.5;   // clut: share of the free picture filled by near things · far: the depth of the farthest thing that covers · floor: where the ground begins in the picture · cut: share of the picture that the near plane slices
    this.rows = H; this.looks = 0; this.ms = 0.5; this.gms = 0.5;
  }
  /** the triangles within r of (x, z), up to y1; nothing is done while the talk stays where it was */
  gather(x, z, y, r = 520) {
    const L = this.sc.glr?.meshList ?? []; if (Math.abs(x - this.x) + Math.abs(z - this.z) < 60 && L.length === this.nMesh && this.n > 0) return;
    const t0 = performance.now(); this.x = x; this.z = z; this.r = r; this.nMesh = L.length; let n = 0; const x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r, y1 = y + 420;
    for (let i = 0; i < L.length; i++) {
      const m = L[i], d = m.data; if (!d || !m.count) continue; const buf = d.buffer ?? d, off = d.byteOffset ?? 0, f = new Float32Array(buf, off, m.count * VS), u = new Uint8Array(buf, off, m.count * VS * 4);
      for (let v = 0; v < m.count; v += 3) {
        const a = v * VS, b = a + VS, c = b + VS, ax = f[a], bx = f[b], cx = f[c]; if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1)) continue;
        const az = f[a + 2], bz = f[b + 2], cz = f[c + 2]; if ((az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) continue;
        const ay = f[a + 1], by = f[b + 1], cy = f[c + 1]; if ((ay > y1 && by > y1 && cy > y1) || u[a * 4 + 24] < 100) continue;   // (light that is added hides nobody)
        if (n * 9 + 9 > this.T.length) { const t = new Float32Array(this.T.length * 2); t.set(this.T); this.T = t; const q = new Uint8Array(this.F.length * 2); q.set(this.F); this.F = q; }
        const T = this.T, k = n * 9; T[k] = ax; T[k + 1] = ay; T[k + 2] = az; T[k + 3] = bx; T[k + 4] = by; T[k + 5] = bz; T[k + 6] = cx; T[k + 7] = cy; T[k + 8] = cz;
        const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        this.F[n++] = ny * ny > 0.72 * (nx * nx + ny * ny + nz * nz) && Math.max(ay, by, cy) < y + 12 ? 1 : 0;   // 1 = ground
      }
    }
    this.n = n; this.gms = performance.now() - t0;
  }
  /** a new place: what was gathered is gone; the first two pictures are worked out here, in the dark of the arrival, not in the first cut of a talk */
  warm(h, c) {
    this.nMesh = -1; this.n = 0; if (!h || !c) return; this.gather(h.x, h.z, h.y); const b = { x: h.x, y: h.y, z: h.z, hy: h.y + 98 };
    for (let i = 0; i < 2; i++) this.look([h.x + 60 - 120 * i, h.y + 110, h.z - 260, 0, -0.05, 1], 970, 960, 725, 0.8, b, b, 60);
    this.looks = 0; this.ms = 0.5;
  }
  /** the picture from (e = eye x y z, direction x y z) with nothing nearer than `near`; A, B = the bodies ({ x, y, z, hy }); top = where the dialogue box begins (share of the height) */
  look(e, F, Vw, Vh, top, A, B, near = 60) {
    const t0 = performance.now(), D = this.D, K = this.K, T = this.T, P = this.P, h = Math.min(H, Math.round(W * Vh / Vw)), ex = e[0], ey = e[1], ez = e[2], fx = e[3], fy = e[4], fz = e[5], l = Math.sqrt(fx * fx + fz * fz) || 1;
    const rx = fz / l, rz = -fx / l, ux = -fx * fy / l, uy = l, uz = -fz * fy / l, kx = F / Vw * W, ky = F / Vh * h, cx = W / 2, cy = h / 2; this.rows = h; D.fill(1e-9); K.fill(0);   // (D: one over the depth)
    const wa = A ? (A.x - ex) * fx + (A.hy - 20 - ey) * fy + (A.z - ez) * fz : 0, wb = B ? (B.x - ex) * fx + (B.hy - 20 - ey) * fy + (B.z - ez) * fz : 0, deep = Math.max(wa, wb);
    for (let i = 0; i < this.n; i++) {
      const k = i * 9; let lo = 0, w = 0;
      for (let j = 0; j < 3; j++) { const x = T[k + j * 3] - ex, y = T[k + j * 3 + 1] - ey, z = T[k + j * 3 + 2] - ez; P[j * 3] = x * rx + z * rz; P[j * 3 + 1] = x * ux + y * uy + z * uz; w = P[j * 3 + 2] = x * fx + y * fy + z * fz; if (w >= near) lo++; }
      if (lo === 0 || (P[2] > deep && P[5] > deep && P[8] > deep)) continue;
      let V = P, n = 3;
      if (lo < 3) { V = this.Q; n = 0; for (let j = 0; j < 3; j++) { const a = j * 3, b = ((j + 1) % 3) * 3, wa2 = P[a + 2], wb2 = P[b + 2]; if (wa2 >= near) { V[n * 3] = P[a]; V[n * 3 + 1] = P[a + 1]; V[n * 3 + 2] = wa2; n++; } if ((wa2 >= near) !== (wb2 >= near)) { const t = (near - wa2) / (wb2 - wa2); V[n * 3] = P[a] + (P[b] - P[a]) * t; V[n * 3 + 1] = P[a + 1] + (P[b + 1] - P[a + 1]) * t; V[n * 3 + 2] = near; n++; } } }
      for (let q = 1; q < n - 1; q++) {
        const ia = 1 / V[2], ib = 1 / V[q * 3 + 2], ic = 1 / V[q * 3 + 5], x0 = cx + V[0] * ia * kx, y0 = cy - V[1] * ia * ky, x1 = cx + V[q * 3] * ib * kx, y1 = cy - V[q * 3 + 1] * ib * ky, x2 = cx + V[q * 3 + 3] * ic * kx, y2 = cy - V[q * 3 + 4] * ic * ky;
        const ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (ar > -1e-4) continue;   // (seen from behind: the renderer does not draw it either)
        const a0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), a1 = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)), b0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), b1 = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
        if (a1 < a0 || b1 < b0) continue;
        const g = this.F[i], ux1 = (y1 - y2) / ar, vx1 = (y2 - y0) / ar, uy1 = (x2 - x1) / ar, vy1 = (x0 - x2) / ar, px = a0 + 0.5, py = b0 + 0.5, dq = ux1 * (ia - ic) + vx1 * (ib - ic);
        let u0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar, v0 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar;
        for (let y = b0; y <= b1; y++, u0 += uy1, v0 += vy1) {
          let u = u0, v = v0, d = ic + u0 * (ia - ic) + v0 * (ib - ic), o = y * W + a0;
          for (let x = a0; x <= a1; x++, o++, u += ux1, v += vx1, d += dq) if (u >= 0 && v >= 0 && u + v <= 1 && d > D[o]) { D[o] = d; K[o] = g; }
        }
      }
    }
    let far = 0, fl = 1e9; const yb = Math.min(h, Math.round(h * top)), ys = Math.min(h, Math.round(h * 0.94)), y0 = Math.round(h * 0.07);
    for (let b = 0; b < 2; b++) {
      const q = b === 0 ? A : B; this.head[b] = this.chest[b] = this.hips[b] = this.legs[b] = 0; if (!q) continue;
      const wq = b === 0 ? wa : wb; if (wq < near) continue; const X = (q.x - ex) * rx + (q.z - ez) * rz, sx = cx + X / wq * kx, lim = wq - 15, tall = q.hy - q.y - 14;
      const at = (y, r) => { const ox = q.x - ex, oy = y - ey, oz = q.z - ez, w = ox * fx + oy * fy + oz * fz; return cy - (ox * ux + oy * uy + oz * uz) / Math.max(20, w) * ky; };
      for (let p = 0; p < 4; p++) {
        const hi = p === 0 ? q.hy + 10 : q.hy - 14 - tall * (p === 1 ? 0 : p === 2 ? 0.36 : 0.57), lo = p === 0 ? q.hy - 14 : q.hy - 14 - tall * (p === 1 ? 0.36 : p === 2 ? 0.57 : 0.98), hw = (p === 0 ? 10 : p === 1 ? 17 : 14) / wq * kx;
        const r0 = Math.max(y0, Math.round(at(hi))), r1 = Math.min(yb, Math.round(at(lo))), c0 = Math.max(0, Math.round(sx - hw)), c1 = Math.min(W, Math.round(sx + hw)); let n = 0, c = 0;
        for (let y = r0; y < r1; y++) for (let x = c0; x < c1; x++) { n++; const d = 1 / D[y * W + x]; if (d < lim) { c++; if (d > far) far = d; } }
        (p === 0 ? this.head : p === 1 ? this.chest : p === 2 ? this.hips : this.legs)[b] = n ? c / n : 0;
      }
    }
    let n = 0, c = 0, s = 0; const nearer = (B ? Math.min(wa, wb) : wa) * 0.8;
    for (let y = y0; y < ys; y++) for (let x = 0; x < W; x++) { const o = y * W + x, d = 1 / D[o]; if (K[o] === 1) { if (d < fl) fl = d; continue; } if (y >= yb) continue; if (d < nearer) c++; if (near > 61 && d < near + 9) s++; }
    n = (yb - y0) * W; this.clut = c / n; this.cut = s / n; this.far = far; this.floor = fl; this.looks++; this.ms += performance.now() - t0;
  }
}
