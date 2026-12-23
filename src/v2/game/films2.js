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
const TABLE = [[8290, 156, 640], [8290, 138, 710], [8290, 56, 1110], [8290, 58, 1110]], ALONG = [[7930, 106, 1112], [7970, 96, 1112], [8330, 40, 1112], [8330, 44, 1112]], BOWL = [[8052, 104, 1018], [8062, 99, 1026], [8156, 56, 1090], [8156, 56, 1090]];
/** the evening of 1697: everybody in her place - the places in which that evening still stands a hundred years later (world/convent.js stilled) */
const supper = (d) => {
  if (d.sc.area?.id !== 'convent_past') return; d.mark(8150, 1006, 8150, 1110); d.sit(8150, 1051, 0, 1);
  d.seatFor('agnes', 8250, 1169, 0, -1); d.seatFor('sister_young', 8136, 1169, 0, -1, 8); d.seatFor('sister_table', 8420, 1051, 0, 1, 3, 'sit_idle', 34); d.seatFor('sister_cat', 8230, 1051, 0, 1, 3, 'sit_idle', 30); d.seatFor('sister_cart', 8600, 1051, 0, 1, 3, 'sit_idle', 36); d.seatFor('sister_ward', 8640, 1169, 0, -1, 3, 'sit_idle', 28);
};

// ───────── the side altar: one frame, a hundred years apart ─────────
const CASE = [[6550, 96, 1118], [6550, 92, 1136], [6551, 80, 1254], [6551, 80, 1254]];
/** the anchor bell: one person left of it, one right - the same picture in both nights */
const ANCHOR = [[10706, 120, 960], [10706, 112, 1000], [10706, 96, 1320], [10706, 100, 1320]];
const atAnchor = (d, id) => { d.mark(10652, 1304, 10770, 1310); d.put(id, 10768, 1312, 10652, 1304); };

export const FILMS2 = {
  // the deed: his hands set the lantern in, the summer rose lies beside it; her face as she lets go
  glass_case: (d) => { d.mark(6594, 1196, 6551, 1254); d.put('agnes', 6500, 1200, 6551, 1254); return [
    [2.6, [6548, 104, 960], [6548, 98, 1000], [6548, 74, 1230], [6548, 74, 1230], { hero: 'carry' }],
    [2.8, ...CASE, { hero: 'carry' }],
    [2.6, [6590, 92, 1092], [6584, 94, 1102], [6508, 88, 1204], [6504, 90, 1204]],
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
    [2.4, [6556, 96, 660], [6554, 130, 740], [6552, 130, 1290], [6550, 300, 1290]],
    [2.6, [6490, 330, 640], [6500, 300, 700], [6556, 170, 1230], [6556, 150, 1220]],
  ]; },
  // dread: her back before four glasses, and in every glass the young face
  bride_mirror: (d) => { const e = d.boss(), turn = (k) => { if (!e || !e._a3) return; const a = -Math.PI * k; e.dirX = Math.sin(a) * 0.999 || 1e-3; e.dirZ = Math.cos(a); e._a3.dx = e.dirX; e._a3.dz = e.dirZ; }; return [
    [2.8, [10676, 92, 800], [10678, 96, 880], [10680, 104, 1300], [10680, 106, 1300], { on: () => turn(0), per: () => turn(0) }],
    [2.6, [10425, 112, 1040], [10935, 112, 1040], [10425, 104, 1390], [10935, 104, 1390], { per: () => turn(0) }],
    [3, [10680, 100, 1036], [10680, 100, 1056], [10680, 94, 1180], [10680, 96, 1180], { per: (q, u) => turn(cl((u - 0.12) / 0.5, 0, 1) ** 2 * (3 - 2 * cl((u - 0.12) / 0.5, 0, 1))) }],
  ]; },
  anchor_two: (d) => { atAnchor(d, 'agnes'); return [
    [3, ...ANCHOR, { hero: 'talk2', act: { agnes: 'pull_rope' } }],
    [2.4, [10700, 104, 1230], [10694, 112, 1246], [10680, 150, 1446], [10680, 156, 1446]],
    [2.6, [10726, 98, 1226], [10722, 98, 1230], [10660, 92, 1304], [10658, 92, 1304], { hero: 'talk2' }],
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
  'p2.table_past': (d) => { supper(d); const two = [[7984, 84, 1096], [7990, 82, 1097], [8180, 48, 1112], [8180, 48, 1112]], her = [[8068, 78, 1052], [8073, 77, 1058], [8142, 52, 1164], [8142, 52, 1164]], he = [[8124, 94, 1172], [8126, 92, 1168], [8148, 58, 1056], [8148, 58, 1056]]; return [
    [[8176, 78, 1062], [8182, 77, 1068], [8246, 56, 1166], [8246, 56, 1166]], her, he, two, he, 'keep', her,
  ]; },
  'p2.bride_sent.1': (d) => { lastMarks(d); return [
    WINDOW,
    [[10654, 108, 832], [10660, 102, 858], [10668, 79, 1070], [10670, 79, 1070]],
    [[10646, 130, 796], [10648, 126, 812], [10656, 80, 1050], [10656, 79, 1050]],
  ]; },
};
