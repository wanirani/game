// src/gfx/chars/ballskin.js — 공 도감의 공 모습과 회전 꼬리. 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// ball.js 가 경기를 받을 때(load) import() 로 받는다 — 타이틀까지의 받기에 넣지 않는다.
//
// createDesignBall(id, r): assets/balls/<id>.webp (색) · <id>_h.webp (높이 → bumpMap) 를 등장방형으로 입힌 구. 파일이 없거나
//   기본 공('classic')이면 null — 부른 쪽은 지금의 모습(props/ball_classic.glb · 오각 무늬)을 그대로 쓴다.
//   경기 거리에서도 읽히게: 어두운 쪽으로 기운 밉맵(darkMips), 맑은 칠 없는 MeshStandardMaterial, 짙은 테두리(뒤집은 껍데기).
//
// SpinTrail — 휘는 공 · 무회전 공을 보여 주는 꼬리 (시뮬레이션 상태만으로 그린다, 세계 시간으로 흐른다):
//   감아차기 (휘는 회전): 떠 있는 공의 옆회전(ω 의 '진행 방향에 수직인 세로 축' 성분 — 톱 · 백스핀과 구르는 회전은 뺀다)이
//     CURL.from(9 rad/s — sim 의 curve 사건은 10) 을 넘으면 지나온 길을 따라
//     옅은 중심 띠 + 그 둘레를 도는 실 두 가닥(나선)을 그린다. 실이 감기는 빠르기 = 실제 회전 속도, 감기는 쪽 = 옆회전의 부호라 회전 방향과 세기가 읽히고,
//     중심 띠의 굽음이 그대로 휘는 궤적이다. 지금 시뮬레이션에서는 감아차기(aftertouch → b.wy)와 크로스(cross.curl 16)가 이것을 켠다.
//   무회전 (흔들리는 공): 시뮬레이션이 무회전 슛을 알려 주면 실 없이 가늘게 떨리는 중심 띠 + 공이 천천히 비틀거리며 돈다.
//     읽는 칸 (sim 담당이 넣을 것): b.shot.knuckle === true 또는 b.shot.kind === 'knuckle', 그리고 (있으면) b.shot.wobble 0…1
//     또는 b.knuckle 0…1 (흔들림 세기 — 도감의 phys.knuckle 을 곱한 값을 주면 공마다 다르게 보인다). 지금은 어느 칸도 없어 꺼져 있다.
//   켜고 끄기: settings.ballTrail = 'auto'(기본) | 'off'. 개발용 주소 ?_balltrail=always (빠른 자유 공이면 늘) | knuckle (빠른 자유 공을
//     무회전으로 보기) | off. '_' 로 시작하는 주소 이름은 params.js 가 건너뛴다.
//   필살 슛(b.mode === 'special')과 숨은 공에는 그리지 않는다 — 원소 꼬리는 gfx-fx 의 ballfx.js 가 그린다.

import * as THREE from '../three.js';
import { flatMat, paint, alike } from '../flat.js';
import { loadTexture, disposeObject } from '../gltf.js';
import { OUTLINE_COLOR } from './outline.js';
import { getBall, BALL_DEFAULT } from '../../data/balls.js';
import { hyp3 } from '../../core/math.js';

export { getBall, BALL_DEFAULT };

const SEG = Object.freeze({ w: 48, h: 32 });
const BUMP = 0.9;                      // bumpScale — 이음매 홈이 가까운 카메라에서 보일 만큼
const MATTE = 0.5;                     // 거칠기 하한 — 반사가 짙은 조각을 띄우지 않게
const DARK = 0.45;                     // 밉맵을 줄일 때 가장 어두운 값의 몫
const RIM = 0.07;                      // 테두리 두께 (반지름 비)
const RIM_LIGHT = 0xe9e4d8;            // 어두운 바닥의 테두리
const LIFE = 0.5;                     // 꼬리 길이 (세계 초)
const N = 40;                          // 꼬리 표본 수
const CURL = Object.freeze({ from: 9, full: 32, minSpeed: 8, color: [0.72, 0.93, 1.0], thread: [1.35, 1.45, 1.5] });   // 실은 1 을 넘겨 블룸에 살짝 빛난다
const KNUCKLE = Object.freeze({ minSpeed: 8, amp: 0.06, hz: 5.5, tumble: 2.4, color: [1.25, 1.18, 1.0] });
const W_CORE = 0.075, W_THREAD = 0.024, R_HELIX = 0.085;

