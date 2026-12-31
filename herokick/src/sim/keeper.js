// src/sim/keeper.js — 골키퍼의 실행 (GDD 10장, ARCHITECTURE 6.4 · 8.4 · 20.7절).
//# allFunctionsCalledOnLoad
//
// 판단(언제 다이빙하고 어디로 던지는가)은 sim-ai 의 몫이고, 여기는 받은 명령을 실행한다:
//   gkCatch(match, gk, from)          공을 손에. catch · save 사건, 타격감 gk_catch           (8.4절)
//   gkParry(match, gk, vel, kind)     공을 쳐낸다. parry · save 사건, 타격감 gk_parry          (8.4절)
//   keeperStep(match, p)              7장 6단계: cmd.gk(dive · smother · throw · punt), gkDive · gkHold 의 진행
//   keeperCapture(match)              7장 10단계: 날아오는 공에 손이 닿는가 (자기 구역 안에서만)
//   releaseKeeperKick(match, p)       kick:'gkThrow' | 'gkPunt' 의 접촉 틱
//   gkArcPoint(match, gk, out)        GDD 10.1 의 자리 (sim-ai 가 쓰는 도우미)
//   gkInOwnArea(p)
//   shotOnGoal(match, team, out)      그 팀 골문으로 날아오는 상대의 일반 슛 (도착 틱 · 자리 · 빠르기) — sim-ai 의 다이빙 ·
//                                     sim-specials 의 일반 슛 "!" 타이밍 버튼(GDD 9.9, 8.6절: match.prompt 의 주인은 sim-specials)이 쓴다
//
// football-2 S1 · S6 (FOOTBALL2_SPEC 4.3 · 5.6, FEEL F-04 · F-08):
//   강슛 쳐내기      퍼펙트 · 무회전 · 찬 빠르기 ≥ gk.hardShot.speed 인 슛은 잡기 가능 빠르기를 catchSpeed − catchCut 로 본다 (keeperCapture)
//   strongShot(s)    막으면 슈퍼세이브인 슛(A 티어). save.super · catch/parry.strong 칸, 등급의 strong 정지, 쳐낸 슈퍼세이브의 결과 슬로(태그 'save')
//   결정 순간 슬로   슈퍼세이브감인 유효 슛에 다이빙을 시작했고 접촉까지 gk.saveSlow.minLead 틱 이상 남았으면 (startDive, 태그 'save')
//   gkBlock(match, gk, fx)   골키퍼 몸에 맞은 슛 = save{kind:'block', cls:'gk_block'} — shoot.watchShot 이 부른다
//   gkReach(match, gk, z, y, ticks)   그 틱 안에 골키퍼 손이 닿는가 (테두리 예고 edge 의 조건)
//   shotFx(match)    슛 연출의 경기 상태 match.core.shotFx (예고 슬로의 쉬는 틱 · 지금 지켜보는 슛) — shoot.js 와 같이 쓴다
//
// POLISH_SPEC 2.4 · 2.7 (숫자는 BALANCE.drama, 켜짐은 drama.dramaOf):
//   흘린 공          강슛은 잡을 수 있는 빠르기를 spill.cut 만큼 더 낮게 보고, 쳐낼 때 spill.low 의 확률로 앞이나 옆에 떨어뜨린다 (spillVelocity, parry.spill)
// GROW_SPEC 5장 (human_gk.js, core.mineGK 인 경기만): 몸 던지기의 act.hand 는 사람이 누른 때의 등급이다 ('perfect' | 'good' | 'ok' | 'miss' | 'wait' 아직 차지 않음 | 'own' AI 가 던진 몸 그대로).
//   keeperCapture 가 손이 닿는 넓이 · 잡을지 쳐낼지에, tickHold 가 던질 동료에 쓴다. 등급이 없으면 (AI 가 던진 몸) 지금까지와 한 줄도 다르지 않다
//   1대1 · 연속 선방   save.lone · save.twice. hero 가 켜져 있으면 둘 다 슈퍼세이브로 친다 (새 느림은 없다)

import { BALANCE } from '../data/index.js';
import { clamp, clamp01, lerp, wrapAngle, hyp2, hyp3 } from '../core/math.js';
import { rand, randRange } from '../core/rng.js';
import { emit } from './events.js';
import { applyFeel, requestHitStop, requestSlow, SLOW_TAG } from './time.js';
import { setState, addKi } from './players.js';
import { ballGive, ballKick, ballFree, ballRadius, ballDrag, massScale } from './physics.js';
import { pitchOf } from './hazards.js';
import { dramaOf, loneOnGoal, savedAgain } from './drama.js';
import { HAND, handOf, handSaved, handThrown } from './human_gk.js';
import { drive } from './acthelp.js';

const GK = BALANCE.gk;
const F = BALANCE.field;
const PL = BALANCE.player;
const KI = BALANCE.ki.gain;
const L = F.halfLength;
const FEEL_CLS = BALANCE.feel.classes;
const BL = BALANCE.ball;
const SOFT_IDS = [0, -1];   // [골키퍼, 공]

const dirOf = (team) => (team === 0 ? 1 : -1);

/** 골라인에서 7 m, z ±6 m (GDD 7.8). */
export function gkInOwnArea(p) {
  const xr = p.x * dirOf(p.team);
  return xr < -L + F.goalArea.depth && Math.abs(p.z) <= F.goalArea.halfWidth;
}

