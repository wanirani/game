// src/sim/specials/index.js — sim-specials 의 창구 (ARCHITECTURE 8.6절의 내보내기 11개).
//# allFunctionsCalledOnLoad
//
//   initSpecials            match.spx 를 만든다
//   specialKindFor          S 가 지금 무엇을 거는가 (GDD 9.1)            ─┐
//   canUseSpecial           쓸 수 있는가 + 거절 이유 (20.4절)              │ request.js
//   requestSpecial          받아들이면 기력을 쓰고 이 틱의 목록에          │
//   commitSpecialRequests   6단계 끝: 목록을 늘어세워 컷인 정지 (20.4절)  ─┘
//   interruptSpecial        맞음 ① · 단계 이탈 ③ · 골든골 (20.3절)
//   updateSpecials          8단계: 기록마다 한 틱, 개체, 타이밍 버튼, 내부 요청
//   onCineStart/Tick/End    연출 정지의 훅 (10.3절): 컷인 · 격돌 · 맞대결(duel.js) · 시간 정지 · 선방 다시 보기(saveview.js)
//   promptPress             사람의 타이밍 버튼 (1단계)
//
// 모든 상태는 match 안(match.spx · match.ents · match.prompt · match.clash · ball.sp)에 있고, 결과를 가르는 난수는
// match.rng.sim 만 쓴다. 연출 정지 동안에는 난수를 쓰지 않는다 — 화면 있는 실행과 없는 실행이 같은 세계를 만든다 (16장 equiv).

import { setState } from '../players.js';
import { ballFree } from '../physics.js';
import { emit } from '../events.js';
import { initState, recById, finish, endEnt, endSummon, expirePrompt, readyCaster, clearCalm, tickShow } from './common.js';
import { specialKindFor, canUseSpecial, requestSpecial, commitSpecialRequests, tickLock } from './request.js';
import { startShotWindup, tickShotWindup, tickFlight } from './shot.js';
import { gkOnShotWindup, pressPrompt, tickPrompts } from './prompt.js';
import { startSaveWindup, tickSave } from './save.js';
import { onClashStart, onClashTick, onClashEnd, onTimestopStart, onTimestopEnd } from './clash.js';
import { tugRest } from './tug.js';
import { startDribble, tickDribble, tickCloneEnt } from './dribble.js';
import { onDuelStart, onDuelEnd } from './duel.js';
import { tickSaveView, tickSaveCine } from './saveview.js';
import { startDefense, tickDefense, tickFreezeEnt, tickWallEnt, tickDuty, endDuty } from './defense.js';

export { specialKindFor, canUseSpecial, requestSpecial, commitSpecialRequests };

const HIT_STATES = ['stagger', 'launched', 'down', 'getup', 'stun', 'out', 'emote'];
const NEEDS_BALL = { shot: true, ultimate: true, dribble: true };

export function initSpecials(match) {
  initState(match);
}

// ── 컷인 정지 ────────────────────────────────────────────────────────────────

/** 컷인이 끝날 때 시전자가 여전히 그 필살기를 걸 수 있는가 (① 맞음 · 공을 잃음). */
function casterLost(match, R) {
  const p = match.players[R.by];
  if (R.kind === 'save') return p.state === 'out' || p.state === 'down' || p.state === 'getup' || p.state === 'launched' || p.state === 'stun';
  if (HIT_STATES.includes(p.state)) return true;
  if (NEEDS_BALL[R.kind] && !p.hasBall) return true;
  if (R.kind === 'defense' && p.hasBall) return true;
  return false;
}

export function onCineStart(match, c) {
  switch (c.kind) {
    case 'cutin': {
      const R = recById(match, c.data && c.data.rid);
      if (!R) { c.len = 0; return; }
      const spx = match.spx;
      spx.order += 1;
      c.order = spx.order;
      c.chainLen = 1 + match.cineQ.length;
      const first = !match.cutinSeen.includes(R.id);
      if (first) match.cutinSeen.push(R.id);
      c.data.first = first;
      match.teams[R.team].stats.specials += 1;
      emit(match, 'special', {
        phase: 'cutin', id: R.id, by: R.by, team: R.team, kind: R.kind, archetype: R.arch, element: R.element,
        ultimate: R.ult, summon: R.summon, launch: R.launch, guard: R.guard, impact: R.impact, camera: R.camera,
        len: c.len, band: c.data.band | 0, first, order: c.order, chainLen: c.chainLen,
      });
      break;
    }
    case 'clash': onClashStart(match, c); break;
    case 'duel': onDuelStart(match, c); break;
    case 'timestop': onTimestopStart(match, c); break;
    default: break;
  }
}

export function onCineTick(match, c) {
  switch (c.kind) {
    case 'cutin': {
      // ① 요청 틱의 9단계에서 맞은 시전자 (charge 가 아니던 선수 — combat 이 interruptSpecial 을 부르지 않는다):
      // 정지를 이 틱으로 줄이고 onCineEnd 가 끝낸다
      if (c.t !== 1) return;
      const R = recById(match, c.data && c.data.rid);
      if (!R || casterLost(match, R) || match.phase !== 'play') c.len = c.t;
      break;
    }
    case 'clash': onClashTick(match, c); break;
    case 'replay': tickSaveCine(match, c); break;
    default: break;
  }
}

