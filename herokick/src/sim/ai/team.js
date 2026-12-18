// src/sim/ai/team.js — 팀의 모양과 역할 나누기 (GDD 11.1 · 11.2 · 11.4).
//
// 틱마다 두 팀을 한 번씩 읽어 필드 선수마다 역할(ROLE)과 가야 할 자리(TX · TZ), 설 반경 · 스프린트 거리를 정한다.
//   우리 공: 공 가진 선수(CARRY) · 받아 주기(SUPPORT, 앞 ±45°·7 m, 45틱마다) · 침투(RUN, x′ = 17 의 빈틈) · 나머지는 대형(FORM)
//   상대 공: 압박(PRESS, 도착 시간 순 · 난이도별 1–2명) · 커버(COVER, 압박 5 m 뒤) · 대인(MARK, 12틱마다 다시 맡김)
//   주인 없는 공: 가장 먼저 닿는 선수가 쫓고(CHASE) 우리 패스면 받는 선수(RECEIVE), 나머지는 공수에 맞는 자리
// 결과는 모듈의 형식 배열에 둔다 — 같은 틱 안에서만 쓰는 임시 값이다. 틱을 넘는 기억(받아 주기 자리 · 대인 짝 ·
// 소유 번호)은 teams[t].ai · players[i].ai 에만 둔다 (8.3절: 직렬화 · 되감기에서 같게 이어진다).

import { clamp } from '../../core/math.js';
import { AI, L, W, ROLE, dirOf, diffOf, chaseEta, dist, topSpeed, busyTicks } from './util.js';

const FORM = AI.formation;
const SUP = AI.support;
const DEF = AI.defend;
const MARK_REFRESH = 12;           // 대인 짝을 다시 맞추는 틱
const MARK_PULL_MAX = 5;           // 공 쪽으로 당기는 거리의 상한 (m)
const MARK_FAR_X = 10;             // 팀 좌표에서 이보다 먼(상대 진영 깊은) 상대는 대형으로 지킨다
const PRESS_GOALSIDE = 0.7;        // 압박: 공 가진 선수의 골문 쪽 m

/** 필드 선수 id 마다의 결과 (틱마다 다시 채운다). */
export const ROLE_OF = new Uint8Array(10);
export const TX = new Float64Array(10);
export const TZ = new Float64Array(10);
export const ARR = new Float64Array(10);
export const SPR = new Float64Array(10);
export const ETA = new Float64Array(10);
export const EX = new Float64Array(10);
export const EZ = new Float64Array(10);
/** 대인 · 압박의 대상 선수 id (없으면 −1). */
export const TARGET = new Int8Array(10);

function makeCtx(t) {
  return {
    team: t, dir: dirOf(t),
    owner: -1, ours: false, theirs: false, loose: true, attack: false,
    carrier: -1, chaser: -1, receiver: -1, gkTakes: false,
    bestEta: 0, oppEta: 0, threat: 0,
  };
}
export const CTX = [makeCtx(0), makeCtx(1)];

const SPOT = { x: 0, z: 0 };
const EP = { x: 0, z: 0 };

/** teams[t].ai 의 기억 (initAI 가 부른다). */
export function initTeamMemory(T) {
  T.ai = {
    n: 0,                 // 팀 0 의 것만 thinkAI 의 틱 세기로 쓴다 (match.tick 은 headless 와 다르므로 쓰지 않는다)
    poss: 0, had: 0,      // 소유 번호 (필살 슛은 한 번의 소유에 한 번)
    dfPoss: -1, dfT: 0,   // 필살 수비: 마지막으로 굴린 상대 소유 번호 · 다음에 굴릴 수 있는 틱 (field.defenseSpecial)
    offId: -1, offX: 0, offZ: 0, offAt: -999, offC: -1,
    runId: -1, runX: 0, runZ: 0, runAt: -999,
  };
}

// ── 자리 계산 ──────────────────────────────────────────────────────────────────

/** GDD 11.1 의 기준 위치 (월드 좌표를 out 에). */
export function formSpot(p, bx, bz, attack, out) {
  const dir = dirOf(p.team);
  const r = FORM.roles[p.slot];
  if (!r) { out.x = p.x; out.z = p.z; return out; }
  const bxr = bx * dir;
  const bzr = bz * dir;
  const t = clamp((bxr + L) / (2 * L), 0, 1);
  let x = r.xMin + (r.xMax - r.xMin) * t + (attack ? FORM.attackShift[p.slot] : FORM.defendShift);
  if (!attack && p.slot === 'DF') x = Math.min(x, DEF.dfMaxX);
  x = clamp(x, -L + 2, L - 1.5);
  const z = clamp(r.zBase + r.zFollow * bzr, r.zClamp[0], r.zClamp[1]);
  out.x = x * dir;
  out.z = z * dir;
  return out;
}

