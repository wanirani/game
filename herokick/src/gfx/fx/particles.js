// src/gfx/fx/particles.js — 이펙트의 풀 셋 (ARCHITECTURE 12.4 · 17.2 · 17.3절).
//# allFunctionsCalledOnLoad
//   ParticlePool — 점 입자 (THREE.Points 하나 = 그리기 하나). 불꽃 · 먼지 · 불티 · 빛 덩이
//   StreakPool   — 카메라를 보는 띠 (InstancedMesh 하나). 속도선 · 차기 줄기 · 공 꼬리
//   RingPool     — 퍼지는 고리 (InstancedMesh 하나). 먼지 고리 · 충격파 · 예고 원
// 모두 미리 잡은 배열을 고리처럼 돌려 쓴다 — 매 프레임 객체를 만들지 않는다(2.5절). 넘치면 가장 오래된 것부터 덮는다.
// 한 입자는 'real'(frame.dt — 히트스톱 동안에도 터짐) 또는 'world'(frame.worldDt — 슬로 · 정지를 따름) 시간으로 흐른다 (10.4절).
// 산 것만 차례대로 모아 그 몫만 올리고 그린다. 빈 풀은 보이지 않는 물체다 — three 가 들르지도 않는다 (17.7절). 셰이더와 버퍼는 막 뒤에서 만들어 둔다 (userData.prewarm · warmup.js 의 fill).
// 플립북 칸(flipbook.js 가 setFlip 으로 건다): 칸이 있는 풀은 점마다 그 아틀라스의 칸을 수명으로 골라 그린다. 그리기는 늘지 않는다.

import * as THREE from '../three.js';
import { adoptPool } from './flipbook.js';

export const SHAPE = Object.freeze({ dot: 0, star: 1, ring: 2, shard: 3 });

