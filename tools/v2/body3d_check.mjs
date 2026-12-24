// BODY: how the people of the 3D game stand and move, in numbers (node, no picture): node tools/v2/body3d_check.mjs [--root <older tree>] [--only hero|enemies|people] [--ids a,b] [--json file] [-v]
//   slide = how far a planted sole point drifts over the floor in one contact (world px) · knee = bend in degrees (0 = straight) · air = share of the ticks with both feet off the floor
//   pop = the largest turn of a joint in one tick that its own speed of the tick before does not explain (degrees) · low / high = the lowest sole point under / over the floor (px)
// The aims (docs/v2/ANIM_LIBRARY.md 11) are checked at the end; exit 1 when one is missed. Before / after pages: the same command with --root on an older tree (git archive).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as B from './body3d_lib.mjs';
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const root = path.resolve(opt('root', here)), only = opt('only', ''), ids = opt('ids', ''), verbose = argv.includes('-v'), DIR = path.join(root, 'assets/v2/char3d');
{ let s = 7; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export async function loadTree(root) {
  const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
  const P = await imp('src/v2/play/index.js'), glb = await imp('src/v2/char3d/glb.js'), skel = await imp('src/v2/char3d/skel.js'), clips = await imp('src/v2/char3d/clips.js'), cast = await imp('src/v2/game/cast.js'), al = await imp('src/v2/play/animlib.js'), c2 = await imp('src/v2/char3d/clips2.js').catch(() => null), oc = await imp('src/v2/char3d/oathclips.js').catch(() => null);
  const DIR = path.join(root, 'assets/v2/char3d'), rd = (f) => { const b = fs.readFileSync(f); return glb.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'clips/index.json'), 'utf8')), lib = {}; for (const g of index.groups) Object.assign(lib, al.clipsFromGroup(glb.buildModel(rd(path.join(DIR, 'clips', g.file))), index));
  P.usePlayClips(lib); const cache = new Map();
  const asset = (id, hero = false) => { const k = id + hero; if (cache.has(k)) return cache.get(k); const model = glb.buildModel(rd(path.join(DIR, id + '.glb'))); glb.addCloth?.(model, id); const rig = new skel.Rig(model), hand = clips.buildClips(rig, model.anims), c = {}; Object.assign(c, hero ? hand : {}, lib); if (!hero && c2) Object.assign(c, c2.bodyClips(id, rig, model, c)); if (oc && B.OATH.includes(id)) Object.assign(c, oc.oathClips(id, rig, c));
    const A = { attack: 'atk2_fore', cast: 'cast_quick', hurt: 'hit_light', death: 'death_back', dash: 'roll', fall: 'air' }; for (const a in A) if (!c[a] && c[A[a]]) c[a] = c[A[a]];
    const as = { id, model, clips: c, gpu: { tris: 0 }, height: rig.maxY - rig.minY, joints: 24, tris: 0 }; cache.set(k, as); return as; };
  const mo = await imp('src/v2/play/motion.js');
  return { ...P, drivePerson: mo.drivePerson, Actor3D: cast.Actor3D, Rig: skel.Rig, asset, lib };
}
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const X = await loadTree(root), out = {}, f = (v, n = 1) => v.toFixed(n), want = (id) => !ids || ids.split(',').includes(id), miss = [];
  const row = (id, m, extra = '') => { out[id] = { slideMax: m.slideMax, slideMean: m.slideMean, contacts: m.contacts.length, kneeMin: m.kneeMin, kneeMean: m.kneeMean, kneeMax: m.kneeMax, air: m.air, low: m.lowest, high: m.highest, pop: m.pop, popAt: m.popAt, popJ: m.popJ, pops: m.pops, turn: m.turn };
    console.log(`${id.padEnd(26)} slide max ${f(m.slideMax).padStart(5)} mean ${f(m.slideMean).padStart(5)} px (${String(m.contacts.length).padStart(2)}) · knee ${f(m.kneeMin, 0).padStart(3)}/${f(m.kneeMean, 0).padStart(3)}/${f(m.kneeMax, 0).padStart(3)}° · air ${f(m.air * 100, 0).padStart(3)}% · low ${f(m.lowest)} high ${f(m.highest)} · pop ${f(m.pop).padStart(5)}° ${m.popJ}@${m.popAt} (${m.pops}>12) · turn ${f(m.turn, 0)}° ${extra}`);
    if (verbose) for (const c of m.contacts) console.log('    contact', ['heelL', 'ballL', 'heelR', 'ballR'][c.k], c.t0, '-', c.t1, 'drift', f(c.d), 'path', f(c.path)); };
  if (!only || only === 'hero') { const as = X.asset('kael', true); { const r = new X.Rig(as.model), hj = r.world[r.key.get('head') * 16 + 13], h = r.maxY - hj; console.log(`kael: ${f(r.maxY - r.minY, 2)} m · head joint at ${f(hj, 2)} m · ${f((r.maxY - r.minY) / h, 1)} heads · hip ${f(r.restHipY, 2)} m`); }
    for (const id of B.HERO_IDS) { if (!want(id)) continue; const r = B.heroRun(X, as, id), pb = B.probe(r.ch), L = []; while (r.step()) { const h = r.sim.hero; L.push(pb.snap(h.x, h.y, h.z)); }
      const pr = []; { let k = 0; for (const s of r.def.seq) { if (k && k >= 25) pr.push(k); k += s.n; } } const fc = pr.map((k) => B.firstChange(L, k)).join('/'); row(id, B.measure(L.slice(r.def.from)), '· answer ' + fc + ' ticks'); out[id].answer = fc; } }
  if ((!only || only === 'sera') && X.KITS) { const as = X.asset('sera'), W = { gpu: { tris: 0 }, grip: X.KITS.sera.grip };   // SERA-KIT: Sera as the hero, at the hunter's aims ('sera:' + scenario)
    for (const id of B.HERO_IDS) { if (id === 'guard' || (ids && !want('sera:' + id))) continue; const r = B.heroRun(X, as, id, { weapon: W }), pb = B.probe(r.ch), L = []; while (r.step()) { const h = r.sim.hero; L.push(pb.snap(h.x, h.y, h.z)); }
      const pr = []; { let k = 0; for (const s of r.def.seq) { if (k && k >= 25) pr.push(k); k += s.n; } } const fc = pr.map((k) => B.firstChange(L, k)).join('/'); row('sera:' + id, B.measure(L.slice(r.def.from)), '· answer ' + fc + ' ticks'); out['sera:' + id].answer = fc; } }
  if (!only || only === 'enemies') for (const k of Object.keys(B.ENEMY)) { if (!want(k) || (k === 'banshee_queen' && !ids)) continue; const K = X.KINDS[k], as = X.asset(K.model), r = B.enemyRun(X, as, null, k), pb = B.probe(r.ch); if (!pb.P.length) { continue; } const L = [], st = []; while (r.step()) { const e = r.e; if (!e) break; L.push(pb.snap(e.x, e.y, e.z)); st.push(e.anim === 'walk' && e.state !== 'attack' ? 'walk' : e.state === 'attack' ? 'attack' : 'idle'); }
      for (const m of ['walk', 'attack', 'idle']) { let a = -1, best = null; for (let i = 0; i <= st.length; i++) { if (st[i] === m && a < 0) a = i; else if (st[i] !== m && a >= 0) { if (!best || i - a > best[1] - best[0]) best = [a, i]; a = -1; } } if (best && best[1] - best[0] > 12) row(k + ' ' + m, B.measure(L.slice(best[0] + (m === 'walk' ? 12 : 0), best[1]))); } row(k + ' all', B.measure(L)); }
  if (!only || only === 'people') for (const k of ['alberto', 'elise', 'lotte', 'sera', 'marta', 'hadwin', 'edmund', 'rook', 'villager_f', 'villager_m', ...B.NEW_PEOPLE.filter((n) => fs.existsSync(path.join(DIR, n + '.glb')))]) { if (!want(k)) continue; const as = X.asset(k), ch = new X.Actor3D(as, null, {}), pb = B.probe(ch), r = new X.Rig(as.model), heads = (r.maxY - r.minY) / (r.maxY - r.world[r.key.get('head') * 16 + 13]);
    for (const c of ['idle', 'talk1', 'walk']) { const L = []; ch.anim.play(c, { fade: 0, restart: true }); let x = 0; const v = c === 'walk' ? +opt('pv', 130) : 0; for (let i = 0; i < 200; i++) { ch.anim.update(B.DT); ch.dx = 1; ch.dz = 0; X.drivePerson?.(ch, { x, y: 0, z: 0 }, B.DT); L.push(pb.snap(x, 0, 0)); x += v * B.DT; } row(k + ' ' + c, B.measure(L.slice(20)), `· ${f(heads, 1)} heads`); } 
    if (B.NEW_PEOPLE.includes(k)) for (const c of ['start', 'stop', 'turn']) { const r = B.personRun(X, as, c), pb = B.probe(r.ch), L = []; while (r.step()) L.push(pb.snap(r.p.x, 0, r.p.z)); row(k + ' ' + c, B.measure(L.slice(r.from))); }
    if (B.OATH.includes(k)) for (const c of ['idle_combat', 'run', 'guard_walk', 'brute_walk', 'block', 'block_hit', 'parry', 'shield_plant', 'axe_chop', 'shield_combo', 'shield_push', 'salute', 'atk1', 'heavy', 'ground_slam', 'hit_light', 'hit_heavy', 'stagger', 'kneel_down', 'kneel_idle', 'relieve', 'relieved', 'rise_again', 'rattle', 'lean']) { if (!as.clips[c]) continue; const L = [], v = { run: 390, guard_walk: 110, brute_walk: 90 }[c] ?? 0; let x = 0; ch.anim.play('idle', { fade: 0, restart: true }); for (let i = 0; i < 12; i++) { ch.anim.update(B.DT); X.drivePerson?.(ch, { x, y: 0, z: 0 }, B.DT); } ch.anim.play(c, { fade: 0.1, restart: true }); for (let i = 0; i < 150; i++) { ch.anim.update(B.DT); ch.dx = 1; ch.dz = 0; X.drivePerson?.(ch, { x, y: 0, z: 0 }, B.DT); L.push(pb.snap(x, 0, 0)); x += v * B.DT; } row(k + ' ' + c, B.measure(L.slice(8))); } }
  if (opt('json', '')) fs.writeFileSync(opt('json', ''), JSON.stringify(out));
  // the aims (docs/v2/ANIM_LIBRARY.md 11): judged on this tree only
  if (root === here || argv.includes('--judge')) {
    const tall = (id) => { const k = id.split(' ')[0]; return B.OATH.includes(k) ? Math.max(1, X.asset(k).height / 1.8) : 1; };   // the aims are those of a body of 1.8 m: the captain (2.40 m) and the chain smith (2.05 m) by their size
    const need = (id, k, max, what) => { const v = out[id]?.[k]; if (v !== undefined && !(+(+v).toFixed(1) <= max)) /* (to a tenth of a pixel, as it is printed) */ miss.push(`${id}: ${what} ${typeof v === 'number' ? v.toFixed(1) : v} > ${max}`); };
    for (const w of ['', 'sera:']) { need(w + 'idle', 'kneeMean', 13, 'knee standing'); need(w + 'ready', 'kneeMean', 32, 'knee in the ready stance');
    for (const id of ['walk', 'runX', 'runZ', 'runDiag', 'runHalf', 'stop', 'stopWalk', 'turn90', 'turn180']) { need(w + id, 'slideMax', 3, 'slide in a contact'); need(w + id, 'pop', 23, 'pop'); }
    for (const id of ['start', 'roll', 'jump', 'jumpRun', 'guard', 'hurt', 'combo']) need(w + id, 'slideMean', 4, 'mean slide in a contact'); }
    for (const id of ['skeleton_soldier walk', 'skeleton_mage walk', 'gravekeeper_armor walk', 'mirror_maid walk']) need(id, 'slideMean', 2.5, 'mean slide in a contact');
    for (const id in out) { if (/ (idle|talk1)$/.test(id) && !/skeleton|corpse|armor|ghost/.test(id)) need(id, 'kneeMean', 24, 'knee standing'); if (/^(alberto|elise|lotte|sera|marta|hadwin|edmund|rook|villager_.|agnes|nun|nun_old|nun_young|camilla|bran|gareth|osvin|ember_knight) (walk|start|stop|turn)$/.test(id)) need(id, 'slideMax', +(3 * tall(id)).toFixed(1), 'slide in a contact'); if (/ (start|stop|turn)$/.test(id)) need(id, 'pop', 23, 'pop'); if (out[id].low < -0.6 * tall(id) && !/ghost/.test(id)) miss.push(`${id}: a sole ${out[id].low.toFixed(1)} px under the floor`);
      if (out[id].answer && +out[id].answer.split('/')[0] > 3) miss.push(`${id}: the first visible answer after ${out[id].answer} ticks`); }
    console.log(miss.length ? 'MISSED ' + miss.length + '\n  ' + miss.join('\n  ') : 'ALL AIMS MET (' + Object.keys(out).length + ' rows)'); process.exitCode = miss.length ? 1 : 0;
  }
}
