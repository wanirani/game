// src/sim/physics.js — 공 물리 (GDD 5장 · 6.1절, ARCHITECTURE 20.1절, 7장 10단계).
//
// 8.4절: ballGive ballKick ballFree ballSpecial predictBall ballLanding
// 안쪽: makeBall, placeBall, dropBallFrom, stepBall (10단계), goalOf, inGoalMouth, ballRadius, predictPath (한 번에 여러 틱의 예측)
// FOOTBALL2_SPEC 9.2절 0단계: setWobble(b, wob) — 무회전 흔들림 상태 b.wob 를 두는 빈 API (물리 효과는 P 단계가 넣는다).
//   공 상태의 새 칸: b.wob (null | { t0, A0, p1, p2, p3 }), b.settle (가슴 받기 뒤 떨어지는 틱, 0). copyBall 이 둘 다 복사한다.
//   kick 사건의 새 칸 band (meta.band, 기본 null). steal 사건의 cls 는 how 로 고른다(stealCls). touch 사건 (드리블 터치마다).
//
// 공중:  a = −g ŷ − k|v|v + M (k/0.012) (ω × v),  부분 스텝 0.15 m (최대 8)
// 바운스: vy′ = e|vy|,  v′ = max(0.6v − 0.4 r ω백, v − μb (1+e)|vy|),  μb = 0.15 + 0.04 μ
// 구르기: 감속 μ + k v²,  옆 스핀 exp(−4 dt),  0.15 m/s 아래면 멈춤
// 경계:   20.1절 — 펜스 · 보이지 않는 벽 · 골대 · 크로스바 · 그물(안쪽 면만) · 안전 투영

import { BALANCE } from '../data/index.js';
import { clamp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit } from './events.js';
import { applyFeel } from './time.js';
import { surfaceAt, pitchOf, pitchHazard, hazardIndex } from './hazards.js';

const B = BALANCE.ball;
const F = BALANCE.field;
const G = F.goal;
const DR = BALANCE.dribble;
const L = F.halfLength;
const W = F.halfWidth;

export function ballRadius(ball) { return B.radius * ball.scale; }

export function makeBall() {
  return {
    x: 0, y: B.radius, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, px: 0, py: B.radius, pz: 0, tp: false,
    r: B.radius, scale: 1, hidden: false, mode: 'placed', owner: -1,
    lastTouch: -1, lastTouchTeam: -1, lastTouchTick: -1,
    pass: null, shot: null, sp: null, grounded: true, rolling: false, bounces: 0, exposed: 0,
    ts: 1, hitStop: 0, noTouch: 0, inGoal: -1,
    wob: null, settle: 0,
  };
}

/** 무회전 흔들림 상태를 둔다 (FOOTBALL2_SPEC 5.2.3). wob = null | { t0, A0, p1, p2, p3 }. 0단계: 칸만 — 물리는 아직 읽지 않는다. */
export function setWobble(b, wob) {
  b.wob = wob ? { t0: wob.t0, A0: wob.A0, p1: wob.p1, p2: wob.p2, p3: wob.p3 } : null;
}

/** steal 사건의 cls (FEEL F-15): 가로채기 · 발 뻗기 steal_light, 슬라이딩이 공을 따냄 tackle_clean, 나머지 steal. 시간(히트스톱)은 지금처럼 'steal'. */
function stealCls(how) {
  return how === 'intercept' || how === 'poke' ? 'steal_light' : how === 'slide' ? 'tackle_clean' : 'steal';
}

/** 킥오프의 공: (0, r, 0), placed (20.2절). */
export function placeBall(match) {
  const b = match.ball;
  releaseOwner(match);
  b.x = 0; b.y = ballRadius(b); b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0; b.wx = 0; b.wy = 0; b.wz = 0;
  b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = true;
  b.mode = 'placed'; b.owner = -1; b.pass = null; b.shot = null; b.sp = null;
  b.grounded = true; b.rolling = false; b.bounces = 0; b.exposed = 0; b.hitStop = 0; b.noTouch = 0; b.inGoal = -1; b.hidden = false;
  match.core.touch = 0; match.core.touchPush = 0; match.core.lost = 0;
}

/** 이 x 의 골문 주인 (그 골문을 지키는 팀). +X 쪽은 팀 1 의 골문. */
export function goalOf(x) { return x > 0 ? 1 : 0; }

