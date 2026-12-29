// src/gfx/fx/ents.js — 시뮬레이션 개체의 모습 (ARCHITECTURE 12.4 · 4.7절). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// sync 에서 match.ents 를 훑어 처음 보는 id 의 모습을 만들고, 없어진 id 의 모습을 치운다(소환물은 퇴장 곡선을 끝까지 보인 뒤).
// 모습은 ENT_LOOK 표 하나로 정한다: 메시로 그리는 것(벽 · 분신 · 탈것 · 쓸개 · 소환물 · 가짜 공)과
// 고리 · 줄기로 바로 그리는 것(충격파 · 얼음 덫 · 끌어당김 · 땅 가름). 모르는 종류는 원소 색의 빛나는 공.
// entSpawn · entEnd 사건의 순간 이펙트는 index.js 가 낸다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { col, clamp, OVER_PLAYERS, specialColors, brush, scatter } from './elements.js';
import { SHAPE } from './particles.js';
import { drawShockEnt, drawTrapRings } from './shock.js';
import { buildSummon, summonPose, fitSummons, SUMMON_MOTION } from './summons.js';
import { SUMMON_ACT } from './summonrig.js';
import { RIDE, rideGait, rideIn, rideSide } from '../ride.js';
import { Trail } from './trails.js';
import { buildWall, WALL_MOTION, whiteMap } from './walls.js';
import { buildShip, SHIP_BOX, SHIP_BOXES } from './ship.js';
import { SHIP_BACK } from '../camera/shots.js';
import { STAGE, RUN_OUT, EYES, emitCue, emitPlough } from './summonstage.js';
import { makeBlobShadow } from '../chars/outline.js';
import { breathe } from '../../core/slice.js';
import { ownDepth } from '../warmup.js';
import { flatMat } from '../flat.js';

const BALL_R = BALANCE.ball.radius;
// 갈라지는 슛의 가짜 공: size 공의 몇 배, a 진하기, trail 꼬리, out 스러지기 시작해서 다 사라지는 비행의 몫. plain = 차는 사람 · 구경, fool = 막는 쪽이 사람
const FAKE_BALL = Object.freeze({ plain: { size: 0.6, a: 0.4, trail: false, out: [0.45, 0.72] }, fool: { size: 1, a: 1, trail: true, out: [0.62, 0.86] } });

/** 개체 종류 → 그리는 법. mesh: 만드는 모양, draw: 프레임마다 고리 · 줄기, trail: 꼬리 { len, w } */
export const ENT_LOOK = Object.freeze({
  wall: { mesh: 'wall' },
  saveWall: { mesh: 'wall' },
  clone: { mesh: 'body', trail: { len: 0.35, w: 0.12 } },
  decoy: { mesh: 'ghost' },
  mount: { mesh: 'summonOr:mount' },
  sweeper: { mesh: 'summonOr:sweeper', trail: { len: 0.5, w: 0.5 } },
  summonProp: { mesh: 'summonOr:cone' },
  splitBall: { mesh: 'ball', trail: { len: 0.6, w: 0.14 } },
  shock: { draw: 'shock' },
  freeze: { draw: 'trap' },
  pull: { draw: 'pull' },
  fissure: { draw: 'fissure' },
});
const LOOK_DEFAULT = { mesh: 'orb' };

const GEO = {};
function geo(name) {
  if (GEO[name]) return GEO[name];
  let g;
  if (name === 'box') g = new THREE.BoxGeometry(1, 1, 1);
  else if (name === 'sphere') g = new THREE.SphereGeometry(1, 16, 12);
  else if (name === 'body') g = new THREE.CylinderGeometry(0.3, 0.36, 1.3, 10).translate(0, 0.75, 0);
  else if (name === 'head') g = new THREE.SphereGeometry(0.22, 12, 10).translate(0, 1.6, 0);
  else g = new THREE.ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0);
  GEO[name] = g;
  return g;
}

const _pose = { s: 1, y: 0, fwd: 0, glow: 1 };

/** 카메라를 가리는 큰 개체(소환물 · 탈것 · 벽)는 비쳐 보이게 한다 — 필살기 샷이 소환물 안이나 뒤에 서도 시전자 · 공이 보이게 */
export const OCCLUDE = Object.freeze({
  kinds: ['summon', 'mount', 'wall'],
  alpha: 0.22,          // 가릴 때의 불투명도 배율
  inside: 0.9,          // 카메라가 반지름 × 이 안이면 가림
  ray: 0.8,             // 카메라 → 보는 점 선분이 중심에서 반지름 × 이 안을 지나면 가림
  speed: 8,             // 1/초, 바뀌는 빠르기
});
const _box = new THREE.Box3();
const _sph = new THREE.Sphere();
const _inv = new THREE.Matrix4();
const _c = new THREE.Vector3();
const _l = new THREE.Vector3();
const _p = new THREE.Vector3();
const _g = new THREE.Vector3();
const _dir = { x: 0, y: 0, z: 0 };
const _tip = new THREE.Vector3(), _tb = new THREE.Vector3(), _tq = new THREE.Quaternion();
const BLAST = { dir: _dir };
const HOOF = Object.freeze({ scale: 1.2, time: 'world' });
const _in = { back: 0, side: 0, k: 1 };
// 벽(wall · saveWall)은 길고 얇아 둘레 구가 맞지 않는다 — 6 m 성벽의 구 안에 격돌의 보는 점(공과 골키퍼 사이)이 들어가
// "주인공" 으로 잡혀 비치지 않았고, 옆 샷이 벽 끝에 서서 판이 화면 가운데를 덮었다. 그래서 벽은 자기 상자(+ 여유)로 잰다.
const WALL_TYPES = Object.freeze(['wall', 'saveWall']);
const WALL_MARGIN = Object.freeze({ wall: 0.1, saveWall: 1.0 });     // m — 선분이 상자에서 이만큼 안을 지나면 가림
// 수비 벽은 '무엇이 막았나'가 보여야 한다: 정말로 공을 가릴 때만, 절반쯤만 비친다 (PLAY3 2.8). 세이브의 벽은 카메라가 바로 뒤에 서므로 더 비친다 — 그래도 성벽인 줄은 알게
const WALL_ALPHA = Object.freeze({ wall: 0.6, saveWall: 0.42 });
// 세이브의 성벽은 그림만 골문 안쪽으로 물러선다 (m): 골키퍼와 공이 벽 앞에서 만나야 둘 다 보인다. 판정은 sim 의 자리 그대로다
const SAVE_WALL_BACK = 1.7;
// 화면을 막는 벽: 카메라에서 near m 안에 섰거나, 비행 카메라에서 공보다 앞에 있으면 거의 비친다(그 순간의 주인공은 날아가는 공이다).
// 공이나 내가 조종하는 선수가 벽 뒤에 있으면 behind 까지 비친다. 공이 벽에 닿는 순간(touch m 안)은 벽이 주인공이라 그대로 둔다
export const WALL_CLEAR = Object.freeze({ near: 8, screen: 0.13, behind: 0.4, touch: 2.2 });
/** 모델이 없는 탈것(타고 넘기)의 방석: 반지름 m, 옅은 빛 테두리의 배율, 준비 처음과 끝의 높이 m (탄 선수의 발은 animmap.js 의 MOUNT_LIFT 1.2) */
const CUSHION = Object.freeze({ size: [0.42, 0.11, 0.62], rim: 1.18, y: [0.12, 1.06] });
/** 쏘고 나면 제자리에서 반동하는 소환물: 날아가는 sweeper 는 포격 빛으로 그리고, 서 있던 것은 'fire' 로 붙잡는다 */
const FIRES = new Set(['grand_cannon']);
/** 모델이 있는 큰 소환물의 실제 몸 (개체 자리 기준 상자들) */
const SOLID = {
  turtle_ship: SHIP_BOXES,
  grand_cannon: [[-0.7, 0, -0.5, 0.7, 1.2, 1.0], [-0.26, 1.2, -1.2, 0.26, 1.75, 1.95]].map((b) => new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5]))),
};
/** 공을 뒤쫓는 동안의 몸 (서 있을 때와 모양이 다른 것: 깃대를 떠난 독수리 · 바위에서 뽑힌 검) */
const CHASE = {};
for (const id in STAGE) if (STAGE[id].chase) CHASE[id] = STAGE[id].chase.map((b) => new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])));
/** 속이 빈 큰 물건: 격돌 카메라가 속에 들면 그동안 그리지 않는다 (겹겹의 옅은 면이 화면을 뿌옇게 덮는다) */
const HOLLOW = {};
for (const id in STAGE) if (STAGE[id].hollow) HOLLOW[id] = STAGE[id].hollow.map(([r, y0, y1]) => new THREE.Box3(new THREE.Vector3(-r, y0, -r), new THREE.Vector3(r, y1, r)));
for (const id in STAGE) if (STAGE[id].solid) SOLID[id] = STAGE[id].solid.map((b) => new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])));
const HIDE_SUMMON = new Set(['ramesses_colossus']);     // 수비 필살기의 그림이 대신하는 소환물
/** 수비 필살기의 그림(defensefx.js)이 놓고 움직이는 도형을 진짜 모델의 조각으로 바꾼다: 기술 → [도형 이름, 소환물, 노드, 배율] */
const REAL_PART = Object.freeze({ colossus_step: ['foot', 'ramesses_colossus', 'foot', 1.75], queens_chariot: ['wheel', 'war_chariot', 'wheel_l', 1.9] });
/** 진짜 소환물이 같은 자리에 서므로 뺄 대역 도형: 기술 → [도형 이름, 소환물]. 모델을 받지 못했으면 대역이 그대로 남는다 */
const REAL_OVER = Object.freeze({ great_wall_save: ['rampart', 'great_wall'], eternal_pyramid: ['pyramid', 'great_pyramid'] });

