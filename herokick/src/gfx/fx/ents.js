// src/gfx/fx/ents.js — 시뮬레이션 개체의 모습 (ARCHITECTURE 12.4 · 4.7절). 담당 gfx-fx.
// sync 에서 match.ents 를 훑어 처음 보는 id 의 모습을 만들고, 없어진 id 의 모습을 치운다(소환물은 퇴장 곡선을 끝까지 보인 뒤).
// 모습은 ENT_LOOK 표 하나로 정한다: 메시로 그리는 것(벽 · 분신 · 탈것 · 쓸개 · 소환물 · 가짜 공)과
// 고리 · 줄기로 바로 그리는 것(충격파 · 얼음 덫 · 끌어당김 · 땅 가름). 모르는 종류는 원소 색의 빛나는 공.
// entSpawn · entEnd 사건의 순간 이펙트는 index.js 가 낸다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { col, clamp, OVER_PLAYERS, specialColors } from './elements.js';
import { drawShockEnt, drawTrapRings } from './shock.js';
import { buildSummon, summonPose, SUMMON_MOTION } from './summons.js';
import { Trail } from './trails.js';
import { buildWall, WALL_MOTION } from './walls.js';
import { buildShip, SHIP_BOX } from './ship.js';

const BALL_R = BALANCE.ball.radius;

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
// 벽(wall · saveWall)은 길고 얇아 둘레 구가 맞지 않는다 — 6 m 성벽의 구 안에 격돌의 보는 점(공과 골키퍼 사이)이 들어가
// "주인공" 으로 잡혀 비치지 않았고, 옆 샷이 벽 끝에 서서 판이 화면 가운데를 덮었다. 그래서 벽은 자기 상자(+ 여유)로 잰다.
const WALL_TYPES = Object.freeze(['wall', 'saveWall']);
const WALL_MARGIN = Object.freeze({ wall: 0.1, saveWall: 1.0 });     // m — 선분이 상자에서 이만큼 안을 지나면 가림
// 수비 벽은 '무엇이 막았나'가 보여야 한다: 정말로 공을 가릴 때만, 절반쯤만 비친다 (PLAY3 2.8). 세이브의 벽은 카메라가 바로 뒤에 서므로 더 비친다 — 그래도 성벽인 줄은 알게
const WALL_ALPHA = Object.freeze({ wall: 0.6, saveWall: 0.42 });
// 화면을 막는 벽: 카메라에서 near m 안에 섰거나, 비행 카메라에서 공보다 앞에 있으면 거의 비친다(그 순간의 주인공은 날아가는 공이다).
// 공이나 내가 조종하는 선수가 벽 뒤에 있으면 behind 까지 비친다. 공이 벽에 닿는 순간(touch m 안)은 벽이 주인공이라 그대로 둔다
export const WALL_CLEAR = Object.freeze({ near: 8, screen: 0.13, behind: 0.4, touch: 2.2 });
const HIDE_SUMMON = new Set(['ramesses_colossus']);     // 수비 필살기의 그림이 대신하는 소환물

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

