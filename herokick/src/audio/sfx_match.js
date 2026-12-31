// src/audio/sfx_match.js — 경기의 조리법: 세 겹 타격음과 새 소리 (FEEL_SPEC 1.4절 · F-04 · F-06 · F-08 · F-09 · F-10 · F-14 · F-31). 담당 audio.
//# allFunctionsCalledOnLoad
// 경기를 받을 때(AudioSys.load) 한 번 받아 sfx.js 의 RECIPES 에 건다 — 타이틀까지의 길에는 없다 (17.4절).
// 이름은 sfx.js 의 MATCH_SFX 와 같아야 한다 (audio_smoke 가 맞춰 본다).

import { tone, noise, bell, crackle, boom, whoosh, arp } from './synth.js';
import { layered } from './layers.js';
import { installMatchSfx, crowd, P } from './sfx.js';

// ── 세 겹 타격음 (FEEL_SPEC 1.4절 · F-06) ─────────────────────────────────────
// click = 2–8 kHz 잡음 5–10 ms, body = 50–250 Hz 30–150 ms(ms 뒤 −30 dB), tail = 300 ms 에도 들리는 바람 · 먼지.
// 숫자는 1.4절 조리표의 값. 세기(k.power)는 synth.layered 가 바디 주파수 · 길이로 바꾼다.
const ck = (f, ms, gain, q = 0.7, type = 'bandpass') => ({ f, ms, gain, q, type });
const bd = (f, ms, gain, more) => ({ f, ms, gain, at: 0.004, attack: 0.008, ...more });   // 날이 먼저, 몸통은 4 ms 뒤에 부푼다
const tl = (f0, f1, sec, gain, more) => ({ f0, f1, sec, gain, q: 0.8, ...more });

