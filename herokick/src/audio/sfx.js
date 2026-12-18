// src/audio/sfx.js — 13.6절의 모든 소리 이름과 합성 조리법 (+ 20.9절의 임팩트 다섯). 담당 audio.
// 조리법은 (ac, out, t, k) → 끝 시각. k = { pitch } 는 높낮이 배율. 세 겹(몸통 + 날 + 꼬리, GDD 13.2)을 기본으로 한다.
// 모든 조리법의 꼭짓점은 1.0 아래(오프라인 검사: NaN · 무음 · 넘침 없음). 실제 재생에서는 AudioSys 의 리미터를 한 번 더 지난다.

import { tone, noise, bell, crackle, boom, whoosh, arp, bus } from './synth.js';

export const ELEMENTS = Object.freeze(['fire', 'water', 'wind', 'earth', 'thunder', 'light', 'dark', 'ice', 'steel', 'spirit']);
export const SURFACES = Object.freeze(['grass', 'dirt', 'sand', 'dust', 'ice', 'rock', 'stone']);
export const IMPACTS = Object.freeze(['flash', 'shock', 'crack', 'burst', 'freeze']);

const P = (k) => (k && k.pitch) || 1;

// ── 원소의 색 (sp_launch · sp_hit 의 셋째 겹) ────────────────────────────────

const ELEMENT_LAYER = {
  fire: (ac, o, t, k, s) => Math.max(
    crackle(ac, o, t, { count: Math.round(14 * s), spread: 0.6 * s, gain: 0.22, f: 3200, pitch: P(k), seed: 11 }),
    noise(ac, o, t, { filter: 'lowpass', f0: 500, f1: 200, decay: 0.6 * s, gain: 0.2, pitch: P(k) })),
  water: (ac, o, t, k, s) => Math.max(
    noise(ac, o, t, { filter: 'bandpass', f0: 400, f1: 1800, q: 3, attack: 0.05, decay: 0.7 * s, gain: 0.25, pitch: P(k) }),
    noise(ac, o, t + 0.05, { filter: 'highpass', f0: 2500, decay: 0.25 * s, gain: 0.15, pitch: P(k) })),
  wind: (ac, o, t, k, s) => Math.max(
    tone(ac, o, t, { f0: 1400, f1: 2300, attack: 0.05, decay: 0.6 * s, gain: 0.12, vib: [9, 60], pitch: P(k) }),
    noise(ac, o, t, { filter: 'bandpass', f0: 1200, f1: 2600, q: 6, attack: 0.04, decay: 0.7 * s, gain: 0.25, pitch: P(k) })),
  earth: (ac, o, t, k, s) => Math.max(
    noise(ac, o, t, { filter: 'lowpass', f0: 160, f1: 80, decay: 1.0 * s, gain: 0.35, trem: [14, 0.4], pitch: P(k) }),
    tone(ac, o, t, { f0: 55, f1: 40, decay: 0.9 * s, gain: 0.2, pitch: P(k) })),
  thunder: (ac, o, t, k, s) => Math.max(
    tone(ac, o, t, { type: 'sawtooth', f0: 1800, f1: 70, glide: 0.25, decay: 0.35 * s, gain: 0.12, filter: { type: 'lowpass', f: 3000 }, pitch: P(k) }),
    noise(ac, o, t, { filter: 'highpass', f0: 1500, decay: 0.3 * s, gain: 0.3, trem: [40, 0.6], pitch: P(k) })),
  light: (ac, o, t, k, s) => bell(ac, o, t + 0.02, { freqs: [880, 1108.7, 1318.5, 1760], decay: 1.0 * s, gain: 0.22, pitch: P(k), type: 'triangle' }),
  dark: (ac, o, t, k, s) => Math.max(
    noise(ac, o, t, { filter: 'lowpass', f0: 300, f1: 900, attack: 0.35 * s, decay: 0.12, gain: 0.3, pitch: P(k) }),
    tone(ac, o, t, { f0: 70, f1: 42, attack: 0.2 * s, decay: 0.6 * s, gain: 0.2, pitch: P(k) })),
  ice: (ac, o, t, k, s) => Math.max(
    bell(ac, o, t, { freqs: [2637, 3520, 4186, 5274], decay: 0.5 * s, gain: 0.18, pitch: P(k) }),
    noise(ac, o, t, { filter: 'highpass', f0: 4000, decay: 0.2 * s, gain: 0.22, pitch: P(k) })),
  steel: (ac, o, t, k, s) => bell(ac, o, t, { freqs: [800, 1960, 3270], decay: 0.9 * s, gain: 0.25, pitch: P(k) }),
  spirit: (ac, o, t, k, s) => {
    let end = t;
    for (const [f, d] of [[220, -8], [277, 6], [330, 0]]) {
      end = Math.max(end, tone(ac, o, t, { type: 'sawtooth', f0: f, attack: 0.08, hold: 0.2 * s, decay: 0.6 * s, gain: 0.07, vib: [5.5, 4], detune: d, filter: { type: 'bandpass', f: 800, q: 1.5 }, pitch: P(k) }));
    }
    return end;
  },
};

