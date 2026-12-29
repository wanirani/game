// src/sim/players.js — 선수: 상태 기계 (5장), 8.4절의 선수 창구, 7장 7단계(선수 운동).
//# allFunctionsCalledOnLoad
//
// 8.4절: setState canAct isHittable teamX addKi spendKi stagger launch knockdown stun playersInRadius
// 안쪽: makePlayer, kickoffSpot, outSpot, stepMotion, refreshInv, MOVE (운동 방식), makePlayerCore
//
// 선수마다 sim-core 만 쓰는 값은 match.core.pl[i] 에 둔다 (모드 · 목표 속도 · 뗀 버튼 · 경합 시계 …).

import { BALANCE, statLerp } from '../data/index.js';
import { defOfSlot } from '../data/playerdef.js';
import { clamp, approachAngle, wrapAngle, hyp2 } from '../core/math.js';
import { STATE_SUBS } from '../data/enums.js';
import { emit } from './events.js';
import { applyFeel } from './time.js';
import { surfaceAt, pitchOf, pitchHazard } from './hazards.js';
import { dropBallFrom, massScale } from './physics.js';
import { AB_CORE } from './ability.js';

const P = BALANCE.player;
const F = BALANCE.field;
const K = BALANCE.combat.knockdown;
const KI = BALANCE.ki;
const PI = Math.PI;

/** core.pl[i].mode — 7단계가 수평 속도를 다루는 방식. */
export const MOVE = { LOCO: 0, DIRECT: 1, FRICTION: 2 };

const HIT_STATES = ['stagger', 'launched', 'down', 'stun'];
const ALWAYS = ['emote', 'idle'];
const FROM_FREE = ['idle', 'move', 'charge', 'kick', 'aerial', 'strike', 'barge', 'slide', 'dodge', 'spin', 'special', 'gkDive', 'gkHold'];
// 5.3절의 표. 열쇠 상태에서 갈 수 있는 상태. (무적이 아닌 상태 → 맞음 상태, 모든 상태 → emote · idle, 골키퍼 → out 은 아래에서 더한다)
const TRANSITIONS = {
  idle: FROM_FREE,
  move: FROM_FREE,
  charge: ['kick', 'special', 'spin', 'dodge', 'idle', 'move'],
  kick: ['idle', 'move'],
  aerial: ['idle', 'move'],
  strike: ['strike', 'special', 'idle', 'move'],
  barge: ['idle', 'move'],
  slide: ['idle', 'move'],
  dodge: ['strike', 'idle', 'move'],
  spin: ['idle', 'move'],
  stagger: ['idle', 'move', 'stagger', 'launched', 'down'],
  launched: ['down', 'launched'],
  down: ['getup'],
  getup: ['idle'],
  stun: ['idle', 'stagger'],
  special: ['idle', 'move', 'stagger', 'gkHold', 'launched', 'down'],
  gkDive: ['gkHold', 'down', 'idle'],
  gkHold: ['kick'],
  emote: [],
  out: [],
};

export function allowedTransition(from, to, isGK) {
  if (ALWAYS.includes(to)) return true;
  if (to === 'out') return isGK;
  if (HIT_STATES.includes(to) && !['down', 'getup', 'emote', 'out', 'gkHold'].includes(from)) return true;
  const list = TRANSITIONS[from];
  return !!list && list.includes(to);
}

const LOSE_BALL = ['stagger', 'launched', 'down', 'getup', 'emote', 'out', 'strike', 'barge', 'dodge'];

/** 5장: 상태를 바꾸는 유일한 길. 사건은 내지 않는다. cfg.debug 면 표에 없는 전이를 던진다. */
export function setState(match, p, state, opts = {}) {
  if (match.cfg.debug && !allowedTransition(p.state, state, p.isGK)) {
    throw new Error(`sim: illegal transition ${p.state} -> ${state} (player ${p.id})`);
  }
  const subs = STATE_SUBS[state];
  let sub = opts.sub === undefined ? subs[0] : opts.sub;
  if (!subs.includes(sub)) sub = subs[0];
  p.state = state;
  p.sub = sub;
  p.stateTick = 0;
  p.stateLen = Math.max(0, opts.len || 0);
  p.act = (state === 'idle' || state === 'move' || state === 'getup' || state === 'out') ? null : (opts.act || {});
  if (p.hasBall && LOSE_BALL.includes(state) && !(state === 'stun' && sub === 'freeze')) dropBallFrom(match, p, 'hit');
  if (p.hasBall && state === 'stun' && sub !== 'freeze') dropBallFrom(match, p, 'hit');
  const pl = match.core.pl[p.id];
  const wasFriction = pl.mode === MOVE.FRICTION;
  if (state === 'stagger' || state === 'down' || state === 'getup' || state === 'stun' || state === 'gkHold' || state === 'out') pl.mode = MOVE.FRICTION;
  else if (state === 'idle' || state === 'move' || state === 'charge' || state === 'emote') pl.mode = MOVE.LOCO;
  else pl.mode = MOVE.DIRECT;
  // 경직이 풀려도 넉백 미끄러짐은 끝까지 간다 (GDD 4.2 넉백 마찰 · 18.1 어깨치기 넉백 = v²/(2·마찰)).
  pl.slide = wasFriction && pl.mode === MOVE.LOCO && state !== 'emote';
  refreshInv(p);
}

