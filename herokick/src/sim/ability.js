// src/sim/ability.js — 도전 모드의 기술: 누른 틱에 맞는지 보고, 움직이는 동안 등급을 정한다 (docs/SHOP_SPEC.md 4.3 · 9장). 담당 sim.
//# allFunctionsCalledOnLoad
//
// 지킬 것 (9.1):
//   1. 새 규칙은 모두 abOf(p) 로 시작한다. 영웅과 다른 모드의 선수에게는 두 칸이 없으므로 언제나 null 이고, 있던 줄이 그대로 돈다
//   2. 이 파일은 난수를 부르지 않는다. AI 가 쓰고 막는 주사위(rng.ai)는 ai/field.js 에 있고, 기술을 가진 선수가 공을 가졌을 때만 굴린다
//   3. 기술이 하나도 없는 경기에는 새 칸이 생기지 않는다. 하나라도 있으면(core.ab) 열 명이 같은 칸(AB_CORE)을 경기 앞에 갖는다: 선수의 모양이 하나로 남는다
// 수는 모두 data/abilities.js 에 있다.
//
// core.pl[i] 의 칸 (기술이 있는 경기에만)
//   abCd    성공한 뒤의 쿨다운. 이것이 도는 동안에도 보통 스핀은 나간다          abHT    단추의 이름표가 기술로 남아 있는 마지막 simTick
//   abSeen  이 선수가 마지막으로 당한 기술 · abSeenT 그 simTick (같은 기술은 1200틱 동안 덜 통한다)
//   abOn    아직 끝나지 않은 쓰임의 기술 id ('' 이면 없음) · abGr 지금까지의 등급 · abAt 시작한 simTick · abHum 사람이 썼는가
//   abRun   치고 달리기로 공을 쫓는 중 (0 이면 아님) · abFree 다시 잡은 공이 열려 있을 틱 · abFast 전력으로 달리며 찼는가

import { BALANCE } from '../data/index.js';
import { AB_LIMIT, AB_MOVE, abilityOf, atLevel } from '../data/abilities.js';
import { clamp, wrapAngle, hyp2 } from '../core/math.js';
import { emitAbility } from './events.js';
import { requestSlow, SLOW_TAG } from './time.js';
import { setState, stagger, isHittable } from './players.js';
import { ballFree, ballRadius, ballDrag, kickRollFraction } from './physics.js';
import { surfaceAt, pitchOf } from './hazards.js';
import { stickOf, aimDir, spendStamina, setVel, toFree } from './acthelp.js';

const PL = BALANCE.player;
const F = BALANCE.field;
const L = F.halfLength;
const W = F.halfWidth;
const SLIDE = BALANCE.combat.slide;
const RAD = Math.PI / 180;
const CONE = AB_MOVE.aim.coneDeg * RAD;
const TURN_MIN = AB_MOVE.turnDeg[0] * RAD;
const TURN_MAX = AB_MOVE.turnDeg[1] * RAD;
const TRICKS = ['ab_phantom', 'ab_step', 'ab_roulette', 'ab_burst'];
const SHOTS = ['ab_cannon', 'ab_banana', 'ab_knuckle', 'ab_long'];
const KEEP_UP = 45 * RAD;              // 가는 쪽과 스틱의 각은 이것을 넘지 않는다: 옆을 누른 사람은 옆으로 빠진다
const TURN_CAP = 90 * RAD;
const FLANK = 2.8;                     // 겨눈 상대가 아니어도 이 안에서 덤빈 수비는 함께 속는다 (m)
const LOST_NEAR = 1.9;                 // 치고 달리기의 이름표는 상대가 이만큼 붙으면 바로 내린다: 공을 멀리 차 놓을 자리가 아니다
const LANE = 1.1;                      // 치고 달리기의 '앞이 비었다' 의 반너비 (m)
const KICK_GAP = 0.9;                  // 치고 달리기에서 공이 발을 떠나는 자리 (몸 앞 m)
const CUT_RUN = 0.6;                   // 치고 달리기로 공을 얼마나 멀리 찰지 볼 때, 수비가 공으로 오는 빠르기 (제 달리기에 곱함): 온 힘으로 길목에 뛰어드는 수비는 읽지 못한다 (4.6 의 막는 법)
const CUT_REACH = 0.6;                 // 그 수비의 발이 닿는 거리 (m)
const POKE = 0.8;                      // 다시 잡아 아직 열려 있는 공을 찔러 뺏는 거리 (m)
const LEAD = 25;                       // 수비가 지금 달리던 대로 이만큼은 더 온다고 본다 (틱): 마주 달려오는 수비 앞에서는 단추가 바뀌지 않고, 바뀌었으면 공을 짧게 찬다
const RETAKE = [40, 32, 25, 18];       // 치고 달리기에서 공을 다시 잡는 틱: 앞의 것부터 보아 수비가 먼저 닿지 않는 가장 긴 것. 길이 좁으면 짧게 차 놓는다. 단계가 오르면 다시 잡은 뒤에도 더 빠르다
const HOLD = AB_MOVE.label.hold / 60;
const CHASE = 100;                     // 이만큼 지나도 못 잡으면 놓친 것 (틱)
const LEAN = 0.15;                     // 헛다리: 먼저 반대쪽으로 기우는 거리 (m)
const LEAN_T = 6;
const SHORT = 12;                      // 같은 기술을 두 번째 본 상대가 그래도 덤볐을 때의 짧은 휘청 (틱)

