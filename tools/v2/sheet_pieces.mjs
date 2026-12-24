// What the two tools of a chapter sheet (piece2_tables.mjs, piece2_sheet_check.mjs) have to know about a piece: its files, its prefixes, its names. One row a piece.
//   (no option)                                 piece 2, docs/v2/PIECE2.md: exactly as before piece 4 was begun
//   --piece 4                                   the row 4 below, docs/v2/PIECE4.md
//   --sheet some.md                             another sheet for the same piece (a copy, a small trial)
export const PIECES = {
  2: { sheet: 'docs/v2/PIECE2.md', title: '장미 수녀원', chapter: 2, ev: 'ev4_', dialog: 'p2.', flag: null, T: 'P2', out: 'src/v2/data/p2', strip: 'ch4', card: 'end2', ending: 'r2', open: 'p2_open',
    base: 1, clock: [120, 210], flags: { p2_open: true, sera_joined: true }, owner: 'docs/v2/PIECE2_OWNER.md', gen: 'docs/v2/piece2/gen_requests.json', genCap: 360, contracts: 'PIECE 2' },
  // the piece after it. `base` = the piece under it: whatever makeStory(base) has already belongs to somebody else
  4: { sheet: 'docs/v2/PIECE4.md', title: '새벽의 서약', chapter: 5, ev: 'ev6_', dialog: 'p4.', flag: 'p4_', T: 'P4', out: 'src/v2/data/p4', strip: 'ch5', card: 'end4', ending: 'r4', open: 'p4_open',
    base: 2, clock: null, flags: { p2_open: true, sera_joined: true, p4_open: true }, owner: 'docs/v2/PIECE4_OWNER.md', gen: 'docs/v2/piece4/gen_requests.json', genCap: 200, contracts: 'PIECE 4' },
};
/** the row asked for on the command line, with `n` and the sheet's path as given */
export function pieceRow(argv = process.argv) {
  const of = (k) => { const i = argv.indexOf(k); return i > 0 ? argv[i + 1] : null; }, n = Number(of('--piece') ?? 2), row = PIECES[n];
  if (!row) { console.error(`FAIL: no row for piece ${of('--piece')} in tools/v2/sheet_pieces.mjs (known: ${Object.keys(PIECES).join(', ')})`); process.exit(1); }
  return { ...row, n, sheet: of('--sheet') ?? row.sheet };
}