/** 7장 6단계에서 새 행동을 시작할 수 있는가. */
export function canAct(match, p) {
  return (p.state === 'idle' || p.state === 'move') && !p.scripted && match.phase === 'play';
}

/** 타격 · 태클 · 필살기 · 해저드 판정을 받는가. */
export function isHittable(match, p) {
  if (p.inv) return false;
  const s = p.state;
  if (s === 'down' || s === 'getup' || s === 'emote' || s === 'out' || s === 'gkHold') return false;
  if (s === 'launched' && (p.sub === 'spiked' || p.juggle >= BALANCE.combat.juggle.maxAirHits)) return false;
  return true;
}

/** 팀 좌표 x′ = x · dir (z 도 같은 식). team 은 0|1 또는 Team. */
export function teamX(team, x) {
  const dir = typeof team === 'number' ? (team === 0 ? 1 : -1) : team.dir;
  return x * dir;
}

/** 필살기가 있는 선수인가 (도전 모드의 선수에게는 없다). */
function canSpecial(p) { const s = p.d.sp; return !!s && !!(s.shot || s.ultimate || s.save || s.dribble || s.defense); }

function kiScale(match, p) {
  const team = p.team;
  const cfg = match.cfg;
  const diffs = BALANCE.ai.difficulty;
  const human = match.teams[team].human >= 0;
  const d = human ? diffs[cfg.difficulty[1 - team]].humanKiGainScale : diffs[cfg.difficulty[team]].kiGainScale;
  const deficit = clamp(match.score[1 - team] - match.score[team], 0, 3);
  const G = BALANCE.special.kiGain;            // 사람 없는 경기(구경)에는 맞출 난이도가 없다: 두 팀이 같은 느긋한 몫
  let pace = !canSpecial(p) ? 1 : !human && match.teams[1 - team].human < 0 ? G.watch : G[human ? 'human' : 'ai'][cfg.difficulty[human ? 1 - team : team]];
  if (p.isGK && pace > 1) pace = 1;            // 늘려 주는 몫은 필드 영웅만. 골키퍼까지 늘리면 잘 찬 보통 슛을 필살 세이브로 더 자주 막는다
  return cfg.options.kiSpeed * d * pace * KI.comeback.scaleByDeficit[deficit] * (p.d.kiMul || 1);      // kiMul: 필살기 셋을 낀 내 선수
}

function setKi(match, p, value, delta, reason) {
  const before = p.ki;
  p.ki = clamp(value, 0, KI.max);
  const bar = Math.floor(p.ki + 1e-9);
  if (bar > Math.floor(before + 1e-9)) emit(match, 'gauge', { player: p.id, team: p.team, ki: p.ki, delta, reason, bar, spent: false });
}

/** 난이도 · 옵션 · 역전 배율과 상한을 적용한다. 정수 칸을 넘으면 gauge 사건. */
export function addKi(match, p, amount, reason) {
  if (match.cfg.practice && match.cfg.practice.infiniteKi) { p.ki = KI.max; return; }
  if (!(amount > 0)) return;
  const d = amount * kiScale(match, p);
  setKi(match, p, p.ki + d, d, reason);
}

/** 배율 없이 더한다 (하프타임 덤 · 돌려주기 등 정해진 양). */
export function addKiRaw(match, p, amount, reason) {
  if (match.cfg.practice && match.cfg.practice.infiniteKi) { p.ki = KI.max; return; }
  setKi(match, p, p.ki + amount, amount, reason);
}

export function spendKi(match, p, amount, reason) {
  if (p.ki + 1e-9 < amount) return false;
  if (!(match.cfg.practice && match.cfg.practice.infiniteKi)) p.ki = Math.max(0, p.ki - amount);
  emit(match, 'gauge', { player: p.id, team: p.team, ki: p.ki, delta: -amount, reason, bar: Math.floor(p.ki + 1e-9), spent: true });
  return true;
}

export function stagger(match, p, o) {
  setState(match, p, 'stagger', { sub: o.sub || 'light', len: o.ticks, act: { by: o.by == null ? -1 : o.by, from: o.from || 'front' } });
  p.vx = o.kx || 0; p.vz = o.kz || 0;
}

