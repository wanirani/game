// src/sim/ai/field.js — 필드 선수의 판단 (GDD 11.2 – 11.5, 6 · 7장의 조작을 AI 가 누른다).
//
// team.js 가 정한 역할 · 자리를 받아 이번 틱의 명령(p.cmd)을 만든다:
//   공 가진 선수   결정 주기마다 슛 · 필살 슛 · 궁극기 · 패스(동료마다) · 드리블 · 필살 돌파 · 걷어내기의 값에 잡음을 더해
//                  가장 큰 것 (GDD 11.3). 그 사이는 고른 것을 되풀이한다 (p.ai.plan). 슛 값과 겨냥은 골키퍼가 반응 · 다이빙으로
//                  닿는 범위(keeperMargin)를 본다. 발이 닿는 앞의 수비는 가끔 스핀 무브로 제친다.
//   공 없는 선수   역할의 자리로 움직이고, 쫓는 공 · 오는 패스는 받기 · 원터치 · 발리 · 헤딩으로.
//   수비          압박 · 커버 · 대인에서 타격(1.4 m) · 슬라이딩(3.2 m, ±34°, 결정마다 확률) · 어깨치기 · 필살 수비.
//                  분신 · 잔상에는 난이도의 "속음" 확률로 속는다 (GDD 9.4).
//   싸움          공 6 m 안의 공 없는 상대에게 선제 타격 (GDD 11.5), 휘청이는 상대에게 이어 치기 — 연타는 난이도의 최대까지.
//   반사          상대의 타격 · 어깨치기 · 슬라이딩이 닿을 거리에서 시작되면 반응 틱 뒤에 구르기(공을 가졌으면 스핀),
//                  그 일부는 절묘한 회피 창에 맞춘다. 반격 창 · 공중에서 낙법. 넘어진 동안은 연타하지 않는다.
// 버튼은 util.press 의 예약으로 누르고 뗀다 (누름 · 뗌의 가장자리와 누른 길이가 6.2절의 규칙대로 생기게).

import { BALANCE, getSpecial } from '../../data/index.js';
import { clamp, wrapAngle } from '../../core/math.js';
import { predictPath } from '../physics.js';
import { groundPassSpeed } from '../actions.js';
import { pitchOf } from '../hazards.js';
import {
  AI, L, W, PR, PLAN, ROLE, dirOf, rnd, roll, rndInt, press, pressing, canSprint, steer, stickDir,
  dist, openGoal, specialReady, mercyTicks, defSpecialChance, gkReaction, fakeFor,
} from './util.js';
import { ROLE_OF, TX, TZ, ARR, SPR } from './team.js';

const SH = BALANCE.shot;
const PS = BALANCE.pass;
const AE = BALANCE.aerial;
const CB = BALANCE.combat;
const TR = BALANCE.trap;
const UT = AI.utility;
const DEF = AI.defend;
const AIM_HALF = SH.aim.goalHalf;
const FACING_LIMIT = SH.aim.facingLimit;
const POKE_REACH = CB.steal.pokeRange + PR;
const SHIELD_COS = Math.cos(Math.PI - BALANCE.dribble.shieldArc / 2);

const OG = { z: 0 };
const GKB = BALANCE.gk;
const BALL_R = BALANCE.ball.radius;
const AIMR = { z: 0, margin: 0 };
const AIM_CANDIDATES = [-2.1, -1.4, -0.6, 0.6, 1.4, 2.1];
const AIM_SAFE = 1.8;            // 이보다 바깥 겨냥은 오차로 빗나갈 수 있어 여유를 조금 깎는다
const AIM_EDGE_COST = 0.1;
const KEEPER_FREE = 3;           // 골키퍼가 없거나 쓰러져 있으면 이 여유로 본다
const OPEN_FLOOR = 0.35;         // 슛 값에서 열린 골문 비율의 바닥 (막힌 슛도 흐른 공이 남는다)
const TYPICAL_HOLD = 32;         // 슛 값을 매길 때 가정하는 충전 (틱)
const AIM_CORNER = 2.1;          // 겨냥하는 구석 (골문 가운데에서 m, 기둥은 2.75)
const AIM_INNER = 1.2;           // 감아찰 때 처음 겨냥 (안쪽) — 뒤에 바깥으로 휜다
const CURVE_STOP = 1.9;          // 골라인에서 지날 자리가 이만큼 바깥이면 그만 감는다
const CURVE_MIN_DIST = 8;        // 이보다 가까우면 감을 틈이 없다
const CURVE_CHANCE = 0.5;
const AERIAL_SHOT_DIST = 18;     // 발리를 슛으로 쓰는 골문까지 거리 (m)
const HEADER_SHOT_DIST = 11;     // 헤딩 슛 (m)
const INTERCEPT_REACT = 8;       // 패스를 보고 상대가 움직이기 시작할 때까지 (틱)
const INTERCEPT_SURE = 12;       // 이만큼 먼저 닿으면 확실히 막힌 길
const SURE_BLOCK_PENALTY = -0.75;
const PASS_LOOKAHEAD = 5 / 60;   // 패스 길을 볼 때 상대를 이만큼(초) 앞으로 옮겨 본다 (누름 → 맞음)
// 계약과 다름: GDD 11.4 의 태클 확률(결정마다 25/45/65/80%)을 그대로 쓰고 1.4 m 안에서 늘 치면 압박 하나가
// 초당 1–2번 덤벼 소유 전환이 목표(분당 8–12)의 두세 배가 된다. 슬라이딩 · 타격 · 어깨치기 모두
// 결정마다 (태클 확률 × 이 배율) 로 굴린다 — 난이도 사이의 비는 그대로다.
const TACKLE_SCALE = 0.4;
const FOLLOW_UP_EXTRA = 0.3;      // 이어 치기를 거는 거리 = 타격 거리 + 이만큼
const FOLLOW_UP_PER_TICK = 0.25; // 이어 치기: 틱마다 (태클 확률 × 이만큼)
const BEAT_RANGE = POKE_REACH + 0.5;  // 이 안의 앞쪽 수비는 곧 발을 뻗는다
const BEAT_SCALE = 1;            // 제치기 스핀: 결정마다 (회피 확률 × 이만큼) — 보통 20%
const SPIN_STAMINA = BALANCE.player.stamina.costSpin;
const ONE_TOUCH_SHOT_CHANCE = 0.7;   // 받는 자리가 슛 자리면 한 번에 찬다 (골키퍼가 자리를 다시 잡기 전에)
const ONE_TOUCH_PASS_CHANCE = 0.75;  // 받을 때 2.2 m 안에 상대가 있으면 한 번에 내준다 (첫 터치의 노출을 피한다)
const ONE_TOUCH_PASS_MIN = 0.4;
const ONE_TOUCH_HOLD = 24;           // sim-core 의 원터치 슛 충전 (0.5)
const STRIKE_SCALE = 0.2;         // 공 가진 선수를 치는 것은 더 드물게 (맞으면 공이 튄다 — 소유 전환이 너무 잦아진다)
const SLIDE_MIN_DIST = 1.5;      // 이보다 가까우면 미끄러지지 않고 발을 뻗는다
const ENGAGE_DIST = 2;           // 압박 역할이 아니어도 이만큼 가까우면 수비 행동을 한다
const LOB_OPEN = 8;
const LOB_MAX_DIST = 24;
const LOB_MAX_X = 12;            // 팀 좌표: 로빙이 떨어질 자리의 앞 한계 (상대 구역 앞)              // 로빙을 받을 선수 주변의 빈 거리 (m)
const PASS_CALM_MARGIN = 0.15;
const CLOSE_SHOT_DIST = 9;
const CLOSE_SHOT_MIN = 0.22;
const CLOSE_SHOT_BONUS = 0.22;
const ASSIST_ZONE_X = 8;         // 팀 좌표: 이보다 앞의 동료에게는 슛 자리 덤
const ASSIST_BONUS = 0.4;
const MARKED_DIST = 2.5;         // 이보다 가까이 상대가 붙은 동료는
const MARKED_PENALTY = 0.35;     //   이만큼까지 덜 고른다
const PATH = [];
const MEET = { t: 0, x: 0, y: 0, z: 0 };

