// PIECE 4 (2026-12-24, main session; docs/v2/piece4/GEN_STATUS.md "Scenery"): the generated things of assets/v2/props4 behind the names of the forge kit (iron.js, fort.js).
// A stage goes on writing `greatfurnace`, `smithanvil`, `greatanvil`, `farmcart`, `forttower`; where the third pack is in memory (areas made with make(f, true)) the finer thing stands there with what a
// picture cannot give (living coals, a bar on the anvil, scaffold poles, lit windows), else, or with `code: true`, the hand-built one. New name: `forgebell`, the anchor bell of the fort.
import { PROPS } from './props.js';
import { bakedDef, bakedProp } from './baked.js';
import { define, shadow, glow, pool, UP, FWD, SX, SY, lerp, night, at, box8, bar, pal, chainAlong, EMBER, BEAT } from './iron.js';
import './fort.js';

const OLD = Object.fromEntries(['smithanvil', 'greatanvil', 'greatfurnace', 'farmcart', 'forttower'].map((k) => [k, PROPS[k]])), has = (n, o) => !o.code && !!bakedDef(n);
const HOT = (old) => (old ? [1.6, 0.26, 0.08] : [2, 1.0, 0.32]), HOTGLOW = (old) => (old ? [0.8, 0.13, 0.05] : [0.9, 0.42, 0.12]);
const anvilTint = (old) => (old ? [0.84, 0.77, 0.79] : [1.1, 1.05, 1.02]);

