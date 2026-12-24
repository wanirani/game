// v2g - THE CHANGING PARTS (PIECE 2; docs/v2/PIECE2.md 10.1 b, docs/v2/ENGINE_API.md 15): a gate that swings, a shutter that closes, a case that slides, a hedge that draws back.
//   where from  area.changing (AREA_FORMAT 17 b), one row per part: { id, mesh, x, y, z, rot, w, h, d, flag, move, secs, sound, solid: { from, to }, look, keys?, slide? }
//   how         PROPS[mesh] is asked for the part at a few phases (0 = `from` ... 1 = `to`) with the area's own baked light - the same function, the same light as the static mesh.
//               Between two of them the vertices are carried over (positions and colours, 28 bytes each) into ONE buffer per texture that all parts of the area share.
//   when        every tick: does its flag stand (sc.worldFlags), or has the lantern lit the hedge of the same id (sim.lits)? Then it runs to the other end in `secs`; back again when the flag falls.
//               After a load, a rebuild or a crossing it stands in its end state at once, without a sound.
//   the box     the boxes of W.boxes with part === id (or part.part === id: the stage's own blocker) are switched: a way opens when the part is 0.6 of the way there, it shuts at once -
//               but never on the hero's body. The box of a hedge or fog that sim.lits holds is the rules' (play/lightables.js) and is left alone.
// One draw per texture (two or three as a rule, MAX_TEX at most). Nothing is allocated while a part moves; at rest nothing is written.
import { Geo } from '../env/geo.js';
import { PROPS } from '../env/props.js';
import { WEAR } from '../env/wear.js';
import { flagOn, partMesh } from '../world/live.js';
import { feel } from '../feel/index.js';

const VB = 28, MAX_TEX = 6;
/** the phases a movement is built at. In between it is a straight line per vertex, so a swing wants many, a slide two; a hedge changes its canes at 0.5 and 0.8 (props7.js thornhedge) */
const KEYS = { swing: [0, 0.12, 0.25, 0.37, 0.5, 0.63, 0.75, 0.88, 1], slide: [0, 1], none: [0, 1], shrink: [0, 0.5, 0.501, 0.8, 0.801, 1], ring: [0, 1] };
/** a bell that rings (move 'ring'): its two phases are itself with its rope and itself while somebody holds the rope; it is turned about its beam by a rule, not carried between poses. BEAT = one swing there and back (s) */
export const BEAT = 1.5; const TILT = 0.17;
/** what a part sounds like: row.sound -> [event of the feel module, volume, pitch] at the start and, for wood, at the end of the way. A name the module does not know is silent */
export const PART_SOUND = {
  door: [['part.door', 1, 1], ['part.door.end', 1, 1]], shutter: [['part.shutter', 1, 1], ['part.shutter.end', 1, 1]], thorn: [['part.thorn', 1, 1], null], slide: [['part.slide', 1, 1], ['part.door.end', 0.8, 0.8]],
  glass: [['part.glass', 1, 1], null], rope: [['part.rope', 1, 1], null],
};
/** until the sound lane writes events of these names: the nearest ones the game has */
const SOUND_ALT = { 'part.door': ['break.barrel', 0.3, 0.55], 'part.door.end': ['break.crate', 0.35, 0.5], 'part.shutter': ['break.crate', 0.3, 0.8], 'part.shutter.end': ['break.barrel', 0.4, 0.7], 'part.thorn': ['break.crate', 0.26, 1.35], 'part.slide': ['break.barrel', 0.3, 0.45] };
const ease = (k) => k * k * (3 - 2 * k);
const isBox = (b, id) => b.part === id || (b.part !== null && typeof b.part === 'object' && b.part.part === id);

/** the part's meshes at one phase: Map(texture -> { f, u, n }) and its shadows on the floor */
function build(W, stage, c, phase) {
  const G = new Geo(W, { cull: true }); G.fx = { glows: [], pools: [], shadows: [] }; G.flames = false; G.round = !!stage.wear; G.chunk = 'main'; G.lift = true;
  const P = partMesh(c, phase), fn = PROPS[c.mesh]; if (!fn) throw new Error('no such mesh: ' + c.mesh);
  const a0 = WEAR.age, f0 = WEAR.foot; WEAR.age = stage.wear ?? null; WEAR.foot = stage.skirtFoot ?? 0;   // (as compileEnv sets them round its own build)
  try { fn(G, P.x, P.y, P.z, P); } finally { WEAR.age = a0; WEAR.foot = f0; }
  const T = new Map(), S = c.slide;
  for (const m of G.done().meshes) { const f = new Float32Array(m.data), u = new Uint8Array(m.data); if (S) for (let i = 0; i < m.count; i++) { f[i * 7] += S[0] * phase; f[i * 7 + 1] += (S[1] ?? 0) * phase; f[i * 7 + 2] += (S[2] ?? 0) * phase; } T.set(m.tex, { f, u, n: m.count }); }
  return { T, sh: G.fx.shadows, tris: G.tris };
}

