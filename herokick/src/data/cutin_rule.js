// src/data/cutin_rule.js — 필살 컷인의 갈래와 박자 (FEEL_SPEC F-02). 담당 ui(cutin).
//
// 그림(ui/cutin_frame.js)과 소리(audio/matchfx.js)가 같은 식을 쓴다 — 이름이 찍히는 틱에 소리의 '쾅'이 온다.
// 순수 함수: 아무것도 들여오지 않는다. F = BALANCE.feel.cutin, CUT = BALANCE.special.cutin.

/**
 * 어느 갈래로 띄울까.
 * opt = 설정(full | short | off), kind = 필살기 종류, len = 정지 틱(사건이 준 값), repeat = repeatSec 안에 같은 필살기를 또 썼는가,
 * incoming = 날아오는 상대의 필살 슛이 있는가.
 * → 'big' | 'ult' | 'clash' | 'band' | 'strip' | null(띄우지 않는다)
 */
export function cutinVariant(F, CUT, ev, opt, kind, len, repeat, incoming) {
  if (opt === 'off' || (len > 0 && len <= CUT.off)) return null;
  if (opt === 'short' || (opt !== 'full' && len > 0 && len <= CUT.short)) return 'strip';
  let v = 'big';
  if (ev.ultimate || kind === 'ultimate') v = 'ult';
  else if (kind === 'save' && incoming) v = 'clash';
  else if (kind === 'dribble' || kind === 'defense') v = 'band';
  if (v !== 'clash' && (repeat || (ev.order || 1) > F.stackFull)) v = 'band';   // 30초 안의 되풀이 · 셋째부터
  if (v !== 'band' && len > 0 && len < F.minBig) v = 'band';
  return v;
}

/** 박자 배율: 정지가 기준 길이(F.ref)보다 짧으면 들어오는 박자를 그만큼 줄인다 (좁은 띠는 늘 1) */
export function cutinPace(F, v, len) {
  const ref = F.ref[v] || 0;
  return ref ? Math.min(1, Math.max(F.kMin, len / ref)) : 1;
}

/** 이름이 찍히는 틱 (컷인이 뜬 때부터). 갈래가 없으면(끄기) 좁은 띠의 박자 */
export function cutinBeat(F, v, len) {
  const b = F.beat[v] ?? F.beat.band;
  return b * cutinPace(F, v || 'band', len);
}
