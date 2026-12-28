// src/sim/ai/team.js — 팀의 모양과 역할 나누기 (GDD 11.1 · 11.2 · 11.4, GAMEPLAY_SPEC §5.1 – 5.5 · 5.8 · 5.9).
//# allFunctionsCalledOnLoad
//
// 틱마다 두 팀을 한 번씩 읽어 필드 선수마다 역할(ROLE)과 가야 할 자리(TX · TZ), 도착 반경 · 걷기 · 스프린트 거리를 정한다.
//   우리 공   공 가진 선수(CARRY) · 남는 수비(OUTLET: DF, DF 가 공을 가지면 MF — 공 8 m 뒤, x' 4 를 넘지 않는다) ·
//             받아 주기(SUPPORT: MF 먼저, 0.5초 뒤 공 자리에서 8–11 m 의 앞 대각선, 앞이 막히면 옆 · 뒤 대각선, 15틱마다) ·
//             상자 안 달리기(BOX: 공이 측면 깊은 곳(x' ≥ 6, |z| ≥ 6.5) 이거나 x' ≥ 12 — 가까운 골대 · 먼 골대 · 상자 앞) ·
//             뒷공간 침투(RUN: 가운데 3분의 1 의 빈 공 가진 선수 — 먼 쪽 공격수가 마지막 수비 + 3 m 까지 90틱) · 나머지는 공격 대형(FORM).
//             사람 팀에서는 남는 하나가 둘째 받아 주기(SUPPORT, OFFER-2 — PLAY3 2.2). 크로스를 찬 뒤에는 공이 끝날 때까지 상자 배정을 바꾸지 않는다
//   상대 공   압박(PRESS: 닿는 시간 1순위, 골문 쪽에서 바깥으로 몰기 · 덫에서만 어려움 · 전설 둘) · 안쪽 커버(COVER: 4–6 m 뒤 가운데로) ·
//             상자 지키기(LAST: 공이 우리 3분의 1 이면 가장 깊은 선수) · 위험도 순 대인(MARK) · 공 5 m 안에는 압박 · 커버만 (뭉침 상한).
//             상대가 공을 두고 가만히 서 있으면(press.idle) 압박이 붙고, 더 길면 둘째도 붙는다 (PLAY3 2.10)
//   흐른 공   가장 먼저 닿는 하나가 쫓고(CHASE, 우리 패스면 받는 선수 RECEIVE), 우리 3분의 1 에서 상대가 먼저면 둘째가 골문 쪽(SECOND).
//             상대 크로스는 도착점에 가장 먼저 닿는 수비가 머리로(AIR). 우리 패스 · 크로스가 날아가는 동안은 받는 선수를 중심으로 공격 역할.
// 결과는 모듈의 형식 배열에 둔다 — 같은 틱 안에서만 쓰는 임시 값이다. 틱을 넘는 기억(받아 주기 자리 · 상자 배정 · 침투 · 대인 짝 ·
// 소유 번호)은 teams[t].ai · players[i].ai 에만 둔다 (8.3절: 직렬화 · 되감기에서 같게 이어진다).

import { clamp } from '../../core/math.js';
import { AI, L, W, ROLE, PLAN, dirOf, chaseEta, dist, topSpeed, busyTicks, rnd } from './util.js';
import { pitchOf } from '../hazards.js';
import { fieldBox, midX, wideZ } from '../../data/fieldmap.js';

const FORM = AI.formation;
const FA = FORM.attack;
const FD = FORM.defend;
const MV = AI.move;
const SUP = AI.support;
const BOX = AI.box;
const RUN = AI.run;
const S2 = AI.support2;
const IDLE = AI.press.idle;
const DEF = AI.defend;
const THIRD = L / 3;               // 7.33: 팀 좌표에서 3분의 1 의 경계
const AREA_X = L - 7;              // 15: 골 구역의 앞 (팀 좌표 |x'|)
const OUT_X = L - 0.8;
const OUT_Z = W - 0.8;

/** 필드 선수 id 마다의 결과 (틱마다 다시 채운다). */
export const ROLE_OF = new Uint8Array(10);
export const TX = new Float64Array(10);
export const TZ = new Float64Array(10);
export const ARR = new Float64Array(10);
export const SPR = new Float64Array(10);
export const WALK = new Float64Array(10);
export const ETA = new Float64Array(10);
export const EX = new Float64Array(10);
export const EZ = new Float64Array(10);
/** 선수마다 가장 가까운 상대(골키퍼 포함)까지의 거리 (prepTeams 가 틱마다). */
export const NOPP = new Float64Array(10);
/** 대인 · 압박의 대상 선수 id (없으면 −1). */
export const TARGET = new Int8Array(10);

function makeCtx(t) {
  return {
    team: t, dir: dirOf(t),
    owner: -1, ours: false, theirs: false, loose: true, attack: false,
    carrier: -1, chaser: -1, receiver: -1, gkTakes: false, boxOn: false,
    bestEta: 0, oppEta: 0, threat: 0,
  };
}
export const CTX = [makeCtx(0), makeCtx(1)];

const SPOT = { x: 0, z: 0 };
const SIDE_ANG = [1.31, 1.92];     // 75° – 110°
const S2_OUTLET = 0.6;             // 둘째 받아 주기의 방위가 남는 선수와 이만큼(34°) 안이면 감점
const S2_NEAR = 5;                 // 첫째 받아 주기의 자리와 이만큼(m) 안이면 감점
const S2_KEEP = 3;                 // 먼저 고른 자리와 이만큼(m) 안이면 덤
const EP = { x: 0, z: 0 };
const U = { x: 0, z: 0 };

/** teams[t].ai 의 기억 (initAI 가 부른다). 모두 수 — JSON 그대로. */
export function initTeamMemory(T) {
  T.ai = {
    n: 0,                 // 팀 0 의 것만 thinkAI 의 틱 세기로 쓴다 (match.tick 은 headless 와 다르므로 쓰지 않는다)
    poss: 0, had: 0, possN: -999,      // 소유 번호 (필살 슛은 한 번의 소유에 한 번) · 그 소유가 시작된 틱
    lgP: -1, xcP: -1, xcBy: -1,                                   // 중거리 슛을 굴린 소유 · 크로스를 올린 소유와 선수 (POLISH_SPEC 3.3)
    dfPoss: -1, dfT: 0,   // 필살 수비: 마지막으로 굴린 상대 소유 번호 · 다음에 굴릴 수 있는 틱 (field.defenseSpecial)
    supId: -1, supC: -1, supAt: -999, supX: 0, supZ: 0,           // 받아 주기 자리
    s2Id: -1, s2C: -1, s2At: -999, s2X: 0, s2Z: 0,                // 둘째 받아 주기 자리 (PLAY3 2.2)
    idC: -1, idT: 0,                                              // 우리 선수가 공을 두고 가만히 선 틱 (PLAY3 2.10 — 상대의 압박이 읽는다)
    runId: -1, runAt: -999, runZ: 0, runCd: 0,                    // 뒷공간 침투
    bxOn: 0, bxSide: 1, bxC: -1, bxAt: -999, bxPoss: -1, bxN: -1, bxF: -1, bxE: -1,   // 상자 안 달리기 배정
    bxCr: -999,           // 우리 크로스가 마지막으로 날고 있던 틱 (공이 끝날 때까지 상자 배정을 지킨다)
    jNx: 0, jNz: 0, jFx: 0, jFz: 0, jEx: 0, jEz: 0,
    humSlack: 0,          // 사람이 1순위인데 압박하지 않은 틱 (§5.8)
    humLoose: 0,          // 사람이 1순위인데 흐른 공으로 가지 않은 틱 (다가가면 줄어든다)
    mkAt: -999,           // 대인 짝을 마지막으로 맞춘 틱
    prId: -1, prC: -1,    // 지난 틱의 압박 선수 · 그때 공 가진 상대 (압박 이력: 비슷하면 바꾸지 않는다)
    lastId: -1,           // 지난 틱의 상자 지키기(LAST)
  };
}

// ── 공용 ───────────────────────────────────────────────────────────────────────

const isField = (p) => !p.isGK && p.state !== 'out';
const lying = (p) => p.state === 'down' || p.state === 'getup' || p.state === 'launched' || p.state === 'out';

/** 틱의 처음: 선수마다 가장 가까운 상대까지 (team · field 가 여러 번 묻는다). */
export function prepTeams(match) {
  const P = match.players;
  for (let i = 0; i < 10; i++) {
    const p = P[i];
    let best = 1e9;
    for (let j = 0; j < 10; j++) {
      const o = P[j];
      if (o.team === p.team || o.state === 'out') continue;
      const dx = o.x - p.x; const dz = o.z - p.z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    NOPP[i] = Math.sqrt(best);
  }
}

function nearestOppDist(match, team, x, z) {
  let best = 1e9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out') continue;
    const dx = o.x - x; const dz = o.z - z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** (x0,z0) → (x1,z1) 땅볼 길 옆 half m 안에 서 있는 상대가 있는가 (누운 선수 제외). */
function laneBusy(match, team, x0, z0, x1, z1, half) {
  const dx = x1 - x0; const dz = z1 - z0;
  const len = Math.sqrt(dx * dx + dz * dz) || 1e-6;
  const ux = dx / len; const uz = dz / len;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || lying(o)) continue;
    const rx = o.x - x0; const rz = o.z - z0;
    const along = rx * ux + rz * uz;
    if (along < 0.5 || along > len - 0.5) continue;
    if (Math.abs(rx * uz - rz * ux) <= half) return true;
  }
  return false;
}

