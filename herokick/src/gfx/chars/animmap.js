// src/gfx/chars/animmap.js — 상태 → 클립 표 (ARCHITECTURE 14.3–14.5절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// resolveAnim 은 시뮬레이션 상태만 읽고 AnimSpec 하나를 채운다. 이름은 언제나 14.3–14.5절의 이름이고,
// 실제로 틀 것(대신 트는 클립 · 절차 자세)은 animator.js 의 pick() 이 정한다 — 시각 계산은 view 가 고른 클립으로 한다.

import { BALANCE } from '../../data/index.js';
import { PARTY, HUG, parting, partyOf, sadOf, habitOf } from './party.js';
import { FOOT, CUTBACK_TICKS, hopNow, cutSide, callTime, throwMate } from './football.js';

const B = BALANCE;
const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const u = clamp((x - a) / (b - a || 1), 0, 1); return u * u * (3 - 2 * u); };
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));

// ───────────────────────── 데이터 표 ─────────────────────────

/** 14.4절: atkStyle → sub → 클립. counter 는 반격. 더 사기로 한 이름(knee · elbow · hammer)은 있으면 쓴다 */
export const STRIKE_ANIM = Object.freeze({
  fist: { jab: 'punch1', hook: 'punch2', roundhouse: 'kick_high', counter: 'kick_high', airJab: 'punch1', airHook: 'punch2', spike: 'heavy' },
  kick: { jab: 'chip', hook: ['knee', 'tackle_stand'], roundhouse: 'kick_high', counter: 'volley', airJab: 'chip', airHook: 'kick_high', spike: 'heavy' },
  sword: { jab: 'atk1', hook: 'atk2', roundhouse: 'atk3', counter: 'launcher', airJab: 'combo_a1', airHook: 'combo_a2', spike: 'plunge' },
  heavy: { jab: ['elbow', 'thrust'], hook: 'combo_a3', roundhouse: ['hammer', 'heavy'], counter: 'launcher', airJab: 'stab', airHook: 'thrust', spike: 'plunge' },
  magic: { jab: 'cast_quick', hook: 'parry', roundhouse: 'gk_punch', counter: 'cast_raise', airJab: 'cast_quick', airHook: 'parry', spike: 'heavy' },
});

/**
 * 14.5절 (나): 발동 동작. pre = 앞 동작 { clip, t0, t1 | ev | cycles }, main = 본 동작, ev = 맞출 이벤트,
 * lift = rootLift (m), fallback = 본 동작 클립이 없을 때 [앞 동작, 본 동작]
 */

/**
 * 본 동작 클립마다 그림의 뿌리를 접촉 순간에 얼마나 돌리고 기울이는가 (그림 전용 — sim 은 모른다).
 * 클립은 타격 순간 발이 +Z 로 움직이게 몸을 돌려 구웠고(animlib 의 aim), 그래서 접촉점이 몸 옆 · 뒤에 있다. sim 의 공 자리
 * (BALANCE.special.choreo.launch[].at)는 앞쪽이라 발과 0.7 – 1.8 m 떨어져 0.6 m 맞추기 한도(14.5절)로 잘렸다.
 * yaw = 뿌리를 Y 축으로 더 돌리는 각(rad, 접촉점의 수평 방위를 공의 방위에 맞춘 값 — 기준 몸에서 잰 것),
 * tilt = 접촉 부위의 높이를 공 높이에 맞추려고 몸을 공 쪽으로 기울일 수 있는 최대 각(rad, 0 이면 기울이지 않는다).
 * 남는 차(영웅마다 다른 뼈 길이 · 공의 작은 흔들림)는 chars.js 의 평행 이동(한도 0.6 m)이 맡는다.
 */
export const LAUNCH_ROOT = Object.freeze({
  sp_rapid: Object.freeze({ yaw: -0.70, tilt: 0 }),
  sp_spin: Object.freeze({ yaw: 2.04, tilt: 0.6 }),
  sp_volley: Object.freeze({ yaw: -2.38, tilt: 0 }),
  sp_heel: Object.freeze({ yaw: -2.21, tilt: 0 }),
});
export const LAUNCH_ANIM = Object.freeze({
  overhead: { pre: null, main: 'sp_overhead', ev: 'contact', yawOffset: 0, lift: 0.6, fallback: [null, 'overhead_kick'] },
  volley: { pre: null, main: 'sp_volley', ev: 'contact', yawOffset: 0, lift: 0, fallback: [null, 'volley'] },
  spin: { pre: null, main: 'sp_spin', ev: 'contact', yawOffset: 0, lift: 0, fallback: [null, 'atk3'] },
  stomp: { pre: { clip: 'sp_stomp', t0: 0, ev: 'land' }, main: 'sp_axe', ev: 'contact', yawOffset: 0, lift: 0, fallback: [{ clip: 'ground_slam', t0: 0, ev: 'hit' }, 'heavy'] },
  charge: { pre: { clip: 'power_up', t0: 0, t1: 0.80 }, main: 'sp_charge', ev: 'contact', yawOffset: 0, lift: 0, fallback: [{ clip: 'cast_big', t0: 0, ev: 'release' }, 'shot'] },
  heel: { pre: null, main: 'sp_heel', ev: 'contact', yawOffset: 0, lift: 0, fallback: [null, 'shot'] },
  flying: { pre: { clip: 'sprint', cycles: 2 }, main: 'sp_flying', ev: 'contact', yawOffset: 0, lift: 0, fallback: [{ clip: 'sprint', cycles: 2 }, 'volley'] },
  header: { pre: null, main: 'sp_header', ev: 'contact', yawOffset: 0, lift: 0, fallback: [null, 'roll'] },
  skyfall: { pre: null, main: 'sp_skyfall', ev: 'contact', yawOffset: 0, lift: 1.2, fallback: [null, 'plunge'] },
  rapid: { pre: null, main: 'sp_rapid', ev: 'contact', yawOffset: 0, lift: 0, fallback: [null, 'kick_high'] },
  summon: { pre: { clip: 'cast_raise', t0: 0, ev: 'release' }, main: 'point', ev: 'release', yawOffset: 0, lift: 0, fallback: [{ clip: 'cast_raise', t0: 0, ev: 'release' }, 'point'] },
});

/** 14.5절 (라): 필살 세이브의 방어 동작. after = 이벤트 뒤 ('hold' 끝 자세에서 멈춤 | 'play' 끝까지 | 'carry') */
export const GUARD_ANIM = Object.freeze({
  palm: { clip: 'cast_channel', t0: 0, ev: 'release', after: 'hold', end: 'cast_channel_end' },
  rampart: { clip: 'ground_slam', t0: 0.90, ev: 'hit', after: 'play' },
  slash: { clip: 'atk1', t0: 0, ev: 'hit', after: 'play' },
  vortex: { clip: 'sp_twister', t0: 0.30, ev: 'contact', after: 'play' },
  roar: { clip: 'roar', t0: 0.20, ev: 'release', after: 'hold' },
  timestop: { clip: 'open_door', t0: 0, ev: 'grab', after: 'carry', walk: true },
});

/** 14.5절 (마): 필살 돌파 · 필살 수비. 칸 = { clip, mode, at, fade, seg, sync, overlay, lift, split } */
export const DRIBBLE_ANIM = Object.freeze({
  dash: { windup: { clip: 'charge_run', mode: 'loop', fade: 0.08 }, active: { clip: 'charge_run', mode: 'loop' }, recovery: { clip: 'run_stop', mode: 'state', at: 0.05 } },
  whirl: { windup: { clip: 'whirl', mode: 'loop' }, active: { clip: 'whirl', mode: 'loop' }, recovery: { next: true, fade: 0.2 } },
  blink: { windup: { loco: true, overlay: 'charge_ki' }, active: { hidden: true, clip: 'idle', mode: 'loop' }, recovery: { clip: 'run_stop', mode: 'state', at: 0.05 } },
  ride: { windup: { clip: 'jump', mode: 'state' }, active: { clip: 'ride', mode: 'loop', lift: 'mount' }, recovery: { clip: 'land', mode: 'state' } },   // 말은 앉는다 (archRow · motion.js 의 _ride)
  clone: { windup: { clip: 'cast_quick', mode: 'sync', ev: 'release' }, active: { loco: true }, recovery: { loco: true } },
});
export const DEFENSE_ANIM = Object.freeze({
  shock: { windup: { split: [0.4, { clip: 'jump', mode: 'state' }, { clip: 'plunge', mode: 'sync', ev: 'hit' }] }, active: { clip: 'plunge', mode: 'cont' }, recovery: { clip: 'plunge', mode: 'cont' } },
  rush: { windup: { clip: 'dash_strike', mode: 'seg', seg: [0, 0.74] }, active: { clip: 'dash_strike', mode: 'seg', seg: [0.74, 0.95] }, recovery: { clip: 'dash_strike', mode: 'seg', seg: [0.95, 1.33] } },
  pull: { windup: { clip: 'cast_raise', mode: 'seg', seg: [0, 0.5] }, active: { clip: 'pull_rope', mode: 'loop' }, recovery: { next: true, fade: 0.2 } },
  wall: { windup: { clip: 'cast_raise', mode: 'sync', ev: 'release' }, active: { clip: 'cast_raise', mode: 'cont' }, recovery: { clip: 'cast_raise', mode: 'cont' } },
  freeze: { windup: { clip: 'cast_sweep', mode: 'sync', ev: 'release' }, active: { clip: 'cast_sweep', mode: 'cont' }, recovery: { clip: 'cast_sweep', mode: 'cont' } },
});

