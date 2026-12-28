// src/dev/mockmatch.js — 시뮬레이션 없이 도는 가짜 경기와 회전목마 (ARCHITECTURE 18.3절).
// 4장의 모든 칸을 채운 경기와, 9장의 사건 이름 · 9.9절의 cls 를 한 바퀴에 모두 내는 35 장면.
// 흔들림은 makeRng(seed, 'mock') 로만 — 같은 장면은 언제나 같은 그림이다. src/sim/** 은 들여오지 않는다.

import * as data from '../data/index.js';
import { BALANCE, getHero, getSpecial, heroSpecials, getPitch, listTeams, resolveTeam, resolveKits, statLerp } from '../data/index.js';
import { SLOTS, EVENTS, ARCHETYPES, HAZARD_PASSIVE, STATES_NO_ACT } from '../data/enums.js';
import { makeRng, rand, hashSeed } from '../core/rng.js';
import { checkMatch, checkEvent } from '../../tools/schema.mjs';

const B = BALANCE;
const F = B.field;
const SLOT_ROLE = { GK: 'GK', DF: 'DF', MF: 'MF', FW1: 'FW', FW2: 'FW' };
const TEAM_STATS = ['goals', 'shots', 'onTarget', 'passes', 'passesDone', 'steals', 'hits', 'knockdowns', 'specials', 'saves', 'perfectDodges', 'clashWins', 'possessionTicks'];
const PLAYER_REC = ['goals', 'assists', 'shots', 'passes', 'steals', 'hits', 'knockdowns', 'saves', 'perfectDodges', 'clashWins'];
const BASE = { home: 'kor', away: 'fra', pitch: 'grass', seed: 1, phase: 'play' };
const STRIDE_LEN = 1.8;
const HALF_PI = Math.PI / 2;

