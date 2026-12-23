// AUDIT (piece 2, round 5): saves the OWNER'S APP 1 wrote inside chapter 2, opened by this tree. (Saves of a finished chapter 1 = piece2_saves_check.mjs; a row cut in half = chapter4_states.mjs.)
//   node tools/v2/chapter4_saves.mjs [--sera 1 | --cut 1] [--only <text>] [--out <dir>]
//   node tools/v2/chapter4_saves.mjs --make <dir>/saves     takes one save a room out of a run of chapter4_beats.mjs on app 1's own tree (--root <its tree> --cut 1) -> tools/v2/fixtures/saves_p2/ob1_*.json
// For each save: it opens in one of the three places (in turn; every third one goes through a save code first), stands where it was left with the same goal and the same lights, throws nothing, and the story GOES ON:
// the next actions of the route are done until the next row has run.
import fs from 'node:fs';
import { openGame, argsOf } from './chapter4_page.mjs';
import { routes } from './story_walk2.mjs';
import { encodeSave, decodeSave } from '../../src/v2/game/saveslots.js';

const A = argsOf(process.argv.slice(2)), DIR = 'tools/v2/fixtures/saves_p2/', J = JSON.stringify;
/** one a room, tonight and in 1697: the row after which the save was written */
const ROOMS = { gorge_beyond: 'ev4_wall_now', court: 'ev4_hedge_open', cloister: 'ev4_cloister_clear', corridor_past: 'ev4_ward_clear', corridor: 'ev4_maid_refused', chapel_wind: 'ev4_blown', chapel_past: 'ev4_shutters_done', table_past: 'ev4_table_past', chapel_case: 'ev4_case_now', candles_4: 'ev4_candles_4', hall: 'ev4_stilled_enter', door: 'ev4_door_rest', bride_2: 'ev4_bride_count_2', anchor_past: 'ev4_anchor_past', home: 'ev4_home', bridge_past: 'ev4_bridge_mid', gate_past: 'ev4_gate_held' };
if (A.make) { const all = JSON.parse(fs.readFileSync(`${A.make}/../next.json`, 'utf8')); for (const [n, id] of Object.entries(ROOMS)) { const f = `${A.make}/${id}.json`; if (!fs.existsSync(f)) { console.log('no save after ' + id); continue; } const o = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(`${DIR}ob1_${n}.json`, J({ how: `app 1 (its own tree), after ${id}`, step: o.step, next: all[all.indexOf(id) + 1] ?? null, save: JSON.parse(o.save) }) + '\n'); console.log(`wrote ob1_${n}`); } process.exit(0); }
const SERA = A.sera ? true : A.cut ? false : /PLAY_SERA = true/.test(fs.readFileSync('src/v2/game/storyhost.js', 'utf8')), KEYS = ['bn.v2.save', 'bn.v2.save2', 'bn.v2.save3'];
const list = fs.readdirSync(DIR).filter((f) => f.startsWith('ob1_') && (!A.only || A.only === true || String(A.only).split(',').some((q) => f.includes(q)))), lines = []; let bad = 0; const ok = (c, m) => { if (!c) bad++; const t = `${c ? 'ok  ' : 'FAIL'} ${m}`; lines.push(t); console.log(t); };
if (!list.length) { console.log('FAIL no fixtures'); process.exit(1); }
const G = await openGame({ res: A.res ?? 0.3, extra: A.sera ? '&v2play=1' : A.cut ? '&v2play=0' : '' });
const steps = routes(SERA ? { playAs: true } : {})['route A'].steps, was = routes({})['route A'].steps;
let n = 0;
for (const f of list) {
  const o = JSON.parse(fs.readFileSync(DIR + f, 'utf8')), slot = n % 3, code = n % 3 === 2; n++; let save = J(o.save), t = f.slice(4, -5) + ` (place ${slot + 1}${code ? ', by code' : ''})`;
  try {
    if (code) { const r = await decodeSave(await encodeSave(o.save)); if (J(r.save) !== save) ok(false, t + ': the code changed the save'); save = J(r.save); }
    const e0 = G.errors.length; await G.boot(save, undefined, { key: KEYS[slot], slot }); let s = await G.settle(); const i = await G.ev(() => ({ lit: window.__c4.lit(), hero: window.__v2.scene.sim.kit?.id ?? 'kael', rows: window.__c4.rows.map((r) => r.id), slot: localStorage.getItem('bn.v2.slot') }));
    const lit0 = o.save.world?.lit ?? o.save.ch?.lit ?? null; ok(s.idle && s.area === o.save.area && (s.obj === o.save.story.objective || i.rows.length > 0), `${t}: ${s.area} ${s.x},${s.z} · goal ${s.obj} (left with ${o.save.story.objective}) · lit ${i.lit.join(' ') || '-'} · ${i.hero}${i.rows.length ? ' · ran ' + i.rows.join(' ') : ''}`);
    // on along the route: the action after the one the save was written at (found by its place in the list of app 1, then in today's)
    const nth = was.slice(0, o.step).filter((q) => q === was[o.step - 1]).length; let k = 0, c = 0; for (; k < steps.length && c < nth; k++) if (steps[k] === was[o.step - 1]) c++;
    let ran = [], did = []; for (; k < steps.length && did.length < 12; k++) { if (/^light:c/.test(steps[k])) await G.ev(() => { const S = window.__v2.scene.sim; for (const e of S.enemies) if (e.active && !e.hid && !e.dead && e.state !== 'dead' && !e.def?.boss) { e.hp = 0; S._kill(e); } });   // (weepers a load brings back would blow the candle out before the tool has the next one)
      const r = await G.doAct(steps[k]); did.push(steps[k]); if (r.fail) { ok(false, `${t}: ${steps[k]}: ${r.fail}`); break; } ran = await G.ev(() => window.__c4.rows.filter((q) => q.t1 !== null && q.id.startsWith('ev4_')).map((q) => q.id)); if (o.next ? ran.includes(o.next) : ran.length > i.rows.filter((q) => q.startsWith('ev4_')).length) break; }
    ok(o.next ? ran.includes(o.next) : ran.length > 0 || k >= steps.length, `${t}: goes on: ${did.join(' ')} -> ${ran.join(' ') || 'NO ROW RAN'}${o.next && !ran.includes(o.next) ? ' · ' + o.next + ' DID NOT COME' : ''}`); if (G.errors.length > e0) ok(false, `${t}: page error: ${G.errors[e0].text}`);
  } catch (e) { ok(false, `${t}: STOPPED ${String(e?.message ?? e).slice(0, 300)}`); }
}
await G.close(); lines.push(`${bad ? 'FAIL ' + bad : 'ALL OK'} · ${list.length} saves of app 1 · ${SERA ? 'Sera played' : 'the hunter only'}`); console.log(lines[lines.length - 1]); if (A.out && A.out !== true) { fs.mkdirSync(String(A.out), { recursive: true }); fs.writeFileSync(`${A.out}/saves4.txt`, lines.join('\n') + '\n'); } process.exit(bad ? 1 : 0);
