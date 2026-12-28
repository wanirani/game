// src/sim/specials/prompt.js — 골키퍼가 필살 세이브를 거는 길 (GDD 9.9, ARCHITECTURE 4.7 Prompt · 8.5 · 10.2 prompt 슬로).
//# allFunctionsCalledOnLoad
//
//   gkOnShotWindup(match, SR)   필살 슛의 준비 동작이 시작되는 틱: 사람 팀이면 타이밍 버튼("S 막아라!"), AI 팀이면
//                               ai.aiGkSpecial 에 한 번 묻는다 (쓸지 · 타이밍 등급 — 난수 줄기를 쓰지 않는다).
//   tickPrompts(match)          8단계 끝: 버튼의 이상적인 틱 · 마지막 구간 슬로, AI 세이브의 요청(판정면 12틱 앞),
//                               빠른 일반 슛의 "!" (사람 버튼 · AI 판단).
//   pressPrompt(match, team)    사람의 S → 등급 · gkPrompt{press} · 세이브 요청.
//
// 맨손의 고리 (POLISH_SPEC 2.2, 숫자는 BALANCE.drama.bare): 사람 팀 골키퍼에게 필살 세이브가 없거나 기력이 모자랄 때 컴퓨터의 필살 슛 앞에 같은 고리를
// kind 'bare' 로 띄운다. 맞는 때 · 창 · 느림 · 고정은 필살 세이브의 고리와 같다. 누르면 그 슛의 기록에 등급(R.data.bare)만 적고, clash.resolveClash 가 골 확률을
// 그만큼 줄인다. 기력도 필살기도 쓰지 않고, 골키퍼가 스스로 눌러 주지도 않으며, 고리가 뜨는 것만으로는 난수를 하나도 뽑지 않는다.
//
// 딱 맞는 순간(ideal, PLAY3 2.8): 필살 슛은 공이 판정면에 닿기 early 틱 앞(공이 커 보이는 때), 일반 슛은 골키퍼 앞 reach m —
// 손이 닿는 면 — 에 공이 오는 틱. 남은 세계 틱은 슬로를 구간마다 따져 실제 틱으로 바꾼다(shot.planeReal). 매 틱 다시 재고,
// 남은 틱이 lock 이하이면 고정한다. 사람이 끝까지 누르지 않으면 골키퍼가 상대 난이도의 확률(auto)로 '보통' 등급의 세이브를 건다.

import { rand } from '../../core/rng.js';
import { emit, modsOf } from '../events.js';
import { clearSlow } from '../time.js';
import { dramaOf, standing } from '../drama.js';
import { shotOnGoal } from '../keeper.js';
import { SP, KI, specialIdOf, expirePrompt, recById } from './common.js';
import { defGk, planeEta, planeReal, slowNow } from './shot.js';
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
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const R = l_[i_]; if (R.by === gk.id) return false; }
  for (let i_ = 0, l_ = match.spx.req; i_ < l_.length; i_++) { const q = l_[i_]; if (q.by === gk.id) return false; }
  return true;
}

function isHumanTeam(match, team) { return match.teams[team].human >= 0; }

/** 필살 슛 앞에 서는 고리인가 (필살 세이브 'special' · 맨손 'bare'). 나머지 하나는 빠른 일반 슛 'normal' */
const facesSpecial = (pr) => pr.kind === 'special' || pr.kind === 'bare';

/** 맨손의 고리를 띄울 자리인가: 컴퓨터가 쏘고 사람 팀의 서 있는 골키퍼가 막는다. 골든골 2단계에는 골키퍼가 없다 */
function bareHands(match, SR, gk) {
  return !!gk && isHumanTeam(match, gk.team) && !isHumanTeam(match, SR.team) && standing(gk) && match.golden.stage < 2 && !!dramaOf(match, 'bare');
}

/** 고리를 띄운다 (필살 슛의 준비 동작이 시작된 틱) */
function showPrompt(match, SR, gk, kind) {
  const ideal = match.simTick + idealFor(match, SR);
  match.prompt = { team: gk.team, gk: gk.id, kind, by: SR.by, shotId: SR.id, start: match.simTick, ideal, pressed: -1, grade: null, slow: false, lock: false };
  SR.data.promptRid = SR.rid;
  emit(match, 'gkPrompt', { stage: 'show', team: gk.team, gk: gk.id, kind, by: SR.by, ideal, grade: null });
}