const zeros = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));
const neutralCmd = () => ({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const yawTo = (dx, dz) => Math.atan2(dx, dz);

// ── 데이터 도우미 ─────────────────────────────────────────────────────────────

function specialsInOrder() {
  const src = typeof data.rosterSource === 'function' ? data.rosterSource() : null;
  if (src && src.roster && Array.isArray(src.roster.specials)) return src.roster.specials;
  const out = [];
  for (const h of data.listHeroes()) for (const s of Object.values(heroSpecials(h.id))) if (s) out.push(s);
  return out;
}

/** roster 순서로 그 종류 · 원형의 첫 필살기 (궁극기는 archetype 을 보지 않는다). */
export function firstSpecial(kind, archetype) {
  return specialsInOrder().find((s) => s.kind === kind && (kind === 'ultimate' || s.archetype === archetype)) || null;
}

function nextTeamId(id) {
  const teams = listTeams();
  const i = teams.findIndex((t) => t.id === id);
  return teams[(i + 1) % teams.length].id;
}

// ── createMockMatch ──────────────────────────────────────────────────────────

function buildCfg(o, seed) {
  const home = resolveTeam(o.home);
  const away = resolveTeam(o.away);
  return {
    home, away, pitch: o.pitch, halfTicks: B.match.halfSeconds * 60, difficulty: ['normal', 'normal'], seed,
    humans: [{ team: 0, device: 'kb' }], mode: 'quick',
    options: { hazards: true, kiSpeed: B.modes.options.kiSpeed.normal, kiStartFull: false, cutin: 'full', autoSwitch: 'assist', golden: true, intro: true, replay: 'goal' },
    practice: null, headless: false, debug: false,
  };
}

/** 사람 팀 안내의 빈 값 — sim/rules.js clearHint 와 같은 칸 (PLAY3 4.2) */
function emptyHint() {
  return {
    a: 'none', b: 'none', c: 'none', s: 'none', ult: false, sw: false, sId: null,
    passTo: -1, rv: 0, rvX: 0, rvZ: 0, tk: 0, tkBy: null,
    dOk: false, dCost: B.ki.cost.defenseSpecial, dWhy: null, dDist: -1, hd: -1, hdLo: 0, hdHi: 0,
  };
}

function buildTeam(rt, ti, colors) {
  const capIdx = rt.slots.findIndex((s) => s.heroId === rt.captain);
  return {
    id: rt.id, name: rt.name, short: rt.short,
    colors: { primary: colors.primary, secondary: colors.secondary, accent: colors.accent },
    dir: ti === 0 ? 1 : -1,
    captain: capIdx >= 0 ? ti * 5 + capIdx : -1,
    ultimate: rt.ultimate,
    human: ti === 0 ? 0 : -1,
    ctrl: ti === 0 ? 2 : -1,
    switchCd: 0, autoSwitchCd: 0,
    hint: ti === 0 ? { ...emptyHint(), a: 'strike', b: 'tackle', c: 'dodge', sw: true } : null,
    hasBall: false, lastHadBall: false,
    stats: zeros(TEAM_STATS),
    ai: {},
  };
}

function spawnOf(slot, team) {
  const s = F.spawn[slot];
  return team === 0 ? { x: s.x, z: s.z } : { x: -s.x, z: -s.z };
}

function buildPlayer(m, i) {
  const team = i < 5 ? 0 : 1;
  const slot = SLOTS[i % 5];
  const rt = team === 0 ? m.cfg.home : m.cfg.away;
  const heroId = rt.slots[i % 5].heroId;
  const hero = getHero(heroId);
  const sp = heroSpecials(heroId);
  const t = m.teams[team];
  const ult = sp.ultimate && t.ultimate === sp.ultimate.id ? sp.ultimate.id : null;
  const pos = spawnOf(slot, team);
  const isCaptain = t.captain === i;
  const p = {
    id: i, team, slot, role: SLOT_ROLE[slot], heroId, isGK: slot === 'GK', isCaptain,
    stats: { ...hero.stats },
    d: {
      height: hero.height, build: hero.build, atkStyle: hero.atkStyle,
      runSpeed: r3(statLerp(B.player.speed.run, hero.stats.speed)),
      sprintSpeed: r3(statLerp(B.player.speed.sprint, hero.stats.speed)),
      sp: { shot: sp.shot ? sp.shot.id : null, dribble: sp.dribble ? sp.dribble.id : null, defense: sp.defense ? sp.defense.id : null, save: sp.save ? sp.save.id : null, ultimate: ult },
    },
    x: pos.x, y: 0, z: pos.z, vx: 0, vy: 0, vz: 0, yaw: team === 0 ? HALF_PI : -HALF_PI,
    px: pos.x, py: 0, pz: pos.z, pyaw: team === 0 ? HALF_PI : -HALF_PI,
    tp: false, grounded: true, speed: 0, moveX: 0, moveZ: 0, sprinting: false, stride: 0, cutback: 0, scripted: false,
    state: 'idle', sub: null, stateTick: 0, stateLen: 0, act: null,
    ts: 1, hitStop: 0, inv: false, invuln: 0,
    poise: 0, poiseDelay: 0, chain: 0, chainExpire: 0, combo: 0, comboTarget: -1, comboExpire: 0, juggle: 0,
    counter: 0, burst: 0, cdDodge: 0, cdSpin: 0, lastHitBy: -1, lastHitTick: -1,
    ki: 0, stamina: B.player.stamina.max, staminaDelay: 0, exhausted: false,
    hasBall: false, reacq: 0,
    ctrl: t.ctrl === i ? t.human : -1,
    cmd: neutralCmd(), prev: 0, hold: { a: 0, b: 0, c: 0, s: 0 }, buf: { a: 0, b: 0, c: 0, s: 0, ult: 0 },
    aimX: t.dir, aimZ: 0,
    rec: zeros(PLAYER_REC),
    protect: 0, pf: B.shot.perfectFrom, pt: B.shot.perfectTo, shield: 0, call: 0,   // football-2 0단계 C 상태 칸
    ai: {},
  };
  resetPlayerVitals(p);
  return p;
}

function resetPlayerVitals(p) {
  p.poise = r3(statLerp(B.combat.poise.max, p.stats.defense));
  p.ki = p.isCaptain ? B.ki.startCaptain : B.ki.start;
  p.stamina = B.player.stamina.max;
  p.exhausted = false;
}

function buildBall() {
  const r = B.ball.radius;
  return {
    x: 0, y: r, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, px: 0, py: r, pz: 0, tp: false,
    r, scale: 1, hidden: false, mode: 'placed', owner: -1,
    lastTouch: -1, lastTouchTeam: -1, lastTouchTick: -1,
    pass: null, shot: null, sp: null,
    grounded: true, rolling: false, bounces: 0, exposed: 0, ts: 1, hitStop: 0, noTouch: 0, inGoal: -1,
    wob: null, settle: 0,
  };
}

function buildHazards(pitchId, enabled) {
  return getPitch(pitchId).hazards.map((h, idx) => ({
    type: h.type, idx,
    stage: HAZARD_PASSIVE.includes(h.type) ? 'active' : (h.optional && !enabled ? 'off' : 'idle'),
    t: 0, next: Number.isFinite(h.firstAtTicks) ? h.firstAtTicks : 0,
    x: 0, z: 0, r: 0, dx: 0, dz: 0, n: 0,
  }));
}

/** → Match. 4장의 모든 칸을 채운 가짜 경기. loadData() 뒤에만. */
export function createMockMatch(opts = {}) {
  const o = { ...BASE, ...opts };
  if (o.away === o.home) o.away = nextTeamId(o.home);
  const seed = Number.isInteger(o.seed) && o.seed >= 0 ? o.seed >>> 0 : hashSeed(o.seed);
  const cfg = buildCfg(o, seed);
  const kits = resolveKits(cfg.home, cfg.away);
  const m = {
    v: 1, cfg, tick: 0, simTick: 0,
    phase: o.phase, phaseTick: 0, phaseLen: -1, period: 1,
    clock: { ticks: 0, limit: cfg.halfTicks, running: o.phase === 'play', buzzer: 0 },
    score: [0, 0], kickoffTeam: 0,
    teams: [buildTeam(cfg.home, 0, kits[0]), buildTeam(cfg.away, 1, kits[1])],
    players: [],
    ball: buildBall(),
    ents: [], entSeq: 0,
    hazards: buildHazards(cfg.pitch, cfg.options.hazards),
    time: { hitStop: 0, scale: 1, vis: 1, slows: [], heavySlowCd: 0 },
    cine: null, cineQ: [], cutinSeen: [], prompt: null, clash: null,
    golden: { ticks: 0, stage: 0 }, goal: null, protect: null, result: null,
    rng: { sim: makeRng(seed, 'sim'), ai: makeRng(seed, 'ai'), cos: makeRng(seed, 'cos') },
    events: [],
  };
  for (let i = 0; i < 10; i++) m.players.push(buildPlayer(m, i));
  if (o.phase === 'play') giveBall(m, 2);
  updateHints(m);
  return m;
}

// ── 요약 · info ──────────────────────────────────────────────────────────────

function mvpScore(rec) {
  const w = B.match.mvp;
  return rec.goals * w.goal + rec.assists * w.assist + rec.steals * w.steal + rec.knockdowns * w.knockdown
    + rec.saves * w.save + rec.perfectDodges * w.perfectDodge + rec.clashWins * w.clashWin;
}

function pickMvp(m) {
  let best = -1, bestScore = -Infinity;
  for (const p of m.players) {
    const s = mvpScore(p.rec);
    if (s > bestScore) { best = p.id; bestScore = s; }
  }
  return best;
}

function winnerOf(score) { return score[0] > score[1] ? 0 : score[1] > score[0] ? 1 : -1; }

/** → Summary (8.7절의 모양). */
export function mockSummary(match) {
  const m = match;
  const total = m.teams[0].stats.possessionTicks + m.teams[1].stats.possessionTicks;
  const team = (t) => ({ id: t.id, name: t.name, short: t.short });
  return {
    home: team(m.teams[0]), away: team(m.teams[1]), pitch: m.cfg.pitch, seed: m.cfg.seed,
    score: m.score.slice(), winner: m.result ? m.result.winner : winnerOf(m.score), golden: m.result ? m.result.golden : m.period === 3,
    ticks: m.tick,
    teams: m.teams.map((t) => ({ ...t.stats, possession: total > 0 ? r3(t.stats.possessionTicks / total) : 0.5 })),
    players: m.players.map((p) => ({ id: p.id, heroId: p.heroId, team: p.team, rec: { ...p.rec }, mvp: r3(mvpScore(p.rec)) })),
    mvp: m.result ? m.result.mvp : pickMvp(m),
  };
}

/** → 8자리 16진 문자열. 8.3절 6번의 hashMatch 와 같은 차례로 이어 붙인 글자의 FNV-1a (가짜 경기의 __hk.hash) */
export function mockHash(match) {
  const m = match;
  const f4 = (v) => (Math.round(v * 10000) / 10000).toString();
  const parts = [m.tick, m.simTick, m.phase, m.score[0], m.score[1]];
  for (const p of m.players) parts.push(f4(p.x), f4(p.z), f4(p.y), p.state, f4(p.ki));
  parts.push(f4(m.ball.x), f4(m.ball.y), f4(m.ball.z), m.rng.sim.s, m.rng.ai.s, m.rng.cos.s);
  return hashSeed(parts.join('|')).toString(16).padStart(8, '0');
}

/** → info (12.1절) — 렌더 모듈의 load(info) 에 그대로 준다. */
export function mockInfo(match) {
  const m = match;
  const ids = new Set();
  for (const p of m.players) for (const id of Object.values(p.d.sp)) if (id) ids.add(id);
  const specials = Array.from(ids).map(getSpecial);
  return {
    home: m.cfg.home, away: m.cfg.away, pitch: getPitch(m.cfg.pitch),
    heroIds: m.players.map((p) => p.heroId), specials,
    summons: [...new Set(specials.map((s) => s.summon).filter(Boolean))],
  };
}

// ── 세계 도우미 (경기 상태만 고친다) ─────────────────────────────────────────

function setState(p, state, sub = null, act = null, len = 0) {
  p.state = state;
  p.sub = sub;
  p.act = STATES_NO_ACT.includes(state) ? null : (act || {});
  p.stateTick = 0;
  p.stateLen = len;
}

function teamOf(m, id) { return m.players[id].team; }

function ballToFeet(m, p) {
  const b = m.ball;
  if (b.mode === 'held') { b.x = p.x + Math.sin(p.yaw) * 0.3; b.y = 1.1; b.z = p.z + Math.cos(p.yaw) * 0.3; return; }
  b.x = clamp(p.x + Math.sin(p.yaw) * 0.5, -24.5, 24.5);
  b.y = b.r;
  b.z = clamp(p.z + Math.cos(p.yaw) * 0.5, -14.5, 14.5);
}

function giveBall(m, id, mode = 'owned') {
  const b = m.ball;
  const team = teamOf(m, id);
  b.mode = mode;
  b.owner = id;
  b.pass = null; b.shot = null; b.sp = null; b.hidden = false; b.scale = 1; b.inGoal = -1;
  for (const p of m.players) p.hasBall = p.id === id;
  m.teams.forEach((t, i) => { t.hasBall = i === team; t.lastHadBall = i === team; });
  b.lastTouch = id; b.lastTouchTeam = team; b.lastTouchTick = m.simTick;
  b.vx = 0; b.vy = 0; b.vz = 0;
  ballToFeet(m, m.players[id]);
}

function freeBall(m, mode = 'free') {
  const b = m.ball;
  b.mode = mode;
  b.owner = -1;
  if (mode !== 'special') b.sp = null;
  for (const p of m.players) p.hasBall = false;
  for (const t of m.teams) t.hasBall = false;
}

function touch(m, id) {
  const b = m.ball;
  b.lastTouch = id; b.lastTouchTeam = id >= 0 ? teamOf(m, id) : -1; b.lastTouchTick = m.simTick;
}

function newEnt(m, fields) {
  const e = {
    id: m.entSeq++, type: fields.type, owner: fields.owner, team: fields.team,
    specialId: fields.specialId ?? null, element: fields.element ?? null, summon: fields.summon ?? null,
    x: fields.x, y: fields.y ?? 0, z: fields.z, px: fields.x, py: fields.y ?? 0, pz: fields.z, yaw: fields.yaw ?? 0,
    sx: fields.sx ?? 1, sy: fields.sy ?? 1, sz: fields.sz ?? 1, t: 0, life: fields.life ?? 0, data: fields.data || {},
  };
  m.ents.push(e);
  return e;
}

function removeEnt(m, id) {
  const i = m.ents.findIndex((e) => e.id === id);
  return i >= 0 ? m.ents.splice(i, 1)[0] : null;
}

const DEF_RANGE = 8;      // 필살 수비가 닿는 거리 어림 m (진짜 값은 필살기마다 다르다 — sim 의 canUseSpecial)

function nearestMate(m, p) {
  let best = -1; let bd = Infinity;
  for (const q of m.players) {
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (q.team === p.team && q.id !== p.id && !q.isGK && d < bd) { bd = d; best = q.id; }
  }
  return best;
}

function updateHints(m) {
  for (const t of m.teams) {
    if (t.human < 0) { t.hint = null; continue; }
    const p = m.players[t.ctrl];
    const cineKind = m.cine ? m.cine.kind : null;
    const hint = emptyHint();
    if (cineKind === 'clash' && m.clash && m.clash.stage === 'struggle') {
      const shooterTeam = teamOf(m, m.clash.shooter);
      if (shooterTeam === m.teams.indexOf(t)) hint.a = 'mash'; else hint.s = 'mash';
    } else if (!cineKind && p) {
      const own = p.hasBall;
      const spId = own ? p.d.sp.shot || p.d.sp.dribble : p.d.sp.defense;
      hint.a = own ? 'pass' : 'strike';
      hint.b = own ? 'shoot' : 'tackle';
      hint.c = own ? 'spin' : 'dodge';
      if (own) {
        hint.s = spId && p.ki >= B.ki.cost.special ? (p.d.sp.shot ? 'spShot' : 'spDribble') : 'none';
        hint.passTo = nearestMate(m, p);
      } else {
        const foe = m.ball.owner >= 0 && m.players[m.ball.owner].team !== p.team ? m.players[m.ball.owner] : null;
        const d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : -1;
        const R = B.combat.deliberate.reach;
        if (foe && d <= R.near) { hint.tkBy = d <= R.strike ? 'strike' : 'slide'; hint.tk = d <= R[hint.tkBy] ? 2 : 1; }
        hint.dDist = d;
        hint.dWhy = !spId ? 'none' : p.ki < hint.dCost ? 'ki' : !foe || d > DEF_RANGE ? 'range' : null;
        hint.dOk = !hint.dWhy;
        if (hint.dOk) hint.s = 'spDefense';
      }
      hint.sId = hint.s === 'none' ? null : spId;
      hint.ult = !!(t.ultimate && p.ki >= B.ki.cost.ultimate && p.d.sp.ultimate);
      hint.sw = t.switchCd <= 0;
    }
    t.hint = hint;
  }
}

// ── 회전목마의 장면 ──────────────────────────────────────────────────────────

const SPECIAL_SCENES = [];
for (const kind of ['shot', 'dribble', 'defense', 'save']) for (const a of ARCHETYPES[kind]) SPECIAL_SCENES.push(`special:${kind}:${a}`);

/** 장면 id 의 배열 (18.3절의 표 순서) */
export const CAROUSEL_SCENES = Object.freeze([
  'intro', 'kickoff', 'move', 'pass', 'shot', 'aerial', 'combat', 'gauge',
  ...SPECIAL_SCENES, 'special:ultimate', 'hazards', 'goal', 'clock', 'end',
]);

const HAZARD_PITCHES = [['tide', 'beach'], ['meteor', 'moon'], ['vent', 'volcano'], ['gust', 'desert']];

/** 한 장면의 실행 상태와 도우미. scene 함수는 (S, t) 로 불린다. */
class World {
  constructor(car) {
    this.car = car;
    this.goals = new Map();     // 선수 id → { x, z, speed, sprint, face }
    this.arcs = new Map();      // 선수 id → { t, dur, h, onLand }
    this.fly = null;            // 공의 정해진 길
    this.clockManual = false;
    this.plan = null;
  }

  get m() { return this.car.match; }
  get rng() { return this.car.rng; }

  ev(type, fields = {}) {
    const m = this.m;
    // 계약과 다름: 9장의 entSpawn · entEnd 는 개체 종류를 `type` 칸에 싣는다고 하지만 그 이름은 사건 이름과 겹친다.
    // 사건 이름을 지키고 개체 종류는 `entType` 에 싣는다 (렌더는 match.ents 의 ent id 로도 찾을 수 있다).
    const e = { ...fields, type, tick: m.tick, simTick: m.simTick };
    fb2Fill(e);
    m.events.push(e);
    return e;
  }

  surface() { return getPitch(this.m.cfg.pitch).surface; }

  /** 장면의 첫 틱: 선수 · 공 · 시간을 킥오프 자리 근처로 맞춘다 (점수 · 기록은 그대로). */
  reset(phase = 'play') {
    const m = this.m;
    this.goals.clear();
    this.arcs.clear();
    this.fly = null;
    this.clockManual = false;
    this.plan = null;
    const prev = m.phase;
    m.phase = phase; m.phaseTick = 0; m.phaseLen = -1; m.period = 1;
    m.clock.limit = m.cfg.halfTicks; m.clock.ticks = 30 * 60; m.clock.running = phase === 'play'; m.clock.buzzer = 0;
    m.golden.ticks = 0; m.golden.stage = 0;
    m.time.hitStop = 0; m.time.scale = 1; m.time.vis = 1; m.time.slows = []; m.time.heavySlowCd = 0;
    m.cine = null; m.cineQ = []; m.prompt = null; m.clash = null; m.protect = null; m.result = null; m.goal = null;
    m.ents = [];
    m.hazards = buildHazards(m.cfg.pitch, m.cfg.options.hazards);
    for (const p of m.players) {
      const pos = spawnOf(p.slot, p.team);
      p.x = pos.x; p.y = 0; p.z = pos.z; p.vx = 0; p.vy = 0; p.vz = 0;
      p.yaw = m.teams[p.team].dir > 0 ? HALF_PI : -HALF_PI;
      p.tp = true; p.grounded = true; p.speed = 0; p.moveX = 0; p.moveZ = 0; p.sprinting = false; p.cutback = 0; p.scripted = false;
      setState(p, 'idle');
      p.hitStop = 0; p.invuln = 0; p.chain = 0; p.combo = 0; p.comboTarget = -1; p.juggle = 0; p.counter = 0; p.burst = 0;
      resetPlayerVitals(p);
      p.cmd = neutralCmd();
    }
    const b = m.ball;
    b.tp = true; b.hidden = false; b.scale = 1; b.bounces = 0; b.inGoal = -1; b.wx = 0; b.wy = 0; b.wz = 0;
    m.teams[0].switchCd = 0;
    return prev;
  }

  giveBall(id, mode) { giveBall(this.m, id, mode); }
  freeBall(mode) { freeBall(this.m, mode); }

  place(id, x, z, yaw) {
    const p = this.m.players[id];
    p.x = x; p.z = z; p.px = x; p.pz = z; p.tp = true;
    if (yaw !== undefined) { p.yaw = yaw; p.pyaw = yaw; }
    this.goals.delete(id);
  }

  face(id, x, z) { const p = this.m.players[id]; p.yaw = yawTo(x - p.x, z - p.z); }

  moveTo(id, x, z, speed, opts = {}) {
    this.goals.set(id, { x: clamp(x, -23.5, 23.5), z: clamp(z, -13.5, 13.5), speed, sprint: !!opts.sprint, face: opts.face ?? null });
  }

  stop(id) { this.goals.delete(id); }

  jump(id, h, dur, onLand) {
    const p = this.m.players[id];
    p.grounded = false;
    this.arcs.set(id, { t: 0, dur, h, onLand: onLand || null });
  }

  flyBall(to, dur, arc = 0, onDone = null) {
    const b = this.m.ball;
    this.fly = { x0: b.x, y0: b.y, z0: b.z, x1: to.x, y1: to.y, z1: to.z, t: 0, dur: Math.max(1, dur), arc, onDone, path: null };
    return this.fly;
  }

  setPath(fn) { if (this.fly) this.fly.path = fn; }

  /** 시간 정지(cine) 시작 */
  startCine(kind, len, by, team, specialId, dataObj, chain = { order: 0, chainLen: 1 }) {
    const p = by >= 0 ? this.m.players[by] : null;
    this.m.cine = {
      kind, t: 0, len, by, team, specialId: specialId ?? null, order: chain.order, chainLen: chain.chainLen,
      aimX: p ? r3(Math.sin(p.yaw)) : 0, aimZ: p ? r3(Math.cos(p.yaw)) : 0, data: dataObj || {},
    };
  }

  setSlow(scale, ticks, tag) {
    const slows = this.m.time.slows.filter((s) => s.tag !== tag);
    slows.push({ scale: r3(scale), ticks, tag, except: -1 });
    this.m.time.slows = slows;
  }

  clearSlow(tag) { this.m.time.slows = this.m.time.slows.filter((s) => s.tag !== tag); }

  phase(next, extra = {}) {
    const m = this.m;
    const prev = m.phase;
    m.phase = next; m.phaseTick = 0; m.phaseLen = extra.len ?? -1;
    m.clock.running = next === 'play';
    this.ev('phase', { phase: next, prev, period: m.period });
  }

  possession(id, how) {
    const m = this.m;
    const prevPlayer = m.ball.lastTouch;
    const prevTeam = prevPlayer >= 0 ? teamOf(m, prevPlayer) : -1;
    giveBall(m, id, m.players[id].isGK && how === 'gk' ? 'held' : 'owned');
    this.ev('possession', { team: teamOf(m, id), player: id, prevTeam, prevPlayer, how });
  }

  gauge(id, ki, reason, spent = false) {
    const p = this.m.players[id];
    const delta = r3(ki - p.ki);
    p.ki = clamp(r3(ki), 0, B.ki.max);
    this.ev('gauge', { player: id, team: p.team, ki: p.ki, delta, reason, bar: Math.floor(p.ki), spent });
  }

  hit(attacker, victim, o) {
    const m = this.m;
    const a = m.players[attacker], v = m.players[victim];
    const dx = v.x - a.x, dz = v.z - a.z, len = Math.hypot(dx, dz) || 1;
    const poise = o.poise ?? 20;
    const hadBall = v.hasBall;
    v.poise = clamp(r3(v.poise - poise), 0, B.combat.poise.max[1]);
    v.lastHitBy = attacker; v.lastHitTick = m.simTick;
    m.teams[a.team].stats.hits += 1;
    a.rec.hits += 1;
    const fields = {
      attacker, victim, source: o.source, kind: o.kind ?? null, x: r3(v.x), y: r3(v.y + 1.35), z: r3(v.z),
      dx: r3(dx / len), dz: r3(dz / len), poise, poiseLeft: v.poise, launched: !!o.launched, down: !!o.down,
      counter: !!o.counter, air: !v.grounded, back: false, combo: o.combo ?? 1, hadBall,
      specialId: o.specialId ?? null, element: o.element ?? null,
    };
    if (o.cls !== undefined) fields.cls = o.cls;
    this.ev('hit', fields);
    return hadBall;
  }

  // ── 한 틱의 세계 ─────────────────────────────────────────────────────────

  beginTick() {
    const m = this.m;
    m.events = [];
    m.tick += 1;
    let frozen = false;
    if (m.cine) {
      m.cine.t += 1;
      if (m.cine.t > m.cine.len) m.cine = null; else frozen = true;
    }
    if (!frozen) m.simTick += 1;
    for (const p of m.players) { p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw; p.tp = false; }
    const b = m.ball;
    b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = false;
    for (const e of m.ents) { e.px = e.x; e.py = e.y; e.pz = e.z; }
    return frozen;
  }

  worldTick() {
    const m = this.m;
    m.phaseTick += 1;
    if (m.clock.running && !this.clockManual) m.clock.ticks = Math.min(m.clock.ticks + m.time.scale, m.clock.limit - 60);
    for (const p of m.players) this.stepPlayer(p);
    this.stepBall();
    for (const e of m.ents) e.t += 1;
    const owner = m.ball.owner;
    if (owner >= 0) m.teams[teamOf(m, owner)].stats.possessionTicks += 1;
  }

  stepPlayer(p) {
    p.stateTick += p.ts;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - 1);
    if (p.cutback > 0) p.cutback = Math.max(0, p.cutback - 1);
    const g = this.goals.get(p.id);
    if (g) this.stepGoal(p, g);
    else { p.vx = 0; p.vz = 0; p.speed = 0; p.moveX = 0; p.moveZ = 0; p.sprinting = false; }
    const arc = this.arcs.get(p.id);
    if (arc) {
      arc.t += 1;
      const s = Math.min(1, arc.t / arc.dur);
      const y = 4 * arc.h * s * (1 - s);
      p.vy = r3((y - p.y) * 60);
      p.y = r3(y);
      if (s >= 1) {
        p.y = 0; p.vy = 0; p.grounded = true;
        this.arcs.delete(p.id);
        if (arc.onLand) arc.onLand(p);
      }
    }
  }

  stepGoal(p, g) {
    const dx = g.x - p.x, dz = g.z - p.z;
    const d = Math.hypot(dx, dz);
    const step = (g.speed / 60) * p.ts;
    if (d <= step || d < 1e-6) {
      p.x = g.x; p.z = g.z;
      p.vx = 0; p.vz = 0; p.speed = 0; p.moveX = 0; p.moveZ = 0; p.sprinting = false;
      this.goals.delete(p.id);
      if (p.state === 'move') setState(p, 'idle');
      return;
    }
    const ux = dx / d, uz = dz / d;
    p.x += ux * step; p.z += uz * step;
    p.vx = r3(ux * g.speed); p.vz = r3(uz * g.speed);
    p.speed = r3(g.speed); p.moveX = ux; p.moveZ = uz; p.sprinting = g.sprint;
    p.yaw = g.face !== null ? g.face : yawTo(ux, uz);
    if (p.state === 'idle') setState(p, 'move');
    if (g.sprint) {
      p.stamina = Math.max(0, r3(p.stamina - B.player.stamina.sprintDrainPerSec / 60 * 3));
    }
    if (p.state === 'move' && p.grounded) this.stride(p, step);
  }

  stride(p, dist) {
    const before = p.stride;
    let after = before + dist / STRIDE_LEN;
    let foot = null;
    if (before < 0.5 && after >= 0.5) foot = 'R';
    if (after >= 1) { after -= 1; foot = 'L'; }
    p.stride = clamp(after, 0, 1);
    if (foot) this.ev('step', { by: p.id, foot, x: r3(p.x), z: r3(p.z), speed: p.speed, sprint: p.sprinting, surface: this.surface() });
  }

  stepBall() {
    const m = this.m;
    const b = m.ball;
    if (b.owner >= 0) {
      ballToFeet(m, m.players[b.owner]);
    } else if (this.fly) {
      const f = this.fly;
      f.t += 1;
      const s = Math.min(1, f.t / f.dur);
      let x = lerp(f.x0, f.x1, s), y = lerp(f.y0, f.y1, s) + 4 * f.arc * s * (1 - s), z = lerp(f.z0, f.z1, s);
      if (f.path) { const o = f.path(s, f); x += o.x || 0; y += o.y || 0; z += o.z || 0; }
      b.x = clamp(x, -24.8, 24.8); b.y = clamp(Math.max(b.r, y), 0, 79); b.z = clamp(z, -14.8, 14.8);
      if (b.sp) { b.sp.t = f.t; b.sp.dur = f.dur; b.sp.s = r3(s); }
      if (s >= 1) { this.fly = null; if (f.onDone) f.onDone(); }
    }
    b.vx = r3((b.x - b.px) * 60); b.vy = r3((b.y - b.py) * 60); b.vz = r3((b.z - b.pz) * 60);
    b.wx = r3(b.vz / b.r * 0.05); b.wz = r3(-b.vx / b.r * 0.05);
    b.grounded = b.y <= b.r + 0.02;
    b.rolling = b.grounded && Math.hypot(b.vx, b.vz) > 0.1;
    if (b.owner < 0) b.noTouch += 1; else b.noTouch = 0;
  }

  endTick() {
    const m = this.m;
    let scale = 1;
    for (const s of m.time.slows) scale = Math.min(scale, s.scale);
    m.time.slows = m.time.slows.map((s) => ({ ...s, ticks: s.ticks - 1 })).filter((s) => s.ticks > 0);
    m.time.scale = r3(scale);
    m.time.vis = m.cine ? 0 : m.time.scale;
    for (const p of m.players) {
      p.ts = m.cine ? 0 : m.time.scale;
      const st = p.state;
      p.inv = st === 'down' || st === 'getup' || st === 'emote' || st === 'out' || st === 'gkHold' || p.invuln > 0
        || (st === 'special' && !!(p.act && p.act.inv));
      if (p.stamina <= 0 && !p.exhausted) p.exhausted = true;
      const t = m.teams[p.team];
      p.ctrl = t.ctrl === p.id ? t.human : -1;
      p.aimX = p.moveX || p.moveZ ? r3(p.moveX) : p.aimX;
      p.aimZ = p.moveX || p.moveZ ? r3(p.moveZ) : p.aimZ;
      if (Math.hypot(p.aimX, p.aimZ) < 0.5) { p.aimX = t.dir; p.aimZ = 0; }
    }
    m.ball.ts = m.cine ? 0 : m.time.scale;
    if (m.protect) { m.protect.t = Math.max(0, m.protect.t - 1); if (m.protect.t <= 0) m.protect = null; }
    for (const t of m.teams) if (t.switchCd > 0) t.switchCd -= 1;
    updateHints(m);
  }
}

// ── 장면: 1–8 ────────────────────────────────────────────────────────────────

/** 입장 줄: 가운데 선 양쪽에 다섯씩, 공은 가운데 (사건 없이 상태만) */
function introLineup(S) {
  const m = S.m;
  m.clock.ticks = 0;
  m.clock.running = false;
  freeBall(m, 'placed');
  m.ball.x = 0; m.ball.y = m.ball.r; m.ball.z = 0;
  for (const p of m.players) {
    const k = p.id % 5;
    S.place(p.id, p.team === 0 ? -1.6 : 1.6, -5 + k * 2.5, 0);
    setState(p, 'emote', 'intro', { lead: p.isCaptain }, 120);
  }
}

function sceneIntro(S, t) {
  const m = S.m;
  if (t === 0) {
    const prev = S.reset('intro');
    m.phase = prev;
    m.score = [0, 0];
    S.phase('intro', { len: 120 });
    introLineup(S);
  }
}

function sceneKickoff(S, t) {
  const m = S.m;
  if (t === 0) {
    S.phase('kickoff', { len: 120 });
    m.clock.ticks = 0;
    m.kickoffTeam = 0;
    for (const p of m.players) {
      setState(p, 'idle');
      p.scripted = true;
      const pos = p.id === 3 ? F.spawn.kickoffTaker : null;
      const target = pos ? { x: pos.x, z: pos.z } : spawnOf(p.slot, p.team);
      S.moveTo(p.id, target.x, target.z, 4.5);
    }
  }
  if (t === 89) {
    for (const p of m.players) {
      const pos = p.id === 3 ? F.spawn.kickoffTaker : spawnOf(p.slot, p.team);
      S.place(p.id, pos.x, pos.z, m.teams[p.team].dir > 0 ? HALF_PI : -HALF_PI);
      setState(p, 'idle');
      p.vx = 0; p.vz = 0; p.speed = 0; p.moveX = 0; p.moveZ = 0;
      resetPlayerVitals(p);
    }
    m.ball.x = 0; m.ball.y = m.ball.r; m.ball.z = 0; m.ball.tp = true;
    S.ev('whistle', { kind: 'kickoff' });
  }
  if (t === 119) {
    for (const p of m.players) p.scripted = false;
    S.ev('kickoff', { team: 0, period: m.period });
    S.phase('play');
    S.possession(3, 'kickoff');
    m.protect = { team: 1, t: B.match.kickoff.protectTicks, taker: 3 };
  }
}

function sceneMove(S, t) {
  const m = S.m;
  const p = m.players[2];
  if (t === 0) {
    S.reset();
    S.giveBall(2);
    m.teams[0].ctrl = 2;
  }
  // 걷기 → 달리기 → (급회전) → 스프린트 → 물러서기 → 옆걸음
  if (t === 1) S.moveTo(2, 0, -2, B.player.speed.walk);
  if (t === 30) S.moveTo(2, 6, -2, p.d.runSpeed);
  if (t === 60) {
    S.moveTo(2, 2, 3, p.d.runSpeed);
    p.cutback = B.player.turn.cutbackTicks;
    S.ev('cutback', { by: 2, x: r3(p.x), z: r3(p.z) });
  }
  if (t === 80) S.moveTo(2, 12, 4, p.d.sprintSpeed, { sprint: true });
  if (t === 112) {
    p.stamina = 0;
    p.exhausted = true;
    S.ev('exhausted', { by: 2 });
  }
  if (t === 120) S.moveTo(2, p.x - 3, p.z, 2.4, { face: HALF_PI });
  if (t === 140) S.moveTo(2, p.x, p.z - 3, 2.4, { face: HALF_PI });
  if (t === 150) {
    const q = m.players[4];
    setState(q, 'aerial', 'header', { foot: 'head', contact: 10, done: false, timing: 'ok', jump: true }, 30);
    S.ev('jump', { by: 4, kind: 'aerial', x: r3(q.x), z: r3(q.z) });
    S.jump(4, 0.7, 20, (pl) => {
      S.ev('land', { by: 4, x: r3(pl.x), z: r3(pl.z), speed: 0, hard: false });
      setState(pl, 'idle');
    });
  }
  if (t === 175) {
    m.teams[0].ctrl = 3;
    m.teams[0].switchCd = B.input.switchCooldownTicks;
    S.ev('switchPlayer', { team: 0, human: 0, from: 2, to: 3, auto: false });
  }
  // 상대는 공을 따라 천천히
  if (t % 30 === 15) for (const id of [6, 7, 8]) S.moveTo(id, p.x + 3 + rand(S.rng) * 2, p.z + (rand(S.rng) - 0.5) * 6, 3);
}

/**
 * football-2 0단계 C 사건 계약의 새 칸을 장면 사건에 채운다 (sim 과 같은 기본값 — src/sim/events.js 머리글).
 * 장면이 이미 값을 적었으면 그대로 둔다.
 */
function fb2Fill(e) {
  const SH = B.shot;
  if (e.type === 'kick' && e.band === undefined) e.band = e.kind === 'shot' ? (e.cls === 'kick_perfect' ? 'perfect' : (e.mag ?? 0) >= 36 / SH.chargeMaxTicks ? 'full' : 'half') : null;
  else if (e.type === 'shotCharged') { if (e.pf === undefined) e.pf = SH.perfectFrom; if (e.pt === undefined) e.pt = SH.perfectTo; }
  else if (e.type === 'shot' && e.grade === undefined) {
    const ground = e.kind === 'normal';
    const t = Math.max(SH.tapTicks, Math.round((e.charge || 0) * SH.chargeMaxTicks));
    const band = !ground ? null : e.perfect ? 'perfect' : e.over ? 'over' : t <= 15 ? 'tap' : t <= 35 ? 'half' : 'full';
    e.style = ground ? 'drive' : null;
    e.grade = !ground ? 'ok' : band === 'tap' ? 'weak' : band === 'half' || band === 'full' ? 'good' : band;
    e.band = band; e.t = ground ? t : null; e.pf = ground ? SH.perfectFrom : null; e.pt = ground ? SH.perfectTo : null;
    e.power = r3((e.speed || 0) / SH.speedMax[1]);
  } else if (e.type === 'save' && e.super === undefined) e.super = false;
  else if (e.type === 'goal' && e.replayTicks === undefined) e.replayTicks = 0;
}

function scenePass(S, t) {
  const m = S.m;
  if (t === 0) {
    S.reset();
    S.place(2, -2, 0, HALF_PI);
    S.place(4, 8, 5, -HALF_PI);
    S.giveBall(2);
    m.teams[0].ctrl = 2;
    setState(m.players[2], 'kick', 'ground', { foot: 'R', contact: 3, done: false, charge: 0, perfect: false, to: 4, tx: 8, ty: 0, tz: 5 }, 11);
    S.face(2, 8, 5);
    S.ev('passAim', { by: 2, to: 4, kind: 'ground' });
  }
  if (t === 1) { const b = m.ball; S.ev('touch', { by: 2, x: r3(b.x), z: r3(b.z), sprint: false }); }
  if (t === 3) {
    const b = m.ball;
    const p = m.players[2];
    p.act.done = true;
    freeBall(m);
    touch(m, 2);
    const speed = 14;
    b.pass = { from: 2, to: 4, kind: 'ground', tick: m.simTick, kickX: b.x, kickZ: b.z, kickTick: m.simTick };
    S.flyBall({ x: 7.4, y: b.r, z: 4.6 }, 40, 0);
    S.setPath((s) => ({ z: Math.sin(s * Math.PI) * 1.2 }));
    m.teams[0].stats.passes += 1; p.rec.passes += 1;
    S.ev('kick', { by: 2, team: 0, kind: 'ground', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: speed * 0.85, vy: 0, vz: speed * 0.5, speed, cls: 'kick_pass', mag: null });
    S.ev('pass', { by: 2, to: 4, kind: 'ground', x: r3(b.x), y: r3(b.y), z: r3(b.z), tx: 7.4, tz: 4.6, speed, oneTouch: false });
    S.ev('curve', { by: 2, side: 1, top: 0.3 });
  }
  if (t === 11) setState(m.players[2], 'idle');
  if (t === 43) {
    const b = m.ball;
    S.ev('trap', { by: 4, kind: 'foot', x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 3.5, cls: 'trap' });
    S.possession(4, 'trap');
    m.teams[0].stats.passesDone += 1;
    m.teams[0].ctrl = 4;
    S.ev('passDone', { by: 2, to: 4, kind: 'ground', long: false, oneTouch: false, x: r3(b.x), y: r3(b.y), z: r3(b.z) });
    S.ev('oneTwo', { a: 4, b: 2, x: r3(b.x), z: r3(b.z) });
  }
  if (t === 60) S.moveTo(4, 14, 3, m.players[4].d.runSpeed);
}

function sceneShot(S, t) {
  const m = S.m;
  const b = m.ball;
  const GOAL_X = F.halfLength;
  if (t === 0) {
    S.reset();
    S.place(4, 12, 5, HALF_PI);
    S.place(3, 9, 9, HALF_PI);
    S.place(6, 15.5, 2.4, -HALF_PI);
    S.giveBall(4);
    m.teams[0].ctrl = 4;
    S.face(4, GOAL_X, 2.75);
    const sh = B.shot;
    setState(m.players[4], 'charge', 'shot', { max: sh.autoReleaseTicks, perfectFrom: sh.perfectFrom, perfectTo: sh.perfectTo, over: sh.overchargeTicks, kind: null });
    S.ev('shotCharged', { by: 4, stage: 'start' });
  }
  if (t === 40) S.ev('shotCharged', { by: 4, stage: 'perfect' });
  if (t === 48) setState(m.players[4], 'kick', 'shot', { foot: 'R', contact: 5, done: false, charge: 0.9, perfect: false, to: -1, tx: GOAL_X, ty: 1, tz: 2.75 }, 19);
  if (t === 53) {
    const p = m.players[4];
    p.act.done = true;
    freeBall(m);
    touch(m, 4);
    const speed = 27;
    b.shot = { by: 4, team: 0, kind: 'normal', charge: 0.9, perfect: false, over: false, speed, onTarget: false, tick: m.simTick, after: 0, style: 'drive', knuckle: false, wobble: 0 };
    m.teams[0].stats.shots += 1; p.rec.shots += 1;
    S.ev('kick', { by: 4, team: 0, kind: 'shot', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 25.5, vy: 2.4, vz: -6.4, speed, cls: 'kick_shot', mag: 0.9 });
    S.ev('shot', { by: 4, team: 0, kind: 'normal', charge: 0.9, perfect: false, over: false, speed, x: r3(b.x), y: r3(b.y), z: r3(b.z), tx: GOAL_X, ty: 1, tz: 2.75, onTarget: false, dist: r3(Math.hypot(GOAL_X - b.x, 2.75 - b.z)) });
    S.flyBall({ x: GOAL_X - 0.1, y: 1.0, z: 2.69 }, 20, 0.3, () => {
      S.ev('ballPost', { x: r3(b.x), y: r3(b.y), z: r3(b.z), goal: 1, part: 'post', speed: 24, cls: 'post' });
      b.shot = null;
      S.flyBall({ x: 16.5, y: b.r, z: 6.5 }, 14, 1.2, () => {
        b.bounces += 1;
        S.ev('ballBounce', { x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 12, surface: S.surface(), n: b.bounces, plug: false, cls: 'bounce', mag: 0.45 });
        S.flyBall({ x: 12.5, y: b.r, z: F.halfWidth - b.r }, 18, 0.4, () => {
          S.ev('ballWall', { x: r3(b.x), y: r3(b.y), z: r3(b.z), nx: 0, nz: -1, speed: 8, part: 'fence', cls: 'fence' });
          S.flyBall({ x: 9.6, y: b.r, z: 9 }, 14, 0);
        });
      });
    });
  }
  if (t === 67) setState(m.players[4], 'idle');
  if (t === 90) S.moveTo(3, 9.2, 9, 3);
  if (t === 120) {
    S.possession(3, 'loose');
    m.teams[0].ctrl = 3;
    S.face(3, GOAL_X, -0.8);
    setState(m.players[3], 'kick', 'shot', { foot: 'R', contact: 2, done: false, charge: 0.98, perfect: true, to: -1, tx: GOAL_X, ty: 0.8, tz: -0.8 }, 19);
  }
  if (t === 122) {
    const p = m.players[3];
    p.act.done = true;
    freeBall(m);
    touch(m, 3);
    const speed = 31;
    b.shot = { by: 3, team: 0, kind: 'normal', charge: 0.98, perfect: true, over: false, speed, onTarget: true, tick: m.simTick, after: 0, style: 'drive', knuckle: false, wobble: 0 };
    m.teams[0].stats.shots += 1; m.teams[0].stats.onTarget += 1; p.rec.shots += 1;
    S.ev('kick', { by: 3, team: 0, kind: 'shot', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 26, vy: 1.5, vz: -16, speed, cls: 'kick_perfect', mag: 1 });
    S.ev('shot', { by: 3, team: 0, kind: 'normal', charge: 0.98, perfect: true, over: false, speed, x: r3(b.x), y: r3(b.y), z: r3(b.z), tx: GOAL_X, ty: 0.8, tz: -0.8, onTarget: true, dist: r3(Math.hypot(GOAL_X - b.x, -0.8 - b.z)) });
    S.flyBall({ x: 15.6, y: 0.9, z: 2.6 }, 10, 0.1, () => {
      S.ev('ballBody', { victim: 6, by: 3, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 26, block: true, cls: 'body_block' });
      S.ev('lineClear', { by: 6, team: 1, how: 'body', x: r3(b.x), y: r3(b.y), z: r3(b.z) });      // 골라인은 아니지만 그림은 이 자리에서 본다 (한 바퀴에 모든 사건이 한 번은 난다)
      b.shot = null;
      S.ev('loose', { by: 3, cause: 'lost', x: r3(b.x), y: r3(b.y), z: r3(b.z) });
      S.flyBall({ x: 19.6, y: 0.5, z: 1.2 }, 18, 0.8, () => {
        const gk = m.players[5];
        S.ev('catch', { gk: 5, from: 'loose', x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 7, cls: 'gk_catch' });
        S.ev('save', { gk: 5, kind: 'catch', by: 3, special: null, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 7 });
        m.teams[1].stats.saves += 1; gk.rec.saves += 1;
        S.possession(5, 'gk');
        setState(gk, 'gkHold', null, { max: B.gk.hold ? B.gk.hold.hardMaxTicks || 180 : 180, backPass: false }, 0);
      });
    });
  }
  if (t === 132) {
    const gk = m.players[5];
    setState(gk, 'gkDive', 'L', { h: 'low', ty: 0.5, tz: 1.2, result: 'pending', punch: false }, 30);
    S.ev('gkDive', { gk: 5, side: 'L', h: 'low', ty: 0.5, tz: 1.2 });
    S.moveTo(5, 19.6, 1.2, 6, { face: -HALF_PI });
  }
  if (t === 141) setState(m.players[3], 'idle');
}

function sceneAerial(S, t) {
  const m = S.m;
  const b = m.ball;
  const GOAL_X = F.halfLength;
  if (t === 0) {
    S.reset();
    freeBall(m);
    touch(m, 2);
    b.x = 6; b.y = 1.2; b.z = -10; b.tp = true;
    S.place(3, 14, -2, HALF_PI);
    S.place(4, 16.5, 2.5, HALF_PI);
    S.flyBall({ x: 14.3, y: 1.4, z: -2 }, 30, 2.5);
  }
  if (t === 18) {
    const p = m.players[3];
    setState(p, 'aerial', 'volley', { foot: 'R', contact: 12, done: false, timing: 'perfect', jump: true }, 40);
    S.ev('jump', { by: 3, kind: 'aerial', x: r3(p.x), z: r3(p.z) });
    S.jump(3, 0.8, 24, (pl) => {
      S.ev('land', { by: 3, x: r3(pl.x), z: r3(pl.z), speed: 0.5, hard: false });
      setState(pl, 'idle');
    });
  }
  if (t === 30) {
    const p = m.players[3];
    p.act.done = true;
    touch(m, 3);
    const speed = 24;
    b.shot = { by: 3, team: 0, kind: 'volley', charge: 0, perfect: false, over: false, speed, onTarget: true, tick: m.simTick, after: 0, style: 'drive', knuckle: false, wobble: 0 };
    m.teams[0].stats.shots += 1; m.teams[0].stats.onTarget += 1; p.rec.shots += 1;
    S.ev('kick', { by: 3, team: 0, kind: 'volley', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 22, vy: 1, vz: 9, speed, cls: 'volley', mag: null });
    S.ev('shot', { by: 3, team: 0, kind: 'volley', charge: 0, perfect: false, over: false, speed, x: r3(b.x), y: r3(b.y), z: r3(b.z), tx: GOAL_X, ty: 1.8, tz: 1.5, onTarget: true, dist: r3(Math.hypot(GOAL_X - b.x, 1.5 - b.z)) });
    S.flyBall({ x: 21.2, y: 1.8, z: 1.4 }, 14, 0.3, () => {
      const gk = m.players[5];
      setState(gk, 'gkDive', 'R', { h: 'high', ty: 1.8, tz: 1.4, result: 'parry', punch: true }, 30);
      S.ev('gkDive', { gk: 5, side: 'R', h: 'high', ty: 1.8, tz: 1.4 });
      S.ev('parry', { gk: 5, x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: -6, vy: 5, vz: 1, speed: 8, cls: 'gk_parry' });
      S.ev('save', { gk: 5, kind: 'parry', by: 3, special: null, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 24 });
      m.teams[1].stats.saves += 1; gk.rec.saves += 1;
      b.shot = null;
      touch(m, 5);
      S.flyBall({ x: 16.6, y: 2.0, z: 2.6 }, 30, 2.4);
    });
  }
  if (t === 58) {
    const p = m.players[4];
    setState(p, 'aerial', 'header', { foot: 'head', contact: 16, done: false, timing: 'ok', jump: true }, 40);
    S.ev('jump', { by: 4, kind: 'aerial', x: r3(p.x), z: r3(p.z) });
    S.jump(4, 0.7, 28, (pl) => {
      S.ev('land', { by: 4, x: r3(pl.x), z: r3(pl.z), speed: 0, hard: false });
      setState(pl, 'idle');
    });
  }
  if (t === 74) {
    const p = m.players[4];
    p.act.done = true;
    touch(m, 4);
    S.ev('kick', { by: 4, team: 0, kind: 'header', foot: 'head', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 14, vy: -1, vz: -6, speed: 15, cls: 'header_shot', mag: null });
    S.flyBall({ x: 23.4, y: b.r, z: -4.5 }, 26, 0.6);
  }
  if (t === 40) setState(m.players[5], 'idle');
  // football-2 0단계 C 의 새 등급: GK 몸막기 세이브 · 걷어내기 · 오버헤드 (사건만 — 렌더 · 소리 · HUD 가 받는지 본다)
  if (t === 100) S.ev('save', { gk: 5, kind: 'block', by: 4, special: null, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 15, super: true, cls: 'gk_block' });
  if (t === 104) S.ev('kick', { by: 5, team: 1, kind: 'gkPunt', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: -18, vy: 10, vz: 1, speed: 20.6, cls: 'kick_clear', mag: 0.6 });
  if (t === 114) S.ev('kick', { by: 4, team: 0, kind: 'headerPass', foot: 'head', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: -8, vy: 2, vz: 3, speed: 8.8, cls: 'header', mag: null });
  if (t === 110) S.ev('kick', { by: 3, team: 0, kind: 'overhead', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 20, vy: 2, vz: 3, speed: 20.3, cls: 'overhead', mag: 1 });
}

function sceneCombat(S, t) {
  const m = S.m;
  const b = m.ball;
  const strike = (id, sub, chain, target, counter = false) => {
    const p = m.players[id];
    setState(p, 'strike', sub, { chain, startup: 4, active: 3, recovery: 10, cancelFrom: 8, hit: false, counter, target, hits: [] }, 17);
    p.chain = chain;
    const q = m.players[target];
    const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz) || 1;
    S.ev('swing', { by: id, kind: sub, chain, counter, x: r3(p.x), y: 1.2, z: r3(p.z), dx: r3(dx / len), dz: r3(dz / len) });
  };
  if (t === 0) {
    S.reset();
    S.place(2, 0, 0, HALF_PI);
    S.place(7, 1.2, 0, -HALF_PI);
    S.place(8, 3, 3, -HALF_PI);
    S.place(4, 6, 5, -HALF_PI);
    S.place(9, 8, 1, -HALF_PI);
    S.giveBall(2);
    m.teams[0].ctrl = 2;
  }
  if (t === 5) strike(7, 'jab', 1, 2);
  if (t === 9) {
    const v = m.players[2];
    m.players[7].act.hit = true; m.players[7].act.hits = [2];
    S.hit(7, 2, { source: 'strike', kind: 'jab', cls: 'light', poise: 12, combo: 1 });
    setState(v, 'stagger', 'light', { by: 7, from: 'front' }, 14);
    freeBall(m);
    touch(m, 2);
    S.ev('loose', { by: 2, cause: 'hit', x: r3(b.x), y: r3(b.y), z: r3(b.z) });
    S.flyBall({ x: 2.6, y: b.r, z: 2.4 }, 24, 0);
  }
  if (t === 14) strike(7, 'hook', 2, 2);
  if (t === 18) {
    m.players[7].act.hit = true; m.players[7].act.hits = [2];
    S.hit(7, 2, { source: 'strike', kind: 'hook', cls: 'medium', poise: 22, combo: 2 });
    setState(m.players[2], 'stagger', 'heavy', { by: 7, from: 'front' }, 18);
    m.players[7].combo = 2; m.players[7].comboTarget = 2;
    S.ev('combo', { by: 7, victim: 2, count: 2 });
  }
  if (t === 24) strike(7, 'roundhouse', 3, 2);
  if (t === 29) {
    const v = m.players[2];
    m.players[7].act.hit = true; m.players[7].act.hits = [2];
    S.hit(7, 2, { source: 'strike', kind: 'roundhouse', cls: 'heavy', poise: 40, combo: 3, launched: true });
    m.players[7].combo = 3;
    S.ev('combo', { by: 7, victim: 2, count: 3 });
    setState(v, 'launched', 'launch', { by: 7, tech: false }, 0);
    S.moveTo(2, -2.5, 0, 6, { face: HALF_PI });
    S.jump(2, 1.4, 22, (pl) => {
      setState(pl, 'down', 'normal', { by: 7, cause: 'launcher', total: 70, mash: 0 }, 46);
      m.teams[1].stats.knockdowns += 1; m.players[7].rec.knockdowns += 1;
      S.ev('knockdown', { victim: 2, by: 7, cause: 'launcher', ticks: 70, x: r3(pl.x), z: r3(pl.z), cls: 'knockdown' });
    });
  }
  if (t === 32) { setState(m.players[7], 'idle'); m.players[7].chain = 0; }
  if (t === 33) { S.possession(8, 'loose'); S.moveTo(8, 1, 6, 3); }
  if (t === 60) {
    strike(3, 'jab', 1, 8);
    S.ev('whiff', { by: 3, kind: 'jab', x: r3(m.players[3].x), y: 1.2, z: r3(m.players[3].z) });
  }
  if (t === 77) setState(m.players[3], 'idle');
  if (t === 80) {
    const p = m.players[4];
    const q = m.players[8];
    const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz) || 1;
    setState(p, 'slide', null, { startup: 5, active: 24, recovery: 18, dx: r3(dx / len), dz: r3(dz / len), got: 'none' }, 47);
    S.ev('swing', { by: 4, kind: 'slide', chain: 0, counter: false, x: r3(p.x), y: 0.3, z: r3(p.z), dx: r3(dx / len), dz: r3(dz / len) });
    S.moveTo(4, q.x - (dx / len) * 0.6, q.z - (dz / len) * 0.6, 9, { face: yawTo(dx, dz) });
  }
  if (t === 86) {
    const p = m.players[4];
    p.act.got = 'clean';
    S.ev('tackle', { by: 4, result: 'clean', victim: 8, x: r3(p.x), z: r3(p.z) });
    freeBall(m);
    touch(m, 4);
    S.ev('steal', { by: 4, from: 8, how: 'slide', x: r3(b.x), y: r3(b.y), z: r3(b.z), cls: 'tackle_clean' });
    m.teams[0].stats.steals += 1; p.rec.steals += 1;
    setState(m.players[8], 'stagger', 'stumble', { by: 4, from: 'front' }, 20);
    S.flyBall({ x: b.x + 1, y: b.r, z: b.z + 0.5 }, 20, 0);
  }
  if (t === 106) setState(m.players[8], 'idle');
  if (t === 96) setState(m.players[2], 'getup', null, null, 24);
  if (t === 97) S.ev('getup', { by: 2, mashed: 0 });
  if (t === 120) { setState(m.players[2], 'idle'); m.players[2].invuln = B.combat.knockdown ? B.combat.knockdown.wakeInvulnTicks || 30 : 30; }
  if (t === 127) {
    setState(m.players[4], 'idle');
    S.possession(4, 'steal');
    m.teams[0].ctrl = 4;
  }
  if (t === 140) strike(9, 'jab', 1, 4);
  if (t === 141) {
    const p = m.players[4];
    setState(p, 'dodge', 'roll', { dx: 0, dz: 1, iStart: 2, iEnd: 14, perfect: true }, B.combat.dodge ? B.combat.dodge.total || 28 : 28);
    S.ev('dodge', { by: 4, kind: 'roll', dx: 0, dz: 1, x: r3(p.x), z: r3(p.z) });
    S.moveTo(4, p.x, p.z + 2, 6, { face: p.yaw });
  }
  if (t === 144) {
    const p = m.players[4];
    S.ev('perfectDodge', { by: 4, against: 9, source: 'strike', x: r3(p.x), y: 1, z: r3(p.z), ticks: 20, cls: 'perfect_dodge' });
    m.teams[0].stats.perfectDodges += 1; p.rec.perfectDodges += 1;
    S.setSlow(0.35, 20, 'dodge');
  }
  if (t === 157) setState(m.players[9], 'idle');
  if (t === 165) { setState(m.players[4], 'idle'); S.face(4, m.players[9].x, m.players[9].z); strike(4, 'jab', 1, 9, true); }
  if (t === 169) {
    m.players[4].act.hit = true; m.players[4].act.hits = [9];
    S.hit(4, 9, { source: 'strike', kind: 'jab', cls: 'counter', poise: 30, combo: 1, counter: true });
    setState(m.players[9], 'stagger', 'heavy', { by: 4, from: 'front' }, 22);
  }
  if (t === 182) setState(m.players[4], 'idle');
  if (t === 191) setState(m.players[9], 'idle');
  if (t === 195) {
    setState(m.players[3], 'stun', 'dizzy', { by: 6, mash: 0 }, 40);
    S.ev('stun', { victim: 3, by: 6, kind: 'dizzy', ticks: 40 });
  }
  if (t === 235) {
    setState(m.players[3], 'idle');
    S.ev('stunEnd', { victim: 3, broken: false });
  }
  if (t === 240) { S.moveTo(2, 2, 1, 4); S.moveTo(7, 2.2, 1.2, 4); }
  if (t === 255) {
    const a = m.players[2];
    S.ev('jostle', { a: 2, b: 7, x: r3(a.x), z: r3(a.z) });
  }
  if (t === 240 || t === 250 || t === 258) {
    const a = m.players[2], hit = t === 250;
    S.ev('ability', { by: 2, id: 'ab_phantom', stage: t === 240 ? 'start' : hit ? 'hit' : 'end', victim: hit ? 7 : -1, grade: t === 240 ? '' : 'perfect', ok: t === 258, hum: true, x: r3(a.x), z: r3(a.z) });
  }
  if (t === 250) S.ev('beat', { by: 2, victim: 7, how: 'dribble' });
  if (t === 270) {
    S.possession(7, 'intercept');
    const b = m.ball;
    S.ev('steal', { by: 7, from: 2, how: 'intercept', x: r3(b.x), y: r3(b.y), z: r3(b.z), cls: 'steal_light' });
  }
}

