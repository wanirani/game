// src/sim/specials/clash.js — 격돌: 필살 슛 대 골키퍼 (GDD 9.7 · 9.8, ARCHITECTURE 4.7 Clash · 10.3 · 20.3 · 20.6 · 20.7절).
//# allFunctionsCalledOnLoad
//
//   startClash(match, R)         판정면에 닿은 틱(8단계): 임팩트 · 원형의 고리 · 정지 'clash' (두 필살기가 처음 만나면 반반 그림 + struggle / 맨손이면 quick)
//   onClashStart / Tick / End    정지의 시작(clash{start}, 세이브의 release, 막대의 시작 · AI 연타 수) · 매 틱(연타 · 막대) · 끝(결과)
//
// 두 필살기의 만남은 막대가 곧 결과다 (tug.js): 힘의 차이에서 시작해 두드린 만큼 움직이고, struggleTicks 뒤에 멈춰 settleTicks 동안 서 있다가
// 더 많이 차지한 쪽이 이긴다. 맨손의 만남(quick)에는 막대가 없고 결과를 굴린다.
//   onTimestopStart / End        세이브 time 의 캐치: 45틱 정지 동안 골키퍼가 걸어가 집는다 → 정지가 끝나는 틱에 gkHold
//
// 난수: 결과의 굴림(맨손의 골 · 막대에서 진 쪽이 잡혔는가 쳐냈는가)은 모두 정지가 끝나는 틱(세계가 다시 도는 첫 틱의 맨 앞)에 rng.sim 으로 — 정지 길이가 0 이든 60 이든
// 같은 순서로 같은 수를 뽑는다 (8.3절 · 20.13절). AI 연타 수는 정지가 시작될 때 ai.aiClashMash 에 묻는다(난수를 쓰지 않는다).

import { BALANCE } from '../../data/index.js';
import { clamp, hyp2, hyp3 } from '../../core/math.js';
import { rand, randRange } from '../../core/rng.js';
import { emit, modsOf } from '../events.js';
import { markSuperSave } from './saveview.js';
import { startCine } from '../time.js';
import { setState, refreshInv, launch, knockdown, addKiRaw } from '../players.js';
import { ballFree, ballRadius } from '../physics.js';
import { gkCatch, gkParry } from '../keeper.js';
import { dramaOf, savedAgain } from '../drama.js';
import {
  SP, L, KI, dirOf, emitSpecial, impact, finish, specialHit, isOpponent, recById, entById, summonEvent, expirePrompt,
  showResult, splitTicks, decideAtEnd,
} from './common.js';
import { goalChance, wayTug } from '../range.js';
import { tugLuck, tugTired, tugStart, tugNow, tugEnd, tugWorn, tugWear } from './tug.js';
import { defGk, startPost, saveExpireFor, decoyZ, setClashHook } from './shot.js';

const CL = SP.clash;
const PRB = SP.gkPrompt.bonus;
const PRESS = SP.gkPrompt.press;
const SV = SP.save;
const GKB = BALANCE.gk;
const PARRY = GKB.parry;
// 결과가 난 뒤 (PLAY3 2.7): 멈췄다가 아주 느리게 흐른다 (common.showResult) — match.clash 는 그동안 남는다
const RESULT_HOLD = 30;            // 막대가 남는 세계 틱
const GK_PARRY_DOWN = 20;          // 쳐낸 골키퍼가 누워 있는 틱 (GDD 9.7) — 일어서기는 knockdown.getupTicks 가 더한다
const DEAD_DROP_UP = 2;

/** 이 슛에 걸린 필살 세이브 기록 (어느 단계든). */
export function linkedSave(match, R) {
  for (let i_ = 0, l_ = match.spx.live; i_ < l_.length; i_++) { const S = l_[i_]; if (S.kind === 'save' && S.shotRid === R.rid) return S; }
  return null;
}

function aiTeam(match, team) { return match.teams[team].human < 0; }

// ── 판정면에 닿음 ────────────────────────────────────────────────────────────

