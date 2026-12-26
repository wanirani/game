// src/core/params.js — URL 매개변수 (ARCHITECTURE 16.1절).
//# allFunctionsCalledOnLoad
// 매개변수는 이번 실행에만 쓰인다. 틀린 값은 버리고(undefined), 잘라 넣은 값은 고친 값을 쓰며,
// 어느 쪽이든 params.warnings 에 한 줄을 넣고 console.warn('[hk:core] 매개변수 <이름>=<값>: <까닭>') 을 낸다.

import {
  BALANCE, PITCH_DEFAULT, dataReady, listTeams, getTeam, getHero, getSpecial, listPitches, getPitch,
  resolveTeam,
} from '../data/index.js';
import { QUALITIES, DEVICES, ELEMENTS, DIFFICULTIES, RECV_ASSISTS, FLIGHT_SLOWS } from '../data/enums.js';
import { makeRng, randPick } from './rng.js';
import { createSave } from './save.js';

const ID_RE = /^[a-z0-9_]+$/;
const SCREENS = ['title', 'menu', 'teamselect', 'pitchselect', 'matchoptions', 'vs', 'loading', 'pause', 'halftime',
  'result', 'cup', 'dream', 'practice', 'career', 'settings', 'help'];
const SCENE_IDS = ['title', 'menu', 'match', 'viewer', 'fxlab', 'stagelab', 'camlab', 'uilab', 'audiolab', 'simview'];
const CAM_MODES = ['broadcast', 'top', 'side', 'goal0', 'goal1', 'free'];

const e = (values, def) => ({ type: 'enum', values, def });

/** 16.1절의 표 (가)–(바)를 표의 순서대로. def 는 "없을 때" 의 값 (문맥에 따라 정해지면 null). */
export const PARAM_SPEC = Object.freeze({
  // (가) 장면 고르기
  scene: e(SCENE_IDS, null),
  screen: e(SCREENS, 'title'),
  auto: e(['match'], null),
  demo: { type: 'bool', def: false },
  mock: { type: 'bool', def: false },
  stub: { type: 'str', values: ['ai', 'specials'], def: null },
  load: { type: 'str', def: null },
  // (나) 경기 설정
  home: { type: 'id', def: 'kor' },
  away: { type: 'id', def: 'fra' },
  pitch: { type: 'id', def: PITCH_DEFAULT },
  ball: { type: 'id', def: null }, // 경기 공 (data/balls.js 의 id. 모르는 id 는 시뮬레이션이 기본 공으로 바꾼다. 시연 경기에는 쓰지 않는다)
  seed: { type: 'intstr', def: 1 },
  half: { type: 'int', min: 10, max: 600, def: BALANCE.match.halfSeconds },
  diff: { type: 'diff', values: DIFFICULTIES.slice(), def: 'normal' },
  human: e(['none', '0', '1', 'both'], null),
  device: e(DEVICES.filter((d) => d !== 'script'), null),
  mode: e(['quick', 'practice', 'demo'], 'quick'),
  dummy: e(['still', 'defend', 'attack'], 'still'),
  hazards: { type: 'bool', def: BALANCE.modes.options.hazards },
  cutin: e(['full', 'short', 'off'], null),
  replay: e(['off', 'goal', 'goalSave'], null),
  recv: e(RECV_ASSISTS.slice(), null),       // 받기 도움 full | soft | off (PLAY3 2.1)
  flight: e(FLIGHT_SLOWS.slice(), null),     // 필살 슛 보여 주기 long | normal | short (PLAY3 2.7)
  intro: { type: 'bool', def: false },
  golden: { type: 'bool', def: true },
  kispeed: e(['normal', 'fast'], 'normal'),
  kifull: { type: 'bool', def: BALANCE.modes.options.kiStartFull },
  autoswitch: e(['always', 'assist', 'off', 'on'], null),
  scheme: e(BALANCE.input.schemes.slice(), null), // 조작 방식 덮개 (FOOTBALL2 부록 B.5: football | classic — 시험 도구의 키보드 대본은 scheme=classic)
  tips: { type: 'bool', def: null }, // 첫 경기 안내 1 = 늘 · 0 = 끔 (ui/hudhelp.js)
  debug: { type: 'bool', def: false },
  // (다) 진행 조작
  ffwd: { type: 'num', min: 0, max: 3600, def: 0 },
  do: { type: 'do', def: null },
  special: { type: 'id', def: null },
  speed: { type: 'num', min: 0.1, max: 8, def: 1 },
  freeze: { type: 'bool', def: false },
  fps: { type: 'enum', values: ['30', '60'], num: true, def: 60 },
  // (라) 화면 · 소리
  cam: { type: 'cam', values: [...CAM_MODES, 'fixed'], def: 'broadcast' },
  camdist: e(['near', 'normal', 'far'], null),
  camview: e((BALANCE.camera.viewOrder || ['diagonal', 'broadcast', 'close']).slice(), null), // 개발 · 시험용: 추적 시점 (camera.setView)
  quality: e(QUALITIES.slice(), null),
  mute: { type: 'bool', def: false },
  touch: { type: 'bool', def: null },
  textzoom: { type: 'num', min: 0.5, max: 3, def: null },     // 시험용: 기기의 글자 크기 배율을 이 값으로 친다 (core/textzoom.js)
  hud: { type: 'bool', def: true },
  assets: { type: 'bool', def: true },
  ph: { type: 'bool', def: false },
  lang: e(['ko'], 'ko'),
  // (마) 실험실
  hero: { type: 'id', def: 'yi_sunsin' },
  clip: { type: 'str', def: 'idle' },
  t: { type: 'num', min: 0, max: Infinity, def: null },
  fx: { type: 'str', def: null },
  element: e(ELEMENTS.slice(), 'fire'),
  item: { type: 'str', def: null },
  // (바) 디버그 (debug 는 (나)에 이미 있다)
  perf: { type: 'bool', def: false },
  dev: { type: 'bool', def: false },
});

