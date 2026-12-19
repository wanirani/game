// src/gfx/chars/ball.js — 공의 모습 (ARCHITECTURE 12.3절). 담당 gfx-chars.
// props/ball_classic.glb (없으면 오각형 무늬를 그린 공). 회전은 wx · wy · wz 를 worldDt 로 적분, 찌그러짐은 kick · ballBounce 사건에서.
// ball.scale · ball.hidden 을 따른다. 필살 슛 동안에는 원소의 공으로 바꾼다. 땅의 그림자 점 · 높이 선 · 공중 공의 낙하지점 고리도 여기서.
// 공 도감(src/data/balls.js): 설정 'ball'(주소 ?_ball=<id> 가 먼저)의 공 그림만 load 때 받는다 — ballskin.js 를 import() 로 (경기 전용).
// 경기 중의 설정 바꿈은 다음 경기부터 (그림 받기 · 셰이더 만들기는 load 에서만).
// 그림이 없으면 지금 모습 그대로. 휘는 공 · 무회전 공의 꼬리(SpinTrail)도 ballskin.js 에 있다.

import * as THREE from '../three.js';
import { loadGLB, canvasTexture, disposeObject } from '../gltf.js';
import { BALANCE } from '../../data/index.js';

const SQ = BALANCE.feel.ballSquash;          // { kick, bounce, frames, stretchMax, stretchSpeedRef }
const MARK = BALANCE.hud.ballMarker;         // { heightLineFromY }
const RADIUS = BALANCE.ball.radius;          // 0.11
const ELEMENT_BALL = Object.freeze({ fire: 'ball_fire', ice: 'ball_ice', thunder: 'ball_thunder', spirit: 'ball_spirit' });
const UP = new THREE.Vector3(0, 1, 0);

/** 오각형 무늬 질감 (공 모델이 없을 때) */
function patternTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#f4f4f0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d1f26';
    const pent = (cx, cy, r) => {
      g.beginPath();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.fill();
    };
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) pent(((i + (row % 2) * 0.5) / 6) * w + w / 12, ((row + 0.5) / 3) * h, h * 0.11);
  }, { srgb: true, repeat: true, mips: true });
}

function proceduralBall() {
  const mat = new THREE.MeshStandardMaterial({ map: patternTexture(), roughness: 0.55, metalness: 0 });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS, 2), mat);
  m.name = 'ball_procedural';
  return m;
}

/** 받은 모델을 지름 2r 로 맞춘다 */
function fitModel(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const d = Math.max(size.x, size.y, size.z) || RADIUS * 2;
  obj.scale.multiplyScalar((RADIUS * 2) / d);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar((RADIUS * 2) / d);
  obj.position.sub(c);
  obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = true; } });
  return obj;
}

