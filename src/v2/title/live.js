// The living picture behind the 3D app's title screen (TITLE lane). It is the game's own scene (V2Game) with nobody at the controls:
// the church square of Eshville, Kael with his back to us at the foot of the steps, a low camera that drifts, and - after a while - the
// bell and the crossing the game itself uses (crossing.js): the same square in 1697, and back again.
//   No story, no save, no enemies, no HUD, no game events: enter / update / render / exit are called by the title scene (index.js).
//   The still on disk (assets/v2/portraits/title/*.webp, tools/v2/title_stills.mjs) is this picture at t = 0; the title fades from it into this.
import V2Game from '../game/index.js';
import { loadArea } from '../game/area.js';
import { feel } from '../feel/index.js';
import { input } from '../../core/input.js';

export const AREA = 'eshville_now';
/** where he stands, and the two framings (tall = the unfolded screen, wide = a phone): eye, look-at, and how far the camera wanders */
export const HERO = { x: 3946, z: 1052, face: [0.1, 1] };
export const VIEWS = {
  tall: { eye: [3896, 56, 496], at: [4019, 270, 1496], drift: [16, 8, 22], lift: 0.33, turn: 0.12, scale: 0.86 },
  wide: { eye: [3896, 56, 496], at: [3990, 246, 1496], drift: [16, 7, 22], lift: 0.256, turn: 0.262, scale: 0.72 },
};   // lift, turn, scale: the painted sky stands a little higher and turned here - the red moon rises beside the tower, not behind it
/** slow haze on the ground of the square (anchors.js 'mist'), in both nights */
const HAZE = [[3780, 0, 1030, 1.1], [4080, 0, 1010, 1.2], [3700, 84, 1330, 1], [4120, 84, 1320, 1.1], [3930, 0, 860, 1]];
const FIRST = 12, STAY = 22;                                     // seconds of tonight before the first bell, seconds in either night after that
const BELL = [4200, 84, 1450];
/** who is in the square that night (tonight he is alone) */
const CROWD = [
  { id: 't_a', model: 'villager_f', x: 4092, z: 1262, face: [-1, 0.2], pose: 'talk', tint: [1.05, 0.95, 0.85] }, { id: 't_b', model: 'villager_m', x: 4032, z: 1276, face: [1, -0.1], pose: 'idle', tint: [1.05, 0.95, 0.85] },
  { id: 't_c', model: 'lotte', x: 4120, z: 1420, face: [0.4, -1], pose: 'idle' }, { id: 't_d', model: 'villager_f', x: 3790, z: 1200, face: [0.6, 1], pose: 'idle', tint: [0.95, 0.95, 1.05] },
  { id: 't_e', model: 'villager_m', x: 3736, z: 1236, face: [1, -0.4], pose: 'talk', tint: [1, 0.92, 0.85] },
];
const no = () => {};
/** what the scene calls of a HUD, doing nothing */
const NO_HUD = { modal: null, hidePad: true, update: no, draw: no, resize: no, release: no, toast: no, banner: no };
const SOUNDS = { 'bell.toll': 0.34, 'cross.arrive.past': 0.26, 'cross.arrive.now': 0.26 };   // the only sounds of the title, and how loud: the bell, from far away