/** 골문 쪽 단위 벡터 (from → 우리 골문 가운데). 거리를 돌려준다. */
function toOwnGoal(C, x, z, out) {
  const gx = -L * C.dir;
  const dx = gx - x; const dz = -z;
  const d = Math.sqrt(dx * dx + dz * dz) || 1e-6;
  out.x = dx / d; out.z = dz / d;
  return d;
}

function setRole(p, role, x, z, mv, target = -1) {
  const i = p.id;
  ROLE_OF[i] = role;
  TX[i] = clamp(x, -OUT_X, OUT_X);
  TZ[i] = clamp(z, -OUT_Z, OUT_Z);
  ARR[i] = mv[0]; WALK[i] = mv[1]; SPR[i] = mv[2];
  TARGET[i] = target;
}

/** 공을 잃은 뒤의 되돌아 뛰기 (§5.5): 수비 자리보다 위쪽으로 recovery m 넘게 나가 있으면 거리와 상관없이 스프린트. */
/** 흐른 공을 쫓는 하나: 상대가 chaseContest 틱 안으로 따라붙으면 스프린트, 넉넉하면 chaseCalm m 부터만 (§5.5). */
function setChase(q, C) {
  setRole(q, ROLE.CHASE, EX[q.id], EZ[q.id], MV.chase);
  if (C.oppEta > C.bestEta + MV.chaseContest) SPR[q.id] = MV.chaseCalm;
}

function recoveryRun(p, dir, far = MV.recovery) {
  const i = p.id;
  if ((p.x - TX[i]) * dir > far) { SPR[i] = 0; WALK[i] = 0; }
}

// ── 대형 (§5.1) ────────────────────────────────────────────────────────────────

/** 국면별 기준 위치 (월드 좌표를 out 에). attack = 우리 공. 이름 · 인자는 예전 그대로 (realism_probe 가 쓴다). */
export function formSpot(p, bx, bz, attack, out) {
  const dir = dirOf(p.team);
  const bxr = bx * dir;
  const bzr = bz * dir;
  let x; let z;
  if (attack) {
    const r = FA[p.slot];
    if (!r) { out.x = p.x; out.z = p.z; return out; }
    if (p.slot === 'DF' || p.slot === 'MF') {
      x = clamp(bxr - r.behind, r.xMin, r.xMax);
      z = clamp(r.zFollow * bzr, -r.zMax, r.zMax);
    } else {
      x = clamp(bxr + r.ahead, r.xMin, r.xMax);
      // 먼 쪽 날개: 공이 반대쪽 측면 깊은 곳이면 먼 골대 쪽으로 좁혀 들어온다
      const far = bzr * r.zWide < 0 && Math.abs(bzr) >= FA.tuckBallZ && bxr > FA.tuckFromX;
      z = far ? r.zTuck : r.zWide;
    }
  } else {
    const r = FD[p.slot];
    if (!r) { out.x = p.x; out.z = p.z; return out; }
    x = clamp(bxr - r.behind, r.xMin, r.xMax);
    z = clamp(r.zBase + FD.zFollow * bzr, -r.zMax, r.zMax);
  }
  x = clamp(x, -L + 2, L - 1.5);
  out.x = x * dir;
  out.z = z * dir;
  return out;
}

function setForm(p, bx, bz, attack) {
  formSpot(p, bx, bz, attack, SPOT);
  setRole(p, ROLE.FORM, SPOT.x, SPOT.z, attack ? MV.formAtt : MV.form);
  if (!attack) recoveryRun(p, dirOf(p.team));
}

// ── 도착 시간 ──────────────────────────────────────────────────────────────────

/** 주인 없는 공에 대해 모든 필드 선수의 도착 시간 · 자리 (PRED 가 이미 채워져 있어야 한다). */
export function computeEtas(match) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'out') { ETA[p.id] = 9999; continue; }
    ETA[p.id] = chaseEta(match, p, EP);
    EX[p.id] = EP.x;
    EZ[p.id] = EP.z;
  }
}

// ── 팀 읽기 ────────────────────────────────────────────────────────────────────

function readBall(match, C, T) {
  const b = match.ball;
  const t = C.team;
  const owner = (b.mode === 'owned' || b.mode === 'held') ? b.owner : -1;
  C.owner = owner;
  C.ours = owner >= 0 && match.players[owner].team === t;
  C.theirs = owner >= 0 && !C.ours;
  C.loose = owner < 0;
  C.carrier = owner;
  if (C.ours) C.attack = true;
  else if (C.theirs) C.attack = false;
  else if (b.mode === 'special' && b.sp) C.attack = b.sp.by >= 0 && match.players[b.sp.by].team === t;
  else C.attack = b.lastTouchTeam === t;
  // 소유 번호: 상대(또는 처음)에서 우리에게 넘어온 순간마다 하나 (같은 편끼리의 패스는 같은 소유)
  if (C.ours && !T.ai.had) { T.ai.poss += 1; T.ai.possN = match.teams[0].ai.n; }
  if (C.ours) T.ai.had = 1;
  else if (C.theirs) T.ai.had = 0;
  if (!C.loose) T.ai.humLoose = 0;
}

/** 우리 선수가 공을 두고 가만히 선 틱을 센다 (PLAY3 2.10): 빠르기 ≤ IDLE.slow 면 늘고 > IDLE.reset 이면 0. 골키퍼와 슛을 모으거나 차는 중에는 멈춘다. */
function countIdle(match, C, T) {
  const c = match.players[C.carrier];
  const mem = T.ai;
  if (mem.idC !== c.id) { mem.idC = c.id; mem.idT = 0; }
  if (c.isGK || c.state === 'charge' || c.state === 'kick') return;
  if (c.speed <= IDLE.slow) mem.idT += 1; else if (c.speed > IDLE.reset) mem.idT = 0;
}

/** 공 가진 선수 c 가 가만히 선 틱 (countIdle 이 센 것). */
export function idleTicks(match, c) {
  const A = match.teams[c.team].ai;
  return A.idC === c.id ? A.idT : 0;
}

/** 팀의 슬롯별 선수 (DF · MF · FW1 · FW2). 없으면 null. */
function bySlot(match, team, slot) {
  for (let i = team * 5; i < team * 5 + 5; i++) if (match.players[i].slot === slot) return match.players[i];
  return null;
}

// ── 공격 (§5.2) ────────────────────────────────────────────────────────────────

/** 받아 주기 자리: 공 가진 선수의 predictSec 뒤 자리에서 dist m · 앞 대각선(앞이 막히면 옆 · 뒤 대각선), 빈 곳 · 열린 길 · 동료와 띄움. */
function supportSpot(match, C, T, c, q, n, D) {
  const mem = T.ai;
  if (mem.supId === q.id && mem.supC === c.id && n - mem.supAt < SUP.refreshTicks) return;
  mem.supId = q.id; mem.supC = c.id; mem.supAt = n;
  const dir = C.dir;
  const team = C.team;
  const px = clamp(c.x + c.vx * SUP.predictSec, -L + 2, L - 2);
  const pz = clamp(c.z + c.vz * SUP.predictSec, -W + 1.5, W - 1.5);
  let front = false;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out') continue;
    if ((o.x - c.x) * dir > 0 && dist(o.x, o.z, c.x, c.z) < SUP.frontPress) { front = true; break; }
  }
  // 우리 3분의 1 에서는 뒤 대각선 대신 옆 (골문 앞으로 돌려주지 않게)
  // 공격수가 가운데 · 공격 3분의 1 에서 몰면 MF 는 그 뒤 대각선(under)에서 받쳐 준다 — 돌려받을 길이자 남는 수비 (§5.2 · R8)
  const SD = D.play && D.play.support ? D.play.support : SUP.dist;        // 짧은 패스의 색깔은 가까이 와서 받는다 (POLISH_SPEC 3.5)
  const gap = Math.min(SUP.minSpacing, SD[0] - 0.5);
  const under = q.slot === 'MF' && c.slot !== 'DF' && c.slot !== 'MF' && c.x * dir > -THIRD;
  const A = front ? (c.x * dir < -THIRD ? SIDE_ANG : SUP.recycle) : under ? SUP.under : SUP.fwd;
  let best = -1e9;
  for (let ia = 0; ia < 3; ia++) {
    const ang = A[0] + ((A[1] - A[0]) * ia) / 2;
    const ca = Math.cos(ang); const sa = Math.sin(ang);
    for (let id = 0; id < 3; id++) {
      const d = SD[0] + ((SD[1] - SD[0]) * id) / 2;
      for (let s = -1; s <= 1; s += 2) {
        let x = px + ca * d * dir;
        let z = pz + s * sa * d;
        let sc = 0;
        if (Math.abs(x) > L - 2) { sc -= 1.5; x = clamp(x, -L + 2, L - 2); }
        if (Math.abs(z) > W - 1.5) { sc -= 1.5; z = clamp(z, -W + 1.5, W - 1.5); }
        sc += Math.min(nearestOppDist(match, team, x, z), 6) - 0.08 * dist(q.x, q.z, x, z) + 0.08 * Math.abs(z);
        if (laneBusy(match, team, c.x, c.z, x, z, 1.0)) sc -= 2;
        if (dist(c.x, c.z, x, z) < gap) sc -= 3;
        for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const m = l_[i_];
          if (m.team !== team || m === c || m === q || !isField(m)) continue;
          if (dist(m.x, m.z, x, z) < SUP.mateSpacing) sc -= 2;
        }
        if (sc > best) { best = sc; mem.supX = x; mem.supZ = z; }
      }
    }
  }
}

