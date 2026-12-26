// src/gfx/fx/walls.js — 필살 방벽의 모습 (PLAY3_SPEC 2.8) + 필살 소품을 굽는 도구. 담당 gfx-fx. 경기에 들어갈 때 따로 받는다 (Fx.load).
//# allFunctionsCalledOnLoad
//
// 1) 굽는 도구: 도형 조각의 줄([모양, 크기, 자리, 돌림, 칠, 때]) → 합친 도형 하나(Prop). 그리기는 몸 · 테두리 · 빛 · 그림 가운데 있는 것만.
//    빛은 색에 구워 넣는다 — 낮밤 · 날씨가 달라도 필살의 모습은 같은 밝기로 읽힌다.
//    조각마다 가운데 점과 나오는 때(0–1)를 꼭짓점에 실어, 솟기(grow)와 부서지기(brk)를 GPU 에서 한다.
// 2) 방벽 일곱: 고랑의 흙벽 · 여섯 폭 병풍 · 학 날개 물결 · 백합 성벽 · 방패와 창 · 쌍둥이 돌기둥 · 열두 방패.
//    모르는 필살기는 원소 색의 돌담이다 — 빈 상자는 어디에도 없다.
// 원본 도형만 쓴다 (산 모델 없음).

import * as THREE from '../three.js';
import { col, clamp } from './elements.js';

// ── 실루엣 (한 변이 1 쯤인 자리표, y 가 위) ──────────────────────────────────
// 'M x y' 시작 · 'L' 선 · 'Q' 굽음 · 'C' 굽음 · 'O x y' 구멍 시작

const PATHS = {
  // 깃털: 밑에서 위로 1
  feather: 'M 0 0 C 0.1 0.12 0.17 0.42 0.13 0.72 C 0.1 0.9 0.05 0.97 0 1 C -0.06 0.93 -0.15 0.76 -0.13 0.5 C -0.12 0.3 -0.07 0.12 0 0',
  // 백합 문양
  lily: 'M 0 1 C 0.16 0.8 0.2 0.6 0.09 0.34 C 0.2 0.5 0.3 0.66 0.44 0.62 C 0.58 0.57 0.56 0.36 0.4 0.36 C 0.34 0.36 0.33 0.42 0.35 0.46 C 0.24 0.42 0.18 0.32 0.15 0.22 L 0.24 0.22 L 0.24 0.12 L 0.13 0.12 C 0.14 0.02 0.2 -0.06 0.26 -0.12 L 0.09 -0.12 L 0 -0.3 L -0.09 -0.12 L -0.26 -0.12 C -0.2 -0.06 -0.14 0.02 -0.13 0.12 L -0.24 0.12 L -0.24 0.22 L -0.15 0.22 C -0.18 0.32 -0.24 0.42 -0.35 0.46 C -0.33 0.42 -0.34 0.36 -0.4 0.36 C -0.56 0.36 -0.58 0.57 -0.44 0.62 C -0.3 0.66 -0.2 0.5 -0.09 0.34 C -0.2 0.6 -0.16 0.8 0 1',
  // 아래가 뾰족한 방패
  kite: 'M -0.5 0.5 Q 0 0.68 0.5 0.5 L 0.5 0.1 C 0.48 -0.35 0.2 -0.68 0 -0.85 C -0.2 -0.68 -0.48 -0.35 -0.5 0.1 L -0.5 0.5',
  // 위에서 본 제비 (머리가 +y)
  swallow: 'M 0 0.62 C 0.1 0.56 0.13 0.42 0.12 0.3 C 0.45 0.34 0.86 0.12 1.16 -0.34 C 0.8 -0.16 0.44 -0.1 0.14 -0.08 C 0.12 -0.24 0.1 -0.34 0.09 -0.42 L 0.34 -0.96 L 0 -0.6 L -0.34 -0.96 L -0.09 -0.42 C -0.1 -0.34 -0.12 -0.24 -0.14 -0.08 C -0.44 -0.1 -0.8 -0.16 -1.16 -0.34 C -0.86 0.12 -0.45 0.34 -0.12 0.3 C -0.13 0.42 -0.1 0.56 0 0.62',
  // 초승달 날 (안쪽이 -y)
  crescent: 'M -1 -0.12 C -0.72 0.52 0.72 0.52 1 -0.12 C 0.6 0.2 -0.6 0.2 -1 -0.12',
  // 불꽃 한 갈래
  flame: 'M 0 -0.1 C 0.34 0 0.46 0.3 0.3 0.6 C 0.26 0.5 0.2 0.46 0.17 0.44 C 0.22 0.72 0.1 0.94 -0.06 1.1 C -0.04 0.86 -0.14 0.72 -0.26 0.56 C -0.42 0.3 -0.34 0.02 0 -0.1',
  // 깃발 (왼쪽 변이 대, 오른쪽이 두 갈래)
  banner: 'M 0 0.5 L 1.5 0.5 L 1.2 0 L 1.5 -0.5 L 0 -0.5 L 0 0.5',
  // 아래로 드리운 천
  cloth: 'M -0.5 1 L 0.5 1 L 0.5 0.12 L 0 -0.12 L -0.5 0.12 L -0.5 1',
  // 꽃잎
  petal: 'M 0 0 C 0.3 0.1 0.42 0.5 0.26 0.86 C 0.18 1 0.08 0.94 0 0.86 C -0.08 0.94 -0.18 1 -0.26 0.86 C -0.42 0.5 -0.3 0.1 0 0',
  // 위에서 본 배 (이물이 +y)
  ship: 'M 0 0.5 C 0.2 0.42 0.44 0.26 0.48 0.04 C 0.5 -0.14 0.46 -0.36 0.36 -0.5 L -0.36 -0.5 C -0.46 -0.36 -0.5 -0.14 -0.48 0.04 C -0.44 0.26 -0.2 0.42 0 0.5',
  // 기어오르는 용 (옆모습)
  dragon: 'M -0.5 -0.9 C -0.1 -1 0.42 -0.86 0.42 -0.5 C 0.42 -0.2 -0.1 -0.2 -0.14 0.06 C -0.16 0.2 0 0.26 0.14 0.24 L 0.5 0.5 L 0.34 0.56 L 0.46 0.72 L 0.24 0.7 L 0.2 0.94 L 0.04 0.74 C -0.3 0.74 -0.5 0.4 -0.46 0.06 L -0.92 0.42 L -0.8 0.08 L -1 0 L -0.7 -0.12 L -0.74 -0.3 L -0.36 -0.2 C -0.2 -0.42 0.1 -0.42 0.1 -0.56 C 0.08 -0.7 -0.3 -0.66 -0.5 -0.9',
};