export function gkOnShotWindup(match, SR) {
  const gk = defGk(match, SR.team);
  const core = match.core;
  const forced = core.dbgSave === gk.id;
  if (!gkCanSave(match, gk)) {
    if (forced) core.dbgSave = -1;
    else if (bareHands(match, SR, gk)) {
      if (match.prompt) expirePrompt(match);
      SR.data.auto = false;
      showPrompt(match, SR, gk, 'bare');
    }
    return;
  }
  if (isHumanTeam(match, gk.team) && !forced) {
    if (match.prompt) expirePrompt(match);
    SR.data.auto = match.teams[SR.team].human < 0 && rand(match.rng.sim) < PR.auto[match.cfg.difficulty[SR.team]];
    showPrompt(match, SR, gk, 'special');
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

/** 지금부터 필살 슛을 막기 딱 맞는 순간까지의 실제 틱. */
function idealFor(match, SR) {
  return Math.max(0, Math.round(planeReal(match, SR, PR.slowScale, PR.slowLastTicks)) - PR.early);
}

/** 일반 슛이 골키퍼의 손이 닿는 면에 오기까지의 세계 틱 (SOG 를 채운 뒤에 부른다). */
function touchEta(match, gkId) {
  const b = match.ball;
  const d = Math.abs(match.players[gkId].x - b.x) - PR.reach;
  return Math.max(0, Math.min(SOG.t, (d / Math.max(1, Math.abs(b.vx))) * 60));
}

export function pressPrompt(match, team) {
  const pr = match.prompt;
  if (!pr || pr.team !== team || pr.pressed >= 0) return;
  pr.pressed = match.simTick;
  const diff = Math.abs(pr.pressed - pr.ideal);
  const grade = diff <= PR.perfectTicks ? 'perfect' : diff <= PR.goodTicks ? 'good' : diff <= PR.okTicks ? 'ok' : 'miss';
  pr.grade = grade;
  emit(match, 'gkPrompt', { stage: 'press', team: pr.team, gk: pr.gk, kind: pr.kind, by: pr.by, ideal: pr.ideal | 0, grade, lock: !!pr.lock });
  clearSlow(match, 'prompt');
  pr.slow = false;
  const gk = match.players[pr.gk];
  if (pr.kind === 'bare') {
    const SR = findShot(match, pr);
    if (SR) SR.data.bare = grade;                       // 맨손: 등급만 적어 둔다. 공이 닿는 때 resolveClash 가 읽는다
  } else if (pr.kind === 'special') {
    const SR = findShot(match, pr);
    if (SR) SR.data.pressed = true;
    // 아직 차기도 전에 눌렀다: 누름은 받아 두고 세이브는 공이 떠날 때 건다 (차는 모습을 우리 골키퍼의 띠와 벽이 덮지 않게)
    if (SR && SR.phase === 'windup') SR.data.early = grade;
    else requestInternal(match, gk, 'save', { shotRid: SR ? SR.rid : -2, grade, deny: true });
  } else {
    requestInternal(match, gk, 'save', { shotRid: -1, grade, deny: true, eta: match.spx.nEta, z: match.spx.nZ });
  }
}

function findShot(match, pr) {
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const R = l_[i_];
    if ((R.kind === 'shot' || R.kind === 'ultimate') && R.id === pr.shotId && R.by === pr.by && (R.phase === 'windup' || R.phase === 'fly')) return R;
  }
  return null;
}

export function tickPrompts(match) {
  if (match.phase !== 'play') return;
  const spx = match.spx;
  let flying = null;
  for (let i_ = 0, l_ = spx.live; i_ < l_.length; i_++) { const R = l_[i_];
    if ((R.kind === 'shot' || R.kind === 'ultimate') && (R.phase === 'windup' || R.phase === 'fly')) { flying = R; break; }
  }
  const pr = match.prompt;
  if (flying && flying.data.early && flying.phase === 'fly') {
    const grade = flying.data.early;
    flying.data.early = null;
    requestInternal(match, defGk(match, flying.team), 'save', { shotRid: flying.rid, grade, deny: true });
  }
  if (pr && pr.pressed < 0) {
    if (facesSpecial(pr)) {
      const SR = findShot(match, pr);
      if (!SR) expirePrompt(match);
      else {
        if (!pr.lock) {
          pr.ideal = match.simTick + idealFor(match, SR);
          pr.lock = SR.phase === 'fly' && pr.ideal - match.simTick <= PR.lock;
        }
        if (SR.data.auto && SR.phase === 'fly' && pr.ideal + PR.early - match.simTick <= PR.auto.eta) {
          // 누르지 않았다: 골키퍼가 스스로 막아 본다. 실제 틱으로 센다 — 세계 틱으로 세면 만남 앞이 느려진 만큼 일찍 나서서 사람의 누름을 가로챘다
          expirePrompt(match);
          const gk = match.players[pr.gk];
          if (gkCanSave(match, gk)) requestInternal(match, gk, 'save', { shotRid: SR.rid, grade: 'ok', deny: false });
        } else if (!pr.slow && SR.phase === 'fly' && pr.ideal + PR.early - match.simTick <= PR.slowLastTicks) { slowNow(match, PR.slowScale, 'prompt'); pr.slow = true; }
      }
    } else if (!shotOnGoal(match, pr.team, SOG, true)) expirePrompt(match);
    else {
      if (!pr.lock) {
        pr.ideal = match.simTick + Math.round(touchEta(match, pr.gk) / Math.max(0.05, match.time.scale || 1));
        pr.lock = pr.ideal - match.simTick <= PR.lock;
      }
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
  if (!shotOnGoal(match, team, SOG, isHumanTeam(match, team))) return;
  if (SOG.speed < PR.dangerIconSpeed || SOG.t > PR.dangerIconTicks) return;
  match.spx.normalShot = key;
  const gk = match.players[team * 5];
  if (!gkCanSave(match, gk)) return;
  if (isHumanTeam(match, team)) {
    if (match.prompt) return;
    const eta = touchEta(match, gk.id);
    const scale = Math.max(0.25, Math.min(PR.slowScale, eta / PR.minWindowTicks));
    const ideal = match.simTick + Math.round(eta / scale);
    match.prompt = { team, gk: gk.id, kind: 'normal', by: s.by, shotId: null, start: match.simTick, ideal, pressed: -1, grade: null, slow: true, lock: false };
    match.spx.nEta = SOG.t; match.spx.nZ = SOG.z;
    slowNow(match, scale, 'prompt');
    emit(match, 'gkPrompt', { stage: 'show', team, gk: gk.id, kind: 'normal', by: s.by, ideal, grade: null });
    return;
  }
  const dec = modsOf(match).ai.aiGkSpecial(match, gk.id, { kind: 'normal', shotId: null, ultimate: false }) || { use: false };
  if (dec.use) requestInternal(match, gk, 'save', { shotRid: -1, grade: dec.grade || 'ok', deny: false, eta: SOG.t, z: SOG.z });
}

export { recById };
