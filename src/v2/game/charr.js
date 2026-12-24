// v2g character renderer — skinned meshes on the scene's GL context (WebGL1/2, GLSL ES 1.00).
// Grown from src/v2/char3d/render.js (that file stays frozen for the prototypes). What is new here:
//   - draw() reads a caller-owned options object and never allocates (no spread, no default arrays)
//   - hurt flash, ash dissolve (fx noise texture) and up to 4 fx point lights (per vertex)
//   - textures are shrunk to the cap once at add() and the big decoded bitmaps are released
//   - skinned and rigid models share one program; rigid ones pass jm = null
// Vertex = 40 bytes: pos 3f, normal 3f, uv 2f, joints 4ub, weights 4ub (normalised).
// After draw()/end() the caller must re-bind its own program, buffers and attribute pointers.

const STRIDE = 40, NL = 4;
const VS = (maxJ) => `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUV; attribute vec4 aJ; attribute vec4 aW;
uniform mat4 uVP; uniform mat4 uM; uniform vec4 uJ[${maxJ * 3}]; uniform vec3 uFog;
uniform vec4 uLP[${NL}]; uniform vec4 uLC[${NL}];
varying vec2 vUV; varying vec3 vN; varying float vFog; varying vec3 vWP; varying vec3 vLit; varying vec2 vHt;
void main() {
  vec4 p = vec4(aPos, 1.0); vec3 sp = vec3(0.0); vec3 sn = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    int j = int(aJ[k] + 0.5) * 3; float w = aW[k];
    vec4 r0 = uJ[j]; vec4 r1 = uJ[j + 1]; vec4 r2 = uJ[j + 2];
    sp += w * vec3(dot(r0, p), dot(r1, p), dot(r2, p));
    sn += w * vec3(dot(r0.xyz, aNrm), dot(r1.xyz, aNrm), dot(r2.xyz, aNrm));
  }
  float ws = aW.x + aW.y + aW.z + aW.w; sp /= max(ws, 0.0001);
  vec4 wp = uM * vec4(sp, 1.0);
  vec3 n = normalize((uM * vec4(sn, 0.0)).xyz);
  vec3 lit = vec3(0.0);
  for (int i = 0; i < ${NL}; i++) {
    vec3 d = uLP[i].xyz - wp.xyz; float q = dot(d, d) / (uLP[i].w * uLP[i].w + 0.0001);
    float a = max(0.0, 1.0 - q); a *= a;
    lit += uLC[i].rgb * (a * (0.16 + 1.0 * max(dot(n, d * inversesqrt(dot(d, d) + 1.0)), 0.0)));   // (LIGHT: 0.4 + 0.6 before - a spark or a spell lights the side it is on)
  }
  vN = n; vWP = wp.xyz; vUV = aUV; vLit = lit; vHt = vec2(aPos.y, abs(aPos.x));
  vec4 c = uVP * wp;
  float f = clamp((c.w - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  vFog = f * (2.0 - f) * uFog.z;
  gl_Position = c;
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex; uniform sampler2D uNoise;
uniform vec3 uFogCol; uniform vec3 uSunDir; uniform vec3 uSun; uniform vec3 uAmb; uniform vec3 uTint;
uniform vec3 uEye; uniform vec4 uRim; uniform vec4 uFx;   // uFx: flash, alpha, additive(1)/normal(0), solid mix
uniform vec4 uLD; uniform vec3 uLK;                      // LIGHT: the lamps near this body: where their light comes from (xyz) and its colour - falls on that side only
uniform vec4 uKey; uniform float uRimK;                   // WORLD-LOOK: the area's moon key on characters (rgb; a = how much stronger the light edge is on the side away from the moon) and its rim strength
uniform vec2 uWh;                                         // how a body's near-white cloth takes the light: x = how much darker pure white comes out (0.3 = at 0.7), y = how deep its folds are (from its own picture and from the side the light is on). 0.3, 0 = everybody
uniform float uKnee;                                      // LOOK2: where the highlight shoulder begins
uniform vec4 uDis;                                        // dissolve 0..1, edge width, noise scale, seed
uniform vec4 uDyA; uniform vec4 uDyB;                      // the dye of a body's grey wool (char3d/dyes.js): over the belt (rgb, height of the belt; 0 = no dye), under it and on the cap (rgb, height of the cap; under 0: no cap, and nothing dyed below that height)
uniform vec4 uHeat;                                       // PIECE 4: iron with fire in it: x = 0 nobody, 1 + heat (0 black .. 1 glowing) · yzw = the dark inside of a helmet that lights with it (from, to: rest height; half width). oath bodies only
varying vec2 vUV; varying vec3 vN; varying float vFog; varying vec3 vWP; varying vec3 vLit; varying vec2 vHt;
void main() {
  vec4 t = texture2D(uTex, vUV); vec3 fire = vec3(0.0);
  if (uHeat.x > 0.5) {   // the cracks of its own picture (orange, never the red of the plates) go dark or burn; the iron round them takes a dull red
    float h = uHeat.x - 1.0, oath = step(0.001, uHeat.w), q = t.r - t.b, k = mix(smoothstep(0.2, 0.44, q) * smoothstep(0.13, 0.3, t.g), smoothstep(0.09, 0.24, q) * smoothstep(0.3, 0.62, q / max(t.r, 0.02)) * 0.8, oath);   // (a body with a helmet's dark: black iron, only the seams of its plates are rust)
    float fy = (vHt.x - uHeat.y) / max(uHeat.z - uHeat.y, 0.01) * 2.0 - 1.0, fx = vHt.y / max(uHeat.w, 0.01), fd = fx * fx + fy * fy, in2 = oath * (1.0 - smoothstep(0.45, 1.0, fd)) * (1.0 - smoothstep(0.1, 0.24, t.g)) * (1.15 - 0.5 * fd);
    vec3 hot = mix(vec3(1.0, 0.24, 0.03), vec3(1.15, 0.8, 0.42), h * h);
    fire = hot * (max(k * 1.5, in2 * 1.1) * h) + vec3(0.85, 0.19, 0.03) * (h * h * (0.05 + 0.36 * dot(t.rgb, vec3(0.34))));
    t.rgb = mix(t.rgb, t.rgb * vec3(0.4, 0.33, 0.42) + 0.012, k * (1.0 - 0.6 * h));
    t.rgb *= 1.0 - 0.45 * oath * (1.0 - h) * (1.0 - h);   // black iron
  }
  if (uDyA.w > 0.0) {   // DYE: what is grey - neither skin nor leather nor white linen - takes the colour, its folds stay
    float lo = min(t.r, min(t.g, t.b)), wool = (1.0 - smoothstep(0.26, 0.5, (max(t.r, max(t.g, t.b)) - lo) / max(lo, 0.05))) * (1.0 - smoothstep(0.62, 0.76, lo)) * smoothstep(0.08, 0.2, lo);
    float hi = vHt.x, ax = vHt.y, wm = step(uDyB.w, 0.0);   // height, distance from the middle line in the rest pose, 1 = the woman's body (no cap)
    vec3 dy = mix(uDyB.rgb, uDyA.rgb, smoothstep(uDyA.w - 0.02, uDyA.w + 0.02, hi) * (1.0 - (1.0 - wm) * step(uDyB.w, hi)));
    wool *= 1.0 - mix(step(ax, (hi - 1.33) * 0.5) * step(hi, uDyB.w), step(ax, 0.095) * step(1.265, hi), wm);          // the open neck, the scarf, the face: their pale places are grey too
    wool *= 1.0 - step(mix(0.195, 0.163, wm), ax) * step(0.98, hi);                                                    // the sleeves are linen, also in the shade of their folds
    wool *= mix(1.0, smoothstep(-0.02, 0.02, hi + uDyB.w) * (1.0 - step(1.41, hi)), wm);                               // her stockings, her head
    t.rgb = mix(t.rgb, dy * (dot(t.rgb, vec3(0.34)) * 2.1), wool);
  }
  float edge = 0.0;
  if (uDis.x > 0.0) {
    float nz = texture2D(uNoise, vWP.xy * uDis.z + vec2(vWP.z * uDis.z, uDis.w)).r * 0.75 + texture2D(uNoise, vWP.xy * uDis.z * 3.1).b * 0.25;
    float th = uDis.x * 1.08 - (vWP.y * 0.0025);
    if (nz < th) discard;
    edge = 1.0 - smoothstep(th, th + abs(uDis.y), nz);
  }
  vec3 n = normalize(vN);
  float nl = dot(n, uSunDir), wrap = clamp(nl * 0.62 + 0.38, 0.0, 1.0), kd = max(nl, 0.0);
  float lm = clamp(dot(n, uLD.xyz) * 0.8 + 0.2, 0.0, 1.0);
  vec3 v = normalize(uEye - vWP);
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.6) * clamp(n.y * 0.5 + 0.75, 0.0, 1.0);
  // White cloth is held back: under the shoulder of the light its folds stay (a veil beside a lamp or in the bell's ring burned out to one flat white). 2026-12-23: as ONE RISING CURVE over the brightness,
  // and only for what has no colour of its own. Before, every texel near white was multiplied down by itself: the white of a cloth came out DARKER than the cream of its folds and the gold beside it (Sera
  // stood there like a negative, with grey spots on her brow and cheeks), and everything between 0.65 and 0.88 fell together into one flat tone (the villagers' plaster).
  float mn = min(t.r, min(t.g, t.b)), pale = 1.0 - smoothstep(0.12, 0.32, (max(t.r, max(t.g, t.b)) - mn) / max(mn, 0.05)), wh = smoothstep(0.5, 0.9, mn) * pale;
  if (mn > 0.5) t.rgb *= mix(1.0, (0.5 + (mn - 0.5) * (1.0 - 2.0 * uWh.x) + uWh.y * 0.5 * wh * (mn - 0.82)) / mn, pale);
  t.rgb *= 1.0 - uWh.y * 0.3 * (1.0 - wrap); rim *= 1.0 - 0.6 * wh;
  vec3 li = uTint * (uAmb + uSun * wrap) + vLit + uLK * (lm * lm * (3.0 - 2.0 * lm)) + uKey.rgb * (kd * kd); li /= 1.0 + uWh.y * 0.8 * max(0.0, dot(li, vec3(0.3, 0.5, 0.2)) - 1.0);   // (a body with folds of its own, Sera's: in her own lantern's light it is the LIGHT that is held back, not the colour after it: skin, hair, cloth and silver stay apart instead of all meeting under the shoulder below)
  vec3 rgb = t.rgb * li + uRim.rgb * (rim * uRim.a * uRimK * (1.0 + uKey.a * clamp(0.25 - nl, 0.0, 1.0)));   // key and rim: the figure is lit, the ground around it stays dark (0, 0, 0, 0 and 1 = as before)
  { float mx = max(max(rgb.r, rgb.g), rgb.b); if (mx > uKnee) rgb *= (uKnee + 0.36 * (1.0 - exp((uKnee - mx) * 2.0))) / mx; }   // LOOK2: a soft shoulder over uKnee (cr.knee: 0.6, the hero 0.92: he has to stay the brightest figure) - white cloth in a dark room or beside a lamp keeps its folds and the lamp's colour (it burned out to flat white)
  rgb += fire + vec3(0.95, 0.46, 0.2) * (rim * step(0.001, uHeat.w));   // (the edge of a black armour on black ground)
  rgb = mix(rgb, vec3(1.0, 0.985, 0.95) * (0.4 + 0.36 * max(dot(n, v), 0.0) + 0.34 * smoothstep(0.02, 0.6, dot(t.rgb, vec3(0.34)))), uFx.x);   // (MEND 3: the white of a blow keeps his form: the edge turns away, the dark of a fold stays darker)
  rgb = mix(rgb, uTint, uFx.w);
  rgb = mix(rgb, uFogCol, vFog);
  rgb += (uDis.y < 0.0 ? vec3(1.15, 1.6, 2.7) : vec3(2.4, 1.1, 0.35)) * edge * edge;   // ULT: whom the moonlight took goes in silver
  float a = uFx.y;
  gl_FragColor = vec4(rgb * a, a * (1.0 - uFx.z));
}`;

