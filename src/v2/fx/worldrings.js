// v2 fx — rings of light that run OVER the world (MAGIC lane, 2026-11-29). docs/v2/FX.md 16.2
//
// SOUND MADE VISIBLE: a bell's voice is a ring that leaves a point and travels over floor, walls, pillars and people. It is not a decal (a decal passes
// under things): while a ring is alive the scene draws its frame into a copy (colour + depth) and ONE full-screen pass finds, from the depth of every
// pixel, where that pixel lies in the world and lights it when the ring's shell passes through it - the crossing's ring (src/v2/game/crossing.js) made
// into a pool of eight that any preset may use:
//
//   const ECHO = RG({ r1: 260, dur: 0.35, hold: 0.2, col: [0.8, 0.9, 1.1], width: 2.2, gap: 34 });      // a spec, made once when the module is read
//   const h = fx.rings.play(ECHO, x, y, z, 1, 1);                                                        // no allocation; -1 = the pool is full
//   fx.rings.sector(h, dx, dz, halfAngle);  fx.rings.radius(h);  fx.rings.stop(h, 0.12);
//
// The scene (src/v2/game/index.js _gl):   const on = fx.rings.active, t = on ? fx.rings.target(w, h, multi) : null;  fx.post.begin(w, h, t);  ... the frame ...   (t = null with a ring alive: the screen itself)
//                                         fx.post.end(...);  if (on) fx.rings.compose(w, h, fx.post, eye, right, up, fwd, sx, sy, A, B);
// Cost while a ring is alive: the frame goes through one copy (w x h x 8 bytes, kept once made) and one
// more draw (a full-screen triangle, 8 rings at most in its loop). No ring alive = nothing: no copy, no pass, no draw. Rings run on the effect clock (they slow with a hit-stop and with slow motion).
// EDGES (FX3 2026-11-29, PERF 2026-12-23): silhouettes stay as smooth as in the frames without a ring. Three ways, the first that works (this.way, told once per context by _choose()):
//   screen   the frame is drawn into the SCREEN's own multisampled buffer, exactly as without a ring, and that buffer's colour and depth are resolved (blitFramebuffer) into the two
//            textures of the plain copy, which the pass reads. No multisampled copy: no memory beyond the plain copy, the picture is the 4x one. Not every driver hands the screen's
//            depth over (tiled GPUs may throw it away without an error), so it is PROVEN once behind the loading screen: a sloped picture is drawn, resolved, read back and compared.
//   copy     (a device that fails the proof) multisampled render buffers of our own, as many samples as fit into MS_MAX bytes; made when a ring is about to live, let go MS_HOLD
//            seconds after the last one. FX3 kept 4 samples for ever: +73 MB on a Fold.
//   plain    no antialiasing: the low tier, the post pass on, the owner's switch (target(w, h, false): v2ringaa=0, src/v2/game/perf.js), buffers refused. docs/v2/FX.md 17.1
import { program } from './engine.js';

export const MAX_RINGS = 8;
const MS_MAX = 40 * 1048576, MS_HOLD = 8;   // bytes our own multisampled buffers may take · seconds of the effect clock they stay after the last ring
/** a ring spec. Radii and widths in world px, times in seconds of the effect clock.
 *   r0 -> r1 in `dur` (ease 1 = it slows into r1, 0 = even speed), then it stands at r1 for `hold`; the light fades over the last `fade` seconds (-1 = over all of hold)
 *   col [r, g, b] · str strength · width half-width of the line · ky how much height counts (1 = a sphere, 0.35 = a tall shell: its foot on the floor is r)
 *   gap > 0 = a second, fainter ring `gap` px behind (gapStr) · fill > 0 = light inside the ring (a dome) · dim = how much it fades on its way out (0..1)
 *   spare = 1: BODIES ARE SPARED (FX 2026-12-22, FX.md 17.8): the light is laid on the floor the ring was born over (y - base) and only a seventh of it on what stands higher - the people in it stay readable
 *   soft = 1: in the hold the line widens and sinks back a little (a ring that found nothing lets go) · rest = how strong the LINE stays once it stands (0.3 s after it
 *   has arrived; the fill keeps its strength): a dome that holds for seconds is a soft edge, not a drawn circle */
