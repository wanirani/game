// 풍운축구 animlib: 게임에서 정말로 나온 팔을 잰다 — 스타일은 달리는 클립 위에 얹히므로 표나 클립만 보아서는 모른다. 자는 arms.mjs (12.0.1)
//   node tools/animlib/arms_room.mjs room [선반:id,…|all] [--root=나무] [--json=] [--rows=폴더] [--w=72 --h=178] [--top=60]     상점의 방 (gfx/lookroom.js) 을 틱마다 걷는다. 그리지 않으므로 서른다섯 가지에 30초쯤
//   node tools/animlib/arms_room.mjs match [0,1,…] [--root=나무] [--drib=dr_shield --shot=sh_blast] [--spots=파일] [--top=60]     로봇끼리의 진짜 경기: 열 사람의 모든 틱을 클립마다 모은다
//   node tools/animlib/arms_room.mjs shot 선반:id@틱+틱+…,… --out=그림.jpg [--root=나무] [--yaw=각,각] [--cols=]     그 틱들을 그린다 (방의 그림. yaw = 보는 각을 더 돌린다)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from './core.mjs';
import { lintArms, tell, score, ARM_LIMITS } from './arms.mjs';

const { args, opt } = C.opts(), mode = args[0], ROOT = path.resolve(opt.root ?? C.HK);
const BONES = ['hips', 'spine2', 'neck', 'head', 'armL', 'forearmL', 'handL', 'armR', 'forearmR', 'handR', 'shoulderL', 'shoulderR'], NF = BONES.length * 3 + 12;
export const STYLE_IDS = { cele: ['fist', 'hop', 'clap', 'punch', 'tea', 'photo', 'baby', 'point', 'stroll', 'ring', 'phone', 'slide', 'fold', 'wide', 'flip', 'spin', 'zen'].map((x) => 'ce_' + x), shot: ['basic', 'toe', 'blast', 'zone', 'calm', 'volley', 'bend', 'cannon', 'stance'].map((x) => 'sh_' + x), drib: ['basic', 'bull', 'scissor', 'shield', 'twotouch', 'drag', 'upright', 'samba', 'close'].map((x) => 'dr_' + x), abil: ['ab_phantom', 'ab_step', 'ab_burst'] };
/** 한 가지를 보는 틱: 축하 한 바퀴 · 슛 넷 · 드리블 두 바퀴(속임이 양쪽) */
const LEN = { cele: 24 + 168 + 24, shot: 142 * 3 + 110, drib: 226 * 2, abil: 170 * 2 };

/** 페이지 안: 배우 하나의 관절 자리와 몸통 · 머리의 회전을 줄로 */
function pageTools(BONES) {
  const qmi = (a, b) => { const x = -b[0], y = -b[1], z = -b[2], w = b[3]; return [a[3] * x + a[0] * w + a[1] * z - a[2] * y, a[3] * y - a[0] * z + a[1] * w + a[2] * x, a[3] * z + a[0] * y - a[1] * x + a[2] * w, a[3] * w - a[0] * x - a[1] * y - a[2] * z]; };
  const rotOf = (e) => { const L = (i) => Math.hypot(e[i], e[i + 1], e[i + 2]), a = L(0), b = L(4), c = L(8), m = [e[0] / a, e[1] / a, e[2] / a, e[4] / b, e[5] / b, e[6] / b, e[8] / c, e[9] / c, e[10] / c], t = m[0] + m[4] + m[8]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[5] - m[7]) / s, (m[6] - m[2]) / s, (m[1] - m[3]) / s, s / 4]; } else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[3] + m[1]) / s, (m[6] + m[2]) / s, (m[5] - m[7]) / s]; } else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[3] + m[1]) / s, s / 4, (m[7] + m[5]) / s, (m[6] - m[2]) / s]; } else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[6] + m[2]) / s, (m[7] + m[5]) / s, s / 4, (m[1] - m[3]) / s]; } return q; };
  window.__arm = (a, out) => {
    const B = a.rig.bones;
    for (const k of BONES) { const e = B[k].bone.matrixWorld.elements; out.push(e[12], e[13], e[14]); }
    for (const k of ['spine2', 'head', 'hips']) { const W = B[k].W; out.push(...qmi(rotOf(B[k].bone.matrixWorld.elements), [W.x, W.y, W.z, W.w])); }
  };
  window.__b64 = (L) => { const u = new Uint8Array(new Float32Array(L).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
}
/** 줄 → arms.mjs 가 읽는 자세 */
export function framesOf(b64) {
  const b = Buffer.from(b64, 'base64'), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), out = [];
  for (let o = 0; o + NF <= f.length; o += NF) { const p = {}; BONES.forEach((k, i) => { p[k] = [f[o + i * 3], f[o + i * 3 + 1], f[o + i * 3 + 2]]; }); const q = (i) => Array.from(f.subarray(o + BONES.length * 3 + i * 4, o + BONES.length * 3 + i * 4 + 4)); out.push({ p, chest: q(0), head: q(1), hips: q(2) }); }
  return out;
}

