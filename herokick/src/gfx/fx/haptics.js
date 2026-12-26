// src/gfx/fx/haptics.js — 진동의 등급별 모습 (FEEL_SPEC F-28). 담당 audio (타격감의 소리 · 진동 줄기).
//# allFunctionsCalledOnLoad
//
// feel.js 가 고른 진동(등급 표의 haptic: ms 또는 [켬, 끔, 켬…])을 기기에 맞게 낸다:
//   패드   등급(C · B · A · S)마다 두 모터의 세기와 길이 범위 (BALANCE.feel.haptics.pad · padMs). 패턴은 켬 구간마다 따로 울린다
//   터치   내 선수가 주거나 받은 접촉만, 등급마다 제 길이로 (BALANCE.feel.haptics.touch). 패스 · 트랩 · 남의 접촉은 울리지 않는다
//   키보드 진동이 없다. 대신 소리에 50 Hz 낮은 층이 붙는다 (audio/matchfx.js 의 _feel · BALANCE.feel.audio.kbSub)
// 실제 울림은 core/input.js 의 rumble 하나를 거친다 (설정의 '진동' 끔도 거기서 본다).

import { BALANCE } from '../../data/index.js';

const RANK = { C: 0, B: 1, A: 2, S: 3 };
let busyUntil = -1, busyRank = -1;     // 터치: 지금 울리는 무늬가 끝나는 때(ms) · 그 등급
const mags = { weak: 0, strong: 0 };   // rumble 에 넘기는 세기 (부를 때마다 새로 만들지 않는다)

/** 지금 기기에서 이 등급이 진동을 내는가 (그림 쪽이 키보드 대체를 고를 때도 쓴다) */
export function hapticDevice(ctx) {
  const d = ctx && ctx.input ? ctx.input.lastDevice : null;
  return d === 'pad' || d === 'touch' ? d : null;
}

/**
 * 키보드 대체 (F-28): 진동이 없는 기기(키보드 · 마우스)에서 kbFrom 등급부터 줌 펀치 · 카메라 킥에 곱할 배율. 그 밖에는 1.
 * 소리의 대체(50 Hz 낮은 층)는 audio 가 스스로 건다 — 이것은 그림 쪽(feel.js)이 읽을 값이다.
 */
export function keyboardBoost(ctx, tier) {
  const H = BALANCE.feel.haptics;
  return !hapticDevice(ctx) && (RANK[tier] || 0) >= (RANK[H.kbFrom] || 0) ? H.kbBoost : 1;
}

/**
 * 진동 한 번 → 울렸으면 true.  hap = ms | [켬, 끔, 켬…] ms,  tier = 'C' | 'B' | 'A' | 'S',  cls = 등급 이름(터치의 표),  mine = 사람이 낀 접촉인가.
 */
export function haptic(ctx, hap, tier, cls = '', mine = true) {
  const input = ctx && ctx.input;
  if (!hap || !input || typeof input.rumble !== 'function') return false;
  const H = BALANCE.feel.haptics;
  const device = input.lastDevice;
  if (device === 'pad') {
    const m = H.pad[tier] || H.pad.C;
    mags.weak = m.weak;
    mags.strong = m.strong;
    if (Array.isArray(hap)) { input.rumble(hap, mags); return true; }
    const r = H.padMs[tier];
    const ms = Math.round(r ? Math.min(r[1], Math.max(r[0], hap)) : hap);
    if (ms > 0) input.rumble(ms, mags);
    return ms > 0;
  }
  if (device === 'touch') {
    const T = H.touch || {}, v = cls in T ? T[cls] : (RANK[tier] || 0) >= 2 ? hap : 0;
    if (!v || (!mine && !(H.touchAll || []).includes(cls))) return false;
    const now = performance.now(), rank = RANK[tier] || 0;
    if (now < busyUntil && !(rank > busyRank)) return false;      // 울리는 중 · 바로 뒤에는 더 큰 등급만
    let ms = 0;
    if (Array.isArray(v)) { for (const q of v) ms += q; } else ms = v;
    busyUntil = now + ms + (H.touchGapMs || 0); busyRank = rank;
    input.rumble(v);
    return true;
  }
  return false;
}
