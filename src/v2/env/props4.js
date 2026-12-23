// WORLD-LOOK (docs/v2/ENV_KIT.md 23): what lies beyond the edge of an area - ground running on into the fog, ridges of hills, tree lines,
// far houses and a churchyard wall. Static geometry like everything else (baked light, fogged by distance), built to be cheap: big
// cells, a handful of triangles per tree or house, ONE material for a whole backdrop (o.mat - a texture the area loads anyway), so a
// backdrop chunk costs one draw call. Nothing here collides (stage parts of type 'deco'); none of it is reachable.
//   { t: 'deco', mesh: 'apron',    x, z, w, d, y, mat, cell, tint, k, skirt, strips: [{ x0, x1, z0, z1, mat, tint, k }] }   x, z = the near left corner; skirt = height of a dark front face
//   { t: 'deco', mesh: 'ridge',    x, z, x1, z1, y, h, amp, seg, depth, to: [x, z], tint, k, mat, seed }               a line on the ground -> a slope up to a ragged crest
//   { t: 'deco', mesh: 'treeline', x, z, x1, z1, y, n | gap, h, hv, wob, kind: 'fir' | 'bare' | 'round', tint, mat, seed }
//   { t: 'deco', mesh: 'farhouse', x, z, w, d, h, rh, y, tint, roofTint, lit, mat, seed }                                x, z = the middle of its front
//   { t: 'deco', mesh: 'farwall',  x, z, x1, z1, y, h, mat, tint, piers, to: [x, z] }                                    a plain long wall with a coping and piers
//   { t: 'deco', mesh: 'vault',    x, y, z, d, side, ribs: [z], R, k }  or { end: true, x, y, z, w }                     MEND2: the beginning of a vault over the walls of a crypt, lost in black
//   { t: 'deco', mesh: 'gravefield', x, z, w, d, y, n, h, mat, tint, seed }                                            n small leaning stones and crosses scattered over a patch (x, z = its near left corner)
import { hash, vnoise } from './geo.js';
import { PROPS, WALLPROPS } from './props.js';

/** backdrops are not lifted like props (they are scenery, not obstacles) and take no shade or tint of the piece built before them */
const plain = (G, f) => { const l = G.lift, s = G.shade, t = G.tintMul; G.lift = false; G.shade = null; G.tintMul = null; try { f(); } finally { G.lift = l; G.shade = s; G.tintMul = t; } };
const facing = (x, z, dx, dz, to) => { const len = Math.hypot(dx, dz) || 1; let nx = dz / len, nz = -dx / len; const t = to ?? [x + dx / 2, -1e7]; if ((t[0] - x) * nx + (t[1] - z) * nz < 0) { nx = -nx; nz = -nz; } return [nx, nz, len]; };

