// AMBIENCE: does the world sound as it should? (docs/v2/SOUND_FEEL.md 20)
//   node tools/v2/sound_bed_check.mjs [--files] [--areas eshville_now,ossuary_now] [--states] [--steps] [--out /tmp/claude-0/v3d/ambience]
//   --files   the files only, no browser: hashes, sizes, peaks, and the seam of every loop (the step over the seam against the steps inside; the sound before the
//             loop's start against the sound before its end)
//   --areas   the live game in a headless browser: stands him at places of each area; which voices sound, their levels, LUFS of bed / music on the real graph, 200 Hz phone figure
//   --steps   what really sounds while he walks and while enemies come: the events by ground, the others' steps, who is heard before he is seen
//   --title   the first screen (no bed), into the game, back to the first screen: nothing doubled, nothing left
//   --states  dialogue, pause, a big fight, the great bell, the kneel, a crossing, a door, leaving to the title: levels follow and nothing is left behind
//   --save    a chapter save (tools/v2/chapter_audit.mjs saves/*_ev_boss_driven.json) with --queen: her tune when she wakes again tonight, the kneel, after she is sent
//   (no option = all). Levels are measured with WebAudio analysers behind K-weighting; they say how loud, not how it feels: that is for ears. Exit 1 when a check fails.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { askPiece, nothingYet } from './sheet_pieces.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), has = (k) => argv.includes('--' + k);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const OUT = opt('out', '/tmp/claude-0/v3d/ambience'), all = !has('files') && !has('areas') && !has('states') && !has('queen') && !has('steps') && !has('title'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0, n = 0; const ok = (c, t) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const DIR = path.join(root, 'assets/v2/audio/bed'), ix = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const { BEDS, LEVELS, sealLoop } = await import(path.join(root, 'src/v2/game/ambience.js')).catch((e) => { console.log('(node cannot load the module: ' + String(e.message).slice(0, 100) + ')'); return {}; });

if (has('files') || all) {
  let bytes = 0; const db = (x) => 20 * Math.log10(Math.max(1e-9, x));
  for (const [id, f] of Object.entries(ix.files)) { const b = fs.readFileSync(path.join(DIR, id + '.m4a')); bytes += b.length; if (crypto.createHash('sha1').update(b).digest('hex').slice(0, 8) !== f.m4a) ok(false, `hash of ${id}`); if (f.dpk > -0.95) ok(false, `peak of ${id} ${f.dpk} dBFS`); }
  ok(bytes < 1100 * 1024, `bed files ${Object.keys(ix.files).length}, ${(bytes / 1024).toFixed(0)} KB (< 1100: chapter 2 brought twelve, chapter 5 three)`);
  { const main = JSON.parse(fs.readFileSync(path.join(DIR, '../index.json'), 'utf8')), p4 = Object.values(main.sfx).filter((d) => d.p4).flatMap((d) => d.f).map((f) => path.join(DIR, '..', f + '.m4a')).concat(['furnace', 'bellows', 'links'].flatMap((n) => ix.sfx[n].f).map((f) => path.join(DIR, f + '.m4a'))), kb = p4.reduce((a, f) => a + fs.statSync(f).size, 0) / 1024; ok(kb <= 400, `chapter 5: ${p4.length} new files, ${kb.toFixed(1)} KB (<= 400, sheet)`); }
  if (BEDS) for (const [a, D] of Object.entries(BEDS)) for (const l of [...D.loops, ...D.once.filter((o) => o[1] === 'b')]) if (!ix.sfx[l[0]]) ok(false, `${a} asks for ${l[0]}, not in the index`);
  for (const [name, d] of Object.entries(ix.sfx)) if (d.loop) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(DIR, d.f[0] + '.m4a'), '-ac', '1', '-f', 'f32le', 'pipe:1'], { maxBuffer: 1 << 28 }), x = new Float32Array(new Uint8Array(raw).buffer), R = ix.rate;
    if (sealLoop) sealLoop(x, R, d.loop[0], d.loop[1]); const a = Math.round(d.loop[0] * R), b = Math.round((d.loop[0] + d.loop[1]) * R), W = 1200; let e = 0, s = 0, mx = 0;
    for (let i = -W; i < W; i++) { e += (x[a + i] - x[b + i]) ** 2; s += x[b + i] ** 2; } for (let i = b - 6000; i < b - 1; i++) mx = Math.max(mx, Math.abs(x[i + 1] - x[i]));
    const jump = Math.abs(x[a] - x[b - 1]); ok(b + W < x.length && jump <= mx * 1.02 + 1e-4 && e / s < 0.5, `seam ${name.padEnd(11)} ${d.loop[1]} s: step over the seam ${db(jump).toFixed(0)} dB, largest inside ${db(mx).toFixed(0)} dB; both ends alike to ${(10 * Math.log10(e / s)).toFixed(0)} dB`);
  }
}
if (!(has('areas') || has('states') || has('queen') || has('steps') || has('title') || all)) { console.log(`${n - bad}/${n}`); process.exit(bad ? 1 : 0); }

