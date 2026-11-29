#!/usr/bin/env node
// PIECE 2 sheet check (unit U0 of docs/v2/plans/plan_piece2.md). Node only, about a second, no browser. It only READS src/ and assets/.
// Reads docs/v2/PIECE2.md (the fenced `json ids` block, the minute table of section 2, the beat table of section 8.1, the fenced `ko` blocks)
// and the live tables (src/v2/data, src/v2/world, src/v2/play, the story host's shot and music lists, the shipped fonts) and prints one line per rule.
//
//   node tools/v2/piece2_sheet_check.mjs            # exit 0 = every line holds, exit 1 = a line failed
//   node tools/v2/piece2_sheet_check.mjs --verbose  # also what was read and what was skipped
//   node tools/v2/piece2_sheet_check.mjs --sheet /tmp/x.md   # check a copy of the sheet (to see that a broken sheet fails)
//
// The font line knows the shipped syllables the way `python3 tools/fonts/build_fonts.py --check` does: assets/fonts/fonts.json names the files,
// and the character map of each .woff2 is read with fontTools (python3 -c, read only). Without fontTools it falls back to "syllables already under src/".

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VERBOSE = process.argv.includes('--verbose');
const sheetArg = process.argv.indexOf('--sheet');
const SHEET = sheetArg > 0 && process.argv[sheetArg + 1] ? path.resolve(process.argv[sheetArg + 1]) : path.join(ROOT, 'docs/v2/PIECE2.md');   // --sheet <copy>: try the check on a changed copy
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const lines = [], notes = [];
let failed = 0;
const line = (ok, text, detail = []) => { lines.push((ok ? '  ok  ' : '  FAIL ') + text); for (const d of detail.slice(0, 24)) lines.push('         ' + d); if (detail.length > 24) lines.push(`         … ${detail.length - 24} more`); if (!ok) failed++; };
const note = (t) => notes.push(t);
/** the page rule's width (tools/v2/story_check.mjs): Hangul and other wide characters 1, everything else 0.5 */
const width = (s) => { let w = 0; for (const ch of s) { const c = ch.codePointAt(0); w += (c >= 0x1100 && c <= 0x11ff) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xff60) ? 1 : 0.5; } return w; };
const ticks = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const BUTTONS = ['공격', '점프', '구르기', '솜씨', '종', '다음 적'];

// ───────────────────────── the sheet ─────────────────────────
if (!fs.existsSync(SHEET)) { console.log('FAIL: ' + SHEET + ' does not exist'); process.exit(1); }
const md = fs.readFileSync(SHEET, 'utf8');
const idsM = md.match(/```json ids\n([\s\S]*?)\n```/);
if (!idsM) { console.log('FAIL: no fenced block "json ids" in docs/v2/PIECE2.md'); process.exit(1); }
let ids;
try { ids = JSON.parse(idsM[1]); } catch (e) { console.log('FAIL: the ids block is not JSON: ' + e.message); process.exit(1); }
const section = (from, to) => { const a = md.indexOf('\n## ' + from), b = md.indexOf('\n## ' + to); return a < 0 ? '' : md.slice(a, b < 0 ? md.length : b); };
const cellsOf = (l) => l.split('|').slice(1, -1).map((c) => c.trim());

