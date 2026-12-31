// src/gfx/chars/airmap.js — 공중볼 · 태클 · 골키퍼의 그림: 어느 클립을 언제, 몸을 얼마나 띄워 트는가. 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// animmap.js 의 줄이 부른다. sim 은 읽기만 한다. 여기서 정하는 것
//   ① 종류 고르기: 공의 높이 · 오는 쪽 · 갈 쪽 · 달리는 빠르기로 한 번 고르고 그 동작 내내 지킨다
//   ② 시각: 접촉 틱에 클립의 닿는 순간이 오게, 앞은 제 빠르기로(모자라면 준비를 잘라) 뒤는 떨어지는 만큼
//   ③ 높이: 보이는 몸의 높이는 sim 의 뜀(p.y)이 아니라 이 공에 이마 · 발등이 닿는 포물선 (spec.liftKind 'own' = lift 가 전부)
//   ④ 마무리(tail): 상태가 끝난 뒤에도 내려 딛기 · 일어나기를 마저 튼다
// 닿는 면의 마지막 몇 cm 는 contact.js 가 맞춘다 (surf · cIn · cMax · turn). 프레임마다 새 객체를 만들지 않는다.

import { BALANCE } from '../../data/index.js';

const B = BALANCE, HP = B.aerial.headerPass, PI = Math.PI, G = B.ball.gravityStd;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));
const hyp2 = (x, y) => Math.sqrt(x * x + y * y);

/**
 * 공에 닿는 클립. by = 그 클립에서 공 가운데의 높이(기준 몸, 못 잴 때), lo · hi = 몸을 내리고 띄워도 되는 m,
 * down = 발이 다시 땅에 닿는 클립 시각, out = 걸음으로 넘어가도 되는 시각, end = 다 일어선 시각, max = 몸을 옮겨도 되는 m
 */
const row = (surf, by, lo, hi, down, out, end, max) => Object.freeze({ surf, by, lo, hi, down, out, end, max });
const HIT = Object.freeze({
  hd_jump: row('forehead', 1.64, -0.24, 1.2, 0.56, 0.7, 0.9, 0.5), hd_down: row('forehead', 1.58, -0.1, 1.2, 0.56, 0.7, 0.9, 0.5), hd_up: row('forehead', 1.75, -0.2, 1.2, 0.56, 0.7, 0.9, 0.5),
  hd_glance: row('forehead', 1.63, -0.24, 1.2, 0.56, 0.7, 0.9, 0.5), hd_glance_r: row('forehead', 1.63, -0.24, 1.2, 0.56, 0.7, 0.9, 0.5), hd_back: row('forehead', 1.79, 0, 1.1, 0.56, 0.7, 0.9, 0.6),
  hd_run: row('forehead', 1.62, -0.2, 1.2, 0.56, 0.68, 0.86, 0.5), hd_run_l: row('forehead', 1.62, -0.2, 1.2, 0.56, 0.68, 0.86, 0.5),
  hd_stand: row('forehead', 1.58, -0.12, 0.3, 0.5, 0.55, 0.9, 0.5), hd_nod: row('forehead', 1.44, -0.1, 0.25, 0.5, 0.55, 0.9, 0.5), hd_low: row('forehead', 1.2, 0, 0.3, 0.5, 0.6, 0.9, 0.5), hd_dive: row('forehead', 0.74, -0.28, 0.3, 0.47, 1.25, 1.33, 0.6),
  vl_low: row('instep', 0.46, 0, 0.12, 0.46, 0.5, 0.8, 0.4), vl_low_l: row('instep', 0.46, 0, 0.12, 0.46, 0.5, 0.8, 0.4),
  vl_mid: row('instep', 0.92, 0, 0.4, 0.5, 0.55, 0.8, 0.6), vl_mid_l: row('instep', 0.92, 0, 0.4, 0.5, 0.55, 0.8, 0.6),
  vl_side: row('instep', 1.33, -0.5, 0.7, 0.6, 0.78, 1, 0.8), vl_side_l: row('instep', 1.33, -0.5, 0.7, 0.6, 0.78, 1, 0.8),
  ov_kick: row('instep', 1.95, -0.3, 0.4, 0.7, 1.2, 1.45, 0.5), ov_kick_l: row('instep', 1.95, -0.3, 0.4, 0.7, 1.2, 1.45, 0.5),
  ov_low: row('instep', 1.42, -0.2, 0.36, 0.68, 1.2, 1.45, 0.5), ov_low_l: row('instep', 1.42, -0.2, 0.36, 0.68, 1.2, 1.45, 0.5),
});
/** 필살 발동의 큰 동작이 끝난 뒤 마저 트는 끝: [걸음으로 넘어가도 되는 시각, 다 일어선 시각, 빠르기] */
const AFTER = Object.freeze({ fx_overhead: [1.55, 1.95, 1.7], fx_volley: [1.05, 1.42, 1.1], fx_flying: [0.86, 1.18, 1.1], fx_header: [0.98, 1.28, 1.1], fx_skyfall: [1.42, 1.7, 1.2], fx_heel: [0.9, 1.22, 1.1],
  fx_charge: [0.84, 1.12, 1.1], fx_stomp: [0.92, 1.22, 1.1], fx_spin_l: [1.05, 1.32, 1.1], fx_rapid_l: [1.32, 1.58, 1.1] });

/** 경기 전에 몸마다 굽고 닿는 자리를 재어 두는 클립 [이름, 닿는 면, 오른쪽인가] (chars.js 의 _prebake) */
export const AIR_CLIPS = Object.freeze([
  ...Object.keys(HIT).map((n) => [n, HIT[n].surf, !n.endsWith('_l')]),
  ['fx_overhead', 'instep', true], ['fx_volley', 'instep', true], ['fx_flying', 'instep', true], ['fx_header', 'forehead', true], ['fx_skyfall', 'instep', false], ['fx_heel', 'heel', true],
  ['fx_charge', 'instep', true], ['fx_stomp', 'instep', true], ['fx_spin_l', 'instep', false], ['fx_rapid_l', 'instep', false],
  ['tr_foot', 'inside', true], ['tr_foot_l', 'inside', false], ['tr_thigh', 'thigh', true], ['tr_thigh_l', 'thigh', false], ['tr_chest', 'chest', true],
  ...['sl_slide', 'sl_slide_l', 'tk_block', 'tk_block_l', 'tk_poke', 'tk_poke_l', 'tk_sweep', 'tk_sweep_l', 'sh_charge', 'sh_charge_l'].map((n) => [n, '', true]),
]);
/** 골키퍼만 쓰는 것 */
export const KEEPER_CLIPS = Object.freeze(['gk_set', 'gk_fly_l', 'gk_fly_r', 'gk_low_l', 'gk_low_r', 'gk_chest', 'gk_high', 'gk_fist', 'gk_tips', 'gk_gather', 'gk_rise_l', 'gk_rise_r', 'gk_hug', 'gk_roll', 'gk_hurl']);
/** 새 클립이 대신해 이제 거의 트지 않는 것 (경기 전에 굽지 않는다) */
export const AIR_OLD = new Set(['header', 'volley', 'slide_tackle', 'gk_dive_r', 'gk_dive_l', 'gk_catch_high', 'carry', 'punch3']);
/** 누운 자세로 끝나는 새 클립 (motion.js 의 LYING 에 더한다) */
export const AIR_LYING = Object.freeze(['ov_kick', 'ov_kick_l', 'ov_low', 'ov_low_l', 'hd_dive', 'sl_slide', 'sl_slide_l', 'gk_fly_l', 'gk_fly_r', 'gk_low_l', 'gk_low_r', 'gk_rise_l', 'gk_rise_r', 'fx_overhead']);

