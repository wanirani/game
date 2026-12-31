// src/gfx/camera/shake.js — 카메라 흔들림 (GDD 12.3 · FEEL_SPEC F-07 · BALANCE.camera.shake · BALANCE.feel). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
// 진폭은 화면 px(720p 기준, 화면 높이에 비례)로 받는다. 카메라가 프레임마다 "지금 보는 점에서 1px 이 몇 m 인가"(mPerPx)를
// 넘겨 주면 그만큼 자리를 흔든다 — 대각 · 중계 · 가까이 · 연출 샷 어디서나 같은 px 로 보인다(전에는 m 라서 가까운 연출 샷에서
// 70–110 px 로 튀고 먼 타격은 0 이었다). 28 Hz 값 잡음, 진폭은 시간에 따라 곧게 줄고, 겹치면 더하지 않고 큰 쪽(max).
// 거리 감쇠는 등급(tier)마다 다르다 — BALANCE.feel.shakeFalloff: C 는 30 m 에서 0, B 는 20 m 부터 35 m 에서 절반, A · S 는 없음.
// 흔들림마다 주파수 배율 freq 를 가질 수 있다(crack 임팩트 0.5 — 20.9절). 지금 가장 큰 흔들림의 배율로 위상을 돌린다.

import { BALANCE } from '../../data/index.js';

const S = BALANCE.camera.shake;
const F = BALANCE.feel || {};
const MAX_ACTIVE = 8;
const MAX_PX = F.shakeMaxPx > 0 ? F.shakeMaxPx : 26;
const ROLL_PER_PX = ((F.shakeRollDegPerPx ?? 0.05) * Math.PI) / 180;
/** 옛 m 진폭 → px (대각 시점의 목표점 px/m) */
export const SHAKE_REF_PX_PER_M = F.shakeRefPxPerM > 0 ? F.shakeRefPxPerM : 45;

/** 옛 거리 감쇠 (0…1): 30 m 에서 0. 순수 함수 */
export function shakeFalloff(dist) {
  if (!(dist > 0)) return 1;
  return Math.max(0, 1 - dist / S.falloffDist);
}

/** 등급별 거리 감쇠 (0…1). 표에 없는 등급은 옛 규칙. 순수 함수 */
export function tierFalloff(tier, dist) {
  const tab = F.shakeFalloff;
  const f = tab ? tab[tier] : undefined;
  if (f === null) return 1;
  if (!f) return shakeFalloff(dist);
  if (!(dist > f[0])) return 1;
  if (dist >= f[1]) return f[2];
  return 1 + ((f[2] - 1) * (dist - f[0])) / (f[1] - f[0]);
}

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(t) {
  const i = Math.floor(t), f = t - i;
  const u = f * f * (3 - 2 * f);
  return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1;
}

/** → { add(px, seconds, freq), sample(dt, out, mPerPx) → out{x, y, roll(rad), amp(m), px}, amplitude() px, reset() } */
export function createShake() {
  // 고정 칸 8개를 돌려 쓴다 (프레임 · 사건마다 객체를 만들지 않는다)
  const list = [];
  for (let i = 0; i < MAX_ACTIVE; i++) list.push({ on: false, px: 0, dur: 0, t: 0, freq: 1, fresh: false });
  let phase = 0;
  const level = (s) => (s.on ? s.px * (1 - s.t / s.dur) : 0);
  function amplitude() {
    let a = 0;
    for (let i = 0; i < MAX_ACTIVE; i++) { const v = level(list[i]); if (v > a) a = v; }
    return Math.min(MAX_PX, a);
  }
  return {
    /** px = 화면 px 진폭 (감쇠 · 설정 배율을 이미 곱한 값) */
    add(px, seconds, freq = 1) {
      if (!(px > 0) || !(seconds > 0)) return;
      let slot = null, low = Infinity;
      for (let i = 0; i < MAX_ACTIVE; i++) {
        const s = list[i];
        if (!s.on) { slot = s; break; }
        const v = level(s);
        if (v < low) { low = v; slot = s; }
      }
      slot.on = true; slot.px = Math.min(MAX_PX, px); slot.dur = seconds; slot.t = 0; slot.freq = freq > 0 ? freq : 1; slot.fresh = true;
    },
    amplitude,
    sample(dt, out, mPerPx = 1 / SHAKE_REF_PX_PER_M) {
      let a = 0, k = 1;
      for (let i = 0; i < MAX_ACTIVE; i++) {
        const s = list[i];
        if (!s.on) continue;
        if (s.fresh) s.fresh = false;               // 걸린 프레임은 온 진폭 그대로 (첫 프레임이 가장 세다)
        else { s.t += dt; if (s.t >= s.dur) { s.on = false; continue; } }
        const v = level(s);
        if (v > a) { a = v; k = s.freq; }
      }
      if (a > MAX_PX) a = MAX_PX;
      phase += dt * S.freqHz * k;
      const m = a * mPerPx;
      out.px = a;
      out.amp = m;
      out.x = a ? vnoise(phase) * m : 0;
      out.y = a ? vnoise(phase + 37.1) * m * 0.75 : 0;
      out.roll = a ? vnoise(phase + 71.3) * a * ROLL_PER_PX : 0;
      return out;
    },
    reset() { for (let i = 0; i < MAX_ACTIVE; i++) list[i].on = false; },
  };
}
