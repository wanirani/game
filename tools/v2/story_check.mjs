#!/usr/bin/env node
// STORY lane check (no browser). Loads the staged story data, validates it against docs/v2/DATA_FORMAT.md, cross-checks every
// reference against the world areas and the files on disk, checks the page rule, lists the Hangul the fonts do not have yet,
// and plays the whole first release against a fake api in the order of the minute table.
//
//   node tools/v2/story_check.mjs                 # everything; exit 0 = clean
//   node tools/v2/story_check.mjs --dir src/v2/data   # after the main session moved the folder
//   node tools/v2/story_check.mjs --sync-flags    # rewrite the set / read lists of flags.js, then check
//   node tools/v2/story_check.mjs --piece 2       # chapter 2 too (docs/v2/PIECE2.md): the same checks on makeStory(2), then chapter 2 walked in Node (story_walk2.mjs) with and
//                                                 # without Sera played, the ways off the route and the flag walk. What the areas do not have yet is a list of its own ("the world owes"),
//                                                 # with --strict an error. --stray = only name the ways off the route one by one. --walks n = how many wanderers (300)
//   node tools/v2/story_check.mjs --piece 4       # chapter 5 too (docs/v2/PIECE4.md; ids ev6_, p4.): the same on makeStory(4), chapter 2 walked in it as well; what chapter 5 has and no walk plays yet is a list of its own
// Without --piece the story is chapter 1's. Every run compares makeStory(1) and makeStory(2) with tools/v2/fixtures/story_piece1.json and story_piece2.json, letter by letter.
// Writes /tmp/claude-0/v2/story/transcript.txt · transcript_bridge.txt · script_owner.md · font_new_chars.txt · report.json

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { MINUTES, ROUTE_A, ROUTE_B, NOISE } from './story_route.mjs';
import { Walk, routes, strays, wander } from './story_walk2.mjs';
import { walkAll } from './story_walk4.mjs';
import { askPiece } from './sheet_pieces.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const argOf = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const DIR = path.resolve(ROOT, argOf('--dir', 'src/v2/data'));
const PIECE = askPiece(argOf('--piece', '1')), P2 = PIECE >= 2, P4 = PIECE >= 4, STRICT = argv.includes('--strict');
const OUT = argOf('--out', P4 ? '/tmp/claude-0/v2/story_p4' : P2 ? '/tmp/claude-0/v2/story_p2' : '/tmp/claude-0/v2/story');
fs.mkdirSync(OUT, { recursive: true });

const errors = [], warnings = [], info = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m), note = (m) => info.push(m);
const owed = new Map(), isP2 = (who) => P2 && (P4 ? /ev[46]_|p[24]\./ : /ev4_|p2\./).test(who), owe = (area, what) => { if (STRICT) { err(`the world owes ${area}: ${what}`); return; } if (!owed.has(area)) owed.set(area, new Set()); owed.get(area).add(what); };

// ───────────────────────── 1. the folder itself ─────────────────────────
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.js')).sort();
function stripComments(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '\'' || c === '"' || c === '`') {
      const q = c; out += c; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') { out += src[i++]; } out += src[i++]; }
      out += q; i++; continue;
    }
    out += c; i++;
  }
  return out;
}
const codeOf = {};
for (const f of files) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  const code = codeOf[f] = stripComments(src);
  for (const m of code.matchAll(/\bimport\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const spec = m[1] || m[2];
    if (!spec.startsWith('./')) err(`${f}: import "${spec}" leaves the folder (only ./ imports are allowed)`);
    else if (!fs.existsSync(path.join(DIR, spec))) err(`${f}: import "${spec}" does not exist`);
  }
  const bare = code.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, '""');
  for (const bad of ['window', 'document', 'localStorage', 'sessionStorage', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'fetch', 'XMLHttpRequest', 'process', 'require', 'Date', 'Math.random', 'performance', 'navigator', 'globalThis']) {
    const re = new RegExp('(^|[^.\\w$])' + bad.replace('.', '\\.') + '\\b');
    if (re.test(bare)) err(`${f}: uses ${bad} (the staged folder is data plus one pure runner)`);
  }
  if (f !== 'run.js' && f !== 'say.js' && f !== 'index.js' && /\bfunction\b|=>/.test(bare)) err(`${f}: data files contain literals only (found a function)`);
}

const mod = await import(pathToFileURL(path.join(DIR, 'index.js')).href);
const S = mod.makeStory(PIECE), createStory = mod.createStory, P2_AREAS = Object.keys(mod.makeStory(P4 ? 4 : 2).TEXT.areas).filter((a) => !mod.makeStory(1).TEXT.areas[a]);
{ // the chapters that are out stay letter for letter: compared on every run, whatever --piece is asked for
  for (const n of [1, 2]) { const F = path.join(ROOT, `tools/v2/fixtures/story_piece${n}.json`); if (!fs.existsSync(F)) err(`tools/v2/fixtures/story_piece${n}.json is gone`); else if (JSON.stringify(mod.makeStory(n), null, 1) + '\n' !== fs.readFileSync(F, 'utf8')) err(`the story of piece ${n} is not the one of tools/v2/fixtures/story_piece${n}.json any more (it stays letter for letter; a wanted change: node tools/v2/fixtures/story_piece1_dump.mjs --piece ${n} > that file)`); }
  if (P4) { // the ids of piece 4: free until the first app with it is given out (`frozen` in fixtures/piece4_ids.json), then none may go. The words may always change: story_piece4.json is only a picture to compare with
    const f = path.join(ROOT, 'tools/v2/fixtures/piece4_ids.json'), g = path.join(ROOT, 'tools/v2/fixtures/story_piece4.json'), I = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; if (!I) err('tools/v2/fixtures/piece4_ids.json is gone');
    const has = { AREAS: S.TEXT.areas, FLAGS: S.FLAGS, ITEMS: S.ITEMS, OBJECTIVES: S.OBJECTIVES, PEOPLE: S.PEOPLE, dialogs: S.DIALOGS, EVENTS: Object.fromEntries(S.EVENTS.map((e) => [e.id, 1])), CHRONICLE: S.CHRONICLE, bells: Object.fromEntries(S.MAP.bells.map((b) => [b.id, 1])) }, gone = [];
    for (const k in has) for (const q of I?.[k] ?? []) { const id = Array.isArray(q) ? q[0] : q; if (!(id in has[k]) && !/^(lab2|slice0)$/.test(id)) gone.push(k + '.' + id); }
    if (gone.length) (I.frozen ? err : note)(`ids of fixtures/piece4_ids.json that are gone: ${gone.join(' ')}${I.frozen ? '' : ' (not frozen yet: node tools/v2/piece2_sheet_check.mjs --piece 4 --write-ids)'}`);
    if (fs.existsSync(g) && JSON.stringify(S, null, 1) + '\n' !== fs.readFileSync(g, 'utf8')) note('the story of piece 4 is not the one of fixtures/story_piece4.json (allowed; node tools/v2/fixtures/story_piece1_dump.mjs --piece 4 > that file)');
  }
  if (mod.PIECE === PIECE && JSON.stringify(mod.STORY) !== JSON.stringify(S)) err('STORY is not makeStory(PIECE)');
}
if (!S || typeof createStory !== 'function') { console.error('index.js must export STORY and createStory'); process.exit(1); }
const { PEOPLE, DIALOGS, EVENTS, ITEMS, OBJECTIVES, CHRONICLE, FLAGS, TEXT } = S;
const SHOP = S.SHOP || {};   // SCREENS (11-19): keepers' goods (DATA_FORMAT 7b)
const MAP = S.MAP, LETTERS = S.LETTERS || [];   // MAP (12-23): the valley's sheet and the bell letters (DATA_FORMAT 13)
const ICONS = new Set((fs.readFileSync(path.join(ROOT, 'src/v2/ui/icons.js'), 'utf8').match(/^  ([a-z_]+)\(c\)/gm) || []).map((m) => m.trim().replace('(c)', '')));   // the pictures drawn in code

// ───────────────────────── 2. the world (read only) ─────────────────────────
const world = { areas: {}, ids: [] };
{
  const quiet = console.warn; console.warn = () => {};
  try {
    const w = await import(pathToFileURL(path.join(ROOT, 'src/v2/world/index.js')).href);
    // PIECE 4: the same places later in the chapter (what is there only after a flag: the brother who gets up again, the dead on the road home, Bran at his later places, the post at the inn)
    const on = (...L) => Object.fromEntries(['p2_open', 'bridge_bell', 'gate_held', 'sera_convent', 'sera_joined', ...L].map((f) => [f, true])), A4 = ['p4_open', 'p4_pot_given', 'p4_hall_thaw', 'p4_clasp_set', 'p4_seat_stone', 'p4_bran_free'], B4 = [...A4, 'p4_rolf_sent', 'p4_ian_sent', 'p4_dit_sent', 'p4_scale_open', 'p4_bern_sent', 'p4_chain_cut', 'p4_hammer_lent', 'p4_loren_sent', 'p4_markus_sent', 'p4_corridor_out', 'p4_cool_open'], C4 = [...B4, 'p4_gareth_knelt', 'p4_gareth_sent', 'p4_osvin_rung', 'p4_bran_joined'];
    const LATER4 = [on(...A4), on(...B4), on(...C4), on(...C4, 'p4_hammer_home'), on(...C4, 'p4_hammer_home', 'p4_inn_night_2')];
    world.ids = Object.keys(w.AREAS).filter((id) => (P2 || !P2_AREAS.includes(id)) && (P4 || !/^(west|forge)_/.test(id)));   // (areas of a later chapter may stand in the tree already)
    for (const id of world.ids) { try { world.areas[id] = await w.AREAS[id](P2 ? { p2_open: true, sera_joined: true, ...(P4 ? { p4_open: true } : {}) } : undefined); if (P2) for (const flags of [{}, { p2_open: true, bridge_bell: true, gate_held: true, sera_convent: true }, ...(P4 ? LATER4 : [])]) (world.more ??= []).push([id, await w.AREAS[id](flags)]); } catch (e) { warn(`world area ${id} failed to load: ${e.message}`); } }
  } catch (e) { warn('src/v2/world/index.js could not be imported: ' + e.message); }
  console.warn = quiet;
}
const built = (id) => !!world.areas[id];
const hooks = { trigger: new Map(), interact: new Map(), exits: new Map(), groups: new Map(), talk: new Map(), actors: new Map(), when: new Map(), music: new Set() };
const add = (map, k, v) => { if (!map.has(k)) map.set(k, []); map.get(k).push(v); };
for (const [aid, a] of [...Object.entries(world.areas), ...(world.more ?? [])]) {
  for (const t of a.triggers || []) { add(hooks.trigger, t.event, { area: aid, id: t.id, data: t.data }); if (t.wake) add(hooks.groups, t.wake, aid); }
  for (const t of a.interact || []) add(hooks.interact, t.event, { area: aid, id: t.id, data: t.data, locked: t.locked });
  for (const t of a.exits || []) add(hooks.exits, t.id, { area: aid, to: t.to, locked: t.locked });
  for (const t of a.enemies || []) if (t.group) add(hooks.groups, t.group, aid);
  for (const t of a.actors || []) { if (t.talk) add(hooks.talk, t.talk, { area: aid, id: t.id }); add(hooks.actors, aid + '/' + t.id, t); const w = t.when?.replace(/^!/, ''); if (w && !(hooks.when.get(w) ?? []).includes(aid + '/' + t.id)) add(hooks.when, w, aid + '/' + t.id); }   // (`when: '!flag'` = here until the flag is set)
  for (const t of a.waits || []) if (t.talk) add(hooks.talk, t.talk, { area: aid, id: 'bran' });   // (PIECE 4: the places where the called one waits, each with a word of its own)
  if (a.music) hooks.music.add(a.music);
}

