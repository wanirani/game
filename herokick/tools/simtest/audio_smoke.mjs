// tools/simtest/audio_smoke.mjs — 소리 층(src/audio/**)의 연기 시험 (audio-m4 인수 검사).
// 실행: node tools/simtest/audio_smoke.mjs  (herokick 폴더 어디서나. 실패가 있으면 종료 코드 1)
//
// M3 의 고장(사건 처리기 안의 정의되지 않은 변수 — 잠금이 풀린 뒤에만 터졌다)이 다시 나지 않게 한다:
//   1. 가짜 AudioContext (AudioParam 에 유한하지 않은 값 · 음수 시각 · 0 을 향한 지수 곡선 · 두 번 start 를 넣으면 던진다)
//   2. tools/schema.mjs 의 EVENT_TYPES (9장의 표) 에서 사건마다 모든 열거 값 · null · -1 · 극단 값 · 빈 사건을 지어
//      잠금 전 / 풀림 / 음소거 / 사람 경기 / 관전 경기에서 AudioSys.onEvent 로 흘린다 (special 은 phase 다섯 모두, cls 는 등급 전부)
//   3. 진짜 시뮬레이션의 AI 대 AI 경기 한 판(골든골까지 가도록)을 프레임마다 begin · onEvent · sync · update 로 흘린다
//   4. 공개 API 전부 (play 모든 이름, music 모든 곡, ambience, duck, 음량, 음소거, suspend · resume, load(파일), dispose)
//   5. 소리 파일 (files.js): 타이틀이 뜨기 전에는 받지 않는다 · 메뉴 곡의 넘겨주기 · 경기가 파일을 기다리지 않는다 · 녹음 대사 40줄과 자막 알림 · 놓아주기
//   6. V8 의 정밀 덮기로 src/audio/index.js · matchfx.js · files.js 의 처리 함수 안에 한 번도 돌지 않은 블록이 없는지 본다
//   7. 경기에는 노래가 없다: 모든 방식 · 모든 때(준비 · 전반 · 하프타임 · 후반 · 종료 · 골든골)와 모든 손짓에서 원하는 곡도, 울리는 곡도, 음악 버스에 이어진 소리도 없는지
// 그리고: 경기가 끝나면 승리 · 패배의 곡이 나오고 그 뒤 메뉴 곡으로 이어지는지, 소리 층이 경기 상태를 바꾸지 않는지(hashMatch).

import { Session } from 'node:inspector/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const AUDIO_INDEX = pathToFileURL(path.join(ROOT, 'src/audio/index.js')).href;
const AUDIO_MATCHFX = pathToFileURL(path.join(ROOT, 'src/audio/matchfx.js')).href;   // AudioSys 의 경기 반쪽 (load 가 받아 건다)

const AUDIO_FILES = pathToFileURL(path.join(ROOT, 'src/audio/files.js')).href;       // 소리 파일의 반쪽 (타이틀이 뜬 뒤에 받아 건다)

// ── 덮기 시작 (소리 모듈을 들여오기 전에) ─────────────────────────────────────

const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });

const fails = [];
const notes = [];
const FIRST_SFX = /^audio\/sfx\/(hit|shot|kick|pass|swing|tackle|steal|body|block|post|net|gk|cutin|sp|goal|clash|head|trap|catch|parry|smother|cross|whiff)/;
function fail(msg) { fails.push(msg); }

// ── 콘솔 ───────────────────────────────────────────────────────────────────────

const consoleErrors = [];
const consoleWarns = [];
const rawError = console.error;
const rawWarn = console.warn;
console.error = (...a) => { consoleErrors.push(a.map(String).join(' ')); };
console.warn = (...a) => { consoleWarns.push(a.map(String).join(' ')); };

// ── 가짜 WebAudio ─────────────────────────────────────────────────────────────

let paramWrites = 0;
let nodesMade = 0;
const isFin = (v) => typeof v === 'number' && Number.isFinite(v);

function bad(what) { throw new TypeError('fake-webaudio: ' + what); }
function time(t, where) { if (!isFin(t) || t < 0) bad(where + ' 시각이 ' + t); }

class FakeParam {
  constructor(ctx, name, value) { this.ctx = ctx; this.name = name; this._v = value; this.events = 0; }
  get value() { return this._v; }
  set value(v) { if (!isFin(v)) bad(this.name + '.value = ' + v); this._v = v; paramWrites++; }
  _ev(v, t, where) { if (!isFin(v)) bad(this.name + '.' + where + ' 값 ' + v); time(t, this.name + '.' + where); this._v = v; this.events++; paramWrites++; return this; }
  setValueAtTime(v, t) { return this._ev(v, t, 'setValueAtTime'); }
  linearRampToValueAtTime(v, t) { return this._ev(v, t, 'linearRamp'); }
  exponentialRampToValueAtTime(v, t) { if (v === 0) bad(this.name + '.exponentialRamp 를 0 으로'); return this._ev(v, t, 'exponentialRamp'); }
  setTargetAtTime(v, t, tc) { if (!isFin(tc) || tc < 0) bad(this.name + '.setTargetAtTime 시간 상수 ' + tc); return this._ev(v, t, 'setTargetAtTime'); }
  setValueCurveAtTime(curve, t, d) {
    if (!curve || !curve.length || Array.from(curve).some((x) => !isFin(x))) bad(this.name + '.setValueCurveAtTime 곡선');
    if (!isFin(d) || d <= 0) bad(this.name + '.setValueCurveAtTime 길이 ' + d);
    time(t, this.name + '.setValueCurveAtTime');
    this.events++;
    return this;
  }
  cancelScheduledValues(t) { time(t, this.name + '.cancelScheduledValues'); return this; }
  cancelAndHoldAtTime(t) { time(t, this.name + '.cancelAndHoldAtTime'); return this; }
}

class FakeNode {
  constructor(ctx, kind, params = {}) {
    this.context = ctx;
    this.kind = kind;
    this.outs = [];
    nodesMade++;
    for (const [k, v] of Object.entries(params)) this[k] = new FakeParam(ctx, kind + '.' + k, v);
  }
  connect(dest) {
    if (!(dest instanceof FakeNode) && !(dest instanceof FakeParam)) bad(this.kind + '.connect 대상이 노드가 아님');
    if (dest.context !== this.context && dest.ctx !== this.context) bad(this.kind + '.connect 다른 맥락');
    this.outs.push(dest);
    return dest;
  }
  disconnect() { this.outs = []; }
}

class FakeSource extends FakeNode {
  constructor(ctx, kind, params) { super(ctx, kind, params); this.started = false; this.stopped = false; this.onended = null; }
  start(t = 0) { if (this.started) bad(this.kind + '.start 두 번'); time(t, this.kind + '.start'); this.started = true; }
  stop(t = 0) { if (!this.started) bad(this.kind + '.stop 을 start 전에'); time(t, this.kind + '.stop'); this.stopped = true; }
}

const OSC_TYPES = new Set(['sine', 'square', 'sawtooth', 'triangle', 'custom']);
const FILTER_TYPES = new Set(['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass']);

class FakeOsc extends FakeSource {
  constructor(ctx) { super(ctx, 'Oscillator', { frequency: 440, detune: 0 }); this._type = 'sine'; }
  get type() { return this._type; }
  set type(v) { if (!OSC_TYPES.has(v)) bad('Oscillator.type ' + v); this._type = v; }
  setPeriodicWave() { this._type = 'custom'; }
}
class FakeFilter extends FakeNode {
  constructor(ctx) { super(ctx, 'Biquad', { frequency: 350, Q: 1, gain: 0, detune: 0 }); this._type = 'lowpass'; }
  get type() { return this._type; }
  set type(v) { if (!FILTER_TYPES.has(v)) bad('Biquad.type ' + v); this._type = v; }
}
class FakeBuffer {
  constructor(ch, len, sr) {
    if (!(ch >= 1) || !(len >= 1) || !(sr > 0)) bad('createBuffer ' + ch + ' ' + len + ' ' + sr);
    this.numberOfChannels = ch; this.length = len; this.sampleRate = sr; this.duration = len / sr;
    this._d = Array.from({ length: ch }, () => new Float32Array(len));
  }
  getChannelData(c) { return this._d[c]; }
}
class FakeBufferSource extends FakeSource {
  constructor(ctx) { super(ctx, 'BufferSource', { playbackRate: 1, detune: 0 }); this.loop = false; this.loopStart = 0; this.loopEnd = 0; this._buf = null; }
  get buffer() { return this._buf; }
  set buffer(b) { if (b !== null && !(b instanceof FakeBuffer)) bad('BufferSource.buffer 가 AudioBuffer 가 아님'); this._buf = b; }
}
class FakeShaper extends FakeNode {
  constructor(ctx) { super(ctx, 'WaveShaper'); this._curve = null; this._os = 'none'; }
  get curve() { return this._curve; }
  set curve(c) { if (c && Array.from(c).some((x) => !isFin(x))) bad('WaveShaper.curve 에 유한하지 않은 값'); this._curve = c; }
  get oversample() { return this._os; }
  set oversample(v) { if (!['none', '2x', '4x'].includes(v)) bad('WaveShaper.oversample ' + v); this._os = v; }
}

const contexts = [];
class FakeAudioContext {
  constructor() {
    this.sampleRate = 48000;
    this.currentTime = 0;
    this.state = 'suspended';
    this.destination = new FakeNode(this, 'Destination');
    this.listeners = {};
    contexts.push(this);
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  _set(state) { this.state = state; for (const fn of this.listeners.statechange || []) fn(); }
  resume() { if (this.state !== 'closed') this._set('running'); return Promise.resolve(); }
  suspend() { if (this.state !== 'closed') this._set('suspended'); return Promise.resolve(); }
  close() { this._set('closed'); return Promise.resolve(); }
  createGain() { return new FakeNode(this, 'Gain', { gain: 1 }); }
  createBiquadFilter() { return new FakeFilter(this); }
  createOscillator() { return new FakeOsc(this); }
  createBufferSource() { return new FakeBufferSource(this); }
  createBuffer(ch, len, sr) { return new FakeBuffer(ch, len, sr); }
  createDynamicsCompressor() { return new FakeNode(this, 'Compressor', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }); }
  createWaveShaper() { return new FakeShaper(this); }
  createStereoPanner() { return new FakeNode(this, 'Panner', { pan: 0 }); }
  createDelay() { return new FakeNode(this, 'Delay', { delayTime: 0 }); }
  createConstantSource() { return new FakeSource(this, 'Constant', { offset: 1 }); }
  decodeAudioData(raw) { if (!(raw instanceof ArrayBuffer)) bad('decodeAudioData 에 ArrayBuffer 가 아닌 것'); return raw.byteLength === 13 ? Promise.reject(new Error('깨진 파일')) : Promise.resolve(new FakeBuffer(2, raw.byteLength * 75, 48000)); }   // 64 바이트 = 0.1초
  advance(sec) { if (this.state === 'running') this.currentTime += sec; }
}

// 창 · 타이머 (AudioSys 의 setInterval 은 손으로 돌린다). 데이터는 window 가 없을 때 node:fs 로 읽으므로 먼저 읽는다
const { loadData, BALANCE } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
await loadData();
const winListeners = {};
globalThis.window = {
  AudioContext: FakeAudioContext,
  addEventListener(type, fn) { (winListeners[type] ||= new Set()).add(fn); },
  removeEventListener(type, fn) { if (winListeners[type]) winListeners[type].delete(fn); },
};
const intervals = new Map();
let intervalId = 0;
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = (fn) => { intervals.set(++intervalId, fn); return intervalId; };
globalThis.clearInterval = (id) => { intervals.delete(id); };
function pumpTimers() { for (const fn of [...intervals.values()]) fn(); }
void realSetInterval;

// ── 들여오기 (덮기가 켜진 뒤) ─────────────────────────────────────────────────

const sim = await import(pathToFileURL(path.join(ROOT, 'src/sim/index.js')).href);
const { EVENT_TYPES, SPECIAL_PHASE_FIELDS } = await import(pathToFileURL(path.join(ROOT, 'tools/schema.mjs')).href);
const { t: textT } = await import(pathToFileURL(path.join(ROOT, 'src/ui/text.js')).href);
const { AudioSys, loadMatchAudio } = await import(AUDIO_INDEX);
const { SFX_NAMES, RECIPES, MATCH_SFX } = await import(pathToFileURL(path.join(ROOT, 'src/audio/sfx.js')).href);
// 경기의 반쪽이 걸리기 전 (타이틀 · 메뉴): 사건은 흘려보내고, 관중 상태는 쉬는 모습, 경기의 조리법은 아직 없다
{
  const early = new AudioSys({ bus: null, settings: null });
  if (typeof early._onEvent === 'function') throw new Error('경기의 반쪽(matchfx.js)이 타이틀까지의 길에 있음');
  if (MATCH_SFX.some((n) => RECIPES[n])) throw new Error('경기의 조리법(sfx_match.js)이 타이틀까지의 길에 있음');
  early.onEvent({ type: 'shot', by: 2, team: 0 }, null);
  early.sync(null);
  early._pump();
  if (early.crowdState().stage !== 'idle' || early.info().crowdReact.stage !== 'idle') throw new Error('걸리기 전의 관중 상태가 idle 이 아님');
  early.dispose();
}
// 메뉴 곡의 파일: 타이틀이 뜨기 전(data-hk = loading)에는 묻지 않고, 뜬 뒤에 와서 합성 곡의 반 마디 줄에서 넘겨받는다
{
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const html = { dataset: { hk: 'loading' } };
  globalThis.document = { documentElement: html };
  const asked = [];
  let give = null;
  const menu = new AudioSys({ bus: null, settings: null, ui: null, assets: {
    has: (p) => p === 'audio/music/menu.mp3',
    buffer: (p) => { asked.push(p); return new Promise((r) => { give = () => r(new ArrayBuffer(6400)); }); },
  } });
  if (typeof menu._take === 'function' || typeof menu._loadFile === 'function') throw new Error('파일의 반쪽(files.js)이 타이틀까지의 길에 있음');
  await menu.unlock();
  if (!menu.play('ui_ok', { ui: true })) fail('첫 화면의 단추 소리가 나지 않음');
  const run = (sec) => { for (let i = 0; i < sec * 25; i++) { menu.ac.advance(0.04); pumpTimers(); } };
  await wait(300);
  run(2);
  if (asked.length) fail('타이틀이 뜨기 전에 소리 파일을 받음: ' + asked.join());
  if (menu.info().music.source !== 'synth') fail('파일을 기다리는 동안 메뉴 합성 곡이 울리지 않음: ' + JSON.stringify(menu.info().music));
  html.dataset.hk = 'ready';
  await wait(600);
  if (asked.join() !== 'audio/music/menu.mp3') fail('타이틀이 뜬 뒤 메뉴 곡을 받지 않음: ' + asked.join());
  run(1);
  const old = menu.tracks.cur;
  give();
  await wait(5);
  const now = menu.tracks.cur;
  if (now === old || !now.src) fail('메뉴 곡이 파일로 넘어가지 않음');
  const gap = old.cut - menu.ac.currentTime;
  if (!(gap >= -0.05 && gap <= 2.2)) fail('넘겨주는 줄이 반 마디 안에 있지 않음: ' + gap);
  if (!menu.tracks.runs.includes(old)) fail('넘겨주는 줄까지 합성 곡이 남아 있지 않음');
  run(6);
  if (menu.tracks.runs.length !== 1 || menu.info().music.source !== 'file') fail('넘겨준 뒤 합성 곡이 치워지지 않음: ' + JSON.stringify(menu.info().music));
  menu.dispose();
  delete globalThis.document;
}
if (!(await loadMatchAudio())) throw new Error('경기의 반쪽을 받지 못함');
{
  const { MATCH_RECIPE_NAMES } = await import(pathToFileURL(path.join(ROOT, 'src/audio/sfx_match.js')).href);
  if (MATCH_RECIPE_NAMES.join() !== [...MATCH_SFX].sort().join()) throw new Error('sfx.js 의 MATCH_SFX 가 sfx_match.js 의 조리법 이름과 다름');
  for (const n of SFX_NAMES) if (!RECIPES[n]) throw new Error('조리법이 없는 이름: ' + n);
}
const { MUSIC_IDS } = await import(pathToFileURL(path.join(ROOT, 'src/audio/music.js')).href);
const { ANNOUNCER_KEYS } = await import(pathToFileURL(path.join(ROOT, 'src/audio/voice.js')).href);

// ── ctx ────────────────────────────────────────────────────────────────────────

function makeBus() {
  const subs = new Map();
  return {
    on(topic, fn) { if (!subs.has(topic)) subs.set(topic, new Set()); subs.get(topic).add(fn); return () => subs.get(topic).delete(fn); },
    emit(topic, payload) { for (const fn of [...(subs.get(topic) || [])]) fn(payload); },
  };
}

function makeCtx(opts = {}) {
  const listed = opts.listed || new Set();
  return {
    bus: makeBus(),
    settings: { volume: { music: 0.7, sfx: 0.9, crowd: 0.6, voice: 0.8 } },
    ui: { t: textT },
    camera: { target: { x: 0, z: 0 } },
    assets: opts.assets === false ? null : {
      has: (p) => (listed.has(p) ? true : opts.unknown ? null : false),
      buffer: (p) => Promise.resolve(listed.has(p) ? new ArrayBuffer(64) : null),
    },
  };
}

/** 한 가지 일을 돌리고 던진 것을 실패로 */
async function guard(label, fn) {
  try { await fn(); } catch (err) { fail(label + ': ' + (err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err)); }
}

// ── 사건 짓기 (EVENT_TYPES → 사건들) ──────────────────────────────────────────

const FEEL_CLASSES = Object.keys(BALANCE.feel.classes);

function valueOf(type, pick) {
  let t = type;
  const nullable = t.endsWith('?') && t !== 'team?';
  if (nullable) t = t.slice(0, -1);
  if (t.startsWith('e:')) { const vs = t.slice(2).split('|'); return vs[pick % vs.length]; }
  if (t.startsWith('n:')) { const vs = t.slice(2).split('|').map(Number); return vs[pick % vs.length]; }
  const X = pick === -1;     // 극단 값
  switch (t) {
    case 'int': return X ? -99 : 1;
    case 'int+': return X ? 99 : 1;
    case 'num': return X ? -1e4 : 1.5;
    case 'num+': return X ? 1e4 : 2;
    case 'unit': return X ? 1 : 0.6;
    case 'bool': return X;
    case 'str': return 'x';
    case 'pid': return X ? 9 : 2;
    case 'pid+': return X ? 9 : 2;
    case 'team': return X ? 1 : 0;
    case 'team?': return X ? -1 : 0;
    case 'score': return X ? [99, 0] : [1, 0];
    case 'pair': return [3, 2];
    case 'ints': return X ? [] : [2, 7];
    case 'scalar': return X ? true : 0.5;
    case 'any': return 1;
    case 'cls': return null;
    default: throw new Error('모르는 형 ' + type);
  }
}

/** 칸 이름별로 그럴듯한 str 값 (진짜 데이터 id 가 필요한 칸) */
const STR_FIELD = {
  id: 'gwiju_whirlwind', specialId: 'gwiju_whirlwind', shotId: 'gwiju_whirlwind', saveId: 'gwiju_whirlwind', atkId: 'gwiju_whirlwind', defId: 'gwiju_whirlwind',
  special: 'gwiju_whirlwind', summon: 'x', archetype: 'punch', surface: 'grass', kind: 'shot', reason: 'pass', source: 'strike', element: 'fire',
};

function baseEvent(type, fields, pick = 0) {
  const ev = { type };
  for (const [name, ty] of Object.entries(fields)) {
    let v = valueOf(ty, pick);
    if (ty === 'str' || ty === 'str?') v = STR_FIELD[name] || 'x';
    ev[name] = v;
  }
  // 9.6절의 entSpawn · entEnd 의 type 칸은 사건의 type 과 부딪친다 — 시뮬레이션은 entType 으로 보낸다
  if ((type === 'entSpawn' || type === 'entEnd') && 'type' in fields) { ev.type = type; ev.entType = 'wall'; }
  return ev;
}

