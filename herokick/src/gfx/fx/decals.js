// src/gfx/fx/decals.js — 바닥 자국 (ARCHITECTURE 12.4 · 20.9절의 crack, BALANCE.fx.decalSeconds). 담당 gfx-fx.
// 자국 두 가지를 InstancedMesh 둘로 그린다: 'crack' 갈라진 금(길쭉한 판) · 'scorch' 그을음(둥근 판).
// 그림은 코드로 만든 DataTexture (그림 파일 없음 — 고품질 다듬기에서 바꿀 자리). 남은 시간의 마지막 25% 에 폭이 줄며 사라진다.
// 시간은 세계 시간(worldDt)으로 흐른다 — 슬로모션에서 자국도 느리다.

import * as THREE from '../three.js';
import { FXB, col } from './elements.js';

const CAP = 48;
const Y = 0.025;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** 하나씩 정해진(무작위 없는) 0…1 잡음 */
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/** 갈라진 금: 가운데를 꺾여 지나가는 선 + 곁가지 (가로 32 × 세로 256) */
function crackTexture() {
  const W = 32, H = 256, data = new Uint8Array(W * H * 4);
  const path = new Float32Array(H);
  let x = W / 2;
  for (let y = 0; y < H; y++) { if (y % 16 === 0) x = W / 2 + (hash(y) - 0.5) * 12; path[y] = x; }
  for (let y = 0; y < H; y++) {
    const cx = path[y] + (path[Math.min(H - 1, y + 1)] - path[y]) * 0.5;
    const taper = Math.min(1, y / 24, (H - 1 - y) / 24);
    for (let i = 0; i < W; i++) {
      const d = Math.abs(i - cx);
      const core = Math.max(0, 1 - d / (1.6 + 1.2 * taper));
      const glow = Math.max(0, 1 - d / 6) * 0.35;
      const a = Math.min(1, core + glow) * taper;
      const o = (y * W + i) * 4;
      data[o] = 255; data[o + 1] = 255; data[o + 2] = 255; data[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** 그을음: 가장자리가 들쭉날쭉한 둥근 얼룩 (64 × 64) */
function scorchTexture() {
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2);
      const a0 = Math.atan2(dy, dx);
      const edge = 0.78 + 0.18 * Math.sin(a0 * 5 + 1.3) * Math.cos(a0 * 3);
      const r = Math.hypot(dx, dy) / edge;
      const a = r < 1 ? Math.pow(1 - r, 0.6) * 0.85 : 0;
      const o = (y * N + x) * 4;
      data[o] = 255; data[o + 1] = 255; data[o + 2] = 255; data[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  return tex;
}

class DecalSet {
  constructor(tex, name) {
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      toneMapped: false, vertexColors: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, CAP);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CAP; i++) { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, col('#000000')); }
    this.items = [];
    for (let i = 0; i < CAP; i++) this.items.push({ on: false, x: 0, z: 0, yaw: 0, w: 1, l: 1, t: 0, life: 1 });
    this.next = 0;
    this.alive = 0;
    this.dirty = true;
  }

  add(x, z, yaw, w, l, color, life) {
    const it = this.items[this.next];
    const i = this.next;
    this.next = (this.next + 1) % CAP;
    it.on = true; it.x = x; it.z = z; it.yaw = yaw; it.w = w; it.l = l; it.t = 0; it.life = Math.max(0.2, life);
    this.mesh.setColorAt(i, col(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.dirty = true;
  }

  update(wdt) {
    let alive = 0;
    for (let i = 0; i < CAP; i++) {
      const it = this.items[i];
      if (!it.on) continue;
      it.t += wdt;
      if (it.t >= it.life) { it.on = false; this.mesh.setMatrixAt(i, ZERO); this.dirty = true; continue; }
      alive++;
      if (wdt <= 0 && !this.dirty) continue;
      const fade = Math.min(1, (it.life - it.t) / (it.life * 0.25));
      _p.set(it.x, Y, it.z);
      _q.setFromEuler(_e.set(-Math.PI / 2, it.yaw, 0, 'YXZ'));   // 판의 길이 축(로컬 Y)이 yaw 쪽 바닥으로
      _s.set(it.w * fade, it.l, 1);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
      this.dirty = true;
    }
    this.alive = alive;
    if (this.dirty) { this.mesh.instanceMatrix.needsUpdate = true; this.dirty = false; }
  }

  clear() {
    for (let i = 0; i < CAP; i++) { this.items[i].on = false; this.mesh.setMatrixAt(i, ZERO); }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alive = 0;
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); if (this.mat.map) this.mat.map.dispose(); }
}

export class Decals {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'fx-decals';
    this.crack = new DecalSet(crackTexture(), 'decal-crack');
    this.scorch = new DecalSet(scorchTexture(), 'decal-scorch');
    this.group.add(this.scorch.mesh, this.crack.mesh);
  }

  /** 갈라진 금 하나: (x,z) 에서 방향 a(라디안, +X 기준 XZ 평면) 로 길이 len */
  addCrack(x, z, a, len, color, seconds = FXB.decalSeconds) {
    const cx = x + Math.cos(a) * len * 0.5, cz = z + Math.sin(a) * len * 0.5;
    this.crack.add(cx, cz, Math.atan2(-Math.cos(a), -Math.sin(a)), 0.35, len, color, seconds);
  }

  /** 그을음 하나 (지름 d) */
  addScorch(x, z, d, color, seconds = FXB.decalSeconds) { this.scorch.add(x, z, Math.random() * Math.PI * 2, d, d, color, seconds); }

  update(wdt) { this.crack.update(wdt); this.scorch.update(wdt); }
  get count() { return this.crack.alive + this.scorch.alive; }
  clear() { this.crack.clear(); this.scorch.clear(); }
  dispose() { this.crack.dispose(); this.scorch.dispose(); }
}