// ───────────────────────── 3. format ─────────────────────────
const KINDS = new Set(['key', 'tool', 'keepsake', 'food', 'letter']);
const BANNERS = new Set(['area', 'section', 'night', 'clear', 'dead']);
const ACTIONS = new Set(['attack', 'jump', 'dash', 'guard', 'skill1', 'skill2', 'ult', 'lock', 'confirm']);
const ENGINE_EVENTS = new Set(['area.enter', 'section.enter', 'enemy.kill', 'area.clear', 'hero.dead', 'hero.respawn', 'trigger', 'exit', 'exit.locked', 'exit.missing',
  'interact', 'talk', 'group.clear', 'bell.echo', 'boss.phase', 'bell.held', 'card.closed']);
// THE VOICE (12-24, src/v2/data/say.js): what the game says to the player is whole sentences in 합니다체 (「…니다.」, 「…세요.」, 「…까요?」, a cry 「…!」) and no dash stands for a verb
const polite = (t) => /(니다|세요|까요|시오)[.?!]?$|!$/.test(String(t).trim()) && !/ — /.test(t);
const STEP_ARITY = { say: [1, 1], banner: [2, 3], toast: [1, 2], prompt: [1, 1], give: [1, 2], take: [1, 2], setFlag: [1, 2], clearFlag: [1, 1], unlockExit: [1, 2], lockExit: [1, 3],
  wakeGroup: [1, 1], spawn: [2, 3], moveActor: [2, 3], moveHero: [1, 2], putActor: [2, 3], hideActor: [1, 2], showActor: [1, 2], camera: [1, 2], wait: [1, 1], sound: [1, 2], music: [1, 1], fx: [1, 2], objective: [1, 1],
  chronicle: [1, 1], candle: [1, 1], moon: [1, 1], ring: [1, 1], save: [0, 0], gotoArea: [1, 2], bellCross: [0, 1], lockInput: [1, 1], if: [2, 3], run: [1, 1], end: [1, 1], shop: [1, 1], letter: [1, 1], caller: [1, 1], callLevel: [1, P4 ? 2 : 1], playAs: [1, 1], ...(P4 ? { hold: [1, 1], heldBy: [1, 1], reliefTell: [1, 1] } : null) };

const width = (line) => { let w = 0; for (const ch of line) { const c = ch.codePointAt(0); w += (c >= 0x1100 && c <= 0x11ff) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xff60) ? 1 : 0.5; } return w; };
const MAX_LINES = 2, MAX_W = 30;
let pageCount = 0, widest = { w: 0, text: '' };
function checkPage(p, where) {
  const who = Array.isArray(p) ? p[0] : p && p.who, text = Array.isArray(p) ? p[1] : p && p.text, mood = Array.isArray(p) ? p[2] : p && p.mood;
  pageCount++;
  if (!PEOPLE[who]) err(`${where}: speaker "${who}" is not in PEOPLE`);
  if (typeof text !== 'string' || !text.trim()) { err(`${where}: empty page`); return; }
  const lines = text.split('\n');
  if (lines.length > MAX_LINES) err(`${where}: ${lines.length} lines on one page (max ${MAX_LINES}): ${JSON.stringify(text)}`);
  for (const l of lines) {
    const w = width(l);
    if (w > widest.w) widest = { w, text: l };
    if (w > MAX_W) err(`${where}: line is ${w} wide (max ${MAX_W}): ${l}`);
    if (l !== l.trim()) err(`${where}: line has leading or trailing space: ${JSON.stringify(l)}`);
  }
  if (mood && !(PEOPLE[who] && PEOPLE[who].moods && PEOPLE[who].moods[mood])) err(`${where}: mood "${mood}" is not defined for ${who}`);
  if (who === 'kael' && /^\(/.test(text) !== /\)$/.test(text)) err(`${where}: unbalanced inner-voice brackets: ${text}`);
}

// people
for (const [id, p] of Object.entries(PEOPLE)) {
  if (p.id !== id) err(`PEOPLE.${id}: id mismatch`);
  for (const k of ['name', 'title', 'voice']) if (typeof p[k] !== 'string') err(`PEOPLE.${id}: ${k} must be a string`);
  if (!Array.isArray(p.eras) || !p.eras.length || p.eras.some((e) => e !== 'now' && e !== 'past')) err(`PEOPLE.${id}: eras must list 'now' / 'past'`);
  if (p.model && !fs.existsSync(path.join(ROOT, 'assets/v2/char3d', p.model + '.glb')) && P2 && !['now', 'past'].some(() => Object.values(mod.makeStory(1).PEOPLE).some((q) => q.model === p.model))) owe('models (the finished bodies come in a later round; standins.js until then)', p.model); else if (p.model && !fs.existsSync(path.join(ROOT, 'assets/v2/char3d', p.model + '.glb'))) err(`PEOPLE.${id}: model assets/v2/char3d/${p.model}.glb is missing`);
  for (const f of [p.portrait, ...Object.values(p.moods || {})]) if (f && !fs.existsSync(path.join(ROOT, 'assets/v2/portraits', f + '.webp'))) err(`PEOPLE.${id}: portrait assets/v2/portraits/${f}.webp is missing`);
  if (id !== 'narrator' && id !== 'sign' && !p.voice) err(`PEOPLE.${id}: no voice note`);
}
const noBust = Object.values(PEOPLE).filter((p) => p.name && !p.portrait).map((p) => p.id);

// flags used
const flagSet = new Map(), flagRead = new Map(), itemGive = new Map(), itemTake = new Map(), itemRead = new Map();
const refs = { say: new Map(), run: new Map() };
const useCond = (list, who) => {
  for (const s of typeof list === 'string' ? [list] : list || []) {
    const body = s.replace(/^!/, '');
    const i = body.indexOf(':');
    if (i < 0) add(flagRead, body, who);
    else {
      const t = body.slice(0, i), k = body.slice(i + 1);
      if (t === 'has') { add(itemRead, k, who); if (!ITEMS[k]) err(`${who}: condition has:${k} — item unknown`); }
      else if (t === 'era') { if (k !== 'now' && k !== 'past') err(`${who}: era:${k}`); }
      else if (t === 'area') { if (!built(k) && !(TEXT.areas && TEXT.areas[k])) err(`${who}: area:${k} is neither built nor named in TEXT.areas`); }
      else if (t === 'can') { if (!['playAs', 'armour', ...(P4 ? ['playAs.bran'] : [])].includes(k)) err(`${who}: can:${k} - no host knows this word (storyhost.js cans)`); }
      else if (t === 'done') { if (!EVENTS.some((e) => e.id === k)) err(`${who}: done:${k} — no such sequence`); }
      else if (t === 'seen') { if (!DIALOGS[k]) err(`${who}: seen:${k} — no such dialogue`); }
      else err(`${who}: unknown condition "${s}"`);
    }
  }
};
function checkSteps(steps, who, ctx) {
  if (!Array.isArray(steps)) { err(`${who}: steps must be a list`); return; }
  steps.forEach((s, i) => {
    const w = `${who} step ${i + 1}`;
    if (!Array.isArray(s) || typeof s[0] !== 'string') { err(`${w}: a step is [verb, …]`); return; }
    const [op, a, b, c] = s;
    const ar = STEP_ARITY[op];
    if (!ar) { err(`${w}: unknown step "${op}"`); return; }
    if (s.length - 1 < ar[0] || s.length - 1 > ar[1]) err(`${w}: ${op} takes ${ar[0]}–${ar[1]} arguments, got ${s.length - 1}`);
    switch (op) {
      case 'say': if (typeof a === 'string') { if (!DIALOGS[a]) err(`${w}: dialogue "${a}" does not exist`); add(refs.say, a, who); } else if (Array.isArray(a)) a.forEach((p, j) => checkPage(p, `${w} page ${j + 1}`)); else err(`${w}: say needs a key or pages`); break;
      case 'banner': if (!BANNERS.has(a)) err(`${w}: banner kind "${a}"`); if (typeof b !== 'string' || width(b) > 20) err(`${w}: banner title missing or too long`); if (c != null && width(c) > 26) err(`${w}: banner sub too long`); break;
      case 'toast': if (typeof a !== 'string' || width(a) > 30) err(`${w}: toast text missing or wider than 30`); else if (!polite(a)) err(`${w}: the notice 「${a}」 is not a whole polite sentence`); if (b && !['item', 'info', 'warn'].includes(b)) err(`${w}: toast kind "${b}"`); break;
      case 'prompt': if (a != null && !(TEXT.prompts && TEXT.prompts[a])) err(`${w}: prompt "${a}" is not in TEXT.prompts`); if (a != null) ctx.prompts.add(a); break;
      case 'give': if (!ITEMS[a]) err(`${w}: item "${a}" unknown`); add(itemGive, a, who); break;
      case 'take': if (!ITEMS[a]) err(`${w}: item "${a}" unknown`); add(itemTake, a, who); break;
      case 'setFlag': add(flagSet, a, who); break;
      case 'clearFlag': add(flagSet, a, who + ' (clear)'); break;
      case 'unlockExit': case 'lockExit': {
        const area = op === 'unlockExit' ? b : c;
        if (isP2(who) && !(area ? world.areas[area]?.exits ?? [] : [...hooks.exits.keys()].map((id) => ({ id }))).some((e) => e.id === a)) { owe(area ?? '?', `exit ${a}`); break; }
        if (!area) { if (!hooks.exits.has(a) && !ctx.waiting) err(`${w}: exit "${a}" is in no built area`); }
        else if (built(area)) { if (!(world.areas[area].exits || []).some((e) => e.id === a)) err(`${w}: area ${area} has no exit "${a}"`); }
        else if (!ctx.waiting) warn(`${w}: area ${area} is not built`);
        break;
      }
      case 'moveHero': case 'putActor': case 'moveActor': {   // PIECE 2: a named mark must be a spawn, a hot spot or a person of some area
        if (!isP2(who)) break; const mark = op === 'moveHero' ? a : b, face = (op === 'moveHero' ? b : c)?.face;
        for (const q of [mark, face, op === 'moveHero' ? null : a]) if (typeof q === 'string' && q !== 'hero' && !Object.values(world.areas).some((A) => A.spawns?.[q] || (A.interact ?? []).some((t) => t.id === q) || (A.actors ?? []).some((t) => t.id === q))) owe('marks and people', `${q} (${who})`);
        break;
      }
      case 'wakeGroup': if (!hooks.groups.has(a) && isP2(who)) { owe('groups', a); break; } if (!hooks.groups.has(a) && !ctx.waiting) err(`${w}: enemy group "${a}" is in no built area`); break;
      case 'hideActor': case 'showActor':
        if (b && built(b)) { if (!hooks.actors.has(b + '/' + a)) ctx.needActors.add(b + '/' + a); }
        else if (!b) err(`${w}: ${op} needs the area id (the sequence may run in another area)`);
        break;
      case 'camera': if (a != null && !(TEXT.shots && TEXT.shots[a])) err(`${w}: camera shot "${a}" is not in TEXT.shots`); break;
      case 'music': if (!(TEXT.music && TEXT.music[a]) && !hooks.music.has(a)) err(`${w}: music "${a}" is neither an area music id nor in TEXT.music`); break;
      case 'objective': if (a != null && !OBJECTIVES[a]) err(`${w}: objective "${a}" unknown`); if (a != null) ctx.objectives.add(a); break;
      case 'chronicle': if (!CHRONICLE[a]) err(`${w}: chronicle "${a}" unknown`); ctx.chron.add(a); break;
      case 'shop': if (!SHOP[a]) err(`${w}: shop "${a}" is not in SHOP`); break;
      case 'letter': if (!LETTERS.some((l) => l.id === a)) err(`${w}: letter "${a}" is not in LETTERS`); add(refs.letter ??= new Map(), a, who); break;
      case 'save': if (!(ctx.top && i === steps.length - 1)) err(`${w}: save must be the last step of a sequence`); break;
      case 'gotoArea': if (isP2(who) && !(built(a) && (!b || world.areas[a].spawns[b]))) { owe(a, `spawn ${b ?? 'default'}`); break; } if (!built(a) && !ctx.waiting) err(`${w}: area "${a}" is not built (mark the sequence waiting)`); if (built(a) && b && !world.areas[a].spawns[b]) err(`${w}: area ${a} has no spawn "${b}"`); break;
      case 'if': useCond(a, who); checkSteps(b, who + ' if', { ...ctx, top: false }); if (c) checkSteps(c, who + ' else', { ...ctx, top: false }); break;
      case 'run': if (!EVENTS.some((e) => e.id === a)) err(`${w}: run "${a}" — no such sequence`); add(refs.run, a, who); break;
      default: break;
    }
  });
}
const ctx0 = () => ({ prompts: new Set(), objectives: new Set(), chron: new Set(), needActors: new Set(), waiting: false, top: true });
const used = ctx0();