function variantsOf(type, fields) {
  const out = [];
  out.push(baseEvent(type, fields, 0));
  out.push(baseEvent(type, fields, -1));
  out.push({ type });                                       // 칸이 하나도 없는 사건
  for (const [name, ty] of Object.entries(fields)) {
    const raw = ty.endsWith('?') && ty !== 'team?' ? ty.slice(0, -1) : ty;
    if (raw.startsWith('e:') || raw.startsWith('n:')) {
      const n = raw.slice(2).split('|').length;
      for (let i = 0; i < n; i++) { const ev = baseEvent(type, fields, 0); ev[name] = valueOf(raw, i); out.push(ev); }
    }
    if (ty.endsWith('?')) { const ev = baseEvent(type, fields, 0); ev[name] = ty === 'team?' ? -1 : null; out.push(ev); }
    if (ty === 'pid') { const ev = baseEvent(type, fields, 0); ev[name] = -1; out.push(ev); }
    if (ty === 'bool') { const ev = baseEvent(type, fields, 0); ev[name] = true; out.push(ev); }
    if (ty === 'cls' || name === 'cls') {
      for (const c of FEEL_CLASSES) { const ev = baseEvent(type, fields, 0); ev.cls = c; out.push(ev); }
    }
  }
  if (type === 'entSpawn' || type === 'entEnd') {
    for (const et of ['wall', 'saveWall', 'freeze', 'shock', 'clone', 'x']) { const ev = baseEvent(type, fields, 0); ev.entType = et; out.push(ev); }
    const noType = baseEvent(type, fields, 0); delete noType.entType; out.push(noType);
  }
  if (type === 'clock') for (let s = 1; s <= 10; s++) out.push({ ...baseEvent(type, fields, 0), kind: 'count', secondsLeft: s });
  if (type === 'combo') for (const c of [3, 5]) out.push({ ...baseEvent(type, fields, 0), count: c });
  if (type === 'gauge') for (const bar of [0, 1, 2, 3]) out.push({ ...baseEvent(type, fields, 0), bar, spent: false });
  if (type === 'kick') out.push({ ...baseEvent(type, fields, 0), cls: 'kick_shot', mag: null });
  if (type === 'ballBounce') out.push({ ...baseEvent(type, fields, 0), cls: 'bounce', mag: 0.01 }, { ...baseEvent(type, fields, 0), cls: 'bounce', surface: 'unknown' });
  if (type === 'hit') out.push({ ...baseEvent(type, fields, 0), cls: 'heavy', combo: 3 }, { ...baseEvent(type, fields, 0), cls: 'special_hit', element: null, specialId: null });
  if (type === 'switchPlayer') out.push({ ...baseEvent(type, fields, 0), human: 0, auto: false });
  if (type === 'shot') out.push({ ...baseEvent(type, fields, 0), onTarget: true });
  if (type === 'goal') out.push({ ...baseEvent(type, fields, 0), team: 1, own: false }, { ...baseEvent(type, fields, 0), own: true });
  return out;
}

function specialVariants() {
  const common = EVENT_TYPES.special;
  const out = [];
  const PHASE_TYPES = {
    cutin: { len: 'int+', band: 'int+', first: 'bool', order: 'int+', chainLen: 'int+' },
    windup: { ticks: 'num+', slow: 'num+', tx: 'num', ty: 'num', tz: 'num', radius: 'num?', range: 'num?' },      // radius · range = PLAY3 C0 (바닥 예고의 크기)
    release: { x: 'num', y: 'num', z: 'num', dx: 'num', dz: 'num', power: 'num', cls: 'cls' },
    impact: { what: 'e:player|wall|ground|gk|ball', victims: 'ints', x: 'num', y: 'num', z: 'num', powerLeft: 'num' },
    end: { reason: 'e:goal|catch|parry|blocked|dead|expired|done|duel|interrupted', x: 'num', y: 'num', z: 'num' },
  };
  for (const phase of Object.keys(SPECIAL_PHASE_FIELDS)) {
    const extra = PHASE_TYPES[phase];
    const want = SPECIAL_PHASE_FIELDS[phase];
    for (const f of want) if (!extra[f]) fail('special.' + phase + ' 의 칸 ' + f + ' 를 이 시험이 모름 (schema 가 바뀌었다)');
    const fields = { ...common, ...extra };
    for (const ev of variantsOf('special', fields)) {
      ev.phase = ev.phase === undefined ? undefined : phase;
      out.push(ev);
    }
    const ult = baseEvent('special', fields, 0); ult.phase = phase; ult.ultimate = true; out.push(ult);
    const save = baseEvent('special', fields, 0); save.phase = phase; save.kind = 'save'; out.push(save);
    if (phase === 'release') { const r = baseEvent('special', fields, 0); r.phase = phase; r.cls = 'special_release'; r.impact = 'burst'; out.push(r); }
    if (phase === 'impact') { const r = baseEvent('special', fields, 0); r.phase = phase; r.victims = []; r.what = 'ground'; out.push(r); }
    if (phase === 'cutin') { const r = baseEvent('special', fields, 0); r.phase = phase; r.len = 0; out.push(r); }
    // 경기가 실제로 내는 길이의 그림들 (PLAY3 2.7): 필살 슛 48 · 궁극기 120. 1틱짜리(기본값)는 '그림 없음' 이라 소리도 없다
    if (phase === 'cutin') for (const [kind, len] of [['shot', 48], ['ultimate', 120]]) { const r = baseEvent('special', fields, 0); r.phase = phase; r.kind = kind; r.ultimate = kind === 'ultimate'; r.len = len; r.band = 0; out.push(r); }
  }
  return out;
}

const ALL_EVENTS = [];
for (const [type, fields] of Object.entries(EVENT_TYPES)) {
  if (type === 'special') continue;
  for (const ev of variantsOf(type, fields)) ALL_EVENTS.push(ev);
}
ALL_EVENTS.push(...specialVariants());
ALL_EVENTS.push({ type: 'noSuchEvent', x: 1 });
// 칸을 엮어야 닿는 갈래들
ALL_EVENTS.push({ type: 'hit', cls: 'no_such_class', x: 0, z: 0 });
for (const kind of ['meteor', 'vent', 'tide', 'gust', 'bumper', 'none']) for (const stage of ['warn', 'start', 'hit', 'end']) ALL_EVENTS.push({ ...baseEvent('hazard', EVENT_TYPES.hazard, 0), kind, stage, cls: stage === 'hit' ? 'hazard' : null });
for (const grade of ['perfect', 'good', 'ok', 'miss', null]) for (const stage of ['show', 'press', 'expire']) ALL_EVENTS.push({ ...baseEvent('gkPrompt', EVENT_TYPES.gkPrompt, 0), stage, grade });
for (let by = 0; by < 10; by++) for (const surface of ['', 'sand', 'nope']) ALL_EVENTS.push({ ...baseEvent('step', EVENT_TYPES.step, 0), by, surface });
for (const [stage, result] of [['start', null], ['result', 'goal'], ['result', 'parry'], ['result', 'catch'], ['result', 'deadDrop'], ['result', 'reflect'], ['result', 'perfectReflect']]) {
  for (const saveId of ['gwiju_whirlwind', 'no_such_special', null]) ALL_EVENTS.push({ ...baseEvent('clash', EVENT_TYPES.clash, 0), stage, result, saveId, cls: stage === 'result' ? 'clash' : null });
}
for (const ultimate of [true, false]) for (const kind of ['shot', 'save', 'defense']) {
  ALL_EVENTS.push({ ...baseEvent('special', { ...EVENT_TYPES.special }, 0), phase: 'release', cls: 'special_release', ultimate, kind, impact: 'flash', element: 'spirit' });
}
const typesCovered = new Set(ALL_EVENTS.map((e) => e.type));
for (const type of Object.keys(EVENT_TYPES)) if (!typesCovered.has(type)) fail('사건 ' + type + ' 를 짓지 못함');

// ── 경기 ──────────────────────────────────────────────────────────────────────

function newMatch(humans) {
  return sim.createMatch({ home: 'kor', away: 'fra', pitch: 'palace', seed: 7, headless: true, humans, halfSeconds: 20 });
}

function runTo(m, cond, maxTicks = 20000) {
  for (let k = 0; k < maxTicks && !cond(m); k++) sim.step(m, []);
}

// ── 1. 짓은 사건을 모든 경우에 ─────────────────────────────────────────────────

async function feedAll(label, audio, match) {
  let n = 0;
  for (const ev of ALL_EVENTS) {
    try {
      audio.onEvent(ev, match);
      n++;
    } catch (err) {
      fail(`${label}: onEvent(${JSON.stringify(ev).slice(0, 140)}) 가 던짐: ${err && err.message}`);
    }
    if (audio.ac) audio.ac.advance(0.02);
    if (n % 25 === 0) pumpTimers();
  }
  return n;
}

const matchAI = newMatch([]);
runTo(matchAI, (m) => m.phase === 'play');
const matchHuman = newMatch([{ team: 0, device: 'script' }]);
runTo(matchHuman, (m) => m.phase === 'play');

let fed = 0;
await guard('잠금 전', async () => {
  const ctx = makeCtx();
  const audio = new AudioSys(ctx);
  audio.begin(matchAI);
  const hash0 = sim.hashMatch(matchAI);
  fed += await feedAll('잠금 전', audio, matchAI);
  audio.sync(matchAI, 1, {});
  audio.update(1 / 60, {});
  if (sim.hashMatch(matchAI) !== hash0) fail('잠금 전: 소리 층이 경기 상태를 바꿨다');
  if (audio.info().want.music !== 'victory' && audio.info().want.music !== 'defeat') notes.push('잠금 전 마지막 곡: ' + audio.info().want.music);
  audio.dispose();
});

for (const [label, match, muted] of [['풀림 · 관전', matchAI, false], ['풀림 · 사람', matchHuman, false], ['풀림 · 음소거', matchAI, true]]) {
  await guard(label, async () => {
    const ctx = makeCtx();
    const audio = new AudioSys(ctx);
    if (!(await audio.unlock())) throw new Error('unlock 이 false');
    audio.setMuted(muted);
    audio.begin(match);
    const hash0 = sim.hashMatch(match);
    fed += await feedAll(label, audio, match);
    for (let i = 0; i < 200; i++) { audio.ac.advance(0.05); pumpTimers(); audio.sync(match, 1, {}); audio.update(0.05, {}); }
    if (sim.hashMatch(match) !== hash0) fail(label + ': 소리 층이 경기 상태를 바꿨다');
    audio.end();
    audio.dispose();
  });
}

// 내 선수의 마디 (GROW_SPEC 2.4): 마디가 없거나 남의 선수의 일이면 소리가 예전 그대로이고, 마디마다 커지거나 두꺼워지고, 어떤 사건에도 던지지 않는다
await guard('내 선수의 마디', async () => {
  const audio = new AudioSys(makeCtx()), me = matchHuman.teams[0].ctrl, mate = (me + 1) % 5;
  await audio.unlock();
  const play = audio.play; let heard = [];
  audio.play = function (name, o) { heard.push([name, o && o.gain, o && o.low, o && o.pitch]); return play.call(this, name, o); };
  const at = (type, more) => ({ ...baseEvent(type, EVENT_TYPES[type], 0), x: 0, z: 0, tick: 500, ...more });
  const scenes = [[0, 'kick', { by: me, foot: 'R', cls: 'kick_shot', kind: 'shot', mag: 0.8, band: 'full' }], [1, 'kick', { by: me, foot: 'L', cls: 'kick_shot', kind: 'shot', mag: 0.8, band: 'full' }], [3, 'kick', { by: me, foot: 'R', cls: 'kick_shot', kind: 'shot', mag: 0.8, band: 'full' }],
    [2, 'touch', { by: me }], [4, 'shotCharged', { by: me, stage: 'perfect' }], [5, 'kick', { by: me, foot: 'head', cls: 'header', kind: 'shot', mag: 0.8 }], [6, 'kick', { by: me, foot: 'R', cls: 'kick_pass', kind: 'short', mag: 0.4 }], [7, 'step', { by: me, surface: '', sprint: true }],
    [9, 'swing', { by: me, kind: 'slide' }], [10, 'hit', { attacker: me, victim: 7, source: 'barge', cls: 'heavy' }], [11, 'catch', { gk: me, cls: 'gk_catch', from: 'shot' }], [12, 'trap', { by: me, cls: 'trap', kind: 'foot' }]];
  const ring = (grow, type, more) => { audio.setGrow(grow, me); audio.begin(matchHuman); audio._steps = []; heard = []; audio.onEvent(at(type, more), matchHuman); audio.ac.advance(0.6); pumpTimers(); return JSON.stringify(heard.filter((x) => !x[0].startsWith('crowd_'))); };      // 관중은 쉬는 틈이 있어 견주지 않는다
  for (const [i, type, more] of scenes) {
    const plain = ring(null, type, more), grow = (n) => Array.from({ length: 13 }, (_, k) => (k === i ? n : 0)), up = [0, 1, 3, 5].map((n) => ring(grow(n), type, more));
    if (up[0] !== plain) fail(`내 선수의 마디 ${i} ${type}: 마디가 0 인데 소리가 다름`);
    if (new Set(up).size !== 4) fail(`내 선수의 마디 ${i} ${type}: 마디마다 소리가 커지지 않음 ${up.join(' ')}`);
    const other = Object.fromEntries(Object.entries(more).map(([k, v]) => [k, v === me ? mate : v]));
    if (ring(Array(13).fill(5), type, other) !== ring(null, type, other)) fail(`내 선수의 마디 ${i} ${type}: 남의 선수의 소리가 바뀜`);
  }
  audio.setGrow(Array(13).fill(5), me); audio.begin(matchHuman);
  fed += await feedAll('내 선수의 마디', audio, matchHuman);
  audio.dispose();
});

// 발소리의 몫: 사람이 모는 선수도 한 초에 아홉 걸음까지만 울린다. 표본 경기에 열 걸음이 한 초에 몰린다는 보장이 없어(sim 을 고치면
// 표본 경기가 바뀐다) 여기서 한자리에 몰아 흘린다
await guard('발소리의 몫', async () => {
  const audio = new AudioSys(makeCtx());
  await audio.unlock();
  audio.begin(matchHuman);
  const play = audio.play; let rung = 0;
  audio.play = function (name, o) { if (name.startsWith('step')) rung++; return play.call(this, name, o); };
  const step = { ...baseEvent('step', EVENT_TYPES.step, 0), by: matchHuman.teams[0].ctrl, surface: '' };
  for (let i = 0; i < 14; i++) audio.onEvent({ ...step }, matchHuman);
  if (rung !== 9) fail(`발소리의 몫: 한 초에 열네 걸음 가운데 ${rung} 걸음이 울림 (아홉이어야 함)`);
  audio.ac.advance(1.2); pumpTimers();
  audio.onEvent({ ...step }, matchHuman);
  if (rung !== 10) fail('발소리의 몫: 한 초가 지난 뒤의 걸음이 울리지 않음');
  audio.dispose();
});

// 필살 슛의 비행 → 고요 → 만남의 한 방 → 결과. 표본 경기에 필살 세이브가 나온다는 보장이 없어(기력 배율을 고치면 사라진다) 차례를 지어 흘린다
await guard('만남의 한 방', async () => {
  const audio = new AudioSys(makeCtx());
  await audio.unlock();
  const { getSpecial } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  const save = getSpecial('eternal_pyramid');
  const m = { ...matchAI, phase: 'play', tick: 1000, clash: null, ball: { ...matchAI.ball, mode: 'special', sp: { stage: 'fly', element: 'water', id: 'great_wave', by: 1 } } };
  audio.begin(m);
  const play = audio.play; const heard = [];
  audio.play = function (name, o) { heard.push(name); return play.call(this, name, o); };
  const run = (over) => { Object.assign(m, over); audio.sync(m, 1, {}); audio.ac.advance(1 / 60); };
  audio.onEvent({ ...baseEvent('flight', EVENT_TYPES.flight, 0), phase: 'start', ticks: 40 }, m);
  for (let t = 0; t < 40; t++) run({ tick: 1000 + t });
  if (!heard.includes('sp_rise') || heard.includes('clash')) fail('만남의 한 방: 비행 동안의 소리가 틀림 ' + heard.join(' '));
  const clash = { stage: 'struggle', shooter: 1, gk: 5, shotId: 'great_wave', saveId: save.id, t: 0, len: 98, split: 34, mash: [0, 0], bar: 0, result: null, delta: null };
  for (let t = 0; t < 98; t++) run({ tick: 1040 + t, clash: { ...clash, t } });
  run({ tick: 1138, clash: { ...clash, t: 98, stage: 'result', result: 'catch', delta: -5 } });
  const n = heard.filter((x) => x === 'clash').length;
  if (n !== 1) fail(`만남의 한 방: 반반 그림이 걷힐 때 한 번이어야 하는데 ${n}번`);
  audio.dispose();
});

// match 없이 (메뉴 · 실험실에서 사건이 올 수는 없지만, 처리기가 match 를 함부로 읽지 않는지)
await guard('풀림 · match 없음', async () => {
  const audio = new AudioSys(makeCtx());
  await audio.unlock();
  fed += await feedAll('match 없음', audio, null);
  try { audio.onEvent(null, null); audio.onEvent(undefined, matchAI); } catch (err) { fail('onEvent(null) 이 던짐: ' + err.message); }
  // match.ents 에서 개체 종류를 찾는 갈래 (entType 이 없는 옛 모양)
  const withEnts = { ...matchAI, ents: [{ id: 1, type: 'wall' }, { id: 2, type: 'freeze' }] };
  fed += await feedAll('개체 목록', audio, withEnts);
  // 날아오는 상대 필살 슛을 막는 필살 세이브의 컷인 (격돌 컷인 소리 갈래). 진짜 경기 한 판에 그런 장면이 나온다는 보장이 없어
  // (AI 를 고치면 표본 경기가 바뀐다) 공의 필살 슛 주인이 상대 팀인 경기 모양을 지어 한 번 흘린다
  {
    const shooter = matchAI.players.find((p) => p.team === 0);
    const keeper = matchAI.players.find((p) => p.team === 1);
    const vsSave = { ...matchAI, ball: { ...matchAI.ball, sp: { by: shooter.id } } };
    const ev = { ...baseEvent('special', { ...EVENT_TYPES.special }, 0), phase: 'cutin', kind: 'save', ultimate: false, by: keeper.id };
    try { audio.onEvent(ev, vsSave); fed++; } catch (err) { fail('필살 세이브 컷인(상대 필살 슛) 이 던짐: ' + err.message); }
  }
  // 돌려받은 소리 손잡이의 stop
  const v = audio.play('swing_heavy', { x: 3, z: 1 });
  if (!v || typeof v.stop !== 'function') fail('play 가 stop 이 있는 손잡이를 돌려주지 않음');
  else v.stop();
  audio.dispose();
});

// ── 2. 진짜 경기 한 판 (AI 대 AI, 골든골까지) ───────────────────────────────────

const realTypes = new Set();
const musicSeen = [];
await guard('진짜 경기', async () => {
  const ctx = makeCtx();
  const audio = new AudioSys(ctx);
  await audio.unlock();
  ctx.bus.emit('audio:unlocked', {});
  ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
  const note = () => { const id = audio.info().music.id; if (musicSeen[musicSeen.length - 1] !== id) musicSeen.push(id); };
  note();
  // 비기도록 해서 골든골에 들어가게: 처음부터 같은 점수로 둘 수는 없으니, 정규 시간 끝에 점수를 맞춘 경기를 찾는다
  let m = null;
  for (let seed = 1; seed < 60 && !m; seed++) {
    const probe = sim.createMatch({ home: 'kor', away: 'fra', pitch: 'palace', seed, headless: true, humans: [], halfSeconds: 15 });
    runTo(probe, (x) => x.phase === 'ended' || x.period === 3, 40000);
    if (probe.period === 3) m = sim.createMatch({ home: 'kor', away: 'fra', pitch: 'palace', seed, headless: true, humans: [], halfSeconds: 15 });
  }
  if (!m) { notes.push('골든골로 가는 시드를 찾지 못해 보통 경기로 돈다'); m = newMatch([]); }
  audio.load({ heroIds: m.players.map((p) => p.heroId), specials: [], pitch: null });
  audio.begin(m);
  note();
  let ticks = 0;
  while (m.phase !== 'ended' && ticks < 60000) {
    sim.step(m, []);
    ticks++;
    for (const ev of m.events) {
      realTypes.add(ev.type);
      audio.onEvent(ev, m);
    }
    audio.sync(m, 1, {});
    audio.update(1 / 60, {});
    audio.ac.advance(1 / 60);
    if (ticks % 2 === 0) pumpTimers();
    note();
  }
  for (let i = 0; i < 400; i++) { audio.ac.advance(0.05); pumpTimers(); note(); }
  audio.end();
  ctx.bus.emit('match', { phase: 'end', match: m, summary: {} });
  note();
  notes.push(`진짜 경기: ${ticks} 틱, 끝 ${m.score.join(':')}, 기간 ${m.period}, 사건 종류 ${realTypes.size}, 곡 차례 ${musicSeen.join(' > ')}`);
  if (!/^menu,null,(victory|defeat),menu$/.test(musicSeen.map(String).join())) fail('곡의 차례가 메뉴 곡 → (경기: 없음) → 승리 · 패배 → 메뉴 곡이 아님: ' + musicSeen.map(String).join(' > '));
  if (musicSeen[musicSeen.length - 1] !== 'menu') fail('승리 곡 뒤 메뉴 곡으로 이어지지 않음 (마지막 ' + musicSeen[musicSeen.length - 1] + ')');
  audio.dispose();
});

// ── 3. 사람 경기의 결과 곡 (이김 → victory, 짐 → defeat, 비김 · 관전 → victory) ──