/** 탈것의 올라서는 높이 (14.5절 (마)) */
const MOUNT_LIFT = Object.freeze({ war_chariot: 0.6, ornithopter: 1.4 });

const CELEBRATE = ['celebrate_backflip', 'flex', 'cheer', 'celebrate_slide'];
const CELEBRATE_WAIT = (B.match && B.match.goal ? B.match.goal.netCamTicks : 40) + 24;   // 넣은 선수의 축하가 시작되는 시계 (gfx/goalview.js — 카메라가 그를 화면에 담는 박자)
const CELEBRATE_ARMS = 24;                 // 그 앞: 공이 그물에 닿으면 팔부터 든다
const DEFEAT = [['kneel_down', 'hold'], ['sad_head', 'loop'], ['defeat_tantrum', 'hold']];   // 제 골대에 넣은 선수
const KICK_SUB = Object.freeze({
  ground: 'pass', through: 'pass', kickoff: 'pass', firm: 'shot', shot: 'shot', clear: 'shot', gkPunt: 'shot', lob: 'chip', chip: 'chip', gkThrow: 'gk_throw',
  curl: 'shot', shotCurl: 'shot', knuckle: 'shot', shotKnuckle: 'shot', cross: 'chip',   // 다음 팀의 새 킥 (ACTION_SLOTS)
});
/** 킥의 그림 변형 (motion.js 의 _mod): sub 이름 또는 act.style · act.curl · act.knuckle */
const KICK_MOD = Object.freeze({ curl: 'curl', shotCurl: 'curl', knuckle: 'knuckle', shotKnuckle: 'knuckle', cross: 'cross' });

/**
 * 곧 들어올 sim 동작의 칸 (ANIM 13.4절). 다음 팀은 sim 상태 · sub 만 이으면 된다 — 지금 클립으로 그린다.
 * clip = 쓸 클립(14.3–14.5절 이름), alt = 그 클립이 없을 때 pick() 이 가는 길, mod = motion.js 의 자세 변형, how = 어느 줄이 고르는가.
 */
export const ACTION_SLOTS = Object.freeze({
  overheadKick: Object.freeze({ clip: 'overhead_kick', alt: 'sp_overhead > shot', how: "aerial sub 'overhead' (seg, yawOffset PI)" }),        // 골반 반 바퀴는 나갈 때 섞여 0 으로
  headerShot: Object.freeze({ clip: 'header', alt: 'jump + header_nod', how: "aerial sub 'header' | 'headerShot'" }),
  divingHeader: Object.freeze({ clip: 'sp_header', alt: 'roll', how: "aerial sub 'diving' | 'divingHeader' (seg)" }),             // 몸이 땅에 닿는 body 사건까지
  volley: Object.freeze({ clip: 'volley', alt: 'shot', how: "aerial sub 'volley' (volley_l)" }),                                   // 왼발은 들어올 때 고른 발
  scissorVolley: Object.freeze({ clip: 'sp_scissor', alt: 'sp_volley > volley', how: "aerial sub 'scissor' | 'sideVolley'" }),
  curlShot: Object.freeze({ clip: 'shot', mod: 'curl', alt: 'atk3', how: "kick sub 'curl' | 'shotCurl' | act.curl" }),
  knuckleShot: Object.freeze({ clip: 'shot', mod: 'knuckle', alt: 'atk3', how: "kick sub 'knuckle' | 'shotKnuckle' | act.knuckle" }),
  cross: Object.freeze({ clip: 'chip', mod: 'cross', alt: 'pass', how: "kick sub 'cross' | lob + act.cross" }),
  shoulderCharge: Object.freeze({ clip: 'shoulder', alt: 'thrust', how: 'barge (shoulder | shoulder_r)' }),                         // 대상 쪽 어깨
  slideDir: Object.freeze({ clip: 'slide_tackle', alt: 'roll', how: 'slide (slide_tackle | slide_tackle_l)' }),                     // 공 쪽으로 미끄러진다
});
const MIRRORED = new Set(['pass', 'shot', 'volley']);

// ───────────────────────── AnimSpec ─────────────────────────

/** 빈 AnimSpec (14.1절의 칸 + 애니메이터가 쓰는 칸). fade −1 = 애니메이터가 규칙으로 정한다 */
export function createSpec() {
  return {
    clip: 'idle', mode: 'loop', ev: null, sEv: 0, sEnd: 0, marks: [0, 1], seg: [0, 0], nSeg: 0,
    at: 0, rate: 1, fade: -1, overlay: null, ovW: 0, ov2: null, ov2W: 0, yawOffset: 0, lift: 0, liftKind: null, liftV: 0,
    cat: 'idle', s: NaN, tMax: Infinity, phase0: 0, cycles: 1, hidden: false, align: null, root: null, key: '',
    // motion.js (14.8절): loco = 걸음 섞임으로 그림 (clip 은 옛 애니메이터용), idleClip = 그 섞임의 서기 클립,
    // upper = 걸음 위 윗몸 층 클립 (upperMode · upperAt · upperRate · upperW), mod = 킥 변형, modFoot = 차는 발 (+1 오른발)
    loco: 0, idleClip: null, upper: null, upperMode: 'state', upperAt: 0, upperRate: 1, upperW: 0, mod: null, modFoot: 1,
    // 말 타기 (motion.js 의 _ride · ride.js): 0 아님 · 1 뛰어오름 · 2 달림 · 3 내림, rideS = 그 시계(틱), rideW = 준비 틱
    ride: 0, rideS: 0, rideW: 1, rideId: null,
    kMax: 2.5, // sync: 접촉까지 클립을 빨리 돌리는 한도 (뛰다가 차는 킥은 작게 — 짧은 준비를 다 돌리지 않고 다리가 곧바로 공으로 간다)
    hand: 0,   // 든 공의 자리: 0 두 손 사이 … 1 오른손 (골키퍼가 던지려고 들어 올릴 때)
    cut: null, cutT: 0,        // 급하게 꺾는 발: 걸음 위에 얹는 클립 'cut_l' | 'cut_r' 과 그 시각 (motion.js 의 _cut)
    style: null, part: null,   // 스타일 상점의 슛 폼 (motion.js 의 _style): 입은 스타일 { shot, drib, … } 과 부분 'shot.charge' | 'shot.firm' | …
  };
}

/** AnimSpec 을 베낀다. 칸을 이름으로 적는다: 배우마다 한 그림에 두 번 부르고, 이름을 돌며 베끼면 그 값의 대부분이 이름 찾기였다. 칸을 더하면 여기도 더한다 */
export function copySpec(d, s) {
  d.clip = s.clip; d.mode = s.mode; d.ev = s.ev; d.sEv = s.sEv; d.sEnd = s.sEnd; d.nSeg = s.nSeg; d.at = s.at; d.rate = s.rate; d.fade = s.fade;
  d.overlay = s.overlay; d.ovW = s.ovW; d.ov2 = s.ov2; d.ov2W = s.ov2W; d.yawOffset = s.yawOffset; d.lift = s.lift; d.liftKind = s.liftKind;
  d.liftV = s.liftV; d.cat = s.cat; d.s = s.s; d.tMax = s.tMax; d.phase0 = s.phase0; d.cycles = s.cycles; d.hidden = s.hidden; d.align = s.align;
  d.root = s.root; d.key = s.key; d.loco = s.loco; d.idleClip = s.idleClip; d.upper = s.upper; d.upperMode = s.upperMode; d.upperAt = s.upperAt;
  d.upperRate = s.upperRate; d.upperW = s.upperW; d.mod = s.mod; d.modFoot = s.modFoot; d.ride = s.ride; d.rideS = s.rideS; d.rideW = s.rideW;
  d.rideId = s.rideId; d.kMax = s.kMax; d.hand = s.hand; d.cut = s.cut; d.cutT = s.cutT; d.style = s.style; d.part = s.part;
  for (let i = 0; i < s.marks.length; i++) d.marks[i] = s.marks[i];
  for (let i = 0; i < s.seg.length; i++) d.seg[i] = s.seg[i];
  return d;
}

function reset(o) {
  o.clip = 'idle'; o.mode = 'loop'; o.ev = null; o.sEv = 0; o.sEnd = 0; o.nSeg = 0; o.at = 0; o.rate = 1; o.fade = -1;
  o.overlay = null; o.ovW = 0; o.ov2 = null; o.ov2W = 0; o.yawOffset = 0; o.lift = 0; o.liftKind = null; o.liftV = 0;
  o.cat = 'idle'; o.s = NaN; o.tMax = Infinity; o.phase0 = 0; o.cycles = 1; o.hidden = false; o.align = null; o.root = null; o.key = '';
  o.loco = 0; o.idleClip = null; o.upper = null; o.upperMode = 'state'; o.upperAt = 0; o.upperRate = 1; o.upperW = 0; o.mod = null; o.modFoot = 1;
  o.ride = 0; o.rideS = 0; o.rideW = 1; o.rideId = null; o.kMax = 2.5; o.hand = 0;
  o.style = null; o.part = null; o.cut = null; o.cutT = 0;
  return o;
}
function set(o, clip, mode, cat) { o.clip = clip; o.mode = mode; o.cat = cat || o.cat; return o; }
function segOf(o, marks, seg) {
  o.mode = 'seg';
  o.nSeg = marks.length;
  for (let i = 0; i < marks.length; i++) { o.marks[i] = marks[i]; o.seg[i] = seg[i]; }
  return o;
}

// ───────────────────────── 작은 도우미 ─────────────────────────

/** 세계 방향 (wx, wz) → 선수 몸 기준 x (+ 왼쪽) */
function localX(p, wx, wz) { return wx * Math.cos(p.yaw) - wz * Math.sin(p.yaw); }