/** 공이 골라인을 넘어 골문 안에 있는가 (16.6절 goal 검사의 조건). */
export function inGoalMouth(b) {
  return Math.abs(b.x) > L && Math.abs(b.z) <= G.halfWidth && b.y <= G.height;
}

function releaseOwner(match) {
  const b = match.ball;
  if (b.owner >= 0) match.players[b.owner].hasBall = false;
  match.teams[0].hasBall = false;
  match.teams[1].hasBall = false;
}

function touch(match, p) {
  const b = match.ball;
  b.lastTouch = p ? p.id : -1;
  b.lastTouchTeam = p ? p.team : -1;
  b.lastTouchTick = match.simTick;
  b.noTouch = 0;
}

function setHadBall(match, team) {
  match.teams[team].lastHadBall = true;
  match.teams[1 - team].lastHadBall = false;
}

/**
 * 소유를 준다. possession 사건 (how 가 'steal' 이면 steal 사건 · 타격감 · 기록도).
 * how: 'trap'|'steal'|'intercept'|'loose'|'kickoff'|'gk'|'special'|'drop'.  stealHow: steal 사건의 how.
 */
export function ballGive(match, p, how, stealHow) {
  const b = match.ball;
  const core = match.core;
  const prevPlayer = core.lastOwner;
  const prevTeam = prevPlayer >= 0 ? match.players[prevPlayer].team : -1;
  const from = b.owner;
  releaseOwner(match);
  b.mode = how === 'gk' && p.isGK ? 'held' : 'owned';
  b.owner = p.id;
  b.pass = null; b.shot = null; b.sp = null; b.hidden = false;
  b.vx = p.vx; b.vy = 0; b.vz = p.vz; b.wx = 0; b.wy = 0; b.wz = 0;
  b.exposed = 0;
  p.hasBall = true;
  match.teams[p.team].hasBall = true;
  setHadBall(match, p.team);
  touch(match, p);
  core.lastOwner = p.id;
  core.touch = 0; core.touchPush = 0; core.lost = 0;
  if (prevTeam >= 0 && prevTeam !== p.team) core.assist = { from: -1, team: -1, at: -1 };
  emit(match, 'possession', { team: p.team, player: p.id, prevTeam, prevPlayer, how });
  if (how === 'steal' || stealHow) {
    const victim = from >= 0 ? from : (prevTeam >= 0 && prevTeam !== p.team ? prevPlayer : -1);
    const sHow = stealHow || 'poke';
    emit(match, 'steal', { by: p.id, from: victim, how: sHow, x: b.x, y: b.y, z: b.z, cls: stealCls(sHow) });
    applyFeel(match, 'steal', { attacker: p.id, victim, ball: true });
    match.teams[p.team].stats.steals += 1;
    p.rec.steals += 1;
  }
}

/**
 * 가진 공을 찬다 (발 · 머리 · 손). kick 사건과 타격감. meta = { kind, foot, cls, mag, band?, feelCls? }.
 * band: 슛 단계 'tap'|'half'|'perfect'|'full'|'over' (슛이 아니면 null). feelCls: 히트스톱 · 슬로에 쓰는 등급 — 없으면 cls.
 * (0단계: 사건의 cls 는 새 이름(kick_clear · overhead · header_shot …)이어도 시간은 지금 등급으로 걸어 결과가 그대로다.)
 */
export function ballKick(match, p, vel, spin, meta) {
  const b = match.ball;
  releaseOwner(match);
  b.mode = 'free'; b.owner = -1; b.sp = null; b.hidden = false;
  b.vx = vel.x; b.vy = vel.y; b.vz = vel.z;
  b.wx = spin ? spin.x : 0; b.wy = spin ? spin.y : 0; b.wz = spin ? spin.z : 0;
  capSpeed(b);
  // 공중에서 아래로 찬 공(헤딩 · 발리의 내려찍기, el < 0)은 그 높이에서 아래로 날아가 튄다. 전에는 vy ≤ 0 이면 언제나 땅에
  // 붙였기 때문에 2.6 m 높이의 헤딩이 한 틱에 땅으로 순간이동했다 (검수에서 찾음).
  if (b.vy > 0.01) { b.grounded = false; b.rolling = false; if (b.y < ballRadius(b)) b.y = ballRadius(b); }
  else if (b.y > ballRadius(b) + 0.05) { b.grounded = false; b.rolling = false; }
  else { b.grounded = true; b.rolling = true; b.vy = 0; b.y = ballRadius(b); }
  b.bounces = 0; b.exposed = 0;
  touch(match, p);
  match.core.lastOwner = p.id;
  p.reacq = Math.max(p.reacq, DR.reacquire.kickerTicks);
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  const cls = meta.cls === undefined ? null : meta.cls;
  emit(match, 'kick', {
    by: p.id, team: p.team, kind: meta.kind, foot: meta.foot || 'R', x: b.x, y: b.y, z: b.z,
    vx: b.vx, vy: b.vy, vz: b.vz, speed, cls, mag: meta.mag == null ? null : clamp(meta.mag, 0, 1), band: meta.band || null,
  });
  applyFeel(match, meta.feelCls === undefined ? cls : meta.feelCls, { attacker: p.id, ball: true, mag: meta.mag });
}

