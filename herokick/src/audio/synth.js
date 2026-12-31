// src/audio/synth.js — 합성음의 벽돌 (ARCHITECTURE 13.6절, GDD 13.2). 담당 audio.
//# allFunctionsCalledOnLoad
// 모두 BaseAudioContext(AudioContext · OfflineAudioContext) 하나와 출력 노드 out, 시작 시각 t 를 받아 노드를 만들고
// 소리가 끝나는 시각을 돌려준다. 잡음은 고정 씨앗의 버퍼라 같은 조리법은 언제나 같은 소리다(오프라인 검사가 되풀이된다).

const NOISE = new WeakMap();
const SILENT = 0.0001;

/** 1.5초 흰 잡음 (맥락마다 하나) */
export function noiseBuffer(ac) {
  let b = NOISE.get(ac);
  if (b) return b;
  const n = Math.floor(ac.sampleRate * 1.5);
  b = ac.createBuffer(1, n, ac.sampleRate);
  const d = b.getChannelData(0);
  let s = 0x2545f491;
  for (let i = 0; i < n; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    d[i] = ((s >>> 0) / 4294967296) * 2 - 1;
  }
  NOISE.set(ac, b);
  return b;
}

/** 소리 크기 봉투: 0 → peak (attack) → 유지 (hold) → 0 (decay, 지수) → 끝 시각 */
export function envelope(param, t, { attack = 0.004, peak = 1, hold = 0, decay = 0.2 } = {}) {
  param.setValueAtTime(SILENT, t);
  param.linearRampToValueAtTime(peak, t + attack);
  if (hold > 0) param.setValueAtTime(peak, t + attack + hold);
  const end = t + attack + hold + decay;
  param.exponentialRampToValueAtTime(SILENT, end);
  return end;
}

function gainNode(ac, out, o, t) {
  const g = ac.createGain();
  g.gain.value = 0;
  const end = envelope(g.gain, t, { attack: o.attack ?? 0.004, peak: o.gain ?? 0.5, hold: o.hold ?? 0, decay: o.decay ?? 0.2 });
  g.connect(out);
  return { g, end };
}

/** 떨림 (LFO) 을 param 에 더한다 */
export function wobble(ac, param, t, end, rate, depth, type = 'sine') {
  const lfo = ac.createOscillator();
  lfo.type = type;
  lfo.frequency.value = rate;
  const d = ac.createGain();
  d.gain.value = depth;
  lfo.connect(d).connect(param);
  lfo.start(t);
  lfo.stop(end + 0.05);
}

/**
 * 음 하나. o = { type, f0, f1, glide, attack, hold, decay, gain, vib: [rate, depth], filter: {type, f, q} }
 * f1 이 있으면 f0 → f1 로 미끄러진다(지수).
 */
export function tone(ac, out, t, o) {
  const k = o.pitch || 1;
  const { g, end } = gainNode(ac, out, o, t);
  const osc = ac.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(Math.max(1, o.f0 * k), t);
  if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1 * k), t + (o.glide ?? end - t));
  if (o.vib) wobble(ac, osc.frequency, t, end, o.vib[0], o.vib[1] * k);
  if (o.detune) osc.detune.value = o.detune;
  let head = osc;
  if (o.filter) {
    const f = ac.createBiquadFilter();
    f.type = o.filter.type || 'lowpass';
    f.frequency.value = o.filter.f * k;
    f.Q.value = o.filter.q ?? 0.7;
    osc.connect(f);
    head = f;
  }
  head.connect(g);
  osc.start(t);
  osc.stop(end + 0.03);
  return end;
}

/**
 * 걸러 낸 잡음. o = { filter: 'lowpass'|'highpass'|'bandpass', f0, f1, q, attack, hold, decay, gain, rate, trem: [rate, depth], offset }
 */
export function noise(ac, out, t, o) {
  const k = o.pitch || 1;
  const { g, end } = gainNode(ac, out, o, t);
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  src.playbackRate.value = o.rate || 1;
  let head = src;
  if (o.filter) {
    const f = ac.createBiquadFilter();
    f.type = o.filter;
    f.frequency.setValueAtTime(Math.max(20, o.f0 * k), t);
    if (o.f1 && o.f1 !== o.f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 * k), end);
    f.Q.value = o.q ?? 0.8;
    src.connect(f);
    head = f;
  }
  if (o.trem) {
    const tg = ac.createGain();
    tg.gain.value = 1 - o.trem[1];
    wobble(ac, tg.gain, t, end, o.trem[0], o.trem[1], 'square');
    head.connect(tg);
    head = tg;
  }
  head.connect(g);
  src.start(t, (o.offset ?? 0) % 1.4);
  src.stop(end + 0.03);
  return end;
}

