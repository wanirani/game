// src/gfx/quality.js — 품질 단계 표와 자동 조절 (ARCHITECTURE 17.1절). 담당 gfx-stage.
// 표는 데이터, 판단은 작은 순수 함수. three 객체는 detectTier 가 GPU 이름을 읽을 때만 만진다.

import { BALANCE } from '../data/index.js';
import { hashSeed } from '../core/rng.js';

export const TIERS = ['low', 'mid', 'high', 'ultra'];

const PS = BALANCE.fx.particleScale;

/** 17.1절의 표. pixelRatio 는 dpr 의 상한(cap)이고 resolveQuality 가 min(dpr, cap) 로 푼다. */
export const QUALITY = Object.freeze({
  low: Object.freeze({
    pixelRatioCap: 1.0, shadows: false, shadowMapSize: 0, shadowType: 'none', shadowCasters: 'none', outline: false,
    post: Object.freeze({ bloom: 0, grade: false, fxaa: false, msaa: 0 }),
    particleScale: PS.low, maxParticles: 600, maxTrails: 8, maxDecals: 16,
    crowdDensity: 0.25, propDensity: 0.4, propMaxTris: 1500, textureMaxSize: 512, anisotropy: 1,
    netSegments: Object.freeze([12, 6]), weatherScale: 0.3, frameTargetMs: 33.3,
  }),
  mid: Object.freeze({
    pixelRatioCap: 1.25, shadows: true, shadowMapSize: 1024, shadowType: 'pcf', shadowCasters: 'players', outline: true,
    post: Object.freeze({ bloom: 0.5, grade: true, fxaa: true, msaa: 0 }),
    particleScale: PS.mid, maxParticles: 1500, maxTrails: 16, maxDecals: 32,
    crowdDensity: 0.5, propDensity: 0.7, propMaxTris: 3000, textureMaxSize: 1024, anisotropy: 2,
    netSegments: Object.freeze([20, 10]), weatherScale: 0.6, frameTargetMs: 16.7,   // 터치 기기는 resolveQuality 가 33.3 으로
  }),
  high: Object.freeze({
    pixelRatioCap: 1.5, shadows: true, shadowMapSize: 2048, shadowType: 'pcfsoft', shadowCasters: 'near', outline: true,
    post: Object.freeze({ bloom: 0.5, grade: true, fxaa: true, msaa: 0 }),
    particleScale: PS.high, maxParticles: 3000, maxTrails: 32, maxDecals: 64,
    crowdDensity: 1.0, propDensity: 1.0, propMaxTris: Infinity, textureMaxSize: 2048, anisotropy: 4,
    netSegments: Object.freeze([28, 14]), weatherScale: 1.0, frameTargetMs: 16.7,
  }),
  ultra: Object.freeze({
    pixelRatioCap: 2.0, shadows: true, shadowMapSize: 4096, shadowType: 'pcfsoft', shadowCasters: 'all', outline: true,
    post: Object.freeze({ bloom: 1, grade: true, fxaa: false, msaa: 4 }),
    particleScale: PS.ultra ?? 1.0, maxParticles: 5000, maxTrails: 48, maxDecals: 96,
    crowdDensity: 1.0, propDensity: 1.0, propMaxTris: Infinity, textureMaxSize: 2048, anisotropy: 8,
    netSegments: Object.freeze([36, 18]), weatherScale: 1.0, frameTargetMs: 16.7,
  }),
});

/** 17.2절의 그리기 예산 (stagelab 의 check 가 쓴다) */
export const BUDGET = Object.freeze({
  low: Object.freeze({ drawCalls: 120, triangles: 250000, textureMB: 64, programs: 40 }),
  mid: Object.freeze({ drawCalls: 200, triangles: 600000, textureMB: 128, programs: 60 }),
  high: Object.freeze({ drawCalls: 300, triangles: 1000000, textureMB: 192, programs: 70 }),
  ultra: Object.freeze({ drawCalls: 400, triangles: 1500000, textureMB: 256, programs: 70 }),
});

/** high 단계에서 gfx-stage 몫 (17.2절 담당별 표: 바닥 4 + 골대 6 + 시설 8 + 관중 6 + 소품 40 + 그림자 40 + 후처리 12) */
export const STAGE_SHARE_HIGH = Object.freeze({ drawCalls: 116, triangles: 155000 });

const SOFTWARE_GPU = /SwiftShader|llvmpipe|Software|Basic Render/i;