// ───────────────────────── the live tables ─────────────────────────
const S = (await imp('src/v2/data/index.js')).STORY;
const liveEvents = new Set((Array.isArray(S.EVENTS) ? S.EVENTS : Object.values(S.EVENTS)).map((e) => e.id));
const liveEnds = new Set(); for (const e of (Array.isArray(S.EVENTS) ? S.EVENTS : Object.values(S.EVENTS))) JSON.stringify(e.steps ?? []).replace(/\["end","([^"]+)"\]/g, (_, id) => (liveEnds.add(id), ''));
const liveChron = Array.isArray(S.CHRONICLE) ? S.CHRONICLE : Object.values(S.CHRONICLE);
let world = null, liveAreas = {}, worldHow = 'src/v2/world/index.js, every area built in its base state';
try {
  const { loadPropsNode } = await imp('tools/v2/world_node.mjs'); loadPropsNode();
  world = await imp('src/v2/world/index.js');
  for (const id of Object.keys(world.AREAS)) { try { liveAreas[id] = await world.AREAS[id](); } catch (e) { liveAreas[id] = null; note(`area ${id} could not be built: ${String(e?.message ?? e)}`); } }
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

// ───────────────────────── 1. ids against the live tables ─────────────────────────
{
  const hit = [], count = { n: 0 };
  const versus = (what, mine, live, has = (k) => (live instanceof Set ? live.has(k) : Object.prototype.hasOwnProperty.call(live, k))) => { for (const k of mine) { count.n++; if (has(k)) hit.push(`${what}: "${k}" exists already`); } };
  const must = (what, mine, live, has = (k) => (live instanceof Set ? live.has(k) : Object.prototype.hasOwnProperty.call(live, k))) => { for (const k of mine ?? []) if (!has(k)) hit.push(`${what}: "${k}" is named as existing but is not in the live table`); };
  versus('AREAS', Object.keys(ids.areas), liveAreas);
  versus('FLAGS', Object.keys(ids.flags), S.FLAGS); must('FLAGS', ids.reusedFlags, S.FLAGS);
  versus('ITEMS', Object.keys(ids.items), S.ITEMS); must('ITEMS', ids.reusedItems, S.ITEMS);
  versus('CHRONICLE', Object.keys(ids.chronicle), new Set(liveChron.map((c) => c.id)));
  const orders = new Map(liveChron.map((c) => [c.order, c.id]));
  for (const [k, c] of Object.entries(ids.chronicle)) { if (orders.has(c.order)) hit.push(`CHRONICLE: order ${c.order} of "${k}" is taken by "${orders.get(c.order)}"`); orders.set(c.order, k); }
  versus('OBJECTIVES', Object.keys(ids.objectives), S.OBJECTIVES); must('OBJECTIVES', ids.reusedObjectives, S.OBJECTIVES);
  versus('EVENTS', ids.sequences, liveEvents);
  if (new Set(ids.sequences).size !== ids.sequences.length) hit.push('EVENTS: a sequence id is listed twice in ids.sequences');
  versus('prompts', Object.keys(ids.prompts), S.TEXT.prompts ?? {});
  versus('PEOPLE', Object.keys(ids.people), S.PEOPLE);
  versus('KINDS', Object.keys(ids.kinds), liveKinds);
  versus('models', [...ids.models, ...ids.handProps], new Set(world?.ACTOR_MODELS ?? []));
  for (const m of [...ids.models, ...ids.handProps]) if (modelFiles.has(m)) note(`assets/v2/char3d/${m}.glb exists already (a stand-in or the generated file)`);
  versus('shots', Object.keys(ids.shots), liveShots); must('shots', ids.reusedShots, liveShots);
  versus('music', Object.keys(ids.music), liveMusic); must('music', ids.reusedMusic, liveMusic);
  versus('chapter strips', ['ch4', 'end2'].filter((k) => ids.banners[k]), S.TEXT.chapters ?? {});
  versus('boss plates', Object.keys(ids.boss).filter((k) => k !== 'attacks'), S.TEXT.boss ?? {});
  versus('endings', Object.keys(ids.endings), liveEnds);
  count.n++; for (const k of Object.keys(S.DIALOGS)) if (k.startsWith(ids.dialogPrefix)) hit.push(`DIALOGS: "${k}" already starts with ${ids.dialogPrefix}`);
  for (const [area, add] of Object.entries(ids.addToExisting ?? {})) {
    if (!(area in liveAreas)) { hit.push(`addToExisting: area "${area}" is not a live area`); continue; }
    const L = liveHooks[area]; if (!L) continue;
    versus(`${area} spawns`, add.spawns ?? [], L.spawns); versus(`${area} exits`, add.exits ?? [], L.exits); versus(`${area} enemy groups`, add.enemyGroups ?? [], L.groups);
  }
  const shared = new Set(ids.sharedEvents ?? []), newEvents = new Set([...ids.hotspots, ...ids.triggers].map((h) => h.event.split(',')[0].trim()).filter((e) => !shared.has(e)));
  versus('world hook events', newEvents, liveWorldEvents);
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
  line(!hit.length, `ids: ${count.n} new, ${hit.length} collide with AREAS / FLAGS / ITEMS / CHRONICLE / OBJECTIVES / EVENTS / prompts (and people, kinds, models, shots, music, strips, plates, endings, the dialogue prefix, hooks of existing areas)`, hit);
  note(`live: ${Object.keys(liveAreas).length} areas (${worldHow}) · ${Object.keys(S.FLAGS).length} flags · ${Object.keys(S.ITEMS).length} items · ${liveChron.length} chronicle · ${Object.keys(S.OBJECTIVES).length} objectives · ${liveEvents.size} sequences · ${Object.keys(S.TEXT.prompts).length} prompts · ${liveKinds.size} kinds · ${liveShots.size} shots · ${liveMusic.size} music ids`);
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
  if (first !== 120 || last !== 210) bad.push(`the table runs ${first}–${last}, not 120–210`);
  const F = rows.flatMap((r) => r.fights).sort((a, b) => a[0] - b[0]);
  let longest = 0, where = '', t = 120;
  for (const [a, b] of F) { if (a - t > longest) { longest = a - t; where = `${t} → ${a}`; } t = Math.max(t, b); }
  if (210 - t > longest) { longest = 210 - t; where = `${t} → 210`; }
  longest = Math.round(longest * 100) / 100;
  if (longest > 5) bad.push(`the stretch ${where} has no fight for ${longest} minutes`);
  line(!bad.length, `minute rows: ${rows.length}, ${first}-${last}, longest stretch without a fight ${longest} min at ${where} (must be <= 5); ${F.length} fights`, bad);

  const news = rows.flatMap((r) => r.news), bad2 = [];
  const seq = news.slice().sort((a, b) => a - b);
  if (seq.some((n, i) => n !== i + 1)) bad2.push(`the new things are not numbered N1 … N${news.length} once each: ${news.join(', ')}`);
  if (news.length > 9) bad2.push(`${news.length} new things in 90 minutes — the GDD's rule (one in ten minutes) allows 9`);
  const perRow = Math.max(0, ...rows.map((r) => r.news.length));
  if (perRow > 2) bad2.push(`a row teaches ${perRow} things`);
  line(!bad2.length, `new things: ${news.length} in 90 minutes (must be <= 9; at most ${perRow} in one row)`, bad2);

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
  if (n > 8) bad.push(`${n} bell marks`); if (roomBells !== 3) bad.push(`${roomBells} room bells in the convent, the sheet says three`);
  for (const [s, k] of Object.entries(perSection)) if (k > 4) bad.push(`${k} mirrors with a picture of the other night in section ${s} (at most 4)`);
  if (ids.stilled.ids.length !== 7) bad.push(`${ids.stilled.ids.length} stopped figures, the sheet says seven`);
  if (ids.lightables.filter((l) => l.group === 'chapel').length !== 7) bad.push('the chapel does not have seven candles');
  if (ids.lightables.filter((l) => l.group === 'bride').length !== 4) bad.push('the mirror room does not have four mirrors');
  line(!bad.length, `bell marks: ${n} of 8 (${conv} in the convent) · room bells in the convent: ${roomBells} · mirrors with a picture: at most ${Math.max(0, ...Object.values(perSection))} a section · candles 7 · stopped figures 7`, bad);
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
      if (r.startsWith('ev4_')) { if (!seqSet.has(r)) bad.push(`flag ${f}: reader "${r}" is not a sequence`); }
      else if (r.startsWith('chronicle:')) { if (!ids.chronicle[r.slice(10)]) bad.push(`flag ${f}: reader "${r}" is not a chronicle entry of the sheet`); }
      else if (r.startsWith('area:')) { const a = r.slice(5).split('/')[0]; if (!ids.areas[a] && !(a in liveAreas)) bad.push(`flag ${f}: reader "${r}" names an unknown area`); else if (d.world && !(ids.areaFlags[a] ?? []).includes(f)) bad.push(`flag ${f}: area ${a} reads it but ids.areaFlags.${a} does not list it`); }
      else if (!/^(rules|ui|talk):/.test(r)) bad.push(`flag ${f}: reader "${r}" has no known form (ev4_… · chronicle:… · area:… · rules:… · ui:… · talk:…)`);
    }
    if (d.world && !Object.values(ids.areaFlags).some((L) => L.includes(f))) bad.push(`flag ${f}: marked world but no area is built from it`);
  }
  for (const [id, row] of beatRows) for (const f of row.flags) if (!ids.flags[f] && !(ids.reusedFlags ?? []).includes(f)) bad.push(`8.1 row ${id}: flag "${f}" is not in the ids block`);
  for (const [k, o] of Object.entries(ids.objectives)) if (!sec.includes('`' + k + '`')) bad.push(`objective "${k}" is used by no beat of 8.1`);
  for (const k of Object.keys(ids.prompts)) if (!sec.includes('`' + k + '`')) bad.push(`tip "${k}" is used by no beat of 8.1`);
  for (const k of Object.keys(ids.chronicle)) if (ids.chronicle[k].open !== 'never' && !sec.includes('`' + k + '`')) bad.push(`chronicle entry "${k}" is written by no beat of 8.1`);
  for (const k of Object.keys(ids.shots)) if (!sec.includes('`' + k + '`')) bad.push(`shot "${k}" is used by no beat of 8.1`);
  for (const g of ids.enemyGroups) if (!sec.includes('`' + g.id + '`') && g.id !== 'ward_ghost' && g.id !== 'bride' && g.id !== 'gorge_bats' && g.id !== 'hill_bend') bad.push(`enemy group "${g.id}" is woken by no beat of 8.1`);
  line(!bad.length, `every flag has a setter beat and a reader (${Object.keys(ids.flags).length} flags, ${ids.sequences.length} sequences; objectives, tips, chronicle entries, shots and groups are all used by a beat)`, bad);
}

// ───────────────────────── 6. the Korean pages ─────────────────────────
const koBlocks = [...md.matchAll(/```ko\n([\s\S]*?)\n```/g)].map((m) => m[1]);
{
  const names = new Set(['해설', ...Object.values(S.PEOPLE).map((p) => p.name).filter(Boolean), ...Object.values(ids.people)]);
  const bad = []; let pages = 0, widest = ['', 0], heads = 0;
  for (const block of koBlocks) for (const raw of block.split('\n')) {
    const l = raw.trimEnd(); if (!l) continue;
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

console.log('piece 2 sheet check — ' + path.relative(ROOT, SHEET));
for (const l of lines) console.log(l);
if (VERBOSE) for (const n of notes) console.log('  note ' + n);
console.log(failed ? `FAIL: ${failed} line(s)` : 'OK: every line holds');
process.exit(failed ? 1 : 0);
