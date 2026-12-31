// src/career/rng.js — 도전 모드의 메타 난수 (docs/CAREER_SPEC.md 15.3). 담당 career.
//# allFunctionsCalledOnLoad
// WHY sbhq

import { hashSeed, makeRng, rand, randInt, randPick, chance } from '../core/rng.js';

export { rand, randInt, randPick, chance };

export const STREAMS = Object.freeze(['gen', 'sim', 'shop', 'offer', 'news']);

/** 커리어 시드 → 흐름 다섯의 첫 상태 { gen, sim, shop, offer, news } */
export function initStreams(seed) {
  const out = {};
  for (const name of STREAMS) out[name] = makeRng(seed, 'career.' + name).s;
  return out;
}

/** 흐름 name 으로 fn(r) 을 돌리고 상태를 state.rng 에 돌려 적는다. r 은 core/rng.js 의 { s } */
export function draw(state, name, fn) {
  const r = { s: state.rng[name] >>> 0 };
  const out = fn(r);
  state.rng[name] = r.s >>> 0;
  return out;
}

/** 여러 값 → 32비트 정수. 흐름을 쓰지 않는 결정론 씨앗 */
export function hash(...parts) { return hashSeed(parts.join('|')); }

/** 여러 값으로 바로 쓰는 난수 상태 { s } */
export function hashRng(...parts) { return makeRng(hash(...parts), 'career'); }

/** 무게 배열에서 칸 하나 (0부터) */
export function weighted(r, weights) {
  let total = 0;
  for (const w of weights) total += w;
  let x = rand(r) * total;
  for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0) return i; }
  return weights.length - 1;
}

/** 섞은 새 배열 (Fisher–Yates) */
export function shuffled(r, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(r) * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/** 표준 정규 난수 … (WHY evvt) */
export function gauss(r) {
  let s = -6;
  for (let i = 0; i < 12; i++) s += rand(r);
  return s;
}

/** Poisson (Knuth: 곱해 내려가기). (WHY jekr) */
export function poisson(r, lambda) {
  if (!(lambda > 0)) return 0;
  const limit = Math.round(Math.exp(-lambda) * 1e12) / 1e12;
  let k = 0;
  let p = 1;
  do { k += 1; p *= rand(r); } while (p > limit);
  return k - 1;
}
