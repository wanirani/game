// src/sim/specials/shot.js — 필살 슛 공통과 원형 여덟 (GDD 9.2 · 9.3, ARCHITECTURE 14.5 · 20.1 · 20.5절).
//# allFunctionsCalledOnLoad
//
//   startShotWindup(match, R, cine)   onCineEnd: 조준 · 목표점, 시전자 special(windup), 공 띄우기(sp.stage 'launch'), launch 슬로
//   tickShotWindup(match, R)          updateSpecials: 14.5절의 자리 → u ≥ 1 인 틱에 releaseShot
//   tickFlight(match, R)              날아가는 공 한 틱: 궤적 · 맞음 · 방벽 · 위력 · 판정면(→ clash.startClash)
//   pathAt(sp, t, out)                비행 t 틱(세계 시간) 뒤의 공 자리 — 원형마다 정해진 식 (난수 없음)
//   planeEta(match, R)                판정면까지 남은 세계 틱 (타이밍 버튼 · 골키퍼 AI 가 쓴다)
//   planeReal(match, R, k, last)      판정면까지 남은 실제 틱 (타이밍 버튼의 고리)
//
// 궤적의 정본은 GDD 9.3 의 식이다. 비행의 진행은 공의 개체 시간(ball.ts)으로 흐른다 — 히트스톱이면 서고 슬로면 느리다.
// 비행을 눈으로 따라가게 (PLAY3 2.7, special.flight): 발사에서 판정면까지가 거리와 원형에 상관없이 way[설정 flightSlow] 실제 틱이다.
// 세계의 빠르기는 wayScale 하나로 정한다: 스르르 떠나고, 고르게 날고, 만남 앞에서 다시 느려진다. 끝에서 갑자기 빨라지는 구간은 없다.
// 드롭이 오르는 동안과 사라짐이 숨은 동안은 볼 것이 적으므로 waySpeed.free 배로 지나간다 (이것도 계단 없이 이어진다).

import { BALANCE } from '../../data/index.js';
import { clamp, lerp, hyp2, hyp3 } from '../../core/math.js';
import { rand } from '../../core/rng.js';
import { emit } from '../events.js';
import { applyFeel, requestSlow, slowSoon, clearSlow, SLOW_TAG } from '../time.js';
import { setState, refreshInv, stun } from '../players.js';
import { ballSpecial, ballFree, ballRadius } from '../physics.js';
import {
  SP, L, W, G, BR, dirOf, emitSpecial, impact, spawnEnt, endEnt, entById, finish, specialHit, isOpponent, segDist,
  addOnce, swingActive, clampBallPos, setSummonEnt, summonEvent, recById, emitFlight, dutyOf, decide, showResult,
} from './common.js';
import { launchSetup, launchPose } from './choreo.js';
import { ultSummonAppear, ultRelease, tickSweeper, ultLoss } from './ultimate.js';

const SH = SP.shot;
const PW = SP.power;
const AIM = SP.aim;
const CL = SP.clash;
const FL = SP.flight;
const PLANE = L - CL.judgeDist;
const TAU = Math.PI * 2;
const SHOT_RECOVERY = 16;          // 공을 찬 뒤 시전자의 마무리 동작 (세계 틱)
const POSE = { px: 0, pz: 0, bx: 0, by: 0, bz: 0, cx: 0, cy: 0, cz: 0, v: 0 };
const TMP = { x: 0, y: 0, z: 0 };
const TMP2 = { x: 0, y: 0, z: 0 };
const NEAR = [];

/** 판정면을 넘었는가 (공격 방향 기준). */
export function pastPlane(team, x) { return x * dirOf(team) >= PLANE - 1e-9; }

/**
 * 격돌이 서는 자리인가: 판정면을 넘었고 공이 골문 입구(폭 · 높이) 안에 있다.
 * 계약과 다름: GDD 9.2 는 "판정면에 닿으면" 격돌이다. 그런데 크게 휘는 길(curve · zigzag)과 가까이서 찬 drop 의 급강하는
 * 판정면을 골문 밖(z 7 m, 높이 6 m 등)에서 지나므로, 그 자리에서 격돌하면 결과가 골일 때 startPost 가 공을 골문 안으로
 * 4 m 넘게 순간이동시켰다. 그래서 판정면을 넘은 뒤 공이 입구 안에 들어온 첫 틱에 격돌한다 — 길의 끝 T 는 언제나 입구 안이라
 * 늦어도 골라인에서 선다. 곧게 오는 슛(blast · ground · giant …)은 전과 같다.
 */
function judgeAt(team, x, y, z) {
  return pastPlane(team, x) && Math.abs(z) <= G.halfWidth && y <= G.height;
}

/** 골키퍼(상대 팀) */
export function defGk(match, team) { return match.players[(1 - team) * 5]; }

// ── 조준 (GDD 9.2) ─────────────────────────────────────────────────────────────

function aimFor(match, R, p) {
  const human = p.ctrl >= 0;
  const gk = defGk(match, R.team);
  let z;
  const m = hyp2(R.aimX, R.aimZ);
  if (human && m > 0.2) z = clamp((R.aimZ / m) * AIM.goalHalf, -AIM.goalHalf, AIM.goalHalf);
  else {
    // 중립 · AI: 골키퍼 반대쪽 1.8 m (골키퍼가 가운데면 시전자에서 먼 쪽)
    const side = Math.abs(gk.z) > 0.05 ? -Math.sign(gk.z) : (p.z >= 0 ? -1 : 1);
    z = side * AIM.autoSide;
  }
  let y = AIM.defaultY;
  switch (R.arch) {
    case 'ground': y = SH.ground.aimY; break;
    case 'drop': y = SH.drop.targetY; break;
    case 'giant': {
      y = SH.giant.radius;
      const lim = G.halfWidth - SH.giant.radius - 0.1;
      z = clamp(z, -lim, lim);
      break;
    }
    case 'vanish': if (Math.abs(z) < SH.vanish.minAimZ) z = (z === 0 ? (gk.z > 0 ? -1 : 1) : Math.sign(z)) * SH.vanish.minAimZ; break;
    default: break;
  }
  return { x: L * dirOf(R.team), y, z };
}

// ── 준비 동작 (14.5절) ─────────────────────────────────────────────────────────