/** GDD 10.1: 골문 중심에서 공 쪽으로 r = clamp(1 + 0.06·거리, 1, 3) 인 호 위의 점. */
export function gkArcPoint(match, gk, out) {
  const d = dirOf(gk.team);
  const gx = -L * d;
  const b = match.ball;
  const dx = b.x - gx; const dz = b.z;
  const dist = hyp2(dx, dz) || 1e-6;
  const r = clamp(GK.arc.rMin + GK.arc.rPerDist * dist, GK.arc.rMin, GK.arc.rMax);
  out.x = gx + (dx / dist) * r;
  out.z = clamp((dz / dist) * r, -GK.arc.zMax, GK.arc.zMax);
  if (out.x * d < -L + PL.radius) out.x = (-L + PL.radius) * d;
  return out;
}

function maxReach(gk) {
  return GK.armReach + gk.d.diveSpeed * GK.diveMaxTicks / 60;
}

function shotAgainst(match, gk) {
  const s = match.ball.shot;
  return s && s.team !== gk.team ? s : null;
}

/**
 * 슛 연출의 경기 상태 (match.core.shotFx — 처음 쓸 때 만든다. 숫자 · 불린뿐이라 직렬화 그대로).
 *   live · tick · by · team · on · sup · sp   shoot.watchShot 이 지켜보는 슛의 사본 (슛이 사라진 틱에 몸막기를 가리려고)
 *   saveTick   save 사건을 낸 마지막 simTick        edgeT · slowT · shotT   테두리 예고 · 결정 순간 · 퍼펙트 슬로를 건 마지막 simTick
 *   shotN      연습에서 퍼펙트 슬로를 걸 수 있었던 슛의 수
 *   cleanT      사람의 '완벽한 태클' 을 마지막으로 보여 준 경기 시계 (combat.finestTackle)
 *   on1 · pre1 · tm1 · lineT · aliveT · looseT · holdT · par · parT   골문 앞의 이야기를 세는 칸 (drama.watchDrama 가 적는다. par · parT 만 gkParry 가)
 */
export function shotFx(match) {
  const c = match.core;
  return c.shotFx || (c.shotFx = { live: false, tick: -1, by: -1, team: -1, on: false, sup: false, sp: 0, saveTick: -1, edgeT: -99999, slowT: -99999, shotT: -99999, shotN: 0,
    on1: false, pre1: '', tm1: -1, lineT: -99999, aliveT: -99999, cleanT: -99999, looseT: [-99999, -99999], holdT: [-99999, -99999], par: -1, parT: -1 });
}

/**
 * 느린 화면의 간격(edge · save · shot · defense)을 비운다 — 킥오프 정렬(rules.alignKickoff)에서. time.heavySlowCd 와 같다.
 * 간격은 simTick 으로 재는데 골 연출의 길이가 판마다 다르다(화면 없는 실행은 22틱, 보통은 375틱). 비우지 않으면 골을 사이에 둔 두 슬로가
 * 한쪽에서만 걸려, 같은 씨앗의 경기가 컷인 설정에 따라 갈라진다 (simtest equiv).
 */
export function resetSlowGaps(match) {
  const fx = match.core.shotFx;
  if (fx) { fx.edgeT = -99999; fx.slowT = -99999; fx.shotT = -99999; }
  if (match.spx) match.spx.defSlow = [-99999, -99999];
}

/**
 * 막으면 슈퍼세이브가 되는 슛인가 (FEEL F-08 의 A 티어). s = ball.shot.
 * 땅 슛: 퍼펙트, 또는 superSave.minDist m 밖에서 찬 빠르기 ≥ superSave.speed 의 풀차지. 헤딩: 정확 타이밍. 오버헤드 · 발리 · 가위차기: 언제나.
 */
export function strongShot(s) {
  if (!s || s.posted) return false;                               // 골대에 맞고 나온 공을 잡은 것은 강슛 선방이 아니다
  const SS = GK.superSave;
  if (s.kind === 'normal') return !!s.perfect || ((s.band === 'full' || s.band === 'over') && s.speed >= SS.speed && s.dist >= SS.minDist);
  if (s.kind === 'header' || s.kind === 'diving') return !!s.perfect;
  return true;
}

/** 등급의 strong 정지 (BALANCE.feel.classes[cls].strong.hitStop — A 슛을 막은 선방, FEEL 1.3). */
function strongStop(match, cls) {
  const st = FEEL_CLS[cls] && FEEL_CLS[cls].strong;
  if (st && st.hitStop > 0 && match.phase === 'play') requestHitStop(match, st.hitStop, 'global');
}

const LONE = Object.freeze({ lone: true });
const TWICE = Object.freeze({ twice: true });

/** 이 슛을 막으면 연속 선방인가 (POLISH_SPEC 2.7). 골대에 맞고 나온 바로 그 공을 잡은 것은 두 번째 선방이 아니다 */
function secondSave(match, gk, shot) {
  return !!shot && !shot.posted && savedAgain(match, gk);
}

/** shot = 막은 상대 슛(match.ball.shot 을 비우기 전에 잡아 둔 것) 또는 null. by = 슛이 없을 때의 상대(덮치기). sup = 슈퍼세이브(FEEL F-08). lone 1대1을 막음 · twice 연속 선방 (참일 때만 칸이 붙는다) */
function saveEvent(match, gk, kind, shot, speed, by = -1, sup = false, twice = false, lone = false) {
  const b = match.ball;
  emit(match, 'save', { gk: gk.id, kind, by: shot ? shot.by : by, special: null, x: b.x, y: b.y, z: b.z, speed, super: sup, ...(lone ? LONE : null), ...(twice ? TWICE : null) });
  if (sup) match.core.superSave = { gk: gk.id, tick: match.tick, simTick: match.simTick };   // 다시 보기 창 (specials/saveview.js)
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  shotFx(match).saveTick = match.simTick;
  // 슛을 찰 때의 예측(onTarget)이 빗나감이었어도 골키퍼가 막아야 했던 슛은 유효 슛으로 센다 — 결과 화면의 "선방 ≤ 상대 유효 슛 (+ 덮치기)"
  if (shot && shot.team !== gk.team && !shot.onTarget) { shot.onTarget = true; match.teams[shot.team].stats.onTarget += 1; }
}

