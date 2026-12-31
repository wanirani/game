// src/sim/specials/common.js — sim-specials 의 공용 부품 (ARCHITECTURE 8.6 · 9.6 · 20.3 · 20.6절).
//# allFunctionsCalledOnLoad
//
// 필살기 하나의 진행은 match.spx.live 의 기록(Rec) 하나다. 모두 수 · 문자열 · 배열 · 평범한 객체라 JSON 그대로 옮겨진다.
//
//   match.spx = { req: Req[], live: Rec[], seq: int, order: int, launchRid: int, normalShot: int, clashClear: int, lock: Lock|null,
//                 nEta: number, nZ: number, boost: { by, scale, until }|null, duty: Duty[], defSlow: [int, int],
//                 calm: { at: int, own: [int, int] }, show: { from: int, until: int, press: int }|null }
//   calm = 마지막 필살기가 끝난 세계 틱 (아무나 · 팀마다). 다음 것을 쓰기까지 쉰다 (request.js)
//   show = 결과를 보여 주는 중 (showResult · tickShow)
//   Req = { by, kind, id, cost, charge, aimX, aimZ, shotRid, grade, internal }
//   Duty = 서 있는 방벽이 낼 결과 { ent, by, team, kind, id, arch, element, t, data } (defense.js)
//   Rec = { rid, id, kind, arch, element, ult, summon, by, team, cost, launch, guard, impact, camera,
//           phase: 'queued'|'cutin'|'windup'|'active'|'recovery'|'fly'|'clash'|'hold',
//           charge, aimX, aimZ, power, ents: int[], summonEnt, shotRid, grade, gk, data }
//
// 계약과 다름: 4장에 없는 맨 위 칸 match.spx 를 더했다 (sim-specials 의 기록 — 렌더는 읽지 않는다).

import { BALANCE, getSpecial } from '../../data/index.js';
import { clamp, hyp2 } from '../../core/math.js';
import { emit } from '../events.js';
import { clearSlow, requestSlow, requestHold, slowSoon, SLOW_TAG } from '../time.js';
import { applyHit } from '../combat.js';
import { setState } from '../players.js';
import { costOf } from './cost.js';

export { costOf };

export const SP = BALANCE.special;
export const F = BALANCE.field;
export const L = F.halfLength;
export const W = F.halfWidth;
export const G = F.goal;
export const PR = BALANCE.player.radius;
export const BR = BALANCE.ball.radius;
export const KI = BALANCE.ki;
export const DIFF = BALANCE.ai.difficulty;

export const dirOf = (team) => (team === 0 ? 1 : -1);

/** 그 선수가 kind 로 쓰는 필살기 id (없으면 null). */
export function specialIdOf(p, kind) {
  if (!p || !p.d || !p.d.sp) return null;
  return p.d.sp[kind] || null;
}

export function initState(match) {
  match.spx = { req: [], live: [], seq: 1, order: 0, launchRid: -1, normalShot: -1, clashClear: -1, lock: null, nEta: 0, nZ: 0, boost: null, duty: [], defSlow: [-SP.slowGap, -SP.slowGap], calm: null, show: null };
  clearCalm(match);
}

/** 쉬는 시간을 지운다: 경기를 시작할 때와 play 를 떠날 때 (골 장면의 길이는 화면이 있을 때와 없을 때가 다르므로 넘겨서 세지 않는다). */
export function clearCalm(match) { match.spx.calm = { at: -1e6, own: [-1e6, -1e6] }; }

/** GDD 11.6: 사람 팀은 '보통', AI 팀은 고른 난이도 (색깔을 입힌 줄, ai/util.diffOf 와 같은 규칙). */
export function diffOf(match, team) {
  if (match.teams[team].human >= 0) return match.core.mateRow || DIFF.normal;
  const R = match.core.diffRow;
  if (R) return R[team];
  const d = match.cfg.difficulty;
  return DIFF[Array.isArray(d) ? d[team] : d] || DIFF.normal;
}

export function recById(match, rid) {
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const R = l_[i_]; if (R.rid === rid) return R; }
  return null;
}