export function startShotWindup(match, R) {
  const p = match.players[R.by];
  const b = match.ball;
  const T = aimFor(match, R, p);
  const dx = T.x - p.x; const dz = T.z - p.z;
  const n = hyp2(dx, dz) || 1;
  const fx = dx / n; const fz = dz / n;
  const S = launchSetup(R.arch, R.launch, R.ult);
  R.phase = 'windup';
  R.data.tx = T.x; R.data.ty = T.y; R.data.tz = T.z;
  R.data.W = S.W;
  R.data.st = { x0: p.x, z0: p.z, fx, fz, launch: R.launch, ultPre: S.ultPre, P0: { x: b.x, y: b.y, z: b.z } };
  p.yaw = Math.atan2(fx, fz);
  p.vx = 0; p.vz = 0; p.vy = 0;
  setState(match, p, 'special', {
    sub: R.kind,
    act: {
      id: R.id, archetype: R.arch, element: R.element, stage: 'windup', windup: S.W, active: 0, recovery: SHOT_RECOVERY,
      inv: true, launch: R.launch, guard: null, slow: S.slow, pre: S.pre, ultPre: S.ultPre, data: { rid: R.rid, solo: false },
    },
  });
  // 공: 띄우는 동안 아무도 건드리지 못한다 (20.5절). 마지막으로 건드린 선수는 시전자.
  ballSpecial(match, {
    id: R.id, by: p.id, team: p.team, archetype: R.arch, element: R.element, ultimate: R.ult,
    stage: 'launch', t: 0, dur: S.W, s: 0, power: R.power, power0: R.power,
    p0: { x: b.x, y: b.y, z: b.z }, target: { x: T.x, y: T.y, z: T.z }, aux: { rid: R.rid },
  });
  b.vx = 0; b.vy = 0; b.vz = 0; b.wx = 0; b.wy = 0; b.wz = 0;
  slowNow(match, S.slow, 'launch');
  match.spx.launchRid = R.rid;
  emitSpecial(match, R, 'windup', { ticks: S.W, slow: S.slow, tx: T.x, ty: T.y, tz: T.z });
  if (R.ult) ultSummonAppear(match, R, p, fx, fz);
  else if (R.summon) {
    // 필살 슛의 소환물 (트로이 목마): C − f × 3.5 (20.6절)
    const st = R.data.st;
    spawnSummonPropAt(match, R, st.x0 - fx * 3.5, st.z0 - fz * 3.5, p.yaw);
  }
}

function spawnSummonPropAt(match, R, x, z, yaw) {
  const e = spawnEnt(match, R, 'summonProp', { x, y: 0, z: clamp(z, -W, W), yaw, sx: 1, sy: 1, sz: 1, life: 0, data: { pose: 'stand' }, summon: R.summon });
  setSummonEnt(R, e);
  summonEvent(match, R, 'appear', e);
}

/** 슬로모션을 이 틱부터 풀 때까지 건다 (요청 틱이 준비 동작의 첫 틱이다 — 10.2절의 "정확히 L 실제 틱"). */
export function slowNow(match, scale, tag) {
  slowSoon(match, scale, tag);
  requestSlow(match, scale, 9999, tag, -1);
}

export function tickShotWindup(match, R) {
  const p = match.players[R.by];
  const b = match.ball;
  const st = R.data.st;
  const u = p.stateTick / R.data.W;
  launchPose(st, u, POSE);
  const ox = b.x; const oy = b.y; const oz = b.z;
  p.x = POSE.px; p.z = POSE.pz; p.y = 0; p.vx = 0; p.vz = 0;
  p.yaw = Math.atan2(st.fx, st.fz);
  if (u >= 1 - 1e-6) { releaseShot(match, R, p); return; }
  b.x = POSE.bx; b.y = POSE.by; b.z = POSE.bz;
  b.vx = (b.x - ox) * 60; b.vy = (b.y - oy) * 60; b.vz = (b.z - oz) * 60;
  const sp = b.sp;
  if (sp) { sp.t = p.stateTick; sp.s = clamp(u, 0, 1); }
}

// ── 발동 (임팩트 박자) ─────────────────────────────────────────────────────────

/** GDD 9.2 의 위력 S (발사 순간). */
export function shotPower(match, R, p, d) {
  const f = clamp(PW.distMax - PW.distSlope * (d - PW.distRef), PW.distMin, PW.distMax);
  let bonus = 0;
  if (R.arch === 'drop') bonus += SH.drop.powerBonus;
  if (R.arch === 'giant') bonus += SH.giant.powerBonus;
  if (R.ult) bonus += SP.ultimate.powerBonus;
  const charge = PW.chargeBonus * clamp(R.charge / PW.chargeMaxTicks, 0, 1);
  const noise = (rand(match.rng.sim) * 2 - 1) * PW.random;
  return R.power * f + PW.perShotStat * (p.stats.shot - 5) + bonus + charge + noise;
}

function speedOf(arch, power) {
  const a = SH[arch];
  return capped((a.speedBase || 30) + (a.speedPerPower || 0) * power);
}

/** 비행의 빠르기 상한 (PLAY3 2.7). */
function capped(v) { return Math.min(FL.cap, v); }

/** 발사에서 판정면까지의 실제 틱 (설정 '필살 슛 보여 주기'). */
function wayTicks(match) { return FL.way[match.cfg.options.flightSlow] || FL.way.normal; }

/** 비행 t 틱이 볼 것이 적은 구간인가: 드롭의 오름과 꼭대기의 멈칫 · 사라짐의 숨음. */
function quietAt(sp, t) {
  const a = sp.aux;
  if (sp.archetype === 'drop') return t < a.rise + a.hang;
  if (sp.archetype === 'vanish') return t >= a.tVis + a.tFade && t < a.tVis + a.tMid;
  return false;
}

const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** 비행 t 세계 틱의 빠르기 모양 (가운데 = 1). 끊긴 데가 없다. */
function wayShape(sp, t) {
  const V = FL.waySpeed; const u = clamp(t / Math.max(1e-6, sp.aux.tp), 0, 1);
  const g = (V.inK + (1 - V.inK) * smooth(u / V.in)) * (V.outK + (1 - V.outK) * smooth((1 - u) / V.out));
  let f = 0;                                                    // 볼 것이 적은 구간의 몫: 앞뒤 3틱을 함께 재어 이어지게
  for (let k = -2; k <= 2; k++) if (quietAt(sp, Math.max(0, t + k * 1.5))) f += 0.2;
  return g * (1 + (V.free - 1) * f);
}

const paced = (pace, sp, t) => clamp(pace * wayShape(sp, t), FL.waySpeed.min, 1);

/** 비행 t 세계 틱의 세계 빠르기. 타이밍 버튼의 고리(planeReal)도 같은 식을 쓴다. */
export function wayScale(R, sp, t) { return paced(R.data.pace, sp, t); }

/** 비행 전체가 정한 실제 틱이 되는 pace: 이분법. 공이 숨은 틱(vanish)은 세지 않아, 보이는 틱이 다른 원형과 같게 남는다.
 *  세계 빠르기는 1 을 넘지 않으므로 아주 긴 비행은 그만큼 더 걸린다. */
function wayPace(match, sp) {
  const want = wayTicks(match);
  let lo = 0.01; let hi = 3;
  const shape = [];                                            // 빠르기 모양은 pace 와 상관없다: 한 번만 셈해 두고 24번 쓴다 (쏘는 틱이 무겁지 않게)
  for (let t = 0.25; t < sp.aux.tp; t += 0.5) if (!(sp.archetype === 'vanish' && quietAt(sp, t))) shape.push(wayShape(sp, t));
  for (let i = 0; i < 24; i++) {
    const p = (lo + hi) / 2; let n = 0;
    for (let j = 0; j < shape.length; j++) n += 0.5 / clamp(p * shape[j], FL.waySpeed.min, 1);
    if (n > want) lo = p; else hi = p;
  }
  return (lo + hi) / 2;
}

/** 비행 슬로를 지금 자리의 빠르기로 맞추거나 푼다. */
function setFlightSlow(match, R, on) {
  if (on) { R.data.slowed = true; slowNow(match, wayScale(R, match.ball.sp, match.ball.sp.t), SLOW_TAG.flight); return; }
  if (!R.data.slowed) return;
  R.data.slowed = false; clearSlow(match, SLOW_TAG.flight);
}