await guard('결과 곡', async () => {
  const cases = [[matchHuman, 0, 'victory'], [matchHuman, 1, 'defeat'], [matchHuman, -1, 'victory'], [matchAI, 1, 'victory']];
  for (const [m, winner, want] of cases) {
    const audio = new AudioSys(makeCtx());
    await audio.unlock();
    audio.begin(m);
    audio.onEvent({ type: 'matchEnd', winner, score: [1, 1], golden: false, judged: false, mvp: 2 }, m);
    const got = audio.info().music.id;
    if (got !== want) fail(`결과 곡: winner ${winner}, 사람 ${m.teams[0].human >= 0 ? '있음' : '없음'} → ${got} (바람 ${want})`);
    // 결과 화면으로 돌아와 메뉴 장면이 열려도 결과 곡을 끊지 않는다 (끝나면 곡의 next 인 menu 로)
    audio.ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
    if (audio.info().music.id !== want) fail('메뉴 장면이 결과 곡(' + want + ')을 끊음');
    for (let i = 0; i < 300; i++) { audio.ac.advance(0.1); pumpTimers(); }
    if (audio.info().music.id !== 'menu') fail(want + ' 뒤 menu 로 이어지지 않음: ' + audio.info().music.id);
    audio.dispose();
  }
  // 골든골과 마지막 10초의 긴장: 노래 대신 심장 박동과 낮은 북 (점수 차가 크면 마지막 10초는 조용하다)
  const audio = new AudioSys(makeCtx()), beats = [];
  await audio.unlock();
  const thump = audio._thump;
  audio._thump = function (t, g, drum) { beats.push([t, drum || 0]); return thump.call(this, t, g, drum); };
  const run = (sec) => { for (let i = 0; i < sec * 25; i++) { audio.ac.advance(0.04); pumpTimers(); } };
  const lm = { ...matchAI, clock: { ...matchAI.clock }, period: 2, phase: 'play' };
  audio.begin(lm);
  lm.score = [3, 0];
  audio.onEvent({ type: 'clock', kind: 'count', secondsLeft: 9 }, lm);
  if (beats.length) fail('점수 차가 큰데 마지막 10초의 북이 남');
  lm.score = [1, 1];
  for (const s of [9, 3]) audio.onEvent({ type: 'clock', kind: 'count', secondsLeft: s }, lm);
  if (beats.length !== 2 || !(beats[1][1] > beats[0][1] && beats[0][1] > 0)) fail('마지막 10초에 북이 다가오지 않음: ' + JSON.stringify(beats));
  beats.length = 0;
  lm.period = 3;
  audio.onEvent({ type: 'golden', stage: 0 }, lm);
  run(6);
  const slow = beats.length;
  audio.onEvent({ type: 'golden', stage: 3 }, lm);
  run(6);
  if (!(slow >= 5) || !(beats.length - slow > slow) || !beats.every((b) => b[1] > 0)) fail('골든골의 심장 박동과 북이 단계마다 빨라지지 않음: ' + slow + ' → ' + (beats.length - slow));
  if (audio.info().music.id || audio.info().want.music) fail('골든골에 노래가 나옴: ' + JSON.stringify(audio.info().music));
  audio.dispose();
});

// ── 4. 공개 API ────────────────────────────────────────────────────────────────

await guard('공개 API', async () => {
  const listed = new Set(['audio/sfx/hit_heavy.mp3', 'audio/music/match_c.mp3', 'audio/music/victory.mp3', 'audio/amb/stadium.mp3', 'audio/voice/gang_gamchan_shout.mp3', 'audio/voice/ann_goal.mp3', 'audio/voice/sp_gwiju_whirlwind.mp3']);
  const ctx = makeCtx({ listed });
  const audio = new AudioSys(ctx);
  // 잠금 전의 부탁은 기억된다
  audio.music('match_a');
  audio.ambience('waves');
  if (audio.play('hit_heavy') !== null) fail('잠금 전 play 가 null 이 아님');
  await audio.load({ heroIds: ['gang_gamchan'], specials: [{ id: 'gwiju_whirlwind' }], pitch: { id: 'beach', music: 'match_c', ambience: 'waves' } });
  await audio.unlock();
  await new Promise((r) => setTimeout(r, 0));
  if (audio.info().music.id !== 'match_a') fail('잠금 뒤 기억한 곡(match_a)이 아님: ' + audio.info().music.id);
  for (const name of SFX_NAMES) {
    for (const o of [{}, { x: 30, z: -10, gain: 0.5, pitch: 1.2 }, { ui: true }, { bus: 'crowd', delay: 0.3 }]) {
      try { audio.play(name, o); } catch (err) { fail('play(' + name + ', ' + JSON.stringify(o) + '): ' + err.message); }
      audio.ac.advance(0.05);
    }
    if (SFX_NAMES.indexOf(name) % 10 === 0) pumpTimers();
  }
  if (audio.play('no_such_sound') !== null) fail('모르는 이름의 play 가 null 이 아님');
  for (const id of [...MUSIC_IDS, null, 'no_such_track']) {
    audio.music(id, { fade: 0.2 });
    for (let i = 0; i < 40; i++) { audio.ac.advance(0.1); pumpTimers(); }
  }
  audio.music('victory');
  await new Promise((r) => setTimeout(r, 5));
  for (let i = 0; i < 300; i++) { audio.ac.advance(0.1); pumpTimers(); }
  if (audio.info().music.id !== 'menu') fail('victory(파일) 뒤 menu 로 이어지지 않음: ' + audio.info().music.id);
  audio.music('match_c');
  await new Promise((r) => setTimeout(r, 0));
  audio.music('golden');     // 소리 시험 화면: 파일로 도는 곡에 골든골 파일이 없으면 빠르게
  for (const id of ['stadium', 'village', 'waves', 'space', 'wind_cold', 'lava', 'court', 'desert_wind', 'nope', null]) audio.ambience(id);
  for (const key of ANNOUNCER_KEYS) { audio.announce(key, { force: true }); audio.ac.advance(0.3); }
  audio.announce('no_such_key');
  audio.duck(-12, 1.6); audio.duck(-3, 0.1); audio.duck(-20, 0);
  audio.setVolumes({ music: 0.2, sfx: NaN, crowd: 2, voice: -1 });
  audio.setVolumes();
  ctx.bus.emit('settings', { key: 'volume.music', value: 0.3, settings: { volume: { music: 0.3, sfx: 0.9, crowd: 0.6, voice: 0.8 } } });
  if (Math.abs(audio.info().volumes.music - 0.3) > 1e-9) fail('settings 버스의 음량이 적용되지 않음');
  ctx.bus.emit('ui:sfx', { name: 'ui_ok' });
  ctx.bus.emit('ui:sfx', {});
  ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
  ctx.bus.emit('match', { phase: 'end', match: null, summary: null });
  audio.setMuted(true); audio.play('hit_heavy'); audio.setMuted(false);
  audio.suspend();
  if (audio.unlocked !== true) fail('suspend 중의 unlocked 는 true 여야 한다 (main.js 가 잠금을 다시 걸지 않게)');
  audio.resume();
  await new Promise((r) => setTimeout(r, 0));
  // 브라우저가 스스로 재웠다(iOS 끼어들기): 다음 누름에서 깨운다
  audio.ac._set('interrupted');
  const wake = [...(winListeners.pointerdown || [])];
  if (!wake.length) fail('재워진 뒤 누름을 기다리지 않음');
  for (const fn of wake) fn();
  await new Promise((r) => setTimeout(r, 0));
  if (audio.ac.state !== 'running') fail('누름 뒤 깨지 않음: ' + audio.ac.state);
  audio.names(); audio.musicIds(); audio.info(); audio.setQuality('low'); audio.resize(1, 1, 1);
  audio.resync(matchAI);
  audio.resync(null);
  audio.begin(matchHuman); audio.sync(matchHuman, 1, {}); audio.update(0.016, {}); audio.end();
  audio.dispose();
  audio.dispose();
  // AudioContext 가 없는 곳
  const save = globalThis.window.AudioContext;
  globalThis.window.AudioContext = undefined;
  const none = new AudioSys(makeCtx({ assets: false }));
  if ((await none.unlock()) !== false) fail('AudioContext 가 없는데 unlock 이 true');
  none.onEvent({ type: 'goal', team: 0, scorer: 2, own: false }, matchAI);
  none.music('menu'); none.play('hit_heavy'); none.duck(-6, 1); none.setVolumes({ music: 0.1 }); none.suspend(); none.resume(); none.info(); none.dispose();
  globalThis.window.AudioContext = save;
});

// ── 5. 타격감 소리 줄기 (FEEL_SPEC F-06 · F-10 · F-14 · F-28 · F-32 · F-37) ───────────────────────