/** 그 선수가 시전 중인(컷인 · 준비 · 발동 · 회복) 기록. */
export function casterRec(match, id) {
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const R = l_[i_];
    if (R.by === id && (R.phase === 'queued' || R.phase === 'cutin' || R.phase === 'windup' || R.phase === 'active' || R.phase === 'recovery' || R.phase === 'hold')) return R;
  }
  return null;
}

/** Req → Rec. */
export function makeRec(match, q) {
  const sp = getSpecial(q.id);
  const ch = sp.choreo || {};
  const p = match.players[q.by];
  const R = {
    rid: match.spx.seq++, id: sp.id, kind: q.kind, arch: sp.archetype, element: sp.element, ult: q.kind === 'ultimate',
    summon: sp.summon || null, by: q.by, team: p.team, cost: q.cost,
    launch: ch.launch || null, guard: ch.guard || null, impact: ch.impact || null, camera: ch.camera || null,
    phase: 'queued', charge: q.charge || 0, aimX: q.aimX || 0, aimZ: q.aimZ || 0, power: (p.d.spPow && p.d.spPow[q.kind]) || sp.power,
    ents: [], summonEnt: -1, shotRid: q.shotRid == null ? -1 : q.shotRid, grade: q.grade || null, gk: -1, data: {},
  };
  match.spx.live.push(R);
  return R;
}

/** special 사건 (9.6절: 공통 칸 + phase 의 덧붙는 칸). */
export function emitSpecial(match, R, phase, extra) {
  const ev = {
    phase, id: R.id, by: R.by, team: R.team, kind: R.kind, archetype: R.arch, element: R.element,
    ultimate: R.ult, summon: R.summon, launch: R.launch, guard: R.guard, impact: R.impact, camera: R.camera,
  };
  if (extra) Object.assign(ev, extra);
  emit(match, 'special', ev);
}

export function impact(match, R, what, victims, x, y, z, powerLeft) {
  if (victims.length) R.data.vic = victims[0];          // specialResult 의 victim: 마지막으로 맞은 선수
  else if (what === 'ball') R.data.ballHit = true;
  emitSpecial(match, R, 'impact', { what, victims, x, y, z, powerLeft: Number.isFinite(powerLeft) ? powerLeft : R.power });
}

/**
 * 필살 슛 비행의 구간 (PLAY3 4.2): start = 발사 틱, end = 격돌 · 죽음 (공이 멈추거나 튀는 틱의 자리).
 * (tx, ty, tz) = 겨냥한 점, scale = 비행 가운데의 세계 빠르기, ticks = 만남까지의 실제 틱(start 에만, end 는 0). end 는 start 하나에 한 번 — 늦어도 finish 가 낸다.
 */
export function emitFlight(match, R, phase, scale, ticks = 0) {
  const b = match.ball;
  if (phase === 'start') { const T = b.sp.target; R.data.fly = [T.x, T.y, T.z]; }
  const T = R.data.fly;
  if (!T) return;
  if (phase === 'end') R.data.fly = null;
  emit(match, 'flight', {
    phase, by: R.by, id: R.id, archetype: R.arch, element: R.element, ultimate: R.ult,
    x: b.x, y: b.y, z: b.z, tx: T[0], ty: T[1], tz: T[2], scale, ticks,
  });
}

// ── 결과를 보여 주는 시간 (PLAY3 2.7) ─────────────────────────────────────────

const pickBy = (o, match) => (typeof o === 'number' ? o : o[match.cfg.options.flightSlow] ?? o.normal);

/** 두 영웅의 반반 그림이 서는 틱: 두 필살기가 처음 만날 때만. 설정 '컷인' 끔이면 없고, 짧게이거나 '필살 슛 보여 주기' 짧게이면 짧다. */
export function splitTicks(match, first) {
  const o = match.cfg.options;
  if (!first || o.cutin === 'off') return 0;
  return o.cutin === 'short' ? SP.flight.split.short : pickBy(SP.flight.split, match);
}

/**
 * 결과를 멈췄다가 아주 느리게 흘려 보여 준다. what = 'goal'(그물까지만 — 골 장면이 이어받는다) | 'save' | 'block' | 'open'(막을 사람이 없어 그대로 골: 멈추지 않는다).
 * 연출 정지가 아니라 세계의 시간이다: 화면 없는 실행도 같은 틱을 지나고, 그동안 선수를 움직일 수 있다.
 */
