// src/gfx/fx/summonskin.js — 소환물 GLB 하나를 '재질마다 한 번에 그리는' 모델로 엮는다. 담당 gfx-fx. summons.js 가 읽는다.
//# allFunctionsCalledOnLoad
// 노 열 개 · 바퀴 넷 · 날개 넷이 저마다 메시면 배 한 척에 그리기 스무 번이다. 이름 있는 노드는 뼈가 되고, 같은 재질의 메시는
// 한 SkinnedMesh 로 합친다 (움직임은 전처럼 노드를 돌리면 된다). 그리기 수 = 재질 수 (1 – 3).
// 원본은 한 번만 엮어 scene.userData.skin 에 둔다. 복제끼리 geometry 를 나눠 쓴다.

import * as THREE from '../three.js';

/** 갈라 놓은 천 · 날개가 접힐 때 틈이 보이지 않게 이음매 둘레를 두 뼈가 나눠 맡는다: [앞 마디, 뒤 마디, 축, 폭 m, 이음점에서의 반지름] */
const SOFT = Object.freeze({
  ornithopter: [['wing_l', 'wing_l2', 'x', 0.16, 9], ['wing_r', 'wing_r2', 'x', 0.16, 9]],
  legion_eagle: [['banner1', 'banner2', 'y', 0.12, 9], ['banner2', 'banner3', 'y', 0.12, 9], ['eagle', 'wing_l', 'x', 0.07, 0.3], ['eagle', 'wing_r', 'x', 0.07, 0.3]],
});

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _w = new THREE.Vector3();

/** 이름을 받지 못한 잎 메시(양자화한 자리를 풀어 주는 노드)는 뼈가 되지 않는다 */
const leaf = (o) => o.isMesh && !o.children.length && (!o.name || /^mesh_/.test(o.name)) && !!o.parent;

export function skinTemplate(id, scene) {
  if (scene.userData.skin) return scene.userData.skin;
  scene.updateMatrixWorld(true);
  const bones = [], index = new Map(), byMat = new Map();
  const walk = (o, parent) => {
    if (leaf(o)) { add(o, index.get(o.parent)); return; }
    const b = new THREE.Object3D();
    b.name = o.name;
    b.position.copy(o.position); b.quaternion.copy(o.quaternion); b.scale.copy(o.scale);
    index.set(o, bones.length);
    bones.push(b);
    b.userData.src = o;
    if (parent) parent.add(b);
    if (o.isMesh) add(o, index.get(o));
    for (const c of o.children) walk(c, b);
  };
  const add = (mesh, bone) => { let L = byMat.get(mesh.material); if (!L) byMat.set(mesh.material, L = []); L.push({ mesh, bone }); };
  walk(scene, null);
  const soft = (SOFT[id] || []).map(([a, b, ax, w, r]) => {
    const A = bones.findIndex((q) => q.name === a), B = bones.findIndex((q) => q.name === b);
    if (A < 0 || B < 0) return null;
    const at = new THREE.Vector3().setFromMatrixPosition(bones[B].userData.src.matrixWorld), from = new THREE.Vector3().setFromMatrixPosition(bones[A].userData.src.matrixWorld);
    // 뒤 마디가 뻗는 쪽: 뒤 마디의 살이 이음점에서 어느 쪽에 있는가
    let sum = 0;
    bones[B].userData.src.traverse((o) => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) sum += _v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)[ax] - at[ax]; } });
    return { A, B, ax, w, r, at, sign: Math.sign(sum || at[ax] - from[ax]) || 1 };
  }).filter(Boolean);
  const inv = bones.map((b) => b.userData.src.matrixWorld.clone().invert());
  for (const b of bones) delete b.userData.src;
  const box = new THREE.Box3(), parts = [];
  for (const [mat, list] of byMat) parts.push({ mat, geo: weld(list, soft, box, mat) });
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  scene.userData.skin = { tree: bones[0], inv, parts, box, sphere };
  return scene.userData.skin;
}

