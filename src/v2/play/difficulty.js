// v2 play - THE CHOICE OF DIFFICULTY (docs/v2/PLAY_API.md 15). One table, applied in one place: a blow is taken from here when it begins (sim.js startAttack -> atkOf(a)), so a change
// counts from the next blow on, at any time, in the middle of a fight too. The health of enemies is the same in all three (a queen half beaten stays half beaten).
//   dmg      what a blow costs, times this (a row may soften that on the hard setting alone: redK, the bride's lash and drain)          more     how many may strike at once, against the usual two (-1 · 0 · +1; never fewer than one)
//   tell     length of the wind-up, times this      pause    pause of an enemy between two blows, times this
//   draughts holy water he has at least, at the start of a new game and after every candle (0 = only what he buys)
//   setDifficulty(id) -> the id in force (an unknown one = 'normal') · difficulty() -> the row in force · DIFFICULTY_IDS in the order of the choice
// Kept in the save as ch.diff (chapter.js out / load; an old save has none = 'normal'). The title sets it before a new game begins; a new game keeps what is in force.
// Words: `name` and `line` (one sentence) are what the player reads - title, new game, settings.
export const DIFFICULTY = Object.freeze({
  story: Object.freeze({ id: 'story', name: '이야기', line: '적이 약하고 천천히 덤벼, 이야기를 따라가기 좋습니다.', dmg: 0.5, more: -1, tell: 1.15, pause: 1.35, draughts: 2 }),
  normal: Object.freeze({ id: 'normal', name: '보통', line: '적의 몸짓을 보고 막거나 구르면 이길 수 있습니다.', dmg: 1, more: 0, tell: 1, pause: 1, draughts: 0 }),
  red: Object.freeze({ id: 'red', name: '붉은 달', line: '적이 더 아프게, 더 빨리, 한꺼번에 덤벼듭니다.', dmg: 1.2, more: 1, tell: 0.88, pause: 0.85, draughts: 0 }),
});
export const DIFFICULTY_IDS = Object.freeze(['story', 'normal', 'red']);
let cur = DIFFICULTY.normal;
const made = { story: new Map(), red: new Map() };   // attack of the table -> the same blow in this difficulty (made once, the first time it is struck)
export function setDifficulty(id) { cur = Object.hasOwn(DIFFICULTY, id) ? DIFFICULTY[id] : DIFFICULTY.normal; return cur.id; }
export function difficulty() { return cur; }
/** the blow `a` (a row of enemies.js) as it is struck in the difficulty in force. normal = the row itself */
export function atkOf(a) {
  if (cur === DIFFICULTY.normal || a.diff !== undefined) return a;
  const M = made[cur.id]; let b = M.get(a);
  if (b === undefined) { b = Object.freeze({ ...a, diff: cur.id, dmg: a.dmg > 0 ? Math.max(1, Math.round(a.dmg * cur.dmg * (cur.id === 'red' && a.redK !== undefined ? a.redK : 1))) : a.dmg, windup: a.snap === undefined ? a.windup * cur.tell : Math.max(a.windup * cur.tell, Math.min(a.windup, 0.45)) /* PIECE 4: a red night takes no mark under 0.45 s */, cd: [a.cd[0] * cur.pause, a.cd[1] * cur.pause] }); M.set(a, b); }
  return b;
}
