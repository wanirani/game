// src/gfx/chars/ball.js — 공의 모습 (ARCHITECTURE 12.3절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// props/ball_classic.glb (없으면 오각형 무늬를 그린 공). 회전은 wx · wy · wz 를 worldDt 로 적분, 찌그러짐은 kick · ballBounce 사건에서.
// 구르는 공의 회전 (FOOTBALL2 3.7 · B.1): sim 의 회전이 실제(v / r)라 그대로 적분하되 한 프레임의 각을 BALANCE.ball.visual.stepMax 로 잘라
// 무늬가 거꾸로 도는 것처럼 겹쳐 보이지 않게 하고, 빠른 공은 흐리는 대신 회전축 둘레의 줄무늬 껍질(streak)을 덧씌운다.
// ball.scale · ball.hidden 을 따른다. 필살 슛 동안에는 원소의 공으로 바꾼다. 땅의 그림자 점 · 높이 선 · 공중 공의 낙하지점 고리도 여기서.
// 공 도감(src/data/balls.js): 설정 'ball'(주소 ?_ball=<id> 가 먼저)의 공 그림만 load 때 받는다 — ballskin.js 를 import() 로 (경기 전용).
// 경기 중의 설정 바꿈은 다음 경기부터 (그림 받기 · 셰이더 만들기는 load 에서만).
// 읽히는 크기 (PLAY3 2.6): 화면 지름이 목표 px 아래로 내려가면 그림만 키운다(진짜 크기 · 그림자는 그대로) — fit() 이 카메라가 자리를 정한 뒤 맞춘다.
// 날아가는 공은 빛 입자 · 꼬리보다 나중에 그린다(OVER) — 발사 · 차기 이펙트가 공을 덮지 않게.
// 그림이 없으면 지금 모습 그대로. 휘는 공 · 무회전 공의 꼬리(SpinTrail)도 ballskin.js 에 있다.

import * as THREE from '../three.js';
import { flatMat } from '../flat.js';
import { loadGLB, canvasTexture, disposeObject } from '../gltf.js';
import { BALANCE } from '../../data/index.js';
import { BALL_LOOK, ballScaleFor, easeScale, isShotLook, landingOf, lookKey } from '../flightlook.js';
import { again } from '../../core/retry.js';
import { hyp3 } from '../../core/math.js';

const SHRINK = Object.freeze({ from: 0.4, ticks: 5 });      // 배율이 한 틱에 from 넘게 줄면 이 빠르기(틱)로 따라간다
const SQ = BALANCE.feel.ballSquash;          // { kick, bounce, frames, stretchMax, stretchSpeedRef }
const MARK = BALANCE.hud.ballMarker;         // { heightLineFromY }
const RADIUS = BALANCE.ball.radius;          // 0.11
// 짙은 테를 더 두껍게 두르는 원소: 옅은 하늘 · 흙먼지 앞에서 공이 묻힌다 (ink 껍질의 배율)
const INK_WIDE = Object.freeze({ light: 1.16, earth: 1.16 });
const VIS = BALANCE.ball.visual;             // { stepMax, easeSec, streakFrom, streakTo, streakAlpha, streakScale }
const PATTERN = Object.freeze({ light: '#f4f4f0', dark: '#1d1f26' });   // 기본 공의 두 색 (그린 공 · 줄무늬 껍질)
// 줄무늬 껍질의 띠: [위도 0…1, 반폭, 세기] — 무늬가 한 바퀴 도는 동안 위도마다 어두운 조각이 지나가는 몫을 흉내 낸 것
const STREAK_BANDS = Object.freeze([[0.3, 0.09, 1], [0.66, 0.11, 0.85]]);
const ELEMENT_BALL = Object.freeze({ fire: 'ball_fire', ice: 'ball_ice', thunder: 'ball_thunder', spirit: 'ball_spirit' });
const UP = new THREE.Vector3(0, 1, 0);
const OVER = 30;                       // 공을 그리는 차례: 이펙트 입자(10–13) · 길(9)의 뒤. 골문 안에서는 0 (그물보다 앞에 그려지지 않게)
// 살아 있는 공의 고리 (POLISH_SPEC 4.1): 골대 · 선방 · 몸에 맞고 나온 공 밑에서 세 번 뛴다. r = 반지름(m, 뛸 때마다 r0 → r1), beat · ticks · gap = 한 번 뛰는 · 보이는 · 다시 나오기까지의 틱
// 굵기 = 반지름의 9 %(약 .05 m): 조종 표시(.1–.3 m)의 절반보다 가늘고 팀 색이 없다. 밝은 바닥(눈 · 모래)에서도 보이게 짙은 테를 먼저 깐다
const LIVE = Object.freeze({ r0: 0.4, r1: 0.82, beat: 30, ticks: 90, gap: 300, inner: 0.8, edge: 0.08 });     // 띠의 두께 inner: .91 은 넓은 시점의 1000x609 에서 한 픽셀 남짓이라 고리로 읽히지 않았다
const LAND = Object.freeze({ r0: 0.35, perSec: 0.75, max: 1.15, minT: 0.05 });   // 낙하지점 고리: 닿을 때 r0, 남은 1초마다 이만큼 크게

