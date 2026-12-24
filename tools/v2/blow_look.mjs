// CONTACT: the blows of the foes as strips of pictures round the tick at which each of them counts (is the weapon where the hunter is when he is hurt?). The hunter stands still and cannot die, the blow is started by hand.
//   TMPDIR=/dev/shm node tools/v2/blow_look.mjs --ch1 <saves of chapter 1> --ch2 <saves of chapter 2> --ch5 <saves of chapter 5> --out <dir> [--only skeleton_soldier,mirror_maid,rolf] [--every 2] [--before 12] [--n 15] [--gap 0.8] [--device fold_open]
// One sheet a blow: <out>/<kind>_<id>.jpg; the picture whose words begin with * is the first one after the count. (python3 + PIL). The numbers without pictures: tools/v2/blow_check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openGame, argsOf } from './chapter4_page.mjs';
const A = argsOf(process.argv.slice(2)), OUT = path.resolve(String(A.out)), only = A.only ? String(A.only).split(',') : null, EV = +(A.every ?? 2), BEF = +(A.before ?? 12), N = +(A.n ?? 15), W = 300, H = 300; fs.mkdirSync(OUT, { recursive: true });
const find = (dir, end) => { const f = fs.readdirSync(dir).find((n) => n.replace(/^\d+_/, '') === end + '.json'); return f ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null; };
// kind, chapter, save
const F = [['skeleton_soldier', 1, 'ev_street_enter'], ['plague_corpse', 1, 'ev_past_street'], ['ghost_f', 1, 'ev_square_enter_now'], ['gravekeeper_armor', 1, 'ev_elite'], ['mirror_maid', 2, 'ev4_corridor_east'], ['ghost_nun', 2, 'ev4_cloister'], ['elsebeth', 2, 'ev4_bride_intro'],
  ['chain_smith', 5, 'ev6_yard_now'], ['ember_knight', 5, 'ev6_gate', 'rolf'], ['ember_knight', 5, 'ev6_relief_rolf', 'ian'], ['ember_knight', 5, 'ev6_relief_rolf', 'dit'], ['ember_knight', 5, 'ev6_relief_rolf', 'bern'], ['ember_knight', 5, 'ev6_loren', 'loren'], ['ember_knight', 5, 'ev6_loren', 'markus']];
