// src/gfx/fx/impacts.js — BRIEF 5.1 의 임팩트 다섯 (ARCHITECTURE 20.9절, 3박자). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// special{release} (세이브는 clash{result}) 에 타격감 다리의 공통 몫 위에 ev.impact 의 연출 하나를 덧얹는다.
// 숫자는 모두 IMPACT_SPEC 표에 있다(20.9절의 첫 값 — 눈 검토로 고친다). 다섯 모두 원소 열 가지와 곱해진다:
// 색 c1 · c2 = special.fx.color · color2 (없으면 원소 색), 입자 모양 = fx.motif 의 낱말(elements.js 의 motifOf).
// 모두 frame.dt(실제 시간)로 흐른다 — 전체 히트스톱 동안 터져야 하기 때문이다.

import { BALANCE, getSpecial } from '../../data/index.js';
import { SHAPE } from './particles.js';
import {
  TICK, col, rnd, hasDir, brush, scatter, orb, motifOf, motifParticles, elementExtras, DEBRIS_COLOR,
} from './elements.js';
import { vRing, dustPillars } from './shock.js';
import { flipImpact } from './flipbook.js';

/** 공통 히트스톱의 실제 길이 (초) — freeze 의 흑백 · 미룬 흔들림 */
export const RELEASE_STOP = (BALANCE.feel.classes.special_release.hitStop || 12) * TICK;
// 공통 흔들림은 타격감 다리(feel.js)가 건다 (화면 px). 임팩트는 그 위에 조금 더 길거나 묵직한 흔들림만 얹는다
const COMMON_PX = BALANCE.feel.classes.special_release.shakePx || 16;

export const IMPACT_SPEC = Object.freeze({
  flash: {
    // 발사 (PLAY3 2.7): 8틱 안에 끝나고 공과 발에만 — 막 떠난 공이 빛에 묻히지 않게 (전에는 반지름 1.2 m · 15틱 · 화면 섬광 .22)
    core: { r: 0.45, sec: 0.07 },
    rays: { n: 10, len: 2.6, sec: 0.12 },
    sparks: { n: 24, v: [6, 10], sec: 0.3 },
    screen: { a1: 0.12, f1: 2, a2: 0, f2: 1 },   // F-27: 전체 화면 섬광 상한 .6, 흰색은 궁극기만
    bloom: { scale: 1.05, sec: 0.06 },
  },
  shock: {
    ground: { r: 7, sec: 0.35 },
    vertical: { r: 4, sec: 0.25 },
    pillars: { n: 24, h: 1.5 },
    shake: { addPx: 2, sec: 0.5 },                // 화면 px (공통 16 px 위에)
    fov: { deg: -4, inSec: 0.1, outSec: 0.3 },
  },
  crack: {
    cracks: { n: 8, len: [3, 5], fan: 2.2 },
    debris: { n: 24, vy: [4, 7] },
    glow: { sec: 0.6 },
    shake: { addPx: 2, sec: 0.6, freq: 0.5 },
    judder: { sec: 0.25 },
  },
  burst: {
    motif: { n: 80, v: [6, 12], sec: 0.7 },
    core: { r: 0.7, sec: 0.12 },
    smoke: { sec: 1.0, n: 28, r: 4 },
    flash: { a: 0.22, f: 2 },
    speed: { sec: 0.3 },
  },
  freeze: {
    stroke: { sec: 0.6, way: 0.2 },               // way = 필살 슛의 발사: 정지와 함께 걷힌다 (화면을 가로지른 획이 막 떠난 공을 덮었다)
    sweep: { sec: 0.2 },
    letterbox: { sec: 0.4 },
    lowPlate: 0.6,
    ring: { r: 14, sec: 0.25 },
  },
});

export const IMPACTS = Object.freeze(Object.keys(IMPACT_SPEC));

function spOf(o) {
  if (!o.specialId) return null;
  try { return getSpecial(o.specialId); } catch { return null; }
}

/** flash 섬광: 흰 → c1 빛 덩이 + 빛살 12 + c2 불티 60 · 화면 흰 6f → c1 6f · 블룸 ×2 */
function impFlash(fx, x, y, z, o) {
  const S = IMPACT_SPEC.flash;
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  orb(fx, x, y, z, '#FFFFFF', 1.5, S.core.sec, 0.3, S.core.r * 2);
  orb(fx, x, y, z, c1, 1.25, S.core.sec * 2.5, S.core.r * 1.2, S.core.r * 1.6);
  for (let i = 0, n = Math.max(6, fx.n(S.rays.n)); i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.08, 0.08);
    fx.streak.emit(x, y, z, Math.cos(a), rnd(-0.35, 0.35), Math.sin(a), S.rays.len, 0.09, S.rays.len / S.rays.sec * 0.6, S.rays.sec, col(i % 2 ? c1 : '#FFFFFF'), 1.2);
  }
  const mt = motifOf(spOf(o), o.element);
  brush(fx.glow, c2, 1.25, S.sparks.sec, 0.16 * mt.s, 0.04, mt.shape === SHAPE.ring ? SHAPE.star : mt.shape, 2, -6, false);
  scatter(fx.glow, fx.n(S.sparks.n), x, y, z, S.sparks.v[0], S.sparks.v[1], o, 1);
  fx.screenFlashSeq(o.ev && o.ev.ultimate ? '#FFFFFF' : c1, S.screen.a1, S.screen.f1, c1, S.screen.a2, S.screen.f2);
  fx.bloom(S.bloom.scale, S.bloom.sec);
  flipImpact(fx, 'flash', x, y, z, o);
}