export class BallView {
  constructor(ctx) {
    this.ctx = ctx;
    this.object = new THREE.Group();          // Chars.ball — 공의 중심
    this.object.name = 'ball';
    this.squashGroup = new THREE.Group();     // 속도 방향으로 늘이고 · 찌그러뜨린다
    this.spinGroup = new THREE.Group();       // 회전
    this.object.add(this.squashGroup);
    this.squashGroup.add(this.spinGroup);
    this.models = new Map();                  // 'ball_classic' … → Object3D
    this.current = null;
    this.glowColor = new THREE.Color();
    this.flashLeft = 0; this.flashFrames = 0; this.flashAlpha = 0; this.flashColor = new THREE.Color(1, 1, 1);
    this.squash = 0; this.squashK = 1; this.squashDir = new THREE.Vector3(0, 1, 0);
    this.prevPos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.markers = new THREE.Group();
    this.markers.name = 'ball_markers';
    const dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false });
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(RADIUS * 1.25, 16).rotateX(-Math.PI / 2), dark);
    this.shadow.position.y = 0.015;
    this.shadow.renderOrder = 1;
    this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
    this.landing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }));
    this.landing.position.y = 0.025;
    this.landing.renderOrder = 2;
    this.shimmer = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 1.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }));
    this.shimmer.visible = false;
    this.object.add(this.shimmer);
    this.markers.add(this.shadow, this.line, this.landing);
    this.time = 0;
    this.shadowsOn = false;
    this.rot = new THREE.Quaternion();
    this._q = new THREE.Quaternion();
    this._axis = new THREE.Vector3();
    this.design = null;                       // 도감의 공 (Mesh) | null = 기본 공
    this.pitch = null;                        // 이 경기의 경기장 (Chars.load 가 넣는다 — 공 테두리 색)
    this.designId = 'classic';
    this.skin = null;                         // ballskin.js (load 때 받는다)
    this.trail = null;
    this._parent = null;
    this._designSeq = 0;
    this._offs = [];
    // 설정 'ball' 을 경기 중(일시정지 화면)에 바꿔도 지금 경기의 공은 그대로 — 다음 경기의 load 에서 받는다 (wantedDesign 이 settings 를 읽는다).
    // 경기 중에 그림을 받거나 셰이더를 새로 만들지 않는다 (ARCHITECTURE 17장). 바로 바꾸는 길은 Chars.setBallDesign (보기 · 개발용)
    this.setModel(this._procedural());
  }

  /** 고른 공 id: 개발용 주소 ?_ball= → ?ball= (params 에 생기면) → 설정 'ball' → 기본 */
  wantedDesign() {
    let q = null;
    try { q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('_ball') : null; } catch { q = null; }
    const p = this.ctx && this.ctx.params ? this.ctx.params.ball : null;
    const s = this.ctx && this.ctx.settings ? this.ctx.settings.ball : null;
    return q || (typeof p === 'string' ? p : null) || (typeof s === 'string' ? s : null) || 'classic';
  }

  async _loadSkin() {
    if (!this.skin) {
      try { this.skin = await import('./ballskin.js'); } catch (err) { this.skin = null; console.warn('[hk:chars] ballskin.js 를 받지 못해 기본 공만 씀', err); }
    }
    if (this.skin && !this.trail) {
      this.trail = new this.skin.SpinTrail(this.ctx);
      if (this._parent) this._parent.add(this.trail.object);
    }
    return this.skin;
  }

  /** 도감의 공으로 바꾼다 (모르는 id · 그림 없음 → 기본 공). → 실제로 쓰는 id */
  async setDesign(id) {
    const seq = ++this._designSeq;
    const skin = await this._loadSkin();
    const ball = skin ? skin.getBall(id) : null;
    const mesh = ball && ball.id !== this.designId ? await skin.createDesignBall(ball.id, RADIUS, skin.rimColorFor(this.pitch)) : null;
    if (seq !== this._designSeq) { if (mesh) disposeObject(mesh); return this.designId; }
    if (ball && ball.id === this.designId) return this.designId;
    if (this.design) { if (this.current === this.design) this.setModel(this.models.get('ball_classic') || this._procedural()); disposeObject(this.design); }
    this.design = mesh;
    this.designId = mesh ? ball.id : 'classic';
    if (mesh) mesh.castShadow = this.shadowsOn;
    if (!this.current || this.current === this.models.get('ball_classic') || this.current === this.models.get('procedural')) this.setModel(this._base());
    return this.designId;
  }

  _base() { return this.design || this.models.get('ball_classic') || this._procedural(); }

  _procedural() {
    if (!this.models.has('procedural')) this.models.set('procedural', proceduralBall());
    return this.models.get('procedural');
  }

  /** 공 모델을 받는다: classic 과 이 경기의 원소 공. 없어도 끝난다 */
  async load(elements = []) {
    const names = new Set(['ball_classic']);
    for (const e of elements) if (ELEMENT_BALL[e]) names.add(ELEMENT_BALL[e]);
    await Promise.all([...names].map(async (n) => {
      if (this.models.has(n)) return;
      const glb = await loadGLB('props/' + n + '.glb');
      if (glb && glb.scene) this.models.set(n, fitModel(glb.scene));
    }));
    await this.setDesign(this.wantedDesign());
    if (this.trail) this.trail.reset();
    this.setModel(this._base());
  }

  setModel(obj) {
    if (this.current === obj) return;
    if (this.current) this.spinGroup.remove(this.current);
    this.current = obj;
    this.spinGroup.add(obj);
    this.applyGlow(this.glowAmount || 0);
  }

  attach(parentChars, parentMarkers) {
    if (parentChars && this.object.parent !== parentChars) parentChars.add(this.object);
    if (parentMarkers && this.markers.parent !== parentMarkers) parentMarkers.add(this.markers);
    if (parentChars) this._parent = parentChars;
    if (this.trail && parentChars && this.trail.object.parent !== parentChars) parentChars.add(this.trail.object);
  }

  setQuality(q) {
    this.shadowsOn = !!(q && q.shadows);
    this.object.traverse((o) => { if (o.isMesh && o !== this.shimmer) o.castShadow = this.shadowsOn; });
  }

  /** 원소 발광 (classic 에 원소 색) */
  applyGlow(amount) {
    this.glowAmount = amount;
    if (!this.current) return;
    this.current.traverse((o) => {
      if (!o.isMesh || !o.material || !('emissive' in o.material)) return;
      if (o.userData.baseEmissive === undefined) o.userData.baseEmissive = o.material.emissive.clone();
      if (amount > 0) o.material.emissive.copy(this.glowColor).multiplyScalar(amount);
      else o.material.emissive.copy(o.userData.baseEmissive);
      const f = this.flashLeft > 0 ? this.flashAlpha * (this.flashLeft / this.flashFrames) : 0;
      if (f > 0) o.material.emissive.lerp(this.flashColor, f);
    });
  }

  flash(color, alpha, frames) {
    this.flashColor.set(color ?? 0xffffff);
    this.flashAlpha = alpha ?? 0.8;
    this.flashFrames = Math.max(1, frames ?? 4);
    this.flashLeft = this.flashFrames;
  }

  /** kick · ballBounce 사건: 몇 프레임 찌그러진다 */
  hitSquash(kind, ev) {
    this.squashK = kind === 'kick' ? SQ.kick : SQ.bounce;
    this.squash = SQ.frames;
    const dx = ev.vx ?? 0, dy = ev.vy ?? 1, dz = ev.vz ?? 0;
    if (kind === 'kick' && Math.hypot(dx, dy, dz) > 1e-3) this.squashDir.set(dx, dy, dz).normalize();
    else this.squashDir.copy(UP);
  }

  /**
   * 프레임마다. pos = 그릴 중심 (세계), b = match.ball, element = 필살 슛의 원소 | null, frame
   */
  sync(pos, b, element, frame, opts = {}) {
    const o = this.object;
    o.position.copy(pos);
    const scale = b.scale || 1;
    o.scale.setScalar(scale);
    const hidden = !!b.hidden;
    this.spinGroup.visible = !hidden;
    this.shimmer.visible = hidden;
    if (hidden) { this.shimmer.material.opacity = 0.1 + 0.08 * Math.sin(this.time * 9); }
    // 원소 공
    const want = element && ELEMENT_BALL[element] && this.models.has(ELEMENT_BALL[element]) ? ELEMENT_BALL[element] : null;
    const target = want ? this.models.get(want) : this._base();
    this.setModel(target);
    if (element && !want) {
      const info = opts.elementColor;
      if (info) this.glowColor.set(info);
      this.applyGlow(0.9 + 0.3 * Math.sin(this.time * 12));
    } else if (this.glowAmount || this.flashLeft > 0) this.applyGlow(0);
    // 회전: 세계 시간으로 적분
    const wdt = frame.worldDt ?? frame.dt;
    const w = Math.hypot(b.wx || 0, b.wy || 0, b.wz || 0);
    if (w > 1e-4 && wdt > 0) {
      this._axis.set(b.wx / w, b.wy / w, b.wz / w);
      this._q.setFromAxisAngle(this._axis, w * wdt);
      this.rot.premultiply(this._q).normalize();
    }
    if (this.trail) {
      this.trail.update(pos, hidden || opts.visible === false ? null : b, wdt);
      this.trail.tumble(this.rot, wdt);
    }
    this.spinGroup.quaternion.copy(this.rot);
    // 속도 (보이는 자리의 차이) → 늘이기
    if (frame.dt > 0) this.vel.subVectors(pos, this.prevPos).multiplyScalar(1 / Math.max(frame.dt, 1e-3));
    this.prevPos.copy(pos);
    let k = 1;
    if (this.squash > 0) { k = this.squashK; this.squash -= 1; this.squashGroup.quaternion.setFromUnitVectors(UP, this.squashDir); }
    else {
      const sp = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);
      k = 1 + (SQ.stretchMax - 1) * Math.min(1, sp / SQ.stretchSpeedRef) * (b.mode === 'free' || b.mode === 'special' ? 1 : 0);
      if (sp > 1) { this._axis.set(b.vx, b.vy, b.vz).normalize(); this.squashGroup.quaternion.setFromUnitVectors(UP, this._axis); }
    }
    const side = 1 / Math.sqrt(k);
    this.squashGroup.scale.set(side, k, side);
    // 그림자 점 · 높이 선 · 낙하지점
    const y = Math.max(0, pos.y - RADIUS * scale);
    const show = opts.visible !== false;
    this.markers.visible = show;
    this.shadow.visible = show && !hidden && (!this.shadowsOn || y > 0.4);
    this.shadow.position.set(pos.x, 0.015, pos.z);
    const sh = Math.max(0.35, 1 - y / 8);
    this.shadow.scale.setScalar(sh * scale);
    this.shadow.material.opacity = 0.45 * sh;
    const lineOn = show && !hidden && pos.y > MARK.heightLineFromY;
    this.line.visible = lineOn;
    if (lineOn) { this.line.position.set(pos.x, 0, pos.z); this.line.scale.set(1, Math.max(0.01, pos.y - RADIUS * scale), 1); }
    this.landing.visible = false;
    if (show && !hidden && b.mode === 'free' && pos.y > 1.6 && (b.vy || 0) < 4) {
      const g = opts.gravity || BALANCE.ball.gravityStd || 20;
      const vy = b.vy || 0, h = pos.y - RADIUS;
      const tLand = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
      if (tLand > 0.05 && tLand < 3) {
        this.landing.visible = true;
        this.landing.position.set(pos.x + (b.vx || 0) * tLand, 0.025, pos.z + (b.vz || 0) * tLand);
        const r = 0.35 + Math.min(1.6, tLand * 1.2);
        this.landing.scale.setScalar(r);
        this.landing.material.opacity = 0.35 + 0.4 * (1 - Math.min(1, tLand / 1.5));
      }
    }
    if (this.flashLeft > 0) { this.flashLeft -= 1; this.applyGlow(this.glowAmount || 0); }
  }

  update(dt) { this.time += dt; }

  dispose() {
    for (const m of this.models.values()) disposeObject(m);
    this.models.clear();
    for (const off of this._offs) off();
    this._offs = [];
    this._designSeq += 1;
    if (this.design) { disposeObject(this.design); this.design = null; this.designId = 'classic'; }
    if (this.trail) { this.trail.dispose(); this.trail = null; }
    for (const m of [this.shadow, this.line, this.landing, this.shimmer]) { m.geometry.dispose(); m.material.dispose(); }
    if (this.object.parent) this.object.parent.remove(this.object);
    if (this.markers.parent) this.markers.parent.remove(this.markers);
  }
}