// 플립북 칸(aFlip.y ≥ 0): vFlip = (수명 0–1, 칸 번호 + 돌림). 칸 그림의 밝기(검은 바탕) 또는 알파가 모양이고 점 크기는 uFlipSize 배.
//   점이 커서 땅이 아래쪽을 반듯하게 자르므로 깊이만 지름 0.6 배 카메라 쪽으로 당긴다. 칸이 없으면(−1) 지금과 똑같다
// uNear(먼지 못만 1): 화면에서 크게 보이는 덩이(big)는 옅어지고, 렌즈 바로 앞이면 사라진다 (낮은 필살 카메라 앞에 멈춘 달 먼지가 화면 아래 셋째를 덮었다). 빛 · 불꽃은 그대로
const VERT = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
attribute float aShape;
attribute vec2 aFlip;
uniform float uScale;
uniform vec4 uFlipSize;
uniform float uNear;
uniform float uStarLane;
varying vec4 vColor;
varying float vShape;
varying vec2 vFlip;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float k = aFlip.y < -0.5 ? 1.0 : aFlip.y < 1.0 ? uFlipSize.x : aFlip.y < 2.0 ? uFlipSize.y : aFlip.y < 3.0 ? uFlipSize.z : uFlipSize.w;
  gl_PointSize = aAlpha > 0.002 ? min(aSize * k * uScale / max(0.2, -mv.z), 320.0) : 0.0;
  if (aFlip.y > -0.5) {
    // hit stars are hardly pulled forward: the striking arm and the body stand dark in front of them (dust and smoke keep the full pull)
    float pull = uStarLane > -0.5 && abs(aFlip.y - uStarLane - 0.5) < 0.5 ? 0.1 : 0.6;
    vec4 cz = projectionMatrix * vec4(mv.xy, mv.z + min(aSize * k * pull, -mv.z * 0.5), 1.0);
    gl_Position.z = cz.z / cz.w * gl_Position.w;
  }
  float big = aSize * k / max(0.2, -mv.z);
  float near = mix(1.0, mix(1.0, 0.4, smoothstep(0.15, 0.26, big)) * mix(1.0, smoothstep(1.0, 3.5, -mv.z), smoothstep(0.1, 0.2, big)), uNear);
  vColor = vec4(aColor, aAlpha * near);
  vShape = aShape;
  vFlip = aFlip;
}`;

const FRAG = `
varying vec4 vColor;
varying float vShape;
varying vec2 vFlip;
uniform sampler2D uFlip0;
uniform sampler2D uFlip1;
uniform sampler2D uFlip2;
uniform sampler2D uFlip3;
uniform vec4 uFlipGrid[4];
uniform vec4 uFlipTint;
uniform float uFlipShade;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float a;
  vec3 rgb = vColor.rgb;
  if (vFlip.y > -0.5) {
    float L = floor(vFlip.y);
    float an = fract(vFlip.y) * 6.9813, cs = cos(an), sn = sin(an);
    vec2 q = gl_PointCoord - 0.5;
    q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y) + 0.5;
    vec4 g = L < 0.5 ? uFlipGrid[0] : L < 1.5 ? uFlipGrid[1] : L < 2.5 ? uFlipGrid[2] : uFlipGrid[3];
    float tn = L < 0.5 ? uFlipTint.x : L < 1.5 ? uFlipTint.y : L < 2.5 ? uFlipTint.z : uFlipTint.w;
    float f = min(floor(vFlip.x * g.z), g.z - 1.0);
    vec2 uv = vec2((mod(f, g.x) + clamp(q.x, 0.0, 1.0)) / g.x, 1.0 - (floor(f / g.x) + clamp(q.y, 0.0, 1.0)) / g.y);
    vec4 t = L < 0.5 ? texture2D(uFlip0, uv) : L < 1.5 ? texture2D(uFlip1, uv) : L < 2.5 ? texture2D(uFlip2, uv) : texture2D(uFlip3, uv);
    float lum = max(t.r, max(t.g, t.b));
    a = (g.w > 1.5 ? t.a : lum) * step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
    rgb = (tn > 0.5 ? vColor.rgb : vec3(1.0)) * (t.rgb / max(lum, 0.004)) * mix(1.0, 0.6 + 0.5 * lum, uFlipShade);
  }
  else if (vShape < 0.5) a = pow(clamp(1.0 - r, 0.0, 1.0), 1.5);
  else if (vShape < 1.5) {
    float c = min(abs(p.x), abs(p.y));
    a = clamp(1.0 - c * 6.0 - r * 0.6, 0.0, 1.0) + pow(clamp(1.0 - r * 1.7, 0.0, 1.0), 2.0);
  }
  else if (vShape < 2.5) a = clamp(1.0 - abs(r - 0.75) * 6.0, 0.0, 1.0);
  else a = step(abs(p.x) * 0.55 + abs(p.y), 0.7) * (0.75 + 0.25 * p.y);
  a = min(a * vColor.a, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 붓: 한 번의 터뜨림에 같은 설정을 쓰는 입자들의 공통 값. emit 마다 객체를 만들지 않으려고 풀에 하나만 둔다 */
function makeBrush() {
  return {
    life: 0.5, lifeJitter: 0.3, s0: 0.3, s1: 0.05, r: 1, g: 1, b: 1, a: 1,
    drag: 1.5, grav: 0, shape: SHAPE.dot, world: false, floor: true, hold: false,   // hold = 끝의 3할에서만 옅어진다 (붓 불꽃)
    color(c, k = 1) { this.r = c.r * k; this.g = c.g * k; this.b = c.b * k; return this; },
  };
}

/** 칸 i 의 남은 수명을 sec 초로 줄인다. 지금 모양(수명의 몫)은 그대로 이어진다 → 나이에 곱한 배율 */
function shorten(age, life, i, sec) {
  const left = life[i] - age[i];
  if (left <= sec) return 1;
  const k = sec / left;
  age[i] *= k; life[i] *= k;
  return k;
}

/** 비면 숨는 풀: 셰이더는 warmup.js 가, 버퍼는 경기의 첫 그림(막 뒤)이 만든다 */
function sleeper(o) { o.visible = false; o.userData.prewarm = true; return o; }

const STAND = THREE.Object3D.prototype.updateMatrixWorld;
const PACK = 11;                        // 점 하나 = 자리 3 · 색 3 · 크기 · 알파 · 모양 · 플립북 2

export class ParticlePool {
  /** capacity: 잡아 두는 최대 수. additive: 더하기 섞기(빛) / 아니면 보통 섞기(먼지 · 파편) */
  constructor(capacity, { additive = true } = {}) {
    const n = capacity;
    this.cap = n;
    this.limit = n;
    this.head = 0;
    this.top = 0;                         // 쓴 칸의 끝 (그 뒤는 비었다)
    this.alive = 0;
    this.brush = makeBrush();
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.shape = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.age = new Float32Array(n);
    this.life = new Float32Array(n);      // 0 이면 죽은 칸
    this.s0 = new Float32Array(n);
    this.s1 = new Float32Array(n);
    this.a0 = new Float32Array(n);
    this.drag = new Float32Array(n);
    this.grav = new Float32Array(n);
    this.flags = new Uint8Array(n);       // 1 = 세계 시간, 2 = 바닥에서 멈춤, 4 = 끝에서만 옅어짐
    this.flip = new Float32Array(n * 2).fill(-1);   // 플립북: (수명 0–1, 칸 번호 + 돌림) · −1 = 칸 없음
    this.starFlip = false;                // 별 모양이 붓 그림(hit_spark)으로 그려지는가 (elements.js star)
    this.flipLaneOf = null;               // (붓) → 칸 번호 | −1. flipbook.js 가 건다
    this.flipbooks = null;                // 이 풀의 update · clear · dispose 를 같이 타는 플립북 그림판 (빛 풀)

    const geo = new THREE.BufferGeometry(), buf = this.buf = new THREE.InterleavedBuffer(new Float32Array(n * PACK), PACK).setUsage(THREE.DynamicDrawUsage);
    [['position', 3, 0], ['aColor', 3, 3], ['aSize', 1, 6], ['aAlpha', 1, 7], ['aShape', 1, 8], ['aFlip', 2, 9]].forEach(([k, m, at]) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, m, at)));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uScale: { value: 600 },
        uFlip0: { value: null }, uFlip1: { value: null }, uFlip2: { value: null }, uFlip3: { value: null },
        uFlipGrid: { value: [new THREE.Vector4(1, 1, 1, 1), new THREE.Vector4(1, 1, 1, 1), new THREE.Vector4(1, 1, 1, 1), new THREE.Vector4(1, 1, 1, 1)] },
        uFlipTint: { value: new THREE.Vector4() },
        uFlipSize: { value: new THREE.Vector4(1, 1, 1, 1) },
        uFlipShade: { value: additive ? 0 : 1 },
        uNear: { value: additive ? 0 : 1 },
        uStarLane: { value: -1 },              // 타격 불꽃의 칸 (flipbook.js 가 건다)
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: !additive,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 12 : 10;
    geo.setDrawRange(0, 0);
    this.fresh = false;                   // 이번 그림에서 흘렸고 아직 옮겨 적지 않았다
    this.points.updateMatrixWorld = (force) => { STAND.call(this.points, force); if (this.fresh) this._pack(); };      // 그리기 직전: 흘린 뒤 같은 그림에서 난 점(공의 기운 …)까지 담는다
    sleeper(this.points);
    adoptPool(this);
  }

  /** 플립북 칸 lane(0–3)에 아틀라스를 건다 (flipbook.js). mode 1 = 검은 바탕(밝기가 알파) · 2 = 알파, tint = 입자 색을 곱함, size = 점 크기 배율 */
  setFlip(lane, tex, cols, rows, frames, mode, tint, size = 1) {
    const u = this.material.uniforms;
    u['uFlip' + lane].value = tex;
    u.uFlipGrid.value[lane].set(cols, rows, frames, mode);
    u.uFlipTint.value.setComponent(lane, tint ? 1 : 0);
    u.uFlipSize.value.setComponent(lane, size);
  }

  /** laneOf(붓) → 그 붓으로 낼 점의 칸 번호(소수부 = 돌림) | −1. null 이면 모두 지금의 모양 */
  setFlipLanes(laneOf) { this.flipLaneOf = laneOf || null; }

  /** 품질의 입자 상한 (17.1절). 줄이면 넘친 칸을 지운다 */
  setLimit(n) {
    const lim = clamp(Math.floor(n), 16, this.cap);
    for (let i = lim; i < this.limit; i++) this._kill(i);
    this.limit = lim;
    if (this.head >= lim) this.head = 0;
  }

  /** 점 하나. 나머지 값은 this.brush 에서 */
  emit(x, y, z, vx, vy, vz) {
    const i = this.head;
    this.head = i + 1 >= this.limit ? 0 : i + 1;
    if (i >= this.top) this.top = i + 1;
    if (this.life[i] <= 0) this.alive++;
    const b = this.brush;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = b.r; this.col[i3 + 1] = b.g; this.col[i3 + 2] = b.b;
    this.life[i] = Math.max(0.02, b.life * (1 + (Math.random() * 2 - 1) * b.lifeJitter));
    this.age[i] = 0;
    this.s0[i] = b.s0;
    this.s1[i] = b.s1;
    this.a0[i] = b.a;
    this.size[i] = b.s0;
    this.alpha[i] = b.a;
    this.shape[i] = b.shape;
    this.drag[i] = b.drag;
    this.grav[i] = b.grav;
    this.flags[i] = (b.world ? 1 : 0) | (b.floor ? 2 : 0) | (b.hold ? 4 : 0);
    this.flip[i * 2] = 0;
    this.flip[i * 2 + 1] = this.flipLaneOf ? this.flipLaneOf(b) : -1;
  }

  /** 방금 낸 점의 플립북 돌림(0…1)을 읽거나 정한다 — 겹친 두 점을 같은 각으로 */
  turn(v) {
    const i = ((this.head || this.limit) - 1) * 2 + 1, l = Math.floor(this.flip[i]);
    if (l < 0) return 0;
    if (v !== undefined) this.flip[i] = l + v;
    return this.flip[i] - l;
  }

  _kill(i) {
    if (this.life[i] > 0) this.alive--;
    this.life[i] = 0;
    this.alpha[i] = 0;
    this.size[i] = 0;
  }

  /** rdt: 연출 시간, wdt: 세계 시간 (초) */
  update(rdt, wdt) {
    if (this.flipbooks) this.flipbooks.update(rdt, wdt);
    if (this.alive === 0) { this._rest(); return; }
    const { pos, vel, age, life, s0, s1, a0, size, alpha, drag, grav, flags } = this;
    const fu = this.flipLaneOf ? this.flip : null, top = Math.min(this.top, this.limit);
    for (let i = 0; i < top; i++) {
      const L = life[i];
      if (L <= 0) continue;
      const f = flags[i];
      const dt = f & 1 ? wdt : rdt;
      if (dt <= 0) continue;
      const t = age[i] + dt;
      if (t >= L) { this._kill(i); continue; }
      age[i] = t;
      const i3 = i * 3;
      const k = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= k; vel[i3 + 1] = vel[i3 + 1] * k + grav[i] * dt; vel[i3 + 2] *= k;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      if (f & 2 && pos[i3 + 1] < 0.03) { pos[i3 + 1] = 0.03; vel[i3 + 1] = 0; vel[i3] *= 0.7; vel[i3 + 2] *= 0.7; }
      const u = t / L;
      size[i] = s0[i] + (s1[i] - s0[i]) * u;
      alpha[i] = a0[i] * (f & 4 ? Math.min(1, (1 - u) / 0.3) : u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.4));
      if (fu) fu[i * 2] = u;
    }
    if (this.alive === 0) this._rest(); else this.points.visible = this.fresh = true;
  }

  _rest() { this.points.visible = this.fresh = false; this.top = 0; }      // head 는 그대로: 겹치는 차례(칸의 차례)가 달라지지 않는다

  /** 세계 시간으로 흐르던 점을 제 시간으로 돌려 sec 초 안에 걷는다 (골의 느린 화면에서 앞의 불꽃이 늘어지지 않게) */
  hurry(sec) {
    if (this.alive === 0) return;
    for (let i = 0; i < this.limit; i++) if (this.life[i] > 0 && this.flags[i] & 1) { this.flags[i] &= ~1; shorten(this.age, this.life, i, sec); }
  }

  /** 산 점만 칸의 차례대로 (겹치는 차례가 그대로다) */
  _pack() {
    const { pos, col, size, alpha, shape, flip, life } = this, a = this.buf.array, top = Math.min(this.top, this.limit);
    this.fresh = false;
    let o = 0;
    for (let i = 0; i < top; i++) {
      if (life[i] <= 0) continue;
      const i3 = i * 3;
      a[o] = pos[i3]; a[o + 1] = pos[i3 + 1]; a[o + 2] = pos[i3 + 2]; a[o + 3] = col[i3]; a[o + 4] = col[i3 + 1]; a[o + 5] = col[i3 + 2];
      a[o + 6] = size[i]; a[o + 7] = alpha[i]; a[o + 8] = shape[i]; a[o + 9] = flip[i * 2]; a[o + 10] = flip[i * 2 + 1];
      o += PACK;
    }
    this.points.geometry.setDrawRange(0, o / PACK);
    if (o > 0) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, o); this.buf.needsUpdate = true; }
  }

  clear() {
    for (let i = 0; i < this.cap; i++) this._kill(i);
    this.alive = 0; this._rest();
    if (this.flipbooks) this.flipbooks.clear();
  }

  /** uScale = 그리기 버퍼 높이(px) × P[1][1] / 2 — 크기(m)를 화면 픽셀로 */
  setScale(bufferHeight, camera) {
    const p11 = camera ? camera.projectionMatrix.elements[5] : 2.9;
    this.material.uniforms.uScale.value = bufferHeight * p11 * 0.5;
  }

  dispose() {
    if (this.flipbooks) this.flipbooks.dispose();
    this.points.geometry.dispose(); this.material.dispose();
  }
}

