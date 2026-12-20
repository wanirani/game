// src/core/save.js — localStorage 저장 (ARCHITECTURE 11.4절).
// 열쇠에는 'herokick.' 이 붙고, 값은 { v: 1, … } 의 JSON. 쓸 수 없으면 메모리에만 둔다. 던지지 않는다.

import { BALANCE } from '../data/index.js';

export const SAVE_PREFIX = 'herokick.';
export const SAVE_VERSION = 1;

/** 설정의 기본값 — BALANCE.modes.options 에서 (11.4절의 표). */
export function defaultSettings() {
  const o = BALANCE.modes.options;
  return {
    v: SAVE_VERSION,
    cutin: o.cutin,
    shakeScale: o.shakeScale,
    haptics: o.haptics,
    quality: o.quality,
    volume: { music: o.volume.music, sfx: o.volume.sfx, crowd: o.volume.crowd, voice: o.volume.voice },
    autoSwitch: o.autoSwitch,
    radar: o.radar,
    camera: o.camera,
    cameraView: o.cameraView,     // 'diagonal' | 'broadcast' | 'close' (설정 · 일시정지에서 고른다 — 저장되게)
    ball: 'classic',              // 공 디자인 id (src/data/balls.js — 모르는 id 는 그림 쪽이 classic 으로)
    ballTrail: 'auto',            // 'auto' | 'off' — 휘는 공 꼬리
    introVideo: true,             // 타이틀의 인트로 영상 (끄면 로고 등장만 — ui/screens/title.js)
    reduceFlash: false,           // 번쩍임 줄이기 (FEEL F-27): 전체 화면 섬광을 절반으로, 흰 섬광은 가장자리만 (gfx/fx)
    replay: 'goal',               // 다시 보기 (FEEL F-12): 'off' | 'goal' 골만 | 'goalSave' 골과 선방 (경기 설정 options.replay · gfx/replay.js)
    touch: { size: 1, opacity: BALANCE.touch.opacity },
    keys: null,
    pad: null,
  };
}

function probeStorage() {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    const k = SAVE_PREFIX + '__probe';
    ls.setItem(k, '1');
    ls.removeItem(k);
    return ls;
  } catch {
    return null;
  }
}

function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

