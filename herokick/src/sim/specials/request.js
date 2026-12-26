// src/sim/specials/request.js — 필살기의 요청 · 받아들임 · 줄 (GDD 9.1, ARCHITECTURE 8.6 · 20.4절).
//# allFunctionsCalledOnLoad
//
//   specialKindFor(match, p, wantUlt)    GDD 9.1 의 표 (공 · 진영 · 주장)
//   canUseSpecial(match, p, kind)        { ok, id, reason, cost, dist } — 순서: none → ki → state → zone → range → busy → calm. 상태를 고치지 않는다.
//                                        cost = 그 선수가 낼 기력(cost.js), dist = 필살 수비가 노리는 것까지의 거리(없으면 −1)
//   requestSpecial(match, p, kind, ch)   받아들이면 기력을 쓰고 이 틱의 목록에. 아니면 specialDenied
//   requestInternal(match, p, kind, o)   sim-specials 안에서 거는 요청 (골키퍼의 세이브)
//   commitSpecialRequests(match)         목록을 queuePriority · 공까지의 거리 · rng.sim(피셔–예이츠) 순으로 startCine
//
// 디버그 시나리오의 잠금 (8.7절 debugScenario type 'special'): 시나리오가 순간이동시킨 선수(p.tp && cfg.debug)의 요청이
// 받아들여지면 그 필살기가 끝나고 LOCK_AFTER 틱이 지날 때까지 다른 선수의 새 필살기는 조용히(사건 없이) 'busy' 다 —
// 한 필살기의 흐름을 따로 떼어 검사하려는 시나리오에 AI 의 다른 필살기가 끼어들지 않게. 실제 경기에는 cfg.debug 가 없다.

import { getSpecial } from '../../data/index.js';
import { clamp, hyp2 } from '../../core/math.js';
import { rand } from '../../core/rng.js';
import { emit } from '../events.js';
import { startCine } from '../time.js';
import { canAct, spendKi } from '../players.js';
import { SP, KI, dirOf, costOf, specialIdOf, makeRec, casterRec, recById, refund, readyCaster, endShow } from './common.js';
import { planeReal } from './shot.js';
import { canDuel } from './duel.js';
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
    return hyp2(b.x - p.x, b.z - p.z);
  }
  if (b.mode !== 'owned' || b.owner < 0) return -1;
  const c = match.players[b.owner];
  if (c.team === p.team || c.isGK || c.state === 'out') return -1;
  return hyp2(c.x - p.x, c.z - p.z);
}

function shotBusy(match) {
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const R = l_[i_]; if ((R.kind === 'shot' || R.kind === 'ultimate') && R.phase !== 'done') return true; }
  for (let i_ = 0, l_ = match.spx.req; i_ < l_.length; i_++) { const q = l_[i_]; if (q.kind === 'shot' || q.kind === 'ultimate') return true; }
  return match.ball.mode === 'special';
}

function hasQueued(match, id) {
  for (let i_ = 0, l_ = match.spx.req; i_ < l_.length; i_++) { const q = l_[i_]; if (q.by === id) return true; }
  const c = match.cine;
  if (c && c.kind === 'cutin' && c.by === id) return true;
  for (let i_ = 0, l_ = match.cineQ; i_ < l_.length; i_++) { const k = l_[i_]; if (k.kind === 'cutin' && k.by === id) return true; }
  return false;
}

const isShot = (R) => R.kind === 'shot' || R.kind === 'ultimate';

/** 상대의 이 필살기에 필살 수비로 맞설 수 있는가: 달리는 돌파와 필살 슛의 준비 동작. 벽과 끌어당김은 나는 공에도 (defenseDist). */
const answerable = (R) => R.kind === 'dribble' || (isShot(R) && (R.phase === 'windup' || R.phase === 'fly'));

/**
 * 앞 필살기를 다 볼 때까지 얼마나 더 기다리는가 (PLAY3 2.7 '한 번에 하나'). 누군가의 필살기가 살아 있으면 새로 쓰지 못하고, 끝난 뒤에도 calm 틱을 쉰다:
 * 사람은 결과를 보는 동안, 컴퓨터는 그보다 길게, 자기 팀이 방금 썼으면 훨씬 길게. 맞서는 수비와 필살 세이브만 기다리지 않는다.
 * 같은 틱에 함께 누른 것은 아직 살아 있지 않으므로 둘 다 받아들인다.
 * → 남은 세계 틱 (0 = 써도 된다, Infinity = 누군가의 필살기가 아직 살아 있다)
 */
