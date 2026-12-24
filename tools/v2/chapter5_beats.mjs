// ENGINE lane (piece 4): the 95 sequences of chapter 5 in the REAL page, in the order of the story (docs/v2/ENGINE_API.md 16). After chapter4_beats.mjs: the route is the one of the Node walker (story_walk4.mjs routes4 / strays4), every action of
// it is done in the page (chapter5_page.mjs), and after every row the save is written.
//   node tools/v2/chapter5_beats.mjs --out <dir> [--from <row id | last>] [--to <row id>] [--stray all | <part of its name>] [--save <file>] [--root <tree>] [--res 0.4] [--device fold_open] [--shots 1] [--max-seconds 540] [--bran 1]
//   --probe <file.mjs>: on every page its default export ({ G, o, f, out, say }) is called (try a turn, a light, another place, and photograph it)
//   --where 1: prints for every page where the camera and everybody stands and looks
//   --page-ticks 60: a page of a talk stays so many ticks (6) and is photographed at the last one: the gesture, the light and the camera have come to rest
//   --odd pause | off: (AUDIT 5) in every scene, at its ticks 2, 20, 60, 150 and 300 and in every veil and crossing, the pause is opened and closed (where the game lets it), or the screen is turned off and on again; the same rows must run
//   --from: goes on from <out>/saves/<row>.json, which an earlier run wrote. --bran 1: the walk of the full version (can:playAs.bran; the page itself decides what it does)
// Exit 1: a row the walk in Node reaches did not run here, an action failed, or the page threw. "hand" = the event was raised by hand: the list of what the world or a rule still owes.
import fs from 'node:fs';
import { open5, argsOf } from './chapter5_page.mjs';
import { Walk4, routes4, strays4 } from './story_walk4.mjs';
import { makeStory, createStory } from '../../src/v2/data/index.js';

const A = argsOf(process.argv.slice(2)); if (!A.out || A.out === true) { console.error('usage: node tools/v2/chapter5_beats.mjs --out <dir> [--from <row>|last] [--to <row>] [--stray all|<name>]'); process.exit(2); }
const OUT = String(A.out), can = { playAs: true, armour: true, ...(A.bran ? { 'playAs.bran': true } : {}) }; fs.mkdirSync(OUT + '/saves', { recursive: true });
const START = String(A.save && A.save !== true ? A.save : 'tools/v2/fixtures/saves_p2/e_card_r2_open.json'), T0 = Date.now(), MAX = Number(A['max-seconds'] ?? 0);
const STORY = makeStory(4), ROWS = STORY.EVENTS.filter((e) => e.id.startsWith('ev6_')), NAME = new Map(ROWS.map((e, i) => [e.id, i + 1])), saveOf = (f) => { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o.save ?? o; };
/** what the same steps reach in Node: the rows we may ask of the page */
function expected(steps, save) { const w = new Walk4(STORY, createStory, save.story ?? save, 'inn_now', 'room', { can }); w.tell('card.closed', { id: 'r2' }); const at = [['(open)', [...w.finished]]]; for (const x of steps) { const n = w.finished.size; try { w.run([x]); } catch (e) { at.push([x, 'node: ' + e.message.slice(0, 160)]); break; } at.push([x, [...w.finished].slice(n)]); } return at; }