define({
  /** ANVIL on its hooped oak block, the half sun on its cheek, the horn to the left. { s 1 (62 high), a 0.12, hammer: true, hot: a glowing bar lies on it } 2,300 */
  smithanvil(G, x, y, z, o = {}) {
    if (!has('f_anvil', o)) return OLD.smithanvil(G, x, y, z, o);
    const old = night(o), C = pal(old), s = o.s ?? 1, h = 62 * s, top = y + h - 0.6; bakedProp(G, 'f_anvil', x, y, z, { h, rot: o.a ?? 0.12, flip: o.flip, tint: anvilTint(old) });
    if (o.hot) { bar(G, 'metal', [x - 12 * s, top + 1.6, z - 1], [x + 27 * s, top + 1.6, z - 5], 5 * s, 3.4 * s, { emis: 1, tint: HOT(old), fog: 0.5 }); glow(G, x + 6, top + 8, z - 12, 24 * s, HOTGLOW(old), old ? EMBER : {}); }
    if (o.hammer !== false && !o.hot) { G.tube('timber', [x - 4 * s, top + 3, z - 2], [x + 36 * s, top + 4, z - 9 * s], 1.8 * s, 1.5 * s, 6, { tint: C.wood }); box8(G, 'metal', at(x - 4 * s, top, z - 1, 0.15), -5 * s, 5 * s, 0, 8.5 * s, -10 * s, 10 * s, { tint: C.edge }); }
  },
  /** THE GREAT ANVIL of the hall (140 x 108 with its stone ring, breaks a charge): { s 1.55 (104 high), collar: an open iron collar lies on it, hot: it glows, chains: true } 2,700 */
  greatanvil(G, x, y, z, o = {}) {
    if (!has('f_anvil', o)) return OLD.greatanvil(G, x, y, z, o);
    const old = night(o), C = pal(old), k = (o.s ?? 1.55) / 1.55, h = 104 * k, a = o.a ?? 0.1, top = y + h - 0.8; bakedProp(G, 'f_anvil', x, y, z, { h, rot: a, tint: anvilTint(old), shadow: false });
    if (o.collar) { const c = [x + 14 * k, top + 5 * k, z - 1], q = o.hot ? { emis: 1, tint: HOT(old), fog: 0.4 } : { tint: C.edge }; for (let i = 0; i < 12; i++) { const p = (t) => [c[0] + Math.cos(t) * 17 * k, c[1], c[2] + Math.sin(t) * 13 * k]; G.tube('metal', p(0.35 + i / 12 * 5.6), p(0.35 + (i + 1) / 12 * 5.6), 4.4 * k, 4.4 * k, 6, q); } if (o.hot) glow(G, c[0], c[1] + 6, c[2] - 14, 34, HOTGLOW(old), EMBER); }
    if (o.chains !== false) for (const u of [-1, 1]) chainAlong(G, (t) => [x + u * lerp(60, 128, t) * k, y + 3 + 9 * (1 - t) ** 2, z - lerp(34, 58, t) * k - 9 * Math.sin(t * 5 + u)], 76 * k, { C, r: 2.8 });
    shadow(G, x, y, z, 88 * k, 62 * k, 0.6);
  },
  /** R7 용광로의 닻 - THE GREAT FURNACE: round, of soot stone and iron hoops, the half sun over its mouth, two copper pipes, a chimney up into the dark. z = the wall it leans on; it stands out about 320 from it at h 520.
   * { h 520, d 150, coals 1 (0 = dead and black, 0..1), chimney: how high its pipe goes (h + 180; false = none) } The living fire is an ANCHOR in its mouth: x, y + h * 0.145, z - d + 14; the lights of the room: (x, y + 110, z - d - 90) and one high up. 8,100 */
  greatfurnace(G, x, y, z, o = {}) {
    if (!has('f_furnace', o)) return OLD.greatfurnace(G, x, y, z, o);
    const old = night(o), C = pal(old), h = o.h ?? 520, s = h / 460, cz = z - (o.d ?? 150) + 26 + 112 * s, k = o.coals ?? 1; bakedProp(G, 'f_furnace', x, y, cz, { h, tint: old ? [0.94, 0.86, 0.88] : [1.16, 1.06, 0.98], shadow: false });
    // the bed of coals before the painted ones: it lights itself, brightest at its foot
    { const mz = cz - 108 * s, y0 = y + 53 * s, m = 12, hot = old ? [2.3, 0.62, 0.42] : [2.7, 1.75, 0.95], p = (i, r) => { const a = i / m * 3.1416; return [x - Math.cos(a) * 47 * s * r, y0 + Math.sin(a) * 38 * s * r, mz + (1 - r) * -6 * s]; }, e = (q) => { const v = (q[1] - y0) / (38 * s); return [1, 1, 1].map((c) => c * k * (1.25 - 0.8 * v)); };
      for (let i = 0; i < m; i++) for (const [r0, r1] of [[0.02, 0.5], [0.5, 1]]) { const q = [p(i, r0), p(i, r1), p(i + 1, r1), p(i + 1, r0)]; G.quad4('livecoals', ...q, FWD, { emis: 1, tint: k > 0 ? hot : [0.2, 0.18, 0.2], mul: k > 0 ? q.map(e) : undefined, ua: SX, va: SY, fog: 0.4, keep: true }); } }
    if (k > 0) { glow(G, x, y + 76 * s, cz - 150 * s, 60, (old ? [0.8, 0.13, 0.05] : [1.0, 0.5, 0.17]).map((c) => c * k), BEAT); glow(G, x, y + 104 * s, cz - 152 * s, 60, (old ? [0.42, 0.07, 0.03] : [0.6, 0.28, 0.1]).map((c) => c * k), BEAT); pool(G, x, y, cz - 230 * s, 230 * s, (old ? [0.8, 0.14, 0.06] : [0.95, 0.5, 0.2]).map((c) => c * k), 0.42, BEAT); }
    if (o.chimney !== false) { const t = y + (o.chimney ?? h + 180); G.lathe('sootstone', x, cz, [[47 * s, y + h - 5], [45 * s, t]], 14, { tint: C.stone, vary: 0.2 }); for (const f of [0.28, 0.78]) { const hh = lerp(y + h, t, f); G.lathe('metal', x, cz, [[47 * s, hh], [50 * s, hh + 2], [50 * s, hh + 12], [47 * s, hh + 14]], 14, { tint: C.iron, vary: 0.18 }); } }
    shadow(G, x, y, cz - 30 * s, 190 * s, 170 * s, 0.55);
  },
  /** THE ANCHOR BELL of the fort, green bronze with the half sun: { h 132, state 'dead' (tonight: a hundred years green) | 'rope' (1697: bright, a rope on it) }. A changing part of move 'ring' hangs it by its yoke: pivot = h * 0.94 above y. 2,450 */
  forgebell(G, x, y, z, o = {}) {
    const rope = (o.state ?? (night(o) ? 'dead' : 'rope')) === 'rope', h = o.h ?? 132, s = h / 132; if (!has('f_bell', o)) return PROPS.anchorbell(G, x, y - 31 * s, z, { ...o, h: undefined, only: 'bell' });
    bakedProp(G, 'f_bell', x, y, z, { h, tint: rope ? [1.26, 0.98, 0.74] : [0.92, 0.98, 0.94], shadow: o.stands === true }); G.tube('metal', [x, y + 34 * s, z], [x, y - 7 * s, z], 3 * s, 4 * s, 6, { tint: [0.5, 0.48, 0.5], keep: true }); G.lathe('metal', x, z, [[0, y - 14 * s], [8 * s, y - 8 * s], [7 * s, y - 1 * s], [0, y + 3 * s]], 8, { tint: [0.56, 0.53, 0.55], keep: true });
    if (rope) { let p = [x, y - 14 * s, z]; for (let i = 0; i < 6; i++) { const q = [x + Math.sin(i * 1.3) * 3 * s, y - (14 + (i + 1) * 9) * s, z - 1]; G.tube('straw', p, q, 2, 2, 5, { tint: [0.86, 0.72, 0.48], vary: 0.1 }); p = q; } }
  },
  /** THE FARM CART: laden and whole in 1697 it is the hay wagon of the pack { h 150 }; burnt tonight, or with stone or nothing on it, the hand-built one */
  farmcart(G, x, y, z, o = {}) {
    if (night(o) || (o.load ?? 'hay') !== 'hay' || !has('f_wagon', o)) return OLD.farmcart(G, x, y, z, o);
    bakedProp(G, 'f_wagon', x + 20, y, z, { h: (o.l ?? 210) / 210 * 150, rot: o.a ?? 0, flip: o.flip, tint: [1.26, 1.03, 0.8] });
  },
  /** THE KEEP of the fort: round, broken in steps. { h 760 } z = its front. Tonight soot black, a red heart in its door and windows, charred beams out of the break. 1697: the same steps are courses not yet laid: scaffold poles, plank walks, one warm window. 5,900 */
  forttower(G, x, y, z, o = {}) {
    if (!has('f_tower', o)) return OLD.forttower(G, x, y, z, o);
    const old = night(o), C = pal(old), h = o.h ?? 760, s = h / 800, cz = z + 222 * s, P = (u, hh, w) => [x + u * s, y + hh * s, cz + w * s], ring = (a, r, hh) => P(Math.cos(a) * r, hh, Math.sin(a) * r), W = old ? { tint: [0.6, 0.56, 0.58] } : { tint: [1.5, 1.32, 1.12], vary: 0.2 };
    bakedProp(G, 'f_tower', x, y, cz, { h, tint: old ? [0.5, 0.455, 0.46] : [0.98, 0.95, 0.9], shadow: false });
    // the three slits (their recesses on the model: x 17..34) and the dark behind the door
    for (const [h0, h1, lit] of [[330, 386, 0.4], [434, 483, 1], [538, 589, 0.6]]) G.quad4('white', P(16, h0, -199), P(35, h0, -199), P(35, h1, -199), P(16, h1, -199), FWD, { emis: 1, tint: old ? [1.1, 0.17, 0.07] : h0 === 434 ? [1.8, 1.14, 0.48] : [0.05, 0.05, 0.07], mul: [[lit, lit, lit], [lit, lit, lit], [lit * 0.4, lit * 0.4, lit * 0.4], [lit * 0.4, lit * 0.4, lit * 0.4]], fog: 0.5, keep: true });
    G.quad4('white', P(-66, 0, -26), P(36, 0, -26), P(36, 124, -26), P(-66, 124, -26), FWD, { emis: 1, tint: old ? [0.4, 0.06, 0.03] : [0.3, 0.18, 0.08], mul: [[1, 1, 1], [0.8, 0.8, 0.8], [0.06, 0.06, 0.07], [0.1, 0.1, 0.1]], fog: 0.6, keep: true });
    if (old) { glow(G, ...P(-10, 60, -236), 60, [0.6, 0.1, 0.04], EMBER); pool(G, x - 10 * s, y, z - 40, 190, [0.5, 0.09, 0.04], 0.36, EMBER); for (let i = 0; i < 5; i++) { const u = lerp(-120, 150, i / 4), t = [700, 640, 600, 560, 520][i]; bar(G, 'charred', P(u - 30, t - 60, 20), P(u + 26 * (i % 2 ? 1 : -1), t + 86 - 12 * i, -130 - 20 * (i % 3)), 13, 14, W); } }
    else {
      const A = (i) => lerp(3.42, 6.0, i / 7); for (let i = 0; i <= 7; i++) { const a = A(i), t = lerp(850, 660, i / 7);   // no pole before the door (it lies between the 4th and the 5th)
        for (const r of [250, 292]) G.tube('timber', ring(a, r, 0), ring(a + 0.01, r - 6, t), 5.2, 4.2, 6, W); for (const hh of [300, 470, 620]) G.tube('timber', ring(a, 232, hh), ring(a, 306, hh), 3.8, 3.8, 5, W); }
      for (const hh of [300, 470, 620]) for (let i = 0; i < 7; i++) { const a = A(i), b = A(i + 1), q = (e, r, l) => ring(e, r, hh + l); for (const [r0, r1] of [[246, 268], [270, 294]]) G.quad4('planks', q(a, r1, 6), q(b, r1, 6), q(b, r0, 6), q(a, r0, 6), UP, { tint: [1.3, 1.15, 1].map((e) => e * (0.86 + 0.09 * ((i * 7 + r0) % 4))), ua: SX, va: SY }); G.quad4('planks', q(a, 294, 0), q(b, 294, 0), q(b, 294, 7), q(a, 294, 7), [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], { tint: [0.95, 0.84, 0.74], ua: SX, va: SY }); G.tube('timber', q(a, 292, 52), q(b, 292, 52), 3, 3, 5, W); }
      glow(G, ...P(25, 458, -214), 34, [0.85, 0.5, 0.18]);
    }
    shadow(G, x, y, cz - 40 * s, 270 * s, 220 * s, 0.55);
  },
});
