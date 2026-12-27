// src/sim/ability.js — 도전 모드의 기술: 누른 틱에 맞는지 보고, 움직이는 동안 등급을 정한다 (docs/SHOP_SPEC.md 4.3 · 9장). 담당 sim.
//# allFunctionsCalledOnLoad
//
// 지금은 껍데기다(SHELL): 아무 파일도 이것을 들이지 않고, 모두 '기술이 없다' 를 돌려준다. 채우는 묶음은 S 이고, 다 채우면 SHELL 줄을 지운다.
// 지킬 것 (9.1):
//   1. 새 규칙은 모두 abOf(p) 로 시작한다. 영웅과 다른 모드의 선수에게는 두 칸이 없으므로 언제나 null 이고, 있던 줄이 그대로 돈다
//   2. 난수는 rng.ai 만, 기술을 가진 선수가 공을 가졌을 때만 부른다. 경기의 난수 흐름과 시계는 이 파일에 없다
//   3. 새 기억(abCd · abHT · abSeen · abSlowAt)은 처음 쓸 때 만든다. 기술이 없는 경기의 worldHash 에 새 열쇠가 생기지 않는다
// 수는 모두 data/abilities.js 에 있다.

export const SHELL = true;

/** 이 선수가 지금 쓸 수 있는 기술 { id: 단계 } | null. d.ab 은 제 것, d.abHand 는 사람이 움직이는 동안만 */
export const abOf = (p) => p.d.ab || (p.ctrl !== -1 && p.d.abHand) || null;

/** 누른 틱에 드리블 기술이 맞는가 → startMove 에 넘길 것 | null (보통 스핀) */
export const pickMove = (/* match, p */) => null;
export function startMove(/* match, p, m */) {}
export function tickMove(/* match, p */) {}
/** 공을 정해진 길로 옮겼으면 true. 길이 없는 기술이면 false 이고 physics.js 의 있던 줄이 돈다 */
export const movePath = (/* p, b, dt */) => false;
/** 슛에 곱할 것 { speed, spin, error, read, thru, keep } | null */
export const shotMods = (/* match, p, shot */) => null;
