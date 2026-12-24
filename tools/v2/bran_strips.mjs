// BRAN AND THE CAPTAIN AS STRIPS OF PICTURES (PIECE 4): the test yard of the running game (?piece=4&hero=bran&area=lab2), his hands scripted, a picture every few ticks, cut out round him.
//   node tools/v2/bran_strips.mjs --out <dir> [--only combo,shove] [--every 6] [--device fold_open] [--w 420] [--h 380] [--full] [--res 1] [--dpr 2 = twice as sharp] [--n 20] [--captain gareth]   (gareth: the real captain meets the shield, not the yard's)
// Acts: see ACTS. Prints for the shove: the gap between shield and shoulder (px) a picture. Pictures <out>/<act>.jpg (python3 + PIL).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const A = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, r) => { if (v.startsWith('--')) a.push([v.slice(2), r[i + 1] && !r[i + 1].startsWith('--') ? r[i + 1] : true]); return a; }, []));
const OUT = path.resolve(String(A.out ?? '/tmp/claude-0/v4/bran/strips')), EV = +(A.every ?? 6), W = +(A.w ?? 280), H = +(A.h ?? 230), only = A.only ? String(A.only).split(',') : null; fs.mkdirSync(OUT, { recursive: true });
// foes: [kind, dx, dz, attacks?]; s = script, a list of [from tick, to tick, input]; n = pictures; face = which way he looks at the start
const P = (at, i) => [at, at + 1, i], ACTS = {
  idle: { n: 4, s: [], foes: [] }, run: { n: 10, s: [[0, 99, { mx: 1 }]], foes: [], every: 5 }, turn: { n: 10, s: [[0, 20, { mx: 1 }], [20, 99, { mx: -1 }]], foes: [], every: 5 },
  combo: { n: 14, every: 6, s: [P(2, { attack: true }), P(12, { attack: true }), P(20, { attack: true }), P(28, { attack: true })], foes: [['skeleton_soldier', 70, 0]] },
  guard: { n: 12, every: 5, s: [[2, 3, { dash: true, guard: true }], [3, 60, { guard: true }]], foes: [], blows: [22, 40] },
  walk: { n: 14, every: 5, s: [[2, 3, { mx: 1, dash: true, guard: true }], [3, 45, { mx: 1, guard: true }], [45, 99, { mx: 0, mz: 1, guard: true }]], foes: [], blows: [30, 42] },
  back: { n: 10, every: 5, s: [[0, 1, { mx: -1, dash: true, guard: true }], [1, 60, { mx: -1, guard: true }]], foes: [] },
  parry: { n: 12, every: 5, s: [[2, 3, { dash: true, guard: true }], [3, 12, { guard: true }]], foes: [['skeleton_soldier', 62, 0]], parry: 6 },
  ram: { n: 14, every: 4, s: [[2, 3, { mx: 1, dash: true, guard: true, attack: true }], [3, 40, { mx: 1, guard: true }]], foes: [['skeleton_soldier', 130, 0], ['skeleton_soldier', 170, 20]] },
  bump: { n: 12, every: 4, s: [[2, 3, { mx: 1, dash: true, guard: true, attack: true }], [3, 40, { guard: true }]], foes: [['gravekeeper_armor', 220, 0]] },
  jump: { n: 12, every: 5, s: [P(2, { jump: true, jumpHeld: true }), [3, 14, { jumpHeld: true }], P(16, { attack: true })], foes: [['skeleton_soldier', 100, 0]] },
  stop: { n: 12, every: 3, s: [[0, 24, { mx: 1 }]], foes: [], from: 20 }, runblow: { n: 14, every: 3, s: [[0, 22, { mx: 1 }], P(22, { attack: true, mx: 1 })], foes: [['skeleton_soldier', 235, 0]], from: 18 }, struck: { n: 14, every: 3, s: [], foes: [['skeleton_soldier', 62, 0]], hurt: [4, 12] }, heavy: { n: 16, every: 4, s: [], foes: [['skeleton_soldier', 62, 0]], hurt: [4, 45] }, fall: { n: 16, every: 5, s: [], foes: [['skeleton_soldier', 62, 0]], hurt: [4, 9999] },
  three: { n: 24, every: 3, s: [P(2, { attack: true }), P(12, { attack: true }), P(22, { attack: true }), P(34, { attack: true }), P(46, { attack: true })], foes: [['skeleton_soldier', 74, 0], ['skeleton_soldier', 88, 44], ['skeleton_soldier', 90, -40]] },
  plant: { n: 12, every: 8, s: [P(2, { skill: true })], foes: [['skeleton_soldier', 220, 30], ['skeleton_soldier', -200, 20]] },
  bell: { n: 10, every: 4, s: [P(2, { bell: true })], foes: [['skeleton_soldier', 120, 30], ['skeleton_soldier', -110, -10]] },
  oath: { n: 18, every: 9, s: [P(2, { ult: true })], foes: [['skeleton_soldier', 240, 30], ['gravekeeper_armor', 420, -20]], rays: 5 },
  shove: { n: 24, every: 6, s: [[0, 1, {}]], foes: [['yard_captain', 420, 0, true]], meet: 70 }, shovehold: { n: 30, every: 6, s: [[0, 1, {}]], foes: [['yard_captain', -400, 60, true]], meet: 999 }, thrown: { n: 14, every: 6, s: [[0, 1, {}]], foes: [['yard_captain', 420, 0, true]], meet: -20 },
};
const srv = await start(9300 + Math.floor(Math.random() * 300)), port = srv.address?.().port ?? srv.port, browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  const page = await (await browser.newContext({ ...contextOptions(String(A.device ?? 'fold_open')), deviceScaleFactor: +(A.dpr ?? 1) })).newPage(); page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n')[1])); page.on('console', (m) => { if (m.type() === 'error') errs.push('[c] ' + m.text().slice(0, 300)); });
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&piece=4&hero=bran&area=lab2&foes=0&v2res=${A.res ?? 1}`);
  await page.waitForFunction(() => window.__v2?.scene?.duo?.yard === true || window.__v2?.error, null, { timeout: 90000 });
  await page.evaluate(() => {   // the gap between the shield's front and the nearest of the captain's iron (px; < 0 = inside), and how far each of their feet went since the last call
    const FZ = [[0, 12.5], [8, 10.6], [16, 6.5], [24, 3.7], [29, 1]], front = (x) => { x = Math.abs(x); for (let i = 1; i < FZ.length; i++) if (x <= FZ[i][0]) { const a = FZ[i - 1], b = FZ[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 1; }; let F0 = null;
    window.__gap = (sc, h, e) => {
      const A = sc.heroA, B = e._a3, W = A.offMatrix(A.place(h.x, sc.visY, h.z)); if (!W || (B.kind !== 'yard_captain' && B.kind !== 'gareth')) return undefined; const s2 = W[0] ** 2 + W[1] ** 2 + W[2] ** 2, M = B.place(e.x, e.y, e.z), J = B.rig.jm; let best = 1e9, n = 0;
      for (const p of B.asset.model.prims) { if (!p.pos || !p.joints) continue; for (let i = 0; i < p.pos.length / 3; i += 2) {
        let x = 0, y = 0, z = 0; const a = p.pos[i * 3], b = p.pos[i * 3 + 1], c = p.pos[i * 3 + 2]; for (let k = 0; k < 4; k++) { const w = p.weights[i * 4 + k]; if (!w) continue; const j = p.joints[i * 4 + k] * 12; x += w * (J[j] * a + J[j + 1] * b + J[j + 2] * c + J[j + 3]); y += w * (J[j + 4] * a + J[j + 5] * b + J[j + 6] * c + J[j + 7]); z += w * (J[j + 8] * a + J[j + 9] * b + J[j + 10] * c + J[j + 11]); }
        const X = M[0] * x + M[4] * y + M[8] * z + M[12] - W[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13] - W[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14] - W[14], lx = (W[0] * X + W[1] * Y + W[2] * Z) / s2, ly = (W[4] * X + W[5] * Y + W[6] * Z) / s2, lz = (W[8] * X + W[9] * Y + W[10] * Z) / s2; n++;
        if (Math.abs(lx) < 28 && ly > -70 && ly < 58) { const d = lz - front(lx); if (d < best && d > -60) { best = d; window.__at = [lx | 0, ly | 0]; } } } }
      const ft = (a, x, y, z) => ['footL', 'footR'].map((k) => { const m = a.place(x, y, z), o = a.rig.key.get(k) * 16, w = a.rig.world; return [m[0] * w[o + 12] + m[4] * w[o + 13] + m[8] * w[o + 14] + m[12], m[2] * w[o + 12] + m[6] * w[o + 13] + m[10] * w[o + 14] + m[14]]; }), F = [...ft(A, h.x, sc.visY, h.z), ...ft(B, e.x, e.y, e.z)], sl = F0 ? F.map((q, i) => Math.round(Math.hypot(q[0] - F0[i][0], q[1] - F0[i][1]))).join('/') : ''; F0 = F;
      return n ? (best * Math.sqrt(s2)).toFixed(1) + '@' + window.__at + ' ft ' + sl : 'no verts';
    };
  });
  for (const [name, o] of Object.entries(ACTS)) {
    if (only && !only.includes(name)) continue; const ev = o.every && !A.every ? o.every : EV; if (A.captain) for (const f of o.foes) if (f[0] === 'yard_captain') f[0] = String(A.captain);
    await page.evaluate(([o]) => {
      const g = window.__game, sc = window.__v2.scene, S = sc.sim, h = S.hero; g._pageHidden = true; for (const p of sc.still?.list ?? []) p.x = -900; for (const e of S.enemies) { if (e._a3) sc._free?.(e._a3); } S.enemies.length = 0; sc.actors.length = 0; h.x = 620; h.z = 480; h.vx = h.vz = 0; h.dirX = 1; h.dirZ = 0; h.act = null; h.move = null; h.hp = h.hpMax; h.lock = null; h.bellCd = h.callCd = 0; S.bran.rays = o.rays ?? 0; sc.heroA.dx = 1; sc.heroA.dz = 0; sc.cam.snap = true; sc.hud.draw = () => {};
      const F = o.foes.map(([k, dx, dz, act]) => { const e = S.addEnemy({ kind: k, x: h.x + dx, z: h.z + dz, active: true }); e.cd = act ? 0.45 : 99; e.dirX = dx > 0 ? -1 : 1; e.dirZ = 0; if (k === 'skeleton_soldier') e.hp = e.hpMax = 200; return e; });
      if (S.__up === undefined) S.__up = S.constructor.prototype.update; const Y = (window.__yd = { i: 0, met: -1 }); const CH = { id: 't', dmg: 6, guard: 'block', parry: true, str: 'M', knock: 240 };
      S.update = function (dt, inp) {
        const I = { mx: 0, mz: 0, jump: false, jumpHeld: false, attack: false, attackHeld: false, dash: false, guard: false, lockNext: false, skill: false, bell: false, bellHeld: false, ult: false }, i = Y.i++; if (Y.warm) return S.__up.call(this, dt, I);
        for (const [a, b, q] of o.s) if (i >= a && i < b) Object.assign(I, q);
        if (o.meet !== undefined) { const c = F[0]; if (Y.up === undefined && c.phase === 'strike' && c.stateT > 1.1 + (Math.abs(o.foes[0][1]) - 330) / 760) { I.dash = I.guard = true; Y.up = i; } else if (Y.up !== undefined) { if (this.meet && Y.met < 0) Y.met = i; I.guard = Y.met < 0 || (o.meet > 0 ? i < Y.met + 200 : i < Y.met - o.meet); if (o.meet > 0 && Y.met > 0 && i === Y.met + o.meet) I.attack = true; } if (Y.up !== undefined) h.parryT = 0; }
        S.__up.call(this, dt, I);
        if (o.blows && o.blows.includes(i)) { this._hx = -1; this._hz = 0; h.parryT = 0; h.ifr = 0; this._hurt(6, { e: { x: h.x + 60, z: h.z, dead: true, def: {} }, atk: CH, shot: null }); } if (o.hurt && o.hurt[0] === i) { this._hx = -1; this._hz = 0; h.ifr = 0; this._hurt(o.hurt[1], { e: F[0], atk: { ...CH, dmg: o.hurt[1], guard: 'break', str: o.hurt[1] > 30 ? 'H' : 'M' }, shot: null }); } if (o.parry === i) { this._hx = -1; this._hz = 0; this._hurt(6, { e: F[0], atk: CH, shot: null }); }
      };
      Y.warm = true; for (let k = 0; k < 50; k++) { for (const e of F) e.cd = Math.max(e.cd, 0.45); g.tick(1 / 60); } Y.warm = false; Y.i = 0; if (S.cap && S.cap.e) { S.cap.first = 'charge'; S.cap.count = 9; } if (o.foes.length) for (const [i, e] of F.entries()) { e.x = h.x + o.foes[i][1]; e.z = h.z + o.foes[i][2]; }
    }, [o]);
    if (o.meet !== undefined) { await page.evaluate(() => { const g = window.__game, S = window.__v2.scene.sim; for (let k = 0; k < 400 && S.meet === null; k++) { g.tick(1 / 60); if (k % 20 === 0) g.render(); } }); }
    if (A.n) o.n = +A.n; if (o.from) await page.evaluate((k) => { for (let j = 0; j < k; j++) window.__game.tick(1 / 60); }, o.from);
    const files = [], lines = [];
    for (let i = 0; i < o.n; i++) {
      const s = await page.evaluate(([k, first]) => {
        const g = window.__game, sc = window.__v2.scene, S = sc.sim, h = S.hero; if (!first) for (let j = 0; j < k; j++) g.tick(1 / 60); g.alpha = 1; g.render(); const q = sc.fx?.cam ?? null, out = { a: h.act ?? h.anim, t: +h.actT.toFixed(2), x: +h.x.toFixed(1), z: +h.z.toFixed(1), clip: sc.heroA.anim.cur?.name, ct: +sc.heroA.anim.t.toFixed(2) };
        const p = sc.project(h.x, h.y + 60, h.z, {}); if (p) out.p = [p.x, p.y];
        const e = S.enemies[0]; if (e && e._a3) { out.e = e.anim; out.d = +Math.hypot(e.x - h.x, e.z - h.z).toFixed(1); out.ec = e._a3.anim.cur?.name; if (window.__gap) out.gap = window.__gap(sc, h, e); } return out;
      }, [ev, i === 0]);
      const f = path.join(OUT, `_${name}_${String(i).padStart(2, '0')}.png`); await page.screenshot({ path: f }); files.push(f); lines.push(s);
    }
    const vp = page.viewportSize(), dpr = +(A.dpr ?? 1); execFileSync('python3', ['-c', `import sys,json