export function showResult(match, what) {
  const FL = SP.flight; const goal = what === 'goal' || what === 'open';
  const n = goal ? FL.goalSlow : pickBy(FL.resultShow, match);
  const k = what === 'block' ? FL.blockSlow : FL.resultSlow;
  if (what !== 'open') requestHold(match, FL.resultStop);
  slowSoon(match, k, SLOW_TAG.result);                   // 판정이 난 틱부터: 공이 한 틱만 제 속도로 튀어 나가지 않게
  requestSlow(match, k, n, SLOW_TAG.result, -1);
  match.spx.show = goal ? null : { from: match.simTick, until: match.simTick + n, press: -1e6, tap: false };
}

/** 결과를 건너뛴다: 바로 제 속도로 돌리지 않고 skipBack 틱은 느린 채 둔다 — 그동안 카메라가 돌아와 내 선수와 공을 보여 준다. */
function skipShow(match) {
  const S = match.spx.show; const n = SP.flight.skipBack;
  if (S.until - match.simTick <= n) return;
  S.until = match.simTick + n;
  for (const s of match.time.slows) if (s.tag === SLOW_TAG.result) s.ticks = Math.min(s.ticks, n);
}

/** 결과를 보여 주는 시간을 바로 끝낸다 (새 필살기). */
export function endShow(match) {
  if (!match.spx.show) return;
  match.spx.show = null;
  clearSlow(match, SLOW_TAG.result);
}

/**
 * 결과는 충분히 보인 뒤(skipFrom)에 새로 누른 단추로 건너뛴다. 격돌의 연타가 이어지는 누름(앞의 누름에서 skipGap 안)은 세지 않는다.
 * tap = 사람이 이 틱에 새로 누른 단추 (input.js 가 적는다). 선수의 hold 로는 셀 수 없다: 축구게임식은 A · B 를 선수 바꾸기 · 타격으로 풀어 쓴다.
 */
export function tickShow(match) {
  const S = match.spx.show;
  if (!S) return;
  if (match.simTick >= S.until) { match.spx.show = null; return; }
  if (!S.tap) return;
  S.tap = false;
  const run = match.simTick - S.press < SP.flight.skipGap;
  S.press = match.simTick;
  if (!run && match.simTick - S.from >= SP.flight.skipFrom) skipShow(match);
}

// ── 결과 (PLAY3 4.2 specialResult) ────────────────────────────────────────────
//
// 필살기 하나에 정확히 한 번, 결과가 정해진 틱에 낸다. decide 가 처음 한 번만 받고, 끝까지 정해지지 않은 기록은 finish 가 정한다.
// 방벽은 기록이 끝난 뒤에도 서 있으므로 결과를 낼 책임이 match.spx.duty 로 넘어간다 (defense.js 의 tickDuty · wallResult).
//   슛 · 궁극기  goal(ok) · catch · save(쳐냄) · block(몸 · 벽에 막혀 죽음) · expired      victim = 골키퍼 또는 마지막으로 맞은 선수
//   세이브      catch(ok) · save(ok) · goal · expired                                    victim = 그 슛을 찬 선수
//   수비        steal(ok, 우리 공이 된 틱) · freeze(ok) · down(ok) · stun(ok, 휘청) · block(ok, 슛이나 패스를 막음) ·
//               weaken(ok, 필살 슛을 약하게) · miss · expired                             victim = 공을 가졌던 · 맞은 상대, 슛이면 찬 선수
//   돌파        ok = 공을 지키고 끝남. down · stun(맞힌 상대가 있음) · miss(없음) · block(힘겨루기에서 짐) · expired