export const LAYERS = {
  // 패스 4종 + 굳센 땅볼 (F-14)
  pass_ground: { click: ck(2600, 5, 0.34), body: bd(220, 50, 0.44) },
  pass_firm: { click: ck(2800, 6, 0.42), body: bd(175, 65, 0.48), tail: tl(700, 1000, 0.1, 0.04) },
  pass_through: { click: ck(2600, 5, 0.34), body: bd(200, 50, 0.44), tail: tl(2200, 900, 0.25, 0.13, { rise: 0.015, q: 1.2 }) },
  pass_lob: { click: ck(2400, 6, 0.36), body: bd(160, 70, 0.5), tail: tl(800, 1500, 0.3, 0.1) },
  pass_cross: { click: ck(3000, 7, 0.46), body: bd(130, 90, 0.52), tail: tl(700, 1600, 0.4, 0.13) },
  kick_clear: { click: ck(2200, 8, 0.44, 0.6), body: bd(140, 90, 0.52), tail: tl(600, 1000, 0.2, 0.09) },
  chip: { click: ck(2400, 5, 0.16), body: bd(200, 60, 0.4, { type: 'triangle' }), tail: tl(1200, 1800, 0.2, 0.05) },
  // 슛 5단계 (F-03)
  shot_tap: { click: ck(3400, 8, 0.55), body: bd(160, 70, 0.5), tail: tl(900, 1300, 0.15, 0.09) },
  shot_half: { click: ck(3600, 9, 0.7), body: bd(120, 100, 0.55), tail: tl(800, 1500, 0.3, 0.22) },
  shot_full: { click: ck(3800, 9, 0.8), body: bd(90, 130, 0.6), tail: tl(700, 1700, 0.45, 0.24) },
  shot_over: { click: ck(2800, 18, 0.7, 1.6), body: bd(100, 110, 0.55, { drop: 0.96 }), tail: tl(500, 2600, 0.35, 0.22, { q: 1.5 }) },
  kick_perfect: { click: ck(4200, 9, 0.8), body: bd(70, 150, 0.6, { drop: 0.85 }), sub: bd(140, 80, 0.2), ring: { freqs: [2400, 4800], sec: 0.35, gain: 0.1 }, tail: tl(700, 2000, 0.6, 0.22) },
  // 공중볼 (F-13)
  kick_volley: { click: ck(5000, 7, 0.85, 0.6), body: bd(85, 120, 0.58), tail: tl(800, 1800, 0.4, 0.22) },
  kick_overhead: { click: ck(5200, 8, 0.9, 0.6), body: bd(80, 150, 0.6), sub: bd(160, 60, 0.18), air: tl(3200, 800, 0.09, 0.2, { rise: 0.01, q: 1.4 }), tail: tl(700, 1900, 0.6, 0.24) },
  head: { click: ck(2000, 5, 0.24, 0.6), body: bd(250, 60, 0.42, { type: 'triangle' }) },
  head_shot: { click: ck(2400, 9, 0.6, 0.6), body: bd(90, 120, 0.55), tail: tl(600, 1200, 0.32, 0.28) },
  trap: { click: ck(2000, 4, 0.16), body: bd(300, 40, 0.3) },
  touch: { click: ck(2600, 4, 0.14), body: bd(300, 25, 0.24) },
  loose_pop: { click: ck(2200, 5, 0.26), body: bd(170, 45, 0.4) },
  // 빼앗기 · 태클 · 몸 (F-15 · F-16)
  steal_light: { click: ck(3200, 6, 0.55, 1.2), body: bd(180, 40, 0.3), tone: { f0: 500, f1: 1100, sec: 0.15, gain: 0.08 } },
  steal: { click: ck(3200, 8, 0.75, 1.0), body: bd(120, 95, 0.62), air: tl(3400, 1400, 0.07, 0.16, { rise: 0.008, q: 1.2 }), tone: { f0: 500, f1: 1500, sec: 0.25, gain: 0.035 }, tail: tl(900, 2200, 0.3, 0.2) },
  tackle_clean: { click: ck(3000, 10, 0.8, 0.5), body: bd(100, 110, 0.56), air: tl(2600, 900, 0.12, 0.26, { rise: 0.01, q: 0.9 }), tail: tl(520, 320, 0.32, 0.4, { type: 'lowpass', q: 0.7 }) },
  block_thud: { click: ck(2200, 9, 0.6, 0.6), body: bd(110, 110, 0.58), tail: tl(500, 900, 0.32, 0.3) },
  // 몸을 뚫고 나간 퍼펙트 슛: 가죽이 몸을 치는 묵직한 '퍽' + 아래로 꺼지는 북 + 그대로 지나가는 바람
  shot_through: { click: ck(2300, 11, 0.8, 0.55), body: bd(58, 190, 0.66, { drop: 0.86, from: 1.35 }), sub: bd(116, 90, 0.34), air: tl(2800, 1200, 0.08, 0.26, { rise: 0.006, at: 0.012 }), tail: tl(420, 1500, 0.5, 0.34) },
  gk_block: { click: ck(2300, 10, 0.6, 0.5), body: bd(100, 120, 0.6), tail: tl(450, 800, 0.32, 0.36) },
  catch_thump: { click: ck(2600, 10, 0.65, 0.8), body: bd(110, 120, 0.55), tail: tl(600, 1000, 0.35, 0.2) },
  parry_slap: { click: ck(2100, 9, 0.85, 0.5), body: bd(100, 100, 0.5), ring: { freqs: [1500], sec: 0.05, gain: 0.12, type: 'triangle' }, tail: tl(1500, 700, 0.4, 0.22, { q: 1.1 }) },
  smother: { click: ck(2000, 8, 0.36, 0.6), body: bd(95, 130, 0.5), tail: tl(600, 400, 0.22, 0.2, { type: 'lowpass' }) },
  post_clang: { click: ck(2500, 6, 0.6, 0.7, 'highpass'), body: bd(110, 170, 0.62, { drop: 0.95, from: 1.3 }), ring: { freqs: [1200, 2600, 3900], sec: 0.9, gain: 0.15 } },
  net_swish: { click: ck(3600, 8, 0.4, 0.5), body: bd(80, 100, 0.36, { drop: 0.9 }), tail: tl(3200, 2200, 0.35, 0.34, { rise: 0.012, q: 0.5 }) },
  // 타격 (F-17)
  hit_light: { click: ck(4500, 7, 0.65), body: bd(200, 50, 0.4), tail: tl(1200, 900, 0.1, 0.06) },
  hit_mid: { click: ck(2600, 9, 0.62, 0.6), body: bd(150, 70, 0.52), tail: tl(700, 1100, 0.15, 0.1) },
  hit_heavy: { click: ck(2600, 10, 0.75, 0.6), body: bd(62, 150, 0.6, { drop: 0.92 }), sub: bd(124, 70, 0.3), air: tl(3000, 2400, 0.03, 0.3, { rise: 0.004, at: 0.012 }), tail: tl(500, 900, 0.4, 0.3) },
  hit_counter: { click: ck(2800, 10, 0.8, 0.6), body: bd(60, 180, 0.6, { drop: 0.93 }), sub: bd(120, 80, 0.3), ring: { freqs: [1200, 2520], sec: 0.5, gain: 0.13 }, tail: tl(500, 1000, 0.6, 0.22) },
  body_fall: { click: ck(1800, 10, 0.3, 0.6), body: bd(70, 160, 0.5, { drop: 0.9 }), tail: tl(700, 400, 0.25, 0.22, { type: 'lowpass' }) },
  // 몸싸움: 어깨가 부딪고 옷이 당겨진다 (calls.js)
  shoulder: { click: ck(1700, 9, 0.4, 0.6), body: bd(140, 80, 0.44), tail: tl(700, 500, 0.12, 0.12, { type: 'lowpass' }) },
  shirt: { tail: tl(2600, 1500, 0.12, 0.12, { rise: 0.03, q: 0.8 }) },
  getup: { tail: tl(600, 1800, 0.14, 0.24, { rise: 0.05, q: 1.3 }), click: { ...ck(2200, 6, 0.3), at: 0.13 }, body: { ...bd(110, 50, 0.36), at: 0.13 } },
  // 키보드 진동 대신 (F-28): 50 Hz 낮은 층
  sub_thump: { body: bd(54, 120, 0.5, { drop: 0.93, from: 1.2 }) },
};
const cooked = (spec) => (ac, out, t, k) => layered(ac, out, t, spec, k);
const GOAL_NET = { click: ck(3600, 9, 0.6, 0.5), body: bd(96, 120, 0.3, { drop: 0.9 }), tail: tl(3200, 2000, 0.4, 0.3, { rise: 0.012, q: 0.5 }) };
const NEAR_WHOOSH = { tail: tl(2600, 600, 0.3, 0.5, { rise: 0.07, q: 1.4 }) };
const GK_DIVE = { tail: tl(2000, 600, 0.25, 0.4, { rise: 0.04, q: 1.2 }) };
const CHING = { ring: { freqs: [2400, 4800], sec: 0.12, gain: 0.2 }, click: ck(5200, 4, 0.14) };

