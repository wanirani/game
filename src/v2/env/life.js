// GROUND (3D edition, round 2; docs/v2/ENV_KIT.md 26): what grows, lies and is used along streets, walls and meadows. Same shape as props5/props6.
//   growth(G, S, W)        grass along the feet of walls and fences and in the soil of an area that says `grow` (real blades, light baked, tips free to sway)
//   houseLife(G, F, ...)   by the kit, on every house front: a knocker, a notice by the door, wall irons, flower boxes under the windows (1697 in flower, tonight dry or fallen)
//   PROPS                  carttrack · gutter · reeds · burntbeams (what the fire threw down) · roots
//   WALLPROPS              ivy again, with leaves that are leaves
// Nothing here collides, nothing stands in a lane: grass gives way (ankle high), everything else lies within 14 of a wall or is under 1.4 high.
// SWAY: a vertex may carry how far the wind moves it (Geo option `sway`: per vertex 0 .. 60, a fifth of a pixel each); it is stored as 255 - sway in the fourth-attribute byte
// `aExt.x`, which a static mesh does not use otherwise. The shader of game/glr.js turns it into motion (without that line the grass simply stands still).
import { hash, vnoise } from './geo.js';
import { WALLPROPS, PROPS } from './props.js';
import './props5.js';
import { WEAR } from './wear.js';
import { matAt } from './ground.js';

