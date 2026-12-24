// v2g films of chapter 2 (PIECE 2, STAGE; docs/v2/PIECE2.md 8.4). Same form as films.js, which takes this list in.
//   FILMS2[name] = (dir, hero) -> pictures of a film.
//   PAGES[set of the dialogue] = (dir, hero) -> [picture of page 1, …] = [eye from, eye to, look from, look to, { hero, act, secs, on }] · 'keep' = the picture before stays ·
//   null = the director looks for a place himself (stagecam.js). The function runs once, under the cut to the first page: marks and seats are taken in it.
//   MEND 3: TO[set] = { number of the page (from 0): who is spoken to } where the director could not know it; an option { see: [x, z] } turns the speaker to the thing he names.
// Everything looks north. Nothing the story needs may live in here.

import { TAVERN_PAGES } from './tavern.js';
import { PAGES4 } from './films4.js';   // PIECE 4
import { PAGES4B, TO4B } from './films4b.js';   // PIECE 4, second half
import { drop } from './feather.js';   // MEND 3 (PEOPLE): Edmund's table
/** v held between a and b */
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } };

// ───────── the mirror room: where the two end, and what is seen of it ─────────
const SHE = [10706, 1082], HE = [10606, 1028];
/** her last minutes: both on their marks, she on her knees, he upright before her */
const lastMarks = (d) => { const e = d.boss(); if (!e) return; if (d.held.e === null) d.hold(e, 0.3); d.holdAt(SHE[0], SHE[1], HE[0] + 20, HE[1] - 40, 0.42); d.mark(HE[0], HE[1], SHE[0], SHE[1]); };
/** the last ring falls: the picture cuts to the middle of the room in the same moment, so both stand there before the bell of light is drawn over her (where the last blow fell he may have hidden her, or the wall of the next room) */
export const lastPlace = (d, e) => { e.x = e._px = SHE[0]; e.z = e._pz = SHE[1]; d.mark(HE[0], HE[1], SHE[0], SHE[1]); };
const WINDOW = [[10692, 246, 1196], [10688, 254, 1236], [10680, 276, 1480], [10680, 280, 1480]];

// ───────── the long table: the same pictures in both nights ─────────
const TABLE = [[8290, 156, 640], [8290, 138, 710], [8290, 56, 1110], [8290, 58, 1110]], ALONG = [[7930, 106, 1112], [7970, 96, 1112], [8330, 40, 1112], [8330, 44, 1112]], BOWL = [[8052, 104, 1018], [8062, 99, 1026], [8156, 56, 1090], [8156, 56, 1090]];
/** the evening of 1697: everybody in her place - the places in which that evening still stands a hundred years later (world/convent.js stilled) */
const supper = (d) => {
  if (d.sc.area?.id !== 'convent_past') return; d.mark(8150, 1006, 8150, 1110); d.sit(8150, 1060, 0, 1);
  d.seatFor('agnes', 8250, 1160, 0, -1, 'talk'); d.seatFor('sister_young', 8136, 1160, 0, -1, 'hands'); d.seatFor('sister_table', 8420, 1060, 0, 1, 'eat'); d.seatFor('sister_cat', 8230, 1060, 0, 1, 'bowl'); d.seatFor('sister_cart', 8600, 1060, 0, 1, 'board'); d.seatFor('sister_ward', 8640, 1160, 0, -1, 'eat');
};

// ───────── the side altar: one frame, a hundred years apart ─────────
const CASE = [[6550, 96, 1118], [6550, 92, 1136], [6551, 80, 1254], [6551, 80, 1254]];
/** the anchor bell: one person left of it, one right - the same picture in both nights */
const ANCHOR = [[10706, 120, 960], [10706, 112, 1000], [10706, 96, 1320], [10706, 100, 1320]];
/** nearer: the bell swinging over the hands that pull it */
const BELL = [[10703, 96, 1236], [10702, 98, 1250], [10702, 101, 1430], [10701, 103, 1430]];
/** at the rail, both fists on the rope (stagecam.js ring) */
const atBell = (d, id, kind) => { d.ring(id, 10739, 1377, -0.82, 0.57, kind); };
/** he alone, the bell behind him: from this side neither the shutter nor the sisters who wait stand cut in the picture */
const KAEL_BELL = [[10640, 98, 1186], [10642, 98, 1192], [10664, 86, 1304], [10664, 86, 1304]];
/** the stroke seen: one ring of light from the mouth of the bell */
const rings = (d, r) => { try { d.sc.cx?.ringAt?.(10680, 84, 1440, r); } catch { /* no effects */ } };
const atAnchor = (d, id) => { d.mark(10652, 1304, 10770, 1310); d.put(id, 10768, 1312, 10652, 1304); };