/** 배우 하나의 적바림. 칸은 처음부터 다 둔다 */
class AirState {
  constructor() {
    this.clip = ''; this.K = null; this.c = 0.5; this.yb = 0.5; this.Y = 0.5; this.by = 0.5; this.turn = 0.5; this.foot = 1; this.s0 = 0.5; this.k = 0.5;
    this.tEv = 0.5; this.Tr = 0.5; this.Tf = 0.5; this.q = 0.5;                       // 접촉 뒤 지난 틱
    this.tail = ''; this.tt = 0.5; this.out = 0.5; this.end = 0.5; this.rate = 0.5;   // 상태가 끝난 뒤 마저 트는 클립
    this.own = false;                                                                 // 이 몸의 높이는 여기서 그렸다 (sim 의 뜀 · 착지 그림을 겹치지 않는다)
    this.gy = NaN;                                                                    // 격돌에서 버티던 몸의 방향: 밀려 쓰러지는 동안에도 지킨다 (motion.js 의 yaw)
    this.gt = 0.5; this.gc = ''; this.cT = 0.5; this.hit = false; this.base = ''; this.lie = false; this.stood = false; this.full = false; this.fl = 0.5; this.ly = 0.5; this.hop = 0.5;                                                      // 골키퍼 클립의 시각
    // 받기: 0 없음 · 1 오는 공을 기다림 · 2 닿은 뒤. 클립(서서 받을 때만) · 면 · 오른쪽인가 · 닿기까지 / 닿은 뒤의 틱 · 공의 자리 · 그 클립에서 공의 자리(몸 기준) · 몸을 옮긴 거리 (세계 m)
    this.tr = 0; this.trClip = ''; this.trSurf = ''; this.trRight = true; this.trN = 0.5; this.trQ = 0.5; this.trLead = 0.5; this.trT = 0.5; this.trC = 0.5; this.trMax = 0.5; this.rbW = 0.5; this.rbT = -9; this.gaF = false; this.gaN = this.gaW = this.gaX = this.gaY = this.gaZ = this.gaO = 0.5;
    this.tx = 0.5; this.ty = 0.5; this.tz = 0.5; this.lx = 0.5; this.lz = 0.5; this.sx = 0.5; this.sz = 0.5; this.trMiss = 0.5; this.vx = 0.5; this.vz = 0.5; this.bx = 0.5; this.bz = 0.5; this.by2 = 0.5; this.bt = -9; this.yS = 0.5;
    this.y0 = 0.5; this.re = false;                                                    // 고를 때의 공 높이 · 다시 골랐는가
    this.fq = null;                                                                   // 발목의 빌린 회전 (airBake 가 한 번 만든다)
    this.clear();
  }
  clear() { this.tail = ''; this.own = false; this.Y = 0; this.q = 0; this.tt = 0; this.gt = 0; this.gc = ''; this.K = null; this.clip = ''; this.tr = 0; this.sx = this.sz = 0; this.stood = false; this.fl = 0; this.gy = NaN; this.rbW = 0; this.rbT = -9; this.gaF = false; this.gaN = this.gaW = this.gaX = this.gaY = this.gaZ = this.gaO = 0; }
}

/** 이 배우가 쓸 새 클립을 하나씩 굽고 닿는 자리를 잰다 (한 걸음에 하나). fx = 이 선수의 필살 발동들의 본 동작 */
export function * airBake(an, src, keeper, fx) {
  const ct = an.mo && an.mo.ct, F = an.mo && an.mo.feet && an.mo.feet[0]; if (F && F.ft && !an.view.air.fq) an.view.air.fq = F.ft.quaternion.clone();
  for (const [n, surf, right] of AIR_CLIPS) {
    if (!src.has(n) || (n[0] === 'f' && !fx.has(n))) continue;
    const actual = src.pick(n);
    an._action(actual, 0);
    if (ct && surf) ct.learn(actual, surf, right);
    yield n;
  }
  if (keeper) for (const n of KEEPER_CLIPS) if (src.has(n)) { an._action(src.pick(n), 0); yield n; }
}

/** 배우의 view 에 우리 칸을 붙인다 (animator.js 의 생성자): ct = contact.js, adt = 이 프레임에 흐른 sim 틱, rdt = 화면의 틱(정지 중에도 흐른다), py = 그려지는 sim 의 높이 */
export function airInit(view) { view.air = new AirState(); view.ct = null; view.adt = 0; view.rdt = 0; view.py = 0; view.yawNow = 0; }

function set(o, clip, mode, cat) { o.clip = clip; o.mode = mode; o.cat = cat; return o; }
/** 우리 시계로 튼다: 시각 at, 닿는 틱 c, 보이는 높이 Y */
function own(o, view, clip, at, cat, c, Y) {
  set(o, clip, 'hold', cat); o.at = Math.max(1e-4, at); o.liftKind = 'own'; o.lift = Y - view.py; o.sEv = c;
  return o;
}

// ───────────────────────── 헤딩 · 발리 · 오버헤드 ─────────────────────────

/** 닿는 틱의 공 높이 (남은 n 틱) */
function ballY(b, n) { const t = Math.max(0, n - (b.hitStop || 0)) / 60; return b.mode === 'free' && !b.grounded ? Math.max(0.11, b.y + (b.vy || 0) * t - 0.5 * G * t * t) : b.y; }

/** 이 몸에서 그 클립의 공 높이 (contact.js 가 잰 값, 없으면 기준 몸) */
function byOf(view, clip, K, right) {
  const L = view.ct ? view.ct.learn(clip, K.surf, right) : null, sc = scaleOf(view);
  return (L ? L.by : K.by) * sc;
}
function scaleOf(view) { return (view.ct && view.ct.mo.actor.root.scale.y) || 1; }

const SHOTS = new Set(['volley', 'header', 'headerShot', 'diving', 'divingHeader', 'overhead', 'scissor', 'sideVolley']);

/** 공이 갈 쪽 (세계 각): 슛은 골문, 헤딩 패스는 스틱 쪽 — 없으면 보는 쪽, 우리 진영에서는 앞으로 */
function outYaw(p, match, a, shot) {
  const dir = match.teams[p.team].dir, bx = a.mx ?? p.x, bz = a.mz ?? p.z;
  if (shot) return Math.atan2(dir * B.field.halfLength - bx, -bz * 0.85);
  const m = hyp2(p.moveX || 0, p.moveZ || 0), y = m > 0.3 ? Math.atan2(p.moveX, p.moveZ) : p.yaw, to = p.cmd ? p.cmd.passTo : -1, L = match.players;
  // 받을 동료: 부른 동료, 없으면 스틱 쪽 원뿔 안의 가까운 각 (shoot.js 의 releaseHeaderPass 와 같은 자리)
  let q = Number.isInteger(to) && to >= 0 && to < L.length && to !== p.id && L[to].team === p.team && L[to].state !== 'out' ? L[to] : null, best = HP.cone;
  if (!q) for (let i = 0, n = L.length; i < n; i++) {
    const o = L[i]; if (o.team !== p.team || o.id === p.id || o.isGK || o.state === 'out') continue;
    const dx = o.x - p.x, dz = o.z - p.z, d = hyp2(dx, dz); if (d < HP.minDist || d > HP.maxDist) continue;
    const e = Math.abs(wrap(Math.atan2(dx, dz) - y)) + 0.012 * d; if (e < best) { best = e; q = o; }
  }
  if (q) return Math.atan2(q.x - bx, q.z - bz);
  return p.x * dir < 0 && Math.sin(y) * dir < 0.2 ? Math.atan2(dir, (Math.sin(y) * dir < -0.6 ? 0.5 : 1) * (Math.cos(y) || 0.3)) : y;
}

const pickLR = (view, base, left) => (left && view.has(base + '_l') ? base + '_l' : base);

