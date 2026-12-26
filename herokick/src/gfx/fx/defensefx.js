// src/gfx/fx/defensefx.js — 수비 필살기 32종과 특수 세이브 8종의 세 박자 (PLAY3_SPEC 2.8). 담당 gfx-fx. 경기에 들어갈 때 따로 받는다 (Fx.load).
//# allFunctionsCalledOnLoad
//
//   1 예고   special{windup}         닿을 범위의 진짜 모양이 바닥에 그 영웅의 색으로 자란다 (원 · 화살 띠 · 부채 · 벽 자리 · 속박 원)
//   2 효과   special{impact} · stun  맞은 상대에게 그린다 — 그 필살기만의 모습(비석 · 석상의 발 · 통나무 울타리 …)이 상대의 자리에 선다
//   3 결과   specialResult           성공이면 그 자리가 환하게 터지고 공이 온 길이 띠로 남는다. 실패면 모습이 잿빛이 되어 무너진다
//            (화면 가운데 위의 문구와 소리는 ui/tiers.js · audio/matchfx.js 가 같은 사건에서 낸다)
// 세이브는 골키퍼 앞에 방패 · 손바닥 · 멈춤의 모습이 서고, 격돌 결과의 틱에 막음(하늘색) · 완벽(금색) · 골(붉은 줄기) 하나를 그린다.
//
// 필살기마다의 모습은 아래 SIGS 표 한 줄이다. 도형 조각을 굽는 도구와 방벽 일곱은 walls.js 에 있다.
// 시간: 예고 · 모습의 움직임은 세계 시간(멈춤 동안 함께 멈춘다), 맞은 자리의 터짐은 실제 시간.

import * as THREE from '../three.js';
import { breathe } from '../../core/slice.js';
import { BALANCE, getSpecial } from '../../data/index.js';
import { SHAPE } from './particles.js';
import { col, clamp, rnd, brush, star, orb, sparks, lines, puff, bolt, motifParticles, elementExtras, resetOpts, specialColors } from './elements.js';
import { Prop, WALLS, bake, bakedOf, buildWall, paintTexture, uploadPaint } from './walls.js';
import { Trail } from './trails.js';

const PI = Math.PI;
const DF = BALANCE.special.defense;
export const LOOK = Object.freeze({
  grey: '#8D9096', gold: '#FFD23C', sky: '#7FD8FF', red: '#FF3B2E',
  edge: 0.17,                       // 예고 테두리의 굵기 (m)
  rushW: 2.2,                       // 돌진 화살 띠의 폭 (m)
  rope: 0.25,                       // 끄는 줄의 굵기 (m)
  behind: 0.75,                     // 상대 뒤에 서는 모습까지 (m) — 상대와 공을 가리지 않는다
  hold: 48 / 60, out: 0.35,         // 결과를 보이는 동안 · 물러나는 동안 (초)
  missBreak: 0.55,
  beat: 0.22,                       // 닿은 뒤 뺏은 쪽의 고리까지 (초)
  glare: 0.7,                       // 닿은 뒤 화면의 번짐을 낮춰 두는 동안 (초)
  log: 48,
  // 모습이 비치는 정도: 맞고 after 초 뒤에는 뒤로 물러나고(rest — 상대 둘레의 것은 around), 공 · 내 선수 · 맞은 상대를 가리면 hide 까지.
  // 필살 세이브의 모습은 골키퍼나 공을 가리면 만남에서 clash, 결과에서 saved 까지 비치고, 뒤에 서 있으면 clashRest 로 또렷하다
  // 통한 틱이 주인공이다: 닿고 6틱 안에 모습이 비켜나 맞은 몸 · 공 · 뺏은 선수가 드러난다
  clear: { after: 4 / 60, rest: 0.42, around: 0.32, hide: 0.22, clash: 0.24, clashRest: 0.8, saved: 0.2, speed: 16, freeze: 0.72, freezeHide: 0.45, mark: 0.7, markBack: 0.7 },   // mark: 맞은 자리의 표식은 몸 뒤(카메라에서 markBack m 먼 쪽)에 서서 두 몸이 그 앞에 어둡게 선다 · freeze: 얼음 · 사슬은 묶였다는 설명 그 자체라 덜 비킨다
});

const EXT = new Map();
/** 구운 모습의 크기 { r 가운데에서 옆으로 (m), h 꼭대기 } — 한 번만 잰다 */
function extOf(key, baked) {
  let e = EXT.get(key);
  if (e) return e;
  e = { r: 0.3, h: 0.3 };
  for (const g of [baked.solid, baked.tex, baked.glow]) {
    const P = g && g.attributes.position;
    if (P) for (let i = 0; i < P.count; i++) { const x = Math.abs(P.getX(i)), y = P.getY(i); if (x > e.r) e.r = x; if (y > e.h) e.h = y; }
  }
  EXT.set(key, e);
  return e;
}

/** 색의 밝기 0–1 (선형). 옅은 색의 번쩍임은 몸을 하얗게 지우므로 약하게 낸다 */
const lum = (c) => 0.21 * c.r + 0.72 * c.g + 0.07 * c.b;

// 예고 장판과 맞은 자리는 "영웅의 색"이어야 읽힌다. 명단의 첫 색이 흰빛에 가까우면(강철 · 바람 · 빛) 둘째 색을 앞세우고,
// 둘 다 옅은 셋은 영웅의 옷에서 고른다. 소품과 벽은 명단의 색 그대로다.
const GROUND = { merry_snatch: ['#2FB45A', '#F7A8CF'], gascon_riposte: ['#3E7DEB', '#E3EAF2'], armored_car: ['#D08A2C', '#C9D3DE'] };
const vivid = (h) => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (Math.max(r, g, b) - Math.min(r, g, b)) / 255; };
const groundPair = (id, c1, c2) => GROUND[id] || (vivid(c1) < 0.36 && vivid(c2) > vivid(c1) ? [c2, c1] : [c1, c2]);

// ── 조각 묶음 (여러 모습이 같이 쓴다) ─────────────────────────────────────────

const ringOf = (n, r, f, a0 = 0, span = PI * 2) => { const L = []; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * span; L.push(...f(Math.sin(a) * r, Math.cos(a) * r, a, i)); } return L; };

/** 손바닥 (앞이 +z, 손가락이 위) */
function hand(s, y, pt, tip = pt) {
  const L = [['box', [1.0 * s, 0.95 * s, 0.34 * s], [0, y, 0], null, pt], ['sph', [0.32 * s], [-0.3 * s, y - 0.3 * s, 0.1 * s], null, pt]];
  for (let i = 0; i < 4; i++) {
    const x = (-0.39 + i * 0.26) * s, len = [0.62, 0.78, 0.74, 0.54][i] * s, a = (1.5 - i) * 0.09;
    L.push(['cyl', [0.115 * s, 0.13 * s, len, 8], [x - Math.sin(a) * -len * 0.1, y + 0.47 * s + len / 2, 0], [0.12, 0, a], pt], ['sph', [0.125 * s], [x - Math.sin(a) * len * 0.5, y + 0.47 * s + len, 0.05 * s], null, tip]);
  }
  L.push(['cyl', [0.13 * s, 0.16 * s, 0.62 * s, 8], [-0.66 * s, y + 0.08 * s, 0.06 * s], [0, 0, 0.85], pt], ['sph', [0.14 * s], [-0.9 * s, y + 0.3 * s, 0.06 * s], null, tip]);
  return L;
}

/** 포효하는 사자 얼굴 (앞이 +z) */
function lion(s, y, mane, face) {
  const p = (x, dy, z) => [x * s, y + dy * s, z * s];
  return [
    ['star', [16, 1.32 * s, 0.98 * s, 0.16 * s], p(0, 0, -0.12), null, mane], ['star', [13, 1.08 * s, 0.82 * s, 0.18 * s], p(0, 0, 0), [0, 0, 0.12], face],
    ['cyl', [0.7 * s, 0.74 * s, 0.26 * s, 18], p(0, -0.02, 0.12), [PI / 2, 0, 0], '#F4C65A'],
    ['sph', [0.2 * s], p(-0.6, 0.62, 0.06), null, face], ['sph', [0.2 * s], p(0.6, 0.62, 0.06), null, face],
    ['sph', [0.24 * s], p(-0.18, -0.12, 0.34), null, '#FFF1CC'], ['sph', [0.24 * s], p(0.18, -0.12, 0.34), null, '#FFF1CC'],
    ['cone', [0.15 * s, 0.17 * s, 3], p(0, 0.08, 0.5), [PI, 0, 0], '#5A2A1A'],
    ['cyl', [0.3 * s, 0.24 * s, 0.1 * s, 14], p(0, -0.42, 0.3), [PI / 2, 0, 0], '#6E1420'],
    ['cone', [0.07 * s, 0.2 * s, 5], p(-0.17, -0.3, 0.4), [PI, 0, 0], 'w'], ['cone', [0.07 * s, 0.2 * s, 5], p(0.17, -0.3, 0.4), [PI, 0, 0], 'w'],
    ['sph', [0.1 * s, 8, 6], p(-0.3, 0.22, 0.3), null, '!#FFFFFF'], ['sph', [0.1 * s, 8, 6], p(0.3, 0.22, 0.3), null, '!#FFFFFF'],
    ['box', [0.34 * s, 0.08 * s, 0.1 * s], p(-0.3, 0.36, 0.3), [0, 0, -0.4], '#8A4A14'], ['box', [0.34 * s, 0.08 * s, 0.1 * s], p(0.3, 0.36, 0.3), [0, 0, 0.4], '#8A4A14'],
  ];
}

/** 불꽃 다발: 둘레에 선 혀 n 개 */
const flames = (n, r, h, a = '#FF3B1E/#FFC23C', b = '#FF7A1E/#FFF0A0') => ringOf(n, r, (x, z, t, i) => [['shp', ['flame', h * (0.55 + 0.2 * (i % 2)), h * (0.8 + 0.32 * ((i * 7) % 3) / 2), 0.05], [x, 0.05, z], [0, t, 0], '!' + (i % 2 ? a : b), (i % 3) / 4]]);

/** 음표 */
const note = (x, y, z, s, p) => [['sph', [0.24 * s, 8, 6], [x, y, z], null, p], ['box', [0.07 * s, 0.9 * s, 0.07 * s], [x + 0.2 * s, y + 0.45 * s, z], null, p], ['box', [0.42 * s, 0.17 * s, 0.07 * s], [x + 0.38 * s, y + 0.8 * s, z], [0, 0, -0.45], p]];

const slashMark = (a, b) => [['shp', ['crescent', 1.7, 1.9, 0.04], [0, 0, 0], null, '!' + a], ['shp', ['crescent', 1.35, 1.0, 0.05], [0, 0.22, 0.03], null, '!' + b]];

// ── 그림 (캔버스) ─────────────────────────────────────────────────────────────

/** 붓으로 한 번에 그린 먹 고리 */
function ensoPaint(c, w, h) {
  const R = w * 0.37;
  c.translate(w / 2, h / 2); c.lineCap = 'round';
  for (let k = 0; k < 26; k++) {
    const off = (k - 13) * w * 0.0062, a0 = -1.2 + ((k * 37) % 11) * 0.014, a1 = a0 + PI * (1.72 + ((k * 53) % 17) * 0.012);
    c.strokeStyle = k % 7 === 3 ? 'rgba(156,140,255,0.95)' : `rgba(22,16,38,${0.72 + ((k * 29) % 7) * 0.04})`;
    c.lineWidth = w * (0.006 + 0.004 * ((k * 13) % 5));
    c.beginPath(); c.arc(0, 0, R + off, a0, a1); c.stroke();
  }
  c.fillStyle = 'rgba(22,16,38,0.9)';
  for (let i = 0; i < 22; i++) { const a = 4.3 + ((i * 41) % 13) * 0.05, r = R + (((i * 17) % 9) - 4) * w * 0.016; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, w * (0.004 + 0.004 * (i % 3)), 0, 7); c.fill(); }
}

/** 해시계의 판: 겹 고리와 시각 눈금 */
function dialPaint(c, w, h) {
  c.translate(w / 2, h / 2); c.strokeStyle = '#FFFFFF'; c.lineCap = 'butt';
  for (const [r, l] of [[0.46, 9], [0.4, 4], [0.24, 5], [0.1, 6]]) { c.lineWidth = l * w / 512; c.beginPath(); c.arc(0, 0, r * w, 0, 7); c.stroke(); }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * PI * 2, big = i % 4 === 0;
    c.lineWidth = (big ? 9 : 4) * w / 512;
    c.beginPath(); c.moveTo(Math.cos(a) * w * (big ? 0.24 : 0.36), Math.sin(a) * w * (big ? 0.24 : 0.36)); c.lineTo(Math.cos(a) * w * 0.46, Math.sin(a) * w * 0.46); c.stroke();
  }
}

/** 두루마리의 글줄 (읽을 수 없는 붓 자국) */
function scrollPaint(c, w, h) {
  c.fillStyle = '#F2E6C0'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#8A5AC8'; c.fillRect(0, 0, w, h * 0.09); c.fillRect(0, h * 0.91, w, h * 0.09);
  c.strokeStyle = '#4A3560'; c.lineWidth = h * 0.045; c.lineCap = 'round';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 30; i++) {
    const x = (i + 0.3) * (w / 30), y = h * (0.26 + r * 0.24), k = (i * 7 + r * 5) % 6;
    if (k === 0) continue;
    c.beginPath(); c.moveTo(x, y + (k % 2 ? 0 : h * 0.04)); c.quadraticCurveTo(x + w * 0.008, y - h * 0.06 * (k - 2) / 2, x + w * 0.02, y + h * 0.03 * (k % 3)); c.stroke();
  }
}

