// env kit - the faces of old plastered walls (ROOMS, 2026-12-23; docs/v2/ENV_KIT.md 27.12). One room, one colour: a wall with `kit.skin = { F, L, R: name }` is drawn in that skin's material and every
// corner of its light grid is multiplied by skin.at(a, y, z) (a = the place along the wall: x for a wall that faces the camera, z for a side wall). No triangle and no draw call is added by it; what has a sharp edge
// (bare brick, cracks, stars) is a piece of props11.js. A wall without `skin` builds exactly as before.
import { vnoise, sm } from './geo.js';

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** a cloud with a ragged rim: 1 inside, 0 outside. (ca, cy) its middle, (ra, ry) its reach, soft = the width of its rim */
const cloud = (a, y, ca, cy, ra, ry, sd = 1, soft = 0.45) => { const d = Math.hypot((a - ca) / ra, (y - cy) / ry) + (vnoise(a / 88 + sd, y / 74 + sd * 1.7) - 0.5) * 0.7 + (vnoise(a / 34 + sd, y / 40) - 0.5) * 0.3; return 1 - sm(1 - soft, 1 + soft * 0.4, d); };
/** water that has run down from the roof: long tongues of uneven length. len = how far the longest reach */
const runs = (a, y, top, len, sd = 1, wide = 58) => { const n = vnoise(a / wide + sd, 3.1), L = len * (0.18 + 1.1 * n * n), d = top - y; return d < 0 ? 1 : (1 - sm(L * 0.45, L, d)) * (0.45 + 0.55 * n); };
/** damp that has risen from the floor: a wavy line, darker below it */
const rise = (a, y, h, sd = 1) => { const l = h * (0.6 + 0.8 * vnoise(a / 120 + sd, 5.3) + 0.24 * (vnoise(a / 32 + sd, 9.9) - 0.5)); return 1 - sm(l * 0.62, l * 1.06, y); };
const blot = (a, y, sd, s = 130) => vnoise(a / s + sd, y / (s * 0.8) + sd * 2.1);

export const SKINS = {
  /** the cloister: lime gone green. The roof let the water in from above, the garth's damp climbs from below; between them a pale band is left */
  cloister: { mat: 'wall97', at(a, y) { let c = mix([1.6, 1.62, 1.3], [1.16, 1.3, 1.0], blot(a, y, 3)); c = mix(c, [0.52, 0.62, 0.42], 0.86 * rise(a, y, 92, 7)); return mix(c, [0.6, 0.66, 0.54], 0.86 * runs(a, y, 300, 330, 11, 74)); } },
  /** the corridor of the mirrors: yellow ochre, darker where hands and coats went by, washed out where the gutter leaked */
  mirrors: { mat: 'plaster', at(a, y) { let c = mix([1.7, 1.32, 0.86], [1.28, 0.95, 0.6], blot(a, y, 5)); c = mix(c, [0.66, 0.5, 0.36], 0.8 * rise(a, y, 96, 2)); return mix(c, [0.72, 0.6, 0.46], 0.85 * runs(a, y, 400, 300, 4, 92)); } },
  /** the sick room: white lime above, a painted dado of dull blue below - the colour of a clean house, with the tide-line of a winter's flood on it */
  ward: { mat: 'wall97', at(a, y) { const w = 118 + 5 * (vnoise(a / 60, 2) - 0.5), up = sm(w - 4, w + 16, y); let c = mix([0.6, 0.8, 1.02], [1.34, 1.34, 1.24], up); c = mix(c, [0.86, 0.84, 0.68], 0.7 * (1 - Math.abs(2 * sm(150, 214, y + 40 * (vnoise(a / 90, 8) - 0.5)) - 1))); return mix(c, [0.7, 0.72, 0.68], 0.75 * runs(a, y, 400, 220, 9, 80)); } },
  /** the chapel: white lime under the painted band, over it a night sky of blue that has faded in clouds (its gold stars: `starsky`) */
  chapel: { mat: 'wall97', at(a, y) { const s = sm(252, 286, y); let c = mix(mix([1.42, 1.34, 1.2], [1.14, 1.08, 1.0], blot(a, y, 8)), mix([0.38, 0.56, 1.24], [0.64, 0.8, 1.14], blot(a, y, 2, 90)), s); c = mix(c, [0.62, 0.6, 0.56], 0.85 * rise(a, y, 70, 5)); c = mix(c, [0.56, 0.56, 0.62], 0.75 * runs(a, y, 400, 250, 15, 84)); return c; } },
  /** the hall of the long table: the bare field stones of the old house, brown with four hundred years of cooking; over the hearth and along the ceiling the soot is black */
  stilled: { mat: 'fieldstone', at(a, y) { let c = mix([2.5, 1.86, 1.3], [1.84, 1.36, 0.98], blot(a, y, 6)); c = mix(c, [0.34, 0.3, 0.3], 0.94 * Math.max(cloud(a, y, 8760, 330, 300, 190, 4), 0.8 * sm(300, 410, y + 70 * (vnoise(a / 120, 4) - 0.5)))); return c; } },
  /** before the last door: a guard room of bare thin brick, never plastered but for what still hangs there (`barefield` with mat wall97) */
  rest: { mat: 'oldbrick', at(a, y) { let c = mix([2.2, 1.6, 1.4], [1.5, 1.1, 1.0], blot(a, y, 9, 100)); c = mix(c, [0.62, 0.62, 0.6], 0.8 * rise(a, y, 80, 3)); return mix(c, [0.7, 0.64, 0.66], 0.85 * runs(a, y, 400, 260, 6, 70)); } },
  /** the mirror room: old rose. From the bell's niche something black has grown into the wall and still grows */
  boss: { mat: 'wall97', at(a, y, z) { let c = mix([1.95, 1.06, 1.1], [1.5, 0.78, 0.86], blot(a, y, 12)); const mid = 10680, k = z > 1380 ? Math.max(cloud(a, y, mid, 150, 330, 230, 2, 0.6), runs(a, y, 400, 250, 21, 66)) : runs(a, y, 400, 300, 21, 66); return mix(c, [0.36, 0.18, 0.24], 0.88 * Math.max(k, 0.8 * rise(a, y, 70, 8))); } },
};
/** the colour of a wall's skin at a place, already multiplied with its material's own tint: for a thing that is made of the same plaster */
export const skinTint = (name, tint, a, y, z) => { const s = SKINS[name].at(a, y, z); return [s[0] * tint[0], s[1] * tint[1], s[2] * tint[2]]; };