/** 종류를 한 번 고른다 → A 에 적는다. 클립이 아직 없으면 false (animmap 의 예전 줄) */
function startAir(A, p, match, view, a, c) {
  if (!view.has('hd_jump') || !view.has('vl_mid')) return false;
  const b = match.ball, sub = p.sub, shot = SHOTS.has(sub), n = Math.max(0, c - p.stateTick - 1);      // 공은 닿는 틱의 움직임보다 먼저 맞는다
  const yb = ballY(b, n), sc = scaleOf(view), H = yb / sc, out = outYaw(p, match, a, shot), hs = hyp2(b.vx || 0, b.vz || 0);
  const quick = 0.25 * Math.max(2, c);                                                  // 이 틱 수에 돌아도 되는 각
  const bx = (a.mx ?? b.x) - p.x, bz = (a.mz ?? b.z) - p.z;
  let clip = '', turn = wrap(out - p.yaw), lim = 1.9;
  A.foot = 1;
  const headed = sub === 'header' || sub === 'headerShot' || (sub === 'headerPass' && (a.jump || H > 1.12));
  if (sub === 'diving' || sub === 'divingHeader') { clip = 'hd_dive'; lim = 0.6; }
  else if (sub === 'overhead') {
    turn = wrap(out + PI - p.yaw);
    const F = p.d && p.d.foot, left = !!(F && !F.both && F.main === 'L');
    clip = pickLR(view, H < 1.68 ? 'ov_low' : 'ov_kick', left); A.foot = left ? -1 : 1;
  } else if (headed) {
    const from = hs > 2 ? wrap(Math.atan2(-b.vx, -b.vz) - out) : 0, f = Math.abs(from), sp = hyp2(p.vx || 0, p.vz || 0);
    const fwd = bx * Math.sin(p.yaw + clamp(turn, -quick, quick)) + bz * Math.cos(p.yaw + clamp(turn, -quick, quick));
    const L = Math.min(1.4, quick), left = wrap(turn - clamp(turn, -L, L));                                  // 다 못 돌고 남는 각: 옆이면 고개로 돌려 놓고, 등 뒤면 뒤로 흘린다
    if (H < 1.34 && view.has('hd_low')) clip = 'hd_low';
    else if (!shot && Math.abs(left) > 1.5) { clip = 'hd_back'; turn = wrap(out + PI - p.yaw); }
    else if (Math.abs(left) > 0.6) clip = left > 0 ? 'hd_glance' : 'hd_glance_r';
    else if (!shot && fwd < -0.12) clip = 'hd_back';                                                        // 머리 위로 넘어가는 공은 뒤로 흘린다
    else if (f > 0.65 && f < 2.5) { const l = from < 0; clip = l ? 'hd_glance' : 'hd_glance_r'; turn += l ? -0.62 : 0.62; }   // 옆에서 온 공: 오는 쪽을 반쯤 보고 고개로 돌려 놓는다
    else if (!shot && p.x * match.teams[p.team].dir < -8) clip = 'hd_up';                                  // 걷어내기
    else if (H < 1.53) clip = 'hd_nod';
    else if (H < 1.68) clip = 'hd_stand';
    else if (shot && H > 1.85 && hyp2(match.teams[p.team].dir * B.field.halfLength - p.x, p.z) < 13) clip = 'hd_down';
    else if (sp > 3.4) clip = pickLR(view, 'hd_run', view.phi >= 0.25 && view.phi < 0.75);
    else clip = 'hd_jump';
    if (!view.has(clip)) clip = 'hd_jump';
    lim = 1.4;
  } else {
    const yv = p.yaw + clamp(turn, -quick, quick), side = bx * Math.cos(yv) - bz * Math.sin(yv), F = p.d && p.d.foot;
    const rest = wrap(turn - clamp(turn, -quick, quick));                                                    // 다 못 돌고 남는 각: 그쪽으로 감아 돌리는 발로 찬다 (왼쪽으로 보낼 공은 오른발)
    const left = Math.abs(rest) > 0.6 ? rest < 0 : Math.abs(side) > 0.12 || !F || F.both ? side > 0.04 : F.main === 'L';
    clip = pickLR(view, sub === 'scissor' || sub === 'sideVolley' || H > 1.2 ? 'vl_side' : H > 0.68 ? 'vl_mid' : 'vl_low', left);
    A.foot = left ? -1 : 1;
    view.memo.kickFoot = left ? 'L' : 'R';
  }
  const K = HIT[clip];
  A.clip = clip; A.K = K; A.c = c; A.turn = clamp(turn, -Math.min(lim, quick), Math.min(lim, quick));
  A.by = byOf(view, clip, K, A.foot > 0); A.tEv = view.tOf(clip, 'contact');
  A.yb = A.y0 = yb; A.q = 0;
  const lead = A.tEv * 60;
  A.s0 = c > lead * 1.25 ? c - lead : 0;                                                 // 준비가 길면 그동안은 걸음으로 공을 본다
  A.k = clamp(lead / Math.max(1, c - A.s0), 0.8, 2.3);
  arc(A, yb);
  return true;
}

/** 몸을 띄울 높이와 솟고 떨어지는 틱 */
function arc(A, yb) {
  const K = A.K; A.yb = yb; A.Y = clamp(yb - A.by, K.lo, K.hi);
  const up = Math.sqrt((2 * Math.abs(A.Y)) / G) * 60, fall = (K.down - A.tEv) * 60;
  A.Tr = Math.max(3, Math.min(A.c - A.s0, Math.max(6, up * 1.05)));
  A.Tf = A.Y > 0.02 ? clamp(up, Math.min(9, fall), 18) : fall;
}

/** 접촉에서 u 틱(앞 −, 뒤 +) 떨어진 때의 보이는 높이 */
function rise(A, u) {
  if (u <= 0) { const v = -u / A.Tr; return v >= 1 ? 0 : A.Y * (1 - v * v); }
  const v = u / (A.Y < 0 ? Math.min(A.Tf, 11) : A.Tf); return v >= 1 ? 0 : A.Y * (1 - v * v);      // 몸을 낮춘 동작은 클립이 눕는 만큼 곧 되올린다
}
/** 접촉에서 u 틱 뒤의 클립 시각 */
function after(A, u) { const d = A.K.down - A.tEv; return u < A.Tf ? A.tEv + (d * u) / A.Tf : A.K.down + (u - A.Tf) / 60; }

/** aerial 줄. 채웠으면 true */
export function airRow(o, p, match, view) {
  const A = view.air, memo = view.memo, a = p.act || {}, c = a.contact ?? 8, s = view.s;
  if (memo.air === undefined) { memo.air = startAir(A, p, match, view, a, c) ? 1 : 2; A.re = false; }
  else if (memo.air === 1 && !A.re && !a.done && s < c - 3 && Math.abs(ballY(match.ball, c - p.stateTick - 1) - A.y0) > 0.22) { A.re = true; startAir(A, p, match, view, a, c); }      // 남이 건드려 공의 높이가 바뀌었다: 한 번만 다시 고른다
  if (memo.air === 2) return false;
  A.own = true;
  if (!a.done && s < c) { const yb = ballY(match.ball, c - p.stateTick - 1); arc(A, A.yb + clamp(yb - A.yb, -0.15 * view.adt, 0.15 * view.adt)); }
  const K = A.K;
  if (s < A.s0) {      // 아직 이르다: 공을 보며 자리를 잡는다
    o.loco = 1; o.idleClip = 'ready'; o.overlay = 'look_ball'; o.ovW = 1; o.liftKind = 'own'; o.lift = -view.py;
    set(o, 'run', 'stride', 'air');
    return true;
  }
  const t = s < c ? A.tEv - ((c - s) / 60) * A.k : after(A, s - c);
  own(o, view, A.clip, Math.min(t, view.dur(A.clip)), 'kick', c, rise(A, s - c));
  o.surf = K.surf; o.modFoot = A.foot; o.cIn = K.surf === 'forehead' ? 6 : 5; o.cOut = 5; o.cMax = K.max; o.turn = A.turn; o.kMax = 1;
  if (K.surf === 'instep' && view.st && A.clip[0] === 'v') { o.style = view.st; o.part = 'shot.first'; }      // 논스톱도 슛 폼으로
  leave(A, A.clip, o.at, K.out, K.end, K.down > 0.65 ? 1.7 : 1.1); A.q = Math.max(0, s - c);
  return true;
}

/** 상태가 끝나면 이어 틀 것을 적어 둔다 */
function leave(A, clip, t, out, end, rate) { A.tail = clip; A.tt = t; A.out = out; A.end = end; A.rate = rate; A.own = true; }

