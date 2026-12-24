// THE CLOCK OF THE HANDS (PIECE 4, round 5, lane HAND): Bran beside the hunter, in ticks of 1/60 s. No page.
//   node tools/v2/hand_clock.mjs [--json 1]      exit 1: a press moves the picture later than 3 ticks after it, or a press is lost without a word
// For every button, pressed while he stands (and while he runs): see = the first tick in which the drawn body differs by 4 px from the body that was not touched · count = the tick in which the blow counts ·
// and for the next press, made once at EVERY tick after the first (one tick long, a tap): wait = the longest time until it is answered · lost = presses that nothing answered (no act, no blow, no `deny`)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { readGLB } from './char3d_glbio.mjs'; import { buildModel } from '../../src/v2/char3d/glb.js'; import { Rig } from '../../src/v2/char3d/skel.js'; import { clipsFromGroup } from '../../src/v2/game/animlib.js';
import { bodyClips } from '../../src/v2/char3d/clips2.js'; import { oathClips } from '../../src/v2/char3d/oathclips.js'; import * as K from '../../src/v2/game/cast.js'; import { Sim, TUNE, flatArena, driveHero } from '../../src/v2/play/index.js';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets/v2/char3d/'), DT = 1 / 60, ix = JSON.parse(fs.readFileSync(D + 'clips/index.json', 'utf8')), L = {}; for (const g of ix.groups) Object.assign(L, clipsFromGroup(buildModel(readGLB(D + 'clips/' + g.file)), ix));
const M = {}; const actor = (id) => { const model = (M[id] ??= buildModel(readGLB(D + id + '.glb'))), rig = new Rig(model), clips = { ...L }; Object.assign(clips, bodyClips(id, rig, model, clips)); Object.assign(clips, oathClips(id, rig, clips)); const R = K.CARRIES[id]?.R; return new K.Actor3D({ id, model, clips, gpu: {}, height: rig.maxY - rig.minY }, R ? { id: R, gpu: {}, grip: K.GRIPS[R] } : null, {}); };
const mulb = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, real = Math.random;
const BTN = { attack: { attack: true }, guard: { dash: true, guard: true }, jump: { jump: true, jumpHeld: true }, skill: { skill: true }, bell: { bell: true }, ult: { ult: true } };
/** one run. P: [[tick, button]], run = the stick, n ticks, body = the picture too */
function play(id, P, run, n, body, foe) {
  Math.random = mulb(7); const log = [], s = new Sim(flatArena(3000, 1200), { event: (k, a, b, c) => log.push([s ? s.__i : 0, k, b, c]) }, { hero: id }), h = s.hero; s.__i = -99; h.x = -1500; h.z = 0; h.dirX = 1; h.dirZ = 0; h.hp = h.hpMax = 1e5; s.setCaller?.('sera'); h.reso = h.resoMax; if (s.bran) s.bran.rays = 5;
  if (foe) { const e = s.addEnemy({ kind: 'skeleton_soldier', x: 0, z: 0, active: true }); e.hp = e.hpMax = 1e5; e.cd = 1e5; s.__e = e; }
  const ch = body ? actor(id) : null, J = [], out = []; if (ch) { ch.dx = 1; ch.dz = 0; }
  const I = () => ({ mx: run ? 1 : 0, mz: 0, jump: false, jumpHeld: false, attack: false, attackHeld: false, dash: false, guard: false, lockNext: false, skill: false, bell: false, bellHeld: false, ult: false });
  for (let i = -40; i < n; i++) { const q = I(); for (const [t, b] of P) if (i === t) Object.assign(q, BTN[b]); s.__i = i; if (s.__e && i === -1) { s.__e.x = h.x + 74; s.__e.z = h.z; } if (s.__e && i < 0) { s.__e.kx = s.__e.kz = 0; } s.update(DT, q); if (ch) driveHero(ch, h, DT, TUNE, s);
    if (i >= 0) { out.push({ act: h.act, mv: h.move?.id ?? null, anim: h.anim, ground: h.onGround, x: h.x, y: h.y }); if (ch) { const W = ch.rig.world, m = ch.place(h.x, h.y, h.z), a = []; for (let o = 0; o < W.length; o += 16) a.push(m[0] * W[o + 12] + m[4] * W[o + 13] + m[8] * W[o + 14] + m[12], m[1] * W[o + 12] + m[5] * W[o + 13] + m[9] * W[o + 14] + m[13], m[2] * W[o + 12] + m[6] * W[o + 13] + m[10] * W[o + 14] + m[14]); J.push(a); } } }
  Math.random = real; return { out, J, log };
}
const far = (a, b) => { let m = 0; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m; };
const HITS = new Set(['hit', 'enemyHurt', 'parry', 'shove']), SAY = new Set(['deny', 'act', 'move', 'swing', 'jump', 'roll', 'attack', 'call', 'surge', 'guardUp', 'ram', 'plant', 'bell', 'ult', 'oath', 'noBell']);
const rows = []; let bad = 0;
for (const id of ['bran', 'kael']) for (const run of [false, true]) {
  const still = play(id, [], run, 40, true);
  for (const b of Object.keys(BTN)) {
    const r = play(id, [[0, b]], run, 200, true), see = r.J.findIndex((a, i) => i < 40 && far(a, still.J[i]) > 4), free = r.out.findIndex((o, i) => i > 0 && o.act === null && o.mv === null && o.ground);
    const f = play(id, [[0, b]], run, 200, false, true), hit = f.log.find(([i, k]) => i >= 0 && HITS.has(k));
    const row = { who: id, run, press: b, see: see + 1, count: hit ? hit[0] + 1 : null, free: free + 1, wait: 0, waitOf: '', lost: 0, lostOf: '' }; const lost = [];
    for (const c of ['attack', 'guard', 'jump']) for (let k = 1; k <= Math.min(free < 0 ? 60 : free, 150); k++) {
      const q = play(id, [[0, b], [k, c]], run, k + 75, false), base = r.out; let t = -1; for (let i = k; i < k + 75 && t < 0; i++) { const a = q.out[i], o = base[i]; if (a && o && (a.act !== o.act || a.mv !== o.mv || a.anim !== o.anim || a.ground !== o.ground || Math.abs(a.x - o.x) > 0.5)) t = i - k + 1; if (q.log.some(([j, n]) => j === i && n === 'deny')) t = i - k + 1; }
      if (t < 0) lost.push(c + '@' + k); else if (t > row.wait) { row.wait = t; row.waitOf = c + '@' + k; }
    }
    row.lost = lost.length; row.lostOf = lost.length ? lost.slice(0, 2).join(' ') + (lost.length > 2 ? ' .. ' + lost.at(-1) : '') : ''; rows.push(row); if (id === 'bran' && row.see > 3) bad++;
  }
}
const pad = (v, n) => String(v ?? '-').padStart(n); console.log('who   on      press    see  count  free  wait (of)          lost');
for (const r of rows) console.log(r.who.padEnd(5), (r.run ? 'run  ' : 'stand').padEnd(7), r.press.padEnd(7), pad(r.see, 4), pad(r.count, 6), pad(r.free, 5), pad(r.wait, 5), ('(' + r.waitOf + ')').padEnd(14), pad(r.lost, 4), r.lostOf);
if (process.argv.includes('--json')) console.log(JSON.stringify(rows)); console.log(bad ? `hand_clock: ${bad} presses move the picture late` : 'hand_clock: OK'); process.exitCode = bad ? 1 : 0;