async function walk(title, R, tag) {
  const base = saveOf(START), steps = R.steps, X = expected(steps, base), G = await open5({ root: A.root && A.root !== true ? A.root : null, res: A.res, device: A.device, extra: '&v2play=1&branplay=' + (A.bran ? 1 : 0) }), log = [], got = new Map(), fails = [], acts = [], odd = [];
  const say = (m) => { log.push(m); console.log(m); }; let i0 = 0, save = JSON.stringify(base);
  if (A.from && !tag) { const L = fs.readdirSync(`${OUT}/saves`).filter((f) => /^ev6_/.test(f)).map((f) => JSON.parse(fs.readFileSync(`${OUT}/saves/${f}`, 'utf8'))), o = A.from === 'last' ? L.sort((a, b) => b.step - a.step || b.n - a.n)[0] : L.find((q) => q.id === A.from); if (!o) { console.error('no save ' + A.from); process.exit(2); } save = o.save; i0 = o.step; for (const r of o.rows ?? []) got.set(r.id, r); say('from ' + o.id); }
  say(`== ${title}: ${steps.length} actions${i0 ? ', from ' + i0 : ''}`); let nSave = got.size;
  const take = async (act, r, step) => {
    const q = await G.ev(() => { const C = window.__c4, L = C.rows.filter((x) => x.t1 !== null); C.rows = C.rows.filter((x) => x.t1 === null); return { L, info: C.info(), s: C.state(), save: C.idle() ? C.save() : null, twice: C.twins() }; }), fresh = [];
    for (const x of q.L) if (!got.has(x.id)) { fresh.push(x.id); got.set(x.id, { ...x, act, how: r?.how ?? 'real', sec: +((x.t1 - x.t0) / 60).toFixed(1) }); }
    if (q.twice.length) odd.push(`${act}: drawn twice: ${q.twice.join(' ')}`);
    if (q.save) for (const id of fresh) if (NAME.has(id)) fs.writeFileSync(`${OUT}/saves/${tag ? tag + '_' : ''}${id}.json`, JSON.stringify({ id, step, n: ++nSave, act, save: q.save, rows: [...got.values()] }));
    return { fresh, ...q };
  };
  // every page of every talk: a picture of it (--shots) and whether the one who speaks stands in it
  const unseen = []; let nPic = 0; G.onPage = async () => { const o = await G.ev(() => window.__c4.pages.pop()); if (!o) return; const f = `${String(i0 + acts.length).padStart(3, '0')}_${o.row || 'free'}_${String(nPic++).padStart(3, '0')}.png`; if (A.shots) await G.page.screenshot({ path: `${OUT}/${f}` }).catch(() => {}); if (A.probe) await (await import((await import('node:path')).resolve(String(A.probe)))).default({ G, o, f, out: OUT, say }); if (A.where) say(`   page ${f} ${o.who} 「${o.text}」 ${o.pos}`);
    const why = !o.who || (o.text.startsWith('(') && !o.in) || /* a thought may show what he looks at, not him */ o.who === 'narrator' || o.who === 'sign' || /voice|young/.test(o.who) ? '' : !o.body ? 'is not there' : !o.in ? `stands outside the picture (${o.at})` : o.head > 60 ? `his head is behind something (${o.head} %)` : o.clut > 30 ? `something lies over ${o.clut} % of the picture` : ''; if (why) { unseen.push(`${o.row}: ${o.who} 「${o.text}」 ${why} · ${f}`); say('  NOT SEEN ' + unseen[unseen.length - 1]); } };
  let err = null, oddN = 0;
  const odd5 = (how) => {   // in the page: the hand that opens the pause (or the thumb on the power button) in the middle of everything
    const g = window.__game, sc = window.__v2.scene, H = sc.host, tk = g.tick; let cur = null, n = 0, busy = false; const O = (window.__odd = { n: 0, no: 0 });
    g.tick = function () {
      const r = tk.apply(g, arguments); if (busy || g.top !== sc) return r; const id = H.st.running ?? (sc.duo.go !== null ? 'veil' : sc.xing ? 'crossing' : sc._go ? 'journey' : null); if (id !== cur) { cur = id; n = 0; } if (id === null) return r; n++; if (n !== 2 && n !== 20 && n !== 60 && n !== 150 && n !== 300) return r;
      busy = true; try {
        if (how === 'off') { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); O.n++; for (let i = 0; i < 6; i++) tk.call(g, 1 / 60); if (sc.hud.modal === 'pause') sc.hud.closePause(); }
        else if (!sc.hud.modal && window.__v2.ready && !sc.xing) { sc._pause(); for (let i = 0; i < 12; i++) tk.call(g, 1 / 60); if (sc.hud.modal === 'pause') O.n++; else O.no++; sc.hud.closePause(); } else O.no++;
      } finally { busy = false; } return r;
    };
  };
  try {
    let s = await G.boot(save); if (A.odd) await G.ev(odd5, String(A.odd)); if (A['page-ticks']) await G.ev((n) => { window.__c4.pageT = n; }, +A['page-ticks']); if (s.modal === 'end') { await G.ev(() => { window.__c4.tapCard = true; }); s = await G.settle(); }
    let k = await take('(open)', null, i0); s = k.s; say(`   open       ${s.area} ${s.x},${s.z} · ${k.fresh.join(' ') || '-'} · ${s.obj}`);
    for (let i = i0; i < steps.length; i++) {
      if (steps[i] === 'exit:to_eshville' && i === 0 && s.area === 'eshville_now') continue;
      const e0 = G.errors.length, t0 = Date.now(); let r; try { r = await G.doAct(steps[i]); } catch (e) { r = { how: 'real', fail: 'tool: ' + String(e?.message ?? e).slice(0, 200) }; }
      acts.push(steps[i]); k = await take(steps[i], r, i + 1); s = k.s; const bad = G.errors.slice(e0); if (r.fail) fails.push(`${steps[i]}: ${r.fail}`);
      if (await G.ev(() => { const sc = window.__v2.scene; return sc.area?.era === 'past' && [...(sc.sim?.callers ?? [])].includes('bran'); })) fails.push(`${steps[i]}: Bran can be called in 1697`);   // (verify3b W1; sheet 7.1)
      say(`${r.fail ? 'FAIL' : r.how === 'hand' ? 'hand' : 'ok  '} ${String(i).padStart(3)} ${steps[i].padEnd(24)} ${s.area} ${s.x},${s.z},${s.y} ${s.sec ?? ''} · ${k.fresh.join(' ') || '-'} · ${s.obj}${r.why ? ' · ' + r.why : ''}${r.fail ? ' · ' + r.fail : ''}${r.soft ? ' · ' + r.soft : ''}${bad.length ? ' · ERR ' + bad[0].text : ''} [${((Date.now() - t0) / 1000).toFixed(1)}s]`);
      if (A.shots === 'rows' && k.fresh.length) await G.page.screenshot({ path: `${OUT}/${String(i).padStart(3, '0')}_${k.fresh[0]}.png` }).catch(() => {});
      if (A.to && got.has(String(A.to))) break; if (MAX && (Date.now() - T0) / 1000 > MAX) { say('stopped by --max-seconds; go on with --from last'); break; }
      if (r.fail && /tool: .*(closed|crash)/.test(r.fail)) break;
    }
    k = await take('(end)', null, i0 + acts.length); if (k.info.warn.length) say('story warnings: ' + [...new Set(k.info.warn)].slice(0, 6).join(' | '));
  } catch (e) { err = String(e?.stack ?? e).slice(0, 500); say('STOPPED ' + err); }
  if (A.odd) { oddN = await G.ev(() => window.__odd ?? null).catch(() => null); say(`odd hands (${A.odd}): ${JSON.stringify(oddN)}`); }
  await G.close();
  const upto = new Set(); X.slice(0, i0 + acts.length + 1).forEach(([, L]) => { if (Array.isArray(L)) for (const q of L) upto.add(q); }); for (const [x, L] of X) if (!Array.isArray(L)) say(`the walk in Node stops at ${x}: ${L}`);
  const miss = [...upto].filter((q) => NAME.has(q) && !got.has(q)), hands = [...new Set(G.hands.map((h) => `${h.act}: ${h.why}`))];
  const T = [`# ${title}`, '', '| # | row | ran | s | flags set | next objective | at | place |', '|---|---|---|---|---|---|---|---|'];
  for (const e of ROWS) { const r = got.get(e.id); T.push(`| ${NAME.get(e.id)} | ${e.id} | ${r ? 'yes' : upto.has(e.id) ? 'MISSING' : '-'} | ${r ? r.sec : ''} | ${r ? [...(r.set ?? []), ...(r.cleared ?? []).map((q) => '-' + q)].join(' ') : ''} | ${r?.obj ?? ''} | ${r?.act ?? ''} | ${r ? (r.how === 'hand' ? 'by hand' : 'real') : ''} |`); }
  T.push('', `pages whose speaker is not seen: ${unseen.length}`, ...unseen.map((q) => '- ' + q), '', `rows run ${[...got.keys()].filter((q) => NAME.has(q)).length} of ${ROWS.length} · asked for by the route ${[...upto].filter((q) => NAME.has(q)).length} · missing ${miss.length}${miss.length ? ' (' + miss.join(' ') + ')' : ''} · failed actions ${fails.length} · by hand ${G.hands.length} · page errors ${G.errors.length}`, ...fails.map((f) => '- FAIL ' + f), ...[...new Set(odd)].slice(0, 12).map((f) => '- ODD ' + f), ...[...new Set(G.errors.map((e) => `${e.act}: ${e.text}`))].slice(0, 20).map((e) => '- ERR ' + e), ...hands.map((h) => '- owed: ' + h));
  fs.writeFileSync(`${OUT}/${tag || 'beats'}.md`, T.join('\n') + '\n'); fs.appendFileSync(`${OUT}/${tag || 'beats'}.log`, log.join('\n') + '\n'); fs.writeFileSync(`${OUT}/${tag || 'beats'}.json`, JSON.stringify({ title, rows: [...got.keys()].filter((q) => NAME.has(q)), miss, fails, hands, errors: G.errors.length, stopped: err }));
  console.log(T.slice(T.indexOf('', 3) + 1).join('\n')); return miss.length + fails.length + G.errors.length + unseen.length + (tag ? 0 : hands.length) + (err ? 1 : 0);   // ("by hand" on the main road is a fault: ev6_captain_2 and ev6_handover_cut stood there as an owed line for a day, and no player ever saw them)
}
let bad = 0;
if (A.stray) { const Q = strays4(can), L = Object.entries(Q).filter(([n]) => A.stray === true || A.stray === 'all' || n.includes(String(A.stray))); for (const [n, R] of L) bad += await walk(n, R, 'stray' + (Object.keys(Q).indexOf(n) + 1)) ? 1 : 0; console.log(`strays: ${L.length}, with faults ${bad}`); }
else bad = await walk('main road', routes4(can)['main road'], '');
console.log(bad ? 'FAIL' : 'ALL OK'); process.exit(bad ? 1 : 0);