export function launch(match, p, o) {
  setState(match, p, 'launched', {
    sub: o.sub || 'launch',
    act: { by: o.by == null ? -1 : o.by, tech: false, cause: o.cause || 'launcher', ticks: o.ticks || K.launcherTicks },
  });
  p.vx = o.vx || 0; p.vy = Math.max(0.5, o.vy || 0); p.vz = o.vz || 0;
  p.grounded = false;
  p.y = Math.max(p.y, 0.01);
}

/** 땅 위에서 바로 쓰러뜨린다. knockdown 사건 · 기력 · 타격감까지. */
export function knockdown(match, p, o) {
  const ticks = clamp(Math.round(o.ticks || K.minTicks), K.getupTicks + 1, 600);
  const by = o.by == null ? -1 : o.by;
  setState(match, p, 'down', { sub: o.sub || 'normal', len: ticks - K.getupTicks, act: { by, cause: o.cause || 'poise', total: ticks, mash: 0 } });
  p.vy = 0; p.y = 0; p.grounded = true;
  p.juggle = 0;
  emit(match, 'knockdown', { victim: p.id, by, cause: o.cause || 'poise', ticks, x: p.x, z: p.z, cls: 'knockdown' });
  applyFeel(match, 'knockdown', { victim: p.id });
  addKi(match, p, KI.gain.knockedDown, 'knockedDown');
  if (by >= 0) {
    const a = match.players[by];
    if (a.team !== p.team) { match.teams[a.team].stats.knockdowns += 1; a.rec.knockdowns += 1; }
  }
}

export function stun(match, p, o) {
  const by = o.by == null ? -1 : o.by;
  const sub = o.sub || 'dizzy';
  setState(match, p, 'stun', { sub, len: o.ticks, act: { by, mash: 0 } });
  emit(match, 'stun', { victim: p.id, by, kind: sub, ticks: o.ticks });
}

export function playersInRadius(match, x, z, r, team, out) {
  out.length = 0;
  const r2 = r * r;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (team !== -1 && p.team !== team) continue;
    if (p.state === 'out') continue;
    const dx = p.x - x;
    const dz = p.z - z;
    if (dx * dx + dz * dz <= r2) out.push(p.id);
  }
  return out.length;
}

/** p.inv = 상태의 무적 구간 || invuln > 0 || (special && act.inv) (5.1절). */
export function refreshInv(p) {
  const s = p.state;
  const t = p.stateTick;
  let inv = p.invuln > 0;
  if (s === 'down' || s === 'getup' || s === 'emote' || s === 'out' || s === 'gkHold') inv = true;
  else if ((s === 'dodge' || s === 'spin') && p.act) inv = inv || (t >= p.act.iStart && t < p.act.iEnd);
  else if (s === 'special' && p.act) inv = inv || p.act.stage === 'windup' || !!p.act.inv;
  else if (s === 'launched' && p.sub === 'spiked') inv = true;
  p.inv = inv;
}

// ── 만들기 · 자리 ───────────────────────────────────────────────────────────────

/** [[id, 단계] …] → { id: 단계 }. 없으면 null */
const abRow = (list) => (list && list.length ? Object.fromEntries(list) : null);

/**
 * ms = 공 무게의 차는 힘 배율 √mass (physics.massScale — 기본 공 1): 땅볼 패스 · 슛 빠르기의 상한을 나눈다 (FOOTBALL2 6.2).
 * ab = 기술이 하나라도 있는 경기(match.core.ab): 열 명에게 ab · abHand · spPow · kiMul 을 모두 붙인다(없으면 null). 없는 경기에는 칸이 없다.
 * own = 능력치로 셈한 몸이 있는 경기(match.core.own, GROW_SPEC 10.1): 그 선수의 칸은 정의의 body.d 로 덮고 own 에 새 숫자를 담는다. 나머지 아홉은 null
 */