/** 공을 물리로 풀어 놓는다. state = { x,y,z,vx,vy,vz,wx,wy,wz }. loose 사건은 부른 쪽이 낸다. */
export function ballFree(match, state, by) {
  const b = match.ball;
  releaseOwner(match);
  b.mode = 'free'; b.owner = -1; b.sp = null; b.hidden = false;
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz']) if (Number.isFinite(state[k])) b[k] = state[k];
  if (!Number.isFinite(state.wx)) { b.wx = 0; b.wy = 0; b.wz = 0; }
  const r = ballRadius(b);
  if (b.y < r) b.y = r;
  capSpeed(b);
  b.grounded = b.y <= r + 1e-6 && b.vy <= 0.01;
  b.rolling = b.grounded;
  if (b.grounded) b.vy = 0;
  b.bounces = 0; b.exposed = 0;
  if (by != null && by >= 0) { touch(match, match.players[by]); match.core.lastOwner = by; }
  projectLegal(match, b, false);
}

/** ball.mode = 'special', ball.sp = sp (필살 슛 궤적 — 물리 꺼짐). */
export function ballSpecial(match, sp) {
  const b = match.ball;
  releaseOwner(match);
  b.mode = 'special'; b.owner = -1; b.sp = sp; b.pass = null; b.shot = null;
  b.grounded = false; b.rolling = false; b.exposed = 0;
  if (sp && sp.by >= 0) { touch(match, match.players[sp.by]); match.core.lastOwner = sp.by; }
}

/** 가진 선수가 공을 놓친다 (맞음 등). 발밑에서 그 선수 속도의 절반으로 풀고 loose 사건. */
export function dropBallFrom(match, p, cause) {
  const b = match.ball;
  if (b.owner !== p.id) return;
  ballFree(match, { x: b.x, y: Math.max(b.y, ballRadius(b)), z: b.z, vx: p.vx * 0.5, vy: 0, vz: p.vz * 0.5 }, -1);
  b.lastTouch = p.id; b.lastTouchTeam = p.team;
  p.reacq = Math.max(p.reacq, DR.reacquire.victimTicks);
  emit(match, 'loose', { by: p.id, cause, x: b.x, y: b.y, z: b.z });
}

function capSpeed(b) {
  const s = Math.hypot(b.vx, b.vy, b.vz);
  if (s > B.maxSpeed) { const k = B.maxSpeed / s; b.vx *= k; b.vy *= k; b.vz *= k; }
  const w = Math.hypot(b.wx, b.wy, b.wz);
  if (w > B.spinMax) { const k = B.spinMax / w; b.wx *= k; b.wy *= k; b.wz *= k; }
}

// ── 자유 공의 적분 ──────────────────────────────────────────────────────────────
// s 는 공 모양의 객체 (진짜 match.ball 또는 예측용 사본). ctx 가 null 이면 예측: 사건 · 난수 · 훅 없음.

function envOf(match) {
  const pitch = pitchOf(match);
  const k = pitch.airDrag;
  return { g: pitch.gravity, k, mk: B.magnus * (k / B.airDragStd), gust: match.core.gust, tide: match.core.tide };
}

function airStep(s, h, env) {
  const sp = Math.hypot(s.vx, s.vy, s.vz);
  const { k, mk } = env;
  let ax = -k * sp * s.vx + mk * (s.wy * s.vz - s.wz * s.vy);
  let ay = -env.g - k * sp * s.vy + mk * (s.wz * s.vx - s.wx * s.vz);
  let az = -k * sp * s.vz + mk * (s.wx * s.vy - s.wy * s.vx);
  const gu = env.gust;
  if (gu && (gu.x !== 0 || gu.z !== 0)) { ax += gu.x * gu.air; az += gu.z * gu.air; }
  s.vx += ax * h; s.vy += ay * h; s.vz += az * h;
  s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
  const decay = Math.exp(-B.spinDecayAir * h);
  s.wx *= decay; s.wy *= decay; s.wz *= decay;
}

