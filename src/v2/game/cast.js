// v2g cast — every character is a 3D model. One GPU model per model id (shared by all instances),
// one Rig + Animator per instance (Actor3D). Animation comes from the shared clip library
// (assets/v2/char3d/clips/, docs/v2/ANIM_LIBRARY.md); play's driveHero / driveActor pick the clips.
// Actor3D has the same public fields as char3d's Char3D (asset.clips, rig, anim, dx, dz, kbT, kbSp, place, weaponMatrix).
import { loadGLB } from '../char3d/glb.js';
import { Rig } from '../char3d/skel.js';
import { PoseAnimator } from './anim.js';
import { buildClips } from '../char3d/clips.js';
import { boxModel } from '../char3d/render.js';
import { UNIT } from '../char3d/hero3d.js';
import { ASSET_ROOT } from '../../core/assets.js';
import { loadAnimLib } from './animlib.js';
import { drawOpts } from './charr.js';
import { bodyClips } from '../char3d/clips2.js';
import { fistOf } from '../char3d/hands.js';
import { Hold } from '../char3d/oath.js';
import { HookHold, PoleHold, OneHold, StaffHold, PotHold, ShieldHold } from '../char3d/holds.js';
import { BROTHERS } from '../char3d/brothers.js';
import { oathClips } from '../char3d/oathclips.js';
import { MORE } from '../char3d/oathclips2.js';
import { pieceOf } from './piece.js';

export const CHAR_DIR = ASSET_ROOT + 'v2/char3d/';
export const LIB_GROUPS = ['locomotion', 'combat', 'reactions', 'magic', 'enemy', 'story'];   // story = the townspeople's poses (talk, kneel, sit ...)
const OATH_GROUPS = [...LIB_GROUPS, 'oath'];   // PIECE 4: the four motions of the Dawn Oath (tools/v2/animlib_spec4.mjs): an app that ends before that chapter does not fetch them
/** hero's sword (hand-bone space, cm; +Y = towards the tip) — the pilot blade until a modelled one exists */
const BLADE = [
  { min: [-1.6, -9, -1.6], max: [1.6, 9, 1.6], color: [0.32, 0.2, 0.12] },
  { min: [-7, 9, -2.2], max: [7, 11.5, 2.2], color: [0.78, 0.66, 0.36] },
  { min: [-2.6, 11.5, -0.7], max: [2.6, 68, 0.7], color: [0.62, 0.68, 0.8] },
  { min: [-1.5, 68, -0.5], max: [1.5, 76, 0.5], color: [0.72, 0.78, 0.9] },
  { min: [-2.2, -12, -2.2], max: [2.2, -9, 2.2], color: [0.78, 0.66, 0.36] },
];
/** weapon id -> grip pose in the hand bone (docs/v2/CAST_R1_ENEMIES.md) + blade span along +Y (cm) for trails */
export const GRIPS = {
  blade: { pos: [-4, 12, 3], rotX: -95, rotY: -12, rotZ: 0, base: 20, tip: 76 },   // HANDS: the hunter's whip lies in the curl of his fingers (it was in the middle of the palm); the point where the lash leaves has not moved
  w_rusty_sword: { pos: [0, 7, 3], rotX: -80, rotY: 0, rotZ: 0, base: 18, tip: 76 },
  w_crystal_staff: { pos: [0, 7, 3], rotX: 100, rotY: 0, rotZ: 0, base: 60, tip: 100 },
  w_grave_spade: { pos: [0, 9, 4], rotX: -80, rotY: 0, rotZ: 0, base: 90, tip: 142 },
};
GRIPS.w_thorn_whip = { pos: [-3.3, 13.3, 3], rotX: -76, rotY: -6, rotZ: 0, base: 0, tip: 21 };   // PIECE 2: the bride's whip handle: +Y = the end the thorns leave from (a lash drawn by the effects begins at weaponPoint(21)), the rose is its butt
/**
 * PIECE 2 (CAST-A): what a body always carries, whoever puts it into the scene (a row of KINDS needs no `weapon` for it). R = in the right hand like any weapon · L = in the left hand, kept upright: a cup does not
 * spill while the arm goes up and down; the clips in TIP turn it over (seconds, degrees) · face = her face lights up at a wind-up: the middle of it and its half size (m)
 */
