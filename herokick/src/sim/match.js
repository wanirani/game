// src/sim/match.js — 경기 만들기 · 직렬화 · 요약 (ARCHITECTURE 4장 · 8.1 · 8.3 · 8.7절).
//# allFunctionsCalledOnLoad
//
//   buildMatch(config, mods)   8.1절의 createMatch. 설정을 정규화하고 4장의 상태를 모두 채운다
//   normalizeConfig(config)    MatchConfig (모르는 칸 · 잘못된 값은 Error)
//   serialize / deserialize    JSON 그대로 (v 가 다르면 Error)
//   hashMatch(match)           8.3절 6번
//   summarize(match)           8.7절의 Summary
//
// sim-core 만 쓰는 값은 match.core 에 둔다(직렬화되는 평범한 객체). 렌더 · AI · 필살기는 읽지 않는다.

import {
  BALANCE, PITCH_DEFAULT, dataReady, getPitch, resolveTeam, resolveKits,
} from '../data/index.js';
import { DIFFICULTIES, DEVICES, RECV_ASSISTS, FLIGHT_SLOWS, FOE_STYLES } from '../data/enums.js';
import { getBall, hasBall, BALL_DEFAULT } from '../data/balls.js';
import { playerDefOf, validateLineup } from '../data/playerdef.js';
import { hashSeed, makeRng } from '../core/rng.js';
import { wire } from './events.js';
import { AB_MIND } from './ability.js';
import { emptyTimeRequests } from './time.js';
import { setState, makePlayer, makePlayerCore, kickoffSpot } from './players.js';
import { makeBall } from './physics.js';
import { realAll } from '../core/math.js';
import { initHazards } from './hazards.js';
import { phaseLength, pickMvp, mvpScore, updateHints } from './rules.js';
import { stateHash } from './debug.js';

export const STATE_VERSION = 1;

const OPT = BALANCE.modes.options;
const KI = BALANCE.ki;
// ball: 경기 공 id (FOOTBALL2 6.1 — 모르는 id 는 실패가 아니라 기본 공). controlScheme: 사람 단추를 푸는 방식 (부록 B.5 — 없으면 'classic')
const TOP_KEYS = ['home', 'away', 'pitch', 'halfSeconds', 'difficulty', 'seed', 'humans', 'mode', 'options', 'practice', 'headless', 'debug', 'ball', 'controlScheme'];
const OPT_KEYS = ['hazards', 'kiSpeed', 'kiStartFull', 'cutin', 'autoSwitch', 'golden', 'intro', 'replay', 'recvAssist', 'flightSlow', 'saveReplay', 'mySlot', 'drama', 'foeStyle', 'aiMix', 'stylePow', 'keeper'];
const PRACTICE_KEYS = ['infiniteKi', 'dummy', 'noClock', 'noGoal'];
const MODES = ['quick', 'cup', 'practice', 'demo', 'career', 'league', 'worldcup'];
const CUTINS = ['full', 'short', 'off'];
// 골 다시보기 설정 (FEEL F-12): 'off' 가 아니면 goal 단계가 BALANCE.match.goal.replayTicks 만큼 더 이어진다 (rules.goalReplayTicks, goal.replayTicks 사건 칸)
const REPLAYS = ['off', 'goal', 'goalSave'];
const AUTO_SWITCH = ['always', 'assist', 'off'];
// 옛 이름 · 뜻 이름도 받는다 (GAMEPLAY_SPEC §2.1): off = 수동, assist = 반자동, always = 자동
const AUTO_SWITCH_ALIAS = { on: 'always', auto: 'always', semi: 'assist', manual: 'off' };
const DUMMIES = ['still', 'defend', 'attack'];

// ── 설정 (8.1절) ───────────────────────────────────────────────────────────────

function fail(msg) {
  throw new Error(`sim: ${msg}`);
}

/** 모르는 칸이 있으면 던진다. 설정 검사일 뿐 상태 로직이 아니라 열쇠 순서는 결과에 영향이 없다. */
function onlyKeys(obj, allowed, where) {
  for (const k of Object.getOwnPropertyNames(obj)) if (!allowed.includes(k)) fail(`unknown ${where} key '${k}'`);
}