const R = {};
for (const n of Object.keys(LAYERS)) R[n] = cooked(LAYERS[n]);

// 옛 이름 (에셋 목록 · 다른 모듈이 부르는 이름은 그대로 둔다)
R.kick_soft = R.pass_ground;
R.kick_hard = R.shot_half;

Object.assign(R, {
  // 골: 그물 촥 + 낮은 붐 (62 → 40 Hz) + 날
  goal_net: (ac, out, t, k) => Math.max(
    layered(ac, out, t, GOAL_NET, k),
    boom(ac, out, t + 0.004, { f0: 62, f1: 40, decay: 0.7, gain: 0.46, pitch: P(k) })),
  duel: (ac, out, t, k) => Math.max(layered(ac, out, t, LAYERS.shot_half, k), layered(ac, out, t + 0.05, LAYERS.shot_tap, k), bell(ac, out, t + 0.05, { freqs: [900, 2200], decay: 0.4, gain: 0.12, pitch: P(k) })),
  // 아까운 슛: 골대 옆을 스치는 바람 (F-09)
  near_whoosh: (ac, out, t, k) => Math.max(
    layered(ac, out, t, NEAR_WHOOSH, k),
    tone(ac, out, t, { f0: 420, f1: 180, attack: 0.04, decay: 0.3, gain: 0.07, pitch: P(k) })),
  // 골키퍼 다이브: 2 kHz → 600 Hz 로 떨어지는 휙 (F-08)
  gk_dive: (ac, out, t, k) => layered(ac, out, t, GK_DIVE, k),
  // 감아차기의 휘파람 (1.2 → 2 kHz 띠 잡음 .4초) · 무회전의 9 Hz 펄럭임 (F-31)
  curve_whistle: (ac, out, t, k) => Math.max(
    noise(ac, out, t, { filter: 'bandpass', f0: 1200, f1: 2000, q: 9, attack: 0.06, hold: 0.2, decay: 0.2, gain: 0.5, pitch: P(k) }),
    tone(ac, out, t, { f0: 1200, f1: 2000, glide: 0.4, attack: 0.06, hold: 0.2, decay: 0.15, gain: 0.03, pitch: P(k) })),
  knuckle_flutter: (ac, out, t, k) => noise(ac, out, t, { filter: 'bandpass', f0: 700, f1: 900, q: 1.2, attack: 0.03, hold: 0.35, decay: 0.2, gain: 0.3, trem: [9, 0.9], pitch: P(k) }),
  // 슛 게이지 (F-04): 차오르는 음 220 → 440 Hz · 금빛 구간 '칭' 2.4 + 4.8 kHz · 넘침 경고 110 Hz 네모 8 Hz · 취소
  charge_start: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { f0: 220, f1: 440, glide: 0.8, attack: 0.03, hold: 0.74, decay: 0.08, gain: 0.1, pitch: P(k) }),
    tone(ac, out, t, { type: 'sawtooth', f0: 220, f1: 440, glide: 0.8, attack: 0.03, hold: 0.74, decay: 0.08, gain: 0.025, filter: { type: 'lowpass', f: 1800 }, pitch: P(k) })),
  charge_ching: (ac, out, t, k) => layered(ac, out, t, CHING, k),
  charge_over: (ac, out, t, k) => tone(ac, out, t, { type: 'square', f0: 110, attack: 0.005, hold: 0.22, decay: 0.05, gain: 0.12, trem: [8, 0.9], filter: { type: 'lowpass', f: 900 }, pitch: P(k) }),
  charge_auto: (ac, out, t, k) => tone(ac, out, t, { type: 'square', f0: 150, f1: 90, decay: 0.08, gain: 0.1, filter: { type: 'lowpass', f: 1000 }, pitch: P(k) }),
  charge_cancel: (ac, out, t, k) => tone(ac, out, t, { f0: 440, f1: 200, decay: 0.1, gain: 0.1, pitch: P(k) }),
  // 테두리 예고 (F-09): 숨을 들이쉬는 듯한 짧은 오름
  edge_riser: (ac, out, t, k) => Math.max(
    noise(ac, out, t, { filter: 'bandpass', f0: 500, f1: 3200, q: 2.5, attack: 0.18, decay: 0.05, gain: 0.3, pitch: P(k) }),
    tone(ac, out, t, { f0: 300, f1: 900, glide: 0.2, attack: 0.18, decay: 0.05, gain: 0.05, pitch: P(k) })),
  // 필살 슛의 비행: 만날 때까지 조금씩 차오르는 바람과 낮은 음. 길이(k.sec)는 사건 flight{start} 의 ticks 가 정한다 (matchfx.js _watchFlight 가 만나기 앞에서 끊는다)
  sp_rise: (ac, out, t, k) => {
    const S = k && k.sec > 0 ? k.sec : 1.5;
    return Math.max(
      noise(ac, out, t, { filter: 'bandpass', f0: 240, f1: 2400, q: 1.5, attack: S * 0.88, decay: 0.12, gain: 0.3, pitch: P(k) }),
      tone(ac, out, t, { type: 'sawtooth', f0: 82, f1: 330, glide: S, attack: S * 0.7, hold: S * 0.28, decay: 0.08, gain: 0.06, filter: { type: 'lowpass', f: 1200 }, pitch: P(k) }),
      tone(ac, out, t, { type: 'triangle', f0: 165, f1: 660, glide: S, attack: S * 0.8, hold: S * 0.18, decay: 0.08, gain: 0.07, pitch: P(k) }));
  },
  // 패스 겨냥 틱 (F-14) · 원투 (F-20) · 제침 (F-21)
  pass_aim: (ac, out, t, k) => tone(ac, out, t, { type: 'triangle', f0: 1760, decay: 0.03, gain: 0.12, pitch: P(k) }),
  one_two: (ac, out, t, k) => arp(ac, out, t, { notes: [990, 1485], gap: 0.07, decay: 0.12, gain: 0.16, pitch: P(k) }),
  beat: (ac, out, t, k) => Math.max(
    whoosh(ac, out, t, { f0: 900, f1: 3000, decay: 0.14, gain: 0.3, pitch: P(k) }),
    tone(ac, out, t + 0.09, { type: 'triangle', f0: 1320, f1: 1980, decay: 0.12, gain: 0.12, pitch: P(k) })),
  // 필살기의 결과 (PLAY3 2.8): 성공은 오르는 네 음 + 종, 실패는 처지는 두 음. 특수 세이브는 금관처럼 굵은 두 음
  sp_win: (ac, out, t, k) => Math.max(
    boom(ac, out, t, { f0: 92, f1: 60, decay: 0.24, gain: 0.3, pitch: P(k) }),
    arp(ac, out, t, { notes: [523, 659, 784, 1047], gap: 0.055, decay: 0.2, gain: 0.2, type: 'triangle', pitch: P(k) }),
    bell(ac, out, t + 0.165, { freqs: [1047, 2094, 3140], decay: 0.5, gain: 0.15, pitch: P(k) })),
  sp_save: (ac, out, t, k) => Math.max(
    boom(ac, out, t, { f0: 80, f1: 46, decay: 0.34, gain: 0.36, pitch: P(k) }),
    tone(ac, out, t, { type: 'sawtooth', f0: 392, attack: 0.01, hold: 0.06, decay: 0.08, gain: 0.09, filter: { type: 'lowpass', f: 2200 }, pitch: P(k) }),
    tone(ac, out, t + 0.12, { type: 'sawtooth', f0: 587, attack: 0.01, hold: 0.16, decay: 0.26, gain: 0.11, filter: { type: 'lowpass', f: 2600 }, pitch: P(k) }),
    bell(ac, out, t + 0.12, { freqs: [1174, 2350], decay: 0.55, gain: 0.13, pitch: P(k) })),
  sp_lose: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { type: 'triangle', f0: 330, f1: 294, glide: 0.12, decay: 0.16, gain: 0.17, pitch: P(k) }),
    tone(ac, out, t + 0.13, { type: 'triangle', f0: 247, f1: 165, glide: 0.3, attack: 0.01, decay: 0.36, gain: 0.18, pitch: P(k) }),
    noise(ac, out, t + 0.13, { filter: 'lowpass', f0: 600, f1: 200, attack: 0.02, decay: 0.3, gain: 0.1, pitch: P(k) })),
  // 수비 필살기의 예고 (PLAY3 2.8): 바닥 무늬가 그려지는 .25초 동안 빨라지는 북
  sp_tell: (ac, out, t, k) => {
    let end = t;
    for (const [at, g] of [[0, 0.16], [0.11, 0.21], [0.19, 0.27]]) end = Math.max(end, tone(ac, out, t + at, { f0: 150 + at * 260, f1: 82, glide: 0.08, attack: 0.002, decay: 0.11, gain: g, pitch: P(k) }), noise(ac, out, t + at, { filter: 'bandpass', f0: 1900, q: 1, attack: 0.001, decay: 0.03, gain: g * 0.5, pitch: P(k) }));
    return end;
  },
  // 공을 따냈다 (PLAY3 2.2): 슬라이딩 · 서서 뺏기 · 어깨 싸움. 내 것일 때만 덧댄다. 낮게 받치는 북 위로 두 음이 뛰어오른다
  tackle_win: (ac, out, t, k) => Math.max(
    boom(ac, out, t, { f0: 128, f1: 74, decay: 0.12, gain: 0.26, pitch: P(k) }),
    arp(ac, out, t, { notes: [784, 1175], gap: 0.055, decay: 0.17, gain: 0.2, type: 'triangle', pitch: P(k) }),
    bell(ac, out, t + 0.055, { freqs: [2350, 3525], decay: 0.2, gain: 0.07, pitch: P(k) })),
  // 크로스가 떨어진다 (PLAY3 2.5): 닿기 .4초 앞부터 내려오며 커지는 바람
  cross_drop: (ac, out, t, k) => Math.max(
    noise(ac, out, t, { filter: 'bandpass', f0: 3000, f1: 850, q: 2.2, attack: 0.32, decay: 0.1, gain: 0.52, pitch: P(k) }),
    tone(ac, out, t, { type: 'sine', f0: 1250, f1: 620, glide: 0.38, attack: 0.3, decay: 0.1, gain: 0.09, pitch: P(k) })),
  // 머리에 맞힐 때다: 헤딩 고리가 금색이 되는 순간의 짧은 두 음
  head_now: (ac, out, t, k) => arp(ac, out, t, { notes: [1175, 1760], gap: 0.03, decay: 0.1, gain: 0.25, type: 'triangle', pitch: P(k) }),
  // 필살 세이브의 때 (PLAY3 2.8): 일정한 간격의 북 둘 뒤에 밝은 한 번 — 세 번째 박에 누른다
  save_beat: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { f0: 210, f1: 96, glide: 0.06, attack: 0.002, decay: 0.1, gain: 0.3, pitch: P(k) }),
    noise(ac, out, t, { filter: 'bandpass', f0: 1500, q: 1.2, attack: 0.001, decay: 0.025, gain: 0.12, pitch: P(k) })),
  save_now: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { f0: 260, f1: 130, glide: 0.06, attack: 0.002, decay: 0.13, gain: 0.26, pitch: P(k) }),
    bell(ac, out, t, { freqs: [1568, 2352], decay: 0.16, gain: 0.19, pitch: P(k) })),
  // 정지 중 누름의 딸깍 (F-37): −24 dB · 30 ms
  ui_freeze_tick: (ac, out, t, k) => tone(ac, out, t, { type: 'triangle', f0: 1500, attack: 0.001, decay: 0.03, gain: 0.063, pitch: P(k) }),
  // 관중의 두 단계 반응 (F-10)
  crowd_swell: crowd(620, 1.6, 0.22, 0.12, 0.35, 0.3, [[175, -5], [215, 6]]),                   // 기대: 부푸는 "오…"
  crowd_wow: crowd(1250, 1.4, 0.04, 0.16, 0.4, 0.4, [[230, -6], [290, 7], [350, 0]]),            // "와!"
  crowd_oh: crowd(780, 2.2, 0.03, 0.08, 0.3, 0.36, [[190, -4], [240, 5]]),                        // "오!"
  crowd_aah: (ac, out, t, k) => Math.max(                                                         // 탄식 "아아~" 1.2초 (내려간다)
    noise(ac, out, t, { filter: 'bandpass', f0: 1050, f1: 560, q: 1.6, attack: 0.08, hold: 0.35, decay: 0.8, gain: 0.36, pitch: P(k) }),
    tone(ac, out, t, { type: 'sawtooth', f0: 250, f1: 170, glide: 1.1, attack: 0.08, hold: 0.35, decay: 0.8, gain: 0.05, vib: [4.5, 5], filter: { type: 'bandpass', f: 900, q: 2 }, pitch: P(k) }),
    tone(ac, out, t, { type: 'sawtooth', f0: 200, f1: 140, glide: 1.1, attack: 0.08, hold: 0.35, decay: 0.8, gain: 0.05, vib: [4.1, 5], detune: 7, filter: { type: 'bandpass', f: 800, q: 2 }, pitch: P(k) })),
  crowd_uh: (ac, out, t, k) => Math.max(                                                          // 빗나감 "어~" .5초
    noise(ac, out, t, { filter: 'bandpass', f0: 700, f1: 480, q: 1.8, attack: 0.05, hold: 0.12, decay: 0.35, gain: 0.28, pitch: P(k) }),
    tone(ac, out, t, { type: 'sawtooth', f0: 190, f1: 150, glide: 0.5, attack: 0.05, hold: 0.12, decay: 0.35, gain: 0.04, vib: [4.5, 5], filter: { type: 'bandpass', f: 650, q: 2 }, pitch: P(k) })),
  crowd_applause: (ac, out, t, k) => Math.max(                                                    // 박수 1.2초
    crackle(ac, out, t, { count: 46, spread: 1.1, gain: 0.16, f: 1900, pitch: P(k), seed: 21 }),
    crackle(ac, out, t + 0.03, { count: 40, spread: 1.1, gain: 0.13, f: 2700, pitch: P(k), seed: 22 }),
    noise(ac, out, t, { filter: 'bandpass', f0: 2200, q: 0.6, attack: 0.1, hold: 0.6, decay: 0.6, gain: 0.07, pitch: P(k) })),
  crowd_murmur: (ac, out, t, k) => noise(ac, out, t, { filter: 'bandpass', f0: 420, f1: 520, q: 1.1, attack: 0.25, hold: 0.25, decay: 0.5, gain: 0.26, trem: [5.5, 0.35], pitch: P(k) }),
  // 관중이 없는 경기장의 대신 소리: 달 = 무전 환호 + 세 음 삐, 화산 = 먼 분화, 사막 = 북 + 먼 외침
  crowd_radio: (ac, out, t, k) => Math.max(
    noise(ac, out, t, { filter: 'bandpass', f0: 1900, q: 5, attack: 0.03, hold: 0.3, decay: 0.3, gain: 0.3, trem: [27, 0.6], pitch: P(k) }),
    arp(ac, out, t + 0.05, { notes: [1320, 1650, 1980], gap: 0.09, decay: 0.09, gain: 0.1, type: 'sine', pitch: P(k) })),
  crowd_rumble: (ac, out, t, k) => Math.max(
    boom(ac, out, t, { f0: 58, f1: 34, decay: 1.2, gain: 0.4, pitch: P(k) }),
    noise(ac, out, t, { filter: 'lowpass', f0: 420, f1: 160, attack: 0.05, decay: 1.2, gain: 0.3, trem: [11, 0.4], pitch: P(k) })),
  crowd_drums: (ac, out, t, k) => {
    let end = t;
    for (let i = 0; i < 4; i++) {
      end = Math.max(end, tone(ac, out, t + i * 0.13, { f0: i === 3 ? 120 : 98, f1: 62, glide: 0.15, decay: 0.3, gain: i === 3 ? 0.36 : 0.26, pitch: P(k) }),
        noise(ac, out, t + i * 0.13, { filter: 'lowpass', f0: 700, attack: 0.001, decay: 0.05, gain: 0.1, pitch: P(k) }));
    }
    return end;
  },
  crowd_shout: (ac, out, t, k) => Math.max(
    tone(ac, out, t, { type: 'sawtooth', f0: 210, f1: 260, glide: 0.25, attack: 0.05, hold: 0.2, decay: 0.35, gain: 0.07, vib: [5, 6], filter: { type: 'bandpass', f: 1000, q: 2.5 }, pitch: P(k) }),
    noise(ac, out, t, { filter: 'bandpass', f0: 900, q: 3, attack: 0.05, hold: 0.2, decay: 0.35, gain: 0.1, pitch: P(k) })),
});

installMatchSfx(layered, R);

/** 이 묶음이 건 이름들 */
export const MATCH_RECIPE_NAMES = Object.freeze(Object.keys(R).sort());