/**
 * 서기 · 걷기의 줄이 맨 먼저 부른다: 방금 끝난 공중 동작 · 필살 발동의 내려 딛기 · 일어나기를 마저 튼다 (달려 나가면 일찍 걸음으로).
 * true = 이 줄을 채웠다. A.own 이면 sim 의 뜀 · 착지 그림은 틀지 않는다 (몸은 벌써 여기서 내려앉았다)
 */
export function airTail(o, p, match, view) {
  const A = view.air;
  if (!A.tail && trapRow(o, p, match, view, A)) return true;
  if (A.own && !A.tail && p.grounded !== false && view.landTicks < 0 && view.py < 0.03) A.own = false;      // 골 장면의 느린 시간에는 sim 이 딛었다고 한 뒤에도 몸이 천천히 내려온다: 다 내려올 때까지 우리 높이로
  if (!A.tail) { if (A.own && view.py > 0) { o.liftKind = 'own'; o.lift = -view.py; } return false; }
  const v = hyp2(p.vx || 0, p.vz || 0), run = v > 1.6;
  A.tt += (view.adt / 60) * A.rate * (run ? 1 + 0.12 * Math.min(5, v) : 1); A.q += view.adt;
  if (A.tt >= (run ? A.out : A.end)) { A.tail = ''; if (view.py > 0) { o.liftKind = 'own'; o.lift = -view.py; } return false; }
  own(o, view, A.tail, A.tt, 'air', 0, A.K ? rise(A, Math.max(0.01, A.q)) : 0);
  o.key = 'tail';
  return true;
}

/** 여기서 내려 디딘 몸이 sim 에서는 아직 떠 있다: 어느 줄을 틀든(환호 · 미리 빼는 다리 · 게이지) 발은 땅에 둔다 (resolveAnim 의 끝) */
export function airStay(o, p, view) {
  const A = view.air; if (!A.own) return;
  if ((p.state === 'emote' || p.state === 'stagger') && !A.tail && p.grounded !== false && view.py < 0.03) { A.own = false; return; }
  if (o.liftKind === 'own' || !(view.py > 0)) return;
  o.lift = (o.liftKind ? 0 : o.lift || 0) - view.py; o.liftKind = 'own';
}

/** 다른 상태에 들면 남은 마무리를 버린다 (resolveAnim 의 들머리) */
export function airWatch(p, view) {
  const s = p.state;
  if (s !== 'down' && s !== 'getup' && s !== 'launched' && !(view.cr && s === 'emote')) view.air.gy = NaN;
  if (view.air.tr && s !== (view.air.tr === 3 ? 'gkDive' : 'move') && (view.air.tr === 3 || s !== 'idle')) view.air.tr = 0;
  if (s !== 'idle' && s !== 'move' && s !== 'charge' && s !== 'aerial' && s !== 'special' && s !== 'emote') { view.air.tail = ''; if (s !== 'stagger') view.air.own = false; }      // 내려 딛다가 부딪힌 몸도 다시 떠오르지 않는다
}

/** 필살 발동의 본 동작 (animmap 의 launchRow 뒤에): 새 클립이면 닿는 면을 적고 마무리를 적어 둔다. 높이는 그 클립의 뜀에 맞춘 포물선 */
export function airLaunch(o, view, main, tEv, post) {
  const E = AFTER[main]; if (!E) return o;
  const A = view.air;
  o.root = null; if (o.lift) o.liftKind = 'arc';
  o.surf = main === 'fx_header' ? 'forehead' : main === 'fx_heel' ? 'heel' : 'instep'; o.modFoot = main === 'fx_skyfall' || main.endsWith('_l') ? -1 : 1;
  o.cIn = 6; o.cOut = 5; o.cMax = 0.12;
  if (post) { leave(A, main, tEv + o.s / 60, E[0], E[1], E[2]); A.K = null; A.Y = 0; }
  return o;
}
/** 'arc' 의 높이: 발이 떠서 접촉 순간 꼭대기에, 내려 딛는 시각에 0 (liftOf) */
export function arcLift(lift, tau, air, tEv) {
  const t0 = air && air.t ? air.t[0] : tEv * 0.45, t1 = air && air.t ? air.t[1] : tEv + 0.3;
  const v = tau < tEv ? (tEv - tau) / (tEv - t0) : (tau - tEv) / (t1 - tEv);
  return v >= 1 ? 0 : lift * (1 - v * v);
}

/**
 * 태클 · 골키퍼 · 마무리의 발은 땅속으로 다니지 않는다: 달리던 자세에서 섞여 드는 몇 틱에 발끝이 땅 밑을 지나면 그만큼만 무릎을 더 굽힌다 (motion.js 의 post).
 * 다리를 푸는 것은 contact.js 의 것을 빌린다. 거기서 벌써 맞추고 있으면(차기 · 헤딩) 아무것도 하지 않는다
 */
export function airFloor(mo) {
  const ct = mo.ct, sp = mo.A.cur.spec, c = sp && sp.cat, A = mo.A.view.air;
  if (!ct || !ct.skin || !ct.rig || mo.A.cine) return;
  if (c === 'strike' || c === 'air' || c === 'special' || (c === 'gk' && sp.clip !== 'gk_set' && sp.clip !== 'gk_hug')) A.fl = 0.25; else A.fl -= mo.ikDt;      // 서 있는 골키퍼는 볼 것이 없다
  if (A.fl <= 0 || ct.on || ct.after > 0) return;
  const R = mo.actor.root, sc = R.scale.y || 1;
  if (R.position.y > 0.5 || (AIR_LYING.includes(sp.clip) && mo.A.cur.tau > (sp.clip === 'gk_fly_l' || sp.clip === 'gk_fly_r' ? 0.29 : 0.18))) return;
  R.updateMatrixWorld(true); ct.gy = ct.hy = 0;
  if (c === 'strike') { ct._ankle(mo.feet[0]); ct._ankle(mo.feet[1]); }
  ct._floor(true, sc); ct._floor(false, sc);
}

// ───────────────────────── 받기 ─────────────────────────

const T = B.trap, IC = T.intercept, HIGH = T.chestMaxY + B.ball.radius, TRAP = Object.freeze({ look: 16, slow: 1.7, back: 0.13, foot: 0.74 });      // 몇 틱 앞서 보는가 · 서서 받는 빠르기 m/s · 옮긴 몸이 돌아오는 초 · 이 높이 아래면 발로
let mT = 0, mY = 0, mU = 0, mW = 0;      // 닿기까지 틱 · 그때의 높이 · 공의 빠르기 (그림의 시간으로, m/s)
/** 이 선수에게 오는 공이 언제(mT 틱 뒤) 어느 높이(mY)에서 닿는가. 오지 않으면 false (sim 의 capture · receiveStep 과 같은 반경) */
function meet(p, b, target) {
  const dx = b.x - p.x, dz = b.z - p.z, vx = (b.vx || 0) - (p.vx || 0), vz = (b.vz || 0) - (p.vz || 0), a = vx * vx + vz * vz, h = dx * vx + dz * vz, c = dx * dx + dz * dz;
  if (a < 1 || h >= 0) return false;
  const gk = !!p.isGK, top = gk ? B.gk.reachY : HIGH, low = b.grounded || b.y < 0.3, live = !gk && !target && (b.pass || b.shot), v = live ? Math.sqrt((b.vx || 0) ** 2 + (b.vy || 0) ** 2 + (b.vz || 0) ** 2) : 0;
  const R = gk ? B.gk.armReach + B.ball.radius : target ? T.radiusTarget : live ? IC.radiusSlow + (IC.radiusFast - IC.radiusSlow) * clamp((v - IC.speedSlow) / (IC.speedFast - IC.speedSlow), 0, 1) : T.radius;
  let t = into(a, h, c, low && !gk ? Math.min(R, T.cushion.footReach) : R);
  if (t < 0) return false;
  let y = low ? b.y : ballY(b, t * 60);
  if (y > top) {                                                                                         // 아직 높다: 가슴 높이로 떨어지는 때
    const vy = b.vy || 0, t2 = (vy + Math.sqrt(vy * vy + 2 * G * (b.y - top))) / G, ex = dx + vx * t2, ez = dz + vz * t2;
    if (ex * ex + ez * ez > R * R) return false;
    t = t2; y = top;
  } else if (!low && !gk && y < 0.3) { t = into(a, h, c, Math.min(R, T.cushion.footReach)); if (t < 0) return false; y = 0.11; }
  mT = t * 60; mY = y; mU = b.vx || 0; mW = b.vz || 0;
  return true;
}

