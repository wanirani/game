// src/sim/ai/util.js — sim-ai 의 공용 계산 (ARCHITECTURE 1.4 · 8.5절, GDD 11장).
//# allFunctionsCalledOnLoad
//
// 상태를 읽기만 하는 작은 함수들: 난이도 값 고르기, rng.ai 굴리기, 명령(cmd) 채우기 · 버튼 누름의 가장자리 만들기,
// 기하(거리 · 길이 막힘 · 열린 골문), 싼 공 예측과 공 도착 시간(ETA).
// 모듈 수준의 형식 배열은 틱마다 처음부터 다시 채우는 임시 값이다 — 경기 상태가 아니고 틱을 넘어 정보를 나르지 않는다 (8.3절 7번).

import { BALANCE, statLerp } from '../../data/index.js';
import { rand } from '../../core/rng.js';
import { clamp } from '../../core/math.js';
import { pitchOf } from '../hazards.js';
import { ballDrag, predictPath } from '../physics.js';
import { modsOf } from '../events.js';

export const F = BALANCE.field;
export const L = F.halfLength;
export const W = F.halfWidth;
export const PR = BALANCE.player.radius;
export const AI = BALANCE.ai;
export const DIFF = AI.difficulty;
export const GOAL_HALF = F.goal.halfWidth;
export const BIT = Object.freeze({ a: 1, b: 2, c: 4, s: 8, ult: 16 });

/** 계획 · 역할의 이름 (p.ai.plan · 팀 문맥의 role). 숫자로 두어 직렬화 · 비교가 싸다. */
// 새 열쇠는 뒤에만 붙인다 (번호를 바꾸지 않는다 — realism_probe 가 이름으로 읽는다). GAMEPLAY_SPEC §5.2 · 5.3 · 5.4
export const PLAN = Object.freeze({ NONE: 0, DRIBBLE: 1, PASS: 2, SHOOT: 3, CLEAR: 4, SPIN: 5, SP_SHOT: 6, SP_DRIBBLE: 7, ULT: 8, HOLD: 9, CROSS: 10 });
export const ROLE = Object.freeze({
  FORM: 0, CHASE: 1, PRESS: 2, COVER: 3, MARK: 4, SUPPORT: 5, RUN: 6, CARRY: 7, RECEIVE: 8,
  OUTLET: 9, BOX: 10, LAST: 11, AIR: 12, SECOND: 13,
});

export const dirOf = (team) => (team === 0 ? 1 : -1);

/** GDD 11.6: 상대(AI) 팀은 고른 난이도(색깔을 입힌 줄, POLISH_SPEC 3.5), 사람 팀의 AI 동료 · 골키퍼는 언제나 '보통' (섞은 경기만 core.mateRow, TOP_SPEC 6.1). 줄이 없는 옛 경기는 표에서 읽는다. */
export function diffOf(match, team) {
  if (match.teams[team].human >= 0) return match.core.mateRow || DIFF.normal;
  const R = match.core.diffRow;
  return R ? R[team] : DIFF[match.cfg.difficulty[team]] || DIFF.normal;
}

/** 필살 수비 사용 확률: 사람 팀의 AI 동료만 ai.ally.defSpecialUse (GDD 11.6). */
export function defSpecialChance(match, team) {
  return match.teams[team].human >= 0 ? AI.ally.defSpecialUse : diffOf(match, team).defSpecialUse;
}

/** 2점 이상 앞설 때의 반응 늦춤 (GDD 11.6 의 마지막 줄 위). */
export function mercyTicks(match, team) {
  return match.score[team] - match.score[1 - team] >= 2 ? diffOf(match, team).leadMercyTicks : 0;
}

/** GDD 10.2 의 골키퍼 반응 틱 (AI 팀이면 난이도 보정, 골든골 2단계부터 늦춤, 2점 앞서면 늦춤). */
export function gkReaction(match, p) {
  let r = statLerp(BALANCE.gk.reactionTicks, p.stats.defense);
  if (match.teams[p.team].human < 0) r += diffOf(match, p.team).gkReactionAdd;
  if (match.golden.stage >= 2) r += BALANCE.match.golden.weakenGkReactionAdd;
  return r + mercyTicks(match, p.team);
}