function weld(list, soft, box, mat) {
  let nv = 0, ni = 0;
  for (const { mesh } of list) { const g = mesh.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const uvs = !!mat.map;
  const own = !!mat.vertexColors;            // 제 꼭짓점 색(투명도)이 있는가. 없으면 흰색을 준다: 소환물의 모든 조각이 셰이더 하나를 나눠 쓴다 (summonrig.js)
  const both = mat.side === THREE.DoubleSide; // 두 면이 다 보이는 조각은 뒤집은 면을 먼저 넣는다: three 가 두 번에 나눠 그리며 셰이더를 갈아 끼우지 않는다
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = uvs ? new Float32Array(nv * 2) : null, C = own ? new Float32Array(nv * 4) : new Uint8Array(nv * 4).fill(255);
  const J = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, f = 0;
  for (const { mesh, bone } of list) {
    const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, c = g.attributes.color, m = mesh.matrixWorld;
    const flip = m.determinant() < 0;
    _nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      const q = v + i;
      _v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, q * 3);
      box.expandByPoint(_v);
      if (n) _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize().toArray(N, q * 3); else N[q * 3 + 1] = 1;
      if (T && t) { T[q * 2] = t.getX(i); T[q * 2 + 1] = t.getY(i); }
      if (own) { C[q * 4] = c ? c.getX(i) : 1; C[q * 4 + 1] = c ? c.getY(i) : 1; C[q * 4 + 2] = c ? c.getZ(i) : 1; C[q * 4 + 3] = c && c.itemSize > 3 ? c.getW(i) : 1; }
      J[q * 4] = bone; W[q * 4] = 255;
      for (const s of soft) {
        if (bone !== s.A && bone !== s.B) continue;
        const d = s.sign * (_v[s.ax] - s.at[s.ax]);
        if (Math.abs(d) >= s.w || (bone === s.A ? d > 0.01 : d < -0.01)) continue;
        _w.copy(_v).sub(s.at); _w[s.ax] = 0;
        if (_w.length() > s.r) continue;
        const k = Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / (2 * s.w))));
        J[q * 4] = s.B; W[q * 4] = k; J[q * 4 + 1] = s.A; W[q * 4 + 1] = 255 - k;
        break;
      }
    }
    const ix = g.index, cnt = ix ? ix.count : p.count;
    for (let i = 0; i < cnt; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2;
      I[f++] = v + a; I[f++] = v + (flip ? d : b); I[f++] = v + (flip ? b : d);
    }
    v += p.count;
  }
  if (both) return twoFaced(P, N, T, C, J, W, I, nv, own);
  return build(P, N, T, C, J, W, I, own);
}

/** 뒤집은 면(법선도 반대) 다음에 앞면: 두 면을 차례로 그린 것과 같은 그림이 한 번에 나온다 */
function twoFaced(P, N, T, C, J, W, I, nv, own) {
  const twice = (a, k = 1) => { if (!a) return a; const b = new a.constructor(a.length * 2); b.set(a); for (let i = 0; i < a.length; i++) b[a.length + i] = a[i] * k; return b; };
  const n = I.length, ix = new (nv * 2 > 65535 ? Uint32Array : Uint16Array)(n * 2);
  for (let i = 0; i < n; i += 3) {
    ix[i] = nv + I[i]; ix[i + 1] = nv + I[i + 2]; ix[i + 2] = nv + I[i + 1];
    ix[n + i] = I[i]; ix[n + i + 1] = I[i + 1]; ix[n + i + 2] = I[i + 2];
  }
  const g = build(twice(P), twice(N, -1), twice(T), twice(C), twice(J), twice(W), ix, own);
  g.userData.both = true;
  return g;
}

function build(P, N, T, C, J, W, I, own) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (T) g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  g.setAttribute('color', new THREE.BufferAttribute(C, 4, !own));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

/** 엮은 원본의 복제 하나 → { root, free } */
export function cloneSkin(skin) {
  const root = skin.tree.clone(true), bones = [];
  (function list(o) { bones.push(o); for (const c of o.children) list(c); })(root);      // walk 와 같은 차례
  const skeleton = new THREE.Skeleton(bones, skin.inv);
  for (const p of skin.parts) {
    const m = new THREE.SkinnedMesh(p.geo, p.mat);
    m.frustumCulled = false;                       // 뼈가 멀리 나가는 모델이라 쉬는 자세의 구로 잴 수 없다
    m.boundingBox = skin.box; m.boundingSphere = skin.sphere;
    m.bind(skeleton, _id);
    root.add(m);
  }
  return { root, free() { skeleton.dispose(); } };
}
const _id = new THREE.Matrix4();
