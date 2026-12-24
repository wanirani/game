// PIECE 4 (SOUND): THE ANVIL in the running game: how many strokes does one hear? (docs/v2/SOUND_FEEL.md 22)
//   node tools/v2/sound_anvil_check.mjs [--areas west_now,forge_now] [--counts 7,6,4,1,0] [--mix: does it stand out of music and bed] [--out /tmp/claude-0/v4/sound/anvil]
// The scene runs with ?piece=4. For 0, 1, 3 and 6 brothers gone, and after the captain, what leaves the world's bed is RECORDED (24 kHz) and the strokes are counted in the recording: an onset in the band
// of the anvil's own partials. The beds are silent meanwhile, so one counts sound, not numbers of the program. It also measures the beat and the pause, changes a flag in the middle of a round, and lays the
// recordings down as wav files. Exit 1 when a count is wrong.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { start } from '../serve.mjs';
import { m4aToWav } from '../audio/m4a_route.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const OUT = opt('out', '/tmp/claude-0/v4/sound/anvil'); fs.mkdirSync(OUT, { recursive: true }); let bad = 0, n = 0; const ok = (c, t) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const SPOT = { eshville_now: [380, 200], west_now: [750, 200], forge_now: [1500, 1000] }, B = ['rolf', 'ian', 'dit', 'bern', 'loren', 'markus'];
const srv = await start(0), port = srv.address().port, browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext(contextOptions('fold_open'))).newPage(), errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); page.on('console', (m) => { if (/ambience:|\[story\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.addInitScript(() => { window.__BN_AUDIO_CODECS = ['m4a']; });
await page.route(/\/assets\/(audio|v2\/audio)\/.+\.m4a(\?.*)?$/, (r) => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: 'audio/wav', body: m4aToWav(f).wav }) : r.fulfill({ status: 404, body: '' }); });
await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=0.2&piece=4`); await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 }); await page.mouse.click(300, 300); await page.keyboard.press('Shift');
const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
await ev(async () => {
  const { audio } = await import('/src/core/audio.js'), T = (window.__an = { audio, sc: window.__v2.scene }); for (let i = 0; i < 60 && !audio.eng; i++) await new Promise((r) => setTimeout(r, 200));
  setInterval(() => { const S = T.sc.sim; if (S?.hero) { S.hero.hp = S.hero.hpMax ?? 100; for (const e of S.enemies) { e.active = false; e.sight = 0; } } if (T.sc.hud?.modal === 'dialog') T.sc.hud.advanceDialog(); }, 60);
  T.flags = (L, done) => { const st = T.sc.host.st, f = st.state.flags; for (const b of ['rolf', 'ian', 'dit', 'bern', 'loren', 'markus']) delete f['p4_' + b + '_sent']; for (const b of L) f['p4_' + b + '_sent'] = true; f.p4_open = true; f.p2_open = true; T.done = done; if (!T.is0) { T.is0 = st.isDone.bind(st); st.isDone = (id) => (id === 'ev6_captain' ? !!T.done : T.is0(id)); } T.sc.setWorldFlags(T.sc.host.worldFlags(), { reload: false }); };
  // the bed alone, without its loops and singles: only what the anvil says goes on record
  await audio.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('rec', class extends AudioWorkletProcessor { constructor() { super(); this.L = []; this.port.onmessage = () => { this.port.postMessage(this.L); this.off = true; }; } process(I) { const x = I[0][0], y = new Float32Array(64); if (x) for (let i = 0; i < 64; i++) y[i] = (x[2 * i] + x[2 * i + 1]) / 2; this.L.push(y); return !this.off; } })`], { type: 'text/javascript' })));
  T.rec = async (sec, at, mid, mix) => { const c = audio.ctx, A = T.sc.amb, out = mix ? audio.eng.master : A.out, p = new AudioWorkletNode(c, 'rec', { channelCount: 1, channelCountMode: 'explicit' }), quiet = mix ? 0 : setInterval(() => { for (const v of [...(A.bed ?? []), ...(A.near ?? [])]) if (v.g?.gain) { v.g.gain.cancelScheduledValues(0); v.g.gain.value = 0; } A.next = 99; }, 30);
    await new Promise((r) => setTimeout(r, 60)); out.connect(p); p.connect(c.destination); const t0 = c.currentTime; T.marks = []; const f0 = A.anvil._stroke; A.anvil._stroke = function (...a) { T.marks.push(+(a[5] - t0).toFixed(2)); return f0.apply(this, a); }; A.tell(); if (mid) setTimeout(() => T.flags(...mid), at * 1000); while (c.currentTime < t0 + sec) await new Promise((r) => setTimeout(r, 50));
    const L = await new Promise((r) => { p.port.onmessage = (e) => r(e.data); p.port.postMessage(0); }); out.disconnect(p); p.disconnect(); clearInterval(quiet); A.anvil._stroke = f0; const o = new Float32Array(L.length * 64); L.forEach((b, i) => o.set(b, i * 64));
    const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { rate: c.sampleRate / 2, b: btoa(s), info: A.anvil.info(), marks: T.marks }; };
});
/** onsets: the first difference of the level in the band 1000 .. 2600 Hz (10 ms steps), a new one no sooner than 0.5 s after the last */
function strokes(r, name) {
  const x = new Float32Array(new Uint8Array(Buffer.from(r.b, 'base64')).buffer), R = r.rate, H = Math.round(R / 100), lv = []; { const W = Buffer.alloc(44 + x.length * 2); W.write('RIFF', 0); W.writeUInt32LE(36 + x.length * 2, 4); W.write('WAVEfmt ', 8); W.writeUInt32LE(16, 16); W.writeUInt16LE(1, 20); W.writeUInt16LE(1, 22); W.writeUInt32LE(R, 24); W.writeUInt32LE(R * 2, 28); W.writeUInt16LE(2, 32); W.writeUInt16LE(16, 34); W.write('data', 36); W.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) W.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * 4)) * 32767), 44 + i * 2); fs.writeFileSync(path.join(OUT, name + '.wav'), W); }
  let l1 = 0, l2 = 0, a = Math.exp(-2 * Math.PI * 500 / R); let e = 0; for (let i = 0; i < x.length; i++) { l1 = a * l1 + (1 - a) * x[i]; l2 = a * l2 + (1 - a) * (x[i] - l1); const y = x[i] - l1 - l2; e += y * y; if (i % H === H - 1) { lv.push(10 * Math.log10(e / H + 1e-12)); e = 0; } }
  const top = Math.max(...lv), T = []; for (let i = 4; i < lv.length; i++) if (lv[i] > top - 14 && lv[i] - Math.min(lv[i - 2], lv[i - 3], lv[i - 4]) > 5 && (!T.length || i / 100 - T[T.length - 1] > 0.5)) T.push(i / 100);
  const G = [[]]; for (let i = 0; i < T.length; i++) { if (i && T[i] - T[i - 1] > 2) G.push([]); G[G.length - 1].push(T[i]); }
  return { T, top, rounds: G, sec: x.length / R };
}
for (const id of opt('areas', 'west_now,forge_now').split(',')) {
  for (const [gone, done, want] of [[0, false, 7], [1, false, 6], [3, false, 4], [6, false, 1], [6, true, 0]].filter((q) => opt('counts', '7,6,4,1,0').split(',').includes(String(q[2])))) {
    const at = await ev(async ([a, L, d, p]) => { const T = window.__an; T.flags(L, d); if (T.sc.area?.id !== a) await T.sc.gotoArea(a, null); for (let i = 0; i < 100 && !T.sc.ready; i++) await new Promise((r) => setTimeout(r, 100)); T.sc._enterAt(null, { x: p[0], z: p[1], y: a === 'forge_now' ? 300 : 0 }); const h = T.sc.sim.hero; return [Math.round(h.x), Math.round(h.y), Math.round(h.z)]; }, [id, B.slice(0, gone), done, SPOT[id]]);
    for (let i = 0; i < 40 && !(await ev(() => window.__an.sc.amb.w4 && window.__an.sc.amb.anvil.count > 0)); i++) await wait(500);
    if (want === 0) await wait(3500); const r = await ev(([s]) => window.__an.rec(s), [want * 1.1 * 2 + 9]), q = strokes(r, `${id}_${want}`), full = q.rounds.slice(0, -1).map((g) => g.length), gaps = q.rounds.flatMap((g) => g.slice(1).map((t, i) => t - g[i])), rest = q.rounds.slice(1).map((g, i) => g[0] - q.rounds[i][q.rounds[i].length - 1]);
    if (want === 0) ok(q.top < -90 || r.info.n === 0 && q.T.length === 0, `${id} after the captain: no stroke in ${q.sec.toFixed(1)} s (level ${q.top.toFixed(0)} dB)`);
    else ok(full.length > 0 && full.every((v) => v === want), `${id} ${at}, ${gone} gone: rounds heard ${JSON.stringify(q.rounds.map((g) => g.length))} (want ${want}; the last may be cut) | beat ${gaps.length ? Math.min(...gaps).toFixed(2) + ' - ' + Math.max(...gaps).toFixed(2) : '-'} s, from the last stroke to the next round ${rest.map((v) => v.toFixed(2)).join(' ')} s | ${r.info.db} dB ${r.info.lp} Hz, top ${q.top.toFixed(0)} dB | heard at ${q.T.map((v) => v.toFixed(1)).join(' ')} | laid at ${r.marks.map((v) => v.toFixed(1)).join(' ')}`);
  }
}
{ // a relief in the middle of a round takes one stroke away in that very round
  await ev(() => { const T = window.__an; T.flags(['rolf', 'ian'], false); }); const r = await ev(([s]) => window.__an.rec(s, 2.4, [['rolf', 'ian', 'dit'], false]), [14]), q = strokes(r, 'relief_in_round'); ok(q.rounds[0].length === 4, `a relief 2.4 s into a round of five: that round has ${q.rounds[0].length} strokes (want 4), the next ${q.rounds[1]?.length} | heard at ${q.T.join(' ')} | laid at ${r.marks.join(' ')}`);
  const t = await ev(async () => { const T = window.__an, A = T.sc.amb; T.flags(['rolf', 'ian', 'dit', 'bern', 'loren', 'markus'], false); await new Promise((r) => setTimeout(r, 1500)); T.flags(['rolf', 'ian', 'dit', 'bern', 'loren', 'markus'], true); await new Promise((r) => setTimeout(r, 700)); const a = A.anvil.info(), b = A.info().bed; await new Promise((r) => setTimeout(r, 2600)); return [a, b, A.anvil.info(), A.info().bed]; }); ok(t[0].n === 0 && t[0].still > 0 && t[2].still === 0, `the hammer is laid down: two seconds only the deep: ${JSON.stringify(t[1])}, then ${JSON.stringify(t[3])}`);
}
if (argv.includes('--mix')) for (const id of ['eshville_now', 'west_now', 'forge_now']) {   // does it stand out of music and bed? the level in a third of an octave around its two loudest partials while it rings, against the same band between the rounds
  await ev(async ([a, p]) => { const T = window.__an; T.flags([], false); if (T.sc.area?.id !== a) await T.sc.gotoArea(a, null); for (let i = 0; i < 100 && !T.sc.ready; i++) await new Promise((r) => setTimeout(r, 100)); T.sc._enterAt(null, { x: p[0], z: p[1], y: a === 'forge_now' ? 300 : 0 }); }, [id, SPOT[id]]); await wait(6000);
  const r = await ev(() => window.__an.rec(13, 0, null, true)), x = new Float32Array(new Uint8Array(Buffer.from(r.b, 'base64')).buffer), R = r.rate, W = Math.round(R * 0.25); strokes(r, id + '_mix');
  const lev = (t, f) => { const i0 = Math.round(t * R); let q = 0; for (const k of [0.97, 0.985, 1, 1.015, 1.03]) { let re = 0, im = 0; for (let i = 0; i < W; i++) { const v = (x[i0 + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / W)), w = 2 * Math.PI * f * k * i / R; re += v * Math.cos(w); im += v * Math.sin(w); } q += re * re + im * im; } return 10 * Math.log10(q / W / W + 1e-14); };
  const M = r.marks.filter((t) => t > 0.4 && t < 12.5), last = M.filter((t, i) => i === M.length - 1 || M[i + 1] - t > 2)[0], res = []; for (const f of [1174.7, 2349.3]) { const on = M.map((t) => lev(t + 0.05, f)), off = [1.6, 1.9, 2.2, 2.5].map((d) => lev(last + d, f)), a = (L) => L.reduce((p, q) => p + q, 0) / L.length; res.push(`${Math.round(f)} Hz ${(a(on) - a(off)).toFixed(1)} dB`); }
  console.log(`     ${id}: over music and bed in its own bands: ${res.join(', ')} | ${r.info.db} dB ${r.info.lp} Hz`);
}
ok(errs.length === 0, 'no errors ' + errs.slice(0, 4).join(' | ')); console.log(`${n - bad}/${n}`); await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
