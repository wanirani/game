// src/audio/music.js — 음악: 파일이 있으면 파일, 없으면 합성 순서기 (ARCHITECTURE 13.1 · 13.6절). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 순서기: 다섯 음 음계의 16마디 순환. 곡은 모두 아래 TRACKS 의 데이터다(빠르기 · 음계 · 화음 진행 · 북 · 선율의 리듬).
//   menu 느리게 · match_a…d 는 빠르기와 음색만 다르게 · golden 긴장(골든골) · victory · defeat 는 4마디 한 번 뒤 next 로.
//   선율은 곡의 씨앗으로 정해지는 걸음(같은 곡은 언제나 같은 선율)이고, 강박에서는 화음의 음에 내려앉는다.
// 세기(intensity 0…1): 높을수록 16분 하이햇 · 아르페지오 · 심벌 · 채움이 붙는다. 빠르기 배율(tempo)은 마디를 넘으며 천천히 따라간다.
// 파일: audio/music/<id>.mp3 가 에셋 목록에 있으면 그것을 순환해 튼다(victory · defeat 는 한 번). 오는 동안은 합성이 울리다 넘겨준다 (files.js).
// 계약과 다름: golden 은 13.1절의 음악 id 목록 밖의 덧붙인 곡이다 (골든골 긴장). 파일이 없고 지금 곡이 파일이면 그 파일을 빠르게(×1.08) 튼다.
// 같은 scheduleStep 을 실시간(MusicPlayer)과 오프라인(renderMusic — audiolab 의 검사)이 같이 쓴다.

import { tone, noise, bell } from './synth.js';

export const SCALES = Object.freeze({
  gung: [0, 2, 4, 7, 9],        // 궁조 — 밝은 장조 다섯 음
  ujo: [0, 2, 5, 7, 9],         // 우조 계열 — 느긋함
  gyemyeon: [0, 3, 5, 7, 10],   // 계면조 계열 — 단조 다섯 음 (열혈 · 긴장)
  in: [0, 1, 5, 7, 8],          // 반음이 든 다섯 음 — 신비
});

const STEPS = 16;                  // 한 마디의 16분 음표
export const TRACK_LEVEL = 0.72;          // 곡 하나의 출력 크기 (오프라인 검사의 꼭짓점이 1.0 아래가 되게)
const LOOKAHEAD = 0.3;             // 초 — 이만큼 앞까지 미리 예약한다 (느린 기기의 타이머에도 끊기지 않게)
const PUMP_MS = 40;
const ONE_SHOT_TAIL = 2.2;         // 한 번 도는 곡이 끝난 뒤 울림이 사라질 때까지

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// ── 곡 데이터 ────────────────────────────────────────────────────────────────
// prog: 마디마다 화음의 뿌리(음계 칸 0…4). drums: 16칸 글자 — x 강, o 보통, - 여림, . 쉼.
// lead.rhythm: 두 마디(32칸)의 리듬 둘(A · B 악절). lead.notes 가 있으면 정해진 선율 [마디, 칸, 음계 칸, 길이(칸)].