// dialogues
let variantCount = 0;
for (const [key, vs] of Object.entries(DIALOGS)) {
  if (!Array.isArray(vs) || !vs.length) { err(`DIALOGS['${key}']: must be a non-empty list of variants`); continue; }
  vs.forEach((v, i) => {
    const who = `${key}#${i}`;
    variantCount++;
    useCond(v.if, key); useCond(v.ifAny, key);
    if (!Array.isArray(v.pages) || !v.pages.length) err(`${who}: no pages`);
    (v.pages || []).forEach((p, j) => checkPage(p, `${who} page ${j + 1}`));
    if (v.choice) {
      const o = v.choice.options;
      if (!Array.isArray(o) || o.length !== 2) err(`${who}: a choice has exactly two options`);
      (o || []).forEach((op, k) => {
        if (typeof op.label !== 'string' || !op.label || width(op.label) > 8) err(`${who}: choice label ${k + 1} missing or wider than 8`);
        if (op.icon != null && !ICONS.has(op.icon) && isP2(who)) owe('src/v2/ui/icons.js', op.icon); else if (op.icon != null && !ICONS.has(op.icon)) err(`${who}: choice ${k + 1} icon "${op.icon}" is not drawn in src/v2/ui/icons.js`);   // SCREENS: the choice card's picture and its one line
        if (op.line != null && (typeof op.line !== 'string' || op.line.includes('\n') || width(op.line) > 18)) err(`${who}: choice ${k + 1} line must be one line, at most 18 wide`);
        (op.pages || []).forEach((p, j) => checkPage(p, `${who} option ${k + 1} page ${j + 1}`));
        if (op.then) checkSteps(op.then, key, { ...used, top: false });
      });
    }
    if (v.then) checkSteps(v.then, key, { ...used, top: false });
    const last = i === vs.length - 1;
    if (!last && !v.if && !v.ifAny && !v.once) err(`${who}: an unconditional variant hides the ones after it`);
  });
  const lastV = vs[vs.length - 1];
  if (lastV.if || lastV.ifAny || lastV.once) warn(`DIALOGS['${key}']: no default variant (the last one is conditional)`);
}

// events
const evById = new Map();
const minuteSet = new Set(MINUTES.map((m) => m.m));
const waitingList = [];
for (const ev of EVENTS) {
  const who = ev.id || '(no id)';
  if (!ev.id || !/^ev[46]?_[a-z0-9_]+$/.test(ev.id)) err(`event id "${ev.id}" must look like ev_name`);
  if (evById.has(ev.id)) err(`event id ${ev.id} is used twice`);
  evById.set(ev.id, ev);
  if (ev.on && !ENGINE_EVENTS.has(ev.on) && !ev.on.startsWith('play.')) err(`${who}: "${ev.on}" is not an engine event (ENGINE_API section 6 / DATA_FORMAT section 6)`);
  if (!ev.minute || !(minuteSet.has(ev.minute) || ev.minute === 'any' || /^\d+-\d+$/.test(ev.minute))) err(`${who}: minute "${ev.minute}"`);
  useCond(ev.if, who); useCond(ev.ifAny, who);
  const ctx = { ...used, waiting: !!ev.waiting, top: true };
  checkSteps(ev.steps, who, ctx);
  if (ev.waiting) waitingList.push(ev);
  // the hook the sequence listens to must exist in a built area (unless it waits for one)
  const m = ev.match || {};
  const need = (ok, what) => { if (ok) return; if (ev.waiting) return; if (isP2(who)) { owe((ev.if ?? []).map((c) => /^era:/.test(c) ? c.slice(4) : /^area:/.test(c) ? c.slice(5) : '').filter(Boolean)[0] ?? 'some area', what.replace(/^no (built area has an?|interact|actor)/, '').trim()); return; } err(`${who}: ${what}`); };
  if (ev.on === 'trigger') need(m.event ? hooks.trigger.has(m.event) : m.id && [...hooks.trigger.values()].flat().some((t) => t.id === m.id), `no built area has a trigger with event "${m.event || m.id}"`);
  if (ev.on === 'interact') {
    const list = hooks.interact.get(m.event) || [];
    need(list.length > 0, `no built area has an interact with event "${m.event}"`);
    for (const k of Object.keys(m)) if (k.startsWith('data.')) need(list.some((t) => t.data && t.data[k.slice(5)] === m[k]), `no interact "${m.event}" carries ${k} = ${m[k]}`);
    if (m.id) need(list.some((t) => t.id === m.id), `no interact "${m.event}" has id ${m.id}`);
  }
  if (ev.on === 'exit' || ev.on === 'exit.locked' || ev.on === 'exit.missing') {
    need(hooks.exits.has(m.id), `no built area has an exit "${m.id}"`);
    if (ev.on === 'exit.missing' && hooks.exits.has(m.id) && hooks.exits.get(m.id).every((e) => built(e.to))) warn(`${who}: exit ${m.id} leads to a built area now — the bridge is no longer needed`);
  }
  if (ev.on === 'group.clear') need(hooks.groups.has(m.group), `no built area has an enemy group "${m.group}"`);
  if (ev.on === 'area.enter' && m.area) need(built(m.area), `area "${m.area}" is not built`);
  if (ev.on === 'talk') need(hooks.talk.has(m.talk), `no actor carries talk key "${m.talk}"`);
  if (ev.waiting && !ev.waiting.startsWith('hook:') && built(ev.waiting)) warn(`${who}: waits for ${ev.waiting}, which is built now — check its hooks and remove "waiting"`);
}
for (const ev of EVENTS) if (!ev.on && !refs.run.has(ev.id)) err(`${ev.id}: has no "on" and nothing runs it (unreachable)`);

