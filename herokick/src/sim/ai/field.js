// src/sim/ai/field.js — 필드 선수의 판단 (GDD 11.2 – 11.5, 6 · 7장의 조작을 AI 가 누른다).
//# allFunctionsCalledOnLoad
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
import { fromLine, lineX, midX, wideZ } from '../../data/fieldmap.js';
import { clamp, wrapAngle, hyp2 } from '../../core/math.js';
import { groundPassSpeed } from '../actions.js';
import { pitchOf } from '../hazards.js';
import { dramaOf } from '../drama.js';
import { AB_AI } from '../../data/abilities.js';
import { abOf, trickOf, trickSide, trickTarget } from '../ability.js';
import {
  AI, L, W, PR, GOAL_HALF, PLAN, ROLE, dirOf, rnd, roll, rndInt, press, pressing, canSprint, steer, stickDir,
  dist, diffOf, openGoal, specialReady, specialSoon, mercyTicks, defSpecialChance, gkReaction, fakeFor, flightPath, FLIGHT,
} from './util.js';
import { ROLE_OF, TX, TZ, ARR, SPR, WALK, NOPP, idleTicks } from './team.js';
import { SPU, specialGoalOdds, goalCos, carrierDanger, canAfford } from './spuse.js';

const SH = BALANCE.shot;
const PS = BALANCE.pass;
const AE = BALANCE.aerial;
const CB = BALANCE.combat;
const TR = BALANCE.trap;
const UT = AI.utility;
const DEF = AI.defend;
const CR = PS.cross;
const XU = UT.cross;
const DRU = UT.dribble;
const THIRD = L / 3;
const AIM_HALF = SH.aim.goalHalf;
const FACING_LIMIT = SH.aim.facingLimit;
const POKE_REACH = CB.steal.pokeRange + PR;
const SHD = BALANCE.dribble.shield;
const SHIELD_COS = Math.cos(Math.PI - SHD.arc / 2);          // 막는 호의 경계: 이보다 등 쪽의 수비는 찌르지 못한다 (combat.pokes)
const STANCE_COS = Math.cos(Math.PI - SHD.stanceArc / 2);    // 버티기 자세(c.shield)일 때의 경계
const PROTECT_COS = Math.cos(BALANCE.dribble.protect.frontArc);   // 받기 보호(c.protect) 중에는 정면 이 안에서만 태클이 통한다
const IDLE = AI.press.idle;
const DSP = BALANCE.special.defense;

const OG = { z: 0 };
const LAST_OPEN = { v: 0 };       // 마지막 shotValue 의 열린 골문 비율 (중거리 슛 조건)
const GKB = BALANCE.gk;
const BALL_R = BALANCE.ball.radius;
const AIMR = { z: 0, margin: 0 };
const AIM_CANDIDATES = [-2.1, -1.4, -0.6, 0.6, 1.4, 2.1];
const AIM_SAFE = 1.8;            // 이보다 바깥 겨냥은 오차로 빗나갈 수 있어 여유를 조금 깎는다
const AIM_EDGE_COST = 0.1;
const KEEPER_FREE = 3;           // 골키퍼가 없거나 쓰러져 있으면 이 여유로 본다
const OPEN_FLOOR = 0.35;         // 슛 값에서 열린 골문 비율의 바닥 (막힌 슛도 흐른 공이 남는다)
const TYPICAL_HOLD = Math.round(SH.chargeMaxTicks * 0.667);   // 슛 값을 매길 때 가정하는 충전 (틱) — 힘 c 로 적어 게이지 길이가 바뀌어도 같은 힘이다 (PLAY3 2.4)
const AIM_CORNER = 2.1;          // 겨냥하는 구석 (골문 가운데에서 m, 기둥은 2.75)
const AIM_INNER = 1.2;           // 안쪽으로 몰린 슛의 겨냥 (난이도의 finish.corner 가 모자랄 때)
const INNER_MIN_DIST = 8;        // 이보다 가까우면 언제나 구석으로 찬다
const AERIAL_SHOT_DIST = 18;     // 발리를 슛으로 쓰는 골문까지 거리 (m)
const HEADER_SHOT_DIST = 11;     // 헤딩 슛 (m)
const INTERCEPT_REACT = 8;       // 패스를 보고 상대가 움직이기 시작할 때까지 (틱)
const INTERCEPT_SURE = 12;       // 이만큼 먼저 닿으면 확실히 막힌 길
const SURE_BLOCK_PENALTY = -1.0;    // 확실히 막힌 땅볼 (재 보니 30% 만 닿았다): 다른 수가 아주 나쁠 때만 고른다 — 이 값이 패스 성공률(≤ 0.8)과 소유 전환(≤ 12/분)을 맞바꾼다
const PASS_LOOKAHEAD = 5 / 60;   // 패스 길을 볼 때 상대를 이만큼(초) 앞으로 옮겨 본다 (누름 → 맞음)
const NEAR_BLOCK_DIST = 2.0;     // 차는 선수에게 이만큼 붙은 상대가
const NEAR_BLOCK_COS = 0.5;      //   패스 방향 ±60° 안이면 막힌 길
const PRESS_BLOCK_DIST = 2.9;    // 앞을 막고 선 압박 수비(contain 1.8–2.6 m)가
const PRESS_LOOKAHEAD = 12 / 60;  // 다가오는 압박 수비는 이만큼(초) 뒤 자리로도 본다
const PRESS_BLOCK_COS = 0.77;    //   패스 방향 ±40° 안이면 막힌 길 (재 보니 가로채인 패스의 69% 가 차는 자리에서 압박 수비에게 — AI-R5)
const LONG_PASS_FROM = 10;       // 이보다 긴 땅볼은
const LONG_PASS_MARGIN = 1.5;    //   m 당 이만큼(틱) 상대에게 여유를 더 준다
// 계약과 다름: GDD 11.4 의 태클 확률(결정마다 25/45/65/80%)을 그대로 쓰고 1.4 m 안에서 늘 치면 압박 하나가
// 초당 1–2번 덤벼 소유 전환이 목표(분당 8–12)의 두세 배가 된다. 슬라이딩 · 타격 · 어깨치기 모두
// 결정마다 (태클 확률 × 이 배율) 로 굴린다 — 난이도 사이의 비는 그대로다.
const TACKLE_SCALE = 0.14;
const CHARGE_TACKLE_SCALE = 1;   // 슛을 모으는 상대에게는 배율 없이 (반응 틱 뒤에만 — defend 의 공정함 규칙)
const FOLLOW_UP_EXTRA = 0.3;      // 이어 치기를 거는 거리 = 타격 거리 + 이만큼
const FOLLOW_UP_PER_TICK = 0.25; // 이어 치기: 틱마다 (태클 확률 × 이만큼)
const BEAT_RANGE = POKE_REACH + 0.5;  // 이 안의 앞쪽 수비는 곧 발을 뻗는다
const BEAT_SCALE = 0.6;          // 제치기 스핀: 결정마다 (회피 확률 × 이만큼) — 보통 12%. 끝난 뒤 8틱 노출이라 실패하면 곧 빼앗긴다
const SPIN_STAMINA = BALANCE.player.stamina.costSpin;
const ONE_TOUCH_SHOT_CHANCE = 0.7;   // 받는 자리가 슛 자리면 한 번에 찬다 (골키퍼가 자리를 다시 잡기 전에)
const ONE_TOUCH_PASS_CHANCE = 1.0;   // 받을 때 2.2 m 안에 상대가 있으면 한 번에 내준다 (받는 6틱 노출에 발 뻗기로 빼앗기는 것을 피한다)
const ONE_TOUCH_PASS_MIN = 0.4;
const ONE_TOUCH_NEAR = 2.2;          // 원터치 패스를 고르는 상대와의 거리 (m)
const LOOSE_OT_MIN_SPEED2 = 2.25;    // 흐른 공 원터치: 공이 1.5 m/s 넘게 굴러 올 때
const LOOSE_OT_RADIUS = 0.75;        //   받는 반경의 이만큼 안을 지날 때만 (sim 은 1.0 안이면 원터치로 읽는다)
const ONE_TOUCH_HOLD = Math.round(SH.chargeMaxTicks * 0.5);   // sim-core 의 원터치 슛 충전 (0.5)
const STRIKE_SCALE = 0.04;         // 공 가진 선수를 치는 것은 더 드물게 (맞으면 공이 튄다 — 소유 전환이 너무 잦아진다)
const STRIKE_BALL_SLACK = 0.5;     // 등으로 막힌 공까지 이만큼(m, 발 뻗기 거리 밖) 안이면 친다
const CONTAIN_ZONE = 2.6;        // 압박 수비가 이 안(등 뒤 120° 밖)에 들면 지키기 · 발 뻗기를 고른다
const CONTAIN_DIST = 2.6;        // 압박 수비가 공 가진 선수의 골문 쪽에 서는 거리 — 압박 반경(2.5 m) 바로 밖에서 길을 막고, 발은 lunge 때만 뻗는다
const LUNGE_CHANCE = 0.35;       // 결정마다 (태클 확률 × 이만큼) 으로 공에 붙어 발을 뻗는다 (보통 16%)
const LUNGE_TICKS = 30;
const IDLE_CHANCE = 1.2;         // 가만히 선 공(IDLE.take 틱부터)에는 발 뻗기 제한 없이 이 배율로 친다 (PLAY3 2.10)
const ROUND_FROM = 30;           // 버티기 자세로 이만큼(틱) 가만히 있으면 압박 수비가 앞으로 돌아간다
const ROUND_R = [1.2, 1.7];      //   도는 반경 (m)
const ROUND_STEP = 0.9;          //   한 번에 겨누는 각 (라디안)
const LOCK_PULL = 0.35;          // 헛친 슬라이딩으로 묶인 수비 쪽으로 몰고 나가는 힘 (PLAY3 2.10)
const ENGAGE_DIST = 2;           // 압박 역할이 아니어도 이만큼 가까우면 수비 행동을 한다
const LOB_OPEN = 8;              // 로빙을 받을 선수 주변의 빈 거리 (m)
const LOB_MAX_DIST = 24;
const LOB_MAX_X = fromLine(10);  // (44 m: 12) 팀 좌표: 로빙이 떨어질 자리의 앞 한계 (상대 구역 앞)
const CLOSE_SHOT_DIST = 9;
const CLOSE_SHOT_MIN = 0.22;
const CLOSE_SHOT_BONUS = 0.22;
const ASSIST_ZONE_X = fromLine(14); // (44 m: 8) 팀 좌표: 이보다 앞의 동료에게는 슛 자리 덤
const ASSIST_BONUS = 0.4;
const MARKED_DIST = 3.0;         // 이보다 가까이 상대가 붙은 동료는 (받는 6틱 노출에 발 뻗기로 빼앗기는 것이 소유 전환의 큰 몫)
const MARKED_PENALTY = 0.35;     //   이만큼까지 덜 고른다
const MEET = { t: 0, x: 0, y: 0, z: 0 };
// §5.6 · GDD 11.5: 공에서 이만큼(m) 넘게 떨어진 곳에서는 싸움(선제 타격 · 반격 · 분신 치기)을 걸지 않는다 — 6.5 m 밖에 떨어지는 타격을 없앤다
const FIGHT_BALL = 4.5;
const FREE_BALL_NO_STRIKE = 3.0;

const yawOf = (x, z) => Math.atan2(x, z);

// ── 작은 도우미 ────────────────────────────────────────────────────────────────

function nearestOpp(match, team, x, z) {
  let best = 1e9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    if (ux !== 0 || uz !== 0) { if (dx * ux + dz * uz < 0) continue; }
    if (dx * dx + dz * dz <= r * r) n++;
  }
  return n;
}

