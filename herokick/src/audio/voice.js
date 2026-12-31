// src/audio/voice.js — 해설 · 영웅 기합 (ARCHITECTURE 13.1 · 13.6절). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 목소리 파일이 아직 없다. 그래서 대사 글자(한국어)를 데이터로 두고, 그 글자의 음절을 따라 모음 띠(formant)와 자음 숨소리를
// 바꾸는 "말소리 비슷한" 합성음으로 낸다 — 낱말을 말하지는 않는다(13.6절). 녹음 파일이 생기면 코드 그대로 파일이 이긴다:
//   영웅:  audio/voice/<heroId>_<shout|goal|hit>.mp3 (13.1절)   덧붙인 이름: audio/voice/sp_<specialId>.mp3 (필살기 이름을 외치는 소리)
//   해설:  audio/voice/ann_<열쇠>.mp3 — 계약과 다름: 해설 파일 이름과 sp_<specialId> 는 13.1절의 표 밖에 덧붙인 것
// 대사 글자: 해설은 text.js 의 열쇠(ANNOUNCER[*].text → ctx.ui.t), 영웅은 roster 의 hero.voice · special.name. 이 파일에는 글자를 쓰지 않는다.
// Web Speech: 기본은 끔. setSpeech(true) 이고 브라우저에 한국어 "기기 안" 음성(localService)이 있을 때만 쓴다
//   (원격 음성은 바깥 요청이라 쓰지 않는다 — 2.1절). speechSynthesis 가 없으면 조용히 합성음으로.

import { noise } from './synth.js';

/** 해설의 대사: text.js 의 열쇠와 말투(높낮이 배율 · 힘 · 끝음 늘이기) */
export const ANNOUNCER = Object.freeze({
  kickoff: { text: 'banner.kickoff', pitch: 1.0, energy: 0.75, stretch: 1.4 },
  goal: { text: 'banner.goal', pitch: 1.18, energy: 1, stretch: 3.2 },
  ownGoal: { text: 'banner.ownGoal', pitch: 0.92, energy: 0.6, stretch: 1.2 },
  golden: { text: 'banner.golden.0', pitch: 1.12, energy: 1, stretch: 2 },
  judge: { text: 'banner.golden.4', pitch: 1.0, energy: 0.85, stretch: 1.3 },
  clash: { text: 'banner.clash', pitch: 1.08, energy: 0.95, stretch: 1.8 },
  catch: { text: 'banner.catch', pitch: 1.04, energy: 0.85, stretch: 1.3 },
  parry: { text: 'banner.parry', pitch: 1.04, energy: 0.85, stretch: 1.3 },
  reflect: { text: 'banner.reflect', pitch: 1.1, energy: 0.9, stretch: 1.5 },
  perfectReflect: { text: 'banner.perfectReflect', pitch: 1.14, energy: 1, stretch: 1.6 },
  buzzer: { text: 'banner.buzzer', pitch: 1.1, energy: 0.95, stretch: 1.5 },
  duel: { text: 'banner.duel', pitch: 1.04, energy: 0.8, stretch: 1.3 },
  half: { text: 'banner.half', pitch: 0.96, energy: 0.6, stretch: 1.2 },
  full: { text: 'banner.full', pitch: 0.96, energy: 0.7, stretch: 1.4 },
  win: { text: 'result.win', pitch: 1.12, energy: 1, stretch: 2 },
  lose: { text: 'result.lose', pitch: 0.88, energy: 0.5, stretch: 1.3 },
});

export const ANNOUNCER_KEYS = Object.freeze(Object.keys(ANNOUNCER));

const ANNOUNCER_F0 = 118;          // 해설자의 바탕 높이 (Hz)
const SYLLABLE_SEC = 0.13;         // 음절 하나의 길이 (빠르기 1)
const HERO_GAP = 0.4;              // 같은 선수의 같은 소리 사이 (초)
const ANNOUNCE_GAP = 1.1;          // 해설 사이 (초)

