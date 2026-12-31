// src/gfx/quality.js — 품질 단계 표와 자동 조절 (ARCHITECTURE 17.1절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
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

export const AUTO_RULE = 2;              // herokick.autoTier 의 rule. 없는 것(옛 저장)은 경기 중에 화질을 내리던 때의 것이라 읽지 않는다: 그때 내려간 기기도 온전한 그림에서 다시 시작한다
const STEP_KEEP_MS = 12 * 3600 * 1000;   // 줄인 한 걸음은 이보다 오래 기억하지 않는다 (뜨거워진 기기는 식는다)

/** 지난 실행이 남긴 것 가운데 지금도 맞는 것 → { tier, step, falls, good, fell, beat } | null */
export function savedAuto(saved, gpu, touch = false, at = Date.now()) {
  if (!saved || saved.rule !== AUTO_RULE || saved.gpu !== gpuHash(gpu)) return null;
  const old = !(at - saved.at < STEP_KEEP_MS && at >= saved.at), step = !old && !touch && STEPS[saved.step] ? saved.step : '';
  return { tier: !touch && TIERS.includes(saved.tier) ? saved.tier : '', step, falls: saved.falls | 0, good: saved.good | 0, fell: TIERS.includes(saved.fell) ? saved.fell : '', beat: old ? null : saved.beat || null };
}

/** 17.1절 "첫 단계". env = { touch, dpr, cores, memoryGB, gpu, saved? } → 'low'|'mid'|'high'. 손으로 만지는 기기는 언제나 mid 의 그림에서 시작한다 (메모리가 2 GB 이하인 기기만 빼고: 질감이 들어가지 않는다) */
export function detectTier(renderer, env = {}) {
  const gpu = env.gpu !== undefined ? env.gpu : gpuName(renderer);
  if (SOFTWARE_GPU.test(gpu || '')) return 'low';
  const was = savedAuto(env.saved, gpu, !!env.touch);
  if (was && was.tier) return was.tier;
  if (env.memoryGB !== null && env.memoryGB !== undefined && env.memoryGB <= 2) return 'low';
  return env.touch ? 'mid' : 'high';
}

/** name = 'low'|'mid'|'high'|'ultra'|'auto' → ctx.quality (17.1절의 모양). env.step = 자동 화질의 마지막 한 걸음 ('' | 'chip' | 'cpu', STEPS). 손으로 고른 화질과 손으로 만지는 기기에는 걸음이 없다 */
export function resolveQuality(name, renderer, env = {}) {
  const auto = name === 'auto' || !TIERS.includes(name);
  const tier = auto ? (env.tier && TIERS.includes(env.tier) ? env.tier : detectTier(renderer, env)) : name;
  const t = QUALITY[tier], step = auto && !env.touch && STEPS[env.step] ? env.step : '', S = step ? STEPS[step] : FULL;
  const dpr = env.dpr || 1;
  return {
    name: tier, auto, step,
    pixelRatio: Math.min(dpr, t.pixelRatioCap),
    renderScale: S.scale, bloomOff: !S.bloom,
    shadows: t.shadows, shadowMapSize: t.shadowMapSize, shadowType: t.shadowType, shadowCasters: t.shadowCasters,
    outline: t.outline,
    post: { ...t.post },
    particleScale: t.particleScale, maxParticles: t.maxParticles, maxTrails: t.maxTrails, maxDecals: t.maxDecals,
    crowdDensity: t.crowdDensity, propDensity: t.propDensity, propMaxTris: t.propMaxTris,
    textureMaxSize: t.textureMaxSize, anisotropy: t.anisotropy, netSegments: t.netSegments.slice(), weatherScale: t.weatherScale,
    frameTargetMs: tier === 'mid' && env.touch ? 33.3 : t.frameTargetMs,
  };
}

