// Story data of the first release, one object. Shape: docs/v2/DATA_FORMAT.md.
// Everything here is plain data except run.js (the runner). No imports from outside this folder.

import { PEOPLE } from './people.js';
import { DIALOGS_NOW } from './dialogs_now.js';
import { DIALOGS_PAST } from './dialogs_past.js';
import { DIALOGS_DUNGEON } from './dialogs_dungeon.js';
import { EVENTS } from './events.js';
import { ITEMS, OBJECTIVES } from './items.js';
import { CHRONICLE } from './chronicle.js';
import { FLAGS } from './flags.js';
import { TEXT } from './text.js';
import { SHOP } from './shop.js';
import { MAP, LETTERS } from './map.js';
import { createStory } from './run.js';
// chapter 2 (docs/v2/PIECE2.md, DATA_FORMAT 15): merged in only for piece 2
import { P2_PEOPLE, P2_ITEMS, P2_OBJECTIVES, P2_CHRONICLE, P2_FLAGS, P2_LETTERS, P2_GROWTH, P2_TEXT, P2_MAP } from './p2_tables.js';
import { P2_DIALOGS } from './p2_dialogs.js';
import { P2_EVENTS } from './p2_events.js';
// chapter 5 (docs/v2/PIECE4.md): merged in over piece 2, only for piece 4 (there is no piece 3)
import { P4_PEOPLE, P4_ITEMS, P4_OBJECTIVES, P4_CHRONICLE, P4_FLAGS, P4_LETTERS, P4_GROWTH, P4_TEXT, P4_MAP } from './p4_tables.js';
import { P4_DIALOGS, P4_FRONT } from './p4_dialogs.js';
import { P4_EVENTS } from './p4_events.js';

/** which chapters the game has: 1 = chapter 1 alone · 2 = with 「장미 수녀원」 · 4 = with 「새벽의 서약」 too. The page asks src/v2/game/piece.js (address, then storage, then this) */
export const PIECE = 2;

const ONE = {
  version: 1,
  PEOPLE,
  DIALOGS: Object.assign({}, DIALOGS_NOW, DIALOGS_PAST, DIALOGS_DUNGEON),
  EVENTS,
  ITEMS,
  OBJECTIVES,
  CHRONICLE,
  FLAGS,
  TEXT,
  SHOP,
  MAP,
  LETTERS,
};

/** the tables of the game with so many chapters. makeStory(1) is chapter 1 exactly as it was (tools/v2/story_check.mjs compares it with fixtures/story_piece1.json) */
export function makeStory(piece = PIECE) {
  if (!(piece >= 2)) return ONE;
  const M = ONE.MAP, X = ONE.TEXT, P = P2_MAP, own = new Set(P.places.map((p) => p.id));
  const two = {
    ...ONE,
    PEOPLE: { ...ONE.PEOPLE, agnes: { ...ONE.PEOPLE.agnes, model: 'agnes', portrait: 'agnes', moods: { warm: 'agnes__warm' } }, sera: { ...ONE.PEOPLE.sera, moods: { ...ONE.PEOPLE.sera.moods, brave: 'sera__brave' } }, ...P2_PEOPLE },
    DIALOGS: { ...ONE.DIALOGS, ...P2_DIALOGS }, EVENTS: [...ONE.EVENTS, ...P2_EVENTS], ITEMS: { ...ONE.ITEMS, ...P2_ITEMS }, OBJECTIVES: { ...ONE.OBJECTIVES, ...P2_OBJECTIVES },
    CHRONICLE: { ...ONE.CHRONICLE, ...P2_CHRONICLE }, FLAGS: { ...ONE.FLAGS, ...P2_FLAGS }, LETTERS: [...ONE.LETTERS, ...P2_LETTERS], GROWTH: P2_GROWTH,
    TEXT: {
      ...X, chapters: { ...X.chapters, ...P2_TEXT.chapters }, banners: P2_TEXT.banners, areas: { ...X.areas, ...P2_TEXT.areas }, sections: { ...X.sections, ...P2_TEXT.sections }, boss: { ...X.boss, ...P2_TEXT.boss },
      attacks: P2_TEXT.attacks, kinds: P2_TEXT.kinds, toasts: P2_TEXT.toasts, system: { ...X.system, ...P2_TEXT.system }, screens: { ...X.screens, ...P2_TEXT.screens }, prompts: { ...X.prompts, ...P2_TEXT.prompts },
      endings: { r1: X.ending, ...P2_TEXT.endings }, shots: { ...X.shots, ...P2_TEXT.shots }, music: { ...X.music, ...P2_TEXT.music },
    },
    // the convent is a place now (it was a name far off); the road to it goes over the hill
    MAP: { ...M, rings: P.rings, areas: { ...M.areas, ...P.areas }, places: [...M.places.filter((p) => !own.has(p.id)), ...P.places], roads: [...M.roads.filter((r) => !own.has(r[1])), ...P.roads], bells: [...M.bells, ...P.bells], goals: { ...M.goals, ...P.goals } },
  };
  return piece >= 4 ? withFour(two) : two;
}
/** PIECE 4: three rows of the older pieces fall silent while the new chapter has the same press (PIECE4.md 10.2). The rows themselves stay as they are in events.js and p2_events.js:
 *  the smith tonight belongs to ev6_pot … ev6_hammer from p4_open on until the hammer is home (then his old hint about the grip is a variant of his plain talk: one press, one answer); the smith of 1697 is at the fort all that while; the inn's table waits for five bowls */