const G = await openGame({ res: 1, device: String(A.device ?? 'fold_open'), piece: 4 }); let bad = 0;
for (const [kind, ch, sv, who] of F) {
  const name = who ?? kind;
  if (only && !only.includes(name)) continue; const dir = ch === 1 ? A.ch1 : ch === 2 ? A.ch2 : A.ch5; if (!dir) { console.log('skip', name, 'no --ch' + ch); continue; } const raw = find(String(dir), sv); if (!raw) { console.log('MISS', name, 'no save', sv); bad++; continue; }
  const q = raw.save ?? raw; await G.boot(typeof q === 'string' ? q : JSON.stringify(q)); await G.run(340, 'never');
  const rows = await G.ev(([kind, who]) => {
    const g = window.__game, sc = __v2.scene, S = sc.sim, h = S.hero, e = S.enemies.find((q) => q.kind === kind && !q.dead && (who === null || q.brother === who)); if (!e) return { none: [...new Set(S.enemies.map((q) => q.kind))].join(' ') }; const B = sc.W.boxes;
    const shut = (x, z, y) => B.some((b) => b.y1 - y > 96 && b.z1 > z - 330 && b.z0 < z - 14 && b.x0 < x + 26 && b.x1 > x - 26);
    let P = null; for (let r = 0; r < 700 && !P; r += 70) for (let a = 0; a < 8 && !P; a++) { const x = h.x + Math.cos(a * 0.785) * r, z = h.z + Math.sin(a * 0.785) * r, p = __c4.free(x, z, 0, 90); if (p && Math.hypot(p.x - x, p.z - z) < 40 && !shut(p.x, p.z, 0) && __c4.free(p.x + 130, p.z, 0, 60)) P = p; } if (!P) P = { x: h.x, z: h.z };
    for (const q of S.enemies) if (q !== e) { q.active = false; q.x = -9999; q.dead = true; } sc.hud.draw = () => {}; const up = S.constructor.prototype.update, K = (window.__bl = { e, P, idle: true });
    S.update = function (dt, inp) { inp.mx = inp.mz = 0; inp.attack = inp.skill = inp.roll = inp.guard = inp.jump = false; this.hero.hp = this.hero.hpMax; if (K.idle) { e.cd = 9; if (e.state === 'attack') this._cancelAttack(e, 0.1); } return up.call(this, dt, inp); };
    K.set = (k, gap) => { S.shots.length = 0; h.hurtT = 0; h.inv = 0; const a = e.def.attacks[k], d = Math.min(a.box ? Math.max(48, a.box.f1 * gap) : a.radius ? Math.max(40, (a.radius.fwd ?? 0) + a.radius.r * 0.4) : a.range * gap, 200); h.x = P.x; h.z = P.z; h.vx = h.vz = 0; h.act = null; h.dirX = 1; h.dirZ = 0; e.active = true; e.hid = false; e.dead = false; e.hp = e.def.hp; e.stagger = e.stun = 0; e.x = P.x + d; e.z = P.z; e.y = e.gy = h.y; e.vx = e.vz = 0; e.dirX = -1; e.dirZ = 0; sc.cam.snap = true; };
    K.go = (k) => { e.dirX = -1; e.dirZ = 0; K.idle = false; S.startAttack(e, e.def.attacks[k]); }; const seen = new Set(); return { rows: e.def.attacks.map((a, k) => ({ k, id: a.id, w: e.def.attacks[k].windup, no: !!(a.dance || a.bloom || a.bind || a.cast || a.kind === 'cast') || seen.has(a.id) || !seen.add(a.id) })) };
  }, [kind, who ?? null]);
  if (rows.none !== undefined) { console.log('MISS', name, 'there are:', rows.none); bad++; continue; }
  for (const r of rows.rows) {
    if (r.no) continue; await G.ev(([k, g]) => { window.__bl.idle = true; window.__bl.set(k, g); }, [r.k, +(A.gap ?? 0.8)]); await G.run(50, 'never'); await G.ev(([k, g]) => { window.__bl.set(k, g); window.__bl.go(k); }, [r.k, +(A.gap ?? 0.8)]);
    const w = await G.ev(() => window.__bl.e.atk?.windup ?? 0), first = Math.max(1, Math.round(w * 60) - BEF); await G.run(first, 'never'); const files = [], L = []; let was = false;
    for (let i = 0; i < N; i++) {
      if (i > 0) await G.run(EV, 'never'); const s = await G.ev(() => { const sc = __v2.scene, e = window.__bl.e, h = sc.sim.hero, p = {}; __game.render(); sc.project((e.x + h.x) / 2, h.y + 70, h.z, p); return { x: p.x, y: p.y, ph: e.phase, st: e.state, t: +(e.stateT ?? 0).toFixed(2), clip: e._a3?.anim.cur?.name ?? '', ct: +(e._a3?.anim.t ?? 0).toFixed(2), w: innerWidth, h: innerHeight }; });
      const f = path.join(OUT, `_${name}_${r.id}_${String(i).padStart(2, '0')}.jpg`), on = s.ph !== 'windup'; await G.page.screenshot({ path: f, type: 'jpeg', quality: 88, clip: { x: Math.max(0, Math.min(s.w - W, s.x - W / 2)), y: Math.max(0, Math.min(s.h - H, s.y - H / 2)), width: W, height: H } }); files.push(f); L.push(`${on && !was ? '* ' : ''}${s.st} ${s.ph} ${s.t} | ${s.clip} ${s.ct}`); was = was || on;
    }
    execFileSync('python3', ['-c', 'import sys,json\nfrom PIL import Image,ImageDraw\no=sys.argv[1];T=json.loads(sys.argv[2]);L=sys.argv[3:];w=360;I=[Image.open(p).convert("RGB") for p in L];h=int(I[0].height*w/I[0].width);S=Image.new("RGB",(5*w,h*((len(I)+4)//5)))\nfor i,m in enumerate(I):\n t=m.resize((w,h),Image.LANCZOS);ImageDraw.Draw(t).text((5,4),T[i],fill=(255,255,0) if T[i][0]!="*" else (120,255,120));S.paste(t,(i%5*w,i//5*h))\nS.save(o,quality=88)', path.join(OUT, `${name}_${r.id}.jpg`), JSON.stringify(L), ...files]); for (const f of files) fs.unlinkSync(f);
    console.log('ok  ', name, r.id, 'wind-up', w);
  }
}
console.log('page errors', JSON.stringify(G.errors.slice(0, 4))); await G.close(); process.exit(bad || G.errors.length ? 1 : 0);