const { chromium } = await import('playwright-core'), { start } = await import('../serve.mjs'), { m4aToWav } = await import('../audio/m4a_route.mjs'), { contextOptions } = await import('../qa/lib/viewports.mjs');
const port = 9700 + Math.floor(Math.random() * 200), srv = await start(port), errors = [];
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ ...contextOptions('fold_open') }), page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); page.on('console', (m) => { if (/ambience:/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.addInitScript((sv) => { window.__BN_AUDIO_CODECS = ['m4a']; if (sv) try { localStorage.setItem('bn.v2.save', sv); } catch { /* no storage */ } }, opt('save', '') ? JSON.stringify(((f) => f.save ?? f)(JSON.parse(fs.readFileSync(opt('save', ''), 'utf8')))) : '');
await page.route(/\/assets\/(audio|v2\/audio)\/.+\.m4a(\?.*)?$/, (r) => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, contentType: 'audio/wav', body: m4aToWav(f).wav }); });
if (has('title')) {   // alone: it opens the game by the first screen
  await page.goto(`http://localhost:${port}/index.html?scene=v2title&v2res=0.4`); await page.waitForFunction(() => window.__game?.top, null, { timeout: 60000 }); await page.waitForTimeout(5000); await page.keyboard.press('Shift'); await page.mouse.click(12, 400); await page.waitForTimeout(5000);
  const st = () => page.evaluate(async () => { const { audio } = await import('/src/core/audio.js'), { feel } = await import('/src/v2/feel/index.js'), t = window.__game.top, L = Object.values(t).find((v) => v && v.amb) ?? null, a = t.amb ?? L?.amb ?? null; return { top: t.id ?? t.constructor.name, amb: a ? [!!a.out, a.info().voices, a.mode] : null, music: audio.eng ? +audio.eng.musicIn.gain.value.toFixed(2) : null, want: audio.want?.id ?? audio.want ?? null, ground: !!feel.sound.ground, old: window.__old ? [window.__old.out === null, window.__old.bed.length + window.__old.near.length + window.__old.once.length] : null }; });
  let q = await st(); ok(q.music === 1 && !q.ground && !(q.amb && (q.amb[0] || q.amb[1])), 'the first screen has no bed: ' + JSON.stringify(q));
  await page.evaluate(() => window.__game.top.leave('v2g', {}, true)); await page.waitForFunction(() => window.__game.top.amb && window.__game.top.ready && window.__game.top.amb.bed.length, null, { timeout: 45000 }).catch(() => {}); await page.waitForTimeout(3000);
  q = await st(); ok(q.amb && q.amb[0] && q.amb[1] >= 1 && q.ground, 'in the game: ' + JSON.stringify(q)); await page.evaluate(() => { window.__old = window.__game.top.amb; window.__game.top._leave(); }); await page.waitForTimeout(8000);
  q = await st(); ok(q.old && q.old[0] && q.old[1] === 0 && q.music === 1 && !q.ground, 'back at the first screen: ' + JSON.stringify(q)); ok(errors.length === 0, 'no errors ' + errors.slice(0, 3).join(' | ')); console.log(`${n - bad}/${n}`); await browser.close(); srv?.close?.(); process.exit(bad ? 1 : 0);
}
await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=0.4${opt('piece', '') ? '&piece=' + opt('piece', '') : ''}`);
await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 });
await page.mouse.click(300, 300); await page.keyboard.press('Shift');
const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
await ev(async () => {
  const { audio } = await import('/src/core/audio.js'), { feel } = await import('/src/v2/feel/index.js'); const T = (window.__am = { audio, feel, sc: window.__v2.scene });
  for (let i = 0; i < 60 && !audio.eng; i++) await new Promise((r) => setTimeout(r, 200));
  const c = audio.ctx; const meter = (node) => { const s = c.createBiquadFilter(); s.type = 'highshelf'; s.frequency.value = 1500; s.gain.value = 4; const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 38; h.Q.value = -6; const a = c.createAnalyser(); a.fftSize = 32768; node.connect(s); s.connect(h); h.connect(a); const p = c.createBiquadFilter(); p.type = 'highpass'; p.frequency.value = 200; p.Q.value = -3; const p2 = c.createBiquadFilter(); p2.type = 'highpass'; p2.frequency.value = 200; p2.Q.value = -3; const b = c.createAnalyser(); b.fftSize = 32768; h.connect(p); p.connect(p2); p2.connect(b); return { a, b, node, s }; };
  const buf = new Float32Array(32768), rms = (a) => { a.getFloatTimeDomainData(buf); let q = 0, m = 0; for (let i = 0; i < buf.length; i++) { q += buf[i] * buf[i]; const v = Math.abs(buf[i]); if (v > m) m = v; } return [q / buf.length, m]; };
  const cm = c.createDynamicsCompressor(); cm.threshold.value = -12; cm.knee.value = 12; cm.ratio.value = 2.6; cm.attack.value = 0.005; cm.release.value = 0.25; const lm = c.createDynamicsCompressor(); lm.threshold.value = -2.5; lm.knee.value = 0; lm.ratio.value = 20; lm.attack.value = 0.001; lm.release.value = 0.1; const oa = c.createAnalyser(); oa.fftSize = 32768; audio.eng.master.connect(cm); cm.connect(lm); lm.connect(oa);   // the engine's own two last steps again: what leaves for the loudspeaker, unweighted
  T.meters = async (sec) => { let op = 0; const A = T.sc.amb, M = { bed: meter(A.out), music: meter(audio.eng.musicG), all: meter(audio.eng.master) }, S = {}; for (const k in M) S[k] = [0, 0, 0]; const N = Math.max(1, Math.round(sec / 0.68)); for (let i = 0; i < N; i++) { await new Promise((r) => setTimeout(r, 690)); op = Math.max(op, rms(oa)[1]); for (const k in M) { const x = rms(M[k].a), y = rms(M[k].b); S[k][0] += x[0]; S[k][1] = Math.max(S[k][1], x[1]); S[k][2] += y[0]; } } const R = {}, L = (x) => +(-0.691 + 10 * Math.log10(x + 1e-12)).toFixed(1); for (const k in M) { M[k].node.disconnect(M[k].s); R[k] = { lufs: L(S[k][0] / N), peak: +(20 * Math.log10(S[k][1] + 1e-9)).toFixed(1), phone: L(S[k][2] / N) }; } R.out = +(20 * Math.log10(op + 1e-9)).toFixed(1); return R; };
  T.put = (x, z, y = 0) => { const h = T.sc.sim.hero; T.sc._enterAt(null, { x, z, y }); if (Math.abs(h.x - x) + Math.abs(h.z - z) > 60) { h.x = h.px = x; h.z = h.pz = z; h.y = y; } return [Math.round(h.x), Math.round(h.z)]; };
  T.go = (id) => T.sc.gotoArea(id, null); T.calm = () => { for (const e of T.sc.sim.enemies) { e.active = false; e.sight = 0; e.x += 9000; } };
  setInterval(() => { const h = T.sc.sim?.hero; if (h && T.immortal !== false) h.hp = h.hpMax ?? 100; if (T.turn !== false && T.sc.hud?.modal === 'dialog') T.sc.hud.advanceDialog(); }, 60);
});
const info = () => ev(() => window.__am.sc.amb.info()), settle = async (id) => { for (let i = 0; i < 60; i++) { const s = await info(); if (s.area === id && s.bed.length) return s; await wait(300); } return info(); };
const table = [];
if (has('areas') || all) {
  const SPOTS = { eshville_now: [[380, 200], [1500, 200], [2760, 200], [4200, 700]], eshville_past: [[600, 200], [2400, 200], [4200, 1400]], graveyard_now: [[600, 700], [600, 1900]], graveyard_past: [[600, 700], [600, 1900]], belltower_now: [[360, 200]], ossuary_now: [[600, 200], [600, 1700], [600, 2700], [600, 3150]], ossuary_past: [[600, 200], [600, 2700]] };
  const PC = askPiece(opt('piece', ''));
  if (PC >= 2) Object.assign(SPOTS, { rosehill_now: [[420, 300], [780, 960], [620, 1700]], rosehill_past: [[420, 300], [620, 1700]], convent_now: [[620, 200], [1900, 900], [4400, 1100], [6550, 1080], [8350, 900], [10680, 1000]], convent_past: [[620, 200], [2900, 1100], [6550, 1080], [8350, 900], [10680, 1000]], inn_now: [[450, 300]] });   // PIECE 2: --piece 2 --areas convent_now,...
  if (PC === 4) { const S4 = { west_now: [[750, 120], [500, 1300], [750, 1900], [1000, 2800]], west_past: [[750, 120], [330, 1316], [620, 2300]], forge_now: [[1300, 900, 300], [400, 1000, 300], [2300, 1000, 450], [2300, 2000], [1500, 2300]], forge_past: [[1300, 900, 300], [2300, 1000, 450], [1500, 2300]] }; Object.assign(SPOTS, S4); if (!Object.keys(S4).length) nothingYet('sound_bed_check --areas', 'no place of west or forge to stand on; the areas before are measured', 'S4 in tools/v2/sound_bed_check.mjs'); }
  const pick = opt('areas', ''), list = pick ? pick.split(',') : Object.keys(SPOTS);
  for (const id of list) {
    if (PC === 4) await ev(() => { const H = window.__am.sc.host; if (!H?.st) return; H.st.state.flags.p2_open = H.st.state.flags.p4_open = true; window.__am.sc.setWorldFlags(H.worldFlags(), { reload: false }); });   // chapter 5 has begun: the anvil is part of every place
    await ev((i) => window.__am.go(i), id); await settle(id); await ev(() => window.__am.calm());
    for (const [x, z, y = 0] of SPOTS[id]) {
      const at = await ev((p) => window.__am.put(...p), [x, z, y]); await wait(2600); const m = await ev(() => window.__am.meters(5)), s = await info(); table.push({ id, at, ...m, s });
      const D = BEDS?.[id]; ok(s.area === id && s.bed.length === (D ? D.loops.length : s.bed.length) && s.placed.length <= 6 && s.voices <= 10, `${id} ${at}: bed ${s.bed.map((b) => b.join(' ')).join(', ')} | places ${s.placed.map((p) => p.join(' ')).join(', ') || '-'} | singles ${s.singles}`);
      console.log(`       LUFS bed ${m.bed.lufs} (phone ${m.bed.phone}), music ${m.music.lufs} (phone ${m.music.phone}), all ${m.all.lufs} pk ${m.all.peak} | ${(s.bytes / 1048576).toFixed(1)} MB, ${s.ms} ms a pass (max ${s.max} ${s.maxAt})`);
      ok(m.out < -0.3, `no clipping (${m.out} dBFS at the loudspeaker)`); ok(s.bytes < 12 * 1048576, `decoded ${(s.bytes / 1048576).toFixed(1)} MB < 12`);
      { const an = id === 'forge_now' ? 4 : 1; if (m.music.lufs > -60) ok(m.bed.lufs < m.music.lufs + an, `the bed stays under the music (${m.bed.lufs} / ${m.music.lufs}${an > 1 ? '; the hammer is in it and the tune stands at half: up to +4' : ''})`); }
    }
  }
}
if (has('states') || all) {
  const G = () => ev(() => { const T = window.__am, A = T.sc.amb; return { mode: A.mode, bed: +A.out.gain.value.toFixed(3), music: +T.audio.eng.musicIn.gain.value.toFixed(3) }; });
  await ev(() => window.__am.go('eshville_now')); await settle('eshville_now'); await ev(() => window.__am.calm()); await wait(4000);
  const near = (a, b) => Math.abs(a - b) < 0.05, st = async (name, key, ms) => { await wait(ms); let g = await G(); for (let i = 0; i < 10 && !(g.mode === key && near(g.bed, LEVELS[key].b) && near(g.music, LEVELS[key].m)); i++) { await wait(500); g = await G(); } /* (on a loaded machine the sound clock runs behind the wall clock: up to 5 s more) */ ok(g.mode === key && near(g.bed, LEVELS[key].b) && near(g.music, LEVELS[key].m), `${name}: ${JSON.stringify(g)} (wanted bed ${LEVELS[key].b}, music ${LEVELS[key].m})`); };
  await st('walking', 'walk', 3000);
  await ev(() => { const T = window.__am; T.turn = false; T.modal = Object.getOwnPropertyDescriptor(T.sc.hud, 'modal'); T.fake = 'dialog'; Object.defineProperty(T.sc.hud, 'modal', { configurable: true, get: () => T.fake }); }); await st('a dialogue', 'dialog', 2000);
  await ev(() => { window.__am.fake = 'pause'; }); await st('pause', 'pause', 2000); await ev(() => { const T = window.__am; Object.defineProperty(T.sc.hud, 'modal', T.modal); T.turn = true; }); await st('back', 'walk', 3000);
  await ev(() => { const T = window.__am; T.fk = T.sc.sim.enemies.slice(); for (let i = 0; i < 4; i++) T.sc.sim.enemies.push({ def: { material: 'none' }, active: true, x: 9e4, y: 0, z: 9e4, gait: 0, dead: false, state: 'idle', alpha: 1, r: 1, hp: 1 }); T.sc.amb._work(0.12); T.m = T.sc.amb.mode; T.sc.sim.enemies.length = T.fk.length; }); ok((await ev(() => window.__am.m)) === 'fight', 'four awake enemies: the music steps forward');
  await ev(() => { window.__am.feel.play('bell.toll', window.__am.sc.sim.hero); }); await wait(500); let g = await G(); ok(g.mode === 'bell' && g.music < 0.45 && g.bed < 0.4, `the great bell, half a second in: ${JSON.stringify(g)}`); await st('after the bell', 'walk', 4500);
  // a crossing: the old night leaves, the new one comes in from the bell's side
  const tr = await ev(async () => { const T = window.__am, sc = T.sc, d = sc.area.interact.find((q) => q.kind === 'bell'); T.put(d.x, d.z + 44); await new Promise((r) => setTimeout(r, 600)); const L = []; const go = sc.cross({}); let last = ''; const t0 = performance.now(); let end = 0; while (performance.now() - t0 < 60000) { const A = sc.amb, q = [sc.cx.phase || '-', A.mode, A.area?.id, A.bed.map((v) => v.name + ' ' + (v.p ? v.p.pan.value.toFixed(2) : '')).join('+'), 'old ' + A.old.length, sc.host.musicId]; const k = q.filter((_, i) => i !== 3).join('|'); if (k !== last) { last = k; L.push(((performance.now() - t0) / 1000).toFixed(1) + ' ' + q.join(' | ') + ' bed ' + A.out.gain.value.toFixed(2)); } if (sc.area.id === 'eshville_past' && !sc.cx.on) { if (!end) end = performance.now(); else if (performance.now() - end > 3500) break; } await new Promise((r) => setTimeout(r, 80)); } return { go: go === undefined ? '' : String(go), L, i: sc.amb.info() }; });
  for (const l of tr.L) console.log('       ' + l); ok(tr.i.area === 'eshville_past' && tr.i.bed.length === 2 && tr.i.old === 0 && tr.i.peak <= 10, `crossed: ${JSON.stringify(tr.i.bed)}, old voices left ${tr.i.old}, most at once ${tr.i.peak}`);
  // a tab hidden, then leaving
  await ev(() => window.__am.audio.suspend()); await wait(400); ok((await ev(() => window.__am.audio.ctx.state)) === 'suspended', 'tab hidden: the whole sound stands still'); await ev(() => window.__am.audio.resume()); await wait(500); ok((await ev(() => window.__am.audio.ctx.state)) === 'running', 'and goes on');
  const left = await ev(async () => { const T = window.__am, A = T.sc.amb, o = A.out; T.sc.game.setScene ? 0 : 0; A.release(); await new Promise((r) => setTimeout(r, 600)); T.sc.amb.tick(1); return { v: A.bed.length + A.near.length + A.old.length + A.once.length, out: A.out === null, music: +T.audio.eng.musicIn.gain.value.toFixed(2), g: T.feel.sound.ground, o: !!o }; }); ok(left.v === 0 && left.out && left.music > 0.97 && left.g === null, `leaving: ${JSON.stringify(left)}`);
}
if (has('steps') || all) {
  const r = await ev(async () => {
    const T = window.__am, sc = T.sc, S = T.feel.sound, { EVENTS } = await import('/src/v2/feel/table.js'), N = new Map(Object.entries(EVENTS).map(([k, v]) => [v, k])), W = (ms) => new Promise((f) => setTimeout(f, ms)); let C = {}; const f0 = S.fire.bind(S); S.fire = (rec, ...a) => { const n = N.get(rec); if (n && /^(step|move)/.test(n)) C[n] = (C[n] ?? 0) + 1; return f0(rec, ...a); };
    const out = {}, take = (k) => { out[k] = C; C = {}; }, steps = (n) => { for (let i = 0; i < n; i++) for (const v of [100, 200, 350]) T.feel.step(v, sc.sim.hero); T.feel.play('move.land', sc.sim.hero); T.feel.play('move.dash', sc.sim.hero); };
    await T.go('eshville_now'); await W(1500); for (const [k, x, z] of [['earth', 700, 150], ['stone', 2200, 60], ['water', 1720, 200], ['grass', ...((m) => [m.x, m.z])(sc.area.stage.decals.find((d) => d.k === 'moss' && S.ground({ x: d.x, y: 0, z: d.z }) === 3))]]) { T.put(x, z); steps(1); take(k); }
    T.calm(); await T.go('ossuary_now'); await W(1500); const b = sc.area.stage.parts.find((p) => p.mesh === 'bonepile'); S.ground && 0; T.feel.step(200, { x: b.x + 60, y: 0, z: b.z }); take('bones');
    const kinds = {}, heard = [], seen = []; const A = sc.amb, f1 = A._fire.bind(A); A._fire = (...a) => { const v = f1(...a); if (a[8]) heard.push([a[0], A.lastOnce?.pan]); return v; };
    for (const e of sc.sim.enemies) { if (e.dead || e.def.boss || kinds[e.kind]) continue; kinds[e.kind] = 1; T.put(600, 200); await W(300); { const h = sc.sim.hero; e.sight = 0; e.x = h.x + 260; e.z = h.z + 260; e.y = h.y; } for (let i = 0; i < 20 && !A.told.has(e) && !e.active; i++) { A.annT = 0; A.next = 9; await W(150); } seen.push([e.kind, A.told.has(e) ? 'heard' : e.active ? 'awake first' : e.buried ? 'still buried' : 'not', Math.round(Math.hypot(e.x - sc.sim.hero.x, e.z - sc.sim.hero.z))]); await W(1500); }
    take('walk-by'); for (const e of sc.sim.enemies) if (!e.dead && !e.def.boss) sc.sim.wake?.(e); { const e = sc.sim.enemies.find((q) => !q.dead && q.def.material === 'bone'); T.put(500, Math.max(200, e.z - 500)); } const gm = sc.game; gm._pageHidden = true; for (let i = 0; i < 20; i++) { for (let j = 0; j < 30; j++) gm.tick(1 / 60); await W(30); } gm._pageHidden = false; take('awake'); S.fire = f0; return { out, kinds: seen.map((q) => q.join(' ')), heard };
  });
  for (const k in r.out) console.log('       ' + k.padEnd(9) + JSON.stringify(r.out[k])); for (const g of ['earth', 'water', 'grass']) ok(r.out[g]['step.run.' + g] === 1 && r.out[g]['move.land.' + g] === 1 && r.out[g]['move.dash.' + g] === 1, `${g}: walk, run, sprint, landing and roll take it`); ok(r.out.stone['step.run'] === 1, 'stone keeps its old steps'); ok(r.out.bones['step.run.bone'] === 1, 'a heap of bones'); ok(r.heard.length > 0, `heard before seen, among ${r.kinds.join(', ')}: ${JSON.stringify(r.heard)}`); const o = Object.keys(r.out.awake).concat(Object.keys(r.out['walk-by'])).filter((k) => /iron|bones|drag/.test(k)); ok(o.length > 0, 'the steps of the others: ' + [...new Set(o)].join(', '));
}
if (has('queen')) {
  const r = await ev(async () => { const T = window.__am, sc = T.sc, L = []; let last = ''; T.log = L; const t0 = performance.now(); T.obs = setInterval(() => { const A = sc.amb, S = sc.sim?.enemies.find((e) => e.def?.boss && !e.dead), q = [sc.area?.id, sc.cx.phase || '-', A.mode, sc.host.musicId, 'queen ' + (S ? (S.active ? 'awake' : 'still') + (S.kneel > 0 ? ' kneels' : '') : '-'), sc.hud.modal ?? '', A.bed.map((v) => v.name).join('+')].join(' | '); if (q !== last) { last = q; L.push(((performance.now() - t0) / 1000).toFixed(1) + ' ' + q); } }, 60);
    const W = (ms) => new Promise((f) => setTimeout(f, ms)), until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { if (f()) return true; await W(100); } return false; }, Q = () => sc.sim?.enemies.find((e) => e.def?.boss && !e.dead);
    await until(() => sc.ready && !sc.xing && sc.fadeA < 0.05, 20000); const o = { start: [sc.area.id, sc.host.musicId] }; if (sc.area.era === 'past') { const d = sc.area.interact.find((q) => q.id === 'bell_arena') ?? sc.area.interact.find((q) => q.kind === 'bell'); T.put(d.x - 44, d.z); await W(700); sc.cross({}); await until(() => sc.area.era === 'now' && !sc.cx.on, 40000); }
    await until(() => Q()?.active, 8000); o.boss = await until(() => sc.host.musicId === 'boss_banshee', 9000); await W(1500); o.fight = [sc.amb.mode, +T.audio.eng.musicIn.gain.value.toFixed(2)]; const e = Q(); if (e) { e.kneel = 9; await W(1500); o.kneel = [sc.amb.mode, +sc.amb.out.gain.value.toFixed(2), +T.audio.eng.musicIn.gain.value.toFixed(2)]; e.kneel = 0; } clearInterval(T.obs); return { o, L }; });
  for (const l of r.L) console.log('       ' + l); ok(r.o.boss && r.o.fight[0] === 'fight', `her tune is back when she wakes tonight: ${JSON.stringify(r.o)}`); ok(r.o.kneel && r.o.kneel[0] === 'kneel' && r.o.kneel[2] < 0.05, 'the kneel: all falls silent');
}
fs.writeFileSync(path.join(OUT, 'sound_bed_check.json'), JSON.stringify(table, null, 1)); ok(errors.length === 0, 'no errors ' + errors.slice(0, 3).join(' | '));
console.log(`${n - bad}/${n}`); await browser.close(); srv?.close?.(); process.exit(bad ? 1 : 0);