// ── 필살기마다의 모습 ─────────────────────────────────────────────────────────
// at   자리: behind 상대 바로 뒤(카메라 반대쪽) · victim 상대 · caster 시전자 · back 시전자 뒤 · ride 시전자와 함께(앞을 봄) · path 돌진 띠 위 · keeper 골키퍼 앞
// go   움직임: drop 하늘에서 떨어짐 · rise 맞는 순간 솟음 · stand 예고 동안 나타남 · sweep 한 바퀴 휘두름 · close 좁혀 듦 · burst 발동에 흩어짐 · mark 맞은 자리에 찍혔다 사라짐 · with 예고부터 끝까지
// spin 초당 돌림 · a 진하기 · y 높이 · tilt 기울기 · back 격돌 동안 골키퍼 등 뒤로 물러서는 거리 (m)

const P = (k, at, go, parts, more) => ({ k, at, go, parts, ...more });

export const SIGS = Object.freeze({
  // ── 충격파 (4.5 m 원) ──
  great_stele: { crack: 6, dust: 18, props: [P('stele', 'behind', 'drop', () => {
    const L = [['box', [1.5, 4.3, 0.95], [0, 2.1, 0], [0, 0, 0.015], '#7E5C36/#CFA468'], ['dod', [0.7], [0.12, 4.2, 0], [0.3, 0.4, 0], '#CFA468'], ['dod', [0.55], [-0.85, 0.2, 0.3], null, '#6E4E2C'], ['dod', [0.5], [0.9, 0.18, 0.35], null, '#6E4E2C']];
    for (let c = 0; c < 4; c++) for (let r = 0; r < 8; r++) if ((c * 5 + r * 3) % 7) L.push(['box', [0.17, 0.08 + 0.14 * ((c + r) % 3) / 2, 0.05], [-0.48 + c * 0.32, 0.75 + r * 0.42, 0.49], [0, 0, ((c * r) % 3) * 0.5], '#3E2812']);
    return L;
  })] },
  naginata_cyclone: { props: [
    P('sweep', 'caster', 'sweep', () => [['ring', [3.5, 4.5, 30, 2.5], [0, 0.9, 0], [-PI / 2, 0, 0], '!#EAF1FA'], ['ring', [3.0, 3.4, 30, 2.1], [0, 0.86, 0], [-PI / 2, 0, 0], '!b'], ['shp', ['crescent', 0.95, 1.2, 0.07], [4.15, 0.95, 0.35], [-PI / 2, 0, -1.2], '#FFFFFF']]),
    P('naga', 'victim', 'mark', () => slashMark('#FFFFFF', 'b'), { y: 1.1, tilt: -0.5 })] },
  uproot_mountains: { crack: 5, dust: 16, props: [P('peaks', 'behind', 'rise', () => {
    const L = [];
    for (const [x, z, r, h, t] of [[0, -0.5, 1.15, 4.1, 0], [-1.35, 0, 0.85, 2.9, 0.2], [1.3, -0.1, 0.9, 3.2, 0.3], [-2.2, 0.7, 0.6, 1.7, 0.5], [2.15, 0.6, 0.62, 1.9, 0.5]]) L.push(['cone', [r, h, 5], [x, h / 2 - 0.1, z], [0, x * 2, x * 0.04], '#5E3E20/#DDA958', t], ['cone', [r * 0.42, h * 0.36, 5], [x, h * 0.82 + 0.02, z], [0, x * 2, 0], '#FFE7B0', t]);
    for (let i = 0; i < 6; i++) L.push(['dod', [0.26 + 0.1 * (i % 3)], [-2.4 + i * 0.95, 0.2, 1.0 - 0.25 * (i % 2)], [i, i, 0], '#8E6434', 0.5]);
    return L;
  })] },
  oliphant_blast: { waves: true, bolts: 5, props: [P('horn', 'caster', 'stand', () => {
    const L = [], n = 9;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), a = -1.25 + u * 1.35; L.push(['cyl', [0.12 + 0.3 * u * u + 0.05, 0.1 + 0.28 * u * u, 0.36, 10], [0, 3.35 - Math.cos(a) * 1.35 + 0.2, Math.sin(a) * 1.35 + 0.55], [PI / 2 - a * 0.9, 0, 0], i % 3 === 1 ? 'g' : '#FFF6DC']); }
    L.push(['tor', [0.5, 0.09], [0, 2.32, 0.86], [0.1, 0, 0], 'g'], ['cyl', [0.44, 0.44, 0.06, 12], [0, 2.3, 0.84], [PI / 2, 0, 0], '#5A3A20']);
    return L;
  })] },
  pendragon_flame: { flameRing: true, props: [
    P('dragonflag', 'back', 'stand', () => [['cyl', [0.07, 0.07, 4.6, 6], [-1.15, 2.3, 0], null, '#6E4A24'], ['sph', [0.16], [-1.15, 4.7, 0], null, 'g'], ['box', [2.5, 0.1, 0.1], [0.08, 4.35, 0], null, 'g'], ['shp', ['cloth', 2.2, 2.7, 0.07], [0.12, 1.62, 0], null, '#C9201C'], ['shp', ['dragon', 0.92, 0.92, 0.09], [0.12, 3.0, 0.06], null, 'g']]),
    P('pillar', 'victim', 'rise', () => flames(8, 0.75, 2.5), { a: 0.92 })] },
  broken_chains: { dust: 8, props: [
    P('chain', 'caster', 'burst', () => ringOf(24, 4.2, (x, z, a, i) => [['tor', [0.3, 0.085, 0, 6, 10], [x, 0.55, z], i % 2 ? [PI / 2, 0, -a] : [0, a, 0], i % 2 ? '#C9D3DE' : '#8E9AAC', (i % 6) / 8]])),
    P('shackle', 'victim', 'mark', () => [['tor', [0.95, 0.17, 2.5, 6, 12], [0, 0.1, 0], [0, 0, 0.32], '#DDE6F0'], ['tor', [0.95, 0.17, 2.5, 6, 12], [0, -0.1, 0], [0, 0, PI + 0.32], '#DDE6F0'], ['star', [9, 0.8, 0.26, 0.05], [1.0, 0.05, 0.1], null, '!#FF8A3C'], ['star', [9, 0.8, 0.26, 0.05], [-1.0, -0.05, 0.1], null, '!#FF8A3C']], { y: 1.1, slow: 2 })] },
  colossus_step: { crack: 6, dust: 22, props: [P('foot', 'behind', 'drop', () => {
    const L = [['box', [1.7, 0.5, 2.5], [0, 0.32, 0.1], null, '#B08A54'], ['sph', [0.86, 12, 8], [0, 0.7, -0.5], null, '#CBA168'], ['cyl', [0.92, 0.72, 4.4, 12], [0, 2.8, -0.62], null, '#B98F55/#EBCF9A'], ['box', [1.86, 0.16, 2.7], [0, 0.08, 0.1], null, '#7A5628'], ['box', [1.84, 0.22, 0.4], [0, 0.66, 0.35], [0.25, 0, 0], 'g'], ['tor', [0.86, 0.12, 0, 6, 16], [0, 1.45, -0.62], [PI / 2, 0, 0], 'g']];
    for (let i = 0; i < 5; i++) L.push(['sph', [0.22 - 0.02 * i, 8, 6], [-0.64 + i * 0.32, 0.36, 1.38 - 0.05 * i * i * 0.4], null, '#E3C48C']);
    return L;
  })] },

  // ── 돌진 (8 m 화살 띠) ──
  armored_car: { props: [
    P('car', 'ride', 'with', () => [['cone', [1.5, 1.5, 16], [0, 1.55, 0], null, '#8A6534/#D9B679'], ['cyl', [1.5, 1.62, 0.55, 16], [0, 0.56, 0], null, '#6B4C26/#A67E45'], ['cone', [0.34, 0.55, 10], [0, 2.5, 0], null, '#5E4220'], ...ringOf(10, 1.6, (x, z, a) => [['cyl', [0.09, 0.11, 0.5, 6], [x, 0.62, z], [PI / 2, 0, -a], '#4A505A']]), ...ringOf(8, 0.98, (x, z, a) => [['box', [0.09, 1.25, 0.06], [x * 0.83, 1.6, z * 0.83], [0.78 * Math.cos(a), 0, -0.78 * Math.sin(a)], '#5E4220']])], { a: 0.8, spin: 5 }),
    P('gears', 'victim', 'mark', () => [...ringOf(10, 0.86, (x, z, a) => [['box', [0.24, 0.3, 0.14], [x - 0.35, z, 0], [0, 0, -a], '#E0C27C']]), ['tor', [0.66, 0.16, 0, 6, 18], [-0.35, 0, 0], null, '#E0C27C'], ...ringOf(8, 0.55, (x, z, a) => [['box', [0.18, 0.22, 0.14], [x + 0.85, z + 0.55, 0.05], [0, 0, -a], '#DDE6F0']]), ['tor', [0.4, 0.12, 0, 6, 16], [0.85, 0.55, 0.05], null, '#DDE6F0'], ['star', [10, 1.3, 0.35, 0.03], [0, 0, -0.08], null, '!#FFC36A']], { y: 1.15, slow: 2 })] },
  five_passes: { gates: 5, props: [P('glaive', 'victim', 'mark', () => slashMark('g', '#FFFFFF'), { y: 1.15, tilt: 0.7, s: 1.15 })] },
  gascon_riposte: { feathers: 10, props: [
    P('rapier', 'ride', 'with', () => [['cone', [0.09, 3.6, 6], [0, 1.2, 2.5], [PI / 2, 0, 0], '#FFFFFF'], ['cone', [0.24, 3.9, 6], [0, 1.2, 2.6], [PI / 2, 0, 0], '!#8FF0D0'], ['sph', [0.3, 12, 6], [0, 1.2, 0.72], null, 'g'], ['tor', [0.32, 0.05], [0, 1.2, 0.66], null, '#FFF0B0'], ['shp', ['feather', 1.5, 1.5, 0.06], [0.1, 2.0, -0.2], [-0.75, 0.3, 0], 'w']]),
    P('pierce', 'victim', 'mark', () => [['star', [4, 1.9, 0.16, 0.04], [0, 0, 0], null, '!#FFFFFF'], ['star', [4, 1.0, 0.18, 0.05], [0, 0, 0.02], [0, 0, PI / 4], '!a'], ['tor', [0.8, 0.05], [0, 0, 0.03], null, '!#FFFFFF']], { y: 1.15 })] },
  gojo_bridge_swallow: { rail: true, props: [
    P('swallow', 'ride', 'with', () => [['shp', ['swallow', 1.7, 1.9, 0.06], [0, 0.95, 1.5], [PI / 2, 0, 0], '#4A3FA8'], ['shp', ['swallow', 1.35, 1.5, 0.08], [0, 1.0, 1.5], [PI / 2, 0, 0], '!#A99CFF'], ['shp', ['swallow', 0.8, 0.9, 0.05], [-1.35, 1.5, 0.5], [PI / 2, 0, 0], '#6E5FE0'], ['shp', ['swallow', 0.8, 0.9, 0.05], [1.35, 1.35, 0.1], [PI / 2, 0, 0], '#6E5FE0']]),
    P('swcut', 'victim', 'mark', () => [['shp', ['swallow', 1.7, 1.7, 0.04], [0, 0, 0], null, '!#E8E0FF'], ['shp', ['swallow', 1.3, 1.3, 0.06], [0, 0.03, 0.02], null, '#6E5FE0']], { y: 1.3, tilt: 0.5 })] },
  queens_chariot: { dust: 16, props: [P('wheel', 'victim', 'mark', () => [['tor', [1.0, 0.13, 0, 6, 24], [0, 0, 0], null, '#C98A3A'], ['tor', [1.16, 0.05, 0, 6, 24], [0, 0, 0], null, '#E83E9C'], ['cyl', [0.24, 0.24, 0.3, 10], [0, 0, 0], [PI / 2, 0, 0], 'g'], ...ringOf(8, 0.52, (x, z, a) => [['box', [0.11, 0.9, 0.1], [x, z, 0], [0, 0, -a], '#8A5A24']])], { y: 1.2, roll: 9, slow: 2 })] },
  wrath_of_achilles: { fireTrail: true, props: [
    P('rage', 'ride', 'with', () => [...flames(9, 0.85, 1.9), ['shp', ['crescent', 0.62, 1.0, 0.16], [0, 2.35, -0.05], [0, PI / 2, 0], '#E0261C'], ['shp', ['flame', 1.3, 2.4, 0.05], [0, 0.6, -0.9], [-1.2, 0, 0], '!#FF3B1E/#FFC23C']], { a: 0.85 }),
    P('spear', 'victim', 'mark', () => [['cyl', [0.055, 0.055, 3.4, 6], [-0.5, 0.65, 0], [0, 0, 0.65], '#8A5A2A'], ['cone', [0.17, 0.75, 4], [0.76, -1.0, 0], [0, 0, PI + 0.65], '#FFE9C0'], ['star', [9, 1.55, 0.5, 0.04], [0.1, -0.1, -0.06], null, '!#FF5A2A'], ['star', [9, 0.9, 0.36, 0.05], [0.1, -0.1, 0], [0, 0, 0.3], '!#FFD86A']], { y: 1.2, slow: 2 })] },

  // ── 끌어당김 (25° 부채 12 m) ──
  alesia_ring: { rope: { w: 0.25, c: '#D9A052' }, dust: 14, props: [P('stakes', 'victim', 'close', () => [
    ...ringOf(13, 1.3, (x, z, a, i) => [['cyl', [0.17, 0.19, 1.1, 6], [x, 0.5, z], [0, a, 0], i % 2 ? '#7A4E24/#B9823F' : '#6B421C/#A8733A', 0.3], ['cone', [0.2, 0.36, 6], [x, 1.22, z], null, '#FFDFA0', 0.3]]),
    ...ringOf(18, 2.15, (x, z, a, i) => [['cyl', [0.17, 0.2, 1.3, 6], [x, 0.6, z], [0, a, 0], i % 2 ? '#6B421C/#A8733A' : '#7A4E24/#B9823F', 0], ['cone', [0.2, 0.36, 6], [x, 1.42, z], null, '#FFDFA0', 0]]),
    ['tor', [2.15, 0.06, 0, 6, 30], [0, 0.95, 0], [PI / 2, 0, 0], '#F2C230', 0], ['tor', [1.3, 0.06, 0, 6, 26], [0, 0.8, 0], [PI / 2, 0, 0], '#F2C230', 0.3]], { follow: true })] },
  loom_threads: { rope: { w: 0.07, n: 5, fan: 0.55, c: '#F2B233', shuttle: true }, props: [P('coil', 'victim', 'rise', () => {
    const L = [];
    for (let i = 0; i < 6; i++) L.push(['tor', [0.62 - 0.05 * (i % 2), 0.055, 0, 6, 22], [0, 0.3 + i * 0.27, 0], [PI / 2 + 0.16 * (i % 2 ? 1 : -1), 0, 0], i % 2 ? '#F2B233' : '#D9364F', i / 8]);
    return L;
  }, { spin: 7, follow: true })] },
  merry_snatch: { rope: { w: 0.25, braid: true, c: '#E8D9A8', c2: '#8A6A3A' }, props: [P('arrow', 'victim', 'shoot', () => [['cyl', [0.075, 0.075, 2.3, 6], [0, 0, -0.6], [PI / 2, 0, 0], '#C99A54'], ['cone', [0.24, 0.6, 4], [0, 0, 0.8], [PI / 2, 0, 0], '#F4FAFF'], ['shp', ['feather', 1.5, 0.95, 0.05], [0, 0, -1.0], [-PI / 2, 0, 0], '#2FA84F'], ['shp', ['feather', 1.5, 0.95, 0.05], [0, 0, -1.0], [-PI / 2, PI / 2, 0], '#F7A8CF'], ['tor', [0.62, 0.1, 0, 6, 20], [0, 0, 0.45], null, '#E8D9A8'], ['star', [10, 0.8, 0.36, 0.05], [0, 0, 0.62], null, '#2FA84F']], { y: 0.95, follow: true })] },
  nemean_grapple: { rope: { w: 0.3, n: 2, fan: 1.25, c: '#F2C230', solid: true }, props: [
    P('hands', 'victim', 'grip', () => [...hand(0.95, 0, '#D9991E/#FFE08A').map((p) => sideOf(p, -1)), ...hand(0.95, 0, '#D9991E/#FFE08A').map((p) => sideOf(p, 1))], { y: 0.95, follow: true }),
    P('liongold', 'back', 'stand', () => lion(1.15, 2.9, '#B4761A', '#F2A83A'))] },
  sealed_door: { wind: true, rope: { w: 0.16, n: 3, fan: 0.5, c: '#9A6BFF' }, props: [
    P('door', 'back', 'stand', () => {
      const L = [['cyl', [1.15, 1.15, 0.08, 20], [0, 1.9, -0.28], [PI / 2, 0, 0], '#1A0F38'], ['box', [2.3, 3.5, 0.1], [0, 1.8, -0.36], null, '#2A1660']];
      for (let i = 0; i < 4; i++) L.push(['tor', [0.28 + i * 0.27, 0.06, 4.6, 6, 18], [0, 1.9, -0.2 + 0.03 * i], [0, 0, i * 1.1], i % 2 ? '!#C49BFF' : '!#8A4DFF', 0.4]);
      for (const s of [-1, 1]) L.push(['box', [0.62, 4.0, 0.8], [s * 1.5, 2.0, 0], null, '#8E7A5C/#C9B48C'], ['box', [0.16, 3.7, 0.12], [s * 1.18, 1.85, 0.42], null, 'g'], ['box', [0.95, 3.4, 0.16], [s * 2.05, 1.75, 0.75], [0, s * -1.05, 0], '#A8936C', 0.5], ['box', [0.5, 0.5, 0.08], [s * 2.1, 1.9, 0.9], [0, s * -1.05, 0], 'g', 0.6]);
      L.push(['box', [4.0, 0.62, 0.95], [0, 4.2, 0], null, '#C9B48C'], ['box', [3.5, 0.18, 0.12], [0, 4.0, 0.5], null, 'g'], ['star', [12, 0.42, 0.26, 0.1], [0, 4.3, 0.52], null, 'g']);
      return L;
    }),
    P('suck', 'victim', 'rise', () => [0, 1, 2, 3].map((i) => ['tor', [1.25 - i * 0.26, 0.09, 4.9, 6, 22], [0, 0.35 + i * 0.42, 0], [PI / 2, 0, i * 1.3], i % 2 ? '!#C49BFF' : '!#7A3DF0', i / 6]), { spin: -11, follow: true })] },
  three_foresights: { rope: { w: 0.12, dots: 10, c: '#C9A0FF', arc: 1.6 }, petals: 12, props: [P('peony', 'victim', 'rise', () => [
    ...ringOf(9, 0.5, (x, z, a) => [['shp', ['petal', 1.25, 1.35, 0.06], [x, 0.14, z], [-PI / 2 + 0.32, 0, 0], 'b', 0]].map((p) => petalAt(p, a, 0.5, 0.12, 0.32))),
    ...ringOf(8, 0.34, (x, z, a) => [['shp', ['petal', 1.0, 1.1, 0.06], [x, 0.26, z], null, '#F48CC4', 0.2]].map((p) => petalAt(p, a + 0.35, 0.34, 0.24, 0.62))),
    ...ringOf(6, 0.18, (x, z, a) => [['shp', ['petal', 0.7, 0.8, 0.06], [x, 0.36, z], null, '#FFE0F0', 0.4]].map((p) => petalAt(p, a, 0.18, 0.34, 0.95))),
  ], { follow: true })] },

  // ── 속박 (3.5 m 원) ──
  austerlitz_mist: { fog: true, props: [
    P('crystals', 'center', 'rise', () => {
      const L = [];
      for (const [a, r, h, w, t] of [[2.4, 1.1, 2.5, 0.34, 0], [3.1, 1.25, 3.0, 0.4, 0.05], [3.8, 1.1, 2.3, 0.32, 0.1], [1.7, 1.15, 1.7, 0.28, 0.2], [4.6, 1.15, 1.6, 0.28, 0.2], [0.8, 1.1, 0.8, 0.24, 0.35], [5.5, 1.1, 0.9, 0.24, 0.35], [0.1, 1.05, 0.55, 0.22, 0.4], [2.7, 2.1, 1.4, 0.26, 0.4], [3.6, 2.2, 1.2, 0.26, 0.4], [1.3, 2.3, 0.9, 0.22, 0.5], [5.0, 2.3, 0.9, 0.22, 0.5]]) L.push(['cone', [w, h, 5], [Math.sin(a) * r, h / 2, Math.cos(a) * r], [Math.cos(a) * 0.24, a, -Math.sin(a) * 0.24], '#6FC4F2/#F4FCFF', t]);
      return L;
    }, { face: true }),
    P('wintersun', 'behind', 'stand', () => [['cyl', [0.72, 0.72, 0.3, 28], [0, 3.6, -0.6], [PI / 2, 0, 0], '!#FFF6D0'], ['cyl', [0.9, 0.9, 0.18, 28], [0, 3.6, -0.6], [PI / 2, 0, 0], '!#FFD66E'], ['star', [16, 1.45, 0.95, 0.04], [0, 3.6, -0.6], null, '!#F08A24']], { a: 0.85 })] },
  empty_fort: { sound: '#7CFFE0', props: [P('fort', 'behind', 'stand', () => {
    const L = [];
    const roof = (y, w, t) => { L.push(['box', [w, 0.18, 1.5], [0, y, 0], null, '#5A4A9A', t]); for (const s of [-1, 1]) L.push(['box', [w * 1.04, 0.12, 1.0], [0, y + 0.34, s * 0.42], [s * 0.6, 0, 0], '#7A6AC8', t], ['cone', [0.16, 0.7, 4], [s * w * 0.53, y + 0.42, 0], [0, 0, -s * 0.9], '#7CFFE0', t]); L.push(['box', [w * 0.9, 0.16, 0.2], [0, y + 0.66, 0], null, '#7CFFE0', t]); };
    for (const s of [-1, 1]) L.push(['box', [1.1, 2.2, 0.9], [s * 1.85, 1.1, 0], null, '#8E7CC8/#C8B4FF', 0], ['box', [1.05, 1.9, 0.1], [s * 1.62, 0.98, 0.9], [0, s * 1.15, 0], '#7A3A5E', 0.3], ['sph', [0.09], [s * 1.7, 1.0, 1.25], null, 'g', 0.3]);
    L.push(['box', [4.9, 0.34, 1.0], [0, 2.3, 0], null, '#C8B4FF', 0.2]);
    for (const x of [-1.6, -0.55, 0.55, 1.6]) L.push(['cyl', [0.1, 0.1, 0.85, 8], [x, 2.95, 0.3], null, '#B0506E', 0.4]);
    roof(3.4, 4.7, 0.6);
    return L;
  })] },
  pharos_beam: { props: [
    P('tower', 'behind', 'stand', () => [['box', [1.7, 1.7, 1.7], [0, 0.85, -0.3], null, '#CFC0A0/#F4EBD2'], ['box', [1.95, 0.18, 1.95], [0, 1.76, -0.3], null, '#1FB5A8'], ['cyl', [0.6, 0.72, 1.35, 8], [0, 2.5, -0.3], null, '#D9CBAA/#FFF6E0'], ['cyl', [0.8, 0.8, 0.14, 8], [0, 3.22, -0.3], null, '#1FB5A8'], ['cyl', [0.36, 0.42, 0.6, 10], [0, 3.6, -0.3], null, '#FFF6E0'], ['sph', [0.42, 12, 8], [0, 4.2, -0.3], null, '!#FFF2B0'], ['cone', [0.5, 0.45, 10], [0, 4.75, -0.3], null, '#1FB5A8'], ['box', [0.4, 0.7, 0.08], [0, 0.45, 0.56], null, '#5A4A36']]),
    P('beam', 'behind', 'beam', () => [0, 1].map((i) => ['cone', [0.95, 6.6, 12], [i ? 3.3 : -3.3, 4.2, 0], [0, 0, i ? PI / 2 : -PI / 2], '!#FFE08A/#FFF0B0']), { a: 0.4 }),
    P('halo', 'center', 'rise', () => [['ring', [1.25, 1.55, 40], [0, 0.07, 0], [-PI / 2, 0, 0], '#FFD23C'], ['ring', [0.8, 0.92, 40], [0, 0.08, 0], [-PI / 2, 0, 0], '#1FB5A8'], ['cyl', [1.3, 1.3, 2.4, 24, 1], [0, 1.2, 0], null, '#F2C230/#5A4410']], { a: 0.4 })] },
  siren_song: { ripples: true, props: [P('notes', 'center', 'orbit', () => [...note(-1.5, 1.3, 0.2, 1.15, '#6FD0FF'), ...note(1.35, 1.7, 0.3, 1.25, '#F7A8CF'), ...note(0.1, 2.3, -1.4, 1.3, '#FFFFFF'), ...note(-0.2, 0.9, 1.6, 1.0, '#F7A8CF'), ...ringOf(12, 1.75, (x, z, a) => [['tor', [0.3, 0.1, PI * 1.2, 6, 10], [x, 0.18, z], [0, a + PI / 2, 0], '#6FD0FF/#FFFFFF', 0.2]])], { spin: 1.7 })] },
  sundial_shadow: { tellMap: 'dial', props: [
    P('gnomon', 'center', 'stand', () => [['ring', [3.0, 3.35, 48], [0, 0.09, 0], [-PI / 2, 0, 0], '#C9962E'], ...ringOf(12, 2.75, (x, z, a, i) => [['box', [i % 3 ? 0.14 : 0.24, 0.1, i % 3 ? 0.5 : 0.8], [x, 0.09, z], [0, a, 0], '#F2C94C']]), ['cone', [0.42, 3.3, 4], [0, 1.6, -1.15], [0.34, PI / 4, 0], '#C9962E/#FFF6C2'], ['sph', [0.16], [0, 3.2, -0.6], null, '!#FFF2A8'], ['dod', [0.42], [0, 0.2, -1.8], null, '#A87A22']], { face: true }),
    P('needle', 'center', 'clock', () => [['ring', [0.35, 3.0, 12, 0.34], [0, 0.12, 0], [-PI / 2, 0, 0], '#241A08']], { a: 0.8 })] },
  tilbury_speech: { sound: '#F2C94C', upright: true, props: [P('lionface', 'behind', 'stand', () => lion(1.5, 2.15, '#C98A1E', '#FFD25A'), { pulse: 0.1 })] },
  void_scroll: { dark: true, tellMap: 'enso', props: [
    P('ensoup', 'behind', 'stand', () => [['quad', [4.3, 4.3, 0, 0, 1, 1], [0, 2.0, 0], null, '#T']], { map: 'enso', paper: true }),
    P('ink', 'center', 'rise', () => [0, 1, 2, 3, 4, 5].map((i) => ['shp', ['flame', 0.8, 1.5 + 0.3 * (i % 3), 0.05], [Math.sin(i * 1.05) * 1.05, 0, Math.cos(i * 1.05) * 1.05], [0, i * 1.05, 0], '#120C22/#6A5AC8', i / 8]), { a: 0.85 })] },

  // ── 세이브 (골키퍼 앞) ──
  molon_labe: { save: 'shield', props: [P('aspis', 'keeper', 'stand', () => [['cyl', [1.42, 1.42, 0.16, 28], [0, 1.45, 0], [PI / 2, 0, 0], '#C98A2E'], ['tor', [1.38, 0.13, 0, 6, 30], [0, 1.45, 0.08], null, '#FFDF96'], ['tor', [1.0, 0.04, 0, 6, 30], [0, 1.45, 0.12], null, '#8A5A1C'], ['box', [0.24, 1.6, 0.1], [-0.36, 1.42, 0.14], [0, 0, -0.44], '#0E5E6E'], ['box', [0.24, 1.6, 0.1], [0.36, 1.42, 0.14], [0, 0, 0.44], '#0E5E6E'], ['cone', [0.12, 4.0, 6], [1.0, 1.7, 0.4], [0, 0, 0.9], '!#6FF0FF'], ['cyl', [0.05, 0.05, 4.2, 6], [0.7, 1.55, 0.36], [0, 0, 0.9], '#E8FBFF']], { a: 0.88 })] },
  nelson_touch: { save: 'hand', ripples: true, props: [P('seahand', 'keeper', 'stand', () => [...hand(1.5, 1.6, '#1673D0/#7FD0FF', '#F4FCFF'), ...[0, 1, 2].map((i) => ['tor', [1.05 - i * 0.22, 0.14, 5.0, 6, 20], [0, 0.2 + i * 0.3, 0], [PI / 2, 0, i * 1.4], i % 2 ? '#FFFFFF' : '#2FA8FF', 0.2 * i])], { a: 0.88 })] },
  bear_sumo_palm: { save: 'fist', dust: 14, props: [
    P('palm', 'keeper', 'push', () => [...hand(1.45, 1.55, '#A8662A/#E8A95A'), ...[0, 1, 2, 3].map((i) => ['cone', [0.12, 0.42, 5], [(-0.44 + i * 0.29) * 1.45, 3.25 + [0, 0.24, 0.18, -0.12][i], 0.12], [0.2, 0, (1.5 - i) * 0.09], '#FFF6E0'])], { a: 0.9 }),
    P('dohyo', 'gk', 'stand', () => [['tor', [1.75, 0.13, 0, 6, 32], [0, 0.1, 0], [PI / 2, 0, 0], '#E8CF96'], ...ringOf(16, 1.75, (x, z, a) => [['box', [0.09, 0.3, 0.34], [x, 0.1, z], [0, a, 0], '#A8803E']]), ['box', [0.7, 0.05, 0.12], [0, 0.05, 0.45], null, 'w'], ['box', [0.7, 0.05, 0.12], [0, 0.05, -0.45], null, 'w']])] },
  gwiju_whirlwind: { save: 'fist', leaves: true, props: [P('whirl', 'keeper', 'stand', () => {
    const L = [];
    for (let i = 0; i < 8; i++) L.push(['tor', [0.3 + i * 0.17, 0.1 + 0.012 * i, 4.9, 6, 20], [Math.sin(i * 1.3) * 0.12, 0.25 + i * 0.4, Math.cos(i * 1.3) * 0.12], [PI / 2 + 0.12, 0, i * 1.5], i % 2 ? '#C4F0DC' : '#3FC894', i / 9]);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.6 + i * 0.13; L.push(['shp', ['feather', 1.2, 0.62, 0.05], [Math.sin(a) * r, 0.4 + i * 0.36, Math.cos(a) * r], [a, a * 0.7, a * 0.4], i % 2 ? '#B8D86A' : '#8AB84A', i / 9]); }
    return L;
  }, { spin: 9, a: 0.85, back: 1.7 })] },
  eternal_pyramid: { save: 'time', props: [] },          // 그려진 피라미드(summonstage)가 혼자 선다: 그 앞에 상자와 시계판을 겹쳐 세우지 않는다
  meditations_stillness: { save: 'time', props: [
    P('scroll', 'ball', 'stand', () => scrollBand(1.15, 0.72), { map: 'scroll', spin: 0.9 }),
    P('stoic', 'keeper', 'stand', () => clockFace('#B08CF0', '#F4EEFF'), { a: 0.9, back: 1.3 })] },
  great_wall_save: { save: 'shield', dust: 14, props: [P('rampart', 'keeper', 'stand', rampart, { a: 0.94 })] },     // 골키퍼 뒤로 솟는 성벽: 앞을 가리지 않아 골키퍼와 공이 그대로 보인다
  twelve_paladins: { save: 'shield', props: [] },
});

