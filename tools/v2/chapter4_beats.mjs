// ENGINE lane (piece 2): the 86 sequences of chapter 2 in the REAL page, in the order of the story (docs/v2/ENGINE_API.md 15.9). The route is the one of the Node walker (story_walk2.mjs routes / strays); every
// action of it is done in the page (chapter4_page.mjs: the hero is set down where the thing begins). For each row: did it run, seconds, flags set, the next objective, page errors, and whether the world had the place.
//   node tools/v2/chapter4_beats.mjs --out <dir> [--from <row id | n>] [--to <row id>] [--stray all | <part of its name>] [--wood 1] [--cut 1 | --sera 1] [--save <file>] [--root <tree>] [--res 0.4] [--shots 1] [--max-seconds 540]
//   --from: goes on from <out>/saves/<row>.json, which an earlier run wrote (one after every row). --cut 1: without can:playAs, --sera 1: with it; neither: as the tree stands. --stray: the ways off the route, each whole
// Exit 1: a row the walk in Node reaches did not run here, an action failed, or the page threw. "hand" = the area has no such place yet, the engine event was raised by hand (the list of what the world owes).
import fs from 'node:fs';
import { openGame, argsOf } from './chapter4_page.mjs';
import { Walk, routes, strays } from './story_walk2.mjs';
import { makeStory, createStory } from '../../src/v2/data/index.js';

const A = argsOf(process.argv.slice(2)); if (!A.out || A.out === true) { console.error('usage: node tools/v2/chapter4_beats.mjs --out <dir> [--from <row>] [--to <row>] [--stray all|<name>] [--wood 1] [--cut 1]'); process.exit(2); }
// who is played in the chapel and in the bind: --sera 1 = Sera, --cut 1 = the hunter only, neither = what the tree says (storyhost.js PLAY_SERA, PLAY_BRIDE)
const HOST = fs.readFileSync('src/v2/game/storyhost.js', 'utf8'), SERA = A.sera ? true : A.cut ? false : /PLAY_SERA = true/.test(HOST), BIND = A.sera ? true : A.cut ? false : /PLAY_BRIDE = true/.test(HOST), EXTRA = A.sera ? '&v2play=1' : A.cut ? '&v2play=0' : '';
const OUT = String(A.out), can = SERA ? { playAs: true, bind: BIND } : {}; fs.mkdirSync(OUT + '/saves', { recursive: true });
const START = String(A.save && A.save !== true ? A.save : 'tools/v2/fixtures/saves_p2/b_dismissed.json'), T0 = Date.now(), MAX = Number(A['max-seconds'] ?? 0);
const STORY = makeStory(2), ROWS = STORY.EVENTS.filter((e) => e.id.startsWith('ev4_')), NAME = new Map(ROWS.map((e, i) => [e.id, i + 1])), saveOf = (f) => { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o.save ?? o; };
/** what the same steps reach in Node: the rows we may ask of the page */
function expected(steps, pick, save) { const w = new Walk(STORY, createStory, save.story ?? save, save.area ?? 'eshville_now', 'church', { can, pick: () => pick }); const at = []; for (const x of steps) { const n = w.finished.size; try { w.run([x]); } catch (e) { at.push([x, 'node: ' + e.message.slice(0, 120)]); break; } at.push([x, [...w.finished].slice(n)]); } return { fin: w.finished, at }; }

