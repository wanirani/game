// src/sim/specials/defense.js — 필살 수비 다섯 가지 (GDD 9.5, ARCHITECTURE 14.5 (마) · 20.3 · 20.6절).
//
//   shock  지면 충격파   반경이 틱당 0.75 m 씩 4.5 m 까지. 닿은 상대 균형 100 · 위 5.5 · 바깥 4 (0.6 m 넘게 뜨면 면제).
//                         범위 안의 공(가진 선수의 것도)은 14 m/s 로 시전자에게 — 1 m 안에 오면 시전자가 갖는다
//   rush   직선 돌진 태클 20 m/s · 24틱. 정면 ±30° 의 공 가진 선수 자동 조준. 공 가진 선수 = 넉다운 + 공은 시전자, 회복 6틱
//   pull   끌어당김       정면 부채꼴 12 m · 반각 25°. 자유 공은 30 m/s² (최고 18)로, 공 가진 선수는 0.5배로 느려지고 12틱 뒤
//                         `힘 < 수비 + 3` 이면 공을 빼앗긴다. 상대는 5 m/s 로 끌려오고 끝날 때 2 m 안이면 30틱 휘청.
//                         지나는 일반 슛 속도 ×0.7, 필살 슛 S −8 (각각 한 번)
//   wall   방벽           3 m 앞, 폭 7 · 높이 3.2 · 두께 0.6, 150틱. 상대 선수와 공을 막는다 (반발 0.5). 필살 슛은 shot.js 가 깎는다
//   freeze 범위 속박      5 m 앞(9 m · ±40° 안의 공 가진 선수가 있으면 그 발밑)에 반경 3.5 m 예고 원 → 12틱 뒤 90틱 속박(최소 45),
//                         그 뒤 60틱 상대만 0.5배로 느려지는 장판
//
// 돌파와의 힘겨루기는 돌파 쪽(dribble.js)이 판정한다 — 여기서는 겨루는 중인 돌파 시전자를 건드리지 않는다.

import { BALANCE } from '../../data/index.js';
import { clamp } from '../../core/math.js';
import { emit } from '../events.js';
import { applyFeel } from '../time.js';
import { setState, refreshInv, stagger, stun, isHittable } from '../players.js';
import { ballGive, ballFree, ballRadius } from '../physics.js';
import {
  SP, L, W, PR, BR, emitSpecial, finish, spawnEnt, endEnt, entById, specialHit, isOpponent, segDist, clampPlayer,
  impact, spawnSummonProp, summonEvent,
} from './common.js';
import { DUEL_DRIBBLE } from './duel.js';
import { ultLoss } from './ultimate.js';

const DF = SP.defense;
const TAKE_DIST = 1.0;            // 끌려온 공을 시전자가 갖는 거리 (m)
const PULL_STOP = 1.2;            // 끌려오는 상대가 멈추는 시전자와의 거리 (m)
const SHOCK_BALL_MAX_Y = 1.5;     // 충격파가 끌어오는 공의 최고 높이 (m)
const RUSH_AIM_RANGE = 10;        // 돌진 태클이 자동 조준하는 거리 (8 m 돌진 + 반경)
const HIT_STATES = ['stagger', 'launched', 'down', 'getup', 'stun', 'out'];

function timing(arch) {
  const a = DF[arch];
  switch (arch) {
    case 'wall': case 'freeze': return { W: a.windup, A: 0, Rc: a.recovery };
    default: return { W: a.windup, A: a.active, Rc: a.recovery };
  }
}

