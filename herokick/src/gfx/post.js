// src/gfx/post.js — 후처리 (ARCHITECTURE 12.2 · 17.1절). 담당 gfx-stage · 빠르기는 core.
//# allFunctionsCalledOnLoad
// 장면(밝기가 1을 넘는 넓은 색) → 빛 번짐의 작은 그림들 → 마무리 한 장(빛 번짐 더하기 · 색 보정 · 톤 매핑 · 화면 색을 한 번에) → 계단 지우기(FXAA)로 화면에.
//   화면 크기의 그림은 셋뿐이다: 장면 · 마무리 · 화면. 넓은 색을 쓰는 것은 장면 하나다.
//   뒤의 단계는 장면을 그리던 renderer.render 의 끝(scene.onAfterRender)에서 바로 그린다: 단계마다 render() 를 새로 부르면 그때마다 장면 갈무리를 처음부터 한다.
//   해상도의 계단(setScale)은 표적을 새로 만들지 않고 그 왼쪽 아래 한 부분에만 그린다. 화면의 크기는 그대로라 바꾸는 순간에 멈칫하지 않는다.
// low 단계는 후처리 없이 바로 그리고, setGrade 는 #hk-fx2d 위의 반투명 판으로 흉내 낸다.

import * as THREE from './three.js';
import { UnrealBloomPass, FXAAShader } from './three.js';
import { seeAll } from './matrix.js';

export const GRADE_DEFAULT = Object.freeze({ saturation: 1, tint: '#ffffff', tintAmount: 0, vignette: 0.2, exposure: 1 });
const BLOOM = { strength: 0.55, radius: 0.35, threshold: 1.0 };