/** 어깨치기의 대상이 몸의 왼쪽인가 (act 방향에서 가장 가까운 상대). 없으면 null */
function bargeLeft(match, p) {
  const a = p.act || {};
  const fx = a.dx ?? Math.sin(p.yaw), fz = a.dz ?? Math.cos(p.yaw);
  let best = null, bd = Infinity;
  for (const q of match.players) {
    if (q.team === p.team) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d > 4 || dx * fx + dz * fz < 0) continue;
    if (d < bd) { bd = d; best = q; }
  }
  return best ? localX(p, best.x - p.x, best.z - p.z) > 0 : null;
}

/** 걸음 클립 이름 (14.3절의 move 줄) */
function locoClip(p) {
  if (p.cutback > 0) return 'run_stop';
  const sp = p.speed || Math.hypot(p.vx || 0, p.vz || 0);
  if (sp < 4.5 && sp > 0.3) {
    const rel = Math.abs(wrap(Math.atan2(p.vx || 0, p.vz || 0) - p.yaw));
    if (rel > (120 * PI) / 180) return 'backpedal';
    if (rel > (60 * PI) / 180) return wrap(Math.atan2(p.vx || 0, p.vz || 0) - p.yaw) > 0 ? 'strafe_l' : 'strafe_r';
  }
  if (sp < 2.2) return 'walk';
  if (p.sprinting) return 'sprint';
  if (p.hasBall) return 'dribble';
  return 'run';
}

/** 서기 클립: 경기 중에는 언제나 준비 자세 (기지개 켜는 idle 은 경기 밖에서만 — 상대가 6 m 안인가로 바꾸면 서서 깜박였다) */
function idleClipOf(p, match, view) {
  if (p.isGK) return 'gk_ready';
  if (p.exhausted) return view && p.state === 'idle' && view.s > FOOT.tired && view.has('tired') ? 'tired' : 'idle';   // 힘이 다해 서 있으면 무릎에 손을 짚는다
  return match.phase === 'play' || match.phase === 'kickoff' ? 'ready' : 'idle';
}

function idleRow(o, p, match, view) {
  const c = idleClipOf(p, match, view);
  o.overlay = 'look_ball'; o.ovW = 1;
  if (p.exhausted && !p.isGK && c !== 'tired') o.overlay = 'pant';
  return set(o, c, 'loop', 'idle');
}

/** 달리는 중의 축구 동작 (football.js 가 고른다): 넘어진 몸을 뛰어넘기 · 급히 꺾기. 그 줄을 채웠으면 true */
function footRow(o, p, match, view) {
  const memo = view.memo, s = view.s, H = FOOT.hop, C = FOOT.cut;
  if (p.state !== 'move') return false;
  if (memo.hop !== undefined && s - memo.hop > H.len + 24) memo.hop = undefined;
  if (memo.hop === undefined && memo.cut === undefined && view.has('hurdle') && hopNow(p, match)) memo.hop = s;
  if (memo.hop !== undefined && s - memo.hop < H.len) {
    set(o, 'hurdle', 'seg', 'air');
    segOf(o, [memo.hop, memo.hop + H.len], [0, Math.min(H.end, view.dur('hurdle'))]);
    return true;
  }
  // [꺾는 발 — 폼 담당] memo.cut = 꺾기 시작한 틱. 줄은 걸음 그대로 두고 cut · cutT 만 적는다 (걸음 위의 층: motion.js 의 _cut)
  if (memo.cut !== undefined && s > memo.cut + C.play + C.rest) memo.cut = undefined;
  if (memo.cut === undefined && view.has('cut_l') && (p.cutback > 0 || !p.isGK)) {
    const side = cutSide(p, !!memo.cutTo) || (p.cutback > 0 ? (wrap(p.yaw - p.pyaw) >= 0 ? 1 : -1) : 0);
    if (!side || side !== memo.cutTo) { memo.cutTo = side; memo.cutAt = s; }                 // 스틱이 한 틱 튄 것은 꺾기가 아니다
    if (side && (p.cutback > 0 || s - memo.cutAt >= C.sure)) { memo.cut = s; memo.cutClip = side > 0 ? 'cut_l' : 'cut_r'; memo.cutTo = 0; memo.cutOut = false; }
  }
  if (memo.cut !== undefined && !memo.cutOut) {
    const u = s - memo.cut, v = Math.hypot(p.vx || 0, p.vz || 0);
    if (u >= C.play || (u >= C.min && v > C.off && p.vx * p.moveX + p.vz * p.moveZ > 0.6 * v)) memo.cutOut = true;
    else { o.cut = memo.cutClip; o.cutT = C.clip[0] + (C.clip[1] - C.clip[0]) * u / C.play; }
  }
  return false;
}

/** 서 있기 · 이동 (공중 · 착지 포함) */
function groundRow(o, p, match, view) {
  if (!p.grounded && p.y > 0.02) {
    if (p.vy > 0) { o.at = -1; return set(o, 'jump', 'hold', 'air'); }
    return set(o, 'air', 'loop', 'air');
  }
  if (view.landTicks >= 0 && view.landTicks < 18) { o.s = view.landTicks; return set(o, 'land', 'state', 'idle'); }
  const sp = p.speed || Math.hypot(p.vx || 0, p.vz || 0);
  if (footRow(o, p, match, view)) return o;
  if (p.cutback > 0 && view.memo.cut === undefined) { o.at = 0.05; o.s = CUTBACK_TICKS - p.cutback; return set(o, 'run_stop', 'state', 'loco'); }
  o.loco = 1; o.idleClip = idleClipOf(p, match, view);   // motion.js 는 아래 clip 대신 속도 · 방향으로 섞는다
  const call = p.state === 'charge' || !view.has('call_ball') ? -1 : callTime(p, match);
  if (call >= 0) { o.upper = 'call_ball'; o.upperMode = 'hold'; o.upperAt = call; o.upperW = 0.9; }   // 공 달라고 손을 든다 (다리는 걸음 그대로)
  if (p.cheer === 'run') { const h = habitOf(match, p.id); o.upper = h.run; o.upperMode = 'loop'; o.upperAt = h.runAt; o.upperRate = h.rate; o.upperW = 0.93; }   // 환호: 넣은 선수에게 달려가는 동료 (stage/venuecam.js · gfx/goalview.js)
  if (p.state === 'idle' || sp < 0.3) return idleRow(o, p, match, view);
  const c = locoClip(p);
  if (c === 'run_stop' && view.memo.cut === undefined) { o.at = 0.05; o.s = (B.player.turn.cutbackTicks || 10) - p.cutback; return set(o, c, 'state', 'loco'); }
  return set(o, c, 'stride', 'loco');
}

// ───────────────────────── 상태별 ─────────────────────────

/**
 * 차는 발: sim 은 접촉 틱에야 act.foot 를 정한다(그 전엔 'R'). 들어올 때 목표 방향으로 미리 골라(sim 의 footFor 와 같은 식 —
 * 목표가 조금이라도 왼쪽이면 왼발, 정면 · 오른쪽이면 오른발. 문턱을 두면 0–7° 왼쪽에서 그림은 오른발, 사건 · 효과는 왼발이었다)
 * 그 동작 내내 지킨다 — 접촉 순간 pass → pass_l 로 다리가 바뀌던 것.
 */
function kickFoot(p, a, view) {
  const memo = view.memo;
  if (memo.kickFoot !== undefined) return memo.kickFoot;
  let f = a.foot === 'L' ? 'L' : 'R';
  const pc = view.prev ? view.prev.cat : null;
  memo.stride = (view.gaitW > 0.6 || (view.gaitW === 0 && (pc === 'loco' || pc === 'move'))) && (a.contact ?? 3) <= 5;   // 걸음 · 꺾기 · 돌기에서 곧바로 차는 짧은 킥
  if (!a.done) {
    let ux = 0, uz = 0;
    if (a.tx !== undefined && a.tz !== undefined) { ux = a.tx - p.x; uz = a.tz - p.z; }
    else if (a.ax !== undefined) { ux = a.ax; uz = a.az; }
    const L = Math.hypot(ux, uz);
    const side = L > 1e-3 ? (Math.sin(p.yaw) * uz - Math.cos(p.yaw) * ux) / L : 0;
    f = side > 0 ? 'L' : 'R';
    // 뛰면서 거의 앞으로 찰 때는 지금 앞으로 나오는 다리로 찬다 (딛고 있는 다리가 3틱 만에 뒤로 갔다 오던 튐). 발 능력치가 있는 선수는 sim 의 발 그대로
    if (view.gaitW > 0.6 && !(p.d && p.d.foot) && Math.abs(side) < STRIDE_KICK) f = view.phi < 0.25 || view.phi >= 0.75 ? 'R' : 'L';
  }
  memo.kickFoot = f;
  return f;
}

/** 이보다 옆으로 차면(각의 사인) 뛰던 다리와 상관없이 목표 쪽 발로 */
const STRIDE_KICK = 0.82;