await guard('타격감 소리', async () => {
  const { BALANCE } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  const { STINGER_IDS } = await import(pathToFileURL(path.join(ROOT, 'src/audio/music.js')).href);
  const L = BALANCE.field.halfLength;
  const NEW_SOUNDS = ['shot_tap', 'shot_half', 'shot_full', 'shot_over', 'pass_ground', 'pass_firm', 'pass_through', 'pass_lob', 'pass_cross', 'kick_clear', 'chip',
    'kick_overhead', 'head_shot', 'touch', 'loose_pop', 'steal_light', 'tackle_clean', 'gk_block', 'smother', 'net_swish', 'near_whoosh', 'gk_dive', 'getup',
    'curve_whistle', 'knuckle_flutter', 'charge_start', 'charge_ching', 'charge_over', 'charge_auto', 'charge_cancel', 'edge_riser', 'pass_aim', 'one_two', 'beat',
    'ui_freeze_tick', 'crowd_swell', 'crowd_wow', 'crowd_oh', 'crowd_aah', 'crowd_uh', 'crowd_applause', 'crowd_murmur', 'crowd_radio', 'crowd_rumble', 'crowd_drums', 'crowd_shout'];
  for (const n of NEW_SOUNDS) if (!SFX_NAMES.includes(n)) fail('새 소리 ' + n + ' 의 조리법이 없음');
  for (const [cls, c] of Object.entries(BALANCE.feel.classes)) {
    if (c.sound && !['sp_launch', 'sp_hit', 'bounce'].includes(c.sound) && !SFX_NAMES.includes(c.sound)) fail('등급 ' + cls + ' 의 소리 ' + c.sound + ' 가 없음');
  }

  // 경기 모양을 얕게 베껴 칸만 바꾼다 (소리 층은 읽기만 한다)
  const shape = (m, over = {}) => ({ ...m, players: m.players.map((p) => ({ ...p, buf: { ...p.buf } })), ball: { ...m.ball }, time: { ...m.time }, clock: { ...m.clock }, score: [...m.score], teams: m.teams.map((t) => ({ ...t })), ...over });
  const ctx = makeCtx();
  ctx.input = { lastDevice: 'kb' };
  ctx.quality = { name: 'low' };
  const seen = [];
  ctx.bus.on('crowd:react', (p) => seen.push(p.stage + ':' + p.kind));
  const audio = new AudioSys(ctx);

  // 잠금 전에도 관중 반응의 상태는 돈다 (관중 그림이 읽는다)
  const m0 = shape(matchHuman);
  audio.begin(m0);
  audio.onEvent({ type: 'shot', by: 2, team: 0, speed: 24, onTarget: true, tick: m0.tick }, m0);
  if (audio.crowdState().stage !== 'hope') fail('잠금 전: 슛에 기대(hope) 상태가 서지 않음');
  audio.onEvent({ type: 'goal', team: 0, scorer: 2, own: false, score: [1, 0], tick: m0.tick }, m0);
  if (audio.crowdState().kind !== 'goal' || seen.join(' ') !== 'hope:hope result:goal') fail('잠금 전: 관중 반응 버스가 hope → goal 이 아님: ' + seen.join(' '));
  if (audio.stinger('goal') !== -1) fail('잠금 전 stinger 가 −1 이 아님');

  audio.comment('goal', '골!', { style: 'scream' });          // 잠금 전에는 기억만 한다
  audio.tension(2); audio.tension(0);
  await audio.unlock();
  audio.begin(m0);
  const played = [];
  const play0 = audio.play.bind(audio);
  audio.play = (name, o) => { played.push(name); return play0(name, o); };
  const reacts = [];
  const react0 = audio.crowd.react.bind(audio.crowd);
  audio.crowd.react = (k, l) => { reacts.push(k); return react0(k, l); };
  const step = (sec = 0.05) => { audio.ac.advance(sec); };
  const send = (ev, m = m0) => { played.length = 0; reacts.length = 0; audio.onEvent({ tick: m.tick, ...ev }, m); step(); return played.slice(); };
  const kick = (o) => ({ type: 'kick', by: 2, team: 0, foot: 'R', x: 5, y: 0.3, z: 0, speed: 20, ...o });

  // 슛 5단계 · 패스 종류는 서로 다른 소리 (A2)
  const bands = ['tap', 'half', 'full', 'over'].map((band) => send(kick({ kind: 'shot', cls: 'kick_shot', mag: 0.5, band }))[0]);
  bands.push(send(kick({ kind: 'shot', cls: 'kick_perfect', mag: 0.8, band: 'perfect' }))[0]);
  if (new Set(bands).size !== 5 || bands.includes(undefined)) fail('슛 5단계의 소리가 서로 다르지 않음: ' + bands.join(','));
  if (send(kick({ kind: 'shot', cls: 'kick_shot', mag: 0.5 }))[0] !== 'kick_hard') fail('band 없는 슛은 옛 소리(kick_hard)여야 함');
  const passes = ['ground', 'firm', 'through', 'lob', 'chip'].map((kind) => send(kick({ kind, cls: 'kick_pass' }))[0]);
  m0.ball.pass = { kind: 'cross' };
  passes.push(send(kick({ kind: 'lob', cls: 'kick_pass' }))[0]);
  m0.ball.pass = null;
  if (new Set(passes).size !== 6 || passes.includes(undefined)) fail('패스 종류의 소리가 서로 다르지 않음: ' + passes.join(','));
  if (send(kick({ kind: 'kickoff', cls: 'kick_pass' }))[0] !== 'kick_soft') fail('모르는 패스 종류는 등급의 소리(kick_soft)여야 함');
  if (!send({ type: 'ballPost', x: L, y: 2.4, z: 0, goal: 1, part: 'bar', speed: 20, cls: 'post' }).includes('post_clang')) fail('크로스바 소리 없음');
  ctx.input.lastDevice = 'pad';
  send(kick({ kind: 'volley', cls: 'volley', mag: 0.8 }));
  ctx.input = null;
  send(kick({ kind: 'volley', cls: 'volley', mag: 0.8 }));
  ctx.input = { lastDevice: 'kb' };
  send({ type: 'hit', attacker: 7, victim: 8, kind: 'hook', x: 0, z: 0, cls: 'heavy' });   // 사람이 끼지 않은 타격
  send({ type: 'hit', attacker: 7, victim: m0.teams[0].ctrl, kind: 'hook', x: 0, z: 0, cls: 'heavy' });

  // A3: 새 사건마다 소리(또는 관중 반응)가 하나는 난다
  const A3 = {
    net: { type: 'net', goal: 1, x: L, y: 1, z: 0, speed: 8 }, gkDive: { type: 'gkDive', gk: 5, side: 'L', h: 'mid' }, getup: { type: 'getup', by: 6, mashed: 1 },
    getup0: { type: 'getup', by: 6, mashed: 0 }, curve: { type: 'curve', by: 2, side: 1, top: 0.5 }, loose: { type: 'loose', by: 2, cause: 'hit', x: 0, y: 0, z: 0 },
    touch: { type: 'touch', by: m0.teams[0].ctrl, x: 0, z: 0, sprint: true }, touchAi: { type: 'touch', by: 8, x: 0, z: 0, sprint: false }, edge: { type: 'edge', by: 2, team: 0, x: L - 1, y: 1, z: 2 },
    passAim: { type: 'passAim', by: m0.teams[0].ctrl, to: 3, kind: 'ground' }, oneTwo: { type: 'oneTwo', a: 2, b: 3, x: 0, z: 0 }, beat: { type: 'beat', by: 2, victim: 7, how: 'dribble' },
    smother: { type: 'save', gk: 5, kind: 'smother', by: 2, x: L - 2, y: 0.3, z: 0, speed: 8 }, chip: { type: 'shot', by: 2, team: 0, style: 'chip', speed: 14, onTarget: false },
    knuckle: { type: 'shot', by: 2, team: 0, style: 'knuckle', speed: 26, onTarget: true }, nearMiss: { type: 'nearMiss', by: 2, team: 0, part: 'wide', dist: 0.6, x: L, y: 1, z: 3.4, cls: 'near_miss' },
  };
  for (const [k, ev] of Object.entries(A3)) {
    audio.ac.advance(1.5);
    const names = send(ev);
    if (!names.length && !reacts.length) fail('A3: ' + k + ' 사건에 소리가 없음');
  }
  // 서서 뺏기는 다른 두 태클만큼 무겁게 들리고(E18), 몸을 뚫은 퍼펙트 슛은 제 소리가 난다(N2)
  audio.ac.advance(1.5);
  if (!send({ type: 'steal', by: 2, from: 7, how: 'strike', x: 0, y: 0.1, z: 0, cls: 'steal' }).includes('hit_heavy')) fail('A3: 서서 뺏기에 hit_heavy 가 없음');
  audio.ac.advance(1.5);
  if (!send({ type: 'shotThrough', by: 2, body: 7, x: 0, y: 1, z: 0, speed: 24, cls: 'body_block' }).includes('shot_through')) fail('A3: shotThrough 에 shot_through 가 없음');
  send({ type: 'passAim', by: 8, to: 9, kind: 'ground' });     // 상대의 겨냥은 들리지 않는다
  if (played.length) fail('상대 팀의 passAim 에 소리가 남');

  // 도전 모드의 기술 (SHOP_SPEC 4.7 · data/ability_show.js): 기술마다 제 소리 한 묶음, 같은 틱의 보통 소리와 겹치지 않는다
  {
    const { ABILITIES } = await import(pathToFileURL(path.join(ROOT, 'src/data/abilities.js')).href);
    const { AB_SHOW } = await import(pathToFileURL(path.join(ROOT, 'src/data/ability_show.js')).href);
    const me = m0.teams[0].ctrl, was = audio.play, sig = new Map();
    let out = [];
    audio.play = (n, o) => { out.push(n + '@' + ((o && o.pitch) || 1).toFixed(2)); return was(n, o); };
    let tick = 90000;
    const say = (list) => { const m = shape(m0); m.tick = tick; m.events = list; m.ball.shot = { by: me, team: 0, onTarget: true }; reacts.length = 0; out = []; for (const e of list) audio.onEvent(e, m); step(); return out; };
    const E = (id, stage, o = {}) => ({ type: 'ability', by: me, id, stage, victim: -1, grade: '', ok: false, hum: true, x: 2, z: 1, tick, ...o });
    for (const A of ABILITIES) {
      audio.ac.advance(12); tick += 900;
      const S = AB_SHOW[A.id], shot = S.say === 'aim', head = S.say === 'now', all = [];
      if (A.cat === 'drib') {
        const st = say([{ type: 'dodge', by: me, kind: 'spin', perfect: false, x: 2, z: 1, tick }, E(A.id, 'start')]);
        all.push(...st);
        if (st.some((n) => n.startsWith('spin@'))) fail('기술 ' + A.id + ': 보통 스핀의 소리가 겹침');
        tick += 8;
        if (S.say === 'grade') {
          const hit = say([{ type: 'beat', by: me, victim: 7, how: 'dribble', x: 2, z: 1, tick }, E(A.id, 'hit', { victim: 7, grade: 'perfect' }), E(A.id, 'hit', { victim: 8, grade: 'perfect' })]);
          all.push(...hit);
          if (hit.some((n) => n.startsWith('beat@'))) fail('기술 ' + A.id + ": '제쳤다' 의 소리가 겹침");
          tick += 15;
          if (say([{ type: 'beat', by: me, victim: 7, how: 'dribble', x: 2, z: 1, tick }]).length) fail('기술 ' + A.id + ": 조금 뒤에 온 '제쳤다' 의 소리가 겹침");
          if (S.crowd && !reacts.length && !hit.some((n) => n.startsWith('crowd_'))) fail('기술 ' + A.id + ': 관중이 가만히 있음');
        }
        tick += 10;
        all.push(...say([E(A.id, 'end', { grade: 'perfect', ok: true })]));
      } else {
        const list = shot || head ? [{ type: 'kick', by: me, team: 0, kind: 'shot', cls: head ? 'header_shot' : A.id === 'ab_cannon' ? 'kick_perfect' : 'kick_shot', mag: 0.6, band: 'full', foot: head ? 'head' : 'R', x: 2, y: 1, z: 1, speed: 26, tick }] : [];
        if (A.id === 'ab_knuckle') list.push({ type: 'shot', by: me, team: 0, style: 'knuckle', speed: 26, onTarget: true, tick });
        if (A.id === 'ab_banana') list.push({ type: 'curve', by: me, side: 1, top: 0.5, tick });
        if (A.id === 'ab_cut') list.push({ type: 'steal', by: me, from: 7, how: 'intercept', x: 2, y: 0, z: 1, cls: 'steal_light', tick });
        if (A.id === 'ab_clean') list.push({ type: 'steal', by: me, from: 7, how: 'slide', x: 2, y: 0, z: 1, cls: 'tackle_clean', tick });
        list.push(E(A.id, 'start'), E(A.id, 'hit', { victim: 7 }));
        if (A.id !== 'ab_through') list.push(E(A.id, 'end', { ok: true }));
        all.push(...say(list));
        if (A.id === 'ab_cut' && all.some((x) => x.startsWith('steal_light@'))) fail('기술 ab_cut: 보통 가로채기의 소리가 겹침');
        for (const n of ['knuckle_flutter', 'curve_whistle', 'steal', 'tackle_clean', 'kick_perfect', 'head_shot']) if (all.filter((x) => x.startsWith(n + '@')).length > 1) fail('기술 ' + A.id + ': 같은 소리 ' + n + ' 가 한 틱에 둘');
        if (A.id === 'ab_through') { tick += 30; all.push(...say([E(A.id, 'end', { ok: true, victim: 3 })])); }
      }
      if (!all.length) fail('기술 ' + A.id + ' 의 소리가 없음');
      const key = [...new Set(all)].sort().join(' ');
      if (sig.has(key)) fail('기술 ' + A.id + ' 와 ' + sig.get(key) + ' 의 소리가 같음: ' + key);
      sig.set(key, A.id);
    }
    say([E('ab_none', 'start')]);                                  // 모르는 기술은 조용하다
    if (out.length) fail('모르는 기술에 소리가 남');
    // 양은 냄비(clang 이 있는 모자)를 쓰고 머리로 맞히면 '땡': 슛에도 패스에도 한 번. 다른 모자와 맨머리는 조용하다
    const own = m0.cfg, wear = (hd) => { const slots = [0, 1, 2, 3, 4].map(() => ({ def: hd ? { gear: { hd } } : {} })); m0.cfg = { ...own, home: { ...(own && own.home), slots }, away: { ...(own && own.away), slots } }; };
    const clangs = (hd, e) => { wear(hd); tick += 200; audio.ac.advance(3); return say([{ by: me, team: 0, x: 2, y: 2, z: 1, tick, ...e }]).filter((n) => n === 'post_clang@1.60').length; };
    if (clangs('hd_pot', { type: 'shot', kind: 'header', style: 'normal', speed: 18 }) !== 1 || clangs('hd_pot', { type: 'pass', to: 3, kind: 'headerPass' }) !== 1) fail('양은 냄비: 헤딩에 땡 소리가 나지 않음');
    if (clangs('hd_pop', { type: 'shot', kind: 'header', style: 'normal', speed: 18 }) || clangs('', { type: 'shot', kind: 'header', style: 'normal', speed: 18 }) || clangs('hd_pot', { type: 'pass', to: 3, kind: 'ground' })) fail('땡 소리가 냄비를 쓴 헤딩이 아닌데 남');
    m0.cfg = own;
    audio.play = was;
    m0.events = [];
    notes.push('기술 ' + sig.size + '가지의 소리가 모두 다름');
  }

  // 수비 필살기 · 특수 세이브 (PLAY3 2.8): 예고음 → 결과음. 성공과 실패의 소리는 다르고, 공격 필살기는 여기서 말하지 않는다
  const spEv = (kind, archetype, result, ok, team = 0) => ({ type: 'specialResult', by: 2, team, kind, id: 'great_stele', archetype, element: 'earth', ok, result, victim: 7, x: 0, y: 0, z: 0 });
  for (const [kind, arch, res, ok, want] of [['defense', 'shock', 'steal', true, 'sp_win'], ['defense', 'rush', 'down', true, 'sp_win'], ['defense', 'pull', 'stun', true, 'sp_win'], ['defense', 'freeze', 'freeze', true, 'sp_win'],
    ['defense', 'wall', 'steal', true, 'sp_win'], ['defense', 'wall', 'block', true, 'sp_win'], ['defense', 'wall', 'weaken', true, 'sp_win'], ['defense', 'shock', 'miss', false, 'sp_lose'], ['defense', 'wall', 'expired', false, 'sp_lose'],
    ['save', 'palm', 'save', true, 'sp_save'], ['save', 'palm', 'catch', true, 'sp_save'], ['save', 'palm', 'goal', false, 'sp_lose'], ['shot', 'x', 'goal', true, ''], ['dribble', 'x', 'steal', true, '']]) {
    const got = send(spEv(kind, arch, res, ok)).filter((n) => n.startsWith('sp_')).join(',');
    if (got !== want) fail(`필살기 결과음 ${kind} · ${arch} · ${res}: [${got}] ≠ [${want}]`);
  }
  if (!send(spEv('defense', 'shock', 'steal', true, 1)).includes('sp_lose')) fail('상대 필살기에 당했을 때 처지는 소리가 아님');
  if (!send(spEv('defense', 'shock', 'miss', false, 1)).includes('sp_win')) fail('상대 필살기를 피했을 때 오르는 소리가 아님');
  if (!send({ type: 'special', phase: 'windup', kind: 'defense', by: 2, team: 0, id: 'great_stele', x: 0, z: 0 }).includes('sp_tell')) fail('수비 필살기의 예고음이 없음');
  if (!send({ type: 'special', phase: 'windup', kind: 'shot', by: 2, team: 0, id: 'x', x: 0, z: 0 }).includes('sp_windup')) fail('필살 슛의 준비음이 없음');
  // 공을 따낸 소리 (PLAY3 2.2): 내 팀이 따냈을 때만
  const tk = (by, victim, result, how) => send({ type: 'tackle', by, victim, result, how, x: 0, z: 0 }).includes('tackle_win');
  for (const how of ['slide', 'strike', 'barge']) if (!tk(2, 7, 'clean', how)) fail('따낸 소리 없음: ' + how);
  if (tk(7, 2, 'clean', 'strike') || tk(2, 7, 'whiff', 'strike')) fail('빼앗겼거나 헛친 태클에 따낸 소리가 남');

  // 해설 자막의 목소리 자리 (F-18) · 찬스의 긴장 (F-19): 화면 알림(ui/notices.js)이 부른다
  audio.comment('superSave', '저걸 막다니, 벽입니다!', { style: 'scream' });
  audio.comment('no_such_line', '없는 줄');
  audio.setMuted(true);
  audio.comment('goal', '음소거 중의 큰 줄', { style: 'scream' });
  audio.comment('superSave', '음소거 중의 줄');
  if (!audio.voice.lastLine || audio.voice.lastLine.line !== '음소거 중의 줄') fail('음소거 중의 해설 줄을 기억하지 않음');
  audio.setMuted(false);
  const swells = []; const swell0 = audio.crowd.swell.bind(audio.crowd);
  audio.crowd.swell = (a, b) => { swells.push(a); return swell0(a, b); };
  for (const lv of [0, 1, 1, 2, 3, 0]) { audio.tension(lv); step(0.2); }
  audio.crowd.swell = swell0;
  if (swells.length !== 3 || !(swells[1] > swells[0])) fail('찬스 긴장: 단계가 오를 때만 관중이 부풀어야 함 [' + swells.join(',') + ']');

  // 슛 게이지: 시작 음 → pf 에 들어서는 바로 그 틱의 '칭' → 넘침 · 자동 · 취소
  const who = m0.teams[0].ctrl;
  const cm = shape(m0);
  cm.players[who].state = 'charge';
  cm.players[who].x = L - 6 * cm.teams[0].dir * cm.teams[0].dir;
  cm.players[who].x = (L - 6) * cm.teams[0].dir;
  if (!send({ type: 'shotCharged', by: who, stage: 'start', pf: 40, pt: 46 }, cm).includes('charge_start')) fail('충전 시작 음이 없음');
  if (!reacts.includes('charge')) fail('상대 진영에서의 충전에 관중이 부풀지 않음');
  const chings = [];
  for (const tk of [38, 39, 40, 41, 42]) { played.length = 0; cm.players[who].stateTick = tk; audio.sync(cm, 1, {}); if (played.includes('charge_ching')) chings.push(tk); step(); }
  if (chings.join(',') !== '40') fail("'칭' 이 pf(40) 틱에 한 번이 아님: [" + chings.join(',') + ']');
  if (send({ type: 'shotCharged', by: who, stage: 'perfect', pf: 40, pt: 46 }, cm).includes('charge_ching')) fail("상태로 이미 낸 '칭' 을 사건에서 또 냄");
  if (!send({ type: 'shotCharged', by: who, stage: 'over', pf: 40, pt: 46 }, cm).includes('charge_over')) fail('넘침 경고음이 없음');
  if (!send({ type: 'shotCharged', by: who, stage: 'auto', pf: 40, pt: 46 }, cm).includes('charge_auto')) fail('자동 발사음이 없음');
  cm.players[8].state = 'charge';
  send({ type: 'shotCharged', by: 8, stage: 'start' }, cm);                           // AI 의 충전 (자기 진영, pf 없는 옛 사건)
  audio.sync(cm, 1, {});
  if (!send({ type: 'shotCharged', by: 8, stage: 'perfect', pf: 40, pt: 46 }, cm).includes('charge_ching')) fail("사건의 '칭' 이 없음");
  send({ type: 'shotCharged', by: 8, stage: 'start', pf: 40, pt: 46 }, cm);
  send(kick({ by: 8, team: 1, kind: 'shot', cls: 'kick_shot', band: 'half' }), cm);   // 찼다: 충전 음을 끊는다
  send({ type: 'shotCharged', by: who, stage: 'start', pf: 40, pt: 46 }, cm);
  if (!send({ type: 'shotCharged', by: who, stage: 'cancel', pf: 40, pt: 46 }, cm).includes('charge_cancel')) fail('취소음이 없음');
  send({ type: 'shotCharged', by: who, stage: 'start', pf: 40, pt: 46 }, cm);
  cm.players[who].state = 'free';
  audio.sync(cm, 1, {});                                                              // 충전이 풀렸다
  if (!send({ type: 'shotCharged', by: who, stage: 'perfect', pf: 40, pt: 46 }, cm).includes('charge_ching')) fail("충전 상태를 읽지 못한 경기(회전목마 등)에서 사건의 '칭' 이 없음");
  if (send({ type: 'shotCharged', by: who, stage: 'perfect', pf: 40, pt: 46 }, cm).includes('charge_ching')) fail("'칭' 이 한 충전에 두 번 남");
  send({ type: 'shotCharged', by: who, stage: 'start', pf: 40, pt: 46 }, cm);
  send({ type: 'shotCharged', by: who, stage: 'start', pf: 40, pt: 46 }, shape(cm, { players: [] }));

  // 정지 중 누름의 딸깍 (F-37): 선입력이 차오른 프레임, 정지 · 연출 중에만
  const fm = shape(m0);
  const press = (hitStop, cine, key) => { played.length = 0; fm.time.hitStop = hitStop; fm.cine = cine; fm.players[who].buf[key] = 8; audio.sync(fm, 1, {}); fm.players[who].buf[key] = 0; audio.sync(fm, 1, {}); step(); return played.includes('ui_freeze_tick'); };
  audio.sync(fm, 1, {});
  if (press(0, null, 'a')) fail('정지가 아닌데 누름 딸깍이 남');
  if (!press(6, null, 'a')) fail('정지 중 누름에 딸깍이 없음');
  if (!press(0, { kind: 'cutin' }, 's')) fail('연출 중 누름에 딸깍이 없음');
  audio.sync(shape(m0, { teams: null }), 1, {});
  audio.sync(null, 1, {});

  // 관중 두 단계 (F-10): 기대 → 결과는 반드시, 문은 같은 종류끼리만
  const rm = shape(m0);
  const at = (t) => { rm.tick = t; return rm; };
  const expect = (label, got, want) => { if (got.join(',') !== want) fail('관중 ' + label + ': [' + got.join(',') + '] ≠ [' + want + ']'); };
  let T0 = rm.tick + 1000;
  const shot = { type: 'shot', by: 2, team: 0, speed: 26, onTarget: true };
  for (const [res, want] of [[{ type: 'save', gk: 5, kind: 'catch' }, 'catch'], [{ type: 'save', gk: 5, kind: 'parry' }, 'parry'], [{ type: 'save', gk: 5, kind: 'block', cls: 'gk_block' }, 'block'],
    [{ type: 'save', gk: 5, kind: 'parry', super: true }, 'superSave'], [{ type: 'save', gk: 5, kind: 'odd' }, 'catch'], [{ type: 'catch', gk: 5, from: 'shot', cls: 'gk_catch' }, 'catch'], [{ type: 'parry', gk: 5, cls: 'gk_parry' }, 'parry'],
    [{ type: 'ballPost', x: L, y: 1, z: 2.75, part: 'post', cls: 'post' }, 'post'], [{ type: 'nearMiss', by: 2, part: 'wide', dist: 0.5, cls: 'near_miss' }, 'nearMiss'],
    [{ type: 'ballBody', victim: 7, by: 2, block: true, cls: 'body_block' }, 'block'], [{ type: 'ballWall', x: L, y: 1, z: 3.5, part: 'fence', cls: 'fence' }, 'nearMiss'],
    [{ type: 'ballWall', x: L, y: 1, z: 9, part: 'fence', cls: 'fence' }, 'miss'], [{ type: 'ballWall', x: L, y: 1, z: 1, part: 'fence', cls: 'fence' }, 'nearMiss'],
    [{ type: 'clash', stage: 'result', result: 'parry', cls: 'clash' }, 'parry'], [{ type: 'goal', team: 1, scorer: 7, own: false, score: [0, 1] }, 'awayGoal'], [{ type: 'goal', team: 0, scorer: 7, own: true, score: [0, 2] }, 'ownGoal']]) {
    T0 += 20;                                    // 앞 결과에서 0.33초 뒤 — 옛 공용 문(0.8 · 1.2초)이면 삼켜졌다
    send(shot, at(T0)); expect('기대', reacts, 'hope');
    send(res, at(T0 + 18)); expect(res.type + (res.kind ? ':' + res.kind : ''), reacts.filter((k) => k !== 'heavy'), want);
  }
  // 기대 없이 같은 종류가 잇따르면 한 번만, 다른 종류는 막지 않는다
  T0 += 500;
  send({ type: 'ballPost', x: L, y: 1, z: 2.75, part: 'post', cls: 'post' }, at(T0)); expect('골대 1', reacts, 'post');
  send({ type: 'ballPost', x: L, y: 1, z: 2.75, part: 'post', cls: 'post' }, at(T0 + 10)); expect('골대 2 (문)', reacts, '');
  send({ type: 'save', gk: 5, kind: 'catch' }, at(T0 + 12)); expect('골대 뒤 캐치', reacts, 'catch');
  send({ type: 'catch', gk: 5, from: 'shot', cls: 'gk_catch' }, at(T0 + 12)); expect('같은 틱의 catch 사건', reacts, '');
  send({ type: 'parry', gk: 5, cls: 'gk_parry' }, at(T0 + 12)); expect('같은 틱의 parry 사건', reacts, '');
  send({ type: 'catch', gk: 5, from: 'pass', cls: 'gk_catch' }, at(T0 + 200)); expect('패스를 잡음', reacts, '');
  send({ type: 'ballBody', victim: 7, by: 2, block: true, cls: 'body_block' }, at(T0 + 210)); expect('기대 없는 몸막기', reacts, '');
  send({ type: 'ballWall', x: L, y: 1, z: 3, part: 'fence', cls: 'fence' }, at(T0 + 220)); expect('기대 없는 벽', reacts, '');
  send({ type: 'nearMiss', by: 2, part: 'wide', dist: 0.5, cls: 'near_miss' }, at(T0 + 300)); expect('아까운 슛', reacts, 'nearMiss');
  send({ type: 'nearMiss', by: 2, part: 'wide', dist: 0.5, cls: 'near_miss' }, at(T0 + 310)); expect('아까운 슛 겹침', reacts, '');
  // 탄식한 공이 뒤 울타리에 닿으면 웅성임으로 가라앉는다 — 한 번, 상태는 탄식 그대로
  send({ type: 'ballWall', x: L, y: 1, z: 3.4, part: 'fence', cls: 'fence' }, at(T0 + 311)); expect('탄식 뒤 울타리', reacts, 'settle');
  if (audio.crowdState().kind !== 'nearMiss') fail('탄식 뒤 울타리: 관중 상태가 nearMiss 가 아님 (' + audio.crowdState().kind + ')');
  send({ type: 'ballWall', x: L, y: 0.4, z: 3.8, part: 'fence', cls: 'fence' }, at(T0 + 316)); expect('울타리 두 번째', reacts, '');
  send({ type: 'special', phase: 'release', kind: 'shot', team: 0, by: 2, id: 'x', element: 'fire', cls: 'special_release' }, at(T0 + 400)); expect('필살 슛 (조용한 기대)', reacts, 'special');
  send({ type: 'edge', by: 2, team: 0, x: L - 1, y: 1, z: 2 }, at(T0 + 402)); expect('필살 뒤 테두리 (숨 죽임)', reacts, 'edge');
  send({ type: 'edge', by: 2, team: 0, x: L - 1, y: 1, z: 2 }, at(T0 + 403)); expect('테두리 겹침 (한 기대에 한 번)', reacts, '');
  send({ type: 'kickoff', team: 0, period: 9 }, at(T0 + 410));
  send({ type: 'edge', by: 2, x: L - 1, y: 1, z: 2 }, at(T0 + 500)); expect('테두리 예고', reacts, 'hope');
  // 상태에서: 슛 사건 없이 골문으로 날아가는 공 → 기대, 골라인 밖으로 → 빗나감 / 아무 일 없음 → 가라앉음
  const fly = (t, o) => { reacts.length = 0; Object.assign(rm.ball, { owner: -1, x: 0, y: 0.5, z: 0, vx: 0, vy: 0, vz: 0 }, o); rm.tick = t; rm.phase = 'play'; audio.sync(rm, 1, {}); step(); return reacts.slice(); };
  T0 += 1000;
  fly(T0, { x: L - 8, z: 3.4, vx: 26 });                    // 앞의 테두리 기대가 아직 걸려 있다 → 가라앉음부터
  expect('시간 초과', reacts, 'settle');
  expect('날아가는 공', fly(T0 + 40, { x: L - 8, z: 3.4, vx: 26 }), 'hope');
  expect('같은 공 (한 번만)', fly(T0 + 41, { x: L - 7.5, z: 3.4, vx: 26 }), '');
  expect('골라인 직전 (숨 죽임)', fly(T0 + 50, { x: L - 3.5, z: 3.4, vx: 26 }), 'edge');
  expect('숨 죽임은 한 번', fly(T0 + 52, { x: L - 2.6, z: 3.4, vx: 26 }), '');
  expect('골라인 밖 (아까움)', fly(T0 + 58, { x: L - 0.1, z: 3.4, vx: 26 }), 'nearMiss');
  expect('바로 뒤', fly(T0 + 59, { x: L - 2, z: 3.4, vx: -20 }), '');
  expect('반대 골문 쪽', fly(T0 + 200, { x: -(L - 8), z: -1, vx: -22 }), 'hope');
  expect('멀리 벗어남', fly(T0 + 215, { x: -(L - 0.1), z: -9, vx: -22 }), 'miss');
  expect('느린 공', fly(T0 + 400, { x: L - 8, z: 0, vx: 6 }), '');
  expect('먼 공', fly(T0 + 401, { x: 0, z: 0, vx: 30 }), '');
  expect('골문을 벗어난 방향', fly(T0 + 402, { x: L - 8, z: 0, vx: 20, vz: 30 }), '');
  expect('주인이 있는 공', fly(T0 + 403, { x: L - 8, z: 0, vx: 26, owner: 2 }), '');
  expect('다시 날아감', fly(T0 + 500, { x: L - 8, z: 0, vx: 26 }), 'hope');
  expect('아직 기다림', fly(T0 + 520, { x: L - 4, z: 0, vx: 2 }), '');
  expect('되감긴 틱', fly(T0 + 400, { x: L - 4, z: 0, vx: 2 }), '');
  expect('다시 날아감 2', fly(T0 + 600, { x: L - 8, z: 0, vx: 26 }), 'hope');
  rm.phase = 'goal'; rm.tick = T0 + 700; audio.sync(rm, 1, {});
  rm.phase = 'kickoff'; rm.tick = T0 + 800; audio.sync(rm, 1, {}); audio.sync(rm, 1, {});
  audio.sync(shape(rm, { ball: null }), 1, {});
  if (!seen.includes('result:nearMiss') || !seen.includes('result:settle')) fail("bus 'crowd:react' 에 결과가 다 나가지 않음");

  // 막판 (F-19): 마지막 60초 박자 박수. 스팅어 (F-32)
  const lm = shape(m0, { phase: 'play', period: 2 });
  lm.score = [1, 1];
  const left = (sec) => { lm.clock.limit = 6000; lm.clock.ticks = 6000 - sec * 60; audio.sync(lm, 1, {}); for (let i = 0; i < 30; i++) { audio.ac.advance(0.1); pumpTimers(); } return audio.info(); };
  if (left(90).late !== 0) fail('90초 남았는데 막판');
  if (left(50).late !== 1) fail('마지막 60초가 막판이 아님');
  lm.score = [3, 0];
  if (left(20).late !== 0) fail('점수 차가 큰데 막판');
  lm.score = [1, 1];
  left(20);
  audio.onEvent({ type: 'clock', kind: 'count', secondsLeft: 9 }, lm);
  for (let i = 0; i < 30; i++) { audio.ac.advance(0.1); pumpTimers(); }
  audio.onEvent({ type: 'whistle', kind: 'full' }, lm);
  for (const id of STINGER_IDS) { if (!(audio.stinger(id) > 0)) fail('스팅어 ' + id + ' 가 나지 않음'); audio.ac.advance(1.3); }
  if (audio.stinger('no_such_stinger') !== -1) fail('모르는 스팅어가 −1 이 아님');
  // 골의 스팅어: 역전골 · 연계 골 · 골든골
  const stings = [];
  const st0 = audio.stinger.bind(audio);
  audio.stinger = (k, l) => { stings.push(k); return st0(k, l); };
  const goal = (team, score, more) => { stings.length = 0; audio.onEvent({ type: 'goal', team, scorer: team ? 7 : 2, own: false, score, tick: 50000, cls: 'goal', x: L, y: 1, z: 0, ...more }, m0); audio.ac.advance(3); return stings.join(','); };
  if (goal(1, [0, 1]) !== 'goal') fail('첫 골의 스팅어가 goal 이 아님');
  if (goal(0, [1, 1]) !== 'goal') fail('동점골의 스팅어가 goal 이 아님');
  if (goal(0, [2, 1]) !== 'comeback') fail('역전골의 스팅어가 comeback 이 아님');
  audio.onEvent({ type: 'oneTwo', a: 2, b: 3, x: 0, z: 0, tick: 49900 }, m0);
  if (goal(0, [3, 1]) !== 'combo') fail('원투 뒤 골의 스팅어가 combo 가 아님');
  if (goal(0, [4, 1], { golden: true }) !== 'golden') fail('골든골의 스팅어가 golden 이 아님');
  if (goal(0, [4, 1], { own: true }) !== '') fail('자책골에 스팅어가 남');
  goal(0, null, { tick: 90000 });
  audio.stinger = st0;

  // 골문 앞의 큰 순간들 (POLISH_SPEC 4.1 · 4.2 · 4.3): 사건마다 한 번, 정해진 틈을 지킨다
  {
    const was = audio.play, me = m0.teams[0].ctrl, foe = 7;
    let out = [], tick = 200000;
    audio.play = (n, o) => { out.push({ n, g: (o && o.gain) ?? 1, d: (o && o.delay) || 0 }); return was(n, o); };
    const core = { ...(m0.core || {}), alive: 0 };
    const at = (o = {}) => shape(m0, { tick, phase: 'play', core, events: [], ...o });
    const say = (list, o = {}) => { const m = at(o); m.events = list; out = []; reacts.length = 0; for (const e of list) audio.onEvent({ tick, ...e }, m); step(); return out.map((x) => x.n); };
    const count = (n) => out.filter((x) => x.n === n).length;
    const wait = (ticks) => { tick += ticks; audio.ac.advance(ticks / 60); };
    audio.begin(at());
    // 골라인에서 걷어냄: 600틱에 한 번
    const LC = { type: 'lineClear', by: 5, team: 1, how: 'body', x: L - 0.2, y: 0.4, z: 0.6 };
    say([LC]);
    if (count('block_thud') !== 1 || count('sub_thump') !== 1 || reacts.join() !== 'line' || count('crowd_uh') !== 1 || count('crowd_applause') !== 1) fail('골라인에서 걷어냄: 소리가 사건마다 한 번이 아님: ' + out.map((x) => x.n).join());
    if (Math.abs(out.find((x) => x.n === 'crowd_uh').d - 0.2) > 0.02) fail('골라인에서 걷어냄: 관중이 12틱 뒤가 아님');
    wait(300); if (say([LC]).length) fail('골라인에서 걷어냄: 600틱 안에 다시 남');
    wait(320); if (!say([{ ...LC, how: 'kick', team: 0, by: me }]).includes('block_thud')) fail('골라인에서 걷어냄: 600틱 뒤에 나지 않음');
    // 완벽한 태클: 사람이 낀 것만 큰 몫. 한 사건에 한 번씩, 두 음의 크기는 여느 태클보다 작다
    const TK = (o) => { const e = { type: 'tackle', by: me, result: 'clean', victim: foe, x: 1, z: 0, how: 'slide', deliberate: true, ...o }; return [e, { type: 'steal', by: e.by, from: e.victim, how: 'slide', x: 1, y: 0.1, z: 0, cls: 'tackle_clean' }]; };
    wait(900); say(TK({}));
    const plain = out.find((x) => x.n === 'tackle_win');
    if (!plain || count('sub_thump')) fail('여느 태클의 소리가 달라짐: ' + out.map((x) => x.n).join());
    wait(900); say(TK({ perfect: true }));
    if (count('tackle_clean') !== 1 || count('tackle_win') !== 1 || count('sub_thump') !== 1) fail('완벽한 태클: 소리가 사건마다 한 번이 아님: ' + out.map((x) => x.n).join());
    if (!(out.find((x) => x.n === 'tackle_win').g < plain.g)) fail('완벽한 태클: 두 음이 여느 태클보다 작지 않음');
    if (count('crowd_applause') !== 1) fail('완벽한 태클에 관중의 대답이 없음');
    wait(120); say(TK({ perfect: true })); if (count('crowd_applause')) fail('완벽한 태클: 관중이 180틱 안에 다시 답함');
    wait(900); say(TK({ perfect: true, by: foe, victim: 2 === me ? 3 : 2, deliberate: false })); if (count('sub_thump')) fail('컴퓨터끼리의 완벽한 태클에 큰 몫이 남');
    wait(900); say(TK({ perfect: true, by: foe, victim: me, deliberate: false })); if (count('sub_thump') !== 1 || count('tackle_win')) fail('내가 당한 완벽한 태클의 소리가 다름: ' + out.map((x) => x.n).join());
    // 어깨로 밀어 공을 떼어 냄: '퍽' 대신 어깨 소리와 2틱 뒤의 낮은 울림, 180틱에 한 번. 떼어 내지 못한 어깨치기는 전과 같다
    const BG = (o = {}) => [{ type: 'hit', attacker: me, by: me, victim: foe, source: 'barge', kind: 'barge', cls: 'heavy', dmg: 0, x: 1, y: 1, z: 0, dx: 1, dz: 0 }, ...(o.lost ? [] : [{ type: 'tackle', by: me, result: 'clean', victim: foe, x: 1, z: 0, how: 'barge', deliberate: true }, { type: 'steal', by: me, from: foe, how: 'barge', x: 1, y: 0.1, z: 0, cls: 'steal' }])];
    wait(900); say(BG({ lost: true })); if (count('hit_heavy') !== 1 || count('shoulder')) fail('공을 떼어 내지 못한 어깨치기의 소리가 달라짐: ' + out.map((x) => x.n).join());
    wait(900); say(BG()); if (count('shoulder') !== 1 || count('sub_thump') !== 1 || count('hit_heavy')) fail('어깨로 떼어 냄: 소리가 다름: ' + out.map((x) => x.n).join());
    if (Math.abs(out.find((x) => x.n === 'sub_thump').d - 2 / 60) > 0.001) fail('어깨로 떼어 냄: 낮은 울림이 2틱 뒤가 아님');
    wait(100); say(BG()); if (count('shoulder') || !count('hit_heavy')) fail('어깨로 떼어 냄: 180틱 안에 다시 남');
    // 등지고 받기 240틱 · 제침 · 1대1과 연속 선방 · 맨손
    const TR = { type: 'trap', by: me, kind: 'foot', press: true, x: 0, y: 0.1, z: 0, speed: 9, cls: 'trap' };
    wait(300); if (say([TR]).join() !== 'trap,touch') fail('등지고 받기의 소리가 trap · touch 가 아님: ' + out.map((x) => x.n).join());
    wait(100); if (say([{ ...TR, by: 8 }]).includes('touch')) fail('등지고 받기: 240틱 안에 다시 남');
    wait(300); say([{ type: 'beat', by: me, victim: foe, how: 'dribble', real: false }]); if (out.length) fail('진짜가 아닌 제침에 소리가 남');
    wait(300); if (!say([{ type: 'beat', by: me, victim: foe, how: 'dribble', real: true }]).includes('beat')) fail('진짜 제침에 소리가 없음');
    for (const [kind, lone, want] of [['smother', 1, 'smother,save_now'], ['parry', 0, 'parry_slap,save_now'], ['catch', 1, 'save_now']]) {
      wait(600); say([{ type: 'save', gk: 0, kind, by: foe, x: -L + 1, y: 0.5, z: 0, speed: 20, ...(lone ? { lone: true } : { twice: true }) }]);
      if (out.map((x) => x.n).filter((n) => !n.startsWith('crowd_')).join() !== want) fail(`1대1 · 연속 선방(${kind})의 소리가 ${want} 가 아님: ` + out.map((x) => x.n).join());
    }
    for (const [bare, gk] of [[true, 0], [true, 5], [false, 0]]) { wait(600); if (say([{ type: 'clash', stage: 'result', shooter: gk ? me : foe, gk, shotId: 'x', result: 'parry', x: 0, y: 1, z: 0, cls: 'clash', bare }]).includes('save_now') !== bare) fail('맨손으로 막음: save_now 가 ' + bare + ' 이어야 함'); }
    // 맨손의 고리: 놓친 소리는 그 슛이 골이 되었을 때만, 제때 눌러 막았으면 띠가 바꾸지 않은 막음에도 큰 손바닥 소리
    const RG = (o) => ({ type: 'gkPrompt', team: 0, gk: 0, kind: 'bare', stage: 'show', grade: null, ...o }), HIT = (o) => ({ type: 'clash', stage: 'result', shooter: foe, gk: 0, shotId: 'x', result: 'parry', x: 0, y: 1, z: 0, cls: 'clash', bare: false, ...o });
    for (const [what, evs, miss, slap] of [
      ['누르지 않고 골', [RG(), RG({ stage: 'expire' }), HIT({ result: 'goal' })], 1, 0], ['누르지 않고 막음', [RG(), RG({ stage: 'expire' }), HIT()], 0, 0],
      ['제때 누르고 막음', [RG(), RG({ stage: 'press', grade: 'good' }), HIT()], 0, 1], ['제때 누르고 골', [RG(), RG({ stage: 'press', grade: 'perfect' }), HIT({ result: 'goal' })], 0, 0],
      ['빗나가게 누르고 막음', [RG(), RG({ stage: 'press', grade: 'miss' }), HIT()], 0, 0], ['상대의 골키퍼', [RG({ team: 1, gk: 5 }), RG({ team: 1, gk: 5, stage: 'press', grade: 'good' }), HIT({ shooter: me, gk: 5 })], 0, 0],
      ['여느 슛의 고리를 놓침', [RG({ kind: 'normal' }), RG({ kind: 'normal', stage: 'expire' })], 0, 0],
    ]) {
      wait(600); const got = [0, 0];
      for (const e of evs) { say([e]); if (e.type === 'clash' || e.stage === 'expire') { got[0] += count('prompt_miss'); got[1] += count('save_now'); } wait(20); }
      if (got[0] !== miss || got[1] !== slap) fail(`맨손의 고리(${what}): 놓친 소리 ${got[0]} (${miss}) · 손바닥 ${got[1]} (${slap})`);
    }
    // 살아 있는 공: 300틱에 한 번, 필살 슛 · 컷인 동안은 없음
    const live = (alive, o = {}) => { core.alive = alive; const m = at(o); out = []; reacts.length = 0; audio.sync(m); step(); return reacts.join(); };
    wait(600); live(0);
    if (live(90) !== 'alive' || count('loose_pop') !== 1 || count('crowd_swell') !== 1) fail('살아 있는 공: 소리 하나와 작은 솟음이 아님: ' + out.map((x) => x.n).join());
    wait(10); if (live(80)) fail('살아 있는 공: 한 번 튄 공에 두 번 남');
    live(0); wait(100); if (live(90)) fail('살아 있는 공: 300틱 안에 다시 남');
    live(0); wait(300); if (live(90, { cine: { kind: 'cutin' } })) fail('살아 있는 공: 컷인 동안에 남');
    live(0);
    // 마지막 공격: 버저 하나. 이어서 나간 슛에는 다시 울리지 않는다. 박동은 끝나면 멎는다
    wait(600); say([{ type: 'clock', kind: 'last', team: 0 }]); if (count('buzzer') !== 1 || count('crowd_drums') !== 1) fail('마지막 공격: 버저 하나와 북이 아님: ' + out.map((x) => x.n).join());
    const thumps = []; const thump0 = audio._thump; audio._thump = function (t, g, d) { thumps.push(g); return thump0.call(this, t, g, d); };
    const lm = at({ period: 2, clock: { ...m0.clock, last: 0 } }); audio._dir.golden = -1; audio.sync(lm);
    for (let i = 0; i < 40; i++) { audio.ac.advance(0.05); pumpTimers(); }
    if (thumps.length < 2) fail('마지막 공격: 심장 박동이 없음');
    lm.clock.last = -1; thumps.length = 0;
    for (let i = 0; i < 40; i++) { audio.ac.advance(0.05); pumpTimers(); }
    if (thumps.length) fail('마지막 공격이 끝났는데 박동이 이어짐');
    wait(60); if (say([{ type: 'clock', kind: 'buzzer', secondsLeft: 0 }]).includes('buzzer')) fail('마지막 공격 뒤의 슛에 버저가 다시 울림');
    wait(600); if (!say([{ type: 'clock', kind: 'buzzer', secondsLeft: 0 }]).includes('buzzer')) fail('마지막 공격이 없던 반의 버저가 사라짐');
    // '버저비터!' 는 슛이 나갈 때가 아니라 들어간 뒤에 외친다. 시간이 남은 골과 골든골은 '골!'
    const cries = [], cry0 = audio.voice.announce; audio.voice.announce = function (k, o) { cries.push(k); return cry0.call(this, k, o); };
    const UP = { ...m0.clock, limit: 3600, ticks: 3620 }, GO = { type: 'goal', team: 0, scorer: me, assist: -1, own: false, score: [1, 0] };
    for (const [o, ev, want] of [[{ period: 2, clock: UP }, { type: 'clock', kind: 'buzzer', secondsLeft: 0 }, ''], [{ period: 2, clock: UP }, GO, 'buzzer'], [{ period: 1, clock: UP }, { ...GO, team: 1, scorer: foe, score: [0, 1] }, 'buzzer'], [{ period: 2, clock: { ...UP, ticks: 3000 } }, GO, 'goal'], [{ period: 3, clock: { ...UP, limit: 0, ticks: 0 } }, GO, 'goal'], [{ period: 2, clock: UP }, { ...GO, own: true }, 'ownGoal']]) {
      wait(900); cries.length = 0; const m = at(o); audio.sync(m); say([ev], o); if (cries.join() !== want) fail(`외침이 '${want}' 가 아님 (${ev.type}, ${o.period}번째 반): ` + cries.join());
    }
    delete audio.voice.announce; if (audio.voice.announce !== cry0) audio.voice.announce = cry0;
    // 상대의 1대1: 박동이 절반
    audio.tension(0); thumps.length = 0; audio.tension(2); const full = thumps[0]; audio.tension(0); thumps.length = 0; audio.tension(2, true); audio.tension(0);
    if (!full || Math.abs(thumps[0] / full - 0.5) > 1e-6) fail('상대의 1대1: 박동이 절반이 아님');
    delete audio._thump;
    // 따라붙는 팀: 다음 킥오프부터 1,200틱, 한 경기에 두 번
    audio.begin(at());
    const goal2 = (team, score) => { wait(200); audio.onEvent({ type: 'goal', team, scorer: team ? 7 : 2, own: false, score, x: L, y: 1, z: 0, tick }, at({ score, phase: 'goal' })); wait(400); audio.onEvent({ type: 'whistle', kind: 'kickoff', tick }, at({ score })); return audio.crowd.rally; };
    if (goal2(1, [0, 1])) fail('따라붙는 팀: 앞서 가는 골에 응원이 커짐');
    if (goal2(1, [0, 2])) fail('따라붙는 팀: 달아나는 골에 응원이 커짐');
    if (!goal2(0, [1, 2])) fail('따라붙는 팀: 한 골 차로 좁힌 골에 응원이 커지지 않음');
    out = []; for (let i = 0; i < 300; i++) { audio.ac.advance(0.05); if (i % 3 === 0) { tick += 9; audio.sync(at({ score: [1, 2] })); } pumpTimers(); }
    if (count('crowd_applause') + count('crowd_swell') < 2) fail('따라붙는 팀: 박수와 솟음이 없음');
    if (!audio.crowd.rally) fail('따라붙는 팀: 1,200틱 전에 그침');
    wait(400); audio.sync(at({ score: [1, 2] })); if (audio.crowd.rally) fail('따라붙는 팀: 1,200틱 뒤에도 커져 있음');
    if (!goal2(0, [2, 2])) fail('따라붙는 팀: 동점골에 응원이 커지지 않음');
    if (goal2(1, [2, 3]) || goal2(0, [3, 3])) fail('따라붙는 팀: 한 경기에 두 번을 넘음');
    audio.play = was;
    audio.begin(m0);
  }

  // 골든골의 심장 박동: 경기 중에만
  const nodes0 = audio.ac._nodes ? audio.ac._nodes : 0;
  const gm = shape(m0, { phase: 'play', period: 3 });
  audio.onEvent({ type: 'golden', stage: 1 }, gm);
  for (let i = 0; i < 60; i++) { audio.ac.advance(0.05); pumpTimers(); }
  audio.ac.advance(5); pumpTimers();                                    // 오래 멈췄다 깨어남
  gm.phase = 'goal';
  for (let i = 0; i < 10; i++) { audio.ac.advance(0.05); pumpTimers(); }
  void nodes0;

  // 동시 소리 상한 (화질 low = 24): C 는 끊기고 A 는 남는다
  audio.play = play0;
  audio.ac.advance(10); pumpTimers();
  const LONG = ['cutin_ult', 'summon_appear'];
  for (let i = 0; i < 12; i++) { audio.play(LONG[i % 2], { tier: 'A' }); audio.ac.advance(0.031); }
  for (let i = 0; i < 40; i++) { audio.play(SFX_NAMES[(i * 7) % SFX_NAMES.length], {}); audio.ac.advance(0.005); }
  const cap = BALANCE.feel.audio.voiceCap.low;
  if (audio.info().voices > cap) fail('동시 소리가 상한(' + cap + ')을 넘음: ' + audio.info().voices);
  if (!audio._voices.slice(0, 12).every((v) => v.rank === 2 && LONG.includes(v.name))) fail('A 등급 소리가 끊김: ' + audio._voices.map((v) => v.rank).join(''));
  for (let i = 0; i < 44; i++) { audio.play(LONG[i % 2], { tier: 'S' }); audio.ac.advance(0.031); }
  if (audio.info().voices > 48) fail('A · S 소리도 맨 위 상한(48)은 넘지 않아야 함: ' + audio.info().voices);
  audio.ac.advance(0.05);
  if (audio.play('hit_light', {}) !== null) fail('A · S 로 가득 찼는데 C 소리가 남');
  ctx.quality = null;
  audio.ac.advance(10); pumpTimers();
  audio.end();

  // 관중이 없는 경기장: 그 경기장의 대신 소리 (달 · 화산 · 사막)
  for (const pitch of ['moon', 'volcano', 'desert', 'beach']) {
    const pm = shape(m0, { cfg: { ...m0.cfg, pitch } });
    audio.begin(pm);
    const names = [];
    audio.play = (name, o) => { names.push(name); return play0(name, o); };
    audio.onEvent({ type: 'shot', by: 2, team: 0, speed: 26, onTarget: true, tick: 10 }, shape(pm, { tick: 10 }));
    audio.onEvent({ type: 'goal', team: 0, scorer: 2, own: false, score: [1, 0], tick: 20 }, shape(pm, { tick: 20 }));
    audio.onEvent({ type: 'ballPost', x: L, y: 1, z: 2.75, part: 'post', cls: 'post', tick: 200 }, shape(pm, { tick: 200 }));
    audio.onEvent({ type: 'hit', attacker: 2, victim: 7, cls: 'heavy', x: 0, z: 0, tick: 300 }, shape(pm, { tick: 300 }));
    audio.onEvent({ type: 'clock', kind: 'last', team: 0, tick: 400 }, shape(pm, { tick: 400 }));
    audio.crowd.setRally(true, 0); audio.ac.advance(1); pumpTimers(); audio.crowd.setRally(false);
    audio.ac.advance(2); pumpTimers();
    const crowdNames = names.filter((n) => n.startsWith('crowd_'));
    if (crowdNames.length < 3) fail(pitch + ': 관중(또는 대신) 반응 소리가 모자람: ' + crowdNames.join(','));
    if (pitch !== 'beach' && crowdNames.some((n) => ['crowd_cheer', 'crowd_swell', 'crowd_gasp', 'crowd_ooh'].includes(n))) fail(pitch + ': 관중이 없는데 관중 소리가 남: ' + crowdNames.join(','));
    audio.play = play0;
    audio.end();
  }
  audio.dispose();
});

