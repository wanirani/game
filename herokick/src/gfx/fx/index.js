// src/gfx/fx/index.js — Fx: 순간 이펙트 · 이어지는 이펙트 · 상태에서 그리는 것 · 화면 이펙트 (ARCHITECTURE 12.4 · 20.9절). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// 이 파일은 사건을 나눠 주고 풀 넷(빛 · 먼지 · 띠 · 고리)과 바닥 자국을 돌린다. 그림의 말씨는 나눈 파일들에 있다:
//   elements.js 원소 10종의 붓과 표 · archetypes.js 원형별 비행 모습과 준비 기운 · impacts.js 임팩트 다섯(20.9절)
//   summons.js 소환물 · ents.js 개체 모습 · ballfx.js 공 꼬리 · hazardfx.js 해저드 · screen.js 화면 2D 층(css/fx2d.css)
//   defensefx.js 수비 필살기 · 특수 세이브의 세 박자 · walls.js 방벽 일곱과 소품 굽기
//   trails.js 꼬리 버퍼 · shock.js 고리 · decals.js 바닥 자국 · feel.js 타격감 다리(cls 24종)
// 사건 → feel.onEvent(cls) + 아래 _event (필살기 4박자 · 소환 · 개체 · 격돌 · 해저드 …)
// 상태 → 공 꼬리(ball.sp · 빠르기), 개체 모습(match.ents), 해저드 예고 원 — resync 뒤에도 같다

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { ParticlePool, StreakPool, RingPool, SHAPE } from './particles.js';
import {
  TICK, col, rnd, clamp, makeOpts, resetOpts, brush, scatter, star, sparks, lines, puff, rays, elementBurst, elementLook, specialColors,
} from './elements.js';
import { groundRing, vRing } from './shock.js';
import { flipBurst, flipbooksOf } from './flipbook.js';
// impacts.js(필살 임팩트 다섯) · ents.js(개체 모습)는 경기 장면에서만 쓴다 — load() 가 처음 받는다 (타이틀까지의 받기에 들지 않게)
const RELEASE_STOP = (BALANCE.feel.classes.special_release.hitStop || 12) * TICK;
const RELEASE_SCALE = 0.42;                  // 발사의 큰 연출은 이만큼 작게: 뒤이어 날아가는 공이 가려지지 않게 (PLAY3 2.7 '길')
/** 만남의 한 방 (_meetWatch): 흔들림 px · 초, 카메라 밀림 px, 줌(도), 화면 번쩍임 */
const MEET = Object.freeze({ clear: 0.18, px: 20, sec: 0.42, kick: 8, zoom: -5, flash: 0.22 });
let IMPACT_PRESETS = null, impactPoint = null;
let sprintStreaks = null, growFx = null;     // 질주 줄기 · 내 선수의 마디 (shotfx.js — load 에서 받는다)
import { HAZARD_PRESETS, HazardFx, hazardEvent } from './hazardfx.js';
import { auraFrame } from './archetypes.js';
import { BallFx } from './ballfx.js';
import { Screen2D } from './screen.js';
import { haptic } from './haptics.js';
import { Decals } from './decals.js';
import { again } from '../../core/retry.js';
import { calmMode } from '../../core/calm.js';

export { col };

const SHEET_WAIT_MS = 1500;          // 막 뒤에서 그림판을 기다리는 가장 긴 시간 (느린 인터넷에서는 경기가 먼저 시작한다)

const DEFAULT_Q = { particleScale: 1, maxParticles: 3000, maxTrails: 32 };
const PAPER = (BALANCE.feel.goalSeq || {}).paper || null;   // 축하 색종이 (goalPaper)
const GOAL_CLEAR = (BALANCE.feel.goalSeq || {}).clearSec ?? 0.25;   // 골이 나면 앞의 충격 그림(세계 시간으로 흐르던 고리 · 불꽃 · 띠)을 이 초 안에 걷는다
const FLASH_CAP = BALANCE.feel.flashCap || { alpha: 0.6, perSec: 3, reduceScale: 0.5 };   // 전체 화면 섬광 상한 (F-27)
const FLASH_PER_SEC = FLASH_CAP.perSec;   // 전체 화면 섬광은 1초에 하나 (PLAY3 4.4)
const FLASH_SEEN = 0.1;                                // 이보다 옅은 것은 세지 않는다
const FEEL_LOOK = BALANCE.feel || {};                                                       // 드리블 터치 먼지 · 질주 줄기 (F-31 — balance_feel.js)
const WHITE_RE = /^#(?:fff|ffffff)$/i;
const CONTINUOUS = ['aura', 'smoke', 'trail', 'embers', 'stun_freeze', 'stun_shock', 'stun_burn', 'stun_dizzy'];
/** load 전의 빈 타격감 다리 (타이틀 · 메뉴에서는 사건이 오지 않는다) */
const NO_FEEL = Object.freeze({ onEvent() {}, flush() {}, shiver() {}, reset() {}, setQuiet() {} });
const STUN_STYLE = { freeze: 'stun_freeze', shock: 'stun_shock', burn: 'stun_burn', dizzy: 'stun_dizzy' };

// ── 이름 붙은 이펙트 (presets) ───────────────────────────────────────────────
// 모두 (fx, x, y, z, o). o.scale · o.color · o.color2 · o.element · o.dx/dy/dz · o.world · o.mag

/**
 * 때리기 한 번. 센 것일수록 겹이 는다 (소유자: 타격감 · 박진감이 그림보다 먼저):
 *   불꽃(테두리 rim) → 튀는 불티 → 때린 쪽으로 뻗는 줄 → 맞은 쪽을 보는 고리(v) → 진한 조각(chips — 밝은 바닥에서도 읽힌다) → 땅 고리
 * big = 불꽃 크기의 배, life = 불꽃의 초, off = 불꽃을 맞은 몸 뒤로 물리는 거리(m) — 때린 팔 · 맞은 몸 · 공이 불꽃 앞에 보이게
 */
const HIT = Object.freeze({
  light: { big: 0.8, life: 0.13, lines: 3, rim: '#F0780F' },
  medium: { big: 0.9, life: 0.15, lines: 5, rim: '#EE5A0C', v: 1.0, chips: 5, ring: true },
  heavy: { big: 0.95, life: 0.18, lines: 5, rim: '#E22A08', v: 1.5, v2: 0.9, chips: 16, ring: true, off: 0.75 },
  counter: { big: 1.0, life: 0.2, lines: 8, rim: '#C80A3A', v: 1.7, v2: 1.1, chips: 20, ring: true, off: 1.05 },
  special: { big: 0.9, life: 0.16, lines: 6, v: 1.0, chips: 8, ring: true, off: 0.5 },
});
const DEFENSE_ARCH = Object.freeze({ shock: 1, rush: 1, pull: 1, wall: 1, freeze: 1 });
function hit(fx, x, y, z, o, size, h, c = null) {
  const k = c || h.color, rim = c ? null : h.rim;
  const off = h.off || 0.45, sx = x + (o.dx || 0) * off, sy = y + 0.15, sz = z + (o.dz || 0) * off;
  star(fx, sx, sy, sz, size * h.big, k || '#FFD98A', h.life, rim);
  sparks(fx, x, y, z, 7 + 9 * size, k || '#FFE7A0', 3, 8 + 4 * size, o, 0.6, 0.32, 0.12 + 0.03 * size);
  lines(fx, sx, sy, sz, h.lines, '#FFE9B8', o, 0.7 + 0.6 * size, 9 + 5 * size);
  if (h.v) vRing(fx, x, y, z, 0.2 * size, h.v * size, 0.22, k || '#FFF0C0', o);
  if (h.v2) vRing(fx, x, y, z, 0.1, h.v2 * size, 0.16, c || h.rim, o);
  if (h.chips) {
    brush(fx.dust, c || h.rim, 1, 0.42, 0.13 + 0.05 * size, 0.05, SHAPE.shard, 2.6, -11, false, true, 0.95);
    scatter(fx.dust, fx.n(h.chips), x, y, z, 3, 7 + 2 * size, o, 0.6, 1.5);
  }
  if (h.ring) groundRing(fx, x, z, 0.2, 0.7 + 0.8 * size, 0.32, fx.dustHex, 0.9);
}

