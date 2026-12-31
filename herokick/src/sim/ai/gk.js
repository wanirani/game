// src/sim/ai/gk.js — 골키퍼의 판단 (GDD 10장, 9.9절, ARCHITECTURE 6.4 · 8.5절).
//# allFunctionsCalledOnLoad
//
// 실행은 keeper.js 가 한다. 여기는 언제 · 어디로를 정해 p.cmd 의 스틱과 cmd.gk 를 채운다:
//   자리 잡기    GDD 10.1 의 호 위 (keeper.gkArcPoint)
//   반응 · 다이빙 일반 슛이 골문으로 오면 반응 시간(수비 [18, 9] + 난이도 · 골든골 · 앞섬 보정 ± gk.jitterTicks) 뒤, 그때까지 본 궤적이
//               자기 면을 지나는 점으로. 가까우면 옆걸음, 멀면 몸을 던진다
//   나오기      공 가진 상대(슛을 모으거나 차는 중이면 제외)가 9 m 안 · 사이에 수비 없음 · 공까지 7 m 이내면 달려 나가(골라인에서 5.5 m 까지) 1 m 안에서 덮친다
//   줍기        구역 안의 주인 없는 공에 자기가 가장 먼저 닿으면
//   내주기      30틱부터 14 m 안의 빈 동료(4 m 안에 상대 없음 · 던지는 길 1.2 m 안에 상대 없음 · 남는 수비 · 측면 먼저)에게 던지고,
//               없으면 75–90틱 사이에 가장 앞선 빈 동료 쪽으로 길게 (GAMEPLAY_SPEC §5.7)
//   크로스 잡기  상대 크로스가 골라인 4.5 m · 자기 3 m 안의 잡을 높이로 오고, 반응 뒤 공보다 4틱 먼저 닿으면 그 자리로 (§5.7)
//   aiGkSpecial GDD 9.9 (기력 1칸 · 난이도 확률 · 궁극기는 언제나 · 골든골 2단계부터는 봉인 · 일반 슛은 못 막을 때만)

import { BALANCE } from '../../data/index.js';
import { clamp } from '../../core/math.js';
import { rand } from '../../core/rng.js';
import { gkArcPoint, gkInOwnArea, shotOnGoal } from '../keeper.js';
import { pitchOf } from '../hazards.js';
import { AI, L, PR, GOAL_HALF, dirOf, diffOf, gkReaction, rndInt, steer, dist, hash01, laneBlocked, flightPath, FLIGHT, ROLE } from './util.js';
import { ETA, EX, EZ, ROLE_OF } from './team.js';
import { gkFeet } from './field.js';

const GK = BALANCE.gk;
const AG = AI.gk;
const F = BALANCE.field;
const AREA_DEPTH = F.goalArea.depth;
const AREA_HALF = F.goalArea.halfWidth;

const ARC = { x: 0, z: 0 };
const SOG = { by: -1, t: 0, z: 0, y: 0, speed: 0 };

function maxReach(p) {
  return GK.armReach + (p.d.diveSpeed * GK.diveMaxTicks) / 60;
}

/** 슛을 처음 본 틱에 그 궤적이 골키퍼의 x 면을 지나는 자리를 적어 둔다 (감아차기로 휜 만큼은 모른다 — GDD 10.2). */
function readShot(match, p, ai) {
  const b = match.ball;
  const vx = b.vx;
  if (Math.abs(vx) < 1e-3) { ai.sz = SOG.z; ai.sy = SOG.y; ai.st = SOG.t; return; }
  let t = (p.x - b.x) / vx;
  if (t < 0) t = 0;
  const g = pitchOf(match).gravity;
  ai.sz = b.z + b.vz * t;
  ai.sy = Math.max(0.2, b.y + b.vy * t - 0.5 * g * t * t);
  ai.st = t * 60;
}