/** 수비 시전자의 겨냥: 사람은 컷인 끝의 스틱, 아니면 공 가진 상대 · 공 쪽, 그것도 없으면 바라보는 쪽. */
function headingFor(match, R, p) {
  const m = Math.hypot(R.aimX, R.aimZ);
  if (p.ctrl >= 0 && m > 0.2) return { x: R.aimX / m, z: R.aimZ / m };
  const b = match.ball;
  let tx = b.x; let tz = b.z;
  if (b.mode === 'owned' && b.owner >= 0) { const c = match.players[b.owner]; tx = c.x; tz = c.z; }
  const dx = tx - p.x; const dz = tz - p.z; const n = Math.hypot(dx, dz);
  if (n > 0.3) return { x: dx / n, z: dz / n };
  return { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
}

/** 지금 공을 가진 상대 선수 (없으면 null). */
function carrierOf(match, R) {
  const b = match.ball;
  if (b.mode !== 'owned' || b.owner < 0) return null;
  const c = match.players[b.owner];
  return c.team !== R.team ? c : null;
}

/** 이 선수가 지금 힘겨루기를 하는 필살 돌파(dash · whirl · ride)의 시전자인가. */
function dueling(match, q) {
  if (q.state !== 'special') return false;
  for (const D of match.spx.live) {
    if (D.by === q.id && D.kind === 'dribble' && D.phase === 'active' && DUEL_DRIBBLE.includes(D.arch)) return true;
  }
  return false;
}

export function startDefense(match, R) {
  const p = match.players[R.by];
  const T = timing(R.arch);
  const f = headingFor(match, R, p);
  R.phase = 'windup';
  R.data.W = T.W; R.data.A = T.A; R.data.Rc = T.Rc;
  R.data.fx = f.x; R.data.fz = f.z;
  R.data.hits = [];
  R.data.n = 0;
  p.vx = 0; p.vz = 0;
  p.yaw = Math.atan2(f.x, f.z);
  setState(match, p, 'special', {
    sub: 'defense',
    act: {
      id: R.id, archetype: R.arch, element: R.element, stage: 'windup', windup: T.W, active: T.A, recovery: T.Rc,
      inv: false, launch: null, guard: null, slow: 1, pre: 0, ultPre: 0, data: { rid: R.rid, solo: false },
    },
  });
  let tx = p.x; let tz = p.z;
  switch (R.arch) {
    case 'rush': tx += f.x * DF.rush.speed * T.A / 60; tz += f.z * DF.rush.speed * T.A / 60; break;
    case 'pull': tx += f.x * DF.pull.range; tz += f.z * DF.pull.range; break;
    case 'wall': tx += f.x * DF.wall.distance; tz += f.z * DF.wall.distance; break;
    case 'freeze': { const c = freezeCenter(match, R, p, f); tx = c.x; tz = c.z; break; }
    default: break;
  }
  tx = clamp(tx, -(L - PR), L - PR); tz = clamp(tz, -(W - PR), W - PR);
  emitSpecial(match, R, 'windup', { ticks: T.W, slow: 1, tx, ty: 0, tz });
  // 20.6절: 수비(rush · shock)의 소환물은 준비 동작 첫 틱에 C + l × 1.5
  if (R.summon) {
    const lx = f.z; const lz = -f.x;
    spawnSummonProp(match, R, p.x + lx * 1.5, p.z + lz * 1.5, p.yaw, 'stand');
  }
  if (R.arch === 'freeze') {
    // 예고 원: 준비 동작 동안 armed = false
    const e = spawnEnt(match, R, 'freeze', { x: tx, y: 0, z: tz, yaw: 0, sx: DF.freeze.radius, sy: 0.1, sz: DF.freeze.radius, life: 0, data: { armed: false } });
    R.data.freeze = e.id;
  }
}

/** 속박 원의 가운데: 9 m · ±40° 안의 공 가진 상대의 발밑, 아니면 5 m 앞. */
function freezeCenter(match, R, p, f) {
  const FZ = DF.freeze;
  const c = carrierOf(match, R);
  if (c) {
    const dx = c.x - p.x; const dz = c.z - p.z; const d = Math.hypot(dx, dz);
    if (d <= FZ.autoAimRange && d > 1e-6 && (dx * f.x + dz * f.z) / d >= Math.cos(FZ.autoAimArc)) return { x: c.x, z: c.z };
  }
  return { x: clamp(p.x + f.x * FZ.ahead, -(L - 1), L - 1), z: clamp(p.z + f.z * FZ.ahead, -(W - 1), W - 1) };
}

export function tickDefense(match, R) {
  const p = match.players[R.by];
  if (p.state !== 'special' || !p.act || !p.act.data || p.act.data.rid !== R.rid) {
    // interrupted ② — pull 의 맞음 (끌려오던 공은 그 틱의 속도 그대로 free 로 남는다)
    finish(match, R, 'interrupted', p.x, 1, p.z);
    return;
  }
  const D = R.data;
  if (R.phase === 'windup') {
    p.vx = 0; p.vz = 0;
    if (p.stateTick < D.W - 1e-9) return;
    release(match, R, p);
    if (R.phase !== 'active') return;
  }
  if (R.phase === 'active') {
    activeTick(match, R, p);
    if (R.phase !== 'active') return;
    if (p.stateTick >= D.W + D.A - 1e-9) toRecovery(match, R, p, D.Rc);
    return;
  }
  if (R.phase === 'recovery') {
    p.vx *= 0.7; p.vz *= 0.7;
    homeBall(match, R, p);
    if (p.stateTick >= D.recEnd - 1e-9) {
      finish(match, R, 'done', p.x, 1, p.z);
      setState(match, p, 'idle');
    }
  }
}

function release(match, R, p) {
  const D = R.data;
  emitSpecial(match, R, 'release', { x: p.x, y: 1, z: p.z, dx: D.fx, dz: D.fz, power: R.power, cls: 'special_release' });
  applyFeel(match, 'special_release', { attacker: p.id });
  switch (R.arch) {
    case 'shock': {
      const e = spawnEnt(match, R, 'shock', { x: p.x, y: 0, z: p.z, yaw: 0, sx: 0, sy: 0.6, sz: 0, life: D.A, data: { rMax: DF.shock.radius } });
      D.shock = e.id; D.radius = 0;
      break;
    }
    case 'rush': {
      // 정면 ±30° 의 공 가진 상대를 자동으로 겨냥
      const c = carrierOf(match, R);
      if (c) {
        const dx = c.x - p.x; const dz = c.z - p.z; const d = Math.hypot(dx, dz);
        if (d > 1e-6 && d <= RUSH_AIM_RANGE && (dx * D.fx + dz * D.fz) / d >= Math.cos(DF.rush.aimArc)) { D.fx = dx / d; D.fz = dz / d; }
      }
      p.yaw = Math.atan2(D.fx, D.fz);
      break;
    }
    case 'pull': {
      const e = spawnEnt(match, R, 'pull', { x: p.x, y: 1, z: p.z, yaw: p.yaw, sx: DF.pull.range, sy: 1, sz: DF.pull.halfAngle, life: 0, data: { target: -1, tx: p.x + D.fx * DF.pull.range, ty: 0.5, tz: p.z + D.fz * DF.pull.range } });
      D.pull = e.id; D.hold = {}; D.slowedShot = -1; D.spHit = -1;
      break;
    }
    case 'wall': {
      const WL = DF.wall;
      const x = clamp(p.x + D.fx * WL.distance, -(L - 0.3), L - 0.3);
      const z = clamp(p.z + D.fz * WL.distance, -W, W);
      spawnEnt(match, R, 'wall', { x, y: 0, z, yaw: p.yaw, sx: WL.width, sy: WL.height, sz: WL.thickness, life: WL.ticks, data: { power: R.power } });
      break;
    }
    case 'freeze': armFreeze(match, R, p); break;
    default: break;
  }
  if (R.summon && R.summonEnt >= 0) summonEvent(match, R, 'act', entById(match, R.summonEnt));
  if (D.A > 0) {
    R.phase = 'active';
    p.act.stage = 'active';
    p.act.inv = R.arch !== 'pull';     // 20.3절 ②: pull 은 발동 중 맞으면 끊긴다 (계약과 다름: 등 뒤만이 아니라 어느 쪽이든)
    refreshInv(p);
  } else toRecovery(match, R, p, D.Rc);
}

function toRecovery(match, R, p, ticks) {
  const D = R.data;
  if (R.arch === 'pull' && R.phase === 'active') {
    // 끝날 때 2 m 안의 상대는 30틱 휘청
    const PL = DF.pull;
    for (const q of match.players) {
      if (!isOpponent(R, q) || q.isGK || HIT_STATES.includes(q.state) || q.inv || !isHittable(match, q)) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) > PL.endStaggerRadius + PR) continue;
      stagger(match, q, { ticks: PL.endStaggerTicks, kx: 0, kz: 0, by: p.id, sub: 'heavy', from: 'front' });
    }
    if (D.pull >= 0) endEnt(match, D.pull, 'done');
  }
  R.phase = 'recovery';
  p.act.stage = 'recovery';
  p.act.inv = false;
  refreshInv(p);
  D.recEnd = p.stateTick + ticks;
}

