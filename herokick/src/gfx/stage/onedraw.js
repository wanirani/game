// src/gfx/stage/onedraw.js — 서 있는 것들을 한 번에 그린다 (ARCHITECTURE 17.7절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 경기장의 소품 · 관중석 · 관중은 조각마다 드로 콜 하나씩이었다 (한 그림에 스무 번쯤). 재질이 같은 조각을 버퍼 하나로 모아 한 번에 그리고,
// 조각을 켜고 끄는 일(카메라 밖 · 카메라 앞을 막는 면)은 꼭짓점 셰이더의 숫자 하나로 한다: 꺼진 조각은 점 하나로 접힌다.
// 본디 물체는 버리지 않고 보이지 않는 묶음(stash)에 그대로 둔다 — 자리를 읽거나 감추는 쪽(sight.js · 확인 도구)은 예전처럼 그것을 만진다.

import * as THREE from '../three.js';
import { breathe } from '../../core/slice.js';

/** 그리지는 않지만 '보이는 것'을 셀 때는 들어가는 묶음. three 는 여기서 돌아선다 */
export function stash(name) {
  const g = new THREE.Group();
  g.name = name;
  g.visible = false;
  g.userData.kept = true;      // warmup.js 가 건너뛴다: 그릴 일이 없어 셰이더도 칩의 꼭짓점도 들지 않는다
  g.traverseVisible = function (fn) { for (const c of this.children) c.traverseVisible(fn); };
  return g;
}

const _pv = new THREE.Matrix4(), _fr = new THREE.Frustum(), _s = new THREE.Sphere();
/**
 * 조각들의 켜짐: on[k] = 1 | 0. 그리기 직전(onBeforeRender)에 test(camera) 를 부른다.
 * parts[k] = { sphere: Sphere (세계 자리), shown() → bool }
 */
export class Shown {
  constructor(parts, size) { this.parts = parts; this.on = new Float32Array(size); this.all = false; }
  /** → 켜진 마지막 조각의 번호 + 1 */
  test(camera) {
    _fr.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let end = 0;
    const P = this.parts, on = this.on;
    for (let k = 0; k < P.length; k++) { const y = P[k].shown() && _fr.intersectsSphere(P[k].sphere); on[k] = y ? 1 : 0; if (y) end = k + 1; }
    return end;
  }
}

// ── 소품 ─────────────────────────────────────────────────────────────────────

const MAX = 32;                         // 한 묶음의 조각(소품 갈래) 수. 넘치면 묶음이 하나 더 생긴다
const VERT = `attribute vec4 hkC;\nuniform vec4 hkPart[${MAX}];\nuniform float hkGain;\nvarying vec3 vHkC;\nflat varying vec3 vHkE;\n`;

/** 점마다 색을 든 민무늬 재질: 합쳐도 그림이 같다 */
function plain(o) {
  const m = o.material;
  return o.isMesh && !o.isSkinnedMesh && !o.userData.live && !o.instanceColor && !Array.isArray(m) && m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && m.vertexColors && !m.transparent && !(m.alphaTest > 0) && m.visible
    && !m.map && !m.emissiveMap && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.aoMap && !m.polygonOffset && m.depthWrite && m.depthTest
    && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile && o.renderOrder === 0 && o.geometry.attributes.color && o.geometry.attributes.normal && !Object.keys(o.geometry.morphAttributes).length;
}
const kindOf = (o) => { const m = o.material; return [m.roughness, m.metalness, m.side, m.flatShading, m.fog, m.toneMapped, m.envMapIntensity, o.castShadow].join('|'); };

function material(like, U, gain) {
  const m = new THREE.MeshStandardMaterial({ roughness: like.roughness, metalness: like.metalness, side: like.side, flatShading: like.flatShading, fog: like.fog, toneMapped: like.toneMapped });
  m.name = 'stage_props';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.hkPart = U; sh.uniforms.hkGain = gain;
    sh.vertexShader = VERT + sh.vertexShader.replace('#include <begin_vertex>', 'vec4 hkP = hkPart[int(hkC.w * 65535.0 + 0.5)];\nvHkC = hkC.rgb * hkGain; vHkE = hkP.rgb;\nvec3 transformed = hkP.w > 0.5 ? position : vec3(0.0);');
    sh.fragmentShader = 'varying vec3 vHkC;\nflat varying vec3 vHkE;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vHkC;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vHkE;');
  };
  m.customProgramCacheKey = () => 'hk-stage-props';
  return m;
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();

/** 소품 한 묶음 */
class PropBatch {
  constructor(list) {
    this.list = list.map((o) => ({ o, sphere: null, v: -1, at: 0, n: o.geometry.attributes.position.count, count: o.isInstancedMesh ? o.count : 1, shown: () => o.visible, was: null }));
    this.shown = new Shown(this.list, MAX);
    this.uni = { value: Array.from({ length: MAX }, () => new THREE.Vector4()) };
  }