/** 어긋난 배음의 종 — freqs 마다 사인 하나, 높은 배음일수록 빨리 사라진다 */
export function bell(ac, out, t, { freqs, decay = 0.8, gain = 0.3, pitch = 1, type = 'sine' }) {
  let end = t;
  const each = gain / Math.max(1, freqs.length) * 1.6;
  freqs.forEach((f, i) => {
    end = Math.max(end, tone(ac, out, t, { type, f0: f, pitch, attack: 0.002, decay: decay / (1 + i * 0.45), gain: each / (1 + i * 0.3) }));
  });
  return end;
}

/** 타닥거림: 짧은 잡음 톡 n 개를 정해진(씨앗) 시각에 */
export function crackle(ac, out, t, { count = 10, spread = 0.5, gain = 0.25, f = 3000, pitch = 1, seed = 7 }) {
  let s = seed >>> 0 || 1;
  let end = t;
  for (let i = 0; i < count; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const at = t + (s / 4294967296) * spread;
    end = Math.max(end, noise(ac, out, at, { filter: 'bandpass', f0: f * (0.7 + (s & 255) / 400), q: 2, attack: 0.001, decay: 0.012 + (s & 7) * 0.003, gain, pitch, offset: (s & 1023) / 1024 }));
  }
  return end;
}

/** 묵직한 붐: 낮은 사인이 떨어진다 */
export function boom(ac, out, t, { f0 = 60, f1 = 35, decay = 0.5, gain = 0.5, pitch = 1 } = {}) {
  return tone(ac, out, t, { f0, f1, decay, gain, pitch, attack: 0.003 });
}

/** 휙: 띠를 훑는 잡음 */
export function whoosh(ac, out, t, { f0 = 600, f1 = 2400, decay = 0.2, gain = 0.25, q = 1.4, pitch = 1, attack = 0.03 } = {}) {
  return noise(ac, out, t, { filter: 'bandpass', f0, f1, q, attack, decay, gain, pitch });
}

/** 화음 / 아르페지오: notes 를 gap 초 간격으로 */
export function arp(ac, out, t, { notes, gap = 0.06, decay = 0.18, gain = 0.2, type = 'triangle', pitch = 1 }) {
  let end = t;
  notes.forEach((f, i) => { end = Math.max(end, tone(ac, out, t + i * gap, { type, f0: f, decay, gain, pitch, attack: 0.004 })); });
  return end;
}

/**
 * 합성 기합 (13.6절: 낱말은 말하지 않는다). 톱니파를 두 모음 띠(formant)로 걸러 사람 목소리 비슷하게.
 * o = { f0 (Hz), len (초), gain, rise (끝 음높이 배율), vowel: [f1, f2] }
 */
export function shout(ac, out, t, { f0 = 180, len = 0.45, gain = 0.3, rise = 0.8, vowel = [750, 1200], pitch = 1 }) {
  const end = t + len;
  const g = ac.createGain();
  g.gain.value = 0;
  g.gain.setValueAtTime(SILENT, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.04);
  g.gain.setValueAtTime(gain, t + len * 0.55);
  g.gain.exponentialRampToValueAtTime(SILENT, end);
  g.connect(out);
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0 * pitch * 0.9, t);
  osc.frequency.linearRampToValueAtTime(f0 * pitch * 1.12, t + len * 0.25);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, f0 * pitch * rise), end);
  wobble(ac, osc.frequency, t, end, 6, f0 * 0.02);
  const mix = ac.createGain();
  mix.gain.value = 0.9;
  for (const [i, fv] of vowel.entries()) {
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = fv;
    f.Q.value = 5;
    const fg = ac.createGain();
    fg.gain.value = i === 0 ? 1 : 0.6;
    osc.connect(f).connect(fg).connect(mix);
  }
  mix.connect(g);
  osc.start(t);
  osc.stop(end + 0.03);
  noise(ac, out, t, { filter: 'bandpass', f0: 2500, q: 1, attack: 0.01, decay: 0.08, gain: gain * 0.25 });
  return end;
}

/** 여러 소리를 한데 묶는 출력 (조리법마다 크기를 맞춘다) */
export function bus(ac, out, level = 1) {
  const g = ac.createGain();
  g.gain.value = level;
  g.connect(out);
  return g;
}