function derived(hero, ultimate, ms, ab, own) {
  const s = hero.stats;
  const d = {
    height: hero.height, build: hero.build, atkStyle: hero.atkStyle,
    runSpeed: statLerp(P.speed.run, s.speed), sprintSpeed: statLerp(P.speed.sprint, s.speed),
    sp: {
      shot: hero.specials.shot || null, dribble: hero.specials.dribble || null, defense: hero.specials.defense || null,
      save: hero.specials.save || null, ultimate: ultimate || null,
    },
    mass: P.massBase + P.massPerPower * s.power,
    poiseMax: statLerp(BALANCE.combat.poise.max, s.power),
    powerScale: 1 + BALANCE.combat.powerScalePerPoint * (s.power - 5),
    passMax: statLerp(BALANCE.pass.ground.speedMax, s.pass) / ms,
    shotMax: statLerp(BALANCE.shot.speedMax, s.shot) / ms,
    trapMax: statLerp(BALANCE.trap.speedMax, s.tech),
    turnBallRun: statLerp(P.turn.ballRun, s.tech),
    turnBallSprint: statLerp(P.turn.ballSprint, s.tech),
    sideSpinMax: statLerp(BALANCE.shot.aftertouch.sideMax, s.tech),
    throughLead: statLerp(BALANCE.pass.through.lead, s.pass),
    catchSpeed: statLerp(BALANCE.gk.catchSpeed, s.defense),
    diveSpeed: statLerp(BALANCE.gk.diveSpeed, s.defense),
    ...(ab ? { ab: abRow(hero.abil), abHand: abRow(hero.abilHand), spPow: hero.spPow || null, kiMul: hero.kiMul || 1 } : null),
    cleanSteal: statLerp(BALANCE.combat.slide.cleanSteal, s.defense),
    ...(hero.ext ? { foot: feet(hero.ext) } : null),
    ...(own ? { own: null } : null),
  };
  const B = own ? hero.body : null;
  if (B) {
    for (const k of Object.keys(B.d)) d[k] = k === 'foot' ? { ...B.d.foot } : k === 'passMax' || k === 'shotMax' ? B.d[k] / ms : B.d[k];
    d.own = { ...B.own };
  }
  return d;
}

/** 두 발의 세기 배수와 센 발 (도전 모드의 일반 선수. balance.player.foot) */
function feet(ext) {
  const F = P.foot;
  const mul = (a) => clamp(F.min + (F.gain * (a - F.from)) / F.span, F.min, F.max);
  return { R: mul(ext.footR), L: mul(ext.footL), main: ext.footL > ext.footR ? 'L' : 'R', both: ext.footL === ext.footR };
}

/**
 * match.core.pl[i] 의 빈 모양. otA · otB 원터치 창(누른 뒤 남은 틱, GDD 6.3), assist · assistOff · assistTick 받는 선수의 자동 접근
 * (움직인 m · 풀림 · 그 패스의 틱),
 * slowT 몸싸움에 진 드리블의 느려짐(남은 틱, GDD 6.2), outZ 탈진 골키퍼가 앉은 팀 좌표 z (0 이면 아직).
 */
export function makePlayerCore(ab) {
  const pl = {
    mode: MOVE.LOCO, tvx: 0, tvz: 0, tyaw: 0, turn: P.turn.idle, alongYaw: false, relA: 0, relB: 0, relS: 0, contest: 0, airborneSelf: false, slide: false,
    otA: 0, otB: 0, assist: 0, assistOff: false, assistTick: -1, slowT: 0, outZ: 0,
    // 크로스 받을 준비 (actions.js, GAMEPLAY_SPEC §3.6): '' | 'a' | 'b', 누른 틱, 준비한 자리, 스틱으로 풂
    aerArm: '', aerArmT: -1, aerX: 0, aerZ: 0, aerOff: false,
    aimT: -999, // 스틱을 마지막으로 민 simTick (input.latch) — 패스 · 크로스 · 태클 조준이 방향키를 단추와 같은 틱에 놓아도 그 방향을 쓴다
    paTo: -1, paKind: '', paT: -999, // 마지막 passAim 사건의 받는 사람 · 종류 · simTick (actions.passAimWatch, 사건 간격만 정함)
    aerSeen: -999, // 조종 선수에게 헤딩 · 발리 안내를 마지막으로 보여 준 simTick (rules.hintFor) — 늦은 헤딩 누름이 슬라이딩 · 잽이 되지 않게 (actions.dropLateAerial)
    // 싸움에서 진 쪽의 비용 (FOOTBALL2 2.9 — combat.js 가 걸고 actions.tickTimers 가 줄인다):
    //   beatenT 다툼 · 찌르기를 다시 못 하는 틱 · slideLock 슬라이딩을 다시 못 하는 틱 · slow2T/slow2 느려지는 틱과 그 배율 (drive 뒤에 곱함)
    //   beatSide 공 가진 상대의 앞에 있었는가(beat 사건) · beatCd 다음 beat 까지의 틱 · beatNear · beatIn 앞을 막는 동안 가장 가까웠던 거리와 가장 빨리 다가온 빠르기 · beatAt 이 선수의 제침을 마지막으로 말한 simTick (POLISH_SPEC 3.4)
    beatenT: 0, slideLock: 0, slow2T: 0, slow2: 1, beatSide: 0, beatCd: 0, beatNear: 99, beatIn: 0, beatAt: -99999, protF: 0,
    // 공을 딴 직후처럼 몸이 묶인 동안의 단추 (input.holdRequest, N1): fbN 새 요청이 들어온 틱 · rqA classic 의 맡아 둔 패스(누른 길이) · lkA · lkB 묶인 동안 누른 A · B 를 아직 누르고 있음
    fbN: 0, rqA: 0, lkA: false, lkB: false,
    // 아래는 처음 쓰일 때 붙던 칸들. 미리 두어야 열 명의 모양이 같다: 모양이 여럿이면(다섯부터) 엔진이 pl 을 읽고 쓸 때마다 길을 찾고 수를 상자에 담는다
    lkK: '', lkTo: -1, lkX: 0, lkZ: 0,                                              // 잠근 동료 (actions.lockReceiver)
    rvC: -1, rvX: 0, rvZ: 0, rvNew: 0, rvRel: 0, rvT: -999, rvTX: 0, rvTZ: 0,       // 받는 사람 도움 (actions.receiverAssist)
    ptAt: -999, ptId: -1,                                                           // 패스 안내 (rules.hintFor)
    fbP: '', fbK: '', fbH: 0, fbT: 0,                                               // 전용 패스 단추 (input.js 가 두고 shoot.buttonPass 가 찬다)
  };
  return ab ? Object.assign(pl, AB_CORE) : pl;                                     // 도전 모드의 기술 (ability.js): 기술이 있는 경기에만
}

