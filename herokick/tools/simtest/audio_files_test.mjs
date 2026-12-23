// 고친 소리 코드의 node 시험 (브라우저 없이): 가짜 AudioContext 로 시작 시각 · 건너뛰기 · 크기 · 재생 속도 · 똑딱 · 조성 · 덕킹을 본다
// node tools/simtest/audio_files_test.mjs [herokick 폴더]   (받은 꾸러미 stage2b 의 test_audio.mjs 그대로 — FILE_TRACKS 를 audio/files.js 에서 읽는 것만 다르다)
import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')); const imp = (p) => import(pathToFileURL(path.join(root, 'src', p)).href);
let T = 10; const log = [];
const param = (v = 0, tag = '') => { const p = { value: v, ev: [], tag }; for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) p[k] = (x, t, c) => { p.ev.push([k, x, t, c]); if (k === 'setValueAtTime') p.value = x; return p; }; p.cancelScheduledValues = p.cancelAndHoldAtTime = (t) => { p.ev.push(['cancel', t]); return p; }; p.setValueCurveAtTime = () => p; return p; };
class Node_ { constructor(k) { this.kind = k; this.to = []; } connect(n) { this.to.push(n); return n; } disconnect() {} addEventListener() {} }
const mk = (k, ps = {}) => { const n = new Node_(k); for (const q in ps) n[q] = param(ps[q], q); return n; };
class AC { constructor() { this.state = 'running'; this.sampleRate = 44100; this.destination = mk('dest'); this.listener = {}; } get currentTime() { return T; }
  createGain() { return mk('gain', { gain: 1 }); } createBiquadFilter() { return mk('bq', { frequency: 350, Q: 1, gain: 0, detune: 0 }); } createStereoPanner() { return mk('pan', { pan: 0 }); }
  createDynamicsCompressor() { return mk('comp', { threshold: 0, knee: 0, ratio: 1, attack: 0, release: 0 }); } createWaveShaper() { return mk('ws'); } createConvolver() { return mk('conv'); } createDelay() { return mk('delay', { delayTime: 0 }); } createAnalyser() { return mk('an'); } createChannelMerger() { return mk('m'); } createChannelSplitter() { return mk('s'); }
  createConstantSource() { const n = mk('cs', { offset: 1 }); n.start = n.stop = () => {}; return n; } createPeriodicWave() { return {}; }
  createOscillator() { const n = mk('osc', { frequency: 440, detune: 0 }); n.start = (t) => log.push({ k: 'osc', t, n }); n.stop = () => {}; n.setPeriodicWave = () => {}; return n; }
  createBufferSource() { const n = mk('src', { playbackRate: 1, detune: 0 }); n.start = (t, off) => log.push({ k: 'src', t: t ?? T, off: off || 0, name: n.buffer && n.buffer.name, n }); n.stop = () => {}; return n; }
  createBuffer(c, len, sr) { return { length: len, duration: len / sr, sampleRate: sr, getChannelData: () => new Float32Array(len), copyToChannel() {} }; }
  decodeAudioData() { return Promise.reject(new Error('x')); } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); } }
