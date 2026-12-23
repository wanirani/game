// v2g films of chapter 2 (PIECE 2, STAGE; docs/v2/PIECE2.md 8.4). Same form as films.js, which takes this list in.
//   FILMS2[name] = (dir, hero) -> pictures of a film.
//   PAGES[set of the dialogue] = (dir, hero) -> [picture of page 1, …] = [eye from, eye to, look from, look to, { hero, act, secs, on }] · 'keep' = the picture before stays ·
//   null = the director looks for a place himself (stagecam.js). The function runs once, under the cut to the first page: marks and seats are taken in it.
// Everything looks north. Nothing the story needs may live in here.

/** v held between a and b */
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } };

// ───────── the mirror room: where the two end, and what is seen of it ─────────
const SHE = [10706, 1082], HE = [10606, 1028];
/** her last minutes: both on their marks, she on her knees, he upright before her */
const lastMarks = (d) => { const e = d.boss(); if (!e) return; if (d.held.e === null) d.hold(e, 0.3); d.holdAt(SHE[0], SHE[1], HE[0] + 20, HE[1] - 40, 0.42); d.mark(HE[0], HE[1], SHE[0], SHE[1]); };
const WINDOW = [[10692, 246, 1196], [10688, 254, 1236], [10680, 276, 1480], [10680, 280, 1480]];

// ───────── the long table: the same pictures in both nights ─────────
const TABLE = [[8290, 156, 640], [8290, 138, 710], [8290, 56, 1110], [8290, 58, 1110]], ALONG = [[7930, 106, 1112], [7970, 96, 1112], [8330, 40, 1112], [8330, 44, 1112]], BOWL = [[8064, 104, 1028], [8074, 98, 1036], [8154, 46, 1092], [8154, 48, 1092]];
/** the evening of 1697: everybody in her place - the places in which that evening still stands a hundred years later (world/convent.js stilled) */
const supper = (d) => {
  if (d.sc.area?.id !== 'convent_past') return; d.mark(8150, 1006, 8150, 1110); d.sit(8150, 1051, 0, 1);
  d.seatFor('agnes', 8250, 1169, 0, -1); d.seatFor('sister_young', 8136, 1169, 0, -1, 8); d.seatFor('sister_table', 8420, 1051, 0, 1, 3, 'sit_idle', 34); d.seatFor('sister_cat', 8460, 1169, 0, -1, 3, 'sit_idle', 30); d.seatFor('sister_cart', 8600, 1051, 0, 1, 3, 'sit_idle', 36); d.seatFor('sister_ward', 8640, 1169, 0, -1, 3, 'sit_idle', 28);
};

export const FILMS2 = {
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
      [1.9, [cx - 60, 104, cz - 470], [cx - 44, 96, cz - 400], [q.x, 96, q.z], [q.x, 100, q.z], { hush: 1 }],
      [2.5, WINDOW[0], WINDOW[1], [10680, 214, 1480], WINDOW[3], { hush: 0.5, on: () => lastMarks(d), hero: '' }],
      [2.2, [10660, 150, 640], [10656, 134, 720], [10656, 104, 1100], [10654, 98, 1100], { hush: 0.45 }],
    ];
  },
  // and she goes: petals, the light of the four glasses, up to the window - nobody stands there any more
  bride_goes: (d) => [
    [2.2, [10652, 118, 790], [10650, 124, 752], [10662, 76, 1060], [10670, 84, 1060], { hush: 1, on: () => { d.free3(); snd(d, 'bell.toll', 0.3); } }],
    [2.4, [10676, 150, 1120], [10678, 196, 1200], [10680, 176, 1480], [10680, 262, 1480], { hush: 0.8, on: () => d.sc.setActor('camilla', d.sc.area?.id, 'hide') }],
  ],
};

export const PAGES = {
  'p2.table_past': (d) => { supper(d); const two = [[7984, 84, 1096], [7990, 82, 1097], [8180, 48, 1112], [8180, 48, 1112]], her = [[8068, 78, 1052], [8073, 77, 1058], [8142, 52, 1164], [8142, 52, 1164]], he = [[8116, 96, 1164], [8118, 94, 1160], [8152, 50, 1056], [8152, 50, 1056]]; return [
    [[8176, 78, 1062], [8182, 77, 1068], [8246, 56, 1166], [8246, 56, 1166]], her, he, two, he, 'keep', her,
  ]; },
  'p2.bride_sent.1': (d) => { lastMarks(d); return [
    WINDOW,
    [[10654, 108, 832], [10660, 102, 858], [10668, 79, 1070], [10670, 79, 1070]],
    [[10646, 130, 796], [10648, 126, 812], [10656, 80, 1050], [10656, 79, 1050]],
  ]; },
};
