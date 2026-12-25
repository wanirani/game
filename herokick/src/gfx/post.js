// src/gfx/post.js — 후처리 (ARCHITECTURE 12.2 · 17.1절). 담당 gfx-stage.
// RenderPass → UnrealBloomPass(문턱 1.0) → 색 보정(비네트 · 채도 · 색조 · 노출) → OutputPass → FXAA.
// low 단계는 후처리 없이 바로 그리고, setGrade 는 #hk-fx2d 위의 반투명 판으로 흉내 낸다.

import * as THREE from './three.js';
import { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, FXAAShader } from './three.js';

export const GRADE_DEFAULT = Object.freeze({ saturation: 1, tint: '#ffffff', tintAmount: 0, vignette: 0.2, exposure: 1 });
const BLOOM = { strength: 0.55, radius: 0.35, threshold: 1.0 };

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0 },
    uVignette: { value: 0.2 }, uExposure: { value: 1 }, uAspect: { value: 16 / 9 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSat, uTintAmt, uVignette, uExposure, uAspect;
    uniform vec3 uTint;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uExposure;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = mix(col, l * uTint * 1.6, uTintAmt);
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0);
      col *= 1.0 - uVignette * smoothstep(0.25, 0.75, length(p) * 1.15);
      gl_FragColor = vec4(col, c.a);
    }`,
};

/** grade 의 일부 → 완전한 값. null 이면 기본값. 순수 함수 */
export function fullGrade(grade) { return { ...GRADE_DEFAULT, ...(grade || {}) }; }

function lerpGrade(a, b, t) {
  const ca = new THREE.Color(a.tint), cb = new THREE.Color(b.tint);
  return {
    saturation: a.saturation + (b.saturation - a.saturation) * t,
    tint: '#' + ca.lerp(cb, t).getHexString(),
    tintAmount: a.tintAmount + (b.tintAmount - a.tintAmount) * t,
    vignette: a.vignette + (b.vignette - a.vignette) * t,
    exposure: a.exposure + (b.exposure - a.exposure) * t,
  };
}

/** low 단계의 흉내: 회색(채도) · 색조 · 비네트 · 어둡게 판 넷 */
function createPlate(host) {
  if (!host || typeof document === 'undefined') return null;
  const root = document.createElement('div');
  root.dataset.hkGrade = '1';
  Object.assign(root.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '0' });
  const mk = (blend) => {
    const d = document.createElement('div');
    Object.assign(d.style, { position: 'absolute', inset: '0', opacity: '0', mixBlendMode: blend });
    root.appendChild(d);
    return d;
  };
  const sat = mk('saturation'); sat.style.background = '#808080';
  const tint = mk('color');
  const dark = mk('multiply'); dark.style.background = '#000000';
  const vig = mk('normal'); vig.style.background = 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.85) 100%)';
  host.appendChild(root);
  return {
    apply(g) {
      sat.style.opacity = String(Math.max(0, Math.min(1, 1 - g.saturation)));
      tint.style.background = g.tint;
      tint.style.opacity = String(Math.max(0, Math.min(1, g.tintAmount * 0.6)));
      dark.style.opacity = String(Math.max(0, Math.min(1, 1 - g.exposure)));
      vig.style.opacity = String(Math.max(0, Math.min(1, g.vignette)));
    },
    dispose() { root.remove(); },
  };
}

/**
 * createPost({ renderer, scene, camera, quality, fx2d }) → Post
 * Post = { render(), compile(object), setSize(w, h, pr), setGrade(grade, s), setBloom(scale, s), update(dt), rebuild(quality), passes, dispose() }
 */
export function createPost({ renderer, scene, camera, quality, fx2d }) {
  const state = {
    q: quality, composer: null, bloom: null, grade: null, fxaa: null, plate: null,
    w: 1, h: 1, pr: 1,
    from: fullGrade(null), to: fullGrade(null), cur: fullGrade(null), t: 1, dur: 0,
    bloomScale: 1, bloomFrom: 1, bloomTo: 1, bt: 1, bdur: 0, bloomOff: false,
  };

  function disposeChain() {
    if (state.composer) {
      for (const p of state.composer.passes) if (p.dispose) p.dispose();
      state.composer.renderTarget1.dispose();
      state.composer.renderTarget2.dispose();
    }
    state.composer = null; state.bloom = null; state.grade = null; state.fxaa = null;
    if (state.plate) { state.plate.dispose(); state.plate = null; }
  }

  function build() {
    disposeChain();
    const q = state.q;
    const usePost = q.name !== 'low' && (q.post.bloom > 0 || q.post.grade || q.post.fxaa || q.post.msaa);
    if (!usePost) { state.plate = createPlate(fx2d); applyGrade(); return; }
    const rt = new THREE.WebGLRenderTarget(state.w * state.pr, state.h * state.pr, { type: THREE.HalfFloatType, samples: q.post.msaa || 0 });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(state.pr);
    composer.setSize(state.w, state.h);
    composer.addPass(new RenderPass(scene, camera));
    if (q.post.bloom > 0) {
      state.bloom = new UnrealBloomPass(new THREE.Vector2(state.w, state.h), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
      state.bloom.enabled = !state.bloomOff;
      composer.addPass(state.bloom);
    }
    state.grade = new ShaderPass(GradeShader);
    composer.addPass(state.grade);
    composer.addPass(new OutputPass());
    if (q.post.fxaa) { state.fxaa = new ShaderPass(FXAAShader); composer.addPass(state.fxaa); }
    state.composer = composer;
    resizeChain();
    applyGrade();
  }

  function resizeChain() {
    const c = state.composer;
    if (!c) return;
    c.setPixelRatio(state.pr);
    c.setSize(state.w, state.h);
    if (state.bloom) {
      const k = Math.max(0.25, state.q.post.bloom);
      state.bloom.setSize(Math.round(state.w * state.pr * k), Math.round(state.h * state.pr * k));
    }
    if (state.fxaa) state.fxaa.material.uniforms.resolution.value.set(1 / (state.w * state.pr), 1 / (state.h * state.pr));
    if (state.grade) state.grade.uniforms.uAspect.value = state.w / Math.max(1, state.h);
  }

  function applyGrade() {
    const g = state.cur;
    if (state.grade) {
      const u = state.grade.uniforms;
      u.uSat.value = g.saturation;
      u.uTint.value.set(g.tint);
      u.uTintAmt.value = g.tintAmount;
      u.uVignette.value = g.vignette;
      u.uExposure.value = g.exposure;
    }
    if (state.plate) state.plate.apply(g);
    if (state.bloom) state.bloom.strength = BLOOM.strength * state.bloomScale;
  }

  build();

  return {
    get composer() { return state.composer; },
    get grade() { return { ...state.cur }; },
    render() {
      if (state.composer) state.composer.render();
      else renderer.render(scene, camera);
    },
    /** object 의 재질을 미리 짠다. 경기를 그리는 표적을 걸고 짜야 한다: 표적마다 색 공간 · 톤 매핑이 달라 다른 프로그램이 된다 */
    compile(object) {
      const was = renderer.getRenderTarget();
      if (state.composer) renderer.setRenderTarget(state.composer.readBuffer);
      try { renderer.compile(object, camera, scene); } finally { renderer.setRenderTarget(was); }
    },
    /** 후처리 단계들의 재질도 미리: 그 단계가 그릴 표적에 맞춰 짤 일의 목록 (gfx/warmup.js). OutputPass 는 처음 그릴 때 제 모양을 정하므로 뺀다 */
    chain() {
      const c = state.composer, jobs = [];
      if (!c) return jobs;
      const live = c.passes.filter((p) => p.enabled), end = live[live.length - 1];
      // 단계들이 쓰는 판과 같은 도형이어야 같은 프로그램이다 (법선이 있으면 다른 열쇠가 된다)
      const geo = new THREE.PlaneGeometry(2, 2); geo.deleteAttribute('normal');
      const quad = new THREE.Mesh(geo), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      for (const p of live) {
        if (p.isOutputPass) continue;
        for (const v of Object.values(p)) for (const m of Array.isArray(v) ? v : [v]) {
          if (!m || !m.isShaderMaterial) continue;
          jobs.push(() => {
            const was = renderer.getRenderTarget();
            quad.material = m;
            renderer.setRenderTarget(p === end ? null : c.readBuffer);
            try { renderer.compile(quad, eye); } catch { /* 처음 그릴 때 짠다 */ } finally { renderer.setRenderTarget(was); }
          });
        }
      }
      return jobs;
    },
    setSize(w, h, pr) {
      state.w = Math.max(1, w); state.h = Math.max(1, h); state.pr = pr;
      resizeChain();
    },
    setGrade(grade, seconds = 0) {
      state.from = { ...state.cur };
      state.to = fullGrade(grade);
      state.dur = Math.max(0, seconds || 0);
      state.t = state.dur > 0 ? 0 : 1;
      if (state.t >= 1) { state.cur = { ...state.to }; applyGrade(); }
    },
    setBloom(scale, seconds = 0) {
      state.bloomFrom = state.bloomScale; state.bloomTo = scale;
      state.bdur = Math.max(0, seconds || 0); state.bt = state.bdur > 0 ? 0 : 1;
      if (state.bt >= 1) { state.bloomScale = scale; applyGrade(); }
    },
    /** 빛 번짐 단계를 건너뛴다 (경기 중의 자동 조절). 사슬은 그대로 두므로 새로 짜는 것이 없다 */
    setBloomOff(off) { state.bloomOff = off; if (state.bloom) state.bloom.enabled = !off; },
    update(dt) {
      let dirty = false;
      if (state.t < 1) {
        state.t = Math.min(1, state.t + dt / state.dur);
        state.cur = lerpGrade(state.from, state.to, state.t);
        dirty = true;
      }
      if (state.bt < 1) {
        state.bt = Math.min(1, state.bt + dt / state.bdur);
        state.bloomScale = state.bloomFrom + (state.bloomTo - state.bloomFrom) * state.bt;
        dirty = true;
      }
      if (dirty) applyGrade();
    },
    rebuild(q) { if (q) state.q = q; build(); },
    dispose() { disposeChain(); },
  };
}