// ── 경고 ──────────────────────────────────────────────────────────────────────


/** out(배열)에 '<이름>=<값>: <까닭>' 한 줄을 넣고 console.warn 으로도 낸다. 까닭의 글자는 개발자용이라 console.warn 의 인자 안에 둔다. */
export function warnParam(out, name, value, code, extra) {
  const shown = typeof value === 'string' ? value : JSON.stringify(value);
  console.warn('[hk:core] 매개변수 ' + (out[out.length] = name + '=' + shown + ': ' + ({
    unknown: '모르는 이름',
    bool: '참/거짓(1 0 true false on off yes no)이 아님',
    num: '수가 아님',
    clamp: '범위 밖이라 잘라 넣음',
    enum: '허용된 값이 아님',
    id: '소문자 · 숫자 · 밑줄만 된다',
    empty: '값이 비어 있음',
    doItem: '읽을 수 없는 do 항목이라 건너뜀',
    json: 'JSON 이 아님',
    cam: 'fixed: 뒤에는 수 여섯 개가 와야 함',
    lang: '화면 글자는 ko 하나뿐',
    load: '.work/ 아래 경로만 된다',
    stub: 'ai · specials 만 쉼표로',
    data: '데이터에 없어 기본값을 씀',
    dream: '저장된 드림팀이 없거나 틀려 기본값을 씀',
    same: '홈과 같아 다음 팀을 씀',
    specialTeam: '필살기 주인의 팀으로 바꿈',
    special: '없는 필살기',
    screen: '흐름이 시작할 수 없는 화면이라 title',
  })[code] + (extra ? ' (' + extra + ')' : '')));
}

// ── 값 읽기 ───────────────────────────────────────────────────────────────────

const TRUE_WORDS = new Set(['', '1', 'true', 'on', 'yes']);
const FALSE_WORDS = new Set(['0', 'false', 'off', 'no']);

function readBool(raw) {
  const s = raw.trim().toLowerCase();
  if (TRUE_WORDS.has(s)) return true;
  if (FALSE_WORDS.has(s)) return false;
  return undefined;
}

