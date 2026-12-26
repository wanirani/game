// src/gfx/flat.js — 빛을 받지 않는 민무늬 표시들의 재질 (ARCHITECTURE 17.7절). 담당 gfx-core.
//# allFunctionsCalledOnLoad
// 바닥의 호 묶음 · 삼각표 묶음 · 공의 꼬리 · 발밑 그늘 · 공의 표시들이 셰이더 프로그램 하나를 나눠 쓴다. 따로 짜면 로딩이 그만큼 길어진다.
// 한 물체가 어느 갈래인지는 도형에 든 꼭짓점 값이 정한다 (없는 값은 칩이 0,0,0,1 로 읽는다):
//   hkCol   점의 색. w = 진하기 + 2 (paint). 없으면 재질의 색 그대로
//   hkAt · hkArc   여러 벌 그리는 호의 자리와 반지름 · 각 (hkAt.w = 0). 없으면 position 그대로

import * as THREE from './three.js';

export const paint = (alpha) => alpha + 2;

export function flatMat(options = {}) {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...options });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec4 hkAt;\nattribute vec4 hkArc;\nattribute vec4 hkCol;\nvarying vec4 vHk;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
if ( hkAt.w < 0.5 ) {
  float hkA = hkArc.z + hkArc.w * position.x, hkR = mix( hkArc.x, hkArc.y, position.y );
  transformed = hkAt.xyz + vec3( sin( hkA ) * hkR, 0.0, cos( hkA ) * hkR );
}
vHk = hkCol.w > 1.5 ? vec4( hkCol.rgb, hkCol.w - 2.0 ) : vec4( 1.0 );`);
    sh.fragmentShader = 'varying vec4 vHk;\n' + sh.fragmentShader.replace('vec4( diffuse, opacity )', 'vec4( diffuse, opacity ) * vHk');
  };
  m.customProgramCacheKey = () => 'hk-flat';
  return m;
}

/** 법선이 있는 도형과 없는 도형은 다른 프로그램이 된다: 스스로 짓는 도형에 빈 이름만 달아 맞춘다 (셰이더는 읽지 않는다) */
export function alike(geo) { if (!geo.attributes.normal) geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(4), 4, true)); return geo; }