/**
 * 개체(중심 c, 반지름 r)가 카메라 cam 에서 보는 점 look 까지를 가리는가.
 * 카메라가 안에 있으면 가린다. 보는 점이 안에 있으면(그 개체가 주인공) 가리지 않는다. 아니면 선분이 가까이 지나면 가린다.
 */
export function occludes(cam, look, cx, cy, cz, r) {
  const ix = cam.x - cx, iy = cam.y - cy, iz = cam.z - cz;
  if (ix * ix + iy * iy + iz * iz < r * r * OCCLUDE.inside * OCCLUDE.inside) return true;
  if (!look) return false;
  const lx = look.x - cx, ly = look.y - cy, lz = look.z - cz;
  if (lx * lx + ly * ly + lz * lz < r * r) return false;
  const dx = look.x - cam.x, dy = look.y - cam.y, dz = look.z - cam.z;
  const L2 = dx * dx + dy * dy + dz * dz;
  if (L2 < 1e-6) return false;
  const t = clamp(-(ix * dx + iy * dy + iz * dz) / L2, 0, 1);
  const px = ix + dx * t, py = iy + dy * t, pz = iz + dz * t;
  const rr = r * OCCLUDE.ray;
  return px * px + py * py + pz * pz < rr * rr;
}

/** 카메라 → 보는 점 선분이 o 의 지역 상자 lb (+ margin m)를 지나는가. 카메라가 상자 안이어도 true */
export function segHitsBox(o, lb, cam, look, margin) {
  // matrixWorld 는 그릴 때(renderer.render)에만 새로 계산된다 — 그리지 않는 틱(__hk.stepUntil 의 silent 프레임)에서는 만든 때의
  // 행렬로 재서 벽이 끝내 비치지 않았다(shot 프리셋의 great_wall_save 격돌 컷이 성벽 판으로 덮임). 여기서 직접 새로 계산한다
  o.updateWorldMatrix(true, false);
  _inv.copy(o.matrixWorld).invert();
  _c.copy(cam).applyMatrix4(_inv);
  _l.copy(look || cam).applyMatrix4(_inv);
  const s = o.scale;
  const mx = margin / (Math.abs(s.x) || 1), my = margin / (Math.abs(s.y) || 1), mz = margin / (Math.abs(s.z) || 1);
  const lo = [lb.min.x - mx, lb.min.y - my, lb.min.z - mz], hi = [lb.max.x + mx, lb.max.y + my, lb.max.z + mz];
  const p = [_c.x, _c.y, _c.z], d = [_l.x - _c.x, _l.y - _c.y, _l.z - _c.z];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (p[i] < lo[i] || p[i] > hi[i]) return false; continue; }
    let a = (lo[i] - p[i]) / d[i], b = (hi[i] - p[i]) / d[i];
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return true;
}

/** 점 p 에서 o 의 지역 상자 lb 까지의 거리(m). 안이면 0. updateWorldMatrix 는 segHitsBox 와 같은 까닭으로 직접 부른다 */
function boxDist(o, lb, p) {
  o.updateWorldMatrix(true, false);
  _inv.copy(o.matrixWorld).invert();
  _c.copy(p).applyMatrix4(_inv);
  const s = o.scale;
  const dx = Math.max(lb.min.x - _c.x, 0, _c.x - lb.max.x) * Math.abs(s.x || 1), dy = Math.max(lb.min.y - _c.y, 0, _c.y - lb.max.y) * Math.abs(s.y || 1), dz = Math.max(lb.min.z - _c.z, 0, _c.z - lb.max.z) * Math.abs(s.z || 1);
  return Math.hypot(dx, dy, dz);
}

/** 등장 물보라 · 먼지의 자리: 몸의 반너비 · 반길이 · 뒤로 물린 만큼 (m). color null = 그 바닥의 먼지 색 */
const HULL_PUFF = { turtle_ship: { wide: 1.7, long: 3.6, back: SHIP_BACK, color: '#DDF1FA' }, grand_cannon: { wide: 1.1, long: 1.7, back: 0, color: null } };

const castShadow = (o) => { if (o.isMesh && !(o.material.isMeshBasicMaterial)) ownDepth(o).castShadow = true; };

/** 원본의 노드 하나를 그 원점(축)에 놓인 모습으로 떼어 낸다 → { obj, mats } | null. 재질은 이 조각만의 것 */
function realPart(tpl, [, , name, k]) {
  const node = tpl.getObjectByName(name);
  if (!node) return null;
  const obj = node.clone(true), mats = [];
  obj.position.set(0, 0, 0); obj.scale.setScalar(k);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone(); o.material.transparent = true; o.material.depthWrite = true;
    mats.push(o.material);
  });
  return { obj, mats };
}

/** 칼빛의 세 겹 [폭 m, 색의 몫, 흰빛의 몫] */
const SLASH = [[0.5, 0.3, 0], [0.34, 0.35, 0.1], [0.13, 0.2, 0.9]];

