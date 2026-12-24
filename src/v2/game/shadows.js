// LIGHT - the shadows of bodies and of tall things (docs/v2/ENGINE_API.md, entry LIGHT). One atlas (1024 x 1024, one channel), one draw.
//   How: a body is drawn once more into its own cell of the atlas, flattened along the light (its true silhouette, moving with it, written once per pixel:
//   MAX blending - no double darkening, no depth trick), strongest at the feet and fainter with the height of the body part. The cell is then laid on what
//   is really there: on the top of every walkable box under it (floors, pavements, every single stair step - each at its own height, the picture shifted by
//   height x length so that it stays the same shadow) and up the wall it runs into. Nothing hangs in the air, nothing cuts a wall.
//   Why not a flat body on the ground plane: that needs one more skinned draw per body per frame, hangs over stairs and edges and flickers where its own
//   triangles share a plane. Why not a shadow map: every ground fragment of the picture would read it (the world shader has one texture read today).
//   Which light: the moon by default; near a lamp a second shadow away from the lamp comes up while the moon's fades (the hero has both, everybody else the
//   stronger one). A cell is drawn again every second or third frame for everybody but the hero (PER_FRAME draws at most): the place is always today's.
//   Things (statues, posts, crosses, trees, the well, carts): the same, once at load - every kind of thing has one cell, all of them lie away from the moon.
// Tier low: no cells for bodies (the contact spot stays as it was); the things keep theirs. WebGL1: the same path (RGBA cells).
import { compileEnv } from '../env/build.js';

