// src/data/cutin_rule.js — 필살 컷인의 갈래와 박자 (FEEL_SPEC F-02). 담당 ui(cutin).
//# allFunctionsCalledOnLoad
//
// 그림(ui/cutin_frame.js)과 소리(audio/matchfx.js)가 같은 식을 쓴다 — 이름이 찍히는 틱에 소리의 '쾅'이 온다.
// 순수 함수: 아무것도 들여오지 않는다. F = BALANCE.feel.cutin, CUT = BALANCE.special.cutin.

/**
 * 어느 갈래로 띄울까. 언제 멈추고 언제 띠로만 알리는지는 sim 이 정한다 (sim/specials/request.pictureOf · clash.js · duel.js): 여기는 그 틱을 그림의 갈래로 바꿀 뿐이다.
 * ev = special{cutin} { len, band } 또는 만남 { split } (splitCard), opt = 설정(full | short | off), kind = 필살기 종류, len = 정지 틱,
 * repeat = repeatSec 안에 같은 필살기를 또 썼는가.
 * → 'big' | 'ult' | 'clash'(두 영웅의 반반) | 'band' | 'strip' | null(띄우지 않는다)
 */
export function cutinVariant(F, CUT, ev, opt, kind, len, repeat) {
  if (opt === 'off') return null;
  if (ev.split > 0) return 'clash';
  if (!(len > 0)) return ev.band > 0 ? 'band' : null;                            // 멈추지 않는다: 가장자리 띠, 또는 그림 없음
  if (len <= CUT.off) return null;
  if (opt === 'short') return 'strip';
  if (kind === 'dribble' || kind === 'defense' || len < F.minBig) return 'band';
  if (repeat || (ev.order || 1) > F.stackFull) return 'band';                    // 30초 안의 되풀이 · 셋째부터
  return ev.ultimate || kind === 'ultimate' ? 'ult' : 'big';
}

/** 두 필살기가 만났다 (clash{start} · duel{start}, split > 0): 두 영웅의 반반 그림을 부르는 컷인 사건. 먼저 쓴 쪽(vs)이 위, 맞선 쪽이 아래. 없으면 null */
export function splitCard(ev) {
  if (!(ev.split > 0) || ev.stage !== 'start') return null;
  return ev.type === 'duel'
    ? { phase: 'cutin', id: ev.defId, by: ev.def, kind: 'defense', len: ev.split, split: ev.split, vs: { id: ev.atkId, by: ev.atk } }
    : { phase: 'cutin', id: ev.saveId, by: ev.gk, kind: 'save', len: ev.split, split: ev.split, vs: { id: ev.shotId, by: ev.shooter } };
}

/** 필살 슛이 떠서 결과가 날 때까지, 또는 두 필살기가 만나는 동안인가: 그림이 밀려도 공이 뛰면 안 되는 때 (scenes/match.js → loop.setCalm) */
export function onStage(match) {
  const c = match.cine;
  if (c && c.len > 0 && c.kind !== 'replay') return true;
  if (match.ball.mode === 'special' || match.ball.sp || match.clash || (match.spx && match.spx.show)) return true;
  for (const s of match.time.slows) if (s.tag === 'result') return true;
  return false;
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
