// src/gfx/chars/outline.js — 배우의 재질 · 외곽선 · 림 · 번쩍임 · 색조 · 투명도 (ARCHITECTURE 12.3 · 13.3절). 담당 gfx-chars.
// 재질: 받은 baseColorTexture 를 그대로 쓰는 MeshStandardMaterial(금속 0, 거칠기 0.85) 에 onBeforeCompile 로
// uRim uRimColor uFlash uFlashColor uTint uTintAmount uGhost uAlbedoGain uSat uTeam uTeamAmount 를 얹는다.
// 외곽선은 뒤집은 껍데기(두께 0.012 m × 키 비율). 영웅 GLB 는 짙은 팀 색, 대역 인형은 먹색.
// 영웅 GLB 의 짙은 질감은 휘도만 들어 올린다(soft-knee). 채널마다 들어 올리면 짙은 갑옷이 잿빛으로 탁해진다 — 색상과 채도는 지킨다.
// 팀 물들임(uTeam · uTeamAmount)은 어두운 부분에 옅게만. 팀은 외곽선 · 발밑 고리 · 무기 색이 맡는다.

import * as THREE from '../three.js';

export const OUTLINE_COLOR = 0x101018;
export const OUTLINE_THICK = 0.012;   // m (모델 공간 — root.scale 이 키 비율을 곱한다)
const PROGRAM_KEY = 'hk-char-v4';
/** 질감 밝기 들어올림의 목표 (선형 휘도 평균) · 한도 · 채도 */
export const ALBEDO_LIFT = Object.freeze({ target: 0.13, maxGain: 4, sat: 1.15, sample: 32 });
/** 팀 물들임: 어두운 질감(휘도 < knee)일수록 세게, 팀 색 × level 쪽으로 */
export const TEAM_WASH = Object.freeze({ knee: 0.3, level: 0.55 });

/** 배우마다 하나: 유니폼 묶음 */
export function createCharUniforms() {
  return {
    uRim: { value: 0.35 },
    uRimColor: { value: new THREE.Color(0xbfd8ff) },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(1, 1, 1) },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uTintAmount: { value: 0 },
    uGhost: { value: 1 },
    uAlbedoGain: { value: 1 },
    uSat: { value: 1 },
    uTeam: { value: new THREE.Color(1, 1, 1) },
    uTeamAmount: { value: 0 },
  };
}

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
/** 부드러운 들어올림: 0 → 0, 1 → 1, 작은 값은 g 배 (FRAG_COLOR 의 식과 같다) */
export const liftValue = (c, g) => (c * g) / (1 + c * (g - 1));

/** 선형 휘도 표본(0…1 배열)과 목표 → 들어올림 배율 g (1…maxGain). 순수 함수 */
export function liftGainFor(lums, target = ALBEDO_LIFT.target, maxGain = ALBEDO_LIFT.maxGain) {
  if (!lums || !lums.length) return 1;
  const mean = (g) => { let s = 0; for (const v of lums) s += liftValue(v, g); return s / lums.length; };
  if (mean(1) >= target) return 1;
  if (mean(maxGain) <= target) return maxGain;
  let lo = 1, hi = maxGain;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (mean(mid) < target) lo = mid; else hi = mid; }
  return Math.round(hi * 100) / 100;
}

const gainCache = new WeakMap();
/** 질감(map) 의 그림을 작게 그려 평균 선형 휘도를 재고 들어올림 배율을 준다. 그림을 읽을 수 없으면 1 */
export function albedoLiftGain(map, opts = {}) {
  const img = map && map.image;
  if (!img || typeof document === 'undefined') return 1;
  if (gainCache.has(img)) return gainCache.get(img);
  let g = 1;
  try {
    const n = ALBEDO_LIFT.sample;
    const c = document.createElement('canvas');
    c.width = n; c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, n, n);
    const px = x.getImageData(0, 0, n, n).data;
    const lums = [];
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 16) continue;
      lums.push(0.2126 * srgbToLinear(px[i] / 255) + 0.7152 * srgbToLinear(px[i + 1] / 255) + 0.0722 * srgbToLinear(px[i + 2] / 255));
    }
    g = liftGainFor(lums, opts.target, opts.maxGain);
  } catch { g = 1; }
  gainCache.set(img, g);
  return g;
}

const FRAG_COLOR = `#include <color_fragment>
  {
    float hkLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    if (uAlbedoGain > 1.0) {
      float hkL2 = hkLum * uAlbedoGain / (1.0 + hkLum * (uAlbedoGain - 1.0));
      vec3 hkC = max(mix(vec3(hkL2), diffuseColor.rgb * (hkL2 / max(hkLum, 1e-4)), uSat), 0.0);
      float hkM = max(hkC.r, max(hkC.g, hkC.b));
      diffuseColor.rgb = mix(vec3(hkL2), hkC, min(1.0, (1.0 - hkL2) / max(hkM - hkL2, 1e-4)));
      hkLum = hkL2;
    }
    float hkWash = uTeamAmount * (1.0 - smoothstep(0.0, ${TEAM_WASH.knee.toFixed(3)}, hkLum));
    diffuseColor.rgb = mix(diffuseColor.rgb, uTeam * (${TEAM_WASH.level.toFixed(3)} * (0.4 + 2.0 * hkLum)), hkWash);
    hkLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.35 + 0.9 * hkLum), uTintAmount);
  }`;