function isPlain(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function normSeed(seed) {
  if (seed === undefined) return 1;
  if (typeof seed === 'string') return hashSeed(seed);
  if (Number.isInteger(seed)) return seed >>> 0;
  return fail(`seed must be an integer or a string (${seed})`);
}

function normDifficulty(d) {
  if (d === undefined) return ['normal', 'normal'];
  const pair = Array.isArray(d) ? d : [d, d];
  if (pair.length !== 2 || !DIFFICULTIES.includes(pair[0]) || !DIFFICULTIES.includes(pair[1])) fail(`bad difficulty ${JSON.stringify(d)}`);
  return [pair[0], pair[1]];
}

function normHumans(humans) {
  if (humans === undefined) return [];
  if (!Array.isArray(humans) || humans.length > 2) fail('humans must be an array of at most 2');
  const out = [];
  for (const h of humans) {
    if (!isPlain(h)) fail('each human must be { team, device }');
    onlyKeys(h, ['team', 'device'], 'humans[]');
    if (h.team !== 0 && h.team !== 1) fail(`human team must be 0 or 1 (${h.team})`);
    if (out.some((o) => o.team === h.team)) fail(`two humans on team ${h.team}`);
    const device = h.device === undefined ? 'kb' : h.device;
    if (!DEVICES.includes(device)) fail(`unknown device '${device}'`);
    out.push({ team: h.team, device });
  }
  return out;
}

function pick(v, list, def, what) {
  if (v === undefined) return def;
  if (!list.includes(v)) fail(`bad ${what} '${v}'`);
  return v;
}

function bool(v, def, what) {
  if (v === undefined) return def;
  if (typeof v !== 'boolean') fail(`${what} must be a boolean`);
  return v;
}

/**
 * 골문 앞과 막판의 규칙 (balance_drama.js): 참(모두) · 거짓(하나도 없음) · 켤 토막의 목록. 정하지 않으면 보통 경기는 drama.on, 도전 모드(mySlot)는 drama.career 다.
 * 정해진 값을 cfg 에 남긴다: 저장했다가 다시 연 경기도 같은 규칙으로 이어지고, dramaOf 는 이 칸만 본다.
 */
function normDrama(v, career) {
  const D = BALANCE.drama;
  const d = v === undefined ? (career ? D.career : D.on) : v;
  if (typeof d === 'boolean') return d;
  if (!Array.isArray(d) || d.some((k) => typeof k !== 'string' || !D[k] || typeof D[k].on !== 'boolean')) fail(`bad options.drama ${JSON.stringify(d)}`);
  return d.slice();
}

function normOptions(o) {
  const src = o === undefined ? {} : o;
  if (!isPlain(src)) fail('options must be an object');
  onlyKeys(src, OPT_KEYS, 'options');
  let kiSpeed = src.kiSpeed === undefined ? 'normal' : src.kiSpeed;
  if (typeof kiSpeed === 'string') {
    if (kiSpeed !== 'normal' && kiSpeed !== 'fast') fail(`bad options.kiSpeed '${kiSpeed}'`);
    kiSpeed = OPT.kiSpeed[kiSpeed];
  } else if (!Number.isFinite(kiSpeed) || kiSpeed <= 0) fail('options.kiSpeed must be normal|fast');
  const auto = AUTO_SWITCH_ALIAS[src.autoSwitch] || src.autoSwitch;
  return {
    hazards: bool(src.hazards, OPT.hazards, 'options.hazards'),
    kiSpeed,
    kiStartFull: bool(src.kiStartFull, OPT.kiStartFull, 'options.kiStartFull'),
    cutin: pick(src.cutin, CUTINS, OPT.cutin, 'options.cutin'),
    autoSwitch: pick(auto, AUTO_SWITCH, OPT.autoSwitch === 'on' ? 'always' : OPT.autoSwitch, 'options.autoSwitch'),
    golden: bool(src.golden, true, 'options.golden'),
    intro: bool(src.intro, true, 'options.intro'),
    ...(src.mySlot === undefined ? null : { mySlot: Number.isInteger(src.mySlot) && src.mySlot >= 0 && src.mySlot < 5 ? src.mySlot : fail(`bad options.mySlot '${src.mySlot}'`) }),   // 도전 모드: 홈 팀에서 내 선수의 칸
    replay: pick(src.replay, REPLAYS, 'goal', 'options.replay'),
    saveReplay: bool(src.saveReplay, false, 'options.saveReplay'),   // 슈퍼세이브 뒤의 다시 보기 창 (specials/saveview.js) — 그림이 틀 수 있을 때만 켠다
    recvAssist: pick(src.recvAssist, RECV_ASSISTS, OPT.recvAssist, 'options.recvAssist'),   // 받기 도움 (PLAY3 2.1)
    flightSlow: pick(src.flightSlow, FLIGHT_SLOWS, OPT.flightSlow, 'options.flightSlow'),   // 필살 슛 비행 길이 (PLAY3 2.7)
    drama: normDrama(src.drama, src.mySlot !== undefined),
    ...(FOE_STYLES.includes(src.foeStyle) ? { foeStyle: src.foeStyle } : null),       // 컴퓨터 팀의 색깔 (POLISH_SPEC 3.5). 모르는 이름은 색깔이 없는 것과 같다
    ...normMix(src),
    ...(bool(src.keeper, false, 'options.keeper') ? { keeper: true } : null),         // 골키퍼를 내 손으로 (GROW_SPEC 5장). 거짓이면 칸이 없다
  };
}

/** 섞은 세기 aiMix [동료, 상대의 전반, 상대의 후반] 과 색깔의 세기 stylePow (docs/TOP_SPEC.md 6.1 · 6.2). 틀린 값, 아무것도 바꾸지 않는 값(모두 0, 1)은 칸이 없는 것과 같다 */
function normMix(src) {
  const M = src.aiMix, W = src.stylePow;
  return {
    ...(Array.isArray(M) && M.length === 3 && M.every((x) => Number.isFinite(x) && x >= 0 && x <= 1 && Math.abs(x * 20 - Math.round(x * 20)) < 1e-6) && M.some((x) => x > 0) ? { aiMix: M.map((x) => Math.round(x * 20) / 20) } : null),
    ...(Number.isFinite(W) && W > 0 && W <= 2 && W !== 1 && FOE_STYLES.includes(src.foeStyle) ? { stylePow: W } : null),
  };
}

function normPractice(p) {
  if (p === undefined || p === null) return null;
  if (!isPlain(p)) fail('practice must be an object or null');
  onlyKeys(p, PRACTICE_KEYS, 'practice');
  return {
    infiniteKi: bool(p.infiniteKi, BALANCE.modes.practice.infiniteKiDefault, 'practice.infiniteKi'),
    dummy: p.dummy === undefined || p.dummy === null ? null : pick(p.dummy, DUMMIES, null, 'practice.dummy'),
    noClock: bool(p.noClock, false, 'practice.noClock'),
    ...(bool(p.noGoal, false, 'practice.noGoal') ? { noGoal: true } : null),          // 훈련장: 골망의 공이 골 단계를 열지 않는다 (GROW_SPEC 4.8)
  };
}

/** 8.1절의 정규화. home · away 는 ResolvedTeam(얼린 데이터), halfTicks, difficulty 길이 2, seed 32비트, kiSpeed 숫자. */
export function normalizeConfig(config) {
  if (!isPlain(config)) fail('createMatch(config) needs an object');
  onlyKeys(config, TOP_KEYS, 'config');
  if (config.home === undefined || config.away === undefined) fail('config.home and config.away are required');
  for (const side of ['home', 'away']) {
    const list = isPlain(config[side]) ? config[side].lineup : null;
    if (!Array.isArray(list) || list.every((m) => typeof m === 'string')) continue;
    const v = validateLineup(list);
    if (!v.ok) fail(`config.${side} ${v.errors.slice(0, 3).join(' / ')}`);
  }
  const home = resolveTeam(config.home);
  const away = resolveTeam(config.away);
  const pitch = config.pitch === undefined ? PITCH_DEFAULT : config.pitch;
  if (typeof pitch !== 'string') fail('pitch must be a pitch id');
  getPitch(pitch);
  const halfSeconds = config.halfSeconds === undefined ? BALANCE.match.halfSeconds : config.halfSeconds;
  if (!Number.isFinite(halfSeconds) || halfSeconds < 10 || halfSeconds > 600) fail(`halfSeconds must be 10..600 (${halfSeconds})`);
  return {
    home, away, pitch,
    halfSeconds,
    halfTicks: Math.round(halfSeconds * 60),
    difficulty: normDifficulty(config.difficulty),
    seed: normSeed(config.seed),
    humans: normHumans(config.humans),
    mode: pick(config.mode, MODES, 'quick', 'mode'),
    options: normOptions(config.options),
    practice: normPractice(config.practice),
    headless: bool(config.headless, false, 'headless'),
    debug: bool(config.debug, false, 'debug'),
    ball: hasBall(config.ball) ? config.ball : BALL_DEFAULT,
    controlScheme: pick(config.controlScheme === null ? undefined : config.controlScheme, BALANCE.input.schemes, 'classic', 'controlScheme'),
  };
}

// ── 상태 만들기 (4장) ──────────────────────────────────────────────────────────

function emptyStats() {
  return { goals: 0, shots: 0, onTarget: 0, passes: 0, passesDone: 0, steals: 0, hits: 0, knockdowns: 0, specials: 0, saves: 0, perfectDodges: 0, clashWins: 0, possessionTicks: 0 };
}

const SP_KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];
/** 도전 모드의 기술이나 단계가 오른 필살기를 가진 선수가 있는 경기인가 (SHOP_SPEC 9.1). 거짓이면 core · core.pl · p.d 에 새 칸이 하나도 생기지 않는다 */
function anyAbility(cfg) {
  for (const T of [cfg.home, cfg.away]) for (const s of T.slots) {
    const d = s.def;
    if (d && ((d.abil && d.abil.length) || (d.abilHand && d.abilHand.length) || (d.kind !== 'hero' && d.spPow && SP_KINDS.some((k) => d.spPow[k] > 0)))) return true;
  }
  return false;
}

