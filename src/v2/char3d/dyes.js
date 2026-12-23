// The dyed clothes of the townspeople (2026-12-23). The two villagers' pictures (villager_m, villager_f) are undyed: grey wool, white linen, brown leather, skin - beside the hunters and
// the innkeeper they stood there like plaster figures. The body shader (game/charr.js, uDyA / uDyB) gives the WOOL of a body a colour of its own: what is grey and neither skin, leather nor
// white linen, one colour over the belt (waistcoat, bodice), another under it (trousers, skirt) and on the cap. The folds and the wear of the picture stay. No new picture, no memory.
// A row: [r, g, b of the upper garment, r, g, b of the lower one]; by the person's id in the area, else by the body.
const BELT = { villager_m: 0.86, villager_f: 1.02 }, CAP = { villager_m: 1.6, villager_f: 9 };   // heights in the body's own metres
const ROWS = {
  farmer: [0.47, 0.27, 0.15, 0.27, 0.3, 0.19], keeper: [0.2, 0.26, 0.36, 0.27, 0.22, 0.19], wounded: [0.25, 0.34, 0.25, 0.36, 0.26, 0.18],
  stallkeeper: [0.47, 0.17, 0.18, 0.4, 0.31, 0.18], trapped: [0.2, 0.28, 0.42, 0.33, 0.24, 0.33],
  t_a: [0.46, 0.2, 0.2, 0.25, 0.32, 0.38], t_b: [0.24, 0.32, 0.24, 0.34, 0.25, 0.19], t_d: [0.2, 0.3, 0.33, 0.45, 0.31, 0.17], t_e: [0.42, 0.27, 0.16, 0.24, 0.25, 0.31],
  villager_m: [0.33, 0.27, 0.18, 0.24, 0.26, 0.24], villager_f: [0.25, 0.33, 0.28, 0.42, 0.25, 0.2],
};
const made = new Map();
/** the dye of a person -> Float32Array(8) [upper rgb, belt height, lower rgb, cap height] | null (a body in colours of its own) */
export function dyeOf(id, body) {
  if (BELT[body] === undefined) return null;
  const k = ROWS[id] ? id + '|' + body : body; let d = made.get(k);
  if (d === undefined) { const r = ROWS[id] ?? ROWS[body]; made.set(k, d = Float32Array.of(r[0], r[1], r[2], BELT[body], r[3], r[4], r[5], CAP[body])); }
  return d;
}
