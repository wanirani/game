// src/sim/combat.js — 격투 (GDD 7장, ARCHITECTURE 8.4 applyHit, 7장 9단계).
//# allFunctionsCalledOnLoad
//
//   applyHit(match, hit) → HitResult   무적 · 절묘한 회피 · 균형 · 넉백 · 공 튐 · 기력 · 기록 · hit 사건 · 타격감
//   stepCombat(match)                  9단계: 이번 틱에 판정이 나와 있는 공격을 모두 모은 다음 한꺼번에 적용 (맞교환),
//                                      슬라이딩의 공, 발 뻗기 탈취(노출 · 경합), 어깨 부딪침과 몸싸움(GDD 6.2)
//   strikeDef(id)                      BALANCE.combat.strikes 의 한 줄

import { BALANCE } from '../data/index.js';
import { clamp, wrapAngle, hyp2, hyp3 } from '../core/math.js';
import { rand } from '../core/rng.js';
import { dramaOf } from './drama.js';
import { emit, modsOf, emitBeat } from './events.js';
import { applyFeel, requestSlow, requestHitStop } from './time.js';
import { addKi, isHittable, stagger, launch, knockdown } from './players.js';
import { ballGive, ballFree, ballRadius } from './physics.js';
import { shotFx } from './keeper.js';
import { abilityOf, atLevel } from '../data/abilities.js';
import { abLevel, abOnce, abGuard } from './ability.js';
import { pitchOf, pitchHazard } from './hazards.js';

const C = BALANCE.combat;
const KI = BALANCE.ki.gain;
const ST = C.steal;
const SHD = BALANCE.dribble.shield;
const PRT = BALANCE.dribble.protect;
const DL = C.deliberate;
const THIRD = BALANCE.feel.classes.heavy && BALANCE.feel.classes.heavy.third;   // 3타째의 히트스톱 (FEEL 1.3)
const STRIKES = {};
for (const s of C.strikes) STRIKES[s.id] = s;
const AIR_ALIAS = { airJab: 'jab', airHook: 'hook', spike: 'roundhouse' };

export function strikeDef(id) {
  return STRIKES[id] || STRIKES[AIR_ALIAS[id]] || STRIKES.jab;
}

/** 선수 v 의 몸 방향과 (x, z) 쪽 사이의 각 θ (0 = 정면, π = 등 뒤) — 태클 · 다툼이 들어온 쪽 (FOOTBALL2 2.5). */
function bodyAngle(v, x, z) {
  return Math.abs(wrapAngle(Math.atan2(x - v.x, z - v.z) - v.yaw));
}

/** 사람이 조종하는 선수가 땅 슛을 차기 직전(발이 공에 닿기 전)인가 — 정면의 확정 태클만 통한다 (PLAY3 2.3 의 슛 준비 보호). */
function shotPrep(v) {
  return v.ctrl >= 0 && v.hasBall && v.state === 'kick' && v.sub === 'shot' && !!v.act && !v.act.done;
}

/** 난이도 줄 (GDD 11.6): 상대 컴퓨터 팀은 고른 난이도, 사람 팀의 AI 동료는 언제나 '보통' (N8). ai/util.diffOf 와 같은 규칙. */
function diffOf(match, team) {
  const D = BALANCE.ai.difficulty, R = match.core.diffRow;
  return match.teams[team].human >= 0 ? match.core.mateRow || D.normal : R ? R[team] : D[match.cfg.difficulty[team]] || D.normal;
}

/**
 * 태클이 공 가진 상대 v 의 공을 어떻게 하는가 (PLAY3 2.3). θ = bodyAngle(v, a) — v 의 몸 방향에서 태클이 들어온 쪽까지의 각.
 *   'win' 공이 a 의 발에 붙는다 · 'loose' 살짝 흐른다(a 는 바로, v 는 victimReacq 틱 뒤에 다시 잡는다) · '' 지금까지의 규칙.
 * 사람이 단추를 누른 태클(a.ctrl ≥ 0): θ ≤ winArc 이면 언제나 win, 뒤에서는 backWin 확률로 win 아니면 loose.
 * AI 의 태클이 사람이 조종하는 선수에게: θ ≤ winArc 이면 난이도의 tackle.aiWin 확률로 win. AI 끼리는 언제나 ''.
 * 받기 보호(v.protect) 중인 상대에게는 θ ≤ frontArc 일 때만.
 */
function tackleOutcome(match, a, v, th) {
  if (!v.hasBall || (v.protect > 0 && th > PRT.frontArc)) return '';
  if (a.ctrl >= 0) return th <= DL.winArc || rand(match.rng.sim) < (a.d.own ? a.d.own.back : DL.backWin) ? 'win' : 'loose';
  if (v.ctrl < 0 || th > DL.winArc) return '';
  return rand(match.rng.sim) < diffOf(match, a.team).tackle.aiWin ? 'win' : '';
}

/** 슛 준비 보호를 뚫지 못하는 태클인가: 차기 직전의 사람에게는 정면(θ ≤ frontArc)에서 따낸(win) 태클만 닿는다. */
function shotSafe(v, th, outcome) {
  return shotPrep(v) && !(th <= PRT.frontArc && outcome === 'win');
}

/** 공을 따낸 태클의 사건 (PLAY3 4.2): how 'slide' | 'strike' | 'barge', deliberate = 사람이 단추를 눌렀는가, ang = 들어온 각 θ(라디안, 0 = 정면). */
function emitTackle(match, a, victim, result, how, ang, perfect) {
  const ev = { by: a.id, result, victim, x: a.x, z: a.z, how, deliberate: a.ctrl >= 0 };
  if (victim >= 0) ev.ang = ang;
  if (perfect !== undefined) ev.perfect = perfect;
  emit(match, 'tackle', ev);
}

/** [[θ 상한, 배율] …] 표에서 θ 의 배율. */
function angleScaleOf(table, th) {
  for (let i_ = 0, l_ = table; i_ < l_.length; i_++) { const row = l_[i_]; if (th <= row[0] + 1e-9) return row[1]; }
  return table[table.length - 1][1];
}