/** 연습 모드의 허수아비 (8.5절): 팀 1 만. 'still' | 'defend' | 'attack' | null */
export function dummyOf(match, team) {
  const pr = match.cfg.practice;
  return team === 1 && pr && pr.dummy ? pr.dummy : null;
}

// ── 난수 ───────────────────────────────────────────────────────────────────────

/** rng.ai 로 [0, 1). AI 는 이 줄기만 쓴다 (8.5절). */
export function rnd(match) {
  return rand(match.rng.ai);
}

/** 확률 pr 로 참. 0 · 1 이면 난수를 쓰지 않는다. */
export function roll(match, pr) {
  if (pr <= 0) return false;
  if (pr >= 1) return true;
  return rand(match.rng.ai) < pr;
}

/** a…b 의 정수 (둘 다 포함). */
export function rndInt(match, a, b) {
  return a + Math.floor(rand(match.rng.ai) * (b - a + 1));
}

/**
 * 난수 줄기를 쓰지 않는 [0, 1) — 세 정수를 섞는다. aiClashMash · aiGkSpecial 처럼 연출 정지의 경계에서 불릴 수 있는 곳이
 * 줄기를 건드리지 않게 한다 (8.3절 3 · 4번: 정지 중에는 sim · ai 줄기를 쓰지 않는다).
 */