/**
 * 둘째 받아 주기 (PLAY3 2.2, OFFER-2 — 사람 팀에만): 공 가진 선수의 0.5초 뒤 자리에서 방위 S2.bearings 개 × S2.dist m 의 후보 가운데, 상대에게서 멀고
 * 길이 열려 있고 앞쪽 · 넓은 쪽이며 첫째 받아 주기 · 남는 선수와 방위가 다른 자리. S2.every 틱마다 다시 고른다.
 */
function offer2Spot(match, C, T, c, q, outlet, n, D) {
  const mem = T.ai;
  const same = mem.s2Id === q.id && mem.s2C === c.id;
  if (same && n - mem.s2At < S2.every) return;
  mem.s2Id = q.id; mem.s2C = c.id; mem.s2At = n;
  const dir = C.dir;
  const team = C.team;
  const px = clamp(c.x + c.vx * SUP.predictSec, -L + 2, L - 2);
  const pz = clamp(c.z + c.vz * SUP.predictSec, -W + 1.5, W - 1.5);
  const o1x = mem.supX; const o1z = mem.supZ;
  // 첫째 · 남는 선수 쪽의 단위 벡터 (방위 차이는 cos 으로 견준다)
  const l1 = dist(px, pz, o1x, o1z) || 1e-6;
  const u1x = (o1x - px) / l1; const u1z = (o1z - pz) / l1;
  let u2x = 0; let u2z = 0;
  if (outlet) {
    const l2 = dist(px, pz, outlet.x, outlet.z) || 1e-6;
    u2x = (outlet.x - px) / l2; u2z = (outlet.z - pz) / l2;
  }
  const cos1 = Math.cos(S2.minBearing); const cos2 = Math.cos(S2_OUTLET);
  let best = -1e9; let bx = q.x; let bz = q.z;
  for (let k = 0; k < S2.bearings; k++) {
    const a = (k * 2 * Math.PI) / S2.bearings;
    const ux = Math.cos(a); const uz = Math.sin(a);
    let ang = ux * dir;
    if (ux * u1x + uz * u1z > cos1) ang -= 3;
    if (outlet && ux * u2x + uz * u2z > cos2) ang -= 1.5;
    for (let j = 0; j < S2.dist.length; j++) {
      const d = D.play && D.play.support ? D.play.support[0] + 1.5 * j : S2.dist[j];
      const x = px + ux * d; const z = pz + uz * d;
      if (Math.abs(x) > L - 2 || Math.abs(z) > W - 1.5) continue;
      let sc = ang + S2.wideW * Math.abs(z) - 0.08 * dist(q.x, q.z, x, z);
      if (dist(x, z, o1x, o1z) < S2_NEAR) sc -= 2;
      if (same && dist(x, z, mem.s2X, mem.s2Z) < S2_KEEP) sc += S2.keepBonus;
      if (sc + 6 + S2.laneScore <= best) continue;       // 남은 두 항을 다 받아도 못 이긴다 (thinkAI 시간)
      sc += Math.min(nearestOppDist(match, team, x, z), 6);
      if (sc + S2.laneScore <= best) continue;
      if (!laneBusy(match, team, c.x, c.z, x, z, S2.lane)) sc += S2.laneScore;
      if (sc > best) { best = sc; bx = x; bz = z; }
    }
  }
  mem.s2X = bx; mem.s2Z = bz;
}

/** 우리 크로스가 방금까지 날고 있었고 아직 아무도 공을 갖지 않았다 (PLAY3 2.2: 공이 끝날 때까지 상자 배정을 지킨다). */
function crossLive(mem, n) {
  return n - mem.bxCr <= BOX.crossKeep;
}

/** 상자 안 달리기 배정 (§5.2 의 3): 가까운 골대 · 먼 골대 먼저, 셋째(되도록 MF)는 상자 앞. 돌려줌: 이번 틱 달려 들어가는가. */
function assignBox(match, C, T, c, outlet, n) {
  const mem = T.ai;
  // 공 쪽 (가운데 언저리에서는 지난 쪽을 그대로 — sideKeepZ m 넘게 반대쪽으로 가야 바꾼다)
  const s = (mem.bxOn && mem.bxPoss === mem.poss && (Math.abs(c.z) < BOX.sideKeepZ || crossLive(mem, n))) ? mem.bxSide : (c.z >= 0 ? 1 : -1);
  const fresh = !mem.bxOn || mem.bxPoss !== mem.poss || mem.bxSide !== s;
  if (fresh || (!crossLive(mem, n) && (mem.bxC !== c.id || n - mem.bxAt >= BOX.refreshTicks))) {
    if (fresh) {
      mem.bxPoss = mem.poss;
      const j = BOX.jitter;
      mem.jNx = (rnd(match) * 2 - 1) * j; mem.jNz = (rnd(match) * 2 - 1) * j;
      mem.jFx = (rnd(match) * 2 - 1) * j; mem.jFz = (rnd(match) * 2 - 1) * j;
      mem.jEx = (rnd(match) * 2 - 1) * j; mem.jEz = (rnd(match) * 2 - 1) * j;
    }
    mem.bxOn = 1; mem.bxSide = s; mem.bxC = c.id; mem.bxAt = n;
    mem.bxN = -1; mem.bxF = -1; mem.bxE = -1;
    let a = null; let b2 = null; let m3 = null;
    const cands = [];
    for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
      const q = match.players[i];
      if (!isField(q) || q === c || q === outlet) continue;
      cands.push(q);
    }
    // MF 가 상자 앞(EDGE, 늦게 닿아도 되는 자리) — 공격수가 골대 (MF 가 없고 셋이면 셋째가 EDGE)
    let mi = cands.findIndex((q) => q.slot === 'MF');
    if (mi < 0 && cands.length >= 3) mi = 2;
    // 뒤에 남는 선수가 있고 달려들 선수가 둘이면 둘 다 골대로 (PLAY3 2.2)
    if (BOX.bothPosts && outlet && cands.length === 2) mi = -1;
    if (mi >= 0 && cands.length >= 2) {
      m3 = cands[mi];
      cands.splice(mi, 1);
    }
    const dir = C.dir;
    const nx = BOX.near.x * dir; const nz = BOX.near.z * s;
    const fx = BOX.far.x * dir; const fz = BOX.far.z * s;
    if (cands.length >= 2) {
      a = cands[0]; b2 = cands[1];
      const keep = dist(a.x, a.z, nx, nz) + dist(b2.x, b2.z, fx, fz);
      const swap = dist(b2.x, b2.z, nx, nz) + dist(a.x, a.z, fx, fz);
      if (swap < keep) { const t = a; a = b2; b2 = t; }
      mem.bxN = a.id; mem.bxF = b2.id;
    } else if (cands.length === 1) {
      // 골대 쪽 달리는 선수가 하나면 가까운 골대로 (먼 쪽 날개가 가까운 골대까지 상자를 가로지르지 않게)
      const q = cands[0];
      if (dist(q.x, q.z, fx, fz) < dist(q.x, q.z, nx, nz)) mem.bxF = q.id; else mem.bxN = q.id;
    }
    if (m3) mem.bxE = m3.id;
  }
  const cxr = c.x * C.dir;
  return cxr >= BOX.goX || (c.ai && c.ai.plan === PLAN.CROSS);
}

/** 상자 점 하나 (월드): 기준 + 흔들림, 수비가 gapRadius 안에 서 있으면 gapShift 만큼 빈 쪽으로. go 가 아니면 holdBack 뒤. */
function boxPoint(match, C, zone, jx, jz, s, go, out) {
  const dir = C.dir;
  let xr = zone.x + jx;
  let z = (zone.z + jz) * s;
  let x = xr * dir;
  let nd = 1e9; let ox = 0; let oz = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === C.team || o.state === 'out' || o.isGK) continue;
    const d = dist(o.x, o.z, x, z);
    if (d < nd) { nd = d; ox = o.x; oz = o.z; }
  }
  if (nd < BOX.gapRadius) {
    const ux = nd > 1e-3 ? (x - ox) / nd : 0;
    const uz = nd > 1e-3 ? (z - oz) / nd : 1;
    x += ux * BOX.gapShift; z += uz * BOX.gapShift;
    xr = x * dir;
  }
  xr = clamp(xr, AREA_X - 1.5, L - 2.2);
  if (!go) xr -= BOX.holdBack;
  out.x = xr * dir;
  out.z = clamp(z, -6, 6);
  return out;
}