const TREE = {
  /** a conifer: two tiers of dark boughs on a short trunk */
  fir(G, x, y, z, h, s, o) {
    const mat = o.mat ?? 'white', T = o.tint ?? [0.2, 0.26, 0.24], r = h * (0.2 + 0.07 * hash(s, 3.3)), a0 = Math.PI / 4 + (hash(s, 9.1) - 0.5) * 0.5;
    G.lathe(mat, x, z, [[h * 0.035, y], [h * 0.03, y + h * 0.2]], 4, { a0, tint: [T[0] * 0.8, T[1] * 0.7, T[2] * 0.7], vary: 0, k: 0.8 });
    if (o.detail === false) { G.lathe(mat, x, z, [[r, y + h * 0.16], [r * 0.4, y + h * 0.56], [r * 0.74, y + h * 0.54], [0, y + h]], 4, { a0, tint: T, vary: 0.3, flat: true, k: o.k ?? 1 }); return; }
    // DETAIL: three tiers of boughs, each a skirt that widens downward and hangs over the tier below (lighter above, dark underneath), a leader on top
    const lean = (hash(s, 6.1) - 0.5) * h * 0.05;
    for (let i = 0; i < 3; i++) {
      const y0 = y + h * (0.15 + 0.25 * i), y1 = y + h * (0.5 + 0.2 * i), ri = r * (1 - 0.27 * i) * (0.92 + 0.16 * hash(s + i, 2.2)), kk = (o.k ?? 1) * (0.82 + 0.16 * i);
      G.lathe(mat, x + lean * i * 0.5, z, [[ri, y0], [ri * 0.3, y1]], 5, { a0: a0 + i * 0.63, tint: T, vary: 0.3, flat: true, k: kk, shade: (px, py) => 0.72 + 0.42 * Math.min(1, Math.max(0, (py - y0) / (y1 - y0))) });
    }
    G.lathe(mat, x + lean, z, [[r * 0.2, y + h * 0.8], [0, y + h]], 4, { a0, tint: T, vary: 0.2, flat: true, k: (o.k ?? 1) * 1.2 });
  },
  /** a bare tree: a leaning trunk and a few boughs */
  bare(G, x, y, z, h, s, o) {
    const mat = o.mat ?? 'white', T = o.tint ?? [0.2, 0.19, 0.2], q = { tint: T, vary: 0.2, k: o.k ?? 1 }, lean = (hash(s, 1.7) - 0.5) * h * 0.22, top = [x + lean, y + h * 0.62, z];
    G.tube(mat, [x, y, z], top, h * 0.045, h * 0.026, 4, q);
    const n = 3 + (hash(s, 5.5) > 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI + (hash(s + i, 2.2) - 0.5) * 0.9, up = 0.5 + 0.4 * hash(i, s * 1.3), len = h * (0.3 + 0.22 * hash(s * 3.1, i));
      const from = [x + lean * (0.55 + 0.15 * i), y + h * (0.4 + 0.075 * i), z];
      G.tube(mat, from, [from[0] + Math.cos(a) * len * (1 - up * 0.4), from[1] + len * up, from[2] - Math.sin(a) * len * 0.25], h * 0.022, h * 0.006, 3, q);
    }
    G.tube(mat, top, [top[0] + lean * 0.5, y + h, z], h * 0.024, h * 0.005, 3, q);
    if (o.detail) for (let i = 0; i < n; i++) {   // DETAIL: twigs off every bough - a crown, not a fork
      const a = (i / n) * Math.PI + (hash(s + i, 2.2) - 0.5) * 0.9, up = 0.5 + 0.4 * hash(i, s * 1.3), len = h * (0.3 + 0.22 * hash(s * 3.1, i)), from = [x + lean * (0.55 + 0.15 * i), y + h * (0.4 + 0.075 * i), z];
      const mid = [from[0] + Math.cos(a) * len * (1 - up * 0.4) * 0.6, from[1] + len * up * 0.6, from[2] - Math.sin(a) * len * 0.15], sg = hash(i, s) > 0.5 ? 1 : -1;
      G.tube(mat, mid, [mid[0] + sg * len * 0.3, mid[1] + len * 0.34, mid[2]], h * 0.011, 0, 3, q); G.tube(mat, mid, [mid[0] - sg * len * 0.16, mid[1] + len * 0.4, mid[2]], h * 0.009, 0, 3, q);
    }
  },
  /** a tree in leaf: a faceted crown on a trunk */
  round(G, x, y, z, h, s, o) {
    const mat = o.mat ?? 'white', T = o.tint ?? [0.22, 0.24, 0.18], r = h * (0.26 + 0.08 * hash(s, 4.4)), a0 = hash(s, 7.7) * 1.2;
    G.lathe(mat, x, z, [[h * 0.04, y], [h * 0.03, y + h * 0.42]], 4, { tint: [T[0] * 0.8, T[1] * 0.66, T[2] * 0.66], vary: 0, k: 0.8 });
    if (o.leafy) {   // 12-23: a crown of leaf clumps round three dark lobes (a lathe is a ball: "trees like balls") - what stands behind the roofs of 1697
      const sg = hash(s, 1.9) > 0.5 ? 1 : -1, lobes = [[0, 0.68, 1, 0.92], [sg * 0.72, 0.6, 0.66, 0.72], [-sg * 0.6, 0.52, 0.56, 0.62]], K = o.k ?? 1;
      for (const [dx, fy, q, sy] of lobes) {
        const R = r * q, cx = x + dx * r, cy = y + h * fy, cz = z + (hash(s, dx + 3) - 0.5) * r * 0.5, n = q > 0.9 ? 30 : 17, L = G.litAt?.(cx, cy, cz);
        G.lathe(mat, cx, cz, [[R * 0.3, cy - R * sy * 0.7], [R * 0.78, cy - R * sy * 0.2], [R * 0.6, cy + R * sy * 0.45], [0, cy + R * sy * 0.8]], 5, { a0: a0 + dx, tint: [T[0] * 0.5, T[1] * 0.5, T[2] * 0.52], vary: 0, flat: true, k: K, sq: 0.8, L });
        for (let i = 0; i < n; i++) {
          const v = 1 - (i + 0.5) / n * 1.62, a = i * 2.39996 + hash(s, i + q) * 0.5, rr = Math.sqrt(Math.max(0, 1 - v * v)), nx = Math.cos(a) * rr, nz = Math.sin(a) * rr; if (nz > 0.55) continue;   // the side away from the street is never seen
          const px = cx + nx * R * 0.92, py = cy + v * R * sy * 0.95, pz = cz + nz * R * 0.8, w = R * (0.2 + 0.15 * hash(i, s)) + r * 0.03, t = hash(s + i, q * 7) * 6.28, up = 0.5 + 0.42 * (v + 1) / 2 + 0.22 * hash(i * 3, s), lo = 0.66 * up, c = Math.cos(t), e = Math.sin(t);
          const tx = -nz * c - nx * v * e, ty = rr * e, tz = nx * c - nz * v * e, bx = nz * e - nx * v * c, by = rr * c, bz = -nx * e - nz * v * c, P = (u, m, f) => [px + (tx * u + bx * m) * w + nx * f * w, py + (ty * u + by * m) * w * 0.86 + v * f * w, pz + (tz * u + bz * m) * w + nz * f * w];   // a kite in the plane that touches the crown there, its middle a little out
          const A = P(-1, 0, -0.25), B = P(0, -0.8, 0), C = P(1.05, 0, -0.2), D = P(0, 0.85, 0.12), top = (q3) => (q3[1] > py ? 1.22 * up : lo), m3 = (k) => [k, k * 1.02, k * 0.94];
          G.quad4(mat, A, B, C, D, [nx, v * 0.6 + 0.4, nz - 0.2], { tint: T, vary: 0, k: K, L, keep: true, mul: [m3(top(A)), m3(top(B)), m3(top(C)), m3(top(D))] });
        }
      }
      return;
    }
    if (!o.detail) { G.lathe(mat, x, z, [[r * 0.45, y + h * 0.36], [r, y + h * 0.54], [r * 0.92, y + h * 0.74], [r * 0.5, y + h * 0.92], [0, y + h]], 5, { a0, tint: T, vary: 0.34, flat: true, k: o.k ?? 1, sq: 0.8 }); return; }
    // DETAIL: a broken crown - a big mass and a smaller one beside and above it, a bough showing between them
    const sg = hash(s, 1.9) > 0.5 ? 1 : -1, r2 = r * 0.62, x2 = x + sg * r * 0.74, sh = (y0, hh) => (px, py) => 0.74 + 0.4 * Math.min(1, Math.max(0, (py - y0) / hh));
    G.tube(mat, [x, y + h * 0.36, z], [x2, y + h * 0.6, z], h * 0.02, h * 0.012, 3, { tint: [T[0] * 0.8, T[1] * 0.66, T[2] * 0.66], vary: 0, k: 0.8 });
    G.lathe(mat, x - sg * r * 0.16, z, [[r * 0.5, y + h * 0.36], [r, y + h * 0.54], [r * 0.7, y + h * 0.8], [0, y + h * 0.94]], 4, { a0, tint: T, vary: 0.34, flat: true, k: o.k ?? 1, sq: 0.8, shade: sh(y + h * 0.36, h * 0.58) });
    G.lathe(mat, x2, z + r * 0.1, [[r2 * 0.5, y + h * 0.52], [r2, y + h * 0.68], [r2 * 0.66, y + h * 0.9], [0, y + h]], 4, { a0: a0 + 0.7, tint: [T[0] * 1.12, T[1] * 1.1, T[2] * 1.02], vary: 0.34, flat: true, k: o.k ?? 1, sq: 0.8, shade: sh(y + h * 0.52, h * 0.48) });
  },
};

