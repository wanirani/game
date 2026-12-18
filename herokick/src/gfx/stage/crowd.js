// src/gfx/stage/crowd.js — 관중석의 관중 (ARCHITECTURE 13.5절 · 17.1절 crowdDensity). 담당 gfx-stage.
// stand 의 seatRows · seatBlocksX 자리에 crowd_a/b/c 를 InstancedMesh 로 앉힌다. 없으면 색 점 관중(작은 몸 + 머리).
// 들썩임은 정점 셰이더(gl_InstanceID)라 CPU 가 들지 않는다. goal 에 환호(uCheer)가 올라갔다 내려온다.

import * as THREE from '../three.js';
import { BufferGeometryUtils } from '../three.js';
import { loadGLB } from '../gltf.js';
import { seeded } from './util.js';

const VARIANTS = ['crowd_a', 'crowd_b', 'crowd_c'];
const SEAT_PITCH = 0.66;                     // 자리 사이 (m)
/** stand.glb 의 meta 와 같은 값 — 목록이 없을 때(도형 대역 관중석)도 같은 자리에 앉힌다 */
export const STAND_META_DEFAULT = Object.freeze({
  seatRows: [{ y: 1.2, z: 1.48 }, { y: 1.7, z: 0.58 }, { y: 2.2, z: -0.32 }, { y: 2.7, z: -1.22 }],
  seatBlocksX: [[-6, -3.5], [-2.5, 2.5], [3.5, 6]],
});
const NEUTRAL = ['#E8E2D6', '#C9D3E0', '#F2D7A6', '#D9D9D9', '#B9C7A8'];

/** 관중석 하나의 자리 목록 (관중석 지역 좌표). density 0…1 로 결정적으로 솎는다. 순수 함수 */
export function seatPositions(meta, density, rnd) {
  const out = [];
  for (const row of meta.seatRows) {
    for (const [x0, x1] of meta.seatBlocksX) {
      for (let x = x0 + SEAT_PITCH / 2; x <= x1 - SEAT_PITCH / 2 + 1e-6; x += SEAT_PITCH) {
        if (rnd() < density) out.push([x + (rnd() - 0.5) * 0.12, row.y, row.z + (rnd() - 0.5) * 0.08]);
      }
    }
  }
  return out;
}

function bobMaterial(src, uniforms) {
  const m = src.clone();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uCheer = uniforms.uCheer;
    shader.vertexShader = 'uniform float uTime;\nuniform float uCheer;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float hkPh = float(gl_InstanceID) * 1.618;
      float hkRate = 2.2 + mod(hkPh, 1.7) + uCheer * 4.0;
      float hkBob = max(0.0, sin(uTime * hkRate + hkPh * 6.28));
      transformed.y += hkBob * (0.025 + uCheer * 0.28);`,
    );
  };
  m.customProgramCacheKey = () => 'hk-crowd';
  return m;
}

function fallbackPerson() {
  const body = new THREE.BoxGeometry(0.42, 0.62, 0.26).translate(0, 0.31, 0.05);
  const head = new THREE.IcosahedronGeometry(0.14, 1).translate(0, 0.78, 0.06);
  body.deleteAttribute('uv');
  head.deleteAttribute('uv');
  const g = BufferGeometryUtils.mergeGeometries([body.toNonIndexed(), head], false);
  body.dispose(); head.dispose();
  return { geometry: g, material: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }) };
}

/**
 * buildCrowd({ stands: Matrix4[], meta, density, cast }) → Promise<Crowd>
 * Crowd = { group, count, setTeams(c0, c1), cheer(k), update(dt) }
 */
export async function buildCrowd({ stands, meta, density, cast = false }) {
  const group = new THREE.Group();
  group.name = 'crowd';
  const uniforms = { uTime: { value: 0 }, uCheer: { value: 0 } };
  const m = meta && meta.seatRows ? meta : STAND_META_DEFAULT;
  const rnd = seeded('crowd');
  const seats = [[], [], []];
  const tmp = new THREE.Matrix4();
  const off = new THREE.Matrix4();
  for (const sm of stands) {
    for (const p of seatPositions(m, density, rnd)) {
      off.makeTranslation(p[0], p[1], p[2]);
      seats[(rnd() * 3) | 0].push(tmp.multiplyMatrices(sm, off).clone());
    }
  }
  const meshes = [];
  const glbs = await Promise.all(VARIANTS.map((id) => (stands.length ? loadGLB('props/' + id + '.glb') : null)));
  const fb = glbs.some((g) => !g) ? fallbackPerson() : null;
  for (let v = 0; v < 3; v++) {
    const list = seats[v];
    if (!list.length) continue;
    const glb = glbs[v];
    const parts = [];
    if (glb) {
      glb.scene.updateMatrixWorld(true);
      glb.scene.traverse((o) => { if (o.isMesh) parts.push([o.geometry, o.material, o.matrixWorld.clone()]); });
    } else parts.push([fb.geometry, fb.material, new THREE.Matrix4()]);
    for (const [geo, mat, local] of parts) {
      const inst = new THREE.InstancedMesh(geo, bobMaterial(mat, uniforms), list.length);
      for (let i = 0; i < list.length; i++) inst.setMatrixAt(i, tmp.multiplyMatrices(list[i], local));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.castShadow = cast;
      inst.receiveShadow = false;
      inst.name = 'crowd:' + VARIANTS[v];
      group.add(inst);
      meshes.push(inst);
    }
  }
  const crowd = {
    group,
    count: seats[0].length + seats[1].length + seats[2].length,
    /** 홈 · 원정 색으로 물들인다 (빈 값이면 중립색만) */
    setTeams(c0, c1) {
      const r = seeded('crowd-colors');
      const c = new THREE.Color();
      const white = new THREE.Color(1, 1, 1);
      for (const inst of meshes) {
        for (let i = 0; i < inst.count; i++) {
          const k = r();
          const hex = k < 0.45 && c0 ? c0 : k < 0.8 && c1 ? c1 : NEUTRAL[(r() * NEUTRAL.length) | 0];
          c.set(hex).lerp(white, 0.35);
          inst.setColorAt(i, c);
        }
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
    },
    cheer(k = 1) { uniforms.uCheer.value = Math.max(uniforms.uCheer.value, k); },
    update(dt) {
      uniforms.uTime.value += dt;
      if (uniforms.uCheer.value > 0) uniforms.uCheer.value = Math.max(0, uniforms.uCheer.value - dt * 0.28);
    },
  };
  crowd.setTeams(null, null);
  return crowd;
}
