// Stand-ins (PIECE 2, plan change C4). The ONE place where a stand-in's name is written: every new body of chapter 2 is asked for through modelOf(name).
//   a person's row in an area:   model: modelOf('agnes')        a kind of enemy:   model: modelOf('ghost_nun')
// While the new model's file is not on disk its stand-in is given; once it has landed the CAST lane adds the name to READY and everybody gets the model itself.
// Pure data, no imports: areas, rules and tools read it in Node and in the browser.
/** new body -> who stands in for it (docs/v2/PIECE2.md 9, ids.standIns, and the kinds that wear one of these bodies) */
export const STAND_INS = Object.freeze({ agnes: 'marta', nun: 'villager_f', nun_old: 'villager_f', ghost_nun: 'villager_f', nun_young: 'villager_f', mirror_maid: 'villager_f', elsebeth: 'banshee_queen', elsebeth_old: 'banshee_queen', camilla: 'sera',
  bran: 'edmund', gareth: 'gravekeeper_armor', osvin: 'alberto', ember_knight: 'gravekeeper_armor', greta: 'marta', chain_smith: 'gravekeeper_armor' });   // PIECE 4 (the last two come later)
/** a kind of enemy whose body has another name (none now: the ghost nun has a file of her own since round 2, dark, with a torn robe instead of legs) */
const BODY = Object.freeze({});
/** a stand-in is told apart by its colour until the real body is there: multiply (r, g, b); the real body needs none */
const TINT = Object.freeze({ agnes: [0.86, 0.88, 0.98], nun: [0.5, 0.54, 0.66], ghost_nun: [0.5, 0.54, 0.66], nun_young: [0.62, 0.66, 0.78], mirror_maid: [0.82, 0.92, 1.08], elsebeth: [0.9, 0.82, 0.9], elsebeth_old: [0.7, 0.72, 0.8], camilla: [0.8, 0.6, 0.66] });
/** names whose file has landed (assets/v2/char3d/<name>.*). CAST adds a name here, nothing else has to know. */
export const READY = new Set(['agnes', 'nun', 'nun_old', 'nun_young', 'ghost_nun', 'mirror_maid', 'elsebeth', 'elsebeth_old', 'camilla', 'bran', 'gareth', 'osvin', 'ember_knight']);
/** the model to load for a name: the model itself once it is READY (or was never one of the new ones), else its stand-in */
export function modelOf(name) { const n = BODY[name] ?? name; return READY.has(n) || !STAND_INS[n] ? n : STAND_INS[n]; }
/** true while a stand-in plays this name */
export const isStandIn = (name) => { const n = BODY[name] ?? name; return !!STAND_INS[n] && !READY.has(n); };
/** the tint of the stand-in, or undefined when the real body is there */
export const standTint = (name) => (isStandIn(name) ? TINT[BODY[name] ?? name] : undefined);
/**
 * PIECE 2 (CAST-A): the sisters of 1697 share one body; the cloth and the light on it tell them apart. By actor id: multiply (r, g, b) on the whole picture, so all stay near 1 - the faces must stay alive.
 * watch = the oldest, dark wool · wall_l = grey blue · wall_r = warm brown · ward = grey blue, cart = warm brown, cat = green grey, table = dark (convent_past) · the youngest has a body of her own (nun_young) and gets none
 */
const SISTERS = Object.freeze({ sister_watch: [0.82, 0.78, 0.8], sister_wall_l: [0.86, 0.89, 0.94], sister_wall_r: [0.98, 0.9, 0.84], sister_ward: [0.86, 0.89, 0.94], sister_cart: [0.98, 0.9, 0.84], sister_cat: [0.93, 0.95, 0.88], sister_table: [0.8, 0.76, 0.76], sister_bell: [0.93, 0.95, 0.88], sister_kitchen: [1.04, 1, 0.88] });
/** round 3: three of the sisters are another woman (nun_old: an older face, grey brows, a broader jaw): the row of the area says `nun`, this says who she is (people.js) */
const ELDER = Object.freeze({ sister_watch: 1, sister_ward: 1, sister_table: 1, sister_kitchen: 1 });
export const personBody = (d) => (d.model === 'nun' && ELDER[d.id] === 1 && READY.has('nun_old') ? 'nun_old' : d.model);
export const sisterTint = (id) => SISTERS[id] ?? null;
