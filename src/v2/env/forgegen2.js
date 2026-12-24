// PIECE 4 (2026-12-24 15:00 UTC, main session; docs/v2/piece4/GEN_STATUS.md "Scenery 2"): six more generated things of assets/v2/props4, as forgegen.js does it: behind the kit's names where a hand-built
// piece stands already (`fortwall` tonight, `copperboiler`, `coalcart` that stands and is laden), and three new names: `smithbench`, `armsrack`, `fortrubble`. `code: true` = the hand-built piece.
import { PROPS } from './props.js';
import { bakedDef, bakedProp } from './baked.js';
import { define, shadow, glow, pool, night, EMBER } from './iron.js';
import './fort.js';
import './forgeroom.js';

const OLD = Object.fromEntries(['fortwall', 'copperboiler', 'coalcart', 'armourstand'].map((k) => [k, PROPS[k]])), has = (n, o) => !o.code && !!bakedDef(n);

define({
  /** THE FORT'S WALL tonight: torn open, an arrow slit, a charred beam with the last ember in it, fallen stones along its foot (they lie up to 44 before its face: keep the hunter off with a low solid).
   * z = its face, flat to 2 units (words and signs may be put on it). { w 520, h 230, steps: 1 its right end is the lower one | -1 the left one, ember: false } Best near w : h = 1.5. In 1697, or with mode 'building', the hand-built one [2,800 triangles] */
  fortwall(G, x, y, z, o = {}) {
    if (!night(o) || (o.mode ?? 'burnt') !== 'burnt' || !has('f_wall', o)) return OLD.fortwall(G, x, y, z, o);
    const w = o.w ?? 520, h = (o.h ?? 230) * 1.04, s = h / 260, sx = w / (385.5 * s), f = (o.steps ?? 1) < 0 ? -1 : 1, X = (u) => x + u * s * sx * f;
    bakedProp(G, 'f_wall', x, y, z + 43 * s, { h, flip: f < 0, sx, tint: o.tint ?? [0.56, 0.505, 0.505], shadow: false });
    if (o.ember !== false) { glow(G, X(112), y + 128 * s, z - 92 * s, 15 * s, [0.75, 0.13, 0.05], EMBER); glow(G, X(100), y + 138 * s, z - 40 * s, 24 * s, [0.4, 0.07, 0.03], EMBER); }
    shadow(G, x, y, z - 10, w * 0.52, 46 * s, 0.5);
  },
  /** A HEAP OF THE FALLEN FORT: squared stones, two charred beams, a dented half-sun shield, a helmet in it. { h 84 (219 wide, 126 deep), flip, a, ember: true } x, z = its middle; solid about w * 0.8 x d * 0.6 [2,000 triangles] */
  fortrubble(G, x, y, z, o = {}) {
    const old = night(o), h = o.h ?? 84, s = h / 84; if (!has('f_rubble', o)) return PROPS.blockstack(G, x, y, z, o);
    bakedProp(G, 'f_rubble', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, sink: 3 * s, tint: o.tint ?? (old ? [0.6, 0.55, 0.55] : [1, 0.97, 0.92]), shadow: false });
    if (old && o.ember !== false) { const f = o.flip ? -1 : 1; glow(G, x - 72 * s * f, y + 70 * s, z - 22 * s, 13 * s, [0.6, 0.1, 0.04], EMBER); glow(G, x + 66 * s * f, y + 26 * s, z - 48 * s, 12 * s, [0.5, 0.08, 0.03], EMBER); }
    shadow(G, x, y, z - 4 * s, 116 * s, 70 * s, 0.55);
  },
  /** THE SMITH'S BENCH: oak, a leg vise, a wall of tongs, files and hammers behind it, a helmet half done, a box of scrap under it, his apron at its side. { h 132 (205 wide, 130 deep), flip, a } x, z = its middle; solid 190 x 96 [2,800 triangles] */
  smithbench(G, x, y, z, o = {}) {
    const old = night(o), h = o.h ?? 132, s = h / 132; if (!has('f_bench', o)) return PROPS.smithtools(G, x, y, z, o);
    bakedProp(G, 'f_bench', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [0.66, 0.58, 0.58] : [1.2, 1.08, 0.96]), shadow: false }); shadow(G, x, y, z, 112 * s, 70 * s, 0.6);
  },
  /** THE BROTHERHOOD'S ARMS on their rack: two halberds, two great swords, a war hammer, two shields with the half sun. { h 150 (126 wide, 53 deep), flip, a } x, z = its middle; solid 126 x 44 [2,600 triangles] */
  armsrack(G, x, y, z, o = {}) {
    const old = night(o), h = o.h ?? 150, s = h / 150; if (!has('f_arms', o)) return PROPS.swordrow(G, x, y, z, o);
    bakedProp(G, 'f_arms', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [0.66, 0.6, 0.62] : [1.22, 1.12, 1.02]), shadow: false }); shadow(G, x, y, z, 74 * s, 36 * s, 0.55);
  },
  /** THE COPPER BOILER: { r 46, side 1 | -1 (where its thin pipe goes down), chimney pipe up out of its dome } 270 high at r 46. 1697: bright, fire behind its door. Tonight dull and green [2,200 triangles] */
  copperboiler(G, x, y, z, o = {}) {
    if (!has('f_boiler', o)) return OLD.copperboiler(G, x, y, z, o);
    const old = night(o), s = (o.r ?? 46) / 46, h = 270 * s, L = G.litAt(x, y + 120 * s, z - 50 * s), rg = L[0] / Math.max(1e-3, L[1]), gb = L[1] / Math.max(1e-3, L[2]);
    const warm = old ? [0.44, 0.47, 0.48] : [1.12 * Math.min(1, 1.12 / rg), 1.06, 0.98 * Math.min(1.7, Math.max(1, gb / 1.25))];   // copper under honey lamps turns to orange plastic: the lamp's own colour is taken half out of it
    bakedProp(G, 'f_boiler', x, y, z, { h, flip: (o.side ?? 1) > 0, tint: o.tint ?? warm, shadow: false });
    if (!old) { glow(G, x, y + 26 * s, z - 62 * s, 26 * s, [0.75, 0.34, 0.1]); pool(G, x, y, z - 74 * s, 84 * s, [0.7, 0.34, 0.11], 0.34); } shadow(G, x, y, z, 62 * s, 54 * s, 0.6);
  },
  /** THE COAL CART standing and heaped with coal: { l 84 = its tub } along x, its push bar to the left (flip: to the right). Tipped over or empty: the hand-built one [2,200 triangles] */
  coalcart(G, x, y, z, o = {}) {
    if (o.tip || (o.load ?? 1) <= 0 || !has('f_tub', o)) return OLD.coalcart(G, x, y, z, o);
    const old = night(o), s = (o.l ?? 84) / 92; bakedProp(G, 'f_tub', x, y, z, { h: 87 * s, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [0.7, 0.62, 0.62] : [1.16, 1.06, 0.98]), shadow: false }); shadow(G, x, y, z, 66 * s, 38 * s, 0.6);
  },
  /** A WATCHMAN'S ARMOUR on its oak post: helm, breastplate with the half sun, a torn strip of blue cloth over one shoulder, his long shield leaning at its side. The six empty armours of the relieved brothers are this one (`emptyarmour`).
   * { h 112 (53 wide, 34 deep), flip: the shield at the left, a } `kind: 'bare'` = the post alone, hand-built [2,600 triangles] */
  armourstand(G, x, y, z, o = {}) {
    if (o.kind === 'bare' || !has('f_armour', o)) return OLD.armourstand(G, x, y, z, o);
    const old = night(o), h = o.h ?? 112, s = h / 112; bakedProp(G, 'f_armour', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [1.05, 1.02, 1.06] : [1.9, 1.86, 1.86]), shadow: false }); shadow(G, x, y, z, 30 * s, 20 * s, 0.55);
  },
});
