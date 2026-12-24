// PIECE 4: how the captain stands against the shield, in Node: the gap between the shield's front and his iron (px; < 0 = inside), part by part, at moments of the shove's one clock.
//   node tools/v2/bran_fit.mjs [px between the two]   (exit 1 when the nearest iron is more than 6 px off or more than 6 px in, from 0.09 s on)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { readGLB } from './char3d_glbio.mjs'; import { buildModel } from '../../src/v2/char3d/glb.js'; import { Rig } from '../../src/v2/char3d/skel.js'; import { clipsFromGroup } from '../../src/v2/game/animlib.js';
import { bodyClips } from '../../src/v2/char3d/clips2.js'; import { oathClips } from '../../src/v2/char3d/oathclips.js'; import * as K from '../../src/v2/game/cast.js'; import { layPoses } from '../../src/v2/play/branposes.js'; 
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets/v2/char3d/'), DT = 1 / 60, ix = JSON.parse(fs.readFileSync(D + 'clips/index.json', 'utf8')), L = {}; for (const g of ix.groups) Object.assign(L, clipsFromGroup(buildModel(readGLB(D + 'clips/' + g.file)), ix));
const actor = (id, height) => { const model = buildModel(readGLB(D + id + '.glb')), rig = new Rig(model), clips = { ...L }; Object.assign(clips, bodyClips(id, rig, model, clips)); Object.assign(clips, oathClips(id, rig, clips)); const R = K.CARRIES[id]?.R; return new K.Actor3D({ id, model, clips, gpu: {}, height: rig.maxY - rig.minY }, R ? { id: R, gpu: {}, grip: K.GRIPS[R] } : null, height ? { height } : {}); };
const GAP = +(process.argv[2] ?? 62), A = actor('bran'), B = actor('gareth', 2.4); layPoses(A, 'bran'); layPoses(B, 'captain');
const FZ = [[0, 12.5], [8, 10.6], [16, 6.5], [24, 3.7], [29, 1]], front = (x) => { x = Math.abs(x); for (let i = 1; i < FZ.length; i++) if (x <= FZ[i][0]) { const a = FZ[i - 1], b = FZ[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 1; };
const names = B.asset.model.skin.names ?? [], part = names.map((n, i) => { for (const [k, v] of B.rig.key) if (v === B.asset.model.skin.joints[i]) return k; return n; });
let bad = 0, prev = null;
for (const t of [0.0, 0.09, 0.2, 0.3, 0.45, 0.62, 0.9, 1.2, 1.6]) {
  for (const [a, n, w] of [[A, 'brace', 'guard'], [B, 'press', 'one']]) { a.rig.hold.want = w; a.anim.lock = 0; a.anim.play(n, { fade: 0, time: t, speed: 0 }); for (let i = 0; i < 40; i++) a.anim.update(DT); if (Math.abs(a.anim.t - t) > 0.02) { a.anim.t = t; a.anim.update(0.0001); } }
  const W = A.offMatrix(A.place(0, 0, 0, 1, 0)), s2 = W[0] ** 2 + W[1] ** 2 + W[2] ** 2, s = Math.sqrt(s2), M = B.place(GAP, 0, 0, -1, 0), J = B.rig.jm, best = {};
  for (const p of B.asset.model.prims) for (let i = 0; i < p.pos.length / 3; i++) {
    let x = 0, y = 0, z = 0, bw = 0, bj = 0; const a = p.pos[i * 3], b = p.pos[i * 3 + 1], c = p.pos[i * 3 + 2]; for (let k = 0; k < 4; k++) { const w = p.weights[i * 4 + k]; if (!w) continue; const q = p.joints[i * 4 + k], j = q * 12; if (w > bw) { bw = w; bj = q; } x += w * (J[j] * a + J[j + 1] * b + J[j + 2] * c + J[j + 3]); y += w * (J[j + 4] * a + J[j + 5] * b + J[j + 6] * c + J[j + 7]); z += w * (J[j + 8] * a + J[j + 9] * b + J[j + 10] * c + J[j + 11]); }
    const X = M[0] * x + M[4] * y + M[8] * z + M[12] - W[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13] - W[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14] - W[14], lx = (W[0] * X + W[1] * Y + W[2] * Z) / s2, ly = (W[4] * X + W[5] * Y + W[6] * Z) / s2, lz = (W[8] * X + W[9] * Y + W[10] * Z) / s2, tip = ly < -30 ? 29 * (1 - (-30 - ly) / 46) : 29;
    if (Math.abs(lx) < tip && ly > -74 && ly < 62) { const d = (lz - front(lx)) * s, k = part[bj]; if (d > -45 && (best[k] === undefined || d < best[k][0])) best[k] = [d, lx | 0, ly | 0]; }
  }
  const m = Math.min(...Object.values(best).map((v) => v[0])); if (t >= 0.09 && !(Math.abs(m) <= 6)) bad++;
  const ft = (a, x, sg) => ['footL', 'footR'].map((k) => { const o = a.rig.key.get(k) * 16, w = a.rig.world; return [x + sg * w[o + 14] * a.scale, w[o + 13] * a.scale, sg * w[o + 12] * a.scale].map((v) => +v.toFixed(1)); });
  const F = [...ft(A, 0, 1), ...ft(B, GAP, -1)], sl = prev ? F.map((q, i) => Math.hypot(q[0] - prev[i][0], q[2] - prev[i][2]).toFixed(1)).join('/') : ''; prev = F; const hd = (a) => (a.rig.world[a.rig.key.get('head') * 16 + 13] * a.scale).toFixed(0);
  console.log(t.toFixed(2), 'nearest', m.toFixed(1), '|', Object.entries(best).sort((a, b) => a[1][0] - b[1][0]).slice(0, 7).map(([k, v]) => `${k} ${v[0].toFixed(0)}@${v[1]},${v[2]}`).join(' '), '| shield y', (W[13] - 73.9 * s).toFixed(0) + '..' + (W[13] + 61.9 * s).toFixed(0), 'x', W[12].toFixed(0), 'heads', hd(A), hd(B), 'feet', JSON.stringify(F), sl);
}
console.log(bad ? `bran_fit: ${bad} moments out of 6 px` : 'bran_fit: all within 6 px'); process.exitCode = bad ? 1 : 0;
if (process.argv.includes('--hands')) for (const k of ['armR', 'forearmR', 'handR', 'armL', 'forearmL', 'handL', 'hips']) { const o = B.rig.key.get(k) * 16, w = B.rig.world; console.log(k, [w[o + 12], w[o + 13], w[o + 14]].map((v) => (v / 1.3333).toFixed(2)).join(' ')); }
