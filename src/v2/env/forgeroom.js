// PIECE 4 (2026-12-24, lane FORGE-A; docs/v2/ENV_KIT.md 28.2): what breaks the forge's floor and tells of its men. Same shape as iron.js: PROPS[name](G, x, y, z, o); x, z = the middle of the foot, `rot` in radians for the side walls.
// The number in [ ] = triangles with the default options (tools/v2/forge_yard.mjs --count). Nothing here has a collision: the area gives a `solid` where one is wanted.
import { hash, sm, vnoise } from './geo.js';
import { define, at, box8, bar, rivet, pal, night, lerp, glow, pool, shadow, vein, crooked, coals, UP, FWD, SX, SZ, STILL, EMBER } from './iron.js';

/** a frame that lies on the ground: P(u, h, w) with u along x (or z), h = away from the camera (or to the left), w = up */
const ground = (x, y, z, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return (u, h, w = 0) => [x + c * u - s * h, y + w, z + s * u + c * h]; };
/** a man's coat on a peg: two halves with a fold between them, two sleeves, a collar */
function coat(G, P, u, h, w, l, c, sd) {
  const q = (k) => ({ tint: c.map((e) => e * k), vary: 0.22, keep: true }), j = (hash(sd, 1) - 0.5) * 3;
  for (const s of [-1, 1]) { G.quad4('cloth', P(u, h - l, 9 + 3 * hash(sd, 2)), P(u + s * w * 0.55 + j, h - l - 3 * hash(sd, s + 4), 4), P(u + s * w * 0.42, h - 7, 4), P(u, h, 7), FWD, q(s < 0 ? 1.12 : 0.72)); G.quad4('cloth', P(u + s * w * 0.4, h - 8, 5), P(u + s * w * 0.62 + j, h - l * 0.68, 3), P(u + s * w * 0.4 + j, h - l * 0.7, 7), P(u + s * w * 0.22, h - 7, 8), FWD, q(s < 0 ? 0.92 : 0.58)); }
}

/** COAL AND SLAG spilled on the floor: { w 160, d 90, n 22, hot 0..1 (how many still glow) } single round lumps, thinner to the rim: about 14 triangles each, n * 0.62 of them */
function spill(G, x, y, z, o = {}) {
  const w = (o.w ?? 160) / 2, d = (o.d ?? 90) / 2, n = Math.round((o.n ?? 22) * 0.62), H = o.h ?? 0, S = o.s ?? 1, y0 = y, sd = o.seed ?? x * 0.13 + z * 0.07, hot = o.hot ?? 0;
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + sd, r = Math.sqrt((i + 0.3) / n), cx = x + Math.cos(a) * w * r, cz = z + Math.sin(a) * d * r, s = S * lerp(8.4, 3.4, r) * (0.7 + 0.6 * hash(i, sd)), y = y0 + H * Math.max(0, 1 - r * r) - (H ? s * 0.5 : 0), h = hash(i + 5, sd) < hot, q = 0.72 + 0.5 * hash(i, 9);
    const foot = (p) => { const k = Math.max(0, 1 - (p[1] - y) / (s * 0.6)); return [0.05 + 0.75 * k, 0.045 + 0.085 * k, 0.05 + 0.02 * k]; };   // a coal that still lives: black above, red where it lies on the others
    if (h) G.lathe('white', cx, cz, [[s, y + 0.2], [s * 0.78, y + s * 0.62], [0, y + s * 0.9]], 5, { sq: q, keep: true, emis: foot, fog: 0.5 }); else broken(G, cx, y, cz, s, q, i + sd, hash(i, 3) > 0.6 ? [0.14, 0.134, 0.155] : [0.095, 0.092, 0.11]); }
}
/** one dead coal: a broken stone of flat faces, each lit by the way it looks (a face towards the light shines like glass, the one away from it is black): 16 triangles */
function broken(G, x, y, z, s, q, sd, T) {
  const m = 5, ring = (r, h, k) => Array.from({ length: m }, (_, i) => { const a = (i + 0.5 * hash(k, sd)) / m * 6.2832 + sd * 1.7, e = r * (0.8 + 0.4 * hash(i + k * 7, sd)); return [x + Math.cos(a) * e, y + h * (0.8 + 0.4 * hash(i * 3 + k, sd + 2)), z + Math.sin(a) * e * q]; }), A = ring(s, 0.2, 1), B = ring(s * 0.86, s * 0.52, 2), C = [x + s * 0.2 * (hash(sd, 4) - 0.5), y + s * (0.78 + 0.2 * hash(sd, 5)), z], mid = [x, y + s * 0.2, z];
  const t = (a, b, c, i) => { let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]; const l = Math.hypot(...n) || 1, g = [(a[0] + b[0] + c[0]) / 3 - mid[0], (a[1] + b[1] + c[1]) / 3 - mid[1], (a[2] + b[2] + c[2]) / 3 - mid[2]], f = (n[0] * g[0] + n[1] * g[1] + n[2] * g[2] < 0 ? -1 : 1) / l; n = [n[0] * f, n[1] * f, n[2] * f];
    const k = 0.42 + 1.15 * Math.max(0, n[0] * -0.42 + n[1] * 0.78 + n[2] * -0.46) ** 2 + (hash(i, sd + 7) > 0.86 ? 0.7 : 0), M = [k, k, k * 1.05]; G.tri('white', a, b, c, n, { tint: T, vary: 0, keep: true, mul: [M, M, M] }); };
  for (let i = 0; i < m; i++) { const j = (i + 1) % m; t(A[i], A[j], B[j], i); t(A[i], B[j], B[i], i); t(B[i], B[j], C, i + 5); }
}