/** shock 충격파: 땅 고리 0 → 7 m + d 를 보는 세로 고리 0 → 4 m + 먼지 기둥 24 · 흔들림 +0.2 · 시야각 −4° */
function impShock(fx, x, y, z, o) {
  const S = IMPACT_SPEC.shock;
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  fx.rings.emit(x, 0.05, z, 0.1, S.ground.r, S.ground.sec, col(c1), 1);
  fx.rings.emit(x, 0.06, z, 0.1, S.ground.r * 0.8, S.ground.sec * 1.3, col(c2), 0.6);
  vRing(fx, x, y, z, 0.1, S.vertical.r, S.vertical.sec, c1, o, 1);
  dustPillars(fx, x, z, S.pillars.n, 1.2, S.ground.r * 0.5, fx.dustHex, o);
  brush(fx.dust, fx.dustHex, 1, 0.6, 0.3, 0.7, SHAPE.dot, 1, 0, false, true, 0.5);
  for (let i = 0, n = fx.n(S.pillars.n / 2); i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = rnd(1.5, 3.5);
    fx.dust.emit(x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, 0, S.pillars.h * 2.4, 0);
  }
  motifParticles(fx, x, y, z, 20, o, 3, 7, 0.4, spOf(o));
  fx.shake(COMMON_PX + S.shake.addPx, S.shake.sec, x, y, z);
  fx.fovKick(S.fov.deg, S.fov.inSec, S.fov.outSec);
  flipImpact(fx, 'shock', x, y, z, o);
}

/** crack 땅 갈라짐: d 쪽으로 부채꼴 금 8갈래(바닥 자국) + 원소 재질 파편 24 + 금 틈의 c1 발광 · 묵직한 흔들림 */
function impCrack(fx, x, y, z, o) {
  const S = IMPACT_SPEC.crack;
  const c1 = o.color || '#FFFFFF';
  const base = hasDir(o) ? Math.atan2(o.dz, o.dx) : Math.random() * Math.PI * 2;
  const n = S.cracks.n;
  for (let i = 0; i < n; i++) {
    const a = base + (i / (n - 1) - 0.5) * S.cracks.fan + rnd(-0.08, 0.08), len = rnd(S.cracks.len[0], S.cracks.len[1]);
    fx.decals.addCrack(x, z, a, len, '#1A120C');
    fx.streak.emit(x, 0.05, z, Math.cos(a), 0, Math.sin(a), len, 0.12, 0.01, S.glow.sec, col(c1), 1);
  }
  const mt = motifOf(spOf(o), o.element);
  const dc = DEBRIS_COLOR[o.element] || '#6E5A48';
  brush(fx.dust, dc, 1, 1.0, 0.24 * mt.s, 0.1, SHAPE.shard, 0.4, -14, false, true, 0.95);
  for (let i = 0, k = fx.n(S.debris.n); i < k; i++) {
    const a = base + rnd(-S.cracks.fan / 2, S.cracks.fan / 2), r = rnd(0.5, 3);
    fx.dust.emit(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, rnd(-1.5, 1.5), rnd(S.debris.vy[0], S.debris.vy[1]), rnd(-1.5, 1.5));
  }
  orb(fx, x, 0.3, z, c1, 1, S.glow.sec, 1.5, 3, false);
  elementExtras(fx, x, 0.5, z, 16, o, 0.5);
  fx.shake(COMMON_PX + S.shake.addPx, S.shake.sec, x, y, z, S.shake.freq);
  fx.screen.judder(S.judder.sec);
  flipImpact(fx, 'crack', x, y, z, o);
}