export function startClash(match, R) {
  const b = match.ball;
  const sp = b.sp;
  const gk = defGk(match, R.team);
  let S = linkedSave(match, R);
  if (S && S.phase === 'cutin') {
    // 세이브의 컷인이 이 틱에 섰다 (사람이 이상적인 틱에 눌렀다 — GDD 9.9 의 "완벽"). 공을 판정면에 세워 두고
    // 컷인 → 세이브 준비 동작(W ≥ 1) 뒤 다음 세계 틱의 tickFlight 가 다시 부를 때 격돌로 들어간다.
    // 20.3절 expired ② 는 "컷인이 서기도 전(줄)" 만이다.
    return;
  }
  if (S && S.phase !== 'windup') {
    // 컷인이 서기도 전(줄)에 공이 닿은 경우 — 세이브는 맞설 기회 없이 끝난다 (20.3절 expired ②)
    saveExpireFor(match, R);
    S = null;
  }
  const gkGone = gk.state === 'out' || gk.state === 'down' || gk.state === 'getup' || gk.state === 'launched';
  if (!S && gkGone) {
    // GDD 9.2: 골키퍼가 넉다운 중이거나 없으면 그대로 골
    const pr = match.prompt;
    if (pr && pr.shotId === R.id && pr.by === R.by) expirePrompt(match);
    startPost(match, R, 1);
    showResult(match, 'open');
    return;
  }
  sp.stage = 'clash';
  R.phase = 'clash';
  b.hidden = false;
  sp.aux.cv = [b.vx, b.vy, b.vz];
  impact(match, R, 'gk', [gk.id], b.x, b.y, b.z, sp.power);
  if (sp.archetype === 'drop') ring(match, R, b.x, b.z, SP.shot.drop.impactRadius, SP.shot.drop.impactPoise, 3);
  else if (sp.archetype === 'ground') ring(match, R, b.x, b.z, SP.shot.ground.clashRingRadius, SP.shot.ground.clashRingPoise, 1.5);
  if (sp.archetype === 'split' && sp.aux.ents) {
    for (let i_ = 0, l_ = sp.aux.ents; i_ < l_.length; i_++) { const id = l_[i_];
      const e = entById(match, id);
      if (e && !e.data.real) endEntQuiet(match, e, 'done');
    }
  }
  const pr = match.prompt;
  if (pr && pr.shotId === R.id && pr.by === R.by) expirePrompt(match);
  const struggle = !!S;
  // 만남 (PLAY3 2.7): 두 필살기가 처음 만나면 두 영웅의 반반 그림이 먼저 서고, 그것이 끝난 뒤부터 연타를 센다
  const split = struggle ? splitTicks(match, S.data.first) : 0;
  startCine(match, {
    kind: 'clash', len: struggle ? split + CL.struggleTicks + CL.settleTicks : CL.quickTicks, by: R.by, team: R.team, specialId: R.id,
    data: { struggle, split, rid: R.rid, saveRid: S ? S.rid : -1 },
  });
}

/** 판정면의 충격 고리 (drop · ground): 반경 안의 상대 필드 선수에게 균형 피해. */
function ring(match, R, x, z, radius, poise, push) {
  const victims = [];
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!isOpponent(R, q) || q.isGK) continue;
    const dx = q.x - x; const dz = q.z - z;
    const d = hyp2(dx, dz);
    if (d > radius) continue;
    const n = d || 1;
    const res = specialHit(match, R, q.id, {
      poise, hitstun: 16, knock: { x: (dx / n) * push, z: (dz / n) * push }, point: { x: q.x, y: 0.3, z: q.z }, dir: { x: dx / n, z: dz / n },
    });
    if (res.hit) victims.push(q.id);
  }
  if (victims.length) impact(match, R, 'ground', victims, x, 0, z, match.ball.sp ? match.ball.sp.power : R.power);
}

function endEntQuiet(match, e, reason) {
  const i = match.ents.indexOf(e);
  if (i < 0) return;
  match.ents.splice(i, 1);
  emit(match, 'entEnd', { ent: e.id, entType: e.type, reason, x: e.x, y: e.y, z: e.z });
}

// ── 정지의 시작 · 매 틱 ──────────────────────────────────────────────────────