/** 싸움에서 진 수비 (2.9절): ticks 틱 동안 다투거나 찌르지 못하고, slowTicks 틱 동안 빠르기 × speedScale. 공 가진 선수는 버텨 낸 보호. */
function beaten(match, d, carrier) {
  const pl = match.core.pl[d.id];
  pl.beatenT = ST.beaten.ticks;
  pl.slow2T = Math.max(pl.slow2T, ST.beaten.slowTicks); pl.slow2 = ST.beaten.speedScale;
  pl.contest = 0;
  if (carrier && carrier.hasBall) carrier.protect = Math.max(carrier.protect, PRT.survivedTicks);
}

function inOwnArea(p) {
  const xr = p.x * (p.team === 0 ? 1 : -1);
  return xr < -BALANCE.field.halfLength + BALANCE.field.goalArea.depth && Math.abs(p.z) <= BALANCE.field.goalArea.halfWidth;
}

function knockScale(match) {
  const sand = pitchHazard(match, 'softSand');
  const ice = pitchHazard(match, 'slide');
  return (sand ? sand.knockbackScale : 1) * (ice ? ice.knockbackScale : 1);
}

function perfectDodge(match, v, a, source) {
  const PD = C.perfectDodge;
  emit(match, 'perfectDodge', { by: v.id, against: a ? a.id : -1, source, x: v.x, y: v.y + 1, z: v.z, ticks: PD.slowTicks, cls: 'perfect_dodge' });
  requestSlow(match, PD.slowScale, PD.slowTicks, 'dodge', v.id);
  applyFeel(match, 'perfect_dodge', { victim: v.id });
  addKi(match, v, BALANCE.ki.gain.perfectDodge, 'perfectDodge');
  v.counter = PD.counterTicks;
  if (v.state === 'spin') v.burst = PD.spinBurstTicks;
  match.teams[v.team].stats.perfectDodges += 1;
  v.rec.perfectDodges += 1;
}

function inDodgeWindow(v) {
  if (v.state !== 'dodge' && v.state !== 'spin') return false;
  const t = v.stateTick;
  return t >= C.perfectDodge.windowStart && t <= C.perfectDodge.windowEnd;
}

function popBall(match, v, a, hit) {
  const b = match.ball;
  const pop = hit.pop;
  const jitter = (rand(match.rng.sim) * 2 - 1) * C.popLoose.yawJitter;
  const ang = Math.atan2(hit.dir.x, hit.dir.z) + jitter;
  const inh = C.popLoose.inheritCarrier;
  ballFree(match, {
    x: b.x, y: Math.max(b.y, ballRadius(b)), z: b.z,
    vx: Math.sin(ang) * pop.speed + v.vx * inh, vy: pop.up, vz: Math.cos(ang) * pop.speed + v.vz * inh,
  }, -1);
  b.lastTouch = v.id; b.lastTouchTeam = v.team;
  if (hit.outcome === 'loose') { v.reacq = Math.max(v.reacq, DL.victimReacq); a.reacq = 0; }     // 사람이 떨어뜨린 공은 바로 주울 수 있다
  else {
    v.reacq = Math.max(v.reacq, BALANCE.dribble.reacquire.victimTicks);
    if (a) a.reacq = Math.max(a.reacq, BALANCE.dribble.reacquire.attackerTicks);
  }
  const cause = hit.source === 'hazard' ? 'hazard' : hit.source === 'special' ? 'special' : hit.source === 'slide' ? 'tackle' : 'hit';
  emit(match, 'loose', { by: v.id, cause, x: b.x, y: b.y, z: b.z });
}

function kiForHit(hit, counter, air) {
  if (counter) return KI.counterHit;
  if (hit.source === 'barge') return KI.bargeHit;
  if (hit.source === 'slide') return KI.slidePlayer;
  if (hit.source !== 'strike') return 0;
  if (air) return KI.airHit;
  if (hit.kind === 'hook' || hit.kind === 'airHook') return KI.hookHit;
  if (hit.kind === 'roundhouse' || hit.kind === 'spike') return KI.launcherHit;
  return KI.jabHit;
}

