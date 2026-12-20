// src/sim/combat.js — 격투 (GDD 7장, ARCHITECTURE 8.4 applyHit, 7장 9단계).
//
//   applyHit(match, hit) → HitResult   무적 · 절묘한 회피 · 균형 · 넉백 · 공 튐 · 기력 · 기록 · hit 사건 · 타격감
//   stepCombat(match)                  9단계: 이번 틱에 판정이 나와 있는 공격을 모두 모은 다음 한꺼번에 적용 (맞교환),
//                                      슬라이딩의 공, 발 뻗기 탈취(노출 · 경합), 어깨 부딪침과 몸싸움(GDD 6.2)
//   strikeDef(id)                      BALANCE.combat.strikes 의 한 줄

import { BALANCE } from '../data/index.js';
import { clamp, wrapAngle } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, modsOf } from './events.js';
import { applyFeel, requestSlow } from './time.js';
import { addKi, isHittable, stagger, launch, knockdown } from './players.js';
import { ballGive, ballFree, ballRadius } from './physics.js';
import { pitchOf, pitchHazard } from './hazards.js';

const C = BALANCE.combat;
const KI = BALANCE.ki.gain;
const STRIKES = {};
for (const s of C.strikes) STRIKES[s.id] = s;
const AIR_ALIAS = { airJab: 'jab', airHook: 'hook', spike: 'roundhouse' };

export function strikeDef(id) {
  return STRIKES[id] || STRIKES[AIR_ALIAS[id]] || STRIKES.jab;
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
  v.reacq = Math.max(v.reacq, BALANCE.dribble.reacquire.victimTicks);
  if (a) a.reacq = Math.max(a.reacq, BALANCE.dribble.reacquire.attackerTicks);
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
  else if (poiseLeft <= 0) outcome = 'down';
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
    if (hit.steal === 'attach' && a) ballGive(match, a, 'steal', 'counter');
    else if (hit.pop) popBall(match, v, a, hit);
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
    const sub = hit.source === 'special' || hit.source === 'hazard' ? 'blown' : 'launch';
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
    const sub = back && running ? 'stumble' : hit.hitstun >= 20 ? 'heavy' : 'light';
    const from = back ? 'back' : 'front';
    stagger(match, v, { ticks: hit.hitstun, kx, kz, by, sub, from });
  }

  // 기력 · 기록 · 타격감
  if (a) {
    addKi(match, a, kiForHit(hit, counter, air), 'hit');
    match.teams[a.team].stats.hits += 1;
    a.rec.hits += 1;
  }
  addKi(match, v, KI.gotHit, 'gotHit');
  if (hit.source !== 'hazard') applyFeel(match, hit.cls, { attacker: by, victim: v.id, ball: false, hadBall });
  return res;
}

// ── 9단계 ──────────────────────────────────────────────────────────────────────

function windowOpen(act, from, len, t) {
  const pt = act.pt == null ? t : act.pt;
  return t > from && pt < from + len;
}

function facingDot(a, v) {
  const dx = v.x - a.x; const dz = v.z - a.z;
  const d = Math.hypot(dx, dz) || 1e-6;
  return { d, nx: dx / d, nz: dz / d, ang: Math.abs(wrapAngle(Math.atan2(dx, dz) - a.yaw)) };
}

function strikeHit(match, a, v, geo) {
  const def = strikeDef(a.sub);
  const counter = !!a.act.counter;
  const scale = a.d.powerScale * (counter ? C.perfectDodge.counterPoiseScale : 1);
  const js = pitchOf(match).jumpScale;
  let launchV = null;
  if (def.launch) launchV = { x: geo.nx * def.launch.speed, y: def.launch.up * js, z: geo.nz * def.launch.speed };
  else if (counter) { const rh = STRIKES.roundhouse.launch; launchV = { x: geo.nx * rh.speed, y: rh.up * js, z: geo.nz * rh.speed }; }
  return {
    attacker: a.id, victim: v.id, source: 'strike', kind: a.sub, cls: counter ? 'counter' : def.feel,
    poise: def.poise * scale, hitstun: def.hitstun || 0,
    knock: def.knockback ? { x: geo.nx * def.knockback, z: geo.nz * def.knockback } : null,
    launch: launchV, downTicks: def.downTicks || 0,
    point: { x: (a.x + v.x) / 2, y: 1.2, z: (a.z + v.z) / 2 }, dir: { x: geo.nx, z: geo.nz },
    pop: def.pop, steal: counter ? 'attach' : 'pop', specialId: null, element: null,
  };
}