/** 슛 겨냥 스틱: 정규화한 z 가 겨냥 z / 2.3 이 되게 (actions 의 shotAim 이 읽는 값). */
/** 지금 달려들 수 없는 수비: 헛친 슬라이딩 뒤의 묶임(slideLock) 또는 싸움에서 진 뒤(beatenT). */
function outOfIt(match, o) {
  const pl = match.core.pl[o.id];
  return pl.slideLock > 0 || pl.beatenT > 0;
}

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

/** 이 선수가 찬 슛이 아직 애프터터치 창에 있으면 스틱을 공의 진행 방향으로 (의도하지 않은 회전을 넣지 않고 따라간다). */
function followShot(match, p) {
  const b = match.ball;
  const s = b.shot;
  if (!s || s.by !== p.id || b.mode !== 'free' || s.after <= 0) return false;
  const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (sp < 1) return false;
  const ux = b.vx / sp; const uz = b.vz / sp;
  p.cmd.mx = ux;
  p.cmd.mz = uz;
  return true;
}

/** 예고 중인 운석 · 분출구 자리에서 비켜선다. 비켜섰으면 true. */
function avoidHazards(match, p) {
  for (let i_ = 0, l_ = match.hazards; i_ < l_.length; i_++) { const h = l_[i_];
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team) continue;
    const t = threatEta(o, p);
    if (t >= 0 && t < eta) { eta = t; threat = o; }
  }
  if (!threat) { ai.thr = -1; }
  else {
    if (ai.thr !== threat.id) { ai.thr = threat.id; ai.thrAt = n; ai.thrDo = 0; }
    const can = p.hasBall ? p.cdSpin <= 0 && !(ai.abAt > 0 && n - ai.abAt <= USE.tell + 1) : p.cdDodge <= 0;            // abAt: 기술을 쓰려고 몸을 기울이는 중 (aceTrick)
    if (can && !pressing(p) && n - ai.thrAt >= D.reactionTicks + mercyTicks(match, p.team)) {
      if (ai.thrDo === 0) ai.thrDo = roll(match, D.dodgeChance) ? (roll(match, D.perfectDodgeShare) ? 2 : 1) : 3;
      if (ai.thrDo === 1 || (ai.thrDo === 2 && eta <= 6)) {
        dodgeAway(match, p, threat);
        if (press(p, 'c', 1)) { ai.thrDo = 3; return true; }
      }
    }
  }
  // 절묘한 회피 뒤의 반격 창 (GDD 7.6)
  if (p.counter > 0 && !p.hasBall && dummy !== 'attack' && !pressing(p) && dist(p.x, p.z, match.ball.x, match.ball.z) <= FIGHT_BALL && strikeOk(p)
    && !(match.ball.mode === 'free' && dist(p.x, p.z, match.ball.x, match.ball.z) < FREE_BALL_NO_STRIKE)) {
    let best = null; let bd = 1.8;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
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

const DGOAL = { x: 0, z: 0 };

/**
 * 드리블의 목표 (§5.3): DF 는 x' 4 까지(2 를 넘으면 값이 깎여 패스한다), MF 는 (12, 가운데 쪽), 측면의 공격수는 크로스 자리
 * (x' 16 · |z| 7.5 — 구석 깃발이 아니다), 가운데의 공격수는 하프 스페이스 (17, ±4). 그 자리를 지나면 골문 앞 (예전 목표).
 */
function dribbleGoal(p, out) {
  const dir = dirOf(p.team);
  const xr = p.x * dir;
  const s = p.z >= 0 ? 1 : -1;
  let tx; let tz;
  if (p.slot === 'DF') { tx = DRU.dfMaxX + 2; tz = p.z * 0.8; }
  else if (p.slot === 'MF') { tx = midX(12); tz = p.z * 0.5; }
  else if (Math.abs(p.z) >= CR.zone.minAbsZ && xr > midX(4)) { tx = lineX(16); tz = s * wideZ(7.5); }
  else { tx = lineX(17); tz = s * 4; }
  if (xr > tx - 2) { tx = L - 3.5; tz = clamp(p.z * 0.35, -3, 3); }
  out.x = tx * dir; out.z = tz;
  return out;
}

/** 드리블 방향: 슬롯의 목표를 향하되 앞의 상대를 옆으로 비켜 가고 터치라인을 피한다. */
function dribbleDir(match, p, out) {
  dribbleGoal(p, DGOAL);
  const tx = DGOAL.x;
  const tz = DGOAL.z;
  let ux = tx - p.x; let uz = tz - p.z;
  let ul = Math.sqrt(ux * ux + uz * uz) || 1e-6;
  ux /= ul; uz /= ul;
  let ax = 0; let az = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out' || o.state === 'down') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    const d = Math.sqrt(rx * rx + rz * rz);
    if (d > 5.5 || d < 1e-3) continue;
    const ahead = (rx * ux + rz * uz) / d;
    if (ahead < -0.2) continue;
    // 헛친 슬라이딩으로 묶였거나 막 싸움에서 진 수비는 비켜 가지 않고 그쪽으로 뚫는다 (PLAY3 2.10)
    if (outOfIt(match, o)) { ax += (rx / d) * LOCK_PULL; az += (rz / d) * LOCK_PULL; continue; }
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
  const no = nearestOpp(match, p.team, p.x, p.z);
  // 측면 깊은 곳: 상자 안에 달려 들어갈 동료가 아직 없고 압박도 없으면 천천히 몰며 기다린다 (크로스 받을 선수가 들어올 시간)
  if (no > XU.waitFree && Math.abs(p.z) > XU.waitAbsZ && p.x * dirOf(p.team) > THIRD && !boxRunnerIn(match, p)) {
    p.cmd.mx *= XU.waitStick; p.cmd.mz *= XU.waitStick;
    return;
  }
  // 스프린트 드리블은 공이 노출된다 (5/13틱) — 4 m 안에 상대가 없을 때만
  if (canSprint(p) && p.stamina > 30 && no > (breaking(match, p) ? BREAK_ROOM : 4.2)) p.cmd.sprint = true;
}

const BREAK_ROOM = 2.6;
/** 잠그고 역습의 팀이 방금 공을 땄나 (POLISH_SPEC 3.5): 딴 뒤 directFor 틱은 빠르게 앞으로 간다. */
function breaking(match, p) {
  const PY = diffOf(match, p.team).play;
  return !!PY && !!PY.direct && match.teams[0].ai.n - match.teams[p.team].ai.possN <= PY.directFor;
}

/** 상자 안 달리기(BOX) 동료가 이미 상자 언저리(x′ ≥ XU.waitBoxX)에 있나. */
function boxRunnerIn(match, p) {
  const dir = dirOf(p.team);
  for (let i = p.team * 5; i < p.team * 5 + 5; i++) {
    const q = match.players[i];
    if (q === p || q.isGK || q.state === 'out' || ROLE_OF[i] !== ROLE.BOX) continue;
    if (q.x * dir >= XU.waitBoxX) return true;
  }
  return false;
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
  const pathLen = hyp2(run, aimZ - z) * f;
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

function shotValue(match, p, x, z, floor = OPEN_FLOOR) {
  const dir = dirOf(p.team);
  const gx = L * dir;
  const d = dist(x, z, gx, 0);
  if (d > UT.shoot.maxDist) return 0;
  const open = openGoal(match, p.team, x, z, OG);
  LAST_OPEN.v = open;
  const S = UT.shoot;
  // 계약과 다름: GDD 11.3 의 슛 값은 거리 · 열린 골문 비율만 본다. 각이 좁은 자리(골라인 가까이 옆)에서는
  // 열린 비율이 1 이어도 골문이 거의 보이지 않으므로 cos(골문 정면과의 각)을 곱하고,
  // 골키퍼가 반응 · 다이빙으로 닿는 범위(keeperMargin)를 넘길 수 있는지도 곱한다 — 닿는 슛은 거의 잡힌다.
  // 열린 비율은 OPEN_FLOOR 를 바닥으로 다시 잰다 (수비 몸에 맞은 슛도 흐른 공 · 리바운드가 된다).
  const cosA = ((gx - x) * dir) / Math.max(d, 1e-6);
  const k = keeperFactor(match, p, bestAim(match, p, x, z, TYPICAL_HOLD).margin, TYPICAL_HOLD);
  // 막힌 슛도 몸에 맞고 흐르는 공 · 리바운드가 생기므로 열린 비율은 OPEN_FLOOR 부터 센다
  const openW = floor + (1 - floor) * open;
  return clamp(1 - (d - S.nearDist) / S.falloff, 0, 1) * openW * (1 + S.perShotStat * (p.stats.shot - 5)) * cosA * k;
}

/** 마무리 솜씨 (perfect · corner · free · range). 사람이 없는 경기는 난이도와 관계없이 AI.finishOnly — 컴퓨터끼리의 골 수는 그대로다 (N4). 색깔을 입은 줄만 제 only 를 가진다 (POLISH_SPEC 3.5). */
const finishOf = (match, D) => (match.cfg.humans.length ? D.finish : D.only || AI.finishOnly);

/** 충전 길이: 주변이 비어 있을수록 길게, 완벽 구간(perfectFrom–perfectTo)은 가장 가까운 상대가 난이도의 finish.free m 보다 멀 때 finish.perfect (사람이 없는 경기는 chargeSkill) 의 확률로. 힘 c 로 정하고 게이지 길이(chargeMaxTicks)를 곱한다. */
function shotHold(match, p, D, free, dGoal) {
  const F = finishOf(match, D);
  if (free >= F.free && roll(match, match.cfg.humans.length ? F.perfect : D.chargeSkill)) return rndInt(match, SH.perfectFrom + 1, SH.perfectTo - 1);
  const C = SH.chargeMaxTicks;
  if (free < 1.3) return rndInt(match, Math.round(C * 0.375), Math.round(C * 0.5));
  const want = C * (0.54 + dGoal * 0.0125 + (free - 1.3) * 0.0625);
  return clamp(Math.round(want + (rnd(match) - 0.5) * C * 0.125), Math.round(C * 0.42), SH.perfectFrom - 2);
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    // 누르고 차기까지(약 5틱) 상대가 움직인 자리로 본다
    const rx = o.x + o.vx * PASS_LOOKAHEAD - p.x; const rz = o.z + o.vz * PASS_LOOKAHEAD - p.z;
    const s = rx * ux + rz * uz;
    if (s < -1 || s > d + 0.5) continue;
    const sc = clamp(s, 0, d - 0.8);
    const hx = rx - ux * sc; const hz = rz - uz * sc;
    const h = Math.sqrt(hx * hx + hz * hz);
    if (h <= reach && s >= -0.3) return 2;         // 이미 길 위에 서 있다 (대개 붙어 있는 압박 수비)
    // 바짝 붙은 수비가 차는 쪽 앞 ±60° 에 있으면 발을 내민다 (재 보니 1.5 m 안에서 누른 패스의 38% 가 막혔다)
    const r = Math.sqrt(rx * rx + rz * rz);
    if (r < NEAR_BLOCK_DIST && s > r * NEAR_BLOCK_COS) return 2;
    if (r < PRESS_BLOCK_DIST && s > r * PRESS_BLOCK_COS) return 2;
    // 누르는 동안 다가오는 압박 수비 (PRESS_LOOKAHEAD 초 뒤 자리)
    const ax = o.x - p.x + (o.vx - p.vx) * PRESS_LOOKAHEAD; const az = o.z - p.z + (o.vz - p.vz) * PRESS_LOOKAHEAD;
    const ar = Math.sqrt(ax * ax + az * az);
    if (ar < NEAR_BLOCK_DIST && ax * ux + az * uz > ar * NEAR_BLOCK_COS) return 2;
    const tBall = PS.startupTicks + sc / vAvg;
    const tOpp = INTERCEPT_REACT + ((h - reach) / topSpeedOf(match, o)) * 60;
    if (tOpp < tBall - INTERCEPT_SURE) return 2;
    // 긴 땅볼은 굴러가며 느려지고 상대가 미리 읽는다 (재 보니 16 m 넘는 땅볼의 64% 가 막혔다): m 당 여유를 더 본다
    if (tOpp < tBall + LONG_PASS_MARGIN * Math.max(0, d - LONG_PASS_FROM)) worst = 1;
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    const along = rx * ux + rz * uz;
    if (along < 0) continue;
    if (Math.abs(rx * uz - rz * ux) <= PS.auto.laneHalfWidth) return true;
  }
  return false;
}

/** teammatePassValue 가 마지막으로 본 길 막힘(0 · 1 · 2)과 앞으로 간 거리 (§5.3 의 차분한 패스 몫). */
const PV = { blocked: 0, progress: 0 };

/** p → q 사이(팀 좌표 x')에 상대 필드 선수가 하나라도 있는가 — 받는 동료가 그 줄을 지나 있다. */
function linesBroken(match, p, q) {
  const dir = dirOf(p.team);
  const x0 = p.x * dir + 0.5; const x1 = q.x * dir - 0.5;
  if (x1 <= x0) return false;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.isGK || o.state === 'out') continue;
    const xr = o.x * dir;
    if (xr > x0 && xr < x1) return true;
  }
  return false;
}