const NUM = /[MLQCO]|-?\d*\.?\d+/g;
function shapesOf(name, sx, sy) {
  const out = [];
  let cur = null, tk = null, i = 0;
  const t = PATHS[name].match(NUM);
  const n = () => Number(t[i++]);
  let cmd = 'M';
  while (i < t.length) {
    if (/[MLQCO]/.test(t[i])) cmd = t[i++];
    if (cmd === 'M') { cur = new THREE.Shape(); out.push(cur); tk = cur; tk.moveTo(n() * sx, n() * sy); cmd = 'L'; }
    else if (cmd === 'O') { tk = new THREE.Path(); cur.holes.push(tk); tk.moveTo(n() * sx, n() * sy); cmd = 'L'; }
    else if (cmd === 'L') tk.lineTo(n() * sx, n() * sy);
    else if (cmd === 'Q') tk.quadraticCurveTo(n() * sx, n() * sy, n() * sx, n() * sy);
    else tk.bezierCurveTo(n() * sx, n() * sy, n() * sx, n() * sy, n() * sx, n() * sy);
  }
  return out;
}

// ── 도형 ──────────────────────────────────────────────────────────────────────

/** 모양 이름 + 크기 → 풀어 놓은(non-indexed) 도형 */
function raw(kind, a) {
  let g;
  switch (kind) {
    case 'box': g = new THREE.BoxGeometry(a[0], a[1], a[2]); break;
    case 'cyl': g = new THREE.CylinderGeometry(a[0], a[1], a[2], a[3] || 12, 1, !!a[4]); break;            // 위 반지름 · 아래 반지름 · 높이 · 모 · 뚜껑 없음
    case 'cone': g = new THREE.ConeGeometry(a[0], a[1], a[2] || 8); break;
    case 'sph': g = new THREE.SphereGeometry(a[0], a[1] || 10, a[2] || 8); break;
    case 'dod': g = new THREE.DodecahedronGeometry(a[0], 0); break;
    case 'oct': g = new THREE.OctahedronGeometry(a[0], 0); break;
    case 'tor': g = new THREE.TorusGeometry(a[0], a[1], a[3] || 6, a[4] || 22, a[2] || Math.PI * 2); break; // 큰 반지름 · 작은 반지름 · 호
    case 'ring': g = new THREE.RingGeometry(a[0], a[1], a[2] || 32, 1, 0, a[3] || Math.PI * 2); break;       // 안 · 밖 · 모 · 호 (XY 판)
    case 'quad': {                                                                                          // 폭 · 높이 · 그림의 자리 u0 v0 u1 v1
      g = new THREE.PlaneGeometry(a[0], a[1]);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, a[2] + (a[4] - a[2]) * uv.getX(i), a[3] + (a[5] - a[3]) * uv.getY(i));
      break;
    }
    case 'star': {                                                                                          // 갈래 · 바깥 · 안 · 두께
      const s = new THREE.Shape();
      for (let i = 0; i < a[0] * 2; i++) {
        const r = i % 2 ? a[2] : a[1], t = (i / (a[0] * 2)) * Math.PI * 2 + Math.PI / 2;
        if (i) s.lineTo(Math.cos(t) * r, Math.sin(t) * r); else s.moveTo(Math.cos(t) * r, Math.sin(t) * r);
      }
      g = new THREE.ExtrudeGeometry(s, { depth: a[3] || 0.08, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -(a[3] || 0.08) / 2);
      break;
    }
    case 'shp': {                                                                                           // 실루엣 이름 · 가로 배율 · 세로 배율 · 두께
      const d = a[3] || 0.06;
      g = new THREE.ExtrudeGeometry(shapesOf(a[0], a[1], a[2]), { depth: d, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -d / 2);
      break;
    }
    case 'rib': {                                                                                           // 굵기 · 점들 · 마디
      const c = new THREE.CatmullRomCurve3(a[1].map((p) => new THREE.Vector3(p[0], p[1], p[2])), !!a[3]);
      g = new THREE.TubeGeometry(c, a[2] || 16, a[0], 6, !!a[3]);
      break;
    }
    default: g = new THREE.DodecahedronGeometry(0.5, 0);
  }
  return g.index ? g.toNonIndexed() : g;
}

const FIXED = { w: '#FFFFFF', k: '#1C1620', g: '#F2C94C', o: '#C9962E', r: '#C93A2E', s: '#8E8A84', W: '#F4EFE3' };
const _c = new THREE.Color(), _c2 = new THREE.Color();
/** 칠 이름 → 색. a c1 · b c2 · A/B 는 그 어두운 색 · 나머지는 정해진 색이나 #색 */
function paintOf(p, c1, c2, out) {
  if (p === 'a') return out.copy(col(c1));
  if (p === 'b') return out.copy(col(c2));
  if (p === 'A') return out.copy(col(c1)).multiplyScalar(0.34);
  if (p === 'B') return out.copy(col(c2)).multiplyScalar(0.34);
  return out.copy(col(FIXED[p] || p));
}

const SUN = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _v = new THREE.Vector3(), _n = new THREE.Vector3();

/**
 * 조각들 → { solid, hull, glow, tex } (없는 것은 null).
 * 조각 = [모양, 크기, 자리, 돌림|null, 칠, 때(0–1, 없으면 0)]. 칠 '아래색/위색' 은 높이로 번지고, 앞의 '!' 는 빛나는 조각, '#T' 는 그림 붙는 조각.
 */
export function bake(parts, c1, c2, ink = 0.045) {
  const acc = { solid: [], hull: [], glow: [], tex: [] };
  const mk = () => ({ p: [], n: 0, c: [], k: [], uv: [] });
  const B = { solid: mk(), hull: mk(), glow: mk(), tex: mk() };
  for (const [kind, size, pos, rot, paint, when] of parts) {
    const g = raw(kind, size);
    g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const glow = paint[0] === '!', tex = paint === '#T';
    const [lo, hi] = (glow ? paint.slice(1) : tex ? 'w' : paint).split('/');
    paintOf(lo, c1, c2, _c); paintOf(hi || lo, c1, c2, _c2);
    let y0 = Infinity, y1 = -Infinity, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; cx += P.getX(i); cy += y; cz += P.getZ(i); }
    cx /= P.count; cy /= P.count; cz /= P.count;
    _p.set(pos ? pos[0] : 0, pos ? pos[1] : 0, pos ? pos[2] : 0);
    _q.setFromEuler(rot ? _e.set(rot[0], rot[1], rot[2]) : _e.set(0, 0, 0));
    _m.compose(_p, _q, _s);
    const C = _v.set(cx, cy, cz).applyMatrix4(_m).clone();
    const T = glow ? B.glow : tex ? B.tex : B.solid;
    const outline = !glow && !tex && ink > 0;
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i);
      _v.set(lx, ly, lz).applyMatrix4(_m);
      _n.set(N.getX(i), N.getY(i), N.getZ(i)).applyQuaternion(_q);
      const u = y1 > y0 ? (ly - y0) / (y1 - y0) : 0;
      // 빛 세 단: 그늘 · 가운데 · 밝은 면 (캐릭터의 단 있는 그늘과 같은 말씨)
      const d = _n.dot(SUN);
      const lit = glow || tex ? 1 : d > 0.45 ? 1.08 : d > -0.05 ? 0.86 : 0.6;
      const k = glow ? 1.5 : lit;
      T.p.push(_v.x, _v.y, _v.z);
      T.c.push((_c.r + (_c2.r - _c.r) * u) * k, (_c.g + (_c2.g - _c.g) * u) * k, (_c.b + (_c2.b - _c.b) * u) * k);
      T.k.push(C.x, C.y, C.z, when || 0);
      if (tex) T.uv.push(U.getX(i), U.getY(i));
      T.n++;
      if (outline) {
        // 테두리: 조각의 가운데에서 바깥으로 조금 부풀린 뒷면
        const ox = lx - cx, oy = ly - cy, oz = lz - cz, l = Math.hypot(ox, oy, oz) || 1;
        _v.set(lx + (ox / l) * ink * 1.5, ly + (oy / l) * ink * 1.5, lz + (oz / l) * ink * 1.5).applyMatrix4(_m);
        const H = B.hull;
        H.p.push(_v.x, _v.y, _v.z); H.k.push(C.x, C.y, C.z, when || 0); H.n++;
      }
    }
    g.dispose();
  }
  for (const k of Object.keys(B)) {
    const b = B[k];
    if (!b.n) { acc[k] = null; continue; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    if (b.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(b.k, 4));
    if (b.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.computeBoundingSphere();
    acc[k] = g;
  }
  return acc;
}

// ── 재질: 솟기 · 부서지기 · 잿빛을 더한 MeshBasicMaterial ─────────────────────

const HEAD = 'attribute vec4 aPart;\nuniform float uGrow, uBreak, uStag, uTop;\nuniform vec3 uFrom;\n';
const BODY = `
{
  float g = clamp(uGrow * (1.0 + uStag) - aPart.w * uStag, 0.0, 1.0);
  float q = g - 1.0;
  float e = 1.0 + 2.4 * q * q * q + 1.4 * q * q;          // overshoot, then settle
  transformed += uFrom * (1.0 - e);
  if (g < 0.02) transformed = aPart.xyz;
  if (uBreak > 0.0) {
    float r = fract(sin(dot(aPart.xyz, vec3(12.98, 78.23, 37.71))) * 43758.5453);
    vec3 c = aPart.xyz, l = transformed - c;
    float a = uBreak * (5.0 + 9.0 * r), sa = sin(a), ca = cos(a);
    l = vec3(l.x * ca - l.y * sa, l.x * sa + l.y * ca, l.z) * max(0.0, 1.0 - uBreak * 1.7);
    vec3 d = normalize(vec3(c.x, c.y - uTop * 0.35, c.z + (r - 0.5) * 2.0) + vec3(0.001, 0.0, 0.001));
    transformed = c + l + d * uBreak * (3.0 + 4.0 * r) + vec3(0.0, uBreak * (2.5 + 3.0 * r) - 11.0 * uBreak * uBreak, 0.0);
  }
}
`;
const GREY = '\nfloat hkL = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(hkL * 0.75 + 0.05), uGrey);\n';

function propMaterial(opts, U) {
  const m = new THREE.MeshBasicMaterial({ transparent: true, forceSinglePass: true, ...opts });   // 두 면을 한 번에: 나눠 그리면 프로그램과 그리기 호출이 두 배
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BODY);
    s.fragmentShader = 'uniform float uGrey;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + GREY);
  };
  m.customProgramCacheKey = () => 'hk-prop';
  return m;
}