const yawOf = (x, z) => Math.atan2(x, z);

// ── 작은 도우미 ────────────────────────────────────────────────────────────────

function nearestOpp(match, team, x, z) {
  let best = 1e9;
  for (const o of match.players) {
    if (o.team === team || o.state === 'out') continue;
    const dx = o.x - x; const dz = o.z - z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** (ux, uz) 쪽 앞 반평면에서 가장 가까운 상대까지. */
function spaceAhead(match, p, ux, uz) {
  let best = 1e9;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    if (dx * ux + dz * uz < 0) continue;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function opponentsWithin(match, p, r, ux, uz) {
  let n = 0;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    if (ux !== 0 || uz !== 0) { if (dx * ux + dz * uz < 0) continue; }
    if (dx * dx + dz * dz <= r * r) n++;
  }
  return n;
}

/** 슛 겨냥 스틱: 정규화한 z 가 겨냥 z / 2.3 이 되게 (actions 의 shotAim 이 읽는 값). */
function aimStick(p, aimZ) {
  const dir = dirOf(p.team);
  const sz = clamp(aimZ / AIM_HALF, -0.97, 0.97);
  p.cmd.mx = dir * Math.sqrt(1 - sz * sz);
  p.cmd.mz = sz;
}

function facingGoal(p) {
  const gx = L * dirOf(p.team);
  return Math.abs(wrapAngle(yawOf(gx - p.x, -p.z) - p.yaw));
}

/** 이 선수가 찬 슛이 아직 감아차기 창에 있으면 스틱을 공의 진행 방향으로 (의도하지 않은 회전을 넣지 않고 따라간다). */
function followShot(match, p) {
  const b = match.ball;
  const s = b.shot;
  if (!s || s.by !== p.id || b.mode !== 'free' || s.after <= 0) return false;
  const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (sp < 1) return false;
  const ux = b.vx / sp; const uz = b.vz / sp;
  const side = p.ai.curve;
  if (side !== 0 && Math.abs(b.vx) > 1) {
    // 감아차기 (GDD 6.6): 골키퍼가 찬 순간의 궤적을 읽은 뒤 바깥 구석으로 휘게 — 골라인에서 지날 자리가
    // CURVE_STOP 을 넘으면 더 감지 않는다 (남은 회전이 마저 휜다)
    const gx = L * dirOf(p.team);
    const zc = b.z + (b.vz * (gx - b.x)) / b.vx;
    if (zc * side < CURVE_STOP) {
      let px = -uz; let pz = ux;
      if (pz * side < 0) { px = -px; pz = -pz; }
      p.cmd.mx = px; p.cmd.mz = pz;
      return true;
    }
  }
  p.cmd.mx = ux;
  p.cmd.mz = uz;
  return true;
}

/** 예고 중인 운석 · 분출구 자리에서 비켜선다. 비켜섰으면 true. */
function avoidHazards(match, p) {
  for (const h of match.hazards) {
    if (h.stage !== 'warn' || (h.type !== 'meteor' && h.type !== 'vent')) continue;
    const dx = p.x - h.x; const dz = p.z - h.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > h.r + PR + 0.8) continue;
    if (d < 1e-3) stickDir(p, dirOf(p.team), 0.3);
    else stickDir(p, dx / d, dz / d);
    if (canSprint(p)) p.cmd.sprint = true;
    return true;
  }
  return false;
}

// ── 반사: 회피 · 반격 · 낙법 ────────────────────────────────────────────────────

/** 상대의 타격 · 어깨치기 · 슬라이딩이 나를 향해 오는가. 맞을 때까지 남은 틱(어림)을 돌려준다. 없으면 −1. */
function threatEta(o, p) {
  const s = o.state;
  if (s !== 'strike' && s !== 'barge' && s !== 'slide') return -1;
  const a = o.act;
  if (!a) return -1;
  const dx = p.x - o.x; const dz = p.z - o.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 4.6 || d < 1e-3) return -1;
  let fx; let fz;
  if (s === 'strike') { fx = Math.sin(o.yaw); fz = Math.cos(o.yaw); } else { fx = a.dx; fz = a.dz; }
  if ((dx * fx + dz * fz) / d < 0.55) return -1;
  if (s === 'strike') {
    if (d > 2.4 || o.stateTick >= a.startup + a.active) return -1;
    return Math.max(0, a.startup - o.stateTick);
  }
  if (s === 'barge') {
    if (o.stateTick >= a.startup + a.active) return -1;
    const v = Math.max(o.speed, CB.barge.minSpeed) / 60;
    return Math.max(0, (d - 1.1) / v);
  }
  if (o.stateTick >= a.startup + a.active) return -1;
  const pre = Math.max(0, a.startup - o.stateTick);
  return pre + Math.max(0, d - 1.0) / (CB.slide.speedStart / 60);
}

function dodgeAway(match, p, o) {
  // 상대가 오는 선과 직각으로, 상대 진행선에서 먼 쪽
  let fx; let fz;
  if (o.state === 'strike') { fx = Math.sin(o.yaw); fz = Math.cos(o.yaw); } else { fx = o.act.dx; fz = o.act.dz; }
  let px = -fz; let pz = fx;
  if ((p.x - o.x) * px + (p.z - o.z) * pz < 0) { px = -px; pz = -pz; }
  if (p.hasBall) {
    // 스핀은 앞으로 몰고 나가게: 옆과 골문 쪽을 섞는다
    const dir = dirOf(p.team);
    px = px * 0.7 + dir * 0.7; pz *= 0.7;
  }
  stickDir(p, px, pz);
}

/** 반사 행동을 했으면 true (이번 틱의 명령이 정해졌다). */
function reflexes(match, p, D, n, dummy) {
  const ai = p.ai;
  let threat = null; let eta = 1e9;
  for (const o of match.players) {
    if (o.team === p.team) continue;
    const t = threatEta(o, p);
    if (t >= 0 && t < eta) { eta = t; threat = o; }
  }
  if (!threat) { ai.thr = -1; }
  else {
    if (ai.thr !== threat.id) { ai.thr = threat.id; ai.thrAt = n; ai.thrDo = 0; }
    const can = p.hasBall ? p.cdSpin <= 0 : p.cdDodge <= 0;
    if (can && !pressing(p) && n - ai.thrAt >= D.reactionTicks + mercyTicks(match, p.team)) {
      if (ai.thrDo === 0) ai.thrDo = roll(match, D.dodgeChance) ? (roll(match, D.perfectDodgeShare) ? 2 : 1) : 3;
      if (ai.thrDo === 1 || (ai.thrDo === 2 && eta <= 6)) {
        dodgeAway(match, p, threat);
        if (press(p, 'c', 1)) { ai.thrDo = 3; return true; }
      }
    }
  }
  // 절묘한 회피 뒤의 반격 창 (GDD 7.6)
  if (p.counter > 0 && !p.hasBall && dummy !== 'attack' && !pressing(p)) {
    let best = null; let bd = 1.8;
    for (const o of match.players) {
      if (o.team === p.team || o.state === 'out' || o.state === 'down' || o.state === 'getup') continue;
      const d = dist(p.x, p.z, o.x, o.z);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) { stickDir(p, best.x - p.x, best.z - p.z); if (press(p, 'a', 1)) return true; }
  }
  return false;
}