const PASS_NEVER = -8;   // teammatePassValue 의 −9 (주면 안 되는 패스)는 다른 길이 모두 나빠도 고르지 않는다

function teammatePassValue(match, p, q, pressured, close = pressured) {
  const dir = dirOf(p.team);
  const d = dist(p.x, p.z, q.x, q.z);
  PV.blocked = 2; PV.progress = 0;
  if (d < PS.target.minDist + 1 || d > PS.target.maxDist - 2) return -9;
  const P = UT.pass;
  const progress = (q.x - p.x) * dir;
  const open = NOPP[q.id];
  const blocked = passIntercepted(match, p, q, d);
  PV.blocked = blocked; PV.progress = progress;
  // 로빙은 받는 선수가 비어 있을 때만 길을 살린다 (붙어 있는 상대와 떨어지는 공을 다투면 거의 진다)
  const lob = blocked && lobFits(match, p, q, d, open);
  let v = P.base + P.progress * clamp(progress / P.progressRef, -1, 1) + P.open * clamp(open / P.openRef, 0, 1);
  if (pressured) v += P.pressure;
  // 계약과 다름: 상대가 이미 길 위에 있거나 넉넉히 먼저 닿는 길(blocked 2)은 −0.40 대신 −1.0 — 가로채기는 곧 소유 전환이다
  if (blocked) v += lob ? P.lobPenalty : blocked === 2 ? SURE_BLOCK_PENALTY : P.laneBlocked;
  // 계약과 다름: GDD 11.3 의 식에 "바짝 붙은 동료" 감점을 더했다 — 받는 순간 공이 노출(6틱)되어 바로 빼앗긴다
  if (open < MARKED_DIST) v -= MARKED_PENALTY * (MARKED_DIST - open) / MARKED_DIST;
  // 계약과 다름: 슛 자리에 선 동료에게 주는 마지막 패스에 덤을 준다 (받아서 바로 차면 골키퍼가 자리를 다시 잡기 전이다)
  if (!blocked && q.x * dir > ASSIST_ZONE_X) v += ASSIST_BONUS * shotValue(match, q, q.x, q.z);
  // GAMEPLAY_SPEC §5.3: 줄을 넘는 패스 덤 · 압박받을 때 빈 동료에게 돌리는 패스 덤 · 5 m 안 짧은 패스 감점 · 우리 3분의 1 의 붙은 동료에게 뒤로 감점
  if (!blocked && progress > 1 && linesBroken(match, p, q)) v += P.lineBreak;
  if (pressured && progress <= 1 && !blocked && open >= P.recycleFree) v += P.recycle;
  // 압박이 없으면 뒤 · 옆으로 돌리지 않는다: 남는 수비(OUTLET)는 돌려받을 안전판이지 패스 길이 아니다 (DF ↔ MF 끝없는 주고받기 막기)
  // (붙어 있지 않으면: 2.5 m 밖의 상대가 다가오는 정도로는 돌아서거나 앞으로 준다)
  if (progress <= 1) {
    if (ROLE_OF[q.id] === ROLE.OUTLET) v += close ? P.outletClose : P.outletCalm;
    else if (!close) v += P.backCalm;
  }
  if (d < P.shortDist) v += P.short;
  if (progress < 0 && q.x * dir < -THIRD && open < P.backOwnThirdFree) v += P.backOwnThird;
  // §5.9: 우리 3분의 1 에서(또는 우리 3분의 1 의 동료에게) 뒤로 주는 패스의 길이 우리 골문 입(기둥 + 2.5 m — 받는 선수 앞섬까지)을 향하면 주지 않는다 (빗나가거나 끊기면 곧 실점)
  if (progress < 0 && (p.x * dir < -THIRD + 2 || q.x * dir < -THIRD)) {
    const pxr = p.x * dir; const qxr = q.x * dir;
    const zAt = p.z + (q.z - p.z) * ((-L - pxr) / (qxr - pxr));
    if (Math.abs(zAt) < GOAL_HALF + 2.5) return -9;
  }
  // 우리 골문 앞을 가로지르는 패스 (길이 골문 가운데에서 OWN_MOUTH_R m 안을 지난다): 끊기면 곧 실점 — 주지 않는다
  if (progress < 2 && p.x * dir < -THIRD && q.x * dir < -THIRD) {
    const gx = -L * dir;
    const sx = q.x - p.x; const sz = q.z - p.z;
    const l2 = sx * sx + sz * sz;
    const u = l2 > 1e-6 ? clamp(((gx - p.x) * sx + (0 - p.z) * sz) / l2, 0, 1) : 0;
    if (dist(p.x + sx * u, p.z + sz * u, gx, 0) < OWN_MOUTH_R) return -9;
  }
  const PY = diffOf(match, p.team).play;
  if (PY && !blocked) v += stylePass(match, p, PY, d, progress);
  return v;
}
const OWN_MOUTH_R = 7.5;

/** 색깔의 버릇 (POLISH_SPEC 3.5, balance_ai.js 의 style.*.play). 색깔이 없는 줄에는 play 가 없으므로 여기 오지 않는다. short: 가까운 동료부터 · counter: 공을 딴 직후에는 앞으로 */
function stylePass(match, p, PY, d, progress) {
  let v = 0;
  if (PY.passNear) v += PY.passNear * clamp((PY.passRef - d) / 5, -1, 1);
  if (progress > 3 && breaking(match, p)) v += PY.direct * clamp(progress / 12, 0, 1);
  return v;
}

function isCarrierBlockedFromSpecials(match, p) {
  return match.teams[p.team].human >= 0;   // GDD 11.6: 사람 팀의 AI 동료는 필살 슛 · 궁극기 · 돌파를 쓰지 않는다 (기력은 사람이 쓴다)
}

const DASH_ROOM = 3;
/** 사람이 조종하는 상대 필드 선수 가운데 가장 가까운 거리 (없거나 쓰러져 있으면 99). */
function humanNear(match, p) {
  const id = match.teams[1 - p.team].ctrl;
  if (id < 0) return 99;
  const o = match.players[id];
  if (o.isGK || (o.state !== 'idle' && o.state !== 'move')) return 99;
  return dist(p.x, p.z, o.x, o.z);
}

/** 가장 빨리 p 에 닿는 상대(골키퍼 제외, 서 있는 선수)의 시간 (초, 몸 1 m 앞까지). */
function pressEta(match, p) {
  let best = 9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.isGK || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    const t = Math.max(0, dist(p.x, p.z, o.x, o.z) - 1.0) / topSpeedOf(match, o);
    if (t < best) best = t;
  }
  return best;
}

/** 공 가진 p 의 앞 ±45° · 1.5 m 안에 상대가 서 있는가 (크로스가 몸에 맞는다). */
function frontBlocked(match, p) {
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1.5 && d > 1e-3 && (dx * fx + dz * fz) / d > 0.707) return true;
  }
  return false;
}

/** p → (tx, tz) 크로스 쪽 ±XU.blockArc 안 XU.blockDist m 안에 서 있는 상대가 있는가 (뜨기 전에 몸 · 머리에 맞는다). */
function crossLaneBlocked(match, p, tx, tz) {
  const dx0 = tx - p.x; const dz0 = tz - p.z;
  const l = Math.sqrt(dx0 * dx0 + dz0 * dz0) || 1e-6;
  const ux = dx0 / l; const uz = dz0 / l;
  const cosA = Math.cos(XU.blockArc);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    // 크로스는 길게 눌러 찬다: 누르는 동안(XU.blockLook 초) 다가온 자리로도 본다
    for (let k = 0; k < 2; k++) {
      const la = k ? XU.blockLook : PASS_LOOKAHEAD;
      // 서로의 움직임으로 (공 가진 선수도 누르는 동안 골라인 쪽으로 달린다)
      const rx = o.x - p.x + (o.vx - p.vx) * la; const rz = o.z - p.z + (o.vz - p.vz) * la;
      const r = Math.sqrt(rx * rx + rz * rz);
      if (r < XU.blockDist && r > 1e-3 && (rx * ux + rz * uz) / r > cosA) return true;
    }
  }
  return false;
}

/**
 * 크로스 (§5.3): 측면 깊은 곳(x' ≥ 6, |z| ≥ minAbsZ)에서 상자 안(x' ≥ 14, |z| ≤ 8 — sim 이 크로스로 차 주는 받는 자리)의 BOX 달리는
 * 동료 가운데 위협이 가장 큰 선수. XC 에 { q, v } (값은 잡음 전). 없으면 q = null.
 */
const XC = { q: null, v: -9 };
function crossOption(match, p, pressured) {
  XC.q = null; XC.v = -9;
  const dir = dirOf(p.team);
  const xr = p.x * dir;
  if (xr < CR.zone.minX || Math.abs(p.z) < Math.max(CR.zone.minAbsZ, XU.minAbsZ)) return XC;
  const gkO = match.players[(1 - p.team) * 5];
  let best = null; let threat = 0; let runner = false;
  for (let i = p.team * 5; i < p.team * 5 + 5; i++) {
    const q = match.players[i];
    if (q === p || q.isGK || q.state === 'out' || ROLE_OF[i] !== ROLE.BOX) continue;
    if (dist(q.x, q.z, TX[i], TZ[i]) <= XU.runnerNear) runner = true;
    if (q.x * dir < CR.boxReceiver.minX || Math.abs(q.z) > CR.boxReceiver.maxAbsZ) continue;
    if (q.state !== 'idle' && q.state !== 'move') continue;
    const free = nearestOpp(match, p.team, TX[i], TZ[i]);
    const dgk = gkO.state !== 'out' ? dist(TX[i], TZ[i], gkO.x, gkO.z) : 9;
    const th = clamp(free / 3, 0, 1) * clamp((dgk - 1.5) / 3, 0, 1);
    if (!best || th > threat) { threat = th; best = q; }
  }
  if (!best) return XC;
  // 크로스가 차는 순간 앞의 수비 몸에 맞는 자리면 고르지 않는다 (§5.3 · AI-R2): 받는 자리 쪽 ±blockArc 안 blockDist m 안의 상대.
  // 얕은 측면(x′ < minX)에서는 둘레 freeShallow m 안에 상대가 없을 때만 (아니면 더 몰고 들어가 깊은 곳에서)
  const bi = best.id;
  if (crossLaneBlocked(match, p, TX[bi], TZ[bi])) return XC;
  if (xr < XU.minX && nearestOpp(match, p.team, p.x, p.z) < XU.freeShallow) return XC;
  let v = XU.base + XU.threat * threat + (xr >= XU.deepX ? XU.deep : 0) + (pressured ? XU.pressure : 0) + (runner ? 0 : XU.noRunner);
  if (frontBlocked(match, p)) v += XU.blocked;
  XC.q = best; XC.v = v;
  return XC;
}