/** 8.4절 Hit → HitResult. */
export function applyHit(match, hit) {
  const res = { hit: false, dodged: false, perfect: false, down: false, launched: false, hadBall: false };
  const v = match.players[hit.victim];
  const a = hit.attacker >= 0 ? match.players[hit.attacker] : null;
  if (!v || v.state === 'out') return res;
  if (v.inv) {
    if (inDodgeWindow(v)) { perfectDodge(match, v, a, hit.source); res.perfect = true; }
    res.dodged = true;
    return res;
  }
  if (!isHittable(match, v)) return res;
  const hadBall = v.hasBall;
  res.hit = true; res.hadBall = hadBall;
  if (v.state === 'charge' && v.sub === 'special') modsOf(match).specials.interruptSpecial(match, v, 'hit');
  // GDD 6.5: 충전 중이나 발동 5틱 안에 맞으면 슛은 취소된다 (공은 아래의 pop 으로 튄다)
  if ((v.state === 'charge' && v.sub === 'shot') || (v.state === 'kick' && v.sub === 'shot' && v.act && !v.act.done)) {
    emit(match, 'shotCharged', { by: v.id, stage: 'cancel', pf: v.pf, pt: v.pt });
  }

  const dmg = hit.poise * (v.isGK && inOwnArea(v) ? C.poise.gkAreaScale : 1);
  const poiseLeft = v.poise - dmg;
  const air = !v.grounded;
  const fx = Math.sin(v.yaw); const fz = Math.cos(v.yaw);
  const back = fx * hit.dir.x + fz * hit.dir.z > 0.5;
  const counter = hit.cls === 'counter';
  const ks = knockScale(match);

  // 결과를 먼저 가린다 (사건 순서: hit → loose → knockdown)
  let outcome = 'stagger';
  if (air && v.state === 'launched') outcome = (v.juggle + 1 >= C.juggle.maxAirHits || hit.kind === 'roundhouse' || hit.kind === 'spike') ? 'spike' : (hit.launch ? 'launch' : 'juggle');
  else if (hit.launch) outcome = 'launch';
  else if ((poiseLeft <= 0 || hit.forceDown) && !hit.noDown) outcome = 'down';
  res.launched = outcome === 'launch' || outcome === 'juggle' || outcome === 'spike';
  res.down = outcome === 'down' || outcome === 'spike';

  // 연타
  let combo = 1;
  if (a) {
    combo = a.comboTarget === v.id && a.comboExpire > 0 ? a.combo + 1 : 1;
    a.combo = combo; a.comboTarget = v.id; a.comboExpire = C.chain.comboGapTicks;
  }

  const ev = {
    attacker: a ? a.id : -1, victim: v.id, source: hit.source, kind: hit.kind || null,
    x: hit.point.x, y: hit.point.y, z: hit.point.z, dx: hit.dir.x, dz: hit.dir.z,
    poise: dmg, poiseLeft: Math.max(0, poiseLeft), launched: res.launched, down: res.down, counter, air, back, combo, hadBall,
    specialId: hit.specialId || null, element: hit.element || null,
  };
  if (hit.source !== 'hazard') ev.cls = hit.cls;
  emit(match, 'hit', ev);
  if (a && combo >= 2) {
    emit(match, 'combo', { by: a.id, victim: v.id, count: combo });
    if (combo === 5) addKi(match, a, KI.combo5, 'combo5');
  }

  // 공
  if (hadBall) {
    // 받기 보호 (2.3절): 몸 정면 ±frontArc 밖에서 온 슬라이딩 · 어깨치기는 공을 차 내지 못한다 — 넘어지면 공은 발밑에서 흐른다(setState)
    const guarded = !!a && v.protect > 0 && (hit.source === 'barge' || hit.source === 'slide') && bodyAngle(v, a.x, a.z) > PRT.frontArc;
    const how = hit.source;
    if (hit.outcome) emitTackle(match, a, v.id, hit.outcome === 'win' ? 'clean' : 'ball', how, hit.ang);
    if (hit.outcome === 'win') { if (a.act) a.act.wonAt = a.stateTick; ballGive(match, a, 'steal', how, a.ctrl >= 0); if (how === 'slide' && abLevel(a, 'ab_clean') > 0) cleanDone(match, a, v.id); addKi(match, a, how === 'slide' ? KI.slideBall : KI.poke, how === 'slide' ? 'slideBall' : 'poke'); }
    else if (hit.steal === 'attach' && a) ballGive(match, a, 'steal', 'counter');
    else if (hit.pop && !guarded) popBall(match, v, a, hit);
  }
  if (v.state === 'stun') emit(match, 'stunEnd', { victim: v.id, broken: true });

  // 몸
  v.poise = Math.max(0, poiseLeft);
  v.poiseDelay = C.poise.regenDelayTicks;
  v.lastHitBy = a ? a.id : -1;
  v.lastHitTick = match.simTick;
  const by = a ? a.id : -1;
  const kx = hit.knock ? hit.knock.x * ks : 0;
  const kz = hit.knock ? hit.knock.z * ks : 0;
  const causeOf = hit.source === 'special' ? 'special' : hit.source === 'hazard' ? 'hazard' : hit.source === 'slide' ? 'slide' : null;
  if (outcome === 'spike') {
    launch(match, v, { vx: hit.dir.x * 1.5, vy: 0.5, vz: hit.dir.z * 1.5, by, sub: 'spiked', cause: 'spike', ticks: C.knockdown.launcherTicks });
    v.vy = C.juggle.spikeVy;
  } else if (outcome === 'launch') {
    const sub = hit.source === 'special' || hit.source === 'hazard' || hit.low ? 'blown' : 'launch';
    const ticks = hit.downTicks || (hit.source === 'special' ? C.knockdown.specialTicks : hit.source === 'hazard' ? C.knockdown.hazardTicks : C.knockdown.launcherTicks);
    launch(match, v, { vx: hit.launch.x * ks, vy: hit.launch.y, vz: hit.launch.z * ks, by, sub, cause: causeOf || 'launcher', ticks });
    v.juggle = air ? v.juggle + 1 : 0;
  } else if (outcome === 'juggle') {
    v.vy = C.juggle.airHitUp * pitchOf(match).jumpScale;
    v.vx = kx * 0.3; v.vz = kz * 0.3;
    v.juggle += 1;
    if (v.act) v.act.by = by;
  } else if (outcome === 'down') {
    const ticks = hit.downTicks || clamp(C.knockdown.minTicks + Math.round(-poiseLeft * C.knockdown.perOverkill), C.knockdown.minTicks, C.knockdown.maxTicks);
    knockdown(match, v, { ticks, by, cause: causeOf || 'poise' });
    v.vx = kx; v.vz = kz;
  } else {
    const running = v.speed > v.d.runSpeed * 0.8;
    // 세게 밀린 몸은 맞은 쪽으로 몸이 돌며 뒷걸음친다 (그림의 갈래 — 길이와 빠르기는 hit 이 정했다)
    const hard = hit.source !== 'hazard' && hyp2(kx, kz) >= C.hardKnock;
    const sub = back && running && !hard ? 'stumble' : hit.hitstun >= 20 || hard ? 'heavy' : 'light';
    const side = hit.dir.x * Math.cos(v.yaw) - hit.dir.z * Math.sin(v.yaw);      // + = 오른쪽에서 맞아 왼쪽으로 밀린다
    const from = hard && side > 0.4 ? 'right' : hard && side < -0.4 ? 'left' : back ? 'back' : 'front';
    stagger(match, v, { ticks: v.d.own ? Math.round(hit.hitstun * v.d.own.stag) : hit.hitstun, kx, kz, by, sub, from });
  }

  // 기력 · 기록 · 타격감
  if (a) {
    addKi(match, a, kiForHit(hit, counter, air), 'hit');
    match.teams[a.team].stats.hits += 1;
    a.rec.hits += 1;
  }
  addKi(match, v, KI.gotHit, 'gotHit');
  // localStop: 필살 슛이 날며 스친 상대는 그 선수만 멈춘다 — 공은 서지 않는다 (PLAY3 2.7)
  if (hit.localStop) requestHitStop(match, hit.localStop, 'local', [v.id]);
  else if (hit.outcome === 'win' && hit.source === 'strike' && a) {
    // 서서 뺏기: 전체는 physics.ballGive 가 strikeStop 만큼 세우고, 그 뒤로 맞은 쪽만 더 버틴다
    requestHitStop(match, DL.strikeLocal[0], 'local', [a.id]); requestHitStop(match, DL.strikeLocal[1], 'local', [v.id]);
  }
  else if (hit.source !== 'hazard') applyFeel(match, hit.cls, { attacker: by, victim: v.id, ball: false, hadBall });
  if (a && combo === 3 && hit.source === 'strike' && hit.cls === 'heavy' && THIRD) {
    requestHitStop(match, THIRD.hitStop, 'global');
    if (THIRD.slow && match.phase === 'play' && match.ball.mode !== 'special' && match.time.heavySlowCd <= 0) {
      match.time.heavySlowCd = BALANCE.feel.slowmoCooldownTicks;
      requestSlow(match, THIRD.slow.scale, THIRD.slow.ticks, 'heavy');
    }
  }
  return res;
}

