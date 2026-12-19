// tools/simtest/audio_smoke.mjs — 소리 층(src/audio/**)의 연기 시험 (audio-m4 인수 검사).
// 실행: node tools/simtest/audio_smoke.mjs  (herokick 폴더 어디서나. 실패가 있으면 종료 코드 1)
//
// M3 의 고장(사건 처리기 안의 정의되지 않은 변수 — 잠금이 풀린 뒤에만 터졌다)이 다시 나지 않게 한다:
//   1. 가짜 AudioContext (AudioParam 에 유한하지 않은 값 · 음수 시각 · 0 을 향한 지수 곡선 · 두 번 start 를 넣으면 던진다)
//   2. tools/schema.mjs 의 EVENT_TYPES (9장의 표) 에서 사건마다 모든 열거 값 · null · -1 · 극단 값 · 빈 사건을 지어
//      잠금 전 / 풀림 / 음소거 / 사람 경기 / 관전 경기에서 AudioSys.onEvent 로 흘린다 (special 은 phase 다섯 모두, cls 는 등급 전부)
//   3. 진짜 시뮬레이션의 AI 대 AI 경기 한 판(골든골까지 가도록)을 프레임마다 begin · onEvent · sync · update 로 흘린다
//   4. 공개 API 전부 (play 모든 이름, music 모든 곡, ambience, duck, 음량, 음소거, suspend · resume, load(파일), dispose)
//   5. V8 의 정밀 덮기로 src/audio/index.js 의 사건 처리 함수 안에 한 번도 돌지 않은 블록이 없는지 본다
// 그리고: 음악이 골든골 · 승리 · 패배로 바뀌고 승리 뒤 메뉴 곡으로 이어지는지, 소리 층이 경기 상태를 바꾸지 않는지(hashMatch).

import { Session } from 'node:inspector/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const AUDIO_INDEX = pathToFileURL(path.join(ROOT, 'src/audio/index.js')).href;

// ── 덮기 시작 (소리 모듈을 들여오기 전에) ─────────────────────────────────────

const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });

const fails = [];
const notes = [];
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
  decodeAudioData(raw) { if (!(raw instanceof ArrayBuffer)) bad('decodeAudioData 에 ArrayBuffer 가 아닌 것'); return Promise.resolve(new FakeBuffer(2, 4800, 48000)); }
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
const { AudioSys } = await import(AUDIO_INDEX);
const { SFX_NAMES } = await import(pathToFileURL(path.join(ROOT, 'src/audio/sfx.js')).href);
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
    cutin: { len: 'int+', first: 'bool', order: 'int+', chainLen: 'int+' },
    windup: { ticks: 'num+', slow: 'num+', tx: 'num', ty: 'num', tz: 'num' },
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
  if (m.period === 3 && !musicSeen.includes('golden')) fail('골든골에 들어갔는데 음악이 golden 으로 바뀌지 않음');
  if (!musicSeen.includes('victory') && !musicSeen.includes('defeat')) fail('경기가 끝났는데 승리 · 패배 곡이 나오지 않음');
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
  // 골든골 단계와 마지막 10초
  const audio = new AudioSys(makeCtx());
  await audio.unlock();
  audio.begin(matchAI);
  audio.onEvent({ type: 'clock', kind: 'count', secondsLeft: 3 }, matchAI);
  if (!(audio.info().music.urgency > 0.5)) fail('마지막 10초에 다급함이 오르지 않음');
  audio.onEvent({ type: 'golden', stage: 0 }, matchAI);
  if (audio.info().music.id !== 'golden') fail('golden stage 0 → golden 곡이 아님');
  audio.onEvent({ type: 'golden', stage: 3 }, matchAI);
  audio.ac.advance(1); pumpTimers(); audio.ac.advance(1); pumpTimers();
  if (!(audio.info().music.tempo > 1.01)) fail('골든골 3단계에 빠르기가 오르지 않음 (' + audio.info().music.tempo + ')');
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
  audio.music('golden');     // 파일로 도는 경기 곡에 골든골 파일이 없다: 빠르게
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

// ── 결과 · 덮기 ────────────────────────────────────────────────────────────────

const cov = await session.post('Profiler.takePreciseCoverage');
await session.post('Profiler.stopPreciseCoverage');
session.disconnect();

const HANDLERS = new Set(['onEvent', '_direct', '_event', '_feel', '_kickoff', '_golden', '_step', '_gauge', '_special', '_clash', '_prompt',
  '_entSpawn', '_hazard', '_goal', '_matchEnd', '_voice', '_pos', '_humanTeam', '_teamOf', '_humanSide']);
// 이 시험에서 닿지 못하는 것 (이유와 함께)
const ALLOWED_UNCOVERED = [
  '?? 3',   // BALANCE.feel.sound.crowdReactFrom 이 CLS_RANK 에 없을 때의 기본값 (데이터가 바뀔 때만)
  '?? 0',   // BALANCE.feel.classes 에 새 등급이 생겼는데 CLS_RANK 에 없을 때 (데이터가 바뀔 때만)
];
const covLines = [];
let fnTotal = 0;
let fnHit = 0;
const srcText = (await import('node:fs')).readFileSync(fileURLToPath(AUDIO_INDEX), 'utf8');
const lineOf = (off) => srcText.slice(0, off).split('\n').length;
for (const script of cov.result) {
  if (script.url !== AUDIO_INDEX) continue;
  for (const fn of script.functions) {
    if (!fn.functionName) continue;
    fnTotal++;
    if (fn.ranges[0].count > 0) fnHit++;
    else if (fn.isBlockCoverage || fn.ranges[0].count === 0) covLines.push(`함수 ${fn.functionName} (줄 ${lineOf(fn.ranges[0].startOffset)}) 가 한 번도 불리지 않음`);
    if (!HANDLERS.has(fn.functionName)) continue;
    for (const r of fn.ranges.slice(1)) {
      if (r.count !== 0) continue;
      const a = lineOf(r.startOffset);
      const b = lineOf(r.endOffset);
      const snippet = srcText.slice(r.startOffset, Math.min(r.endOffset, r.startOffset + 70)).replace(/\s+/g, ' ');
      if (ALLOWED_UNCOVERED.some((x) => snippet.includes(x))) continue;
      covLines.push(`${fn.functionName} 줄 ${a}-${b} 이 돌지 않음: ${snippet}`);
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
log(`[audio-smoke] index.js 함수 덮기 ${fnHit} / ${fnTotal}`);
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
