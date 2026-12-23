#!/usr/bin/env node
// Writes the two tables of chapter 2 that are COPIED from its sheet, never typed: docs/v2/PIECE2.md -> src/v2/data/p2_tables.js (the ids block of section 9)
// and src/v2/data/p2_dialogs.js (the ```ko blocks of 8.2 and 8.3). The sequences (p2_events.js) are written by hand.
//   node tools/v2/piece2_tables.mjs            write both files
//   node tools/v2/piece2_tables.mjs --check    exit 1 when a file differs from what the sheet gives now
// What the sheet does not say and this file decides: the split of a talk round a step (SPLIT), the voice and nights of new people (WHO), when a chronicle row shows (SHOW),
// when a map row or a bell is known (MAP rows below).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sheet = fs.readFileSync(path.join(ROOT, 'docs/v2/PIECE2.md'), 'utf8');
const ids = JSON.parse(/```json ids\n([\s\S]*?)\n```/.exec(sheet)[1]);

// ───────── the words ─────────
const NAME = { 엘리제: 'elise', 세라: 'sera', 하드윈: 'hadwin', '알베르토 신부': 'alberto', 로테: 'lotte', '에드문트 발크레인': 'edmund', '하드윈 1세': 'hadwin1', 카엘: 'kael', '망보는 수녀': 'sister_watch',
  '아그네스 수녀': 'agnes', 수녀: 'sister', '병자 곁의 수녀': 'sister_ward', '어린 수녀': 'sister_young', '거울 속 목소리': 'glass_voice', 엘제베트: 'elsebeth', 카밀라: 'camilla', 해설: 'narrator', 마르타: 'marta' };
const talks = {};
for (const m of sheet.matchAll(/```ko\n([\s\S]*?)\n```/g)) {
  let k = null;
  for (const ln of m[1].split('\n')) {
    if (!ln.trim()) continue; const h = /^\[(ev4_[a-z0-9_]+|talk:[a-z0-9_.]+)\]$/.exec(ln); if (h) { k = h[1]; if (talks[k]) throw new Error('twice: ' + k); talks[k] = []; continue; }
    const i = ln.indexOf(': '), who = NAME[ln.slice(0, i)]; if (!k || i < 0 || !who) throw new Error('not a line of a talk: ' + ln); talks[k].push([who, ln.slice(i + 2).replace(/｜/g, '\n')]);
  }
}
// a talk with a step in the middle of it: pages of the first part, of the second, …
const SPLIT = { ev4_open: [3, 2], ev4_blown: [2, 1], ev4_case_past: [5, 3], ev4_case_now: [3, 4], ev4_prop: [1, 1], ev4_bride_sent: [3, 1], ev4_anchor_past: [2, 3], ev4_anchor_home: [3, 1, 1] };
// a standing talk with two lines: the first one is said once this holds, else the second (sheet 8.3)
const SAID_ONCE = { 'sister.watch': 'bridge_bell', 'agnes.court': 'lantern_left', 'sister.ward': 'done:ev4_ward_clear', 'sister.young': 'done:ev4_table_past' };
const NAMED = { ev4_inn_night_1: 'p2.inn.night1', ev4_inn_again: 'p2.inn.again' };
// STAGE (S9): the face beside the words, where a line asks for it: talk -> { page: [who, mood] } (pages counted over the whole talk of the sheet, from 0)
const MOOD = {
  ev4_gate_held: { 1: ['agnes', 'warm'] }, ev4_court_past: { 2: ['agnes', 'warm'] }, ev4_shutters_done: { 0: ['agnes', 'warm'] }, ev4_case_past: { 4: ['agnes', 'warm'], 7: ['agnes', 'warm'] }, ev4_table_past: { 0: ['agnes', 'warm'] }, ev4_anchor_past: { 4: ['agnes', 'warm'] },
  ev4_hedge_open: { 0: ['sera', 'brave'] }, ev4_maid_refused: { 0: ['sera', 'brave'] }, ev4_case_now: { 4: ['sera', 'brave'] }, ev4_candles_lit: { 0: ['sera', 'brave'] }, ev4_bride_intro: { 4: ['sera', 'brave'] }, ev4_bride_bind: { 1: ['sera', 'brave'] }, ev4_anchor_home: { 4: ['sera', 'brave'] }, ev4_inn_night_1: { 9: ['sera', 'brave'] },
};
const D = {};
for (const [k, pages] of Object.entries(talks)) {
  for (const [i, [who, mood]] of Object.entries(MOOD[k] ?? {})) { if (pages[i]?.[0] !== who) throw new Error(`MOOD of ${k}: page ${i} is not said by ${who}`); pages[i][2] = mood; }
  if (['ev4_bride_face', 'ev4_bride_bind', 'ev4_bride_sent'].includes(k)) for (const p of pages) if (p[0] === 'elsebeth') p[2] = 'old';   // once her mirrors are lit her years are on her: the face beside her words too (VERIFY3)
  if (k.startsWith('talk:')) { const c = SAID_ONCE[k.slice(5)]; if (c && pages.length !== 2) throw new Error(k + ': two lines, the first for ' + c); D[k.slice(5)] = c ? [{ if: [c], pages: [pages[0]] }, { pages: [pages[1]] }] : [{ pages }]; continue; }   // a person of the area, spoken to
  const key = NAMED[k] ?? 'p2.' + k.slice(4), S = SPLIT[k];
  if (k === 'ev4_retry_bride') { D[key] = [{ if: ['mirrors_lit'], pages: [pages[1]] }, { pages: [pages[0]] }]; continue; }
  if (!S) { D[key] = [{ pages }]; continue; }
  if (S.reduce((a, n) => a + n, 0) !== pages.length) throw new Error('SPLIT of ' + k + ': the sheet has ' + pages.length + ' pages');
  let i = 0; S.forEach((n, j) => { D[key + '.' + (j + 1)] = [{ pages: pages.slice(i, i + n) }]; i += n; });
}
{ const c = ids.choices, o = (id) => ({ label: c[id].name, icon: c[id].icon, line: c[id].line, then: [['setFlag', id], ['toast', ids.toasts[id === 'prop_stone' ? 'propped_stone' : 'propped_wood'], 'info']] }); D['p2.prop.1'][0].choice = { options: [o('prop_stone'), o('prop_wood')] }; }
{ const m = /\(`ev4_maids_clear`\): 카엘: 「(\([^」]*\))」/.exec(sheet); if (!m) throw new Error('the line of the silver armour is gone from 8.2'); D['p2.maids_clear'] = [{ pages: [['kael', m[1].replace(/\. /, '.\n')]] }]; }   // said only while the picture is not built (can:armour)