/** 일반 슛에 대한 반응. 명령을 정했으면 true. */
function reactToShot(match, p, ai) {
  if (!shotOnGoal(match, p.team, SOG)) { ai.seen = -1; return false; }
  if (ai.shT !== match.ball.shot.tick) {
    // 슛마다 한 번, 반응 시간을 ±jitterTicks 흔든다 (PLAY3 2.4): 같은 자리의 같은 슛이 언제나 같은 결과가 되지 않게
    ai.shT = match.ball.shot.tick;
    ai.jit = (rand(match.rng.sim) * 2 - 1) * GK.jitterTicks;
    ai.seen = -1;
  }
  if (ai.seen < 0) { ai.seen = 0; readShot(match, p, ai); }
  // 반응 시계는 공이 실제로 날기 시작해야 돈다: 일반 슛의 국소 역경직(공만 멈춤) 동안은 세지 않는다 —
  // 타격감 연출이 골키퍼에게 공짜 반응 시간을 주지 않게 (GDD 10.2 "슛 순간부터" 를 공이 떠난 순간으로 읽는다)
  if (match.ball.ts > 0) { ai.seen += p.ts; ai.st -= p.ts; }
  if (ai.seen < gkReaction(match, p) + ai.jit + (match.ball.shot.read ?? 0)) {        // read: 춤추는 무회전이 늦추는 틱 (ability.shotMods)
    // 아직 몸이 반응하지 않았다: 제자리 (호 위)
    gkArcPoint(match, p, ARC);
    steer(p, ARC.x, ARC.z, 0.15, 99);
    return true;
  }
  // 하프라인 뒤에서 감아 찬 공은 오래 날아와 골문 앞에서 한 번 튄다: 처음 읽은 자리에 서 있지 않고 휘는 것을 끝까지 보며 움직인다 (12.1)
  if (match.ball.shot.style === 'curl' && match.ball.shot.dist > GK.curlWatch) readShot(match, p, ai);
  const dz = ai.sz - p.z;
  const adz = Math.abs(dz);
  const tLeft = Math.max(0, ai.st);
  const sideTicks = (adz / GK.shuffleSpeed) * 60;
  const high = ai.sy > 1.7;
  // 옆걸음으로 닿거나 몸 가까이 오면 서서 받는다 (팔 길이 안)
  if (adz <= GK.armReach * 0.7 && !high) {
    steer(p, p.x, ai.sz, 0.05, 99);
    return true;
  }
  if (tLeft > sideTicks + 6 && tLeft > 28) {
    steer(p, p.x, clamp(ai.sz, -GOAL_HALF, GOAL_HALF), 0.05, 99);
    return true;
  }
  if (adz <= maxReach(p) + 0.6 || tLeft <= GK.diveMaxTicks) {
    p.cmd.gk = { act: 'dive', y: clamp(ai.sy, 0, GK.reachY), z: ai.sz };
    return true;
  }
  steer(p, p.x, clamp(ai.sz, -GOAL_HALF, GOAL_HALF), 0.05, 99);
  return true;
}

/** GDD 10.4: 달려 나가 덮치기. 명령을 정했으면 true. */
function rush(match, p) {
  const b = match.ball;
  if (b.mode !== 'owned') return false;
  const c = match.players[b.owner];
  if (c.team === p.team) return false;
  // 슛을 모으거나 차는 상대에게는 나가지 않는다 (PLAY3 2.4): 골문을 비우지 않고 슛을 기다린다
  if ((c.state === 'charge' || c.state === 'kick') && c.sub === 'shot') return false;
  const dir = dirOf(p.team);
  const gx = -L * dir;
  const cd = dist(c.x, c.z, gx, 0);
  if (cd > GK.rush.carrierDist) return false;
  if (dist(p.x, p.z, b.x, b.z) > GK.rush.gkBallDist) return false;
  // 사이에 우리 수비가 있으면 나오지 않는다
  const ux = (gx - c.x) / (cd || 1e-6); const uz = -c.z / (cd || 1e-6);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== p.team || q.isGK || q.state === 'out' || q.state === 'down') continue;
    const rx = q.x - c.x; const rz = q.z - c.z;
    const along = rx * ux + rz * uz;
    if (along < 0.3 || along > cd) continue;
    if (Math.abs(rx * uz - rz * ux) < 1.2) return false;
  }
  const db = dist(p.x, p.z, b.x, b.z);
  if (db <= GK.rush.smotherRange + PR && c.state !== 'charge' && c.state !== 'kick' && c.state !== 'spin') {
    p.cmd.gk = { act: 'smother' };
    return true;
  }
  let tx = b.x; const tz = b.z;
  if ((tx - gx) * dir > GK.rush.maxOut) tx = gx + GK.rush.maxOut * dir;
  steer(p, tx, tz, 0.05, 1.5);
  return true;
}