/** WEBGL_debug_renderer_info 의 GPU 이름 (없으면 '') */
export function gpuName(renderer) {
  try {
    const gl = renderer && renderer.getContext ? renderer.getContext() : null;
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch { return ''; }
}

export function gpuHash(name) { return hashSeed('gpu:' + String(name || '')); }

/** 브라우저에서 env 를 모은다. save 가 있으면 herokick.autoTier 도 */
export function readEnv(renderer, save) {
  const hasWin = typeof window !== 'undefined';
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const touch = hasWin && typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false;
  return {
    touch,
    dpr: hasWin ? window.devicePixelRatio || 1 : 1,
    cores: nav.hardwareConcurrency || 8,
    memoryGB: nav.deviceMemory || null,
    gpu: gpuName(renderer),
    saved: save && typeof save.get === 'function' ? save.get('autoTier', null) : null,
  };
}

/** 17.1절 "첫 단계". env = { touch, dpr, cores, memoryGB, gpu, saved? } → 'low'|'mid'|'high' */
export function detectTier(renderer, env = {}) {
  const gpu = env.gpu !== undefined ? env.gpu : gpuName(renderer);
  if (SOFTWARE_GPU.test(gpu || '')) return 'low';
  const saved = env.saved;
  if (saved && TIERS.includes(saved.tier) && saved.gpu === gpuHash(gpu)) return saved.tier;
  if (env.memoryGB !== null && env.memoryGB !== undefined && env.memoryGB <= 2) return 'low';
  if (env.touch) return (env.cores || 8) < 6 ? 'low' : 'mid';
  return 'high';
}

/** name = 'low'|'mid'|'high'|'ultra'|'auto' → ctx.quality (17.1절의 모양). env.ease = 자동 조절의 계단 (easeOf, 기본 0) */
export function resolveQuality(name, renderer, env = {}) {
  const auto = name === 'auto' || !TIERS.includes(name);
  const tier = auto ? (env.tier && TIERS.includes(env.tier) ? env.tier : detectTier(renderer, env)) : name;
  const t = QUALITY[tier];
  const dpr = env.dpr || 1, steps = easeOf(tier), E = steps[Math.max(0, Math.min(steps.length - 1, env.ease | 0))];
  return {
    name: tier, auto, ease: steps.indexOf(E),
    pixelRatio: Math.min(dpr, t.pixelRatioCap),
    renderScale: E.scale, bloomOff: !E.bloom, flatShadows: t.shadows && !E.shadows,
    shadows: t.shadows, shadowMapSize: t.shadowMapSize, shadowType: t.shadowType, shadowCasters: t.shadowCasters,
    outline: t.outline,
    post: { ...t.post },
    particleScale: t.particleScale * E.particles, maxParticles: t.maxParticles, maxTrails: t.maxTrails, maxDecals: t.maxDecals,
    crowdDensity: t.crowdDensity, propDensity: t.propDensity, propMaxTris: t.propMaxTris,
    textureMaxSize: t.textureMaxSize, anisotropy: t.anisotropy, netSegments: t.netSegments.slice(), weatherScale: t.weatherScale,
    frameTargetMs: tier === 'mid' && env.touch ? 33.3 : t.frameTargetMs,
  };
}

function p90(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(0.9 * s.length))] : 0;
}

const WINDOW = 120;
const REST_SEC = 5;
const LOCK_SEC = 30;
const APPLY_SEC = 10;
// 내리기 (PLAY3 2.6): 지난 3초의 프레임 90% 자리가 24 ms 를 넘으면 5초 안에 한 계단, 다음 계단은 10초 안에.
const DOWN = Object.freeze({
  windowSec: 3, limitMs: 24, every: 6,   // 6프레임마다 한 번 줄 세워 본다
  restSec: 1,              // 내린 뒤 이만큼 쉬고 다시 잰다 (바꾸는 순간의 멈칫을 세지 않게)
  forceSec: 0.9,           // 조용한 때가 오지 않아도 이만큼 뒤에는 바꾼다 (컷인 · 필살기가 이어지는 경기에서 미뤄지지 않게)
  floorMs: 38,             // 가장 낮은 단계에서 해상도를 더 줄이는 문턱: 30 fps 로 묶은 화면(33 ms)은 느린 것으로 치지 않는다
});

