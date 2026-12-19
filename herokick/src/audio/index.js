// src/audio/index.js — AudioSys (ARCHITECTURE 12.7 · 13.6 · 20.8절, GDD 13.2). 담당 audio.
// 효과음은 sfx.js 의 합성 조리법이 기본이고, 에셋 목록에 audio/sfx/<name>.mp3 가 있으면 그 파일이 이긴다.
// 소리 그래프:  목소리마다 [gain → (panner)] → 세계 버스(슬로모션 저역 통과) 또는 UI 버스
//               → 효과음 · 관중 · 음성 · 음악(덕킹) 버스 → master(음소거) → 리미터 → 스피커
// 계약과 다름: 음악의 합성 순서기(music.js) · 관중(crowd.js) · 음성(voice.js) · 믹서(mixer.js)는 M4 의 파일이다.
//   이 기본판은 관중 · 배경음의 잡음 바닥과 합성 기합을 이 파일 안에 작게 두고, 음악은 파일이 있을 때만 튼다(없으면 조용).

import { BALANCE, getHero, getPitch, getSpecial } from '../data/index.js';
import { RECIPES, SFX_NAMES, ELEMENTS, SURFACES, renderSfx } from './sfx.js';
import { shout, noiseBuffer } from './synth.js';

const MAX_VOICES = 40;
const SAME_NAME_GAP = 0.03;          // 초 — 같은 이름이 이보다 가깝게 겹치면 버린다
const CROWD_REACT_GAP = 1.2;         // 초 — "오오!" 사이
const TONE_DOWN = Math.pow(2, -2 / 12);   // 3타째는 한 음 낮게
const MINUS_3DB = Math.pow(10, -3 / 20);
const PAN_SPAN = 16;                 // m — 카메라 목표점에서 이만큼 옆이면 끝까지 기운다
const FADE_TC = 0.08;

/** 관중이 반응하는 타격감 등급의 순위 (GDD 13.1 의 세기 순) */
const CLS_RANK = {
  light: 1, medium: 2, kick_pass: 1, kick_shot: 2, trap: 1, header: 2, bounce: 0, fence: 1,
  steal: 2, body_block: 2, gk_catch: 2, gk_parry: 2, knockdown: 2, perfect_dodge: 2, hazard: 2,
  heavy: 3, counter: 3, kick_perfect: 3, volley: 3, post: 3, goal: 3,
  special_release: 4, special_hit: 4, clash: 5,
};

const SWING = { slide: 'swing_slide', barge: 'swing_heavy', roundhouse: 'swing_heavy', spike: 'swing_heavy' };
const ENT_SOUND = { wall: 'ent_wall', saveWall: 'ent_wall', freeze: 'ent_freeze', shock: 'ent_shock' };
const WHISTLE = { kickoff: 'whistle_start', drop: 'whistle_start', goal: 'whistle_goal', half: 'whistle_half', full: 'whistle_full' };
const CLOCK = { count: 'count_tick', zero: 'count_zero', buzzer: 'buzzer' };
const HAZARD_START = { meteor: 'hazard_meteor', vent: 'hazard_vent', tide: 'hazard_tide', gust: 'hazard_gust' };
const PROMPT = { perfect: 'prompt_perfect', good: 'prompt_good', ok: 'prompt_ok', miss: 'prompt_miss' };

/** 배경음이 없을 때의 잡음 바닥: 거름 종류 · 주파수 · Q · 크기 · 느린 물결(Hz, 깊이) */
const AMBIENCE = {
  stadium: { type: 'lowpass', f: 420, q: 0.6, g: 0.05, lfo: [0.07, 0.25] },
  village: { type: 'lowpass', f: 700, q: 0.7, g: 0.035, lfo: [0.11, 0.3] },
  waves: { type: 'lowpass', f: 520, q: 0.8, g: 0.09, lfo: [0.12, 0.8] },
  space: { type: 'lowpass', f: 110, q: 1.2, g: 0.07, lfo: [0.05, 0.4] },
  wind_cold: { type: 'bandpass', f: 900, q: 2.2, g: 0.08, lfo: [0.17, 0.7] },
  lava: { type: 'lowpass', f: 190, q: 1.0, g: 0.09, lfo: [0.3, 0.35] },
  court: { type: 'lowpass', f: 900, q: 0.6, g: 0.025, lfo: [0.09, 0.2] },
  desert_wind: { type: 'bandpass', f: 620, q: 1.6, g: 0.07, lfo: [0.14, 0.7] },
};
const AMBIENCE_DEFAULT = { type: 'lowpass', f: 500, q: 0.7, g: 0.04, lfo: [0.1, 0.3] };