function sceneGauge(S, t) {
  const m = S.m;
  const p = m.players[2];
  if (t === 0) {
    S.reset();
    S.giveBall(2);
    m.teams[0].ctrl = 2;
    p.ki = 0;
    m.players[3].ki = 0.5;
  }
  if (t >= 1 && t <= 40) {
    const next = r3(Math.min(3, p.ki + 0.075));
    if (Math.floor(next) > Math.floor(p.ki)) S.gauge(2, next, 'passDone');
    else p.ki = next;
  }
  if (t === 45) S.ev('specialDenied', { by: 3, kind: 'shot', reason: 'ki' });
  if (t === 50) S.gauge(2, p.ki - B.ki.cost.special, 'special', true);
}

// ── 장면: 필살기 ─────────────────────────────────────────────────────────────

const CLASH_RESULT_BY_ARCH = { blast: 'catch', curve: 'parry', drop: 'deadDrop', split: 'reflect', ground: 'catch', zigzag: 'parry', giant: 'perfectReflect', vanish: 'catch' };

function specialForScene(id) {
  const parts = id.split(':');
  if (parts.length === 3) return firstSpecial(parts[1], parts[2]);
  if (parts[1] === 'ultimate') return firstSpecial('ultimate');
  try { return getSpecial(parts[1]); } catch { return null; }
}