export default class TitleLive extends V2Game {
  /** The shell puts its canvas at an absolute place inside the safe area; the game's own _attach turns that into 'relative', and the cutout's
   *  offset would count twice (measured: 47 -> 94 px, the right edge under the cutout). Here the canvas keeps its place. */
  _attach() { super._attach(); const cv = this.game.canvas; if (this._cvStyle && this._cvStyle[0]) cv.style.position = this._cvStyle[0]; }
  constructor(game, owner) { super(game); this.owner = owner; this.want = false; this.clock = 0; this.nextBell = FIRST; this.view = 'tall'; this.still = false; this._gl0 = null; }
  enter() {
    this._begun = false; this.clock = 0; this.nextBell = FIRST; this._look = { x: 0, z: 0 };
    feel.play = (name, pos, vol, pitch) => (SOUNDS[name] ? Object.getPrototypeOf(feel).play.call(feel, name, null, SOUNDS[name], pitch ?? 1) : undefined);
    feel.loopStart = () => 0; this._vib = feel.vibrate; feel.vibrate = false; input.rumble = no;
    super.enter({});
    this.hud = NO_HUD; this.hudKind = 'none'; this.showPad = false; this.hidePad = true;
    this.cx._findBell = function () { this.bell[0] = BELL[0]; this.bell[1] = BELL[1]; this.bell[2] = BELL[2]; this.bellH = 120; };
    const cx = this.cx, build = cx._build.bind(cx); cx._build = async (to, x, z) => { const r = await build(to, x, z); if (r.pre) this._strip(r.pre); return r; };
    const P = this.people, tick = P.tick; P.tick = (...a) => { tick.apply(P, a); P.target = this._glance(); };
    this._show(false);
  }
  exit() { delete feel.play; delete feel.loopStart; delete input.rumble; feel.vibrate = this._vib ?? true; super.exit(); }
  /** nobody to fight, nothing that fires; tonight he is alone, that night there are people */
  _strip(a) {
    a.W.spawns = []; a.exits = []; a.triggers = []; a.interact = a.interact.filter((q) => q.kind === 'bell'); a.actors = a.era === 'past' ? CROWD.map((q) => ({ ...q })) : [];
    if (Array.isArray(a.anchors)) for (let i = 0; i < HAZE.length; i++) { const h = HAZE[i]; a.anchors.push({ id: 't_mist' + i, kind: 'mist', x: h[0], y: h[1], z: h[2], size: h[3] }); }
    for (let i = a.W.boxes.length - 1; i >= 0; i--) if (a.W.boxes[i].actor) a.W.boxes.splice(i, 1);
    return a;
  }
  async _boot() {
    const area = this._strip(await loadArea(AREA, null)); if (!this.glr) return;
    const cx = this.cx; if (cx.usable) { cx.slicing = true; cx._t0 = performance.now(); }   // the load lets frames through between its steps: the rows answer while it runs
    try { await this._load(AREA, null, { ...HERO }, area); } finally { cx.slicing = false; }
    if (this.fx) { this.fx.feel.shakeScale = 0; this.fx.feel.flashScale = 0.5; }
  }
  // what the game does with a player, a HUD or a story: nothing here
  _loadUi() { return Promise.resolve(); }
  _hudFail() { this.hud = NO_HUD; }
  _pause() {} _leave() {} _api() {} _toast() {} _padOff() {} emit() {}
  _show(v) { super._show(!!v && this.want && this.game.top === this.owner); }
  update(dt) {
    if (this.ready || this._begun) { if (!this._begun) { this._begun = true; this.clock = 0; this.nextBell = FIRST; } this.clock += dt; }   // (the picture starts where the still stands, however long the load took)
    this.locked = true; input.consume?.('menu');
    if (this.ready && !this.still && !this.cx.on && this.clock >= this.nextBell && this.cx.usable && this.want) { this.nextBell = this.clock + STAY + 4; this.cross(null); }
    super.update(dt);
  }
  /** now and then he looks aside: at the bell, over the graves (motion.js turns head and shoulders to what the scene names) */
  _glance() {
    const t = this.clock % 17, L = this._look;
    if (t > 6 && t < 8.6) { L.x = 4300; L.z = 1250; return L; }
    if (t > 13.2 && t < 14.8) { L.x = 3560; L.z = 1200; return L; }
    return null;
  }
  render(ctx) { this._show(true); super.render(ctx); }
  _camera() {
    const c = this.cam, V = VIEWS[this.view], t = this.clock, d = V.drift, k = this.still ? 0 : 1, h = this.sim.hero;
    const ax = Math.sin(t * 0.105) * d[0] * k, ay = (1 - Math.cos(t * 0.083)) * 0.5 * d[1] * k, az = (1 - Math.cos(t * 0.061)) * 0.5 * d[2] * k;
    c.px = V.eye[0] + ax; c.py = V.eye[1] + ay; c.pz = V.eye[2] + az;
    const fx = V.at[0] + ax * 0.45 - c.px, fy = V.at[1] - c.py, fz = V.at[2] - c.pz, l = Math.sqrt(fx * fx + fy * fy + fz * fz);
    c.fx = fx / l; c.fy = fy / l; c.fz = fz / l; c.dist = 700; c.tx = h.x; c.ty = h.y; c.tz = h.z;
    if (c.snap) { const q = this.camP; q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz; c.snap = false; }
  }
  _sky(b) {
    const S = this.W.sky, V = VIEWS[this.view], e = this.eye, R = 9000, hw = R * Math.tan(S.span / 2) * V.scale, yb = e[1] + R * Math.tan(S.bottom + V.lift), hh = hw * 2 * (940 * S.crop) / 2520 * (512 / 416), P = this.P12, o = R * Math.tan(V.turn), z = e[2] + R;
    for (let i = -1; i <= 1; i++) {
      const x0 = e[0] + (i * 2 - 1) * hw + o, x1 = x0 + 2 * hw;
      for (let j = 0; j < 2; j++) {   // the picture, and under its raised foot the last row (the fog) down to the ground
        const y0 = j ? yb - 3000 : yb, y1 = j ? yb : yb + hh;
        P[0] = x0; P[1] = y0; P[2] = z; P[3] = x1; P[4] = y0; P[5] = z; P[6] = x1; P[7] = y1; P[8] = z; P[9] = x0; P[10] = y1; P[11] = z;
        b.quad(P, i ? 1 : 0, j ? 0.997 : 0.002, i ? 0 : 1, 0.998, 1, 1, 1, 1, 1, 0, 0, 0);
      }
    }
  }
}