export function RG(o) { return { r0: 0, r1: 300, dur: 0.4, hold: 0.2, fade: -1, col: [1, 1, 1], str: 1, width: 2.4, ky: 0.35, gap: 0, gapStr: 0.4, fill: 0, ease: 1, dim: 0, soft: 0, rest: 1, spare: 0, base: 0, ...o }; }

const VS = `#version 300 es
out vec2 vUV;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 o;
uniform sampler2D uScene; uniform sampler2D uDepth;
uniform vec3 uEye; uniform vec3 uR; uniform vec3 uU; uniform vec3 uF; uniform vec2 uAB; uniform float uT;
uniform int uN;
uniform vec4 uC[${MAX_RINGS}];   // centre · radius
uniform vec4 uP[${MAX_RINGS}];   // strength · ky · gap of the second ring · fill
uniform vec4 uK[${MAX_RINGS}];   // colour · half-width
uniform vec4 uS[${MAX_RINGS}];   // sector: dir x, dir z, cos(half angle) (-2 = all round) · strength of the second ring
uniform vec2 uB[${MAX_RINGS}];   // spare: the floor's height · how much light is kept back from what stands higher (0 = nothing)
uniform vec4 uGrade;             // the whole picture warms / cools: rgb multiplier · amount
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 c = texture(uScene, vUV).rgb;
  float zc = texture(uDepth, vUV).r, wc = uAB.y / (zc * 2.0 - 1.0 - uAB.x);
  float z = zc;
  vec2 n = vUV * 2.0 - 1.0;
  float w = wc;
  vec3 P = uEye + uF * w + uR * (n.x * w) + uU * (n.y * w);
  vec3 Px = dFdx(P), Py = dFdy(P);
  vec3 Nn = cross(Px, Py); float flat_ = smoothstep(0.25, 0.8, abs(Nn.y) / max(length(Nn), 1e-6));   // LOOK2: 1 on a floor, 0 on a wall: up a wall the ring is a soft wash of light, not a thin neon outline
  float land = z > 0.99999 ? 0.0 : 1.0;                       // the sky has no place in the world
  vec3 tq = P / 5.0; float tw = step(0.8, h21(floor(tq.xz) + floor(tq.y) * 3.1 + floor(uT * 24.0))) * (1.0 - smoothstep(0.12, 0.42, length(fract(tq) - 0.5)));   // VERIFY3: round sparks (they were whole cells of 7: blue squares on a wall when a film stands near)
  vec3 add = vec3(0.0), fill = vec3(0.0);
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (i >= uN) break;
    vec3 q = P - uC[i].xyz; float ky = uP[i].y;
    vec3 qs = vec3(q.x, q.y * ky, q.z);
    float d = length(qs), R = uC[i].w, x = d - R;
    vec3 g = vec3(qs.x, qs.y * ky, qs.z) / max(d, 0.001);
    float fw = min(abs(dot(g, Px)) + abs(dot(g, Py)), 30.0);   // how far the distance moves from one pixel to the next: the line stays a few pixels wide on any surface
    float wd = uK[i].w, wl = clamp(fw * 1.7, wd, wd * 2.6) * mix(3.4, 1.0, flat_), lk = mix(0.2, 1.0, flat_);
    float rim = exp(-x * x / (wl * wl)) * lk;
    float halo = exp(-abs(x) / (wd * 5.0)) * 0.16;
    float tail = x < 0.0 ? exp(x / (26.0 + R * 0.05)) * 0.1 : 0.0;
    float x2 = x + uP[i].z;
    float second = uP[i].z > 0.0 && R > uP[i].z ? exp(-x2 * x2 / (wl * wl)) * uS[i].w * lk : 0.0;
    float m = 1.0;
    if (uS[i].z > -1.5) { vec2 dir = q.xz / max(length(q.xz), 0.001); m = smoothstep(uS[i].z - 0.02, uS[i].z + 0.02, dot(dir, uS[i].xy)); }   // (FX3: the fan's edge within about a degree of the rules' angle - it was three)
    float s = uP[i].x * m, hi = P.y - uB[i].x, up = 1.0 - uB[i].y * smoothstep(5.0, 20.0, hi); if (uB[i].y > 0.0) up *= mix(1.0, flat_ * (1.0 - smoothstep(75.0, 105.0, hi)), smoothstep(5.0, 24.0, hi));   // MEND3: a stack of coffins caught a scrap of the ring on every lid and side; over the floor only a low flat step carries it on
   
    add += uK[i].rgb * ((rim * (1.0 + tw * 0.8) + halo + tail + second) * s * up);
    fill = max(fill, uK[i].rgb * (smoothstep(wd * 5.0, -wd * 5.0, x) * uP[i].w * min(1.0, s) * up));   // (the brighter of two domes, not both: where two lanterns stood together the floor burned out to flat yellow)
  }
  c += fill * (c * 1.1 + 0.03) * land;                         // a dome lights what is there (it does not paint a disc)
  c += min(add, vec3(1.15)) * (1.0 - 0.5 * clamp(c, 0.0, 1.0)) * land;   // light on stone, never a flat white
  c = mix(c, c * uGrade.rgb, uGrade.a);
  o = vec4(c, 1.0);
}`;