/** 드롭이 오르는 틱: riseTicks. 멀리 차서 첫 빠르기(감속하며 오르므로 평균의 두 배)가 상한을 넘으면 그만큼 길다. */
function riseOf(a, p0) {
  return Math.max(FL.riseTicks, (2 * hyp3(a.ax - p0.x, a.ay - p0.y, a.az - p0.z) * 60) / FL.cap);
}

/** 가까운 상대의 반대쪽 (curve · zigzag 의 σ) — 스틱이 옆을 가리키면 그쪽. */
function bendSide(match, R, p, x0, z0, nx, nz) {
  const m = hyp2(R.aimX, R.aimZ);
  if (p.ctrl >= 0 && m > 0.2) {
    const s = (R.aimX * nx + R.aimZ * nz) / m;
    if (Math.abs(s) > 0.2) return s > 0 ? 1 : -1;
  }
  let best = null; let bd = 1e9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team === R.team || q.isGK || q.state === 'out') continue;
    const d = hyp2(q.x - x0, q.z - z0);
    if (d < bd) { bd = d; best = q; }
  }
  if (!best) return 1;
  const side = (best.x - x0) * nx + (best.z - z0) * nz;
  return side > 0 ? -1 : 1;
}

/** 원형별 비행 값(aux)을 만든다. */
function buildPath(match, R, p, sp) {
  const p0 = sp.p0; const T = sp.target;
  const dx = T.x - p0.x; const dz = T.z - p0.z;
  const d = hyp2(dx, dz) || 1;
  const ux = dx / d; const uz = dz / d;
  const nx = -uz; const nz = ux;
  const a = sp.aux;
  a.ux = ux; a.uz = uz; a.nx = nx; a.nz = nz; a.d = d;
  a.hits = []; a.walls = []; a.pulls = []; a.struck = [];
  const v = speedOf(R.arch, R.power);
  a.v = v;
  switch (R.arch) {
    case 'curve': {
      const C = SH.curve;
      a.A = clamp(C.ampFactor * d, C.ampMin, C.ampMax);
      let sig = bendSide(match, R, p, p0.x, p0.z, nx, nz);
      // 경기장 밖으로 휘면 반대로 (공 영역 20.1절)
      const peakZ = p0.z + uz * d * 0.25 + nz * sig * a.A;
      if (Math.abs(peakZ) > W - 1) sig = -sig;
      a.sig = sig;
      sp.dur = (arcLength(sp, 24) / v) * 60;
      break;
    }
    case 'drop': {
      const C = SH.drop;
      a.ax = p0.x + ux * C.apexAt * d; a.az = p0.z + uz * C.apexAt * d;
      a.ay = C.apexBase + C.apexPerPower * R.power;
      a.rise = riseOf(a, p0); a.hang = C.hangTicks;
      const dl = hyp3(T.x - a.ax, T.y - a.ay, T.z - a.az);
      a.dive = Math.max(1, (dl / capped(C.diveSpeedBase + C.diveSpeedPerPower * R.power)) * 60);
      a.phase = 'rise';
      sp.dur = a.rise + a.hang + a.dive;
      break;
    }
    case 'split': {
      const C = SH.split;
      const n = R.power >= C.highPower ? C.countHigh : C.count;
      a.n = n; a.zs = []; a.bs = [];
      for (let i = 0; i < n; i++) {
        const k = n > 1 ? (2 * i) / (n - 1) - 1 : 0;
        a.zs.push(C.spreadZ * k);
        a.bs.push(C.bulge * k);
      }
      // 진짜: 스틱으로 겨냥한 z 에 가장 가까운 공. 중립 · AI 는 골키퍼에서 먼 쪽에 무게를 둔 난수 (rng.sim)
      const gk = defGk(match, R.team);
      let real = 0;
      const m = hyp2(R.aimX, R.aimZ);
      if (p.ctrl >= 0 && m > 0.2) {
        const want = (R.aimZ / m) * AIM.goalHalf;
        let bd = 1e9;
        for (let i = 0; i < n; i++) { const e = Math.abs(a.zs[i] - want); if (e < bd) { bd = e; real = i; } }
      } else {
        let sum = 0;
        const w = [];
        for (let i = 0; i < n; i++) { const wi = 1 + Math.abs(a.zs[i] - gk.z); w.push(wi); sum += wi; }
        let r = rand(match.rng.sim) * sum;
        for (let i = 0; i < n; i++) { r -= w[i]; if (r <= 0 || i === n - 1) { real = i; break; } }
      }
      a.real = real;
      T.z = a.zs[real];
      sp.target.z = T.z;
      a.dz0 = T.z;
      sp.dur = (hyp2(T.x - p0.x, T.z - p0.z) / v) * 60;
      a.ents = [];
      for (let i = 0; i < n; i++) {
        splitPos(sp, i, 0, TMP);
        const e = spawnEnt(match, R, 'splitBall', { x: TMP.x, y: TMP.y, z: TMP.z, yaw: 0, sx: BR, sy: BR, sz: BR, life: 0, data: { real: i === real, tell: 0, i } });
        a.ents.push(e.id);
      }
      break;
    }
    case 'ground': {
      sp.dur = (d / v) * 60;
      const e = spawnEnt(match, R, 'fissure', {
        x: p0.x, y: 0, z: p0.z, yaw: Math.atan2(ux, uz), sx: SH.ground.halfWidth, sy: 0, sz: 0,
        life: SH.ground.fissureTicks + Math.ceil(sp.dur), data: { x0: p0.x, z0: p0.z, x1: p0.x, z1: p0.z },
      });
      a.fissure = e.id;
      break;
    }
    case 'zigzag': {
      const C = SH.zigzag;
      const B = clamp(C.ampFactor * d, C.ampMin, C.ampMax);
      let sig = bendSide(match, R, p, p0.x, p0.z, nx, nz);
      if (Math.abs(p0.z + uz * d * 0.25 - nz * sig * B) > W - 1 || Math.abs(p0.z + uz * d * 0.5 + nz * sig * B) > W - 1) sig = -sig;
      a.sig = sig; a.B = B;
      const pts = [[p0.x, p0.y, p0.z]];
      for (let k = 1; k <= 3; k++) {
        const s = (k % 2 === 1 ? -1 : 1) * sig * B;
        pts.push([p0.x + ux * d * (k / 4) + nx * s, C.y, p0.z + uz * d * (k / 4) + nz * s]);
      }
      pts.push([T.x, T.y, T.z]);
      a.pts = pts;
      a.segT = [];
      let total = 0;
      for (let k = 0; k < 4; k++) {
        const P = pts[k]; const Q = pts[k + 1];
        const tk = Math.max(1, (hyp3(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) / v) * 60);
        a.segT.push(tk);
        total += tk;
      }
      a.pause = C.pauseTicks;
      sp.dur = total + 3 * a.pause;
      break;
    }
    case 'giant': {
      const C = SH.giant;
      a.scaleMax = C.radius / BR;
      a.grow = C.growTicks;
      sp.dur = (hyp2(T.x - p0.x, T.z - p0.z) / v) * 60;
      break;
    }
    case 'vanish': {
      const C = SH.vanish;
      const dir = dirOf(R.team);
      const fzT = -Math.sign(T.z || 1) * C.fakeZ;
      a.fz = fzT;
      // 보이는 구간: 가짜 목표(반대 구석)를 향해 전체 거리의 30% (최소 4 m), 속도 speedA
      const fdx = T.x - p0.x; const fdz = fzT - p0.z;
      const fd = hyp2(fdx, fdz) || 1;
      const visLen = Math.min(fd * 0.9, Math.max(C.visibleFrac * d, C.visibleMin));
      a.vx = p0.x + (fdx / fd) * visLen; a.vz = p0.z + (fdz / fd) * visLen;
      a.tVis = Math.max(1, (visLen / capped(C.speedA)) * 60);
      // 나타나는 점: 골라인 5.5 m 앞, z = 가짜 목표 z × 0.5 (보이는 구간 끝보다 뒤면 조금 앞으로)
      let rx = (L - C.reappearDist) * dir;
      if (rx * dir < a.vx * dir + 0.5) rx = Math.min(a.vx * dir + 0.5, L - 2.5) * dir;
      a.rx = rx; a.rz = fzT * C.reappearZFactor;
      a.tMid = C.fadeTicks + FL.hidden;
      a.tFade = C.fadeTicks;
      const vb = capped(C.speedBBase + C.speedBPerPower * R.power);
      a.tFin = Math.max(1, (hyp3(T.x - a.rx, T.y - 1, T.z - a.rz) / vb) * 60);
      sp.dur = a.tVis + a.tMid + a.tFin;
      break;
    }
    default: { // blast
      sp.dur = Math.max(1, (hyp3(T.x - p0.x, T.y - p0.y, T.z - p0.z) / v) * 60);
      break;
    }
  }
  a.tp = planeTime(sp, R.team);
  // 그림(카메라)이 읽는 길: 만남까지를 WAY_CUTS 로 나눈 점들 [x, y, z, …]. gfx 는 sim 을 들여오지 않으므로 여기 적어 둔다 (gfx/camera/director.js)
  a.line = [];
  for (let i = 0; i <= WAY_CUTS; i++) { pathAt(sp, (a.tp * i) / WAY_CUTS, TMP2); a.line.push(TMP2.x, TMP2.y, TMP2.z); }
}
const WAY_CUTS = 24;