const UNI = ['uVP', 'uM', 'uJ', 'uFog', 'uTex', 'uNoise', 'uFogCol', 'uSunDir', 'uSun', 'uAmb', 'uTint', 'uEye', 'uRim', 'uFx', 'uDis', 'uKnee', 'uWh', 'uLP', 'uLC', 'uKey', 'uRimK', 'uLD', 'uLK', 'uDyA', 'uDyB', 'uHeat'];
const WHITE3 = [1, 1, 1], RIM0 = [0.55, 0.65, 0.9, 0.35], ZERO16 = new Float32Array(NL * 4), LAMP0 = new Float32Array(8), KEY0 = new Float32Array(4);
/** Reusable draw options (callers keep one and mutate it). */
export const drawOpts = () => ({ tint: [1, 1, 1], flash: 0, alpha: 1, add: false, solid: 0, rim: [0.55, 0.65, 0.9, 0.35], dis: 0, seed: 0, cull: 1, wh: 0.3, fold: 0, dye: null, pale: 0, heat: -1, face: null, lamp: new Float32Array(8) });   // lamp = [direction x y z, 0, colour r g b, 0]: filled by the scene (index.js _bodyTint) · heat = -1 nobody, 0 black iron .. 1 glowing (PIECE 4), face = [from, to, half width] of a helmet's dark inside that lights with it