/**
 * 경기 중에 오르내리는 계단 (17.1절). 경기장 · 재질 · 셰이더를 하나도 새로 만들지 않는 것만 있다: 한 그림 안에 끝난다.
 * 차례 = 눈에 덜 띄는 것부터: 입자와 빛 번짐 → 그림자를 발밑 그늘로 → 해상도. 단계(low · mid …)는 경기와 경기 사이에만 바꾼다 (settle).
 */
const FULL = Object.freeze({ particles: 1, bloom: true, shadows: true, scale: 1 });
const EASE = Object.freeze({
  rich: Object.freeze([
    FULL,
    Object.freeze({ particles: 0.6, bloom: false, shadows: true, scale: 1 }),
    Object.freeze({ particles: 0.5, bloom: false, shadows: false, scale: 1 }),
    Object.freeze({ particles: 0.5, bloom: false, shadows: false, scale: 0.85 }),
    Object.freeze({ particles: 0.4, bloom: false, shadows: false, scale: 0.72 }),
    Object.freeze({ particles: 0.4, bloom: false, shadows: false, scale: 0.6 }),
  ]),
  low: Object.freeze([FULL, ...[0.85, 0.72, 0.6].map((scale) => Object.freeze({ particles: 1, bloom: false, shadows: false, scale }))]),
});
export function easeOf(tier) { return tier === 'low' ? EASE.low : EASE.rich; }
const DROP_AT = 4;                       // 경기가 이 계단에서 끝났으면 다음 경기는 한 단계 아래에서
const RETRY_AFTER = 6;                   // 한 번 버거웠던 단계는 가벼운 경기가 이만큼 이어진 뒤에야 다시 해 본다. 버거울 때마다 두 배로 (두 단계 사이를 오가지 않게)

/**
 * 17.1절 자동 조절. createAutoQuality({ initial, ease, fell, falls, good, touch, apply, now }) →
 *   { sample(frameMs), tier, ease, renderScale, locked, history, pending, flush(quiet), settle(), reset() }
 * sample 은 결정만 한다(pending). 적용은 flush(quiet) — Stage 가 프레임마다 부른다. 올리기는 phase 사건 · 10초 뒤의 조용한 때(cine · sp 없음),
 * 내리기는 조용한 때 바로, 조용하지 않아도 DOWN.forceSec 뒤. 경기 중에는 계단(ease)만 바뀐다.
 * settle() 은 경기가 끝났을 때 한 번: 다음 경기의 단계를 정한다 → 단계가 바뀌었으면 true.
 * apply(ease, reason) 가 계단을 실제로 바꾼다. now() 는 초 (기본 performance.now()/1000).
 */
