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

export const FILMS2 = {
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
    [2.4, [10670, 130, 1010], [10674, 168, 1080], [10680, 160, 1480], [10680, 256, 1480], { hush: 0.8, on: () => d.sc.setActor('camilla', d.sc.area?.id, 'hide') }],
  ],
};

export const PAGES = {
  'p2.bride_sent.1': (d) => { lastMarks(d); return [
    WINDOW,
    [[10650, 106, 874], [10656, 101, 892], [10688, 78, 1076], [10690, 78, 1076]],
    [[10646, 130, 796], [10648, 126, 812], [10656, 80, 1050], [10656, 79, 1050]],
  ]; },
};