function readNumber(raw) {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function clampSpec(n, spec) {
  const lo = spec.min ?? -Infinity;
  const hi = spec.max ?? Infinity;
  return Math.min(hi, Math.max(lo, n));
}

/** do 의 짧은 문법 한 항목 → Scenario | undefined */
export function parseDoItem(item) {
  const s = item.trim();
  if (!s) return undefined;
  if (s.startsWith('{')) {
    try {
      const v = JSON.parse(s);
      return v && typeof v === 'object' && typeof v.type === 'string' ? v : undefined;
    } catch { return undefined; }
  }
  const [head, ...rest] = s.split(':');
  const nums = rest.map(Number);
  const allNum = (n) => rest.length >= n && nums.slice(0, n).every(Number.isFinite);
  switch (head) {
    case 'special': return rest.length === 1 && ID_RE.test(rest[0]) ? { type: 'special', id: rest[0] } : undefined;
    case 'ki':
      if (rest.length === 1 && rest[0] === 'max') return { type: 'ki', value: BALANCE.ki.max };
      if (rest.length === 1 && allNum(1)) return { type: 'ki', value: nums[0] };
      if (rest.length === 2 && (rest[0] === '0' || rest[0] === '1')) {
        const value = rest[1] === 'max' ? BALANCE.ki.max : nums[1];
        return Number.isFinite(value) ? { type: 'ki', team: nums[0], value } : undefined;
      }
      return undefined;
    case 'ball':
      if ((rest.length !== 3 && rest.length !== 6) || !allNum(rest.length)) return undefined;
      return { type: 'ball', x: nums[0], y: nums[1], z: nums[2], vx: nums[3] ?? 0, vy: nums[4] ?? 0, vz: nums[5] ?? 0 };
    case 'give': return rest.length === 1 && allNum(1) ? { type: 'give', player: nums[0] } : undefined;
    case 'place': {
      if ((rest.length !== 3 && rest.length !== 4) || !allNum(rest.length)) return undefined;
      const sc = { type: 'place', player: nums[0], x: nums[1], z: nums[2] };
      if (rest.length === 4) sc.yaw = nums[3];
      return sc;
    }
    case 'hit':
      return rest.length === 3 && allNum(2) && rest[2] ? { type: 'hit', attacker: nums[0], victim: nums[1], kind: rest[2] } : undefined;
    case 'knockdown': return rest.length === 1 && allNum(1) ? { type: 'knockdown', player: nums[0] } : undefined;
    case 'shot': return rest.length === 2 && allNum(2) ? { type: 'shot', player: nums[0], charge: nums[1] } : undefined;
    case 'goal': return rest.length === 1 && allNum(1) ? { type: 'goal', team: nums[0] } : undefined;
    case 'clock': return rest.length === 1 && allNum(1) ? { type: 'clock', secondsLeft: nums[0] } : undefined;
    case 'hazard': return rest.length === 1 && allNum(1) ? { type: 'hazard', idx: nums[0] } : undefined;
    case 'phase':
      return rest.length === 1 && ['halftime', 'fulltime', 'golden'].includes(rest[0]) ? { type: 'phase', phase: rest[0] } : undefined;
    default: return undefined;
  }
}

/** do 문자열 → Scenario[] (틀린 항목은 경고하고 건너뛴다) */
function parseDo(raw, warnings) {
  const out = [];
  for (const item of raw.split(';')) {
    if (!item.trim()) continue;
    const sc = parseDoItem(item);
    if (sc) out.push(sc);
    else warnParam(warnings, 'do', item, item.trim().startsWith('{') ? 'json' : 'doItem');
  }
  return out;
}

/** 한 매개변수의 글자 → 값 (틀리면 undefined, 경고를 남긴다) */
function readValue(name, spec, raw, warnings, params) {
  switch (spec.type) {
    case 'bool': {
      if (name === 'intro' && raw === 'force') return true;      // 타이틀의 인트로를 늘 다 보여 준다 (ui/screens/title.js 가 raw 로 읽는다)
      const v = readBool(raw);
      if (v === undefined) warnParam(warnings, name, raw, 'bool');
      return v;
    }
    case 'int':
    case 'num': {
      let n = readNumber(raw);
      if (n === undefined) { warnParam(warnings, name, raw, 'num'); return undefined; }
      if (spec.type === 'int') n = Math.round(n);
      const c = clampSpec(n, spec);
      if (c !== n) warnParam(warnings, name, raw, 'clamp', String(c));
      return c;
    }
    case 'enum': {
      if (name === 'lang' && raw !== 'ko') { warnParam(warnings, name, raw, 'lang'); return 'ko'; }
      if (!spec.values.includes(raw)) { warnParam(warnings, name, raw, 'enum', spec.values.join(' ')); return undefined; }
      if (name === 'autoswitch' && raw === 'on') return 'always';
      return spec.num ? Number(raw) : raw;
    }
    case 'id':
      if (!ID_RE.test(raw)) { warnParam(warnings, name, raw, raw === '' ? 'empty' : 'id'); return undefined; }
      return raw;
    case 'intstr':
      if (raw === '') { warnParam(warnings, name, raw, 'empty'); return undefined; }
      return /^-?\d{1,15}$/.test(raw) ? Number(raw) : raw;
    case 'diff': {
      const parts = raw.split(',');
      if (parts.length === 1 && spec.values.includes(parts[0])) return parts[0];
      if (parts.length === 2 && parts.every((p) => spec.values.includes(p))) return parts;
      warnParam(warnings, name, raw, 'enum', spec.values.join(' '));
      return undefined;
    }
    case 'cam': {
      if (raw.startsWith('fixed:')) {
        const nums = raw.slice(6).split(',').map(Number);
        if (nums.length !== 6 || !nums.every(Number.isFinite)) { warnParam(warnings, name, raw, 'cam'); return undefined; }
        params.camArg = nums;
        return 'fixed';
      }
      if (!CAM_MODES.includes(raw)) { warnParam(warnings, name, raw, 'enum', spec.values.join(' ')); return undefined; }
      return raw;
    }
    case 'do':
      return parseDo(raw, warnings);
    case 'str':
    default:
      if (raw === '') { warnParam(warnings, name, raw, 'empty'); return undefined; }
      if (name === 'stub') {
        const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
        if (!parts.length || !parts.every((p) => spec.values.includes(p))) { warnParam(warnings, name, raw, 'stub'); return undefined; }
        return parts.join(',');
      }
      if (name === 'load' && (!raw.startsWith('.work/') || raw.split('/').includes('..'))) {
        warnParam(warnings, name, raw, 'load');
        return undefined;
      }
      return raw;
  }
}

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
}

