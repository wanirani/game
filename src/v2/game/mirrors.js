// v2g - THE MIRRORS, the plain way (PIECE 2; docs/v2/PIECE2.md 4.2, 10.4, docs/v2/ENGINE_API.md 15.7): W.mirrors [{ id, x, z, y, w, h, shows: 'twin' | 'face' }].
//   'twin'  the same place in the OTHER night. For the convent's corridor a photograph taken in the game itself (tools/v2/mirror_bake.mjs -> assets/v2/env/mirror_twins_<night>.webp, BAKED below): whole floor
//           or pit, shut oak door or bare arch, its lamps, jars and people. Everywhere else (lab2) it is painted from the DATA of that night on a canvas, as in round 2.
//   'face'  the bride: assets/v2/portraits/mirror_faces.webp, four cells (young and looking out · her hand at her cheek · over her shoulder · her true age in lantern light). Each dark glass wears a cell of its
//           own (the fourth: the first, turned round); as the glass takes the lantern's light (lights.js K) her true age comes through.
// One texture is drawn in a frame (the corridor and the bride's room are never in one picture). The seam for the real pictures (DRESS, round 5): picture(id, source) puts any canvas or image into a glass; clear()
// goes back to the plain one. Nothing here is asked by the rules.
import { areaDef } from './area.js';