/** 만리장성 한 도막: 벽돌 다섯 단과 톱니 담, 양 끝의 망루 (골문을 채우는 폭) */
function rampart() {
  const L = [['box', [6.6, 1.9, 0.5], [0, 0.95, -1.9], null, '#7A6450']];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 7; i++) {
    const x = -2.85 + i * 0.95 + (r % 2 ? 0.24 : -0.24);
    L.push(['box', [0.87, 0.31, 0.12], [x, 0.2 + r * 0.38, -1.62], null, (i + r) % 3 ? '#C9A878' : '#A98458', r / 7]);
  }
  for (let i = 0; i < 7; i++) L.push(['box', [0.5, 0.42, 0.55], [-2.7 + i * 0.9, 2.1, -1.88], null, '#D9BC8C', 0.75]);
  for (const s of [-1, 1]) {
    L.push(['box', [1.15, 2.9, 0.9], [s * 3.5, 1.45, -1.9], null, '#B8935F', 0.3], ['box', [1.4, 0.2, 1.1], [s * 3.5, 2.95, -1.9], null, '#E6CB98', 0.6], ['box', [0.34, 0.5, 0.06], [s * 3.5, 2.1, -1.42], null, '#3A2A1C', 0.6]);
    L.push(['cone', [1.0, 0.75, 4], [s * 3.5, 3.4, -1.9], [0, PI / 4, 0], '#B23A2A', 0.8]);
  }
  return L;
}

