// src/gfx/warmup.js — 경기의 막(로딩 화면)을 걷기 전에 그림 칩의 일을 다 해 둔다 (ARCHITECTURE 17.3절). 담당 gfx-core.
//   await warmUp(stage, stop)      stop() 이 참이면 그만둔다 (경기가 닫혔다)
// 셰이더는 모두 한꺼번에 걸어 두고(드라이버가 따로 짠다) 다 짜진 것부터 이름표를 읽은 뒤, 그림을 하나씩 올린다.
// 여기서 하지 않으면 첫 그림 한 장이 이 일을 모두 떠안아 1초 가까이 멈춘다. 무엇이 실패해도 경기는 그대로다: 처음 그릴 때 한다.

import * as THREE from './three.js';
import { breathe } from '../core/slice.js';

const COMPILE_MS = 5000;            // 셰이더를 기다리는 가장 긴 시간
const DRAWN_MS = 1500;              // 안 보이는 그림이 칩에서 다 그려지기를 기다리는 가장 긴 시간
const nap = (ms) => new Promise((go) => { setTimeout(go, ms); });

/**
 * 그림자를 그리는 재질을 물체의 갈래마다 따로 둔다. three 는 그림자를 재질 하나로 그리는데, 뼈대가 있는 몸 다음에 뼈대가 없는 공이 오면
 * 그 재질의 셰이더를 프레임마다 두 번 다시 고른다 (설정을 모두 다시 모으고 열쇠 글자를 이어 붙인다 — 프레임마다 버리는 메모리 10 KB)
 */
const DEPTH = {};
export function ownDepth(mesh) {
  const kind = mesh.isSkinnedMesh ? 'skin' : mesh.isInstancedMesh ? 'many' : null;
  if (!kind || mesh.customDepthMaterial || Array.isArray(mesh.material) || !mesh.material || mesh.material.alphaTest > 0) return mesh;
  mesh.customDepthMaterial = DEPTH[kind] || (DEPTH[kind] = new THREE.MeshDepthMaterial());
  return mesh;
}

function drawable(o) { return (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material; }

/** 이 재질이 이 물체에서 갖는 셰이더의 열쇠 (뼈대 · 여러 벌 · 그림자 받기에 따라 다른 프로그램이 된다) */
function keyOf(m, o) {
  return m.uuid + (o.isSkinnedMesh ? 's' : '') + (o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : '') + (o.receiveShadow ? 'r' : '') + (o.morphTargetInfluences ? 'm' : '');
}

function texturesOf(m, out) {
  for (const k in m) { const v = m[k]; if (v && v.isTexture) out.add(v); }
  if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) out.add(v); }
}

export async function warmUp(stage, stop = () => false) {
  const r = stage && stage.renderer, post = stage && stage.post;
  if (!r || !post || !r.info || stage._lost) return;
  const seen = new Set(), pics = new Set(), jobs = [];
  const take = (o) => {
    if (!drawable(o)) return;
    let fresh = false;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(keyOf(m, o))) continue;
      seen.add(keyOf(m, o)); texturesOf(m, pics); fresh = true;
    }
    if (fresh) jobs.push(o);
  };
  stage.scene.traverseVisible(take);
  stage.scene.traverse((o) => { if (o.userData.prewarm) o.traverse(take); });
  for (const o of jobs) { stage.precompile(o); await breathe(); if (stop()) return; }
  for (const job of post.chain()) { job(); await breathe(); if (stop()) return; }
  const until = performance.now() + COMPILE_MS;
  for (const p of [...(r.info.programs || [])]) {
    try {
      while (!p.isReady() && performance.now() < until) { await nap(8); if (stop() || stage._lost) return; }
      p.getUniforms(); p.getAttributes();
    } catch { /* 처음 그릴 때 읽는다 */ }
    await breathe();
    if (stop()) return;
  }
  // 그림은 셰이더가 다 짜진 뒤에: 칩이 짜느라 바쁜 동안 올리면 올리는 쪽이 그 뒤에서 막혀 선다
  for (const t of pics) {
    if (t.isRenderTargetTexture || !t.image) continue;
    try { r.initTexture(t); } catch { /* 처음 그릴 때 올린다 */ }
    await breathe();
    if (stop()) return;
  }
}

/** 지금까지 시킨 일을 그림 칩이 다 마칠 때까지 (막힘없이) 기다린다 */
export async function drawn(stage, stop = () => false) {
  const r = stage && stage.renderer, gl = r && r.getContext && r.getContext();
  if (!gl || !gl.fenceSync || stage._lost) return;
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), until = performance.now() + DRAWN_MS;
  if (!mark) return;
  gl.flush();
  while (!stop() && performance.now() < until && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) await nap(6);
  gl.deleteSync(mark);
}