const VERT = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// 식과 차례는 옛 사슬(빛 번짐을 더하기로 얹기 → 색 보정 → three 의 OutputPass)과 같다
// uPart: xy = 그린 부분의 몫, zw = 그 안에서 읽을 수 있는 끝
const FINAL = {
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tScene, tBloom;
    uniform float uBloom, uSat, uTintAmt, uVignette, uExposure, uAspect;
    uniform vec3 uTint;
    uniform vec4 uPart;
    varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    void main() {
      vec3 col = texture2D(tScene, min(vUv * uPart.xy, uPart.zw)).rgb;
      if (uBloom > 0.0) col += texture2D(tBloom, vUv).rgb;
      col *= uExposure;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = mix(col, l * uTint * 1.6, uTintAmt);
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0);
      col *= 1.0 - uVignette * smoothstep(0.25, 0.75, length(p) * 1.15);
      gl_FragColor = sRGBTransferOETF(vec4(ACESFilmicToneMapping(col), 1.0));
    }`,
};

/**
 * 계단 지우기: three 의 FXAA 그대로이고, 읽는 차례만 다르다. 네 이웃으로 이미 '건너뛸 점' 이 정해지므로 대부분의 점은 모서리 네 곳을 읽지 않는다 (열 번 → 다섯 번).
 * 그린 부분 밖은 읽지 않게 자리를 묶는다.
 */
function fxaaSource() {
  let s = FXAAShader.fragmentShader;
  const swap = (from, to) => { if (!s.includes(from)) throw new Error('FXAA: ' + from.slice(0, 40)); s = s.replace(from, to); };
  swap('uniform vec2 resolution;', 'uniform vec2 resolution;\nuniform vec4 uPart;');
  swap('return texture( tex2D, uv );', 'return texture( tex2D, clamp( uv, vec2( 0.0 ), uPart.zw ) );');
  const corners = /l\.(ne|nw|se|sw) = SampleLuminance\([^;]*;/g, found = s.match(corners);
  if (!found || found.length !== 4) throw new Error('FXAA: corners');
  s = s.replace(corners, '');
  swap('float pixelBlend = DeterminePixelBlendFactor( luminance );', found.join('\n').replace(/l\.(ne|nw|se|sw) =/g, 'luminance.$1 =') + '\nfloat pixelBlend = DeterminePixelBlendFactor( luminance );');
  swap('ApplyFXAA( tDiffuse, resolution.xy, vUv )', 'ApplyFXAA( tDiffuse, resolution.xy, vUv * uPart.xy )');
  return s;
}

/** grade 의 일부 → 완전한 값. null 이면 기본값. 순수 함수 */
export function fullGrade(grade) { return { ...GRADE_DEFAULT, ...(grade || {}) }; }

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
 * Post = { render(), compile(object), chain(), setSize(w, h, pr), setScale(k), setGrade(grade, s), setBloom(scale, s), setBloomOff(off), update(dt), rebuild(quality), full, drawn, dispose() }
 */
export function createPost({ renderer, scene, camera, quality, fx2d }) {
  const gl = renderer.getContext();
  const NUMS = ['saturation', 'tintAmount', 'vignette', 'exposure'];
  const g0 = fullGrade(null);
  const state = {
    q: quality, on: false, bloom: null, plate: null, main: null, ldr: null, final: null, fxaa: null, fed: false, live: false,
    w: 1, h: 1, pr: 1, k: 1,
    from: fullGrade(null), to: fullGrade(null), cur: fullGrade(null), t: 1, dur: 0,
    bloomScale: 1, bloomFrom: 1, bloomTo: 1, bt: 1, bdur: 0, bloomOff: false,
  };
  const cf = new THREE.Color(g0.tint), ct = new THREE.Color(g0.tint), cc = new THREE.Color(g0.tint);      // 색조: 지난 것 · 갈 곳 · 지금
  // 화면을 덮는 세모 하나. 단계마다 재질만 바꿔 건다
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  const quad = new THREE.Mesh(geo), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false; seeAll(quad);      // 쪽지를 적을 칸 (fastdraw.js)
  const DEPTH = [gl.DEPTH_ATTACHMENT];

  function flat(m) { m.depthTest = false; m.depthWrite = false; m.toneMapped = false; m.blending = THREE.NoBlending; return m; }

  function disposeChain() {
    if (state.bloom) state.bloom.dispose();
    for (const k of ['main', 'ldr', 'final', 'fxaa']) { if (state[k]) state[k].dispose(); state[k] = null; }
    state.on = false; state.bloom = null; state.fed = false;
    if (state.plate) { state.plate.dispose(); state.plate = null; }
  }

  function build() {
    disposeChain();
    const q = state.q;
    state.on = q.name !== 'low' && !!(q.post.bloom > 0 || q.post.grade || q.post.fxaa || q.post.msaa);
    if (!state.on) { state.plate = createPlate(fx2d); applyGrade(); return; }
    // 넓은 색은 16비트 실수 그대로: 32비트로 줄이면(R11G11B10F) 등불처럼 밝기 1 언저리의 것이 문턱에 걸려 빛 번짐이 옅어진다 (블록 평균 256 가운데 10까지 어두워졌다)
    state.main = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q.post.msaa || 0 });
    state.main.texture.name = 'hk.scene';
    state.main.scissorTest = true;
    if (q.post.bloom > 0) {
      // 재질과 작은 그림들만 빌려 쓴다: 마지막에 화면 크기로 한 번 더 얹는 단계는 마무리 한 장이 대신한다
      const b = state.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
      for (const m of [b.materialHighPassFilter, ...b.separableBlurMaterials, b.compositeMaterial]) flat(m);
      b.highPassUniforms.tDiffuse.value = state.main.texture;
      b.compositeMaterial.uniforms.bloomRadius.value = BLOOM.radius;
    }
    state.final = flat(new THREE.ShaderMaterial({
      ...FINAL,
      uniforms: {
        tScene: { value: state.main.texture }, tBloom: { value: state.bloom ? state.bloom.renderTargetsHorizontal[0].texture : null }, uBloom: { value: 0 },
        uSat: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0 }, uVignette: { value: 0.2 }, uExposure: { value: 1 }, uAspect: { value: 16 / 9 },
        uPart: { value: new THREE.Vector4(1, 1, 1, 1) }, toneMappingExposure: { value: 1 },
      },
    }));
    if (q.post.fxaa) {
      state.ldr = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
      state.ldr.texture.name = 'hk.final';
      state.ldr.scissorTest = true;
      state.fxaa = flat(new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: fxaaSource(),
        uniforms: { tDiffuse: { value: state.ldr.texture }, resolution: { value: new THREE.Vector2(1, 1) }, uPart: { value: state.final.uniforms.uPart.value } },
      }));
    }
    resizeChain();
    applyGrade();
  }

  /** 표적의 크기 (화면이 바뀔 때만) */
  function resizeChain() {
    if (!state.on) return;
    const W = Math.max(1, Math.floor(state.w * state.pr)), H = Math.max(1, Math.floor(state.h * state.pr));
    state.main.setSize(W, H);
    if (state.ldr) state.ldr.setSize(W, H);
    if (state.bloom) {
      const k = Math.max(0.25, state.q.post.bloom);
      state.bloom.setSize(Math.round(state.w * state.pr * k), Math.round(state.h * state.pr * k));
    }
    if (state.fxaa) state.fxaa.uniforms.resolution.value.set(1 / W, 1 / H);
    state.final.uniforms.uAspect.value = state.w / Math.max(1, state.h);
    place();
  }

  /** 표적의 어느 부분에 그리는가 (해상도의 계단): 숫자 몇 개만 바꾼다 */
  function place() {
    if (!state.on) return;
    const W = state.main.width, H = state.main.height, w = Math.max(1, Math.round(W * state.k)), h = Math.max(1, Math.round(H * state.k));
    for (const t of [state.main, state.ldr]) if (t) { t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); }
    state.final.uniforms.uPart.value.set(w / W, h / H, (w - 0.5) / W, (h - 0.5) / H);
  }

  function applyGrade() {
    const g = state.cur;
    if (state.on) {
      const u = state.final.uniforms;
      u.uSat.value = g.saturation;
      u.uTint.value.copy(cc);
      u.uTintAmt.value = g.tintAmount;
      u.uVignette.value = g.vignette;
      u.uExposure.value = g.exposure;
    }
    if (state.plate) state.plate.apply({ ...g, tint: '#' + cc.getHexString() });
  }

  /** 단계 하나: 표적을 걸고 지운 뒤(타일로 그리는 칩은 지우면 옛 그림을 읽어 오지 않는다) 세모 하나 */
  function pass(material, target) {
    renderer.setRenderTarget(target);
    if (target) renderer.clear(true, false, false);
    renderer.renderBufferDirect(eye, scene, geo, material, quad, null);      // scene: 미리 짤 때(chain)와 같은 열쇠가 나오게
  }

  /** 장면을 다 그린 바로 뒤: 나머지 단계들 */
  function finish() {
    if (!state.live) return;
    state.live = false;
    if (!(state.q.post.msaa > 0)) gl.invalidateFramebuffer(gl.FRAMEBUFFER, DEPTH);      // 장면의 깊이는 다시 읽지 않는다: 칩이 메모리에 적지 않게
    const b = state.bloom, u = state.final.uniforms, glow = !!b && !state.bloomOff && state.k === 1;
    if (glow) {
      pass(b.materialHighPassFilter, b.renderTargetBright);
      let from = b.renderTargetBright;
      for (let i = 0; i < b.nMips; i++) {
        const m = b.separableBlurMaterials[i], U = m.uniforms;
        U.colorTexture.value = from.texture; U.direction.value = UnrealBloomPass.BlurDirectionX; m.uniformsNeedUpdate = true;
        pass(m, b.renderTargetsHorizontal[i]);
        U.colorTexture.value = b.renderTargetsHorizontal[i].texture; U.direction.value = UnrealBloomPass.BlurDirectionY; m.uniformsNeedUpdate = true;
        pass(m, b.renderTargetsVertical[i]);
        from = b.renderTargetsVertical[i];
      }
      b.compositeMaterial.uniforms.bloomStrength.value = BLOOM.strength * state.bloomScale;
      pass(b.compositeMaterial, b.renderTargetsHorizontal[0]);
    }
    u.uBloom.value = glow ? 1 : 0;
    u.toneMappingExposure.value = renderer.toneMappingExposure;
    pass(state.final, state.ldr);
    if (state.fxaa) pass(state.fxaa, null);
  }

  /** 세모의 꼭짓점을 칩에 올린다: renderBufferDirect 는 이미 올라간 도형만 그린다 */
  function feed() {
    state.fed = true;
    state.final.visible = false;                 // 올리기만 하고 그리지 않는다 (보이지 않는 재질이면 셰이더도 짜지 않는다)
    quad.material = state.final;
    renderer.setRenderTarget(state.ldr);
    renderer.render(quad, eye);
    state.final.visible = true;
  }

  const after = scene.onAfterRender;
  scene.onAfterRender = function (r, sc, cam) { if (state.live) finish(); else after.call(this, r, sc, cam); };

  build();

  return {
    /** 후처리가 서 있는가 (옛 이름: EffectComposer 의 자리) */
    get composer() { return state.on ? state : null; },
    get grade() { return { ...state.cur, tint: '#' + cc.getHexString() }; },
    /** 표적의 크기와 지금 그리는 부분 (px) */
    get full() { return state.on ? { w: state.main.width, h: state.main.height } : null; },
    get drawn() { return state.on ? { w: state.main.viewport.z, h: state.main.viewport.w } : null; },
    render() {
      if (!state.on) { renderer.render(scene, camera); return; }
      if (!state.fed) feed();
      renderer.setRenderTarget(state.main);
      state.live = true;
      try { renderer.render(scene, camera); } finally { state.live = false; renderer.setRenderTarget(null); }
    },
    /** object 의 재질을 미리 짠다. 경기를 그리는 표적을 걸고 짜야 한다: 표적마다 색 공간 · 톤 매핑이 달라 다른 프로그램이 된다 */
    compile(object) {
      const was = renderer.getRenderTarget();
      if (state.on) renderer.setRenderTarget(state.main);
      try { renderer.compile(object, camera, scene); } finally { renderer.setRenderTarget(was); }
    },
    /** 후처리 단계들의 재질도 미리: 그 단계가 그릴 표적과 장면(빛의 수가 셰이더의 열쇠에 든다)에 맞춰 짤 일의 목록 (gfx/warmup.js) */
    chain() {
      if (!state.on) return [];
      const b = state.bloom, all = b ? [b.materialHighPassFilter, ...b.separableBlurMaterials, b.compositeMaterial] : [];
      if (state.fxaa) all.push(state.fxaa);
      all.push(state.final);
      return all.map((m) => () => {
        const was = renderer.getRenderTarget();
        quad.material = m;
        renderer.setRenderTarget(m === state.fxaa || (m === state.final && !state.fxaa) ? null : state.ldr || state.main);
        try { renderer.compile(quad, eye, scene); } catch { /* 처음 그릴 때 짠다 */ } finally { renderer.setRenderTarget(was); }
      });
    },
    setSize(w, h, pr) {
      state.w = Math.max(1, w); state.h = Math.max(1, h); state.pr = pr;
      resizeChain();
    },
    /** 해상도의 계단: 표적의 k 배 부분에만 그린다 */
    setScale(k) { state.k = Math.min(1, Math.max(0.25, k || 1)); place(); },
    setGrade(grade, seconds = 0) {
      Object.assign(state.from, state.cur); cf.copy(cc);
      Object.assign(state.to, GRADE_DEFAULT, grade || null); ct.set(state.to.tint);
      state.dur = Math.max(0, seconds || 0);
      state.t = state.dur > 0 ? 0 : 1;
      if (state.t >= 1) { Object.assign(state.cur, state.to); cc.copy(ct); applyGrade(); }
    },
    setBloom(scale, seconds = 0) {
      state.bloomFrom = state.bloomScale; state.bloomTo = scale;
      state.bdur = Math.max(0, seconds || 0); state.bt = state.bdur > 0 ? 0 : 1;
      if (state.bt >= 1) state.bloomScale = scale;
    },
    /** 빛 번짐 단계를 건너뛴다 (경기 중의 자동 조절). 사슬은 그대로 두므로 새로 짜는 것이 없다 */
    setBloomOff(off) { state.bloomOff = !!off; },
    update(dt) {
      if (state.t < 1) {
        const t = state.t = Math.min(1, state.t + dt / state.dur);
        for (const k of NUMS) state.cur[k] = state.from[k] + (state.to[k] - state.from[k]) * t;
        cc.lerpColors(cf, ct, t);
        applyGrade();
      }
      if (state.bt < 1) {
        state.bt = Math.min(1, state.bt + dt / state.bdur);
        state.bloomScale = state.bloomFrom + (state.bloomTo - state.bloomFrom) * state.bt;
      }
    },
    rebuild(q) { if (q) state.q = q; build(); },
    dispose() { disposeChain(); },
  };
}