/** 그 필살기 장면에 필요한 경기 설정 (주인이 경기에 없으면 주인의 팀을 홈으로) */
function specialNeeds(car, sp) {
  const m = car.match;
  const owner = sp.hero;
  if (m.players.some((p) => p.heroId === owner)) return null;
  const team = getHero(owner).team;
  const away = car.base.away === team ? nextTeamId(team) : car.base.away;
  return { home: team, away, pitch: m.cfg.pitch };
}

function choreoOf(sp) {
  const c = sp.choreo || {};
  return { launch: c.launch ?? null, guard: c.guard ?? null, impact: c.impact ?? null, camera: c.camera ?? null };
}

function specialEvent(S, phase, sp, by, extra) {
  const m = S.m;
  const c = choreoOf(sp);
  return S.ev('special', {
    phase, id: sp.id, by, team: teamOf(m, by), kind: sp.kind, archetype: sp.archetype, element: sp.element,
    ultimate: sp.kind === 'ultimate', summon: sp.summon ?? null,
    launch: c.launch, guard: c.guard, impact: c.impact, camera: c.camera, ...extra,
  });
}

function windupOf(sp) {
  const S2 = B.special;
  if (sp.kind === 'ultimate') return Math.round((S2.shot[sp.archetype]?.windup ?? 20) * S2.ultimate.windupScale);
  if (sp.kind === 'save') return 10;
  return S2[sp.kind][sp.archetype]?.windup ?? 12;
}

