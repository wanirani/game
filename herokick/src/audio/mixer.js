// src/audio/mixer.js — 버스 · 음량 · 덕킹 · 리미터 (ARCHITECTURE 12.7 · 13.6 · 20.8절, GDD 13.2 · 16.3). 담당 audio.
//# allFunctionsCalledOnLoad
//
//   음악 입력 → [슬로모션 저역 통과] → [덕킹] → music ┐
//   세계 효과음 → [슬로모션 저역 통과] ─────→ sfx   ┤
//   UI 효과음 · 스팅어 ─────────────────→ sfx   ├→ master(음소거) → 압축 리미터 → 부드러운 깎기 → 스피커
//   관중 · 배경음 ──────────────────────→ crowd ┤
//   음성 ──────────────────────────────→ voice ┘
//
// 음량은 설정의 volume { music, sfx, crowd, voice } (0…1, 기본값 BALANCE.modes.options.volume). 귀에 고르게 들리도록
// 음량 값 v 를 v^1.6 의 크기로 바꾸고, 버스마다 합성음끼리의 균형을 맞추는 다듬기(TRIM)를 곱한다.
// 마지막의 부드러운 깎기(WaveShaper)는 리미터가 놓친 꼭짓점도 0.96 아래로 누른다 — 어떤 경우에도 넘치지 않는다.

import { BALANCE } from '../data/index.js';

export const BUSES = Object.freeze(['music', 'sfx', 'crowd', 'voice']);

/** 버스마다 합성음의 균형 (음악은 효과음 밑에 깔리게) */
export const TRIM = Object.freeze({ music: 0.62, sfx: 1.08, crowd: 0.85, voice: 1.0 });

const VOLUME_CURVE = 1.6;
const CLIP_KNEE = 0.8;          // 이 크기까지는 그대로, 그 위는 부드럽게 눌러 0.96 아래로
const SLOW_FLOOR_HZ = 900;      // 슬로모션이 가장 깊을 때(vis → 0)의 저역 통과 주파수
const OPEN_HZ = 20000;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dbToGain = (db) => Math.pow(10, db / 20);

/** 설정 → { music, sfx, crowd, voice } 0…1 (모르는 값은 기본값) */
export function readVolumes(settings) {
  const d = BALANCE.modes.options.volume;
  const v = (settings && settings.volume) || {};
  const pick = (k) => clamp(Number.isFinite(v[k]) ? v[k] : d[k], 0, 1);
  return { music: pick('music'), sfx: pick('sfx'), crowd: pick('crowd'), voice: pick('voice') };
}

/** 음량 값 0…1 → 버스 크기 */
export function busGain(bus, v) { return Math.pow(clamp(v, 0, 1), VOLUME_CURVE) * (TRIM[bus] ?? 1); }

/** 슬로모션 배율(match.time.vis) → 저역 통과 주파수 */
export function slowCutoff(vis) {
  return vis > 0 && vis < 1 ? SLOW_FLOOR_HZ + (OPEN_HZ - SLOW_FLOOR_HZ) * vis * vis : OPEN_HZ;
}

/** 부드러운 깎기 곡선 (2049 점, −1…1) */
export function softClipCurve(n = 2049) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= CLIP_KNEE ? a : CLIP_KNEE + (1 - CLIP_KNEE) * Math.tanh((a - CLIP_KNEE) / (1 - CLIP_KNEE)) * 0.74;
    c[i] = x < 0 ? -y : y;
  }
  return c;
}

/** param 을 지금 값에 붙잡고 앞으로의 예약을 지운다 (cancelAndHoldAtTime 이 없는 브라우저도) */
export function holdParam(param, t) {
  if (typeof param.cancelAndHoldAtTime === 'function') {
    try { param.cancelAndHoldAtTime(t); return; } catch { /* 아래로 */ }
  }
  const v = param.value;
  param.cancelScheduledValues(t);
  param.setValueAtTime(Number.isFinite(v) ? v : 0, t);
}

/**
 * 소리 그래프 하나. ac 는 AudioContext 또는 OfflineAudioContext (audiolab 의 검사도 같은 그래프를 쓴다).
 * opts = { volumes, muted, destination }
 */