const PRESETS = {
  spark_light: (fx, x, y, z, o) => star(fx, x, y, z, 0.6 * o.scale, o.color || '#FFF6D0'),
  spark_medium: (fx, x, y, z, o) => star(fx, x, y, z, 0.9 * o.scale, o.color || '#FFF6D0'),
  spark_heavy: (fx, x, y, z, o) => star(fx, x, y, z, 1.4 * o.scale, o.color || '#FFF6D0'),
  spark_special: (fx, x, y, z, o) => star(fx, x, y, z, 2.2 * o.scale, o.color || '#FFFFFF'),
  hit_light: (fx, x, y, z, o) => hit(fx, x, y, z, o, o.scale, HIT.light),
  hit_medium: (fx, x, y, z, o) => { hit(fx, x, y, z, o, o.scale, HIT.medium); puff(fx, x, z, 3, fx.dustHex, 0.8, 2.2, 0.28, 0.7, 0.45, o); },
  hit_heavy: (fx, x, y, z, o) => { hit(fx, x, y, z, o, o.scale, HIT.heavy); puff(fx, x, z, 9, fx.earthHex, 1.4, 4, 0.38, 1.05, 0.6, o); },
  hit_counter: (fx, x, y, z, o) => { hit(fx, x, y, z, o, o.scale, HIT.counter); puff(fx, x, z, 11, fx.earthHex, 1.6, 4.6, 0.4, 1.15, 0.65, o); },
  hit_special: (fx, x, y, z, o) => {
    if (o.ev && (o.ev.kind === 'defense' || DEFENSE_ARCH[o.ev.kind])) return;          // 수비 필살기가 닿은 자리는 defensefx.js 가 그린다 (두 번 터지면 하얗게 탄다). 'hit' 사건의 kind 는 원형 이름이다
    hit(fx, x, y, z, o, o.scale * 0.8, HIT.special, o.color); elementBurst(fx, x, y, z, 26, o, 3, 8, 0.45);
    flipBurst(fx, o.element, x, y, z, { scale: 0.26 * o.scale, tint: o.color });   // 맞은 자리에도 그 원소가 터진다 (약 2.6 m)
  },
  slide_miss: (fx, x, y, z, o) => {           // 헛친 태클: 흙 몇 알과 짧은 먼지 — 맞은 것과 뚜렷이 다르게
    brush(fx.dust, '#4A2F1A', 1, 0.5, 0.2, 0.1, SHAPE.shard, 1, -12, false, true, 1);
    scatter(fx.dust, 6, x, 0.1, z, 1.5, 4, o, 0.6, 1.2);
    puff(fx, x, z, 4, fx.earthHex, 0.5, 1.6, 0.25, 0.8, 0.45, o);
  },
  kick_soft: (fx, x, y, z, o) => puff(fx, x, z, 3, fx.dustHex, 0.6, 1.6, 0.18, 0.45, 0.35, o),
  kick_hard: (fx, x, y, z, o) => {
    puff(fx, x, z, 5, fx.dustHex, 1, 2.5, 0.25, 0.7, 0.45, o);
    lines(fx, x, y, z, 2 + 3 * o.mag, '#FFFFFF', o, 1.2, 14);
    groundRing(fx, x, z, 0.15, 0.5 + 0.6 * o.mag, 0.25, '#FFFFFF', 0.6);
  },
  kick_perfect: (fx, x, y, z, o) => {
    star(fx, x, y, z, 1.6, '#FFE27A', 0.18);
    sparks(fx, x, y, z, 18, '#FFD23C', 4, 10, o, 0.5, 0.4);
    lines(fx, x, y, z, 6, '#FFF1B0', o, 1.6, 18);
    vRing(fx, x, y, z, 0.2, 1.4, 0.3, '#FFE27A', o);
  },
  kick_volley: (fx, x, y, z, o) => { star(fx, x + (o.dx || 0) * 0.35, y + 0.2, z + (o.dz || 0) * 0.35, 1.0, '#FFDC8A'); sparks(fx, x, y, z, 10, '#FFD98A', 3, 8, o, 0.6, 0.32); lines(fx, x, y, z, 5, '#FFFFFF', o, 1.4, 16); vRing(fx, x, y, z, 0.15, 0.9, 0.22, '#FFFFFF', o); },
  header: (fx, x, y, z, o) => { star(fx, x, y, z, 0.7, '#FFFFFF'); sparks(fx, x, y, z, 6, '#FFFFFF', 2, 5, o, 0.6, 0.22); },
  trap: (fx, x, y, z, o) => { puff(fx, x, z, 3, fx.dustHex, 0.4, 1.2, 0.18, 0.4, 0.3, o); groundRing(fx, x, z, 0.1, 0.45, 0.22, '#FFFFFF', 0.4); },
  steal: (fx, x, y, z, o) => { star(fx, x, y, z, 0.8, o.color || '#FFFFFF'); sparks(fx, x, y, z, 10, o.color || '#FFFFFF', 2, 5, o, 1, 0.3); groundRing(fx, x, z, 0.2, 1.0, 0.3, o.color || '#FFFFFF', 0.8); },
  block: (fx, x, y, z, o) => { star(fx, x, y, z, 0.8 * o.scale, '#FFE9B8'); puff(fx, x, z, 4, fx.dustHex, 0.6, 1.8, 0.25, 0.6, 0.4, o); },
  metal: (fx, x, y, z, o) => { star(fx, x, y, z, 1.1, '#FFFFFF'); sparks(fx, x, y, z, 18, '#FFB25A', 4, 10, o, 1, 0.45, 0.08, -16); },
  fence: (fx, x, y, z, o) => { star(fx, x, y, z, 0.6, '#FFFFFF'); sparks(fx, x, y, z, 6, '#FFFFFF', 2, 4, o, 0.8, 0.25); },
  bounce: (fx, x, y, z, o) => { if (o.mag > 0.12) puff(fx, x, z, 2 + 6 * o.mag, fx.dustHex, 0.5, 1 + 2 * o.mag, 0.15, 0.25 + 0.5 * o.mag, 0.4, o); },
  glove: (fx, x, y, z, o) => { star(fx, x, y, z, 1.0, '#FFFFFF'); vRing(fx, x, y, z, 0.15, 0.8, 0.22, '#FFFFFF', o); },
  parry: (fx, x, y, z, o) => { star(fx, x, y, z, 1.1, '#FFFFFF'); sparks(fx, x, y, z, 10, '#E8F4FF', 3, 7, o, 0.5, 0.3); },
  dust_big: (fx, x, y, z, o) => { puff(fx, x, z, 14, fx.earthHex, 1, 3.5, 0.4, 1.3, 0.75, o); groundRing(fx, x, z, 0.3, 1.8, 0.4, fx.dustHex, 0.7); },
  dust: (fx, x, y, z, o) => puff(fx, x, z, 4 * o.scale, o.color || fx.dustHex, 0.4, 1.4, 0.2, 0.6, 0.45, o),
  dust_ring: (fx, x, y, z, o) => groundRing(fx, x, z, 0.2, 1.2 * o.scale, 0.35, o.color || fx.dustHex, 0.8),
  dodge_flash: (fx, x, y, z, o) => {
    groundRing(fx, x, z, 0.3, 2.2, 0.4, '#6FD6FF', 1);
    brush(fx.glow, '#6FD6FF', 1, 0.5, 0.35, 0.05, SHAPE.dot, 1.5, 1.5, false);
    scatter(fx.glow, fx.n(16), x, 1, z, 0.5, 2, o, 1);
  },
  release: (fx, x, y, z, o) => {
    // 수비 필살기의 그림은 상대에게 있다 (defensefx.js) — 시전자는 발밑의 고리만
    if (o.ev && o.ev.kind === 'defense') { groundRing(fx, x, z, 0.3, 1.6, 0.3, o.color, 1); return; }
    elementBurst(fx, x, y, z, 14, o, 3, 9, 0.45); groundRing(fx, x, z, 0.3, 2.5, 0.4, o.color, 1);
  },
  clash: (fx, x, y, z, o) => {
    // 잡아낸 공은 같은 틱에 골키퍼 손으로 옮겨진다 — 불꽃도 공을 따라간다 (격돌한 자리에 남으면 공에서 1.4 m 까지 떨어진다)
    const b = fx.match && fx.match.ball;
    if (b && b.mode === 'held' && Math.hypot(b.x - x, b.z - z) < 3) { x = b.x; y = Math.max(0.6, b.y); z = b.z; }
    // 특수 세이브의 격돌은 defensefx.js 가 결과의 그림을 그린다. 여기서 흰 별과 빛살까지 겹치면 세이브의 모습이 하얗게 묻힌다
    const own = !!(o.ev && o.ev.saveId);
    // 별은 공과 골키퍼의 뒤(카메라에서 먼 쪽)에 하나만: 멈춘 동안 장갑과 공이 별 앞에 보인다
    const c = fx._cam, d = Math.hypot(x - c.x, z - c.z) || 1;
    star(fx, x + ((x - c.x) / d) * 1.1, y + 0.1, z + ((z - c.z) / d) * 1.1, own ? 0.7 : 1.0, own ? o.color : '#FFE9B8', 0.08);
    elementBurst(fx, x, y, z, 12, o, 4, 11, 0.4);
    vRing(fx, x, y, z, 0.3, 3, 0.35, o.color, o);
    rays(fx, x, y, z, own ? 5 : 6, o.color, 4, o);
  },
  clash_spark: (fx, x, y, z, o) => {
    const c = fx._cam, d = Math.hypot(x - c.x, z - c.z) || 1;
    star(fx, x + ((x - c.x) / d) * 0.6 + (o.dx || 0) * 0.3, y + 0.1, z + ((z - c.z) / d) * 0.6, 0.5, o.color || '#FFFFFF', 0.09);      // 연타 한 번 = 작은 불티: 공과 장갑이 언제나 보인다
    sparks(fx, x, y, z, 10, o.color || '#FFFFFF', 3, 8, o, 1, 0.25, 0.1, -4, SHAPE.star);
  },
  goal_burst: (fx, x, y, z, o) => {
    const c = o.color || '#FFFFFF';
    // 닿는 순간의 한 방만 (0.3초 안에 걷힌다): 그 뒤로는 그물 속 공이 주인공이다. 축포 · 색종이는 넣은 선수에게 넘어갈 때 (stage/arena.js)
    star(fx, x, y, z, 1.4, '#FFFFFF', 0.16);
    brush(fx.glow, c, 1.3, 0.4, 0.18, 0.05, SHAPE.shard, 1.2, -4, false);
    scatter(fx.glow, fx.n(44), x, y, z, 5, 13, o, 1, 3);
    brush(fx.glow, '#FFFFFF', 1.2, 0.34, 0.13, 0.04, SHAPE.star, 1.5, -3, false);
    scatter(fx.glow, fx.n(18), x, y, z, 4, 10, o, 1, 2);
    vRing(fx, x, y, z, 0.3, 3.2, 0.3, c, { dx: 1, dy: 0, dz: 0, world: false });
  },
  speedlines: (fx, x, y, z, o) => lines(fx, x, y, z, 8 * o.scale, o.color || '#FFFFFF', o, 1.4, 12),
  kick: (fx, x, y, z, o) => PRESETS.kick_hard(fx, x, y, z, o),
  kick_ring: (fx, x, y, z, o) => vRing(fx, x, y, z, 0.15, 1.1 * o.scale, 0.25, o.color || '#FFFFFF', o),
  ring: (fx, x, y, z, o) => groundRing(fx, x, z, 0.2, 2 * o.scale, o.life || 0.4, o.color || '#FFFFFF', 1, o.world),
  ring_v: (fx, x, y, z, o) => vRing(fx, x, y, z, 0.2, 1.6 * o.scale, o.life || 0.3, o.color || '#FFFFFF', o),
  glow: (fx, x, y, z, o) => { brush(fx.glow, o.color || '#FFFFFF', 1.2, o.life || 0.25, 1.2 * o.scale, 0.2, SHAPE.dot, 0, 0, o.world, false); fx.glow.emit(x, y, z, 0, 0, 0); },
  rays: (fx, x, y, z, o) => rays(fx, x, y, z, 10, o.color || '#FFFFFF', 4 * o.scale, o),
  debris: (fx, x, y, z, o) => { brush(fx.dust, o.color || fx.dustHex, 0.8, 0.9, 0.18, 0.1, SHAPE.shard, 0.4, -16, o.world, true, 0.9); scatter(fx.dust, fx.n(14 * o.scale), x, y, z, 2, 6, o, 1, 3); },
  element_burst: (fx, x, y, z, o) => elementBurst(fx, x, y, z, 40 * o.scale, o, 3, 9, 0.55),
  sp_impact: (fx, x, y, z, o) => { star(fx, x, y, z, 1.2, o.color || '#FFFFFF'); elementBurst(fx, x, y, z, 18, o, 2, 6, 0.4); },
  sp_charge: (fx, x, y, z, o) => { groundRing(fx, x, z, 2.2, 0.4, 0.5, o.color || '#FFFFFF', 1); star(fx, x, 1.1, z, 1.0, o.color2 || '#FFFFFF', 0.2); },
  summon_puff: (fx, x, y, z, o) => {
    brush(fx.dust, o.color || '#DDDDDD', 0.7, 1.0, 0.6, 1.6, SHAPE.dot, 2, 1, false, true, 0.5);
    scatter(fx.dust, fx.n(14), x, Math.max(0.5, y), z, 0.5, 2.5, o, 1);
    groundRing(fx, x, z, 0.3, 2.2, 0.5, o.color || '#FFFFFF', 0.9);
  },
  summon_act: (fx, x, y, z, o) => { vRing(fx, x, Math.max(1, y + 1), z, 0.3, 3, 0.35, o.color || '#FFFFFF', o); elementBurst(fx, x, Math.max(1, y + 1), z, 24, o, 3, 8, 0.45); },
  cannon_fire: (fx, x, y, z, o) => {
    star(fx, x, y, z, 2.4, '#FFE7A0', 0.16);
    brush(fx.glow, '#FF9A3A', 1.6, 0.28, 0.9, 0.2, SHAPE.dot, 6, 0, false, false);
    scatter(fx.glow, fx.n(16), x, y, z, 6, 16, o, 0.28);
    brush(fx.dust, '#F2ECE0', 0.95, 1.1, 0.6, 2.3, SHAPE.dot, 4.5, 1.2, false, true, 0.85);
    scatter(fx.dust, fx.n(26), x, y, z, 1, 11, o, 0.4);
    for (const s of [0.64, -0.64]) puff(fx, x - o.dx * 1.9 + o.dz * s, z - o.dz * 1.9 - o.dx * s, 5, fx.dustHex, 1, 3, 0.3, 0.95, 0.6, o);
    groundRing(fx, x - o.dx * 1.7, z - o.dz * 1.7, 0.6, 2.6, 0.32, fx.dustHex, 0.9);
  },
  ent_puff: (fx, x, y, z, o) => { elementBurst(fx, x, Math.max(0.4, y), z, 14 * o.scale, o, 1.5, 4, 0.4); },
  ent_break: (fx, x, y, z, o) => {
    star(fx, x, Math.max(0.6, y), z, 1.2, '#FFFFFF');
    brush(fx.glow, o.color || '#FFFFFF', 1, 0.7, 0.22, 0.05, SHAPE.shard, 0.5, -14, false);
    scatter(fx.glow, fx.n(26), x, Math.max(0.6, y), z, 2, 7, o, 1, 2);
  },
  charge_perfect: (fx, x, y, z, o) => { groundRing(fx, x, z, 1.1, 0.3, 0.25, '#FFE27A', 1); star(fx, x, 0.9, z, 0.8, '#FFE27A'); },
  step_dust: (fx, x, y, z, o) => puff(fx, x, z, 1.5, fx.dustHex, 0.2, 0.8, 0.15, 0.4, 0.4, o),
  touch_puff: (fx, x, y, z, o) => puff(fx, x, z, 3 * o.scale, fx.dustHex, 0.25, 0.9 * o.scale, 0.12, 0.34 * o.scale, 0.32, o),
  cutback: (fx, x, y, z, o) => puff(fx, x, z, 5, fx.dustHex, 0.8, 2.2, 0.2, 0.6, 0.45, o),
  land: (fx, x, y, z, o) => { puff(fx, x, z, 4, fx.dustHex, 0.6, 1.6, 0.2, 0.5, 0.4, o); groundRing(fx, x, z, 0.2, 0.8, 0.25, fx.dustHex, 0.6); },
  land_hard: (fx, x, y, z, o) => { puff(fx, x, z, 9, fx.dustHex, 1, 3, 0.3, 0.9, 0.55, o); groundRing(fx, x, z, 0.3, 1.6, 0.35, fx.dustHex, 0.8); },
  slide_dust: (fx, x, y, z, o) => puff(fx, x, z, 8, fx.dustHex, 0.5, 2, 0.25, 0.8, 0.6, o),
  ...HAZARD_PRESETS,
};