function groundStep(s, h, env, surf) {
  let sp = Math.hypot(s.vx, s.vz);
  const gu = env.gust;
  if (gu && (gu.x !== 0 || gu.z !== 0)) { s.vx += gu.x * gu.ground * h; s.vz += gu.z * gu.ground * h; sp = Math.hypot(s.vx, s.vz); }
  const td = env.tide;
  if (td && td.active && s.z >= td.zMin && s.z <= td.zMax) { s.vx += td.px * h; s.vz += td.pz * h; sp = Math.hypot(s.vx, s.vz); }
  if (sp > 0) {
    const dec = (surf.ballFriction + env.k * sp * sp) * h;
    const ns = sp - dec;
    if (ns < B.roll.stopSpeed) { s.vx = 0; s.vz = 0; } else { s.vx *= ns / sp; s.vz *= ns / sp; }
  }
  s.vy = 0;
  s.x += s.vx * h; s.z += s.vz * h;
  s.wy *= Math.exp(-B.spinDecayGround * h);
  const roll = Math.hypot(s.vx, s.vz);
  if (roll > 0) { const r = s.r * s.scale; s.wx = s.vz / r; s.wz = -s.vx / r; } else { s.wx = 0; s.wz = 0; }
}

function bounce(match, s, env, ctx) {
  const r = s.r * s.scale;
  const surf = ctx ? surfaceAt(match, s.x, s.z) : surfaceAt(match, s.x, s.z);
  const vyIn = Math.abs(s.vy);
  let e = surf.ballBounce;
  let plug = false;
  const sand = pitchHazard(match, 'softSand');
  if (sand && vyIn >= sand.plugVy) { e = sand.plugBounce; plug = true; }
  const bumpy = pitchHazard(match, 'bumpy');
  if (bumpy && ctx && ctx.rng && vyIn >= bumpy.minImpactVy) {
    const rng = match.rng.sim;
    const ang = (rand(rng) * 2 - 1) * bumpy.angleJitter;
    e = clamp(e + (rand(rng) * 2 - 1) * bumpy.bounceJitter, 0, 0.95);
    const c = Math.cos(ang); const sn = Math.sin(ang);
    const vx = s.vx * c - s.vz * sn; const vz = s.vx * sn + s.vz * c;
    s.vx = vx; s.vz = vz;
  }
  const sp = Math.hypot(s.vx, s.vz);
  if (sp > 1e-9) {
    const mu = B.bounce.frictionBase + B.bounce.frictionPerRoll * surf.ballFriction;
    const delta = mu * (1 + e) * vyIn;
    const ux = s.vx / sp; const uz = s.vz / sp;
    const wBack = s.wx * -uz + s.wz * ux;          // ω · (v̂ × ŷ)
    const vGrip = B.bounce.gripKeep * sp - B.bounce.gripSpin * r * wBack;
    const ns = Math.max(0, Math.max(vGrip, sp - delta));
    s.vx = ux * ns; s.vz = uz * ns;
  }
  s.wy *= B.bounce.spinKeepSide;
  s.wx *= B.bounce.spinKeepTop; s.wz *= B.bounce.spinKeepTop;
  s.y = r;
  s.vy = e * vyIn;
  s.bounces += 1;
  if (ctx) {
    emit(match, 'ballBounce', {
      x: s.x, y: s.y, z: s.z, speed: vyIn, surface: pitchOf(match).look.surfaceSound, n: s.bounces, plug, cls: 'bounce', mag: clamp(vyIn / 15, 0, 1),
    });
  }
  if (ctx && ctx.landed) ctx.landed(s);
  if (s.vy < B.bounce.minVy) { s.vy = 0; s.grounded = true; s.rolling = true; }
}

function reflect(s, nx, ny, nz, e, tangentKeep) {
  const vn = s.vx * nx + s.vy * ny + s.vz * nz;
  if (vn >= 0) return 0;
  let tx = s.vx - vn * nx; let ty = s.vy - vn * ny; let tz = s.vz - vn * nz;
  tx *= tangentKeep; ty *= tangentKeep; tz *= tangentKeep;
  const out = -vn < B.bounce.minVy ? 0 : -vn * e;
  s.vx = tx + out * nx; s.vy = ty + out * ny; s.vz = tz + out * nz;
  return -vn;
}