/** 필살 슛은 느려진 시간에 제 길로 난다: 지난 틀에서 간 만큼으로, 골키퍼의 옆을 지나는 때를 셈한다 (sim 은 그 줄에서 막혔는지 정한다) */
function meetSpecial(p, b, match, A, dt) {
  const S = b.sp, by = S && S.by >= 0 ? match.players[S.by] : null, x0 = A.bx, z0 = A.bz, y0 = A.by2, fresh = match.tick - A.bt >= 0 && match.tick - A.bt < 5;      // 느린 기기에서는 한 그림에 여러 틱이 흐른다
  A.bx = b.x; A.bz = b.z; A.by2 = b.y; A.bt = match.tick;
  if (!by || by.team === p.team || S.stage !== 'fly' || !fresh || dt <= 0) return false;
  mU = (b.x - x0) / dt * 60; mW = (b.z - z0) / dt * 60;
  const d = p.x - b.x, u = mU - (p.vx || 0);
  if (d * u <= 0 || Math.abs(u) < 2) return false;
  mT = d / u * 60; mY = clamp(b.y + (b.y - y0) / dt * mT, 0.12, 2.6);
  return Math.abs(b.z + mW * mT / 60 - p.z - (p.vz || 0) * mT / 60) < 2.6;
}
/** 다가오는 공이 반경 R 안에 드는 초 (들지 않으면 -1) */
function into(a, h, c, R) { const q = h * h - a * (c - R * R); return q < 0 ? -1 : Math.max(0, (-h - Math.sqrt(q)) / a); }

/** 받기를 시작한다: 어디로 받을지 (높이), 어느 발인지 (공이 오는 쪽) */
function trapStart(A, p, b, view, n, y, grip = false) {
  const v = hyp2(p.vx || 0, p.vz || 0), slow = v < TRAP.slow, sc = scaleOf(view);
  if (p.isGK) {                                                                                              // 골키퍼가 몸을 던지지 않고 서서 잡기 · 쳐내기 (공을 보고 선 몸 기준)
    const t = n / 60, dx = b.x + mU * t - p.x - (p.vx || 0) * t, dz = b.z + mW * t - p.z - (p.vz || 0) * t, q = Math.max(0.1, hyp2(b.x - p.x, b.z - p.z)), side = (dx * (b.z - p.z) - dz * (b.x - p.x)) / q, sp = b.mode === 'special', lie = sp && (n > 5 || grip) && Math.abs(side) > 0.8;      // 옆을 지나는 필살 슛에는 몸을 던진다
    const fast = sp || (p.d && hyp2(b.vx || 0, b.vz || 0) > (p.d.catchSpeed || 99)), base = lie ? (y < 0.7 ? 'gk_low' : 'gk_fly') : y < 0.62 ? 'gk_gather' : fast && y > 1.6 * sc ? 'gk_fist' : y < 1.6 * sc ? 'gk_chest' : y > 2.25 * sc ? 'gk_tips' : 'gk_high', H = HANDS[base], c = lie ? base + (side > 0 ? '_l' : '_r') : base;
    if (!view.has(c)) return false;
    A.tr = 1; A.trSurf = ''; A.trClip = c; A.full = lie || grip || v < (fast ? 2.6 : 1.1) || base === 'gk_gather'; A.base = base; A.lx = H[0] * sc * (lie && side > 0 ? -1 : 1); A.ly = H[1] * sc; A.lz = H[2] * sc; A.lie = false; A.stood = !lie; view.gkClip = c;
    A.trC = view.tOf(c, 'contact'); A.trLead = Math.max(1, Math.min(n, A.trC * 60)); A.trMax = Math.min(lie ? 1.05 : 0.6, A.trLead * KEEP.perTick);
  } else {
    const kind = y < (slow ? TRAP.foot : 0.8) * sc ? 'foot' : y < 1.02 * sc ? 'thigh' : 'chest';
    const base = 'tr_' + kind, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), t = n / 60, dx = b.x + (b.vx || 0) * t - p.x - (p.vx || 0) * t, dz = b.z + (b.vz || 0) * t - p.z - (p.vz || 0) * t, side = dx * cs - dz * sn, fwd = dx * sn + dz * cs, F = p.d && p.d.foot;
    if (!view.has(base) || fwd < 0.1) return false;                                                          // 등 뒤에서 오는 공은 걸음으로
    const left = Math.abs(side) > 0.1 || !F || F.both ? side > 0 : F.main === 'L', c = kind === 'chest' ? base : pickLR(view, base, left);
    A.tr = 1; A.trRight = !left; A.trSurf = kind === 'foot' ? 'inside' : kind; A.full = slow; A.stood = false; view.gkClip = '';
    A.trClip = slow || kind === 'chest' ? c : ''; A.trMax = kind === 'foot' ? (slow ? 0.26 : 0.12) : slow ? 0.62 : 0.45;      // 달리면서는 걸음 그대로: 발은 대기만, 가슴은 윗몸만
    const L = view.ct && view.ct.learn(c, A.trSurf, A.trRight);
    A.lx = (L ? L.bx : 0) * sc; A.ly = (L ? L.by : 0) * sc; A.lz = (L ? L.bz : kind === 'foot' ? 0.6 : 0.26) * sc;
    A.trC = view.tOf(base, 'contact'); A.trLead = Math.max(1, Math.min(n, A.trC * 60));
  }
  A.trQ = 0; A.trMiss = 0; A.hop = 0; A.yS = y; A.trN = n; A.trT = Math.max(0, A.trC - A.trLead / 60);
  return true;
}

/** 어깨에서 공까지가 팔보다 먼 몫 0–1. 팔 안에 든 공은 클립의 두 손이 벌써 양쪽에서 잡고 있다: 거기서 팔을 공으로 겨누면 손이 공을 지나친다 */
function farBall(A, p, b, Y, view) { const sc = scaleOf(view), dx = b.x - p.x - A.sx, dz = b.z - p.z - A.sz, dy = b.y - Y - 1.42 * sc; return smooth((Math.sqrt(dx * dx + dy * dy + dz * dz) / sc - 0.62) / 0.2); }

/**
 * 맨손으로 필살 슛을 받아 낸 골키퍼: 부딪힌 그림이 멈춰 있는 동안 두 손으로 공을 막고 버틴다 (sim 의 clash 'quick'. 연타 격돌은 chars.js 의 _onClash).
 * 날아오는 것을 보고 벌써 들어간 동작이 있으면 그것을, 없으면 그 높이의 막기를 고른다. sim 의 시간은 서 있으므로 화면의 시간으로 센다
 */