function launched(match, p, D) {
  const ai = p.ai;
  if (!ai.tech) ai.tech = roll(match, D.dodgeChance) ? 1 : 2;
  if (ai.tech !== 1 || p.vy >= 0) return;
  const g = pitchOf(match).gravity;
  const tLand = ((p.vy + Math.sqrt(p.vy * p.vy + 2 * g * Math.max(0, p.y))) / g) * 60;
  if (tLand > CB.knockdown.techWindowTicks - 1) return;
  const dir = dirOf(p.team);
  stickDir(p, -dir, p.z > 0 ? -0.5 : 0.5);
  if (press(p, 'c', 1)) ai.tech = 3;
}

function striking(match, p, D) {
  const a = p.act;
  const ai = p.ai;
  if (!a || !a.hit || a.chain >= D.comboMax || a.chain >= 3 || ai.lastChain === a.chain) return;
  if (p.stateTick < a.cancelFrom - BALANCE.input.bufferTicks + 2) return;
  if (press(p, 'a', 1)) ai.lastChain = a.chain;
}

// ── 공 가진 선수 ───────────────────────────────────────────────────────────────

const DRB = { x: 0, z: 0 };

/** 드리블 방향: 골문 앞을 향하되 앞의 상대를 옆으로 비켜 가고 터치라인을 피한다. */
function dribbleDir(match, p, out) {
  const dir = dirOf(p.team);
  const tx = (L - 3.5) * dir;
  const tz = clamp(p.z * 0.35, -3, 3);
  let ux = tx - p.x; let uz = tz - p.z;
  let ul = Math.sqrt(ux * ux + uz * uz) || 1e-6;
  ux /= ul; uz /= ul;
  let ax = 0; let az = 0;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out' || o.state === 'down') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    const d = Math.sqrt(rx * rx + rz * rz);
    if (d > 5.5 || d < 1e-3) continue;
    const ahead = (rx * ux + rz * uz) / d;
    if (ahead < -0.2) continue;
    const w = ((5.5 - d) / 5.5) * (0.5 + ahead) * 1.6;
    let px = -uz; let pz = ux;
    if (rx * px + rz * pz > 0) { px = -px; pz = -pz; }
    ax += px * w - (rx / d) * w * 0.3;
    az += pz * w - (rz / d) * w * 0.3;
  }
  const edge = W - 2.5;
  if (Math.abs(p.z) > edge) az -= Math.sign(p.z) * (Math.abs(p.z) - edge) * 0.8;
  ux += ax; uz += az;
  ul = Math.sqrt(ux * ux + uz * uz) || 1e-6;
  out.x = ux / ul; out.z = uz / ul;
  return out;
}

function dribble(match, p) {
  dribbleDir(match, p, DRB);
  stickDir(p, DRB.x, DRB.z);
  // 스프린트 드리블은 공이 노출된다 (5/13틱) — 4 m 안에 상대가 없을 때만
  if (canSprint(p) && p.stamina > 30 && nearestOpp(match, p.team, p.x, p.z) > 4.2) p.cmd.sprint = true;
}

/** 충전 길이 hold 의 슛 빠르기 (actions.solveShot 과 같은 식). */
function shotSpeedFor(p, hold) {
  const c = clamp(hold / SH.chargeMaxTicks, SH.tapTicks / SH.chargeMaxTicks, 1);
  const v = SH.speedMin + (p.d.shotMax - SH.speedMin) * Math.pow(c, SH.curveExp);
  return isPerfectHold(hold) ? v * SH.perfectSpeedScale : v;
}

const isPerfectHold = (hold) => hold >= SH.perfectFrom && hold <= SH.perfectTo;

/** 골키퍼가 슛에 반응할 수 있게 되기까지 더 기다려야 하는 틱 (넘어짐 · 다이빙 뒤 일어남). 반응할 수 없으면 Infinity. */
function keeperBusyTicks(gk) {
  switch (gk.state) {
    case 'out': return Infinity;
    case 'idle': case 'move': return 0;
    case 'gkDive': return Math.max(0, gk.stateLen - gk.stateTick);
    default: return Math.max(0, (gk.stateLen || 0) - gk.stateTick);
  }
}

/**
 * (x, z) 에서 겨냥 aimZ 로 hold 틱 모은 슛을 찼을 때, 공이 골키퍼의 x 면을 지나는 자리와 골키퍼가 그때까지 닿는 거리의 차 (m).
 * 양수면 골키퍼가 못 닿는다. 닿는 거리 = 팔 + 공 반지름 (+ 반응 틱 뒤 남은 시간 동안 다이빙한 거리 + 몸).
 * 골키퍼의 반응 시계는 공이 날기 시작한 틱부터 돈다 (gk.js — 역경직 동안은 세지 않는다).
 */
function keeperMargin(match, p, x, z, aimZ, hold) {
  const gk = match.players[(1 - p.team) * 5];
  const busy = keeperBusyTicks(gk);
  if (busy === Infinity) return KEEPER_FREE;
  const gx = L * dirOf(p.team);
  const run = gx - x;
  if (Math.abs(run) < 0.3) return -1;
  const f = clamp((gk.x - x) / run, 0, 1);
  const zc = z + (aimZ - z) * f;
  const pathLen = Math.hypot(run, aimZ - z) * f;
  const ticks = (pathLen / shotSpeedFor(p, hold)) * 60;
  const late = ticks - gkReaction(match, gk) - busy;
  let reach = GKB.armReach + BALL_R;
  if (busy > 0 && late <= 0) reach = 0;           // 넘어져 있거나 일어나는 중이면 서서 받지도 못한다
  if (late > 0) reach += Math.min(late, GKB.diveMaxTicks) * gk.d.diveSpeed / 60 + PR;
  return Math.abs(zc - gk.z) - reach;
}

/** 겨냥 후보 중 골키퍼에게서 가장 먼 것: { z, margin } 을 AIMR 에 둔다. */
function bestAim(match, p, x, z, hold) {
  AIMR.z = AIM_CORNER; AIMR.margin = -9;
  for (let i = 0; i < AIM_CANDIDATES.length; i++) {
    const az = AIM_CANDIDATES[i];
    const m = keeperMargin(match, p, x, z, az, hold) - (Math.abs(az) > AIM_SAFE ? AIM_EDGE_COST : 0);
    if (m > AIMR.margin) { AIMR.margin = m; AIMR.z = az; }
  }
  return AIMR;
}

/** 골키퍼를 넘길 가능성 (0.45 – 1): 여유가 클수록, 닿아도 잡지 못할 만큼 빠르면 쳐낸 공을 노릴 수 있다. */
function keeperFactor(match, p, margin, hold) {
  if (margin >= KEEPER_FREE) return 1;
  const gk = match.players[(1 - p.team) * 5];
  const base = margin >= 0 ? 0.85 + margin * 0.5 : 0.85 + margin * 0.45;
  const floor = shotSpeedFor(p, hold) > gk.d.catchSpeed ? 0.6 : 0.45;
  return clamp(base, floor, 1);
}

