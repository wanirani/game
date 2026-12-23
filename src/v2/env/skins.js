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
  cloister: { mat: 'wall97', at(a, y) { let c = mix([0.86, 1.06, 0.82], [0.62, 0.92, 0.66], blot(a, y, 3)); c = mix(c, [0.2, 0.42, 0.24], 0.92 * rise(a, y, 104, 7)); c = mix(c, [0.24, 0.44, 0.3], 0.9 * runs(a, y, 300, 330, 11, 74)); return c; } },
  /** the corridor of the mirrors: yellow ochre, darker where hands and coats went by, washed out where the gutter leaked */
  mirrors: { mat: 'plaster', at(a, y) { let c = mix([1.62, 1.14, 0.56], [1.24, 0.82, 0.4], blot(a, y, 5)); c = mix(c, [0.56, 0.42, 0.3], 0.8 * rise(a, y, 96, 2)); c = mix(c, [0.62, 0.5, 0.36], 0.85 * runs(a, y, 400, 300, 4, 92)); return c; } },
  /** the sick room: white lime above, a painted dado of dull blue below - the colour of a clean house, with the tide-line of a winter's flood on it */
  ward: { mat: 'wall97', at(a, y) { const w = 118 + 5 * (vnoise(a / 60, 2) - 0.5), up = sm(w - 4, w + 16, y); let c = mix([0.5, 0.66, 0.86], [1.06, 1.08, 1.02], up); c = mix(c, [0.62, 0.62, 0.52], 0.7 * (1 - Math.abs(2 * sm(150, 214, y + 40 * (vnoise(a / 90, 8) - 0.5)) - 1))); return mix(c, [0.5, 0.52, 0.5], 0.75 * runs(a, y, 400, 220, 9, 80)); } },
  /** the chapel: white lime under the painted band, over it a night sky of blue that has faded in clouds (its gold stars: `starsky`) */
  chapel: { mat: 'wall97', at(a, y) { const s = sm(252, 286, y); let c = mix(mix([1.12, 1.08, 1.0], [0.84, 0.82, 0.8], blot(a, y, 8)), mix([0.3, 0.46, 1.12], [0.5, 0.64, 1.0], blot(a, y, 2, 90)), s); c = mix(c, [0.46, 0.46, 0.44], 0.85 * rise(a, y, 74, 5)); c = mix(c, [0.44, 0.44, 0.5], 0.8 * runs(a, y, 400, 270, 15, 84)); return c; } },
  /** the hall of the long table: the bare field stones of the old house, brown with four hundred years of cooking; over the hearth and along the ceiling the soot is black */
  stilled: { mat: 'fieldstone', at(a, y) { let c = mix([1.42, 1.06, 0.74], [1.02, 0.76, 0.56], blot(a, y, 6)); c = mix(c, [0.26, 0.23, 0.23], 0.94 * Math.max(cloud(a, y, 8760, 330, 330, 190, 4), 0.86 * sm(268, 396, y + 70 * (vnoise(a / 120, 4) - 0.5)))); return c; } },
  /** before the last door: a guard room of bare thin brick, never plastered but for what still hangs there (`barefield` with mat wall97) */
  rest: { mat: 'oldbrick', at(a, y) { let c = mix([1.7, 1.16, 1.0], [1.06, 0.76, 0.72], blot(a, y, 9, 100)); c = mix(c, [0.62, 0.62, 0.6], 0.8 * rise(a, y, 80, 3)); return mix(c, [0.5, 0.46, 0.48], 0.9 * runs(a, y, 400, 280, 6, 70)); } },
  /** the mirror room: old rose. From the bell's niche something black has grown into the wall and still grows */
  boss: { mat: 'wall97', at(a, y, z) { let c = mix([1.24, 0.6, 0.66], [0.94, 0.44, 0.52], blot(a, y, 12)); const mid = 10680, k = z > 1380 ? Math.max(cloud(a, y, mid, 150, 330, 230, 2, 0.6), runs(a, y, 400, 250, 21, 66)) : runs(a, y, 400, 300, 21, 66); return mix(c, [0.24, 0.13, 0.18], 0.9 * Math.max(k, 0.8 * rise(a, y, 70, 8))); } },
};
/** the colour of a wall's skin at a place, already multiplied with its material's own tint: for a thing that is made of the same plaster */
export const skinTint = (name, tint, a, y, z) => { const s = SKINS[name].at(a, y, z); return [s[0] * tint[0], s[1] * tint[1], s[2] * tint[2]]; };