/** the two pictures in the glass (assets/v2/env/glass_hill.webp: left and right half), painted in the game's own hill of 1697 */
let hillIm = null;
const hill = (g, k) => { if (!g || !g.picture) return; if (!hillIm) { hillIm = new Image(); hillIm.src = 'assets/v2/env/glass_hill.webp'; }
  const put = () => { const c = document.createElement('canvas'), w = hillIm.width / 2; c.width = w; c.height = hillIm.height; c.getContext('2d').drawImage(hillIm, k * w, 0, w, c.height, 0, 0, w, c.height); if (g.held !== true) { g.held = true; g.list = g.list.filter((q) => q.id === 'b3'); } g.picture('b3', c); };   // (one texture of glasses is drawn in a frame: while this picture hangs the three others are out of the list)
  if (hillIm.complete && hillIm.width) put(); else hillIm.addEventListener('load', put, { once: true }); };

const glassBack = (g) => { if (g && g.held === true) { g.held = false; g.clear(); } };   // her four faces again

// ───────── the inn: the two across the table ─────────
// MEND 3 (a table must read as a table): from the free corner of the room, so that bench, knees, shoes and the end of the board are seen; from the board's end one looked along the planks and both were cut off at the hip
const INN_TWO = [[656, 79, 18], [650, 78, 28], [534, 46, 262], [534, 46, 262]], INN_FIRE = [[700, 70, 200], [694, 69, 202], [500, 45, 238], [500, 45, 238]];
const inn = (d) => { if (d.sc.area?.id !== 'inn_now') return; d.mark(502, 160, 502, 262); d.sit(502, 212, 0, 1); d.seatFor('sera', 500, 312, 0, -1, 'bowl'); d.put('marta', 604, 330, 566, 150); const m = d.sc.people.byId('marta'); if (m) m.turns = false; };   // (she stays with her face to the table; she used to turn her back on her last line)

// ───────── MEND 3: somebody stands in the glass of the corridor ─────────
/** the photograph of that night with a dim shape in it: a veil, a pale face, two eyes that look out. All the corridor's glasses move to the one canvas (one texture of glasses is drawn in a frame); when the talk is over they are photographs again */
const FIGURE = 'm3'; let nunIm = null;
const inGlass = (d) => {
  const g = d.sc.glass, f = g && g.list.find((q) => q.id === FIGURE), im = f && f.src && f.src.im; if (!im || d.sc.area?.id !== 'convent_now') return; const key = d.setKey;
  if (nunIm === null) { nunIm = new Image(); nunIm.src = 'assets/v2/portraits/nun.webp'; }
  const put = () => {
    if (d.setKey !== key || d.mode !== 'talk') return; const W = 192, H = 336, c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = n.width = W; c.height = n.height = H; const x = c.getContext('2d'), y = n.getContext('2d'), h = 262, w = nunIm.width / nunIm.height * h, X = 104, Y = 92;
    y.drawImage(nunIm, X - w / 2, Y, w, h); y.globalCompositeOperation = 'source-atop'; y.fillStyle = 'rgba(16,26,48,.62)'; y.fillRect(0, 0, W, H);   // the cold of the other side
    let q = y.createRadialGradient(X, Y + 62, 8, X, Y + 62, 74); q.addColorStop(0, 'rgba(150,190,235,.34)'); q.addColorStop(1, 'rgba(8,12,24,.5)'); y.fillStyle = q; y.fillRect(0, 0, W, H);
    y.globalCompositeOperation = 'destination-in'; q = y.createLinearGradient(0, Y + 110, 0, H - 8); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = q; y.fillRect(0, 0, W, H);   // below she is lost in the dark of the glass
    ['m1', 'm2', 'm3', 'm4'].forEach((id, i) => { x.drawImage(im, i * W, 0, W, H, 0, 0, W, H); if (id === FIGURE) { x.fillStyle = 'rgba(8,12,24,.45)'; x.fillRect(0, 0, W, H); x.drawImage(n, 0, 0); } g.picture(id, c); });
    d.undo = () => { g.clear(); };
  };
  if (nunIm.complete && nunIm.width) put(); else nunIm.addEventListener('load', put, { once: true });
};

/** the two before the glass at x = m, seen from the far side of it: she nearer, he behind her, the glass at the right (the marks are taken under the cut) */
const atGlass = (d, m, on) => [[m + 150, 106, 1000], [m + 143, 105, 1008], [m - 40, 90, 1206], [m - 40, 90, 1206], { see: [m, 1262], on: () => { d.mark(m - 176, 1150, m, 1262); d.beside(m - 88, 1178); on?.(); } }];

/** whom a line is said to, where the director could not know it: set -> { page from 0: id } */
export const TO = {
  'elise.asleep': { 1: 'elise' }, 'church.meet': { 4: 'elise' }, 'tower.top': { 1: 'elise' }, 'bell.first': { 2: 'lotte' },
  ...TO4B,
};

