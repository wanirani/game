// src/sim/range.js — 거리의 규칙: 골문에서 멀수록 슛이 어떻게 약해지는가 (12.1). 진짜 경기와 컴퓨터의 어림, 화면이 이 한 자리만 읽는다.
//# allFunctionsCalledOnLoad
//
// 벽이 아니라 비탈이다: 가까이 갈수록 분명히 잘 들어가고, 멀리서도 쏠 수는 있지만 값을 치른다. 숫자는 BALANCE.shot.range · shot.knuckle.near ·
// special.power.way, 재는 도구는 tools/simtest/range.mjs (--gate 가 띠를 지킨다).
//   보통 슛   금색 칸이 goldFrom m 부터 goldPer m 마다 한 틱 좁아진다(goldCut). 차지를 시작한 틱에 정해져 막대에 그대로 보인다: 멀수록 손이 어려워진다.
//             무회전은 가까울수록 구석까지 겨눈다(knuckleWide): 17 m 와 18 m 사이에 있던 벽이 비탈이 된다. 17 m 안과 20 m 밖의 솜씨는 12.0.4 그대로다.
//   필살 슛   way.from m 까지는 힘이 그대로이고 그 뒤로 1 m 마다 way.perM 씩 빠진다(powerLeft). 빈손의 골키퍼를 뚫을 확률에 남은 몫을 곱하고(goalChance),
//             필살 세이브와의 힘겨루기는 빠진 몫 × way.tug 점만큼 뒤에서 시작한다(wayTug). 궁극기는 way.ultKeep 의 몫만큼 천천히 빠진다.
//             컷인 · 비행의 빠르기와 길이는 거리와 상관없이 그대로다.
// 두 팀이 같은 규칙을 따르고, 난수를 뽑지 않는다.
//
//   shotRange(p, d, ult)   화면이 쓸 것: 선수 p 가 골문까지 d m 에서 쏘면 어떤 슛인가 (가까움 · 중간 · 멂, 남은 힘, 금색 칸이 좁아진 틱)

import { BALANCE } from '../data/index.js';
import { abilityOf, atLevel } from '../data/abilities.js';
import { abOf } from './ability.js';

const SP = BALANCE.special;
const PW = SP.power;
const WAY = PW.way;
const CL = SP.clash;
const RG = BALANCE.shot.range;
const KN = BALANCE.shot.knuckle;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ramp = (v, from, to) => clamp((v - from) / (to - from), 0, 1);

// ── 필살 슛 ───────────────────────────────────────────────────────────────────

/** 골문까지 d m 를 날아간 필살 슛에 남은 힘의 몫 (1 = 그대로 … way.min). */
export const powerLeft = (d, ult) => clamp(1 - WAY.perM * (ult ? 1 - WAY.ultKeep : 1) * (d - WAY.from), WAY.min, 1);

/** GDD 9.2 의 위력 S, 난수 빼고: 필살기의 힘 power · 원형 · 궁극기인가 · 슛 스탯 · 거리 d m · 모은 몫 charge 0…1. */
export function specialForce(power, arch, ult, shotStat, d, charge) {
  const f = clamp(PW.distMax - PW.distSlope * (d - PW.distRef), PW.distMin, PW.distMax);
  let bonus = 0;
  if (arch === 'drop') bonus += SP.shot.drop.powerBonus;
  if (arch === 'giant') bonus += SP.shot.giant.powerBonus;
  if (ult) bonus += SP.ultimate.powerBonus;
  return power * f + PW.perShotStat * (shotStat - 5) + bonus + PW.chargeBonus * charge;
}

/** 필살 세이브 없이 막는 골키퍼를 뚫을 확률: 힘의 차이 delta 와 남은 힘의 몫 left. */
export const goalChance = (delta, left) => clamp((delta - CL.goalFrom) / CL.goalSpan, 0, 1) * left;

/** 힘겨루기(필살 슛 대 필살 세이브)에서 멀리서 쏜 쪽이 뒤에서 시작하는 점수. */
export const wayTug = (left) => WAY.tug * (1 - left);

// ── 보통 슛 ───────────────────────────────────────────────────────────────────

/** 멀리서도 가까이처럼 차는 m (중거리 한 방의 reach). 없으면 0 */
export function farReach(p) {
  const ab = abOf(p); const lv = ab ? ab.ab_long : 0;
  return lv ? atLevel(abilityOf('ab_long').reach, lv) : 0;
}

/** 골문까지 d m 에서 금색 칸이 좁아지는 틱. reach = farReach(p). */
export const goldCut = (d, reach) => clamp(Math.ceil((d - reach - RG.goldFrom) / RG.goldPer), 0, RG.goldMax);

/** 무회전의 겨냥을 안쪽으로 당기는 끝 (옆 m): 가까우면 덜 흔들리므로 구석까지, 멀수록 가운데로. near = shot.knuckle.near, 춤추는 무회전은 그 기술의 near. */
export const knuckleWide = (d, near) => KN.aimMax + (near.aim - KN.aimMax) * (1 - ramp(d, near.from, near.to));

// ── 화면이 쓸 것 ──────────────────────────────────────────────────────────────

/**
 * 선수 p 가 골문까지 d m 에서 쏘는 슛의 갈래와 남은 힘. 상태를 바꾸지 않고 난수도 쓰지 않는다.
 * { zone 'near' 가깝다 | 'middle' 중거리 | 'far' 멀다, left 필살 슛에 남는 힘의 몫 0…1 (ult = 궁극기), cut 금색 칸이 좁아진 틱 }
 * 갈래의 금은 슛 스탯 1 마다 perStat m 멀어진다. 중거리 한 방은 먼 쪽의 금만 reach × perReach 만큼 민다: 18 m 안에서는 아무것도 바꾸지 않는 기술이라 '가까움' 은 넓어지지 않는다.
 */
export function shotRange(p, d, ult = false) {
  const reach = farReach(p); const more = RG.perStat * (p.stats.shot - 5);
  return { zone: d <= RG.near + more ? 'near' : d <= RG.far + more + reach * RG.perReach ? 'middle' : 'far', left: powerLeft(d, ult), cut: goldCut(d, reach) };
}