define({
  /** A GRATE let into the floor with the fire's light under it. { w 130, d 84, hot 0..1 (1), white: 1697's white-orange } bars run along z. The area adds the `light` over it [about 110 triangles] */
  floorgrate(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 130) / 2, d = (o.d ?? 84) / 2, k = o.hot ?? 1, P = at(x, y, z), I = { tint: C.dark, vary: 0.2 }, m = 5, T = old ? [1.3, 0.2, 0.06] : [1.9, 0.86, 0.24];
    for (let i = 0; i < m; i++) for (let j = 0; j < 2; j++) { const u = (a) => lerp(-w, w, a / m), v = (b) => lerp(-d, d, b / 2), e = (a, b) => { const r = Math.hypot((a / m - 0.5) * 1.9, (b / 2 - 0.42) * 1.5), q = k * Math.max(0.06, (1 - 0.95 * r) * (0.55 + 0.7 * hash(a + x, b + z))); return [q, q * (0.55 + 0.45 * q), q * q]; }; G.quad4('white', P(u(i), 0.5, v(j)), P(u(i + 1), 0.5, v(j)), P(u(i + 1), 0.5, v(j + 1)), P(u(i), 0.5, v(j + 1)), UP, { emis: 1, tint: T, mul: [e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1)], fog: 0.4, keep: true }); }
    for (const s of [-1, 1]) { box8(G, 'metal', P, s * w - 5, s * w + 5, 0, 3, -d - 5, d + 5, { ...I, tint: C.iron, faces: 'LRT', tk: 1.5 }); box8(G, 'metal', P, -w, w, 0, 3, s * d - 5, s * d + 5, { ...I, tint: C.iron, faces: 'FT', tk: 1.5 }); }
    const n = Math.round(w * 2 / 12); for (let i = 1; i < n; i++) { const u = lerp(-w, w, i / n); box8(G, 'metal', P, u - 2.7, u + 2.7, 0.8, 2.6, -d + 5, d - 5, { ...I, faces: 'T', tk: 1.2 }); } box8(G, 'metal', P, -w + 5, w - 5, 1, 3, -2.6, 2.6, { ...I, faces: 'FT', tk: 1.4 });
    if (k > 0) pool(G, x, y, z - 6, Math.max(w, d) * 1.9, (old ? [0.8, 0.12, 0.05] : [0.95, 0.48, 0.17]).map((c) => c * k), 0.4, old ? EMBER : {});
  },
  /** RAILS of the coal cart: { l 400, gauge 46, gap: [u0, u1] torn out } along x (rot 1.5708: along z). Two worn rails on flat sleepers [about 16 a hundred] */
  tramrail(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), l = (o.l ?? 400) / 2, g = (o.gauge ?? 46) / 2, P = at(x, y, z), n = Math.round(l * 2 / 100), [a, b] = o.gap ?? [1e9, 1e9];
    for (let i = 0; i < Math.round(l * 2 / 42); i++) { const u = -l + 21 + i * 42, j = 5 * (hash(i, x) - 0.5); if (u > a && u < b) continue; box8(G, old ? 'charred' : 'timber', P, u - 6, u + 6, 0, 1.4, -g - 13 + j, g + 13 + j, { faces: 'FT', tint: old ? [0.5, 0.45, 0.45] : C.wood, vary: 0.3, tk: 1.1 }); }
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u0 = lerp(-l, l, i / n), u1 = lerp(-l, l, (i + 1) / n); if (u1 > a + 8 && u0 < b - 8) continue; box8(G, 'metal', P, u0, u1, 1, 5, s * g - 2.4, s * g + 2.4, { tint: C.iron, k: 1.15, faces: 'FT', tk: 1.5, vary: 0.3 }); }
  },
  /** THE COAL CART on its four wheels: { l 84, load 0..1, tip: true (thrown over, tonight) } along x [about 250 triangles] */
  coalcart(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), l = (o.l ?? 84) / 2, tip = o.tip ?? false, t = tip ? 1.15 : 0, ct = Math.cos(t), st = Math.sin(t), Q = at(x, y, z), P = (u, h, w) => { const v = w + 24, q = tip ? [u, v * st + h * ct + (tip ? 2 : 0), v * ct - h * st] : [u, h, w]; return Q(q[0], q[1], tip ? q[2] : q[2]); }, I = { tint: C.iron, vary: 0.2, keep: true }, H0 = 15, H1 = 52;
    const f = (a, b, c, d, k, inn) => G.quad4('metal', a, b, c, d, inn ?? [0, 0.3, -1], { ...I, k }), W = 21, T = 28;
    f(P(-l + 9, H0, W), P(l - 9, H0, W), P(l, H1, T), P(-l, H1, T), 0.95); f(P(-l + 9, H0, -W), P(-l + 9, H0, W), P(-l, H1, T), P(-l, H1, -T), 0.75, [-1, 0.2, 0]); f(P(l - 9, H0, W), P(l - 9, H0, -W), P(l, H1, -T), P(l, H1, T), 0.8, [1, 0.2, 0]); f(P(-l + 9, H0, -W), P(l - 9, H0, -W), P(l, H1, -T), P(-l, H1, -T), 0.45);
    if (tip) f(P(-l + 9, H0, -W), P(l - 9, H0, -W), P(l - 9, H0, W), P(-l + 9, H0, W), 0.6, UP);
    for (const [a, b] of [[P(-l, H1, T), P(l, H1, T)], [P(-l, H1, -T), P(-l, H1, T)], [P(l, H1, T), P(l, H1, -T)], [P(-l, H1, -T), P(l, H1, -T)]]) G.tube('metal', a, b, 2.4, 2.4, 5, { ...I, tint: C.edge });
    for (const u of [-l * 0.52, l * 0.52]) for (const s of [-1, 1]) { const c = P(u, 11, s * 23), e = P(u, 11, s * 27), n = 9; for (let i = 0; i < n; i++) { const p = (k, h) => { const A = k / n * 6.2832, r = P(u + Math.cos(A) * 10, 11 + Math.sin(A) * 10, s * h); return r; }; G.tri('metal', p(i, 27), p(i + 1, 27), e, FWD, { ...I, tint: C.dark, k: 0.8 + 0.4 * Math.sin(i) }); if (!tip) G.quad4('metal', p(i, 23), p(i + 1, 23), p(i + 1, 27), p(i, 27), UP, { ...I, k: 0.7 }); } void c; }
    if (!tip && (o.load ?? 1) > 0) spill(G, x, y + H1 - 10, z, { w: l * 1.8, d: T * 1.8, n: 34, h: 20 * (o.load ?? 1), s: 1.35 });
    if (tip) spill(G, x + 8, y, z - 46, { w: 104, d: 60, n: 30, h: 13, s: 1.2 });
    shadow(G, x, y, z, l + 12, 32, 0.6);
  },
  coalspill: spill,
  /** CRACKS in the floor with a dull ember in them (tonight; never bright: bright red on the ground is a blow that comes). { l 180, a 0, n 3 } 32 a crack */
  floorcracks(G, x, y, z, o = {}) { const P = ground(x, y, z, o.a ?? 0), l = o.l ?? 180; for (let i = 0; i < (o.n ?? 3); i++) vein(G, P, crooked(-l / 2 + 40 * i, 24 * (i % 2 ? 1 : -1), (i - 1) * 0.5, 8, l / 9, x + i * 3), 1.7, 0.6, { k: o.k ?? 0.42, hot: [1.3, 0.24, 0.06], cold: [0.05, 0.03, 0.035] }); },
  /** BOARDS left of a burnt floor or a burnt bed: { w 200, d 110, n 6 } flat, crossed by chance: 8 each */
  burntboards(G, x, y, z, o = {}) { const w = o.w ?? 200, d = o.d ?? 110, n = o.n ?? 6; for (let i = 0; i < n; i++) { const a = (hash(i, x) - 0.5) * 1.1 + (o.a ?? 0), P = at(x + (hash(i, 2 + z) - 0.5) * w * 0.5, y + (i % 3) * 2.4, z + (hash(z, i) - 0.5) * d, a), l = w * (0.22 + 0.2 * hash(i, 9)); box8(G, 'charred', P, -l, l, 0, 4, -7, 7, { faces: 'FLRT', tint: o.tint ?? [0.4, 0.35, 0.36], vary: 0.4, tk: 1.35, uo: hash(i, 4) }); } },
  /** A BAND of riveted copper along a wall or on the edge of a floor (1697; tonight the same band, black and green): { w 300, h 34, y0 0, flat: true (it lies on the floor, h deep) } z = the wall [about 12 a hundred] */
  copperband(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 300) / 2, h = o.h ?? 34, h0 = o.y0 ?? 0, P = o.flat ? ((A) => (u, a, b) => A(u, b * 0.5, -a + h / 2))(at(x, y, z)) : at(x, y, z), n = Math.max(1, Math.round(w / 40)), N = o.flat ? UP : FWD, q = { tint: C.copper.map((e) => e * (old ? 0.8 : 0.95)), vary: 0.3, keep: !!o.flat };
    for (let i = 0; i < n; i++) { const u0 = lerp(-w, w, i / n), u1 = lerp(-w, w, (i + 1) / n), k = 0.82 + 0.36 * hash(i, x); G.quad4('metal', P(u0 + 0.8, h0, 3), P(u1 - 0.8, h0, 3), P(u1 - 0.8, h0 + h, 3), P(u0 + 0.8, h0 + h, 3), N, { ...q, k, mul: [[0.72, 0.72, 0.72], [0.72, 0.72, 0.72], [1.15, 1.15, 1.15], [1.15, 1.15, 1.15]] }); if (!o.flat) { G.quad4('metal', P(u0, h0 + h, 3), P(u1, h0 + h, 3), P(u1, h0 + h, 0), P(u0, h0 + h, 0), UP, { ...q, k: 1.5 }); rivet(G, P(u0 + 7, h0 + h - 7, 3), SX, UP, [0, 0.05, -0.6], 2.2, C.brass); rivet(G, P(u0 + 7, h0 + 7, 3), SX, UP, [0, 0.05, -0.6], 2.2, C.brass); } else rivet(G, P(u0 + 7, h * 0.5, 4), SX, SZ, [0, 0.6, 0], 2.4, C.brass); }
  },
  /** COATS on their pegs, a cap, a leather apron (1697; tonight the board with one burnt rag): { w 150, h 128, n 4 } z = the wall [about 90 triangles] */
  coatpegs(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 150) / 2, h = o.h ?? 128, n = o.n ?? 4, P = at(x, y, z), K = [[0.26, 0.42, 0.72], [0.62, 0.4, 0.24], [0.5, 0.48, 0.42], [0.24, 0.36, 0.6], [0.66, 0.3, 0.2]]; box8(G, 'timber', P, -w, w, h, h + 12, 0, 4, { tint: C.wood, vary: 0.2, tk: 1.4 });
    for (let i = 0; i < n; i++) { const u = lerp(-w, w, (i + 0.5) / n), m = (o.seed ?? 0) + i; G.tube('metal', P(u, h + 5, 4), P(u, h + 8, 11), 1.4, 1.4, 4, { tint: C.edge }); if (old) { if (i === 1) coat(G, P, u, h + 4, 22, 40, [0.16, 0.14, 0.15], m); continue; } if (m % 4 === 3) { G.lathe('cloth', P(u, 0, 9)[0], P(u, 0, 9)[2], [[10, y + h - 4], [9, y + h + 3], [4, y + h + 8], [0, y + h + 9]], 8, { tint: K[m % 5] }); continue; } coat(G, P, u, h + 4, 30, 58 + 10 * hash(m, 2), K[m % 5], m); }
  },
  /** A LAMP of the forge on a chain from above: an iron cage with a flame. { h 190 (its foot over the floor), l 200 (chain) , lit } [about 60 triangles] */
  cagelamp(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), lit = o.lit ?? !old, b = y + (o.h ?? 190), s = o.s ?? 1.25; G.tube('metal', [x, b + 26 * s, z], [x, b + 26 * s + (o.l ?? 200), z], 1.2, 1.2, 4, { tint: C.iron, keep: true });
    G.lathe('metal', x, z, [[8 * s, b], [9 * s, b + 3 * s]], 8, { tint: C.iron, keep: true }); G.lathe('white', x, z, [[5.6 * s, b + 3 * s], [7 * s, b + 10 * s], [5 * s, b + 18 * s]], 8, lit ? { emis: 1, tint: [2, 1.32, 0.56], fog: 0.4, keep: true } : { tint: [0.1, 0.1, 0.12], keep: true }); G.lathe('metal', x, z, [[11 * s, b + 18 * s], [5 * s, b + 24 * s], [0, b + 27 * s]], 8, { tint: old ? C.dark : C.copper, keep: true });
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; if (Math.sin(a) > 0.2) continue; G.tube('metal', [x + Math.cos(a) * 8.4 * s, b + 2, z + Math.sin(a) * 8.4 * s], [x + Math.cos(a) * 8 * s, b + 19 * s, z + Math.sin(a) * 8 * s], 1, 1, 4, { tint: C.iron, keep: true }); } if (lit) glow(G, x, b + 10 * s, z - 10, 38, [0.85, 0.5, 0.18]);
  },
  /** THE SHAFT the moon falls through: a barred opening high in a wall. { w 70, h 96, y0 170 } z = the wall [36 triangles] */
  moonshaft(G, x, y, z, o = {}) {
    const C = pal(night(o)), w = (o.w ?? 70) / 2, h = o.h ?? 96, h0 = o.y0 ?? 170, P = at(x, y, z), c = o.c ?? [0.72, 0.95, 1.5]; G.quad4('white', P(-w, h0, 0.8), P(w, h0, 0.8), P(w, h0 + h, 0.8), P(-w, h0 + h, 0.8), FWD, { emis: 1, tint: c, mul: [[0.35, 0.35, 0.4], [0.5, 0.5, 0.55], [1.2, 1.2, 1.2], [0.9, 0.9, 0.95]], fog: 0.3, keep: true });
    for (const s of [-1, 1]) box8(G, 'sootstone', P, s > 0 ? w : -w - 13, s > 0 ? w + 13 : -w, h0 - 10, h0 + h + 10, 0, 9, { tint: C.stone, tk: 1.3 }); box8(G, 'sootstone', P, -w - 16, w + 16, h0 - 14, h0, 0, 16, { tint: C.stone, tk: 1.6 }); for (const u of [-0.5, 0, 0.5]) box8(G, 'metal', P, u * w - 2, u * w + 2, h0, h0 + h, 1.4, 4.5, { tint: C.dark, faces: 'FL' }); box8(G, 'metal', P, -w, w, h0 + h * 0.5 - 2, h0 + h * 0.5 + 2, 1.4, 4.8, { tint: C.dark, faces: 'FT' }); glow(G, ...P(0, h0 + h * 0.6, 12), 46, [0.28, 0.42, 0.72], STILL);
  },
  /** LIGHT ON THE FLOOR in the shape of an opening: the floor's own stones, brighter. { mat, w 150, d 210, lean 60 (its far end lies so much further to the right), k 1.1, c, bars 3 } no seam: at its rim it is the floor [about 100 triangles] */
  lightpatch(G, x, y, z, o = {}) {
    const w = o.w ?? 150, d = o.d ?? 210, lean = o.lean ?? 60, k = o.k ?? 1.1, c = o.c ?? [0.8, 1, 1.4], nb = o.bars ?? 3, nu = nb * 4, nv = 5, p = (i, j) => [x + (i / nu - 0.5) * w + (j / nv - 0.5) * lean, y + 0.7, z + (j / nv - 0.5) * d], q = (i, j) => { const e = (i === 0 || i === nu || j === 0 || j === nv) ? 0 : 1, b = i % 4 === 0 ? 0.25 : 1, f = k * e * b * (0.8 + 0.4 * hash(i, j)); return [1 + f * c[0], 1 + f * c[1], 1 + f * c[2]]; }, A = (i, j) => { const e = (i === 0 || i === nu || j === 0 || j === nv) || i % 4 === 0 ? 0 : 0.055 * k; return [e * c[0], e * c[1], e * c[2]]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) G.quad4(o.mat ?? 'slabs', p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), UP, { ua: SX, va: SZ, vary: 0.22, keep: true, mul: [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], add: [A(i, j), A(i + 1, j), A(i + 1, j + 1), A(i, j + 1)] });
  },
  /** TORN EDGE of the iron floor where it fell: { l 500 } along z, the floor on its left (side 1) or right (-1): bent plates that hang into the hole, a beam under them [about 9 a plate] */
  tornedge(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), l = o.l ?? 500, s = o.side ?? 1, n = Math.round(l / 46); box8(G, 'metal', at(x, y, z), s > 0 ? -14 : -2, s > 0 ? 2 : 14, -34, -3, -l / 2, l / 2, { tint: C.rust, vary: 0.3, faces: s > 0 ? 'RF' : 'LF', cell: 60 });
    for (let i = 0; i < n; i++) { const z0 = z - l / 2 + i * 46 + 2, a = 8 + 44 * hash(i, z), b = 8 + 44 * hash(i + 1, z + 0.3), h0 = -a * (0.3 + 0.6 * hash(3, i)), h1 = -b * (0.3 + 0.6 * hash(3, i + 1)); G.quad4('ironfloor', [x, y + 0.4, z0], [x, y + 0.4, z0 + 42], [x + s * b, y + h1, z0 + 40], [x + s * a, y + h0, z0 + 3], [s * 0.5, 0.86, 0], { tint: [0.95, 0.8, 0.74], keep: true, vary: 0.3, ua: SZ, va: SX }); if (hash(i, 8) > 0.6) G.tube('metal', [x - s * 6, y - 14, z0 + 20], [x + s * (30 + 40 * hash(i, 5)), y - 30 - 40 * hash(5, i), z0 + 24], 2.2, 1.6, 5, { tint: C.rust, keep: true }); }
  },
  /** THE ROCK FAR BACK: a cave is dark, not empty. { w 900, h 420, red 1 (how much of the fire's last light lies on its foot), warm: of 1697, k 1, sd } it carries its own light (no lamp needed), no collision; z = its face, y = its foot [about 2 triangles for each 110 x 80] */
  rockface(G, x, y, z, o = {}) {
    const w = o.w ?? 900, h = o.h ?? 420, nx = Math.max(3, Math.round(w / 112)), ny = Math.max(2, Math.round(h / 82)), P = at(x, y, z, o.rot ?? 0), sd = o.sd ?? x * 0.01, red = o.red ?? 1, K = o.k ?? 1, F = o.warm ? [0.3, 0.15, 0.06] : [0.24, 0.045, 0.03];
    const v = (i, j) => { const e = i === 0 || i === nx ? 0 : 1; return P(-w / 2 + w * i / nx + e * 62 * (hash(i + sd, j) - 0.5), h * j / ny + (j === 0 ? 0 : 46 * (hash(j, i + sd) - 0.5)), 90 * (vnoise(i * 0.7 + sd, j * 0.8) - 0.5) + 26 * hash(i, j + sd) - j * 9); };
    const c = (i, j) => { const t = j / ny, m = Math.max(0, 1 - Math.abs(i / nx - 0.5) * 1.5), g = (0.55 + 0.9 * hash(i + sd, j + 2)) * K, f = red * m * Math.max(0, 1 - t * 2.6) ** 1.4 * g, b = g * lerp(1, 0.3, t); return [0.11 * b + F[0] * f, 0.095 * b + F[1] * f, 0.105 * b + F[2] * f]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) G.quad4('slabs', v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1), FWD, { emis: 1, tint: [1.5, 1.45, 1.5], keep: true, tile: 520, mul: [c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1)], fog: 0 });
  },
  /** THE MOUTH of the coal passage in a wall: a low black arch with a worn iron rim. { w 150, h 150 } z = the wall [about 40 triangles] */
  coalmouth(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 150) / 2, h = o.h ?? 150, hs = h * 0.55, P = at(x, y, z), n = 8, p = (i, k, d) => { const a = i / n * 3.1416; return P(-Math.cos(a) * w * k, hs + Math.sin(a) * (h - hs) * k, d); }, D = { emis: 1, tint: old ? [0.035, 0.02, 0.022] : [0.09, 0.05, 0.03], keep: true };
    G.quad4('white', P(-w, 0, 0.8), P(w, 0, 0.8), P(w, hs, 0.8), P(-w, hs, 0.8), FWD, D); for (let i = 0; i < n; i++) { G.tri('white', p(i, 1, 0.8), p(i + 1, 1, 0.8), P(0, hs, 0.8), FWD, D); G.quad4('sootstone', p(i, 1, 6), p(i + 1, 1, 6), p(i + 1, 1.2, 6), p(i, 1.2, 6), FWD, { tint: C.stone, k: 0.85 + 0.4 * hash(i, 3), keep: true }); } for (const s of [-1, 1]) box8(G, 'sootstone', P, s > 0 ? w : -w * 1.2, s > 0 ? w * 1.2 : -w, 0, hs, 0, 7, { tint: C.stone, vary: 0.25, tk: 1.4 });
  },
  /** THE MEN'S BENCH: { w 130 } mugs, a loaf, a folded coat, a pair of boots under it; tonight one mug lies on its side [about 170 triangles] */
  mugbench(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 130) / 2, P = at(x, y, z), q = { tint: C.wood, vary: 0.22 }; box8(G, 'timber', P, -w, w, 30, 35, -13, 13, { ...q, tk: 1.45 }); for (const u of [-w * 0.8, w * 0.8]) box8(G, 'timber', P, u - 4, u + 4, 0, 30, -11, 11, q);
    const mug = (u, v, c) => { const p = P(u, 35, v); G.lathe('metal', p[0], p[2], [[4.4, p[1]], [5, p[1] + 9], [3.8, p[1] + 9.2], [3.4, p[1] + 3]], 8, { tint: c }); }; if (old) { mug(w * 0.3, 2, C.rust); return shadow(G, x, y, z, w, 18, 0.5); }
    mug(-w * 0.7, 3, C.copper); mug(-w * 0.45, -4, C.edge); mug(w * 0.1, 4, C.copper); { const p = P(-w * 0.1, 35, 0); G.lathe('straw', p[0], p[2], [[10, p[1]], [11, p[1] + 4], [6, p[1] + 9], [0, p[1] + 10]], 8, { tint: [1.1, 0.72, 0.4] }); } box8(G, 'cloth', P, w * 0.4, w * 0.92, 35, 43, -10, 10, { tint: [0.26, 0.42, 0.72], vary: 0.3, tk: 1.4 }); for (const u of [-w * 0.3, -w * 0.12]) { box8(G, 'cloth', P, u - 4.5, u + 4.5, 0, 6, 0, 17, { tint: [0.3, 0.2, 0.14], tk: 1.3 }); box8(G, 'cloth', P, u - 4.5, u + 4.5, 6, 19, 0, 8, { tint: [0.3, 0.2, 0.14] }); } shadow(G, x, y, z, w, 18, 0.5);
  },
  /** A WEIGHT of the scales: an iron block with a ring and the half sun's bar on it. { s 1 (44 wide) } [about 60 triangles] */
  ironweight(G, x, y, z, o = {}) { const C = pal(night(o)), s = o.s ?? 1, P = at(x, y, z, o.a ?? 0), I = { tint: C.iron, vary: 0.2 }; box8(G, 'metal', P, -22 * s, 22 * s, 0, 30 * s, -17 * s, 17 * s, { ...I, tk: 1.6 }); box8(G, 'metal', P, -14 * s, 14 * s, 30 * s, 36 * s, -11 * s, 11 * s, { ...I, tk: 1.7 }); box8(G, 'metal', P, -15 * s, 15 * s, 12 * s, 16 * s, 17 * s, 18.4 * s, { tint: C.brass }); for (let i = 0; i < 7; i++) { const p = (k) => { const a = k / 7 * 3.1416; return P(Math.cos(a) * 9 * s, 36 * s + Math.sin(a) * 13 * s, 0); }; G.tube('metal', p(i), p(i + 1), 2.6 * s, 2.6 * s, 5, { tint: C.edge, keep: true }); } shadow(G, x, y, z, 28 * s, 20 * s, 0.55); },
  /** A MORTAR TROUGH with its hoe, for the masons of 1697: { w 90 } [about 50 triangles] */
  mortartrough(G, x, y, z, o = {}) { const C = pal(night(o)), w = (o.w ?? 90) / 2, P = at(x, y, z, o.a ?? 0.1), q = { tint: C.wood, vary: 0.25 }; for (const s of [-1, 1]) { box8(G, 'timber', P, -w, w, 0, 20, s * 24 - 3, s * 24 + 3, { ...q, tk: 1.4 }); box8(G, 'timber', P, s * w - 3, s * w + 3, 0, 20, -24, 24, { ...q, tk: 1.4 }); } G.quad4('white', P(-w, 14, 22), P(w, 14, 22), P(w, 15, -22), P(-w, 15, -22), UP, { tint: [0.92, 0.88, 0.8], keep: true }); G.tube('timber', P(w * 0.3, 15, 0), P(w * 0.9, 78, 34), 2.2, 1.8, 5, q); shadow(G, x, y, z, w + 8, 30, 0.5); },
  /** THE SMALL HEARTH beside the anvil with Hadwin I's own new fire-pot on it: { w 84, h 42 } the pot: black iron, a lid, the half sun sharp on its front. The pot's foot stands at (x - 16, y + h, z) [about 200 triangles] */
  hearthpot(G, x, y, z, o = {}) {
    const C = pal(night(o)), w = (o.w ?? 84) / 2, h = o.h ?? 42, P = at(x, y, z); box8(G, 'sootstone', P, -w, w, 0, h - 5, -24, 24, { tint: C.stone, vary: 0.25 }); box8(G, 'metal', P, -w - 3, w + 3, h - 5, h, -27, 27, { tint: C.iron, tk: 1.5 }); { const n = 10, e = (r) => [0.62 * r, 0.1 * r, 0.025 * r], p = (i, r) => { const a = i / n * 6.2832; return [x + 20 + Math.cos(a) * 19 * r, y + h + 0.4, z + Math.sin(a) * 16 * r]; }; for (let i = 0; i < n; i++) G.tri('white', p(i, 1), p(i + 1, 1), p(0, 0), UP, { emis: 1, tint: [1, 1, 1], mul: [e(0.25), e(0.25), e(1.5)], fog: 0.4, keep: true }); spill(G, x + 20, y + h, z, { w: 38, d: 32, n: 38, h: 7, s: 0.52, hot: 0.6, seed: 4 }); } glow(G, x + 20, y + h + 8, z - 16, 26, [0.8, 0.36, 0.1], EMBER);
    const c = P(-16, h, -2); G.lathe('metal', c[0], c[2], [[9, c[1]], [14.5, c[1] + 6], [15.5, c[1] + 15], [12, c[1] + 23], [12.6, c[1] + 24.5]], 14, { tint: C.edge.map((e) => e * 0.8) }); G.lathe('metal', c[0], c[2], [[13, c[1] + 24.5], [12, c[1] + 28], [4, c[1] + 31], [2.4, c[1] + 36], [0, c[1] + 37]], 14, { tint: C.edge });
    for (let i = 0; i < 9; i++) { const a = i / 8 * 3.1416, u = Math.cos(a), v = Math.sin(a); if (i < 8) { const b = (i + 1) / 8 * 3.1416; G.tri('white', [c[0], c[1] + 10, c[2] - 16], [c[0] + u * 3.6, c[1] + 10 + v * 3.6, c[2] - 16], [c[0] + Math.cos(b) * 3.6, c[1] + 10 + Math.sin(b) * 3.6, c[2] - 16], FWD, { tint: [1.35, 0.78, 0.28], keep: true, vary: 0 }); } if (i % 2 === 0) G.tri('white', [c[0] + u * 4.6 - v * 0.8, c[1] + 10 + v * 4.6 + u * 0.8, c[2] - 15.8], [c[0] + u * 4.6 + v * 0.8, c[1] + 10 + v * 4.6 - u * 0.8, c[2] - 15.8], [c[0] + u * 8, c[1] + 10 + v * 8, c[2] - 15.4], FWD, { tint: [1.35, 0.78, 0.28], keep: true, vary: 0 }); }
    for (const s of [-1, 1]) G.tube('metal', [c[0] + s * 12, c[1] + 22, c[2]], [c[0], c[1] + 44, c[2]], 1.2, 1.2, 5, { tint: C.edge, keep: true }); shadow(G, x, y, z, w + 10, 34, 0.55);
  },
  /** GOLD LET INTO THE FLOOR: a brass line from place to place, { to [dx, dz], w 5 } dull tonight [2 a hundred + 8] */
  brassline(G, x, y, z, o = {}) { const C = pal(night(o)), [dx, dz] = o.to ?? [200, 0], l = Math.hypot(dx, dz) || 1, nx = -dz / l * (o.w ?? 5) / 2, nz = dx / l * (o.w ?? 5) / 2, n = Math.max(1, Math.round(l / 90)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 0.96) / n, p = (t, s) => [x + dx * t + nx * s, y + 0.8, z + dz * t + nz * s]; G.quad4('white', p(a, -1), p(b, -1), p(b, 1), p(a, 1), UP, { tint: C.brass.map((e) => Math.min(1.5, e * 0.62)), vary: 0.3, keep: true }); } },
});