/** 흰 점 하나: 무늬가 없는 조각도 무늬 있는 조각과 같은 셰이더 프로그램을 쓰게 한다 */
let WHITE = null;
export function whiteMap() {
  if (!WHITE) { WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.colorSpace = THREE.SRGBColorSpace; WHITE.needsUpdate = true; }
  return WHITE;
}

/** 구운 도형 하나의 모습. grow 0 → 1 솟기, brk 초(0 = 멀쩡), alpha · grey 0–1 */
export class Prop {
  constructor(baked, { map = null, mapAlpha = 1, from = [0, -3.4, 0], stagger = 0.6, top = 3.2 } = {}) {
    this.U = { uGrow: { value: 0 }, uBreak: { value: 0 }, uStag: { value: stagger }, uTop: { value: top }, uFrom: { value: new THREE.Vector3(from[0], from[1], from[2]) }, uGrey: { value: 0 } };
    this.obj = new THREE.Group();
    this.mats = [];
    this.base = [];
    this._a = 1;
    const add = (g, mat, order) => {
      if (!g) return null;
      const me = new THREE.Mesh(g, mat);
      me.frustumCulled = false;
      me.renderOrder = order;
      this.obj.add(me); this.mats.push(mat); this.base.push(mat.opacity);
      return me;
    };
    this.hull = add(baked.hull, propMaterial({ color: '#181218', side: THREE.BackSide }, this.U), 0);
    add(baked.solid, propMaterial({ vertexColors: true, map: whiteMap(), side: THREE.DoubleSide }, this.U), 0);
    add(baked.tex, propMaterial({ vertexColors: true, map, side: THREE.DoubleSide, opacity: mapAlpha, depthWrite: mapAlpha >= 1 }, this.U), 1);
    add(baked.glow, propMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }, this.U), 2);
  }

  set grow(v) { this.U.uGrow.value = clamp(v, 0, 1); }
  get grow() { return this.U.uGrow.value; }
  set brk(v) { this.U.uBreak.value = Math.max(0, v); }
  set grey(v) { this.U.uGrey.value = clamp(v, 0, 1); }
  /** 전체의 진하기. 옅어지면 테두리를 먼저 뺀다 (비친 테두리가 속을 채워 보이지 않게) */
  set alpha(a) {
    if (Math.abs(a - this._a) < 0.004) return;
    this._a = a;
    for (let i = 0; i < this.mats.length; i++) {
      const m = this.mats[i];
      m.opacity = this.base[i] * a;
      m.depthWrite = a > 0.95 && this.base[i] >= 1 && !(m.toneMapped === false);
    }
    if (this.hull) this.hull.visible = a > 0.95;      // 비치는 벽에 테두리를 남기면 속이 검게 찬다
  }
  get alpha() { return this._a; }

  dispose() { for (const m of this.mats) m.dispose(); if (this.obj.parent) this.obj.parent.remove(this.obj); }
}