// ── Fx ───────────────────────────────────────────────────────────────────────

export class Fx {
  constructor(ctx) {
    this.ctx = ctx;
    this.glow = new ParticlePool(5000, { additive: true });
    this.dust = new ParticlePool(2500, { additive: false });
    this.streak = new StreakPool(384);
    this.rings = new RingPool(128);
    this.decals = new Decals();
    this.entViews = { group: new THREE.Group(), templates: null, warm() {}, sync() {}, tick() {}, draw() {}, clear() {}, onSummon() {} };   // load() 가 진짜로 바꾼다
    this.ballFx = new BallFx();
    this.hazardFx = new HazardFx();
    this.root = new THREE.Group();
    this.root.name = 'fx';
    this.root.add(this.decals.group, this.dust.points, this.glow.points, this.rings.mesh, this.streak.mesh, this.entViews.group);
    this.screen = new Screen2D(ctx.dom && ctx.dom.fx2d);
    this.feel = NO_FEEL;                        // 타격감 다리는 경기를 고른 뒤 load 에서 받는다 (타이틀 예산 밖)
    this.replay = null;                         // 다시 보기 (load 에서 받는다)
    this.backNet = null;                        // 골대 뒤 그물 (load 에서 받는다)
    this.defense = null;                        // 수비 필살기 · 특수 세이브의 세 박자 (load 에서 받는다)
    this._ctx = ctx;
    this.emitters = [];
    this.pending = [];
    this.seq = 1;
    this.match = null;
    this.alpha = 1;
    this.time = 0;
    this.wtime = 0;
    this.dustHex = '#C8B48A';
    this.bladeHex = '#E2D9C4';      // 그 구장의 색을 밝힌 것: 큰 순간에 튀는 조각이 바닥에 묻히지 않는다 (shotfx.js)
    this.earthHex = '#D9CCA6';
    this.dustColor = col(this.dustHex);
    this._o = makeOpts();
    this._p = new THREE.Vector3();
    this._q = { x: 0, y: 0, z: 0 };
    this._cam = new THREE.Vector3(0, 20, 30);
    this._at = { x: 0, z: 0 };
    this._warned = new Set();
    this.grow = null;                          // 내 선수의 마디와 칸 (setGrow)
    this.growSlot = -1;
    this._flashAt = [-9, -9, -9];              // 최근 전체 화면 섬광의 시각 (초당 횟수 상한)
    this._speedOff = () => this.speedLines(false);
    this.scaleK = 1;
    this.setQuality(ctx.quality);
    const g = ctx.stage && ctx.stage.groups && ctx.stage.groups.fx;
    if (g) g.add(this.root);
  }