function kickRow(o, p, view) {
  const a = p.act || {};
  const base = KICK_SUB[p.sub] || 'pass';
  const foot = kickFoot(p, a, view);
  let clip = MIRRORED.has(base) && foot === 'L' ? base + '_l' : base;
  if (base === 'gk_throw') {
    if (view.memo.long === undefined) view.memo.long = view.memo.prevState === 'gkHold' && view.windClip ? view.windClip === 'gk_long' : longThrow(p, a);
    if (view.memo.long && view.has('gk_long')) clip = 'gk_long';
    o.hand = 1;
  }
  set(o, clip, 'sync', 'kick');
  o.ev = base === 'gk_throw' ? 'release' : 'contact';
  o.sEv = a.contact ?? 3;
  o.sEnd = Math.max(o.sEv + 1, p.stateLen || o.sEv + 10);
  if (view.memo.stride) o.kMax = o.sEv <= 3 ? 1.1 : 1.6;     // 뛰다가 차는 킥 (kickFoot)
  o.mod = KICK_MOD[p.sub] || (a.curl ? 'curl' : a.knuckle ? 'knuckle' : a.cross ? 'cross' : (a.style && KICK_MOD[a.style]) || null);
  o.modFoot = foot === 'L' ? -1 : 1;
  if (view.st && p.sub === 'shot') { o.style = view.st; o.part = a.oneTouch ? 'shot.first' : o.mod === 'curl' ? 'shot.curl' : o.mod === 'knuckle' ? 'shot.knuckle' : 'shot.firm'; }   // 슛 폼은 땅 슛 넷에만 (패스 · 칩 · 걷어내기는 그대로)
  return o;
}

/** 슛을 모으는 동안 (걸음은 그대로, 윗몸만). 슛 폼을 입었으면 어느 발로 찰지도 미리 고른다 — 몸을 여는 쪽이 발에 따라 다르다 */
function chargeRow(o, p, match, view) {
  const a = p.act || {};
  if (p.sub === 'special') { o.overlay = 'charge_ki'; o.ovW = clamp(view.s / 12, 0, 1); return o; }
  o.ov2 = o.overlay; o.ov2W = o.ovW; o.overlay = 'charge_lean'; o.ovW = clamp(view.s / Math.max(1, a.max || 60), 0, 1);
  if (view.st && p.sub === 'shot') {
    o.style = view.st; o.part = 'shot.charge';
    const gx = match.teams[p.team].dir * B.field.halfLength - p.x, L = Math.sqrt(gx * gx + p.z * p.z) || 1, F = p.d && p.d.foot;
    const side = (-Math.sin(p.yaw) * p.z - Math.cos(p.yaw) * gx) / L;
    o.modFoot = (F && !F.both && Math.abs(side) < FRONT ? F.main === 'L' : side > 0) ? -1 : 1;
  }
  return o;
}
/** 이만큼 정면이면 센 발로 찬다 (sim 의 footFor 와 같은 각) */
const FRONT = Math.sin((((B.player.foot && B.player.foot.frontDeg) || 10) * PI) / 180);

/** sync 클립이 접촉 앞에서 시각 0 에 기다리거나, 접촉 뒤 끝 자세에 멈추는 틱인가 (그동안은 걸음 · 뜀으로 그린다 — 몸이 움직이는데 얼지 않게) */
function syncIdle(view, c, s, sEv, sEnd) {
  const D = view.dur(c), r = view.speed(c), tEv = Math.min(D, view.tOf(c, 'contact'));
  if (s < sEv) {
    const k = clamp(tEv / r / Math.max(1e-3, sEv / 60), 0.5, 2.5);
    return s < sEv - (tEv * 60) / (r * k) - 2;
  }
  const k = clamp((D - tEv) / r / Math.max(1e-3, (sEnd - sEv) / 60), 0.6, 2.0);
  return s > sEv + ((D - tEv) * 60) / (r * k) + 2;
}

function aerialRow(o, p, view, match) {
  const a = p.act || {};
  const sEv = a.contact ?? 8, sEnd = Math.max(sEv + 1, p.stateLen || sEv + 20);
  if (p.sub === 'diving' || p.sub === 'divingHeader') {
    const c = 'sp_header';
    set(o, c, 'seg', 'kick');
    return segOf(o, [0, sEv, sEnd], [Math.min(0.2, view.tOf(c, 'contact') * 0.5), view.tOf(c, 'contact'), Math.min(view.tOf(c, 'body'), view.dur(c))]);
  }
  if (p.sub === 'scissor' || p.sub === 'sideVolley') {
    const c = 'sp_scissor';
    set(o, c, 'seg', 'kick');
    return segOf(o, [0, sEv, sEnd], [Math.min(0.3, view.tOf(c, 'contact') * 0.5), view.tOf(c, 'contact'), Math.min(view.tOf(c, 'land'), view.dur(c))]);
  }
  if (p.sub === 'overhead') {
    const c = 'overhead_kick';
    set(o, c, 'seg', 'kick');
    segOf(o, [0, sEv, sEnd], [Math.min(0.30, view.tOf(c, 'contact') * 0.5), view.tOf(c, 'contact'), view.tOf(c, 'land')]);
    o.yawOffset = PI;
    return o;
  }
  const c = p.sub === 'volley' ? (kickFoot(p, a, view) === 'L' ? 'volley_l' : 'volley') : 'header';
  if (match && syncIdle(view, c, view.s, sEv, sEnd)) { groundRow(o, p, match, view); o.cat = 'air'; return o; }
  set(o, c, 'sync', 'kick');
  if (c === 'header' && (view.picked('header') === 'jump' || p.sub === 'headerShot')) { o.overlay = 'header_nod'; o.ovW = 1; }
  o.ev = 'contact'; o.sEv = sEv; o.sEnd = sEnd;
  if (c !== 'header') {
    o.modFoot = c === 'volley_l' ? -1 : 1;
    if (view.st) { o.style = view.st; o.part = 'shot.first'; }      // 논스톱도 슛 폼으로
  }
  return o;
}

function strikeClip(p, view) {
  const a = p.act || {};
  const style = STRIKE_ANIM[(p.d && p.d.atkStyle) || 'fist'] || STRIKE_ANIM.fist;
  const ground = p.sub === 'jab' || p.sub === 'hook' || p.sub === 'roundhouse';
  const pickName = (v) => (Array.isArray(v) ? (view.has(v[0]) ? v[0] : v[1]) : v);
  return pickName(a.counter && ground ? style.counter : style[p.sub] || style.jab);
}

function strikeRow(o, p, view) {
  const a = p.act || {};
  set(o, strikeClip(p, view), 'sync', 'strike');
  o.ev = 'hit';
  o.sEv = a.startup ?? 5;
  o.sEnd = o.sEv + (a.active ?? 3) + (a.recovery ?? 12);
  o.key = 'chain' + (a.chain ?? 0);
  return o;
}

function bargeRow(o, p, match, view) {
  const memo = view.memo;
  if (memo.bargeLeft === undefined) memo.bargeLeft = bargeLeft(match, p);
  const a = p.act || {};
  const c = memo.bargeLeft ? 'shoulder' : 'shoulder_r';
  set(o, c, 'seg', 'strike');
  // 돌진하는 동안 어깨를 거의 다 넣은 채로 가서, 몸이 정말 닿는 틱(act.hitAt)에 가장 깊은 자세가 온다. 못 닿으면 활성의 끝
  const st = a.startup ?? 3, ac = a.active ?? 10, end = Math.max(st + ac + 1, p.stateLen || st + ac + (a.recovery ?? 14));
  const at = a.hitAt >= 0 ? Math.max(st + 0.5, a.hitAt) : st + ac, tHit = view.tOf(c, 'hit'), D = view.dur(c);
  return segOf(o, [0, st, at, end], [0, tHit * 0.88, tHit, Math.min(D, tHit + (end - at) / 60)]);
}

function slideRow(o, p, view) {
  const memo = view.memo, a = p.act || {};
  if (memo.slideLeft === undefined) memo.slideLeft = !!(view.ball && view.ball.x > 0);
  const c = memo.slideLeft ? 'slide_tackle_l' : 'slide_tackle';
  const st = a.startup ?? 5, ac = a.active ?? 24, end = Math.max(st + ac + 1, p.stateLen || st + ac + (a.recovery ?? 18));
  const D = view.dur(c);
  set(o, c, 'seg', 'strike');
  return segOf(o, [0, st, st + ac, end], [0, Math.min(0.30, D), Math.min(1.10, D), Math.min(1.63, D)]);      // 0.30초 = 다리를 가장 멀리 뻗은 자세 (공 · 다리에 닿는 틱)
}

function staggerRow(o, p, match) {
  const a = p.act || {};
  o.cat = 'hit';
  if (p.sub === 'light') {
    // 가볍게 맞음: 다리는 걸음 섞임 그대로(달리다 맞아도 멈춰 서지 않게), 윗몸만 hit_light (motion.js — 옛 애니메이터는 clip)
    o.at = 0.02;
    if (match) { o.loco = 1; o.idleClip = idleClipOf(p, match); o.upper = 'hit_light'; o.upperAt = 0.02; o.upperW = 0.85; }
    return set(o, 'hit_light', 'state');
  }
  if (p.sub === 'stumble') { o.at = 0.02; o.rate = 1.2; return set(o, 'stumble', 'state'); }
  if (a.from === 'left') { o.at = 0.02; return set(o, 'stagger', 'state'); }
  if (a.from === 'right') { o.at = 0.02; return set(o, 'stagger_r', 'state'); }
  o.at = 0.08;
  return set(o, 'hit_heavy', 'state');
}

function launchedRow(o, p, view) {
  const c = p.sub === 'blown' ? 'blown_away' : 'launched';
  set(o, c, 'state', 'hit');
  o.at = 0.02;
  if (p.sub === 'spiked') o.rate = 1.6;
  o.tMax = Math.max(0.02, view.tOf(c, 'body') - (c === 'launched' ? 0.05 : 0));
  return o;
}