function bargeHit(a, v, geo) {
  const BG = C.barge;
  const dp = a.stats.power - 5;
  const kb = BG.knockback + BG.knockbackPerPower * dp;
  return {
    attacker: a.id, victim: v.id, source: 'barge', kind: 'barge', cls: BG.feel,
    poise: BG.poise + BG.poisePerPower * dp, hitstun: BG.hitstun,
    knock: { x: geo.nx * kb, z: geo.nz * kb }, launch: null, downTicks: 0,
    point: { x: (a.x + v.x) / 2, y: 1.2, z: (a.z + v.z) / 2 }, dir: { x: geo.nx, z: geo.nz },
    pop: BG.pop, steal: 'pop', specialId: null, element: null,
  };
}

function slideHit(a, v, back) {
  const S = C.slide;
  const sp = Math.hypot(a.vx, a.vz);
  const dx = a.act.dx; const dz = a.act.dz;
  return {
    attacker: a.id, victim: v.id, source: 'slide', kind: 'slide', cls: S.feel,
    poise: S.poise * a.d.powerScale * (back ? S.backScale : 1), hitstun: S.hitstun,
    knock: { x: dx * S.knockback, z: dz * S.knockback }, launch: null, downTicks: 0,
    point: { x: v.x, y: 0.4, z: v.z }, dir: { x: dx, z: dz },
    pop: { speed: S.ballKick + S.ballKickInherit * sp, up: S.ballUp }, steal: 'pop', specialId: null, element: null,
  };
}

/** 이 공격이 이번 틱에 닿는 상대를 모은다. 회피 창의 상대도 넣는다 (applyHit 이 절묘한 회피로 가린다). */
function collectFrom(match, a, out) {
  const act = a.act;
  if (!act) return;
  const R = BALANCE.player.radius;
  if (a.state === 'strike') {
    const def = strikeDef(a.sub);
    if (!windowOpen(act, act.startup, act.active, a.stateTick)) return;
    for (const v of match.players) {
      if (v.team === a.team || v.state === 'out' || act.hits.includes(v.id)) continue;
      const g = facingDot(a, v);
      if (g.d > def.range + R || g.ang > def.arc || v.y > 2.2) continue;
      if (!v.inv && !isHittable(match, v)) continue;
      act.hits.push(v.id);
      if (!v.inv) act.hit = true;
      out.push(strikeHit(match, a, v, g));
    }
  } else if (a.state === 'barge') {
    const BG = C.barge;
    if (!windowOpen(act, act.startup, act.active, a.stateTick)) return;
    for (const v of match.players) {
      if (v.team === a.team || v.state === 'out' || act.hits.includes(v.id)) continue;
      const g = facingDot(a, v);
      if (g.d > BG.radius + R || g.ang > BG.arc + 0.35 || v.y > 1.5) continue;
      if (!v.inv && !isHittable(match, v)) continue;
      act.hits.push(v.id);
      if (!v.inv) act.hit = true;
      out.push(bargeHit(a, v, g));
    }
  } else if (a.state === 'slide') {
    const S = C.slide;
    if (!windowOpen(act, act.startup, act.active, a.stateTick)) return;
    slideBall(match, a);
    if (!act.hits) act.hits = [];
    for (const v of match.players) {
      if (v.team === a.team || v.state === 'out' || act.hits.includes(v.id)) continue;
      const rx = v.x - a.x; const rz = v.z - a.z;
      const f = rx * act.dx + rz * act.dz;
      const lat = Math.abs(rx * act.dz - rz * act.dx);
      if (f < -0.2 || f > S.length + R || lat > S.halfWidth + R || v.y > S.maxHitY) continue;
      if (!v.inv && !isHittable(match, v)) continue;
      act.hits.push(v.id);
      const back = Math.sin(v.yaw) * act.dx + Math.cos(v.yaw) * act.dz > Math.cos(S.backArc / 2);
      if (!v.inv && act.got === 'none') { act.got = 'player'; emit(match, 'tackle', { by: a.id, result: 'player', victim: v.id, x: a.x, z: a.z }); }
      out.push(slideHit(a, v, back));
    }
  }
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
  if (Math.hypot(b.x - fx, b.z - fz) > S.ballReach) return;
  const victim = b.mode === 'owned' ? b.owner : -1;
  if (rand(match.rng.sim) < a.d.cleanSteal) {
    act.got = 'clean';
    emit(match, 'tackle', { by: a.id, result: 'clean', victim, x: a.x, z: a.z });
    ballGive(match, a, 'steal', 'slide');
  } else {
    act.got = 'ball';
    emit(match, 'tackle', { by: a.id, result: 'ball', victim, x: a.x, z: a.z });
    const sp = Math.hypot(a.vx, a.vz);
    const v = S.ballKick + S.ballKickInherit * sp;
    if (victim >= 0) {
      const vp = match.players[victim];
      vp.reacq = Math.max(vp.reacq, BALANCE.dribble.reacquire.victimTicks);
      emit(match, 'loose', { by: victim, cause: 'tackle', x: b.x, y: b.y, z: b.z });
    }
    ballFree(match, { x: b.x, y: ballRadius(b), z: b.z, vx: act.dx * v, vy: S.ballUp, vz: act.dz * v }, a.id);
    a.reacq = Math.max(a.reacq, BALANCE.dribble.reacquire.kickerTicks);
    emit(match, 'kick', { by: a.id, team: a.team, kind: 'slide', foot: 'R', x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, speed: Math.hypot(b.vx, b.vy, b.vz), cls: null, mag: null, band: null });
  }
  addKi(match, a, KI.slideBall, 'slideBall');
}