function toSearchParams(search) {
  if (search instanceof URLSearchParams) return search;
  if (search && typeof search === 'object') return new URLSearchParams(Object.entries(search).map(([k, v]) => [k, String(v)]));
  const s = String(search ?? '');
  return new URLSearchParams(s.startsWith('?') ? s.slice(1) : s);
}

/** → Params (깊게 얼린 객체). 던지지 않는다. */
export function parseParams(search) {
  const params = { raw: {}, warnings: [] };
  let sp;
  try { sp = toSearchParams(search); } catch { sp = new URLSearchParams(); }
  for (const [name, raw] of sp) {
    if (name.startsWith('_')) continue;
    params.raw[name] = raw;
    const spec = PARAM_SPEC[name];
    if (!spec) { warnParam(params.warnings, name, raw, 'unknown'); continue; }
    const v = readValue(name, spec, raw, params.warnings, params);
    if (v !== undefined) params[name] = v;
  }
  if (params.scene === 'title') {
    params.scene = 'menu';
    if (params.screen === undefined) params.screen = 'title';
  }
  if (params.special !== undefined) params.do = [...(params.do || []), { type: 'special', id: params.special }];
  return deepFreeze(params);
}

// ── 주소 쓰기 ─────────────────────────────────────────────────────────────────

const enc = (v) => encodeURIComponent(v).replace(/%3A/gi, ':').replace(/%2C/gi, ',').replace(/%3B/gi, ';');

function valueToText(name, v, obj) {
  if (v === true) return '1';
  if (v === false) return '0';
  if (name === 'cam' && v === 'fixed' && Array.isArray(obj.camArg)) return 'fixed:' + obj.camArg.join(',');
  if (name === 'diff' && Array.isArray(v)) return v.join(',');
  if (name === 'do' && Array.isArray(v)) {
    return v.filter((s) => !(s && s.type === 'special' && obj.special === s.id)).map((s) => JSON.stringify(s)).join(';');
  }
  return String(v);
}