/**
 * 골키퍼 몸에 맞은 슛 (FEEL F-08: 몸막기도 선방이다). fx = shotFx — 그 슛의 사본 { by, team, on, sup, sp }.
 * 손(keeperCapture)이 아니라 몸(actions.bodies)이 막은 틱에 shoot.watchShot 이 부른다: save{kind:'block', cls:'gk_block'} · 기록 · 타격감.
 */
export function gkBlock(match, gk, fx) {
  const b = match.ball;
  const twice = savedAgain(match, gk);
  const sup = fx.sup || (twice && !!dramaOf(match, 'hero'));
  emit(match, 'save', { gk: gk.id, kind: 'block', by: fx.by, special: null, x: b.x, y: b.y, z: b.z, speed: fx.sp, super: sup, cls: 'gk_block', ...(twice ? TWICE : null) });
  if (sup) match.core.superSave = { gk: gk.id, tick: match.tick, simTick: match.simTick };
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  fx.saveTick = match.simTick;
  if (!fx.on && fx.team >= 0 && fx.team !== gk.team) { fx.on = true; match.teams[fx.team].stats.onTarget += 1; }
  applyFeel(match, 'gk_block', { victim: gk.id, ball: true });
}

/** 8.4절. from: 'shot'|'pass'|'loose'|'special'. 공 주인 · 상태(gkHold)까지 바꾼다. */
export function gkCatch(match, gk, from) {
  const b = match.ball;
  const speed = hyp3(b.vx, b.vy, b.vz);
  const shot = shotAgainst(match, gk);
  const twice = secondSave(match, gk, shot);
  const sup = strongShot(shot) || (twice && !!dramaOf(match, 'hero'));
  const backPass = !!(b.pass && b.pass.from >= 0 && match.players[b.pass.from].team === gk.team && b.pass.from !== gk.id);
  ballGive(match, gk, 'gk');
  setState(match, gk, 'gkHold', { act: { max: backPass ? GK.hold.backPassMaxTicks : GK.hold.hardMaxTicks, backPass } });
  if (from === 'special' || (match.spx && match.spx.show)) gk.act.calm = GK.hold.calmTicks;       // 쳐낸 공을 결과 장면 안에서 다시 안은 때도
  gk.vx = 0; gk.vz = 0;
  emit(match, 'catch', { gk: gk.id, from, x: b.x, y: b.y, z: b.z, speed, cls: 'gk_catch', strong: sup, super: sup });
  // 느린 공을 잡은 정지 (fb2 요청 feel 10): BALANCE.feel.classes.gk_catch.soft 에 hitStop 이 있으면 soft.speed[0] 아래의 공에 그 값(기본 국소)을 건다
  const soft = FEEL_CLS.gk_catch ? FEEL_CLS.gk_catch.soft : null;
  if (!sup && soft && soft.hitStop > 0 && speed < soft.speed[0]) {
    if (match.phase === 'play') { SOFT_IDS[0] = gk.id; requestHitStop(match, soft.hitStop, soft.scope === 'global' ? 'global' : 'local', SOFT_IDS); }
  } else applyFeel(match, 'gk_catch', { victim: gk.id, ball: true });
  if (sup) strongStop(match, 'gk_catch');
  addKi(match, gk, KI.gkCatch, 'gkCatch');
  if (shot || from === 'shot') saveEvent(match, gk, 'catch', shot, speed, -1, sup, twice);
}

/** 8.4절. vel = {x,y,z}. kind: 'parry' | 'fingertip' (save 사건의 kind). spill = 앞이나 옆에 떨어뜨렸다 (POLISH_SPEC 2.4: parry 사건의 칸) */
export function gkParry(match, gk, vel, kind = 'parry', spill = false) {
  const b = match.ball;
  const speedIn = hyp3(b.vx, b.vy, b.vz);
  const shot = shotAgainst(match, gk);
  const twice = secondSave(match, gk, shot);
  const sup = !!shot && (kind === 'fingertip' || strongShot(shot) || (twice && !!dramaOf(match, 'hero')));   // 손끝 세이브 · A 슛을 쳐냄 · 연속 선방 = 슈퍼세이브 (FEEL F-08)
  ballFree(match, { x: b.x, y: b.y, z: b.z, vx: vel.x, vy: vel.y, vz: vel.z, wx: 0, wy: 0, wz: 0 }, gk.id);
  b.shot = null; b.pass = null;
  gk.reacq = Math.max(gk.reacq, 12);
  const speed = hyp3(b.vx, b.vy, b.vz);
  emit(match, 'parry', { gk: gk.id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, speed, cls: 'gk_parry', strong: sup, super: sup, ...(spill ? { spill: true } : null) });
  const fx = shotFx(match);
  fx.par = gk.id; fx.parT = match.simTick;
  applyFeel(match, 'gk_parry', { victim: gk.id, ball: true });
  if (sup) {
    strongStop(match, 'gk_parry');
    if (match.phase === 'play') requestSlow(match, GK.superSave.scale, GK.superSave.ticks, SLOW_TAG.save, -1);   // 결과 슬로 (FEEL 1.3 gk_parry A)
  }
  addKi(match, gk, KI.gkParry, 'gkParry');
  if (shot) saveEvent(match, gk, kind, shot, speedIn, -1, sup, twice);
}