/** 기술이 있는 경기의 core.pl 에 붙는 칸 (players.makePlayerCore) */
export const AB_CORE = Object.freeze({ abCd: 0, abHT: -999, abSeen: '', abSeenT: -99999, abOn: '', abGr: '', abAt: -999, abHum: false, abRun: 0, abFree: 0, abFast: false });

/** AI 의 기억 (match.js 가 initAI 뒤에 붙인다. ai/field.js 가 쓴다): abAt 몸을 기울이기 시작한 때 · abGo 이 simTick 까지의 회피 누름이 기술이다 · abS 고른 쪽 · abWho 마주한 상대와 그 소유 · abAns 1 속음 2 읽음 · abBite 발을 뻗을지 이미 정한 기술의 시작 틱 */
export const AB_MIND = Object.freeze({ abAt: 0, abGo: -1, abS: 0, abT: 0, abWho: -1, abAns: 0, abBite: -1 });

/** 이 선수가 지금 쓸 수 있는 기술 { id: 단계 } | null. d.ab 은 제 것, d.abHand 는 사람이 움직이는 동안만 */
export const abOf = (p) => p.d.ab || (p.ctrl !== -1 && p.d.abHand) || null;

/** 이 선수의 기술 id 의 단계. 없으면 0 */
export function abLevel(p, id) {
  const ab = p.d.ab || (p.ctrl !== -1 && p.d.abHand);
  return ab ? ab[id] || 0 : 0;
}

/** 고른 드리블 기술의 id. 없으면 '' (갈래마다 하나뿐이다) */
export function trickOf(p) {
  const ab = abOf(p);
  if (!ab) return '';
  for (let i = 0; i < TRICKS.length; i++) if (ab[TRICKS[i]]) return TRICKS[i];
  return '';
}

// ── 맞는 때 (4.3 의 1) ─────────────────────────────────────────────────────────

const lying = (o) => o.state === 'down' || o.state === 'getup' || o.state === 'out' || o.state === 'launched';

/** 앞 range m · ±60° 안에서 가장 가까운 상대 (골키퍼와 누운 사람은 뺀다). 없으면 null */
function facingFoe(match, p) {
  let best = null; let bestD = AB_MOVE.aim.range;
  const base = (1 - p.team) * 5;
  for (let i = 0; i < 5; i++) {
    const o = match.players[base + i];
    if (o.isGK || lying(o)) continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    const d = hyp2(dx, dz);
    if (d > bestD || Math.abs(wrapAngle(Math.atan2(dx, dz) - p.yaw)) > CONE) continue;
    best = o; bestD = d;
  }
  return best;
}

function nearestFoe(match, p) {
  let best = null; let bestD = Infinity;
  const base = (1 - p.team) * 5;
  for (let i = 0; i < 5; i++) {
    const o = match.players[base + i];
    if (lying(o)) continue;
    const d = hyp2(o.x - p.x, o.z - p.z);
    if (d < bestD) { best = o; bestD = d; }
  }
  return best;
}

/** 치고 달리는 빠르기 (m/s) */
const burstTop = (match, p, A) => (p.cmd.sprint && !p.exhausted ? p.d.sprintSpeed : p.d.runSpeed) * A.runMul * surfaceAt(match, p.x, p.z).moveScale;
/** 찬 뒤 n 틱에 달리는 발 앞에 오려면 공이 굴러가야 할 거리 (m). 몸은 A.len 틱 동안 top 까지 빨라진다 (tickBurst) */
const burstRoll = (p, top, n) => (n * top - (top - Math.max(p.speed, 3)) * 2.7) / 60 + 0.7 - KICK_GAP;

/** 굴러가는 n 틱과 다시 잡은 공이 열려 있는 loose 틱 동안, 나보다 먼저 공에 발을 댈 수비가 있는가. 공은 처음에 빠르고 갈수록 느려지며, 잡은 뒤에는 몸과 함께 간다. a = 지금부터 이만큼 뒤에 찬다 (초) */
function laneCut(match, p, ux, uz, roll, n, loose, top, a) {
  const base = (1 - p.team) * 5;
  for (let i = 0; i < 5; i++) {
    const o = match.players[base + i];
    if (lying(o)) continue;
    const rx = o.x - p.x + (o.vx - p.vx) * a; const rz = o.z - p.z + (o.vz - p.vz) * a; const run = o.d.runSpeed * CUT_RUN;
    for (let t = 8; t <= n; t += 4) {
      const k = t / n; const s = KICK_GAP + roll * k * (1.52 - 0.52 * k); const h = Math.min(t, LEAD) / 60;
      if (hyp2(rx + o.vx * h - ux * s, rz + o.vz * h - uz * s) - CUT_REACH <= (run * t) / 60) return true;
    }
    const s = KICK_GAP + roll + (top * loose) / 60; const h = Math.min(n + loose, LEAD) / 60;
    if (hyp2(rx + o.vx * h - ux * s, rz + o.vz * h - uz * s) - POKE <= (run * (n + loose)) / 60) return true;
  }
  return false;
}

