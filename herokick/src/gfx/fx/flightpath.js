// src/gfx/fx/flightpath.js — 공이 간 길 (PLAY3_SPEC 2.6 · 2.7). 담당 PRES. 경기 장면에서만 읽는다 (Chars.load 가 import()).
//# allFunctionsCalledOnLoad
// 킥 하나 = 길 하나: 틱마다 공의 자리를 모아(그린 프레임 수와 상관없이) 띠로 그린다.
//   꼬리        공 바로 뒤를 따르는 띠 — 폭 · 길이 · 색은 킥 종류마다 (아래 KICK_LOOK). 언제나 공 뒤에서 시작해 공을 앞지르지 않는다
//   지나간 길   찬 점에서 끝까지의 가는 줄. 결과(골 · 선방 · 골대 …)가 난 뒤에도 정해진 틱만큼 남는다
//   땅 표시     길 아래 바닥의 줄 · 그림자 · 원소 자국 (중간 화질 이상)
//   필살        몸통 띠 + 흰 심 + 원소마다의 모양(STRANDS), 떨어지는 입자, 꺾인 자리의 별
// 그리기는 BufferGeometry 하나(그리기 1번). 색을 더하는 빛(solid 0)과 바닥을 덮는 칠(solid 1)을 한 셰이더가 섞는다 — 눈밭 · 모래처럼
// 밝은 바닥에서는 빛만 더한 꼬리가 보이지 않기 때문이다.
// 상태는 사건과 match.ball 만 읽는다. 경기 객체가 바뀌면(다시 보기의 유령 경기) 비우고 새로 모은다.

import * as THREE from '../three.js';
import { col, rnd, brush, scatter, bolt, puff, randDir, specialColors } from './elements.js';
import { SHAPE } from './particles.js';
import { BALL_LOOK, lookKey, isShotLook, pxPerM } from '../flightlook.js';
import { AB_SHOW } from '../../data/ability_show.js';

/**
 * 킥 종류마다의 꼬리와 길 (2.6 의 표). 틱은 모두 실제 틱(1/60초).
 *   w      꼬리 폭 (m) — 화면에서는 max(이 폭, px)
 *   len    꼬리 길이 (틱)
 *   a      꼬리의 진하기 0…1 · c1 · c2 색('team' = 찬 팀의 밝은 색)
 *   mark   땅에 남는 표시 'dash'(점선) | 'shadow'(그림자 길) | 'line'(긋는 줄) | null, markKeep = 결과 뒤에도 남는 틱
 *   keep   지나간 길(찬 점 → 끝)이 결과 틱부터 남는 틱. 0 = 길을 긋지 않는다
 *   line   지나간 길의 색 (없으면 c1) — 흰 길은 경기장의 흰 선과 헷갈린다
 *   ring   낙하지점 고리를 찬 틱부터 (chars/ball.js · 크로스는 markers.js)
 *   lead   힘 있는 붓 획: 공 바로 뒤가 굵고 뒤로 갈수록 가늘다 (퍼펙트의 금빛 획 — 공을 따라가고 앞지르지 않는다)
 */
export const KICK_LOOK = Object.freeze({
  short: { w: 0.05, px: 0, len: 14, a: 0.34, c1: '#FFFFFF', c2: '#FFFFFF', mark: null, markKeep: 0, keep: 0 },
  strong: { w: 0.08, px: 5, len: 24, a: 0.62, c1: 'team', c2: '#FFFFFF', mark: 'dash', markKeep: 20, keep: 0 },
  loft: { w: 0.10, px: 5, len: 40, a: 0.62, c1: '#FFFFFF', c2: '#DCEBFF', mark: 'shadow', markKeep: 20, keep: 20, ring: true },
  tap: { w: 0.12, px: 5, len: 24, a: 0.8, c1: '#FFFFFF', c2: '#FFFFFF', line: '#FFE28A', mark: null, markKeep: 0, keep: 30 },
  half: { w: 0.18, px: 5, len: 32, a: 0.86, c1: '#FFFFFF', c2: '#FFF4CF', line: '#FFE28A', mark: null, markKeep: 0, keep: 50 },
  full: { w: 0.20, px: 5, len: 45, a: 0.92, c1: '#FFE79A', c2: '#FFFFFF', mark: 'line', markKeep: 50, keep: 50 },
  over: { w: 0.20, px: 5, len: 45, a: 0.92, c1: '#FF6A4A', c2: '#FFC9B4', mark: 'line', markKeep: 50, keep: 50 },
  perfect: { w: 0.28, px: 5, len: 45, a: 1, c1: '#FFC62A', c2: '#FFF6D0', mark: 'line', markKeep: 70, keep: 70, lead: true },
  air: { w: 0.18, px: 5, len: 36, a: 0.92, c1: '#7FD4FF', c2: '#FFFFFF', mark: 'line', markKeep: 40, keep: 50 },
  // 쳐낸 공 · 골대나 몸에 맞고 튄 공: 짧은 흰 꼬리만
  bounce: { w: 0.11, px: 5, len: 20, a: 0.6, c1: '#FFFFFF', c2: '#CFE6FF', mark: null, markKeep: 0, keep: 0 },
  // 필살 슛의 비행: 몸통 띠 0.45 m + 흰 심 0.18 m, 그 위에 원소마다의 모양(FLIGHT_ELEMENT). 지나온 길은 결과를 보여 주는 동안(12 + 60틱)과 그 뒤 조금까지 남는다
  special: { w: 0.45, core: 0.18, px: 8, len: 75, a: 0.85, c1: null, c2: null, mark: 'element', markKeep: 90, keep: 90, special: true },
});

/** 도전 모드의 슛 기술: 그 킥의 길이 기술의 색과 굵기를 입는다 (data/ability_show.js 의 path). 띠는 그대로 하나다 */
const AB_LOOK = Object.freeze(Object.fromEntries(Object.entries(AB_SHOW).filter(([, S]) => S.path).map(([id, S]) => [id,
  Object.freeze({ px: 5, a: 1, line: S.path.c1, mark: 'line', markKeep: 60, keep: 60, ...S.path })])));
/** 낚싯줄 패스: 땅 위의 빛줄기(abilityfx.js lane)가 이 공의 길이다. 보통 패스의 흰 꼬리는 그리지 않는다 (한 공에 줄 하나) */
const LANE_LOOK = Object.freeze({ ...KICK_LOOK.short, w: 0, px: 0, a: 0 });
const laneNow = (match, by) => { const evs = match.events; if (evs) for (let i = 0; i < evs.length; i++) { const e = evs[i]; if (e.type === 'ability' && e.id === 'ab_through' && e.by === by && e.stage === 'start') return true; } return false; };

/** 지나간 길: 폭 0.06 m, 화면에서 2.8 px 아래로는 가늘어지지 않는다 (땅의 줄 'line' 은 더 옅고 어둡게 — 두 줄이 헷갈리지 않게). 필살은 조금 굵게 */
export const PATH_LINE = Object.freeze({ w: 0.06, px: 2.8, a: 0.9, wSpecial: 0.09, pxSpecial: 3, fade: 12 });
/** 화면에 남는 길은 둘까지. 새 슛이 나가면 가장 오래된 길을 이만큼의 틱에 걸쳐 지운다 */
export const PATH_MAX = 2;
export const PATH_FADE_OLD = 10;
/** 결과 없이 구르기만 하는 공의 길은 이 빠르기 아래로 내려가거나 이 틱이 지나면 끝난 것으로 친다 */
export const PATH_STOP = Object.freeze({ speed: 3, ticks: 300 });

const MAXP = 700;                      // 길 하나의 점 (틱)
const SCR = MAXP + 8;                  // 붓 배열
const CAP_V = 9000, CAP_I = 26000;     // 띠의 점 · 삼각형 칸 (필살 길 둘 + 패스 꼬리에 넉넉히)
const NEAR_FADE = [1.2, 3.2];          // 카메라 코앞의 띠는 옅게 (화면을 덮지 않게)
/** 띠의 가장 굵은 폭 (화면 높이의 비율) — 골 카메라처럼 길 바로 옆에 선 시점에서 화면을 덮지 않게 */
const MAX_WIDTH = 0.045;
/** 공이 골키퍼에게 걸려 화면이 다가간 동안: ticks 에 걸쳐 굵은 띠는 a 배로 옅게, 폭의 끝은 width, 카메라 앞은 near m 부터 흐리게 (옆을 지나는 띠가 흰 판자로 보이지 않게).
 *  찬 점에서 온 가는 길(line)은 거의 그대로 남는다: 어디서 와서 어디서 만났는지가 결과까지 읽혀야 한다 */
const HELD = Object.freeze({ ticks: 8, a: 0.42, line: 0.95, strand: 0.45, width: 0.022, near: 4.2 });
/** 필살의 결과가 난 뒤 굵은 꼬리가 사라지는 틱. 가는 길(PATH_LINE)은 KICK_LOOK.keep 까지 남는다 */
const TRAIL_OUT = 40;
// 필살 슛의 꼬리는 공에 바로 붙지 않는다: 공 바로 뒤에서는 at 만큼만 진하고 m 미터에 걸쳐 제 진하기가 된다 (흰 공이 흰 꼬리에 녹아 어디까지가 공인지 안 보였다)
const HEAD_GAP = Object.freeze({ m: 0.9, at: 0.12 });
/** 필살 비행 중 화면 번짐의 배율 · 낮추기 시작하는 틱(발사 뒤) · 되돌리는 초 */
const FLY_BLOOM = Object.freeze({ scale: 0.15, after: 2, back: 0.1, defense: 0.3 });   // defense = 수비 필살기 · 특수 세이브가 닿은 순간 (defensefx.js 의 glare)
/** 빛 공의 별: 가운데에서 끝까지의 가장 긴 길이 (화면 높이 609 의 px) */
const STAR_PX = 46;
const MARK_Y = 0.03;
const STAR_TICKS = 60;                 // 꺾인 자리의 별이 남는 틱
const STAR_TURN = 0.8;                 // 이보다 크게(rad) 꺾이면 별
const CLASH_WAIT = 200;                // 격돌의 결과를 기다리는 가장 긴 틱
const AFTER_FEED = 40;                 // 결과가 골이면 그물에 닿을 때까지 이만큼 더 잇는다
const BOUNCE_MIN = 5;                  // 튄 공이 이보다 느리면 꼬리를 달지 않는다 (m/s)
/** 필살 비행에서 화면에 남아 있는 입자 수 (화질마다) */
export const SHED_BUDGET = Object.freeze({ low: 12, mid: 30, high: 60, ultra: 60 });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** 정해진 난수 0…1 (자리 · 번호에서 — 프레임마다 떨리지 않게) */
function hash(a, b = 0) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }

// ── 필살 슛의 비행: 원소마다의 꼬리 · 땅 자국 · 맞는 순간 (PLAY3_SPEC 2.7 의 표) ────────────────────
// strand  몸통 띠(0.45 m + 흰 심 0.18 m) 위에 얹는 모양 — 그리는 법은 아래 STRANDS
//         tongue 불꽃 혀 · wave 물결 띠 · helix 나선 줄 · pillar 흙기둥 · kink 꺾인 줄 · rays 곧은 빛살 · smoke 연기 · shard 얼음 조각 · scratch 은빛 선 · rings 겹고리
// solid   몸통이 바닥을 덮는 몫 (0 = 빛만 더함 · 1 = 칠함). 밝은 바닥에서도 띠가 보이게 0 으로 두지 않는다
// shed    공 둘레 · 지나온 길에서 떨어지는 입자 { shape, life, s0, s1, drag, grav, up 위로 튀는 빠르기, v 흩어지는 빠르기, dust 먼지 풀인가, c 색(없으면 필살기 색), a,
//                out 길의 옆으로 비켜 난 자리(m) · outV 옆으로 튀는 빠르기 — 공과 길을 덮지 않고 양옆으로 갈라진다 }
// mark    땅 자국 { w 폭, c 색 | 'c1' | 'c2', a 진하기, solid, jag 들쭉날쭉(m), dash [칠, 띄움](m), two 두 줄 사이(m), core 가운데 밝은 줄의 진하기 }
export const FLIGHT_ELEMENT = Object.freeze({
  fire: { strand: 'tongue', solid: 0.5, shed: { shape: SHAPE.dot, life: 0.8, s0: 0.2, s1: 0.03, drag: 1.4, grav: 2.6, up: 1.4, v: 0.9 }, mark: { w: 0.6, c: '#1E0E08', a: 0.62, solid: 1, jag: 0.06, core: 0.75 } },
  water: { strand: 'wave', solid: 0.62, shed: { shape: SHAPE.dot, life: 0.6, s0: 0.13, s1: 0.06, drag: 0.5, grav: -11, up: 2.4, v: 1.2 }, mark: { w: 0.7, c: '#0E3350', a: 0.5, solid: 1, jag: 0.03, core: 0.4 } },
  wind: { strand: 'helix', solid: 0.35, shed: { shape: SHAPE.shard, life: 1.3, s0: 0.2, s1: 0.12, drag: 2.2, grav: -1.4, up: 1.2, v: 1.8 }, mark: { w: 0.28, c: 'c1', a: 0.5, solid: 0.5, jag: 0.12, dash: [0.35, 0.5] } },
  earth: { strand: 'pillar', solid: 0.75, shed: { shape: SHAPE.shard, life: 0.8, s0: 0.2, s1: 0.14, drag: 0.4, grav: -14, up: 4.2, v: 0.7, c: '#8A6C4C', out: 0.55, outV: 3.4 }, mark: { w: 0.3, c: '#1A120C', a: 0.8, solid: 1, jag: 0.24 } },
  thunder: { strand: 'kink', solid: 0.3, shed: { shape: SHAPE.star, life: 0.35, s0: 0.26, s1: 0.05, drag: 3, grav: 0, up: 0, v: 3.2 }, mark: { w: 0.14, c: 'c1', a: 0.75, solid: 0.4, jag: 0.3 } },
  light: { strand: 'rays', solid: 0.45, shed: { shape: SHAPE.shard, life: 1.5, s0: 0.2, s1: 0.12, drag: 2.8, grav: -0.9, up: 0.9, v: 0.8, c: '#FFE9A8' }, mark: { w: 0.55, c: 'c1', a: 0.42, solid: 0.25, core: 0.8 } },
  dark: { strand: 'smoke', solid: 0.95, shed: { shape: SHAPE.dot, life: 1.2, s0: 0.35, s1: 0.95, drag: 2.4, grav: 0.7, up: 0.3, v: 0.4, dust: true, a: 0.42 }, mark: { w: 0.95, c: '#12061E', a: 0.6, solid: 1 } },
  ice: { strand: 'shard', solid: 0.6, shed: { shape: SHAPE.shard, life: 0.8, s0: 0.19, s1: 0.1, drag: 0.9, grav: -7, up: 1.6, v: 1.1, c: '#EAFBFF' }, mark: { w: 0.6, c: '#DDF6FF', a: 0.55, solid: 0.9, jag: 0.1 } },
  steel: { strand: 'scratch', solid: 0.4, shed: { shape: SHAPE.dot, life: 0.5, s0: 0.12, s1: 0.03, drag: 0.6, grav: -14, up: 2.8, v: 2.4, c: '#FFE2A0' }, mark: { w: 0.07, c: '#EEF4FA', a: 0.75, solid: 0.9, two: 0.3 } },
  // spirit 의 고리는 공보다 훨씬 작게: 공만 한 동그라미가 곁에 뜨면 어느 것이 공인지 헷갈린다
  spirit: { strand: 'rings', solid: 0.42, shed: { shape: SHAPE.ring, life: 1.1, s0: 0.09, s1: 0.2, drag: 1.4, grav: 0.8, up: 0.5, v: 0.4 }, mark: { w: 0.42, c: 'c1', a: 0.4, solid: 0.35, dash: [0.5, 0.4] } },
});
/** 필살기의 두 색이 모두 옅을 때 몸통에 쓰는 원소의 색 */
const TONE = { light: '#FFC94A', ice: '#4FC4F5', wind: '#2FD690', water: '#1E9BFF', steel: '#8FA9C6' };
const _hsl = {};
const chroma = (c) => { c.getHSL(_hsl, THREE.SRGBColorSpace); return _hsl.s * (1 - Math.abs(2 * _hsl.l - 1)); };
/** 필살기의 두 색 가운데 짙은 쪽을 몸통으로. 흰색에 가까운 색은 몸통 색을 섞는다 — 흰 덩어리로 번지면 공과 원소가 함께 묻힌다 */
function flightColors(p, a, b, element) {
  const ka = chroma(a), kb = chroma(b);
  let deep = ka >= kb ? a : b;
  const pale = ka >= kb ? b : a;
  if (Math.max(ka, kb) < 0.5 && TONE[element]) deep = col(TONE[element]);
  p.c1 = deep;
  p.c2 = Math.min(ka, kb) < 0.35 ? pale.clone().lerp(deep, 0.72) : pale;
}

export function flightElement(element) { return FLIGHT_ELEMENT[element] || FLIGHT_ELEMENT.light; }

/** 날아가는 필살 공에서 떨어지는 입자 하나 (x,y,z = 지나온 길의 한 점) */
export function flightShed(fx, element, x, y, z, c1, c2, scale = 1, lx = 0, lz = 0) {
  const S = flightElement(element).shed;
  const pool = S.dust ? fx.dust : fx.glow;
  const c = S.c || (Math.random() < 0.55 ? c2 : c1);
  brush(pool, c, S.dust ? 0.8 : 1.15, S.life, S.s0 * scale, S.s1 * scale, S.shape, S.drag, S.grav, true, true, S.a || 1);
  const r = 0.16 * scale, sg = S.out ? (Math.random() < 0.5 ? -1 : 1) : 0, o = sg * (S.out || 0) * scale, ov = sg * (S.outV || 0) * rnd(0.6, 1.2);
  pool.emit(x + lx * o + rnd(-r, r), y + rnd(-r, r), z + lz * o + rnd(-r, r), lx * ov + rnd(-S.v, S.v), S.up * rnd(0.6, 1.2) + rnd(-0.2, 0.2) * S.v, lz * ov + rnd(-S.v, S.v));
}