function parryVelocity(match, gk) {
  const rng = match.rng.sim;
  const b = match.ball;
  const d = dirOf(gk.team);
  const side = b.z >= gk.z ? 1 : -1;
  // GDD 10.3 "골문에서 먼 쪽 옆으로": 골라인에서 위쪽(+x′)으로 30° 기운 옆 방향 ± sideJitter(30°) — 자기 골문 쪽으로는 가지 않는다
  // (yaw = atan2(x, z): x = d·0.5, z = side·0.866. GAMEPLAY_SPEC §5.0 — 예전 식은 x 와 z 가 바뀌어 46% 가 뒤로 갔다)
  const ang = Math.atan2(d * 0.5, side * 0.866) + (rand(rng) * 2 - 1) * GK.parry.sideJitter;
  const sp = randRange(rng, GK.parry.speedMin, GK.parry.speedMax);
  return { x: Math.sin(ang) * sp, y: randRange(rng, GK.parry.upMin, GK.parry.upMax), z: Math.cos(ang) * sp };
}

/** 흘린 공 (POLISH_SPEC 2.4): 멀리 쳐내지 못하고 앞이나 옆에 떨어뜨린다. 자기 골문 쪽으로는 가지 않는다 (ang < 90°) */
function spillVelocity(match, gk, S) {
  const rng = match.rng.sim;
  const side = match.ball.z >= gk.z ? 1 : -1;
  const a = randRange(rng, S.ang[0], S.ang[1]);
  const sp = randRange(rng, S.speed[0], S.speed[1]);
  return { x: dirOf(gk.team) * Math.cos(a) * sp, y: randRange(rng, S.up[0], S.up[1]), z: side * Math.sin(a) * sp };
}

function fingertipVelocity(gk, b) {
  const away = b.z >= 0 ? 1 : -1;
  const a = GK.fingertip.deflect * away * dirOf(gk.team);
  const c = Math.cos(a); const s = Math.sin(a);
  const k = GK.fingertip.speedKeep;
  return { x: (b.vx * c + b.vz * s) * k, y: b.vy * k, z: (-b.vx * s + b.vz * c) * k };
}

/** 7장 10단계의 훅: 자기 구역 안의 골키퍼 손. 잡았거나 쳐냈으면 true. */
export function keeperCapture(match) {
  const b = match.ball;
  if (b.mode !== 'free') return false;
  const r = ballRadius(b);
  if (b.y > GK.reachY + r) return false;
  const speed = hyp3(b.vx, b.vy, b.vz);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const gk = l_[i_];
    if (!gk.isGK || gk.reacq > 0 || gk.ts <= 0) continue;
    if (gk.state !== 'idle' && gk.state !== 'move' && gk.state !== 'gkDive') continue;
    if (!gkInOwnArea(gk)) continue;
    const dx = b.x - gk.x; const dz = b.z - gk.z;
    const dist = hyp2(dx, dz);
    const diving = gk.state === 'gkDive';
    const shot = shotAgainst(match, gk);
    let reach = GK.armReach + (diving ? PL.radius : 0) + r;
    const hand = diving && gk.act && gk.act.hand ? gk.act.hand : '';                 // 사람이 던진 몸 (GROW_SPEC 5.4)
    if (hand) reach = handReach(gk, hand, reach, dz, r);
    // 찬 뒤 standTicks 틱 안에 그냥 서 있는 골키퍼는 몸에 거의 닿는 공만 막는다 (PLAY3 2.4) — 코앞의 슛이 뻗지도 않은 팔에 걸리지 않게
    if (shot && !diving && match.simTick - shot.tick < GK.standTicks + (shot.perfect ? GK.standPerfect : 0)) reach = PL.radius + r + GK.standReach;
    // 칩슛 (FOOTBALL2 5.2.2): 머리 높이 위로 지나는 공은 머리 바로 위에서만 닿는다 — 앞으로 나온 골키퍼를 넘기는 슛이 살아야 한다
    if (shot && shot.style === 'chip' && b.y > GK.chip.highY) {
      reach = lerp(reach, GK.chip.topReach + r, clamp01((b.y - GK.chip.highY) / Math.max(0.1, GK.reachY + r - GK.chip.highY)));
    }
    if (dist > reach) continue;
    if (speed > 3 && dx * b.vx + dz * b.vz > 0 && dist > PL.radius) continue;    // 멀어지는 빠른 공
    const from = shot ? 'shot' : b.pass ? 'pass' : 'loose';
    let frac = 0;
    if (diving && gk.act) frac = hyp2(gk.x - gk.act.sx, gk.z - gk.act.sz) / maxReach(gk);
    // 강슛 쳐내기 (FEEL F-04, FOOTBALL2 4.3): 퍼펙트 · 무회전 · 세게 찬 슛은 잡을 수 있는 빠르기가 catchCut 만큼 낮다 → 쳐내기 · 리바운드
    const hard = !!shot && !shot.posted && (shot.perfect || shot.knuckle || shot.speed >= GK.hardShot.speed);
    // 흘린 공(spill)이 켜진 경기에서는 catchCut 대신 spill.cut 을 뺀다 (더하지 않는다)
    const SP = hard ? dramaOf(match, 'spill') : null;
    const catchSpeed = gk.d.catchSpeed - (SP ? (shot.perfect ? SP.cut.perfect : SP.cut.hard) : hard ? GK.hardShot.catchCut : 0);
    if (hand && shot) handSaved(match, hand);
    // 완벽: 두 손으로 잡는다. 강슛에 깎는 몫을 보지 않고 몸이 뻗은 만큼도 묻지 않는다 (강슛일수록 완벽이 값지다)
    if (hand === 'perfect' ? speed <= gk.d.catchSpeed * HAND.catchUp : speed <= (hand === 'ok' || hand === 'miss' ? catchSpeed * HAND.softBall : catchSpeed) && frac <= GK.catchStretch) {
      if (gk.act && diving) gk.act.result = 'catch';
      gkCatch(match, gk, from);
      return true;
    }
    if (diving && frac > GK.fingertip.stretch && speed >= gk.d.catchSpeed + GK.fingertip.extraSpeed) {
      gk.act.result = 'fingertip';
      gkParry(match, gk, fingertipVelocity(gk, b), 'fingertip');
      return true;
    }
    if (diving && gk.act) { gk.act.result = 'parry'; gk.act.punch = speed > gk.d.catchSpeed + GK.fingertip.extraSpeed; }
    if (SP && rand(match.rng.sim) < SP.low) gkParry(match, gk, spillVelocity(match, gk, SP), 'parry', true);
    else gkParry(match, gk, parryVelocity(match, gk), 'parry');
    return true;
  }
  return false;
}