// ───────── the tables ─────────
const WHO = {
  sister: ['장미 수녀원의 자매', ['past'], 'nun', '합쇼체(~십시오, ~습니다). 아그네스보다 짧다.'],
  sister_watch: ['다리를 지키는 자매', ['past'], 'nun', '합쇼체(~십시오, ~습니다). 아그네스보다 짧다.', 'nun'],
  sister_ward: ['병자를 돌보는 자매', ['past'], 'nun', '합쇼체(~십시오, ~습니다). 아그네스보다 짧다.', 'nun'],
  sister_young: ['장미 수녀원의 막내', ['past'], 'nun_young', '합쇼체(~습니다). 짧고 조심스럽다.', 'nun_young'],
  elsebeth: ['백작의 첫 신부', ['now'], 'elsebeth', '달고 느린 해체(~렴, ~구나, ~야). 버릇말 「어머」. 세라를 「작은 수녀」라 부른다.', 'elsebeth', { old: 'elsebeth_old' }],
  glass_voice: ['거울 속에서 들리는 목소리', ['past'], null, '엘제베트와 같은 말투. 이름은 아직 나오지 않는다.'],
  camilla: ['높은 창의 검붉은 사람', ['now'], 'camilla', '서늘한 반말. 한 번에 한 줄.', 'camilla'],
};
const UNLOCK = { bridge_bell: ['bridge_bell'], seven_sisters: ['met_agnes'], for_the_next: ['lantern_found'], seven_candles: ['candles_lit'], mirror_shutters: ['mirrors_lit'], unfading_rose: ['elsebeth_sent'], mirror_anchor: ['anchor_now'], smith_chest: ['whip_tempered'], first_stilled: ['stilled_freed'], broken_prayer: ['never'] };
const SHOW = { broken_prayer: ['lantern_found'] };
const withId = (o, f) => Object.fromEntries(Object.entries(o).map(([id, v]) => [id, { id, ...f(v, id) }]));
const T = {
  PEOPLE: withId(ids.people, (name, id) => { const w = WHO[id]; if (!w) throw new Error('WHO has no ' + id); return { name, title: w[0], eras: w[1], model: w[2], portrait: w[4] ?? null, ...(w[5] ? { moods: w[5] } : {}), side: 'left', voice: w[3] }; }),
  ITEMS: withId(ids.items, (v) => v),
  OBJECTIVES: withId(ids.objectives, (text) => ({ text })),
  CHRONICLE: withId(ids.chronicle, (v, id) => ({ order: v.order, kind: v.kind, title: v.title, body: v.text, ...(v.kind === 'blank' ? { past: v.past ?? '', now: v.now ?? '' } : {}),
    ...(v.pastTitle ? { pastTitle: v.pastTitle, nowTitle: v.nowTitle } : {}), ...(v.did ? { did: v.did } : {}), ...(v.place ? { place: v.place } : {}), ...(v.era ? { era: v.era } : {}), unlock: UNLOCK[id], show: SHOW[id] ?? v.place?.if ?? UNLOCK[id] })),
  FLAGS: Object.fromEntries(Object.entries(ids.flags).map(([k, v]) => [k, { means: v.means, ...(v.world ? { world: true } : {}), ...(v.quiet ? { quiet: true } : {}), set: v.set, read: v.read }])),
  LETTERS: ids.screens.letters,
  GROWTH: ids.growth,
  TEXT: {
    chapters: { ch4: ids.banners.ch4, end2: ids.banners.end2 },
    banners: Object.fromEntries(Object.entries(ids.banners).filter(([k]) => k !== 'ch4' && k !== 'end2')),
    areas: Object.fromEntries(Object.entries(ids.areas).map(([k, a]) => [k, { name: a.name, sub: a.sub }])),
    sections: ids.sections,
    boss: Object.fromEntries(Object.entries(ids.boss).filter(([k]) => k !== 'attacks')),
    attacks: { elsebeth: ids.boss.attacks },
    kinds: Object.fromEntries(Object.entries(ids.kinds).map(([k, v]) => [k, v.name])),
    toasts: ids.toasts,
    system: { newer_save: ids.system.newer_save },
    screens: { caller: ids.screens.caller, inn: ids.screens.inn },
    prompts: ids.prompts,
    endings: { r2: ids.endings.r2 },
    shots: ids.shots,
    music: ids.music,
  },
  MAP: {
    rings: ids.screens.map.rings,
    areas: ids.screens.map.areas,
    // been there: `seen` by night; the hill is on the sheet from Elise's letter on, the convent always was (named, far) and can be entered now
    places: ids.screens.map.places.map(({ replaces, ...p }) => p.id === 'rosehill' ? { ...p, open: ['p2_open'], seen: { now: ['done:ev4_hill_enter'], past: ['done:ev4_hill_past'] } } : p.id === 'convent' ? { ...p, seen: { now: ['done:ev4_court_now'], past: ['done:ev4_court_past'] } } : p),
    roads: ids.screens.map.roads,
    bells: [
      { id: 'hill_bell', name: ids.bells.find((b) => b.id === 'hill_bell').name, place: 'rosehill', spot: 'hill_bell', spawn: 'bell', awake: ['done:ev4_hill_past'] },
      { id: 'bridge_bell', name: ids.bells.find((b) => b.id === 'bridge_bell').name, place: 'rosehill', spot: 'bridge_bell', spawn: 'far', awake: ['bridge_bell'], post: ['done:ev4_gorge'], mine: true },
    ],
    goals: ids.goals,
  },
  PLAY_EVENTS: Object.keys(ids.playEvents),
};