const { loadData } = await imp('data/index.js'); await loadData();      // window 를 만들기 전에: node 의 파일 읽기로
globalThis.window = { AudioContext: AC, addEventListener() {}, removeEventListener() {} };
const { AudioSys } = await imp('audio/index.js'); const { renderStinger } = await imp('audio/music.js'); const { FILE_TRACKS } = await imp('audio/files.js'); 
const ctx = { bus: null, assets: { has: () => false, url: (p) => p, buffer: () => Promise.reject(new Error('none')) }, settings: {}, t: (k) => k, ui: null };
const A = new AudioSys(ctx); await A.unlock(); clearInterval(A._timer); await A.load({}).catch(() => {});
let bad = 0; const ok = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + '  ' + d); if (!c) bad++; }; const near = (a, b, e = 1e-3) => Math.abs(a - b) <= e;
const F = (name, dur) => ({ name, duration: dur }); const put = (p, d) => A._files.set('audio/' + p + '.mp3', F(p, d));
A.tracks.file = () => null;
for (const [n, d] of [['cutin_in', .7], ['cutin_ult', 1], ['cutin_clash', .6], ['shot_half', .5], ['hit_heavy', .5], ['cross_drop', .8], ['ui_ok', .2]]) put('sfx/' + n, d);
const one = (name, o) => { T += 1; log.length = 0; const v = A.play(name, o); const s = log.find((e) => e.name === 'sfx/' + name); return { s, v, g: s && s.n.to[0], subs: log.filter((e) => e !== s).length }; };
for (const [n, beat, want] of [['cutin_in', 6.5 / 60, .183], ['cutin_in', 11 / 60, .183], ['cutin_ult', 6.5 / 60, .317], ['cutin_ult', 19 / 60, .317], ['cutin_clash', 7 / 60, .116], ['cutin_clash', 11 / 60, .116]]) {
  const r = one(n, { ui: true, beat }); const boom = r.s.t - T + (want - r.s.off) / r.s.n.playbackRate.value; ok(`${n} beat ${beat.toFixed(3)}`, near(boom, beat, .001) && r.s.off >= 0 && r.s.t >= T, `쾅 ${boom.toFixed(4)} 초, 건너뜀 ${r.s.off.toFixed(3)}, 기다림 ${(r.s.t - T).toFixed(3)}`); }
{ const r = one('cutin_in', { ui: true }); ok('beat 없음 = 처음부터', r.s.off === 0 && r.s.t === T); }
{ const lo = [], hi = []; for (let i = 0; i < 60; i++) { lo.push(one('shot_half', { power: 0 }).s.n.playbackRate.value); hi.push(one('shot_half', { power: 1 }).s.n.playbackRate.value); } const m = (a) => a.reduce((x, y) => x + y) / a.length; ok('세기 → 빠르기', m(lo) > m(hi) + .05, `약 ${m(lo).toFixed(3)} · 강 ${m(hi).toFixed(3)}`);
  const a = one('shot_half', { power: 0 }), b = one('shot_half', { power: 1 }), c = one('shot_half', {}); ok('세기 → 크기', near(a.g.gain.value, .8) && near(b.g.gain.value, 1.1) && c.g.gain.value === 1, [a, b, c].map((x) => x.g.gain.value.toFixed(2)).join(' · ')); ok('센 타격에만 낮은 층', a.subs === 0 && b.subs > 0 && c.subs === 0, `${a.subs} · ${b.subs} · ${c.subs}`); }
{ const v = []; for (let i = 0; i < 20; i++) v.push(one('cross_drop', {}).s.n.playbackRate.value); ok('cross_drop 은 흔들지 않음', v.every((x) => x === 1)); }
// 음악
{ const M = A.tracks; M.stop(.01); T += 2; M.pump(); const buf = { ...F('m', 78.857) }; M.file = () => Promise.resolve(buf); M.setTempo(1); M.tempo = 1; log.length = 0; M.play('match_a', { fade: 1 }); await 0; await 0; await new Promise((r) => setTimeout(r, 1)); const run = M.cur; const st = T;
  ok('첫 박을 바로 크게', run.gain.gain.ev.at(-1)[0] === 'setValueAtTime' && near(run.gain.gain.ev.at(-1)[1], .72), JSON.stringify(run.gain.gain.ev.at(-1)));
  const step = (sec) => { const n = Math.round(sec / .04); for (let i = 0; i < n; i++) { T += .04; M.pump(); } }; step(3); log.length = 0; step(4); ok('똑딱 없음 (급하지 않음)', log.length === 0);
  M.setUrgency(1); M.setTempo(1.06); const seen = []; const tr = []; let pos = (T - st), rt = run.rate; for (let i = 0; i < 250; i++) { log.length = 0; T += .04; pos += .04 * run.n0 || 0; M.pump(); for (const e of log) seen.push(e.t); tr.push([T, run.pos, run.rate]); }
  ok('마지막 순간 빠르기 1.06', near(run.src.playbackRate.value, 1.06, .002), run.src.playbackRate.value.toFixed(4)); const uniq = [...new Set(seen.map((x) => x.toFixed(4)))].map(Number).sort((a, b) => a - b); const beat = 60 / 140; const err = uniq.map((t) => { let q = tr[0]; for (const z of tr) if (z[0] <= t) q = z; const p = q[1] + (t - q[0]) * q[2] - .014; return Math.abs(p / beat - Math.round(p / beat)) * beat / q[2] * 1000; });
  ok('똑딱이 박 위에', uniq.length >= 23 && Math.max(...err) < 12, `10초에 ${uniq.length}번, 어긋남 최대 ${Math.max(...err).toFixed(1)} ms`); const gaps = uniq.slice(-10).map((x, i, a) => i ? x - a[i - 1] : 0).slice(1); ok('똑딱 간격', gaps.every((g) => near(g, beat / 1.06, .004)), gaps[3].toFixed(4) + ' 초');
  M.setTempo(1); M.setUrgency(0); step(3); ok('빠르기 되돌림', near(run.src.playbackRate.value, 1, .002));
  const freq = (key) => { log.length = 0; renderStinger(A.ac, A.mix.input.music, 'goal', 'match_a', T, 1, key); return log.filter((e) => e.k === 'osc').map((e) => e.n.frequency.ev.length ? e.n.frequency.ev[0][1] : e.n.frequency.value); };
  const pc = (f) => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12; const E = freq(FILE_TRACKS.match_a), G = freq(FILE_TRACKS.golden); ok('스팅어 조: 경기 = 마단조, 골든골 = 바단조', pc(E[0]) === 4 && pc(G[0]) === 5, `${pc(E[0])} · ${pc(G[0])}`); log.length = 0; M.stinger('goal'); ok('파일로 도는 동안 파일의 조', pc(log.find((e) => e.k === 'osc').n.frequency.ev[0]?.[1] ?? log.find((e) => e.k === 'osc').n.frequency.value) === 4); 
  M.file = () => null; M.play('golden', { fade: 1 }); step(3); ok('golden 파일이 없으면 1.08배', near(run.src.playbackRate.value, 1.08, .003), run.src.playbackRate.value.toFixed(3)); M.stop(.01); T += 2; M.pump(); M.play('match_a'); log.length = 0; step(1); ok('합성 곡은 그대로', log.length > 10, log.length + ' 음'); M.stop(.01); }