const BAKED = new Map();
/** 같은 이름의 도형은 한 번만 굽는다 (필살기마다 색이 하나라 이름이 곧 색이다) */
export function bakedOf(key, make) {
  let b = BAKED.get(key);
  if (!b) { b = make(); BAKED.set(key, b); }
  return b;
}

const TEX = new Map();
/** 붓으로 그린 그림 하나 (필살기마다 한 번) */
export function paintTexture(key, w, h, draw) {
  let t = TEX.get(key);
  if (t) return t;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  TEX.set(key, t);
  return t;
}

/** 지금까지 그린 그림을 하나씩 그림 칩에 올린다 (막 뒤에서). 이미 올라간 것은 건너뛴다 */
export function * uploadPaint(renderer) {
  for (const t of TEX.values()) { try { renderer.initTexture(t); } catch { /* 처음 그릴 때 올린다 */ } yield; }
}

// ── 방벽 일곱 (폭 w · 높이 h, 앞이 +z) ────────────────────────────────────────

const hash = (i, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** 로마의 첫 고랑: 발끝에서 뻗는 고랑을 따라 흙이 차례로 솟고, 끝에 쟁기가 박혀 있다 */
function firstFurrow(w, h) {
  const L = [['box', [w, 0.06, 0.7], [0, 0.04, 0.95], null, '#3A2212'], ['box', [w, 0.14, 0.22], [0, 0.07, 1.36], null, '#8A5A2E']];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), hh = h * (0.74 + 0.26 * hash(i)), t = i / n;
    L.push(['cyl', [0.3 + 0.12 * hash(i, 2), 0.56, hh, 6], [x, hh / 2, 0.08 * (hash(i, 3) - 0.5)], [0.08 * (hash(i, 4) - 0.5), hash(i, 5) * 3, 0.16 * (hash(i, 6) - 0.5)], i % 2 ? '#6B3F1C/#C98A44' : '#5A3417/#B67A34', t]);
    L.push(['cone', [0.4, 0.34, 6], [x, hh + 0.08, 0], [0, hash(i, 7) * 3, 0], '#3F7A2E/#7DBB4A', t]);
    L.push(['dod', [0.2 + 0.16 * hash(i, 8)], [x + 0.3 * (hash(i, 9) - 0.5), 0.2, 0.55 + 0.2 * hash(i, 10)], [hash(i, 11) * 3, 0, 0], '#9A6532', t]);
  }
  const x = w / 2 + 0.35;
  L.push(['box', [0.16, 0.16, 2.0], [x, 0.75, 0.2], [0.35, 0, 0], '#7A5230', 1], ['shp', ['petal', 0.7, 0.9, 0.1], [x, 0.0, 1.05], [0.9, 0, 0], '#C9D3DE', 1]);
  for (const s of [-1, 1]) L.push(['box', [0.1, 1.5, 0.1], [x + 0.2 * s, 1.25, -0.75], [-0.5, 0, 0.12 * s], '#7A5230', 1]);
  return { parts: L, stagger: 1.6 };
}