const SOFT = { sod: 1, soil: 1, dirt: 1, cobworn: 0.7, moss: 0.9 }, UPF = [0, 0.8, -0.6];
/** one tuft: n blades out of one root, each a strip with a bend and a tip. era 'past': short and green; 'now': long, dry, some broken over */
export function tuft(G, x, y, z, h, n, seed, now = WEAR.age === 'now', lum = 1) {
  const dry = now ? 0.3 + 0.7 * hash(seed, 11) : 0.35 * hash(seed, 11), A = [0.15 + 0.17 * dry, 0.23 + 0.035 * dry, 0.1 + 0.02 * dry];
  const L = G.litAt(x, y, z), gw = G.matWash?.sod?.(x, y, z); if (gw) for (let i = 0; i < 3; i++) A[i] *= 0.35 + 0.65 * gw[i];   // DRESS: the blades take part in the colour of their patch
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) - 0.5 : 0, hh = h * (0.55 + 0.6 * hash(seed, i + 2)), bx = x + f * 5 + (hash(i, seed) - 0.5) * 3, bz = z + (hash(seed + 3, i) - 0.5) * 4, ln = (f * 1.1 + (hash(i + 5, seed) - 0.5) * 0.7) * hh * 0.7, w = 0.8 + 0.55 * hash(i, seed + 7);
    const fold = now && hash(i * 3, seed + 1) > 0.8, mx = bx + ln * 0.42, my = y + hh * 0.58, tx = bx + ln * (fold ? 1.7 : 1.15), ty = fold ? my - hh * 0.12 : y + hh, k = lum * (0.8 + 0.4 * hash(seed, i * 5)), S1 = Math.min(60, hh * 0.5), S2 = Math.min(60, hh * 1.5);
    const lo = [A[0] * 0.42 * k, A[1] * 0.42 * k, A[2] * 0.42 * k], mi = [A[0] * k, A[1] * k, A[2] * k], hi = [A[0] * 1.6 * k, A[1] * 1.5 * k, A[2] * 1.3 * k], o = { vary: 0, keep: true, tint: [1, 1, 1], L };
    G.quad4('white', [bx - w, y, bz], [bx + w, y, bz], [mx + w * 0.8, my, bz - 0.6], [mx - w * 0.8, my, bz - 0.6], UPF, { ...o, mul: [lo, lo, mi, mi], sway: [0, 0, S1, S1] });
    G.tri('white', [mx - w * 0.8, my, bz - 0.6], [mx + w * 0.8, my, bz - 0.6], [tx, ty, bz - 1.4], UPF, { ...o, mul: [mi, mi, hi], sway: [S1, S1, S2] });
  }
  if (!now && hash(seed, 21) > 0.74) for (let i = 0; i < 2; i++) { const c = hash(seed, 5) > 0.5 ? [0.78, 0.76, 0.7] : [0.7, 0.55, 0.26], px = x + (hash(i, seed + 4) - 0.5) * 9, py = y + h * (0.7 + 0.4 * hash(seed + 6, i)), r = 1.15; G.quad4('white', [px - r, py, z - 2], [px, py - r, z - 2], [px + r, py, z - 2], [px, py + r, z - 2], UPF, { vary: 0, keep: true, tint: c, sway: [40, 40, 40, 40] }); }   // that night: small flowers
}
/** grass of an area: S.grow = { seed, field (px2 of open soil per tuft), k (how light the blades are: more under a pale moon) } */
export function growth(G, S, W, chunkOf) {
  const g = S.grow; if (!g || !WEAR.age) return; const FQ = { parts: S.parts.filter((P) => P.t === 'floor') }; const now = WEAR.age === 'now', sd = g.seed ?? 1, tall = W.boxes.filter((b) => b.solid && !b.walk && b.y1 - b.y0 > 24);
  const free = (x, z, y, m = 1) => { for (const b of tall) if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && b.y1 > y + 8 && b.y0 < y + 8) return false; return true; };
  const RD = g.roads ?? [], onRoad = (x, z) => { for (const r of RD) for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], dx = r.pts[i + 1][0] - ax, dz = r.pts[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 - 8) return true; } return false; };   // PIECE 2: a road drawn over the grass (props7 hillroad): nothing grows in its middle
  const put = (x, z, yMax, k, h0) => { if (RD.length && onRoad(x, z)) return; const m = matAt(FQ, x, z, null, yMax); if (!m) return; const s = SOFT[m.mat] ?? (now ? 0.24 : 0.07); if (hash(x * 0.7 + sd, z) > s * k) return; const y = m.part.y ?? 0; if (!free(x, z, y)) return; G.chunk = chunkOf(S, m.part); tuft(G, x, y, z, h0 * (0.7 + 0.6 * hash(z, x)) * (s < 0.5 ? 0.55 : 1), s < 0.5 ? 3 : now ? 6 : 5, Math.round(x * 3 + z * 7), now, g.k ?? 1); };
  G.lift = true;
  const run = (x0, z0, ux, uz, nx, nz, len, yb, skip, k) => { for (let u = 8; u < len - 6; u += 15 + 22 * hash(u, x0 + z0)) { if (skip.some(([a, b]) => u > a && u < b)) continue; if (vnoise((x0 + ux * u) / 90 + 1.3, (z0 + uz * u) / 90 + sd) < 0.34) continue; const w = 3.5 + 5 * hash(u, 3); put(x0 + ux * u + nx * w, z0 + uz * u + nz * w, yb + 30, k, now ? 19 : 12); } };
  for (const P of S.parts) {
    if (P.t === 'wall') {
      const K = P.kit ?? {}, F = K.faces ?? 'F', op = (side) => [...(K.doors ?? []), ...(K.gates ?? [])].filter((d) => (d.side ?? 'F') === side).map((d) => [d.u - d.w / 2 - 12, d.u + d.w / 2 + 12]), y = P.y ?? 0;
      if (F.includes('F')) run(P.x, P.z, 1, 0, 0, -1, P.w, y, op('F'), 0.95);
      if (F.includes('R')) run(P.x + P.w, P.z, 0, 1, 1, 0, P.d, y, op('R'), 0.95);
      if (F.includes('L')) run(P.x, P.z, 0, 1, -1, 0, P.d, y, op('L').map(([a, b]) => [P.d - b, P.d - a]), 0.95);
    } else if (P.t === 'fence') { const dx = P.x1 - P.x0, dz = P.z1 - P.z0, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; run(P.x0, P.z0, ux, uz, -uz, ux, l, P.y ?? 0, [], 0.9); run(P.x0 + 7, P.z0, ux, uz, uz, -ux, l - 7, P.y ?? 0, [], 0.5); }
    else if (P.t === 'prop' && (P.mesh === 'grave' || P.mesh === 'angel' || P.mesh === 'cross' || P.mesh?.startsWith('tomb'))) for (let i = 0; i < 3; i++) put(P.x + (i - 1) * 13 + (hash(P.x, i) - 0.5) * 8, P.z - (P.solidZ ?? 9) - 4 - 3 * hash(i, P.z), (P.y ?? 0) + 200, now ? 0.8 : 0.35, now ? 16 : 9);
    else if (P.t === 'floor' && g.field) {   // open soil: grass in patches, never in the trodden middle
      const st = Math.sqrt(g.field); for (let x = P.x + st / 2; x < P.x + P.w; x += st) for (let z = P.z + st / 2; z < P.z + P.d; z += st) {
        const px = x + (hash(x, z) - 0.5) * st, pz = z + (hash(z, x) - 0.5) * st, m = matAt(S, px, pz, P.y ?? 0); if (!m || m.part !== P || (m.mat !== 'soil' && m.mat !== 'sod' && m.mat !== 'moss' && m.mat !== 'dirt')) continue;
        const v = vnoise(px / 130 + sd, pz / 110 + 4.4); if (v < 0.42) continue; put(px, pz, (P.y ?? 0) + 2, 1, (now ? 13 : 9) * (0.6 + v)); if (v > 0.6) put(px + 9, pz + 5, (P.y ?? 0) + 2, 1, now ? 11 : 8); } }
  }
  G.lift = false;
}