export const CARRIES = {
  elsebeth: { R: 'w_thorn_whip', L: 'w_gold_cup' }, elsebeth_old: { R: 'w_thorn_whip', L: 'w_gold_cup' },
  agnes: { lamp: 'w_hand_lantern' }, nun: { lamp: 'w_hand_lantern' }, nun_old: { lamp: 'w_hand_lantern' },   // round 3: a lantern in the left hand of whoever stands with the pose `lantern` (Cast.held, asked by people.js)
  mirror_maid: { face: [0, 1.478, 0.075, 0.052, 0.084], floor: [0.62, 0.72, 0.86], keep: 0.2 },   // floor = never drawn in less light than this, keep = the mirror always holds a little light: in the dark chapel one saw only the blow (VERIFY2)
};
// PIECE 4 (BODIES): the Dawn Oath. Their hands lie the other way round than the older bodies' (the thumb is on the hand bone's +Z side), so a thing they share with an enemy of chapter 1 has a grip of their own here (`grip`).
// hold = the layer that gives an arm to a shield or both to an axe (char3d/oath.js) · head = a model of its own on the head bone (Actor3D.helm = false takes it off) · heat = iron with fire in it: opt.heat 0 black .. 1 glowing,
// `face` = the dark inside of the helmet that lights with it · clasp = the band at Gareth's throat: Actor3D.clasp 0 shut and dark .. 1 open and white-hot (both are modelled as they sit on him: tools/v2/gareth_props.py)
GRIPS.w_forge_hammer = { pos: [0, 7.8, 0], rotX: 86, rotY: 0, rotZ: 0, base: 12, tip: 38 };
GRIPS.w_great_axe = { pos: [0, 8.6, 0], rotX: 90, rotY: 0, rotZ: 0, base: 62, tip: 112 };
Object.assign(CARRIES, {
  bran: { R: 'w_forge_hammer', L: 'w_dawn_shield', hold: { kind: 'shield', top: 0.619, foot: 0.739 } },
  gareth: { R: 'w_great_axe', head: 'p_gareth_helm', clasp: 'p_gareth_clasp', skull: [2.13, -0.03], hold: { kind: 'two', butt: -62, head: 44, drag: 104 }, heat: 0.35 },
  ember_knight: { R: 'w_rusty_sword', grip: { w_rusty_sword: { pos: [0, 7.8, 0], rotX: 84, rotY: 0, rotZ: 0, base: 18, tip: 76 },
    w_watch_halberd: { pos: [0, 7.8, 0], rotX: -84, rotY: 180, rotZ: 0, base: 70, tip: 113 }, w_scale_blade: { pos: [0, 7.8, 0], rotX: 84, rotY: 0, rotZ: 0, base: 12, tip: 87 }, w_coal_shovel: { pos: [0, 7.8, 0], rotX: 84, rotY: 0, rotZ: 0, base: 72, tip: 102 },
    w_long_spear: { pos: [0, 7.8, 0], rotX: 84, rotY: 0, rotZ: 0, base: 92, tip: 126 }, w_flanged_mace: { pos: [0, 7.8, 0], rotX: 84, rotY: 0, rotZ: 0, base: 44, tip: 64 } }, heat: 0, face: [1.5, 1.73, 0.1] },   // the six brothers: one body, a weapon each (tools/v2/flat_bake.py; +Y = the head, the origin lies in the fist)
});
// BODIES2: the chain smith: the hammer in the right fist (his bought throw is used mirrored: the LEFT hand throws the hook), the hook hanging by its ring from the left. Actor3D.hook = false: it has left the hand (whoever draws the
// chain asks hookPoint() and fistPoint()). slit = the light behind the slit of his bucket: [y, z, half width, half height] (m, at rest), drawn over it: faceK (motion.js: bright at a wind-up), opt.heat 0..1, never less than `keep`
Object.assign(CARRIES, {
  chain_smith: { R: 'w_forge_hammer', L: 'w_chain_hook', grip: { w_forge_hammer: { pos: [-2.2, 13.3, -1.4], rotX: 86, rotY: 0, rotZ: 0, base: 12, tip: 38 } }, hold: { kind: 'hook', scale: 1.25 }, slit: [1.926, 0.105, 0.052, 0.0085], keep: 0.3 },
  greta: { R: 'w_hay_fork', grip: { w_hay_fork: { pos: [-2.1, 11.8, -0.6], rotX: 84, rotY: 0, rotZ: 0, base: 40, tip: 81 } }, hold: { kind: 'staff', foot: 91, hand: 0.2 } },   // the hay fork as a staff: it stands on the floor beside her (she sits or lies: hold.on = false and no weapon)
});
/** a layer for what the body holds */
const holdOf = (rig, h) => (h.kind === 'hook' ? new HookHold(rig, h) : h.kind === 'pole' ? new PoleHold(rig, h) : h.kind === 'one' ? new OneHold(rig, h) : h.kind === 'staff' ? new StaffHold(rig, h) : h.kind === 'pot' ? new PotHold(rig, h) : h.kind === 'shield' ? new ShieldHold(rig, h) : new Hold(rig, h.kind, h));
/** BODIES2: how a thing is held whoever holds it: butt, head = the part of the shaft a hand may take, foot = its lower end (cm) · tip = its point or its head (cm) · top, foot of a shield (m from the handle) */
const HOLDS = { w_watch_halberd: { kind: 'pole', butt: -66, head: 62, foot: -75.8 }, w_coal_shovel: { kind: 'pole', butt: -50, head: 62, foot: -57.5 }, w_long_spear: { kind: 'pole', butt: -74, head: 86, foot: -83.9 }, w_scale_shield: { kind: 'shield', top: 0.575, foot: 0.575 }, w_scale_blade: { kind: 'one', tip: 87.1 }, w_flanged_mace: { kind: 'one', tip: 63.9 }, w_rusty_sword: { kind: 'one', tip: 76 } };
const TIP = { bride_bind: [0.92, 0, 1.2, 158, 1.5, 158, 1.85, 0] };
const FACE_TINT = [0.62, 0.9, 1], SLIT_TINT = [1.5, 0.34, 0.06];
/** the light in the slit of the smith's bucket: a thin bent band and two brighter spots in it, on the head bone */
export function slitModel(model, s) {
  const pos = [], nrm = [], idx = [], band = (x0, x1, h, dz) => { const n = 8, b = pos.length / 3; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, x = (x0 + x1) / 2 + (x1 - x0) / 2 * u, t = Math.sqrt(Math.max(0.02, 1 - u * u)), z = s[1] + dz - x * x * 5.2; pos.push(x, s[0] + h * t, z, x, s[0] - h * t, z); nrm.push(0, 0, 1, 0, 0, 1); if (i < n) { const k = b + i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } };
  band(-s[2], s[2], s[3], 0); band(-0.04, -0.018, s[3] * 0.8, 0.002); band(0.018, 0.04, s[3] * 0.8, 0.002);
  const n = pos.length / 3, j = model.skin.joints.findIndex((q) => /^(mixamorig:?)?head$/i.test(model.nodes[q].name)), joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4); for (let i = 0; i < n; i++) { joints[i * 4] = j; weights[i * 4] = 1; }
  return { prims: [{ pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), uv: null, joints, weights, idx: Uint16Array.from(idx), image: -1, color: [1, 1, 1] }], bitmaps: [] };
}
/** the triangles of a face as a small model of their own (same bones), lit from within when it flashes */
function faceModel(model, f) {
  const P = model.prims[0], ok = (i) => Math.abs(P.pos[i * 3] - f[0]) < f[3] && Math.abs(P.pos[i * 3 + 1] - f[1]) < f[4] && P.pos[i * 3 + 2] > f[2] - 0.05 && P.nrm[i * 3 + 2] > 0.1, idx = [];
  for (let t = 0; t < P.idx.length; t += 3) if (ok(P.idx[t]) && ok(P.idx[t + 1]) && ok(P.idx[t + 2])) idx.push(P.idx[t], P.idx[t + 1], P.idx[t + 2]);
  const used = [...new Set(idx)], at = new Map(used.map((v, i) => [v, i])), take = (A, n, T) => { const o = new T(used.length * n); used.forEach((v, i) => { for (let k = 0; k < n; k++) o[i * n + k] = A[v * n + k]; }); return o; };
  const pos = take(P.pos, 3, Float32Array), nrm = take(P.nrm, 3, Float32Array); for (let i = 0; i < pos.length; i++) pos[i] += nrm[i] * 0.003;
  return { prims: [{ pos, nrm, uv: null, joints: take(P.joints, 4, Uint8Array), weights: take(P.weights, 4, Float32Array), idx: Uint16Array.from(idx, (v) => at.get(v)), image: -1, color: [1, 1, 1] }], bitmaps: [] };
}
/** aliases for old state names used by the placeholder driveActor (only added when no clip of that name exists) */
const ALIAS = { attack: 'atk2_fore', cast: 'cast_quick', hurt: 'hit_light', death: 'death_back', dash: 'roll', fall: 'air' };

