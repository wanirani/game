// src/sim/specials/request.js — 필살기의 요청 · 받아들임 · 줄 (GDD 9.1, ARCHITECTURE 8.6 · 20.4절).
//
//   specialKindFor(match, p, wantUlt)    GDD 9.1 의 표 (공 · 진영 · 주장)
//   canUseSpecial(match, p, kind)        { ok, id, reason, cost, dist } — 순서: none → ki → state → zone → range → busy. 상태를 고치지 않는다.
//                                        cost = 그 선수가 낼 기력(cost.js), dist = 필살 수비가 노리는 것까지의 거리(없으면 −1)
//   requestSpecial(match, p, kind, ch)   받아들이면 기력을 쓰고 이 틱의 목록에. 아니면 specialDenied
//   requestInternal(match, p, kind, o)   sim-specials 안에서 거는 요청 (골키퍼의 세이브)
//   commitSpecialRequests(match)         목록을 queuePriority · 공까지의 거리 · rng.sim(피셔–예이츠) 순으로 startCine
//
// 디버그 시나리오의 잠금 (8.7절 debugScenario type 'special'): 시나리오가 순간이동시킨 선수(p.tp && cfg.debug)의 요청이
// 받아들여지면 그 필살기가 끝나고 LOCK_AFTER 틱이 지날 때까지 다른 선수의 새 필살기는 조용히(사건 없이) 'busy' 다 —
// 한 필살기의 흐름을 따로 떼어 검사하려는 시나리오에 AI 의 다른 필살기가 끼어들지 않게. 실제 경기에는 cfg.debug 가 없다.

import { getSpecial } from '../../data/index.js';
import { clamp } from '../../core/math.js';
import { rand } from '../../core/rng.js';
import { emit } from '../events.js';
import { startCine } from '../time.js';
import { canAct, spendKi } from '../players.js';
import { SP, KI, dirOf, costOf, specialIdOf, makeRec, casterRec, refund, readyCaster } from './common.js';
import { gkBlocked } from './save.js';

const IN_AIM = 0.3;
const QUEUE_MAX = 8;
const LOCK_AFTER = 600;
const PRIORITY = SP.queuePriority;

/** GDD 9.1. 골키퍼의 세이브는 S 로 나가지 않는다(타이밍 버튼 · AI) — null. */
export function specialKindFor(match, p, wantUlt) {
  if (!p || p.isGK) return null;
  const has = (k) => !!specialIdOf(p, k);
  if (p.hasBall) {
    if (wantUlt) return has('ultimate') ? 'ultimate' : null;
    const xr = p.x * dirOf(p.team);
    if (xr > 0) return has('shot') ? 'shot' : has('dribble') ? 'dribble' : null;
    return has('dribble') ? 'dribble' : has('shot') ? 'shot' : null;
  }
  if (wantUlt) return null;
  return has('defense') ? 'defense' : null;
}

const NO = (id, reason, cost = 0, dist = -1) => ({ ok: false, id, reason, cost, dist });

/**
 * 필살 수비가 노리는 것까지의 거리 (PLAY3 2.8): 공 가진 상대 필드 선수. 상대의 필살 슛이 준비 · 비행 중이면 방벽 · 끌어당김만 공까지.
 * 없으면 −1.
 */
export function defenseDist(match, p, arch) {
  const b = match.ball;
  if (b.mode === 'special') {
    if (!b.sp || b.sp.team === p.team || b.sp.stage === 'clash' || (arch !== 'wall' && arch !== 'pull')) return -1;
    return Math.hypot(b.x - p.x, b.z - p.z);
  }
  if (b.mode !== 'owned' || b.owner < 0) return -1;
  const c = match.players[b.owner];
  if (c.team === p.team || c.isGK || c.state === 'out') return -1;
  return Math.hypot(c.x - p.x, c.z - p.z);
}

function shotBusy(match) {
  for (const R of match.spx.live) if ((R.kind === 'shot' || R.kind === 'ultimate') && R.phase !== 'done') return true;
  for (const q of match.spx.req) if (q.kind === 'shot' || q.kind === 'ultimate') return true;
  return match.ball.mode === 'special';
}