function specialAct(sp, stage) {
  const c = choreoOf(sp);
  const lead = c.launch ? B.special.choreo.launch[c.launch]?.lead ?? 40 : 40;
  const W = windupOf(sp);
  const L = lead + (sp.kind === 'ultimate' ? B.special.choreo.ultPre : 0);
  return {
    id: sp.id, archetype: sp.archetype, element: sp.element, stage, windup: W, active: 30, recovery: 14,
    inv: stage === 'windup', launch: c.launch, guard: c.guard, slow: r3(clamp(W / L, 0.25, 1)),
    pre: c.launch ? B.special.choreo.launch[c.launch]?.pre ?? 0 : 0,
    ultPre: sp.kind === 'ultimate' ? r3(B.special.choreo.ultPre / L) : 0,
    data: {},
  };
}

const C_BAND = B.special.cutin.band;
function cutinLen(m, sp) {
  const C = B.special.cutin;
  const seen = m.cutinSeen.includes(sp.id);
  return seen ? C[sp.kind].repeat : C[sp.kind].first;
}

/** 기력을 쓰고 컷인을 건다 → 정지 길이 */
function beginSpecial(S, sp, by, chain = { order: 0, chainLen: 1 }) {
  const m = S.m;
  const p = m.players[by];
  const cost = sp.kind === 'ultimate' ? B.ki.cost.ultimate : B.ki.cost.special;
  if (p.ki < cost) p.ki = cost;
  S.gauge(by, p.ki - cost, sp.kind === 'ultimate' ? 'ultimate' : 'special', true);
  const len = cutinLen(m, sp);
  const first = !m.cutinSeen.includes(sp.id);
  if (first) m.cutinSeen.push(sp.id);
  setState(p, 'special', sp.kind, specialAct(sp, 'windup'), 0);
  m.teams[p.team].stats.specials += 1;
  specialEvent(S, 'cutin', sp, by, { len, band: len > 0 ? 0 : C_BAND, first, order: chain.order, chainLen: chain.chainLen });
  S.startCine('cutin', len, by, p.team, sp.id, { kind: sp.kind, first, full: sp.kind === 'ultimate' }, chain);
  return len;
}

function spBall(m, sp, by, target) {
  const b = m.ball;
  return {
    id: sp.id, by, team: teamOf(m, by), archetype: sp.archetype, element: sp.element, ultimate: sp.kind === 'ultimate',
    stage: 'launch', t: 0, dur: 1, s: 0, power: sp.power, power0: sp.power,
    p0: { x: r3(b.x), y: r3(b.y), z: r3(b.z) }, target: { x: target.x, y: target.y, z: target.z }, aux: {},
  };
}

/** 필살 슛 비행의 원형별 덧길 */
function shotPath(arch) {
  switch (arch) {
    case 'curve': return (s) => ({ z: Math.sin(s * Math.PI) * 4 });
    case 'drop': return (s) => ({ y: s < 0.5 ? s * 16 : (1 - s) * 16 });
    case 'zigzag': return (s) => ({ z: Math.sin(s * Math.PI * 4) * 2 * (1 - s) });
    case 'ground': return () => ({ y: -5 });
    default: return null;
  }
}

/** 필살 슛(궁극기 포함): 컷인 → 준비 → 발동 → 비행(+충돌) → 골키퍼 타이밍 → 격돌 → 끝. 이벤트의 틱을 미리 정한다. */
function planShot(S, sp, by, opts = {}) {
  const m = S.m;
  const p = m.players[by];
  const dir = m.teams[p.team].dir;
  const oppTeam = 1 - p.team;
  const gk = oppTeam * 5;
  const blocker = oppTeam * 5 + 1;
  const goalX = dir * F.halfLength;
  const target = { x: goalX, y: 1.2, z: 0.8 };
  const clashAt = { x: dir * (F.halfLength - 1.4), y: 1.1, z: 0.6 };
  const t0 = opts.start ?? 2;
  const C = cutinLen(m, sp);
  const W = windupOf(sp);
  const tW = t0 + C + 1;            // 정지가 끝나는 틱 = 준비 시작
  const tR = tW + W;                // 발동
  const FLY = opts.fly ?? 34;
  const tPromptShow = tR + 4;
  const tPress = opts.pressAt ?? tR + FLY - 8;
  const tImpact = opts.impactAt ?? tR + Math.round(FLY * 0.45);
  const tClash = tR + FLY;
  const plan = { sp, by, gk, blocker, target, clashAt, t0, C, W, tW, tR, FLY, tPromptShow, tPress, tImpact, tClash, dir, oppTeam, saveSp: opts.saveSp || null };
  plan.struggle = true;
  plan.clashLen = B.special.clash.struggleTicks;
  plan.tResult = tClash + plan.clashLen + 1;
  plan.tEnd = plan.tResult + 2;
  plan.len = plan.tEnd + 30;
  return plan;
}

function runShotPlan(S, plan, t) {
  const m = S.m;
  const b = m.ball;
  const { sp, by } = plan;
  const p = m.players[by];
  if (t === plan.t0) beginSpecial(S, sp, by);
  if (t === plan.tW) {
    const act = specialAct(sp, 'windup');
    p.act = act;
    p.stateTick = 0;
    specialEvent(S, 'windup', sp, by, { ticks: plan.W, slow: act.slow, tx: plan.target.x, ty: plan.target.y, tz: plan.target.z });
    S.setSlow(act.slow, plan.W, 'launch');
    b.sp = spBall(m, sp, by, plan.target);
    freeBall(m, 'special');
    b.sp.dur = plan.W;
    touch(m, by);
    S.flyBall({ x: b.x, y: 1.6, z: b.z }, plan.W, 0.6);
    if (sp.summon) summonAppear(S, sp, by, 'summonProp');
  }
  if (t === plan.tR) releaseShot(S, plan);
  if (sp.summon && t === plan.tR + 10) summonStage(S, sp, by, 'act');
  if (t === plan.tImpact) {
    const v = m.players[plan.blocker];
    const powerLeft = r3(b.sp ? b.sp.power - 6 : 0);
    if (b.sp) b.sp.power = powerLeft;
    specialEvent(S, 'impact', sp, by, { what: 'player', victims: [plan.blocker], x: r3(b.x), y: r3(b.y), z: r3(b.z), powerLeft });
    S.hit(by, plan.blocker, { source: 'special', kind: sp.archetype, cls: 'special_hit', poise: 60, specialId: sp.id, element: sp.element });
    setState(v, 'stagger', 'heavy', { by, from: 'front' }, 30);
  }
  if (t === plan.tImpact + 30) setState(m.players[plan.blocker], 'idle');
  if (t === plan.tPromptShow) {
    const ideal = m.simTick + (plan.worldFly ?? plan.FLY) - (t - plan.tR);
    m.prompt = { team: plan.oppTeam, gk: plan.gk, kind: 'special', by, shotId: sp.id, start: m.simTick, ideal, pressed: -1, grade: null, slow: false };
    S.ev('gkPrompt', { stage: 'show', team: plan.oppTeam, gk: plan.gk, kind: 'special', by, ideal, grade: null });
  }
  if (t === plan.tPress && m.prompt) {
    m.prompt.pressed = m.simTick;
    m.prompt.grade = 'good';
    S.ev('gkPrompt', { stage: 'press', team: plan.oppTeam, gk: plan.gk, kind: 'special', by, ideal: m.prompt.ideal, grade: 'good' });
  }
  if (t === plan.tClash) clashStart(S, plan);
  if (t > plan.tClash && t < plan.tResult && m.clash) clashMash(S, plan, t);
  if (t === plan.tResult) clashResult(S, plan);
  if (t === plan.tEnd) {
    const reason = { catch: 'catch', parry: 'parry', deadDrop: 'dead', reflect: 'blocked', perfectReflect: 'blocked', goal: 'goal' }[plan.result] || 'done';
    specialEvent(S, 'end', sp, by, { reason, x: r3(b.x), y: r3(b.y), z: r3(b.z) });
    if (plan.saveSp) specialEvent(S, 'end', plan.saveSp, plan.gk, { reason: 'done', x: r3(b.x), y: r3(b.y), z: r3(b.z) });
    if (sp.summon) summonStage(S, sp, by, 'leave');
    if (plan.saveSp && plan.saveSp.summon) summonStage(S, plan.saveSp, plan.gk, 'leave');
    endEnts(S, 'done');
    p.act = specialAct(sp, 'recovery');
  }
  if (t === plan.tEnd + 14) { setState(p, 'idle'); m.clash = null; }
}

