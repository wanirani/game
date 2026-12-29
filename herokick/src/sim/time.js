// src/sim/time.js — 시간 제어 (ARCHITECTURE 10장, 7장 2 · 3 · 12단계).
//# allFunctionsCalledOnLoad
//
// 8.4절의 창구:
//   requestHitStop(match, ticks, scope, ids)   scope 'global' | 'local'. local 이면 ids 에 선수 id, 공은 −1
//   requestSlow(match, scale, ticks, tag, except = -1)
//   clearSlow(match, tag)
//   applyFeel(match, cls, ctx)                 BALANCE.feel.classes[cls] 의 히트스톱 · 슬로모션
//   startCine(match, cine)
// step 이 쓰는 안쪽 함수: stepCine (2단계), stepTime (3단계), finalizeTime (12단계), resetTime (정렬 끝).
//
// 요청은 match.core.req 에 모았다가 12단계에서 match.time · p.hitStop 에 넣는다 — "요청한 틱의 다음 틱부터" 선다.

import { BALANCE } from '../data/index.js';
import { clamp, lerp, clamp01 } from '../core/math.js';
import { modsOf } from './events.js';

const FEEL = BALANCE.feel;
const KIND_ROW = { dribble: 'move', defense: 'move', save: 'save' };
const SLOW_TAGS = { heavy: 'heavy', counter: 'counter', clash: 'clash', goal: 'goal' };
/**
 * requestSlow · clearSlow 의 tag 이름 전부 (match.time.slows[i].tag). 같은 tag 의 요청은 하나로 덮인다.
 * 'save' · 'edge' · 'aerial' · 'buzzer' 는 football-2 0단계 C 에서 이름만 만든 것 — S6(FEEL S5)이 건다.
 * FEEL 1.3 · PLAY3 2.6: 한 슛에 예고 슬로 하나(ball.shot.pre) — aerial > save > edge > shot, 먼저 걸린 것이 그 슛의 것이다.
 * PLAY3 2.6 · 2.7: 'flight'(필살 슛이 나는 동안, specials/shot.js) · 'result'(격돌 · 막힌 필살 슛의 결과, specials/common.showResult) · 'defense'(필살 수비가 닿은 틱, common.defenseSlow) · 'shot'(퍼펙트 슛, shoot.perfectSlow).
 * SHOP_SPEC 4.3: 'ability'(드리블 기술의 완벽, ability.js). 같은 순간에 완벽한 회피가 나면 dodge 만 건다.
 * POLISH_SPEC 2.5: 'line'(골라인에서 걷어낸 틱, drama.watchDrama). 그 슛에 이미 느림이 걸렸으면 걸지 않는다.
 * GROW_SPEC 5.5: 'gkHand'(골키퍼를 내 손으로 하는 경기에서 가까운 유효 슛이 떠난 틱, human_gk.js). 그 슛에 이미 느림이 걸렸으면 걸지 않는다.
 * 필살 슛이 나는 동안에는 heavy 를 걸지 않는다 — edge · save · aerial · shot 은 보통 슛에만 걸리므로 겹칠 수 없다.
 */
export const SLOW_TAG = Object.freeze({
  heavy: 'heavy', counter: 'counter', clash: 'clash', goal: 'goal', launch: 'launch', prompt: 'prompt', dodge: 'dodge',
  save: 'save', edge: 'edge', aerial: 'aerial', buzzer: 'buzzer', flight: 'flight', defense: 'defense', shot: 'shot', result: 'result',
  ability: 'ability', line: 'line', gkHand: 'gkHand',
});

/** match.core.req 의 빈 모양 (createMatch · resetTime 이 쓴다). */
export function emptyTimeRequests() {
  return { hs: 0, hold: 0, local: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ball: 0, slows: [] };
}

export function requestHitStop(match, ticks, scope, ids) {
  const n = Math.max(0, Math.round(ticks));
  if (n <= 0) return;
  const req = match.core.req;
  if (scope === 'global') { req.hs = Math.max(req.hs, n); return; }
  if (!Array.isArray(ids)) return;
  for (const id of ids) {
    if (id === -1) req.ball = Math.max(req.ball, n);
    else if (id >= 0 && id < 10) req.local[id] = Math.max(req.local[id], n);
  }
}