// ── 9단계 ──────────────────────────────────────────────────────────────────────

function windowOpen(act, from, len, t) {
  const pt = act.pt == null ? t : act.pt;
  return t > from && pt < from + len;
}

function facingDot(a, v) {
  const dx = v.x - a.x; const dz = v.z - a.z;
  const d = hyp2(dx, dz) || 1e-6;
  return { d, nx: dx / d, nz: dz / d, ang: Math.abs(wrapAngle(Math.atan2(dx, dz) - a.yaw)) };
}

function strikeHit(match, a, v, geo) {
  const def = strikeDef(a.sub);
  const counter = !!a.act.counter;
  const scale = a.d.powerScale * (counter ? C.perfectDodge.counterPoiseScale : 1);
  const js = pitchOf(match).jumpScale;
  let launchV = null;
  if (counter) { const rh = C.perfectDodge.counterLaunch; launchV = { x: geo.nx * rh.speed, y: rh.up * js, z: geo.nz * rh.speed }; }
  else if (def.launch) launchV = { x: geo.nx * def.launch.speed, y: def.launch.up * js, z: geo.nz * def.launch.speed };
  const kb = v.hasBall && def.knockWin ? def.knockWin : def.knockback;
  return {
    attacker: a.id, victim: v.id, source: 'strike', kind: a.sub, cls: counter ? 'counter' : def.feel,
    poise: def.poise * scale, hitstun: def.hitstun || 0,
    knock: kb ? { x: geo.nx * kb, z: geo.nz * kb } : null,
    launch: launchV, downTicks: def.downTicks || 0,
    point: { x: (a.x + v.x) / 2, y: 1.2, z: (a.z + v.z) / 2 }, dir: { x: geo.nx, z: geo.nz },
    pop: def.pop, steal: counter ? 'attach' : 'pop', specialId: null, element: null,
  };
}

function bargeHit(a, v, geo) {
  const BG = C.barge;
  const dp = a.stats.power - 5;
  // 공 가진 선수를 칠 때 (2.5절): 정면(θ ≤ frontArc) × front, 옆(그 밖 · 막는 호 앞까지) × side. 버티기 자세면 균형 피해 × bargeScale (2.4절)
  let sc = 1; let ps = 1; let side = false;
  if (v.hasBall) {
    const th = bodyAngle(v, a.x, a.z);
    side = th > ST.frontArc && !(v.protect > 0);
    if (th <= ST.frontArc) sc = BG.angleScale.front; else if (th <= Math.PI - SHD.arc / 2) sc = BG.angleScale.side;
    if (v.shield === 1) ps = SHD.bargeScale;
  }
  const kb = (BG.knockback + BG.knockbackPerPower * dp) * sc * (a.d.own ? a.d.own.push : 1);
  return {
    attacker: a.id, victim: v.id, source: 'barge', kind: 'barge', cls: BG.feel,
    poise: (BG.poise + BG.poisePerPower * dp) * sc * ps, hitstun: BG.hitstun,
    knock: { x: geo.nx * kb, z: geo.nz * kb }, launch: side ? fallOf(BG.sideFall, geo.nx, geo.nz) : null, downTicks: side ? BG.sideFall.ticks : 0, low: side,
    point: { x: (a.x + v.x) / 2, y: 1.2, z: (a.z + v.z) / 2 }, dir: { x: geo.nx, z: geo.nz },
    pop: BG.pop, steal: 'pop', specialId: null, element: null,
  };
}

/** 걸려 넘어지는 몸: 맞은 쪽으로 낮게 뜬다 */
function fallOf(F, nx, nz) { return { x: nx * F.speed, y: F.up, z: nz * F.speed }; }

function slideHit(a, v, back) {
  const S = C.slide;
  const sp = hyp2(a.vx, a.vz);
  const dx = a.act.dx; const dz = a.act.dz;
  return {
    attacker: a.id, victim: v.id, source: 'slide', kind: 'slide', cls: S.feel,
    poise: S.poise * a.d.powerScale * (back ? S.backScale : 1), hitstun: S.hitstun,
    knock: { x: dx * S.knockback, z: dz * S.knockback }, launch: null, downTicks: 0,
    point: { x: v.x, y: 0.4, z: v.z }, dir: { x: dx, z: dz },
    pop: { speed: S.ballKick + S.ballKickInherit * sp, up: S.ballUp }, steal: 'pop', specialId: null, element: null,
  };
}

/**
 * 타격 · 어깨치기가 공 가진 상대에 닿았다: 공이 어떻게 되는지(PLAY3 2.3)를 Hit 에 적는다. 차기 직전의 사람에게 통하지 않으면 거짓.
 * 절묘한 회피 뒤의 반격은 언제나 공을 따내므로 그대로 둔다.
 */
function markOutcome(match, a, v, h) {
  if (!v.hasBall || v.inv || h.steal === 'attach') return true;
  const th = bodyAngle(v, a.x, a.z);
  const outcome = tackleOutcome(match, a, v, th);
  if (shotSafe(v, th, outcome)) return false;
  h.outcome = outcome; h.ang = th; if (outcome === 'loose') a.act.loose = true;
  if (outcome === 'loose') h.pop = DL.softPop;
  return true;
}