export function onClashStart(match, c) {
  const R = recById(match, c.data.rid);
  if (!R) return;
  const S = c.data.saveRid >= 0 ? recById(match, c.data.saveRid) : null;
  const gk = defGk(match, R.team);
  const b = match.ball;
  const struggle = !!c.data.struggle && !!S;
  match.clash = {
    stage: struggle ? 'struggle' : 'quick', shooter: R.by, gk: gk.id, shotId: R.id, saveId: S ? S.id : null,
    t: 0, len: c.len, split: c.data.split | 0, mash: [0, 0], bar: 0, result: null, delta: null,
  };
  if (struggle) {
    // 막대의 시작 = 지금의 힘의 차이. 골키퍼가 지쳐 있으면 밀린 채 시작한다. end = 두드리기가 끝나는 틱
    const C = match.clash; const worn = tugWorn(match, gk.team);
    R.data.tug = forces(match, R, S, C, tugLuck(match, R.rid) - tugTired(worn));
    C.start = tugStart(R.data.tug.S - R.data.tug.G - wayTug(wayLeft(R)), R.ult);
    C.bar = C.start; C.end = C.split + CL.struggleTicks; C.worn = worn;
    tugWear(match, gk.team);
  }
  const ai = modsOf(match).ai;
  R.data.aiMash = [
    struggle && aiTeam(match, R.team) ? clamp(ai.aiClashMash(match, R.team) | 0, 0, CL.mashMax) : -1,
    struggle && aiTeam(match, gk.team) ? clamp(ai.aiClashMash(match, gk.team) | 0, 0, CL.mashMax) : -1,
  ];
  emit(match, 'clash', {
    stage: 'start', shooter: R.by, gk: gk.id, shotId: R.id, saveId: S ? S.id : null, struggle, len: c.len, split: c.data.split | 0, x: b.x, y: b.y, z: b.z,
  });
  if (S) {
    // 세이브의 임팩트 박자 = 공이 판정면에 닿은 순간 (14.5절 (라): 준비 동작이 이 틱에 끝나도록 길이를 정했다)
    S.phase = 'active';
    if (gk.state === 'special' && gk.act) { gk.act.stage = 'active'; gk.act.inv = true; refreshInv(gk); }
    emitSpecial(match, S, 'release', { x: gk.x, y: 1, z: gk.z, dx: dirOf(gk.team), dz: 0, power: S.power, cls: 'special_release' });
    // 20.6절: 성벽(saveWall 의 소환물)과 피라미드의 summon{act} — 계약과 다름: 피라미드는 timestop 이 나는지 아직 모르므로 언제나 여기서
    if (S.summon && S.summonEnt >= 0) summonEvent(match, S, 'act', entById(match, S.summonEnt));
  }
}

export function onClashTick(match, c) {
  const C = match.clash;
  if (!C) return;
  C.t = c.t;
  if (C.stage !== 'struggle' || c.t <= C.split) return;      // 반반 그림 동안의 누름은 연타가 아니다
  if (c.t > C.end) {                                         // 막대가 멈췄다: 이긴 쪽이 벌어진 채 서 있다
    if (c.t === C.end + 1) settle(match, C);
    return;
  }
  const R = recById(match, c.data.rid);
  if (!R) return;
  const gk = match.players[C.gk];
  const teams = [R.team, gk.team];
  for (let side = 0; side < 2; side++) {
    const T = match.teams[teams[side]];
    const target = R.data.aiMash[side];
    if (target >= 0) {
      const want = Math.min(target, Math.floor((target * (c.t - C.split)) / Math.max(1, C.end - C.split)));
      while (C.mash[side] < want) bump(match, C, side);
    } else if (T.ctrl >= 0) {
      const p = match.players[T.ctrl];
      const pressed = p.hold.a === 1 || p.hold.s === 1;      // 안내는 쏜 쪽 A · 막는 쪽 S 지만, 급한 순간에 다른 것을 두드려도 센다
      if (pressed && C.mash[side] < CL.mashMax) bump(match, C, side);
    }
  }
}

function bump(match, C, side) {
  C.mash[side] = Math.min(CL.mashMax, C.mash[side] + CL.mashPerPress);
  C.bar = tugNow(C.start, C.mash[0], C.mash[1]);
  emit(match, 'clashMash', { side: side === 0 ? 'atk' : 'def', count: C.mash[side], bar: C.bar });
}

