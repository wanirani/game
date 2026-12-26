// src/sim/ai/spuse.js — AI 가 필살기를 언제 쓰는가 (GDD 8.4 · 9.1 · 9.2 · 9.7 · 9.10 · 11.3 · 11.4).
//# allFunctionsCalledOnLoad
//
//   specialGoalOdds   필살 슛 · 궁극기의 골 확률 어림: 9.2 의 S 와 9.7 의 G (상대 골키퍼의 기력 · 세이브 · 상성 · 읽기).
//                     골키퍼의 기력 점은 양 팀 모두에게 보인다 (8.4) — AI 도 그것을 보고 쏜다.
//   carrierDanger     상대 공 가진 선수가 얼마나 위험한가: 우리 골문까지의 거리 · 슛이나 필살기를 모으는 중 · 기력.
//   SPU               판단의 문턱 (sim-ai 의 튜닝 값, 숫자를 바꿀 때는 simtest matches 로 다시 잰다).
// 상태를 읽기만 한다. 난수를 쓰지 않는다.

import { BALANCE, getSpecial } from '../../data/index.js';
import { clamp } from '../../core/math.js';
import { costOf } from '../specials/cost.js';
import { tugOdds } from '../specials/tug.js';
import { L, dirOf, dist, diffOf } from './util.js';

const SP = BALANCE.special;
const PW = SP.power;
const CL = SP.clash;
const SV = SP.save;
const GKB = BALANCE.gk;
const PRB = SP.gkPrompt.bonus;

export const SPU = Object.freeze({
  // 필살 슛: 이 거리(m) 안 · 골문 정면과의 cos 이 이 값 이상 · 골 확률 어림이 shotOdds 이상일 때만 (한 소유에 한 번 굴림).
  // 거리 한계는 난이도 · 원형과 상관없이 shotMaxDist 다 (PLAY3 2.10 — 예전에는 18 + 16·잡음, 거인 슛은 + 5 m 였다)
  // shotOdds · giantOdds 는 .40 · .28 이었다: clash.goalFrom 이 −8 에서 −3 이 되어 어림이 5/28 만큼 낮게 나오므로 절반쯤 따라 내렸다 (PLAY3 SIM-3).
  shotMaxDist: 18, shotCos: 0.45, shotOdds: 0.32,
  giantBonus: 0.25, giantOdds: 0.22,   // 거인 슛(위력 덤)은 문턱이 낮고 값에 덤이 있다
  // 앞 필살기의 결과를 보는 동안(special.calm) 이만큼(틱)만 남았고 waitRoom m 안에 상대가 없으면, 보통 슛의 값을 waitShot 만큼 낮추고 제 차례를 기다린다
  waitTicks: 90, waitRoom: 1.8, waitShot: 0.35,
  // 궁극기: 3칸 · 자기 골 구역 밖(9.10) · 이 거리 안 · 이 cos 이상 · 골 확률 어림 ultOdds 이상
  ultDist: 21, ultCos: 0.4, ultOdds: 0.6,
  // 필살 돌파: 자기 진영 · 앞 6 m 안의 상대 둘 이상(GDD 11.3), 또는 앞을 막은 수비(markDist m 안)가 있고 좋은 패스(passBelow)가 없을 때
  markDist: 2.2, passBelow: 0.55,
  // 필살 수비: 위험도(carrierDanger)가 이만큼일 때만, 팀마다 한 소유에 한 번, 팀의 필살 수비 사이 gap 틱
  dangerFar: 24, dangerNear: 11, defDanger: 0.8, defGap: 420,
  // 원형마다 위험도 문턱: 쓰러뜨리는 충격파 · 돌진은 일찍, 공만 빼앗는 끌어당김 · 속박은 골문 가까이에서만 (넉다운 목표 4–6/분),
  // 방벽은 충격파와 같다 — 필살 슛을 모으는 상대는 위험도에 0.7 이 붙어 저절로 넘는다 (PLAY3 SIM-3 부터 방벽도 공을 따내므로 0.4 에서 올렸다)
  shockDanger: 0.8, rushDanger: 0.8, pullDanger: 1.2, freezeDanger: 1.2, wallDanger: 0.8,
  // 궁극기를 가진 주장은 3칸을 모은다: 1칸 필살 수비는 이 위험도(골문 바로 앞 · 필살 슛 준비)에서만
  captainDefDanger: 1.4,
  // 컴퓨터끼리의 경기에서만 쓰는 문턱 (PLAY3 SIM-3 · SIM-4): 골 확률의 goalFrom −3 과 18 m 상한으로 필살 슛이 줄어 넘어짐이 분당 3.3 으로 떨어졌다 (기준 3.6).
  // 쓰러뜨리는 원형(충격파 shockRadius m 안 · 돌진)과 필살 돌파(공을 빼앗기지 않고 넘어뜨린다)를 더 일찍 쓴다. 사람을 상대할 때는 위의 값과
  // special.ai.defCap · balance_ai defend.special.shockRadius 그대로다
  aiOnly: Object.freeze({ markDist: 3.5, passBelow: 0.8, shockRadius: 5, shockDanger: 0.3, rushDanger: 0.45, captainDefDanger: 1.0, defGap: 300 }),
});