function arcLength(sp, n) {
  let len = 0;
  pathAt(sp, 0, TMP2, 1);
  let px = TMP2.x; let py = TMP2.y; let pz = TMP2.z;
  for (let i = 1; i <= n; i++) {
    pathAt(sp, i / n, TMP2, 1);
    len += hyp3(TMP2.x - px, TMP2.y - py, TMP2.z - pz);
    px = TMP2.x; py = TMP2.y; pz = TMP2.z;
  }
  return len;
}

/** split 의 i 번째 공 (진행률 s). */
function splitPos(sp, i, s, out) {
  const a = sp.aux; const p0 = sp.p0;
  const tx = sp.target.x; const tz = a.zs[i];
  const b = a.bs[i] * Math.sin(Math.PI * s);
  out.x = lerp(p0.x, tx, s) + a.nx * b;
  out.z = lerp(p0.z, tz, s) + a.nz * b;
  out.y = lerp(p0.y, sp.target.y, s);
  return out;
}

/**
 * 비행 t 틱 뒤의 자리. dur 이 주어지면 (arcLength 용) t 대신 진행률로 본다.
 * 판정면을 지난 뒤(clash 없이 골로 가는 길)에는 마지막 방향으로 곧게 잇는다.
 */
const GROUND_DESCENT_TICKS = 6;
export function pathAt(sp, t, out, asFrac) {
  const a = sp.aux; const p0 = sp.p0; const T = sp.target;
  const dur = sp.dur > 0 ? sp.dur : 1;
  const s = asFrac ? t : clamp(t / dur, 0, 1);
  switch (sp.archetype) {
    case 'curve': {
      const C = SH.curve;
      const lat = a.sig * a.A * Math.sin(TAU * s) * (1 - C.ampDecay * s);
      out.x = p0.x + a.ux * a.d * s + a.nx * lat;
      out.z = p0.z + a.uz * a.d * s + a.nz * lat;
      out.y = p0.y + (T.y - p0.y) * s + C.arcHeight * Math.sin(Math.PI * s);
      return out;
    }
    case 'drop': {
      if (t < a.rise) {
        const tau = t / a.rise; const e = 1 - (1 - tau) * (1 - tau);
        out.x = lerp(p0.x, a.ax, e); out.y = lerp(p0.y, a.ay, e); out.z = lerp(p0.z, a.az, e);
      } else if (t < a.rise + a.hang) {
        out.x = a.ax; out.y = a.ay; out.z = a.az;
      } else {
        const k = clamp((t - a.rise - a.hang) / a.dive, 0, 1.2);
        out.x = lerp(a.ax, T.x, k); out.y = Math.max(BR, lerp(a.ay, T.y, k)); out.z = lerp(a.az, T.z, k);
      }
      return out;
    }
    case 'split': return splitPos(sp, a.real, s, out);
    case 'ground': {
      out.x = lerp(p0.x, T.x, s); out.z = lerp(p0.z, T.z, s);
      // 높은 곳에서 차는 발동(skyfall 3.2 m)과 짧은 비행이 겹치면 진행률 0.15 가 2틱뿐이라 공이 틱마다 1.5 m 씩 떨어졌다 —
      // 내려앉는 몫을 적어도 GROUND_DESCENT_TICKS 틱(비행의 60% 까지)으로 늘린다.
      const sd = clamp(GROUND_DESCENT_TICKS / dur, 0.15, 0.6);
      out.y = s < sd ? lerp(p0.y, T.y, s / sd) : T.y;
      return out;
    }
    case 'zigzag': {
      let rem = t;
      for (let k = 0; k < 4; k++) {
        const P = a.pts[k]; const Q = a.pts[k + 1];
        const tk = a.segT[k];
        if (rem <= tk || k === 3) {
          const f = clamp(rem / tk, 0, 1.2);
          out.x = lerp(P[0], Q[0], f); out.y = lerp(P[1], Q[1], f); out.z = lerp(P[2], Q[2], f);
          return out;
        }
        rem -= tk;
        if (rem <= a.pause) { out.x = Q[0]; out.y = Q[1]; out.z = Q[2]; return out; }
        rem -= a.pause;
      }
      return out;
    }
    case 'giant': {
      out.x = lerp(p0.x, T.x, s); out.z = lerp(p0.z, T.z, s);
      out.y = lerp(p0.y, T.y, clamp(t / Math.max(1, a.grow), 0, 1));
      return out;
    }
    case 'vanish': {
      if (t < a.tVis) {
        const k = t / a.tVis;
        out.x = lerp(p0.x, a.vx, k); out.z = lerp(p0.z, a.vz, k); out.y = lerp(p0.y, 1, k);
      } else if (t < a.tVis + a.tMid) {
        const k = (t - a.tVis) / a.tMid;
        out.x = lerp(a.vx, a.rx, k); out.z = lerp(a.vz, a.rz, k); out.y = 1;
      } else {
        const k = clamp((t - a.tVis - a.tMid) / a.tFin, 0, 1.2);
        out.x = lerp(a.rx, T.x, k); out.z = lerp(a.rz, T.z, k); out.y = lerp(1, T.y, k);
      }
      return out;
    }
    default: {
      out.x = lerp(p0.x, T.x, s); out.y = lerp(p0.y, T.y, s); out.z = lerp(p0.z, T.z, s);
      return out;
    }
  }
}

