// src/gfx/fx/feel.js — 타격감 다리 (ARCHITECTURE 12.4 · 9.9절, GDD 13장, FEEL_SPEC 1.3 · F-01 · F-03 · F-07 · F-15 · F-25 · F-27).
//# allFunctionsCalledOnLoad
// cls 가 붙은 사건마다 BALANCE.feel.classes[cls] 의 조리표 한 줄을 읽어 흔들림 · 줌 펀치 · 카메라 킥 · 번쩍임 · 진동 · 불꽃 · 의성어를 낸다.
// 히트스톱 · 슬로모션은 시뮬레이션이 이미 걸었고(아무것도 하지 않는다), 소리는 audio 가 같은 사건에서 스스로 낸다.
//
// 두 갈래로 낸다:
//   대상별 반응 (공 · 맞은 쪽 번쩍임, 불꽃 · 고리, 맞은 쪽 떨림) — 사건마다 바로.
//   화면 전체 반응 (흔들림 · 줌 · 킥 · 화면 번쩍임 · 진동 · 의성어) — 한 틱에 가장 높은 등급 하나만 (1.3절 공통 규칙).
//     사건이 오는 동안 가장 센 것을 모아 두었다가 Fx.sync 가 flush() 로 한 번 낸다 (카메라보다 먼저 — 같은 프레임에 보인다).
// 같은 등급 안의 단계: 슛 5단계 = classes.kick_shot.bands[kick.band], 필살 발동 = special_release.kinds, A 슛 선방 = strong.
// 크기 하한 (F-27): 불꽃 · 고리 · 반짝은 화면에서 feel.sizeFloorPx[tier] 보다 작게 보이지 않는다 (먼 시점 · 중계 시점에서도 읽힌다).

import { BALANCE } from '../../data/index.js';
import { specialColors } from './elements.js';
import { haptic } from './haptics.js';
import { createAbilityFx } from './abilityfx.js';

export { specialColors };

const FEEL = BALANCE.feel;
// shot_through 는 사건의 등급이 아니라 그림만의 줄이다 (사건의 cls 는 body_block — 정지는 sim 이 그 줄로 건다)
// picture = 그림에만 있는 등급 (서서 뺏기 · 몸에 걸린 슬라이딩 · 수비 필살기의 결과): 정지와 소리는 사건의 cls 를 따르고 여기는 화면 · 진동 · 글자의 크기만
const CLASSES = { ...FEEL.classes, ...(FEEL.shotThrough ? { shot_through: FEEL.shotThrough } : {}), ...(FEEL.picture || {}) };
const DEF_SOUND = Object.freeze({ steal: 'ono.medium', block: 'ono.slide_body', down: 'ono.heavy', stun: 'ono.def_stun' });      // 수비 필살기가 맞은 자리의 소리 글자 (묶기는 소리가 없다)
const WORD_SIZE = FEEL.wordSize || {};
const SPARK = FEEL.spark;
const WHITE = '#FFFFFF';
const MAX_TEXTS = 2;                      // 한 화면의 글자
const TICK = 1 / BALANCE.tickRate;
const REF_PX_PER_M = FEEL.shakeRefPxPerM > 0 ? FEEL.shakeRefPxPerM : 45;
const TIER_RANK = Object.freeze({ C: 0, B: 1, A: 2, S: 3 });
const GOAL_STAR_BACK = 1.2;             // m
const FLOOR_PX = FEEL.sizeFloorPx || { C: 16, B: 24, A: 48, S: 96 };
const MAX_FLOOR_SCALE = 3;                // 크기 하한으로 키우는 배율의 위 끝 (아주 먼 타격이 화면을 덮지 않게)

/** 의성어 순위: feel.popupFrom 의 순위부터 뜬다. 여기 없는 등급은 의성어가 없다 */
export const ONO_RANK = Object.freeze({
  light: 1, medium: 2, heavy: 3, counter: 4, kick_perfect: 4, post: 3,
  defense_result: 6, dribble_hit: 3, steal_strike: 3, tackle_clean: 3, tackle_perfect: 3, slide_body: 3, body_block: 3, kick_shot: 3,
  special_hit: 5, special_release: 5, clash: 6,
  // 큰 순간의 말 (v2 — F-08 · F-09 · F-13): 선방 · 아까운 슛 · 공중 마무리
  gk_catch: 3, gk_parry: 3, gk_block: 3, near_miss: 3, overhead: 4, header_shot: 3, volley: 3, shot_through: 4,
});

/** 등급 → 글자 열쇠 (ono.<cls> 와 다를 때만). 공중 슛은 kind 로 갈린다 — 그냥 헤딩슛 · 발리는 말이 없다 (B 등급) */
const DRIBBLE_ARCH = Object.freeze({ dash: 1, whirl: 1, blink: 1, ride: 1 });      // 돌파 필살기에 맞은 상대 (hit 사건의 kind = 원형)
const SAVE_CLS = Object.freeze({ gk_catch: true, gk_parry: true, gk_block: true });
const AERIAL_WORD = Object.freeze({ overhead: 'ono.overhead', diving: 'ono.diving', scissor: 'ono.scissor' });
const BLOCK_WORD_SPEED = 17;              // 이보다 빠른 공이 몸에 맞으면 '퍽!' (sim 의 ball.body.blockStaggerSpeed 와 같다)
const SAVE_WORD_SPEED = 13;               // 이보다 느린 공을 주운 것은 선방이라 부르지 않는다 (m/s)

/** 등급 → 불꽃 묶음 (Fx 의 프리셋 이름). 9.9절의 24 등급 + 0단계 계약의 새 등급 7 */
export const FEEL_FX = Object.freeze({
  light: 'hit_light',
  medium: 'hit_medium',
  heavy: 'hit_heavy',
  counter: 'hit_counter',
  special_hit: 'hit_special',
  dribble_hit: 'hit_medium',
  steal_strike: 'hit_medium',
  slide_body: 'hit_medium',
  kick_pass: 'kick_soft',
  kick_shot: 'kick_hard',
  kick_perfect: 'kick_perfect',
  volley: 'kick_volley',
  header: 'header',
  trap: 'trap',
  steal: 'steal',
  body_block: 'block',
  shot_through: 'shot_through',
  post: 'metal',
  fence: 'fence',
  bounce: 'bounce',
  gk_catch: 'glove',
  gk_parry: 'parry',
  knockdown: 'dust_big',
  perfect_dodge: 'dodge_flash',
  special_release: 'release',
  clash: 'clash',
  goal: 'goal_burst',
  hazard: 'hazard_burst',
  kick_clear: 'kick_clear',
  overhead: 'kick_overhead',
  header_shot: 'header_shot',
  steal_light: 'steal_light',
  tackle_clean: 'tackle_clean',
  tackle_perfect: 'tackle_perfect',
  line_clear: 'line_clear',
  trap_press: 'trap_press',
  gk_block: 'gk_block',
  near_miss: 'near_miss',
});

/** 슛 단계 → 불꽃 묶음 (shotfx.js). perfect 는 kick_perfect 등급이 맡는다 */
/** 다이빙 뒤 이만큼의 틱 안에 막은 것이 '몸을 던진 선방'이다 */
const SAVE_DIVE_TICKS = 60;
/** 같은 그림이 다시 나오기까지의 틱 (POLISH_SPEC 4.2) */
const LIMIT = Object.freeze({ line: 600, press: 240, barge: 180 });
/** 어깨로 밀어 공을 떨어뜨린 순간 (POLISH_SPEC 4.4): 카메라는 아무 쪽으로 떠는 대신 미는 쪽으로 밀린다 { kick px, shakePx 이보다 크게 떨지 않는다 } */
const BARGE = Object.freeze({ kick: 7, shakePx: 8 });

export const BAND_FX = Object.freeze({ tap: 'shot_tap', half: 'shot_half', full: 'shot_full', over: 'shot_over' });

/** 의성어의 색 (없으면 기본 금빛 종이색) */
const ONO_COLOR = Object.freeze({ kick_perfect: '#FFD23C', post: '#E8F4FF', counter: '#FF6A4A', gk_catch: '#DFF6FF', gk_parry: '#DFF6FF', gk_block: '#DFF6FF', near_miss: '#F3E9D2', overhead: '#FFD23C', shot_through: '#FFD23C' });