// 목소리
{ put('voice/yi_sunsin_goal', 2.2); put('voice/yi_sunsin_hit', 1.1); put('voice/sp_uldolmok_whirlpool', 2); A.match = { players: [{ heroId: 'yi_sunsin' }] }; T += 5; A.mix.releaseAll(); log.length = 0;
  const e1 = A._voice(0, 'shout', .12, 'uldolmok_whirlpool'); ok('필살기 대사', near(e1, T + 2.12), log.map((x) => x.name).join()); ok('대사 동안 음악 −4 dB', A.mix.duckDb() === -4, A.mix.duckDb() + ' dB'); T += .6; ok('대사 중 맞는 소리는 끼어들지 않음', A._voice(0, 'hit') === null); const g = A.voice._lines.get(0).gain; const e2 = A._voice(0, 'goal', 0); ok('골 대사는 앞 대사를 지우고 나옴', e2 > 0 && g.gain.ev.some((x) => x[0] === 'setTargetAtTime' && x[1] === 0)); T = e2 - .1; A._pump(); const mid = A.mix.duckDb(); T = e2 + .1; A._pump(); ok('대사가 끝나면 음악이 돌아옴', mid === -4 && A.mix.duckDb() === 0, `${mid} → ${A.mix.duckDb()}`); }
console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