/** 넉다운의 남은 틱이 36 이하 → getup 의 seg. → 진행값 x (없으면 −1) */
function getupX(p, s) {
  const gt = B.combat.knockdown.getupTicks;
  if (p.state === 'getup') return 36 + s;
  if (p.state !== 'down' || (p.sub !== 'normal' && p.sub !== 'gk')) return -1;
  const total = (p.act && p.act.total) || 0;
  const left = total - gt - s;
  return left <= 36 ? 36 - left : -1;
}

/** rise 클립은 옆(골반 +80°)을 보고 일어선다 — 앞을 보게 골반을 돌린다 (motion.js 가 골반에서, 옛 애니메이터는 뿌리에서) */
const RISE_YAW = -1.4;

function downRow(o, p, view) {
  const s = view.s;
  const memo = view.memo;
  const gk = p.sub === 'gk' || memo.prevSub === 'gk';
  const x = getupX(p, s);
  // 발에 걸려 앞으로 엎어진 몸은 엎드린 자세(rise)에서 일어난다 — getup 상태까지 이어 기억한다
  if (p.state === 'down' && memo.trip === undefined) memo.trip = view.tripped = p.sub === 'normal' && !!p.act && p.act.cause === 'slide' && memo.prevState !== 'launched' && view.has('trip');
  if (x >= 0) {
    // 일어나기의 시각은 진행값 x (넉다운 마지막 36틱 + getup 24틱)로 — 상태 틱 s 로 재면 0.6초 일찍 섰다가 다시 누웠다
    const c = gk || view.tripped ? 'rise' : 'getup';
    set(o, c, 'seg', 'hit');
    o.s = x;
    if (c === 'rise' && view.picked('rise') === 'rise') o.yawOffset = RISE_YAW;
    return segOf(o, [0, 36 + B.combat.knockdown.getupTicks], [0, view.dur(c)]);
  }
  if (p.state === 'getup') { set(o, 'getup', 'seg', 'hit'); return segOf(o, [0, 1], [0, view.dur('getup')]); }
  if (p.sub === 'tech') { o.at = 0.3; return set(o, 'roll', 'state', 'hit'); }
  if (p.sub === 'gk') { o.at = 0; if (view.picked('rise') === 'rise') o.yawOffset = RISE_YAW; return set(o, 'rise', 'hold', 'hit'); }
  if (memo.prevState === 'launched') { o.at = 0; return set(o, 'getup', 'hold', 'hit'); }
  if (memo.trip) {
    // 걸려 넘어짐: 두 손을 앞으로 뻗으며 엎어지고, 그대로 엎드려 있다가 일어난다
    if ((s / 60) * view.speed('trip') < view.dur('trip')) return set(o, 'trip', 'state', 'hit');
    o.at = 0; o.fade = 0.16;
    if (view.picked('rise') === 'rise') o.yawOffset = RISE_YAW;
    return set(o, 'rise', 'hold', 'hit');
  }
  // 땅에서 바로 쓰러짐: knockdown 을 2배속으로 몸이 닿을 때까지, 그 뒤 getup 의 처음 자세
  const tBody = view.tOf('knockdown', 'body');
  if ((s / 60) * view.speed('knockdown') * 2 < tBody) { o.rate = 2; return set(o, 'knockdown', 'state', 'hit'); }
  o.at = 0; o.fade = 0.15;
  return set(o, 'getup', 'hold', 'hit');
}

function stunRow(o, p) {
  o.cat = 'hit';
  switch (p.sub) {
    case 'freeze': o.at = 0.4; return set(o, 'block', 'hold');
    case 'shock': return set(o, 'shocked', 'loop');
    case 'burn': o.rate = 1.4; return set(o, 'burn_hop', 'loop');
    default: return set(o, 'stun', 'loop');
  }
}

/** 이보다 높이 오는 공은 손끝으로 넘긴다 (m) */
const GK_TIP_Y = 2.0;
/** 이보다 멀리 던지면 온몸으로 멀리 던지기 (m) */
const GK_LONG = 15;
function longThrow(p, a) { return a.tx !== undefined && Math.hypot(a.tx - p.x, a.tz - p.z) > GK_LONG; }

/**
 * 공을 안은 골키퍼: ① 잡은 동작의 뒤를 잇는다(떠안기 · 높이 잡기는 그 클립의 접촉부터, 몸을 날렸으면 무릎에서 일어서기, 발밑 공은 덮치기 · 뛰며 줍기)
 * ② 안고 서 있기 ③ 곧 던질 틱이 다가오면 팔을 뒤로 당겨 기다린다 — 3틱짜리 던지기가 안은 자세에서 튀어나오던 것
 */
/** 잡은 뒤 그 클립을 더 트는 시간(초) — 곧바로 가슴으로 끌어안는다 (미는 자세나 두 팔을 벌린 자세로 공만 떠 있지 않게). 없으면 클립 끝까지 */
const GK_PULL = Object.freeze({ gk_parry: 0.12, gk_scoop: 0.2, gk_scoop_run: 0.1, gk_smother: 0.5 });

function gkHoldRow(o, p, match, view) {
  const memo = view.memo, s = view.s;
  o.cat = 'gk';
  if (memo.hold0 === undefined) {
    memo.hold0 = ''; memo.t0 = 0; memo.n = 0; view.windClip = null;
    const from = memo.prevState, low = view.ballY < 0.75, v = p.speed || 0;
    if (from === 'gkDive' && (memo.prevSub === 'L' || memo.prevSub === 'R')) { if (view.has('getup')) { memo.hold0 = 'getup'; memo.t0 = Math.min(0.75, view.dur('getup')); } }
    else if (from === 'gkDive') memo.hold0 = view.gkClip && view.gkClip !== 'block_hit' && view.gkClip !== 'gk_tip' ? view.gkClip : '';
    else if (low) memo.hold0 = v > 2.6 && view.has('gk_scoop_run') ? 'gk_scoop_run' : view.has('gk_smother') ? 'gk_smother' : 'gk_scoop';
    else memo.hold0 = view.has('gk_parry') ? 'gk_parry' : '';
    if (memo.hold0) {
      const c = memo.hold0;
      if (c !== 'getup') memo.t0 = view.tOf(c, 'contact');
      const pull = GK_PULL[c] || 0;
      memo.t1 = pull ? Math.min(view.dur(c), memo.t0 + pull) : view.dur(c);
      memo.n = pull ? Math.round(pull * 60) : Math.min(26, ((memo.t1 - memo.t0) / view.speed(c)) * 60);
    }
  }
  if (memo.hold0 && s < memo.n) { set(o, memo.hold0, 'seg'); return segOf(o, [0, memo.n], [memo.t0, memo.t1]); }
  // 던질 채비 (AI 는 minTicks, 사람 팀의 골키퍼는 maxTicks 부터 스스로 내준다)
  const G = B.gk.hold, at = match && match.teams[p.team].human >= 0 ? G.maxTicks : G.minTicks;
  if (match && s > at - 14 && s > memo.n) {
    if (memo.wind === undefined) { const q = throwMate(match, p); memo.wind = q ? (Math.hypot(q.x - p.x, q.z - p.z) > GK_LONG && view.has('gk_long') ? 'gk_long' : 'gk_throw') : ''; memo.w0 = s; }
    if (memo.wind) {
      const c = memo.wind, te = view.tOf(c, 'release'), t1 = te - 0.1;
      view.windClip = c;
      set(o, c, 'seg');
      o.hand = clamp((s - memo.w0) / 10, 0, 1);
      o.fade = 0.16;
      return segOf(o, [memo.w0, memo.w0 + 14], [Math.max(0, t1 - 0.2), t1]);
    }
  }
  o.rate = 0.3;
  if (memo.hold0 && memo.hold0 !== 'gk_parry' && GK_PULL[memo.hold0] && s < memo.n + 6) o.fade = 0.4;       // 굽힌 몸을 한 번에 펴지 않고 들어 올리며 일어선다
  return set(o, 'carry', 'loop');
}

/**
 * 공이 닿는 순간에 손이 공에 가 있게 하는 무게: 닿기 4틱 앞에서 차올라 닿고 8틱 뒤에 빠진다 (POLISH_SPEC 4.5).
 * 가까운 공은 몸을 던지고 1–8틱 만에 닿으므로 다이빙의 예정 틱(stateLen)이 아니라 공이 오는 빠르기로 센다. 놓친 공은 지나간 때부터 빠진다
 */
const HAND = B.gk.armReach + B.player.radius + B.ball.radius, UP = 4, DOWN = 8, SNAP = 5, PASS = [0.3, 0.95];      // PASS = 공이 몸에서 이만큼(m)보다 가까우면 팔이 따라가지 않는다. SNAP = 몸을 던지고 이만큼의 틱에 걸쳐 차오른다: 더 빠르면 팔이 튄다 (animprobe gk_dive)
function reachW(p, view, match) {
  const m = view.memo, s = view.s, b = match && match.ball, first = smoothstep(0, SNAP, s + 1);      // t0 = 공이 닿은 틱, w0 = 마지막 무게 (이 상태에서는 다른 쓰임이 없다)
  if (m.t0 === undefined) {
    if (p.act && p.act.result === 'pending') {
      if (!b || b.mode !== 'free') return (m.w0 = 0);
      const dx = p.x - b.x, dz = p.z - b.z, vx = b.vx || 0, vz = b.vz || 0, d = Math.sqrt(dx * dx + dz * dz);
      if (vx * dx + vz * dz < 0) return (m.w0 = Math.max(0, (m.w0 || 0) - 1 / DOWN));      // 이미 지나간 공은 쫓지 않는다: 팔이 뒤로 휙 돌아간다
      const near = smoothstep(0, 1, 1 - ((d - HAND) / Math.max(4, Math.sqrt(vx * vx + vz * vz))) * ((B.tickRate || 60) / UP));
      return (m.w0 = Math.min(first, near) * smoothstep(PASS[0], PASS[1], d));      // 몸 곁을 스쳐 지나가는 공을 따라 팔이 휘둘리지 않게
    }
    m.t0 = s; m.w0 = Math.min(first, (m.w0 || 0) + 0.35);
  }
  return m.w0 * clamp(1 - (s - m.t0) / DOWN, 0, 1);
}