/** 결과를 정한다. src = Rec 또는 duty (둘 다 by · team · kind · id · arch · element 와 결과를 적어 둘 data 가 있다). 이미 정해졌으면 거짓. */
export function decide(match, src, result, ok, victim, x, y, z) {
  if (src.data.res) return false;
  src.data.res = result;
  // 충격은 맞은 상대에게 그린다 (PLAY3 2.8): 성공한 수비는 상대의 자리. 막거나 약하게 한 슛은 찬 선수가 아니라 막힌 공의 자리다
  const v = ok && src.kind === 'defense' && victim >= 0 && result !== 'block' && result !== 'weaken' ? match.players[victim] : null;
  emit(match, 'specialResult', {
    by: src.by, team: src.team, kind: src.kind, id: src.id, archetype: src.arch, element: src.element, ok, result, victim,
    x: v ? v.x : x, y, z: v ? v.z : z,
  });
  if (ok && src.kind === 'defense') defenseSlow(match, src.team, v ? v.team : -1);
  return true;
}

/** 쓰러졌는가 (맞은 상대의 결과를 넘어짐 · 휘청으로 나눈다). */
function fallen(match, id) {
  const s = match.players[id].state;
  return s === 'down' || s === 'launched' || s === 'getup';
}

/** 기록이 끝나는 틱에 아직 정해지지 않은 결과를 정한다. 판정이 끝보다 먼저 난 것(시간을 멈추는 세이브)은 그 틱에 미리 부른다. */
export function decideAtEnd(match, R, reason, x, y, z) {
  const D = R.data;
  if (D.res || D.duty) return;
  let ok = false; let result = 'expired';
  let victim = D.vic === undefined ? -1 : D.vic;
  if (reason !== 'expired' && reason !== 'interrupted') {
    if (R.kind === 'shot' || R.kind === 'ultimate') {
      ok = reason === 'goal';
      result = ok ? 'goal' : reason === 'catch' ? 'catch' : reason === 'parry' ? 'save' : 'block';
    } else if (R.kind === 'save') {
      const C = match.clash && match.clash.gk === R.by && match.clash.saveId === R.id ? match.clash : null;
      const r = C ? C.result : 'catch';                 // 격돌이 없으면 일반 슛 "!" 의 세이브 — 언제나 잡는다 (save.js)
      ok = r !== 'goal';
      result = r === 'goal' ? 'goal' : r === 'catch' || r === 'deadDrop' ? 'catch' : 'save';
      victim = C ? C.shooter : D.shooter === undefined ? -1 : D.shooter;
    } else if (R.kind === 'dribble') {
      const won = reason === 'done';
      ok = won && match.players[R.by].hasBall;
      result = !won ? 'block' : victim < 0 ? 'miss' : D.fell || fallen(match, victim) ? 'down' : 'stun';
    } else if (reason === 'done' && victim >= 0) {
      ok = true;
      result = D.fell || fallen(match, victim) ? 'down' : 'stun';
    } else result = 'miss';                              // 빗나갔거나 돌파와의 힘겨루기에서 졌다
  }
  decide(match, R, result, ok, victim, x, y, z);
}

/** 이 방벽이 낼 결과 (없거나 이미 냈으면 null). */
export function dutyOf(match, entId) {
  for (let i_ = 0, l_ = match.spx.duty; i_ < l_.length; i_++) { const d = l_[i_]; if (d.ent === entId && !d.data.res) return d; }
  return null;
}

/**
 * 필살 수비가 통한 틱(specialResult ok — 뺏었다 · 막았다 · 묶었다)의 느린 화면. 닿기만 한 틱에는 걸지 않는다: 먼저 써 버리면 정작 공이 넘어오는 순간이 지나간다.
 * 사람 팀이 하거나 당한 것에만(컴퓨터끼리는 흐름을 끊지 않는다. 관전은 모두), 팀마다 slowGap 틱에 한 번, 필살 슛이 나는 동안에는 걸지 않는다.
 */
function defenseSlow(match, team, against) {
  const S = SP.defense.slow; const spx = match.spx;
  const human = (t) => t >= 0 && match.teams[t].human >= 0;
  if (!human(team) && !human(against) && (human(0) || human(1))) return;
  if (match.ball.mode === 'special' || match.simTick - spx.defSlow[team] < SP.slowGap) return;
  spx.defSlow[team] = match.simTick;
  requestSlow(match, S.scale, S.ticks, SLOW_TAG.defense, -1);
}

// ── 개체 (4.5절) ──────────────────────────────────────────────────────────────

export function entById(match, id) {
  for (let i_ = 0, l_ = match.ents; i_ < l_.length; i_++) { const e = l_[i_]; if (e.id === id) return e; }
  return null;
}