function hasQueued(match, id) {
  for (const q of match.spx.req) if (q.by === id) return true;
  const c = match.cine;
  if (c && c.kind === 'cutin' && c.by === id) return true;
  for (const k of match.cineQ) if (k.kind === 'cutin' && k.by === id) return true;
  return false;
}

/** 잠금 중에 다른 선수인가 (조용한 거절). */
function locked(match, p, internal) {
  const lk = match.spx.lock;
  if (!lk || internal) return false;
  if (lk.until >= 0 && match.simTick > lk.until) { match.spx.lock = null; return false; }
  return lk.player !== p.id;
}

function stateOk(match, p, kind) {
  if (match.phase !== 'play') return false;
  if (kind === 'save') return p.isGK && !gkBlocked(p) && match.golden.stage < 2;
  if (p.scripted || !p.grounded) return false;
  const free = canAct(match, p);
  const charging = p.state === 'charge' && p.sub === 'special';
  const hitCancel = SP.hitCancel && p.state === 'strike' && p.act && p.act.hit;
  if (!free && !charging && !hitCancel) return false;
  if (kind === 'shot' || kind === 'ultimate' || kind === 'dribble') { if (!p.hasBall) return false; }
  else if (kind === 'defense') {
    if (p.hasBall) return false;
    if (match.protect && match.protect.team === p.team) return false;     // 20.2절: 킥오프 보호 구역의 수비 팀
  }
  return true;
}

export function canUseSpecial(match, p, kind, internal = false) {
  if (!p) return NO(null, 'none');
  const id = specialIdOf(p, kind);
  if (!id) return NO(null, 'none');
  const sp = getSpecial(id);
  if (!sp) return NO(null, 'none');
  const infinite = match.cfg.practice && match.cfg.practice.infiniteKi;
  const cost = costOf(sp, p);
  const dist = kind === 'defense' ? defenseDist(match, p, sp.archetype) : -1;
  if (!infinite && p.ki + 1e-9 < cost) return NO(id, 'ki', cost, dist);
  if (!stateOk(match, p, kind)) return NO(id, 'state', cost, dist);
  const xr = p.x * dirOf(p.team);
  if (kind === 'shot' && xr <= SP.shotZoneMinX && specialIdOf(p, 'dribble')) return NO(id, 'zone', cost);
  if (kind === 'ultimate' && xr <= SP.ultimateMinX) return NO(id, 'zone', cost);
  // 노릴 상대가 가까이 없으면 쓰지 않는다 — 기력도 쓰지 않는다 (PLAY3 2.8)
  if (kind === 'defense' && (dist < 0 || dist > SP.defense[sp.archetype].range)) return NO(id, 'range', cost, dist);
  if (p.state === 'special' || casterRec(match, p.id) || hasQueued(match, p.id)) return NO(id, 'busy', cost, dist);
  if ((kind === 'shot' || kind === 'ultimate') && shotBusy(match)) return NO(id, 'busy', cost);
  if (match.cineQ.length + match.spx.req.length >= QUEUE_MAX) return NO(id, 'busy', cost, dist);
  if (locked(match, p, internal)) return NO(id, 'busy', cost, dist);
  return { ok: true, id, reason: 'ok', cost, dist };
}

function pushReq(match, p, kind, id, o) {
  const cmd = p.cmd;
  const m = Math.hypot(cmd.mx || 0, cmd.mz || 0);
  const human = p.ctrl >= 0;
  match.spx.req.push({
    by: p.id, kind, id, cost: o.cost, charge: clamp(o.charge || 0, 0, SP.power.chargeMaxTicks),
    aimX: human && m >= IN_AIM ? cmd.mx / m : 0, aimZ: human && m >= IN_AIM ? cmd.mz / m : 0,
    shotRid: o.shotRid == null ? -1 : o.shotRid, grade: o.grade || null, internal: !!o.internal,
    eta: o.eta || 0, z: Number.isFinite(o.z) ? o.z : null,
  });
}