  /** 이펙트 설정 하나 (돌려 쓴다 — feel.js 도 이것을 받아 채운다) */
  opts() { return resetOpts(this._o); }

  /** 품질의 입자 배율을 곱한 개수 */
  n(count) { return count <= 0 ? 0 : Math.max(1, Math.round(count * this.scaleK)); }

  async load(info) {
    if (this.feel === NO_FEEL) {
      // 타격감 다리와 접촉 그림은 경기 장면에서만 쓴다 — 여기서 처음 받는다 (타이틀까지의 받기에 들지 않게)
      const [feel, shots, imp, ents, dfx] = await again(() => Promise.all([import('./feel.js'), import('./shotfx.js'), import('./impacts.js'), import('./ents.js'), import('./defensefx.js')]));
      const wk = await again(() => import('./wake.js'));
      for (const k in shots.SHOT_PRESETS) PRESETS[k] = shots.SHOT_PRESETS[k];
      for (const k in imp.IMPACT_PRESETS) PRESETS[k] = imp.IMPACT_PRESETS[k];
      IMPACT_PRESETS = imp.IMPACT_PRESETS; impactPoint = imp.impactPoint;
      sprintStreaks = shots.sprintStreaks || null; growFx = shots.growFx;
      const views = new ents.EntViews();
      views.templates = this.entViews.templates;
      this.root.remove(this.entViews.group); this.root.add(views.group, views.shelf);
      this.entViews = views;
      this.defense = new dfx.DefenseFx(this);
      this.root.add(this.defense.group);
      this.wake = wk.createWake(this);              // 맞은 뒤의 몇 걸음: 끌린 자국 · 흙먼지 · 뺏은 공의 팀 색 줄
      this.feel = feel.createFeel(this, this._ctx);
      // 큰 순간 (v2): 다시 보기 · 골 축하의 보기 전용 경기 (gfx/replay.js) + 골대 뒤 높은 그물 (F-09)
      try {
        const [rp, bn] = await again(() => Promise.all([import('../replay.js'), import('./backnet.js')]));
        this.replay = new rp.Replay(this._ctx, this);
        this.backNet = new bn.BackNet(this._ctx.quality);
        this.root.add(this.backNet.group);
      } catch (err) { this._warnOnce('load:moments', err); }
    }
    try {
      const kick = info && info.pitch && info.pitch.look && info.pitch.look.kickUp;
      this.kick = kick && typeof kick === 'object' ? kick : { type: 'dust_puff', color: typeof kick === 'string' ? kick : '#C8B48A', amount: 1 };
      this.dustHex = this.kick.color || '#C8B48A';
      this.bladeHex = '#' + new THREE.Color(this.dustHex).lerp(new THREE.Color('#F4FFD8'), 0.5).getHexString();
      this.earthHex = '#' + new THREE.Color(this.dustHex).lerp(new THREE.Color('#EFE2BE'), 0.62).getHexString();      // 타격의 흙먼지: 잔디 색 먼지는 잔디 위에서 보이지 않는다
      this.dustColor = col(this.dustHex);
      if (info && info.pitch) await this.decals.setPitch(info.pitch);   // 바닥 자국 + 땅에서 튀는 것 (STADIUM_SPEC 7장)
    } catch { /* 먼지 색은 기본값으로 */ }
    const ids = (info && info.summons) || [];
    const need = ids.filter((id) => !this.entViews.templates || !this.entViews.templates.has(id));
    if (need.length) {
      const got = await (await again(() => import('./summons.js'))).loadSummonTemplates(need);   // 소환물(모형 · 말 타기)도 경기에서만 받는다
      const all = this.entViews.templates || new Map();
      for (const [k, v] of got) if (v) all.set(k, v);              // 받지 못한 것은 다음 경기에 다시 받는다
      this.entViews.templates = all;
    }
  }

  /** 막 뒤에서, begin 앞에 (scenes/match.js): 방벽 · 필살 소품을 굽고 그림판을 올린다 */
  async prepare(match) {
    try {
      if (this.defense) await this.defense.prepare(match);
      const books = flipbooksOf(this);
      if (books) await books.prepare(match, SHEET_WAIT_MS);
      if (this.entViews) await this.entViews.prepare(this.ctx.stage, this._ctx.quality);
    } catch (err) { this._warnOnce('prepare', err); }
  }

  /** 내 선수의 마디 (GROW_SPEC 2.4): grow = 능력치 차례(ATTRS)의 정수 13개 0 … 5, slot = 우리 팀에서 내 선수의 칸(= match.players 의 번호). begin 바로 앞에 경기마다 한 번. 도전 모드가 아니면 (null, -1). 그림은 shotfx.js 의 growFx */
  setGrow(grow, slot) { this.grow = grow && grow.some((n) => n > 0) ? grow : null; this.growSlot = slot; }

  begin(match) {
    this.match = match;
    this.coldSummons = true;
    this._clearAll();
    this._rescale();
    if (this.wake) this.wake.reset();
    if (this.defense) this.defense.begin(match);
    if (this.replay) this.replay.begin(match);
    if (this.backNet) this.backNet.reset();
  }