// ── 카메라를 보는 띠 ─────────────────────────────────────────────────────────

const _m = new THREE.Matrix4();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _zv = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _view = new THREE.Vector3();
const _c = new THREE.Color();

/** 꼬리(0) → 머리(1)로 밝아지는 1 × 1 판. x ∈ [0, 1], y ∈ [−½, ½] */
function streakGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1);
  g.translate(0.5, 0, 0);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = g.attributes.position.getX(i) > 0.5 ? 1 : 0.0;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** 앞쪽 n 개만 올리고 그린다. 없으면 숨는다 */
function showUsed(mesh, n) {
  mesh.count = n;
  mesh.visible = n > 0;
  if (n === 0) return;
  const M = mesh.instanceMatrix, C = mesh.instanceColor;
  M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); M.needsUpdate = true;
  C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); C.needsUpdate = true;
}

function additiveBasic() {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    forceSinglePass: true, // 더하기 섞기라 순서가 상관없다
  });
}

/** 띠 하나의 행렬: 꼬리 a → 머리 b, 폭 w, 카메라 cam 을 본다 */
function segmentMatrix(ax, ay, az, bx, by, bz, w, cam, out) {
  _x.set(bx - ax, by - ay, bz - az);
  const len = _x.length();
  if (len < 1e-5) return false;
  _mid.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  _view.copy(cam).sub(_mid);
  _y.crossVectors(_x, _view);
  if (_y.lengthSq() < 1e-8) _y.set(0, 1, 0).cross(_x);
  if (_y.lengthSq() < 1e-8) _y.set(1, 0, 0);
  _y.normalize().multiplyScalar(w);
  _zv.crossVectors(_x, _y).normalize();
  out.set(
    _x.x, _y.x, _zv.x, ax,
    _x.y, _y.y, _zv.y, ay,
    _x.z, _y.z, _zv.z, az,
    0, 0, 0, 1,
  );
  return true;
}