/** o = { x, y, z, yaw, sx, sy, sz, life, data, summon } */
export function spawnEnt(match, R, type, o) {
  const e = {
    id: match.entSeq++, type, owner: R.by, team: R.team, specialId: R.id, element: R.element,
    summon: o.summon || null,
    x: o.x, y: o.y || 0, z: o.z, px: o.x, py: o.y || 0, pz: o.z, yaw: o.yaw || 0,
    sx: Math.max(0, o.sx || 0), sy: Math.max(0, o.sy || 0), sz: Math.max(0, o.sz || 0),
    t: 0, life: Math.max(0, o.life || 0), data: o.data || {},
  };
  match.ents.push(e);
  R.ents.push(e.id);
  // 계약과 다름: 9장은 개체 종류를 `type` 칸에 싣지만 사건 이름과 겹친다 — mockmatch · gfx-fx · audio 와 같이 `entType` 에 싣는다
  emit(match, 'entSpawn', {
    ent: e.id, entType: type, owner: e.owner, team: e.team, specialId: e.specialId, element: e.element, summon: e.summon,
    x: e.x, y: e.y, z: e.z, yaw: e.yaw,
  });
  return e;
}

/** 개체를 끝낸다. 소환물이면 summon{leave} 도 낸다. 이미 없으면 아무것도 하지 않는다. */
export function endEnt(match, id, reason) {
  const i = match.ents.findIndex((e) => e.id === id);
  if (i < 0) return false;
  const e = match.ents[i];
  match.ents.splice(i, 1);
  emit(match, 'entEnd', { ent: e.id, entType: e.type, reason, x: e.x, y: e.y, z: e.z });
  if (e.summon) {
    emit(match, 'summon', { by: e.owner, specialId: e.specialId, summon: e.summon, stage: 'leave', x: e.x, y: e.y, z: e.z, yaw: e.yaw, ent: e.id });
  }
  return true;
}

export function summonEvent(match, R, stage, e, x, y, z, yaw) {
  if (!R.summon) return;
  emit(match, 'summon', {
    by: R.by, specialId: R.id, summon: R.summon, stage,
    x: e ? e.x : x, y: e ? e.y : y, z: e ? e.z : z, yaw: e ? e.yaw : yaw, ent: e ? e.id : -1,
  });
}

/** 소환물 개체 (제자리에 서는 것). */
export function spawnSummonProp(match, R, x, z, yaw, pose) {
  if (!R.summon) return null;
  const e = spawnEnt(match, R, 'summonProp', {
    x: clamp(x, -(L + G.depth), L + G.depth), y: 0, z: clamp(z, -W, W), yaw, sx: 1, sy: 1, sz: 1, life: 0,
    data: { pose: pose || 'stand' }, summon: R.summon,
  });
  setSummonEnt(R, e);
  summonEvent(match, R, 'appear', e);
  return e;
}

/** 그 기록의 지금 소환물 개체 (퇴장 사건을 한 번만 내려고 자리를 기억한다). */
export function setSummonEnt(R, e) {
  R.summonEnt = e.id;
  R.data.left = false;
  R.data.sumPos = [e.x, e.y, e.z, e.yaw];
}

/** 소환물 개체를 끝낸다 (summon{leave} 는 endEnt 가 낸다). */
export function endSummon(match, R, reason) {
  if (R.summonEnt < 0) return;
  if (endEnt(match, R.summonEnt, reason)) R.data.left = true;
}

// ── 기력 ──────────────────────────────────────────────────────────────────────

/** 20.3절의 돌려주기: addKi 의 배율 없이 cost 만큼. 정수 칸을 넘지 않아도 gauge 사건. */
export function refund(match, p, cost) {
  const max = KI.max;
  if (!(match.cfg.practice && match.cfg.practice.infiniteKi)) p.ki = clamp(p.ki + cost, 0, max);
  emit(match, 'gauge', { player: p.id, team: p.team, ki: p.ki, delta: cost, reason: 'refund', bar: Math.floor(p.ki + 1e-9), spent: false });
}

// ── 끝내기 (20.3절) ───────────────────────────────────────────────────────────