/** 앞 필살기를 다 볼 때까지 쉬는 중인데(special.calm) 곧 풀리고 필살 슛을 찰 자리인가: 그때는 보통 슛을 서두르지 않고 제 차례를 기다린다. */
function waitsForSpecial(match, p, dGoal, xr, near) {
  const sp = p.d.sp;
  if (!sp || (!sp.shot && !sp.ultimate) || near < SPU.waitRoom || isCarrierBlockedFromSpecials(match, p)) return false;
  const ult = !!sp.ultimate;
  if (goalCos(p.team, p.x, p.z) < (ult ? SPU.ultCos : SPU.shotCos) || dGoal > (ult ? SPU.ultDist : SPU.shotMaxDist) || xr <= BALANCE.special.shotZoneMinX) return false;
  if (!specialSoon(match, p, ult ? 'ultimate' : 'shot', SPU.waitTicks)) return false;
  return specialGoalOdds(match, p, getSpecial(ult ? sp.ultimate : sp.shot), dGoal, 0) >= (ult ? SPU.ultOdds : giantShot(p) ? SPU.giantOdds : SPU.shotOdds);
}

function decideCarrier(match, p, C, D, dummy) {
  const ai = p.ai;
  const dir = C.dir;
  const T = match.teams[p.team];
  const xr = p.x * dir;
  const gx = L * dir;
  const dGoal = dist(p.x, p.z, gx, 0);
  const near = NOPP[p.id];
  const close = near <= DRU.pressureRadius;
  // §5.3: 2.5 m 안이거나 가장 가까운 상대가 0.8초 안에 닿으면 압박받는 것 (패스 판단) — 드리블 감점 · 걷어내기는 붙었을 때만
  // 사람이 조종하는 상대가 D.wary m 안에 오면 압박받는 것으로 본다: 태클과 필살 수비가 확실히 통하므로 끌지 않고 일찍 내준다 (PLAY3 2.10 · G-M6)
  const human = humanNear(match, p);
  const wary = human <= D.wary;
  const pressured = close || wary || pressEta(match, p) < UT.pressEta;
  const noise = D.noise;
  const attackAllowed = dummy !== 'defend';
  // 드리블
  dribbleDir(match, p, DRB);
  const ahead = spaceAhead(match, p, DRB.x, DRB.z);
  let bestPlan = PLAN.DRIBBLE;
  let dv = DRU.base + DRU.space * clamp(ahead / DRU.spaceRef, 0, 1) + (close ? DRU.pressure : wary ? DRU.wary : 0);
  // §5.3 · 5.9: DF 는 x' 2 를 넘어 몰고 가지 않는다 · 구석으로 몰지 않는다 · 오래 붙잡혀 있거나 구석에 갇히면 내준다 · 혼자 오래 몰지 않는다
  if (p.slot === 'DF' && xr > DRU.dfMaxX) dv += DRU.dfBeyond;
  if (xr > DRU.cornerX && Math.abs(p.z) > DRU.cornerAbsZ) dv += DRU.corner;
  if (D.play && D.play.dribble && !wary) dv += D.play.dribble;      // 재주꾼은 더 몬다 (POLISH_SPEC 3.5)
  if ((ai.holdT > DRU.stuckTicks && near < DRU.stuckRadius) || ai.cornT > DRU.cornerStuckTicks) dv += DRU.stuck;
  else if (ai.holdT > DRU.hogTicks) dv += DRU.hog;
  let bestV = dv + (rnd(match) * 2 - 1) * noise;
  let tgt = -1;
  let holdA = 0;
  // 슛 (§5.9: 우리 진영 · 24 m 넘게서는 일반 슛을 하지 않는다)
  if (attackAllowed && xr >= UT.shoot.minX && dGoal <= UT.shoot.maxDist) {
    const S = UT.shoot;
    const F = finishOf(match, D);
    // 퍼펙트를 모을 틈이 있으면 앞을 막은 몸을 덜 두려워한다: 그 슛은 몸을 뚫는다 (shot.through · N2)
    let v = shotValue(match, p, p.x, p.z, near >= F.free ? Math.max(OPEN_FLOOR, F.perfect * S.pierce) : OPEN_FLOOR);
    let thr = S.threshold;
    // 중거리 (§5.3): 12–22 m · 골문이 넉넉히 열려 있고 슛 스탯이 좋으면 문턱을 낮추고 덤
    if (dGoal >= S.longMin && dGoal <= S.longMax && p.stats.shot >= S.longStat && LAST_OPEN.v >= S.longOpen) { thr = S.longThreshold; v += S.longBonus; }
    // 먼 슛을 몸에 붙은 수비 앞에서 차지 않는다 (막히거나 크게 빗나간다 — AI-R7): 더 몰거나 내준다
    const far = D.play && D.play.far && dGoal >= S.longMin ? D.play.far : 0;         // 먼 슛: 앞이 막혀도 찬다 (POLISH_SPEC 3.5)
    if (far) { thr -= far; v += far; }
    if (dGoal >= S.longPressedFrom && near < S.longPressed && !far) v = -1;
    // 솜씨에 맞는 거리: finish.range m 밖에서는 퍼펙트를 모을 틈(finish.free)이 있을 때만 rangeFree m 더 멀리서 찬다. 멀리서 찬 풀 슛은 거의 다 잡힌다 (N4)
    if (dGoal > F.range + (near >= F.free ? S.rangeFree : 0)) v = -1;
    // 계약과 다름: 골문 9 m 안에서는 더 몰고 들어갈 자리가 거의 없다 — 조금이라도 기회가 있으면 슛 값에 덤
    if (dGoal <= CLOSE_SHOT_DIST && v >= CLOSE_SHOT_MIN) v += CLOSE_SHOT_BONUS;
    if (facingGoal(p) > FACING_LIMIT - 0.2) v *= 0.5;
    // 사람이 다가오면 더 몰지 않고 일찍 찬다 (PLAY3 2.10 · G-M6): 문턱을 낮추고 덤
    if (wary && v > 0) { thr -= S.wary; v += S.wary; }
    if (dGoal > CLOSE_SHOT_DIST && waitsForSpecial(match, p, dGoal, xr, near)) v -= SPU.waitShot;
    if (v >= thr) {
      v += (rnd(match) * 2 - 1) * noise;
      if (v > bestV) { bestV = v; bestPlan = PLAN.SHOOT; }
    }
    // 중거리 슛 (POLISH_SPEC 3.3): 틈이 있으면 한 번의 소유에 한 번 굴려 찬다. 골문 앞까지 못 가는 공격도 슛으로 끝난다
    const LG = dramaOf(match, 'long');
    if (LG && dGoal >= LG.from && dGoal <= LG.to && near >= LG.room && LAST_OPEN.v >= LG.open && T.ai.lgP !== T.ai.poss && facingGoal(p) < FACING_LIMIT - 0.4) {
      T.ai.lgP = T.ai.poss;
      const ch = !match.cfg.humans.length ? LG.aiOnly : LG.chance[match.teams[p.team].human >= 0 ? 'normal' : match.cfg.difficulty[p.team]];
      if (roll(match, ch) && LG.value > bestV) { bestV = LG.value; bestPlan = PLAN.SHOOT; }
    }
  }
  // 필살 슛 · 궁극기 (기력과 필살기가 있을 때만 — 대역 specials 면 canUseSpecial 이 거절해 고르지 않는다).
  // 계약과 다름: GDD 11.3 은 d ≤ 26 m 면 굴린다. 26 m 의 필살 슛은 위력 감쇠(f = 0.92)에 골키퍼 기력까지 겹쳐 대개 막히므로
  // 좋은 자리(spuse.SPU 의 거리 · 각 · 골 확률 어림)에서만 굴리고, 값은 GDD 의 식 그대로다. 주장은 궁극기의 3칸을 모은다.
  let spFull = 0;
  const spOk = match.phaseTick >= BALANCE.special.ai.kickoffTicks;      // 킥오프 직후에는 필살기를 쓰지 않는다 (PLAY3 2.10)
  if (attackAllowed && spOk && !isCarrierBlockedFromSpecials(match, p)) {
    const S = UT.specialShot;
    const cosA = goalCos(p.team, p.x, p.z);
    const charge = near > S.chargeFreeRadius ? 1 : 0;
    const ultId = p.d.sp && p.d.sp.ultimate;
    if (ultId && dGoal <= SPU.ultDist && cosA >= SPU.ultCos && specialReady(match, p, true) === 'ultimate') {
      if (specialGoalOdds(match, p, getSpecial(ultId), dGoal, 0) >= SPU.ultOdds) {
        const v = S.ultimate + (rnd(match) * 2 - 1) * noise;
        if (v > bestV) { bestV = v; bestPlan = PLAN.ULT; }
      }
    } else if (!ultId && xr > BALANCE.special.shotZoneMinX && dGoal <= SPU.shotMaxDist && cosA >= SPU.shotCos
      && ai.spPoss !== T.ai.poss && specialReady(match, p, false) === 'shot'
      && specialGoalOdds(match, p, getSpecial(p.d.sp.shot), dGoal, charge) >= (giantShot(p) ? SPU.giantOdds : SPU.shotOdds)) {
      ai.spPoss = T.ai.poss;
      if (roll(match, D.specialUse)) {
        const oppGk = match.players[(1 - p.team) * 5];
        const trailing = match.score[p.team] < match.score[1 - p.team] ? 1 : 0;
        const v = S.base + S.perExtraKi * (p.ki - 1) + S.trailing * trailing + (oppGk.state !== 'out' && canAfford(oppGk, 'save') ? S.gkHasKi : 0) + (giantShot(p) ? SPU.giantBonus : 0) + (rnd(match) * 2 - 1) * noise;
        if (v > bestV) { bestV = v; bestPlan = PLAN.SP_SHOT; spFull = charge; }
      }
    }
  }
  // 패스 (동료마다)
  let bestPass = -9; let passQ = null; let passBlk = 2; let passProg = 0;
  if (attackAllowed) {
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
      if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out') continue;
      if (q.state !== 'idle' && q.state !== 'move') continue;
      const v = teammatePassValue(match, p, q, pressured, close) + (rnd(match) * 2 - 1) * noise;
      if (v > bestPass) { bestPass = v; passQ = q; passBlk = PV.blocked; passProg = PV.progress; }
    }
    // 계약과 다름: GDD 11.3 은 가장 큰 값을 고른다. 압박이 없으면 패스는 드리블 · 슛보다 몫만큼 나아야 고른다 (§5.3: 길이 빈 앞으로의
    // 패스는 0, 나머지는 0.10 — 비슷한 값의 짧은 옆 · 뒤 패스가 끝없이 오가지 않게)
    const CM = UT.calmMargin;
    const margin = pressured || (D.play && D.play.passNear) ? 0 : (passProg >= CM.forwardMin && passBlk === 0 ? CM.forward : CM.other);
    if (passQ && bestPass > PASS_NEVER && bestPass > bestV + margin) {
      const d = dist(p.x, p.z, passQ.x, passQ.z);
      const lane = passBlk;
      const wantLob = lane && lobFits(match, p, passQ, d, NOPP[passQ.id]);
      const wantThrough = !lane && ROLE_OF[passQ.id] === ROLE.RUN && d >= 10 && !becomesLob(match, p, passQ, d);
      bestV = bestPass; bestPlan = PLAN.PASS; tgt = passQ.id;
      const long = wantLob || wantThrough;
      holdA = long ? IN_PASS_HOLD + rndInt(match, 1, 3) : rndInt(match, 1, 3);
    }
  }
  // 크로스 (§5.3)
  if (attackAllowed) {
    const xo = crossOption(match, p, pressured);
    // 같은 공격에서 동료가 이미 올렸으면 반대쪽에서 되받아 올리지 않는다: 몰고 들어가거나 내주거나 찬다 (POLISH_SPEC 3.3)
    if (xo.q && T.ai.xcP === T.ai.poss && T.ai.xcBy !== p.id && dramaOf(match, 'recross')) xo.q = null;
    if (xo.q) {
      const v = xo.v + (rnd(match) * 2 - 1) * noise;
      if (v > bestV) { bestV = v; bestPlan = PLAN.CROSS; tgt = xo.q.id; holdA = IN_PASS_HOLD + rndInt(match, 1, 3); }
    }
  }
  // 필살 돌파: 자기 진영에서 앞 6 m 에 상대 둘 이상(GDD 11.3), 또는 앞을 막은 수비를 넘을 좋은 패스가 없을 때 (계약과 다름: 둘째 조건을 더했다)
  if (attackAllowed && spOk && !isCarrierBlockedFromSpecials(match, p) && !(p.d.sp && p.d.sp.ultimate) && xr <= 0 && ai.dsPoss !== T.ai.poss) {
    const S = UT.dribbleSpecial;
    const crowd = opponentsWithin(match, p, S.radius, dir, 0) >= S.minOpponentsAhead;
    // 사람이 조종하는 상대가 다가오면 돌파로 벗어난다 (PLAY3 2.10 · G-M6: 기력을 쌓아 두고 뺏기기만 하지 않게).
    // DASH_ROOM m 안에 이미 붙었으면 쓰지 않는다 — 준비하는 동안 공을 빼앗기고, 빼앗은 사람이 돌진에 치여 넘어지는 일이 잦았다 (G-M8)
    const X = match.cfg.humans.length ? SPU : SPU.aiOnly;
    if ((crowd || (wary && human > DASH_ROOM) || (ahead < X.markDist && bestPass < X.passBelow)) && specialReady(match, p, false) === 'dribble') {
      ai.dsPoss = T.ai.poss;
      if (roll(match, D.specialUse)) {
        const v = S.base + (rnd(match) * 2 - 1) * noise;
        if (v > bestV) { bestV = v; bestPlan = PLAN.SP_DRIBBLE; }
      }
    }
  }
  // 걷어내기
  if (attackAllowed && xr < UT.clear.ownZoneX && close && bestPass < UT.clear.passBelow && UT.clear.value > bestV) {
    bestV = UT.clear.value; bestPlan = PLAN.CLEAR;
  }
  ai.plan = bestPlan;
  ai.tgt = tgt;
  if (bestPlan === PLAN.CROSS) { T.ai.xcP = T.ai.poss; T.ai.xcBy = p.id; }
  if (bestPlan === PLAN.PASS || bestPlan === PLAN.CROSS) press(p, 'a', holdA);
  else if (bestPlan === PLAN.SHOOT) {
    const hold = shotHold(match, p, D, near, dGoal);
    ai.aimZ = pickAim(match, p, hold);
    // 솜씨가 모자라면 구석을 노린 슛이 안쪽으로 몰린다 (난이도의 finish.corner). 예전에는 여기서 안쪽을 겨누고 애프터터치로 바깥으로 감았는데,
    // 보통 슛의 옆 애프터터치가 없어진 뒤로 (shot.aftertouch.sideMax) 그 절반이 휘지 않고 골키퍼 앞으로 갔다 (N4)
    ai.inner = 0;
    if (dGoal >= INNER_MIN_DIST && Math.abs(ai.aimZ) > AIM_SAFE && roll(match, 1 - finishOf(match, D).corner)) { ai.inner = 1; ai.aimZ = Math.sign(ai.aimZ) * AIM_INNER; }
    press(p, 'b', hold);
  }
  // GDD 9.2: AI 는 3 m 안에 상대가 없을 때만 끝까지 모은다 (모으는 동안은 무적이 아니다). 붙어 있으면 바로 뗀다
  else if (bestPlan === PLAN.SP_SHOT) press(p, 's', spFull ? rndInt(match, BALANCE.special.power.chargeMaxTicks - 10, BALANCE.special.power.chargeMaxTicks) : 1);
  else if (bestPlan === PLAN.SP_DRIBBLE) press(p, 's', 1);
  else if (bestPlan === PLAN.ULT) press(p, 'ult', 1);
  else if (bestPlan === PLAN.CLEAR) ai.clearT = 0;
}

