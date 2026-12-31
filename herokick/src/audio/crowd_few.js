// src/audio/crowd_few.js — 도전 모드 구장의 관중 소리: 구경꾼 수와, 마흔 명이 안 될 때 사람마다 자기 박자로 치는 박수. 담당 audio.
//# allFunctionsCalledOnLoad
// 구장이 있는 경기를 읽어 들일 때에만 들어온다 (audio/index.js load). 타이틀까지의 길에는 없다 (17.4절).

import { soundOf } from '../data/career/venues.js';
import { noise } from './synth.js';

const HOW = { goal: 1, final: 1, superSave: 0.9, save: 0.6, catch: 0.5, parry: 0.7, block: 0.35 };
let seq = 1;                       // 정해진 수열 (Math.random 을 쓰지 않는다)
const next = () => (seq = (seq * 16807) % 2147483647) / 2147483647;

/** 몇 사람의 박수: 많아야 여덟 사람, 한 사람이 1초쯤. few = 구경꾼 수 */
export function hands(ac, out, now, kind, few) {
  const k = HOW[kind];
  if (!k) return;
  const who = Math.min(8, Math.ceil(few * 0.5 * k)), beats = kind === 'goal' || kind === 'final' ? 6 : 4;
  for (let i = 0; i < who; i++) {
    const gap = 0.19 + next() * 0.07, t0 = now + 0.12 + next() * 0.35;
    for (let b = 0; b < beats; b++) noise(ac, out, t0 + b * gap, { filter: 'bandpass', f0: 1050 + i * 130, q: 1.1, attack: 0.002, decay: 0.06, gain: 0.075 * k, offset: next() });
  }
}

/** 경기의 맥락 → crowd.js setPitch 에 넘기는 것 { n, loud, bed, beat, hands } | null */
export function soundFor(context) {
  const s = soundOf(context);
  return s && { ...s, hands };
}