function releaseShot(S, plan) {
  const m = S.m;
  const b = m.ball;
  const { sp, by } = plan;
  const p = m.players[by];
  p.act = specialAct(sp, 'active');
  S.clearSlow('launch');
  b.sp.stage = 'fly';
  b.sp.t = 0;
  b.sp.p0 = { x: r3(b.x), y: r3(b.y), z: r3(b.z) };
  const dx = plan.clashAt.x - b.x, dz = plan.clashAt.z - b.z, len = Math.hypot(dx, dz) || 1;
  specialEvent(S, 'release', sp, by, { x: r3(b.x), y: r3(b.y), z: r3(b.z), dx: r3(dx / len), dz: r3(dz / len), power: sp.power, cls: 'special_release' });
  // 정지(cine) 동안에는 공도 서므로, 비행 길이는 회전목마 틱에서 정지 틱을 뺀 세계 틱이다
  S.flyBall(plan.clashAt, plan.worldFly ?? plan.FLY, plan.sp.archetype === 'drop' ? 0 : 0.5, null);
  S.setPath(shotPath(sp.archetype));
  if (sp.summon && choreoOf(sp).launch === 'summon') {
    // 20장: 발동 틱에 제자리 소환물을 끝내고 같은 소환물의 sweeper 를 낸다
    const prop = removeEnt(m, S.summonEnt);
    if (prop) S.ev('entEnd', { ent: prop.id, entType: prop.type, reason: 'done', x: r3(prop.x), y: r3(prop.y), z: r3(prop.z) });
    summonSpawn(S, sp, by, 'sweeper');
  }
  if (sp.archetype === 'giant') b.scale = 2.5;
  if (sp.archetype === 'vanish') b.hidden = true;
  archetypeEnts(S, sp, by, plan);
}

function archetypeEnts(S, sp, by, plan) {
  const m = S.m;
  const b = m.ball;
  const p = m.players[by];
  const spawn = (type, f) => {
    const e = newEnt(m, { type, owner: by, team: p.team, specialId: sp.id, element: sp.element, ...f });
    S.ev('entSpawn', { ent: e.id, entType: type, owner: by, team: p.team, specialId: sp.id, element: sp.element, summon: e.summon, x: r3(e.x), y: r3(e.y), z: r3(e.z), yaw: r3(e.yaw) });
    return e;
  };
  if (sp.kind === 'shot' && sp.archetype === 'split') {
    spawn('splitBall', { x: b.x, y: b.y, z: b.z + 0.6, sx: b.r, sy: b.r, sz: b.r, data: { real: false, tell: 0 } });
    spawn('splitBall', { x: b.x, y: b.y, z: b.z - 0.6, sx: b.r, sy: b.r, sz: b.r, data: { real: false, tell: 0 } });
  }
  if (sp.kind === 'shot' && sp.archetype === 'ground') {
    spawn('fissure', { x: b.x, z: b.z, sx: 0.6, sy: 0.1, sz: 8, data: { x0: r3(b.x), z0: r3(b.z), x1: r3(plan.clashAt.x), z1: r3(plan.clashAt.z) } });
  }
}

function summonSpawn(S, sp, by, type) {
  const m = S.m;
  const p = m.players[by];
  const dir = m.teams[p.team].dir;
  const e = newEnt(m, {
    type, owner: by, team: p.team, specialId: sp.id, element: sp.element, summon: sp.summon,
    x: type === 'sweeper' ? p.x : p.x - dir * 2, z: type === 'mount' ? p.z : p.z + 2, yaw: dir > 0 ? HALF_PI : -HALF_PI, sx: 2.6, sy: 2.4, sz: 7,
    data: type === 'sweeper' ? { vx: dir * 12, vz: 0 } : type === 'mount' ? { rider: by } : { pose: 'stand' },
  });
  S.ev('entSpawn', { ent: e.id, entType: type, owner: by, team: p.team, specialId: sp.id, element: sp.element, summon: sp.summon, x: r3(e.x), y: r3(e.y), z: r3(e.z), yaw: r3(e.yaw) });
  S.summonEnt = e.id;
  return e;
}

function summonAppear(S, sp, by, type) {
  const e = summonSpawn(S, sp, by, type);
  summonStage(S, sp, by, 'appear');
  return e;
}

function summonStage(S, sp, by, stage) {
  const m = S.m;
  const e = m.ents.find((x) => x.id === S.summonEnt);
  const p = m.players[by];
  const at = e || p;
  S.ev('summon', { by, specialId: sp.id, summon: sp.summon, stage, x: r3(at.x), y: r3(at.y || 0), z: r3(at.z), yaw: r3(e ? e.yaw : p.yaw), ent: e ? e.id : -1 });
}

function endEnts(S, reason) {
  const m = S.m;
  for (const e of m.ents.slice()) {
    removeEnt(m, e.id);
    S.ev('entEnd', { ent: e.id, entType: e.type, reason, x: r3(e.x), y: r3(e.y), z: r3(e.z) });
  }
}

function clashStart(S, plan) {
  const m = S.m;
  const b = m.ball;
  const gkP = m.players[plan.gk];
  b.sp.stage = 'clash';
  b.hidden = false;
  m.prompt = null;
  const saveId = plan.saveSp ? plan.saveSp.id : gkP.d.sp.save;
  plan.saveId = saveId;
  m.clash = { stage: 'struggle', shooter: plan.by, gk: plan.gk, shotId: plan.sp.id, saveId, t: 0, len: plan.clashLen, split: 0, mash: [0, 0], bar: 0, result: null, delta: null };
  if (saveId && gkP.state !== 'special') setState(gkP, 'special', 'save', specialAct(getSpecial(saveId), 'active'), 0);
  S.ev('clash', { stage: 'start', shooter: plan.by, gk: plan.gk, shotId: plan.sp.id, saveId, struggle: true, len: plan.clashLen, x: r3(b.x), y: r3(b.y), z: r3(b.z) });
  S.startCine('clash', plan.clashLen, plan.by, teamOf(m, plan.by), plan.sp.id, { struggle: true });
}

function clashMash(S, plan, t) {
  const m = S.m;
  const c = m.clash;
  c.t += 1;
  const k = t - plan.tClash;
  if (k % 7 === 0) {
    const side = (k / 7) % 2 === 1 ? 'atk' : 'def';
    const i = side === 'atk' ? 0 : 1;
    c.mash[i] = Math.min(B.special.clash.mashMax, c.mash[i] + 1);
    const won = (plan.forceResult || CLASH_RESULT_BY_ARCH[plan.sp.archetype]) === 'goal' ? 1 : -1;      // 진짜 경기처럼: 막대가 끝에 이긴 쪽에 서 있다
    c.bar = r3(clamp((c.mash[0] - c.mash[1]) * 0.12 + won * 0.5 * Math.min(1, k / plan.clashLen), -1, 1));
    S.ev('clashMash', { side, count: c.mash[i], bar: c.bar });
  }
}

function clashResult(S, plan) {
  const m = S.m;
  const b = m.ball;
  const c = m.clash;
  const result = plan.forceResult || CLASH_RESULT_BY_ARCH[plan.sp.archetype] || 'catch';
  plan.result = result;
  const delta = result === 'goal' ? 6 : result === 'perfectReflect' ? -24 : result === 'catch' ? -9 : -3;
  c.stage = 'result'; c.result = result; c.delta = delta; c.t = c.len;
  const gk = m.players[plan.gk];
  m.teams[gk.team].stats.clashWins += 1; gk.rec.clashWins += 1;
  S.ev('clash', { stage: 'result', shooter: plan.by, gk: plan.gk, shotId: plan.sp.id, saveId: plan.saveId, struggle: true, len: plan.clashLen, result, delta, mash: c.mash.slice(), x: r3(b.x), y: r3(b.y), z: r3(b.z), cls: 'clash' });
  b.sp = null;
  b.scale = 1;
  b.hidden = false;
  const dir = plan.dir;
  if (result === 'catch') {
    S.ev('catch', { gk: plan.gk, from: 'special', x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 20, cls: 'gk_catch' });
    S.ev('save', { gk: plan.gk, kind: 'special', by: plan.by, special: plan.saveId, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 20 });
    m.teams[gk.team].stats.saves += 1; gk.rec.saves += 1;
    touch(m, plan.by);
    S.possession(plan.gk, 'gk');
    setState(gk, 'gkHold', null, { max: 180, backPass: false }, 0);
  } else if (result === 'parry') {
    freeBall(m);
    touch(m, plan.gk);
    S.ev('parry', { gk: plan.gk, x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: -dir * 8, vy: 6, vz: 4, speed: 11, cls: 'gk_parry' });
    S.ev('save', { gk: plan.gk, kind: 'parry', by: plan.by, special: plan.saveId, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 20 });
    m.teams[gk.team].stats.saves += 1; gk.rec.saves += 1;
    S.flyBall({ x: b.x - dir * 6, y: b.r, z: b.z + 5 }, 30, 2);
  } else {
    freeBall(m);
    touch(m, plan.gk);
    S.ev('save', { gk: plan.gk, kind: 'special', by: plan.by, special: plan.saveId, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 20 });
    m.teams[gk.team].stats.saves += 1; gk.rec.saves += 1;
    const far = result === 'deadDrop' ? 1.5 : 16;
    S.flyBall({ x: b.x - dir * far, y: b.r, z: b.z - (result === 'deadDrop' ? 0 : 3) }, result === 'deadDrop' ? 16 : 30, result === 'deadDrop' ? 0.2 : 1.5);
  }
  if (gk.state === 'special') setState(gk, 'idle');
}

/** 슛 장면의 자리 */
function setupShot(S, by) {
  const m = S.m;
  const p = m.players[by];
  const dir = m.teams[p.team].dir;
  const opp = 1 - p.team;
  S.place(by, dir * 8, 0, dir > 0 ? HALF_PI : -HALF_PI);
  S.place(opp * 5 + 1, dir * 13.5, 0.4, dir > 0 ? -HALF_PI : HALF_PI);
  S.giveBall(by);
  if (p.team === 0 && !p.isGK) m.teams[0].ctrl = by;
}

function sceneSpecialShot(S, t, sp) {
  const m = S.m;
  if (t === 0) {
    S.reset();
    const by = m.players.find((p) => p.heroId === sp.hero).id;
    setupShot(S, by);
    S.plan = planShot(S, sp, by);
  }
  if (S.plan) runShotPlan(S, S.plan, t);
}

/** 돌파 · 수비 필살기: 컷인 → 준비 → 발동(움직임 · 개체) → 맞부딪힘(duel) · 충돌 → 끝 */
function planMove(S, sp, by, rival, rivalSp) {
  const m = S.m;
  const t0 = 40;
  const C = cutinLen(m, sp);
  const W = windupOf(sp);
  const tW = t0 + C + 1;
  const tR = tW + W;
  const conf = B.special[sp.kind][sp.archetype] || {};
  const active = Math.round(conf.active ?? conf.ticks ?? 30);
  const tImpact = tR + Math.min(14, Math.max(4, Math.round(active / 2)));
  const tEnd = tR + Math.max(active, 16);
  const tIdle = tEnd + (conf.recovery ?? 12);
  return { sp, by, rival, rivalSp, t0, C, W, tW, tR, tImpact, tEnd, tIdle, len: Math.max(200, tIdle + 40) };
}

function runMovePlan(S, plan, t) {
  const m = S.m;
  const b = m.ball;
  const { sp, by, rival } = plan;
  const p = m.players[by];
  const q = m.players[rival];
  const dir = m.teams[p.team].dir;
  if (t === plan.t0) beginSpecial(S, sp, by);
  if (t === plan.tW) {
    const act = specialAct(sp, 'windup');
    p.act = act;
    p.stateTick = 0;
    specialEvent(S, 'windup', sp, by, { ticks: plan.W, slow: 1, tx: r3(q.x), ty: 0, tz: r3(q.z) });
    if (sp.summon) summonAppear(S, sp, by, 'mount');
  }
  if (t === plan.tR) {
    p.act = specialAct(sp, 'active');
    const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz) || 1;
    specialEvent(S, 'release', sp, by, { x: r3(b.x), y: r3(b.y), z: r3(b.z), dx: r3(dx / len), dz: r3(dz / len), power: sp.power, cls: 'special_release' });
    moveEnts(S, sp, by, rival);
    moveMotion(S, sp, by, rival);
    if (sp.summon) summonStage(S, sp, by, 'act');
  }
  if (t === plan.tImpact) {
    const atk = sp.kind === 'dribble' ? by : rival;
    const def = sp.kind === 'dribble' ? rival : by;
    if (plan.rivalSp) {
      S.ev('duel', { stage: 'result', len: 0, split: 0, atk, def, atkId: sp.kind === 'dribble' ? sp.id : plan.rivalSp.id, defId: sp.kind === 'dribble' ? plan.rivalSp.id : sp.id, winner: sp.kind === 'dribble' ? 'atk' : 'def', x: r3(q.x), z: r3(q.z) });
    }
    specialEvent(S, 'impact', sp, by, { what: 'player', victims: [rival], x: r3(q.x), y: 1, z: r3(q.z), powerLeft: sp.power });
    const hadBall = S.hit(by, rival, { source: 'special', kind: sp.archetype, cls: 'special_hit', poise: 70, specialId: sp.id, element: sp.element });
    if (sp.archetype === 'freeze') {
      setState(q, 'stun', 'freeze', { by, mash: 0 }, 40);
      S.ev('stun', { victim: rival, by, kind: 'freeze', ticks: 40 });
    } else {
      setState(q, 'stagger', 'heavy', { by, from: 'front' }, 30);
    }
    if (hadBall && sp.kind === 'defense') {
      freeBall(m);
      touch(m, rival);
      S.ev('loose', { by: rival, cause: 'special', x: r3(b.x), y: r3(b.y), z: r3(b.z) });
      S.ev('steal', { by, from: rival, how: 'special', x: r3(b.x), y: r3(b.y), z: r3(b.z), cls: 'steal' });
      S.possession(by, 'special');
    }
    void dir;
  }
  if (t === plan.tEnd) {
    specialEvent(S, 'end', sp, by, { reason: 'done', x: r3(b.x), y: r3(b.y), z: r3(b.z) });
    if (sp.summon) summonStage(S, sp, by, 'leave');
    endEnts(S, 'done');
    p.act = specialAct(sp, 'recovery');
    S.stop(by);
  }
  if (t === plan.tIdle) {
    setState(p, 'idle');
    if (q.state === 'stun') S.ev('stunEnd', { victim: rival, broken: false });
    setState(q, 'idle');
  }
}

