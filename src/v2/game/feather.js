// v2g - A CROW'S FEATHER THAT FALLS (MEND 3): "one crow's feather drops at his feet" is seen, not only read. Asked for by a set picture of a talk (films2.js), gone when the talk lets go.
//   drop(dir, x, y, z)   it comes down beside him: from one side to the other, slower at each turn, and lies still after REST seconds. Its time is the time of the line (dir.lineT).
// It is one small mesh drawn with the bodies (Stilled.draw takes it as a figure that stands still). Nothing is made per frame.
const LEN = 27, HIGH = 78, REST = 2.3;
let G = null, F = null;
const paint = () => {   // blue-black barbs that run slanting from the quill to the edge, a pale quill, a dark sheen
  const c = document.createElement('canvas'), W = c.width = 128, H = c.height = 64, g = c.getContext('2d'); const b = g.createLinearGradient(0, 0, 0, H);
  b.addColorStop(0, '#26364f'); b.addColorStop(0.3, '#141b2b'); b.addColorStop(0.5, '#0b0f18'); b.addColorStop(0.75, '#131a29'); b.addColorStop(1, '#30435f'); g.fillStyle = b; g.fillRect(0, 0, W, H);
  g.lineWidth = 1; for (let i = -10; i < 48; i++) for (const s of [-1, 1]) { g.strokeStyle = i % 3 === 0 ? 'rgba(94,122,164,.42)' : i % 3 === 1 ? 'rgba(4,6,12,.55)' : 'rgba(60,80,116,.3)'; g.beginPath(); g.moveTo(i * 3, H / 2); g.lineTo(i * 3 + 20, H / 2 + s * H / 2); g.stroke(); }
  g.fillStyle = '#b9b29c'; g.fillRect(0, H / 2 - 2, 44, 4); g.fillStyle = '#6d6a62'; g.fillRect(44, H / 2 - 1, W - 44, 2); return c;
};
const build = () => {
  const V = [], N = [], U = [], I = [], S = [[0, 0, 0], [0.16, 0, 0], [0.24, 1.5, 0.8], [0.36, 3.0, 1.5], [0.44, 3.3, 1.7], [0.47, 2.5, 1.7], [0.6, 3.5, 1.8], [0.72, 3.3, 1.7], [0.75, 3.1, 1.1], [0.88, 2.2, 1.1], [1, 0.1, 0.1]];
  const pt = (t, v, q) => { V.push((t - 0.5) * LEN, 0.5 + 2.6 * 4 * t * (1 - t) * 0.4 - Math.abs(v) * 0.16, v * 1.35 + 1.6 * Math.sin(t * 2.6) - 0.8); N.push(0, 1, 0); U.push(Math.min(0.99, t), 0.5 + q * 0.48); return V.length / 3 - 1; };
  for (let i = 0; i + 1 < S.length; i++) {
    const A = S[i], B = S[i + 1], w = 0.42, a = pt(A[0], -A[1] - w, A[1] ? -1 : -0.04), b = pt(A[0], 0, 0), c = pt(A[0], A[2] + w, A[2] ? 1 : 0.04), d = pt(B[0], -B[1] - w * (1 - i / 12), B[1] ? -1 : -0.04), e = pt(B[0], 0, 0), f = pt(B[0], B[2] + w * (1 - i / 12), B[2] ? 1 : 0.04);
    for (const [p, q, r] of [[a, b, e], [a, e, d], [b, c, f], [b, f, e]]) I.push(p, q, r, p, r, q);
  }
  return { nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(V), nrm: new Float32Array(N), uv: new Float32Array(U), joints: null, weights: null, idx: new Uint16Array(I), image: 0, color: [1, 1, 1] }], images: [], bitmaps: [paint()], anims: [], stats: {} };
};
/** the body the pass of the stopped figures draws (a3): its place comes from the clock of the line */
const body = () => {
  const M = new Float32Array(16); M[15] = 1;
  return { d: null, height: LEN * 4, asset: { id: 'crow_feather' }, dx: 0, dz: 1, opt: { tint: [1, 1, 1], lamp: new Float32Array(8), rim: [0.5, 0.66, 0.95, 0.25], flash: 0, dis: 0, alpha: 1, solid: 0, seed: 0, dye: null, wh: 0.3, fold: 0, pale: false, add: false, cull: 1 }, M,
    place(x, y, z) {
      const t = this.d === null || this.d.mode !== 'talk' ? REST : Math.min(REST, this.d.lineT), u = t / REST, k = 1 - u, w = t * 4.1, sw = Math.sin(w) * k, c = Math.cos(w) * k;
      const yaw = 0.5 + 1.1 * k * k + 0.5 * sw, roll = -0.75 * c * Math.min(1, k * 3), pitch = 0.35 * sw + 0.42, cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
      // the length along yaw, dipped by roll; the vane's width leans by pitch
      const ax = cy * cr, ay = sr, az = sy * cr, bx = -sy * cp + cy * sr * sp, by = -cr * sp, bz = cy * cp + sy * sr * sp;
      M[0] = ax; M[1] = ay; M[2] = az; M[8] = bx; M[9] = by; M[10] = bz; M[4] = by * az - bz * ay; M[5] = bz * ax - bx * az; M[6] = bx * ay - by * ax;
      M[12] = x + 21 * sw; M[13] = y + 2.1 + HIGH * k * (0.75 + 0.25 * k) + 5 * Math.abs(c) * k; M[14] = z + 6 * Math.sin(w * 0.5) * k; return M;
    },
    draw(cr3, m) { const p = this.opt; p.rim[0] = 0.3; p.rim[1] = 0.42; p.rim[2] = 0.7; p.rim[3] = 0.1; p.solid = 0; p.tint[0] *= 0.95; p.tint[1] *= 1.12; p.tint[2] *= 1.35; cr3.draw(G, null, m, p); } };
};
export function drop(dir, x, y, z) {
  const sc = dir.sc, cr = sc.cr ?? sc.cast?.cr, L = sc.still?.list; if (!cr || !L || sc.perf?.off) return;
  if (G === null || F === null || F.cr !== cr) { try { G = cr.add(build()); } catch (e) { G = null; console.warn('[v2g] no feather:', String(e?.message ?? e)); return; } const a3 = body(); F = { cr, id: 'crow_feather', q: { freed: false }, a3, x: 0, y: 0, z: 0, tx: 0, tz: 0, t: -1, k: 1, al: 1, on: true, far: null, walks: false, up: false, train: null }; }
  F.x = x; F.y = y; F.z = z; F.a3.d = dir; F.on = true; if (!L.includes(F)) L.push(F); dir.undo = () => { const i = L.indexOf(F); if (i >= 0) L.splice(i, 1); F.a3.d = null; };
}