const KEEP_ON_DONE = new Set(['wall', 'shock', 'freeze', 'decoy', 'fissure', 'clone']);
const KEEP_ON_CUT = new Set(['wall', 'shock', 'freeze', 'decoy', 'fissure']);

/**
 * 기록을 끝낸다: special{end} · 개체 · summon{leave} · launch 슬로 · 남은 타이밍 버튼.
 * opts = { refund: bool, phaseLeave: bool, doneSpecial: string|null }
 */
export function finish(match, R, reason, x, y, z, opts = {}) {
  const spx = match.spx;
  const i = spx.live.indexOf(R);
  if (i < 0) return;
  spx.live.splice(i, 1);
  if (R.phase !== 'cutin' && R.phase !== 'queued') { spx.calm.at = match.simTick; if (R.kind !== 'save') spx.calm.own[R.team] = match.simTick; }   // 시작도 못 한 것은 쉬는 까닭이 아니다
  const cut = reason === 'interrupted' || reason === 'expired' || reason === 'duel';
  for (let i_ = 0, l_ = R.ents; i_ < l_.length; i_++) { const id = l_[i_];
    const e = entById(match, id);
    if (!e) continue;
    if (e.summon) { endEnt(match, id, cut ? 'cancel' : 'done'); if (id === R.summonEnt) R.data.left = true; continue; }
    if (opts.phaseLeave) { endEnt(match, id, opts.doneSpecial === R.id ? 'done' : 'cancel'); continue; }
    if (e.type === 'splitBall') { endEnt(match, id, reason === 'dead' || cut ? 'cancel' : 'done'); continue; }
    if (cut) { if (!KEEP_ON_CUT.has(e.type)) endEnt(match, id, 'cancel'); continue; }
    if (!KEEP_ON_DONE.has(e.type) || e.life <= 0) endEnt(match, id, 'done');
  }
  if (R.summon && R.summonEnt >= 0 && !R.data.left) {
    // 소환물 개체가 먼저 지워졌으면(단계 이탈 때 rules.js 의 endAllEnts) summon{leave} 만 낸다 (20.6절: end 와 같은 틱)
    const s = R.data.sumPos || [match.players[R.by].x, 0, match.players[R.by].z, 0];
    emit(match, 'summon', { by: R.by, specialId: R.id, summon: R.summon, stage: 'leave', x: s[0], y: s[1], z: s[2], yaw: s[3], ent: R.summonEnt });
    R.data.left = true;
  }
  if (spx.launchRid === R.rid) { clearSlow(match, 'launch'); spx.launchRid = -1; }
  if (R.data.slowed) { clearSlow(match, SLOW_TAG.flight); R.data.slowed = false; }
  const pr = match.prompt;
  if (pr && ((pr.shotId === R.id && pr.by === R.by) || (R.kind === 'save' && pr.gk === R.by && pr.pressed >= 0))) expirePrompt(match);
  if (opts.refund) refund(match, match.players[R.by], R.cost);
  emitFlight(match, R, 'end', 1);          // 격돌 전에 끝난 비행 (죽은 슛 · 단계 이탈)
  R.phase = 'done';
  emitSpecial(match, R, 'end', { reason, x, y, z });
  decideAtEnd(match, R, reason, x, y, z);
}

/** 타이밍 버튼을 지운다 (gkPrompt{expire}, prompt 슬로 지움). */
export function expirePrompt(match) {
  const pr = match.prompt;
  if (!pr) return;
  if (pr.pressed < 0) emit(match, 'gkPrompt', { stage: 'expire', team: pr.team, gk: pr.gk, kind: pr.kind, by: pr.by, ideal: pr.ideal | 0, grade: null });
  clearSlow(match, 'prompt');
  match.prompt = null;
}

// ── 맞히기 ────────────────────────────────────────────────────────────────────

/**
 * 필살기의 타격 (8.4절 Hit). o = { poise, hitstun, knock:{x,z}|null, launch:{x,y,z}|null, downTicks, pop, steal,
 * point:{x,y,z}, dir:{x,z} }. → HitResult
 */