/** 능력치로 셈한 몸(def.body)을 가진 선수가 있는 경기인가 (GROW_SPEC 10.1). 거짓이면 core.own 도 p.d.own 도 없다 */
const anyBody = (cfg) => [cfg.home, cfg.away].some((T) => T.slots.some((s) => s.def && s.def.body));

/** 상대 팀: 사람이 없는 팀. 사람이 없는 경기(재는 도구)는 1번 팀, 두 사람의 경기는 없다(-1). */
function foeTeam(cfg) {
  if (cfg.humans.length > 1) return -1;
  return cfg.humans.length ? 1 - cfg.humans[0].team : 1;
}
/** 색깔을 입는 팀 (POLISH_SPEC 3.5): 색깔이 있는 경기의 상대 팀 */
function styledTeam(cfg) { return cfg.options.foeStyle ? foeTeam(cfg) : -1; }

const rowOf = (id) => JSON.parse(JSON.stringify(BALANCE.ai.difficulty[id]));
const whole = (key, v) => (BALANCE.ai.mix.whole.includes(key) ? Math.round(v) + 0 : v);       // + 0: -0 을 0 으로

/** 줄의 사본을 어려움 쪽으로 몫 k 만큼 옮긴다 (docs/TOP_SPEC.md 6.1). 1 이면 그 칸이 어려움의 값과 똑같다 */
function mixRow(row, k) {
  const X = BALANCE.ai.mix;
  if (k > 0) mergeRow(row, BALANCE.ai.difficulty[X.to], (a, b, key) => (typeof b !== 'number' || a === b || X.keep.includes(key) ? a : k === 1 ? b : whole(key, a + (b - a) * k)));
  return row;
}