  /** 큰 소환물의 등장: 한 자리에서 뭉게뭉게 피지 않고 몸 둘레의 바닥을 따라 물보라 · 먼지가 인다 (한 덩이가 옆구리에 얼룩처럼 붙지 않게) */
  _hullPuff(h, ev, o) {
    const s = Math.sin(ev.yaw || 0), c = Math.cos(ev.yaw || 0), N = 10;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, w = Math.cos(a) * h.wide, l = Math.sin(a) * h.long - h.back;
      puff(this, ev.x + s * l + c * w, ev.z + c * l - s * w, 3, h.color || this.dustHex, 0.6, 2.2, 0.3, 0.9, 0.55, o);
    }
    groundRing(this, ev.x - s * h.back, ev.z - c * h.back, h.wide, h.long, 0.5, o.color || '#FFFFFF', 0.9);
  }

  /** 장면의 tick 끝 (사건이 나간 뒤): 다시 보기 버퍼에 이번 틱을 담는다 — 읽기만 한다 */
  replayTick(match) { if (this.replay) this.replay.record(match); }

  /** 장면의 frame 앞: 이번 프레임에 chars · fx · camera 가 볼 '보기 전용 경기' → { match, alpha } 또는 null (진짜 경기 그대로) */
  replayView(match, frame) { return this.replay ? this.replay.view(match, frame) : null; }

  /** 이긴 경기의 끝 (gfx/endview.js): 종료 단계 뒤에 장면이 더 기다릴 틱 (0 이면 바로 닫는다) */
  endHold(match) { return this.replay ? this.replay.endView.hold(match) : 0; }

  /** 기다리는 동안의 한 틱. 넘길 수 있는 때면 참 */
  endTick(match) { const E = this.replay && this.replay.endView; if (!E) return true; if (match.phase === 'ended') E.wait += 1; return E.canSkip(match); }

  resync(match) {
    this.match = match;
    this.ballFx.reset();
    this.entViews.sync(match, 1);
  }

  onEvent(ev, match) {
    try {
      if (ev.type === 'goal') { this.rings.hurry(GOAL_CLEAR); this.glow.hurry(GOAL_CLEAR); this.streak.hurry(GOAL_CLEAR); }      // 느린 화면이 앞의 고리를 1초까지 늘여 공보다 눈에 띄지 않게
      // 만남의 고리 · 빛은 판정과 함께 걷는다: 결과의 느린 화면이 공이 떠난 빈자리에 그것을 2초 가까이 붙들어 둔다
      if (ev.type === 'clash' && ev.stage === 'result') { this.rings.hurry(MEET.clear); this.glow.hurry(MEET.clear); this.streak.hurry(MEET.clear); }
      this.feel.onEvent(ev, match);
      this._event(ev, match);
      if (this.grow && growFx) growFx(this, ev, match);
      if (this.defense) this.defense.onEvent(ev, match);
      if (this.replay) this.replay.onEvent(ev, match);
      if (this.backNet) this.backNet.onEvent(ev);
    } catch (err) {
      this._warnOnce('event:' + ev.type, err);
    }
  }

  sync(match, alpha) {
    this.match = match;
    this.alpha = alpha;
    this.feel.flush();                           // 이번 틱의 화면 전체 반응 하나 (카메라 sync 앞)
    if (this.replay) this.replay.record(match);  // 장면의 tick 연결이 없을 때의 대신 담기 (같은 틱은 한 번만)
    if (this._meet) this._meetWatch(match);
    this.entViews.sync(match, alpha);
    this.ballFx.sync(match, alpha, this.wtime);
  }

  update(dt, frame) {
    const rdt = dt > 0 ? Math.min(dt, 0.1) : 0;
    const wdt = frame && typeof frame.worldDt === 'number' ? Math.min(frame.worldDt, 0.1) : rdt;
    this.time += rdt;
    this.wtime += wdt;
    this.feel.flush();
    this.feel.shiver(this.match);                // 맞은 쪽 떨림 (chars 가 자리를 놓은 뒤)
    this._runPending();
    const stage = this.ctx.stage;
    if (stage && stage.camera) stage.camera.getWorldPosition(this._cam);
    this._tickEmitters(rdt, wdt);
    this.glow.update(rdt, wdt);
    this.dust.update(rdt, wdt);
    this.streak.update(rdt, wdt, this._cam);
    this.rings.update(rdt, wdt);
    this.decals.update(wdt);
    if (this.coldSummons && this.match) { this.coldSummons = false; this.entViews.warm(stage, this._ctx.quality); }
    this.entViews.tick(rdt, wdt);
    const m = this.match;
    if (m) {
      this.ballFx.draw(this, this.wtime, wdt);
      this.entViews.draw(this, m, this.alpha, this.wtime);
      if (this.defense) this.defense.update(rdt, wdt, m, this.alpha);
      this.hazardFx.draw(this, m, wdt);
      if (this.wake) this.wake.update(wdt, m, this.alpha, this._cam, this.wtime, rdt);
      if (sprintStreaks) sprintStreaks(this, m);
      if (this.replay) this.replay.draw(this);
    }
    if (this.backNet) this.backNet.update(wdt);
    this.streak.commit();
    this.rings.commit();
    this._rescale();
    this._screenBall(m);
    this.screen.update(rdt, stage);
  }

  /** 의성어가 비켜 갈 공 (그려진 자리) */
  _screenBall(m) {
    const b = m && m.ball, s = this.screen.ball;
    s.on = !!b && !b.hidden;
    if (!s.on) return;
    const k = this.alpha;
    const px = b.px ?? b.x, py = b.py ?? b.y, pz = b.pz ?? b.z;
    s.x = px + (b.x - px) * k; s.y = py + (b.y - py) * k; s.z = pz + (b.z - pz) * k;
    s.special = !!b.sp;
  }

  end() {
    if (this.replay) this.replay.end();
    this._clearAll();
    this.match = null;
  }

  dispose() {
    this.end();
    if (this.root.parent) this.root.parent.remove(this.root);
    this.glow.dispose(); this.dust.dispose(); this.streak.dispose(); this.rings.dispose(); this.decals.dispose();
    this.screen.dispose();
    if (this.backNet) this.backNet.dispose();
    if (this.defense) this.defense.dispose();
  }

  setQuality(q) {
    const Q = q || this.ctx.quality || DEFAULT_Q;
    this.scaleK = typeof Q.particleScale === 'number' ? Q.particleScale : 1;
    const maxP = Q.maxParticles || DEFAULT_Q.maxParticles;
    this.glow.setLimit(maxP * 0.65);
    this.dust.setLimit(maxP * 0.35);
    this.streak.setLimit((Q.maxTrails || DEFAULT_Q.maxTrails) * 8);
    this.decals.setCap((Q.maxDecals || 32) * 2);
  }

  resize() { this._rescale(); }

  // ── 공개 API (12.4절) ──

  spawn(name, at, opts) {
    const o = this.opts();
    if (opts) {
      if (opts.color) o.color = opts.color;
      if (opts.color2) o.color2 = opts.color2;
      if (typeof opts.scale === 'number') o.scale = opts.scale;
      if (opts.dir) { o.dx = opts.dir.x || 0; o.dy = opts.dir.y || 0; o.dz = opts.dir.z || 0; }
      if (opts.special) {
        const c = specialColors(opts.special, opts.element);
        o.specialId = opts.special; o.element = c.element;
        if (!o.color) o.color = c.c1;
        if (!o.color2) o.color2 = c.c2;
      }
      if (opts.element) {
        o.element = opts.element;
        const c = specialColors(null, opts.element);
        if (!o.color) o.color = c.c1;
        if (!o.color2) o.color2 = c.c2;
      }
      if (typeof opts.by === 'number') o.by = opts.by;
      o.world = opts.time === 'world';
      if (typeof opts.life === 'number') o.life = opts.life;
    }
    o.match = this.match;
    const p = this._resolve(at);
    if (CONTINUOUS.includes(name)) return this._emitter(name, at && at.isObject3D ? at : null, -1, p, o.life || 0, o);
    const fn = PRESETS[name];
    if (!fn) { this._warnOnce('preset:' + name, null, name); return null; }
    fn(this, p.x, p.y, p.z, o);
    return { id: this.seq++, name, done: true };
  }

  stop(handle, fade) {
    if (!handle) return;
    const e = this.emitters.find((x) => x.id === handle.id);
    if (!e) return;
    const f = typeof fade === 'number' ? fade : 0.3;
    e.stopping = true;
    e.life = e.age + Math.max(0, f);
  }

  /** 화면 번쩍임 (날것). 안쪽 코드는 screenFlash 를 쓴다 — 상한 · 초당 횟수 · '번쩍임 줄이기'가 거기 있다 */
  flash(color, alpha, frames, edge) { this.screen.flash(color, Math.min(FLASH_CAP.alpha, alpha), frames, !!edge); }

  /** 전체 화면 섬광의 문 (F-27 · F-33): 세기는 flashCap.alpha 까지, 1초에 하나.
   *  설정 '번쩍임 줄이기'(reduceFlash)면 세기 × reduceScale, 흰 섬광은 가장자리만. → 냈으면 true */
  screenFlash(color, alpha, frames) {
    const t = this.time, at = this._flashAt;
    let n = 0, old = 0;
    for (let i = 0; i < at.length; i++) { if (t - at[i] < 1) n += 1; if (at[i] < at[old]) old = i; }
    if (n >= FLASH_PER_SEC) return false;
    if (alpha >= FLASH_SEEN) at[old] = t;          // 눈에 겨우 띄는 섬광(센 타격 · 골대 .08)이 뒤따르는 큰 섬광의 자리를 빼앗지 않게
    const reduce = calmMode(this.ctx);
    let a = Math.min(FLASH_CAP.alpha, alpha);
    if (reduce) a *= FLASH_CAP.reduceScale;
    this.flash(color || '#FFFFFF', a, frames, reduce && WHITE_RE.test(color || '#FFFFFF'));
    return true;
  }

  /** 두 단 섬광 (flash 임팩트): 첫 색을 f1 프레임 들고 있다가 둘째 색으로 잦아든다. 같은 문을 지난다 */
  screenFlashSeq(c1, a1, f1, c2, a2, f2) {
    if (!this.screenFlash(c1, a1, f1)) return false;
    const reduce = calmMode(this.ctx);
    this.screen.chain(c2, Math.min(FLASH_CAP.alpha, a2) * (reduce ? FLASH_CAP.reduceScale : 1), f2);
    return true;
  }
  speedLines(on, opts) { this.screen.speed(on, opts); }
  letterbox(on, seconds) { this.screen.letterbox(on, seconds); }

  onomatopoeia(text, at, opts) {
    if (!text) return;
    const p = this._resolve(at);
    this.screen.ono(String(text), p.x, p.y, p.z, opts);
  }

  presets() { return [...Object.keys(PRESETS), ...CONTINUOUS]; }

  count() {
    let trails = this.streak.alive + (this.ballFx.active ? 1 : 0);
    if (trails < 0) trails = 0;
    return { particles: this.glow.alive + this.dust.alive, emitters: this.emitters.length, trails, decals: this.decals.count };
  }

  /** 골 축하의 색종이 (gfx/replay.js 가 화면이 넣은 선수에게 닿는 순간 한 번). 축포는 골문 뒤 관중석에서 터져 이 그림에 잡히지 않는다.
   *  그의 뒤쪽(카메라 반대편)에서만 내린다 — 얼굴 앞을 지나지 않는다. yaw = 그가 보는 쪽(카메라 쪽) */
  goalPaper(x, z, yaw, color) {
    const G = PAPER;
    if (!G) return;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), cs = [color || '#FFFFFF', '#FFFFFF', '#FFD23C'];
    for (let k = 0; k < cs.length; k++) {
      brush(this.dust, cs[k], 1, G.life, G.size, G.size * 0.8, SHAPE.shard, 1.4, -G.fall * 1.4, false, true, 1);
      this.dust.brush.lifeJitter = 0.12;
      for (let i = Math.max(26, this.n(G.count / cs.length)); i > 0; i--) {
        const back = rnd(G.back[0], G.back[1]), lat = rnd(-G.wide, G.wide);
        this.dust.emit(x - fx * back + fz * lat, rnd(G.high[0], G.high[1]), z - fz * back - fx * lat, rnd(-0.7, 0.7), -G.fall * rnd(0.5, 1), rnd(-0.7, 0.7));
      }
    }
  }

  // ── feel.js · impacts.js 가 부르는 것 ──

  /** 이름 붙은 순간 이펙트를 바로 (feel 이 opts() 를 채워 부른다) */
  burst(name, x, y, z, o) {
    const fn = PRESETS[name];
    if (fn) fn(this, x, y, z, o);
  }

  /** freeze 임팩트: 멈춘 화면은 떨리지 않는다 — 히트스톱이 끝난 뒤에 흔든다 (20.9절). px = 화면 px (설정 배율을 곱한 값) */
  deferShake(px, seconds, p, tier = 'A') {
    const x = p.x, y = p.y, z = p.z;
    this.later(RELEASE_STOP, () => this._camShake(px, seconds, x, y, z, 1, tier));
  }

  /** 설정의 흔들림 배율 0–1.5 (11.4절) */
  shakeK() { const raw = this.ctx.settings && this.ctx.settings.shakeScale; return typeof raw === 'number' && Number.isFinite(raw) ? Math.min(1.5, Math.max(0, raw)) : 1; }

  /** 흔들림을 화면 px(720p 기준)로 건다 (임팩트). 설정의 흔들림 배율을 곱한다. tier = 거리 감쇠 등급 */
  shake(px, seconds, x, y, z, freq, tier = 'A') {
    const s = this.shakeK();
    if (px * s > 0) this._camShake(px * s, seconds, x, y, z, freq || 1, tier);
  }

  _camShake(px, seconds, x, y, z, freq, tier) {
    const cam = this.ctx.camera;
    if (!cam) return;
    if (typeof cam.shakePx === 'function') cam.shakePx(px, seconds, { x, y, z }, { tier, freq });
    else cam.shake(px / (BALANCE.feel.shakeRefPxPerM || 45), seconds, { x, y, z }, { freq });
  }

  /** 시야각을 잠깐 좁혔다 되돌린다 (shock 임팩트 — 연출 샷 중에도 건다). 카메라가 그 기능이 없으면 하지 않는다 */
  fovKick(deg, inSec, outSec) {
    const cam = this.ctx.camera;
    if (cam && typeof cam.fovKick === 'function') cam.fovKick(deg, inSec, outSec, { cine: true });
  }

  bloom(scale, seconds) {
    const st = this.ctx.stage;
    if (!st || typeof st.setBloom !== 'function') return;
    st.setBloom(scale, 0);
    this.later(seconds, () => st.setBloom(1, 0.1));
  }

  later(seconds, fn) { this.pending.push({ at: this.time + seconds, fn }); }

  toScreen(x, y, z) {
    const st = this.ctx.stage;
    const out = { x: 0, y: 0 };
    if (st && st.worldToScreen) st.worldToScreen({ x, y, z }, out);
    return out;
  }

  // ── 안쪽 ──

  _runPending() {
    if (!this.pending.length) return;
    const due = [];
    this.pending = this.pending.filter((p) => (p.at <= this.time ? (due.push(p), false) : true));
    for (const p of due) { try { p.fn(); } catch (err) { this._warnOnce('later', err); } }
  }

  _resolve(at) {
    const p = this._p;
    if (at && at.isObject3D) at.getWorldPosition(p);
    else if (at && typeof at.x === 'number') p.set(at.x, at.y || 0, at.z || 0);
    else p.set(0, 0, 0);
    return p;
  }

  _rescale() {
    const st = this.ctx.stage;
    if (!st || !st.size) return;
    const h = st.size.h * (st.size.pr || 1);
    this.glow.setScale(h, st.camera);
    this.dust.setScale(h, st.camera);
  }

  _clearAll() {
    this.glow.clear(); this.dust.clear(); this.streak.clear(); this.rings.clear(); this.decals.clear();
    this.entViews.clear();
    if (this.defense) this.defense.clear();
    this.ballFx.reset();
    this.hazardFx.reset();
    this.emitters.length = 0;
    this.pending.length = 0;
    this.screen.reset();
    this.feel.reset();
    const st = this.ctx.stage;
    if (st && typeof st.setBloom === 'function') st.setBloom(1, 0);
    if (st && typeof st.setGrade === 'function') st.setGrade({}, 0);
  }

  _warnOnce(key, err, detail) {
    if (this._warned.has(key)) return;
    this._warned.add(key);
    console.warn('[hk:fx] ' + (err ? 'effect failed' : 'unknown preset'), detail || key, err ? String(err && err.message || err) : '');
  }

  _colorsOf(specialId, element) { return specialColors(specialId, element); }

  _player(m, id) { return m && m.players && id >= 0 ? m.players[id] : null; }

  /** 색 · 원소 · 필살기 id 를 o 에 */
  _paint(o, specialId, element) {
    const c = specialColors(specialId, element);
    o.color = c.c1; o.color2 = c.c2; o.element = c.element; o.specialId = specialId || null;
    return o;
  }

  /** cls 가 없는 사건의 이펙트 (13.6 · 12.4절의 나머지) */
  _event(ev, m) {
    if (ev.type === 'tackle' && ev.result === 'whiff') PRESETS.slide_miss(this, ev.x, 0, ev.z, this.opts());   // 자국이 tackle 을 맡고 돌아가므로 그 앞에서
    if (this.decals.onEvent(ev, m, this)) return;   // 자국 + 바닥별 튀는 것이 step/jump/land/slide/tackle 먼지를 맡는다
    const o = this.opts();
    o.match = m;
    switch (ev.type) {
      case 'step': if (ev.sprint) PRESETS.step_dust(this, ev.x, 0, ev.z, o); break;
      case 'cutback': PRESETS.cutback(this, ev.x, 0, ev.z, o); break;
      case 'jump': PRESETS.step_dust(this, ev.x, 0, ev.z, o); break;
      case 'land': (ev.hard ? PRESETS.land_hard : PRESETS.land)(this, ev.x, 0, ev.z, o); break;
      case 'dodge': PRESETS.cutback(this, ev.x, 0, ev.z, o); break;
      case 'swing': if (ev.kind === 'slide') PRESETS.slide_dust(this, ev.x, 0, ev.z, o); break;
      case 'tackle': if (ev.result !== 'whiff' && (ev.how === undefined || ev.how === 'slide')) PRESETS.slide_dust(this, ev.x, 0, ev.z, o); break;
      case 'dropBall': PRESETS.ring(this, ev.x, 0, ev.z, o); break;
      case 'kick': this.ballFx.kick(ev, this.wtime); break;   // 슛 단계의 공 꼬리 · 잔상 (F-03)
      case 'parry': this.ballFx.parry(this.wtime); break;      // 쳐낸 공의 꼬리 (F-08)
      case 'touch': {
        // 드리블 터치의 먼지 (F-31): 공을 민 자리에서 발끝만큼. 질주는 조금 크게
        const T = FEEL_LOOK.touchPuff || { scale: 0.55, sprintScale: 0.8 };
        o.scale = ev.sprint ? T.sprintScale : T.scale;
        PRESETS.touch_puff(this, ev.x, 0, ev.z, o);
        break;
      }
      case 'shotCharged': {
        const p = this._player(m, ev.by);
        if (p && ev.stage === 'perfect') PRESETS.charge_perfect(this, p.x, 0, p.z, o);
        break;
      }
      case 'special': this._special(ev, m, o); break;
      case 'summon': {
        this._paint(o, ev.specialId, null);
        this.entViews.onSummon(ev);
        if (ev.stage === 'act') { o.dx = Math.sin(ev.yaw || 0); o.dz = Math.cos(ev.yaw || 0); PRESETS.summon_act(this, ev.x, ev.y || 0, ev.z, o); }
        else {
          const at = ev.stage === 'appear' && this.entViews.startOf ? this.entViews.startOf(ev, m, this._cam, this._at) : ev;
          const hull = ev.stage === 'appear' && this.entViews.hullOf ? this.entViews.hullOf(ev.summon) : null;
          if (hull) this._hullPuff(hull, ev, o); else PRESETS.summon_puff(this, at.x, ev.y || 0, at.z, o);
        }
        break;
      }
      case 'entSpawn': this._entSpawn(ev, m, o); break;
      case 'entEnd': {
        if (ev.entType === 'splitBall' && ev.reason !== 'broken') break;      // 가짜 공은 만나기 전에 스러졌다: 진짜 공이 닿는 자리에 연기를 겹치지 않는다
        const ent = m && m.ents ? m.ents.find((e) => e.id === ev.ent) : null;
        this._paint(o, ent ? ent.specialId : null, ent ? ent.element : null);
        o.scale = 0.6;
        if (ev.reason === 'broken') PRESETS.ent_break(this, ev.x, ev.y || 0, ev.z, o);
        else PRESETS.ent_puff(this, ev.x, ev.y || 0, ev.z, o);
        break;
      }
      case 'clash': this._clash(ev, m, o); break;
      case 'clashMash': this._clashMash(ev, m, o); break;
      case 'duel': {
        if (ev.stage !== 'start') break;
        const ta = m && m.teams ? m.teams[0].colors.primary : '#FFFFFF';
        const tb = m && m.teams ? m.teams[1].colors.primary : '#FFFFFF';
        o.color = ta; o.color2 = tb;
        PRESETS.clash(this, ev.x, 1.1, ev.z, o);
        break;
      }
      case 'hazard': hazardEvent(this, ev, o); break;
      case 'stun': {
        const name = STUN_STYLE[ev.kind];
        const p = this._player(m, ev.victim);
        if (name && p) { o.world = true; this._emitter(name, null, ev.victim, p, Math.max(0.2, (ev.ticks || 30) * TICK), o); }
        break;
      }
      case 'stunEnd': this._stopFollow(ev.victim, 'stun_'); break;
      default: break;
    }
  }

  /** 필살기 4박자: 컷인(기 모음) → 준비 기운 → 임팩트(20.9절) → 비행은 상태에서(ballfx) */
  _special(ev, m, o) {
    this._paint(o, ev.id, ev.element);
    o.by = ev.by;
    const p = this._player(m, ev.by);
    if (ev.phase === 'cutin') {
      if (p) {
        PRESETS.sp_charge(this, p.x, 0, p.z, o);
        const sec = clamp((ev.len || 30) * TICK, 0.2, 3);
        const e = this._emitter('aura', null, ev.by, p, sec, o);
        e.kind = ev.ultimate ? 'ultimate' : ev.kind;
      }
    } else if (ev.phase === 'windup') {
      this._stopFollow(ev.by, 'aura');
      const sec = clamp(((ev.ticks || 30) / Math.max(0.05, ev.slow || 1)) * TICK, 0.2, 3);
      if (p) {
        o.world = true;
        const e = this._emitter('aura', null, ev.by, p, sec / Math.max(0.05, ev.slow || 1), o);
        e.kind = ev.ultimate ? 'ultimate' : ev.kind;
      }
    } else if (ev.phase === 'release') {
      if (ev.kind !== 'save' && ev.kind !== 'defense' && ev.impact && IMPACT_PRESETS && IMPACT_PRESETS['imp_' + ev.impact]) {
        if (typeof ev.dx === 'number') { o.dx = ev.dx; o.dz = ev.dz; }
        o.ev = ev;
        const P = impactPoint(ev, m, this._q);
        if (ev.kind === 'dribble') { o.scale *= 0.6; this.rings.hush(0.45, 0.35); }      // 달려 나가는 몸과 제친 상대가 고리에 묻히지 않게
        if (ev.kind === 'dribble' || ev.impact === 'freeze') this.burst('imp_' + ev.impact, P.x, P.y, P.z, o);      // freeze 는 멈춘 화면 자체가 그림이다 (흰빛 없음)
        else {
          // 멈춘 첫 네 틱은 발과 공만: 작은 별 하나를 공 너머에 두고, 연출은 그 뒤에 터진다
          star(this, P.x + (o.dx || 0) * 0.7, P.y + 0.1, P.z + (o.dz || 0) * 0.7, 0.75, o.color, 0.12);
          const late = { ...o, scale: (o.scale || 1) * RELEASE_SCALE }, X = P.x, Y = P.y, Z = P.z, name = 'imp_' + ev.impact;
          this.later(4 * TICK, () => { if (this.match) this.burst(name, X, Y, Z, late); });
        }
      }
    } else if (ev.phase === 'impact') {
      if (ev.what !== 'player' && ev.kind !== 'defense' && ev.kind !== 'save') PRESETS.sp_impact(this, ev.x, ev.y || 0.5, ev.z, o);
    } else if (ev.phase === 'end') {
      this._stopFollow(ev.by, 'aura');
    }
  }

  _entSpawn(ev, m, o) {
    this._paint(o, ev.specialId, ev.element);
    o.scale = 0.8;
    const type = ev.entType || ev.kind;
    if (type !== 'shock' && type !== 'pull' && type !== 'freeze') PRESETS.ent_puff(this, ev.x, ev.y || 0, ev.z, o);   // 이 셋은 예고 모양이 이미 자리를 보인다
    if (type === 'fissure') {
      const ent = m && m.ents ? m.ents.find((e) => e.id === ev.ent) : null;
      const d = ent && ent.data ? ent.data : null;
      if (d && Number.isFinite(d.x1)) {
        const a = Math.atan2(d.z1 - d.z0, d.x1 - d.x0), len = Math.hypot(d.x1 - d.x0, d.z1 - d.z0);
        for (let s = 0; s < len; s += 4) this.decals.addCrack(d.x0 + Math.cos(a) * s, d.z0 + Math.sin(a) * s, a + rnd(-0.15, 0.15), Math.min(4.5, len - s), '#1A120C');
      }
    } else if (type === 'wall' || type === 'saveWall') {
      puff(this, ev.x, ev.z, 12, this.dustHex, 1, 3, 0.4, 1.2, 0.8, o);
    }
  }

  _clash(ev, m, o) {
    if (ev.stage === 'start') {
      this._paint(o, ev.shotId, null);
      this._meet = { c: m && m.clash, x: ev.x, y: ev.y || 1, z: ev.z, color: o.color, save: ev.saveId || null, el: o.element, id: ev.shotId };
      this.glow.hurry(MEET.clear); this.dust.hurry(MEET.clear);      // 비행이 남긴 알갱이는 걷는다: 멈춘 세계에 뜬 동그란 빛이 공과 헷갈린다
      this._meetWatch(m);
      if (ev.struggle) this.speedLines(true, { color: o.color });
      return;
    }
    if (ev.stage !== 'result') return;
    this.speedLines(false);
    // 결과의 그림(막음 · 완벽 · 골)은 defensefx.js 가 같은 사건에서 낸다
  }

  /** 공과 골키퍼가 만난 한 방. 필살 슛에서 가장 센 순간이다: 비행은 차분하게, 결과는 또렷하게, 여기서 친다.
   *  반반 그림이 먼저 뜨면 그 그림이 걷히는 틱에 (match.clash.t 가 split 을 넘을 때), 아니면 만난 틱에 바로 */
  _meetWatch(m) {
    const q = this._meet, c = q && m ? m.clash : null;
    if (!q) return;
    if (!c || c.stage === 'result') { this._meet = null; return; }
    if (c.split > 0 && c.t < c.split) return;
    this._meet = null;
    const b = m.ball || q, cam = this._cam, o = this._o;
    const x = b.x, y = Math.max(0.5, b.y || q.y), z = b.z, d = Math.hypot(x - cam.x, z - cam.z) || 1, ux = (x - cam.x) / d, uz = (z - cam.z) / d;
    resetOpts(o); o.match = m; o.color = q.color; o.specialId = q.id; o.element = q.el; o.dx = -Math.sign(x) || 1; o.dz = 0;
    // 빛은 모두 공과 골키퍼의 뒤에서 퍼진다: 두 몸과 공이 그 앞에 또렷하게 선다
    star(this, x + ux * 1.3, y + 0.15, z + uz * 1.3, 2.1, q.color, 0.16);
    rays(this, x + ux * 1.2, y, z + uz * 1.2, 12, q.color, 6.5, o);
    for (let i = 0; i < 2; i++) this.rings.emit(x + ux * 0.9, y, z + uz * 0.9, 0.4, 3.6 + i * 1.4, 0.4 + i * 0.14, col(i ? '#FFFFFF' : q.color), 0.9 - i * 0.3, ux, 0, uz, false);
    this.rings.emit(x, 0.06, z, 0.4, 5, 0.5, col(q.color), 1);
    puff(this, x, z, 18, this.dustHex, 2, 6, 0.4, 1.5, 0.8, o);
    sparks(this, x, y, z, 26, q.color, 5, 12, o, 1, 0.5, 0.14, -8, SHAPE.star);
    const C = this.ctx.camera;
    if (C) {
      const k = this.shakeK();
      this.shake(MEET.px, MEET.sec, x, y, z, 1, 'S');
      if (C.kick && k > 0) C.kick(MEET.kick * k, Math.sign(x) || 1, 0);
      if (C.fovKick) C.fovKick(MEET.zoom, 0.05, 0.3, { cine: true, free: true });
    }
    this.screenFlash('#FFFFFF', MEET.flash, 2);
    haptic(this.ctx, 60, 'S', 'clash', true);
  }

  /** 연타가 세질 때마다 공 자리에 그 쪽 색 불꽃 (쏜 쪽 = 슛 색, 막는 쪽 = 세이브 색 · 없으면 골키퍼 팀 색) */
  _clashMash(ev, m, o) {
    const c = m && m.clash;
    const b = m && m.ball;
    if (!c || !b) return;
    const who = m.players[ev.side === 'atk' ? c.shooter : c.gk], mine = !!(who && m.teams[who.team].human >= 0);
    if (mine) haptic(this.ctx, 15, 'C', 'clash_tap', true);      // 내 연타 한 번 = 손끝에 톡
    o.dx = -Math.sign(b.x) * (ev.side === 'atk' ? 1 : -1);
    if (ev.side === 'atk') this._paint(o, (b.sp && b.sp.id) || null, b.sp ? b.sp.element : null);
    else {
      const gk = this._player(m, c.gk);
      if (c.saveId) this._paint(o, c.saveId, null);
      else o.color = gk && m.teams ? m.teams[gk.team].colors.primary : '#FFFFFF';
    }
    PRESETS.clash_spark(this, b.x, b.y, b.z, o);
  }

  // ── 이어지는 이펙트 ──

  _emitter(name, follow, pid, p, life, o) {
    if (this.emitters.length >= 48) this.emitters.shift();
    const e = {
      id: this.seq++, name, follow, pid, x: p.x, y: p.y, z: p.z,
      life: life > 0 ? life : Infinity, age: 0, acc: 0, stopping: false, world: !!o.world,
      c1: o.color || '#FFFFFF', c2: o.color2 || o.color || '#FFFFFF', scale: o.scale || 1, element: o.element, kind: 'shot', lastDt: 0, ringAcc: 0,
    };
    this.emitters.push(e);
    return e;
  }

  _stopFollow(pid, prefix) {
    for (const e of this.emitters) if (e.pid === pid && e.name.startsWith(prefix)) { e.stopping = true; e.life = e.age; }
  }

  _tickEmitters(rdt, wdt) {
    if (!this.emitters.length) return;
    const m = this.match;
    const keep = [];
    for (const e of this.emitters) {
      const dt = e.world ? wdt : rdt;
      e.age += dt;
      if (e.age >= e.life) continue;
      keep.push(e);
      if (dt <= 0 || e.stopping) continue;
      if (e.follow) { e.follow.getWorldPosition(this._p); e.x = this._p.x; e.y = this._p.y; e.z = this._p.z; }
      else if (e.pid >= 0 && m && m.players && m.players[e.pid]) {
        const pl = m.players[e.pid], a = this.alpha;
        e.x = pl.px + (pl.x - pl.px) * a; e.y = pl.py + (pl.y - pl.py) * a; e.z = pl.pz + (pl.z - pl.pz) * a;
      }
      e.lastDt = dt;
      EMIT[e.name](this, e, dt);
    }
    this.emitters = keep;
  }
}