function shotValue(match, p, x, z) {
  const dir = dirOf(p.team);
  const gx = L * dir;
  const d = dist(x, z, gx, 0);
  if (d > UT.shoot.maxDist) return 0;
  const open = openGoal(match, p.team, x, z, OG);
  const S = UT.shoot;
  // 계약과 다름: GDD 11.3 의 슛 값은 거리 · 열린 골문 비율만 본다. 각이 좁은 자리(골라인 가까이 옆)에서는
  // 열린 비율이 1 이어도 골문이 거의 보이지 않으므로 cos(골문 정면과의 각)을 곱하고,
  // 골키퍼가 반응 · 다이빙으로 닿는 범위(keeperMargin)를 넘길 수 있는지도 곱한다 — 닿는 슛은 거의 잡힌다.
  // 열린 비율은 OPEN_FLOOR 를 바닥으로 다시 잰다 (수비 몸에 맞은 슛도 흐른 공 · 리바운드가 된다).
  const cosA = ((gx - x) * dir) / Math.max(d, 1e-6);
  const k = keeperFactor(match, p, bestAim(match, p, x, z, TYPICAL_HOLD).margin, TYPICAL_HOLD);
  // 막힌 슛도 몸에 맞고 흐르는 공 · 리바운드가 생기므로 열린 비율은 OPEN_FLOOR 부터 센다
  const openW = OPEN_FLOOR + (1 - OPEN_FLOOR) * open;
  return clamp(1 - (d - S.nearDist) / S.falloff, 0, 1) * openW * (1 + S.perShotStat * (p.stats.shot - 5)) * cosA * k;
}

/** 충전 길이: 주변이 비어 있을수록 길게, 완벽 구간(40–46)은 난이도의 확률로. */
function shotHold(match, p, D, free, dGoal) {
  if (free >= UT.specialShot.chargeFreeRadius && roll(match, D.chargeSkill)) return rndInt(match, SH.perfectFrom + 1, SH.perfectTo - 1);
  if (free < 1.3) return rndInt(match, 18, 24);
  const want = 26 + dGoal * 0.6 + (free - 1.3) * 3;
  return clamp(Math.round(want + rnd(match) * 6 - 3), 20, SH.perfectFrom - 2);
}

/** 겨냥 z: 이 충전으로 찼을 때 골키퍼가 가장 닿기 어려운 자리 (후보 ±2.1 · ±1.4 · ±0.6). */
function pickAim(match, p, hold = TYPICAL_HOLD) {
  return bestAim(match, p, p.x, p.z, hold).z;
}

/**
 * 땅볼 패스가 가는 동안 상대가 길에 먼저 닿을 수 있는가 (공의 평균 속도 대 상대의 빠르기 · 반응).
 * GDD 11.3 의 "길이 막힘" 을 거리만이 아니라 시간으로 본다.
 */
function passIntercepted(match, p, q, d) {
  const v0 = groundPassSpeed(match, d, PS.ground.arriveSpeed, p.d.passMax);
  const vAvg = Math.max(4, (v0 + PS.ground.arriveSpeed) / 2) / 60;
  const ux = (q.x - p.x) / d; const uz = (q.z - p.z) / d;
  const reach = TR.radius + 0.25;
  let worst = 0;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    // 누르고 차기까지(약 5틱) 상대가 움직인 자리로 본다
    const rx = o.x + o.vx * PASS_LOOKAHEAD - p.x; const rz = o.z + o.vz * PASS_LOOKAHEAD - p.z;
    const s = rx * ux + rz * uz;
    if (s < -1 || s > d + 0.5) continue;
    const sc = clamp(s, 0, d - 0.8);
    const hx = rx - ux * sc; const hz = rz - uz * sc;
    const h = Math.sqrt(hx * hx + hz * hz);
    if (h <= reach && s >= -0.3) return 2;         // 이미 길 위에 서 있다 (대개 붙어 있는 압박 수비)
    const tBall = PS.startupTicks + sc / vAvg;
    const tOpp = INTERCEPT_REACT + ((h - reach) / topSpeedOf(match, o)) * 60;
    if (tOpp < tBall - INTERCEPT_SURE) return 2;
    if (tOpp < tBall) worst = 1;
  }
  return worst;
}

function topSpeedOf(match, o) {
  return (canSprint(o) ? o.d.sprintSpeed : o.d.runSpeed) * pitchOf(match).moveScale;
}

/**
 * 로빙이 살릴 만한 패스인가: 받는 선수가 아주 비어 있고(8 m), 떨어질 자리가 상대 구역 밖이며(골키퍼가 먼저 잡는다),
 * 차는 발밑에 상대가 없을 때 (뜨기 전에 가로챈다).
 */
function lobFits(match, p, q, d, open) {
  if (d < PS.lob.minDist || d > LOB_MAX_DIST || open < LOB_OPEN) return false;
  const dir = dirOf(p.team);
  if ((q.x + q.vx * 1.2) * dir > LOB_MAX_X || Math.abs(q.z + q.vz * 1.2) > W - 2) return false;
  return nearestOpp(match, p.team, p.x, p.z) > 2;
}

/** actions.passKind 와 같은 기준으로 길게 누른 패스가 로빙이 되는가 (길이 1.6 m 안에 상대 · 16 m 이상). */
function becomesLob(match, p, q, d) {
  if (d < PS.lob.minDist) return false;
  if (d >= PS.auto.lobDistance) return true;
  const ux = (q.x - p.x) / d; const uz = (q.z - p.z) / d;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    const along = rx * ux + rz * uz;
    if (along < 0) continue;
    if (Math.abs(rx * uz - rz * ux) <= PS.auto.laneHalfWidth) return true;
  }
  return false;
}

function teammatePassValue(match, p, q, pressured) {
  const dir = dirOf(p.team);
  const d = dist(p.x, p.z, q.x, q.z);
  if (d < PS.target.minDist + 1 || d > PS.target.maxDist - 2) return -9;
  const P = UT.pass;
  const progress = (q.x - p.x) * dir;
  const open = nearestOpp(match, p.team, q.x, q.z);
  const blocked = passIntercepted(match, p, q, d);
  // 로빙은 받는 선수가 비어 있을 때만 길을 살린다 (붙어 있는 상대와 떨어지는 공을 다투면 거의 진다)
  const lob = blocked && lobFits(match, p, q, d, open);
  let v = P.base + P.progress * clamp(progress / P.progressRef, -1, 1) + P.open * clamp(open / P.openRef, 0, 1);
  if (pressured) v += P.pressure;
  // 계약과 다름: 상대가 이미 길 위에 있거나 넉넉히 먼저 닿는 길(blocked 2)은 −0.40 대신 −0.75 — 가로채기는 곧 소유 전환이다
  if (blocked) v += lob ? P.lobPenalty : blocked === 2 ? SURE_BLOCK_PENALTY : P.laneBlocked;
  // 계약과 다름: GDD 11.3 의 식에 "바짝 붙은 동료" 감점을 더했다 — 받는 순간 공이 노출(6틱)되어 바로 빼앗긴다
  if (open < MARKED_DIST) v -= MARKED_PENALTY * (MARKED_DIST - open) / MARKED_DIST;
  // 계약과 다름: 슛 자리에 선 동료에게 주는 마지막 패스에 덤을 준다 (받아서 바로 차면 골키퍼가 자리를 다시 잡기 전이다)
  if (!blocked && q.x * dir > ASSIST_ZONE_X) v += ASSIST_BONUS * shotValue(match, q, q.x, q.z);
  return v;
}