// items, objectives, chronicle, text
for (const [id, it] of Object.entries(ITEMS)) {
  if (it.id !== id) err(`ITEMS.${id}: id mismatch`);
  if (!KINDS.has(it.kind)) err(`ITEMS.${id}: kind "${it.kind}"`);
  if (!it.name || width(it.name) > 10) err(`ITEMS.${id}: name missing or wider than 10`);
  if (!it.desc || it.desc.includes('\n') || width(it.desc) > 40) err(`ITEMS.${id}: desc must be one line, at most 40 wide`);
  if (!itemGive.has(id)) err(`ITEMS.${id}: nothing gives it`);
  if (!ICONS.has(it.icon) && P2 && !mod.makeStory(1).ITEMS[id]) owe('src/v2/ui/icons.js', it.icon); else if (!ICONS.has(it.icon)) err(`ITEMS.${id}: icon "${it.icon}" is not drawn in src/v2/ui/icons.js`);   // SCREENS: the bag and the item card
  if (it.gone != null && (typeof it.gone !== 'string' || width(it.gone) > 24 || !polite(it.gone))) err(`ITEMS.${id}: gone must be one whole polite sentence (at most 24 wide)`);
  if (it.gone != null && !itemTake.has(id)) err(`ITEMS.${id}: gone is set but nothing takes the item`);
}
for (const [id, list] of itemTake) if (!itemGive.has(id)) err(`item ${id} is taken by ${list[0]} but never given`);
for (const [id, list] of itemRead) if (!itemGive.has(id)) err(`item ${id} is tested by ${list[0]} but never given`);
for (const [id, o] of Object.entries(OBJECTIVES)) {
  if (o.id !== id) err(`OBJECTIVES.${id}: id mismatch`);
  if (!o.text || width(o.text) > 16) err(`OBJECTIVES.${id}: text missing or wider than 16 (${width(o.text || '')})`);
  if (!used.objectives.has(id)) err(`OBJECTIVES.${id}: no sequence sets it`);
}
for (const [id, c] of Object.entries(CHRONICLE)) {
  if (c.id !== id) err(`CHRONICLE.${id}: id mismatch`);
  if (c.kind !== 'line' && c.kind !== 'blank') err(`CHRONICLE.${id}: kind`);
  if (!c.title || width(c.title) > 14) err(`CHRONICLE.${id}: title missing or wider than 14`);
  if (!c.body) err(`CHRONICLE.${id}: body missing`);
  useCond(c.unlock, 'chronicle:' + id); useCond(c.show, 'chronicle:' + id);
  const open = (c.unlock || []).includes('never');
  if (c.kind === 'blank' && !open && !(c.past && c.now)) err(`CHRONICLE.${id}: a filled blank needs past and now`);
  if (!open && !used.chron.has(id)) err(`CHRONICLE.${id}: no sequence writes it`);
  for (const t of [c.body, c.past, c.now]) if (t && width(t) > 90) err(`CHRONICLE.${id}: text wider than 90`);
  // SCREENS (DATA_FORMAT 8): a written line names its page; a blank of this piece names its deed, the two titles joined across the fold, and where the deed is done
  if (c.kind === 'line' && c.era !== 'now' && c.era !== 'past') err(`CHRONICLE.${id}: a line needs era 'now' | 'past' (the page it stands on)`);
  if (c.kind === 'blank' && !open) {
    if (!Array.isArray(c.did) || !c.did.length) err(`CHRONICLE.${id}: a blank of this piece needs did (the conditions of the deed)`); else useCond(c.did, 'chronicle:' + id);
    for (const k of ['pastTitle', 'nowTitle']) if (!c[k] || width(c[k]) > 14) err(`CHRONICLE.${id}: ${k} missing or wider than 14`);
    const pl = c.place;
    if (!pl || !pl.at || width(pl.at) > 14 || (!built(pl.area) && !(P2 && TEXT.areas[pl.area]))) err(`CHRONICLE.${id}: place needs { area (a built area), at (at most 14 wide), if }`); else { useCond(pl.if, 'chronicle:' + id); if ((world.areas[pl.area]?.era ?? 'past') !== 'past') err(`CHRONICLE.${id}: place.area is not a 1697 area (a deed is done that night)`); }
    for (const t of [c.past, c.now]) if (!/^(그 밤|오늘 밤) — /.test(t || '')) err(`CHRONICLE.${id}: past / now begin with 「그 밤 — 」 / 「오늘 밤 — 」 (the book strips it)`);
  }
}
// SCREENS: shops (DATA_FORMAT 7b)
const SHOP_USE = new Set(['draught', 'reso', 'guide']);
for (const [id, sh] of Object.entries(SHOP)) {
  if (sh.id !== id) err(`SHOP.${id}: id mismatch`);
  if (!PEOPLE[sh.keeper]) err(`SHOP.${id}: keeper "${sh.keeper}" is not in PEOPLE`);
  if (!sh.title || width(sh.title) > 12) err(`SHOP.${id}: title missing or wider than 12`);
  for (const k of ['now', 'past']) { const t = sh.line && sh.line[k]; if (!t) err(`SHOP.${id}: line.${k} missing`); else t.split('\n').forEach((ln) => { if (width(ln) > MAX_W) err(`SHOP.${id}: line.${k} has a line wider than ${MAX_W}`); }); if (t && t.split('\n').length > MAX_LINES) err(`SHOP.${id}: line.${k} has more than ${MAX_LINES} lines`); }
  for (const k of ['bought', 'poor', 'full', 'none']) if (!sh.say || !sh.say[k] || width(sh.say[k]) > MAX_W) err(`SHOP.${id}: say.${k} missing or wider than ${MAX_W}`);
  if (!Array.isArray(sh.goods) || !sh.goods.length) err(`SHOP.${id}: no goods`);
  const seenG = new Set();
  for (const g of sh.goods || []) {
    if (!g.id || seenG.has(g.id)) err(`SHOP.${id}: good id "${g.id}" missing or used twice`); seenG.add(g.id);
    if (!g.name || width(g.name) > 10) err(`SHOP.${id}.${g.id}: name missing or wider than 10`);
    if (!g.line || g.line.includes('\n') || width(g.line) > 40) err(`SHOP.${id}.${g.id}: line must be one line, at most 40 wide (${width(g.line || '')})`);
    if (!Number.isInteger(g.price) || g.price < 1 || g.price > 999) err(`SHOP.${id}.${g.id}: price must be a whole number of silver`);
    if (!Number.isInteger(g.limit) || g.limit < 0) err(`SHOP.${id}.${g.id}: limit must be 0 (none) or more`);
    if (!ICONS.has(g.icon)) err(`SHOP.${id}.${g.id}: icon "${g.icon}" is not drawn in src/v2/ui/icons.js`);
    if (!SHOP_USE.has(g.use)) err(`SHOP.${id}.${g.id}: use "${g.use}" (the scene knows ${[...SHOP_USE].join(' ')})`);
  }
  if (!EVENTS.some((e) => (e.steps || []).some((st) => st[0] === 'shop' && st[1] === id))) err(`SHOP.${id}: no sequence opens it`);
}
for (const k of ['close', 'pause', 'chronicle', 'bag', 'shop', 'choice', 'guide', 'map', 'letters']) if (!(TEXT.screens && TEXT.screens[k])) err(`TEXT.screens.${k} missing (the screens' own words)`);
{ // the map of the valley and the bell letters (src/v2/data/map.js)
  const MP = MAP, pl = new Map((MP?.places ?? []).map((p) => [p.id, p])), conds = (l, who) => { for (const c of l ?? []) useCond([c], who); };
  if (!MP) err('MAP missing');
  for (const p of MP?.places ?? []) { if (!p.name || !Number.isFinite(p.x) || !Number.isFinite(p.y)) err(`MAP.${p.id}: name or point missing`); conds(p.open, `MAP.${p.id}`); conds(p.seen?.now, `MAP.${p.id}`); conds(p.seen?.past, `MAP.${p.id}`); if (!p.far && !p.seen) err(`MAP.${p.id}: seen missing`); }
  for (const [a, p] of Object.entries(MP?.areas ?? {})) if (!pl.has(p)) err(`MAP.areas.${a}: no place "${p}"`);
  for (const r of MP?.roads ?? []) for (const e of r) if (!pl.has(e)) err(`MAP.roads: no place "${e}"`);
  for (const b of MP?.bells ?? []) { if (!pl.has(b.place)) err(`MAP.bells.${b.id}: no place "${b.place}"`); conds(b.awake, `MAP.bells.${b.id}`); conds(b.post, `MAP.bells.${b.id}`); for (const e of ['now', 'past']) { conds(b.reach?.[e], `MAP.bells.${b.id}`); const at = (b.area ?? b.place) + '_' + e, A = world.areas?.[at]; if (A && !A.spawns[b.spawn] && P2 && P2_AREAS.includes(at)) owe(at, `spawn ${b.spawn} (map bell ${b.id})`); else if (A && !A.spawns[b.spawn]) err(`MAP.bells.${b.id}: area ${at} has no spawn "${b.spawn}"`); } }
  for (const o of Object.keys(OBJECTIVES)) if (o !== 'r1_end' && !MP?.goals?.[o]) err(`MAP.goals: objective "${o}" has no place`);
  for (const [o, g] of Object.entries(MP?.goals ?? {})) { if (!OBJECTIVES[o]) err(`MAP.goals.${o}: no such objective`); if (!pl.has(g[0]) || !['now', 'past'].includes(g[1]) || (g[2] && !(MP.bells ?? []).some((b) => b.id === g[2]))) err(`MAP.goals.${o}: ${JSON.stringify(g)}`); }
  for (const l of LETTERS) if (!refs.letter?.has(l.id)) err(`LETTERS.${l.id}: no line gives it`);
}
for (const [id, p] of Object.entries(TEXT.prompts || {})) {
  if (p.action != null && !ACTIONS.has(p.action)) err(`TEXT.prompts.${id}: action "${p.action}" is not a pad action`);
  if (!p.tip || width(p.tip) > 34) err(`TEXT.prompts.${id}: tip missing or wider than 34 (${width(p.tip || '')})`); else if (!polite(p.tip)) err(`TEXT.prompts.${id}: the lesson 「${p.tip}」 is not a whole polite sentence`);
  if (P2 && p.action && width(p.label) === 6.5) note(`TEXT.prompts.${id}: the label 「${p.label}」 is 6.5 wide (the button panel was made for 6): look at it on the narrow screen`);
  else if (p.action && (!p.label || width(p.label) > 6)) err(`TEXT.prompts.${id}: label missing or wider than 6`);
  if (!used.prompts.has(id) && id !== 'burst') err(`TEXT.prompts.${id}: no sequence shows it`);
}
{
  const chapterTitles = new Map(Object.values(TEXT.chapters || {}).map((c) => [c.title, c.sub])), areaTitles = new Map(P2_AREAS.map((a) => [TEXT.areas[a]?.name, TEXT.areas]));
  const seenCh = new Set();
  const scan = (steps) => { for (const st of steps || []) { if (st[0] === 'banner' && (st[1] === 'area' || st[1] === 'clear')) { seenCh.add(st[2]); if (areaTitles.has(st[2])) { if (!P2_AREAS.some((a) => TEXT.areas[a].name === st[2] && TEXT.areas[a].sub === st[3])) err(`banner "${st[2]}": sub differs from TEXT.areas`); } else if (!chapterTitles.has(st[2])) err(`banner "${st[2]}" is not in TEXT.chapters`); else if (chapterTitles.get(st[2]) !== st[3]) err(`banner "${st[2]}": sub differs from TEXT.chapters`); } if (st[0] === 'if') { scan(st[2]); scan(st[3]); } } };
  for (const ev of EVENTS) scan(ev.steps);
  for (const t of chapterTitles.keys()) if (!seenCh.has(t)) err(`TEXT.chapters "${t}" is shown by no sequence`);
  for (const ev of EVENTS) for (const st of ev.steps || []) if (st[0] === 'banner' && st[1] === 'dead' && (st[2] !== TEXT.death.title || st[3] !== TEXT.death.sub)) err(`${ev.id}: dead banner differs from TEXT.death`);
}
const BUTTONS = ['공격', '점프', '구르기', '등불', '걸기', '종', '필살기', '다음 적', ...(P4 ? ['방패', '막기', '교대', '불씨통'] : [])];   // (교대 = the call beside a kneeling knight, 불씨통 = the held 공격 in the chain: ui/pad.js)
for (const [id, p] of Object.entries(TEXT.first || {})) if ((p.action !== null && (!ACTIONS.has(p.action) || !BUTTONS.includes(p.label))) || !p.label || width(p.label) > 6 || width(p.tip || '') > 48 || !polite(p.tip || '') || id.length > 11) err(`TEXT.first.${id}: an action and a button of the pad (or nothing to press and the name of the thing), one or two whole sentences of at most 48 are wanted`);   // (told once, at the first use: storyhost.js firstUse)
for (const [id, p] of Object.entries(TEXT.prompts || {})) for (const m of (p.tip || '').matchAll(/「([^」]+)」/g)) if (!BUTTONS.includes(m[1])) err(`TEXT.prompts.${id}: 「${m[1]}」 is not a button name (${BUTTONS.join(' ')})`);

// years and names written one way
const YEAR_OK = new Set(['1797', '1697']);
const allText = [];
const walk = (v, where) => { if (typeof v === 'string') allText.push([where, v]); else if (Array.isArray(v)) v.forEach((x, i) => walk(x, where + '[' + i + ']')); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], where + '.' + k); };
walk({ DIALOGS, EVENTS, ITEMS, OBJECTIVES, CHRONICLE, TEXT: { ...TEXT, shots: null, music: null }, PEOPLE, SHOP, MAP, LETTERS }, 'STORY');
for (const [where, t] of allText) {
  for (const m of t.matchAll(/\d{4}/g)) if (!YEAR_OK.has(m[0])) err(`${where}: year ${m[0]} (only 1797 = 오늘 밤 and 1697 = 그 밤 are used)`);
  if (/1797[^·\n]{0,6}그 밤|1697[^·\n]{0,6}오늘 밤/.test(t)) err(`${where}: year and night do not match: ${t}`);
  for (const bad of ['에쉬빌', '애슈빌', '발크라인', '벨크레인', '알버토', '에드먼트', '에드문드', '엘리재', '롯테', '하드원', '비길리아', '납골탑', '밴쉬', '벤시']) if (t.includes(bad)) err(`${where}: "${bad}" — a name is written another way elsewhere`);
  if (/[월화수목금토일]요일|\d+월\s*\d+일/.test(t)) err(`${where}: a weekday or date — the canon fixes none for these nights: ${t}`);
  if (/ {2,}/.test(t) && !where.includes('shots')) err(`${where}: double space: ${JSON.stringify(t)}`);
}