function moveEnts(S, sp, by, rival) {
  const m = S.m;
  const p = m.players[by];
  const q = m.players[rival];
  const dir = m.teams[p.team].dir;
  const spawn = (type, f) => {
    const e = newEnt(m, { type, owner: by, team: p.team, specialId: sp.id, element: sp.element, ...f });
    S.ev('entSpawn', { ent: e.id, entType: type, owner: by, team: p.team, specialId: sp.id, element: sp.element, summon: e.summon, x: r3(e.x), y: r3(e.y), z: r3(e.z), yaw: r3(e.yaw) });
    return e;
  };
  switch (sp.archetype) {
    case 'clone':
      spawn('clone', { x: p.x, z: p.z + 1, yaw: p.yaw, sx: 0.4, sy: 1.8, sz: 0.4, data: { heroId: p.heroId, vx: dir * 7, vz: 2 } });
      spawn('clone', { x: p.x, z: p.z - 1, yaw: p.yaw, sx: 0.4, sy: 1.8, sz: 0.4, data: { heroId: p.heroId, vx: dir * 7, vz: -2 } });
      break;
    case 'blink': spawn('decoy', { x: p.x, z: p.z, yaw: p.yaw, sx: 0.4, sy: 1.8, sz: 0.4, data: { heroId: p.heroId } }); break;
    case 'shock': spawn('shock', { x: p.x, z: p.z, sx: 0.5, sy: 0.4, sz: 0.5, data: { rMax: 4.5 } }); break;
    case 'pull': spawn('pull', { x: p.x, y: 1, z: p.z, sx: 0.2, sy: 0.2, sz: 6, data: { target: 'ball', tx: r3(q.x), ty: 0.2, tz: r3(q.z) } }); break;
    case 'wall': spawn('wall', { x: p.x + dir * 3, y: 0, z: p.z, yaw: dir > 0 ? HALF_PI : -HALF_PI, sx: 7, sy: 3.2, sz: 0.6, data: { power: sp.power } }); break;
    case 'freeze': spawn('freeze', { x: q.x, z: q.z, sx: 2.2, sy: 0.2, sz: 2.2, data: { armed: true } }); break;
    default: break;
  }
}

function moveMotion(S, sp, by, rival) {
  const m = S.m;
  const p = m.players[by];
  const q = m.players[rival];
  const dir = m.teams[p.team].dir;
  switch (sp.archetype) {
    case 'dash': case 'rush': case 'ride': S.moveTo(by, q.x + dir * 2, q.z, 14, { face: p.yaw }); break;
    case 'whirl': S.moveTo(by, q.x, q.z + 1.2, 5); break;
    case 'blink': S.place(by, q.x + dir * 2.5, q.z + 0.5, p.yaw); break;
    case 'clone': S.moveTo(by, q.x + dir * 1.5, q.z - 2, 9); break;
    default: break;
  }
}

function pickRival(m, team, kind) {
  const opp = 1 - team;
  const field = m.players.filter((p) => p.team === opp && !p.isGK);
  return field.find((p) => p.d.sp[kind]) || field[1];
}

function sceneSpecialMove(S, t, sp) {
  const m = S.m;
  if (t === 0) {
    S.reset();
    const by = m.players.find((p) => p.heroId === sp.hero).id;
    const p = m.players[by];
    const dir = m.teams[p.team].dir;
    const rival = pickRival(m, p.team, sp.kind === 'dribble' ? 'defense' : 'dribble');
    if (sp.kind === 'dribble') {
      S.place(by, -dir * 6, 0, dir > 0 ? HALF_PI : -HALF_PI);
      S.place(rival.id, dir * 3, 0, dir > 0 ? -HALF_PI : HALF_PI);
      S.giveBall(by);
      S.moveTo(by, -dir * 2, 0, p.d.runSpeed);
    } else {
      S.place(rival.id, -dir * 3, 0, dir > 0 ? -HALF_PI : HALF_PI);
      S.place(by, -dir * 9, 0, dir > 0 ? HALF_PI : -HALF_PI);
      S.giveBall(rival.id);
      S.moveTo(rival.id, -dir * 6, 0, rival.d.runSpeed);
    }
    if (p.team === 0) m.teams[0].ctrl = by;
    const rivalSp = rival.d.sp[sp.kind === 'dribble' ? 'defense' : 'dribble'];
    S.plan = planMove(S, sp, by, rival.id, rivalSp ? getSpecial(rivalSp) : null);
  }
  if (S.plan) runMovePlan(S, S.plan, t);
}

/** 세이브: 상대 공격수의 필살 슛 → 골키퍼의 필살 세이브 컷인 → 방어 동작 (time 은 시간 정지) → 격돌 */
function planSave(S, sp, shooterId) {
  const m = S.m;
  const shotSp = getSpecial(m.players[shooterId].d.sp.shot);
  const base = planShot(S, shotSp, shooterId, { saveSp: sp });
  const saveC = cutinLen(m, sp);
  const stop = sp.archetype === 'time' ? B.special.save.time.stopTicks : 0;
  const pressAt = base.tR + 14;
  const saveAt = pressAt + 1;                 // 골키퍼의 컷인 (정지 saveC 틱)
  const saveW = saveAt + saveC + 1;
  const saveR = saveW + 8;
  const timestop = stop ? saveR + 2 : 0;      // 정지 stop 틱
  const tClash = (stop ? timestop + stop + 1 : saveR) + 8;
  const frozen = saveC + stop;
  const plan = planShot(S, shotSp, shooterId, { saveSp: sp, pressAt, impactAt: base.tR + 6, fly: tClash - base.tR });
  Object.assign(plan, {
    worldFly: tClash - base.tR - frozen, saveAt, saveC, saveW, saveR, timestop,
    forceResult: { wall: 'deadDrop', catch: 'catch', punch: 'reflect', time: 'catch' }[sp.archetype] || 'catch',
  });
  return plan;
}

function sceneSpecialSave(S, t, sp) {
  const m = S.m;
  if (t === 0) {
    S.reset();
    const gk = m.players.find((p) => p.heroId === sp.hero);
    const opp = 1 - gk.team;
    const shooter = m.players.filter((p) => p.team === opp && !p.isGK && p.d.sp.shot)
      .sort((a, b) => (b.role === 'FW') - (a.role === 'FW') || a.id - b.id)[0];
    setupShot(S, shooter.id);
    S.plan = planSave(S, sp, shooter.id);
  }
  const plan = S.plan;
  if (!plan) return;
  runShotPlan(S, plan, t);
  const gkId = plan.gk;
  const gk = m.players[gkId];
  const b = m.ball;
  if (t === plan.saveAt) beginSpecial(S, sp, gkId);
  if (t === plan.saveW) {
    gk.act = specialAct(sp, 'windup');
    specialEvent(S, 'windup', sp, gkId, { ticks: 8, slow: 1, tx: r3(b.x), ty: r3(b.y), tz: r3(b.z) });
  }
  if (t === plan.saveR) {
    gk.act = specialAct(sp, 'active');
    specialEvent(S, 'release', sp, gkId, { x: r3(b.x), y: r3(b.y), z: r3(b.z), dx: -plan.dir, dz: 0, power: sp.power, cls: 'special_release' });
    if (sp.archetype === 'wall') {
      const e = newEnt(m, { type: 'saveWall', owner: gkId, team: gk.team, specialId: sp.id, element: sp.element, summon: sp.summon, x: gk.x + plan.dir * 0.6, y: 0, z: 0, yaw: plan.dir > 0 ? -HALF_PI : HALF_PI, sx: 6.2, sy: 3, sz: 1, data: {} });
      S.ev('entSpawn', { ent: e.id, entType: 'saveWall', owner: gkId, team: gk.team, specialId: sp.id, element: sp.element, summon: sp.summon, x: r3(e.x), y: 0, z: 0, yaw: r3(e.yaw) });
      if (sp.summon) { S.summonEnt = e.id; summonStage(S, sp, gkId, 'appear'); }
    }
  }
  if (plan.timestop && t === plan.timestop) {
    S.startCine('timestop', B.special.save.time.stopTicks, gkId, gk.team, sp.id, { fromX: r3(gk.x), fromZ: r3(gk.z), toX: r3(b.x), toY: r3(b.y), toZ: r3(b.z) });
  }
}

function sceneSpecial(S, t, sp) {
  if (sp.kind === 'shot' || sp.kind === 'ultimate') sceneSpecialShot(S, t, sp);
  else if (sp.kind === 'save') sceneSpecialSave(S, t, sp);
  else sceneSpecialMove(S, t, sp);
}

// ── 장면: 32–35 ──────────────────────────────────────────────────────────────

function sceneHazards(S, t) {
  const m = S.m;
  const k = Math.floor(t / 75);
  const u = t % 75;
  const [type] = HAZARD_PITCHES[k];
  if (u === 0) {
    S.reset();
    S.giveBall(2);
  }
  const idx = m.hazards.findIndex((h) => h.type === type);
  if (idx < 0) return;
  const h = m.hazards[idx];
  const def = getPitch(m.cfg.pitch).hazards[idx];
  const geo = hazardGeo(type, def, k);
  const fields = () => ({ kind: type, idx, x: geo.x, z: geo.z, r: geo.r, dx: geo.dx, dz: geo.dz });
  if (u === 5) {
    Object.assign(h, { stage: 'warn', t: 0, next: def.warnTicks ?? 90, x: geo.x, z: geo.z, r: geo.r, dx: geo.dx, dz: geo.dz, n: geo.n });
    S.ev('hazard', { ...fields(), stage: 'warn', ticks: def.warnTicks ?? 90, victims: [], ball: false });
  }
  if (u === 30) {
    Object.assign(h, { stage: 'active', t: 0, next: 30 });
    S.ev('hazard', { ...fields(), stage: 'start', ticks: 30, victims: [], ball: false });
  }
  if (u === 36) {
    const victims = m.players.filter((p) => Math.hypot(p.x - geo.x, p.z - geo.z) < Math.max(geo.r, 3) + 4).slice(0, 2).map((p) => p.id);
    for (const id of victims) setState(m.players[id], 'stagger', 'heavy', { by: -1, from: 'front' }, 20);
    S.ev('hazard', { ...fields(), stage: 'hit', ticks: 20, victims, ball: true, cls: 'hazard' });
  }
  if (u === 56) for (const p of m.players) if (p.state === 'stagger') setState(p, 'idle');
  if (u === 65) {
    Object.assign(h, { stage: 'after', t: 0, next: 10 });
    S.ev('hazard', { ...fields(), stage: 'end', ticks: 0, victims: [], ball: false });
  }
  if (u === 74) Object.assign(h, { stage: 'idle', t: 0, next: def.periodTicks ?? 600, r: 0, dx: 0, dz: 0 });
  else if (h.stage !== 'idle' && u > 5) h.t += 1;
}

function hazardGeo(type, def, k) {
  switch (type) {
    case 'tide': return { x: 0, z: r3((def.zone.zMin + def.zone.zMax) / 2), r: 0, dx: 0, dz: 1, n: 0 };
    case 'meteor': return { x: 6, z: -3, r: def.radius, dx: 0, dz: 0, n: 0 };
    case 'vent': return { x: def.vents[1].x, z: def.vents[1].z, r: def.radius, dx: 0, dz: 0, n: 1 };
    case 'gust': return { x: 0, z: 0, r: 0, dx: def.directions[0][0], dz: def.directions[0][1], n: k };
    default: return { x: 0, z: 0, r: 0, dx: 0, dz: 0, n: 0 };
  }
}

function sceneGoal(S, t) {
  const m = S.m;
  const b = m.ball;
  const GOAL_X = F.halfLength;
  if (t === 0) {
    S.reset();
    S.place(3, 15, -1.5, HALF_PI);
    S.giveBall(3);
    m.teams[0].ctrl = 3;
    S.face(3, GOAL_X, 1);
    setState(m.players[3], 'kick', 'shot', { foot: 'R', contact: 4, done: false, charge: 0.8, perfect: false, to: -1, tx: GOAL_X, ty: 1, tz: 1 }, 19);
  }
  if (t === 4) {
    const p = m.players[3];
    p.act.done = true;
    freeBall(m);
    touch(m, 3);
    b.shot = { by: 3, team: 0, kind: 'normal', charge: 0.8, perfect: false, over: false, speed: 26, onTarget: true, tick: m.simTick, after: 0, style: 'drive', knuckle: false, wobble: 0 };
    m.teams[0].stats.shots += 1; m.teams[0].stats.onTarget += 1; p.rec.shots += 1;
    S.ev('kick', { by: 3, team: 0, kind: 'shot', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 24, vy: 2, vz: 8, speed: 26, cls: 'kick_shot', mag: 0.8 });
    S.ev('shot', { by: 3, team: 0, kind: 'normal', charge: 0.8, perfect: false, over: false, speed: 26, x: r3(b.x), y: r3(b.y), z: r3(b.z), tx: GOAL_X, ty: 1, tz: 1, onTarget: true, dist: r3(Math.hypot(GOAL_X - b.x, 1 - b.z)) });
    S.flyBall({ x: GOAL_X + 1.2, y: 1.0, z: 1.0 }, 18, 0.3, () => goalScored(S));
  }
  if (t === 23) setState(m.players[3], 'idle');
  if (t === 190) S.ev('skip', { phase: 'goal' });
  if (t === 200) {
    for (const p of m.players) setState(p, 'idle');
    S.phase('kickoff', { len: B.match.kickoff.setupTicks + B.match.kickoff.whistleTicks });
    m.kickoffTeam = 1;
  }
}