/**
 * 자동 화질의 마지막 한 걸음 (17.1절). 경기 중에는 그림이 한 점도 달라지지 않는다: 늦으면 먼저 박자가 내려간다 (core/loop.js: 60 → 40 → 30).
 * 손으로 만지는 기기(핸드폰 · 태블릿)에서는 걸음도 없다. 소유자의 조건이 '화질을 낮추지 말고' 이므로 그림은 스스로 줄지 않는다: 줄이는 것은 설정에서 사람이 고를 때뿐이다.
 * 가장 느린 박자에서도 고르지 못했던 경기가 끝난 뒤에만, 까닭에 맞는 것 하나를 다음 경기부터 줄인다. 아무것도 새로 만들지 않는 것만 있다.
 *   chip 그림 칩이 버겁다: 해상도 0.85   ·   cpu 처리기(주 스레드)가 버겁다: 빛 번짐(그리기 12번). 해상도를 줄여도 가벼워지지 않으므로 건드리지 않는다
 */
const FULL = Object.freeze({ bloom: true, scale: 1 });
export const STEPS = Object.freeze({ chip: Object.freeze({ bloom: true, scale: 0.85 }), cpu: Object.freeze({ bloom: false, scale: 1 }) });

const WIN_MS = 3000;                     // 이만큼씩 묶어서 본다
const LATE_SHARE = 0.2;                  // 한 묶음에서 이만큼이 늦었으면 고르지 못한 묶음이다
const SUNK_WINS = 3, SUNK_SHARE = 0.4;   // 가장 느린 박자에서 고르지 못한 묶음이 셋(9초) 이상이고 그 박자의 묶음 열에 넷이 넘으면 버거운 경기다
const CPU_SHARE = 0.25;                  // 그림 사이의 이만큼을 우리가 썼으면 그 늦음은 처리기의 것이다
const CHIP_SURE = 3;                     // 처리기의 것이 늦은 그림의 셋에 하나도 안 될 때만 칩의 탓으로 본다. 모르겠으면 처리기: 해상도를 헛되이 내리지 않는 쪽으로 틀린다
const TRY_AFTER = 3;                     // 늦지 않은 경기가 이만큼 이어지면 온전한 그림을 다시 해 본다. 다시 버거울 때마다 두 배로 (두 그림 사이를 오가지 않게)
const FALLS_MAX = 4;

/**
 * 17.1절 자동 조절. createAutoQuality({ initial, step, fell, falls, good, touch }) →
 *   { sample(gapMs, f), settle(), tier, step, memory, history, reset() }
 * sample 은 재기만 한다. f 는 루프가 준 이번 그림 (core/loop.js: work · lag · period · screen · slowest · chip).
 * settle() 은 경기가 끝났을 때 한 번: 다음 경기의 그림을 정한다 → 'step' 걸음만 바뀌었다 | 'tier' 단계가 바뀌었다 | ''.
 * 손으로 만지는 기기(touch)에서는 언제나 '' 다: 재기만 하고 그림은 온전한 mid 그대로 둔다. 걸음과 단계가 바뀌는 것은 데스크톱뿐이다 (high 에서 시작한다).
 */