/** by the kit on a house front: what people fixed to it. c = the numbers of wallDetail; hit(u0, u1, y0, y1) = an opening is there */
export function houseLife(G, F, len, c, hit) {
  const { K, y0, base, seed, lo } = c, now = WEAR.age === 'now', doors = (K.doors ?? []).filter((d) => (d.side ?? 'F') === c.side); if (!K.house) return;
  const M = { k: 0.8, vary: 0 };
  for (const d of doors) {
    const hw = d.w / 2, yk = y0 + (d.rise ?? 0) + d.h * 0.6, w0 = -(d.depth ?? 15);
    if (!d.open) {   // a ring knocker on its plate, in the middle of the leaf
      F.box(G, 'metal', d.u - 3, d.u + 3, yk + 1, yk + 8, w0, w0 + 1.8, { faces: 'FLRT', ...M }); const R = 5.4, r = 3.7, n = 10, cy = yk - 1.5;
      for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (q, t) => F.pt(d.u + Math.cos(t) * q, cy + Math.sin(t) * q, w0 + 2.6); G.quad4('metal', p(r, a), p(R, a), p(R, b), p(r, b), F.n, { vary: 0, k: 1.1 + 0.5 * Math.sin((a + b) / 2) }); }
    }
    if (d.rise) { const yy = y0 + d.rise + 0.25, n = 8, S = (i, k) => { const a = i / n * 6.2832; return F.pt(d.u + Math.cos(a) * hw * 0.62 * k, yy, 6.4 + Math.sin(a) * 5.6 * k); }; for (let i = 0; i < n; i++) G.tri('trimstone', S(i, 1), S(i + 1, 1), F.pt(d.u, yy, 6.4), [0, 1, 0], { vary: 0.1, keep: true, mul: [[1, 1, 1], [1, 1, 1], [0.66, 0.65, 0.66]] }); }   // the step worn hollow by feet
    // a notice nailed beside the door: lines of faded ink; that night a red seal under it, tonight a corner torn off and hanging
    const side = hash(seed, d.u) > 0.5 ? 1 : -1, nu = d.u + side * (hw + 25), ny = y0 + (d.rise ?? 0) + 60;
    if (hash(seed + 2, d.u) < 0.72 && nu > 14 && nu < len - 14 && !hit(nu - 9, nu + 9, ny, ny + 24)) {
      const sl = (hash(seed, 9) - 0.5) * 3, w = 7.5, h = 21, T = now ? [0.62, 0.55, 0.42] : [0.98, 0.92, 0.76], q = { tint: T, vary: 0.15, k: 0.95 }, P = (a, b, o = 1.2) => F.pt(nu + a + sl * b / h, ny + b, o);
      if (now) { G.quad4('white', P(-w, 7), P(w, 3, 2.4), P(w, h), P(-w, h), F.n, q); G.tri('white', P(-w, 7), P(-w + 7, 1, 3.4), P(w, 3, 2.4), F.n, { ...q, k: 0.7 }); } else { G.quad4('white', P(-w, 0), P(w, 0, 1.8), P(w, h), P(-w, h), F.n, q); G.poly('white', [P(3, 1.6, 2), P(5.6, 3.4, 2), P(4.6, 6, 2), P(1.6, 6, 2), P(0.6, 3.4, 2)], F.n, { tint: [0.6, 0.08, 0.08], vary: 0 }); }
      for (let i = 0; i < 4; i++) { const yy = h - 4 - i * 2.8, a = -w + 2, b = w - 2 - 4 * hash(i, seed); G.quad4('white', P(a, yy, 1.9), P(b, yy, 2.1), P(b, yy + 0.9, 2.1), P(a, yy + 0.9, 1.9), F.n, { tint: [0.2, 0.15, 0.12], vary: 0 }); }
      G.box('metal', ...(() => { const A = P(-1, h - 2, 1), B = P(1, h - 0.4, 2.6); return [Math.min(A[0], B[0]), A[1], Math.min(A[2], B[2]), Math.max(A[0], B[0]), B[1], Math.max(A[2], B[2])]; })(), { faces: 'FLR', vary: 0, k: 0.5 });
    }
  }
  // wall irons: the upright anchor bars (a short foot at each end, a boss in the middle) that hold a stone front to its beams
  if (c.lower !== 'plaster' && !c.yJ) { const n = Math.floor(len / 170), yy = y0 + base * 0 + 150; for (let i = 0; i < n; i++) { const u = len * (i + 0.5) / n + (hash(i, seed) - 0.5) * 30; if (yy + 14 > c.y1 - 20 || doors.some((d) => Math.abs(d.u - u) < 70) || hit(u - 13, u + 13, yy - 13, yy + 13)) continue; const q = { vary: 0, k: 0.62, tint: now ? [0.62, 0.5, 0.46] : [0.7, 0.7, 0.76] }; F.box(G, 'metal', u - 1.7, u + 1.7, yy - 15, yy + 15, 0, 2.2, { ...q, faces: 'FLRT' }); for (const e of [-15, 15]) F.box(G, 'metal', u - 4, u + 4, yy + e - 1.7, yy + e + 1.7, 0, 2.4, { ...q, faces: 'FLRT' }); F.box(G, 'metal', u - 2.6, u + 2.6, yy - 2.6, yy + 2.6, 0, 3.6, { faces: 'FLRT', vary: 0, k: 1 }); } }
  // flower boxes on irons under the ground-floor windows
  for (const s of lo) {
    if (K.burnt || s.w > 70 || hash(s.u * 0.9 + 4, seed) > 0.62) continue; const y = s.y - 20, w = s.w / 2 + 3, gone = now && hash(seed, s.u + 1) < 0.35, tl = now ? (hash(s.u, 6) - 0.5) * 7 : 0;
    for (const e of [-1, 1]) { F.box(G, 'metal', s.u + e * (w - 6) - 1, s.u + e * (w - 6) + 1, y - 3, y - 1, 0, 11, { faces: 'FLRT', ...M }); F.box(G, 'metal', s.u + e * (w - 6) - 1, s.u + e * (w - 6) + 1, y - 10, y - 1, 0, 1.6, { faces: 'FLR', ...M }); }
    if (gone) continue; const p = (u, yy, ww) => F.pt(s.u + u, y + yy + tl * u / w, ww), Q = { tint: now ? [0.62, 0.56, 0.52] : [0.95, 0.72, 0.52], vary: 0.2 };
    G.quad4('timber', p(-w, -1, 11), p(w, -1, 11), p(w, 9, 12), p(-w, 9, 12), F.n, Q); G.quad4('timber', p(-w, -1, 1), p(-w, -1, 11), p(-w, 9, 12), p(-w, 9, 1), F.vec(-1, 0, 0), Q); G.quad4('timber', p(w, -1, 11), p(w, -1, 1), p(w, 9, 1), p(w, 9, 12), F.vec(1, 0, 0), Q); G.quad4('white', p(-w, 8, 12), p(w, 8, 12), p(w, 8, 1), p(-w, 8, 1), [0, 1, 0], { tint: [0.2, 0.15, 0.11], vary: 0.2 });   // (the kit's white: earth would be one texture and one draw more in the street)
    const n = now ? 5 : 11;
    for (let i = 0; i < n; i++) {
      const u = -w + 4 + (2 * w - 8) * (i + hash(i, s.u) * 0.7) / n, ww = 4 + 6 * hash(s.u, i), hh = now ? 7 + 9 * hash(i + 2, seed) : 7 + 5 * hash(i + 2, seed), ln = (hash(i, seed + 5) - 0.5) * 9;
      if (now) { G.tri('white', p(u - 0.7, 8, ww), p(u + 0.7, 8, ww), p(u + ln * 1.4, 8 + hh, ww + 1), F.n, { tint: [0.4, 0.3, 0.18], vary: 0.1, keep: true, sway: [0, 0, 24] }); continue; }
      const r = 2.4 + 0.9 * hash(i, s.u + 2), C = [[[0.72, 0.14, 0.14], [0.8, 0.7, 0.6]], [[0.78, 0.68, 0.56], [0.74, 0.46, 0.12]], [[0.42, 0.24, 0.52], [0.7, 0.62, 0.62]]][(s.u | 0) % 3][i % 3 === 2 ? 1 : 0];
      G.quad4('white', p(u - 5, 7 + hh * 0.5, ww + 2), p(u, 1.5, ww + 4.5), p(u + 5, 7 + hh * 0.6, ww + 2), p(u + 0.6, 9 + hh, ww), [F.nx * 0.6, 0.8, F.nz * 0.6], { tint: [0.15, 0.27, 0.11], vary: 0.25, keep: true, k: 0.8 + 0.5 * hash(i, 8), sway: [6, 0, 6, 10] });
      G.poly('white', [0, 1, 2, 3, 4].map((k) => p(u + ln * 0.4 + Math.cos(k * 1.2566 + i) * r * 0.86, 8 + hh * 0.8 + Math.sin(k * 1.2566 + i) * r, ww + 3)), [F.nx * 0.8, 0.6, F.nz * 0.8], { tint: C, vary: 0, keep: true });
    }
  }
}