export function createAutoQuality({ initial = 'high', ease = 0, fell = '', falls = 0, good = 0, touch = false, apply = () => {}, now = null } = {}) {
  const clock = now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000);
  const top = touch ? 'mid' : 'ultra';
  const st = {
    tier: TIERS.includes(initial) ? initial : 'high', ease: 0, fell: TIERS.includes(fell) ? fell : '', falls: falls | 0, good: good | 0, locked: false, history: [],
    frames: [], under: 0, windows: 0, light: 0, restUntil: 0, lastUpAt: -1e9, pending: null, slowWhenFloor: 0,
    recent: [], recentMs: 0, tick: 0,              // 지난 3초의 프레임 (ms)
  };
  st.ease = Math.max(0, Math.min(easeOf(st.tier).length - 1, ease | 0));

  const steps = () => easeOf(st.tier).length - 1;
  function target() { return resolveQuality(st.tier, null, { touch }).frameTargetMs; }

  function decide(down, n = 1) {
    const t = clock(), to = down ? Math.min(steps(), st.ease + n) : st.ease - 1;
    if (to < 0 || to === st.ease) return;
    let reason = down ? 'down' : 'up';
    if (down) { if (t - st.lastUpAt < LOCK_SEC) { st.locked = true; reason = 'down+lock'; } } else st.lastUpAt = t;
    st.pending = { ease: to, at: t, reason, down };
    st.restUntil = t + (down ? DOWN.restSec : REST_SEC);
    clear();
  }

  function clear() { st.frames.length = 0; st.recent.length = 0; st.recentMs = 0; st.under = 0; }

  /** 지난 3초가 다 찼고 그 90% 자리가 문턱을 넘었는가 → 내릴 계단 수 (문턱의 두 배를 넘게 버거우면 두 계단을 한 번에) */
  function slow(frameMs) {
    st.recent.push(frameMs);
    st.recentMs += frameMs;
    const full = DOWN.windowSec * 1000;
    while (st.recent.length > 1 && st.recentMs - st.recent[0] >= full) st.recentMs -= st.recent.shift();
    if (st.recentMs < full || ++st.tick % DOWN.every) return 0;
    if (st.ease >= steps()) return 0;          // 더 내릴 곳이 없다 → 아래의 규칙이 30 fps 로 묶을지 본다
    const v = p90(st.recent), top = st.tier === 'low' ? DOWN.floorMs : DOWN.limitMs;
    return v > top * 2 ? 2 : v > top ? 1 : 0;
  }

  return {
    get tier() { return st.tier; },
    get ease() { return st.ease; },
    get renderScale() { return easeOf(st.tier)[st.ease].scale; },
    get locked() { return st.locked; },
    get history() { return st.history; },
    get pending() { return st.pending; },
    /** 다음 실행까지 기억할 것 (save 의 autoTier) */
    get memory() { return { tier: st.tier, ease: st.ease, fell: st.fell, falls: st.falls, good: st.good }; },
    /** 프레임 하나 (ms). 250 ms 넘는 프레임은 버린다. → 이 창에서 낸 p90 (창이 안 찼으면 null) */
    sample(frameMs) {
      if (st.pending || !(frameMs > 0) || frameMs > 250) return null;
      if (clock() < st.restUntil) return null;
      const n = slow(frameMs);
      if (n) { decide(true, n); return null; }
      st.frames.push(frameMs);
      if (st.frames.length < WINDOW) return null;
      const v = p90(st.frames);
      st.frames.length = 0;
      const light = v < 0.6 * target();
      st.windows += 1; if (light) st.light += 1;
      st.under = light ? st.under + 1 : 0;
      if (st.tier === 'low' && st.ease >= steps() && v > 33.3) st.slowWhenFloor += 1;
      if (st.under >= 5 && !st.locked) { st.under = 0; decide(false); }      // 잠금은 올리기만 막는다 (올렸다가 곧바로 내린 기기)
      return v;
    },
    /** 렌더를 30 으로 내려야 하는가 (17.5절 "전력") */
    get wants30() { return st.slowWhenFloor >= 2; },
    /** quiet: 지금이 조용한 때인가. phase: phase 사건 직후인가 */
    flush(quiet, phase = false) {
      const p = st.pending;
      if (!p) return false;
      const age = clock() - p.at;
      if (p.down) { if (!quiet && age < DOWN.forceSec) return false; }
      else if (!quiet || (!phase && age < APPLY_SEC)) return false;
      st.pending = null;
      st.ease = p.ease;
      st.history.push({ t: Math.round(clock() * 10) / 10, tier: st.tier, renderScale: easeOf(st.tier)[p.ease].scale, ease: p.ease, reason: p.reason });
      st.restUntil = clock() + (p.down ? DOWN.restSec : REST_SEC);
      apply(p.ease, p.reason);
      return true;
    },
    /** 경기가 끝났다: 버거웠으면 한 단계 아래로, 내내 가벼웠으면 한 단계 위로. 한 번 버거웠던 단계는 가벼운 경기 RETRY_AFTER 번 뒤에 다시 */
    settle() {
      const i = TIERS.indexOf(st.tier), was = st.tier;
      const easy = st.windows >= 4 && st.light >= st.windows * 0.8 && st.ease === 0 && !st.locked;
      st.windows = 0; st.light = 0; st.pending = null;
      if (st.ease >= DROP_AT && i > 0) { st.falls = st.fell === was ? st.falls + 1 : 1; st.fell = was; st.good = 0; st.tier = TIERS[i - 1]; st.ease = 0; st.locked = false; }
      else if (!easy) st.good = 0;
      else if (i < TIERS.indexOf(top)) {
        st.good += 1;
        if (st.fell !== TIERS[i + 1] || st.good >= RETRY_AFTER * 2 ** Math.min(4, Math.max(0, st.falls - 1))) { st.tier = TIERS[i + 1]; st.good = 0; }
      }
      if (st.tier === was) return false;
      st.history.push({ t: Math.round(clock() * 10) / 10, tier: st.tier, renderScale: 1, ease: st.ease, reason: 'match' });
      return true;
    },
    reset() { clear(); st.pending = null; st.windows = 0; st.light = 0; st.restUntil = clock() + 1; },      // 시작 1 + 창 3 + 기다림 0.9 = 5초 안에 첫 계단 (PLAY3 2.6)
  };
}