/** 사람이 던진 몸의 손이 닿는 넓이 (GROW_SPEC 5.4). dz 공 − 골키퍼. 빗나감: 몸을 던진 쪽만, 그것도 몸이 날고 있는 동안만 닿는다 */
function handReach(gk, hand, reach, dz, r) {
  const k = HAND.reach[hand];
  if (hand !== 'miss') return k === undefined ? reach : reach * k;
  const side = gk.act.tz - gk.act.sz;
  return gk.stateTick > GK.diveMaxTicks || dz * side < 0 ? Math.min(reach, PL.radius + r) : reach * k;
}

// ── 6단계 ──────────────────────────────────────────────────────────────────────

function startDive(match, p, cmd) {
  const d = dirOf(p.team);
  const ty = clamp(Number.isFinite(cmd.y) ? cmd.y : 0.5, 0, GK.reachY);
  const tz = clamp(Number.isFinite(cmd.z) ? cmd.z : p.z, -F.goal.halfWidth - 0.5, F.goal.halfWidth + 0.5);
  // 골키퍼는 +x′ 를 본다. 왼쪽 = 팀 좌표 +z′ … 월드에서는 −z·d 쪽이 아니라 (z − p.z)·(−d) > 0 이 왼쪽
  const left = (tz - p.z) * -d;
  const side = left > 0.3 ? 'L' : left < -0.3 ? 'R' : 'C';
  const h = ty < 0.6 ? 'low' : ty < 1.5 ? 'mid' : 'high';
  setState(match, p, 'gkDive', {
    sub: side, len: GK.diveMaxTicks + GK.diveRecoverTicks,
    act: { h, ty, tz, result: 'pending', punch: false, sx: p.x, sz: p.z, ...(cmd.hand ? { hand: cmd.hand } : null) },
  });
  emit(match, 'gkDive', { gk: p.id, side, h, ty, tz });
  saveSlow(match, p);
}

/**
 * 결정 순간 슬로 (FEEL F-08): 슈퍼세이브감인 유효 슛에 몸을 던졌고 공이 골키퍼의 x 면까지 minLead 틱 이상 남았으면 scale × ticks.
 * 골이든 선방이든 같은 조건이라 결과를 미리 알려 주지 않는다. 한 슛의 예고 슬로는 하나(shot.pre: aerial > save > edge), cooldown 틱에 한 번.
 */
function saveSlow(match, gk) {
  const s = shotAgainst(match, gk);
  if (!s || s.pre || !s.onTarget || !strongShot(s)) return;
  const SL = GK.saveSlow;
  const fx = shotFx(match);
  if (match.simTick - fx.slowT < SL.cooldown) return;
  const b = match.ball;
  if (b.mode !== 'free' || Math.abs(b.vx) < 1e-6) return;
  const lead = ((gk.x - b.x) / b.vx) * 60;
  if (!(lead >= SL.minLead)) return;
  requestSlow(match, SL.scale, SL.ticks, SLOW_TAG.save, -1);
  s.pre = 'save';
  fx.slowT = match.simTick;
}

/**
 * ticks 틱 뒤 골문 면의 (z, y) 에 골키퍼 손이 닿는가 — 서 있으면 옆걸음, 다이빙 중이면 남은 다이빙 거리까지 (테두리 예고 edge 의 조건, 읽기 전용).
 * 쓰러졌거나 다른 동작 중이면 닿지 못한다.
 */
export function gkReach(match, gk, z, y, ticks) {
  const r = ballRadius(match.ball);
  if (y > GK.reachY + r) return false;
  let gz = gk.z;
  let reach = GK.armReach + r;
  if (gk.state === 'gkDive') {
    const left = Math.min(ticks, GK.diveMaxTicks - gk.stateTick);
    if (left > 0 && gk.act) {
      const dz = gk.act.tz - gk.z;
      gz += Math.sign(dz) * Math.min(Math.abs(dz), (gk.d.diveSpeed * left) / 60);
    }
    reach += PL.radius;
  } else if (gk.state === 'idle' || gk.state === 'move') reach += (GK.shuffleSpeed * ticks) / 60;
  else return false;
  return Math.abs(z - gz) <= reach;
}

