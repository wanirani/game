// tools/career/shoulder_view.mjs — 어깨 검사의 그림판: 점과 삼각형을 회색 찰흙처럼 그린다 (node 만으로). 담당 tools.
import zlib from 'node:zlib';
import fs from 'node:fs';
const COL = [[200, 200, 200], [120, 150, 215], [225, 165, 135], [235, 180, 150], [225, 165, 135]];
/** 보는 쪽의 축: [오른쪽, 위, 보는 이 쪽] */
export const VIEW = { front: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], q34: [[0.77, 0, -0.64], [0, 1, 0], [0.64, 0, 0.77]], side: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], back: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], bq: [[-0.77, 0, -0.64], [0, 1, 0], [0.64, 0, -0.77]] };
export class Sheet {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 3).fill(70); }
  /** x, y = 칸의 왼쪽 위, s = 한 변의 점, c = 가운데 [x, y, z], m = 담는 높이(m) */
  body(pos, idx, tag, x0, y0, s, view, c, m, only = null) {
    const [R, U, F] = VIEW[view], z = new Float32Array(s * s).fill(-1e9), k = s / m, n = pos.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = pos[i * 3] - c[0], b = pos[i * 3 + 1] - c[1], e = pos[i * 3 + 2] - c[2]; X[i] = s / 2 + k * (a * R[0] + b * R[1] + e * R[2]); Y[i] = s / 2 - k * (a * U[0] + b * U[1] + e * U[2]); Z[i] = a * F[0] + b * F[1] + e * F[2]; }
    for (let t = 0; t < idx.length; t += 3) {
      if (only && !only(tag ? tag[t / 3] : 1)) continue;
      const a = idx[t], b = idx[t + 1], e = idx[t + 2], x1 = X[a], y1 = Y[a], x2 = X[b], y2 = Y[b], x3 = X[e], y3 = Y[e], A = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1); if (Math.abs(A) < 1e-6) continue;
      const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[e * 3] - pos[a * 3], vy = pos[e * 3 + 1] - pos[a * 3 + 1], vz = pos[e * 3 + 2] - pos[a * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const face = nx * F[0] + ny * F[1] + nz * F[2], r = nx * R[0] + ny * R[1] + nz * R[2], lit = 0.32 + 0.4 * Math.max(0, face) + 0.35 * Math.max(0, ny * 0.7 - r * 0.5 + face * 0.4), col = face < 0 ? [215, 40, 60] : COL[tag ? tag[t / 3] : 0];
      const xa = Math.max(0, Math.ceil(Math.min(x1, x2, x3))), xb = Math.min(s - 1, Math.floor(Math.max(x1, x2, x3))), ya = Math.max(0, Math.ceil(Math.min(y1, y2, y3))), yb = Math.min(s - 1, Math.floor(Math.max(y1, y2, y3)));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const w1 = ((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / A, w2 = ((x3 - x) * (y1 - y) - (x1 - x) * (y3 - y)) / A, w3 = 1 - w1 - w2; if (w1 < 0 || w2 < 0 || w3 < 0) continue;
        const d = w1 * Z[a] + w2 * Z[b] + w3 * Z[e]; if (d <= z[y * s + x]) continue; z[y * s + x] = d;
        const o = ((y0 + y) * this.w + x0 + x) * 3; for (let q = 0; q < 3; q++) this.d[o + q] = Math.min(255, col[q] * lit);
      }
    }
    return z;
  }
  dot(x, y, c) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const o = ((Math.round(y) + a) * this.w + Math.round(x) + b) * 3; if (o >= 0 && o < this.d.length) { this.d[o] = c[0]; this.d[o + 1] = c[1]; this.d[o + 2] = c[2]; } } }
  png(file) {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h); for (let y = 0; y < this.h; y++) Buffer.from(this.d.buffer, y * this.w * 3, this.w * 3).copy(raw, y * (this.w * 3 + 1) + 1);
    const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = (b) => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
    const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, H = Buffer.alloc(13); H.writeUInt32BE(this.w); H.writeUInt32BE(this.h, 4); H[8] = 8; H[9] = 2;
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', H), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}