/** 4.3절의 Player 하나. team 0 은 id 0…4, team 1 은 5…9. */
export function makePlayer(match, team, slotIndex, slot, heroId, isCaptain, ultimate) {
  const hero = defOfSlot(slot);
  const id = team * 5 + slotIndex;
  const st = match.core.own && hero.body ? { ...hero.stats, ...hero.body.stats } : hero.stats;
  return {
    id, team, slot: slot.slot, role: slot.role, heroId, isGK: slot.slot === 'GK', isCaptain,
    stats: { speed: st.speed, power: st.power, shot: st.shot, pass: st.pass, defense: st.defense, tech: st.tech },
    d: derived(hero, isCaptain ? ultimate : null, massScale(match), match.core.ab, match.core.own),
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, px: 0, py: 0, pz: 0, pyaw: 0, tp: false, grounded: true, speed: 0,
    moveX: 0, moveZ: 0, sprinting: false, stride: 0, cutback: 0, scripted: false,
    state: 'idle', sub: null, stateTick: 0, stateLen: 0, act: null,
    ts: 1, hitStop: 0, inv: false, invuln: 0,
    poise: statLerp(BALANCE.combat.poise.max, st.power), poiseDelay: 0,
    chain: 0, chainExpire: 0, combo: 0, comboTarget: -1, comboExpire: 0, juggle: 0, counter: 0, burst: 0,
    cdDodge: 0, cdSpin: 0, lastHitBy: -1, lastHitTick: -1,
    ki: 0, stamina: P.stamina.max, staminaDelay: 0, exhausted: false,
    hasBall: false, reacq: 0,
    ctrl: -1,
    cmd: { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false, shotMod: null, passTo: -1, gk: null },   // passTo · gk 는 AI 의 것 (ai/util.clearCmd): 처음부터 두어 열 명의 모양을 같게
    prev: 0, hold: { a: 0, b: 0, c: 0, s: 0 }, buf: { a: 0, b: 0, c: 0, s: 0, ult: 0 }, aimX: team === 0 ? 1 : -1, aimZ: 0,
    rec: { goals: 0, assists: 0, shots: 0, passes: 0, steals: 0, hits: 0, knockdowns: 0, saves: 0, perfectDodges: 0, clashWins: 0 },
    // football-2 0단계 C 상태 칸 (기본값은 동작을 바꾸지 않는다):
    //   protect 깨끗한 받기 뒤 남은 보호 틱(P2, 지금 늘 0) · pf/pt 이 선수의 퍼펙트 창 [pf, pt] 틱(S1, 지금 BALANCE.shot 의 40/46)
    //   shield 버티기 자세 0|1(P2, 지금 늘 0) · call 빈 동료 신호 0 없음 | 1 비었음 | 2 침투 (AI 계산의 부산물, 읽기 전용)
    protect: 0, pf: BALANCE.shot.perfectFrom, pt: BALANCE.shot.perfectTo, shield: 0, call: 0,
    ai: {},
  };
}