function smother(match, p) {
  const b = match.ball;
  const reach = GK.rush.smotherRange + PL.radius;
  if (hyp2(b.x - p.x, b.z - p.z) > reach) return;
  if (b.mode === 'owned') {
    const c = match.players[b.owner];
    if (c.team === p.team || c.state === 'charge' || c.state === 'kick' || c.state === 'spin') return;
    c.reacq = Math.max(c.reacq, BALANCE.dribble.reacquire.victimTicks);
    const lone = loneOnGoal(match, p, c); const twice = savedAgain(match, p);       // 공을 넘기기 전에 본다: 넘긴 뒤에는 공을 가진 상대가 없다
    const sup = (lone || twice) && !!dramaOf(match, 'hero');
    ballGive(match, p, 'gk', 'gk');
    setState(match, p, 'gkHold', { act: { max: GK.hold.hardMaxTicks, backPass: false } });
    if (sup) strongStop(match, 'gk_catch');
    saveEvent(match, p, 'smother', null, 0, c.id, sup, twice, lone);
  } else if (b.mode === 'free' && b.y < 1.0) {
    gkCatch(match, p, 'loose');
  }
}

function tickDive(match, p) {
  const a = p.act;
  if (p.stateTick <= GK.diveMaxTicks) {
    const dx = 0; const dz = a.tz - p.z;
    const dist = hyp2(dx, dz);
    const sp = p.d.diveSpeed;
    if (dist > 0.05) { p.vx = 0; p.vz = (dz / dist) * Math.min(sp, dist * 60); } else { p.vx = 0; p.vz = 0; }
  } else { p.vx *= 0.7; p.vz *= 0.7; }
  if (p.stateTick >= p.stateLen) {
    if (a.result === 'pending') a.result = 'miss';
    setState(match, p, 'idle');
  }
}

function openMate(match, gk, maxDist) {
  let best = null; let bestD = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== gk.team || q.id === gk.id || q.state === 'out') continue;
    const d = hyp2(q.x - gk.x, q.z - gk.z);
    if (d > maxDist) continue;
    let open = true;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_]; if (o.team !== gk.team && hyp2(o.x - q.x, o.z - q.z) < GK.openRadius) { open = false; break; } }
    if (open && d < bestD) { best = q; bestD = d; }
  }
  return best;
}

function forwardMate(match, gk) {
  const d = dirOf(gk.team);
  let best = null; let bestX = -Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== gk.team || q.id === gk.id || q.state === 'out') continue;
    const x = q.x * d;
    if (x > bestX) { best = q; bestX = x; }
  }
  return best;
}

function startDistribution(match, p, kind, target, mine = false) {
  const act = { foot: kind === 'gkThrow' ? 'hand' : 'R', contact: 3, done: false, charge: 0, perfect: false, to: -1, tx: 0, ty: 0, tz: 0 };
  if (match.core.mineGK === true) { act.mine = mine; act.quick = mine && kind === 'gkThrow' && p.stateTick <= HAND.quick; }
  if (target && typeof target.id === 'number') { act.to = target.id; act.tx = target.x; act.tz = target.z; }
  else if (target) { act.tx = target.x; act.tz = target.z; }
  else { act.tx = p.x + 20 * dirOf(p.team); act.tz = p.z; }
  setState(match, p, 'kick', { sub: kind, len: 3 + 8, act });
}

function tickHold(match, p) {
  const core = match.core;
  const cmd = p.cmd.gk;
  const human = match.teams[p.team].human >= 0;
  const req = core.gkReq[p.team];
  core.gkReq[p.team] = null;
  if (match.core.mineGK === true && human && p.ctrl >= 0) {                          // 골키퍼를 쥐고 있다: 스틱이 가리키는 쪽으로 (GROW_SPEC 5.3)
    const h = handOf(match);
    if (req === 'throw') return startDistribution(match, p, 'gkThrow', aimMate(match, p, h.mx, h.mz), true);
    if (req === 'punt') return startDistribution(match, p, 'gkPunt', puntAt(match, p, h.mx, h.mz), true);
  } else if (human && req === 'throw') {
    const t = match.teams[p.team].ctrl >= 0 ? match.players[match.teams[p.team].ctrl] : openMate(match, p, GK.throwBall.maxDist);
    return startDistribution(match, p, 'gkThrow', t);
  }
  if (human && req === 'punt') return startDistribution(match, p, 'gkPunt', forwardMate(match, p));
  // GDD 10.5: AI 는 30–90틱 사이에 내준다. 사람 팀의 골키퍼는 사람이 A · B 로 고를 틈을 90틱까지 남긴다.
  const aiMayAct = p.stateTick >= (human ? GK.hold.maxTicks : GK.hold.minTicks);
  if (cmd && aiMayAct && cmd.act === 'throw' && match.players[cmd.to] && match.players[cmd.to].team === p.team) {
    return startDistribution(match, p, 'gkThrow', match.players[cmd.to]);
  }
  if (cmd && aiMayAct && cmd.act === 'punt') return startDistribution(match, p, 'gkPunt', { x: cmd.x, z: cmd.z });
  if (p.stateTick >= p.act.max) startDistribution(match, p, 'gkPunt', forwardMate(match, p));
}