function gkDiveRow(o, p, view, match) {
  const a = p.act || {};
  const len = Math.max(2, p.stateLen || 40), rec = B.gk.diveRecoverTicks;
  const sEv = Math.max(1, len - rec);
  if (p.sub === 'L' || p.sub === 'R') {
    const c = p.sub === 'L' ? 'gk_dive_l' : 'gk_dive_r';
    const D = view.dur(c);
    // 계약과 다름: 14.3절의 seg [0.17, 0.97, 1.33] 은 지금 클립(0.9초)보다 길다 — 몸이 닿는 순간(body)과 클립 끝으로 줄인다
    const tBody = Math.min(0.97, view.tOf(c, 'body'), D);
    // 몸이 닿고 4틱 뒤부터 회복 틱 동안 getup 의 무릎 꿇은 자세(0.75초)에서 일어선다 — 누운 채 서기로 바로 섞이지 않게
    const sRise = sEv + 4;
    if (view.s > sRise && len - sRise >= 6 && view.has('getup')) {
      set(o, 'getup', 'seg', 'gk');
      return segOf(o, [sRise, len], [Math.min(0.75, view.dur('getup')), view.dur('getup')]);
    }
    set(o, c, 'seg', 'gk');
    segOf(o, [0, sEv, len], [Math.min(0.17, tBody * 0.5), tBody, Math.min(1.33, D)]);
    o.overlay = 'reach_ball';
    const w = reachW(p, view, match);
    o.ovW = view.memo.t0 !== undefined ? w : Math.max(w, clamp(view.s / (0.6 * sEv), 0, 1) * (view.s < sEv ? 1 : clamp(1 - (view.s - sEv) / DOWN, 0, 1)));
    return o;
  }
  // 몸 앞으로 오는 공: 낮으면 떠안기, 가슴 높이는 두 손으로 막기, 높으면 잡기, 아주 높으면 손끝으로 넘기기.
  // 들어올 때 한 번 고르고 지킨다 — 쳐 내는 틱(act.punch)에 다른 클립으로 바뀌며 팔이 튀던 것
  const memo = view.memo;
  if (!memo.gkClip) {
    memo.gkClip = a.h === 'high' ? (a.ty > GK_TIP_Y && view.has('gk_tip') ? 'gk_tip' : 'gk_catch_high') : a.h === 'mid' && view.has('gk_parry') ? 'gk_parry' : a.h === 'mid' && !a.punch ? 'block_hit' : 'gk_scoop';
    view.gkClip = memo.gkClip;
  }
  if (memo.gkClip === 'block_hit') { o.at = 0.03; return set(o, 'block_hit', 'state', 'gk'); }
  set(o, memo.gkClip, 'sync', 'gk');
  o.ev = 'contact'; o.sEv = sEv; o.sEnd = len;
  o.overlay = 'reach_ball'; o.ovW = reachW(p, view, match);
  return o;
}

/** 한 번 튼 뒤 끝났으면 다음 클립으로 (wave → idle 같은 것) */
function onceThen(o, view, clip, next, nextMode, at = 0) {
  const D = view.dur(clip), r = view.speed(clip);
  if (at + (view.s / 60) * r >= D) return set(o, next, nextMode);
  o.at = at;
  return set(o, clip, 'state');
}

/**
 * 그 영웅의 축하 (party.js) 를 시계 s0 부터. 'party' 묶음이 아직 오지 않았으면 sim 이 고른 예전 축하로.
 * 끝나면 끝 자세 그대로('hold') 있거나 다음 클립을 돌린다
 */
/** 축하 묶음을 아직 못 받았을 때의 축하 번호(0–3). sim 이 고른 것을 따르되, 한 경기에서 바로 앞 골과 같으면 다음 것으로 넘긴다 (보기 전용 — sim 의 값은 그대로다).
 *  골 장면은 골마다 새 껍데기(gfx/shell.js)로 그리므로, 껍데기가 함께 지니는 rng 를 그 경기의 이름으로 쓴다 */
const shownIn = new WeakMap();
function partyAt(match, i) {
  if (!match || !match.goal) return i;
  const key = match.rng || match;
  let m = shownIn.get(key);
  if (!m) shownIn.set(key, m = { goal: null, at: -1 });
  if (m.goal !== match.goal) { m.goal = match.goal; m.at = i === m.at ? (i + 1) % CELEBRATE.length : i; }
  return m.at;
}

/** 한 동작에서 다음 환호로 넘어갈 때의 작은 뜀 (m): 발 자리가 달라 선 채로 바꾸면 발이 미끄러진다 */
const skipAt = (t) => (t > 0 && t < 14 ? 0.05 * Math.sin((Math.PI * t) / 14) : 0);

/** 일반 선수의 축하 묶음을 아직 못 받았을 때: 언제나 있는 절차 자세 넷 (CELEBRATE 처럼 골마다 바뀐다) */
const PLAIN = [{ clip: 'proc:st_fist', then: 'proc:mt_arms', n: 1 }, { clip: 'proc:st_punch', then: 'proc:mt_arms', n: 2 }, { clip: 'proc:st_wide', then: 'hold', n: 1 }, { clip: 'proc:st_point', then: 'hold', n: 1 }];

/** 끝에서 맨몸으로 돌아와 서 있는 클립은 그 앞에서 다음 환호로 넘어간다 (쓰는 몫) */
const CUT = { flex: 0.77, celebrate_backflip: 0.78 };

function partyRow(o, view, i, s0, match) {
  const memo = view.memo;
  if (!memo.party) { const P = partyOf(view.who); memo.party = P.clip.startsWith('proc:') || view.has(P.clip) ? P : PARTY[view.who] ? { clip: CELEBRATE[partyAt(match, i)], then: 'cheer', n: 1 } : PLAIN[partyAt(match, i)]; }
  const P = memo.party, D = view.dur(P.clip) * (CUT[P.clip] || 1), len = Math.max(1, (D / view.speed(P.clip)) * 60), s = Math.max(0, view.s - s0);
  if (P.clip === 'cheer' || P.clip === 'party_applaud' || P.clip === 'party_wave') return set(o, P.clip, 'loop');
  if (s >= len * P.n) {
    if (P.then === 'hold') { o.at = -1; return set(o, P.clip, 'hold'); }
    if (P.then.startsWith('proc:') && !P.then.startsWith('proc:mt_')) { o.s = s - len * P.n; return set(o, P.then, 'state'); }
    if (P.then.startsWith('proc:mt_')) { o.fade = 0.2; o.lift = skipAt(s - len * P.n); }
    return set(o, P.then, 'loop');
  }
  const k = Math.floor(s / len);
  set(o, P.clip, 'seg');
  return segOf(o, [s0 + k * len, s0 + (k + 1) * len], [0, D]);
}

/**
 * 산 세리머니 (stylecele.js 의 줄 C) 를 시계 s0 부터: 첫 클립을 n 번 → 끝 자세 그대로('hold') · 계속('loop') · 이어지는 클립.
 * 도는 클립은 제 시계(loop)로 돌고, 한 번 하는 클립은 상태 시계(state)로 튼다. travel 이 있으면 다리는 걸음 섞임이고 자리는 stage/venuecam.js 가 옮긴다
 */
function celeRow(o, view, C, s0) {
  const s = Math.max(0, view.s - s0);
  o.fade = C.fade;
  if (C.travel) { o.loco = 1; o.idleClip = 'idle'; o.upper = 'proc:st_stroll'; o.upperMode = 'loop'; o.upperW = 0.8; return set(o, C.clip, 'stride'); }
  if (C.then === 'loop') return set(o, C.clip, 'loop');
  const D = view.dur(C.clip) * (CUT[C.clip] || 1), len = Math.max(1, (D / view.speed(C.clip)) * 60);
  if (C.then !== 'hold' && s >= len * C.n) { o.fade = 0.2; o.lift = skipAt(s - len * C.n); return set(o, C.then, 'loop'); }
  if (C.n > 1) { const k = Math.min(C.n - 1, Math.floor(s / len)); set(o, C.clip, 'seg'); return segOf(o, [s0 + k * len, s0 + (k + 1) * len], [0, D]); }
  o.s = s;
  return set(o, C.clip, 'state');
}

/** 환호의 섞기 시간(초): 환호끼리 · 달리기에서 안기로 · 안기에서 나올 때 */
const CHEER_FADE = 0.18, HUG_IN = 0.18, HUG_OUT = 0.22;
const ARMS = 0, CLAP = 1, FIST = 2;        // party.js 의 CHEERS 차례
/** 곁의 동료 둘의 환호 [처음: 첫째, 둘째, 그다음: 첫째, 둘째]. 줄은 넣은 선수의 갈래 (없음 · 두 팔 · 손뼉 · 주먹 — party.js 의 starKind): 셋이 늘 서로 다르다 */
const MATE = [[FIST, CLAP, CLAP, ARMS], [FIST, CLAP, CLAP, FIST], [FIST, ARMS, ARMS, FIST], [ARMS, CLAP, CLAP, ARMS]];

/** 그 선수의 버릇으로 환호 하나를 돌린다 */
function cheerLoop(o, h, kind, fade = CHEER_FADE) { o.rate = h.rate; o.fade = fade; return set(o, h.clips[kind], 'loop'); }

