// src/ui/cuelook.js — 화면 안내가 함께 읽는 목록 (PLAY3_SPEC 2.8 · 4.2). 담당 PRES-2. 순수한 표만 둔다 (DOM · 소리 없음 — node 의 feelprobe 도 읽는다).
//# allFunctionsCalledOnLoad
//   STEAL_NOTICE     공을 따냈다는 알림을 띄우는 steal.how
//   STEAL_TEXT       따낸 방법 → 글자 열쇠. 없으면 banner.steal
//   SPECIAL_RESULT   수비 필살기 · 특수 세이브 · 필살 돌파의 결과 → 글자 열쇠
//   gradeKey(o)      골키퍼 단추를 누른 때 → 글자 열쇠. 때가 어긋나도 세이브는 나가니 '조금 빨랐다 · 조금 늦었다' 로 말한다 ('늦었다' 는 누르지 않았을 때)
//   resultLook(ev)   specialResult 사건 → 글자 · 좋은 일인가 | null (공격 필살기는 골 · 선방 알림이 맡는다). 소리는 같은 갈래로 audio/matchfx.js 가 낸다
//   첫 경기 안내의 차례는 cuelook_hud.js 의 tips.order 다

export const STEAL_NOTICE = Object.freeze(['slide', 'strike', 'barge', 'contest', 'counter', 'special']);
export const STEAL_TEXT = Object.freeze({ slide: 'banner.niceTackle', strike: 'banner.steal.strike', barge: 'banner.steal.barge', contest: 'banner.steal', counter: 'banner.steal' });

// 결과 하나 → 글자 열쇠 둘 (mine 우리 필살기 · foe 상대 필살기 — 당한 쪽의 말)
const R = (name) => Object.freeze({ mine: 'banner.sp.' + name, foe: 'banner.sp.foe.' + name });
export const SPECIAL_RESULT = Object.freeze({
  steal: R('steal'), down: R('down'), stun: R('stun'), freeze: R('freeze'), wall: R('wall'), block: R('block'), weaken: R('weaken'),
  save: R('save'), catch: R('catch'), perfect: R('perfect'), goal: R('goal'), miss: R('miss'),
  pass: R('pass'), cut: R('cut'),        // 필살 돌파: 공을 지키고 지나갔다 · 막혔다
});

/** 골키퍼 단추의 등급 → 글자 열쇠. at = 누른 틱, ideal = 딱 맞는 틱 */
export function gradeKey(grade, at, ideal) { return 'banner.grade.' + (grade !== 'miss' ? grade : at < ideal ? 'early' : 'slow'); }

/**
 * specialResult 사건 → { key, ok 필살기가 통했나, good 보는 사람에게 좋은 일인가, foe 상대의 것인가 } | null.
 * 벽의 'block' 은 슛을 막았을 때만 '슛 차단' 이다: 패스를 되받아치기만 한 결과는 한참 뒤에 나오고 y 가 공의 높이가 아니라 1 이다.
 * side = 사람 팀 (−1 = 관전 — 쓴 쪽의 말로). perfect = 사람이 딱 맞춰 눌렀다.
 */
export function resultLook(ev, side = -1, perfect = false) {
  if (!ev || (ev.kind !== 'defense' && ev.kind !== 'save' && ev.kind !== 'dribble')) return null;
  let name = ev.result;
  if (ev.kind === 'dribble') {
    if (ev.result === 'expired') return null;                         // 시작하지도 못했다
    name = ev.ok ? 'pass' : 'cut';
  } else if (!ev.ok) name = ev.result === 'goal' ? 'goal' : 'miss';
  else if (ev.archetype === 'wall' && ev.kind === 'defense' && (name === 'steal' || name === 'down' || (name === 'block' && ev.y === 1))) name = 'wall';      // 벽은 '공 탈취'가 아니라 '막았다' (2.8 의 표)
  const r = SPECIAL_RESULT[name] || SPECIAL_RESULT.miss, foe = side >= 0 && ev.team !== side;
  return { key: foe ? r.foe : ev.kind === 'save' && ev.ok && perfect ? SPECIAL_RESULT.perfect.mine : r.mine, ok: !!ev.ok, good: foe !== !!ev.ok, foe };
}

// 필살 슛과 골키퍼의 만남이 갈린 틱(clash{result}) → 위 표의 이름. deadDrop(벽에 맞고 앞에 떨어진 공)은 '잡았다' 가 아니라 '막았다' 다: 공이 구른다. 이 글자가 그 슛의 결과를 말하는 하나뿐인 큰 글자다
const VERDICT = Object.freeze({ goal: 'goal', catch: 'catch', deadDrop: 'save', parry: 'save', reflect: 'save', perfectReflect: 'save' });

/** 필살 슛의 판정 → resultLook 과 같은 모양. team = 골키퍼의 팀. 완벽한 반사는 누른 등급이 없어도 '완벽' 이다 */
export function verdictLook(ev, team, side = -1, perfect = false) {
  const name = VERDICT[ev.result];
  return name ? resultLook({ kind: 'save', team, ok: name !== 'goal', result: name }, side, perfect || ev.result === 'perfectReflect') : null;
}

/** 필살 슛이 가는 길에서 막혀 죽었다 (벽이면 수비 필살기의 결과가 말한다) → 몸으로 막은 쪽의 말 · 막힌 쪽의 말. team = 찬 팀 */
export function blockLook(team, side = -1) {
  const mine = side < 0 || team === side;
  return { key: mine ? 'banner.sp.foe.block' : 'banner.sp.body', ok: !mine, good: !mine, foe: mine };
}

/** 결과 알림의 크기와 길이 (틱). again = 같은 글자가 이 안에 다시 나오면 작게.
 *  verdict = 필살 슛의 판정: 결과를 보여 주는 시간(멈춤 12 + 느림 60) 내내 · 시간이 멈추는 세이브는 그 정지 45틱까지. out = 골 장면이 이어받거나 건너뛰면 제자리에서 사라지는 틱 */
export const RESULT_NOTICE = Object.freeze({ ticks: 48, clear: 40, again: 1800, small: 0.62, verdict: 74, verdictTime: 118, out: 14 });