/** 스틱이 가리키는 동료. 스틱을 놓았거나 그쪽에 아무도 없으면 가까운 빈 동료, 그다음은 가장 앞선 동료 */
function aimMate(match, gk, mx, mz) {
  const m = hyp2(mx, mz);
  let best = null; let bs = 0;
  if (m >= BALANCE.input.aimNeutral) for (let i = gk.team * 5 + 1; i < gk.team * 5 + 5; i++) { const q = match.players[i];
    if (q.state === 'out') continue;
    const dx = q.x - gk.x; const dz = q.z - gk.z; const d = hyp2(dx, dz) || 1e-6;
    const c = (dx * mx + dz * mz) / (d * m);
    if (c < HAND.aimCos) continue;
    const s = c - d * 0.01;                                                        // 같은 쪽이면 가까운 동료
    if (s > bs) { best = q; bs = s; }
  }
  return best || openMate(match, gk, GK.throwBall.maxDist) || forwardMate(match, gk);
}

/** 길게 차는 자리. 지고 있는 마지막 20초에는 가장 앞선 동료 (GROW_SPEC 5.7) */
function puntAt(match, gk, mx, mz) {
  const m = hyp2(mx, mz); const t = gk.team; const left = match.clock.limit - match.clock.ticks;
  if (m < BALANCE.input.aimNeutral || (match.clock.limit > 0 && left <= HAND.last && match.score[t] < match.score[1 - t])) return forwardMate(match, gk);
  return { x: clamp(gk.x + (mx / m) * GK.punt.maxDist, -L + 2, L - 2), z: clamp(gk.z + (mz / m) * GK.punt.maxDist, -F.halfWidth + 2, F.halfWidth - 2) };
}

/** 스틱으로 옮기는 골키퍼: 공을 보며 옆걸음 (gk.shuffleSpeed) */
function shuffle(match, p) {
  drive(match, p, Math.min(1, GK.shuffleSpeed / p.d.runSpeed), 1);
  const pl = match.core.pl[p.id];
  pl.tyaw = Math.atan2(match.ball.x - p.x, match.ball.z - p.z);
}

/** 7장 6단계의 골키퍼 몫. 상태를 처리했으면 true (actions 의 일반 처리를 건너뛴다). */
export function keeperStep(match, p) {
  if (p.state === 'gkDive') { tickDive(match, p); return true; }
  if (p.state === 'gkHold') { tickHold(match, p); return true; }
  const cmd = p.cmd.gk;
  if (!cmd || (p.state !== 'idle' && p.state !== 'move') || p.scripted) return false;
  if (cmd.act === 'dive') { startDive(match, p, cmd); return true; }
  if (cmd.act === 'smother') { smother(match, p); if (cmd.out && p.state === 'gkHold') handOf(match).n.out += 1; return p.state !== 'idle' && p.state !== 'move'; }
  if (cmd.act === 'shuffle') { shuffle(match, p); return true; }
  return false;
}

// ── 배급 (kick 의 접촉 틱) ──────────────────────────────────────────────────────

function lobSpeed(match, d, theta, vmax) {
  const v = (1 + BALANCE.pass.lob.dragCompPerDist * ballDrag(match) * d) * Math.sqrt((pitchOf(match).gravity * d) / Math.sin(2 * theta));
  return Math.min(v, vmax);
}

/** kick:'gkThrow' | 'gkPunt' 의 접촉 틱에 actions 가 부른다. */
export function releaseKeeperKick(match, p) {
  const a = p.act;
  const b = match.ball;
  let tx = a.tx; let tz = a.tz;
  if (a.to >= 0) { const q = match.players[a.to];
    let lead = 0.4;
    if (a.quick && (q.state === 'idle' || q.state === 'move')) {                    // 잡자마자 던졌다: 받는 동료는 벌써 앞으로 뛰고 있다 (GROW_SPEC 5.3)
      q.vx = dirOf(p.team) * q.d.runSpeed; q.vz *= 0.5; lead = clamp(hyp2(q.x - b.x, q.z - b.z) / GK.throwBall.speed, 0.4, 1);
    }
    tx = q.x + q.vx * lead; tz = q.z + q.vz * lead;
  }
  if (match.core.mineGK === true) handThrown(match, p, a, tx, tz);
  const dx = tx - b.x; const dz = tz - b.z;
  const dist = hyp2(dx, dz) || 1;
  const ux = dx / dist; const uz = dz / dist;
  if (p.sub === 'gkThrow') {
    const v = GK.throwBall.speed;
    b.y = ballRadius(b);
    ballKick(match, p, { x: ux * v, y: 0, z: uz * v }, null, { kind: 'gkThrow', foot: 'hand', cls: 'kick_pass', mag: null });
    b.pass = { from: p.id, to: a.to, kind: 'gkThrow', tick: match.simTick, kickX: b.x, kickZ: b.z, kickTick: match.simTick };
    emit(match, 'pass', { by: p.id, to: a.to, kind: 'gkThrow', x: b.x, y: b.y, z: b.z, tx, tz, speed: v, oneTouch: false });
    match.teams[p.team].stats.passes += 1;
    p.rec.passes += 1;
    return;
  }
  const d = clamp(dist, GK.punt.minDist, GK.punt.maxDist);
  const th = GK.punt.angle;
  const v = lobSpeed(match, d, th, GK.punt.speedMax / massScale(match));   // 무거운 공은 덜 나간다 (FOOTBALL2 6.2)
  const h = v * Math.cos(th);
  ballKick(match, p, { x: ux * h, y: v * Math.sin(th), z: uz * h }, { x: -uz * 6, y: 0, z: ux * 6 }, { kind: 'gkPunt', foot: 'R', cls: 'kick_clear', mag: 0.6 }); // 시간도 kick_clear 등급(FEEL 1.3: L2)
}