const num = (lo, hi) => (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
const oneOf = (list, alias = {}) => (v) => (typeof v === 'string' ? (alias[v] ?? (list.includes(v) ? v : undefined)) : undefined);
const bool = (v) => (typeof v === 'boolean' ? v : undefined);
const objOrNull = (v) => (v === null || isPlainObject(v) ? v : undefined);

/**
 * 설정 값마다 받을 수 있는 것 (11.4절의 표 · BALANCE.modes.options 의 주석). 값 → 고친 값 | undefined(버리고 기본값).
 * 형만 맞는 엉뚱한 값('bogus' 컷인, 50배 흔들림)이 저장소에 남아도 경기 설정 · 카메라가 그대로 받지 않게 한다.
 */
const RULES = Object.freeze({
  cutin: oneOf(['full', 'short', 'off']),
  shakeScale: num(0, 1.5),
  haptics: bool,
  quality: oneOf(['low', 'mid', 'high', 'ultra', 'auto']),
  'volume.music': num(0, 1), 'volume.sfx': num(0, 1), 'volume.crowd': num(0, 1), 'volume.voice': num(0, 1),
  autoSwitch: oneOf(['always', 'assist', 'off'], { on: 'always' }),
  radar: bool,
  camera: oneOf(['near', 'normal', 'far']),
  cameraView: oneOf(['diagonal', 'broadcast', 'close']),
  ball: (v) => (typeof v === 'string' && /^[a-z0-9_]{1,32}$/.test(v) ? v : undefined),
  ballTrail: oneOf(['auto', 'off']),
  introVideo: bool,
  reduceFlash: bool,
  replay: oneOf(['off', 'goal', 'goalSave']),
  'touch.size': num(BALANCE.touch.sizeScale[0], BALANCE.touch.sizeScale[1]),
  'touch.opacity': num(0.2, 1),
  keys: objOrNull,
  pad: objOrNull,
});

/** 설정 하나를 거른다 → 받을 값 | undefined (모르는 열쇠 · 틀린 값) */
export function cleanSetting(key, value) {
  const rule = RULES[key];
  return rule ? rule(value) : undefined;
}

/** 저장된 설정을 기본값 위에 얹는다 (모르는 열쇠 · 형이 다른 값 · 고를 수 없는 값은 버리고 기본값, 수는 범위 안으로) */
function mergeSettings(base, stored) {
  const out = base;
  if (!isPlainObject(stored)) return out;
  for (const k of Object.keys(base)) {
    if (k === 'v' || !(k in stored)) continue;
    const def = base[k];
    const val = stored[k];
    if (isPlainObject(def)) {
      if (!isPlainObject(val)) continue;
      for (const kk of Object.keys(def)) {
        const c = cleanSetting(k + '.' + kk, val[kk]);
        if (c !== undefined) def[kk] = c;
      }
    } else {
      const c = cleanSetting(k, val);
      if (c !== undefined) out[k] = c;
    }
  }
  return out;
}

/** → { get, set, update, remove, settings, setSetting, persistent, stored } */
export function createSave(opts = {}) {
  const storage = opts.storage === undefined ? probeStorage() : opts.storage;
  const memory = new Map();
  // storage 에 쓰지(지우지) 못한 열쇠: 이번 실행에서는 메모리의 값이 정본이다 (가득 참 · 쓰기만 막힌 저장소 — 읽기가 옛 값을 주지 않게)
  const localOnly = new Set();
  let bus = opts.bus || null;

  function readRaw(key) {
    const full = SAVE_PREFIX + key;
    if (storage && !localOnly.has(full)) {
      try { return storage.getItem(full); } catch { /* 아래의 메모리로 */ }
    }
    return memory.has(full) ? memory.get(full) : null;
  }

  function writeRaw(key, text) {
    const full = SAVE_PREFIX + key;
    memory.set(full, text);
    if (!storage) return false;
    try { storage.setItem(full, text); localOnly.delete(full); return true; } catch { localOnly.add(full); return false; }
  }

  function get(key, fallback = null) {
    const text = readRaw(key);
    if (text === null || text === undefined) return fallback;
    try {
      const val = JSON.parse(text);
      if (!isPlainObject(val) || val.v !== SAVE_VERSION) return fallback;
      return val;
    } catch {
      return fallback;
    }
  }

  function set(key, value) {
    if (!isPlainObject(value)) return false;
    const stamped = value.v === SAVE_VERSION ? value : { ...value, v: SAVE_VERSION };
    try { return writeRaw(key, JSON.stringify(stamped)); } catch { return false; }
  }

  function update(key, fn) {
    let next;
    try { next = fn(get(key, null)); } catch { return false; }
    if (next === undefined || next === null) return remove(key);
    return set(key, next);
  }

  function remove(key) {
    const full = SAVE_PREFIX + key;
    memory.delete(full);
    if (!storage) return true;
    try { storage.removeItem(full); localOnly.delete(full); return true; } catch { localOnly.add(full); return false; }
  }

  const settings = mergeSettings(defaultSettings(), get('settings', null));

  function setSetting(key, value) {
    if (key === 'v') return false;
    const clean = cleanSetting(key, value);
    if (clean === undefined) return false;
    if (key.includes('.')) {
      const [head, tail] = key.split('.', 2);
      if (!isPlainObject(settings[head])) return false;
      settings[head][tail] = clean;
    } else {
      settings[key] = clean;
    }
    value = clean;
    set('settings', settings);
    if (bus) bus.emit('settings', { key, value, settings });
    return true;
  }

  return {
    get, set, update, remove, settings, setSetting,
    get persistent() { return storage !== null; },
    /** 그 열쇠의 지금 값이 저장소에 있는가 (없거나 이번 실행의 메모리에만 있으면 거짓 — "저장됨" 표시용) */
    stored(key) { return storage !== null && !localOnly.has(SAVE_PREFIX + key); },
    attachBus(b) { bus = b; },
  };
}
