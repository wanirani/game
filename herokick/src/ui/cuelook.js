// src/ui/cuelook.js — 화면 안내가 함께 읽는 목록 (PLAY3_SPEC 2.8 · 4.2). 담당 PRES-2. 순수한 표만 둔다 (DOM · 소리 없음 — node 의 feelprobe 도 읽는다).
//   STEAL_NOTICE     공을 따냈다는 알림을 띄우는 steal.how. BALANCE_HUD.notices.stealHow 를 대신한다
//   STEAL_TEXT       따낸 방법 → 글자 열쇠. 없으면 banner.steal
//   SPECIAL_RESULT   수비 필살기 · 특수 세이브의 결과 → 글자 열쇠
//   resultLook(ev)   specialResult 사건 → 글자 · 좋은 일인가 | null (공격 필살기는 골 · 선방 알림이 맡는다). 소리는 같은 갈래로 audio/matchfx.js 가 낸다
//   첫 경기 안내의 차례는 cuelook_hud.js 의 tips.order 다 (여기서 다시 내보낸다)

import { CUE_HUD } from './cuelook_hud.js';

export const HINT_ORDER = CUE_HUD.tips && CUE_HUD.tips.order;

export const STEAL_NOTICE = Object.freeze(['slide', 'strike', 'barge', 'contest', 'counter', 'special']);
export const STEAL_TEXT = Object.freeze({ slide: 'banner.niceTackle', strike: 'banner.steal.strike', barge: 'banner.steal.barge', contest: 'banner.steal', counter: 'banner.steal' });

// 결과 하나 → 글자 열쇠 둘 (mine 우리 필살기 · foe 상대 필살기 — 당한 쪽의 말)
const R = (name) => Object.freeze({ mine: 'banner.sp.' + name, foe: 'banner.sp.foe.' + name });
export const SPECIAL_RESULT = Object.freeze({
  steal: R('steal'), down: R('down'), stun: R('stun'), freeze: R('freeze'), wall: R('wall'), block: R('block'), weaken: R('weaken'),
  save: R('save'), catch: R('catch'), perfect: R('perfect'), goal: R('goal'), miss: R('miss'),
});

/**
 * specialResult 사건 → { key, ok 필살기가 통했나, good 보는 사람에게 좋은 일인가, foe 상대의 것인가 } | null.
 * 벽의 'block' 은 슛을 막았을 때만 '슛 차단' 이다: 패스를 되받아치기만 한 결과는 한참 뒤에 나오고 y 가 공의 높이가 아니라 1 이다.
 * side = 사람 팀 (−1 = 관전 — 쓴 쪽의 말로). perfect = 사람이 딱 맞춰 눌렀다.
 */
export function resultLook(ev, side = -1, perfect = false) {
  if (!ev || (ev.kind !== 'defense' && ev.kind !== 'save')) return null;
  let name = ev.result;
  if (!ev.ok) name = ev.result === 'goal' ? 'goal' : 'miss';
  else if (ev.archetype === 'wall' && ev.kind === 'defense' && (name === 'steal' || name === 'down' || (name === 'block' && ev.y === 1))) name = 'wall';      // 벽은 '공 탈취'가 아니라 '막았다' (2.8 의 표)
  const r = SPECIAL_RESULT[name] || SPECIAL_RESULT.miss, foe = side >= 0 && ev.team !== side;
  return { key: foe ? r.foe : ev.kind === 'save' && ev.ok && perfect ? SPECIAL_RESULT.perfect.mine : r.mine, ok: !!ev.ok, good: foe !== !!ev.ok, foe };
}

/** 결과 알림의 크기와 길이 (틱). again = 같은 글자가 이 안에 다시 나오면 작게 */
export const RESULT_NOTICE = Object.freeze({ ticks: 48, clear: 40, again: 1800, small: 0.62 });
