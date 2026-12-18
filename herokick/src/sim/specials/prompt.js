// src/sim/specials/prompt.js — 골키퍼가 필살 세이브를 거는 길 (GDD 9.9, ARCHITECTURE 4.7 Prompt · 8.5 · 10.2 prompt 슬로).
//
//   gkOnShotWindup(match, SR)   필살 슛의 준비 동작이 시작되는 틱: 사람 팀이면 타이밍 버튼("S 막아라!"), AI 팀이면
//                               ai.aiGkSpecial 에 한 번 묻는다 (쓸지 · 타이밍 등급 — 난수 줄기를 쓰지 않는다).
//   tickPrompts(match)          8단계 끝: 버튼의 이상적인 틱 · 마지막 구간 슬로, AI 세이브의 요청(판정면 12틱 앞),
//                               빠른 일반 슛의 "!" (사람 버튼 · AI 판단).
//   pressPrompt(match, team)    사람의 S → 등급 · gkPrompt{press} · 세이브 요청.
//
// 이상적인 틱 = 공이 판정면에 닿는 실제 틱. 준비 동작은 launch 슬로(act.slow)로, 비행의 마지막 slowLastTicks 실제 틱은
// prompt 슬로(slowScale)로 흐른다고 보고 남은 세계 틱을 실제 틱으로 바꾼다. 매 틱 다시 재므로 어림이 점점 맞아 간다.

import { emit, modsOf } from '../events.js';
import { clearSlow } from '../time.js';
import { shotOnGoal } from '../keeper.js';
import { SP, KI, specialIdOf, expirePrompt, recById } from './common.js';
import { defGk, planeEta, slowNow } from './shot.js';
import { gkBlocked } from './save.js';
import { requestInternal } from './request.js';

const PR = SP.gkPrompt;
const AI_SAVE_ETA = 12;           // AI 골키퍼가 세이브 컷인을 거는 때: 판정면까지 남은 세계 틱
const SOG = { by: -1, t: 0, z: 0, y: 0, speed: 0 };

/** 그 골키퍼가 지금 필살 세이브를 걸 수 있는가 (기력 · 상태 · 골든골 2단계). */
export function gkCanSave(match, gk) {
  if (!gk || !gk.isGK || gk.state === 'out') return false;
  if (!specialIdOf(gk, 'save')) return false;
  if (match.golden.stage >= 2) return false;
  if (gk.ki + 1e-9 < KI.cost.saveSpecial && !(match.cfg.practice && match.cfg.practice.infiniteKi)) return false;
  if (gkBlocked(gk)) return false;
  for (const R of match.spx.live) if (R.by === gk.id) return false;
  for (const q of match.spx.req) if (q.by === gk.id) return false;
  return true;
}

function isHumanTeam(match, team) { return match.teams[team].human >= 0; }

export function gkOnShotWindup(match, SR) {
  const gk = defGk(match, SR.team);
  const core = match.core;
  const forced = core.dbgSave === gk.id;
  if (!gkCanSave(match, gk)) { if (forced) core.dbgSave = -1; return; }
  if (isHumanTeam(match, gk.team) && !forced) {
    if (match.prompt) expirePrompt(match);
    const ideal = match.simTick + idealFor(match, SR);
    match.prompt = { team: gk.team, gk: gk.id, kind: 'special', by: SR.by, shotId: SR.id, start: match.simTick, ideal, pressed: -1, grade: null, slow: false };
    SR.data.promptRid = SR.rid;
    emit(match, 'gkPrompt', { stage: 'show', team: gk.team, gk: gk.id, kind: 'special', by: SR.by, ideal, grade: null });
    return;
  }
  const dec = modsOf(match).ai.aiGkSpecial(match, gk.id, { kind: 'special', shotId: SR.id, ultimate: SR.ult }) || { use: false, grade: 'ok' };
  if (forced) {
    // 디버그 시나리오(8.7절): 세이브를 반드시 건다
    core.dbgSave = -1;
    SR.data.aiSave = { gk: gk.id, grade: dec.use ? dec.grade : 'good', asked: false };
    return;
  }
  if (dec.use) SR.data.aiSave = { gk: gk.id, grade: dec.grade || 'ok', asked: false };
}

/** 지금부터 판정면까지의 실제 틱 어림. */
function idealFor(match, SR) {
  const etaW = planeEta(match, SR);
  if (etaW < 0) return 0;
  let windRem = 0;
  if (SR.phase === 'windup') {
    const p = match.players[SR.by];
    windRem = Math.max(0, SR.data.W - p.stateTick);
  }
  const fly = Math.max(0, etaW - windRem);
  const slowLaunch = SR.phase === 'windup' && match.players[SR.by].act ? Math.max(0.25, match.players[SR.by].act.slow || 1) : 1;
  const k = PR.slowScale;
  const lastW = PR.slowLastTicks * k;               // 마지막 구간의 세계 틱
  const flyReal = fly >= lastW ? (fly - lastW) + PR.slowLastTicks : fly / k;
  let real = windRem / slowLaunch + flyReal;
  if (real < PR.minWindowTicks && match.prompt && match.simTick === match.prompt.start) real = Math.max(real, Math.min(PR.minWindowTicks, etaW / k));
  return Math.max(0, Math.round(real));
}

