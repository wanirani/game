// HANDS: whole people in their clips, for a look without a browser: node tools/v2/hands_pose.mjs out.json id:clip:t[:hold] ...   then  python3 tools/v2/hands_look.py --pose out.json out.png [--size 420] [--views front,side,half] [--crop full|up|hand]
// Each body is run through its clip from its beginning by the game's own Actor3D (hands.js included) up to t seconds. hold = whip | <weapon file> (right hand) | lamp=<file> (left hand). --root <older tree>
import fs from 'node:fs';
import { loadTree } from './body3d_check.mjs';
import { readGLB } from './char3d_glbio.mjs';
const av = process.argv.slice(2), ri = av.indexOf('--root'), root = ri >= 0 ? av.splice(ri, 2)[1] : new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const [out, ...rows] = av, X = await loadTree(root), { GRIPS } = await import(root + '/src/v2/game/cast.js'), { seatOf } = await import(root + '/src/v2/char3d/seats.js'), res = [];
for (const r of rows) {
  const [id, clip, ts, hold = ''] = r.split(':'), as = X.asset(id), left = hold.startsWith('lamp=') ? hold.slice(5) : null, w = hold && hold !== 'whip' && !left ? { gpu: { tris: 0 }, grip: id === 'sera' ? X.KITS.sera.grip : GRIPS[hold] ?? GRIPS.blade } : null;
  const ch = new X.Actor3D(as, w, left ? { off: { tris: 0 } } : {}); if (hold === 'whip') ch.grasp = 1; if (clip.startsWith('seat_')) seatOf(ch, clip.slice(5)); if (!as.clips[clip]) { console.log('no clip', id, clip, Object.keys(as.clips).join(' ')); continue; }
  ch.anim.play(clip, { fade: 0, restart: true }); const n = Math.round(+ts * 60); for (let i = 0; i <= n; i++) ch.anim.update(i ? 1 / 60 : 0);
  const M = new Float32Array(16); M[0] = M[5] = M[10] = M[15] = 1; const o = { id, clip, t: +ts, hold, file: `${root}/assets/v2/char3d/${id}.glb`, jm: Array.from(ch.rig.jm), hands: ch.rig.hands ? [ch.rig.hands.R.s, ch.rig.hands.R.g, ch.rig.hands.L.s, ch.rig.hands.L.g].map((v) => +v.toFixed(2)) : null };
  if (hold === 'whip' || w) { ch.weaponMatrix(M); o.W = Array.from(ch.WM); o.wf = w ? `${root}/assets/v2/char3d/${hold}.glb` : 'whip'; } if (left) { o.W = Array.from(ch.offMatrix(M)); o.wf = `${root}/assets/v2/char3d/${left}.glb`; }
  if (/^(seat_|sit_)/.test(clip)) o.table = [43 / 58, 18 / 58];   // the board as seats.js has it (m): its height, its near edge
  res.push(o);
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(res.map((o) => `${o.id}:${o.clip}:${o.t} ${o.hands ?? 'old hands'}`).join('\n'));