/** 막대가 멈춘다: 컴퓨터의 남은 두드림을 채우고, 이긴 쪽을 눈에 보이게 벌려 놓는다. 화면 없는 실행(길이 0)에서는 끝나는 틱에 한 번에 한다. */
function settle(match, C, aiMash = null) {
  if (aiMash) {
    for (let side = 0; side < 2; side++) if (aiMash[side] >= 0) C.mash[side] = aiMash[side];
    if (!(C.len > 0)) for (let side = 0; side < 2; side++) if (aiMash[side] < 0) C.mash[side] = C.mash[1 - side];      // 두드릴 틈이 없던 사람은 상대만큼 두드린 것으로
    C.bar = tugNow(C.start, C.mash[0], C.mash[1]);
  }
  C.bar = tugEnd(C.bar);
}

// ── 결과 (GDD 9.7 · 9.8) ─────────────────────────────────────────────────────

/** 골키퍼가 읽었는가 · 위치 판정에 쓸 골키퍼의 z. */
function gkRead(match, R, sp, gk) {
  if (sp.archetype === 'split') {
    const a = sp.aux;
    const pick = R.data.pick == null ? a.real : R.data.pick;
    return { read: pick === a.real, z: pick === a.real ? gk.z : a.zs[pick] };
  }
  const read = R.data.read !== false;
  return { read, z: read ? gk.z : decoyZ(sp) };
}

function positionBonus(dz) {
  const P = GKB.position;
  return dz <= P.near ? P.nearBonus : dz <= P.far ? 0 : -P.farPenalty;
}

function matchup(S, arch) {
  if (!S) return 0;
  const t = SV[S.arch] && SV[S.arch].matchup;
  return t && Number.isFinite(t[arch]) ? t[arch] : 0;
}

/** 두 쪽의 힘 (S = 쏜 쪽, G = 막는 쪽). noise = 막는 쪽에 더하는 운 (힘겨루기에서는 지친 만큼도 뺀 값). */
function forces(match, R, S, C, noise) {
  const b = match.ball;
  const sp = b.sp;
  const gk = match.players[C.gk];
  const rd = gkRead(match, R, sp, gk);
  const readFail = rd.read ? 0 : CL.readFailPenalty;
  const pos = positionBonus(Math.abs(rd.z - b.z));
  const def = gk.stats.defense;
  let G;
  const parts = { noise, readFail, pos, timing: 0, matchup: 0 };
  if (S) {
    const arch = S.arch;
    const T = R.data.pressed && !R.ult ? PRESS : PRB;        // 사람이 누른 세이브는 누른 때가 크게 듣는다 (prompt.js pressPrompt). 궁극기 앞에서는 덤이 없다
    const timing = T[S.grade] == null ? 0 : T[S.grade];
    const mu = matchup(S, sp.archetype);
    parts.timing = timing; parts.matchup = mu;
    G = S.power + GKB.saveSpecialPerDef * (def - 5) + timing + mu + noise;
    if (arch !== 'catch' && arch !== 'time') G += pos;
    if (arch !== 'time') G -= readFail;
    if (arch === 'punch') G += SV.punch.powerBonus;
  } else {
    G = GKB.normalSave.base + GKB.normalSave.perDef * def + pos - readFail + noise;
  }
  return { S: sp.power, G, parts };
}

/** 이 필살 슛에 남은 힘의 몫 (range.js powerLeft, 쏜 순간에 정해진다). 되받아친 공처럼 정해진 적이 없으면 그대로. */
const wayLeft = (R) => (R.data.wayLeft === undefined ? 1 : R.data.wayLeft);

/**
 * 결과를 정한다. 여기서만 rng.sim 을 쓴다.
 * 맨손의 고리(POLISH_SPEC 2.2): 필살 세이브 없이 사람이 제때 눌렀으면(R.data.bare = 등급) 골의 띠가 그만큼 좁아지고, 좁아진 만큼은 쳐내기가 된다.
 * 난수는 누르지 않았을 때와 같은 수만큼 뽑는다. bare = 그 좁아진 띠가 골을 막았다 (누르지 않았으면 골이었다).
 * 힘겨루기(두 필살기)는 멈춘 막대가 정한다: 쏜 쪽이 더 많으면 골, 아니면 막는다. 얼마나 밀어냈는지(Δ = 막대 × toDelta)로 잡았는가 쳐냈는가를 가른다.
 */