// ── 6. 소리 파일 (files.js) ───────────────────────────────────────────────────

await guard('소리 파일', async () => {
  const { getHero, getSpecial } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); };
  const shape = (m, over = {}) => ({ ...m, clock: { ...m.clock }, score: [...m.score], ...over });
  const teamOf = (m, k) => m.players.slice(k * 5, k * 5 + 5).map((p) => p.heroId);
  const m0 = newMatch(undefined);
  const heroes = [...teamOf(m0, 0), ...teamOf(m0, 1)];
  const own = m0.players.map((p) => [...new Set(Object.values(p.d.sp).filter(Boolean))]);
  const specials = [...new Set(own.flat())].map((id) => getSpecial(id));
  const recorded = (await import('node:fs')).readdirSync(path.join(ROOT, 'tools/audio/src/voice')).filter((f) => f.endsWith('.mp3'));     // 진짜로 있는 녹음 (열 영웅 × 셋 + 필살기 열)
  if (recorded.length !== 40) fail('녹음 대사가 40개가 아님: ' + recorded.length);
  const listed = new Set([...SFX_NAMES.filter((n) => !n.startsWith('ui_')).map((n) => 'audio/sfx/' + n + '.mp3'), ...['menu', 'match_a', 'match_b', 'golden', 'victory', 'defeat'].map((n) => 'audio/music/' + n + '.mp3'),
    ...recorded.map((f) => 'audio/voice/' + f)]);
  const ctx = makeCtx({ listed });
  const doors = [];             // 아직 오지 않은 파일들
  const order = [];
  let most = 0;
  ctx.assets.buffer = (p) => new Promise((res) => { order.push(p); doors.push({ p, open: () => res(p.endsWith('/stun_burn.mp3') ? new ArrayBuffer(13) : p.endsWith('/net_swish.mp3') ? null : new ArrayBuffer(p.includes('/voice/') ? 1280 : 640)) }); most = Math.max(most, doors.length); });
  const lines = [];
  ctx.bus.on('voice:line', (e) => lines.push(e));
  const audio = new AudioSys(ctx);
  const info = { heroIds: heroes, specials, pitch: { id: 'palace', music: 'match_a', ambience: 'court' } };
  await audio.load(info);                                  // 소리가 풀리기 전: 목록만
  if (order.length) fail('소리가 풀리기 전에 파일을 받음: ' + order.length);
  await audio.unlock();
  await settle();
  if (!doors.length) fail('소리가 풀린 뒤 파일을 받지 않음');
  await audio.load(info);                                  // 파일이 하나도 오지 않아도 load 는 끝난다 (여기까지 왔으면 기다리지 않은 것)
  if (!FIRST_SFX.test(order[1] || '')) fail('먼저 받는 것이 타격 · 필살기 소리가 아님: ' + order.slice(0, 5).join());
  const v0 = audio.play('hit_heavy', { tier: 'B', power: 0.9 });
  if (!v0 || v0.file) fail('파일이 오기 전의 타격음이 합성이 아님');
  for (let i = 0; i < 12; i++) { audio.ac.advance(0.1); pumpTimers(); }
  if (audio.info().music.source !== 'synth') fail('파일을 기다리는 동안 메뉴의 합성 곡이 울리지 않음');
  const synthRun = audio.tracks.cur;
  doors.splice(doors.findIndex((d) => d.p.endsWith('/menu.mp3')), 1)[0].open();
  await settle();
  if (audio.tracks.cur === synthRun || !audio.tracks.cur.src) fail('메뉴 곡이 파일로 넘어가지 않음');
  audio.ac.advance(1); pumpTimers();
  audio.tracks.setUrgency(1); audio.tracks.setTempo(1.06);
  for (let i = 0; i < 100; i++) { audio.ac.advance(0.04); pumpTimers(); }
  if (Math.abs(audio.tracks.cur.src.playbackRate.value - 1.06) > 0.01) fail('빠르기가 파일 곡에 걸리지 않음: ' + audio.tracks.cur.src.playbackRate.value);
  audio.tracks.setUrgency(0); audio.tracks.setTempo(1);
  audio.begin(m0);
  for (let i = 0; i < 400 && doors.length; i++) { doors.shift().open(); await settle(); }
  if (most > 5) fail('한꺼번에 받는 파일이 다섯(네 줄 + 메뉴 곡)보다 많음: ' + most);
  if (order.some((p) => /music\/(match_|golden)/.test(p))) fail('경기에 나오지 않는 노래를 받음: ' + order.filter((p) => /music\//.test(p)).join());
  if (audio._files.has('audio/music/menu.mp3')) fail('경기가 시작됐는데 메뉴 곡을 놓지 않음 (메모리)');
  for (const p of listed) if (!order.includes(p) && !/music\/(match_|golden)/.test(p)) fail('받지 않은 파일: ' + p);
  if (new Set(order).size !== order.length) fail('같은 파일을 두 번 받음');
  audio.ac.advance(1); pumpTimers();
  for (const [n, o] of [['cutin_in', { ui: true, beat: 0.11 }], ['cutin_ult', { ui: true, beat: 0.6 }], ['shot_half', { power: 0.2, body: 1.2, low: 1 }], ['kick_soft', { power: NaN }]]) { const v = audio.play(n, o); if (!v || !v.file) fail('파일 효과음이 나지 않음: ' + n); }
  const v1 = audio.play('hit_heavy', { tier: 'B', power: 0.9 });
  if (!v1 || !v1.file) fail('파일이 온 뒤의 타격음이 파일이 아님');
  if (!(v1.end - audio.ac.currentTime < 1.2)) fail('파일 타격음의 끝 시각이 이상함');
  for (const n of ['stun_burn', 'net_swish']) { audio.ac.advance(0.1); const v = audio.play(n, {}); if (!v || v.file) fail('깨졌거나 없는 파일(' + n + ')에서 합성음으로 돌아가지 않음'); }
  if (!consoleWarns.some((w) => w.includes('stun_burn'))) fail('깨진 파일을 알리지 않음');
  if ((await audio._loadFile('audio/sfx/stun_burn.mp3')) !== null) fail('깨진 파일을 다시 받음');

  // 녹음 대사 40줄: 저마다 자막 알림 하나, 글은 명단의 것 그대로
  const say = (id, kind, sp) => { audio.ac.advance(12); pumpTimers(); lines.length = 0; const end = audio._voice(heroes.indexOf(id), kind, 0.1, sp); return { end, line: lines[0], n: lines.length }; };
  let told = 0;
  for (const id of heroes) {
    const h = getHero(id);
    for (const kind of ['shout', 'goal', 'hit', ...own[heroes.indexOf(id)].filter((sp) => recorded.includes('sp_' + sp + '.mp3'))]) {
      const sp = ['shout', 'goal', 'hit'].includes(kind) ? null : kind;
      const r = say(id, sp ? 'shout' : kind, sp);
      const want = sp ? getSpecial(sp).quote : h.voice[kind];
      if (r.n !== 1 || !r.line || r.line.text !== want || !want || r.line.heroId !== id || r.line.specialId !== sp || !(r.line.end > r.line.at) || Math.abs(r.line.at - audio.ac.currentTime - 0.1) > 1e-6) { fail('자막 알림이 틀림: ' + id + ' ' + kind + ' ' + JSON.stringify(r.line)); continue; }
      const held = audio.mix.duckDb() <= -4;
      if (held !== (kind === 'goal' || !!sp)) fail('음악을 낮추는 대사가 아님/맞음: ' + id + ' ' + kind);
      told++;
    }
  }
  if (told !== 40) fail('자막이 나온 대사가 40줄이 아님: ' + told);
  audio.ac.advance(12); pumpTimers();
  if (audio.mix.duckDb() < -0.1) fail('대사가 끝났는데 음악이 돌아오지 않음: ' + audio.mix.duckDb());
  // 대사 도중: 맞는 소리는 끼어들지 않고, 골 대사는 지우고 나온다. 큰 타격은 대사를 잠깐 누른다
  say(heroes[0], 'shout', own[0].find((sp) => recorded.includes('sp_' + sp + '.mp3')) || null);
  audio.ac.advance(0.5);
  if (audio._voice(0, 'hit', 0) !== null) fail('대사 도중에 맞는 소리가 끼어듦');
  const g = audio.voice._lines.get(0).gain.gain;
  const before = g.events;
  audio.voice.dip();
  if (g.events !== before + 2) fail('큰 타격이 대사를 누르지 않음');
  if (!audio._voice(0, 'goal', 0) || !audio.voice._lines.get(0) || audio.voice._lines.get(0).kind !== 'goal') fail('골 대사가 앞 대사를 지우지 않음');
  const mem = audio.fileMemory();
  if (!(mem.files > 80) || !(mem.mb > 0) || Math.abs(mem.music + mem.sfx + mem.voice + mem.amb + mem.stands - mem.mb) > 0.05) fail('fileMemory 가 이상함: ' + JSON.stringify(mem));
  if (audio._files.has('audio/music/victory.mp3')) fail('끝 곡을 미리 풀어 둠 (메모리)');
  // 막판: 끝 곡을 푼다
  audio.begin(shape(m0, { period: 2, phase: 'play', clock: { ...m0.clock, limit: 1200, ticks: 100 }, tick: 100 }));
  audio.sync(shape(m0, { period: 2, phase: 'play', clock: { ...m0.clock, limit: 1200, ticks: 110 }, tick: 110 }), 1, {});
  while (doors.length) { doors.shift().open(); await settle(); }
  if (!audio._files.get('audio/music/victory.mp3') || !audio._files.get('audio/music/defeat.mp3')) fail('막판에 끝난 뒤의 곡을 풀지 않음');
  audio.music('match_a');
  if (audio.info().music.id || audio.info().want.music) fail('경기 중에 부른 노래가 나옴');
  audio.onEvent({ type: 'matchEnd', winner: 0, score: [1, 0], golden: false, judged: false, mvp: 2 }, m0);
  await settle();
  if (audio.info().music.source !== 'file') fail('승리 곡이 파일이 아님');
  // 합성으로 시작한 곡에 파일이 늦게: 도는 곡은 줄에서 넘겨받고, 표에 없는 곡도 되고, 한 번 도는 곡은 도중에 바꾸지 않는다
  for (const [id, swap] of [['match_b', true], ['defeat', false]]) {
    audio._files.delete('audio/music/' + id + '.mp3'); audio._here.delete('audio/music/' + id + '.mp3');
    audio.music(id);
    for (let i = 0; i < 40; i++) { audio.ac.advance(0.04); pumpTimers(); }
    const was = audio.tracks.cur;
    while (doors.length) { doors.shift().open(); await settle(); }
    if ((audio.tracks.cur !== was) !== swap) fail('늦게 온 파일의 넘겨주기가 틀림: ' + id);
  }
  if (audio._files.has('audio/music/match_b.mp3')) fail('지난 곡을 놓지 않음 (메모리)');
  audio.end();
  // 다른 나라의 경기: 지난 영웅의 녹음을 놓고, 목소리는 합성 — 자막 알림도 음악 낮추기도 없다
  audio.ac.advance(20); pumpTimers();
  const other = sim.createMatch({ home: 'ita', away: 'eng', pitch: 'palace', seed: 7, headless: true, halfSeconds: 20 });
  await audio.load({ heroIds: other.players.map((p) => p.heroId), specials: [], pitch: { id: 'palace', music: 'match_a', ambience: 'court' } });
  if ([...audio._files.keys()].some((p) => p.startsWith('audio/voice/'))) fail('지난 경기 영웅의 녹음을 놓지 않음');
  audio.begin(other);
  lines.length = 0;
  audio.ac.advance(20); pumpTimers();
  if (!audio._voice(1, 'goal', 0)) fail('녹음이 없는 영웅의 합성 기합이 나지 않음');
  if (lines.length || audio.mix.duckDb() < -0.1) fail('합성 기합에 자막 알림이나 음악 낮추기가 붙음');
  const v2 = audio.play('hit_heavy', { tier: 'B' });
  if (!v2 || !v2.file) fail('다른 나라의 경기에서 새 타격음이 나지 않음');
  await audio.load(null);
  await audio.load({});
  audio.dispose();
  notes.push(`소리 파일: 받은 차례 ${order.length}개, 한꺼번에 ${most}개까지, 대사와 자막 ${told}줄`);
});