  async build() {
    let nv = 0, ni = 0;
    for (const p of this.list) { const g = p.o.geometry; p.at = nv; nv += p.n * p.count; ni += (g.index ? g.index.count : p.n) * p.count; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    this.pos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage); this.nor = new THREE.BufferAttribute(nor, 4, true);
    let i = 0, k = 0, top = 1;            // top = 가장 밝은 색. 1 을 넘는 것(눈 덮인 울타리)이 있다: 나눠 담고 셰이더에서 되곱한다
    for (const p of this.list) { const C = p.o.geometry.attributes.color, t = p.o.material.color; for (let j = 0; j < p.n; j++) top = Math.max(top, C.getX(j) * t.r, C.getY(j) * t.g, C.getZ(j) * t.b); }
    const pack = (v) => Math.round((Math.max(0, v) / top) * 65535);
    for (const p of this.list) {
      const g = p.o.geometry, C = g.attributes.color, X = g.index, tint = p.o.material.color;
      p.o.updateWorldMatrix(true, false);
      this._sphere(p);
      for (let q = 0; q < p.count; q++) {
        this._write(p, q);
        const v0 = p.at + q * p.n;
        for (let j = 0; j < p.n; j++) {
          const c = (v0 + j) * 4;
          col[c] = pack(C.getX(j) * tint.r); col[c + 1] = pack(C.getY(j) * tint.g); col[c + 2] = pack(C.getZ(j) * tint.b); col[c + 3] = k;
        }
        const n = X ? X.count : p.n;
        for (let j = 0; j < n; j++) idx[i++] = v0 + (X ? X.getX(j) : j);
      }
      p.v = p.o.isInstancedMesh ? p.o.instanceMatrix.version : 0;
      p.was = p.o.isInstancedMesh ? p.o.instanceMatrix.array.slice(0, p.count * 16) : null;
      k += 1;
      await breathe();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('hkC', new THREE.BufferAttribute(col, 4, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    const first = this.list[0].o, mesh = this.mesh = new THREE.Mesh(g, material(first.material, this.uni, { value: top }));
    mesh.name = 'props:one';
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = this.list.some((p) => p.o.receiveShadow);       // 받지 않던 것은 그림자의 상자 밖에 있는 먼 뒷배경이다: 켜도 그림이 같다
    mesh.raycast = () => {};                                             // 광선은 본디 물체가 받는다
    mesh.onBeforeRender = (r, s, camera) => this._ready(camera);
    return mesh;
  }

  _sphere(p) {
    const g = p.o.geometry;
    if (p.o.isInstancedMesh) { p.o.computeBoundingSphere(); p.sphere = p.o.boundingSphere.clone().applyMatrix4(p.o.matrixWorld); return; }
    if (!g.boundingSphere) g.computeBoundingSphere();
    p.sphere = _s.copy(g.boundingSphere).applyMatrix4(p.o.matrixWorld).clone();
  }

  /** 소품 하나의 점들을 세계 자리로 (감춘 것은 크기 0 의 행렬이라 점 하나로 접힌다) */
  _write(p, q) {
    const g = p.o.geometry, P = g.attributes.position, N = g.attributes.normal, pos = this.pos.array, nor = this.nor.array, v0 = p.at + q * p.n;
    if (p.o.isInstancedMesh) { p.o.getMatrixAt(q, _m); _m.premultiply(p.o.matrixWorld); } else _m.copy(p.o.matrixWorld);
    const flat = Math.abs(_m.determinant()) < 1e-12;
    if (!flat) _n.getNormalMatrix(_m);
    for (let j = 0; j < p.n; j++) {
      const o = (v0 + j) * 3, c = (v0 + j) * 4;
      _v.fromBufferAttribute(P, j).applyMatrix4(_m); pos[o] = _v.x; pos[o + 1] = _v.y; pos[o + 2] = _v.z;
      if (flat) continue;
      _v.fromBufferAttribute(N, j).applyMatrix3(_n).normalize(); nor[c] = Math.round(_v.x * 127); nor[c + 1] = Math.round(_v.y * 127); nor[c + 2] = Math.round(_v.z * 127);
    }
  }

  /** 자리가 바뀐 소품(sight.js 가 감추거나 되돌린 것)만 다시 적는다 */
  sync() {
    for (const p of this.list) {
      if (!p.was || p.o.instanceMatrix.version === p.v) continue;
      p.v = p.o.instanceMatrix.version;
      const now = p.o.instanceMatrix.array, was = p.was;
      for (let q = 0; q < p.count; q++) {
        let same = true;
        for (let e = q * 16, z = e + 16; e < z; e++) if (now[e] !== was[e]) { same = false; was[e] = now[e]; }
        if (same) continue;
        this._write(p, q);
        this.pos.addUpdateRange((p.at + q * p.n) * 3, p.n * 3); this.pos.needsUpdate = true;
      }
    }
  }

  _ready(camera) {
    this.shown.test(camera);
    const U = this.uni.value, on = this.shown.on;
    for (let k = 0; k < this.list.length; k++) {
      const m = this.list[k].o.material, e = m.emissive, i = m.emissiveIntensity;
      U[k].set(e.r * i, e.g * i, e.b * i, on[k]);
    }
  }
}

/**
 * 다 지은 경기장(root)의 소품을 모은다 → { sync() } | null. 스스로 움직이는 것(userData.live) · 제 셰이더나 그림이 있는 것은 그대로 둔다
 */
export async function oneDraw(root) {
  const kinds = new Map();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => { if (!plain(o) || o.children.length) return; const k = kindOf(o); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(o); });
  const all = [];
  for (const list of kinds.values()) for (let i = 0; i < list.length; i += MAX) { const part = list.slice(i, i + MAX); if (part.length > 1) all.push(new PropBatch(part)); }
  for (const b of all) {
    const mesh = await b.build(), homes = new Map();
    for (const { o } of b.list) {
      if (!homes.has(o.parent)) { const s = stash('kept'); o.parent.add(s); homes.set(o.parent, s); }
      homes.get(o.parent).add(o);
    }
    root.add(mesh);
  }
  return all.length ? { batches: all, sync() { for (const b of all) b.sync(); } } : null;
}