/** → '?scene=match&home=kor…'  PARAM_SPEC 순서로 쓴다. 표에 없는 열쇠(raw · warnings · camArg 빼고)는 뒤에 붙인다. */
export function paramsToSearch(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const parts = [];
  const skip = new Set(['raw', 'warnings', 'camArg']);
  for (const name of Object.keys(PARAM_SPEC)) {
    const v = obj[name];
    if (v === undefined || v === null) continue;
    const text = valueToText(name, v, obj);
    if (name === 'do' && text === '') continue;
    parts.push(name + '=' + enc(text));
  }
  for (const name of Object.keys(obj)) {
    if (PARAM_SPEC[name] || skip.has(name) || obj[name] === undefined || obj[name] === null) continue;
    parts.push(enc(name) + '=' + enc(valueToText(name, obj[name], obj)));
  }
  return parts.length ? '?' + parts.join('&') : '';
}

// ── 경기 설정 ─────────────────────────────────────────────────────────────────

function isTouchScreen() {
  try {
    return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
      && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  } catch { return false; }
}

function teamHasHero(side, heroId) {
  try { return resolveTeam(side).slots.some((s) => s.heroId === heroId); } catch { return false; }
}

function nextTeamId(id) {
  const teams = listTeams();
  const i = teams.findIndex((t) => t.id === id);
  return teams[(i + 1) % teams.length].id;
}

/** 'kor' · 'dream0' 같은 주소 값 → 팀 id 또는 CustomLineup (틀리면 기본값과 경고) */
function readTeam(name, value, fallback, save, warnings) {
  if (value === undefined) return fallback;
  const dream = /^dream([0-2])$/.exec(value);
  if (dream) {
    const stored = save ? save.get('dream.' + dream[1], null) : null;
    if (stored) {
      try { resolveTeam(stored); return stored; } catch (err) { warnParam(warnings, name, value, 'dream', err.message); return fallback; }
    }
    warnParam(warnings, name, value, 'dream');
    return fallback;
  }
  try { getTeam(value); return value; } catch { warnParam(warnings, name, value, 'data'); return fallback; }
}

function readHumans(params, mode) {
  let human = params.human;
  if (human === undefined) {
    const watch = params.demo || mode === 'demo' || params.scene === 'fxlab';
    human = watch ? 'none' : '0';
  }
  if (human === 'none') return [];
  const first = params.device ?? (isTouchScreen() ? 'touch' : 'kb');
  const second = first === 'pad0' ? 'pad1' : 'pad0';
  if (human === 'both') return [{ team: 0, device: first }, { team: 1, device: second }];
  return [{ team: Number(human), device: first }];
}

/**
 * → { type: 'match', config, context }.  loadData() 뒤에만. config 는 8.1절의 모양.
 * save 를 주지 않으면 드림팀(dreamN)을 읽으려고 저장소를 연다(읽기만).
 */