function activeTick(match, R, p) {
  switch (R.arch) {
    case 'shock': shockTick(match, R, p); break;
    case 'rush': rushTick(match, R, p); break;
    case 'pull': pullTick(match, R, p); break;
    default: break;
  }
}

// ── shock ────────────────────────────────────────────────────────────────────

function shockTick(match, R, p) {
  const S = DF.shock;
  const D = R.data;
  p.vx = 0; p.vz = 0;
  D.n += 1;
  const r = Math.min(S.radius, D.n * S.expandPerTick);
  D.radius = r;
  const e = entById(match, D.shock);
  if (e) { e.sx = r; e.sz = r; }
  const victims = [];
  for (const q of match.players) {
    if (!isOpponent(R, q) || D.hits.includes(q.id) || dueling(match, q)) continue;
    if (q.state === 'down' || q.state === 'getup') continue;
    const dx = q.x - p.x; const dz = q.z - p.z; const d = Math.hypot(dx, dz);
    if (d > r + PR) continue;
    D.hits.push(q.id);
    if (q.y > S.airborneImmuneY) continue;
    const n = d > 1e-6 ? d : 1;
    const ux = d > 1e-6 ? dx / n : D.fx; const uz = d > 1e-6 ? dz / n : D.fz;
    const res = specialHit(match, R, q.id, { poise: S.poise, launch: { x: ux * S.launchOut, y: S.launchUp, z: uz * S.launchOut }, point: { x: q.x, y: 0.5, z: q.z }, dir: { x: ux, z: uz } });
    if (res.hit) victims.push(q.id);
  }
  breakClones(match, R, p.x, p.z, r);
  if (victims.length) impact(match, R, 'player', victims, p.x, 0, p.z, R.power);
  // 범위 안의 자유 공은 시전자에게 날아온다 (맞은 선수가 흘린 공도)
  const b = match.ball;
  if (!D.homing && b.mode === 'free' && b.y <= SHOCK_BALL_MAX_Y && Math.hypot(b.x - p.x, b.z - p.z) <= r + BR) {
    D.homing = true;
    D.homeTouch = -1;
    aimBallAt(b, p, S.ballHomeSpeed);
    D.homeTouch = b.lastTouchTick;
    impact(match, R, 'ball', [], b.x, b.y, b.z, R.power);
  }
  homeBall(match, R, p);
}

