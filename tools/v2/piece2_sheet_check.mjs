#!/usr/bin/env node
// PIECE 2 sheet check (unit U0 of docs/v2/plans/plan_piece2.md; grown on 2026-12-23 with what three readers found it passing: events no match can read, objectives without a goal, the hand clock, films, beds, scenes, parts, taken section numbers, the generation list, the owner's page). Node only, about a second, no browser. It only READS src/ and assets/.
// Reads docs/v2/PIECE2.md (the fenced `json ids` block, the minute table of section 2, the beat table of section 8.1, the fenced `ko` blocks)
// and the live tables (src/v2/data, src/v2/world, src/v2/play, the story host's shot and music lists, the shipped fonts) and prints one line per rule.
//
//   node tools/v2/piece2_sheet_check.mjs            # exit 0 = every line holds, exit 1 = a line failed
//   node tools/v2/piece2_sheet_check.mjs --verbose  # also what was read and what was skipped
//   node tools/v2/piece2_sheet_check.mjs --sheet /tmp/x.md   # check a copy of the sheet (to see that a broken sheet fails)
//   node tools/v2/piece2_sheet_check.mjs --piece 4 [--sheet docs/v2/PIECE4.md] [--verbose]   # the sheet of piece 4 (row 4 of sheet_pieces.mjs) with the same lines, against makeStory(2) as "what is there already".
//     Different for piece 4: the clock runs from the table's first row to its last · what is not built yet is a note, not a fault · section 14 may be empty · the numbers that only piece 2's rooms had (three bells, seven candles) are not asked for ·
//     "check" in the ids block names the exceptions: { "bossGroups": [], "freeGroups": [] (any aim), "wokenElsewhere": [] (groups no beat wakes), "shownBy": [] (quiet world flags no part owns), "buttons": [] (new button names a tip may quote) } · docs/v2/piece4/gen_requests.json has rows { name, use, kind, prompt, credits, round, must }, sum at most 200
// SINCE 2026-12-23 THE SHEET IS BEING BUILT: an id of the sheet found in the code is right when it is the sheet's own thing (line "built things mean what the sheet says")
// and wrong when chapter 1 had the name first (tools/v2/fixtures/piece1_ids.json, frozen that day). A contract that already stands in its note (same number and "PIECE 2" in its title) is right.
//
// The font line knows the shipped syllables the way `python3 tools/fonts/build_fonts.py --check` does: assets/fonts/fonts.json names the files,
// and the character map of each .woff2 is read with fontTools (python3 -c, read only). Without fontTools it falls back to "syllables already under src/".

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { pieceRow } from './sheet_pieces.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VERBOSE = process.argv.includes('--verbose');
const ROW = pieceRow(), TWO = ROW.n === 2, EV = ROW.ev, SHEET = path.resolve(TWO && !process.argv.includes('--sheet') ? ROOT : process.cwd(), process.argv.includes('--sheet') ? ROW.sheet : path.join(ROOT, ROW.sheet));   // --sheet <copy>: try the check on a changed copy
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const lines = [], notes = [];
let failed = 0;
const line = (ok, text, detail = []) => { lines.push((ok ? '  ok  ' : '  FAIL ') + text); for (const d of detail.slice(0, 24)) lines.push('         ' + d); if (detail.length > 24) lines.push(`         … ${detail.length - 24} more`); if (!ok) failed++; };
const note = (t) => notes.push(t);
/** the page rule's width (tools/v2/story_check.mjs): Hangul and other wide characters 1, everything else 0.5 */
const width = (s) => { let w = 0; for (const ch of s) { const c = ch.codePointAt(0); w += (c >= 0x1100 && c <= 0x11ff) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xff60) ? 1 : 0.5; } return w; };
const ticks = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const BUTTONS = ['공격', '점프', '구르기', '등불', '걸기', '종', '다음 적'];   // (piece 4: "check": { "buttons": [] } adds the new names)

// ───────────────────────── the sheet ─────────────────────────
if (!fs.existsSync(SHEET)) { console.log('FAIL: ' + SHEET + ' does not exist'); process.exit(1); }
const md = fs.readFileSync(SHEET, 'utf8');
const idsM = md.match(/```json ids\n([\s\S]*?)\n```/);
if (!idsM) { console.log('FAIL: no fenced block "json ids" in ' + ROW.sheet); process.exit(1); }
let ids;
try { ids = JSON.parse(idsM[1]); } catch (e) { console.log('FAIL: the ids block is not JSON: ' + e.message); process.exit(1); }
const section = (from, to) => { const a = md.indexOf('\n## ' + from), b = md.indexOf('\n## ' + to); return a < 0 ? '' : md.slice(a, b < 0 ? md.length : b); };
if (!TWO) {   // a sheet in the making may lack a key: named once, then read as empty
  const lack = []; for (const [k, v] of Object.entries({ areas: {}, areaFlags: {}, sections: {}, spawns: {}, addToExisting: {}, exits: [], sharedEvents: [], hotspots: [], triggers: [], enemyGroups: [], kinds: {}, models: [], handProps: [], people: {}, bells: [], bellMarks: [], lightables: [], mirrors: [], stilled: { ids: [] }, flags: {}, items: {}, choices: {}, chronicle: {}, objectives: {}, prompts: {}, toasts: {}, banners: {}, boss: {}, endings: {}, screens: {}, shots: {}, music: {}, playEvents: {}, balance: {}, goals: {}, films: [], beds: {}, newSounds: [], sequences: [], parts: [], check: {} })) if (ids[k] === undefined) { ids[k] = v; if (!['stilled', 'mirrors', 'choices', 'handProps', 'addToExisting', 'sharedEvents', 'check', 'lightables'].includes(k)) lack.push(k); }
  for (const [k, v] of [['letters', []], ['scenes', []], ['map', { places: [], roads: [], areas: {} }]]) if (ids.screens[k] === undefined) { ids.screens[k] = v; lack.push('screens.' + k); }
  for (const a of Object.keys(ids.areas)) if (!ids.spawns[a]) { ids.spawns[a] = []; lack.push('spawns.' + a); }
  ids.dialogPrefix ??= ROW.dialog; ids.balance = { hold: [], holdSeconds: [22, 30], commonSeconds: [8, 16], bossSeconds: [0, 600], markFloor: 0.45, ...ids.balance };
  line(!lack.length, `the ids block has every key of the shape (PIECE2.md section 9)`, lack.map((k) => `"${k}" is missing`));
}
const CHECK = ids.check ?? {}; if (!TWO) BUTTONS.push(...(CHECK.buttons ?? []));
const cellsOf = (l) => l.split('|').slice(1, -1).map((c) => c.trim());