/** 이 공격이 이번 틱에 닿는 상대를 모은다. 회피 창의 상대도 넣는다 (applyHit 이 절묘한 회피로 가린다). */
function collectFrom(match, a, out) {
  const act = a.act;
  if (!act) return;
  const R = BALANCE.player.radius;
  if (a.state === 'strike') {
    const def = strikeDef(a.sub);
    if (!windowOpen(act, act.startup, act.active, a.stateTick)) return;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const v = l_[i_];
      if (v.team === a.team || v.state === 'out' || act.hits.includes(v.id)) continue;
      const g = facingDot(a, v);
      if (g.d > def.range + R + (a.ctrl >= 0 && v.hasBall ? DL.strikeExtra : 0) || g.ang > def.arc || v.y > 2.2) continue;
      if (!v.inv && !isHittable(match, v)) continue;
      act.hits.push(v.id);
      const h = strikeHit(match, a, v, g);
      if (!markOutcome(match, a, v, h)) continue;
      if (!v.inv) act.hit = true;
      out.push(h);
    }
  } else if (a.state === 'barge') {
    const BG = C.barge;
    if (!windowOpen(act, act.startup, act.active, a.stateTick)) return;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const v = l_[i_];
      if (v.team === a.team || v.state === 'out' || act.hits.includes(v.id)) continue;
      const g = facingDot(a, v);
      const near = act.near || (act.near = {});
      const was = near[v.id];
      const inside = g.d <= BG.radius + R && g.ang <= BG.arc + 0.35 && v.y <= 1.5;
      if (!inside && (was === undefined || g.d > BG.radius + R + BG.contactKeep || v.y > 1.5)) continue;
      if (!v.inv && !isHittable(match, v)) continue;
      // 몸이 정말 맞닿는 틱까지 기다린다: 아직 가까워지는 중이면 이번 틱은 넘긴다 (범위 안에 든 상대는 놓치지 않는다). 상대가 공을 차려는 틱에는
      // 기다리지 않는다 — 그림을 기다리는 사이에 패스로 빠져나가면 알맞게 누른 어깨치기가 손해를 본다
      if (inside && !v.inv && g.d > BG.contact && !(v.hasBall && v.state === 'kick') && (was === undefined || g.d < was - 0.01) && a.stateTick < act.startup + act.active - 1) { near[v.id] = g.d; continue; }
      act.hits.push(v.id);
      if (!(act.hitAt >= 0) && !v.inv) act.hitAt = a.stateTick;      // 그림이 이 틱에 어깨를 가장 깊이 넣는다 (animmap bargeRow)
      const h = bargeHit(a, v, g);
      if (act.hit) h.cls = 'medium';                 // 한 번의 돌진에 둘째로 받힌 상대: 전체 정지는 한 번뿐이다
      if (!markOutcome(match, a, v, h)) continue;
      if (!v.inv) act.hit = true;
      out.push(h);
    }
  } else if (a.state === 'slide') {
    const S = C.slide;
    if (!windowOpen(act, act.startup, act.active, a.stateTick)) return;
    slideBall(match, a);
    if (!act.hits) act.hits = [];
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const v = l_[i_];
      if (v.team === a.team || v.state === 'out' || act.hits.includes(v.id)) continue;
      const rx = v.x - a.x; const rz = v.z - a.z;
      const f = rx * act.dx + rz * act.dz;
      const lat = Math.abs(rx * act.dz - rz * act.dx);
      if (f < -0.2 || f > S.length + R || lat > S.halfWidth + R + (a.ctrl >= 0 ? DL.lateral : 0) || v.y > S.maxHitY) continue;
      if (!v.inv && !isHittable(match, v)) continue;
      act.hits.push(v.id);
      const back = Math.sin(v.yaw) * act.dx + Math.cos(v.yaw) * act.dz > Math.cos(S.backArc / 2);
      const won = act.got === 'clean' || act.got === 'ball';
      const h = slideHit(a, v, back);
      if (v.hasBall && !v.inv) {
        // 공보다 몸에 먼저 닿은 슬라이딩 (PLAY3 2.3): 공은 슬라이딩이 공에 닿은 것과 같은 규칙. 몸은 — AI 가 AI 를 걸면 각과 상관없이, 사람이 걸거나
        // 사람이 걸리면 θ ≤ winArc 에서 slideDown 틱 넘어진다. 사람이 뒤에서 건 슬라이딩은 넘어뜨리지 않는다(경직만). 받기 보호 중이면 지금까지의 규칙.
        const th = bodyAngle(v, a.x, a.z);
        const outcome = act.got === 'none' ? tackleOutcome(match, a, v, th) : '';
        if (shotSafe(v, th, outcome)) continue;
        h.ang = th;
        if (outcome) { h.outcome = outcome; act.got = outcome === 'win' ? 'clean' : 'ball'; if (outcome === 'loose') h.pop = { speed: DL.softKick, up: S.ballUp }; }
        const people = a.ctrl >= 0 || v.ctrl >= 0;
        if (!people || (th <= DL.winArc && !(v.protect > 0 && th > PRT.frontArc))) { h.forceDown = true; h.downTicks = DL.slideDown; }
        else if (a.ctrl >= 0 && th > DL.winArc) h.noDown = true;
      }
      if (!v.inv && act.got === 'none') { act.got = 'player'; emitTackle(match, a, v.id, 'player', 'slide', bodyAngle(v, a.x, a.z)); }
      if (!v.inv) act.body = true;     // 몸에 닿았다: 미끄럼이 죽는다 (tickSlide)
      if (won && act.from === v.id) { if (abLevel(a, 'ab_clean') > 0) h.noDown = true; else { h.launch = fallOf(S.trip, h.dir.x, h.dir.z); h.downTicks = S.trip.ticks; h.low = true; } }     // 공을 뺏긴 사람은 그 다리에 걸려 넘어진다. 깨끗한 태클(ab_clean)에는 비틀거리기만 한다 (SHOP_SPEC 4.7)
      if (act.got !== 'clean' && h.knock) { h.knock.x *= S.looseKnock; h.knock.z *= S.looseKnock; }     // 공이 흐르기만 했다: 상대를 공 쪽으로 멀리 밀지 않는다
      if (won) h.cls = 'medium';       // 공을 먼저 따낸 슬라이딩의 뒤따르는 몸 충돌: 그 순간의 주인은 '깨끗한 태클' (FEEL 요청 9)
      out.push(h);
    }
  }
}

const CLEAN = abilityOf('ab_clean');
/** 깨끗한 태클로 딴 공은 발 앞 hold m 에 멈춘다 */
function cleanDone(match, a, victim) {
  const b = match.ball;
  b.x = a.x + Math.sin(a.yaw) * CLEAN.hold; b.z = a.z + Math.cos(a.yaw) * CLEAN.hold;
  abOnce(match, a, 'ab_clean', victim, true);
}

