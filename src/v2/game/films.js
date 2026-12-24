// v2g films — the great moments of the chapter as a few moving pictures each (stagecam.js plays them over the `camera` steps of the story; one touch ends one).
// FILMS[name of the shot] or FILMS['name:seconds of the step'] = (dir, hero) -> [[seconds, eye from, eye to, look from, look to, { on, per, end }], …]. World px, +x east, +y up, +z north.
//   on = when the picture begins, per(dir, 0..1, dt) = every tick, end = when it is over; the list's own `fin` = when the film is over or was ended by a touch. Nothing the
//   story needs may live in here: a film that cannot be made, or is ended by a touch, changes nothing but the picture.
// Everything looks north: the world and the sky are built to be seen from the south. The last picture stays, slower and slower, under the narrator's lines.
import { FILMS2 } from './films2.js';   // PIECE 2
import { FILMS4 } from './films4.js';   // PIECE 4
import { FILMS4B } from './films4b.js';   // PIECE 4, second half
const near = (h, x, z, r) => !!h && Math.abs(h.x - x) < r && Math.abs(h.z - z) < r;
const TOP = 680;   // the floor of the bell chamber (world/belltower.js)
const shake = (d, k) => d.sc.fx?.feel.addTrauma(k), snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } };

/** the three pictures at the big bell before a hundred years go by: he or she who stays, he or she who goes, the bell between them */
const atBell = (d, h) => {
  if (!near(h, 4200, 1420, 330)) return null;   // (another bell: the old picture)
  const on = (id) => { const p = d.sc.people.byId(id); return p && p.on && near(p, 4200, 1436, 150) ? p : null; }, L = on('lotte'), E = on('elise');
  const bell = [1.2, [4128, 168, 1286], [4142, 170, 1304], [4200, 186, 1450], [4200, 192, 1450]];
  const face = (p, y, w) => { const s = p.x < 4200 ? 1 : -1; return [w, [p.x + s * 74, 84 + y + 6, p.z - 128], [p.x + s * 66, 84 + y + 5, p.z - 112], [p.x + s * 14, 84 + y - 10, p.z], [p.x + s * 12, 84 + y - 8, p.z]]; };
  return [bell, L ? face(L, 104, 1.1) : [1.1, [h.x - 118, h.y + 118, h.z - 142], [h.x - 104, h.y + 118, h.z - 126], [h.x - 6, h.y + 98, h.z], [h.x - 4, h.y + 100, h.z]], ...(E ? [face(E, 84, 1.1)] : []), [1.3, [4192, 238, 1112], [4192, 232, 1136], [4200, 170, 1440], [4200, 172, 1440]]];
};

/** she stays where she is while a film looks at her (the rules let a boss drift) */
const pin = (q) => { const x = q.x, z = q.z; return () => { q.x = x; q.z = z; q.vx = 0; q.vz = 0; }; };

