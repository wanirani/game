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
// The scene (src/v2/game/index.js _gl):   const t = fx.rings.active ? fx.rings.target(w, h) : null;  fx.post.begin(w, h, t);  ... the frame ...
//                                         fx.post.end(...);  if (t) fx.rings.compose(w, h, fx.post, eye, right, up, fwd, sx, sy, A, B);
// Cost while a ring is alive: the frame goes through one copy (w x h x 8 bytes, kept once made) and one more draw (a full-screen triangle, 8 rings at
// most in its loop). No ring alive = nothing: no copy, no pass, no draw. Rings run on the effect clock (they slow with a hit-stop and with slow motion).
// EDGES (MAGICFIX 2026-11-29): the copy is not multisampled, the screen at mid / high is (4 samples): while a ring lives, 1.76 % of the pixels differ by more than 12/255 and
// silhouettes are jagged. An edge-smoothing step inside this pass was built and measured (rings.smooth, below) and is OFF: it does not bring the picture back. Still open: the rings
// blended over the antialiased picture from a depth-only copy, or a multisampled copy with a depth resolve (only a phone can prove that path). Until then a ring's life is kept short.
import { program } from './engine.js';

export const MAX_RINGS = 8;
/** a ring spec. Radii and widths in world px, times in seconds of the effect clock.
 *   r0 -> r1 in `dur` (ease 1 = it slows into r1, 0 = even speed), then it stands at r1 for `hold`; the light fades over the last `fade` seconds (-1 = over all of hold)
 *   col [r, g, b] · str strength · width half-width of the line · ky how much height counts (1 = a sphere, 0.35 = a tall shell: its foot on the floor is r)
 *   gap > 0 = a second, fainter ring `gap` px behind (gapStr) · fill > 0 = light inside the ring (a dome) · dim = how much it fades on its way out (0..1)
 *   soft = 1: in the hold the line widens and sinks back a little (a ring that found nothing lets go) · rest = how strong the LINE stays once it stands (0.3 s after it
 *   has arrived; the fill keeps its strength): a dome that holds for seconds is a soft edge, not a drawn circle */
