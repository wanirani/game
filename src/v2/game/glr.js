// v2g (copied from src/v2/b/glr.js, B stays frozen) — 작은 WebGL 렌더러 (손으로 쓴 것, 라이브러리 없음). docs/v2/proto_b.md §2
// 셰이더 1개 · 정점 형식 1개(28바이트: 위치 3f, uv 2f, 색 4ub(×2), 부가 4ub[섞기, 번쩍임, 깊이 당김, 안개]).
// 텍스처는 모두 미리 곱한 알파 → blendFunc(ONE, ONE_MINUS_SRC_ALPHA) 하나로 보통 그림과 더하기 빛을 같이 그린다.
// WebGL2 를 먼저 시도하고 없으면 WebGL1 (GLSL ES 1.00 만 쓴다). 컨텍스트를 잃으면 lost = true, 돌아오면 자원을 다시 만든다.
import { VERT_BYTES } from '../b/world.js';

const VS = `
attribute vec3 aPos; attribute vec2 aUV; attribute vec4 aCol; attribute vec4 aExt;
uniform mat4 uVP; uniform vec3 uFog; uniform float uBiasK; uniform float uWind; uniform float uLitN; uniform vec4 uLitP[3]; uniform vec3 uLitC[3]; uniform vec4 uLitB;   // PIECE 2: uLit* = up to three warm lights of candles that burn (lights.js), inside the box x0 x1 z0 z1 only; uLitN 0 = off   // uWind: seconds, 0 = off (LOOK2: grass, reeds, ivy and flowers of the static meshes carry 255 - sway in aExt.x - env/life.js)
varying vec2 vUV; varying vec4 vCol; varying vec3 vExt; varying float vW;
void main() {
  vec3 q = aPos; float al = aExt.x;
  if (uWind > 0.0) { q.x += (1.0 - al) * 51.0 * (0.65 * sin(uWind * 1.7 + aPos.x * 0.021 + aPos.z * 0.013) + 0.35 * sin(uWind * 4.3 + aPos.x * 0.09)); al = 1.0; }
  vec4 p = uVP * vec4(q, 1.0);
  float f = clamp((p.w - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  p.z -= aExt.z * 255.0 * uBiasK;
  vW = p.w; gl_Position = p; vUV = aUV; vCol = aCol * 1.9921875;
  if (uLitN > 0.0) {
    vec3 L = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 d = aPos - uLitP[i].xyz; float k = clamp(1.0 - dot(d, d) * uLitP[i].w, 0.0, 1.0); L += uLitC[i] * (k * k); }
    vec2 e = max(uLitB.xz - aPos.xz, aPos.xz - uLitB.yw); vCol.rgb += L * clamp(1.0 - max(e.x, e.y) / 50.0, 0.0, 1.0) * (0.35 + vCol.rgb);
  }
  vExt = vec3(al, aExt.y, f * (2.0 - f) * uFog.z * aExt.w);
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex; uniform vec3 uFogCol; uniform float uFine;   // MEND3: uFine = the texture's side in texels while a talk's camera stands near (0 = off: no cost in play): a grain finer than the texels lies over the blurred stones
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gn(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
varying vec2 vUV; varying vec4 vCol; varying vec3 vExt; varying float vW;
void main() {
  vec4 t = texture2D(uTex, vUV);
  if (uFine > 0.0) { float k = clamp(1.5 - vW / 420.0, 0.0, 1.0); if (k > 0.0) { vec2 g = vUV * uFine; float n = gn(g * 1.1) * 0.5 + gn(g * 2.5 + 7.0) * 0.5 - 0.5; t.rgb *= 1.0 + k * n * 0.3; } }
  vec3 rgb = mix(t.rgb * vCol.rgb, vec3(t.a), vExt.y) * vCol.a;
  float a = t.a * vCol.a * vExt.x;
  gl_FragColor = vec4(mix(rgb, uFogCol * a, vExt.z), a);
}`;