/**
 * 공을 따낸 사람의 슬라이딩을 '완벽한 태클' 로 보여 줄까 (POLISH_SPEC 3.2 · 4.2). 따낼 확률은 이미 정해진 뒤라 경기의 결과는 그대로이고, 사건의 perfect 와 6틱의 멈춤만 달라진다.
 * 드러난 공에 닿았거나(exposed), 정면(θ ≤ front)에서 따냈거나, 차려고 힘을 모으던 상대에게서 앞이나 옆(θ ≤ side)으로 따냈을 때. gap 틱 안에는 두 번 보여 주지 않는다.
 */
function finestTackle(match, victim, th, exposed, R) {
  const v = match.players[victim];
  if (!exposed && !(th <= R.front) && !((v.state === 'charge' || v.state === 'kick') && th <= R.side)) return false;
  // 간격은 경기 시계로 잰다: 골 연출의 길이는 화면이 있는 경기와 없는 경기가 달라 simTick 으로 재면 같은 씨앗이 갈라진다 (keeper.resetSlowGaps 와 같은 까닭)
  const fx = shotFx(match), now = match.cfg.mode === 'practice' ? match.simTick : (match.period - 1) * match.cfg.halfTicks + match.clock.ticks;
  if (now - fx.cleanT < R.gap) return false;
  fx.cleanT = now;
  return true;
}

/** 슬라이딩이 공에 먼저 닿으면: 깔끔한 탈취(수비 [30%, 75%]) 또는 차 냄. */
function slideBall(match, a) {
  const act = a.act;
  if (act.got !== 'none') return;
  const b = match.ball;
  if (b.mode !== 'owned' && b.mode !== 'free') return;
  if (b.mode === 'owned' && match.players[b.owner].team === a.team) return;
  if (b.y > C.slide.maxHitY) return;
  const S = C.slide;
  const fx = a.x + act.dx * S.length * 0.6; const fz = a.z + act.dz * S.length * 0.6;
  const cl = abLevel(a, 'ab_clean');                            // 깨끗한 태클 (SHOP_SPEC 4.5): 발이 더 멀리 닿는다
  let reach = a.ctrl >= 0 ? (a.d.own ? a.d.own.reach : DL.ballReach) : S.ballReach;
  if (cl > 0) reach += atLevel(CLEAN.reach, cl);
  if (hyp2(b.x - fx, b.z - fz) > reach) return;
  const victim = b.mode === 'owned' ? b.owner : -1;
  // 각도 (2.5절): 공 가진 선수의 몸 방향 기준 태클이 들어온 쪽 θ — 깨끗한 탈취 확률 × angleScale(θ). 받기 보호 중에는 정면 ±frontArc 밖의
  // 슬라이딩이 공을 따내지 못한다(2.3절 — 몸에 맞으면 넘어지고 공은 흐른다). 노출된 공에 닿으면 바로 내 공(완벽 태클, 2.11절).
  // 사람이 누른 슬라이딩 · 사람을 상대로 한 AI 의 슬라이딩은 tackleOutcome 이 먼저 정한다 (PLAY3 2.3).
  let p = a.d.cleanSteal; let perfect = false; let outcome = ''; let th = 0;
  if (victim >= 0) {
    const vp = match.players[victim];
    th = bodyAngle(vp, a.x, a.z);
    if (vp.protect > 0 && th > PRT.frontArc) return;
    if (abGuard(vp)) return;                                    // 드리블 기술의 손댈 수 없는 틱
    if (act.noPrep === victim) return;
    outcome = tackleOutcome(match, a, vp, th);
    if (shotSafe(vp, th, outcome)) { act.noPrep = victim; return; }          // 이 슬라이딩은 차기 직전의 발밑에 통하지 않는다
    const sc = angleScaleOf(S.angleScale, th);
    perfect = b.exposed > 0 && sc > 0;
    p = perfect ? 1 : p * sc;
  }
  if (outcome === 'win' || (outcome === '' && rand(match.rng.sim) < p)) {
    act.got = 'clean'; act.from = victim;
    const TH = dramaOf(match, 'thud');
    if (TH && a.ctrl >= 0 && victim >= 0) perfect = finestTackle(match, victim, th, perfect, TH.finest);      // 컴퓨터의 태클은 드러난 공에 닿은 것만 그대로
    emitTackle(match, a, victim, 'clean', 'slide', th, perfect);
    const mine = a.ctrl >= 0 || (victim >= 0 && match.players[victim].ctrl >= 0);        // 공을 넘기면 조종도 바뀔 수 있다: 먼저 읽는다
    ballGive(match, a, 'steal', 'slide', a.ctrl >= 0);       // steal{how:'slide', cls:'tackle_clean'} + 그 등급의 시간 (physics.ballGive)
    if (perfect && mine && TH) requestHitStop(match, TH.perfectTackle, 'global');      // 완벽한 태클의 무게 (POLISH_SPEC 3.2): 사람이 하거나 당한 것만, 모두의 멈춤
    if (cl > 0) cleanDone(match, a, victim);
  } else {
    act.got = 'ball';
    emitTackle(match, a, victim, 'ball', 'slide', th, false);
    applyFeel(match, 'tackle_clean', { attacker: a.id, victim, ball: true });
    const sp = hyp2(a.vx, a.vz);
    const soft = outcome === 'loose';          // 사람이 뒤에서 건드린 공: 살짝 흐르고 바로 주울 수 있다
    const v = soft ? DL.softKick : S.ballKick + S.ballKickInherit * sp;
    if (victim >= 0) {
      const vp = match.players[victim];
      vp.reacq = Math.max(vp.reacq, soft ? DL.victimReacq : BALANCE.dribble.reacquire.victimTicks);
      emit(match, 'loose', { by: victim, cause: 'tackle', x: b.x, y: b.y, z: b.z });
    }
    ballFree(match, { x: b.x, y: ballRadius(b), z: b.z, vx: act.dx * v, vy: S.ballUp, vz: act.dz * v }, a.id);
    a.reacq = soft ? 0 : Math.max(a.reacq, BALANCE.dribble.reacquire.kickerTicks);
    emit(match, 'kick', { by: a.id, team: a.team, kind: 'slide', foot: 'R', x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, speed: hyp3(b.vx, b.vy, b.vz), cls: null, mag: null, band: null });
  }
  addKi(match, a, KI.slideBall, 'slideBall');
}