export class StreakPool {
  constructor(capacity) {
    this.cap = capacity;
    this.limit = capacity;
    this.head = 0;
    this.alive = 0;
    const n = capacity;
    this.p = new Float32Array(n * 3);     // 출발점
    this.d = new Float32Array(n * 3);     // 단위 방향
    this.len = new Float32Array(n);
    this.w = new Float32Array(n);
    this.speed = new Float32Array(n);
    this.age = new Float32Array(n);
    this.life = new Float32Array(n);
    this.rgb = new Float32Array(n * 3);
    this.world = new Uint8Array(n);
    this.mesh = new THREE.InstancedMesh(streakGeometry(), additiveBasic(), n);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.count = 0;
    sleeper(this.mesh);
    this.used = 0;                        // 이번 프레임에 채운 칸 수 (움직이는 띠 + 바로 그리는 마디)
  }

  setLimit(n) { this.limit = clamp(Math.floor(n), 4, this.cap); if (this.head >= this.limit) this.head = 0; }

  /** 움직이는 띠: (x,y,z) 에서 d 쪽으로 speed m/s 로 나아가는 길이 len · 폭 w 의 띠 */
  emit(x, y, z, dx, dy, dz, len, w, speed, life, color, k = 1, world = false) {
    const i = this.head;
    this.head = i + 1 >= this.limit ? 0 : i + 1;
    if (this.life[i] <= 0) this.alive++;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const i3 = i * 3;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.d[i3] = dx / dl; this.d[i3 + 1] = dy / dl; this.d[i3 + 2] = dz / dl;
    this.len[i] = len; this.w[i] = w; this.speed[i] = speed;
    this.age[i] = 0; this.life[i] = life;
    this.rgb[i3] = color.r * k; this.rgb[i3 + 1] = color.g * k; this.rgb[i3 + 2] = color.b * k;
    this.world[i] = world ? 1 : 0;
  }