/** 뒷공간 침투할 선수 (§5.2 의 4). 없으면 null. */
function pickRun(match, C, T, c, sup, n) {
  const mem = T.ai;
  if (mem.runId >= 0) {
    const q = match.players[mem.runId];
    if (n - mem.runAt <= RUN.maxTicks && q.state !== 'out' && q !== c && q !== sup) return q;
    mem.runId = -1; mem.runCd = n + RUN.cooldownTicks;
  }
  if (n < mem.runCd) return null;
  if (Math.abs(c.x * C.dir) > THIRD || NOPP[c.id] <= RUN.freeRadius) return null;
  let best = null; let bz = -1;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q) || q === c || q === sup || (q.slot !== 'FW1' && q.slot !== 'FW2')) continue;
    const dz = Math.abs(q.z - c.z);
    if (dz > bz) { bz = dz; best = q; }
  }
  if (!best) return null;
  mem.runId = best.id; mem.runAt = n;
  mem.runZ = clamp(best.z, -9, 9);
  return best;
}

/** 상대 필드 선수 가운데 우리 골문에서 가장 먼(팀 좌표 x' 가 가장 큰) — 마지막 수비의 x'. */
function lastDefenderX(match, C) {
  let m = -L;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === C.team || !isField(o)) continue;
    const xr = o.x * C.dir;
    if (xr > m) m = xr;
  }
  return m;
}

/** 골키퍼가 공을 가졌을 때 (§5.2 의 6): DF 는 x' −14 의 빈 쪽 측면, MF 는 x' −6 가운데, 공격수는 공격 대형. */
function gkBuild(match, C, c) {
  const dir = C.dir;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q)) continue;
    if (q.slot === 'DF') {
      const x = midX(-11) * dir;
      const z = wideZ(9);
      const s = nearestOppDist(match, C.team, x, z) >= nearestOppDist(match, C.team, x, -z) ? 1 : -1;
      setRole(q, ROLE.OUTLET, x, z * s, MV.outlet);
    } else if (q.slot === 'MF') setRole(q, ROLE.SUPPORT, midX(-4) * dir, 0, MV.support);
    else setForm(q, c.x, c.z, true);
  }
}

/**
 * 우리 공의 역할. c = 공 가진 선수 (mode 0), 받을 선수 (mode 1 — 땅볼 패스 · 흐른 공이 가는 중, c 의 역할은 부르는 쪽이 정한다),
 * 크로스를 찬 선수 (mode 2 — 크로스가 나는 중, 상자 배정을 그대로 두고 달려 들어간다).
 */
function analyzeAttack(match, C, T, D, c, mode) {
  const mem = T.ai;
  const n = match.teams[0].ai.n;
  const dir = C.dir;
  if (c.isGK) { gkBuild(match, C, c); return; }
  const cxr = c.x * dir;
  const cz = c.z;
  const df = bySlot(match, C.team, 'DF');
  const mf = bySlot(match, C.team, 'MF');
  const usable = (q) => q && isField(q) && q !== c;
  // DF 가 우리 3분의 1 에서 몰 때는 그 뒤에 설 자리가 없다 (골키퍼가 뒤) — MF 는 내려서지 않고 앞에서 받아 준다
  const outlet = usable(df) ? df : (usable(mf) && cxr >= -THIRD + 1) ? mf : null;
  // 상자 안 달리기는 한 번 켜지면 같은 소유 동안 공이 keepX 뒤로 물러나기 전까지 이어 간다 (공이 가운데로 돌아올 때마다
  // 공격수가 대형 자리와 상자 사이를 오가며 뒤돌아 뛰지 않게)
  const boxNow = (cxr >= BOX.triggerX && Math.abs(cz) >= BOX.triggerAbsZ) || cxr >= BOX.anyX;
  const boxOn = boxNow || (mem.bxOn === 1 && mem.bxPoss === mem.poss && cxr >= BOX.keepX);
  C.boxOn = boxOn;
  let go = false;
  let sup = null;
  if (boxOn) go = assignBox(match, C, T, c, outlet, n) || mode === 2;
  else {
    mem.bxOn = 0;
    if (usable(mf) && mf !== outlet && dist(mf.x, mf.z, c.x, c.z) <= SUP.maxFromCarrier) sup = mf;
    else {
      let bd = 1e9;
      for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
        const q = match.players[i];
        if (!usable(q) || q === outlet || (q.slot !== 'FW1' && q.slot !== 'FW2')) continue;
        const d = dist(q.x, q.z, c.x, c.z);
        if (d < bd) { bd = d; sup = q; }
      }
    }
  }
  const brk = !boxOn && !!D.play && !!D.play.direct && n - mem.possN <= D.play.directFor;
  const run = boxOn ? null : pickRun(match, C, T, c, sup, n);
  if (!boxOn && mem.runId >= 0 && !run) mem.runId = -1;
  if (sup) supportSpot(match, C, T, c, sup, n, D);
  const s = mem.bxSide;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q)) continue;
    if (q === c) {
      if (mode === 0) setRole(q, ROLE.CARRY, q.x, q.z, MV.form);
      else if (mode === 2) setForm(q, c.x, c.z, true);
      continue;
    }
    if (q === outlet) {
      let ox; let oz;
      if (cxr < -THIRD + 1) {
        // 우리 3분의 1: 공 반대쪽 측면 깊이 벌려 선다 — 돌려주는 패스가 우리 골문 입을 향하지 않게 (§5.9)
        ox = Math.max(cxr - 5.5, -L + 2.5);
        oz = (cz >= 0 ? -1 : 1) * 8;
      } else {
        ox = Math.max(cxr - FA.DF.behind, FA.DF.xMin);
        ox = Math.min(ox, cxr - 6, FA.DF.xMax);
        // 공이 측면이면 반대쪽으로 비켜 선다 (방향 전환 패스 길 · 폭) — 가운데 공이면 공 뒤
        oz = Math.abs(cz) > FA.DF.switchAbsZ ? -Math.sign(cz) * FA.DF.switchZ : 0.3 * cz;
      }
      setRole(q, ROLE.OUTLET, ox * dir, oz, MV.outlet);
      // 공을 잃었다 되찾은 직후 등: 자리보다 3 m 넘게 위에 있으면 달려 내려간다
      if ((q.x - TX[q.id]) * dir > MV.outletRecovery) { SPR[q.id] = 0; WALK[q.id] = 0; }
      continue;
    }
    if (boxOn && (q.id === mem.bxN || q.id === mem.bxF || q.id === mem.bxE)) {
      if (q.id === mem.bxN) boxPoint(match, C, BOX.near, mem.jNx, mem.jNz, s, go, SPOT);
      else if (q.id === mem.bxF) boxPoint(match, C, BOX.far, mem.jFx, mem.jFz, s, go, SPOT);
      else { boxPoint(match, C, BOX.edge, mem.jEx, mem.jEz, s, true, SPOT); }
      setRole(q, ROLE.BOX, SPOT.x, SPOT.z, go ? MV.boxGo : MV.box);
      continue;
    }
    // 잠그고 역습 (POLISH_SPEC 3.5): 공을 딴 뒤 directFor 틱은 공격수 둘이 모두 마지막 수비 뒤로 전력으로 달린다 (받쳐 주기는 MF 의 몫)
    if (brk && (q.slot === 'FW1' || q.slot === 'FW2') && (q !== sup || (usable(mf) && mf !== outlet))) {
      setRole(q, ROLE.RUN, Math.min(lastDefenderX(match, C) + RUN.behindLast, RUN.maxX) * dir, clamp(q.z, -9, 9), MV.supportRun);
      continue;
    }
    if (q === sup) { setRole(q, ROLE.SUPPORT, mem.supX, mem.supZ, MV.support); continue; }
    if (q === run) {
      const x = Math.min(lastDefenderX(match, C) + RUN.behindLast, RUN.maxX);
      setRole(q, ROLE.RUN, x * dir, mem.runZ, MV.run);
      continue;
    }
    // 둘째 받아 주기: 사람 팀의 남는 하나 (골키퍼가 가졌거나 상자로 달려드는 때가 아니면). 컴퓨터 팀은 지금까지의 대형 — 둘 다 받쳐 주면 폭이 좁아진다
    if (sup && !boxOn && (!S2.humanOnly || match.teams[C.team].human >= 0 || (D.play && D.play.support)) && dist(q.x, q.z, c.x, c.z) <= S2.maxFromCarrier) {
      // 첫째가 공보다 앞에 없으면 남는 선수는 앞의 제자리를 지킨다 — 둘 다 뒤에 서면 앞으로 누른 패스가 아무에게도 가지 않는다
      if ((mem.supX - c.x) * dir < S2.ahead) {
        formSpot(q, c.x, c.z, true, SPOT);
        if ((SPOT.x - c.x) * dir >= S2.ahead) { setRole(q, ROLE.FORM, SPOT.x, SPOT.z, MV.formAtt); continue; }
      }
      offer2Spot(match, C, T, c, q, outlet, n, D);
      // 공보다 앞의 자리로 가는 길이면 일찍 달린다 — 몰고 가는 사람보다 느리면 앞에 설 수 없다
      setRole(q, ROLE.SUPPORT, mem.s2X, mem.s2Z, mem.s2X * dir - Math.max(q.x * dir, c.x * dir) > S2.ahead ? MV.supportRun : MV.support);
      continue;
    }
    setForm(q, c.x, c.z, true);
  }
  spaceAttack(match, C, c, D.play && D.play.support ? Math.min(SUP.minSpacing, D.play.support[0] - 0.5) : SUP.minSpacing);
}