// ───────── written as plain literals ─────────
const q = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
const key = (k) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : q(k));
function flat(v) { return typeof v === 'string' ? q(v) : v === null || typeof v !== 'object' ? String(v) : Array.isArray(v) ? '[' + v.map(flat).join(', ') + ']' : Object.keys(v).length ? '{ ' + Object.entries(v).map(([k, x]) => key(k) + ': ' + flat(x)).join(', ') + ' }' : '{}'; }
function put(v, ind) { const s = flat(v); if (s.length + ind.length < 150 || v === null || typeof v !== 'object') return s; const n = ind + '  '; return Array.isArray(v) ? '[\n' + v.map((x) => n + put(x, n)).join(',\n') + ',\n' + ind + ']' : '{\n' + Object.entries(v).map(([k, x]) => n + key(k) + ': ' + put(x, n)).join(',\n') + ',\n' + ind + '}'; }
const HEAD = (what) => `// Chapter 2 of the 3D edition (piece 2, 「장미 수녀원」): ${what}. Shape: docs/v2/DATA_FORMAT.md 15.\n// WRITTEN BY tools/v2/piece2_tables.mjs FROM docs/v2/PIECE2.md - never edit this file: change the sheet and run the tool again.\n\n`;
const OUT = {
  'src/v2/data/p2_tables.js': HEAD('items, objectives, chronicle, flags, people, texts, the map, letters, growth') + Object.entries(T).map(([k, v]) => `export const P2_${k} = ${put(v, '')};\n`).join('\n'),
  'src/v2/data/p2_dialogs.js': HEAD('every spoken line') + 'export const P2_DIALOGS = ' + put(D, '') + ';\n',
};
let bad = 0;
for (const [f, text] of Object.entries(OUT)) {
  const p = path.join(ROOT, f), old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  if (process.argv.includes('--check')) { if (old !== text) { bad++; console.log('FAIL', f, 'is not what the sheet gives'); } else console.log('ok  ', f); }
  else { fs.writeFileSync(p, text); console.log(old === text ? 'same' : 'wrote', f, text.length, 'bytes'); }
}
if (!process.argv.includes('--check')) console.log(Object.keys(D).length, 'talks,', Object.values(D).flat().reduce((a, v) => a + v.pages.length, 0), 'pages');
process.exit(bad ? 1 : 0);