/** 치고 달릴 자리인가: 달리는 중이고, 곁 near m 가 비었고, 가는 쪽 ahead m 에 사람도 줄도 없고, 가장 짧게 찬 공에도 수비가 먼저 닿지 않는다. a = 모두 지금처럼 달렸을 때 a 초 뒤의 자리로 본다 */
function openAhead(match, p, a) {
  let ux = p.cmd.mx; let uz = p.cmd.mz; const m = hyp2(ux, uz);          // 틱마다 부르므로 stickOf 의 물건을 만들지 않는다
  if (!(m >= BALANCE.input.walkThreshold) || p.speed < p.d.runSpeed * 0.75) return false;
  ux /= m; uz /= m;
  const A = abilityOf('ab_burst'); const C = A.clear;
  if (Math.abs(p.x + p.vx * a + ux * C.ahead) > L - 1 || Math.abs(p.z + p.vz * a + uz * C.ahead) > W - 0.6) return false;
  const base = (1 - p.team) * 5;
  for (let i = 0; i < 5; i++) {
    const o = match.players[base + i];
    if (o.state === 'out') continue;
    const rx = o.x - p.x + (o.vx - p.vx) * a; const rz = o.z - p.z + (o.vz - p.vz) * a;
    if (hyp2(rx, rz) < C.near) return false;
    const along = rx * ux + rz * uz;
    if (along > 0 && along < C.ahead && Math.abs(rx * uz - rz * ux) < LANE) return false;
  }
  const top = burstTop(match, p, A); const n = RETAKE[RETAKE.length - 1];
  return !laneCut(match, p, ux, uz, burstRoll(p, top, n), n, atLevel(A.loose, Math.max(1, abLevel(p, 'ab_burst'))), top, a);
}

function fits(match, p, id) {
  if (id === 'ab_roulette') return true;
  if (id === 'ab_burst') return openAhead(match, p, 0);
  return !!facingFoe(match, p);
}

/**
 * 회피 단추의 이름표 (rules.hintFor 가 틱의 끝에 한 번 부른다) → 기술 id | ''. 맞는 순간 바로 뜨고, 지나가도 hold 틱은 그대로 둔다.
 * 사람의 누름은 이 이름표를 따른다(pickMove): 단추에 적힌 것이 그대로 나온다.
 */
export function abLabel(match, p) {
  const pl = match.core.pl[p.id];
  const id = trickOf(p);
  if (!id || pl.abCd > 0 || (p.state !== 'idle' && p.state !== 'move')) { pl.abHT = -999; return ''; }
  // 치고 달리기는 이름표가 머무는 동안 언제 눌러도 되는 자리에서만 새로 뜬다: 수비가 달려오면 20틱에 4 m 가 줄어든다
  if (fits(match, p, id) && (id !== 'ab_burst' || match.simTick < pl.abHT || openAhead(match, p, HOLD))) { pl.abHT = match.simTick + AB_MOVE.label.hold; return id; }
  if (match.simTick >= pl.abHT) return '';
  if (id === 'ab_burst') { const o = nearestFoe(match, p); if (o && hyp2(o.x - p.x, o.z - p.z) < LOST_NEAR) { pl.abHT = -999; return ''; } }
  return id;
}

/** 누른 틱에 드리블 기술이 맞는가 → startMove 에 넘길 것 { id, lv, v 겨눈 상대 } | null (보통 스핀) */
export function pickMove(match, p) {
  const id = trickOf(p);
  if (!id || !p.hasBall) return null;
  const pl = match.core.pl[p.id];
  if (pl.abCd > 0) return null;
  if (p.ctrl !== -1) { if (pl.abHT < match.simTick) return null; }                 // 사람: 지난 틱의 단추에 적혀 있던 것
  else if (match.teams[p.team].human >= 0 || !(p.ai && p.ai.abGo >= match.simTick) || !fits(match, p, id)) return null;       // AI: 몸을 기울여 보여 준 뒤에만(ai/field.aceTrick). 내 팀에서 AI 가 모는 선수는 쓰지 않는다 (4.9)
  const o = id === 'ab_burst' ? null : facingFoe(match, p) || (id === 'ab_roulette' ? nearestFoe(match, p) : null);
  return { id, lv: abOf(p)[id], v: o ? o.id : -1 };
}

// ── 쓰임의 기억과 사건 ────────────────────────────────────────────────────────

function begin(match, p, id, victim) {
  const pl = match.core.pl[p.id];
  if (pl.abOn) finish(match, p, false);
  pl.abOn = id; pl.abGr = ''; pl.abAt = match.simTick; pl.abHum = p.ctrl !== -1; pl.abRun = 0; pl.abFree = 0;
  emitAbility(match, p, id, 'start', { victim, hum: pl.abHum });
}

/** 한 번의 쓰임을 끝낸다 (end 사건). ok 는 4.8 의 성공 */
function finish(match, p, ok) {
  const pl = match.core.pl[p.id];
  const id = pl.abOn;
  pl.abOn = ''; pl.abRun = 0;
  emitAbility(match, p, id, 'end', { grade: pl.abGr, ok, hum: pl.abHum });
}

/** 효과가 그 자리에서 다 나는 기술(슛 · 가로채기 · 태클): 시작 · 효과 · 끝을 한 틱에 낸다 */
export function abOnce(match, p, id, victim, ok) {
  const hum = p.ctrl !== -1;
  emitAbility(match, p, id, 'start', { victim, hum });
  emitAbility(match, p, id, 'hit', { victim, hum });
  emitAbility(match, p, id, 'end', { victim, ok, hum });
}

/** 이어져야 성공인 패스(낚싯줄 · 떡메 헤딩 패스): 찬 틱에 시작과 효과를 내고, 끝은 stepAbility 가 공의 주인을 보고 낸다 */
export function abPass(match, p, id, victim) {
  begin(match, p, id, victim);
  emitAbility(match, p, id, 'hit', { victim, hum: match.core.pl[p.id].abHum });
}