function aimBallAt(b, p, v) {
  const dx = p.x - b.x; const dz = p.z - b.z; const n = Math.hypot(dx, dz) || 1;
  b.vx = (dx / n) * v; b.vz = (dz / n) * v; b.vy = Math.max(0, Math.min(b.vy, 1));
  b.wx = 0; b.wy = 0; b.wz = 0;
}

/** 끌어오는 공이 시전자 1 m 안에 오면 갖는다 (다른 누가 먼저 건드리면 그만). */
function homeBall(match, R, p) {
  const D = R.data;
  if (!D.homing) return;
  const b = match.ball;
  if (b.mode !== 'free' || b.lastTouchTick !== D.homeTouch) { D.homing = false; return; }
  if (Math.hypot(b.x - p.x, b.z - p.z) <= TAKE_DIST + PR && b.y <= 2) {
    D.homing = false;
    takeBall(match, R, p);
  }
}

function takeBall(match, R, p) {
  const b = match.ball;
  const fromOpp = b.lastTouchTeam >= 0 && b.lastTouchTeam !== p.team;
  ballGive(match, p, 'special', fromOpp ? 'special' : undefined);
}

// ── rush ─────────────────────────────────────────────────────────────────────

function rushTick(match, R, p) {
  const RU = DF.rush;
  const D = R.data;
  p.vx = D.fx * RU.speed; p.vz = D.fz * RU.speed;
  p.yaw = Math.atan2(D.fx, D.fz);
  const e = R.summonEnt >= 0 ? entById(match, R.summonEnt) : null;
  if (e) {
    // 소환한 전차가 나란히 달린다
    e.px = e.x; e.pz = e.z;
    e.x = clamp(p.x + D.fz * 1.5, -(L + 1), L + 1); e.z = clamp(p.z - D.fx * 1.5, -W, W); e.yaw = p.yaw;
    R.data.sumPos = [e.x, e.y, e.z, e.yaw];
  }
  breakClones(match, R, p.x, p.z, RU.hitRadius + PR);
  for (const q of match.players) {
    if (!isOpponent(R, q) || D.hits.includes(q.id) || dueling(match, q)) continue;
    if (q.state === 'down' || q.state === 'getup' || q.y > 1.2) continue;
    if (segDist(q.x, q.z, p.px, p.pz, p.x, p.z) > RU.hitRadius + PR) continue;
    D.hits.push(q.id);
    const point = { x: q.x, y: 1, z: q.z };
    const dir = { x: D.fx, z: D.fz };
    if (q.hasBall && !q.inv && isHittable(match, q)) {
      // 공 가진 선수: 공은 시전자 소유, 넉다운 (균형을 넘는 값)
      ballGive(match, p, 'steal', 'special');
      const res = specialHit(match, R, q.id, { poise: Math.max(RU.poiseCarrier, q.poise + 1), launch: { x: D.fx * RU.knockback, y: 3, z: D.fz * RU.knockback }, point, dir, pop: 0 });
      impact(match, R, 'player', [q.id], q.x, 1, q.z, R.power);
      void res;
      toRecovery(match, R, p, RU.hitRecovery);
      p.vx *= 0.3; p.vz *= 0.3;
      return;
    }
    const res = specialHit(match, R, q.id, { poise: RU.poiseOther, hitstun: 20, knock: { x: D.fx * RU.knockback, z: D.fz * RU.knockback }, point, dir });
    if (res.hit) impact(match, R, 'player', [q.id], q.x, 1, q.z, R.power);
  }
}