function fujiPaint(c, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2B2A78'); sky.addColorStop(0.5, '#6F7FE0'); sky.addColorStop(0.78, '#F6C9B8'); sky.addColorStop(1, '#F3E3C0');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  c.fillStyle = '#F2C94C';                                              // 금빛 구름
  const cloud = (x, y, s) => { c.beginPath(); for (let i = 0; i < 5; i++) c.ellipse(x + (i - 2) * 34 * s, y + (i % 2) * 8 * s, 30 * s, 12 * s, 0, 0, 7); c.fill(); };
  cloud(w * 0.12, h * 0.2, 1.2); cloud(w * 0.9, h * 0.16, 1.1); cloud(w * 0.86, h * 0.56, 0.9); cloud(w * 0.1, h * 0.64, 0.9);
  const m = (top, half, base) => { c.beginPath(); c.moveTo(w / 2 - half, base); c.quadraticCurveTo(w / 2 - half * 0.34, base - (base - top) * 0.46, w / 2 - half * 0.09, top); c.lineTo(w / 2 + half * 0.09, top); c.quadraticCurveTo(w / 2 + half * 0.34, base - (base - top) * 0.46, w / 2 + half, base); c.closePath(); };
  m(h * 0.12, w * 0.46, h * 0.9); c.fillStyle = '#31539E'; c.fill();
  c.save(); m(h * 0.12, w * 0.46, h * 0.9); c.clip();                    // 눈 덮인 봉우리
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.44);
  for (let i = 0; i <= 14; i++) c.lineTo(w - (i / 14) * w, h * (i % 2 ? 0.58 : 0.42)); c.closePath(); c.fill(); c.restore();
  c.fillStyle = '#1F3F7A'; c.beginPath(); c.moveTo(0, h);                 // 물결
  for (let x = 0; x <= w; x += 24) c.quadraticCurveTo(x + 12, h * 0.8, x + 24, h * 0.88); c.lineTo(w, h); c.closePath(); c.fill();
  c.strokeStyle = '#EAF4FF'; c.lineWidth = 4; c.beginPath(); for (let x = 0; x <= w; x += 24) { c.moveTo(x, h * 0.88); c.quadraticCurveTo(x + 12, h * 0.8, x + 24, h * 0.88); } c.stroke();
}