/** burst 원소 폭발: 무늬 입자 80 (초속 6–12) + c2 핵 + 어두운 c1 연기 고리 · c1 번쩍임 · 집중선 0.3초 */
function impBurst(fx, x, y, z, o) {
  const S = IMPACT_SPEC.burst;
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  motifParticles(fx, x, y, z, S.motif.n, o, S.motif.v[0], S.motif.v[1], S.motif.sec, spOf(o));
  elementExtras(fx, x, y, z, 30, o, S.motif.sec);
  orb(fx, x, y, z, c2, 1.4, S.core.sec, S.core.r * 2.2, S.core.r * 1.2);
  const dark = col(c1).clone().multiplyScalar(0.3);
  brush(fx.dust, dark, 1, S.smoke.sec, 0.6, 1.6, SHAPE.dot, 2.2, 0.8, false, true, 0.55);
  for (let i = 0, n = fx.n(S.smoke.n); i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    fx.dust.emit(x + Math.cos(a) * 0.4, y, z + Math.sin(a) * 0.4, Math.cos(a) * S.smoke.r, rnd(-0.3, 0.3), Math.sin(a) * S.smoke.r);
  }
  fx.screenFlash(c1, S.flash.a, S.flash.f);
  const at = fx.toScreen(x, y, z);
  const st = fx.ctx.stage;
  const w = st && st.size ? st.size.w : 1280, h = st && st.size ? st.size.h : 720;
  fx.speedLines(true, { color: c1, x: at.x / w, y: at.y / h });
  fx.later(S.speed.sec, () => fx.speedLines(false));
  flipImpact(fx, 'burst', x, y, z, o);
}

/** freeze 정지 화면: 히트스톱 동안 흑백(낮은 품질은 회색 판) + 시전자 · 공 림라이트 + c1 붓 획 · 검은 띠 · 끝에 색 쓸기와 고리 */
function impFreeze(fx, x, y, z, o) {
  const S = IMPACT_SPEC.freeze;
  const c1 = o.color || '#FFFFFF';
  const stage = fx.ctx.stage;
  const q = fx.ctx.quality || {};
  const usePost = !!(q.post && q.post.grade) && stage && typeof stage.setGrade === 'function';
  // 계약과 다름: 20.9절은 시전자 · 공 · 원소 이펙트를 마스크로 빼고 흑백으로 한다. 기본판은 후처리 채도 0 을 화면 전체에 걸고
  //   시전자와 공에 원소 색 림라이트(chars.flash)를 올려 색을 남긴다 — 마스크 층은 고품질 다듬기의 몫.
  if (usePost) stage.setGrade({ saturation: 0.04, vignette: 0.45 }, 0);
  else fx.screen.plate(RELEASE_STOP, S.lowPlate);
  const chars = fx.ctx.chars;
  const frames = Math.round(RELEASE_STOP / TICK) + 2;
  if (chars && typeof chars.flash === 'function') {
    if (o.by >= 0) chars.flash(o.by, c1, 0.75, frames);
    chars.flash('ball', c1, 0.9, frames);
  }
  const way = !!(fx.ctx.camera && fx.ctx.camera.way);
  const casterAt = o.by >= 0 && o.match && o.match.players && o.match.players[o.by] ? o.match.players[o.by] : null;
  fx.screen.stroke(c1, fx.toScreen(casterAt ? casterAt.x : x, casterAt ? 1.2 : y, casterAt ? casterAt.z : z), way ? S.stroke.way : S.stroke.sec);
  fx.letterbox(true, 0.12);
  fx.later(way ? S.stroke.way : S.letterbox.sec, () => fx.letterbox(false, 0.2));
  const fo = { element: o.element, color: c1, scale: o.scale };   // o 는 다시 쓰이는 묶음이라 플립북 몫은 지금 떠 둔다
  fx.later(RELEASE_STOP, () => {
    if (usePost) stage.setGrade({}, S.sweep.sec);
    fx.screen.sweep(c1, S.sweep.sec);
    fx.rings.emit(x, 0.05, z, 0.2, S.ring.r, S.ring.sec, col(c1), 1);
    vRing(fx, x, y, z, 0.2, 3, S.ring.sec, c1, o, 1);
    motifParticles(fx, x, y, z, 30, o, 6, 12, 0.45, spOf(o));
    flipImpact(fx, 'freeze', x, y, z, fo);
  });
}

/** 이름 → 함수 (Fx 의 프리셋 표에 imp_<impact> 로 들어간다) */
export const IMPACT_PRESETS = Object.freeze({
  imp_flash: impFlash,
  imp_shock: impShock,
  imp_crack: impCrack,
  imp_burst: impBurst,
  imp_freeze: impFreeze,
});

/** 임팩트의 기준점: 슛 · 궁극기는 사건의 P(공), 돌파는 시전자 자리 (20.9절).
 *  수비 필살기와 특수 세이브는 여기를 지나지 않는다 — 맞은 상대에게 그리는 defensefx.js 의 몫 (PLAY3_SPEC 2.8) */
export function impactPoint(ev, m, out) {
  const p = m && m.players && ev.by >= 0 ? m.players[ev.by] : null;
  if (ev.kind === 'dribble' && p) { out.x = p.x; out.y = 1.0; out.z = p.z; return out; }
  out.x = ev.x ?? (p ? p.x : 0); out.y = Math.max(0.3, ev.y ?? 1); out.z = ev.z ?? (p ? p.z : 0);
  return out;
}