const _d = { x: 0, y: 0, z: 0 };
const _wo = { world: true, scale: 1, dx: 0, dy: 0, dz: 0 };
/** 비행이 끝나는 순간(격돌 · 골 · 막힘)의 원소 무늬. 공을 덮지 않게 가운데는 비워 두고 둘레 · 위로 편다 */
export function flightImpact(fx, element, x, y, z, c1, c2, k = 1) {
  const g = 0.06, up = SHAPE.dot;
  switch (element) {
    case 'fire':                                        // 치솟는 불
      brush(fx.glow, c1, 1.2, 0.7, 0.5 * k, 0.1, up, 1.2, 5, true);
      for (let i = 0, n = fx.n(22); i < n; i++) { const a = Math.random() * 6.283, r = rnd(0.35, 0.8) * k; fx.glow.emit(x + Math.cos(a) * r, g + rnd(0, 0.4), z + Math.sin(a) * r, Math.cos(a) * 0.6, rnd(2.5, 6) * k, Math.sin(a) * 0.6); }
      break;
    case 'water':                                       // 왕관 모양의 물튐
      brush(fx.glow, c2, 1.1, 0.7, 0.2 * k, 0.07, up, 0.3, -13, true);
      for (let i = 0, n = fx.n(26); i < n; i++) { const a = (i / n) * 6.283; fx.glow.emit(x + Math.cos(a) * 0.5 * k, g, z + Math.sin(a) * 0.5 * k, Math.cos(a) * 2.2 * k, rnd(4.5, 6) * k, Math.sin(a) * 2.2 * k); }
      fx.rings.emit(x, g, z, 0.3, 2.2 * k, 0.5, col(c1), 0.9, 0, 1, 0, true);
      break;
    case 'wind':                                        // 회오리
      for (let i = 0, n = Math.max(6, fx.n(14)); i < n; i++) { const a = (i / n) * 12.566, h = (i / n) * 2.2, r = (0.5 + h * 0.3) * k; fx.streak.emit(x + Math.cos(a) * r, g + h, z + Math.sin(a) * r, -Math.sin(a), 0.25, Math.cos(a), 1.1 * k, 0.07, 5, 0.45, col(i % 2 ? c2 : c1), 1, true); }
      break;
    case 'earth':                                       // 돌기둥
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + 0.3, r = 0.95 * k;
        brush(fx.glow, '#8A6C4C', 0.9, 0.8, 0.3 * k, 0.16, SHAPE.shard, 0.4, -13, true);
        for (let j = 0, n = Math.max(2, fx.n(5)); j < n; j++) fx.glow.emit(x + Math.cos(a) * r, g, z + Math.sin(a) * r, rnd(-0.4, 0.4), rnd(4, 7) * k, rnd(-0.4, 0.4));
        fx.decals.addCrack(x, z, a, 1.8 * k, '#1A120C');
      }
      puff(fx, x, z, 10, fx.dustHex, 1, 3, 0.4, 1.2, 0.8, _wo);
      break;
    case 'thunder':                                     // 사방으로 번개
      for (let i = 0, n = Math.max(5, fx.n(9)); i < n; i++) { const a = (i / n) * 6.283 + rnd(-0.2, 0.2); bolt(fx, x + Math.cos(a) * 0.35, Math.max(0.3, y), z + Math.sin(a) * 0.35, Math.cos(a), rnd(-0.1, 0.5), Math.sin(a), 2.6 * k, i % 2 ? c2 : c1, _wo, 5); }
      break;
    case 'light':                                       // 렌즈 번짐: 옆으로 긴 빛줄기와 별
      for (const s of [1, -1]) fx.streak.emit(x, y, z, 0, 0, s, 3.6 * k, 0.07, 3, 0.4, col(c1), 1.2, true);
      for (let i = 0, n = Math.max(4, fx.n(8)); i < n; i++) { const a = (i / n) * 6.283; fx.streak.emit(x, y + Math.sin(a) * 0.4, z + Math.cos(a) * 0.4, 0, Math.sin(a), Math.cos(a), 1.6 * k, 0.05, 4, 0.3, col(c2), 1, true); }
      fx.rings.emit(x, y, z, 0.4, 1.9 * k, 0.35, col(c1), 0.8, 1, 0, 0, true);
      break;
    case 'dark':                                        // 안으로 빨려 드는 어둠
      brush(fx.glow, c1, 1.1, 0.45, 0.3 * k, 0.05, up, 0, 0, true, false);
      for (let i = 0, n = fx.n(24); i < n; i++) { randDir(_d); const r = 2.2 * k; fx.glow.emit(x + _d.x * r, Math.max(0.1, y + _d.y * r), z + _d.z * r, -_d.x * r * 2, -_d.y * r * 2, -_d.z * r * 2); }
      fx.rings.emit(x, y, z, 2.2 * k, 0.3, 0.45, col(c2), 0.9, 1, 0, 0, true);
      break;
    case 'ice':                                         // 얼음꽃
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; fx.streak.emit(x, y, z, 0, Math.sin(a), Math.cos(a), 1.5 * k, 0.12, 2.5, 0.6, col('#EAFBFF'), 1, true); }
      brush(fx.glow, '#DDF6FF', 1.1, 0.8, 0.2 * k, 0.1, SHAPE.shard, 0.8, -9, true);
      scatter(fx.glow, fx.n(18), x, y, z, 2.5, 6, null, 1, 1.5);
      break;
    case 'steel':                                       // 불꽃 뿌림
      brush(fx.glow, '#FFE2A0', 1.3, 0.6, 0.13 * k, 0.03, up, 0.4, -16, true);
      scatter(fx.glow, fx.n(30), x, y, z, 5, 11, null, 1, 2);
      break;
    default:                                            // spirit: 펼쳐지는 무늬
      for (let i = 0; i < 3; i++) fx.rings.emit(x, y, z, 0.3, (1.1 + i * 0.6) * k, 0.4 + i * 0.14, col(i % 2 ? c2 : c1), 0.8, 1, 0, 0, true);
  }
}

// ── 띠 그리개 ────────────────────────────────────────────────────────────────