/** 공격 자리의 띄움: 공 가진 선수에게서 minSpacing 밖으로, 대형 자리는 다른 동료의 자리에서 mateSpacing 밖으로. */
function spaceAttack(match, C, c, room) {
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q) || q === c) continue;
    const r = ROLE_OF[i];
    if (r === ROLE.BOX || r === ROLE.RECEIVE || r === ROLE.CHASE) continue;
    const dx = TX[i] - c.x; const dz = TZ[i] - c.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < room) {
      let ux; let uz;
      if (d > 1e-3) { ux = dx / d; uz = dz / d; } else { ux = -C.dir; uz = 0; }
      TX[i] = clamp(c.x + ux * room, -OUT_X, OUT_X);
      TZ[i] = clamp(c.z + uz * room, -OUT_Z, OUT_Z);
    }
  }
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q) || q === c || ROLE_OF[i] !== ROLE.FORM) continue;
    for (let j = C.team * 5; j < C.team * 5 + 5; j++) {
      if (j === i || j === c.id || !isField(match.players[j])) continue;
      const dx = TX[i] - TX[j]; const dz = TZ[i] - TZ[j];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d >= SUP.mateSpacing) continue;
      let ux; let uz;
      if (d > 1e-3) { ux = dx / d; uz = dz / d; } else { ux = 0; uz = TZ[i] >= 0 ? 1 : -1; }
      TX[i] = clamp(TX[i] + ux * (SUP.mateSpacing - d), -OUT_X, OUT_X);
      TZ[i] = clamp(TZ[i] + uz * (SUP.mateSpacing - d), -OUT_Z, OUT_Z);
    }
  }
}

// ── 수비 (§5.4) ────────────────────────────────────────────────────────────────

const RANK_ID = new Int8Array(5);
const RANK_T = new Float64Array(5);
const OPP_ID = new Int8Array(5);
const OPP_V = new Float64Array(5);

/** 공 가진 상대 c 의 압박 자리(골문 쪽 goalSide m + 속도 앞섬)까지 닿는 시간 순으로 RANK 를 채운다. 돌려줌: 수. */
function rankClaim(match, C, c) {
  const dir = C.dir;
  toOwnGoal(C, c.x, c.z, U);
  let k = 0;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q)) continue;
    const lead = Math.min(0.4, dist(q.x, q.z, c.x, c.z) / 7);
    const gx = c.x + U.x * 1.0 + c.vx * lead;
    const gz = c.z + U.z * 1.0 + c.vz * lead;
    let tt = (dist(q.x, q.z, gx, gz) / topSpeed(match, q)) * 60 + busyTicks(q) + (q.reacq || 0);
    if ((q.x - c.x) * dir > 1.5) tt += 30;          // 제쳐진 선수 (공 가진 상대보다 위쪽)
    // 우리 3분의 1 측면의 공 가진 상대에게 DF 가 끌려 나가면 상자가 빈다: DF 는 덜 나선다
    // 우리 진영: DF 는 상자를 지키는 몫 (LAST) — 앞으로 나가 압박하는 것은 다른 선수가 확실히 늦을 때만. 상자 안 공은 예외
    if (q.slot === 'DF' && c.x * dir < 0 && c.x * dir > -AREA_X) tt += Math.abs(c.z) > DEF.dfWideZ ? DEF.dfWidePenalty : DEF.dfOwnThirdPenalty;
    let j = k++;
    while (j > 0 && (RANK_T[j - 1] > tt || (RANK_T[j - 1] === tt && RANK_ID[j - 1] > q.id))) { RANK_T[j] = RANK_T[j - 1]; RANK_ID[j] = RANK_ID[j - 1]; j--; }
    RANK_T[j] = tt; RANK_ID[j] = q.id;
  }
  return k;
}

/** 골문 쪽 벡터를 가운데(z = 0) 쪽으로 rot 라디안 돌린 단위 벡터 (바깥으로 몰기). */
function showOutside(C, cx, cz, rot, out) {
  toOwnGoal(C, cx, cz, out);
  const c1 = Math.cos(rot); const s1 = Math.sin(rot);
  const ax = out.x * c1 - out.z * s1; const az = out.x * s1 + out.z * c1;
  const bx = out.x * c1 + out.z * s1; const bz = -out.x * s1 + out.z * c1;
  // 가운데 쪽으로 도는 것 = 그 점의 |z| 가 더 작아지는 쪽
  if (Math.abs(cz + az) <= Math.abs(cz + bz)) { out.x = ax; out.z = az; } else { out.x = bx; out.z = bz; }
  return out;
}

/** 상대 o 의 위험도 (§5.4 의 4). */
function danger(C, o, c) {
  const xr = o.x * C.dir;
  const az = Math.abs(o.z);
  let v = 1.2 * clamp((midX(10) - xr) / 30, 0, 1) + 0.6 * clamp(1 - az / W, 0, 1);
  if (xr < -AREA_X && az < wideZ(7)) v += 0.4;
  if (c && dist(o.x, o.z, c.x, c.z) < 4) v -= 0.5;
  return v;
}

/** 상자 지키기를 켜는 공의 x′ (미끄러운 · 무른 경기장은 더 일찍 내려선다 — 되돌아 뛰기가 느리다). */
function lastTrigger(match) {
  return pitchOf(match).traction < DEF.lastSlowTraction ? DEF.lastTriggerX + DEF.lastSlowExtra : DEF.lastTriggerX;
}

/** 상자 지키기를 맡을 선수: 자리에 가장 먼저 닿는 선수 (넘어진 선수는 일어나는 시간까지) · 지난 틱의 LAST 는 lastKeep 틱 덤 · DF 덤. 사람이 맡은 선수는 빼고 (그밖에 없으면 그 선수). */
function chooseLast(match, C, T, mask, bx, bz) {
  const dir = C.dir;
  const hum = match.teams[C.team].ctrl;
  const lx0 = clamp(bx * dir - DEF.lastBehind, DEF.lastX[0], DEF.lastX[1]) * dir;
  const lz0 = DEF.lastBallZ * bz;
  let last = null; let lt = 1e9; let alt = null;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    if (!(mask & (1 << i))) continue;
    const q = match.players[i];
    if (i === hum) { alt = q; continue; }
    let tt = (dist(q.x, q.z, lx0, lz0) / topSpeed(match, q)) * 60 + busyTicks(q);
    if (i === T.ai.lastId) tt -= DEF.lastKeep;
    if (q.slot === 'DF') tt -= DEF.lastDfBonus;   // 상자 지키기는 되도록 DF (자기 자리)
    if (tt < lt) { lt = tt; last = q; }
  }
  return last || alt;
}

/** LAST 의 자리 (상자 안의 가장 위험한 상대의 골문 쪽, 없으면 공 뒤 lastBehind). 돌려줌: 맡은 상대의 비트. */
function placeLast(match, C, T, D, last, c, bx, bz) {
  const dir = C.dir;
  T.ai.lastId = last.id;
  let threat = null; let tv = -1e9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === C.team || !isField(o) || o === c) continue;
    const xr = o.x * dir;
    if (xr > DEF.lastBoxX || Math.abs(o.z) > DEF.lastBoxZ) continue;
    const v = danger(C, o, c);
    if (v > tv) { tv = v; threat = o; }
  }
  let x; let z; let taken = 0;
  if (threat) {
    toOwnGoal(C, threat.x, threat.z, U);
    x = threat.x + U.x * Math.max(1.0, D.markDist); z = threat.z + U.z * Math.max(1.0, D.markDist);
    // 상자 밖 상대를 맡아도 상자 안(x′ ≤ lastMaxX)에 남는다 — 그 상대의 골문 쪽 선 위에서
    if (x * dir > DEF.lastMaxX) {
      const k = (threat.x * dir - DEF.lastMaxX) / Math.max(0.3, threat.x * dir - x * dir);
      x = threat.x + (x - threat.x) * k; z = threat.z + (z - threat.z) * k;
    }
    taken = 1 << threat.id;
    last.ai.mk = threat.id;
  } else {
    x = clamp(bx * dir - DEF.lastBehind, DEF.lastX[0], DEF.lastX[1]) * dir;
    z = DEF.lastBallZ * bz;
    last.ai.mk = -1;
  }
  setRole(last, ROLE.LAST, x, z, MV.last, threat ? threat.id : -1);
  recoveryRun(last, dir, MV.deepRecovery);
  return taken;
}

