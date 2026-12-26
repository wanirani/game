// src/sim/hazards.js — 경기장 해저드 (GDD 15.2, ARCHITECTURE 4.6 · 9.8절, 7장 8단계).
//# allFunctionsCalledOnLoad
//
// 늘 켜진 것(bumpy softSand lowGravity slide bumper)은 stage 'active' 로 고정이고 물리에서 읽힌다:
//   surfaceAt(match, x, z)    그 자리의 바닥 값 { traction, moveScale, ballFriction, ballBounce, slideDecel, ballGrip } (젖은 물가 포함)
//   pitchHazard(match, type)  그 해저드의 정의 (없거나 꺼졌으면 null)
// 시간에 따라 벌어지는 것(tide meteor vent gust)은 stepHazards 가 play 에서만 센다 (4.1절):
//   idle → warn(예고) → active(벌어짐) → after → idle …   사건 hazard{warn|start|hit|end}

import { BALANCE, getPitch } from '../data/index.js';
import { HAZARD_PASSIVE } from '../data/enums.js';
import { rand, randInt, randPick } from '../core/rng.js';
import { emit } from './events.js';
import { applyFeel } from './time.js';
import { applyHit } from './combat.js';
import { hyp2 } from '../core/math.js';

const BASE = new Map();

let lastId = null; let lastPitch = null;                 // 한 틱에 수십 번 묻는다: 마지막 경기장 하나를 기억한다
export function pitchOf(match) {
  const id = match.cfg.pitch;
  if (id !== lastId) { lastPitch = getPitch(id); lastId = id; }
  return lastPitch;
}

function baseSurface(pitch) {
  let s = BASE.get(pitch.id);
  if (!s) {
    s = Object.freeze({
      traction: pitch.traction, moveScale: pitch.moveScale, ballFriction: pitch.ballFriction, ballBounce: pitch.ballBounce,
      slideDecel: pitch.physics.slideDecel, ballGrip: pitch.physics.ballGrip,
    });
    BASE.set(pitch.id, s);
  }
  return s;
}

// 물가 띠의 바닥 둘 (젖은 모래 · 파도 속)도 한 번만 만든다 — surfaceAt 은 공의 부분 스텝마다 불리므로 새 객체를 만들지 않는다.
const WET = new Map();
const WASH = new Map();

function wetSurface(pitch, def) {
  let s = WET.get(pitch.id);
  if (!s) {
    const w = def.wet;
    s = Object.freeze({ traction: w.traction, moveScale: w.moveScale, ballFriction: w.ballFriction, ballBounce: w.ballBounce, slideDecel: w.slideDecel, ballGrip: w.ballGrip });
    WET.set(pitch.id, s);
  }
  return s;
}

function washSurface(pitch, def, base) {
  let s = WASH.get(pitch.id);
  if (!s) {
    s = Object.freeze({ ...base, moveScale: base.moveScale * def.playerMoveScale });
    WASH.set(pitch.id, s);
  }
  return s;
}

export function hazardIndex(match, type) {
  const defs = pitchOf(match).hazards;
  for (let i = 0; i < defs.length; i++) if (defs[i].type === type) return i;
  return -1;
}

/** 그 type 의 해저드 정의. 이 경기장에 없거나 'off' 면 null. */
export function pitchHazard(match, type) {
  const i = hazardIndex(match, type);
  if (i < 0) return null;
  const h = match.hazards[i];
  if (!h || h.stage === 'off') return null;
  return pitchOf(match).hazards[i];
}

export function surfaceAt(match, x, z) {
  const pitch = pitchOf(match);
  const base = baseSurface(pitch);
  const i = hazardIndex(match, 'tide');
  if (i < 0) return base;
  const h = match.hazards[i];
  const def = pitch.hazards[i];
  if (z < def.zone.zMin || z > def.zone.zMax) return base;
  if (h.stage === 'after') return wetSurface(pitch, def);
  if (h.stage === 'active') return washSurface(pitch, def, base);
  return base;
}

// ── 상태 만들기 ────────────────────────────────────────────────────────────────

function firstState(def, idx, on) {
  const h = { type: def.type, idx, stage: 'idle', t: 0, next: 0, x: 0, z: 0, r: 0, dx: 0, dz: 0, n: 0 };
  if (HAZARD_PASSIVE.includes(def.type)) { h.stage = on ? 'active' : 'off'; return h; }
  if (!on) { h.stage = 'off'; return h; }
  h.next = def.firstAtTicks || 600;
  if (def.type === 'tide') { h.z = (def.zone.zMin + def.zone.zMax) / 2; h.r = (def.zone.zMax - def.zone.zMin) / 2; h.dx = def.ballPush.x; h.dz = Math.sign(def.ballPush.z) || 1; }
  if (def.type === 'vent') { h.r = def.radius; h.x = def.vents[0].x; h.z = def.vents[0].z; h.next = def.firstAtTicks + def.offsets[0]; }
  if (def.type === 'meteor') h.r = def.radius;
  return h;
}