function isCarrierBlockedFromSpecials(match, p) {
  return match.teams[p.team].human >= 0;   // GDD 11.6: 사람 팀의 AI 동료는 필살 슛 · 궁극기 · 돌파를 쓰지 않는다 (기력은 사람이 쓴다)
}

function decideCarrier(match, p, C, D, dummy) {
  const ai = p.ai;
  const dir = C.dir;
  const T = match.teams[p.team];
  const xr = p.x * dir;
  const gx = L * dir;
  const dGoal = dist(p.x, p.z, gx, 0);
  const near = nearestOpp(match, p.team, p.x, p.z);
  const pressured = near <= UT.dribble.pressureRadius;
  const noise = D.noise;
  const attackAllowed = dummy !== 'defend';
  // 드리블
  dribbleDir(match, p, DRB);
  const ahead = spaceAhead(match, p, DRB.x, DRB.z);
  let bestPlan = PLAN.DRIBBLE;
  let bestV = UT.dribble.base + UT.dribble.space * clamp(ahead / UT.dribble.spaceRef, 0, 1) + (pressured ? UT.dribble.pressure : 0) + (rnd(match) * 2 - 1) * noise;
  let tgt = -1;
  let holdA = 0;
  // 슛
  if (attackAllowed && dGoal <= UT.shoot.maxDist) {
    let v = shotValue(match, p, p.x, p.z);
    // 계약과 다름: 골문 9 m 안에서는 더 몰고 들어갈 자리가 거의 없다 — 조금이라도 기회가 있으면 슛 값에 덤
    if (dGoal <= CLOSE_SHOT_DIST && v >= CLOSE_SHOT_MIN) v += CLOSE_SHOT_BONUS;
    if (facingGoal(p) > FACING_LIMIT - 0.2) v *= 0.5;
    if (v >= UT.shoot.threshold) {
      v += (rnd(match) * 2 - 1) * noise;
      if (v > bestV) { bestV = v; bestPlan = PLAN.SHOOT; }
    }
  }
  // 필살 슛 · 궁극기 (기력과 필살기가 있을 때만 — 대역 specials 면 canUseSpecial 이 거절해 고르지 않는다)
  if (attackAllowed && !isCarrierBlockedFromSpecials(match, p)) {
    const S = UT.specialShot;
    if (dGoal <= S.maxDist && specialReady(match, p, true) === 'ultimate') {
      const v = S.ultimate + (rnd(match) * 2 - 1) * noise;
      if (v > bestV) { bestV = v; bestPlan = PLAN.ULT; }
    } else if (xr > BALANCE.special.shotZoneMinX && dGoal <= S.maxDist && ai.spPoss !== T.ai.poss && specialReady(match, p, false) === 'shot') {
      ai.spPoss = T.ai.poss;
      if (roll(match, D.specialUse)) {
        const oppGk = match.players[(1 - p.team) * 5];
        const trailing = match.score[p.team] < match.score[1 - p.team] ? 1 : 0;
        const v = S.base + S.perExtraKi * (p.ki - 1) + S.trailing * trailing + (oppGk.state !== 'out' && oppGk.ki >= 1 ? S.gkHasKi : 0) + (rnd(match) * 2 - 1) * noise;
        if (v > bestV) { bestV = v; bestPlan = PLAN.SP_SHOT; }
      }
    }
  }
  // 패스 (동료마다)
  let bestPass = -9; let passQ = null;
  if (attackAllowed) {
    for (const q of match.players) {
      if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out') continue;
      if (q.state !== 'idle' && q.state !== 'move') continue;
      const v = teammatePassValue(match, p, q, pressured) + (rnd(match) * 2 - 1) * noise;
      if (v > bestPass) { bestPass = v; passQ = q; }
    }
    // 계약과 다름: GDD 11.3 은 가장 큰 값을 고른다. 압박이 없으면 패스는 드리블 · 슛보다 PASS_CALM_MARGIN 만큼 나아야 고른다
    // (값이 비슷한데 패스를 고르면 짧은 패스가 끝없이 오가고 가로채기로 소유가 너무 자주 바뀐다)
    if (passQ && bestPass > bestV + (pressured ? 0 : PASS_CALM_MARGIN)) {
      bestV = bestPass; bestPlan = PLAN.PASS; tgt = passQ.id;
      const d = dist(p.x, p.z, passQ.x, passQ.z);
      const lane = passIntercepted(match, p, passQ, d);
      const wantLob = lane && lobFits(match, p, passQ, d, nearestOpp(match, p.team, passQ.x, passQ.z));
      const wantThrough = !lane && ROLE_OF[passQ.id] === ROLE.RUN && d >= 10 && !becomesLob(match, p, passQ, d);
      const long = wantLob || wantThrough;
      holdA = long ? IN_PASS_HOLD + rndInt(match, 1, 3) : rndInt(match, 1, 3);
    }
  }
  // 필살 돌파 (자기 진영, 앞 6 m 에 상대 둘 이상)
  if (attackAllowed && !isCarrierBlockedFromSpecials(match, p) && xr <= 0 && ai.dsPoss !== T.ai.poss) {
    const S = UT.dribbleSpecial;
    if (opponentsWithin(match, p, S.radius, dir, 0) >= S.minOpponentsAhead && specialReady(match, p, false) === 'dribble') {
      ai.dsPoss = T.ai.poss;
      if (roll(match, D.specialUse)) {
        const v = S.base + (rnd(match) * 2 - 1) * noise;
        if (v > bestV) { bestV = v; bestPlan = PLAN.SP_DRIBBLE; }
      }
    }
  }
  // 걷어내기
  if (attackAllowed && xr < UT.clear.ownZoneX && pressured && bestPass < UT.clear.passBelow && UT.clear.value > bestV) {
    bestV = UT.clear.value; bestPlan = PLAN.CLEAR;
  }
  ai.plan = bestPlan;
  ai.tgt = tgt;
  if (bestPlan === PLAN.PASS) press(p, 'a', holdA);
  else if (bestPlan === PLAN.SHOOT) {
    const hold = shotHold(match, p, D, near, dGoal);
    ai.aimZ = pickAim(match, p, hold);
    ai.curve = 0;
    if (dGoal >= CURVE_MIN_DIST && Math.abs(ai.aimZ) > AIM_SAFE && roll(match, CURVE_CHANCE)) { ai.curve = Math.sign(ai.aimZ); ai.aimZ = ai.curve * AIM_INNER; }
    press(p, 'b', hold);
  }
  else if (bestPlan === PLAN.SP_SHOT) press(p, 's', rndInt(match, BALANCE.special.power.chargeMaxTicks - 10, BALANCE.special.power.chargeMaxTicks));
  else if (bestPlan === PLAN.SP_DRIBBLE) press(p, 's', 1);
  else if (bestPlan === PLAN.ULT) press(p, 'ult', 1);
  else if (bestPlan === PLAN.CLEAR) ai.clearT = 0;
}

const IN_PASS_HOLD = BALANCE.input.passHoldTicks;

/**
 * 발이 닿는 앞쪽(등 뒤 120° 밖)에 선 수비를 스핀 무브로 제친다 — 결정 주기마다 (회피 확률 × BEAT_SCALE).
 * 스핀 동안은 발 뻗기가 닿지 않고(combat.pokes) 공을 2.4 m 몰고 나간다.
 */
