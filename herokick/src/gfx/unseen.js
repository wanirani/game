// src/gfx/unseen.js — 화면에 한 점도 남기지 않을 물체를 그리지 않는다 (ARCHITECTURE 17.7절). 담당 gfx-core.
//# allFunctionsCalledOnLoad
// 셰이더가 자리를 정하는 물체(새 떼 · 먼지 기둥 · 하늘)는 three 가 고르지 못해 늘 그렸다. 내려다보는 경기 화면에서는 그 넷이 그림마다 0 점을 그리고 있었다(가림 질의로 잼).
// 물체의 쪽지(matrix.js 의 Seen)에 unseen(view) 를 적어 둔다: 이 화면에 절대로 보이지 않으면 참. 모자라게 고르는 것은 되고 넘치게 고르는 것은 안 된다.
// 한 번도 그린 적이 없는 물체는 고르지 않는다: 셰이더 · 버퍼가 경기 도중이 아니라 첫 그림(막 뒤)에 생기게.

import * as THREE from './three.js';
import { seeAll } from './matrix.js';

const frustum = new THREE.Frustum(), clip = new THREE.Matrix4();

class View {
  constructor() { this.camera = null; this.P = frustum.planes; }
  look(camera) {
    if (camera.parent === null) camera.updateMatrixWorld();
    this.camera = camera;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  /** 상자가 어느 한 면의 바깥에 다 있는가 */
  out(x0, y0, z0, x1, y1, z1) {
    const P = this.P;
    for (let i = 0; i < 6; i++) { const p = P[i], n = p.normal; if (n.x * (n.x > 0 ? x1 : x0) + n.y * (n.y > 0 ? y1 : y0) + n.z * (n.z > 0 ? z1 : z0) + p.constant < 0) return true; }
    return false;
  }
  /** 화면의 네 귀가 모두 높이 y 의 평평한 바닥(가운데에서 half 까지)에 far 안쪽에서 닿는가: 그러면 화면 전체가 그 바닥이다 (평면에 닿는 자리는 볼록하다) */
  floor(y, half, far) {
    const c = this.camera, E = c.matrixWorld.elements, P = c.projectionMatrix.elements;
    if (P[11] !== -1) return false;                 // 원근이 아니다
    for (let i = 0; i < 4; i++) {
      const a = ((i & 1 ? 1 : -1) + P[8]) / P[0], b = ((i & 2 ? 1 : -1) + P[9]) / P[5];
      const dy = E[1] * a + E[5] * b - E[9], t = (y - E[13]) / dy;
      if (!(dy < 0 && t > 1 && t < far)) return false;
      if (Math.abs(E[12] + (E[0] * a + E[4] * b - E[8]) * t) > half || Math.abs(E[14] + (E[2] * a + E[6] * b - E[10]) * t) > half) return false;
    }
    return true;
  }
}
const view = new View();

/** 이 물체가 안 보이는 때를 적는다 */
export function unseenWhen(o, f) { seeAll(o); o.hkSeen.unseen = f; }

const drew = (k) => { const L = k.notes; if (L !== null) for (let i = 0; i < L.length; i++) if (L[i].props !== null) return true; return false; };

/** 그릴 것의 줄에서 안 보일 것을 뺀다 (stage.js 의 render 가 placeAll 바로 뒤에) */
export function dropUnseen(list, camera) {
  let n = 0, looked = false;
  for (let i = 0; i < list.length; i++) {
    const o = list[i], k = o.hkSeen;
    if (k.unseen !== null && drew(k)) {
      if (!looked) { looked = true; view.look(camera); }
      if (k.unseen(view)) continue;
    }
    list[n++] = o;
  }
  list.length = n;
  return list;
}