/**
 * 한 반의 난이도 줄 둘 (팀마다의 사본): 섞기 → 색깔 → 상한의 차례. half 1 전반 · 2 후반과 골든골. 섞는 것은 '보통' 줄뿐이다: '쉬움' 을 고른 경기의 상대는 그대로 쉽다
 */
function rowsOf(cfg, half) {
  const M = cfg.options.aiMix, foe = foeTeam(cfg), styled = styledTeam(cfg);
  return cfg.difficulty.map((d, t) => withStyle(mixRow(rowOf(d), M && foe >= 0 && d === BALANCE.ai.mix.from ? M[t === foe ? half : 0] : 0), t === styled ? cfg.options.foeStyle : null, cfg.options.stylePow));
}

/** 섞은 경기에만 있는 칸: 후반의 줄(rules.js 가 하프 타임에 바꿔 끼운다)과 사람 팀 동료의 줄(ai/util.diffOf 와 그 이웃 둘. 없으면 '보통'). 섞지 않는 경기에는 칸도 없다 */
function mixCore(cfg) {
  const M = cfg.options.aiMix;
  if (!M || foeTeam(cfg) < 0) return null;
  return { lateRow: rowsOf(cfg, 2), mateRow: M[0] > 0 && cfg.humans.length ? mixRow(rowOf(BALANCE.ai.mix.from), M[0]) : null };
}

