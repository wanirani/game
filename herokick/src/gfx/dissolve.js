// src/gfx/dissolve.js — 부드러운 화면 전환 (겹쳐 넘기기). 떠나는 그림 한 장을 다 그린 3D 그림 위(HUD 아래)에 얹고 천천히 걷는다.
//# allFunctionsCalledOnLoad
// 골 장면에서만 쓴다: 넣은 선수가 멀 때 · 다시 보기로 · 킥오프나 종료 화면으로. 글자(HUD)는 그대로 있고 그림만 넘어간다.
// 지난 프레임의 그림은 화면에 낸 뒤 비워지므로(preserveDrawingBuffer 없음) 같은 자세로 한 번 더 그려서 그 자리에서 베낀다.
// 베낀 그림은 칩 안에만 있다: 화면 → 질감 한 장(copyTexSubImage2D) → stage.render 끝에 네모 하나. 2D 캔버스로 옮기면 칩에서 도로 꺼내 오느라
// 골마다 두세 번 10 ms 넘게 멈췄다. 질감과 셰이더는 경기가 시작될 때 막 뒤에서 만든다 (ready).
// 길이는 경기 틱으로 잰다 — 일시정지에는 멈춘다. 그림을 베낄 수 없으면 어두운 한 겹으로 짧게 지나간다.

import * as THREE from './three.js';

const DARK = new THREE.Color(0x0b / 255, 0x08 / 255, 0x06 / 255);     // 화면에 나가는 값 그대로 (색 공간을 옮기지 않는다)

export class Dissolve {
  constructor(ctx) {
    this.ctx = ctx;
    this.tex = null;
    this.from = -1;
    this.len = 0;
    this.on = false;
    this.quad = null;
    this.hot = false;
  }

  _renderer() { const st = this.ctx.stage; return (st && st.renderer && st.renderer.domElement && typeof st.render === 'function' && st.renderer) || null; }

  /** 화면 크기의 질감 한 장. 크기가 바뀐 때에만 새로 잡는다 */
  _fit(r) {
    const { width: w, height: h } = r.domElement, t = this.tex;
    if (!(w > 0 && h > 0)) return false;
    if (t && t.image.width === w && t.image.height === h) return true;
    if (t) t.dispose();
    const n = this.tex = new THREE.FramebufferTexture(w, h), a = r.getContext().getContextAttributes();
    n.internalFormat = a && a.alpha ? 'RGBA8' : 'RGB8';                       // 화면에 투명이 없으면 질감에도 없어야 베낄 수 있다
    if (!(a && a.alpha)) n.format = THREE.RGBFormat;
    r.initTexture(n);
    this.quad.mat.uniforms.tex.value = n;
    return true;
  }

  /** 막 뒤에서: 네모 · 셰이더 · 질감을 미리 */
  ready() {
    const r = this._renderer();
    if (!r) return false;
    if (!this.quad) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { tex: { value: null }, o: { value: 1 }, dark: { value: 0 }, ink: { value: DARK } },
        vertexShader: 'varying vec2 at;\nvoid main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader: 'uniform sampler2D tex;\nuniform float o, dark;\nuniform vec3 ink;\nvarying vec2 at;\nvoid main() { gl_FragColor = vec4( mix( texture2D( tex, at ).rgb, ink, dark ), o ); }',
        transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene();
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.matrixWorldAutoUpdate = false;
      scene.add(mesh);
      this.quad = { mat, geo, scene, eye: new THREE.Camera() };
      this.quad.eye.matrixWorldAutoUpdate = false;
      const was = r.getRenderTarget();
      r.setRenderTarget(null);
      try { r.compile(scene, this.quad.eye); } finally { r.setRenderTarget(was); }
    }
    if (!this._fit(r)) return false;
    if (!this.on && !this.hot) {                       // 네모의 꼭짓점과 질감이 칩에 오르게 한 번 그린다 (진하기 0: 보이지 않는다)
      this.hot = true;
      this.quad.mat.uniforms.o.value = 0;
      this.paint(r);
    }
    return true;
  }

  /** 지금 그림을 베껴 얹고 tick 부터 len 틱에 걸쳐 걷는다. 새 자세가 장면에 놓이기 전에 부른다 */
  start(tick, len) {
    if (!(len > 0)) return false;
    let ok = false;
    try {
      ok = this.ready();
      if (!this.quad) return false;
      if (ok) {
        const st = this.ctx.stage, r = st.renderer, sm = r.shadowMap, auto = sm.autoUpdate;
        st.over = null;
        sm.autoUpdate = false;                       // 바로 앞 프레임과 같은 자세라 그림자 지도는 그대로 쓴다: 이 틱은 그림을 두 번 그리므로 한 번 몫을 덜어 준다
        try { st.render(); } finally { sm.autoUpdate = auto; }
        r.setRenderTarget(null);
        r.copyFramebufferToTexture(this.tex);
      }
    } catch { ok = false; }
    if (!this.quad) return false;
    this.quad.mat.uniforms.dark.value = ok ? 0 : 1;
    this.on = true; this.from = tick; this.len = len;
    this.ctx.stage.over = this;
    this.step(tick);
    return true;
  }

  /** 프레임마다: tick(소수 포함)에 맞는 진하기 */
  step(tick) {
    if (!this.on) return;
    const u = (tick - this.from) / this.len;
    if (!(u < 1) || u < -1) { this.stop(); return; }
    const t = u < 0 ? 0 : u;
    this.quad.mat.uniforms.o.value = Math.round((1 - t * t * (3 - 2 * t)) * 100) / 100;
  }

  /** stage.render 의 끝에서: 다 그린 그림 위에 얹는다 */
  paint(r) {
    const { scene, eye } = this.quad, clear = r.autoClear, was = r.getRenderTarget();
    r.autoClear = false;
    r.setRenderTarget(null);
    try { r.render(scene, eye); } finally { r.autoClear = clear; r.setRenderTarget(was); }
  }

  stop() {
    this.on = false;
    const st = this.ctx.stage;
    if (st && st.over === this) st.over = null;
  }

  dispose() {
    this.stop();
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    if (this.quad) { this.quad.mat.dispose(); this.quad.geo.dispose(); this.quad = null; this.hot = false; }
  }
}