function goalScored(S) {
  const m = S.m;
  const b = m.ball;
  b.inGoal = 1;
  b.shot = null;
  S.ev('net', { goal: 1, x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 6, vy: 0, vz: 1, speed: 6.1 });
  m.score[0] += 1;
  m.teams[0].stats.goals += 1;
  m.players[3].rec.goals += 1;
  m.players[2].rec.assists += 1;
  m.goal = { team: 0, scorer: 3, assist: 2, own: false, special: null, tick: m.simTick, x: r3(b.x), y: r3(b.y), z: r3(b.z), replayTicks: 0 };
  S.ev('goal', { team: 0, scorer: 3, assist: 2, own: false, special: null, score: m.score.slice(), golden: m.period === 3, period: m.period, x: r3(b.x), y: r3(b.y), z: r3(b.z), speed: 26, cls: 'goal' });
  S.ev('whistle', { kind: 'goal' });
  S.phase('goal', { len: B.match.goal.netCamTicks + B.match.goal.celebrateTicks });
  S.setSlow(B.match.goal.slowmoScale, B.match.goal.slowmoTicks, 'goal');
  for (const p of m.players) {
    S.stop(p.id);
    const win = p.team === 0;
    setState(p, 'emote', win ? 'celebrate1' : 'defeat1', { lead: p.id === 3 }, 0);
  }
  S.flyBall({ x: F.halfLength + 1.8, y: b.r, z: 1.2 }, 20, 0);
}

function sceneClock(S, t) {
  const m = S.m;
  const b = m.ball;
  if (t === 0) {
    S.reset();
    S.clockManual = true;
    m.clock.ticks = m.clock.limit - 10.5 * 60;
    S.place(4, 12, 3, HALF_PI);
    S.giveBall(4);
    m.teams[0].ctrl = 4;
  }
  if (t >= 1 && t <= 132 && m.clock.limit > 0) {
    const before = m.clock.limit - m.clock.ticks;
    m.clock.ticks = Math.min(m.clock.limit, m.clock.ticks + 5);
    const after = m.clock.limit - m.clock.ticks;
    const crossed = Math.floor((before - 1) / 60) !== Math.floor((after - 1) / 60) && after > 0;
    if (crossed && Math.ceil(after / 60) <= 10) S.ev('clock', { kind: 'count', secondsLeft: Math.ceil(after / 60) });
  }
  if (t === 118) {
    const p = m.players[4];
    freeBall(m);
    touch(m, 4);
    b.shot = { by: 4, team: 0, kind: 'normal', charge: 0.6, perfect: false, over: false, speed: 22, onTarget: false, tick: m.simTick, after: 0, style: 'drive', knuckle: false, wobble: 0 };
    S.ev('kick', { by: 4, team: 0, kind: 'shot', foot: 'R', x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: 21, vy: 3, vz: 4, speed: 22, cls: 'kick_shot', mag: 0.6 });
    S.ev('shot', { by: 4, team: 0, kind: 'normal', charge: 0.6, perfect: false, over: false, speed: 22, x: r3(b.x), y: r3(b.y), z: r3(b.z), tx: F.halfLength, ty: 2, tz: 4, onTarget: false, dist: r3(Math.hypot(F.halfLength - b.x, 4 - b.z)) });
    p.rec.shots += 1; m.teams[0].stats.shots += 1;
    S.flyBall({ x: F.halfLength + 1.5, y: 1.2, z: 5.5 }, 30, 1);
  }
  if (t === 140) S.ev('edge', { by: 4, x: r3(F.halfLength - 1), y: 1.2, z: 5.2 });
  if (t === 148) S.ev('nearMiss', { by: 4, part: 'wide', dist: r3(5.5 - F.goal.halfWidth), x: r3(F.halfLength), y: 1.2, z: 5.5, cls: 'near_miss' });
  if (t === 133) {
    m.clock.ticks = m.clock.limit;
    S.ev('clock', { kind: 'zero', secondsLeft: 0 });
    S.ev('clock', { kind: 'buzzer', secondsLeft: 0 });
  }
  if (t > 133 && t <= 147) m.clock.buzzer = Math.min(B.match.buzzer.maxExtendTicks, m.clock.buzzer + 1);
  if (t === 150) {
    b.shot = null;
    m.period = 3;
    m.clock.limit = 0; m.clock.ticks = 0; m.clock.buzzer = 0; m.clock.running = true;
    m.golden.stage = 0; m.golden.ticks = 0;
    S.ev('golden', { stage: 0 });
  }
  if (t > 150) { m.golden.ticks += 60; m.clock.ticks += 1; }
  if (t === 165) { m.golden.stage = 1; S.ev('golden', { stage: 1 }); }
  if (t === 180) { m.golden.stage = 2; S.ev('golden', { stage: 2 }); }
  if (t === 195) {
    m.golden.stage = 3;
    S.ev('golden', { stage: 3 });
    for (const id of [0, 5]) {
      const gk = m.players[id];
      const side = gk.team === 0 ? -1 : 1;
      S.place(id, side * (F.halfLength + 0.8), F.goal.halfWidth + 1.2);
      setState(gk, 'out');
    }
  }
  if (t === 215) {
    freeBall(m);
    b.x = 0; b.y = B.match.stall.dropBallHeight; b.z = 0; b.tp = true;
    S.ev('dropBall', { x: 0, y: b.y, z: 0 });
    S.ev('whistle', { kind: 'drop' });
    S.flyBall({ x: 0, y: b.r, z: 0 }, 20, 0);
  }
}

function sceneEnd(S, t) {
  const m = S.m;
  if (t === 0) {
    S.reset();
    S.clockManual = true;
    m.clock.ticks = m.clock.limit - 60;
    freeBall(m);
    m.ball.x = 2; m.ball.y = m.ball.r; m.ball.z = 1;
  }
  if (t === 10) {
    m.clock.ticks = m.clock.limit;
    S.ev('whistle', { kind: 'half' });
    S.phase('halftime', { len: B.match.halftime.cardTicks });
    for (const p of m.players) p.ki = r3(Math.min(B.ki.max, p.ki + B.ki.halftimeBonus));
  }
  if (t === 80) {
    m.period = 2;
    m.clock.ticks = m.clock.limit - 60;
    S.phase('play');
  }
  if (t === 100) {
    m.clock.ticks = m.clock.limit;
    S.ev('whistle', { kind: 'full' });
    S.phase('fulltime', { len: B.match.fulltime.whistleTicks });
    const w = winnerOf(m.score);
    for (const p of m.players) {
      S.stop(p.id);
      setState(p, 'emote', w === -1 ? 'wait' : p.team === w ? 'victory' : 'lose', { lead: p.isCaptain }, 0);
    }
  }
  if (t === 200) {
    const winner = winnerOf(m.score);
    const mvp = pickMvp(m);
    m.result = { winner, score: m.score.slice(), golden: false, mvp, ticks: m.tick };
    S.ev('matchEnd', { winner, score: m.score.slice(), golden: false, judged: false, mvp });
    S.phase('ended');
  }
}

const SCENE_FN = {
  intro: sceneIntro, kickoff: sceneKickoff, move: sceneMove, pass: scenePass, shot: sceneShot, aerial: sceneAerial,
  combat: sceneCombat, gauge: sceneGauge, hazards: sceneHazards, goal: sceneGoal, clock: sceneClock, end: sceneEnd,
};
const SCENE_LEN = { intro: 120, kickoff: 120, move: 180, pass: 120, shot: 180, aerial: 120, combat: 300, gauge: 60, hazards: 300, goal: 300, clock: 240, end: 240 };

// ── createCarousel ───────────────────────────────────────────────────────────

/**
 * → Carousel { match, changed, next(), scene, scenes, t, jump(id), done }
 * opts = { loop: true, scenes: CAROUSEL_SCENES, seed: 1, special: null, home, away, pitch }
 */
export function createCarousel(opts = {}) {
  const base = { home: opts.home || BASE.home, away: opts.away || BASE.away, pitch: opts.pitch || BASE.pitch };
  if (base.away === base.home) base.away = nextTeamId(base.home);
  const seed = opts.seed ?? 1;
  const loop = opts.loop !== false;
  const scenes = opts.special ? [`special:${opts.special}`] : (opts.scenes || CAROUSEL_SCENES).slice();
  for (const id of scenes) {
    if (!SCENE_FN[id] && !(id.startsWith('special:') && specialForScene(id))) throw new Error('mockmatch: unknown carousel scene ' + id);
  }
  const car = {
    base,
    rng: makeRng(seed, 'mock'),
    match: createMockMatch({ ...base, seed }),
    changed: false,
    scenes,
    index: 0,
    t: -1,
    len: 0,
    lap: 0,
    done: false,
    world: null,
  };
  car.world = new World(car);
  if (scenes[0] === 'intro') {
    // 첫 next() 전의 그림도 첫 장면의 모습이게 (입장 줄)
    car.match.phase = 'intro';
    car.match.phaseLen = 120;
    introLineup(car.world);
    for (const p of car.match.players) p.tp = false;
  }

  function sceneLen(id) {
    if (SCENE_LEN[id]) return SCENE_LEN[id];
    const sp = specialForScene(id);
    return sp ? 0 : 1;   // 필살기 장면의 길이는 첫 틱에 계획을 세운 뒤 정한다
  }

  function ensureMatch(needs) {
    if (!needs) return;
    const m = car.match;
    if (m.cfg.home.id === needs.home && m.cfg.away.id === needs.away && m.cfg.pitch === needs.pitch) return;
    const next = createMockMatch({ ...needs, seed, phase: m.phase });
    next.tick = m.tick;
    next.simTick = m.simTick;
    next.cutinSeen = m.cutinSeen.slice();
    car.match = next;
    car.changed = true;
  }

  function enterScene(id) {
    car.rng = makeRng(seed + ':' + id, 'mock');
    if (id === 'intro') {
      if (car.match.tick > 0) forceFresh();     // 두 바퀴째부터는 점수 · 기록이 빈 새 경기로
    } else if (id === 'hazards') {
      ensureMatch({ home: car.match.cfg.home.id, away: car.match.cfg.away.id, pitch: HAZARD_PITCHES[0][1] });
    } else if (id.startsWith('special:')) {
      const sp = specialForScene(id);
      ensureMatch(specialNeeds(car, sp));
    }
  }

  function forceFresh() {
    const m = car.match;
    const next = createMockMatch({ ...base, seed, phase: m.phase });
    next.tick = m.tick;
    next.simTick = m.simTick;
    car.match = next;
    car.changed = true;
  }

  function runTick() {
    const id = car.scenes[car.index];
    const S = car.world;
    const frozen = S.beginTick();
    // 해저드 장면은 75틱마다 경기장을 바꾼다
    if (id === 'hazards' && car.t > 0 && car.t % 75 === 0) {
      const [, pitch] = HAZARD_PITCHES[Math.floor(car.t / 75)];
      const prevTick = car.match.tick, prevSim = car.match.simTick;
      ensureMatch({ home: car.match.cfg.home.id, away: car.match.cfg.away.id, pitch });
      if (car.changed) { car.match.tick = prevTick; car.match.simTick = prevSim; car.match.events = []; }
    }
    const fn = SCENE_FN[id];
    if (fn) fn(S, car.t);
    else sceneSpecial(S, car.t, specialForScene(id));
    if (car.t === 0 && !fn) car.len = id === 'special:ultimate' ? Math.max(360, S.plan ? S.plan.len : 0) : (S.plan ? S.plan.len : 200);
    if (!frozen) S.worldTick();
    S.endTick();
  }

  function next() {
    if (car.done) { car.changed = false; return; }
    car.changed = false;
    car.t += 1;
    if (car.t >= car.len && car.len > 0) {
      car.index += 1;
      car.t = 0;
      if (car.index >= car.scenes.length) {
        if (!loop) { car.done = true; car.t = car.len - 1; car.index = car.scenes.length - 1; return; }
        car.index = 0;
        car.lap += 1;
      }
    }
    if (car.t === 0) {
      const id = car.scenes[car.index];
      enterScene(id);
      car.len = sceneLen(id);
    }
    runTick();
  }

  function jump(id) {
    const i = car.scenes.indexOf(id);
    if (i < 0) throw new Error('mockmatch: unknown carousel scene ' + id);
    car.done = false;
    car.index = i;
    car.t = -1;
    car.len = 0;
    const before = car.match;
    next();
    car.changed = car.match !== before;
    return car.changed;
  }

  return {
    get match() { return car.match; },
    get changed() { return car.changed; },
    get scene() { return car.scenes[car.index]; },
    get scenes() { return car.scenes; },
    get t() { return Math.max(0, car.t); },
    get done() { return car.done; },
    get lap() { return car.lap; },
    next, jump,
  };
}

// ── checkMock ────────────────────────────────────────────────────────────────

/** → string[]. createMockMatch 와 회전목마 한 바퀴의 모든 틱을 tools/schema.mjs 로 검사한 오류 (비면 정상). */
export function checkMock(opts = {}) {
  const limit = opts.limit ?? 200;
  const out = [];
  const push = (msg) => { if (out.length < limit) out.push(msg); };
  try {
    for (const e of checkMatch(createMockMatch())) push('createMockMatch: ' + e);
    const car = createCarousel({ loop: false, seed: opts.seed ?? 1 });
    const seenEvents = new Set();
    const seenCls = new Set();
    const sceneTicks = {};
    let guard = 0;
    while (!car.done && guard++ < 20000) {
      car.next();
      if (car.done) break;
      const m = car.match;
      const where = `${car.scene}@${car.t}`;
      sceneTicks[car.scene] = (sceneTicks[car.scene] || 0) + 1;
      for (const e of checkMatch(m)) push(`${where}: ${e}`);
      for (const ev of m.events) {
        seenEvents.add(ev.type);
        if (ev.cls) seenCls.add(ev.cls);
        for (const e of checkEvent(ev, m)) push(`${where}: ${e}`);
      }
    }
    for (const type of EVENTS) if (!seenEvents.has(type)) push(`한 바퀴에 사건 ${type} 이 없음`);
    for (const cls of Object.keys(B.feel.classes)) if (!seenCls.has(cls)) push(`한 바퀴에 cls ${cls} 이 없음`);
    for (const id of CAROUSEL_SCENES) if (!sceneTicks[id]) push(`장면 ${id} 이 돌지 않음`);
    for (const [id, n] of Object.entries(sceneTicks)) {
      if (id.startsWith('special:') && id !== 'special:ultimate' && (n < 200 || n > 320)) push(`장면 ${id} 의 길이 ${n} 이 200–320 밖`);
    }
  } catch (err) {
    push('checkMock 예외: ' + (err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : String(err)));
  }
  return out;
}