/**
 * LIGHT: the index list a shadow is drawn with (game/shadows.js): the same vertices, but every vertex stands for all of its little cube (1/30 of the body)
 * that hang on the same bone - about a sixth of the triangles, and a shadow that small shows no difference.
 */
function shadowIndex(prims) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of prims) { const f = new Float32Array(p.data); for (let o = 0; o < f.length; o += 10) for (let k = 0; k < 3; k++) { if (f[o + k] < lo[k]) lo[k] = f[o + k]; if (f[o + k] > hi[k]) hi[k] = f[o + k]; } }
  const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 30 || 1;
  for (const p of prims) {
    const f = new Float32Array(p.data), u = new Uint8Array(p.data), n = f.length / 10, rep = new Uint32Array(n), M = new Map(), I = p.idx, out = []; if (p.count < 600) { p.sidx = I; p.scount = I.length; p.su32 = p.u32; continue; }
    for (let i = 0; i < n; i++) {
      const o = i * 10, b = i * STRIDE + 32; let j = 0; for (let k = 1; k < 4; k++) if (u[b + 4 + k] > u[b + 4 + j]) j = k;
      const key = ((Math.floor((f[o] - lo[0]) / s) * 64 + Math.floor((f[o + 1] - lo[1]) / s)) * 64 + Math.floor((f[o + 2] - lo[2]) / s)) * 64 + u[b + j]; let r = M.get(key); if (r === undefined) { r = i; M.set(key, i); } rep[i] = r;
    }
    const seen = new Set();
    for (let t = 0; t < I.length; t += 3) { const a = rep[I[t]], b = rep[I[t + 1]], c = rep[I[t + 2]]; if (a === b || b === c || a === c) continue; const x = Math.min(a, b, c), z = Math.max(a, b, c), q = (x * n + (a + b + c - x - z)) * n + z; if (seen.has(q)) continue; seen.add(q); out.push(a, b, c); }
    p.sidx = n > 65535 ? new Uint32Array(out) : new Uint16Array(out); p.scount = out.length; p.su32 = n > 65535;
  }
}