/** 불꽃 묶음의 대략 크기(m, scale 1) — 크기 하한을 잴 때 쓴다 */
/**
 * 한 접촉에 불꽃은 하나 (rank 가 높은 것). 뺏는 순간에는 hit · tackle · steal 이 같은 틱 같은 자리에서 오고, 더하기로 섞이는 불꽃이 다섯까지 겹치면
 * 멈춘 화면이 두 사람 대신 흰 공이 된다. 여기 없는 등급(슛 · 선방 · 필살기 발동)은 그대로 낸다. 진 쪽은 팀 색 고리만 남긴다
 */
const SPARK_RANK = Object.freeze({ light: 1, steal: 1, steal_light: 1, medium: 2, slide_body: 3, dribble_hit: 3, tackle_clean: 4, tackle_perfect: 4, steal_strike: 3, heavy: 4, counter: 5, special_hit: 5 });
const SPARK_NEAR = 2.2;                   // 이 거리(m) 안이면 같은 접촉
const NOMINAL_M = Object.freeze({
  steal_strike: 0.9, slide_body: 0.9, dribble_hit: 0.9,
  kick_pass: 0.5, trap: 0.45, bounce: 0.5, fence: 0.6, header: 0.7, steal_light: 0.5, kick_clear: 0.6, knockdown: 1.8,
  gk_catch: 1.0, gk_parry: 1.1, gk_block: 1.0, steal: 0.9, tackle_clean: 1.2, tackle_perfect: 1.2, line_clear: 1.0, trap_press: 0.5, body_block: 0.9, header_shot: 0.9, volley: 1.0,
  shot_through: 2.0, kick_perfect: 2.0, overhead: 1.8, post: 1.1, near_miss: 1.0, special_release: 2.5, special_hit: 1.8, clash: 3, goal: 3.5,
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 표의 값: 숫자 그대로, [a, b] 는 mag 로 보간 (kick_shot 처럼 범위로 적힌 칸 — balance_feel.js 의 주석) */
export function feelValue(v, mag, isRange) {
  if (Array.isArray(v)) return isRange && v.length === 2 ? v[0] + (v[1] - v[0]) * mag : v;
  return typeof v === 'number' ? v : 0;
}

/** 범위 표기를 쓰는 등급인가 — hitStop 이 배열이면 그 등급의 두 칸짜리 배열은 모두 범위다 */
const isRangeClass = (c) => Array.isArray(c.hitStop);

function isHuman(match, id) {
  return typeof id === 'number' && id >= 0 && !!match.players[id] && match.players[id].ctrl >= 0;
}

/** 사건에 사람이 조종하는 선수가 끼었는가 (진동 · B 등급 킥의 줌 판단) */
function humanInvolved(ev, match) {
  if (!match || !match.players) return false;
  if (isHuman(match, ev.attacker) || isHuman(match, ev.victim) || isHuman(match, ev.by) || isHuman(match, ev.gk)
    || isHuman(match, ev.shooter) || isHuman(match, ev.scorer) || isHuman(match, ev.against) || isHuman(match, ev.from)) return true;
  if (Array.isArray(ev.victims)) for (const v of ev.victims) if (isHuman(match, v)) return true;
  return false;
}

/** 사건을 일으킨 선수가 있는데 그 가운데 사람이 없는가 — C 등급 흔들림은 "내 접촉"에만 낸다 (남의 가로채기 · 트랩에 화면이 떨지 않게) */
function othersOnly(ev, match) {
  if (!match || !match.players) return false;
  const has = typeof ev.by === 'number' || typeof ev.attacker === 'number';
  if (!has) return false;                                   // 공과 세상의 접촉 (울타리 · 골대 · 바운드)
  return !(isHuman(match, ev.by) || isHuman(match, ev.attacker) || isHuman(match, ev.victim) || isHuman(match, ev.gk));
}

/** 사람이 한 명이라도 뛰는 경기인가 (없으면 관전 — 모든 연출을 그대로 낸다) */
function anyHuman(match) {
  if (!match || !match.teams) return false;
  for (const t of match.teams) if (t && t.human >= 0) return true;
  return false;
}

/** 번쩍임의 색 (12.4절의 표) */
function flashColor(flash, ev, match, colors) {
  const c = flash && flash.color;
  if (c === 'team') {
    const t = typeof ev.team === 'number' ? ev.team : 0;
    return (match && match.teams && match.teams[t] && match.teams[t].colors.primary) || WHITE;
  }
  if (c === 'element') return colors ? colors.c1 : WHITE;
  if (typeof c === 'string' && c[0] === '#') return c;
  return WHITE;
}

/** 사건의 자리 (접촉점) — 없으면 null */
function where(ev, match, out) {
  if (typeof ev.x === 'number' && typeof ev.z === 'number') {
    out.x = ev.x; out.y = typeof ev.y === 'number' ? ev.y : 0; out.z = ev.z;
    return out;
  }
  const id = typeof ev.victim === 'number' ? ev.victim : ev.by;
  const p = match && match.players && match.players[id];
  if (!p) return null;
  out.x = p.x; out.y = 1.0; out.z = p.z;
  return out;
}

export function createFeel(fx, ctx) {
  const at = { x: 0, y: 0, z: 0 };
  const popRank = ONO_RANK[FEEL.popupFrom] ?? 3;
  // 조리표 한 줄을 풀어 담는 그릇 (돌려 쓴다)
  const R = { tier: 'C', px: 0, sec: 0, zoom: null, zoomDeg: 0, kick: 0, flash: null, haptic: 0, look: null };
  const softFlash = { target: 'victim', alpha: 0, frames: 0, color: undefined };   // soft 줄로 옅어진 번쩍임 (돌려 쓴다)
  // 선방은 막은 슛보다 크게 울리지 않는다: 마지막 슛의 흔들림 · 줌을 적어 두었다가 catch · parry · gk_block 의 위 끝으로 쓴다
  const SAVE_CAP = FEEL.saveCap || { ticks: 150 };
  const shot = { tick: -9999, px: 0, zoom: 0, mine: false };
  let lastShot = -9999;                              // 마지막 슛이 떠난 틱 (누가 찼든) — 골대 옆 울타리의 '아깝다'는 슛에만
  let lastClear = -9999;                             // 마지막 걷어내기의 틱 — 걷어낸 공 · 패스(ball.pass)가 골문 곁으로 나간 것은 아까운 슛이 아니다 (바로 앞에 슛이 있었어도 그 뒤에 걷어냈으면 같다)
  let lastSave = -9999;                              // 마지막 선방의 틱 — 쳐낸 공이 골문 곁으로 나가도 순간은 선방 하나
  const SHOT_HOLD = FEEL.shotZoomHoldSec ?? 0.75;
  const ONO_UP = (FEEL.onoLift && FEEL.onoLift.up) ?? 2.4, ONO_BACK = (FEEL.onoLift && FEEL.onoLift.back) ?? 0.9;   // 의성어 자리: 머리 위 높이(m) · 힘의 반대쪽으로 물림(m)
  const QUIET = FEEL.quietAfterBig ?? 0.7;        // A · S 등급 뒤 이 시간(초) 동안 C 등급 흔들림을 재운다 (큰 순간을 흐리지 않게)
  let bigAt = -9;
  let tackleTick = -9;
  let lineTick = -9999, pressTick = -9999, bargeTick = -9999;           // 골라인에서 걷어냄 · 등지고 받기 · 어깨로 떼어 냄의 마지막 틱 (POLISH_SPEC 4.2 · 4.4 의 한도)
  const push = { on: false, mine: false, dx: 0, dz: 0 };      // 이번 그림의 어깨 밀치기: 같은 틱의 hit(heavy) 후보를 flush 가 이 쪽으로 돌린다
  const dive = { gk: -1, tick: -9999 };              // 마지막 다이빙 ('선방' 글자는 몸을 던진 선방에만)
  // 아까운 슛 (F-09): sim 의 nearMiss 사건이 먼저. 슛 표시가 없는 빠른 공(빗맞은 공 · 걷어낸 공)이 골문 곁으로 나가면 여기서 같은 반응을 낸다
  const NEAR = (FEEL.crowdFx && FEEL.crowdFx.nearMiss) || { wide: 1.5, over: 0.9 };
  const NEAR_SPEED = (FEEL.crowdFx && FEEL.crowdFx.freeBall && FEEL.crowdFx.freeBall.speed) || 14;
  const FIELD = BALANCE.field;
  let nearTick = -9999;
  // 수비 필살기가 통했다 (specialResult): 공이 넘어온 자리의 말 · 당기는 카메라 · 팀 색 줄. 충격의 그림은 defensefx.js
  const defEv = { type: 'defenseResult', cls: 'defense_result', by: -1, victim: undefined, team: 0, result: '', solo: false, x: 0, y: 0, z: 0 };
  const nearEv = { type: 'nearMiss', cls: 'near_miss', by: -1, part: 'wide', dist: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const tackleEv = { type: 'steal', cls: 'tackle_clean', by: -1, from: -1, how: 'slide', x: 0, y: 0, z: 0, dx: 0, dz: 0, team: undefined };
  // 골문 앞의 큰 순간들 (POLISH_SPEC 4.1): 사건에는 cls 가 없고 그림의 등급은 여기서 고른다
  const lineEv = { type: 'lineClear', cls: 'line_clear', by: -1, team: 0, how: 'body', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const pressEv = { type: 'trap', cls: 'trap_press', by: -1, x: 0, y: 0, z: 0, dx: 0, dz: 0 };
  const throughEv = { type: 'shotThrough', cls: 'shot_through', by: -1, victim: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  // 서서 뺏기: 제 크기의 줄(steal_strike)로 낸다 — 어깨치기(heavy)보다 한 단계 작게 (jab 자체는 light 라 글자도 고리도 없다)
  const strikeEv = { type: 'steal', cls: 'steal_strike', by: -1, victim: -1, x: 0, y: 0, z: 0, dx: 0, dz: 0 };
  // 이번 틱(들)의 화면 전체 반응 후보 — 가장 높은 등급 하나
  const P = {
    on: false, score: -1, cls: '', tier: 'C', px: 0, sec: 0, x: 0, y: 0, z: 0, defer: false,
    zoom: null, zoomDeg: 0, zoomOk: false, zoomHold: 0, ride: false, add: false, cine: false, free: false, kick: 0, kdx: 0, kdz: 0,
    flash: null, flashColor: WHITE, hap: 0, hapCls: '', hapTier: 'C', hapMine: false, hapStrong: false, ono: '', onoColor: null, onoRank: 0, onoTier: '', onoFrac: 0, onoLife: 0,
  };
  const onoAt = { x: 0, y: 0, z: 0 };
  const onoOpts = { color: null, tier: 'B', rank: 0, frac: 0, life: 0 };
  const sparks = [];                              // 이번 틱의 불꽃 후보 (flush 에서 한 접촉에 하나만)
  for (let i = 0; i < 8; i++) sparks.push({ on: false, rank: 0, cls: '', tier: 'C', look: null, ev: null, match: null, mag: 1, colors: null, x: 0, y: 0, z: 0 });
  const shakeAt = { x: 0, y: 0, z: 0 };
  const shakeOpts = { tier: 'B', freq: 1 };
  const zoomOpts = { cine: false, free: false, hold: 0, ride: false, add: false };
  let quiet = false;                              // 다시 보기: 불꽃 · 먼지만 내고 화면 전체 반응(흔들림 · 줌 · 섬광 · 진동 · 글자)은 내지 않는다
  const SAVE_LOOK = FEEL.saveLook || { floorPx: 48, superColor: '#FFD23C' };
  const EDGE_PULL = (FEEL.edge && FEEL.edge.pull) || { k: 0.15, ticks: 30 };   // 테두리 예고(F-09): 골 · 골대 · 빗나감 모두 같은 당김 — 결과를 미리 알려 주지 않는다
  let riding = false;                             // 내 슛의 줌이 공을 타고 가는 중
  let rideEnd = false;                            // 이번 틱에 슛의 결과가 났다 (flush 가 줌을 놓는다)
  // 맞은 쪽 떨림 (F-25): 히트스톱 동안 ±victimJitter.amp, hz 로
  const JIT = FEEL.victimJitter || { amp: 0.04, hz: 30, end: 0.04 };
  const jits = [];
  for (let i = 0; i < 6; i++) jits.push({ id: -1, t0: 0, until: 0, dx: 1, dz: 0 });

  function shakeScale() {
    const s = ctx.settings && ctx.settings.shakeScale;
    return typeof s === 'number' && Number.isFinite(s) ? Math.min(1.5, Math.max(0, s)) : 1;   // 설정의 범위 0–1.5 (11.4절)
  }

  /** 사건 자리에서 화면 1 m 가 몇 px 인가 (720p 기준 px — 화면 높이로 나눈 값) */
  function pxPerM(p) {
    const st = ctx.stage;
    const cam = st && st.camera;
    if (!cam) return REF_PX_PER_M;
    const c = fx._cam;
    const d = Math.max(1, Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z));
    return 360 / (d * Math.tan(((cam.fov || 40) * Math.PI) / 360));
  }

  /** 등급 줄 c + 사건 ev → R (단계별 덮어쓰기까지 푼 조리표) */
  function recipe(cls, c, ev, mag) {
    const range = isRangeClass(c);
    let o = null;                                  // 덮어쓰는 줄
    if (cls === 'kick_shot' && ev.band && c.bands && c.bands[ev.band]) o = c.bands[ev.band];
    else if (cls === 'special_release' && c.kinds) {
      if (ev.kind === 'dribble' || ev.kind === 'defense') o = c.kinds.move;
      else if (ev.kind === 'save') o = c.kinds.save;
      else if (ev.ultimate) o = c.kinds.ultimate;
    } else if (ev.strong && c.strong) o = c.strong;
    R.tier = (o && o.tier) || c.tier || 'C';
    const px = o && o.shakePx !== undefined ? o.shakePx : c.shakePx;
    R.px = px !== undefined ? feelValue(px, mag, range && !o) : feelValue(c.shake, mag, range) * REF_PX_PER_M;
    R.sec = (o && o.shakeSec) || c.shakeSec || 0;
    const z = o && o.zoom !== undefined ? o.zoom : c.zoom;
    R.zoom = Array.isArray(z) ? z : null;
    R.zoomDeg = typeof z === 'number' ? z : 0;       // strong 처럼 도만 덮어쓰는 줄
    if (R.zoomDeg && Array.isArray(c.zoom)) R.zoom = c.zoom;
    R.kick = (o && o.kick !== undefined ? o.kick : c.kick) || 0;
    R.flash = o && o.flash !== undefined ? o.flash : c.flash;
    R.haptic = o && o.haptic !== undefined ? o.haptic : feelValue(c.haptic, mag, range);
    R.look = (o && o.look) || null;
    // 느린 공을 받은 선방은 가볍게: soft.speed [아래, 위] 사이에서 soft 값 → 본값으로 잇는다 (선방이 막은 슛보다 크게 울리지 않게)
    const sf = c.soft;
    if (sf && !o && typeof ev.speed === 'number' && ev.speed < sf.speed[1]) {
      const t = clamp01((ev.speed - sf.speed[0]) / Math.max(0.01, sf.speed[1] - sf.speed[0]));
      R.px = sf.shakePx + (R.px - sf.shakePx) * t;
      const zd = (R.zoomDeg || (R.zoom ? R.zoom[0] : 0));
      R.zoomDeg = (sf.zoom || 0) + (zd - (sf.zoom || 0)) * t;
      if (Math.abs(R.zoomDeg) < 0.3) { R.zoom = null; R.zoomDeg = 0; }
      if (t < 0.5) R.kick = sf.kick || 0;
      if (R.flash && sf.flashAlpha !== undefined) {
        softFlash.target = R.flash.target; softFlash.frames = R.flash.frames; softFlash.color = R.flash.color;
        softFlash.alpha = sf.flashAlpha + (R.flash.alpha - sf.flashAlpha) * t;
        R.flash = softFlash;
      }
      R.haptic = typeof R.haptic === 'number' ? R.haptic * (0.5 + 0.5 * t) : R.haptic;
    }
    return R;
  }

  const ability = createAbilityFx(fx, ctx, jitter);

  function getup(ev, match) {
    const p = match && match.players && match.players[ev.by];
    if (!p) return;
    const G = FEEL.getupFlash || { alpha: 0.6, frames: 2, ring: 1, mashedRing: 1.3 };
    if (ctx.chars) ctx.chars.flash(ev.by, WHITE, G.alpha, G.frames);
    const o = fx.opts();
    o.scale = ev.mashed ? G.mashedRing : G.ring;
    fx.burst('getup', p.x, 0, p.z, o);
  }

  function jitter(id, ticks, ev) {
    if (!(id >= 0) || !(ticks > 0)) return;
    let slot = jits[0];
    for (const j of jits) { if (j.id === id || j.until <= fx.time) { slot = j; break; } if (j.until < slot.until) slot = j; }
    slot.id = id;
    slot.t0 = fx.time; slot.until = fx.time + ticks * TICK;
    const l = Math.hypot(ev.dx || 0, ev.dz || 0);
    slot.dx = l > 1e-3 ? ev.dx / l : 1; slot.dz = l > 1e-3 ? ev.dz / l : 0;
  }

  /** 불꽃 · 먼지 · 고리 (화면 크기 하한까지 키운다). 선방의 글러브 불꽃은 save.floorPx 까지 (F-08) */
  function spark(cls, r, ev, match, p, mag, colors) {
    const rank = SPARK_RANK[cls];
    if (!rank) { drawSpark(cls, r.tier, r.look, ev, match, p, mag, colors); return; }
    // 뺏기의 말 · 고리는 남기고 불꽃은 같은 자리에서 가장 센 하나만
    let slot = null;
    for (const s of sparks) {
      if (!s.on) { slot = slot || s; continue; }
      if (Math.hypot(s.x - p.x, s.z - p.z) > SPARK_NEAR) continue;
      if (rank <= s.rank) { if (cls === 'steal' || cls === 'tackle_clean' || cls === 'tackle_perfect') teamRing(ev, match, p); return; }
      if (s.cls === 'steal') teamRing(s.ev, match, p);
      slot = s; break;
    }
    if (!slot) return;
    slot.on = true; slot.rank = rank; slot.cls = cls; slot.tier = r.tier; slot.look = r.look; slot.ev = ev; slot.match = match; slot.mag = mag; slot.colors = colors;
    slot.x = p.x; slot.y = p.y; slot.z = p.z;
    // 제 사건이 돌려 쓰는 그릇(tackleEv · strikeEv)이면 방향까지 그대로 남는다: 같은 틱 안에서 flush 가 낸다
  }

  /** 뺏은 팀 색의 고리 (불꽃을 내지 않은 뺏기) */
  function teamRing(ev, match, p) {
    const o = fx.opts();
    o.scale = 0.7; o.color = flashColor({ color: 'team' }, teamOf(ev, match), match, null);
    fx.burst('ring', p.x, 0, p.z, o);
  }

  function flushSparks() {
    for (const s of sparks) {
      if (!s.on) continue;
      s.on = false;
      drawSpark(s.cls, s.tier, s.look, s.ev, s.match, s, s.mag, s.colors);
      s.ev = null; s.match = null; s.colors = null;
    }
  }

  function drawSpark(cls, tier, look, ev, match, p, mag, colors) {
    const name = (cls === 'kick_shot' && ev.band && BAND_FX[ev.band]) || FEEL_FX[cls];
    if (!name) return;
    const o = fx.opts();
    const base = sparkScale(cls, mag);
    const nominal = (NOMINAL_M[cls] || 1) * base;
    let floor = FLOOR_PX[tier] || 16;
    if (SAVE_CLS[cls] && !(typeof ev.speed === 'number' && ev.speed < SAVE_WORD_SPEED)) floor = Math.max(floor, SAVE_LOOK.floorPx || 48);
    const floorK = Math.min(MAX_FLOOR_SCALE, Math.max(1, floor / (nominal * pxPerM(p))));
    o.scale = base * floorK;
    o.floorK = floorK;
    o.mag = mag;
    setDir(o, ev);
    o.cls = cls;
    o.ev = ev;
    o.match = match;
    o.look = look;
    o.by = typeof ev.by === 'number' ? ev.by : -1;
    if (colors) { o.color = colors.c1; o.color2 = colors.c2; o.element = colors.element; }
    else if (cls === 'goal' || cls === 'steal' || cls === 'tackle_clean' || cls === 'tackle_perfect' || cls === 'steal_light') o.color = flashColor({ color: 'team' }, teamOf(ev, match), match, null);
    else if (SAVE_CLS[cls] && (ev.super || ev.strong)) o.color = SAVE_LOOK.superColor || '#FFD23C';
    // 필살 슛의 골: 별은 공 뒤(그물 쪽)에서 터진다. 그물에 꽂히는 공이 그 순간 안 보이면 골인지 알 수 없다
    if (cls === 'goal' && fx.ctx.camera && fx.ctx.camera.way) { const c = fx._cam, k = GOAL_STAR_BACK / (Math.hypot(p.x - c.x, p.z - c.z) || 1); fx.burst(name, p.x + (p.x - c.x) * k, p.y, p.z + (p.z - c.z) * k, o); return; }
    fx.burst(name, p.x, p.y, p.z, o);
  }

  /** 다시 보기의 사건: 접촉 자리의 불꽃만 */
  function quietEvent(ev, match) {
    const cls = ev.cls, c = cls && CLASSES[cls];
    if (!c || ev.type === 'hazard') return;
    const p = where(ev, match, at);
    if (!p) return;
    const mag = typeof ev.mag === 'number' ? clamp01(ev.mag) : 1;
    const isSp = cls === 'special_hit' || cls === 'special_release' || cls === 'clash';
    spark(cls, recipe(cls, c, ev, mag), ev, match, p, mag, isSp ? specialColors(ev.specialId || ev.id || ev.shotId, ev.element) : null);
  }

  /** 큰 순간의 말: 선방(막았다 · 쳐냈다 · 슈퍼세이브) · 아까운 슛 · 공중 마무리 → 글자 열쇠 ('' = 말 없음). P.onoTier · P.onoColor 도 정한다 */
  function momentWord(cls, ev) {
    P.onoTier = '';
    // 수비 필살기 · 특수 세이브의 말은 화면 가운데 위의 결과 글자 하나다 (PLAY3 2.8 — ui/notices.js). 시전자 옆에 겹쳐 쓰지 않는다
    if (cls === 'special_release' && (ev.kind === 'defense' || ev.kind === 'save')) return '';
    if (cls === 'clash') return '';                    // 필살 슛의 판정은 화면 위의 큰 글자 하나가 말한다 (ui/tiers.js verdict)
    if (cls === 'defense_result') {
      // 우리가 했으면 노랑, 당했으면 붉은빛 — 누구에게 좋은 일인지 색으로 갈린다
      const m = fx.match, mine = !anyHuman(m) || (m.teams[ev.team] && m.teams[ev.team].human >= 0), C = fx.ctx.camera;
      if (ev.solo || ev.result === 'weaken' || (C && C.way)) return '';          // 필살 슛은 화면 위의 결과 글자 하나가 말한다. 약해졌을 뿐 날아가는 공 옆에 '막혔다!'가 뜨면 끝난 줄 안다
      // 무엇이 됐는지는 점수판 아래의 판이 말한다 ('공 탈취!' · '넘어뜨렸다!' — ui/notices.js). 여기까지 같은 뜻을 쓰면 두 글자가 겹쳐 서므로 부딪힌 자리에는 소리만 적는다
      const r = ev.result === 'weaken' || (ev.archetype === 'wall' && (ev.result === 'steal' || ev.result === 'down')) ? 'block' : ev.result;
      P.onoColor = mine ? '#FFD23C' : '#FF8A6A';
      return DEF_SOUND[r] || '';
    }
    if (SAVE_CLS[cls]) {
      // '선방'은 몸을 던진 선방에만 (PLAY3 2.4): 서서 잡은 공은 불꽃과 소리뿐. 슈퍼세이브의 글자는 옆 띠의 칭찬 팝업(ui/tiers.js)이 낸다
      const gk = typeof ev.gk === 'number' ? ev.gk : ev.by;
      if (ev.super || ev.strong) return '';
      if (typeof ev.speed === 'number' && ev.speed < SAVE_WORD_SPEED) return '';
      const t = fx.match ? fx.match.tick : 0;
      return dive.gk === gk && t >= dive.tick && t - dive.tick <= SAVE_DIVE_TICKS ? 'ono.' + cls : '';
    }
    if (cls === 'overhead' || cls === 'header_shot' || cls === 'volley') return AERIAL_WORD[ev.kind] || (cls === 'overhead' ? 'ono.overhead' : cls === 'header_shot' && myTeams(ev) ? 'ono.header_shot' : '');
    if (cls === 'kick_shot') return ev.band === 'full' && myTeams(ev) ? 'ono.kick_full' : '';      // 센 슛: 우리 팀의 것만 (AI 가 찰 때마다 글자가 뜨지 않게)
    if (cls === 'body_block' && !(typeof ev.speed === 'number' && ev.speed >= BLOCK_WORD_SPEED)) return '';
    if (cls === 'shot_through') {
      // '뚫었다!'는 우리 슛에만. 우리 수비가 뚫렸을 때는 그림과 소리로만
      const m = fx.match, sh = m && m.players ? m.players[ev.by] : null;
      return sh && anyHuman(m) && !(m.teams[sh.team] && m.teams[sh.team].human >= 0) ? '' : 'ono.shot_through';
    }
    if (cls === 'near_miss') {
      // '아깝다!'는 우리가 넣으려는 골문에서만 (우리 골문 곁으로 나간 공에 아깝다고 하지 않는다). 팀 0 은 +x 로 공격한다. 관전이면 낸다
      const m = fx.match, tm = m && m.teams ? m.teams[ev.x > 0 ? 0 : 1] : null;
      if (tm && anyHuman(m) && !(tm.human >= 0)) return '';
    }
    if (cls === 'tackle_perfect') return anyHuman(fx.match) && myTeams(ev) ? '' : 'ono.tackle_clean';      // 우리 팀의 완벽한 태클은 그 선수 곁의 '완벽한 태클!' 하나가 말한다 (ui/notices.js)
    return 'ono.' + cls;
  }

  /** 이 틱에 규칙의 nearMiss 사건이 있는가 (ballWall 보다 뒤에 온다) */
  function realNear(match) {
    const E = match.events;
    for (let i = E ? E.length - 1 : -1; i >= 0; i--) if (E[i].type === 'nearMiss') return true;
    return false;
  }

  /** 사람 팀의 선수가 한 일인가 (관전이면 언제나 그렇다) */
  function myTeams(ev) {
    const m = fx.match, p = m && m.players ? m.players[ev.by] : null;
    return !p || !anyHuman(m) || !!(m.teams[p.team] && m.teams[p.team].human >= 0);
  }

  /** 어깨로 밀어 공 가진 선수를 떨어뜨림 (tackle.how 'barge'): 미는 쪽으로 낮게 퍼지는 먼지와 공이 풀려난 자리의 고리. 맞은 몸의 그림은 같은 틱의 hit 이 낸다 */
  function bargeWin(ev, match) {
    const a = match && match.players && match.players[ev.by], v = a && match.players[ev.victim];
    if (!v || !match.ball || match.tick - bargeTick < LIMIT.barge) return;
    bargeTick = match.tick;
    const x = v.x - a.x, z = v.z - a.z, l = Math.sqrt(x * x + z * z) || 1;
    push.on = true; push.mine = isHuman(match, ev.by); push.dx = x / l; push.dz = z / l;
    const o = fx.opts();
    o.scale = 1; o.dx = push.dx; o.dz = push.dz; o.match = match;
    fx.burst('barge_win', a.x, 0, a.z, o);
  }

  function onEvent(ev, match) {
    if (!ev) return;
    if (ev.type === 'ability') { ability.onEvent(ev, match, quiet); return; }      // 도전 모드의 기술 (abilityfx.js)
    if (quiet) { quietEvent(ev, match); return; }
    if (ev.type === 'goal') ability.hush();
    if (ev.type === 'getup') { getup(ev, match); return; }
    if (ev.type === 'gkDive') { dive.gk = ev.gk; dive.tick = match ? match.tick : 0; }
    if (ev.type === 'tackle' && !ev.cls) {
      // 슬라이딩이 공만 따냄 (tackle.result 'clean' · 'ball') = tackle_clean (FEEL F-15). 공 자리에서 낸다
      if ((ev.result === 'clean' || ev.result === 'ball') && (ev.how === undefined || ev.how === 'slide') && match && match.ball && match.tick !== tackleTick) {
        // 완벽한 태클의 큰 그림은 사람의 선수가 태클했거나 당했을 때만 (4.2). 컴퓨터끼리는 여느 태클
        tackleEv.cls = ev.perfect && ev.result === 'clean' && (ev.deliberate || isHuman(match, ev.by) || isHuman(match, ev.victim)) ? 'tackle_perfect' : 'tackle_clean';
        tackleEv.by = ev.by; tackleEv.how = ev.how || 'slide'; tackleEv.from = typeof ev.victim === 'number' ? ev.victim : -1;
        const tk = match.players && match.players[ev.by], tv = tk ? Math.hypot(tk.vx, tk.vz) : 0;
        tackleEv.dx = tv > 0.5 ? tk.vx / tv : 0; tackleEv.dz = tv > 0.5 ? tk.vz / tv : 0;      // 흙과 잔디는 미끄러지는 쪽으로 튄다
        tackleEv.x = match.ball.x; tackleEv.y = match.ball.y; tackleEv.z = match.ball.z;
        onEvent(tackleEv, match);
        tackleTick = match.tick;
      } else if (ev.how === 'barge' && (ev.result === 'clean' || ev.result === 'ball')) bargeWin(ev, match);
      return;
    }
    if (ev.cls === 'tackle_clean' && ev !== tackleEv && match && match.tick === tackleTick) return;   // 같은 태클의 steal 사건 (이미 냈다)
    if (ev.type === 'lineClear' && ev !== lineEv) {
      if (!match || match.tick - lineTick < LIMIT.line) return;
      lineTick = match.tick;
      const b = match.ball, fast = b && Math.hypot(b.vx, b.vz) > 1;
      lineEv.by = ev.by; lineEv.team = ev.team; lineEv.how = ev.how; lineEv.x = ev.x; lineEv.y = ev.y; lineEv.z = ev.z;
      lineEv.vx = fast ? b.vx : -Math.sign(ev.x); lineEv.vy = 0; lineEv.vz = fast ? b.vz : 0;       // 잔디와 카메라는 공을 걷어낸 쪽으로
      onEvent(lineEv, match);
      return;
    }
    if (ev.type === 'trap' && ev.press && ev !== pressEv && match && match.players && match.tick - pressTick >= LIMIT.press) {
      const t = match.players[ev.by];
      if (t && typeof ev.x === 'number') {
        pressTick = match.tick;
        pressEv.by = ev.by; pressEv.x = ev.x; pressEv.y = ev.y; pressEv.z = ev.z; pressEv.dx = Math.sin(t.yaw); pressEv.dz = Math.cos(t.yaw);      // 돌아선 쪽
        onEvent(pressEv, match);
        return;
      }
    }
    if (ev.type === 'nearMiss' && ev !== nearEv && match) {
      if (match.tick - nearTick < 45) return;
      nearTick = match.tick;
    }
    if (ev.type === 'ballWall' && match && typeof ev.x === 'number' && Math.abs(ev.x) >= FIELD.halfLength - 0.6 && match.tick - nearTick >= 45
      && (typeof ev.speed !== 'number' || ev.speed >= NEAR_SPEED) && match.tick - lastSave > 60
      && ((match.ball && match.ball.shot) || (match.tick - lastShot < 150 && lastShot > lastClear) || !((match.ball && match.ball.pass) || match.tick - lastClear <= 120))) {
      const wide = Math.abs(ev.z) - FIELD.goal.halfWidth;
      const over = (typeof ev.y === 'number' ? ev.y : 0) - FIELD.goal.height;
      if (wide <= NEAR.wide && over <= NEAR.over) {
        if (realNear(match)) return;                   // 슛이었다: 같은 틱의 뒤에 규칙의 nearMiss 가 온다 (찬 사람과 까닭을 아는 것은 그 사건이다: 내 슛의 진동이 거기 있다)
        nearTick = match.tick;
        nearEv.part = over > 0 ? 'over' : 'wide'; nearEv.dist = Math.max(0, wide, over);
        nearEv.x = ev.x; nearEv.y = typeof ev.y === 'number' ? ev.y : 0; nearEv.z = ev.z;
        nearEv.vx = Math.sign(ev.x); nearEv.vy = 0; nearEv.vz = 0;
        onEvent(nearEv, match);
        return;                                        // 울타리의 작은 반응은 내지 않는다 (큰 순간 하나)
      }
    }
    if (ev.type === 'specialResult') {
      const T = match && match.teams, mine = T && T[ev.team] && T[ev.team].human >= 0, foe = T && T[1 - ev.team] && T[1 - ev.team].human >= 0;
      if (ev.kind !== 'defense' || !ev.ok || !T || (!mine && !foe && anyHuman(match))) return;
      const b = match.ball, D = CLASSES.defense_result || {}, onBall = ev.result === 'steal' || ev.result === 'block' || ev.result === 'weaken';
      defEv.by = ev.by; defEv.team = ev.team; defEv.result = ev.result; defEv.archetype = ev.archetype; defEv.victim = ev.victim >= 0 && !onBall ? ev.victim : undefined;
      defEv.solo = typeof ev.id === 'string' && ev.id.startsWith('c_');           // 도전 모드의 첫 필살기: 말은 점수판 아래의 이름과 결과 하나뿐이다 (SHOP_SPEC 4.7 '한 순간에 말이 둘이면 안 된다')
      defEv.x = onBall && b ? b.x : ev.x; defEv.y = 1; defEv.z = onBall && b ? b.z : ev.z;
      if (ctx.camera && typeof ctx.camera.pull === 'function' && D.pull) ctx.camera.pull(defEv.x, defEv.z, D.pull[0], D.pull[1]);
      if (D.ringHush && fx.rings && fx.rings.hush) fx.rings.hush(D.ringHush[0], D.ringHush[1]);       // 발동의 고리는 물러나고 두 몸과 공만 남는다
      if (ev.result === 'steal' && fx.wake) fx.wake.thread(flashColor({ color: 'team' }, ev, match, null), 0.35);
      onEvent(defEv, match);
      return;
    }
    if (ev.type === 'edge') {
      // 슛이 골문 테두리로 간다 (sim 의 예고 — 느려지는 것은 sim 의 시간): 보는 점을 공이 골라인을 지날 자리 쪽으로 조금 당긴다
      if (!quiet && EDGE_PULL.k > 0 && ctx.camera && typeof ctx.camera.pull === 'function' && typeof ev.x === 'number') ctx.camera.pull(ev.x, ev.z || 0, EDGE_PULL.k, EDGE_PULL.ticks);
      return;
    }
    if (ev.type === 'shotThrough' && ev !== throughEv) {
      const b = match && match.ball;
      throughEv.by = ev.by; throughEv.victim = ev.body; throughEv.x = ev.x; throughEv.y = ev.y; throughEv.z = ev.z;
      throughEv.vx = b ? b.vx : 0; throughEv.vy = b ? b.vy : 0; throughEv.vz = b ? b.vz : 0;
      onEvent(throughEv, match);
      return;
    }
    if (ev.type === 'steal' && ev !== strikeEv && ev !== tackleEv && ev.how !== 'touch' && fx.wake && match && match.players && match.players[ev.by]) {
      // 뺏은 공을 팀 색 줄로 따라간다 (가로챈 공 · 흘린 공은 sim 의 how 로 갈린다)
      if (ev.how === 'strike' || ev.how === 'slide' || ev.how === 'barge' || ev.how === 'special') fx.wake.thread(flashColor({ color: 'team' }, teamOf(ev, match), match, null), 0.24);
    }
    if (ev.type === 'steal' && ev.how === 'strike' && ev !== strikeEv && match && match.players) {
      const a = match.players[ev.by], v = match.players[ev.from];
      if (a && v) {
        const dx = v.x - a.x, dz = v.z - a.z, l = Math.hypot(dx, dz) || 1;
        strikeEv.by = ev.by; strikeEv.victim = ev.from; strikeEv.dx = dx / l; strikeEv.dz = dz / l;
        strikeEv.x = v.x - (dx / l) * 0.3; strikeEv.y = 1.1; strikeEv.z = v.z - (dz / l) * 0.3;
        onEvent(strikeEv, match);
      }
    }
    const cls = ev.type === 'hit' && ev.source === 'slide' && ev.cls === 'heavy' ? 'slide_body' : ev.type === 'hit' && ev.source === 'special' && DRIBBLE_ARCH[ev.kind] ? 'dribble_hit' : ev.cls;
    if (ev.type === 'kick' && (ev.kind === 'clear' || cls === 'kick_clear') && match) lastClear = match.tick;
    if ((ev.type === 'catch' || ev.type === 'parry' || ev.type === 'save') && match) lastSave = match.tick;
    if (riding && (ev.type === 'catch' || ev.type === 'parry' || ev.type === 'save' || ev.type === 'goal' || ev.type === 'ballPost' || ev.type === 'ballWall'
      || ev.type === 'ballBody' || ev.type === 'nearMiss' || ev.type === 'possession' || ev.type === 'trap')) rideEnd = true;
    const c = cls && CLASSES[cls];
    if (!c) return;
    if (ev.type === 'hazard' && ev.stage !== 'hit') return;
    if (ev.type === 'hit' && ev.source === 'hazard') return;
    const p = where(ev, match, at);
    if (!p) return;
    const mag = typeof ev.mag === 'number' ? clamp01(ev.mag) : 1;
    const r = recipe(cls, c, ev, mag);
    const tick = match && typeof match.tick === 'number' ? match.tick : 0;
    // 아까운 슛 바로 뒤, 그 공이 골문 뒤 울타리를 때리는 것은 같은 순간이다: 화면은 떨지 않는다 (near_miss 조리표 흔들림 0)
    if (ev.type === 'ballWall' && tick - nearTick < 45 && typeof ev.x === 'number' && Math.abs(ev.x) >= FIELD.halfLength - 0.6) { r.px = 0; r.kick = 0; }
    if (ev.type === 'kick' && (ev.kind === 'shot' || cls === 'volley' || cls === 'overhead' || cls === 'header_shot')) {
      lastShot = tick; shot.tick = tick; shot.px = r.px; shot.zoom = r.zoomDeg || (r.zoom ? r.zoom[0] : 0);
      shot.mine = isHuman(match, ev.by);                // 내 슛을 상대가 막을 때만 누른다 — 내 골키퍼의 선방은 조리표 그대로
    } else if ((cls === 'gk_catch' || cls === 'gk_parry' || cls === 'gk_block') && shot.mine && tick - shot.tick <= SAVE_CAP.ticks && tick >= shot.tick) {
      if (r.px > shot.px) r.px = shot.px;
      const zd = r.zoomDeg || (r.zoom ? r.zoom[0] : 0);
      if (zd < shot.zoom) { r.zoomDeg = shot.zoom; if (Math.abs(shot.zoom) < 0.3) { r.zoom = null; r.zoomDeg = 0; } }
      shot.tick = -9999;                              // 한 슛에 한 번 (튕겨 나온 공의 다음 선방은 제 크기)
    }
    const isSpecial = cls === 'special_hit' || cls === 'special_release' || cls === 'clash';
    const colors = isSpecial ? specialColors(ev.specialId || ev.id || ev.shotId, ev.element) : null;
    const involved = humanInvolved(ev, match);

    // ── 대상별 반응: 번쩍임 ──
    const fl = r.flash;
    if (fl && fl.target !== 'screen' && ctx.chars) {
      const color = flashColor(fl, ev, match, colors);
      if (fl.target === 'ball') ctx.chars.flash('ball', color, fl.alpha, fl.frames);
      else if (Array.isArray(ev.victims)) { for (const v of ev.victims) ctx.chars.flash(v, color, fl.alpha, fl.frames); }
      else {
        const v = typeof ev.victim === 'number' ? ev.victim : ev.gk;
        if (typeof v === 'number' && v >= 0) ctx.chars.flash(v, color, fl.alpha, fl.frames);
      }
    }
    if (c.rim && ctx.chars && typeof ev.by === 'number' && ev.by >= 0) ctx.chars.flash(ev.by, c.rim.color, c.rim.alpha, c.rim.frames);   // 퍼펙트: 슈터 금빛 테

    // ── 대상별 반응: 맞은 쪽 떨림 (정지 동안) · 밀려난 자국 ──
    if (fx.wake && typeof ev.victim === 'number' && (ev.type === 'hit' || ev === throughEv || ev.type === 'ballBody')) fx.wake.knock(ev.victim);
    if ((ev.type === 'hit' || ev === throughEv || ev === strikeEv) && typeof ev.victim === 'number') jitter(ev.victim, c.jitterTicks || feelValue(c.hitStop, mag, isRangeClass(c)), ev);

    // ── 대상별 반응: 불꽃 · 먼지 · 고리 (화면 크기 하한까지 키운다) ──
    spark(cls, r, ev, match, p, mag, colors);
    // 선방: 카메라가 보는 점을 골키퍼 쪽으로 조금 당긴다 (F-08 — 골키퍼가 주인공인 30f)
    if (SAVE_CLS[cls] && ctx.camera && typeof ctx.camera.pull === 'function' && !(typeof ev.speed === 'number' && ev.speed < SAVE_WORD_SPEED)) {
      const gk = match && match.players ? match.players[typeof ev.gk === 'number' ? ev.gk : ev.by] : null;
      if (gk) ctx.camera.pull(gk.x, gk.z);
    }
    if (cls === 'overhead' && ctx.camera && typeof ctx.camera.pull === 'function') ctx.camera.pull(p.x, p.z, 0.4, 40);      // 가장 큰 자세는 가운데에서 본다
    if (cls === 'special_release' && (ev.kind === 'shot' || ev.kind === 'ultimate') && ctx.chars && ctx.chars.ballView) ctx.chars.ballView.hitSquash('glove', ev.vx !== undefined ? ev : { vx: ev.dx || 0, vy: 0, vz: ev.dz || 0 });
    if (SAVE_CLS[cls] && fx.wake) fx.wake.recoil(typeof ev.gk === 'number' ? ev.gk : ev.by, ev.speed || 0, ev);      // 센 공에 장갑이 밀린다

    // ── 화면 전체 반응: 후보로 올린다 (flush 가 가장 높은 등급 하나만 낸다) ──
    const rank = TIER_RANK[r.tier] || 0;
    const score = rank * 1000 + r.px * 10 + (isSpecial ? 5 : cls === 'defense_result' ? 500 : 0);
    if (P.on && score <= P.score) return;
    P.on = true; P.score = score; P.cls = cls; P.tier = r.tier;
    P.px = r.px; P.sec = r.sec; P.x = p.x; P.y = p.y; P.z = p.z;
    if (rank === 0 && (fx.time - bigAt < QUIET || (othersOnly(ev, match) && anyHuman(match)))) P.px = 0;
    if (rank >= 2) bigAt = fx.time;
    P.defer = cls === 'special_release' && ev.impact === 'freeze';   // 'freeze' 임팩트: 멈춘 화면은 떨리지 않는다 (20.9절)
    P.zoom = r.zoom; P.zoomDeg = r.zoomDeg;
    P.zoomHold = typeof c.zoomHold === 'number' ? c.zoomHold : c.zoomHold ? feelValue(c.hitStop, mag, isRangeClass(c)) * TICK : 0;   // 들어간 채 머무는 초 (골: 골 보기가 끝날 때까지 — 들어갔다 바로 나오는 출렁임이 없다)
    // 내 슛의 줌은 공이 나는 동안 머문다: 결과(선방 · 골 · 골대)의 줌이 같은 쪽으로 이어 들어가 FOV 가 한 번만 되돌아온다 (R7)
    P.ride = ev.type === 'kick' && tick === shot.tick && shot.mine;
    if (P.ride) P.zoomHold = SHOT_HOLD;
    P.add = cls === 'goal';
    // 킥의 줌은 "내 입력의 손맛"이다: 사람이 낀 킥에만 건다 — AI 의 슛에 줌을 쓰면 바로 뒤의 선방 · 골 줌이
    // FOV 방향 바뀜 예산(R7)에 걸려 빠진다 (AI 의 슛은 결과에 줌을 쓴다). 관전 경기는 모두 건다.
    P.zoomOk = !!r.zoom && (ev.type !== 'kick' || involved || !anyHuman(match));
    P.cine = isSpecial || cls === 'goal';
    P.free = cls === 'clash' || cls === 'defense_result';
    P.kick = r.kick;
    if (typeof ev.dx === 'number') { P.kdx = ev.dx; P.kdz = ev.dz; }
    else if (typeof ev.vx === 'number') { P.kdx = ev.vx; P.kdz = ev.vz; }
    else { P.kdx = 0; P.kdz = 0; }
    P.flash = fl && fl.target === 'screen' ? fl : null;
    P.flashColor = P.flash ? flashColor(fl, ev, match, colors) : WHITE;
    const own = involved || ev.mine === true;                 // 내가 찬 공이 골대를 맞거나 빗나갈 때는 조종이 이미 다른 선수에게 가 있다: 사건의 mine 이 말해 준다
    P.hap = (c.scope === 'global' || own) ? r.haptic : 0;
    if (cls === 'near_miss' ? !ev.mine : cls === 'line_clear' && !isHuman(match, ev.by)) P.hap = 0;      // 아까운 슛은 내 슛만, 걷어내기는 내 선수가 했을 때만
    P.hapTier = c.hapTier || r.tier;
    P.hapCls = cls === 'kick_shot' && ev.band ? 'shot_' + ev.band : cls; P.hapMine = own || !anyHuman(match);
    P.hapStrong = c.scope === 'global';
    const orank = ONO_RANK[cls];
    P.ono = '';
    if (orank !== undefined && orank >= popRank && ctx.ui && typeof ctx.ui.t === 'function') {
      P.onoColor = colors ? colors.c1 : ONO_COLOR[cls] || null;
      const key = momentWord(cls, ev);
      const text = key ? ctx.ui.t(key) : '';
      if (text && text !== key) { P.ono = text; P.onoRank = orank; P.onoFrac = WORD_SIZE[key.slice(4)] || WORD_SIZE[cls] || 0; P.onoLife = c.wordSec || 0; }
    }
  }

  /** 모아 둔 화면 전체 반응을 낸다 (Fx.sync — 카메라 sync 앞) */
  function endRide() {
    rideEnd = false;
    if (!riding) return;
    riding = false;
    const cam = ctx.camera;
    if (cam && typeof cam.fovRelease === 'function') cam.fovRelease();
  }

  function flush() {
    // 타고 가는 줌: 공이 더는 슛이 아니면(잡힘 · 튕김 · 나감) 놓는다
    if (riding && !rideEnd) { const b = fx.match && fx.match.ball; if (!b || !b.shot) rideEnd = true; }
    flushSparks();
    ability.flush(P);                              // 기술의 화면 반응은 같은 자리에 합치고, 기술의 글자가 떠 있는 동안 다른 붓글씨는 뜨지 않는다
    if (!P.on) { if (rideEnd) endRide(); return; }
    P.on = false; P.score = -1;
    if (push.on && P.cls === 'heavy') {
      P.px = Math.min(P.px, BARGE.shakePx); P.kick = Math.max(P.kick, BARGE.kick); P.kdx = push.dx; P.kdz = push.dz;
      if (push.mine) P.hapCls = 'barge_win';
    }
    push.on = false;
    const cam = ctx.camera;
    const k = shakeScale();
    // 흔들림 (화면 px)
    if (P.px * k > 0 && cam) {
      if (P.defer) fx.deferShake(P.px * k, P.sec, P, P.tier);
      else {
        shakeAt.x = P.x; shakeAt.y = P.y; shakeAt.z = P.z;
        shakeOpts.tier = P.tier; shakeOpts.freq = 1;
        if (typeof cam.shakePx === 'function') cam.shakePx(P.px * k, P.sec, shakeAt, shakeOpts);
        else cam.shake((P.px * k) / REF_PX_PER_M, P.sec, shakeAt);
      }
    }
    // 줌 펀치 · 카메라 킥
    if (P.zoom && P.zoomOk && cam && typeof cam.fovKick === 'function') {
      zoomOpts.cine = P.cine; zoomOpts.free = P.free; zoomOpts.hold = P.zoomHold; zoomOpts.ride = P.ride; zoomOpts.add = P.add;
      if (cam.fovKick(P.zoomDeg || P.zoom[0], P.zoom[1], P.zoom[2], zoomOpts) && P.ride) riding = true;
    }
    if (rideEnd && !P.ride) endRide();
    if (P.kick * k > 0 && cam && typeof cam.kick === 'function') cam.kick(P.kick * k, P.kdx, P.kdz);
    // 화면 번쩍임 (상한 · 초당 횟수 · '번쩍임 줄이기'는 fx.screenFlash 가 맡는다)
    if (P.flash) fx.screenFlash(P.flashColor, P.flash.alpha, P.flash.frames);
    // 진동 — 사람이 조종하는 선수가 낀 일이거나 전체 등급일 때. 키보드에는 진동이 없다
    // 등급별 모습(패드의 두 모터 · 길이 범위, 폰은 A 등급부터)은 haptics.js (F-28)
    if (P.hap) haptic(ctx, P.hap, P.hapTier, P.hapCls, P.hapMine);
    // 붓글씨 의성어 — 한 번에 하나, 높은 등급 먼저 (F-27)
    // 알림이 이미 둘이면 내지 않는다 (한 화면에 글자 둘 — PLAY3 4.4). 공을 가리지 않게 비키는 것은 글자 층(screen.js)이 프레임마다 한다
    const help = P.ono && ctx.ui && ctx.ui.hud && ctx.ui.hud.help;
    if (P.ono && !(help && typeof help.noticeCount === 'function' && fx.match && P.cls !== 'defense_result' && help.noticeCount(fx.match) >= MAX_TEXTS)) {
      // 몸을 가리지 않게 머리 위에, 힘이 가는 쪽의 반대로 조금 물려서 (접촉 점 · 공 · 획이 보이게)
      const kl = Math.hypot(P.kdx, P.kdz), back = kl > 1e-3 ? ONO_BACK / kl : 0;
      onoAt.x = P.x - P.kdx * back; onoAt.y = Math.max(P.y + 0.6, ONO_UP); onoAt.z = P.z - P.kdz * back;
      if (P.cls === 'defense_result' && fx.match && fx._cam) {
        // 공을 가져온 선수가 카메라에서 더 멀면(화면에서 더 위) 글자는 그 선수의 머리 위로: 결과 글자가 주인공을 덮지 않는다
        const w = fx.match.players[defEv.by], c = fx._cam;
        if (w && Math.hypot(w.x - P.x, w.z - P.z) < 5 && Math.hypot(w.x - c.x, w.z - c.z) > Math.hypot(P.x - c.x, P.z - c.z)) { onoAt.x = w.x; onoAt.z = w.z; }
        onoAt.y = Math.max(onoAt.y, 3.0);
      } else if (P.cls === 'overhead' && fx._cam) {
        // 오버헤드 킥: 머리 위에는 '퍼펙트!' 상자가 뜬다. 글자는 발밑, 카메라 쪽으로 내려 놓는다 (공중의 몸도 함께 보인다)
        const c = fx._cam, d = Math.hypot(c.x - P.x, c.z - P.z) || 1;
        onoAt.x = P.x + ((c.x - P.x) / d) * 3; onoAt.y = 0; onoAt.z = P.z + ((c.z - P.z) / d) * 3;
      }
      onoOpts.color = P.onoColor; onoOpts.tier = P.onoTier || (P.tier === 'C' ? 'B' : P.tier); onoOpts.rank = P.onoRank; onoOpts.frac = P.onoFrac; onoOpts.life = P.onoLife;
      fx.onomatopoeia(P.ono, onoAt, onoOpts);
    }
  }

  /** 맞은 쪽 떨림을 배우의 뿌리에 얹는다 (Fx.update — chars 가 자리를 놓은 뒤, 그리기 앞) */
  function shiver(match) {
    const chars = ctx.chars;
    if (!chars || !chars.actors) return;
    const now = fx.time;
    for (const j of jits) {
      if (j.id < 0) continue;
      const p = match && match.players ? match.players[j.id] : null;
      const stopped = p && (p.hitStop > 0 || (match.time && match.time.hitStop > 0));
      if (now >= j.until && !stopped) { j.id = -1; continue; }
      if (now >= j.until + 0.5) { j.id = -1; continue; }            // 긴 전역 정지에 끝없이 떨지 않게
      const a = chars.actors[j.id];
      if (!a || !a.root) continue;
      // 맞은 순간 크게 떨고 풀릴 때까지 잦아든다 (amp → end)
      const u = clamp01((now - j.t0) / Math.max(TICK, j.until - j.t0));
      const s = (Math.floor(now * JIT.hz * 2) & 1 ? 1 : -1) * (JIT.amp + ((JIT.end ?? JIT.amp) - JIT.amp) * u);
      a.root.position.x += j.dx * s;
      a.root.position.z += j.dz * s;
    }
  }

  return {
    onEvent, flush, shiver, ability,
    /** 다시 보기 동안: 접촉 자리의 불꽃만 낸다 (gfx/replay.js) */
    setQuiet(on) { quiet = !!on; if (quiet) { P.on = false; P.score = -1; } },
    reset() { ability.reset(); quiet = false; P.on = false; P.score = -1; for (const j of jits) j.id = -1; for (const s of sparks) s.on = false; shot.tick = -9999; lastShot = -9999; lastClear = -9999; lastSave = -9999; bigAt = -9; tackleTick = -9; lineTick = pressTick = bargeTick = -9999; push.on = false; dive.gk = -1; nearTick = -9999; riding = false; rideEnd = false; },
  };
}

/** 색을 정할 팀을 가리키는 가짜 사건 (steal · tackle 은 뺏은 선수의 팀) */
const _team = { team: 0 };
function teamOf(ev, match) {
  if (typeof ev.team === 'number') { _team.team = ev.team; return _team; }
  const p = match && match.players && match.players[ev.by];
  _team.team = p ? p.team : 0;
  return _team;
}

function sparkScale(cls, mag) {
  switch (cls) {
    case 'light': return SPARK.light;
    case 'medium': case 'steal_strike': case 'slide_body': case 'dribble_hit': return SPARK.medium;
    case 'heavy': return SPARK.heavy;
    case 'counter': return SPARK.heavy * 1.15;
    case 'special_hit': case 'special_release': case 'clash': return SPARK.special;
    case 'bounce': return 0.4 + 0.8 * mag;
    default: return 1;
  }
}

/** 방향: 때린 방향(dx,dz) → 공의 속도(vx,vy,vz) → 법선(nx,nz) 순 */
function setDir(o, ev) {
  if (typeof ev.dx === 'number' && typeof ev.dz === 'number') { o.dx = ev.dx; o.dy = 0; o.dz = ev.dz; return; }
  if (typeof ev.vx === 'number') {
    const l = Math.hypot(ev.vx, ev.vy || 0, ev.vz) || 1;
    o.dx = ev.vx / l; o.dy = (ev.vy || 0) / l; o.dz = ev.vz / l;
    return;
  }
  if (typeof ev.nx === 'number') { o.dx = ev.nx; o.dy = 0; o.dz = ev.nz; return; }
  o.dx = 0; o.dy = 0; o.dz = 0;
}