/** 오각형 무늬 질감 (공 모델이 없을 때) */
function patternTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = PATTERN.light;
    g.fillRect(0, 0, w, h);
    g.fillStyle = PATTERN.dark;
    const pent = (cx, cy, r) => {
      g.beginPath();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.fill();
    };
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) pent(((i + (row % 2) * 0.5) / 6) * w + w / 12, ((row + 0.5) / 3) * h, h * 0.11);
  }, { srgb: true, repeat: true, mips: true });
}

/** 빠르게 도는 공의 줄무늬 (회전축 = 껍질의 y 축). 바탕은 비워 두고(무늬가 그대로 보인다) 어두운 조각이 지나간 띠만 그린다 */
function streakTexture(dark) {
  return canvasTexture(4, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (const [at, half, k] of STREAK_BANDS) {
      const gr = g.createLinearGradient(0, (at - half) * h, 0, (at + half) * h);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, dark);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = k;
      g.fillStyle = gr;
      g.fillRect(0, (at - half) * h, w, 2 * half * h);
    }
    g.globalAlpha = 1;
  }, { srgb: true, mips: true });
}

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

function proceduralBall() {
  const mat = new THREE.MeshStandardMaterial({ map: patternTexture(), roughness: 0.55, metalness: 0 });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS, 2), mat);
  m.name = 'ball_procedural';
  return late(m);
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
  return late(obj);
}