// ── pull ─────────────────────────────────────────────────────────────────────

function inCone(R, p, x, z) {
  const PL = DF.pull;
  const dx = x - p.x; const dz = z - p.z; const d = Math.hypot(dx, dz);
  if (d > PL.range) return false;
  if (d < 1e-6) return true;
  return (dx * R.data.fx + dz * R.data.fz) / d >= Math.cos(PL.halfAngle);
}

function pullTick(match, R, p) {
  const PL = DF.pull;
  const D = R.data;
  const dt = match.time.scale / 60;
  p.vx = 0; p.vz = 0;
  p.yaw = Math.atan2(D.fx, D.fz);
  const b = match.ball;
  let target = -1; let tx = p.x + D.fx * PL.range; let ty = 0.5; let tz = p.z + D.fz * PL.range;
  // 공
  if (b.mode === 'free' && inCone(R, p, b.x, b.z) && b.y <= 3) {
    const shot = b.shot;
    if (shot && shot.team !== R.team) {
      // 지나는 일반 슛: 속도 ×0.7 (한 번)
      const key = shot.tick * 16 + shot.by;
      if (D.slowedShot !== key) {
        D.slowedShot = key;
        b.vx *= PL.shotSlowScale; b.vy *= PL.shotSlowScale; b.vz *= PL.shotSlowScale;
        impact(match, R, 'ball', [], b.x, b.y, b.z, R.power);
      }
    } else {
      const dx = p.x - b.x; const dz = p.z - b.z; const n = Math.hypot(dx, dz) || 1;
      b.vx += (dx / n) * PL.ballAccel * dt; b.vz += (dz / n) * PL.ballAccel * dt;
      const h = Math.hypot(b.vx, b.vz);
      if (h > PL.ballMaxSpeed) { b.vx *= PL.ballMaxSpeed / h; b.vz *= PL.ballMaxSpeed / h; }
      if (b.pass) b.pass = null;
      target = 'ball'; tx = b.x; ty = b.y; tz = b.z;
      if (n <= TAKE_DIST + PR && b.y <= 2) takeBall(match, R, p);
    }
  } else if (b.mode === 'special' && b.sp && b.sp.team !== R.team && b.sp.stage === 'fly' && inCone(R, p, b.x, b.z)) {
    // 지나는 필살 슛: S −8 (한 번)
    const SR = match.spx.live.find((S) => S.rid === b.sp.aux.rid) || null;
    if (D.spHit !== b.sp.aux.rid) {
      D.spHit = b.sp.aux.rid;
      b.sp.power -= PL.specialShotLoss * (SR ? ultLoss(SR, 'blocker') : 1);
      impact(match, R, 'ball', [], b.x, b.y, b.z, b.sp.power);
    }
  }
  // 공 가진 상대: 느려지고, 12틱 넘게 범위 안이면 힘 < 수비 + 3 일 때 빼앗긴다
  const c = carrierOf(match, R);
  for (const q of match.players) {
    if (!isOpponent(R, q) || q.isGK || dueling(match, q)) continue;
    if (!inCone(R, p, q.x, q.z)) { if (D.hold[q.id]) D.hold[q.id] = 0; continue; }
    if (q === c) {
      q.x -= (q.x - q.px) * (1 - PL.carrierSlowScale); q.z -= (q.z - q.pz) * (1 - PL.carrierSlowScale);
      clampPlayer(q);
      D.hold[q.id] = (D.hold[q.id] || 0) + match.time.scale;
      if (target === -1) { target = q.id; tx = q.x; ty = 1; tz = q.z; }
      if (D.hold[q.id] >= PL.carrierHoldTicks && q.stats.power < match.players[R.by].stats.defense + PL.powerMargin && !q.inv) {
        pullSteal(match, R, p, q);
      }
      continue;
    }
    if (HIT_STATES.includes(q.state) || q.inv || q.state === 'special') continue;
    const dx = p.x - q.x; const dz = p.z - q.z; const d = Math.hypot(dx, dz);
    if (d <= PULL_STOP + PR) continue;
    const k = Math.min(PL.playerDragSpeed * dt, d - (PULL_STOP + PR));
    q.x += (dx / d) * k; q.z += (dz / d) * k;
    clampPlayer(q);
    if (target === -1) { target = q.id; tx = q.x; ty = 1; tz = q.z; }
  }
  const e = entById(match, D.pull);
  if (e) { e.data.target = target; e.data.tx = tx; e.data.ty = ty; e.data.tz = tz; e.x = p.x; e.z = p.z; e.yaw = p.yaw; }
  // 줄기가 처음 무언가를 붙잡은 틱이 이 기술의 임팩트
  if (target !== -1 && !D.latched) {
    D.latched = true;
    impact(match, R, target === 'ball' ? 'ball' : 'player', target === 'ball' ? [] : [target], tx, ty, tz, R.power);
  }
  // 공을 손에 넣으면 끌어당김은 할 일을 다 했다 — 회복으로
  if (p.hasBall && R.phase === 'active') toRecovery(match, R, p, D.Rc);
}

