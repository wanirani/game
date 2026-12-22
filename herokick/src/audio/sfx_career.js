// src/audio/sfx_career.js — 도전 모드 화면의 소리 다섯: 펜 획 · 도장 · 종이 · 레벨 · 등장. 담당 audio.
// audio/index.js 가 처음 불릴 때 들인다. 타이틀까지의 길에는 없다 (17.4절).

import { RECIPES, P } from './sfx.js';
import { noise, tone, arp } from './synth.js';

Object.assign(RECIPES, {
  ui_pen: (ac, out, t, k) => noise(ac, out, t, { filter: 'bandpass', f0: 3200, f1: 2400, q: 2.5, attack: 0.02, hold: 0.05, decay: 0.09, gain: 0.12, pitch: P(k) }),
  ui_stamp: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 130, f1: 55, decay: 0.16, gain: 0.55, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 900, attack: 0.001, decay: 0.07, gain: 0.4, pitch: P(k) })),
  ui_paper: (ac, out, t, k) => noise(ac, out, t, { filter: 'highpass', f0: 2200, f1: 4200, attack: 0.05, hold: 0.04, decay: 0.16, gain: 0.16, pitch: P(k) }),
  ui_levelup: (ac, out, t, k) => arp(ac, out, t, { notes: [784, 988, 1175, 1568], gap: 0.06, decay: 0.3, gain: 0.2, pitch: P(k) }),
  ui_reveal: (ac, out, t, k) => arp(ac, out, t, { notes: [587, 880], gap: 0.05, decay: 0.16, gain: 0.18, pitch: P(k) }),
});