export const FILMS = {
  // ───────── the opening: the burning street, the dead in it, the red moon ─────────
  moon_bell: () => [
    [2.9, [-190, 330, -430], [-50, 266, -336], [500, 92, 350], [560, 96, 340]],
    [2.3, [236, 44, 34], [318, 54, 46], [900, 92, 330], [930, 96, 320]],
    [3.8, [210, 176, -1330], [330, 206, -1090], [240, 330, 200], [330, 330, 200]],
  ],
  // the first bell he hears: the bell itself, then where it stands over the square
  'moon_bell:4': () => [
    [2, [4122, 166, 1280], [4146, 170, 1308], [4200, 182, 1450], [4200, 192, 1450]],
    [2.6, [3250, 430, -330], [3380, 396, -190], [3990, 120, 1300], [4010, 150, 1320]],
  ],
  // ───────── the tower bell cracks; the floor goes ─────────
  bell_crack: (d) => [
    [1.7, [296, TOP + 122, 950], [310, TOP + 140, 1002], [372, TOP + 180, 1180], [372, TOP + 184, 1180], { on: () => { shake(d, 0.5); }, per: (q, u) => { if (u > 0.3 && u < 0.34) shake(q, 0.12); } }],
    [1.6, [64, TOP + 142, 752], [116, TOP + 138, 806], [330, TOP + 112, 1200], [336, TOP + 108, 1200]],
    [1.7, [286, TOP + 26, 846], [280, TOP + 34, 868], [350, TOP + 196, 1180], [356, TOP + 216, 1180]],
  ],
  fall: (d, h) => {
    const p = d.sc.people.byId('elise'), ex = p && p.on ? p.x : h.x, ez = p && p.on ? p.z : h.z, mx = (h.x + ex) / 2, mz = (h.z + ez) / 2;
    return [
      [1.3, [mx + 20, TOP + 330, mz - 120], [mx + 10, TOP + 236, mz - 96], [mx, TOP + 20, mz], [mx, TOP + 30, mz], { on: () => shake(d, 0.6), hero: 'point', act: { elise: 'cast_channel' } }],
      [1.2, [mx - 40, TOP + 34, mz - 226], [mx - 30, TOP + 46, mz - 196], [mx, TOP + 74, mz], [mx, TOP + 70, mz], { on: () => shake(d, 0.45), hero: 'point', act: { elise: 'cast_channel' } }],
      [1.4, [338, TOP + 168, 1010], [346, TOP + 22, 992], [366, TOP + 214, 1180], [366, TOP + 236, 1180], { on: () => { shake(d, 0.6); d.sc.fx?.feel.flash(1, 1, 1, 0.5); } }],
    ];
  },
  // the same place a hundred years before: the square in its lights, the church, the bell and who stands at it
  wake_past: () => [
    [2.2, [3270, 400, -300], [3420, 352, -150], [3990, 120, 1300], [4000, 130, 1300]],
    [1.7, [3690, 36, 560], [3730, 44, 640], [3990, 160, 1500], [3990, 176, 1500]],
    [1.8, [3946, 126, 1130], [3968, 134, 1166], [4180, 250, 1600], [4176, 226, 1580]],
  ],
  // ───────── a hundred years go by ─────────
  years: atBell,
  // ───────── the queen ─────────
  banshee_song: (d) => {
    const q = d.boss(); if (!q) return null; const y0 = q.y, still = pin(q), G = [
      [2.2, [548, 116, 2952], [566, 108, 3060], [604, 92, 3560], [604, 96, 3560], { on: () => { q.alpha = 0; }, per: () => { q.alpha = 0; still(); } }],
      [2.5, [q.x - 74, 30, q.z - 236], [q.x - 58, 46, q.z - 218], [q.x, 34, q.z], [q.x, 124, q.z], { on: () => { snd(d, 'queen.sweep'); d.host.api.fx('queen.aura', { x: q.x, y: 10, z: q.z, dx: 0, dz: -1, pow: 1 }); }, per: (s, u) => { still(); const k = 1 - (1 - u) * (1 - u); q.alpha = Math.min(1, 0.15 + k * 1.1); q.y = y0 - 172 * (1 - k); } }],
      [3, [q.x + 62, 158, q.z - 224], [q.x + 40, 166, q.z - 152], [q.x + 6, 150, q.z], [q.x + 4, 147, q.z], { on: () => { q.alpha = 1; q.y = y0; snd(d, 'queen.scream'); const T = d.host.STORY.TEXT?.boss?.banshee_queen; d.name(T?.name ?? q.def.name, T?.sub ?? '', 3.4); }, per: still }]];
    G.fin = () => { q.alpha = 1; q.y = y0; }; return G;
  },
  // she has torn through the bell into the other night (chapter.js; the two pictures before this one are the director's: stagecam.js `tear`)
  'banshee_song:2.4': (d, h) => [
    [2.4, [h.x - 60, h.y + 150, h.z - 236], [h.x - 48, h.y + 136, h.z - 196], [1000, 96, 3260], [1040, 104, 3260], { on: () => snd(d, 'bell.toll', 0.4) }],
  ],
  // she kneels
  'banshee_song:1.9': (d) => { const q = d.boss(); return q ? [
    [0.9, [q.x - 150, 220, q.z - 300], [q.x - 130, 196, q.z - 262], [q.x, 70, q.z], [q.x, 74, q.z], { per: pin(q) }],
    [1, [q.x + 70, 78, q.z - 206], [q.x + 60, 82, q.z - 178], [q.x, 92, q.z], [q.x, 94, q.z], { per: pin(q) }],
  ] : null; },
  // the bell of light tolls three times over her, and she goes
  'banshee_song:3.9': (d) => { const q = d.boss(); return q ? [
    [1.3, [q.x - 66, 58, q.z - 236], [q.x - 54, 66, q.z - 204], [q.x, 104, q.z], [q.x, 116, q.z], { per: pin(q) }],
    [1.3, [q.x - 250, 330, q.z - 430], [q.x - 220, 306, q.z - 390], [q.x, 96, q.z], [q.x, 110, q.z], { per: pin(q) }],
    [1.6, [q.x + 74, 112, q.z - 214], [q.x + 60, 128, q.z - 182], [q.x, 116, q.z], [q.x, 176, q.z], { per: pin(q) }],
  ] : null; },
  // ───────── two keepers, a hundred years apart ─────────
  'two_keepers:5': () => [
    [1.6, [4186, 194, 1306], [4174, 192, 1322], [4118, 178, 1436], [4116, 180, 1436]],
    [1.6, [4218, 176, 1310], [4228, 174, 1324], [4282, 158, 1436], [4284, 160, 1436]],
    [2, [4192, 238, 1112], [4192, 228, 1156], [4200, 170, 1440], [4200, 174, 1440]],
  ],
  // tonight: the same picture, and nobody stands where Lotte stood
  'two_keepers:3.2': () => [
    [1.9, [4192, 238, 1112], [4192, 232, 1136], [4200, 170, 1440], [4200, 172, 1440]],
    [1.7, [4212, 178, 1300], [4226, 174, 1318], [4280, 158, 1436], [4284, 160, 1436]],
  ],
  // the ring of the bell goes out: the bell, the church front, the street, the roofs under the moon
  'ring_widen:9': () => [
    [1.9, [4060, 176, 1166], [4080, 182, 1196], [4200, 186, 1450], [4200, 190, 1450]],
    [3, [3700, 64, 690], [3590, 330, 420], [4040, 176, 1480], [4040, 156, 1480]],
    [2.4, [980, 280, -480], [1140, 318, -540], [2090, 146, 400], [2130, 190, 400]],
    [2.6, [3330, 380, -260], [3200, 520, -470], [3990, 150, 1300], [3990, 420, 1500]],
  ],
  // the hunters' table before the little tavern: the lit window, then the three bowls and the empty chair (the narrator's line lies over this one)
  table: () => [
    [1.4, [1790, 150, -40], [1812, 142, 0], [1880, 70, 280], [1884, 66, 280]],
    [2.8, [1852, 116, 100], [1872, 106, 126], [1935, 44, 250], [1937, 44, 248]],
  ],
  // the inn, and its lit window
  'inn_window:3.6': () => [
    [1.6, [1540, 170, -190], [1576, 154, -136], [1720, 116, 300], [1716, 112, 300]],
    [2.4, [1664, 94, 6], [1680, 89, 84], [1706, 82, 300], [1706, 80, 300]],
  ],
  'two_keepers:2.6': () => [
    [2.6, [4204, 226, 1150], [4186, 258, 1074], [4200, 172, 1440], [4190, 178, 1440]],
  ],
  ...FILMS2, ...FILMS4, ...FILMS4B,
};