const GRIP = Object.freeze({ in: 7, kick: 0.05, sink: 0.16, tremble: 0.5, lie: 0.25 });      // 공으로 손이 가는 틱 · 부딪힌 순간 밀리는 m · 정지의 끝까지 더 밀리는 m · 떨림 · 몸을 던진 채로는 조금만 밀린다(손이 공에서 떨어지지 않게)
function gripRow(o, p, match, view, A) {
  const b = match.ball, C = match.clash;
  if (A.tr !== 1 || !A.trClip) {
    mU = mW = 0;
    if (!trapStart(A, p, b, view, 0, clamp(b.y, 0.12, 2.6), true)) return false;
    A.trLead = GRIP.in; A.trN = GRIP.in; A.trMax = KEEP.max;
  }
  A.full = true; A.tr = 1; A.trMiss = 0; A.gy = view.yawNow; A.trN = Math.max(0, A.trN - view.rdt); A.trT = Math.min(A.trC, A.trT + view.rdt / 60);
  const cv = (b.sp && b.sp.aux && b.sp.aux.cv) || null, v = cv ? hyp2(cv[0], cv[2]) : 0, k = (GRIP.kick * smooth(C.t / 3) + GRIP.sink * smooth(C.t / (C.len || 24))) * (A.stood ? 1 : GRIP.lie);
  A.tx = b.x + (v > 0.1 ? cv[0] / v * k : 0); A.ty = b.y; A.tz = b.z + (v > 0.1 ? cv[2] / v * k : 0); A.vx = A.vz = 0;
  A.hop = clamp(A.ty - A.ly, A.base === 'gk_chest' ? -CROUCH : 0, A.base === 'gk_gather' || A.base === 'gk_low' ? 0 : 0.5);
  own(o, view, A.trClip, A.trT, 'air', 0, A.hop); o.key = 'trap';
  o.overlay = 'reach_ball'; o.ovW = 0.75 * smooth(1 - A.trN / GRIP.in) * (A.stood ? farBall(A, p, b, A.hop, view) : 0); o.ov2 = 'strain'; o.ov2W = GRIP.tremble;
  return true;
}

/** 서서 받을 때는 온몸의 클립을, 달리며 받을 때는 걸음 그대로 두고 발만 대거나(airTouch) 윗몸만 얹는다. 온몸의 클립이면 true */
function trapRow(o, p, match, view, A) {
  const b = match && match.ball, gk = !!p.isGK; if (!b || (gk && p.reacq > 0 && A.tr !== 2)) { A.tr = 0; return false; }
  if (gk && b.mode === 'special' && match.clash && match.clash.gk === p.id && match.clash.stage === 'quick') return gripRow(o, p, match, view, A);
  const mine = b.mode === 'owned' && b.owner === p.id, recv = mine && match.core && match.core.recv > 0;
  const spc = gk && b.mode === 'special';
  if (A.tr !== 2 && (b.mode === 'free' || recv || spc)) {
    const to = !!b.pass && b.pass.to === p.id, dx = b.x - p.x, dz = b.z - p.z, d = dx * dx + dz * dz;
    if ((gk || to || recv || d < 9) && d < (gk ? 200 : 64) && (spc ? meetSpecial(p, b, match, A, view.adt) : meet(p, b, to)) && mT <= TRAP.look) {
      if (A.tr !== 1 ? mT <= A.trC * 60 + 1 : Math.abs(mY - A.yS) > 0.45 && mT > 3) trapStart(A, p, b, view, mT, mY);      // 오던 공이 꺾이면 고쳐 고른다
      if (A.tr === 1) { const t = mT / 60; A.trN = mT; A.tx = b.x + mU * t; A.ty = mY; A.tz = b.z + mW * t; A.vx = (p.vx || 0) * t; A.vz = (p.vz || 0) * t; }
      A.trMiss = 0;
    } else if (A.tr === 1) { A.trN = Math.max(0, A.trN - view.adt); A.trMiss += view.adt; if (A.trMiss > 3) { if (gk && A.trN <= 0) { A.tr = 2; A.trQ = 0; } else A.tr = 0; } }      // 한두 틱 어긋난 셈으로 동작을 그만두지 않는다
  } else if (A.tr === 1) { if (mine || gk) { A.tr = 2; A.trQ = 0; A.trN = 0; } else A.tr = 0; }                    // 닿았다 · 남이 받았다
  if (!A.tr) return false;
  if (A.tr === 2) { A.trQ += view.adt; if (!gk) { A.tx = b.x; A.ty = b.y; A.tz = b.z; A.vx = A.vz = 0; if (!mine) A.tr = 0; } }
  const v = hyp2(p.vx || 0, p.vz || 0), D = A.trClip ? view.dur(A.trClip) : 0.4;
  A.trT = A.tr === 1 ? Math.max(A.trT, A.trC - A.trN / 60) : Math.max(A.trC, A.trT) + view.adt / 60;
  if (A.trT > (A.full && v > 2.6 ? A.trC + 0.14 : D - 0.04)) A.tr = 0;
  if (!A.tr || !A.trClip) return false;
  const u = Math.abs(A.trT - A.trC) / 0.17, B0 = A.base, top = !gk ? (A.trSurf === 'chest' ? 0.24 : 0.1) : B0 === 'gk_gather' || B0 === 'gk_low' ? 0 : B0 === 'gk_chest' ? 0.15 : 0.5;
  if (A.tr === 1) A.hop = clamp(A.ty - A.ly, B0 === 'gk_chest' && gk && A.full ? -CROUCH : 0, top);                                                       // 조금 높은 공은 가볍게 뛰어 받는다
  const Y = u >= 1 || Math.abs(A.hop) < 0.03 ? 0 : A.hop * (1 - u * u);
  if (!A.full) { o.upper = A.trClip; o.upperMode = 'hold'; o.upperAt = A.trT; o.upperW = 0.92; if (Y > 0) { o.liftKind = 'own'; o.lift = Y - view.py; } return false; }
  own(o, view, A.trClip, A.trT, 'air', 0, Y); o.key = 'trap'; o.overlay = 'look_ball'; o.ovW = 0.12;
  if (gk && A.stood && B0 === 'gk_gather') { A.gaF = true; A.gaN = Math.max(0, 1 - (A.tr === 1 ? A.trN / 8 : A.trQ / 12)); if (A.tr === 1) A.gaO = Math.max(0, 1 - A.trN / 16); }      // 웅크린 몸은 두 팔을 펴 겨누지 않는다: 뼈가 놓인 뒤 두 손을 함께 옮긴다 (motion.js 의 _scoop)
  else if (gk && A.stood) {      // 뻗은 팔은 한 틱에 다 거두지 않는다: 빠른 공이 품으로 들어오는 틱에 무게가 0.6 → 0 으로 뛰어 팔이 툭 떨어졌다 (12-31)
    let w = 0.6 * (A.tr === 1 ? smooth(1 - A.trN / 5) : 1 - smooth(A.trQ / 6)) * farBall(A, p, b, Y, view);
    if (match.tick - A.rbT <= 1) w = Math.max(w, A.rbW - 0.12 * view.adt);
    A.rbT = match.tick; A.rbW = w; if (w > 0.02) { o.overlay = 'reach_ball'; o.ovW = w; }
  }      // 클립의 손이 닿는 높이와 공의 높이가 다른 만큼 팔이 공으로 뻗는다
  return true;
}

/** sim 의 받기 사건: 미리 알지 못한 받기도 여기서 시작한다 (chars.js). 가슴이면 true = 새 그림이 맡는다 */
export function airTrapped(an, p, ev, b) {
  const v = an.view, A = v.air;
  if (p.isGK || (p.state !== 'idle' && p.state !== 'move')) return false;
  if (A.tr !== 1) { if (!trapStart(A, p, b, v, 0, ev.y)) return false; A.trN = 6; A.tx = b.x; A.ty = b.y; A.tz = b.z; A.vx = A.vz = 0; }      // 갑자기 온 공: 발은 0 에서부터 다가간다 (자리와 남은 틱은 다음 trapRow 가 잰다)
  if (A.tr === 1 && !(ev.kind === 'foot' && ev.y < 0.3)) { A.tr = 2; A.trQ = 0; A.trN = 0; }                // 땅볼은 발에 닿을 때까지 더 굴러온다 (core.recv)
  return !!A.trClip;
}