function spLaunch(el) {
  return (ac, out, t, k) => {
    const o = bus(ac, out, 0.9);
    const a = boom(ac, o, t, { f0: 48, f1: 32, decay: 0.9, gain: 0.42, pitch: P(k) });
    const b = noise(ac, o, t, { filter: 'lowpass', f0: 2400, f1: 300, decay: 0.7, gain: 0.3, pitch: P(k) });
    const c = ELEMENT_LAYER[el](ac, o, t + 0.01, k, 1);
    return Math.max(a, b, c);
  };
}

function spHit(el) {
  return (ac, out, t, k) => {
    const o = bus(ac, out, 0.9);
    const a = boom(ac, o, t, { f0: 80, f1: 45, decay: 0.35, gain: 0.4, pitch: P(k) });
    const b = noise(ac, o, t, { filter: 'bandpass', f0: 1800, q: 0.9, decay: 0.12, gain: 0.3, pitch: P(k) });
    const c = ELEMENT_LAYER[el](ac, o, t + 0.01, k, 0.55);
    return Math.max(a, b, c);
  };
}

// ── 표면 (bounce_ · step_) ───────────────────────────────────────────────────

const SURFACE = {
  grass: { f0: 120, f1: 70, nf: 'lowpass', n: 900, q: 0.7, ring: 0 },
  dirt: { f0: 140, f1: 80, nf: 'bandpass', n: 1300, q: 1.2, ring: 0 },
  sand: { f0: 90, f1: 60, nf: 'lowpass', n: 500, q: 0.6, ring: 0, soft: true },
  dust: { f0: 75, f1: 50, nf: 'lowpass', n: 380, q: 0.6, ring: 0, soft: true },
  ice: { f0: 300, f1: 180, nf: 'highpass', n: 4000, q: 0.7, ring: 1800 },
  rock: { f0: 180, f1: 90, nf: 'bandpass', n: 2500, q: 1.5, ring: 0 },
  stone: { f0: 220, f1: 110, nf: 'highpass', n: 3000, q: 0.8, ring: 1200 },
};

function bounceOf(sf) {
  const s = SURFACE[sf];
  return (ac, out, t, k) => {
    const a = tone(ac, out, t, { f0: s.f0, f1: s.f1, decay: s.soft ? 0.1 : 0.06, gain: 0.42, pitch: P(k) });
    const b = noise(ac, out, t, { filter: s.nf, f0: s.n, q: s.q, attack: s.soft ? 0.01 : 0.002, decay: s.soft ? 0.14 : 0.04, gain: s.soft ? 0.38 : 0.3, pitch: P(k) });
    const c = s.ring ? tone(ac, out, t, { f0: s.ring, decay: 0.08, gain: 0.08, pitch: P(k) }) : t;
    return Math.max(a, b, c);
  };
}

function stepOf(sf) {
  const s = SURFACE[sf];
  return (ac, out, t, k) => Math.max(
    tone(ac, out, t, { f0: s.f0 * 0.8, f1: s.f1 * 0.8, decay: 0.05, gain: 0.25, pitch: P(k) }),
    noise(ac, out, t, { filter: s.nf, f0: s.n * 1.2, q: s.q, attack: s.soft ? 0.008 : 0.002, decay: s.soft ? 0.09 : 0.035, gain: 0.22, pitch: P(k) }));
}

// ── 조리법 표 ────────────────────────────────────────────────────────────────

function hitBase(ac, out, t, k, len, nf, heavy) {
  const a = tone(ac, out, t, { f0: 90, f1: 50, decay: len, gain: 0.5, pitch: P(k) });
  const b = noise(ac, out, t, { filter: 'bandpass', f0: nf, q: 0.9, attack: 0.001, decay: len * 0.4, gain: 0.32, pitch: P(k) });
  const c = heavy ? tone(ac, out, t + 0.02, { f0: 60, f1: 48, decay: 0.35, gain: 0.25, pitch: P(k) }) : t;
  return Math.max(a, b, c);
}

function kickBase(ac, out, t, k, len, g = 0.5) {
  return Math.max(
    tone(ac, out, t, { f0: 180, f1: 70, decay: len, gain: g, pitch: P(k) }),
    noise(ac, out, t, { filter: 'bandpass', f0: 1600, q: 1, attack: 0.001, decay: len * 0.45, gain: g * 0.55, pitch: P(k) }));
}

