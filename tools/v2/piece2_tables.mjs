#!/usr/bin/env node
// Writes the two tables of chapter 2 that are COPIED from its sheet, never typed: docs/v2/PIECE2.md -> src/v2/data/p2_tables.js (the ids block of section 9)
// and src/v2/data/p2_dialogs.js (the ```ko blocks of 8.2 and 8.3). The sequences (p2_events.js) are written by hand.
//   node tools/v2/piece2_tables.mjs            write both files
//   node tools/v2/piece2_tables.mjs --check    exit 1 when a file differs from what the sheet gives now
//   node tools/v2/piece2_tables.mjs --piece 4 [--sheet docs/v2/PIECE4.md] [--check] [--out /tmp/dir]    the same for another piece (rows: sheet_pieces.mjs): p4_tables.js and p4_dialogs.js
//     (--out writes them into that folder instead of src/v2/data). For piece 4 this file decides NOTHING: what it decided for piece 2 stands in the ids block under "tables", every key may be left out:
//     "tables": { "names": { "말하는 이름": "id" }, "who": { "id": { title, eras, model, voice, portrait, moods } }, "split": { "ev6_x": [3, 2] }, "saidOnce": { "talk.id": "condition" },
//       "named": { "ev6_x": "p4.other.key" }, "moods": { "ev6_x": { "0": ["who", "mood"] } }, "unlock": { "row": ["condition"] }, "show": { "row": ["condition"] },
//       "variants": { "talk.id.x": { "of": "talk.id", "when": ["condition"] } } }   (the words of [talk:talk.id.x] stand IN FRONT OF the list of talk.id with that condition; when talk.id is not in this sheet they go into Pn_FRONT and data/index.js puts them there)
//     Also by the ids block for piece 4: "choiceIn": { "ev6_x": { "flag_a": "toast_a", "flag_b": "toast_b" } } puts the choices into a talk; a map place carries its own open / seen, a travelling bell its own awake (post, mine, spawn, spot).
// What the sheet does not say and this file decides: the split of a talk round a step (SPLIT), the voice and nights of new people (WHO), when a chronicle row shows (SHOW),
// when a map row or a bell is known (MAP rows below).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pieceRow } from './sheet_pieces.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROW = pieceRow(), TWO = ROW.n === 2, EV = ROW.ev;
const sheet = fs.readFileSync(path.resolve(ROOT, ROW.sheet), 'utf8');
const ids = JSON.parse(/```json ids\n([\s\S]*?)\n```/.exec(sheet)[1]), BY = ids.tables ?? {};

// ───────── the words ─────────
const NAME = { 엘리제: 'elise', 세라: 'sera', 하드윈: 'hadwin', '알베르토 신부': 'alberto', 로테: 'lotte', '에드문트 발크레인': 'edmund', '하드윈 1세': 'hadwin1', 카엘: 'kael', '망보는 수녀': 'sister_watch',
  '아그네스 수녀': 'agnes', 수녀: 'sister', '병자 곁의 수녀': 'sister_ward', '어린 수녀': 'sister_young', '거울 속 목소리': 'glass_voice', 엘제베트: 'elsebeth', 카밀라: 'camilla', 해설: 'narrator', 마르타: 'marta' };