export class Mixer {
  constructor(ac, opts = {}) {
    this.ac = ac;
    this.vol = { ...readVolumes(null), ...(opts.volumes || {}) };
    this.muted = !!opts.muted;
    this._holds = new Map();          // 이유 → dB (컷인 동안처럼 붙잡는 덕킹)
    this._duck = { db: 0, until: 0 }; // 잠깐의 덕킹
    this._hush = { db: 0, until: 0 }; // 음악 · 관중의 숨
    this._vis = 1;
    // 열린 저역 통과: 20 kHz, 표본율이 낮으면(오프라인 검사) 나이퀴스트 아래로
    this._open = Math.min(OPEN_HZ, (ac.sampleRate || 44100) * 0.45);

    const dest = opts.destination || ac.destination;
    const clip = ac.createWaveShaper();
    clip.curve = softClipCurve();
    clip.oversample = 'none';
    clip.connect(dest);
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;
    limiter.connect(clip);
    const master = ac.createGain();
    master.gain.value = this.muted ? 0 : 1;
    master.connect(limiter);

    const bus = {};
    for (const k of BUSES) {
      const g = ac.createGain();
      g.gain.value = busGain(k, this.vol[k]);
      g.connect(master);
      bus[k] = g;
    }
    const duck = ac.createGain();
    duck.gain.value = 1;
    // 큰 타격 앞의 숨 (hush): 덕킹과 따로 — 음악과 관중 둘 다
    const hushM = ac.createGain(), hushC = ac.createGain();
    hushM.connect(bus.music); hushC.connect(bus.crowd);
    duck.connect(hushM);
    const musicLow = this._lowpass(duck);
    // 타격 버스의 리미터 (F-06): 겹친 타격음의 몸통만 눌러 클릭이 살아남는다 (느린 attack)
    const hit = ac.createDynamicsCompressor();
    hit.threshold.value = -9;
    hit.knee.value = 6;
    hit.ratio.value = 6;
    hit.attack.value = 0.004;
    hit.release.value = 0.12;
    hit.connect(bus.sfx);
    const worldLow = this._lowpass(hit);
    // 자잘한 경기 소리(발소리 · 패스 · 볼 터치)의 길: 이웃이 말하는 동안 1~4 kHz 를 비켜 준다 (room). 강한 타격은 이 길로 오지 않는다
    const soft = ac.createBiquadFilter();
    soft.type = 'peaking'; soft.frequency.value = 2000; soft.Q.value = 0.6; soft.gain.value = 0;
    soft.connect(worldLow);
    // 스팅어 (F-32) 와 심장 박동: 음악이 아니라 효과다 — 덕킹 · 슬로 거름을 타지 않고 효과음 버스로 간다. 크기는 음악 버스에 있던 때와 같게 (기본 음량에서)
    const sting = ac.createGain(), std = readVolumes(null);
    sting.gain.value = busGain('music', std.music) / busGain('sfx', std.sfx);
    sting.connect(bus.sfx);

    this.nodes = { clip, limiter, master, duck, musicLow, worldLow, soft, hit, sting, hushM, hushC, ...bus };
    /** 소리를 잇는 곳 */
    this.input = { music: musicLow, world: worldLow, soft, ui: bus.sfx, sfx: bus.sfx, crowd: hushC, voice: bus.voice, sting };
  }

  _lowpass(to) {
    const f = this.ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = this._open;
    f.Q.value = 0.5;
    f.connect(to);
    return f;
  }

  get now() { return this.ac.currentTime; }

  setVolumes(v = {}) {
    for (const k of BUSES) if (Number.isFinite(v[k])) this.vol[k] = clamp(v[k], 0, 1);
    const now = this.now;
    for (const k of BUSES) {
      const p = this.nodes[k].gain;
      holdParam(p, now);
      p.setTargetAtTime(busGain(k, this.vol[k]), now, 0.03);
    }
  }

  setMuted(on) {
    this.muted = !!on;
    const p = this.nodes.master.gain;
    holdParam(p, this.now);
    p.setTargetAtTime(this.muted ? 0 : 1, this.now, 0.02);
  }