export class CharRenderer {
  constructor(gl, { maxJoints = 24 } = {}) {
    this.gl = gl; this.maxJ = maxJoints; this.models = []; this.stats = { draws: 0, tris: 0, texBytes: 0, bufBytes: 0 };
    this._id = new Float32Array(maxJoints * 12); for (let i = 0; i < maxJoints; i++) { this._id[i * 12] = 1; this._id[i * 12 + 5] = 1; this._id[i * 12 + 10] = 1; }
    this.gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    this.u32 = this.gl2 || !!gl.getExtension('OES_element_index_uint');
    this.noise = null; this.white = null; this._lp = undefined; this._lpv = ZERO16; this._lcv = ZERO16;
    this._init();
  }
  _init() {
    const gl = this.gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('charr GLSL: ' + gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS(this.maxJ))); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    ['aPos', 'aNrm', 'aUV', 'aJ', 'aW'].forEach((n, i) => gl.bindAttribLocation(pr, i, n));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('charr link: ' + gl.getProgramInfoLog(pr));
    this.prog = pr; this.u = {};
    for (const n of UNI) this.u[n] = gl.getUniformLocation(pr, n === 'uJ' || n === 'uLP' || n === 'uLC' ? n + '[0]' : n);
    gl.useProgram(pr); gl.uniform1i(this.u.uTex, 0); gl.uniform1i(this.u.uNoise, 1);
    this.stats.texBytes = 0; this.stats.bufBytes = 0;
    this.white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.white);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    for (const m of this.models) this._upload(m);
  }
  /** after the context came back */
  restore() { this._init(); }
  /**
   * model (glb.js buildModel + bitmaps) -> GPU model. opts: {maxTex, mip}. The model's bitmaps are replaced by
   * canvases no larger than maxTex (kept for context restore); ImageBitmaps are closed.
   */
  add(model, opts = {}) {
    const m = { model, opts, prims: [], tex: [], srcs: [], tris: 0 };
    for (const p of model.prims) {
      const n = p.pos.length / 3, ab = new ArrayBuffer(n * STRIDE), f = new Float32Array(ab), u = new Uint8Array(ab);
      for (let i = 0; i < n; i++) {
        const o = i * 10, b = i * STRIDE + 32;
        f[o] = p.pos[i * 3]; f[o + 1] = p.pos[i * 3 + 1]; f[o + 2] = p.pos[i * 3 + 2];
        if (p.nrm) { f[o + 3] = p.nrm[i * 3]; f[o + 4] = p.nrm[i * 3 + 1]; f[o + 5] = p.nrm[i * 3 + 2]; } else f[o + 4] = 1;
        if (p.uv) { f[o + 6] = p.uv[i * 2]; f[o + 7] = p.uv[i * 2 + 1]; }
        if (p.joints) {
          let s = 0; for (let k = 0; k < 4; k++) s += p.weights[i * 4 + k];
          for (let k = 0; k < 4; k++) { u[b + k] = Math.min(this.maxJ - 1, p.joints[i * 4 + k]); u[b + 4 + k] = Math.round((p.weights[i * 4 + k] / (s || 1)) * 255); }
        } else { u[b + 4] = 255; }
      }
      m.prims.push({ data: ab, idx: p.idx, count: p.idx.length, image: p.image, color: [p.color[0], p.color[1], p.color[2]], vbo: null, ibo: null, u32: p.idx instanceof Uint32Array, sidx: null, sbo: null, scount: 0, su32: false });
      m.tris += p.idx.length / 3;
    }
    shadowIndex(m.prims);
    const cap = Math.min(opts.maxTex ?? 1024, this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) || 2048);
    for (const bm of model.bitmaps ?? []) {
      if (!bm) { m.srcs.push(null); continue; }
      const k = Math.min(1, cap / Math.max(bm.width, bm.height));
      if (k >= 1 && typeof HTMLCanvasElement !== 'undefined' && bm instanceof HTMLCanvasElement) { m.srcs.push(bm); continue; }
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
      c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      try { bm.close?.(); } catch { /* not an ImageBitmap */ }
      m.srcs.push(c);
    }
    model.bitmaps = null;
    this.models.push(m); this._upload(m);
    return m;
  }
  /** free one GPU model (the scene drops the models an area does not use when it moves on) */
  remove(m) {
    const gl = this.gl, i = this.models.indexOf(m); if (i < 0) return;
    this.models.splice(i, 1);
    try { for (const p of m.prims) { if (p.vbo) gl.deleteBuffer(p.vbo); if (p.ibo) gl.deleteBuffer(p.ibo); if (p.sbo) gl.deleteBuffer(p.sbo); p.vbo = p.ibo = p.sbo = null; } for (const t of m.tex) if (t) gl.deleteTexture(t); } catch { /* context already gone */ }
    this.stats.bufBytes -= m.bufB ?? 0; this.stats.texBytes -= m.texB ?? 0; m.tex = [];
    for (const c of m.srcs) if (c && 'width' in c) { try { c.width = 1; c.height = 1; } catch { /* ImageBitmap */ } }
  }
  _upload(m) {
    const gl = this.gl; m.bufB = 0; m.texB = 0;
    for (const p of m.prims) {
      p.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, p.vbo); gl.bufferData(gl.ARRAY_BUFFER, p.data, gl.STATIC_DRAW);
      p.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx, gl.STATIC_DRAW);
      p.sbo = p.scount && (!p.su32 || this.u32) ? gl.createBuffer() : null; if (p.sbo) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.sbo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.sidx, gl.STATIC_DRAW); }
      { const b = p.data.byteLength + p.idx.byteLength + (p.sbo ? p.sidx.byteLength : 0); this.stats.bufBytes += b; m.bufB += b; }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    const pm = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL), fy = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    m.tex = m.srcs.map((src) => {
      if (!src) return null;
      const t = gl.createTexture(), w = src.width, h = src.height; gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      const pot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0, mip = (m.opts.mip ?? true) && (pot || this.gl2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      { const tb = Math.round(w * h * 4 * (mip ? 1.34 : 1)); this.stats.texBytes += tb; m.texB += tb; }
      return t;
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pm); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, fy);
  }
  /**
   * once per frame. env: {vp(16), eye[3], fog:{near,far,max,color[3]}, sunDir[3] (unit), sun[3], amb[3]},
   * noiseTex: fx.tex.noise or null, lp/lc: fx.lights.pos/.col (Float32Array, first 16 floats used) or null
   */
  begin(env, noiseTex = null, lp = null, lc = null) {
    const gl = this.gl, u = this.u;
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(u.uVP, false, env.vp);
    gl.uniform3f(u.uFog, env.fog.near, env.fog.far, env.fog.max);
    gl.uniform3fv(u.uFogCol, env.fog.color);
    gl.uniform3fv(u.uSunDir, env.sunDir); gl.uniform3fv(u.uSun, env.sun); gl.uniform3fv(u.uAmb, env.amb);
    gl.uniform3fv(u.uEye, env.eye);
    gl.uniform4fv(u.uKey, env.key ?? KEY0); gl.uniform1f(u.uRimK, env.rimK ?? 1);   // env.key [r, g, b, a] / env.rimK: the area's character light (stage.light.key / .rimK), absent = as before
    if (lp !== this._lp) { this._lp = lp; this._lpv = lp ? lp.subarray(0, NL * 4) : ZERO16; this._lcv = lc ? lc.subarray(0, NL * 4) : ZERO16; }   // views are made once per light list, not per frame
    gl.uniform4fv(u.uLP, this._lpv);
    const fk = env.fxK ?? 1; if (fk < 1) { const s = this._lcs ??= new Float32Array(NL * 4), v = this._lcv; for (let i = 0; i < s.length; i++) s[i] = (i & 3) === 3 ? v[i] : v[i] * fk; gl.uniform4fv(u.uLC, s); } else gl.uniform4fv(u.uLC, this._lcv);   // fxK: how much of the effects' lights falls on bodies (less while somebody speaks)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noiseTex ?? this.white); gl.activeTexture(gl.TEXTURE0);
    this.knee = 0.6; this.hasNoise = !!noiseTex; this._dye = null; gl.uniform4f(u.uDyA, 0, 0, 0, 0); this._heat = -1; this._face = null; gl.uniform4f(u.uHeat, 0, 9, 0, 0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    for (let k = 0; k < 5; k++) gl.enableVertexAttribArray(k);
    this.stats.draws = 0; this.stats.tris = 0;
  }
  /** one model. jm: joint matrices (Rig.jm) or null. M: world matrix. o: drawOpts() object (or null for defaults) */
  draw(m, jm, M, o) {
    const gl = this.gl, u = this.u;
    gl.uniform4fv(u.uJ, jm ?? this._id);
    gl.uniformMatrix4fv(u.uM, false, M);
    const tint = o ? o.tint : WHITE3, alpha = o ? o.alpha : 1, add = !!(o && o.add), blend = alpha < 1 || add, rim = o ? o.rim : RIM0;
    gl.uniform4f(u.uFx, o ? o.flash : 0, alpha, add ? 1 : 0, o ? o.solid : 0);
    gl.uniform4f(u.uRim, rim[0], rim[1], rim[2], rim[3]);
    { const l = o && o.lamp ? o.lamp : LAMP0; gl.uniform4f(u.uLD, l[0], l[1], l[2], 0); gl.uniform3f(u.uLK, l[4], l[5], l[6]); }
    gl.uniform1f(u.uKnee, this.knee ?? 0.6); gl.uniform2f(u.uWh, o ? o.wh : 0.3, o ? o.fold : 0);
    const dye = o ? o.dye : null; if (dye !== this._dye) { this._dye = dye; if (dye === null) gl.uniform4f(u.uDyA, 0, 0, 0, 0); else { gl.uniform4f(u.uDyA, dye[0], dye[1], dye[2], dye[3]); gl.uniform4f(u.uDyB, dye[4], dye[5], dye[6], dye[7]); } }
    { const h = o && o.heat >= 0 ? o.heat : -1, f = o && o.face ? o.face : null; if (h !== this._heat || f !== this._face) { this._heat = h; this._face = f; gl.uniform4f(u.uHeat, h >= 0 ? 1 + h : 0, f === null ? 9 : f[0], f === null ? 0 : f[1], f === null ? 0 : f[2]); } }
    gl.uniform4f(u.uDis, o && this.hasNoise ? o.dis : 0, o && o.pale ? -0.16 : 0.12, 0.012, o ? o.seed : 0);
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
    gl.depthMask(!blend);
    const cull = o ? o.cull : 1;
    if (!cull) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
    const P = m.prims;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (!p.vbo || (p.u32 && !this.u32)) continue;
      gl.bindTexture(gl.TEXTURE_2D, (p.image >= 0 && m.tex[p.image]) || this.white);
      gl.uniform3f(u.uTint, tint[0] * p.color[0], tint[1] * p.color[1], tint[2] * p.color[2]);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ibo);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 12);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE, 24);
      gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, STRIDE, 32);
      gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, STRIDE, 36);
      gl.drawElements(gl.TRIANGLES, p.count, p.u32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
      this.stats.draws++; this.stats.tris += p.count / 3;
    }
  }
  /** back to the state the other renderers expect */
  end() { const gl = this.gl; gl.disableVertexAttribArray(4); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.depthMask(true); gl.cullFace(gl.BACK); gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  destroy() {
    const gl = this.gl;
    try {
      for (const m of this.models) { for (const p of m.prims) { if (p.vbo) gl.deleteBuffer(p.vbo); if (p.ibo) gl.deleteBuffer(p.ibo); if (p.sbo) gl.deleteBuffer(p.sbo); } for (const t of m.tex) if (t) gl.deleteTexture(t); }
      if (this.white) gl.deleteTexture(this.white);
      if (this.prog) gl.deleteProgram(this.prog);
    } catch { /* context already gone */ }
    for (const m of this.models) for (const c of m.srcs) if (c && 'width' in c) { try { c.width = 1; c.height = 1; } catch { /* ImageBitmap */ } }
    this.models.length = 0; this.white = null;
  }
}