/** 조각을 옆으로 눕혀 상대를 양쪽에서 끌어안게 한다 (손바닥 두 장) */
function sideOf(p, s) {
  const [k, z, pos, rot, pt, t] = p, a = s * PI / 2;
  const x = pos[0], d = pos[2];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)).multiply(new THREE.Quaternion().setFromEuler(rot ? new THREE.Euler(rot[0], rot[1], rot[2]) : new THREE.Euler()));
  const e = new THREE.Euler().setFromQuaternion(q);
  return [k, z, [s * 0.85 - s * d, pos[1], -s * x], [e.x, e.y, e.z], pt, t || 0];
}

/** 꽃잎 하나를 둘레 a 에 눕힌다 (밑동이 가운데 쪽, 들린 각 up) */
function petalAt(p, a, r, y, up) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 - up, 0, 0)));
  const e = new THREE.Euler().setFromQuaternion(q);
  return [p[0], p[1], [Math.sin(a) * r * 0.5, y, Math.cos(a) * r * 0.5], [e.x, e.y, e.z], p[4], p[5]];
}

/** 멈춘 시계: 속이 빈 얇은 테 · 열두 눈금 · 길이가 다른 두 바늘 (열 시 십 분에 멈췄다). 판을 채우지 않는다: 뒤의 골키퍼와 공이 그대로 보인다 */
function clockFace(rim, hands) {
  const y = 1.5, hand = (a, len, w) => ['box', [w, len, 0.05], [Math.sin(a) * len * 0.44, y + Math.cos(a) * len * 0.44, 0.06], [0, 0, -a], '!' + hands];
  return [['tor', [1.42, 0.035, 0, 6, 48], [0, y, 0], null, '!' + rim], ['tor', [1.28, 0.014, 0, 5, 48], [0, y, 0], null, '!' + rim],
    ...ringOf(12, 1.2, (x, z, a, i) => [['box', [i % 3 ? 0.035 : 0.06, i % 3 ? 0.11 : 0.22, 0.04], [x, y + z, 0.02], [0, 0, -a], '!' + rim]]),
    hand(-PI / 3, 0.72, 0.075), hand(PI / 3, 1.12, 0.05), ['sph', [0.075, 10, 8], [0, y, 0.07], null, '!' + hands]];
}

/** 공 둘레를 도는 두루마리 띠: 그림 붙은 판 16장 */
function scrollBand(r, h) {
  const n = 18;
  return ringOf(n, r, (x, z, a, i) => [['quad', [2 * PI * r / n * 1.02, h, (i % 9) / 9, 0, (i % 9 + 1) / 9, 1], [x, 0, z], [0, a, 0], '#T', i / n], ['box', [2 * PI * r / n * 1.05, 0.07, 0.06], [x, h / 2, z], [0, a, 0], 'g', i / n], ['box', [2 * PI * r / n * 1.05, 0.07, 0.06], [x, -h / 2, z], [0, a, 0], 'g', i / n]]);
}

const MAPS = {
  enso: () => paintTexture('enso', 512, 512, ensoPaint),
  dial: () => paintTexture('dial', 512, 512, dialPaint),
  scroll: () => paintTexture('scroll', 1024, 128, scrollPaint),
};

/** 다섯 관문의 문 하나 · 다리 난간 한 칸 */
const GATE = () => [...[-1, 1].flatMap((s) => [['cyl', [0.13, 0.15, 2.3, 8], [s * 1.2, 1.15, 0], null, '#B02A24'], ['box', [0.42, 0.18, 0.42], [s * 1.2, 0.09, 0], null, '#8E8A84']]), ['box', [2.9, 0.2, 0.3], [0, 2.1, 0], null, '#B02A24'], ['box', [3.3, 0.16, 0.62], [0, 2.62, 0.16], [0.5, 0, 0], '#3E6E8E'], ['box', [3.3, 0.16, 0.62], [0, 2.62, -0.16], [-0.5, 0, 0], '#3E6E8E'], ['box', [0.7, 0.34, 0.08], [0, 2.32, 0.2], null, 'g']];
const RAIL = () => [-1, 1].flatMap((s) => [['cyl', [0.12, 0.12, 0.95, 8], [s * 1.25, 0.47, 0], null, '#8E3A3A'], ['sph', [0.17, 8, 6], [s * 1.25, 1.05, 0], null, '#E8E0FF'], ['cone', [0.1, 0.2, 8], [s * 1.25, 1.26, 0], null, '#E8E0FF'], ['box', [0.1, 0.12, 1.65], [s * 1.25, 0.78, 0.8], null, '#B04A4A'], ['box', [0.08, 0.08, 1.65], [s * 1.25, 0.42, 0.8], null, '#B04A4A']]);

// ── 예고 모양 (바닥 한 장) ────────────────────────────────────────────────────

const TELL_V = 'varying vec2 vP; uniform vec2 uHalf;\nvoid main(){ vP = position.xy * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uHalf.x, 0.0, -position.y * uHalf.y, 1.0); }';
const TELL_F = `
varying vec2 vP;
uniform float uShape, uR, uLen, uWid, uAng, uG, uT, uA, uGrey, uFire, uEdge, uMapOn, uPull;
uniform vec3 uC1, uC2;
uniform sampler2D uMap;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
void main(){
  float d, s, pat = 0.0;                                   // d: + outside, s: 0-1 from the inside
  if (uShape < 0.5) {                                      // circle
    float r = length(vP); d = r - uR; s = r / uR;
    float a = atan(vP.y, vP.x);
    pat = uPull > 0.5 ? step(0.82, fract(a * 1.909859 + uT * 0.35)) * step(0.55, s) : smoothstep(0.42, 0.5, abs(fract(r * 0.9 - uT * 2.2) - 0.5));
  } else if (uShape < 1.5) {                               // arrow strip: from the origin along +y
    float hw = uWid * 0.5, head = 1.9, y = vP.y + uLen * 0.5;
    float body = max(abs(vP.x) - hw, max(-y, y - (uLen - head)));
    float k = clamp((uLen - y) / head, 0.0, 1.0);
    float tip = max((abs(vP.x) - (hw + 0.85) * k) * 0.72, (uLen - head) - y);
    d = min(body, tip); s = clamp(y / uLen, 0.0, 1.0);
    pat = smoothstep(0.2, 0.28, abs(fract((y - abs(vP.x) * 0.9) * 0.55 - uT * 2.6) - 0.5));
  } else if (uShape < 2.5) {                               // fan: from the origin along +y
    vec2 q = vec2(abs(vP.x), vP.y + uLen * 0.5);
    float r = length(q);
    d = max(r - uLen, dot(q, vec2(cos(uAng), -sin(uAng))));
    s = r / uLen;
    pat = smoothstep(0.24, 0.32, abs(fract(r * 0.55 + uT * 2.4) - 0.5));
  } else {                                                 // wall footprint: width uWid
    vec2 q = abs(vP) - vec2(uWid * 0.5, uLen * 0.5);
    d = max(q.x, q.y); s = abs(vP.x) / (uWid * 0.5);
    pat = step(0.5, fract((vP.x + vP.y) * 0.7));
  }
  if (d > 0.12) discard;
  float edge = smoothstep(-uEdge - 0.05, -uEdge, d) * smoothstep(0.03, -0.02, d);
  float ink = smoothstep(-0.02, 0.04, d) * smoothstep(0.12, 0.05, d);
  float full = step(s, uG);
  float front = smoothstep(uG - 0.07, uG - 0.01, s) * step(s, uG + 0.005) * step(uG, 0.985);
  float a = 0.2 + 0.26 * full + 0.2 * pat * (0.4 + 0.6 * full);
  vec3 c = mix(uC1, uC2, clamp(pat * 0.5 + front, 0.0, 1.0));
  if (uMapOn > 0.5) { vec4 t = texture2D(uMap, vP / (uR * 2.0) + 0.5); c = mix(c, uMapOn > 1.5 ? t.rgb : uC2, t.a); a = max(a, t.a * (0.35 + 0.6 * full)); }
  a = max(a, max(front * 0.9, edge));
  c = mix(c, mix(uC1, vec3(1.0), 0.55), edge * 0.8);
  c = mix(c, vec3(0.05, 0.03, 0.08), ink); a = max(a, ink * 0.55);
  c = mix(c, mix(uC1, vec3(1.0), 0.45), uFire * 0.6); a = min(1.0, a + uFire * 0.3);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c, vec3(l * 0.7 + 0.12), uGrey);
  gl_FragColor = vec4(c, a * uA);
  #include <colorspace_fragment>
}`;