/** 후지산 병풍: 여섯 폭이 한 폭씩 미끄러져 펼쳐진다 */
function fujiScreen(w, h) {
  const L = [], n = 6, pw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * pw, a = (i % 2 ? 1 : -1) * 0.36, t = i / n;
    const rx = Math.cos(a) * pw * 0.52, rz = -Math.sin(a) * pw * 0.52;
    L.push(['quad', [pw * 1.06, h * 0.92, i / n, 0, (i + 1) / n, 1], [x, h * 0.5 + 0.06, 0], [0, a, 0], '#T', t]);
    L.push(['box', [0.12, h, 0.12], [x - rx, h / 2 + 0.04, -rz], [0, a, 0], '#5A1E1A', t], ['box', [0.12, h, 0.12], [x + rx, h / 2 + 0.04, rz], [0, a, 0], '#5A1E1A', t]);
    for (const y of [0.1, h * 0.98]) L.push(['box', [pw * 1.06, 0.14, 0.12], [x, y, 0], [0, a, 0], 'g', t]);
  }
  return { parts: L, stagger: 2.4, from: [-pw, -0.5, 0], map: paintTexture('fuji', 1024, 440, fujiPaint) };
}

/** 학익진: 가운데 학의 목과 머리, 양쪽으로 활짝 벌어지는 물결 깃. 두 날개를 앞으로 감싸 세워 옆에서 보아도 기둥이 아니라 날개로 보인다 */
function craneWings(w, h) {
  const L = [], n = 9, SW = 0.42, cs = Math.cos(SW), sn = Math.sin(SW), BACK = 0.55;      // SW = 날개가 앞으로 꺾인 각
  const at = (s, r, y, z) => [s * r * cs, y, r * sn - BACK + z];
  for (const s of [-1, 1]) {
    for (let j = 0; j < n; j++) {
      const u = j / (n - 1), a = 1.42 - 1.24 * u, len = Math.min(w * 0.5, h * (0.86 + 0.32 * u)), rot = [0, -s * SW, -s * (Math.PI / 2 - a)];
      L.push(['shp', ['feather', 2.5, len, 0.07], at(s, 0.25 + 0.2 * u, 0.3 + 0.35 * (1 - u), -0.05 * j), rot, j >= n - 3 ? '#1F7FD6/#12305E' : '#2A9BF0/#FFFFFF', 0.12 + 0.7 * u]);
      if (j % 2 === 0) L.push(['shp', ['feather', 2.1, len * 0.6, 0.07], at(s, 0.25 + 0.2 * u, 0.26 + 0.25 * (1 - u), 0.24 - 0.03 * j), rot, '#0F6FCC/#9BE0FF', 0.05 + 0.7 * u]);
    }
    for (let i = 0; i < 5; i++) L.push(['tor', [0.34, 0.12, Math.PI * 1.25, 6, 12], at(s, 0.55 + i * 0.68, 0.26, 0.38), [0, -s * SW, s > 0 ? -0.3 : Math.PI * 0.05], i % 2 ? '#EAF8FF' : '#3BB6FF', i / 6]);
  }
  L.push(['rib', [0.13, [[0, 0.2, 0.2], [0.1, 1.0, 0.42], [-0.14, 1.8, 0.3], [0, 2.5, 0.42]], 18], [0, 0, 0.1], null, 'w/#26324A', 0]);
  L.push(['sph', [0.23], [0, 2.62, 0.56], null, 'w', 0], ['sph', [0.15], [0, 2.82, 0.54], null, 'r', 0], ['cone', [0.08, 0.62, 6], [0, 2.56, 1.02], [Math.PI / 2, 0, 0], '#E8B84A', 0]);
  return { parts: L, stagger: 1.2, from: [0, -h, 0] };
}

/** 백합의 성벽: 돌을 쌓은 성벽, 푸른 지붕의 둥근 탑 둘, 금빛 백합 깃발 */
function lilyRampart(w, h) {
  const L = [], tx = w / 2 - 0.72, bw = (tx * 2 - 0.6) / 6;
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6 + (r % 2); i++) {
    const x = -bw * 3 + (i + (r % 2 ? 0 : 0.5)) * bw;
    L.push(['box', [bw * 0.96, 0.44, 0.7], [x, 0.24 + r * 0.46, 0.03 * (hash(r * 7 + i) - 0.5)], null, hash(r * 9 + i, 2) > 0.5 ? '#B4AA98' : '#CFC5B2', r / 8]);
  }
  for (let i = 0; i < 5; i++) L.push(['box', [0.5, 0.46, 0.76], [(i - 2) * 0.92, 2.72, 0], null, '#D9CFBC', 0.7]);
  for (const s of [-1, 1]) {
    L.push(['cyl', [0.7, 0.8, h * 0.86, 12], [s * tx, h * 0.43, 0], null, '#9C9282/#D2C8B6', 0.2], ['cyl', [0.86, 0.72, 0.34, 12], [s * tx, h * 0.9, 0], null, '#E4DAC6', 0.6]);
    L.push(['cone', [0.94, 1.1, 12], [s * tx, h * 0.9 + 0.7, 0], null, '#1E4FB8/#3E7CF0', 0.8], ['sph', [0.13], [s * tx, h * 0.9 + 1.3, 0], null, 'g', 0.9]);
    L.push(['box', [0.2, 0.6, 0.1], [s * tx, h * 0.5, 0.76], null, 'k', 0.4]);
  }
  L.push(['shp', ['cloth', 1.7, 1.75, 0.08], [0, 0.62, 0.42], null, '#2866E8', 0.8], ['shp', ['lily', 1.25, 1.15, 0.1], [0, 1.42, 0.5], null, 'g', 0.9]);
  L.push(['cyl', [0.05, 0.05, 1.7, 6], [0, 3.6, 0], null, '#8A6A3A', 0.8], ['shp', ['banner', 0.85, 0.8, 0.05], [0.04, 4.05, 0], null, 'w', 1]);
  return { parts: L, stagger: 1 };
}

