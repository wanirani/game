// src/audio/layers.js — 세 겹 타격음의 벽돌 (FEEL_SPEC F-06 · 1.4절). 담당 audio.
//# allFunctionsCalledOnLoad
// 경기에서만 쓴다: sfx_match.js 가 받는다 (타이틀까지의 길에는 없다 — 17.4절).

import { noiseBuffer } from './synth.js';

const SILENT = 0.0001;

// ── 세 겹 타격음 (FEEL_SPEC F-06 · 1.4절) ─────────────────────────────────────
// 클릭(2–8 kHz 잡음 5–10 ms) / 바디(60–250 Hz 사인·삼각 + 피치 하강) / 꼬리(띠 잡음의 바람 · 먼지 · 울림).
// 세기(k.power 0…1)가 오르면 바디가 낮아지고(최대 −25%) 바디 · 꼬리가 길어진다(최대 +50%). 0.5 가 조리표의 값 그대로다.
// 노드만 쓴다(표본 블록마다 도는 JS 없음). 잡음은 맥락마다 하나인 noiseBuffer 를 같이 쓴다.

const LN30 = 3.454;                 // e^-3.454 = −30 dB
const P_MID = 0.5;

/** 타격 봉투: 0 → peak (attack, 선형) → 지수로 사그라든다. len 초 뒤 −30 dB. → 소리가 사실상 끝나는 시각 (−70 dB) */
export function strike(param, t, peak, attack, len) {
  param.setValueAtTime(SILENT, t);
  param.linearRampToValueAtTime(Math.max(SILENT, peak), t + attack);
  param.setTargetAtTime(0, t + attack, Math.max(0.0005, len / LN30));
  return t + attack + len * 2.3;
}

/** 부푸는 봉투(바람 · 먼지): 0 → peak (rise) → sec 에 peak 의 0.4배 → 곧 0. → 끝 시각 */
export function swell(param, t, peak, rise, sec) {
  const pk = Math.max(SILENT * 4, peak);
  const fall = Math.max(rise + 0.02, sec);
  param.setValueAtTime(SILENT, t);
  param.linearRampToValueAtTime(pk, t + rise);
  param.exponentialRampToValueAtTime(pk * 0.4, t + fall);
  param.exponentialRampToValueAtTime(SILENT, t + fall + 0.14);
  return t + fall + 0.14;
}

function noiseSrc(ac, t, end, type, f0, f1, q, offset, pitch) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type || 'bandpass';
  f.frequency.setValueAtTime(Math.max(20, f0 * pitch), t);
  if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), end);
  f.Q.value = q ?? 0.9;
  src.connect(f);
  src.start(t, (offset ?? 0) % 1.4);
  src.stop(end + 0.03);
  return f;
}

/** 세기 → 바디 주파수 배율 (0.5 에서 1, 1 에서 약 −14%, 0 에서 +14% — 끝에서 끝까지 −25%) */
export const powerFreq = (p) => (1 - 0.25 * p) / (1 - 0.25 * P_MID);
/** 세기 → 바디 · 꼬리 길이 배율 (0.5 에서 1 — 끝에서 끝까지 +50%) */
export const powerLen = (p) => (1 + 0.5 * p) / (1 + 0.5 * P_MID);

/**
 * 세 겹 소리 하나. spec 의 겹은 모두 선택:
 *   click { f, q, ms, gain, type, at, offset }              짧은 잡음 톡. ms 뒤 −20 dB (at = 늦게 시작하는 초)
 *   body  { f, from, glide, drop, ms, gain, type, at }      f·from → f (glide 초) → f·drop 로 떨어지는 음. ms 뒤 −30 dB
 *   sub   (body 와 같은 꼴의 둘째 몸통)
 *   tail  { f0, f1, q, sec, gain, type, rise, at, offset }  부푸는 띠 잡음. sec 에 0.4배로 줄고 곧 사라진다
 *   air   (tail 과 같은 꼴의 둘째 잡음 — 스침 · 찢김)
 *   ring  { freqs, sec, gain, type, at }                    어긋난 배음의 울림 (쇠 · 핑)
 *   tone  { f0, f1, sec, gain, type, at }                   미끄러지는 음 (상승음 · 하강음)
 * k = { pitch, power, body, low }: body 는 바디만의 주파수 배율(공 무게), low 는 50 Hz 낮은 층의 크기(바디 대비). → 끝 시각
 */
