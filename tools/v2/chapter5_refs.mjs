// ENGINE lane (piece 4), from a finding of the verifier (P3): what the places of chapter 5 say about the story, and what the story asks of the places. The walk in Node (story_walk4.mjs) goes over its own map and never
// reads a place's own `when`, `shutIf`, `event`, `group`: one misspelt word there shut the chapter and no proof saw it. story_check.mjs --piece 4 calls refs(); alone: node tools/v2/chapter5_refs.mjs (exit 1 on a fault)
import { pathToFileURL } from 'node:url';
import { loadPropsNode } from './world_node.mjs';

const PLACES = ['west_now', 'west_past', 'forge_now', 'forge_past'], NEAR = ['inn_now', 'eshville_now', 'eshville_past'];
const ALL = { p4_slab_over: true, p4_bran_joined: true, p4_seat_stone: true, p4_bran_free: true, p4_hall_thaw: true, p4_chain_cut: true, p4_corridor_out: true, p4_osvin_rung: true };
const OWED = new Set([]);   // what a later round of the build brings (no fault yet)
const LISTS = ['exits', 'interact', 'triggers', 'enemies', 'actors', 'changing', 'lightables', 'stands', 'breakables', 'stilled'], STAGE = /lean|plate|grate|flame|still|heat|mark|sun|hang|hook/i;
/** -> { bad: [text], notes: [text] } */
export async function refs() {
  loadPropsNode(); const { AREAS } = await import('../../src/v2/world/index.js'), { makeStory } = await import('../../src/v2/data/index.js'), ST = makeStory(4), raw = JSON.stringify(ST.EVENTS);
  const ids = new Set(ST.EVENTS.map((e) => e.id)), flags = new Set(raw.match(/p4_[a-z0-9_]+/g)), told = new Set(), bad = [], notes = [], groups = new Set(), lights = new Set(), events = new Set();
  const say = (L, m) => { if (!told.has(m)) { told.add(m); L.push(m); } }, group = (o, S) => { for (const m of JSON.stringify(o ?? null).matchAll(/"group":"([a-z0-9_]+)"/g)) S.add(m[1]); };
  const walk = (o, at, d = 0) => {
    if (o === null || d > 7 || ArrayBuffer.isView(o)) return;
    if (typeof o === 'string') { for (const m of o.matchAll(/done:([a-zA-Z0-9_]+)/g)) if (!ids.has(m[1])) say(bad, `${at}: "${o}" names a sequence the story does not have`); for (const m of o.matchAll(/\bp4_[a-z0-9_]+/g)) if (!flags.has(m[0]) && !flags.has(m[0].replace(/_(now|past)$/, ''))) say(bad, `${at}: the flag ${m[0]} is in no event of the story`); return; }
    if (typeof o === 'object') for (const k in o) if (k !== 'geo' && k !== 'mesh') walk(o[k], Array.isArray(o) ? at : at + '.' + k, d + 1);
  };
  for (const id of [...PLACES, ...NEAR]) for (const fl of [{}, ALL, { ...ALL, p4_gareth_sent: true, p4_hammer_home: true }]) {
    let a; try { a = await AREAS[id](fl); } catch (e) { if (PLACES.includes(id)) say(bad, `${id} cannot be built: ${e.message}`); continue; }
    for (const t of [...(a.triggers ?? []), ...(a.interact ?? [])]) if (t.event) { events.add(t.event); if (PLACES.includes(id) && !raw.includes(JSON.stringify(t.event)) && !/^(rest|bell\.ring|ring\.hook|shop\.rook)$/.test(t.event)) say(notes, `${id}: the event ${t.event} starts nothing in the story`); }
    if (!PLACES.includes(id)) continue; for (const e of a.enemies) groups.add(e.group); group(a.lightables, lights); for (const k of ['lightables', 'stilled', 'stands', 'breakables']) group(a[k], groups);
    for (const k of LISTS) walk(a[k], id + ' ' + k); for (const k in a.stage) if (STAGE.test(k)) walk(a.stage[k], `${id} stage.${k}`);
  }
  const rows = ST.EVENTS.filter((e) => /^ev6_/.test(e.id)), story = JSON.stringify(rows);
  for (const e of rows) { const j = JSON.stringify(e); for (const m of j.matchAll(/"group":"([a-z0-9_]+)"|\["wakeGroup","([a-z0-9_]+)"/g)) if (!groups.has(m[1] ?? m[2])) say(bad, `${e.id}: the group ${m[1] ?? m[2]} stands in no place`); const x = e.match?.event; if ((e.on === 'trigger' || e.on === 'interact') && x && !events.has(x)) say(OWED.has(x) ? notes : bad, `${e.id}: waits for ${x}, which no place has${OWED.has(x) ? ' yet' : ''}`); }
  for (const g of lights) if (g !== 'road_home' && !story.includes('"' + g + '"')) say(bad, `the light group ${g} is in no event of chapter 5`);
  return { bad, notes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const r = await refs(); for (const m of r.notes) console.log('note  ' + m); for (const m of r.bad) console.log('FAIL  ' + m); console.log(r.bad.length ? `FAIL: ${r.bad.length}` : 'ALL OK'); process.exit(r.bad.length ? 1 : 0); }