/**
 * 난이도 줄의 사본에 색깔(BALANCE.ai.style)을 합친다. 안의 칸(finish)은 안에서 합치므로 표에 없는 칸은 그대로 남는다. 색깔마다 센 점 하나와 빈틈 하나가 있다:
 * press 들이대기 | 뒤가 빈다 · counter 잠그고 역습 | 가까이에서만 찬다 · short 짧은 패스 | 주먹이 약하다 · long 먼 슛 | 앞이 막혀도 차서 몸에 맞는다 · body 몸싸움 | 피하지 못한다 · trick 재주꾼 | 패스가 샌다.
 * play = 줄에 없는 버릇. 줄의 값만으로는 역습 · 짧은 패스 · 먼 슛이 200경기를 모아도 보이지 않았다 (패스 길이 +0%, 먼 슛 −15%).
 *   hunt 공이 팀에서 본 x > hunt 에 있으면(0 = 상대가 제 진영에서 공을 잡으면) 둘째도 달려든다 · sit/sitX 공이 팀에서 본 x > sitX 에 있으면 달려들지 않고 sit m 물러서서 기다린다
 *   direct 공을 딴 뒤 directFor 틱 동안 앞으로 주는 패스의 덤 (그동안 공격수 둘이 마지막 수비 뒤로 달리고, 모는 선수도 2.6 m 만 비면 달린다)
 *   passNear passRef m 보다 가까운 동료의 덤(5 m 멀어질 때마다 같은 만큼 감점) · support 받아 주는 동료가 서는 거리 [가까이, 멀리] m
 *   far 12 m 넘는 슛의 덤(문턱도 그만큼 낮다) · dribble 모는 값의 덤
 * pow = 색깔의 세기 (docs/TOP_SPEC.md 6.2): 색깔이 바꾼 만큼에 곱한다. 버릇(play)은 문턱이라 곱하지 않고, 상한은 마지막에 건다
 */
function withStyle(row, id, pow = 1) {
  const S = id ? BALANCE.ai.style[id] : null;
  if (!S) return row;
  const was = pow === 1 ? null : JSON.parse(JSON.stringify({ ...row, only: BALANCE.ai.finishOnly }));
  row.only = { ...BALANCE.ai.finishOnly };                     // 사람이 없는 경기(재는 도구)의 마무리에도 같은 색깔이 보이게 (ai/field.js finishOf)
  for (const w of ['set', 'mul', 'add']) if (S[w] && S[w].finish) mergeRow(row.only, S[w].finish, w === 'set' ? (a, b) => b : w === 'mul' ? (a, b) => a * b : (a, b) => a + b);
  mergeRow(row, S.set, (a, b) => b);
  mergeRow(row, S.mul, (a, b) => a * b);
  mergeRow(row, S.add, (a, b) => a + b);
  if (was) mergeRow(row, was, (b, a, key) => (typeof a !== 'number' || a === b ? b : whole(key, a + (b - a) * pow)));      // 줄 = 앞 + (뒤 - 앞) × pow
  if (S.play) row.play = JSON.parse(JSON.stringify(S.play));                        // 표에 없던 버릇 (field.js · team.js 가 있을 때만 읽는다)
  const C = BALANCE.ai.styleCap;
  for (const k of Object.keys(C)) row[k] = Math.max(C[k][0], Math.min(C[k][1], row[k]));
  return row;
}
function mergeRow(row, part, f) {
  if (!part) return;
  for (const k of Object.keys(part)) {
    if (typeof part[k] === 'object') mergeRow(row[k], part[k], f);
    else row[k] = f(row[k], part[k], k);
  }
}

