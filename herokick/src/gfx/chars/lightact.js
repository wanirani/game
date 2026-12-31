// src/gfx/chars/lightact.js — 경기 배우의 가벼운 action (ARCHITECTURE 17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// three 의 AnimationAction 은 만들 때 줄(뼈)마다 보간기 하나, 묶음 하나를 둔다: 열 사람이 클립 백오십 개씩이면 삼만 개가 넘고, 그것이 경기를 여는 시간과 힙의 큰 몫이었다.
// posemix.js 는 그것을 하나도 쓰지 않는다 — 시각 · 무게 · 섞는 차례 · 이어 담은 값만 본다. 그래서 그 칸들만 둔다.
//   const a = mix.action(clip);  mix.rank(a);  a.time = t;  a.setEffectiveWeight(w);  mix.update([a])
// 클립은 뼈대마다 한 번 자세(시각)마다 이어 담고, 뼈마다의 배열은 놓아준다. 다른 곳(초상 · 메뉴의 three 믹서)이 clip.tracks 를 다시 물으면 그때 되살린다 (값은 같다).

import * as THREE from '../three.js';

const PACKED = new WeakMap();      // 클립 → { g: 시각표마다 이어 담은 값, n 줄의 수, upper }
const NAMES = new Map();           // 줄 이름들을 이은 글 → 그 이름들의 배열 하나 (같은 모양의 클립들이 나눠 쓴다: posemix.js 가 칸 번호도 이것으로 나눠 쓴다)

const same = (a, b) => { if (a === b) return true; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
function namesOf(list) { const k = list.join('|'); let n = NAMES.get(k); if (!n) NAMES.set(k, n = list); return n; }

/** 줄 이름의 끝말로 줄의 갈래. 이 둘이 아닌 것(손에 드는 찻잔의 visible)이 든 클립은 줄을 놓지 않는다 */
const KIND = (n) => (n.endsWith('.quaternion') ? THREE.QuaternionKeyframeTrack : n.endsWith('.position') || n.endsWith('.scale') ? THREE.VectorKeyframeTrack : null);

/** 클립 → 시각표마다 이어 담은 값 { times, step 한 자세의 칸 수, data, list 줄 번호들, off 줄마다의 자리, names 줄 이름들 } */
export function packOf(clip) {
  let P = PACKED.get(clip);
  if (P) return P;
  const T = clip.tracks, G = [];
  for (let j = 0; j < T.length; j++) {
    let g = G.find((q) => same(q.times, T[j].times));
    if (!g) G.push(g = { times: T[j].times, step: 0, data: null, list: [], off: [], names: null });
    g.list.push(j); g.off.push(g.step); g.step += T[j].getValueSize();
  }
  for (const g of G) {
    const n = g.times.length, D = g.data = new Float32Array(n * g.step), L = g.list;
    for (let k = 0; k < L.length; k++) { const v = T[L[k]].values, z = v.length / n, s = g.step;
      if (z === 4) for (let i = 0, a = 0, o = g.off[k]; i < n; i++, a += 4, o += s) { D[o] = v[a]; D[o + 1] = v[a + 1]; D[o + 2] = v[a + 2]; D[o + 3] = v[a + 3]; }
      else for (let i = 0, a = 0, o = g.off[k]; i < n; i++, o += s) for (let e = 0; e < z; e++) D[o + e] = v[a++];
    }
    g.names = namesOf(L.map((j) => T[j].name)); g.off = Int16Array.from(g.off); g.list = Uint8Array.from(L);
  }
  PACKED.set(clip, P = { g: G, n: T.length, upper: null });
  if (T.every((t) => KIND(t.name))) rest(clip, P);
  return P;
}

/** 뼈마다의 배열을 놓는다: 물으면 되살려 그대로 지닌다 */
function rest(clip, P) {
  const put = (value) => Object.defineProperty(clip, 'tracks', { value, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(clip, 'tracks', { configurable: true, enumerable: true, set: put, get: () => { put(bring(P)); return clip.tracks; } });
}
function bring(P) {
  const out = new Array(P.n);
  for (const g of P.g) for (let k = 0; k < g.list.length; k++) {
    const K = KIND(g.names[k]), z = K === THREE.QuaternionKeyframeTrack ? 4 : 3, n = g.times.length, v = new Float32Array(n * z);
    for (let i = 0, a = 0, o = g.off[k]; i < n; i++, o += g.step) for (let e = 0; e < z; e++) v[a++] = g.data[o + e];
    out[g.list[k]] = new K(g.names[k], g.times, v);
  }
  return out;
}

/** 그 뼈들(bones: 이름의 Set)의 줄만: 값은 온 클립의 것을 그대로 쓰고 자리만 추린다 */
export function upperOf(P, bones) {
  if (P.upper) return P.upper;
  const out = [];
  for (const g of P.g) {
    const at = []; for (let k = 0; k < g.names.length; k++) if (bones.has(g.names[k].split('.')[0])) at.push(k);
    if (at.length) out.push({ times: g.times, step: g.step, data: g.data, list: g.list, off: Int16Array.from(at, (k) => g.off[k]), names: namesOf(at.map((k) => g.names[k])) });
  }
  return (P.upper = out);
}

/** three 의 AnimationAction 에서 우리가 쓰는 것만. 무게 · 시각은 처음부터 소수의 칸으로 */
export class Act {
  constructor(clip, plan) {
    this.time = 0.5; this._effectiveWeight = 0.5; this.time = 0; this._effectiveWeight = 0;
    this._cacheIndex = -1;           // 섞는 차례: 처음 쓰일 때 정한다 (PoseMixer.rank)
    this._moF = -1;                  // motion.js 의 장부
    this.hkPlan = plan; this._clip = clip; this._interpolants = null;
  }
  getClip() { return this._clip; }
  getEffectiveWeight() { return this._effectiveWeight; }
  setEffectiveWeight(w) { this._effectiveWeight = w; return this; }
}