/** 경기장 바닥이 어두우면(현무암 화산 등) 밝은 테두리, 아니면 짙은 테두리. pitch = data 의 경기장 (없으면 짙은 테) */
export function rimColorFor(pitch) {
  const c = pitch && pitch.look && pitch.look.ground && pitch.look.ground.colors && pitch.look.ground.colors[0];
  if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) return OUTLINE_COLOR;
  const v = parseInt(c.slice(1), 16), lum = (0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255)) / 255;
  return lum < 0.3 ? RIM_LIGHT : OUTLINE_COLOR;
}

/** → THREE.Mesh | null. 도감의 공을 r 반지름 구로. 그림이 없으면 null. rim = 테두리 색 (rimColorFor) */
export async function createDesignBall(id, r, rim = OUTLINE_COLOR) {
  const ball = getBall(id);
  if (!ball.asset || ball.id === BALL_DEFAULT) return null;
  const [map, bump] = await Promise.all([
    loadTexture(ball.asset.albedo, { srgb: true, repeat: true, flipY: true, aniso: 8 }),
    loadTexture(ball.asset.bump, { srgb: false, repeat: true, flipY: true, aniso: 4 }),
  ]);
  if (!map) {                                                     // 색 그림이 없으면 받은 높이 그림의 참조도 돌려준다
    if (bump) disposeObject(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: bump })));
    return null;
  }
  for (const t of [map, bump]) if (t) { t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; }   // 극에서 위아래를 섞지 않는다
  darkMips(map);
  const look = ball.look;
  // 경기 거리(공 12–20 px)에서 검정이 회색으로 뜨지 않게: 맑은 칠(clearcoat) 없이, 거칠기는 MATTE 아래로 내리지 않는다 (classic 과 같은 재질 종류)
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump || null, bumpScale: BUMP, roughness: Math.max(MATTE, look.roughness), metalness: 0 });
  mat.name = 'ball_' + ball.id;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, SEG.w, SEG.h), mat);
  mesh.name = 'ball_' + ball.id;
  mesh.userData.ballId = ball.id;
  // 테두리: 뒤집은 껍데기 (밝은 바닥은 배우 외곽선과 같은 짙은 색, 어두운 바닥은 밝은 색) — 공이 같은 색 바닥에 묻히지 않는다
  const edge = new THREE.Mesh(new THREE.SphereGeometry(r * (1 + RIM), 24, 16), new THREE.MeshBasicMaterial({ color: rim, side: THREE.BackSide }));
  edge.name = 'ball_rim';
  edge.castShadow = false;
  mesh.add(edge);
  return mesh;
}

/**
 * 어두운 쪽으로 기운 밉맵: 2×2 를 줄일 때 평균과 가장 어두운 값을 DARK 만큼 섞는다 — 작게 보일 때 이음매 · 짙은 조각이
 * 회색으로 녹지 않는다 (classic 은 조각마다 재질이 달라 늘 또렷했다). load 때 한 번 (1024×512 → 1×1, 몇 ms)
 */