/** 골든골 3단계 · 단계 전환에서 들고 있던 공을 손 자리에 놓는다 (20.7절). 사건은 내지 않는다. */
export function dropHeldBall(match, p) {
  const b = match.ball;
  if (b.owner !== p.id) return;
  ballFree(match, { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0 }, -1);
}

/** 공이 골문 면(x = 골라인)을 지나는 자리 — sim-ai 의 다이빙 판단용 도우미 (지금 속도의 직선). */
export function goalLineCrossing(match, team, out) {
  const b = match.ball;
  const gx = -L * dirOf(team);
  if (Math.abs(b.vx) < 1e-6 || (gx - b.x) * b.vx <= 0) return false;
  const t = (gx - b.x) / b.vx;
  // 옆(z)은 지금 빠르기의 직선 그대로 — 휘는 공 · 흔들리는 공은 골키퍼도 모른다 (GDD 10.2).
  out.z = b.z + b.vz * t;
  // 높이 · 시간은 공기 저항과 앞구름(마그누스)의 떨어짐까지 본다: 회전을 준 슛(FOOTBALL2 4.3)을 "크로스바 위로 간다" 고 잘못 읽어
  // 반응이 늦지 않게. 저항만 받는 직선 길 d 를 가는 시간 T, 그 사이의 평균 마그누스 가속 aM.
  const pitch = pitchOf(match);
  const k = ballDrag(match);
  const vh = hyp2(b.vx, b.vz);
  const d = vh * t;
  const T = k * d < 1e-4 ? t : (Math.exp(k * d) - 1) / (k * vh);
  const top = (b.wx * b.vz - b.wz * b.vx) / vh;                 // 앞구름 (+ = 떨어진다)
  const aM = BL.magnus * (pitch.airDrag / BL.airDragStd) * top * (d / T) * Math.exp(-BL.spinDecayAir * T * 0.5);
  out.t = T * 60;
  out.y = Math.max(ballRadius(b), b.y + (b.vy / vh) * d - 0.5 * (pitch.gravity + aM) * T * T);
  return true;
}

const CROSS = { t: 0, z: 0, y: 0 };

/** 찬 자리–골라인 거리의 이 비율을 날아온 뒤에야 슛이 읽힌다. 땅 슛은 단계(두 팀 모두 컴퓨터면 gk.aiOnly 가 먼저), 공중 슛은 종류 · 타이밍 등급. */
function readFrac(match, s) {
  if (s.kx === undefined) return 0;
  if (s.style === 'chip') return GK.readChip;
  if (s.band) {
    const bots = match.teams[0].human < 0 && match.teams[1].human < 0;
    const only = bots ? GK.aiOnly[s.band] : undefined;
    if (only !== undefined) return only;
    const N = GK.readNear;                                   // 가까운 퍼펙트는 조금 일찍 읽힌다
    const W = GK.readLong;                                   // 먼 공은 오는 내내 보인다: 멀수록 일찍 읽힌다 (12.1)
    return GK.read[s.band] - (s.band === 'perfect' ? N.cut * clamp((N.to - s.dist) / (N.to - N.from), 0, 1) + W.cut * (s.read ? W.skill : 1) * clamp((s.dist - W.from) / (W.to - W.from), 0, 1) : 0);
  }
  const air = GK.readAir[s.kind];
  return air ? air[s.grade] || 0 : 0;
}

/**
 * 상대의 일반 슛(ball.shot)이 team 의 골문 입구로 오는가. 그렇다면 out = { by, t(틱), z, y, speed } 를 채우고 true.
 * 지금 속도의 직선(중력만)으로 본다 — 찬 순간의 궤적을 보는 골키퍼와 같은 정보 (GDD 10.2).
 */
export function shotOnGoal(match, team, out, seen = false) {
  const b = match.ball;
  const s = b.shot;
  if (b.mode !== 'free' || !s || s.team === team) return false;
  if (!goalLineCrossing(match, team, CROSS)) return false;
  if (Math.abs(CROSS.z) > F.goal.halfWidth || CROSS.y > F.goal.height) return false;
  // 세게 맞은 땅 슛은 늦게 읽힌다 (FOOTBALL2 4.3 "분명히 세지만 막을 수 있는 퍼펙트"): 찬 자리에서 골라인까지의 gk.read[단계] 를 날아온 뒤에야
  // 골키퍼의 반응 시계가 돈다. 가까울수록 막기 어렵고 멀수록 막을 시간이 남는다 (정해진 규칙, 확률 아님).
  // 공중 슛도 정확히 맞을수록 늦게 읽힌다: gk.readAir[종류][타이밍 등급] (PLAY3 2.4)
  // seen: 사람에게 띄우는 "!" 는 골키퍼가 읽기를 기다리지 않는다 — 찬 순간부터 보인다 (PLAY3 2.8 세이브 버튼)
  const rf = seen ? 0 : readFrac(match, s);
  if (rf > 0) {
    const gx = -L * dirOf(team);
    if (Math.abs(gx - b.x) > (1 - rf) * Math.abs(gx - s.kx)) return false;
  }
  out.by = s.by; out.t = CROSS.t; out.z = CROSS.z; out.y = CROSS.y; out.speed = hyp3(b.vx, b.vy, b.vz);
  return true;
}

export function keeperYawToBall(match, p) {
  return wrapAngle(Math.atan2(match.ball.x - p.x, match.ball.z - p.z));
}