/**
 * 골을 함께 기뻐하는 동료 (STYLE_SPEC 7.3). 곁으로 달려오는 둘에게는 골 장면이 껍데기에 cheer · cheerT(그 값이 된 뒤의 틱) · cheerK(첫째 0 · 둘째 1) · cheerNo(넣은 선수의 환호의 갈래 — 둘은 이것을 피한다)를 적는다.
 * 나머지는 제자리에서: 저마다 늦게 시작하고, 104틱에 화면이 넘어가면 환호를 바꾼다
 */
function mateRow(o, p, view, match) {
  const h = habitOf(match, p.id), s = match.goalTick >= 0 ? match.tick - match.goalTick : view.s, t = p.cheerT || 0;      // goalTick 은 다시 보기에만 있다 (replay.js)
  if (p.cheer === 'stop') { o.fade = 0.22; o.s = t; return set(o, /_l$/.test(p.cheerV) ? 'proc:mt_stop_l' : 'proc:mt_stop', 'state'); }                              // 달려와 한 발을 앞에 디디며 멈춘다
  if (p.cheer === 'wait') { o.fade = 0.14; o.s = t; return set(o, 'proc:mt_open', 'state'); }                              // 먼저 와서 팔을 벌리고 기다린다
  if (p.cheer === 'hug') { o.fade = HUG_IN; o.s = t; return set(o, (p.cheerK ? 'proc:mt_hugb' : 'proc:mt_hug') + (p.cheerV || ''), 'state'); }
  if (p.cheer === 'part') {                                                   // 팔부터 풀고 물러난 뒤에야 다음 환호로 팔을 든다
    const u = parting(t);
    o.lift = HUG.hop * 4 * u * (1 - u);
    if (t < HUG.cheer) { o.fade = 0.12; o.s = t; return set(o, /_l$/.test(p.cheerV) ? 'proc:mt_part_l' : 'proc:mt_part', 'state'); }
    return cheerLoop(o, h, MATE[p.cheerNo + 1 || 0][2 + (p.cheerK ? 1 : 0)], HUG_OUT);
  }
  if (p.cheer === 'star') return cheerLoop(o, h, FIST);                        // 자책골의 가운데 사람
  if (p.cheer === 'baby') { o.fade = 0.25; if (!p.cheerK) o.phase0 = 0.125; return set(o, 'proc:st_baby', 'loop'); }         // 셋이 함께 어르되 박자는 조금씩 어긋난다
  if (p.cheerK !== undefined) return cheerLoop(o, h, MATE[p.cheerNo + 1 || 0][(p.cheerK ? 1 : 0) + (t < HUG.swap ? 0 : 2)]);   // 안지 않는 골: 도착하자마자 저마다
  if (s < h.late) return set(o, 'ready', 'loop');
  const cut = s >= CELEBRATE_WAIT - 24;                                        // 화면이 넣은 선수에게로 넘어갔다
  if (p.isGK) return cheerLoop(o, h, cut ? ARMS : FIST);
  return cheerLoop(o, h, cut ? (h.kind === FIST ? CLAP : FIST) : s < 60 + h.late ? ARMS : h.kind === FIST ? ARMS : h.kind);
}

/** 경기가 끝난 뒤의 이긴 팀. sim 은 stateTick 을 멈춰 두므로 단계의 시계로 늦게 시작하고, 1.6초마다 저마다 다른 때에 환호를 바꾼다 */
function winnerRow(o, p, match) {
  const h = habitOf(match, p.id), t = match.phase === 'fulltime' ? match.phaseTick : 1e3;
  if (t < h.late) return set(o, 'ready', 'loop');
  return cheerLoop(o, h, (h.kind + Math.floor((t + h.late * 4) / 96)) % 3);
}

/** 아쉬워하는 몸짓 하나 (party.js 의 sadOf). 묶음이 오기 전 · head_down 은 고개만 떨군다 */
function sadRow(o, view, c) {
  if (c !== 'head_down' && view.has(c)) {
    if (c === 'sad_head') { o.phase0 = 0; return set(o, c, 'loop'); }
    if (c !== 'party_shrug') return set(o, c, 'state');
    onceThen(o, view, c, 'idle', 'loop');
    if (o.clip === c) return o;
  }
  o.overlay = 'head_down'; o.ovW = 1;
  return set(o, 'idle', 'loop');
}

function emoteRow(o, p, view, match) {
  const lead = !!(p.act && p.act.lead);
  o.cat = 'emote';
  const sub = p.sub || 'wait';
  if (sub === 'intro') return lead ? onceThen(o, view, 'wave', 'idle', 'loop') : set(o, 'ready', 'loop');
  if (sub.startsWith('celebrate')) {
    if (!lead) return mateRow(o, p, view, match);
    // 넣은 선수는 공이 그물에 박히는 것을 지켜보고 주먹을 한 번 당긴 뒤 두 팔을 들었다가, 카메라가 오는 박자에 제 축하를 시작한다 (FEEL F-11 · F-12)
    if (view.s < CELEBRATE_WAIT) return view.s < CELEBRATE_ARMS ? set(o, 'ready', 'loop') : cheerLoop(o, habitOf(match, p.id), view.s < CELEBRATE_ARMS + 78 ? FIST : ARMS);
    if (view.cele) return celeRow(o, view, view.cele, CELEBRATE_WAIT);        // 상점의 세리머니 (chars.js 가 골 장면에서 적는다)
    return partyRow(o, view, clamp((Number(sub.slice(9)) || 1) - 1, 0, 3), CELEBRATE_WAIT, match);
  }
  if (sub.startsWith('defeat')) {
    const i = clamp((Number(sub.slice(6)) || 1) - 1, 0, 2);
    if (!lead) return p.isGK ? set(o, 'kneel_down', 'state') : sadRow(o, view, sadOf(view.who, i));   // 골을 내준 골키퍼는 주저앉는다 (F-12 — 보기 전용)
    const [c, m] = DEFEAT[i];
    return set(o, c, m === 'hold' ? 'state' : 'loop');
  }
  if (sub === 'victory') return winnerRow(o, p, match);
  if (sub === 'lose') return lead ? set(o, 'kneel_down', 'state') : sadRow(o, view, sadOf(view.who));
  return set(o, 'idle', 'loop');
}

// ── 필살기 (14.5절) ──

/**
 * 단계(act.stage) 시계. 계약은 단계가 바뀌어도 stateTick 을 되돌리지 않지만(5장 setState 만 되돌린다), 되돌리는 sim 과
 * 단계가 예정(windup · active 의 길이)보다 일찍 바뀌는 경우(회전목마)에도 그림이 뒤로 튀지 않도록 단계의 시작을 memo 에 적는다.
 * → { st: 이 단계에 들어온 뒤의 틱, rel: release(active 의 시작) 뒤의 틱 }
 */
const CLOCK = { st: 0, rel: 0 };
function stageClock(p, s, memo) {
  const a = p.act || {};
  if (memo.sLast !== undefined && s < memo.sLast - 0.5) memo.base = (memo.base || 0) + memo.sLast;
  memo.sLast = s;
  const c = s + (memo.base || 0);
  if (memo.stage !== a.stage) {
    const off = a.stage === 'active' ? a.windup || 0 : a.stage === 'recovery' ? (a.windup || 0) + (a.active || 0) : 0;
    const prev = memo.stage;
    memo.stage = a.stage;
    memo.stageAt = c >= off ? off : memo.cLast !== undefined && memo.cLast <= c ? memo.cLast : c;
    if (a.stage === 'active') memo.relAt = memo.stageAt;
    else if (a.stage === 'recovery' && (prev !== 'active' || memo.relAt === undefined)) memo.relAt = memo.stageAt - (a.active || 0);
  }
  memo.cLast = c;
  CLOCK.st = Math.max(0, c - memo.stageAt);
  CLOCK.rel = memo.relAt === undefined ? 0 : Math.max(0, c - memo.relAt);
  return CLOCK;
}

function launchMain(L, view) {
  if (view.has(L.main)) return { pre: L.pre, main: L.main };
  return { pre: L.fallback[0], main: L.fallback[1] };
}

function launchRow(o, p, view) {
  const a = p.act, L = LAUNCH_ANIM[a.launch];
  const { pre, main } = launchMain(L, view);
  const W = Math.max(1, a.windup || 1), s = view.s;
  const ultPre = a.ultPre || 0, preV = a.pre || 0;
  const tEv = view.tOf(main, L.ev);
  o.yawOffset = L.yawOffset || 0;
  o.cat = 'special';
  if (a.stage === 'windup') {
    const u = s / W, v = clamp((u - ultPre) / (1 - ultPre || 1), 0, 1);
    o.align = 'pre';
    o.liftV = v;
    if (ultPre > 0 && u < ultPre) {
      set(o, 'cast_big', 'seg');
      o.fade = 0.1;
      return segOf(o, [0, ultPre * W], [Math.min(0.57, view.dur('cast_big')), Math.min(1.70, view.dur('cast_big'))]);
    }
    const sPre = W * (ultPre + preV * (1 - ultPre));
    if (pre && v < preV) {
      if (pre.cycles) {
        const D = view.dur(pre.clip);
        set(o, pre.clip, 'seg');
        o.cycles = pre.cycles;
        return segOf(o, [W * ultPre, sPre], [0, D * pre.cycles]);   // 순환 클립이므로 애니메이터가 D 로 감는다
      }
      const t1 = pre.t1 != null ? pre.t1 : view.tOf(pre.clip, pre.ev);
      set(o, pre.clip, 'seg');
      return segOf(o, [W * ultPre, sPre], [pre.t0 || 0, t1]);
    }
    set(o, main, 'seg');
    o.ev = L.ev; o.lift = L.lift; o.liftKind = 'pre';
    o.root = LAUNCH_ROOT[main] || null;
    return segOf(o, [sPre, W], [0, tEv]);
  }
  // 발동 뒤: 접촉 시각부터 끝까지 state 로
  set(o, main, 'state');
  o.at = tEv;
  o.s = stageClock(p, s, view.memo).rel;
  o.ev = L.ev; o.lift = L.lift; o.liftKind = 'post';
  o.align = 'post';
  o.root = LAUNCH_ROOT[main] || null;
  return o;
}