// ── 한글 음절 → 소리의 모양 ───────────────────────────────────────────────────

// 가운데 소리(중성) 21 → 모음 띠 [F1, F2]
const VOWEL = { a: [800, 1300], ae: [620, 1800], eo: [600, 1000], e: [480, 1900], o: [460, 860], u: [340, 820], eu: [360, 1400], i: [300, 2300] };
const MEDIAL = ['a', 'ae', 'a', 'ae', 'eo', 'e', 'eo', 'e', 'o', 'a', 'ae', 'e', 'o', 'u', 'eo', 'e', 'i', 'u', 'eu', 'i', 'i'];
// 첫소리(초성) 19 → 자음의 종류
const ONSET = ['stop', 'stop', 'nasal', 'stop', 'stop', 'liquid', 'nasal', 'stop', 'stop', 'fric', 'fric', 'none', 'affric', 'affric', 'affric', 'stop', 'stop', 'stop', 'fric'];
// 끝소리(종성) 28 → 막힘 · 콧소리 · 흐름 (0 = 없음)
const CODA = [null, 'stop', 'stop', 'stop', 'nasal', 'nasal', 'nasal', 'stop', 'liquid', 'liquid', 'liquid', 'liquid', 'liquid', 'liquid', 'liquid', 'liquid',
  'nasal', 'stop', 'stop', 'stop', 'stop', 'nasal', 'stop', 'stop', 'stop', 'stop', 'stop', 'stop'];

/**
 * 글자 → 음절 목록 [{ v:[F1,F2], onset, coda, emph, pause }]. 한글이 아닌 글자는 쉼(공백 · 쉼표) 또는 힘(느낌표)으로만 쓴다.
 * 한글이 하나도 없으면 빈 목록.
 */
export function syllables(text) {
  const out = [];
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const k = c - 0xac00;
    if (k >= 0 && k < 11172) {
      const ini = Math.floor(k / 588);
      const med = Math.floor((k % 588) / 28);
      const fin = k % 28;
      out.push({ v: VOWEL[MEDIAL[med]], onset: ONSET[ini], coda: CODA[fin], emph: false, pause: 0 });
    } else if (out.length) {
      const last = out[out.length - 1];
      if (s[i] === '!') last.emph = true;
      else if (s[i] === ' ' || s[i] === ',' || s[i] === '.') last.pause = Math.max(last.pause, s[i] === ' ' ? 0.04 : 0.12);
      else if (s[i] === '?') last.ask = true;
    }
  }
  return out;
}

/** 영웅 → 목소리의 { f0, rate } (같은 영웅은 언제나 같은 목소리: 몸집 · 키 · 이름의 해시) */
export function heroVoice(hero) {
  const id = (hero && hero.id) || '';
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  const r = (h >>> 0) / 4294967296;
  const base = (hero && [172, 140, 110][hero.voice]) || { big: 112, normal: 138, slim: 168 }[hero && hero.build] || 138;
  const tall = hero && Number.isFinite(hero.height) ? Math.max(-0.12, Math.min(0.12, (1.75 - hero.height) * 0.6)) : 0;
  return { f0: base * (0.86 + r * 0.32) * (1 + tall), rate: 0.9 + r * 0.25 };
}

/**
 * 말소리 비슷한 합성음. 톱니파 하나를 모음 띠 셋(F1 · F2 · F3)으로 거르고, 음절마다 띠를 옮기며 크기를 끊는다.
 * o = { f0, rate (빠르기), gain, energy (0…1: 높낮이의 출렁임), stretch (마지막 음절 늘이기), maxLen (초), contour: 'call'|'fall'|'shout'|'hurt' }
 * → 끝 시각. 음절이 없으면 짧은 "핫!" 한 음절로.
 */