  /** 움직이는 띠를 흘리고 이번 프레임의 칸을 처음부터 채운다. 그 뒤 segment() 로 덧붙일 수 있다 */
  update(rdt, wdt, cam) {
    this.used = 0;
    if (this.alive === 0) return;
    for (let i = 0; i < this.limit; i++) {
      if (this.life[i] <= 0) continue;
      const t = this.age[i] + (this.world[i] ? wdt : rdt);
      if (t >= this.life[i]) { this.life[i] = 0; this.alive--; continue; }
      this.age[i] = t;
      const u = t / this.life[i];
      const i3 = i * 3;
      const travel = this.speed[i] * t;
      const L = this.len[i] * (u < 0.25 ? 0.4 + u * 2.4 : 1);
      const hx = this.p[i3] + this.d[i3] * travel, hy = this.p[i3 + 1] + this.d[i3 + 1] * travel, hz = this.p[i3 + 2] + this.d[i3 + 2] * travel;
      const fade = 1 - u * u;
      this.segment(hx - this.d[i3] * L, hy - this.d[i3 + 1] * L, hz - this.d[i3 + 2] * L, hx, hy, hz,
        this.w[i] * (1 - u * 0.5), this.rgb[i3] * fade, this.rgb[i3 + 1] * fade, this.rgb[i3 + 2] * fade, cam);
    }
  }