export class EntViews {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'fx-ents';
    this.views = new Map();
    this.mark = 0;
    this.templates = null;            // 소환물 GLB 원본 (Fx.load 가 채운다)
    this.time = 0;
    this.dt = 0;
  }

  _make(e, m) {
    const c = specialColors(e.specialId, e.element);
    const team = m.teams && m.teams[e.team];
    const look = ENT_LOOK[e.type] || LOOK_DEFAULT;
    const v = {
      id: e.id, type: e.type, e, look, obj: null, inner: null, mats: [], c1: col(c.c1), c2: col(c.c2), mark: 0,
      stage: e.summon ? 'appear' : null, st: 0, dying: -1, x: e.x, y: e.y || 0, z: e.z, yaw: e.yaw || 0,
      trail: look.trail ? new Trail(24) : null,
    };
    if (v.trail) v.trail.style(look.trail.len, look.trail.w, c.c1, c.c2, true, 0.2);
    // 늘 transparent: 비칠 때(_occlusion) 바꾸면 경기 도중에 셰이더를 새로 짠다
    const basic = (color, opacity, additive) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: !additive && opacity >= 1, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive });
      v.mats.push(mat);
      return mat;
    };
    const lambert = (color, opacity) => {
      const mat = new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: opacity >= 1 });
      v.mats.push(mat);
      return mat;
    };
    if (!look.mesh) return v;
    let obj;
    let kind = look.mesh;
    if (kind.startsWith('summonOr:')) kind = e.summon ? 'summon' : kind.slice(9);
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
        const s = buildSummon(e.summon, c.c1, c.c2, this.templates);
        obj.add(s.obj);
        v.inner = s.obj;
        for (const mat of s.mats) v.mats.push(mat);
        break;
      }
      case 'mount': obj = new THREE.Mesh(geo('box'), lambert(v.c1, 1)); break;
      case 'ball': obj = new THREE.Mesh(geo('sphere'), lambert('#FFFFFF', 1)); break;
      case 'sweeper': obj = new THREE.Mesh(geo('sphere'), basic(v.c1, OVER_PLAYERS, false)); break;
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
      if (v.wall) { _box.min.set(-(e.sx || 7) / 2, 0, -0.5); _box.max.set((e.sx || 7) / 2, e.sy || 3.2, 0.5); v.wall.grow = 0; }
      v.lbox = WALL_TYPES.includes(e.type) ? _box.clone().applyMatrix4(_inv.copy(obj.matrixWorld).invert()) : null;
    }
    this.group.add(obj);
    return v;
  }

  /** summon 사건: 그 개체 모습의 단계를 바꾼다 (등장 · 행동 · 퇴장) */
  onSummon(ev) {
    const v = ev.ent >= 0 ? this.views.get(ev.ent) : null;
    if (v && (ev.stage === 'appear' || ev.stage === 'act' || ev.stage === 'leave')) { v.stage = ev.stage; v.st = 0; }
  }

  _place(v, alpha) {
    const o = v.obj;
    const e = v.e;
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
        summonPose(v.stage, v.st, _pose);
        const f = _pose.fwd;
        o.position.set(x + Math.sin(v.yaw) * f, y + _pose.y, z + Math.cos(v.yaw) * f);
        o.scale.setScalar(_pose.s);
        break;
      }
      case 'mount': o.position.set(x, y + 0.45, z); o.scale.set(0.9, 0.9, 1.8); break;
      case 'ball': o.position.set(x, y, z); o.scale.setScalar(BALL_R); break;
      case 'sweeper': o.position.set(x, y + 0.7, z); o.scale.setScalar(0.7); break;
      case 'cone': o.position.set(x, y, z); o.scale.set(sx, sy, sz); break;
      default: o.position.set(x, y + 0.5, z); o.scale.setScalar(clamp(sx, 0.25, 1.2));
    }
  }

  sync(m, alpha) {
    const ents = m.ents || [];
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
      if (v.kind === 'summon' && v.dying < 0) { v.dying = 0; if (v.stage !== 'leave') { v.stage = 'leave'; v.st = 0; } }
      if (v.wall && v.dying < 0) v.dying = 0;                       // 방벽: 조각이 흩어지는 동안
      if (v.wall && v.dying < WALL_MOTION.shatter) { this._place(v, alpha); continue; }
      if (!v.wall && v.dying >= 0 && v.st < SUMMON_MOTION.leave.sec) { this._place(v, alpha); continue; }
      this._drop(v);
      this.views.delete(id);
    }
  }

  /** 시간 (실제 시간 rdt — 소환물의 등장 · 행동 · 퇴장, 세계 시간 wtime — 꼬리) */
  tick(rdt) {
    this.time += rdt;
    this.dt = rdt;
    for (const v of this.views.values()) {
      if (v.stage) v.st += rdt;
      if (!v.wall) continue;
      v.wt += rdt;
      v.wall.grow = v.wt / WALL_MOTION.rise;
      if (v.dying >= 0) { v.dying += rdt; v.wall.brk = v.dying; v.wall.alpha = v.fade * Math.min(1, 2 - (2 * v.dying) / WALL_MOTION.shatter); }
    }
  }

  /** 고리 · 줄기로 바로 그리는 개체와 꼬리 (update 안, 풀을 비운 뒤) */
  draw(fx, m, alpha, wtime) {
    const cam = fx._cam;
    const director = fx.ctx && fx.ctx.camera;
    const look = director && director.target && director.target.isVector3 ? director.target : null;
    const k = Math.min(1, this.dt * OCCLUDE.speed);
    for (const v of this.views.values()) {
      const e = v.e;
      // 거상 전체를 세우면 원 안의 상대가 다 가린다 (7 m). 내려찍는 발은 defensefx.js 가 상대 위에 그린다
      if (v.obj && v.obj.visible && HIDE_SUMMON.has(e.summon) && fx.defense && fx.defense.owns(e)) v.obj.visible = false;
      if (v.bs && v.obj && !(v.wall && v.dying >= 0)) this._occlusion(v, cam, look, k, v.lbox ? this._wallWant(v, cam, look, m, director && director.shot === 'flight') : v.prop ? this._shipWant(v, cam, m) : -1);
      const x = v.x, z = v.z;
      const c = v.c1;
      if (v.trail && v.dying < 0) {
        const ty = v.kind === 'sweeper' ? v.y + 0.7 : v.kind === 'ball' ? v.y : v.y + 1.0;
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
          const fl = 0.75 + 0.25 * Math.sin(this.time * 18);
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

  /** 거북선: 카메라가 배에 바짝 붙었거나, 돌진하는 배 뒤로 공이 숨으면 비친다. 그 밖에는 온전한 배로 남는다 */
  _shipWant(v, cam, m) {
    const o = v.obj, b = m.ball;
    if (boxDist(o, SHIP_BOX, cam) < 1.4) return OCCLUDE.alpha;
    return v.type === 'sweeper' && b && !b.hidden && segHitsBox(o, SHIP_BOX, cam, _p.set(b.x, b.y, b.z), 0.1) ? 0.35 : 1;
  }

  /** 벽이 지금 얼마나 비쳐야 하는가 (1 = 그대로) */
  _wallWant(v, cam, look, m, flight) {
    const o = v.obj, b = m.ball;
    const base = segHitsBox(o, v.lbox, cam, look, WALL_MARGIN[v.type] ?? 1) ? WALL_ALPHA[v.type] : 1;
    const ball = b && !b.hidden ? _p.set(b.x, b.y, b.z) : null;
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
      mat.depthWrite = restore ? b.depthWrite : false;
      mat.opacity = b.opacity * v.fade;
    }
    if (v.wall) v.wall.alpha = v.fade;
    if (v.prop) v.prop.alpha = v.fade;
    if (restore) v.base = null;
  }

  _drop(v) {
    if (v.obj) this.group.remove(v.obj);
    for (const mat of v.mats) mat.dispose();
    if (v.wall) v.wall.dispose();
    if (v.prop) v.prop.dispose();
  }

  get count() { return this.views.size; }

  clear() { for (const v of this.views.values()) this._drop(v); this.views.clear(); }
}