export function specialHit(match, R, victimId, o) {
  const v = match.players[victimId];
  const pt = o.point || { x: v.x, y: 1, z: v.z };
  const dir = o.dir || { x: v.x - match.players[R.by].x, z: v.z - match.players[R.by].z };
  const n = hyp2(dir.x, dir.z) || 1;
  return applyHit(match, {
    attacker: R.by, victim: victimId, source: 'special', kind: R.arch, cls: 'special_hit',
    poise: o.poise || 0, hitstun: o.hitstun || 20,
    knock: o.knock || null, launch: o.launch || null, downTicks: o.downTicks || 0,
    point: pt, dir: { x: dir.x / n, z: dir.z / n },
    pop: o.pop === undefined ? BALANCE.combat.popLoose.specialDefault : o.pop,
    steal: o.steal || 'pop', specialId: R.id, element: R.element,
    localStop: R.phase === 'fly' ? SP.flight.graze : R.kind === 'dribble' ? SP.dribble.hitStop : 0,       // 날아가며 스친 상대는 그 선수만 멈춘다 (PLAY3 2.7)
  });
}

/** 맞을 수 있는 상대 필드 선수인가 (골키퍼 빼기는 부르는 쪽이 정한다). */
export function isOpponent(R, q) {
  return q.team !== R.team && q.state !== 'out';
}

/** 점(px,pz)에서 선분 (ax,az)-(bx,bz) 까지의 수평 거리. */
export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax; const dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 1e-9 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px; const qz = az + dz * t - pz;
  return Math.sqrt(qx * qx + qz * qz);
}

// 5.3절: special 로 바로 갈 수 있는 상태와, idle 을 거쳐야 하는 자기 동작
const SPECIAL_FROM = { idle: 1, move: 1, charge: 1, strike: 1 };
const OWN_ACTION = { kick: 1, aerial: 1, barge: 1, slide: 1, dodge: 1, spin: 1, gkDive: 1 };

/**
 * 20.4절 "줄에 선 시전자는 차례가 올 때까지 상태가 바뀌지 않는다": 요청이 받아들여진 뒤 같은 6단계에서 그 선수가 시작한
 * 자기 동작(디버그 요청 뒤에 온 AI 의 태클 명령 등)은 거두고 idle 로 세운다. 맞음 상태는 건드리지 않는다(그것은 casterLost 의 몫).
 * 그래서 컷인이 끝날 때 special 로의 전이가 5.3절의 표 안에 있다.
 */
export function readyCaster(match, p) {
  if (SPECIAL_FROM[p.state] || !OWN_ACTION[p.state]) return;
  setState(match, p, 'idle');
  p.vx = 0; p.vz = 0;
}

/** 선수를 경기장 안으로 (players.clampToField 와 같은 한계). */
export function clampPlayer(p) {
  const XL = L - PR; const ZL = W - PR;
  if (p.x > XL) p.x = XL; else if (p.x < -XL) p.x = -XL;
  if (p.z > ZL) p.z = ZL; else if (p.z < -ZL) p.z = -ZL;
}

/** 공의 자리를 20.1절의 공 영역 안으로 (골문 안은 그대로). */
export function clampBallPos(b) {
  const r = b.r * b.scale;
  if (b.y < r) b.y = r;
  if (Math.abs(b.z) > W - r) b.z = Math.sign(b.z) * (W - r);
  const inMouth = Math.abs(b.z) <= G.halfWidth - r && b.y <= G.height - r;
  const ax = Math.abs(b.x);
  if (ax > L - r && !inMouth) b.x = Math.sign(b.x) * (L - r);
  else if (ax > L + G.depth - r) b.x = Math.sign(b.x) * (L + G.depth - r);
}

/** 전투 동작의 발동 구간인가 (strike · barge · slide). 기우뚱한 수치는 "넘었는가" 로 본다 (5.2절). */
export function swingActive(p) {
  const a = p.act;
  if (!a) return false;
  if (p.state !== 'strike' && p.state !== 'barge' && p.state !== 'slide') return false;
  const from = a.startup || 0; const len = a.active || 0;
  return p.stateTick > from && p.stateTick <= from + len + 1e-9;
}

/** 직렬화되는 상태 안의 정수 집합 (배열) 에 넣었는가. */
export function addOnce(list, id) {
  if (list.includes(id)) return false;
  list.push(id);
  return true;
}