/** sim-core 만 쓰는 칸 (매 경기 새로). */
function makeCore(cfg) {
  const pl = [];
  const ab = anyAbility(cfg);
  for (let i = 0; i < 10; i++) pl.push(makePlayerCore(ab));
  return {
    pl,
    req: emptyTimeRequests(),
    setupDone: false,
    playTick: 0,
    goals: [], spWins: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], kickBy: -1, kickFoot: null, kickOne: false,   // 경기 요약의 골 기록 (S-14). 판정에는 쓰지 않는다
    lastSec: -1,
    assist: { from: -1, team: -1, at: -1 },
    lastOwner: -1,
    touch: 0, touchPush: 0, touchN: 0, gather: 0, lost: 0, recv: 0, recvHeavy: false, recvDx: 0, recvDz: 0,   // 드리블 터치 (physics.js dribble): 지난 틱 · 계획한 주기 · 터치 수 · 모으는 틱 · 놓침
    jostleCd: 0,
    ventHit: { mask: 0, ball: false },
    gust: null, tide: null,
    gkReq: [null, null],
    chord: [null, null],
    hprev: [0, 0],
    eatS: [false, false],     // 사람 i 의 S 를 타이밍 버튼이 먹었다 — 뗄 때까지 조종 선수에게 넘기지 않는다 (input.js)
    skipCine: false,
    dbg: [],
    dbgHits: [],
    dbgSpecial: null,
    dbgSave: -1,
    superSave: null, // 마지막 슈퍼세이브 { gk, tick, simTick } (specials/saveview.js 가 다시 보기 창을 열고 비운다)
    // 이 경기 공의 물리 성격 (FOOTBALL2 6.1 · 6.2): cfg.ball 의 phys 를 경기 시작 때 한 번 담는다. physics.js 가 읽는다 (envOf · massScale).
    // 상태라 얼리지 않은 복사본 (직렬화 · 되감기에 그대로 — 명세의 Object.freeze 대신 0단계 계약대로)
    ballPhys: { ...getBall(cfg.ball).phys },
    // 처음 쓰일 때 붙던 칸 (미리 두어야 경기 중에 모양이 바뀌지 않는다): 슛 연출(keeper.shotFx) · 받기 앞 터치(physics.js) · 드러난 공의 틱(combat.js) · 단추 기록(input.js)
    shotFx: null, recvFt: 0, expT: 0, hx: null,
    // POLISH_SPEC 9.3 (0 · −1 은 없음. 칸이 없는 옛 경기도 그렇게 읽는다). diffRow 는 팀마다의 난이도 줄의 사본(경기의 상태에는 데이터 객체를 담지 않는다. 색깔은 이 사본에만 더한다), alive · story 는 drama.watchDrama 만 적는다
    diffRow: rowsOf(cfg, 1),
    ...mixCore(cfg),
    alive: 0,
    story: { how: '', team: -1, tick: -9999, gk: -1 },
    ...(ab ? { ab: true, abSlowAt: -999 } : null),       // 기술의 느린 장면을 마지막으로 건 simTick (ability.js)
    ...(anyBody(cfg) ? { own: true } : null),            // 열 명의 p.d 에 own 칸이 있다: 내 선수의 숫자 | null (players.js derived)
    ...(cfg.options.keeper && cfg.humans.length ? { mineGK: true, gate: { turn: 0, warn: -1, warnK: 0, ring: 0, x: 0, y: 0, z: 0, k: 1, say: '', sayAt: -1 } } : null),        // 골문의 순간에 골키퍼를 넘겨받는 경기. gate 는 human_gk.js 가 적고 HUD 가 읽는다
  };
}

function captainIndex(resolved) {
  if (resolved.captain === null) return -1;
  for (let i = 0; i < 5; i++) { const s = resolved.slots[i]; if ((s.def ? s.def.id : s.heroId) === resolved.captain) return i; }
  return -1;
}