/** 틱의 끝(step.js, 기술이 있는 경기에만): 맞아서 끊긴 움직임 · 다시 잡은 공 · 이어진 패스의 끝을 낸다 */
export function stepAbility(match) {
  const b = match.ball;
  for (let i = 0; i < 10; i++) {
    const pl = match.core.pl[i];
    if (!pl.abOn) continue;
    const p = match.players[i];
    const id = pl.abOn;
    if (match.phase !== 'play') { finish(match, p, p.state === 'spin' && (pl.abGr === 'perfect' || pl.abGr === 'good')); continue; }
    if (id === 'ab_through' || id === 'ab_head') {
      if (b.mode === 'free' && b.pass && b.pass.from === i && b.pass.tick === pl.abAt) continue;           // 아직 굴러가는 중
      const o = b.mode === 'owned' && b.owner >= 0 ? match.players[b.owner] : null;
      finish(match, p, !!o && o.team === p.team && o.id !== i);
    } else if (id === 'ab_burst') {
      if (p.state === 'spin' && p.act && p.act.ab === id) continue;
      if (p.hasBall) {
        b.exposed = Math.max(b.exposed, pl.abFree); p.protect = 0;
        const A = abilityOf(id); const lv = Math.max(1, abLevel(p, id));
        pl.abCd = atLevel(A.cd, lv); p.cdSpin = 0;
        finish(match, p, true);
      } else if (b.mode !== 'free' || b.lastTouch !== i || lying(p) || match.simTick - pl.abAt > CHASE) finish(match, p, false);
    } else if (!(p.state === 'spin' && p.act && p.act.ab)) finish(match, p, false);                            // 도는 중에 맞거나 멈췄다
  }
}

// ── 드리블 기술 (4.3 · 4.5) ───────────────────────────────────────────────────

/** 기울인 등 뒤로 다른 수비가 있거나 줄 밖이면 큰 값. 내리는 자리 (x, z), 겨눈 상대 v 는 빼고 본다 */
function landCost(match, p, x, z, v) {
  let cost = 0;
  if (Math.abs(z) > W - PL.radius - 0.4 || Math.abs(x) > L - PL.radius - 0.4) cost += 4;
  const base = (1 - p.team) * 5;
  for (let i = 0; i < 5; i++) {
    const o = match.players[base + i];
    if (o.id === v || lying(o)) continue;
    if (hyp2(o.x - x, o.z - z) < AB_MOVE.land) cost += 2;
  }
  return cost;
}

/** 빈 쪽: 다른 수비가 없고 줄을 넘지 않고 가운데에 가까운 쪽. 같으면 오른쪽 (−1) */
function freeSide(match, p, A, fx, fz, v) {
  const lx = p.x + fx * A.fwd - fz * A.side; const lz = p.z + fz * A.fwd + fx * A.side;
  const rx = p.x + fx * A.fwd + fz * A.side; const rz = p.z + fz * A.fwd - fx * A.side;
  const cl = landCost(match, p, lx, lz, v); const cr = landCost(match, p, rx, rz, v);
  if (cl !== cr) return cl < cr ? 1 : -1;
  return Math.abs(lz) < Math.abs(rz) - 0.3 ? 1 : -1;
}

const DIR = { x: 0, z: 0, s: 1 };

/** 가는 쪽 DIR.x · z 와 옆 DIR.s (+1 왼쪽, −1 오른쪽). 스틱이 상대의 옆을 가리키면 그쪽, 아니면 빈 쪽 (4.3 의 5) */
function aimMove(match, p, A, v) {
  const o = v >= 0 ? match.players[v] : null;
  const st = stickOf(p);
  let dx = Math.sin(p.yaw); let dz = Math.cos(p.yaw);
  if (o) { const d = hyp2(o.x - p.x, o.z - p.z); if (d > 0.05) { dx = (o.x - p.x) / d; dz = (o.z - p.z) / d; } } else if (st.m > 0) { dx = st.x / st.m; dz = st.z / st.m; }
  let s = 0; let turn = 0;
  if (st.m >= BALANCE.input.aimNeutral) {
    const ux = st.x / st.m; const uz = st.z / st.m;
    const ang = Math.atan2(dx * uz - dz * ux, dx * ux + dz * uz);                     // + 는 왼쪽
    const m = Math.abs(ang);
    if (m >= TURN_MIN && m <= TURN_MAX) s = ang > 0 ? 1 : -1;
    else s = freeSide(match, p, A, dx, dz, v);
    turn = Math.min(TURN_CAP, Math.max(0, m - KEEP_UP));
  } else s = freeSide(match, p, A, dx, dz, v);
  const c = Math.cos(turn); const n = Math.sin(turn) * s;
  DIR.x = dx * c - dz * n; DIR.z = dz * c + dx * n; DIR.s = s;
}

/** AI 가 미리 고르는 쪽 (+1 왼쪽, −1 오른쪽): 스틱을 상대에게 곧게 둔 것으로 본다 */
export function trickSide(match, p, id, o) {
  const dx = o.x - p.x; const dz = o.z - p.z; const d = hyp2(dx, dz) || 1;
  return freeSide(match, p, abilityOf(id), dx / d, dz / d, o.id);
}

