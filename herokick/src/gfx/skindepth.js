// src/gfx/skindepth.js — 뼈대가 있는 몸의 그림자를 그리는 재질 (ARCHITECTURE 17.7절). 담당 gfx-core.
//# allFunctionsCalledOnLoad
// 배우 묶음(chars/batch.js)과 소환물이 셰이더 하나를 나눠 쓴다: 묶음의 도형에는 배우 번호 hkA(w = 0)가 있고, 없는 도형은 칩이 0,0,0,1 로 읽는다.
//   attribute hkA.x = 배우의 줄, 뼈마다 3×4 행렬 세 칸 (hkBones). 소환물은 three 의 뼈 질감 그대로

import * as THREE from './three.js';

const NONE = { value: null };
export function skinDepth(bones = NONE) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.hkBones = bones;
    sh.vertexShader = `attribute vec4 hkA;
uniform highp sampler2D hkBones;
vec3 hkRow( float bone, float w, vec4 p ) {
  if ( w <= 0.0 ) return vec3( 0.0 );
  ivec2 at = ivec2( int( bone + 0.5 ) * 3, int( hkA.x + 0.5 ) );
  return w * vec3( dot( texelFetch( hkBones, at, 0 ), p ), dot( texelFetch( hkBones, at + ivec2( 1, 0 ), 0 ), p ), dot( texelFetch( hkBones, at + ivec2( 2, 0 ), 0 ), p ) );
}
` + sh.vertexShader.replace('#include <skinbase_vertex>', '').replace('#include <skinning_vertex>', `if ( hkA.w > 0.5 ) {
#include <skinbase_vertex>
#include <skinning_vertex>
} else {
  vec4 hkP = vec4( transformed, 1.0 );
  transformed = hkRow( skinIndex.x, skinWeight.x, hkP ) + hkRow( skinIndex.y, skinWeight.y, hkP ) + hkRow( skinIndex.z, skinWeight.z, hkP ) + hkRow( skinIndex.w, skinWeight.w, hkP );
}`);
  };
  m.customProgramCacheKey = () => 'hk-skin-depth';
  return m;
}