/** 마케도니아 밀집 방진: 둥근 방패 일곱과 앞으로 내린 긴 창, 뒷줄은 창을 세웠다 */
function phalanx(w, h) {
  const L = [], n = 7, d = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * d, t = Math.abs(i - 3) / 5;
    L.push(['cyl', [0.24, 0.32, 1.35, 8], [x, 0.7, -0.15], null, '#4A3A34/#8C5A3A', t], ['sph', [0.25], [x, 1.62, -0.12], null, '#C9962E', t], ['box', [0.1, 0.3, 0.62], [x, 1.95, -0.18], null, i % 2 ? '#18C4DC' : '#E8F6FA', t]);
    L.push(['cyl', [0.6, 0.6, 0.12, 20], [x, 1.02, 0.36], [Math.PI / 2, 0, 0.0], '#E3EAF2', t], ['tor', [0.57, 0.08, 0, 6, 20], [x, 1.02, 0.4], null, '#D9A441', t], ['star', [8, 0.44, 0.17, 0.08], [x, 1.02, 0.46], null, '#18A8C4', t], ['sph', [0.12], [x, 1.02, 0.5], null, 'g', t]);
    const len = 4.0;                                                      // 앞으로 내린 창
    L.push(['cyl', [0.045, 0.055, len, 6], [x + 0.36, 1.3, 1.1], [Math.PI / 2 + 0.12, 0, 0], '#A8743C', t], ['cone', [0.13, 0.55, 4], [x + 0.36, 1.04, 3.32], [Math.PI / 2 + 0.12, 0, 0], '#F4FAFF', t]);
    L.push(['cyl', [0.04, 0.04, h * 1.15, 6], [x - 0.2, h * 0.62, -0.7], [-0.16, 0, 0], '#A8743C', 0.4 + t], ['cone', [0.12, 0.5, 4], [x - 0.2, h * 1.2, -1.0], [-0.16, 0, 0], '#F4FAFF', 0.4 + t]);
  }
  return { parts: L, stagger: 0.7 };
}

function glyphPaint(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,240,170,0.95)'); g.addColorStop(0.5, 'rgba(247,214,110,0.6)'); g.addColorStop(1, 'rgba(255,236,160,0.95)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#A8701C'; c.fillStyle = '#A8701C'; c.lineWidth = 7; c.lineCap = 'round';
  // 줄마다 간단한 그림 글자: 해 · 물결 · 눈 · 새 · 갈대
  const G = [
    (x, y, s) => { c.beginPath(); c.arc(x, y, s * 0.32, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, s * 0.08, 0, 7); c.fill(); },
    (x, y, s) => { for (const k of [-0.2, 0.05, 0.3]) { c.beginPath(); c.moveTo(x - s * 0.4, y + k * s); for (let i = 0; i < 4; i++) c.lineTo(x - s * 0.4 + (i + 0.5) * s * 0.2, y + k * s + (i % 2 ? 1 : -1) * s * 0.08); c.stroke(); } },
    (x, y, s) => { c.beginPath(); c.ellipse(x, y, s * 0.38, s * 0.18, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, s * 0.11, 0, 7); c.fill(); c.beginPath(); c.moveTo(x, y + s * 0.18); c.lineTo(x - s * 0.1, y + s * 0.42); c.stroke(); },
    (x, y, s) => { c.beginPath(); c.ellipse(x, y, s * 0.3, s * 0.16, -0.5, 0, 7); c.fill(); c.beginPath(); c.arc(x + s * 0.24, y - s * 0.22, s * 0.11, 0, 7); c.fill(); c.beginPath(); c.moveTo(x, y + s * 0.12); c.lineTo(x, y + s * 0.4); c.stroke(); },
    (x, y, s) => { for (const k of [-0.24, 0, 0.24]) { c.beginPath(); c.moveTo(x + k * s, y + s * 0.38); c.lineTo(x + k * s, y - s * 0.2); c.stroke(); c.beginPath(); c.arc(x + k * s, y - s * 0.28, s * 0.08, 0, 7); c.fill(); } },
  ];
  const nx = 8, ny = 5;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[(i * 3 + j * 2) % 5]((i + 0.5) * w / nx, (j + 0.5) * h / ny, h / ny * 0.9);
}