  /** 음악을 seconds 동안 db 만큼 줄였다가 되돌린다 (GDD 13.2: heavy 이상 −6 dB 0.4초, 골 −12 dB) */
  duck(db, seconds) {
    if (!Number.isFinite(db) || !Number.isFinite(seconds)) return;
    const now = this.now;
    const d = this._duck;
    if (d.until > now) { d.db = Math.min(d.db, db); d.until = Math.max(d.until, now + seconds); }
    else { d.db = db; d.until = now + Math.max(0.05, seconds); }
    this._applyDuck();
  }

  /** 큰 타격 바로 앞의 숨: 음악과 관중을 sec 동안 db 로 꺼 두었다가 되돌린다 (스팅어 · 목소리 · 타격은 그대로) */
  hush(db, sec, down = 0.012, back = 0.09) {
    if (!Number.isFinite(db) || !(sec > 0)) return;
    const now = this.now, h = this._hush;
    if (h.until > now && h.db <= db) { if (h.until >= now + sec) return; db = h.db; }      // 더 깊은 숨이 걸려 있으면 그대로 둔다
    h.db = db; h.until = now + sec;
    for (const p of [this.nodes.hushM.gain, this.nodes.hushC.gain]) {
      holdParam(p, now);
      p.setTargetAtTime(dbToGain(db), now, down);
      p.setTargetAtTime(1, now + sec, back);
    }
  }

  /** 강한 타격이 닿는 순간: 음악과 관중이 0.16초 비켜선다 (5 ms 에 내려가 0.22초에 돌아온다) — 타격이 늘 앞에 선다 */
  give(db = -8, sec = 0.16) { this.hush(db, sec, 0.002, 0.075); }

  /** 말이 from 부터 to 까지 난다: 그동안 자잘한 경기 소리에서 말의 자리(1~4 kHz)를 비운다 */
  room(from, to, db = -6) {
    const p = this.nodes.soft.gain, now = this.now;
    holdParam(p, now);
    p.setTargetAtTime(db, Math.max(now, from - 0.04), 0.03);
    p.setTargetAtTime(0, Math.max(now, to), 0.12);
  }

  /** 이유(key)가 풀릴 때까지 음악을 db 로 붙잡는다 (컷인 · 골 연출) */
  hold(key, db) {
    if (!Number.isFinite(db)) return;
    this._holds.set(key, db);
    this._applyDuck();
  }

  release(key) {
    if (this._holds.delete(key)) this._applyDuck();
  }

  releaseAll() {
    this._holds.clear();
    this._duck.until = 0;
    this._applyDuck();
  }

  /** 지금 걸린 덕킹 (dB, 0 이면 없음) — audiolab · 시험용 */
  duckDb() {
    let base = 0;
    for (const db of this._holds.values()) base = Math.min(base, db);
    return this._duck.until > this.now ? Math.min(base, this._duck.db) : base;
  }

  _applyDuck() {
    const now = this.now;
    const p = this.nodes.duck.gain;
    let base = 0;
    for (const db of this._holds.values()) base = Math.min(base, db);
    holdParam(p, now);
    const d = this._duck;
    if (d.until > now && d.db < base) {
      p.setTargetAtTime(dbToGain(d.db), now, 0.02);
      p.setTargetAtTime(dbToGain(base), d.until, 0.15);
    } else {
      p.setTargetAtTime(dbToGain(base), now, base < 0 ? 0.03 : 0.15);
    }
  }

  /** 슬로모션 배율 → 세계 효과음 · 음악의 저역 통과 (13.6절: match.time.vis < 1 인 동안) */
  setSlow(vis) {
    const v = Number.isFinite(vis) ? vis : 1;
    if (Math.abs(v - this._vis) < 0.01) return;
    this._vis = v;
    const f = Math.min(this._open, slowCutoff(v));
    const now = this.now;
    this.nodes.worldLow.frequency.setTargetAtTime(f, now, 0.05);
    this.nodes.musicLow.frequency.setTargetAtTime(Math.min(this._open, f * 1.4), now, 0.08);
  }

  dispose() {
    try { this.nodes.clip.disconnect(); } catch { /* 이미 떨어짐 */ }
    this._holds.clear();
  }
}