export function requestSpecial(match, p, kind, chargeTicks) {
  const can = canUseSpecial(match, p, kind);
  if (!can.ok) {
    // 같은 틱에 같은 선수가 한 번 더 누른 것(디버그 시나리오의 요청 + AI 의 S 등)은 새 요청이 아니다 — 앞의 것이 선다
    const dup = can.reason === 'busy' && match.spx.req.some((q) => q.by === p.id);
    if (!dup && !locked(match, p, false)) emit(match, 'specialDenied', { by: p.id, kind: kind || null, reason: can.reason });
    return false;
  }
  const cost = can.cost;                              // 낸 값을 요청에 적어 둔다: 컷인 동안 조종이 바뀌어도 돌려줄 때 같은 값이다
  spendKi(match, p, cost, 'special');
  pushReq(match, p, kind, can.id, { charge: chargeTicks || 0, cost });
  if (match.cfg.debug && p.tp && !match.spx.lock) startLock(match, p);
  return true;
}

/** sim-specials 안의 요청 (세이브). o = { shotRid, grade, deny, eta, z }. */
export function requestInternal(match, p, kind, o) {
  const can = canUseSpecial(match, p, kind, true);
  if (!can.ok) {
    if (o.deny) emit(match, 'specialDenied', { by: p.id, kind, reason: can.reason });
    return false;
  }
  const cost = can.cost;
  spendKi(match, p, cost, 'special');
  pushReq(match, p, kind, can.id, { cost, shotRid: o.shotRid, grade: o.grade, internal: true, eta: o.eta, z: o.z });
  return true;
}

/** 시나리오 잠금을 건다: 이미 이 틱의 목록에 든 다른 선수의 요청은 조용히 돌려준다. */
function startLock(match, p) {
  const spx = match.spx;
  spx.lock = { player: p.id, until: -1 };
  for (let i = spx.req.length - 1; i >= 0; i--) {
    const q = spx.req[i];
    if (q.by === p.id || q.internal) continue;
    spx.req.splice(i, 1);
    const qp = match.players[q.by];
    refund(match, qp, q.cost);
  }
}

/** 시나리오의 필살기가 끝나면 잠금이 풀릴 틱을 정한다 (updateSpecials 가 부른다). */
export function tickLock(match) {
  const lk = match.spx.lock;
  if (!lk || lk.until >= 0) return;
  for (const R of match.spx.live) if (R.by === lk.player) return;
  for (const q of match.spx.req) if (q.by === lk.player) return;
  lk.until = match.simTick + LOCK_AFTER;
}

function ballDist(match, id) {
  const p = match.players[id];
  const b = match.ball;
  return Math.hypot(p.x - b.x, p.z - b.z);
}

export function commitSpecialRequests(match) {
  const spx = match.spx;
  if (!spx.req.length) return;
  const list = spx.req;
  spx.req = [];
  if (!match.cine && match.cineQ.length === 0) spx.order = 0;
  for (const q of list) { q.pri = PRIORITY.indexOf(q.kind); q.dist = ballDist(match, q.by); }
  list.sort((a, b) => (a.pri - b.pri) || (a.dist - b.dist) || (a.by - b.by));
  // 같은 종류 · 같은 거리(1e-6 안)의 묶음은 rng.sim 으로 섞는다 (묶음마다 rand 를 크기 − 1 번)
  for (let i = 0; i < list.length;) {
    let j = i + 1;
    while (j < list.length && list[j].pri === list[i].pri && Math.abs(list[j].dist - list[i].dist) <= 1e-6) j++;
    for (let k = j - 1; k > i; k--) {
      const r = i + Math.floor(rand(match.rng.sim) * (k - i + 1));
      const t = list[k]; list[k] = list[r]; list[r] = t;
    }
    i = j;
  }
  const opt = match.cfg.options.cutin;
  for (const q of list) {
    const R = makeRec(match, q);
    R.data.eta = q.eta; R.data.z = q.z;
    R.phase = 'cutin';
    const C = SP.cutin[q.kind];
    const first = !match.cutinSeen.includes(q.id);
    const T = match.teams[match.players[q.by].team];
    let len = first ? C.first : C.own !== undefined && T.human >= 0 && match.teams[1 - match.players[q.by].team].human < 0 ? C.own : C.repeat;
    if (opt === 'short') len = SP.cutin.short;
    else if (opt === 'off') len = SP.cutin.off;
    const p = match.players[q.by];
    readyCaster(match, p);
    startCine(match, {
      kind: 'cutin', len, by: q.by, team: p.team, specialId: q.id, aimX: q.aimX, aimZ: q.aimZ,
      data: { kind: q.kind, first, full: q.kind === 'ultimate', rid: R.rid },
    });
  }
}

export { KI };