/**
 * 압박 · 커버 밖의 선수(mask)로 상자 지키기와 위험도 순 대인. (bx, bz) = 공(또는 크로스 도착점), c = 공 가진 상대(없으면 null).
 * toward > 0 이면 대인 자리를 (bx, bz) 쪽으로 그만큼 더 (상대 크로스).
 */
function defendRest(match, C, T, D, mask, c, bx, bz, toward, pre = null) {
  const dir = C.dir;
  const n = match.teams[0].ai.n;
  let taken = 0;
  // 상자 지키기 (LAST): 공이 우리 진영 쪽이면 하나가 상자 안 — 상자 안의 가장 위험한 상대의 골문 쪽.
  // pre = analyzeDefend 가 압박보다 먼저 맡긴 선수 (상자를 비우지 않게). 없으면 남은 선수(mask)에서 고른다
  const last = pre || (bx * dir < lastTrigger(match) && mask ? chooseLast(match, C, T, mask, bx, bz) : null);
  if (last) {
    taken |= placeLast(match, C, T, D, last, c, bx, bz);
    mask &= ~(1 << last.id);
  } else if (bx * dir < lastTrigger(match)) T.ai.lastId = -1;
  // 사람이 맡은 선수는 짜임새 몫(상자 지키기 · 커버 · 대인)을 맡기지 않는다 — 어디로 갈지 모른다 (AI 동료가 대신 메운다)
  const hum = match.teams[C.team].ctrl;
  if (hum >= 0) mask &= ~(1 << hum);
  if (!mask) return;
  // 짝 맞추기: markRefresh 틱마다, 또는 짝이 없어졌으면 곧바로. 위험도 높은 상대부터 가장 가까운 대인 (지금 짝은 markKeep m 덤)
  let refresh = n - T.ai.mkAt >= DEF.markRefresh;
  if (!refresh) {
    let seen = taken;
    for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
      if (!(mask & (1 << i))) continue;
      const m = match.players[i].ai.mk;
      if (m < 0) continue;
      const o = match.players[m];
      if (o.state === 'out' || o === c || (seen & (1 << m)) || o.x * dir > DEF.markFarX) { refresh = true; break; }
      seen |= 1 << m;
    }
  }
  if (refresh) {
    T.ai.mkAt = n;
    let k = 0;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
      if (o.team === C.team || !isField(o) || o === c || (taken & (1 << o.id))) continue;
      if (o.x * dir > DEF.markFarX) continue;
      // 압박 · 커버 · 상자 지키기가 이미 곁(coveredDist)에 있는 상대는 대인 짝에서 뺀다 — 같은 상대를 둘이 막고 다른 상대가 비지 않게
      if (coveredBy(match, C, mask, o)) continue;
      const v = danger(C, o, c);
      let j = k++;
      while (j > 0 && (OPP_V[j - 1] < v || (OPP_V[j - 1] === v && OPP_ID[j - 1] > o.id))) { OPP_V[j] = OPP_V[j - 1]; OPP_ID[j] = OPP_ID[j - 1]; j--; }
      OPP_V[j] = v; OPP_ID[j] = o.id;
    }
    let free = mask;
    for (let a = 0; a < k && free; a++) {
      const o = match.players[OPP_ID[a]];
      let best = null; let bd = 1e9;
      for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
        if (!(free & (1 << i))) continue;
        const q = match.players[i];
        let d = dist(q.x, q.z, o.x, o.z);
        if (q.ai.mk === o.id) d -= DEF.markKeep;
        if (d < bd) { bd = d; best = q; }
      }
      if (best) { best.ai.mk = o.id; free &= ~(1 << best.id); }
    }
    for (let i = C.team * 5; i < C.team * 5 + 5; i++) if (free & (1 << i)) match.players[i].ai.mk = -1;
  }
  const bxr = bx * dir;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    if (!(mask & (1 << i))) continue;
    const q = match.players[i];
    const m = q.ai.mk;
    const o = m >= 0 ? match.players[m] : null;
    if (!o || o.state === 'out') { setForm(q, bx, bz, false); continue; }
    // 짝이 달리는 쪽으로 markLead 초 앞선 자리의 골문 쪽 (뒤따라가며 늘 4 m 밖에 처지지 않게)
    const ox = o.x + o.vx * DEF.markLead; const oz = o.z + o.vz * DEF.markLead;
    toOwnGoal(C, ox, oz, U);
    let x = ox + U.x * D.markDist;
    let z = oz + U.z * D.markDist;
    let sx = (bx - x) * DEF.markBallShift;
    let sz = (bz - z) * DEF.markBallShift;
    const sl = Math.sqrt(sx * sx + sz * sz);
    if (sl > DEF.markPullMax) { sx *= DEF.markPullMax / sl; sz *= DEF.markPullMax / sl; }
    x += sx; z += sz;
    if (toward > 0) {
      const dx = bx - x; const dz = bz - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > toward) { x += (dx / d) * toward; z += (dz / d) * toward; }
    }
    // DF 는 앞으로 나가 대인하지 않는다: x' ≤ min(2, 공 − 3) — 늘 공보다 골문 쪽 (§5.4 의 4 · 5.9 의 7)
    if (q.slot === 'DF') x = Math.min(x * dir, DEF.dfMaxX, bxr - 3) * dir;
    setRole(q, ROLE.MARK, x, z, MV.mark, o.id);
    recoveryRun(q, dir);
  }
}

/** 대인 짝 밖의 수비(압박 · 커버 · 상자 지키기, mask 밖)가 상대 o 의 곁(자리나 목표가 DEF.coveredDist 안)에 있는가. */
function coveredBy(match, C, mask, o) {
  const r2 = DEF.coveredDist * DEF.coveredDist;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    if (mask & (1 << i)) continue;
    const q = match.players[i];
    if (!isField(q)) continue;
    const r = ROLE_OF[i];
    if (r !== ROLE.PRESS && r !== ROLE.COVER && r !== ROLE.LAST) continue;
    const dx = q.x - o.x; const dz = q.z - o.z;
    const tx = TX[i] - o.x; const tz = TZ[i] - o.z;
    if (dx * dx + dz * dz < r2 || tx * tx + tz * tz < r2) return true;
  }
  return false;
}

/** 뭉침 상한 (§5.4 의 5 · 6): 압박 · 커버 · 쫓기 밖의 수비 자리는 공에서 swarmRadius 밖(골문 쪽)으로, 서로 separation 밖으로. */
function capSwarm(match, C, bx, bz) {
  const dir = C.dir;
  const gxw = -dir;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q)) continue;
    const r = ROLE_OF[i];
    if (r === ROLE.PRESS || r === ROLE.COVER || r === ROLE.CHASE || r === ROLE.RECEIVE || r === ROLE.AIR || r === ROLE.SECOND || r === ROLE.CARRY) continue;
    if (r === ROLE.LAST && TX[i] * dir < -AREA_X) continue;
    const dx = TX[i] - bx; const dz = TZ[i] - bz;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d >= DEF.swarmRadius) continue;
    let ux; let uz;
    if (d > 1e-3) { ux = dx / d; uz = dz / d; } else { ux = gxw; uz = 0; }
    if (ux * gxw < 0) { ux += gxw * 1.2; const l = Math.sqrt(ux * ux + uz * uz) || 1; ux /= l; uz /= l; }
    TX[i] = clamp(bx + ux * DEF.swarmRadius, -OUT_X, OUT_X);
    TZ[i] = clamp(bz + uz * DEF.swarmRadius, -OUT_Z, OUT_Z);
  }
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
    const q = match.players[i];
    if (!isField(q) || ROLE_OF[i] === ROLE.PRESS || ROLE_OF[i] === ROLE.CHASE) continue;
    for (let j = C.team * 5; j < i; j++) {
      const o = match.players[j];
      if (!isField(o) || ROLE_OF[j] === ROLE.PRESS || ROLE_OF[j] === ROLE.CHASE) continue;
      const dx = TX[i] - TX[j]; const dz = TZ[i] - TZ[j];
      if (dx * dx + dz * dz >= DEF.separation * DEF.separation) continue;
      // 공 → 자리의 직각으로 비켜 선다 (가운데 쪽 먼저)
      let px = -(TZ[i] - bz); let pz = TX[i] - bx;
      const l = Math.sqrt(px * px + pz * pz) || 1;
      px /= l; pz /= l;
      if (Math.abs(TZ[i] + pz) > Math.abs(TZ[i] - pz)) { px = -px; pz = -pz; }
      TX[i] = clamp(TX[i] + px * DEF.separationShift, -OUT_X, OUT_X);
      TZ[i] = clamp(TZ[i] + pz * DEF.separationShift, -OUT_Z, OUT_Z);
    }
  }
}