// ── 7. 소리 묶음 (assets/audio/packs.json) ────────────────────────────────────

await guard('소리 묶음', async () => {
  const fs = await import('node:fs');
  const { heroSpecials } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/audio/packs.json'), 'utf8'));
  const names = Object.keys(table.packs);
  const inPacks = new Set(names.flatMap((p) => Object.keys(table.packs[p].items)));
  for (const n of SFX_NAMES) if (!n.startsWith('ui_') && fs.existsSync(path.join(ROOT, 'tools/audio/src/sfx', n + '.mp3')) && !inPacks.has('audio/sfx/' + n + '.mp3')) fail('묶음에 없는 소리: ' + n);
  for (const p of names) {                                  // 소리끼리 겹치지 않고, 사이에 고요가 있다
    let end = 7 * 1152;
    for (const [k, [from, len]] of Object.entries(table.packs[p].items)) { if (from - end < 1000 || len < 1000) fail('묶음의 자리가 겹치거나 비었음: ' + k); end = from + len; }
  }
  // 묶음 자르기는 여러 차례에 나뉜다 (files.js _loadPack): 줄이 모두 빌 때까지 기다린다
  const settle = async (audio) => { for (let k = 0; k < 400; k++) { for (let i = 0; i < 60; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); if (k > 2 && !(audio._lanes > 0) && !audio._todo.length) return; } fail('묶음 받기가 끝나지 않음'); };
  // 풀이마다 앞을 잘라 내는 길이(cut)와 표본율이 다르다: 자른 조각은 늘 제자리에서 시작한다. 소리 i 의 첫 표본은 (i + 1) / 1000 이다
  for (const [rate, cut] of [[44100, 0], [44100, 1105], [44100, -529], [48000, 1105], [96000, 2257]]) {
    const ctx = makeCtx({ listed: new Set(['audio/packs.json', ...names]) });
    const order = [];
    ctx.assets.json = (p) => Promise.resolve(p === 'audio/packs.json' ? table : null);
    ctx.assets.buffer = (p) => { order.push(p); return Promise.resolve(new ArrayBuffer(100 + names.indexOf(p))); };
    const audio = new AudioSys(ctx);
    await audio.unlock();
    audio.ac.decodeAudioData = (raw) => {
      const pack = table.packs[names[raw.byteLength - 100]];
      const r = rate / table.rate;
      const last = Math.max(...Object.values(pack.items).map(([f, l]) => f + l));
      const x = new Float32Array(Math.ceil((last - cut) * r) + 2000);
      x[Math.round((pack.at - cut) * r)] = -0.7;
      Object.values(pack.items).forEach(([f, l], i) => { const at = Math.round((f - cut) * r); for (let q = 0; q < 8; q++) x[at + q] = (i + 1) / 1000; x[at + Math.round(l * r) - 1] = 0.5; });
      return Promise.resolve({ numberOfChannels: 1, length: x.length, sampleRate: rate, duration: x.length / rate, getChannelData: () => x });
    };
    const heroIds = ['yi_sunsin', 'sejong'];
    await audio.load({ heroIds, specials: heroIds.flatMap((id) => Object.values(heroSpecials(id)).filter(Boolean)), pitch: null });
    await settle(audio);
    if (order.some((p) => p.includes('voice_fra'))) fail('뛰지 않는 나라의 목소리를 받음');
    if (!order.some((p) => p.includes('voice_kor')) || new Set(order).size !== order.length) fail('묶음을 받는 차례가 틀림: ' + order.join());
    let n = 0;
    for (const p of names) Object.entries(table.packs[p].items).forEach(([k, [, len]], i) => {
      const b = audio._files.get(k);
      const mine = k.startsWith('audio/sfx/') || k.startsWith('audio/voice/ann_') || heroIds.some((h) => k.includes('/' + h + '_')) || (k.includes('/voice/sp_') && b);
      if (!mine) { if (b) fail('뛰지 않는 영웅의 목소리를 풀어 둠: ' + k); return; }
      if (k.startsWith('audio/sfx/') && !SFX_NAMES.includes(k.slice(10, -4))) return;
      const y = b && b.getChannelData(0);
      const r = rate / table.rate;
      if (!b || b.sampleRate !== rate || Math.abs(b.length - len * r) > 1 || Math.abs(y[1] - (i + 1) / 1000) > 1e-6) { fail(`조각이 제자리가 아님 (${rate} Hz, 앞 ${cut}): ` + k); return; }
      n++;
    });
    if (n < 80) fail('묶음에서 나온 소리가 모자람: ' + n);
    const v = audio.play('hit_heavy', { tier: 'B' });
    if (!v || !v.file) fail('묶음에서 온 타격음이 파일이 아님');
    audio.dispose();
  }
  // 낱개가 목록에 있으면 그것이 이긴다. 표시음이 없는(깨진) 묶음은 합성으로 돌아간다
  const single = 'audio/sfx/hit_heavy.mp3';
  const ctx = makeCtx({ listed: new Set(['audio/packs.json', ...names, single]) });
  const got = [];
  ctx.assets.json = () => Promise.resolve(table);
  ctx.assets.buffer = (p) => { got.push(p); return Promise.resolve(new ArrayBuffer(640)); };
  const audio = new AudioSys(ctx);
  await audio.unlock();
  await audio.load({ heroIds: [], specials: [], pitch: null });
  await settle(audio);
  if (!got.includes(single) || !audio._files.get(single) || audio._files.get(single).length !== 48000) fail('낱개 파일이 묶음을 이기지 않음');
  if (audio._files.get('audio/sfx/hit_light.mp3') !== null) fail('표시음이 없는 묶음에서 소리를 잘라 냄');
  const v = audio.play('hit_light', { tier: 'B' });
  if (!v || v.file) fail('깨진 묶음에서 합성음으로 돌아가지 않음');
  audio.dispose();
  notes.push(`소리 묶음: ${names.length}개에 소리 ${inPacks.size}개, 풀이 다섯 가지에서 제자리`);
});

// ── 8. 응원석과 동네의 노래 (stands.js · calls.js · files.js 의 구장마다의 목록, ARCHITECTURE 13.7절) ───────────────

/** 도전 모드의 경기 하나 (그 리그와 관중 수의 응원석) → { m, context } */
const [CS, CT, CM] = await Promise.all(['state', 'transfer', 'match'].map((x) => import(pathToFileURL(path.join(ROOT, `src/career/${x}.js`)).href)));
function career(tier, crowd, seed, half = 30) {
  const d = CS.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  const it = JSON.parse(JSON.stringify(CM.kickoff(CT.joinClub(CS.createCareer(d, 'smoke' + seed), 'kr6_mangwon').state).intent));
  it.context.venue.tier = tier; it.context.venue.crowd = crowd;
  return { m: sim.createMatch({ ...it.config, humans: [{ team: 0, device: 'touch' }], halfSeconds: half, headless: true }), context: it.context };
}

/** 진짜 목록과 묶음의 표로 소리 파일을 모두 받는 소리 층 (풀이만 가짜) */
async function fullAudio() {
  const fs = await import('node:fs');
  const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/audio/packs.json'), 'utf8'));
  const all = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).files).filter((p) => p.startsWith('audio/'));
  const names = Object.keys(table.packs);
  const RATE = 8000;                                 // 가짜 풀이의 표본율: 자리만 보면 된다
  const ctx = makeCtx({ listed: new Set(all) });
  const got = [];
  ctx.assets.json = (p) => Promise.resolve(p === 'audio/packs.json' ? table : null);
  ctx.assets.buffer = (p) => { got.push(p); return Promise.resolve(new ArrayBuffer(names.includes(p) ? 100 + names.indexOf(p) : 6400)); };
  const audio = new AudioSys(ctx);
  await audio.unlock();
  const decode = (raw) => {
    const pack = raw.byteLength < 6400 ? table.packs[names[raw.byteLength - 100]] : null;
    if (!pack) return Promise.resolve(new FakeBuffer(2, RATE * 76, RATE));
    const r = RATE / table.rate, b = new FakeBuffer(1, Math.ceil(Math.max(...Object.values(pack.items).map(([f, l]) => f + l)) * r) + 200, RATE);
    b.getChannelData(0)[Math.round(pack.at * r)] = -0.7;
    return Promise.resolve(b);
  };
  audio.ac.decodeAudioData = decode;
  globalThis.OfflineAudioContext = class { decodeAudioData(raw) { return decode(raw); } };      // 낮은 표본율로 푸는 곳 (files.js _decoder)
  const settle = async () => { for (let k = 0; k < 800; k++) { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); if (k > 3 && !(audio._lanes > 0) && !audio._todo.length) return; } fail('응원석의 소리 받기가 끝나지 않음'); };
  return { audio, ctx, got, table, names, decode, settle };
}