/** 격돌의 결과를 멈춘 채 보여 준다 (PLAY3 2.7 resultStop): globalHitStopMax 를 넘을 수 있는 하나뿐인 전체 정지. */
export function requestHold(match, ticks) {
  match.core.req.hold = Math.max(match.core.req.hold, Math.round(ticks));
}

/**
 * 느린 화면은 한 칸에 꺾이지 않는다: feel.slowRamp[tag] = [들어가는 틱, 나오는 틱] 에 걸쳐 부드럽게 이어진다 (len 전체 길이 · from 들어가기 앞의 빠르기).
 * 표에 없는 tag(launch · flight · prompt · goal — 길이를 틱으로 세어 맞추는 것들)는 len 이 없고 지금처럼 바로 걸리고 바로 풀린다.
 */
export function requestSlow(match, scale, ticks, tag, except = -1) {
  const req = match.core.req;
  const slow = { scale: clamp(scale, 0, 1), ticks: Math.max(0, Math.round(ticks)), tag, except };
  const R = FEEL.slowRamp && FEEL.slowRamp[tag];
  if (R) { slow.len = slow.ticks; slow.in = R[0]; slow.out = R[1]; slow.from = 1; }
  const i = req.slows.findIndex((s) => s.tag === tag);
  if (i >= 0) req.slows[i] = slow; else req.slows.push(slow);
}

/**
 * 슬로모션을 이 틱의 3단계부터 건다: 요청은 다음 틱부터이므로, 이미 이 틱의 길이로 세는 것(준비 동작의 첫 틱 · 비행 · 결과의 첫 틱)은 time.slows 에 바로 넣는다.
 * 다음 12단계에서 requestSlow 가 같은 tag 를 갈아 끼우므로 겹치지 않는다.
 */
export function slowSoon(match, scale, tag) {
  const s = { scale: clamp(scale, 0, 1), ticks: 9999, tag, except: -1, soon: true };
  const slows = match.time.slows;
  const i = slows.findIndex((o) => o.tag === tag);
  if (i >= 0) slows[i] = s; else slows.push(s);
}

const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** 슬로 하나가 이번 틱에 거는 배율 (ticks 를 줄이기 앞의 값으로 센다). */
export function slowScaleOf(s) {
  if (!(s.len > 0)) return s.scale;
  const el = s.len - s.ticks + 1;                       // 이번이 몇째 틱인가 (1…len)
  if (s.ticks <= s.out) return 1 - (1 - s.scale) * smooth(s.ticks / (s.out + 1));
  if (el <= s.in) return s.from + (s.scale - s.from) * smooth(el / (s.in + 1));
  return s.scale;
}

export function clearSlow(match, tag) {
  match.time.slows = match.time.slows.filter((s) => s.tag !== tag);
  if (match.core && match.core.req) match.core.req.slows = match.core.req.slows.filter((s) => s.tag !== tag);
}

/** 명목 카메라 목표점(GDD 12.1)에서 멀면 화면 밖 — 국소 히트스톱을 줄인다 (10.2절). */
function offscreen(match, id) {
  const T = BALANCE.camera.target;
  const b = match.ball;
  const t0 = match.teams[0];
  const lead = t0.ctrl >= 0 ? match.players[t0.ctrl] : b;
  const cx = clamp(b.x * T.ballWeight + lead.x * T.playerWeight, -T.clampX, T.clampX);
  const cz = clamp(b.z * T.ballWeight + lead.z * T.playerWeight, -T.clampZ, T.clampZ);
  const o = id === -1 ? b : match.players[id];
  const F = BALANCE.field; // 44 × 28 에서 17 · 11 (FOOTBALL2 1.4: L − 5, W − 3)
  return Math.abs(o.x - cx) > F.halfLength - 5 || Math.abs(o.z - cz) > F.halfWidth - 3;
}