/** AI 가 드리블 기술을 쓸 만한 때인가 → 겨눌 상대 | p(상대 없이 쓰는 치고 달리기) | null (4.9): 이미 덤비기 시작했거나 near m 안으로 closing m/s 넘게 달려온다 */
export function trickTarget(match, p, id, near, closing) {
  if (id === 'ab_burst') return openAhead(match, p, 0) ? p : null;
  const o = facingFoe(match, p);
  if (!o) return null;
  const dx = p.x - o.x; const dz = p.z - o.z; const d = hyp2(dx, dz) || 1;
  if (o.state === 'slide' || o.state === 'strike' || o.state === 'barge') return lunging(o, p, d) ? o : null;
  return d <= near && (o.vx * dx + o.vz * dz) / d >= closing ? o : null;
}

export function startMove(match, p, m) {
  const A = abilityOf(m.id);
  if (m.id === 'ab_burst') { startBurst(match, p, A, m.lv); return; }
  const b = match.ball;
  let sub;
  if (m.id === 'ab_roulette') {
    const a = aimDir(p);
    DIR.x = a.x; DIR.z = a.z;
    DIR.s = Math.sin(p.yaw) * a.z - Math.cos(p.yaw) * a.x > 0 ? 1 : -1;
  } else aimMove(match, p, A, m.v);
  sub = DIR.s > 0 ? 'L' : 'R';
  const dx = DIR.x; const dz = DIR.z; const sx = -dz * DIR.s; const sz = dx * DIR.s;
  const ox = b.x - p.x; const oz = b.z - p.z;
  setState(match, p, 'spin', {
    sub, len: A.len,
    act: {
      dx, dz, iStart: A.inv[0], iEnd: A.inv[1], perfect: false,
      ab: m.id, lv: m.lv, v: m.v, win: atLevel(A.win, m.lv), side: DIR.s, sx, sz, grade: 'plain', prev: 0,
      of: ox * dx + oz * dz, os: ox * sx + oz * sz,                                    // 누른 틱에 공이 있던 자리 (앞 · 옆): 거기서 미끄러지기 시작한다
      near: [99, 99, 99, 99, 99], at: [0, 0, 0, 0, 0], done: 0,
    },
  });
  p.cdSpin = AB_MOVE.plain.cd;
  match.core.pl[p.id].abCd = AB_MOVE.plain.cd;                                           // 실패하면 이대로: 보통 스핀과 같다. 성공하면 끝에서 고친다
  spendStamina(p, AB_MOVE.plain.stamina);
  begin(match, p, m.id, m.v);
  match.core.pl[p.id].abGr = 'plain';                                                   // 도중에 공을 잃어도 끝 사건의 등급은 '보통' 이다
}

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** t 틱까지 옆으로 간 거리 (m) */
function sideAt(A, id, t) {
  const n = A.len;
  if (id === 'ab_phantom') {
    const h = n / 2;                                                                    // 앞 절반에서 옆 걸음의 sideEarly
    return A.side * (t <= h ? A.sideEarly * (t / h) : A.sideEarly + (1 - A.sideEarly) * Math.min(1, (t - h) / h));
  }
  if (id === 'ab_step') {
    if (t <= LEAN_T) return -LEAN * ease(t / LEAN_T);                                 // 먼저 반대쪽으로 기울어 상대를 보낸다
    const u = Math.min(1, (t - LEAN_T) / (n - LEAN_T));
    return -LEAN + (A.side + LEAN) * u * (1.4 - 0.4 * u);
  }
  return 0;
}

export function tickMove(match, p) {
  const a = p.act;
  if (a.ab === 'ab_burst') { tickBurst(match, p, a); return; }
  const A = abilityOf(a.ab);
  const prev = a.prev; const now = Math.min(p.stateTick, A.len);
  const pl = match.core.pl[p.id];
  const yaw = Math.atan2(a.dx, a.dz);
  if (p.ts > 0) {
    const k = 60 / p.ts;
    const f = (A.fwd * (now - prev)) / A.len * k;
    const s = (sideAt(A, a.ab, now) - sideAt(A, a.ab, prev)) * k;
    p.vx = a.dx * f + a.sx * s; p.vz = a.dz * f + a.sz * s;
  }
  pl.tyaw = yaw; pl.turn = 0;
  if (a.ab === 'ab_roulette') p.yaw = wrapAngle(p.yaw + a.side * ((2 * Math.PI) / A.len) * p.ts);
  else { const w = wrapAngle(yaw - p.yaw); const m = 0.3 * p.ts; p.yaw = wrapAngle(p.yaw + clamp(w, -m, m)); }        // 몸은 가는 쪽을 본다. 도는 것은 룰렛뿐
  if (!p.hasBall) { a.done = 31; if (pl.abOn) finish(match, p, false); }               // 공을 잃었다: 몸은 하던 동작을 마치고, 기술은 여기서 끝난다
  if (a.done !== 31) judge(match, p, a, A, now);
  a.prev = now;
  if (p.stateTick >= p.stateLen) endMove(match, p, a, A, yaw);
}

/** 상대가 지금 덤비고 있는가: 슬라이딩 · 타격 · 어깨치기를 내 쪽으로, 또는 발이 닿을 거리로 제 발로 다가옴 */
function lunging(o, p, d) {
  const dx = p.x - o.x; const dz = p.z - o.z;
  const t = o.act;
  if (t && (o.state === 'slide' || o.state === 'strike' || o.state === 'barge')) {
    if (o.stateTick >= t.startup + t.active || (o.state === 'slide' && t.got !== 'none')) return false;
    const ax = o.state === 'strike' ? Math.sin(o.yaw) : t.dx; const az = o.state === 'strike' ? Math.cos(o.yaw) : t.dz;
    return ax * dx + az * dz > 0.25 * d;
  }
  return d <= AB_MOVE.lunge.reach && (o.vx * dx + o.vz * dz) / (d || 1) >= AB_MOVE.lunge.closing;
}