let PLANE = null;
class Tell {
  constructor() {
    if (!PLANE) PLANE = new THREE.PlaneGeometry(2, 2);
    this.U = {
      uHalf: { value: new THREE.Vector2(1, 1) }, uShape: { value: 0 }, uR: { value: 1 }, uLen: { value: 1 }, uWid: { value: 1 }, uAng: { value: 0.4 }, uG: { value: 0 }, uT: { value: 0 }, uA: { value: 0 },
      uGrey: { value: 0 }, uFire: { value: 0 }, uEdge: { value: LOOK.edge }, uMapOn: { value: 0 }, uPull: { value: 0 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uMap: { value: null },
    };
    this.mesh = new THREE.Mesh(PLANE, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: TELL_V, fragmentShader: TELL_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    this.mesh.visible = false;
    this.mesh.name = 'fx-tell';
  }

  /** 모양과 진짜 크기: circle r · strip len w · fan len 반각 · wall w */
  shape(kind, size, c1, c2, map) {
    const U = this.U;
    U.uC1.value.copy(c1); U.uC2.value.copy(c2);
    U.uMapOn.value = map && map.t ? (map.own ? 2 : 1) : 0; U.uMap.value = map ? map.t : null;
    U.uPull.value = kind === 'bind' ? 1 : 0;
    U.uFire.value = 0; U.uGrey.value = 0; U.uG.value = 0;
    if (kind === 'circle' || kind === 'bind') { U.uShape.value = 0; U.uR.value = size.r; U.uHalf.value.setScalar(size.r + 0.2); }
    else if (kind === 'strip') { U.uShape.value = 1; U.uLen.value = size.len; U.uWid.value = size.w; U.uHalf.value.set(size.w / 2 + 1.1, size.len / 2 + 0.2); }
    else if (kind === 'fan') { U.uShape.value = 2; U.uLen.value = size.len; U.uAng.value = size.ang; U.uHalf.value.set(size.len * Math.sin(size.ang) + 0.3, size.len / 2 + 0.2); }
    else { U.uShape.value = 3; U.uWid.value = size.w; U.uLen.value = size.len; U.uHalf.value.set(size.w / 2 + 0.2, size.len / 2 + 0.2); }
    this.fwd = kind === 'strip' || kind === 'fan' ? size.len / 2 : 0;
  }

  /** (x,z) 에서 dir 쪽으로 (원 · 벽은 가운데) */
  place(x, z, dx, dz) {
    const o = this.mesh;
    o.position.set(x + dx * this.fwd, 0.052, z + dz * this.fwd);
    o.rotation.y = Math.atan2(-dx, -dz);
  }

  set(g, a, fire, grey, t) {
    const U = this.U;
    U.uG.value = g; U.uA.value = a; U.uFire.value = fire; U.uGrey.value = grey; U.uT.value = t;
    this.mesh.visible = a > 0.01;
  }

  dispose() { this.mesh.material.dispose(); if (this.mesh.parent) this.mesh.parent.remove(this.mesh); }
}

const TELL_OF = { shock: 'circle', rush: 'strip', pull: 'fan', wall: 'wall', freeze: 'bind' };

// ── 한 번의 필살기 ────────────────────────────────────────────────────────────

const smooth = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
const pop = (u) => { const q = clamp(u, 0, 1) - 1; return 1 + 2.6 * q * q * q + 1.6 * q * q; };

export class DefenseFx {
  constructor(fx) {
    this.fx = fx;
    this.group = new THREE.Group();
    this.group.name = 'fx-defense';
    this.acts = [];
    this.log = [];                    // 충격을 그린 자리의 기록 { id, by, tick, x, z, tx, tz, d } — F14 가 읽는다
    this.t = 0;
    this._v = new THREE.Vector3();
    this._o = null;
  }

  clear() { for (const a of this.acts) this._free(a); this.acts.length = 0; this.log.length = 0; }
  dispose() { this.clear(); }

  /** 경기의 두 팀이 쓸 그림을 미리 그려 둔다 (첫 발동에 끊기지 않게). 하나마다 숨을 쉰다 */
  async prepare(match) {
    for (const job of this._jobs(match)) { job(); await breathe(); }
    const st = this.fx.ctx.stage;
    if (st && st.renderer && !st._lost) for (const up of uploadPaint(st.renderer)) { void up; await breathe(); }
    this.made = match;
  }

  begin(match) {
    this.clear();
    if (this.made !== match) for (const job of this._jobs(match)) job();
    this.made = null;
  }

  *_jobs(match) {
    if (!match || !match.players) return;
    yield () => { this._warm(); if (this.shelf) this.shelf.clear(); };
    for (const p of match.players) for (const k of ['defense', 'save']) {
      const id = p.d && p.d.sp && p.d.sp[k];                // d.sp 의 칸은 필살기의 id 다
      if (!id) continue;
      const sp = getSpecial(id), sig = SIGS[id];
      if (WALLS[id]) {
        const c = specialColors(sp.id, sp.element), G = BALANCE.field.goal;
        yield () => (k === 'defense' ? buildWall(sp.id, DF.wall.width, DF.wall.height, c.c1, c.c2) : buildWall(sp.id, 2 * G.halfWidth + 0.7, G.height + 0.6, c.c1, c.c2)).obj.children.slice().forEach((m) => this._stock(m.geometry, m.material));
      }
      if (!sig) continue;
      if (sig.tellMap) yield () => MAPS[sig.tellMap]();
      const c = specialColors(sp.id, sp.element);
      for (const s of [...sig.props, ...(sig.gates ? [{ k: 'gate', parts: GATE }] : []), ...(sig.rail ? [{ k: 'rail', parts: RAIL }] : [])]) yield () => {
        for (const g of Object.values(bakedOf('sig:' + sp.id + ':' + s.k, () => bake(s.parts(), c.c1, c.c2)))) if (g) this._stock(g);
        if (s.map) MAPS[s.map]();
      };
    }
  }

  /**
   * 셰이더를 미리 짜 둔다 (첫 발동에 끊기지 않게). 재질을 버리면 프로그램도 버려지므로 견본 하나를 계속 들고 있는다.
   * 화질 단계가 바뀌면 프로그램도 달라진다: prewarm 표시를 달아 경기마다 막 뒤에서 다시 본다 (gfx/warmup.js)
   */
  _warm() {
    const st = this.fx.ctx.stage;
    if (this.warm || !st || typeof st.precompile !== 'function') return;
    const t = new Tell(), p = new Prop(bakedOf('warm', () => bake([['box', [1, 1, 1], null, null, 'a'], ['box', [1, 1, 1], null, null, '!a'], ['quad', [1, 1, 0, 0, 1, 1], null, null, '#T']], '#FFFFFF', '#FFFFFF')), { map: MAPS.dial() });
    this.warm = new THREE.Group();
    t.mesh.visible = true;
    this.warm.add(t.mesh, p.obj);
    this.shelf = new THREE.Group(); this.shelf.visible = false; this.shelfMat = p.mats[0];
    this.group.add(this.shelf);
    this.warm.visible = false;
    this.warm.userData.prewarm = true;
    this.group.add(this.warm);
    st.precompile(this.warm);
  }

  /** 이 경기에 나올 도형을 숨은 선반에 둔다: 막 뒤에서 warmup.js 의 fill 이 꼭짓점을 칩에 올린다 (첫 발동의 그림이 올리지 않게). mat 을 주면 도형만 두고 재질은 치운다 */
  _stock(geo, mat = null) { if (mat) mat.dispose(); if (this.shelf) this.shelf.add(new THREE.Mesh(geo, this.shelfMat)); }

  _free(a) {
    if (a.tell) a.tell.dispose();
    for (const s of a.props) s.prop.dispose();
    a.props.length = 0;
  }

  _act(ev, match) {
    let sp = null;
    try { sp = getSpecial(ev.id); } catch { sp = null; }
    const c = specialColors(ev.id, ev.element), g = groundPair(ev.id, c.c1, c.c2);
    const p = match.players[ev.by];
    const dir = match.teams[ev.team] ? match.teams[ev.team].dir : 1;
    const a = {
      id: ev.id, by: ev.by, team: ev.team, kind: ev.kind, arch: ev.archetype, el: ev.element, sp, sig: SIGS[ev.id] || { props: [] },
      p1: c.c1, p2: c.c2, h1: g[0], h2: g[1], c1: col(g[0]), c2: col(g[1]), W: Math.max(1, ev.ticks || 14) / 60, t: 0, rel: -1, hit: -1, hitR: -1, res: null, resR: 0, out: -1, dead: false,
      wyaw: 0,
      x: p ? p.x : 0, z: p ? p.z : 0, yaw: p ? p.yaw : 0, dx: dir, dz: 0, tx: ev.tx ?? 0, tz: ev.tz ?? 0, vic: -1, vx: ev.tx ?? 0, vz: ev.tz ?? 0, len: ev.range || 8,
      props: [], tell: null, trail: null, wave: 0, broken: 0, ent: -1, gkDir: dir, seed: 0,
    };
    this.acts.push(a);
    return a;
  }

  _find(id, by) { for (let i = this.acts.length - 1; i >= 0; i--) if (this.acts[i].id === id && this.acts[i].by === by && this.acts[i].out < 0) return this.acts[i]; return null; }

  _prop(a, s, n = 0) {
    const key = 'sig:' + a.id + ':' + s.k, baked = bakedOf(key, () => bake(s.parts(), a.p1, a.p2));
    const prop = new Prop(baked, { map: s.map ? MAPS[s.map]() : null, mapAlpha: s.paper ? 0.96 : 1, from: s.go === 'rise' ? [0, -3.6, 0] : [0, -0.6, 0], stagger: 0.7, top: 3 });
    prop.obj.visible = false;
    this.group.add(prop.obj);
    a.props.push({ s, prop, n, base: s.a ?? 1, spin: 0, brk: -1, ext: extOf(key, baked), clear: 1 });
  }

  // ── 사건 ──

  onEvent(ev, match) {
    switch (ev.type) {
      case 'special':
        if (ev.kind !== 'defense' && ev.kind !== 'save') return;
        if (ev.phase === 'windup') this._windup(ev, match);
        else if (ev.phase === 'release') this._release(ev, match);
        else if (ev.phase === 'impact') this._impact(ev, match);
        else if (ev.phase === 'end' && ev.reason !== 'done') { const a = this._find(ev.id, ev.by); if (a && !a.res) this._end(a, false); }
        return;
      case 'specialResult': if (ev.kind === 'defense' || ev.kind === 'save') this._result(ev, match); return;
      case 'clash': if (ev.stage === 'result') this._clash(ev, match); else this._meet(match); return;
      case 'gkPrompt': this.prompt(ev, match); return;
      case 'stunEnd': for (const a of this.acts) if (a.arch === 'freeze' && a.vic === ev.victim && a.res && a.out < 0) this._end(a, true); return;
      case 'whistle': case 'goal': for (const a of this.acts) if (a.out < 0 && a.kind === 'defense') this._end(a, !!(a.res && a.res.ok)); return;
      default:
    }
  }

  _windup(ev, match) {
    const old = this._find(ev.id, ev.by);
    if (old) this._end(old, true);
    const a = this._act(ev, match);
    if (a.kind === 'defense') {
      a.tell = new Tell();
      const kind = TELL_OF[a.arch] || 'circle';
      const size = kind === 'circle' || kind === 'bind' ? { r: ev.radius || (a.arch === 'freeze' ? DF.freeze.radius : DF.shock.radius) }
        : kind === 'strip' ? { len: ev.range || 8, w: LOOK.rushW } : kind === 'fan' ? { len: ev.range || DF.pull.range, ang: DF.pull.halfAngle } : { w: (ev.radius || 3.5) * 2, len: 1.1 };
      const own = a.sig.tellMap === 'enso';
      a.tell.shape(kind, size, a.c1, a.c2, a.sig.tellMap ? { t: MAPS[a.sig.tellMap](), own } : null);
      this.group.add(a.tell.mesh);
      const d = Math.hypot(a.tx - a.x, a.tz - a.z);
      if (d > 0.01) { a.dx = (a.tx - a.x) / d; a.dz = (a.tz - a.z) / d; }
    }
    // 날아오는 필살 슛 앞에서는 벽 · 방패를 만나는 순간에 세운다: 공이 날아오는 길과 골키퍼를 가리지 않게
    a.late = a.kind === 'save' && !!(match.ball && match.ball.sp);
    if (!a.late) for (const s of a.sig.props) this._prop(a, s);
    if (a.sig.gates) for (let i = 0; i < a.sig.gates; i++) this._prop(a, { k: 'gate', at: 'path', go: 'gate', parts: GATE, a: 1 }, 1.1 + i * 1.5);
    if (a.sig.rail) for (let i = 0; i < 5; i++) this._prop(a, { k: 'rail', at: 'path', go: 'gate', parts: RAIL, a: 1, keep: true }, 0.2 + i * 1.6);
    this._track(a, match, 1);
  }

  /** 공과 골키퍼가 만났다: 미뤄 둔 소품을 세운다 */
  _meet(match) {
    for (const a of this.acts) if (a.late && a.out < 0) { a.late = false; for (const s of a.sig.props) this._prop(a, s); this._track(a, match, 1); }
  }

  _release(ev, match) {
    const a = this._find(ev.id, ev.by);
    if (!a || a.kind !== 'defense') return;
    a.rel = 0;
    if (Number.isFinite(ev.dx)) { a.dx = ev.dx; a.dz = ev.dz; }
    const p = match.players[ev.by];
    if (p) { a.x = p.x; a.z = p.z; a.x0 = p.x; a.z0 = p.z; }
    if (a.arch === 'wall') { const e = (match.ents || []).find((q) => q.type === 'wall' && q.owner === ev.by); if (e) { a.vx = e.x; a.vz = e.z; a.wyaw = e.yaw; } }
  }

  /** 지금 화면에 있는 그 선수의 자리 */
  _at(match, id) { return match.players && id >= 0 ? match.players[id] : null; }

  _impact(ev, match) {
    const a = this._find(ev.id, ev.by) || (ev.kind === 'defense' ? this._act(ev, match) : null);
    if (!a || a.kind === 'save') return;
    if (a.arch === 'freeze' && ev.what === 'ground') return;
    const o = this._opts(a, match);
    if (ev.what === 'player' && ev.victims && ev.victims.length) {
      ev.victims.forEach((id, i) => {
        const q = this._at(match, id);
        if (!q) return;
        if (i === 0 && (a.vic < 0 || a.hit < 0)) { a.vic = id; a.vx = q.x; a.vz = q.z; if (a.hit < 0) { a.hit = 0; a.hitR = 0; } this._strike(a, q.x, 1.0 + (q.y || 0), q.z, o, 1, q, match); }
        else this._strike(a, q.x, 1.0 + (q.y || 0), q.z, o, 0.55, q, match);
      });
    } else if (ev.what === 'ball' && a.hit < 0 && a.arch !== 'shock') {
      a.hit = 0; a.hitR = 0; a.vx = ev.x; a.vz = ev.z; a.ball = true;
      this._strike(a, ev.x, ev.y || 0.5, ev.z, o, 0.8, match.ball, match);
    }
  }

  _result(ev, match) {
    const a = this._find(ev.id, ev.by);
    if (!a) return;
    a.res = { ok: ev.ok, result: ev.result };
    a.resR = 0;
    const o = this._opts(a, match);
    if (a.kind === 'save') return;                       // 세이브의 결과는 격돌 결과와 같은 틱 (_clash)
    if (!ev.ok) {
      const x = a.arch === 'wall' || a.arch === 'freeze' ? a.vx : a.x + a.dx * 1.5, z = a.arch === 'wall' || a.arch === 'freeze' ? a.vz : a.z + a.dz * 1.5;
      puff(this.fx, x, z, 14, LOOK.grey, 0.6, 2.4, 0.4, 1.3, 0.8, o);
      this._end(a, false);
      return;
    }
    // 벽의 'block' 은 둘이다: 슛을 막은 틱(y = 공의 높이)과, 패스를 되받아치기만 하고 끝난 틱(y = 1, 공은 벌써 멀리 있다 — 벽 자리에만 그린다).
    // 막힌 슛의 x · z 는 찬 선수의 자리로 온다(specials/common.decide). 막힌 곳은 지금 공의 자리다
    const late = a.arch === 'wall' && ev.result === 'block' && ev.y === 1, b = match.ball;
    const onBall = !late && !!b && (ev.result === 'block' || ev.result === 'weaken');
    const q = late ? null : this._at(match, ev.victim);
    const X = onBall ? b.x : late ? a.vx : q ? q.x : ev.x, Z = onBall ? b.z : late ? a.vz : q ? q.z : ev.z, Y = onBall ? b.y || 0.6 : 1;
    if (a.hit < 0) { a.vic = q && !onBall ? ev.victim : -1; a.ball = onBall; a.vx = X; a.vz = Z; a.hit = 0; a.hitR = 0; this._strike(a, X, Y, Z, o, 1, onBall ? b : q, match); }
    else if (a.vic < 0 && q && !onBall) a.vic = ev.victim;                                 // 공부터 붙들었다면(pull) 이제 그 상대를 따라간다
    const fx = this.fx;
    fx.rings.emit(X, 0.06, Z, 0.4, 2.6, 0.4, col('#FFFFFF'), 0.9);
    fx.rings.emit(X, 0.07, Z, 0.2, 2.0, 0.5, a.c1, 1);
    const c = this._at(match, a.by);
    if (ev.result === 'steal' && c) {                    // 공을 가져온 영웅의 발밑: 자기 색의 고리가 안으로 모인다
      const won = () => {
        if (a.dead) return;
        fx.rings.emit(c.x, 0.06, c.z, 2.4, 0.5, 0.35, a.c1, 1);
        fx.rings.emit(c.x, 0.07, c.z, 0.3, 1.5, 0.45, a.c2, 1);
        sparks(fx, c.x, 0.4, c.z, 12, lum(col(a.h2)) > 0.55 ? a.h1 : a.h2, 2, 5, this._opts(a, match), 1, 0.5, 0.16, 3, SHAPE.star);
      };
      if (a.hitR < LOOK.beat) fx.later(LOOK.beat - a.hitR, won); else won();       // 닿은 틱에 바로 뺏었으면 상대의 충격을 먼저 보이고 뺏은 쪽은 한 박자 뒤에
    }
  }

  _opts(a, match) {
    const o = resetOpts(this._o || (this._o = this.fx._o ? { ...this.fx._o } : {}));
    o.match = match; o.color = a.h1; o.color2 = a.h2; o.element = a.el; o.specialId = a.id; o.by = a.by; o.dx = a.dx; o.dz = a.dz;
    return o;
  }

  /** 충격이 막 터진 때인가: 화면의 번짐을 낮춰(flightpath.js) 빛 더미가 필살기의 모습을 하얗게 덮지 않게 한다 */
  glare() {
    for (const a of this.acts) if (a.out < 0.2 && ((a.hitR >= 0 && a.hitR < LOOK.glare) || (a.res && a.resR < LOOK.glare) || (a.kind === 'save' && a.t > a.W * 0.6))) return true;
    return false;
  }

  /** 맞은 상대(또는 공)의 자리에 충격을 그린다. k 세기 */
  _strike(a, x, y, z, o, k, target, match) {
    const fx = this.fx, sig = a.sig;
    if (target) { this.log.push({ id: a.id, by: a.by, tick: match.simTick, x, z, tx: target.x, tz: target.z, d: Math.hypot(x - target.x, z - target.z) }); if (this.log.length > LOOK.log) this.log.shift(); }
    const chars = fx.ctx.chars;
    if (chars && chars.flash && target) chars.flash(typeof target.team === 'number' ? target.id : 'ball', a.h1, lum(a.c1) > 0.7 ? 0.5 : 0.85, 12);      // 맞은 몸이 영웅의 색으로 번쩍인다
    // 불꽃은 맞은 몸 뒤쪽(카메라에서 먼 쪽)에: 몸이 그 앞에 어둡게 선다
    const cam = fx._cam, bd = Math.hypot(x - cam.x, z - cam.z) || 1, bx = x + ((x - cam.x) / bd) * 0.7, bz = z + ((z - cam.z) / bd) * 0.7;
    const hot = lum(col(a.h2)) > 0.55 ? a.h1 : a.h2;      // 흰빛에 가까운 색을 겹쳐 더하면 몸이 하얗게 지워진다: 짙은 쪽으로 터뜨린다
    star(fx, bx, y + 0.1, bz, 1.1 * k, hot, 0.1);
    orb(fx, bx, y, bz, a.h1, 0.3, 0.16, 0.5 * k, 1.3 * k);
    fx.rings.emit(x, 0.06, z, 0.3, 2.5 * k, 0.36, a.c1, 1);
    fx.rings.emit(x, 0.07, z, 0.2, 1.7 * k, 0.5, a.c2, 0.9);
    lines(fx, x, y, z, 7 * k, hot, o, 1.3, 10);
    o.scale = 1; o.color2 = hot;
    motifParticles(fx, x, y, z, 20 * k, o, 4, 8.5, 0.6, a.sp);
    if (k < 0.7) return;
    elementExtras(fx, x, y, z, 8, o, 0.5);
    if (sig.crack) { for (let i = 0; i < sig.crack; i++) fx.decals.addCrack(x, z, (i / sig.crack) * PI * 2 + rnd(-0.25, 0.25), rnd(1.5, 2.7), '#1A120C'); }
    if (sig.dust) puff(fx, x, z, sig.dust, fx.dustHex, 1.6, 4.2, 0.45, 1.6, 0.8, o);
    if (sig.bolts) for (let i = 0; i < sig.bolts; i++) bolt(fx, x + rnd(-0.5, 0.5), 2.6, z + rnd(-0.5, 0.5), rnd(-0.25, 0.25), -1, rnd(-0.25, 0.25), 2.6, i % 2 ? a.h2 : a.h1, o, 6);
    if (sig.feathers || sig.petals) {
      brush(fx.dust, sig.petals ? a.h1 : '#FFFFFF', 1, 1.3, 0.3, 0.24, SHAPE.shard, 2.4, -1.6, false, true, 1);
      for (let i = 0, n = fx.n(sig.feathers || sig.petals); i < n; i++) fx.dust.emit(x + rnd(-0.5, 0.5), y + rnd(0, 0.8), z + rnd(-0.5, 0.5), rnd(-2.5, 2.5), rnd(1.5, 3.8), rnd(-2.5, 2.5));
    }
  }

  /** 격돌의 결과: 막음 하늘색 · 완벽 금색 · 골 붉은 관통. 특수 세이브가 아니어도 같은 말씨 (모습은 작게) */
  _clash(ev, match) {
    const fx = this.fx, b = match.ball, gk = this._at(match, ev.gk);
    const a = ev.saveId ? this._find(ev.saveId, ev.gk) : null;
    const goal = ev.result === 'goal' || ev.result === 'miss';
    const perfect = !goal && (ev.result === 'perfectReflect' || (this.grade === 'perfect' && match.simTick - this.gradeAt < 120));
    const c = goal ? LOOK.red : perfect ? LOOK.gold : LOOK.sky, C = col(c);
    // 잡은 공은 같은 틱에 골키퍼 손으로 옮겨진다(격돌한 자리에서 1.4 m 까지). 막은 결과는 지금 공이 보이는 자리에 그린다
    const hand = !goal && b && Math.hypot(b.x - (ev.x ?? b.x), b.z - (ev.z ?? b.z)) < 3;
    const x = hand ? b.x : ev.x ?? (b ? b.x : 0), y = Math.max(0.5, (hand ? b.y : ev.y) ?? 1.1), z = hand ? b.z : ev.z ?? (b ? b.z : 0);
    const dir = gk && match.teams[gk.team] ? match.teams[gk.team].dir : 1;
    const k = a ? 1 : 0.7;
    const o = resetOpts(this._o || (this._o = { ...fx._o }));
    o.match = match; o.color = c; o.color2 = '#FFFFFF'; o.dx = dir; o.element = a ? a.el : null; o.specialId = ev.saveId || null;
    if (a) { this.log.push({ id: a.id, by: a.by, tick: match.simTick, x, z, tx: b ? b.x : x, tz: b ? b.z : z, d: b ? Math.hypot(x - b.x, z - b.z) : 0 }); if (this.log.length > LOOK.log) this.log.shift(); }
    // 별은 공과 골키퍼의 뒤에(카메라에서 먼 쪽): 판정이 난 공이 별 앞에 그대로 보인다
    const cam = fx._cam, cd = Math.hypot(x - cam.x, z - cam.z) || 1, bx = x + ((x - cam.x) / cd) * 1.1, bz = z + ((z - cam.z) / cd) * 1.1;
    if (a) star(fx, bx, y + 0.1, bz, 0.9, c, 0.08);        // 세이브가 없는 격돌의 별은 PRESETS.clash 하나 (둘이 겹치면 하얗게 탄다)
    if (goal) {
      for (let i = 0; i < 9; i++) fx.streak.emit(x + dir * 0.5, y + rnd(-0.3, 0.3), z + rnd(-0.3, 0.3), -dir, rnd(-0.05, 0.08), rnd(-0.08, 0.08), 3.6, 0.14 - i * 0.01, 26, 0.3, i % 3 ? C : col('#FFFFFF'), 1.2);
      sparks(fx, x, y, z, 22, c, 4, 10, o, 1, 0.45, 0.16);
    } else {
      for (let i = 0; i < 3; i++) fx.later(i * 0.06, () => fx.rings.emit(bx + dir * 0.15 * i, y, bz, 0.3, (2.4 + i * 0.8) * k, 0.4, C, 1 - i * 0.2, dir, 0, 0));
      fx.rings.emit(x, 0.06, z, 0.4, 4.2 * k, 0.45, C, 1);
      sparks(fx, x, y, z, perfect ? 40 : 24, c, 4, 9, o, 0.8, 0.5, 0.18, -6, perfect ? SHAPE.star : SHAPE.dot);
      if (a) { motifParticles(fx, x, y, z, 26, this._opts(a, match), 3, 8, 0.7, a.sp); }
      this.after = { t: 0, tr: this.after ? this.after.tr : new Trail(24), c };
      this.after.tr.reset(); this.after.tr.style(18 / 60, 0.34 * (a ? 1 : 0.7), c, '#FFFFFF', false, 0);
    }
    if (a) { a.res = { ok: !goal, result: ev.result }; a.resR = 0; a.hit = 0; a.hitR = 0; a.look = c; if (goal) this._end(a, false); }
  }

  /** 버튼을 누른 등급 (완벽한 세이브의 금색) */
  prompt(ev, match) { if (ev.stage === 'press') { this.grade = ev.grade; this.gradeAt = match.simTick; } }

  _end(a, ok) { if (a.out >= 0) return; a.out = 0; a.fail = !ok; }

  // ── 프레임 ──

  /** 시전자와 겨냥한 상대의 자리를 따라간다 */
  _track(a, m, al) {
    const p = this._at(m, a.by);
    if (p) { a.x = p.px + (p.x - p.px) * al; a.z = p.pz + (p.z - p.pz) * al; a.yaw = p.yaw; }
    if (a.kind === 'save') return;
    if (a.arch === 'freeze') {
      const e = (m.ents || []).find((q) => q.type === 'freeze' && q.owner === a.by && q.specialId === a.id);
      if (e) { a.ent = e.id; if (a.hit < 0) { a.vx = e.x; a.vz = e.z; } a.cx = e.x; a.cz = e.z; } else if (a.ent >= 0 && a.res && a.out < 0) this._end(a, true);
      if (a.cx === undefined) { a.cx = a.vx; a.cz = a.vz; }
      return;
    }
    if (a.arch === 'wall') {
      if (a.rel < 0) this._wallSpot(a, m, al);
      else if (a.hit < 0) { const e = (m.ents || []).find((q) => q.type === 'wall' && q.owner === a.by); if (e) { a.vx = e.x; a.vz = e.z; } }   // 벽은 상대 쪽으로 다가간다
      return;
    }
    if (a.hit >= 0) return;
    // 겨냥: 공 가진 상대 → 없으면 예고가 가리킨 자리
    const b = m.ball, c = b && b.owner >= 0 ? m.players[b.owner] : null;
    if (c && c.team !== a.team && Math.hypot(c.x - a.x, c.z - a.z) < 13) {
      a.vx = c.px + (c.x - c.px) * al; a.vz = c.pz + (c.z - c.pz) * al;
      if (a.rel < 0) { const d = Math.hypot(a.vx - a.x, a.vz - a.z); if (d > 0.3) { a.dx = (a.vx - a.x) / d; a.dz = (a.vz - a.z) / d; } }
    } else if (a.arch === 'shock' && a.rel < 0) { a.vx = a.x + a.dx * 2; a.vz = a.z + a.dz * 2; }
  }

  /** 방벽이 설 자리를 준비 동안 미리 그린다 — sim 의 wallPlace(specials/defense.js)와 같은 식: 공 가진 상대가 가는 길 앞에 그를 보고 선다 */
  _wallSpot(a, m, al) {
    const WL = DF.wall, b = m.ball, c = b && b.owner >= 0 ? m.players[b.owner] : null;
    let x = a.tx, z = a.tz, ux, uz;
    if (c && c.team !== a.team && !c.isGK && Math.hypot(c.x - a.x, c.z - a.z) <= 14) {
      const v = Math.hypot(c.vx, c.vz);
      ux = v > WL.minSpeed ? c.vx : a.x - c.x; uz = v > WL.minSpeed ? c.vz : a.z - c.z;
      const n = Math.hypot(ux, uz) || 1;
      ux /= n; uz /= n;
      x = c.px + (c.x - c.px) * al + c.vx * WL.ahead + ux * WL.lead; z = c.pz + (c.z - c.pz) * al + c.vz * WL.ahead + uz * WL.lead;
    } else { const n = Math.hypot(a.x - x, a.z - z) || 1; ux = (a.x - x) / n; uz = (a.z - z) / n; }
    a.vx = x; a.vz = z; a.wyaw = Math.atan2(-ux, -uz);
  }

  /** 벽에 튄 패스: sim 은 튄 틱에 사건을 내지 않고 맡은 일(spx.duty)에만 적는다. 그 틱에 공 자리에서 터뜨린다 */
  _bounce(a, m) {
    const d = m.spx && m.spx.duty && m.spx.duty.find((q) => q.by === a.by && q.data && q.data.vic !== undefined), b = m.ball;
    if (!d || !b || Math.hypot(b.x - a.vx, b.z - a.vz) > 5) return;
    a.hit = 0; a.hitR = 0; a.ball = true;
    this._strike(a, b.x, b.y || 0.5, b.z, this._opts(a, m), 0.8, b, m);
  }

  /** 이 개체를 여기서 그리는가 (ents.js 의 고리 · 줄을 겹쳐 그리지 않게) */
  owns(e) { for (const a of this.acts) if (a.id === e.specialId && a.by === e.owner) return true; return false; }

  update(rdt, wdt, m, al) {
    this.t += rdt;
    const fx = this.fx;
    if (this.after && m && m.ball) {
      const A = this.after, b = m.ball;
      A.t += wdt;
      if (A.t > 18 / 60 + 0.3) this.after = null;
      else { if (A.t < 18 / 60) A.tr.push(b.x, b.y, b.z, fx.wtime); A.tr.draw(fx.streak, fx._cam, fx.wtime, b.x, b.y, b.z); }
    }
    for (const a of this.acts) {
      a.t += wdt;
      if (a.rel >= 0) a.rel += wdt;
      if (a.hit >= 0) { a.hit += wdt; a.hitR += rdt; }
      if (a.res) a.resR += rdt;
      if (a.out >= 0) a.out += rdt;
      if (m) this._track(a, m, al);
      if (m && a.arch === 'wall' && a.rel >= 0 && a.hit < 0 && !a.res) this._bounce(a, m);
      if (a.out < 0 && a.res && a.res.ok && a.resR > LOOK.hold && a.arch !== 'freeze') this._end(a, true);
      if (a.out < 0 && a.t > 6) this._end(a, true);
      const end = a.fail ? LOOK.missBreak : LOOK.out;
      if (a.out > end) { a.dead = true; continue; }
      this._drawTell(a);
      for (const s of a.props) this._drawProp(a, s, m, wdt, rdt);
      this._drawExtra(a, m, wdt, rdt);
    }
    if (this.acts.some((a) => a.dead)) { for (const a of this.acts) if (a.dead) this._free(a); this.acts = this.acts.filter((a) => !a.dead); }
  }

  _drawTell(a) {
    const T = a.tell;
    if (!T) return;
    const u = clamp(a.t / a.W, 0, 1), bind = a.arch === 'freeze';
    let al = Math.min(1, a.t / 0.05), fire = 0;
    if (a.rel >= 0) { fire = Math.max(0, 1 - a.rel / 0.12); al = bind ? 0.75 : Math.max(0, 1 - Math.max(0, a.rel - 0.18) / 0.35); }
    if (!bind && a.hitR >= 0) al *= Math.max(0, 1 - Math.max(0, a.hitR - 0.03) / 0.1);      // 맞은 뒤에는 예고가 물러나고 충격만 남는다 (실제 시간 — 슬로에 붙들리지 않게)
    if (a.out >= 0) al *= Math.max(0, 1 - a.out / 0.3);
    if (a.arch === 'wall') T.place(a.vx, a.vz, Math.sin(a.wyaw), Math.cos(a.wyaw));
    else if (bind) T.place(a.cx, a.cz, 0, 1);
    else if (a.rel >= 0 && a.arch !== 'shock') T.place(a.x0 ?? a.x, a.z0 ?? a.z, a.dx, a.dz);
    else T.place(a.x, a.z, a.dx, a.dz);
    T.set(u, al, fire, a.fail ? 1 : 0, this.t);
  }

  /** (x, z) 에 선 모습이 카메라에서 (X, Y, Z) 를 가리는가: 카메라 → 그 자리의 선분이 모습의 원통(반지름 r · 꼭대기 h) 앞쪽을 지나는가 */
  _hides(x, z, r, h, X, Y, Z) {
    const c = this.fx._cam, dx = X - c.x, dz = Z - c.z, L2 = dx * dx + dz * dz;
    if (L2 < 1e-4) return false;
    const t = clamp(((x - c.x) * dx + (z - c.z) * dz) / L2, 0, 1);
    if (t < 0.02 || c.y + (Y - c.y) * t > h) return false;
    return Math.hypot(c.x + dx * t - x, c.z + dz * t - z) < r && (t < 0.995 || Math.hypot(X - x, Z - z) < r * 0.6);
  }

  /** 모습이 지금 얼마나 비쳐야 하는가 (1 = 그대로): 한 번 보였으면 뒤로 물러나고, 공과 사람을 가리면 더 비친다 */
  _clear(a, s, m, x, y, z, k) {
    const S = s.s, C = LOOK.clear, b = m && m.ball;
    if (!m || S.go === 'mark' || S.go === 'beam' || S.go === 'burst') return 1;
    const r = s.ext.r * k, h = y + s.ext.h * k;
    const hid = (X, Y, Z) => this._hides(x, z, r, h, X, Y, Z);
    const ball = !!b && !b.hidden && hid(b.x, b.y, b.z);
    if (a.kind === 'save') {
      const front = ball || hid(a.x, 0.5, a.z) || hid(a.x, 1.3, a.z);
      if (m.clash && m.clash.stage !== 'result') return front ? C.clash : C.clashRest;
      return !a.res ? 1 : front ? C.saved : C.clashRest;
    }
    if (a.hitR < 0) return 1;
    const V = this._at(m, a.vic), hs = (m.cfg && m.cfg.humans) || [];
    let hide = ball || !!(V && hid(V.x, 0.9, V.z));
    for (let i = 0; i < hs.length && !hide; i++) { const T = m.teams[hs[i].team], p = T && this._at(m, T.ctrl); hide = !!p && hid(p.x, 0.9, p.z); }
    if (a.hitR < C.after) return 1;
    if (a.arch === 'freeze') return hide ? C.freezeHide : C.freeze;
    return hide ? C.hide : S.at === 'behind' || S.at === 'back' ? C.rest : C.around;
  }

  _drawProp(a, s, m, wdt, rdt) {
    const S = s.s, o = s.prop.obj, prop = s.prop, cam = this.fx._cam;
    const u = clamp(a.t / a.W, 0, 1);
    let x = a.x, z = a.z, y = S.y || 0, yaw = 0, k = S.s || 1, grow = 1, alpha = s.base, roll = S.tilt || 0, pitch = 0;
    const face = (X, Z) => Math.atan2(cam.x - X, cam.z - Z);
    const V = !S.follow || !m ? null : a.vic >= 0 ? this._at(m, a.vic) : a.ball && a.hit >= 0 ? m.ball : null;
    const vx = V ? V.x : a.vx, vz = V ? V.z : a.vz;
    switch (S.at) {
      case 'victim':
        x = vx; z = vz;
        if (S.go === 'mark') { yaw = face(x, z); const d = Math.hypot(vx - cam.x, vz - cam.z) || 1; x += (vx - cam.x) / d * LOOK.clear.markBack; z += (vz - cam.z) / d * LOOK.clear.markBack; alpha *= LOOK.clear.mark; }
        break;
      case 'behind': { const cx = a.arch === 'freeze' && a.vic < 0 ? a.cx : vx, cz = a.arch === 'freeze' && a.vic < 0 ? a.cz : vz; const d = Math.hypot(cx - cam.x, cz - cam.z) || 1; x = cx + (cx - cam.x) / d * LOOK.behind; z = cz + (cz - cam.z) / d * LOOK.behind; yaw = face(x, z); break; }
      case 'center': x = a.cx ?? vx; z = a.cz ?? vz; yaw = S.face ? face(x, z) : 0; break;
      case 'back': { const d = Math.hypot(a.x - cam.x, a.z - cam.z) || 1; x = a.x + (a.x - cam.x) / d * 1.1; z = a.z + (a.z - cam.z) / d * 1.1; yaw = face(x, z); break; }
      case 'ride': case 'caster': yaw = Math.atan2(a.dx, a.dz); break;
      case 'path': x = (a.x0 ?? a.x) + a.dx * s.n; z = (a.z0 ?? a.z) + a.dz * s.n; yaw = Math.atan2(a.dx, a.dz); break;
      case 'keeper':
        x = a.x + a.gkDir * 1.0; yaw = a.gkDir > 0 ? PI / 2 : -PI / 2;
        if (S.back) {                                      // 격돌의 가까운 화면에서는 골키퍼 등 뒤로 돌아가 선다 — 골키퍼와 공이 앞에 보인다
          a.cl = clamp((a.cl || 0) + (m && m.clash ? rdt : -rdt) / 0.15, 0, 1);
          const d = Math.hypot(a.x - cam.x, a.z - cam.z) || 1, q = smooth(a.cl);
          x += (a.x + (a.x - cam.x) / d * S.back - x) * q; z += (a.z - cam.z) / d * S.back * q;
        }
        break;
      case 'gk': break;
      case 'ball': if (m && m.ball) { x = m.ball.x; y = m.ball.y; z = m.ball.z; if (m.clash) { y = Math.min(y, 0.42); k *= 1.3; } } break;      // 격돌 동안은 무릎 높이로 내려간다
      default:
    }
    switch (S.go) {
      case 'drop': {
        const f = a.hit >= 0 ? 1 : a.rel >= 0 ? clamp(a.rel / 0.05, 0, 1) : 0;
        grow = 1; k *= 0.3 + 0.7 * smooth(u * 1.6);
        y = 6 * (1 - f * f) - 0.6 * smooth(u) * (1 - f);
        alpha *= smooth(u * 3);
        break;
      }
      case 'rise': grow = a.hit < 0 ? 0 : clamp(a.hit / 0.11, 0, 1); break;
      case 'stand': case 'with': grow = smooth(u * 1.5); if (S.pulse && a.hit >= 0) k *= 1 + S.pulse * Math.max(0, Math.sin(a.hitR * 11)) * Math.max(0, 1 - a.hitR); break;
      case 'sweep': {
        const spun = a.rel < 0 ? -0.9 * smooth(u) : Math.min(PI * 2.4, a.rel * 24) - 0.9;
        yaw += spun; grow = 1; k *= a.rel < 0 ? 0.35 + 0.35 * u : Math.min(1, 0.7 + a.rel * 5); alpha *= a.rel < 0 ? 0.55 * u : 1 - smooth((a.rel - 0.26) / 0.16);
        break;
      }
      case 'close': grow = smooth(u * 1.3); k *= a.rel < 0 ? 1.75 - 0.35 * u : 1.4 - 0.4 * smooth(a.rel / 0.2); yaw = (1 - Math.min(1, a.rel < 0 ? 0 : a.rel / 0.2)) * 0.6; break;
      case 'burst': grow = smooth(u * 1.4); if (a.rel >= 0) prop.brk = a.rel * 1.15; if (a.rel > 0.6) alpha = 0; break;
      case 'mark': {
        const T = 0.55 * (S.slow || 1);
        if (a.hitR < 0 || a.hitR > T) alpha = 0;
        else { k *= 0.45 + 0.75 * pop(a.hitR / 0.1); alpha *= 1 - smooth((a.hitR - T * 0.55) / (T * 0.45)); roll += S.roll ? a.hitR * S.roll : 0; }
        break;
      }
      case 'shoot': {                                     // 시전자 손에서 상대에게 날아가 꽂힌다
        const f = a.rel < 0 ? 0 : a.hit >= 0 ? 1 : clamp(a.rel / 0.08, 0, 1);
        x = a.x + (vx - a.x) * f - a.dx * (f ? 0.5 : -0.6); z = a.z + (vz - a.z) * f - a.dz * (f ? 0.5 : -0.6); yaw = Math.atan2(a.dx, a.dz); y += (1 - f) * 0.4; grow = smooth(u * 1.5);
        break;
      }
      case 'grip': {
        const f = a.rel < 0 ? 0 : clamp(a.rel / 0.1, 0, 1);
        x = a.x + (vx - a.x) * f; z = a.z + (vz - a.z) * f; yaw = Math.atan2(a.dx, a.dz); grow = smooth(u * 1.5); k *= a.hit < 0 ? 1.25 : 1.25 - 0.25 * pop(a.hit / 0.1);
        break;
      }
      case 'orbit': grow = smooth(u * 1.4); y += 0.12 * Math.sin(this.t * 5); break;
      case 'clock': grow = smooth(u * 2); yaw = -this.t * 0.0 - (a.t * 2.2); break;
      case 'beam': grow = 1; alpha *= smooth(u * 1.5) * (a.hit >= 0 ? Math.max(0, 1 - a.hitR / 0.25) : 1); yaw = a.t * 7; break;      // 맞으면 빛줄기는 걷히고 묶인 상대가 보인다
      case 'push': grow = smooth(u * 1.6); x += a.gkDir * (a.hit >= 0 ? 0.9 * pop(a.hitR / 0.12) : -0.4 * u); k *= a.hit >= 0 ? 1.15 : 1; break;
      case 'gate': {
        grow = clamp((u * 1.35 - s.n / 12) * 3, 0, 1);
        if (a.rel >= 0 && !S.keep) { const gone = (a.x - (a.x0 ?? a.x)) * a.dx + (a.z - (a.z0 ?? a.z)) * a.dz; if (s.brk < 0 && (gone > s.n - 0.7)) s.brk = 0; }
        if (s.brk >= 0) { s.brk += wdt; prop.brk = s.brk * 1.3; if (s.brk > 0.55) alpha = 0; } else if (a.hit > 0.25 || (S.keep && a.rel > 0.35)) alpha *= Math.max(0, 1 - (S.keep ? a.rel - 0.35 : a.hit - 0.25) / 0.3);
        break;
      }
      default:
    }
    if ((S.go === 'with' || S.at === 'ride') && a.hitR > 0.05) alpha *= Math.max(0, 1 - (a.hitR - 0.05) / 0.15);      // 정지 동안에도 걷힌다: 부딪친 두 몸이 바로 드러난다
    if (a.kind === 'save' && a.res && a.res.ok) k *= 1 + 0.18 * Math.max(0, 1 - a.resR / 0.2);
    if (S.spin) { s.spin += S.spin * (a.kind === 'save' && a.sig.save === 'time' ? rdt : wdt); yaw += s.spin; }
    if (a.out >= 0) {
      if (a.fail) { prop.grey = 1; prop.brk = Math.max(0.001, a.out * 1.1); alpha *= Math.max(0, 1 - Math.max(0, a.out - 0.25) / 0.3); }
      else { alpha *= Math.max(0, 1 - a.out / LOOK.out); y -= S.go === 'rise' || S.go === 'drop' || S.go === 'close' ? a.out * 2.5 : 0; }
    }
    s.clear += (this._clear(a, s, m, x, y, z, k) - s.clear) * Math.min(1, rdt * LOOK.clear.speed);
    alpha *= s.clear;
    o.visible = alpha > 0.02 && grow > 0.01;
    if (!o.visible) return;
    o.position.set(x, y, z);
    o.rotation.set(pitch, yaw, roll, 'YXZ');
    o.scale.setScalar(Math.max(0.01, k));
    prop.grow = grow;
    prop.alpha = alpha;
  }

  /** 도형이 아닌 것: 줄 · 소리 고리 · 안개 · 바람 · 불 */
  _drawExtra(a, m, wdt, rdt) {
    const fx = this.fx, g = a.sig, cam = fx._cam, u = clamp(a.t / a.W, 0, 1);
    if (a.out >= 0 || !m) return;
    if (a.arch === 'pull') this._rope(a, m, cam);
    if (g.waves && a.rel >= 0 && a.rel < 0.4) {
      a.wave -= wdt;
      if (a.wave <= 0 && a.broken < 5) { a.broken++; a.wave = 0.035; fx.rings.emit(a.x + a.dx * 1.2, 2.2, a.z + a.dz * 1.2, 0.4, 3.4, 0.4, a.c1, 1, a.dx, 0, a.dz); fx.rings.emit(a.x, 0.07, a.z, 0.6, 4.5, 0.45, a.broken % 2 ? a.c1 : a.c2, 1); }
    }
    if (g.flameRing && a.rel >= 0 && a.rel < 0.22) {
      const r = Math.min(4.5, a.rel * 45);
      for (let i = 0, n = fx.n(14); i < n; i++) { const t = Math.random() * PI * 2; brush(fx.glow, i % 2 ? '#FF5A2A' : '#FFD23F', 1.2, 0.5, 0.55, 0.1, SHAPE.dot, 1.4, 5, false); fx.glow.emit(a.x + Math.cos(t) * r, 0.2, a.z + Math.sin(t) * r, Math.cos(t) * 2, rnd(1.5, 4), Math.sin(t) * 2); }
    }
    if (g.fireTrail && a.rel >= 0 && a.hit < 0.1) for (let i = 0, n = fx.n(5); i < n; i++) { brush(fx.glow, i % 2 ? '#FF4A1E' : '#FFC23C', 1.2, 0.6, 0.6, 0.1, SHAPE.dot, 1.6, 4, false); fx.glow.emit(a.x + rnd(-0.6, 0.6), rnd(0.1, 1.4), a.z + rnd(-0.6, 0.6), -a.dx * 2, rnd(0.5, 2.5), -a.dz * 2); }
    if (a.arch === 'freeze' || g.save) {
      a.wave -= wdt;
      if (a.wave <= 0 && (a.rel >= 0 || u > 0.4)) {
        a.wave = 0.3;
        const x = a.arch === 'freeze' ? a.cx : a.x, z = a.arch === 'freeze' ? a.cz : a.z;
        if (g.sound) { const c = col(g.sound); fx.rings.emit(x, 0.07, z, 0.4, 3.4, 0.7, c, 1, 0, 1, 0, true); if (g.upright) { const d = Math.hypot(cam.x - x, cam.z - z) || 1; fx.rings.emit(x, 2.1, z, 0.6, 2.8, 0.6, c, 0.9, (cam.x - x) / d, 0.3, (cam.z - z) / d, true); } }
        if (g.ripples) { fx.rings.emit(x, 0.07, z, 0.3, 3.4, 0.9, a.c1, 1, 0, 1, 0, true); fx.rings.emit(x, 0.07, z, 0.1, 2.2, 0.9, a.c2, 0.9, 0, 1, 0, true); }
        if (g.fog) { brush(fx.dust, '#EAF6FF', 1, 1.4, 0.9, 2.1, SHAPE.dot, 1.4, 0.1, true, true, 0.42); for (let i = 0, n = fx.n(12); i < n; i++) { const t = Math.random() * 7, r = Math.sqrt(Math.random()) * 3.2; fx.dust.emit(x + Math.cos(t) * r, 0.35, z + Math.sin(t) * r, rnd(-0.4, 0.4), 0.1, rnd(-0.4, 0.4)); } }
        if (g.dark) { brush(fx.dust, '#1F1A2E', 1, 1.0, 0.7, 1.5, SHAPE.dot, 1.6, 0.6, true, true, 0.4); for (let i = 0, n = fx.n(7); i < n; i++) { const t = Math.random() * 7; fx.dust.emit(x + Math.cos(t) * 3, 0.25, z + Math.sin(t) * 3, -Math.cos(t) * 1.4, 0.3, -Math.sin(t) * 1.4); } }
        if (g.leaves) { brush(fx.dust, '#9CCB5A', 1, 0.9, 0.24, 0.18, SHAPE.shard, 1.4, 0.6, false, true, 1); for (let i = 0, n = fx.n(9); i < n; i++) { const t = Math.random() * 7; fx.dust.emit(x + a.gkDir + Math.cos(t) * 0.8, rnd(0.4, 2.4), z + Math.sin(t) * 0.8, -Math.sin(t) * 5, rnd(0.5, 2), Math.cos(t) * 5); } }
      }
    }
    if (g.wind && a.rel >= 0 && !(a.res && a.resR > 0.3)) for (let i = 0; i < 2; i++) { const s = Math.random(); fx.streak.emit(a.vx + (a.x - a.vx) * s + rnd(-0.8, 0.8), rnd(0.3, 2.2), a.vz + (a.z - a.vz) * s + rnd(-0.8, 0.8), -a.dx, 0.05, -a.dz, 1.6, 0.07, 14, 0.2, i ? a.c1 : col('#C49BFF'), 1); }
    // 빼앗은 공이 시전자에게 오는 길
    if (a.hit >= 0 && a.kind === 'defense' && a.arch !== 'freeze' && m.ball && a.hit < 0.9) {
      if (!a.trail) { a.trail = new Trail(40); a.trail.style(0.45, 0.3, a.h1, a.h2, false, 0); }
      const b = m.ball;
      if (b.mode === 'free' || (a.res && a.resR < 0.1)) a.trail.push(b.x, b.y + 0.05, b.z, fx.wtime);
      a.trail.draw(fx.streak, cam, fx.wtime, NaN, 0, 0);
    }
  }

  /** 끄는 줄: 시전자 손에서 상대(잡힌 뒤에는 공)까지 */
  _rope(a, m, cam) {
    const R = a.sig.rope || { w: LOOK.rope, c: a.h1 }, st = this.fx.streak;
    if (a.rel < 0) return;
    const live = (m.ents || []).find((e) => e.type === 'pull' && e.owner === a.by);
    const fade = live ? 1 : a.res ? Math.max(0, 1 - a.resR / 0.25) : a.hit >= 0 ? 0.6 : 0;
    if (fade <= 0) return;
    const f = a.hit >= 0 ? 1 : clamp(a.rel / 0.08, 0, 1);
    const b = m.ball, V = this._at(m, a.vic);
    const onBall = b && (b.mode === 'free' || !V) && a.hit >= 0;
    const tx = onBall ? b.x : V ? V.x : a.vx, tz = onBall ? b.z : V ? V.z : a.vz, ty = onBall ? b.y : 0.95;
    const ax = a.x + a.dx * 0.3, az = a.z + a.dz * 0.3, ay = 1.2, lx = -a.dz, lz = a.dx;
    const c = col(R.c), c2 = col(R.c2 || a.h2), n = R.n || 1, segs = R.dots ? R.dots : 14;
    for (let j = 0; j < n; j++) {
      const off = n > 1 ? (j / (n - 1) - 0.5) * 2 : 0;
      let px = 0, py = 0, pz = 0;
      for (let i = 0; i <= segs; i++) {
        const s = (i / segs) * f, bow = Math.sin(s * PI), w = off * (R.fan || 0) * bow + (n > 2 ? 0.05 * Math.sin(s * 20 + this.t * 24 + j) * bow : 0);
        const x = ax + (tx - ax) * s + lx * w, z = az + (tz - az) * s + lz * w, y = ay + (ty - ay) * s + (R.arc || 0.12) * bow + (R.braid ? 0.05 * Math.sin(this.t * 40 + i) * bow : 0);
        if (i) {
          if (R.dots) { const on = 0.7 + 0.3 * Math.sin(this.t * 12 - i); st.segment(x - 0.1 * a.dx, y, z - 0.1 * a.dz, x + 0.1 * a.dx, y, z + 0.1 * a.dz, 0.26, c.r * on * fade, c.g * on * fade, c.b * on * fade, cam); st.segment(px, py, pz, x, y, z, 0.05, c2.r * 0.5 * fade, c2.g * 0.5 * fade, c2.b * 0.5 * fade, cam); }
          else { const q = R.braid && i % 2 ? c2 : c; st.segment(px, py, pz, x, y, z, R.w, q.r * fade, q.g * fade, q.b * fade, cam); st.segment(px, py, pz, x, y, z, R.w * 0.36, 0.85 * fade, 0.85 * fade, 0.8 * fade, cam); }
        }
        px = x; py = y; pz = z;
      }
    }
    if (R.shuttle) { const s = 0.5 + 0.45 * Math.sin(this.t * 13), x = ax + (tx - ax) * s, z = az + (tz - az) * s; st.segment(x - a.dx * 0.55, 1.15, z - a.dz * 0.55, x + a.dx * 0.55, 1.15, z + a.dz * 0.55, 0.34, 1, 0.75, 0.3, cam); }
  }
}
