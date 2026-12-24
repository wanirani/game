// CONTACT: is the weapon at the hunter on the tick on which the blow counts? (node, no picture, about 3 s)   node tools/v2/blow_check.mjs [--only gareth,ian] [--root <another tree>] [-v]
// Every blow of every foe (box, arc, radius) from three distances, the body driven as in the game (play/motion.js driveActor, the brothers' things by wield()): how far the weapon - or, without one, the hands, the head - is from the hunter's body
// at the count, and when it is nearest. A blow is bad when the weapon is far from him at the count although it comes much nearer soon before or after: he is hurt by nothing, or the iron passes and he feels it later.
// The lead of the picture over the count is the field `snap` (piece 4) or `arrive` (older rows) of the row in play/*.js. The pictures of the same blows: tools/v2/blow_look.mjs.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; }, here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const root = path.resolve(opt('root', here)), only = opt('only', '') ? opt('only').split(',') : null, V = argv.includes('-v'), imp = (p) => import(pathToFileURL(path.join(root, p)).href), DT = 1 / 60;
{ let s = 7; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const { loadTree } = await imp('tools/v2/body3d_check.mjs'), X = await loadTree(root), cast = await imp('src/v2/game/cast.js'), BRO = (await imp('src/v2/char3d/brothers.js')).BROTHERS;
const thing = (id) => (id ? { id, gpu: { tris: 0 }, grip: cast.GRIPS?.[id] ?? cast.GRIPS?.blade } : null), seg = (p, y0, y1) => { const y = Math.max(y0, Math.min(y1, p[1])); return Math.hypot(p[0], p[1] - y, p[2]); };
// the blows whose weapon is drawn by the effects (a thorn rope, a swung chain, coals) or which are a run: their pictures are looked at by hand
const BY_HAND = { lash: 'the thorn rope is drawn by nightfx.js', chain: 'the chain is drawn by forgefx.js', dive: 'the bat itself', sweep: 'the light of the queen' };
const SH = [[0, 0], [24, 0], [-24, 0], [0, 40], [0, -40], [20, 30], [-20, 30]];   // cm on the board of the shield
/** one blow at one distance -> { hit = tick of the count, T = distance of the weapon from his body, tick by tick } */
function play(kind, who, row, d) {
  const K = X.KINDS[kind], as = X.asset(K.model), sim = new X.Sim(X.flatArena(6000, 6000, [{ kind, ...(who ? { brother: who } : {}), x: d, z: 0, active: true }]), {}), e = sim.enemies[0], h = sim.hero;
  const wid = K.weapon ?? cast.CARRIES?.[K.model]?.R ?? null, wp = !who && wid ? { id: wid, gpu: { tris: 0 }, grip: K.grip ?? cast.CARRIES?.[K.model]?.grip?.[wid] ?? cast.GRIPS?.[wid] ?? cast.GRIPS?.blade } : null;
  const ch = new X.Actor3D(as, wp, { height: K.height, grip: who ? undefined : K.grip ?? wp?.grip, scale: K.scale }); if (who) { ch.who = who; ch.wield(thing(BRO[who]?.R), thing(BRO[who]?.L)); }
  let hit = -1, n = 0; sim._hurt = () => { if (hit < 0) hit = n; return false; }; const still = () => { h.x = 0; h.z = 0; h.hp = h.hpMax; h.ifr = 0; };
  for (let i = 0; i < 20; i++) { e.cd = 9; e.x = d; e.z = 0; e.dirX = -1; e.dirZ = 0; still(); sim.update(DT, { mx: 0, mz: 0 }); sim.stop = 0; X.driveActor(ch, e, DT); } e.x = d; e.z = 0; e.dirX = -1; e.dirZ = 0; sim.startAttack(e, row);
  const shield = who && !!BRO[who]?.L && !BRO[who]?.R, armed = who ? !!BRO[who]?.R && !/push/.test(row.id) : !!wp && !/shoulder|stamp|kick/.test(row.id), J = ['handR', 'handL', 'head', 'forearmR', 'forearmL'].map((b) => ch.rig.key.get(b)).filter((j) => j != null), o = [0, 0, 0], T = [];
  for (n = 0; n < 220 && e.state === 'attack'; n++) {
    still(); sim.update(DT, { mx: 0, mz: 0 }); sim.stop = 0; still(); X.driveActor(ch, e, DT); const M = ch.place(e.x, e.y, e.z); let m = 1e9;
    if (armed && ch.weaponMatrix(M)) { const tip = ch.grip.tip ?? cast.GRIPS?.[wid]?.tip ?? 60; for (let u = 0; u <= 12; u++) { ch.weaponPoint(tip * u / 12, o); m = Math.min(m, seg(o, 8, 100)); } }   // (the shaft counts too: a man who stands close is struck by it)
    else for (const j of J) { const R = ch.rig.world, x = R[j * 16 + 12], y = R[j * 16 + 13], z = R[j * 16 + 14]; o[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; o[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; o[2] = M[2] * x + M[6] * y + M[10] * z + M[14]; m = Math.min(m, seg(o, 8, 100)); }
    if (shield && ch.offMatrix(M)) { const W = ch.offM; for (const [x, y] of SH) { o[0] = W[0] * x + W[4] * y + W[12]; o[1] = W[1] * x + W[5] * y + W[13]; o[2] = W[2] * x + W[6] * y + W[14]; m = Math.min(m, seg(o, 8, 100)); } }   // (Dit: the board of his shield)
    T.push(m); if (hit >= 0 && n > hit + 14) break;
  }
  return { hit, T };
}
const JOBS = [], same = new Set(); for (const kind in X.KINDS) { const K = X.KINDS[kind]; if (same.has(K)) continue; same.add(K); if (K.forms) for (const w in K.forms) JOBS.push([kind, w, K.forms[w]]); else JOBS.push([kind, null, K]); }
let bad = 0, good = 0, hand = 0; const seen = new Set();
for (const [kind, who, K] of JOBS) {
  const name = who ?? kind; if (only && !only.includes(name)) continue; let e = null; try { e = new X.Sim(X.flatArena(900, 900, [{ kind, ...(who ? { brother: who } : {}), x: 200, z: 0, active: true }]), {}).enemies[0]; X.asset(X.KINDS[kind].model); } catch { continue; }
  const rows = new Set([...(e?.def.attacks ?? []), ...(K.attacks ?? []), ...(K.mad ?? []), ...Object.values(K.moves ?? {})].filter((a) => a && a.id && (a.box || a.arc || a.radius) && !a.shot && !a.pulse && !a.summon && a.kind !== 'cast' && !a.charge && !a.coals && !a.bind && !a.rings && !a.dance && !a.air && !a.bloom));
  for (const a of rows) {
    const key = name + ' ' + a.id + ' ' + a.clip; if (seen.has(key)) continue; seen.add(key); if (BY_HAND[a.id]) { hand++; if (V) console.log('hand', key.padEnd(34), BY_HAND[a.id]); continue; }
    const r0 = K.r ?? X.KINDS[kind].r ?? 20, reach = a.box ? a.box.f1 : a.arc ? a.arc.r : (a.radius.fwd ?? 0) + a.radius.r, near = r0 + 22, far = Math.max(near + 6, Math.min(Array.isArray(a.range) ? a.range[1] : a.range || reach, reach) * 0.92), L = []; let worst = 0, off = 0, none = 0;
    const hi = Array.isArray(a.range) ? a.range[1] : 0, lo = Array.isArray(a.range) ? a.range[0] : 0;   // (a blow that is begun from afar is measured from there: he comes on while it counts)
    for (const d of a.radius ? [near] : hi ? [Math.max(near, lo + 4), Math.max(near, (lo + hi) / 2), Math.max(near, hi * 0.94)] : [near, (near + far) / 2, far]) { const { hit, T } = play(kind, who, a, d); if (hit < 0) { none++; continue; } let q = hit; for (let i = Math.max(0, hit - 10); i < Math.min(T.length, hit + 13); i++) if (T[i] < T[q] - 0.5) q = i; const miss = T[hit] - T[q]; L.push(`[${d.toFixed(0)}] ${T[hit].toFixed(0)}${q !== hit ? ` (${T[q].toFixed(0)} ${Math.abs(q - hit)} ticks ${q > hit ? 'later' : 'before'})` : ''}`); if (T[hit] > 38 && miss > worst) { worst = miss; off = q - hit; } }
    const no = worst > 30; if (no) bad++; else good++; if (no || V) console.log(no ? 'BAD ' : 'ok  ', key.padEnd(34), '[he stands at] px from his middle at the count:', L.join(' · '), V ? `| reach ${reach} lunge ${a.lunge ?? 0} strike ${a.strike}` : '', none ? `· ${none} distances did not reach him` : '', no ? `-> ${off > 0 ? 'the iron comes ' + off + ' ticks too late: a longer lead (snap / arrive)' : 'the iron has passed ' + -off + ' ticks before: a shorter lead'}` : '');
  }
}
console.log(`${bad ? 'FAIL' : 'OK'}: ${good} blows meet him when they count, ${bad} do not${hand ? `, ${hand} are looked at by hand (tools/v2/blow_look.mjs)` : ''}`); process.exit(bad ? 1 : 0);