/** 20.2절의 킥오프 자리 (월드 좌표와 방향). */
export function kickoffSpot(match, p) {
  const spawn = F.spawn;
  const dir = p.team === 0 ? 1 : -1;
  let x = spawn[p.slot].x;
  let z = spawn[p.slot].z;
  if (p.team === match.kickoffTeam) {
    const k = kickoffTaker(match);
    if (p.id === k) { x = spawn.kickoffTaker.x; z = spawn.kickoffTaker.z; }
    else if (p.slot === 'MF') { const s = spawn[match.players[k].slot]; x = s.x; z = s.z; }      // 차는 선수가 미드필더가 아니면 자리를 맞바꾼다
  } else {
    const R = BALANCE.match.kickoff.protectRadius + P.radius;
    const d = hyp2(x, z);
    if (d < R) {
      if (d < 1e-6) { x = -R; z = 0; } else { x = (x / d) * R; z = (z / d) * R; }
    }
  }
  return { x: x * dir, z: z * dir, yaw: dir > 0 ? PI / 2 : -PI / 2 };
}

/** 골든골 3단계의 탈진한 골키퍼 자리 (20.1절). */
/**
 * 20.1절: 골든골 3단계의 탈진 골키퍼 자리 — 팀 좌표 (−21.6, ±4.3), 그 틱의 공과 반대쪽 z (공이 z = 0 이면 +4.3).
 * 앉은 뒤에는 match.core.pl[i].outZ 에 적어 둔 쪽에 머문다 (공이 z = 0 을 건널 때마다 자리를 바꾸지 않게).
 */
export function outSpot(match, p) {
  const dir = p.team === 0 ? 1 : -1;
  const pl = match.core && match.core.pl ? match.core.pl[p.id] : null;
  let zt = pl && pl.outZ ? pl.outZ : 0;
  if (!zt) zt = match.ball.z * dir > 0 ? -4.3 : 4.3;
  return { x: -(F.halfLength - P.radius) * dir, z: zt * dir };
}

/** 골키퍼를 탈진 자리에 앉힌다 (그 틱은 순간이동 — tp). */
export function seatOut(match, p) {
  const pl = match.core.pl[p.id];
  pl.outZ = 0;
  const o = outSpot(match, p);
  pl.outZ = o.z * (p.team === 0 ? 1 : -1);
  p.x = o.x; p.z = o.z; p.y = 0; p.vx = 0; p.vy = 0; p.vz = 0; p.grounded = true; p.speed = 0;
  p.tp = true;
}

/** 이 선수의 킥오프 선수 id (킥오프 팀의 MF. 도전 모드에서 내 선수가 공격수면 홈 팀은 내 선수 — options.mySlot). */
export function kickoffTaker(match) {
  const my = match.cfg.options.mySlot;
  return match.kickoffTeam * 5 + (match.kickoffTeam === 0 && my > 2 ? my : 2);
}

// ── 7장 7단계: 선수 운동 ────────────────────────────────────────────────────────

const STEP_STATES = ['idle', 'move'];

function landPlayer(match, p) {
  const pl = match.core.pl[p.id];
  const la = p.state === 'launched' ? p.act : null, B = K.bounce;
  if (la && !la.tech && !la.bounced && p.sub !== 'spiked' && -p.vy > B.from) {      // 세게 떨어진 몸은 한 번 튄다: 뚝 멎지 않고 무게가 보인다
    la.bounced = true;
    la.ticks = Math.max(K.getupTicks + 14, (la.ticks || K.launcherTicks) - B.cut);
    p.y = 0.01; p.vy = B.up; p.vx *= B.keep; p.vz *= B.keep;
    emit(match, 'land', { by: p.id, x: p.x, z: p.z, speed: hyp2(p.vx, p.vz), hard: true });
    return;
  }
  p.y = 0; p.vy = 0; p.grounded = true;
  if (p.state === 'launched') {
    const a = p.act || {};
    const ticks = a.tech ? K.minTicks : (a.ticks || K.launcherTicks);
    const cause = p.sub === 'spiked' ? 'spike' : (a.cause || 'launcher');
    knockdown(match, p, { ticks, by: a.by == null ? -1 : a.by, cause, sub: a.tech ? 'tech' : 'normal' });
    const slide = pitchHazard(match, 'slide');
    if (!(slide && slide.downSlide)) { p.vx *= K.landKeep; p.vz *= K.landKeep; }
  } else if (pl.airborneSelf) {
    emit(match, 'land', { by: p.id, x: p.x, z: p.z, speed: hyp2(p.vx, p.vz), hard: false });
  }
  pl.airborneSelf = false;
}