function calmLeft(match, p, kind) {
  const spx = match.spx; const C = SP.calm;
  for (let i_ = 0, l_ = spx.live; i_ < l_.length; i_++) { const R = l_[i_]; if (!(kind === 'defense' && R.team !== p.team && answerable(R))) return Infinity; }
  if (kind === 'defense' && spx.live.some((R) => R.team !== p.team && answerable(R))) return 0;
  const until = p.ctrl >= 0 ? spx.calm.at + C.human : Math.max(spx.calm.at + C.ai, spx.calm.own[p.team] + C.aiOwn);
  return Math.max(0, until - match.simTick);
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
  const wait = internal ? 0 : calmLeft(match, p, kind);
  if (wait > 0) return { ...NO(id, 'calm', cost, dist), wait };                // wait: 컴퓨터가 조금만 더 기다리면 되는지 본다 (ai/field.js)
  return { ok: true, id, reason: 'ok', cost, dist };
}

function pushReq(match, p, kind, id, o) {
  const cmd = p.cmd;
  const m = hyp2(cmd.mx || 0, cmd.mz || 0);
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
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const R = l_[i_]; if (R.by === lk.player) return; }
  for (let i_ = 0, l_ = match.spx.req; i_ < l_.length; i_++) { const q = l_[i_]; if (q.by === lk.player) return; }
  lk.until = match.simTick + LOCK_AFTER;
}

function ballDist(match, id) {
  const p = match.players[id];
  const b = match.ball;
  return hyp2(p.x - b.x, p.z - b.z);
}

export function commitSpecialRequests(match) {
  const spx = match.spx;
  if (!spx.req.length) return;
  const list = spx.req;
  spx.req = [];
  if (!match.cine && match.cineQ.length === 0) spx.order = 0;
  endShow(match);
  for (let i_ = 0, l_ = list; i_ < l_.length; i_++) { const q = l_[i_]; q.pri = PRIORITY.indexOf(q.kind); q.dist = ballDist(match, q.by); }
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
  const made = list.map((q) => {
    const R = makeRec(match, q);
    R.data.eta = q.eta; R.data.z = q.z;
    R.phase = 'cutin';
    R.data.first = !match.cutinSeen.includes(q.id);        // 이 경기에서 처음 쓰는가: 컷인 · 만남의 반반 그림이 이것으로 갈린다
    return R;
  });
  for (const R of made) {
    const p = match.players[R.by];
    const { len, band } = pictureOf(match, R);
    R.data.unseen = R.data.first && band > 0;              // 처음인데 띠로만 알렸다: 맞붙으면 그때 큰 그림을 보여 준다 (duel.js)
    readyCaster(match, p);
    startCine(match, {
      kind: 'cutin', len, by: R.by, team: p.team, specialId: R.id, aimX: R.aimX, aimZ: R.aimZ,
      data: { kind: R.kind, first: R.data.first, full: R.kind === 'ultimate', rid: R.rid, band },
    });
  }
}

/**
 * 이 필살기를 누구의 그림으로 어떻게 알리는가 → { len: 경기를 멈추고 보여 주는 틱, band: 멈추지 않고 가장자리 띠로 보여 주는 틱 }. 둘 다 0 이면 그림이 없다.
 *   슛 · 궁극기             컷인
 *   맞서는 것               띠: 날아가는 공이나 달리는 선수를 끊지 않는다. 필살 세이브는 만남까지 남은 틱이 모자라면 띠도 없다 (만남의 그림이 보여 준다)
 *   보통 슛에 쓴 세이브     없음 (자세와 글자면 충분하다)
 *   돌파 · 수비             처음은 컷인, 그 뒤로는 띠
 */
function pictureOf(match, R) {
  const C = SP.cutin; const opt = match.cfg.options.cutin; const off = opt === 'off';
  const band = off ? 0 : C.band;
  if (R.kind === 'save') {
    const S = R.shotRid >= 0 ? recById(match, R.shotRid) : null;
    const left = S ? Math.floor(planeReal(match, S, 1, 0)) : 0;
    return { len: 0, band: left >= C.bandMin ? Math.min(band, left) : 0 };
  }
  if (!isShot(R)) {
    const answer = match.spx.live.some((o) => o.team !== R.team && (R.kind === 'defense' ? o.kind === 'dribble' || isShot(o) : canDuel(R, o)));
    if (answer || !R.data.first) return { len: 0, band };
  }
  if (off) return { len: C.off, band: 0 };
  return { len: opt === 'short' ? C.short : R.data.first ? C[R.kind].first : C[R.kind].repeat, band: 0 };
}

export { KI };