/** 버티기 자세 (2.4절): 공 가진 선수가 서 있거나 천천히(≤ stanceMaxSpeed) 움직이고 스프린트가 아니며 상대가 radius 안 → p.shield = 1. */
function shieldStance(match) {
  const b = match.ball;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; p.shield = 0; }
  if (b.mode !== 'owned') return;
  const c = match.players[b.owner];
  if ((c.state !== 'idle' && c.state !== 'move') || c.sprinting || c.speed > SHD.stanceMaxSpeed) return;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const d = l_[i_];
    if (d.team === c.team || d.state === 'out') continue;
    if (hyp2(d.x - c.x, d.z - c.z) <= SHD.radius) { c.shield = 1; return; }
  }
}

/** 노출된 공을 이 수비가 찌를 수 있는가 (2.5절): 사람이 조종하면 바로, 아니면 노출된 지 ceil(reactionTicks / 3) 틱 뒤. */
function pokeReady(match, d, exposedFor) {
  if (d.ctrl >= 0) return true;
  return exposedFor >= Math.ceil(diffOf(match, d.team).reactionTicks / 3);
}

function noContest(pls) { for (let i = 0; i < pls.length; i++) pls[i].contest = 0; }

/**
 * 발 뻗기 (GDD 7.9, FOOTBALL2 2.3–2.5 · 2.9): 노출이면 바로, 아니면 10틱마다 확률. 가까운 쪽이 이기고, 같으면 rng.sim.
 * θ = 공 가진 선수의 몸 방향과 수비 쪽 사이. 막는 호(뒤쪽 shield.arc, 버티기 자세면 stanceArc) 안의 수비는 찌르기 · 다툼 불가.
 * 다툼 확률: 정면(θ ≤ frontArc) 그대로, 옆 × sideScale, 등진 쪽(θ > 90°) × contestScale, 버티기 자세의 옆 × stanceContestScale.
 * 받기 보호(p.protect) 중에는 찌르기 · 다툼이 없다. 다툼에 진 수비 · 막는 호에서 덤빈 수비는 beaten (2.9절).
 */
function pokes(match) {
  const b = match.ball;
  const core = match.core;
  if (b.mode !== 'owned') { noContest(core.pl); core.expT = 0; return; }
  const carrier = match.players[b.owner];
  core.expT = b.exposed > 0 ? (core.expT || 0) + b.ts : 0;
  if (carrier.state === 'spin' || carrier.state === 'special') return;
  // 슛 준비 보호 (PLAY3 2.3): 사람이 게이지를 모으는 동안과 차기 직전에는 단추 없는 발 뻗기 · 다툼이 닿지 않는다
  if (carrier.ctrl >= 0 && carrier.sub === 'shot' && (carrier.state === 'charge' || carrier.state === 'kick')) { noContest(core.pl); return; }
  const stance = carrier.shield === 1;
  const blockFrom = Math.PI - (stance ? SHD.stanceArc : SHD.arc) / 2;   // θ 가 이보다 크면 막는 호 안
  const guarded = carrier.protect > 0;
  let best = null; let bestD = Infinity; let ties = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const d = l_[i_];
    const pl = core.pl[d.id];
    if (d.team === carrier.team || (d.state !== 'idle' && d.state !== 'move') || d.reacq > 0 || d.ts <= 0 || pl.beatenT > 0) { pl.contest = 0; continue; }
    const dist = hyp2(d.x - b.x, d.z - b.z);
    if (dist > ST.pokeRange + BALANCE.player.radius) { pl.contest = 0; continue; }
    if (guarded) { pl.contest = 0; continue; }
    const th = bodyAngle(carrier, d.x, d.z);
    const blocked = th > blockFrom + 1e-9;
    let wins = false;
    if (b.exposed > 0 && !blocked) wins = pokeReady(match, d, core.expT);
    else {
      pl.contest += d.ts;
      if (pl.contest >= ST.contestIntervalTicks) {
        pl.contest -= ST.contestIntervalTicks;
        if (!blocked) {
          let P = clamp(ST.contestBase + ST.contestPerStat * (d.stats.defense - (carrier.d.own ? carrier.d.own.guard : carrier.stats.tech)), ST.contestMin, ST.contestMax);
          if (th > ST.frontArc) P *= ST.sideScale * (stance ? SHD.stanceContestScale : 1);
          if (!stance && th > Math.PI / 2) P *= SHD.contestScale;
          wins = rand(match.rng.sim) < P;
        }
        if (!wins) beaten(match, d, carrier);      // 다툼에 졌거나 막는 호(확률 0)에서 덤볐다
      }
    }
    if (!wins) continue;
    if (dist < bestD - 1e-6) { best = d; bestD = dist; ties = 1; }
    else if (Math.abs(dist - bestD) <= 1e-6) { ties += 1; if (rand(match.rng.sim) * ties < 1) best = d; }
  }
  if (!best) return;
  const how = b.exposed > 0 ? 'poke' : 'contest';
  carrier.reacq = Math.max(carrier.reacq, BALANCE.dribble.reacquire.victimTicks);
  ballGive(match, best, 'steal', how);
  addKi(match, best, KI.poke, 'poke');
  core.pl[best.id].contest = 0;
}

const TRICK_BEAT = 60;       // 드리블 기술에 속은 수비를 이 틱 안에 지나치면 기술로 제친 것이다 (휘청이는 몸을 '넘어뜨리고 지남' 으로 읽지 않는다)

/**
 * 제침 (2.9절, FEEL F-21): 공 가진 선수가 beatRadius 안에서 앞을 막던 수비를 지나 beatBy m 넘게 앞서면 beat{by, victim, how}.
 * 수비마다 '앞에 있었다'(beatSide)와 그동안 가장 가까웠던 거리 · 가장 빨리 다가온 빠르기를 기억한다. 같은 수비에게는 beatGapTicks 에 한 번.
 * real = 화면과 소리가 '제쳤다' 고 말할 만한 것 (POLISH_SPEC 3.4): 바짝 붙은 수비를 빠르게 지났거나 스핀 · 회피 · 기술로 벗겼고, 같은 선수의 것을 gap 틱 안에 말하지 않았다. 스위치가 꺼져 있으면 늘 참. 기록과 미션은 real 을 보지 않는다.
 */
