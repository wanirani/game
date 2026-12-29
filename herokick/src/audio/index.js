// src/audio/index.js — AudioSys (ARCHITECTURE 12.7 · 13.6 · 20.8절, GDD 13.2 · 16.3). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 사용자 동작 안의 unlock() 이 AudioContext 를 만들고, 그 위에 네 층을 세운다:
//   mixer.js  버스(music · sfx · crowd · voice) · 음량 · 덕킹 · 리미터
//   music.js  음악 (파일 → 없으면 다섯 음 음계의 합성 순서기). 경기 밖에서만 흐른다: 경기가 열리면 끝날 때까지 노래가 없다 (_noSong)
//   crowd.js  관중 바닥과 경기장 배경음, 함성 · 야유
//   voice.js  해설과 영웅의 기합 (파일 → 없으면 음절을 따르는 합성음)
// 효과음은 sfx.js 의 합성 조리법이 기본이고, audio/sfx/<name>.mp3 가 와 있으면 그 파일이 이긴다.
// 파일을 받고 푸는 일 · 파일로 내는 일은 files.js 에 있다 — 타이틀이 뜬 뒤에 받는다. 그전과 파일이 오는 동안은 합성음.
// 경기 상태는 읽기만 한다(20.13절). 관중 · 해설은 onEvent 로 받은 사건과 sync 의 상태로만 움직인다.
// 잠금이 풀리기 전에 받은 부탁(음악 · 배경음 · 경기장)은 기억해 두었다가 풀리는 순간 건다.
// 경기에서만 쓰는 반쪽(사건 → 소리, 관중의 두 단계 반응, 게이지 · 막판)은 matchfx.js 에 있고 load 가 받아 건다.

import { BALANCE, getHero, getPitch, getSpecial } from '../data/index.js';
import { RECIPES, SFX_NAMES, renderSfx, loadMatchSfx } from './sfx.js';
import { Mixer, readVolumes, clamp } from './mixer.js';
import { MusicPlayer, isMusic } from './music.js';
import { Crowd, tensionOf } from './crowd.js';
import { Voice } from './voice.js';
import { again } from '../core/retry.js';

const MAX_VOICES = 40;               // 맨 위 상한 (화질 등급별 상한은 BALANCE.feel.audio.voiceCap)
const TIER_RANK = { C: 0, B: 1, A: 2, S: 3 };
const dB = (db) => Math.pow(10, db / 20);
const SAME_NAME_GAP = 0.03;          // 초 — 같은 이름이 이보다 가깝게 겹치면 버린다
const PAN_SPAN = 16;                 // m — 카메라 목표점에서 이만큼 옆이면 끝까지 기운다
const PUMP_MS = 40;
const GESTURES = ['pointerdown', 'pointerup', 'keydown', 'touchend'];

const safe = (fn) => (id) => { try { return id ? fn(id) : null; } catch { return null; } };
const heroOf = safe(getHero);
const specialOf = safe(getSpecial);
const pitchOf = safe(getPitch);

const filesIn = () => again(() => import('./files.js')).then((m) => m.installFiles(AudioSys, MusicPlayer, Voice)).catch(() => false);      // 받지 못하면 모두 합성음
let fileAudio = null;
/** 메뉴 곡의 파일을 위해: 타이틀이 뜨고 나서(core/debug.js 가 적는 data-hk) files.js 를 받아 건다 → Promise<bool> */
function loadFileAudio() {
  const up = (res) => { if (typeof document === 'undefined' || document.documentElement.dataset.hk !== 'loading') res(); else setTimeout(up, 250, res); };
  return fileAudio || (fileAudio = new Promise(up).then(filesIn).catch(() => { fileAudio = null; return false; }));
}

let matchAudio = null;
/**
 * 경기의 반쪽을 받아 건다 (한 번) → Promise: matchfx.js(사건 → 소리 · 관중의 두 단계 반응 · 게이지 · 막판) 와 sfx_match.js(경기의 조리법), files.js.
 * 타이틀까지의 길에는 없다 (17.4절) — AudioSys.load 가 경기를 받을 때 기다린다.
 */
