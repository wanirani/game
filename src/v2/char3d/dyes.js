// The dyed clothes of the townspeople (2026-12-23). The two villagers' pictures (villager_m, villager_f) are undyed: grey wool, white linen, brown leather, skin - beside the hunters and
// the innkeeper they stood there like plaster figures. The body shader (game/charr.js, uDyA / uDyB) gives the WOOL of a body a colour of its own: what is grey and neither skin, leather nor
// white linen, one colour over the belt (waistcoat, bodice), another under it (trousers, skirt) and on the cap. The folds and the wear of the picture stay. No new picture, no memory.
// A row: [r, g, b of the upper garment, r, g, b of the lower one]; by the person's id in the area, else by the body.
const BELT = { villager_m: 1.07, villager_f: 1.02 }, CAP = { villager_m: 1.6, villager_f: -0.46 };   // heights in the body's own metres; a cap height under 0: no cap of wool, and no dye under that height (her white stockings)
const ROWS = {
  wolfram: [0.165, 0.175, 0.12, 0.2, 0.15, 0.11],   // MEND 3: the hunter by the table: a dull green coat (he stood there all in black)   // quiet plant dyes, dark enough for the light of the lamps (madder, walnut, weld, woad): the hunters stay the most colourful people in the street
  farmer: [0.29, 0.185, 0.115, 0.175, 0.185, 0.135], keeper: [0.13, 0.16, 0.215, 0.18, 0.15, 0.13], wounded: [0.165, 0.205, 0.155, 0.23, 0.175, 0.125],
  stallkeeper: [0.3, 0.12, 0.125, 0.25, 0.2, 0.13], trapped: [0.135, 0.175, 0.25, 0.225, 0.165, 0.2],
  t_a: [0.29, 0.135, 0.13, 0.16, 0.2, 0.235], t_b: [0.155, 0.2, 0.155, 0.22, 0.17, 0.13], t_d: [0.135, 0.19, 0.205, 0.28, 0.2, 0.12], t_e: [0.265, 0.18, 0.12, 0.155, 0.16, 0.195],
  villager_m: [0.21, 0.18, 0.13, 0.155, 0.165, 0.155], villager_f: [0.16, 0.205, 0.18, 0.26, 0.165, 0.135],
};
const made = new Map();
/** the dye of a person -> Float32Array(8) [upper rgb, belt height, lower rgb, cap height] | null (a body in colours of its own) */
export function dyeOf(id, body) {
  if (BELT[body] === undefined) return null;
  const k = ROWS[id] ? id + '|' + body : body; let d = made.get(k);
  if (d === undefined) { const r = ROWS[id] ?? ROWS[body]; made.set(k, d = Float32Array.of(r[0], r[1], r[2], BELT[body], r[3], r[4], r[5], CAP[body])); }
  return d;
}
