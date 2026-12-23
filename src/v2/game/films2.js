// v2g films of chapter 2 (PIECE 2, STAGE; docs/v2/PIECE2.md 8.4). Same form as films.js, which takes this list in.
//   FILMS2[name] = (dir, hero) -> pictures of a film.
//   PAGES[set of the dialogue] = (dir, hero) -> [picture of page 1, …] = [eye from, eye to, look from, look to, { hero, act, secs, on }] · 'keep' = the picture before stays ·
//   null = the director looks for a place himself (stagecam.js). The function runs once, under the cut to the first page: marks and seats are taken in it.
// Everything looks north. Nothing the story needs may live in here.

/** v held between a and b */
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } };

// ───────── the mirror room: where the two end, and what is seen of it ─────────
const SHE = [10700, 1046], HE = [10598, 1040];
/** her last minutes: both on their marks, she on her knees, he upright before her */
const lastMarks = (d) => { const e = d.boss(); if (!e) return; if (d.held.e === null) d.hold(e, 0.3); d.holdAt(SHE[0], SHE[1], HE[0], HE[1] - 10, 0.36); d.mark(HE[0], HE[1], SHE[0], SHE[1]); };
const WINDOW = [[10694, 238, 1150], [10690, 246, 1186], [10680, 276, 1480], [10680, 280, 1480]];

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
    [2.2, [10660, 104, 760], [10656, 112, 730], [10672, 70, 1050], [10676, 92, 1050], { hush: 1, on: () => { d.free3(); snd(d, 'bell.toll', 0.3); } }],
    [2.4, [10668, 150, 900], [10672, 176, 960], [10680, 170, 1480], [10680, 262, 1480], { hush: 0.8, on: () => d.sc.setActor('camilla', d.sc.area?.id, 'hide') }],
  ],
};

export const PAGES = {
  'p2.bride_sent.1': (d) => { lastMarks(d); return [
    WINDOW,
    [[10616, 92, 868], [10626, 88, 886], [10676, 74, 1046], [10680, 72, 1046]],
    [[10640, 116, 812], [10640, 112, 826], [10650, 92, 1044], [10650, 90, 1044]],
  ]; },
};