/** 등급 (4.3 의 3). 상대마다 한 번: win 안에 덤비면 완벽, 아니면 win 이 끝날 때 가까웠던 상대에게 좋음 */
function judge(match, p, a, A, now) {
  const base = (1 - p.team) * 5;
  const ring = A.ring || 0;
  for (let i = 0; i < 5; i++) {
    if (a.done & (1 << i)) continue;
    const o = match.players[base + i];
    if (o.isGK || lying(o)) { a.done |= 1 << i; continue; }
    const pl = match.core.pl[o.id];
    const again = pl.abSeen === a.ab && match.simTick - pl.abSeenT < AB_MOVE.again.ticks;
    const win = a.win - (again ? AB_MOVE.again.win : 0);
    const d = hyp2(o.x - p.x, o.z - p.z);
    if (d < a.near[i]) a.near[i] = d;
    const main = !ring && o.id === a.v;
    if (!(a.at[i] > 0) && now <= win && (main || d <= (ring || FLANK) || (ring && onWay(p, a, A, o, now) <= ring)) && lunging(o, p, d)) a.at[i] = Math.max(now, AB_MOVE.after);
    if (a.at[i] > 0) { if (now >= a.at[i]) { a.done |= 1 << i; score(match, p, a, A, o, again ? 'good' : 'perfect', true); } continue; }
    if (now < win) continue;
    a.done |= 1 << i;
    if (ring ? a.near[i] <= ring || onWay(p, a, A, o, now) <= ring : main && a.near[i] <= AB_MOVE.near) score(match, p, a, A, o, 'good', false);
  }
}

/** 드리블 기술의 손댈 수 없는 틱인가: 이때는 슬라이딩이 공도 따내지 못한다 (combat.slideBall) */
export const abGuard = (p) => p.state === 'spin' && p.inv && !!p.act && !!p.act.ab;

/** 룰렛이 앞으로 지나갈 길에서 o 까지의 거리 */
function onWay(p, a, A, o, now) {
  const left = (A.fwd * (A.len - now)) / A.len;
  const rx = o.x - p.x; const rz = o.z - p.z;
  const t = clamp(rx * a.dx + rz * a.dz, 0, left);
  return hyp2(rx - a.dx * t, rz - a.dz * t);
}

/** lunged: 덤비다가 속았다. 두 번째 보는 기술이라 '좋음' 이 되어도 덤빈 발은 헛나간다 (짧은 휘청): 좋음이라면서 공을 뺏기지 않게 */
function score(match, p, a, A, o, grade, lunged) {
  const pl = match.core.pl[o.id];
  const me = match.core.pl[p.id];
  pl.abSeen = a.ab; pl.abSeenT = match.simTick;
  if (lunged && isHittable(match, o) && o.grounded && o.state !== 'special') {
    // 달려들던 힘 그대로 두어 걸음 비틀거린다. 헛친 태클이 원래 묶여 있을 시간보다 일찍 풀리지는 않는다
    const stuck = o.state === 'slide' || o.state === 'barge' || o.state === 'strike' ? Math.min(40, o.stateLen - o.stateTick) : 0;
    if (o.state === 'slide') pl.slideLock = Math.max(pl.slideLock, stuck + SLIDE.whiffLockTicks);
    // 밀리는 쪽: 내가 빠지는 반대쪽. 곧게 지나가는 룰렛은 제가 서 있던 쪽 바깥으로 비켜나 길이 열린다
    const k = A.ring ? ((o.x - p.x) * a.sx + (o.z - p.z) * a.sz > 0.12 ? 2.6 : -2.6) : -1.4;
    const n = grade === 'perfect' ? A.stagger || AB_MOVE.perfect.stagger : SHORT;
    stagger(match, o, { ticks: Math.max(n, Math.round(stuck)), kx: o.vx * 0.5 + a.sx * k, kz: o.vz * 0.5 + a.sz * k, by: p.id, sub: 'stumble', from: 'front' });
  }
  if (grade === 'perfect') {
    const P = AB_MOVE.perfect;
    pl.beatenT = Math.max(pl.beatenT, P.beaten);
    p.burst = Math.max(p.burst, P.run);
    if (p.hasBall) p.protect = Math.max(p.protect, P.guard);
    const S = AB_MOVE.slow; const core = match.core;
    if (!a.perfect && (p.ctrl !== -1 || o.ctrl !== -1) && match.simTick - core.abSlowAt >= S.gap && !dodging(match)) {
      core.abSlowAt = match.simTick;
      requestSlow(match, S.scale, S.ticks, SLOW_TAG.ability, p.id);
    }
  } else {
    const G = AB_MOVE.good;
    pl.beatenT = Math.max(pl.beatenT, G.beaten);
    if (!(pl.slow2T > 0) || pl.slow2 >= G.slowMul) { pl.slow2T = Math.max(pl.slow2T, G.slowTicks); pl.slow2 = G.slowMul; }
  }
  if (grade === 'perfect' || a.grade === 'plain') a.grade = grade;
  me.abGr = a.grade;
  emitAbility(match, p, a.ab, 'hit', { victim: o.id, grade, hum: me.abHum });
}