/** 판정면에 닿는 비행 틱 (없으면 dur). */
function planeTime(sp, team) {
  const dir = dirOf(team);
  if (sp.p0.x * dir >= PLANE) return 0;
  const end = sp.dur + 2;
  let prev = 0;
  for (let t = 0.5; t <= end; t += 0.5) {
    pathAt(sp, t, TMP2);
    if (judgeAt(team, TMP2.x, TMP2.y, TMP2.z)) {
      // 반 틱 안에서 한 번 더 좁힌다
      pathAt(sp, t - 0.25, TMP2);
      return judgeAt(team, TMP2.x, TMP2.y, TMP2.z) ? t - 0.25 : t;
    }
    prev = t;
  }
  return Math.max(prev, sp.dur);
}

/** 판정면까지 남은 세계 틱. 준비 동작 중이면 준비의 남은 몫 + 예상 비행 (목표까지 직선 근사). */
export function planeEta(match, R) {
  const b = match.ball;
  if (R.phase === 'fly' && b.mode === 'special' && b.sp && b.sp.aux.rid === R.rid) {
    if (b.sp.stage === 'clash') return 0;
    return Math.max(0, b.sp.aux.tp - b.sp.t);
  }
  if (R.phase === 'windup') {
    const p = match.players[R.by];
    const rem = Math.max(0, R.data.W - p.stateTick);
    const est = R.data.etaFly == null ? estimateFlight(R) : R.data.etaFly;
    R.data.etaFly = est;
    return rem + est;
  }
  if (R.phase === 'clash') return 0;
  return -1;
}

/**
 * 판정면까지 남은 실제 틱: 구간마다 그때의 세계 빠르기로 나눈다. 끝의 last 실제 틱은 타이밍 버튼의 슬로 k 도 걸린다(더 느린 쪽이 이긴다).
 * 준비 동작 중이면 launch 슬로로 흐르는 준비의 남은 몫 + 어림한 비행. 멈춤(히트스톱 · 컷인)은 셀 수 없으므로 매 틱 다시 잰다. 없으면 −1.
 */
export function planeReal(match, R, k, last) {
  if (R.phase === 'fly') {
    const sp = ballOf(match, R);
    if (!sp || sp.stage === 'clash') return 0;
    let acc = 0;
    for (let t = sp.aux.tp; t > sp.t; t -= 1) {          // 끝에서부터 거슬러 센다 (마지막 last 틱을 알 수 있게)
      const len = Math.min(1, t - sp.t);
      let s = wayScale(R, sp, t - len / 2);
      if (acc < last && k < s) s = k;
      acc += len / s;
    }
    return acc;
  }
  const eta = planeEta(match, R);
  if (eta < 0 || R.phase !== 'windup') return eta < 0 ? -1 : 0;
  const p = match.players[R.by];
  const wind = Math.max(0, R.data.W - p.stateTick);
  const launchSlow = p.act ? Math.max(0.25, p.act.slow || 1) : 1;
  return wind / launchSlow + Math.max(wayTicks(match), eta - wind);
}

/** 준비 동작 중의 비행 시간 어림 (차는 점 → 목표점을 실제 원형 식으로; split 은 가운데 공의 직선). */
function estimateFlight(R) {
  const st = R.data.st;
  launchPose(st, 1, POSE);
  const sp = {
    archetype: R.arch === 'split' ? 'blast' : R.arch,
    p0: { x: POSE.cx, y: POSE.cy, z: POSE.cz }, target: { x: R.data.tx, y: R.data.ty, z: R.data.tz },
    dur: 0, aux: { rid: R.rid },
  };
  const direct = buildPathPure(sp, R);
  if (R.arch === 'zigzag' || R.arch === 'vanish') return direct;
  return planeTime(sp, R.team);
}

/** buildPath 의 난수 · 개체 없는 판 (어림 전용 — 상태를 고치지 않는다). */
function buildPathPure(sp, R) {
  const p0 = sp.p0; const T = sp.target;
  const dx = T.x - p0.x; const dz = T.z - p0.z;
  const d = hyp2(dx, dz) || 1;
  const a = sp.aux;
  a.ux = dx / d; a.uz = dz / d; a.nx = -a.uz; a.nz = a.ux; a.d = d;
  const v = speedOf(R.arch, R.power);
  switch (R.arch) {
    case 'curve': a.A = clamp(SH.curve.ampFactor * d, SH.curve.ampMin, SH.curve.ampMax); a.sig = 1; sp.dur = (arcLength(sp, 16) / v) * 60; break;
    case 'drop': {
      const C = SH.drop;
      a.ax = p0.x + a.ux * C.apexAt * d; a.az = p0.z + a.uz * C.apexAt * d; a.ay = C.apexBase + C.apexPerPower * R.power;
      a.rise = riseOf(a, p0); a.hang = C.hangTicks;
      a.dive = Math.max(1, (hyp3(T.x - a.ax, T.y - a.ay, T.z - a.az) / capped(C.diveSpeedBase + C.diveSpeedPerPower * R.power)) * 60);
      sp.dur = a.rise + a.hang + a.dive;
      break;
    }
    case 'zigzag': {
      const C = SH.zigzag;
      const B = clamp(C.ampFactor * d, C.ampMin, C.ampMax);
      let total = 0;
      let px = p0.x; let pz = p0.z;
      for (let k = 1; k <= 4; k++) {
        const s = k === 4 ? 0 : (k % 2 === 1 ? -1 : 1) * B;
        const qx = k === 4 ? T.x : p0.x + a.ux * d * (k / 4) + a.nx * s;
        const qz = k === 4 ? T.z : p0.z + a.uz * d * (k / 4) + a.nz * s;
        total += Math.max(1, (hyp2(qx - px, qz - pz) / v) * 60);
        px = qx; pz = qz;
      }
      return total * 0.75 + 2 * C.pauseTicks;   // 판정면은 마지막 구간의 끝 근처
    }
    case 'vanish': {
      const C = SH.vanish;
      const visLen = Math.max(C.visibleFrac * d, C.visibleMin);
      const tFin = ((C.reappearDist - CL.judgeDist) / capped(C.speedBBase + C.speedBPerPower * R.power)) * 60;
      return (visLen / capped(C.speedA)) * 60 + C.fadeTicks + FL.hidden + tFin;
    }
    default:
      if (R.arch === 'giant') { a.grow = SH.giant.growTicks; a.scaleMax = SH.giant.radius / BR; }
      sp.dur = Math.max(1, (hyp3(T.x - p0.x, T.y - p0.y, T.z - p0.z) / v) * 60);
      break;
  }
  return sp.dur;
}

