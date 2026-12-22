// src/sim/specials/saveview.js — 슈퍼세이브 뒤의 다시 보기 창 (PLAY3 SIM-3, fb2_requests 'v2-saves-goal-replay' 요청 2).
//
// 경기 설정 options.saveReplay 가 참일 때만 연다 (기본 거짓 — 그림 쪽이 이 창에 다시 보기를 틀 수 있을 때 켠다. 틀 것이 없으면 정지 화면이 된다).
//   markSuperSave(match, gk)   슈퍼세이브가 난 틱을 적는다 (clash.js. 일반 슛의 슈퍼세이브는 keeper.js 가 core.superSave 에 같은 모양으로 적는다 — sim-core 는 specials 를 들여오지 않는다)
//   tickSaveView(match)        골키퍼가 그 공을 잡고 있으면 waitTicks 뒤에 연출 정지 'replay' 를 건다. withinTicks 안에 잡지 못하면(쳐낸 공의
//                              다툼이 이어지면) 열지 않는다: 살아 있는 공을 끊지 않는다.
//   tickSaveCine(match, c)     skipAfter 틱 뒤에 사람이 아무 버튼이나 새로 누르면 끝낸다 (골 다시 보기와 같은 규칙)
// 연출 정지라 세계는 한 틱도 흐르지 않는다: 켜도 꺼도 경기 결과는 같다. match.cine = { kind:'replay', by: 골키퍼, data:{ tick, simTick } } (그 선방의 틱).

import { BALANCE } from '../../data/index.js';
import { startCine } from '../time.js';

const V = BALANCE.special.saveReplay;
const BTN = ['a', 'b', 'c', 's'];

export function markSuperSave(match, gk) {
  match.core.superSave = { gk: gk.id, tick: match.tick, simTick: match.simTick };
}

export function tickSaveView(match) {
  const s = match.core.superSave;
  if (!s) return;
  const age = match.simTick - s.simTick;
  if (!match.cfg.options.saveReplay || age > V.withinTicks) { match.core.superSave = null; return; }
  const gk = match.players[s.gk];
  if (age < V.waitTicks || match.cine || match.time.hitStop > 0 || gk.state !== 'gkHold' || !gk.hasBall) return;
  match.core.superSave = null;
  startCine(match, { kind: 'replay', len: V.ticks, by: gk.id, team: gk.team, data: { tick: s.tick, simTick: s.simTick } });
}

export function tickSaveCine(match, c) {
  if (c.t < V.skipAfter) return;
  for (const T of match.teams) {
    if (T.human < 0 || T.ctrl < 0) continue;
    const h = match.players[T.ctrl].hold;
    for (const k of BTN) if (h[k] === 1) { c.len = c.t; return; }
  }
}
