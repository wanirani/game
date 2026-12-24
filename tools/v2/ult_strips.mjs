// The great blow 「만월의 종」 and the bell's blow as strips of pictures (ULT, lane SHOW), with the hand of the page tools: he is set among enemies, his moon is filled, the key is pressed.
//   node tools/v2/ult_strips.mjs --ch1 <saves of chapter 1> --ch2 <saves of chapter 2> --out <dir> [--only square,queen] [--bell] [--device fold_open] [--tier low] [--every 6] [--n 40] [--film] [--bare]
// Pictures <out>/<place>_<nn>.jpg, one sheet a place <out>/<place>.jpg; --film: every 2nd tick, <out>/<place>.mp4 (30 pictures a second). NOT honest play: he cannot die and his moon is given.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openGame, argsOf } from './chapter4_page.mjs';
const A = argsOf(process.argv.slice(2)), OUT = path.resolve(String(A.out)), only = A.only ? String(A.only).split(',') : null, film = !!A.film, EV = film ? 2 : Number(A.every ?? 6), N = Number(A.n ?? (film ? 105 : 36)); fs.mkdirSync(OUT, { recursive: true });
const find = (dir, end) => { const f = fs.readdirSync(dir).find((n) => n.replace(/^\d+_/, '') === end + '.json'); return f ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null; };
const F = [['square', 1, 'ev_square_enter_now', {}], ['graveyard', 1, 'ev_graveyard_enter', {}], ['vault', 1, 'ev_oss_coffins', {}], ['arena', 1, 'ev_oss_arena', {}], ['queen', 1, 'ev_boss_intro', { boss: true, wait: 60 }], ['hill', 2, 'ev4_hill_enter', {}], ['corridor', 2, 'ev4_corridor_east', { kind: 'mirror_maid' }], ['bride', 2, 'ev4_bride_intro', { boss: true, wait: 60 }], ['street', 1, 'ev_street_enter', {}]];
const G = await openGame({ root: String(A.root ?? '.'), res: Number(A.res ?? 1), device: String(A.device ?? 'fold_open'), extra: A.tier ? '&v2tier=' + A.tier : '' }), bad = [];
for (const [name, ch, sv, o] of F) {
  if (only && !only.includes(name)) continue; const raw = find(String(ch === 1 ? A.ch1 : A.ch2), sv); if (!raw) { bad.push(name); console.log('MISS', name, sv); continue; }
  { const q = raw.save ?? raw; await G.boot(typeof q === 'string' ? q : JSON.stringify(q)); }
  const at = await G.ev(([o]) => {
    const sc = __v2.scene, S = sc.sim, h = S.hero; let L = S.enemies.filter((e) => !e.dead && e.state !== 'dead' && (!o.boss || e.def.boss) && (!o.kind || e.kind === o.kind)); if (!L.length) return null;
    L.sort((a, b) => (a.hid ? 1 : 0) - (b.hid ? 1 : 0) || Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)); const e0 = L[0]; let P = null; for (const [dx, dz] of [[130, 40], [-130, -30], [130, -30], [-110, 90], [110, 90], [0, 130]]) { const q = __c4.free(e0.x + dx, e0.z + dz, 0, 60); if (q) { P = q; break; } } if (!P) P = { x: e0.x, z: e0.z };
    const near = L.filter((e) => Math.hypot(e.x - e0.x, e.z - e0.z) < 420), at0 = near.map((e) => [e.x, e.z]); for (const e of L) e.active = false; __c4.put(P.x, P.z, 0, 160);
    window.__us = { go() { near.forEach((e, i) => { e.active = true; e.hid = false; e.x = at0[i][0]; e.z = at0[i][1]; }); }, press(bell) { const up = S.update.bind(S); h.reso = h.resoMax; let one = true; const tag = S.update; S.update = function (dt, inp) { if (one) { one = false; if (bell) inp.bell = true; else inp.ult = true; } return tag.call(this, dt, inp); }; } }; return { kind: e0.kind, n: near.length, area: sc.area.id };
  }, [o]);
  if (!at) { bad.push(name); console.log('MISS', name, 'nobody'); continue; }
  await G.run(340, 'never'); for (let i = 0; i < 9; i++) { if (await G.ev((i) => { const sc = __v2.scene; if (!(sc._sil[1] > 0.004)) return true; const h = sc.sim.hero, c = sc.cam, a = i * 2.4, r = 70 + i * 26, q = __c4.free(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r, 0, 50); if (q) __c4.put(q.x, q.z, 0, 160); return false; }, i)) break; await G.run(60, 'never'); }   // (never behind a wall)
  await G.ev(() => window.__us.go()); await G.run(o.wait ?? 50, 'never'); if (A.bare) await G.ev(() => { __v2.scene.hud.draw = () => {}; }); await G.ev((b) => window.__us.press(b), !!A.bell);
  const files = [], info = []; const n = A.bell && !A.n ? (film ? 36 : 16) : N, ev = A.bell && !film && !A.every ? 3 : EV;
  for (let i = 0; i < n; i++) {
    const s = await G.ev((k) => { const sc = __v2.scene, g = window.__game; g._pageHidden = true; for (let j = 0; j < k; j++) { g.tick(1 / 60); const h = sc.sim.hero; h.hp = h.hpMax; } g.alpha = 1; g.render(); return [sc.sim.hero.act, +sc.sim.hero.actT.toFixed(3), +sc.ult.t.toFixed(3), sc.glr.stats.draws, sc.sim.U.n]; }, ev); info.push(s);
    const f = path.join(OUT, `${name}_${String(i).padStart(3, '0')}.jpg`); await G.page.screenshot({ path: f, type: 'jpeg', quality: 88 }); files.push(f);
  }
  if (film) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(OUT, name + '_%03d.jpg'), '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', path.join(OUT, name + (A.bell ? '_bell' : '') + '.mp4')]);
  else execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image,ImageDraw\no=sys.argv[1];T=sys.argv[2].split(",");L=sys.argv[3:];w=560;I=[Image.open(p).convert("RGB") for p in L];h=int(I[0].height*w/I[0].width);S=Image.new("RGB",(4*w,h*((len(I)+3)//4)))\nfor i,m in enumerate(I):\n t=m.resize((w,h),Image.LANCZOS);ImageDraw.Draw(t).text((6,h-16),T[i],fill=(255,255,0));S.paste(t,((i%4)*w,(i//4)*h))\nS.save(o,quality=88)', path.join(OUT, name + '.jpg'), info.map((q) => q[2]).join(','), ...files]);
  console.log('ok', name, JSON.stringify(at), 'draws', Math.max(...info.map((q) => q[3])), 'reached', Math.max(...info.map((q) => q[4])), JSON.stringify(info.filter((_, i) => i % 6 === 0)));
}
console.log('page errors', JSON.stringify(G.errors.slice(0, 5))); await G.close(); process.exit(0);