const CW = 192, CH = 336, PER = 5, TW = 1024, TH = 512, VIEW = 620;   // a cell of the canvas · cells · the canvas · half of the stretch a glass shows (px of the world)
/** the photographs: area -> { file, ids: the glass of each cell from the left } */
const BAKED = { convent_now: { file: 'assets/v2/env/mirror_twins_past.webp', ids: ['m1', 'm2', 'm3', 'm4'] }, convent_past: { file: 'assets/v2/env/mirror_twins_now.webp', ids: ['m1', 'm2', 'm3', 'm4'] } };
const FACES = { file: 'assets/v2/portraits/mirror_faces.webp', dark: [0, 1, 2, 0], old: 3 };
const uvOf = (c, w, h, flip) => { const a = (c * CW + 1.5) / w, b = (c * CW + CW - 1.5) / w; return { u0: flip ? b : a, u1: flip ? a : b, v0: 1.5 / h, v1: (CH - 1.5) / h }; };
const SIL = { u0: 62 / 768, u1: 74 / 768, v0: 88 / 336, v1: 102 / 336 };   // a bare piece of wall in the first photograph: drawn large and in a silver colour it is a glass without a picture (one texture a frame)
const DOOR = /door|gate|grille|leaves/i, BARE = /doorframe/i;
const NIGHT = { now: { wall: ['#1d2636', '#2b3850'], floor: ['#33405a', '#222c40'], clay: ['#3b2d33', '#241c24'], lip: '#6d7fa3', glow: 'rgba(120,160,230,', wood: '#3a3440' }, past: { wall: ['#6a4526', '#b57a3e'], floor: ['#e0ae6a', '#7d5230'], clay: ['#b86a3c', '#5c2f1b'], lip: '#ffdca0', glow: 'rgba(255,190,96,', wood: '#6b4022' } };
const P = new Float64Array(12), Q = new Float64Array(5), mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Mirrors {
  constructor(sc) { this.sc = sc; this.list = []; this.cv = null; this.tex = null; this.paint = null; this.pic = new Map(); this.stat = { n: 0, drawn: 0, ms: 0 }; this.run = 0; this.F = new Float64Array(3); /* MEND3: 0 how much of the fight is on · 1 the clock of the last picture · 2 one step */ this.hot = new Float32Array(16); }
  release() { this.run++; this.list = []; this.tex = null; this.stat.n = this.stat.drawn = 0; }   // (canvas and pictures stay: the next area with glasses uses them again)
  /** a picture file as a texture, loaded once -> { im, tex } (tex null until it is here, or for good if the file is missing) */
  _file(f) {
    let p = this.pic.get(f); const glr = this.sc.glr; if (p && p.of === glr) return p; p = { tex: null, of: glr, im: p?.im ?? null }; this.pic.set(f, p);
    const put = () => { if (this.sc.glr === glr && glr) p.tex = glr.texture(() => p.im, {}); }; if (p.im) { put(); return p; }
    const im = new Image(); im.onload = () => { p.im = im; put(); }; im.onerror = () => { p.bad = true; if (f !== FACES.file) this.clear(); }; im.src = f; return p;
  }
  /** the area stands: hang what its glasses show; paint what has no photograph. Asks for the other night's data (cheap: no meshes) and never holds the load up */
  async build(area) {
    const W = area.W, L = W.mirrors ?? [], glr = this.sc.glr; this.release(); if (!L.length || !glr) return; const me = this.run, lights = this.sc.sim?.lits ?? [], B = BAKED[area.id] ?? null, own = B && !this._file(B.file).bad ? B : null;
    let cell = 0, face = 0; for (const q of L) {
      const o = { id: q.id, x: q.x, y: q.y ?? 16, z: q.z - 1.2, w: q.w ?? 96, h: q.h ?? 168, face: q.shows === 'face', cell: -1, i: lights.findIndex((o) => o.id === q.id), src: null, uv: null, old: null, sil: null, held: false }, k = own ? own.ids.indexOf(q.id) : -1;
      if (o.face) { o.src = this._file(FACES.file); o.uv = uvOf(FACES.dark[face % 4], 768, 336, face % 4 === 3); o.old = uvOf(FACES.old, 768, 336, face % 2 === 1); face++; }
      else if (k >= 0) { o.src = this._file(own.file); o.uv = uvOf(k, 768, 336, false); if (o.i >= 0) o.sil = SIL; }
      else { if (cell >= PER) continue; o.cell = cell++; o.uv = uvOf(o.cell, TW, TH, false); }
      this.list.push(o);
    }
    this.stat.n = this.list.length; if (cell === 0) return; if (!this.cv) this.cv = mk(TW, TH); let def = null;
    if (area.twin) { try { def = await areaDef(area.twin, this.sc.worldFlags); } catch { /* no twin: the plain dark glass */ } }
    if (me !== this.run || !this.sc.glr) return; const t0 = performance.now(), era = area.era === 'past' ? 'now' : 'past';
    for (const o of this.list) { if (o.cell < 0) continue; const x = this._cell(o.cell); this._stretch(x, def, o, era); this._rim(x); x.restore(); }
    this._up(); this.stat.ms = Math.round((performance.now() - t0) * 10) / 10;
  }
  _up() { const glr = this.sc.glr; if (!glr) return; if (!this.paint || this.paint.of !== glr) this.paint = { tex: glr.texture(() => this.cv, {}), of: glr }; else glr.update(this.paint.tex, this.cv, TH); }
  _cell(c) { const x = this.cv.getContext('2d'); x.save(); x.beginPath(); x.rect(c * CW, 0, CW, CH); x.clip(); x.translate(c * CW, 0); x.fillStyle = '#0a0d14'; x.fillRect(0, 0, CW, CH); return x; }
  /** the seam for the real pictures: any canvas or image into the glass `id` -> was there such a glass (it moves to a cell of the canvas; a face keeps her old picture for the light) */
  picture(id, source) {
    const o = this.list.find((q) => q.id === id); if (!o) return false; if (!this.cv) this.cv = mk(TW, TH);
    if (o.cell < 0) { const used = new Set(this.list.map((q) => q.cell)); let c = 0; while (used.has(c)) c++; if (c >= PER) return false; o.cell = c; o.src = null; o.old = null; o.sil = null; o.uv = uvOf(c, TW, TH, false); }
    o.held = true; const x = this._cell(o.cell); x.drawImage(source, 0, 0, CW, CH); this._rim(x); x.restore(); this._up(); return true;
  }
  clear() { return this.build(this.sc.area); }
  // ───────── what is painted ─────────
  /** the stretch x - VIEW .. x + VIEW of the other night, seen as the glass sees it: turned round (left is right is left as in the room, the glass hangs opposite the eye) */
  _stretch(x, def, o, era) {
    const N = NIGHT[era], HZ = 176, px = (wx) => CW / 2 + (wx - o.x) / VIEW * (CW / 2), parts = def?.stage?.parts ?? [], ink = (a, b, y0, y1) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    x.fillStyle = ink(N.wall[0], N.wall[1], 0, HZ); x.fillRect(0, 0, CW, HZ); if (!def) return;
    x.globalAlpha = 0.16; x.fillStyle = '#000'; for (let j = 0; j < 5; j++) x.fillRect(0, 34 + j * 29, CW, 1.5); x.globalAlpha = 1;   // courses of the wall
    // the floor: is there one to stand on at this x, in the strip before the glass? (column by column, the way the eye runs from the far wall to the front)
    const z = o.z - 120, fl = parts.filter((p) => p.t === 'floor' && z >= p.z && z <= p.z + p.d), holds = (wx) => fl.some((p) => p.walk !== false && (p.y ?? 0) > -60 && wx >= p.x && wx <= p.x + p.w), FY = (k) => HZ + (CH - HZ) * k, spread = (sx, k) => CW / 2 + (sx - CW / 2) * (1 + 0.55 * k);
    x.fillStyle = '#020306'; x.fillRect(0, HZ, CW, CH - HZ); const run = []; for (let i = 0, on = false; i <= 64; i++) { const h = i < 64 && holds(o.x - VIEW * 1.02 + (i + 0.5) / 64 * VIEW * 2.04), s = px(o.x - VIEW * 1.02 + i / 64 * VIEW * 2.04); if (h && !on) run.push([s, CW]); if (!h && on) run[run.length - 1][1] = s; on = h; }
    for (const [a, b] of run) {
      x.save(); x.beginPath(); x.moveTo(a, HZ); x.lineTo(b, HZ); const jag = (s, dir) => { for (let k = 1; k <= 8; k++) x.lineTo(spread(s, k / 8) + (s > 2 && s < CW - 2 ? dir * ((k * 7) % 5) * 1.6 : dir * 40), FY(k / 8)); }, back = (s, dir) => { for (let k = 8; k >= 1; k--) x.lineTo(spread(s, k / 8) + (s > 2 && s < CW - 2 ? dir * ((k * 7) % 5) * 1.6 : dir * 40), FY(k / 8)); }; jag(b, 1); back(a, -1); x.closePath(); x.clip();
      const T0 = fl.find((p) => p.walk !== false && o.x >= p.x && o.x <= p.x + p.w) ?? fl.find((p) => p.walk !== false), clay = T0?.kit?.mat === 'quarry', F = clay ? N.clay : N.floor;   // VERIFY2: the corridor's own floor is red clay tile - a yellow chequer in the glass was another house, nobody could tell that it is the same place
      x.fillStyle = ink(F[0], F[1], HZ, CH); x.fillRect(0, HZ, CW, CH - HZ);
      x.fillStyle = clay ? 'rgba(0,0,0,.12)' : 'rgba(0,0,0,.24)'; for (let j = 0; j < 6; j++) { const k0 = (j / 6) ** 1.5, k1 = ((j + 1) / 6) ** 1.5; for (let i = -9; i < 9; i += 1) if ((i + j) & 1) { const s0 = CW / 2 + i * 13, s1 = s0 + 13; x.beginPath(); x.moveTo(spread(s0, k0), FY(k0)); x.lineTo(spread(s1, k0), FY(k0)); x.lineTo(spread(s1, k1), FY(k1)); x.lineTo(spread(s0, k1), FY(k1)); x.fill(); } }
      x.restore(); x.strokeStyle = N.lip; x.lineWidth = 2.6; for (const [s, d] of [[a, -1], [b, 1]]) if (s > 2 && s < CW - 2) { x.beginPath(); x.moveTo(s, HZ); for (let k = 1; k <= 8; k++) x.lineTo(spread(s, k / 8) + d * ((k * 7) % 5) * 1.6, FY(k / 8)); x.stroke(); }
    }
    x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, HZ - 3, CW, 4);
    // doors: closed leaf (oak or iron) or the bare arch
    for (const p of parts) {
      const m = p.mesh ?? p.deco ?? p.kind ?? p.name ?? ''; if (!DOOR.test(m) || BARE.test(m) || !Number.isFinite(p.x) || Math.abs(p.x - o.x) > VIEW * 0.94 || Math.abs((p.z ?? z) - z) > 260) continue; const O = { ...p, ...(p.o ?? null), ...(p.opts ?? null), ...(p.kit ?? null) }, bare = !!O.bare || O.open === 1 || O.phase === 1, s = px(p.x), w = 46, h = 118, y = HZ - h + 22;
      x.fillStyle = N.lip; x.globalAlpha = 0.55; x.beginPath(); x.moveTo(s - w / 2 - 6, HZ + 22); x.lineTo(s - w / 2 - 6, y + 18); x.quadraticCurveTo(s, y - 20, s + w / 2 + 6, y + 18); x.lineTo(s + w / 2 + 6, HZ + 22); x.fill(); x.globalAlpha = 1;
      const arch = () => { x.beginPath(); x.moveTo(s - w / 2, HZ + 22); x.lineTo(s - w / 2, y + 20); x.quadraticCurveTo(s, y - 12, s + w / 2, y + 20); x.lineTo(s + w / 2, HZ + 22); x.closePath(); }; arch();
      if (bare) { const g = x.createRadialGradient(s, HZ - 20, 2, s, HZ - 20, 70); g.addColorStop(0, N.glow + '.95)'); g.addColorStop(1, '#05070c'); x.fillStyle = g; x.fill(); x.fillStyle = '#0a0b10'; x.fillRect(s - w / 2, y + 34, 7, 5); x.fillRect(s - w / 2, HZ - 6, 7, 5); }   // two hinges with nothing on them
      else { x.fillStyle = N.wood; x.fill(); x.save(); x.clip(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 2; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(s - w / 2 + i * w / 4, y - 10); x.lineTo(s - w / 2 + i * w / 4, HZ + 22); x.stroke(); } x.fillStyle = '#17120f'; x.fillRect(s - w / 2, y + 36, w, 6); x.fillRect(s - w / 2, HZ - 8, w, 6); x.restore(); x.strokeStyle = '#d8b070'; x.lineWidth = 2.4; x.beginPath(); x.arc(s + w * 0.28, HZ - 32, 5, 0, 7); x.stroke(); }
    }
    // lamps and candles: that night they burn
    const lamp = (sx, sy, r, a) => { const g = x.createRadialGradient(sx, sy, 1, sx, sy, r); g.addColorStop(0, N.glow + a + ')'); g.addColorStop(1, N.glow + '0)'); x.fillStyle = g; x.globalCompositeOperation = 'lighter'; x.fillRect(sx - r, sy - r, r * 2, r * 2); x.globalCompositeOperation = 'source-over'; };
    if (era === 'past') { for (const [sx, sy] of [[34, 96], [CW - 34, 96]]) { lamp(sx, sy, 58, 0.75); x.fillStyle = '#fff2c4'; x.fillRect(sx - 1.8, sy - 5, 3.6, 9); } } else { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(110,150,220,.13)'; x.beginPath(); x.moveTo(20, 0); x.lineTo(74, 0); x.lineTo(150, CH); x.lineTo(70, CH); x.fill(); x.restore(); }
  }
  /** old silver: the picture sinks away towards the rim */
  _rim(x) { const g = x.createRadialGradient(CW / 2, CH / 2, 60, CW / 2, CH / 2, 196); g.addColorStop(0, 'rgba(6,9,16,0)'); g.addColorStop(1, 'rgba(6,9,16,.72)'); x.fillStyle = g; x.fillRect(0, 0, CW, CH); x.fillStyle = 'rgba(200,220,255,.07)'; x.beginPath(); x.moveTo(20, 0); x.lineTo(64, 0); x.lineTo(CW * 0.2, CH); x.lineTo(-30, CH); x.fill(); }
  // ───────── the frame ─────────
  /** one pane of silver of the brightness l between the heights ya and yb, its upper edge pushed to the right by `lean` */
  _pane(b, uv, xa, xb, ya, yb, lean, z, l, alpha) { P[0] = xa; P[1] = ya; P[3] = xb; P[4] = ya; P[6] = xb + lean; P[7] = yb; P[9] = xa + lean; P[10] = yb; P[2] = P[5] = P[8] = P[11] = z; Q[0] = 0.86 * l; Q[1] = 1.2 * l; Q[2] = 1.76 * l; Q[3] = alpha; b.quadC(P, uv, Q, 1, 0, 3); }
  /** the glasses near the camera, into the scene's batch: all of one texture (this.tex, the scene draws them in one draw) */
  quads(b, tx, tz) {
    const L = this.list, st = this.stat; st.drawn = 0; this.tex = null; if (L.length === 0) return; const K = this.sc.lights.K, glr = this.sc.glr; let n = 0;
    // MEND3: while she fights her own portraits sink to a dim, bluish half-light (the painted faces, three times as large as hers, drew the eye); only the glass she is about to leave brightens
    const F = this.F, now = this.sc.fx ? this.sc.fx.fr[0] : 0, st0 = this.sc.state, war = st0 && st0.boss !== null && st0.boss.mirrors ? 1 : 0; F[2] = Math.max(0, Math.min(0.1, now - F[1])); F[1] = now; F[0] += (war - F[0]) * Math.min(1, F[2] * 2.5); let gl = -1;
    if (war === 1) { const E = this.sc.sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.kind === 'elsebeth' && !e.dead && e.hid && e.gl >= 0 && e.state === 'attack') gl = e.gl; } }
    for (let j = 0; j < L.length; j++) {
      const o = L[j], dx = o.x - tx, dz = o.z - tz; if (dx > 1400 || dx < -1400 || dz < -600 || dz > 2200) continue; const s = o.cell >= 0 ? this.paint : o.src; if (s === null || s.of !== glr || s.tex === null || (this.tex !== null && this.tex !== s.tex)) continue; this.tex = s.tex;
      const k = o.i >= 0 && K !== undefined && o.i < K.length ? K[o.i] : 0, x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y1 = o.y + o.h;
      P[0] = x0; P[1] = o.y; P[2] = o.z - 3; P[3] = x1; P[4] = o.y; P[5] = o.z - 3; P[6] = x1; P[7] = y1; P[8] = o.z - 3; P[9] = x0; P[10] = y1; P[11] = o.z - 3;
      const lum = o.held === true ? 1.05 - 0.43 * k : o.sil !== null ? 1.05 - 0.9 * k : 1.05; Q[0] = Q[1] = Q[2] = lum; if (o.face && !o.held) { const H = this.hot, w = F[0]; H[j] += ((gl >= 0 && gl === o.i ? 1 : 0) - H[j]) * Math.min(1, F[2] * 9); const d = 1 - w * (1 - H[j]); Q[0] = lum * (0.27 + 0.73 * d) + 0.14 * H[j]; Q[1] = lum * (0.35 + 0.65 * d) + 0.17 * H[j]; Q[2] = lum * (0.52 + 0.48 * d) + 0.24 * H[j]; } Q[3] = 1; Q[4] = 0.6; b.quadC(P, o.uv, Q, 1, 0, 3); n++;   // DRESS: a picture that hangs in a glass that has the light is drawn darker: the silver over it adds to it (the white veils of the six burnt out)
      if (o.sil !== null && k > 0.02) {   // DRESS (D5): a dark glass of the corridor that has the light turns to plain silver: that night is gone from it. Not one bright plate (it read as a lit door): wall and floor lie in it in two dim tones, two slanting gleams say that it is glass
        const e = k * k * (3 - 2 * k), yf = o.y + o.h * 0.35, w = o.w; this._pane(b, o.sil, x0, x1, yf, y1, 0, o.z - 3.6, 0.6, e); this._pane(b, o.sil, x0, x1, o.y, yf, 0, o.z - 3.6, 0.38, e);
        this._pane(b, o.sil, x0 + w * 0.1, x0 + w * 0.3, o.y, y1, w * 0.34, o.z - 3.8, 1.02, e * 0.55); this._pane(b, o.sil, x0 + w * 0.38, x0 + w * 0.45, o.y, y1, w * 0.34, o.z - 3.8, 1.02, e * 0.5);
      }
        // (never thinner than whole: the dark glass behind it has blind spots that showed through as holes)
      if (o.old !== null && k > 0.02) { const e = k * k * (3 - 2 * k); P[2] = P[5] = P[8] = P[11] = o.z - 3.6; { const q = 1 - 0.4 * F[0]; Q[0] = 1.3 * q; Q[1] = 1.22 * q; Q[2] = 1.1 * q; } Q[3] = e; b.quadC(P, o.old, Q, 1, 0, 3); }
    }
    st.drawn = n;
  }
}