function locomote(match, p, pl, dt, surf) {
  if (pl.turn > 0) p.yaw = approachAngle(p.yaw, pl.tyaw, pl.turn * dt);
  let tvx = pl.tvx;
  let tvz = pl.tvz;
  if (pl.alongYaw) {
    const s = hyp2(tvx, tvz);
    tvx = Math.sin(p.yaw) * s; tvz = Math.cos(p.yaw) * s;
  }
  const tsp = hyp2(tvx, tvz);
  const sp = hyp2(p.vx, p.vz);
  if (pl.slide && (sp <= Math.max(tsp, 0.5) + 1e-6)) pl.slide = false;
  let maxDv;
  if (pl.slide) maxDv = knockbackDecel(surf) * dt; // 미끄러지는 동안 발은 넉백 마찰만큼만 잡힌다
  else {
    let a;
    if (tsp < 1e-3) a = P.accel.decel;
    else if (p.vx * tvx + p.vz * tvz < 0) a = P.accel.brake;
    else if (p.sprinting && sp > p.d.runSpeed) a = P.accel.sprint;
    else a = P.accel.ground;
    maxDv = a * surf.traction * dt;
  }
  const dvx = tvx - p.vx;
  const dvz = tvz - p.vz;
  const dv = hyp2(dvx, dvz);
  if (dv <= maxDv || dv < 1e-9) { p.vx = tvx; p.vz = tvz; } else { p.vx += (dvx / dv) * maxDv; p.vz += (dvz / dv) * maxDv; }
}

function knockbackDecel(surf) {
  return P.accel.knockbackFriction * Math.max(surf.traction, P.accel.knockbackTractionMin);
}

function friction(p, dt, surf) {
  const sp = hyp2(p.vx, p.vz);
  if (sp < 1e-6) { p.vx = 0; p.vz = 0; return; }
  const dec = knockbackDecel(surf) * dt;
  const ns = Math.max(0, sp - dec);
  p.vx *= ns / sp; p.vz *= ns / sp;
}

function stamina(match, p, dt) {
  const S = P.stamina, O = p.d.own;
  const moving = p.speed > 0.5;
  if (p.sprinting && moving && p.grounded) {
    p.stamina = Math.max(0, p.stamina - (p.hasBall ? S.ballSprintDrainPerSec : S.sprintDrainPerSec) * dt * (O ? O.drain : 1));
    p.staminaDelay = S.regenDelayTicks;
    if (p.stamina <= 0 && !p.exhausted) { p.exhausted = true; p.sprinting = false; emit(match, 'exhausted', { by: p.id }); }
    return;
  }
  if (p.staminaDelay > 0) { p.staminaDelay = Math.max(0, p.staminaDelay - p.ts); return; }
  if (p.stamina < S.max) {
    const rate = p.speed > P.speed.walk + 0.1 ? S.regenRunPerSec : S.regenIdlePerSec;
    p.stamina = Math.min(S.max, p.stamina + rate * dt * (O ? O.regen : 1));
  }
  if (p.exhausted && p.stamina >= S.exhaustedRecover) p.exhausted = false;
}

function strideStep(match, p, dt, surfaceSound) {
  if (!p.grounded || !STEP_STATES.includes(p.state) || p.speed < 0.8) return;
  const len = clamp(0.5 + 0.62 * p.speed, 1.2, 5.2);
  const before = p.stride;
  let after = before + (p.speed * dt) / len;
  let foot = null;
  if (before < 0.5 && after >= 0.5) foot = 'R';
  if (after >= 1) { after -= Math.floor(after); foot = 'L'; }
  p.stride = clamp(after, 0, 0.999999);
  if (foot) emit(match, 'step', { by: p.id, foot, x: p.x, z: p.z, speed: p.speed, sprint: p.sprinting, surface: surfaceSound });
}

function separate(match) {
  const ps = match.players;
  const R2 = P.radius * 2;
  const k = P.separationStiffness;
  for (let i = 0; i < 10; i++) {
    const a = ps[i];
    if (!bodySolid(a)) continue;
    for (let j = i + 1; j < 10; j++) {
      const b = ps[j];
      if (!bodySolid(b)) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= R2 * R2) continue;
      const d = Math.sqrt(d2);
      const nx = d > 1e-6 ? dx / d : (a.id < b.id ? 1 : -1);
      const nz = d > 1e-6 ? dz / d : 0;
      const push = (R2 - d) * k;
      const fixedA = anchored(a);
      const fixedB = anchored(b);
      if (fixedA && fixedB) continue;
      let wa = b.d.mass / (a.d.mass + b.d.mass);
      if (fixedA) wa = 0; else if (fixedB) wa = 1;
      const wb = 1 - wa;
      a.x -= nx * push * wa; a.z -= nz * push * wa;
      b.x += nx * push * wb; b.z += nz * push * wb;
    }
  }
}

function bodySolid(p) {
  return p.state !== 'out' && p.state !== 'down' && p.state !== 'getup' && p.state !== 'launched' && p.grounded;
}

/**
 * 밀리지 않는 몸: 필살 준비 동작의 시전자(20.5절), 공을 든 골키퍼(GDD 10.5 "들고 있는 동안 무적" — 공을 노리고 몰려든
 * 상대에게 떠밀려 구역 밖으로 나가지 않게).
 */