function makeTeam(cfg, t, resolved, colors) {
  const ci = captainIndex(resolved);
  const humanIdx = cfg.humans.findIndex((h) => h.team === t);
  return {
    id: resolved.id, name: resolved.name, short: resolved.short,
    colors: { primary: colors.primary, secondary: colors.secondary, accent: colors.accent, ...(colors.keeper ? { keeper: colors.keeper } : null) },
    dir: t === 0 ? 1 : -1,
    captain: ci >= 0 ? t * 5 + ci : -1,
    ultimate: ci >= 0 ? resolved.ultimate || null : null,
    human: humanIdx,
    ctrl: humanIdx >= 0 ? t * 5 + (t === 0 && cfg.options.mySlot > 0 ? cfg.options.mySlot : 2) : -1,
    switchCd: 0, autoSwitchCd: 0,
    // 전환 (switching.js): 버튼의 얼린 순서 · 마지막 누름 틱 · 다음 평가 틱 · 자동 전환 쿨다운 · 공 가진 채 넘긴 선수 잠금 · 1순위 미리 보기 · 방금 떠난 선수
    swOrder: [], swAt: -999, swNext: 0, swCd: 0, lockCarrier: -1, swBest: -1, swPrev: -1, swPrevAt: -999, swReq: 0, swPass: null, swHoldUntil: -999,
    ...(t === 0 && (cfg.options.mySlot > 0 || cfg.options.keeper) ? { swTap: -999 } : null),       // 전환 단추를 마지막으로 누른 틱: 두 번 누르면 내 선수로 (도전 모드)
    hint: null,
    hasBall: false, lastHadBall: false,
    stats: emptyStats(),
    ai: {},
  };
}

function startKi(cfg, p) {
  if (cfg.options.kiStartFull || (cfg.practice && cfg.practice.infiniteKi)) return KI.max;
  return p.isCaptain ? KI.startCaptain : KI.start;
}

function placeAtKickoff(match, p) {
  const s = kickoffSpot(match, p);
  p.x = s.x; p.z = s.z; p.y = 0; p.yaw = s.yaw;
  p.px = p.x; p.py = 0; p.pz = p.z; p.pyaw = p.yaw;
}

// 소수가 될 칸 (core/math.js 의 real). 값은 그대로이고 엔진이 보는 모양만 굳는다: 첫 점프 · 첫 느린 화면에서 빠른 코드가 버려지지 않게
const REAL = {
  clock: 'ticks', time: 'scale vis heavySlowCd',
  ball: 'x y z vx vy vz wx wy wz px py pz ts exposed noTouch wobT settle',
  'players.*': 'x y z vx vy vz px py pz yaw pyaw speed moveX moveZ stride cutback stateTick ts invuln poise poiseDelay chainExpire comboExpire counter burst cdDodge cdSpin ki stamina staminaDelay reacq aimX aimZ',
  'players.*.d': 'powerScale passMax throughLead build mass poiseMax shotMax trapMax catchSpeed',
  'players.*.cmd': 'mx mz',
  'players.*.ai': 'aimZ ptx ptz seen sz sy st jit',
  core: 'touch gather lost recv recvDx recvDz jostleCd recvFt expT',
  'core.pl.*': 'tvx tvz tyaw turn assist slowT outZ aerX aerZ otA otB beatenT slideLock slow2T slow2 beatCd protF lkX lkZ rvX rvZ rvTX rvTZ',
  'teams.*.hint': 'rvX rvZ dDist', 'teams.*.ai': 'supX supZ s2X s2Z runZ jNx jNz jFx jFz jEx jEz',
};

const REAL_AB = { 'core.pl.*': 'abCd' };
const REAL_GATE = { 'core.gate': 'warnK x y z k' };
const REAL_OWN = { 'players.*.d.own': 'drain regen ballRun guard acc accMul spin heavy passMul duel jump headV headE reach back push stag' };