function beatDefender(match, p, D, n) {
  const ai = p.ai;
  if (p.cdSpin > 0 || p.stamina < SPIN_STAMINA || pressing(p) || n < ai.spT) return false;
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  let o = null; let bd = BEAT_RANGE;
  for (const q of match.players) {
    if (q.team === p.team || q.isGK || (q.state !== 'idle' && q.state !== 'move')) continue;
    const dx = q.x - p.x; const dz = q.z - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > bd || d < 1e-3 || (dx * fx + dz * fz) / d < SHIELD_COS) continue;
    bd = d; o = q;
  }
  if (!o) return false;
  ai.spT = n + D.decisionTicks;
  if (!roll(match, D.dodgeChance * BEAT_SCALE)) return false;
  // 수비의 옆으로: 수비 쪽과 직각인 두 방향 가운데 상대 골문에 가까운 쪽, 앞으로 조금 섞는다
  const dir = dirOf(p.team);
  const ux = (o.x - p.x) / bd; const uz = (o.z - p.z) / bd;
  let px = -uz; let pz = ux;
  if (px * dir < 0 || (px * dir === 0 && pz * p.z > 0)) { px = -px; pz = -pz; }
  stickDir(p, px + ux * 0.5, pz + uz * 0.5);
  return press(p, 'c', 1);
}

function carrier(match, p, C, D, dummy, n) {
  const ai = p.ai;
  if (dummy !== 'still' && ai.plan === PLAN.DRIBBLE && beatDefender(match, p, D, n)) return;
  if (!ai.had) {
    ai.had = 1;
    ai.plan = PLAN.DRIBBLE;
    ai.dec = n + Math.max(4, Math.round(D.decisionTicks / 3));
  }
  if (n >= ai.dec && !pressing(p)) {
    decideCarrier(match, p, C, D, dummy);
    ai.dec = n + D.decisionTicks;
  }
  switch (ai.plan) {
    case PLAN.PASS: {
      const q = ai.tgt >= 0 ? match.players[ai.tgt] : null;
      if (q && q.state !== 'out') { stickDir(p, q.x - p.x, q.z - p.z); p.cmd.passTo = q.id; }
      if (!pressing(p)) ai.plan = PLAN.DRIBBLE;
      break;
    }
    case PLAN.CLEAR: {
      const dir = C.dir;
      stickDir(p, dir, p.z > 0 ? 0.5 : -0.5);
      ai.clearT += 1;
      if (Math.cos(p.yaw - Math.atan2(dir, 0)) > 0.3 || ai.clearT > 18) {
        if (press(p, 'b', SH.tapTicks + 2)) ai.plan = PLAN.HOLD;
      }
      break;
    }
    case PLAN.HOLD:
      if (!pressing(p)) ai.plan = PLAN.DRIBBLE;
      break;
    case PLAN.SP_SHOT: {
      const gx = L * C.dir;
      stickDir(p, gx - p.x, -p.z);
      if (!pressing(p)) ai.plan = PLAN.DRIBBLE;
      break;
    }
    default:
      if (pressing(p)) { const gx = L * C.dir; stickDir(p, gx - p.x, -p.z); }
      else dribble(match, p);
  }
}

/** 슛을 모으는 중: 골문 가운데로 천천히, 떼는 틱에 겨냥 스틱. 필살 슛 충전은 골문 쪽으로. */
function charging(match, p) {
  const ai = p.ai;
  const gx = L * dirOf(p.team);
  if (p.sub === 'shot' && ai.hold <= 1) {
    // 떼는 틱에 다시 겨냥한다: 모으는 동안 골키퍼가 호 위를 옮겨 간다
    if (!ai.curve) ai.aimZ = pickAim(match, p, p.stateTick + 1);
    aimStick(p, ai.aimZ);
    return;
  }
  stickDir(p, gx - p.x, -p.z);
}

function kicking(match, p) {
  if ((p.sub === 'shot' || p.sub === 'clear') && p.act && !p.act.done) {
    if (p.sub === 'shot') aimStick(p, p.ai.aimZ);
    return;
  }
  followShot(match, p);
}

// ── 공중 공 · 받기 ─────────────────────────────────────────────────────────────

// 이번 AI 틱의 공 궤적 (공중 공 근처의 선수 여럿이 같은 틱에 같은 것을 묻는다). 같은 경기 · 같은 AI 틱 · 같은 공 상태일 때만 다시 쓴다.
const PATH_KEY = { match: null, n: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, len: 0 };

function aerialPath(match) {
  const b = match.ball;
  const k = PATH_KEY;
  const n = match.teams[0].ai.n;
  if (k.match === match && k.n === n && k.x === b.x && k.y === b.y && k.z === b.z && k.vx === b.vx && k.vy === b.vy && k.vz === b.vz) return k.len;
  k.match = match; k.n = n; k.x = b.x; k.y = b.y; k.z = b.z; k.vx = b.vx; k.vy = b.vy; k.vz = b.vz;
  k.len = predictPath(match, AE.windowTicks, 1, PATH);
  return k.len;
}

/** actions 의 aerialMeet 과 같은 계산 (같은 틱의 같은 상태에서 같은 답이 나오게). */
function aerialMeetAI(match, p) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded || b.y < AE.minBallY) return null;
  const n = aerialPath(match);
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = PATH[k];
    if (q.t < 2 || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z));
    if (d <= AE.reach && d < bestD - 1e-6) { best = q; bestD = d; }
  }
  if (!best) return null;
  MEET.t = best.t; MEET.x = best.x; MEET.y = best.y; MEET.z = best.z;
  return MEET;
}

/**
 * 공중 공을 발리 · 헤딩 · 헤딩 패스로. 눌렀으면 true.
 * 슛 자리가 아니면 받을 수 있는 높이(가슴 1.5 m 까지)의 공은 그냥 받고, 그보다 높은 공도 상대가 붙어 있거나
 * 우리 진영 깊은 곳일 때만 머리로 걷어낸다 (헤딩 패스끼리 핑퐁이 되지 않게).
 */
function tryAerial(match, p, C, D) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded || b.y < AE.minBallY) return false;
  const dxy = dist(p.x, p.z, b.x, b.z);
  const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (dxy > AE.reach + (sp * AE.windowTicks) / 60) return false;
  const xr = C.dir * p.x;
  const gx = L * C.dir;
  const canShoot = xr > 4 && dist(p.x, p.z, gx, 0) <= AERIAL_SHOT_DIST && facingGoal(p) < FACING_LIMIT - 0.3;
  const contested = nearestOpp(match, p.team, p.x, p.z) < 2.2;
  if (!canShoot && !contested && xr > -12) return false;
  const meet = aerialMeetAI(match, p);
  if (!meet) return false;
  // 머리 높이의 슛(헤딩 ×0.72)은 가까울 때만, 발리 높이는 18 m 까지
  const shootZone = canShoot && dist(meet.x, meet.z, gx, 0) <= (meet.y <= AE.volley.yMax ? AERIAL_SHOT_DIST : HEADER_SHOT_DIST);
  if (!shootZone && meet.y <= TR.chestMaxY) return false;
  if (!shootZone && !contested && xr > -12) return false;
  const ai = p.ai;
  if (ai.aerDo === 0) ai.aerDo = roll(match, D.chargeSkill) ? 2 : 1;
  const lead = Math.round(AE.windowTicks / 2);
  if (ai.aerDo === 2 && meet.t > lead + 3) return false;
  if (shootZone) aimStick(p, pickAim(match, p));
  else stickDir(p, C.dir, 0);
  if (press(p, shootZone ? 'b' : 'a', 1)) { ai.aerDo = 0; return true; }
  return false;
}