export function releaseShot(match, R, p) {
  const b = match.ball;
  const st = R.data.st;
  launchPose(st, 1, POSE);
  b.x = POSE.cx; b.y = POSE.cy; b.z = POSE.cz;
  clampBallPos(b);
  const T = { x: R.data.tx, y: R.data.ty, z: R.data.tz };
  const sp = b.sp;
  sp.stage = 'fly'; sp.t = 0; sp.s = 0;
  sp.p0 = { x: b.x, y: b.y, z: b.z };
  sp.target = { x: T.x, y: T.y, z: T.z };
  buildPath(match, R, p, sp);
  const d = hyp2(sp.target.x - b.x, sp.target.z - b.z);
  const S = shotPower(match, R, p, d);
  sp.power = S; sp.power0 = S;
  R.phase = 'fly';
  R.data.relTick = match.simTick;
  R.data.read = readRoll(match, R);
  // 시전자는 마무리 동작으로 (공과 끊어진다 — 20.3절)
  const a = p.act;
  a.stage = 'recovery'; a.inv = false; a.data.solo = true; a.data.until = R.data.W + SHOT_RECOVERY;
  refreshInv(p);
  if (match.spx.launchRid === R.rid) { clearLaunch(match); }
  pathAt(sp, 0.5, TMP);
  const dx = TMP.x - b.x; const dz = TMP.z - b.z; const n = hyp2(dx, dz) || 1;
  b.vx = (dx / n) * sp.aux.v; b.vz = (dz / n) * sp.aux.v; b.vy = 0;
  b.lastTouch = p.id; b.lastTouchTeam = p.team; b.lastTouchTick = match.simTick;
  match.teams[p.team].stats.shots += 1;
  // 필살 슛의 목표점은 언제나 골문 입구 안이다(aimFor: |z| ≤ aim.goalHalf, y < 골문 높이) — 그래서 유효 슛으로 센다.
  // 세지 않으면 필살 슛 골이 많은 경기에서 유효 슛 < 골 이 되어 판정승의 첫째 기준(유효 슛)이 뒤집힌다
  match.teams[p.team].stats.onTarget += 1;
  p.rec.shots += 1;
  emitSpecial(match, R, 'release', { x: b.x, y: b.y, z: b.z, dx: dx / n, dz: dz / n, power: S, cls: 'special_release' });
  R.data.pace = wayPace(match, sp);
  emitFlight(match, R, 'start', R.data.pace, Math.round(planeReal(match, R, 1, 0)));
  setFlightSlow(match, R, true);
  applyFeel(match, 'special_release', { attacker: p.id, ball: true });
  if (R.ult) ultRelease(match, R, sp);
  else if (R.summon && R.summonEnt >= 0) summonEvent(match, R, 'act', entById(match, R.summonEnt));
}

function clearLaunch(match) {
  const slows = match.time.slows;
  for (let i = slows.length - 1; i >= 0; i--) if (slows[i].tag === 'launch') slows.splice(i, 1);
  match.core.req.slows = match.core.req.slows.filter((s) => s.tag !== 'launch');
  match.spx.launchRid = -1;
}

/** 골키퍼가 속임 슛을 읽었는가 (발사 때 한 번, rng.sim). 속임이 아니면 언제나 참. */
function readRoll(match, R) {
  if (!CL.trickArchetypes.includes(R.arch)) return true;
  const gk = defGk(match, R.team);
  const D = BALANCE.ai.difficulty;
  const diff = match.teams[gk.team].human >= 0 ? D.normal : D[match.cfg.difficulty[gk.team]] || D.normal;
  if (R.arch === 'split') {
    // 골키퍼가 공 하나를 골라 쫓는다: 진짜일 확률 = 1/N + 읽기 × (1 − 1/N) × 0.6 (GDD 9.3). 사람의 필살 세이브는 등급으로 다시 고른다 (save.js)
    const a = match.ball.sp.aux;
    const n = a.n;
    const pReal = 1 / n + diff.gkRead * (R.ult ? SP.ultimate.readFactorScale : 1) * (1 - 1 / n) * SH.split.readFactor;
    if (rand(match.rng.sim) < pReal) R.data.pick = a.real;
    else R.data.pick = (a.real + 1 + Math.floor(rand(match.rng.sim) * (n - 1))) % n;
    return R.data.pick === a.real;
  }
  const factor = SH[R.arch].readFactor * (R.ult ? SP.ultimate.readFactorScale : 1);
  return rand(match.rng.sim) < diff.gkRead * factor;
}

/** 못 읽은 골키퍼가 서 있는 가짜 자리의 z (GDD 9.3). */
export function decoyZ(sp) {
  const a = sp.aux;
  switch (sp.archetype) {
    case 'curve': { const lat = a.sig * a.A * Math.sin(TAU * 0.75) * (1 - SH.curve.ampDecay * 0.75); return sp.target.z + a.nz * lat; }
    case 'zigzag': return a.pts[3][2];
    case 'vanish': return a.fz;
    default: return sp.target.z;
  }
}

// ── 비행 ──────────────────────────────────────────────────────────────────────

export function tickFlight(match, R) {
  const b = match.ball;
  const sp = b.sp;
  if (!sp || sp.aux.rid !== R.rid) return;
  if (sp.stage === 'clash') return;
  const a = sp.aux;
  const ts = b.ts;
  if (a.post) { tickPost(match, R); return; }
  if (ts <= 0) return;
  const ox = b.x; const oy = b.y; const oz = b.z;
  const t0 = sp.t;
  sp.t += ts;
  sp.s = clamp(sp.t / Math.max(1e-6, sp.dur), 0, 1);
  // 판정면을 넘는 틱: 판정면의 자리에 세우고 격돌
  const reach = sp.t >= a.tp;
  setFlightSlow(match, R, true);
  pathAt(sp, reach ? a.tp : sp.t, TMP);
  b.x = TMP.x; b.y = TMP.y; b.z = TMP.z;
  const dt = (reach ? Math.max(1e-3, a.tp - t0) : ts) / 60;
  b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = (b.z - oz) / dt;
  if (!Number.isFinite(b.vx)) { b.vx = 0; b.vy = 0; b.vz = 0; }
  archetypeTick(match, R, sp, t0);
  clampBallPos(b);
  if (R.phase !== 'fly') return;
  // 몸 · 방벽 (판정면에서 멈춘 틱에도 이번 틱의 길은 본다)
  if (canBeTouched(sp)) {
    bodyHits(match, R, sp, ox, oz);
    if (R.phase !== 'fly') return;
  }
  wallHits(match, R, sp, ox, oz);
  if (R.phase !== 'fly') return;
  if (sp.power < PW.stopBelow) { shotDead(match, R); return; }
  if (R.ult) tickSweeper(match, R, sp);
  if (reach || judgeAt(R.team, b.x, b.y, b.z)) { setFlightSlow(match, R, false); startClashHook(match, R); }
}

let clashHook = null;
/** clash.js 가 자기 startClash 를 건다 (shot ↔ clash 의 고리를 피하려고). */
export function setClashHook(fn) { clashHook = fn; }
function startClashHook(match, R) {
  if (clashHook) clashHook(match, R);
  // 비행의 끝 (PLAY3 4.2): 격돌이 섰거나, 막을 골키퍼가 없어 그대로 골로 간다. 세이브의 컷인을 기다리는 틱에는 아직 난다
  const sp = match.ball.sp;
  if (R.phase === 'clash' || (sp && sp.aux.post)) emitFlight(match, R, 'end', 1);
}