export function layered(ac, out, t, spec, k) {
  const pitch = (k && k.pitch) || 1;
  const p = k && Number.isFinite(k.power) ? Math.max(0, Math.min(1, k.power)) : P_MID;
  const fMul = powerFreq(p) * ((k && k.body) || 1) * pitch;
  const lMul = powerLen(p);
  let end = t;
  const c = spec.click;
  if (c) {
    const at = t + (c.at || 0);
    const len = (c.ms || 7) / 1000;
    const g = ac.createGain();
    g.gain.value = 0;
    const e = strike(g.gain, at, c.gain ?? 0.25, 0.001, len * 1.5);
    noiseSrc(ac, at, e, c.type, c.f || 4000, 0, c.q ?? 0.9, c.offset ?? 0.11, pitch).connect(g);
    g.connect(out);
    if (e > end) end = e;
  }
  for (let i = 0; i < 2; i++) {
    const b = i === 0 ? spec.body : spec.sub;
    if (!b) continue;
    const at = t + (b.at || 0);
    const len = ((b.ms || 100) / 1000) * lMul;
    const f = Math.max(20, b.f * fMul);
    const g = ac.createGain();
    g.gain.value = 0;
    const e = strike(g.gain, at, b.gain ?? 0.5, b.attack ?? 0.002, len);
    const osc = ac.createOscillator();
    osc.type = b.type || 'sine';
    osc.frequency.setValueAtTime(f * (b.from || 1.6), at);
    osc.frequency.exponentialRampToValueAtTime(f, at + (b.glide ?? 0.018));
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * (b.drop ?? 0.7)), at + (b.glide ?? 0.018) + len * 1.5);
    osc.connect(g);
    g.connect(out);
    osc.start(at);
    osc.stop(e + 0.03);
    if (e > end) end = e;
  }
  if (k && k.low > 0 && spec.body) {
    // 진동이 없는 키보드의 대신 (F-28): 54 → 50 Hz 낮은 층을 바디 아래에 깐다
    const b = spec.body;
    const at = t + (b.at || 0);
    const g = ac.createGain();
    g.gain.value = 0;
    const e = strike(g.gain, at, (b.gain ?? 0.5) * k.low, 0.008, Math.max(0.1, ((b.ms || 100) / 1000) * lMul));
    const osc = ac.createOscillator();
    osc.frequency.setValueAtTime(54, at);
    osc.frequency.exponentialRampToValueAtTime(50, e);
    osc.connect(g);
    g.connect(out);
    osc.start(at);
    osc.stop(e + 0.03);
    if (e > end) end = e;
  }
  for (let i = 0; i < 2; i++) {
    const tl = i === 0 ? spec.tail : spec.air;
    if (!tl) continue;
    const at = t + (tl.at || 0);
    const sec = tl.sec * lMul;
    const g = ac.createGain();
    g.gain.value = 0;
    const e = swell(g.gain, at, tl.gain ?? 0.1, tl.rise ?? 0.05, sec);
    noiseSrc(ac, at, e, tl.type, tl.f0, tl.f1 || 0, tl.q ?? 1.1, tl.offset ?? 0.47, pitch).connect(g);
    g.connect(out);
    if (e > end) end = e;
  }
  const r = spec.ring;
  if (r) {
    const at = t + (r.at || 0);
    const n = r.freqs.length;
    for (let i = 0; i < n; i++) {
      const g = ac.createGain();
      g.gain.value = 0;
      const e = strike(g.gain, at, ((r.gain ?? 0.2) / (1 + i * 0.35)), 0.0015, r.sec / (1 + i * 0.4));
      const osc = ac.createOscillator();
      osc.type = r.type || 'sine';
      osc.frequency.value = r.freqs[i] * pitch;
      osc.connect(g);
      g.connect(out);
      osc.start(at);
      osc.stop(e + 0.03);
      if (e > end) end = e;
    }
  }
  const tn = spec.tone;
  if (tn) {
    const at = t + (tn.at || 0);
    const g = ac.createGain();
    g.gain.value = 0;
    const e = swell(g.gain, at, tn.gain ?? 0.1, tn.rise ?? 0.015, tn.sec);
    const osc = ac.createOscillator();
    osc.type = tn.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, tn.f0 * pitch), at);
    if (tn.f1 && tn.f1 !== tn.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, tn.f1 * pitch), at + tn.sec);
    osc.connect(g);
    g.connect(out);
    osc.start(at);
    osc.stop(e + 0.03);
    if (e > end) end = e;
  }
  return end;
}