const CRK = [[0.035, 0.035, 0.045], [0.36, 0.35, 0.37], [0.36, 0.35, 0.37], [0.035, 0.035, 0.045]];   // MEND2: a crack is dark on one side and has a pale broken edge on the other (left foot, right foot, right top, left top)
Object.assign(PROPS, {
  /** MEND2 The foot of a post that is let into the earth: a low mound and a square collar of dressed stone, chamfered and a little askew (~45 triangles; x, z = the post's middle). { r = 13: half the collar's width, h = 11: its height } */
  postfoot(G, x, y, z, o = {}) {
    const R = (o.r ?? 13) * 1.414, H = o.h ?? 11, a0 = Math.PI / 4 + (Math.sin(x + z) * 0.12);
    G.lathe('soil', x, z, [[R * 1.9, y + 0.4], [R * 1.25, y + H * 0.22], [R * 0.5, y + H * 0.3]], 9, { flat: true, sq: 0.8, tint: [0.62, 0.58, 0.54], vary: 0.1 });
    G.lathe('stone', x, z, [[R, y], [R * 0.96, y + H * 0.72]], 4, { flat: true, a0, vary: 0.08 }); G.lathe('trimstone', x, z, [[R * 0.96, y + H * 0.72], [R * 0.78, y + H], [R * 0.3, y + H]], 4, { flat: true, a0, k: 1.1, vary: 0.08 });
  },
  /**
   * MEND2: the beginning of a vault over a side wall of a crypt: rough masonry springs from the wall's top, bends inwards and is lost in black; stone ribs rise from corbels
   * at o.ribs (z positions). x = the wall's face, y = its top, z .. z + o.d; o.side = 1 (the hall lies to the right, +x) | -1; o.R = the arc's radius; o.k; o.rib = rib width.
   * o.end: the same above an end wall instead: x .. x + o.w at z, straight up. Its front only is drawn; it never reaches further into the hall than the light does.
   */
  vault(G, x, y, z, o = {}) {
    plain(G, () => {
      const R = o.R ?? 480, sg = o.side ?? 1, k0 = o.k ?? 0.6, A = [0, 6, 13, 22, 34, 48].map((a) => a * Math.PI / 180), F = [1, 0.8, 0.52, 0.27, 0.09, 0], m3 = (k) => [k, k, k], mat = o.mat ?? 'fieldstone';
      if (o.end) {
        const n = Math.max(1, Math.round(o.w / 110)), Y = [0, 45, 95, 160, 240, 330], P = (i, j) => [x + o.w * i / n, y + Y[j], z + (j ? (hash(i * 3.7 + x, j * 5.1) - 0.5) * 26 : 0)];
        for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) G.quad4(mat, P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [0, 0, -1], { keep: true, k: k0, vary: 0.4, ua: [1, 0, 0], va: [0, 1, 0], mul: [m3(F[j]), m3(F[j]), m3(F[j + 1]), m3(F[j + 1])], fogs: [F[j], F[j], F[j + 1], F[j + 1]] });
        return;
      }
      const n = Math.max(1, Math.round(o.d / 105)), arc = (a, r) => [x + sg * (R - Math.cos(a) * r), y + Math.sin(a) * r * 0.94], P = (i, j) => { const q = arc(A[j], R + (j ? (hash((z + o.d * i / n) * 0.29, j * 7.3 + x) - 0.4) * 24 : 0)); return [q[0], q[1], z + o.d * i / n + (j && i && i < n ? (hash(i + z, j) - 0.5) * 30 : 0)]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const am = (A[j] + A[j + 1]) / 2, a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), f = 1 + 0.16 * (hash(i + 3, j + z) - 0.5);
        G.quad4(mat, a, b, c, d, [sg * Math.cos(am), -Math.sin(am), 0], { keep: true, k: k0 * f, vary: 0.4, ua: [0, 0, 1], va: [0, 1, 0], mul: [m3(F[j]), m3(F[j]), m3(F[j + 1]), m3(F[j + 1])], fogs: [F[j], F[j], F[j + 1], F[j + 1]] }); }
      const rw = (o.rib ?? 34) / 2, rd = o.ribD ?? 20, rm = o.ribMat ?? 'trimstone', rk = (o.ribK ?? 1) * k0 * 1.5;
      for (const rz of o.ribs ?? []) {
        // the corbel under it: three courses that step out of the wall
        for (const [c0, c1, dd, ww] of [[-52, -36, 7, 0.62], [-36, -18, 14, 0.82], [-18, 0, 21, 1.02]]) { const xa = Math.min(x, x + sg * dd), xb = Math.max(x, x + sg * dd); G.box(rm, xa, y + c0, rz - rw * ww, xb, y + c1, rz + rw * ww, { faces: sg > 0 ? 'FRB' : 'FLB', vary: 0.2, k: rk, underY: 1e9, keep: true }); }
        for (let j = 0; j < 5; j++) {   // the rib: its underside towards the hall and its side towards the camera
          const [x0, y0] = arc(A[j], R - rd), [x1, y1] = arc(A[j + 1], R - rd), [u0, v0] = arc(A[j], R + 14), [u1, v1] = arc(A[j + 1], R + 14), am = (A[j] + A[j + 1]) / 2, q = { keep: true, k: rk, vary: 0.24, fogs: [F[j], F[j], F[j + 1], F[j + 1]], mul: [m3(F[j]), m3(F[j]), m3(F[j + 1]), m3(F[j + 1])] };
          G.quad4(rm, [x0, y0, rz - rw], [x0, y0, rz + rw], [x1, y1, rz + rw], [x1, y1, rz - rw], [sg * Math.cos(am), -Math.sin(am), 0], { ...q, ua: [0, 0, 1], va: [0, 1, 0] });
          G.quad4(rm, [u0, v0, rz - rw], [x0, y0, rz - rw], [x1, y1, rz - rw], [u1, v1, rz - rw], [0, 0, -1], { ...q, k: rk * 0.78, ua: [1, 0, 0], va: [0, 1, 0] });
          G.quad4(rm, [u0, v0, rz + rw], [x0, y0, rz + rw], [x1, y1, rz + rw], [u1, v1, rz + rw], [0, 0, 1], { ...q, k: rk * 0.6, ua: [1, 0, 0], va: [0, 1, 0] });
        }
      }
    });
  },
  apron(G, x, y, z, o = {}) {
    plain(G, () => {
      const cell = o.cell ?? 320, mat = o.mat ?? 'soil';
      G.quad(mat, [x, y, z], [o.w, 0, 0], [0, 0, o.d], [0, 1, 0], { cell, vary: o.vary ?? 0.34, k: o.k ?? 0.8, tint: o.tint, tile: o.tile });
      if (o.skirt) G.quad(mat, [x, y - o.skirt, z], [o.w, 0, 0], [0, o.skirt, 0], [0, 0, -1], { cell: 500, k: o.skirtK ?? 0.3, vary: 0.2, tint: o.tint, tile: o.tile });   // the front of the land where it ends towards the camera (like the dark front of a floor slab)
      for (const s of o.strips ?? []) G.quad(s.mat ?? mat, [x + s.x0, y + 0.7, z + s.z0], [s.x1 - s.x0, 0, 0], [0, 0, s.z1 - s.z0], [0, 1, 0], { cell: s.cell ?? cell, vary: s.vary ?? 0.3, k: s.k ?? o.k ?? 0.8, tint: s.tint, tile: s.tile ?? o.tile });
    });
  },
  ridge(G, x, y, z, o = {}) {
    plain(G, () => {
      const dx = o.x1 - x, dz = o.z1 - z, [nx, nz, len] = facing(x, z, dx, dz, o.to);
      const n = Math.max(2, Math.round(len / (o.seg ?? 170))), h = o.h ?? 400, amp = o.amp ?? 0.3, dep = o.depth ?? h * 0.8, sd = o.seed ?? 1, mat = o.mat ?? 'white', tint = o.tint ?? [0.3, 0.32, 0.38];
      const H = (i) => h * (1 - amp + amp * 2 * (0.62 * vnoise(i * 0.31 + sd * 7.1, sd * 3.3) + 0.38 * vnoise(i * 1.27 + sd, 9.7)));
      const shade = (px, py) => 0.72 + 0.4 * Math.min(1, Math.max(0, (py - y) / h));
      for (let i = 0; i < n; i++) {
        const a = i / n, b = (i + 1) / n, fa = [x + dx * a, y, z + dz * a], fb = [x + dx * b, y, z + dz * b];
        const ca = [fa[0] - nx * dep, y + H(i), fa[2] - nz * dep], cb = [fb[0] - nx * dep, y + H(i + 1), fb[2] - nz * dep];
        G.quad4(mat, fa, fb, cb, ca, [nx * 0.7, 0.71, nz * 0.7], { keep: true, vary: o.vary ?? 0.3, k: o.k ?? 1, tint, shade, tile: o.tile, fog: o.fog });
      }
    });
  },
  treeline(G, x, y, z, o = {}) {
    plain(G, () => {
      const dx = o.x1 - x, dz = o.z1 - z, len = Math.hypot(dx, dz) || 1, n = o.n ?? Math.max(1, Math.round(len / (o.gap ?? 150))), sd = o.seed ?? 3, f = TREE[o.kind ?? 'fir'] ?? TREE.fir;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.2 + 0.6 * hash(i + sd, sd * 3.1)) / n, w = (hash(sd, i * 1.7) - 0.5) * 2 * (o.wob ?? 60);
        f(G, x + dx * t - dz / len * w, y, z + dz * t + dx / len * w, (o.h ?? 300) * (1 - (o.hv ?? 0.3) * hash(i * 2.3, sd + 5)), i + sd * 17, o);
      }
    });
  },
  farhouse(G, x, y, z, o = {}) {
    plain(G, () => {
      const mat = o.mat ?? 'white', w = o.w ?? 220, d = o.d ?? 140, h = o.h ?? 150, rh = o.rh ?? 80, x0 = x - w / 2, x1 = x + w / 2, z1 = z + d, zm = z + d / 2, sd = o.seed ?? 1;
      const wall = o.tint ?? [0.5, 0.48, 0.5], roof = o.roofTint ?? [0.3, 0.3, 0.38], ov = 12, ye = y + h - 4, yr = y + h + rh;
      G.box(mat, x0, y, z, x1, y + h, z1, { faces: 'FLR', tint: wall, vary: 0.24 });
      // 12-23: the roof in courses, each light at its lower edge and dark under the one above, the texture small on it (one slab of cracked earth with pebbles as big as a door lay on every far house)
      const nr = Math.max(4, Math.round(rh / 17)), RL = (f) => [ye + (yr - ye) * f, z - ov + (zm - z + ov) * f];
      for (let i = 0; i < nr; i++) { const [ya, za] = RL(i / nr), [yb, zb] = RL((i + 1) / nr), e = 0.92 + 0.3 * hash(sd, i + 3), l = [e * 1.12, e * 1.1, e * 1.06], dk = [e * 0.6, e * 0.6, e * 0.64], u = hash(i, sd) * 0.7, W2 = (w + ov * 2) / 150; G.quad4(mat, [x0 - ov, ya - 1.6, za - 1.6], [x1 + ov, ya - 1.6, za - 1.6], [x1 + ov, yb, zb], [x0 - ov, yb, zb], [0, 0.6, -0.8], { tint: roof, vary: 0.1, keep: true, uv: [[u, 0.16], [u + W2, 0.16], [u + W2, 0], [u, 0]], mul: [l, l, dk, dk] }); }
      for (const sx of [-1, 1]) { const xe = sx < 0 ? x0 : x1; G.tri(mat, [xe, y + h, z], [xe, y + h, z1], [xe, yr, zm], [sx, 0, 0], { tint: wall, k: 0.82, vary: 0.2, keep: true }); }
      const cx = x0 + w * (0.2 + 0.6 * hash(sd, 2.1));
      G.box(mat, cx - 11, yr - rh * 0.5, zm - 11, cx + 11, yr + 16, zm + 11, { faces: 'FLRT', tint: wall, k: 0.8, vary: 0.1 });
      const nw = Math.max(1, Math.round(w / 100));
      const first = (o.lit ?? 0) > 0 ? Math.floor(hash(sd, 8.8) * nw) : -1, dark = { tint: [wall[0] * 0.3, wall[1] * 0.3, wall[2] * 0.34], vary: 0, k: 0.7 };
      for (let i = 0; i < nw; i++) {
        const wx = x0 + w * (i + 0.5) / nw, on = i === first || (o.lit ?? 0) > hash(sd + i * 3.7, 5.1), wh = Math.min(34, h * 0.3), wy = y + h * 0.42;   // DETAIL: every lived-in house has at least one lit window
        G.quad(mat, [wx - 11, wy, z - 0.9], [22, 0, 0], [0, wh, 0], [0, 0, -1], on ? { emis: o.emis ?? 1.9, tint: o.glow ?? [1, 0.6, 0.26], fog: 0.55 } : { tint: [0.1, 0.1, 0.13], vary: 0, k: 0.6 });
        if (on) { G.quad(mat, [wx - 1.2, wy, z - 1.6], [2.4, 0, 0], [0, wh, 0], [0, 0, -1], dark); G.quad(mat, [wx - 11, wy + wh * 0.5 - 1.1, z - 1.6], [22, 0, 0], [0, 2.2, 0], [0, 0, -1], dark); }   // the window's cross
      }
      G.quad(mat, [x0, y + h - 12, z - 0.6], [w, 0, 0], [0, 12, 0], [0, 0, -1], { tint: wall, vary: 0.1, k: 0.5 });                                                          // the shadow under the eaves
      const dx = x0 + w * (0.24 + 0.5 * hash(sd, 4.4)); G.quad(mat, [dx - 13, y, z - 0.9], [26, 0, 0], [0, Math.min(60, h * 0.42), 0], [0, 0, -1], dark);                     // a door
      const sx = hash(sd, 6.6) > 0.5 ? 1 : -1, lx = sx > 0 ? x1 : x0 - w * 0.3;                                                                                              // a lean-to against one gable
      G.box(mat, lx, y, z + d * 0.2, lx + w * 0.3, y + h * 0.5, z1, { faces: sx > 0 ? 'FR' : 'FL', tint: wall, vary: 0.2, k: 0.86 });
      G.quad4(mat, [lx - 5, y + h * 0.48, z + d * 0.2 - 8], [lx + w * 0.3 + 5, y + h * 0.48, z + d * 0.2 - 8], [lx + w * 0.3 + 5, y + h * 0.7, z1], [lx - 5, y + h * 0.7, z1], [0, 0.8, -0.6], { tint: roof, vary: 0.3, keep: true });
    });
  },
  /** DETAIL: a hedge along a line - a lumpy front and top whose crest goes up and down, bulging in and out (not a straight slope): { x, z, x1, z1, h, seg, depth, to, tint, seed } */
  hedge(G, x, y, z, o = {}) {
    plain(G, () => {
      const dx = o.x1 - x, dz = o.z1 - z, [nx, nz, len] = facing(x, z, dx, dz, o.to), n = Math.max(2, Math.round(len / (o.seg ?? 56))), h = o.h ?? 46, dep = o.depth ?? 22, sd = o.seed ?? 1, mat = o.mat ?? 'white', tint = o.tint ?? [0.2, 0.3, 0.2];
      const H = (i) => h * (0.62 + 0.5 * hash(i * 1.3 + sd, 2.2)), B = (i) => (i % 2 ? 0.55 : -0.25) * dep * (0.6 + 0.8 * hash(sd, i + 3.1));
      for (let i = 0; i < n; i++) {
        const a = i / n, b = (i + 1) / n, fa = [x + dx * a + nx * B(i), y, z + dz * a + nz * B(i)], fb = [x + dx * b + nx * B(i + 1), y, z + dz * b + nz * B(i + 1)];
        const ta = [fa[0] - nx * 4, y + H(i), fa[2] - nz * 4], tb = [fb[0] - nx * 4, y + H(i + 1), fb[2] - nz * 4], kk = (o.k ?? 1) * (0.8 + 0.4 * hash(i, sd + 5));
        G.quad4(mat, fa, fb, tb, ta, [nx * 0.94, 0.34, nz * 0.94], { keep: true, vary: 0.3, k: kk * 0.82, tint });
        G.quad4(mat, ta, tb, [tb[0] - nx * dep, tb[1] - h * 0.12, tb[2] - nz * dep], [ta[0] - nx * dep, ta[1] - h * 0.12, ta[2] - nz * dep], [nx * 0.2, 0.98, nz * 0.2], { keep: true, vary: 0.3, k: kk * 1.16, tint });
      }
    });
  },
  /** DETAIL: bushes scattered over a patch (x, z = its near left corner): low faceted domes of two or three sizes: { w, d, n, h, tint, seed } */
  bushes(G, x, y, z, o = {}) {
    plain(G, () => {
      const mat = o.mat ?? 'white', n = o.n ?? 8, sd = o.seed ?? 1, T = o.tint ?? [0.2, 0.3, 0.2];
      for (let i = 0; i < n; i++) {
        const px = x + o.w * hash(i * 1.37 + sd, 2.9), pz = z + o.d * hash(sd * 2.1, i * 3.1 + 1), h = (o.h ?? 50) * (0.55 + 0.7 * hash(i, sd + 8)), r = h * (0.7 + 0.4 * hash(sd, i + 2));
        G.lathe(mat, px, pz, [[r, y], [r * 0.92, y + h * 0.5], [r * 0.5, y + h * 0.9], [0, y + h]], 5, { a0: hash(i, sd) * 1.2, tint: T, vary: 0.34, flat: true, k: (o.k ?? 1) * (0.8 + 0.4 * hash(i + 3, sd)), sq: 0.8, shade: (qx, qy) => 0.7 + 0.42 * Math.min(1, Math.max(0, (qy - y) / h)) });
      }
    });
  },
  gravefield(G, x, y, z, o = {}) {
    plain(G, () => {
      const mat = o.mat ?? 'white', n = o.n ?? 12, sd = o.seed ?? 1, T = o.tint ?? [0.5, 0.52, 0.6];
      for (let i = 0; i < n; i++) {
        const px = x + o.w * hash(i * 1.37 + sd, 2.9), pz = z + o.d * hash(sd * 2.1, i * 3.1 + 1), h = (o.h ?? 70) * (0.6 + 0.6 * hash(i, sd + 8)), w = h * (0.34 + 0.12 * hash(sd, i)), lean = (hash(i + 2, sd * 5) - 0.5) * h * 0.24, q = { tint: T, vary: 0.25, k: o.k ?? 1, keep: true };
        if (i % 4 === 3) {   // a cross: a shaft and a bar
          G.quad4(mat, [px - w * 0.2, y, pz], [px + w * 0.2, y, pz], [px + w * 0.2 + lean, y + h * 1.25, pz], [px - w * 0.2 + lean, y + h * 1.25, pz], [0, 0, -1], q);
          G.quad4(mat, [px - w * 0.75 + lean * 0.7, y + h * 0.8, pz - 1], [px + w * 0.75 + lean * 0.7, y + h * 0.8, pz - 1], [px + w * 0.75 + lean * 0.8, y + h, pz - 1], [px - w * 0.75 + lean * 0.8, y + h, pz - 1], [0, 0, -1], q);
        } else {             // a slab with a pointed or a flat head, a side and a top so that it has a thickness from the game camera
          const th = w * 0.36, a = [px - w / 2, y, pz], b = [px + w / 2, y, pz], c = [px + w / 2 + lean, y + h * 0.84, pz], d = [px - w / 2 + lean, y + h * 0.84, pz], t = [px + lean * 1.1, y + h, pz];
          G.quad4(mat, a, b, c, d, [0, 0, -1], q); G.tri(mat, d, c, t, [0, 0, -1], q);
          G.quad4(mat, [d[0], d[1], pz], [t[0], t[1], pz], [t[0], t[1], pz + th], [d[0], d[1], pz + th], [-0.5, 0.86, 0], { ...q, k: (o.k ?? 1) * 1.2 });
          G.quad4(mat, [t[0], t[1], pz], [c[0], c[1], pz], [c[0], c[1], pz + th], [t[0], t[1], pz + th], [0.5, 0.86, 0], { ...q, k: (o.k ?? 1) * 1.1 });
        }
      }
    });
  },
  farwall(G, x, y, z, o = {}) {
    plain(G, () => {
      const dx = o.x1 - x, dz = o.z1 - z, [nx, nz, len] = facing(x, z, dx, dz, o.to), h = o.h ?? 160, mat = o.mat ?? 'fieldstone', tint = o.tint, ux = dx / len, uz = dz / len, th = o.th ?? 26;
      const P = (u, yy, wd) => [x + ux * u + nx * wd, yy, z + uz * u + nz * wd], N = [nx, 0, nz], q = { keep: true, vary: 0.2, tint, k: o.k ?? 1, cell: o.cell ?? 200 };
      G.quad4(mat, P(0, y, 0), P(len, y, 0), P(len, y + h, 0), P(0, y + h, 0), N, q);
      G.quad4(mat, P(0, y + h, 3), P(len, y + h, 3), P(len, y + h + 7, 3), P(0, y + h + 7, 3), N, { ...q, k: (o.k ?? 1) * 1.15, vary: 0.08 });
      G.quad4(mat, P(0, y + h + 7, 3), P(len, y + h + 7, 3), P(len, y + h + 7, -th), P(0, y + h + 7, -th), [0, 1, 0], { ...q, k: (o.k ?? 1) * 1.1, vary: 0.08 });
      const np = Math.max(1, Math.round(len / (o.piers ?? 260)));
      for (let i = 0; i <= np; i++) { const u = len * i / np; G.quad4(mat, P(u - 13, y, 7), P(u + 13, y, 7), P(u + 13, y + h + 16, 7), P(u - 13, y + h + 16, 7), N, { ...q, k: (o.k ?? 1) * 1.08 }); G.quad4(mat, P(u - 13, y + h + 16, 7), P(u + 13, y + h + 16, 7), P(u + 13, y + h + 16, -th), P(u - 13, y + h + 16, -th), [0, 1, 0], { ...q, k: (o.k ?? 1) * 1.15 }); }
    });
  },
});

