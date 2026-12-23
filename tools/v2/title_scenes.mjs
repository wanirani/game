// TITLE lane: 「장면 고르기」 - the prepared saves and the small pictures.
//   node tools/v2/title_scenes.mjs build [--from <saves dir of chapter_audit>]    -> assets/v2/portraits/title/scenes.json (the saves of the bot's clean run, stripped)
//   node tools/v2/title_scenes.mjs shoot --out <dir>                              -> opens each scene from the title page itself, checks place and objective, takes its picture
//   python part (atlas): tools/v2/title_scenes.py <dir>                           -> assets/v2/portraits/title/scenes.webp (3 x 3)
import fs from 'node:fs';
import { serve, launch, argv } from './cross_lib.mjs';
const OUT = 'assets/v2/portraits/title/scenes.json', A = argv(), mode = process.argv[2];
// id, name on the card, which save of the run (the event it was written at; null = a new game), minutes into the chapter (GDD table of the same events)
export const LIST = [
  ['opening', '서막 — 금 간 종', null, 0], ['tower', '종탑 꼭대기', 'ev_tower_enter', 15], ['past', '백 년 전의 식탁', 'ev_past_wake', 20], ['home', '돌아온 오늘 밤', 'ev_return_first', 33], ['grave', '안개의 묘지', 'ev_graveyard_enter', 36],
  ['keeper', '묘지기의 밤', 'ev_keeper_greets', 45], ['ossuary', '배웅의 납골당', 'ev_oss_enter', 68], ['queen', '밴시 여왕', 'ev_boss_rest', 100], ['after', '맺음 뒤의 에슈빌', 'ending', 120],
];
if (mode === 'build') {
  const dir = String(A.from || '/tmp/claude-0/v3d/fx/bot/saves'), files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort(), scenes = [];
  for (const [id, name, ev, min] of LIST) {
    if (!ev) { scenes.push({ id, name, min, era: 'now', save: null }); continue; }
    const f = ev === 'ending' ? String(A.ending ?? files.at(-1)) : files.find((x) => x.replace(/^\d+_/, '') === ev + '.json'); if (!f) { console.error('no save for', id, ev); process.exit(1); }
    const o = JSON.parse(fs.readFileSync(f.includes('/') ? f : `${dir}/${f}`, 'utf8')), s = structuredClone(o.save ?? o); delete s.t; delete s.pt; delete s.why; if (id === 'after') s.why = 'end';
    s.pt = min * 60; scenes.push({ id, name, min, era: s.era, save: s }); console.log(id, f, s.area, s.era, 'hp', s.hp, 'coins', s.coins, JSON.stringify(s).length);
  }
  fs.writeFileSync(OUT, JSON.stringify({ v: 1, scenes })); console.log(OUT, fs.statSync(OUT).size);
}