export function resolveClash(match, R, S, C) {
  const rng = match.rng.sim;
  const sp = match.ball.sp;
  const F = S ? R.data.tug : forces(match, R, S, C, (rand(rng) * 2 - 1) * SP.power.random);
  const delta = S ? C.bar * CL.tug.toDelta : F.S - F.G;
  let result; let bare = false;
  const r = rand(rng);
  if (S && C.bar > 0) result = 'goal';
  else if (S && S.arch === 'time') result = 'catch';
  else {
    const pGoal = S ? 0 : goalChance(delta, wayLeft(R));
    const pCatch = clamp((CL.catchFrom - delta) / CL.catchSpan, 0, 1);
    const B = !S && R.data.bare ? dramaOf(match, 'bare') : null;
    bare = !!B && r < pGoal && r >= pGoal - B[R.data.bare];
    result = bare ? 'parry' : r < pGoal ? 'goal' : r < pGoal + pCatch ? 'catch' : 'parry';
    if (result === 'parry' && S && S.arch === 'catch' && rand(rng) < SV.catch.parryToCatch) result = 'catch';
  }
  if (result === 'catch') {
    if (R.ult && !S) result = 'parry';
    else if (sp.archetype === 'giant' && !(S && S.arch === 'catch')) result = 'parry';
  }
  if (S && S.arch === 'wall' && result === 'catch') result = 'deadDrop';
  if (S && S.arch === 'punch' && result !== 'goal') result = delta <= SV.punch.perfectDelta ? 'perfectReflect' : 'reflect';
  return { result, delta, S: F.S, G: F.G, parts: F.parts, bare };
}

export function onClashEnd(match, c) {
  const R = recById(match, c.data.rid);
  const C = match.clash;
  if (!R || !C || R.phase !== 'clash') return;
  const S = c.data.saveRid >= 0 ? recById(match, c.data.saveRid) : null;
  const b = match.ball;
  const sp = b.sp;
  if (!sp || sp.aux.rid !== R.rid) return;
  const gk = match.players[C.gk];
  if (C.stage === 'struggle') settle(match, C, R.data.aiMash);
  const out = resolveClash(match, R, S, C);
  R.data.clash = { S: out.S, G: out.G, delta: out.delta, result: out.result, parts: { ...out.parts } };     // 힘겨루기에서는 data.tug 의 것과 같은 객체다: 베껴 둔다
  C.stage = 'result';
  C.result = out.result;
  C.delta = out.delta;
  C.t = c.len;
  emit(match, 'clash', {
    stage: 'result', shooter: R.by, gk: gk.id, shotId: R.id, saveId: S ? S.id : null, struggle: !!c.data.struggle && !!S,
    len: c.len, result: out.result, delta: out.delta, mash: [C.mash[0], C.mash[1]], x: b.x, y: b.y, z: b.z, cls: 'clash', ...(out.bare ? { bare: true } : null),
  });
  // 시간 정지로 이어지면 결과의 멈춤은 그 정지가 끝날 때 건다 — 이어 붙은 정지 사이의 12단계가 요청을 먼저 적용하면
  // 화면 있는 실행과 없는 실행의 세계 틱이 하나 어긋난다 (16장 equiv)
  const chained = !!S && S.arch === 'time' && out.result === 'catch';
  if (!chained) showResult(match, out.result === 'goal' ? 'goal' : 'save');
  match.spx.clashClear = match.simTick + RESULT_HOLD;
  applyOutcome(match, R, S, gk, out.result);
}

function clashWin(match, p) {
  match.teams[p.team].stats.clashWins += 1;
  p.rec.clashWins += 1;
}

function saveEvent(match, gk, R, S, kind) {
  const b = match.ball;
  emit(match, 'save', {
    gk: gk.id, kind: S ? 'special' : kind, by: R.by, special: R.id, x: b.x, y: b.y, z: b.z, speed: hyp3(b.vx, b.vy, b.vz), super: true,
    ...(savedAgain(match, gk) ? { twice: true } : null),
  });
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  if (S) match.core.spWins[gk.id] += 1;
  markSuperSave(match, gk);
}

