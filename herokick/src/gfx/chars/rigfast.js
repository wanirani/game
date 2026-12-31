// src/gfx/chars/rigfast.js — 배우 한 명의 뼈 행렬을 빠르게 셈한다 (ARCHITECTURE 17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// three 는 행렬을 물을 때마다 나무를 재귀로 돌며 4×4 를 통째로 곱하고, 그리기 직전에 온 장면을 한 번 더 돈다. 경기의 배우는 동작 층이
// 한 그림에 서너 번씩 다시 묻는다 (열 사람 × 뼈 24개). 여기서는 마디를 한 줄로 펴 두고 3×4 만 곱한다. 셈하는 식과 차례는 three 와 같다 (값이 끝자리까지 같다).
//   const rig = new FastRig(actor.root);  rig.world()  모든 마디를 새로 셈한다
// 붙어 있는 동안 root.updateMatrixWorld 는: 억지로(true) 부르면 다시 셈하고, 그리기의 순회가 부르면 뿌리가 옮겨진 때에만(맞은 떨림 · 밀림) 다시 셈한다.
// 뼈의 updateMatrixWorld 와 updateWorldMatrix(getWorldPosition · getWorldQuaternion 이 부른다)도 이 줄을 쓴다. detach() 하면 three 의 것으로 돌아간다.

import * as THREE from '../three.js';
import { compose, mul } from '../matrix.js';
import { halfTurn } from './shoulder.js';

const slow = THREE.Object3D.prototype.updateWorldMatrix;
const ONE = new Int16Array(1);

function askChain(up, down) {
  const r = this.hkRig;
  if (down || !r) { slow.call(this, up, down); return; }
  if (up) r.chain(this.hkAt); else r.one(this.hkAt);
}

/** 이 마디와 그 아래만 (부모의 세계 행렬은 그대로 믿는다) */
function askTree() { const r = this.hkRig; r.span(this.hkAt, r.end[this.hkAt]); }

export class FastRig {
  /** hips = 동작 층이 자리를 옮기는 뼈 */
  constructor(root, hips = null) {
    this.root = root; this.hips = hips;
    this.at = new Float64Array(10);                       // 마지막으로 셈한 때의 뿌리: 자리 · 방향 · 크기
    this.count = 0;                                       // 몇 번째 셈인가 (그리는 쪽이 새 값인지 본다)
    this._bind();
    const self = this;
    root.updateMatrixWorld = function (force) { if (force || self.moved()) self.world(); };
  }

  /** 마디를 부모가 앞서는 한 줄로 편다 */
  _bind() {
    this._free();
    const N = this.nodes = [], par = [], end = [];
    (function walk(o, p) { const i = N.push(o) - 1; par.push(p); for (const c of o.children) walk(c, i); end[i] = N.length; })(this.root, -1);
    this.par = Int16Array.from(par); this.end = Int16Array.from(end); this.all = Int16Array.from(par, (_, i) => i);
    this.path = par.map((_, i) => { const l = []; for (let k = i; k >= 0; k = par[k]) l.push(k); return Int16Array.from(l.reverse()); });      // 뿌리에서 이 마디까지
    // 뼈의 자리와 크기는 붙박이라 외워 둔다 (한 마디에 x y z · sx sy sz). 움직이는 것 = 골반 · 클립이 자리나 크기를 옮기는 뼈 · 뼈가 아닌 마디
    this.loose = Uint8Array.from(N, (o) => (!o.isBone || o.hkLoose ? 1 : 0));
    if (N.includes(this.hips)) for (const i of this.path[N.indexOf(this.hips)]) this.loose[i] = 1;      // 골반까지의 matrix 는 발밑 그늘이 읽는다 (actor.js 의 stepFlash)
    this.fix = new Float64Array(N.length * 6);
    N.forEach((o, i) => { this.fix.set([o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z], i * 6); });
    this.auto = Uint8Array.from(N, (o) => (o.matrixAutoUpdate ? 1 : 0)); this.half = N.map((o) => o.hkHalf || null);      // 어깨의 절반 관절: 제 회전과 크기를 위팔에서 얻는다
    this.pos = N.map((o) => o.position); this.rot = N.map((o) => o.quaternion); this.scl = N.map((o) => o.scale);
    this.loc = N.map((o) => o.matrix.elements); this.wor = N.map((o) => o.matrixWorld.elements);
    N.forEach((o, i) => { o.hkRig = this; o.hkAt = i; o.updateWorldMatrix = askChain; if (i) o.updateMatrixWorld = askTree; });
  }
  _free() { if (this.nodes) this.nodes.forEach((o, i) => { delete o.hkRig; delete o.hkAt; delete o.updateWorldMatrix; if (i) delete o.updateMatrixWorld; }); }