async function browser() { const pw = createRequire(import.meta.url)('playwright'); return pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }); }
const listOf = (s) => (!s || s === 'all' ? Object.entries(STYLE_IDS).flatMap(([k, v]) => v.map((id) => [k, id, null])) : s.split(',').flatMap((x) => { const [a, at] = x.split('@'), [k, id] = a.split(':'); return id && id !== '*' ? [[k, id, at ? at.split('+').map(Number) : null]] : STYLE_IDS[k].map((i) => [k, i, at ? at.split('+').map(Number) : null]); }));

/** 상점의 방을 연 화면. 방의 그리기는 부를 때만 한다 */
export async function openRoom(b, base, size = 1) {
  const c = await b.newContext({ viewport: { width: 1000, height: 755 }, deviceScaleFactor: size, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  await p.route('**/src/gfx/lookroom.js*', async (r) => {
    const q = await r.fetch(); let s = await q.text(); const k = '  return { open, info: ()'; if (!s.includes(k)) throw new Error('lookroom.js 가 바뀌었다');
    s = s.replace(k, `  window.__rm = { peek: () => ({ actor, reading, live, busy, show }), run: () => { spin.position.set(0, 0, 0); spin.rotation.set(0, 0, 0); spin.updateMatrix(); spin.matrixWorld.identity(); show.run(1, ball); }, hold: (v) => { window.__held = v; }, draw: (yaw) => { const y = cur.yaw; plain = true; cur.yaw += yaw; draw(); cur.yaw = y; } };\n` + k)
      .replace('  function tick(now) {', '  function tick(now) { if (window.__held) { raf = 0; return; }');
    await r.fulfill({ response: q, body: s });
  });
  await p.goto(base + '/?textzoom=1.3&quality=high', { waitUntil: 'commit' }); await p.waitForFunction(() => document.documentElement.dataset.hk === 'ready', null, { timeout: 90000 });
  await p.evaluate(pageTools, BONES);
  await p.evaluate(async ([h, w]) => {
    const ctx = window.__hk.ctx, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 200 && !(ctx.portraits && ctx.portraits.lookRoom); i++) await wait(100);
    const room = (window.__room = await ctx.portraits.lookRoom()); room.el.style.cssText = 'position:fixed;left:0;top:0;width:460px;height:560px;z-index:9999'; document.body.append(room.el);
    const G = await import('/src/career/state.js'), BP = await import('/src/career/attrs.js'), saves = await fetch('/tools/career/saves/t6.json').then((r) => r.json()), doc = G.migrate(saves.FW_season2).doc, me = doc.me || doc.player || doc, P = me.look ? me : me.p || doc.p;
    room.show({ id: 'me', kind: 'custom', ext: {}, look: { ...P.look }, build: BP.buildOf(h, w), height: h / 100, role: 'FW', no: 7, name: 'x', nameEn: 'X', club: '' }, { view: 'body', calm: true, ruler: null });
    for (let i = 0; i < 600; i++) { const k = window.__rm.peek(); if (k.actor && !k.busy && i > 5) break; await wait(50); }
  }, [+(opt.h ?? 178), +(opt.w ?? 72)]);
  return p;
}
/** 한 가지를 틱마다 걷는다 → 자세의 줄. shots = [틱] 이면 그 틱을 yaws 마다 그려 준다 */
export const runStyle = (p, shelf, id, n, shots = null, yaws = [0], cw = 300, ch = 365) => p.evaluate(async ([shelf, id, n, shots, yaws, cw, ch]) => {
  const R = window.__rm, room = window.__room, wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.__held = false;
  room.play(null); await wait(120); const k0 = R.peek().show; if (k0) k0.turn = 0; room.play({ shelf, id });
  for (let i = 0; i < 800; i++) { const k = R.peek(); if (k.live && k.show && k.show.id === id) break; await wait(10); } window.__held = true; for (let i = 0; i < 400 && R.peek().reading; i++) await wait(5);
  const S = R.peek().show, a = R.peek().actor; S.i = 0; S.n = 0; S.turn = 0; S.hold = 0; S.fresh = true; S.p.speed = 0; S.p.vx = S.p.vz = 0; S.p.act = null; S.p.state = 'idle'; S.p.stateTick = 0; S.p.hasBall = false; S.p.stride = 0; S.b.vx = S.b.vy = S.b.vz = 0; a.animator.reset(); if (a.animator.mo) a.animator.mo.reset(); S.toy.tick = S.toy.simTick = 0;
  const L = [], tag = []; let cv = null, g = null, c = 0;
  if (shots) { cv = document.createElement('canvas'); cv.width = cw * shots.length; cv.height = ch * yaws.length; g = cv.getContext('2d'); g.fillStyle = '#456'; g.fillRect(0, 0, cv.width, cv.height); }
  for (let f = 0; f < n; f++) {
    R.run(); a.root.updateMatrixWorld(true); window.__arm(a, L); tag.push((S.beats[S.i] || [''])[0] + (S.kick && shelf === 'shot' ? ':' + S.kick : ''));
    if (shots && shots.includes(f)) { for (let y = 0; y < yaws.length; y++) { R.draw(yaws[y]); g.drawImage(room.el, c * cw, y * ch, cw, ch); g.fillStyle = '#fff'; g.font = '15px sans-serif'; g.fillText(`${id} ${f}${yaws[y] ? ' ' + yaws[y] + '°' : ''}`, c * cw + 5, y * ch + 16); } c++; }
  }
  return { b64: window.__b64(L), tag, k: a.root.scale.y || 1, url: cv ? cv.toDataURL('image/jpeg', 0.9) : null };
}, [shelf, id, n, shots, yaws, cw, ch]);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href), srv = await startServer({ port: 0, root: ROOT, quiet: true }), base = srv.url.replace(/\/$/, ''), b = await browser(), out = [];
  try {
    if (mode === 'room' || mode === 'shot') {
      const p = await openRoom(b, base, mode === 'shot' ? 1.5 : 1), L = listOf(args[1]); const pics = [];
      for (const [shelf, id, at] of L) {
        const r = await runStyle(p, shelf, id, at && mode === 'shot' ? Math.max(...at) + 1 : LEN[shelf], mode === 'shot' ? at : null, opt.yaw ? opt.yaw.split(',').map(Number) : [0]).catch((e) => ({ err: e.message }));
        if (r.err) { console.log(id, 'ERR', r.err.slice(0, 300)); process.exitCode = 1; continue; }
        const F = framesOf(r.b64), l = lintArms(F, 1 / 60, r.k); out.push({ g: shelf, n: id, w: l.worst, s: score(l.worst) });
        if (opt.rows) { fs.mkdirSync(opt.rows, { recursive: true }); fs.writeFileSync(path.join(opt.rows, id + '.json'), JSON.stringify({ tag: r.tag, k: r.k, b64: r.b64 })); }
        if (r.url) pics.push(Buffer.from(r.url.split(',')[1], 'base64'));
      }
      if (pics.length) { const pg = await b.newPage(); const url = await pg.evaluate(async (list) => { const im = await Promise.all(list.map((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/jpeg;base64,' + u; }))), c = document.createElement('canvas'); c.width = Math.max(...im.map((i) => i.width)); c.height = im.reduce((a, i) => a + i.height, 0); const g = c.getContext('2d'); g.fillStyle = '#234'; g.fillRect(0, 0, c.width, c.height); let y = 0; for (const i of im) { g.drawImage(i, 0, y); y += i.height; } return c.toDataURL('image/jpeg', 0.88); }, pics.map((x) => x.toString('base64'))); fs.writeFileSync(opt.out ?? 'arms.jpg', Buffer.from(url.split(',')[1], 'base64')); console.log(opt.out); }
    } else if (mode === 'match') {
      const MP = await import(pathToFileURL(path.join(ROOT, 'tools/motion_probe.mjs')).href), { matchIntent } = await import(pathToFileURL(path.join(ROOT, 'tools/motion_probe_sim.mjs')).href), by = {}, w = { lim: ARM_LIMITS }, spots = {};
      for (const m of String(args[1] ?? '0,1').split(',').map(Number)) {
        const page = await MP.openPage(b, base, { quality: 'mid' }); await MP.go(page, await matchIntent(m)); await page.evaluate(pageTools, BONES);
        await page.evaluate(([dr, sh]) => { window.__st = (dr || sh) && { cele: [], drib: dr || 'dr_basic', shot: sh || 'sh_basic' }; for (const a of window.__MP.ctx.chars.actors) if (window.__st) a.st = window.__st; }, [opt.drib || '', opt.shot || '']);
        for (let end = false; !end;) {
          const r = await page.evaluate((n) => { const MP = window.__MP, L = Array.from({ length: 10 }, () => []), T = Array.from({ length: 10 }, () => []), A = MP.ctx.chars.actors; let end = false; for (let i = 0; i < n; i++) { MP.step(1); const M = MP.hk.match; if (!M || M.phase === 'fulltime' || M.phase === 'ended') { end = true; break; } for (let j = 0; j < 10; j++) { const a = A[j]; if (window.__st) a.st = window.__st; if (!a.root.visible) { T[j].push(null); continue; } window.__arm(a, L[j]); T[j].push([M.players[j].state + '|' + (a.animator.cur.name || '').replace(/^loco#.*/, 'loco') + (a.animator.mo && a.animator.mo.up.w > 0.05 ? '+' + a.animator.mo.up.name : '') + (M.phase === 'play' ? '' : ' ' + M.phase) + (M.players[j].cheer ? ' ' + M.players[j].cheer : ''), M.tick]); } } return { end, k: A.map((a) => a.root.scale.y || 1), T, L: L.map(window.__b64) }; }, 900);
          end = r.end;
          for (let j = 0; j < 10; j++) {
            const F = framesOf(r.L[j]), t = r.T[j].filter(Boolean); F.forEach((f, i) => { if (i && t[i][1] - t[i - 1][1] !== 1) f.cut = true; }); const l = lintArms(F, 1 / 60, r.k[j]);
            for (const s of ['L', 'R']) l.rows[s].forEach((q, i) => { const o = (by[t[i][0]] ??= { n: 0, w: {} }); if (s === 'L') o.n++; for (const k of ['back', 'behind', 'cross', 'turn', 'nape', 'head', 'trunk', 'jerk']) { const e = (o.w[k + s] ??= { v: 0, at: '', bad: 0 }); if (q[k] > e.v) { e.v = q[k]; e.at = `m${m}t${t[i][1]}p${j}`; } if (q[k] > w.lim[k][1]) { e.bad++; if (opt.spots) (spots[k] ??= []).push([m, t[i][1], j, s, +q[k].toFixed(2), t[i][0], +q.lift.toFixed(0), +q.az.toFixed(0), +q.bend.toFixed(0)]); } } });
          }
        }
        await page.close();
      }
      if (opt.spots) fs.writeFileSync(opt.spots, JSON.stringify(spots));
      for (const [n, o] of Object.entries(by)) out.push({ g: 'match', n, t: o.n, w: o.w, s: Object.values(o.w).reduce((a, x) => a + x.bad, 0) });
    }
  } finally { await b.close(); await srv.close(); }
  out.sort((a, b) => b.s - a.s); if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(out));
  if (mode !== 'shot') for (const r of out.slice(0, +(opt.top ?? 60))) console.log(`${r.g}/${r.n}${r.t ? ' ' + r.t + '틱' : ''} ${r.s.toFixed(1)}${r.w.liftL ? ` (팔 L${r.w.liftL.v.toFixed(0)}@${r.w.liftL.at} R${r.w.liftR.v.toFixed(0)}@${r.w.liftR.at})` : ''} ${tell(r.w)}`);
  process.exit(process.exitCode ?? 0);
}
