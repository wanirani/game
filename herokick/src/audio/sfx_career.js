// src/audio/sfx_career.js — 메뉴의 칼날과 도전 모드 화면의 소리: 칼날 · 펜 획 · 도장 · 종이 · 레벨 · 등장. 담당 audio.
//# allFunctionsCalledOnLoad
// audio/index.js 가 처음 불릴 때 들인다. 타이틀까지의 길에는 없다 (17.4절).

import { RECIPES, P } from './sfx.js';
import { noise, tone, arp, whoosh } from './synth.js';

Object.assign(RECIPES, {
  // 화면이 바뀔 때의 칼날: 가르는 바람 → 맞물리는 '척'(0.085초 뒤, 칼날이 다 덮는 때)
  ui_blade: (ac, out, t, k) => Math.max(
    whoosh(ac, out, t, { f0: 600, f1: 3200, attack: 0.02, decay: 0.12, gain: 0.2, pitch: P(k) }),
    noise(ac, out, t + 0.085, { filter: 'highpass', f0: 2600, attack: 0.001, decay: 0.03, gain: 0.12, pitch: P(k) }),
    tone(ac, out, t + 0.09, { f0: 150, f1: 65, decay: 0.09, gain: 0.24, pitch: P(k) })),
  ui_pen: (ac, out, t, k) => noise(ac, out, t, { filter: 'bandpass', f0: 3200, f1: 2400, q: 2.5, attack: 0.02, hold: 0.05, decay: 0.09, gain: 0.12, pitch: P(k) }),
  ui_stamp: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 130, f1: 55, decay: 0.16, gain: 0.55, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 900, attack: 0.001, decay: 0.07, gain: 0.4, pitch: P(k) })),
  ui_paper: (ac, out, t, k) => noise(ac, out, t, { filter: 'highpass', f0: 2200, f1: 4200, attack: 0.05, hold: 0.04, decay: 0.16, gain: 0.16, pitch: P(k) }),
  ui_levelup: (ac, out, t, k) => arp(ac, out, t, { notes: [784, 988, 1175, 1568], gap: 0.06, decay: 0.3, gain: 0.2, pitch: P(k) }),
  ui_reveal: (ac, out, t, k) => arp(ac, out, t, { notes: [587, 880], gap: 0.05, decay: 0.16, gain: 0.18, pitch: P(k) }),
  // 미션 (bus 'ui:sfx' 의 이름). 경기를 한 번 읽은 뒤에는 녹음(audio/sfx/mission.*.mp3)이 이긴다
  'mission.done': (ac, out, t, k) => Math.max(arp(ac, out, t, { notes: [784, 988, 1319], gap: 0.09, decay: 0.26, gain: 0.2, pitch: P(k) }), noise(ac, out, t + 0.18, { filter: 'bandpass', f0: 1500, q: 1, attack: 0.001, decay: 0.07, gain: 0.12, pitch: P(k) })),
  'mission.special': (ac, out, t, k) => Math.max(
    tone(ac, out, t, { f0: 150, f1: 90, decay: 0.2, gain: 0.35, pitch: P(k) }),
    arp(ac, out, t + 0.1, { notes: [523, 659, 784, 1047], gap: 0.08, decay: 0.3, gain: 0.18, pitch: P(k) }),
    arp(ac, out, t + 0.5, { notes: [1047, 1319, 1568], gap: 0.02, decay: 0.9, gain: 0.14, pitch: P(k) })),
});