/** 공의 재질을 '투명한 것' 줄에 세운다 (그대로 불투명하게 그려지지만 차례를 renderOrder 로 정할 수 있다). 만들 때 한 번 — 경기 중에 셰이더를 새로 만들지 않게 */
function late(obj) {
  obj.traverse((o) => { if (o.isMesh && o.material) { o.material.transparent = true; o.renderOrder = OVER; } });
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
    this.rack = new THREE.Group(); this.rack.visible = false; this.object.add(this.rack);      // 지금 쓰지 않는 공들: 숨은 채 매여 있어 막 뒤에서 칩에 올라간다 (warmup.js 의 fill)
    this.models = new Map();                  // 'ball_classic' … → Object3D
    this.current = null;
    this.glowColor = new THREE.Color();
    this.flashLeft = 0; this.flashFrames = 0; this.flashAlpha = 0; this.flashColor = new THREE.Color(1, 1, 1);
    this.squash = 0; this.squashK = 1; this.squashDir = new THREE.Vector3(0, 1, 0);
    this.prevPos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.markers = new THREE.Group();
    this.markers.name = 'ball_markers';
    const dark = flatMat({ color: 0x000000, opacity: 0.45 });
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(RADIUS * 1.25, 16).rotateX(-Math.PI / 2), dark);
    this.shadow.position.y = 0.015;
    this.shadow.renderOrder = 1;
    this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1, true).translate(0, 0.5, 0), flatMat({ color: 0xffffff, opacity: 0.55 }));
    this.landing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), flatMat({ color: 0xffffff, opacity: 0.7 }));
    this.landing.position.y = 0.025;
    this.landing.renderOrder = 2;
    this.liveInk = new THREE.Mesh(new THREE.RingGeometry(LIVE.inner - LIVE.edge, 1 + LIVE.edge, 40).rotateX(-Math.PI / 2), flatMat({ color: 0x0b0f1c, opacity: 0.7 }));
    this.live = new THREE.Mesh(new THREE.RingGeometry(LIVE.inner, 1, 40).rotateX(-Math.PI / 2), flatMat({ color: 0xffffff, opacity: 1 }));
    this.liveInk.name = 'ball_live_ink'; this.live.name = 'ball_live';
    this.liveInk.renderOrder = 2; this.live.renderOrder = 3;
    this.live.visible = this.liveInk.visible = false;
    this.live.userData.prewarm = this.liveInk.userData.prewarm = true;       // 경기 전에 칩에 올려 둔다: 경기 중에는 보이고 숨을 뿐이다
    this.liveAt = -9999; this.liveOn = false; this.liveWas = 0;
    this.shimmer = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 1.3, 12, 8), flatMat({ color: 0xbfe8ff, opacity: 0.18 }));
    this.shimmer.visible = false;
    this.object.add(this.shimmer);
    // 그림자만 드리우는 진짜 크기의 공 (보이는 공은 커져도 그림자는 진짜 크기 — 높이 · 거리 감각이 깨지지 않게)
    this.caster = new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS, 1), flatMat({ colorWrite: false }));   // 아무 색도 쓰지 않는다: 바닥 그늘과 같은 셰이더를 쓰게 조건만 맞춘다
    this.caster.name = 'ball_caster';
    this.object.add(this.caster);
    // 빛나는 꼬리 앞에서도 공이 또렷하게: 날아가는 슛 · 필살 공에만 두르는 짙은 테 (공 바로 뒤에 그린다)
    // 뒷면을 그리는 대신 도형을 뒤집는다(scale -1): 모습은 같고, 바닥 그늘과 같은 셰이더를 쓴다
    this.ink = new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS * 1.2, 2).scale(-1, 1, 1), flatMat({ color: '#0B0F1C', opacity: 0.85 }));
    this.ink.name = 'ball_ink';
    this.ink.userData.prewarm = true;
    this.ink.visible = false;
    this.ink.renderOrder = OVER - 1;
    this.squashGroup.add(this.ink);
    this.k = 1;                               // 그림 배율 (fit)
    this.alpha = 1;
    this.rim = false;                         // 필살 슛의 만남과 결과에서도 테를 두른다 (chars.js)
    this.through = false;                     // 필살 공이 다른 선수의 몸에 가렸다: 몸 위에 겹쳐 그린다 (seeThrough)
    this.low = false;                         // 30 fps 이하 (Chars 가 넣는다)
    this.over = true;
    this.center = new THREE.Vector3();        // 진짜 중심 (그림은 커진 만큼 바닥에서 올라온다)
    this.base = 1; this.speed = 0; this.shot = false; this.special = false; this.back = false;
    this._camAt = new THREE.Vector3(); this._camHas = false;
    this.loft = false;                        // 지금 공이 띄운 공인가 (찬 틱부터 낙하지점 고리)
    this.noLanding = false;                   // 크로스: markers.js 의 고리가 대신한다
    this.landAt = { x: 0, z: 0, t: 0 };
    this.markers.add(this.shadow, this.line, this.landing, this.liveInk, this.live);
    this.time = 0;
    this.shadowsOn = false;
    this.rot = new THREE.Quaternion();
    this.w = new THREE.Vector3();             // 그림의 각속도 (sim 값을 VIS.easeSec 에 걸쳐 따라간다)
    this.spinNow = true;                      // 다음 프레임에 sim 값으로 바로 맞춘다 (찬 · 튄 · 터치한 순간)
    // 줄무늬 껍질: 무늬 대신 회전축 둘레의 띠 (공과 함께 늘어나게 squashGroup 아래, 무늬처럼 돌지는 않는다)
    this.streak = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * VIS.streakScale, 16, 12), new THREE.MeshLambertMaterial({ map: streakTexture(PATTERN.dark), transparent: true, opacity: 0, depthWrite: false }));
    this.streak.name = 'ball_streak';
    this.streak.userData.prewarm = true;      // stage.js 가 미리 짠다 (첫 슛의 끊김 방지)
    this.streak.visible = false;
    this.streakFor = 'classic';
    this.squashGroup.add(this.streak);
    this._q = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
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

  /**
   * 고른 공 id: 개발용 주소 ?_ball= → 경기 설정 cfg.ball (FOOTBALL2 6.3 — 리플레이 · 관전에서도 sim 이 쓰는 공 그대로) → ?ball= (params 에 생기면)
   * → 설정 'ball' → 기본. 경기 장면은 load 전에 ctx.match 를 넣는다 (회전목마 · 실험실의 가짜 경기에는 cfg.ball 이 없어 다음 차례로)
   */
  wantedDesign() {
    let q = null;
    try { q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('_ball') : null; } catch { q = null; }
    const m = this.ctx && this.ctx.match && this.ctx.match.cfg ? this.ctx.match.cfg.ball : null;
    const p = this.ctx && this.ctx.params ? this.ctx.params.ball : null;
    const s = this.ctx && this.ctx.settings ? this.ctx.settings.ball : null;
    return q || (typeof m === 'string' ? m : null) || (typeof p === 'string' ? p : null) || (typeof s === 'string' ? s : null) || 'classic';
  }

  async _loadSkin() {
    if (!this.skin) {
      try { this.skin = await again(() => import('./ballskin.js')); } catch (err) { this.skin = null; console.warn('[hk:chars] ballskin.js 를 받지 못해 기본 공만 씀', err); }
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
    if (this.design) { if (this.current === this.design) this.setModel(this.models.get('ball_classic') || this._procedural()); this.rack.remove(this.design); disposeObject(this.design); }
    this.design = mesh;
    this.designId = mesh ? ball.id : 'classic';
    if (mesh) { late(mesh); mesh.castShadow = false; }
    if (!this.current || this.current === this.models.get('ball_classic') || this.current === this.models.get('procedural')) this.setModel(this._base());
    this._store();
    this._streakColors(skin);
    return this.designId;
  }

  /** 줄무늬 껍질의 색을 지금 공의 두 색으로 (공이 바뀐 때만 새로 그린다) */
  _streakColors(skin) {
    if (this.streakFor === this.designId) return;
    const ball = skin && this.designId !== 'classic' ? skin.getBall(this.designId) : null;
    const look = ball && ball.look ? ball.look : null;
    const old = this.streak.material.map;
    this.streak.material.map = streakTexture(look ? look.panel2 : PATTERN.dark);
    this.streak.material.needsUpdate = true;
    if (old) old.dispose();
    this.streakFor = this.designId;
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
    this._store();
  }

  /** 지금 쓰지 않는 공은 선반에 */
  _store() { for (const m of [...this.models.values(), this.design]) if (m && m !== this.current) this.rack.add(m); }

  setModel(obj) {
    if (obj === this.current) return;
    this.seeThrough(false); this._ghost(1);
    if (this.current) this.rack.add(this.current);
    this.current = obj;
    this.spinGroup.add(obj);
    this._order(this.over, true);
    this.applyGlow(this.glowAmount || 0);
  }

  attach(parentChars, parentMarkers) {
    if (parentChars && this.object.parent !== parentChars) parentChars.add(this.object);
    if (parentMarkers && this.markers.parent !== parentMarkers) parentMarkers.add(this.markers);
    if (parentChars) this._parent = parentChars;
    if (this.trail && parentChars && this.trail.object.parent !== parentChars) parentChars.add(this.trail.object);
  }

  setQuality(q) {
    const cast = !!(q && q.shadows);
    this.shadowsOn = cast && !q.flatShadows;
    this.object.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    for (const m of this.models.values()) m.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.caster.castShadow = cast;
  }

  /** 그리는 차례: 경기장 안에서는 이펙트 위(OVER), 골문 안에서는 여느 차례 */
  _order(over, force = false) {
    if (over === this.over && !force) return;
    this.over = over;
    const n = over ? OVER : 0;
    if (this.current) this.current.traverse((o) => { if (o.isMesh) o.renderOrder = n; });
    this.streak.renderOrder = n + 1;
    this.ink.renderOrder = n + (this.alpha < 1 ? 0.5 : -1);
    this.shimmer.renderOrder = n + 1;
  }

  /** 필살 공은 앞을 지나는 선수에게 가려도 보인다: 가린 동안만 깊이를 보지 않고 그린다 (셰이더를 다시 짜지 않는다) */
  seeThrough(on) {
    if (on === this.through) return;
    this.through = on;
    const f = on ? THREE.AlwaysDepth : THREE.LessEqualDepth;
    if (this.current) this.current.traverse((o) => { if (o.isMesh && o.material) o.material.depthFunc = f; });
    this.ink.material.depthFunc = f;
  }

  /** 집채만 한 공이 골키퍼를 덮으면 비쳐 보이게 (want = 바라는 진하기). 공의 재질은 늘 투명한 줄에 있어 셰이더는 그대로다 */
  ghost(want, dt) {
    if (want === this.alpha) return;
    const a = this.alpha + (want - this.alpha) * Math.min(1, dt * 9);
    this._ghost(Math.abs(want - a) < 0.02 ? want : a);
  }

  _ghost(a) {
    if (a === this.alpha) return;
    this.alpha = a;
    this.ink.renderOrder = (this.over ? OVER : 0) + (a < 1 ? 0.5 : -1);          // 비치는 공의 테는 공보다 나중에: 공이 덮은 자리에는 안 그려져 둘레만 남는다
    if (this.current) this.current.traverse((o) => { if (o.isMesh && o.material) o.material.opacity = a; });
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

  /** 공에 닿은 사건(kick · ballBounce · touch · trap): 그림의 회전을 다음 프레임에 sim 값으로 바로 맞춘다 */
  spinSnap() { this.spinNow = true; }

  /** kick · ballBounce 사건: 몇 프레임 찌그러진다 */
  hitSquash(kind, ev) {
    this.spinNow = true;
    const hard = kind === 'kick' && (ev.cls === 'kick_perfect' || ev.cls === 'overhead' || ev.cls === 'volley' || ev.band === 'full');
    this.squashK = kind === 'glove' ? SQ.glove : hard ? SQ.hard : kind === 'kick' ? SQ.kick : SQ.bounce;
    this.squash = kind === 'glove' ? SQ.gloveFrames : hard ? SQ.hardFrames : SQ.frames;
    const dx = ev.vx ?? 0, dy = ev.vy ?? 1, dz = ev.vz ?? 0;
    if (kind !== 'bounce' && hyp3(dx, dy, dz) > 1e-3) this.squashDir.set(dx, dy, dz).normalize();
    else this.squashDir.copy(UP);
    if (kind === 'kick') this.kicked(ev); else if (kind === 'bounce') this.loft = false;
  }

  /** 찬 사건: 띄운 공인가(낙하지점 고리) · 슛인가(공 크기) */
  kicked(ev) {
    const key = lookKey(ev);
    this.loft = key === 'loft' && (ev.vy || 0) > 1;
    this.shot = isShotLook(key);
    this.noLanding = false;
  }

  /** 크기를 정하는 데 쓰는 공의 상태 (sync 와 flight.mjs 가 부른다) */
  read(b, pos, base = b.scale || 1) {
    this.center.copy(pos);
    this.base = base;
    this.speed = b.mode === 'free' ? hyp3(b.vx || 0, b.vy || 0, b.vz || 0) : 0;
    this.special = b.mode === 'special' && !!b.sp && b.sp.stage === 'fly';
    this.back = b.mode === 'special' && !!b.sp && b.sp.stage === 'clash';
    if (b.mode !== 'free') this.loft = false;
    if (b.mode !== 'free' || this.speed < BALL_LOOK.shotUntil) this.shot = false;
  }

  /**
   * 카메라가 자리를 정한 뒤 (Chars.update): 화면에서 목표 px 이 되게 그림을 키운다. H = 화면 높이(CSS px), dt 실제 초.
   * 카메라가 끊긴 프레임에는 배율도 바로 맞춘다
   */
  fit(camera, H, dt) {
    if (!camera) return;
    const c = camera.position;
    const cut = this._camHas && this._camAt.distanceTo(c) > BALL_LOOK.cut;
    this._camAt.copy(c);
    const first = !this._camHas;
    this._camHas = true;
    const want = this.back ? 1 : ballScaleFor(c.distanceTo(this.center), camera.fov, H, this);
    this.k = easeScale(this.k, want, dt > 0 ? dt : 0, first || cut, this.back ? BALL_LOOK.back : BALL_LOOK.ease);
    this._place();
  }

  /** 배율 k 로 놓는다: 커진 공이 땅에 묻히지 않게 중심을 올린다 */
  _place() {
    const o = this.object, s = this.base * this.k;
    o.position.set(this.center.x, Math.max(this.center.y, RADIUS * s), this.center.z);
    o.scale.setScalar(s);
    this.caster.scale.setScalar(1 / this.k);
    this.caster.position.y = (this.center.y - o.position.y) / s;
  }

  /**
   * 프레임마다. pos = 그릴 중심 (세계), b = match.ball, element = 필살 슛의 원소 | null, frame
   */
  sync(pos, b, element, frame, opts = {}) {
    // 큰 공(거인 슛)은 판정이 나는 틱에 제 크기로 돌아온다: 그림은 몇 틱에 걸쳐 줄어 다른 공으로 바뀐 것처럼 보이지 않는다
    const real = b.scale || 1;
    this.shrink = this.base > real + 0.02 && (this.shrink || this.base - real > SHRINK.from);
    const scale = this.shrink ? real + (this.base - real) * Math.exp((-60 * (frame.dt || 0)) / SHRINK.ticks) : real;
    this.read(b, pos, scale);
    this._place();
    const hidden = !!b.hidden;
    this._order(Math.abs(pos.x) < BALANCE.field.halfLength + 0.05);
    this.caster.visible = !hidden;
    this.spinGroup.visible = !hidden;
    this.shimmer.visible = hidden;
    this.ink.visible = !hidden && (this.shot || this.special || this.rim);
    // 거인 슛처럼 공 자체가 커지면 테는 그만큼 두꺼워지지 않는다: 지름 2.2 m 공의 테가 0.4 m 가 되어 골문을 가리고 땅에서 벌어져 보였다
    const wide = this.special && INK_WIDE[element] ? INK_WIDE[element] : 1;
    this.ink.scale.setScalar(scale > 1.5 ? (1 + (1.2 * wide - 1) / Math.min(4, scale / 1.5)) / 1.2 : wide);
    if (hidden) { this.shimmer.material.opacity = 0.1 + 0.08 * Math.sin(this.time * 9); }
    // 원소 공
    const want = element && ELEMENT_BALL[element] && this.models.has(ELEMENT_BALL[element]) ? ELEMENT_BALL[element] : null;
    const target = want ? this.models.get(want) : this._base();
    this.setModel(target);
    if (element && !want) {
      const info = opts.elementColor;
      if (info) this.glowColor.set(info);
      this.applyGlow(0.35 + 0.15 * Math.sin(this.time * 12));      // 무늬가 빛에 묻히지 않을 만큼만
    } else if (this.glowAmount || this.flashLeft > 0) this.applyGlow(0);
    // 회전: 세계 시간으로 적분. 그림의 각속도 W 는 sim 값을 easeSec 에 걸쳐 따라가고(공에 닿은 프레임 · 순간 이동은 바로),
    // 한 프레임의 각은 stepMax 까지 — 그보다 빨리 도는 공은 같은 쪽으로 도는 것만 보이고 나머지는 줄무늬 껍질이 맡는다
    const wdt = frame.worldDt ?? frame.dt;
    const W = this.w;
    let w = W.length();
    if (wdt > 0) {
      const k = this.spinNow || b.tp ? 1 : 1 - Math.exp(-wdt / VIS.easeSec);
      this.spinNow = false;
      W.x += ((b.wx || 0) - W.x) * k; W.y += ((b.wy || 0) - W.y) * k; W.z += ((b.wz || 0) - W.z) * k;
      w = W.length();
      if (w > 1e-4) {
        this._axis.copy(W).multiplyScalar(1 / w);
        this._q.setFromAxisAngle(this._axis, Math.min(w * wdt, VIS.stepMax));
        this.rot.premultiply(this._q).normalize();
      }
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
      const sp = hyp3(b.vx || 0, b.vy || 0, b.vz || 0);
      k = 1 + (SQ.stretchMax - 1) * Math.min(1, sp / SQ.stretchSpeedRef) * (b.mode === 'free' || b.mode === 'special' ? 1 : 0);
      if (sp > 1) { this._axis.set(b.vx, b.vy, b.vz).normalize(); this.squashGroup.quaternion.setFromUnitVectors(UP, this._axis); }
      if (this.back) k = 0.9 + 0.03 * Math.sin(this.time * 38);                                // 만남: 날던 쪽으로 늘어나 있지 않고 손에 눌려 떨린다
    }
    const side = 1 / Math.sqrt(k);
    this.squashGroup.scale.set(side, k, side);
    // 줄무늬 껍질: 축을 그림의 회전축에 맞춘다 (squashGroup 의 방향을 되돌린 뒤). 원소 공 · 숨은 공에는 씌우지 않는다
    const streakA = hidden || want || b.mode === 'special' ? 0 : smooth(VIS.streakFrom, VIS.streakTo, w) * VIS.streakAlpha;
    this.streak.visible = streakA > 0.01;
    if (this.streak.visible) {
      this.streak.material.opacity = streakA;
      this._axis.copy(W).multiplyScalar(1 / w);
      this._q.setFromUnitVectors(UP, this._axis);
      this.streak.quaternion.copy(this._q2.copy(this.squashGroup.quaternion).invert()).multiply(this._q);
    }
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
    // 띄운 공(로빙 · 걷어내기 · 골키퍼의 긴 공)은 찬 틱부터, 그 밖의 뜬 공은 떨어지기 시작할 때부터. 크로스는 markers.js 의 팀 색 고리
    if (show && !hidden && !this.noLanding && b.mode === 'free' && !b.grounded && (this.loft || (pos.y > 1.6 && (b.vy || 0) < 4))) {
      const L = this.landAt;
      if (landingOf(b, opts.gravity || BALANCE.ball.gravityStd || 20, opts.airDrag ?? BALANCE.ball.airDragStd, opts.phys, L) && L.t > LAND.minT) {
        this.landing.visible = true;
        this.landing.position.set(L.x, 0.025, L.z);
        this.landing.scale.setScalar(Math.min(LAND.max, LAND.r0 + LAND.perSec * L.t));
        this.landing.material.opacity = 0.45 + 0.4 * (1 - Math.min(1, L.t / 1.5));
      }
    }
    this._live(pos, b, show && !hidden);
    if (this.flashLeft > 0) { this.flashLeft -= 1; this.applyGlow(this.glowAmount || 0); }
  }

  /** 살아 있는 공의 고리: match.core.alive(남은 틱)가 오르면 켜고, 90틱이 지나거나 누가 공을 잡으면 끈다. 필살 슛 · 컷인 · 판정 동안은 없다 */
  _live(pos, b, show) {
    const m = this.ctx && this.ctx.match, left = m && m.core && m.core.alive > 0 ? m.core.alive : 0;
    if (left > this.liveWas && !this.liveOn && m.tick - this.liveAt >= LIVE.gap) { this.liveAt = m.tick; this.liveOn = true; }
    this.liveWas = left;
    if (this.liveOn && (!left || m.tick - this.liveAt >= LIVE.ticks || m.tick < this.liveAt)) this.liveOn = false;
    const on = this.liveOn && show && b.mode === 'free' && !b.sp && !m.cine && !m.clash && m.phase === 'play';
    if (on !== this.live.visible) this.live.visible = this.liveInk.visible = on;
    if (!on) return;
    const u = ((m.tick - this.liveAt) % LIVE.beat) / LIVE.beat, out = 1 - (1 - u) * (1 - u), r = LIVE.r0 + (LIVE.r1 - LIVE.r0) * out;
    this.live.position.set(pos.x, 0.03, pos.z); this.liveInk.position.set(pos.x, 0.027, pos.z);
    this.live.scale.setScalar(r); this.liveInk.scale.setScalar(r);
    const a = 1 - 0.75 * u * u;
    this.live.material.opacity = a; this.liveInk.material.opacity = 0.7 * a;
  }

  update(dt) { this.time += dt; }

  /** 경기 시작 · 장면 바뀜: 크기와 고리의 기억을 비운다 */
  reset() { this.seeThrough(false); this._ghost(1); this.rim = false; this.k = 1; this.shrink = false; this.base = 1; this._camHas = false; this.loft = false; this.shot = false; this.noLanding = false; this.back = false; this.liveAt = -9999; this.liveOn = false; this.liveWas = 0; this.live.visible = this.liveInk.visible = false; }

  dispose() {
    this.rack.clear();
    for (const m of this.models.values()) disposeObject(m);
    this.models.clear();
    for (const off of this._offs) off();
    this._offs = [];
    this._designSeq += 1;
    if (this.design) { disposeObject(this.design); this.design = null; this.designId = 'classic'; }
    if (this.trail) { this.trail.dispose(); this.trail = null; }
    for (const m of [this.shadow, this.line, this.landing, this.shimmer, this.caster, this.ink, this.live, this.liveInk]) { m.geometry.dispose(); m.material.dispose(); }
    if (this.streak.material.map) this.streak.material.map.dispose();
    this.streak.geometry.dispose(); this.streak.material.dispose();
    if (this.object.parent) this.object.parent.remove(this.object);
    if (this.markers.parent) this.markers.parent.remove(this.markers);
  }
}