export function babble(ac, out, t, text, o = {}) {
  let syl = syllables(text);
  if (!syl.length) syl = [{ v: VOWEL.a, onset: 'fric', coda: 'stop', emph: true, pause: 0 }];
  const f0 = o.f0 || ANNOUNCER_F0;
  const rate = o.rate || 1;
  const energy = Math.max(0, Math.min(1, o.energy ?? 0.8));
  const maxLen = o.maxLen || 1.6;
  const stretch = o.stretch || 1;
  // 길이: 음절이 많으면 빨리 말한다 (maxLen 안에 넣는다)
  let each = SYLLABLE_SEC / rate;
  const raw = each * (syl.length - 1) + each * stretch + syl.reduce((a, x) => a + x.pause, 0);
  if (raw > maxLen) each *= maxLen / raw;
  const gain = o.gain ?? 0.3;

  const src = ac.createOscillator();
  src.type = 'sawtooth';
  const amp = ac.createGain();
  amp.gain.value = 0;
  amp.connect(out);
  const mix = ac.createGain();
  mix.gain.value = 1;
  mix.connect(amp);
  const bands = [[1, 1.0], [1, 0.55], [2700, 0.22]].map(([f, g], i) => {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = i === 2 ? f : 500;
    bp.Q.value = i === 0 ? 5 : i === 1 ? 9 : 12;
    const bg = ac.createGain();
    bg.gain.value = g * (i === 0 ? 2.2 : i === 1 ? 3.2 : 4);
    src.connect(bp).connect(bg).connect(mix);
    return bp;
  });

  const F = src.frequency;
  const A = amp.gain;
  let at = t;
  F.setValueAtTime(f0, t);
  A.setValueAtTime(0.0001, t);
  const n = syl.length;
  for (let i = 0; i < n; i++) {
    const s = syl[i];
    const lastOne = i === n - 1;
    const len = lastOne ? each * stretch : each;
    // 높낮이: 부르짖음은 오르다 끝에서 꺾이고, 내림은 차츰 낮아지고, 아픔은 위에서 뚝 떨어진다
    const p = n > 1 ? i / (n - 1) : 1;
    let k;
    if (o.contour === 'fall') k = 1.08 - 0.22 * p;
    else if (o.contour === 'hurt') k = 1.35 - 0.5 * p;
    else if (o.contour === 'shout') k = 1 + 0.25 * energy * Math.sin(p * Math.PI * 0.85);
    else k = 0.95 + 0.3 * energy * p;
    if (s.emph) k *= 1.08;
    const fv = Math.max(60, f0 * k);
    F.linearRampToValueAtTime(fv, at + Math.min(0.05, len * 0.4));
    if (lastOne && !s.ask) F.linearRampToValueAtTime(fv * (o.contour === 'call' || !o.contour ? 0.82 : 0.9), at + len);
    if (s.ask) F.linearRampToValueAtTime(fv * 1.25, at + len);
    // 모음 띠
    const [f1, f2] = s.onset === 'nasal' ? [260, s.v[1]] : s.v;
    bands[0].frequency.setTargetAtTime(f1, at, 0.012);
    bands[1].frequency.setTargetAtTime(f2, at, 0.015);
    if (s.onset === 'nasal') bands[0].frequency.setTargetAtTime(s.v[0], at + 0.04, 0.02);
    if (s.onset === 'liquid') bands[1].frequency.setTargetAtTime(s.v[1] * 0.8, at, 0.01);
    // 크기: 음절 머리에서 오르고, 끝소리가 막히면 뚝 끊는다
    const peak = gain * (0.75 + 0.25 * energy) * (s.emph ? 1 : 0.92);
    const head = s.onset === 'stop' || s.onset === 'affric' ? 0.012 : s.onset === 'fric' ? 0.03 : 0.02;
    A.linearRampToValueAtTime(peak * 0.35, at + 0.004);
    A.linearRampToValueAtTime(peak, at + head + 0.01);
    if (s.coda === 'stop') {
      A.setValueAtTime(peak, at + len * 0.7);
      A.linearRampToValueAtTime(0.0001, at + len * 0.8);
    } else if (lastOne) {
      A.setValueAtTime(peak, at + len * 0.55);
    } else {
      A.linearRampToValueAtTime(peak * (s.coda === 'nasal' ? 0.5 : 0.35), at + len);
    }
    if (s.coda === 'nasal') bands[0].frequency.setTargetAtTime(280, at + len * 0.6, 0.02);
    // 자음의 숨소리
    if (s.onset === 'stop' || s.onset === 'affric') {
      noise(ac, out, at, { filter: 'highpass', f0: 1800, attack: 0.001, decay: s.onset === 'affric' ? 0.05 : 0.018, gain: gain * 0.35, offset: (i * 0.29) % 1 });
    } else if (s.onset === 'fric') {
      noise(ac, out, Math.max(t, at - 0.02), { filter: 'highpass', f0: 3800, attack: 0.01, decay: 0.06, gain: gain * 0.3, offset: (i * 0.41) % 1 });
    }
    at += len + s.pause;
    if (s.pause > 0) A.linearRampToValueAtTime(0.0001, at - s.pause * 0.4);
  }
  A.linearRampToValueAtTime(0.0001, at + 0.06);
  src.start(t);
  src.stop(at + 0.1);
  return at + 0.1;
}