if (!TWO) for (const k of ['people', 'items', 'objectives', 'chronicle', 'flags', 'banners', 'areas', 'sections', 'boss', 'kinds', 'toasts', 'prompts', 'endings', 'shots', 'music', 'goals', 'choices']) ids[k] ??= {};   // a sheet in the making may lack some
if (!TWO) { ids.bells ??= []; ids.screens ??= {}; ids.screens.map ??= {}; for (const [k, v] of [['areas', {}], ['places', []], ['roads', []]]) ids.screens.map[k] ??= v; }
if (!TWO) {   // the names of everybody the pieces before have, then the sheet's own people (they win), then what "tables.names" says
  // (read from the people's own files, not from index.js: the sequences of this piece need the very tables that are written here)
  const { PEOPLE } = await import('../../src/v2/data/people.js'), { P2_PEOPLE } = await import('../../src/v2/data/p2_tables.js'); for (const k of Object.keys(NAME)) delete NAME[k];
  for (const p of Object.values({ ...PEOPLE, ...P2_PEOPLE })) if (p.name) NAME[p.name] ??= p.id; NAME['해설'] = 'narrator';
  for (const [id, n] of Object.entries(ids.people ?? {})) NAME[n] = id; Object.assign(NAME, BY.names);
}
const talks = {}, HEADLINE = new RegExp(`^\\[(${EV}[a-z0-9_]+|talk:[a-z0-9_.]+)\\]$`);
for (const m of sheet.matchAll(/```ko\n([\s\S]*?)\n```/g)) {
  let k = null;
  for (const ln of m[1].split('\n')) {
    if (!ln.trim()) continue; const h = HEADLINE.exec(ln); if (h) { k = h[1]; if (talks[k]) throw new Error('twice: ' + k); talks[k] = []; continue; }
    const i = ln.indexOf(': '), who = NAME[ln.slice(0, i)]; if (!k || i < 0 || !who) throw new Error('not a line of a talk: ' + ln); talks[k].push([who, ln.slice(i + 2).replace(/｜/g, '\n')]);
  }
}
// a talk with a step in the middle of it: pages of the first part, of the second, …
const SPLIT = !TWO ? BY.split ?? {} : { ev4_open: [3, 2], ev4_blown: [2, 1], ev4_case_past: [5, 3], ev4_case_now: [3, 4], ev4_prop: [1, 1], ev4_bride_sent: [3, 1], ev4_anchor_past: [2, 3], ev4_anchor_home: [3, 1, 1] };
// a standing talk with two lines: the first one is said once this holds, else the second (sheet 8.3)
const SAID_ONCE = !TWO ? BY.saidOnce ?? {} : { 'sister.watch': 'bridge_bell', 'agnes.court': 'lantern_left', 'sister.ward': 'done:ev4_ward_clear', 'sister.young': 'done:ev4_table_past' };
const NAMED = !TWO ? BY.named ?? {} : { ev4_inn_night_1: 'p2.inn.night1', ev4_inn_again: 'p2.inn.again' };
// STAGE (S9): the face beside the words, where a line asks for it: talk -> { page: [who, mood] } (pages counted over the whole talk of the sheet, from 0)
const MOOD = !TWO ? BY.moods ?? {} : {
  ev4_gate_held: { 1: ['agnes', 'warm'] }, ev4_court_past: { 2: ['agnes', 'warm'] }, ev4_shutters_done: { 0: ['agnes', 'warm'] }, ev4_case_past: { 4: ['agnes', 'warm'], 7: ['agnes', 'warm'] }, ev4_table_past: { 0: ['agnes', 'warm'] }, ev4_anchor_past: { 4: ['agnes', 'warm'] },
  ev4_hedge_open: { 0: ['sera', 'brave'] }, ev4_maid_refused: { 0: ['sera', 'brave'] }, ev4_case_now: { 4: ['sera', 'brave'] }, ev4_candles_lit: { 0: ['sera', 'brave'] }, ev4_bride_intro: { 4: ['sera', 'brave'] }, ev4_bride_bind: { 1: ['sera', 'brave'] }, ev4_anchor_home: { 4: ['sera', 'brave'] }, ev4_inn_night_1: { 9: ['sera', 'brave'] },
};
const D = {};
for (const [k, pages] of Object.entries(talks)) {
  for (const [i, [who, mood]] of Object.entries(MOOD[k] ?? {})) { if (pages[i]?.[0] !== who) throw new Error(`MOOD of ${k}: page ${i} is not said by ${who}`); pages[i][2] = mood; }
  if (TWO && ['ev4_bride_face', 'ev4_bride_bind', 'ev4_bride_sent'].includes(k)) for (const p of pages) if (p[0] === 'elsebeth') p[2] = 'old';   // once her mirrors are lit her years are on her: the face beside her words too (VERIFY3)
  if (k.startsWith('talk:')) { const c = SAID_ONCE[k.slice(5)]; if (c && pages.length !== 2) throw new Error(k + ': two lines, the first for ' + c); D[k.slice(5)] = c ? [{ if: [c], pages: [pages[0]] }, { pages: [pages[1]] }] : [{ pages }]; continue; }   // a person of the area, spoken to
  const key = NAMED[k] ?? ROW.dialog + k.slice(EV.length), S = SPLIT[k];
  if (k === 'ev4_retry_bride') { D[key] = [{ if: ['mirrors_lit'], pages: [pages[1]] }, { pages: [pages[0]] }]; continue; }
  if (!S) { D[key] = [{ pages }]; continue; }
  if (S.reduce((a, n) => a + n, 0) !== pages.length) throw new Error('SPLIT of ' + k + ': the sheet has ' + pages.length + ' pages');
  let i = 0; S.forEach((n, j) => { D[key + '.' + (j + 1)] = [{ pages: pages.slice(i, i + n) }]; i += n; });
}
if (TWO) { const c = ids.choices, o = (id) => ({ label: c[id].name, icon: c[id].icon, line: c[id].line, then: [['setFlag', id], ['toast', ids.toasts[id === 'prop_stone' ? 'propped_stone' : 'propped_wood'], 'info']] }); D['p2.prop.1'][0].choice = { options: [o('prop_stone'), o('prop_wood')] }; }
if (TWO) { const m = /\(`ev4_maids_clear`\): 카엘: 「(\([^」]*\))」/.exec(sheet); if (!m) throw new Error('the line of the silver armour is gone from 8.2'); D['p2.maids_clear'] = [{ pages: [['kael', m[1].replace(/\. /, '.\n')]] }]; }   // said only while the picture is not built (can:armour)
const FRONT = {};   // the variants of talks that older pieces have
for (const [k, v] of Object.entries(TWO ? {} : BY.variants ?? {}).reverse()) {   // (reversed: the first of the sheet stands first in the list)
  if (!D[k] || !v.of || !v.when?.length) throw new Error('variants: no talk, "of" or "when" for ' + k); if (BY.variants[v.of]) throw new Error('variants: a variant of a variant ' + k);
  const row = { if: v.when, pages: D[k][0].pages }; if (D[k].length !== 1) throw new Error('variants: ' + k + ' has more than one list'); delete D[k]; (D[v.of] ?? (FRONT[v.of] ??= [])).unshift(row);
}
for (const [k, m] of Object.entries(TWO ? {} : ids.choiceIn ?? {})) {   // a choice at the end of a talk (of its first part, when it is split)
  const key = NAMED[k] ?? ROW.dialog + k.slice(EV.length), d = D[key] ?? D[key + '.1']; if (!d) throw new Error('choiceIn: no talk ' + k);
  d[0].choice = { options: Object.entries(m).map(([f, toast]) => { const c = ids.choices[f]; if (!c) throw new Error('choiceIn: no choice ' + f); if (toast && !ids.toasts[toast]) throw new Error('choiceIn: no toast ' + toast); return { label: c.name, icon: c.icon, line: c.line, then: [['setFlag', f], ...(toast ? [['toast', ids.toasts[toast], 'info']] : [])] }; }) };
}