export function hash01(a, b, c) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ (b | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ (c | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ── 명령 ───────────────────────────────────────────────────────────────────────

/** 8.5절: thinkAI 는 cmd 를 매 틱 완전히 채운다. passTo · gk 까지 비운다. */
export function neutral(cmd) {
  cmd.mx = 0; cmd.mz = 0;
  cmd.a = false; cmd.b = false; cmd.c = false; cmd.s = false;
  cmd.ult = false; cmd.sprint = false; cmd.switch = false;
  cmd.passTo = -1;
  cmd.gk = null;
}

export function canSprint(p) {
  return !p.exhausted && p.stamina > 18;
}

/**
 * (tx, tz) 로 향하는 스틱. arrive 안이면 서고, walkInside(기본 1.6 m) 안에서는 걸어서(스틱 0.5) 넘치지 않게 다가간다.
 * sprintFar 보다 멀면 스태미나가 있을 때 스프린트, 그 사이는 달리기. 남은 거리를 돌려준다 (GAMEPLAY_SPEC §5.5).
 */
export function steer(p, tx, tz, arrive, sprintFar, walkInside = 1.6) {
  const cmd = p.cmd;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d <= arrive || d < 1e-6) return d;
  const m = d < walkInside ? 0.5 : 1;
  cmd.mx = (dx / d) * m;
  cmd.mz = (dz / d) * m;
  if (d > sprintFar && canSprint(p)) cmd.sprint = true;
  return d;
}

/** 단위 방향 (ux, uz) 로 스틱을 끝까지. */
export function stickDir(p, ux, uz) {
  const m = Math.sqrt(ux * ux + uz * uz);
  if (m < 1e-9) return;
  p.cmd.mx = ux / m;
  p.cmd.mz = uz / m;
}

/**
 * 버튼 누름 예약: btn 을 ticks 틱 동안 누르고 있다가 뗀다 (뗌 틱이 '뗌' 가장자리 — 6.2절).
 * 지난 틱에 그 버튼이 눌려 있었으면 누름 가장자리를 만들 수 없으므로 거절한다.
 */
export function press(p, btn, ticks) {
  const ai = p.ai;
  if (ai.hold > 0) return false;
  if (p.prev & BIT[btn]) return false;
  ai.btn = btn;
  ai.hold = Math.max(1, ticks | 0);
  return true;
}

/** 예약된 누름을 이번 틱의 cmd 에 싣는다 (thinkAI 의 끝). */
export function driveButtons(p) {
  const ai = p.ai;
  // 사람이 쓴 필살 수비의 목표가 된 동안(specials/defense.js 가 건다)에는 패스로 달아나지 못한다 (PLAY3 2.8)
  if (ai.daze > 0) { ai.daze -= 1; if (p.hasBall && ai.btn === 'a') ai.hold = 0; }
  if (ai.hold > 0) {
    p.cmd[ai.btn] = true;
    // 공 없이 A 를 누르는 첫 틱: sim 은 "스프린트 + A" 를 어깨치기로 읽는다 (GAMEPLAY_SPEC §4.3). 달리던 김에 타격 · 헤딩 패스가
    // 어깨치기로 바뀌지 않게 그 틱의 스프린트를 뗀다 (예전 규칙 — 직전 틱에 6 m/s 넘게 스프린트 — 의 어깨치기는 그대로 나간다).
    // 어느 빠르기에서든 어깨치기를 원하면 press(p, 'a', …) 앞에 p.ai.barge = true.
    if (ai.btn === 'a' && !p.hasBall && !(p.prev & BIT.a)) {
      if (ai.barge) p.cmd.sprint = true; else p.cmd.sprint = false;
      ai.barge = false;
    }
    ai.hold -= 1;
  }
}

/** 지금 누르고 있는 예약이 있는가 (뗌 틱 포함 — 그 틱도 버튼을 바꾸면 안 된다). */
export function pressing(p) {
  return p.ai.hold > 0 || (p.ai.btn !== '' && (p.prev & BIT[p.ai.btn]) !== 0);
}

// ── 필살기 창구 (대역 specials 에서도 맞게: canUseSpecial 이 거절하면 누르지 않는다) ─────

/** 지금 S 를 누르면 나갈 필살기를 쓸 수 있는가. kind 는 specialKindFor 의 값. */
export function specialReady(match, p, wantUlt) {
  const sp = modsOf(match).specials;
  const kind = sp.specialKindFor(match, p, wantUlt);
  if (!kind) return null;
  if (wantUlt && kind !== 'ultimate') return null;
  const can = sp.canUseSpecial(match, p, kind);
  return can && can.ok ? kind : null;
}

/** 앞 필살기 때문에 잠깐만(ticks 안에) 더 기다리면 이 필살기를 쓸 수 있는가 (specials/request.js 의 쉬는 틱). */
export function specialSoon(match, p, kind, ticks) {
  const can = modsOf(match).specials.canUseSpecial(match, p, kind);
  return !!can && can.reason === 'calm' && can.wait <= ticks;
}

// ── 기하 ───────────────────────────────────────────────────────────────────────

export function dist(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.sqrt(dx * dx + dz * dz);
}

/** 움직이는 선수인가 (행동 · 받기를 할 수 있는 상태). */
export function upright(p) {
  const s = p.state;
  return s === 'idle' || s === 'move' || s === 'charge' || s === 'kick';
}

// ── 속임 (GDD 9.4: 분신 · 잔상) ───────────────────────────────────────────────

const DECOY_CHASE_TICKS = 20;   // 속은 AI 는 20틱 동안 잔상을 쫓는다

function entById(match, id) {
  const ents = match.ents;
  if (!ents) return null;
  for (let i = 0; i < ents.length; i++) if (ents[i].id === id) return ents[i];
  return null;
}

/**
 * 상대 돌파 필살기의 분신(clone) · 잔상(decoy)에 이 수비가 속았으면 쫓을 개체, 아니면 null.
 * 분신: 한 무리(가장 작은 id)에 한 번, 본체를 고를 확률 = 1/3 + (1 − 속음) × 2/3, 못 고르면 분신 하나를 쫓는다.
 * 잔상: 생길 때 한 번, 속음 확률로 20틱 동안 쫓는다. 대역 specials 에서는 개체가 없으니 언제나 null.
 */
export function fakeFor(match, p, n) {
  const ai = p.ai;
  const ents = match.ents;
  if (!ents || ents.length === 0) { ai.foolEnt = -1; return null; }
  if (ai.foolEnt >= 0) {
    const e = entById(match, ai.foolEnt);
    if (e && (e.type !== 'decoy' || n < ai.foolUntil)) return e;
    ai.foolEnt = -1;
  }
  const fooled = diffOf(match, p.team).fooled;
  let cloneKey = -1; let nClones = 0;
  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    if (e.team === p.team) continue;
    if (e.type === 'clone') { nClones++; if (cloneKey < 0 || e.id < cloneKey) cloneKey = e.id; }
    else if (e.type === 'decoy' && e.id > ai.foolDecoy) {
      ai.foolDecoy = e.id;
      if (roll(match, fooled)) { ai.foolEnt = e.id; ai.foolUntil = n + DECOY_CHASE_TICKS; return e; }
    }
  }
  if (nClones > 0 && cloneKey !== ai.foolClone) {
    ai.foolClone = cloneKey;
    if (!roll(match, 1 / 3 + (1 - fooled) * 2 / 3)) {
      let k = rndInt(match, 0, nClones - 1);
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        if (e.team === p.team || e.type !== 'clone') continue;
        if (k-- === 0) { ai.foolEnt = e.id; return e; }
      }
    }
  }
  return null;
}

