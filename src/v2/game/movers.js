// v2g - THE THINGS THAT MOVE, as the scene sees them (PIECE 4; docs/v2/PIECE4.md 10.1, docs/v2/ENGINE_API.md 16). The rules' half is src/v2/play/movers.js: sim.mv = null | { leans, plates, grates, flames, still, heat }.
//   leans       the stone itself is the area's own part of the same name (game/parts.js): it stands where the rules have it (k 0..1), and when the flag turns nothing changes. Here: a mark of light on the side to push,
//               the grinding that rises while he leans, dust, the thud and the small shake when it is home
//   plates      dark, half lit (somebody stands on it), lit (all of them are held)
//   still fire  the painted flame sheet with its clock stopped and a red tone; when it thaws the colour runs to gold, the flames move and it burns down (every part whose mesh is `stillfire`, in the lists or not)
//   fog         a wall of ash violet; her light opens a round room in it in 0.4 s, at the height of a knee a thin rest stays; the rim is amber where the lantern would reach it now
//   white heat  the iron on the anvil: it breathes dull red while its turn runs, goes white for the moment a blow counts, sparks when one lands; after the last it cools
//   grates      the part `grate_<id>` (area.js makes it) hangs where the rules have it; before it falls it shakes in its rails and grit runs down; a small thud when it is down
//   the flames of the corridor, the smith at his chain   game/forgefx.js
// One texture (painted when the first place needs it, behind the loading screen), one draw after the bodies. Nothing is allocated in a frame.
import { E } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';
import { FLIP, paintFlame } from '../fx/flamebook.js';
import { feel } from '../feel/index.js';

const NF = 8, NONE = [];
export const LOOK = {
  open: 0.4, shut: 0.7, room: 260, soft: 92, fogH: 150, step: 50, low: 0.3, past: 0.05,                     // fog: s to open and to close · the radius of the room (the lantern's own r goes first) · width of its rim · height · px between two puffs · what is left at the knee
  fog: [0.31, 0.27, 0.37], dark: [0.11, 0.095, 0.15], rim: [1.05, 0.66, 0.24], fogA: 0.7,
  red: [0.78, 0.3, 0.2], heart: [1.25, 0.95, 0.8], gold: [1.5, 1.25, 1.0], warm: [1, 0.55, 0.18], cold: [0.85, 0.09, 0.04], fps: 13,
  iron: [0.95, 0.2, 0.05], white: [2.1, 1.7, 1.15],
  mark: [1.0, 0.74, 0.34], half: 0.34, full: 0.95,
};
const DUST = E({ sprite: SPR.SMOKE, add: 0, shape: 3, rad: 16, h: [0, 10], speed: [12, 44], drag: 1.6, grav: -4, life: [0.5, 1], size: [16, 30], grow: 2.2, c0: [0.62, 0.57, 0.5, 0.6], c1: [0.36, 0.33, 0.3, 0], fadeIn: 0.12, min: 1 });
const THUD = E({ sprite: SPR.SMOKE, add: 0, shape: 0, spread: 1.25, speed: [60, 170], drag: 2.6, grav: -8, life: [0.6, 1.2], size: [24, 44], grow: 2.4, c0: [0.66, 0.6, 0.53, 0.62], c1: [0.38, 0.35, 0.32, 0], jit: 14, fadeIn: 0.06, min: 1 });
const GRIT = E({ sprite: SPR.EMBER, add: 0, shape: 0, spread: 1, speed: [40, 130], drag: 0.8, grav: 420, life: [0.3, 0.6], size: [2, 4], c0: [0.4, 0.36, 0.3, 1], c1: [0.3, 0.27, 0.23, 0.6], jit: 10, min: 1 });
const TONGUE = E({ sprite: SPR.WISP, aspect: 1.75, shape: 3, rad: 8, h: [20, 50], speed: [50, 90], drag: 0.8, grav: -80, life: [0.4, 0.6], size: [30, 46], grow: 0.8, c0: [1.55, 0.95, 0.5, 0.9], c1: [1.15, 0.3, 0.06, 0], add: 0.88, fadeIn: 0.12, min: 1 });
const SPARK = E({ sprite: SPR.EMBER, shape: 0, spread: 0.5, speed: [80, 200], drag: 0.6, grav: -30, life: [0.5, 1.1], size: [2.6, 4.4], stretch: 2.2, c0: [3.2, 1.65, 0.45, 1], c1: [1.8, 0.3, 0.05, 0], jit: 9, min: 1 });
const P = new Float32Array(12), Q = new Float64Array(5);
const sm = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const snd = (n, alt, at, v, p) => { try { if (feel.has(n)) feel.play(n, at, v, p); else if (alt !== null && feel.has(alt)) feel.play(alt, at, v, p); } catch { /* no audio */ } };
const cell = (x, y, w, h) => ({ u0: (x + 1) / 1024, v0: (y + 1) / 512, u1: (x + w - 1) / 1024, v1: (y + h - 1) / 512 });
const FU = Array.from({ length: NF }, (_, i) => cell(i * FLIP.W, 0, FLIP.W, FLIP.H)), PU = [0, 1, 2, 3].map((i) => cell(i * 256, 256, 256, 256));