const mul4 = (a, b, o) => {   // o = a*b (column-major 4x4, affine)
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3; o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3; o[c * 4 + 3] = b3;
  }
  return o;
};
function trs(g, o) {   // R = Ry * Rx * Rz (degrees), then translate
  const k = Math.PI / 180, cx = Math.cos((g.rotX ?? 0) * k), sx = Math.sin((g.rotX ?? 0) * k), cy = Math.cos((g.rotY ?? 0) * k), sy = Math.sin((g.rotY ?? 0) * k), cz = Math.cos((g.rotZ ?? 0) * k), sz = Math.sin((g.rotZ ?? 0) * k);
  o[0] = cy * cz + sy * sx * sz; o[1] = cx * sz; o[2] = -sy * cz + cy * sx * sz; o[3] = 0;
  o[4] = -cy * sz + sy * sx * cz; o[5] = cx * cz; o[6] = sy * sz + cy * sx * cz; o[7] = 0;
  o[8] = sy * cx; o[9] = -sx; o[10] = cy * cx; o[11] = 0;
  o[12] = g.pos[0]; o[13] = g.pos[1]; o[14] = g.pos[2]; o[15] = 1;
  return o;
}

/** PIECE 2 (SERA-SWAP): bodies in white cloth: [how much darker than its picture, how deep the folds] (charr.js uWh). Everybody else: 0.3, 0 */
const CLOTH = { sera: [0.34, 0.8], elise: [0.32, 0.7] };   /* MEND 3: the child in white linen beside a brazier burned out to one flat yellow */

