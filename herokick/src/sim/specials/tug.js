// src/sim/specials/tug.js — 힘겨루기 막대: 필살 슛과 필살 세이브가 만났을 때의 하나뿐인 셈 (PLAY3 2.7).
//# allFunctionsCalledOnLoad
//
// 막대에 보이는 것이 곧 결과다. 막대 = 두 힘의 차이(필살기의 힘 · 선수 · 누른 때 · 상성 · 자리 · 지친 골키퍼) + 그날의 운 + 두드린 만큼. 끝났을 때 더 많이 차지한 쪽이 이긴다.
// 예전에는 막대가 두드린 횟수만 그리고 결과는 힘의 차이로 정해져서, 막대는 내 쪽인데 '상대가 막았다' 가 떴다.
// 운은 난수 줄기를 쓰지 않는다: 만나는 틱은 연출 정지의 경계라, 화면이 있는 경기와 없는 경기가 같은 순서로 줄기를 쓸 수 없다 (8.3절).
// clash.js(진짜 격돌)와 ai/spuse.js(컴퓨터의 어림)가 같이 읽으므로 BALANCE 말고는 아무것도 들여오지 않는다.

import { BALANCE } from '../../data/index.js';

const CL = BALANCE.special.clash;
const T = CL.tug;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 세 정수를 섞은 [-1, 1) */
function luckOf(a, b, c) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ (b | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ (c | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 2147483648 - 1;
}

/** 이 만남의 운 (힘의 점수, ±luck). */
export const tugLuck = (match, rid) => luckOf(match.rng.sim.s, rid, 0x7196) * T.luck;

/** 지친 골키퍼가 잃는 힘 (점수). worn = 요즘 치른 힘겨루기 (tugWear 가 쌓고 시간이 지운다) */
export const tugTired = (worn) => T.wornCut * Math.min(T.wornMax, worn);

/**
 * 그 팀 골키퍼가 지금 얼마나 지쳤는가: 힘겨루기 하나에 1, 공이 살아 있는 wornTicks 마다 1씩 풀린다. spx.worn[team] = [지친 수, 다음에 풀릴 때까지].
 * 첫 힘겨루기 때 생긴다 (필살기가 없는 경기의 상태는 그대로). simTick 으로 재지 않는다: 골 장면 동안에도 가서, 화면이 있는 경기와 없는 경기가 갈라진다.
 */
export function tugWorn(match, team) {
  const w = match.spx.worn ? match.spx.worn[team] : null;
  return w ? w[0] : 0;
}
export function tugWear(match, team) {
  if (!match.spx.worn) match.spx.worn = [null, null];
  match.spx.worn[team] = [Math.min(T.wornMax, tugWorn(match, team) + 1), T.wornTicks];
}
/** 경기 중인 세계 틱마다 (index.js updateSpecials) */
export function tugRest(match) {
  if (!match.spx.worn || match.phase !== 'play') return;
  for (let i_ = 0, l_ = match.spx.worn; i_ < l_.length; i_++) { const w = l_[i_]; if (w && w[0] > 0 && --w[1] <= 0) { w[0] -= 1; w[1] = T.wornTicks; } }
}

/** 힘의 차이 Δ(점수, 쏜 쪽이 +)를 막대 −1…1 로. 보통 필살 슛은 비슷한 힘에서 한가운데, 궁극기는 앞에서 시작한다. */
export const tugBar = (delta, ult) => clamp((delta + (ult ? T.even.ultimate : T.even.shot)) / T.scale, -1, 1);

/** 두드린 만큼 옮긴 막대. start = 만난 순간의 막대. 시작이 아무리 벌어져도 두드려 뒤집을 수 있게 startMax 안에서 시작한다. */
export const tugStart = (delta, ult) => clamp(tugBar(delta, ult), -T.startMax, T.startMax);
export const tugNow = (start, atk, def) => clamp(start + (atk - def) * T.tap, -1, 1);

/** 멈춘 막대: 이긴 쪽이 눈에 보이게 적어도 endMin 만큼은 앞선다. 꼭 같으면 막은 쪽이 이긴다. */
export const tugEnd = (bar) => (bar > 0 ? Math.max(bar, T.endMin) : Math.min(bar, -T.endMin));

/** 같은 빠르기로 두드렸을 때 쏜 쪽이 이길 어림 (0…1). delta 는 운을 뺀 힘의 차이. */
export const tugOdds = (delta, ult) => clamp(0.5 + (delta + (ult ? T.even.ultimate : T.even.shot)) / (2 * T.spread), 0.05, 0.95);
