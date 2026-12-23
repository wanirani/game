// v2g - THE MIRRORS, the plain way (PIECE 2; docs/v2/PIECE2.md 4.2, 10.4, docs/v2/ENGINE_API.md 15.7): W.mirrors [{ id, x, z, y, w, h, shows: 'twin' | 'face' }].
//   'twin'  a still picture of the same stretch in the other night, painted once from the DATA of that night: its floor or its pit, its door or none, its lamps, its colours. The corridor's riddle must be
//           readable from this alone: whole floor = a bright checkered way to the front edge; pit = a black hole with broken lips; door = a closed oak leaf with an iron ring; none = an open arch, a light behind it.
//   'face'  a young woman's pale face, dim; it pales away as the glass takes the lantern's light (lights.js). With a bust of her in assets/v2/portraits (FACE) that is what is painted.
// One canvas for all the glasses of an area (1,024 x 512, only when it has any), one draw. The seam for the real pictures (DRESS, round 5): picture(id, source) puts any canvas or image into a glass; clear(id)
// goes back to the plain one. Nothing here is asked by the rules.
import { areaDef } from './area.js';

const CW = 192, CH = 336, PER = 5, TW = 1024, TH = 512, VIEW = 620, FACE = 'elsebeth';   // a cell of the canvas · cells · the canvas · half of the stretch a glass shows (px of the world) · the bust's file name
const DOOR = /door|gate|grille|leaves/i, BARE = /doorframe/i;
const NIGHT = { now: { wall: ['#1d2636', '#2b3850'], floor: ['#33405a', '#222c40'], clay: ['#3b2d33', '#241c24'], lip: '#6d7fa3', glow: 'rgba(120,160,230,', wood: '#3a3440' }, past: { wall: ['#6a4526', '#b57a3e'], floor: ['#e0ae6a', '#7d5230'], clay: ['#b86a3c', '#5c2f1b'], lip: '#ffdca0', glow: 'rgba(255,190,96,', wood: '#6b4022' } };
const P = new Float64Array(12), Q = new Float64Array(5), mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Mirrors {
  constructor(sc) { this.sc = sc; this.list = []; this.cv = null; this.tex = null; this.dirty = false; this.stat = { n: 0, drawn: 0, ms: 0 }; this.run = 0; }
  release() { this.run++; this.list = []; this.stat.n = this.stat.drawn = 0; }   // (the canvas and its texture stay: the next area with glasses paints over them)
  /** the area stands: paint what its glasses show. Asks for the other night's data (cheap: no meshes) and never holds the load up */
  async build(area) {
    const W = area.W, L = W.mirrors ?? [], glr = this.sc.glr; this.release(); if (!L.length || !glr) return; const me = this.run;
    if (!this.cv) this.cv = mk(TW, TH); const lights = this.sc.sim?.lits ?? [];
    let cell = 0, face = -1; for (const q of L) { let c; if (q.shows === 'face') c = face < 0 ? (face = cell++) : face; else c = cell++; if (c >= PER) break; this.list.push({ id: q.id, x: q.x, y: q.y ?? 16, z: q.z - 1.2, w: q.w ?? 96, h: q.h ?? 168, face: q.shows === 'face', cell: c, i: lights.findIndex((o) => o.id === q.id), uv: { u0: (c * CW + 1) / TW, u1: (c * CW + CW - 1) / TW, v0: 1 / TH, v1: (CH - 1) / TH } }); }
    this.stat.n = this.list.length; let def = null;
    if (area.twin && this.list.some((o) => !o.face)) { try { def = await areaDef(area.twin, this.sc.worldFlags); } catch { /* no twin: the plain dark glass */ } }
    if (me !== this.run || !this.sc.glr) return; const t0 = performance.now(), era = area.era === 'past' ? 'now' : 'past', done = new Set();
    for (const o of this.list) { if (done.has(o.cell)) continue; done.add(o.cell); const x = this._cell(o.cell); if (o.face) this._pale(x); else this._stretch(x, def, o, era); this._rim(x); x.restore(); }
    this._up(); this.stat.ms = Math.round((performance.now() - t0) * 10) / 10; if (face >= 0) this._bust(face, me);
  }
  _up() { const glr = this.sc.glr; if (!glr) return; if (!this.tex || this.texOf !== glr) { this.tex = glr.texture(() => this.cv, {}); this.texOf = glr; } else glr.update(this.tex, this.cv, TH); }
  _cell(c) { const x = this.cv.getContext('2d'); x.save(); x.beginPath(); x.rect(c * CW, 0, CW, CH); x.clip(); x.translate(c * CW, 0); x.fillStyle = '#0a0d14'; x.fillRect(0, 0, CW, CH); return x; }
  /** the seam for the real pictures: any canvas or image into the glass `id` -> was there such a glass */
  picture(id, source) { const o = this.list.find((q) => q.id === id); if (!o || !this.cv) return false; const x = this._cell(o.cell); x.drawImage(source, 0, 0, CW, CH); this._rim(x); x.restore(); this._up(); return true; }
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
  /** a face without a bust: a pale oval, hair, two shut eyes; nobody one could name */
  _pale(x) {
    let g = x.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, '#121a28'); g.addColorStop(1, '#26334a'); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    const e = (a, b, c, d, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, c, d, 0, 0, 7); x.fill(); }; x.filter = 'blur(9px)'; e(96, 150, 50, 74, '#2c2329'); e(96, 262, 82, 92, '#3a2029'); e(96, 205, 15, 38, '#5f606f'); e(96, 146, 31, 44, '#868593'); x.filter = 'blur(5px)'; e(96, 106, 38, 20, '#2a2127');
    x.filter = 'blur(1.6px)'; x.strokeStyle = 'rgba(40,32,46,.75)'; x.lineWidth = 2.6; for (const s of [-1, 1]) { x.beginPath(); x.arc(96 + s * 13, 141, 7, 0.4, 2.7); x.stroke(); } e(96, 169, 7, 2.6, '#5e3a47'); x.filter = 'none';
  }
  _bust(cell, me) {
    const im = new Image(); im.onload = () => { if (me !== this.run || !this.cv) return; const x = this._cell(cell); let g = x.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, '#0d131f'); g.addColorStop(1, '#1f2b40'); x.fillStyle = g; x.fillRect(0, 0, CW, CH); const s = Math.max(CW / im.width, CH * 0.74 / im.height), w = im.width * s, h = im.height * s; x.filter = 'saturate(.5) brightness(.8)'; x.drawImage(im, (CW - w) / 2, CH - h, w, h); x.filter = 'none'; x.fillStyle = 'rgba(70,100,160,.22)'; x.fillRect(0, 0, CW, CH); this._rim(x); x.restore(); this._up(); };
    im.onerror = () => {}; if (this.sc.portraits?.has?.(FACE) ?? HAVE.has(FACE)) im.src = `assets/v2/portraits/${FACE}.webp`;
  }
  /** old silver: the picture sinks away towards the rim */
  _rim(x) { const g = x.createRadialGradient(CW / 2, CH / 2, 60, CW / 2, CH / 2, 196); g.addColorStop(0, 'rgba(6,9,16,0)'); g.addColorStop(1, 'rgba(6,9,16,.72)'); x.fillStyle = g; x.fillRect(0, 0, CW, CH); x.fillStyle = 'rgba(200,220,255,.07)'; x.beginPath(); x.moveTo(20, 0); x.lineTo(64, 0); x.lineTo(CW * 0.2, CH); x.lineTo(-30, CH); x.fill(); }
  // ───────── the frame ─────────
  /** the glasses near the camera, into the scene's batch: drawn with `tex` in one draw. -> did it write any */
  quads(b, tx, tz) {
    const L = this.list; let n = 0; if (L.length === 0 || this.tex === null || this.texOf !== this.sc.glr) { this.stat.drawn = 0; return; } const K = this.sc.lights.K;
    for (let j = 0; j < L.length; j++) {
      const o = L[j], dx = o.x - tx, dz = o.z - tz; if (dx > 1400 || dx < -1400 || dz < -600 || dz > 2200) continue; const k = o.i >= 0 && K !== undefined && o.i < K.length ? K[o.i] : 0, x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y1 = o.y + o.h;
      P[0] = x0; P[1] = o.y; P[2] = o.z - 3; P[3] = x1; P[4] = o.y; P[5] = o.z - 3; P[6] = x1; P[7] = y1; P[8] = o.z - 3; P[9] = x0; P[10] = y1; P[11] = o.z - 3;
      Q[0] = Q[1] = Q[2] = 1.05; Q[3] = o.face ? 0.94 * (1 - 0.85 * k) : 0.96; Q[4] = 0.6; b.quadC(P, o.uv, Q, 1, 0, 3); n++;
    }
    this.stat.drawn = n;
  }
}
/** busts that exist (a missing file would be an error line in the page's console) */
const HAVE = new Set([]);