const BUILD_F0 = { big: 118, normal: 150, slim: 185 };
const VOICE_SHAPE = {
  shout: { rise: 0.85, vowel: [760, 1220], len: [0.35, 0.75] },
  goal: { rise: 1.15, vowel: [700, 1150], len: [0.5, 0.9] },
  hit: { rise: 0.6, vowel: [520, 980], len: [0.2, 0.32] },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dbToGain = (db) => Math.pow(10, db / 20);

/** 짧은 글자열의 해시 → 0…1 (같은 영웅은 언제나 같은 목소리) */
export function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

/** hero → 합성 기합의 { f0, len, rise, vowel } (13.6절: hero.voice 로 높낮이와 길이를 정한다) */
export function voiceParams(hero, kind) {
  const shape = VOICE_SHAPE[kind] || VOICE_SHAPE.shout;
  const line = (hero && hero.voice && hero.voice[kind]) || '';
  const id = (hero && hero.id) || '';
  const base = BUILD_F0[hero && hero.build] || BUILD_F0.normal;
  const tall = hero && hero.height ? clamp((1.75 - hero.height) * 0.6, -0.15, 0.15) : 0;
  const f0 = base * (0.85 + hash01(id) * 0.35) * (1 + tall);
  const len = clamp(shape.len[0] + line.length * 0.012, shape.len[0], shape.len[1]);
  return { f0, len, rise: shape.rise, vowel: shape.vowel };
}

/** 이 사건의 이름을 원소 · 표면으로 푼다 */
function elementName(prefix, element) {
  return prefix + '_' + (ELEMENTS.includes(element) ? element : 'spirit');
}

function surfaceName(prefix, surface) {
  return prefix + '_' + (SURFACES.includes(surface) ? surface : 'grass');
}

function specialElement(ev) {
  if (ev.element) return ev.element;
  const id = ev.specialId || ev.id;
  if (!id) return null;
  try { return getSpecial(id).element; } catch { return null; }
}

export class AudioSys {
  constructor(ctx) {
    this.ctx = ctx;
    this.ac = null;
    this.muted = false;
    this.match = null;
    this.pitch = null;
    this._held = false;          // suspend() 로 재웠다
    this._unlocked = false;
    this._voices = [];           // { out, end, name }
    this._lastPlay = new Map();  // name → ac 시각
    this._lastCrowd = -10;
    this._files = new Map();     // 경로 → AudioBuffer | 'pending' | null
    this._raw = new Map();       // 경로 → ArrayBuffer (맥락이 생기기 전에 받은 것)
    this._want = { music: null, ambience: null, crowd: false };
    this._music = null;          // { id, src, gain }
    this._amb = null;            // { id, nodes[] }
    this._crowd = null;          // { gain, filter, src }
    this._tension = 0;
    this._vis = 1;
    this._vol = this._readVolumes(ctx.settings);
    this._offs = [];
    const bus = ctx.bus;
    if (bus) {
      this._offs.push(bus.on('ui:sfx', (ev) => { if (ev && ev.name) this.play(ev.name, { ui: true }); }));
      this._offs.push(bus.on('settings', (ev) => { if (ev && ev.settings) this.setVolumes(this._readVolumes(ev.settings)); }));
      this._offs.push(bus.on('audio:unlocked', () => this._applyWants()));
      this._offs.push(bus.on('scene', (ev) => { if (ev && ev.id === 'menu' && ev.phase === 'enter') this.music('menu'); }));
    }
  }

  get unlocked() {
    if (!this.ac || !this._unlocked) return false;
    return this._held || this.ac.state === 'running';
  }

  // ── 잠금 · 그래프 ──────────────────────────────────────────────────────────

  /** 사용자 동작 안에서 부른다 → Promise<bool> */
  unlock() {
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return Promise.resolve(false);
    try {
      if (!this.ac) this._build(new AC({ latencyHint: 'interactive' }));
    } catch (err) {
      console.warn('[hk:audio] AudioContext 를 만들지 못함', err);
      return Promise.resolve(false);
    }
    const ac = this.ac;
    // 사용자 동작 안의 resume 이 잠금을 푼다. 일시정지 중이면 풀자마자 다시 재운다.
    const resumed = ac.state === 'running' ? Promise.resolve() : ac.resume();
    return Promise.resolve(resumed).then(() => {
      this._unlocked = ac.state === 'running';
      if (this._unlocked && this._held) ac.suspend().catch(() => {});
      if (this._unlocked) this._decodePending();
      return this._unlocked;
    }, () => false);
  }

  _build(ac) {
    this.ac = ac;
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    limiter.connect(ac.destination);
    const master = ac.createGain();
    master.gain.value = this.muted ? 0 : 1;
    master.connect(limiter);
    const mk = (level, to = master) => { const g = ac.createGain(); g.gain.value = level; g.connect(to); return g; };
    const buses = { sfx: mk(this._vol.sfx), crowd: mk(this._vol.crowd), voice: mk(this._vol.voice), music: mk(this._vol.music) };
    const duck = mk(1, buses.music);
    const slow = ac.createBiquadFilter();
    slow.type = 'lowpass';
    slow.frequency.value = 20000;
    slow.Q.value = 0.5;
    slow.connect(buses.sfx);
    this.g = { master, limiter, duck, slow, ...buses };
    noiseBuffer(ac);
  }

  _readVolumes(settings) {
    const d = BALANCE.modes.options.volume;
    const v = (settings && settings.volume) || {};
    const pick = (k) => clamp(Number.isFinite(v[k]) ? v[k] : d[k], 0, 1);
    return { music: pick('music'), sfx: pick('sfx'), crowd: pick('crowd'), voice: pick('voice') };
  }

  // ── 공개 API ───────────────────────────────────────────────────────────────

  /** → voice | null.  opts = { x, z, gain, pitch, delay, ui } */
  play(name, opts = {}) {
    const ac = this.ac;
    if (!ac || !this._unlocked || this.muted) return null;
    if (!RECIPES[name]) return null;
    const now = ac.currentTime;
    const last = this._lastPlay.get(name);
    if (last !== undefined && now - last < SAME_NAME_GAP) return null;
    if (this._voices.length >= MAX_VOICES) this._reap(true);
    if (this._voices.length >= MAX_VOICES) return null;
    this._lastPlay.set(name, now);

    const jitter = BALANCE.feel.sound.pitchJitter;
    const world = !opts.ui && !name.startsWith('ui_');
    let pitch = (opts.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * jitter);
    if (world && this._vis > 0 && this._vis < 1) pitch *= 0.8 + 0.2 * this._vis;    // 슬로모션의 세계 소리는 낮게
    const t = now + Math.max(0, opts.delay || 0);
    const out = this._voiceOut(name, opts, world);
    const file = this._file('sfx/' + name);
    let end;
    if (file) {
      const src = ac.createBufferSource();
      src.buffer = file;
      src.playbackRate.value = pitch;
      src.connect(out);
      src.start(t);
      end = t + file.duration / pitch;
    } else {
      end = renderSfx(ac, out, name, t, { pitch });
    }
    const voice = { name, end, out, stop: () => this._stopVoice(voice) };
    this._voices.push(voice);
    return voice;
  }

  /** 음악 (파일이 있을 때만 — 합성 순서기는 M4 의 music.js) */
  music(id, opts = {}) {
    this._want.music = id || null;
    if (!this.ac || !this._unlocked) return;
    const fade = opts.fade ?? 1;
    if (this._music && this._music.id === id) return;
    this._stopMusic(fade);
    if (!id) return;
    const path = 'audio/music/' + id + '.mp3';
    if (this.ctx.assets && this.ctx.assets.has(path) === true) {
      this._loadFile(path).then((buf) => {
        if (!buf || this._want.music !== id || !this.ac) return;
        const ac = this.ac;
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = id !== 'victory' && id !== 'defeat';
        const g = ac.createGain();
        g.gain.value = 0;
        g.gain.setTargetAtTime(1, ac.currentTime, Math.max(0.01, fade / 3));
        src.connect(g).connect(this.g.duck);
        src.start();
        this._music = { id, src, gain: g };
      });
    } else {
      this._music = { id, src: null, gain: null };
    }
  }

  /** 경기장 배경음. 파일이 없으면 걸러 낸 잡음 */
  ambience(id) {
    this._want.ambience = id || null;
    if (!this.ac || !this._unlocked) return;
    if (this._amb && this._amb.id === id) return;
    this._stopNodes(this._amb);
    this._amb = null;
    if (!id) return;
    const ac = this.ac;
    const path = 'audio/amb/' + id + '.mp3';
    const amb = { id, nodes: [] };
    this._amb = amb;
    if (this.ctx.assets && this.ctx.assets.has(path) === true) {
      this._loadFile(path).then((buf) => {
        if (!buf || this._amb !== amb) return;
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ac.createGain();
        g.gain.value = 0.6;
        src.connect(g).connect(this.g.crowd);
        src.start();
        amb.nodes.push(src, g);
      });
      return;
    }
    amb.nodes.push(...this._noiseBed(AMBIENCE[id] || AMBIENCE_DEFAULT, this.g.crowd));
  }

  duck(db, seconds) {
    if (!this.ac) return;
    const p = this.g.duck.gain;
    const now = this.ac.currentTime;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(dbToGain(db), now, 0.02);
    p.setTargetAtTime(1, now + Math.max(0.05, seconds), 0.15);
  }

  setVolumes(v = {}) {
    for (const k of ['music', 'sfx', 'crowd', 'voice']) if (Number.isFinite(v[k])) this._vol[k] = clamp(v[k], 0, 1);
    if (!this.ac) return;
    const now = this.ac.currentTime;
    for (const k of ['music', 'sfx', 'crowd', 'voice']) this.g[k].gain.setTargetAtTime(this._vol[k], now, 0.03);
  }

  setMuted(on) {
    this.muted = !!on;
    if (this.ac) this.g.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ac.currentTime, 0.02);
  }

  suspend() {
    this._held = true;
    if (this.ac && this.ac.state === 'running') this.ac.suspend().catch(() => {});
  }

  resume() {
    this._held = false;
    if (this.ac && this.ac.state !== 'running' && this.ac.state !== 'closed') this.ac.resume().catch(() => {});
  }

  names() { return SFX_NAMES.slice(); }

  // ── 생명 주기 ──────────────────────────────────────────────────────────────

  async load(info) {
    const assets = this.ctx.assets;
    if (!assets || !info) return;
    const paths = [];
    for (const name of SFX_NAMES) paths.push('audio/sfx/' + name + '.mp3');
    for (const id of info.heroIds || []) for (const k of ['shout', 'goal', 'hit']) paths.push('audio/voice/' + id + '_' + k + '.mp3');
    // 목록에 있다고 적힌 파일만 받는다(모름 모드에서 404 를 내지 않는다)
    await Promise.all(paths.filter((p) => assets.has(p) === true).map((p) => this._loadFile(p)));
  }

  begin(match) {
    this.match = match;
    let pitch = null;
    try { pitch = getPitch(match.cfg.pitch); } catch { pitch = null; }
    this.pitch = pitch;
    this._tension = 0;
    this._want.crowd = !!(pitch && pitch.look && pitch.look.crowd);
    this.ambience(pitch ? pitch.ambience : null);
    this.music(pitch ? pitch.music : null);
    this._applyCrowd();
  }

  resync(match) {
    this.match = match;
    this._tension = 0;
  }

  onEvent(ev, match) {
    if (!this.ac || !this._unlocked || this.muted || !ev) return;
    this.match = match || this.match;
    if (ev.cls) this._feel(ev);
    this._event(ev);
  }

  sync(match) {
    this.match = match;
    const vis = match && match.time ? match.time.vis : 1;
    this._vis = Number.isFinite(vis) ? vis : 1;
    this._tension = this._tensionOf(match);
  }

  update() {
    if (!this.ac) return;
    this._reap(false);
    const now = this.ac.currentTime;
    const v = this._vis;
    const f = v > 0 && v < 1 ? 900 + 19000 * v * v : 20000;
    this.g.slow.frequency.setTargetAtTime(f, now, 0.05);
    if (this._crowd) this._crowd.gain.gain.setTargetAtTime(0.04 + 0.13 * this._tension, now, 0.4);
  }

  end() {
    this._want.crowd = false;
    this._applyCrowd();
    this.ambience(null);
    this.match = null;
  }

  dispose() {
    for (const off of this._offs) off();
    this._offs = [];
    if (this.ac) this.ac.close().catch(() => {});
    this.ac = null;
    this._voices = [];
    this._music = this._amb = this._crowd = null;
  }

  setQuality() {}
  resize() {}

  // ── 사건 → 소리 ────────────────────────────────────────────────────────────

  _pos(ev) {
    if (Number.isFinite(ev.x)) return { x: ev.x, z: ev.z };
    const m = this.match;
    const id = [ev.victim, ev.by, ev.gk, ev.player].find((v) => Number.isInteger(v) && v >= 0);
    const p = m && id !== undefined ? m.players[id] : null;
    return p ? { x: p.x, z: p.z } : {};
  }

  _humanTeam(team) {
    const m = this.match;
    return !!(m && m.teams && m.teams[team] && m.teams[team].human >= 0);
  }

  _teamOf(id) {
    const m = this.match;
    const p = m && Number.isInteger(id) && id >= 0 ? m.players[id] : null;
    return p ? p.team : -1;
  }

  _crowdOn() { return !!(this.pitch && this.pitch.look && this.pitch.look.crowd); }

  _feel(ev) {
    const c = BALANCE.feel.classes[ev.cls];
    if (!c || !c.sound) return;
    let name = c.sound;
    if (name === 'sp_launch' || name === 'sp_hit') name = elementName(name, specialElement(ev));
    else if (name === 'bounce') {
      if ((ev.mag ?? 1) < 0.05) return;
      name = surfaceName('bounce', ev.surface || (this.pitch && this.pitch.look.surfaceSound));
    } else if (ev.type === 'hazard' && ev.kind === 'bumper') name = 'hazard_bumper';
    const at = this._pos(ev);
    let gain = 1;
    if (ev.cls === 'kick_shot') gain = 0.75 + 0.25 * clamp(ev.mag ?? 1, 0, 1);
    else if (ev.cls === 'bounce') gain = clamp(ev.mag ?? 0.5, 0.15, 1);
    const pitch = ev.combo === 3 ? TONE_DOWN : 1;
    this.play(name, { ...at, gain, pitch });

    if (ev.cls === 'special_release' && ev.impact && ev.kind !== 'save') {
      this.play('sp_imp_' + ev.impact, { ...at, gain: MINUS_3DB });
    }
    if (ev.cls === 'clash' && ev.stage === 'result' && ev.saveId) {
      let imp = null;
      try { imp = getSpecial(ev.saveId).choreo.impact; } catch { imp = null; }
      if (imp) this.play('sp_imp_' + imp, { ...at, gain: MINUS_3DB });
    }
    const from = CLS_RANK[BALANCE.feel.sound.crowdReactFrom] ?? 3;
    if ((CLS_RANK[ev.cls] ?? 0) >= from && ev.cls !== 'goal' && ev.cls !== 'post') {
      this.duck(BALANCE.feel.sound.musicDuckDb, BALANCE.feel.sound.musicDuckSec);
      const now = this.ac.currentTime;
      if (this._crowdOn() && now - this._lastCrowd > CROWD_REACT_GAP) {
        this._lastCrowd = now;
        this.play('crowd_ooh', { delay: 0.08, gain: 0.8 });
      }
    }
  }

  _event(ev) {
    const at = () => this._pos(ev);
    switch (ev.type) {
      case 'whistle': if (WHISTLE[ev.kind]) this.play(WHISTLE[ev.kind]); break;
      case 'clock': if (CLOCK[ev.kind]) this.play(CLOCK[ev.kind]); break;
      case 'swing': this.play(SWING[ev.kind] || 'swing_light', { ...at(), gain: 0.8 }); break;
      case 'whiff': this.play('whiff', { ...at(), gain: 0.8 }); break;
      case 'step': this._step(ev); break;
      case 'cutback': this.play('cutback', { ...at(), gain: 0.6 }); break;
      case 'jump': this.play('jump', { ...at(), gain: 0.7 }); break;
      case 'land': this.play(ev.hard ? 'land_hard' : 'land', at()); break;
      case 'dodge': this.play(ev.kind === 'spin' ? 'spin' : 'dodge', at()); break;
      case 'combo': if (ev.count === 3) this.play('combo_3'); else if (ev.count === 5) this.play('combo_5'); break;
      case 'stun': if (ev.kind) this.play('stun_' + ev.kind, at()); break;
      case 'stunEnd': if (ev.broken) this.play('stun_break', at()); break;
      case 'gauge': this._gauge(ev); break;
      case 'specialDenied': if (this._humanTeam(this._teamOf(ev.by))) this.play('denied'); break;
      case 'special': this._special(ev, this.match); break;
      case 'summon': if (ev.stage) this.play('summon_' + ev.stage, at()); break;
      case 'clash': if (ev.stage === 'start') this.play('clash_start', at()); break;
      case 'clashMash': this.play('clash_mash', { gain: 0.7, pitch: 1 + clamp(ev.count || 0, 0, 30) * 0.01 }); break;
      case 'gkPrompt': this._prompt(ev); break;
      case 'duel': this.play('duel', at()); break;
      case 'entSpawn': this._entSpawn(ev); break;
      case 'entEnd': if (ev.reason === 'broken') this.play('ent_break', at()); break;
      case 'hazard': this._hazard(ev); break;
      case 'goal': this._goal(ev); break;
      case 'ballPost': if (this._crowdOn()) this.play('crowd_gasp', { delay: 0.1 }); break;
      case 'knockdown': this._voice(ev.victim, 'hit', at()); break;
      case 'switchPlayer': if (ev.human >= 0 && !ev.auto) this.play('ui_switch', { ui: true }); break;
      case 'matchEnd': this._matchEnd(ev); break;
      default: break;
    }
  }

  _step(ev) {
    const m = this.match;
    if (!m) return;
    const ctrl = m.teams.some((t) => t.ctrl === ev.by && t.human >= 0);
    const owner = m.ball && m.ball.owner === ev.by;
    if (!ctrl && !owner) return;
    const name = surfaceName('step', ev.surface || (this.pitch && this.pitch.look.surfaceSound));
    this.play(name, { x: ev.x, z: ev.z, gain: ev.sprint ? 0.55 : 0.35 });
  }

  _gauge(ev) {
    const human = this._humanTeam(ev.team);
    const anyHuman = this.match && this.match.teams.some((t) => t.human >= 0);
    const gain = human ? 1 : anyHuman ? 0 : 0.4;
    if (gain <= 0) return;
    if (ev.spent) this.play('ki_spend', { gain });
    else if (ev.bar === 3) this.play('ki_full', { gain });
    else if (ev.bar === 1 || ev.bar === 2) this.play('ki_bar', { gain });
  }

  _special(ev, match) {
    if (ev.phase === 'cutin') {
      // 날아오는 상대의 필살 슛을 막는 필살 세이브의 컷인은 격돌 컷인(양쪽 띠 — cutin.js) — 맞부딪치는 소리로
      const b = match && match.ball;
      const shooter = b && b.sp && match.players ? match.players[b.sp.by] : null;
      const caster = match && match.players ? match.players[ev.by] : null;
      const versus = ev.kind === 'save' && shooter && caster && shooter.team !== caster.team;
      this.play(ev.ultimate ? 'cutin_ult' : versus ? 'cutin_clash' : 'cutin_in', { ui: true });
      this._voice(ev.by, 'shout', {}, 0.12);
    } else if (ev.phase === 'windup') {
      this.play('sp_windup', this._pos(ev));
    } else if (ev.phase === 'impact' && (!ev.victims || ev.victims.length === 0) && ev.what !== 'player') {
      this.play(elementName('sp_hit', specialElement(ev)), { ...this._pos(ev), gain: 0.8 });
    }
  }

  _prompt(ev) {
    if (ev.stage === 'show') this.play('prompt_show', { ui: true });
    else if (ev.stage === 'press') this.play(PROMPT[ev.grade] || 'prompt_ok', { ui: true });
    else if (ev.stage === 'expire') this.play('prompt_miss', { ui: true });
  }

  _entSpawn(ev) {
    // 계약과 다름: 9.6절의 entSpawn.type 이 사건의 type 과 부딪친다 — entType 을 먼저 보고, 없으면 match.ents 에서 찾는다
    let type = ev.entType;
    if (!type && this.match && this.match.ents) {
      const e = this.match.ents.find((x) => x.id === ev.ent);
      type = e ? e.type : null;
    }
    if (ENT_SOUND[type]) this.play(ENT_SOUND[type], this._pos(ev));
  }

  _hazard(ev) {
    if (ev.stage === 'warn') this.play('hazard_warn', { x: ev.x, z: ev.z, gain: 0.8 });
    else if (ev.stage === 'start' && HAZARD_START[ev.kind]) this.play(HAZARD_START[ev.kind], { x: ev.x, z: ev.z });
  }

  _goal(ev) {
    this.duck(-12, 1.6);
    if (this._crowdOn()) {
      if (ev.team === 0 && !ev.own) {
        this.play('crowd_cheer', { delay: 0.05 });
        this.play('goal_horn', { delay: 0.3, gain: 0.7 });
      } else this.play('crowd_gasp', { delay: 0.05 });
    }
    this._voice(ev.scorer, 'goal', {}, 0.35);
  }

  _matchEnd(ev) {
    const m = this.match;
    const humanTeam = m ? m.teams.findIndex((t) => t.human >= 0) : -1;
    const side = humanTeam >= 0 ? humanTeam : 0;
    this.music(ev.winner === side ? 'victory' : ev.winner === -1 || ev.winner == null ? 'victory' : 'defeat');
  }

  /** 영웅의 목소리: 파일이 있으면 그것, 없으면 hero.voice 로 정한 합성 기합 */
  _voice(playerId, kind, at = {}, delay = 0) {
    const m = this.match;
    const p = m && Number.isInteger(playerId) && playerId >= 0 ? m.players[playerId] : null;
    if (!p || !this.ac) return null;
    const now = this.ac.currentTime;
    const key = 'voice:' + playerId + ':' + kind;
    const last = this._lastPlay.get(key);
    if (last !== undefined && now - last < 0.4) return null;
    if (this._voices.length >= MAX_VOICES) return null;
    this._lastPlay.set(key, now);
    const out = this._voiceOut(key, at, false, this.g.voice);
    const t = now + delay;
    const file = this._file('voice/' + p.heroId + '_' + kind);
    let end;
    if (file) {
      const src = this.ac.createBufferSource();
      src.buffer = file;
      src.connect(out);
      src.start(t);
      end = t + file.duration;
    } else {
      let hero = null;
      try { hero = getHero(p.heroId); } catch { hero = null; }
      const v = voiceParams(hero || { id: p.heroId }, kind);
      end = shout(this.ac, out, t, { f0: v.f0, len: v.len, gain: 0.32, rise: v.rise, vowel: v.vowel });
    }
    const voice = { name: key, end, out, stop: () => this._stopVoice(voice) };
    this._voices.push(voice);
    return voice;
  }

  // ── 안쪽 ──────────────────────────────────────────────────────────────────

  _voiceOut(name, opts, world, dest) {
    const ac = this.ac;
    const g = ac.createGain();
    let gain = opts.gain ?? 1;
    let head = g;
    const target = dest || (name.startsWith('crowd_') ? this.g.crowd : world ? this.g.slow : this.g.sfx);
    if (Number.isFinite(opts.x) && world) {
      const cam = this.ctx.camera && this.ctx.camera.target;
      const cx = cam && Number.isFinite(cam.x) ? cam.x : 0;
      const cz = cam && Number.isFinite(cam.z) ? cam.z : 0;
      const dx = opts.x - cx;
      const dz = (opts.z || 0) - cz;
      gain *= clamp(1 - Math.hypot(dx, dz) / 70, 0.45, 1);
      if (ac.createStereoPanner) {
        const pan = ac.createStereoPanner();
        pan.pan.value = clamp(dx / PAN_SPAN, -1, 1) * 0.8;
        g.connect(pan);
        head = pan;
      }
    }
    g.gain.value = gain;
    head.connect(target);
    return g;
  }

  _stopVoice(voice) {
    if (!this.ac || !voice.out) return;
    const now = this.ac.currentTime;
    voice.out.gain.cancelScheduledValues(now);
    voice.out.gain.setTargetAtTime(0, now, 0.02);
    voice.end = Math.min(voice.end, now + 0.1);
  }

  /** 끝난 목소리의 노드를 뗀다 (오디오 시계 기준 — 멈춘 동안 잘리지 않는다). force 면 가장 오래된 것 하나라도 */
  _reap(force) {
    const now = this.ac.currentTime;
    let n = 0;
    this._voices = this._voices.filter((v) => {
      if (v.end + 0.1 < now) { try { v.out.disconnect(); } catch { /* 이미 떨어짐 */ } n++; return false; }
      return true;
    });
    if (force && n === 0 && this._voices.length) {
      const v = this._voices.shift();
      this._stopVoice(v);
      setTimeout(() => { try { v.out.disconnect(); } catch { /* 이미 떨어짐 */ } }, 150);
    }
    if (this._lastPlay.size > 400) this._lastPlay.clear();
  }

  _noiseBed(o, dest) {
    const ac = this.ac;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac);
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = o.type;
    f.frequency.value = o.f;
    f.Q.value = o.q;
    const g = ac.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(o.g, ac.currentTime, 0.6);
    const wob = ac.createGain();
    wob.gain.value = 1 - o.lfo[1] * 0.5;
    const lfo = ac.createOscillator();
    lfo.frequency.value = o.lfo[0];
    const depth = ac.createGain();
    depth.gain.value = o.lfo[1] * 0.5;
    lfo.connect(depth).connect(wob.gain);
    src.connect(f).connect(wob).connect(g).connect(dest);
    src.start();
    lfo.start();
    return [src, lfo, g, f, wob, depth];
  }

  _stopNodes(holder, fade = 0.4) {
    if (!holder || !this.ac) return;
    const now = this.ac.currentTime;
    for (const n of holder.nodes || []) {
      if (n instanceof GainNode) n.gain.setTargetAtTime(0, now, fade / 3);
      else if (typeof n.stop === 'function') { try { n.stop(now + fade + 0.1); } catch { /* 이미 멈춤 */ } }
    }
  }

  _stopMusic(fade) {
    const cur = this._music;
    this._music = null;
    if (!cur || !cur.src || !this.ac) return;
    const now = this.ac.currentTime;
    cur.gain.gain.setTargetAtTime(0, now, Math.max(0.01, fade / 3));
    try { cur.src.stop(now + fade + 0.1); } catch { /* 이미 멈춤 */ }
  }

  _applyCrowd() {
    if (!this.ac || !this._unlocked) return;
    const want = this._want.crowd;
    if (want && !this._crowd) {
      const nodes = this._noiseBed({ type: 'bandpass', f: 750, q: 0.7, g: 0.05, lfo: [0.23, 0.3] }, this.g.crowd);
      this._crowd = { nodes, gain: nodes[2] };
    } else if (!want && this._crowd) {
      this._stopNodes(this._crowd);
      this._crowd = null;
    }
  }

  _applyWants() {
    if (!this.ac || !this._unlocked) return;
    const w = this._want;
    if (w.ambience && (!this._amb || this._amb.id !== w.ambience)) this.ambience(w.ambience);
    if (w.music && (!this._music || this._music.id !== w.music)) this.music(w.music);
    this._applyCrowd();
  }

  /** 관중의 긴장 0…1: 공이 골문에 가까울수록, 슛이 날아가는 동안, 필살기 동안 */
  _tensionOf(m) {
    if (!m || !m.ball) return 0;
    if (m.phase !== 'play') return m.phase === 'goal' ? 1 : 0.1;
    const b = m.ball;
    const L = BALANCE.field.halfLength;
    const near = clamp(1 - (L - Math.abs(b.x)) / 12, 0, 1);
    const flying = b.shot || b.sp ? 0.6 : 0;
    const special = m.cine || b.mode === 'special' || m.clash ? 1 : 0;
    return Math.max(near * 0.8, flying, special);
  }

  /** 받아 둔(또는 받는 중인) 파일 → AudioBuffer | null. 아직이면 받기를 걸고 null (이번은 합성음) */
  _file(rel) {
    const path = 'audio/' + rel + '.mp3';
    const v = this._files.get(path);
    if (v && v !== 'pending') return v;
    return null;
  }

  _loadFile(path) {
    const cur = this._files.get(path);
    if (cur && cur !== 'pending') return Promise.resolve(cur);
    if (!this.ctx.assets) return Promise.resolve(null);
    this._files.set(path, 'pending');
    return this.ctx.assets.buffer(path).then((raw) => {
      if (!raw) { this._files.set(path, null); return null; }
      if (!this.ac) { this._raw.set(path, raw); return null; }
      return this._decode(path, raw);
    });
  }

  _decode(path, raw) {
    return this.ac.decodeAudioData(raw.slice(0)).then((buf) => { this._files.set(path, buf); return buf; }, () => {
      console.warn('[hk:audio] 소리 파일을 풀지 못함', path);
      this._files.set(path, null);
      return null;
    });
  }

  _decodePending() {
    for (const [path, raw] of this._raw) this._decode(path, raw);
    this._raw.clear();
  }
}