// flags: declared, set, read
const flagUse = (name) => ({ set: [...new Set((flagSet.get(name) || []).map((s) => s.replace(' (clear)', '')))].sort(), read: [...new Set(flagRead.get(name) || [])].sort() });
for (const [flag, actors] of hooks.when) for (const a of actors) add(flagRead, flag, 'area:' + a);
for (const name of new Set([...flagSet.keys(), ...flagRead.keys()])) if (!FLAGS[name]) err(`flag "${name}" is used but not declared in FLAGS`);
if (argv.includes('--sync-flags')) {
  const lines = ['// Story flags: what each one means, who sets it, who reads it. Shape: docs/v2/DATA_FORMAT.md section 9.',
    '// `set` / `read` are recomputed by `node tools/v2/story_check.mjs --sync-flags` (ids of sequences, talk keys, area:<id>/<actor>, chronicle:<id>).',
    '// world: true = an area actor uses the flag in `when` (AREA_FORMAT section 4).', '// quiet: true = the flag only says where people stand and the sequence that sets it has already walked them there: the area the hero stands in is not built again for it (the next load builds from it).', '', 'export const FLAGS = {'];
  const q = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  for (const [name, f] of Object.entries(FLAGS)) {
    const u = flagUse(name);
    const extra = (f.world ? ' world: true,' : '') + (f.quiet ? ' quiet: true,' : '') + (f.reserved ? ' reserved: true,' : '');
    lines.push(`  ${name}: { means: ${q(f.means)},${extra}`, `    set: [${u.set.map(q).join(', ')}],`, `    read: [${u.read.map(q).join(', ')}] },`);
    f.set = u.set; f.read = u.read;
  }
  lines.push('};', '');
  fs.writeFileSync(path.join(DIR, 'flags.js'), lines.join('\n'));
  note('flags.js rewritten (--sync-flags)');
}
for (const [name, f] of Object.entries(FLAGS)) {
  const u = flagUse(name);
  if (!f.means) err(`FLAGS.${name}: no meaning`);
  if (f.reserved) { if (u.set.length) err(`FLAGS.${name}: reserved but set by ${u.set[0]}`); continue; }
  if (!u.set.length) err(`FLAGS.${name}: read but never set`);
  if (P2) {   // the declared lists of chapter 2 come from the sheet: a dialogue that sets a flag counts as the sequence that says it; readers may be the area, the rules, the screens
    if (!f.set?.some((q) => /^ev[46]_/.test(q))) continue;
    const by = [...new Set((flagSet.get(name) || []).filter((q) => !q.endsWith(' (clear)')).flatMap((k) => (refs.say.has(k) ? refs.say.get(k) : [k])))].sort();
    if (JSON.stringify(P4 ? by.filter((x) => !(x.startsWith('ev6_') && !name.startsWith('p4_'))) : by) !== JSON.stringify([...f.set].sort())) err(`FLAGS.${name}: set by ${by}, the table says ${f.set}`);
    if (!f.read?.length) err(`FLAGS.${name}: nothing reads it`);
    for (const r of f.read ?? []) if (/^ev[46]_/.test(r) && !u.read.includes(r) && !u.read.some((k) => (refs.say.get(k) ?? []).includes(r))) err(`FLAGS.${name}: the table says ${r} reads it, it does not`);
    if (hooks.when.has(name) && !f.world) err(`FLAGS.${name}: an area actor uses it in "when" - mark world: true`);
    continue;
  }
  if (!u.read.length) err(`FLAGS.${name}: set but never read (by a condition, a chronicle entry or an area actor)`);
  if (JSON.stringify(f.set || []) !== JSON.stringify(u.set) || JSON.stringify(f.read || []) !== JSON.stringify(u.read)) err(`FLAGS.${name}: set / read lists are stale — run with --sync-flags`);
  const worldUse = hooks.when.has(name);
  if (worldUse && !f.world) err(`FLAGS.${name}: an area actor uses it in "when" — mark world: true`);
}
for (const [flag, actors] of hooks.when) if (!FLAGS[flag]) err(`area actor ${actors[0]} appears "when: ${flag}" — no such flag`);

// talk keys of area actors ↔ dialogues; no orphan dialogue
for (const [key, list] of hooks.talk) if (!DIALOGS[key] && P2 && P2_AREAS.includes(list[0].area)) note(`${list[0].area}/${list[0].id} carries talk key "${key}": the sheet has no words for it - the game says its neutral line`); else if (!DIALOGS[key]) err(`actor ${list[0].area}/${list[0].id} carries talk key "${key}" — no such dialogue`);
const OLD_TALK = new Set(Object.keys(mod.makeStory(2).DIALOGS));
for (const key of Object.keys(DIALOGS)) if (!refs.say.has(key) && !hooks.talk.has(key)) if (P4 && !OLD_TALK.has(key)) owe('people', `carries talk key "${key}"`); else err(`DIALOGS['${key}']: orphan (no say step and no area actor uses it)`);
// people ↔ eras of the areas they stand in
for (const [key, list] of hooks.talk) for (const t of list) {
  if (P2 && P2_AREAS.includes(t.area) && !DIALOGS[key]) continue;
  const actor = hooks.actors.get(t.area + '/' + t.id)[0];
  const era = world.areas[t.area].era;
  const speakers = new Set((DIALOGS[key] || []).flatMap((v) => (v.pages || []).map((p) => p[0])));
  const owner = Object.values(PEOPLE).find((p) => (p.model === actor.model || P2 && P2_AREAS.includes(t.area) && p.id === t.id) && speakers.has(p.id));   // (chapter 2: stand-in models until the bodies are made - the id says who it is)
  if (!owner) warn(`actor ${t.area}/${t.id} (model ${actor.model}) never speaks in "${key}"`);
  else if (!owner.eras.includes(era)) err(`PEOPLE.${owner.id} stands in ${t.area} (${era}) but eras = ${owner.eras}`);
}
// hooks of the built world the story does not use
const usedTrig = new Set(EVENTS.filter((e) => e.on === 'trigger').map((e) => e.match && e.match.event));
const usedInter = new Set(EVENTS.filter((e) => e.on === 'interact').map((e) => e.match && e.match.event));
const unusedHooks = [...[...hooks.trigger.keys()].filter((k) => !usedTrig.has(k)).map((k) => 'trigger ' + k), ...[...hooks.interact.keys()].filter((k) => !usedInter.has(k)).map((k) => 'interact ' + k)];

// ───────────────────────── 4. fonts ─────────────────────────
const usedChars = new Set();
for (const f of files) for (const ch of codeOf[f]) if (ch.codePointAt(0) > 0x7e) usedChars.add(ch);
const syll = [...usedChars].filter((c) => c >= '가' && c <= '힣').sort();
const fontReport = { source: '', syllables: syll.length, missing: {}, other: [] };
let cmaps = null;
try {
  const py = `
import json, sys
from fontTools.ttLib import TTFont
out = {}
for f in sys.argv[1:]:
    try:
        out[f] = sorted(TTFont('assets/fonts/' + f).getBestCmap().keys())
    except Exception as e:
        out[f] = None
print(json.dumps(out))`;
  const fl = ['noto-sans-kr.woff2', 'hahmlet.woff2', 'bn-brush.woff2', 'noto-sans-kr-ext.woff2', 'hahmlet-ext.woff2'];
  const res = execFileSync('python3', ['-c', py, ...fl], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  cmaps = JSON.parse(res);
  fontReport.source = 'font files (fontTools cmap)';
} catch (e) { cmaps = null; }
const srcChars = new Set();
{
  const walkDir = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walkDir(p); else if (/\.(js|mjs|html|css|json)$/.test(e.name)) { const t = fs.readFileSync(p, 'utf8'); for (const ch of /\.m?js$/.test(e.name) ? stripComments(t) : t) if (ch.codePointAt(0) > 0x7e) srcChars.add(ch); } } };
  walkDir(path.join(ROOT, 'src'));
  if (fs.existsSync(path.join(ROOT, 'index.html'))) for (const ch of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) if (ch.codePointAt(0) > 0x7e) srcChars.add(ch);
}
const inSrc = (c) => srcChars.has(c);
fontReport.notInSrc = syll.filter((c) => !inSrc(c));
if (cmaps && cmaps['noto-sans-kr.woff2']) {
  for (const [f, label] of [['noto-sans-kr.woff2', 'body (Noto Sans KR, first frame)'], ['hahmlet.woff2', 'title (Hahmlet, first frame)'], ['bn-brush.woff2', 'brush (BN Brush, lazy)']]) {
    const have = new Set(cmaps[f] || []);
    fontReport.missing[label] = syll.filter((c) => !have.has(c.codePointAt(0)));
  }
  const ext = new Set([...(cmaps['noto-sans-kr.woff2'] || []), ...(cmaps['noto-sans-kr-ext.woff2'] || [])]);
  fontReport.notEvenExt = syll.filter((c) => !ext.has(c.codePointAt(0)));
  const core = new Set(cmaps['noto-sans-kr.woff2']);
  fontReport.other = [...usedChars].filter((c) => !(c >= '가' && c <= '힣') && !core.has(c.codePointAt(0))).sort();
} else {
  fontReport.source = 'characters already under src/ (fontTools not available)';
  fontReport.missing['under src/'] = fontReport.notInSrc;
  fontReport.other = [...usedChars].filter((c) => !(c >= '가' && c <= '힣') && !inSrc(c)).sort();
}
if (fontReport.notEvenExt && fontReport.notEvenExt.length) err(`syllables outside the extended font (KS X 1001): ${fontReport.notEvenExt.join('')} — reword`);
fs.writeFileSync(path.join(OUT, 'font_new_chars.txt'), [
  `source: ${fontReport.source}`, `distinct Hangul syllables in the staged story: ${syll.length}`, syll.join(''), '',
  ...Object.entries(fontReport.missing).map(([k, v]) => `not in ${k}: ${v.length}\n${v.join('')}\n`),
  `not yet under src/ (what build_fonts.py --check will report after the move): ${fontReport.notInSrc.length}`, fontReport.notInSrc.join(''), '',
  `other non-ASCII characters not in the body font: ${fontReport.other.length}`, fontReport.other.join(' '), ''].join('\n'));