/** 구역 안의 주인 없는 공을 주우러. 명령을 정했으면 true. */
function collect(match, p, C) {
  const b = match.ball;
  if (b.mode !== 'free' || !C.gkTakes) return false;
  // 상대의 슛은 반응 시간을 거쳐야 한다 (빗나가는 슛을 미리 달려가 줍지 않는다)
  if (b.shot && b.shot.team !== p.team) return false;
  const tx = EX[p.id]; const tz = EZ[p.id];
  const dir = dirOf(p.team);
  if (tx * dir > -L + AREA_DEPTH + 0.5 || Math.abs(tz) > AREA_HALF + 0.5) return false;
  if (ETA[p.id] > 200) return false;
  if (dist(p.x, p.z, b.x, b.z) < 1.4 && b.y < 1.0) p.cmd.gk = { act: 'smother' };
  steer(p, tx, tz, 0.05, 2);
  return true;
}

/** 상대 크로스 잡기 (§5.7). 명령을 정했으면 true. */
function claimCross(match, p) {
  const b = match.ball;
  const pass = b.pass;
  if (b.mode !== 'free' || b.grounded || !pass || pass.kind !== 'cross' || pass.from < 0) return false;
  if (match.players[pass.from].team === p.team) return false;
  const dir = dirOf(p.team);
  const gx = -L * dir;
  const n = flightPath(match, 2);
  const react = gkReaction(match, p);
  for (let k = 1; k < n; k += 2) {
    const q = FLIGHT[k];
    if (q.t < 2 || q.y < 0.4 || q.y > GK.reachY) continue;
    if ((q.x - gx) * dir > AG.claimLine || Math.abs(q.z) > AREA_HALF) continue;
    const d = dist(p.x, p.z, q.x, q.z);
    if (d > AG.claimRadius) continue;
    const tGk = (Math.max(0, d - GK.armReach) / p.d.runSpeed) * 60 + react;
    if (tGk + AG.claimMargin <= q.t) { steer(p, q.x, q.z, 0.1, 1.0); return true; }
  }
  return false;
}

/**
 * 던져 줄 동료 (§5.7): throwBall.maxDist 안 · 4 m 안에 상대 없음 · 던지는 길(옆 throwLane m)에 상대 없음. 남는 수비(OUTLET) · 측면을 먼저.
 */
function openMate(match, gk, maxDist) {
  let best = null; let bestS = -Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== gk.team || q.id === gk.id || q.state === 'out') continue;
    if (q.state !== 'idle' && q.state !== 'move') continue;
    const d = dist(q.x, q.z, gk.x, gk.z);
    if (d > maxDist) continue;
    let near = Infinity;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
      if (o.team === gk.team || o.state === 'out') continue;
      near = Math.min(near, dist(o.x, o.z, q.x, q.z));
    }
    if (near < GK.openRadius) continue;
    if (laneBlocked(match, gk.team, gk.x, gk.z, q.x, q.z, AG.throwLane)) continue;
    const sc = (ROLE_OF[q.id] === ROLE.OUTLET ? 2 : 0) + (Math.abs(q.z) > 5 ? 1 : 0) + Math.min(near, 8) * 0.1 - d * 0.02;
    if (sc > bestS) { best = q; bestS = sc; }
  }
  return best;
}

/** 가장 앞선 빈 동료 (빈 동료가 없으면 가장 앞선 동료). */
function forwardMate(match, gk) {
  const dir = dirOf(gk.team);
  let best = null; let bestX = -Infinity; let open = null; let openX = -Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== gk.team || q.id === gk.id || q.state === 'out') continue;
    const x = q.x * dir;
    if (x > bestX) { best = q; bestX = x; }
    let free = true;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
      if (o.team !== gk.team && o.state !== 'out' && dist(o.x, o.z, q.x, q.z) < GK.openRadius) { free = false; break; }
    }
    if (free && x > openX) { open = q; openX = x; }
  }
  return open || best;
}