/** 이어지는 이펙트의 한 프레임 몫. 초당 rate 개 × 품질 배율 */
function rate(fx, e, dt, perSec) {
  e.acc += dt * perSec * fx.scaleK * e.scale;
  const n = Math.floor(e.acc);
  e.acc -= n;
  return n;
}

const EMIT = {
  aura(fx, e, dt) { auraFrame(fx, e, rate(fx, e, dt, 60)); },
  smoke(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 12); i < n; i++) {
      brush(fx.dust, e.c1 === '#FFFFFF' ? '#8A8A8A' : e.c1, 0.6, 1.2, 0.4, 1.3, SHAPE.dot, 1, 1, e.world, true, 0.45);
      fx.dust.emit(e.x + rnd(-0.3, 0.3), e.y + 0.2, e.z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.5, 1.2), rnd(-0.3, 0.3));
    }
  },
  trail(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 60); i < n; i++) {
      brush(fx.glow, e.c1, 1, 0.35, 0.3 * e.scale, 0.05, SHAPE.dot, 0, 0, e.world, false);
      fx.glow.emit(e.x, e.y, e.z, 0, 0, 0);
    }
  },
  embers(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 20); i < n; i++) {
      brush(fx.glow, Math.random() < 0.5 ? e.c1 : e.c2, 1.1, 0.8, 0.12, 0.02, elementLook(e.element).shape, 0.8, 2, e.world);
      fx.glow.emit(e.x + rnd(-0.4, 0.4), e.y + rnd(0, 0.5), e.z + rnd(-0.4, 0.4), rnd(-0.3, 0.3), rnd(0.5, 1.5), rnd(-0.3, 0.3));
    }
  },
  stun_freeze(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 14); i < n; i++) {
      brush(fx.glow, '#BFF3FF', 1, 0.6, 0.18, 0.05, SHAPE.shard, 1, -1, e.world);
      fx.glow.emit(e.x + rnd(-0.45, 0.45), e.y + rnd(0.1, 1.7), e.z + rnd(-0.45, 0.45), 0, rnd(-0.2, 0.2), 0);
    }
  },
  stun_shock(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 18); i < n; i++) {
      brush(fx.glow, '#FFE600', 1.2, 0.12, 0.22, 0.05, SHAPE.star, 0, 0, e.world, false);
      fx.glow.emit(e.x + rnd(-0.5, 0.5), e.y + rnd(0.2, 1.8), e.z + rnd(-0.5, 0.5), 0, 0, 0);
    }
  },
  stun_burn(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 24); i < n; i++) {
      brush(fx.glow, Math.random() < 0.5 ? '#FF5A1F' : '#FFD23C', 1.1, 0.5, 0.2, 0.03, SHAPE.dot, 1, 3, e.world);
      fx.glow.emit(e.x + rnd(-0.35, 0.35), e.y + rnd(0.1, 1.5), e.z + rnd(-0.35, 0.35), 0, rnd(0.8, 2), 0);
    }
  },
  stun_dizzy(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 10); i < n; i++) {
      const a = fx.time * 6 + i * 2.1;
      brush(fx.glow, '#FFF4C2', 1.2, 0.25, 0.2, 0.08, SHAPE.star, 0, 0, e.world, false);
      fx.glow.emit(e.x + Math.cos(a) * 0.4, e.y + 2.05, e.z + Math.sin(a) * 0.4, -Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5);
    }
  },
};