// ───────────────────────── 5. play it ─────────────────────────
const twinOf = (id) => (world.areas[id] && world.areas[id].twin) || (id.endsWith('_now') ? id.slice(0, -4) + '_past' : id.endsWith('_past') ? id.slice(0, -5) + '_now' : id);
function play(route, policy, label, deferred) {
  const rec = [];             // transcript records
  const runWarn = [];
  const ended = new Set(), began = new Set(), flagsSeen = new Set(), itemsSeen = new Set(), variantsSeen = new Set(), dialogsSeen = new Set();
  let minute = null, curEv = null, choiceN = 0, st = null, area = null, endId = null, saves = 0, prompt = null, lastSave = null;
  // a scene that starts by itself when an area opens belongs to its own row of the minute table, wherever the route stands
  const evMinute = (id) => { const e = id && evById.get(id); return e && e.on === 'area.enter' && minuteSet.has(e.minute) ? e.minute : null; };
  const out = (kind, a, b) => { if (!curEv && (kind === 'unlock' || kind === 'actor' || kind === 'lock')) return; rec.push({ m: evMinute(curEv) || minute, kind, a, b, ev: curEv }); };
  const mk = () => createStory(S, {
    warn: (m) => runWarn.push(m),
    log: (m) => { const [w, id] = m.split(' '); if (w === 'begin') { began.add(id); curEv = id; } else { ended.add(id); curEv = null; } },
  });
  const talked = new Set();
  const later = [];           // deferred mode: callbacks wait here and are delivered one at a time, like a real screen
  let openDialogs = 0, maxLater = 0, midSaveOk = 0;
  const defer = (fn) => { if (deferred) { later.push(fn); if (later.length > maxLater) maxLater = later.length; } else fn(); };
  const api = {
    showDialog(d) {
      if (!d || typeof d.text !== 'string') throw new Error('bad dialog');
      if (openDialogs) runWarn.push('a second dialogue was opened while one is open: ' + d.text);
      openDialogs++;
      out('say', d.speaker || (d.who === 'sign' ? '(글)' : '(해설)'), d.text);
      if (d.portrait && !fs.existsSync(path.join(ROOT, 'assets/v2/portraits', d.portrait + '.webp'))) runWarn.push('portrait missing: ' + d.portrait);
      const k = d.choices ? policy[choiceN++ % policy.length] : -1;
      if (d.choices) out('choice', d.choices.join(' / '), d.choices[k]);
      defer(() => { openDialogs--; if (d.choices) d.onChoice(k); else d.onDone(); });
    },
    banner: (kind, title, sub) => out('banner', kind, title + (sub ? ' — ' + sub : '')),
    toast: (text, o) => out('toast', (o && o.kind) || 'info', text),
    prompt: (p) => { prompt = p; if (p) out('prompt', p.label, p.action); },
    lock: () => {},
    gotoArea: (id, spawn) => { out('goto', id, spawn || 'default'); defer(() => { area = id; st.story('area.enter', { area: id }, api); }); },
    bellCross: (o) => { const to = twinOf(area); out('cross', to, o && o.years ? 'years' : ''); defer(() => { area = to; st.story('area.enter', { area: to }, api); }); },
    sound: (n) => out('sound', n), fx: () => {}, music: (id) => out('music', id),
    wakeGroup: (g) => out('wake', g), spawn: () => {}, moveActor: (id, to, o, done) => defer(done), moveHero: (to, o, done) => defer(done), putActor: () => {}, hideActor: (id, a) => out('actor', 'hide', a + '/' + id), showActor: (id, a) => out('actor', 'show', a + '/' + id),
    camera: (shot, sec, done) => { if (shot) out('camera', shot, TEXT.shots[shot]); defer(done); }, wait: (s, done) => defer(done),
    unlockExit: (id, a) => out('unlock', a + '/' + id), lockExit: (id, k, a) => out('lock', a + '/' + id),
    objective: (text) => out('objective', text), chronicle: (e) => out('chronicle', e.title, e.kind === 'blank' ? e.past + ' → ' + e.now : e.body),
    candle: (n) => out('candle', n), moon: (n) => out('moon', n), ring: (n) => out('ring', n),
    onFlag: (n, v) => { if (v) flagsSeen.add(n); }, onItem: (id, c) => { if (c > 0) itemsSeen.add(id); },   // (no answer: the runner's own notice 「얻었다 — …」 goes into the script as before)
    shop: (id, done) => { out('shop', id, (SHOP[id] && SHOP[id].title) || ''); defer(done); },   // SCREENS: a keeper's goods - the screen is closed again at once
    save: (o) => { saves++; lastSave = JSON.stringify(o); out('save'); }, end: (id) => { endId = id; out('end', id); },
  };
  st = mk();
  for (const step of route) {
    const [k, a, b] = step;
    try {
      if (k === 'm') minute = a;
      else if (k === 'note') out('note', a);
      else if (k === 'ev') {
        if (a === 'area.enter' && b && b.area) area = b.area;
        // stage directions for the owner script, from the labels the world gives its hot spots
        const ar = world.areas[area];
        if (a === 'interact' && b && ar) { const it = (ar.interact || []).find((x) => x.id === b.id); if (it && it.label) out('note', `「${it.label}」 자리에서`); }
        if (a === 'exit.locked' && b && ar) { const ex = (ar.exits || []).find((x) => x.id === b.id); if (ex && ex.label) out('note', `「${ex.label}」${((w) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; if (c < 0 || c > 11171) return '로'; const j = c % 28; return j === 0 || j === 8 ? '로' : '으로'; })(ex.label)} 가는 문 앞`); }
        st.story(a, b, api);
      }
      else if (k === 'talk') {
        const first = (DIALOGS[a] || []).flatMap((v) => v.pages || []).map((pg) => pg[0]).find((w) => w !== 'kael' && w !== 'narrator' && w !== 'sign');
        if (first && PEOPLE[first]) { out('note', talked.has(a) ? `${PEOPLE[first].name}에게 다시 말을 건다` : `${PEOPLE[first].name}에게 말을 건다`); talked.add(a); }
        const before = rec.length; st.story('talk', { id: null, talk: a }, api); if (rec.length === before && DIALOGS[a]) runWarn.push(`talk ${a}: nothing was shown`); }
      else if (k === 'save') {
        const snap = JSON.stringify(st.save());
        const st2 = mk(); st2.load(JSON.parse(snap));
        if (JSON.stringify(st2.save()) !== snap) runWarn.push('save → load → save is not identical');
        st = st2;
      }
    } catch (e) { runWarn.push(`route step ${JSON.stringify(step)} threw: ${e.stack || e.message}`); }
    // deferred mode: the screen answers later. While a sequence waits, save() must give the state from before it began.
    if (deferred && later.length && st.busy) {
      const before = JSON.stringify(st.save()), was = st.running;
      const fn = later.shift(); try { fn(); } catch (e) { runWarn.push('deferred callback threw: ' + e.message); }
      if (st.busy && st.running === was) { if (JSON.stringify(st.save()) !== before) runWarn.push(`save() changed in the middle of ${st.running}`); else midSaveOk++; }
    }
    for (let guard = 0; later.length; guard++) {
      if (guard > 5000) { runWarn.push('deferred callbacks never end'); break; }
      const fn = later.shift(); try { fn(); } catch (e) { runWarn.push('deferred callback threw: ' + e.stack); }
    }
    if (st.busy) runWarn.push(`sequence ${st.running} is still waiting after route step ${JSON.stringify(step)}`);
  }
  // which dialogue variants were shown: replay marks from state.seen
  for (const k of Object.keys(st.state.seen)) { if (k.includes('#')) variantsSeen.add(k); else dialogsSeen.add(k); }
  return { rec, runWarn, ended, began, flagsSeen, itemsSeen, dialogsSeen, st, endId, saves, label, lastSave, maxLater, midSaveOk };
}

const A = play(ROUTE_A, [0], 'A');
const A2 = play(ROUTE_A, [0], 'A again');
const B = play(ROUTE_B, [1, 1, 0], 'B');   // the iron key · the wooden crate · then the statue
const AD = play(ROUTE_A, [0], 'A deferred', true);     // the same route with every dialogue, camera and area change answered later
const BD = play(ROUTE_B, [1, 1, 0], 'B deferred', true);
for (const r of [A, B, AD, BD]) {
  for (const w of r.runWarn) err(`play ${r.label}: ${w}`);
  const s = r.st.state;
  for (const f of ['fell', 'crossed', 'got_key', 'gate_open', 'carved_a', 'carved_b', 'bell_hung', 'ossuary_open', 'knells_hung', 'queen_sent', 'elise_found', 'keepers_promised', 'elise_home', 'bells_answered']) if (!s.flags[f]) err(`play ${r.label}: flag ${f} is not set at the end`);
  if (r.endId !== 'r1') err(`play ${r.label}: the end step was not reached`);
  if (s.objective !== 'r1_end') err(`play ${r.label}: last objective is ${s.objective}`);
  for (const id of ['bell_cracked', 'fourth_moon', 'graveyard_key', 'nameless_graves', 'road_bell', 'banshee', 'two_keepers']) if (!s.chronicle.includes(id)) err(`play ${r.label}: chronicle entry ${id} was not written`);
  for (const id of ['valkrein_knot', 'key_silver']) if (!(s.items[id] > 0)) err(`play ${r.label}: item ${id} is not in the bag at the end`);
  if (s.items.lotte_bread || s.items.road_bell || s.items.knell_bell || s.items.bell_shard) err(`play ${r.label}: a used-up item is still in the bag: ${JSON.stringify(s.items)}`);
  if (s.candles !== 5) err(`play ${r.label}: candles = ${s.candles} (3 + queen + bell = 5)`);
  if (s.area !== 'eshville_past' && s.area !== 'eshville_now') err(`play ${r.label}: ends in ${s.area}`);
}
const lineOf = (r) => `${r.m}|${r.kind}|${r.a}|${r.b}`;
if (A.rec.map(lineOf).join('\n') !== A2.rec.map(lineOf).join('\n')) err('play A is not deterministic (two runs differ)');
for (const [x, y] of [[A, AD], [B, BD]]) {
  const p = x.rec.map(lineOf), q = y.rec.map(lineOf);
  if (p.join('\n') !== q.join('\n')) { const i = p.findIndex((l, j) => l !== q[j]); err(`play ${y.label} differs from play ${x.label} at record ${i}: "${p[i]}" vs "${q[i]}"`); }
  if (y.maxLater > 1) err(`play ${y.label}: ${y.maxLater} callbacks were pending at once (a waiting step did not wait)`);
  if (!y.midSaveOk) err(`play ${y.label}: save() in the middle of a sequence was never exercised`);
}
// ───────────────────────── 5b. chapter 2 (docs/v2/PIECE2.md 8.1), walked ─────────────────────────
const X2 = { ended: new Set(), flags: new Set(), items: new Set(), dialogs: new Set() }, p2Lines = [];
const keepWalk = (w) => { for (const e of EVENTS) if (w.st.isDone(e.id)) X2.ended.add(e.id); for (const id of w.finished) X2.ended.add(id); for (const k of Object.keys(w.st.state.seen)) if (!k.includes('#')) X2.dialogs.add(k); for (const f of w.flagsSeen) X2.flags.add(f); for (const i of Object.keys(w.st.state.items)) X2.items.add(i); };
if (P2) {
  const base = { ...JSON.parse(A.lastSave), area: 'eshville_now', era: 'now' };
  const keep = keepWalk;
  const ALWAYS = ['p2_open', 'whip_left', 'whip_tempered', 'bridge_bell', 'gate_held', 'met_agnes', 'sera_convent', 'thorn_court', 'shutter_n', 'shutter_s', 'lantern_left', 'prop_stone', 'lantern_found', 'candles_lit', 'stilled_freed', 'mirrors_lit', 'elsebeth_knelt', 'elsebeth_sent', 'anchor_past', 'anchor_now', 'sera_joined', 'inn_night_1'];
  const check = (label, w, all) => {
    for (const m of w.warn) err(`${label}: ${m}`);
    if (!w.done) { err(`${label}: the end r2 is not reached (${w.area} / ${w.node}, objective ${w.st.state.objective})`); return; }
    const s = w.st.state, miss = ALWAYS.filter((f) => !s.flags[f] && (all || !/^whip_/.test(f))); if (miss.length) err(`${label}: flags not set at the end: ${miss}`);
    if (s.objective !== 'r2_end' && !(P4 && ['leave_inn', 'see_hadwin'].includes(s.objective))) err(`${label}: last objective ${s.objective}`);
    if (s.flags.pending_change) err(`${label}: pending_change is still set at the end`); if (s.flags.prop_wood) err(`${label}: prop_wood is still set`);
    for (const it of ['agnes_lantern', 'prayer_first']) if (!(s.items[it] > 0)) err(`${label}: ${it} is not in the bag`); if (s.items.road_bell) err(`${label}: the road bell is still in the bag`);
    if (s.caller !== 'sera' || s.callLv !== 3 || s.hero !== 'kael') err(`${label}: caller ${s.caller}, level ${s.callLv}, hero ${s.hero} at the end (sera, 3, kael)`);
    const g = w.st.growth(); if (Math.abs(g.resoMax - 4) > 1e-9 || g.temper !== (s.flags.whip_tempered ? 1.15 : 1)) err(`${label}: growth ${JSON.stringify(g)} (resonance 4, temper 1.15)`);
  };
  { // shape (a) without the section: the closed card alone opens chapter 4
    const said = [], st = createStory(S, { warn: (m) => err('card.closed: ' + m) }), api = { showDialog: (d) => { said.push(d.text); d.onDone(); }, moveHero: (a, b, d) => d(), moveActor: (a, b, c, d) => d(), putActor() {}, hideActor() {}, wait: (a, d) => d(), camera: (a, b, d) => d(), banner() {}, toast() {}, letter() {}, objective() {}, onFlag() {}, onItem() {}, save() {}, gotoArea() {}, bellCross() {}, prompt() {}, setDialog() {} };
    st.load(base); st.story('card.closed', { id: 'r2' }, api); if (st.isDone('ev4_open')) err('card.closed of another ending opens chapter 4'); st.story('card.closed', { id: 'r1' }, api); if (!st.isDone('ev4_open') || !st.isDone('ev4_open_card')) err('card.closed { r1 } does not open chapter 4'); else X2.ended.add('ev4_open_card');
    st.story('section.enter', { id: 'church' }, api); st.story('card.closed', { id: 'r1' }, api); if (said.length !== 5) err(`chapter 4 opens more than once (${said.length} pages, 5 expected)`);
  }
  for (const can of [{}, { playAs: true, armour: true }]) {
    const who = can.playAs ? 'Sera played' : 'Sera called', go = (label, r, all) => { const w = new Walk(S, createStory, base, 'eshville_now', 'church', { can, pick: () => r.pick ?? 0 }); try { w.run(r.steps); } catch (e) { err(`${who}, ${label}: ${e.message}`); if (argv.includes('--verbose')) console.log(w.log.join('\n')); } check(`${who}, ${label}`, w, all); keep(w); p2Lines.push(`${who} · ${label}: ${r.steps.length} actions, ${[...w.finished].filter((x) => x.startsWith('ev4_')).length} sequences, ${w.saves} saves, objectives ${[...new Set(w.objectives)].length}${w.done ? '' : ' - NOT AT THE END'}`); if (label === 'route A') fs.writeFileSync(path.join(OUT, `walk_${can.playAs ? 'played' : 'called'}.txt`), w.log.join('\n') + '\n'); return w; };
    for (const [label, r] of Object.entries(routes(can))) go(label, r, true);
    for (const [label, r] of Object.entries(strays(can))) go('off the route: ' + label, r, false);
    // the flag walk: from wherever a player has wandered, the end is still there
    const N = Number(argOf('--walks', '300')); let most = 0, sum = 0, bad = 0;
    for (let i = 1; i <= N; i++) { let w = null; try { w = wander(S, createStory, base, i % 3 ? 'eshville_now' : i % 2 ? 'graveyard_now' : 'ossuary_past', i % 3 ? 'church' : i % 2 ? 'field' : 'oss', can, i); } catch (e) { err(`${who}, wanderer ${i}: ${e.message}`); bad++; continue; } most = Math.max(most, w.steps); sum += w.steps; if (!w.done || w.warn.length) { bad++; if (bad < 6) err(`${who}, wanderer ${i}: ${w.warn[0] ?? `after ${w.steps} actions not at the end (${w.area} / ${w.node}, objective ${w.st.state.objective}); last: ${w.log.slice(-6).join(' | ')}`}`); } keep(w); }
    p2Lines.push(`${who} · flag walk: ${N - bad} of ${N} wanderers reach r2 (${Math.round(sum / N)} actions on average, ${most} at most)`);
  }
}
// ───────────────────────── 5c. chapter 5 (docs/v2/PIECE4.md 8.1), walked and searched (story_walk4.mjs): a way on from every state, one answer to every press ─────────────────────────
if (P4) { const R = walkAll(S, createStory, { grips: [true] }); for (const e of R.errors) err('chapter 5: ' + e); for (const l of R.lines) p2Lines.push('chapter 5 · ' + l); for (const w of R.walks) { keepWalk(w); for (const i of w.itemsSeen ?? []) X2.items.add(i); } for (const id of R.seen) X2.ended.add(id); }
// reach: every sequence, flag, item, dialogue is met in A or B
const endedAll = new Set([...A.ended, ...B.ended, ...X2.ended]), S2 = P4 ? mod.makeStory(2) : null, S2E = new Set(S2?.EVENTS.map((e) => e.id)), unwalked = [];
/** piece 4: something of chapter 5 that no walk plays yet is named in a list, it is no error (--strict: it is) */
const missed = (kind, id, text) => { const own = P4 && !(kind === 'sequence' ? S2E.has(id) : Object.prototype.hasOwnProperty.call(S2[kind], id)); if (own && !STRICT) unwalked.push(id); else err(text); };
// `safety: true` = a net for a broken or cut-off save; a normal play never reaches it (tools/v2/story_break.mjs plays it)
for (const ev of EVENTS) if (!ev.safety && !endedAll.has(ev.id) && ![...refs.run.keys()].includes(ev.id)) missed('sequence', ev.id, `${ev.id}: never finished in play A or B (unreachable sequence?)`);
for (const [id] of refs.run) { const done = A.st.isDone(id) || B.st.isDone(id) || X2.ended.has(id) || evById.get(id).once === false; if (!done) missed('sequence', id, `${id}: run target never finished`); }
for (const name of Object.keys(FLAGS)) if (!FLAGS[name].reserved && !A.flagsSeen.has(name) && !B.flagsSeen.has(name) && !X2.flags.has(name)) missed('FLAGS', name, `FLAGS.${name}: never set in play A or B`);
for (const id of Object.keys(ITEMS)) if (!A.itemsSeen.has(id) && !B.itemsSeen.has(id) && !X2.items.has(id)) missed('ITEMS', id, `ITEMS.${id}: never given in play A or B`);
const dlgSeen = new Set([...A.dialogsSeen, ...B.dialogsSeen, ...X2.dialogs]);
const BUBBLES = new Set(['bran.sun']);   // piece 4: said by the scene over a head in the fight, by no sequence (sheet 5.6)
for (const key of Object.keys(DIALOGS)) if (!dlgSeen.has(key) && !BUBBLES.has(key)) missed('DIALOGS', key, `DIALOGS['${key}']: never played in play A or B`);
// chronicle list of the UI
const chron = A.st.chronicleList();
if (chron.filter((c) => c.kind === 'blank' && !c.filled).length !== 5) err(`chronicle: ${chron.filter((c) => c.kind === 'blank' && !c.filled).length} blanks stay open at the end (GDD 9.1 says five)`);

