// v2g films of chapter 5, second half (PIECE 4, STAGE; docs/v2/PIECE4.md 8.4, 9 `shots`, rows 51 to 93). Same form as films4.js; films.js takes FILMS4B in, films2.js PAGES4B.
// The heights of the forge: the hall of the anvil 0, the rail 450. Everything looks north. Nothing the story needs may live in here: a film whose people are missing falls back to its places and never throws.
import { ThreeLine, MOUTH, emptyHand } from './threeline.js';

const snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } }, shake = (d, k) => d.sc.fx?.feel.addTrauma(k);
/** a person who is here, or null */
const man = (d, id) => { const p = d.sc.people.byId(id); return p && p.on ? p : null; };
/** he stands there now, looking at (fx, fz), whatever he did before */
const stand = (d, p, x, z, fx, fz) => { if (!p) return; d.host._place(p, x, z); p.put = true; const l = Math.hypot(fx - x, fz - z) || 1; p.a3.dx = p.hx = (fx - x) / l; p.a3.dz = p.hz = (fz - z) / l; p.face = null; };

// ───────── the three in one line: hunter, smith, furnace (threeline.js) ─────────
const EH = [1345, 2025], ES = [1428, 2008];   // where the pot is shown: the hunter before the hearth, the smith before him
const LH = [1398, 2222], LS = [1446, 2332];
const HOLD = [[1312, 96, 2186], [1317, 96, 2190], [1417, 72, 2276], [1420, 72, 2278]];
/** the picture is given back: whip and chain are gone (stagecam.js calls it when it lets go of the people) */
const unline = (d) => { d.stays = false; d.line3?.off(); };
/** the fire-pot at hand for this body; then (a3) => … when it is there */
const potFor = (d, a3, then) => { if (!a3) return; if (a3.potG) { then?.(a3); return; } const w = d.sc.W; try { d.sc.cast.pot(a3).then(() => { if (d.sc.W === w) then?.(a3); }).catch(() => {}); } catch { /* no pot */ } };

export const FILMS4B = {
  // the furnace opens white; a burning chain has the smith's waist; three in one line, sliding. The last picture stays through the hold (dir.stays)
  chain_takes: (d) => {
    const p = man(d, 'hadwin1'); if (!p) return [[3, [1330, 150, 2060], [1340, 140, 2110], [1500, 80, 2560], [1500, 80, 2560]]];
    const T = d.line3 ??= new ThreeLine(d.sc), line = { hero: 'hauled_line', act: { hadwin1: 'push' }, per: (q, u, dt) => { T.slide(5 * dt); T.tick(dt); } };
    d.mark(LH[0], LH[1], LS[0], LS[1]); stand(d, p, LS[0], LS[1], LH[0], LH[1]); potFor(d, d.sc.heroA);
    return [
      [2, [1420, 120, 2300], [1440, 112, 2330], [1500, 84, 2580], [1500, 84, 2580], { ...line, on: () => { d.stays = true; T.on(p); d.undo = unline; shake(d, 0.4); } }],
      [2.6, [1200, 150, 2230], [1216, 144, 2244], [1450, 70, 2350], [1452, 70, 2352], line],
      [2.6, ...HOLD, line],
    ];
  },
  // no sound: the lid of the old pot opens, the coals are alive, his thumb on the worn stamp; behind him the same pot, new. The smith looks down, looks up and laughs
  ember_shown: (d) => {
    const p = man(d, 'hadwin1'), a = d.sc.heroA; d.mark(EH[0], EH[1], ES[0], ES[1]); stand(d, p, ES[0], ES[1], EH[0], EH[1]);
    const lid = (k) => { if (a && a.potG) a.lid = k; }, act = p ? { hadwin1: 'laugh' } : undefined;
    return [
      [3.2, [1396, 92, 1948], [1390, 90, 1956], [1340, 66, 2030], [1338, 68, 2032], { on: () => { let up = true; const whip = emptyHand(d.sc); d.undo = () => { up = false; if (a) a.pot(''); whip(); }; potFor(d, a, () => { if (up) { a.pot('stamp'); a.lid = 0; } }); }, per: (q, u) => lid((u - 0.2) / 0.35) }],
      [4.4, [1350, 104, 1918], [1354, 102, 1926], [1420, 88, 2010], [1420, 89, 2010], { act, per: () => lid(1) }],
    ];
  },
};

export const PAGES4B = {};