/** made before the area's textures are asked for: everything the parts of an area need -> { rows, tex: [names], ms }. W = the compiled world, stage = its stage */
export function planParts(area, flags) {
  const t0 = performance.now(), W = area.W, rows = [];
  for (const c of W.changing ?? []) {
    try {
      const bell = c.move === 'ring', done = !bell && (flagOn(c.flag, flags) || (W.lightables ?? []).some((q) => q.id === c.id && q.lit)), ph = c.keys ?? KEYS[c.move] ?? KEYS.none;
      const p = { id: c.id, c, ph, K: new Array(ph.length).fill(null), done, t: done ? 1 : 0, at: 0.5, secs: Math.max(0.05, c.secs ?? 1), boxes: [], sh0: [], sh1: [], R: new Map(), mine: true, dirty: true, snd: false, held: false, cut: false };
      p.at = -1; if (c.move === 'none') p.secs = 0.0001;
      if (done) p.K[ph.length - 1] = build(W, area.stage, c, 1); else for (let i = 0; i < ph.length; i++) p.K[i] = build(W, area.stage, c, ph[i]);   // (one that stands at its end is built whole only if its flag ever falls)
      rows.push(p);
    } catch (e) { console.warn('[v2g] changing part "' + c.id + '" is not drawn:', String(e?.message ?? e)); }
  }
  const tex = []; for (const p of rows) for (const k of p.K) if (k) for (const n of k.T.keys()) if (!tex.includes(n)) tex.push(n);
  if (tex.length > MAX_TEX) console.warn('[v2g] the changing parts of ' + area.id + ' use ' + tex.length + ' textures (at most ' + MAX_TEX + ' draws are meant)');
  return { rows, tex, ms: performance.now() - t0 };
}