/** eight frames of the flame and four puffs of fog */
function sheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), f = g.createImageData(FLIP.W, FLIP.H);
  for (let i = 0; i < NF; i++) { paintFlame(0, i * 2, f.data); g.putImageData(f, i * FLIP.W, 0); }
  const h = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
  const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j); return (h(i, j, s) * (1 - a) + h(i + 1, j, s) * a) * (1 - b) + (h(i, j + 1, s) * (1 - a) + h(i + 1, j + 1, s) * a) * b; };
  const s = document.createElement('canvas'); s.width = s.height = 128; const q = s.getContext('2d'), I = q.createImageData(128, 128), D = I.data; g.imageSmoothingEnabled = true;
  for (let k = 0; k < 4; k++) {
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const u = (x - 63.5) / 63.5, v = (y - 63.5) / 63.5, r = Math.sqrt(u * u + v * v), n = vn(x / 26, y / 34, k) * 0.55 + vn(x / 11, y / 15, k + 9) * 0.3 + vn(x / 5, y / 7, k + 21) * 0.15, a = sm((1 - r) * 1.7) * sm((n - 0.2 + (1 - r) * 0.42) * 1.5), o = (y * 128 + x) * 4, l = 200 + 55 * sm(n * 1.3 - v * 0.25);
      D[o] = D[o + 1] = D[o + 2] = l; D[o + 3] = 255 * a;
    }
    q.putImageData(I, 0, 0); g.drawImage(s, k * 256, 256, 256, 256);
  }
  return c;
}