export function pressPrompt(match, team) {
  const pr = match.prompt;
  if (!pr || pr.team !== team || pr.pressed >= 0) return;
  pr.pressed = match.simTick;
  const diff = Math.abs(pr.pressed - pr.ideal);
  const grade = diff <= PR.perfectTicks ? 'perfect' : diff <= PR.goodTicks ? 'good' : diff <= PR.okTicks ? 'ok' : 'miss';
  pr.grade = grade;
  emit(match, 'gkPrompt', { stage: 'press', team: pr.team, gk: pr.gk, kind: pr.kind, by: pr.by, ideal: pr.ideal | 0, grade });
  clearSlow(match, 'prompt');
  pr.slow = false;
  const gk = match.players[pr.gk];
  if (pr.kind === 'special') {
    const SR = findShot(match, pr);
    requestInternal(match, gk, 'save', { shotRid: SR ? SR.rid : -2, grade, deny: true });
  } else {
    requestInternal(match, gk, 'save', { shotRid: -1, grade, deny: true, eta: match.spx.nEta, z: match.spx.nZ });
  }
}

function findShot(match, pr) {
  for (const R of match.spx.live) {
    if ((R.kind === 'shot' || R.kind === 'ultimate') && R.id === pr.shotId && R.by === pr.by && (R.phase === 'windup' || R.phase === 'fly')) return R;
  }
  return null;
}

export function tickPrompts(match) {
  if (match.phase !== 'play') return;
  const spx = match.spx;
  let flying = null;
  for (const R of spx.live) {
    if ((R.kind === 'shot' || R.kind === 'ultimate') && (R.phase === 'windup' || R.phase === 'fly')) { flying = R; break; }
  }
  const pr = match.prompt;
  if (pr && pr.pressed < 0) {
    if (pr.kind === 'special') {
      const SR = findShot(match, pr);
      if (!SR) expirePrompt(match);
      else {
        pr.ideal = match.simTick + idealFor(match, SR);
        const rem = pr.ideal - match.simTick;
        if (!pr.slow && SR.phase === 'fly' && rem <= PR.slowLastTicks) { slowNow(match, PR.slowScale, 'prompt'); pr.slow = true; }
      }
    } else if (!shotOnGoal(match, pr.team, SOG)) expirePrompt(match);
    else {
      pr.ideal = match.simTick + Math.round(SOG.t / Math.max(0.05, match.time.scale || 1));
      match.spx.nEta = SOG.t; match.spx.nZ = SOG.z;
    }
  }
  // AI 세이브: 판정면 12틱 앞에서 컷인 (그 전에 풀려 끝나면 묻지 않는다)
  if (flying && flying.data.aiSave && !flying.data.aiSave.asked && flying.phase === 'fly') {
    const eta = planeEta(match, flying);
    if (eta >= 0 && eta <= AI_SAVE_ETA) {
      flying.data.aiSave.asked = true;
      const gk = match.players[flying.data.aiSave.gk];
      if (gkCanSave(match, gk)) requestInternal(match, gk, 'save', { shotRid: flying.rid, grade: flying.data.aiSave.grade, deny: false });
    }
  }
  if (!flying) normalShotWatch(match);
}

/** 빠른 일반 슛의 "!" (GDD 9.9 끝). 슛마다 한 번만 본다. */
function normalShotWatch(match) {
  const b = match.ball;
  const s = b.shot;
  if (b.mode !== 'free' || !s) return;
  const team = 1 - s.team;
  const key = s.tick * 16 + s.by;
  if (match.spx.normalShot === key) return;
  if (!shotOnGoal(match, team, SOG)) return;
  if (SOG.speed < PR.dangerIconSpeed || SOG.t > PR.dangerIconTicks) return;
  match.spx.normalShot = key;
  const gk = match.players[team * 5];
  if (!gkCanSave(match, gk)) return;
  if (isHumanTeam(match, team)) {
    if (match.prompt) return;
    const scale = Math.max(0.25, Math.min(PR.slowScale, SOG.t / PR.minWindowTicks));
    const ideal = match.simTick + Math.round(SOG.t / scale);
    match.prompt = { team, gk: gk.id, kind: 'normal', by: s.by, shotId: null, start: match.simTick, ideal, pressed: -1, grade: null, slow: true };
    match.spx.nEta = SOG.t; match.spx.nZ = SOG.z;
    slowNow(match, scale, 'prompt');
    emit(match, 'gkPrompt', { stage: 'show', team, gk: gk.id, kind: 'normal', by: s.by, ideal, grade: null });
    return;
  }
  const dec = modsOf(match).ai.aiGkSpecial(match, gk.id, { kind: 'normal', shotId: null, ultimate: false }) || { use: false };
  if (dec.use) requestInternal(match, gk, 'save', { shotRid: -1, grade: dec.grade || 'ok', deny: false, eta: SOG.t, z: SOG.z });
}

export { recById };