export class Parts {
  constructor(sc) { this.sc = sc; this.list = []; this.bufs = []; this.stat = { n: 0, draws: 0, tris: 0, moving: 0, ms: 0 }; }
  /** the part of this id: { id, t (0 = from ... 1 = to), done, c (its row) } | null */
  get(id) { const L = this.list; for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  /** the plan's meshes become buffers (the world's textures are loaded, the Sim is made) */
  enter(plan) {
    this.release(); if (!plan || !plan.rows.length) return;
    const sc = this.sc, W = sc.W, glr = sc.glr, SH = W.env.fx.shadows; this.list = plan.rows; this.stat.n = plan.rows.length; this.stat.ms = +plan.ms.toFixed(1);
    this.list.sort((a, b) => a.c.z - b.c.z);   // near ones first: one stretch of the buffer from the first that is seen to the last
    for (const p of this.list) {
      for (const b of W.boxes) if (isBox(b, p.id)) p.boxes.push(b);
      p.mine = !(p.mv ?? null) && !(sc.sim?.lits ?? []).some((q) => q.id === p.id && q.boxes);   // (the rules open the box of what the lantern lights)
      const a = p.K[0], z = p.K[p.K.length - 1]; if (a) for (const s of a.sh) { const o = { ...s }; SH.push(o); p.sh0.push(o, s.a); } for (const s of z.sh) { const o = { ...s }; SH.push(o); p.sh1.push(o, s.a); }
      p.x0 = p.c.x - (p.c.w ?? 100) / 2 - 60; p.x1 = p.c.x + (p.c.w ?? 100) / 2 + 60; p.y0 = p.c.y ?? 0;
    }
    for (const n of plan.tex) {
      let v = 0; const B = { tex: n, mesh: null, f: null, u: null, R: [] };
      for (const p of this.list) { let m = 0; for (const k of p.K) { const q = k?.T.get(n); if (q && q.n > m) m = q.n; } if (!m) continue; const r = { p, v0: v, max: m, n: 0 }; B.R.push(r); p.R.set(n, r); v += m; }
      const ab = new ArrayBuffer(v * VB); B.f = new Float32Array(ab); B.u = new Uint8Array(ab); B.data = ab; B.count = v; this.bufs.push(B);
    }
    for (const p of this.list) this._pose(p, false);
    for (const B of this.bufs) { B.mesh = glr.mesh(B.data, B.count); B.mesh.moves = true; }
    this._boxes(true);
  }
  release() {
    const glr = this.sc.glr;
    for (const B of this.bufs) { const m = B.mesh; if (!m || !glr) continue; if (m.buf) { try { glr.gl.deleteBuffer(m.buf); } catch { /* lost context */ } glr.stats.bufBytes -= m.data.byteLength; } const i = glr.meshList.indexOf(m); if (i >= 0) glr.meshList.splice(i, 1); }
    this.bufs = []; this.list = []; const s = this.stat; s.n = s.draws = s.tris = s.moving = 0;
  }
  /** its vertices at p.t into the shared buffers (up = to the GPU at once) */
  _pose(p, up) {
    if (p.c.move === 'ring') { this._turn(p, up); return; }
    const PH = p.ph, K = p.K, n = PH.length; let i = 0; while (i < n - 2 && PH[i + 1] < p.t) i++;
    if (p.t >= 1) i = Math.max(0, n - 2);
    let A = K[i], Z = K[i + 1] ?? null, k = n > 1 ? (p.t - PH[i]) / (PH[i + 1] - PH[i]) : 0; k = k < 0 ? 0 : k > 1 ? 1 : k;
    if (!A) { A = Z; k = 1; } if (!Z) { Z = A; k = 0; }
    const B = this.bufs, glr = this.sc.glr;
    for (let j = 0; j < B.length; j++) {
      const b = B[j], r = p.R.get(b.tex); if (r === undefined) continue;
      const a = A.T.get(b.tex) ?? null, z = Z.T.get(b.tex) ?? null; let N = 0;
      if (a !== null && z !== null && a.n === z.n && k > 0 && k < 1) { N = a.n; this._mix(b, r.v0, a, z, N, k); } else { const q = k < 0.5 ? a : z; if (q !== null) { N = q.n; b.u.set(q.u, r.v0 * VB); } }
      const f = b.f; for (let v = r.v0 + N, e = r.v0 + r.max; v < e; v++) { const o = v * 7; f[o] = 0; f[o + 1] = -9999; f[o + 2] = 0; }
      r.n = N;
      if (up && b.mesh !== null && b.mesh.buf && !glr.lost) { const gl = glr.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b.mesh.buf); gl.bufferSubData(gl.ARRAY_BUFFER, r.v0 * VB, b.u.subarray(r.v0 * VB, (r.v0 + r.max) * VB)); }
    }
    const e = ease(p.t); for (let q = 0; q < p.sh0.length; q += 2) p.sh0[q].a = p.sh0[q + 1] * (1 - e); for (let q = 0; q < p.sh1.length; q += 2) p.sh1[q].a = p.sh1[q + 1] * e;
  }
  /** somebody pulls: it swings and comes to rest by itself. cut = the picture begins in the middle of the stroke (else it starts from where it hangs) */
  strike(id, cut = false) { const p = this.get(id); if (p === null || p.c.move !== 'ring') return; p.t = 1e-5; p.cut = cut; this._turn(p, true); }
  /** its rope goes into somebody's hands, or hangs again */
  hold(id, on) { const p = this.get(id); if (p === null || p.held === on) return; p.held = on; this._turn(p, true); }
  /** how far a bell hangs out of the plumb line (radians, + = its mouth towards the south) */
  tilt(p) { if (p.t <= 0) return 0; const t = p.t * p.secs, k = p.cut ? 1 : 1 - Math.exp(-t / 0.16); return TILT * k * Math.cos(6.28319 * t / BEAT) * Math.exp(-0.38 * t) * Math.min(1, (p.secs - t) * 2); }
  /** the iron eye of a bell's clapper, where the rope is tied -> out */
  eye(p, out) { const c = p.c, a = this.tilt(p), y = (c.h ?? 172) - 116 - c.pivot, z = -3, s = Math.sin(a), q = Math.cos(a); out[0] = c.x; out[1] = (c.y ?? 0) + c.pivot + y * q - z * s; out[2] = c.z + y * s + z * q; return out; }
  _turn(p, up) {
    const K = p.K[p.held ? 1 : 0] ?? p.K[0], a = this.tilt(p), s = Math.sin(a), q = Math.cos(a), py = (p.c.y ?? 0) + p.c.pivot, pz = p.c.z, B = this.bufs, glr = this.sc.glr;
    for (let j = 0; j < B.length; j++) {
      const b = B[j], r = p.R.get(b.tex); if (r === undefined) continue; const m = K.T.get(b.tex) ?? null, N = m !== null ? m.n : 0, f = b.f; if (m !== null) b.u.set(m.u, r.v0 * VB);
      if (a !== 0) for (let v = r.v0, e = r.v0 + N; v < e; v++) { const o = v * 7, y = f[o + 1] - py, z = f[o + 2] - pz; f[o + 1] = py + y * q - z * s; f[o + 2] = pz + y * s + z * q; }
      for (let v = r.v0 + N, e = r.v0 + r.max; v < e; v++) { const o = v * 7; f[o] = 0; f[o + 1] = -9999; f[o + 2] = 0; }
      r.n = N; if (up && b.mesh !== null && b.mesh.buf && !glr.lost) { const gl = glr.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b.mesh.buf); gl.bufferSubData(gl.ARRAY_BUFFER, r.v0 * VB, b.u.subarray(r.v0 * VB, (r.v0 + r.max) * VB)); }
    }
  }
  _mix(b, v0, a, z, N, k) {
    const f = b.f, u = b.u, af = a.f, zf = z.f, au = a.u, zu = z.u, q = Math.round(k * 256), w = 256 - q; let o = v0 * 7, s = 0, c = v0 * VB + 20, d = 20;
    for (let v = 0; v < N; v++) {
      const x = af[s], y = af[s + 1], g = af[s + 2]; f[o] = x + (zf[s] - x) * k; f[o + 1] = y + (zf[s + 1] - y) * k; f[o + 2] = g + (zf[s + 2] - g) * k; f[o + 3] = af[s + 3]; f[o + 4] = af[s + 4];
      u[c] = (au[d] * w + zu[d] * q) >> 8; u[c + 1] = (au[d + 1] * w + zu[d + 1] * q) >> 8; u[c + 2] = (au[d + 2] * w + zu[d + 2] * q) >> 8; u[c + 3] = au[d + 3]; u[c + 4] = au[d + 4]; u[c + 5] = au[d + 5]; u[c + 6] = au[d + 6]; u[c + 7] = au[d + 7];
      o += 7; s += 7; c += VB; d += VB;
    }
  }
  _want(p) {
    if (flagOn(p.c.flag, this.sc.worldFlags)) return true;
    const L = this.sc.sim?.lits; if (L) for (let i = 0; i < L.length; i++) if (L[i].id === p.id) return L[i].lit;
    return false;
  }
  _boxes(first) {
    const L = this.list, h = this.sc.sim?.hero;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], S = p.c.solid; if (!S) continue;
      if (!p.mine) { if (p.done && p.t >= 0.6 && !S.to) for (let j = 0; j < p.boxes.length; j++) p.boxes[j].solid = false; continue; }   // (its flag was set by the story, not by the lantern)
      const want = !!(p.done ? (S.to || (p.t < 0.6 && S.from)) : S.from || (p.t > 0.4 && S.to));
      for (let j = 0; j < p.boxes.length; j++) {
        const b = p.boxes[j]; if (b.solid === want) continue;
        if (want && !first && h && h.x > b.x0 - h.r - 2 && h.x < b.x1 + h.r + 2 && h.z > b.z0 - h.r - 2 && h.z < b.z1 + h.r + 2 && h.y < b.y1) continue;   // never shut on him: it shuts when he has stepped out of it
        b.solid = want;
      }
    }
  }
  _sound(p, end) {
    const e = PART_SOUND[p.c.sound]?.[end ? 1 : 0] ?? (!end && feel.has(p.c.sound) ? [p.c.sound, 1, 1] : null); if (!e) return;
    try { if (feel.has(e[0])) feel.play(e[0], p.c, e[1], e[2]); else { const q = SOUND_ALT[e[0]]; if (q && feel.has(q[0])) feel.play(q[0], p.c, q[1], q[2]); } } catch { /* no audio */ }
  }
  /** once per tick; dt = the time of the world (0 while a hit-stop holds it) */
  tick(dt) {
    const L = this.list; if (!L.length) return; let mv = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (p.c.move === 'ring') { if (p.t > 0) { mv++; p.t += dt / p.secs; if (p.t >= 1) p.t = 0; this._turn(p, true); } continue; }
      const w = this._want(p);
      if (p.mv && !w) { const k = p.mv.k; if (k !== p.t) { mv++; p.t = k; if (p.K[0] === null) this._full(p); this._pose(p, true); } continue; }   // PIECE 4: the rules carry it (game/movers.js): it stands where they have it; when its flag turns it is there already
      if (w !== p.done) { p.done = w; if (!w || p.K[0] === null) this._full(p); if (!p.mv || p.t < 1) { this._sound(p, false); p.snd = true; } this.sc.night?.part(p, dt, true, false); }
      const to = p.done ? 1 : 0; if (p.t === to) continue;
      mv++; const s = p.c.sound === 'thorn' ? dt / p.secs * (0.46 + 1.7 * Math.max(0, Math.sin(p.t * 34))) : dt / p.secs;   // (MAGIC: a hedge gives way cane by cane: it holds, and gives, and holds)
      p.t = to > p.t ? Math.min(1, p.t + s) : Math.max(0, p.t - s); this._pose(p, true); this.sc.night?.part(p, dt, false, p.t === to);
      if (p.t === to && p.snd) { p.snd = false; this._sound(p, true); }
    }
    this.stat.moving = mv; this._boxes(false);
  }
  /** a part that was loaded at its end and goes back: the rest of its phases are built now (once) */
  _full(p) {
    const W = this.sc.W, st = this.sc.area.stage; let grow = false;
    for (let i = 0; i < p.ph.length; i++) if (!p.K[i]) { p.K[i] = build(W, st, p.c, p.ph[i]); for (const [n, q] of p.K[i].T) { const r = p.R.get(n); if (!r || r.max < q.n) grow = true; } }
    if (!grow) return;
    const rows = this.list, tex = []; for (const q of rows) for (const k of q.K) if (k) for (const n of k.T.keys()) if (!tex.includes(n) && this.sc.tex[n]) tex.push(n);
    const SH = W.env.fx.shadows, rm = new Set(); for (const q of rows) { for (let i = 0; i < q.sh0.length; i += 2) rm.add(q.sh0[i]); for (let i = 0; i < q.sh1.length; i += 2) rm.add(q.sh1[i]); q.sh0 = []; q.sh1 = []; q.boxes = []; q.R = new Map(); }
    if (rm.size) W.env.fx.shadows = SH.filter((s) => !rm.has(s));
    const ms = this.stat.ms; this.enter({ rows: rows.slice(), tex, ms });
  }
  /** with the world program bound, right after the static meshes */
  draw(glr, vp) {
    const L = this.list, st = this.stat; st.draws = 0; st.tris = 0; if (!L.length || glr.lost) return;
    const sc = this.sc, gl = glr.gl, B = this.bufs; let any = false;
    for (let i = 0; i < L.length; i++) { const p = L[i], c = p.c, h = (c.h ?? 150) + 40; p.see = p.paint === true ? false : sc._hide !== null && sc._hide.includes(c.chunk) ? false : sc._seen(vp, c.x, p.y0, c.z, h) || sc._seen(vp, p.x0, p.y0, c.z, h) || sc._seen(vp, p.x1, p.y0, c.z, h) || (c.d ?? 0) > 300 && (sc._seen(vp, c.x, p.y0, c.z - c.d / 2, h) || sc._seen(vp, c.x, p.y0, c.z + c.d / 2, h)); if (p.see) any = true; }   // (PIECE 4: a long part is asked for at its two ends as well)
    if (!any) return;
    gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.depthMask(true);
    for (let j = 0; j < B.length; j++) {
      const b = B[j], t = sc.tex[b.tex]; if (!t || !t.tex || b.mesh === null || !b.mesh.buf) continue;
      let v0 = -1, v1 = 0; const R = b.R; for (let i = 0; i < R.length; i++) { const r = R[i]; if (!r.p.see || r.n === 0) continue; if (v0 < 0) v0 = r.v0; v1 = r.v0 + r.n; }
      if (v0 < 0) continue;
      gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.bindBuffer(gl.ARRAY_BUFFER, b.mesh.buf); glr._attribs(); gl.drawArrays(gl.TRIANGLES, v0, v1 - v0); st.draws++; st.tris += (v1 - v0) / 3;
    }
    glr.stats.draws += st.draws; glr.stats.tris += st.tris;
  }
}