export const FILMS2 = {
  // the broken bridge: fog and wind, low behind him, and up to the post that waits without a bell
  bridge_gap: (d, h) => { const x = cl(h.x, 720, 840); d.mark(x, 1012, x + 10, 1400); return [
    [2.4, [x - 150, 250, 690], [x - 120, 226, 730], [790, 0, 1190], [790, 4, 1190]],
    [2.6, [x - 62, 88, 884], [x - 56, 82, 900], [820, 66, 1330], [836, 70, 1330]],
    [2.4, [850, 96, 1130], [862, 108, 1160], [900, 96, 1396], [900, 112, 1396]],
  ]; },
  // the deed: the bell hangs there alone, and the hundred years run over it
  // (chapter 1, the graveyard: the same deed at the road bell before the crypt, so that the bell hangs there when the two speak of it)
  bell_post: (d) => { if (d.sc.area?.id === 'graveyard_past') return [[2.4, [556, 214, 1716], [553, 218, 1734], [532, 262, 1937], [532, 262, 1937]]]; d.mark(860, 1404, 940, 1424); return [
    [3.4, [968, 112, 1240], [966, 114, 1246], [966, 128, 1424], [966, 128, 1424]],
    [2.2, [900, 122, 1150], [898, 118, 1168], [914, 84, 1420], [914, 84, 1420], { hero: 'look_around' }],
  ]; },
  // the gate opens from inside; warm light over the dead; she lifts her hand to see his face
  agnes_gate: (d) => { d.mark(612, 1890, 690, 1994); d.put('agnes', 690, 1996, 612, 1890); return [
    [2.8, [600, 176, 1560], [604, 160, 1610], [622, 92, 2060], [622, 96, 2060]],
    [2.2, [420, 262, 1910], [426, 262, 1924], [424, 196, 2130], [426, 196, 2130]],
    [2.8, [628, 104, 1868], [631, 102, 1878], [690, 88, 1996], [690, 90, 1996], { act: { agnes: 'lantern_talk' } }],
  ]; },
  // the deed: his hands set the lantern in, the summer rose lies beside it; her face as she lets go
  glass_case: (d) => { d.mark(6594, 1196, 6551, 1254); d.put('agnes', 6500, 1200, 6551, 1254); return [
    [2.6, [6548, 104, 960], [6548, 98, 1000], [6548, 74, 1230], [6548, 74, 1230], { hero: 'carry' }],
    [2.8, ...CASE, { on: () => { d.mark(6720, 1180, 6551, 1254); d.put('agnes', 6400, 1200, 6551, 1254); } }],   // (the lantern alone, as it will stand for a hundred years: his arm reached past the lens and was cut off by it)
    [2.6, [6590, 92, 1092], [6584, 94, 1102], [6508, 88, 1204], [6504, 90, 1204], { on: () => { d.mark(6594, 1196, 6551, 1254); d.put('agnes', 6500, 1200, 6551, 1254); } }],
  ]; },
  // a hundred years later: the same frame (MAGIC's years run over it), then the black room with that one warm point in it
  flame_waited: (d) => { d.mark(6594, 1100, 6551, 1254); return [
    [3.2, ...CASE],
    [2.2, [6500, 210, 560], [6516, 176, 640], [6551, 90, 1254], [6551, 92, 1254]],
    [2.4, [6470, 96, 1010], [6478, 95, 1026], [6568, 78, 1190], [6568, 78, 1190]],
  ]; },
  // the seventh flame: the window over them lights from inside
  rose_wakes: (d) => { d.mark(6640, 1090, 6560, 1290); return [
    [1.8, [7006, 108, 1080], [7016, 108, 1110], [7050, 98, 1262], [7050, 100, 1262], { on: () => { if (d.comp.p) d.beside(6470, 1096); } }],
    [2.4, [6556, 96, 660], [6554, 130, 740], [6552, 130, 1290], [6550, 226, 1290]],   // (not higher: over the painted sky the wall ends in black)
    [2.6, [6490, 330, 640], [6500, 300, 700], [6556, 170, 1230], [6556, 150, 1220]],
  ]; },
  // dread: her back before four glasses, and in every glass the young face
  bride_mirror: (d) => { const e = d.boss(), turn = (k) => { if (!e) return; const a = -Math.PI * k; e.dirX = Math.sin(a) * 0.999 || 1e-3; e.dirZ = Math.cos(a); if (e._a3) { e._a3.dx = e.dirX; e._a3.dz = e.dirZ; } }; return [
    [2.4, [10676, 92, 800], [10678, 96, 880], [10680, 104, 1300], [10680, 106, 1300], { on: () => turn(0), per: () => turn(0) }],
    [2.6, [10425, 112, 1040], [10935, 112, 1040], [10425, 104, 1390], [10935, 104, 1390], { per: () => turn(0) }],
    [3, [10680, 100, 1036], [10680, 100, 1056], [10680, 94, 1180], [10680, 96, 1180], { per: (q, u) => turn(cl((u - 0.12) / 0.5, 0, 1) ** 2 * (3 - 2 * cl((u - 0.12) / 0.5, 0, 1))) }],
  ]; },
  // four beams meet on her, and her years come back: the whole room, her body, her face
  bride_ages: (d, h) => { const e = d.boss(), x = cl(e?.x ?? 10680, 10420, 10940), z = cl(e?.z ?? 1180, 940, 1260), face = () => { if (!e) return; d.pn.dx = 1e-3; d.pn.dz = -1; e.dirX = 1e-3; e.dirZ = -1; if (e._a3) { e._a3.dx = 1e-3; e._a3.dz = -1; } }; return [
    [1.5, [x - 40, 250, z - 560], [x - 30, 226, z - 520], [x, 76, z + 20], [x, 78, z + 20], { on: () => { face(); d.mark(cl(x - 210, 10260, 11140), z - 60, x, z); }, per: face }],
    [1.3, [x + 70, 60, z - 210], [x + 62, 66, z - 196], [x, 74, z], [x, 78, z], { per: face }],
    [1.9, [x - 26, 104, z - 112], [x - 20, 104, z - 100], [x, 98, z], [x, 99, z], { per: face }],
  ]; },
  // the wind's way in: the iron shutter that stands open over the dark candles
  mirror_bars: (d) => { const x = d.host.st.flag('shutter_s') ? 5950 : 6950; return [[2.6, [x - 90, 120, 930], [x - 76, 128, 960], [x, 168, 1300], [x, 176, 1300]]]; },
  anchor_two: (d) => { atAnchor(d, 'agnes'); const G = [   // (she stands at the rail, both fists on the rope: the picture begins in the middle of the stroke, with the sound)
    [3, ...ANCHOR, { on: () => atBell(d, 'agnes', 'rope'), hero: 'talk2' }],
    [2.4, ...BELL, { on: () => { atBell(d, 'agnes', 'rope'); snd(d, 'bell.toll', 0.5); rings(d, 360); } }],
    [2.6, [10738, 98, 1206], [10734, 98, 1212], [10662, 90, 1304], [10660, 90, 1304], { hero: 'talk2' }],
  ]; G.fin = () => { d.getUp(); atAnchor(d, 'agnes'); }; return G; },
  // Agnes and the six walk out into the hour he came from; he may only look after them
  seven_go: (d) => { const A = d.host.api, six = [2, 1, 3, 4, 5, 6]; return [
    [2.8, [10520, 104, 800], [10480, 104, 812], [10490, 66, 1086], [10420, 66, 1086], { on: () => { d.mark(10712, 1196, 10200, 1080); d.put('agnes', 10470, 1084, 10180, 1084); A.moveActor('agnes', [9940, 1084], { wait: false }); six.forEach((n, i) => { d.put('leaves_' + n, 10534 + 58 * i, 1084 + (i & 1 ? 12 : -10), 10180, 1084); A.moveActor('leaves_' + n, [9990 + 50 * i, 1084], { wait: false }); }); } }],
    [2.8, [10650, 112, 850], [10630, 114, 864], [10350, 60, 1110], [10320, 62, 1110]],
  ]; },
  // the same picture tonight: her hands on his whip. And in the glass, twice, the hill road of that night - a sister without a lamp turns her head
  anchor_answer: (d) => { atAnchor(d, 'sera'); const g = d.sc.glass, G = [
    [2.2, ...ANCHOR, { on: () => atBell(d, 'sera', 'whip') }],
    [1.9, [10850, 112, 1196], [10850, 112, 1206], [10850, 106, 1390], [10850, 106, 1390], { on: () => hill(g, 0) }],
    [2.1, [10850, 112, 1212], [10850, 112, 1224], [10850, 108, 1390], [10850, 108, 1390], { on: () => hill(g, 1) }],
  ]; G.fin = () => { d.getUp(); atAnchor(d, 'sera'); }; return G; },
  // and the ring that carries it: from the bell over glass and floor, and out by the high window
  anchor_widen: (d) => { glassBack(d.sc.glass); const ring = (r) => { try { d.sc.cx?.ringAt?.(10680, 150, 1440, r); } catch { /* no effects */ } }; return [
    [2.2, ...BELL, { on: () => { atBell(d, 'sera', 'whip'); snd(d, 'bell.toll', 0.7); rings(d, 360); } }],
    [3, [10680, 250, 640], [10680, 300, 560], [10680, 90, 1240], [10680, 100, 1240], { on: () => { d.getUp(); atAnchor(d, 'sera'); ring(1800); }, hero: 'look_around', act: { sera: 'look_around' } }],
    [2.6, [10676, 190, 1090], [10680, 236, 1180], [10680, 230, 1480], [10680, 284, 1480]],
  ]; },
  // the first hundred years: the two of them over the open chest, the iron that waited in its oil, and the man who has changed the oil and never knew for whom
  forge_chest: () => [
    [1.6, [4096, 204, 1208], [4098, 190, 1228], [4138, 138, 1384], [4138, 136, 1384]],
    [1.8, [4128, 137, 1296], [4152, 134, 1302], [4131, 114, 1388], [4150, 114, 1388]],
    [1.6, [4142, 176, 1292], [4138, 177, 1302], [4094, 168, 1390], [4094, 169, 1390]],
  ],
  // the inn: soup, four bowls, and he sits down with them
  inn_supper: (d) => { inn(d); return [
    [2.2, [430, 190, -190], [430, 176, -130], [440, 70, 280], [440, 72, 280]],
    [2, [566, 96, 146], [570, 94, 156], [606, 76, 330], [606, 76, 330], { act: { marta: 'talk1' } }],
    [2.2, ...INN_TWO],
  ]; },
  supper: (d) => { supper(d); return [
    [2.8, ...TABLE], [2.4, ...ALONG], [2.2, ...BOWL],
  ]; },
  stilled_table: (d) => [
    [2.8, ...TABLE], [2.4, ...ALONG], [2.4, ...BOWL],
  ],
  // ───────── the bride: the bell of light over her, the window, her sister in it ─────────
  camilla_window: (d) => {
    const q = d.boss(); if (!q) return null; const cx = cl(q.x, 10330, 11030), cz = cl(q.z, 800, 1260); d.hold(q, 0.02);
    return [
      [2.4, [cx - 70, 92, cz - 640], [cx - 50, 84, cz - 566], [cx - 26, 150, cz], [cx - 22, 158, cz], { hush: 1, on: () => lastMarks(d) }],   // both small under the great bell of light
      [2.5, WINDOW[0], WINDOW[1], [10680, 214, 1480], WINDOW[3], { hush: 0.5, on: () => lastMarks(d), hero: '' }],
      [2.2, [10660, 150, 640], [10656, 134, 720], [10656, 104, 1100], [10654, 98, 1100], { hush: 0.45 }],
    ];
  },
  // and she goes: petals, the light of the four glasses, up to the window - nobody stands there any more
  bride_goes: (d) => [
    [2.2, [10652, 118, 790], [10650, 124, 752], [10662, 76, 1060], [10670, 84, 1060], { hush: 1, on: () => { d.free3(); snd(d, 'bell.toll', 0.3); } }],
    [2.4, [10676, 150, 1120], [10678, 258, 1216], [10680, 176, 1480], [10680, 268, 1480], { hush: 0.8, on: () => d.sc.setActor('camilla', d.sc.area?.id, 'hide') }],
  ],
};