// ── 목소리 층 ─────────────────────────────────────────────────────────────────

/**
 * opts = { ac, out, file(rel) → AudioBuffer|null (이미 받아 둔 파일만), text(key) → string|null, hero(id), special(id) }
 */
export class Voice {
  constructor(opts) {
    this.ac = opts.ac;
    this.out = opts.out;
    this.file = opts.file || (() => null);
    this.text = opts.text || (() => null);
    this.getHero = opts.hero || (() => null);
    this.getSpecial = opts.special || (() => null);
    this.speech = false; this.lastLine = undefined; this._lastGain = undefined;
    this.off = false;             // 아나운서가 쉰다: 동네 · 지역 구장에서는 총무와 장내 방송이 말한다 (stands.js)
    this.volume = 1;
    this._last = new Map();
    this._busyUntil = 0;
    this._lines = new Map();      // 선수 → 지금 울리는 녹음 { end, gain, kind }
    this.line = null;             // 마지막 녹음 대사 (files.js)
  }

  /** Web Speech 를 쓸지 (기본 끔). 쓸 수 있는 한국어 기기 안 음성이 없으면 false */
  setSpeech(on) {
    this.speech = !!on && !!this._speechVoice();
    return this.speech;
  }

  _speechVoice() {
    try {
      const ss = typeof window !== 'undefined' ? window.speechSynthesis : null;
      if (!ss || typeof ss.getVoices !== 'function' || typeof window.SpeechSynthesisUtterance !== 'function') return null;
      return ss.getVoices().find((v) => v && v.localService && /^ko/i.test(v.lang || '')) || null;
    } catch { return null; }
  }

  _speak(line, pitch) {
    try {
      const v = this._speechVoice();
      if (!v) return false;
      const u = new window.SpeechSynthesisUtterance(line);
      u.voice = v;
      u.lang = v.lang;
      u.pitch = Math.max(0.5, Math.min(2, pitch));
      u.rate = 1.15;
      u.volume = Math.max(0, Math.min(1, this.volume));
      window.speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  }

  _gap(key, sec) {
    const now = this.ac.currentTime;
    const last = this._last.get(key);
    if (last !== undefined && now - last < sec) return false;
    this._last.set(key, now);
    if (this._last.size > 200) this._last.clear();
    return true;
  }

  _playFile(buf, at, gain = 1) {
    const ac = this.ac;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.out);
    this._lastGain = g;
    src.start(at);
    return at + buf.duration;
  }