export function matchIntentFromParams(params, settings, save) {
  if (!dataReady()) throw new Error('params: loadData() first');
  const p = params || {};
  const s = settings || {};
  const warnings = [];
  const store = save || (p.home?.startsWith?.('dream') || p.away?.startsWith?.('dream') ? createSave() : null);

  let home = readTeam('home', p.home, 'kor', store, warnings);
  let away = readTeam('away', p.away, 'fra', store, warnings);

  if (p.special !== undefined) {
    let owner = null;
    try { owner = getSpecial(p.special).hero; } catch { warnParam(warnings, 'special', p.special, 'special'); }
    if (owner && !teamHasHero(home, owner) && !teamHasHero(away, owner)) {
      const team = getHero(owner).team;
      if (p.home === undefined) home = team; else away = team;
      warnParam(warnings, 'special', p.special, 'specialTeam', team);
    }
  }
  if (typeof home === 'string' && typeof away === 'string' && home === away) {
    const next = nextTeamId(home);
    if (p.away !== undefined) warnParam(warnings, 'away', p.away, 'same', next);
    away = next;
  }

  const seed = p.seed ?? 1;
  let pitch = p.pitch ?? PITCH_DEFAULT;
  if (pitch === 'random') pitch = randPick(makeRng(seed, 'pitch'), listPitches()).id;
  else {
    try { getPitch(pitch); } catch { warnParam(warnings, 'pitch', pitch, 'data'); pitch = PITCH_DEFAULT; }
  }

  const mode = p.mode ?? (p.demo ? 'demo' : 'quick');
  const opt = BALANCE.modes.options;
  const replay = p.replay ?? (['off', 'goal', 'goalSave'].includes(s.replay) ? s.replay : 'goal');
  const config = {
    home,
    away,
    pitch,
    halfSeconds: p.half ?? BALANCE.match.halfSeconds,
    difficulty: Array.isArray(p.diff) ? p.diff.slice() : (p.diff ?? 'normal'),
    seed,
    humans: readHumans(p, mode),
    mode,
    options: {
      hazards: p.hazards ?? opt.hazards,
      kiSpeed: p.kispeed ?? 'normal',
      kiStartFull: p.kifull ?? opt.kiStartFull,
      cutin: p.cutin ?? s.cutin ?? opt.cutin,
      replay,                                                    // 다시 보기 (FEEL F-12)
      saveReplay: replay === 'goalSave',                         // 슈퍼세이브 뒤에도 (gfx/replay.js)
      recvAssist: p.recv ?? (RECV_ASSISTS.includes(s.recvAssist) ? s.recvAssist : opt.recvAssist),       // 받기 도움 (PLAY3 2.1)
      flightSlow: p.flight ?? (FLIGHT_SLOWS.includes(s.flightSlow) ? s.flightSlow : opt.flightSlow),     // 필살 슛 보여 주기 (PLAY3 2.7)
      autoSwitch: p.autoswitch ?? (s.autoSwitch === 'on' ? 'always' : s.autoSwitch) ?? opt.autoSwitch,
      golden: p.golden ?? true,
      intro: p.intro ?? false,
    },
    practice: mode === 'practice' ? { infiniteKi: true, dummy: p.dummy ?? 'still', noClock: true } : null,
    headless: false,
    debug: p.debug ?? false,
  };
  if (p.ball !== undefined && mode !== 'demo') config.ball = p.ball;
  return { type: 'match', config, context: { mode, cup: null, lesson: null, fromParams: true } };
}

// ── 설정 보기 ─────────────────────────────────────────────────────────────────

/** 주소 이름 → 설정 열쇠 (withOverrides 가 덮는 것들) */
export const OVERRIDE_KEYS = Object.freeze({ quality: 'quality', cutin: 'cutin', camdist: 'camera', autoswitch: 'autoSwitch', scheme: 'controlScheme', recv: 'recvAssist', flight: 'flightSlow' });

/**
 * → 설정 보기. 읽기는 URL 값이 먼저, setSetting 이 그 열쇠를 바꾸면(bus 'settings') URL 값을 버린다.
 * 보기에 직접 쓰면 저장하지 않는 덮개가 된다(__hk.setQuality 가 쓴다).
 */
export function withOverrides(settings, params, bus) {
  const over = new Map();
  for (const [param, key] of Object.entries(OVERRIDE_KEYS)) {
    if (params && params[param] !== undefined) over.set(key, params[param]);
  }
  if (bus) bus.on('settings', (ev) => { if (ev && typeof ev.key === 'string' && !ev.override) over.delete(ev.key.split('.')[0]); });
  return new Proxy(settings, {
    get(target, key) { return over.has(key) ? over.get(key) : target[key]; },
    has(target, key) { return over.has(key) || key in target; },
    set(target, key, value) { over.set(key, value); return true; },
    deleteProperty(target, key) { over.delete(key); return true; },
    ownKeys(target) { return Array.from(new Set([...Reflect.ownKeys(target), ...over.keys()])); },
    getOwnPropertyDescriptor(target, key) {
      if (over.has(key)) return { value: over.get(key), writable: true, enumerable: true, configurable: true };
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
}