/** p 에서 가장 가까운 상대 필드 선수(+ 골키퍼)까지의 거리. 앞쪽(ux, uz 방향)만 보려면 aheadOnly. */
export function nearestOpponent(match, p, x, z, aheadOnly, ux, uz) {
  let best = 99;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - x;
    const dz = o.z - z;
    if (aheadOnly && dx * ux + dz * uz < 0) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * p → (tx, tz) 길 위에 상대가 있는가 (골키퍼 포함, 누운 선수 제외). 폭은 halfWidth 에서 시작해 멀수록 넓어진다
 * (공이 가는 동안 상대가 다가오는 몫, m 당 grow).
 */
export function laneBlocked(match, team, x0, z0, tx, tz, halfWidth, grow = 0) {
  const dx = tx - x0;
  const dz = tz - z0;
  const len = Math.sqrt(dx * dx + dz * dz) || 1e-6;
  const ux = dx / len;
  const uz = dz / len;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out' || o.state === 'down' || o.state === 'getup') continue;
    const rx = o.x - x0;
    const rz = o.z - z0;
    const along = rx * ux + rz * uz;
    if (along < 0.3 || along > len - 0.3) continue;
    if (Math.abs(rx * uz - rz * ux) <= halfWidth + along * grow) return true;
  }
  return false;
}

const SHADOW_A = new Float64Array(6);
const SHADOW_B = new Float64Array(6);

/**
 * GDD 11.3 의 "열린 골문 비율": 공 (bx, bz) 에서 본 상대 골문의 각 가운데 골키퍼와 수비 몸(폭 blockerWidth)이
 * 가리지 않은 부분 (0…1). out.z 에는 가장 넓은 빈틈의 가운데를 골라인의 z 로 (겨냥점 후보).
 */
export function openGoal(match, team, bx, bz, out) {
  const dir = dirOf(team);
  const gx = L * dir;
  const D = (gx - bx) * dir;
  if (D < 0.3) { out.z = 0; return 0; }
  const half = AI.utility.shoot.blockerWidth / 2;
  const a0 = Math.atan2(-GOAL_HALF - bz, D);
  const a1 = Math.atan2(GOAL_HALF - bz, D);
  let n = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out' || n >= 6) continue;
    const ox = (o.x - bx) * dir;
    if (ox < 0.2 || ox > D + 0.6) continue;
    const r = Math.sqrt(ox * ox + (o.z - bz) * (o.z - bz));
    const c = Math.atan2(o.z - bz, ox);
    const w = Math.atan(half / Math.max(r, 0.3)) * (o.isGK ? 1.15 : 1);
    const s = Math.max(c - w, a0);
    const e = Math.min(c + w, a1);
    if (e <= s) continue;
    // 시작각 순으로 끼워 넣기 (많아야 여섯)
    let k = n++;
    while (k > 0 && SHADOW_A[k - 1] > s) { SHADOW_A[k] = SHADOW_A[k - 1]; SHADOW_B[k] = SHADOW_B[k - 1]; k--; }
    SHADOW_A[k] = s; SHADOW_B[k] = e;
  }
  let covered = 0;
  let cur = a0;
  let bestGap = 0;
  let bestMid = (a0 + a1) / 2;
  for (let i = 0; i < n; i++) {
    const s = SHADOW_A[i];
    const e = SHADOW_B[i];
    if (s > cur) {
      if (s - cur > bestGap) { bestGap = s - cur; bestMid = (s + cur) / 2; }
      covered += 0;
    }
    if (e > cur) { covered += e - Math.max(s, cur); cur = e; }
  }
  if (a1 - cur > bestGap) { bestGap = a1 - cur; bestMid = (a1 + cur) / 2; }
  const total = a1 - a0;
  out.z = clamp(bz + Math.tan(bestMid) * D, -GOAL_HALF, GOAL_HALF);
  return total > 1e-6 ? clamp(1 - covered / total, 0, 1) : 0;
}