function darkMips(tex) {
  const img = tex.image;
  if (!img || typeof document === 'undefined' || tex.userData.darkMips) return;
  try {
    let w = img.width, h = img.height;
    if (!(w > 1 && h > 1)) return;
    const c0 = document.createElement('canvas'); c0.width = w; c0.height = h;
    const g0 = c0.getContext('2d', { willReadFrequently: true });
    g0.drawImage(img, 0, 0);
    let src = g0.getImageData(0, 0, w, h);
    const levels = [img];
    while (w > 1 || h > 1) {
      const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), out = new ImageData(nw, nh), S = src.data, D = out.data;
      for (let y = 0; y < nh; y++) {
        const y0 = Math.min(h - 1, y * 2), y1 = Math.min(h - 1, y * 2 + 1);
        for (let x = 0; x < nw; x++) {
          const x0 = Math.min(w - 1, x * 2), x1 = Math.min(w - 1, x * 2 + 1);
          const a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4, o = (y * nw + x) * 4;
          for (let k = 0; k < 3; k++) {
            const va = S[a + k], vb = S[b + k], vc = S[c + k], vd = S[d + k];
            D[o + k] = (va + vb + vc + vd) * 0.25 * (1 - DARK) + Math.min(va, vb, vc, vd) * DARK;
          }
          D[o + 3] = 255;
        }
      }
      levels.push(out);
      src = out; w = nw; h = nh;
    }
    tex.mipmaps = levels;
    tex.generateMipmaps = false;
    tex.userData.darkMips = true;
    tex.needsUpdate = true;
  } catch { /* 밉맵은 GPU 가 만든다 */ }
}

function devTrailMode() {
  try { return typeof location !== 'undefined' ? new URLSearchParams(location.search).get('_balltrail') : null; } catch { return null; }
}

/** 무회전 신호 (sim 이 주면). → 0…1 */
export function knuckleOf(b) {
  const s = b && b.shot;
  if (Number.isFinite(b && b.knuckle) && b.knuckle > 0) return Math.min(1, b.knuckle);
  if (!s || !(s.knuckle === true || s.kind === 'knuckle')) return 0;
  return Number.isFinite(s.wobble) ? Math.max(0, Math.min(1, s.wobble)) : 1;
}

/** 옆으로 휘게 하는 회전 (rad/s, 부호 = 도는 방향: + 는 위에서 볼 때 반시계): ω 의 "진행 방향에 수직인 세로 축" 성분. 톱 · 백스핀(뜨고 떨어짐)과 구르는 회전은 뺀다 */
export function curlSpin(b) {
  const sp = hyp3(b.vx || 0, b.vy || 0, b.vz || 0);
  if (sp < 1e-3) return 0;
  const ux = (b.vx || 0) / sp, uy = (b.vy || 0) / sp, uz = (b.vz || 0) / sp;
  const k = 1 - uy * uy;
  if (k < 1e-3) return 0;
  const inv = 1 / Math.sqrt(k);
  return ((b.wx || 0) * -uy * ux + (b.wy || 0) * k + (b.wz || 0) * -uy * uz) * inv;
}