// ───────────────────────── the live tables ─────────────────────────
const DATA = await imp('src/v2/data/index.js'), S = DATA.makeStory ? DATA.makeStory(ROW.base) : DATA.STORY, S2 = DATA.makeStory ? DATA.makeStory(ROW.n) : S;   // chapter 1 alone · with chapter 2
const liveEvents = new Set((Array.isArray(S.EVENTS) ? S.EVENTS : Object.values(S.EVENTS)).map((e) => e.id));
const liveEnds = new Set(); for (const e of (Array.isArray(S.EVENTS) ? S.EVENTS : Object.values(S.EVENTS))) JSON.stringify(e.steps ?? []).replace(/\["end","([^"]+)"\]/g, (_, id) => (liveEnds.add(id), ''));
const liveChron = Array.isArray(S.CHRONICLE) ? S.CHRONICLE : Object.values(S.CHRONICLE);
const P2_FLAGS = ROW.flags, BUILT = TWO || S2.EVENTS.length > S.EVENTS.length, TABLED = TWO || Object.keys(S2.TEXT.areas).length > Object.keys(S.TEXT.areas).length;   // things of the sheet that exist only with these flags are looked at with them (chapter 1's areas change by nothing else)
let world = null, liveAreas = {}, worldHow = 'src/v2/world/index.js, every area built with p2_open and sera_joined';
try {
  const { loadPropsNode } = await imp('tools/v2/world_node.mjs'); loadPropsNode();
  world = await imp('src/v2/world/index.js');
  for (const id of Object.keys(world.AREAS)) { try { liveAreas[id] = await world.AREAS[id](P2_FLAGS); } catch (e) { liveAreas[id] = null; note(`area ${id} could not be built: ${String(e?.message ?? e)}`); } }
} catch (e) {
  worldHow = 'src/v2/world/index.js read as text (the module did not load: ' + String(e?.message ?? e).slice(0, 80) + ')';
  const t = fs.readFileSync(path.join(ROOT, 'src/v2/world/index.js'), 'utf8'), m = t.match(/export const AREAS = \{([\s\S]*?)\n\};/);
  for (const k of (m ? m[1].matchAll(/^\s*(\w+):/gm) : [])) liveAreas[k[1]] = null;
}
let liveKinds = new Set();
try { liveKinds = new Set(Object.keys((await imp('src/v2/play/enemies.js')).KINDS)); } catch (e) {
  for (const m of fs.readFileSync(path.join(ROOT, 'src/v2/play/enemies.js'), 'utf8').matchAll(/^\s{2}(\w+): K\(/gm)) liveKinds.add(m[1]);
  note('src/v2/play/enemies.js read as text (the module did not load)');
}
for (const k of world?.ENEMY_KINDS ?? []) liveKinds.add(k);
const host = fs.existsSync(path.join(ROOT, 'src/v2/game/storyhost.js')) ? fs.readFileSync(path.join(ROOT, 'src/v2/game/storyhost.js'), 'utf8') : '';
const keysOf = (src, name) => {   // the keys of `const NAME = { … };` written on one line or on several
  const one = src.match(new RegExp('(?:export )?const ' + name + ' = \\{([^\\n]*)\\};')), many = one ? null : src.match(new RegExp('(?:export )?const ' + name + ' = \\{([\\s\\S]*?)\\n\\};'));
  const body = one ? one[1] : many ? many[1] : '';
  return new Set([...body.matchAll(/(?:^|[,{\s])(\w+):\s*(?:\{|')/g)].map((x) => x[1]));
};
const liveShots = new Set([...Object.keys(S.TEXT.shots ?? {}), ...keysOf(host, 'SHOTS')]);
const liveMusic = new Set([...Object.keys(S.TEXT.music ?? {}), ...keysOf(host, 'MUSIC')]);
const modelFiles = new Set(fs.existsSync(path.join(ROOT, 'assets/v2/char3d')) ? fs.readdirSync(path.join(ROOT, 'assets/v2/char3d')).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)) : []);
const liveWorldEvents = new Set(), liveHooks = {};
for (const [id, a] of Object.entries(liveAreas)) {
  if (!a) continue;
  liveHooks[id] = { spawns: new Set(Object.keys(a.spawns ?? {})), exits: new Set((a.exits ?? []).map((e) => e.id)), groups: new Set((a.enemies ?? []).map((e) => e.group)) };
  for (const h of [...(a.interact ?? []), ...(a.triggers ?? [])]) if (h.event) liveWorldEvents.add(h.event);
}

// ───────────────────────── what chapter 1 owned before chapter 2 was built (2026-12-23) ─────────────────────────
// The chapter is being built now, so an id of the sheet that stands in the code is RIGHT when it is the sheet's own thing, and wrong only when chapter 1
// had that name before (tools/v2/fixtures/piece1_ids.json, written once with --write-piece1) or when what stands there is not what the sheet says (1b below).
const P1F = path.join(ROOT, `tools/v2/fixtures/piece${ROW.base}_ids.json`);
const liveLists = () => ({ AREAS: Object.keys(liveAreas), FLAGS: Object.keys(S.FLAGS), ITEMS: Object.keys(S.ITEMS), CHRONICLE: liveChron.map((c) => [c.id, c.order]), OBJECTIVES: Object.keys(S.OBJECTIVES), EVENTS: [...liveEvents], prompts: Object.keys(S.TEXT.prompts ?? {}), PEOPLE: Object.keys(S.PEOPLE), KINDS: [...liveKinds],
  models: [...(world?.ACTOR_MODELS ?? [])], shots: [...liveShots], music: [...liveMusic], chapters: Object.keys(S.TEXT.chapters ?? {}), boss: Object.keys(S.TEXT.boss ?? {}), endings: [...liveEnds], dialogs: Object.keys(S.DIALOGS), worldEvents: [...liveWorldEvents],
  hooks: Object.fromEntries(Object.entries(liveHooks).map(([id, h]) => [id, { spawns: [...h.spawns], exits: [...h.exits], groups: [...h.groups].filter(Boolean) }])) });
if (process.argv.includes(TWO ? '--write-piece1' : '--write-base')) { if (fs.existsSync(P1F)) { console.log('FAIL: ' + P1F + ' exists: it is written once, from the tree before chapter ' + ROW.chapter); process.exit(1); } fs.writeFileSync(P1F, JSON.stringify(liveLists(), null, 1) + '\n'); console.log('written: ' + P1F); process.exit(0); }
// --write-ids: every id of the story WITH this piece -> fixtures/piece<n>_ids.json. `frozen` goes from false to true, by hand, with the first app that is given out: from then on story_check --piece <n> fails when an id is gone
if (process.argv.includes('--write-ids')) {
  const f = path.join(ROOT, `tools/v2/fixtures/piece4_ids.json`); if (TWO || (fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8')).frozen !== false)) { console.log('FAIL: ' + f + ' is frozen'); process.exit(1); }
  const L = liveLists(), T = S2.TEXT, ends = new Set(); (function scan(x) { if (Array.isArray(x)) { if (x[0] === 'end' && typeof x[1] === 'string') ends.add(x[1]); x.forEach(scan); } else if (x && typeof x === 'object') Object.values(x).forEach(scan); })(S2.EVENTS.map((e) => e.steps));
  Object.assign(L, { FLAGS: Object.keys(S2.FLAGS), ITEMS: Object.keys(S2.ITEMS), CHRONICLE: Object.entries(S2.CHRONICLE).map(([k, c]) => [k, c.order]), OBJECTIVES: Object.keys(S2.OBJECTIVES), EVENTS: S2.EVENTS.map((e) => e.id), prompts: Object.keys(T.prompts ?? {}), PEOPLE: Object.keys(S2.PEOPLE), chapters: Object.keys(T.chapters ?? {}), boss: Object.keys(T.boss ?? {}), endings: [...ends], dialogs: Object.keys(S2.DIALOGS), bells: S2.MAP.bells.map((b) => b.id) });
  fs.writeFileSync(f, JSON.stringify({ frozen: false, ...L }, null, 1) + '\n'); console.log('written: ' + f); process.exit(0);
}
const P1 = JSON.parse(fs.readFileSync(P1F, 'utf8'));

// ───────────────────────── 1. ids against the live tables ─────────────────────────
{
  const hit = [], count = { n: 0 };
  const inIt = (live, k) => (live instanceof Set ? live.has(k) : Object.prototype.hasOwnProperty.call(live, k));
  const versus = (what, mine, live, one) => { const own = new Set(one); for (const k of mine) { count.n++; if (own.has(k)) hit.push(`${what}: "${k}" belongs to ${TWO ? 'chapter 1' : 'the pieces before'}`); else if (inIt(live, k)) count.built = (count.built ?? 0) + 1; } };   // `one` = chapter 1's own names of that list (piece1_ids.json)
  const must = (what, mine, live, has = (k) => (live instanceof Set ? live.has(k) : Object.prototype.hasOwnProperty.call(live, k))) => { for (const k of mine ?? []) if (!has(k)) hit.push(`${what}: "${k}" is named as existing but is not in the live table`); };
  versus('AREAS', Object.keys(ids.areas), liveAreas, P1.AREAS);
  versus('FLAGS', Object.keys(ids.flags), S2.FLAGS, P1.FLAGS); must('FLAGS', ids.reusedFlags, S.FLAGS);
  versus('ITEMS', Object.keys(ids.items), S2.ITEMS, P1.ITEMS); must('ITEMS', ids.reusedItems, S.ITEMS);
  versus('CHRONICLE', Object.keys(ids.chronicle), S2.CHRONICLE, P1.CHRONICLE.map((c) => c[0]));
  const orders = new Map(P1.CHRONICLE.map((c) => [c[1], c[0]]));
  for (const [k, c] of Object.entries(ids.chronicle)) { if (orders.has(c.order)) hit.push(`CHRONICLE: order ${c.order} of "${k}" is taken by "${orders.get(c.order)}"`); orders.set(c.order, k); }
  versus('OBJECTIVES', Object.keys(ids.objectives), S2.OBJECTIVES, P1.OBJECTIVES); must('OBJECTIVES', ids.reusedObjectives, S.OBJECTIVES);
  versus('EVENTS', ids.sequences, new Set(S2.EVENTS.map((e) => e.id)), P1.EVENTS);
  if (new Set(ids.sequences).size !== ids.sequences.length) hit.push('EVENTS: a sequence id is listed twice in ids.sequences');
  versus('prompts', Object.keys(ids.prompts), S2.TEXT.prompts ?? {}, P1.prompts);
  versus('PEOPLE', Object.keys(ids.people), S2.PEOPLE, P1.PEOPLE);
  versus('KINDS', Object.keys(ids.kinds), liveKinds, P1.KINDS);
  versus('models', [...ids.models, ...ids.handProps], new Set(world?.ACTOR_MODELS ?? []), P1.models);
  for (const m of [...ids.models, ...ids.handProps]) if (modelFiles.has(m)) note(`assets/v2/char3d/${m}.glb exists already (a stand-in or the generated file)`);
  versus('shots', Object.keys(ids.shots), liveShots, P1.shots); must('shots', ids.reusedShots, liveShots);
  versus('music', Object.keys(ids.music), liveMusic, P1.music); must('music', ids.reusedMusic, liveMusic);
  versus('chapter strips', [ROW.strip, ROW.card].filter((k) => ids.banners[k]), S2.TEXT.chapters ?? {}, P1.chapters);
  versus('boss plates', Object.keys(ids.boss).filter((k) => k !== 'attacks'), S2.TEXT.boss ?? {}, P1.boss);
  versus('endings', Object.keys(ids.endings), S2.TEXT.endings ?? {}, P1.endings);
  count.n++; for (const k of P1.dialogs) if (k.startsWith(ids.dialogPrefix)) hit.push(`DIALOGS: "${k}" of ${TWO ? 'chapter 1' : 'the pieces before'} starts with ${ids.dialogPrefix}`); for (const k of Object.keys(S2.DIALOGS)) if (!md.includes(`\n[talk:${k}]\n`) && !P1.dialogs.includes(k) && !k.startsWith(ids.dialogPrefix)) hit.push(`DIALOGS: "${k}" is new and does not start with ${ids.dialogPrefix}`);
  for (const [area, add] of Object.entries(ids.addToExisting ?? {})) {
    if (!(area in liveAreas)) { hit.push(`addToExisting: area "${area}" is not a live area`); continue; }
    const L = liveHooks[area]; if (!L) continue;
    const O = P1.hooks[area] ?? { spawns: [], exits: [], groups: [] }; versus(`${area} spawns`, add.spawns ?? [], L.spawns, O.spawns); versus(`${area} exits`, add.exits ?? [], L.exits, O.exits); versus(`${area} enemy groups`, add.enemyGroups ?? [], L.groups, O.groups);
  }
  const shared = new Set(ids.sharedEvents ?? []), newEvents = new Set([...ids.hotspots, ...ids.triggers].map((h) => h.event.split(',')[0].trim()).filter((e) => !shared.has(e)));
  versus('world hook events', newEvents, liveWorldEvents, P1.worldEvents);
  if (Object.keys(liveHooks).length) must('shared world events', [...shared], liveWorldEvents);
  for (const h of ids.hotspots) if (world && !world.INTERACT_KINDS.includes(h.kind)) hit.push(`hot spot ${h.area}/${h.id}: kind "${h.kind}" is not an INTERACT_KIND`);
  for (const a of Object.values(ids.areas)) if (world && !world.ROOMS.includes(a.room)) hit.push(`area room "${a.room}" is not in ROOMS`);
  // inside the block: everything an entry points at exists
  const newAreas = new Set(Object.keys(ids.areas)), anyArea = (a) => newAreas.has(a) || a in liveAreas;
  const spawnsOf = (a) => new Set([...(ids.spawns[a] ?? []), ...(liveHooks[a]?.spawns ?? []), ...(ids.addToExisting?.[a]?.spawns ?? [])]);
  for (const e of ids.exits) {
    if (!anyArea(e.area)) hit.push(`exit ${e.id}: area "${e.area}" unknown`);
    if (e.locked === 'not_built') continue;
    if (!anyArea(e.to)) hit.push(`exit ${e.area}/${e.id}: target "${e.to}" unknown`);
    else if (!spawnsOf(e.to).has(e.spawn)) hit.push(`exit ${e.area}/${e.id}: spawn "${e.spawn}" is not a spawn of ${e.to}`);
  }
  for (const h of [...ids.hotspots, ...ids.triggers, ...ids.enemyGroups, ...ids.lightables]) if (!anyArea(h.area)) hit.push(`"${h.id}": area "${h.area}" unknown`);
  for (const g of ids.enemyGroups) for (const k of Object.keys(g.kinds)) if (!liveKinds.has(k) && !ids.kinds[k]) hit.push(`enemy group ${g.id}: kind "${k}" unknown`);
  for (const [a, L] of Object.entries(ids.areaFlags)) { if (!anyArea(a)) hit.push(`areaFlags: area "${a}" unknown`); for (const f of L) if (!ids.flags[f] && !S.FLAGS[f]) hit.push(`areaFlags.${a}: flag "${f}" unknown`); else if (ids.flags[f] && !ids.flags[f].world) hit.push(`areaFlags.${a}: flag "${f}" is not marked world`); }
  for (const m of ids.bellMarks) if (!ids.flags[m.flag]) hit.push(`bell mark ${m.id}: flag "${m.flag}" unknown`);
  for (const base of Object.keys(ids.sections)) if (![...newAreas].some((a) => a === base || a.startsWith(base + '_'))) hit.push(`sections.${base}: no new area of that name`);
  line(!hit.length, `ids: ${count.n} of the sheet, ${count.built ?? 0} of them built so far, ${hit.length} collide with ${TWO ? "chapter 1's" : "the other pieces'"} AREAS / FLAGS / ITEMS / CHRONICLE / OBJECTIVES / EVENTS / prompts (and people, kinds, models, shots, music, strips, plates, endings, the dialogue prefix, hooks of existing areas)`, hit);
  note(`live: ${Object.keys(liveAreas).length} areas (${worldHow}) · ${Object.keys(S.FLAGS).length} flags · ${Object.keys(S.ITEMS).length} items · ${liveChron.length} chronicle · ${Object.keys(S.OBJECTIVES).length} objectives · ${liveEvents.size} sequences · ${Object.keys(S.TEXT.prompts).length} prompts · ${liveKinds.size} kinds · ${liveShots.size} shots · ${liveMusic.size} music ids`);
}

// ───────────────────────── 1b. what is built means what the sheet says ─────────────────────────
{
  const bad = [], owed = {}; let seen = 0;
  const same = (what, a, b) => { seen++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) bad.push(`${what}: the code has ${x}, the sheet ${y}`); };
  const owe = (area, what) => { (owed[area] ??= []).push(what); };
  // the story's tables
  if (S2 !== S && !TABLED) note(`the tables of piece ${ROW.n} are still empty (piece2_tables.mjs --piece ${ROW.n} writes them): nothing to compare`);
  if (S2 !== S && TABLED) {
    const text = (what, mine, T, f) => { for (const [k, v] of Object.entries(mine)) if (T?.[k] === undefined) bad.push(`${what} "${k}" is missing in makeStory(${ROW.n})`); else f(k, v, T[k]); };
    text('objective', ids.objectives, S2.OBJECTIVES, (k, v, t) => same(`objective ${k}`, t.text, v));
    text('goal', ids.goals, S2.MAP.goals, (k, v, t) => same(`goal ${k}`, t, v));
    text('item', ids.items, S2.ITEMS, (k, v, t) => { for (const f of ['name', 'kind', 'icon', 'desc']) same(`item ${k}.${f}`, t[f], v[f]); });
    text('toast', ids.toasts, S2.TEXT.toasts, (k, v, t) => same(`toast ${k}`, t, v));
    text('banner', ids.banners, { ...S2.TEXT.banners, ...S2.TEXT.chapters }, (k, v, t) => same(`banner ${k}`, [t.title, t.sub], [v.title, v.sub]));
    text('lesson', ids.prompts, S2.TEXT.prompts, (k, v, t) => { for (const f of ['action', 'label', 'tip', 'until']) same(`lesson ${k}.${f}`, t[f] ?? null, v[f] ?? null); });
    text('person', ids.people, S2.PEOPLE, (k, v, t) => same(`person ${k}`, t.name, v));
    text('chronicle', ids.chronicle, S2.CHRONICLE, (k, v, t) => { same(`chronicle ${k}`, [t.order, t.kind, t.title, t.body, t.did ?? null, t.place ?? null, t.era ?? null], [v.order, v.kind, v.title, v.text, v.did ?? null, v.place ?? null, v.era ?? null]); if (v.past) same(`chronicle ${k} cells`, [t.past, t.now, t.pastTitle, t.nowTitle], [v.past, v.now, v.pastTitle, v.nowTitle]); });
    text('flag', ids.flags, S2.FLAGS, (k, v, t) => same(`flag ${k}`, [t.means, !!t.world, !!t.quiet], [v.means, !!v.world, !!v.quiet]));
    text('ending', ids.endings, S2.TEXT.endings, (k, v, t) => same(`ending ${k}`, [t.title, t.sub, t.home, t.far, t.cont], [v.title, v.sub, v.home, v.far, v.cont]));
    for (const l of ids.screens.letters) same(`letter ${l.id}`, S2.LETTERS.find((q) => q.id === l.id)?.text, l.text);
    if (TWO || ids.growth) same('GROWTH', S2.GROWTH, ids.growth); if (TWO || ids.screens.map.rings) same('map rings', S2.MAP.rings, ids.screens.map.rings);
    const have = new Set(S2.EVENTS.map((e) => e.id)); if (BUILT) for (const q of ids.sequences) if (!have.has(q)) bad.push(`sequence ${q} is missing in makeStory(${ROW.n})`); for (const q of have) if (q.startsWith(EV) && !ids.sequences.includes(q)) bad.push(`sequence ${q} is not in the sheet`);
  }
  // the places: what stands there is the sheet's thing; what does not stand there yet is owed, not wrong
  for (const [id, A] of Object.entries(ids.areas)) {
    const a = liveAreas[id]; if (!a) { owe(id, 'the whole area'); continue; }
    same(`${id} name, twin, night, music`, [a.name, a.twin ?? null, a.era, a.music ?? null], [A.name, A.twin, A.era, A.music]); same(`${id} room`, a.room, A.room);
    const S1 = ids.sections[id.replace(/_(now|past)$/, '')] ?? {}; for (const s of a.stage.sections ?? []) if (S1[s.id] === undefined && s.own === true) seen++; /* a cut of the camera on a stair, named by the world itself */ else if (S1[s.id] === undefined) bad.push(`${id}: section "${s.id}" is not in the sheet`); else same(`${id} section ${s.id}`, s.label, S1[s.id]);
    for (const s of Object.keys(S1)) if (!(a.stage.sections ?? []).some((q) => q.id === s)) owe(id, 'section ' + s);
    for (const s of ids.spawns[id]) if (!a.spawns[s]) owe(id, 'spawn ' + s);
  }
  const find = (area, list, id) => (liveAreas[area]?.[list] ?? []).find((q) => q.id === id);
  for (const e of ids.exits) { if (!liveAreas[e.area]) continue; const x = find(e.area, 'exits', e.id); if (!x) { owe(e.area, 'exit ' + e.id); continue; } if (!TWO && !BUILT && P1.hooks[e.area]?.exits.includes(e.id)) { if (x.to !== e.to || x.locked !== e.locked) owe(e.area, `exit ${e.id} leads to ${e.to} (it stands there already, shut)`); continue; } same(`${e.area} exit ${e.id}`, [x.to, x.spawn, x.label], [e.to, e.spawn, e.label]); if (x.locked && x.locked !== e.locked) bad.push(`${e.area} exit ${e.id}: locked "${x.locked}", the sheet says ${e.locked}`); }
  for (const h of ids.hotspots) { if (!liveAreas[h.area]) continue; const x = find(h.area, 'interact', h.id); if (!x) { if (h.state) continue; owe(h.area, 'hot spot ' + h.id); continue; } same(`${h.area} hot spot ${h.id}`, [x.kind, x.event], [h.kind, h.event]); }
  for (const t of ids.triggers) { if (!liveAreas[t.area]) continue; const x = find(t.area, 'triggers', t.id); if (!x) { owe(t.area, 'trigger ' + t.id); continue; } same(`${t.area} trigger ${t.id}`, [x.event, x.once, x.wake ?? null], [t.event, false, null]); }
  for (const g of ids.enemyGroups) { const a = liveAreas[g.area]; if (!a) continue; const L = a.enemies.filter((e) => e.group === g.id); if (!L.length) { if (g.state && g.state !== 'p2_open') continue; owe(g.area, 'group ' + g.id); continue; } const n = {}; for (const e of L) n[e.kind] = (n[e.kind] ?? 0) + 1; for (const k of new Set([...Object.keys(n), ...Object.keys(g.kinds)])) if ((n[k] ?? 0) !== (g.kinds[k] ?? 0)) bad.push(`${g.area} group ${g.id}: ${n[k] ?? 0} ${k}, the sheet says ${g.kinds[k] ?? 0}`); }
  for (const l of ids.lightables) { if (!liveAreas[l.area]) continue; const x = find(l.area, 'lightables', l.id); if (!x) { owe(l.area, 'lightable ' + l.id); continue; } same(`${l.area} lightable ${l.id}`, [x.kind, x.group], [l.kind, l.group]); }
  const n = Object.values(owed).reduce((a, L) => a + L.length, 0);
  line(!bad.length, `built things mean what the sheet says: ${seen} compared${S2 === S ? " (the story has no makeStory yet)" : ''} · the world still owes ${n} (story_check --piece ${ROW.n} lists them)`, bad);
  for (const [a, L] of Object.entries(owed)) note(`owed ${a}: ${L.join(', ')}`);
}

// ───────────────────────── 1c. the sequences as they are written against the rows of 8.1 ─────────────────────────
if (S2 !== S && !BUILT) note(`no sequence of piece ${ROW.n} is written yet (src/v2/data/p${ROW.n}_events.js): the rows of 8.1 are not compared`);
if (S2 !== S && BUILT) {
  const bad = []; let n = 0;
  const cell = (t) => { const conds = [], any = []; const at = t.indexOf('`ifAny`'); const take = (x, L) => { for (const m of x.matchAll(/`([^`]+)`/g)) if (!m[1].startsWith('{') && m[1] !== 'ifAny') L.push(m[1]); }; take(at < 0 ? t : t.slice(0, at), conds); if (at >= 0) take(t.slice(at + 7), any); return { conds, any }; };
  const sec = /### 8\.1[\s\S]*?(?=\n### 8\.2)/.exec(md)?.[0] ?? '';
  const ev = new Map(S2.EVENTS.map((e) => [e.id, e])), BEAT = new RegExp('^`(' + EV + '[a-z0-9_]+)`$');
  for (const ln of sec.split('\n')) {
    const c = ln.split('|').map((x) => x.trim()); const id = BEAT.exec(c[2] ?? '')?.[1]; if (!id || !/^\d+$/.test(c[1])) continue;
    const e = ev.get(id); if (!e) { bad.push(`${id}: not written yet`); continue; } n++;
    const [on, ...rest] = c[4].split(' · '), name = /^`([a-z.A-Z]+)`/.exec(on)?.[1] ?? null, mt = /\{([^}]*)\}/.exec(on)?.[1], want = cell(rest.join(' · '));
    if ((e.on ?? null) !== name) bad.push(`${id}: listens to ${e.on}, the row says ${name}`);
    const m = {}; for (const q of (mt ?? '').matchAll(/(\w+): (?:'([^']*)'|(\d+))/g)) m[q[1]] = q[2] ?? +q[3];
    if (JSON.stringify(Object.entries(e.match ?? {}).sort()) !== JSON.stringify(Object.entries(m).sort())) bad.push(`${id}: match ${JSON.stringify(e.match ?? {})}, the row says ${JSON.stringify(m)}`);
    for (const [k, w] of [['if', want.conds], ['ifAny', want.any]]) if (JSON.stringify([...(e[k] ?? [])].sort()) !== JSON.stringify([...w].sort())) bad.push(`${id}: ${k} ${JSON.stringify(e[k] ?? [])}, the row says ${JSON.stringify(w)}`);
    const again = /not once/.test(c[4]); if ((e.once === false) !== again) bad.push(`${id}: once is ${e.once !== false}, the row says ${!again}`);
    const flat = (L) => (L ?? []).flatMap((s) => (s[0] === 'if' ? [...flat(s[2]), ...flat(s[3])] : s[0] === 'say' && typeof s[1] === 'string' ? [s, ...(S2.DIALOGS[s[1]] ?? []).flatMap((v) => [...flat(v.then), ...(v.choice?.options ?? []).flatMap((o) => flat(o.then))])] : [s]));
    const F = flat(e.steps), sets = new Set(F.filter((s) => s[0] === 'setFlag').map((s) => s[1])), rowSets = [...(c[8] ?? '').matchAll(/`([a-z0-9_]+)`/g)].map((q) => q[1]);
    if (id !== EV + 'open_card' && JSON.stringify([...sets].sort()) !== JSON.stringify([...new Set(rowSets)].sort())) bad.push(`${id}: sets ${[...sets]}, the row says ${rowSets}`);
    if (/; save\b|· save\b/.test(c[7]) !== (e.steps[e.steps.length - 1][0] === 'save')) bad.push(`${id}: save ${e.steps[e.steps.length - 1][0] === 'save' ? 'is there, the row has none' : 'is missing at the end'}`);
    const says = new Set(F.map((s) => String(s[1]))); for (const o of c[7].matchAll(/objective `([a-z0-9_]+)`/g)) if (!F.some((s) => s[0] === 'objective' && s[1] === o[1])) bad.push(`${id}: objective ${o[1]} is not set`);
    for (const o of c[7].matchAll(/(wakes|lesson|chronicle|\*film\*|shot) `([a-z0-9_]+)`/g)) if (!says.has(o[2])) bad.push(`${id}: ${o[1]} ${o[2]} is not in its steps`);
    for (const o of c[7].matchAll(/(toast|banner|strip) `([a-z0-9_]+)`/g)) { const t = o[1] === 'toast' ? ids.toasts[o[2]] : ids.banners[o[2]]?.title; if (t && !F.some((s) => s.includes(t))) bad.push(`${id}: ${o[1]} ${o[2]} is not in its steps`); }
  }
  // every spoken line is the sheet's, letter by letter (a variant laid in front of an older talk counts too)
  const said = new Set(Object.entries(S2.DIALOGS).flatMap(([k, V]) => V.filter((v) => !(S.DIALOGS[k] ?? []).includes(v)).flatMap((v) => v.pages.map((p) => p[1].replace(/\n/g, '｜')))));
  const ko = [...md.matchAll(/```ko\n([\s\S]*?)\n```/g)].flatMap((q) => q[1].split('\n').filter((x) => x.trim() && !x.startsWith('[')).map((x) => x.slice(x.indexOf(': ') + 2)));
  for (const t of ko) if (!said.has(t)) bad.push(`not said by the game: ${t}`);
  line(!bad.length, `sequences: ${n} of ${ids.sequences.length} written as their rows say (event, match, conditions, once, flags, save, goals, films, lessons) · ${ko.length} lines word for word`, bad);
}

// ───────────────────────── 2. widths ─────────────────────────
{
  const bad = [];
  let widest = ['', 0];
  for (const [k, t] of Object.entries(ids.objectives)) { const w = width(t); if (w > widest[1]) widest = [t, w]; if (w > 16) bad.push(`objective ${k}: ${w} wide — ${t}`); }
  line(!bad.length, `objectives: all <= 16 characters (${Object.keys(ids.objectives).length} texts, the widest ${widest[1]} — ${widest[0]})`, bad);
  const bad2 = [];
  for (const [k, p] of Object.entries(ids.prompts)) { if (width(p.tip) > 30) bad2.push(`tip ${k}: ${width(p.tip)} wide`); for (const m of p.tip.matchAll(/「([^」]+)」/g)) if (!BUTTONS.includes(m[1])) bad2.push(`tip ${k}: 「${m[1]}」 is not a button name`); }
  for (const [k, t] of Object.entries(ids.toasts)) if (width(t) > 30) bad2.push(`toast ${k}: ${width(t)} wide — ${t}`);
  for (const [k, b] of Object.entries(ids.banners)) { if (width(b.title) > 20) bad2.push(`banner ${k}: title ${width(b.title)} wide`); if (b.sub && width(b.sub) > 26) bad2.push(`banner ${k}: sub ${width(b.sub)} wide`); }
  for (const c of Object.values(ids.choices ?? {})) if (width(c.line) > 30) bad2.push(`choice ${c.name}: line ${width(c.line)} wide`);
  line(!bad2.length, `tips <= 30 and name buttons only · toasts <= 30 · banners <= 20 / 26 (${Object.keys(ids.prompts).length} tips, ${Object.keys(ids.toasts).length} toasts, ${Object.keys(ids.banners).length} banners)`, bad2);
}

// ───────────────────────── 3. the minute table ─────────────────────────
const seqSet = new Set(ids.sequences);
{
  const sec = section('2.', '3.'), rows = [], bad = [];
  for (const l of sec.split('\n')) {
    const c = cellsOf(l), m = c[0]?.match(/^(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)$/);
    if (!m || c.length < 7) continue;
    const from = +m[1], to = +m[2];
    const fights = [...c[4].matchAll(/@(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)/g)].map((x) => [+x[1], +x[2]]);
    const news = [...c[3].matchAll(/\bN(\d+):/g)].map((x) => +x[1]);
    const at = [...c[3].matchAll(/@(\d+(?:\.\d+)?)/g)].map((x) => +x[1]);
    rows.push({ from, to, fights, news, at, beats: ticks(c[5]), flags: ticks(c[6]), groups: ticks(c[4]) });
    for (const [a, b] of fights) if (a < from - 0.001 || b > to + 0.001 || b <= a) bad.push(`row ${c[0]}: fight @${a}–${b} lies outside the row`);
  }
  if (!rows.length) bad.push('no rows found in section 2');
  for (let i = 0; i < rows.length - 1; i++) if (rows[i].to !== rows[i + 1].from) bad.push(`rows ${rows[i].from}–${rows[i].to} and ${rows[i + 1].from}–${rows[i + 1].to} do not join`);
  const first = rows[0]?.from, last = rows[rows.length - 1]?.to;
  const [T0, T1] = ROW.clock ?? [first ?? 0, last ?? 0];
  if (first !== T0 || last !== T1) bad.push(`the table runs ${first}–${last}, not ${T0}–${T1}`);
  const F = rows.flatMap((r) => r.fights).sort((a, b) => a[0] - b[0]);
  let longest = 0, where = '', t = T0;
  for (const [a, b] of F) { if (a - t > longest) { longest = a - t; where = `${t} → ${a}`; } t = Math.max(t, b); }
  if (T1 - t > longest) { longest = T1 - t; where = `${t} → ${T1}`; }
  longest = Math.round(longest * 100) / 100;
  if (longest > 5) bad.push(`the stretch ${where} has no fight for ${longest} minutes`);
  line(!bad.length, `minute rows: ${rows.length}, ${first}-${last}, longest stretch without a fight ${longest} min at ${where} (must be <= 5); ${F.length} fights`, bad);

  const news = rows.flatMap((r) => r.news), bad2 = [];
  const seq = news.slice().sort((a, b) => a - b);
  if (seq.some((n, i) => n !== i + 1)) bad2.push(`the new things are not numbered N1 … N${news.length} once each: ${news.join(', ')}`);
  const mins = T1 - T0, room = Math.max(1, Math.round(mins / 10)); if (news.length > room) bad2.push(`${news.length} new things in ${mins} minutes — the GDD's rule (one in ten minutes) allows ${room}`);
  const perRow = Math.max(0, ...rows.map((r) => r.news.length));
  if (perRow > 2) bad2.push(`a row teaches ${perRow} things`);
  line(!bad2.length, `new things: ${news.length} in ${mins} minutes (must be <= ${room}; at most ${perRow} in one row)`, bad2);

  const bad3 = [], groupIds = new Set(ids.enemyGroups.map((g) => g.id));
  const beatsNamed = new Set();
  for (const r of rows) {
    for (const b of r.beats) { beatsNamed.add(b); if (!seqSet.has(b)) bad3.push(`row ${r.from}–${r.to}: beat "${b}" is not in ids.sequences`); }
    for (const f of r.flags) if (!ids.flags[f]) bad3.push(`row ${r.from}–${r.to}: flag "${f}" is not in ids.flags`);
    for (const g of r.groups) if (!groupIds.has(g)) bad3.push(`row ${r.from}–${r.to}: enemy group "${g}" is not in ids.enemyGroups`);
  }
  const flagsNamed = new Set(rows.flatMap((r) => r.flags));
  for (const f of Object.keys(ids.flags)) if (!flagsNamed.has(f)) bad3.push(`flag "${f}" is set in no row of the minute table`);
  line(!bad3.length, `minute table: every beat, flag and enemy group it names is in the ids block; every flag is set in a row (${beatsNamed.size} beats named)`, bad3);
}

// ───────────────────────── 4. bell marks, bells, mirrors ─────────────────────────
{
  const n = ids.bellMarks.length, conv = ids.bellMarks.filter((m) => m.area.startsWith('convent')).length;
  const roomBells = ids.bells.filter((b) => b.area === 'convent' && b.event === 'bell.ring').length;
  const perSection = {}; for (const m of ids.mirrors) if (m.shows === 'twin') perSection[m.section] = (perSection[m.section] ?? 0) + 1;
  const bad = [];
  if (n > 8) bad.push(`${n} bell marks`); if (TWO && roomBells !== 3) bad.push(`${roomBells} room bells in the convent, the sheet says three`);
  for (const [s, k] of Object.entries(perSection)) if (k > 4) bad.push(`${k} mirrors with a picture of the other night in section ${s} (at most 4)`);
  if (TWO && ids.stilled.ids.length !== 7) bad.push(`${ids.stilled.ids.length} stopped figures, the sheet says seven`);
  if (TWO && ids.lightables.filter((l) => l.group === 'chapel').length !== 7) bad.push('the chapel does not have seven candles');
  if (TWO && ids.lightables.filter((l) => l.group === 'bride').length !== 4) bad.push('the mirror room does not have four mirrors');
  line(!bad.length, !TWO ? `bell marks: ${n} of 8 · bells: ${ids.bells.length}` : `bell marks: ${n} of 8 (${conv} in the convent) · room bells in the convent: ${roomBells} · mirrors with a picture: at most ${Math.max(0, ...Object.values(perSection))} a section · candles 7 · stopped figures 7`, bad);
}

// ───────────────────────── 5. flags and beats ─────────────────────────
{
  const sec = section('8.', '9.'), beatRows = new Map(), bad = [];
  for (const l of sec.split('\n')) { const c = cellsOf(l); if (c.length >= 8 && /^\d+$/.test(c[0])) { const id = ticks(c[1])[0]; if (id) beatRows.set(id, { flags: ticks(c[7]), text: c.join(' ') }); } }
  for (const s of ids.sequences) if (!beatRows.has(s)) bad.push(`sequence "${s}" has no row in the table of 8.1`);
  for (const s of beatRows.keys()) if (!seqSet.has(s)) bad.push(`the table of 8.1 names "${s}", which is not in ids.sequences`);
  for (const [f, d] of Object.entries(ids.flags)) {
    if (!Array.isArray(d.set) || !d.set.length) bad.push(`flag ${f}: no setter beat`);
    if (!Array.isArray(d.read) || !d.read.length) bad.push(`flag ${f}: no reader`);
    for (const s of d.set ?? []) { if (!seqSet.has(s)) bad.push(`flag ${f}: setter "${s}" is not a sequence`); else if (beatRows.has(s) && !beatRows.get(s).flags.includes(f)) bad.push(`flag ${f}: the row of ${s} in 8.1 does not list it`); }
    for (const r of d.read ?? []) {
      if (r.startsWith(EV)) { if (!seqSet.has(r)) bad.push(`flag ${f}: reader "${r}" is not a sequence`); }
      else if (r.startsWith('chronicle:')) { if (!ids.chronicle[r.slice(10)]) bad.push(`flag ${f}: reader "${r}" is not a chronicle entry of the sheet`); }
      else if (r.startsWith('area:')) { const a = r.slice(5).split('/')[0]; if (!ids.areas[a] && !(a in liveAreas)) bad.push(`flag ${f}: reader "${r}" names an unknown area`); else if (d.world && !(ids.areaFlags[a] ?? []).includes(f)) bad.push(`flag ${f}: area ${a} reads it but ids.areaFlags.${a} does not list it`); }
      else if (!/^(rules|ui|talk):/.test(r)) bad.push(`flag ${f}: reader "${r}" has no known form (${EV}… · chronicle:… · area:… · rules:… · ui:… · talk:…)`);
    }
    if (d.world && !Object.values(ids.areaFlags).some((L) => L.includes(f))) bad.push(`flag ${f}: marked world but no area is built from it`);
  }
  for (const [id, row] of beatRows) for (const f of row.flags) if (!ids.flags[f] && !(ids.reusedFlags ?? []).includes(f)) bad.push(`8.1 row ${id}: flag "${f}" is not in the ids block`);
  for (const [k, o] of Object.entries(ids.objectives)) if (!sec.includes('`' + k + '`')) bad.push(`objective "${k}" is used by no beat of 8.1`);
  for (const k of Object.keys(ids.prompts)) if (!sec.includes('`' + k + '`')) bad.push(`tip "${k}" is used by no beat of 8.1`);
  for (const k of Object.keys(ids.chronicle)) if (ids.chronicle[k].open !== 'never' && !sec.includes('`' + k + '`')) bad.push(`chronicle entry "${k}" is written by no beat of 8.1`);
  for (const k of Object.keys(ids.shots)) if (!sec.includes('`' + k + '`')) bad.push(`shot "${k}" is used by no beat of 8.1`);
  for (const g of ids.enemyGroups) if (!sec.includes('`' + g.id + '`') && (TWO ? g.id !== 'ward_ghost' && g.id !== 'bride' && g.id !== 'hill_bend' : ![...(CHECK.wokenElsewhere ?? []), ...(CHECK.bossGroups ?? [])].includes(g.id))) bad.push(`enemy group "${g.id}" is woken by no beat of 8.1`);
  line(!bad.length, `every flag has a setter beat and a reader (${Object.keys(ids.flags).length} flags, ${ids.sequences.length} sequences; objectives, tips, chronicle entries, shots and groups are all used by a beat)`, bad);
}

// ───────────────────────── 5b. what each beat listens to (12-23: a `match` that no event carries starts nothing) ─────────────────────────
// the fields of the engine's events: docs/v2/DATA_FORMAT.md section 6 and the emits of src/v2/game/index.js; the rules' new ones come from ids.playEvents (one plain object each)
const EVENT_FIELDS = {
  'area.enter': ['area', 'era'], 'section.enter': ['id', 'from'], 'group.clear': ['group'], 'enemy.kill': ['enemy'], 'area.clear': ['area'], 'hero.dead': [], 'hero.respawn': [],
  trigger: ['id', 'event', 'data'], interact: ['id', 'kind', 'event', 'data'], talk: ['id', 'talk'], 'boss.phase': ['boss', 'phase'], 'bell.echo': ['r'], 'card.closed': ['id'],
};
const OLD_PLAY = TWO ? {} : JSON.parse(/```json ids\n([\s\S]*?)\n```/.exec(fs.readFileSync(path.join(ROOT, 'docs/v2/PIECE2.md'), 'utf8'))[1]).playEvents;   // the rules' events the piece before brought
const beat81 = new Map();
for (const l of section('8.', '9.').split('\n')) { const c = cellsOf(l); if (c.length >= 8 && /^\d+$/.test(c[0])) { const id = ticks(c[1])[0]; if (id) beat81.set(id, { n: +c[0], min: c[2], on: c[3], where: c[4], what: c[6] }); } }
{
  const bad = [], fields = { ...EVENT_FIELDS };
  for (const [k, f] of Object.entries({ ...OLD_PLAY, ...ids.playEvents })) fields['play.' + k] = f;
  if ((TWO && !Object.keys(ids.playEvents ?? {}).length) || Array.isArray(ids.playEvents)) bad.push('ids.playEvents does not say which fields each rule event carries');
  const hooks = new Set([...ids.hotspots, ...ids.triggers].map((h) => h.event)), groups = new Set(ids.enemyGroups.map((g) => g.id)), litGroups = new Set([...ids.lightables.map((l) => l.group), ids.stilled.group]);
  const sectionIds = new Set(Object.values(ids.sections).flatMap((s) => Object.keys(s)));
  for (const a of Object.values(liveAreas)) for (const s of a?.stage?.sections ?? []) sectionIds.add(s.id);
  const kinds = new Set(ids.lightables.map((l) => l.kind)), sets = [...Object.keys(S.DIALOGS), ...(TWO ? [] : [...md.matchAll(/^\[talk:([a-z0-9_.]+)\]$/gm)].map((q) => q[1]))], numbers = [];
  let matched = 0;
  for (const [id, r] of beat81) {
    numbers.push(r.n);
    if (/^run by /.test(r.on)) continue;
    const head = r.on.split(' · ')[0], names = ticks(head).filter((x) => x in fields || x.startsWith('play.') || EVENT_FIELDS[x]);
    if (names.length !== 1) { bad.push(`${id}: ${names.length} events in "${head}" — a sequence listens to exactly one`); continue; }
    const on = names[0]; if (!fields[on]) { bad.push(`${id}: "${on}" is no event of the engine or of ids.playEvents`); continue; }
    const m = head.match(/`\{([^}]*)\}`/);
    if (m) for (const [, k, v] of m[1].matchAll(/(\w+):\s*('[^']*'|\d+)/g)) {
      matched++; const val = v.replace(/'/g, '');
      if (!fields[on].includes(k)) bad.push(`${id}: ${on} carries no field "${k}" (it has ${fields[on].join(', ') || 'none'})`);
      if (k === 'event' && !hooks.has(val) && !liveWorldEvents.has(val)) bad.push(`${id}: no hot spot or trigger raises "${val}"`);
      if (k === 'group' && on === 'group.clear' && !groups.has(val)) bad.push(`${id}: no enemy group "${val}"`);
      if (k === 'group' && on.startsWith('play.') && !litGroups.has(val)) bad.push(`${id}: no lightable or stopped group "${val}"`);
      if (k === 'kind' && on === 'play.light' && !kinds.has(val)) bad.push(`${id}: no lightable of kind "${val}"`);
      if (k === 'area' && !ids.areas[val] && !(val in liveAreas)) bad.push(`${id}: area "${val}" unknown`);
      if (k === 'id' && on === 'section.enter' && !sectionIds.has(val)) bad.push(`${id}: section "${val}" unknown`);
      if (k === 'boss' && !ids.kinds[val] && !liveKinds.has(val)) bad.push(`${id}: boss "${val}" unknown`);
      if (k === 'talk' && !sets.some((s) => s === val || s.startsWith(val + '.'))) bad.push(`${id}: no talk "${val}" in DIALOGS`);
    } else if (['trigger', 'interact', 'talk', 'group.clear', 'section.enter', 'boss.phase', 'play.light', 'play.lightCount', 'play.lightClear', 'play.stilledClear', 'card.closed'].includes(on)) bad.push(`${id}: ${on} without a match would answer to every one of them`);
    for (const c of ticks(r.on)) { const f = c.replace(/^!/, ''); if (/^done:/.test(f) && !seqSet.has(f.slice(5)) && !liveEvents.has(f.slice(5))) bad.push(`${id}: condition "${c}" names an unknown sequence`); if (/^area:/.test(f) && !ids.areas[f.slice(5)] && !(f.slice(5) in liveAreas)) bad.push(`${id}: condition "${c}" names an unknown area`); }
    if (on === 'area.enter' && /\b(big|anchor|chapel) bell\b|the side altar/.test(r.where)) bad.push(`${id}: staged at "${r.where}" but started by area.enter — he may stand anywhere (use section.enter)`);
    const cross = r.what.search(/`(gotoArea|bellCross)\b/); if (cross >= 0 && /[;,]\s*(save|objective|toast|banner|`)/.test(r.what.slice(cross).replace(/^`[^`]*`/, ''))) bad.push(`${id}: steps after the area change ("${r.what.slice(cross)}")`);
    if (/^play\.light(Count|Clear)$/.test(on) && /'chapel'/.test(head) && !/`lantern_found`/.test(r.on)) bad.push(`${id}: the chapel's candles count only once \`lantern_found\` is set — else the chapel ends without the lantern`);
    if (/\bsave; ./.test(r.what)) bad.push(`${id}: "save" is not its last step`);
  }
  for (const g of ids.triggers) if (g.once !== false) bad.push(`trigger ${g.id}: once must be false — fired while no beat listens it is spent for the session (src/v2/game/index.js, this.fired)`);
  numbers.sort((a, b) => a - b); if (numbers.some((n, i) => n !== i + 1)) bad.push('the rows of 8.1 are not numbered 1 … n once each');
  line(!bad.length, `beats: ${beat81.size} rows, one event each, ${matched} match fields that their event really carries; nothing after an area change; scenes at a bell start on their section`, bad);
}

// ───────────────────────── 5c. the tables that live screens read ─────────────────────────
const MAPX = TWO ? await imp('src/v2/data/map.js') : { MAP: S.MAP, LETTERS: S.LETTERS };
{
  const bad = [], liveBells = new Set((MAPX.MAP?.bells ?? []).map((b) => b.id)), places = new Set([...(MAPX.MAP?.places ?? []).map((p) => p.id), ...ids.screens.map.places.map((p) => p.id)]);
  const icons = new Set([...fs.readFileSync(path.join(ROOT, 'src/v2/ui/icons.js'), 'utf8').matchAll(/^  (\w+)\(c\b/gm)].map((m) => m[1]).concat(ids.newIcons ?? []));   // read as text: the module draws, it needs a page
  for (const o of Object.keys(ids.objectives)) if (!ids.goals?.[o]) bad.push(`objective "${o}" has no goal on the map`);
  for (const [o, g] of Object.entries(ids.goals ?? {})) {
    if (!ids.objectives[o] && !S.OBJECTIVES[o]) bad.push(`goals.${o}: no such objective`);
    if (!places.has(g[0]) || !['now', 'past'].includes(g[1])) bad.push(`goals.${o}: ${JSON.stringify(g)} names no place and night`);
    if (g[2] && !ids.bells.some((b) => b.id === g[2] && (b.area === g[0] || b.place === g[0])) && !liveBells.has(g[2])) bad.push(`goals.${o}: bell "${g[2]}" unknown`);
  }
  const rings = ids.screens.map.rings ?? (TWO ? [] : S.MAP.rings); if ((TWO ? rings.length !== 3 : rings.length < 3) || rings.some((r, i) => i && r <= rings[i - 1])) bad.push('screens.map.rings: three growing numbers are needed');
  for (const p of ids.screens.map.places) { if (![p.x, p.y].every(Number.isFinite) || !p.art) bad.push(`map place ${p.id}: x, y or art missing`); if ((MAPX.MAP?.places ?? []).some((q) => q.id === p.id) && p.replaces !== p.id) bad.push(`map place ${p.id} exists already and does not say that it replaces it`); }
  for (const b of ids.bells) if (typeof b.travel !== 'boolean' || (b.travel && (!places.has(TWO ? b.area : ids.screens.map.areas?.[b.area] ?? b.area) || !b.name))) bad.push(`bell ${b.id}: travel yes or no, and a travel bell has a name and a place equal to its area's base name${TWO ? '' : ' (or to the one screens.map.areas gives it)'}`);
  const liveLetters = new Set((Array.isArray(MAPX.LETTERS) ? MAPX.LETTERS : Object.values(MAPX.LETTERS ?? {})).map((l) => l.id));   // (map.js itself stays chapter 1's table)
  for (const l of ids.screens.letters) if (liveLetters.has(l.id)) bad.push(`letter "${l.id}" exists already`);
  for (const [k, c] of Object.entries(ids.chronicle)) {
    if (c.kind === 'blank') { for (const f of ['pastTitle', 'nowTitle', 'did', 'place']) if (!(f in c)) bad.push(`chronicle ${k}: "${f}" is missing (the book shows a half row and the guide candle by it)`); for (const f of c.did ?? []) if (!ids.flags[f]) bad.push(`chronicle ${k}: did "${f}" is no flag`); }
    else if (!['now', 'past'].includes(c.era)) bad.push(`chronicle ${k}: a line entry needs its era`);
    if (c.place) { if (!ids.areas[c.place.area] && !(c.place.area in liveAreas)) bad.push(`chronicle ${k}: place.area unknown`); if (!c.place.at) bad.push(`chronicle ${k}: place.at missing`); }
  }
  for (const [k, it] of Object.entries(ids.items)) { if (!it.icon || !icons.has(it.icon)) bad.push(`item ${k}: icon "${it.icon}" is neither drawn nor in newIcons`); if ([...beat81.values()].some((r) => r.what.includes('takes `' + k + '`')) && !it.gone) bad.push(`item ${k} is taken away but says no "gone"`); }
  for (const [k, c] of Object.entries(ids.choices)) if (!icons.has(c.icon)) bad.push(`choice ${k}: icon "${c.icon}" unknown`);
  for (const c of Object.values(ids.choices)) if (/백 년|삭|남는다|그대로/.test(c.line)) bad.push(`choice ${c.name}: the card prints the answer (「${c.line}」)`);
  const actions = new Set([...Object.values(S.TEXT.prompts).map((p) => p.action).filter(Boolean), ...(TWO ? [] : ['attack', 'jump', 'dash', 'guard', 'skill1', 'skill2', 'ult', 'lock'])]);
  for (const [k, p] of Object.entries(ids.prompts)) {
    if (!('action' in p) || !('until' in p)) bad.push(`lesson ${k}: action and until must be written (null = by time)`);
    if (p.action && !actions.has(p.action)) bad.push(`lesson ${k}: action "${p.action}" is not one of ${TWO ? "chapter 1's" : "the pad's"} (${[...actions].join(', ')})`);
    if (p.until) { const [ev, kind] = p.until.split(':'); if (!ids.playEvents[ev.replace('play.', '')] && !OLD_PLAY[ev.replace('play.', '')]) bad.push(`lesson ${k}: until "${p.until}" is no rule event`); if (kind && !ids.lightables.some((l) => l.kind === kind)) bad.push(`lesson ${k}: nothing of kind "${kind}" can be lit`); }
    if ((p.tip.match(/「/g) ?? []).length > 1) bad.push(`lesson ${k}: one panel follows one button`);
  }
  line(!bad.length, `screens: ${Object.keys(ids.goals ?? {}).length} map goals for ${Object.keys(ids.objectives).length} objectives · chronicle rows with did / place / titles · items and choices with a drawn icon · ${Object.keys(ids.prompts).length} lessons with action and end`, bad);
}

// ───────────────────────── 5d. the hand clock ─────────────────────────
{
  const bad = [], aim = Object.fromEntries(ids.enemyGroups.map((g) => [g.id, g.aim])); let total = 0, F = 0, quiet = 0, longest = 0, where = '', t = { w: 0, t: 0 };
  for (const l of section('2.', '3.').split('\n')) {
    const c = cellsOf(l); if (!/^\d+(?:\.\d+)?–\d+(?:\.\d+)?$/.test(c[0] ?? '') || c.length < 7) continue;
    if (!c[7]) { bad.push(`row ${c[0]}: no hand clock`); continue; }
    let f = 0;
    for (const p of c[7].split(/\s+/)) { const m = p.match(/^([wtF])(\d+)$/); if (!m) { bad.push(`row ${c[0]}: "${p}" is not w, t or F with seconds`); continue; } const s = +m[2]; total += s; if (m[1] === 'F') { F += s; f += s; quiet = 0; } else { t[m[1]] += s; quiet += s; if (quiet > longest) { longest = quiet; where = c[0]; } } }
    const want = ticks(c[4]).reduce((a, g) => a + (aim[g] ?? 0), 0);
    if (Math.abs(want - f) > 0.5) bad.push(`row ${c[0]}: F adds up to ${f} s, the aims of its groups to ${want} s`);
  }
  if (longest > 300) bad.push(`${longest} s without a fight up to row ${where}`);
  const b = ids.balance, b5 = section('5.', '6.');
  for (const g of ids.enemyGroups) {
    if (!(g.aim > 0) || !g.arrive) bad.push(`group ${g.id}: an aim in seconds and a way of arriving are needed`);
    const hold = b.hold.includes(g.id), [lo, hi] = hold ? b.holdSeconds : b.commonSeconds;
    if (!(TWO ? ['bride', 'door_guard', 'chapel_weep_1', 'chapel_weep_2', 'ward_ghost', 'chapel_bats_n', 'chapel_bats_s'] : [...(CHECK.bossGroups ?? []), ...(CHECK.freeGroups ?? [])]).includes(g.id) && (g.aim < lo || g.aim > hi)) bad.push(`group ${g.id}: ${g.aim} s is outside ${lo}–${hi} s`);
    if (!b5.includes('`' + g.id + '`')) bad.push(`group ${g.id} has no row in the table of 5.5`);
  }
  for (const id of TWO ? ['bride'] : CHECK.bossGroups ?? []) { const boss = ids.enemyGroups.find((g) => g.id === id)?.aim; if (!(boss >= b.bossSeconds[0] && boss <= b.bossSeconds[1])) bad.push(`${TWO ? "the bride's" : id + "'s"} aim ${boss} s is outside ${b.bossSeconds.join('–')} s`); }
  for (const m of section('6.', '7.').matchAll(/mark (\d\.\d+)/g)) if (+m[1] < b.markFloor) bad.push(`a floor mark of ${m[1]} s is under the floor of ${b.markFloor} s`);
  for (const [k, K] of Object.entries(ids.kinds)) if (!(K.hp > 0)) bad.push(`kind ${k}: no health`);
  const mm = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  line(!bad.length, `hand clock (reckoned, not measured): ${mm(total)} = fights ${mm(F)} · talk and films ${mm(t.t)} · walking ${mm(t.w)}; longest without a fight ${longest} s (must be <= 300); ${ids.enemyGroups.length} groups with an aim`, bad);
}

// ───────────────────────── 5e. films, beds, scenes, changing parts, stand-ins ─────────────────────────
{
  const bad = [], films = ids.films ?? [], sec84 = section('8.', '9.');
  const f84 = (sec84.split('### 8.4')[1] ?? '').split('### 8.5')[0];
  for (const f of films) {
    const y = f.id.match(/^years@(\w+)$/);
    if (y ? !ids.bells.some((b) => b.id === y[1]) : !ids.shots[f.id]) bad.push(`film ${f.id}: no such shot or bell`);
    if (f.secs < 3 || f.secs > 8) bad.push(`film ${f.id}: ${f.secs} s (3 to 8)`); if (!f.falls) bad.push(`film ${f.id}: no fallback`);
    if (!seqSet.has(f.on) && !liveEvents.has(f.on)) bad.push(`film ${f.id}: beat "${f.on}" unknown`);
    else if (!y && !beat81.get(f.on)?.what.includes('`' + f.id + '`')) bad.push(`film ${f.id}: the row of ${f.on} does not name it`);
    if (!new RegExp('\\| (years over )?`' + (y ? y[1] : f.id) + '` \\|').test(f84)) bad.push(`film ${f.id}: no row in 8.4`);
  }
  const bedDir = path.join(ROOT, 'assets/v2/audio/bed'), have = new Set((fs.existsSync(bedDir) ? fs.readdirSync(bedDir) : []).filter((f) => f.endsWith('.m4a')).map((f) => f.slice(0, -4).replace(/_\d+$/, ''))), amb = fs.readFileSync(path.join(ROOT, 'src/v2/game/ambience.js'), 'utf8');
  for (const w of amb.matchAll(/\['(\w+)'/g)) have.add(w[1]);
  for (const a of Object.keys(ids.areas)) { const b = ids.beds?.[a]; if (!b) { bad.push(`area ${a} has no sound bed`); continue; } if (b.loops.length > 2) bad.push(`bed ${a}: ${b.loops.length} loops (2 at most)`); for (const s of [...b.loops, ...b.once]) if (!have.has(s) && !ids.newSounds.includes(s)) bad.push(`bed ${a}: sound "${s}" neither exists nor is in newSounds`); }
  const scenesSrc = fs.readFileSync(path.join(ROOT, 'tools/v2/title_scenes.mjs'), 'utf8');
  for (const s of ids.screens.scenes) {
    if (new RegExp(`\\['${s.id}'`).test(scenesSrc)) bad.push(`scene ${s.id} exists already`);
    if (!beat81.has(s.after)) bad.push(`scene ${s.id}: beat "${s.after}" unknown`); else if (!/\bsave$/.test(beat81.get(s.after).what)) bad.push(`scene ${s.id}: the row of ${s.after} does not end with a save`);
    if (width(s.name) > 12) bad.push(`scene ${s.id}: name ${width(s.name)} wide (12)`);
  }
  if (ids.screens.scenes.length > 9) bad.push(`${ids.screens.scenes.length} scenes: a page of the Fold holds nine`);
  const owned = new Set([ids.stilled.group && 'stilled_freed']);
  for (const p of ids.parts ?? []) for (const [a, fl] of Object.entries(p.flags)) for (const f of fl.split('|')) { owned.add(f); if (!ids.flags[f]) bad.push(`part ${p.id}: flag "${f}" unknown`); else if (!ids.flags[f].quiet) bad.push(`part ${p.id}: flag "${f}" is not quiet`); else if (!(ids.areaFlags[a] ?? []).includes(f)) bad.push(`part ${p.id}: ${a} is not built from "${f}"`); }
  for (const [f, d] of Object.entries(ids.flags)) if (d.quiet && d.world && !owned.has(f)) if (!(TWO ? ['anchor_past', 'elsebeth_knelt'] : CHECK.shownBy ?? []).includes(f)) /* (elsebeth_knelt brings a person, and a person's own row - when / until - shows and hides her) */ bad.push(`flag ${f} changes the picture while he stands there, and no part owns it`);
  for (const m of ids.models) { const s = ids.standIns?.[m]; if (!s) bad.push(`model ${m}: no stand-in`); else if (modelFiles.size && !modelFiles.has(s)) bad.push(`model ${m}: stand-in "${s}" is not on disk`); }
  line(!bad.length, `films: ${films.length}, each with a beat, a length and a fallback · beds for ${Object.keys(ids.beds ?? {}).length} areas · ${ids.screens.scenes.length} scenes for 장면 고르기 · ${(ids.parts ?? []).length} changing parts own every quiet flag · stand-ins on disk`, bad);
}

// ───────────────────────── 5f. section numbers of the contracts ─────────────────────────
{
  const bad = [], seen = [];
  for (const m of md.matchAll(/^### 10\.\d+ → `(docs\/v2\/[\w]+\.md)` §(\d+)/gm)) {
    const f = path.join(ROOT, m[1]); if (!fs.existsSync(f)) { bad.push(`${m[1]} does not exist`); continue; }
    const nums = [...fs.readFileSync(f, 'utf8').matchAll(/^## (\d+)\./gm)].map((x) => +x[1]); seen.push(path.basename(m[1], '.md') + ' ' + m[2]);
    if (nums.includes(+m[2]) && !new RegExp(ROW.contracts).test(fs.readFileSync(f, 'utf8').match(new RegExp(`^## ${m[2]}\\..*$`, 'm'))[0])) bad.push(`${m[1]} §${m[2]} is taken by something else (the last one is ${Math.max(...nums)})`); else if (nums.includes(+m[2])) seen[seen.length - 1] += ' (copied)';
  }
  if (seen.length < (TWO ? 8 : 7)) bad.push(`${seen.length} contracts found in section 10, ${TWO ? 'eight' : 'seven'} are expected`);
  line(!bad.length, `contracts: every section number is free or already holds its own ${ROW.contracts} block — ${seen.join(' · ')}`, bad);
}

// ───────────────────────── 5g. what has to be generated ─────────────────────────
{
  const bad = [], f = path.join(ROOT, ROW.gen); let sum = 0, n = 0, cap = ROW.genCap;
  if (!fs.existsSync(f)) bad.push(ROW.gen + ' does not exist');
  else if (!TWO) {   // a list, or { requests: [] }, of rows { name, use, kind, prompt, credits, round, must }
    const G = JSON.parse(fs.readFileSync(f, 'utf8')), seen = new Set();
    for (const r of Array.isArray(G) ? G : G.requests ?? []) {
      const id = r.name ?? r.id; n++; sum += +r.credits || 0; if (!id) bad.push(`row ${n}: no name`); else if (seen.has(id)) bad.push(`request ${id} twice`); seen.add(id);
      if (!(r.credits >= 0)) bad.push(`request ${id}: no credits`); if (r.round === undefined) bad.push(`request ${id}: "round" missing`);
      if (/[가-힣]/.test(r.prompt ?? '')) bad.push(`request ${id}: the prompt is not English`);
      if (/\b(castlevania|bloodborne|dark souls|elden|diablo|nintendo|konami|disney|pixar|ghibli|blizzard|capcom|sega|marvel|netflix|unreal|in the style of)\b/i.test(r.prompt ?? '')) bad.push(`request ${id}: the prompt names a game, a studio or a brand`);
    }
    if (!n) bad.push('no rows'); if (sum > cap) bad.push(`${sum} credits are over the cap of ${cap}`);
  } else {
    const G = JSON.parse(fs.readFileSync(f, 'utf8')), all = G.requests ?? []; cap = G.cap;
    if (cap !== 360) bad.push(`the cap is ${cap}, the owner said 360`);
    const idsSeen = new Set();
    for (const r of all) {
      n++; sum += r.credits; if (idsSeen.has(r.id)) bad.push(`request ${r.id} twice`); idsSeen.add(r.id);
      for (const k of ['id', 'for', 'use', 'tool', 'credits', 'batch', 'order', 'size']) if (r[k] === undefined) bad.push(`request ${r.id}: "${k}" missing`);
      if (!['generate_image', 'generate_3d'].includes(r.tool)) bad.push(`request ${r.id}: tool ${r.tool}`); if (r.tool === 'generate_image' && r.model !== 'gpt_image_2_5') bad.push(`request ${r.id}: pictures only with gpt_image_2_5`);
      if (r.tool === 'generate_image' && !(r.prompt?.length > 80)) bad.push(`request ${r.id}: no prompt`);
      if (/[가-힣]/.test(r.prompt ?? '')) bad.push(`request ${r.id}: the prompt is not English`);
      if (/\b(castlevania|bloodborne|dark souls|elden|diablo|nintendo|konami|disney|pixar|ghibli|blizzard|capcom|sega|marvel|netflix|unreal|in the style of)\b/i.test(r.prompt ?? '')) bad.push(`request ${r.id}: the prompt names a game, a studio or a brand`);
      if (r.after && !all.some((q) => q.id === r.after)) bad.push(`request ${r.id}: needs "${r.after}", which is not in the list`);
      if (r.after) { const q = all.find((x) => x.id === r.after); if (q && q.order >= r.order) bad.push(`request ${r.id} comes before what it needs`); }
    }
    sum += G.redo_allowance ?? 0; if (Math.abs(sum - G.sum) > 0.001) bad.push(`the sum says ${G.sum}, the rows give ${sum}`); if (sum > cap) bad.push(`${sum} credits are over the cap of ${cap}`);
    for (const m of [...ids.models, ...ids.handProps]) if (!all.some((r) => r.tool === 'generate_3d' && r.for === m)) bad.push(`model "${m}" has no 3D request`);
    if (!Array.isArray(G.falls_first) || !G.falls_first.length) bad.push('falls_first is missing');
    else for (const x of G.falls_first) for (const i of x.ids ?? []) if (!idsSeen.has(i)) bad.push(`falls_first names "${i}", which is no request`);
  }
  line(!bad.length, `generation: ${n} requests, ${sum} credits ${TWO ? 'with the redo allowance ' : ''}(cap ${cap}); ${TWO ? 'every new model is asked for; ' : ''}no game, studio or brand in a prompt`, bad);
}

// ───────────────────────── 5h. the owner's page ─────────────────────────
{
  const bad = [], O = path.join(ROOT, ROW.owner), t = fs.existsSync(O) ? fs.readFileSync(O, 'utf8') : (bad.push(ROW.owner + ' does not exist'), ''), plain = t.replace(/`[^`]*`/g, '');
  const latin = [...plain.matchAll(/[A-Za-z]{2,}/g)].map((m) => m[0]).filter((w) => !['PIECE'].includes(w)); if (latin.length) bad.push('Latin words: ' + [...new Set(latin)].join(', '));
  const hangul = (plain.match(/[가-힣]/g) ?? []).length; if (hangul > 2400) bad.push(`${hangul} syllables: more than three minutes`);
  if (TWO && /약 ?90분/.test(plain)) bad.push('it still promises 90 minutes');
  line(!bad.length, `owner page: ${hangul} syllables (three minutes = 2,400), no English`, bad);
}

// ───────────────────────── 5i. every finding of the readers has an answer ─────────────────────────
{
  const bad = [], logs = path.join(ROOT, 'tools/v2/workflows/piece2/logs'), s14 = md.slice(md.search(/^## 14\./m)), rows = new Map(), tally = { yes: 0, part: 0, no: 0 };
  for (const l of s14.split('\n')) { const c = cellsOf(l); if (c.length !== 3 || !(TWO ? /^(S-[A-F]|B|P)\d*$/ : /^[A-Z][A-Za-z-]*\d+$/).test(c[0])) continue; const v = c[2].match(/^(yes|part|no)\b/)?.[1]; if (rows.has(c[0])) bad.push(`${c[0]} twice`); rows.set(c[0], v); if (!v) bad.push(`${c[0]}: the answer starts with yes, part or no`); else tally[v]++; if (v && v !== 'yes' && c[2].length < 12) bad.push(`${c[0]}: "${v}" without a reason`); }
  const want = [];
  const read = (f) => fs.existsSync(path.join(logs, f)) ? fs.readFileSync(path.join(logs, f), 'utf8') : '';
  let sec = ''; for (const l of read('read_story.md').split('\n')) { const h = l.match(/^## ([A-G])\./); if (h) { sec = h[1]; if ('DEF'.includes(sec)) want.push('S-' + sec); } const n = l.match(/^(\d+)\. /); if (n && 'ABC'.includes(sec) && sec) want.push(`S-${sec}${n[1]}`); }
  const plain = (f, k, from, to) => { const t = read(f); const cut = t.slice(Math.max(0, t.indexOf(from)), to ? t.indexOf(to) : undefined); for (const m of cut.matchAll(/^(\d+)\. (?:\*\*|O, )/gm)) want.push(k + m[1]); };
  plain('read_build.md', 'B', '## Findings', '## The 35 corrections'); plain('read_play.md', 'P', '## FINDINGS', '## IS THERE');
  if (TWO) for (const w of new Set(want)) if (!rows.has(w)) bad.push(`finding ${w} has no answer in section 14`);
  line(!bad.length, !TWO ? `readers: ${rows.size} answers in section 14 (${tally.yes} taken in, ${tally.part} in part, ${tally.no} refused); no list of findings to count against` : `readers: ${rows.size} answers (${tally.yes} taken in, ${tally.part} in part, ${tally.no} refused) for ${new Set(want).size} findings counted in the logs`, bad);
}

// ───────────────────────── 6. the Korean pages ─────────────────────────
const koBlocks = [...md.matchAll(/```ko\n([\s\S]*?)\n```/g)].map((m) => m[1]);
{
  const names = new Set([...Object.keys(ids.tables?.names ?? {}), '해설', ...Object.values(S.PEOPLE).map((p) => p.name).filter(Boolean), ...Object.values(ids.people)]);
  const bad = []; let pages = 0, widest = ['', 0], heads = 0;
  for (const block of koBlocks) for (const raw of block.split('\n')) {
    const l = raw.trimEnd(); if (!l) continue;
    if (/^\[talk:[a-z0-9_.]+\]$/.test(l)) continue;   // a person of an area, spoken to
    const h = l.match(/^\[(\w+)\]$/); if (h) { heads++; if (!seqSet.has(h[1])) bad.push(`[${h[1]}] is not a sequence of the ids block`); continue; }
    const m = l.match(/^([^:]+): (.+)$/); if (!m) { bad.push(`not "speaker: text": ${l}`); continue; }
    pages++; if (!names.has(m[1])) bad.push(`speaker "${m[1]}" is neither in PEOPLE nor in ids.people`);
    const parts = m[2].split('｜'); if (parts.length > 2) bad.push(`${parts.length} lines on one page: ${l}`);
    for (const p of parts) { const w = width(p); if (w > widest[1]) widest = [p, w]; if (w > 30) bad.push(`line ${w} wide (max 30): ${p}`); if (p !== p.trim()) bad.push(`line with a space at its edge: "${p}"`); }
    if (m[1] === '카엘' && /^\(/.test(m[2]) !== /\)$/.test(m[2])) bad.push(`unbalanced inner-voice brackets: ${l}`);
  }
  line(!bad.length && pages > 0, `key lines: ${pages} pages under ${heads} beats, all <= 2 lines x 30 (the widest ${widest[1]})`, bad);
}

// ───────────────────────── 7. fonts ─────────────────────────
{
  const used = new Set();
  const eat = (s) => { for (const ch of s) if (ch >= '가' && ch <= '힣') used.add(ch); };
  (function walk(v) { if (typeof v === 'string') eat(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x); })(ids);
  for (const b of koBlocks) eat(b);
  for (const m of md.matchAll(/「([^」]*)」/g)) eat(m[1]);
  const syll = [...used].sort();
  let how = '', report = [], missing = new Map();
  try {
    const info = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/fonts/fonts.json'), 'utf8')).filter((i) => i.hangul > 0 && (i.part === 'core' || i.part === 'plus'));
    const py = 'import json, sys\nfrom fontTools.ttLib import TTFont\nprint(json.dumps({f: sorted(TTFont("assets/fonts/" + f, lazy=True).getBestCmap().keys()) for f in sys.argv[1:]}))';
    const cm = JSON.parse(execFileSync('python3', ['-c', py, ...info.map((i) => i.file)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }));
    const fam = new Map();
    for (const i of info) { const f = fam.get(i.family) ?? { have: new Set(), first: i.load === 'css' || i.load === 'first', files: [] }; for (const c of cm[i.file]) f.have.add(c); f.files.push(i.file); fam.set(i.family, f); }
    for (const [name, f] of fam) { const miss = syll.filter((c) => !f.have.has(c.codePointAt(0))); missing.set(name, miss); report.push(`${name}${f.first ? '' : ' (lazy)'} ${miss.length}`); }
    how = 'the character maps of ' + info.map((i) => i.file).join(', ');
  } catch (e) {
    const src = new Set();
    (function walkDir(d) { for (const e2 of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e2.name); if (e2.isDirectory()) walkDir(p); else if (/\.(js|mjs|html|css|json)$/.test(e2.name)) for (const ch of fs.readFileSync(p, 'utf8')) if (ch >= '가' && ch <= '힣') src.add(ch); } })(path.join(ROOT, 'src'));
    missing.set('under src/', syll.filter((c) => !src.has(c))); report.push(`under src/ ${missing.get('under src/').length}`);
    how = 'syllables already under src/ (fontTools could not be run)';
  }
  const all = new Set([...missing.values()].flat());
  line(all.size === 0, `syllables of the player-facing Korean that the first-screen fonts lack: ${all.size} (${syll.length} distinct syllables in the ids block, the ko blocks and 「 」; ${report.join(' · ')})`, all.size ? [`missing: ${[...all].join('')}`, ...[...missing].filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join('')}`)] : []);
  note('fonts: ' + how);
}

console.log(`piece ${ROW.n} sheet check — ` + path.relative(ROOT, SHEET));
for (const l of lines) console.log(l);
if (VERBOSE) for (const n of notes) console.log('  note ' + n);
console.log(failed ? `FAIL: ${failed} line(s)` : 'OK: every line holds');
process.exit(failed ? 1 : 0);