const IN_PASS_HOLD = BALANCE.input.passHoldTicks;

/** 거인 슛(위력 덤)인가: 골 확률 어림의 문턱이 낮고 값에 덤이 있다. */
function giantShot(p) {
  const id = p.d.sp && p.d.sp.shot;
  const sp = id ? getSpecial(id) : null;
  return !!sp && sp.archetype === 'giant';
}

const USE = AB_AI.use;                 // SHOP_SPEC 4.9
const READ_ZONE = 4.2;                 // 이 안에서 마주하면 읽었는지를 정한다
const BACK_OFF = 3.6;                  // 읽은 수비가 기술 동안 지키는 거리 (m)
const BITE = { chance: 0.6, range: 2.7, again: 0.35 };   // 속은 수비가 막 시작한 기술에 발을 뻗을 확률 · 거리(m). 같은 기술을 방금(1200틱) 본 상대는 again 배

/** 상대 에이스가 드리블 기술을 쓴다 (사람 팀의 AI 동료는 쓰지 않는다): tell 틱 동안 반대쪽으로 몸을 기울여 보여 준 뒤 누른다. 하는 중이면 true */
function aceTrick(match, p, D, n) {
  const ai = p.ai;
  const id = trickOf(p);
  if (!id || match.teams[p.team].human >= 0) return false;
  if (match.core.pl[p.id].abCd > 0 || p.stamina < SPIN_STAMINA || pressing(p)) { ai.abAt = 0; return false; }
  const dir = dirOf(p.team);
  if (n - ai.abAt > USE.tell + 1) ai.abAt = 0;                    // 기울이다가 공을 잃거나 맞았다
  if (ai.abAt > 0) {
    const o = ai.abT >= 0 ? match.players[ai.abT] : null;
    let ux = L * dir - p.x; let uz = -p.z * 0.6;
    if (o && o.id !== p.id) { ux = o.x - p.x; uz = o.z - p.z; }
    const s = ai.abS;
    if (n - ai.abAt < USE.tell) { stickDir(p, ux + uz * s * 0.8, uz - ux * s * 0.8); return true; }          // 빠질 쪽의 반대로 기운다
    stickDir(p, ux - uz * s * 0.6, uz + ux * s * 0.6);
    ai.abAt = 0;
    if (!press(p, 'c', 1)) return false;
    ai.abGo = match.simTick + BALANCE.input.bufferTicks + 2;
    return true;
  }
  if (n < ai.spT) return false;
  if (id === 'ab_burst') stickDir(p, L * dir - p.x, -p.z * 0.6);
  const o = trickTarget(match, p, id, USE.range, SPIN_COMMIT_SPEED);
  if (!o) return false;
  ai.spT = n + D.decisionTicks;
  if (!roll(match, Math.min(USE.max, D.dodgeChance * USE.mul))) return false;
  ai.abAt = n; ai.abT = o.id; ai.abS = o === p ? 0 : trickSide(match, p, id, o);
  return true;
}

/** c 가 지금 드리블 기술을 하고 있는가 */
const tricking = (c) => c.state === 'spin' && !!c.act && !!c.act.ab && c.act.ab !== 'ab_burst';

/**
 * 속은 수비는 눈앞에서 시작된 기술에 발을 뻗는다: 가까우면 치고, 달려오던 중이면 미끄러진다. 기술 한 번에 한 번만 굴린다.
 * 이것이 있어야 기술이 통한 것이 눈에 보인다(상대가 헛발을 딛고 비틀거린다). 읽은 수비(abAns 2)는 덤비지 않고 물러선다.
 */
function bites(match, p, c, dc) {
  const ai = p.ai; const core = match.core.pl;
  const at = core[c.id].abAt;
  if (ai.abBite === at || ai.abAns !== 1 || dc > BITE.range || c.stateTick > c.act.win - 3 || (p.state !== 'idle' && p.state !== 'move')) return false;
  ai.abBite = at;
  const seen = core[p.id].abSeen === c.act.ab && match.simTick - core[p.id].abSeenT < 1200;
  if (!roll(match, BITE.chance * (seen ? BITE.again : 1))) return false;
  stickDir(p, c.x - p.x, c.z - p.z);
  if (dc >= DEF.slideMin && p.speed >= DEF.slideMinSpeed) return press(p, 'b', 1);
  return strikeOk(p) && press(p, 'a', 1);
}

/** 드리블 기술을 가진 c 를 마주한 수비가 읽었는가 (4.9): 한 번의 소유에 한 번, 난이도의 '속음' 을 굴린다. 읽었으면 달려들지 않고 거리를 지킨다 */
function readsTrick(match, p, c, D, dc) {
  const ai = p.ai;
  const id = trickOf(c);
  if (!id || id === 'ab_burst' || c.state === 'charge' || (match.core.pl[c.id].abCd > 0 && !tricking(c)) || dc > READ_ZONE || idleTicks(match, c) >= IDLE.take) return false;
  const key = c.id * 1e7 + ai.cAt;
  if (ai.abWho !== key) { ai.abWho = key; ai.abAns = roll(match, D.fooled) ? 1 : 2; }
  return ai.abAns === 2;
}

/**
 * 발이 닿는 앞쪽(등 뒤 120° 밖)에 선 수비를 스핀 무브로 제친다 — 결정 주기마다 (회피 확률 × BEAT_SCALE).
 * 스핀 동안은 발 뻗기가 닿지 않고(combat.pokes) 공을 2.4 m 몰고 나간다.
 */