function feelHitStop(def, mag) {
  if (Array.isArray(def.hitStop)) return Math.round(lerp(def.hitStop[0], def.hitStop[1], clamp01(mag == null ? 1 : mag)));
  return def.hitStop || 0;
}

/**
 * 타격감 표의 시간 부분 (10.2절). ctx = { attacker, victim, ball: bool, hadBall: bool, mag, kind: 필살기의 종류 }.
 * 연출 단계(play 밖)의 공 사건은 꾸밈이라 시간을 건드리지 않는다.
 */
export function applyFeel(match, cls, ctx = {}) {
  if (!cls || match.phase !== 'play') return;
  const def = FEEL.classes[cls];
  if (!def) return;
  const sub = def.kinds && ctx.kind ? def.kinds[KIND_ROW[ctx.kind]] : null;   // 필살 발동의 단계: 돌파 · 수비는 'move' 줄 (그림은 gfx/fx/feel.js 가 같은 줄을 읽는다)
  const hs = sub && sub.hitStop !== undefined ? sub.hitStop : feelHitStop(def, ctx.mag);
  // 필살 슛이 나는 동안의 다른 타격은 그 선수들만 멈춘다: 공이 섰다 갔다 하지 않게 (PLAY3 2.7). 발사 자체는 ctx.ball 이 참이다
  const flying = match.ball.mode === 'special' && match.ball.sp && match.ball.sp.stage === 'fly' && !ctx.ball;
  if (hs > 0) {
    if (def.scope === 'global' && !flying) requestHitStop(match, hs, 'global');
    else {
      const ids = [];
      if (ctx.attacker != null && ctx.attacker >= 0) ids.push(ctx.attacker);
      if (ctx.victim != null && ctx.victim >= 0) ids.push(ctx.victim);
      if (ctx.ball) ids.push(-1);
      for (const id of ids) {
        const n = offscreen(match, id) ? Math.max(1, Math.round(hs * FEEL.localHitStopOffscreenScale)) : hs;
        requestHitStop(match, n, 'local', [id]);
      }
    }
  }
  const tag = SLOW_TAGS[cls];
  const sm = def.slowmo;
  if (!tag || !sm) return;
  if (tag === 'heavy') {
    if (match.ball.mode === 'special') return;
    if (sm.onlyIfCarrier && !ctx.hadBall) return;
    if (match.time.heavySlowCd > 0) return;
    match.time.heavySlowCd = FEEL.slowmoCooldownTicks;
  }
  requestSlow(match, sm.scale, sm.ticks, tag, -1);
}

/** 연출 정지를 건다 (10.3절). 화면 없는 실행 · skipCine 이면 길이 0. */
export function startCine(match, cine) {
  const c = {
    kind: cine.kind, t: 0, len: Math.max(0, Math.round(cine.len || 0)), by: cine.by == null ? -1 : cine.by,
    team: cine.team === 1 ? 1 : 0, specialId: cine.specialId == null ? null : cine.specialId,
    order: cine.order | 0, chainLen: cine.chainLen | 0,
    aimX: Number.isFinite(cine.aimX) ? cine.aimX : 0, aimZ: Number.isFinite(cine.aimZ) ? cine.aimZ : 0,
    data: cine.data && typeof cine.data === 'object' ? cine.data : {},
  };
  if (match.cfg.headless || (match.core && match.core.skipCine)) c.len = 0;
  if (match.cine) { match.cineQ.push(c); return c; }
  match.cine = c;
  modsOf(match).specials.onCineStart(match, c);
  return c;
}

function freezeWorld(match) {
  match.time.vis = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; p.ts = 0; }
  match.ball.ts = 0;
}