const OVER4 = { ev_smithy_now: { ifAny: ['!p4_open', 'p4_hammer_home'] }, ev4_talk_hadwin: { also: ['!p4_open'] }, ev4_inn_again: { also: ['!p4_inn_night_2'], ifAny: ['!p4_hammer_home', 'done:ev6_inn_night'] } };
const over4 = (e) => { const o = OVER4[e.id]; return !o ? e : { ...e, ...(o.also ? { if: [...(e.if ?? []), ...o.also] } : null), ...(o.ifAny ? { ifAny: o.ifAny } : null) }; };
/** piece 4 over piece 2. While its tables are empty the result is equal to makeStory(2). A map place of piece 4 stands in the place of an older one of the same id, and so do the roads to it */
function withFour(S) {
  const M = S.MAP, X = S.TEXT, P = P4_MAP, T = P4_TEXT, own = new Set(P.places.map((p) => p.id)), to = new Set(P.roads.map((r) => r[1])), text = {};
  for (const k of ['chapters', 'banners', 'areas', 'sections', 'boss', 'attacks', 'kinds', 'toasts', 'system', 'screens', 'prompts', 'endings', 'shots', 'music']) text[k] = { ...X[k], ...T[k] };
  return {
    ...S, PEOPLE: { ...S.PEOPLE, ...(P4_EVENTS.length ? { hadwin1: { ...S.PEOPLE.hadwin1, moods: { ...S.PEOPLE.hadwin1.moods, laugh: 'hadwin1__laugh' } } } : {}), ...P4_PEOPLE },
    DIALOGS: { ...S.DIALOGS, ...Object.fromEntries(Object.entries(P4_FRONT).map(([k, v]) => [k, [...v, ...S.DIALOGS[k]]])), ...P4_DIALOGS }, EVENTS: P4_EVENTS.length ? [...S.EVENTS.map(over4), ...P4_EVENTS] : S.EVENTS, ITEMS: { ...S.ITEMS, ...P4_ITEMS }, OBJECTIVES: { ...S.OBJECTIVES, ...P4_OBJECTIVES },
    CHRONICLE: { ...S.CHRONICLE, ...P4_CHRONICLE }, FLAGS: { ...S.FLAGS, ...P4_FLAGS }, LETTERS: [...S.LETTERS, ...P4_LETTERS], GROWTH: P4_GROWTH ?? S.GROWTH, TEXT: { ...X, ...text },
    MAP: { ...M, rings: P.rings ?? M.rings, areas: { ...M.areas, ...P.areas }, places: [...M.places.filter((p) => !own.has(p.id)), ...P.places], roads: [...M.roads.filter((r) => !to.has(r[1])), ...P.roads], bells: [...M.bells, ...P.bells], goals: { ...M.goals, ...P.goals } },
  };
}

export const STORY = makeStory(PIECE);
export { createStory };
export default STORY;