  /** 마디가 붙거나 떨어졌다 (무기 · 찻잔 · 사진기) */
  rebind() { this._bind(); this.world(); }
  detach() { this._free(); this.nodes = null; delete this.root.updateMatrixWorld; }

  /** 마디 하나의 세계 행렬 (부모의 것은 그대로 믿는다) */
  one(i) { ONE[0] = i; this._run(ONE, 0, 1); }

  /**
   * 줄 L 의 from … to−1 번째 마디를 차례로 셈한다. 자리와 크기가 붙박이인 뼈(거의 모두)는 compose 와 mul 을 이은 것을 그 자리에서 (뼈의 matrix 는 적지 않는다: 읽는 곳이 없다).
   * 마디마다 함수를 부르지 않고 한 고리에서 돈다: 한 그림에 육백 번이 넘는 셈이라 부르고 배열을 찾는 값이 셈보다 컸다
   */
  _run(L, from, to) {
    const par = this.par, loose = this.loose, rot = this.rot, f = this.fix, wor = this.wor;
    for (let n = from; n < to; n++) {
      const i = L[n], p = par[i], o = wor[i];
      if (p < 0 || loose[i] !== 0) { this._loose(i, p, o); continue; }
      const a = wor[p], q = rot[i], e = i * 6, sx = f[e + 3], sy = f[e + 4], sz = f[e + 5];
      const x = q._x, y = q._y, z = q._z, w = q._w, x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const a0 = a[0], a1 = a[1], a2 = a[2], a4 = a[4], a5 = a[5], a6 = a[6], a8 = a[8], a9 = a[9], a10 = a[10], a12 = a[12], a13 = a[13], a14 = a[14];
      let u = (1 - (yy + zz)) * sx, v = (xy + wz) * sx, t = (xz - wy) * sx;
      o[0] = a0 * u + a4 * v + a8 * t; o[1] = a1 * u + a5 * v + a9 * t; o[2] = a2 * u + a6 * v + a10 * t; o[3] = 0;
      u = (xy - wz) * sy; v = (1 - (xx + zz)) * sy; t = (yz + wx) * sy;
      o[4] = a0 * u + a4 * v + a8 * t; o[5] = a1 * u + a5 * v + a9 * t; o[6] = a2 * u + a6 * v + a10 * t; o[7] = 0;
      u = (xz + wy) * sz; v = (yz - wx) * sz; t = (1 - (xx + yy)) * sz;
      o[8] = a0 * u + a4 * v + a8 * t; o[9] = a1 * u + a5 * v + a9 * t; o[10] = a2 * u + a6 * v + a10 * t; o[11] = 0;
      u = f[e]; v = f[e + 1]; t = f[e + 2];
      o[12] = a0 * u + a4 * v + a8 * t + a12; o[13] = a1 * u + a5 * v + a9 * t + a13; o[14] = a2 * u + a6 * v + a10 * t + a14; o[15] = 1;
    }
  }
  /** 자리나 크기가 움직이는 마디 · 뿌리 · 뼈가 아닌 마디 */
  _loose(i, p, w) {
    const l = this.loc[i];
    if (this.half[i] !== null) { const s = this.scl[i]; s.x = s.y = s.z = halfTurn(this.half[i], this.rot[i]); }
    if (this.auto[i]) compose(l, this.pos[i], this.rot[i], this.scl[i]);
    if (p >= 0) mul(w, this.wor[p], l);
    else if (this.root.parent) mul(w, this.root.parent.matrixWorld.elements, l);
    else for (let k = 0; k < 16; k++) w[k] = l[k];
  }

  /** 뿌리에서 이 마디까지 */
  chain(i) { const P = this.path[i]; this._run(P, 0, P.length); }
  /** 두 마디까지 (같이 지나는 앞부분은 한 번만) */
  pair(i, j) {
    const P = this.path[i], Q = this.path[j]; let k = 0;
    while (k < P.length && k < Q.length && P[k] === Q[k]) k++;
    this._run(P, 0, P.length); this._run(Q, k, Q.length);
  }

  span(from, to) { this._run(this.all, from, to); }
  world() {
    const at = this.at, P = this.pos[0], Q = this.rot[0], S = this.scl[0];
    this._run(this.all, 0, this.par.length);
    at[0] = P.x; at[1] = P.y; at[2] = P.z; at[3] = Q._x; at[4] = Q._y; at[5] = Q._z; at[6] = Q._w; at[7] = S.x; at[8] = S.y; at[9] = S.z;
    this.count += 1;
  }
  moved() {
    const a = this.at, P = this.pos[0], Q = this.rot[0], S = this.scl[0];
    return a[0] !== P.x || a[1] !== P.y || a[2] !== P.z || a[3] !== Q._x || a[4] !== Q._y || a[5] !== Q._z || a[6] !== Q._w || a[7] !== S.x || a[8] !== S.y || a[9] !== S.z;
  }
}