function beatDefender(match, p, D, n) {
  const ai = p.ai;
  if (p.d.ab) { const did = aceTrick(match, p, D, n); if (did) return true; }
  if (p.cdSpin > 0 || p.stamina < SPIN_STAMINA || pressing(p) || n < ai.spT) return false;
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  let o = null; let bd = BEAT_RANGE;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team === p.team || q.isGK || (q.state !== 'idle' && q.state !== 'move')) continue;
    const dx = q.x - p.x; const dz = q.z - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > bd || d < 1e-3 || (dx * fx + dz * fz) / d < SHIELD_COS) continue;
    // 서서 지키는 수비는 스핀이 끝난 뒤 노출된 공(8틱)을 곧바로 빼앗는다 — 공으로 달려드는(발을 뻗으러 오는) 수비만 제친다
    if (-(q.vx * dx + q.vz * dz) / d < SPIN_COMMIT_SPEED) continue;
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
  // 스핀이 끝나는 자리(2.4 m) 곁에 다른 수비가 있으면 노출된 공을 바로 빼앗긴다 — 그때는 돌지 않는다
  const sx = px + ux * 0.5; const sz = pz + uz * 0.5;
  const sl = Math.sqrt(sx * sx + sz * sz) || 1e-6;
  const lx = p.x + (sx / sl) * CB.spin.distance; const lz = p.z + (sz / sl) * CB.spin.distance;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team === p.team || q === o || q.state === 'out') continue;
    if (dist(q.x, q.z, lx, lz) < SPIN_LAND_CLEAR) return false;
  }
  stickDir(p, sx, sz);
  return press(p, 'c', 1);
}
const SPIN_LAND_CLEAR = 1.8;
const SPIN_COMMIT_SPEED = 2.5;   // 이만큼(m/s) 넘게 다가오는 수비만 스핀으로 제친다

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
    case PLAN.CROSS: {
      // 크로스 (§5.3): 받는 동료를 passTo 로 두고, 누르는 동안 골라인 쪽 · 조금 안으로 (크로스 구역을 벗어나지 않게)
      const q = ai.tgt >= 0 ? match.players[ai.tgt] : null;
      if (q && q.state !== 'out') { stickDir(p, C.dir, p.z >= 0 ? -0.35 : 0.35); p.cmd.passTo = q.id; }
      if (!pressing(p)) ai.plan = PLAN.DRIBBLE;
      break;
    }
    case PLAN.CLEAR: {
      const dir = C.dir;
      // §5.9: 걷어내기는 늘 위로 — 우리 상자 가운데(|z| < 6)에서는 가까운 터치라인 쪽 35°
      stickDir(p, dir, p.z > 0 ? 0.7 : -0.7);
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
    if (!ai.inner) ai.aimZ = pickAim(match, p, p.stateTick + 1);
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

const AERIAL_SEC = AE.windowTicks / 60;
/** actions 의 aerialMeet 과 같은 계산 (같은 틱의 같은 상태에서 같은 답이 나오게). */
function aerialMeetAI(match, p) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded || b.y < AE.minBallY) return null;
  // 정확한 예측은 비싸다: 창 안에 이 선수에게 올 수 없거나 줄곧 머리 위로 지나는 공은 셈하지 않는다
  if (dist(p.x, p.z, b.x, b.z) > AE.reach + Math.sqrt(b.vx * b.vx + b.vz * b.vz) * AERIAL_SEC + 0.5) return null;
  if (b.y > AE.header.yMax + 0.4 && b.y + b.vy * AERIAL_SEC - 0.5 * pitchOf(match).gravity * AERIAL_SEC * AERIAL_SEC > AE.header.yMax + 0.4) return null;
  const n = Math.min(flightPath(match, AE.windowTicks), AE.windowTicks);
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = FLIGHT[k];
    if (q.t < 2 || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z));
    if (d <= AE.reach && d < bestD - 1e-6) { best = q; bestD = d; }
  }
  if (!best) return null;
  MEET.t = best.t; MEET.x = best.x; MEET.y = best.y; MEET.z = best.z;
  return MEET;
}

/**
 * 사람 팀의 크로스에 머리를 대지 않는가 (PLAY3 2.5): 찬 뒤 react 틱은 아무도, 그 뒤에도 크로스 하나마다 팀이 한 번 굴려 clear[난이도] 확률로만
 * 걷어 내기를 시도한다 (선수마다 굴리면 상자 안의 둘 가운데 하나는 거의 언제나 뛴다). 결과는 그 크로스 동안 그대로다. 골키퍼의 크로스 잡기(gk.claimCross)와 상대 팀에 사람이 없는 경기는 그대로다.
 */
function crossHeld(match, p) {
  const H = CR.human;
  const pass = match.ball.pass;
  if (!pass || pass.from < 0 || (pass.kind !== 'cross' && !(H.lob && pass.kind === 'lob'))) return false;
  const team = match.players[pass.from].team;
  if (team === p.team || match.teams[team].human < 0) return false;
  if (match.simTick - pass.tick < H.react) return true;
  const ai = match.teams[p.team].ai;
  if (ai.crT !== pass.tick) {
    ai.crT = pass.tick;
    ai.crNo = !roll(match, H.clear[match.teams[p.team].human >= 0 ? 'normal' : match.cfg.difficulty[p.team]] ?? H.clear.normal);
  }
  return ai.crNo;
}

/**
 * 공중 공을 발리 · 헤딩 · 헤딩 패스로. 눌렀으면 true.
 * 슛 자리가 아니면 받을 수 있는 높이(가슴 1.5 m 까지)의 공은 그냥 받고, 그보다 높은 공도 상대가 붙어 있거나
 * 우리 진영 깊은 곳일 때만 머리로 걷어낸다 (헤딩 패스끼리 핑퐁이 되지 않게).
 */
function tryAerial(match, p, C, D) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded || b.y < AE.minBallY) return false;
  // 상대가 땅에서 찬 게이지 슛은 머리로 받아 내주지 않는다 (N2) — 막는 것은 몸과 골키퍼다. 뜬 공의 헤딩 걷어내기(크로스 · 로빙 · 칩슛 · 헤딩과 발리로 온 공)는 그대로
  if (b.shot && b.shot.team !== p.team && b.shot.band && b.shot.style !== 'chip') return false;
  // 골문으로 가고 있는 우리 편의 슛은 건드리지 않는다: 동료가 다시 차면 잘 찬 슛이 딴 데로 간다 (골대에 맞고 나온 공은 된다. 도전 모드는 예전 그대로)
  if (AI.ownShotLeave > 0 && b.shot && b.shot.team === p.team && b.shot.onTarget && !b.shot.posted && match.cfg.options.mySlot === undefined) return false;
  if (crossHeld(match, p)) return false;
  const dxy = dist(p.x, p.z, b.x, b.z);
  const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (dxy > AE.reach + (sp * AE.windowTicks) / 60) return false;
  const xr = C.dir * p.x;
  const gx = L * C.dir;
  const canShoot = xr > midX(4) && dist(p.x, p.z, gx, 0) <= AERIAL_SHOT_DIST && facingGoal(p) < FACING_LIMIT - 0.3;
  // 골문을 등진 채 상자 안의 뜬 공을 만나면 오버헤드킥 (POLISH_SPEC 3.3). 예전에는 등지면 차지 않아 공이 그냥 지나갔다
  const OV = !canShoot && xr > midX(4) ? dramaOf(match, 'overhead') : null;
  const back = !!OV && dist(p.x, p.z, gx, 0) <= OV.dist && facingGoal(p) > AE.overhead.facingAway;
  const contested = nearestOpp(match, p.team, p.x, p.z) < 2.2;
  if (!canShoot && !back && !contested && xr > midX(-12)) return false;
  const meet = aerialMeetAI(match, p);
  if (!meet) return false;
  if (back && meet.y >= AE.overhead.yMin && meet.y <= AE.overhead.yMax) {
    // 같은 공에 한 번만 굴린다 (마지막으로 닿은 틱으로 안다)
    if (p.ai.ovK !== b.lastTouchTick) { p.ai.ovK = b.lastTouchTick; p.ai.ovDo = roll(match, match.cfg.humans.length ? OV.chance : OV.aiOnly) ? 1 : 0; }
    if (p.ai.ovDo) return press(p, 'b', 1);
  }
  // 머리 높이의 슛(헤딩 ×0.72)은 가까울 때만, 발리 높이는 18 m 까지
  const shootZone = canShoot && dist(meet.x, meet.z, gx, 0) <= (meet.y <= AE.volley.yMax ? AERIAL_SHOT_DIST : HEADER_SHOT_DIST);
  if (!shootZone && meet.y <= TR.chestMaxY) return false;
  if (!shootZone && !contested && xr > midX(-12)) return false;
  const ai = p.ai;
  if (ai.aerDo === 0) ai.aerDo = roll(match, D.chargeSkill) ? 2 : 1;
  const lead = Math.round(AE.windowTicks / 2);
  if (ai.aerDo === 2 && meet.t > lead + 3) return false;
  if (shootZone) aimStick(p, pickAim(match, p));
  else stickDir(p, C.dir, 0);
  if (press(p, shootZone ? 'b' : 'a', 1)) { ai.aerDo = 0; return true; }
  return false;
}

/**
 * 공중 동작 중 (cmd 는 매 틱 비워진다): sim 은 맞는 틱의 스틱(없으면 몸 방향)으로 헤딩 패스 · 헤딩 슛을 보낸다.
 * 몸은 공 쪽을 보므로 물러나며 뜨면 우리 골문 쪽으로 간다 — 우리 진영 헤딩 패스는 위쪽 · 바깥으로, 상대 진영은 골문 쪽, 슛은 겨눈 곳.
 */
function aerialHold(match, p, C) {
  if (!p.act || p.act.done) return;
  if (p.sub === 'headerPass') {
    if (p.x * C.dir < 0) stickDir(p, C.dir, p.z >= 0 ? 0.45 : -0.45);
    else stickDir(p, C.dir, -p.z * 0.04);
  } else aimStick(p, pickAim(match, p));
}

const AERIAL_LEAD = Math.round(AE.windowTicks / 2);

/**
 * 우리 크로스가 날아오는 중 (GAMEPLAY_SPEC §3.6 · 5.2): 공의 길이 arm.radius 안 · arm.windowTicks 안에 머리 높이로 지나면 미리 B(헤딩 · 발리 슛)
 * — 골문 11 m(발리 높이면 18 m) 밖이면 A(헤딩 패스) — 를 눌러 "준비" 한다. sim 이 만나는 자리로 3 m 까지 데려가 맞힌다.
 * 솜씨(chargeSkill)가 좋으면 이상적인 앞섬(AERIAL_LEAD) 가까이에서 누른다 ('perfect'). 누른 뒤에는 스틱을 놓는다 (반대로 밀면 풀린다).
 * 이번 틱 명령을 정했으면 true.
 */