// ───────── the tables ─────────
const WHO = !TWO ? Object.fromEntries(Object.entries(BY.who ?? {}).map(([id, w]) => [id, [w.title, w.eras, w.model ?? null, w.voice, w.portrait, w.moods]])) : {
  sister: ['장미 수녀원의 자매', ['past'], 'nun', '합쇼체(~십시오, ~습니다). 아그네스보다 짧다.'],
  sister_watch: ['다리를 지키는 자매', ['past'], 'nun', '합쇼체(~십시오, ~습니다). 아그네스보다 짧다.', 'nun'],
  sister_ward: ['병자를 돌보는 자매', ['past'], 'nun', '합쇼체(~십시오, ~습니다). 아그네스보다 짧다.', 'nun'],
  sister_young: ['장미 수녀원의 막내', ['past'], 'nun_young', '합쇼체(~습니다). 짧고 조심스럽다.', 'nun_young'],
  elsebeth: ['백작의 첫 신부', ['now'], 'elsebeth', '달고 느린 해체(~렴, ~구나, ~야). 버릇말 「어머」. 세라를 「작은 수녀」라 부른다.', 'elsebeth', { old: 'elsebeth_old' }],
  glass_voice: ['거울 속에서 들리는 목소리', ['past'], null, '엘제베트와 같은 말투. 이름은 아직 나오지 않는다.'],
  camilla: ['높은 창의 검붉은 사람', ['now'], 'camilla', '서늘한 반말. 한 번에 한 줄.', 'camilla'],
};
const UNLOCK = !TWO ? BY.unlock ?? {} : { bridge_bell: ['bridge_bell'], seven_sisters: ['met_agnes'], for_the_next: ['lantern_found'], seven_candles: ['candles_lit'], mirror_shutters: ['mirrors_lit'], unfading_rose: ['elsebeth_sent'], mirror_anchor: ['anchor_now'], smith_chest: ['whip_tempered'], first_stilled: ['stilled_freed'], broken_prayer: ['never'] };
const SHOW = !TWO ? BY.show ?? {} : { broken_prayer: ['lantern_found'] };
const withId = (o, f) => Object.fromEntries(Object.entries(o).map(([id, v]) => [id, { id, ...f(v, id) }]));
const T = {
  PEOPLE: withId(ids.people, (name, id) => { const w = WHO[id]; if (!w) throw new Error('WHO has no ' + id); return { name, title: w[0], eras: w[1], model: w[2], portrait: w[4] ?? null, ...(w[5] ? { moods: w[5] } : {}), side: 'left', voice: w[3] }; }),
  ITEMS: withId(ids.items, (v) => v),
  OBJECTIVES: withId(ids.objectives, (text) => ({ text })),
  CHRONICLE: withId(ids.chronicle, (v, id) => ({ order: v.order, kind: v.kind, title: v.title, body: v.text, ...(v.kind === 'blank' ? { past: v.past ?? '', now: v.now ?? '' } : {}),
    ...(v.pastTitle ? { pastTitle: v.pastTitle, nowTitle: v.nowTitle } : {}), ...(v.did ? { did: v.did } : {}), ...(v.place ? { place: v.place } : {}), ...(v.era ? { era: v.era } : {}), unlock: UNLOCK[id] ?? (TWO ? undefined : v.did ?? ['never']), show: SHOW[id] ?? v.place?.if ?? UNLOCK[id] ?? (TWO ? undefined : v.did ?? ['never']) })),
  FLAGS: Object.fromEntries(Object.entries(ids.flags).map(([k, v]) => [k, { means: v.means, ...(v.world ? { world: true } : {}), ...(v.quiet ? { quiet: true } : {}), set: v.set, read: v.read }])),
  LETTERS: TWO ? ids.screens.letters : ids.screens.letters ?? [],
  GROWTH: TWO ? ids.growth : ids.growth ?? null,
  TEXT: {
    chapters: Object.fromEntries([ROW.strip, ROW.card].filter((k) => TWO || ids.banners[k]).map((k) => [k, ids.banners[k]])),
    banners: Object.fromEntries(Object.entries(ids.banners).filter(([k]) => k !== ROW.strip && k !== ROW.card)),
    areas: Object.fromEntries(Object.entries(ids.areas).map(([k, a]) => [k, { name: a.name, sub: a.sub }])),
    sections: ids.sections,
    boss: Object.fromEntries(Object.entries(ids.boss).filter(([k]) => k !== 'attacks')),
    attacks: TWO ? { elsebeth: ids.boss.attacks } : ids.boss.attacks ?? {},   // (piece 4: "attacks": { "gareth": [names] })
    kinds: Object.fromEntries(Object.entries(ids.kinds).map(([k, v]) => [k, v.name])),
    toasts: ids.toasts,
    system: TWO ? { newer_save: ids.system.newer_save } : ids.system ?? {},
    screens: TWO ? { caller: ids.screens.caller, inn: ids.screens.inn } : Object.fromEntries(Object.entries(ids.screens).filter(([k]) => !['map', 'letters', 'scenes'].includes(k))),
    prompts: ids.prompts,
    endings: TWO ? { r2: ids.endings.r2 } : ids.endings,
    shots: ids.shots,
    music: ids.music,
  },
  MAP: {
    rings: TWO ? ids.screens.map.rings : ids.screens.map.rings ?? null,
    areas: ids.screens.map.areas,
    // been there: `seen` by night; the hill is on the sheet from Elise's letter on, the convent always was (named, far) and can be entered now
    places: ids.screens.map.places.map(({ replaces, ...p }) => p.id === 'rosehill' ? { ...p, open: ['p2_open'], seen: { now: ['done:ev4_hill_enter'], past: ['done:ev4_hill_past'] } } : p.id === 'convent' ? { ...p, seen: { now: ['done:ev4_court_now'], past: ['done:ev4_court_past'] } } : p),
    roads: ids.screens.map.roads,
    bells: !TWO ? ids.bells.filter((b) => b.travel).map((b) => ({ id: b.id, name: b.name, area: b.area, place: b.place ?? ids.screens.map.areas[b.area] ?? b.area, spot: b.spot ?? b.id, spawn: b.spawn ?? 'bell', awake: b.awake ?? [b.id], ...(b.post ? { post: b.post } : {}), ...(b.mine ? { mine: true } : {}), ...(b.reach ? { reach: b.reach } : {}) })) : [
      { id: 'hill_bell', name: ids.bells.find((b) => b.id === 'hill_bell').name, place: 'rosehill', spot: 'hill_bell', spawn: 'bell', awake: ['done:ev4_hill_past'] },
      { id: 'bridge_bell', name: ids.bells.find((b) => b.id === 'bridge_bell').name, place: 'rosehill', spot: 'bridge_bell', spawn: 'far', awake: ['bridge_bell'], post: ['done:ev4_gorge'], mine: true },
    ],
    goals: ids.goals,
  },
  PLAY_EVENTS: Object.keys(ids.playEvents ?? {}),
};