/** 골키퍼를 결과의 상태로 바꿀 수 있게 (special → gkHold 는 5.3절이 허락한다; 그 밖의 상태는 먼저 idle). */
function readyGk(match, gk) {
  if (gk.state !== 'special' && gk.state !== 'idle' && gk.state !== 'move' && gk.state !== 'gkDive') setState(match, gk, 'idle');
  else if (gk.state === 'gkDive') setState(match, gk, 'idle');
}

function parryVel(match, gk, speed, up) {
  const rng = match.rng.sim;
  const b = match.ball;
  const d = dirOf(gk.team);
  const side = b.z >= gk.z ? 1 : -1;
  // GDD 10.3 · GAMEPLAY_SPEC §5.0: 위쪽(+x′)으로 30° 기운 옆 방향 (yaw = atan2(x, z)). 예전 식은 x · z 가 바뀌어 팀 1 의 쳐낸 공이 자기 골문 쪽으로 갔다
  const ang = Math.atan2(d * 0.5, side * 0.866) + (rand(rng) * 2 - 1) * PARRY.sideJitter;
  const v = speed == null ? randRange(rng, PARRY.speedMin, PARRY.speedMax) : speed;
  const vy = up == null ? randRange(rng, PARRY.upMin, PARRY.upMax) : up;
  return { x: Math.sin(ang) * v, y: vy, z: Math.cos(ang) * v };
}

function applyOutcome(match, R, S, gk, result) {
  const b = match.ball;
  const sp = b.sp;
  const shooter = match.players[R.by];
  const dGk = dirOf(gk.team);            // 골키퍼 팀의 공격 방향 = 필드 쪽
  b.scale = 1; b.hidden = false;
  const cv = sp.aux.cv || [b.vx, b.vy, b.vz];
  b.vx = cv[0]; b.vy = cv[1]; b.vz = cv[2];
  switch (result) {
    case 'goal': {
      clashWin(match, shooter);
      // 골키퍼째 골문으로: 6 m/s 로 그물 쪽에 처박히고 공은 속도의 60% 로 따라 들어간다
      if (gk.state !== 'out' && gk.state !== 'down' && gk.state !== 'getup') {
        if (gk.state === 'gkHold') setState(match, gk, 'idle');
        launch(match, gk, { vx: -dGk * CL.goalCarryGkSpeed, vy: 3, vz: 0, by: R.by, cause: 'special', sub: 'launch' });
      }
      if (S) finish(match, S, 'done', gk.x, 1, gk.z);
      startPost(match, R, CL.goalBallKeep);
      return;
    }
    case 'catch': {
      clashWin(match, gk);
      if (S && S.arch === 'time') { startTimestop(match, R, S, gk); return; }
      readyGk(match, gk);
      saveEvent(match, gk, R, S, 'catch');
      gkCatch(match, gk, 'special');
      addKiRaw(match, gk, KI.refund.gkClashWin, 'refund');
      addKiRaw(match, shooter, KI.refund.savedSpecialShot, 'refund');
      finish(match, R, 'catch', b.x, b.y, b.z);
      if (S) finish(match, S, 'done', gk.x, 1, gk.z);
      return;
    }
    case 'deadDrop': {
      // 성벽 세이브의 캐치: 공이 벽에 맞고 2 m 앞에 3 m/s 로 떨어져 골키퍼가 줍는다
      clashWin(match, gk);
      saveEvent(match, gk, R, S, 'catch');
      const x = b.x + dGk * 0.4;
      ballFree(match, { x, y: b.y, z: b.z, vx: dGk * SV.wall.deadDropSpeed, vy: DEAD_DROP_UP, vz: 0, wx: 0, wy: 0, wz: 0 }, gk.id);
      emit(match, 'loose', { by: gk.id, cause: 'special', x: b.x, y: b.y, z: b.z });
      if (gk.state === 'special') setState(match, gk, 'idle');
      addKiRaw(match, gk, KI.refund.gkClashWin, 'refund');
      addKiRaw(match, shooter, KI.refund.savedSpecialShot, 'refund');
      finish(match, R, 'catch', b.x, b.y, b.z);
      if (S) finish(match, S, 'done', gk.x, 1, gk.z);
      return;
    }
    case 'reflect':
    case 'perfectReflect': {
      clashWin(match, gk);
      saveEvent(match, gk, R, S, 'parry');
      if (result === 'reflect') reflectBall(match, R, S, gk);
      else perfectReflect(match, S, gk);
      if (gk.state === 'special') setState(match, gk, 'idle');
      addKiRaw(match, gk, KI.refund.gkClashWin, 'refund');
      finish(match, R, 'parry', b.x, b.y, b.z);
      if (S) finish(match, S, 'done', gk.x, 1, gk.z);
      return;
    }
    default: { // parry
      clashWin(match, gk);
      saveEvent(match, gk, R, S, 'parry');
      readyGk(match, gk);
      let vel;
      if (S && S.arch === 'wall') {
        // 벽에 맞은 공은 쏜 선수의 머리 위를 넘어 바깥쪽 멀리 튄다. 앞으로 낮게 굴리면 (전 12 m/s) 막고도 셋에 둘은 그 공이 다시 골이 됐다
        const [x, y, z] = SV.wall.rebound;
        vel = { x: dGk * x, y, z: (b.z >= 0 ? 1 : -1) * z };
      } else {
        vel = parryVel(match, gk, null, sp.archetype === 'ground' ? SP.shot.ground.parryPopUp : null);
      }
      gkParry(match, gk, vel, 'parry');
      if (!(S && S.arch === 'wall')) {
        knockdown(match, gk, { ticks: GK_PARRY_DOWN + BALANCE.combat.knockdown.getupTicks, by: R.by, cause: 'special' });
      } else if (gk.state === 'special') setState(match, gk, 'idle');
      if (S) addKiRaw(match, gk, KI.refund.gkClashWin, 'refund');
      finish(match, R, 'parry', b.x, b.y, b.z);
      if (S) finish(match, S, 'done', gk.x, 1, gk.z);
    }
  }
}