// Wall dressing (a wall part's kit.hang list, like sign / banner / sconce): what a hundred years do to a front, and what a feast hangs on it.
//   { type: 'boards', u, y, w, h, n }        planks nailed across a window or a door (u = its middle, y = its foot)
//   { type: 'crack',  u, y, len, seed }      a crack running up the face from (u, y)
//   { type: 'ivy',    u, y, w, h, seed }     ivy climbing from the foot of the wall (u = middle of the patch, y = its foot)
//   { type: 'drape',  u, y, w, sag, c }      a cloth swag hung between two hooks (u = middle, y = height of the hooks)
Object.assign(WALLPROPS, {
  boards(G, F, s) {
    const n = s.n ?? 3, w = s.w ?? 60, h = s.h ?? 90;
    for (let i = 0; i < n; i++) {
      const yy = s.y + h * (i + 0.5) / n + (hash(i, s.u) - 0.5) * h * 0.16, sl = (hash(s.u, i + 3) - 0.5) * 0.34 * w, th = 6.5 + 2 * hash(i + 7, s.u), u0 = s.u - w / 2 - 7, u1 = s.u + w / 2 + 7, q = { tint: [0.74 + 0.2 * hash(i, 5), 0.62, 0.5], vary: 0.2, k: 0.9 };
      G.quad4('timber', F.pt(u0, yy - th - sl / 2, 3.4), F.pt(u1, yy - th + sl / 2, 3.4), F.pt(u1, yy + th + sl / 2, 3.4), F.pt(u0, yy + th - sl / 2, 3.4), F.n, q);
      G.quad4('timber', F.pt(u0, yy + th - sl / 2, 3.4), F.pt(u1, yy + th + sl / 2, 3.4), F.pt(u1, yy + th + sl / 2, 0), F.pt(u0, yy + th - sl / 2, 0), [0, 1, 0], { ...q, k: 1.1 });
    }
  },
  crack(G, F, s) {
    const len = s.len ?? 160, n = Math.max(3, Math.round(len / 26)), sd = s.seed ?? 1, q = { vary: 0.2, mul: CRK }, qt = { vary: 0, mul: [CRK[0], CRK[0], CRK[1]] };
    let u = s.u, y = s.y, wd = 1.5;   // LOOK-VERIFY: half-width at the foot 2.2 (was 3.4: at the church door the crack read as a black ribbon laid on the wall)
    for (let i = 0; i < n; i++) {
      const nu = u + (hash(i + sd, s.u) - 0.5) * 30 + (s.lean ?? 0) * len / n, ny = y + len / n * (0.7 + 0.6 * hash(sd, i + 2)), nw = wd * 0.8;
      G.quad4('white', F.pt(u - wd, y, 0.7), F.pt(u + wd, y, 0.7), F.pt(nu + nw, ny, 0.7), F.pt(nu - nw, ny, 0.7), F.n, q);
      if (i % 2 === 1) { const bu = u + (hash(i, sd + 9) > 0.5 ? 1 : -1) * (16 + 14 * hash(sd, i)), by = y + 16 + 10 * hash(i, sd); G.tri('white', F.pt(u - 1, y, 0.7), F.pt(u + 1, y + 2, 0.7), F.pt(bu, by, 0.7), F.n, qt); }
      u = nu + (i % 3 === 2 ? (hash(sd, i + 5) - 0.5) * 9 : 0); y = ny; wd = nw;
    }
  },
  ivy(G, F, s) {
    const w = s.w ?? 120, h = s.h ?? 180, sd = s.seed ?? 1, n = s.n ?? Math.max(10, Math.round(w * h / 1000));
    for (let i = 0; i < n; i++) {
      const t = hash(i * 1.3 + sd, 4.1), yy = s.y + h * t * t, sp = w * 0.5 * (1 - 0.72 * t * t), uu = s.u + (hash(sd * 2.2, i * 1.9) - 0.5) * 2 * sp, r = (7 + 10 * hash(i, sd + 3)) * (1 - 0.35 * t), a0 = hash(i + sd, 8.8) * 6.28, pr = 1.2 + 2.6 * hash(i, sd), pts = [];
      for (let k = 0; k < 5; k++) { const a = a0 + k * 1.2566, rr = r * (0.62 + 0.38 * hash(i * 5 + k, sd)); pts.push(F.pt(uu + Math.cos(a) * rr, yy + Math.sin(a) * rr * 0.9, pr)); }
      G.poly('white', pts, F.n, { tint: [0.07 + 0.05 * hash(i, 1.1), 0.12 + 0.08 * hash(sd, i * 2.7), 0.07], vary: 0.3, k: 0.8 + 0.5 * hash(i + 4, sd) });   // dark, small leaves: a mass of ivy, not green tiles
    }
  },
  drape(G, F, s) {
    const w = s.w ?? 200, sag = s.sag ?? 34, c = s.c ?? [0.9, 0.86, 0.74], n = 8, dp = s.drop ?? 26, w0 = 5;
    const yt = (t) => s.y - sag * 4 * t * (1 - t);
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, ua = s.u - w / 2 + w * a, ub = s.u - w / 2 + w * b, k = 0.86 + 0.24 * Math.sin(i * 1.9 + s.u);
      G.quad4('cloth', F.pt(ua, yt(a) - dp, w0 + Math.sin(i * 1.7) * 1.6), F.pt(ub, yt(b) - dp, w0 + Math.sin(i * 1.7 + 1.7) * 1.6), F.pt(ub, yt(b), w0), F.pt(ua, yt(a), w0), F.n, { tint: c, vary: 0.14, k });
    }
    for (const e of [-1, 1]) { const ue = s.u + e * w / 2; G.quad4('cloth', F.pt(ue - 7, s.y - dp - 46, w0 + 1), F.pt(ue + 7, s.y - dp - 46, w0 + 1), F.pt(ue + 9, s.y + 4, w0 + 1), F.pt(ue - 9, s.y + 4, w0 + 1), F.n, { tint: c, vary: 0.12, k: 0.9 }); G.tube('metal', F.pt(ue, s.y + 4, 0), F.pt(ue, s.y + 4, w0 + 2), 1.5, 1.5, 4, { vary: 0, k: 0.7, keep: true }); }
  },
});