export class WorldRings {
  constructor(gl) {
    this.gl = gl; this.max = MAX_RINGS; this.cap = MAX_RINGS; this.live = 0; this.fr = new Float64Array(4);
    this.r = []; for (let i = 0; i < MAX_RINGS; i++) this.r.push({ on: false, gen: 0, sp: null, t: 0.5, x: 0.5, y: 0.5, z: 0.5, k: 0.5, s: 0.5, R: 0.5, sx: 0.5, sz: 0.5, sc: -2.5, cut: -1.5, cutT: 0.5 });
    this.uC = new Float32Array(MAX_RINGS * 4); this.uP = new Float32Array(MAX_RINGS * 4); this.uK = new Float32Array(MAX_RINGS * 4); this.uS = new Float32Array(MAX_RINGS * 4); this.uB = new Float32Array(MAX_RINGS * 2);
    this.g = new Float32Array([1, 1, 1, 0]); this.gA = 0.5; this.gT = 0.5; this.gDur = 0;      // the grade: colour · amount now | its strength, clock and length
    this.gA = 0; this.gT = 0;
    this._v3 = new Float32Array(3); this._v2 = new Float32Array(2);
    // EDGES above. way: -1 = not asked yet · 0 = plain · 1 = our own multisampled buffers · 2 = the screen's. ms = their samples (way 1) · msOn = is THIS frame multisampled
    // (target() says, compose() resolves) · via = the way of this frame · msIdle = effect seconds since the last ring · post = the engine's post pass (fx/index.js sets it)
    this.way = -1; this.via = 0; this.why = ''; this.cf = 0; this.df = 0; this.msMax = MS_MAX; this.proveMs = 0;
    this.ms = 0; this.msFbo = null; this.msCol = null; this.msDep = null; this.msW = 0; this.msH = 0; this.msOn = false; this.msBytes = 0; this.msIdle = 0.5; this.msMade = 0; this.post = null;
    this._inv = [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]; this.fcf = 0; this.fdf = 0;
    this.pr = null; this.vao = null; this.tex = null; this.depth = null; this.fbo = null; this.w = 0; this.h = 0; this.bytes = 0; this.draws = 0; this.passes = 0;
    try { this.pr = program(gl, VS, FS, 'fx.worldrings'); this.vao = gl.createVertexArray(); gl.useProgram(this.pr.p); gl.uniform1i(this.pr.u.uScene, 0); gl.uniform1i(this.pr.u.uDepth, 1); }
    catch (e) { this.pr = null; console.warn('[fx] world rings are left out:', String(e?.message ?? e)); }
  }
  get dt() { return this.fr[3]; }
  /** is there anything to compose in this frame? (a ring alive, or the picture still graded) */
  get active() { return this.pr !== null && (this.live > 0 || this.g[3] > 0.002); }
  reset(cap) { this.cap = Math.min(this.max, cap); for (let i = 0; i < this.max; i++) this.r[i].on = false; this.live = 0; this.g[3] = 0; this.gA = 0; this.gDur = 0; }
  /** one ring from (x, y, z). k scales its radii, s its strength. -> handle, or -1 when all rings are in use */
  play(sp, x, y, z, k, s) {
    for (let i = 0; i < this.cap; i++) { const r = this.r[i]; if (r.on) continue;
      r.on = true; r.gen = (r.gen + 1) & 0x3ff; r.sp = sp; r.t = 0; r.x = x; r.y = y; r.z = z; r.k = k; r.s = s; r.R = sp.r0 * k; r.sc = -2; r.sx = 1; r.sz = 0; r.cut = -1; r.cutT = 0;
      this.live++; return i | (r.gen << 8); }
    return -1;
  }
  _ok(h) { if (h < 0) return null; const r = this.r[h & 0xff]; return r && r.on && r.gen === (h >> 8) ? r : null; }
  /** only a fan of the ring: (dx, dz) its middle, half = half its angle in radians */
  sector(h, dx, dz, half) { const r = this._ok(h); if (!r) return; const l = Math.hypot(dx, dz) || 1; r.sx = dx / l; r.sz = dz / l; r.sc = Math.cos(half); }
  move(h, x, y, z) { const r = this._ok(h); if (r) { r.x = x; r.y = y; r.z = z; } }
  /** where the ring is now (world px), -1 when it is gone */
  radius(h) { const r = this._ok(h); return r ? r.R : -1; }
  alive(h) { return this._ok(h) !== null; }
  /** let a ring go early: it fades in `fade` seconds where it is */
  stop(h, fade) { const r = this._ok(h); if (r && r.cut < 0) { r.cut = fade > 0.001 ? fade : 0.001; r.cutT = 0; } }
  /** warm or cool the whole picture for `dur` seconds (in 0.5 s, out over the last 1.2 s) */
  grade(cr, cg, cb, amount, dur) { const g = this.g; g[0] = cr; g[1] = cg; g[2] = cb; this.gA = amount; this.gT = 0; this.gDur = dur; }
  update() {
    const dt = this.dt; let n = 0;
    for (let i = 0; i < this.max; i++) {
      const r = this.r[i]; if (!r.on) continue; r.t += dt; if (r.cut > 0) r.cutT += dt;
      if (r.t >= r.sp.dur + r.sp.hold || (r.cut > 0 && r.cutT >= r.cut) || i >= this.cap) r.on = false; else n++;
    }
    this.off = 0; this._lay(); this.live = n;
    if (this.msFbo !== null) { if (n > 0) this.msIdle = 0; else if ((this.msIdle += dt) > MS_HOLD) this._freeMs(); }   // (our own multisampled buffers: let go when no ring has lived for a while)
    const g = this.g;
    if (this.gDur > 0) { const t = (this.gT += dt), D = this.gDur; if (t >= D) { this.gDur = 0; g[3] = 0; } else { const a = Math.min(1, t / 0.5), b = Math.min(1, (D - t) / 1.2); g[3] = this.gA * a * a * (3 - 2 * a) * b; } }
  }
  /** the living rings as they stand this.off seconds before the clock of the tick (a picture between two ticks) -> the uniforms */
  _lay() {
    const C = this.uC, P = this.uP, K = this.uK, S = this.uS, off = this.off; let n = 0;
    for (let i = 0; i < this.max; i++) {
      const r = this.r[i]; if (!r.on) continue;
      const sp = r.sp, t0 = r.t - off, t = t0 > 0 ? t0 : 0, end = sp.dur + sp.hold, ct = r.cutT - off, cutK = r.cut > 0 ? 1 - (ct > 0 ? ct : 0) / r.cut : 1;
      const k = t < sp.dur ? t / sp.dur : 1, e = sp.ease ? 1 - (1 - k) * (1 - k) : k, fade = sp.fade < 0 ? sp.hold : sp.fade, hk = t > sp.dur && sp.hold > 0 ? (t - sp.dur) / sp.hold : 0;
      let R = (sp.r0 + (sp.r1 - sp.r0) * e) * r.k, wd = sp.width, st = sp.str * r.s * Math.min(1, t / 0.03) * (1 - sp.dim * k) * cutK;
      if (fade > 0 && t > end - fade) st *= (end - t) / fade;
      if (sp.soft && hk > 0) { R -= 14 * hk * hk; wd *= 1 + 2.2 * hk; st *= 0.7; }
      let fl = sp.fill; if (sp.rest < 1 && t > sp.dur) { const q = Math.min(1, (t - sp.dur) / 0.3), m = 1 - (1 - sp.rest) * q; if (fl > 0) fl /= m; st *= m; }   // (the shader multiplies the fill by min(1, strength): keep the dome's light, soften its line)
      if (off === 0) r.R = R;
      const o = n * 4, i2 = n * 2; n++;
      C[o] = r.x; C[o + 1] = r.y; C[o + 2] = r.z; C[o + 3] = R;
      P[o] = st; P[o + 1] = sp.ky; P[o + 2] = sp.gap; P[o + 3] = fl;
      K[o] = sp.col[0]; K[o + 1] = sp.col[1]; K[o + 2] = sp.col[2]; K[o + 3] = wd;
      S[o] = r.sx; S[o + 1] = r.sz; S[o + 2] = r.sc; S[o + 3] = sp.gapStr; this.uB[i2] = r.y - sp.base; this.uB[i2 + 1] = sp.spare * 0.85;
    }
  }
  /** where this frame is drawn: a frame buffer, or null = the screen itself (compose() must follow all the same). The plain copy of w x h is made once, made again when the size changes.
   *  multi = false: the owner's switch - never antialiased while a ring lives. The answer may differ from frame to frame (the post pass switched on). */
  target(w, h, multi) {
    const gl = this.gl, plain = multi === false || (this.post !== null && this.post.enabled);   // (with the post pass on the frame never was multisampled: its case stays as it is)
    if (!plain && this.way < 0) this._choose(w, h);
    let via = plain ? 0 : this.way;
    if (via === 1 && (this.msFbo === null || this.msW !== w || this.msH !== h) && !this._multi(w, h)) { this.way = 0; via = 0; }
    this.via = via; this.msOn = via > 0;
    const cf = via === 2 ? this.cf : gl.RGBA8, df = via === 2 ? this.df : gl.DEPTH_COMPONENT24;
    if (this.fbo === null || this.w !== w || this.h !== h || this.fcf !== cf || this.fdf !== df) this._copy(w, h, cf, df);
    return via === 2 ? null : via === 1 ? this.msFbo : this.fbo;
  }
  /** our own multisampled buffers a moment before they are needed (the hero raises the bell): the frame that shows the first ring does not make them. Nothing on the other ways */
  ready() { if (this.way === 1 && this.msFbo === null && this.w > 0) { if (this._multi(this.w, this.h)) this.msIdle = 0; else this.way = 0; } }
  _copy(w, h, cf, df) {
    const gl = this.gl;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tex); gl.deleteTexture(this.depth); }
    gl.activeTexture(gl.TEXTURE0);
    this.tex = this._mk(w, h, cf, gl.LINEAR); this.depth = this._mk(w, h, df, gl.NEAREST); this.w = w; this.h = h; this.fcf = cf; this.fdf = df; this.bytes = w * h * 8 + this.msBytes;
    this.fbo = this._fb(this.tex, this.depth, df);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
  }
  _mk(w, h, fmt, f) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  _fb(tex, dep, df) {
    const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, df === gl.DEPTH24_STENCIL8 ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); return f;
  }
  /** once per context, behind the loading screen (the warm-up draws a ring) and before anything of the frame is drawn: which way does this machine take? */
  _choose(w, h) {
    const gl = this.gl, t0 = performance.now(); this.way = 0; this.why = '';
    try {
      const ca = gl.getContextAttributes(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const n = ca && ca.antialias ? gl.getParameter(gl.SAMPLES) | 0 : 0;
      if (!ca || !ca.antialias) this.why = 'the screen is not antialiased';
      else if (n > 1 && this._prove(w, h)) this.way = 2;
      else { if (n < 2) this.why = 'the screen does not say its samples'; if (this._first(w, h)) this.way = 1; }
    } catch (e) { this.why = String(e && e.message ? e.message : e); this.way = 0; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.proveMs = performance.now() - t0;
    if (this.way !== 2 && this.why !== 'the screen is not antialiased') console.warn('[fx] world rings: ' + (this.way === 1 ? this.ms + ' samples of our own' : 'the plain copy') + ' (' + this.why + ')');
  }
  _quiet() { const gl = this.gl; for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++) { /* someone else's */ } }
  /** does the screen hand over its colour and its depth? Two sloped pictures, one after the other (what is left of the first must not pass for the second), resolved and read back at 64 places */
  _prove(w, h) {
    const gl = this.gl, N = 8; let ok = false, pd = null, pr = null, tex = null, dep = null, fb = null, rt = null, rf = null; this._quiet();
    const PV = `#version 300 es
uniform vec4 uS; out vec2 vP;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vP = p; gl_Position = vec4(p * 2.0 - 1.0, uS.x + uS.y * p.x + uS.z * p.y, 1.0); }`;
    try {
      pd = program(gl, PV, `#version 300 es
precision highp float; in vec2 vP; uniform vec4 uS; out vec4 o; void main() { o = vec4(vP, uS.w, 1.0); }`, 'fx.ringprove');
      pr = program(gl, PV, `#version 300 es
precision highp float; in vec2 vP; uniform vec4 uS; uniform vec4 uK; uniform sampler2D uScene; uniform sampler2D uDepth; out vec4 o;
void main() { vec4 c = texture(uScene, vP); float z = texture(uDepth, vP).r * 2.0 - 1.0, e = uS.x + uS.y * vP.x + uS.z * vP.y;
  o = vec4(abs(z - e) < uK.x ? 1.0 : 0.0, abs(c.r - vP.x) < uK.y && abs(c.g - vP.y) < uK.y && abs(c.b - uS.w) < uK.y ? 1.0 : 0.0, 0.0, 1.0); }`, 'fx.ringread');
      gl.activeTexture(gl.TEXTURE0); rt = this._mk(N, N, gl.RGBA8, gl.NEAREST); rf = this._fb(rt, null, 0); gl.bindVertexArray(this.vao);
      const px = new Uint8Array(N * N * 4), blit = (mask) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, mask, gl.NEAREST); return gl.getError() === gl.NO_ERROR; };
      const draw = (k) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(pd.p); gl.uniform4f(pd.u.uS, k ? 0.8 : -0.7, k ? -0.5 : 0.4, k ? -0.6 : 0.9, k ? 0.8 : 0.2); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const good = (k) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, rf); gl.viewport(0, 0, N, N); gl.disable(gl.DEPTH_TEST); gl.useProgram(pr.p); gl.uniform1i(pr.u.uScene, 0); gl.uniform1i(pr.u.uDepth, 1); gl.uniform4f(pr.u.uK, 0.004 + 1.2 / Math.min(w, h), 0.012 + 1.2 / Math.min(w, h), 0, 0);
        gl.uniform4f(pr.u.uS, k ? 0.8 : -0.7, k ? -0.5 : 0.4, k ? -0.6 : 0.9, k ? 0.8 : 0.2);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dep); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.enable(gl.DEPTH_TEST);
        for (let i = 0; i < px.length; i += 4) if (px[i] < 128 || px[i + 1] < 128) { this.why = px[i] < 128 ? 'the screen keeps its depth to itself' : 'the screen gives a wrong picture'; return false; }
        return gl.getError() === gl.NO_ERROR;
      };
      const drop = () => { if (fb) gl.deleteFramebuffer(fb); if (tex) gl.deleteTexture(tex); if (dep) gl.deleteTexture(dep); fb = tex = dep = null; };
      this.why = 'the screen cannot be resolved';
      let cfs = [gl.RGB8, gl.RGBA8];
      for (const df of [gl.DEPTH24_STENCIL8, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT32F]) {   // the formats must be the screen's own; it cannot be asked for them
        for (const cf of cfs) {
          drop(); gl.activeTexture(gl.TEXTURE0); tex = this._mk(w, h, cf, gl.LINEAR); dep = this._mk(w, h, df, gl.NEAREST); fb = this._fb(tex, dep, df); draw(0);
          if (!blit(gl.COLOR_BUFFER_BIT)) { this._quiet(); continue; } cfs = [cf];
          if (!blit(gl.DEPTH_BUFFER_BIT)) { this._quiet(); break; }
          if (good(0)) { draw(1); ok = blit(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT) && good(1); }
          if (ok) { this.cf = cf; this.df = df; this.why = ''; } break;
        }
        if (fb !== null && (ok || this.why !== 'the screen cannot be resolved')) break;
      }
      drop();
    } catch (e) { ok = false; this.why = String(e && e.message ? e.message : e); }
    for (const f of [fb, rf]) if (f) gl.deleteFramebuffer(f); for (const t of [tex, dep, rt]) if (t) gl.deleteTexture(t); for (const p of [pd, pr]) if (p) gl.deleteProgram(p.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this._quiet();
    return ok;
  }
  /** way 1 tried once (the first resolve of such buffers asks gl.getError, and that makes the CPU wait for the GPU: here, never in a frame), then let go until a ring comes */
  _first(w, h) {
    const gl = this.gl; let n = 0;
    for (const s of gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES) ?? []) if (s > n && s <= 4 && w * h * 8 * s <= this.msMax) n = s;
    this.ms = n; if (n < 2) { this.why += ' · no room for samples of our own'; return false; }
    this._copy(w, h, gl.RGBA8, gl.DEPTH_COMPONENT24); this._quiet(); this.via = 1; let ok = this._multi(w, h);
    if (ok) { this._resolve(w, h); const er = gl.getError(); if (er !== gl.NO_ERROR) { ok = false; this.why += ' · the resolve raised GL error 0x' + er.toString(16); } }
    this._freeMs(); return ok;
  }
  _freeMs() { const gl = this.gl; if (this.msFbo) gl.deleteFramebuffer(this.msFbo); if (this.msCol) gl.deleteRenderbuffer(this.msCol); if (this.msDep) gl.deleteRenderbuffer(this.msDep); this.msFbo = this.msCol = this.msDep = null; this.msBytes = 0; this.bytes = this.w * this.h * 8; }
  /** the multisampled buffers of w x h. false = refused (nothing is left behind) */
  _multi(w, h) {
    const gl = this.gl, n = this.ms; this._freeMs(); if (w * h * 8 * n > this.msMax) { this.why = 'no room for samples of our own at this size'; return false; } let ok = false;
    try {
      const rb = (fmt) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); return r; };
      this.msCol = rb(gl.RGBA8); this.msDep = rb(gl.DEPTH_COMPONENT24); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      this.msFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msCol); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msDep);
      ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    } catch { ok = false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) { this._freeMs(); this.why = 'the multisampled frame buffer is not complete'; console.warn('[fx] world rings: ' + this.why + ' - the plain copy is used'); return false; }
    this.msW = w; this.msH = h; this.msMade++; this.msIdle = 0; this.msBytes = w * h * 8 * n; this.bytes = this.w * this.h * 8 + this.msBytes; return true;
  }
  /** the multisampled frame (the screen's or our own) -> the two textures the pass reads (same size, same formats; depth: NEAREST). The samples are let go afterwards (a tiled GPU need not store them). */
  _resolve(w, h) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.via === 2 ? null : this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    if (this.via === 2) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }   // (the pass covers the whole screen: a tiled GPU need not load the old samples)
    else gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, this._inv);
  }
  /**
   * after the frame (and the post pass) has been drawn into target(): the screen = the frame + the rings.
   * post = fx.post (when it is active the depth lies in its own buffer and is copied over) · eye / right / up / fwd = the camera of the frame ·
   * sx, sy = focal / half the view width, height · A, B = the depth terms of the projection (z_ndc = A + B / w), as the scene's crossing uses them.
   */
  compose(w, h, post, eye, R, U, F, sx, sy, A, B) {
    const gl = this.gl, p = this.pr, u = p.u, V3 = this._v3, V2 = this._v2;
    if (this.msOn) this._resolve(w, h);   // EDGES: the frame was drawn with the screen's own samples - resolved here into the textures below
    else if (post && post.active && post.scene) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, post.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbo); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform3fv(u.uEye, eye); V3[0] = R[0] / sx; V3[1] = R[1] / sx; V3[2] = R[2] / sx; gl.uniform3fv(u.uR, V3);
    V3[0] = U[0] / sy; V3[1] = U[1] / sy; V3[2] = U[2] / sy; gl.uniform3fv(u.uU, V3); gl.uniform3fv(u.uF, F);
    V2[0] = A; V2[1] = B; gl.uniform2fv(u.uAB, V2); gl.uniform1f(u.uT, this.fr[0] % 1000);
    gl.uniform1i(u.uN, this.live);
    if (this.live > 0) { if (this.fr[4] < 1) { this.off = this.dt * (1 - this.fr[4]); this._lay(); } gl.uniform4fv(u.uC, this.uC); gl.uniform4fv(u.uP, this.uP); gl.uniform4fv(u.uK, this.uK); gl.uniform4fv(u.uS, this.uS); gl.uniform2fv(u.uB, this.uB); }
    gl.uniform4fv(u.uGrade, this.g);
    gl.drawArrays(gl.TRIANGLES, 0, 3); this.passes++;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(null);
  }
  dispose() { const gl = this.gl; try { this._freeMs(); if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tex); gl.deleteTexture(this.depth); } if (this.pr) gl.deleteProgram(this.pr.p); if (this.vao) gl.deleteVertexArray(this.vao); } catch { /* context gone */ } this.fbo = this.tex = this.depth = this.pr = this.vao = this.msFbo = this.msCol = this.msDep = null; this.bytes = 0; this.msBytes = 0; this.msW = this.msH = 0; this.way = 0; this.msOn = false; this.via = 0; }
}