const FRAG_OUT = `{
    vec3 hkV = normalize(vViewPosition);
    float hkRim = pow(1.0 - clamp(abs(dot(normal, hkV)), 0.0, 1.0), 3.0);
    outgoingLight += uRimColor * hkRim * uRim;
    outgoingLight = mix(outgoingLight, uFlashColor, clamp(uFlash, 0.0, 1.0));
    diffuseColor.a *= uGhost;
  }
  #include <opaque_fragment>`;
const FRAG_DECL = `uniform float uRim;
uniform vec3 uRimColor;
uniform float uFlash;
uniform vec3 uFlashColor;
uniform vec3 uTint;
uniform float uTintAmount;
uniform float uGhost;
uniform float uAlbedoGain;
uniform float uSat;
uniform vec3 uTeam;
uniform float uTeamAmount;
`;

/** 받은 재질 src(없어도 됨) → 게임용 재질. uniforms 를 나눠 쓴다 (배우마다 하나) */
export function makeCharMaterial(src, uniforms) {
  const mat = new THREE.MeshStandardMaterial({
    map: (src && src.map) || null,
    color: src && src.color ? src.color.clone() : new THREE.Color(1, 1, 1),
    vertexColors: !!(src && src.vertexColors),
    metalness: 0,
    roughness: 0.85,
  });
  if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = FRAG_DECL + shader.fragmentShader
      .replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <opaque_fragment>', FRAG_OUT);
  };
  mat.customProgramCacheKey = () => PROGRAM_KEY;
  mat.userData.hk = uniforms;
  return mat;
}

/** 외곽선 재질: 뒤집은 면, 모델 공간에서 법선 방향으로 thick 만큼 부풀린다 */
export function makeOutlineMaterial(thickLocal, uniforms) {
  const mat = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  const uThick = { value: thickLocal };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uThick = uThick;
    shader.uniforms.uGhost = uniforms.uGhost;
    shader.vertexShader = 'uniform float uThick;\n' + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3( position ) + normalize( normal ) * uThick;');
    shader.fragmentShader = 'uniform float uGhost;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= uGhost;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => PROGRAM_KEY + '-outline';
  mat.userData.uThick = uThick;
  return mat;
}

/** 스킨 메시의 로컬 단위 → 모델 공간 m 의 배율 (Meshy 의 Armature 0.01 같은 것을 푼다) */
function localToModelScale(mesh, model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const rel = new THREE.Matrix4().multiplyMatrices(inv, mesh.bindMatrix || mesh.matrixWorld);
  return rel.getMaxScaleOnAxis() || 1;
}

/** 외곽선 껍데기: 같은 지오메트리 · 같은 뼈대를 쓰는 SkinnedMesh 를 형제로 붙인다. → mesh */
export function addOutline(skinned, model, uniforms) {
  const s = localToModelScale(skinned, model);
  const mat = makeOutlineMaterial(OUTLINE_THICK / s, uniforms);
  const shell = new THREE.SkinnedMesh(skinned.geometry, mat);
  shell.name = (skinned.name || 'body') + '_outline';
  shell.bindMode = skinned.bindMode;
  shell.position.copy(skinned.position);
  shell.quaternion.copy(skinned.quaternion);
  shell.scale.copy(skinned.scale);
  shell.frustumCulled = false;
  shell.castShadow = false;
  shell.receiveShadow = false;
  shell.renderOrder = -1;
  skinned.parent.add(shell);
  shell.bind(skinned.skeleton, skinned.bindMatrix);
  return shell;
}

/** 투명도 바꾸기: 1 이면 불투명으로 돌린다 (재질을 다시 엮는다) */
export function applyGhost(materials, uniforms, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  uniforms.uGhost.value = a;
  const transparent = a < 0.999;
  for (const m of materials) {
    if (!m || m.transparent === transparent) continue;
    m.transparent = transparent;
    m.depthWrite = m.side === THREE.BackSide ? !transparent : true;
    m.needsUpdate = true;
  }
}

/** 그림자가 꺼진 품질에서 발밑에 까는 어두운 원판 (나눠 쓰는 지오메트리 · 재질) */
let blobGeo = null, blobMat = null;
export function makeBlobShadow() {
  if (!blobGeo) {
    blobGeo = new THREE.CircleGeometry(0.42, 20);
    blobGeo.rotateX(-Math.PI / 2);
    blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
  }
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.name = 'blob_shadow';
  m.position.y = 0.012;
  m.renderOrder = 1;
  m.userData.shared = true;
  return m;
}
