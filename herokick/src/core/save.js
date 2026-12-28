// src/core/save.js — localStorage 저장 (ARCHITECTURE 11.4절).
//# allFunctionsCalledOnLoad
// 열쇠에는 'herokick.' 이 붙고, 값은 { v: 1, … } 의 JSON. 쓸 수 없으면 메모리에만 둔다. 던지지 않는다.

import { BALANCE } from '../data/index.js';
import { RECV_ASSISTS, FLIGHT_SLOWS } from '../data/enums.js';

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
    safeDraw: false,              // 예전 방식으로 그리기 (gfx/fastdraw.js 의 짧은 길을 쓰지 않는다): 기기에서 그림이 이상할 때
    reduceFlash: false,           // 번쩍임 줄이기 (FEEL F-27): 전체 화면 섬광을 절반으로, 흰 섬광은 가장자리만 (gfx/fx)
    replay: 'goal',               // 다시 보기 (FEEL F-12): 'off' | 'goal' 골만 | 'goalSave' 골과 선방 (경기 설정 options.replay · gfx/replay.js)
    recvAssist: o.recvAssist,     // 받기 도움 (PLAY3 2.1): 'full' 켬 | 'soft' 약하게 | 'off' 끔 (경기 설정 options.recvAssist)
    flightSlow: o.flightSlow,     // 필살 슛 보여 주기 (PLAY3 2.7): 'long' 길게 | 'normal' 보통 | 'short' 짧게 (경기 설정 options.flightSlow)
    popupSize: 'normal',          // 칭찬 팝업 · 알림 글자 크기 (FEEL F-17 · F-33): 'small' | 'normal' | 'big' (ui/notices.js)
    crowdVoice: true,             // 관중석의 말 · 구호 (audio/stands.js). 끄면 함성과 박수만 남는다
    voiceSubtitle: true,          // 영웅의 녹음 대사가 나오는 동안의 한글 자막 (ui/subtitle.js)
    commentary: false,            // 해설 자막 띠 (FEEL F-18, 기본 꺼짐): 켜면 화면 아래에 해설 한 줄 (ui/notices.js)
    touch: { size: 1, opacity: BALANCE.touch.opacity },
    keys: null,
    pad: null,
    // 조작 방식 (FOOTBALL2 부록 B.5): 'football' 축구게임식(기본) | 'classic' WASD 이동식. 경기 설정 cfg.controlScheme 으로 간다 (scenes/match.js).
    // 옮김: 이 칸이 없는 옛 저장은 키를 바꾼 적이 있으면(keys · pad) 'classic', 아니면 기본값 (mergeSettings)
    controlScheme: BALANCE.input.schemeDefault,
    // 스틱 기준 (FOOTBALL2 8.1): 'camera' 화면 위 = 스틱 위(기본) | 'world' 경기장 좌표 그대로. scenes/match.js 가 장치 입력을 sim 에 넘기기 직전에 돌린다
    stickFrame: BALANCE.input.stickFrame,
    // 첫 경기 안내 (POLISH_SPEC 5.4, ui/hudhelp.js): move … view 열두 줄은 사람이 해내면(카메라 거리는 읽으면) true. games = 안내가 나온 경기의 수(셋까지), intro = 전부 끝남.
    // gauge = 첫 차지의 '금색에서 떼면 퍼펙트 슛'. 조작법 화면의 '처음 안내 다시 보기' 가 모두 처음으로 돌린다
    tips: {
      intro: false, gauge: false, view: false, games: 0,
      move: false, pass: false, shoot: false, tackle: false, sprint: false, switch: false, cross: false, header: false, curl: false, through: false, special: false,
      surge: false,                    // 기세('기세 x1.25')가 무엇인지 읽었다
      again: false,                    // '처음 안내 다시 보기' 를 눌렀다: 도전 모드의 경기 수로 안내를 건너뛰지 않는다
    },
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
  safeDraw: bool,
  replay: oneOf(['off', 'goal', 'goalSave']),
  recvAssist: oneOf(RECV_ASSISTS),
  flightSlow: oneOf(FLIGHT_SLOWS),
  popupSize: oneOf(['small', 'normal', 'big']),
  commentary: bool,
  crowdVoice: bool,
  voiceSubtitle: bool,
  'touch.size': num(BALANCE.touch.sizeScale[0], BALANCE.touch.sizeScale[1]),
  'touch.opacity': num(0.2, 1),
  keys: objOrNull,
  pad: objOrNull,
  controlScheme: oneOf(BALANCE.input.schemes),
  stickFrame: oneOf(['camera', 'world'], { field: 'world' }),
  'tips.intro': bool, 'tips.gauge': bool, 'tips.view': bool, 'tips.games': (v) => (Number.isInteger(v) ? Math.min(3, Math.max(0, v)) : undefined),
  'tips.move': bool, 'tips.pass': bool, 'tips.shoot': bool, 'tips.tackle': bool, 'tips.sprint': bool, 'tips.switch': bool, 'tips.cross': bool, 'tips.header': bool, 'tips.curl': bool, 'tips.through': bool, 'tips.special': bool, 'tips.surge': bool, 'tips.again': bool,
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
  // 조작 방식 옮김: 옛 저장에 칸이 없고 바꾼 키가 있으면 그 사람의 손에 익은 WASD 이동식을 그대로 둔다
  if (!('controlScheme' in stored) && (isPlainObject(stored.keys) || isPlainObject(stored.pad))) out.controlScheme = 'classic';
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
