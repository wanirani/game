// src/gfx/fx/feel.js — 타격감 다리 (ARCHITECTURE 12.4 · 9.9절, GDD 13장).
// cls 가 붙은 사건마다 BALANCE.feel.classes[cls] 를 읽어 흔들림 · 번쩍임 · 진동 · 불꽃 · 의성어를 한 묶음으로 낸다.
// 히트스톱 · 슬로모션은 시뮬레이션이 이미 걸었고(아무것도 하지 않는다), 소리는 audio 가 같은 사건에서 스스로 낸다.
// 같은 틱에 같은 cls 가 여러 사건에 붙으면 화면 전체의 반응(흔들림 · 화면 번쩍임 · 진동 · 의성어)은 한 번만, 대상별 반응은 각각.

import { BALANCE, elementInfo, getSpecial } from '../../data/index.js';

const FEEL = BALANCE.feel;
const CLASSES = FEEL.classes;
const SPARK = FEEL.spark;
const WHITE = '#FFFFFF';

/** 의성어 순위: feel.popupFrom 의 순위부터 뜬다. 여기 없는 등급은 의성어가 없다 */
export const ONO_RANK = Object.freeze({
  light: 1, medium: 2, heavy: 3, counter: 4, kick_perfect: 3, post: 3,
  special_hit: 5, special_release: 5, clash: 6,
});