function tryArmCross(match, p, C, D) {
  const b = match.ball;
  const pass = b.pass;
  const ai = p.ai;
  if (b.mode !== 'free' || b.grounded || !pass || pass.kind !== 'cross' || pass.from < 0 || pass.from === p.id) return false;
  if (match.players[pass.from].team !== p.team) return false;
  if (ai.armK === pass.tick) { p.cmd.mx = 0; p.cmd.mz = 0; return true; }
  if (dist(p.x, p.z, b.x, b.z) > 30) return false;
  const n = Math.min(flightPath(match, CR.arm.windowTicks), CR.arm.windowTicks);
  let best = null; let bd = 1e9;
  for (let k = 1; k < n; k += 2) {
    const q = FLIGHT[k];
    if (q.t < 2 || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = dist(q.x, q.z, p.x, p.z);
    if (d < bd) { bd = d; best = q; }
  }
  if (!best || bd > CR.arm.radius - 0.4) return false;
  if (ai.aerDo === 0) ai.aerDo = roll(match, D.chargeSkill) ? 2 : 1;
  if (ai.aerDo === 2 && best.t > AERIAL_LEAD + 3) { steer(p, best.x, best.z, 0.2, 2.5, 0.8); return true; }
  const gx = L * C.dir;
  const dg = dist(best.x, best.z, gx, 0);
  const shoot = best.x * C.dir > 4 && dg <= (best.y <= AE.volley.yMax ? AERIAL_SHOT_DIST : HEADER_SHOT_DIST);
  if (!shoot) stickDir(p, C.dir, 0);
  if (press(p, shoot ? 'b' : 'a', 1)) { ai.armK = pass.tick; ai.aerDo = 0; return true; }
  return false;
}

/** 오는 패스를 원터치로 (GDD 6.3): 좋은 슛 자리면 B, 압박받으면 A(가장 좋은 동료에게). 눌렀으면 true. */
function tryOneTouch(match, p, C, D, loose) {
  const b = match.ball;
  const ai = p.ai;
  if (b.mode !== 'free' || b.y > TR.footMaxY) return false;
  let tArrive;
  if (loose) {
    // 흐른 공 · 상대 패스: sim 은 공이 굴러 와 받는 반경을 지날 때만 A 를 원터치로 읽는다 (actions.expectingBall) — 아니면 A 는 타격이 된다.
    // 가장 가까워지는 때와 거리를 공의 속도로만 재고, 반경의 안쪽만 쓴다
    const rx = b.x - p.x; const rz = b.z - p.z;
    const v2 = b.vx * b.vx + b.vz * b.vz;
    const t = v2 >= LOOSE_OT_MIN_SPEED2 ? -(rx * b.vx + rz * b.vz) / v2 : -1;
    if (t <= 0 || hyp2(rx + b.vx * t, rz + b.vz * t) > TR.radius * LOOSE_OT_RADIUS) { if (ai.otDo === 3) ai.otDo = 0; return false; }
    tArrive = t * 60;
    if (tArrive > 9) { if (ai.otDo === 3) ai.otDo = 0; return false; }
  } else {
    const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
    if (sp < 2) return false;
    tArrive = ((dist(p.x, p.z, b.x, b.z) - TR.radius) / sp) * 60;
    if (tArrive > 9) return false;
  }
  if (tArrive < 1) return false;
  if (ai.otDo === 0) {
    const dGoal = dist(p.x, p.z, L * C.dir, 0);
    const near = nearestOpp(match, p.team, p.x, p.z);
    ai.otDo = 3;
    if (!loose && dGoal <= 17 && C.dir * p.x > midX(6) && facingGoal(p) < 1.2 && shotValue(match, p, p.x, p.z) >= UT.shoot.threshold && roll(match, ONE_TOUCH_SHOT_CHANCE)) ai.otDo = 2;
    else if (near < ONE_TOUCH_NEAR && roll(match, ONE_TOUCH_PASS_CHANCE)) {
      let best = -9; let bq = -1;
      for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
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
    if (press(p, 'a', 1)) { ai.otDo = 5; ai.otWait = PS.oneTouch.bufferTicks + 2; return true; }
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
  if (role === ROLE.CHASE && ai.otDo === 5) {
    // 흐른 공을 원터치로 눌렀다: 원터치 창(12틱) 동안 그 자리에서 passTo 를 유지한다
    ai.otWait -= 1;
    if (b.mode === 'free' && ai.otWait > 0 && ai.tgt >= 0) { p.cmd.passTo = ai.tgt; return; }
    ai.otDo = 0;
  }
  if (tryArmCross(match, p, C, D)) return;
  if (tryAerial(match, p, C, D)) return;
  if (role === ROLE.RECEIVE && tryOneTouch(match, p, C, D, false)) return;
  // 흐른 공 · 상대 패스를 곁에 상대가 있는 채로 받으면 받는 6틱 노출에 곧바로 빼앗긴다 — 원터치로 내준다 (계약과 다름: GDD 6.3 의 원터치는 사람 입력이고 AI 는 패스만 받는다)
  if (role === ROLE.CHASE && !(b.pass && b.pass.to === p.id) && tryOneTouch(match, p, C, D, true)) return;
  const d = dist(p.x, p.z, b.x, b.z);
  if (d < 2.2 && b.y < 1.2) {
    steer(p, b.x + b.vx * 0.12, b.z + b.vz * 0.12, 0.02, 99);
    if (role === ROLE.RECEIVE) { p.cmd.mx *= 0.6; p.cmd.mz *= 0.6; }
    return;
  }
  steer(p, TX[p.id], TZ[p.id], ARR[p.id], SPR[p.id], WALK[p.id]);
}

// ── 수비 ───────────────────────────────────────────────────────────────────────

/** 버티기 자세의 공 가진 선수 c 를 앞으로 돌아간다: 등 쪽에서는 발이 닿지 않는다 (PLAY3 2.10). */
function roundToFront(p, c, tx, tz) {
  const front = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw));
  const now = Math.atan2(tx, tz);
  const off = wrapAngle(front - now);
  const a = now + Math.sign(off) * Math.min(Math.abs(off), ROUND_STEP);
  const r = clamp(Math.sqrt(tx * tx + tz * tz), ROUND_R[0], ROUND_R[1]);
  steer(p, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 0.05, 99, 0.4);
}

function pressMove(match, p, c) {
  const b = match.ball;
  const fx = Math.sin(c.yaw); const fz = Math.cos(c.yaw);
  const tx = p.x - c.x; const tz = p.z - c.z;
  const tl = Math.sqrt(tx * tx + tz * tz) || 1e-6;
  const cos = (tx * fx + tz * fz) / tl;
  const shielded = cos < SHIELD_COS;
  // 가만히 선 공 (PLAY3 2.10): 거리를 좁히다가 IDLE.take 틱부터는 공으로 곧장. 버티기 자세의 등 쪽이면 앞으로 돌아간다
  const idle = idleTicks(match, c);
  const beaten = match.core.pl[p.id].beatenT > 0;
  if (!beaten && idle >= ROUND_FROM && tl < CONTAIN_ZONE + 1 && c.shield === 1 && cos < STANCE_COS) { roundToFront(p, c, tx, tz); return; }
  if (!beaten && idle >= IDLE.take && tl < CONTAIN_ZONE + 1) { steer(p, b.x, b.z, 0.05, 99); return; }
  if (tl < CONTAIN_ZONE && !shielded) {
    // GDD 11.4: 공이 노출됐을 때(또는 반응 틱 뒤 결정 주기마다 굴린 확률로) 발을 뻗으러 붙고,
    // 그 밖에는 골문 쪽에서 CONTAIN_DIST 만큼 떨어져 길을 막는다 — 늘 붙어 있으면 경합 · 패스 길 막기로 공이 너무 자주 바뀐다
    // 막 싸움에서 졌거나(beatenT) 상대가 받기 보호 중(protect)이면 발이 통하지 않는다 — 거리만 지킨다
    if ((b.exposed > 0 || p.ai.lunge > 0) && !beaten && !(c.protect > 0)) { steer(p, b.x + c.vx * 0.1, b.z + c.vz * 0.1, 0.05, 99); return; }
    const gx = -L * dirOf(p.team);
    const ux = gx - c.x; const uz = -c.z;
    const ul = Math.sqrt(ux * ux + uz * uz) || 1e-6;
    const cd = tricking(c) && p.ai.abAns === 2 ? BACK_OFF : CONTAIN_DIST + (IDLE.dist - CONTAIN_DIST) * clamp((idle - IDLE.from) / IDLE.ramp, 0, 1);          // 기술을 읽었으면 한 걸음 더 물러선다
    steer(p, c.x + c.vx * 0.15 + (ux / ul) * cd, c.z + c.vz * 0.15 + (uz / ul) * cd, 0.1, 99);
    return;
  }
  steer(p, TX[p.id], TZ[p.id], ARR[p.id], SPR[p.id], WALK[p.id]);
}

/** 공 가진 c 의 공에 발이 닿는가 (combat.pokes 의 거리 · 등 뒤 120° 가림). */
function canPoke(match, p, c) {
  const b = match.ball;
  if (dist(p.x, p.z, b.x, b.z) > POKE_REACH) return false;
  const tx = p.x - c.x; const tz = p.z - c.z;
  const tl = Math.sqrt(tx * tx + tz * tz) || 1e-6;
  return (tx * Math.sin(c.yaw) + tz * Math.cos(c.yaw)) / tl >= (c.shield === 1 ? STANCE_COS : SHIELD_COS);
}

/**
 * 필살 수비의 조건 (GDD 11.4): 공 가진 상대가 그 필살기의 쓸 수 있는 거리(special.defense.*.range, PLAY3 2.8) 안에 있을 때만 — 상대가 없으면 쓰지 않는다
 * (PLAY3 2.10: 예전에는 44%가 상대 없이 나갔다). 그 안에서 원형마다 더 가까운 거리(defend.special)를 쓴다.
 */
function defenseSpecialFits(match, p, c, archetype) {
  const S = DEF.special;
  if (!c || c.isGK) return false;
  const dc = dist(p.x, p.z, c.x, c.z);
  const shockR = match.cfg.humans.length ? S.shockRadius : SPU.aiOnly.shockRadius;
  if (dc > (DSP[archetype] ? DSP[archetype].range : shockR)) return false;
  switch (archetype) {
    case 'rush': {
      const ang = Math.abs(wrapAngle(yawOf(c.x - p.x, c.z - p.z) - p.yaw));
      return dc <= S.rushRange && ang <= S.rushArc;
    }
    case 'pull': return dc <= S.pullRange;
    // 방벽: 필살 슛을 모으는 상대, 또는 우리 골문 쪽으로 몰고 오는 상대의 앞을 막는다
    case 'wall': return dc <= S.wallRange && ((c.state === 'charge' && c.sub === 'special') || c.state === 'special' || -c.vx * dirOf(p.team) > S.wallMinSpeed);
    case 'freeze': return dc <= S.freezeRange;
    default: return dc <= shockR;
  }
}

/**
 * 필살 수비 (GDD 11.4 의 조건 + 난이도 확률). 계약과 다름: GDD 는 선수마다 상대 소유에 한 번 굴리는데, 그러면 수비 넷이
 * 상대가 공을 잡을 때마다 굴려 필살 수비가 팀당 경기에 17번 넘게 나간다. 그래서 위험한 공 가진 선수(spuse.carrierDanger)에게만,
 * 팀마다 상대 소유에 한 번 · 팀의 필살 수비 사이 SPU.defGap 틱을 둔다. 방벽은 필살 슛 준비에 맞서는 것이라 위험도가 저절로 넘는다.
 * 상대가 사람 팀이면 사이를 난이도별 special.ai.defCap 초로 넓히고, 사람이 막 받았거나 슛을 모으고 차는 동안에는 쓰지 않는다 —
 * 단추로 피할 수 없는 손실이라 (PLAY3 2.8).
 */
function defenseSpecial(match, p, c, D, n) {
  if (!c || match.phaseTick < BALANCE.special.ai.kickoffTicks) return false;
  const TM = match.teams[p.team].ai;
  const oppPoss = match.teams[1 - p.team].ai.poss;
  // 싼 거름 먼저 (specialReady 는 specials 모듈을 부른다): 수비 필살기가 없거나 기력이 모자라면 볼 것도 없다
  if (!canAfford(p, 'defense')) return false;
  if (c && c.ctrl >= 0 && (n - p.ai.cAt < BALANCE.special.ai.freshTicks || c.state === 'charge' || c.state === 'kick')) return false;
  if (TM.dfPoss === oppPoss || n < TM.dfT || specialReady(match, p, false) !== 'defense') return false;
  const spDef = p.d.sp && p.d.sp.defense ? getSpecial(p.d.sp.defense) : null;
  if (!spDef || !defenseSpecialFits(match, p, c, spDef.archetype)) return false;
  const danger = carrierDanger(match, p.team, c);
  const vsHuman = match.teams[1 - p.team].human >= 0;
  const X = match.cfg.humans.length ? SPU : SPU.aiOnly;   // 사람이 없는 경기에서만 낮춘 문턱 (사람 팀의 동료도 원래 값을 쓴다)
  const key = spDef.archetype + 'Danger';
  const need = Math.max(X[key] ?? SPU[key] ?? SPU.defDanger, p.d.sp.ultimate ? X.captainDefDanger : 0);
  if (danger < need) return false;
  TM.dfPoss = oppPoss;
  TM.dfT = n + (vsHuman ? BALANCE.special.ai.defCap[match.cfg.difficulty[p.team]] * 60 : X.defGap);
  if (!roll(match, defSpecialChance(match, p.team))) return false;
  p.ai.dDec = n + D.decisionTicks;
  return press(p, 's', 1);
}

/** 상대 공일 때 수비 행동 (결정 주기마다 한 번). 눌렀으면 true. */
function defend(match, p, C, D, n, dummy) {
  const ai = p.ai;
  const c = C.theirs ? match.players[C.carrier] : null;
  // 공정함: 슛 · 필살 슛을 모으기 시작한 상대에게는 난이도의 반응 틱이 지나야 덤빈다 (사람이 모으는 슛을 곧바로 끊지 않게).
  // 처음 본 틱은 결정 주기와 상관없이 적는다
  if (c && c.state === 'charge') { if (ai.chg !== c.id) { ai.chg = c.id; ai.chgAt = n; } } else ai.chg = -1;
  // 새로 공을 잡은 선수도 반응 틱 뒤에야 몸으로 덤빈다 (뺏고 곧바로 다시 빼앗기는 주고받기를 줄인다 — 소유 전환 목표 8–12/분)
  if (c) { if (ai.cSeen !== c.id) { ai.cSeen = c.id; ai.cAt = n; } } else ai.cSeen = -1;
  if (c && tricking(c) && dummy !== 'attack' && !pressing(p) && abOf(c)) { const dt = dist(p.x, p.z, c.x, c.z); if (!readsTrick(match, p, c, D, dt) && bites(match, p, c, dt)) return true; }
  if (dummy === 'attack' || n < ai.dDec || pressing(p)) return false;
  if (c && (c.isGK || c.state === 'out')) return false;
  const react = D.reactionTicks + mercyTicks(match, p.team);
  const human = !!c && c.ctrl >= 0;          // 사람이 조종하는 상대: 슛을 모을 때의 반응과 태클 확률을 난이도의 tackle 표에서 읽는다 (PLAY3 2.3)
  if (ai.chg >= 0 && n - ai.chgAt < (human ? D.tackle.chargeReact : react)) return false;
  const dc = c ? dist(p.x, p.z, c.x, c.z) : 99;
  if (defenseSpecial(match, p, c, D, n)) return true;
  if (!c || n - ai.cAt < react) return false;
  if (match.core.pl[p.id].beatenT > 0) return false;                    // 막 싸움에서 졌다: 다시 다투지 않는다 (2.9절)
  // 몸으로 덤비는 것은 압박하는 선수와 바로 곁(2 m)의 선수만 — 대인 · 커버는 자리를 지킨다
  if (ROLE_OF[p.id] !== ROLE.PRESS && dc > ENGAGE_DIST) return false;
  if (abOf(c) && readsTrick(match, p, c, D, dc)) { ai.lunge = 0; return false; }              // 도전 모드의 드리블 기술을 읽었다
  const tx = c.x - p.x; const tz = c.z - p.z;
  const cfx = Math.sin(c.yaw); const cfz = Math.cos(c.yaw);
  // 받기 보호 중인 상대에게는 정면에서만 달려든다 — 아니면 거리만 줄인다 (PLAY3 2.10)
  if (c.protect > 0 && -(cfx * tx + cfz * tz) < PROTECT_COS * dc) return false;
  // 붙어서 발 뻗기 (pressMove 가 공으로 다가간다)
  if (dc < CONTAIN_ZONE && !(c.protect > 0)) {
    ai.dDec = n + D.decisionTicks;
    if (ai.lunge <= 0 && roll(match, D.tackleChance * LUNGE_CHANCE)) ai.lunge = LUNGE_TICKS;
  }
  // 어깨치기 (§5.6): 달려가는 중(≥ bargeMinSpeed) 2 m 안, 상대가 내 달리는 방향 ±35° 안이고 상대의 등 쪽이 아닐 때 —
  // 앞 · 옆에서 부딪친다. 어느 빠르기든 어깨치기가 나가게 p.ai.barge (driveButtons 가 스프린트 + A 로)
  if (p.speed >= DEF.bargeMinSpeed && dc <= DEF.bargeRange && dc > 0.3) {
    const velCos = (p.vx * tx + p.vz * tz) / (p.speed * dc);
    const backDot = (cfx * tx + cfz * tz) / dc;
    if (velCos >= Math.cos(DEF.bargeVelAngle) && backDot <= DEF.bargeBehindDot && p.stamina >= CB.barge.staminaMin) {
      ai.dDec = n + D.decisionTicks;
      if (!roll(match, D.tackleChance * TACKLE_SCALE)) return false;
      stickDir(p, tx, tz);
      ai.barge = true;
      if (press(p, 'a', 1)) return true;
      ai.barge = false;
      return false;
    }
  }
  // 타격: 1.4 m 안. 공에 발이 닿는 앞 · 옆이면 발 뻗기(경합)에 맡기고, 공 곁까지 붙었는데 등으로 막혔을 때만 친다
  // (계약과 다름: GDD 11.4 는 1.4 m 안이면 친다. 1.4 m 에서 지키며 서 있는 수비가 결정마다 치면 공이 너무 자주 튀어 소유 전환이 목표를 넘는다)
  if (dc <= DEF.strikeRange) {
    ai.dDec = n + D.decisionTicks;
    const take = idleTicks(match, c) >= IDLE.take;        // 가만히 선 공: 발 뻗기에 맡기지 않고 친다 (PLAY3 2.10)
    if (!take && (canPoke(match, p, c) || dist(p.x, p.z, match.ball.x, match.ball.z) > POKE_REACH + STRIKE_BALL_SLACK)) return false;
    if (overCombo(p, D) || !strikeOk(p) || !roll(match, take ? Math.min(1, D.tackleChance * IDLE_CHANCE) : D.tackleChance * STRIKE_SCALE)) return false;
    stickDir(p, tx, tz);
    return press(p, 'a', 1);
  }
  // 슬라이딩 (§5.6): slideMin–slideRange m · 달리는 중(서서 지키는 수비는 발 뻗기) · 공이 갈 자리가 몸 방향 ±30° 안 ·
  // 상대의 등 뒤에서는 하지 않는다 (상대가 보는 쪽과 미끄럼 방향의 cos ≤ slideBehindDot). 슛을 모으는 상대는 서 있어도
  if (dc <= DEF.slideRange && dc >= DEF.slideMin) {
    const b = match.ball;
    const lead = 5 / 60 + (dc - 1) / 9;
    const bx = b.x + c.vx * lead - p.x; const bz = b.z + c.vz * lead - p.z;
    const bl = Math.sqrt(bx * bx + bz * bz) || 1e-6;
    const ang = Math.abs(wrapAngle(yawOf(bx, bz) - p.yaw));
    const behind = (cfx * bx + cfz * bz) / bl > DEF.slideBehindDot;
    const charging = c.state === 'charge';
    if (!behind && ang <= DEF.slideArc && (p.speed >= DEF.slideMinSpeed || charging)) {
      ai.dDec = n + D.decisionTicks;
      // 슛을 모으는 상대(모으는 동안 무적이 아니다, GDD 9.2)에게는 반응 틱이 지난 뒤 GDD 11.4 의 태클 확률을 그대로 쓴다
      if (roll(match, D.tackleChance * (charging ? CHARGE_TACKLE_SCALE * (human ? D.tackle.chargeScale : 1) : TACKLE_SCALE))) { stickDir(p, bx, bz); return press(p, 'b', 1); }
    }
  }
  return false;
}

/**
 * 지금 A 를 눌러 타격이 나가는가: 직전 틱에 6 m/s 넘게 스프린트 중이면 sim 은 A 를 어깨치기로 읽는다 (예전 규칙) — 뒤에서 달려가며
 * 누르면 등 뒤 어깨치기가 된다. 그때는 이번 틱 스프린트를 떼고 다음 결정까지 기다린다.
 */
function strikeOk(p) {
  if (p.sprinting && p.speed >= CB.barge.minSpeed - 0.3) { p.cmd.sprint = false; return false; }
  return true;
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
  const b = match.ball;
  if (dummy !== 'attack' && !pressing(p) && dist(p.x, p.z, e.x, e.z) <= DEF.strikeRange && !overCombo(p, D)
    && dist(e.x, e.z, b.x, b.z) <= FIGHT_BALL && strikeOk(p)) {
    stickDir(p, e.x - p.x, e.z - p.z);
    press(p, 'a', 1);
  }
  return true;
}

/** GDD 11.5: 공에서 6 m 안에서만, 1.4 m 안의 공 없는 상대에게 초당 확률로 선제 타격. */
function brawl(match, p, D, dummy) {
  if (dummy === 'attack' || D.aggressionPerSec <= 0 || pressing(p)) return false;
  const b = match.ball;
  const db = dist(p.x, p.z, b.x, b.z);
  if (db > Math.min(AI.fight.brawlRadius, FIGHT_BALL)) return false;
  // 흐른 공이 발 앞(FREE_BALL_NO_STRIKE m 안)이면 치지 않는다 — sim 은 그 A 를 원터치 패스로 읽어 받는 사람 없이 찬다
  if (b.mode === 'free' && db < FREE_BALL_NO_STRIKE) return false;
  if (!strikeOk(p)) return false;
  // 이어 치기: 방금 내가 맞혀 휘청이는 상대가 아직 닿으면 다시 연타를 건다 (균형이 무너지면 넘어진다)
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state !== 'stagger' || !o.act || o.act.by !== p.id || o.isGK || o.hasBall) continue;
    if (dist(p.x, p.z, o.x, o.z) > DEF.strikeRange + FOLLOW_UP_EXTRA) continue;
    if (overCombo(p, D) || !roll(match, D.tackleChance * FOLLOW_UP_PER_TICK)) return false;
    stickDir(p, o.x - p.x, o.z - p.z);
    return press(p, 'a', 1);
  }
  // 공 가진 상대가 자동 조준 거리 안이면 선제 타격을 하지 않는다 — 조준이 그쪽으로 돌아 공을 튀기면 그것은 수비(defend)의 일이다
  const b2 = match.ball;
  if (b2.mode === 'owned' && match.players[b2.owner].team !== p.team && dist(p.x, p.z, b2.x, b2.z) <= CB.chain.lockOnRange) return false;
  let best = null; let bd = DEF.strikeRange;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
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
  if (ai.lunge > 0) ai.lunge -= 1;
  if (!p.hasBall) { ai.had = 0; ai.holdT = 0; ai.cornT = 0; if (ai.plan !== PLAN.NONE && !pressing(p)) ai.plan = PLAN.NONE; }
  else {
    // 공을 가진 틱 · 구석에 있는 틱 (§5.3 의 막힘 · 혼자 몰기 가드)
    ai.holdT += 1;
    ai.cornT = p.x * dirOf(p.team) > DRU.cornerX && Math.abs(p.z) > DRU.cornerAbsZ ? ai.cornT + 1 : 0;
  }
  if (p.state !== 'strike') ai.lastChain = 0;
  if (p.state !== 'launched') ai.tech = 0;
  // 원터치 패스를 눌러 두었다(otDo 5): sim 의 선입력이 받는 틱에 패스를 내므로, 역할이 바뀌어도(흐른 공 → 우리 공 등) 창(otWait) 동안
  // 받을 동료(passTo)를 계속 적는다 — 아니면 받는 사람 없는 패스가 나간다
  if (ai.otDo === 5 && ai.otWait > 0 && ai.tgt >= 0 && match.players[ai.tgt].state !== 'out') p.cmd.passTo = ai.tgt;
  else if (ROLE_OF[p.id] !== ROLE.RECEIVE && ROLE_OF[p.id] !== ROLE.CHASE) ai.otDo = 0;
  if (ai.otDo === 5 && ROLE_OF[p.id] !== ROLE.CHASE) ai.otWait -= 1;   // CHASE 는 chase() 가 센다
  switch (p.state) {
    case 'idle': case 'move': break;
    case 'charge': charging(match, p); return;
    case 'kick': kicking(match, p); return;
    case 'strike': striking(match, p, D); return;
    case 'launched': launched(match, p, D); return;
    case 'aerial': aerialHold(match, p, C); return;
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
  else {
    // 상자 안 달리기 · 크로스 머리 받기(AIR) · 그 밖: 우리 크로스는 미리 준비하고, 머리 높이로 지나는 공은 헤딩 · 발리 · 걷어내기
    const b = match.ball;
    if (b.mode === 'free' && !b.grounded && (tryArmCross(match, p, C, D) || tryAerial(match, p, C, D))) return;
    steer(p, TX[p.id], TZ[p.id], ARR[p.id], SPR[p.id], WALK[p.id]);
  }
  if (avoidHazards(match, p)) return;
  if (pressing(p)) return;
  if (C.theirs || (C.loose && !C.attack)) { if (defend(match, p, C, D, n, dummy)) return; }
  brawl(match, p, D, dummy);
}

