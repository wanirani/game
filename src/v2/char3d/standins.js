// Stand-ins (PIECE 2, plan change C4). The ONE place where a stand-in's name is written: every new body of chapter 2 is asked for through modelOf(name).
//   a person's row in an area:   model: modelOf('agnes')        a kind of enemy:   model: modelOf('ghost_nun')
// While the new model's file is not on disk its stand-in is given; once it has landed the CAST lane adds the name to READY and everybody gets the model itself.
// Pure data, no imports: areas, rules and tools read it in Node and in the browser.
/** new body -> who stands in for it (docs/v2/PIECE2.md 9, ids.standIns, and the kinds that wear one of these bodies) */
export const STAND_INS = Object.freeze({ agnes: 'marta', nun: 'villager_f', ghost_nun: 'villager_f', nun_young: 'villager_f', mirror_maid: 'villager_f', elsebeth: 'banshee_queen', elsebeth_old: 'banshee_queen', camilla: 'sera' });
/** a kind of enemy whose body has another name (none now: the ghost nun has a file of her own since round 2, dark, with a torn robe instead of legs) */
const BODY = Object.freeze({});
/** a stand-in is told apart by its colour until the real body is there: multiply (r, g, b); the real body needs none */
const TINT = Object.freeze({ agnes: [0.86, 0.88, 0.98], nun: [0.5, 0.54, 0.66], ghost_nun: [0.5, 0.54, 0.66], nun_young: [0.62, 0.66, 0.78], mirror_maid: [0.82, 0.92, 1.08], elsebeth: [0.9, 0.82, 0.9], elsebeth_old: [0.7, 0.72, 0.8], camilla: [0.8, 0.6, 0.66] });
/** names whose file has landed (assets/v2/char3d/<name>.*). CAST adds a name here, nothing else has to know. */
export const READY = new Set(['agnes', 'nun', 'nun_young', 'ghost_nun', 'mirror_maid', 'elsebeth', 'elsebeth_old', 'camilla']);
/** the model to load for a name: the model itself once it is READY (or was never one of the new ones), else its stand-in */
export function modelOf(name) { const n = BODY[name] ?? name; return READY.has(n) || !STAND_INS[n] ? n : STAND_INS[n]; }
/** true while a stand-in plays this name */
export const isStandIn = (name) => { const n = BODY[name] ?? name; return !!STAND_INS[n] && !READY.has(n); };
/** the tint of the stand-in, or undefined when the real body is there */
export const standTint = (name) => (isStandIn(name) ? TINT[BODY[name] ?? name] : undefined);
