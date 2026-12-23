// LIGHT - a lit window is a room with a light in it: its light falls on the ground before the house (soft, with the bars of the window in it), a faint shaft
// hangs in the damp air, and the glass itself is deep (dark towards the lintel and the jambs, a candle's glow low behind it) instead of one flat yellow.
// All of it is quads of the scene's own batches (ground decals and lamp glows): no draw call, no texture of its own - three little pictures in the scene's
// sprite atlas. Built once per area from the wall parts (kit.windows with lit, open doors with a glow), about 12 quads a window, only near ones are written.
import { SpriteBatch } from './glr.js';
const WARM = [1, 0.6, 0.27], DEEP = [0.24, 0.085, 0.02];   // DEEP: what the dark parts of a glass go to: amber brown, not black
/** the three pictures, 128 x 128 each, at (ox, oy), (ox + 132, oy), (ox + 264, oy) of the atlas canvas -> { name: [x, y] } */
export function drawWindowSprites(x, ox, oy) {
  const cell = (i, f) => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), d = q.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let k = 0; k < 128; k++) { const v = f((k + 0.5) / 128, (j + 0.5) / 128), o = (j * 128 + k) * 4; d.data[o] = v[0] * 255; d.data[o + 1] = v[0] * 255; d.data[o + 2] = v[0] * 255; d.data[o + 3] = Math.max(0, Math.min(1, v[1])) * 255; } q.putImageData(d, 0, 0); x.drawImage(c, ox + i * 132, oy); c.width = c.height = 1; };
  const s = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  // light on the ground: v 0 at the wall, 1 far out; the bars (one upright, one cross) get softer with the distance
  cell(0, (u, v) => { const w = 0.03 + 0.09 * v, bar = 1 - 0.5 * (1 - s(w * 0.5, w * 1.4, Math.abs(u - 0.5))) * (1 - 0.45 * v), cr = 1 - 0.42 * (1 - s(0.03, 0.09, Math.abs(v - 0.46))); return [1, s(0, 0.14 + 0.12 * v, u) * s(0, 0.14 + 0.12 * v, 1 - u) * s(0, 0.1, v) * (1 - s(0.35, 1, v)) * bar * cr]; });
  // the glass: how dark it is
  cell(1, (u, v) => { const e = Math.min(u, 1 - u); return [1, 0.58 * (1 - s(0, 0.55, v)) + 0.4 * (1 - s(0, 0.22, e)) + 0.2 * s(0.8, 1, v) + 0.2]; });
  // the shaft in the air: v 0 at the window
  cell(2, (u, v) => [1, s(0, 0.3, u) * s(0, 0.3, 1 - u) * (1 - v) * (1 - v) * s(0, 0.06, v)]);
  return { pane: [ox, oy], glassD: [ox + 132, oy], shaft: [ox + 264, oy] };
}
const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/** wall parts -> { ground, glass, air }, each a list of baked strips; while it is built q = { P (12 numbers), k (sprite), r, g, b, a, add, bias, x, z } */
export function buildWindows(W, parts, groundAt, spr) {
  const ground = [], glass = [], air = [];
  const each = (P, K, s, y, h, lit, pane) => {
    const side = s.side ?? 'F', y0 = P.y ?? 0, out = K.storey && s.y >= K.storey && (K.jettySides ?? 'F').includes(side) ? K.jetty ?? 0 : 0;
    const nx = side === 'L' ? -1 : side === 'R' ? 1 : 0, nz = side === 'F' ? -1 : 0, tx = side === 'F' ? 1 : 0, tz = side === 'L' ? -1 : side === 'R' ? 1 : 0;   // outwards · along the wall
    const cx = side === 'F' ? P.x + s.u : side === 'L' ? P.x : P.x + P.w, cz = side === 'F' ? P.z : side === 'L' ? P.z + P.d - s.u : P.z + s.u, hw = s.w / 2;
    const at = (o, u, w, yy) => { o.push(cx + nx * w + tx * u, yy, cz + nz * w + tz * u); };
    const q = (L, k, c, a, add, bias, f) => { const o = []; f(o); L.push({ P: new Float32Array(o), k, r: c[0], g: c[1], b: c[2], a, add, bias, x: cx, z: cz, v0: 0, v1: 1 }); return L[L.length - 1]; };
    if (pane) {
      const w = out - (s.depth ?? 9) + 0.7, cu = (hash(s.u, y) - 0.5) * hw * 0.7;
      const rise = s.arch ? (s.arch === 'point' ? Math.min(h * 0.45, hw * 1.3) : hw) : 0, dk = Math.min(1, 1.12 - 0.3 * lit), seg = s.arch === 'point' ? [[0, 1], [0.55, 0.74], [0.96, 0.12]] : [[0, 1], [0.6, 0.8], [0.97, 0.3]];   // (an arched one: two narrowing pieces stay inside the arch)
      const band = (ya, yb, wa, wb) => { const e = q(glass, 'glassD', DEEP, dk, 0, 2, (o) => { at(o, -hw * wa, w, y0 + ya); at(o, hw * wa, w, y0 + ya); at(o, hw * wb, w, y0 + yb); at(o, -hw * wb, w, y0 + yb); }); e.v0 = 1 - (yb - y) / h; e.v1 = 1 - (ya - y) / h; };
      band(y, y + h - rise, 1, 1); if (rise) for (let i = 0; i < 2; i++) band(y + h - rise + rise * seg[i][0], y + h - rise + rise * seg[i + 1][0], seg[i][1], seg[i + 1][1]);
      const r = Math.min(hw * 1.1, h * 0.5), yc = y0 + y + h * 0.3; q(glass, 'glow', [1, 0.72, 0.36], 0.3 + 0.35 * lit, 1, 2, (o) => { const a = Math.max(-hw, cu - r), b = Math.min(hw, cu + r); at(o, a, w, Math.max(y0 + y, yc - r)); at(o, b, w, Math.max(y0 + y, yc - r)); at(o, b, w, yc + r); at(o, a, w, yc + r); });
    }
    const far = Math.min(330, 60 + (y + h) * 0.92), near = Math.min(far * 0.55, 6 + y * 0.42), g0 = groundAt(W, cx + nx * (near + 12), cz + nz * (near + 12), y0 + y + h); if (!Number.isFinite(g0)) return;
    const a = (0.17 + 0.37 * lit) * Math.min(1, 1.25 - (y + h) / 420), sp = (d) => hw * (1.02 + d / 190), N = 3;
    for (let i = 0; i < N; i++) {
      const d0 = near + (far - near) * i / N, d1 = near + (far - near) * (i + 1) / N, dm = (d0 + d1) / 2, g = groundAt(W, cx + nx * dm, cz + nz * dm, g0 + 60); if (!Number.isFinite(g) || g < g0 - 70) break;
      const e = q(ground, 'pane', WARM, a, 1, 4, (o) => { at(o, -sp(d1), d1 + out, g + 0.7); at(o, sp(d1), d1 + out, g + 0.7); at(o, sp(d0), d0 + out, g + 0.7); at(o, -sp(d0), d0 + out, g + 0.7); }); e.v0 = i / N; e.v1 = (i + 1) / N;
    }
    q(air, 'shaft', WARM, 0.05 + 0.07 * lit, 1, 3, (o) => { const D = far * 0.8; at(o, -sp(D), D + out, g0 + 4); at(o, sp(D), D + out, g0 + 4); at(o, hw, out + 2, y0 + y + h * 0.9); at(o, -hw, out + 2, y0 + y + h * 0.9); });
  };
  for (const P of parts) {
    const K = P.kit; if (P.t !== 'wall' || !K) continue; const faces = K.faces ?? 'FLR';
    for (const s of K.windows ?? []) if (s.lit && faces.includes(s.side ?? 'F')) each(P, K, s, s.y, s.h, s.lit, true);
    for (const s of K.doors ?? []) if (s.open && s.glow && faces.includes(s.side ?? 'F')) each(P, K, s, s.rise ?? 0, s.h, 0.7, false);
  }
  const SF = W.shafts ?? null;   // stage.shafts { c, at: [[x, z, half width, height, strength]] }: light that falls in from high above (the ossuary, the tower)
  if (SF) for (const [x, z, w, h, k] of SF.at) {
    const g = groundAt(W, x, z, h); if (!Number.isFinite(g)) continue; const put = (L, k2, a, bias, o, v0 = 0, v1 = 1) => L.push({ P: new Float32Array(o), k: k2, r: SF.c[0], g: SF.c[1], b: SF.c[2], a, add: 1, bias, x, z, v0, v1 });
    put(ground, 'glow', 0.15 * k, 4, [x - w * 1.5, g + 0.8, z - w, x + w * 1.5, g + 0.8, z - w, x + w * 1.5, g + 0.8, z + w, x - w * 1.5, g + 0.8, z + w]);
    for (const [s, o] of [[1, 0], [0.55, w * 0.18]]) put(air, 'shaft', 0.15 * k, 3, [x + o - w * 1.05 * s, g + 6, z, x + o + w * 1.05 * s, g + 6, z, x + o + w * 0.6 * s + w * 0.25, g + h, z, x + o - w * 0.6 * s + w * 0.25, g + h, z], 0.02, 0.86);   // two leaning sheets, the inner one narrower: the beam has a core
  }
  return { ground: bake(ground, spr), glass: bake(glass, spr), air: bake(air, spr) };
}
/** the quads as finished vertices, in strips of 400 along x and 700 into the screen: [{ x, z, u8, n }] (one copy per near strip and frame, no garbage) */
function bake(L, spr) {
  const M = new Map(), out = [];
  for (const q of L) { const k = Math.floor(q.x / 400) + ',' + Math.floor(q.z / 700); if (!M.has(k)) M.set(k, []); M.get(k).push(q); }
  for (const A of M.values()) {
    const u = new Uint8Array(A.length * 6 * 28), b = new SpriteBatch({ dyn: { cap: A.length * 6, u, f: new Float32Array(u.buffer) } }); let x = 0, z = 0;
    for (const q of A) { const s = spr[q.k], h = s.v1 - s.v0; x += q.x / A.length; z += q.z / A.length; b.quad(q.P, s.u0, s.v0 + h * q.v0, s.u1, s.v0 + h * q.v1, q.r, q.g, q.b, q.a, q.add ? 0 : 1, 0, q.bias, q.add ? 0.9 : 0.72); }
    out.push({ x, z, u, n: b.n });
  }
  return out;
}
/** copies the near strips into the batch */
export function writeWindows(b, L, tx, tz) {
  for (let i = 0; i < L.length; i++) { const q = L[i], dx = q.x - tx, dz = q.z - tz; if (dx > 1700 || dx < -1700 || dz < -1000 || dz > 2500) continue; b.copy(q.u, q.n); }
}