const whistle = (blasts) => (ac, out, t, k) => {
  let end = t, at = t;
  for (const len of blasts) {
    end = Math.max(end,
      tone(ac, out, at, { type: 'sine', f0: 2900, attack: 0.015, hold: len, decay: 0.05, gain: 0.22, vib: [32, 90], pitch: P(k) }),
      noise(ac, out, at, { filter: 'bandpass', f0: 2900, q: 3, attack: 0.015, hold: len, decay: 0.05, gain: 0.12, pitch: P(k) }));
    at += len + 0.16;
  }
  return end;
};

const crowd = (f, q, attack, hold, decay, gain, voices) => (ac, out, t, k) => {
  let end = noise(ac, out, t, { filter: 'bandpass', f0: f, q, attack, hold, decay, gain, pitch: P(k) });
  if (voices) {
    for (const [vf, d] of voices) {
      end = Math.max(end, tone(ac, out, t, { type: 'sawtooth', f0: vf, attack, hold, decay, gain: 0.05, vib: [4.5, 6], detune: d, filter: { type: 'bandpass', f: f * 1.1, q: 2 }, pitch: P(k) }));
    }
  }
  return end;
};

export const RECIPES = {
  // 타격감 표의 소리
  hit_light: (ac, out, t, k) => hitBase(ac, out, t, k, 0.09, 2600, false),
  hit_mid: (ac, out, t, k) => hitBase(ac, out, t, k, 0.13, 1900, false),
  hit_heavy: (ac, out, t, k) => hitBase(ac, out, t, k, 0.2, 1400, true),
  hit_counter: (ac, out, t, k) => Math.max(hitBase(ac, out, t, k, 0.2, 1400, true), bell(ac, out, t + 0.01, { freqs: [1200, 2520], decay: 0.5, gain: 0.16, pitch: P(k) })),
  kick_soft: (ac, out, t, k) => kickBase(ac, out, t, k, 0.05, 0.42),
  kick_hard: (ac, out, t, k) => kickBase(ac, out, t, k, 0.09, 0.55),
  kick_perfect: (ac, out, t, k) => Math.max(kickBase(ac, out, t, k, 0.09, 0.5), tone(ac, out, t + 0.005, { f0: 2400, decay: 0.35, gain: 0.18, pitch: P(k) })),
  kick_volley: (ac, out, t, k) => Math.max(kickBase(ac, out, t, k, 0.08, 0.5), whoosh(ac, out, t, { f0: 600, f1: 2200, decay: 0.2, gain: 0.14, pitch: P(k) })),
  head: (ac, out, t, k) => Math.max(tone(ac, out, t, { type: 'triangle', f0: 140, f1: 90, decay: 0.07, gain: 0.45, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 900, decay: 0.04, gain: 0.2, pitch: P(k) })),
  trap: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 160, f1: 90, decay: 0.045, gain: 0.35, pitch: P(k) }), noise(ac, out, t, { filter: 'bandpass', f0: 1200, decay: 0.02, gain: 0.14, pitch: P(k) })),
  steal: (ac, out, t, k) => Math.max(whoosh(ac, out, t, { f0: 800, f1: 2400, decay: 0.12, gain: 0.24, pitch: P(k) }), noise(ac, out, t + 0.07, { filter: 'bandpass', f0: 2200, attack: 0.001, decay: 0.03, gain: 0.3, pitch: P(k) })),
  block_thud: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 60, f1: 45, decay: 0.18, gain: 0.55, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 600, decay: 0.12, gain: 0.25, pitch: P(k) })),
  body_fall: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 70, f1: 40, decay: 0.25, gain: 0.5, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 900, f1: 400, attack: 0.01, decay: 0.25, gain: 0.3, pitch: P(k) })),
  post_clang: (ac, out, t, k) => Math.max(bell(ac, out, t, { freqs: [520, 1310, 2180], decay: 0.8, gain: 0.32, pitch: P(k) }), noise(ac, out, t, { filter: 'highpass', f0: 2000, decay: 0.02, gain: 0.2, pitch: P(k) })),
  fence: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'bandpass', f0: 2200, q: 4, attack: 0.002, decay: 0.3, gain: 0.35, trem: [30, 0.6], pitch: P(k) }), tone(ac, out, t, { f0: 110, f1: 70, decay: 0.08, gain: 0.25, pitch: P(k) })),
  catch_thump: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 120, f1: 60, decay: 0.1, gain: 0.5, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 1500, decay: 0.06, gain: 0.25, pitch: P(k) })),
  parry_slap: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'bandpass', f0: 2000, q: 1, attack: 0.001, decay: 0.06, gain: 0.45, pitch: P(k) }), tone(ac, out, t, { f0: 200, f1: 120, decay: 0.05, gain: 0.3, pitch: P(k) })),
  whoosh_time: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'bandpass', f0: 3000, f1: 300, q: 1.5, attack: 0.02, decay: 0.7, gain: 0.35, pitch: P(k) }), tone(ac, out, t, { f0: 600, f1: 150, attack: 0.02, decay: 0.7, gain: 0.12, pitch: P(k) })),
  clash: (ac, out, t, k) => {
    const o = bus(ac, out, 0.85);
    return Math.max(
      boom(ac, o, t, { f0: 45, f1: 30, decay: 1.1, gain: 0.38, pitch: P(k) }),
      boom(ac, o, t + 0.04, { f0: 62, f1: 38, decay: 0.9, gain: 0.3, pitch: P(k) }),
      noise(ac, o, t, { filter: 'lowpass', f0: 2600, f1: 350, decay: 1.2, gain: 0.32, pitch: P(k) }),
      crackle(ac, o, t + 0.05, { count: 10, spread: 0.7, gain: 0.18, f: 2600, pitch: P(k), seed: 3 }));
  },
  goal_net: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'highpass', f0: 1500, attack: 0.01, decay: 0.4, gain: 0.25, pitch: P(k) }), boom(ac, out, t, { f0: 55, f1: 40, decay: 0.6, gain: 0.5, pitch: P(k) })),
  hazard: (ac, out, t, k) => Math.max(boom(ac, out, t, { f0: 60, f1: 35, decay: 0.4, gain: 0.5, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 1500, decay: 0.3, gain: 0.35, pitch: P(k) })),

  // 임팩트 다섯 (20.9절)
  sp_imp_flash: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 3000, decay: 0.4, gain: 0.22, pitch: P(k) }), tone(ac, out, t, { f0: 4520, decay: 0.25, gain: 0.1, pitch: P(k) }), noise(ac, out, t, { filter: 'highpass', f0: 1200, attack: 0.002, decay: 0.25, gain: 0.35, pitch: P(k) })),
  sp_imp_shock: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 120, f1: 35, decay: 0.5, gain: 0.55, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 1800, f1: 400, decay: 0.2, gain: 0.3, pitch: P(k) })),
  sp_imp_crack: (ac, out, t, k) => {
    let end = boom(ac, out, t, { f0: 70, f1: 40, decay: 0.45, gain: 0.45, pitch: P(k) });
    for (let i = 0; i < 3; i++) end = Math.max(end, noise(ac, out, t + i * 0.04, { filter: 'bandpass', f0: 1400 + i * 500, q: 2, attack: 0.001, decay: 0.08, gain: 0.32, pitch: P(k), offset: i * 0.3 }));
    return end;
  },
  sp_imp_burst: (ac, out, t, k) => {
    const o = bus(ac, out, 0.85);
    return Math.max(boom(ac, o, t, { f0: 55, f1: 32, decay: 1.2, gain: 0.4, pitch: P(k) }), noise(ac, o, t, { filter: 'lowpass', f0: 3000, f1: 500, decay: 1.3, gain: 0.3, pitch: P(k) }), noise(ac, o, t + 0.08, { filter: 'bandpass', f0: 900, q: 0.5, attack: 0.05, decay: 1.4, gain: 0.12, pitch: P(k) }));
  },
  sp_imp_freeze: (ac, out, t, k) => {
    const t2 = t + 0.15;
    return Math.max(
      noise(ac, out, t2, { filter: 'highpass', f0: 3500, attack: 0.001, decay: 0.35, gain: 0.35, pitch: P(k) }),
      bell(ac, out, t2, { freqs: [2900, 4100, 5600], decay: 0.4, gain: 0.16, pitch: P(k) }),
      boom(ac, out, t2, { f0: 40, f1: 30, decay: 0.7, gain: 0.5, pitch: P(k) }));
  },

  // 그 밖의 사건
  whistle_start: whistle([0.45]),
  whistle_goal: whistle([0.7]),
  whistle_half: whistle([0.3, 0.3]),
  whistle_full: whistle([0.25, 0.25, 0.7]),
  count_tick: (ac, out, t, k) => tone(ac, out, t, { type: 'triangle', f0: 1000, decay: 0.06, gain: 0.3, pitch: P(k) }),
  count_zero: (ac, out, t, k) => tone(ac, out, t, { type: 'triangle', f0: 1500, hold: 0.1, decay: 0.25, gain: 0.32, pitch: P(k) }),
  buzzer: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { type: 'sawtooth', f0: 220, attack: 0.01, hold: 0.6, decay: 0.2, gain: 0.14, filter: { type: 'lowpass', f: 1500 }, pitch: P(k) }),
    tone(ac, out, t, { type: 'sawtooth', f0: 233, attack: 0.01, hold: 0.6, decay: 0.2, gain: 0.14, filter: { type: 'lowpass', f: 1500 }, pitch: P(k) })),
  swing_light: (ac, out, t, k) => whoosh(ac, out, t, { f0: 1200, f1: 2600, decay: 0.1, gain: 0.45, pitch: P(k) }),
  swing_heavy: (ac, out, t, k) => whoosh(ac, out, t, { f0: 450, f1: 1600, decay: 0.2, gain: 0.55, pitch: P(k), attack: 0.05 }),
  swing_slide: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'lowpass', f0: 1400, f1: 500, attack: 0.02, decay: 0.35, gain: 0.32, pitch: P(k) }), noise(ac, out, t, { filter: 'bandpass', f0: 3000, q: 2, attack: 0.02, decay: 0.3, gain: 0.1, pitch: P(k) })),
  whiff: (ac, out, t, k) => whoosh(ac, out, t, { f0: 2000, f1: 700, decay: 0.12, gain: 0.38, pitch: P(k) }),
  cutback: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'bandpass', f0: 1500, q: 1.5, decay: 0.1, gain: 0.22, pitch: P(k) }), tone(ac, out, t, { f0: 1800, f1: 1400, decay: 0.08, gain: 0.06, pitch: P(k) })),
  jump: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'lowpass', f0: 800, decay: 0.06, gain: 0.25, pitch: P(k) }), tone(ac, out, t, { f0: 200, f1: 300, decay: 0.06, gain: 0.15, pitch: P(k) })),
  land: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 90, f1: 50, decay: 0.08, gain: 0.38, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 1000, decay: 0.05, gain: 0.2, pitch: P(k) })),
  land_hard: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 70, f1: 40, decay: 0.18, gain: 0.5, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 1200, decay: 0.12, gain: 0.3, pitch: P(k) })),
  dodge: (ac, out, t, k) => whoosh(ac, out, t, { f0: 600, f1: 1800, decay: 0.18, gain: 0.48, pitch: P(k) }),
  spin: (ac, out, t, k) => Math.max(whoosh(ac, out, t, { f0: 500, f1: 2200, decay: 0.3, gain: 0.44, pitch: P(k), attack: 0.06 }), tone(ac, out, t, { f0: 400, f1: 800, decay: 0.2, gain: 0.08, pitch: P(k) })),
  combo_3: (ac, out, t, k) => arp(ac, out, t, { notes: [660, 880], gap: 0.05, decay: 0.15, gain: 0.2, pitch: P(k) }),
  combo_5: (ac, out, t, k) => arp(ac, out, t, { notes: [660, 880, 1100], gap: 0.05, decay: 0.25, gain: 0.2, pitch: P(k) }),
  stun_freeze: (ac, out, t, k) => Math.max(bell(ac, out, t, { freqs: [2000, 3000, 4400], decay: 0.4, gain: 0.18, pitch: P(k) }), noise(ac, out, t, { filter: 'highpass', f0: 3000, decay: 0.4, gain: 0.18, pitch: P(k) })),
  stun_shock: (ac, out, t, k) => Math.max(tone(ac, out, t, { type: 'sawtooth', f0: 120, hold: 0.25, decay: 0.2, gain: 0.12, vib: [25, 30], filter: { type: 'lowpass', f: 2200 }, pitch: P(k) }), noise(ac, out, t, { filter: 'highpass', f0: 2500, hold: 0.2, decay: 0.2, gain: 0.18, trem: [35, 0.7], pitch: P(k) })),
  stun_burn: (ac, out, t, k) => crackle(ac, out, t, { count: 12, spread: 0.5, gain: 0.25, f: 3000, pitch: P(k), seed: 5 }),
  stun_dizzy: (ac, out, t, k) => {
    let end = t;
    for (let i = 0; i < 3; i++) end = Math.max(end, tone(ac, out, t + i * 0.17, { f0: 900, f1: 700, decay: 0.15, gain: 0.16, pitch: P(k) }));
    return end;
  },
  stun_break: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'bandpass', f0: 2500, q: 1, attack: 0.001, decay: 0.12, gain: 0.35, pitch: P(k) }), bell(ac, out, t, { freqs: [1800, 2900], decay: 0.25, gain: 0.12, pitch: P(k) })),
  ki_bar: (ac, out, t, k) => tone(ac, out, t, { type: 'triangle', f0: 880, f1: 1320, decay: 0.15, gain: 0.26, pitch: P(k) }),
  ki_full: (ac, out, t, k) => arp(ac, out, t, { notes: [660, 880, 1320], gap: 0.06, decay: 0.3, gain: 0.22, pitch: P(k) }),
  ki_spend: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 1320, f1: 440, decay: 0.2, gain: 0.2, pitch: P(k) }), whoosh(ac, out, t, { f0: 2400, f1: 800, decay: 0.2, gain: 0.12, pitch: P(k) })),
  denied: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { type: 'square', f0: 220, decay: 0.07, gain: 0.12, filter: { type: 'lowpass', f: 1200 }, pitch: P(k) }),
    tone(ac, out, t + 0.09, { type: 'square', f0: 180, decay: 0.1, gain: 0.12, filter: { type: 'lowpass', f: 1200 }, pitch: P(k) })),
  cutin_in: (ac, out, t, k) => Math.max(whoosh(ac, out, t, { f0: 400, f1: 4000, decay: 0.35, gain: 0.28, pitch: P(k), attack: 0.08 }), tone(ac, out, t, { f0: 200, f1: 800, decay: 0.3, gain: 0.1, pitch: P(k) }), noise(ac, out, t + 0.3, { filter: 'bandpass', f0: 1500, attack: 0.001, decay: 0.06, gain: 0.3, pitch: P(k) })),
  cutin_ult: (ac, out, t, k) => {
    const o = bus(ac, out, 0.85);
    return Math.max(
      whoosh(ac, o, t, { f0: 300, f1: 3500, decay: 0.5, gain: 0.25, pitch: P(k), attack: 0.1 }),
      boom(ac, o, t + 0.45, { f0: 50, f1: 32, decay: 1.0, gain: 0.42, pitch: P(k) }),
      bell(ac, o, t + 0.45, { freqs: [110, 233, 371, 524], decay: 1.6, gain: 0.28, pitch: P(k) }));
  },
  // 격돌 컷인 (필살 세이브가 날아오는 필살 슛에 맞선다): 양쪽에서 휙 → 쇠 부딪침 + 낮은 붐
  cutin_clash: (ac, out, t, k) => {
    const o = bus(ac, out, 0.85);
    return Math.max(
      whoosh(ac, o, t, { f0: 300, f1: 3200, decay: 0.3, gain: 0.22, pitch: P(k), attack: 0.07 }),
      whoosh(ac, o, t + 0.06, { f0: 3600, f1: 500, decay: 0.3, gain: 0.2, pitch: P(k), attack: 0.07 }),
      bell(ac, o, t + 0.3, { freqs: [620, 1480, 2350, 3900], decay: 0.9, gain: 0.2, pitch: P(k) }),
      boom(ac, o, t + 0.3, { f0: 60, f1: 34, decay: 0.8, gain: 0.4, pitch: P(k) }),
      noise(ac, o, t + 0.3, { filter: 'highpass', f0: 2200, attack: 0.001, decay: 0.15, gain: 0.25, pitch: P(k) }));
  },
  sp_windup: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'bandpass', f0: 300, f1: 2500, q: 1.2, attack: 0.6, decay: 0.15, gain: 0.3, pitch: P(k) }), tone(ac, out, t, { f0: 100, f1: 400, attack: 0.6, decay: 0.15, gain: 0.12, pitch: P(k) })),
  summon_appear: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'lowpass', f0: 300, f1: 1500, attack: 0.4, decay: 0.15, gain: 0.3, pitch: P(k) }), bell(ac, out, t + 0.4, { freqs: [110, 262, 415], decay: 1.4, gain: 0.3, pitch: P(k) })),
  summon_act: (ac, out, t, k) => Math.max(tone(ac, out, t, { type: 'sawtooth', f0: 95, f1: 60, attack: 0.05, hold: 0.2, decay: 0.3, gain: 0.16, vib: [7, 6], filter: { type: 'lowpass', f: 700 }, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 900, attack: 0.05, decay: 0.45, gain: 0.25, pitch: P(k) })),
  summon_leave: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'lowpass', f0: 2000, f1: 200, decay: 0.6, gain: 0.25, pitch: P(k) }), tone(ac, out, t, { f0: 300, f1: 80, decay: 0.6, gain: 0.14, pitch: P(k) })),
  clash_start: (ac, out, t, k) => Math.max(boom(ac, out, t, { f0: 70, f1: 40, decay: 0.4, gain: 0.45, pitch: P(k) }), noise(ac, out, t, { filter: 'bandpass', f0: 1200, q: 0.8, decay: 0.3, gain: 0.25, pitch: P(k) }), bell(ac, out, t, { freqs: [700, 1650], decay: 0.4, gain: 0.12, pitch: P(k) })),
  clash_mash: (ac, out, t, k) => tone(ac, out, t, { type: 'square', f0: 600, decay: 0.03, gain: 0.14, filter: { type: 'lowpass', f: 2000 }, pitch: P(k) }),
  prompt_show: (ac, out, t, k) => arp(ac, out, t, { notes: [1200, 1600], gap: 0.08, decay: 0.08, gain: 0.2, type: 'sine', pitch: P(k) }),
  prompt_perfect: (ac, out, t, k) => bell(ac, out, t, { freqs: [1320, 1760, 2640], decay: 0.45, gain: 0.26, pitch: P(k) }),
  prompt_good: (ac, out, t, k) => bell(ac, out, t, { freqs: [1320, 1760], decay: 0.3, gain: 0.22, pitch: P(k) }),
  prompt_ok: (ac, out, t, k) => tone(ac, out, t, { type: 'triangle', f0: 990, decay: 0.2, gain: 0.2, pitch: P(k) }),
  prompt_miss: (ac, out, t, k) => tone(ac, out, t, { type: 'square', f0: 300, f1: 200, decay: 0.25, gain: 0.12, filter: { type: 'lowpass', f: 1000 }, pitch: P(k) }),
  duel: (ac, out, t, k) => Math.max(kickBase(ac, out, t, k, 0.1, 0.45), kickBase(ac, out, t + 0.05, k, 0.1, 0.35), bell(ac, out, t + 0.05, { freqs: [900, 2200], decay: 0.4, gain: 0.12, pitch: P(k) })),
  ent_wall: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 65, f1: 45, decay: 0.3, gain: 0.45, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 700, attack: 0.02, decay: 0.4, gain: 0.3, trem: [18, 0.4], pitch: P(k) })),
  ent_freeze: (ac, out, t, k) => Math.max(bell(ac, out, t, { freqs: [2500, 3700, 5100], decay: 0.5, gain: 0.18, pitch: P(k) }), noise(ac, out, t, { filter: 'highpass', f0: 3500, attack: 0.02, decay: 0.5, gain: 0.18, pitch: P(k) })),
  ent_shock: (ac, out, t, k) => Math.max(tone(ac, out, t, { type: 'sawtooth', f0: 800, f1: 100, decay: 0.25, gain: 0.14, filter: { type: 'lowpass', f: 3000 }, pitch: P(k) }), noise(ac, out, t, { filter: 'highpass', f0: 2000, decay: 0.2, gain: 0.25, trem: [40, 0.6], pitch: P(k) })),
  ent_break: (ac, out, t, k) => {
    let end = tone(ac, out, t, { f0: 80, f1: 45, decay: 0.25, gain: 0.4, pitch: P(k) });
    for (let i = 0; i < 4; i++) end = Math.max(end, noise(ac, out, t + i * 0.05, { filter: 'bandpass', f0: 1200 + i * 300, q: 1.5, attack: 0.001, decay: 0.07, gain: 0.26, pitch: P(k), offset: i * 0.21 }));
    return end;
  },
  hazard_warn: (ac, out, t, k) => tone(ac, out, t, { f0: 700, attack: 0.02, hold: 0.45, decay: 0.15, gain: 0.18, vib: [4, 120], pitch: P(k) }),
  hazard_meteor: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 2000, f1: 300, decay: 0.6, gain: 0.1, pitch: P(k) }), noise(ac, out, t, { filter: 'bandpass', f0: 3000, f1: 400, q: 1.5, attack: 0.1, decay: 0.5, gain: 0.2, pitch: P(k) }), boom(ac, out, t + 0.55, { f0: 55, f1: 32, decay: 0.8, gain: 0.5, pitch: P(k) })),
  hazard_vent: (ac, out, t, k) => Math.max(noise(ac, out, t, { filter: 'highpass', f0: 2000, attack: 0.05, hold: 0.5, decay: 0.4, gain: 0.25, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 150, attack: 0.05, hold: 0.5, decay: 0.5, gain: 0.4, pitch: P(k) })),
  hazard_tide: (ac, out, t, k) => noise(ac, out, t, { filter: 'lowpass', f0: 400, f1: 1500, attack: 0.5, hold: 0.2, decay: 0.7, gain: 0.4, pitch: P(k) }),
  hazard_gust: (ac, out, t, k) => noise(ac, out, t, { filter: 'bandpass', f0: 500, f1: 1400, q: 2, attack: 0.3, hold: 0.3, decay: 0.7, gain: 0.4, pitch: P(k) }),
  hazard_bumper: (ac, out, t, k) => Math.max(bell(ac, out, t, { freqs: [300, 760, 1290], decay: 0.5, gain: 0.26, pitch: P(k) }), tone(ac, out, t, { f0: 90, f1: 60, decay: 0.12, gain: 0.35, pitch: P(k) })),
  crowd_cheer: (ac, out, t, k) => Math.max(
    crowd(900, 0.6, 0.25, 0.6, 1.6, 0.45, [[180, -10], [240, 8], [300, 3]])(ac, out, t, k),
    noise(ac, out, t + 0.2, { filter: 'highpass', f0: 2500, attack: 0.2, hold: 0.4, decay: 1.0, gain: 0.12, pitch: P(k) })),
  crowd_ooh: crowd(550, 2, 0.15, 0.3, 0.7, 0.35, [[170, -6], [205, 7], [250, 0]]),
  crowd_gasp: crowd(1500, 1, 0.06, 0.1, 0.45, 0.35, null),
  crowd_boo: crowd(400, 1.5, 0.2, 0.5, 0.8, 0.3, [[120, -8], [140, 6], [160, 0]]),
  ui_move: (ac, out, t, k) => tone(ac, out, t, { f0: 880, decay: 0.04, gain: 0.18, pitch: P(k) }),
  ui_ok: (ac, out, t, k) => arp(ac, out, t, { notes: [1320, 1760], gap: 0.04, decay: 0.08, gain: 0.18, type: 'sine', pitch: P(k) }),
  ui_back: (ac, out, t, k) => tone(ac, out, t, { f0: 660, f1: 440, decay: 0.1, gain: 0.18, pitch: P(k) }),
  ui_start: (ac, out, t, k) => arp(ac, out, t, { notes: [660, 990, 1320], gap: 0.07, decay: 0.25, gain: 0.2, pitch: P(k) }),
  ui_error: (ac, out, t, k) => tone(ac, out, t, { type: 'square', f0: 200, decay: 0.15, gain: 0.12, filter: { type: 'lowpass', f: 900 }, pitch: P(k) }),
  ui_switch: (ac, out, t, k) => arp(ac, out, t, { notes: [1100, 1650], gap: 0.03, decay: 0.05, gain: 0.16, pitch: P(k) }),
  // 덤: 홈 경기장의 골 나팔
  goal_horn: (ac, out, t, k) => {
    let end = t;
    for (const f of [233, 294, 349]) end = Math.max(end, tone(ac, out, t, { type: 'sawtooth', f0: f, attack: 0.05, hold: 0.8, decay: 0.4, gain: 0.1, filter: { type: 'lowpass', f: 1400 }, pitch: P(k) }));
    return end;
  },
};