async function walk(title, R, tag) {
  const pick = R.pick ?? 0, base = saveOf(START), steps = R.steps, X = expected(steps, pick, base), G = await openGame({ root: A.root && A.root !== true ? A.root : null, res: A.res, device: A.device, pick, extra: EXTRA }), log = [], got = new Map(), fails = [], acts = [];
  const say = (m) => { log.push(m); console.log(m); };
  let i0 = 0, save = JSON.stringify(base);
  if (A.from && !tag) { const f = `${OUT}/saves/${A.from}.json`, o = JSON.parse(fs.readFileSync(f, 'utf8')); save = o.save; i0 = o.step; for (const r of o.rows ?? []) got.set(r.id, r); }
  say(`== ${title}: ${steps.length} actions${i0 ? ', from ' + i0 : ''}`);
  const take = async (act, r) => {
    const q = await G.ev(() => { const C = window.__c4, L = C.rows.filter((x) => x.t1 !== null); C.rows = C.rows.filter((x) => x.t1 === null); return { L, info: C.info(), s: C.state(), save: C.idle() ? C.save() : null }; }), fresh = [];
    for (const x of q.L) { if (!got.has(x.id)) { fresh.push(x.id); got.set(x.id, { ...x, act, how: r?.how ?? 'real', sec: +((x.t1 - x.t0) / 60).toFixed(1) }); } }
    if (q.save) for (const id of fresh) if (NAME.has(id)) fs.writeFileSync(`${OUT}/saves/${tag ? tag + '_' : ''}${id}.json`, JSON.stringify({ id, step: acts.length + i0, save: q.save, rows: [...got.values()] }));
    return { fresh, ...q };
  };
  let err = null;
  try {
    let s = await G.boot(save); let k = await take('(open)', null); say(`   open       ${s.area} ${s.x},${s.z} · ${k.fresh.join(' ') || '-'} · ${s.obj}`);
    for (let i = i0; i < steps.length; i++) {
      const e0 = G.errors.length, t0 = Date.now(); let r; try { r = await G.doAct(steps[i]); } catch (e) { r = { how: 'real', fail: 'tool: ' + String(e?.message ?? e).slice(0, 200) }; }
      acts.push(steps[i]); k = await take(steps[i], r); s = k.s; const bad = G.errors.slice(e0);
      if (r.fail) fails.push(`${steps[i]}: ${r.fail}`);
      say(`${r.fail ? 'FAIL' : r.how === 'hand' ? 'hand' : 'ok  '} ${String(i).padStart(3)} ${steps[i].padEnd(24)} ${s.area} ${s.x},${s.z} ${s.sec ?? ''} · ${k.fresh.join(' ') || '-'} · ${s.obj}${r.why ? ' · ' + r.why : ''}${r.fail ? ' · ' + r.fail : ''}${r.soft ? ' · ' + r.soft : ''}${bad.length ? ' · ERR ' + bad[0].text : ''} [${((Date.now() - t0) / 1000).toFixed(1)}s]`);
      if (A.shots && k.fresh.length) await G.page.screenshot({ path: `${OUT}/${String(i).padStart(3, '0')}_${k.fresh[0]}.png` }).catch(() => {});
      if (A.to && got.has(String(A.to))) break; if (MAX && (Date.now() - T0) / 1000 > MAX) { say('stopped by --max-seconds; go on with --from ' + [...got.keys()].filter((q) => NAME.has(q)).pop()); break; }
    }
    k = await take('(end)', null); if (k.info.warn.length) say('story warnings: ' + [...new Set(k.info.warn)].slice(0, 6).join(' | '));
  } catch (e) { err = String(e?.stack ?? e).slice(0, 500); say('STOPPED ' + err); }
  await G.close();
  const done = new Set(acts), upto = new Set(); X.at.slice(0, i0 + acts.length).forEach(([, L]) => { if (Array.isArray(L)) for (const q of L) upto.add(q); });
  const miss = [...upto].filter((q) => NAME.has(q) && !got.has(q)), hands = [...new Set(G.hands.map((h) => h.why))];
  const T = [`# ${title}`, '', '| # | row | ran | s | flags set | next objective | at | place |', '|---|---|---|---|---|---|---|---|'];
  for (const e of ROWS) { const r = got.get(e.id); T.push(`| ${NAME.get(e.id)} | ${e.id} | ${r ? 'yes' : upto.has(e.id) ? 'MISSING' : '-'} | ${r ? r.sec : ''} | ${r ? [...(r.set ?? []), ...(r.cleared ?? []).map((q) => '-' + q)].join(' ') : ''} | ${r?.obj ?? ''} | ${r?.act ?? ''} | ${r ? (r.how === 'hand' ? 'by hand' : 'real') : ''} |`); }
  T.push('', `rows run ${[...got.keys()].filter((q) => NAME.has(q)).length} of ${ROWS.length} · asked for by the route ${[...upto].filter((q) => NAME.has(q)).length} · missing ${miss.length}${miss.length ? ' (' + miss.join(' ') + ')' : ''} · failed actions ${fails.length} · by hand ${G.hands.length} · page errors ${G.errors.length}`, ...fails.map((f) => '- FAIL ' + f), ...[...new Set(G.errors.map((e) => `${e.act}: ${e.text}`))].slice(0, 20).map((e) => '- ERR ' + e), ...hands.map((h) => '- the world owes: ' + h));
  fs.writeFileSync(`${OUT}/${tag || 'beats'}.md`, T.join('\n') + '\n'); fs.writeFileSync(`${OUT}/${tag || 'beats'}.log`, log.join('\n') + '\n');
  fs.writeFileSync(`${OUT}/${tag || 'beats'}.json`, JSON.stringify({ title, sera: SERA, bind: BIND, rows: [...got.keys()].filter((q) => NAME.has(q)), miss, fails, errors: G.errors.length, stopped: err }));   // chapter4_rows.mjs reads it
  console.log(T.slice(T.indexOf('', 3) + 1).join('\n')); return miss.length + fails.length + G.errors.length + (err ? 1 : 0);
}
let bad = 0;
if (A.stray) { const L = Object.entries(strays(can)).filter(([n]) => A.stray === true || A.stray === 'all' || n.includes(String(A.stray))); let i = 0; for (const [n, R] of L) bad += await walk(n, R, 'stray' + (Object.keys(strays(can)).indexOf(n) + 1)) ? 1 : 0; console.log(`strays: ${L.length}, with faults ${bad}`); }
else { const R = routes(can); bad = await walk(A.wood ? 'the wood' : 'route A', A.wood ? R['the wood'] : R['route A'], A.wood ? 'wood' : ''); }
console.log(bad ? 'FAIL' : 'ALL OK'); process.exit(bad ? 1 : 0);
