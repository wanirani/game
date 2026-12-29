// src/sim/step.js — 한 틱 (ARCHITECTURE 7장의 순서를 정확히).
//# allFunctionsCalledOnLoad
//
//   stepMatch(match, inputs, opts, mods)   core.js 의 step 이 부른다. 같은 match 를 고쳐서 돌려준다.
//
// 단계의 주인: 0 여기 · 1 input.js · 2 · 3 · 12 time.js · 4 · 11 rules.js · 5 ai/ · 6 actions.js (+ keeper.js · specials/)
//              7 players.js · 8 specials/ · hazards.js · 9 combat.js · 10 physics.js (+ actions.js · keeper.js 의 훅)

import { wire } from './events.js';
import { routeInputs, latchAI } from './input.js';
import { keeperTurn } from './human_gk.js';
import { stepCine, stepTime, finalizeTime } from './time.js';
import { rulesPre, rulesPost, updateHints } from './rules.js';
import { stepActions, BALL_HOOKS } from './actions.js';
import { stepMotion } from './players.js';
import { stepHazards } from './hazards.js';
import { stepCombat } from './combat.js';
import { stepBall } from './physics.js';
import { stepAbility } from './ability.js';
import { watchShot } from './shoot.js';
import { watchDrama } from './drama.js';
import { applyDebug, checkInvariants } from './debug.js';

/** 0단계의 직전 값: 렌더 보간용 px · py · pz (· pyaw), tp = false. */
function snapshot(match) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw; p.tp = false;
  }
  const b = match.ball;
  b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = false;
  for (let i_ = 0, l_ = match.ents; i_ < l_.length; i_++) { const e = l_[i_]; e.px = e.x; e.py = e.y; e.pz = e.z; }
}

/** 12단계의 cfg.debug 불변식. 위반이면 던진다 (step 이 던지는 유일한 경우 — 8.2절). */
function debugCheck(match) {
  if (!match.cfg.debug) return;
  const errs = checkInvariants(match);
  if (errs.length) throw new Error(`sim: invariant broken at tick ${match.tick}: ${errs.join('; ')}`);
}

/** 2 · 3단계에서 끝나는 틱 (세계가 서 있다): 버튼 안내만 다시 계산하고 마무리한다 (20.8절). */
function frozenTick(match) {
  updateHints(match);
  finalizeTime(match);
  debugCheck(match);
  return match;
}

export function stepMatch(match, inputs, opts, mods) {
  // 0. 시작
  match.events = [];
  match.tick += 1;
  if (match.phase === 'ended') return match;
  wire(match, mods);
  snapshot(match);
  match.core.skipCine = !!(opts && opts.skipCine);
  applyDebug(match);

  // 1. 입력
  routeInputs(match, Array.isArray(inputs) ? inputs : []);
  if (match.core.mineGK === true) keeperTurn(match, match.cfg.humans[0].team);          // 골키퍼를 내 손으로 하는 경기만 (GROW_SPEC 5장)

  // 2. 연출 정지 · 3. 시간
  if (stepCine(match, mods.specials)) return frozenTick(match);
  if (stepTime(match)) return frozenTick(match);

  // 4. 규칙 앞 — play 가 아니면 5 · 6 을 건너뛴다
  const play = rulesPre(match);

  // 5. AI · 6. 행동
  if (play) {
    mods.ai.thinkAI(match);
    latchAI(match);
    stepActions(match);
  }

  // 7. 선수 운동
  stepMotion(match);

  // 8. 필살기 · 해저드
  mods.specials.updateSpecials(match);
  stepHazards(match);

  // 9. 격투
  if (match.phase === 'play') stepCombat(match);

  // 10. 공
  stepBall(match, BALL_HOOKS);
  watchShot(match); // football-2 0단계 C: 슛 감시 자리 (지금 빈 함수, S6 이 채운다)
  watchDrama(match); // 이번 틱의 사건에서 이야기를 읽는다: 살아 있는 공 · 리바운드 · 골라인 (POLISH_SPEC 9.3)

  if (match.core.ab) stepAbility(match); // 도전 모드의 기술: 끝난 쓰임을 닫는다 (이름표를 정하는 규칙 앞에서)

  // 11. 규칙 뒤
  rulesPost(match);

  // 12. 마무리
  finalizeTime(match);
  debugCheck(match);
  return match;
}