const ivy1 = WALLPROPS.ivy;
Object.assign(WALLPROPS, {
  /** ivy: stems that branch out of the ground and three-pointed leaves lying over each other like tiles, thick at the foot, thin at the top */
  ivy(G, F, s) {
    if (!WEAR.age) return ivy1(G, F, s);
    const w = s.w ?? 120, h = s.h ?? 180, sd = s.seed ?? 1, now = WEAR.age === 'now', ns = Math.max(3, Math.round(w / 30)), stems = [];
    for (let k = 0; k < ns; k++) {
      let u = s.u + (k + 0.5 - ns / 2) * w * 0.32 / Math.max(1, ns / 2), dir = (k + 0.5 - ns / 2) / ns * w * 0.16; const top = h * (0.5 + 0.5 * hash(sd, k + 1)), seg = 6, pts = [[u, s.y]];
      for (let i = 1; i <= seg; i++) { u += dir + (hash(sd + k * 3, i) - 0.5) * w * 0.16; pts.push([u, s.y + top * i / seg]); }
      for (let i = 0; i < seg; i++) { const a = pts[i], b = pts[i + 1], t = 1.9 * (1 - i / (seg + 1)); G.quad4('timber', F.pt(a[0] - t, a[1], 1.3), F.pt(a[0] + t, a[1], 1.3), F.pt(b[0] + t * 0.8, b[1], 1.3), F.pt(b[0] - t * 0.8, b[1], 1.3), F.n, { tint: [0.34, 0.3, 0.24], vary: 0.1, k: 0.75 }); }
      stems.push(pts);
    }
    const n = Math.round((s.n ?? Math.max(24, w * h / 250)) * 1.35);
    for (let i = 0; i < n; i++) {
      const st = stems[i % ns], t = Math.pow((i + hash(i, sd)) / n, 1.25), f = t * (st.length - 1), j = Math.min(st.length - 2, Math.floor(f)), g = f - j, cu = st[j][0] + (st[j + 1][0] - st[j][0]) * g, cy = st[j][1] + (st[j + 1][1] - st[j][1]) * g;
      const uu = cu + (hash(sd * 2.2, i * 1.9) - 0.5) * w * 0.3 * (1 - 0.7 * t), yy = cy + (hash(i, sd * 3.7) - 0.3) * 16 + 4, r = (5.6 + 3.6 * hash(i, sd + 3)) * (1 - 0.3 * t), a = (hash(i + sd, 8.8) - 0.5) * 1.2, out = 2.5 + 4 * hash(i, sd), ca = Math.cos(a), sa = Math.sin(a), P = (x, y, o) => F.pt(uu + (x * ca - y * sa) * r, yy + (x * sa + y * ca) * r, 1.4 + o * out);
      const dry = now && hash(i, sd + 12) > 0.8, gr = 0.17 + 0.17 * hash(sd, i * 2.7), k = 0.75 + 0.5 * hash(i + 4, sd), T = dry ? [gr * 0.72, gr * 0.52, gr * 0.27] : [gr * 0.5, gr, gr * 0.4], q = { tint: T, vary: 0.2, k, keep: true }, N = [F.nx * 0.55, 0.83, F.nz * 0.55], sw = now ? 7 : 5;
      // the leaf (12-23: the camera of a talk stands close): five lobes in three faces folded along the ribs, dark at the stalk and light at the points, no bigger than a hand
      const S0 = P(0, 0.06, 0.2), LL = P(-0.68, -0.05, 0.45), LR = P(0.68, -0.05, 0.45), nl = P(-0.27, -0.34, 0.75), nr = P(0.27, -0.34, 0.75), N1 = [N[0] - 0.3 * F.ux, N[1], N[2] - 0.3 * F.uz], N2 = [N[0] + 0.3 * F.ux, N[1], N[2] + 0.3 * F.uz], m0 = [0.5, 0.56, 0.5], m1 = [0.84, 0.88, 0.84], m2 = [1.34, 1.26, 1.1];
      if (t > 0.5 || i % 3 === 2) { const T = P(0, -1.06, 1); G.quad4('white', S0, LL, nl, T, N1, { ...q, mul: [m0, m2, m1, m2], sway: [0, sw, sw, sw * 2] }); G.quad4('white', S0, T, nr, LR, N2, { ...q, k: k * 0.84, mul: [m0, m2, m1, m2], sway: [0, sw * 2, sw, sw] }); continue; }   // high up, and every third one below: the plainer leaf of two faces
      G.quad4('white', S0, P(-0.35, 0.37, 0.3), LL, nl, N1, { ...q, mul: [m0, m2, m2, m1], sway: [0, sw, sw, sw] }); G.quad4('white', S0, nl, P(0, -1.06, 1), nr, N, { ...q, mul: [m0, m1, m2, m1], sway: [0, sw, sw * 2, sw] }); G.quad4('white', S0, nr, LR, P(0.35, 0.37, 0.3), N2, { ...q, k: k * 0.84, mul: [m0, m1, m2, m2], sway: [0, sw, sw, sw] });
    }
  },
});