function anchored(p) {
  return (p.state === 'special' && p.act && p.act.stage === 'windup') || p.state === 'gkHold';
}

function clampToField(p) {
  const XL = F.halfLength - P.radius;
  const ZL = F.halfWidth - P.radius;
  if (p.x > XL) { p.x = XL; if (p.vx > 0) p.vx = 0; } else if (p.x < -XL) { p.x = -XL; if (p.vx < 0) p.vx = 0; }
  if (p.z > ZL) { p.z = ZL; if (p.vz > 0) p.vz = 0; } else if (p.z < -ZL) { p.z = -ZL; if (p.vz < 0) p.vz = 0; }
}

function protectPush(match, p) {
  const pr = match.protect;
  if (!pr || p.team !== pr.team) return;
  const R = BALANCE.match.kickoff.protectRadius + P.radius;
  const d = hyp2(p.x, p.z);
  if (d >= R) return;
  const nx = d > 1e-6 ? p.x / d : (p.team === 0 ? -1 : 1);
  const nz = d > 1e-6 ? p.z / d : 0;
  p.x = nx * R; p.z = nz * R;
  const vin = p.vx * nx + p.vz * nz;
  if (vin < 0) { p.vx -= vin * nx; p.vz -= vin * nz; }
}

function bumperPush(match, p) {
  const h = pitchHazard(match, 'bumper');
  if (!h || !h.blocksPlayers || !bumperOn(match)) return;
  const R = h.radius + P.radius;
  for (let i_ = 0, l_ = h.items; i_ < l_.length; i_++) { const it = l_[i_];
    const dx = p.x - it.x;
    const dz = p.z - it.z;
    const d = hyp2(dx, dz);
    if (d >= R) continue;
    const nx = d > 1e-6 ? dx / d : 1;
    const nz = d > 1e-6 ? dz / d : 0;
    p.x = it.x + nx * R; p.z = it.z + nz * R;
    const vin = p.vx * nx + p.vz * nz;
    if (vin < 0) { p.vx -= vin * nx; p.vz -= vin * nz; }
  }
}

function bumperOn(match) {
  const i = pitchOf(match).hazards.findIndex((h) => h.type === 'bumper');
  return i >= 0 && match.hazards[i] && match.hazards[i].stage === 'active';
}

/** 달(lowGravity): 스스로 뛰어오른 동안 스틱이 수평 속도를 airSteer m/s² 만큼 바꾼다 (GDD 15.2 '둥실 점프'). */
function airSteer(match, p, dt) {
  const h = pitchHazard(match, 'lowGravity');
  if (!h || !(h.airSteer > 0)) return;
  const mx = p.cmd.mx; const mz = p.cmd.mz;
  const m = hyp2(mx, mz);
  if (!(m >= BALANCE.input.stickDeadzone)) return;
  const k = (Math.min(1, m) / m) * h.airSteer * dt;
  p.vx += mx * k; p.vz += mz * k;
}

/** 7장 7단계. 모든 단계에서 돈다 (정렬의 scripted 이동 · emote 도 여기서 움직인다). */
export function stepMotion(match) {
  const pitch = pitchOf(match);
  const g = pitch.gravity;
  const sound = pitch.look.surfaceSound;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    const pl = match.core.pl[p.id];
    if (p.state === 'out') {
      const o = outSpot(match, p);
      p.x = o.x; p.z = o.z; p.y = 0; p.vx = 0; p.vy = 0; p.vz = 0; p.grounded = true; p.speed = 0;
      continue;
    }
    const dt = p.ts / 60;
    if (dt <= 0) { refreshInv(p); continue; }
    const surf = surfaceAt(match, p.x, p.z);
    if (!p.grounded) {
      if (pl.airborneSelf) airSteer(match, p, dt);
      p.vy -= g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y <= 0 && p.vy <= 0) landPlayer(match, p);
    } else {
      if (pl.mode === MOVE.LOCO) locomote(match, p, pl, dt, surf);
      else if (pl.mode === MOVE.FRICTION) friction(p, dt, surf);
      const gust = match.core.gust;
      if (gust && (gust.x !== 0 || gust.z !== 0)) { p.vx += gust.x * gust.player * dt; p.vz += gust.z * gust.player * dt; }
      p.x += p.vx * dt; p.z += p.vz * dt;
    }
    p.speed = hyp2(p.vx, p.vz);
    stamina(match, p, dt);
    strideStep(match, p, dt, sound);
  }
  separate(match);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'out') continue;
    protectPush(match, p);
    bumperPush(match, p);
    clampToField(p);
    p.speed = hyp2(p.vx, p.vz);
    p.yaw = wrapAngle(p.yaw);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - p.ts);
    refreshInv(p);
  }
}
