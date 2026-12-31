// src/gfx/stage/sight.js — 골 보기 카메라와 골문 사이에 선 경기장 소품을 그 장면 동안만 감춘다. 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 골대 뒤에는 깃발 · 등 · 나무가 서 있다. 먹힌 골은 그 뒤쪽에서 보므로 카메라가 그 곁까지 다가가면 큰 깃발 하나가 화면을 덮는다 (궁궐 돌마당).
// 골의 순간(멈칫 — 화면이 멈춘 10틱)에 감추고, 화면이 넣은 선수에게 겹쳐 넘어가는 틱이나 골 장면이 끝나는 틱에 되돌린다.
// 골대 · 광고판 · 관중석은 건드리지 않는다. 보기 전용 · 난수 없음. camera/goalseq.js 가 부른다 (경기 장면에서만 받는다).

import * as THREE from '../three.js';

const KEEP = /^(goal|fence|cornerflag|stand|scoreboard|dugout)$|^venue_stand|_wall$/;      // 구장의 뼈대는 그대로
const COLS = 12, ROWS = 8;
const NEAR_K = 0.72;                       // 공까지 거리의 이만큼 안쪽만 '앞을 막는 것'이다 (그 너머는 골문과 배경)
const TOUCH = 1.1;                         // 카메라가 설 자리 · 지나는 길에서 이만큼 안에 드는 소품도 (m)
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
const _box = new THREE.Box3(), _v = new THREE.Vector3(), _c = new THREE.Vector3();
const _ray = new THREE.Raycaster(), _cam = new THREE.PerspectiveCamera(), _hits = [];

/**
 * clearSight(arena, { from, eye, look, fov, aspect }) → 되돌리는 함수 | null
 * from 떠나는 자리 · eye 서는 자리 · look 보는 점. 화면 격자의 광선과 카메라의 길로 앞을 막는 소품 하나하나를 찾는다
 */
export function clearSight(arena, { from, eye, look, fov, aspect }) {
  const placed = arena && arena.placed;
  if (!placed) return null;
  _cam.fov = fov; _cam.aspect = aspect; _cam.near = 0.1; _cam.updateProjectionMatrix();
  _cam.position.copy(eye); _cam.lookAt(look); _cam.updateMatrixWorld(true);
  const dist = eye.distanceTo(look), reach = dist * NEAR_K;
  const gone = [];
  for (const [id, rec] of placed) {
    if (KEEP.test(id) || !rec.meshes.length) continue;
    for (let i = 0; i < rec.mats.length; i++) {
      const e = rec.mats[i].elements;
      if (Math.hypot(e[12] - eye.x, e[14] - eye.z) > reach + 14) continue;               // 멀리 있는 것 · 뒷배경
      if (!blocks(rec.meshes, i, from, eye, reach)) continue;
      for (const ms of rec.meshes) { const keep = new THREE.Matrix4(); ms.getMatrixAt(i, keep); gone.push([ms, i, keep, id]); ms.setMatrixAt(i, _zero); ms.instanceMatrix.needsUpdate = true; }
    }
  }
  if (!gone.length) return null;
  const back = () => { for (const [ms, i, keep] of gone) { ms.setMatrixAt(i, keep); ms.instanceMatrix.needsUpdate = true; } gone.length = 0; };
  back.ids = [...new Set(gone.map((g) => g[3] + ':' + g[1]))];
  return back;
}

/** 이 소품이 카메라 곁에 있거나 화면의 앞쪽에 걸리는가 */
function blocks(meshes, i, from, eye, reach) {
  for (const ms of meshes) {
    ms.getMatrixAt(i, _m); _inv.copy(_m).invert();
    const g = ms.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    _box.copy(g.boundingBox);
    const s = Math.cbrt(Math.abs(_m.determinant())) || 1;
    for (let k = 0; k <= 4; k++) {                                       // 길의 뒤쪽 절반: 카메라가 뚫고 지나는 것
      _v.copy(from).lerp(eye, 0.5 + k / 8).applyMatrix4(_inv);
      if (_box.distanceToPoint(_v) * s < TOUCH) return true;
    }
  }
  for (const ms of meshes) {
    ms.getMatrixAt(i, _m); _inv.copy(_m).invert();
    const g = ms.geometry, s = Math.cbrt(Math.abs(_m.determinant())) || 1;
    for (let a = 0; a < COLS; a++) for (let b = 0; b < ROWS; b++) {
      _ray.setFromCamera(_v.set(((a + 0.5) / COLS) * 2 - 1, 1 - ((b + 0.5) / ROWS) * 2, 0), _cam);
      _ray.ray.applyMatrix4(_inv);                                       // 소품의 자리에서 잰다 (거리는 1/s 배)
      _box.copy(g.boundingBox);
      if (!_ray.ray.intersectBox(_box, _c)) continue;
      if (hitTriangle(g, _ray.ray, reach / s)) return true;
    }
  }
  return false;
}

/** 삼각형 하나라도 reach 안에서 맞는가 (소품은 몇백 삼각형이고 한 골에 한 번이다) */
function hitTriangle(g, ray, reach) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
  const at = (k, out) => out.fromBufferAttribute(p, ix ? ix.getX(k) : k);
  for (let k = 0; k + 2 < n; k += 3) {
    at(k, A); at(k + 1, B); at(k + 2, C);
    if (ray.intersectTriangle(A, B, C, false, _c) && _c.distanceTo(ray.origin) < reach) return true;
  }
  return false;
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