// before the open case: she left, he right, the flame between them
const atCase = (d) => { d.mark(6618, 1172, 6484, 1178); d.put('sera', 6484, 1178, 6618, 1172); };
const CASE_TWO = [[6551, 112, 900], [6551, 106, 930], [6551, 86, 1200], [6551, 86, 1200]], CASE_HER = [[6572, 98, 1050], [6566, 98, 1058], [6492, 88, 1178], [6492, 88, 1178]], CASE_HIM = [[6530, 100, 1046], [6536, 100, 1054], [6608, 88, 1172], [6608, 88, 1172]];

// two people wherever he stands: `id` is set 104 beside him (side: 1 = at his right hand in the picture), both seen from the south
const near = (d, h, id, side) => { const x = h.x, z = h.z, y = h.y, px = x + side * 104, m = x + side * 52; d.put(id, px, z + 4, x, z); d.turnHero(side, 0); return {
  two: [[m - side * 16, y + 108, z - 236], [m - side * 10, y + 106, z - 224], [m, y + 80, z], [m, y + 80, z]],
  her: [[px - side * 58, y + 100, z - 140], [px - side * 52, y + 100, z - 130], [px - side * 4, y + 89, z], [px - side * 4, y + 89, z]],
}; };

// two who stand 104 apart (the talk has set them so), both whole in the picture, seen from the south: k = how far off the camera is, up = how high, at = the height it looks at
const pair = (d, h, id, k = 207, up = 95, at = 70, far = 170) => {
  const p = d.sc.people.byId(id); if (!p || !p.on) return null; const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz); if (l < 50 || l > far) return null;
  const s = dx >= 0 ? 1 : -1, nx = s * dz / l, nz = -s * dx / l, D = k + (l - 104), mx = (h.x + p.x) / 2, mz = (h.z + p.z) / 2, y = h.y; return [[mx + nx * D, y + up, mz + nz * D], [mx + nx * (D - 12), y + up - 1, mz + nz * (D - 12)], [mx, y + at, mz], [mx, y + at, mz]];
};