// unknown names, missing api, load of rubbish — nothing may throw
{
  const w = [];
  const st = createStory(S, { warn: (m) => w.push(m) });
  try {
    for (const [k, a, b] of NOISE) { if (k === 'ev') st.story(a, b, {}); else st.talk(a, {}); }
    st.story('area.enter', { area: 'eshville_now' }, {});            // an api with nothing: every step is skipped with a warning
    st.story('trigger', { id: 'x', event: 'church.arrive' }, null);
    if (st.busy) err('runner blocks when the api is empty');
    st.load({ flags: 7, done: 'x', items: null, era: 'tomorrow' }); st.load(null); st.load(JSON.parse(A.lastSave));
    st.reset();
    const bad = createStory({ EVENTS: [{ id: 'ev_x', on: 'trigger', steps: [['fly', 1], ['say', 'nope'], ['run', 'nope'], ['give', 'nope']] }] }, { warn: (m) => w.push(m) });
    bad.story('trigger', {}, {});
    createStory(null, null).story('x');
  } catch (e) { err('runner threw on unknown input: ' + (e.stack || e.message)); }
  if (!w.length) err('unknown names were not reported through opts.warn');
  // no work when nothing listens: a hot event name must not allocate
  const st3 = createStory(S, {}); const d = ['L', 3, 'hero']; const api = {};
  for (let i = 0; i < 20000; i++) st3.story('play.step', d, api);
  const h0 = process.memoryUsage().heapUsed;
  for (let i = 0; i < 2000000; i++) st3.story('play.step', d, api);
  const grown = process.memoryUsage().heapUsed - h0;
  note(`2,000,000 unmatched events: heap ${grown >= 0 ? '+' : ''}${(grown / 1024).toFixed(0)} KB`);
  if (grown > 4 << 20) err(`unmatched events allocate (${(grown / 1048576).toFixed(1)} MB over 2,000,000 calls)`);
}

// ───────────────────────── 6. transcript and owner script ─────────────────────────
const HEAD = Object.fromEntries(MINUTES.map((m) => [m.m, m]));
const dash = (m) => m.replace('-', '–');
function transcript(r, title) {
  const L = [title, ''];
  let m = null;
  for (const x of r.rec) {
    if (x.m !== m) { m = x.m; const h = HEAD[m]; L.push('', `══ ${dash(m)}분 · ${h ? h.place : ''} ══`); }
    const t = (s) => String(s).replace(/\n/g, ' / ');
    switch (x.kind) {
      case 'note': L.push(`  (${x.a})`); break;
      case 'say': L.push(`  ${x.a}: ${t(x.b)}`); break;
      case 'choice': L.push(`  〔고르기〕 ${x.a}  →  ${x.b}`); break;
      case 'banner': L.push(`  〔띠 ${x.a}〕 ${x.b}`); break;
      case 'toast': L.push(`  〔알림〕 ${x.b}`); break;
      case 'prompt': L.push(`  〔단추 안내〕 ${x.a}`); break;
      case 'objective': L.push(`  〔목표〕 ${x.a || '(없음)'}`); break;
      case 'chronicle': L.push(`  〔연대기〕 ${x.a}: ${x.b}`); break;
      case 'shop': L.push(`  〔가게〕 ${x.b || x.a}`); break;
      case 'goto': L.push(`  → ${x.a} (${x.b})`); break;
      case 'cross': L.push(`  ⇄ 종을 울려 건넌다 → ${x.a}${x.b ? ' (백 년이 흐르는 3초)' : ''}`); break;
      case 'camera': L.push(`  〔카메라〕 ${x.a}`); break;
      case 'music': L.push(`  〔음악〕 ${x.a}`); break;
      case 'sound': L.push(`  〔소리〕 ${x.a === 'bell.toll' ? '종이 울린다' : x.a === 'bell.crack' ? '종에 금이 간다' : x.a}`); break;
      case 'unlock': L.push(`  〔열림〕 ${x.a}`); break;
      case 'actor': L.push(`  〔인물〕 ${x.a} ${x.b}`); break;
      case 'wake': L.push(`  〔적〕 ${x.a}`); break;
      case 'candle': L.push(x.a > 0 ? `  〔촛불〕 한 자루 더` : `  〔촛불〕 모두 다시 켠다`); break;
      case 'moon': L.push(`  〔달〕 ${x.a}칸 기운다`); break;
      case 'ring': L.push(`  〔지도〕 종소리 동그라미 +${x.a}`); break;
      case 'save': L.push('  〔저장〕'); break;
      case 'end': L.push(`  〔끝〕 ${x.a}`); break;
      default: break;
    }
  }
  return L.join('\n') + '\n';
}
fs.writeFileSync(path.join(OUT, 'transcript.txt'), transcript(A, '블러드 녹턴 3D 판 — 첫 출시 대본 (길 A: 설계대로. 종탑·납골당은 지어진 것으로 보고 사건을 넣었다)'));
fs.writeFileSync(path.join(OUT, 'transcript_bridge.txt'), transcript(B, '블러드 녹턴 3D 판 — 첫 출시 대본 (길 B: 지금 지어진 곳만. 빈 곳은 글로 잇는다. 고르기는 둘째 갈래)'));