// ── 싼 공 예측 · 도착 시간 ───────────────────────────────────────────────────────

export const PRED_N = 13;
export const PRED_STEP = 5;
const PX = new Float64Array(PRED_N);
const PZ = new Float64Array(PRED_N);
const PY = new Float64Array(PRED_N);
/** 틱마다 predictCheap 이 다시 채우는 임시 값: k 번째 = k·PRED_STEP 틱 뒤의 공. */
export const PRED = { x: PX, z: PZ, y: PY };

// ── 뜬 공의 정확한 길 ─────────────────────────────────────────────────────────────

/** 이번 AI 틱의 뜬 공이 지날 길: k 번째 = k + 1 틱 뒤 (flightPath 가 채운다). */
export const FLIGHT = [];
const FLIGHT_KEY = { match: null, n: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, len: 0 };
const CROSS_MAX = 84;                                       // 크로스는 땅에 닿을 때까지, 길어도 이만큼 앞까지 본다
const CROSS_MIN = BALANCE.pass.cross.arm.windowTicks;       // 받을 동료의 준비 창

/**
 * FLIGHT 에 적어도 need 틱의 길을 채우고 채운 길이를 돌려준다. 크로스가 나는 동안에는 골키퍼(잡기) · 받을 동료(준비) · 헤딩 판단이 같은 길을 나눠 쓴다
 * (PLAY3 2.10: 따로 세 번 예측하면 AI 시간의 1/6 이 여기서 든다). 같은 경기 · 같은 AI 틱 · 같은 공 상태일 때만 다시 쓴다 — 틱을 넘기지 않는다.
 */
export function flightPath(match, need) {
  const b = match.ball;
  const k = FLIGHT_KEY;
  const n = match.teams[0].ai.n;
  if (k.match === match && k.n === n && k.len >= need && k.x === b.x && k.y === b.y && k.z === b.z && k.vx === b.vx && k.vy === b.vy && k.vz === b.vz) return k.len;
  k.match = match; k.n = n; k.x = b.x; k.y = b.y; k.z = b.z; k.vx = b.vx; k.vy = b.vy; k.vz = b.vz;
  k.len = predictPath(match, b.pass && b.pass.kind === 'cross' ? Math.max(need, crossTicks(match)) : need, 1, FLIGHT);
  return k.len;
}

/** 크로스를 볼 길이: 땅에 닿을 때까지 (튄 뒤의 공은 튄 다음에 새로 본다). */
function crossTicks(match) {
  const b = match.ball;
  const g = pitchOf(match).gravity;
  const land = (b.vy + Math.sqrt(b.vy * b.vy + 2 * g * Math.max(0, b.y))) / g;
  return clamp(Math.ceil(land * 60) + 3, CROSS_MIN, CROSS_MAX);
}

/**
 * 공의 앞날을 싼 식으로 (포물선 + 바운스 한 번의 감속 + 구름 마찰). 벽은 자르기만 한다.
 * 정확한 예측(physics.predictPath)은 비싸서 공중 동작의 판단에만 쓴다.
 */