export class Actor3D {
  constructor(asset, weapon, o = {}) {
    this.asset = asset; this.rig = new Rig(asset.model); this.anim = new PoseAnimator(this.rig, asset.clips);   // same Animator, pose step without per-bone temporaries
    this._hand = undefined;
    this.gpu = asset.gpu; this.weapon = weapon ? weapon.gpu : null;
    const CY = CARRIES[asset.id]; this.grip = o.grip ?? (weapon ? CY?.grip?.[weapon.id] ?? weapon.grip : GRIPS.blade);
    this.scale = o.scale ?? UNIT * (o.height ? o.height / Math.max(0.2, asset.height) : 1);
    this.height = asset.height * this.scale;          // world units, head top
    this.dx = 1; this.dz = 0; this.kbT = 0; this.kbSp = 0;
    this.M = new Float32Array(16); this.WM = new Float32Array(16); this._g = trs(this.grip, new Float32Array(16)); this._t = new Float32Array(16);
    this.opt = drawOpts(); this.wopt = drawOpts(); this.wopt.rim[0] = 0.7; this.wopt.rim[1] = 0.8; this.wopt.rim[2] = 1; this.wopt.rim[3] = 0.5;
    this.hitAge = 9; this.dieAge = -1; this.dieHold = 0; this.accDt = 0; this.seed = Math.random() * 7; this.vis = false; this.far = 0; this.stride = 0; this.kind = ''; this.e = null; this.wasDead = false;
    // every other thing the scene, the drive functions, the body and the shadows keep on it is made here too: one layout for all bodies (numbers as fractions first), or the engine boxes every number it reads from them
    this._pm = null; this._bd = null; this._pp = null; this._cr = 0.001; this._cx = 0.001; this._cy = 0.001; this._cz = 0.001; this.warnH = new Int32Array(8); this.warnN = 0; this.warnAtk = null; this.floatY = 0.5; this.floatY = 0; this.shK = 0.5; this.shK = 0;
    const cl = CLOTH[asset.id]; if (cl !== undefined) { this.opt.wh = cl[0]; this.opt.fold = cl[1]; }
    for (const o of [this.opt, this.wopt]) for (const k in o) if (typeof o[k] === 'number' && k !== 'cull') { const v = o[k]; o[k] = 0.5; o[k] = v; }
    for (const k of ['dx', 'dz', 'kbT', 'kbSp', 'hitAge', 'dieAge', 'dieHold', 'accDt', 'stride']) { const v = this[k]; this[k] = 0.5; this[k] = v; }
    this.head = o.head ?? null; this.helm = true; this._hj = new Float32Array(12); this.claspG = o.clasp ?? null; this.clasp = 0.5; this.clasp = 0; this.headM = this.head || this.claspG ? new Float32Array(16) : null; this.copt = null; this._jh = asset.model.skin ? asset.model.skin.joints.indexOf(this.rig.key.get('head')) : -1; this._jn = asset.model.skin ? asset.model.skin.joints.indexOf(this.rig.key.get('spine2')) : -1; if (this.claspG) { const c = this.copt = drawOpts(); for (const k of ['solid', 'flash', 'alpha', 'dis', 'seed']) { const v = c[k]; c[k] = 0.5; c[k] = v; } }   // PIECE 4: a helm and a clasp of their own
    this.off = o.off ?? null; this.offM = new Float32Array(16); this._handL = undefined; this.glow = asset.glow ?? null; this.floor = CARRIES[asset.id]?.floor ?? null; this.keep = CARRIES[asset.id]?.keep ?? 0.001; this.gopt = null; this.faceK = 0.5; this.faceK = 0;   // PIECE 2: the thing in the left hand; the face that flashes (motion.js writes faceK 0..1)
    this.bare = false;   // PIECE 4: he has not got the thing of his right hand (Bran before the hammer is lent to him, and after it has gone home: people.js _hammer)
    this.grasp = 0; if (this.rig.hands !== null) this.rig.hands.a3 = this;   // HANDS: what the hands hold is asked of the body (weapon, off; grasp = 1: something of the scene's own is in the right hand - the whip)
    if (this.glow) { const g = this.gopt = drawOpts(); g.add = true; g.solid = 1; g.rim = [0, 0, 0, 0]; }
    if (CY?.heat !== undefined) { for (const p of [this.opt, this.wopt]) { p.heat = 0.5; p.heat = CY.heat; } this.opt.face = CY.face ?? null; }   // PIECE 4
    if (CY?.hold) { const H = this.rig.hold = holdOf(this.rig, CY.hold); if (H.kind !== 'shield') H.g = this._g; else H.own = this; }
    this.who = ''; this.palm = 0; this.lidG = null; this.lidM = null; this.potG = null; this.potL = null; this._pot = null; this._hold0 = null; this._off0 = null; this._holds = null; this.hook = true; this.slit = CY?.slit !== undefined;   // BODIES2
    this.anim.play(asset.clips.idle ? 'idle' : Object.keys(asset.clips)[0], { fade: 0 }); this.anim.update(0);
  }
  /** BODIES2: other things in his hands (props of Cast: { id, gpu, grip } or null): the hold goes by the thing. Not in a frame: it may make a layer (each kind once a body) */
  wield(right, left) {
    const CY = CARRIES[this.asset.id], T = this._holds ?? (this._holds = new Map()), h = HOLDS[left?.id] ?? HOLDS[right?.id] ?? (right && CY?.hold !== undefined && CY.R === right.id ? CY.hold : undefined); this.weapon = right?.gpu ?? null; this.off = left?.gpu ?? null; if (right) { this.grip = CY?.grip?.[right.id] ?? right.grip; trs(this.grip, this._g); }
    let H = null; if (h !== undefined) { const k = left && HOLDS[left.id] ? left.id : right.id; H = T.get(k); if (!H) { H = holdOf(this.rig, h); T.set(k, H); } H.want = ''; if (H.kind !== 'shield') H.g = this._g; else H.own = this; } this.rig.hold = H; return this;
  }
  /**
   * BODIES2: the fire-pot (Cast.pot() has loaded it). how = 'side' it hangs from the left fist by its grip, upright, with the swing of his step · 'breast' before the breast in both hands · 'stamp' the same with the right thumb on its front · '' it is put away (the hands are as before).
   * lid (0 shut .. 1 open) is a number to be written every frame: actor.lid = 0.7. The world matrix of the pot after draw(): actor.offM (cm; +Y up, +Z its front, the coals about 13 cm under the origin)
   */
  pot(how) {
    if (!this.potG) return this; const H = this._pot ?? (this._pot = holdOf(this.rig, { kind: 'pot' })); if (how === '') { if (this.rig.hold === H) { this.rig.hold = this._hold0; this.off = this._off0; this.lidG = null; this.palm = 0; } return this; }
    if (this.rig.hold !== H) { this._hold0 = this.rig.hold; this._off0 = this.off; this.rig.hold = H; H.fresh = true; H.live = 0; if (this.lidM === null) this.lidM = new Float32Array(16); } this.off = this.potG; this.lidG = this.potL; H.want = how; return this;
  }
  get lid() { return this._pot ? this._pot.lid : 0; } set lid(v) { if (this._pot) this._pot.lid = v < 0 ? 0 : v > 1 ? 1 : v; }
  /** world matrix for the play world (x right, y up, z into the screen); the model's +Z looks along (dx,dz) */
  place(x, y, z, dx = this.dx, dz = this.dz, s = this.scale) {
    const M = this.M;
    M[0] = -dz * s; M[1] = 0; M[2] = dx * s; M[3] = 0;
    M[4] = 0; M[5] = s; M[6] = 0; M[7] = 0;
    M[8] = dx * s; M[9] = 0; M[10] = dz * s; M[11] = 0;
    M[12] = x; M[13] = y; M[14] = z; M[15] = 1;
    return M;
  }
  /** hand bone -> weapon world matrix (after place()) */
  weaponMatrix(M = this.M) {
    const H = this.rig.hold; if (H !== null && H.put === 1) return mul4(M, H.P, this.WM);   // PIECE 4: laid down beside him
    if (this._hand === undefined) this._hand = this.rig.boneWorld('handR') ?? null;   // a view into rig.world, made once (boneWorld() makes a new view per call)
    const b = this._hand; if (!b) return null;
    mul4(b, this._g, this._t);
    return mul4(M, this._t, this.WM);
  }
  /** the left hand's thing: at the fist, upright in the body's own space, turned over by the clips of TIP (after place()) -> its world matrix */
  offMatrix(M = this.M) {
    const H = this.rig.hold; if (H !== null && H.kind !== 'two') return mul4(M, H.X, this.offM);   // PIECE 4: the shield has its place from the arm that carries it (oath.js)
    if (this._handL === undefined) this._handL = this.rig.boneWorld('handL') ?? null; const b = this._handL; if (!b) return null;
    const f = fistOf(this.rig, 'L'), t = this._t, cl = this.anim.cur, T = cl ? TIP[cl.name] : undefined; let a = 0;
    if (T !== undefined) { const u = this.anim.t; for (let i = 0; i < T.length; i += 2) { if (u < T[i]) { const p = i ? T[i - 1] : 0, w = i ? (u - T[i - 2]) / (T[i] - T[i - 2]) : 0; a = p + (T[i + 1] - p) * w; break; } } a *= 0.0174533; }
    const c = Math.cos(a) * 0.01, s = Math.sin(a) * 0.01;   // (cm -> m; turned over towards her left)
    t[0] = c; t[1] = -s; t[2] = 0; t[3] = 0; t[4] = s; t[5] = c; t[6] = 0; t[7] = 0; t[8] = 0; t[9] = 0; t[10] = 0.01; t[11] = 0; t[12] = b[12] + b[0] * f[0] + b[4] * f[1] + b[8] * f[2]; t[13] = b[13] + b[1] * f[0] + b[5] * f[1] + b[9] * f[2]; t[14] = b[14] + b[2] * f[0] + b[6] * f[1] + b[10] * f[2]; t[15] = 1;
    return mul4(M, t, this.offM);
  }
  /** world position of a point `cm` along the weapon's +Y axis (after weaponMatrix()) -> out[0..2] */
  weaponPoint(cm, out) { const W = this.WM; out[0] = W[4] * cm + W[12]; out[1] = W[5] * cm + W[13]; out[2] = W[6] * cm + W[14]; return out; }
  /** BODIES2: the middle of a fist in the world ('L' | 'R'), after place() -> out[0..2]: where a chain or a line ends */
  fistPoint(side, out, M = this.M) { const W = this.rig.world, o = (this.rig.key.get(side === 'L' ? 'handL' : 'handR') ?? 0) * 16, f = fistOf(this.rig, side), x = W[o + 12] + W[o] * f[0] + W[o + 4] * f[1] + W[o + 8] * f[2], y = W[o + 13] + W[o + 1] * f[0] + W[o + 5] * f[1] + W[o + 9] * f[2], z = W[o + 14] + W[o + 2] * f[0] + W[o + 6] * f[1] + W[o + 10] * f[2]; out[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; out[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; out[2] = M[2] * x + M[6] * y + M[10] * z + M[14]; return out; }
  /** BODIES2: the ring of the smith's hook in the world while it hangs from his fist (its point, 26 cm lower, with cm = -21) -> out[0..2] */
  hookPoint(out, cm = 15) { const W = this.offMatrix(); out[0] = W[4] * cm + W[12]; out[1] = W[5] * cm + W[13]; out[2] = W[6] * cm + W[14]; return out; }
  /** what is modelled as it sits on the body at rest (metres): the place joint j has given it now -> this.headM (turn = the clasp swings open about its left end) */
  _worn(M, j, open = 0) {
    const J = this.rig.jm, a = j * 12, t = this._t; t[0] = J[a]; t[1] = J[a + 4]; t[2] = J[a + 8]; t[3] = 0; t[4] = J[a + 1]; t[5] = J[a + 5]; t[6] = J[a + 9]; t[7] = 0; t[8] = J[a + 2]; t[9] = J[a + 6]; t[10] = J[a + 10]; t[11] = 0; t[12] = J[a + 3]; t[13] = J[a + 7]; t[14] = J[a + 11]; t[15] = 1;
    if (open > 0.01) { const c = Math.cos(open * 0.95), s = Math.sin(open * 0.95), hx = 0.131, hz = 0.068, dx = hx - (c * hx + s * hz), dz = hz - (c * hz - s * hx); for (let r = 0; r < 3; r++) { const x = t[r], z = t[8 + r]; t[12 + r] += x * dx + z * dz; t[r] = x * c - z * s; t[8 + r] = x * s + z * c; } }
    return mul4(M, t, this.headM);
  }
  draw(cr, M = this.M) {
    const was = this.opt.heat; let lit = this.faceK; if (this.slit) { if (was > lit) lit = was; if (lit < this.keep) lit = this.keep; this.opt.heat = -1; }   // BODIES2: the smith's slit: no iron of his burns but the light behind it
    if (this.floor !== null) { const t = this.opt.tint, f = this.floor; if (t[0] < f[0]) t[0] = f[0]; if (t[1] < f[1]) t[1] = f[1]; if (t[2] < f[2]) t[2] = f[2]; if (this.faceK < this.keep) this.faceK = this.keep; }
    // PIECE 4: under the helm the head itself is drawn at 0.7 of its size (the hair and the brow stood through the iron)
    const hat = this.head !== null && this.helm && this._jh >= 0, J = this.rig.jm, a = this._jh * 12; if (hat) { const S = this._hj, c = CARRIES[this.asset.id].skull, k = 0.7, y = c[0] * 0.3, z = c[1] * 0.3 - 0.05; for (let i = 0; i < 12; i++) S[i] = J[a + i]; for (let r = a; r < a + 12; r += 4) { J[r + 3] += J[r + 1] * y + J[r + 2] * z; J[r] *= k; J[r + 1] *= k; J[r + 2] *= k; } }
    cr.draw(this.gpu, this.rig.jm, M, this.opt);
    if (this.weapon && this.bare !== true) {
      const W = this.weaponMatrix(M);
      if (W) { const a = this.opt, b = this.wopt; b.tint[0] = a.tint[0]; b.tint[1] = a.tint[1]; b.tint[2] = a.tint[2]; b.lamp = a.lamp; b.flash = a.flash; b.alpha = a.alpha; b.dis = a.dis; b.seed = a.seed; b.heat = a.heat; cr.draw(this.weapon, null, W, b); }
    }
    if (hat) { for (let i = 0; i < 12; i++) J[a + i] = this._hj[i]; cr.draw(this.head, null, this._worn(M, this._jh), this.opt); }
    if (this.claspG !== null && this._jn >= 0) { const a = this.opt, b = this.copt, h = this.clasp > 1 ? 1 : this.clasp, q = h * h; b.tint[0] = a.tint[0] * (1 - q) + 2.6 * q; b.tint[1] = a.tint[1] * (1 - q) + 1.12 * q; b.tint[2] = a.tint[2] * (1 - q) + 0.34 * q; b.solid = q * 0.17; b.rim = a.rim; b.lamp = a.lamp; b.flash = a.flash; b.alpha = a.alpha; b.dis = a.dis; b.seed = a.seed; cr.draw(this.claspG, null, this._worn(M, this._jn, h), b); }
    if (this.off && this.hook) { const W = this.offMatrix(M); if (W) { const a = this.opt, b = this.wopt; b.tint[0] = a.tint[0]; b.tint[1] = a.tint[1]; b.tint[2] = a.tint[2]; b.lamp = a.lamp; b.flash = a.flash; b.alpha = a.alpha; b.dis = a.dis; b.seed = a.seed; cr.draw(this.off, null, W, b); if (this.lidG !== null) cr.draw(this.lidG, null, mul4(M, this._pot.Y, this.lidM), b); } }
    if (this.slit) this.opt.heat = was;
    if (this.glow && lit > 0.02 && this.opt.dis === 0) { const g = this.gopt, k = lit * this.opt.alpha, C = this.slit ? SLIT_TINT : FACE_TINT; g.tint[0] = C[0]; g.tint[1] = C[1]; g.tint[2] = C[2]; g.alpha = k > 1 ? 1 : k; cr.draw(this.glow, this.rig.jm, M, g); }
  }
}

export class Cast {
  /** cr: CharRenderer of the scene */
  constructor(cr) { this.cr = cr; this.assets = new Map(); this.weapons = new Map(); this.lib = null; this.libError = null; this.urls = []; this.glows = new Map(); this.props = new Map(); }
  /** PIECE 2: what the bodies of CARRIES hold and their lit faces belong to the bodies, not to the area's list of weapons: they come with a body and go when the scene has dropped it (looked after at every load) */
  _sweep() {
    for (const [id, g] of [...this.glows]) if (!this.assets.has(id)) { this.cr.remove(g); this.glows.delete(id); }
    for (const [w, p] of [...this.props]) { let used = p.wait > 0; for (const id of this.assets.keys()) if (CARRIES[id]?.R === w || CARRIES[id]?.L === w || CARRIES[id]?.lamp === w || CARRIES[id]?.head === w || CARRIES[id]?.clasp === w || p.body.has(id)) used = true; if (!used) { if (p.gpu) this.cr.remove(p.gpu); this.props.delete(w); } }
  }
  async _prop(w, texCap, body = null) {
    let p = this.props.get(w); if (!p) { this.props.set(w, p = { id: w, body: new Set(), gpu: null, grip: GRIPS[w] ?? GRIPS.blade, wait: 0, job: null }); p.job = loadGLB(CHAR_DIR + w + '.glb').then((m) => { this.urls.push(CHAR_DIR + w + '.glb'); p.gpu = this.cr.add(m, { maxTex: Math.min(512, texCap) }); }, (e) => console.warn('[v2g] a thing in the hand failed to load:', w, String(e?.message ?? e))); }
    if (body !== null) p.body.add(body); p.wait++; await p.job; p.wait--;
  }
  /**
   * models: [{ model, hero?, tex? }] (tex = this body's own cap on its picture: a crowded area takes its old enemies at 512), weapons: [id] ('blade' = built-in box sword). opts: { texCap, libWins(hero) }
   * Throws when a character model cannot be loaded (the scene shows the error; there is no flat fallback).
   */
  async load(models, weapons, opts = {}) {
    const texCap = opts.texCap ?? 1024;
    const libP = this.lib ? Promise.resolve(this.lib) : loadAnimLib(CHAR_DIR + 'clips/index.json', { groups: pieceOf() >= 4 ? OATH_GROUPS : LIB_GROUPS }).then((l) => { this.urls.push(CHAR_DIR + 'clips/index.json', ...l.files); return l; }, (e) => { this.libError = String(e?.message ?? e); console.warn('[v2g] clip library failed to load; falling back to built-in clips:', this.libError); return null; });
    this._sweep(); await Promise.all(models.filter((m) => m.who && BROTHERS[[m.who].flat()[0]]).flatMap((m) => [m.who].flat().flatMap((w) => [BROTHERS[w]?.R, BROTHERS[w]?.L]).filter(Boolean).map((w) => this._prop(w, texCap, m.model))));   // BODIES2: the things of the brothers that come here
    const need = models.filter((m) => !this.assets.has(m.model)); await Promise.all(need.flatMap((m) => [CARRIES[m.model]?.R, CARRIES[m.model]?.L, CARRIES[m.model]?.lamp, CARRIES[m.model]?.head, CARRIES[m.model]?.clasp]).filter(Boolean).map((w) => this._prop(w, texCap)));
    const [lib, loaded] = await Promise.all([libP, Promise.all(need.map((m) => loadGLB(CHAR_DIR + m.model + '.glb')))]);
    this.lib = lib;
    need.forEach((m, i) => {
      const model = loaded[i], rig = new Rig(model); this.urls.push(CHAR_DIR + m.model + '.glb');
      const hand = buildClips(rig, model.anims), clips = {};
      if (m.hero) { for (const k of Object.keys(hand)) clips['hand_' + k] = hand[k]; if (opts.libWins) Object.assign(clips, hand, lib?.clips); else Object.assign(clips, lib?.clips, hand); }
      else if (lib) Object.assign(clips, lib.clips); else Object.assign(clips, hand);
      if (!m.hero) Object.assign(clips, bodyClips(m.model, rig, model, clips));   // PIECE 2: the motions that belong to this body alone
      if (CARRIES[m.model]?.hold || CARRIES[m.model]?.heat !== undefined || (MORE[m.model] === 1 && pieceOf() >= 4)) Object.assign(clips, oathClips(m.model, rig, clips));   // PIECE 4: Bran is played: his are laid on for a hero too
      for (const a of Object.keys(ALIAS)) if (!clips[a] && clips[ALIAS[a]]) clips[a] = clips[ALIAS[a]];
      const CY = CARRIES[m.model], fm = CY?.slit ? slitModel(model, CY.slit) : CY?.face?.length === 5 ? faceModel(model, CY.face) : null;
      const gpu = this.cr.add(model, { maxTex: m.tex ? Math.min(m.tex, texCap) : texCap }), glow = fm ? this.cr.add(fm, { mip: false }) : null; if (glow) this.glows.set(m.model, glow);
      this.assets.set(m.model, { glow, id: m.model, model, clips, gpu, height: rig.maxY - rig.minY, joints: model.stats?.joints ?? 0, tris: gpu.tris });
    });
    const wl = weapons.filter((w) => w && !this.weapons.has(w));
    const wm = await Promise.all(wl.map((w) => (w === 'blade' ? Promise.resolve(boxModel(BLADE)) : loadGLB(CHAR_DIR + w + '.glb').catch((e) => { console.warn('[v2g] weapon model failed to load:', w, String(e?.message ?? e)); return null; }))));
    wl.forEach((w, i) => {
      if (!wm[i]) return;
      if (w !== 'blade') this.urls.push(CHAR_DIR + w + '.glb');
      const gpu = this.cr.add(wm[i], { maxTex: Math.min(512, texCap), mip: w !== 'blade' });
      this.weapons.set(w, { id: w, gpu, grip: GRIPS[w] ?? GRIPS.blade, tris: gpu.tris });
    });
  }
  /** BODIES2: the pot and its lid loaded for this body (they go when the body goes) and at hand: await cast.pot(actor); then actor.pot('side' | 'breast' | '') */
  async pot(a3, texCap = 512) { await Promise.all(['p_ember_pot', 'p_ember_lid'].map((w) => this._prop(w, texCap, a3.asset.id))); a3.potG = this.props.get('p_ember_pot')?.gpu ?? null; a3.potL = this.props.get('p_ember_lid')?.gpu ?? null; return a3; }
  /** what a person of this body has in the left hand in this pose: the lantern's model or null */
  held(modelId, pose) { const C = CARRIES[modelId]; return C === undefined ? null : C.L ? this.props.get(C.L)?.gpu ?? null : C.lamp && pose === 'lantern' ? this.props.get(C.lamp)?.gpu ?? null : null; }
  actor(modelId, weaponId, o) {
    const a = this.assets.get(modelId); if (!a) return null; const C = CARRIES[modelId], R = weaponId ? this.weapons.get(weaponId) : C?.R ? this.props.get(C.R) : null;
    if (C?.head || C?.clasp) o = { ...o, head: this.props.get(C.head)?.gpu ?? null, clasp: this.props.get(C.clasp)?.gpu ?? null };   // PIECE 4
    const A = new Actor3D(a, R?.gpu ? R : null, C?.L ? { ...o, off: this.props.get(C.L)?.gpu ?? null, grip: weaponId ? o?.grip : undefined } : o); if (o?.who) this.arm(A, o.who); return A;
  }
  /** BODIES2: one of the six brothers (char3d/brothers.js) out of an ember_knight's body: his thing and how he holds it. Their things must be loaded: load([{ model: 'ember_knight', who: [...] }]) */
  arm(a3, who) { const B = BROTHERS[who]; if (!a3 || !B) return a3; const R = B.R ? this.props.get(B.R) : null, L = B.L ? this.props.get(B.L) : null; if ((B.R && !R?.gpu) || (B.L && !L?.gpu)) console.warn('[v2g] the thing of', who, 'is not loaded'); a3.who = who; return a3.wield(R?.gpu ? R : null, L?.gpu ? L : null); }
}