for (const el of ELEMENTS) {
  RECIPES['sp_launch_' + el] = spLaunch(el);
  RECIPES['sp_hit_' + el] = spHit(el);
}
for (const sf of SURFACES) {
  RECIPES['bounce_' + sf] = bounceOf(sf);
  RECIPES['step_' + sf] = stepOf(sf);
}

/** 13.6절의 표 전체 (원소 · 표면을 풀어서) + 덤 */
export const SFX_NAMES = Object.freeze(Object.keys(RECIPES).sort());

/** 조리법 하나를 out 에 t 부터 낸다 → 끝 시각, 모르는 이름이면 −1 */
export function renderSfx(ac, out, name, t, k) {
  const r = RECIPES[name];
  if (!r) return -1;
  return r(ac, out, t, k || { pitch: 1 });
}

/**
 * 조리법 하나를 OfflineAudioContext 로 그려 잰다 (16.2절 audiolab 의 잣대: NaN · 무음(최대 < 0.001) · 넘침(최대 > 1.0)).
 * → { name, end, peak, rms, nan, ok }.  seconds 가 null 이면 소리 끝까지 그린다.
 */
export async function analyzeSfx(name, { seconds = 0.5, sampleRate = 44100, pitch = 1 } = {}) {
  const Offline = globalThis.OfflineAudioContext;
  const probe = new Offline(1, 128, sampleRate);
  const len = seconds ?? Math.max(0.1, renderSfx(probe, probe.destination, name, 0, { pitch }) + 0.05);
  const ac = new Offline(1, Math.ceil(len * sampleRate), sampleRate);
  const end = renderSfx(ac, ac.destination, name, 0, { pitch });
  const d = (await ac.startRendering()).getChannelData(0);
  let peak = 0;
  let sum = 0;
  let nan = 0;
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    if (!Number.isFinite(v)) { nan++; continue; }
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sum += v * v;
  }
  return { name, end, peak, rms: Math.sqrt(sum / d.length), nan, ok: end > 0 && nan === 0 && peak >= 0.001 && peak <= 1 };
}