/** createMatch: 경기장 hazards 마다 하나씩, 같은 순서로 (4.6절). */
export function initHazards(match) {
  const defs = pitchOf(match).hazards;
  const opt = match.cfg.options.hazards;
  return defs.map((def, i) => firstState(def, i, !def.optional || opt));
}

// ── 사건 ───────────────────────────────────────────────────────────────────────

function hazardEvent(match, h, stage, ticks, extra) {
  const ev = { kind: h.type, idx: h.idx, stage, x: h.x, z: h.z, r: h.r, dx: h.dx, dz: h.dz, ticks, victims: [], ball: false };
  if (extra) Object.assign(ev, extra);
  emit(match, 'hazard', ev);
}

function enter(h, stage, next) {
  h.stage = stage; h.t = 0; h.next = next;
}

// ── 영향 ───────────────────────────────────────────────────────────────────────

/** 둥근 자리의 폭발 (운석 · 분출구): 선수는 띄우고, 자유 공은 밀어 올린다. hitSet 은 이미 맞은 선수 표시(비트). */
function blast(match, h, def, o, hitSet) {
  const victims = [];
  const jumpScale = pitchOf(match).jumpScale;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (hitSet && (hitSet.mask & (1 << p.id))) continue;
    const dx = p.x - h.x; const dz = p.z - h.z;
    const d = hyp2(dx, dz);
    if (d > h.r + BALANCE.player.radius) continue;
    if (hitSet) hitSet.mask |= 1 << p.id;
    const nx = d > 1e-6 ? dx / d : 1; const nz = d > 1e-6 ? dz / d : 0;
    const res = applyHit(match, {
      attacker: -1, victim: p.id, source: 'hazard', kind: h.type, cls: 'hazard',
      poise: def.playerPoise, hitstun: 24, knock: { x: nx * o.out, z: nz * o.out },
      launch: { x: nx * o.out, y: o.up * jumpScale, z: nz * o.out },
      downTicks: BALANCE.combat.knockdown.hazardTicks, point: { x: p.x, y: 1, z: p.z }, dir: { x: nx, z: nz },
      pop: BALANCE.combat.popLoose.specialDefault, steal: 'none', specialId: null, element: null,
    });
    if (res.hit) victims.push(p.id);
  }
  let ball = false;
  const b = match.ball;
  if (b.mode === 'free' && !(hitSet && hitSet.ball)) {
    const dx = b.x - h.x; const dz = b.z - h.z;
    const d = hyp2(dx, dz);
    if (d <= h.r) {
      const nx = d > 1e-6 ? dx / d : 1; const nz = d > 1e-6 ? dz / d : 0;
      b.vx = nx * o.ballSide; b.vz = nz * o.ballSide; b.vy = o.ballUp;
      b.grounded = false; b.rolling = false;      // noTouch 는 그대로: 폭발은 사람의 손이 아니다 (운석이 되풀이되면 드롭볼이 두 배로 늦어졌다)
      if (hitSet) hitSet.ball = true;
      ball = true;
    }
  }
  if (victims.length || ball) {
    hazardEvent(match, h, 'hit', 0, { victims, ball, cls: 'hazard' });
    applyFeel(match, 'hazard', { victim: victims.length ? victims[0] : -1, ball });
  }
}

// ── 해저드마다 ─────────────────────────────────────────────────────────────────

function tickTide(match, h, def) {
  const core = match.core;
  if (h.stage === 'idle' && h.next <= 0) { enter(h, 'warn', def.warnTicks); hazardEvent(match, h, 'warn', def.warnTicks); }
  else if (h.stage === 'warn' && h.next <= 0) { enter(h, 'active', def.washTicks); hazardEvent(match, h, 'start', def.washTicks); }
  else if (h.stage === 'active' && h.next <= 0) { enter(h, 'after', def.wetTicks); }
  else if (h.stage === 'after' && h.next <= 0) {
    hazardEvent(match, h, 'end', 0);
    enter(h, 'idle', Math.max(1, def.periodTicks - def.warnTicks - def.washTicks - def.wetTicks));
  }
  core.tide = h.stage === 'active' ? { active: true, zMin: def.zone.zMin, zMax: def.zone.zMax, px: def.ballPush.x, pz: def.ballPush.z } : null;
}