// ───────── written as plain literals ─────────
const q = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
const key = (k) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : q(k));
function flat(v) { return typeof v === 'string' ? q(v) : v === null || typeof v !== 'object' ? String(v) : Array.isArray(v) ? '[' + v.map(flat).join(', ') + ']' : Object.keys(v).length ? '{ ' + Object.entries(v).map(([k, x]) => key(k) + ': ' + flat(x)).join(', ') + ' }' : '{}'; }
function put(v, ind) { const s = flat(v); if (s.length + ind.length < 150 || v === null || typeof v !== 'object') return s; const n = ind + '  '; return Array.isArray(v) ? '[\n' + v.map((x) => n + put(x, n)).join(',\n') + ',\n' + ind + ']' : '{\n' + Object.entries(v).map(([k, x]) => n + key(k) + ': ' + put(x, n)).join(',\n') + ',\n' + ind + '}'; }
const HEAD = (what) => `// Chapter ${ROW.chapter} of the 3D edition (piece ${ROW.n}, 「${ROW.title}」): ${what}. Shape: docs/v2/DATA_FORMAT.md 15.\n// WRITTEN BY tools/v2/piece2_tables.mjs${TWO ? '' : ' --piece ' + ROW.n} FROM ${TWO ? 'docs/v2/PIECE2.md' : ROW.sheet} - never edit this file: change the sheet and run the tool again.\n\n`;
const OUT = {
  [ROW.out + '_tables.js']: HEAD('items, objectives, chronicle, flags, people, texts, the map, letters, growth') + Object.entries(T).map(([k, v]) => `export const ${ROW.T}_${k} = ${put(v, '')};\n`).join('\n'),
  [ROW.out + '_dialogs.js']: HEAD('every spoken line') + `export const ${ROW.T}_DIALOGS = ` + put(D, '') + ';\n' + (TWO ? '' : `\n// put in front of the lists that older pieces have (data/index.js)\nexport const ${ROW.T}_FRONT = ` + put(FRONT, '') + ';\n'),
};
let bad = 0; const oi = process.argv.indexOf('--out'), DIR = oi > 0 ? path.resolve(process.argv[oi + 1]) : null; if (DIR) fs.mkdirSync(DIR, { recursive: true });
for (const [f, text] of Object.entries(OUT)) {
  const p = DIR ? path.join(DIR, path.basename(f)) : path.join(ROOT, f), old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  if (process.argv.includes('--check')) { if (old !== text) { bad++; console.log('FAIL', f, 'is not what the sheet gives'); } else console.log('ok  ', f); }
  else { fs.writeFileSync(p, text); console.log(old === text ? 'same' : 'wrote', f, text.length, 'bytes'); }
}
if (!process.argv.includes('--check')) console.log(Object.keys(D).length, 'talks,', Object.values(D).flat().reduce((a, v) => a + v.pages.length, 0), 'pages');
process.exit(bad ? 1 : 0);