export const PAGES = {
  // chapter 1, the bell cracks: he holds out his hand - and she stands in the picture
  'tower.crack': (d, h) => { const p = d.sc.area?.id === 'belltower_now' ? d.sc.people.byId('elise') : null; if (!p || !p.on) return []; const x = p.x - 86, z = p.z - 58; if (Math.hypot(h.x - x, h.z - z) > 14 && d._stand(h, x, z, { y: h.y, p })) d.mark(x, z, p.x, p.z); return [null, () => pair(d, h, 'elise')]; },
  'p2.ward_burst': (d, h) => [null, null, () => pair(d, h, 'sister_ward', 190, 98, 74, 280)],   // (she waits at the bell: farther off than in other talks, and only her hand was in the picture)
  // the chapter's first pictures: from inside the terrace's railing (from outside every one looked through the iron fence)
  'p2.open.1': (d, h) => { const y = h.y, a = [[4232, y + 116, 1236], [4238, y + 114, 1240], [4250, y + 78, 1424], [4250, y + 78, 1424]], b = [[4250, y + 82, 1300], [4256, y + 80, 1304], [4294, y + 64, 1434], [4294, y + 64, 1434]]; return [a, b, 'keep']; },
  'p2.open.2': (d, h) => { const y = h.y; d.put('sera', 4100, 1396, h.x, h.z); const p = d.sc.people.byId('sera'); if (p) p.y = y; d.turnHero(-1, 0); return [[[4146, y + 116, 1196], [4140, y + 114, 1200], [4144, y + 80, 1398], [4144, y + 80, 1398], { near: 160 }], [[4156, y + 104, 1262], [4150, y + 103, 1266], [4106, y + 82, 1396], [4106, y + 82, 1396]]]; },
  // the chest: a stroke for every year, and the slip on which he saw his own name written a hundred years ago (the evening before)
  // chapter 1, the road bell hung: he climbs up beside him (from below only his back was ever seen, against the terrace wall)
  'grave.hang': (d, h) => { if (d.sc.area?.id !== 'graveyard_past' || h.y < 100) return []; d.put('edmund', 608, 1874, h.x, h.z);   // the bell they speak of hangs between and above the two
    return [[[566, 184, 1628], [563, 186, 1640], [554, 231, 1890], [554, 231, 1890]], null, [[508, 190, 1676], [512, 191, 1688], [570, 232, 1880], [571, 232, 1880]]]; },
  // home: Marta has run to her child, he stands by; nobody calls to somebody who is not in the picture
  'ending.town': (d) => { if (d.sc.area?.id !== 'eshville_now') return []; return [
    [[4262, 188, 1262], [4262, 187, 1268], [4238, 154, 1420], [4238, 154, 1420], { on: () => { d.mark(4188, 1392, 4296, 1436); d.put('marta', 4244, 1410, 4296, 1436); d.put('elise', 4296, 1436, 4244, 1410); } }],
    [[4204, 184, 1284], [4208, 183, 1290], [4284, 152, 1436], [4284, 152, 1436]],
    [[4334, 190, 1250], [4330, 189, 1258], [4224, 160, 1404], [4224, 160, 1404]]]; },
  // the feather: his boots, it comes down beside them and lies still; then he looks up to where it came from
  'lotte.fell': (d, h) => { const p = d.sc.people.byId('lotte'); if (!p || !p.on || p.z > 1500 || Math.hypot(p.x - h.x, p.z - h.z) > 190) return []; d.mark(4018, 1382, p.x, p.z); return [[[4040, 200, 1110], [4044, 198, 1120], [4062, 140, 1404], [4062, 140, 1404]]]; },   // (at her bell: from the south; the place the director found cut the low wall by the steps into floating pieces)
  'lia.warn': (d, h) => { const y = h.y, X = h.x, Z = h.z; return [null, null, [[X + 58, y + 50, Z - 98], [X + 54, y + 47, Z - 90], [X + 13, y + 7, Z - 6], [X + 13, y + 3, Z - 6], { near: 20, on: () => drop(d, X + 21, y, Z - 19), then: [3.3, [[X + 54, y + 66, Z - 118], [X + 50, y + 66, Z - 108], [X + 4, y + 86, Z], [X + 4, y + 90, Z], { hero: 'look_around' }]] }]]; },
  // chapter 1: Edmund comes out of the inn - the two stand near each other, not across the street
  'edmund.appears': (d, h) => { const p = d.sc.people.byId('edmund'); if (p && Math.hypot(p.x - h.x, p.z - h.z) > 150) for (const [x, z] of [[116, -14], [112, 24], [104, -48], [-112, -10], [90, -76]]) if (d._stand(h, p.x + x, p.z + z, { y: p.y, p })) { d.mark(p.x + x, p.z + z, p.x, p.z); break; } return []; },
  // Rook in his corner: from the side on which his crate does not stand before him
  'rook.now': (d, h) => { if (Math.hypot(h.x - 3420, h.z - 140) > 200) return []; d.mark(3526, 126, 3420, 140); const two = [[3506, 126, -92], [3502, 124, -86], [3472, 66, 138], [3472, 66, 138]]; return [two, 'keep']; },
  // the wounded man in the square: she kneels with her face to the picture, he stands behind her
  'sera.square.first': (d, h) => { if (d.sc.area?.id !== 'eshville_now' || Math.hypot(h.x - 4300, h.z - 770) > 420) return []; d.mark(4218, 756, 4320, 772); const two = [[4386, 104, 528], [4380, 103, 535], [4286, 60, 766], [4286, 60, 766]]; return [two, 'keep', 'keep']; },
  // the sign before the gorge: he reads it, its board over him
  'sign|끊긴 다리 — 장미 수녀원 가는 길': (d) => { d.mark(592, 934, 584, 990); return [[[724, 112, 706], [716, 111, 714], [590, 96, 966], [590, 96, 966]]]; },
  'p2.temper_home': (d, h) => { if (Math.hypot(h.x - 4199, h.z - 1390) > 14) { h.y = 84; d.mark(4199, 1390, 4090, 1390); } return [
    [[4098, 186, 1216], [4099, 183, 1228], [4138, 147, 1384], [4138, 147, 1384], { act: { hadwin: 'talk1' } }],
    [[4184, 184, 1222], [4182, 183, 1230], [4103, 146, 1388], [4103, 146, 1388]],
    [[4178, 176, 1280], [4176, 175, 1286], [4104, 158, 1390], [4104, 158, 1390]],
    [[4118, 172, 1262], [4122, 171, 1268], [4192, 146, 1391], [4192, 146, 1391], { hero: 'talk2' }],
  ]; },
  'p2.chapel_bats': (d) => (d.sc.area?.id === 'convent_past' ? [[[6206, 170, 890], [6212, 168, 900], [6386, 98, 1150], [6386, 98, 1150], { on: () => { d.mark(6222, 1146, 6440, 1170); d.put('agnes', 6440, 1170, 6222, 1146); } }]] : []),   // (she before the altar, the bats over the bell and the candles; he stands left of the picture: at its edge a bat could sit where his head is)
  'p2.maid_past_clear': (d, h) => { const n = near(d, h, 'agnes', h.x > 10700 ? -1 : 1); return [n.two, n.her]; },
  'p2.bride_face': (d) => { const e = d.boss(); return e ? [[[e.x + 44, 106, e.z - 126], [e.x + 36, 105, e.z - 112], [e.x, 98, e.z], [e.x, 99, e.z]]] : []; },
  'p2.case_now.1': (d) => { atCase(d); return [CASE_TWO, CASE_HIM, CASE_HER]; },
  'p2.case_now.2': (d) => { atCase(d); return [CASE_HER, CASE_TWO, CASE_HIM, [[6560, 96, 1066], [6552, 95, 1080], [6492, 90, 1178], [6494, 90, 1178]]]; },
  'p2.anchor_past.1': (d) => { atAnchor(d, 'agnes'); return [[[10704, 118, 936], [10704, 114, 962], [10706, 92, 1320], [10706, 92, 1320]], [...KAEL_BELL, { hero: 'talk2' }]]; },
  'p2.anchor_past.2': (d) => { atAnchor(d, 'agnes'); const her = [[10690, 96, 1190], [10694, 96, 1198], [10760, 84, 1312], [10760, 84, 1312]]; return [her, KAEL_BELL, her]; },
  'p2.anchor_home.1': (d) => { atAnchor(d, 'sera'); return [[[10690, 92, 1180], [10694, 92, 1188], [10769, 88, 1312], [10769, 90, 1312], { act: { sera: 'look_around' } }], [[10716, 104, 1160], [10714, 102, 1172], [10709, 74, 1310], [10709, 74, 1310], { on: () => { d.mark(10680, 1306, 10735, 1309); d.put('sera', 10735, 1309, 10680, 1306); } }], [[10725, 97, 1216], [10726, 96, 1226], [10730, 79, 1388], [10730, 79, 1388], { on: () => { d.mark(10628, 1300, 10739, 1377); atBell(d, 'sera', 'whip'); } }] /* (from 10716 his swinging hand came in at the left edge) */]; },
  'p2.anchor_home.2': (d) => { d.getUp(); atAnchor(d, 'sera'); glassBack(d.sc.glass); return [[[10690, 92, 1170], [10696, 92, 1182], [10766, 86, 1312], [10766, 88, 1312], { act: { sera: 'look_around' } }]]; },
  'p2.anchor_home.3': (d) => { atAnchor(d, 'sera'); return [[[10706, 114, 1040], [10706, 112, 1060], [10706, 84, 1320], [10706, 84, 1320], { act: { sera: 'talk1' } }]]; },
  'p2.inn.night1': (d) => { inn(d); const her = [[474, 71, 204], [475, 70, 208], [500, 60, 318], [500, 60, 318]], he = [[446, 69, 306], [449, 68, 303], [503, 60, 212], [503, 60, 212]] /* (both low over the board: its edge is the lower edge of the picture, the bowl whole, the wall behind them and not the floor) */, two = INN_TWO; return [
    [[566, 96, 156], [570, 95, 164], [604, 68, 330], [604, 68, 330], { act: { marta: 'talk1' } }], her, 'keep', he, INN_FIRE, her, he, her, he, two, he, her, [[424, 96, 262], [426, 92, 280], [432, 46, 426], [432, 46, 426]], [[566, 96, 156], [570, 95, 164], [604, 68, 330], [604, 68, 330], { act: { marta: 'talk1' } }],
  ]; },
  'p2.table_past': (d) => { supper(d); const two = [[7924, 63, 1038], [7932, 62, 1042], [8170, 44, 1108], [8170, 44, 1108]] /* (past the end of the board: bench, knees and boots are seen) */, her = [[8070, 67, 1050], [8074, 66, 1056], [8142, 56, 1164], [8142, 56, 1164]], he = [[8098, 73, 1163], [8101, 72, 1159], [8148, 60, 1056], [8148, 60, 1056]]; return [
    [[8170, 69, 1060], [8174, 68, 1064], [8246, 58, 1166], [8246, 58, 1166], { near: 34 }], her, two, [[8093, 85, 1058], [8095, 84, 1062], [8139, 60, 1155], [8139, 60, 1155]] /* her hands and the cord in them, the bowl whole */, he, 'keep', her,
  ]; },
  // MEND 3: what a line names stands in its picture
  'p2.gate_held': (d) => { if (d.sc.area?.id !== 'rosehill_past') return []; return [[[694, 108, 1722], [692, 106, 1732], [650, 86, 1970], [650, 86, 1970]], 'keep']; },   // under the arch, the watch on the wall not over its tiles
  'p2.grille_look': (d, h) => (Math.hypot(h.x - 4060, h.z - 1130) > 260 ? [] : [[[4040, 110, 958], [4036, 109, 968], [3954, 92, 1250], [3954, 92, 1250]]]),   // the glass and he before the door that is not in it
  'p2.corridor_east': (d) => { if (d.sc.area?.id !== 'convent_now') return []; return [atGlass(d, 4560, () => inGlass(d))]; },
  'p2.maid_refused': (d, h) => { if (d.sc.area?.id !== 'convent_now') return []; const m = Math.abs(h.x - 4560) < Math.abs(h.x - 5000) ? 4560 : 5000; return [atGlass(d, m)]; },
  'p2.chapel_wind': (d) => [null, [[7180, 120, 900], [7196, 118, 912], [7540, 96, 1120], [7540, 96, 1120], { see: [7640, 1270], on: () => { if (d.sc.area?.id === 'convent_now') d.beside(7400, 984); } }]],   // the door in its thorns
  'p2.stilled_enter': (d) => [null, [[8080, 88, 1002], [8087, 86, 1008], [8156, 66, 1099], [8154, 66, 1098], { see: [8060, 1100] }], null, null],   // his own bowl, the only thing with a colour of its own, and the steam over it
  'p2.bride_sent.1': (d) => { lastMarks(d); return [
    WINDOW,
    [[10556, 112, 800], [10560, 111, 814], [10674, 125, 1200], [10674, 125, 1200]] /* her sister whole in the window over her */,
    [[10646, 130, 796], [10648, 126, 812], [10656, 80, 1050], [10656, 79, 1050]],
  ]; },
  ...TAVERN_PAGES, ...PAGES4, ...PAGES4B,
  // MEND 3 (VERIFY-LOOK): he tells her to hold the rope: the picture of the two stays (the bats left the director no other place, and he stood alone in it)
  'tower.top': (d) => [undefined, () => (d.kind === 'two' ? 'keep' : undefined)],
  // (and before the church door the picture over his shoulder stays for his promise: from the side the priest stood between the two and the fire washed her out)
  'church.meet': (d) => [undefined, undefined, undefined, undefined, () => (d.kind === 'over' || d.kind === 'two' ? 'keep' : undefined)],
};