function wallEvent(match, s, nx, nz, speed, part, ctx) {
  if (!ctx || speed < B.bounce.minVy) return;
  emit(match, 'ballWall', { x: s.x, y: s.y, z: s.z, nx, nz, speed, part, cls: 'fence' });
  applyFeel(match, 'fence', { ball: true });
}

/** 그물에 닿기 직전의 공 속도 (netReflect 가 적는다) — net 사건은 그물을 미는 속도를 싣는다 (그물이 출렁이는 크기 · 방향) */
const NET_IN = { x: 0, y: 0, z: 0 };

function netEvent(match, s, goal, ctx) {
  if (!ctx) return;
  const speed = Math.hypot(NET_IN.x, NET_IN.y, NET_IN.z);
  if (speed < 0.5 && ctx.netQuiet) return;
  emit(match, 'net', { goal, x: s.x, y: s.y, z: s.z, vx: NET_IN.x, vy: NET_IN.y, vz: NET_IN.z, speed });
}

function netReflect(s, nx, ny, nz) {
  const vn = s.vx * nx + s.vy * ny + s.vz * nz;
  if (vn >= 0) return false;
  NET_IN.x = s.vx; NET_IN.y = s.vy; NET_IN.z = s.vz;
  const keep = B.net.damp;
  const tx = (s.vx - vn * nx) * keep; const ty = (s.vy - vn * ny) * keep; const tz = (s.vz - vn * nz) * keep;
  const out = -vn * B.net.restitution;
  s.vx = tx + out * nx; s.vy = ty + out * ny; s.vz = tz + out * nz;
  return true;
}

function posts(match, s, ctx) {
  const r = s.r * s.scale;
  const pr = G.postRadius;
  const rr = r + pr;
  for (const sx of [1, -1]) {
    const gx = sx * L;
    if (Math.abs(s.x - gx) > rr + 0.01) continue;
    // 기둥 둘 (세로)
    if (s.y <= G.height) {
      for (const sz of [1, -1]) {
        const dx = s.x - gx; const dz = s.z - sz * G.halfWidth;
        const d = Math.hypot(dx, dz);
        if (d < rr && d > 1e-9) {
          const nx = dx / d; const nz = dz / d;
          s.x = gx + nx * rr; s.z = sz * G.halfWidth + nz * rr;
          const sp = reflect(s, nx, 0, nz, BALANCE.ball.post.restitution, 1);
          if (ctx && sp > 0.5) postEvent(match, s, goalOf(gx), 'post', sp);
        }
      }
    }
    // 크로스바 (가로)
    if (Math.abs(s.z) <= G.halfWidth) {
      const dx = s.x - gx; const dy = s.y - G.height;
      const d = Math.hypot(dx, dy);
      if (d < rr && d > 1e-9) {
        const nx = dx / d; const ny = dy / d;
        s.x = gx + nx * rr; s.y = G.height + ny * rr;
        const sp = reflect(s, nx, ny, 0, BALANCE.ball.post.restitution, 1);
        if (ctx && sp > 0.5) postEvent(match, s, goalOf(gx), 'bar', sp);
      }
    }
  }
}

function postEvent(match, s, goal, part, speed) {
  emit(match, 'ballPost', { x: s.x, y: s.y, z: s.z, goal, part, speed, cls: 'post' });
  applyFeel(match, 'post', { ball: true });
}

