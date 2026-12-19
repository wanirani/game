// src/audio/index.js — AudioSys (ARCHITECTURE 12.7 · 13.6 · 20.8절, GDD 13.2 · 16.3). 담당 audio.
//
// 사용자 동작 안의 unlock() 이 AudioContext 를 만들고, 그 위에 네 층을 세운다:
//   mixer.js  버스(music · sfx · crowd · voice) · 음량 · 덕킹 · 리미터
//   music.js  음악 (파일 → 없으면 다섯 음 음계의 합성 순서기). 경기 상태(골든골 · 마지막 10초 · 결과)에 따라 바뀐다
//   crowd.js  관중 바닥과 경기장 배경음, 함성 · 야유
//   voice.js  해설과 영웅의 기합 (파일 → 없으면 음절을 따르는 합성음)
// 효과음은 sfx.js 의 합성 조리법이 기본이고, 에셋 목록에 audio/sfx/<name>.mp3 가 있으면 그 파일이 이긴다.
// 경기 상태는 읽기만 한다(20.13절). 음악 · 관중 · 해설은 onEvent 로 받은 사건과 sync 의 상태로만 움직인다.
// 잠금이 풀리기 전에 받은 부탁(음악 · 배경음 · 경기장)은 기억해 두었다가 풀리는 순간 건다.

import { BALANCE, getHero, getPitch, getSpecial } from '../data/index.js';
import { RECIPES, SFX_NAMES, ELEMENTS, SURFACES, renderSfx } from './sfx.js';
import { Mixer, readVolumes, clamp } from './mixer.js';
import { MusicPlayer, MUSIC_IDS } from './music.js';
import { Crowd, tensionOf } from './crowd.js';
import { Voice } from './voice.js';

const MAX_VOICES = 40;
const SAME_NAME_GAP = 0.03;          // 초 — 같은 이름이 이보다 가깝게 겹치면 버린다
const TONE_DOWN = Math.pow(2, -2 / 12);   // 3타째는 한 음 낮게
const MINUS_3DB = Math.pow(10, -3 / 20);
const PAN_SPAN = 16;                 // m — 카메라 목표점에서 이만큼 옆이면 끝까지 기운다
const PUMP_MS = 40;
const GESTURES = ['pointerdown', 'keydown', 'touchend'];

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
const CLASH_CALL = { catch: 'catch', parry: 'parry', reflect: 'reflect', perfectReflect: 'perfectReflect' };

/** 음악의 덕킹 (GDD 13.2 의 heavy 이상은 BALANCE.feel.sound) */
const DUCK = { goal: [-12, 1.8], cutin: -9, clash: [-8, 1.2] };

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

const safe = (fn) => (id) => { try { return id ? fn(id) : null; } catch { return null; } };
const heroOf = safe(getHero);
const specialOf = safe(getSpecial);
const pitchOf = safe(getPitch);

export class AudioSys {
  constructor(ctx) {
    this.ctx = ctx;
    this.ac = null;
    this.mix = null;
    this.tracks = null;          // MusicPlayer
    this.crowd = null;
    this.voice = null;
    this.muted = false;
    this.match = null;
    this.pitch = null;
    this._held = false;          // suspend() 로 재웠다
    this._unlocked = false;
    this._voices = [];           // { out, end, name }
    this._lastPlay = new Map();  // name → ac 시각
    this._files = new Map();     // 경로 → AudioBuffer | 'pending' | null
    this._raw = new Map();       // 경로 → ArrayBuffer (맥락이 생기기 전에 받은 것)
    this._want = { music: 'menu', ambience: null, pitch: null };
    this._dir = { urgency: 0, golden: -1, period: 0, ended: false };
    this._vis = 1;
    this._vol = readVolumes(ctx.settings);
    this._timer = 0;
    this._gestureArmed = false;
    this._offs = [];
    const bus = ctx.bus;
    if (bus) {
      this._offs.push(bus.on('ui:sfx', (ev) => { if (ev && ev.name) this.play(ev.name, { ui: true }); }));
      this._offs.push(bus.on('settings', (ev) => { if (ev && ev.settings) this.setVolumes(readVolumes(ev.settings)); }));
      this._offs.push(bus.on('audio:unlocked', () => this._applyWants()));
      // 메뉴 장면: 메뉴 곡. 다만 경기 뒤 결과 화면으로 돌아온 것이면 승리 · 패배 곡을 끝까지 듣고 메뉴 곡으로 (곡의 next)
      this._offs.push(bus.on('scene', (ev) => {
        if (!ev || ev.id !== 'menu' || ev.phase !== 'enter') return;
        if (this._want.music === 'victory' || this._want.music === 'defeat') return;
        this.music('menu');
      }));
      this._offs.push(bus.on('match', (ev) => { if (ev && ev.phase === 'end' && !ev.summary) this.music('menu'); }));
    }
  }

