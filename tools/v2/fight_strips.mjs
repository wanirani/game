// Fights as strips of pictures, for eyes that judge blows, bodies and lights: a simple hand walks to the nearest enemy and strikes, a picture every few ticks.
//   node tools/v2/fight_strips.mjs --ch1 <saves of chapter 1> --ch2 <saves of chapter 2> --out <dir> [--only a,b] [--root <tree>] [--every 5] [--n 16] [--device fold_open]
// NOT honest play: the hero is set down near the enemies and cannot die. Pictures: <out>/<fight>_<nn>.jpg, one sheet a fight: <out>/<fight>.jpg (python3 + PIL).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openGame, argsOf } from './chapter4_page.mjs';
const A = argsOf(process.argv.slice(2)), OUT = path.resolve(String(A.out)), only = A.only ? String(A.only).split(',') : null, EV = Number(A.every ?? 5), N = Number(A.n ?? 16); fs.mkdirSync(OUT, { recursive: true });
const find = (dir, end) => { const f = fs.readdirSync(dir).find((n) => n.replace(/^\d+_/, '') === end + '.json'); return f ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null; };
// name, chapter, save, { kind: only this enemy, wait: ticks before the first picture, call: the skill at these pictures, hp: the boss's life as a share, far: how near he is set }
const F = [
  ['street', 1, 'ev_street_enter', {}], ['square', 1, 'ev_square_enter_now', {}], ['past_street', 1, 'ev_past_street', {}], ['bats', 1, 'ev_bats', {}], ['elite', 1, 'ev_elite', {}], ['coffins', 1, 'ev_oss_coffins', {}], ['arena', 1, 'ev_oss_arena', { call: [5] }],
  ['queen', 1, 'ev_boss_intro', { boss: true, wait: 60 }], ['queen_low', 1, 'ev_boss_back', { boss: true, wait: 90 }],
  ['hill', 2, 'ev4_hill_enter', { call: [6] }], ['cloister', 2, 'ev4_cloister', {}], ['maids', 2, 'ev4_corridor_east', {}], ['ward', 2, 'ev4_ward_burst', {}], ['chapel_sera', 2, 'ev4_candles_1', { call: [3] }], ['bride', 2, 'ev4_bride_face', { boss: true, wait: 60 }], ['bride_low', 2, 'ev4_bride_face', { boss: true, hp: 0.35, wait: 120 }],
];
const G = await openGame({ root: A.root ? String(A.root) : null, res: 1, device: String(A.device ?? 'fold_open') }), bad = [];
for (const [name, ch, sv, o] of F) {
  if (only && !only.includes(name)) continue; const dir = String(ch === 1 ? A.ch1 : A.ch2), raw = find(dir, sv); if (!raw) { bad.push(name + ': no save ' + sv); console.log('MISS', name, sv); continue; }
  await G.boot(raw.save ?? JSON.stringify(raw));
  const at = await G.ev(([o]) => {
    const g = window.__game, sc = __v2.scene, S = sc.sim, h = S.hero, live = () => S.enemies.filter((e) => !e.dead && e.state !== 'dead' && (!o.boss || e.def.boss)); let L = live(); if (!L.length) return null;
    L.sort((a, b) => (a.hid ? 1 : 0) - (b.hid ? 1 : 0) || Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)); const e0 = L[0]; for (const e of L) if (e === e0 || Math.hypot(e.x - e0.x, e.z - e0.z) < 420) { e.active = true; e.hid = false; }
    __c4.put(e0.x - 150, e0.z - 20, 0, 160); if (o.hp) e0.hp = Math.round(e0.def.hp * o.hp); const F = (window.__fs = { t: 0, call: false }), up = S.constructor.prototype.update;
    S.update = function (dt, inp) { const H = this.hero; F.t++; let b = null, d = 1e9; for (const e of this.enemies) if (!e.dead && e.state !== 'dead' && !e.hid && e.active) { const q = Math.hypot(e.x - H.x, e.z - H.z); if (q < d) { d = q; b = e; } } if (b) { const dx = (b.x - H.x) / (d || 1), dz = (b.z - H.z) / (d || 1); if (d > 105) { inp.mx = dx; inp.mz = dz; } else if (F.t % 13 === 0) { H.dirX = dx; H.dirZ = dz; inp.attack = true; } if (F.call) { F.call = false; H.dirX = dx; H.dirZ = dz; H.callCd = 0; H.reso = Math.max(H.reso ?? 0, 3); inp.skill = true; } } return up.call(this, dt, inp); };
    return { kind: e0.kind ?? e0.def?.id, n: L.length, area: sc.area.id };
  }, [o]);
  if (!at) { bad.push(name + ': nobody to fight'); console.log('MISS', name); continue; }
  await G.run(o.wait ?? 24, 'never'); const files = [];
  for (let i = 0; i < N; i++) { if (o.call?.includes(i)) await G.ev(() => { window.__fs.call = true; }); await G.run(EV, 'never'); const f = path.join(OUT, `${name}_${String(i).padStart(2, '0')}.jpg`); await G.page.screenshot({ path: f, type: 'jpeg', quality: 86 }); files.push(f); }
  execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image,ImageDraw\no=sys.argv[1];L=sys.argv[2:];w=620;I=[Image.open(p).convert("RGB") for p in L];h=int(I[0].height*w/I[0].width);S=Image.new("RGB",(4*w,h*((len(I)+3)//4)))\nfor i,m in enumerate(I):\n t=m.resize((w,h),Image.LANCZOS);ImageDraw.Draw(t).text((6,6),str(i),fill=(255,255,0));S.paste(t,((i%4)*w,(i//4)*h))\nS.save(o,quality=86)', path.join(OUT, name + '.jpg'), ...files]);
  console.log('ok  ', name, JSON.stringify(at));
}
console.log(bad.length ? 'MISSING ' + bad.join(' · ') : 'ALL TAKEN', 'page errors', JSON.stringify(G.errors.slice(0, 4))); await G.close(); process.exit(bad.length || G.errors.length ? 1 : 0);