function nearestOppDist(match, team, x, z) {
  let best = 99;
  for (const o of match.players) {
    if (o.team === team || o.state === 'out') continue;
    const dx = o.x - x; const dz = o.z - z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** 받아 주기 자리: 공 가진 선수의 앞 ±45°, 7 m. 빈 쪽 (가까운 상대가 먼 쪽), 받아 줄 선수에게 가까운 쪽. */
function offerPoint(match, c, q, mem) {
  const dir = dirOf(c.team);
  let bestS = -1e9;
  for (let s = -1; s <= 1; s += 2) {
    const ang = s * SUP.angle;
    let x = c.x + Math.cos(ang) * SUP.shortDist * dir;
    let z = c.z + Math.sin(ang) * SUP.shortDist;
    x = clamp(x, -L + 2, L - 2);
    z = clamp(z, -W + 1.5, W - 1.5);
    let score = nearestOppDist(match, c.team, x, z) - 0.12 * dist(q.x, q.z, x, z);
    if (dist(c.x, c.z, x, z) < 4) score -= 3;
    if (score > bestS) { bestS = score; mem.offX = x; mem.offZ = z; }
  }
}

/** 침투 자리: x′ = 17, z′ 는 그 공격수 쪽에서 수비 사이가 가장 빈 곳. */
function runPoint(match, q, mem) {
  const dir = dirOf(q.team);
  const r = FORM.roles[q.slot];
  const z0 = r ? r.zBase : 0;
  const x = SUP.runTargetX * dir;
  let bestS = -1e9;
  for (let k = -2; k <= 2; k++) {
    const zr = clamp(z0 * 0.6 + k * 2.5, -W + 2, W - 2);
    const z = zr * dir;
    const s = nearestOppDist(match, q.team, x, z) - 0.05 * Math.abs(z - q.z);
    if (s > bestS) { bestS = s; mem.runX = x; mem.runZ = z; }
  }
}

function setRole(p, role, x, z, arrive, sprint, target) {
  ROLE_OF[p.id] = role;
  TX[p.id] = x;
  TZ[p.id] = z;
  ARR[p.id] = arrive;
  SPR[p.id] = sprint;
  TARGET[p.id] = target;
}

function setForm(p, b, attack) {
  formSpot(p, b.x, b.z, attack, SPOT);
  setRole(p, ROLE.FORM, SPOT.x, SPOT.z, FORM.arriveRadius, FORM.sprintIfFar, -1);
}

const isField = (p) => !p.isGK && p.state !== 'out';
const aiDriven = (p) => p.ctrl === -1;

// ── 도착 시간 ──────────────────────────────────────────────────────────────────

/** 주인 없는 공에 대해 모든 필드 선수의 도착 시간 · 자리 (PRED 가 이미 채워져 있어야 한다). */
export function computeEtas(match) {
  for (const p of match.players) {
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
  if (C.ours && !T.ai.had) T.ai.poss += 1;
  if (C.ours) T.ai.had = 1;
  else if (C.theirs) T.ai.had = 0;
}

function analyzeAttack(match, C, T, D) {
  const b = match.ball;
  const c = match.players[C.carrier];
  const mem = T.ai;
  const n = match.teams[0].ai.n;
  // 받아 주기: 공 가진 선수에게 가장 가까운 동료 (사람이 조종하는 선수는 맡기지 않는다)
  let sup = null; let supD = 1e9;
  if (!c.isGK) {
    for (const q of match.players) {
      if (q.team !== C.team || q.id === c.id || !isField(q) || !aiDriven(q)) continue;
      const d = dist(q.x, q.z, c.x, c.z);
      if (d < supD) { sup = q; supD = d; }
    }
  }
  if (sup && (mem.offId !== sup.id || mem.offC !== c.id || n - mem.offAt >= SUP.offerEveryTicks)) {
    mem.offId = sup.id; mem.offC = c.id; mem.offAt = n;
    offerPoint(match, c, sup, mem);
  }
  // 침투: 공 가진 선수가 DF · MF 이고 14 m 넘게 떨어진 공격수 하나
  let run = null;
  if (c.slot === 'DF' || c.slot === 'MF') {
    let bestD = SUP.runTriggerDist;
    for (const q of match.players) {
      if (q.team !== C.team || !isField(q) || !aiDriven(q) || q === sup) continue;
      if (q.slot !== 'FW1' && q.slot !== 'FW2') continue;
      const d = dist(q.x, q.z, c.x, c.z);
      if (d > bestD) { run = q; bestD = d; }
    }
  }
  if (run && (mem.runId !== run.id || n - mem.runAt >= SUP.offerEveryTicks)) {
    mem.runId = run.id; mem.runAt = n;
    runPoint(match, run, mem);
  }
  for (const q of match.players) {
    if (q.team !== C.team || !isField(q)) continue;
    if (q.id === c.id) { setRole(q, ROLE.CARRY, q.x, q.z, 0, 0, -1); continue; }
    if (q === sup) { setRole(q, ROLE.SUPPORT, mem.offX, mem.offZ, 0.8, 4, -1); continue; }
    if (q === run) { setRole(q, ROLE.RUN, mem.runX, mem.runZ, 0.8, 3, -1); continue; }
    setForm(q, b, true);
  }
}

/** 골문 쪽 단위 벡터 (from → 우리 골문 가운데). */
function toOwnGoal(C, x, z, out) {
  const gx = -L * C.dir;
  const dx = gx - x; const dz = -z;
  const d = Math.sqrt(dx * dx + dz * dz) || 1e-6;
  out.x = dx / d; out.z = dz / d;
  return d;
}

const U = { x: 0, z: 0 };
const RANK_ID = new Int8Array(5);
const RANK_T = new Float64Array(5);

function analyzeDefend(match, C, T, D) {
  const b = match.ball;
  const c = match.players[C.carrier];
  const gkHolds = c.isGK;
  // 도착 시간 순으로 압박 · 커버 · 대인 (사람이 조종하는 선수도 순위에 든다 — 그 자리는 사람이 맡는다)
  let k = 0;
  const gd = toOwnGoal(C, c.x, c.z, U);
  const px = c.x + U.x * PRESS_GOALSIDE;
  const pz = c.z + U.z * PRESS_GOALSIDE;
  for (const q of match.players) {
    if (q.team !== C.team || !isField(q)) continue;
    const tt = (dist(q.x, q.z, px, pz) / topSpeed(match, q)) * 60 + busyTicks(q) + (q.reacq || 0);
    let i = k++;
    while (i > 0 && (RANK_T[i - 1] > tt || (RANK_T[i - 1] === tt && RANK_ID[i - 1] > q.id))) { RANK_T[i] = RANK_T[i - 1]; RANK_ID[i] = RANK_ID[i - 1]; i--; }
    RANK_T[i] = tt; RANK_ID[i] = q.id;
  }
  const nPress = gkHolds ? 0 : D.pressers;
  let presser = null;
  for (let i = 0; i < k; i++) {
    const q = match.players[RANK_ID[i]];
    if (i < nPress) {
      if (!presser) presser = q;
      // 앞질러 가기: 도착 시간만큼 공 가진 선수의 속도로 앞
      const lead = Math.min(RANK_T[i] / 60, 0.5);
      const tx = px + c.vx * lead;
      const tz = pz + c.vz * lead;
      setRole(q, ROLE.PRESS, tx, tz, 0.15, 2.5, c.id);
    } else if (i === nPress && !gkHolds) {
      const back = Math.min(PRESS_GOALSIDE + DEF.coverDist, gd - 2);
      setRole(q, ROLE.COVER, c.x + U.x * back, c.z + U.z * back, 0.8, 4, c.id);
    } else {
      ROLE_OF[q.id] = ROLE.MARK;
    }
  }
  assignMarks(match, C, c.id, b);
}

/** 대인: 맡을 사람 없는 가장 가까운 상대 (전체에서 가장 가까운 짝부터). 12틱마다 다시, 그 사이는 그대로. */
function assignMarks(match, C, carrierId, b) {
  const n = match.teams[0].ai.n;
  const refresh = (n + C.team * 5) % MARK_REFRESH === 0;
  let taken = 0;      // 비트: 이미 맡은 상대 id
  let need = 0;       // 비트: 짝이 필요한 우리 선수 id
  for (const q of match.players) {
    if (q.team !== C.team || !isField(q) || ROLE_OF[q.id] !== ROLE.MARK) continue;
    const m = q.ai.mk;
    const o = m >= 0 ? match.players[m] : null;
    const ok = !refresh && o && o.state !== 'out' && o.id !== carrierId && !(taken & (1 << m));
    if (ok) taken |= 1 << m;
    else need |= 1 << q.id;
  }
  while (need) {
    let bq = -1; let bo = -1; let bd = 1e9;
    for (const q of match.players) {
      if (!(need & (1 << q.id))) continue;
      for (const o of match.players) {
        if (o.team === C.team || o.isGK || o.state === 'out' || o.id === carrierId || (taken & (1 << o.id))) continue;
        const d = dist(q.x, q.z, o.x, o.z);
        if (d < bd) { bd = d; bq = q.id; bo = o.id; }
      }
    }
    if (bq < 0) {
      for (const q of match.players) if (need & (1 << q.id)) q.ai.mk = -1;
      break;
    }
    match.players[bq].ai.mk = bo;
    taken |= 1 << bo;
    need &= ~(1 << bq);
  }
  const D = diffOf(match, C.team);
  for (const q of match.players) {
    if (q.team !== C.team || !isField(q) || ROLE_OF[q.id] !== ROLE.MARK) continue;
    const m = q.ai.mk;
    const o = m >= 0 ? match.players[m] : null;
    if (!o || o.x * C.dir > MARK_FAR_X) { setForm(q, b, false); continue; }
    toOwnGoal(C, o.x, o.z, U);
    let x = o.x + U.x * D.markDist;
    let z = o.z + U.z * D.markDist;
    let sx = (b.x - x) * DEF.markBallShift;
    let sz = (b.z - z) * DEF.markBallShift;
    const sl = Math.sqrt(sx * sx + sz * sz);
    if (sl > MARK_PULL_MAX) { sx *= MARK_PULL_MAX / sl; sz *= MARK_PULL_MAX / sl; }
    x += sx; z += sz;
    if (q.slot === 'DF') x = Math.min(x * C.dir, DEF.dfMaxX) * C.dir;
    setRole(q, ROLE.MARK, x, z, 0.6, 4, o.id);
  }
}

function analyzeLoose(match, C, T) {
  const b = match.ball;
  const pass = b.pass;
  let recv = -1;
  if (pass && pass.from >= 0 && pass.to >= 0 && match.players[pass.from].team === C.team && match.players[pass.to].team === C.team && !match.players[pass.to].isGK && match.players[pass.to].state !== 'out') recv = pass.to;
  let best = -1; let bestT = 1e9; let opp = 1e9;
  let gkT = 1e9;
  for (const q of match.players) {
    if (q.state === 'out') continue;
    if (q.team !== C.team) { if (ETA[q.id] < opp) opp = ETA[q.id]; continue; }
    if (q.isGK) { gkT = ETA[q.id]; continue; }
    if (ETA[q.id] < bestT) { bestT = ETA[q.id]; best = q.id; }
  }
  if (recv >= 0) best = recv;
  C.bestEta = bestT; C.oppEta = opp;
  // 우리 구역 안으로 오는 공은 골키퍼가 훨씬 먼저 닿으면 맡긴다
  const gk = match.players[C.team * 5];
  const ex = best >= 0 ? EX[best] : b.x;
  const ez = best >= 0 ? EZ[best] : b.z;
  C.gkTakes = recv < 0 && gk.state !== 'out' && gkT + 10 < bestT && ex * C.dir < -L + 7 && Math.abs(ez) < 6;
  C.chaser = C.gkTakes ? -1 : best;
  C.receiver = recv;
  // 공수가 갈리지 않은 공: 상대가 먼저 닿으면 수비 자리로
  const attack = C.attack || (bestT + 6 < opp);
  for (const q of match.players) {
    if (q.team !== C.team || !isField(q)) continue;
    if (q.id === C.chaser) {
      setRole(q, q.id === recv ? ROLE.RECEIVE : ROLE.CHASE, EX[q.id], EZ[q.id], 0.05, 1.5, -1);
      continue;
    }
    if (attack) setForm(q, b, true);
    else ROLE_OF[q.id] = ROLE.MARK;
  }
  if (!attack) assignMarks(match, C, -1, b);
}

/** thinkAI 의 앞: 두 팀을 읽는다. */
export function analyzeTeam(match, t) {
  const C = CTX[t];
  const T = match.teams[t];
  const D = diffOf(match, t);
  readBall(match, C, T);
  C.chaser = -1; C.receiver = -1; C.gkTakes = false;
  for (let i = t * 5; i < t * 5 + 5; i++) { ROLE_OF[i] = ROLE.FORM; TARGET[i] = -1; }
  if (C.ours) analyzeAttack(match, C, T, D);
  else if (C.theirs) analyzeDefend(match, C, T, D);
  else analyzeLoose(match, C, T);
  return C;
}