  /** ParticlePool.hurry 와 같다. 간 거리(빠르기 × 나이)는 그대로 이어지게 빠르기를 함께 올린다 */
  hurry(sec) {
    for (let i = 0; i < this.limit; i++) if (this.life[i] > 0 && this.world[i]) { this.world[i] = 0; this.speed[i] /= shorten(this.age, this.life, i, sec); }
  }

  /** 이번 프레임에 마디 하나를 바로 그린다 (공 꼬리처럼 상태에서 오는 것) */
  segment(ax, ay, az, bx, by, bz, w, r, g, b, cam) {
    if (this.used >= this.cap) return;
    if (!segmentMatrix(ax, ay, az, bx, by, bz, w, cam, _m)) return;
    this.mesh.setMatrixAt(this.used, _m);
    this.mesh.setColorAt(this.used, _c.setRGB(r, g, b));
    this.used++;
  }

  commit() { showUsed(this.mesh, this.used); }

  clear() { this.life.fill(0); this.alive = 0; this.used = 0; this.commit(); }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

// ── 퍼지는 고리 ──────────────────────────────────────────────────────────────

const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _n = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();

const RING_BAND = [0.8, 0.88, 0.94, 0.975, 1], RING_TONE = [0, 0.22, 0.6, 1, 0];      // 테의 안쪽 → 바깥쪽: 반지름 · 밝기

export class RingPool {
  constructor(capacity) {
    this.cap = capacity;
    this.head = 0;
    this.alive = 0;
    const n = capacity;
    this.p = new Float32Array(n * 3);
    this.nrm = new Float32Array(n * 3);
    this.r0 = new Float32Array(n);
    this.r1 = new Float32Array(n);
    this.age = new Float32Array(n);
    this.life = new Float32Array(n);
    this.rgb = new Float32Array(n * 3);
    this.world = new Uint8Array(n);
    this.hushK = 1; this.hushLeft = 0;
    // 충격파: 바깥에 밝은 앞섶, 안쪽으로 길게 사라지는 꼬리 (평평한 한 색의 테는 종이 고리로 보인다). 밝기는 점의 색에 실어 띠와 같은 셰이더 프로그램을 쓴다
    const g = new THREE.RingGeometry(RING_BAND[0], 1, 64, RING_BAND.length - 1);
    const at = g.attributes.position, tone = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const j = Math.floor(i / 65), k = RING_BAND[j] / Math.hypot(at.getX(i), at.getY(i));
      at.setXY(i, at.getX(i) * k, at.getY(i) * k);
      tone.fill(RING_TONE[j], i * 3, i * 3 + 3);
    }
    g.rotateX(-Math.PI / 2);              // 땅에 눕힌다: 법선 = +Y
    g.setAttribute('color', new THREE.BufferAttribute(tone, 3));
    this.mesh = new THREE.InstancedMesh(g, additiveBasic(), n);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    this.mesh.count = 0;
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    sleeper(this.mesh);
    this.used = 0;
  }