function analyzeDefend(match, C, T, D) {
  const b = match.ball;
  const c = match.players[C.carrier];
  const dir = C.dir;
  let mask = 0;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) if (isField(match.players[i])) mask |= 1 << i;
  if (c.isGK) {
    // 상대 골키퍼가 공을 가졌다: 아무도 달려들지 않고 수비 대형 + 우리 진영의 상대만 대인
    T.ai.humSlack = 0;
    defendRest(match, C, T, D, mask, c, b.x, b.z, 0);
    capSwarm(match, C, b.x, b.z);
    return;
  }
  const PY = D.play;                                    // 색깔의 버릇 (POLISH_SPEC 3.5). 색깔이 없으면 없다
  let k = rankClaim(match, C, c);
  const cxr = c.x * dir;
  const hum = match.teams[C.team].ctrl;
  // 상자 지키기를 압박보다 먼저 맡긴다 (§5.4): 공이 우리 진영 쪽이고 공 가진 상대가 아직 상자 밖이면 상자 지키기는 압박 · 커버로 끌려 나가지 않는다.
  // 상자 안의 공 가진 상대에게는 가장 가까운 선수가 그대로 나선다 (상자 지키기는 남은 선수 가운데서)
  let pre = null;
  const inBox = cxr < -DEF.boxGuardX && Math.abs(c.z) < DEF.boxGuardZ;
  if (cxr < lastTrigger(match) && !inBox && k > 1) {
    pre = chooseLast(match, C, T, mask, c.x, c.z);
    if (pre) {
      let j = 0;
      for (let r = 0; r < k; r++) if (RANK_ID[r] !== pre.id) { RANK_ID[j] = RANK_ID[r]; RANK_T[j] = RANK_T[r]; j++; }
      k = j;
      mask &= ~(1 << pre.id);
    }
  }
  // 덫: 터치라인 4 m 안, 또는 우리 3분의 1 에서 골문 쪽에 둘 이상
  let goalSide = 0;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) { const q = match.players[i]; if (isField(q) && q.x * dir < cxr - 1) goalSide++; }
  const trap = Math.abs(c.z) > W - DEF.trapTouchline || (cxr < -THIRD && goalSide >= DEF.trapGoalSide);
  let nPress = trap || (PY && cxr > PY.hunt) ? Math.max(1, D.pressers) : 1;
  // 사람 팀: 1순위가 사람인데 압박하지 않으면(멀거나 다가가지 않음) 2순위 AI 동료도 압박 (§5.8)
  const T0 = match.teams[C.team];
  if (T0.ctrl >= 0 && k > 1 && RANK_ID[0] === T0.ctrl) {
    const h = match.players[T0.ctrl];
    const dh = dist(h.x, h.z, c.x, c.z);
    const closing = dh > 1e-3 ? -((c.x - h.x) * (c.vx - h.vx) + (c.z - h.z) * (c.vz - h.vz)) / dh : 0;
    if (dh > DEF.humanFar || closing < DEF.humanCloseSpeed) T.ai.humSlack += 1; else T.ai.humSlack = 0;
    if (dh <= DEF.humanEngaged && !trap) T.ai.humSlack = 0;
    if (T.ai.humSlack >= DEF.humanSlackTicks) nPress = Math.max(nPress, 2);
  } else T.ai.humSlack = 0;
  nPress = Math.min(nPress, k);
  // 압박 이력: 같은 상대를 압박하던 선수가 1순위보다 pressKeep 틱 안이면 그대로 맡는다 (역할이 매 틱 뒤바뀌지 않게)
  if (T.ai.prC === c.id && T.ai.prId !== RANK_ID[0]) {
    for (let r = 1; r < k; r++) {
      if (RANK_ID[r] !== T.ai.prId) continue;
      if (RANK_T[r] <= RANK_T[0] + DEF.pressKeep) {
        const id = RANK_ID[r]; const tt = RANK_T[r];
        for (let j = r; j > 0; j--) { RANK_ID[j] = RANK_ID[j - 1]; RANK_T[j] = RANK_T[j - 1]; }
        RANK_ID[0] = id; RANK_T[0] = tt;
      }
      break;
    }
  }
  T.ai.prId = RANK_ID[0]; T.ai.prC = c.id;
  showOutside(C, c.x, c.z, DEF.showOutside, U);
  const ux = U.x; const uz = U.z;
  // 둘째 압박은 곧 닿을 때만 (멀리서 공으로 달려드는 둘째는 뭉침 · 빈자리만 만든다) — 늦으면 커버로
  // 사람이 압박하지 않아 대신 나서는 동료(press2MaxTicks)는 덫의 둘째(trapMaxTicks)보다 멀리서도 온다
  const late = T.ai.humSlack >= DEF.humanSlackTicks ? DEF.press2MaxTicks : DEF.trapMaxTicks;
  while (nPress > 1 && RANK_T[nPress - 1] > late) nPress--;
  // 공을 두고 IDLE.second 틱 넘게 가만히 서 있으면 둘째도 붙는다 (PLAY3 2.10)
  if (nPress === 1 && k > 1 && idleTicks(match, c) >= IDLE.second) nPress = 2;
  const goalSideBy = PY && PY.sit && cxr > PY.sitX ? PY.sit : DEF.pressGoalSide;       // 잠그고 역습: 공이 멀면 나가지 않고 물러서서 기다린다
  for (let r = 0; r < nPress; r++) {
    const q = match.players[RANK_ID[r]];
    const lead = Math.min(RANK_T[r] / 60, 0.5);
    setRole(q, ROLE.PRESS, c.x + ux * goalSideBy + c.vx * lead, c.z + uz * goalSideBy + c.vz * lead, MV.press, c.id);
    mask &= ~(1 << q.id);
  }
  // 커버: 다음 순위 (DF 가 6틱 안이면 DF), 공 가진 선수 → 골문 선에서 압박 뒤 coverDist, 가운데로 coverInside
  // 사람이 맡은 선수는 커버를 맡기지 않는다 (다음 순위)
  let c0 = nPress;
  while (c0 < k && RANK_ID[c0] === hum) c0++;
  if (c0 < k) {
    let cv = match.players[RANK_ID[c0]];
    let c1 = c0 + 1;
    while (c1 < k && RANK_ID[c1] === hum) c1++;
    if (cxr < DEF.lastTriggerX) {
      // 우리 쪽 공: DF 는 상자 지키기(LAST) 몫 — 커버는 다른 선수가 (그 선수가 coverDfSlack 틱보다 늦을 때만 DF)
      if (cv.slot === 'DF' && c1 < k && RANK_T[c1] <= RANK_T[c0] + DEF.coverDfSlack) cv = match.players[RANK_ID[c1]];
    } else {
      for (let r = c0 + 1; r < k; r++) {
        const q = match.players[RANK_ID[r]];
        if (q.slot === 'DF' && q.id !== hum && RANK_T[r] <= RANK_T[c0] + 6) { cv = q; break; }
      }
    }
    const gd = toOwnGoal(C, c.x, c.z, U);
    const back = Math.min(DEF.pressGoalSide + (DEF.coverDist[0] + DEF.coverDist[1]) / 2, gd - 1.5);
    let x = c.x + U.x * back; let z = c.z + U.z * back;
    z *= 1 - DEF.coverInside;
    x = Math.min(x * dir, cxr - DEF.coverBehindX) * dir;
    if (x * dir < -L + 1.5) x = (-L + 1.5) * dir;
    setRole(cv, ROLE.COVER, x, z, MV.cover, c.id);
    recoveryRun(cv, dir, MV.coverRecovery);
    mask &= ~(1 << cv.id);
  }
  defendRest(match, C, T, D, mask, c, b.x, b.z, 0, pre);
  capSwarm(match, C, b.x, b.z);
}

// ── 흐른 공 ────────────────────────────────────────────────────────────────────

/** 사람이 흐른 공으로 가지 않는다: 멀리 있으면서 다가가는 빠르기가 humanCloseSpeed 아래인 틱이 humanSlackTicks 만큼 쌓였다. 다가가면 다시 준다. */
function humanAway(match, T, h) {
  const b = match.ball;
  const d = dist(h.x, h.z, b.x, b.z);
  const closing = d > 1e-3 ? -((b.x - h.x) * (b.vx - h.vx) + (b.z - h.z) * (b.vz - h.vz)) / d : 0;
  T.ai.humLoose = clamp(T.ai.humLoose + (d > DEF.humanLooseNear && closing < DEF.humanCloseSpeed ? 1 : -1), 0, DEF.humanSlackTicks * 1.5);
  return T.ai.humLoose >= DEF.humanSlackTicks;
}