  /** 해설 한 마디 → 끝 시각 | null. opts = { delay } */
  announce(key, opts = {}) {
    const a = ANNOUNCER[key];
    if (!a || !this.ac || this.off) return null;
    if (!this._gap('ann', ANNOUNCE_GAP) && !opts.force) return null;
    const now = this.ac.currentTime;
    const at = Math.max(now + (opts.delay || 0), Math.min(this._busyUntil, now + 0.6));
    const buf = this.file('voice/ann_' + key);
    let end;
    if (buf) end = this._playFile(buf, at, 0.74);          // 녹음은 합성 목소리보다 꽉 차서 조금 낮춰야 영웅의 목소리와 같은 크기다
    else {
      const line = this.text(a.text);
      if (this.speech && line && this._speak(line, a.pitch)) end = at + 1;
      else end = babble(this.ac, this.out, at, line, { f0: ANNOUNCER_F0 * a.pitch, rate: 1.05, energy: a.energy, stretch: a.stretch, gain: 0.34, contour: 'call', maxLen: 1.5 });
    }
    this._busyUntil = Math.max(this._busyUntil, end);
    return end;
  }

  /**
   * 해설 자막의 목소리 자리 (F-18): 녹음 audio/voice/com_<열쇠>.mp3 가 있으면 그것, Web Speech 를 켰으면 그 줄, 아니면 소리 없음
   * (16열쇠의 합성 외침은 announce 가 따로 낸다). 마지막 줄은 lastLine 에 남는다 → 끝 시각 | null
   */
  commentary(key, line, opts = {}) {
    this.lastLine = { key, line, style: opts.style || '' };
    if (!this.ac) return null;
    const buf = this.file('voice/com_' + key);
    if (!buf && !this.speech) return null;
    if (!this._gap('ann', ANNOUNCE_GAP) && !opts.force) return null;
    const at = this.ac.currentTime + (opts.delay || 0);
    const end = buf ? this._playFile(buf, at) : this._speak(line, 1) ? at + 1.4 : null;
    if (end) this._busyUntil = Math.max(this._busyUntil, end);
    return end;
  }

  /**
   * 영웅의 소리. kind = 'shout' | 'goal' | 'hit'. opts = { key (같은 선수 구별), specialId, delay }
   * shout 에 specialId 가 있으면 그 필살기 이름을, 없으면 hero.voice[kind] 를 따라 낸다 → 끝 시각 | null
   */
  hero(heroId, kind, opts = {}) {
    if (!this.ac || !heroId) return null;
    if (!this._gap('hero:' + (opts.key ?? (heroId.id || heroId)) + ':' + kind, HERO_GAP)) return null;
    const at = this.ac.currentTime + (opts.delay || 0);
    const sp = opts.specialId ? this.getSpecial(opts.specialId) : null;
    const buf = (sp && this.file('voice/sp_' + sp.id)) || this.file('voice/' + (heroId.id || heroId) + '_' + kind);
    if (buf) return this._heroFile(buf, at, opts.key ?? heroId, kind, heroId.id || heroId, sp);
    const hero = this.getHero(heroId);
    const v = heroVoice(hero || { id: heroId });
    const line = hero && hero.ext ? (sp && hero.cry && hero.cry[sp.kind]) || '' : kind === 'shout' && sp ? sp.name : hero && hero.voice ? hero.voice[kind] : '';
    if (kind === 'hit') {
      // 맞았을 때는 짧게 (앞 두 음절만)
      return babble(this.ac, this.out, at, String(line || '').slice(0, 2), { f0: v.f0 * 1.1, rate: v.rate * 1.3, energy: 1, stretch: 1.6, gain: 0.26, contour: 'hurt', maxLen: 0.4 });
    }
    return babble(this.ac, this.out, at, line, {
      f0: v.f0, rate: v.rate * (kind === 'shout' ? 1.15 : 1), energy: 1, stretch: kind === 'goal' ? 2.4 : 1.8,
      gain: 0.3, contour: kind === 'goal' ? 'call' : 'shout', maxLen: kind === 'shout' ? 1.1 : 1.3,
    });
  }

  dispose() {
    try { if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel(); } catch { /* 없음 */ }
  }
}