export class SpinTrail {
  constructor(ctx) {
    this.ctx = ctx;
    this.samples = [];
    for (let i = 0; i < N; i++) this.samples.push({ x: 0, y: 0, z: 0, t: -1, s: 0, k: 0, ph: 0 });
    this.head = 0;
    this.count = 0;
    this.wtime = 0;
    this.lastT = 0;
    this.phase = 0;
    this.strength = 0;
    this.knuckle = 0;
    this.mode = devTrailMode();
    const verts = N * 2 * 3;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(verts * 3);
    this.col = new Float32Array(verts * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('hkCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let s = 0; s < 3; s++) {
      const o = s * N * 2;
      for (let i = 0; i < N - 1; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a, a + 1, a + 3, a + 2, a + 2, a + 3, a + 1); }      // 앞뒤 두 벌: 어느 쪽에서 보아도 한 벌만 그려진다 (재질은 앞면만이라야 표시들과 셰이더를 나눠 쓴다)
    }
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mesh = new THREE.Mesh(alike(geo), flatMat());
    this.mesh.name = 'ball_spin_trail';
    this.mesh.userData.prewarm = true;            // 첫 감아차기에 끊기지 않게 stage.js 가 미리 짠다
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    this._t = new THREE.Vector3(); this._n = new THREE.Vector3(); this._b = new THREE.Vector3(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._ax = new THREE.Vector3();
  }

  get object() { return this.mesh; }

  reset() { this.count = 0; this.strength = 0; this.knuckle = 0; this.mesh.visible = false; }

  _setting() {
    if (this.mode === 'off' || this.mode === 'always' || this.mode === 'knuckle') return this.mode;
    const s = this.ctx && this.ctx.settings ? this.ctx.settings.ballTrail : null;
    return s === 'off' ? 'off' : 'auto';
  }

  /** 프레임마다 (ball.js 의 sync 끝에서). pos = 그리는 공 중심, b = match.ball, wdt = 세계 시간 dt */
  update(pos, b, wdt) {
    const mode = this._setting();
    if (mode === 'off' || !b) { this.reset(); return; }
    if (b.tp) this.count = 0;
    const speed = hyp3(b.vx || 0, b.vy || 0, b.vz || 0);
    const free = b.mode === 'free' && !b.hidden && !b.rolling && (b.y || 0) > (b.r || 0.11) * 1.2;   // 떠 있는 자유 공만
    let kn = free && speed >= KNUCKLE.minSpeed ? knuckleOf(b) : 0;
    if (mode === 'knuckle' && free && speed >= KNUCKLE.minSpeed) kn = 1;
    const spin = curlSpin(b), aspin = Math.abs(spin);
    let curl = free && speed >= CURL.minSpeed ? Math.max(0, Math.min(1, (aspin - CURL.from) / (CURL.full - CURL.from))) : 0;
    if (mode === 'always' && free && speed >= CURL.minSpeed) curl = Math.max(curl, 0.6);
    if (kn > 0) curl = 0;
    const target = Math.max(curl, kn);
    if (wdt > 0) {
      const k = 1 - Math.exp(-wdt / (target > this.strength ? 0.05 : 0.18));
      this.strength += (target - this.strength) * k;
      this.knuckle += (kn - this.knuckle) * k;
      this.wtime += wdt;
      // 실이 감기는 각: 실제 회전 속도와 방향 (옆회전의 부호 — 왼쪽 · 오른쪽 감기가 실의 감기는 쪽으로 읽힌다).
      // 프레임 사이 0.8 rad 를 넘지 않게 — 거꾸로 도는 착시 방지
      this.phase += Math.sign(spin || 1) * Math.min(Math.max(Math.abs(spin), 4) * wdt, 0.8);
      // 표본은 세계 시간 LIFE/N 마다 (느린 화면 · 144 Hz 에서도 꼬리가 LIFE 세계 초를 덮는다). 그 사이에는 맨 앞 표본만 공을 따라간다
      const due = this.count === 0 || this.wtime - this.lastT >= LIFE / N;
      if (due) { this.head = (this.head + 1) % N; this.count = Math.min(N, this.count + 1); this.lastT = this.wtime; }
      const s = this.samples[(this.head - 1 + N) % N];
      s.x = pos.x; s.y = pos.y; s.z = pos.z; s.t = this.wtime; s.s = target > 0 ? target : 0; s.k = this.knuckle; s.ph = this.phase;
    }
    if (this.strength < 0.01 && target === 0) { this.mesh.visible = false; if (this.strength < 0.002) this.count = 0; return; }
    this._build(pos);
  }

  /** 무회전일 때 공을 천천히 비틀거리게 돌린다 (rot 에 곱한다) */
  tumble(rot, wdt) {
    if (this.knuckle < 0.02 || !(wdt > 0)) return;
    const t = this.wtime;
    this._ax.set(Math.sin(t * 1.7), Math.cos(t * 1.3), Math.sin(t * 2.3 + 1)).normalize();
    this._q.setFromAxisAngle(this._ax, KNUCKLE.tumble * this.knuckle * wdt * (0.6 + 0.4 * Math.sin(t * 7.3)));
    rot.premultiply(this._q).normalize();
  }

  _build(head) {
    const cam = this.ctx && this.ctx.stage && this.ctx.stage.camera ? this.ctx.stage.camera.position : null;
    const P = this.pos, C = this.col;
    const n = this.count;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const s = this.samples[(this.head - 1 - i + N * 2) % N];
      const age = this.wtime - s.t;
      if (age > LIFE) break;
      pts.push(s);
    }
    if (pts.length < 3) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const m = pts.length;
    for (let strip = 0; strip < 3; strip++) {
      for (let i = 0; i < N; i++) {
        const vi = (strip * N + i) * 2;
        const j = Math.min(i, m - 1);
        const s = pts[j];
        const a = pts[Math.max(0, j - 1)], c = pts[Math.min(m - 1, j + 1)];
        this._t.set(a.x - c.x, a.y - c.y, a.z - c.z);
        if (this._t.lengthSq() < 1e-10) this._t.set(1, 0, 0);
        this._t.normalize();
        this._n.set(-this._t.z, 0, this._t.x);
        if (this._n.lengthSq() < 1e-6) this._n.set(1, 0, 0);
        this._n.normalize();
        this._b.crossVectors(this._t, this._n);
        const age = this.wtime - s.t;
        const life = Math.max(0, 1 - age / LIFE);
        let alpha = i < m ? Math.pow(life, 1.4) * Math.min(1, s.s / 0.5) * Math.min(1, this.strength * 1.6) : 0;
        alpha *= Math.min(1, i / 2);                      // 공 바로 뒤는 비워 공을 가리지 않는다
        this._p.set(s.x, s.y, s.z);
        let w, rgb;
        if (strip === 0) {
          w = W_CORE * (0.45 + 0.55 * life);
          if (s.k > 0.01) {                               // 무회전: 옆으로 떤다 (뒤로 갈수록 크게)
            const off = KNUCKLE.amp * s.k * (1 - life * 0.5) * Math.sin(s.t * Math.PI * 2 * KNUCKLE.hz);
            this._p.addScaledVector(this._n, off).addScaledVector(this._b, off * 0.4);
            w *= 0.7;
          }
          rgb = s.k > 0.01 ? KNUCKLE.color : CURL.color;
          alpha *= s.k > 0.01 ? 0.7 : 0.5;
        } else {
          const ph = s.ph + (strip === 2 ? Math.PI : 0);
          const r = R_HELIX * (0.6 + 0.4 * life);
          this._p.addScaledVector(this._n, Math.cos(ph) * r).addScaledVector(this._b, Math.sin(ph) * r);
          w = W_THREAD;
          rgb = CURL.thread;
          alpha *= (1 - s.k) * (0.5 + 0.5 * Math.max(0, Math.sin(ph)));   // 뒤로 도는 쪽은 옅게 (깊이감)
        }
        if (cam) this._v.subVectors(cam, this._p); else this._v.set(0, 1, 0);
        this._s.crossVectors(this._t, this._v);
        if (this._s.lengthSq() < 1e-10) this._s.copy(this._n);
        this._s.normalize().multiplyScalar(w * 0.5);
        P[vi * 3] = this._p.x - this._s.x; P[vi * 3 + 1] = this._p.y - this._s.y; P[vi * 3 + 2] = this._p.z - this._s.z;
        P[vi * 3 + 3] = this._p.x + this._s.x; P[vi * 3 + 4] = this._p.y + this._s.y; P[vi * 3 + 5] = this._p.z + this._s.z;
        for (let e = 0; e < 2; e++) {
          const ci = (vi + e) * 4;
          C[ci] = rgb[0]; C[ci + 1] = rgb[1]; C[ci + 2] = rgb[2]; C[ci + 3] = paint(alpha);
        }
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.hkCol.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
  }
}