/** 9.2 의 S (난수 0). charge 0…1 = 기 모으기 몫. */
function estPower(p, sp, d, charge) {
  const f = clamp(PW.distMax - PW.distSlope * (d - PW.distRef), PW.distMin, PW.distMax);
  let bonus = 0;
  if (sp.archetype === 'drop') bonus += SP.shot.drop.powerBonus;
  if (sp.archetype === 'giant') bonus += SP.shot.giant.powerBonus;
  if (sp.kind === 'ultimate') bonus += SP.ultimate.powerBonus;
  return sp.power * f + PW.perShotStat * (p.stats.shot - 5) + bonus + PW.chargeBonus * charge;
}

const pGoalOf = (delta) => clamp((delta - CL.goalFrom) / CL.goalSpan, 0, 1);

/**
 * 골 확률 어림 (0…1). 골키퍼가 세이브를 쓸 확률은 그 팀의 난이도 값(궁극기에는 언제나), 타이밍은 그 분포의 평균,
 * 위치 보정과 연타는 양쪽이 비긴다고 본다. 속임 슛은 못 읽을 확률만큼 G 를 깎는다.
 */
export function specialGoalOdds(match, p, sp, d, charge) {
  const gk = match.players[(1 - p.team) * 5];
  if (gk.state === 'out') return 1;
  const S = estPower(p, sp, d, charge);
  const GD = diffOf(match, gk.team);
  const def = gk.stats.defense;
  const ult = sp.kind === 'ultimate';
  const trick = CL.trickArchetypes.includes(sp.archetype) ? CL.readFailPenalty * (1 - GD.gkRead * (ult ? SP.ultimate.readFactorScale : 1)) : 0;
  const pNo = pGoalOf(S - (GKB.normalSave.base + GKB.normalSave.perDef * def - trick));
  const saveId = gk.d.sp && gk.d.sp.save;
  if (!saveId || gk.ki < BALANCE.ki.cost.saveSpecial || match.golden.stage >= 2) return pNo;
  const sv = getSpecial(saveId);
  if (!sv) return pNo;
  const use = ult ? 1 : GD.gkSpecialUse;
  const [pp, pg] = GD.gkTiming;
  const mu = SV[sv.archetype] && SV[sv.archetype].matchup && Number.isFinite(SV[sv.archetype].matchup[sp.archetype]) ? SV[sv.archetype].matchup[sp.archetype] : 0;
  let G = sv.power + GKB.saveSpecialPerDef * (def - 5) + pp * PRB.perfect + pg * PRB.good + mu;
  if (sv.archetype !== 'time') G -= trick;
  if (sv.archetype === 'punch') G += SV.punch.powerBonus;
  const delta = S - G;
  const pSave = tugOdds(delta - GKB.position.nearBonus, ult);      // 두 필살기의 힘겨루기 (specials/tug.js): 골키퍼는 거의 언제나 공 앞에 서 있다
  return use * pSave + (1 - use) * pNo;
}

/** 골문 정면과 이루는 각의 cos (1 = 정면, 0 = 골라인 위 옆). */
export function goalCos(team, x, z) {
  const gx = L * dirOf(team);
  const d = dist(x, z, gx, 0);
  return d > 1e-6 ? ((gx - x) * dirOf(team)) / d : 1;
}

/** 그 선수가 kind 필살기를 갖고 있고 기력이 되는가 (비용은 specials/cost.js 한 자리에서만 읽는다). */
export function canAfford(p, kind) {
  const id = p.d.sp ? p.d.sp[kind] : null;
  return !!id && p.ki + 1e-9 >= costOf(getSpecial(id), p);
}

/** 상대 c 가 우리 팀(team) 골문에 얼마나 위험한가 (0 … 약 2). */
export function carrierDanger(match, team, c) {
  const d = dist(c.x, c.z, -L * dirOf(team), 0);
  let v = clamp((SPU.dangerFar - d) / (SPU.dangerFar - SPU.dangerNear), 0, 1);
  if (c.state === 'charge') v += c.sub === 'special' ? 0.7 : 0.35;
  else if (c.state === 'special') v += 0.7;
  if (c.d && canAfford(c, 'shot')) v += 0.1;                   // 공 가진 선수가 없으면 c 는 공이다
  if (c.isCaptain && c.ki >= BALANCE.ki.cost.ultimate) v += 0.2;
  return v;
}