/** 펀칭 반사: 26 m/s · 25° 로 가장 앞선 동료 쪽. 처음 10 m 의 상대는 균형 50. */
function reflectBall(match, R, S, gk) {
  const b = match.ball;
  const P = SV.punch;
  const d = dirOf(gk.team);
  let best = null; let bx = -1e9;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== gk.team || q.isGK || q.state === 'out') continue;
    const xr = q.x * d;
    if (xr > bx) { bx = xr; best = q; }
  }
  let dx = best ? best.x - b.x : d; let dz = best ? best.z - b.z : 0;
  const n = hyp2(dx, dz) || 1;
  dx /= n; dz /= n;
  if (dx * d < 0.2) { dx = d * 0.6; dz = Math.sign(dz || 1) * 0.8; }
  const h = P.reflectSpeed * Math.cos(P.reflectAngle);
  const vel = { x: dx * h, y: P.reflectSpeed * Math.sin(P.reflectAngle), z: dz * h };
  const x0 = b.x; const z0 = b.z;
  gkParry(match, gk, vel, 'parry');
  const victims = [];
  if (S) {
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
      if (q.team === gk.team || q.isGK || q.state === 'out') continue;
      const rx = q.x - x0; const rz = q.z - z0;
      const along = rx * dx + rz * dz;
      if (along < 0 || along > P.reflectHitDist) continue;
      if (Math.abs(rx * -dz + rz * dx) > 1.2) continue;
      const res = specialHit(match, S, q.id, { poise: P.reflectPoise, hitstun: 18, knock: { x: dx * 4, z: dz * 4 }, point: { x: q.x, y: 1, z: q.z }, dir: { x: dx, z: dz } });
      if (res.hit) victims.push(q.id);
    }
    if (victims.length) impact(match, S, 'player', victims, x0, b.y, z0, S.power);
  }
}