from PIL import Image,ImageDraw
o=sys.argv[1];L=json.loads(sys.argv[2]);F=sys.argv[7:];w=int(sys.argv[3]);h=int(sys.argv[4]);full=sys.argv[5]=='1';I=[Image.open(p).convert('RGB') for p in F];c=min(6,len(I)) if not full else 2
if full: h=int(I[0].height*w/I[0].width)
if not full: w0,h0=w,h
K=1 if full else 1.5
S=Image.new('RGB',(int(c*w*K),int(h*K)*((len(I)+c-1)//c)))
for i,m in enumerate(I):
  q=L[i]
  if full: t=m.resize((w,h))
  else:
    D=float(sys.argv[6]);p=q.get('p') or [m.width/D/2,m.height/D*0.55]; x=int((p[0]-w/2)*D);y=int((p[1]-h*0.55)*D);t=m.crop((x,y,x+int(w*D),y+int(h*D)))
  t=t if full else t.resize((w*3//2,h*3//2))
  ImageDraw.Draw(t).text((6,4),' '.join(str(q.get(k)) for k in ('a','t','clip','ct','e','d','gap') if q.get(k) is not None),fill=(255,240,120));S.paste(t,(int((i%c)*w*K),int((i//c)*h*K)))
S.save(o,quality=88)`, path.join(OUT, name + '.jpg'), JSON.stringify(lines), String(A.full ? 900 : W), String(H), A.full ? '1' : '0', String(dpr), ...files]); for (const f of files) fs.unlinkSync(f);
    console.log('ok', name, lines.map((l) => `${l.a}@${l.t}${l.gap !== undefined ? ' gap ' + l.gap : ''}`).join(' | '), JSON.stringify(vp));
  }
} finally { console.log('page errors', JSON.stringify([...new Set(errs)].slice(0, 6))); await browser.close(); srv.close?.(); }
process.exit(0);