/**
 * 끌어당김이 공 가진 상대에게서 공을 빼앗는다. 공이 시전자 손이 닿는 곳(TAKE_DIST)에 있으면 바로 갖고, 멀면(부채꼴은 12 m 까지)
 * 공을 그 선수 발밑에서 떼어 시전자 쪽으로 ballMaxSpeed 로 날린다 — 그 뒤는 자유 공의 끌어당김과 같은 길(이 틱부터 줄기가
 * 공을 붙잡고, 1 m 안에 오면 takeBall 이 steal{how:'special'} 을 낸다). 발동이 먼저 끝나면 회복 동안 homeBall 이 받는다.
 * (전에는 12 m 밖의 공을 그 자리에서 'owned' 로 주어서 드리블의 따라가기가 공을 한 틱에 2 m 씩 끌고 오다가 lostTicks 에
 * 'lost' 로 놓쳤다 — 공이 순간이동처럼 보이고 빼앗기가 대개 실패했다.)
 */
function pullSteal(match, R, p, q) {
  const b = match.ball;
  const dx = p.x - b.x; const dz = p.z - b.z; const n = Math.hypot(dx, dz);
  if (n <= TAKE_DIST + PR) { ballGive(match, p, 'steal', 'special'); return; }
  const PL = DF.pull;
  const v = PL.ballMaxSpeed;
  ballFree(match, { x: b.x, y: ballRadius(b), z: b.z, vx: (dx / n) * v, vy: 0, vz: (dz / n) * v }, q.id);
  q.reacq = Math.max(q.reacq || 0, BALANCE.dribble.reacquire.victimTicks);
  emit(match, 'loose', { by: q.id, cause: 'special', x: b.x, y: b.y, z: b.z });
  const D = R.data;
  D.homing = true;
  D.homeTouch = b.lastTouchTick;
}

// ── freeze ───────────────────────────────────────────────────────────────────