/**
 * DRESS: a ground in patches (stage.ground = name): the turf (`sod`) of a whole area is multiplied by this at every corner of its grid, and the grass blades take part in it (life.js tuft).
 * Straw and bare earth follow the road, damp green lies away from it, dark heath between; stage.grow.roads says where the roads run. No triangle, no draw call, no picture.
 */
const roadDist = (RD, x, z) => { let d = 1e9; for (const r of RD) for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], dx = r.pts[i + 1][0] - ax, dz = r.pts[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), q = Math.hypot(x - ax - dx * t, z - az - dz * t); if (q < d) d = q; } return d; };
const meadow = (C, k) => (S) => { const RD = S.grow?.roads ?? [], sod = (x, y, z) => { const d = roadDist(RD, x, z), a = vnoise(x / 190 + 4.1, z / 150 + 2.7), b = vnoise(x / 64 + 8.3, z / 52 + 1.9), c = vnoise(x / 260 + 12.4, z / 210 + 7.7), j = (b - 0.5) * 70;
  let q = mix(C.heath, C.green, sm(0.36, 0.6, a + (b - 0.5) * 0.3)); q = mix(q, C.straw, 0.9 * sm(0.52, 0.72, c + (b - 0.5) * 0.34)); q = mix(q, C.trod, 1 - sm(92, 158, d + j)); q = mix(q, C.green, 0.22 * sm(6, 40, y)); return [1 + (q[0] - 1) * k, 1 + (q[1] - 1) * k, 1 + (q[2] - 1) * k]; };
  const moss = (x, y, z) => { const f = sm(0.5, 0.72, vnoise(x / 60 + 3.3, z / 60 + 5.1) * 0.7 + vnoise(x / 21, z / 19) * 0.3) * k * (1 - sm(1960, 2030, z)); return mix([1, 1, 1], C.moss, f); }; return { sod, trimstone: moss, fieldstone: moss }; };
