// src/gfx/camera/shake.js — 카메라 흔들림 (GDD 12.3 · BALANCE.camera.shake). 담당 gfx-camera.
// 28 Hz 값 잡음으로 자리를 흔들고, 1 m 당 2.4° 로 기울인다. 진폭은 시간에 따라 곧게 줄고, 겹치면 더하지 않고 큰 쪽(max),
// 위 끝 0.6 m. 목표점에서 멀수록 줄어 30 m 에서 0 이 된다. fx 가 settings.shakeScale 을 곱해서 부른다.
// 흔들림마다 주파수 배율 freq 를 가질 수 있다(crack 임팩트 0.5 — 20.9절). 지금 가장 큰 흔들림의 배율로 위상을 돌린다.

import { BALANCE } from '../../data/index.js';

const S = BALANCE.camera.shake;
const MAX_ACTIVE = 8;

/** 거리 감쇠 (0…1). 순수 함수 */
export function shakeFalloff(dist) {
  if (!(dist > 0)) return 1;
  return Math.max(0, 1 - dist / S.falloffDist);
}

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(t) {
  const i = Math.floor(t), f = t - i;
  const u = f * f * (3 - 2 * f);
  return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1;
}

/** → { add(amp, seconds, dist, freq), sample(dt, out) → out{x, y, roll(rad), amp}, amplitude(), reset() } */
export function createShake() {
  const list = [];
  let phase = 0;
  function dominantFreq() {
    let a = 0, k = 1;
    for (const s of list) { const v = s.amp * (1 - s.t / s.dur); if (v > a) { a = v; k = s.freq; } }
    return k;
  }
  function amplitude() {
    let a = 0;
    for (const s of list) a = Math.max(a, s.amp * (1 - s.t / s.dur));
    return Math.min(S.maxOffset, a);
  }
  return {
    add(amp, seconds, dist = 0, freq = 1) {
      const a = Math.min(S.maxOffset, (amp || 0) * shakeFalloff(dist));
      if (!(a > 0) || !(seconds > 0)) return;
      if (list.length >= MAX_ACTIVE) list.sort((p, q) => p.amp * (1 - p.t / p.dur) - q.amp * (1 - q.t / q.dur)).shift();
      list.push({ amp: a, dur: seconds, t: 0, freq: freq > 0 ? freq : 1 });
    },
    amplitude,
    sample(dt, out) {
      phase += dt * S.freqHz * dominantFreq();
      for (let i = list.length - 1; i >= 0; i--) { list[i].t += dt; if (list[i].t >= list[i].dur) list.splice(i, 1); }
      const a = amplitude();
      const t = phase;
      out.amp = a;
      out.x = a ? vnoise(t) * a : 0;
      out.y = a ? vnoise(t + 37.1) * a * 0.75 : 0;
      out.roll = a ? (vnoise(t + 71.3) * a * S.rollDegPerMeter * Math.PI) / 180 : 0;
      return out;
    },
    reset() { list.length = 0; },
  };
}