function beats(match) {
  const b = match.ball;
  const core = match.core;
  const BT = ST.beaten;
  const c = b.mode === 'owned' && b.owner >= 0 ? match.players[b.owner] : null;
  const sp = c ? hyp2(c.vx, c.vz) : 0;
  const DB = dramaOf(match, 'beat');
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const d = l_[i_];
    const pl = core.pl[d.id];
    if (pl.beatCd > 0) pl.beatCd = Math.max(0, pl.beatCd - d.ts);
    if (!c || d.team === c.team || d.isGK || d.state === 'out' || sp < 1) { pl.beatSide = 0; continue; }
    const rx = d.x - c.x; const rz = d.z - c.z;
    const dist = hyp2(rx, rz);
    if (dist > BT.beatRadius) { pl.beatSide = 0; continue; }
    const along = (rx * c.vx + rz * c.vz) / sp;
    if (along > 0) {
      if (pl.beatSide !== 1) { pl.beatSide = 1; pl.beatNear = 99; pl.beatIn = 0; }
      if (dist < pl.beatNear) pl.beatNear = dist;
      const inn = -(rx * (d.vx - c.vx) + rz * (d.vz - c.vz)) / Math.max(dist, 1e-3);
      if (inn > pl.beatIn) pl.beatIn = inn;
    } else if (along < -BT.beatBy && pl.beatSide === 1) {
      pl.beatSide = 0;
      if (pl.beatCd <= 0) {
        pl.beatCd = BT.beatGapTicks;
        const trick = !!core.ab && match.simTick - pl.abSeenT < TRICK_BEAT;
        const how = c.state === 'spin' || trick ? 'spin' : c.state === 'dodge' ? 'dodge' : d.state === 'slide' || d.state === 'down' || d.state === 'stagger' ? 'knock' : 'dribble';
        const me = core.pl[c.id];
        const real = !DB || (!(match.simTick - me.beatAt < DB.gap) && (trick || how === 'spin' || how === 'dodge' || (how === 'dribble' && pl.beatNear <= DB.near && pl.beatIn >= DB.closing && sp >= DB.minSpeed)));
        if (real) me.beatAt = match.simTick;
        emitBeat(match, c.id, d.id, how, real);
      }
    }
  }
}

const JOSTLE_GAP_TICKS = 30;          // 9.5절: jostle 은 30틱에 한 번까지
const STANDING_SPEED = BALANCE.player.speed.walk;   // "서 있는 수비" — 걷는 빠르기 이하

/**
 * 몸싸움 (GDD 6.2): 드리블 스프린트로 서 있는 수비와 부딪히면 힘을 견준다. 공은 그대로다.
 * 드리블이 2 이상 세면 수비가 10틱 휘청(균형 −12), 수비가 2 이상 세면 드리블이 12틱 동안 0.6배, 그 사이면 밀리기만.
 */
export function bodyContest(match, c, d) {
  const BC = C.bodyContest;
  if (!c.hasBall || !c.sprinting || c.speed < c.d.runSpeed * 0.9) return 'none';
  if ((d.state !== 'idle' && d.state !== 'move') || d.speed > STANDING_SPEED || !isHittable(match, d)) return 'none';
  const diff = c.stats.power - d.stats.power;
  if (diff >= BC.powerDiff) {
    const s = c.speed || 1;
    d.poise = Math.max(0, d.poise - BC.loserPoise);
    d.poiseDelay = C.poise.regenDelayTicks;
    const back = Math.sin(d.yaw) * c.vx + Math.cos(d.yaw) * c.vz > 0;
    stagger(match, d, { ticks: BC.loserStaggerTicks, kx: (c.vx / s) * 2, kz: (c.vz / s) * 2, by: c.id, sub: 'light', from: back ? 'back' : 'front' });
    return 'carrier';
  }
  if (diff <= -BC.powerDiff) {
    match.core.pl[c.id].slowT = c.d.own ? c.d.own.slow : BC.carrierSlowTicks;
    return 'defender';
  }
  return 'even';
}

function jostle(match) {
  const core = match.core;
  if (core.jostleCd > 0) { core.jostleCd = Math.max(0, core.jostleCd - match.time.scale); return; }
  const b = match.ball;
  if (b.mode !== 'owned') return;
  const c = match.players[b.owner];
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const d = l_[i_];
    if (d.team === c.team || d.state === 'out' || !d.grounded) continue;
    if (hyp2(d.x - c.x, d.z - c.z) < BALANCE.player.radius * 2 + 0.05) {
      emit(match, 'jostle', { a: c.id, b: d.id, x: (c.x + d.x) / 2, z: (c.z + d.z) / 2 });
      bodyContest(match, c, d);
      core.jostleCd = JOSTLE_GAP_TICKS;
      return;
    }
  }
}

/** 7장 9단계 (play 에서만). */
export function stepCombat(match) {
  const hits = [];
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const a = l_[i_];
    if (a.state === 'strike' || a.state === 'barge' || a.state === 'slide') collectFrom(match, a, hits);
  }
  const forced = match.core.dbgHits;
  if (forced && forced.length) { for (const h of forced) hits.push(h); match.core.dbgHits = []; }
  for (let i_ = 0, l_ = hits; i_ < l_.length; i_++) { const h = l_[i_]; applyHit(match, h); }
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const a = l_[i_]; if (a.act && (a.state === 'strike' || a.state === 'barge' || a.state === 'slide')) a.act.pt = a.stateTick; }
  shieldStance(match);
  pokes(match);
  beats(match);
  jostle(match);
}

/** debugScenario({type:'hit'}) 의 Hit 를 만든다 (공격자 · 상대를 마주 세운 뒤). */
export function buildDebugHit(match, a, v, kind) {
  const geo = facingDot(a, v);
  if (kind === 'barge') return bargeHit(a, v, geo);
  if (kind === 'slide') { a.act = a.act || {}; a.act.dx = geo.nx; a.act.dz = geo.nz; return slideHit(a, v, false); }
  const saved = { sub: a.sub, act: a.act };
  a.sub = kind; a.act = { counter: false };
  const h = strikeHit(match, a, v, geo);
  a.sub = saved.sub; a.act = saved.act;
  return h;
}