/** 20.1절의 면. prevAx = 부분 스텝 앞의 |x|. */
function walls(match, s, prevAx, ctx) {
  const r = s.r * s.scale;
  const W2 = BALANCE.ball.wall;
  const fence = F.fenceHeight;
  // 옆면 |z| = W
  if (Math.abs(s.z) > W - r) {
    const sz = Math.sign(s.z);
    s.z = sz * (W - r);
    const part = s.y <= fence ? 'fence' : 'upper';
    const sp = reflect(s, 0, 0, -sz, part === 'fence' ? W2.fenceRestitution : W2.upperRestitution, W2.tangentKeep);
    wallEvent(match, s, 0, -sz, sp, part, ctx);
  }
  const ax = Math.abs(s.x);
  if (ax <= L - r) return;
  const sx = Math.sign(s.x);
  const goal = goalOf(s.x);
  const inNet = prevAx > L;
  const mouthZ = Math.abs(s.z) <= G.halfWidth - r;
  const mouthY = s.y <= G.height - r;
  if (inNet) {
    // 그물 안: 뒤 · 옆 · 지붕은 안쪽 면만
    if (ax > L + G.depth - r) { s.x = sx * (L + G.depth - r); if (netReflect(s, -sx, 0, 0)) netEvent(match, s, goal, ctx); }
    if (!mouthZ) { const sz = Math.sign(s.z); s.z = sz * (G.halfWidth - r); if (netReflect(s, 0, 0, -sz)) netEvent(match, s, goal, ctx); }
    if (!mouthY) {
      s.y = G.height - r;
      if (netReflect(s, 0, -1, 0)) {
        netEvent(match, s, goal, ctx);
        if (ctx) emit(match, 'ballWall', { x: s.x, y: s.y, z: s.z, nx: 0, nz: 0, speed: Math.abs(s.vy) + 0.001, part: 'roof', cls: 'fence' });
      }
    }
    return;
  }
  if (mouthZ && mouthY) {
    // 골문 입구로 들어간다. 그물 뒤만 막는다.
    if (ax > L + G.depth - r) { s.x = sx * (L + G.depth - r); if (netReflect(s, -sx, 0, 0)) netEvent(match, s, goal, ctx); }
    return;
  }
  s.x = sx * (L - r);
  const part = s.y > G.height || s.y > fence ? 'upper' : 'fence';
  const sp = reflect(s, -sx, 0, 0, part === 'fence' ? W2.fenceRestitution : W2.upperRestitution, W2.tangentKeep);
  wallEvent(match, s, -sx, 0, sp, part, ctx);
}

function bumpers(match, s, ctx) {
  const h = pitchHazard(match, 'bumper');
  if (!h) return;
  const idx = hazardIndex(match, 'bumper');
  if (idx < 0 || match.hazards[idx].stage !== 'active') return;
  const r = s.r * s.scale;
  const R = h.radius + r;
  if (s.y > h.height + r) return;
  for (const it of h.items) {
    const dx = s.x - it.x; const dz = s.z - it.z;
    const d = Math.hypot(dx, dz);
    if (d >= R || d < 1e-9) continue;
    const nx = dx / d; const nz = dz / d;
    s.x = it.x + nx * R; s.z = it.z + nz * R;
    const vn = s.vx * nx + s.vz * nz;
    if (vn >= 0) continue;
    const out = Math.max(h.minOutSpeed, -vn * h.restitution);
    s.vx += (-vn + out) * nx; s.vz += (-vn + out) * nz;
    if (ctx) {
      emit(match, 'hazard', { kind: 'bumper', idx, stage: 'hit', x: it.x, z: it.z, r: h.radius, dx: nx, dz: nz, ticks: 0, victims: [], ball: true, cls: 'hazard' });
      applyFeel(match, 'hazard', { ball: true });
    }
  }
}

/** 20.1절의 공 영역 밖이면 가장 가까운 면 안쪽으로 (속도 −0.4×). */
export function projectLegal(match, s, real) {
  const r = s.r * s.scale;
  let moved = false;
  let nxv = 0; let nzv = 0;
  if (s.y < r) { s.y = r; if (s.vy < 0) s.vy *= -0.4; }
  if (Math.abs(s.z) > W - r) { const sz = Math.sign(s.z); s.z = sz * (W - r); if (s.vz * sz > 0) s.vz *= -0.4; moved = true; nzv = -sz; }
  const ax = Math.abs(s.x);
  const sx = Math.sign(s.x);
  const inside = Math.abs(s.z) <= G.halfWidth - r && s.y <= G.height - r;
  if (ax > L - r && !inside) {
    s.x = sx * (L - r); if (s.vx * sx > 0) s.vx *= -0.4; moved = true; nxv = -sx;
  } else if (ax > L + G.depth - r) {
    s.x = sx * (L + G.depth - r); if (s.vx * sx > 0) s.vx *= -0.4; moved = true; nxv = -sx;
  }
  if (moved && real && Math.hypot(s.vx, s.vy, s.vz) > 1) {
    emit(match, 'ballWall', { x: s.x, y: s.y, z: s.z, nx: nxv, nz: nzv, speed: Math.hypot(s.vx, s.vy, s.vz), part: 'upper', cls: 'fence' });
  }
}

