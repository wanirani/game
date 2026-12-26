// src/core/rng.js — 결정론 난수 (ARCHITECTURE 11.5절, 구현 고정).
//# allFunctionsCalledOnLoad
// FNV-1a 로 씨앗을 32비트로 만들고 mulberry32 로 뽑는다. 상태는 평범한 객체 { s } 라 match 에 그대로 담긴다.
// 시뮬레이션은 Math.random 대신 이것만 쓴다: match.rng = { sim, ai, cos } (8.3절).

export function hashSeed(seed) {            // 정수 또는 문자열 → 32비트 정수
  let h = 2166136261 >>> 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
}
export function makeRng(seed, salt = '') { return { s: hashSeed(String(seed) + '/' + salt) }; }
export function rand(r) {                   // [0, 1).  mulberry32
  r.s = (r.s + 0x6D2B79F5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randRange = (r, a, b) => a + (b - a) * rand(r);
export const randInt = (r, a, b) => a + Math.floor(rand(r) * (b - a + 1));     // a…b (둘 다 포함)
export const randSign = (r) => (rand(r) < 0.5 ? -1 : 1);
export const randPick = (r, arr) => arr[Math.floor(rand(r) * arr.length)];
export const chance = (r, p) => rand(r) < p;
