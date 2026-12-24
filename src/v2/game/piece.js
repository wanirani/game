// Which chapters this game has (docs/v2/PIECE2.md 10.4, 11.4; DATA_FORMAT 15). One answer for the scene, the title and the saved places:
//   ?piece=2 in the address (tools, proofs) · else localStorage 'bn.v2.piece' · else PIECE of src/v2/data/index.js (what the app was built with)
// 1 = chapter 1 alone, 2 = with 「장미 수녀원」, 4 = with 「새벽의 서약」 too (there is no 3; a number that is not in PIECES is passed over). Asked once for a page: the story object of a piece is made once and everybody holds the same one.
import { PIECE, makeStory } from '../data/index.js';
import { P2_PLAY_EVENTS, P2_TEXT } from '../data/p2_tables.js';
import { P4_PLAY_EVENTS } from '../data/p4_tables.js';

/** the pieces there are */
export const PIECES = [1, 2, 4];
/** the story's end step ['end', id] -> its strip in TEXT.chapters (closing banner, head of the ending's card); every other id: 'end', the first one */
export const END_CARDS = { r2: 'end2', r4: 'end4' };

let piece = 0; const made = new Map();
const num = (v) => PIECES.find((n) => String(n) === v) ?? 0;
export function pieceOf() {
  if (piece) return piece;
  try { piece = num(new URLSearchParams(globalThis.location?.search ?? '').get('piece')); } catch { piece = 0; }
  if (!piece) { try { piece = num(globalThis.localStorage?.getItem('bn.v2.piece') ?? null); } catch { piece = 0; } }
  return (piece = piece || PIECE);
}
/** the story's tables of a piece (no argument = this page's) */
export function storyOf(n = pieceOf()) { if (!made.has(n)) made.set(n, makeStory(n)); return made.get(n); }
/** two lines: the saved game was made by a newer app (also said by an app that has chapter 1 alone) */
export const NEWER_SAVE = P2_TEXT.system.newer_save;
/** the rules' events that carry ONE plain object (PLAY_API 16): it is the event's data as it is; every other rule event goes to the story as the array [a, b, c, d] */
const OBJ = new Set([...P2_PLAY_EVENTS, ...P4_PLAY_EVENTS]);
export function playData(name, a, b, c, d) { return OBJ.has(name) && (a === undefined || (a !== null && typeof a === 'object' && Object.getPrototypeOf(a) === Object.prototype)) ? a ?? {} : [a, b, c, d]; }
/** does this app understand the saved game? false: a place it does not know, or a chapter has begun that this app does not have (chapter 2 in piece 1, chapter 5 in pieces 1 and 2). Such a save is shown and left alone. */
export function understands(o, n = pieceOf()) {
  const A = storyOf(n).TEXT.areas, s = o?.story ?? {}, known = (a) => typeof a !== 'string' || Object.prototype.hasOwnProperty.call(A, a) || a === 'slice0';
  if (!known(o?.area) || !known(s.area)) return false;
  if (n < 4 && ((Array.isArray(s.done) && s.done.includes('ev6_open')) || (s.flags && s.flags.p4_open))) return false;
  return n >= 2 || !((Array.isArray(s.done) && s.done.includes('ev4_open')) || (s.flags && s.flags.p2_open));
}