/** 절묘한 회피의 느린 장면이 걸려 있거나 이 틱에 막 걸렸는가: 한 순간에 느린 장면은 하나 */
function dodging(match) {
  const s = match.time.slows; const q = match.core.req.slows;
  for (let i = 0; i < s.length; i++) if (s[i].tag === SLOW_TAG.dodge) return true;
  for (let i = 0; i < q.length; i++) if (q[i].tag === SLOW_TAG.dodge) return true;
  return false;
}

function endMove(match, p, a, A, yaw) {
  const pl = match.core.pl[p.id];
  const g = a.grade;
  const won = g !== 'plain' && p.hasBall;
  p.yaw = yaw; pl.tyaw = yaw;
  pl.abGr = g;
  if (p.hasBall) {
    const open = g === 'plain' ? AB_MOVE.plain.open : atLevel(A.open[g], a.lv);
    match.ball.exposed = Math.max(match.ball.exposed, open);
    p.protect = g === 'perfect' ? Math.max(p.protect, AB_MOVE.perfect.guard) : 0;
  }
  if (won) { pl.abCd = atLevel(A.cd, a.lv); p.cdSpin = 0; }
  if (g === 'perfect') p.burst = Math.max(p.burst, AB_MOVE.perfect.run);
  toFree(match, p);
  if (pl.abOn) finish(match, p, won);
}

// 공의 길: 몸에 대한 앞 · 옆 (m). 몸보다 먼저 다른 발로 가서 거기서 기다린다
/** 공을 정해진 길로 옮겼으면 true. 길이 없는 기술이면 false 이고 physics.js 의 있던 줄이 돈다 */
export function movePath(p, b, dt) {
  const a = p.act;
  if (a.ab === 'ab_burst') return false;
  const A = abilityOf(a.ab);
  const t = Math.min(p.stateTick, A.len);
  let of = 0.5; let os = 0;
  if (a.ab === 'ab_phantom') {
    const B = A.ball; const s = sideAt(A, a.ab, t);
    const u = ease((t - B.from + 1) / (B.to - B.from + 1));
    const e = B.side - sideAt(A, a.ab, B.to);                                            // 다른 발에 닿은 틱에 몸보다 앞서 있는 옆 거리
    os = t <= B.to ? a.os + (B.side - a.os) * u - s : e + (0.1 - e) * ease((t - B.to) / 5);
  } else if (a.ab === 'ab_step') {
    const s = sideAt(A, a.ab, t);
    os = t <= 7 ? a.os * (1 - ease(t / 4)) - s : -sideAt(A, a.ab, 7) + (0.1 + sideAt(A, a.ab, 7)) * ease((t - 7) / 5);        // 발이 공 위를 도는 동안 공은 곧게 간다
  } else {
    of = 0.5 - 0.35 * Math.sin((Math.PI * t) / A.len);                                   // 룰렛: 발바닥 밑으로 끌어 놓고 돈다
    os = a.os * (1 - ease(t / 6));
  }
  if (t < 5) of = a.of + (of - a.of) * ease(t / 5);
  const r = ballRadius(b);
  const x = clamp(p.x + a.dx * of + a.sx * os, -(L - 2 * r), L - 2 * r);
  const z = clamp(p.z + a.dz * of + a.sz * os, -(W - 2 * r), W - 2 * r);
  b.vx = (x - b.x) / dt; b.vz = (z - b.z) / dt;
  b.x = x; b.z = z;
  return true;
}

// ── 치고 달리기 ───────────────────────────────────────────────────────────────

/** 땅볼이 v0 로 떠나 n 틱 동안 가는 거리: 미끄럼(slideDecel) → 구름(ballFriction), 공기저항은 같은 크기의 감속으로 */
function rollFor(v0, n, a1, mu, skid) {
  let v = v0; let s = 0; const dt = 1 / 60;
  for (let i = 0; i < n; i++) { v = Math.max(0, v - (i * dt < skid ? a1 : mu) * dt); s += v * dt; }
  return s;
}