/** 7장 2단계. 참이면 이 틱은 여기서 끝난다(세계가 서 있다). */
export function stepCine(match, specials) {
  for (let guard = 0; guard < 64; guard++) {
    const c = match.cine;
    if (!c) return false;
    c.t += 1;
    if (c.t <= c.len) {
      specials.onCineTick(match, c);
      freezeWorld(match);
      return true;
    }
    match.cine = null;
    specials.onCineEnd(match, c);
    if (match.cineQ.length === 0) return false;
    const next = match.cineQ.shift();
    next.t = 0;
    match.cine = next;
    specials.onCineStart(match, next);
  }
  return false;
}

/** 7장 3단계. 참이면 전체 히트스톱으로 이 틱이 끝난다. */
export function stepTime(match) {
  const time = match.time;
  if (time.hitStop > 0) {
    time.hitStop -= 1;
    freezeWorld(match);
    match.phaseTick += 1;
    return true;
  }
  // 슬로모션: 남은 것 가운데 가장 느린 값. 요청한 길이만큼 정확히 걸리도록 고른 뒤에 줄인다.
  let scale = 1;
  const slows = time.slows;
  for (let i = 0; i < slows.length; i++) { const s = slows[i]; if (s.ticks > 0) { const k = slowScaleOf(s); if (k < scale) scale = k; } }
  time.scale = scale;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.hitStop > 0) { p.hitStop -= 1; p.ts = 0; continue; }
    let ts = 1;
    for (let i = 0; i < slows.length; i++) { const s = slows[i]; if (s.ticks > 0 && s.except !== p.id) { const k = slowScaleOf(s); if (k < ts) ts = k; } }
    p.ts = ts;
  }
  const b = match.ball;
  if (b.hitStop > 0) { b.hitStop -= 1; b.ts = 0; } else b.ts = scale;
  let n = 0;
  for (let i = 0; i < slows.length; i++) { const s = slows[i]; s.ticks -= 1; if (s.ticks > 0) slows[n++] = s; }
  slows.length = n;
  if (time.heavySlowCd > 0) time.heavySlowCd -= 1;
  match.simTick += 1;
  match.phaseTick += 1;
  time.vis = scale;
  return false;
}

/** 7장 12단계: 이번 틱의 요청을 합친다. 화면 없는 실행의 연출 단계에서는 전체 히트스톱을 걸지 않는다(그 단계는 1틱이다). */
export function finalizeTime(match) {
  const req = match.core.req;
  const time = match.time;
  if ((req.hs > 0 || req.hold > 0) && !(match.cfg.headless && match.phase !== 'play')) {
    time.hitStop = Math.max(req.hold, Math.min(FEEL.globalHitStopMax, Math.max(time.hitStop, req.hs)));
  }
  for (let i = 0; i < 10; i++) {
    if (req.local[i] > 0) { const p = match.players[i]; p.hitStop = Math.max(p.hitStop, req.local[i]); req.local[i] = 0; }
  }
  if (req.ball > 0) match.ball.hitStop = Math.max(match.ball.hitStop, req.ball);
  for (let i_ = 0, l_ = req.slows; i_ < l_.length; i_++) { const s = l_[i_];
    const i = time.slows.findIndex((o) => o.tag === s.tag);
    if (s.len > 0 && time.hitStop > 0) s.from = 0;       // 정지에 이어지는 슬로: 멈춘 세계가 0 에서부터 스르르 움직이기 시작한다
    else if (s.len > 0 && i >= 0 && time.slows[i].soon) s.from = time.slows[i].scale;      // slowSoon 에 이어지는 슬로: 벌써 느리므로 1 로 되돌아가 다시 꺾이지 않는다
    if (i >= 0) time.slows[i] = s; else time.slows.push(s);
  }
  req.hs = 0; req.hold = 0; req.ball = 0; if (req.slows.length) req.slows = [];
}

/** 킥오프 정렬이 끝나는 틱 (4.1절): 시간을 맞춰 놓는다. */
export function resetTime(match) {
  const t = match.time;
  t.hitStop = 0; t.slows = []; t.heavySlowCd = 0; t.scale = 1; t.vis = 1;
  match.core.req = emptyTimeRequests();
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; p.hitStop = 0; p.ts = 1; }
  match.ball.hitStop = 0; match.ball.ts = 1;
}