/** 숨은 동안(vanish)과 공중(drop)은 필드 선수가 막을 수 없다. */
function canBeTouched(sp) {
  if (sp.archetype === 'drop') return false;
  if (sp.archetype === 'vanish') return !(sp.t >= sp.aux.tVis && sp.t < sp.aux.tVis + sp.aux.tMid);
  return true;
}

function archetypeTick(match, R, sp, t0) {
  const b = match.ball;
  const a = sp.aux;
  switch (sp.archetype) {
    case 'giant': b.scale = 1 + (a.scaleMax - 1) * clamp(sp.t / Math.max(1, a.grow), 0, 1); strikesOnBall(match, R, sp); break;
    case 'vanish': b.hidden = sp.t >= a.tVis + a.tFade && sp.t < a.tVis + a.tMid; break;
    case 'drop': a.phase = sp.t < a.rise ? 'rise' : sp.t < a.rise + a.hang ? 'hang' : 'dive'; break;
    case 'split': tickSplit(match, R, sp); break;
    case 'ground': {
      const e = entById(match, a.fissure);
      if (e) { e.px = e.x; e.pz = e.z; e.data.x1 = b.x; e.data.z1 = b.z; e.x = (e.data.x0 + b.x) / 2; e.z = (e.data.z0 + b.z) / 2; }
      break;
    }
    case 'zigzag': {
      // 꺾이는 점 앞뒤 ZIG_CORNER 틱: 타격 · 태클이 공에 닿으면 차단 (S −15)
      if (nearZigCorner(a, sp.t)) strikesOnBall(match, R, sp);
      a.seg = zigSeg(a, sp.t);
      break;
    }
    default: break;
  }
  void t0;
}

function zigSeg(a, t) {
  let rem = t;
  for (let k = 0; k < 4; k++) { rem -= a.segT[k]; if (rem <= 0) return k; rem -= a.pause; if (rem <= 0) return k + 0.5; }
  return 3;
}

const ZIG_CORNER = 2;               // 멈추지 않고 꺾는다(PLAY3 2.7) — 꺾이는 점 앞뒤 이만큼의 세계 틱은 여전히 끊을 수 있다
function nearZigCorner(a, t) {
  let at = 0;
  for (let k = 0; k < 3; k++) {
    at += a.segT[k];
    if (t >= at - ZIG_CORNER && t <= at + a.pause + ZIG_CORNER) return true;
    at += a.pause;
  }
  return false;
}

function tickSplit(match, R, sp) {
  const a = sp.aux;
  const s = clamp(sp.t / Math.max(1e-6, sp.dur), 0, 1);
  const tell = s >= SH.split.tellFrom ? clamp((s - SH.split.tellFrom) / (1 - SH.split.tellFrom), 0, 1) : 0;
  for (let i = 0; i < a.ents.length; i++) {
    const e = entById(match, a.ents[i]);
    if (!e) continue;
    e.px = e.x; e.py = e.y; e.pz = e.z;
    splitPos(sp, i, s, TMP2);
    e.x = TMP2.x; e.y = TMP2.y; e.z = clamp(TMP2.z, -(W - BR), W - BR);
    e.t += match.ball.ts;
    if (e.data.real) { e.data.tell = Math.max(e.data.tell, tell); continue; }
    // 가짜는 무엇에든 닿으면 연기로 사라진다
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
      if (q.state === 'out' || q.isGK) continue;
      if (hyp2(q.x - e.x, q.z - e.z) <= SH.split.hitRadius + 0.3 && e.y <= q.y + q.d.height + 0.2) { endEnt(match, e.id, 'broken'); break; }
    }
  }
}

/** 이번 틱의 길에 닿은 상대 필드 선수 (원형별 판정과 손실). */
function bodyHits(match, R, sp, ox, oz) {
  const b = match.ball;
  const a = sp.aux;
  const arch = sp.archetype;
  const C = SH[arch];
  const ultK = R.ult ? SP.ultimate.hitRadiusScale : 1;
  let rad = (C.hitRadius || 0.5) * ultK;
  if (arch === 'ground') rad = C.halfWidth * ultK;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!isOpponent(R, q) || q.isGK) continue;
    if (a.hits.includes(q.id) || a.struck.includes(q.id)) continue;
    if (q.state === 'down' || q.state === 'getup') continue;
    const dist = segDist(q.x, q.z, ox, oz, b.x, b.z);
    if (dist > rad) continue;
    const top = q.y + (q.d.height || 1.8) + 0.2;
    if (b.y - ballRadius(b) > top || b.y + ballRadius(b) < q.y - 0.2) continue;
    if (arch === 'ground' && (!q.grounded || q.y > 0.05 || b.y > C.maxHitY + q.y)) continue;
    a.hits.push(q.id);
    const side = (q.x - b.x) * a.nx + (q.z - b.z) * a.nz >= 0 ? 1 : -1;
    const sx = a.nx * side; const sz = a.nz * side;
    let o;
    let loss = C.powerLossPerHit || PW.bodyBlockLoss;
    switch (arch) {
      case 'blast': o = { poise: C.poise, launch: { x: sx * C.knockback, y: C.knockUp, z: sz * C.knockback } }; break;
      case 'ground': o = { poise: C.poise, launch: { x: sx * C.launchSide, y: C.launchUp, z: sz * C.launchSide } }; break;
      case 'giant': {
        const ang = Math.atan2(a.ux, a.uz) + side * (Math.PI / 4);
        o = { poise: C.poise, launch: { x: Math.sin(ang) * C.knockback, y: 3, z: Math.cos(ang) * C.knockback } };
        break;
      }
      case 'zigzag': o = { poise: C.poise, hitstun: 12 }; break;
      case 'curve': o = { poise: C.poise, hitstun: 18, knock: { x: a.ux * 2, z: a.uz * 2 } }; break;
      default: o = { poise: 40, hitstun: 18, knock: { x: a.ux * 2, z: a.uz * 2 } }; loss = C.powerLossPerHit || PW.bodyBlockLoss; break;
    }
    o.point = { x: b.x, y: b.y, z: b.z };
    o.dir = { x: a.ux, z: a.uz };
    const res = specialHit(match, R, q.id, o);
    if (arch === 'zigzag' && res.hit && !res.down && !res.launched) {
      stun(match, q, { ticks: C.stunTicks, by: R.by, sub: 'shock' });
    }
    if (arch === 'split') {
      const e = entById(match, a.ents[a.real]);
      if (e) e.data.tell = 1;
    }
    sp.power -= loss * ultLoss(R, 'blocker');
    impact(match, R, 'player', [q.id], b.x, b.y, b.z, sp.power);
    if (sp.power < PW.stopBelow) { shotDead(match, R); return; }
  }
}

/** 타격 · 태클이 공 자체에 닿음 (giant 의 깎기, zigzag 의 멈춘 점 차단). */
function strikesOnBall(match, R, sp) {
  const b = match.ball;
  const a = sp.aux;
  const reach = ballRadius(b) + 1.0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!isOpponent(R, q) || q.isGK || !swingActive(q)) continue;
    if (a.struck.includes(q.id)) continue;
    if (hyp2(q.x - b.x, q.z - b.z) > reach) continue;
    a.struck.push(q.id);
    let loss;
    if (sp.archetype === 'zigzag') loss = SH.zigzag.interceptLoss;
    else {
      const k = q.state === 'strike' ? q.sub : q.state;
      loss = SH.giant.strikeLoss[k] || SH.giant.strikeLoss.jab;
    }
    sp.power -= loss * ultLoss(R, 'blocker');
    impact(match, R, 'ball', [q.id], b.x, b.y, b.z, sp.power);
  }
}