export function createAutoQuality({ initial = 'high', step = '', fell = '', falls = 0, good = 0, touch = false } = {}) {
  const st = {
    tier: TIERS.includes(initial) ? initial : 'high', step: !touch && STEPS[step] ? step : '', fell: TIERS.includes(fell) ? fell : '', falls: Math.min(FALLS_MAX, falls | 0), good: good | 0, history: [],
    ms: 0, n: 0, late: 0, own: 0, fast: 0,                 // 지금 묶음: 흐른 ms · 그림 · 늦은 그림 · 그 가운데 처리기의 것 · 한 박자의 6할 안에 끝난 그림
    wins: 0, slow: 0, bad: 0, light: 0, lateAll: 0, ownAll: 0,      // 이 경기: 묶음 · 가장 느린 박자의 묶음 · 고르지 못한 묶음 · 넉넉한 묶음
  };
  function clear() { st.ms = 0; st.n = 0; st.late = 0; st.own = 0; st.fast = 0; }
  function fresh() { clear(); st.wins = 0; st.slow = 0; st.bad = 0; st.light = 0; st.lateAll = 0; st.ownAll = 0; }

  /**
   * 늦음이 누구의 것인가: 그림 사이의 시간 가운데 우리가 일한 몫. 잰 값: 처리기가 버거울 때 0.32 / 0.44 / 0.66 (10 % · 가운데 · 90 %), 칩이 버거울 때 0.02 / 0.04 / 0.06.
   * 신호에서 밀린 시간(lag)과 울타리(chip)는 두 경우를 가르지 못해 쓰지 않는다
   */
  function ours(gapMs, f) { return f.work > CPU_SHARE * gapMs ? 1 : 0; }

  function change(kind) { st.history.push({ tier: st.tier, step: st.step, reason: kind }); if (st.history.length > 20) st.history.shift(); return kind; }

  return {
    get tier() { return st.tier; },
    get step() { return st.step; },
    get history() { return st.history; },
    /** 이 경기에서 센 것 (시험과 기록에) */
    get seen() { return { wins: st.wins, slow: st.slow, bad: st.bad, light: st.light }; },
    /** 다음 실행까지 기억할 것 (save 의 autoTier) */
    get memory() { return { tier: st.tier, step: st.step, fell: st.fell, falls: st.falls, good: st.good }; },
    /** 그림 하나: 앞 그림과의 사이 (ms). 400 ms 를 넘는 것은 다른 앱에 다녀온 것이다 */
    sample(gapMs, f) {
      if (!f || !(f.period > 0) || !(gapMs > 0) || gapMs > 400) return;
      st.ms += gapMs; st.n += 1;
      if (gapMs > f.period + 0.6 * f.screen) { st.late += 1; st.own += ours(gapMs, f); }
      if (f.work < 0.35 * f.period && f.chip !== 1) st.fast += 1;
      if (st.ms < WIN_MS) return;
      st.wins += 1;
      if (f.slowest) {
        st.slow += 1;
        if (st.late > st.n * LATE_SHARE) { st.bad += 1; st.lateAll += st.late; st.ownAll += st.own; }
      } else if (!st.late && st.fast > st.n * 0.9) st.light += 1;
      clear();
    },
    settle() {
      const sunk = st.bad >= SUNK_WINS && st.bad >= st.slow * SUNK_SHARE, calm = st.wins >= 4 && st.bad === 0, light = calm && st.light >= st.wins * 0.8;
      const kind = st.ownAll * CHIP_SURE < st.lateAll ? 'chip' : 'cpu', i = TIERS.indexOf(st.tier);
      fresh();
      if (touch) return '';
      if (sunk) {
        st.good = 0;
        if (!st.step) { st.step = kind; st.falls = Math.min(FALLS_MAX, st.falls + 1); return change('step'); }
        if (i === 0) return '';
        st.fell = st.tier; st.falls = Math.min(FALLS_MAX, st.falls + 1); st.tier = TIERS[i - 1]; st.step = '';
        return change('tier');
      }
      if (!calm) return '';
      st.good += 1;
      const wait = TRY_AFTER * 2 ** Math.max(0, st.falls - 1);
      if (st.step) { if (st.good < wait) return ''; st.step = ''; st.good = 0; return change('step'); }
      if (!st.fell && st.good >= TRY_AFTER) st.falls = 0;      // 온전한 그림으로 잘 이어진다: 옛일은 잊는다
      if (!light || i >= TIERS.length - 1 || (st.fell === TIERS[i + 1] && st.good < wait)) return '';
      if (st.fell === TIERS[i + 1]) st.fell = '';
      st.tier = TIERS[i + 1]; st.good = 0;
      return change('tier');
    },
    reset: fresh,
  };
}