/** 자유 공 한 틱. ctx = { rng, hooks, netQuiet } 또는 null(예측). */
function freeTick(match, s, dtTotal, env, ctx) {
  const sp = Math.hypot(s.vx, s.vy, s.vz);
  const n = clamp(Math.ceil((sp * dtTotal) / B.substepDistance), 1, 8);
  const h = dtTotal / n;
  for (let i = 0; i < n; i++) {
    const prevAx = Math.abs(s.x);
    const r = s.r * s.scale;
    if (s.grounded && s.vy <= 0.01) {
      groundStep(s, h, env, surfaceAt(match, s.x, s.z));
    } else {
      s.grounded = false; s.rolling = false;
      airStep(s, h, env);
      if (s.y < r && s.vy < 0) bounce(match, s, env, ctx);
    }
    posts(match, s, ctx);
    walls(match, s, prevAx, ctx);
    bumpers(match, s, ctx);
    if (ctx && ctx.hooks) {
      if (ctx.hooks.capture(match)) return true;
      ctx.hooks.bodies(match);
      if (match.ball.mode !== 'free') return true;
    }
  }
  capSpeed(s);
  return false;
}

// ── 10단계 ─────────────────────────────────────────────────────────────────────

function dribble(match) {
  const b = match.ball;
  const p = match.players[b.owner];
  const core = match.core;
  const dt = b.ts / 60;
  if (dt <= 0) return;
  const sprint = p.sprinting && p.speed > p.d.runSpeed * 0.9;
  const off = p.state === 'charge' || p.state === 'kick' ? DR.offsetCharge : sprint ? DR.offsetSprint : DR.offsetRun;
  if (p.speed > 0.5) {
    const period = sprint ? DR.touchPeriodSprint : DR.touchPeriodRun;
    core.touch += p.ts;
    if (core.touch >= period) {
      core.touch -= period;
      core.touchPush = sprint ? DR.touchPushSprint : DR.touchPushRun;
      if (sprint) b.exposed = Math.max(b.exposed, DR.exposed.sprintTouchTicks);
      emit(match, 'touch', { by: p.id, x: b.x, z: b.z, sprint });
    }
    core.touchPush = Math.max(0, core.touchPush - (DR.touchPushSprint / 9) * p.ts);
  } else { core.touch = 0; core.touchPush = 0; }
  const r = ballRadius(b);
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  const tx = clamp(p.x + fx * (off + core.touchPush), -(L - 2 * r), L - 2 * r);
  const tz = clamp(p.z + fz * (off + core.touchPush), -(W - 2 * r), W - 2 * r);
  b.vx = p.vx + (tx - b.x) * DR.followGain;
  b.vz = p.vz + (tz - b.z) * DR.followGain;
  b.vy = 0;
  b.x += b.vx * dt; b.z += b.vz * dt; b.y = r;
  b.grounded = true; b.rolling = true; b.bounces = 0;
  const sp = Math.hypot(b.vx, b.vz);
  if (sp > 0) { b.wx = b.vz / r; b.wz = -b.vx / r; } else { b.wx = 0; b.wz = 0; }
  b.wy = 0;
  if (b.exposed > 0) b.exposed = Math.max(0, b.exposed - b.ts);
  projectLegal(match, b, false);
  const d = Math.hypot(b.x - p.x, b.z - p.z);
  if (d > DR.controlRadius) {
    core.lost += b.ts;
    if (core.lost >= DR.lostTicks) { core.lost = 0; dropBallFrom(match, p, 'lost'); }
  } else core.lost = 0;
}

function held(match) {
  const b = match.ball;
  const p = match.players[b.owner];
  b.x = p.x + Math.sin(p.yaw) * 0.35; b.z = p.z + Math.cos(p.yaw) * 0.35; b.y = 1.0;
  b.vx = p.vx; b.vy = 0; b.vz = p.vz; b.wx = 0; b.wy = 0; b.wz = 0;
  b.grounded = false; b.rolling = false;
  projectLegal(match, b, false);
}

/**
 * 7장 10단계. hooks = { capture(match) → bool, bodies(match) } — 받기 · 가로채기 · 골키퍼 잡기와 몸 (play 에서만).
 * play 가 아닌 단계에서는 그물 안 공 같은 연출 물리만 돈다 (난수 · 훅 없음).
 */