export class GLR {
  /** 실패하면 예외 (WebGL 없음). forceGL1: WebGL1 경로 시험용 (?v2gl=1) */
  constructor({ forceGL1 = false, antialias = false, aniso = 1 } = {}) {   // aniso: how many looks along a slanted face (the floor before a low camera was one smear: the coarse picture was taken for both ways)
    const cv = document.createElement('canvas');
    cv.width = 16; cv.height = 16;
    const opts = { alpha: false, antialias: !!antialias, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', desynchronized: false };
    let gl = null, v2 = false;
    if (!forceGL1) { try { gl = cv.getContext('webgl2', opts); v2 = !!gl; } catch { gl = null; } }
    if (!gl) { try { gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts); } catch { gl = null; } }
    if (!gl) throw new Error('WebGL 을 쓸 수 없습니다');
    this.aniso = aniso; this._an = null; this._anK = 1;
    this.canvas = cv; this.gl = gl; this.webgl2 = v2; this.lost = false; this.restored = 0;
    this.texList = [];        // {tex, src(), w, h, opts, bytes} — 컨텍스트 복구 때 src() 로 다시 올린다
    this.meshList = [];       // {buf, data, count}
    this.stats = { draws: 0, tris: 0, texBytes: 0, bufBytes: 0, uploads: 0, uploadPx: 0 };
    this._onLost = (e) => { e.preventDefault(); this.lost = true; };
    this._onRestored = () => { try { this._initGL(); this.lost = false; this.restored++; } catch (err) { console.error('[v2g] GL restore failed', err); } };
    cv.addEventListener('webglcontextlost', this._onLost, false);
    cv.addEventListener('webglcontextrestored', this._onRestored, false);
    this.dyn = { cap: 0, buf: null, ab: null, f: null, u: null };
    this._growDyn(900 * 6);
    this._initGL();
  }
  _growDyn(verts) {
    const d = this.dyn; d.cap = verts; d.ab = new ArrayBuffer(verts * VERT_BYTES); d.f = new Float32Array(d.ab); d.u = new Uint8Array(d.ab);
    if (d.buf && !this.lost) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, d.buf); gl.bufferData(gl.ARRAY_BUFFER, d.ab.byteLength, gl.DYNAMIC_DRAW); }
  }
  _initGL() {
    const gl = this.gl;
    this._an = this.aniso > 1 ? gl.getExtension('EXT_texture_filter_anisotropic') ?? gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') : null; this._anK = this._an ? Math.min(this.aniso, gl.getParameter(this._an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 1;   // (asked again after a lost context)
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('GLSL: ' + gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    ['aPos', 'aUV', 'aCol', 'aExt'].forEach((n, i) => gl.bindAttribLocation(pr, i, n));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('GL link: ' + gl.getProgramInfoLog(pr));
    this.prog = pr;
    this.u = { vp: gl.getUniformLocation(pr, 'uVP'), fog: gl.getUniformLocation(pr, 'uFog'), fogCol: gl.getUniformLocation(pr, 'uFogCol'), bias: gl.getUniformLocation(pr, 'uBiasK'), wind: gl.getUniformLocation(pr, 'uWind'), fine: gl.getUniformLocation(pr, 'uFine'), litN: gl.getUniformLocation(pr, 'uLitN'), litP: gl.getUniformLocation(pr, 'uLitP[0]'), litC: gl.getUniformLocation(pr, 'uLitC[0]'), litB: gl.getUniformLocation(pr, 'uLitB'), tex: gl.getUniformLocation(pr, 'uTex') };
    gl.useProgram(pr); gl.uniform1i(this.u.tex, 0);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.frontFace(gl.CCW); gl.cullFace(gl.BACK);
    this.dyn.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.buf); gl.bufferData(gl.ARRAY_BUFFER, this.dyn.ab.byteLength, gl.DYNAMIC_DRAW);
    this.stats.texBytes = 0; this.stats.bufBytes = this.dyn.ab.byteLength;
    for (const m of this.meshList) this._uploadMesh(m);
    for (const t of this.texList) this._uploadTex(t);
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  }
  info() {
    const gl = this.gl; let r = '';
    try { const e = gl.getExtension('WEBGL_debug_renderer_info'); r = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch { r = '?'; }
    return { api: this.webgl2 ? 'webgl2' : 'webgl1', renderer: String(r), maxTex: this.maxTex };
  }
  // ── 자원 ──
  mesh(data, count) { const m = { buf: null, data, count }; this.meshList.push(m); if (!this.lost) this._uploadMesh(m); return m; }
  _uploadMesh(m) { const gl = this.gl; m.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); this.stats.bufBytes += m.data.byteLength; }
  /** src: () => 캔버스·이미지 (복구 때 다시 부른다). opts: {repeat, mip, w, h(빈 텍스처 크기), dynamic} */
  texture(src, opts = {}) { const t = { tex: null, src, opts, w: 0, h: 0, bytes: 0 }; this.texList.push(t); if (!this.lost) this._uploadTex(t); return t; }
  /** gives one texture back (an area's pictures when he has left it) */
  freeTexture(t) { const i = this.texList.indexOf(t); if (i < 0) return; this.texList.splice(i, 1); if (t.tex && !this.lost) { this.gl.deleteTexture(t.tex); this.stats.texBytes -= t.bytes; } t.tex = null; }
  _uploadTex(t) {
    const gl = this.gl, o = t.opts;
    t.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    const s = t.src ? t.src() : null;
    if (o.w) { t.w = o.w; t.h = o.h; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); if (s) this.update(t, s, s.height); } else { t.w = s.width; t.h = s.height; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); }
    const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); if (this._an) gl.texParameterf(gl.TEXTURE_2D, this._an.TEXTURE_MAX_ANISOTROPY_EXT, this._anK); }
    t.bytes = Math.round(t.w * t.h * 4 * (o.mip ? 1.34 : 1)); this.stats.texBytes += t.bytes;
  }
  /** 동적 텍스처 갱신: 캔버스의 위쪽 usedH 줄만 올린다 (WebGL1 은 통째로) */
  update(t, canvas, usedH) {
    if (this.lost || !t.tex) return;
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t.tex);
    const h = Math.max(1, Math.min(canvas.height, Math.ceil(usedH)));
    if (this.webgl2) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, canvas.width, h, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    this.stats.uploads++; this.stats.uploadPx = canvas.width * (this.webgl2 ? h : canvas.height);
  }
  // ── 프레임 ──
  resize(w, h) { const cv = this.canvas; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  begin(vp, fog, clear, A = 1) {
    const gl = this.gl, cv = this.canvas;
    this.stats.draws = 0; this.stats.tris = 0; this.stats.uploads = 0;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(clear[0], clear[1], clear[2], 1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.vp, false, vp);
    gl.uniform3f(this.u.fog, fog.near, fog.far, fog.max);
    gl.uniform3f(this.u.fogCol, fog.color[0], fog.color[1], fog.color[2]);
    gl.uniform1f(this.u.wind, 0); gl.uniform1f(this.u.fine, 0); gl.uniform1f(this.u.litN, 0); gl.uniform1f(this.u.bias, A);   // 깊이 당김: 클립 z = A·(뷰 깊이) + B 이므로 d 만큼 당기려면 A·d 를 뺀다
    gl.activeTexture(gl.TEXTURE0);
  }
  _attribs() {
    const gl = this.gl;
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERT_BYTES, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, VERT_BYTES, 12);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, VERT_BYTES, 20);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, VERT_BYTES, 24);
  }
  /** LOOK2: the wind over the area's meshes from here on: seconds (0 = off, for everything else: its aExt.x is the alpha) */
  /** MEND3: a grain over the stones from here on (n = texels of a texture's side, 0 = off) */
  fine(n) { this.gl.uniform1f(this.u.fine, n); }
  wind(t) { this.gl.uniform1f(this.u.wind, t); }
  /** PIECE 2: from here on the world stands in the warm light of up to three thirds of a room: P = 3 x [x, y, z, 1/r2], C = 3 x [r, g, b] (0 = dark), B = [x0, x1, z0, z1] the room. litOff() before anything that is not the world */
  lit(P, C, B) { const gl = this.gl; gl.uniform1f(this.u.litN, 1); gl.uniform4fv(this.u.litP, P); gl.uniform3fv(this.u.litC, C); gl.uniform4fv(this.u.litB, B); }
  litOff() { this.gl.uniform1f(this.u.litN, 0); }
  /** 불투명 세계 메시 */
  drawMesh(m, t) {
    const gl = this.gl; if (!m.buf || !t.tex) return;
    gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.depthMask(true);
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); this._attribs();
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
    this.stats.draws++; this.stats.tris += m.count / 3;
  }
  /** 동적 스프라이트 묶음 (dyn 버퍼의 first..first+count 정점). depth: 깊이 시험 여부 */
  uploadDyn(verts) { const gl = this.gl, d = this.dyn; gl.bindBuffer(gl.ARRAY_BUFFER, d.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.u.subarray(0, verts * VERT_BYTES)); this._attribs(); }
  drawDyn(t, first, count, depthTest = true) {
    const gl = this.gl; if (!count || !t.tex) return;
    gl.enable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    if (depthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.drawArrays(gl.TRIANGLES, first, count);
    if (!depthTest) gl.enable(gl.DEPTH_TEST);
    this.stats.draws++; this.stats.tris += count / 3;
  }
  finish() { this.gl.finish(); }
  destroy() {
    const gl = this.gl, cv = this.canvas;
    cv.removeEventListener('webglcontextlost', this._onLost, false); cv.removeEventListener('webglcontextrestored', this._onRestored, false);
    try {
      for (const t of this.texList) if (t.tex) gl.deleteTexture(t.tex);
      for (const m of this.meshList) if (m.buf) gl.deleteBuffer(m.buf);
      if (this.dyn.buf) gl.deleteBuffer(this.dyn.buf);
      if (this.prog) gl.deleteProgram(this.prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();   // 드로잉 버퍼·컨텍스트를 바로 돌려준다
    } catch { /* 이미 잃은 컨텍스트 */ }
    this.texList.length = 0; this.meshList.length = 0;
    cv.width = 1; cv.height = 1;
    this.lost = true;
  }
}

// Dynamic vertex writer (one sprite = 6 vertices). No closures: nothing is allocated per quad.
const q2 = (k) => (k <= 0 ? 0 : k >= 2 ? 255 : (k * 127.5 + 0.5) | 0), q1 = (k) => (k <= 0 ? 0 : k >= 1 ? 255 : (k * 255 + 0.5) | 0);
const CORNER = [0, 1, 2, 0, 2, 3];
export class SpriteBatch {
  constructor(glr) { this.glr = glr; this.n = 0; }
  reset() { this.n = 0; }
  /** LIGHT: n finished vertices (a Uint8Array of n x VERT_BYTES written by another batch) */
  copy(u8, n) {
    let d = this.glr.dyn;
    while (this.n + n > d.cap) { const old = d.u; this.glr._growDyn(d.cap * 2); d = this.glr.dyn; d.u.set(old); }
    d.u.set(u8, this.n * VERT_BYTES); this.n += n;
  }
  /** four corners (bottom-left, bottom-right, top-right, top-left) in world space + uv rect + colour */
  quad(p, u0, v0, u1, v1, r, g, b, a, mode = 1, flash = 0, bias = 0, fog = 1) {
    let d = this.glr.dyn;
    if (this.n + 6 > d.cap) { const old = d.u; this.glr._growDyn(d.cap * 2); d = this.glr.dyn; d.u.set(old); }
    const f = d.f, u = d.u;
    const cr = q2(r), cg = q2(g), cb = q2(b), ca = q2(a), e0 = q1(mode), e1 = q1(flash), e2 = bias | 0, e3 = q1(fog);
    for (let k = 0; k < 6; k++) {
      const i = CORNER[k], o = this.n * 7, c = this.n * VERT_BYTES + 20;
      f[o] = p[i * 3]; f[o + 1] = p[i * 3 + 1]; f[o + 2] = p[i * 3 + 2]; f[o + 3] = i === 1 || i === 2 ? u1 : u0; f[o + 4] = i >= 2 ? v0 : v1;
      u[c] = cr; u[c + 1] = cg; u[c + 2] = cb; u[c + 3] = ca; u[c + 4] = e0; u[c + 5] = e1; u[c + 6] = e2; u[c + 7] = e3;
      this.n++;
    }
  }
  /** PERF: the same quad with every fraction handed over in C = Float64Array [r, g, b, a, fog] and the uv rectangle as the sprite itself: a number with a fraction passed as an argument is a 16-byte box each time */
  quadC(p, uv, C, mode, flash, bias) {
    let d = this.glr.dyn;
    if (this.n + 6 > d.cap) { const old = d.u; this.glr._growDyn(d.cap * 2); d = this.glr.dyn; d.u.set(old); }
    const f = d.f, u = d.u, u0 = uv.u0, v0 = uv.v0, u1 = uv.u1, v1 = uv.v1;
    const cr = q2(C[0]), cg = q2(C[1]), cb = q2(C[2]), ca = q2(C[3]), e0 = mode ? 255 : 0, e1 = flash ? 255 : 0, e2 = bias | 0, e3 = q1(C[4]);
    for (let k = 0; k < 6; k++) {
      const i = CORNER[k], o = this.n * 7, c = this.n * VERT_BYTES + 20;
      f[o] = p[i * 3]; f[o + 1] = p[i * 3 + 1]; f[o + 2] = p[i * 3 + 2]; f[o + 3] = i === 1 || i === 2 ? u1 : u0; f[o + 4] = i >= 2 ? v0 : v1;
      u[c] = cr; u[c + 1] = cg; u[c + 2] = cb; u[c + 3] = ca; u[c + 4] = e0; u[c + 5] = e1; u[c + 6] = e2; u[c + 7] = e3;
      this.n++;
    }
  }
}
