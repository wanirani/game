// src/gfx/matrix.js — 그리기 직전의 행렬 셈 (ARCHITECTURE 17.7절). 담당 gfx-core.
//# allFunctionsCalledOnLoad
// three 의 scene.updateMatrixWorld() 는 그림마다 장면의 모든 물체(600개 남짓, 숨은 것까지)의 행렬을 새로 짓고 곱한다. 경기장은 거의 다 서 있는 것이다.
// placeAll 은 보이는 물체만 돌며, 자리 · 방향 · 크기가 달라진 것과 그 아래만 다시 셈한다. 숨어 있던 것은 다시 보이는 그림에서 셈한다.
// 셈하는 식과 차례는 three 와 같다 (값이 끝자리까지 같다).
// 도는 김에 그릴 것(메시 · 선 · 점 · 스프라이트 · 빛)의 맨 위만 한 줄로 모은다. stage.js 는 그리는 동안 장면의 자식을 이 줄로 바꿔 두어, three 가 두 번(그림자 · 본 그림)
// 도는 길에서 빈 묶음 60여 개를 뺀다. 그리는 차례는 three 가 다시 정하므로(renderOrder · 재질 · 깊이 · 번호) 그림은 같다.

import * as THREE from './three.js';

const PLAIN = THREE.Object3D.prototype.updateMatrixWorld;

/** 자리 p · 방향 q · 크기 s → 4×4 (Matrix4.compose 와 같은 식) */
export function compose(te, p, q, s) {
  const x = q._x, y = q._y, z = q._z, w = q._w, x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, sx = s.x, sy = s.y, sz = s.z;
  te[0] = (1 - (yy + zz)) * sx; te[1] = (xy + wz) * sx; te[2] = (xz - wy) * sx; te[3] = 0;
  te[4] = (xy - wz) * sy; te[5] = (1 - (xx + zz)) * sy; te[6] = (yz + wx) * sy; te[7] = 0;
  te[8] = (xz + wy) * sz; te[9] = (yz - wx) * sz; te[10] = (1 - (xx + yy)) * sz; te[11] = 0;
  te[12] = p.x; te[13] = p.y; te[14] = p.z; te[15] = 1;
}

/** 아랫줄이 0 0 0 1 인 두 행렬의 곱 */
export function mul(o, a, b) {
  const a0 = a[0], a1 = a[1], a2 = a[2], a4 = a[4], a5 = a[5], a6 = a[6], a8 = a[8], a9 = a[9], a10 = a[10];
  let x = b[0], y = b[1], z = b[2];
  o[0] = a0 * x + a4 * y + a8 * z; o[1] = a1 * x + a5 * y + a9 * z; o[2] = a2 * x + a6 * y + a10 * z; o[3] = 0;
  x = b[4]; y = b[5]; z = b[6];
  o[4] = a0 * x + a4 * y + a8 * z; o[5] = a1 * x + a5 * y + a9 * z; o[6] = a2 * x + a6 * y + a10 * z; o[7] = 0;
  x = b[8]; y = b[9]; z = b[10];
  o[8] = a0 * x + a4 * y + a8 * z; o[9] = a1 * x + a5 * y + a9 * z; o[10] = a2 * x + a6 * y + a10 * z; o[11] = 0;
  x = b[12]; y = b[13]; z = b[14];
  o[12] = a0 * x + a4 * y + a8 * z + a[12]; o[13] = a1 * x + a5 * y + a9 * z + a[13]; o[14] = a2 * x + a6 * y + a10 * z + a[14]; o[15] = 1;
}

/** 물체 하나를 마지막으로 셈한 때: 몇째 그림, 누구 아래, 자리 · 방향 · 크기 */
class Seen {
  constructor(o) {
    this.draws = !!(o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight || o.isLOD) || o.updateMatrixWorld !== PLAIN || (!!o.isGroup && o.renderOrder !== 0);
    this.turn = -1; this.notes = null; this.unseen = null; this.parent = null; this.p = o.position; this.q = o.quaternion; this.s = o.scale; this.at = new Float64Array(10).fill(NaN);
  }
  /** 달라졌으면 새 값을 적고 참 */
  take() {
    const p = this.p, q = this.q, s = this.s, A = this.at;
    const x = p.x, y = p.y, z = p.z, a = q._x, b = q._y, c = q._z, w = q._w, sx = s.x, sy = s.y, sz = s.z;
    if (A[0] === x && A[1] === y && A[2] === z && A[3] === a && A[4] === b && A[5] === c && A[6] === w && A[7] === sx && A[8] === sy && A[9] === sz) return false;
    A[0] = x; A[1] = y; A[2] = z; A[3] = a; A[4] = b; A[5] = c; A[6] = w; A[7] = sx; A[8] = sy; A[9] = sz;
    return true;
  }
}

let turn = 0;
function place(o, up, force, out) {
  const k = o.hkSeen || (o.hkSeen = new Seen(o));
  if (k.turn !== turn - 1 || k.parent !== o.parent) { force = true; k.parent = o.parent; }
  k.turn = turn;
  if (out !== null && k.draws) { out.push(o); out = null; }       // 이 아래는 three 가 스스로 내려간다
  if (o.updateMatrixWorld !== PLAIN || o.pivot) { o.updateMatrixWorld(force); return; }      // 제 방식이 있는 것: 뼈대 있는 몸 · 배우의 뿌리 · 배우 묶음
  const W = o.matrixWorld.elements;
  if (!o.matrixAutoUpdate) force = true;                         // 행렬을 손으로 적는 물체: 바뀌었는지 알 길이 없다
  else if (k.take()) { compose(o.matrix.elements, k.p, k.q, k.s); force = true; }
  if (force) {
    if (up) mul(W, up, o.matrix.elements); else o.matrixWorld.copy(o.matrix);
    o.matrixWorldNeedsUpdate = false;
  }
  const list = o.children;
  for (let i = 0; i < list.length; i++) { const c = list[i]; if (c.visible) place(c, W, force, out); }
}

/** 아직 안 보인 물체에도 적을 칸을 미리 (막 뒤에서 warmup.js 가): 경기 중에 처음 보일 때 물체의 모양이 바뀌면 엔진이 three 의 빠른 코드를 버린다 */
export function seeAll(root) { root.traverse((o) => { if (!o.hkSeen) o.hkSeen = new Seen(o); }); }

const drawn = [];
/** 장면의 보이는 물체를 제자리에 (stage.js 의 render 가 그리기 직전에) → 그릴 것의 줄 (다음 부름까지만 옳다) */
export function placeAll(scene) { turn += 1; drawn.length = 0; place(scene, null, false, drawn); return drawn; }
