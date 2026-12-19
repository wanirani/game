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

/** 저장된 설정을 기본값 위에 얹는다 (모르는 열쇠는 버리고, 형이 다른 값은 기본값). */
function mergeSettings(base, stored) {
  const out = base;
  if (!isPlainObject(stored)) return out;
  for (const k of Object.keys(base)) {
    if (k === 'v' || !(k in stored)) continue;
    const def = base[k];
    const val = stored[k];
    if (isPlainObject(def) && isPlainObject(val)) {
      for (const kk of Object.keys(def)) if (typeof val[kk] === typeof def[kk]) def[kk] = val[kk];
    } else if (def === null || typeof val === typeof def) {
      out[k] = val;
    }
  }
  return out;
}

/** → { get, set, update, remove, settings, setSetting, persistent } */
export function createSave(opts = {}) {
  const storage = opts.storage === undefined ? probeStorage() : opts.storage;
  const memory = new Map();
  let bus = opts.bus || null;

  function readRaw(key) {
    const full = SAVE_PREFIX + key;
    if (storage) {
      try { return storage.getItem(full); } catch { /* 아래의 메모리로 */ }
    }
    return memory.has(full) ? memory.get(full) : null;
  }

  function writeRaw(key, text) {
    const full = SAVE_PREFIX + key;
    memory.set(full, text);
    if (!storage) return false;
    try { storage.setItem(full, text); return true; } catch { return false; }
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
    try { storage.removeItem(full); return true; } catch { return false; }
  }

  const settings = mergeSettings(defaultSettings(), get('settings', null));

  function setSetting(key, value) {
    if (key === 'v') return false;
    if (key.includes('.')) {
      const [head, tail] = key.split('.', 2);
      if (!isPlainObject(settings[head])) return false;
      settings[head][tail] = value;
    } else {
      settings[key] = value;
    }
    set('settings', settings);
    if (bus) bus.emit('settings', { key, value, settings });
    return true;
  }

  return {
    get, set, update, remove, settings, setSetting,
    get persistent() { return storage !== null; },
    attachBus(b) { bus = b; },
  };
}
