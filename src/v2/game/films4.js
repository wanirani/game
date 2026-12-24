// v2g films of chapter 5 (PIECE 4; docs/v2/PIECE4.md 8.4, 9 `shots`). Same form as films2.js; films.js takes this list in. Plain moving pictures: a place, who stands where, seconds.
// The heights of the fort: the road and the yard 120, the hall of the anvil 0, the rooms above it 300, the rail 450 (world/west.js, world/forge.js). Everything looks north. Nothing the story needs may live in here.
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

export const FILMS4 = {
  // the black ditch: over it to the broken gate, then his boots at the edge between two burnt beam ends
  ditch_gap: (d, h) => { const x = cl(h.x, 640, 1000); d.mark(x, 2372, x, 2760); return [
    [2.6, [x - 190, 330, 1900], [x - 170, 300, 1960], [x + 20, 150, 2640], [x + 20, 160, 2640]],
    [2.4, [x + 96, 176, 2226], [x + 88, 172, 2240], [x + 4, 170, 2420], [x + 4, 176, 2420]],
  ]; },
  // over the edge and down: red dark, one giant at an anvil
  captain_anvil: () => [
    [3.2, [1470, 640, 1180], [1476, 600, 1290], [1500, 60, 2060], [1500, 60, 2100], { on: (d) => d.shows('gareth', 'cap_anvil') }],
    [3.8, [1276, 214, 1812], [1296, 196, 1858], [1476, 84, 2130], [1482, 92, 2140]],
  ],
  // a man under a falling iron gate; back until he is small
  gate_held_up: (d) => { d.mark(1262, 330, 1375, 480); return [
    [3, [1346, 388, 316], [1340, 390, 296], [1375, 392, 480], [1375, 390, 480]],
    [3, [1300, 420, 168], [1286, 440, 84], [1370, 380, 480], [1370, 384, 480]],
  ]; },
  // the iron collar on the anvil between three pairs of hands
  collar_told: (d) => { d.mark(1392, 2010, 1500, 2100); return [
    [2, [1540, 126, 1886], [1534, 122, 1902], [1500, 66, 2070], [1500, 66, 2070]],
    [2, [1420, 214, 1700], [1428, 206, 1724], [1510, 88, 2090], [1510, 90, 2090]],
  ]; },
  // the gate rests on a stone, and a man sits on it as on a bench
  bran_sits: (d) => { d.mark(1296, 372, 1375, 452); return [
    [2.4, [1250, 438, 120], [1258, 430, 150], [1366, 370, 470], [1366, 372, 470]],
    [2.6, [1330, 400, 262], [1334, 398, 274], [1372, 382, 452], [1372, 384, 452]],
  ]; },
  // seven plates in a stone: one turns its blank side out; then the armour that stands empty, and nobody speaks while the anvil counts (the step reliefTell)
  plate_turns: () => [
    [2.4, [436, 474, 1216], [434, 474, 1228], [424, 466, 1361], [424, 466, 1361]],
    [1.6, [590, 408, 936], [582, 404, 950], [462, 366, 1190], [462, 368, 1190]],
  ],
  // over the fallen plate and down: the bell of the gallery below
  bell_below: () => [[4, [1560, 640, 880], [1510, 590, 950], [1240, 330, 1318], [1236, 340, 1318]]],
};