/** 발 뻗기 (GDD 7.9): 노출이면 바로, 아니면 10틱마다 확률. 가까운 쪽이 이기고, 같으면 rng.sim. */
function pokes(match) {
  const b = match.ball;
  const core = match.core;
  if (b.mode !== 'owned') { for (const pl of core.pl) pl.contest = 0; return; }
  const carrier = match.players[b.owner];
  if (carrier.state === 'spin' || carrier.state === 'special') return;
  const fx = Math.sin(carrier.yaw); const fz = Math.cos(carrier.yaw);
  const shield = Math.cos(Math.PI - BALANCE.dribble.shieldArc / 2);   // 등 뒤 120° 는 발이 닿지 않는다
  let best = null; let bestD = Infinity; let ties = 0;
  for (const d of match.players) {
    const pl = core.pl[d.id];
    if (d.team === carrier.team || (d.state !== 'idle' && d.state !== 'move') || d.reacq > 0 || d.ts <= 0) { pl.contest = 0; continue; }
    const dist = Math.hypot(d.x - b.x, d.z - b.z);
    if (dist > C.steal.pokeRange + BALANCE.player.radius) { pl.contest = 0; continue; }
    const tx = d.x - carrier.x; const tz = d.z - carrier.z;
    const tl = Math.hypot(tx, tz) || 1e-6;
    if ((tx * fx + tz * fz) / tl < shield) { pl.contest = 0; continue; }
    let wins = false;
    if (b.exposed > 0) wins = true;
    else {
      pl.contest += d.ts;
      if (pl.contest >= C.steal.contestIntervalTicks) {
        pl.contest -= C.steal.contestIntervalTicks;
        const P = clamp(C.steal.contestBase + C.steal.contestPerStat * (d.stats.defense - carrier.stats.tech), C.steal.contestMin, C.steal.contestMax);
        wins = rand(match.rng.sim) < P;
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
    match.core.pl[c.id].slowT = BC.carrierSlowTicks;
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
  for (const d of match.players) {
    if (d.team === c.team || d.state === 'out' || !d.grounded) continue;
    if (Math.hypot(d.x - c.x, d.z - c.z) < BALANCE.player.radius * 2 + 0.05) {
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
  for (const a of match.players) {
    if (a.state === 'strike' || a.state === 'barge' || a.state === 'slide') collectFrom(match, a, hits);
  }
  const forced = match.core.dbgHits;
  if (forced && forced.length) { for (const h of forced) hits.push(h); match.core.dbgHits = []; }
  for (const h of hits) applyHit(match, h);
  for (const a of match.players) if (a.act && (a.state === 'strike' || a.state === 'barge' || a.state === 'slide')) a.act.pt = a.stateTick;
  pokes(match);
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