await guard('응원석', async () => {
  const { getPitch } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  const { audio, ctx, got, table, names, decode, settle } = await fullAudio();
  const hero = (seed) => ({ m: sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, headless: true, humans: [], halfSeconds: 30 }), context: null });
  const play = async ({ m, context }, late) => {
    got.length = 0;
    const calls = [], hard = [];
    await audio.load({ heroIds: m.players.map((p) => p.heroId).filter(Boolean), specials: [], pitch: getPitch(m.cfg.pitch), context });
    if (!late) await settle();
    audio.begin(m);
    if (late) await settle();                        // 소리가 경기보다 늦게 온다
    const tracks = [], seen = new Set();
    if (audio.calls) audio.calls.onCall = (n, at) => { if (!/_(breath|heave|oof)$/.test(n)) calls.push([n, at]); };
    if (audio.calls) { const C = audio.calls, was = C.hit; C.hit = function (sec) { hard.push(audio.ac.currentTime); return was.call(this, sec); }; }
    for (let k = 0; m.phase !== 'ended' && k < 20000; k++) {
      sim.step(m, []);
      for (const ev of m.events) { audio.onEvent(ev, m); seen.add(ev.type); }
      audio.sync(m, 1, {});
      audio.update(1 / 60, {});
      audio.ac.advance(1 / 60);
      if (k % 2 === 0) pumpTimers();
      if (k % 30 === 0) { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); const id = audio.info().music.id; if (id !== tracks.at(-1)) tracks.push(id); }
    }
    for (let i = 0; i < 60; i++) { audio.ac.advance(0.05); pumpTimers(); }
    // 지어낸 순간들: 넘어지는 선수의 신음 · 강한 타격 · 골 · 경기장의 호루라기
    for (const [i, ev] of ALL_EVENTS.entries()) if (['hit', 'knockdown', 'steal', 'tackle', 'jostle', 'goal', 'whistle', 'nearMiss', 'save', 'swing'].includes(ev.type) && i % 3 === 0) { audio.onEvent(ev, m); audio.ac.advance(0.4); pumpTimers(); }
    const st = audio.stands && audio.stands.state();
    return { st, tracks, got: got.slice(), last: audio.info().music.id, calls, hard };
  };
  const doubled = (r) => r.got.filter((p, i, a) => names.includes(p) && a.indexOf(p) !== i);      // 묶음은 한 번만 (낱개의 바이트는 assets 가 갖고 있어 다시 물어도 받지 않는다)
  // 동네: 트로트는 구단 화면의 것이다. 경기에는 노래가 없고, 위 리그의 소리와 전투 음악 · 골든골 곡은 받지 않는다
  ctx.bus.emit('audio:place', { place: 'hub', tier: 0 });
  if (audio.info().music.id !== 'town') fail('동네 구단 화면의 곡이 트로트가 아님: ' + audio.info().music.id);
  const a = await play(career(0, 18, 3));
  if (!a.st || !a.st.live || a.st.said < 8) fail('동네 경기에서 이웃이 말하지 않음: ' + JSON.stringify(a.st));
  if (a.tracks.map(String).join() !== 'null') fail('동네 경기에 노래가 나옴: ' + a.tracks.map(String).join());
  if (!audio._files.get('audio/music/town.mp3')) fail('동네 경기의 막판에 기록 화면의 트로트를 풀어 두지 않음');
  if (a.got.some((p) => /crowd_|support|song_|voice_|golden|match_|victory|defeat|town_b/.test(p))) fail('동네 경기가 쓰지 않는 파일을 받음: ' + a.got.filter((p) => /crowd_|support|song_|voice_|golden|match_|victory|defeat|town_b/.test(p)).join());
  if (doubled(a).length) fail('같은 파일을 두 번 받음: ' + doubled(a).join());
  // 선수들의 부름: 센 타격 뒤 0.3초에는 시작하지 않고, 서로 3초 넘게 떨어지고, 같은 녹음은 30초에 한 번
  const callRules = (r, what) => {
    const at = {};
    r.calls.forEach(([n, x], i) => {
      if (i && x - r.calls[i - 1][1] < 2.99) fail(`${what}: 부름 둘이 붙어 있음 ${r.calls[i - 1][0]} ${n} ${(x - r.calls[i - 1][1]).toFixed(2)}초`);
      if (at[n] !== undefined && x - at[n] < 29.9) fail(`${what}: 같은 부름이 ${(x - at[n]).toFixed(1)}초 만에 다시 ${n}`);
      at[n] = x;
      if (r.hard.some((h) => x >= h && x - h < 0.3)) fail(`${what}: 센 타격에 겹친 부름 ${n}`);
    });
  };
  callRules(a, '동네');
  // 장면이 닫혀도 이긴 환호는 기록 화면 아래에서 마저 난다. 그 화면을 떠나면 곧 멎는다
  const late0 = 'audio/stands/' + Object.keys(table.packs['audio/pack/town_more.mp3'].items)[0].split('/').pop();
  const slow = [], realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...x) => (ms >= 5000 ? (slow.push(fn), 1) : realTimeout(fn, ms, ...x));
  audio.end();
  if (audio.stands || audio.calls || audio.voice.off) fail('경기가 끝났는데 응원석이 남아 있음');
  if (!audio._tail || !(audio._tail.tail > audio.ac.currentTime + 5)) fail('경기 장면이 닫히자 이긴 환호가 끊김');
  ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
  ctx.bus.emit('audio:place', { place: 'result', tier: 0, result: 'win' });
  const wait = async (sec) => { for (let i = 0; i < sec * 20; i++) { await Promise.resolve(); audio.ac.advance(0.05); pumpTimers(); } };
  await wait(3);
  if (!audio._tail) fail('기록 화면이 떠 있는데 환호가 3초 만에 멎음');
  // 둘째 노래를 아직 받지 않은 첫 승리: 받으러 가지 않고 첫 노래의 후렴부터 (첫 경기 뒤의 600 KB 를 아낀다)
  if (audio.info().music.id !== 'town') fail('첫 승리의 곡이 첫 트로트가 아님: ' + audio.info().music.id);
  if (got.some((p) => p.includes('town_b'))) fail('첫 승리의 기록 화면이 둘째 노래를 받음');
  if (!audio._files.has(late0)) fail('환호가 끝나기 전에 뒤늦은 말들을 놓음');
  await wait(4);
  if (audio._tail) fail('환호가 6초 뒤에도 남아 있음');
  if (audio._files.has(late0)) fail('환호가 끝났는데 뒤늦은 말들이 메모리에 남아 있음');
  // 구단 화면이 조용해지면 그때 둘째 노래를 받아 둔다. 다음에 이긴 날에는 그 노래다
  ctx.bus.emit('audio:place', { place: 'hub', tier: 0 });
  if (slow.length !== 1) fail('구단 화면에서 둘째 노래를 받을 때를 잡지 않음: ' + slow.length);
  slow.forEach((fn) => fn());
  globalThis.setTimeout = realTimeout;
  await wait(1);
  await settle();
  if (!got.some((p) => p.includes('town_b'))) fail('구단 화면이 조용해진 뒤에도 둘째 노래를 받지 않음');
  ctx.bus.emit('audio:place', { place: 'result', tier: 0, result: 'win' });
  await wait(1);
  if (audio.info().music.id !== 'town_b') fail('둘째 노래를 받아 둔 뒤에 이긴 날의 곡이 그것이 아님: ' + audio.info().music.id);
  // 둘째 판: 받아 둔 것은 다시 받지 않는다. 소리가 경기보다 늦게 와도 된다
  const b = await play(career(0, 18, 5), true);
  callRules(b, '동네 둘째 판');
  if (b.tracks.map(String).join() !== 'null') fail('동네의 둘째 판에 노래가 나옴: ' + b.tracks.map(String).join());
  audio.end();
  // 구단 화면의 노래가 아주 늦게 온다: 6초 뒤에는 합성 곡이 먼저 나오고, 파일이 오면 줄에서 넘겨받는다
  {
    const was = ctx.assets.buffer;
    let open = null;
    audio._files.delete('audio/music/town.mp3'); audio._here.delete('audio/music/town.mp3');
    ctx.assets.buffer = (p) => new Promise((ok) => { open = () => ok(new ArrayBuffer(6400)); void p; });
    ctx.bus.emit('audio:place', { place: 'hub', tier: 0 });
    const run = (sec) => { for (let i = 0; i < sec * 25; i++) { audio.ac.advance(0.04); pumpTimers(); } };
    run(8);
    if (audio.info().music.source !== 'synth') fail('늦는 트로트 대신 합성 곡이 나오지 않음: ' + JSON.stringify(audio.info().music));
    open();
    for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
    run(4);
    if (audio.info().music.source !== 'file') fail('늦게 온 트로트가 합성 곡을 넘겨받지 않음');
    ctx.assets.buffer = was;
  }
  // 응원석의 큰 순간들 (POLISH_SPEC 4.1 · 4.2 · 4.3): 골라인 · 살아 있는 공 · 마지막 공격 · 완벽한 태클의 대답 · 따라붙는 팀. 녹음과 합성이 함께 나지 않는다
  for (const [tier, crowd] of [[0, 18], [1, 45], [3, 2500], [5, 15000]]) {
    const { m, context } = career(tier, crowd, 40 + tier), what = `응원석 ${tier}단계`;
    await audio.load({ heroIds: [], specials: [], pitch: getPitch(m.cfg.pitch), context });
    await settle();
    audio.begin(m);
    for (let k = 0; m.phase !== 'play' && k < 4000; k++) sim.step(m, []);
    for (let i = 0; i < 40; i++) { audio.ac.advance(0.05); pumpTimers(); }
    audio.sync(m);
    const S = audio.stands, heard = [], synth = [], play1 = audio.play;
    if (!S || !S.live) { fail(what + ': 응원석이 서지 않음'); audio.end(); continue; }
    S.onSound = (n, at, end, o) => heard.push([n, o.lufs]);
    audio.play = function (n, o) { if (n.startsWith('crowd_')) synth.push(n); return play1.call(this, n, o); };
    const run = (sec) => { for (let i = 0; i < sec * 20; i++) { audio.ac.advance(0.05); pumpTimers(); } };
    const fire = (ev, sec = 1) => { heard.length = 0; audio.onEvent({ tick: m.tick, ...ev }, m); run(sec); return heard.map((x) => x[0]).join(); };
    const me = m.teams[0].ctrl >= 0 ? m.teams[0].ctrl : 2, R = S.T.roar[0], z = S.plan.size, L = BALANCE.field.halfLength;
    if (!/clap_/.test(fire({ type: 'lineClear', by: me, team: 0, how: 'body', x: -L + 0.2, y: 0.3, z: 0 }))) fail(what + ': 골라인에서 걷어냄에 박수가 없음 ' + heard.join());
    run(8);
    heard.length = 0; audio.crowd.react('hope', 0.8, S.main); const hope = heard.find((x) => x[0] === 'swell_' + z); run(6);
    heard.length = 0; audio.crowd.react('alive', 0.8, S.main); const alive = heard.find((x) => x[0] === 'swell_' + z);
    if (!S.town && (!hope || !alive || Math.abs(hope[1] - alive[1] - 4) > 0.01)) fail(what + `: 살아 있는 공의 솟음이 기회보다 4 dB 작지 않음 ${hope} ${alive}`);
    run(6);
    if (!/drum|bottle|janggu/.test(fire({ type: 'clock', kind: 'last', team: 0 }))) fail(what + ': 마지막 공격에 북이 없음 ' + heard.join());
    // 완벽한 태클: 9초 틈 안에서도 답하되 3초 안에는 하지 않는다
    const TK = { type: 'tackle', by: me, result: 'clean', victim: 7, x: 1, z: 0, how: 'slide', deliberate: true };
    run(12); fire(TK, 1); run(3.5);
    const claps = () => heard.filter((x) => /^(clap_|roar_)/.test(x[0]) && x[1] >= (S.town ? -31.5 : R - 7.5)).length;
    fire({ ...TK, perfect: true }, 0.4); if (claps() !== 1) fail(what + ': 완벽한 태클에 9초 틈 안에서 답하지 않음 ' + heard.join());
    fire({ ...TK, perfect: true }, 0.4); if (claps()) fail(what + ': 완벽한 태클에 3초 안에 다시 답함 ' + heard.join());
    // 따라붙는 팀
    run(8); heard.length = 0; audio.crowd.setRally(true, S.main); run(14);
    const up = heard.filter((x) => /^(clap_|swell_|janggu|bottle)/.test(x[0])).length;
    if (up < 2 || !S.rally.on) fail(what + ': 따라붙는 팀의 박수가 모자람 ' + heard.map((x) => x[0]).join());
    audio.crowd.setRally(true, 1 - S.main); run(14);
    audio.crowd.setRally(false); if (S.rally.on) fail(what + ': 따라붙는 팀의 응원이 그치지 않음');
    if (synth.length) fail(what + ': 녹음한 응원석 위에 합성 관중이 겹침 ' + synth.join());
    if (audio.info().music.id !== null) fail(what + ': 큰 순간에 노래가 나옴 ' + audio.info().music.id);
    delete audio.play;
    audio.end();
    ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
    await wait(7);
  }
  // 열려 있는 두 리그의 메모리: 푼 소리의 합이 응원석이 생기기 전(동네 한 판 38.7 MB)보다 20 MB 넘게 늘지 않는다 (진짜 표본율과 길이로 센다)
  const SONG_SEC = { town: 76.19, town_b: 75.02 };
  const heavy = () => {
    let sum = 0;
    for (const [k, b] of audio._files) {
      if (!b) continue;
      const song = /^audio\/music\/(\w+)\.mp3(#lo)?$/.exec(k), pk = Object.keys(table.packs).find((q) => table.packs[q].items[k]);
      if (song) sum += SONG_SEC[song[1]] ? SONG_SEC[song[1]] * 24000 * 2 * 4 : 0;
      else if (pk) sum += (table.packs[pk].items[k][1] / table.rate) * (/crowd_|support|voice_ann/.test(pk) ? 24000 : /pack\/(town|town_more|calls|region|pa)\./.test(pk) ? 32000 : 48000) * 4;
    }
    return sum / 1048576;
  };
  for (const [what, mk] of [['동네', career(0, 18, 21)], ['지역', career(1, 45, 21)]]) {
    const r = await play(mk), most = heavy();
    if (most > 58.7) fail(`${what} 리그의 경기가 메모리를 ${most.toFixed(1)} MB 씀 (한도 58.7)`);
    audio.end();
    ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
    ctx.bus.emit('audio:place', { place: 'result', tier: what === '지역' ? 1 : 0, result: r.st ? 'win' : 'loss' });
    await wait(2);
    const after = heavy();
    if (after > 58.7) fail(`${what} 리그의 기록 화면이 메모리를 ${after.toFixed(1)} MB 씀 (한도 58.7)`);
    await wait(6);
    ctx.bus.emit('audio:place', { place: 'hub', tier: 0 });
    await wait(1);
    notes.push(`${what} 리그의 푼 소리: 경기 ${most.toFixed(1)} MB, 기록 화면 ${after.toFixed(1)} MB, 구단 화면 ${heavy().toFixed(1)} MB`);
  }
  // 지역 · 5부 위의 무대 · 영웅 경기 · 큰 해외 리그
  for (const [what, mk, need] of [['1단계', career(1, 45, 5), ['stands/region_drum', 'stands/pa_1']], ['5단계', career(5, 15000, 3), ['stands/bed_l_calm', 'stands/call_1', 'voice/ann_goal']], ['6단계', career(6, 40000, 3), ['stands/bed_l_calm', 'stands/drum_lo']], ['영웅 경기', hero(5), ['stands/bed_l_calm', 'stands/call_1', 'voice/ann_goal']]]) {
    const r = await play(mk);
    if (!r.st || !r.st.live) fail(what + ': 응원석이 서지 않음 ' + JSON.stringify(r.st));
    for (const n of need) if (!audio._files.get('audio/' + n + '.mp3')) fail(`${what}: 제 소리(${n})를 받지 않음 ` + r.got.join());
    if (doubled(r).length) fail(what + ': 같은 파일을 두 번 받음 ' + doubled(r).join());
    const sung = [...r.got, ...audio._files.keys()].filter((p) => /song_|chant_/.test(p));
    if (sung.length) fail(what + ': 경기에 부르지 않는 응원가를 받음 ' + sung.join());
    if (what === '5단계' && r.got.some((p) => p.includes('golden'))) fail('도전 모드가 골든골 곡을 받음');
    if (r.calls.length) callRules(r, what);
    audio.end();
    if (what !== '5단계') continue;
    // 이긴 곡은 기록 화면이 떠 있는 동안 흐른다: 자리 알림이 와도 그대로, 구단 화면으로 가면 바뀐다
    audio.music('victory');
    ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
    ctx.bus.emit('audio:place', { place: 'result', tier: 5, result: 'win' });
    await wait(0.5);
    if (audio.info().music.id !== 'victory') fail('기록 화면의 자리 알림이 승리의 곡을 끊음: ' + audio.info().music.id);
    if (!audio._tail) fail('5단계: 경기 장면이 닫히자 환호가 끊김');
    ctx.bus.emit('audio:place', { place: 'hub', tier: 5 });
    if (audio._tail) fail('기록 화면을 떠났는데 응원석이 남아 있음');
    await wait(0.5);
    if (audio.info().music.id !== 'menu') fail('구단 화면의 곡이 메뉴 곡이 아님: ' + audio.info().music.id);
  }
  // 기술에 놀란 사람들: 녹음한 응원석이 있으면 그 사람들이 낸다 (합성한 관중 소리는 나지 않는다)
  const abilityCrowd = (m) => {
    const wasPlay = audio.play, S = audio.stands, one = S._one, heard = [], synth = [];
    audio.play = (n, o) => { if (n.startsWith('crowd_')) synth.push(n); return wasPlay.call(audio, n, o); };
    S._one = function (n, o) { heard.push(n); return one.call(this, n, o); };
    const me = m.teams[0].ctrl >= 0 ? m.teams[0].ctrl : 4, was = m.events;
    for (const [id, grade] of [['ab_clean', ''], ['ab_phantom', 'perfect']]) {
      m.events = ['start', 'hit'].map((stage) => ({ type: 'ability', by: me, id, stage, victim: 7, grade, ok: false, hum: true, x: 0, z: 0, tick: m.tick }));
      for (const e of m.events) audio.onEvent(e, m);
    }
    m.events = was;
    for (let i = 0; i < 30; i++) { audio.ac.advance(0.05); audio.update(0.05, {}); pumpTimers(); }
    if (!heard.some((n) => n.startsWith('clap_'))) fail('기술: 응원석의 박수가 없음 [' + heard.join(',') + ']');
    if (synth.some((n) => n !== 'crowd_shout')) fail('기술: 응원석이 있는데 합성한 관중 소리가 남 [' + synth.join(',') + ']');
    S._one = one; audio.play = wasPlay;
  };
  // 서포터스의 북이 깔개보다 늦게 온다: 그때까지는 북 없이, 온 때부터 북과 구호가 줄을 맞춘다. 그 사이의 실점에도 던지지 않는다
  {
    const { m, context } = career(5, 15000, 9), was = ctx.assets.buffer, pack = 'audio/pack/support.mp3';
    for (const k of Object.keys(table.packs[pack].items)) audio._files.delete(k);
    let give = null;
    ctx.assets.buffer = (p) => (p === pack ? new Promise((ok) => { give = () => ok(new ArrayBuffer(100 + names.indexOf(p))); }) : was(p));
    await audio.load({ heroIds: [], specials: [], pitch: getPitch(m.cfg.pitch), context });
    for (let i = 0; i < 60; i++) await new Promise((r) => setTimeout(r, 0));
    audio.begin(m);
    const run = async (sec, ev) => { for (let i = 0; i < sec * 60; i++) { sim.step(m, []); for (const e of m.events) audio.onEvent(e, m); if (ev && i === 30) audio.onEvent(ev, m); audio.sync(m, 1, {}); audio.update(1 / 60, {}); audio.ac.advance(1 / 60); if (i % 2) pumpTimers(); if (i % 60 === 0) await Promise.resolve(); } };
    await run(4, { type: 'goal', team: 1, scorer: 6, own: false, x: 0, z: 0, tick: 0 });
    const S = audio.stands;
    if (!S || !S.live) fail('북이 늦게 오면 응원석이 서지 않음');
    else if (S.g0 || S.drums) fail('시험이 북을 늦추지 못함');
    if (!Number.isFinite(S._barLine(audio.ac.currentTime))) fail('북이 오기 전의 마디 줄이 숫자가 아님');
    if (give) give();
    for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 0));
    await run(6);
    if (!(S.g0 > 0) || !S.drums) fail('늦게 온 북이 경기에 끼어들지 않음');
    abilityCrowd(m);
    ctx.assets.buffer = was;
    await settle();
    audio.end();                                      // 끝까지 가지 않은 경기: 여운 없이 멎는다
    if (audio._tail) fail('그만둔 경기에 환호가 남음');
  }
  // 브라우저가 소리를 닫아 버렸다: 다음 손짓에 새로 짓고, 하던 경기의 응원석을 잇는다. 노래는 되살아나지 않는다
  {
    const { m, context } = career(0, 18, 11);
    await audio.load({ heroIds: [], specials: [], pitch: getPitch(m.cfg.pitch), context });
    await settle();
    audio.begin(m);
    const old = audio.ac;
    await old.close();
    audio.play('hit_mid', {});
    await audio.unlock();
    audio.ac.decodeAudioData = decode;
    if (audio.ac === old || !audio.unlocked) fail('닫힌 소리가 다음 손짓에 되살아나지 않음');
    for (let i = 0; i < 40; i++) { await Promise.resolve(); audio.ac.advance(0.05); pumpTimers(); }
    if (audio.info().music.id || audio.tracks.runs.length || !audio.stands || !audio.stands.live) fail('되살아난 소리에 하던 경기의 응원석이 없거나 노래가 나옴: ' + JSON.stringify(audio.info().music));
    abilityCrowd(m);
    // 센 태클: 때린 소리가 앞, 같은 틱의 태클 소리는 물러선다. 공만 뺀 태클이면 중간 타격이 조금 물러선다
    const T = [{ type: 'tackle', by: 1, victim: 6, how: 'slide', result: 'clean', x: 0, z: 0 }, { type: 'steal', by: 1, from: 6, how: 'slide', x: 0, y: 0, z: 0, cls: 'tackle_clean' }], was = audio.play, out = [];
    audio.play = function (n, o) { out.push([n, o && o.gain, o && o.delay]); return was.call(this, n, o); };
    const tick = (list) => { out.length = 0; m.events = list; audio.match = m; for (const e of list) audio.onEvent(e, m); return Object.fromEntries(out.map(([n, g, d]) => [n, { g: g === undefined ? 1 : g, d: d || 0 }])); };
    const H = (cls) => ({ type: 'hit', attacker: 1, victim: 6, source: 'slide', kind: null, x: 0, y: 1, z: 0, dx: 1, dz: 0, combo: 1, cls });
    const alone = tick(T), big = tick([H('heavy'), ...T]), midOnly = tick([H('medium')]), mid = tick([H('medium'), ...T]), name = 'tackle_clean';
    if (!alone[name] || !big[name] || !(big[name].g < alone[name].g * 0.55) || big[name].d < 0.03) fail('센 타격에 겹친 태클 소리가 물러서지 않음: ' + JSON.stringify({ alone, big }));
    if (!midOnly.hit_mid || !mid.hit_mid || !(mid.hit_mid.g < midOnly.hit_mid.g * 0.9)) fail('겹친 중간 타격이 물러서지 않음: ' + JSON.stringify({ midOnly, mid }));
    if (!(mid.tackle_clean.g < alone.tackle_clean.g * 0.85) || !(mid.tackle_clean.g > big.tackle_clean.g)) fail('중간 타격에 겹친 태클 소리의 크기가 사다리 사이에 있지 않음: ' + JSON.stringify({ alone, mid, big }));
    audio.play = was;
    m.events = [];
    audio.end();
  }
  const mem = audio.fileMemory();
  if (!(mem.stands > 0)) fail('fileMemory 에 응원석이 없음: ' + JSON.stringify(mem));
  // 설정을 끄고: 낱말 없는 응원가도 받지 않는다. 북과 함성이 남는다
  ctx.settings.crowdVoice = false;
  await play(career(5, 15000, 7));
  if ([...audio._files.keys()].some((p) => /song_|chant_/.test(p)) || !audio._files.get('audio/stands/drum_lo.mp3')) fail("'응원 목소리' 를 끈 높은 리그: 응원가의 토막을 받았거나 북이 없음");
  ctx.settings.crowdVoice = true;
  audio.dispose();
  delete globalThis.OfflineAudioContext;
  if (audio.stands) fail('dispose 뒤에 응원석이 남아 있음');
  notes.push(`응원석: 동네 한 판의 말 ${a.st.said}줄, 받은 파일 ${a.got.length}개 (${a.got.map((p) => p.split('/').pop().slice(0, -4)).join(' ')})`);
});