/** GDD 10.5: 들고 있는 동안 내줄 곳을 고른다. */
function distribute(match, p, ai) {
  if (ai.rel < 0) ai.rel = rndInt(match, AG.puntAfter, GK.hold.maxTicks);
  if (p.stateTick < GK.hold.minTicks) return;
  const mate = openMate(match, p, GK.throwBall.maxDist);
  if (mate) { p.cmd.gk = { act: 'throw', to: mate.id }; return; }
  if (p.stateTick < ai.rel) return;
  const q = forwardMate(match, p);
  const dir = dirOf(p.team);
  if (q) p.cmd.gk = { act: 'punt', x: q.x + q.vx * 0.5 + dir * 2, z: q.z };
  else p.cmd.gk = { act: 'punt', x: p.x + GK.punt.maxDist * dir, z: p.z };
}

/** 골키퍼 하나의 명령 (cmd 는 이미 중립). */
export function thinkGK(match, p, C, D, n) {
  const ai = p.ai;
  if (p.state !== 'gkHold') ai.rel = -1;
  if (p.state === 'gkHold') { distribute(match, p, ai); return; }
  if ((p.hasBall && match.ball.mode === 'owned') || p.state === 'charge' || p.state === 'kick') { gkFeet(match, p, C, D, n); return; }
  if (p.state !== 'idle' && p.state !== 'move') { ai.seen = -1; return; }
  if (reactToShot(match, p, ai)) return;
  const b = match.ball;
  if (b.mode === 'free' && b.shot && b.shot.style === 'chip' && b.shot.team !== p.team) return;   // 아직 읽지 못한 칩슛: 제자리에서 올려다본다 (gk.readChip)
  if (claimCross(match, p)) return;
  if (rush(match, p)) return;
  if (collect(match, p, C)) return;
  gkArcPoint(match, p, ARC);
  // 구역을 벗어났으면 돌아온다 (손을 쓸 수 있는 곳)
  if (!gkInOwnArea(p) && dist(p.x, p.z, ARC.x, ARC.z) > 1) { steer(p, ARC.x, ARC.z, 0.15, 3); return; }
  steer(p, ARC.x, ARC.z, 0.15, 3);
}

// ── 필살 세이브 (GDD 9.9, 8.5절의 aiGkSpecial) ──────────────────────────────────

/** 이 일반 슛을 골키퍼가 손으로 막지 못하리라 보는가 (빠르기 · 거리 · 남은 시간). */
function unstoppable(match, gk) {
  if (!shotOnGoal(match, gk.team, SOG)) return false;
  if (SOG.speed > gk.d.catchSpeed + 2) {
    const dz = Math.abs(SOG.z - gk.z);
    const reachInTime = GK.armReach + (gk.d.diveSpeed * Math.max(0, SOG.t - gkReaction(match, gk))) / 60;
    return dz > Math.min(reachInTime, maxReach(gk)) * 0.85;
  }
  return false;
}

/**
 * 8.5절: { use, grade }. 연출 정지의 경계에서 불릴 수 있으므로 rng.ai 를 쓰지 않는다 — 그 줄기의 지금 상태와
 * thinkAI 의 틱 세기 · 골키퍼 id 를 섞은 값으로 굴린다 (같은 상태면 같은 답, 줄기는 그대로).
 */
export function gkSpecialDecision(match, gkId, ctx) {
  const no = { use: false, grade: 'ok' };
  const gk = match.players[gkId];
  if (!gk || !gk.isGK || gk.state === 'out') return no;
  if (match.golden.stage >= 2) return no;
  if (!gk.d.sp || !gk.d.sp.save) return no;
  if (gk.ki < BALANCE.ki.cost.saveSpecial) return no;
  const D = diffOf(match, gk.team);
  const n = match.teams[0].ai && match.teams[0].ai.n ? match.teams[0].ai.n : 0;
  const s = match.rng.ai.s;
  const kind = ctx && ctx.kind;
  const ult = !!(ctx && ctx.ultimate);
  const h1 = hash01(s, n, gkId * 31 + 7);
  let use;
  if (ult) use = true;
  else if (kind === 'normal') use = unstoppable(match, gk) && h1 < D.gkSpecialUse;
  else use = h1 < D.gkSpecialUse;
  if (!use) return no;
  const h2 = hash01(s ^ 0x5bd1e995, n + 101, gkId * 17 + 3);
  const [pPerfect, pGood] = D.gkTiming;
  const grade = h2 < pPerfect ? 'perfect' : h2 < pPerfect + pGood ? 'good' : 'ok';
  return { use: true, grade };
}