/** 뼈가 놓인 뒤 (motion.js 의 post): 공을 마중 나가 몸을 옮기고, 닿는 몇 틱 동안 발 안쪽 · 가슴을 공에 댄다 */
export function airTouch(mo) {
  const A = mo.A.view.air, ct = mo.ct;
  if (!ct || !ct.skin || ct.on || mo.A.cine) { A.sx = A.sz = A.gaW = A.gaO = 0; A.gaF = false; return; }
  if (!A.tr && !A.sx && !A.sz && !A.gaO && !A.gaF) return;
  const R = mo.actor.root, sn = Math.sin(mo.yawV), cs = Math.cos(mo.yawV);
  const ride = A.tr === 2 && A.trQ < 9 && (A.trSurf === 'chest' || A.trSurf === 'thigh');                  // 가슴 · 허벅지로 죽인 공은 몸을 타고 내려온다
  if (A.tr === 1 || A.tr === 3 || ride) {
    const lz = A.lz + (A.trSurf === 'chest' ? ct.skin.belly * R.scale.y * smooth((A.ly - A.ty) / 0.2) : 0);      // 가슴보다 낮은 공은 배가 받는다: 배가 나온 몸은 그만큼 물러선다
    let ex = A.tx - A.vx - R.position.x - (cs * A.lx + sn * lz), ez = A.tz - A.vz - R.position.z - (-sn * A.lx + cs * lz); const e = hyp2(ex, ez), w = ride ? 1 - smooth((A.trQ - 3) / 6) * 0.6 : smooth(1 - A.trN / A.trLead), max = A.tr === 3 ? Math.min(KEEP.max, A.trLead * KEEP.perTick) : A.trMax;
    if (e > max) { ex *= max / e; ez *= max / e; }
    A.sx = ex * w; A.sz = ez * w;
  } else { const k = Math.exp(-mo.ikDt / (mo.A.view.gkClip ? KEEP.back : TRAP.back)); A.sx *= k; A.sz *= k; if (hyp2(A.sx, A.sz) < 3e-3) A.sx = A.sz = 0; }
  R.position.x += A.sx; R.position.z += A.sz; R.updateMatrixWorld(true);
  if (A.gaF || A.gaO > 0) mo._scoop(A, sn, cs);
  if (!A.tr || A.tr === 3 || !A.trSurf || A.trSurf === 'thigh') return;
  const w = A.tr === 1 ? smooth(1 - A.trN / 6) : 1 - smooth((A.trQ - 1) / 7);
  if (w <= 0.01) return;
  ct.sy = 0; ct.hy = mo.A.view.py;
  const y = Math.max(0.11, A.ty), f = A.trClip ? null : mo.feet[A.trRight ? 1 : 0], q = f && f.ft && f.ft.quaternion, keep = A.fq;
  if (!q || !keep) { ct.reach(A.trSurf, A.trRight, A.tx, y, A.tz, w, 0, 0); return; }
  const K = ct.rig.bones, sd = A.trRight ? 'R' : 'L';                                                       // 달리던 다리: 발끝이 처진 걸음의 발목 대신 발을 세워(쉬는 자세 쪽으로) 정강이를 따라가게 하고, 다리만 공으로
  keep.copy(q); ct.reach(A.trSurf, A.trRight, A.tx, y, A.tz, w, 0, 0);
  q.copy(K['leg' + sd].W).invert().multiply(K['foot' + sd].W); keep.slerp(q, 0.85 * w); q.copy(keep); f.ft.updateMatrixWorld(true);
  ct.reach(A.trSurf, A.trRight, A.tx, y, A.tz, w, 0, 0); q.slerp(keep, 0.6); f.ft.updateMatrixWorld(true);
}

// ───────────────────────── 태클 · 어깨 ─────────────────────────

/** 앞 · 옆의 공(없으면 가장 가까운 상대)이 몸의 왼쪽인가 */
function leftSide(p, match, view) {
  const b = view.ball;
  if (b && b.z > -0.4 && b.x * b.x + b.z * b.z < 6) return b.x > 0.03;
  let best = 9, x = 0;
  for (let i = 0, l = match ? match.players : [], n = l.length; i < n; i++) {
    const q = l[i]; if (q.team === p.team) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = dx * dx + dz * dz;
    if (d < best) { best = d; x = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw); }
  }
  return x > 0;
}

/** 발로 하는 타격은 공 · 상대가 있는 쪽 발로 (memo.slideLeft 를 같이 쓴다) */
export function tackleClip(clip, p, match, view) {
  if (clip[0] !== 't' || clip[1] !== 'k' || clip[2] !== '_') return clip;
  if (view.memo.slideLeft === undefined) view.memo.slideLeft = leftSide(p, match, view);
  return pickLR(view, clip, view.memo.slideLeft);
}

/** 슬라이딩 태클의 클립과 시각 [미끄러지기 시작, 다리를 가장 멀리 뻗은 때, 미끄럼의 끝, 일어선 때] */
/** 던지기: 규칙의 공은 세 틱 만에 떠나지만 그림의 손은 이만큼 뒤에 놓는다 (그 사이 공은 손바닥에) */
export const THROW_LAG = 3;
export const SLIDE = Object.freeze({ name: 'sl_slide', seg: Object.freeze([0, 0.3, 0.76, 1.27]) });

// ───────────────────────── 골키퍼 ─────────────────────────

/** 두 손이 공을 만나는 자리 (키 1.8 m 의 몸, 오른쪽 클립): x 왼쪽이 +, y, z 앞 */
const HANDS = Object.freeze({ gk_fly: [-1, 1.36, 0.2], gk_low: [-1.03, 0.17, 0.28], gk_chest: [0, 1.3, 0.58], gk_high: [0, 2.08, 0.24], gk_fist: [-0.05, 1.99, 0.6], gk_tips: [-0.13, 2.24, 0.02], gk_gather: [0.02, 0.15, 0.5] });
const CROUCH = 0.24;      // 가슴보다 낮은 공을 두 손으로 막을 때 무릎을 굽혀 낮추는 m (발은 airFloor 가 땅에 둔다)
const KEEP = Object.freeze({ max: 1.05, perTick: 0.085, back: 0.42 });      // 보이는 몸이 공 쪽으로 더 가는 거리 m · 한 틱의 몫 · 옮긴 몸이 돌아오는 초 (누웠다 일어나는 동안)

/** 공이 골키퍼의 손이 닿는 둘레에 드는 틱 (sim 의 keeperCapture 와 같은 반경). 그때의 공을 A.tx · ty · tz 에. 오지 않으면 9999, 지나갔으면 -1 */
function ballIn(p, b, A, sEv) {
  if (!b || b.mode !== 'free') return 9999;
  const R = B.gk.armReach + B.player.radius + B.ball.radius, dx = b.x - p.x, dz = b.z - p.z, vx = (b.vx || 0) - (p.vx || 0), vz = (b.vz || 0) - (p.vz || 0), a = vx * vx + vz * vz, h = dx * vx + dz * vz;
  if (a < 1) return 9999;
  if (h >= 0) return -1;                                                                                  // 벌써 지나갔다
  const q = h * h - a * (dx * dx + dz * dz - R * R), t = (q < 0 ? -h : Math.max(0, -h - Math.sqrt(q))) / a;
  if (t * 60 > sEv) return t * 60;
  A.tx = b.x + (b.vx || 0) * t; A.ty = ballY(b, t * 60); A.tz = b.z + (b.vz || 0) * t; A.vx = (p.vx || 0) * t; A.vz = (p.vz || 0) * t; A.trN = t * 60;
  return t * 60;
}

/** 클립의 시각을 바라는 시각으로: 뒤로 가지 않고, 한 번에 3.5배보다 빨리 가지 않는다 (공이 예정보다 일찍 닿아도 튀지 않게) */
function ease(A, clip, want, adt) {
  if (A.gc !== clip) { A.gc = clip; A.gt = Math.max(0, want); }
  else A.gt = Math.max(A.gt, Math.min(want, A.gt + (adt / 60) * 3.5));
  return A.gt;
}