export function onCineEnd(match, c) {
  switch (c.kind) {
    case 'cutin': {
      const R = recById(match, c.data && c.data.rid);
      if (!R || R.phase !== 'cutin') return;
      R.aimX = c.aimX; R.aimZ = c.aimZ;
      const p = match.players[R.by];
      if (match.phase !== 'play') { finish(match, R, 'interrupted', p.x, 1, p.z); return; }
      if (R.data.expire) { finish(match, R, 'expired', p.x, 1, p.z, { refund: true }); return; }
      if (casterLost(match, R)) { finish(match, R, 'interrupted', p.x, 1, p.z, { refund: true }); return; }
      readyCaster(match, p);
      switch (R.kind) {
        case 'shot': case 'ultimate':
          startShotWindup(match, R);
          gkOnShotWindup(match, R);
          break;
        case 'save': startSaveWindup(match, R); break;
        case 'dribble': startDribble(match, R); break;
        case 'defense': startDefense(match, R); break;
        default: break;
      }
      break;
    }
    case 'clash': onClashEnd(match, c); break;
    case 'duel': onDuelEnd(match, c); break;
    case 'timestop': onTimestopEnd(match, c); break;
    default: break;
  }
}

/** 정지 줄에서 pred 에 맞는 컷인을 뺀다. 지금 정지(t === 0)이면 버리고 다음 것을 곧바로 시작한다 (20.3절 ①). */
function dropCutins(match, pred) {
  match.cineQ = match.cineQ.filter((k) => !(k.kind === 'cutin' && pred(k)));
  const c = match.cine;
  if (c && c.kind === 'cutin' && c.t === 0 && pred(c)) {
    match.cine = null;
    while (match.cineQ.length && !match.cine) {
      const next = match.cineQ.shift();
      next.t = 0;
      match.cine = next;
      onCineStart(match, next);
    }
  }
}

// ── 끊기 (20.3절) ─────────────────────────────────────────────────────────────

export function interruptSpecial(match, p, reason) {
  if (!match.spx) return;
  if (reason === 'phase') { leaveCleanup(match); return; }
  if (reason === 'golden') {
    for (const R of match.spx.live.slice()) if (R.by === p.id) finish(match, R, 'interrupted', p.x, 1, p.z);
    match.spx.req = match.spx.req.filter((q) => q.by !== p.id);
    dropCutins(match, (k) => k.by === p.id);
    return;
  }
  // 'hit' — 요청이 받아들여진 틱의 9단계 (charge 의 필살 슛). 아직 정지가 서기 전이면 지우고 기력을 돌려준다.
  for (let i_ = 0, l_ = match.spx.live.slice(); i_ < l_.length; i_++) { const R = l_[i_];
    if (R.by !== p.id || (R.phase !== 'cutin' && R.phase !== 'queued')) continue;
    dropCutins(match, (k) => k.data && k.data.rid === R.rid);
    finish(match, R, 'interrupted', p.x, 1, p.z, { refund: true });
  }
}

/** play 를 떠나는 틱 (20.3절 ③ · expired ①): 모든 기록 · 날아가는 공 · 타이밍 버튼 · 격돌 막대. */
function leaveCleanup(match) {
  const spx = match.spx;
  const b = match.ball;
  const g = match.goal;
  const goalSp = g ? g.special : null;
  for (let i_ = 0, l_ = spx.live.slice(); i_ < l_.length; i_++) { const R = l_[i_];
    const p = match.players[R.by];
    const flying = (R.kind === 'shot' || R.kind === 'ultimate') && (R.phase === 'fly' || R.phase === 'clash');
    const scored = flying && goalSp === R.id && g.tick >= (R.data.relTick || 0);
    const reason = scored ? 'goal' : flying ? 'expired' : 'interrupted';
    const at = flying ? b : p;
    finish(match, R, reason, at.x, flying ? b.y : 1, at.z, { phaseLeave: true, doneSpecial: g && g.tick === match.simTick ? goalSp : (scored ? R.id : null) });
    if (p.state === 'special' && p.act && p.act.data && p.act.data.rid === R.rid && match.phase === 'play') setState(match, p, 'idle');
  }
  for (let i_ = 0, l_ = spx.duty; i_ < l_.length; i_++) { const d = l_[i_]; endDuty(match, d, true); }
  spx.duty = [];
  spx.req = [];     // 받아들여졌지만 정지가 서기 전에 단계가 넘어간 요청 — 기력은 돌려주지 않는다 (③)
  dropCutins(match, () => true);
  if (b.mode === 'special') {
    b.scale = 1; b.hidden = false;
    ballFree(match, { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: 0, wy: 0, wz: 0 }, -1);
  }
  if (b.scale !== 1) b.scale = 1;
  expirePrompt(match);
  match.clash = null;
  spx.clashClear = -1;
  spx.launchRid = -1;
  spx.boost = null;
  spx.show = null;
}