function analyzeLoose(match, C, T, D) {
  const b = match.ball;
  const pass = b.pass;
  const dir = C.dir;
  const mine = !!(pass && pass.from >= 0 && match.players[pass.from].team === C.team);
  const cross = !!(pass && pass.kind === 'cross' && b.mode === 'free' && !b.grounded);
  let recv = -1;
  if (mine && pass.to >= 0) {
    const q = match.players[pass.to];
    if (q.team === C.team && !q.isGK && q.state !== 'out') recv = pass.to;
  }
  let best = -1; let bestT = 1e9; let opp = 1e9; let gkT = 1e9; let second = -1; let secondT = 1e9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.state === 'out') continue;
    if (q.team !== C.team) { if (ETA[q.id] < opp) opp = ETA[q.id]; continue; }
    if (q.isGK) { gkT = ETA[q.id]; continue; }
    const t = ETA[q.id];
    if (t < bestT) { second = best; secondT = bestT; bestT = t; best = q.id; } else if (t < secondT) { secondT = t; second = q.id; }
  }
  // 사람이 맡은 선수가 1순위(또는 받을 선수)인데 공으로 가지 않으면 다음 동료가 쫓는다 — 멈춘 공 앞에 아무도 오지 않는 일을 막는다
  const hum = match.teams[C.team].ctrl;
  if (hum >= 0 && !cross && second >= 0 && (recv >= 0 ? recv === hum : best === hum) && humanAway(match, T, match.players[hum])) {
    recv = -1;
    if (best === hum) { best = second; bestT = secondT; second = hum; }
  }
  C.bestEta = bestT; C.oppEta = opp;
  // 상대 크로스: 도착점에 가장 먼저 닿는 수비가 머리로 (AIR), 나머지는 대인 (도착점 쪽으로 airStep)
  if (cross && !mine) {
    const ax = Number.isFinite(pass.tx) ? pass.tx : b.x;
    const az = Number.isFinite(pass.tz) ? pass.tz : b.z;
    let air = null; let at = 1e9;
    let mask = 0;
    for (let i = C.team * 5; i < C.team * 5 + 5; i++) {
      const q = match.players[i];
      if (!isField(q)) continue;
      mask |= 1 << i;
      const d = dist(q.x, q.z, ax, az);
      if (d > DEF.airRadius || lying(q)) continue;
      const t = d / topSpeed(match, q);
      if (t < at) { at = t; air = q; }
    }
    if (air) { setRole(air, ROLE.AIR, ax, az, MV.air); mask &= ~(1 << air.id); }
    defendRest(match, C, T, D, mask, null, ax, az, DEF.airStep);
    return;
  }
  // 우리 크로스가 나는 중: 상자 배정 그대로 달려 들어가고 받는 선수는 도착점으로
  if (cross && mine) {
    const passer = match.players[pass.from];
    T.ai.bxCr = match.teams[0].ai.n;
    if (!passer.isGK) analyzeAttack(match, C, T, D, passer, 2);
    if (recv >= 0) {
      const q = match.players[recv];
      setRole(q, ROLE.RECEIVE, Number.isFinite(pass.tx) ? pass.tx : EX[recv], Number.isFinite(pass.tz) ? pass.tz : EZ[recv], MV.air);
      C.receiver = recv; C.chaser = recv;
    }
    return;
  }
  // 우리 땅볼 패스가 가는 중: 받을 선수를 중심으로 공격 역할
  if (recv >= 0) {
    analyzeAttack(match, C, T, D, match.players[recv], 1);
    setRole(match.players[recv], ROLE.RECEIVE, EX[recv], EZ[recv], MV.receive);
    C.receiver = recv; C.chaser = recv;
    return;
  }
  // 우리 구역 안으로 오는 공은 골키퍼가 훨씬 먼저 닿으면 맡긴다 · 뒷공간으로 흐른 공은 공격수보다 먼저 닿으면 나와서 줍는다 (§5.7)
  const gk = match.players[C.team * 5];
  const ex = best >= 0 ? EX[best] : b.x;
  const ez = best >= 0 ? EZ[best] : b.z;
  const inArea = ex * dir < -AREA_X && Math.abs(ez) < fieldBox().halfWidth; // 골 구역 (44 m: x′ < −15, |z| < 6)
  const sweep = gk.state !== 'out' && inArea && gkT <= opp - AI.gk.sweepMargin && gkT < bestT && dist(ex, ez, -L * dir, 0) <= AI.gk.sweepDist;
  C.gkTakes = gk.state !== 'out' && ((gkT + 10 < bestT && inArea) || sweep);
  C.chaser = C.gkTakes ? -1 : best;
  // 우리 크로스에서 흐른 공: 상자에 든 선수는 공이 끝날 때까지 남는다 (상대가 확실히 먼저가 아니면)
  const attack = C.attack || (bestT + 6 < opp) || (crossLive(T.ai, match.teams[0].ai.n) && bestT < opp + 20);
  if (attack) {
    if (C.chaser >= 0) {
      analyzeAttack(match, C, T, D, match.players[C.chaser], 1);
      setChase(match.players[C.chaser], C);
    } else {
      for (let i = C.team * 5; i < C.team * 5 + 5; i++) { const q = match.players[i]; if (isField(q)) setForm(q, b.x, b.z, true); }
    }
    return;
  }
  let mask = 0;
  for (let i = C.team * 5; i < C.team * 5 + 5; i++) if (isField(match.players[i])) mask |= 1 << i;
  if (C.chaser >= 0) { setChase(match.players[C.chaser], C); mask &= ~(1 << C.chaser); }
  // 둘째: 우리 3분의 1 에서 상대가 먼저 닿으면 쫓지 않고 골문 쪽에 선다
  if (second >= 0 && C.chaser >= 0 && ex * dir < -THIRD && opp < bestT) {
    toOwnGoal(C, ex, ez, U);
    setRole(match.players[second], ROLE.SECOND, ex + U.x * DEF.secondBack, ez + U.z * DEF.secondBack, MV.second);
    mask &= ~(1 << second);
  }
  defendRest(match, C, T, D, mask, null, ex, ez, 0);
  capSwarm(match, C, ex, ez);
}

/**
 * 상대의 반응 지연 (PLAY3 2.1): 상대 선수가 찬 패스는 찬 뒤 D.passReact 틱 동안 찬 선수를 아직 공 가진 선수로 보고 지키던 대로 지킨다.
 * 그 뒤에야 떨어질 자리를 읽는다(analyzeLoose). 골키퍼의 패스는 곧바로 읽는다. 사람 팀의 AI 동료도 같은 규칙이다.
 * 크로스에는 쓰지 않는다: 지키던 자리가 바로 상자 앞이라 오히려 수비가 먼저 닿는다(크로스 480번에서 상대가 먼저 54% → 64%). 크로스의 반응은 pass.cross.human (2.5) 이 맡는다.
 */
function lateRead(match, C, T, D) {
  const pass = match.ball.pass;
  if (!C.loose || match.ball.mode !== 'free' || !pass || pass.from < 0) return false;
  const q = match.players[pass.from];
  if (q.team === C.team || q.isGK || pass.kind === 'cross' || match.simTick - pass.tick >= D.passReact) return false;
  C.carrier = pass.from;
  analyzeDefend(match, C, T, D);
  return true;
}

/** thinkAI 의 앞: 두 팀을 읽는다. */
export function analyzeTeam(match, t, D) {
  const C = CTX[t];
  const T = match.teams[t];
  readBall(match, C, T);
  C.chaser = -1; C.receiver = -1; C.gkTakes = false; C.boxOn = false;
  for (let i = t * 5; i < t * 5 + 5; i++) {
    ROLE_OF[i] = ROLE.FORM; TARGET[i] = -1;
    const p = match.players[i];
    TX[i] = p.x; TZ[i] = p.z; ARR[i] = MV.form[0]; WALK[i] = MV.form[1]; SPR[i] = MV.form[2];
  }
  if (match.ball.mode !== 'free') T.ai.bxCr = -999;        // 누가 잡았거나 필살 슛이 되었다: 크로스는 끝났다
  if (C.ours) countIdle(match, C, T);
  if (C.ours) analyzeAttack(match, C, T, D, match.players[C.carrier], 0);
  else if (C.theirs) analyzeDefend(match, C, T, D);
  else if (!lateRead(match, C, T, D)) analyzeLoose(match, C, T, D);
  followTargets(match, t);
  return C;
}

/**
 * 움직이는 자리 따라가기: 자리가 걷는 빠르기(MV.followSpeed m/s)보다 빨리 멀어지면 걷기 반경 안에서도 달린다
 * (공을 따라 미끄러지는 대형 자리를 걸어서는 영영 따라잡지 못해 대형이 늘 2–3 m 뒤처진다). 자리는 players[i].ai 에 남긴다.
 */
function followTargets(match, t) {
  for (let i = t * 5; i < t * 5 + 5; i++) {
    const p = match.players[i];
    const ai = p.ai;
    if (!ai) continue;
    if (ai.pRole === ROLE_OF[i] && WALK[i] > 0) {
      const vx = TX[i] - ai.ptx; const vz = TZ[i] - ai.ptz;
      const dx = TX[i] - p.x; const dz = TZ[i] - p.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      // 멀어지는 쪽 빠르기 (m/틱)
      if (d > 1e-3 && (vx * dx + vz * dz) / d > MV.followSpeed / 60) WALK[i] = 0;
    }
    ai.ptx = TX[i]; ai.ptz = TZ[i]; ai.pRole = ROLE_OF[i];
    // 기력 아끼기: 스태미나가 MV.reserve 아래면 급하지 않은 역할은 스프린트하지 않는다 — 상자 지키기 · 커버 · 압박 · 쫓기 몫으로 남긴다
    const r = ROLE_OF[i];
    if (p.stamina < MV.reserve && r !== ROLE.LAST && r !== ROLE.COVER && r !== ROLE.PRESS && r !== ROLE.CHASE
      && r !== ROLE.AIR && r !== ROLE.SECOND && r !== ROLE.RECEIVE) SPR[i] = 99;
  }
}