const VERT = `
attribute vec4 aColor;
attribute vec4 aAux;
varying vec4 vC;
varying vec4 vA;
void main() {
  vC = aColor; vA = aAux;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
// vA = (가로 −1…1, 반폭 px, 바닥을 덮는 몫, 가장자리: > 0 어두운 테 · < 0 부드럽게 흐림)
const FRAG = `
varying vec4 vC;
varying vec4 vA;
void main() {
  float s = abs(vA.x);
  float d = (1.0 - s) * vA.y;
  float a = clamp(d / clamp(vA.y, 0.6, 1.4), 0.0, 1.0);
  vec3 rgb = vC.rgb;
  float rim = 0.0;
  if (vA.w < 0.0) a *= mix(1.0, min(1.0, pow(1.0 - s, 1.5) * 1.5), -vA.w);
  else if (vA.w > 0.0) {
    rim = vA.w * (1.0 - smoothstep(0.7, 2.2, d)) * smoothstep(1.9, 3.2, vA.y);
    rgb = mix(rgb, vec3(0.012, 0.014, 0.03), rim);
  }
  float al = a * vC.a;
  if (al < 0.004) discard;
  gl_FragColor = vec4(rgb, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al * max(vA.z, rim));
}`;

/** 띠 하나를 그릴 때 채우는 점들 (모든 길이 돌려 쓴다) */
const P = { x: new Float32Array(SCR), y: new Float32Array(SCR), z: new Float32Array(SCR), a: new Float32Array(SCR), w: new Float32Array(SCR), m: new Float32Array(SCR) };
/** 지금 그리는 구간의 점: 자리 · 나이 비율 u(0 공 … 1 끝) · 지난 거리 s · 옆 방향(수평) · 틱 */
const Q = { x: new Float32Array(SCR), y: new Float32Array(SCR), z: new Float32Array(SCR), u: new Float32Array(SCR), s: new Float32Array(SCR), lx: new Float32Array(SCR), lz: new Float32Array(SCR), t: new Float64Array(SCR), h: new Uint8Array(SCR), n: 0 };

const CAP_LUM = 0.78, CAP_SOLID = 0.88;
const dim = (c) => Math.min(1, CAP_LUM / Math.max(1e-3, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b));

/** 바뀐 앞쪽 n 칸만 칩으로 보낸다 */
function send(attr, n) { attr.clearUpdateRanges(); attr.addUpdateRange(0, n); attr.needsUpdate = true; }

class Ribbons {
  constructor() {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(CAP_V * 3); this.rgb = new Float32Array(CAP_V * 4); this.aux = new Float32Array(CAP_V * 4);
    this.idx = new Uint16Array(CAP_I);
    const at = (arr, n) => { const a = new THREE.BufferAttribute(arr, n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('position', at(this.pos, 3)); g.setAttribute('aColor', at(this.rgb, 4)); g.setAttribute('aAux', at(this.aux, 4));
    g.setIndex(at(this.idx, 1));
    g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.name = 'flight_paths';
    this.mesh.userData.prewarm = true;            // 첫 슛에 끊기지 않게 stage 가 미리 짠다
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;                    // 먼지 · 빛 입자(10–13)와 공(30)의 아래
    this.v = 0; this.i = 0;
    this.cx = 0; this.cy = 0; this.cz = 0; this.k = 1; this.H = 720; this.maxHw = 20; this.near = NEAR_FADE[1]; this.cap = false;
  }

  /** 프레임 시작. px1 = 거리 1 m 에서 1 m 가 몇 px 인가. H 화면 높이 — 띠는 그 MAX_WIDTH 배보다 굵어지지 않는다 */
  begin(cx, cy, cz, px1, H = 720) { this.v = 0; this.i = 0; this.cx = cx; this.cy = cy; this.cz = cz; this.k = px1; this.H = H; this.held(0); }
  /** h 0…1: 걸린 공의 띠 (HELD) */
  held(h) { this.maxHw = 0.5 * (MAX_WIDTH + (HELD.width - MAX_WIDTH) * h) * this.H; this.near = NEAR_FADE[1] + (HELD.near - NEAR_FADE[1]) * h; }

  /**
   * P 의 점 n 개를 띠로. o = { w 폭(m), px 가장 가는 폭(px), c1, c2(P.m 으로 섞음), a 진하기, solid, edge, pull 카메라 쪽으로 당기는 깊이(m), flat 땅에 눕힘 }
   * P.a 가 0 이하인 점에서 띠가 끊긴다
   */
  strip(n, o) {
    if (n < 2 || this.v + n * 2 > CAP_V || this.i + n * 6 > CAP_I) return;
    const { pos, rgb, aux, idx } = this;
    const c1 = o.c1, c2 = o.c2 || c1, edge = o.edge || 0, pull = o.pull ?? 0.5;
    // 필살의 띠는 여러 겹이 겹친다: 합이 번짐 문턱(1.0)을 넘으면 공까지 하얗게 씻기므로 밝기를 자르고 바닥을 덮는다
    const solid = this.cap ? Math.max(CAP_SOLID, o.solid ?? 0.5) : o.solid ?? 0.5, k1 = this.cap ? dim(c1) : 1, k2 = this.cap ? dim(c2) : 1;
    let prev = -1;
    let sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < n; i++) {
      const al = P.a[i] * (o.a ?? 1);
      if (!(al > 0.003)) { prev = -1; continue; }
      const i0 = i > 0 ? i - 1 : i, i1 = i < n - 1 ? i + 1 : i;
      const tx = P.x[i1] - P.x[i0], ty = P.y[i1] - P.y[i0], tz = P.z[i1] - P.z[i0];
      let vx = this.cx - P.x[i], vy = this.cy - P.y[i], vz = this.cz - P.z[i];
      const d = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
      vx /= d; vy /= d; vz /= d;
      let ax, ay, az;
      if (o.flat) { ax = -tz; ay = 0; az = tx; }
      else { ax = ty * vz - tz * vy; ay = tz * vx - tx * vz; az = tx * vy - ty * vx; }
      const l = Math.sqrt(ax * ax + ay * ay + az * az);
      if (l > 1e-6) { ax /= l; ay /= l; az /= l; if (ax * sx + ay * sy + az * sz < 0 && prev >= 0) { ax = -ax; ay = -ay; az = -az; } sx = ax; sy = ay; sz = az; }
      const pm = this.k / d;                                             // 이 점에서 1 m 의 px
      const hw = Math.min(this.maxHw / pm, 0.5 * Math.max(o.w * P.w[i], (o.px || 0) * Math.min(1, P.w[i]) / pm));
      const near = clamp((d - NEAR_FADE[0]) / (this.near - NEAR_FADE[0]), 0, 1);
      const q = 1 - Math.min(0.5, pull / d);                             // 화면 자리는 그대로, 깊이만 카메라 쪽으로
      const bx = this.cx - vx * d * q, by = this.cy - vy * d * q, bz = this.cz - vz * d * q;
      const mix = P.m[i];
      const w1 = (1 - mix) * k1, w2 = mix * k2, r = c1.r * w1 + c2.r * w2, g = c1.g * w1 + c2.g * w2, b = c1.b * w1 + c2.b * w2;
      const v = this.v;
      for (let s = 0; s < 2; s++) {
        const k = s ? 1 : -1, v3 = (v + s) * 3, v4 = (v + s) * 4;
        pos[v3] = bx + sx * hw * q * k; pos[v3 + 1] = by + sy * hw * q * k; pos[v3 + 2] = bz + sz * hw * q * k;
        rgb[v4] = r; rgb[v4 + 1] = g; rgb[v4 + 2] = b; rgb[v4 + 3] = Math.min(1, al) * near;
        aux[v4] = k; aux[v4 + 1] = hw * pm; aux[v4 + 2] = solid; aux[v4 + 3] = edge;
      }
      this.v += 2;
      if (prev >= 0) {
        const e = this.i;
        idx[e] = prev; idx[e + 1] = prev + 1; idx[e + 2] = v; idx[e + 3] = v; idx[e + 4] = prev + 1; idx[e + 5] = v + 1;
        this.i += 6;
      }
      prev = v;
    }
  }

  end() {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.i);
    this.mesh.visible = this.i > 0;
    if (!this.i) return;
    send(g.attributes.position, this.v * 3); send(g.attributes.aColor, this.v * 4); send(g.attributes.aAux, this.v * 4); send(g.index, this.i);
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); if (this.mesh.parent) this.mesh.parent.remove(this.mesh); }
}

const WHITE = col('#FFFFFF'), CORE = col('#F4F6FA');
const INK = col('#05060C');

/** 흙: 공이 땅을 가르며 양옆으로 넘기는 흙 물결 — 낮게 깔린 공이 어디쯤인지 멀리서도 보인다 */
function furrow(R, o) {
  const dx = Q.lz[0], dz = -Q.lx[0], pale = col('#F2D08A'), dark = col('#7A5534');      // 나아가는 쪽 (옆 방향을 90° 돌린 것)
  for (let j = 0; j < 2; j++) {
    const sg = j ? -1 : 1;
    for (let k = 0; k < 5; k++) {
      const u = k / 4, back = 0.1 + 1.7 * u, side = sg * (0.28 + 0.85 * u) * o.sc;
      P.x[k] = Q.x[0] - dx * back + Q.lx[0] * side; P.z[k] = Q.z[0] - dz * back + Q.lz[0] * side;
      P.y[k] = 0.06 + (0.48 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82)) + 0.08 * Math.sin(o.now * 0.9 + k * 2 + j)) * o.sc;
      P.w[k] = 0.35 + 0.65 * Math.sin(Math.PI * (0.15 + 0.8 * u)); P.a[k] = 1 - u * 0.9; P.m[k] = u;
    }
    R.strip(5, { w: 0.34 * o.sc, px: 4, c1: pale, c2: dark, a: o.k, solid: 1, edge: 0.45, pull: 0.2 });
  }
}
/** 빛: 공 뒤에 뜬 금빛 별 (네 갈래). 옅은 하늘 앞에서 흰 공이 묻히지 않게 짙은 테를 둔 칠한 별이다 */
function headStar(R, o) {
  const x = Q.x[0], y = Q.y[0], z = Q.z[0];
  let vx = R.cx - x, vy = R.cy - y, vz = R.cz - z;
  const d = Math.hypot(vx, vy, vz) || 1; vx /= d; vy /= d; vz /= d;
  const l = Math.hypot(vx, vz) || 1, rx = vz / l, rz = -vx / l;                    // 화면의 오른쪽 (수평)
  const ux = vy * rz, uy = vz * rx - vx * rz, uz = -vy * rx;                       // 화면의 위 = v × r
  // 화면에서 STAR_PX 보다 크지 않게: 골키퍼 앞까지 다가간 화면에서 별이 골키퍼와 골문을 덮지 않고 공의 테로 남는다
  const full = (1.15 + 0.12 * Math.sin(o.now * 0.5)) * o.sc, fit = Math.min(1, (STAR_PX * R.H / 609) / (full * R.k / d));
  const spin = o.now * 0.05, big = full * fit, gold = col('#FF8F0A'), pale = col('#FFC43A');
  for (let j = 0; j < 4; j++) {
    const a = spin + (j * Math.PI) / 4, len = big * (j % 2 ? 0.6 : 1), c = Math.cos(a) * len, s = Math.sin(a) * len;
    for (let k = 0; k < 5; k++) {
      const t = k / 2 - 1;
      P.x[k] = x + (rx * c + ux * s) * t; P.y[k] = y + uy * s * t; P.z[k] = z + (rz * c + uz * s) * t;
      P.w[k] = 1 - Math.abs(t) * 0.96; P.a[k] = 1; P.m[k] = 1 - Math.abs(t);
    }
    R.strip(5, { w: 0.42 * o.sc * fit, px: 6, c1: gold, c2: pale, a: 0.95 * o.k, solid: 1, edge: 0.7, pull: 0.02 });
  }
}

/** 원소의 모양: Q 의 구간(공 → 뒤)을 읽어 띠를 얹는다. o = { c1, c2, sc 공 크기 배율, now 틱, k 전체 진하기, few 낮은 화질 } */
const STRANDS = {
  /** 불: 뒤로 갈수록 위로 솟는 불꽃 혀 셋 */
  tongue(R, o) {
    for (let j = 0; j < (o.few ? 2 : 3); j++) {
      for (let i = 0; i < Q.n; i++) {
        const u = Q.u[i], s = Q.s[i], n = 0.5 + 0.5 * Math.sin(s * 2.3 + j * 2.1 - o.now * 0.28);
        const lat = ((j - 1) * 0.2 + 0.12 * Math.sin(s * 3.1 + j * 2 - o.now * 0.35)) * o.sc;
        P.x[i] = Q.x[i] + Q.lx[i] * lat; P.z[i] = Q.z[i] + Q.lz[i] * lat;
        P.y[i] = Math.max(0.05, Q.y[i] + (0.1 + 1.05 * u * n) * o.sc);
        P.w[i] = (1 - u * 0.8) * (0.45 + 0.55 * n); P.a[i] = Q.h[i] ? 0 : (1 - u) * (0.55 + 0.45 * n); P.m[i] = u;
      }
      R.strip(Q.n, { w: 0.3 * o.sc, px: 3, c1: j === 1 ? col('#FFE27A') : o.c2, c2: o.c1, a: 0.85 * o.k, solid: 0.35, edge: -1 });
    }
  },
  /** 물: 양옆으로 출렁이는 물결 띠 둘 */
  wave(R, o) {
    for (let j = 0; j < 2; j++) {
      const sg = j ? -1 : 1;
      for (let i = 0; i < Q.n; i++) {
        const u = Q.u[i], s = Q.s[i], ph = s * 2.4 - o.now * 0.1;
        const lat = sg * 0.27 * Math.sin(ph) * Math.min(1, u * 8) * o.sc;
        P.x[i] = Q.x[i] + Q.lx[i] * lat; P.z[i] = Q.z[i] + Q.lz[i] * lat; P.y[i] = Math.max(0.06, Q.y[i] + 0.14 * Math.cos(ph) * o.sc);
        P.w[i] = 1 - u * 0.55; P.a[i] = Q.h[i] ? 0 : 1 - u * u; P.m[i] = 0.5 + 0.5 * Math.cos(ph);
      }
      R.strip(Q.n, { w: 0.11 * o.sc, px: 3, c1: o.c1, c2: o.c2, a: 0.95 * o.k, solid: 0.95, edge: 0.35 });
    }
  },
  /** 바람: 길을 감는 나선 줄 셋 */
  helix(R, o) {
    const m = o.few ? 2 : 3;
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < Q.n; i++) {
        const u = Q.u[i], ph = (j / m) * 6.283 + Q.s[i] * 2.2 - o.now * 0.22, r = 0.42 * Math.min(1, 0.25 + u * 6) * o.sc;
        const lat = Math.cos(ph) * r;
        P.x[i] = Q.x[i] + Q.lx[i] * lat; P.z[i] = Q.z[i] + Q.lz[i] * lat; P.y[i] = Math.max(0.05, Q.y[i] + Math.sin(ph) * r);
        P.w[i] = 1 - u * 0.5; P.a[i] = Q.h[i] ? 0 : 1 - u; P.m[i] = 0.5 + 0.5 * Math.sin(ph);
      }
      R.strip(Q.n, { w: 0.09 * o.sc, px: 2.4, c1: o.c1, c2: WHITE, a: 0.95 * o.k, solid: 0.6 });
    }
  },
  /** 땅: 지나간 자리에서 솟았다 가라앉는 흙기둥 */
  pillar(R, o) {
    if (o.head) furrow(R, o);
    let last = -1;
    const gap = o.few ? 2 : 1.25, brown = col('#A9845A'), dark = col('#5A412B');
    for (let i = 0; i < Q.n; i++) {
      const c = Math.floor(Q.s[i] / gap);
      if (c === last || Q.h[i]) continue;
      last = c;
      const age = Q.u[i] * o.len, up = clamp(age / 6, 0, 1) * clamp((o.len * 0.75 - age) / 24, 0, 1);
      if (up <= 0.02) continue;
      const h = (0.55 + 0.75 * hash(c, 3)) * o.sc * up, side = (c % 2 ? 1 : -1) * (0.42 + 0.3 * hash(c, 7));   // 길의 양옆에 번갈아: 공 앞뒤를 가리지 않는다
      const bx = Q.x[i] + Q.lx[i] * side, bz = Q.z[i] + Q.lz[i] * side;
      for (let k = 0; k < 4; k++) { P.x[k] = bx + Q.lx[i] * 0.1 * k * (hash(c, 9) - 0.5); P.y[k] = 0.02 + (h * k) / 3; P.z[k] = bz + Q.lz[i] * 0.1 * k * (hash(c, 9) - 0.5); P.w[k] = 1 - k * 0.27; P.a[k] = 0.95; P.m[k] = k / 3; }
      R.strip(4, { w: 0.38 * o.sc, px: 3, c1: dark, c2: brown, a: o.k, solid: 1, edge: 0.4, pull: 0.1 });
    }
  },
  /** 번개: 5틱마다 방향이 바뀌는 꺾인 줄 둘 */
  kink(R, o) {
    const seed = Math.floor(o.now / 5);
    for (let j = 0; j < 2; j++) {
      let n = 0, last = null;
      for (let i = 0; i < Q.n; i++) {
        const b = Math.floor(Q.t[i] / 5);
        if (b === last && i < Q.n - 1) continue;
        last = b;
        const u = Q.u[i], r = 0.5 * Math.min(1, u * 9) * o.sc, live = u < 0.35 ? seed : 0;   // 공 가까이는 번쩍이며 바뀌고, 뒤는 굳은 채 남는다
        const a = (hash(b + j * 17, live) - 0.5) * 2 * r, y = (hash(b + j * 31, live + 5) - 0.5) * 1.3 * r;
        P.x[n] = Q.x[i] + Q.lx[i] * a; P.z[n] = Q.z[i] + Q.lz[i] * a; P.y[n] = Math.max(0.08, Q.y[i] + y);
        P.w[n] = 1 - u * 0.5; P.a[n] = Q.h[i] ? 0 : 1 - u * u; P.m[n] = 0; n += 1;
      }
      R.strip(n, { w: 0.34 * o.sc, px: 6, c1: j ? o.c2 : o.c1, a: 0.55 * o.k, solid: 0.5, edge: -1 });
      R.strip(n, { w: 0.09 * o.sc, px: 2.6, c1: j ? o.c2 : CORE, a: o.k, solid: 1, edge: 0.3 });
    }
  },
  /** 빛: 길과 나란한 곧은 빛살 */
  rays(R, o) {
    if (o.head) headStar(R, o);
    const off = [[0.36, 0], [-0.36, 0], [0.18, 0.34], [-0.18, 0.34]];
    for (let j = 0; j < (o.few ? 2 : 4); j++) {
      for (let i = 0; i < Q.n; i++) {
        const u = Q.u[i], k = Math.min(1, u * 7) * o.sc;
        P.x[i] = Q.x[i] + Q.lx[i] * off[j][0] * k; P.z[i] = Q.z[i] + Q.lz[i] * off[j][0] * k; P.y[i] = Q.y[i] + off[j][1] * k;
        P.w[i] = 1; P.a[i] = Q.h[i] ? 0 : 1 - u; P.m[i] = u;
      }
      R.strip(Q.n, { w: 0.05 * o.sc, px: 2, c1: o.c2, c2: o.c1, a: 0.9 * o.k, solid: 0.9 });
    }
  },
  /** 어둠: 몸통 둘레의 뭉글한 보랏빛 연기 (몸통보다 먼저 그린다) */
  smoke(R, o) {
    const dark = col('#1A0B2A');
    for (let i = 0; i < Q.n; i++) {
      const u = Q.u[i], s = Q.s[i];
      P.x[i] = Q.x[i]; P.z[i] = Q.z[i]; P.y[i] = Math.max(0.1, Q.y[i] + 0.22 * u * o.sc);
      P.w[i] = (0.75 + 0.7 * u) * (0.85 + 0.25 * Math.sin(s * 3.7 - o.now * 0.06)); P.a[i] = Q.h[i] ? 0 : (1 - u) * 0.95; P.m[i] = 0.25 + 0.3 * Math.sin(s * 1.9);
    }
    R.strip(Q.n, { w: 1.05 * o.sc, px: 10, c1: dark, c2: o.c1, a: 0.72 * o.k, solid: 1, edge: -1 });
  },
  /** 얼음: 길 둘레로 돋는 얼음 가시 */
  shard(R, o) {
    let last = -1;
    const gap = o.few ? 1.1 : 0.6, pale = col('#EAFBFF');
    for (let i = 0; i < Q.n; i++) {
      const c = Math.floor(Q.s[i] / gap);
      if (c === last || Q.h[i]) continue;
      last = c;
      const u = Q.u[i], grow = clamp((u * o.len) / 5, 0, 1), a = hash(c, 1) * 6.283, L = (0.42 + 0.4 * hash(c, 2)) * grow * o.sc;
      const dl = Math.cos(a), dy = Math.sin(a) * 0.9;
      for (let k = 0; k < 3; k++) { const e = [0.05, 0.42, 1][k] * L; P.x[k] = Q.x[i] + Q.lx[i] * dl * e; P.z[k] = Q.z[i] + Q.lz[i] * dl * e; P.y[k] = Math.max(0.04, Q.y[i] + dy * e); P.w[k] = [0.5, 1, 0.02][k]; P.a[k] = 1 - u * u; P.m[k] = k / 2; }
      R.strip(3, { w: 0.17 * o.sc, px: 3, c1: o.c1, c2: pale, a: o.k, solid: 0.9, edge: 0.3 });
    }
  },
  /** 강철: 은빛 선 둘 */
  scratch(R, o) {
    const sv = col('#F2F8FF');
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < Q.n; i++) {
        const u = Q.u[i], lat = (j ? -0.2 : 0.2) * Math.min(1, u * 9) * o.sc;
        P.x[i] = Q.x[i] + Q.lx[i] * lat; P.z[i] = Q.z[i] + Q.lz[i] * lat; P.y[i] = Q.y[i] + 0.05;
        P.w[i] = 1 - u * 0.4; P.a[i] = Q.h[i] ? 0 : 1 - u * u; P.m[i] = 0;
      }
      R.strip(Q.n, { w: 0.07 * o.sc, px: 2.6, c1: sv, a: o.k, solid: 0.95, edge: 0 });
    }
  },
  /** 영혼: 길을 두르는 고리들 (나이 들며 넓어진다). 공 둘레 1 m 안에는 두지 않는다: 고리가 공을 감싸면 공의 테로 보여 공이 묻힌다 */
  rings(R, o) {
    let last = -1;
    const gap = o.few ? 2.4 : 1.3, SEG = 20;
    for (let i = 1; i < Q.n; i++) {
      const c = Math.floor(Q.s[i] / gap);
      if (c === last || Q.h[i]) continue;
      last = c;
      const u = Q.u[i], r = (0.26 + 0.62 * u) * o.sc, far = Math.min(1, Math.max(0, (Math.abs(Q.s[i] - Q.s[0]) - 0.7) / 0.6));
      if (far <= 0) continue;
      for (let k = 0; k <= SEG; k++) { const a = (k / SEG) * 6.2832; P.x[k] = Q.x[i] + Q.lx[i] * Math.cos(a) * r; P.z[k] = Q.z[i] + Q.lz[i] * Math.cos(a) * r; P.y[k] = Q.y[i] + Math.sin(a) * r; P.w[k] = 1; P.a[k] = (1 - u) * far; P.m[k] = hash(c, 4); }
      R.strip(SEG + 1, { w: 0.08 * o.sc, px: 2.2, c1: o.c1, c2: o.c2, a: 0.95 * o.k, solid: 0.6 });
    }
  },
};

// ── 길 ───────────────────────────────────────────────────────────────────────

/** 필살 하나의 번호. 없으면 NaN — 같지 않은 것으로 친다 */
const ridOf = (sp) => (sp && sp.aux && Number.isFinite(sp.aux.rid) ? sp.aux.rid : NaN);

class Path {
  constructor() {
    this.x = new Float32Array(MAXP); this.y = new Float32Array(MAXP); this.z = new Float32Array(MAXP); this.s = new Float32Array(MAXP);
    this.t = new Float64Array(MAXP); this.h = new Uint8Array(MAXP);
    this.used = false;
    this.stars = [];
    this.clear();
  }

  clear() {
    this.n = 0; this.key = null; this.look = null; this.live = false; this.t0 = 0; this.end = -1; this.clash = -1; this.held = -1; this.drop = -1; this.feedTo = -1;
    this.c1 = WHITE; this.c2 = WHITE; this.element = null; this.id = null; this.sc = 1; this.stars.length = 0; this.used = false; this.moved = 0; this.shed = 0; this.trailPx = 0; this.lineA = 0;
    this.pdx = 0; this.pdz = 0;
  }

  push(x, y, z, t, hidden) {
    let s = 0;
    if (this.n > 0) {
      const i = this.n - 1, d = Math.hypot(x - this.x[i], y - this.y[i], z - this.z[i]);
      if (d < 0.012) return;                                      // 멈춘 틱 (히트스톱 · 격돌)
      s = this.s[i] + d;
      if (this.n >= MAXP) return;
    }
    const i = this.n++;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.t[i] = t; this.s[i] = s; this.h[i] = hidden ? 1 : 0;
  }
}

export class FlightPath {
  constructor(ctx) {
    this.ctx = ctx;
    this.rib = new Ribbons();
    this.paths = [new Path(), new Path(), new Path(), new Path(), new Path()];
    this.cur = null;                    // 지금 날아가는 공의 길
    this.match = null;
    this.last = -1;
    this.now = 0;
    this.head = new THREE.Vector3();
    this.headOk = false;
    this.q = 'high';
    this.lowFps = false; this.dimmed = false;
    this.rid = NaN;                     // 마지막으로 길을 그린 필살의 번호 (ball.sp.aux.rid)
    this.ticks = 0;                     // 이번 프레임에 지난 틱 (입자 수)
    this._cam = new THREE.Vector3();
  }

  attach(parent) { if (parent && this.rib.mesh.parent !== parent) parent.add(this.rib.mesh); }

  setQuality(q) { this.q = (q && q.name) || 'high'; }

  reset() {
    for (const p of this.paths) p.clear();
    this.cur = null; this.match = null; this.last = -1; this.ticks = 0; this.headOk = false;
    this.rid = NaN;
    this._bloom();                              // 비행 도중에 끊겨도 낮춘 번짐이 남지 않게
    this.rib.v = 0; this.rib.i = 0; this.rib.end();
  }

  // ── 모으기 ──

  _take() {
    let best = null;
    for (const p of this.paths) { if (!p.used) { best = p; break; } if (p !== this.cur && (!best || p.t0 < best.t0)) best = p; }
    best.clear();
    best.used = true;
    return best;
  }

  _start(key, x, y, z, tick) {
    if (this.cur) this._finish(tick);
    const p = this._take();
    p.key = key; p.look = KICK_LOOK[key]; p.live = true; p.t0 = tick;
    p.push(x, y, z, tick - 1, false);
    this.cur = p;
    this.headOk = false;
    if (p.look.keep > 0) {
      // 화면에 남는 길은 둘까지: 넘으면 가장 오래된 길을 지우기 시작한다
      const kept = this.paths.filter((o) => o.used && o.look && o.look.keep > 0 && o.drop < 0 && o !== p).sort((a, b) => a.t0 - b.t0);
      while (kept.length > PATH_MAX - 1) kept.shift().drop = tick;
    }
    return p;
  }

  /** 지금 길을 끝낸다. at 이 있으면 그 자리까지 잇는다 */
  _finish(tick, at) {
    const p = this.cur;
    if (!p) return null;
    if (at && Number.isFinite(at.x)) p.push(at.x, Number.isFinite(at.y) ? at.y : 0.11, Number.isFinite(at.z) ? at.z : 0, tick, false);
    p.live = false;
    if (p.end < 0) p.end = tick;
    this.cur = null;
    return p;
  }

  onEvent(ev, match) {
    if (this.match && match !== this.match) this.reset();
    this.match = match;
    const t = Number.isFinite(ev.tick) ? ev.tick : match.tick;
    const p = this.cur;
    switch (ev.type) {
      case 'kick': {
        const key = lookKey(ev);
        const n = this._start(key, ev.x, ev.y, ev.z, t), s = isShotLook(key) && match.ball ? match.ball.shot : null;
        if (s && s.ab && s.by === ev.by && AB_LOOK[s.ab]) n.look = AB_LOOK[s.ab];
        else if (!s && laneNow(match, ev.by)) n.look = LANE_LOOK;
        this._colors(n, ev.team, match);
        break;
      }
      case 'flight':
        if (ev.phase === 'start') { if (!(p && p.look.special && p.t0 === t)) this._special(ev, match, t); }
        else if (ev.phase === 'end' && p && p.look.special && p.clash < 0) {
          p.push(ev.x, ev.y, ev.z, t, false);
          p.clash = t;
          this._impact(p, ev.x, ev.y, ev.z, 1);
        }
        break;
      case 'special':
        if (ev.phase === 'release' && (ev.kind === 'shot' || ev.kind === 'ultimate') && !(p && p.look.special) && match.ball && match.ball.sp && Number.isFinite(ev.x)) this._special(ev, match, t);
        break;
      case 'clash':
        if (ev.stage === 'result' && p && p.look.special) {
          p.end = t;
          p.feedTo = ev.result === 'goal' ? t + AFTER_FEED : t;
          if (ev.result !== 'goal') this._finish(t);
        }
        break;
      case 'goal':
        if (p) { if (p.look.special && p.clash < 0) this._impact(p, ev.x, ev.y, ev.z, 1); const e = p.end; this._finish(t, ev); if (e >= 0) p.end = Math.max(e, t); }
        break;
      case 'loose':
        if (p && p.look.special && ev.cause === 'special') { this._impact(p, ev.x, ev.y, ev.z, 0.7); this._finish(t, ev); }
        break;
      case 'ballPost': case 'ballBody': case 'parry':
        if (p && !(p.look.special && p.clash < 0 && match.ball && match.ball.sp)) { this._finish(t, ev); this._bounce(ev, match, t); }
        else if (!p && ev.type === 'parry') this._bounce(ev, match, t);
        break;
      case 'save': case 'catch': case 'ballWall': case 'possession': case 'trap':
        if (p && !p.look.special) this._finish(t, ev.type === 'possession' ? null : ev);
        break;
      case 'phase':
        if (ev.phase === 'kickoff' || ev.phase === 'intro') { this.reset(); this.match = match; }
        break;
      default: break;
    }
  }

  /** 골대 · 몸 · 손에 맞고 튄 공: 짧은 흰 꼬리 */
  _bounce(ev, match, t) {
    const b = match.ball;
    if (!b || b.mode !== 'free' || Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0) < BOUNCE_MIN || !Number.isFinite(ev.x)) return;
    this._colors(this._start('bounce', ev.x, ev.y, ev.z, t), -1, match);
  }

  _special(ev, match, t) {
    const p = this._start('special', ev.x, ev.y, ev.z, t);
    const sp = match.ball && match.ball.sp;
    this.rid = ridOf(sp);
    p.id = ev.id || (sp && sp.id) || null;
    p.element = ev.element || (sp && sp.element) || 'light';
    const c = specialColors(p.id, p.element);
    flightColors(p, col(c.c1), col(c.c2), p.element);
  }

  _colors(p, team, match) {
    const L = p.look;
    const T = team >= 0 && match.teams && match.teams[team] && match.teams[team].colors;
    const light = T ? _tc.set(T.primary || '#FFFFFF').lerp(WHITE, 0.45) : null;
    p.c1 = L.c1 === 'team' ? (light ? light.clone() : WHITE) : col(L.c1);
    p.c2 = L.c2 === 'team' ? p.c1 : col(L.c2);
  }

  /** 상태에서 틱마다의 자리를 모은다. 한 프레임에 여러 틱이 지났으면 지난 두 틱은 정확한 자리, 그 앞은 사이를 채운다 */
  sync(match, alpha, ballPos) {
    if (!match || !match.ball) return;
    if (match !== this.match) { if (this.match) this.reset(); this.match = match; this.last = match.tick; }
    const t = match.tick, k = t - this.last;
    if (k < 0 || k > 60) { const m = this.match; this.reset(); this.match = m; this.last = t; this.now = t; return; }
    this.last = t;
    this.ticks = k;
    this.now = t - 1 + (alpha > 0 ? alpha : 0);
    const b = match.ball;
    // 다시 보기 · 실험실 · resync 뒤: 사건 없이 상태에서 잇는다. 골 뒤에도 sim 은 공에 필살 상태를 남겨 두므로, 이미 그린 그 필살의 길은
    // 다시 열지 않는다 — 쏜 자리에서 골문까지 곧은 줄이 하나 더 그어졌다. 날던 도중에 이어 받으면 지금 자리부터 (지나온 길은 모른다)
    if (match.phase === 'play' && b.sp && b.sp.stage === 'fly' && b.mode === 'special' && !(this.cur && this.cur.look.special) && ridOf(b.sp) !== this.rid) {
      const a = b.sp.t <= 2 && b.sp.p0 && Number.isFinite(b.sp.p0.x) ? b.sp.p0 : { x: b.px, y: b.py, z: b.pz };
      this._special({ id: b.sp.id, element: b.sp.element, x: a.x, y: a.y, z: a.z }, match, t);
    }
    const p = this.cur;
    if (p && p.look.special && p.clash < 0 && b.sp && b.sp.stage === 'clash') p.clash = t;
    // 진짜 격돌에서만: 골대에 맞거나 몸에 막혀 끝난 비행의 길은 그대로 남는다. 물러난 길은 격돌이 끝나도 되살리지 않는다 (카메라가 아직 그 옆이다)
    if (match.clash) for (const o of this.paths) if (o.used && o.held < 0) o.held = t;
    if (ballPos) { this.head.copy(ballPos); this.headOk = !b.hidden; }
    if (!p || k === 0) return;
    if (b.tp && t > p.t0 + 1) { this._finish(t); return; }
    const special = p.look.special;
    if (b.mode !== 'free' && !(special && b.mode === 'special')) { this._finish(t); return; }
    if (special && !b.sp && p.clash < 0 && p.end < 0) { this._finish(t); return; }
    if (special && b.sp) p.sc = clamp(b.scale || 1, 1, 2.4);
    if (p.feedTo >= 0 && t > p.feedTo) { this._finish(t); return; }
    if (p.clash >= 0 && p.end < 0 && t - p.clash > CLASH_WAIT) { this._finish(t); return; }
    const hid = !!b.hidden;
    const from = p.n > 0 ? p.t[p.n - 1] : t - 1;
    if (t - 1 > from && t - 1 >= p.t0) {
      const gap = t - 1 - from;                                   // 그리지 못한 틱 (30 fps 보다 느린 화면)
      if (gap > 1 && gap <= 8) {
        const i = p.n - 1, x0 = p.x[i], y0 = p.y[i], z0 = p.z[i];
        for (let j = 1; j < gap; j++) { const u = j / gap; p.push(x0 + (b.px - x0) * u, y0 + (b.py - y0) * u, z0 + (b.pz - z0) * u, from + j, hid); }
      }
      p.push(b.px, b.py, b.pz, t - 1, hid);
    }
    p.push(b.x, b.y, b.z, t, hid);
    if (special) this._turn(p, t);
    const sp = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);
    if (!special && ((sp < PATH_STOP.speed && t > p.t0 + 6) || t - p.t0 > PATH_STOP.ticks)) this._finish(t);
  }

  /** 지그재그: 크게 꺾인 자리에 별 */
  _turn(p, t) {
    const i = p.n - 1;
    if (i < 2) return;
    let dx = p.x[i] - p.x[i - 1], dz = p.z[i] - p.z[i - 1];
    const l = Math.hypot(dx, dz);
    if (l < 0.05) return;
    dx /= l; dz /= l;
    if (p.pdx || p.pdz) {
      const c = dx * p.pdx + dz * p.pdz;
      if (c < Math.cos(STAR_TURN) && p.stars.length < 6) p.stars.push({ x: p.x[i - 1], y: p.y[i - 1], z: p.z[i - 1], t });
    }
    p.pdx = dx; p.pdz = dz;
  }

  _impact(p, x, y, z, k) {
    const fx = this.ctx.fx;
    if (!fx || !fx.glow || !fx.streak || !fx.rings || !Number.isFinite(x)) return;
    flightImpact(fx, p.element, x, y, z, p.c1, p.c2, k);
  }

  // ── 그리기 ──

  /** 카메라가 자리를 정한 뒤 (Chars.update). H = 화면 높이(CSS px) */
  update(camera, H, lowFps) {
    this.lowFps = !!lowFps;
    this._bloom();
    if (!camera) return;
    camera.getWorldPosition(this._cam);
    const R = this.rib;
    R.begin(this._cam.x, this._cam.y, this._cam.z, pxPerM(1, camera.fov, H), H);
    for (const p of this.paths) if (p.used) this._draw(p, R);
    const F = this.ctx.fx && this.ctx.fx.feel;
    if (F && F.ability) { R.cap = false; R.held(0); F.ability.paint(R, P); }        // 도전 모드 기술의 땅 자국도 이 한 번의 그리기에 얹는다
    R.end();
    this.ticks = 0;
  }

  /** 필살 공이 나는 동안 화면의 번짐을 낮춘다: 발사 · 스침의 빛 더미가 공 위로 번져 공이 사라지지 않게. 첫 FLY_BLOOM.after 틱은 번쩍임 그대로 */
  _bloom() {
    const st = this.ctx.stage, p = this.cur;
    if (!st || typeof st.setBloom !== 'function') return;
    const on = !!(p && p.live && p.look.special && p.clash < 0 && p.end < 0 && this.now - p.t0 >= FLY_BLOOM.after);
    const D = this.ctx.fx && this.ctx.fx.defense, hit = !on && !!(D && D.glare());
    if (on || hit) st.setBloom(on ? FLY_BLOOM.scale : FLY_BLOOM.defense, 0);
    else if (this.dimmed) st.setBloom(1, FLY_BLOOM.back);
    this.dimmed = on || hit;
  }

  _draw(p, R) {
    const L = p.look, now = this.now, wk = this.lowFps ? BALL_LOOK.lowFps : 1;
    R.cap = !!L.special;
    p.lineA = 0; p.trailPx = 0;
    if (p.n < 1) return;
    const after = p.end >= 0 ? now - p.end : -1;
    const keepT = p.end >= 0 ? Math.max(L.keep, L.markKeep) : Infinity;
    const fade = p.drop >= 0 ? clamp(1 - (now - p.drop) / PATH_FADE_OLD, 0, 1) : 1;
    if (fade <= 0 || (after > keepT + 1 && after > L.len)) { if (p !== this.cur) p.clear(); return; }
    // 보이는 점: 그려진 공보다 뒤의 틱만 (꼬리가 공을 앞지르지 않는다)
    let m = p.n;
    while (m > 0 && p.t[m - 1] >= now + (p.live ? 0 : 1)) m -= 1;
    const head = p.live && this.headOk;
    const markOn = this.q !== 'low' && L.mark;
    const hh = p.held >= 0 ? clamp((now - p.held) / HELD.ticks, 0, 1) : 0, hk = 1 - (1 - HELD.line) * hh;
    R.held(hh);
    if (markOn && after <= L.markKeep) this._mark(p, R, m, head, hk * fade * (after < 0 ? 1 : clamp((L.markKeep - after) / 16, 0, 1)));
    if (L.keep > 0 && after <= L.keep) {
      const a = hk * fade * (after < 0 ? 1 : clamp((L.keep - after) / PATH_LINE.fade, 0, 1));
      this._line(p, R, m, head, a, wk);
      p.lineA = a * PATH_LINE.a;
    }
    R.held(0);
    if (after < TRAIL_OUT || !L.special) this._trail(p, R, m, head, L.special && after > 0 ? fade * (1 - after / TRAIL_OUT) : fade, wk);
    for (const s of p.stars) this._star(p, R, s, now, fade);
  }

  /** 찬 점 → 끝의 가는 줄. 어두운 받침 위에 밝은 줄 — 밝은 바닥에서도 보인다 */
  _line(p, R, m, head, a, wk) {
    const sp = p.look.special;
    let n = 0;
    for (let i = 0; i < m; i++) { P.x[n] = p.x[i]; P.y[n] = p.y[i]; P.z[n] = p.z[i]; P.w[n] = 1; P.a[n] = p.h[i] ? 0.25 : 1; P.m[n] = 0; n += 1; }
    if (head) { P.x[n] = this.head.x; P.y[n] = this.head.y; P.z[n] = this.head.z; P.w[n] = 1; P.a[n] = 1; P.m[n] = 0; n += 1; }
    const w = sp ? PATH_LINE.wSpecial : PATH_LINE.w, px = (sp ? PATH_LINE.pxSpecial : PATH_LINE.px) * wk;
    R.strip(n, { w: w * 1.8, px: px + 2.4, c1: INK, a: 0.42 * a, solid: 1, edge: 0, pull: 0.35 });
    R.strip(n, { w, px, c1: sp ? p.c2 : p.look.line ? col(p.look.line) : p.c1, a: PATH_LINE.a * a, solid: 0.9, edge: 0, pull: 0.45 });
  }

  /** 땅 표시. 원소 자국은 FLIGHT_ELEMENT 의 mark */
  _mark(p, R, m, head, a) {
    if (a <= 0) return;
    const kind = p.look.mark, now = this.now;
    const E = kind === 'element' ? flightElement(p.element).mark : null;
    const two = E && E.two ? 2 : 1;
    for (let j = 0; j < two; j++) {
      let n = 0;
      const total = m + (head ? 1 : 0);
      for (let i = 0; i < total; i++) {
        const last = i === m;
        const x = last ? this.head.x : p.x[i], z = last ? this.head.z : p.z[i], s = last ? p.s[m - 1] + 0.1 : p.s[i];
        const i0 = Math.max(0, i - 1), i1 = Math.min(m - 1, i + 1);
        let dx = p.x[i1] - p.x[i0], dz = p.z[i1] - p.z[i0];
        const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
        let off = two > 1 ? (j - 0.5) * E.two : 0;
        if (E && E.jag) off += (hash(i, 11) - 0.5) * 2 * E.jag;
        P.x[n] = x - dz * off; P.z[n] = z + dx * off; P.y[n] = MARK_Y; P.m[n] = 0;
        P.w[n] = E ? 0.7 + 0.5 * hash(i, 13) : 1;
        let al = 1;
        const dash = kind === 'dash' ? DASH : E && E.dash;
        if (dash && (s % (dash[0] + dash[1])) > dash[0]) al = 0;
        if (kind === 'dash') al *= clamp(1 - (now - p.t[Math.min(i, m - 1)]) / (p.look.len + p.look.markKeep), 0, 1);
        P.a[n] = al; n += 1;
      }
      if (E) {
        const c = E.c === 'c1' ? p.c1 : E.c === 'c2' ? p.c2 : col(E.c);
        R.strip(n, { w: E.w * p.sc, px: 2.5, c1: c, a: E.a * a, solid: E.solid, edge: E.w > 0.4 ? -0.8 : 0, pull: 0.06, flat: true });
        if (E.core) R.strip(n, { w: E.w * 0.26 * p.sc, px: 1.6, c1: p.c1, c2: p.c1, a: E.core * a, solid: 0.35, edge: -0.6, pull: 0.08, flat: true });
      } else if (kind === 'shadow') R.strip(n, { w: 0.24, px: 2.5, c1: INK, a: 0.34 * a, solid: 1, edge: -0.6, pull: 0.06, flat: true });
      else if (kind === 'dash') R.strip(n, { w: 0.12, px: 2.4, c1: p.c1, a: 0.75 * a, solid: 0.9, pull: 0.06, flat: true });
      else { R.strip(n, { w: 0.2, px: 3.5, c1: INK, a: 0.3 * a, solid: 1, edge: -0.4, pull: 0.05, flat: true }); R.strip(n, { w: 0.08, px: 1.6, c1: p.c1, a: 0.32 * a, solid: 0.8, pull: 0.07, flat: true }); }
    }
  }

  /** 공 뒤의 꼬리: 공에서 시작해 len 틱 뒤까지 */
  _trail(p, R, m, head, fade, wk) {
    const L = p.look, now = this.now;
    let n = 0;
    const put = (x, y, z, u, s, t, h) => { Q.x[n] = x; Q.y[n] = y; Q.z[n] = z; Q.u[n] = u; Q.s[n] = s; Q.t[n] = t; Q.h[n] = h; n += 1; };
    if (head) put(this.head.x, this.head.y, this.head.z, 0, m > 0 ? p.s[m - 1] + Math.hypot(this.head.x - p.x[m - 1], this.head.y - p.y[m - 1], this.head.z - p.z[m - 1]) : 0, now, 0);
    for (let i = m - 1; i >= 0; i--) {
      const u = (now - p.t[i]) / L.len;
      if (u > 1) break;
      put(p.x[i], p.y[i], p.z[i], Math.max(0, u), p.s[i], p.t[i], p.h[i]);
    }
    Q.n = n;
    if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      let dx = Q.x[i0] - Q.x[i1], dz = Q.z[i0] - Q.z[i1];
      const l = Math.sqrt(dx * dx + dz * dz);
      if (l > 1e-4) { Q.lx[i] = -dz / l; Q.lz[i] = dx / l; } else { Q.lx[i] = i ? Q.lx[i - 1] : 0; Q.lz[i] = i ? Q.lz[i - 1] : 1; }
    }
    const d0 = Math.hypot(Q.x[0] - this._cam.x, Q.y[0] - this._cam.y, Q.z[0] - this._cam.z);
    p.trailPx = Math.max(L.w * p.sc * wk * (R.k / d0), L.px * wk);
    const body = (w, px, c1, c2, a, solid, edge, pow, from = 0) => {
      for (let i = 0; i < n; i++) {
        const u = Q.u[i];
        const o = L.wob ? Math.sin((Q.s[i] * Math.PI * 2) / L.wave) * L.wob * Math.min(1, u * 5) : 0;      // 춤추는 무회전: 길이 옆으로 떤다 (공 바로 뒤는 공에 붙는다)
        P.x[i] = Q.x[i] + Q.lx[i] * o; P.y[i] = Q.y[i]; P.z[i] = Q.z[i] + Q.lz[i] * o; P.m[i] = u;
        P.w[i] = Math.pow(1 - u, pow) * (from > 0 ? Math.min(1, 0.35 + u / from) : 1);
        P.a[i] = Q.h[i] ? 0 : Math.pow(1 - u, 0.7) * (L.special ? HEAD_GAP.at + (1 - HEAD_GAP.at) * Math.min(1, Math.abs(Q.s[i] - Q.s[0]) / HEAD_GAP.m) : 1);
      }
      R.strip(n, { w: w * wk, px: px * wk, c1, c2, a: a * fade, solid, edge, pull: 0.55 });
    };
    if (!L.special) {
      if (L.lead) {
        // 퍼펙트: 공 뒤를 따르는 금빛 붓 획 — 공 바로 뒤에서 부풀었다가 뒤로 가늘어진다
        body(L.w * 2.1, L.px * 2.2, p.c1, p.c1, 0.42, 0.2, -1, 0.6);
        body(L.w, L.px, p.c1, p.c1, L.a, 0.92, 0.55, 0.75, 0.05);
        body(L.w * 0.42, 2.2, p.c2, p.c1, 0.95, 0.8, 0, 0.6);
      } else body(L.w, L.px, p.c1, p.c2, L.a, L.px ? 0.82 : 0.4, L.px ? 0.4 : 0, 0.55);
      return;
    }
    const h = p.clash >= 0 ? clamp((now - p.clash) / HELD.ticks, 0, 1) : 0, hb = 1 - (1 - HELD.a) * h;
    R.held(h);
    const E = flightElement(p.element);
    const o = { c1: p.c1, c2: p.c2, sc: p.sc * wk, now, k: fade * (1 - (1 - HELD.strand) * h), few: this.q === 'low', len: L.len, head: head && p.clash < 0 && !Q.h[0] };
    if (E.strand === 'smoke') STRANDS.smoke(R, o);
    // 흰 심은 바닥을 다 덮는다(solid 1): 빛을 더하면 번짐 문턱(1.0)을 넘어 띠도 공도 흰 덩어리가 된다
    body(L.w * p.sc, L.px, p.c1, p.c1, 0.95 * hb, Math.max(0.7, E.solid), -0.35, 0.5);
    body(L.core * p.sc, 3, CORE, p.c2, 0.95 * hb, 1, 0, 0.8);
    if (E.strand !== 'smoke') STRANDS[E.strand](R, o);
    R.held(0);
    this._shed(p, n);
  }

  /** 떨어지는 입자: 화질마다 정한 수가 늘 화면에 남게 (수명으로 나눠 틱마다) */
  _shed(p, n) {
    const fx = this.ctx.fx;
    if (!fx || !fx.glow || !fx.dust || !this.ticks || n < 2) return;
    const S = flightElement(p.element).shed;
    const rate = (SHED_BUDGET[this.q] || SHED_BUDGET.high) / (S.life * 60);
    if (p.clash >= 0) { p.shed = 0; return; }          // 만났다: 멈춘 세계에 뜬 알갱이는 공처럼 보인다
    p.shed += this.ticks * rate * (p.live ? 1 : 0.35);
    let guard = 24;
    while (p.shed >= 1 && guard-- > 0) {
      p.shed -= 1;
      const i = Math.min(n - 1, 1 + Math.floor(Math.pow(Math.random(), 1.6) * (n - 1)));
      if (!Q.h[i]) flightShed(fx, p.element, Q.x[i], Q.y[i], Q.z[i], p.c1, p.c2, Math.min(1.6, p.sc), Q.lx[i], Q.lz[i]);
    }
    if (p.shed > 2) p.shed = 2;
  }

  _star(p, R, s, now, fade) {
    const u = (now - s.t) / STAR_TICKS;
    if (u < 0 || u >= 1) return;
    const r = (0.85 - 0.45 * u) * p.sc, a = (1 - u) * fade;
    for (let j = 0; j < 4; j++) {
      const an = (j / 4) * Math.PI, len = j % 2 ? r * 0.55 : r, cx = Math.cos(an) * len, cy = Math.sin(an) * len;
      // 카메라의 오른쪽 · 위로 놓는다
      const ux = this._cam.x - s.x, uz = this._cam.z - s.z, l = Math.hypot(ux, uz) || 1;
      for (let k = 0; k < 3; k++) { const e = k - 1; P.x[k] = s.x + (uz / l) * cx * e; P.y[k] = s.y + cy * e; P.z[k] = s.z - (ux / l) * cx * e; P.w[k] = k === 1 ? 1 : 0.02; P.a[k] = 1; P.m[k] = 0; }
      R.strip(3, { w: 0.2 * p.sc, px: 4, c1: j % 2 ? p.c1 : WHITE, a, solid: 0.6, edge: 0, pull: 0.7 });
    }
  }

  /** 검사(flight.mjs)와 실험실이 읽는 지금 모습 */
  info() {
    return this.paths.filter((p) => p.used).map((p) => ({ key: p.key, live: p.live, t0: p.t0, end: p.end, clash: p.clash, n: p.n, line: p.lineA, trailPx: p.trailPx, element: p.element, stars: p.stars.length }));
  }

  /** 길을 남기는 슛이 지금 날아가는가 (공을 이펙트 위에 그릴 때) */
  get shotLive() { return !!(this.cur && this.cur.live && isShotLook(this.cur.key)); }

  dispose() { this.rib.dispose(); }
}

const _tc = new THREE.Color();
const DASH = [0.55, 0.4];

// ── 크로스의 낙하지점 (chars/markers.js 가 붙이고 부른다) ─────────────────────

/** 크로스의 낙하지점 고리 (2.9): 팀 색, 찬 틱의 r0 에서 도착의 r1 로 줄어든다 */
const CROSS_RING = Object.freeze({ r0: 0.9, r1: 0.35, width: 0.12, minPx: 3, keep: 10 });

/** 크로스의 낙하지점 (crossAim): 어두운 받침 위의 팀 색 고리 + 가운데 점. 찬 틱의 반지름 r0 에서 닿는 틱의 r1 로 줄어든다. 그리는 것은 발밑 고리들의 묶음 (chars/markers.js 의 _draw) */
export class CrossMark {
  constructor() {
    this.group = { position: new THREE.Vector3(), visible: false };
    this.on = false; this.t = 0; this.len = 1; this.to = -1; this.out = -1;
    this.color = new THREE.Color(1, 1, 1); this.ink = new THREE.Color(0x0b0d14); this.white = new THREE.Color(1, 1, 1);
    this.r = 0; this.k = 0; this.a = 0;
  }

  start(ev, color) {
    this.on = true; this.t = 0; this.len = Math.max(1, ev.ticks || 1); this.to = ev.to ?? -1; this.out = -1;
    this.group.position.set(ev.x, 0, ev.z);
    this.color.set(color);
  }

  /** 누가 공에 닿았다 · 공이 떨어졌다 → 짧게 사라진다 */
  stop() { if (this.on && this.out < 0) this.out = 0; }

  clear() { this.on = false; this.to = -1; this.group.visible = false; }

  /** wt = 지난 세계 틱(고리), rt = 지난 실제 틱(사라짐) */
  sync(wt, rt) {
    if (!this.on) return;
    this.t += wt;
    if (this.out < 0 && this.t > this.len) this.out = 0;
    else if (this.out >= 0) this.out += rt;
    if (this.out > CROSS_RING.keep) { this.clear(); return; }
    const k = Math.min(1, this.t / this.len), a = this.out < 0 ? 1 : 1 - this.out / CROSS_RING.keep;
    const r = CROSS_RING.r0 + (CROSS_RING.r1 - CROSS_RING.r0) * k;
    this.group.visible = true;
    this.r = r; this.k = k; this.a = a;
  }

  /** 겹 pass(1 받침 · 2 고리 · 3 가운데 점)를 묶음 A 에 담는다 */
  draw(A, pass) {
    if (!this.on || !this.group.visible) return;
    const { x, z } = this.group.position, r = this.r, a = this.a, T = Math.PI * 2;
    if (pass === 1) { A.arc(x, 0.02, z, 0, 0.9 * r, 0, T, this.color, 0.24 * a); A.arc(x, 0.022, z, 0.76 * r, 1.12 * r, 0, T, this.ink, 0.5 * a); }
    else if (pass === 2) { A.arc(x, 0.026, z, 0.82 * r, 1.06 * r, 0, T, this.color, a * (0.8 + 0.2 * this.k)); A.arc(x, 0.027, z, 0.9 * CROSS_RING.r1, CROSS_RING.r1, 0, T, this.white, 0.9 * a); }      // 닿을 때의 크기 — 큰 고리가 여기로 모인다
    else A.arc(x, 0.028, z, 0, 0.1, 0, T, this.white, 0.95 * a);
  }

  dispose() { this.clear(); }
}
