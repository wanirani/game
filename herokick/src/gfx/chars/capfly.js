// src/gfx/chars/capfly.js — 튀고 날아가는 모자, 신발에서 튀는 조각 (docs/SHOP_SPEC.md 3.5 · 3.6). 담당 gfx-chars. 차림이 있는 선수가 뛰는 경기에서만 늦게 읽는다 (chars.js 의 load).
//# allFunctionsCalledOnLoad
// 규칙(sim)은 아무것도 모른다: 사건을 듣고 그림만 바꾼다. 시간은 worldDt 라 멈춤 · 느린 장면 · 일시정지에서 모자도 함께 멈추고 느려진다.
//   const fly = new CapFly(chars);  fly.begin(match);  fly.on(ev, match);  fly.update(worldDt, match);  fly.reset();  fly.dispose()
// 모자는 몸에 합친 조각의 뼈 하나다 (gear.js). 여기서는 그 뼈의 행렬만 적는다: 그리기 호출 · 버퍼 · 셰이더가 늘지 않고, 한 장마다 새로 만드는 것도 없다.
// 때 다섯: 넘어짐(날아가 땅에 눕는다) · 세게 부딪힘 · 머리로 공을 맞힘 · 힘을 가득 모은 슛(머리 위에서 튄다) · 내 골 뒤(던져 올렸다 받는다)

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { HAT_MOVE, BOOT_FX } from '../../data/career/gear.js';