export function predictCheap(match) {
  const b = match.ball;
  const pitch = pitchOf(match);
  const g = pitch.gravity;
  const mu = pitch.ballFriction + BALANCE.pass.ground.dragDecel * (ballDrag(match) / BALANCE.ball.airDragStd);
  const r = BALANCE.ball.radius * (b.scale || 1);
  let x = b.x; let y = b.y; let z = b.z;
  let vx = b.vx; let vy = b.vy; let vz = b.vz;
  if (b.mode === 'owned' || b.mode === 'held') {
    const o = match.players[b.owner];
    vx = o.vx; vz = o.vz; vy = 0;
  } else if (b.mode === 'special' || b.mode === 'placed') { vx = 0; vy = 0; vz = 0; }
  const airborne = b.mode === 'free' && !b.grounded && y > r + 0.02;
  // 땅에 닿는 시각 (초)
  let tl = 0;
  if (airborne) tl = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y - r))) / g;
  const bounceKeep = 0.7;
  for (let k = 0; k < PRED_N; k++) {
    const t = (k * PRED_STEP) / 60;
    let px; let pz; let py;
    if (b.mode === 'owned' || b.mode === 'held') {
      px = x + vx * Math.min(t, 0.6); pz = z + vz * Math.min(t, 0.6); py = y;
    } else if (airborne && t < tl) {
      px = x + vx * t; pz = z + vz * t; py = y + vy * t - 0.5 * g * t * t;
    } else {
      const t0 = airborne ? tl : 0;
      const sx = airborne ? x + vx * tl : x;
      const sz = airborne ? z + vz * tl : z;
      const k0 = airborne ? bounceKeep : 1;
      const hvx = vx * k0; const hvz = vz * k0;
      const sp = Math.sqrt(hvx * hvx + hvz * hvz);
      const tr = t - t0;
      let s = 0;
      if (sp > 1e-6) {
        const tStop = sp / mu;
        const tt = Math.min(tr, tStop);
        s = (sp * tt - 0.5 * mu * tt * tt) / sp;
      }
      px = sx + hvx * s; pz = sz + hvz * s; py = r;
    }
    PX[k] = clamp(px, -L + 0.3, L - 0.3);
    PZ[k] = clamp(pz, -W + 0.3, W - 0.3);
    PY[k] = py;
  }
}

/** 선수의 대략적인 최고 빠르기 (스태미나 · 바닥). */
export function topSpeed(match, p) {
  const s = canSprint(p) ? p.d.sprintSpeed : p.d.runSpeed;
  return s * pitchOf(match).moveScale;
}

/** 지금 상태에서 다시 뛸 수 있을 때까지 남은 틱 (어림). */
export function busyTicks(p) {
  switch (p.state) {
    case 'idle': case 'move': return 0;
    case 'down': return Math.max(0, p.stateLen - p.stateTick) + BALANCE.combat.knockdown.getupTicks;
    case 'launched': return 60;
    case 'out': case 'emote': return 9999;
    default: return p.stateLen > 0 ? Math.max(0, p.stateLen - p.stateTick) : 20;
  }
}

/**
 * PRED 로 본 공 도착 시간(틱)과 그 자리 out{x, z}. 머리 위 공(1.6 m 넘음)은 닿지 못하는 것으로 본다.
 * 지평 안에 못 닿으면 마지막 자리까지의 시간.
 */
export function chaseEta(match, p, out) {
  const sp = topSpeed(match, p);
  const busy = Math.max(busyTicks(p), p.reacq || 0);
  const reach = 0.7;
  for (let k = 0; k < PRED_N; k++) {
    const t = k * PRED_STEP;
    if (PY[k] > 1.6) continue;
    const d = Math.max(0, dist(p.x, p.z, PX[k], PZ[k]) - reach);
    const need = busy + (d / sp) * 60 + 4;
    if (need <= t) { out.x = PX[k]; out.z = PZ[k]; return t; }
  }
  const k = PRED_N - 1;
  out.x = PX[k]; out.z = PZ[k];
  return busy + (dist(p.x, p.z, PX[k], PZ[k]) / sp) * 60 + 4 + PRED_STEP;
}