export class Movers {
  constructor(sc) { this.sc = sc; this.tex = null; this.of = null; this.cv = null; this.fogs = NONE; this.fires = NONE; this.leans = NONE; this.pads = NONE; this.heats = NONE; this.grs = NONE; this.on = false; this.shove = null; this.beat = 0; this.stat = { fogs: 0, fires: 0, leans: 0, pads: 0, quads: 0 }; }
  release() { this.fogs = this.fires = this.leans = this.pads = this.heats = this.grs = NONE; this.on = false; this.shove = null; }
  /** the Sim and the changing parts are there */
  enter() {
    this.release(); const sc = this.sc, S = sc.sim, W = sc.W, mv = S.mv ?? null, F = [], B = [], L = [], A = [];
    for (const p of sc.parts.list) if (p.c.mesh === 'stillfire') {
      p.paint = true; const c = p.c, a = c.rot ?? 0, w = c.w ?? 60, h = c.h ?? 64, n = Math.max(3, Math.min(16, Math.round(w / (h * 0.3)))), R = new Float32Array(n * 5), ca = Math.cos(a), sa = Math.sin(a);
      const wide = n >= 8;   // a long fire is no gas burner: its flames stand at uneven distances, high ones beside low ones, lower towards the ends
      for (let i = 0; i < n; i++) {
        const a1 = (i * 0.618 + 0.21) % 1, a2 = (i * 0.755 + 0.4) % 1, u = (i + 0.5 + (wide ? (a1 - 0.5) * 0.95 : 0)) / n - 0.5, k = wide ? (0.5 + 0.86 * a2) * (1 - 1.5 * u * u) : 0.78 + 0.34 * ((i * 0.618) % 1), o = i * 5;
        R[o] = c.x + ca * u * w * 0.92; R[o + 1] = c.z + sa * u * w * 0.92 + ((i & 1) ? 5 : -5) + (wide ? (a1 - 0.5) * 22 : 0); R[o + 2] = h * k; R[o + 3] = i % NF; R[o + 4] = i * 0.37;
      }
      const q = mv?.still?.find((r) => r.part === p.id) ?? null; if (q !== null) { p.mv = q; p.mine = false; }
      F.push({ p, x: c.x, y: c.y ?? 0, z: c.z, w, h, n, R, sa, t: 0, was: p.t, a: 0 });
    }
    for (const q of mv?.leans ?? NONE) {
      const p = sc.parts.get(q.part ?? q.id); if (p !== null) { p.mv = q; p.mine = false; }
      const ax = q.axis[0] === 'x' ? 1 : 0, s = q.axis[1] === '-' ? -1 : 1;   // the side to push lies against the way it will go
      L.push({ q, ax, s, cx: q.x + q.w / 2, cz: q.z + q.d / 2, px: ax ? (s > 0 ? q.x - 16 : q.x + q.w + 16) : q.x + q.w / 2, pz: ax ? q.z + q.d / 2 : (s > 0 ? q.z - 16 : q.z + q.d + 16), t: 0, home: q.done === true || q.k >= 1, m: 0, at: { x: 0.5, y: 0.5, z: 0.5 } });
    }
    for (const q of mv?.plates ?? NONE) for (let i = 0; i < q.ids.length; i++) {
      const id = q.ids[i], r = (q.pads ?? NONE).find((o) => o.id === id) ?? (W.sunMarks ?? NONE).find((o) => o.id === id); if (!r) continue;
      const y = r.y ?? 0, p = sc.parts.get(id), o = { q, i, x: r.x, y, z: r.z, r: r.r ?? 70, k: 0, mv: { k: 0 } }; o.k = 0; if (p !== null) p.mv = o.mv; A.push(o);
    }
    for (const q of S.lits ?? NONE) if (q.kind === 'fog' && q.area !== null) {
      const a = q.area, w = a.x1 - a.x0, n = Math.max(4, Math.round(w / LOOK.step)), R = new Float32Array(n * 3 * 7); let o = 0;   // three rows: a low one that stays, two high ones
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const u = (i * 0.618 + j * 0.31) % 1; R[o] = a.x0 + (i + 0.5 + (j - 1) * 0.3) * w / n; R[o + 1] = q._gy ?? 0; R[o + 2] = (a.z0 + a.z1) / 2 + (u - 0.5) * 110; R[o + 3] = j === 0 ? 26 + 12 * u : j === 1 ? 50 + 40 * u : 92 + 70 * u; R[o + 4] = j === 0 ? 62 : j === 1 ? 58 + 40 * (u * 7 % 1) : 40 + 46 * (u * 5 % 1); R[o + 5] = j; R[o + 6] = u; o += 7; }
      B.push({ q, a, n: n * 3, R, k: q.lit ? 1 : 0, x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2, r: LOOK.room, m: 0, v: S.hero.z > a.z1 + 6 ? 0 : 1 });
    }
    const H = []; for (const q of mv?.heat ?? NONE) {   // the iron lies on the face of the great anvil, 104 over the floor (env/iron.js greatanvil; its box is only 60 high: the first picture lay on its waist)
      const x = q.x + q.w / 2, z = q.z + q.d / 2, y = q.y ?? 0; let top = y + 62; if (sc.area.id !== 'lab2') top = y + 104; else for (const b of W.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 > y + 20 && b.y1 < y + 130) top = b.y1; H.push({ q, x, y, z, top, k: 0, was: 'cold' });
    }
    const Gr = []; for (const q of mv?.grates ?? NONE) { const p = sc.parts.get('grate_' + q.id) ?? sc.parts.get(q.id); if (p === null) continue; const o = { q, x: q.x, y: q.gy ?? q.y ?? 0, z: q.z, w: (q.w ?? 180) / 2, was: 'up', t: 0, mv: { k: 0 } }; o.mv.k = q.k; p.mv = o.mv; p.mine = false; Gr.push(o); }
    this.grs = Gr; this.heats = H; this.fires = F; this.leans = L; this.pads = A; this.fogs = B; this.on = F.length + L.length + A.length + B.length + H.length + Gr.length > 0;
    const s = this.stat; s.fogs = B.length; s.fires = F.length; s.leans = L.length; s.pads = A.length;
    if (F.length + B.length > 0 && this.of !== sc.glr) { this.cv ??= sheet(); this.tex = sc.glr.texture(() => this.cv, { mip: true }); this.of = sc.glr; }
  }
  // ───────── the rules' events ─────────
  event(name, a) {
    if (!this.on || !a) return; const sc = this.sc, fx = sc.fx;
    if (name === 'lean') { for (const l of this.leans) if (l.q.id === a.id) this._home(l); }
    else if (name === 'heat' || name === 'heatDull') { for (const h of this.heats) if (h.q.id === a.id && fx) { const w = name === 'heat'; fx.particles.emit(w ? SPARK : GRIT, h.x, h.top + 4, h.z, 0, 1, 0.3, w ? 26 : 5, h.y); if (w) { h.k = 1.3; fx.feel.addTrauma(0.2); } } }
    else if (name === 'thaw') { for (const f of this.fires) if (f.p.mv !== undefined && f.p.mv !== null && f.p.mv.id === a.id) { snd('fire.thaw', 'world.torch.light', f, 1, 0.8); sc.mg?.p4?.('thaw', f); } }
    else if (name === 'plates') { for (const p of this.pads) if (p.q.id === a.id) snd('plate.on', 'part.shutter.end', p, 0.8, 0.8); if (fx) fx.feel.addTrauma(0.12); }
  }
  /** his body while he leans: both hands on the stone, the weight in the legs (the library's clip); -> false when he has no such clip */
  push(a, dt) {
    const l = this.shove, q = l.q; if (!a.asset.clips.push) return false; if (a.anim.cur?.name !== 'push') a.anim.play('push', { fade: 0.14 });
    a.dx = l.ax ? l.s : 0; a.dz = l.ax ? 0 : l.s; a.anim.update(dt * (q.state === 'push' ? 0.45 + 0.35 * (q.p ?? 0) : 1.15)); return true;
  }
  _home(l) {
    if (l.home) return; l.home = true; const sc = this.sc, q = l.q, at = this._now(l), fx = sc.fx;
    if (fx) { fx.feel.addTrauma(0.3); const F = fx.particles; for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6 - 0.5; F.emit(THUD, at.x + (l.ax ? q.w * 0.5 * l.s : u * q.w), at.y + 4, at.z + (l.ax ? u * q.d : q.d * 0.5 * l.s), l.ax ? l.s : u * 2, 0.35, l.ax ? u * 2 : l.s, 2, at.y); } F.emit(GRIT, at.x, at.y + 8, at.z, 0, 1, 0, 14, at.y); }
    snd('lean.home', 'move.land_heavy', at, 1, 0.7);
  }
  _now(l) { const q = l.q, o = l.at, k = q.k * q.run * l.s; o.x = l.cx + (l.ax ? k : 0); o.z = l.cz + (l.ax ? 0 : k); o.y = q.y ?? 0; return o; }
  // ───────── once a tick (after the rules) ─────────
  tick(dt, vp, cx, cz) {
    if (!this.on) return; const sc = this.sc, S = sc.sim, fx = sc.fx, F = fx ? fx.particles : null; this.beat += dt; this.shove = null;
    for (let i = 0; i < this.leans.length; i++) {
      const l = this.leans[i], q = l.q, push = q.state === 'push', go = q.state === 'slide'; l.m += (((q.on !== false && !q.done && !l.home && !go) ? 1 : 0) - l.m) * Math.min(1, dt * 6); if (l.m < 0.004) l.m = 0;
      if (!push && !go) { l.t = 0; if (q.state === 'home') this._home(l); continue; }
      { const h = S.hero, b = q.boxes?.[0]; if (h.m > 0.3 && !h.dead && b !== undefined && (push || Math.abs(l.ax ? h.x - (l.s > 0 ? b.x0 : b.x1) : h.z - (l.s > 0 ? b.z0 : b.z1)) < h.r + 16)) this.shove = l; }   // he leans against it, or walks after it with his hands on it
      const t0 = l.t, step = push ? 0.15 : 0.11; l.t += dt; if ((l.t / step | 0) === (t0 / step | 0) && t0 > 0) continue;
      const at = this._now(l), n = l.t; snd('lean.grind', 'part.slide', at, push ? 0.25 + 0.5 * Math.min(1, n / 0.6) : 0.85, push ? 0.7 + 0.5 * Math.min(1, n / 0.6) : 1.15); if (go && fx) fx.feel.addTrauma(0.05);
      if (F !== null) for (let j = 0; j < (go ? 3 : 1); j++) { const u = ((l.t * 7.3 + j * 0.37) % 1) - 0.5; F.emit(DUST, at.x + (l.ax ? -l.s * q.w * 0.5 : u * q.w), at.y + 2, at.z + (l.ax ? u * q.d : -l.s * q.d * 0.5), l.ax ? -l.s : 0, 0.3, l.ax ? 0 : -l.s, 1, at.y); }
    }
    for (let i = 0; i < this.pads.length; i++) { const p = this.pads[i], q = p.q, w = q.done ? LOOK.full : q.lit?.[p.i] ? (q.k > 0 ? LOOK.half + (LOOK.full - LOOK.half) * q.k : LOOK.half) : 0; const was = p.k; p.k += (w - p.k) * Math.min(1, dt * 9); if (Math.abs(w - p.k) < 0.004) p.k = w; p.mv.k = Math.min(1, p.k / LOOK.full); if (was < 0.02 && p.k >= 0.02) snd('plate.half', 'part.shutter', p, 0.5, 1.2); }
    for (let i = 0; i < this.fires.length; i++) {
      const f = this.fires[i], t = f.p.t; f.a += dt; if (t <= 0) { f.t = 0; f.was = t; continue; } if (t >= 1) { f.was = t; continue; }
      const t0 = f.t; f.t += dt; if (F === null || dt <= 0 || t > 0.72 || (f.t / 0.05 | 0) === (t0 / 0.05 | 0)) continue;   // it moves again
      const j = (f.t * 20 | 0) * 0.618 % 1, o = ((j * f.n) | 0) * 5; F.emit(TONGUE, f.R[o], f.y + f.h * 0.3 * (1 - t) - 12, f.R[o + 1], 0, 1, 0, 1, f.y); F.emit(SPARK, f.R[o], f.y + f.h * 0.3, f.R[o + 1], 0.2, 1, 0, 2, f.y);
    }
    for (let i = 0; i < this.grs.length; i++) {
      const g = this.grs[i], q = g.q; g.mv.k = q.state === 'warn' ? Math.max(0, 0.012 + 0.012 * Math.sin(this.beat * 71 + i) * (0.4 + 0.6 * q.wk)) : q.k;
      if (F !== null && q.state === 'warn' && (g.t += dt) > 0.09) { g.t = 0; const u = (this.beat * 7.3 + i * 0.4) % 1 - 0.5; F.emit(GRIT, g.x + u * 2 * g.w, g.y + 200, g.z + 4, 0, -0.2, 0, 1, g.y); }
      if (q.state === 'down' && q.k > 0.97 && g.was !== 'down') { g.was = 'down'; if (F !== null) { for (let j = 0; j < 4; j++) F.emit(DUST, g.x + (j / 3 - 0.5) * 1.6 * g.w, g.y + 2, g.z, 0, 0.3, 1, 1, g.y); const h = S.hero, dx = h.x - g.x, dz = h.z - g.z; if (dx * dx + dz * dz < 90000 && Math.abs(h.y - g.y) < 120) fx.feel.addTrauma(0.1); } } else if (q.state !== 'down') g.was = q.state;
    }
    for (let i = 0; i < this.heats.length; i++) { const h = this.heats[i], q = h.q; let w = 0; if (q.on && !q.done) w = q.state === 'wait' ? 0.12 : 0.24 + 0.05 * Math.sin(this.beat * 3) + 0.76 * q.k; h.k += (w - h.k) * Math.min(1, dt * (q.done ? 1.2 : 9)); if (h.k < 0.004) h.k = 0; }
    const Ls = S.lights, tg = sc.lights.target, tk = sc.lights.tk[0];
    for (let i = 0; i < this.fogs.length; i++) {
      const f = this.fogs[i], a = f.a; let h = null;
      for (let j = 0; j < Ls.length; j++) { const q = Ls[j], dx = q.x < a.x0 ? a.x0 - q.x : q.x > a.x1 ? q.x - a.x1 : 0, dz = q.z < a.z0 ? a.z0 - q.z : q.z > a.z1 ? q.z - a.z1 : 0; if (q.r > 0 && dx * dx + dz * dz < q.r * q.r) h = q; }
      if (h !== null) { f.x = h.x; f.z = h.z; f.r = h.r > 100 ? h.r : LOOK.room; } const w = h !== null || f.q.lit ? 1 : 0; f.k = w > f.k ? Math.min(1, f.k + dt / LOOK.open) : Math.max(w, f.k - dt / LOOK.shut);
      { const w = S.hero.z > a.z1 + 6 ? 0 : 1; f.v += (w - f.v) * Math.min(1, dt * 4); if (f.v < 0.004) f.v = 0; else if (f.v > 0.996) f.v = 1; }   // he is through: the bank lies between him and the camera now, it must not hide him
      f.m += ((tg === f.q ? tk : 0) - f.m) * Math.min(1, dt * 8); if (f.m < 0.004) f.m = 0;
    }
  }
  // ───────── picture ─────────
  _far(x, z, tx, tz) { const dx = x - tx, dz = z - tz; return dx > 1500 || dx < -1500 || dz < -700 || dz > 2600; }
  _flat(x, y, z, rx, rz) { P[0] = x - rx; P[1] = y; P[2] = z - rz; P[3] = x + rx; P[4] = y; P[5] = z - rz; P[6] = x + rx; P[7] = y; P[8] = z + rz; P[9] = x - rx; P[10] = y; P[11] = z + rz; }
  _stand(x, y, z, rx, h) { P[0] = x - rx; P[1] = y; P[2] = z; P[3] = x + rx; P[4] = y; P[5] = z; P[6] = x + rx; P[7] = y + h; P[8] = z; P[9] = x - rx; P[10] = y + h; P[11] = z; }
  _face(x, y, z, rx, ry) { const R = this.sc.camR, U = this.sc.camU; for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? -rx : rx, v = i < 2 ? -ry : ry; P[i * 3] = x + R[0] * u + U[0] * v; P[i * 3 + 1] = y + R[1] * u + U[1] * v; P[i * 3 + 2] = z + R[2] * u + U[2] * v; } }
  _c(c, a, f) { Q[0] = c[0]; Q[1] = c[1]; Q[2] = c[2]; Q[3] = a; Q[4] = f; }
  /** on the floor: the side to push, the plates, the light and the soot of the still fire */
  decals(b, tx, tz) {
    if (!this.on) return; const S = this.sc.spr, g = S.glow, bl = S.blob, t = this.sc.sim.time;
    for (let i = 0; i < this.leans.length; i++) { const l = this.leans[i]; if (l.m <= 0.004 || this._far(l.px, l.pz, tx, tz)) continue; const q = l.q; this._flat(l.px, (q.y ?? 0) + 1, l.pz, l.ax ? 30 : Math.min(90, q.w * 0.55), l.ax ? Math.min(90, q.d * 0.55) : 26); this._c(LOOK.mark, l.m * (q.state === 'push' ? 0.75 : 0.34 + 0.1 * Math.sin(t * 3)), 1); b.quadC(P, g, Q, 0, 0, 5); }
    for (let i = 0; i < this.pads.length; i++) { const p = this.pads[i]; if (p.k <= 0.004 || this._far(p.x, p.z, tx, tz)) continue; this._flat(p.x, p.y + 1.6, p.z, p.r * 1.25, p.r * 1.05); this._c(LOOK.mark, p.k * (0.94 + 0.06 * Math.sin(t * 4 + i)), 1); b.quadC(P, g, Q, 0, 0, 6); }
    for (let i = 0; i < this.heats.length; i++) {
      const h = this.heats[i], k = h.k; if (k <= 0 || this._far(h.x, h.z, tx, tz)) continue; const w = sm((k - 0.3) / 0.7);
      for (let j = 0; j < 3; j++) Q[j] = LOOK.iron[j] + (LOOK.white[j] - LOOK.iron[j]) * w; Q[3] = Math.min(1, k * 1.1); Q[4] = 1;
      this._flat(h.x, h.top + 1.5, h.z, 44, 20); b.quadC(P, g, Q, 0, 0, 6); this._flat(h.x, h.top + 2, h.z, 26, 10); b.quadC(P, g, Q, 0, 0, 6);
      if (w > 0.02) { this._face(h.x, h.top + 8, h.z, 64, 40); Q[3] = 0.7 * w; b.quadC(P, g, Q, 0, 0, 6); this._flat(h.x, h.y + 1.2, h.z + 40, 190, 130); Q[3] = 0.3 * w; b.quadC(P, g, Q, 0, 0, 4); }
    }
    for (let i = 0; i < this.fires.length; i++) {
      const f = this.fires[i], k = f.p.t; if (this._far(f.x, f.z, tx, tz)) continue; const c = sm(k / 0.3), a = (1 - sm((k - 0.7) / 0.3)) * 0.5, rx = f.sa > 0.7 || f.sa < -0.7 ? 60 : f.w * 0.62, rz = f.sa > 0.7 || f.sa < -0.7 ? f.w * 0.62 : 52;
      if (k > 0) { this._flat(f.x, f.y + 0.7, f.z, rx * 0.8, rz * 0.8); this._c(LOOK.dark, 0.9 * sm(k), 1); Q[0] = Q[1] = Q[2] = 0; b.quadC(P, bl, Q, 1, 0, 3); }
      if (a > 0.004) { this._flat(f.x, f.y + 0.9, f.z - 6, rx * 1.5, rz * 1.5); for (let j = 0; j < 3; j++) Q[j] = LOOK.cold[j] + (LOOK.warm[j] - LOOK.cold[j]) * c; Q[3] = a * (k > 0 ? 1 + 0.12 * Math.sin(t * 23) : 1); Q[4] = 1; b.quadC(P, g, Q, 0, 0, 4); }
    }
  }
  /** fires and fog with their own texture, after the bodies -> how many vertices */
  draw(b, tx, tz) {
    if (!this.on || this.tex === null) return 0; const n0 = b.n, t = this.sc.sim.time;
    for (let i = 0; i < this.fires.length; i++) {
      const f = this.fires[i], k = f.p.t; if (k >= 1 || this._far(f.x, f.z, tx, tz) || this.sc._hide !== null && this.sc._hide.includes(f.p.c.chunk)) continue;
      const c = sm(k / 0.28), up = k <= 0 ? 1 : (1 + 0.22 * Math.sin(Math.min(1, k / 0.35) * 3.14159)) * (1 - sm((k - 0.35) / 0.65)), al = 1 - sm((k - 0.8) / 0.2), R = f.R, fr = k > 0 ? f.t * LOOK.fps : 0;
      for (let j = 0; j < 3; j++) Q[j] = LOOK.red[j] + (LOOK.gold[j] - LOOK.red[j]) * c;
      for (let j = 0; j < f.n; j++) { const o = j * 5, h = R[o + 2] * up; if (h < 2) continue; this._stand(R[o], f.y - 2, R[o + 1], R[o + 2] * 0.36 * Math.min(1, 0.25 + up), h); Q[3] = 0.9 * al; Q[4] = 0.6; b.quadC(P, FU[(R[o + 3] + fr | 0) % NF], Q, 1, 0, 2); }
      for (let j = 0; j < 3; j++) Q[j] = LOOK.heart[j] + (LOOK.gold[j] - LOOK.heart[j]) * c;
      for (let j = 0; j < f.n; j += 2) { const o = j * 5, h = R[o + 2] * up * 0.62; if (h < 2) continue; this._stand(R[o] + 7, f.y - 1, R[o + 1] - 8, R[o + 2] * 0.27 * Math.min(1, 0.25 + up), h); Q[3] = 0.5 * al; Q[4] = 0.6; b.quadC(P, FU[(R[o + 3] + 3 + fr | 0) % NF], Q, 0, 0, 4); }   // the heart, light in light
    }
    const dr = this.sc.host ? this.sc.host.dir : null, thin = dr !== null && dr.mode === 'talk' ? 1 - 0.78 * Math.max(0, Math.min(1, dr.k)) : 1;   // while somebody speaks the bank thins out: it stood before Sera's face
    for (let i = 0; i < this.fogs.length; i++) {
      const f = this.fogs[i], a = f.a, R = f.R; if (this._far(Math.max(a.x0, Math.min(a.x1, tx)), (a.z0 + a.z1) / 2, tx, tz)) continue; const r = f.r * (1 - (1 - f.k) * (1 - f.k)), hx = this.sc.sim.hero.x, V = LOOK.fog, D = LOOK.dark, A = LOOK.rim;
      for (let j = 0; j < f.n; j++) {
        const o = j * 7, low = R[o + 5] === 0, u = R[o + 6], x = R[o] + 13 * Math.sin(t * 0.23 + u * 6.28), z = R[o + 2] + 8 * Math.sin(t * 0.31 + u * 11), dx = x - f.x, dz = z - f.z, d = Math.sqrt(dx * dx + dz * dz), sh = f.k > 0 ? sm((d - r) / LOOK.soft + 0.5) : 1, pv = f.v + (1 - f.v) * sm((Math.abs(x - hx) - 90) / 170), al = (low ? LOOK.low + (1 - LOOK.low) * sh : sh) * (low ? 0.2 + 0.8 * pv : LOOK.past + (1 - LOOK.past) * pv) * (0.62 + 0.38 * (u * 13 % 1)); if (al < 0.01) continue;
        const e = f.k > 0 ? Math.max(0, 1 - Math.abs(d - r - 20) / 70) * f.k : 0, m = f.m * Math.max(0, 1 - Math.abs(x - hx) / 260) * (0.75 + 0.25 * Math.sin(t * 5)) * 0.55, w = Math.min(1, e * 0.42 + m), l = R[o + 5] === 0 ? 0.1 : R[o + 5] === 1 ? 0.25 + 0.4 * u : 0.8 + 0.5 * u;   // light on its edge: where the room ends, and where the lantern would open it now
        for (let q = 0; q < 3; q++) { const v = D[q] + (V[q] - D[q]) * l; Q[q] = v + (A[q] - v) * w; }
        Q[3] = LOOK.fogA * al * (low ? 1.1 : 1) * thin; Q[4] = 0.55; const s = R[o + 4] * (1 + 0.05 * Math.sin(t * 0.4 + u * 9)); this._face(x, R[o + 1] + R[o + 3] + 4 * Math.sin(t * 0.5 + u * 7), z, s, low ? s * 0.62 : s); b.quadC(P, PU[j & 3], Q, 1, 0, 2);
      }
    }
    this.stat.quads = (b.n - n0) / 6; return b.n - n0;
  }
}