/** 오는 패스를 원터치로 (GDD 6.3): 좋은 슛 자리면 B, 압박받으면 A(가장 좋은 동료에게). 눌렀으면 true. */
function tryOneTouch(match, p, C, D) {
  const b = match.ball;
  const ai = p.ai;
  if (b.mode !== 'free' || b.y > TR.footMaxY) return false;
  const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (sp < 2) return false;
  const d = dist(p.x, p.z, b.x, b.z);
  const tArrive = ((d - TR.radius) / sp) * 60;
  if (tArrive > 9 || tArrive < 1) return false;
  if (ai.otDo === 0) {
    const dGoal = dist(p.x, p.z, L * C.dir, 0);
    const near = nearestOpp(match, p.team, p.x, p.z);
    ai.otDo = 3;
    if (dGoal <= 17 && C.dir * p.x > 6 && facingGoal(p) < 1.2 && shotValue(match, p, p.x, p.z) >= UT.shoot.threshold && roll(match, ONE_TOUCH_SHOT_CHANCE)) ai.otDo = 2;
    else if (near < 2.2 && roll(match, ONE_TOUCH_PASS_CHANCE)) {
      let best = -9; let bq = -1;
      for (const q of match.players) {
        if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out') continue;
        const v = teammatePassValue(match, p, q, true);
        if (v > best) { best = v; bq = q.id; }
      }
      if (bq >= 0 && best > ONE_TOUCH_PASS_MIN) { ai.otDo = 1; ai.tgt = bq; }
    }
  }
  if (ai.otDo === 2) { aimStick(p, pickAim(match, p, ONE_TOUCH_HOLD)); if (press(p, 'b', 1)) { ai.otDo = 4; return true; } }
  if (ai.otDo === 1) {
    const q = match.players[ai.tgt];
    p.cmd.passTo = q.id;
    if (press(p, 'a', 1)) { ai.otDo = 5; return true; }
  }
  return false;
}

function chase(match, p, C, D) {
  const b = match.ball;
  const ai = p.ai;
  const role = ROLE_OF[p.id];
  if (role === ROLE.RECEIVE && ai.otDo >= 4 && b.pass && b.pass.to === p.id) {
    // 원터치를 눌렀다: 패스 받을 선수는 그대로 공 쪽으로, passTo 는 받는 틱까지 유지
    if (ai.otDo === 5 && ai.tgt >= 0) p.cmd.passTo = ai.tgt;
    if (ai.otDo === 4) aimStick(p, pickAim(match, p));
    return;
  }
  if (tryAerial(match, p, C, D)) return;
  if (role === ROLE.RECEIVE && tryOneTouch(match, p, C, D)) return;
  const d = dist(p.x, p.z, b.x, b.z);
  if (d < 2.2 && b.y < 1.2) {
    steer(p, b.x + b.vx * 0.12, b.z + b.vz * 0.12, 0.02, 99);
    if (role === ROLE.RECEIVE) { p.cmd.mx *= 0.6; p.cmd.mz *= 0.6; }
    return;
  }
  steer(p, TX[p.id], TZ[p.id], ARR[p.id], SPR[p.id]);
}

// ── 수비 ───────────────────────────────────────────────────────────────────────

function pressMove(match, p, c) {
  const b = match.ball;
  const fx = Math.sin(c.yaw); const fz = Math.cos(c.yaw);
  const tx = p.x - c.x; const tz = p.z - c.z;
  const tl = Math.sqrt(tx * tx + tz * tz) || 1e-6;
  const shielded = (tx * fx + tz * fz) / tl < SHIELD_COS;
  if (tl < 2.6 && !shielded) {
    // 앞이나 옆이면 공으로 발을 뻗으러 붙는다
    steer(p, b.x + c.vx * 0.1, b.z + c.vz * 0.1, 0.05, 99);
    return;
  }
  steer(p, TX[p.id], TZ[p.id], ARR[p.id], SPR[p.id]);
}

/** 공 가진 c 의 공에 발이 닿는가 (combat.pokes 의 거리 · 등 뒤 120° 가림). */
function canPoke(match, p, c) {
  const b = match.ball;
  if (dist(p.x, p.z, b.x, b.z) > POKE_REACH) return false;
  const tx = p.x - c.x; const tz = p.z - c.z;
  const tl = Math.sqrt(tx * tx + tz * tz) || 1e-6;
  return (tx * Math.sin(c.yaw) + tz * Math.cos(c.yaw)) / tl >= SHIELD_COS;
}

/** 필살 수비의 조건 (GDD 11.4). */
function defenseSpecialFits(match, p, c, archetype) {
  const S = DEF.special;
  const dc = c ? dist(p.x, p.z, c.x, c.z) : 99;
  switch (archetype) {
    case 'shock': return dc <= S.shockRadius || opponentsWithin(match, p, S.shockRadius, 0, 0) >= 2;
    case 'rush': {
      if (!c || dc > S.rushRange) return false;
      const ang = Math.abs(wrapAngle(yawOf(c.x - p.x, c.z - p.z) - p.yaw));
      return ang <= S.rushArc;
    }
    case 'pull': {
      const b = match.ball;
      if (c) return dc <= S.pullRange;
      return !!(b.pass && b.mode === 'free' && dist(p.x, p.z, b.x, b.z) <= S.pullRange && match.players[b.pass.from].team !== p.team);
    }
    case 'wall': {
      for (const o of match.players) {
        if (o.team === p.team || o.state === 'out') continue;
        if (dist(p.x, p.z, o.x, o.z) > S.wallRange) continue;
        if ((o.state === 'charge' && o.sub === 'special') || o.state === 'special' || o.state === 'barge') return true;
      }
      return false;
    }
    case 'freeze': return dc <= S.freezeRange;
    default: return dc <= S.shockRadius;
  }
}

/** 상대 공일 때 수비 행동 (결정 주기마다 한 번). 눌렀으면 true. */
function defend(match, p, C, D, n, dummy) {
  const ai = p.ai;
  if (dummy === 'attack' || n < ai.dDec || pressing(p)) return false;
  const c = C.theirs ? match.players[C.carrier] : null;
  if (c && (c.isGK || c.state === 'out')) return false;
  const dc = c ? dist(p.x, p.z, c.x, c.z) : 99;
  // 필살 수비
  const oppPoss = match.teams[1 - p.team].ai.poss;
  if (p.ki >= 1 && ai.dfPoss !== oppPoss && specialReady(match, p, false) === 'defense') {
    const spDef = p.d.sp && p.d.sp.defense ? getSpecial(p.d.sp.defense) : null;
    if (spDef && defenseSpecialFits(match, p, c, spDef.archetype)) {
      ai.dfPoss = oppPoss;
      if (roll(match, defSpecialChance(match, p.team))) { ai.dDec = n + D.decisionTicks; if (press(p, 's', 1)) return true; }
    }
  }
  if (!c) return false;
  // 몸으로 덤비는 것은 압박하는 선수와 바로 곁(2 m)의 선수만 — 대인 · 커버는 자리를 지킨다
  if (ROLE_OF[p.id] !== ROLE.PRESS && dc > ENGAGE_DIST) return false;
  // 어깨치기: 6 m/s 넘게 달려가는 중 2.5 m 안
  const tx = c.x - p.x; const tz = c.z - p.z;
  const headCos = dc > 1e-3 ? (Math.sin(p.yaw) * tx + Math.cos(p.yaw) * tz) / dc : 1;
  if (p.sprinting && p.speed >= CB.barge.minSpeed && dc <= DEF.bargeRange && headCos > 0.8) {
    ai.dDec = n + D.decisionTicks;
    if (!roll(match, D.tackleChance * TACKLE_SCALE)) return false;
    stickDir(p, tx, tz);
    return press(p, 'a', 1);
  }
  // 타격: 1.4 m 안. 공에 발이 닿는 앞 · 옆이면 발 뻗기(경합)에 맡기고, 등 뒤로 막혔을 때 친다
  if (dc <= DEF.strikeRange) {
    ai.dDec = n + D.decisionTicks;
    if (canPoke(match, p, c) || overCombo(p, D) || !roll(match, D.tackleChance * STRIKE_SCALE)) return false;
    stickDir(p, tx, tz);
    return press(p, 'a', 1);
  }
  // 슬라이딩: 3.2 m 안, 접근각 ±34°, 결정마다 확률
  if (dc <= DEF.slideRange && dc > SLIDE_MIN_DIST) {
    const b = match.ball;
    const bx = b.x + c.vx * 0.15 - p.x; const bz = b.z + c.vz * 0.15 - p.z;
    const ang = Math.abs(wrapAngle(yawOf(bx, bz) - p.yaw));
    if (ang <= DEF.slideArc) {
      ai.dDec = n + D.decisionTicks;
      if (roll(match, D.tackleChance * TACKLE_SCALE)) { stickDir(p, bx, bz); return press(p, 'b', 1); }
    }
  }
  return false;
}