  get unlocked() {
    if (!this.ac || !this._unlocked) return false;
    return this._held || this.ac.state === 'running';
  }

  get _ready() { return !!(this.ac && this._unlocked && this.mix); }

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
      const first = !this._unlocked;
      this._unlocked = ac.state === 'running';
      if (this._unlocked && this._held) ac.suspend().catch(() => {});
      if (this._unlocked) {
        this._decodePending();
        if (first) this._applyWants();
      }
      return this._unlocked;
    }, () => false);
  }

  _build(ac) {
    this.ac = ac;
    this.mix = new Mixer(ac, { volumes: this._vol, muted: this.muted });
    this.tracks = new MusicPlayer({ ac, out: this.mix.input.music, file: (id) => this._listedFile('audio/music/' + id + '.mp3'), timer: false });
    this.tracks.onEnd((id, next) => { if (next && this._want.music === id) this.music(next, { fade: 2 }); });
    this.crowd = new Crowd({
      ac, out: this.mix.input.crowd, file: (path) => this._listedFile(path),
      play: (name, o) => this.play(name, { ...o, bus: 'crowd' }),
    });
    this.voice = new Voice({
      ac, out: this.mix.input.voice, file: (rel) => this._file(rel), text: (key) => this._text(key), hero: heroOf, special: specialOf,
    });
    this.voice.volume = this._vol.voice;
    try {
      ac.addEventListener('statechange', () => {
        if (this.ac === ac && this._unlocked && !this._held && ac.state !== 'running' && ac.state !== 'closed') this._armGesture();
      });
    } catch { /* 옛 브라우저 */ }
    if (typeof setInterval === 'function') this._timer = setInterval(() => this._pump(), PUMP_MS);
  }

  /** 음악 · 관중의 예약과 끝난 목소리 치우기 (타이머) */
  _pump() {
    if (!this.ac || this.ac.state !== 'running') return;
    this.tracks.pump();
    this.crowd.pump();
    this._reap(false);
  }

  /** 브라우저가 소리를 재웠다(iOS 의 끼어들기 등): 다음 사용자 동작에서 깨운다 */
  _armGesture() {
    if (this._gestureArmed || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    this._gestureArmed = true;
    const wake = () => {
      for (const t of GESTURES) window.removeEventListener(t, wake, true);
      this._gestureArmed = false;
      const ac = this.ac;
      if (ac && !this._held && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {});
    };
    for (const t of GESTURES) window.addEventListener(t, wake, true);
  }

  // ── 공개 API ───────────────────────────────────────────────────────────────

  /** → voice | null.  opts = { x, z, gain, pitch, delay, ui, bus: 'crowd' } */
  play(name, opts = {}) {
    const ac = this.ac;
    if (!this._ready || this.muted) return null;
    if (!RECIPES[name]) return null;
    const now = ac.currentTime;
    const last = this._lastPlay.get(name);
    if (last !== undefined && now - last < SAME_NAME_GAP) return null;
    if (this._voices.length >= MAX_VOICES) this._reap(true);
    if (this._voices.length >= MAX_VOICES) return null;
    this._lastPlay.set(name, now);

    const jitter = BALANCE.feel.sound.pitchJitter;
    const crowd = opts.bus === 'crowd' || name.startsWith('crowd_');
    const world = !crowd && !opts.ui && !name.startsWith('ui_');
    let pitch = (opts.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * jitter);
    if (world && this._vis > 0 && this._vis < 1) pitch *= 0.8 + 0.2 * this._vis;    // 슬로모션의 세계 소리는 낮게
    const t = now + Math.max(0, opts.delay || 0);
    const out = this._voiceOut(opts, world, crowd ? this.mix.input.crowd : world ? this.mix.input.world : this.mix.input.ui);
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

  /** 음악. id: 'menu' | 'match_a'…'match_d' | 'golden' | 'victory' | 'defeat' | null. opts = { fade: 1 } */
  music(id, opts = {}) {
    const want = id && MUSIC_IDS.includes(id) ? id : null;
    this._want.music = want;
    if (!this._ready) return;
    this.tracks.setIntensity(null);
    this.tracks.setUrgency(0);
    this.tracks.setTempo(1);
    this.tracks.play(want, { fade: opts.fade ?? 1 });
  }

  /** 경기장 배경음 (pitch.ambience). 파일이 없으면 걸러 낸 잡음. null 이면 끈다 */
  ambience(id) {
    this._want.ambience = id || null;
    if (this._ready) this.crowd.ambience(id || null);
  }

  duck(db, seconds) { if (this.mix) this.mix.duck(db, seconds); }

  setVolumes(v = {}) {
    for (const k of ['music', 'sfx', 'crowd', 'voice']) if (Number.isFinite(v[k])) this._vol[k] = clamp(v[k], 0, 1);
    if (!this.mix) return;
    this.mix.setVolumes(this._vol);
    this.voice.volume = this._vol.voice;
  }

  setMuted(on) {
    this.muted = !!on;
    if (this.mix) this.mix.setMuted(this.muted);
  }

  suspend() {
    this._held = true;
    if (this.ac && this.ac.state === 'running') this.ac.suspend().catch(() => {});
  }

  resume() {
    this._held = false;
    const ac = this.ac;
    if (!ac || ac.state === 'running' || ac.state === 'closed') return;
    // 사용자 동작 밖에서는 거절될 수 있다(iOS) — 그러면 다음 누름에서 깨운다
    ac.resume().then(() => { if (ac.state !== 'running' && !this._held) this._armGesture(); }, () => this._armGesture());
  }

  names() { return SFX_NAMES.slice(); }

  /** 음악 id 들 (audiolab) */
  musicIds() { return MUSIC_IDS.slice(); }

  /** 해설 한 마디 (audiolab · 시험). key 는 voice.js 의 ANNOUNCER 열쇠 */
  announce(key, opts) { return this._ready && !this.muted ? this.voice.announce(key, opts) : null; }

  /** 지금의 모습 — 시험 · audiolab 용 (상태를 바꾸지 않는다) */
  info() {
    return {
      unlocked: this.unlocked, muted: this.muted, held: this._held, state: this.ac ? this.ac.state : 'none',
      want: { ...this._want, pitch: this._want.pitch ? this._want.pitch.id : null },
      music: this.tracks ? this.tracks.state() : null, crowd: this.crowd ? this.crowd.state() : null,
      duckDb: this.mix ? Math.round(this.mix.duckDb() * 10) / 10 : 0, volumes: { ...this._vol }, voices: this._voices.length,
      director: { ...this._dir },
    };
  }

  // ── 생명 주기 ──────────────────────────────────────────────────────────────

  async load(info) {
    const assets = this.ctx.assets;
    if (!assets || !info) return;
    const paths = [];
    for (const name of SFX_NAMES) paths.push('audio/sfx/' + name + '.mp3');
    for (const id of info.heroIds || []) for (const k of ['shout', 'goal', 'hit']) paths.push('audio/voice/' + id + '_' + k + '.mp3');
    for (const sp of info.specials || []) if (sp && sp.id) paths.push('audio/voice/sp_' + sp.id + '.mp3');
    for (const key of ['goal', 'ownGoal', 'kickoff', 'golden', 'judge', 'clash', 'catch', 'parry', 'reflect', 'perfectReflect', 'buzzer', 'duel', 'half', 'full', 'win', 'lose']) {
      paths.push('audio/voice/ann_' + key + '.mp3');
    }
    const pitch = info.pitch;
    if (pitch) {
      for (const id of [pitch.music, 'golden', 'victory', 'defeat']) if (id) paths.push('audio/music/' + id + '.mp3');
      if (pitch.ambience) paths.push('audio/amb/' + pitch.ambience + '.mp3');
    }
    // 목록에 있다고 적힌 파일만 받는다(모름 모드에서 404 를 내지 않는다). 경기 중에는 새로 받지 않는다 (17.4절)
    await Promise.all(paths.filter((p) => assets.has(p) === true).map((p) => this._loadFile(p)));
  }

  begin(match) {
    this.match = match;
    const pitch = pitchOf(match && match.cfg ? match.cfg.pitch : null);
    this.pitch = pitch;
    this._dir = { urgency: 0, golden: match && match.period === 3 ? match.golden.stage : -1, period: 0, ended: false };
    this._want.pitch = pitch;
    this._want.ambience = pitch ? pitch.ambience : null;
    if (this._ready) this.crowd.setPitch(pitch);
    this.music(match && match.period === 3 ? 'golden' : this._matchTrack());
  }

  resync(match) {
    this.match = match;
    if (!match) return;
    // 빨리 감기 · 되돌리기 뒤: 골든골이면 긴장 곡, 아니면 경기장 곡 (사건 없이 상태만 보고)
    const golden = match.period === 3;
    const wantId = match.phase === 'ended' ? this._want.music : golden ? 'golden' : this._matchTrack();
    this._dir.urgency = 0;
    this._dir.golden = golden ? match.golden.stage : -1;
    if (wantId !== this._want.music) this.music(wantId, { fade: 0.6 });
    else if (this._ready) { this.tracks.setUrgency(0); this.tracks.setTempo(golden ? 1 + 0.03 * Math.max(0, match.golden.stage) : 1); }
  }

  onEvent(ev, match) {
    if (!ev) return;
    this.match = match || this.match;
    this._direct(ev);
    if (!this._ready || this.muted) return;
    if (ev.cls) this._feel(ev);
    this._event(ev);
  }

  sync(match) {
    this.match = match;
    const vis = match && match.time ? match.time.vis : 1;
    this._vis = Number.isFinite(vis) ? vis : 1;
    if (this.crowd) this.crowd.setTension(tensionOf(match));
  }

  update() {
    if (!this._ready) return;
    this.mix.setSlow(this._vis);
    this.crowd.update(false);
  }

  end() {
    this._want.pitch = null;
    this._want.ambience = null;
    if (this._ready) this.crowd.stop();
    this._vis = 1;
    if (this.mix) { this.mix.setSlow(1); this.mix.releaseAll(); }
    this.match = null;
  }

  dispose() {
    for (const off of this._offs) off();
    this._offs = [];
    if (this._timer) clearInterval(this._timer);
    this._timer = 0;
    if (this.tracks) this.tracks.dispose();
    if (this.crowd) this.crowd.dispose();
    if (this.voice) this.voice.dispose();
    if (this.mix) this.mix.dispose();
    if (this.ac) this.ac.close().catch(() => {});
    this.ac = null;
    this.mix = this.tracks = this.crowd = this.voice = null;
    this._voices = [];
  }

  setQuality() {}
  resize() {}

  // ── 경기의 흐름 → 음악 · 관중 · 해설 ─────────────────────────────────────────

  _matchTrack() {
    const id = this.pitch && this.pitch.music;
    return MUSIC_IDS.includes(id) ? id : 'match_a';
  }

  _humanSide() {
    const m = this.match;
    return m && m.teams ? m.teams.findIndex((t) => t.human >= 0) : -1;
  }

  /** 음악의 흐름. 잠금 전에도 돌아 원하는 곡을 기억한다 (풀리면 그 곡으로) */
  _direct(ev) {
    const d = this._dir;
    const T = this._ready ? this.tracks : null;
    switch (ev.type) {
      case 'clock':
        if (ev.kind === 'count' && Number.isFinite(ev.secondsLeft)) {
          d.urgency = clamp((11 - ev.secondsLeft) / 10, 0, 1);
          if (T) { T.setUrgency(d.urgency); T.setIntensity(0.65 + 0.35 * d.urgency); T.setTempo(1 + 0.06 * d.urgency); }
        }
        break;
      case 'whistle':
        if (ev.kind === 'half' || ev.kind === 'full' || ev.kind === 'goal') {
          d.urgency = 0;
          if (T) { T.setUrgency(0); T.setTempo(1); T.setIntensity(ev.kind === 'half' ? 0.3 : null); }
        }
        break;
      case 'kickoff':
        if (T && d.urgency === 0) T.setIntensity(null);
        break;
      case 'golden':
        d.golden = ev.stage;
        if (ev.stage === 0) this.music('golden', { fade: 1.5 });
        else if (T && ev.stage < 4) { T.setIntensity(Math.min(1, 0.85 + 0.05 * ev.stage)); T.setTempo(1 + 0.03 * ev.stage); }
        break;
      case 'matchEnd': {
        d.ended = true;
        const side = this._humanSide();
        // 사람의 팀이 이기면 승리, 지면 패배. 관전(사람 없음)과 무승부는 승리 곡으로 마무리한다
        const lose = side >= 0 && ev.winner !== side && ev.winner !== -1;
        this.music(lose ? 'defeat' : 'victory', { fade: 0.4 });
        break;
      }
      default: break;
    }
  }

  // ── 사건 → 소리 ────────────────────────────────────────────────────────────

  _pos(ev) {
    if (Number.isFinite(ev.x)) return { x: ev.x, z: ev.z };
    const m = this.match;
    const id = [ev.victim, ev.by, ev.gk, ev.player].find((v) => Number.isInteger(v) && v >= 0);
    const p = m && m.players && id !== undefined ? m.players[id] : null;
    return p ? { x: p.x, z: p.z } : {};
  }

  _humanTeam(team) {
    const m = this.match;
    return !!(m && m.teams && m.teams[team] && m.teams[team].human >= 0);
  }

  _teamOf(id) {
    const m = this.match;
    const p = m && m.players && Number.isInteger(id) && id >= 0 ? m.players[id] : null;
    return p ? p.team : -1;
  }

  _feel(ev) {
    const c = BALANCE.feel.classes[ev.cls];
    if (!c || !c.sound) return;
    let name = c.sound;
    if (name === 'sp_launch' || name === 'sp_hit') name = elementName(name, specialElement(ev));
    else if (name === 'bounce') {
      if ((ev.mag ?? 1) < 0.05) return;
      name = surfaceName('bounce', ev.surface || (this.pitch && this.pitch.look && this.pitch.look.surfaceSound));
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
    if (ev.cls === 'special_release') this.crowd.react(ev.ultimate ? 'ultimate' : 'special');
    if (ev.cls === 'clash' && ev.stage === 'result' && ev.saveId) {
      const sp = specialOf(ev.saveId);
      const imp = sp && sp.choreo ? sp.choreo.impact : null;
      if (imp) this.play('sp_imp_' + imp, { ...at, gain: MINUS_3DB });
    }
    const from = CLS_RANK[BALANCE.feel.sound.crowdReactFrom] ?? 3;
    if ((CLS_RANK[ev.cls] ?? 0) >= from && ev.cls !== 'goal' && ev.cls !== 'post') {
      this.duck(BALANCE.feel.sound.musicDuckDb, BALANCE.feel.sound.musicDuckSec);
      this.crowd.react('heavy');
    }
  }

  _event(ev) {
    const at = () => this._pos(ev);
    switch (ev.type) {
      case 'whistle': if (WHISTLE[ev.kind]) this.play(WHISTLE[ev.kind]); if (ev.kind === 'half') this.voice.announce('half', { delay: 0.6 }); break;
      case 'clock':
        if (CLOCK[ev.kind]) this.play(CLOCK[ev.kind]);
        if (ev.kind === 'buzzer') { this.voice.announce('buzzer', { delay: 0.2 }); this.crowd.react('chance'); }
        break;
      case 'kickoff': this._kickoff(ev); break;
      case 'golden': this._golden(ev); break;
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
      case 'clash': this._clash(ev); break;
      case 'clashMash': this.play('clash_mash', { gain: 0.7, pitch: 1 + clamp(ev.count || 0, 0, 30) * 0.01 }); break;
      case 'gkPrompt': this._prompt(ev); break;
      case 'duel': this.play('duel', at()); this.voice.announce('duel', { delay: 0.15 }); break;
      case 'entSpawn': this._entSpawn(ev); break;
      case 'entEnd': if (ev.reason === 'broken') this.play('ent_break', at()); break;
      case 'hazard': this._hazard(ev); break;
      case 'shot': if (ev.onTarget) this.crowd.react('chance'); break;
      case 'save': this.crowd.react('save'); break;
      case 'goal': this._goal(ev); break;
      case 'ballPost': this.crowd.react('post'); break;
      case 'knockdown': this._voice(ev.victim, 'hit'); break;
      case 'switchPlayer': if (ev.human >= 0 && !ev.auto) this.play('ui_switch', { ui: true }); break;
      case 'matchEnd': this._matchEnd(ev); break;
      default: break;
    }
  }

  _kickoff(ev) {
    if (ev.period === this._dir.period) return;
    this._dir.period = ev.period;
    this.crowd.react('kickoff');
    if (ev.period !== 3) this.voice.announce('kickoff', { delay: 0.2 });
  }

  _golden(ev) {
    if (ev.stage === 0) { this.voice.announce('golden', { delay: 0.5, force: true }); this.crowd.react('clash'); }
    else if (ev.stage === 4) this.voice.announce('judge', { delay: 0.3, force: true });
    else this.crowd.react('chance');
  }

  _step(ev) {
    const m = this.match;
    if (!m || !m.teams) return;
    const ctrl = m.teams.some((t) => t.ctrl === ev.by && t.human >= 0);
    const owner = m.ball && m.ball.owner === ev.by;
    if (!ctrl && !owner) return;
    const name = surfaceName('step', ev.surface || (this.pitch && this.pitch.look && this.pitch.look.surfaceSound));
    this.play(name, { x: ev.x, z: ev.z, gain: ev.sprint ? 0.55 : 0.35 });
  }

  _gauge(ev) {
    const human = this._humanTeam(ev.team);
    const anyHuman = !!(this.match && this.match.teams && this.match.teams.some((t) => t.human >= 0));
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
      const len = Number.isFinite(ev.len) && ev.len > 0 ? ev.len / 60 : 0.8;
      this.duck(DUCK.cutin, len + 0.2);
      this._voice(ev.by, 'shout', 0.12, ev.id);
    } else if (ev.phase === 'windup') {
      this.play('sp_windup', this._pos(ev));
    } else if (ev.phase === 'impact' && (!ev.victims || ev.victims.length === 0) && ev.what !== 'player') {
      this.play(elementName('sp_hit', specialElement(ev)), { ...this._pos(ev), gain: 0.8 });
    }
  }

  _clash(ev) {
    if (ev.stage === 'start') {
      this.play('clash_start', this._pos(ev));
      this.duck(DUCK.clash[0], DUCK.clash[1]);
      this.voice.announce('clash', { delay: 0.1 });
      this.crowd.react('clash');
    } else if (ev.stage === 'result' && CLASH_CALL[ev.result]) {
      this.voice.announce(CLASH_CALL[ev.result], { delay: 0.35, force: true });
      this.crowd.react('save');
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
    this.duck(DUCK.goal[0], DUCK.goal[1]);
    // 관중은 홈 팀(팀 0)의 편: 홈 팀 골이면 환호, 원정 팀 골이면 탄식, 자책골이면 야유
    this.crowd.react(ev.own ? 'ownGoal' : ev.team === 0 ? 'goal' : 'awayGoal');
    this.voice.announce(ev.own ? 'ownGoal' : 'goal', { delay: 0.15, force: true });
    if (!ev.own) this._voice(ev.scorer, 'goal', 1.1);
  }

  _matchEnd(ev) {
    const side = this._humanSide();
    this.crowd.react('final');
    if (side < 0 || ev.winner === -1) this.voice.announce('full', { delay: 0.3, force: true });
    else this.voice.announce(ev.winner === side ? 'win' : 'lose', { delay: 0.3, force: true });
  }

  /** 영웅의 목소리: 파일이 있으면 그것, 없으면 대사의 음절을 따르는 합성 기합 (voice.js) */
  _voice(playerId, kind, delay = 0, specialId = null) {
    const m = this.match;
    const p = m && m.players && Number.isInteger(playerId) && playerId >= 0 ? m.players[playerId] : null;
    if (!p) return null;
    return this.voice.hero(p.heroId, kind, { key: playerId, delay, specialId });
  }

  // ── 안쪽 ──────────────────────────────────────────────────────────────────

  _voiceOut(opts, world, target) {
    const ac = this.ac;
    const g = ac.createGain();
    let gain = opts.gain ?? 1;
    let head = g;
    if (Number.isFinite(opts.x) && world) {
      const cam = this.ctx.camera && this.ctx.camera.target;
      const cx = cam && Number.isFinite(cam.x) ? cam.x : 0;
      const cz = cam && Number.isFinite(cam.z) ? cam.z : 0;
      const dx = opts.x - cx;
      const dz = (Number.isFinite(opts.z) ? opts.z : 0) - cz;
      gain *= clamp(1 - Math.hypot(dx, dz) / 70, 0.45, 1);
      if (ac.createStereoPanner) {
        const pan = ac.createStereoPanner();
        pan.pan.value = clamp(dx / PAN_SPAN, -1, 1) * 0.8;
        g.connect(pan);
        head = pan;
      }
    }
    g.gain.value = Number.isFinite(gain) ? gain : 1;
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
    if (!this.ac) return;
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

  _applyWants() {
    if (!this._ready) return;
    const w = this._want;
    if (w.pitch) this.crowd.setPitch(w.pitch);
    else if (w.ambience) this.crowd.ambience(w.ambience);
    const st = this.tracks.state();
    if (w.music !== st.id) this.music(w.music, { fade: 0.8 });
    const d = this._dir;
    if (w.music === 'golden' && d.golden > 0) { this.tracks.setIntensity(Math.min(1, 0.85 + 0.05 * d.golden)); this.tracks.setTempo(1 + 0.03 * d.golden); }
  }

  /** text.js 의 글자 (ui 가 없거나 열쇠가 없으면 null) */
  _text(key) {
    const ui = this.ctx.ui;
    if (!ui || typeof ui.t !== 'function') return null;
    try {
      const s = ui.t(key);
      return typeof s === 'string' && s && s !== key ? s : null;
    } catch { return null; }
  }

  /** 받아 둔 파일 → AudioBuffer | null (경기 중에는 load 에서 받아 둔 것만) */
  _file(rel) {
    const v = this._files.get('audio/' + rel + '.mp3');
    return v && v !== 'pending' ? v : null;
  }

  /** 에셋 목록에 있는 파일이면 Promise<AudioBuffer|null>, 아니면 null (합성으로) */
  _listedFile(path) {
    const assets = this.ctx.assets;
    if (!assets || typeof assets.has !== 'function' || assets.has(path) !== true) return null;
    return this._loadFile(path);
  }

  _loadFile(path) {
    const cur = this._files.get(path);
    if (cur && cur !== 'pending') return Promise.resolve(cur);
    if (!this.ctx.assets) return Promise.resolve(null);
    if (cur === 'pending' && this._pending && this._pending.has(path)) return this._pending.get(path);
    this._files.set(path, 'pending');
    if (!this._pending) this._pending = new Map();
    const p = this.ctx.assets.buffer(path).then((raw) => {
      if (!raw) { this._files.set(path, null); return null; }
      if (!this.ac) { this._raw.set(path, raw); return null; }
      return this._decode(path, raw);
    }).finally(() => { this._pending.delete(path); });
    this._pending.set(path, p);
    return p;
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