/** 쌍둥이 오벨리스크: 금 꼭지의 돌기둥 둘과 그 사이의 금빛 막 */
function obelisks(w, h) {
  const L = [], x0 = w / 2 - 0.6;
  for (const s of [-1, 1]) {
    const x = s * x0, H = h * 1.12;
    L.push(['box', [1.36, 0.3, 1.36], [x, 0.15, 0], null, '#B08A54', 0], ['cyl', [0.44, 0.66, H, 4], [x, 0.3 + H / 2, 0], [0, Math.PI / 4, 0], '#C79A5C/#EBCF9A', 0], ['cone', [0.46, 0.66, 4], [x, 0.3 + H + 0.33, 0], [0, Math.PI / 4, 0], '!g', 0]);
    for (let i = 0; i < 6; i++) L.push([i % 2 ? 'box' : 'star', i % 2 ? [0.34, 0.1, 0.05] : [6, 0.15, 0.08, 0.05], [x, 0.75 + i * 0.5, 0.47 - i * 0.02], null, '#7A4E1E', 0]);
  }
  L.push(['quad', [x0 * 2 - 0.9, h * 0.94, 0, 0, 1, 1], [0, h * 0.5, 0], null, '#T', 1]);
  L.push(['box', [x0 * 2 - 0.9, 0.1, 0.1], [0, h * 0.98, 0], null, '!g', 1], ['box', [x0 * 2 - 0.9, 0.1, 0.1], [0, 0.08, 0], null, '!g', 1]);
  return { parts: L, stagger: 1, map: paintTexture('glyphs', 768, 420, glyphPaint), mapAlpha: 0.78 };
}

/** 열두 기사의 방패: 앞줄 일곱 · 뒷줄 다섯, 어깨를 겹친 은빛 방패와 금빛 문양 */
function paladins(w, h) {
  const L = [];
  const row = (n, y, z, t0, sc) => {
    const d = (w - 0.7) / (n - 1 + (n === 5 ? 1.2 : 0));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * d, t = t0 + 0.4 * Math.abs(i - (n - 1) / 2) / n, zz = z + (i % 2 ? 0.1 : 0);
      L.push(['shp', ['kite', 1.3 * sc, 1.3 * sc, 0.1], [x, y, zz], null, '#D9A441', t], ['shp', ['kite', 1.12 * sc, 1.12 * sc, 0.12], [x, y, zz + 0.05], null, '#8FA3BC/#F4F8FC', t]);
      if (i % 2) L.push(['box', [0.16, 1.1 * sc, 0.1], [x, y - 0.06, zz + 0.13], null, 'g', t], ['box', [0.8 * sc, 0.16, 0.1], [x, y + 0.18, zz + 0.13], null, 'g', t]);
      else L.push(['star', [4, 0.4 * sc, 0.13, 0.1], [x, y + 0.02, zz + 0.13], null, 'g', t], ['sph', [0.1], [x, y + 0.02, zz + 0.18], null, 'w', t]);
    }
  };
  row(5, h * 0.72, -0.3, 0.5, 1.12);
  row(7, h * 0.33, 0, 0, 1.12);
  return { parts: L, stagger: 0.8 };
}

/** 이름 없는 방벽: 원소 색으로 물든 돌담 */
function stoneWall(w, h) {
  const L = [], rows = 5, bh = h / rows;
  for (let r = 0; r < rows; r++) {
    const n = 6 + (r % 2), bw = w / 6;
    for (let i = 0; i < n; i++) L.push(['dod', [bh * 0.8], [-w / 2 + (i + (r % 2 ? 0 : 0.5)) * bw, bh * (r + 0.5), 0.1 * (hash(r * 11 + i) - 0.5)], [hash(i + r) * 3, hash(i * 3 + r) * 3, 0], hash(r * 5 + i, 3) > 0.5 ? 'a' : 'A/a', r / rows]);
  }
  return { parts: L, stagger: 0.8 };
}

/** 필살기 → 짓는 법 */
export const WALLS = Object.freeze({
  first_furrow: firstFurrow, fuji_screen: fujiScreen, hagikjin: craneWings, lily_rampart: lilyRampart,
  macedonian_phalanx: phalanx, twin_obelisks: obelisks, twelve_paladins: paladins,
});

export const WALL_MOTION = Object.freeze({ rise: 6 / 60, shatter: 0.62 });      // 솟는 데 6틱, 부서지는 데 0.62초

/** 방벽 하나 → Prop. id 를 모르면 돌담 */
export function buildWall(id, w, h, c1, c2) {
  const make = WALLS[id] || stoneWall;
  const key = `wall:${WALLS[id] ? id : 'stone:' + c1}:${w.toFixed(1)}x${h.toFixed(1)}`;
  const spec = make(w, h);
  // 벽이 선 줄을 땅에 긋는다: 끝에서 비스듬히 보면 벽이 기둥처럼 서므로, 바닥의 두 줄이 벽의 길이와 방향을 말해 준다
  for (const z of [-0.72, 0.72]) spec.parts.push(['box', [w, 0.03, 0.13], [0, 0.03, z], null, 'a', 0.5]);
  const baked = bakedOf(key, () => bake(spec.parts, c1, c2));
  return new Prop(baked, { map: spec.map, mapAlpha: spec.mapAlpha, from: spec.from || [0, -h - 0.4, 0], stagger: spec.stagger, top: h });
}