export const GROUNDS = {
  hill_now: meadow({ heath: [0.68, 0.54, 0.52], green: [0.6, 0.8, 0.58], straw: [1.36, 1.2, 0.9], trod: [0.98, 0.82, 0.68], moss: [0.56, 0.7, 0.4] }, 1),
  hill_past: meadow({ heath: [0.9, 0.86, 0.74], green: [0.7, 0.98, 0.62], straw: [1.36, 1.22, 0.86], trod: [1.08, 0.98, 0.78], moss: [0.74, 0.88, 0.6] }, 0.8),
};
/** PIECE 4 (lane IRON): the building place over the forge. Bare earth in patches: tonight ash (pale drifts) and burnt black, 1697 yellow earth trodden hard, stone dust, green where nobody walks */
const yard = (C) => () => ({ soil: (x, y, z) => { const a = vnoise(x / 170 + 6.2, z / 130 + 3.1), b = vnoise(x / 52 + 2.3, z / 44 + 7.9), c = vnoise(x / 230 + 15.1, z / 190 + 1.2); let q = mix(C.base, C.dust, sm(0.42, 0.66, a + (b - 0.5) * 0.34)); q = mix(q, C.dark, 0.9 * sm(0.52, 0.74, c + (b - 0.5) * 0.3)); return mix(q, C.grit, 0.5 * sm(0.6, 0.8, vnoise(x / 17, z / 14 + 4))); } });
/** and its fields: tonight scorched, ash in drifts; 1697 ripe: gold, green only in the hollows */
const both = (Y, M) => (S) => ({ ...Y(S), sod: M(S).sod });
GROUNDS.west_now = both(yard({ base: [0.78, 0.8, 0.92], dust: [1.45, 1.62, 1.98], dark: [0.34, 0.33, 0.38], grit: [1.2, 1.3, 1.5] }), meadow({ heath: [0.5, 0.44, 0.5], green: [0.62, 0.62, 0.62], straw: [1.16, 1.08, 1.2], trod: [0.86, 0.76, 0.76], moss: [1, 1, 1] }, 1));
GROUNDS.west_past = both(yard({ base: [1.26, 1.08, 0.84], dust: [1.66, 1.56, 1.36], dark: [0.78, 0.86, 0.5], grit: [1.5, 1.36, 1.12] }), meadow({ heath: [1.32, 1.0, 0.5], green: [0.92, 0.94, 0.5], straw: [1.8, 1.34, 0.64], trod: [1.16, 0.96, 0.7], moss: [1, 1, 1] }, 1));
/**
 * PIECE 4 (FORGE-A): the floors of the forge. stage.trod = [{ w, y (the floor's height), pts: [[x, z], ...] }] = where feet have gone. Tonight soot lies on everything and the ways are worn bare in it; coal dust in clouds, rust where water
 * stood. 1697: swept, warm, the ways polished. No triangle, no draw call (as `meadow`). The floors want a light grid of 50 or finer.
 */
const smithy = (C) => (S) => {
  const T = S.trod ?? [], way = (x, y, z) => { let k = 0; const j = (vnoise(x / 46 + 2.2, z / 40 + 6.1) - 0.5) * 46; for (const t of T) { if (Math.abs((t.y ?? 0) - y) > 40) continue; const d = roadDist([t], x, z); k = Math.max(k, 1 - sm(t.w * 0.5, t.w * 1.15, d + j)); } return k; };
  const at = (A) => (x, y, z) => { const a = vnoise(x / 150 + 3.7, z / 120 + 9.4), b = vnoise(x / 48 + 7.7, z / 40 + 1.3), c = vnoise(x / 210 + 21.3, z / 170 + 4.4); let q = mix(A.soot, A.base, sm(0.3, 0.62, a + (b - 0.5) * 0.4)); q = mix(q, A.rust, 0.8 * sm(0.56, 0.76, c + (b - 0.5) * 0.3)); return mix(q, A.way, way(x, y, z)); };
  return Object.fromEntries(Object.entries(C).map(([m, A]) => [m, at(A)]));
};
GROUNDS.forge_now = smithy({ ironfloor: { soot: [0.34, 0.32, 0.36], base: [0.78, 0.74, 0.76], rust: [1.02, 0.6, 0.42], way: [1.3, 1.22, 1.2] }, slabs: { soot: [0.4, 0.38, 0.4], base: [0.8, 0.78, 0.82], rust: [0.62, 0.5, 0.44], way: [1.26, 1.22, 1.24] }, cellar: { soot: [0.4, 0.38, 0.4], base: [0.8, 0.8, 0.84], rust: [0.7, 0.52, 0.42], way: [1.3, 1.24, 1.2] } });
GROUNDS.forge_past = smithy({ ironfloor: { soot: [0.66, 0.6, 0.56], base: [0.95, 0.9, 0.86], rust: [1.2, 0.86, 0.62], way: [1.34, 1.24, 1.12] }, oldbrick: { soot: [0.6, 0.5, 0.46], base: [1.02, 0.9, 0.82], rust: [1.26, 0.92, 0.7], way: [1.42, 1.24, 1.1] }, planks: { soot: [0.56, 0.58, 0.62], base: [0.82, 0.86, 0.94], rust: [0.94, 0.9, 0.86], way: [1.14, 1.16, 1.2] }, slabs: { soot: [0.8, 0.76, 0.7], base: [1.08, 1.02, 0.94], rust: [1.16, 1.04, 0.86], way: [1.36, 1.28, 1.16] } });