export function stepBall(match, hooks) {
  const b = match.ball;
  const play = match.phase === 'play';
  if (b.mode === 'owned') { if (play) dribble(match); }
  else if (b.mode === 'held') held(match);
  else if (b.mode === 'free') {
    const dt = b.ts / 60;
    if (dt > 0) {
      const env = envOf(match);
      const ctx = play ? { rng: true, hooks, netQuiet: true } : { rng: false, hooks: null, netQuiet: true };
      freeTick(match, b, dt, env, ctx);
    }
    if (b.mode === 'free') {
      const sp = Math.hypot(b.vx, b.vy, b.vz);
      if (b.shot && b.grounded && sp < 2) b.shot = null;
      if (b.pass && sp < 0.5) b.pass = null;
      if (b.shot && b.shot.after > 0) b.shot.after = Math.max(0, b.shot.after - b.ts);
    }
  }
  if (b.mode === 'free' || b.mode === 'special') projectLegal(match, b, play);
  b.inGoal = Math.abs(b.x) > L && Math.abs(b.z) <= G.halfWidth && b.y <= G.height ? goalOf(b.x) : -1;
}

// ── 예측 ───────────────────────────────────────────────────────────────────────

function copyBall(b) {
  return { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz, r: b.r, scale: b.scale, grounded: b.grounded, rolling: b.rolling, bounces: b.bounces, wob: b.wob || null, settle: b.settle || 0 };
}

/** ticks 뒤의 공 위치를 out{x,y,z} 에. 상태를 고치지 않는다. 자유 공이 아니면 지금 자리. */
export function predictBall(match, ticks, out) {
  const b = match.ball;
  out.x = b.x; out.y = b.y; out.z = b.z;
  if (b.mode !== 'free' || ticks <= 0) return out;
  const s = copyBall(b);
  const env = envOf(match);
  const n = Math.min(Math.round(ticks), 1200);
  for (let i = 0; i < n; i++) freeTick(match, s, 1 / 60, env, null);
  out.x = s.x; out.y = s.y; out.z = s.z;
  return out;
}

/**
 * 한 번의 예측으로 1…ticks 틱 뒤 자리를 every 틱마다 out 에 채운다 (out[k] = {t, x, y, z}).
 * 돌려준 값은 채운 칸 수. 자유 공이 아니면 0. 상태를 고치지 않는다 (공중 동작의 판단 · simview 의 궤적).
 */
export function predictPath(match, ticks, every, out) {
  const b = match.ball;
  if (b.mode !== 'free' || ticks <= 0) return 0;
  const s = copyBall(b);
  const env = envOf(match);
  const n = Math.min(Math.round(ticks), 1200);
  const k = Math.max(1, Math.round(every));
  let c = 0;
  for (let i = 1; i <= n; i++) {
    freeTick(match, s, 1 / 60, env, null);
    if (i % k !== 0) continue;
    if (!out[c]) out[c] = { t: 0, x: 0, y: 0, z: 0 };
    const o = out[c++];
    o.t = i; o.x = s.x; o.y = s.y; o.z = s.z;
  }
  return c;
}

/**
 * 가상의 자유 공을 state = { x, y, z, vx, vy, vz, wx, wy, wz } 에서 ticks 틱 적분한 자리를 out{x,y,z} 에 (예측과 같은 적분기 ·
 * 바람 · 조수, 사건 · 난수 없음). 공의 상태를 고치지 않는다 — 크로스의 발사 속도를 푸는 데 쓴다 (actions.releaseCross).
 */
export function simulateLaunch(match, state, ticks, out) {
  const b = match.ball;
  const s = {
    x: state.x, y: state.y, z: state.z, vx: state.vx, vy: state.vy, vz: state.vz,
    wx: state.wx || 0, wy: state.wy || 0, wz: state.wz || 0, r: b.r, scale: b.scale, grounded: false, rolling: false, bounces: 0,
    wob: state.wob || null, settle: 0,
  };
  const env = envOf(match);
  const n = Math.min(Math.max(0, Math.round(ticks)), 1200);
  for (let i = 0; i < n; i++) freeTick(match, s, 1 / 60, env, null);
  out.x = s.x; out.y = s.y; out.z = s.z;
  return out;
}

/** 다음에 땅에 닿는 자리와 남은 틱 out{x,z,t}. 굴러가는 중(또는 자유 공이 아님)이면 false. */
export function ballLanding(match, out) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded) return false;
  const s = copyBall(b);
  const env = envOf(match);
  for (let t = 1; t <= 900; t++) {
    const before = s.bounces;
    const wasAir = !s.grounded;
    freeTick(match, s, 1 / 60, env, null);
    if (s.bounces > before || (wasAir && s.grounded)) { out.x = s.x; out.z = s.z; out.t = t; return true; }
  }
  return false;
}
