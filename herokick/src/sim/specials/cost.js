// src/sim/specials/cost.js — 필살기의 기력 비용. 비용을 읽는 자리는 여기 하나다 (PLAY3 2.8).
//# allFunctionsCalledOnLoad
// request.js · rules.js(hint.dCost · dOk) · ai/field.js · ai/spuse.js 가 같이 읽으므로 BALANCE 말고는 아무것도 들여오지 않는다.

import { BALANCE } from '../../data/index.js';

const KC = BALANCE.ki.cost;

/**
 * 그 선수가 이 필살기를 쓰는 비용. 사람이 조종하는 선수의 수비 필살기는 데이터의 cost 보다 먼저 ki.cost.defenseSpecial 이다 —
 * roster.json 은 모든 필살기에 cost 를 적어 두기 때문이다. 컴퓨터와 그 밖은 데이터의 cost, 없으면 ki.cost 표.
 */
export function costOf(sp, p) {
  if (p && p.ctrl >= 0 && sp.kind === 'defense') return KC.defenseSpecial;
  if (Number.isFinite(sp.cost) && sp.cost > 0) return sp.cost;
  return sp.kind === 'ultimate' ? KC.ultimate : sp.kind === 'save' ? KC.saveSpecial : KC.special;
}
