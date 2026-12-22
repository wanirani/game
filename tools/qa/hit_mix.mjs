// 타격음 혼합 측정 (타격감, owner: HIT): 무기 × 세기 × 재질마다 '그 틱에 나는 소리 전부'(휘두르기 + 타격 + 재질 + 치명타)를 게임 음량(음악 0.6 · 효과 0.8)
// 그대로 OfflineAudioContext 로 섞어 K-가중 순간 라우드니스(LUFS-M 400 ms)·50 ms RMS·첫 15 ms 피크·전체 피크를 잰다. 음악 기준 = 무대 곡의 같은 창 평균.
// node tools/qa/hit_mix.mjs [--root TREE] [--n 3] [--mat bone,flesh,metal]
import path from 'node:path';
import { launchBrowser, startStatic } from './lib/server.mjs';
import { routeM4a } from '../audio/m4a_route.mjs';
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..'))));
const srv = await startStatic(ROOT, { brotli: false }), browser = await launchBrowser(), page = await (await browser.newContext()).newPage();
await page.route('**/__mix__.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><canvas id="game"></canvas>' }));
await routeM4a(page, ROOT); await page.goto(`${srv.origin}/__mix__.html`);
const rows = await page.evaluate(async ({ N, MATS }) => {
  const A = await import('/src/core/audio.js'), I = await import('/src/game/impact.js'), { MOVESETS } = await import('/src/data/movesets.js');
  const SR = 44100, D = 0.6, dc = new OfflineAudioContext(1, 1, SR), ix = await (await fetch('/assets/audio/sfx_v2/index.json')).json(), vb = {};
  const need = (n) => ix.sfx[n]?.f ?? [];
  const load = async (n) => { for (const id of need(n)) vb[id] ??= { buf: await dc.decodeAudioData(await (await fetch(`/assets/audio/sfx_v2/${id}.m4a`)).arrayBuffer()), off: 0 }; };
  for (const n of ['hit', 'hit_heavy', 'crit', 'hit_flesh', 'hit_bone', 'hit_stone', 'hit_ghost', 'impact_crack', 'clang', 'slash', 'slash_heavy', 'whip', 'whip_crack', 'holy', 'magic', 'dash']) await load(n);
  const kw = (x) => { const K0 = Math.tan(Math.PI * 1681.974450955533 / SR), Q = 0.7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416; let K = K0, a0 = 1 + K / Q + K * K; const s1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; K = Math.tan(Math.PI * 38.13547087602444 / SR); const q2 = 0.5003270373238773; a0 = 1 + K / q2 + K * K; const s2 = [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / q2 + K * K) / a0]; const f = (x, s) => { const o = new Float64Array(x.length); let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = s[0] * v + s[1] * a + s[2] * b - s[3] * c - s[4] * d; b = a; a = v; d = c; c = y; o[i] = y; } return o; }; return f(f(x, s1), s2); };
  const stat = (b) => {
    const L = b.getChannelData(0), Rr = b.getChannelData(1), a = kw(L), c = kw(Rr); let pk = 0, tr = 0; const i0 = (D * SR) | 0;
    for (let i = 0; i < L.length; i++) { const m = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); if (m > pk) pk = m; if (i >= i0 && i < i0 + SR * 0.02 && m > tr) tr = m; }
    const w = (SR * 0.4) | 0; let s = 0, best = 0; for (let i = 0; i < L.length; i++) { s += a[i] ** 2 + c[i] ** 2; if (i >= w) s -= a[i - w] ** 2 + c[i - w] ** 2; if (s > best) best = s; }
    const w2 = (SR * 0.05) | 0; let s2 = 0, b2 = 0; for (let i = 0; i < L.length; i++) { s2 += a[i] ** 2 + c[i] ** 2; if (i >= w2) s2 -= a[i - w2] ** 2 + c[i - w2] ** 2; if (s2 > b2) b2 = s2; }
    return { lm: -0.691 + 10 * Math.log10(best / w + 1e-20), st: -0.691 + 10 * Math.log10(b2 / w2 + 1e-20), pk, tr };
  };
  const bank = () => { const m = {}; return { sample: (n) => { const d = ix.sfx[n]; if (!d) return null; return m[n] ??= { bufs: d.f.map((id) => vb[id]).filter(Boolean), g: d.g, rev: d.rev, room: d.room, vr: d.vr, last: -1 }; } }; };
  const render = async (calls) => { const oc = new OfflineAudioContext(2, SR * 2.4, SR), e = new A.Engine(oc); e.setVolumes(0.6, 0.8); e.v2 = bank(); for (const [k, n, o] of calls) { if (k === 'soft') e.soften?.(n, o); else e.sfx(n, { ...o, delay: D }); } return stat(await oc.startRendering()); };
  const capture = (mv, wt, cls, mat, crit) => {
    const calls = [['sfx', mv.sfx, {}]], S = A.audio, s0 = S.sfx, f0 = S.softenSfx;
    S.sfx = (n, o) => calls.push(['sfx', n, { ...o, x: undefined }]); S.softenSfx = (n, k) => calls.push(['soft', n, k]);
    const T = { time: 1 + Math.random() * 1e4 }, w = { time: T.time, game: T, camera: null, fx: null };
    try { I.impact(w, { team: 'player', dir: 1, tags: ['melee'], hitstop: mv.hitstop, moveId: mv.id, owner: { cx: 0 }, kb: [1, 1] }, { kind: 'enemy', cx: 50, cy: 0, def: { material: mat, kbResist: mat === 'metal' ? 0.7 : 0 }, stats: { maxHp: 100 } }, { cls, crit, dmg: 10, hx: 50, hy: 0, moveId: mv.id, wt, fxType: 'cut' }); } finally { S.sfx = s0; S.softenSfx = f0; }
    return calls;
  };
  const out = [], avg = (a, k) => a.reduce((s, v) => s + v[k], 0) / a.length;
  const music = []; for (const t of ['stage', 'castle', 'church', 'arena', 'boss']) { try { const r = await fetch(`/assets/audio/music/${t}.m4a`); if (!r.ok) continue; const b = await dc.decodeAudioData(await r.arrayBuffer()); const mi = (await (await fetch('/assets/audio/music/index.json')).json()).tracks[t]; const oc = new OfflineAudioContext(2, SR * 6, SR), e = new A.Engine(oc); e.setVolumes(0.6, 0.8); const s = oc.createBufferSource(), g = oc.createGain(); s.buffer = b; g.gain.value = 10 ** ((mi.trim ?? 0) / 20); s.connect(g); g.connect(e.musicIn); s.start(0, 20); const q = stat(await oc.startRendering()); music.push({ t, lm: q.lm }); } catch (e) { music.push({ t, err: String(e).slice(0, 80) }); } }
  for (const wt of ['dagger', 'whip', 'sword', 'spear', 'staff', 'greatsword']) for (const [cls, mv] of [['L', MOVESETS[wt].ground[0]], ['M', MOVESETS[wt].ground[1]], ['H', MOVESETS[wt].up], ['F', MOVESETS[wt].ground.at(-1)], ['crit', MOVESETS[wt].ground[0]]]) {
    const rs = []; for (const mat of MATS) for (let i = 0; i < N; i++) rs.push(await render(capture(mv, wt, cls === 'crit' ? 'L' : cls, mat, cls === 'crit')));
    out.push({ wt, cls, sfx: mv.sfx, lm: avg(rs, 'lm'), st: avg(rs, 'st'), pk: Math.max(...rs.map((r) => r.pk)), tr: avg(rs, 'tr') });
  }
  const sw = []; for (const n of ['slash', 'slash_heavy', 'whip', 'whip_crack', 'hit', 'hit_heavy']) { const rs = []; for (let i = 0; i < N; i++) rs.push(await render([['sfx', n, {}]])); sw.push({ n, lm: avg(rs, 'lm') }); }
  return { out, music, sw };
}, { N: Number(opt('n', 2)), MATS: String(opt('mat', 'bone,flesh,metal')).split(',') });
console.log('music', rows.music.map((m) => `${m.t} ${m.lm?.toFixed(1) ?? m.err}`).join('  ')); console.log('alone', rows.sw.map((m) => `${m.n} ${m.lm.toFixed(1)}`).join('  '));
for (const r of rows.out) console.log(r.wt.padEnd(11), r.cls.padEnd(5), `LUFS-M ${r.lm.toFixed(1)}  50ms ${r.st.toFixed(1)}  first20ms ${r.tr.toFixed(2)}  peak ${r.pk.toFixed(2)}`);
const m = (c) => { const a = rows.out.filter((r) => r.cls === c); return a.reduce((s, r) => s + r.lm, 0) / a.length; };
console.log(`mean L ${m('L').toFixed(1)}  M ${m('M').toFixed(1)}  H ${m('H').toFixed(1)}  F ${m('F').toFixed(1)}  crit ${m('crit').toFixed(1)}`);
await browser.close(); await srv.close();