export function RG(o) { return { r0: 0, r1: 300, dur: 0.4, hold: 0.2, fade: -1, col: [1, 1, 1], str: 1, width: 2.4, ky: 0.35, gap: 0, gapStr: 0.4, fill: 0, ease: 1, dim: 0, soft: 0, rest: 1, ...o }; }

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
uniform vec4 uGrade;             // the whole picture warms / cools: rgb multiplier · amount
uniform vec2 uPx; uniform float uAA;   // one pixel of the copy · 1 = smooth its edges (MAGICFIX)
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 c = texture(uScene, vUV).rgb;
  float zc = texture(uDepth, vUV).r, wc = uAB.y / (zc * 2.0 - 1.0 - uAB.x), geo = 0.0;
  if (uAA > 0.5) {   // is this pixel on a SILHOUETTE? (the depth bends here: multisampling smooths exactly these, and leaves the texture inside a surface alone - so does this)
    float wl = uAB.y / (texture(uDepth, vUV - vec2(uPx.x, 0.0)).r * 2.0 - 1.0 - uAB.x), wr = uAB.y / (texture(uDepth, vUV + vec2(uPx.x, 0.0)).r * 2.0 - 1.0 - uAB.x);
    float wd = uAB.y / (texture(uDepth, vUV - vec2(0.0, uPx.y)).r * 2.0 - 1.0 - uAB.x), wu = uAB.y / (texture(uDepth, vUV + vec2(0.0, uPx.y)).r * 2.0 - 1.0 - uAB.x);
    geo = max(abs(wl + wr - 2.0 * wc), abs(wd + wu - 2.0 * wc)) > 0.012 * wc ? 1.0 : 0.0;
  }
  if (geo > 0.5) {
    // EDGES (MAGICFIX 2026-11-29): the copy has no multisampling, the screen it stands in for has four samples - every silhouette turned jagged for as long as a ring
    // lived. The copy's edges are smoothed here, in this pass, by texture fetches only: where the brightness of the four diagonal neighbours differs enough, the pixel
    // becomes the mean of four taps ALONG the edge (the small FXAA) - only on silhouettes (geo, from the depth copy: 4 depth fetches per pixel, 8 colour fetches on an edge).
    const vec3 LUM = vec3(0.299, 0.587, 0.114);
    float lNW = dot(texture(uScene, vUV + vec2(-1.0, -1.0) * uPx).rgb, LUM), lNE = dot(texture(uScene, vUV + vec2(1.0, -1.0) * uPx).rgb, LUM);
    float lSW = dot(texture(uScene, vUV + vec2(-1.0, 1.0) * uPx).rgb, LUM), lSE = dot(texture(uScene, vUV + vec2(1.0, 1.0) * uPx).rgb, LUM), lM = dot(c, LUM);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    if (lMax - lMin > max(0.0312, lMax * 0.125)) {
      vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
      float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125), rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
      dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * uPx;
      vec3 ca = 0.5 * (texture(uScene, vUV + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uScene, vUV + dir * (2.0 / 3.0 - 0.5)).rgb);
      vec3 cb = ca * 0.5 + 0.25 * (texture(uScene, vUV - dir * 0.5).rgb + texture(uScene, vUV + dir * 0.5).rgb);
      float lB = dot(cb, LUM);
      c = (lB < lMin || lB > lMax) ? ca : cb;
    }
  }
  float z = zc;
  vec2 n = vUV * 2.0 - 1.0;
  float w = wc;
  vec3 P = uEye + uF * w + uR * (n.x * w) + uU * (n.y * w);
  vec3 Px = dFdx(P), Py = dFdy(P);
  float land = z > 0.99999 ? 0.0 : 1.0;                       // the sky has no place in the world
  float tw = step(0.86, h21(floor(P.xz / 7.0) + floor(P.y / 7.0) * 3.1 + floor(uT * 24.0)));
  vec3 add = vec3(0.0), fill = vec3(0.0);
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (i >= uN) break;
    vec3 q = P - uC[i].xyz; float ky = uP[i].y;
    vec3 qs = vec3(q.x, q.y * ky, q.z);
    float d = length(qs), R = uC[i].w, x = d - R;
    vec3 g = vec3(qs.x, qs.y * ky, qs.z) / max(d, 0.001);
    float fw = min(abs(dot(g, Px)) + abs(dot(g, Py)), 30.0);   // how far the distance moves from one pixel to the next: the line stays a few pixels wide on any surface
    float wd = uK[i].w, wl = clamp(fw * 1.7, wd, wd * 2.6);
    float rim = exp(-x * x / (wl * wl));
    float halo = exp(-abs(x) / (wd * 5.0)) * 0.16;
    float tail = x < 0.0 ? exp(x / (26.0 + R * 0.05)) * 0.1 : 0.0;
    float x2 = x + uP[i].z;
    float second = uP[i].z > 0.0 && R > uP[i].z ? exp(-x2 * x2 / (wl * wl)) * uS[i].w : 0.0;
    float m = 1.0;
    if (uS[i].z > -1.5) { vec2 dir = q.xz / max(length(q.xz), 0.001); m = smoothstep(uS[i].z - 0.05, uS[i].z + 0.05, dot(dir, uS[i].xy)); }
    float s = uP[i].x * m;
    add += uK[i].rgb * ((rim * (1.0 + tw * 0.8) + halo + tail + second) * s);
    fill += uK[i].rgb * (smoothstep(wd * 5.0, -wd * 5.0, x) * uP[i].w * min(1.0, s));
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
    this.uC = new Float32Array(MAX_RINGS * 4); this.uP = new Float32Array(MAX_RINGS * 4); this.uK = new Float32Array(MAX_RINGS * 4); this.uS = new Float32Array(MAX_RINGS * 4);
    this.g = new Float32Array([1, 1, 1, 0]); this.gA = 0.5; this.gT = 0.5; this.gDur = 0;      // the grade: colour · amount now | its strength, clock and length
    this.gA = 0; this.gT = 0;
    this._v3 = new Float32Array(3); this._v2 = new Float32Array(2);
    // smooth = the switch of the edge smoothing, OFF: measured with the verifier's probe (a ring of zero strength, mid tier, 891 x 673) it does not earn its fetches - pixels changed by
    // more than 12/255: 1.76 % without it, 2.27 % with a plain FXAA (it also blurs the texture inside surfaces), 1.67 % when only silhouettes are smoothed; by more than 36: 0.21 / 0.18 /
    // 0.18 %. What multisampling adds is coverage of thin things (the rim on people, the lash, leaves), and a filter after the fact cannot bring that back. · aa = does the screen have multisampling? (asked once)
    this.smooth = false; this.aa = -1;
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
    const dt = this.dt, C = this.uC, P = this.uP, K = this.uK, S = this.uS; let n = 0;
    for (let i = 0; i < this.max; i++) {
      const r = this.r[i]; if (!r.on) continue;
      const sp = r.sp, t = (r.t += dt), end = sp.dur + sp.hold;
      let cutK = 1; if (r.cut > 0) { r.cutT += dt; cutK = 1 - r.cutT / r.cut; }
      if (t >= end || cutK <= 0 || i >= this.cap) { r.on = false; continue; }
      const k = t < sp.dur ? t / sp.dur : 1, e = sp.ease ? 1 - (1 - k) * (1 - k) : k, fade = sp.fade < 0 ? sp.hold : sp.fade, hk = t > sp.dur && sp.hold > 0 ? (t - sp.dur) / sp.hold : 0;
      let R = (sp.r0 + (sp.r1 - sp.r0) * e) * r.k, wd = sp.width, st = sp.str * r.s * Math.min(1, t / 0.03) * (1 - sp.dim * k) * cutK;
      if (fade > 0 && t > end - fade) st *= (end - t) / fade;
      if (sp.soft && hk > 0) { R -= 14 * hk * hk; wd *= 1 + 2.2 * hk; st *= 0.7; }
      let fl = sp.fill; if (sp.rest < 1 && t > sp.dur) { const q = Math.min(1, (t - sp.dur) / 0.3), m = 1 - (1 - sp.rest) * q; if (fl > 0) fl /= m; st *= m; }   // (the shader multiplies the fill by min(1, strength): keep the dome's light, soften its line)
      r.R = R;
      const o = n * 4; n++;
      C[o] = r.x; C[o + 1] = r.y; C[o + 2] = r.z; C[o + 3] = R;
      P[o] = st; P[o + 1] = sp.ky; P[o + 2] = sp.gap; P[o + 3] = fl;
      K[o] = sp.col[0]; K[o + 1] = sp.col[1]; K[o + 2] = sp.col[2]; K[o + 3] = wd;
      S[o] = r.sx; S[o + 1] = r.sz; S[o + 2] = r.sc; S[o + 3] = sp.gapStr;
    }
    this.live = n;
    const g = this.g;
    if (this.gDur > 0) { const t = (this.gT += dt), D = this.gDur; if (t >= D) { this.gDur = 0; g[3] = 0; } else { const a = Math.min(1, t / 0.5), b = Math.min(1, (D - t) / 1.2); g[3] = this.gA * a * a * (3 - 2 * a) * b; } }
  }
  /** the frame buffer this frame is drawn into (colour + depth of w x h; made once, made again when the size changes) */
  target(w, h) {
    const gl = this.gl;
    if (this.fbo && this.w === w && this.h === h) return this.fbo;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tex); gl.deleteTexture(this.depth); }
    gl.activeTexture(gl.TEXTURE0);
    const mk = (depth) => { const t = gl.createTexture(), f = depth ? gl.NEAREST : gl.LINEAR; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, depth ? gl.DEPTH_COMPONENT24 : gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    this.tex = mk(false); this.depth = mk(true); this.w = w; this.h = h; this.bytes = w * h * 8;
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
    return this.fbo;
  }
  /**
   * after the frame (and the post pass) has been drawn into target(): the screen = the frame + the rings.
   * post = fx.post (when it is active the depth lies in its own buffer and is copied over) · eye / right / up / fwd = the camera of the frame ·
   * sx, sy = focal / half the view width, height · A, B = the depth terms of the projection (z_ndc = A + B / w), as the scene's crossing uses them.
   */
  compose(w, h, post, eye, R, U, F, sx, sy, A, B) {
    const gl = this.gl, p = this.pr, u = p.u, V3 = this._v3, V2 = this._v2;
    if (post && post.active && post.scene) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, post.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbo); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform3fv(u.uEye, eye); V3[0] = R[0] / sx; V3[1] = R[1] / sx; V3[2] = R[2] / sx; gl.uniform3fv(u.uR, V3);
    V3[0] = U[0] / sy; V3[1] = U[1] / sy; V3[2] = U[2] / sy; gl.uniform3fv(u.uU, V3); gl.uniform3fv(u.uF, F);
    V2[0] = A; V2[1] = B; gl.uniform2fv(u.uAB, V2); gl.uniform1f(u.uT, this.fr[0] % 1000);
    if (this.aa < 0) { const ca = gl.getContextAttributes(); this.aa = ca && ca.antialias && gl.getParameter(gl.SAMPLES) > 1 ? 1 : 0; }   // (the screen is bound here: its own sample count; once per engine)
    // the copy's edges are smoothed only where the picture it stands in for is antialiased: a screen with multisampling, and the scene drawn straight into the copy
    // (with the post pass on, the frame never was multisampled - smoothing it only while a ring lives would be a pop the other way). Low tier: no antialiasing, nothing changes.
    V2[0] = 1 / w; V2[1] = 1 / h; gl.uniform2fv(u.uPx, V2); gl.uniform1f(u.uAA, this.smooth && this.aa === 1 && !(post && post.active) ? 1 : 0);
    gl.uniform1i(u.uN, this.live);
    if (this.live > 0) { gl.uniform4fv(u.uC, this.uC); gl.uniform4fv(u.uP, this.uP); gl.uniform4fv(u.uK, this.uK); gl.uniform4fv(u.uS, this.uS); }
    gl.uniform4fv(u.uGrade, this.g);
    gl.drawArrays(gl.TRIANGLES, 0, 3); this.passes++;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(null);
  }
  dispose() { const gl = this.gl; try { if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tex); gl.deleteTexture(this.depth); } if (this.pr) gl.deleteProgram(this.pr.p); if (this.vao) gl.deleteVertexArray(this.vao); } catch { /* context gone */ } this.fbo = this.tex = this.depth = this.pr = this.vao = null; this.bytes = 0; }
}
