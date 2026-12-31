// src/gfx/chars/markbatch.js — 바닥의 표시들을 한 번에 그린다 (ARCHITECTURE 17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 고리 하나하나가 드로 콜이던 것(경기 중 스물일곱 번쯤)을 둘로 줄인다: 바닥의 호 묶음 하나, 머리 위 삼각표 묶음 하나.
//   rings.begin() → rings.arc(x, y, z, r0, r1, a0, span, color, opacity) … → rings.end()      담은 차례대로 겹쳐 그린다
// 호의 각은 라디안, 0 = +Z. 점(기력 칸)은 안 반지름이 0 인 고리다. 재질은 MeshBasicMaterial 이라 안개 · 빛 번짐이 예전과 같고, 셰이더는 flat.js 의 하나를 나눠 쓴다.

import * as THREE from '../three.js';
import { flatMat, paint, alike } from '../flat.js';

const SEG = 48, FLOATS = 12;
export const TAU = Math.PI * 2;

/** 바닥의 호들: 여러 벌 그리기 하나 */
export class ArcBatch {
  constructor(max = 96) {
    this.max = max; this.n = 0; this.had = 0;
    const pos = new Float32Array((SEG + 1) * 6), idx = [];
    for (let i = 0; i <= SEG; i++) { pos[i * 6] = pos[i * 6 + 3] = i / SEG; pos[i * 6 + 4] = 1; if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(max * FLOATS), FLOATS, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('hkAt', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    g.setAttribute('hkArc', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    g.setAttribute('hkCol', new THREE.InterleavedBufferAttribute(this.buf, 4, 8));
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mat = flatMat();
    this.mesh = new THREE.Mesh(alike(g), this.mat);
    this.mesh.name = 'mark_arcs'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.userData.prewarm = true;
  }
  begin() { this.n = 0; }
  arc(x, y, z, r0, r1, a0, span, c, op) {
    if (this.n >= this.max) return;
    const a = this.buf.array; let o = this.n * FLOATS;
    this.n += 1;
    a[o++] = x; a[o++] = y; a[o++] = z; a[o++] = 0; a[o++] = r0; a[o++] = r1; a[o++] = a0; a[o++] = span; a[o++] = c.r; a[o++] = c.g; a[o++] = c.b; a[o] = paint(op);
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * FLOATS); this.buf.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/** 카메라를 보는 삼각표들 (폭 1 · 높이 1, 꼭짓점이 원점). 테두리(grow 만큼 넓힌 것) 위에 색. 깊이를 보지 않는다. 먼 것부터, 테두리를 모두 그린 뒤에 색을 (두 주인공이 맞붙어 겹쳐도 색이 테두리에 덮이지 않는다) */
export class ArrowBatch {
  constructor(max, grow) {
    this.max = max; this.n = 0; this.grow = grow;
    this.items = Array.from({ length: max }, () => ({ x: 0.1, y: 0.1, z: 0.1, w: 0.1, h: 0.1, near: 0.1, back: null, face: null }));
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 18), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 24), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('hkCol', this.col);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mat = flatMat({ depthTest: false });
    this.mesh = new THREE.Mesh(alike(g), this.mat);
    this.mesh.name = 'mark_arrows'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.userData.prewarm = true;
  }
  begin(q) { this.n = 0; _x.set(1, 0, 0).applyQuaternion(q); _y.set(0, 1, 0).applyQuaternion(q); _z.set(0, 0, 1).applyQuaternion(q); }
  put(x, y, z, w, h, back, face) {
    if (this.n >= this.max) return;
    const L = this.items, q = L[this.n];
    let i = this.n++;
    q.x = x; q.y = y; q.z = z; q.w = w; q.h = h; q.back = back; q.face = face; q.near = x * _z.x + y * _z.y + z * _z.z;
    for (; i > 0 && L[i - 1].near > q.near; i--) L[i] = L[i - 1];
    L[i] = q;
  }
  _write(q, k, o, c) {
    const P = this.pos.array, C = this.col.array, g = k ? 0 : this.grow, lift = k ? 0.002 : 0, col = k ? q.face : q.back;
    for (let i = 0; i < 3; i++) {
      const u = (i === 1 ? 0 : i === 0 ? -0.5 - g : 0.5 + g) * q.w, v = (i === 1 ? -g * 1.5 : 1 + g * 0.7) * q.h;
      P[o++] = q.x + _x.x * u + _y.x * v + _z.x * lift; P[o++] = q.y + _x.y * u + _y.y * v + _z.y * lift; P[o++] = q.z + _x.z * u + _y.z * v + _z.z * lift;
      C[c++] = col.r; C[c++] = col.g; C[c++] = col.b; C[c++] = paint(1);
    }
  }
  end() {
    for (let k = 0, at = 0; k < 2; k++) for (let i = 0; i < this.n; i++, at++) this._write(this.items[i], k, at * 9, at * 12);
    this.geo.setDrawRange(0, this.n * 6);
    this.mesh.visible = this.n > 0;
    if (this.n) this.pos.needsUpdate = this.col.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}