/** 몸 던지기. 채웠으면 true. reach = 손을 공에 대는 무게 (animmap 의 reachW) */
export function diveRow(o, p, match, view, reach) {
  const a = p.act || {}, A = view.air, memo = view.memo, s = view.s;
  if (memo.air === undefined) {
    let c = '';
    A.hit = false; A.cT = 0; A.tr = 0; A.trLead = 0; A.stood = false;
    A.lie = p.sub === 'L' || p.sub === 'R';
    let h = a.h, y = a.ty || 0;
    // 거의 정면으로 오는 공은 옆으로 눕지 않고 그 높이에서 막는다 (sim 은 0.3 m 만 옆이어도 몸을 던졌다고 한다)
    const b = match && match.ball, n = ballIn(p, b, A, 24);
    if (A.lie && !a.hand && n >= 0 && n < 24 && Math.abs(A.tz - p.z - A.vz) < 0.5 && Math.abs((a.tz || 0) - p.z) < 0.8) { A.lie = false; y = A.ty; h = y < 0.62 ? 'low' : y < 1.5 ? 'mid' : 'high'; }
    const fast = b && p.d && hyp2(b.vx || 0, b.vz || 0) > (p.d.catchSpeed || 99);
    if (A.lie) c = (h === 'low' ? 'gk_low_' : 'gk_fly_') + (p.sub === 'L' ? 'l' : 'r');
    else c = h === 'low' ? 'gk_gather' : (a.punch || fast) && y > 1.6 * scaleOf(view) ? 'gk_fist' : h === 'mid' || y < 1.6 * scaleOf(view) ? 'gk_chest' : y > 2.25 * scaleOf(view) ? 'gk_tips' : 'gk_high';
    memo.air = view.has(c) ? 1 : 2; A.gc = ''; A.gt = 0; A.hit = false; A.cT = 0;
    if (memo.air === 1) { memo.gkClip = c; view.gkClip = c; A.base = c.replace(/_[lr]$/, ''); }
  }
  if (memo.air === 2) return false;
  const c = memo.gkClip, len = Math.max(2, p.stateLen || 40), sEv = Math.max(1, len - B.gk.diveRecoverTicks), tEv = view.tOf(c, 'contact'), D = view.dur(c);
  const pend = a.result === 'pending', lead = tEv * 60;
  if (pend) {
    const n = ballIn(p, match && match.ball, A, sEv);
    if (n >= 0 || !A.cT) A.cT = n < 0 ? sEv : Math.min(sEv, s + n);
    A.hit = false;
    if (n >= 0 && A.cT < sEv && a.hand !== 'miss') { const H = HANDS[A.base], k = scaleOf(view), m = c.endsWith('_l') ? -1 : 1; A.tr = 3; A.lx = H[0] * k * m; A.lz = H[2] * k; if (!A.trLead) A.trLead = Math.max(1, A.trN); } else if (A.tr === 3) A.tr = 0;
  }
  else if (!A.hit) { A.hit = true; A.cT = Math.min(s, sEv); A.tr = 0; }                                                  // 막았다 · 놓쳤다: 그 틱이 닿은 때다 (거기서부터 이어 간다)
  const cT = A.cT;
  let t;
  if (s < cT) t = tEv - ((cT - s) / 60) * clamp(lead / cT, 0.75, 2.2);
  else t = tEv + (s - cT) / 60;
  t = ease(A, c, t, view.adt);
  let Y = 0;
  if (a.ty > 0 && a.h !== 'low' && c !== 'gk_chest') {
    const by = (A.lie ? 1.335 : c === 'gk_tips' ? 2.224 : c === 'gk_fist' ? 1.968 : 2.058) * scaleOf(view), d = clamp((A.trLead ? A.ty : a.ty) - by, A.lie ? -0.32 : 0, 0.6), u = (t - tEv) * 60, T = u < 0 ? Math.min(10, lead) : 14, v = Math.abs(u) / T;
    Y = v >= 1 ? 0 : d * (1 - v * v);
  }
  own(o, view, c, Math.min(t, D), 'gk', sEv, Y);
  o.overlay = 'reach_ball'; o.ovW = reach;
  if (A.lie) { leave(A, c, o.at, D - 0.12, D - 0.02, 1.35); A.K = null; }
  return true;
}

/** 쳐낸 공은 손에서 튄다: sim 의 공은 손보다 0.3–1 m 앞에서 벌써 돌아서므로, 그려지는 공을 손끝에 두었다가 (정지 화면 동안 그대로) 세 틱에 걸쳐 sim 의 자리로 (chars.js 의 _syncBall) */
const PAL = { on: false, who: -1, x: 0.5, y: 0.5, z: 0.5, u: 0.5, tick: 0 };
export function airSaved(an, ev, match) {
  const g = match.players[ev.gk], b = match.ball, A = an.view.air, up = !!g && (g.state === 'idle' || g.state === 'move');
  if (up && A.tr !== 1) trapStart(A, g, b, an.view, 0, ev.y);
  if (up && A.tr === 1) { A.tr = 2; A.trQ = 0; A.trN = 0; }
  PAL.on = (up || (!!g && g.state === 'gkDive')) && b.mode === 'free' && ev.kind !== 'miss'; PAL.who = ev.gk; PAL.x = b.x; PAL.y = b.y; PAL.z = b.z; PAL.u = 0; PAL.tick = match.tick;
}
export function airPalm(chars, match, pos, v) {
  const b = match.ball, a = PAL.on && chars.actors[PAL.who];
  if (!a) return;
  if (b.mode !== 'free' || b.tp || match.tick - PAL.tick > 40) { PAL.on = false; return; }
  if (!PAL.u && (b.x !== PAL.x || b.z !== PAL.z)) PAL.u = match.tick;
  const w = PAL.u ? 1 - smooth((match.tick - PAL.u + 1) / 4) : 1; if (w <= 0) { PAL.on = false; return; }
  chars.getAnchor(PAL.who, 'handL', v); let x = v.x, y = v.y, z = v.z; chars.getAnchor(PAL.who, 'handR', v); x = (x + v.x) / 2 - pos.x; y = Math.max(0.11, (y + v.y) / 2) - pos.y; z = (z + v.z) / 2 - pos.z;
  const L = Math.sqrt(x * x + y * y + z * z), k = L > 1e-3 ? w * Math.max(0, 1 - 0.14 / L) * Math.min(1, 1.1 / L) : 0;
  pos.x += x * k; pos.y += y * k; pos.z += z * k;
}

/** 안은 자세로 이어지는 짧은 앞 동작 → [클립, 처음 시각, 끝 시각, 틱] (memo 에 적는다). 없으면 '' */
export function holdStart(memo, view, low) {
  const from = memo.prevState;
  if (!view.has('gk_hug')) return false;
  memo.hold0 = '';
  const dove = from === 'gkDive' || ((from === 'idle' || from === 'move') && view.air.stood); view.air.stood = false;
  if (from === 'gkDive' && view.air.lie) { memo.hold0 = memo.prevSub === 'L' ? 'gk_rise_l' : 'gk_rise_r'; memo.t0 = 0; memo.t1 = view.dur(memo.hold0); memo.n = 36; }
  else if (dove && view.gkClip === 'gk_high') { memo.hold0 = 'gk_high'; memo.t0 = view.tOf('gk_high', 'contact'); memo.t1 = memo.t0 + 0.2; memo.n = 12; }
  else if (dove && view.gkClip === 'gk_chest') { memo.hold0 = 'gk_chest'; memo.t0 = view.tOf('gk_chest', 'contact'); memo.t1 = Math.min(view.dur('gk_chest'), memo.t0 + 0.3); memo.n = 14; }
  else if (low || (dove && view.gkClip === 'gk_gather')) { memo.hold0 = 'gk_gather'; memo.t0 = view.tOf('gk_gather', 'contact'); memo.t1 = view.dur('gk_gather'); memo.n = 14; }
  return true;
}
/** 새 이름으로: 짧게 · 멀리 던지기, 안고 있기, 준비 자세 */
export const throwClip = (view, c) => (c === 'gk_long' ? (view.has('gk_hurl') ? 'gk_hurl' : c) : view.has('gk_roll') ? 'gk_roll' : c);
export const hugClip = (view) => (view.has('gk_hug') ? 'gk_hug' : 'carry');
export const setClip = (view) => (view && view.has('gk_set') ? 'gk_set' : 'gk_ready');