function guardRow(o, p, match, view) {
  const a = p.act, G = GUARD_ANIM[a.guard];
  o.cat = 'special';
  if (!G) return idleRow(o, p, match);
  const tEv = G.ev === 'grab' ? (view.tOf(G.clip, 'grab') || 0.6 * view.dur(G.clip)) : view.tOf(G.clip, G.ev);
  if (a.stage === 'windup') {
    set(o, G.clip, 'seg');
    return segOf(o, [0, Math.max(1, a.windup || 1)], [Math.min(G.t0, tEv), tEv]);
  }
  const st = stageClock(p, view.s, view.memo).rel;
  if (G.after === 'carry') { o.rate = 0.3; return set(o, 'carry', 'loop'); }
  if (G.after === 'hold') {
    if (G.end && a.stage === 'recovery') { o.s = stageClock(p, view.s, view.memo).st; return set(o, G.end, 'state'); }
    o.at = -1;
    return set(o, G.clip, 'hold');
  }
  o.at = tEv; o.s = st;
  return set(o, G.clip, 'state');
}

function archRow(o, p, match, view, table) {
  const a = p.act, row = table[a.archetype];
  if (!row) return groundRow(o, p, match, view);
  const c = row[a.stage] || row.windup;
  o.cat = 'special';
  const st = stageClock(p, view.s, view.memo).st;
  const stageLen = Math.max(1, a.stage === 'windup' ? a.windup || 1 : a.stage === 'active' ? a.active || 1 : a.recovery || 1);
  if (c.next || c.loco) { groundRow(o, p, match, view); if (c.overlay) { o.overlay = c.overlay; o.ovW = clamp(st / 8, 0, 1); } if (c.fade) o.fade = c.fade; return o; }
  if (c.hidden) { o.hidden = true; return set(o, c.clip, 'loop'); }
  if (c.split) {
    const [frac, first, second] = c.split;
    const W = Math.max(1, a.windup || 1);
    if (st < frac * W) { o.s = st; return set(o, first.clip, 'state'); }
    set(o, second.clip, 'sync');
    o.ev = second.ev; o.sEv = W; o.sEnd = W + (a.active || 0) + (a.recovery || 0);
    o.s = view.s;
    return o;
  }
  if (c.mode === 'cont') {
    // 준비 동작의 sync 를 그대로 이어 간다 (상태 전체에 걸친 시각)
    set(o, c.clip, 'sync');
    o.ev = c.clip === 'plunge' ? 'hit' : 'release';
    o.sEv = a.windup || 1; o.sEnd = (a.windup || 1) + (a.active || 0) + (a.recovery || 0);
    return o;
  }
  if (c.mode === 'sync') {
    set(o, c.clip, 'sync');
    o.ev = c.ev; o.sEv = Math.max(1, a.windup || 1); o.sEnd = o.sEv + (a.active || 0) + (a.recovery || 0);
    return o;
  }
  if (c.mode === 'seg') {
    set(o, c.clip, 'seg');
    const D = view.dur(c.clip);
    o.s = st;
    return segOf(o, [0, stageLen], [Math.min(c.seg[0], D), Math.min(c.seg[1], D)]);
  }
  set(o, c.clip, c.mode);
  if (c.at != null) o.at = c.at;
  if (c.fade) o.fade = c.fade;
  if (c.mode === 'state') o.s = st;
  if (a.archetype === 'ride') {
    const sp = view.special(a.id), sm = sp && sp.summon;
    // 말: 앉는다. 자세 · 높이는 motion.js 의 _ride 가 말과 같은 시계(ride.js)로 정한다. 다른 탈것은 예전대로 그 위에 선다
    if (sm === 'war_horse') { o.ride = a.stage === 'windup' ? 1 : a.stage === 'active' ? 2 : 3; o.rideS = a.stage === 'recovery' ? st : view.s; o.rideW = Math.max(1, a.windup || 1); o.rideId = a.id; }
    else if (c.lift === 'mount') o.lift = MOUNT_LIFT[sm] ?? 1.2;
  }
  return o;
}

function specialRow(o, p, match, view) {
  const a = p.act || {};
  if ((p.sub === 'shot' || p.sub === 'ultimate') && a.launch && LAUNCH_ANIM[a.launch]) return launchRow(o, p, view);
  if (p.sub === 'save' && a.guard) return guardRow(o, p, match, view);
  if (p.sub === 'dribble') return archRow(o, p, match, view, DRIBBLE_ANIM);
  if (p.sub === 'defense') return archRow(o, p, match, view, DEFENSE_ANIM);
  if (p.sub === 'save') { set(o, 'gk_catch_high', 'sync', 'gk'); o.ev = 'contact'; o.sEv = Math.max(1, a.windup || 1); o.sEnd = o.sEv + (a.active || 0) + (a.recovery || 0); return o; }
  // 발동 동작이 없는 필살 슛 (자료에 choreo 가 없을 때): 보통 슛 동작
  set(o, 'shot', 'sync', 'special');
  o.ev = 'contact'; o.sEv = Math.max(1, a.windup || 1); o.sEnd = o.sEv + (a.active || 0) + (a.recovery || 0);
  return o;
}

// ───────────────────────── 들머리 ─────────────────────────

/**
 * p (Player), match, view → AnimSpec (view.out 을 채워 돌려준다 — 프레임마다 새 객체를 만들지 않는다).
 * view = { hero, lib, ball: {x,y,z}(배우 기준), prev, out, s, memo, landTicks,
 *          has(name), dur(name), speed(name), tOf(name, ev), picked(name), special(id) }
 */
export function resolveAnim(p, match, view) {
  const o = reset(view.out || createSpec());
  if (p.isGK && view.ball && p.state !== 'gkHold') view.ballY = view.ball.y;       // 잡기 직전 공의 높이 — 잡은 틱의 공은 벌써 가슴에 있다
  switch (p.state) {
    case 'idle': case 'move': groundRow(o, p, match, view); break;
    case 'charge': groundRow(o, p, match, view); chargeRow(o, p, match, view); break;
    case 'kick': kickRow(o, p, view); break;
    case 'aerial': aerialRow(o, p, view, match); break;
    case 'strike': strikeRow(o, p, view); break;
    case 'barge': bargeRow(o, p, match, view); break;
    case 'slide': slideRow(o, p, view); break;
    case 'dodge': set(o, 'roll', 'seg', 'move'); segOf(o, [0, B.combat.dodge.total], [0.05, Math.min(1.20, view.dur('roll'))]); break;
    case 'spin': {
      const ab = p.act && p.act.ab;
      if (ab && ab !== 'ab_roulette') { groundRow(o, p, match, view); break; }      // 산 기술: 몸은 가는 쪽을 보고 걸음 위에 자세를 얹는다 (motion.js 의 _trick)
      const len = ab ? p.stateLen || B.combat.spin.total : B.combat.spin.total;
      set(o, p.sub === 'R' ? 'spin_move_l' : 'spin_move', 'seg', 'move'); segOf(o, [0, len], [0, Math.min(1.03, view.dur('spin_move'))]);
      // sim 도 이 동안 방향을 한 바퀴 돌리고 클립도 한 바퀴 돈다 — 두 바퀴로 겹쳐 다리가 보이지 않던 것: 뿌리의 바퀴를 골반에서 되돌린다
      o.yawOffset = ((p.sub === 'R' ? 1 : -1) * 2 * PI * Math.min(view.s, len)) / len; break;
    }
    case 'stagger': staggerRow(o, p, match); break;
    case 'launched': launchedRow(o, p, view); break;
    case 'down': case 'getup': downRow(o, p, view); break;
    case 'stun': stunRow(o, p); break;
    case 'gkDive': gkDiveRow(o, p, view, match); break;
    case 'gkHold': gkHoldRow(o, p, match, view); break;
    case 'emote': emoteRow(o, p, view, match); break;
    case 'out': onceThen(o, view, 'sit_down', 'sit_idle', 'loop'); o.cat = 'emote'; break;
    case 'special': specialRow(o, p, match, view); break;
    default: idleRow(o, p, match); break;
  }
  return o;
}

/** (그림 전용) 발동 동작의 rootLift. τ = 지금 클립 시각, meta = 그 클립의 메타 */
export function liftOf(spec, tau, meta, tEv) {
  if (!spec.lift) return 0;
  if (!spec.liftKind) return spec.lift;
  const air = meta && meta.air;
  if (air && air.t) {
    const tTake = air.t[0], tLand = air.t[1], tApex = air.tApex ?? (tTake + tLand) / 2;
    return spec.liftKind === 'post' || tau >= tEv ? spec.lift * (1 - smoothstep(tEv, tLand, tau)) : spec.lift * smoothstep(tTake, tApex, tau);
  }
  if (spec.liftKind === 'post') return spec.lift * (1 - clamp((spec.s || 0) / 12, 0, 1));
  return spec.lift * smoothstep(0.2, 0.9, spec.liftV);
}