function tickMeteor(match, h, def) {
  const rng = match.rng.sim;
  if (h.stage === 'idle' && h.next <= 0) {
    h.x = (rand(rng) * 2 - 1) * def.area.xMax;
    h.z = (rand(rng) * 2 - 1) * def.area.zMax;
    enter(h, 'warn', def.warnTicks);
    hazardEvent(match, h, 'warn', def.warnTicks);
  } else if (h.stage === 'warn' && h.next <= 0) {
    enter(h, 'active', 1);
    hazardEvent(match, h, 'start', 1);
    blast(match, h, def, { out: def.playerKnockOut, up: def.playerLaunchUp, ballSide: def.ballImpulse, ballUp: def.ballUp }, null);
  } else if (h.stage === 'active' && h.next <= 0) {
    enter(h, 'after', 30);
  } else if (h.stage === 'after' && h.next <= 0) {
    hazardEvent(match, h, 'end', 0);
    const gap = randInt(rng, def.intervalTicks[0], def.intervalTicks[1]);
    enter(h, 'idle', Math.max(1, gap - def.warnTicks - 31));
  }
}

function tickVent(match, h, def) {
  const core = match.core;
  if (h.stage === 'idle' && h.next <= 0) {
    h.x = def.vents[h.n].x; h.z = def.vents[h.n].z; h.r = def.radius;
    enter(h, 'warn', def.warnTicks);
    hazardEvent(match, h, 'warn', def.warnTicks);
  } else if (h.stage === 'warn' && h.next <= 0) {
    enter(h, 'active', def.eruptTicks);
    core.ventHit = { mask: 0, ball: false };
    hazardEvent(match, h, 'start', def.eruptTicks);
  } else if (h.stage === 'active') {
    blast(match, h, def, { out: def.playerKnockOut, up: def.playerLaunchUp, ballSide: def.ballSide, ballUp: def.ballUp }, core.ventHit);
    if (h.next <= 0) {
      hazardEvent(match, h, 'end', 0);
      const k = def.offsets.length;
      const nextN = (h.n + 1) % k;
      const span = nextN === 0 ? def.periodTicks - def.offsets[h.n] + def.offsets[0] : def.offsets[nextN] - def.offsets[h.n];
      h.n = nextN;
      enter(h, 'idle', Math.max(1, span - def.warnTicks - def.eruptTicks));
    }
  }
}

function tickGust(match, h, def) {
  const rng = match.rng.sim;
  const core = match.core;
  if (h.stage === 'idle' && h.next <= 0) {
    const d = randPick(rng, def.directions);
    h.dx = d[0]; h.dz = d[1];
    enter(h, 'warn', def.warnTicks);
    hazardEvent(match, h, 'warn', def.warnTicks);
  } else if (h.stage === 'warn' && h.next <= 0) {
    enter(h, 'active', def.blowTicks);
    hazardEvent(match, h, 'start', def.blowTicks);
  } else if (h.stage === 'active' && h.next <= 0) {
    hazardEvent(match, h, 'end', 0);
    const gap = randInt(rng, def.intervalTicks[0], def.intervalTicks[1]);
    enter(h, 'idle', Math.max(1, gap - def.warnTicks - def.blowTicks));
  }
  core.gust = h.stage === 'active' ? { x: h.dx, z: h.dz, air: def.ballAccelAir, ground: def.ballAccelGround, player: def.playerAccel } : null;
}

const TICKERS = { tide: tickTide, meteor: tickMeteor, vent: tickVent, gust: tickGust };

/** 7장 8단계의 해저드 (play 에서만). 타이머는 time.scale 로 흐른다. */
export function stepHazards(match) {
  if (match.phase !== 'play') return;
  const defs = pitchOf(match).hazards;
  const dt = match.time.scale;
  for (let i = 0; i < match.hazards.length; i++) {
    const h = match.hazards[i];
    const tick = TICKERS[h.type];
    if (!tick || h.stage === 'off') continue;
    h.t += dt;
    h.next -= dt;
    tick(match, h, defs[i]);
  }
}

/** debugScenario({type:'hazard'}): 그 해저드를 지금 예고 단계로. */
export function forceHazardWarn(match, idx) {
  const h = match.hazards[idx];
  const def = pitchOf(match).hazards[idx];
  if (!h || !def || !TICKERS[h.type] || h.stage === 'off') return false;
  enter(h, 'idle', 0);
  return true;
}

/** 킥오프 정렬 끝: 바람 · 파도의 힘을 지운다 (타이머는 play 에서만 흐르므로 그대로 둔다). */
export function quietHazards(match) {
  match.core.gust = null;
  match.core.tide = null;
}