/** 등급 → 불꽃 묶음 (Fx 의 프리셋 이름). 9.9절의 24 등급을 모두 덮는다 */
export const FEEL_FX = Object.freeze({
  light: 'hit_light',
  medium: 'hit_medium',
  heavy: 'hit_heavy',
  counter: 'hit_counter',
  special_hit: 'hit_special',
  kick_pass: 'kick_soft',
  kick_shot: 'kick_hard',
  kick_perfect: 'kick_perfect',
  volley: 'kick_volley',
  header: 'header',
  trap: 'trap',
  steal: 'steal',
  body_block: 'block',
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
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 표의 값: 숫자 그대로, [a, b] 는 mag 로 보간 (kick_shot 처럼 범위로 적힌 칸 — balance.js 의 주석) */
export function feelValue(v, mag, isRange) {
  if (Array.isArray(v)) return isRange && v.length === 2 ? v[0] + (v[1] - v[0]) * mag : v;
  return typeof v === 'number' ? v : 0;
}

/** 범위 표기를 쓰는 등급인가 — hitStop 이 배열이면 그 등급의 두 칸짜리 배열은 모두 범위다 */
const isRangeClass = (c) => Array.isArray(c.hitStop);

/** 필살기의 색: special.fx.color 가 먼저, 없으면 원소 색 (12.4절) */
export function specialColors(specialId, element) {
  let sp = null;
  if (specialId) { try { sp = getSpecial(specialId); } catch { sp = null; } }
  const el = element || (sp && sp.element) || null;
  let info = null;
  if (el) { try { info = elementInfo(el); } catch { info = null; } }
  const c1 = (sp && sp.fx && sp.fx.color) || (info && info.primary) || WHITE;
  const c2 = (sp && sp.fx && sp.fx.color2) || (info && info.secondary) || WHITE;
  return { c1, c2, element: el, sp };
}

/** 사건에 낀 선수들 (진동 판단용) */
function involved(ev) {
  const ids = [ev.attacker, ev.victim, ev.by, ev.gk, ev.shooter, ev.scorer, ev.against];
  if (Array.isArray(ev.victims)) for (const v of ev.victims) ids.push(v);
  return ids;
}

function humanInvolved(ev, match) {
  if (!match || !match.players) return false;
  for (const id of involved(ev)) {
    if (typeof id === 'number' && id >= 0 && match.players[id] && match.players[id].ctrl >= 0) return true;
  }
  return false;
}

/** 번쩍임의 색 (12.4절의 표) */
function flashColor(cls, flash, ev, match, colors) {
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
  const lastTick = Object.create(null);     // cls → 마지막으로 화면 전체 반응을 낸 틱
  const at = { x: 0, y: 0, z: 0 };
  const popRank = ONO_RANK[FEEL.popupFrom] ?? 3;

  function shakeScale() {
    const s = ctx.settings && ctx.settings.shakeScale;
    return typeof s === 'number' && Number.isFinite(s) ? Math.min(1.5, Math.max(0, s)) : 1;   // 설정의 범위 0–1.5 (11.4절)
  }

  function onEvent(ev, match) {
    const cls = ev && ev.cls;
    const c = cls && CLASSES[cls];
    if (!c) return;
    if (ev.type === 'hazard' && ev.stage !== 'hit') return;
    if (ev.type === 'hit' && ev.source === 'hazard') return;
    const p = where(ev, match, at);
    if (!p) return;
    const range = isRangeClass(c);
    const mag = typeof ev.mag === 'number' ? clamp01(ev.mag) : 1;
    const first = lastTick[cls] !== ev.tick;
    lastTick[cls] = ev.tick;
    const isSpecial = cls === 'special_hit' || cls === 'special_release' || cls === 'clash';
    const colors = isSpecial ? specialColors(ev.specialId || ev.id || ev.shotId, ev.element) : null;

    // 흔들림 — 화면 전체 반응. 'freeze' 임팩트는 멈춘 화면이 떨리지 않게 Fx 가 히트스톱 뒤로 미룬다 (20.9절)
    const amp = feelValue(c.shake, mag, range) * shakeScale();
    if (first && amp > 0 && ctx.camera) {
      if (cls === 'special_release' && ev.impact === 'freeze') fx.deferShake(amp, c.shakeSec, p);
      else ctx.camera.shake(amp, c.shakeSec, p);
    }

    // 번쩍임
    const fl = c.flash;
    if (fl) {
      const color = flashColor(cls, fl, ev, match, colors);
      if (fl.target === 'screen') { if (first) fx.flash(color, fl.alpha, fl.frames); }
      else if (fl.target === 'ball') { if (ctx.chars) ctx.chars.flash('ball', color, fl.alpha, fl.frames); }
      else if (fl.target === 'victim' && ctx.chars) {
        if (Array.isArray(ev.victims)) { for (const v of ev.victims) ctx.chars.flash(v, color, fl.alpha, fl.frames); }
        else if (typeof ev.victim === 'number' && ev.victim >= 0) ctx.chars.flash(ev.victim, color, fl.alpha, fl.frames);
      }
    }

    // 진동 — 사람이 조종하는 선수가 낀 일이거나 전체 등급일 때. 키보드에는 진동이 없다
    const hap = feelValue(c.haptic, mag, range);
    const device = ctx.input && ctx.input.lastDevice;
    if (first && hap && (device === 'pad' || device === 'touch') && (c.scope === 'global' || humanInvolved(ev, match))) {
      ctx.input.rumble(Array.isArray(hap) ? hap : Math.round(hap), c.scope === 'global');
    }

    // 불꽃 · 먼지 · 고리 — 대상별
    const name = FEEL_FX[cls];
    if (name) {
      const o = fx.opts();
      o.scale = sparkScale(cls, mag);
      o.mag = mag;
      setDir(o, ev);
      o.cls = cls;
      o.ev = ev;
      o.match = match;
      if (colors) { o.color = colors.c1; o.color2 = colors.c2; o.element = colors.element; }
      else if (cls === 'goal' || cls === 'steal') o.color = flashColor(cls, { color: 'team' }, ev, match, null);
      fx.burst(name, p.x, p.y, p.z, o);
    }

    // 붓글씨 의성어
    const rank = ONO_RANK[cls];
    if (first && rank !== undefined && rank >= popRank && ctx.ui && typeof ctx.ui.t === 'function') {
      const key = 'ono.' + cls;
      const text = ctx.ui.t(key);
      if (text && text !== key) fx.onomatopoeia(text, { x: p.x, y: p.y + 0.6, z: p.z }, { color: colors ? colors.c1 : null, scale: rank >= 5 ? 1.3 : 1 });
    }
  }

  return { onEvent, reset() { for (const k in lastTick) delete lastTick[k]; } };
}

function sparkScale(cls, mag) {
  switch (cls) {
    case 'light': return SPARK.light;
    case 'medium': return SPARK.medium;
    case 'heavy': return SPARK.heavy;
    case 'counter': return SPARK.heavy * 1.15;
    case 'special_hit': case 'special_release': case 'clash': return SPARK.special;
    case 'kick_shot': return 0.5 + 0.7 * mag;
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