export function loadMatchAudio() {
  if (!matchAudio) {
    matchAudio = Promise.all([again(() => Promise.all([import('./matchfx.js'), import('./stands.js'), import('./calls.js')])), loadMatchSfx(), filesIn()]).then(([[fx, st, ca]]) => { fx.installMatchFx(AudioSys, st.Stands, ca.Calls); return fx; }, (err) => {
      console.warn('[hk:audio] 경기의 소리를 받지 못함', err);
      matchAudio = null;
      return null;
    });
  }
  return matchAudio;
}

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
    this._files = new Map();     // 경로 → AudioBuffer | null(풀지 못함)
    this._pending = new Map();   // 경로 → 받는 중인 Promise
    this._here = new Set();      // 바이트가 와 있는 경로
    this._soon = false;          // 경기의 소리를 받기 시작했고 그 경기가 아직 끝나지 않았다
    this._todo = [];             // 뒤에서 받을 차례
    this._lineUntil = 0;         // 녹음 대사가 끝나는 때
    this.stands = null;          // 응원석의 지휘 (stands.js — 경기의 반쪽이 세운다)
    this._tail = null;           // 끝난 경기의 응원석: 기록 화면 아래에서 마저 난다 (matchfx.js _standDown)
    this._place = null;          // 도전 모드의 자리 (bus 'audio:place')
    this._want = { music: 'menu', ambience: null, pitch: null };
    this.grow = null;            // 내 선수의 마디와 칸 (setGrow)
    this.growSlot = -1;
    this._noSong = false;        // 경기가 열려 있다: 어떤 노래도 틀지 않는다 (_closeSongs)
    this._dir = { urgency: 0, golden: -1, period: 0, ended: false };
    this._vis = 1;
    this._vol = readVolumes(ctx.settings);
    this._timer = 0;
    this._gestureArmed = false;
    this._offs = [];
    // 관중의 두 단계 반응 (F-10). 소리가 잠겨 있어도 돈다 — 관중 그림이 crowdState() · bus 'crowd:react' 로 같은 반응을 읽는다
    this._crowdEv = { kind: null, stage: 'idle', level: 0, side: -1, tick: 0 };
    this.react = null;           // reactions.js 의 연출가 — 경기의 반쪽(matchfx.js)이 세운다
    this._charge = { by: -1, pf: 0, done: true, voice: null };   // 슛 게이지의 음 (F-04)
    this._bufPrev = new Int16Array(10);                          // 두 팀 × 선입력 다섯 칸 (F-37 — matchfx.js 의 BUF_KEYS)
    this._bigUntil = 0;          // 큰 순간 뒤 작은 소리를 낮추는 끝 시각
    this._mo = { line: -9999, press: -9999, alive: -9999, clap: -9999, big: -9999, barge: -9999, left: 0, buzz: false, rally: -1, rallyN: 0, rallyAt: -1 };      // 골문 앞의 큰 순간들 (matchfx.js _clearMoments)
    this._late = 0;              // 막판(한 골 차 이내의 마지막 60초)이면 1
    this._heartAt = 0;
    this._trail = [false, false]; // 그 팀이 뒤진 적이 있다 (역전골 스팅어)
    this._oneTwoTick = -1000;
    const bus = ctx.bus;
    if (bus) {
      this._offs.push(bus.on('ui:sfx', (ev) => {
        if (ev && ev.name === 'crowd_cheer' && this._tail) return;      // 기록 화면의 환호: 응원석이 아직 진짜로 환호하고 있다
        const go = () => this.play(ev.name, { ui: true, pitch: ev.pitch, beat: ev.beat });
        const more = import('./sfx_career.js');                       // 칼날 소리까지: 첫 단추 소리 때 받아 둔다
        if (ev && ev.name) { if (RECIPES[ev.name]) { go(); more.catch(() => {}); } else more.then(go, () => {}); }
      }));
      this._offs.push(bus.on('settings', (ev) => { if (ev && ev.settings) this.setVolumes(readVolumes(ev.settings)); }));
      this._offs.push(bus.on('audio:unlocked', () => this._applyWants()));
      // 메뉴 장면: 메뉴 곡. 다만 경기 뒤 결과 화면으로 돌아온 것이면 승리 · 패배 곡을 끝까지 듣고 메뉴 곡으로 (곡의 next)
      this._offs.push(bus.on('scene', (ev) => {
        if (!ev || ev.id !== 'menu' || ev.phase !== 'enter') return;
        this._noSong = false;
        if (this._jingle()) return;
        this._goHome();
      }));
      // 경기: 시작을 누른 때(prepare)와 읽기 시작할 때(load) 노래가 잦아들어 첫 그림에는 남지 않는다. 장면이 닫히면(end) 그 자리의 노래가 돌아온다
      // 동네와 지역의 도전 모드는 끝까지 한 경기면 환호가 먼저다: 노래는 기록 화면이 부른다 (아래 'audio:place')
      this._offs.push(bus.on('match', (ev) => {
        if (!ev) return;
        if (ev.phase === 'prepare' || ev.phase === 'load') this._closeSongs(ev.match, 0.6);
        else if (ev.phase === 'end') {
          this._noSong = false;
          if (!ev.summary) { if (this._tailDown) this._tailDown(); this._goHome(); } else if (!this._want.music && !(this._place && this._place.tier <= 1)) this._goHome();
        }
      }));
      // 도전 모드의 자리 { place: 'hub' | 'shop' | 'result' | null, tier, result } (ui/career.js): 동네와 지역에서는 메뉴에도 트로트가 흐른다
      // 승리 · 패배의 곡은 기록 화면이 떠 있는 동안 끝까지 듣는다: 끝나거나(곡의 next) 그 화면을 떠나면 그 자리의 노래로
      this._offs.push(bus.on('audio:place', (ev) => {
        this._place = ev && ev.place ? ev : null;
        if (this._tail && !(ev && ev.place === 'result')) this._tailDown(0.35);
        if (this.match || this._noSong || (this._jingle() && ev && ev.place === 'result')) return;
        this._goHome();
      }));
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
      if (this.ac && this.ac.state === 'closed') this._drop();        // 브라우저가 소리를 닫아 버렸다: 새로 짓는다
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
        if (first) this._applyWants();
        if (this._plan) this._fetchPlan();
      }
      return this._unlocked;
    }, () => false);
  }

  _build(ac) {
    this.ac = ac;
    this.mix = new Mixer(ac, { volumes: this._vol, muted: this.muted });
    this.tracks = new MusicPlayer({ ac, out: this.mix.input.music, file: (id) => this._listedFile('audio/music/' + id + '.mp3'), timer: false });
    this.tracks.onEnd((id, next) => { if (next && this._want.music === id) this.music(next === 'menu' ? this._homeTrack() : next, { fade: 2 }); });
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
        if (this.ac === ac && this._unlocked && !this._held && ac.state !== 'running') this._armGesture();
      });
    } catch { /* 옛 브라우저 */ }
    if (typeof setInterval === 'function') this._timer = setInterval(() => this._pump(), PUMP_MS);
  }

  /** 닫힌 맥락의 그래프를 버린다. 받아 푼 소리는 맥락에 매이지 않으므로 그대로 쓴다: 다시 지으면 _applyWants 가 하던 음악 · 관중을 잇는다 */
  _drop() {
    if (this._timer) clearInterval(this._timer);
    this._timer = 0;
    if (this._tailDown) this._tailDown();
    if (this.stands) this._standDown();
    this.ac = this.mix = this.tracks = this.crowd = this.voice = null;
    this._unlocked = false;
    this._voices = [];
    this._lastPlay.clear();
    this._lineUntil = this._bigUntil = this._heartAt = 0;
    this._steps = null;
    this._charge.voice = null;
  }

  /** 음악 · 관중의 예약과 끝난 목소리 치우기 (타이머) */
  _pump() {
    if (!this.ac || this.ac.state !== 'running') return;
    if (this._lineUntil && this.ac.currentTime > this._lineUntil) { this._lineUntil = 0; this.mix.release('voice'); }
    this.tracks.pump();
    this.crowd.pump();
    if (this.stands) this.stands.pump();
    if (this._tail) this._tailPump();
    this._reap(false);
    if (this._heart) this._heart();
  }

  /** 브라우저가 소리를 재웠다(iOS 의 끼어들기 등): 다음 사용자 동작에서 깨운다 */
  _armGesture() {
    if (this._gestureArmed || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    this._gestureArmed = true;
    const wake = () => {                               // 정말 깰 때까지 걸어 둔다: 손가락의 첫 pointerdown 은 거절된다
      if (this.ac && this.ac.state === 'closed') this.unlock();      // 브라우저가 닫아 버렸으면 새로 연다. 새것도 아래에서 정말 깰 때까지 기다린다
      const ac = this.ac;
      if (ac && ac.state !== 'running' && ac.state !== 'closed') { if (!this._held) ac.resume().catch(() => {}); return; }
      for (const t of GESTURES) window.removeEventListener(t, wake, true);
      this._gestureArmed = false;
    };
    for (const t of GESTURES) window.addEventListener(t, wake, true);
  }

  // ── 공개 API ───────────────────────────────────────────────────────────────

  /**
   * → voice | null.  opts = { x, z, gain, pitch, delay, ui, bus: 'crowd', tier, power, body, low }
   * tier 'C'|'B'|'A'|'S' = 소리의 무게 (동시 소리 상한에서 C → B 의 오래된 것부터 끊긴다. A · S 는 끊기지 않는다).
   * power 0…1 = 세기 (바디 주파수 · 길이로 간다), body = 바디 주파수 배율(공 무게), low = 키보드의 50 Hz 낮은 층.
   */
  play(name, opts = {}) {
    const ac = this.ac;
    if (!this._ready || this.muted) return null;
    if (!RECIPES[name]) return null;
    const now = ac.currentTime;
    const last = this._lastPlay.get(name);
    if (last !== undefined && now - last < SAME_NAME_GAP) return null;
    const crowd = opts.bus === 'crowd' || name.startsWith('crowd_');
    const world = !crowd && !opts.ui && !name.startsWith('ui_');
    const tier = opts.tier || (crowd ? 'B' : world ? 'C' : 'A');
    const rank = TIER_RANK[tier] ?? 0;
    const cap = this._cap();
    if (this._voices.length >= cap) this._reap(true);
    if (this._voices.length >= cap && (rank < 2 || this._voices.length >= MAX_VOICES + 8)) return null;
    this._lastPlay.set(name, now);

    const A = BALANCE.feel.audio;
    const jitter = BALANCE.feel.sound.pitchJitter * (this._many && this._many(name) ? 0.5 : 1);      // 녹음이 여럿이면 덜 흔든다
    let pitch = (opts.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * jitter);
    if (world && this._vis > 0 && this._vis < 1) pitch *= 0.8 + 0.2 * this._vis;    // 슬로모션의 세계 소리는 낮게
    const t = now + Math.max(0, opts.delay || 0);
    // 큰 순간(A · S) 뒤 잠깐은 작은 소리를 낮춘다 (F-06)
    let trim = 1;
    if (world && rank >= 2) this._bigUntil = now + A.smallAfterBig.sec;
    else if (world && rank === 0 && now < this._bigUntil) trim = dB(A.smallAfterBig.db);
    if (world && rank === 0 && this.stands) trim *= this.stands.under(name, t);     // 이웃이 말하는 동안 발소리들은 한 걸음 물러선다
    const small = world && rank === 0 && this.stands && name !== 'hit_mid';
    const out = this._voiceOut(opts, world, crowd ? this.mix.input.crowd : small ? this.mix.input.soft : world ? this.mix.input.world : this.mix.input.ui, trim);
    const file = this._file('sfx/' + name);
    const end = file ? this._fileSfx(file, name, t, pitch, out, opts)
      : renderSfx(ac, out, name, t, { pitch, power: opts.power, body: opts.body, low: opts.low, beat: opts.beat, sec: opts.sec });
    const voice = { name, end, out, rank, file: !!file, stop: () => this._stopVoice(voice) };
    this._voices.push(voice);
    return voice;
  }

  /** 음악. id: 'menu' | 'town' | 'town_b' | 'victory' | 'defeat' | null (소리 시험 화면은 'match_a'… · 'golden' 도). opts = { fade: 1 }. 경기가 열려 있는 동안에는 무엇을 불러도 조용하다 */
  music(id, opts = {}) {
    const want = isMusic(id) && !this._noSong ? id : null;
    this._want.music = want;
    if (!this._ready) return;
    this.tracks.setIntensity(null);
    this.tracks.setUrgency(0);
    this.tracks.setTempo(1);
    this.tracks.play(want, { fade: opts.fade ?? 1, from: opts.from });
    if (this._sweepMusic) this._sweepMusic();
  }

  /**
   * 경기가 열린다: 지금 노래를 fade 초에 끄고, 경기가 끝날 때(matchEnd · 장면이 닫힘)까지 어떤 노래도 막는다.
   * 타이틀의 시연 경기는 타이틀의 것이다: 타이틀의 노래가 그대로 이어진다. match 가 없으면 이제 준비하는 경기다
   */
  _closeSongs(match, fade) {
    if (match && (match.phase === 'ended' || (match.cfg && match.cfg.mode === 'demo'))) return;
    this._noSong = true;
    this.music(null, { fade });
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
    if (!ac || ac.state === 'running') return;
    if (ac.state === 'closed') { this._armGesture(); return; }
    // 사용자 동작 밖에서는 거절될 수 있다(iOS) — 그러면 다음 누름에서 깨운다
    ac.resume().then(() => { if (ac.state !== 'running' && !this._held) this._armGesture(); }, () => this._armGesture());
  }

  names() { return SFX_NAMES.slice(); }

  /** 음악 id 들 (audiolab) */
  musicIds() { return isMusic.ids.slice(); }

  /** 해설 한 마디 (audiolab · 시험). key 는 voice.js 의 ANNOUNCER 열쇠 */
  announce(key, opts) { return this._ready && !this.muted ? this.voice.announce(key, opts) : null; }

  /**
   * 관중의 지금 반응 (F-10) — 관중 그림이 읽는다. 같은 객체를 돌려준다(읽기만).
   * { stage: 'idle' | 'hope' | 'result', kind, level 0…1, side 공격 팀 | −1, tick }. 같은 내용이 bus 'crowd:react' 로도 나간다.
   */
  crowdState() { return this.react ? this.react.state : this._crowdEv; }

  /** 지금의 모습 — 시험 · audiolab 용 (상태를 바꾸지 않는다) */
  info() {
    return {
      unlocked: this.unlocked, muted: this.muted, held: this._held, state: this.ac ? this.ac.state : 'none',
      want: { ...this._want, pitch: this._want.pitch ? this._want.pitch.id : null },
      music: this.tracks ? this.tracks.state() : null, crowd: this.crowd ? this.crowd.state() : null,
      duckDb: this.mix ? Math.round(this.mix.duckDb() * 10) / 10 : 0, volumes: { ...this._vol }, voices: this._voices.length,
      noSong: this._noSong, director: { ...this._dir }, late: this._late, crowdReact: { ...this.crowdState() },
    };
  }

  // ── 생명 주기 ──────────────────────────────────────────────────────────────

  async load(info) {
    const own = info && info.context && info.context.mode === 'career' ? import('./sfx_career.js').catch(() => null) : null;   // 미션의 소리: 도전 경기에서만 (다른 곳은 'ui:sfx' 가 그때 받는다)
    await loadMatchAudio(); await own;
    if (this._tailDown) this._tailDown();                  // 지난 경기의 끝이 아직 난다: 새 경기에 자리를 내준다
    this._want.sound = info && info.context && info.context.venue ? (await again(() => import('./crowd_few.js'))).soundFor(info.context) : null;
    if (this._planStands) this._planStands(info);          // 이 경기의 응원석 (stands.js)
    if (this._planFiles) await this._planFiles(info);      // 목록만 세운다: 받기는 뒤에서, 오기 전까지는 합성음 (files.js)
  }

  /** 내 선수의 마디 (GROW_SPEC 2.4): fx 의 setGrow 와 같은 값. 소리는 matchfx.js 의 _up 이 키운다 */
  setGrow(grow, slot) { this.grow = grow; this.growSlot = slot; }

  begin(match) {
    this.match = match;
    const pitch = pitchOf(match && match.cfg ? match.cfg.pitch : null);
    this.pitch = pitch;
    this._dir = { urgency: 0, golden: match && match.period === 3 ? match.golden.stage : -1, period: 0, ended: false };
    this._want.pitch = pitch;
    this._want.ambience = pitch ? pitch.ambience : null;
    if (this._ready) this.crowd.setPitch(pitch, this._want.sound);
    if (this._standUp) this._standUp(match);
    this._closeSongs(match, 0.05);
    if (this._noSong && this.tracks) this.tracks.stop(0.03);      // 읽기가 짧아 아직 잦아들던 것도 여기서 끊는다: 첫 그림에 노래가 남지 않는다
    if (this.react) this.react.reset();
    loadMatchAudio();            // 보통은 load 가 이미 걸었다 (load 를 거치지 않는 길의 안전망)
    this._charge.by = -1; this._charge.done = true; this._charge.voice = null;
    this._bufPrev.fill(0);
    this._late = 0;
    this._trail[0] = this._trail[1] = false;
    this._oneTwoTick = -1000;
    if (this._clearMoments) this._clearMoments();
  }

  resync(match) {
    this.match = match;
    if (!match) return;
    // 빨리 감기 · 되돌리기 뒤: 사건 없이 상태만 보고. 끝난 경기에서 되돌아왔으면 노래를 다시 막는다
    this._dir.urgency = 0;
    this._dir.golden = match.period === 3 ? match.golden.stage : -1;
    this._dir.ended = match.phase === 'ended';
    this._closeSongs(match, 0.3);
  }

  /** 사건 → 관중 · 소리. 경기의 반쪽(matchfx.js)이 걸린 뒤에만 돈다 (load 가 건다) */
  onEvent(ev, match) {
    if (!ev) return;
    this.match = match || this.match;
    if (this._onEvent) this._onEvent(ev);
  }

  sync(match) {
    this.match = match;
    const vis = match && match.time ? match.time.vis : 1;
    this._vis = Number.isFinite(vis) ? vis : 1;
    if (this.crowd) this.crowd.setTension(tensionOf(match));
    if (this.stands) this.stands.sync(match);
    if (match && this._watch) this._watch(match);
  }

  update() {
    if (!this._ready) return;
    this.mix.setSlow(this._vis);
    this.crowd.update(false);
  }

  end() {
    this._want.pitch = null;
    this._want.ambience = null;
    if (this.mix) { this.mix.setSlow(1); this.mix.releaseAll(); }
    this._soon = false;
    if (this._standDown) this._standDown(true);            // 끝까지 간 경기면 응원석은 기록 화면 아래에서 마저 난다
    if (this._ready) this.crowd.stop();
    this._vis = 1;
    if (this.crowd) { this.crowd.setLate(false); this.crowd.setRally(false); }
    this._late = 0;
    this._dir.golden = -1;
    this._played = true;         // 한 경기는 했다
    this.match = null;
    this._noSong = false;       // 노래는 여기서 틀지 않는다: 'match' end · 'audio:place' 가 부른다 (곧바로 다시 하는 경기도 이리로 지난다)
  }

  dispose() {
    for (const off of this._offs) off();
    this._offs = [];
    if (this._timer) clearInterval(this._timer);
    if (this._fetchB) clearTimeout(this._fetchB);
    this._timer = 0;
    if (this._tailDown) this._tailDown();
    if (this.stands) this._standDown();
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

  // ── 경기 밖의 노래 ──────────────────────────────────────────────────────────

  /** 승리 · 패배의 곡이 흐르고 있다 */
  _jingle() { return this._want.music === 'victory' || this._want.music === 'defeat'; }

  /** 경기 밖의 곡: 동네 · 지역의 도전 모드면 트로트(상점과 이긴 날은 둘째 노래 — 이긴 날에 아직 받아 두지 않았으면 첫 노래의 후렴부터), 아니면 메뉴 곡 */
  _homeTrack() {
    const p = this._place;
    if (!p || p.tier > 1) return 'menu';
    return p.place === 'shop' || (p.place === 'result' && p.result === 'win' && this._here.has('audio/music/town_b.mp3')) ? 'town_b' : 'town';
  }

  _goHome() {
    const id = this._homeTrack(), p = this._place;
    this.music(id, p && p.place === 'result' && p.result === 'win' && this._want.music !== id ? { from: id === 'town' ? 30.47619 : 45 } : {});
    if (id === 'town' && p.place === 'hub') this._secondSong();
  }

  /** 둘째 트로트는 구단 화면이 조용해진 뒤에 받는다: 첫 경기와 첫 기록 화면을 붙잡지 않는다 */
  _secondSong() {
    const path = 'audio/music/town_b.mp3', A = this.ctx.assets;
    if (this._fetchB || this._here.has(path) || !this._played || !A || typeof A.has !== 'function' || A.has(path) !== true) return;
    this._fetchB = setTimeout(() => {
      this._fetchB = 0;
      if (this._want.music === 'town' && !this._soon) A.buffer(path).then((raw) => { if (raw) this._here.add(path); }, () => {});
    }, 6000);
  }

  /** 동시 소리 상한 (화질 등급별) */
  _cap() {
    const q = this.ctx.quality;
    const cap = BALANCE.feel.audio.voiceCap[q && q.name] ?? MAX_VOICES;
    return cap < MAX_VOICES ? cap : MAX_VOICES;
  }

  // ── 안쪽 ──────────────────────────────────────────────────────────────────

  _voiceOut(opts, world, target, trim = 1) {
    const ac = this.ac;
    const g = ac.createGain();
    let gain = (opts.gain ?? 1) * trim;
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
    const vs = this._voices;
    let n = 0;
    let w = 0;
    for (let i = 0; i < vs.length; i++) {        // 제자리에서 끝난 것을 뺀다 (배열을 새로 만들지 않는다)
      const v = vs[i];
      if (v.end + 0.1 < now) { try { v.out.disconnect(); } catch { /* 이미 떨어짐 */ } n++; } else vs[w++] = v;
    }
    vs.length = w;
    if (force && n === 0 && vs.length) {
      // 가장 오래된 C, 없으면 가장 오래된 B 를 끊는다. A · S 는 끊지 않는다 (F-06)
      let at = -1;
      for (let r = 0; r <= 1 && at < 0; r++) for (let i = 0; i < vs.length; i++) if ((vs[i].rank || 0) === r) { at = i; break; }
      if (at >= 0) {
        const v = vs[at];
        vs.splice(at, 1);
        this._stopVoice(v);
        setTimeout(() => { try { v.out.disconnect(); } catch { /* 이미 떨어짐 */ } }, 150);
      }
    }
    if (this._lastPlay.size > 400) this._lastPlay.clear();
  }

  _applyWants() {
    if (!this._ready) return;
    const w = this._want;
    if (w.pitch) this.crowd.setPitch(w.pitch, w.sound);
    if (w.pitch && this._standUp) this._standUp(this.match);
    else if (w.ambience) this.crowd.ambience(w.ambience);
    const st = this.tracks.state();
    if (w.music !== st.id) this.music(w.music, { fade: 0.8 });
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

  /** 받아 푼 파일 → AudioBuffer | null */
  _file(rel) { return this._files.get('audio/' + rel + '.mp3') || null; }

  /** 에셋 목록에 있는 파일이면 Promise<AudioBuffer|null>, 아니면 null (합성으로) */
  _listedFile(path) {
    const assets = this.ctx.assets;
    if (!assets || typeof assets.has !== 'function' || assets.has(path) !== true) return null;
    return this._loadFile ? this._loadFile(path) : loadFileAudio().then((ok) => (ok ? this._loadFile(path) : null));
  }
}
