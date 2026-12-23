// AUDIT (piece 2, round 5): has EVERY row of chapter 2 been played in the page? The list is a file of its own (tools/v2/fixtures/chapter4_rows.json), so a row that falls out of the story's data is missed here too.
//   node tools/v2/chapter4_rows.mjs --loose <dir>   the three rows no walk of chapter4_beats.mjs reaches: the card put away, the notice in another area, Hadwin's shop tonight -> <dir>/loose.json
//   node tools/v2/chapter4_rows.mjs --check <dir>   reads every <dir>/**/{beats,wood,stray*,loose}.json: exit 1 if a row of the list was not run by any of them, if the data has a row the list lacks or lacks one it has,
//                                                   if a walk had a missing row, a failed action or a page error, or if a walk that is asked for (--need beats,wood,loose,stray7) left no file
//   node tools/v2/chapter4_rows.mjs --write         writes the list anew from the data (only when a row was added or taken out ON PURPOSE: read the difference first)
import fs from 'node:fs';
import path from 'node:path';
import { openGame, argsOf } from './chapter4_page.mjs';
import { makeStory } from '../../src/v2/data/index.js';

const A = argsOf(process.argv.slice(2)), LIST = 'tools/v2/fixtures/chapter4_rows.json', FIX = 'tools/v2/fixtures/saves_p2/', DATA = makeStory(2).EVENTS.map((e) => e.id).filter((i) => i.startsWith('ev4_'));
/** rows that only run while Sera is played in the chapel, in the bind (sheet C6): asked for when a walk says it played her there */
const SERA = ['ev4_chapel_door_clear'], BIND = ['ev4_bride_bind', 'ev4_bride_unbind', 'ev4_no_bell'];
if (A.write) { fs.writeFileSync(LIST, JSON.stringify({ what: 'every row of chapter 2, in the order of the data; sera, bind = only while she is played in the chapel, in the bind', sera: SERA, bind: BIND, rows: DATA }, null, 1) + '\n'); console.log(`wrote ${DATA.length} rows`); process.exit(0); }
if (A.loose) {
  const dir = String(A.loose), got = new Set(), fails = []; fs.mkdirSync(dir, { recursive: true });
  const G = await openGame({ res: A.res, device: A.device }), sv = (n) => JSON.stringify(JSON.parse(fs.readFileSync(`${FIX}${n}.json`, 'utf8')).save), take = async () => { for (const r of await G.ev(() => [...window.__c4.rows.filter((x) => x.t1 !== null).map((x) => x.id), ...window.__v2.scene.host.st.state.done])) if (r.startsWith('ev4_')) got.add(r); };   // (none of the three saves has a row of chapter 2 behind it: whatever is done was played here - also a row that ended before the tool was in the page)
  const want = async (id, how) => { await take(); const ok = got.has(id); if (!ok) fails.push(`${id}: ${how}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${id} · ${how}`); };
  try {
    let s = await G.boot(sv('a_card_open')); if (s.modal !== 'end') s = await G.run(420, 'never'); await G.ev(() => { window.__c4.tapCard = true; }); await G.settle(); await want('ev4_open_card', 'the app was closed on the card, the card is put away');
    await G.boot(sv('d_graveyard_now')); await G.settle(); await want('ev4_bell_waits', 'the save stands in the graveyard after the end of chapter 1');
    await G.boot(sv('b_dismissed')); await G.settle(); const r = await G.doAct('do:shop.smithy'); await G.settle(); await want('ev4_talk_hadwin', `the smithy of tonight before the order (${r.how}${r.why ? ', ' + r.why : ''})`); if (r.how !== 'real') fails.push('the smithy was not offered: ' + r.why);
  } catch (e) { fails.push('STOPPED ' + String(e?.message ?? e).slice(0, 300)); }
  await G.close(); fs.writeFileSync(`${dir}/loose.json`, JSON.stringify({ title: 'the loose rows', sera: false, rows: [...got], miss: [], fails, errors: G.errors.length }));
  for (const e of G.errors.slice(0, 5)) console.log('ERR ' + e.act + ': ' + e.text); console.log(fails.length + G.errors.length ? 'FAIL' : 'ALL OK'); process.exit(fails.length + G.errors.length ? 1 : 0);
}
if (!A.check) { console.error('usage: node tools/v2/chapter4_rows.mjs --loose <dir> | --check <dir> [--need beats,wood,loose] | --write'); process.exit(2); }
const L = JSON.parse(fs.readFileSync(LIST, 'utf8')), bad = [], ran = new Set(), files = []; let sera = false, bind = false;
const find = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'saves') find(f); } else if (/^(beats|wood|loose|stray\d+)\.json$/.test(e.name)) files.push(f); } }; find(String(A.check));
for (const f of files) { const w = JSON.parse(fs.readFileSync(f, 'utf8')); sera ||= w.sera === true; bind ||= w.bind === true; for (const r of w.rows) ran.add(r); if (w.miss.length || w.fails.length || w.errors || w.stopped) bad.push(`${w.title}: missing ${w.miss.join(' ') || 0}, failed ${w.fails.length} (${w.fails[0] ?? '-'}), page errors ${w.errors}${w.stopped ? ', STOPPED' : ''}`); }
for (const n of String(A.need && A.need !== true ? A.need : '').split(',').filter(Boolean)) if (!files.some((f) => path.basename(f) === n + '.json')) bad.push(`the walk "${n}" left no file`);
const gone = L.rows.filter((r) => !DATA.includes(r)), extra = DATA.filter((r) => !L.rows.includes(r)), ask = L.rows.filter((r) => (sera || !L.sera.includes(r)) && (bind || !L.bind.includes(r))), miss = ask.filter((r) => !ran.has(r));
if (gone.length) bad.push('rows of the list the data has no more: ' + gone.join(' ')); if (extra.length) bad.push('rows of the data the list does not know (--write, if on purpose): ' + extra.join(' ')); if (miss.length) bad.push('ROWS NOT RUN IN THE PAGE: ' + miss.join(' '));
for (const b of bad) console.log('FAIL ' + b); console.log(`${bad.length ? 'FAIL' : 'ALL OK'} · ${ask.length - miss.length} of ${ask.length} rows run in the page by ${files.length} walks (${sera ? 'Sera played in the chapel' : 'the hunter only'}${bind ? ' and in the bind' : ''}${ask.length < L.rows.length ? `; not asked for: ${L.rows.filter((r) => !ask.includes(r)).join(' ')}` : ''})`); process.exit(bad.length ? 1 : 0);