const DEG = Math.PI / 180, TICK = 60;
const OPEN = 0.018;                      // 모자가 머리에서 이만큼(m) 뜨면 눌린 머리카락 대신 맨머리의 머리카락을 보인다
/** 세리머니는 골 장면의 이 틱에 시작한다 (chars.js 의 CELE_AT 과 같다). 모자를 쓴 얼굴을 먼저 보이고 HAT_MOVE.goal.at 틱 뒤에 던진다 */
const TOSS_AT = (BALANCE.match.goal.netCamTicks ?? 104) + 24 + HAT_MOVE.goal.at;
const LOST = 300;                        // 일어나는 사건을 놓쳤어도 이 틱 뒤에는 머리로 돌아온다
const NEAR = 0.045;                      // 땅에 누운 모자의 선이 있는 높이
const DISC = Object.freeze({ hd_gat: 1, hd_straw: 1 });
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** 사건의 틱과 선수 번호로만 정하는 흔들림 (0–1) */
const hash = (t, id) => { let h = Math.imul((t | 0) + 1, 374761393) ^ Math.imul(id + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ease = (t) => t * t * (3 - 2 * t);

/** 한 사람의 모자. mode: '' 쓰고 있음 · 'bump' 머리 위에서 튄다 · 'air' 난다 · 'lie' 땅에 누웠다 · 'back' 머리로 돌아온다 · 'toss' 던져 올렸다 */
class Hat {
  constructor(actor, id) {
    const h = actor.skinned.geometry.userData.hat;
    this.a = actor; this.id = id; this.item = h.id; this.node = h.node; this.h = h; this.disc = !!DISC[h.id];
    this.mode = ''; this.t = 0; this.last = -1e9; this.row = null; this.side = 1;
    this.rest = h.node.position; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.w = new THREE.Vector3(); this.spin = 0;
    this.p0 = new THREE.Vector3(); this.q0 = new THREE.Quaternion(); this.hits = 0;
    this.flat = new THREE.Quaternion();
  }
  show(on) {
    const g = this.a.skinned.geometry, h = this.h;
    if (!h.off) return;
    const r = on ? h.worn : h.bare;
    if (g.drawRange.start !== r[0] || g.drawRange.count !== r[1]) g.setDrawRange(r[0], r[1]);
  }
}

export class CapFly {
  constructor(chars) {
    this.chars = chars;
    this.hats = [];                      // 선수 번호 → Hat | undefined
    this.list = [];
    this.gear = [];                      // 선수 번호 → def.gear | null
    this.mine = -1;
    this.boots = new BootFx(chars);
    this.tossed = null;
    this.push = { v: -1, t: -1, x: 0, z: 0 };
    this._M = new THREE.Matrix4(); this._L = new THREE.Matrix4(); this._I = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._r = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._a = new THREE.Vector3();
  }

  begin(match) {
    this.reset();
    this.hats.length = this.list.length = this.gear.length = 0;
    const my = match.cfg && match.cfg.options ? match.cfg.options.mySlot : undefined;
    this.mine = my === undefined ? -1 : my;
    for (const a of this.chars.actors) {
      const g = (a.hero && a.hero.gear) || null, h = a.skinned && a.skinned.geometry.userData.hat;
      this.gear[a.id] = g;
      if (h && h.node) this.list.push((this.hats[a.id] = new Hat(a, a.id)));
    }
    this.tossed = null;
    this.boots.begin(this.gear, this.mine);
  }

  on(ev, match) {
    switch (ev.type) {
      case 'hit':
        if (ev.victim >= 0) { const P = this.push; P.v = ev.victim; P.t = match.simTick; P.x = ev.dx || 0; P.z = ev.dz || 0; if (!ev.down) this._bump(ev.victim, HAT_MOVE.bump, match); }
        break;
      case 'jostle': this._bump(ev.a, HAT_MOVE.bump, match); this._bump(ev.b, HAT_MOVE.bump, match); break;
      case 'shot':
        if (ev.kind === 'header' || ev.kind === 'diving') this._bump(ev.by, HAT_MOVE.head, match);
        else if (ev.perfect || ev.charge >= HAT_MOVE.shot.charge) this._bump(ev.by, HAT_MOVE.shot, match);
        break;
      case 'pass': if (ev.kind === 'headerPass') this._bump(ev.by, HAT_MOVE.head, match); break;
      case 'knockdown': this._fly(ev, match); break;
      case 'getup': { const h = this.hats[ev.by]; if (h && (h.mode === 'air' || h.mode === 'lie')) this._home(h); break; }
      case 'phase': if (ev.phase !== 'play' && ev.phase !== 'ended') this.reset(); break;      // 'ended' 는 이긴 경기의 끝 화면(endview.js) 한가운데에 온다: 던져 올린 모자를 끊지 않는다
      default: break;
    }
    this.boots.on(ev, match);
  }

  _bump(id, row, match) {
    const h = this.hats[id];
    if (!h || (h.mode && h.mode !== 'bump')) return;
    if (h.mode === 'bump' && h.row && h.row.up > row.up) return;
    h.mode = 'bump'; h.t = 0; h.row = row; h.side = hash(match.simTick, id) < 0.5 ? -1 : 1;
  }

  /** 넘어졌다: 맞은 반대쪽으로 날아간다 */
  _fly(ev, match) {
    const h = this.hats[ev.victim], F = HAT_MOVE.fall, now = match.simTick;
    if (!h || (h.mode && h.mode !== 'bump') || match.cine) return;
    if (h.id !== this.mine && now - h.last < HAT_MOVE.others) return;
    let up = 0, old = null;
    for (const o of this.list) if (o.mode === 'air' || o.mode === 'lie') { up += 1; if (!old || o.last < old.last) old = o; }
    if (up >= HAT_MOVE.most) this._put(old);
    const p = match.players[h.id], q = ev.by >= 0 ? match.players[ev.by] : null, P = this.push;
    let dx = 0, dz = 0;
    if (P.v === h.id && now - P.t < 4) { dx = P.x; dz = P.z; }
    if (!dx && !dz && q) { dx = p.x - q.x; dz = p.z - q.z; }
    let ang = dx || dz ? Math.atan2(dx, dz) : p.yaw + Math.PI;
    ang += (hash(now, h.id) - 0.5) * 0.9;
    const W = this._M.fromArray(h.node.matrixWorld.elements); W.decompose(h.p, h.q, this._s);
    h.v.set(Math.sin(ang) * F.side + (p.vx || 0) * F.body, F.up, Math.cos(ang) * F.side + (p.vz || 0) * F.body);
    // 뒤로 젖혀지며 구르고, 둥근 챙은 접시처럼 돈다
    if (h.disc) { h.w.set(0.18 * Math.cos(ang), 1, -0.18 * Math.sin(ang)).normalize(); h.spin = HAT_MOVE.disc.spin * h.side; } else { h.w.set(Math.cos(ang), 0.35 * h.side, -Math.sin(ang)).normalize(); h.spin = F.spin; }
    h.mode = 'air'; h.t = 0; h.hits = 0; h.last = now;
  }

  _home(h) { h.mode = 'back'; h.t = 0; h.p0.copy(h.p); h.q0.copy(h.q); }
  /** 곧바로 머리로 */
  _put(h) { h.mode = ''; h.t = 0; h.row = null; h.show(true); h.node.matrix.makeTranslation(h.rest.x, h.rest.y, h.rest.z); this._place(h); }
  /** 뼈의 세계 행렬을 머리에서 다시 셈한다 */
  _place(h) { const n = h.node; if (n.parent) n.matrixWorld.multiplyMatrices(n.parent.matrixWorld, n.matrix); }

  /** 장면이 바뀌었다: 모두 머리로 */
  reset() { for (const h of this.list) if (h.mode) this._put(h); this.push.v = -1; }

  /** 배우들이 자리를 잡은 다음, 그리기 앞에서 (chars.js 의 sync 끝) */
  update(worldDt, match) {
    const n = Math.max(0, worldDt || 0) * TICK, L = this.list;
    if (match && match.phase === 'goal' && match.goal && this.tossed !== match.goal && match.phaseTick >= TOSS_AT) {
      this.tossed = match.goal;
      const h = match.goal.own ? null : this.hats[match.goal.scorer];
      if (h && match.phaseTick < TOSS_AT + 40) { if (h.mode) this._put(h); h.mode = 'toss'; h.t = 0; }
    }
    for (let i = 0; i < L.length; i++) { const h = L[i]; if (h.mode) this._step(h, n, match); }
  }

  _step(h, n, match) {
    h.t += n;
    const a = h.a, s = a.root.scale.y, R = h.row, node = h.node;
    if (h.mode === 'bump') {
      const u = h.t / R.ticks;
      if (u >= 1) { this._put(h); return; }
      // 한 번 크게, 내려앉으며 작게 한 번 더
      const k = u < 0.72 ? 4 * (u / 0.72) * (1 - u / 0.72) : 0.22 * 4 * ((u - 0.72) / 0.28) * (1 - (u - 0.72) / 0.28), up = R.up * k, tilt = R.tilt * Math.sin(Math.PI * Math.min(1, u * 1.08)) * DEG;
      if (R.tilt < 0) this._q.setFromAxisAngle(this._a.set(1, 0, 0), tilt); else this._q.setFromAxisAngle(this._a.set(0, 0, 1), tilt * h.side);
      node.matrix.compose(this._p.set(h.rest.x, h.rest.y + up, h.rest.z), this._q, ONE);
      this._place(h); h.show(up < OPEN);
      return;
    }
    const W = this._M;
    if (h.mode === 'toss') {
      const u = h.t / HAT_MOVE.goal.ticks;
      if (u >= 1) { this._put(h); return; }
      this._target(h, this._p, this._r);
      const up = HAT_MOVE.goal.up * 4 * u * (1 - u) * s;
      this._p.y += up;
      this._q.setFromAxisAngle(this._a.set(1, 0, 0), -Math.PI * 2 * ease(u));
      this._r.multiply(this._q);
      W.compose(this._p, this._r, this._s.setScalar(s)); this._write(h, W); h.show(up < OPEN);
      return;
    }
    if (h.mode === 'air') this._air(h, n / TICK, s);
    else if (h.mode === 'lie') {
      const p = match && match.players ? match.players[h.id] : null;
      if (h.t > LOST || (p && h.t > 20 && (p.state === 'move' || p.state === 'idle'))) this._home(h);
    }
    if (h.mode === 'back') {
      const u = Math.min(1, h.t / HAT_MOVE.fall.back), k = ease(u);
      if (u >= 1) { this._put(h); return; }
      this._target(h, this._p, this._r);
      h.p.lerpVectors(h.p0, this._p, k); h.p.y += Math.sin(Math.PI * k) * 0.35 * s;
      h.q.slerpQuaternions(h.q0, this._r, k);
    }
    W.compose(h.p, h.q, this._s.setScalar(s)); this._write(h, W); h.show(false);
  }

  /** 땅까지: 포물선, 첫 튐 30%, 두 번째부터는 눕는다 */
  _air(h, dt, s) {
    const F = HAT_MOVE.fall, floor = NEAR * s;
    let left = dt;
    while (left > 1e-6) {
      const d = Math.min(left, 1 / 60); left -= d;
      h.v.y -= (h.disc && h.hits === 0 ? HAT_MOVE.disc.g : F.g) * d;
      h.p.addScaledVector(h.v, d);
      if (h.spin) { this._q.setFromAxisAngle(h.w, h.spin * d); h.q.premultiply(this._q); }
      if (h.hits > 0) { this._upright(h); h.q.slerp(h.flat, Math.min(1, d * 11)); }
      if (h.p.y < floor) {
        h.p.y = floor; h.hits += 1;
        if (h.hits === 1) { h.v.y = Math.abs(h.v.y) * F.bounce; h.v.x *= 0.5; h.v.z *= 0.5; h.spin *= 0.3; h.w.copy(UP); }
        else { h.v.y = 0; h.v.x *= 0.7; h.v.z *= 0.7; h.spin *= 0.6; }
      }
    }
    if (h.hits > 1 && h.v.x * h.v.x + h.v.z * h.v.z < 0.01 && h.q.angleTo(h.flat) < 0.03) { h.mode = 'lie'; h.t = 0; }
  }
  /** 바로 선 자세 (지금 보는 쪽 그대로). 앞이 뒤보다 들린 모자 선을 땅에 맞춘다 */
  _upright(h) {
    const v = this._a.set(0, 0, 1).applyQuaternion(h.q);
    this._r.setFromAxisAngle(UP, Math.atan2(v.x, v.z)); h.flat.copy(this._r).multiply(TILT);
  }

  /** 쓰고 있을 때의 세계 자리와 방향 */
  _target(h, p, q) { this._L.makeTranslation(h.rest.x, h.rest.y, h.rest.z).premultiply(h.node.parent.matrixWorld).decompose(p, q, this._s); }
  /** 세계 행렬을 뼈에. 다음 셈(FastRig)이 머리에서 다시 곱해도 같은 자리가 되도록 제 행렬도 맞춘다 */
  _write(h, W) { h.node.matrixWorld.copy(W); h.node.matrix.multiplyMatrices(this._I.copy(h.node.parent.matrixWorld).invert(), W); }

  dispose() { this.reset(); this.list.length = this.hats.length = this.gear.length = 0; }
}
/** 모자 선은 이마 쪽이 5 cm 높다: 그만큼 앞으로 눕힌다 */
const TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan2(HAT_MOVE.line[1] - HAT_MOVE.line[0], 0.224) * 0.8);

/** 신발에서 튀는 조각: 있는 점 입자 못(fx.glow · fx.dust)에 여덟에서 열 알. 공의 길과 반대쪽, 발 뒤로만 */
const SHAPE = Object.freeze({ dot: 0, star: 1, ring: 2, shard: 3 });      // fx/particles.js 의 번호 (그 파일은 경기에서만 읽으므로 여기서 들이지 않는다)
const INK = new Map();
const ink = (c) => { let v = INK.get(c); if (!v) INK.set(c, (v = new THREE.Color(c))); return v; };
/** 못의 붓을 적신다 (fx/elements.js 의 brush 와 같은 차례) */
function wet(pool, c, k, life, s0, s1, shape, drag, grav, floor, a, jitter) {
  const b = pool.brush.color(ink(c), k);
  b.life = life; b.lifeJitter = jitter; b.s0 = s0; b.s1 = s1; b.shape = shape; b.drag = drag; b.grav = grav; b.world = true; b.floor = floor; b.a = a;
}
const MOVES = Object.freeze({
  // [뒤로 m/s, 위로, 흩어짐, 끌림, 중력, 처음 크기, 끝 크기]. 크기는 25 m 떨어진 카메라에서 읽히는 만큼 (한 알이 여덟에서 열두 화소)
  low: [2.6, 0.8, 1.2, 3.2, 3.5, 0.26, 0.46], flutter: [2.0, 2.6, 1.7, 3.0, 3.2, 0.32, 0.22], drop: [1.8, 3.0, 1.4, 0.8, 11, 0.24, 0.12],
  up: [1.0, 3.6, 1.2, 1.6, 9, 0.34, 0.22], back: [4.4, 1.0, 1.1, 4.0, 1.5, 0.42, 0.16], grow: [0.6, 0.35, 0.6, 3, 0, 0.20, 0.95], float: [0.6, 1.1, 0.9, 1.6, -0.6, 0.20, 0.46],
});
export class BootFx {
  constructor(chars) { this.chars = chars; this.of = []; this.mine = -1; this._p = new THREE.Vector3(); this._q = new THREE.Vector3(); }
  begin(gear, mine) { this.of = gear.map((g) => (g && BOOT_FX.of[g.bt]) || null); this.mine = mine; }
  on(ev, match) {
    const W = BOOT_FX.when, by = ev.by, F = by >= 0 ? this.of[by] : null;
    if (!F) return;
    switch (ev.type) {
      case 'shot': if (ev.kind !== 'header' && ev.kind !== 'diving' && (ev.perfect || ev.charge >= W.shot.charge)) this.burst(by, F, ev.tx - ev.x, ev.tz - ev.z, W.shot.n, match); break;
      case 'kick': if (ev.kind === 'clear') this.burst(by, F, ev.vx, ev.vz, W.clear.n, match); break;
      case 'pass': if (ev.kind !== 'headerPass' && Math.hypot(ev.tx - ev.x, ev.tz - ev.z) > W.pass.dist) this.burst(by, F, ev.tx - ev.x, ev.tz - ev.z, W.pass.n, match); break;
      case 'steal': if (ev.how === 'slide' && by === this.mine) { const p = match.players[by]; this.burst(by, F, Math.sin(p.yaw), Math.cos(p.yaw), W.slide.n, match); } break;
      default: break;
    }
  }
  /** (dx, dz) = 공이 간 쪽. 조각은 그 반대로 */
  burst(by, F, dx, dz, n) {
    const C = this.chars, fx = C.ctx.fx, l = Math.hypot(dx, dz) || 1, ux = -dx / l, uz = -dz / l;
    if (!fx || !fx.glow || !fx.dust) return;
    // 공에 가까운 발
    const L = C.getAnchor(by, 'footL', this._p), R = C.getAnchor(by, 'footR', this._q), B = C.ball.position;
    const o = (L.x - B.x) ** 2 + (L.z - B.z) ** 2 < (R.x - B.x) ** 2 + (R.z - B.z) ** 2 ? L : R;
    const M = MOVES[F.move], dark = F.shape === 'dot' || F.shape === 'shard', pool = dark ? fx.dust : fx.glow, life = F.life || BOOT_FX.life, group = F.group || 1, k = C.actors[by] ? C.actors[by].root.scale.y : 1;
    const x = o.x + ux * 0.14, y = Math.max(0.10, o.y), z = o.z + uz * 0.14;
    for (let i = 0; i < n; i++) {
      const r = (i + 0.5) / n * 2 - 1, j = Math.random(), a = r * M[2], vx = ux * M[0] * (0.6 + 0.8 * j) - uz * a, vz = uz * M[0] * (0.6 + 0.8 * j) + ux * a, vy = M[1] * (0.65 + 0.7 * Math.random());
      for (let g = 0; g < group; g++) {
        const ox = group > 1 ? (g - 1) * 0.055 : 0, oy = group > 1 ? (g === 1 ? 0.05 : 0) : 0;
        if (F.edge) { wet(pool, F.edge, 1, life * 1.05, M[5] * 1.45 * k, M[6] * 1.7 * k, SHAPE[F.shape], M[3], M[4], true, 0.9, 0); pool.emit(x + ox, y + oy, z, vx, vy, vz); }
        wet(pool, F.color, dark ? 1 : 1.25, life, M[5] * k, M[6] * k, SHAPE[F.shape], M[3], M[4], F.move !== 'float', F.alpha || (dark ? 0.95 : 1), F.edge ? 0 : 0.25);
        pool.emit(x + ox, y + oy, z, vx, vy, vz);
      }
    }
  }
}