export class EntViews {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'fx-ents';
    this.shelf = new THREE.Group(); this.shelf.visible = false;      // 경기에 나올 도형 (index.js 가 장면에 넣는다): 숨겨 두면 warmup.js 의 fill 이 꼭짓점을 막 뒤에서 올린다
    const stock = new THREE.MeshBasicMaterial();
    for (const k of ['box', 'sphere', 'body', 'head', 'cone']) this.shelf.add(new THREE.Mesh(geo(k), stock));
    this.views = new Map();
    this.mark = 0;
    this.templates = null;            // 소환물 GLB 원본 (Fx.load 가 채운다)
    this.time = 0;
    this.spare = [];                  // 방금 사라진 것들의 재질: 새 모습이 한 번 그려진 뒤(다음 sync)에 치운다 — 나타난 배가 돌격하는 배로 바뀌는 순간에 셰이더를 다시 짜지 않게
    this.dt = 0;
    this.players = null;
    this.cam = new THREE.Vector3();   // 지난 프레임의 카메라
    this.warmed = [];                 // 셰이더를 미리 짜 둔 소환물 (첫 프레임에만 땅속에 그린다)
    this.warmShow = 0;
    this.ready = false;               // warm 이 할 일을 막 뒤에서 미리 끝냈다 (prepare)
    this.shadows = false;             // 이 화질이 그림자를 그리는가. 아니면 바닥에 옅은 그늘을 깐다
    this.alpha = 1;
  }

  /**
   * 경기 첫 프레임: 이 경기에 나올 소환물의 그림을 화질에 맞춰 줄여 GPU 에 올리고 셰이더를 짜 둔다 (컷인 도중에 끊기지 않게 — 17.3절).
   * 낮은 화질도 모두 미리 짠다. 나타날 때마다 새로 짜고 사라질 때 버려서, 같은 소환이 올 때마다 멈칫했다
   */
  warm(stage, quality) {
    if (!this.ready) for (const job of this._warmJobs(stage, quality)) void job;
    this.ready = false;
    if (!this.templates || !this.templates.size || !stage) return;
    // 한 번, 땅속에 아주 작게 진짜로 그린다: 그림 칩은 처음 그릴 때에야 셰이더를 마저 짜고 꼭짓점을 받는다
    for (const o of this.warmed) this.group.add(o.obj);
    if (this.warmed.length) this.warmShow = 2;
  }

  /** 막 뒤에서: 같은 일을 하나씩, 사이사이 숨을 쉬며 (scenes/match.js 의 prepare) */
  async prepare(stage, quality) {
    this.ready = false;
    for (const job of this._warmJobs(stage, quality)) { void job; await breathe(); }
    this.ready = true;
  }

  * _warmJobs(stage, quality) {
    if (!this.templates || !this.templates.size || !stage) return;
    const max = (quality && quality.textureMaxSize) || 2048, r = stage.renderer;
    this.shadows = !!(quality && quality.shadows);
    for (const t of fitSummons(this.templates, max)) { try { r.initTexture(t); } catch { /* 처음 그릴 때 올린다 */ } yield; }
    const old = this.warmed;              // 앞 경기의 것은 새 것을 다 짠 뒤에 치운다: 먼저 치우면 같은 셰이더를 또 짠다
    this.warmed = [];
    if (typeof stage.precompile === 'function') yield* this._warmAll(stage, max);
    for (const o of old) { this.group.remove(o.obj); if (o.rig && o.rig.free) o.rig.free(); for (const mat of o.mats) mat.dispose(); }
  }

  * _warmAll(stage, max) {
    for (const o of this.shelf.children.splice(5)) for (const m of o.userData.mats) m.dispose();
    for (const R of Object.values(REAL_PART)) {
      const tpl = this.templates.get(R[1]), part = tpl && realPart(tpl, R);
      if (!part) continue;
      part.obj.userData = { prewarm: true, mats: part.mats };      // 셰이더도 미리: 재질을 들고 있는 동안 산다
      this.shelf.add(part.obj); stage.precompile(part.obj);
    }
    for (const [id, tpl] of this.templates) {
      if (!tpl) continue;
      const o = buildSummon(id, '#FFFFFF', '#FFFFFF', this.templates);
      if (this.shadows) o.obj.traverse(castShadow);
      stage.precompile(o.obj);
      o.obj.position.y = -40; o.obj.scale.setScalar(0.01);
      o.obj.traverse((q) => { q.frustumCulled = false; });
      this.warmed.push(o);                 // 재질을 치우면 짠 프로그램도 같이 사라진다: 다음 경기까지 들고 있는다
      yield;
    }
  }

  _make(e, m) {
    const c = specialColors(e.specialId, e.element);
    const team = m.teams && m.teams[e.team];
    const look = ENT_LOOK[e.type] || LOOK_DEFAULT;
    const v = {
      id: e.id, type: e.type, e, look, obj: null, inner: null, mats: [], c1: col(c.c1), c2: col(c.c2), mark: 0,
      // sweeper 의 act 사건은 이 모습이 생기기 전에 온다: 처음부터 act
      stage: e.summon ? (e.type === 'sweeper' ? 'act' : 'appear') : null, st: 0, dying: -1, run: -1, side: 0, shell: false, puffT: 0, hoof: 1e9, dust: false, dx: 0, dz: 0, alpha: 1, x: e.x, y: e.y || 0, z: e.z, yaw: e.yaw || 0,
      trail: look.trail ? new Trail(24) : null,
    };
    if (v.trail) v.trail.style(look.trail.len, look.trail.w, c.c1, c.c2, true, 0.2);
    // 늘 transparent: 비칠 때(_occlusion) 바꾸면 경기 도중에 셰이더를 새로 짠다
    const basic = (color, opacity, additive) => {
      const mat = flatMat({ color, opacity, depthWrite: !additive && opacity >= 1, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive });      // 바닥 표시들과 같은 셰이더 (flat.js): 분신이 나올 때 새로 짜지 않는다
      v.mats.push(mat);
      return mat;
    };
    const lambert = (color, opacity) => {
      const mat = new THREE.MeshLambertMaterial({ map: whiteMap(), color, transparent: true, opacity, depthWrite: opacity >= 1 });      // 흰 점 = 공의 줄무늬 껍질과 같은 셰이더: 경기 도중에 새로 짜지 않는다
      v.mats.push(mat);
      return mat;
    };
    if (!look.mesh) return v;
    let obj;
    let kind = look.mesh;
    const real = !!(e.summon && this.templates && this.templates.get(e.summon)), stg = real ? STAGE[e.summon] || null : null;
    if (kind.startsWith('summonOr:')) kind = e.summon && !(e.type === 'sweeper' && this._fires(e.summon)) ? 'summon' : kind.slice(9);
    if (stg && e.type === 'sweeper' && !stg.sweep) {      // 서 있는 소환물이 보내는 힘 (햇살 · 칼빛): 모델 없이 빛줄기로만 그린다
      v.kind = 'strike'; v.stg = stg; v.role = 'sweep'; v.trail = null;
      this._start(v, e);
      return v;
    }
    if ((e.type === 'wall' || e.type === 'saveWall') && e.summon) kind = 'summon';
    switch (kind) {
      case 'wall': {
        // 방벽 (PLAY3_SPEC 2.8): 필살기마다의 모습을 진짜 크기로 짓는다 (walls.js). 6틱에 솟고, 사라질 때 부서진다
        v.wall = buildWall(e.specialId, e.sx || 7, e.sy || 3.2, c.c1, c.c2);
        v.wt = 0;
        v.wall.grow = 1;
        obj = v.wall.obj;
        break;
      }
      case 'body': case 'ghost': {
        const tc = team ? team.colors.primary : '#FFFFFF';
        const op = kind === 'ghost' ? 0.38 : 0.85;
        obj = new THREE.Group();
        obj.add(new THREE.Mesh(geo('body'), lambert(tc, op)), new THREE.Mesh(geo('head'), lambert('#F0D2B4', op)));
        obj.add(new THREE.Mesh(geo('body'), basic(v.c1, 0.25, true)));
        obj.children[2].scale.set(1.25, 1.05, 1.25);
        break;
      }
      case 'summon': {
        obj = new THREE.Group();
        if (e.summon === 'turtle_ship' && !(this.templates && this.templates.get(e.summon))) {      // 모델이 들어오기 전의 거북선
          v.prop = buildShip();
          v.inner = v.prop.obj;
          obj.add(v.inner);
          break;
        }
        const s = buildSummon(e.summon, c.c1, c.c2, this.templates, { team: team && team.colors ? team.colors.primary : undefined, specialId: e.specialId });
        v.rig = s.rig || null;
        v.act = v.rig ? SUMMON_ACT[e.summon] || null : null;
        obj.add(s.obj);
        v.inner = s.obj;
        if (v.rig && e.summon === 'turtle_ship') s.obj.position.z = -SHIP_BACK;      // 대역의 배와 같은 자리: 공이 늘 용의 입 앞에 (ship.js)
        for (const mat of s.mats) v.mats.push(mat);
        if (this.shadows) s.obj.traverse(castShadow);
        if (stg && v.rig) {
          v.stg = stg;
          v.role = e.type === 'sweeper' ? 'sweep' : e.type === 'mount' && stg.mount ? 'mount' : 'prop';
          this._start(v, e);
        }
        break;
      }
      case 'mount':      // 모델이 없는 탈것: 발밑의 비치는 방석 (공은 비쳐 보인다). 도형은 선반의 것이다
        obj = new THREE.Group();
        obj.add(new THREE.Mesh(geo('sphere'), lambert(v.c1, 0.5)), new THREE.Mesh(geo('sphere'), basic(v.c1, 0.2, true)));
        obj.children[0].scale.set(...CUSHION.size); obj.children[1].scale.set(...CUSHION.size).multiplyScalar(CUSHION.rim);
        break;
      case 'ball': obj = new THREE.Mesh(geo('sphere'), lambert('#FFFFFF', 1)); if (e.data && e.data.real) { obj.visible = false; v.trail = null; } break;      // 진짜 자리에는 진짜 공이 날고 있다: 겹쳐 그리지 않는다
      case 'sweeper':
        // 대포가 쏜 것: 붉게 단 쇠공 (불꽃 · 연기는 draw 가 낸다). 그 밖의 쓸고 가는 것은 옅은 빛 덩이
        v.shell = this._fires(e.summon);
        obj = new THREE.Mesh(geo('sphere'), v.shell ? lambert('#33241C', 1) : basic(v.c1, OVER_PLAYERS, false));
        if (v.shell) { v.trail.style(0.3, 0.22, c.c1, c.c2, true, 0.2); obj.castShadow = true; }
        break;
      case 'cone': obj = new THREE.Mesh(geo('cone'), lambert(v.c1, 1)); break;
      default: obj = new THREE.Mesh(geo('sphere'), basic(v.c1, 1, true));
    }
    obj.name = 'ent-' + e.type;
    v.kind = kind;
    v.obj = obj;
    v.fade = 1;
    v.base = null;
    if (OCCLUDE.kinds.includes(kind)) {
      obj.updateMatrixWorld(true);
      _box.setFromObject(obj).getBoundingSphere(_sph);
      v.bs = { y: _sph.center.y, r: Math.max(0.5, _sph.radius) };
      if (v.rig && !v.stg) v.foot = [(_box.max.x - _box.min.x) * 0.4, (_box.max.z - _box.min.z) * 0.42, (_box.max.z + _box.min.z) / 2];      // 그늘의 반지름과 가운데
      if (v.wall) { _box.min.set(-(e.sx || 7) / 2, 0, -0.5); _box.max.set((e.sx || 7) / 2, e.sy || 3.2, 0.5); v.wall.grow = 0; }
      v.lbox = WALL_TYPES.includes(e.type) ? _box.clone().applyMatrix4(_inv.copy(obj.matrixWorld).invert()) : null;
    }
    this.group.add(obj);
    return v;
  }

  /** 연출표(summonstage.js)를 따르는 소환물의 첫 준비: 시계 · 놓기 · 달린 거리의 시작점 */
  _start(v, e) {
    v.c = { u: 0, s: 0, W: 1, h: -1, q: 0, d: 0, out: 0, time: this.time, dt: 0, speed: 0, run: 0 };
    v.o = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: 1, a: 1, glow: -1, shade: null, tip: null, lead: null, plough: null, ray: null, side: 0, gust: false };
    v.age = 0; v.hT = 0; v.saw = false; v.done = new Set(); v.cues = []; v.fresh = true; v.ma = 1;
    v.cue = (name, x, y, z, k = 1) => {
      if (v.done.has(name)) return;
      v.done.add(name);
      if (!v.fresh && v.cues.length < 16) v.cues.push([name, x, y, z, k]);        // 도중부터 보는 다시보기에서는 지난 일을 한꺼번에 터뜨리지 않는다
    };
    if (e.type !== 'sweeper') return;
    const vx = (e.data && e.data.vx) || 0, vz = (e.data && e.data.vz) || 0, V = Math.hypot(vx, vz);
    v.V = V || 24;
    v.ox = e.x - (vx * (e.t || 0)) / 60; v.oz = e.z - (vz * (e.t || 0)) / 60;
  }

  /** 모델이 있는 포격 소환물인가 (대역 도형은 예전대로 함께 날아간다) */
  _fires(summon) { return FIRES.has(summon) && !!(this.templates && this.templates.get(summon)); }

  /** 공을 보낸 뒤에도 제자리에 남는 소환물인가 (대포 · 바위 · 깃대 · 매듭 · 거상) */
  _stays(summon) { return this._fires(summon) || !!(STAGE[summon] && STAGE[summon].hold && this.templates && this.templates.get(summon)); }

  /** 같은 주인 · 같은 소환물의 sweeper 가 떠났다: 서 있던 것을 갈아 낸다 */
  _swept(v, ents) { return v.type === 'summonProp' && ents.some((q) => q.type === 'sweeper' && q.summon === v.e.summon && q.owner === v.e.owner); }

  /** 소환물이 나타나는 자리: 말은 부른 선수의 발밑이 아니라 그가 뛰어오를 옆줄의 뒤에서 달려온다 (먼지가 거기서 인다) → out {x, z} */
  startOf(ev, m, cam, out) {
    out.x = ev.x; out.z = ev.z;
    const e = m && m.ents ? m.ents.find((q) => q.id === ev.ent) : null, p = e && e.type === 'mount' && e.data ? m.players[e.data.rider] : null;
    const spot = this.templates && this.templates.get(ev.summon) && STAGE[ev.summon] ? STAGE[ev.summon].spot : null;
    if (spot) {                                   // 연출이 있는 소환물: 영웅 둘레에 정해 둔 자리
      const s = Math.sin(ev.yaw || 0), c = Math.cos(ev.yaw || 0), f = spot[1] + STAGE[ev.summon].back;
      out.x += s * f + c * spot[0]; out.z += c * f - s * spot[0];
      return out;
    }
    if (!p || !p.act || !(this.templates && this.templates.get(e.summon)) || e.summon !== 'war_horse') return out;
    rideIn(0, p.act.windup || 1, _in);
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), l = _in.side * rideSide(cam, p.x, p.z, p.yaw);
    out.x -= fx * _in.back - fz * l; out.z -= fz * _in.back + fx * l;
    return out;
  }

  /** 모델이 있는 큰 소환물의 등장 먼지 자리 | null (index.js _hullPuff) */
  hullOf(id) { return (this.templates && this.templates.get(id) && HULL_PUFF[id]) || null; }

  /** summon 사건: 그 개체 모습의 단계를 바꾼다 (등장 · 행동 · 퇴장) */
  onSummon(ev) {
    const v = ev.ent >= 0 ? this.views.get(ev.ent) : null;
    if (v && (ev.stage === 'appear' || ev.stage === 'act' || ev.stage === 'leave')) { v.stage = ev.stage; v.st = 0; }
  }

  /**
   * 사람이 탄 말: 자리 · 걸음을 탄 선수의 상태 시계에서 얻는다 (ride.js — 탄 몸은 chars/motion.js 가 같은 값으로 앉힌다).
   * 준비 동안은 뒤의 옆줄(카메라에서 먼 쪽)에서 달려와 뛰어오른 선수 밑으로 들어온다. 탄 선수를 모르면 false (개체 자리 그대로)
   */
  _ridden(v, alpha) {
    const e = v.e, p = this.players && e.data && e.data.rider >= 0 ? this.players[e.data.rider] : null, a = p && p.act;
    if (!p || p.state !== 'special' || !a || a.archetype !== 'ride') return false;
    const s = Math.max(0, p.stateTick - (1 - alpha) * (p.ts ?? 1)), W = Math.max(1, a.windup || 1);
    const tp = p.tp, x = tp ? p.x : p.px + (p.x - p.px) * alpha, z = tp ? p.z : p.pz + (p.z - p.pz) * alpha;
    v.yaw = p.yaw;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    if (!v.side) v.side = rideSide(this.cam, x, z, v.yaw);
    rideIn(s, W, _in);
    const f = RIDE.ahead - _in.back, l = _in.side * v.side;
    v.x = x + fx * f + fz * l; v.y = 0; v.z = z + fz * f - fx * l;
    v.alpha = _in.k;
    v.u = rideGait(s, W);
    v.rig.gait(v.u, s > W - 1);
    // 발굽이 딛는 때마다 흙먼지 (draw 가 낸다): 한 걸음에 뒷발 · 앞발 두 번. 되감기(다시보기) · 멈춤에는 나지 않는다
    const n = Math.floor(v.u * 2);
    if (n > v.hoof && s >= 1) { v.dust = true; v.dx = v.x + fx * (n & 1 ? 0.5 : -0.7); v.dz = v.z + fz * (n & 1 ? 0.5 : -0.7); }
    v.hoof = n;
    return true;
  }

  /** 내린 뒤의 말: 달리던 대로 앞으로 나가며 옆으로 비켜 사라진다 (세계 시간 — 히트스톱에는 멈춘다) */
  _runOn(v, dt) {
    const R = RIDE.run;
    v.run += dt;
    const t = v.run, yaw = v.yaw + v.side * R.veer * Math.min(1, t / R.sec) ** 1.5;      // 카메라에서 먼 쪽(side)으로 돈다
    v.rotY = yaw;
    v.x += Math.sin(yaw) * RIDE.speed * dt; v.z += Math.cos(yaw) * RIDE.speed * dt;
    v.u += (dt * RIDE.speed) / RIDE.stride;
    v.rig.gait(v.u);
    v.alpha = 1 - clamp((t - R.fade[0]) / (R.fade[1] - R.fade[0]), 0, 1);
  }

  /** 연출표의 시계: 부른 선수의 상태 시계에서 (히트스톱 · 슬로 · 다시보기에서 함께 멈춘다). 그의 상태를 모르면 나타난 뒤 흐른 시간으로 */
  _clock(v, alpha) {
    const c = v.c, e = v.e, p = this.players ? this.players[e.owner] : null, a = p && p.act;
    c.time = this.time; c.dt = this.dt; c.speed = v.spd || 0;
    if (v.role === 'sweep') { c.d = (v.x - v.ox) * Math.sin(v.yaw) + (v.z - v.oz) * Math.cos(v.yaw); c.q = Math.max(0, c.d / v.V); c.u = 1; c.h = c.q; c.out = v.stage === 'leave' ? clamp(v.st / this._leaveSec(v), 0, 1) : 0; return c; }
    if (v.stage === 'fire') { c.u = 1; c.h = v.st; return c; }
    if (v.dying >= 0) { c.out = v.run >= 0 ? clamp(v.run / RUN_OUT, 0, 1) : clamp(v.st / this._leaveSec(v), 0, 1); return c; }
    if (p && p.state === 'special' && a && a.id === e.specialId) {
      v.saw = true;
      c.W = Math.max(1, a.windup || 1) / 60; c.s = Math.max(0, p.stateTick - (1 - alpha) * (p.ts ?? 1)) / 60;
    } else if (v.saw) c.s = Math.max(c.s, c.W);
    else { c.W = 0.6; c.s = v.age; }
    c.u = clamp(c.s / c.W, 0, 1);
    c.h = c.u >= 1 ? v.hT : -1;
    c.run = (c.s - c.W) * (v.role === 'mount' ? RIDE.speed : BALANCE.special.defense.rush.speed);
    return c;
  }

  _leaveSec(v) { return (v.stg && v.stg.leave) || SUMMON_MOTION.leave.sec; }

  /** 연출표대로 놓는다: 영웅의 자리(H)를 기준으로 */
  _staged(v, alpha) {
    const c = this._clock(v, alpha), o = v.o, g = v.stg, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    o.x = o.y = o.z = o.yaw = o.pitch = o.roll = 0; o.s = o.a = 1; o.glow = -1; o.tip = o.lead = o.plough = o.ray = null; o.side = 0; o.gust = false;
    if (v.kind === 'strike') { v.hx = v.ox + fx * g.back; v.hz = v.oz + fz * g.back; return; }
    const n = v.rig.nodes, back = v.run >= 0 || v.role === 'mount' ? 0 : g.back;
    if (v.run >= 0) g.run(n, c, o, v.cue); else g[v.role](n, c, o, v.cue);
    v.fresh = false;
    const bx = v.role === 'sweep' ? v.ox : v.x, bz = v.role === 'sweep' ? v.oz : v.z;
    v.hx = bx + fx * back; v.hz = bz + fz * back;
    v.obj.position.set(v.hx + fx * o.z + fz * o.x, (v.y || 0) + o.y, v.hz + fz * o.z - fx * o.x);
    v.obj.rotation.set(o.pitch, v.yaw + o.yaw, o.roll, 'YXZ');
    v.obj.scale.setScalar(Math.max(1e-3, o.s));
    if (o.glow >= 0) v.rig.glow(o.glow);
  }

  /** 탄 선수의 자리 (타고 있는 동안) → 알 수 있었는가 */
  _under(v, alpha) {
    const e = v.e, p = this.players && e.data && e.data.rider >= 0 ? this.players[e.data.rider] : null;
    if (!p || p.state !== 'special' || !p.act || p.act.archetype !== 'ride') return false;
    v.x = p.tp ? p.x : p.px + (p.x - p.px) * alpha; v.z = p.tp ? p.z : p.pz + (p.z - p.pz) * alpha; v.y = 0; v.yaw = p.yaw;
    return true;
  }

  _place(v, alpha) {
    const o = v.obj;
    const e = v.e;
    if (v.stg) {
      if (v.dying < 0 && !(v.role === 'mount' && this._under(v, alpha))) {
        const px = e.px ?? e.x, pz = e.pz ?? e.z;
        v.x = px + (e.x - px) * alpha; v.y = v.type === 'saveWall' ? 0 : e.y || 0; v.z = pz + (e.z - pz) * alpha; v.yaw = e.yaw || 0;
        if (v.type === 'saveWall') { v.x -= Math.sin(v.yaw) * SAVE_WALL_BACK; v.z -= Math.cos(v.yaw) * SAVE_WALL_BACK; }
      }
      this._staged(v, alpha);
      return;
    }
    if (v.rig && v.type === 'mount' && (v.dying >= 0 ? v.run >= 0 : this._ridden(v, alpha))) {
      o.position.set(v.x, 0, v.z);
      o.rotation.y = v.dying >= 0 ? v.rotY : v.yaw;
      o.scale.setScalar(1);
      v.ridden = true;
      return;
    }
    if (v.dying < 0) {
      const px = e.px ?? e.x, py = e.py ?? e.y, pz = e.pz ?? e.z;
      v.x = px + (e.x - px) * alpha; v.y = (py || 0) + ((e.y || 0) - (py || 0)) * alpha; v.z = pz + (e.z - pz) * alpha;
      v.yaw = e.yaw || 0;
    }
    if (!o) return;
    const x = v.x, y = v.y, z = v.z;
    o.rotation.y = v.yaw;
    const sx = e.sx || 1, sy = e.sy || 1, sz = e.sz || 1;
    switch (v.kind) {
      case 'wall': o.position.set(x, Math.max(0, y - (v.type === 'saveWall' ? sy * 0.5 : 0)), z); break;
      case 'body': case 'ghost': o.position.set(x, y, z); o.scale.setScalar(1); break;
      case 'summon': {
        summonPose(v.stage, v.st, _pose, v.act);
        const f = _pose.fwd + (v.act && v.act.ahead ? v.act.ahead : 0);
        o.position.set(x + Math.sin(v.yaw) * f, y + _pose.y, z + Math.cos(v.yaw) * f);
        o.scale.setScalar(_pose.s);
        break;
      }
      case 'mount': {      // 준비 동안 바닥에서 발밑까지 부풀며 떠오른다 (탄 선수의 상태 시계)
        const p = this.players && e.data && e.data.rider >= 0 ? this.players[e.data.rider] : null, a = p && p.state === 'special' && p.act;
        const u = a && a.stage === 'windup' ? clamp((p.stateTick - (1 - alpha) * (p.ts ?? 1)) / Math.max(1, a.windup || 1), 0, 1) : 1;
        o.position.set(x, y + CUSHION.y[0] + (CUSHION.y[1] - CUSHION.y[0]) * u, z); o.scale.setScalar(0.3 + 0.7 * u);
        break;
      }
      case 'ball': o.position.set(x, y, z); this._fakeBall(v); break;
      case 'sweeper': o.position.set(x, y + (v.shell ? 1.0 : 0.7), z); o.scale.setScalar(v.shell ? 0.27 : 0.7); break;
      case 'cone': o.position.set(x, y, z); o.scale.set(sx, sy, sz); break;
      default: o.position.set(x, y + 0.5, z); o.scale.setScalar(clamp(sx, 0.25, 1.2));
    }
  }

  /**
   * 갈라지는 슛의 가짜 공. 속여야 할 사람이 막는 쪽일 때만 진짜와 같은 크기와 꼬리로 난다.
   * 차는 쪽이나 구경하는 사람에게는 작고 비치는 그림자 공이다: 눈이 진짜를 따라가야 한다. 어느 쪽이든 골키퍼를 만나기 앞에서 스러진다.
   */
  _fakeBall(v) {
    if (!v.obj || (v.e.data && v.e.data.real)) return;
    const S = this.fool ? FAKE_BALL.fool : FAKE_BALL.plain, u = clamp((this.splitU - S.out[0]) / (S.out[1] - S.out[0]), 0, 1), a = S.a * (1 - u * u * (3 - 2 * u));
    v.obj.scale.setScalar(BALL_R * S.size * (1 - 0.4 * u));
    v.obj.visible = a > 0.03;
    v.mats[0].opacity = a; v.mats[0].depthWrite = a >= 1;
    v.faint = !S.trail || a < 0.5;
  }

  sync(m, alpha) {
    this._spent();
    const ents = m.ents || [];
    this.players = m.players;
    const sp = m.ball && m.ball.sp, foe = sp && m.players[sp.by] ? m.teams[1 - m.players[sp.by].team] : null;
    this.splitU = sp && sp.dur > 0 ? sp.t / sp.dur : 1;                                     // 갈라진 공이 간 몫
    this.fool = !!(foe && foe.human >= 0);                                                 // 막는 쪽이 사람이다: 가짜도 진짜처럼
    const mark = ++this.mark;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      let v = this.views.get(e.id);
      if (!v || v.type !== e.type || v.dying >= 0) { if (v) this._drop(v); v = this._make(e, m); this.views.set(e.id, v); }
      v.e = e;
      v.mark = mark;
      this._place(v, alpha);
    }
    for (const [id, v] of this.views) {
      if (v.mark === mark) continue;
      // 소환물은 퇴장 곡선을 마저 보인다
      if ((v.kind === 'summon' || v.kind === 'strike') && v.dying < 0) {
        const swept = this._swept(v, ents);
        if (swept && !this._stays(v.e.summon)) { this._drop(v); this.views.delete(id); continue; }      // 거북선: 같은 배가 돌격한다 — 두 척이 보이지 않게
        v.dying = 0;
        if (v.ridden) { v.run = 0; v.rotY = v.yaw; v.u = v.u || 0; }                                                    // 탔던 말: 주인을 내려 주고 달려 나간다
        if (v.stg && v.stg.runs) v.run = 0;                                                                            // 전차 · 날틀: 앞으로 달려(날아) 나간다
        if (swept) { v.stage = 'fire'; v.st = 0; v.blast = this._fires(v.e.summon); }                                                      // 대포: 쏘고 제자리에서 반동한 뒤 퇴장
        else if (v.stage !== 'leave') { v.stage = 'leave'; v.st = 0; }
      }
      if (v.stage === 'fire') {
        if (v.st >= (v.stg ? v.stg.hold : v.act && v.act.hold ? v.act.hold : 0.85)) { v.stage = 'leave'; v.st = 0; }
        this._place(v, alpha); continue;
      }
      if (v.wall && v.dying < 0) v.dying = 0;                       // 방벽: 조각이 흩어지는 동안
      if (v.wall && v.dying < WALL_MOTION.shatter) { this._place(v, alpha); continue; }
      if (!v.wall && v.dying >= 0 && (v.run >= 0 ? v.run < (v.stg ? RUN_OUT : RIDE.run.sec) : v.st < this._leaveSec(v))) { this._place(v, alpha); continue; }
      this._drop(v);
      this.views.delete(id);
    }
  }

  /** 시간 (실제 시간 rdt — 소환물의 등장 · 행동 · 퇴장, 세계 시간 wdt — 주인을 내려 준 말, wtime — 꼬리) */
  tick(rdt, wdt = rdt) {
    this.time += rdt;
    this.dt = rdt;
    for (const v of this.views.values()) {
      if (v.stage) v.st += rdt;
      if (v.stg) {
        v.age += wdt;
        if (v.c.u >= 1) v.hT += rdt;
        const go = v.role === 'mount' ? RIDE.speed : v.role === 'sweep' ? 0.6 * v.V : BALANCE.special.defense.rush.speed;
        if (v.run >= 0) { v.run += wdt; v.c.run += go * wdt; }
        if (v.dying >= 0 && (v.run >= 0 || v.role === 'sweep')) { v.x += Math.sin(v.yaw) * go * wdt; v.z += Math.cos(v.yaw) * go * wdt; }      // 떠나는 동안에도 가던 길을 간다
        continue;
      }
      if (v.rig) {
        // 바닥을 가는 빠르기 (m/s): 이번 틱에 옮겨진 거리. 사라지는 중이면 서 있다
        const e = v.e, go = v.dying < 0 ? Math.hypot(e.x - (e.px ?? e.x), e.z - (e.pz ?? e.z)) * 60 : 0;
        v.spd = (v.spd || 0) + (go - (v.spd || 0)) * Math.min(1, rdt * 12);
        v.rig.tick(rdt, v.stage, v.st, v.spd);
        if (v.run >= 0) this._runOn(v, wdt);
      }
      if (!v.wall) continue;
      v.wt += rdt;
      v.wall.grow = v.wt / WALL_MOTION.rise;
      if (v.dying >= 0) { v.dying += rdt; v.wall.brk = v.dying; v.wall.alpha = v.fade * Math.min(1, 2 - (2 * v.dying) / WALL_MOTION.shatter); }
    }
  }

  /** 고리 · 줄기로 바로 그리는 개체와 꼬리 (update 안, 풀을 비운 뒤) */
  draw(fx, m, alpha, wtime) {
    const cam = this.cam.copy(fx._cam);
    if (this.warmShow > 0 && --this.warmShow === 0) for (const o of this.warmed) this.group.remove(o.obj);
    const director = fx.ctx && fx.ctx.camera;
    const look = director && director.target && director.target.isVector3 ? director.target : null;
    const k = Math.min(1, this.dt * OCCLUDE.speed);
    if (fx.defense) this._realParts(fx.defense);
    for (const v of this.views.values()) {
      const e = v.e;
      if (v.stg) { this._drawStaged(v, fx, m, cam, k, wtime, director && director.shot === 'flight', look); continue; }
      // 거상 전체를 세우면 원 안의 상대가 다 가린다 (7 m). 내려찍는 발은 defensefx.js 가 상대 위에 그린다
      if (v.obj && v.obj.visible && HIDE_SUMMON.has(e.summon) && fx.defense && fx.defense.owns(e)) v.obj.visible = false;
      if (!this.shadows && v.foot) this._blob(v, v.obj, v.obj.visible && v.fade > 0.3 && v.obj.position.y > -1, v.foot[2], v.foot, v.obj.rotation.y);
      if (v.blast) {                                  // 대포가 쏜 순간: 포구의 불 · 앞으로 뿜는 연기 · 바퀴가 밀린 흙먼지
        v.blast = false;
        _dir.x = Math.sin(v.yaw); _dir.z = Math.cos(v.yaw);
        fx.spawn('cannon_fire', _p.set(v.x + _dir.x * 2, 1.52, v.z + _dir.z * 2), BLAST);
      }
      if (v.ridden) {
        this._solid(v);
        if (v.dust) { v.dust = false; fx.spawn('dust', _p.set(v.dx, 0, v.dz), HOOF); }
        continue;
      }
      if (v.bs && v.obj && !(v.wall && v.dying >= 0)) this._occlusion(v, cam, look, k, v.lbox ? this._wallWant(v, cam, look, m, director && director.shot === 'flight') : v.prop || (v.rig && SOLID[v.e.summon]) ? this._shipWant(v, cam, m) : -1);
      const x = v.x, z = v.z;
      const c = v.c1;
      if (v.trail && v.dying < 0 && !v.faint) {
        const ty = v.kind === 'sweeper' ? v.y + (v.shell ? 1.0 : 0.7) : v.kind === 'ball' ? v.y : v.y + 1.0;
        if (v.shell && wtime > v.puffT) {                   // 세계 시간으로: 히트스톱에는 쌓이지 않는다
          v.puffT = wtime + 1 / 90;
          brush(fx.glow, v.c1, 1.8, 0.26, 0.85, 0.15, SHAPE.dot, 3, 1.5, true, false); scatter(fx.glow, 2, x, ty, z, 0.3, 1.6, null, 1);
          brush(fx.dust, '#8A8078', 0.8, 0.5, 0.35, 1.0, SHAPE.dot, 2, 0.8, true, false, 0.5); scatter(fx.dust, 1, x, ty, z, 0.2, 0.8, null, 1);
        }
        v.trail.push(x, ty, z, wtime);
        v.trail.draw(fx.streak, cam, wtime, x, ty, z);
      }
      if (v.look.draw && fx.defense && fx.defense.owns(e)) continue;        // 수비 필살기의 원 · 덫 · 줄은 defensefx.js 가 그린다
      switch (v.look.draw) {
        case 'shock': drawShockEnt(fx, x, z, Math.max(0.2, e.sx || 1), c); break;
        case 'trap': drawTrapRings(fx, x, z, Math.max(0.3, e.sx || 1.5), c, !!(e.data && e.data.armed), this.time); break;
        case 'pull': {
          const d = e.data || {};
          const owner = m.players && m.players[e.owner];
          const ax = owner ? owner.x : x, az = owner ? owner.z : z;
          let tx = d.tx ?? x, ty = d.ty ?? 1, tz = d.tz ?? z;
          if (d.target === 'ball' && m.ball) { tx = m.ball.x; ty = m.ball.y; tz = m.ball.z; }
          else if (typeof d.target === 'number' && m.players && m.players[d.target]) { const t = m.players[d.target]; tx = t.x; ty = 1; tz = t.z; }
          const fl = 0.7 + 0.3 * Math.sin(this.time * 30);
          fx.streak.segment(ax, 1.2, az, tx, ty, tz, 0.25, c.r * fl, c.g * fl, c.b * fl, cam);
          break;
        }
        case 'fissure': {
          const d = e.data || {};
          // 격돌: 카메라가 땅 자국 옆에 바짝 선다. 밝은 판자로 보이지 않게 0.13초에 걸쳐 꺼지고, 되살아나지 않는다 (빛을 더하는 줄이라 얼음 위에서는 12% 만 남겨도 판자로 보였다). 땅의 금은 marks 가 그대로 남긴다
          if (m.clash) v.held = Math.min(1, (v.held || 0) + this.dt / 0.13);
          const fl = (0.75 + 0.25 * Math.sin(this.time * 18)) * (1 - (v.held || 0));
          fx.streak.segment(d.x0 ?? x, 0.05, d.z0 ?? z, d.x1 ?? x + 1, 0.05, d.z1 ?? z, 0.22, c.r * fl, c.g * fl, c.b * fl, cam);
          break;
        }
        default: break;
      }
      if (v.kind === 'ball') {
        const tell = e.data && e.data.tell > 0 ? e.data.tell : 0;
        if (tell > 0 && e.data.real) fx.rings.ring(x, 0.04, z, 0.3 + 0.2 * tell, c.r * tell, c.g * tell, c.b * tell);
      }
    }
  }

  /** 연출표를 따르는 소환물의 한 프레임: 진하기 · 바닥의 일 · 꼬리 · 그늘 · 햇살 */
  _drawStaged(v, fx, m, cam, k, wtime, flight, look) {
    const o = v.o, g = v.stg, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
    if (v.kind === 'strike') { if (g.beam) this._beam(v, fx, m, cam, wtime); else this._slash(v, fx, cam); return; }
    const obj = v.obj, own = HIDE_SUMMON.has(v.e.summon) && fx.defense && fx.defense.owns(v.e);
    if (own) { obj.visible = false; v.cues.length = 0; return; }        // 거상 전체를 세우면 원 안의 상대가 다 가린다: 내려찍는 발만 (_realParts)
    // 비치기: 벽은 벽의 자로, 나머지는 몸 상자로. 탈것은 주인공이라 비치지 않는다
    const want = v.role === 'mount' || v.run >= 0 ? 1 : v.lbox ? this._wallWant(v, cam, look, m, flight) : SOLID[v.e.summon] ? this._shipWant(v, cam, m) : HOLLOW[v.e.summon] ? this._hollowWant(v, cam, m) : 1;
    v.fade += (want - v.fade) * k;
    if (Math.abs(v.fade - want) < 0.01) v.fade = want;
    const a = clamp(o.a, 0, 1) * v.fade * (g.ghost || 1);
    if (Math.abs(a - v.ma) > 1e-3) {
      if (!v.base) v.base = v.mats.map((mat) => ({ mat, opacity: mat.opacity }));
      for (const b of v.base) b.mat.opacity = b.opacity * a;
      v.ma = a;
    }
    obj.visible = a > 0.01;
    for (let i = 0; i < v.cues.length; i++) { const q = v.cues[i]; emitCue(fx, q[0], v.hx + sy * q[3] + cy * q[1], q[2], v.hz + cy * q[3] - sy * q[1], q[4], v.c1, v.c2); }
    v.cues.length = 0;
    if (v.dying < 0 && wtime > v.puffT) {
      v.puffT = wtime + 1 / 60;
      if (o.plough !== null) emitPlough(fx, v.hx + sy * o.plough + cy * o.side, v.hz + cy * o.plough - sy * o.side, sy, cy, v.c1);
      if (v.role !== 'sweep' && g.runs && !o.gust && v.c.u > 0.1) emitPlough(fx, obj.position.x - sy * 0.8, obj.position.z - cy * 0.8, sy * 0.5, cy * 0.5, v.c1);
      if (o.gust && Math.random() < 0.5) { brush(fx.dust, fx.dustHex, 1, 0.5, 0.3, 1.1, SHAPE.dot, 2, 0.4, true, true, 0.4); const t = Math.random() * 7; fx.dust.emit(obj.position.x + Math.cos(t), 0.1, obj.position.z + Math.sin(t), Math.cos(t) * 4, 0.4, Math.sin(t) * 4); }
    }
    if (o.tip !== null && !v.tq) {                                 // 휘두르는 날 끝의 빛줄기. 흰빛에 가까운 원소는 눌러서 판자처럼 보이지 않게
      const c = v.c1.clone(); c.multiplyScalar(Math.min(1, 0.42 / Math.max(0.01, 0.3 * c.r + 0.59 * c.g + 0.11 * c.b)));
      v.trail = new Trail(96); v.trail.style(0.24, 0.4, c, c); v.tq = new THREE.Quaternion(); v.tp = new THREE.Vector3(); v.tt = -1;
    }
    if (v.trail) {
      const tip = o.tip !== null || o.lead !== null;
      if (o.tip !== null) {
        _p.set(0, o.tip, 0).applyQuaternion(obj.quaternion).add(obj.position);
        if (v.dying < 0) this._sweepTip(v, o.tip, wtime);
      } else if (o.lead !== null) _p.copy(obj.position); else { v.trail.reset(); v.tt = -1; }
      if (tip && v.dying < 0) { v.trail.push(_p.x, _p.y, _p.z, wtime); if (o.tip !== null) this._arc(v.trail, fx.streak, cam, wtime, v.fade); else v.trail.draw(fx.streak, cam, wtime, _p.x, _p.y, _p.z); }
    }
    if (o.ray && v.dying < 0) {                                       // 물건 뒤(카메라 반대쪽)에 선 빛기둥
      const [y0, y1, w, q] = o.ray, dx = obj.position.x - cam.x, dz = obj.position.z - cam.z, l = 0.5 / (Math.hypot(dx, dz) || 1), x = obj.position.x + dx * l, z = obj.position.z + dz * l, f = q * (0.9 + 0.1 * Math.sin(this.time * 31)), c = v.c1;
      fx.streak.segment(x, y0, z, x, y1, z, w * 1.9, c.r * 0.22 * f, c.g * 0.22 * f, c.b * 0.22 * f, cam);
      fx.streak.segment(x, y0, z, x, y1, z, w * 0.8, c.r * 0.5 * f, c.g * 0.5 * f, c.b * 0.5 * f, cam);
    }
    // 그림자를 그리지 않는 화질: 바닥에 붙은 옅은 그늘 (영웅의 발밑 그늘과 같은 모양)
    if (!this.shadows && o.shade) this._blob(v, obj, obj.visible && a > 0.3 && o.y > -3, o.pitch > 1 ? o.shade[1] : 0, o.shade, v.yaw + o.yaw);      // 누워 나는 긴 물건은 몸의 가운데가 앞에 있다
  }

  /** 한 프레임에 크게 도는 날: 지난 자세에서 지금까지를 잘게 나누어 꼬리에 넣는다 (빛줄기가 각지지 않게) */
  _sweepTip(v, tip, t) {
    const o = v.obj, far = 2 * tip * Math.sin(v.tq.angleTo(o.quaternion) / 2) + v.tp.distanceTo(o.position), n = v.tt >= 0 && t - v.tt < 0.1 ? Math.min(18, Math.ceil(far / 0.32)) : 0;
    for (let i = 1; i < n; i++) {
      const k = i / n;
      _tip.set(0, tip, 0).applyQuaternion(_tq.slerpQuaternions(v.tq, o.quaternion, k)); _tb.lerpVectors(v.tp, o.position, k);
      v.trail.push(_tip.x + _tb.x, _tip.y + _tb.y, _tip.z + _tb.z, v.tt + (t - v.tt) * k);
    }
    v.tq.copy(o.quaternion); v.tp.copy(o.position); v.tt = t;
  }

  /** 날의 빛줄기: 마디 하나는 꼬리가 어둡고 머리가 밝으므로(particles.js) 양쪽에서 한 번씩 그려 이음매 없이 잇는다 */
  _arc(t, streak, cam, now, f) {
    let j = -1, bj = 0;
    for (let k = 0; k < t.count; k++) {
      const i = (t.head - 1 - k + t.n) % t.n, u = 1 - (now - t.t[i]) / t.len, b = u * u * f, c = t.c1;
      if (u <= 0) break;
      if (j >= 0) {
        streak.segment(t.x[i], t.y[i], t.z[i], t.x[j], t.y[j], t.z[j], t.w * u, c.r * bj, c.g * bj, c.b * bj, cam);
        streak.segment(t.x[j], t.y[j], t.z[j], t.x[i], t.y[i], t.z[i], t.w * u, c.r * b, c.g * b, c.b * b, cam);
      }
      j = i; bj = b;
    }
  }

  /** 바닥에 붙은 옅은 그늘: 보이는가 · 가운데가 앞으로 치우친 거리 · [반너비, 반길이] · 도는 각 */
  _blob(v, obj, on, mid, r, yaw) {
    if (!v.blob) { v.blob = makeBlobShadow(); this.group.add(v.blob); }
    const q = 1 / 0.42, b = v.blob;
    b.visible = on;
    b.position.set(obj.position.x + Math.sin(v.yaw) * mid, 0.035, obj.position.z + Math.cos(v.yaw) * mid);
    b.rotation.y = yaw; b.scale.set(r[0] * q, 1, r[1] * q);
  }

  /** 거상의 눈에서 뻗은 햇살이 공의 뒤 바닥을 쓸고 간다 (sweeper 의 자리 = 햇살이 닿은 자리) */
  _beam(v, fx, m, cam, wtime) {
    let st = null;
    for (const w of this.views.values()) if (w.role === 'prop' && w.obj && w.e.summon === v.e.summon && w.e.owner === v.e.owner) st = w;
    const c = this._clock(v, 1), f = (1 - c.out) * clamp(c.q / 0.05, 0, 1);
    if (!st || f <= 0) return;
    st.obj.updateWorldMatrix(true, false);
    _p.set(EYES.x, EYES.y, EYES.z).applyMatrix4(st.obj.matrixWorld);
    const s = Math.sin(v.yaw), k = Math.cos(v.yaw), x = v.x + s * 1.5, z = v.z + k * 1.5, a = v.c1, fl = 0.85 + 0.15 * Math.sin(this.time * 47);
    fx.streak.segment(_p.x, _p.y, _p.z, x, 0.1, z, 0.95, a.r * 0.22 * f, a.g * 0.22 * f, a.b * 0.22 * f, cam);
    fx.streak.segment(_p.x, _p.y, _p.z, x, 0.1, z, 0.34, a.r * 0.8 * f * fl, a.g * 0.8 * f * fl, a.b * 0.8 * f * fl, cam);
    fx.rings.ring(x, 0.05, z, 0.8 + 0.15 * fl, a.r * f, a.g * f, a.b * f);
    if (wtime > v.puffT) { v.puffT = wtime + 1 / 60; emitPlough(fx, x, z, s, k, v.c1); brush(fx.glow, v.c1, 1.4, 0.35, 0.5, 0.08, SHAPE.dot, 1, 3, true, false); scatter(fx.glow, 2, x, 0.2, z, 0.6, 2.6, null, 1, 1.5); }
  }

  /** 매듭을 벤 칼빛: 초승달 하나가 공의 길을 따라 나아간다 */
  _slash(v, fx, cam) {
    const c = this._clock(v, 1), f = (1 - c.out) * clamp(c.q / 0.04, 0, 1), s = Math.sin(v.yaw), k = Math.cos(v.yaw), a = v.c1;
    if (f <= 0) return;
    // 마디마다 양쪽에서 한 번씩 (_arc 와 같이): 밝기가 끝으로 갈수록 0 이 되는 이음매 없는 띠 세 겹. 폭을 마디마다 바꾸면 타일처럼 끊겨 보인다
    let px = 0, py = 0, pz = 0, pb = 0;
    for (let i = 0; i <= 14; i++) {
      const t = (i / 14) * 2 - 1, y = 1.75 + 1.7 * t, b = 3.4 + 1.1 * (1 - t * t), lean = 0.35 * t, x = v.x + s * b + k * lean, z = v.z + k * b - s * lean, q = f * Math.pow(1 - t * t, 1.3);
      if (i) for (let n = 0; n < 3; n++) {
        const w = SLASH[n][0], g = SLASH[n][1], h = SLASH[n][2], R = a.r * g + h, G = a.g * g + h, B = a.b * g + h;
        fx.streak.segment(px, py, pz, x, y, z, w, R * q, G * q, B * q, cam);
        fx.streak.segment(x, y, z, px, py, pz, w, R * pb, G * pb, B * pb, cam);
      }
      px = x; py = y; pz = z; pb = q;
    }
  }

  /** 수비 필살기의 도형 가운데 진짜 모델이 있는 것은 그 조각으로 바꿔 끼운다 (자리 · 움직임 · 진하기는 defensefx.js 그대로) */
  _realParts(def) {
    for (const a of def.acts) {
      const over = REAL_OVER[a.id], R = over || REAL_PART[a.id], tpl = R && this.templates && this.templates.get(R[1]);
      if (a.real || !tpl) continue;
      a.real = true;
      const s = a.props.find((q) => q.s.k === R[0]), part = s && !over && realPart(tpl, R);
      if (over && s) { s.prop.obj.clear(); for (const mat of s.prop.mats) mat.dispose(); s.prop.mats = []; s.prop.base = []; s.prop.hull = null; }
      if (!part) continue;
      s.prop.obj.clear();
      for (const mat of s.prop.mats) mat.dispose();
      s.prop.mats = part.mats; s.prop.base = part.mats.map((q) => q.opacity); s.prop.hull = null; s.prop._a = 1;
      if (this.shadows) part.obj.traverse(castShadow);
      s.prop.obj.add(part.obj);
    }
  }

  /** 거북선 · 대포(그 궁극기의 주인공): 카메라가 바짝 붙었거나 공이 정말 그 뒤로 숨을 때만 비친다. 그 밖에는 온전한 모습으로 남는다 */
  _shipWant(v, cam, m) {
    const o = v.obj, b = m.ball;
    if (!v.rig) {
      if (boxDist(o, SHIP_BOX, cam) < 1.4) return OCCLUDE.alpha;
      return v.type === 'sweeper' && b && !b.hidden && segHitsBox(o, SHIP_BOX, cam, _p.set(b.x, b.y, b.z), 0.1) ? 0.35 : 1;
    }
    const chase = v.role === 'sweep', boxes = (chase && CHASE[v.e.summon]) || SOLID[v.e.summon];
    if (chase && (m.clash || (m.spx && m.spx.show))) return 0;      // 만남과 결과의 주인공은 공과 골키퍼다: 뒤쫓던 용 · 독수리는 물러난다
    if (boxes.some((x) => boxDist(o, x, cam) < 0.8)) return OCCLUDE.alpha;
    // 공을 뒤쫓는 큰 날 · 배: 공의 길이 먼저다. 다시 보기의 가까운 카메라에서 골문을 덮지 않게 떠날 때도 비친다
    if (!b || b.hidden || (v.dying >= 0 && !chase)) return 1;
    _p.set(b.x, b.y, b.z);
    const by = chase && b.sp ? m.players[b.sp.by] : null, gk = by ? m.players[(1 - by.team) * 5] : null;
    if (gk && boxes.some((x) => segHitsBox(o, x, cam, _g.set(gk.x, 1.2, gk.z), 0.3))) return 0.2;                 // 다가오는 공을 보는 골키퍼도 가리지 않는다
    return boxes.some((x) => segHitsBox(o, x, cam, _p, chase ? 0.5 : 0)) ? (chase ? 0.3 : 0.5) : 1;
  }

  /** 속이 빈 큰 물건(피라미드): 카메라가 속에 들었거나, 만남과 결과의 주인공(골키퍼 · 공)을 덮고 있으면 물러난다 */
  _hollowWant(v, cam, m) {
    const H = HOLLOW[v.e.summon], o = v.obj, b = m.ball;
    if (H.some((x) => boxDist(o, x, cam) < 0.35)) return 0;
    if (!m.clash && !(m.spx && m.spx.show)) return 1;
    const gk = m.players[v.e.owner];
    return H.some((x) => (gk && segHitsBox(o, x, cam, _g.set(gk.x, 1.2, gk.z), 0.3)) || (!b.hidden && segHitsBox(o, x, cam, _p.set(b.x, b.y, b.z), 0.3))) ? 0 : 1;
  }

  /** 벽이 지금 얼마나 비쳐야 하는가 (1 = 그대로) */
  _wallWant(v, cam, look, m, flight) {
    const o = v.obj, b = m.ball;
    if (boxDist(o, v.lbox, cam) <= 0) return 0;                      // 카메라가 벽 속에 들었다: 겹겹의 옅은 면이 화면을 뿌옇게 덮지 않게
    const base = segHitsBox(o, v.lbox, cam, look, WALL_MARGIN[v.type] ?? 1) ? WALL_ALPHA[v.type] : 1;
    const ball = b && !b.hidden ? _p.set(b.x, b.y, b.z) : null;
    if (v.type === 'saveWall') {
      const gk = m.players[v.e.owner];                               // 세운 골키퍼를 제 벽이 덮지 않는다. 만남이 시작되면 할 일을 마친 벽은 앞에서 비켜난다: 공을 안은 손이 보이게
      if (((m.spx && m.spx.show) || m.clash) && ((gk && segHitsBox(o, v.lbox, cam, _g.set(gk.x, (gk.y || 0) + 1.1, gk.z), 0)) || (ball && segHitsBox(o, v.lbox, cam, ball, 0)))) return 0;
      return boxDist(o, v.lbox, cam) < 1.5 || (gk && segHitsBox(o, v.lbox, cam, _g.set(gk.x, (gk.y || 0) + 1.1, gk.z), 0)) ? WALL_CLEAR.screen : ball && segHitsBox(o, v.lbox, cam, ball, 0) ? WALL_CLEAR.behind : 1;
    }
    if (ball && boxDist(o, v.lbox, ball) < WALL_CLEAR.touch) return base;
    const near = boxDist(o, v.lbox, cam);
    if (near < WALL_CLEAR.near || (flight && ball && near < cam.distanceTo(ball) - 1)) return WALL_CLEAR.screen;
    if (ball && segHitsBox(o, v.lbox, cam, ball, 0.15)) return Math.min(base, WALL_CLEAR.behind);
    const hs = (m.cfg && m.cfg.humans) || [];
    for (let i = 0; i < hs.length; i++) {
      const T = m.teams[hs[i].team], p = T && T.ctrl >= 0 ? m.players[T.ctrl] : null;
      if (p && segHitsBox(o, v.lbox, cam, _p.set(p.x, (p.y || 0) + 1, p.z), 0.15)) return Math.min(base, WALL_CLEAR.behind);
    }
    return base;
  }

  /** 탄 말: 나타날 때 · 달려 나갈 때만 비친다 (주인공이라 카메라를 가려도 그대로 둔다 — 늘 탄 선수와 함께 보인다) */
  _solid(v) {
    if (!v.base) v.base = v.mats.map((mat) => ({ mat, opacity: mat.opacity, depthWrite: mat.depthWrite }));
    for (const b of v.base) b.mat.opacity = b.opacity * v.alpha;
    v.obj.visible = v.alpha > 0.01;
  }

  /** 카메라를 가리면 재질을 비치게, 아니면 되돌린다 (재질의 원래 값은 처음 비칠 때 적어 둔다). want ≥ 0 이면 그 진하기로 */
  _occlusion(v, cam, look, k, want = -1) {
    const o = v.obj;
    const sc = o.scale.y || 1;
    if (want < 0) want = occludes(cam, look, o.position.x, o.position.y + v.bs.y * sc, o.position.z, v.bs.r * Math.max(o.scale.x, sc, o.scale.z)) ? OCCLUDE.alpha : 1;
    if (Math.abs(v.fade - want) < 1e-3 && (want < 1 || !v.base)) return;
    v.fade += (want - v.fade) * k;
    if (Math.abs(v.fade - want) < 0.01) v.fade = want;
    if (!v.base) v.base = v.mats.map((mat) => ({ mat, opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite }));
    const restore = v.fade >= 1;
    for (const b of v.base) {
      const mat = b.mat;
      const transparent = restore ? b.transparent : true;
      if (mat.transparent !== transparent) { mat.transparent = transparent; mat.needsUpdate = true; }
      mat.depthWrite = restore || (v.rig && v.role !== 'sweep') ? b.depthWrite : false;      // 움직이는 모델은 비칠 때도 깊이를 적는다: 속(안쪽 면)이 겹쳐 보이지 않게. 공을 뒤쫓는 것은 적지 않는다: 나중에 그리는 공이 그 모양대로 잘려 사라졌다
      mat.opacity = b.opacity * v.fade;
    }
    if (v.wall) v.wall.alpha = v.fade;
    if (v.prop) v.prop.alpha = v.fade;
    if (restore) v.base = null;
  }

  _drop(v) {
    this.spare.push(...v.mats); v.mats = [];                     // 치우는 것은 다음 sync
    if (v.obj) this.group.remove(v.obj);
    if (v.blob) this.group.remove(v.blob);
    if (v.rig && v.rig.free) v.rig.free();
    for (const mat of v.mats) mat.dispose();
    if (v.wall) v.wall.dispose();
    if (v.prop) v.prop.dispose();
  }

  get count() { return this.views.size; }

  _spent() { for (const mat of this.spare) mat.dispose(); this.spare.length = 0; }

  clear() { for (const v of this.views.values()) this._drop(v); this.views.clear(); this._spent(); }
}
