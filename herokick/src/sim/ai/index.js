// src/sim/ai/index.js — sim-ai 의 창구 (ARCHITECTURE 8.5절, GDD 11장 · 9.7 · 9.9절).
//# allFunctionsCalledOnLoad
//
//   initAI(match)                  createMatch 의 끝에 한 번. teams[t].ai · players[i].ai 를 채운다
//   thinkAI(match)                 세계 틱마다 한 번 (7장 5단계, play 에서만). ctrl === −1 인 모든 선수의 cmd 를 매 틱 완전히 채운다 (넘겨받은 골키퍼도: human_gk.js)
//   aiClashMash(match, team)       격돌이 시작될 때 AI 팀의 연타 수 = round(mashMax × 난이도 연타값 ± 0.8)
//   aiGkSpecial(match, gkId, ctx)  골키퍼 필살 세이브를 쓸지와 타이밍 등급 (GDD 9.9)
//
// 결정론: 난수는 match.rng.ai 만, 기억은 teams[t].ai · players[i].ai 만 (JSON 그대로). 틱 세기는 match.tick 이 아니라
// teams[0].ai.n (thinkAI 가 불린 수) — headless 와 화면 있는 실행이 같은 세계 틱에서 같은 값을 가진다 (8.3절).

import { BALANCE } from '../../data/index.js';
import { neutral, driveButtons, predictCheap, diffOf, dummyOf, hash01, ROLE } from './util.js';
import { analyzeTeam, computeEtas, initTeamMemory, prepTeams, ROLE_OF, NOPP } from './team.js';
import { thinkField } from './field.js';
import { thinkGK, gkSpecialDecision } from './gk.js';
import { hyp2 } from '../../core/math.js';
import { driveKeeper } from '../human_gk.js';

/** players[i].ai 의 모양 (모두 수 · 문자열 — 직렬화에 그대로). */
function playerMemory() {
  return {
    btn: '', hold: 0,                // 버튼 예약 (util.press)
    plan: 0, tgt: -1, aimZ: 0, inner: 0, spT: 0, foolEnt: -1, foolUntil: 0, foolDecoy: -1, foolClone: -1, dec: 0, had: 0, clearT: 0,
    spPoss: -1, dsPoss: -1, dDec: 0, chg: -1, chgAt: 0, cSeen: -1, cAt: 0, lunge: 0, daze: 0,
    thr: -1, thrAt: 0, thrDo: 0,     // 반사: 지금 보고 있는 공격자 · 처음 본 틱 · 굴린 결과
    lastChain: 0, tech: 0, aerDo: 0, otDo: 0, otWait: 0, mk: -1,
    holdT: 0, cornT: 0, armK: -1, barge: false, ptx: 0, ptz: 0, pRole: -1,   // 공을 가진 틱 · 구석 틱 · 준비한 크로스(pass.tick) · 어깨치기 누름 (GAMEPLAY_SPEC §5.3 · 5.6)
    seen: -1, sz: 0, sy: 0, st: 0, rel: -1, shT: -999, jit: 0,   // 골키퍼
    ovK: -2, ovDo: 0,                // 오버헤드킥: 굴린 공(lastTouchTick) · 굴린 결과 (POLISH_SPEC 3.3)
  };
}

export function initAI(match) {
  for (let i_ = 0, l_ = match.teams; i_ < l_.length; i_++) { const T = l_[i_]; initTeamMemory(T); }
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; p.ai = playerMemory(); }
}

export function thinkAI(match) {
  const mem = match.teams[0].ai;
  mem.n += 1;
  const n = mem.n;
  const b = match.ball;
  predictCheap(match);
  if (b.mode !== 'owned' && b.mode !== 'held') computeEtas(match);
  prepTeams(match);
  const C0 = analyzeTeam(match, 0, diffOf(match, 0));
  const C1 = analyzeTeam(match, 1, diffOf(match, 1));
  updateCalls(match);
  // 킥오프 직후 첫 틱: 골 · 하프타임 전에 예약해 둔 누름(슛 충전 등)과 계획을 버린다 — 센터 서클에서 묵은 슛이 나가지 않게
  const fresh = match.phaseTick === 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    const mine = p.ctrl !== -1;
    if (mine && !(p.isGK && match.core.mineGK === true)) continue;          // 사람이 쥔 골키퍼는 AI 가 먼저 정하고 그 위에 손을 얹는다 (GROW_SPEC 5.3)
    if (fresh) { p.ai.hold = 0; p.ai.btn = ''; p.ai.plan = 0; p.ai.otDo = 0; }
    neutral(p.cmd);
    if (p.state === 'out') { p.ai.hold = 0; continue; }
    const dummy = dummyOf(match, p.team);
    if (dummy === 'still') { p.ai.hold = 0; continue; }
    const C = p.team === 0 ? C0 : C1;
    const D = diffOf(match, p.team);
    if (p.isGK) { thinkGK(match, p, C, D, n); if (mine) driveKeeper(match, p); }
    else thinkField(match, p, C, D, n, dummy);
    driveButtons(p);
  }
}

// football-2 0단계 C (FEEL F-14): 빈 동료 신호 p.call — 0 없음 · 1 비었음 · 2 침투(ai.run). 이미 계산한 ROLE_OF · NOPP 만 옮긴다.
// 난수를 쓰지 않고 아무도 읽지 않는 상태 칸이라 결과가 바뀌지 않는다(그림 · HUD 용).
const CALL = { minDist: 8, maxDist: 22, cone: 50 * Math.PI / 180, freeRadius: 4 };
function updateCalls(match) {
  const b = match.ball;
  const c = (b.mode === 'owned' || b.mode === 'held') && b.owner >= 0 ? match.players[b.owner] : null;
  const human = c && c.ctrl >= 0 ? c : null;
  let ax = 0; let az = 0;
  if (human) {
    const m = hyp2(human.cmd.mx, human.cmd.mz);
    if (m > 0.2) { ax = human.cmd.mx / m; az = human.cmd.mz / m; } else { ax = Math.sin(human.yaw); az = Math.cos(human.yaw); }
  }
  const cosCone = Math.cos(CALL.cone);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    let call = 0;
    if (human && p.team === human.team && p !== human && !p.isGK && p.state !== 'out') {
      if (ROLE_OF[p.id] === ROLE.RUN) call = 2;
      else if (NOPP[p.id] > CALL.freeRadius) {
        const dx = p.x - human.x; const dz = p.z - human.z;
        const d = hyp2(dx, dz);
        if (d >= CALL.minDist && d <= CALL.maxDist && (dx * ax + dz * az) / d >= cosCone) call = 1;
      }
    }
    p.call = call;
  }
}

export function aiClashMash(match, team) {
  const max = BALANCE.special.clash.mashMax;
  const luck = hash01(match.rng.ai.s, match.rng.sim.s, team + 41) - 0.5;      // 판마다 한 번쯤 더 · 덜 두드린다 (난수 줄기는 쓰지 않는다)
  return Math.max(0, Math.min(max, Math.round(max * diffOf(match, team).mash + 1.6 * luck)));
}

export function aiGkSpecial(match, gkId, ctx) {
  return gkSpecialDecision(match, gkId, ctx);
}