function armFreeze(match, R, p) {
  const FZ = DF.freeze;
  const e = entById(match, R.data.freeze);
  if (!e) return;
  e.data.armed = true;
  e.sy = 2;
  e.life = e.t + FZ.fieldTicks;
  const victims = [];
  for (const q of match.players) {
    if (!isOpponent(R, q) || q.inv || !isHittable(match, q)) continue;
    if (q.state === 'down' || q.state === 'getup' || q.state === 'launched') continue;
    if (Math.hypot(q.x - e.x, q.z - e.z) > FZ.radius) continue;
    q.vx = 0; q.vz = 0;
    stun(match, q, { ticks: FZ.bindTicks, by: p.id, sub: 'freeze' });
    if (q.hasBall) match.ball.exposed = Math.max(match.ball.exposed, FZ.bindTicks);
    victims.push(q.id);
  }
  breakClones(match, R, e.x, e.z, FZ.radius);
  impact(match, R, victims.length ? 'player' : 'ground', victims, e.x, 0, e.z, R.power);
}

/** 속박 장판 한 틱 (ents 의 진행에서): 상대만 0.5배 · 속박 최소 45틱. */
export function tickFreezeEnt(match, e) {
  const FZ = DF.freeze;
  for (const q of match.players) {
    if (q.team === e.team || q.state === 'out') continue;
    if (q.state === 'stun' && q.sub === 'freeze' && q.act && q.act.by === e.owner && q.stateLen < FZ.bindMinTicks) q.stateLen = FZ.bindMinTicks;
    if (!e.data.armed) continue;
    if (q.state !== 'move' && q.state !== 'idle' && q.state !== 'special') continue;
    if (Math.hypot(q.x - e.x, q.z - e.z) > FZ.radius) continue;
    q.x -= (q.x - q.px) * (1 - FZ.fieldMoveScale); q.z -= (q.z - q.pz) * (1 - FZ.fieldMoveScale);
    clampPlayer(q);
  }
}

// ── 방벽 ─────────────────────────────────────────────────────────────────────

/** 방벽 한 틱 (ents 의 진행에서): 상대 선수를 밀어내고 자유 공을 튕긴다. 동료는 지나간다. */
export function tickWallEnt(match, e) {
  const fx = Math.sin(e.yaw); const fz = Math.cos(e.yaw);
  const hw = e.sx / 2; const ht = e.sz / 2;
  for (const q of match.players) {
    if (q.team === e.team || q.state === 'out' || q.y > e.sy) continue;
    const dn = (q.x - e.x) * fx + (q.z - e.z) * fz;
    const dw = (q.x - e.x) * fz - (q.z - e.z) * fx;
    if (Math.abs(dn) >= ht + PR || Math.abs(dw) >= hw + PR) continue;
    if (dueling(match, q)) continue;   // 힘겨루기는 돌파 쪽이 판정한다
    const pn = (q.px - e.x) * fx + (q.pz - e.z) * fz;
    const side = pn >= 0 ? 1 : -1;
    const push = side * (ht + PR) - dn;
    q.x += fx * push; q.z += fz * push;
    const vn = q.vx * fx + q.vz * fz;
    if (vn * side < 0) { q.vx -= fx * vn; q.vz -= fz * vn; }
    clampPlayer(q);
  }
  const b = match.ball;
  if (b.mode !== 'free') return;
  const r = ballRadius(b);
  if (b.y - r > e.sy) return;
  const dn = (b.x - e.x) * fx + (b.z - e.z) * fz;
  const dw = (b.x - e.x) * fz - (b.z - e.z) * fx;
  if (Math.abs(dw) > hw + r) return;
  const pn = (b.px - e.x) * fx + (b.pz - e.z) * fz;
  const crossed = (pn > ht + r && dn <= ht + r) || (pn < -(ht + r) && dn >= -(ht + r)) || Math.abs(dn) < ht + r;
  if (!crossed) return;
  const side = pn >= 0 ? 1 : -1;
  const vn = b.vx * fx + b.vz * fz;
  const push = side * (ht + r + 0.01) - dn;
  b.x += fx * push; b.z += fz * push;
  if (vn * side < 0) {
    const k = 1 + DF.wall.ballRestitution;
    b.vx -= fx * vn * k; b.vz -= fz * vn * k;
  }
}

// ── 분신 깨기 (충격파 · 속박 · 돌진 태클) ─────────────────────────────────────

function breakClones(match, R, x, z, r) {
  for (let i = match.ents.length - 1; i >= 0; i--) {
    const e = match.ents[i];
    if (e.type !== 'clone' || e.team === R.team) continue;
    if (Math.hypot(e.x - x, e.z - z) > r + PR) continue;
    endEnt(match, e.id, 'broken');
  }
}