/** a strip of the floor's own material along x with a cross-section of shades: rows = [[dz, shade]], wobble(x) moves it sideways */
function band(G, mat, x0, x1, y, z, rows, step, wob, o = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, wa = wob(a), wb = wob(b), end = (x) => Math.min(1, Math.min(x - x0, x1 - x) / 60), m = (s, x) => { const e = o.fade === false ? 1 : end(x), v = 1 + (s - 1) * e * (o.fade === false ? 1 : 0.25 + 1.15 * vnoise(x / 46 + z, s * 3)); return [v, v, v * (s < 1 ? 1.03 : 1)]; };
    for (let j = 0; j + 1 < rows.length; j++) { const [p, sp] = rows[j], [q, sq] = rows[j + 1]; G.quad4(mat, [a, y, z + p + wa], [b, y, z + p + wb], [b, y, z + q + wb], [a, y, z + q + wa], [0, 1, 0], { ua: [1, 0, 0], va: [0, 0, 1], vary: 0.22, k: o.k?.(i) ?? 1, mul: [m(sp, a), m(sp, b), m(sq, b), m(sq, a)] }); } }
}
Object.assign(PROPS, {
  /** two worn wheel ruts along x: { len, gauge (42), mat (the floor's material there), deep (0.55 = how dark) } - x, z = the left end, the middle between the wheels */
  carttrack(G, x, y, z, o = {}) {
    const L = o.len ?? 600, g = (o.gauge ?? 42) / 2, d = o.deep ?? 0.62, l0 = G.lift; G.lift = false;
    for (const s of [-1, 1]) band(G, o.mat ?? 'cobworn', x, x + L, y + 0.36, z + s * g, [[-7.5, 1], [-4.6, 1.2], [-2.6, d], [1.6, d * 1.1], [4.4, 1.2], [7.5, 1]], 44, (q) => 26 * (vnoise(q / 260 + (o.seed ?? 1), 2.2) - 0.5) + 5 * (vnoise(q / 40, 5 + s) - 0.5));
    G.lift = l0;
  },
  /** a laid gutter along x at the foot of a kerb: two rows of set stones and the wet run between them, an iron drain here and there: { len, mat, drains: [u] } */
  gutter(G, x, y, z, o = {}) {
    const L = o.len ?? 600, l0 = G.lift, m = o.mat ?? 'cobble'; G.lift = false;
    band(G, m, x, x + L, y + 0.4, z, [[-8, 0.55], [-7, 1.05], [-3.2, 0.95], [-2, 0.36], [2, 0.32], [3.2, 0.92], [7, 1.0], [8, 0.5]], 46, () => 0, { fade: false, k: (i) => 0.92 + 0.16 * hash(i, z) });
    for (const u of o.drains ?? []) { const a = x + u - 15, b = x + u + 15; G.quad4('stone', [a, y + 0.6, z - 7.5], [b, y + 0.6, z - 7.5], [b, y + 0.6, z + 7.5], [a, y + 0.6, z + 7.5], [0, 1, 0], { k: 0.12, vary: 0 }); for (let i = 0; i <= 6; i++) G.box('metal', a + i * 5 - 1.1, y + 0.6, z - 7.5, a + i * 5 + 1.1, y + 1.3, z + 7.5, { faces: 'FT', k: 0.9, vary: 0 }); for (const e of [-7.5, 6]) G.box('metal', a - 1, y + 0.6, z + e, b + 1, y + 1.35, z + e + 1.5, { faces: 'FT', k: 0.8, vary: 0 }); }
    G.lift = l0;
  },
  /** reeds at the edge of standing water: { w, d, n, h } (put a 'puddle' sticker there) */
  reeds(G, x, y, z, o = {}) {
    const w = o.w ?? 80, d = o.d ?? 12, n = o.n ?? 16, h = o.h ?? 40, sd = o.seed ?? 1, now = WEAR.age === 'now', T = now ? [0.32, 0.27, 0.15] : [0.19, 0.29, 0.13];
    for (let i = 0; i < n; i++) {
      const bx = x + (hash(i, sd) - 0.5) * w, bz = z + (hash(sd, i) - 0.5) * d, hh = h * (0.6 + 0.5 * hash(i + 3, sd)), ln = (hash(i, sd + 6) - 0.5) * hh * 0.4, mx = bx + ln * 0.35, my = y + hh * 0.6, k = 0.75 + 0.5 * hash(sd, i + 8), v = { vary: 0, keep: true, tint: T, k };
      G.quad4('white', [bx - 1.3, y, bz], [bx + 1.3, y, bz], [mx + 1.1, my, bz], [mx - 1.1, my, bz], UPF, { ...v, mul: [[0.4, 0.42, 0.5], [0.4, 0.42, 0.5], [1, 1, 1], [1, 1, 1]], sway: [0, 0, 18, 18] }); G.tri('white', [mx - 1.1, my, bz], [mx + 1.1, my, bz], [bx + ln, y + hh, bz - 1], UPF, { ...v, sway: [18, 18, 50] });
      if (i % 4 === 0) { const cy = y + hh * 0.86, cx = bx + ln * 0.2; G.tube('white', [cx - ln * 0.05, cy - 8, bz - 1], [cx + ln * 0.05, cy + 5, bz - 1], 1.9, 1.7, 6, { tint: now ? [0.42, 0.28, 0.18] : [0.5, 0.3, 0.16], vary: 0.1, keep: true }); G.tri('white', [bx - 0.6, y, bz], [bx + 0.6, y, bz], [cx, cy + 14, bz - 1], UPF, v); }
    }
  },
  /** what a fire threw down along a burnt wall (z = the wall's face; everything within 15 of it): charred beams leaning and lying, ash in drifts: { w, n, hot (embers in the cracks) } */
  burntbeams(G, x, y, z, o = {}) {
    const w = o.w ?? 200, n = o.n ?? 5, sd = o.seed ?? 1, B = { tint: [0.34, 0.31, 0.32], vary: 0.4, keep: true }, l0 = G.lift;
    for (let i = 0; i < n; i++) {
      const cx = x + w * ((i + 0.5) / n - 0.5) + (hash(i, sd) - 0.5) * 20, up = i % 3 === 1, L = 34 + 34 * hash(sd, i + 2), dir = hash(i, sd + 5) > 0.5 ? 1 : -1, r = 3 + 1.8 * hash(i + 9, sd), A = up ? [cx, y + 1, z - 13] : [cx - dir * L / 2, y + r * 0.8, z - 12 + 4 * hash(i, 1)], C = up ? [cx + dir * L * 0.4, y + L, z - 1.5] : [cx + dir * L / 2, y + r * (1 + 1.5 * hash(i, 4)), z - 5];
      G.tube('timber', A, C, r, r * 0.8, 6, B);
      if (o.hot) { const f = 0.3 + 0.4 * hash(i, sd + 3), M = [0, 1, 2].map((q) => A[q] + (C[q] - A[q]) * f), N = [0, 1, 2].map((q) => A[q] + (C[q] - A[q]) * (f + 0.1 + 0.1 * hash(sd, i + 8))); G.quad4('white', [M[0], M[1] - 0.6, M[2] - r - 0.3], [N[0], N[1] - 0.1, N[2] - r - 0.2], [N[0], N[1] + 0.1, N[2] - r - 0.2], [M[0], M[1] + 0.5, M[2] - r - 0.3], [0, 0.4, -0.9], { emis: 1, tint: [0.8, 0.17, 0.05], keep: true }); }
    }
    G.lift = false; const m = Math.round(w / 46);   // ash: low drifts against the wall
    for (let i = 0; i < m; i++) { const cx = x + w * ((i + hash(i, sd + 7)) / m - 0.5), R = 18 + 16 * hash(sd, i), hgt = 2 + 3 * hash(i, 3), k = 7; for (let j = 0; j < k; j++) { const a = Math.PI + j / k * Math.PI, b = Math.PI + (j + 1) / k * Math.PI, P = (t) => { const q = R * (0.75 + 0.4 * hash(Math.round(t * 9), cx)); return [cx + Math.cos(t) * q, y + 0.5, z + Math.sin(t) * q * 0.5]; }; G.tri('soil', P(a), P(b), [cx, y + hgt + 0.5, z - 0.5], [0, 0.9, -0.4], { vary: 0.3, keep: true, mul: [[0.8, 0.82, 0.88], [0.8, 0.82, 0.88], [1.0, 1.08, 1.2]], tint: [0.62, 0.62, 0.64] }); } }
    G.lift = l0;
  },
  /** LOOK2: the open roof of a burnt house over its front wall (y = the wall's top, z = its face): charred rafters up to a broken ridge, some snapped off, laths across: { w, d, h, n, hot } */
  burntroof(G, x, y, z, o = {}) {
    const w = o.w ?? 240, d = o.d ?? 84, h = o.h ?? 74, n = o.n ?? 8, sd = o.seed ?? 1, B = { tint: o.hot ? [0.6, 0.37, 0.28] : [0.5, 0.45, 0.45], vary: 0.4, keep: true }, l0 = G.lift, br = x + w * (0.08 + 0.2 * hash(sd, 3));   // br: where the ridge broke
    const at = (cx, f, back) => [cx + 7 * (hash(Math.round(cx), sd) - 0.5) * f, y - 3 + h * f, back ? z + d - 6 - (d / 2 - 6) * f : z + 7 + (d / 2 - 6) * f];
    for (let i = 0; i <= n; i++) {
      const cx = x - w / 2 + w * i / n + (hash(i, sd) - 0.5) * 9, whole = cx < br && hash(sd, i + 4) > 0.22, f = whole ? 1.05 : 0.34 + 0.5 * hash(i + 2, sd), r = 6.2 + 1.8 * hash(i, sd + 9);
      G.tube('timber', at(cx, 0, false), at(cx, f, false), r, r * (whole ? 0.85 : 0.55), 6, B); if (i % 2 === 0) G.tube('timber', at(cx, 0, true), at(cx, whole ? 1 : f * 0.8, true), r * 0.9, r * 0.6, 5, B);
      if (o.hot) { const a = at(cx, f * 0.42, false), b = at(cx, f * 0.42 + 0.2, false); G.quad4('white', [a[0] - 1.6, a[1], a[2] - r - 0.4], [a[0] + 1.4, a[1], a[2] - r - 0.4], [b[0] + 0.7, b[1], b[2] - r - 0.4], [b[0] - 0.9, b[1], b[2] - r - 0.4], [0, 0.4, -0.9], { emis: 1, tint: [0.95, 0.26, 0.06], keep: true }); }
    }
    const R0 = at(x - w / 2 - 8, 1.05, false), R1 = at(br, 1.02, false); G.tube('timber', R0, R1, 8, 7, 6, B); G.tube('timber', [br - 4, y + h * 0.98, z + d / 2], [x + w / 2 + 6, y + 6, z + d * 0.4], 5, 3.6, 6, B);   // the ridge, and its far half fallen across the wall
    for (const [f, a, b] of [[0.36, 0, 0.62], [0.68, 0.06, 0.4], [0.3, 0.7, 0.98]]) { const p = at(x - w / 2 + w * a, f, false), q = at(x - w / 2 + w * b, f, false); p[2] -= 5; q[2] -= 5; q[1] -= 4 * hash(sd, 7); G.tube('timber', p, q, 3.4, 2.8, 5, B); }
    G.lift = l0;
  },
  /** roots running out from a tree over the ground, half sunk (never higher than 5): { r, n } */
  roots(G, x, y, z, o = {}) {
    const R = o.r ?? 70, n = o.n ?? 5, sd = o.seed ?? 1; for (let i = 0; i < n; i++) { let a = Math.PI + (i + 0.5) / n * Math.PI + (hash(i, sd) - 0.5) * 0.5, p = [x + Math.cos(a) * R * 0.3, y + 3, z + Math.sin(a) * R * 0.2], r = 4.5; for (let k = 0; k < 4; k++) { a += (hash(i * 3 + k, sd) - 0.5) * 0.9; const q = [p[0] + Math.cos(a) * R * 0.24, y + 2 - k * 0.7, p[2] + Math.sin(a) * R * 0.15]; G.tube('timber', p, q, r, r * 0.72, 6, { tint: [0.6, 0.56, 0.52], vary: 0.3, keep: true }); p = q; r *= 0.72; } }
  },
});
