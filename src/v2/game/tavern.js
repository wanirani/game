// v2g - EDMUND'S TABLE BEFORE THE SMALL TAVERN OF 1697 (MEND 3, PEOPLE): who sits where in its three talks, and their pictures. films2.js takes this list into PAGES (same form).
//   「앉아라. 수프가 식는다.」: from that page on Kael sits on the chair that was empty, Edmund on the bench beside Agnes. Wolfram stands at the end of the table (people.js `scene`).
//   They get up under the cut that gives the picture back (the step ['camera', null] of ev_table and ev_knot -> stagecam.js getUp); he stands then beside the chair, where he can walk on.
// The table: src/v2/env/props6.js huntertable at (1932, 258): board 45 high, x 1894 .. 1970, z 242 .. 274 · bench at the wall z 277 .. 286, top 25.4 · the chair (1952, 227), a little turned, top 26.
import { seatOf } from '../char3d/seats.js';

const BENCH = { bench: 25.4, board: 45, edge: 15 }, CHAIR = { bench: 26, board: 45, edge: 24 };
/** where the hips are (world px): Edmund, Kael, and the place he stands at before and after */
export const TAVERN = { edmund: [1906, 289], chair: [1953.8, 218.2], turn: [-0.199, 0.98], stand: [1988, 204], wolfram: [1846, 262], agnes: [1951, 289] };

const here = (d) => d.sc.area?.id === 'eshville_past' && d.sc.people.byId('edmund')?.on;
/** all in their places; sits = Kael on his chair too */
function seat(d, sits) {
  const T = TAVERN, w = d.sc.people.byId('wolfram'); if (w) { w.on = true; w.fresh = false; w.x = T.wolfram[0]; w.z = T.wolfram[1]; w.a3.dx = 0.93; w.a3.dz = -0.37; }
  d.seatFor('edmund', T.edmund[0], T.edmund[1], 0, -1, 'board', BENCH); d.mark(T.stand[0], T.stand[1], 1932, 262); if (sits) sit(d);
}
function sit(d) { d.sit(TAVERN.chair[0], TAVERN.chair[1], TAVERN.turn[0], TAVERN.turn[1], 'board', CHAIR); }
const talks = (d) => { const p = d.sc.people.byId('edmund'); return p ? seatOf(p.a3, 'talk', BENCH) : 'idle'; }, says = (d) => seatOf(d.sc.heroA, 'talk', CHAIR);

const LOW = { near: 22 };   // (the eye stands close to somebody)
const ALL = [[1842, 112, 84], [1848, 106, 96], [1914, 56, 262], [1916, 58, 262]];          // the table, the wall, the street's light: everybody whole
const ED = [[1944, 84, 176], [1941, 83, 183], [1903, 70, 284], [1903, 70, 284]];           // Edmund across the board
const KA = [[1897, 88, 262], [1899, 87, 261], [1953, 71, 224], [1953, 71, 224]];            // Kael, past Edmund's shoulder
const WO = [[1944, 96, 178], [1940, 95, 183], [1864, 86, 266], [1864, 86, 266]];            // Wolfram, Edmund before him
const AG = [[1930, 86, 184], [1931, 85, 190], [1951, 70, 284], [1951, 70, 284]];            // Agnes over the candle

export const TAVERN_PAGES = {
  'table.scene': (d) => { if (!here(d)) return []; seat(d, false); const E = { act: { edmund: talks(d) } }; return [
    ALL, [...ED, { ...E, on: () => sit(d) }], [...WO, { act: { wolfram: 'talk2' } }], [...ED, E], [...KA, LOW], [...KA, { ...LOW, hero: says(d) }],
  ]; },
  'table.bell': (d) => { if (!here(d)) return []; seat(d, true); return [[...ED, { act: { edmund: talks(d) } }], [...KA, { ...LOW, hero: says(d) }]]; },
  'table.knot': (d) => { if (!here(d)) return []; seat(d, true); const E = { act: { edmund: talks(d) } }; return [
    [...ALL, E], [...KA, { ...LOW, hero: says(d) }], [...ED, E], [...WO, { act: { wolfram: 'talk2' } }], 'keep', [...ED, E], AG,
  ]; },
};