const SIZE = 1024, CW = 256, CH = 128, NDYN = 16, SW = 128, NSTAT = 32, FL = 14, MOON = -1;
const PER_FRAME = 4, KEEP = 8;      // draws into the atlas per frame for everybody but the hero · bodies with a cell at the same time (the hero not counted)
const A_MOON = 0.76, A_LAMP = 0.8, A_THING = 0.66;
const VSC = (nj) => `
attribute vec3 aPos; attribute vec4 aJ; attribute vec4 aW;
uniform mat4 uM; uniform vec4 uJ[${nj * 3}]; uniform vec4 uD; uniform vec4 uA; uniform vec4 uF;   // uD: dir x z, length per height, 1 / height · uA: a0, a1, b0, b1 · uF: the feet
varying float vV;
void main() {
  vec4 p = vec4(aPos, 1.0); vec3 sp = vec3(0.0);
  for (int k = 0; k < 4; k++) { int j = int(aJ[k] + 0.5) * 3; sp += aW[k] * vec3(dot(uJ[j], p), dot(uJ[j + 1], p), dot(uJ[j + 2], p)); }
  sp /= max(aW.x + aW.y + aW.z + aW.w, 0.0001);
  vec3 r = (uM * vec4(sp, 1.0)).xyz - uF.xyz;
  float a = dot(r.xz, uD.xy) + r.y * uD.z, b = r.z * uD.x - r.x * uD.y;
  vV = 1.0 - 0.5 * clamp(r.y * uD.w, 0.0, 1.0);
  gl_Position = vec4((a - uA.x) / (uA.y - uA.x) * 2.0 - 1.0, (b - uA.z) / (uA.w - uA.z) * 2.0 - 1.0, 0.0, 1.0);
}`;
const FSC = `precision mediump float; varying float vV; void main() { gl_FragColor = vec4(vV, 0.0, 0.0, 1.0); }`;
const VSQ = `
attribute vec3 aPos; attribute vec2 aLoc; attribute vec4 aK; attribute vec4 aC; attribute float aB;
uniform mat4 uVP; uniform vec3 uFog; uniform float uA;
varying vec2 vL; varying vec3 vK; varying vec4 vC;
void main() {
  vec4 p = uVP * vec4(aPos, 1.0); float f = clamp((p.w - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  p.z -= aB * uA; gl_Position = p; vL = aLoc; vC = aC; vK = vec3(aK.x, aK.y * (1.0 - f * (2.0 - f) * uFog.z), aK.z);
}`;
const FSQ = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex; varying vec2 vL; varying vec3 vK; varying vec4 vC;
float at(vec2 q) { vec2 c = clamp(q, 0.006, 0.994); return texture2D(uTex, vC.xy + c * vC.zw).r; }
void main() {
  vec2 e = step(vec2(0.0), vL) * step(vL, vec2(1.0)); if (e.x * e.y < 0.5) discard;
  float r = vK.z * (0.35 + 1.5 * vL.x); vec2 o = vec2(r * vC.w / vC.z, r);   // the further from the feet the softer
  float v = at(vL) * 0.28 + (at(vL + o) + at(vL - o) + at(vL + vec2(o.x, -o.y)) + at(vL + vec2(-o.x, o.y))) * 0.18;
  gl_FragColor = vec4(0.0, 0.0, 0.0, v * vK.y * smoothstep(-4.0, 12.0, vK.x));
}`;
const lum = (c) => c[0] * 0.35 + c[1] * 0.5 + c[2] * 0.15, ss = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
/** things tall enough to throw a shadow of their own (flat, hanging and far ones do not) */
const THINGS = new Set(['lamp', 'lanternpost', 'deadtree', 'well', 'bell', 'angel', 'gargoyle', 'grave', 'cross', 'wreck', 'cart', 'goods', 'hay', 'stall', 'plaguepost', 'brazier', 'woodpile', 'bales', 'crate', 'roadbell', 'whipring',
  'mourner', 'altar', 'sarcophagus', 'candelabrum', 'coffinstack', 'bonepile', 'shrine', 'fingerpost', 'harvest', 'grindstone', 'bench', 'chapel', 'stoneblock']);

export class Shadows {
  /** nj = joints of the character shader; low = the low tier (things only) */
  constructor(glr, cr, low) {
    this.glr = glr; this.cr = cr; this.low = !!low; this.on = true; this.draws = 0; this.tris = 0; this.quads = 0; this.frameN = 0; this.ms = 0;
    this.cells = []; for (let i = 0; i < NDYN; i++) this.cells.push({ i, own: null, slot: 0, seen: -1, drawn: -9, li: MOON, want: MOON, fade: 0, dx: 0, dz: 1, L: 0.9, H: 104, a0: 0, a1: 1, b0: 0, b1: 1, x: 0, y: 0, z: 0, al: 0 });
    this.pick = []; this.pd = new Float64Array(KEEP + 1); for (let i = 0; i <= KEEP; i++) this.pick.push(null); this.nPick = 0;
    this.rcv = new Float32Array(0); this.nR = 0; this.wal = new Float32Array(0); this.nW = 0; this.lig = new Float32Array(0); this.nL = 0; this.moon = { dx: 0, dz: 1, L: 0.9, k: 0.3 };
    this.cap = 0; this.f = null; this.nStat = 0; this.n = 0; this._dirty = 0; this.stat = []; this.box = new Float32Array(4); this.v4 = new Float32Array(4); this.S = new Float64Array(18); this.V = new Float64Array(12); this.u = null; this._id = new Float32Array(384); this._id[0] = this._id[5] = this._id[10] = 1; this._m1 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    this._grow(1200); this._init();
  }
  _grow(verts) { const o = this.f; this.cap = verts; this.f = new Float32Array(verts * FL); if (o) this.f.set(o); this._re = true; }
  _init() {
    const gl = this.glr.gl, g2 = this.glr.webgl2;
    const prog = (vs, fs, at) => { const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shadow GLSL: ' + gl.getShaderInfoLog(o)); return o; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); at.forEach((n, i) => { if (n) gl.bindAttribLocation(p, i, n); }); gl.linkProgram(p); return p; };
    const nj = this.cr.maxJ, pc = (this.pC = prog(VSC(nj), FSC, ['aPos', null, null, 'aJ', 'aW'])), pq = (this.pQ = prog(VSQ, FSQ, ['aPos', 'aLoc', 'aK', 'aC', 'aB']));
    const L = (p, n) => gl.getUniformLocation(p, n);
    this.u = { M: L(pc, 'uM'), J: L(pc, 'uJ[0]'), D: L(pc, 'uD'), A: L(pc, 'uA'), F: L(pc, 'uF'), vp: L(pq, 'uVP'), fog: L(pq, 'uFog'), a: L(pq, 'uA') };
    gl.useProgram(pq); gl.uniform1i(L(pq, 'uTex'), 0);
    this.max = g2 ? gl.MAX : gl.getExtension('EXT_blend_minmax')?.MAX_EXT ?? 0;
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (g2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SIZE, SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    this.on = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE || gl.isContextLost();
    gl.viewport(0, 0, SIZE, SIZE); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.bytes = SIZE * SIZE * (g2 ? 1 : 4); this.buf = gl.createBuffer(); this._re = true;
    for (const c of this.cells) { c.own = null; c.fade = 0; }
  }
  /** after the context came back: programs, atlas, and the things' cells once more */
  restore() { this._init(); if (this._W) { for (const _ of this.build(this._W, this._parts, this._S)); } }
  release() { for (const c of this.cells) { c.own = null; c.fade = 0; } this.nStat = 0; this.n = 0; }
  destroy() { const gl = this.glr.gl; try { gl.deleteTexture(this.tex); gl.deleteFramebuffer(this.fbo); gl.deleteBuffer(this.buf); gl.deleteProgram(this.pC); gl.deleteProgram(this.pQ); } catch { /* context already gone */ } this._W = null; }

  // ───────────────────────── an area ─────────────────────────
  /** what can take a shadow, the lamps, and the things' own shadows. A generator: it yields between the things (the crossing builds an area while frames run) */
  * build(W, parts, S) {
    this._W = W; this._parts = parts; this._S = S; this.release();
    const R = [], Q = [];
    for (const b of W.boxes) {
      const t = b.part?.t;
      if (b.walk && !b.inv && b.brk === undefined && !b.gate && !b.actor) R.push(b.x0, b.x1, b.z0, b.z1, b.y1, b.stair ? 1 : 0);
      if (b.solid && !b.inv && (t === 'wall' || t === 'block') && b.y1 - b.y0 > 34) Q.push(b.x0, b.x1, b.z0, b.z1, b.y0, b.y1);
    }
    this.rcv = new Float32Array(R); this.nR = R.length; this.wal = new Float32Array(Q); this.nW = Q.length;
    this.lig = new Float32Array(W.lights.length * 5); this.nL = 0;
    for (const p of W.lights) { const o = this.nL; this.lig[o] = p.x; this.lig[o + 1] = p.y; this.lig[o + 2] = p.z; this.lig[o + 3] = p.r; this.lig[o + 4] = p.i * lum(p.c); this.nL += 5; }
    const d = W.light.moonDir, h = Math.hypot(d[0], d[2]) || 1e-4, l = Math.hypot(h, d[1]) || 1;
    const q = W.light.shade ?? [-d[0], -d[2]], ql = Math.hypot(q[0], q[1]) || 1;   // light.shade [x, z]: where the moon's shadows fall. The painted moon stands ahead and to the right in both nights, so they come towards the one who looks; the walls keep their light from the front (light.moonDir)
    this.moon.dx = q[0] / ql; this.moon.dz = q[1] / ql; this.moon.L = Math.min(1, Math.max(0.3, h / Math.max(0.05, d[1]))); this.moon.k = lum(W.light.moon) * (d[1] / l);
    // things: one cell per kind (name, variant, turn), as many quads as things
    const keys = new Map(), byName = new Map(), gl = this.glr.gl; let nk = 0;
    for (const P of parts) {
      if ((P.t !== 'prop' && P.t !== 'deco') || !THINGS.has(P.mesh) || P.shadow === false || P.tip || P.tipX || (S?.hide && P.chunk && S.hide.some((r) => r.chunks.includes(P.chunk)))) continue;   // (stage.hide, PIECE 4: a room that is not drawn from the hall below takes its bell along, so its shadow may not hang there alone)
      const rot = Math.round((P.rot ?? 0) * 2.5) / 2.5, key = [P.mesh, P.kind ?? P.v ?? '', P.flip ? 1 : 0, rot, P.state ?? '', P.w ?? '', P.d ?? ''].join('|');
      let c = keys.get(key);
      if (!c && nk < NSTAT) { c = this._thing(P, S, nk); if (c) { nk++; keys.set(key, c); if (!byName.has(P.mesh)) byName.set(P.mesh, c); } yield; if (this.glr.lost) return; }
      c = c ?? byName.get(P.mesh); if (!c) continue;
      let y = P.y; if (y == null) { y = -1e9; for (let i = 0; i < R.length; i += 6) if (P.x >= R[i] && P.x <= R[i + 1] && P.z >= R[i + 2] && P.z <= R[i + 3] && R[i + 4] > y) y = R[i + 4]; if (y < -1e8) continue; }
      const k = (P.h ?? c.h) / c.h, kl = this._lamp(P.x, y + 60, P.z), al = A_THING * (1 - 0.8 * ss(0.4, 0.9, this.lk / (this.lk + this.moon.k + 1e-6)));
      if (kl === -2) continue;
      const F = this.S; F[0] = P.x; F[1] = y; F[2] = P.z; F[3] = this.moon.dx; F[4] = this.moon.dz; F[5] = this.moon.L; F[6] = c.a0 * k; F[7] = c.a1 * k; F[8] = c.b0 * k; F[9] = c.b1 * k; F[10] = nkX(c.i) / SIZE; F[11] = (512 + ((c.i / 8) | 0) * SW) / SIZE; F[12] = F[13] = SW / SIZE; F[14] = al; F[15] = 0.016; F[16] = c.H * k; this._lay();
    }
    this.nStat = this.n; this._re = true; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** one kind of thing: built alone by the kit's compiler, flattened along the moon into cell i -> its place in the cell */
  _thing(P, S, i) {
    let W; try { const { light, y, solid, ...q } = P; W = compileEnv({ id: 'shadow', name: '', wear: S.wear ?? null, fog: S.fog, light: S.light, sky: S.sky, sections: [], start: { x: 0, z: 0 }, spawns: [], parts: [{ ...q, t: 'deco', x: 0, y: 0, z: 0, chunk: 'main' }] }, { cull: false, fold: false }); } catch { return null; }
    const M = this.moon, B = this.box; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, H = 1; const V = W.env.meshes.map((m) => ({ f: new Float32Array(m.data), n: m.count, d: m.data }));
    for (const m of V) for (let k = 0; k < m.n; k++) { const x = m.f[k * 7], y = Math.max(0, m.f[k * 7 + 1]), z = m.f[k * 7 + 2], a = x * M.dx + z * M.dz + y * M.L, b = z * M.dx - x * M.dz; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; if (y > H) H = y; }
    if (a1 <= a0) return null;
    const pa = (a1 - a0) * 0.06 + 3, pb = (b1 - b0) * 0.06 + 3; a0 -= pa; a1 += pa; b0 -= pb; b1 += pb;
    const gl = this.glr.gl; this._cellState(); B[0] = a0; B[1] = a1; B[2] = b0; B[3] = b1;
    this._cell(nkX(i), 512 + ((i / 8) | 0) * SW, SW, SW, M.dx, M.dz, M.L, H, 0, 0, 0);
    gl.uniform4fv(this.u.J, this._idj()); gl.uniformMatrix4fv(this.u.M, false, this._m1);
    gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4); gl.vertexAttrib4f(3, 0, 0, 0, 0); gl.vertexAttrib4f(4, 1, 0, 0, 0);
    for (const m of V) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.d, gl.STATIC_DRAW); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.drawArrays(gl.TRIANGLES, 0, m.n); gl.deleteBuffer(b); }
    this._cellEnd();
    return { i, a0, a1, b0, b1, H, h: P.h ?? H };
  }
  _idj() { const n = this.cr.maxJ * 12; if (this._id.length !== n) { this._id = new Float32Array(n); this._id[0] = this._id[5] = this._id[10] = 1; } return this._id; }
  // ───────────────────────── the atlas ─────────────────────────
  _cellState() {
    const gl = this.glr.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.useProgram(this.pC); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1);
    if (this.max) { gl.enable(gl.BLEND); gl.blendEquation(this.max); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND);
    gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
  }
  _cell(px, py, w, h, dx, dz, L, H, fx, fy, fz) {   // box[] = a0 a1 b0 b1
    const gl = this.glr.gl, V = this.v4, u = this.u; gl.viewport(px, py, w, h); gl.scissor(px, py, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
    V[0] = dx; V[1] = dz; V[2] = L; V[3] = 1 / H; gl.uniform4fv(u.D, V); gl.uniform4fv(u.A, this.box); V[0] = fx; V[1] = fy; V[2] = fz; V[3] = 0; gl.uniform4fv(u.F, V);
  }
  _cellEnd() {
    const gl = this.glr.gl; if (this.max) gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    for (let k = 0; k < 4; k++) gl.enableVertexAttribArray(k); gl.disableVertexAttribArray(4); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** the strongest lamp at a point -> its index in lig (step 5) or -1; lk = its light there */
  _lamp(x, y, z) {
    const L = this.lig; let b = -1, bk = 0.02;
    for (let i = 0; i < this.nL; i += 5) { const dx = L[i] - x, dy = L[i + 1] - y, dz = L[i + 2] - z, d2 = dx * dx + dy * dy + dz * dz, r = L[i + 3]; if (d2 > r * r) continue; const q = 1 - Math.sqrt(d2) / r, k = q * q * L[i + 4]; if (k > bk) { bk = k; b = i; } }
    this.lk = b < 0 ? 0 : bk; return b;
  }
  // ───────────────────────── a frame ─────────────────────────
  _offer(ac, d2) {   // keeps the KEEP nearest, sorted
    const P = this.pick, D = this.pd; let n = this.nPick; if (n === KEEP && d2 >= D[n - 1]) return;
    let i = n < KEEP ? n : KEEP - 1; while (i > 0 && D[i - 1] > d2) { P[i] = P[i - 1]; D[i] = D[i - 1]; i--; } P[i] = ac; D[i] = d2; if (n < KEEP) this.nPick = n + 1;
  }
  _own(ac, slot) { const C = this.cells; let f = null; for (let i = 0; i < NDYN; i++) { const c = C[i]; if (c.own === ac && c.slot === slot) return c; if (!f && (c.own === null || c.seen < this.frameN - 1)) f = c; } if (f) { f.own = ac; f.slot = slot; f.fade = 0; f.drawn = -9; f.li = -3; } return f; }
  /**
   * Once per drawn frame, before the picture is begun: picks the bodies, draws the due cells, lays every shadow (vertices). a = interpolation,
   * dt = seconds since the last drawn frame. The pose is the one drawn last (a frame old at most), the place is this frame's.
   */
  frame(sc, a, dt) {
    this.draws = 0; this.tris = 0; this.n = this.nStat; if (!this.on) return;
    const gl = this.glr.gl, fN = ++this.frameN; if (this.low) return;
    const c = sc.cam, h = sc.sim.hero, L = sc.actors, PL = sc.people.list; this.nPick = 0; this._bound = false; this._left = PER_FRAME;
    for (let i = 0; i < L.length; i++) { const ac = L[i], e = ac.e; ac.shK = 0; if (!ac.vis || e.hid || ac.kind === 'grave_ghost' || ac.gpu.shadowless || (e.alpha !== undefined && e.alpha < 0.25)) continue; const x = e.x - c.tx, z = e.z - c.tz, d2 = x * x + z * z; if (d2 < 1300 * 1300) this._offer(ac, d2); }
    for (let i = 0; i < PL.length; i++) { const p = PL[i]; p.a3.shK = 0; if (!p.on || !p.vis || p.a3.opt.alpha < 0.5) continue; const x = p.x - c.tx, z = p.z - c.tz, d2 = x * x + z * z; if (d2 < 1300 * 1300) this._offer(p.a3, d2); }
    { const q = sc.ally?.body; if (q && q.vis && q.a3.opt.alpha > 0.5) { q.a3.shK = 0; this._offer(q.a3, 0); } }   // PIECE 4 (CALL): he who is called
    const ha = sc.heroA, hk = Math.abs(h.x - h._px) > 250 || Math.abs(h.z - h._pz) > 250 ? 1 : a;
    { const x = h._px + (h.x - h._px) * hk, z = h._pz + (h.z - h._pz) * hk, y = hk === 1 && a !== 1 ? h.y : sc.visYP + (sc.visY - sc.visYP) * hk, r = this._share(x, y, z), al = (ha.opt.alpha ?? 1) * (Number.isFinite(h._gy) ? Math.max(0.45, 1 - Math.max(0, y - h._gy) / 260) : 1);   // (in a jump it lets go of the feet and grows faint)
      ha.shK = 0; this._body(ha, 0, x, y, z, MOON, A_MOON * al * (1 - 0.86 * ss(0.4, 0.85, r)), dt, true); if (r > 0.18 || this._has(ha, 1)) { this._share(x, y, z); this._body(ha, 1, x, y, z, this.lb, A_LAMP * al * ss(0.2, 0.62, r), dt, true); } }
    for (let i = 0; i < this.nPick; i++) {
      const ac = this.pick[i], e = ac.e; let x, y, z, al = 1;
      if (e) { const k = e._px === undefined || Math.abs(e.x - e._px) > 250 ? 1 : a; x = e._px === undefined ? e.x : e._px + (e.x - e._px) * k; y = e._py === undefined ? e.y : e._py + (e.y - e._py) * k; z = e._pz === undefined ? e.z : e._pz + (e.z - e._pz) * k; al = (e.alpha ?? 1) * (ac.dieAge > ac.dieHold ? Math.max(0, 1 - (ac.dieAge - ac.dieHold) / 0.55) : 1); y += ac.floatY ?? 0; if (e.hover > 40) al *= 0.6; }   // (a bat high up: a small faint one)
      else { x = ac.M[12]; y = ac.M[13]; z = ac.M[14]; }
      const r = this._share(x, y, z), cur = this._has(ac, 0), li = cur && cur.li >= 0 ? (r > 0.42 ? this.lb : MOON) : r > 0.55 ? this.lb : MOON;
      this._body(ac, 0, x, y, z, li, (li < 0 ? A_MOON * (1 - 0.5 * ss(0.4, 0.85, r)) : A_LAMP * ss(0.2, 0.6, r)) * al, dt, false);
    }
    if (this._bound) this._cellEnd();
    this.quads = this.n / 6;
  }
  _share(x, y, z) { this.lb = this._lamp(x, y + 45, z); return this.lk / (this.lk + this.moon.k + 1e-6); }
  _has(ac, slot) { const C = this.cells; for (let i = 0; i < NDYN; i++) if (C[i].own === ac && C[i].slot === slot) return C[i]; return null; }
  _body(ac, slot, x, y, z, li, al, dt, hero) {
    const c = this._own(ac, slot); if (!c) return;
    const fresh = c.drawn < 0; c.seen = this.frameN; if (c.li === -3) c.li = li;
    if (c.li !== li) { c.fade -= dt * 7; if (c.fade <= 0) { c.fade = 0; c.li = li; c.drawn = Math.min(c.drawn, this.frameN - 9); } } else if (c.fade < 1) c.fade = Math.min(1, c.fade + dt * 7);   // another lamp has become the strongest: this shadow goes, then the other comes
    ac.shK = Math.max(ac.shK ?? 0, c.fade);
    const due = hero || this.frameN - c.drawn >= 2, H = ac.height || 104;
    if ((due && (hero || this._left > 0)) || (fresh && this._left > -3)) {
      if (c.li < 0) { const M = this.moon; c.dx = M.dx; c.dz = M.dz; c.L = M.L; }
      else { const L = this.lig, i = c.li, dx = x - L[i], dz = z - L[i + 2], d = Math.sqrt(dx * dx + dz * dz), up = L[i + 1] - y - H * 0.4; if (d > 4) { c.dx = dx / d; c.dz = dz / d; } c.L = up < 30 ? Math.min(1, d / 30) : Math.min(1, Math.max(0.12, d / up)); }
      const B = this.box; c.H = H; c.a0 = B[0] = -0.62 * H; c.a1 = B[1] = (c.L * 1.04 + 0.6) * H; c.b0 = B[2] = -0.72 * H; c.b1 = B[3] = 0.72 * H;
      if (!this._bound) { this._bound = true; this._cellState(); this.glr.gl.enableVertexAttribArray(3); this.glr.gl.enableVertexAttribArray(4); }
      const M = ac.M; this._cell((c.i & 3) * CW, (c.i >> 2) * CH, CW, CH, c.dx, c.dz, c.L, H, M[12], M[13], M[14]);
      this._model(ac.gpu, ac.rig.jm, M); if (!hero) this._left--;
      if (ac.weapon && ac.bare !== true && ac.WM[15] === 1) { this._model(ac.weapon, this._idj(), ac.WM); if (!hero) this._left--; }
      c.drawn = this.frameN;
    }
    if (c.drawn < 0) return;
    const k = al * c.fade; if (k > 0.01) { const S = this.S; S[0] = x; S[1] = y; S[2] = z; S[3] = c.dx; S[4] = c.dz; S[5] = c.L; S[6] = c.a0; S[7] = c.a1; S[8] = c.b0; S[9] = c.b1; S[10] = (c.i & 3) * CW / SIZE; S[11] = (c.i >> 2) * CH / SIZE; S[12] = CW / SIZE; S[13] = CH / SIZE; S[14] = k; S[15] = 0.012; S[16] = c.H; this._lay(); }
  }
  _model(m, jm, M) {
    const gl = this.glr.gl; gl.uniform4fv(this.u.J, jm); gl.uniformMatrix4fv(this.u.M, false, M);
    for (let i = 0; i < m.prims.length; i++) {
      const p = m.prims[i]; if (!p.vbo || !p.sbo) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, p.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.sbo);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 40, 32); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 40, 36);
      gl.drawElements(gl.TRIANGLES, p.scount, p.su32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); this.draws++; this.tris += p.scount / 3;
    }
  }
  // ───────────────────────── laying a cell on the world ─────────────────────────
  /** (x, y, z) = the feet, (dx, dz) = away from the light, L = length per height, a0..b1 = what the cell holds (along, across), then the cell's place in the atlas, darkness, softness */
  // everything goes through S (0 x, 1 y, 2 z, 3 dx, 4 dz, 5 L, 6 a0, 7 a1, 8 b0, 9 b1, 10..13 the cell, 14 darkness, 15 softness, 16 height, 17 cut) and the corners through V: numbers with a
  // fraction handed over as arguments are boxed by the engine at every call that is not inlined - thirty of them for each quad were 9 KB of garbage a frame
  _lay() {
    const S = this.S, V = this.V, x = S[0], y = S[1], z = S[2], dx = S[3], dz = S[4], L = S[5], a0 = S[6], a1 = S[7], b0 = S[8], b1 = S[9], H = S[16];
    // 1) the first tall wall on the way: the ground part ends there, the rest climbs it
    const Q = this.wal, ex = a1; let cut = 1e6, hit = -1, face = 0;
    for (let i = 0; i < this.nW; i += 6) {
      if (Q[i + 5] < y + 26 || Q[i + 4] > y + 20) continue;
      const x0 = Q[i] - x, x1 = Q[i + 1] - x, z0 = Q[i + 2] - z, z1 = Q[i + 3] - z; let t0 = -1e6, t1 = ex, f = 0;
      if (dx > 1e-3 || dx < -1e-3) { let p = x0 / dx, q = x1 / dx, g = 1; if (p > q) { const w = p; p = q; q = w; g = 2; } if (p > t0) { t0 = p; f = g; } if (q < t1) t1 = q; } else if (x0 > 0 || x1 < 0) continue;
      if (dz > 1e-3 || dz < -1e-3) { let p = z0 / dz, q = z1 / dz, g = 3; if (p > q) { const w = p; p = q; q = w; g = 4; } if (p > t0) { t0 = p; f = g; } if (q < t1) t1 = q; } else if (z0 > 0 || z1 < 0) continue;
      if (t0 > t1 || t0 < -12 || t0 >= cut) continue;
      if (Q[i + 5] > y + H * 0.8) { cut = t0; hit = i; face = f; } else if (hit < 0 && f !== 4) this._wall(i, f);   // (a low wall or a block: its front takes its part, the shadow goes on behind it)
    }
    // 2) every floor, pavement and stair step under it
    S[17] = cut; const R = this.rcv, r0 = Math.min(a0, a0 - 0.8 * H * L), m = Math.max(-b0, b1);
    for (let i = 0; i < this.nR; i += 6) {
      const Y = R[i + 4], up = Y - y; if (up > H * 0.8 || up < -170) continue;
      const s0 = a0 - up * L, s1 = a1 - up * L; if (s1 < r0 * 2) continue;
      // the footprint's box in the world
      const xa = dx * s0, xb = dx * s1, za = dz * s0, zb = dz * s1, wx = Math.abs(dz) * m, wz = Math.abs(dx) * m;
      const X0 = Math.max(R[i], x + Math.min(xa, xb) - wx), X1 = Math.min(R[i + 1], x + Math.max(xa, xb) + wx); if (X1 - X0 < 0.5) continue;
      const Z0 = Math.max(R[i + 2], z + Math.min(za, zb) - wz), Z1 = Math.min(R[i + 3], z + Math.max(za, zb) + wz); if (Z1 - Z0 < 0.5) continue;
      V[0] = V[9] = X0; V[3] = V[6] = X1; V[1] = V[4] = V[7] = V[10] = Y + 0.8; V[2] = V[5] = Z0; V[8] = V[11] = Z1; this._quad(4, false);
      if (R[i + 5] > 0 && Z0 === R[i + 2]) { V[1] = V[4] = Y - 22; V[2] = V[5] = V[8] = V[11] = Z0 - 0.8; this._quad(4, true); }   // the front of a stair step: the shadow runs on down it
    }
    if (hit >= 0 && face !== 4) this._wall(hit, face);
  }
  _wall(i, face) {   // face 1: its left side (the shadow runs to +x), 2: its right side, 3: its front
    const S = this.S, V = this.V, x = S[0], y = S[1], z = S[2], H = S[16], c17 = S[17], Q = this.wal, y0 = Math.max(Q[i + 4], y > 100 ? y - 2 : y - 30), y1 = Math.min(Q[i + 5], y + H * 1.25), G = 5; if (y1 - y0 < 4) return;
    if (face === 3) { const X0 = Math.max(Q[i], x - 2.1 * H), X1 = Math.min(Q[i + 1], x + 2.1 * H), Z = Q[i + 2] - G; if (X1 - X0 > 1) { V[0] = V[9] = X0; V[3] = V[6] = X1; V[1] = V[4] = y0; V[7] = V[10] = y1; V[2] = V[5] = V[8] = V[11] = Z; S[17] = 1e6; this._quad(10, true); S[17] = c17; } }
    else { const Z0 = Math.max(Q[i + 2], z - 2.1 * H), Z1 = Math.min(Q[i + 3], z + 2.1 * H), X = face === 1 ? Q[i] - G : Q[i + 1] + G; if (Z1 - Z0 > 1) { V[0] = V[3] = V[6] = V[9] = X; V[1] = V[4] = y0; V[7] = V[10] = y1; V[2] = V[11] = Z0; V[5] = V[8] = Z1; S[17] = 1e6; this._quad(10, true); S[17] = c17; } }
  }
  _quad(bias, weak) {   // the four corners in V, the shadow in S
    if (this.n + 6 > this.cap) this._grow(this.cap * 2);
    const S = this.S, V = this.V, F = this.f, x = S[0], y = S[1], z = S[2], dx = S[3], dz = S[4], L = S[5], a0 = S[6], b0 = S[8], ia = 1 / (S[7] - a0), ib = 1 / (S[9] - b0), al = weak ? S[14] * 0.8 : S[14], cut = S[17];
    for (let k = 0; k < 6; k++) {
      const q = (k === 0 || k === 3 ? 0 : k === 1 ? 1 : k === 5 ? 3 : 2) * 3, px = V[q], py = V[q + 1], pz = V[q + 2];
      const rx = px - x, rz = pz - z, s = rx * dx + rz * dz, o = this.n++ * FL;
      F[o] = px; F[o + 1] = py; F[o + 2] = pz; F[o + 3] = (s + (py - y) * L - a0) * ia; F[o + 4] = (rz * dx - rx * dz - b0) * ib;
      F[o + 5] = Math.min(400, cut - s); F[o + 6] = al; F[o + 7] = S[15]; F[o + 8] = 0; F[o + 9] = S[10]; F[o + 10] = S[11]; F[o + 11] = S[12]; F[o + 12] = S[13]; F[o + 13] = bias;
    }
  }
  /** the one draw: after the ground decals, before the bodies. Leaves its own program and buffer bound. */
  draw(vp, fog, A) {
    const gl = this.glr.gl, n = this.n; if (!this.on || !n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    if (this._re) { this._re = false; gl.bufferData(gl.ARRAY_BUFFER, this.f, gl.DYNAMIC_DRAW); }
    else if (n > this.nStat) { const o = this.nStat * FL; if (this.glr.webgl2) gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, this.f, o, (n - this.nStat) * FL); else gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, this.f.subarray(o, n * FL)); }
    gl.useProgram(this.pQ); gl.uniformMatrix4fv(this.u.vp, false, vp); gl.uniform3f(this.u.fog, fog.near, fog.far, fog.max); gl.uniform1f(this.u.a, A);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    for (let k = 0; k < 5; k++) gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, FL * 4, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, FL * 4, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, FL * 4, 20); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, FL * 4, 36); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, FL * 4, 52);
    gl.drawArrays(gl.TRIANGLES, 0, n); this.draws++; this.tris += n / 3; gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
const nkX = (i) => (i & 7) * SW;