export const TRACKS = Object.freeze({
  menu: {
    bpm: 84, root: 50, scale: 'ujo', bars: 16, loop: true, swing: 0.12, seed: 11, intensity: 0.3,
    prog: [0, 0, 3, 3, 4, 4, 0, 0, 3, 3, 1, 1, 4, 4, 0, 0],
    kit: 'soft',
    drums: { kick: 'x.......o.......', tak: '....o.......o..-', hat: '..-...-...-...-.' },
    bass: { inst: 'round', pattern: 'x.......f.......', oct: -1 },
    lead: { inst: 'pluck', oct: 1, range: [0, 9], rhythm: ['x..x..x.x.......x...x.x.x.......', 'x.x...x...x.x...x.....x.x.x.....'] },
    pad: { inst: 'warm', oct: 1 },
    arp: { inst: 'pluck', pattern: '..x...x...x...x.', oct: 2, from: 0.55 },
  },
  match_a: {   // 정통 열혈 (잔디 · 궁궐)
    bpm: 140, root: 45, scale: 'gyemyeon', bars: 16, loop: true, swing: 0, seed: 23, intensity: 0.5,
    prog: [0, 0, 3, 3, 4, 4, 2, 2, 0, 0, 3, 3, 1, 1, 4, 4],
    kit: 'rock',
    drums: { kick: 'x.....o.x.o.....', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.', hat2: '-.-.-.-.-.-.-.-.' },
    bass: { inst: 'saw', pattern: 'x.x.x.xhx.x.f.xh', oct: -1 },
    lead: { inst: 'saw', oct: 1, range: [2, 11], rhythm: ['x...x.x.x...x...x.x.x...x.......', 'x.x.x...x.x.x...x...x.x.x...x...'] },
    pad: { inst: 'warm', oct: 1 },
    arp: { inst: 'square', pattern: 'x.x.x.x.x.x.x.x.', oct: 2, from: 0.6 },
  },
  match_b: {   // 거친 타악 (흙마당 · 화산)
    bpm: 128, root: 40, scale: 'gyemyeon', bars: 16, loop: true, swing: 0.08, seed: 37, intensity: 0.5,
    prog: [0, 0, 0, 0, 3, 3, 4, 4, 0, 0, 0, 0, 2, 2, 4, 4],
    kit: 'buk',
    drums: { buk: 'x..o..x...x.o...', kung: '..o...o...o..o..', tak: '....x.......x.x.', gong: 'x...............' },
    bass: { inst: 'sub', pattern: 'x.....x...x.....', oct: 0 },
    lead: { inst: 'piri', oct: 1, range: [0, 8], rhythm: ['x.......x...x...x...............', 'x...x...x.x.x...x.......x.......'] },
    pad: null,
    arp: { inst: 'pluck', pattern: 'x..x..x..x..x...', oct: 1, from: 0.6 },
  },
  match_c: {   // 경쾌 (모래사장 · 사막)
    bpm: 152, root: 43, scale: 'gung', bars: 16, loop: true, swing: 0.06, seed: 41, intensity: 0.5,
    prog: [0, 0, 3, 3, 1, 1, 4, 4, 0, 0, 3, 3, 2, 2, 4, 0],
    kit: 'light',
    drums: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '.o.o.o.o.o.o.o.o', hat2: '-.-.-.-.-.-.-.-.' },
    bass: { inst: 'round', pattern: 'x..hx..hx..hx.fh', oct: 0 },
    lead: { inst: 'square', oct: 1, range: [3, 12], rhythm: ['x.x.x...x.x.x...x.x.x.x.x.......', 'x...x.x...x.x...x.x...x.x.x.....'] },
    pad: null,
    arp: { inst: 'pluck', pattern: 'x.xx.xx.x.xx.xx.', oct: 2, from: 0.5 },
  },
  match_d: {   // 신비 (달 · 빙판)
    bpm: 116, root: 48, scale: 'in', bars: 16, loop: true, swing: 0, seed: 53, intensity: 0.5,
    prog: [0, 0, 2, 2, 3, 3, 1, 1, 0, 0, 2, 2, 4, 4, 3, 3],
    kit: 'mystic',
    drums: { kick: 'x.........o.....', tom: '......o.......o.', hat: '..-...-...-...-.', gong: 'x...............' },
    bass: { inst: 'sub', pattern: 'x.......x.....f.', oct: -1 },
    lead: { inst: 'bell', oct: 1, range: [2, 10], rhythm: ['x.....x...x.....x.......x.......', 'x...x.....x...x.x...........x...'] },
    pad: { inst: 'glass', oct: 1 },
    arp: { inst: 'bell', pattern: 'x...x...x...x...', oct: 2, from: 0.55 },
  },
  golden: {    // 골든골의 긴장
    bpm: 156, root: 45, scale: 'gyemyeon', bars: 16, loop: true, swing: 0, seed: 67, intensity: 0.85,
    prog: [0, 0, 0, 0, 4, 4, 3, 3, 0, 0, 0, 0, 1, 1, 4, 4],
    kit: 'rock',
    drums: { kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', tom: '..........o.o.oo', hat: 'oooooooooooooooo', gong: 'x...............' },
    bass: { inst: 'saw', pattern: 'xxxxxxxxxxxxxxxx', oct: -1 },
    lead: { inst: 'saw', oct: 2, range: [0, 7], rhythm: ['x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.', 'x...x...x.x.x.x.x...x...x.x.x.x.'] },
    pad: { inst: 'dark', oct: 1 },
    arp: { inst: 'square', pattern: 'xxxxxxxxxxxxxxxx', oct: 2, from: 0.9 },
  },
  victory: {
    bpm: 120, root: 48, scale: 'gung', bars: 4, loop: false, next: 'menu', swing: 0, seed: 71, intensity: 0.7,
    prog: [0, 3, 4, 0],
    kit: 'march',
    drums: { kick: 'x.......x.......', snare: '....x...x.x.x.xx', crash: 'x...............' },
    bass: { inst: 'round', pattern: 'x...x...x...x...', oct: -1 },
    lead: {
      inst: 'brass', oct: 0, range: [0, 12],
      notes: [[0, 0, 5, 2], [0, 2, 7, 2], [0, 4, 9, 4], [0, 8, 7, 2], [0, 10, 9, 6],
        [1, 0, 8, 4], [1, 4, 9, 4], [1, 8, 10, 8], [2, 0, 9, 4], [2, 4, 8, 4], [2, 8, 7, 4], [2, 12, 8, 4], [3, 0, 10, 16]],
    },
    pad: { inst: 'warm', oct: 1 },
    arp: null,
  },
  defeat: {
    bpm: 72, root: 45, scale: 'gyemyeon', bars: 4, loop: false, next: 'menu', swing: 0, seed: 79, intensity: 0.2,
    prog: [0, 3, 2, 0],
    kit: 'soft',
    drums: { kick: 'x...............', gong: 'x...............' },
    bass: { inst: 'sub', pattern: 'x.......x.......', oct: 0 },
    lead: {
      inst: 'piri', oct: 1, range: [0, 10],
      notes: [[0, 0, 7, 6], [0, 6, 6, 2], [0, 8, 5, 8], [1, 0, 6, 4], [1, 4, 5, 4], [1, 8, 3, 8], [2, 0, 4, 6], [2, 6, 3, 2], [2, 8, 2, 8], [3, 0, 0, 16]],
    },
    pad: { inst: 'dark', oct: 1 },
    arp: null,
  },
});

/** 13.1 · 12.7절의 음악 id (+ 덧붙인 golden) */
export const MUSIC_IDS = Object.freeze(Object.keys(TRACKS));

/**
 * 부르는 노래(동네 구단 화면의 트로트): 합성 곡이 없고 녹음만 있다. as = 녹음이 없거나 늦을 때 대신할 합성 곡. 빠르기와 세기를 바꾸지 않는다
 */
export const SUNG = Object.freeze({ town: { as: 'match_c' }, town_b: { as: 'match_c' } });
export const isMusic = (id) => !!id && (!!TRACKS[id] || !!SUNG[id]);
isMusic.ids = MUSIC_IDS;

// ── 악기 ──────────────────────────────────────────────────────────────────────
// (ac, out, t, freq, dur, vel) → 끝 시각. freq 는 북에서는 쓰지 않는다.

export const DRUM = {
  kick: (ac, o, t, v) => Math.max(
    tone(ac, o, t, { f0: 150, f1: 46, glide: 0.12, decay: 0.3, gain: 0.4 * v }),
    noise(ac, o, t, { filter: 'lowpass', f0: 2500, attack: 0.001, decay: 0.012, gain: 0.08 * v })),
  snare: (ac, o, t, v) => Math.max(
    noise(ac, o, t, { filter: 'bandpass', f0: 1900, q: 0.7, attack: 0.001, decay: 0.16, gain: 0.2 * v }),
    tone(ac, o, t, { type: 'triangle', f0: 200, f1: 160, decay: 0.08, gain: 0.12 * v })),
  clap: (ac, o, t, v) => {
    let end = t;
    for (let i = 0; i < 3; i++) end = Math.max(end, noise(ac, o, t + i * 0.011, { filter: 'bandpass', f0: 1300, q: 1.2, attack: 0.001, decay: i === 2 ? 0.12 : 0.02, gain: 0.16 * v, offset: i * 0.37 }));
    return end;
  },
  hat: (ac, o, t, v) => noise(ac, o, t, { filter: 'highpass', f0: 7200, attack: 0.001, decay: 0.035, gain: 0.07 * v, offset: (t * 7.3) % 1 }),
  hat2: (ac, o, t, v) => noise(ac, o, t, { filter: 'highpass', f0: 8500, attack: 0.001, decay: 0.025, gain: 0.05 * v, offset: (t * 5.1) % 1 }),
  tom: (ac, o, t, v) => tone(ac, o, t, { f0: 190, f1: 115, decay: 0.22, gain: 0.26 * v }),
  crash: (ac, o, t, v) => noise(ac, o, t, { filter: 'highpass', f0: 4200, attack: 0.002, decay: 1.1, gain: 0.1 * v }),
  // 국악 타악: 북(buk) · 장구의 궁(kung) · 덕(tak) · 징(gong)
  buk: (ac, o, t, v) => Math.max(
    tone(ac, o, t, { f0: 96, f1: 60, glide: 0.2, decay: 0.42, gain: 0.42 * v }),
    noise(ac, o, t, { filter: 'lowpass', f0: 700, attack: 0.001, decay: 0.06, gain: 0.14 * v })),
  kung: (ac, o, t, v) => tone(ac, o, t, { type: 'triangle', f0: 150, f1: 96, glide: 0.1, decay: 0.2, gain: 0.24 * v }),
  tak: (ac, o, t, v) => Math.max(
    noise(ac, o, t, { filter: 'bandpass', f0: 2600, q: 2, attack: 0.001, decay: 0.04, gain: 0.16 * v, offset: 0.3 }),
    tone(ac, o, t, { f0: 640, f1: 520, decay: 0.03, gain: 0.06 * v })),
  gong: (ac, o, t, v) => bell(ac, o, t, { freqs: [174, 261, 409, 577], decay: 2.4, gain: 0.12 * v }),
};

const INST = {
  round: (ac, o, t, f, d, v) => tone(ac, o, t, { type: 'triangle', f0: f, attack: 0.005, hold: d * 0.5, decay: d * 0.6 + 0.05, gain: 0.24 * v, filter: { type: 'lowpass', f: 900 } }),
  saw: (ac, o, t, f, d, v) => tone(ac, o, t, { type: 'sawtooth', f0: f, attack: 0.004, hold: d * 0.4, decay: d * 0.5 + 0.03, gain: 0.13 * v, filter: { type: 'lowpass', f: 620, q: 3 } }),
  sub: (ac, o, t, f, d, v) => tone(ac, o, t, { f0: f, attack: 0.01, hold: d * 0.6, decay: d * 0.6 + 0.08, gain: 0.26 * v }),
  pluck: (ac, o, t, f, d, v) => Math.max(
    tone(ac, o, t, { type: 'triangle', f0: f * 1.006, f1: f, glide: 0.05, attack: 0.002, decay: Math.min(0.9, 0.25 + d), gain: 0.12 * v }),
    tone(ac, o, t, { f0: f * 2, attack: 0.002, decay: 0.12, gain: 0.03 * v })),
  square: (ac, o, t, f, d, v) => tone(ac, o, t, { type: 'square', f0: f, attack: 0.004, hold: d * 0.5, decay: d * 0.4 + 0.04, gain: 0.05 * v, filter: { type: 'lowpass', f: 2600 } }),
  bell: (ac, o, t, f, d, v) => bell(ac, o, t, { freqs: [f, f * 2.76, f * 5.4], decay: Math.min(1.6, 0.6 + d), gain: 0.1 * v }),
  // 피리 비슷한 겹소리: 톱니파를 두 띠로 거르고, 아래에서 밀어 올리며 떤다
  piri: (ac, o, t, f, d, v) => tone(ac, o, t, { type: 'sawtooth', f0: f * 0.94, f1: f, glide: 0.06, attack: 0.03, hold: d * 0.6, decay: d * 0.4 + 0.08, gain: 0.08 * v, vib: [5.2, f * 0.012], filter: { type: 'bandpass', f: 1100, q: 1.4 } }),
  brass: (ac, o, t, f, d, v) => Math.max(
    tone(ac, o, t, { type: 'sawtooth', f0: f, attack: 0.03, hold: d * 0.6, decay: d * 0.4 + 0.1, gain: 0.07 * v, filter: { type: 'lowpass', f: 1800 }, detune: -6 }),
    tone(ac, o, t, { type: 'sawtooth', f0: f, attack: 0.03, hold: d * 0.6, decay: d * 0.4 + 0.1, gain: 0.07 * v, filter: { type: 'lowpass', f: 1800 }, detune: 6 })),
  // 앞소리 톱니: 살짝 떨리는 밝은 선율
  lead_saw: (ac, o, t, f, d, v) => tone(ac, o, t, { type: 'sawtooth', f0: f, attack: 0.008, hold: d * 0.55, decay: d * 0.4 + 0.05, gain: 0.07 * v, vib: [5.5, f * 0.006], filter: { type: 'lowpass', f: 2400, q: 1.2 } }),
};

const PAD = {
  warm: { type: 'sawtooth', f: 900, gain: 0.03, detune: 9 },
  glass: { type: 'triangle', f: 4000, gain: 0.05, detune: 4 },
  dark: { type: 'sawtooth', f: 520, gain: 0.035, detune: 12 },
};

/** 곡의 소리 이름을 악기로 (lead 의 'saw' 는 떨림이 있는 앞소리) */
function leadInst(name) { return name === 'saw' ? INST.lead_saw : INST[name] || INST.pluck; }

// ── 곡을 미리 풀어 두기 (선율 · 화음) ──────────────────────────────────────────

function lcg(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** 음계 칸 i (0 = 으뜸, 5 = 한 옥타브 위) → 으뜸에서의 반음 수 */
export function degreeSemis(scale, i) {
  const n = scale.length;
  const o = Math.floor(i / n);
  return scale[((i % n) + n) % n] + 12 * o;
}

const PREP = new WeakMap();

/** 곡 하나의 마디별 선율 { [칸]: { deg, len, vel } } (한 번 풀어 캐시) */
function prepare(spec) {
  let p = PREP.get(spec);
  if (p) return p;
  const bars = spec.bars;
  const melody = Array.from({ length: bars }, () => new Map());
  const lead = spec.lead;
  if (lead && lead.notes) {
    for (const [bar, step, deg, len] of lead.notes) if (bar < bars) melody[bar].set(step, { deg, len, vel: 1 });
  } else if (lead) {
    // 악절 [A, A', B, A''] — 4마디씩. 같은 악절은 같은 씨앗(같은 리듬 · 같은 걸음)이고, 강박에서만 그 마디의 화음에 내려앉는다.
    // A' 는 끝 두 음을 한 칸 내리고, A'' 는 마지막 음을 으뜸화음의 뿌리에 길게 둔다
    const [lo, hi] = lead.range || [0, 10];
    const phrase = (key, rhythm, startBar) => {
      const rnd = lcg(spec.seed * 977 + key * 131);
      const out = [];
      let deg = Math.round((lo + hi) / 2);
      for (let k = 0; k < 64; k++) {
        if (rhythm[k % rhythm.length] !== 'x') continue;
        const bar = startBar + Math.floor(k / STEPS);
        const step = k % STEPS;
        const root = spec.prog[bar % spec.prog.length];
        const r = rnd();
        if (step === 0 || step === 8) {
          const tones = [root, root + 2, root + 4, root + 5, root + 7, root + 9].filter((x) => x >= lo && x <= hi);
          if (tones.length) deg = tones.reduce((best, x) => (Math.abs(x - deg) < Math.abs(best - deg) ? x : best), tones[0]);
        } else {
          deg += r < 0.35 ? -1 : r < 0.7 ? 1 : r < 0.82 ? -2 : r < 0.94 ? 2 : 0;
          if (deg < lo) deg = lo + 1;
          if (deg > hi) deg = hi - 1;
        }
        let len = 1;
        while (len < 6 && k + len < 64 && rhythm[(k + len) % rhythm.length] !== 'x') len++;
        out.push({ bar, step, deg, len, vel: step % 4 === 0 ? 1 : 0.8 });
      }
      return out;
    };
    const [ra, rb] = lead.rhythm;
    const notes = [];
    for (let blk = 0; blk < Math.ceil(bars / 4); blk++) {
      const kind = blk % 4;
      const src = phrase(kind === 2 ? 2 : 1, kind === 2 ? rb : ra, blk * 4);
      const n = src.length;
      if (kind === 1 && n >= 2) for (const x of src.slice(n - 2)) x.deg = Math.max(lo, x.deg - 1);
      if (kind === 3 && n >= 1) { src[n - 1].deg = Math.max(lo, spec.prog[(blk * 4 + 3) % spec.prog.length] + 5); src[n - 1].len = 6; }
      notes.push(...src);
    }
    for (const n of notes) if (n.bar < bars) melody[n.bar].set(n.step, n);
  }
  p = { melody, scale: SCALES[spec.scale] || SCALES.gung };
  PREP.set(spec, p);
  return p;
}

const VEL = { x: 1, o: 0.7, '-': 0.42 };

/** 곡의 n 번째 16분 음표의 길이(초). 스윙은 짝 · 홀 칸의 길이를 엇갈리게 한다 */
export function stepSeconds(spec, n, tempo = 1) {
  const base = 60 / (spec.bpm * tempo) / 4;
  const sw = spec.swing || 0;
  return base * (n % 2 === 0 ? 1 + sw : 1 - sw);
}

/**
 * 곡 spec 의 n 번째 칸(전체 순번)을 out 에 t 에 낸다 → 그 칸에서 낸 소리 중 가장 늦게 끝나는 시각.
 * mods = { intensity 0…1, tempo, urgency 0…1 }
 */
export function scheduleStep(ac, out, spec, n, t, mods = {}) {
  const p = prepare(spec);
  const bars = spec.bars;
  const bar = Math.floor(n / STEPS) % bars;
  const s = n % STEPS;
  const inten = Math.max(0, Math.min(1, mods.intensity ?? spec.intensity ?? 0.5));
  const urg = Math.max(0, Math.min(1, mods.urgency ?? 0));
  const tempo = mods.tempo || 1;
  const stepSec = 60 / (spec.bpm * tempo) / 4;
  const chord = spec.prog[bar % spec.prog.length];
  const note = (deg, oct) => hz(spec.root + 12 * oct + degreeSemis(p.scale, deg));
  const fill = (bar % 4 === 3 || (inten >= 0.75 && bar % 2 === 1)) && s >= 12;
  let end = t;
  const at = (e) => { if (e > end) end = e; };

  // 북
  const d = spec.drums || {};
  for (const name in d) {
    if (name === 'hat2' && inten < 0.45) continue;
    const ch = d[name][s];
    let v = VEL[ch];
    if (!v) continue;
    if (name === 'gong' && bar % 4 !== 0) continue;
    if (fill && (name === 'hat' || name === 'hat2')) continue;
    if (name === 'crash' && bar !== 0) continue;
    v *= 0.85 + 0.15 * inten;
    at(DRUM[name](ac, out, t, v));
  }
  if (fill && s % 2 === 0) at((spec.kit === 'buk' ? DRUM.kung : spec.kit === 'soft' ? DRUM.tak : DRUM.tom)(ac, out, t, 0.55 + (s - 12) * 0.1));
  if (s === 0 && bar % 4 === 0 && inten >= 0.8 && spec.kit !== 'soft' && n > 0) at(DRUM.crash(ac, out, t, 0.8));
  if (urg > 0 && s % 4 === 0) at(DRUM.tak(ac, out, t, 0.4 + 0.5 * urg));   // 마지막 10초: 박마다 똑딱

  // 베이스
  const b = spec.bass;
  if (b) {
    const ch = b.pattern[s];
    if (ch && ch !== '.') {
      const deg = ch === 'f' ? chord + 3 : chord;
      const oct = (b.oct || 0) + (ch === 'h' ? 1 : 0);
      let len = 1;
      while (len < 8 && s + len < STEPS && b.pattern[s + len] === '.') len++;
      at(INST[b.inst](ac, out, t, note(deg, oct), len * stepSec * 0.9, 0.9));
    }
  }

  // 화음 바탕 (마디 첫 칸, 한 마디 길이)
  if (spec.pad && s === 0) {
    const pd = PAD[spec.pad.inst] || PAD.warm;
    const len = STEPS * stepSec;
    for (const [i, deg] of [chord, chord + 2, chord + 4].entries()) {
      at(tone(ac, out, t, {
        type: pd.type, f0: note(deg, spec.pad.oct || 0), attack: len * 0.3, hold: len * 0.35, decay: len * 0.5,
        gain: pd.gain * (0.8 + 0.3 * inten), detune: (i - 1) * pd.detune, filter: { type: 'lowpass', f: pd.f },
      }));
    }
  }

  // 선율
  const m = p.melody[bar].get(s);
  if (m && spec.lead) {
    at(leadInst(spec.lead.inst)(ac, out, t, note(m.deg, spec.lead.oct || 0), m.len * stepSec, m.vel * (0.75 + 0.25 * inten)));
  }

  // 아르페지오 (세기가 높을 때)
  const a = spec.arp;
  if (a && inten >= a.from && a.pattern[s] === 'x') {
    const deg = chord + [0, 2, 4, 5][(s >> 1) % 4];
    at(leadInst(a.inst)(ac, out, t, note(deg, a.oct || 1), stepSec * 0.9, 0.55 * (inten - a.from + 0.4)));
  }
  return end;
}

/** 오프라인으로 곡의 한 구간을 그린다 (audiolab 의 검사) → 끝 시각 */
export function renderMusic(ac, out, id, { seconds = 4, intensity, tempo = 1, urgency = 0, startBar = 0 } = {}) {
  const spec = TRACKS[id];
  if (!spec) return -1;
  const g = ac.createGain();
  g.gain.value = TRACK_LEVEL;
  g.connect(out);
  let t = 0;
  let end = 0;
  const last = spec.loop ? Infinity : spec.bars * STEPS;
  for (let n = startBar * STEPS; t < seconds && n < last; n++) {
    end = Math.max(end, scheduleStep(ac, g, spec, n, t, { intensity, tempo, urgency }));
    t += stepSeconds(spec, n, tempo);
  }
  return end;
}

// ── 스팅어 (FEEL_SPEC F-32) ────────────────────────────────────────────────────
// .6–1.2초의 짧은 한 마디. 경기에는 노래가 없어 늘 STING_KEY 의 조로, 노래가 흐르는 화면에서는 그 곡의 조성(root · scale)으로 난다. notes = [칸(16분), 음계 칸, 길이(칸), 세기].

/** 경기의 스팅어의 조: 라장조. 경기 앞뒤에 듣는 메뉴 곡 · 승리의 곡과 같은 조다 */
export const STING_KEY = Object.freeze({ root: 50, scale: 'gung' });

export const STINGERS = Object.freeze({
  perfect: { inst: 'bell', oct: 2, gain: 1, notes: [[0, 0, 2, 1], [1, 2, 2, 0.9], [2, 4, 5, 1]], drum: null },                              // 퍼펙트 슛: 반짝 오르는 세 음
  save: { inst: 'brass', oct: 1, gain: 1, notes: [[0, 4, 2, 1], [2, 5, 6, 1]], drum: 'tom' },                                                // 슈퍼세이브: 금관 두 음
  post: { inst: 'square', oct: 1, gain: 1.4, notes: [[0, 5, 2, 1], [2, 3, 2, 0.9], [4, 2, 5, 0.8]], drum: null },                            // 골대: 내려앉는 세 음
  comeback: { inst: 'brass', oct: 1, gain: 1.1, notes: [[0, 0, 2, 1], [2, 2, 2, 1], [4, 4, 2, 1], [6, 5, 6, 1]], drum: 'crash' },            // 역전골: 오르는 팡파르
  combo: { inst: 'pluck', oct: 2, gain: 1.2, notes: [[0, 0, 1, 1], [1, 2, 1, 1], [2, 4, 1, 1], [3, 5, 1, 1], [4, 7, 5, 1]], drum: 'clap' },   // 연계 골: 빠른 오름
  oneTwo: { inst: 'pluck', oct: 2, gain: 0.6, notes: [[0, 2, 1, 0.8], [1, 4, 3, 0.8]], drum: null },                                         // 원투: 작게 두 음
  goal: { inst: 'brass', oct: 1, gain: 1, notes: [[0, 0, 2, 1], [2, 4, 7, 1]], drum: 'crash' },                                              // 골
  golden: { inst: 'bell', oct: 1, gain: 1.2, notes: [[0, 0, 3, 1], [3, 4, 3, 1], [6, 5, 8, 1]], drum: 'gong' },                              // 골든골: 징과 함께 천천히
});
export const STINGER_IDS = Object.freeze(Object.keys(STINGERS));

/** 스팅어 하나를 trackId 곡의 조성(key 가 있으면 그 녹음의 조)으로 t 부터 낸다 → 끝 시각 (모르는 이름이면 −1). 실시간 · 오프라인이 같이 쓴다 */
export function renderStinger(ac, out, kind, trackId, t = 0, level = 1, key = null) {
  const st = STINGERS[kind];
  if (!st) return -1;
  const spec = TRACKS[trackId] || TRACKS.match_a;
  const { root, scale: name } = key || spec;
  const scale = SCALES[name] || SCALES.gung;
  const step = Math.max(0.085, Math.min(0.125, 60 / spec.bpm / 4));
  const g = ac.createGain();
  g.gain.value = TRACK_LEVEL * st.gain * level;
  g.connect(out);
  const inst = INST[st.inst] || INST.pluck;
  let end = t;
  for (const [at, deg, len, vel] of st.notes) {
    end = Math.max(end, inst(ac, g, t + at * step, hz(root + 12 * (st.oct + 1) + degreeSemis(scale, deg)), len * step, vel));
  }
  if (st.drum && DRUM[st.drum]) end = Math.max(end, DRUM[st.drum](ac, g, t, 1));
  return end;
}

// ── 실시간 연주 ───────────────────────────────────────────────────────────────

/**
 * 음악을 튼다. opts = { ac, out, file(id) → Promise<AudioBuffer|null> | null, timer: true }
 * file(id) 는 그 곡의 파일이 에셋 목록에 있을 때만 Promise 를 주고, 없으면 null (합성으로).
 */
export class MusicPlayer {
  constructor(opts) {
    this.ac = opts.ac;
    this.out = opts.out;
    this.file = opts.file || (() => null);
    this.useTimer = opts.timer !== false;
    this.runs = [];               // 울리는 곡들 (나가는 중인 것 포함)
    this.cur = null;              // 지금 곡
    this.want = null;             // 마지막으로 부탁받은 id
    this.intensity = null;        // null = 곡의 기본값
    this.urgency = 0;
    this.tempoTarget = 1;
    this.tempo = 1;
    this._timer = 0;
    this._onEnd = null;
  }

  /** 스팅어를 낸다: 흐르는 곡이 있으면 그 조성으로, 없으면(경기) STING_KEY 로. out 이 없으면 음악 출력으로 → 끝 시각 | −1 */
  stinger(kind, out, level = 1) {
    const r = this.cur;
    return renderStinger(this.ac, out || this.out, kind, r ? r.id : null, this.ac.currentTime + 0.03, level, r ? r.key : STING_KEY);
  }

  /** 한 번 도는 곡이 끝나면 부른다: fn(id, next) */
  onEnd(fn) { this._onEnd = fn; }

  play(id, { fade = 1, from = 0 } = {}) {
    this.want = id || null;
    if (this.cur && this.cur.id === id && !this.cur.stopping) return;
    if (id === 'golden' && this.cur && this.cur.src && !this.file('golden')) {
      // 파일로 도는 경기 음악에 골든골 파일이 없다: 같은 파일을 빠르게 (13.6절 "golden 에는 빠르기를 올리고")
      this.cur.base = 1.08;
      this.cur.id = 'golden';
      return;
    }
    this._fadeOut(fade);
    const sung = SUNG[id];
    if (!isMusic(id)) { this.cur = null; return; }
    const ac = this.ac;
    const g = ac.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(TRACK_LEVEL, ac.currentTime, Math.max(0.01, fade / 3));
    g.connect(this.out);
    const run = { id, sung: !!sung, from: sung ? from : 0, spec: TRACKS[sung ? sung.as : id], gain: g, n: 0, time: ac.currentTime + 0.06, cut: Infinity, stopping: false, stopAt: Infinity, src: null, endAt: Infinity };
    this.runs.push(run);
    this.cur = run;
    this.tempo = this.tempoTarget;
    const pending = this.file(id);
    if (pending) {
      run.loading = true;
      run.synthAt = ac.currentTime + (sung ? 6 : pending.near ? 0.9 : 0.05);      // 이때까지 파일이 없으면 합성으로 시작하고, 오면 넘겨준다 (files.js _take)
      const none = () => { run.synthAt = 0; };
      pending.then((buf) => { if (buf) this._take(run, buf); else none(); }, none);
    }
    this._ensureTimer();
    this.pump();
  }

  /** 모두 멈춘다: 이미 잦아들던 곡도 fade 초 안에 */
  stop(fade = 1) { this.want = null; this._fadeOut(fade, true); this.cur = null; }

  setIntensity(x) { this.intensity = Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : null; }
  setUrgency(x) { this.urgency = Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0; }
  setTempo(mul) { this.tempoTarget = Number.isFinite(mul) ? Math.max(0.5, Math.min(1.5, mul)) : 1; }

  _fadeOut(fade, all = false) {
    const now = this.ac.currentTime;
    for (const r of this.runs) {
      if (r.stopping && !(all && r.stopAt > now + fade)) continue;
      r.stopping = true;
      r.stopAt = now + Math.max(0.05, fade);
      r.gain.gain.setTargetAtTime(0.0001, now, Math.max(0.01, fade / 3));
      if (r.src) { try { r.src.stop(r.stopAt + 0.2); } catch { /* 이미 멈춤 */ } }
    }
  }

  _ensureTimer() {
    if (!this.useTimer || this._timer || typeof setInterval !== 'function') return;
    this._timer = setInterval(() => this.pump(), PUMP_MS);
  }

  /** 앞으로 LOOKAHEAD 초 안의 칸을 예약한다. 타이머가 부르고, 시험은 직접 부른다 */
  pump() {
    const ac = this.ac;
    if (!ac) return;
    const now = ac.currentTime;
    this.tempo += (this.tempoTarget - this.tempo) * 0.2;
    for (const r of this.runs) {
      if (r.src) { this._follow(r, now); continue; }
      if (r.loading) { if (now < r.synthAt) continue; r.loading = false; r.time = now + 0.02; }
      // 타이머가 오래 멈췄다(탭 가림 · 긴 프레임): 지난 칸을 몰아 내지 않고 지금으로 건너뛴다
      if (r.time < now - 0.1) r.time = now + 0.02;
      const last = r.spec.loop ? Infinity : r.spec.bars * STEPS;
      const mods = { intensity: r === this.cur && this.intensity !== null ? this.intensity : r.spec.intensity, tempo: this.tempo, urgency: r === this.cur ? this.urgency : 0 };
      while (r.time < now + LOOKAHEAD && r.n < last && r.time < Math.min(r.stopAt, r.cut)) {
        scheduleStep(ac, r.gain, r.spec, r.n, r.time, mods);
        r.time += stepSeconds(r.spec, r.n, this.tempo);
        r.n++;
      }
      if (r.n >= last && r.endAt === Infinity) r.endAt = r.time + ONE_SHOT_TAIL;
    }
    // 끝난 것 치우기
    const done = [];
    this.runs = this.runs.filter((r) => {
      const over = now > r.stopAt + 0.3 || now > r.endAt;
      if (over) done.push(r);
      return !over;
    });
    for (const r of done) {
      try { r.gain.disconnect(); } catch { /* 이미 떨어짐 */ }
      if (r === this.cur && !r.stopping) {
        this.cur = null;
        const next = r.spec.next || null;
        if (this._onEnd) this._onEnd(r.id, next);
        else if (next) this.play(next, { fade: 2 });
      }
    }
    if (!this.runs.length && this._timer) { clearInterval(this._timer); this._timer = 0; }
  }

  /** 지금의 모습 (시험 · audiolab) */
  state() {
    const r = this.cur;
    return {
      id: r ? r.id : null, want: this.want, source: r ? (r.src ? 'file' : r.loading ? 'loading' : 'synth') : null,
      bar: r ? Math.floor(r.n / STEPS) % r.spec.bars : 0, intensity: this.intensity ?? (r ? r.spec.intensity : 0),
      urgency: this.urgency, tempo: Math.round(this.tempo * 1000) / 1000, playing: this.runs.length,
    };
  }

  dispose() {
    if (this._timer) clearInterval(this._timer);
    this._timer = 0;
    this._fadeOut(0.05);
    this.runs = [];
    this.cur = null;
  }
}
