// v2g films of chapter 5, second half (PIECE 4, STAGE; docs/v2/PIECE4.md 8.4, 9 `shots`, rows 51 to 93). Same form as films4.js; films.js takes FILMS4B in, films2.js PAGES4B.
// The heights of the forge: the hall of the anvil 0, the rail 450. Everything looks north. Nothing the story needs may live in here: a film whose people are missing falls back to its places and never throws.
import { ThreeLine, MOUTH } from './threeline.js';

const snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } }, shake = (d, k) => d.sc.fx?.feel.addTrauma(k);
/** a person who is here, or null */
const man = (d, id) => { const p = d.sc.people.byId(id); return p && p.on ? p : null; };
/** he stands there now, looking at (fx, fz), whatever he did before */
const stand = (d, p, x, z, fx, fz) => { if (!p) return; d.host._place(p, x, z); p.put = true; const l = Math.hypot(fx - x, fz - z) || 1; p.a3.dx = p.hx = (fx - x) / l; p.a3.dz = p.hz = (fz - z) / l; p.face = null; };

// ───────── the three in one line: hunter, smith, furnace (threeline.js) ─────────
const LH = [1398, 2222], LS = [1446, 2332];
const HOLD = [[1318, 138, 2116], [1322, 136, 2126], [1428, 92, 2310], [1430, 92, 2312]];

export const FILMS4B = {
  // the furnace opens white; a burning chain has the smith's waist; three in one line, sliding. The last picture stays through the hold (dir.stays)
  chain_takes: (d) => {
    const p = man(d, 'hadwin1'); if (!p) return [[3, [1330, 150, 2060], [1340, 140, 2110], [1500, 80, 2560], [1500, 80, 2560]]];
    const T = d.line3 ??= new ThreeLine(d.sc), line = { hero: 'hauled_line', act: { hadwin1: 'point' }, per: (q, u, dt) => { T.slide(5 * dt); T.tick(dt); } };
    d.mark(LH[0], LH[1], LS[0], LS[1]); stand(d, p, LS[0], LS[1], LH[0], LH[1]); d.stays = true;
    return [
      [2, [1420, 120, 2300], [1440, 112, 2330], [1500, 84, 2580], [1500, 84, 2580], { ...line, on: () => { T.on(p); shake(d, 0.4); } }],
      [2.6, [1200, 150, 2230], [1216, 144, 2244], [1450, 70, 2350], [1452, 70, 2352], line],
      [2.6, ...HOLD, line],
    ];
  },
};

export const PAGES4B = {};