/** 완벽 반사: 반대편 골문을 향한 위력 40 의 슛 (일반 슛으로 — 날아가는 동안 손으로 막을 수 있다). */
function perfectReflect(match, S, gk) {
  const b = match.ball;
  const d = dirOf(gk.team);
  const power = SV.punch.perfectShotPower;
  const v = SP.shot.blast.speedBase + SP.shot.blast.speedPerPower * power;
  const tx = L * d; const tz = 0;
  const dx = tx - b.x; const dz = tz - b.z;
  const dist = hyp2(dx, dz) || 1;
  const T = dist / v;
  const vy = Math.min(8, 0.5 * BALANCE.ball.gravityStd * T + 0.2);
  const vel = { x: (dx / dist) * v, y: vy, z: (dz / dist) * v };
  ballFree(match, { x: b.x, y: Math.max(b.y, 1), z: b.z, vx: vel.x, vy: vel.y, vz: vel.z, wx: 0, wy: 0, wz: 0 }, gk.id);
  b.shot = { by: gk.id, team: gk.team, kind: 'normal', charge: 0, perfect: false, over: false, speed: v, onTarget: true, tick: match.simTick, after: 0, curved: false, style: null, knuckle: false, wobble: 0 };
  match.teams[gk.team].stats.shots += 1;
  match.teams[gk.team].stats.onTarget += 1;
  gk.rec.shots += 1;
  gk.reacq = Math.max(gk.reacq, 12);
  emit(match, 'kick', {
    by: gk.id, team: gk.team, kind: 'shot', foot: 'hand', x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz,
    speed: hyp3(b.vx, b.vy, b.vz), cls: 'kick_shot', mag: 1, band: null,
  });
  if (S) impact(match, S, 'ball', [], b.x, b.y, b.z, power);
}

// ── 시간 정지 캐치 (세이브 time) ─────────────────────────────────────────────

/**
 * 정지가 끝나는 이 틱(onCineEnd 안)에 바로 이어 붙인다: startCine 은 지금 정지를 다음 것으로 덮어쓰므로(time.stepCine),
 * 줄의 맨 앞에 넣어 stepCine 이 곧바로 꺼내 onCineStart 를 부르게 한다. 길이 규칙은 startCine 과 같다.
 */
function startTimestop(match, R, S, gk) {
  const b = match.ball;
  const headless = match.cfg.headless || (match.core && match.core.skipCine);
  const c = {
    kind: 'timestop', t: 0, len: headless ? 0 : SV.time.stopTicks, by: gk.id, team: gk.team, specialId: S.id, order: 0, chainLen: 0,
    aimX: 0, aimZ: 0,
    data: { fromX: gk.x, fromZ: gk.z, toX: b.x - dirOf(R.team) * 0.5, toY: b.y, toZ: b.z, rid: R.rid, saveRid: S.rid },
  };
  match.cineQ.unshift(c);
  R.phase = 'clash';
  S.phase = 'hold';
  // 판정은 이 틱에 났다: 결과 글자와 소리가 시간 정지가 끝나기를 기다리지 않게 여기서 알린다
  saveEvent(match, gk, R, S, 'catch');
  decideAtEnd(match, R, 'catch', b.x, b.y, b.z);
  decideAtEnd(match, S, 'done', gk.x, 1, gk.z);
}

export function onTimestopStart(match, c) {
  void match; void c;
}

export function onTimestopEnd(match, c) {
  const R = recById(match, c.data.rid);
  const S = recById(match, c.data.saveRid);
  const gk = match.players[c.by];
  const b = match.ball;
  if (!R) { if (S) finish(match, S, 'done', gk.x, 1, gk.z); return; }
  const shooter = match.players[R.by];
  // 걸어간 자리로 (렌더는 정지 동안 그림에서만 걸었다 — 14.5절 (다))
  const XL = L - BALANCE.player.radius;
  gk.x = clamp(c.data.toX, -XL, XL); gk.z = clamp(c.data.toZ, -(BALANCE.field.halfWidth - 1), BALANCE.field.halfWidth - 1);
  gk.px = gk.x; gk.pz = gk.z; gk.tp = true;
  gk.vx = 0; gk.vz = 0;
  b.scale = 1; b.hidden = false;
  showResult(match, 'save');
  readyGk(match, gk);
  gkCatch(match, gk, 'special');
  addKiRaw(match, gk, KI.refund.gkClashWin, 'refund');
  addKiRaw(match, shooter, KI.refund.savedSpecialShot, 'refund');
  finish(match, R, 'catch', b.x, b.y, b.z);
  if (S) finish(match, S, 'done', gk.x, 1, gk.z);
}

setClashHook(startClash);

export { ballRadius };