function startBurst(match, p, A, lv) {
  const st = stickOf(p);
  const ux = st.m > 0 ? st.x / st.m : Math.sin(p.yaw); const uz = st.m > 0 ? st.z / st.m : Math.cos(p.yaw);
  const b = match.ball;
  const top = burstTop(match, p, A);
  const pl = match.core.pl[p.id];
  setState(match, p, 'spin', { sub: 'R', len: A.len, act: { dx: ux, dz: uz, iStart: 99, iEnd: 0, perfect: false, ab: 'ab_burst', lv, v: -1, v0: Math.max(p.speed, 3), top, grade: '' } });
  p.cdSpin = AB_MOVE.plain.cd; pl.abCd = AB_MOVE.plain.cd;
  spendStamina(p, AB_MOVE.plain.stamina);
  begin(match, p, 'ab_burst', -1);
  pl.abRun = CHASE; pl.abFree = atLevel(A.loose, lv); pl.abFast = p.cmd.sprint && !p.exhausted;
  p.burst = Math.max(p.burst, atLevel(A.run, lv));
  // 공은 n 틱 뒤에 달리는 발 앞에 오게 찬다: 그동안은 누구의 것도 아니다. 길이 넓으면 적어도 push m 는 굴러간다
  const x0 = clamp(p.x + ux * KICK_GAP, -(L - 0.5), L - 0.5); const z0 = clamp(p.z + uz * KICK_GAP, -(W - 0.5), W - 0.5);
  let n = RETAKE[0]; let want = Math.max(A.push, burstRoll(p, top, n));
  for (let i = 1; i < RETAKE.length && laneCut(match, p, ux, uz, want, n, pl.abFree, top, 0); i++) { n = RETAKE[i]; want = burstRoll(p, top, n); }
  const pitch = pitchOf(match);
  const drag = BALANCE.pass.ground.dragDecel * (ballDrag(match) / BALANCE.ball.airDragStd);
  const a1 = surfaceAt(match, p.x, p.z).slideDecel + drag; const mu = pitch.ballFriction + drag;
  let lo = 2; let hi = 26;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (rollFor(mid, n, a1, mu, BALANCE.ball.kickRoll.skidSec) < want) lo = mid; else hi = mid; }
  const f = kickRollFraction(match, x0, z0, hi); const r = ballRadius(b);
  ballFree(match, { x: x0, y: r, z: z0, vx: ux * hi, vy: 0, vz: uz * hi, wx: ((uz * hi) / r) * f, wy: 0, wz: ((-ux * hi) / r) * f }, p.id);
  p.reacq = Math.max(p.reacq, 12);
  emitAbility(match, p, 'ab_burst', 'hit', { hum: pl.abHum });
}

function tickBurst(match, p, a) {
  const v = Math.min(a.top, a.v0 + (a.top - a.v0) * Math.min(1, p.stateTick / 7));
  setVel(p, a.dx, a.dz, v);
  const pl = match.core.pl[p.id];
  pl.tyaw = Math.atan2(a.dx, a.dz); pl.turn = PL.turn.sprint;
  const w = wrapAngle(pl.tyaw - p.yaw); const m = 0.3 * p.ts; p.yaw = wrapAngle(p.yaw + clamp(w, -m, m));
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

/** 치고 달리기로 제 공을 쫓는 중인가: 이때의 패스 · 슛 단추는 다시 잡을 때의 것이다 (타격 · 태클이 아니다) */
export const abChasing = (match, p) => match.core.pl[p.id].abRun > 0 && match.ball.mode === 'free' && match.ball.lastTouch === p.id;

/** 쫓는 동안의 달리기 (drive 바로 앞): 공은 찬 순간의 빠르기에 맞춰 굴러가므로, 스틱을 밀고 있으면 달리기 단추를 놓아도 그 빠르기를 지킨다 */
export function chaseRun(match, p) {
  if (match.core.pl[p.id].abFast && abChasing(match, p) && hyp2(p.cmd.mx, p.cmd.mz) >= BALANCE.input.walkThreshold) p.cmd.sprint = true;
}

/** 치고 달리는 동료의 공은 다른 동료가 잡지도 막지도 않는다: 공을 쫓는 선수의 id | −1 (actions 의 capture · bodies 가 한 번씩 묻는다) */
export function chaserOf(match) {
  const id = match.ball.lastTouch;
  return id >= 0 && match.core.pl[id].abRun > 0 ? id : -1;
}

// ── 슛 (4.5) ──────────────────────────────────────────────────────────────────

const SHAKE = 2.5;                     // 춤추는 무회전: 보통 무회전보다 크게 흔들린다. 옆으로 0.3 m 쯤 나갔다 돌아오므로 25 m 떨어진 카메라에서도 춤이 보인다

/** 슛에 곱할 것 { id, speed, spin, error, read, thru, keep, shake 0 이면 그대로, near 무회전을 겨누는 폭 (range.js knuckleWide, null 이면 보통) } | null. shot = { style, band, dist } (찬 틱의 종류 · 단계 · 골문까지의 m) */
export function shotMods(match, p, shot) {
  const ab = abOf(p);
  if (!ab) return null;
  for (let i = 0; i < SHOTS.length; i++) {
    const id = SHOTS[i]; const lv = ab[id];
    if (!lv) continue;
    const A = abilityOf(id);
    const gold = shot.band === 'perfect';
    const M = { id, speed: 1, spin: 1, error: 1, read: 0, thru: 0, keep: 0, shake: 0, near: null, steady: false };
    if (id === 'ab_cannon') {
      if ((!gold && shot.band !== 'full' && shot.band !== 'over') || shot.style === 'chip') return null;       // '가득' 은 금색을 지나 끝까지 모은 것도 포함한다
      M.speed = atLevel(A.speed, lv);
      if (gold) { M.thru = A.thru; M.keep = atLevel(A.keep, lv); }
    } else if (id === 'ab_banana') {
      if (shot.style !== 'curl') return null;
      M.speed = atLevel(A.speed, lv); M.spin = atLevel(A.spin, lv);
    } else if (id === 'ab_knuckle') {
      if (!gold || shot.style !== 'knuckle' || shot.dist < A.from) return null;
      M.read = atLevel(A.read, lv); M.shake = SHAKE; M.near = A.near;
    } else {
      if (shot.dist < A.from) return null;
      M.speed = atLevel(A.speed, lv); M.error = atLevel(A.error, lv); M.read = atLevel(A.read, lv); M.steady = true;       // 멀다는 까닭만으로는 빗나가지 않는다 (shoot.js 의 missShape)
    }
    M.speed = Math.min(M.speed, AB_LIMIT.speed); M.read = Math.min(M.read, AB_LIMIT.read);
    return M;
  }
  return null;
}