/** 지금 A 를 누르면 이어지는 연타가 난이도의 최대 연타를 넘는가 (actions: 연타 창이 열려 있으면 p.chain 번째 타격이 나간다). */
function overCombo(p, D) {
  return p.chainExpire > 0 && p.chain >= Math.min(D.comboMax, 3);
}

/** 분신 · 잔상에 속은 압박 수비: 그것을 쫓고, 닿으면 친다 (GDD 9.4). 속지 않았으면 false. */
function chaseFake(match, p, D, n, dummy) {
  const e = fakeFor(match, p, n);
  if (!e) return false;
  steer(p, e.x, e.z, 0.3, 2);
  if (dummy !== 'attack' && !pressing(p) && dist(p.x, p.z, e.x, e.z) <= DEF.strikeRange && !overCombo(p, D)) {
    stickDir(p, e.x - p.x, e.z - p.z);
    press(p, 'a', 1);
  }
  return true;
}

/** GDD 11.5: 공에서 6 m 안에서만, 1.4 m 안의 공 없는 상대에게 초당 확률로 선제 타격. */
function brawl(match, p, D, dummy) {
  if (dummy === 'attack' || D.aggressionPerSec <= 0 || pressing(p)) return false;
  const b = match.ball;
  if (dist(p.x, p.z, b.x, b.z) > AI.fight.brawlRadius) return false;
  // 이어 치기: 방금 내가 맞혀 휘청이는 상대가 아직 닿으면 다시 연타를 건다 (균형이 무너지면 넘어진다)
  for (const o of match.players) {
    if (o.team === p.team || o.state !== 'stagger' || !o.act || o.act.by !== p.id || o.isGK) continue;
    if (dist(p.x, p.z, o.x, o.z) > DEF.strikeRange + FOLLOW_UP_EXTRA) continue;
    if (overCombo(p, D) || !roll(match, D.tackleChance * FOLLOW_UP_PER_TICK)) return false;
    stickDir(p, o.x - p.x, o.z - p.z);
    return press(p, 'a', 1);
  }
  let best = null; let bd = DEF.strikeRange;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out' || o.hasBall || o.isGK) continue;
    if (o.state === 'down' || o.state === 'getup' || o.invuln > 0) continue;
    const d = dist(p.x, p.z, o.x, o.z);
    if (d < bd) { bd = d; best = o; }
  }
  if (!best || overCombo(p, D) || !roll(match, D.aggressionPerSec / 60)) return false;
  stickDir(p, best.x - p.x, best.z - p.z);
  return press(p, 'a', 1);
}

/**
 * 골키퍼가 발로 공을 가졌을 때 (구역 밖에서 받았거나 손을 쓸 수 없던 공): 곧바로 가장 좋은 동료에게 패스,
 * 마땅치 않으면 앞으로 걷어낸다. 몰고 나가지 않는다.
 */
export function gkFeet(match, p, C, D, n) {
  const ai = p.ai;
  if (p.state === 'charge') { charging(match, p); return; }
  if (p.state === 'kick') { kicking(match, p); return; }
  if (p.state !== 'idle' && p.state !== 'move') return;
  if (pressing(p)) {
    if (ai.plan === PLAN.PASS && ai.tgt >= 0) { const q = match.players[ai.tgt]; stickDir(p, q.x - p.x, q.z - p.z); p.cmd.passTo = q.id; }
    else stickDir(p, C.dir, 0);
    return;
  }
  let best = -9; let bq = null;
  const pressured = nearestOpp(match, p.team, p.x, p.z) <= UT.dribble.pressureRadius;
  for (const q of match.players) {
    if (q.team !== p.team || q.id === p.id || q.state === 'out') continue;
    const v = teammatePassValue(match, p, q, pressured);
    if (v > best) { best = v; bq = q; }
  }
  if (bq && best >= UT.clear.passBelow) {
    ai.plan = PLAN.PASS; ai.tgt = bq.id;
    stickDir(p, bq.x - p.x, bq.z - p.z);
    p.cmd.passTo = bq.id;
    const d = dist(p.x, p.z, bq.x, bq.z);
    press(p, 'a', 2);
    return;
  }
  ai.plan = PLAN.CLEAR;
  stickDir(p, C.dir, p.z > 0 ? 0.4 : -0.4);
  if (Math.cos(p.yaw - Math.atan2(C.dir, 0)) > 0.3) press(p, 'b', SH.tapTicks + 2);
}

// ── 들머리 ─────────────────────────────────────────────────────────────────────

/** 필드 선수 하나의 명령 (cmd 는 이미 중립). n = thinkAI 틱 세기, dummy = 연습 허수아비 모드. */
export function thinkField(match, p, C, D, n, dummy) {
  const ai = p.ai;
  if (!p.hasBall) { ai.had = 0; if (ai.plan !== PLAN.NONE && !pressing(p)) ai.plan = PLAN.NONE; }
  if (p.state !== 'strike') ai.lastChain = 0;
  if (p.state !== 'launched') ai.tech = 0;
  if (ROLE_OF[p.id] !== ROLE.RECEIVE) ai.otDo = 0;
  switch (p.state) {
    case 'idle': case 'move': break;
    case 'charge': charging(match, p); return;
    case 'kick': kicking(match, p); return;
    case 'strike': striking(match, p, D); return;
    case 'launched': launched(match, p, D); return;
    default: return;
  }
  if (reflexes(match, p, D, n, dummy)) return;
  if (p.hasBall) {
    carrier(match, p, C, D, dummy, n);
    avoidHazards(match, p);
    return;
  }
  if (followShot(match, p)) return;
  const role = ROLE_OF[p.id];
  if (role === ROLE.CHASE || role === ROLE.RECEIVE) chase(match, p, C, D);
  else if (role === ROLE.PRESS && C.theirs) { if (chaseFake(match, p, D, n, dummy)) return; pressMove(match, p, match.players[C.carrier]); }
  else steer(p, TX[p.id], TZ[p.id], ARR[p.id], SPR[p.id]);
  if (avoidHazards(match, p)) return;
  if (pressing(p)) return;
  if (C.theirs || (C.loose && !C.attack)) { if (defend(match, p, C, D, n, dummy)) return; }
  brawl(match, p, D, dummy);
}