// ── 7. 경기에는 노래가 없다 (모든 방식 · 모든 때 · 모든 손짓) ───────────────────

await guard('경기에는 노래가 없다', async () => {
  const [T, P, D, { getPitch }] = await Promise.all(['src/ui/tournament.js', 'src/ui/practice.js', 'src/ui/dreamteam.js', 'src/data/index.js'].map((f) => import(pathToFileURL(path.join(ROOT, f)).href)));
  // 노래의 파일은 모두 받을 수 있다: 막혀 있어서 조용한 것이지, 파일이 없어서 조용한 것이 아니다
  const { audio, ctx, got, decode, settle } = await fullAudio();
  const run = async (sec) => { for (let i = 0; i < sec * 25; i++) { audio.ac.advance(0.04); pumpTimers(); if (i % 5 === 0) await Promise.resolve(); } };
  // 음악 버스에 이어진 소리가 시작하면 적어 둔다 (곡의 이름이 비어 있어도 들리는 것은 들리는 것이다)
  const started = [], start = FakeSource.prototype.start;
  FakeSource.prototype.start = function (t) { started.push(this); return start.call(this, t); };
  const reaches = (n, to, seen = new Set()) => n === to || (!seen.has(n) && (seen.add(n), (n.outs || []).some((o) => reaches(o, to, seen))));
  const onMusic = () => started.splice(0).filter((s) => audio.mix && reaches(s, audio.mix.input.music)).length;
  let looks = 0;
  const quiet = (where) => {
    looks++;
    const i = audio.info(), n = onMusic();
    if (i.want.music || i.music.id || audio.tracks.runs.length || n) { fail(`${where}: 경기에 노래가 있음 (원하는 곡 ${i.want.music}, 울리는 곡 ${i.music.id}, 도는 줄 ${audio.tracks.runs.length}, 음악 버스의 소리 ${n})`); return false; }
    return true;
  };
  const home = async (place) => { ctx.bus.emit('scene', { id: 'menu', phase: 'enter' }); ctx.bus.emit('audio:place', place); await run(3); const id = audio.info().music.id; if (!id || !audio.tracks.runs.length) fail('메뉴와 구단 화면에 노래가 없음: ' + JSON.stringify(place)); started.length = 0; return id; };
  /** 메뉴에서 경기장의 첫 그림까지 */
  const enter = async (name, { m, context }) => {
    ctx.bus.emit('match', { phase: 'prepare', intent: {} });
    const loading = audio.load({ heroIds: m.players.map((p) => p.heroId).filter(Boolean), specials: [], pitch: getPitch(m.cfg.pitch), context: context || null });
    await run(1);
    quiet(name + ' 준비');
    await loading; await settle();
    ctx.bus.emit('match', { phase: 'load', match: m });
    audio.begin(m);
    await run(0.2);
    return quiet(name + ' 시작');
  };
  const quick = (over = {}) => ({ m: sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed: 5, headless: true, humans: [{ team: 0, device: 'touch' }], halfSeconds: 10, ...over }) });
  const ofIntent = (it) => ({ m: sim.createMatch({ ...it.config, headless: true, ...(it.config.practice ? {} : { halfSeconds: 10 }) }), context: it.context });
  const WALK = [
    ['빠른 대전', quick()], ['관전', quick({ humans: [], seed: 9 })], ['리그', quick({ mode: 'league' })], ['월드컵', quick({ mode: 'worldcup' })],
    ['드림팀', quick({ home: D.toTeam(D.newDream(0, { base: 'gre' })), seed: 6 })],
    ['컵 대회', ofIntent(T.cupIntent(T.createCup({ human: 'kor', seed: 3 }), { device: 'touch' }))],
    ['연습 과제', ofIntent(P.drillIntent(P.DRILLS[0].id, { home: 'kor' }))], ['자유 연습', ofIntent(P.practiceIntent({ home: 'kor' }))],
    ...[[0, 5], [0, 18], [1, 45], [2, 400], [3, 2500], [4, 8000], [5, 15000], [6, 40000]].map(([tier, crowd]) => [`도전 모드 ${tier}단계 ${crowd}명`, career(tier, crowd, 5 + tier, 10), tier]),
  ];
  const report = [];
  for (const [name, one, tier] of WALK) {
    const { m } = one, place = tier === undefined ? null : { place: 'hub', tier }, clock = !(m.cfg.practice && m.cfg.practice.noClock), seen = new Set();
    const was = await home(place);
    if ((tier <= 1 ? /^town/ : /^menu$/).test(was) === false) fail(name + ' 앞의 곡이 이상함: ' + was);
    let ok = await enter(name, one), golden = 0, fed = !(tier === undefined || tier === 0 || tier === 5);
    const feed = () => {                                                                                   // 지어낸 사건 모두: 어떤 일이 일어나도 (골든골이 있는 방식은 그때)
      fed = true;
      const g = m.period === 3 ? 3 : -1;
      for (const [i, ev] of ALL_EVENTS.entries()) { if (ev.type === 'matchEnd') continue; audio.onEvent(ev, m); audio.ac.advance(0.01); if (i % 25 === 0) { pumpTimers(); if (!quiet(`${name}, 사건 ${ev.type}`)) return false; } }
      if (g > 0) { audio.onEvent({ type: 'golden', stage: g }, m); for (let i = 0; i < 75; i++) { audio.ac.advance(0.04); pumpTimers(); } }
      return quiet(name + ', 지어낸 사건 뒤');
    };
    for (let k = 0; ok && m.phase !== 'ended' && k < (clock ? 9000 : 900); k++) {
      sim.step(m, []);
      for (const ev of m.events) audio.onEvent(ev, m);
      audio.sync(m, 1, {});
      audio.update(1 / 60, {});
      audio.ac.advance(1 / 60);
      if (k % 2 === 0) pumpTimers();
      if (m.period < 3 && m.phase !== 'ended') { m.score[0] = m.score[1] = 0; }                          // 비기게 해서 골든골까지 간다
      if (m.period === 3 && (golden += 1) > 420) break;
      const at = m.period + ' ' + m.phase;
      if (!seen.has(at) || k % 30 === 0) { seen.add(at); if (k % 30 === 0) await Promise.resolve(); if (m.phase !== 'ended') ok = quiet(`${name}, ${at}`); }
      if (ok && !fed && m.phase === 'play' && (m.period === 3 || (k > 300 && !(clock && m.cfg.options.golden)))) ok = feed();
    }
    for (const p of clock ? ['1 play', '2 play', 'halftime', ...(m.cfg.options.golden ? ['3 play'] : [])] : ['1 play']) if (ok && ![...seen].some((s) => s.includes(p))) fail(`${name}: ${p} 를 지나지 않음 (${[...seen].join(', ')})`);
    if (!audio.stands || !audio.stands.live) fail(name + ': 응원석이 서지 않음 (노래 대신 경기를 채우는 사람들)');
    if (ok && !fed) fail(name + ': 지어낸 사건을 흘리지 못함');
    // 끝: 승리 · 패배의 곡은 그때부터, 동네와 지역은 환호가 먼저고 기록 화면이 노래를 부른다
    if (m.phase !== 'ended') { m.phase = 'ended'; audio.onEvent({ type: 'matchEnd', winner: 0, score: [1, 0], golden: true, judged: false, mvp: 2 }, m); }
    await run(3);
    const after = audio.info().music.id;
    if (tier <= 1 ? after !== null : !/^(victory|defeat)$/.test(after)) fail(`${name}: 끝난 뒤의 곡이 ${after}`);
    audio.end();
    ctx.bus.emit('match', { phase: 'end', summary: { score: [1, 0] } });
    started.length = 0;
    ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
    if (tier !== undefined) ctx.bus.emit('audio:place', { place: 'result', tier, result: 'win' });
    await run(1);
    if (!(tier <= 1 ? /^town/ : /^(victory|defeat)$/).test(audio.info().music.id) || !audio.tracks.runs.length) fail(name + ' 뒤 기록 화면에 노래가 돌아오지 않음: ' + JSON.stringify(audio.info().music));
    report.push(name + ' ' + [...new Set([...seen].map((s) => s[0]))].join('·'));
  }
  if (got.some((p) => /music\/(match_|golden)/.test(p))) fail('경기에 나오지 않는 노래를 받음: ' + got.filter((p) => p.includes('/music/')).join());
  // 손짓: 멈춤 · 음악 크기 · 음소거 · 탭 숨김 · 닫힌 소리 · 되감기 · 다시 하기 · 그만두기 · 이어서 한 판 더
  for (const [name, mk, place] of [['빠른 대전', () => quick(), null], ['동네 리그', () => career(0, 18, 31, 10), { place: 'hub', tier: 0 }]]) {
    await home(place);
    const one = mk(), { m } = one;
    await enter(name, one);
    const steps = {
      '멈춤과 계속': async () => { audio.suspend(); await run(1); audio.resume(); },
      '음악 크기': async () => { for (const music of [1, 0, 0.7]) { ctx.bus.emit('settings', { settings: { volume: { ...ctx.settings.volume, music } } }); await run(0.3); } },
      '음소거': async () => { audio.setMuted(true); await run(0.3); audio.setMuted(false); },
      '탭 숨김': async () => { audio.ac._set('suspended'); await run(0.3); await audio.unlock(); ctx.bus.emit('audio:unlocked', {}); },
      '직접 부르기': async () => { audio.music('menu'); audio.music('match_a'); audio.music('town'); audio._goHome(); },
      '자리 알림': async () => { ctx.bus.emit('audio:place', { place: 'hub', tier: 0 }); ctx.bus.emit('audio:place', { place: 'result', tier: 0, result: 'win' }); ctx.bus.emit('audio:place', place); },
      '단추 소리': async () => { ctx.bus.emit('ui:sfx', { name: 'ui_ok' }); audio.stinger('goal'); audio.stinger('perfect'); },
      '닫힌 소리': async () => { await audio.ac.close(); await audio.unlock(); audio.ac.decodeAudioData = decode; await settle(); },
      '되감기': async () => { audio.resync(m); m.period = 3; audio.resync(m); m.period = 1; audio.resync(m); },
      '다시 하기': async () => { audio.begin(m); },
      '잠금 풀림': async () => { audio._applyWants(); },
    };
    for (const [what, fn] of Object.entries(steps)) { started.length = 0; await fn(); await run(2); quiet(`${name}, ${what}`); }
    // 그만두기: 메뉴의 노래가 바로 돌아온다
    audio.end();
    ctx.bus.emit('match', { phase: 'end', summary: null });
    if (await home(place) === null) fail(name + ': 그만둔 뒤 노래가 돌아오지 않음');
    // 읽다가 실패해 메뉴로 돌아온 경기도 노래를 막아 두지 않는다
    ctx.bus.emit('match', { phase: 'prepare', intent: {} });
    await run(1); quiet(name + ' 준비만');
    if (await home(place) === null) fail(name + ': 열지 못한 경기 뒤 노래가 돌아오지 않음');
    // 끝까지 한 경기 → 승리의 곡 → 다시 하기: 새 경기에서 다시 조용하다. 되감기로 끝나기 전으로 가도 그렇다
    if (place) { audio.music('town_b'); await settle(); await run(1); }
    const two = mk();
    await enter(name + ' 두 번째', two);
    audio.sync(two.m, 1, {});
    two.m.phase = 'play'; two.m.period = 2; two.m.score = [1, 0]; two.m.clock.ticks = two.m.clock.limit - 300;
    audio.sync(two.m, 1, {}); await settle(); await run(1);
    quiet(name + ' 막판');
    for (const id of place ? ['town_b'] : ['victory', 'defeat']) if (!audio._files.get(`audio/music/${id}.mp3`)) fail(`${name}: 막판에 끝난 뒤의 곡(${id})을 풀어 두지 않음`);
    two.m.phase = 'ended'; audio.onEvent({ type: 'matchEnd', winner: 0, score: [1, 0], golden: false, judged: false, mvp: 2 }, two.m);
    await run(1);
    two.m.phase = 'play'; audio.resync(two.m); await run(1); started.length = 0; quiet(name + ' 끝에서 되감기');
    two.m.phase = 'ended'; audio.onEvent({ type: 'matchEnd', winner: 0, score: [1, 0], golden: false, judged: false, mvp: 2 }, two.m);
    audio.end();
    ctx.bus.emit('match', { phase: 'end', summary: { score: [1, 0] } });
    ctx.bus.emit('scene', { id: 'menu', phase: 'enter' });
    if (place) ctx.bus.emit('audio:place', { place: 'result', tier: 0, result: 'win' });
    await run(0.5);
    if (audio.info().music.id !== (place ? 'town_b' : 'victory')) fail(`${name}: 이긴 기록 화면의 곡이 ${audio.info().music.id}`);
    await enter(name + ' 한 판 더', mk());
    audio.end();
    ctx.bus.emit('match', { phase: 'end', summary: null });
  }
  // 타이틀의 시연 경기는 타이틀의 것이다: 노래가 끊기지 않고 이어진다
  await home(null);
  {
    const { m } = quick({ mode: 'demo', humans: [] }), cur = audio.tracks.cur;
    ctx.bus.emit('match', { phase: 'load', match: m });
    audio.begin(m);
    for (let k = 0; k < 600; k++) { sim.step(m, []); for (const ev of m.events) audio.onEvent(ev, m); audio.sync(m, 1, {}); audio.ac.advance(1 / 60); if (k % 2) pumpTimers(); }
    audio.resync(m);
    m.phase = 'ended'; audio.onEvent({ type: 'matchEnd', winner: 0, score: [1, 0], golden: false, judged: false, mvp: 2 }, m);
    await run(1);
    if (audio.tracks.cur !== cur || audio.info().music.id !== 'menu') fail('시연 경기에서 타이틀의 노래가 이어지지 않음: ' + JSON.stringify(audio.info().music));
    audio.end();
    ctx.bus.emit('match', { phase: 'end', summary: null });
    await run(1);
    if (audio.info().music.id !== 'menu') fail('시연 경기 뒤 타이틀의 노래가 없음');
  }
  FakeSource.prototype.start = start;
  audio.dispose();
  delete globalThis.OfflineAudioContext;
  notes.push(`경기에는 노래가 없다: ${looks}번 봄 (${report.join(', ')})`);
});

// ── 결과 · 덮기 ────────────────────────────────────────────────────────────────

const cov = await session.post('Profiler.takePreciseCoverage');
await session.post('Profiler.stopPreciseCoverage');
session.disconnect();

const HANDLERS = new Set(['_ability', '_abilityNow', '_abilitySaid', '_abilityCrowd', '_hat', '_clsNow', 'onEvent', '_direct', '_event', '_feel', '_kickoff', '_golden', '_step', '_gauge', '_special', '_clash', '_prompt',
  '_entSpawn', '_hazard', '_result', 'comment', 'tension', '_goal', '_matchEnd', '_voice', '_pos', '_humanTeam', '_teamOf', '_humanSide',
  '_planFiles', '_fetchPlan', '_lane', '_endFiles', '_loadFile', '_decode', '_sweepMusic', 'fileMemory', '_fileSfx', '_spoken', '_take', '_roll', '_follow', '_heroFile', 'dip', 'installFiles',   // files.js
  // 타격감 소리 줄기 (FEEL_SPEC F-06 · F-10 · F-28 · F-32 · F-37)
  '_chargeEv', '_ching', '_crowdSink', '_watchCharge', '_watchPresses', '_watchLate', '_heart', '_thump', '_lastBeat', '_closeSongs', '_passKind', '_humanIn', '_humanCtrl', '_kb', '_cap', 'stinger', 'crowdState', '_onEvent', '_watch', '_arm']);
// 이 시험에서 닿지 못하는 것 (이유와 함께)
const ALLOWED_UNCOVERED = [
  '?? 3',   // BALANCE.feel.sound.crowdReactFrom 이 CLS_RANK 에 없을 때의 기본값 (데이터가 바뀔 때만)
  '?? 0',   // BALANCE.feel.classes 에 새 등급이 생겼는데 CLS_RANK 에 없을 때 (데이터가 바뀔 때만)
];
const covLines = [];
let fnTotal = 0;
let fnHit = 0;
const fsMod = await import('node:fs');
for (const script of cov.result) {
  if (script.url !== AUDIO_INDEX && script.url !== AUDIO_MATCHFX && script.url !== AUDIO_FILES) continue;
  const srcText = fsMod.readFileSync(fileURLToPath(script.url), 'utf8');
  const where = script.url === AUDIO_INDEX ? '' : script.url === AUDIO_FILES ? 'files.js ' : 'matchfx.js ';
  const lineOf = (off) => srcText.slice(0, off).split('\n').length;
  for (const fn of script.functions) {
    if (!fn.functionName) continue;
    fnTotal++;
    if (fn.ranges[0].count > 0) fnHit++;
    else if (fn.isBlockCoverage || fn.ranges[0].count === 0) covLines.push(`${where}함수 ${fn.functionName} (줄 ${lineOf(fn.ranges[0].startOffset)}) 가 한 번도 불리지 않음`);
    if (!HANDLERS.has(fn.functionName)) continue;
    for (const r of fn.ranges.slice(1)) {
      if (r.count !== 0) continue;
      const a = lineOf(r.startOffset);
      const b = lineOf(r.endOffset);
      const snippet = srcText.slice(r.startOffset, Math.min(r.endOffset, r.startOffset + 70)).replace(/\s+/g, ' ');
      if (ALLOWED_UNCOVERED.some((x) => snippet.includes(x))) continue;
      covLines.push(`${where}${fn.functionName} 줄 ${a}-${b} 이 돌지 않음: ${snippet}`);
    }
  }
}
for (const l of covLines) fail('덮기: ' + l);

console.error = rawError;
console.warn = rawWarn;
for (const e of consoleErrors) fail('console.error: ' + e.slice(0, 200));

const log = (s) => process.stdout.write(s + '\n');
log(`[audio-smoke] 짓은 사건 ${ALL_EVENTS.length}개 (사건 종류 ${typesCovered.size - 1} / ${Object.keys(EVENT_TYPES).length}), onEvent 호출 ${fed}회`);
log(`[audio-smoke] 진짜 경기의 사건 종류 ${realTypes.size}개`);
log(`[audio-smoke] AudioParam 쓰기 ${paramWrites}회, 노드 ${nodesMade}개, 맥락 ${contexts.length}개`);
log(`[audio-smoke] index.js + matchfx.js + files.js 함수 덮기 ${fnHit} / ${fnTotal}`);
log(`[audio-smoke] console.error ${consoleErrors.length}, console.warn ${consoleWarns.length}${consoleWarns.length ? ' (' + [...new Set(consoleWarns.map((w) => w.slice(0, 80)))].slice(0, 3).join(' / ') + ')' : ''}`);
for (const n of notes) log('[audio-smoke] ' + n);
if (fails.length) {
  for (const f of fails.slice(0, 60)) log('FAIL ' + f);
  if (fails.length > 60) log(`FAIL 그 밖 ${fails.length - 60}개`);
  log(`[audio-smoke] FAIL ${fails.length}`);
  process.exit(1);
}
log('[audio-smoke] PASS');
process.exit(0);