/** 방벽(수비 wall): 공이 벽을 지나면 power × 0.5 만큼 깎고 벽이 부서진다. drop 은 골라인 2.5 m 안의 벽만. */
function wallHits(match, R, sp, ox, oz) {
  const b = match.ball;
  if (sp.archetype === 'vanish' && !canBeTouched(sp)) return;
  for (let i = match.ents.length - 1; i >= 0; i--) {
    const e = match.ents[i];
    if (e.type !== 'wall' || e.team === R.team) continue;
    if (sp.aux.walls.includes(e.id)) continue;
    if (sp.archetype === 'drop' && L - Math.abs(e.x) > SH.drop.wallBlockDist) continue;
    if (b.y - ballRadius(b) > e.sy) continue;
    const fx = Math.sin(e.yaw); const fz = Math.cos(e.yaw);
    const dn0 = (ox - e.x) * fx + (oz - e.z) * fz;
    const dn1 = (b.x - e.x) * fx + (b.z - e.z) * fz;
    const half = e.sz / 2 + ballRadius(b);
    const crossed = (dn0 > half && dn1 <= half) || (dn0 < -half && dn1 >= -half) || Math.abs(dn1) <= half;
    if (!crossed) continue;
    const dw = (b.x - e.x) * fz - (b.z - e.z) * fx;
    if (Math.abs(dw) > e.sx / 2 + ballRadius(b)) continue;
    sp.aux.walls.push(e.id);
    const wp = (e.data && e.data.power) || 60;
    sp.power -= wp * SP.defense.wall.shotLossFactor * ultLoss(R, 'wall');
    impact(match, R, 'wall', [], b.x, b.y, b.z, sp.power);
    const d = dutyOf(match, e.id);
    if (d) decide(match, d, sp.power < PW.stopBelow ? 'block' : 'weaken', true, R.by, b.x, b.y, b.z);
    endEnt(match, e.id, 'broken');
    if (sp.power < PW.stopBelow) { shotDead(match, R); return; }
  }
}

/**
 * S 가 stopBelow 아래 — 그 자리에서 진행 속도 × 0.3 으로 물리로 (20.3절 dead). 그 자리가 만남이다: 막은 것과 튀는 공이 보이게
 * 격돌의 결과처럼 멈췄다가 느리게 흐른다 (PLAY3 2.7).
 */
export function shotDead(match, R) {
  const b = match.ball;
  if (R.phase !== 'fly') return;
  const k = PW.stopSpeedKeep;
  setFlightSlow(match, R, false);
  b.scale = 1; b.hidden = false;
  ballFree(match, { x: b.x, y: b.y, z: b.z, vx: b.vx * k, vy: b.vy * k, vz: b.vz * k, wx: 0, wy: 0, wz: 0 }, -1);
  emit(match, 'loose', { by: R.by, cause: 'special', x: b.x, y: b.y, z: b.z });
  finish(match, R, 'dead', b.x, b.y, b.z);
  saveExpireFor(match, R);
  showResult(match, 'block');
}

/** 이 슛에 걸린 필살 세이브가 맞설 상대 없이 끝남 (20.3절 expired ② — 기력을 돌려준다). */
export function saveExpireFor(match, R) {
  for (const S of match.spx.live.slice()) {
    if (S.kind !== 'save' || S.shotRid !== R.rid) continue;
    const gk = match.players[S.by];
    if (gk.state === 'special' && gk.act && gk.act.data && gk.act.data.rid === S.rid) setState(match, gk, 'idle');
    if (S.phase === 'queued' || S.phase === 'cutin') S.data.expire = true;
    else finish(match, S, 'expired', gk.x, 1, gk.z, { refund: true });
  }
}

/** 격돌 없이(골키퍼 없음 · 넉다운) 또는 격돌이 골이 된 뒤: 공이 그 방향으로 그물까지 간다 (special 그대로 — goal.special 이 남게). */
export function startPost(match, R, keep) {
  const b = match.ball;
  const sp = b.sp;
  if (!sp) return;
  const a = sp.aux;
  sp.stage = 'fly';
  R.phase = 'fly';
  setFlightSlow(match, R, false);
  b.hidden = false;
  b.scale = 1;
  let vx = b.vx; let vy = b.vy; let vz = b.vz;
  const dir = dirOf(R.team);
  const sp0 = hyp3(vx, vy, vz);
  if (!(sp0 > 1) || vx * dir <= 0) {
    // 판정면에서 목표점으로
    const tx = sp.target.x + dir * 1.0; const ty = sp.target.y; const tz = sp.target.z;
    const dx = tx - b.x; const dy = ty - b.y; const dz = tz - b.z; const n = hyp3(dx, dy, dz) || 1;
    const v = Math.max(12, a.v || 20);
    vx = (dx / n) * v; vy = (dy / n) * v; vz = (dz / n) * v;
  }
  a.post = { vx: vx * keep, vy: vy * keep, vz: vz * keep };
  // 골문 안으로 들어가도록 높이 · 옆을 잡는다
  const r = ballRadius(b);
  if (Math.abs(b.z) > G.halfWidth - r - 0.05) b.z = Math.sign(b.z) * (G.halfWidth - r - 0.05);
  if (b.y > G.height - r - 0.05) b.y = G.height - r - 0.05;
  a.post.vy = Math.min(a.post.vy, 0.5);
}

function tickPost(match, R) {
  const b = match.ball;
  const a = b.sp.aux;
  const dt = b.ts / 60;
  if (dt <= 0) return;
  const r = ballRadius(b);
  b.vx = a.post.vx; b.vy = a.post.vy; b.vz = a.post.vz;
  b.x += a.post.vx * dt; b.y = clamp(b.y + a.post.vy * dt, r, G.height - r - 0.02); b.z += a.post.vz * dt;
  b.z = clamp(b.z, -(G.halfWidth - r - 0.02), G.halfWidth - r - 0.02);
  const lim = L + G.depth - r - 0.05;
  if (Math.abs(b.x) > lim) b.x = Math.sign(b.x) * lim;
  if (Math.abs(b.x) > L + 1e-6 && match.phase === 'play') {
    // 골: 이 틱의 11단계에서 rules.js 가 점수를 낸다 (공은 아직 special — goal.special = 이 필살기)
    finish(match, R, 'goal', b.x, b.y, b.z);
    for (const S of match.spx.live.slice()) {
      if (S.kind === 'save' && S.shotRid === R.rid) finish(match, S, 'done', match.players[S.by].x, 1, match.players[S.by].z);
    }
  }
}

/** 기록 id 로 지금 날아가는 그 슛의 공인가. */
export function ballOf(match, R) {
  const b = match.ball;
  return b.mode === 'special' && b.sp && b.sp.aux.rid === R.rid ? b.sp : null;
}

export { recById };