// what each camera shot shows, for the owner script only (the game shows it, it is not text on the screen)
const SHOT_KO = {
  moon_bell: '카메라가 불타는 지붕에서 붉은 달과 종탑으로 천천히 오른다',
  bell_crack: '박쥐 떼가 한 덩어리로 종을 들이받는다. 밝은 금이 종을 가로지른다',
  fall: '발밑이 꺼지고, 카엘과 엘리제가 금에서 새는 빛 속으로 떨어진다. 산 위로 은빛 별똥 하나',
  wake_past: '촛불빛의 종탑 아래. 로테가 쓰러진 카엘을 내려다본다',
  table: '주막의 식탁. 수프 세 그릇과 빈 의자 하나, 맞은편에 에드문트',
  knot: '채찍 끝에 종 조각을 묶는 손',
  years: '같은 자리에서 백 년이 3초에 흐른다',
  banshee_song: '종 기둥 넷 뒤로 여왕이 떠오른다. 노래가 안개 속에 고리로 번진다',
  two_keepers: '종 줄을 사이에 두고 선 로테와 엘리제',
  ring_widen: '골짜기 지도로 물러난다. 종소리 동그라미가 한 겹 넓어지고 수녀원과 수문이 보인다',
};
function ownerScript() {
  const L = [];
  L.push('# 블러드 녹턴 3D 판 — 첫 출시 대본 (소유자용)', '',
    '이 글은 `node tools/v2/story_check.mjs` 가 실제 자료(`src/v2/data/`)를 처음부터 끝까지 돌려서 뽑은 것입니다. 손으로 따로 쓴 글이 아니므로 게임에 나오는 글과 한 글자도 다르지 않습니다.',
    '', '- **두 밤**: 1797년 = 오늘 밤, 1697년 = 그 밤.', '- **읽는 법**: 굵은 이름 = 말하는 사람, *기울인 글* = 해설·글씨, `〔 〕` = 화면에 뜨는 알림·목표·단추 안내, (괄호) = 장면 설명(게임에는 글로 나오지 않음).',
    '- 카엘의 괄호 대사는 혼잣말입니다.', '- 종탑 안과 배웅의 납골당은 아직 지어지지 않았습니다. 대본은 다 썼고, 지어지면 그대로 붙습니다.', '');
  L.push('## 고르는 곳 두 군데', '',
    '| 어디서 | 갈래 | 달라지는 것 |', '|---|---|---|',
    '| 26–33분, 그 밤의 대장간 — 열쇠를 무엇으로 벼릴까 | **은 열쇠** | 오늘 밤 손자 하드윈의 서랍에서 낡은 은 열쇠가 그대로 나온다 |',
    '| | **쇠 열쇠** | 서랍에서 녹슨 쇳덩이가 나온다(「쇠는 백 년을 못 버티오」). 그 밑에 하드윈 1세가 「혹시 몰라」 은으로 하나 더 벼려 둔 열쇠와 쪽지가 있다. 막히지 않고, 물건 「녹슨 쇳덩이」가 하나 더 남는다 |',
    '| 68–82분, 그 밤의 납골당 — 틈에 무엇을 밀어 둘까 | **석상** | 오늘 밤 석상이 백 년째 틈에 서 있어 딛고 건넌다 |',
    '| | **나무 상자** | 오늘 밤 틈에는 부스러기뿐이다. 카엘이 「돌이다」 하고 알아차리고, 그 밤으로 돌아가 다시 고르면 된다 |', '',
    '두 고르기 모두 「돌과 은은 남는다. 쇠는 녹슬고 나무는 삭는다」를 한 번씩 몸으로 겪게 하는 자리이고, 어느 쪽을 골라도 이야기는 막히지 않습니다.', '');
  let m = null;
  for (const x of A.rec) {
    if (x.m !== m) {
      m = x.m; const h = HEAD[m];
      L.push('', `## ${dash(m)}분 · ${h.place}`, '', `> 하는 일: ${h.does}  `, `> 새로 배우는 것: ${h.learn}`, '');
    }
    const t = (s) => String(s).replace(/\n/g, ' ');
    switch (x.kind) {
      case 'note': L.push('', `(${x.a})  `); break;
      case 'say': L.push(x.a.startsWith('(') ? `*${t(x.b)}*  ` : `**${x.a}** ${t(x.b)}  `); break;
      case 'choice': L.push(`〔고르기: ${x.a} — 이 대본은 「${x.b}」〕  `); break;
      case 'banner': L.push('', `〔큰 띠〕 **${x.b}**  `); break;
      case 'toast': L.push(`〔알림〕 ${x.b}  `); break;
      case 'objective': if (x.a) L.push(`〔목표〕 ${x.a}  `); break;
      case 'chronicle': L.push(`〔연대기〕 **${x.a}** — ${x.b}  `); break;
      case 'shop': L.push(`〔가게: ${x.b || x.a} — 물건과 은화 값은 src/v2/data/shop.js〕  `); break;
      case 'cross': L.push('', x.b ? '〔종을 울려 건넌다 — 백 년이 3초에 흐른다〕  ' : '〔종을 울려 건넌다〕  '); break;
      case 'goto': L.push('', `〔${(TEXT.areas[x.a] || {}).name || x.a} — ${x.a.endsWith('_past') ? TEXT.night.past : TEXT.night.now}〕  `); break;
      case 'candle': if (x.a > 0) L.push('〔촛불이 한 자루 늘었다〕  '); break;
      case 'moon': L.push('〔달이 한 칸 기운다〕  '); break;
      case 'camera': if (x.a && SHOT_KO[x.a]) L.push(`(장면: ${SHOT_KO[x.a]})  `); break;
      case 'sound': if (x.a === 'bell.toll') L.push('〔소리: 종이 울린다〕  '); else if (x.a === 'bell.crack') L.push('〔소리: 종에 금이 간다〕  '); break;
      case 'end': L.push('', '**— 첫 출시의 끝 —**', ''); break;
      default: break;
    }
  }
  L.push('', '## 덧붙임 1 — 사람과 말투', '', '| 사람 | 밤 | 말투 |', '|---|---|---|');
  for (const p of Object.values(PEOPLE)) if (p.name) L.push(`| ${p.name} (${p.title}) | ${p.eras.map((e) => (e === 'now' ? '오늘 밤' : '그 밤')).join(' · ')} | ${p.voice} |`);
  L.push('', '## 덧붙임 2 — 단추 안내 글 (터치 단추 이름: 공격 · 점프 · 구르기 · 등불(고리 곁에서는 걸기) · 종 · 다음 적)', '', '| 배우는 것 | 화면에 뜨는 글 |', '|---|---|');
  for (const [id, p] of Object.entries(TEXT.prompts)) L.push(`| ${p.label || id} | ${p.tip} |`);
  L.push('', '## 덧붙임 3 — 물건', '', '| 이름 | 한 줄 |', '|---|---|');
  for (const it of Object.values(ITEMS)) L.push(`| ${it.name} | ${it.desc} |`);
  L.push('', '## 덧붙임 4 — 연대기 (첫 출시가 끝났을 때)', '', '| 제목 | 적힌 글 | 그 밤에 한 일 → 오늘 밤에 달라진 것 |', '|---|---|---|');
  for (const c of chron) L.push(`| ${c.title}${c.kind === 'blank' && !c.filled ? ' (빈칸으로 남음)' : ''} | ${c.body} | ${c.filled && c.past ? c.past + ' → ' + c.now : c.kind === 'blank' ? '—' : ''} |`);
  L.push('', '## 덧붙임 5 — 목표 글 (구역 이름 아래 한 줄)', '', Object.values(OBJECTIVES).map((o) => o.text).join(' · '), '');
  L.push('## 덧붙임 6 — 쓰러졌을 때', '', `큰 띠 「${TEXT.death.title}」 — ${TEXT.death.sub}. 다시 일어설 때 처음 두 번만 한마디가 나옵니다 — 신부를 만나기 전에는 카엘의 혼잣말, 그 뒤로는 종지기나 신부의 말입니다(위 대본의 해당 자리 참고). 그 뒤로는 말없이 일어섭니다.`, '');
  return L.join('\n');
}
fs.writeFileSync(path.join(OUT, 'script_owner.md'), ownerScript());

if (P4) { const { refs } = await import('./chapter5_refs.mjs'), r = await refs(); for (const m of r.bad) err('places: ' + m); for (const m of r.notes) note('places: ' + m); }   // (verifier P3: the words of the places themselves)

// ───────────────────────── 7. report ─────────────────────────
const sayCount = A.rec.filter((x) => x.kind === 'say').length;
const report = {
  dir: path.relative(ROOT, DIR), files, people: Object.keys(PEOPLE).length, dialogues: Object.keys(DIALOGS).length, variants: variantCount, pages: pageCount,
  events: EVENTS.length, waiting: waitingList.map((e) => `${e.id} → ${e.waiting}`), bridges: EVENTS.filter((e) => e.bridge).map((e) => e.id),
  items: Object.keys(ITEMS).length, objectives: Object.keys(OBJECTIVES).length, chronicle: Object.keys(CHRONICLE).length, flags: Object.keys(FLAGS).length,
  widestLine: widest, playA: { pagesShown: sayCount, records: A.rec.length, saves: A.saves }, playB: { pagesShown: B.rec.filter((x) => x.kind === 'say').length },
  needActors: [...used.needActors], unusedWorldHooks: unusedHooks, noBust, fonts: { source: fontReport.source, syllables: syll.length, notInSrc: fontReport.notInSrc.length, missing: Object.fromEntries(Object.entries(fontReport.missing).map(([k, v]) => [k, v.length])), other: fontReport.other },
  errors, warnings, info,
};
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));

console.log(`story check — ${report.dir}`);
console.log(`  people ${report.people} · dialogue sets ${report.dialogues} (${report.variants} variants, ${report.pages} pages) · sequences ${report.events} (${report.waiting.length} waiting for areas, ${report.bridges.length} bridges)`);
console.log(`  items ${report.items} · objectives ${report.objectives} · chronicle ${report.chronicle} · flags ${report.flags}`);
console.log(`  page rule: ${MAX_LINES} lines × ${MAX_W}; widest line ${widest.w} — ${widest.text}`);
console.log(`  play A: ${sayCount} pages shown, ${A.ended.size} sequences finished · play B (bridges): ${report.playB.pagesShown} pages, ${B.ended.size} sequences`);
console.log(`  fonts [${fontReport.source}]: ${syll.length} distinct syllables; ${Object.entries(fontReport.missing).map(([k, v]) => `${v.length} not in ${k}`).join(' · ')}; ${fontReport.notInSrc.length} not yet under src/`);
if (fontReport.missing && Object.values(fontReport.missing)[0]) console.log(`    new for the body font: ${Object.values(fontReport.missing)[0].join('')}`);
if (fontReport.other.length) console.log(`    other characters not in the body font: ${fontReport.other.join(' ')}`);
if (used.needActors.size) console.log(`  actors the story shows / hides that the areas do not have yet: ${[...used.needActors].join(', ')}`);
if (unusedHooks.length) console.log(`  world hooks without a sequence (fine): ${unusedHooks.join(', ')}`);
if (noBust.length) console.log(`  speakers without a bust (name plate only): ${noBust.join(', ')}`);
for (const l of p2Lines) console.log('  ' + l);
if (P4) { if (unwalked.length) console.log(`  chapter 5, played by no walk yet (${unwalked.length}): ${unwalked.join(' ')}`); }
if (P2) { let n = 0; for (const v of owed.values()) n += v.size; console.log(`  the world owes ${n}${n ? ':' : ''}`); for (const [a, v] of [...owed].sort()) console.log(`    ${a}: ${[...v].join(' · ')}`); }
for (const m of info) console.log('  info: ' + m);
for (const m of warnings) console.log('  WARN: ' + m);
for (const m of errors) console.log('  ERROR: ' + m);
console.log(`  wrote ${OUT}/transcript.txt · transcript_bridge.txt · script_owner.md · font_new_chars.txt · report.json`);
console.log(errors.length ? `FAILED: ${errors.length} error(s), ${warnings.length} warning(s)` : `OK: 0 errors, ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