// ── 8단계 ────────────────────────────────────────────────────────────────────

export function updateSpecials(match) {
  const spx = match.spx;
  if (match.phase !== 'play') {
    if (spx.live.length || match.ball.mode === 'special' || match.prompt || match.clash || spx.req.length || spx.duty.length) leaveCleanup(match);
    clearCalm(match);
    if (match.ball.scale !== 1 && match.ball.mode !== 'special') match.ball.scale = 1;
    return;
  }
  boostKick(match);
  for (let i_ = 0, l_ = spx.live.slice(); i_ < l_.length; i_++) { const R = l_[i_];
    if (R.phase === 'done' || spx.live.indexOf(R) < 0) continue;
    switch (R.kind) {
      case 'shot': case 'ultimate':
        if (R.phase === 'windup') {
          if (casterLeft(match, R)) shotWindupCut(match, R);
          else tickShotWindup(match, R);
        } else if (R.phase === 'fly') tickFlight(match, R);
        break;
      case 'save': if (R.phase === 'windup') tickSave(match, R); break;
      case 'dribble': if (R.phase === 'windup' || R.phase === 'active' || R.phase === 'recovery') tickDribble(match, R); break;
      case 'defense': if (R.phase === 'windup' || R.phase === 'active' || R.phase === 'recovery') tickDefense(match, R); break;
      default: break;
    }
  }
  soloRecovery(match);
  tickEnts(match);
  tickDuty(match);
  tickPrompts(match);
  if (match.clash && spx.clashClear >= 0 && match.simTick >= spx.clashClear) { match.clash = null; spx.clashClear = -1; }
  tickLock(match);
  tickShow(match);
  tugRest(match);
  tickSaveView(match);
  if (spx.req.length) commitSpecialRequests(match);
}

function casterLeft(match, R) {
  const p = match.players[R.by];
  return p.state !== 'special' || !p.act || !p.act.data || p.act.data.rid !== R.rid;
}

/** 준비 동작 중에 시전자가 special 을 떠남 (무적이라 거의 없다 — 단계 · 골든골 밖의 안전판): 공은 발밑에서 free. */
function shotWindupCut(match, R) {
  const p = match.players[R.by];
  const b = match.ball;
  if (b.mode === 'special' && b.sp && b.sp.aux.rid === R.rid) {
    b.scale = 1; b.hidden = false;
    ballFree(match, { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }, -1);
    emit(match, 'loose', { by: p.id, cause: 'special', x: b.x, y: b.y, z: b.z });
  }
  finish(match, R, 'interrupted', p.x, 1, p.z);
}

/**
 * 공을 찬 뒤 마무리 동작이 끝난 시전자 (기록은 공과 함께 남는다). 그리고 안전판: 기록이 끝났는데 special 에 남은 선수는
 * idle 로 (어느 길로 끝났든 시전자가 끼지 않게 — 16.6절 stuck).
 */
function soloRecovery(match) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state !== 'special' || !p.act || !p.act.data) continue;
    const d = p.act.data;
    if (d.solo) { if (p.stateTick >= d.until - 1e-9) setState(match, p, 'idle'); continue; }
    if (!recById(match, d.rid)) setState(match, p, 'idle');
  }
}

/** 탈것에서 내리며 찬 슛: 공이 떠나는 틱에 속도 × shotSpeedScale (GDD 9.4 ride). */
function boostKick(match) {
  const bo = match.spx.boost;
  if (!bo) return;
  const b = match.ball;
  if (b.mode === 'free' && b.shot && b.shot.by === bo.by && b.shot.tick === match.simTick) {
    b.vx *= bo.scale; b.vy *= bo.scale; b.vz *= bo.scale;
    b.shot.speed *= bo.scale;
    match.spx.boost = null;
    return;
  }
  if (match.simTick > bo.until) match.spx.boost = null;
}

// ── 개체 (4.5절) ──────────────────────────────────────────────────────────────

function tickEnts(match) {
  const k = match.time.scale;
  const list = match.ents.slice();
  for (let i_ = 0, l_ = list; i_ < l_.length; i_++) { const e = l_[i_];
    if (match.ents.indexOf(e) < 0) continue;
    if (e.type !== 'splitBall') e.t += k;
    switch (e.type) {
      case 'wall': tickWallEnt(match, e); break;
      case 'freeze': tickFreezeEnt(match, e); break;
      case 'clone': if (tickCloneEnt(match, e)) continue; break;
      case 'mount': {
        const r = match.players[e.data.rider];
        if (r) { e.x = r.x; e.z = r.z; e.yaw = r.yaw; }
        break;
      }
      default: break;
    }
    if (e.life > 0 && e.t >= e.life - 1e-9) expireEnt(match, e);
  }
}

function expireEnt(match, e) {
  if (e.summon) {
    for (const R of match.spx.live) if (R.summonEnt === e.id) { endSummon(match, R, 'expire'); return; }
  }
  endEnt(match, e.id, 'expire');
}

// ── 타이밍 버튼 ───────────────────────────────────────────────────────────────

export function promptPress(match, team) {
  pressPrompt(match, team);
}