/** 8.1절. mods = { ai, specials } (18.2절의 주입). */
export function buildMatch(config, mods) {
  if (!dataReady()) fail('loadData() first');
  const cfg = normalizeConfig(config);
  const kits = resolveKits(cfg.home, cfg.away);
  const intro = !cfg.headless && cfg.options.intro;
  const match = {
    v: STATE_VERSION,
    cfg,
    tick: 0, simTick: 0,
    phase: intro ? 'intro' : 'kickoff', phaseTick: 0, phaseLen: -1,
    period: 1,
    clock: { ticks: 0, limit: cfg.halfTicks, running: false, buzzer: 0, last: -1, lastUsed: false, buzzed: false },      // last 마지막 공격의 팀 | −1 · lastUsed 이 반에 이미 썼나 · buzzed 버저 사건을 냈나 (POLISH_SPEC 3.1)
    score: [0, 0],
    kickoffTeam: 0,
    teams: [makeTeam(cfg, 0, cfg.home, kits[0]), makeTeam(cfg, 1, cfg.away, kits[1])],
    players: [],
    ball: makeBall(),
    ents: [], entSeq: 1,
    hazards: [],
    time: { hitStop: 0, scale: 1, vis: 1, slows: [], heavySlowCd: 0 },
    cine: null, cineQ: [], cutinSeen: [],
    prompt: null, clash: null,
    golden: { ticks: 0, stage: 0, judged: false, winner: -1 },
    goal: null, protect: null, result: null,
    rng: { sim: makeRng(cfg.seed, 'sim'), ai: makeRng(cfg.seed, 'ai'), cos: makeRng(cfg.seed, 'cos') },
    events: [],
    core: makeCore(cfg),
  };
  match.phaseLen = phaseLength(match, match.phase);
  for (let t = 0; t < 2; t++) {
    const resolved = t === 0 ? cfg.home : cfg.away;
    const T = match.teams[t];
    for (let i = 0; i < 5; i++) {
      const slot = resolved.slots[i];
      const id = t * 5 + i;
      const p = makePlayer(match, t, i, slot, slot.heroId, T.captain === id, T.ultimate);
      p.ki = startKi(cfg, p);
      if (T.ctrl === id) p.ctrl = T.human;
      match.players.push(p);
    }
  }
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    placeAtKickoff(match, p);
    match.core.pl[p.id].tyaw = p.yaw;
    if (intro) setState(match, p, 'emote', { sub: 'intro', act: { lead: p.isCaptain } });
    else p.scripted = true;
  }
  match.hazards = initHazards(match);
  wire(match, mods);
  mods.ai.initAI(match);
  if (match.core.ab) for (const p of match.players) if (p.ai) Object.assign(p.ai, AB_MIND);
  mods.specials.initSpecials(match);
  updateHints(match);
  match.events = [];
  realAll(match, REAL);
  if (match.core.ab) realAll(match, REAL_AB);
  if (match.core.own) realAll(match, REAL_OWN);
  if (match.core.mineGK) realAll(match, REAL_GATE);
  return match;
}

// ── 직렬화 · 해시 · 요약 ────────────────────────────────────────────────────────

export function serialize(match) {
  return JSON.stringify(match);
}

export function deserialize(json) {
  const m = typeof json === 'string' ? JSON.parse(json) : JSON.parse(JSON.stringify(json));
  if (!isPlain(m) || m.v !== STATE_VERSION) fail(`state version ${m && m.v} is not ${STATE_VERSION}`);
  return m;
}

export function hashMatch(match) {
  return stateHash(match);
}

function teamSummary(T, total) {
  const s = { ...T.stats };
  s.possession = total > 0 ? T.stats.possessionTicks / total : 0.5;
  return s;
}

/** 8.7절의 Summary. 경기 중에도 부를 수 있다(그때의 값). */
export function summarize(match) {
  const r = match.result;
  const s = match.score;
  const winner = r ? r.winner : s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1;
  const total = match.teams[0].stats.possessionTicks + match.teams[1].stats.possessionTicks;
  const side = (T) => ({ id: T.id, name: T.name, short: T.short });
  return {
    home: side(match.teams[0]), away: side(match.teams[1]),
    pitch: match.cfg.pitch, seed: match.cfg.seed, ball: match.cfg.ball,
    score: [s[0], s[1]], winner, golden: r ? r.golden : match.period === 3, judged: !!(r && r.judged), ticks: r ? r.ticks : match.tick,
    teams: [teamSummary(match.teams[0], total), teamSummary(match.teams[1], total)],
    players: match.players.map((p) => ({
      id: p.id, heroId: p.heroId, ...(p.heroId === null ? { def: playerDefOf(match, p) } : null), team: p.team, rec: { ...p.rec, spWins: match.core.spWins[p.id] },
      mvp: mvpScore(p.rec),
    })),
    goals: match.core.goals.map((g) => ({ ...g })),
    mvp: r ? r.mvp : pickMvp(match, winner),
  };
}