  /** 결과의 순간: 살아 있는 고리를 × k 로 옅게 하고, sec 초(실제 시간) 동안 새로 나는 고리도 그만큼 옅다 — 겹친 고리가 두 몸과 공을 덮지 않게 */
  hush(k, sec) {
    for (let i = 0; i < this.cap * 3; i++) this.rgb[i] *= k;
    this.hushK = k; this.hushLeft = sec;
  }

  /** (x,y,z) 에서 반경 r0 → r1 로 퍼지는 고리. 법선 (nx,ny,nz) — 기본은 땅에 누움 */
  emit(x, y, z, r0, r1, life, color, k = 1, nx = 0, ny = 1, nz = 0, world = false) {
    if (this.hushLeft > 0) k *= this.hushK;
    const i = this.head;
    this.head = (i + 1) % this.cap;
    if (this.life[i] <= 0) this.alive++;
    const i3 = i * 3;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.nrm[i3] = nx; this.nrm[i3 + 1] = ny; this.nrm[i3 + 2] = nz;
    this.r0[i] = r0; this.r1[i] = r1; this.age[i] = 0; this.life[i] = life;
    this.rgb[i3] = color.r * k; this.rgb[i3 + 1] = color.g * k; this.rgb[i3 + 2] = color.b * k;
    this.world[i] = world ? 1 : 0;
  }

  update(rdt, wdt) {
    this.used = 0;
    if (this.hushLeft > 0) this.hushLeft -= rdt;
    if (this.alive === 0) return;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      const t = this.age[i] + (this.world[i] ? wdt : rdt);
      if (t >= this.life[i]) { this.life[i] = 0; this.alive--; continue; }
      this.age[i] = t;
      const u = t / this.life[i];
      const e = 1 - (1 - u) * (1 - u) * (1 - u);
      const i3 = i * 3;
      const fade = 1.25 * Math.pow(1 - u, 1.7);       // 커질수록 옅게
      this.ring(this.p[i3], this.p[i3 + 1], this.p[i3 + 2], this.r0[i] + (this.r1[i] - this.r0[i]) * e,
        this.rgb[i3] * fade, this.rgb[i3 + 1] * fade, this.rgb[i3 + 2] * fade, this.nrm[i3], this.nrm[i3 + 1], this.nrm[i3 + 2]);
    }
  }

  /** ParticlePool.hurry 와 같다 */
  hurry(sec) {
    for (let i = 0; i < this.cap; i++) if (this.life[i] > 0 && this.world[i]) { this.world[i] = 0; shorten(this.age, this.life, i, sec); }
  }

  /** 이번 프레임에 고리 하나를 바로 그린다 (해저드 예고 원처럼 상태에서 오는 것) */
  ring(x, y, z, r, cr, cg, cb, nx = 0, ny = 1, nz = 0) {
    if (this.used >= this.cap || r <= 0.001) return;
    _n.set(nx, ny, nz);
    if (_n.lengthSq() < 1e-6) _n.set(0, 1, 0);
    _q.setFromUnitVectors(_up, _n.normalize());
    _m.compose(_pos.set(x, y, z), _q, _scl.set(r, r, r));
    this.mesh.setMatrixAt(this.used, _m);
    this.mesh.setColorAt(this.used, _c.setRGB(cr, cg, cb));
    this.used++;
  }

  commit() { showUsed(this.mesh, this.used); }

  clear() { this.life.fill(0); this.alive = 0; this.used = 0; this.commit(); }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
