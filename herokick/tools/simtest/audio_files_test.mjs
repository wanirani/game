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
const { AudioSys } = await imp('audio/index.js'); const { renderStinger, STING_KEY } = await imp('audio/music.js'); const { FILE_TRACKS } = await imp('audio/files.js'); 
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
  M.file = () => null; M.play('golden', { fade: 1 }); step(3); ok('golden 파일이 없으면 1.08배', near(run.src.playbackRate.value, 1.08, .003), run.src.playbackRate.value.toFixed(3)); M.stop(.01); T += 2; M.pump();
  log.length = 0; M.stinger('goal'); ok('노래가 없는 경기의 스팅어는 정해 둔 조 (라장조: 메뉴 곡과 승리 곡의 조)', STING_KEY.root % 12 === 2 && pc(log.find((e) => e.k === 'osc').n.frequency.ev[0]?.[1] ?? log.find((e) => e.k === 'osc').n.frequency.value) === 2);
  M.play('match_a'); log.length = 0; step(1); ok('합성 곡은 그대로', log.length > 10, log.length + ' 음'); M.stop(.01); }
// 목소리
{ put('voice/yi_sunsin_goal', 2.2); put('voice/yi_sunsin_hit', 1.1); put('voice/sp_uldolmok_whirlpool', 2); A.match = { players: [{ heroId: 'yi_sunsin' }] }; T += 5; A.mix.releaseAll(); log.length = 0;
  const e1 = A._voice(0, 'shout', .12, 'uldolmok_whirlpool'); ok('필살기 대사', near(e1, T + 2.12), log.map((x) => x.name).join()); ok('대사 동안 음악 −4 dB', A.mix.duckDb() === -4, A.mix.duckDb() + ' dB'); T += .6; ok('대사 중 맞는 소리는 끼어들지 않음', A._voice(0, 'hit') === null); const g = A.voice._lines.get(0).gain; const e2 = A._voice(0, 'goal', 0); ok('골 대사는 앞 대사를 지우고 나옴', e2 > 0 && g.gain.ev.some((x) => x[0] === 'setTargetAtTime' && x[1] === 0)); T = e2 - .1; A._pump(); const mid = A.mix.duckDb(); T = e2 + .1; A._pump(); ok('대사가 끝나면 음악이 돌아옴', mid === -4 && A.mix.duckDb() === 0, `${mid} → ${A.mix.duckDb()}`); }
// 응원석 (stands.js · calls.js · stands_table.js, ARCHITECTURE 13.7절): 단계마다 한 판을 통째로 — 누가 언제 말하는가의 규칙
{ const { readFileSync } = await import('node:fs'); const json = (p) => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
  const table = json('assets/audio/packs.json'), man = json('assets/manifest.json').files, lines = json('tools/audio/src/lines.json');
  const D = await imp('data/index.js'), sim = await imp('sim/index.js'), { standsFor, peopleOf, loudOf, SAY, PAIRS, TIERS } = await imp('audio/stands_table.js');
  const { stageOf } = await imp('data/career/venues.js');
  const [CS, CT, CM] = [await imp('career/state.js'), await imp('career/transfer.js'), await imp('career/match.js')];
  const items = new Map(); for (const [p, k] of Object.entries(table.packs)) for (const [key, [, len]] of Object.entries(k.items)) items.set(key, { pack: p, sec: len / table.rate });
  const has = (p) => man[p] !== undefined;
  // 표가 가리키는 말이 모두 있고, 글도 있다
  { const miss = []; for (const [w, sits] of Object.entries(SAY)) for (const [, list] of Object.entries(sits)) for (const i of list) { const n = `town_${w}_${i}`; if (!items.has(`audio/stands/${n}.mp3`) || !lines[n] || !lines[n].ko) miss.push(n); } for (const [a, b] of Object.entries(PAIRS)) if (!items.has(`audio/stands/town_${a}.mp3`) || !items.has(`audio/stands/town_${b}.mp3`)) miss.push(a);
    ok('표의 말이 모두 파일과 글로 있다', !miss.length, miss.join() || Object.keys(lines).length + '줄'); ok('크기 표에 없는 소리가 없다', [...items.keys()].filter((k) => k.startsWith('audio/stands/') && !k.includes('/call_') && loudOf(k.slice(13, -4)) === -18 && !/groan|away_/.test(k)).length === 0); }
  // 단계마다 받는 것: 위의 리그 것은 그 리그에서만, 도전 모드는 골든골 곡을 받지 않는다
  const matchOf = (tier, crowd, home, seed, x = {}) => { const d = CS.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON'; const it = JSON.parse(JSON.stringify(CM.kickoff(CT.joinClub(CS.createCareer(d, 'test' + seed), 'kr6_mangwon').state).intent)); it.context.venue.tier = tier; it.context.venue.crowd = crowd; it.context.career.home = home; Object.assign(it.context.venue, x.venue); Object.assign(it.context.career, x.career); if (x.options) Object.assign(it.config.options, x.options); return { config: { ...it.config, humans: [] }, context: it.context }; };
  const infoOf = (m, context) => ({ home: m.cfg.home, away: m.cfg.away, pitch: D.getPitch(m.cfg.pitch), who: m.players.map((p) => D.whoOf(m, p)), heroIds: m.players.map((p) => p.heroId).filter(Boolean), specials: [], summons: [], context });
  const assets = { has, json: async (p) => (p === 'audio/packs.json' ? table : null), url: (p) => p, buffer: () => new Promise(() => {}) };
  const CASES = [['0단계 18명', 0, 18, true, 3], ['0단계 3명', 0, 3, true, 9], ['0단계 원정', 0, 18, false, 11], ['1단계 45명', 1, 45, true, 5], ['2단계', 2, 150, true, 7], ['3단계', 3, 1200, true, 7], ['4단계', 4, 6000, true, 7], ['5단계', 5, 15000, true, 3], ['6단계', 6, 30000, true, 7], ['영웅 경기', 'hero', 0, true, 5],
    // 시험판 10 (TOP_SPEC 9장): 구단의 북과 첫 구호와 나팔 · 원정석 · 맞수 · 컵의 결승(중립 · 골든골)
    ['4단계 우리 구장', 4, 6500, true, 6, { venue: { voice: stageOf({ id: 'kr2_busan' }, { tier: 4, round: 6, rounds: 11 }).voice } }], ['5단계 원정', 5, 26000, false, 3, { venue: { voice: stageOf({ id: 'kr1_seoul' }, { tier: 5, round: 4, rounds: 11 }).voice }, career: { star: 8 } }],
    ['5단계 맞수', 5, 30000, true, 6, { venue: { voice: stageOf({ id: 'kr1_ulsan' }, { tier: 5, round: 4, rounds: 11, rival: true }).voice } }], ['컵의 결승', 5, 30000, true, 6, { venue: { cup: 2, neutral: true, voice: stageOf(null, { tier: 5, cup: 2 }).voice }, career: { cup: { id: 'kr_cup', stage: 2, final: true }, home: null }, options: { golden: true } }]].filter(([n]) => !process.env.HK_ONLY || n.includes(process.env.HK_ONLY));
  // 컵의 결승은 골든골까지 가는 경기라야 한다: 6 부터 차례로, 처음으로 골든골이 들어가는 씨앗 (경기의 규칙이 바뀌면 그 씨앗도 바뀐다)
  { const c = CASES.find((q) => q[0] === '컵의 결승'); if (c) for (let s = c[4]; s < c[4] + 80; s++) { const m = sim.createMatch(matchOf(c[1], c[2], c[3], s, c[5]).config); let hit = false; for (let k = 0; k < 14000 && m.phase !== 'ended'; k++) { sim.step(m, []); if (m.period >= 3 && m.events.some((e) => e.type === 'goal')) { hit = true; break; } } if (hit) { c[4] = s; break; } } }
  const loud = (list) => 10 * Math.log10(list.reduce((a, q) => a + 10 ** ((q.lufs - (q.to ? 3 : 0)) / 10), 0));      // 함께 나는 소리의 크기 (한쪽 묶음은 3 dB 낮게 친다)
  const kindOf = (n) => (/^town_(?!go|ooh|aww|cheer|count)|^pa_/.test(n) ? 'line' : /^town_/.test(n) ? 'group' : 'other');
  const play = async (tier, crowd, home, seed, o = {}) => {
    const mk1 = tier === 'hero' ? { config: { home: 'kor', away: 'fra', pitch: 'grass', halfSeconds: 60, seed, humans: [], mode: 'quick', difficulty: ['normal', 'normal'], options: { golden: false } }, context: null } : matchOf(tier, crowd, home, seed, o.x);
    const m = sim.createMatch(mk1.config), S = new AudioSys({ ...ctx, assets, settings: { crowdVoice: o.words !== false } }); await S.unlock(); clearInterval(S._timer);
    await S.load(infoOf(m, mk1.context)); const plan = [...S._plan || [], ...(S._todo || []), ...[...S._cuts.keys()]];
    for (const [k, v] of items) if (!(o.without || []).some((p) => v.pack === `audio/pack/${p}.mp3`)) S._files.set(k, F(k.slice(6, -4), v.sec));
    for (const id of ['song_rise', 'song_scarf', 'song_more']) for (const lo of ['', '#lo']) S._files.set(`audio/music/${id}.mp3${lo}`, F('music/' + id, 40));      // 응원가의 녹음이 풀려 있어도 (낱말 없는 chant_ 은 위의 묶음에 있다) 부르지 않는다
    const said = [], calls = [], contacts = [], errs = []; log.length = 0;
    S.begin(m); if (S.stands) S.stands.onSound = (n, at, end, q) => said.push({ n, at, end, word: !!(q && q.word), lufs: (q && q.lufs) ?? -28, to: !!(q && q.to) }), S.stands.onDrop = (n, at) => { const i = said.findIndex((s) => s.n === n && s.at === at); if (i >= 0) said.splice(i, 1); }; if (S.calls) S.calls.onCall = (n, at) => calls.push({ n, at });
    const give = S.mix.give.bind(S.mix); S.mix.give = (...a) => { contacts.push(T); return give(...a); };
    const synth = S.crowd._clap; let claps = 0; if (synth) S.crowd._clap = (...a) => { claps++; return synth.apply(S.crowd, a); };
    let k = 0, frozen = 0, near = null, third = 0; const t0 = T, goals = [], drums = []; if (S.stands && S.stands._beats) { const f = S.stands._beats; S.stands._beats = function (t, on, hi) { drums.push(t); return f.call(this, t, on, hi); }; }
    while (m.phase !== 'ended' && k < 14000) { sim.step(m, []); k++; T += 1 / 60; if (m.period >= 3 && !third) third = T; try { for (const e of m.events) { if (e.type === 'goal') goals.push({ at: T, ours: e.team === 0, third: m.period >= 3 }); S.onEvent(e, m); } S.sync(m); S.update(); if (k % 2 === 0) S._pump(); } catch (e) { if (errs.length < 3) errs.push(e.stack.split('\n').slice(0, 2).join(' ')); }
      if (k >= 2400 && o.near && !near && !(S.stands && ['!groan', '!aww'].some((c) => (S.stands.cd[c] || 0) > T))) {      // 탄식은 몇 초에 한 번이다(stands.js once): 바로 앞에 진짜 탄식이 있었으면 그 쉼이 끝난 다음에 잰다
        const t1 = T; S.crowd.react('nearMiss', 1, 0); for (let i = 0; i < 60; i++) { T += 1 / 60; S.sync(m); if (i % 2) S._pump(); } near = said.filter((s) => s.at >= t1 && /^(town_aww|groan)/.test(s.n)).map((s) => s.at - t1); }
      if (k === 1500) { const n = said.length + calls.length; for (let i = 0; i < 300; i++) { S.sync(m); S._pump(); } frozen = said.length + calls.length - n; } }      // 멈춤: 소리 시계가 서면 아무도 말하지 않는다
    for (let i = 0; i < 100; i++) { T += 0.04; S._pump(); }
    let under = []; if (S.stands) { const D = S.stands, k0 = [D.lineAt, D.lineEnd]; D.lineAt = T; D.lineEnd = T + 1; under = ['step_dirt', 'touch', 'hit_heavy', 'pass_ground', 'shot_full'].map((n) => D.under(n, T + 0.5)); D.lineEnd = T - 1; under.push(D.under('step_dirt', T + 0.5)); [D.lineAt, D.lineEnd] = k0; }
    const st = S.stands ? S.stands.state() : null, off = S.voice.off, hush = S.crowd.hushed, g0 = S.stands && S.stands.g0, len = T - t0 - 4; S.end(); const back = S.voice.off || S.stands || S.crowd.stands; S.dispose && S.dispose(); T += 5;
    return { under, near, said, calls, contacts, errs, frozen, plan, third, drums, st, off, hush, g0, claps, len, goals, t0, back }; };
  /** 새 네 경기의 규칙 */
  const told = (name, r, x) => {
    const V = x.venue.voice, our = r.said.filter((s) => /^call_[1-6]$/.test(s.n)), foe = r.said.filter((s) => /^away_call/.test(s.n)), at = (s) => (s.at - r.t0).toFixed(1);
    if (!x.venue.neutral) {
      ok(`${name}: 첫 구호는 그 구단의 것 (call_${V.call}) 이고 5초 안에 나온다`, !!our[0] && our[0].n === 'call_' + V.call && our[0].at - r.t0 < 5, our[0] ? `${our[0].n} ${at(our[0])}초` : '없음');
      const own = foe.filter((s) => !r.goals.some((g) => s.at > g.at && s.at < g.at + 9)); ok(`${name}: 원정석이 스스로 외친다 (25 ~ 40초마다)`, own.length >= 3 && own.length <= 16, own.map(at).join(' '));
      if (x.career) { const G = r.goals.filter((g) => g.ours && !r.goals.some((h) => h.at > g.at && h.at < g.at + 6)); ok(`${name}: 원정에서 넣은 골은 원정석이 먼저 터진다`, G.every((g) => r.said.some((s) => /^away_cheer/.test(s.n) && s.at >= g.at - 0.02 && s.at < g.at + 0.4)), `우리 골 ${G.length}`); }
    } else {
      const both = [...our, ...foe].filter((s) => !r.goals.some((g) => s.at > g.at - 0.1 && s.at < g.at + 9) && s.at < (r.third || 1e9)).sort((a, b) => a.at - b.at), turn = both.filter((s, i) => i && (s.n[0] === 'a') !== (both[i - 1].n[0] === 'a')).length;
      ok(`${name}: 양쪽이 번갈아 외친다`, our.length >= 5 && foe.length >= 5 && turn >= both.length * 0.6, `우리 ${our.length} · 상대 ${foe.length} · 자리를 바꾼 것 ${turn} / ${both.length - 1}`);
      const last = r.goals.find((g) => g.third), quiet = r.said.filter((s) => s.at > r.third + 0.5 && s.at < last.at - 0.05 && /^(call_|away_call|drum|horn|foot_stomp)/.test(s.n)), hum = r.said.filter((s) => s.at > r.third + 0.5 && s.at < last.at && /^(clap|swell|groan|ooh)/.test(s.n));
      ok(`${name}: 골든골 연장은 숨을 죽인다 (북 · 구호 · 나팔 없이 박수와 술렁임만)`, r.third > 0 && !quiet.length && hum.length > 0, `${(last.at - r.third).toFixed(0)}초 동안 북과 구호 ${quiet.length} · 박수와 술렁임 ${hum.length}` + (quiet.length ? ' ' + [...new Set(quiet.map((s) => s.n + '@' + (s.at - r.third).toFixed(1)))].slice(0, 6).join() : ''));
      ok(`${name}: 골든골이 들어가면 한꺼번에 터진다`, r.said.some((s) => /^roar_/.test(s.n) && s.at - last.at >= -0.02 && s.at - last.at < 0.3) && r.said.some((s) => /^drum_roll/.test(s.n) && s.at >= last.at && s.at < last.at + 1));
    }
  };
  // 영웅 경기장 여덟 곳에 모두 관중이 보인다: 녹음된 응원석도 여덟 곳에서 모두 난다 (노래가 없으므로 달 · 화산 · 사막이 조용해지면 안 된다)
  { const P = D.listPitches(), dumb = P.filter((p) => { const st = standsFor({ pitch: p }); return !(st && st.crowdOn && st.packs.includes('crowd_l') && st.packs.includes('support')); }); ok('영웅 경기장 여덟 곳에 모두 응원석의 소리가 있다', P.length === 8 && !dumb.length, dumb.map((p) => p.id).join()); }
  for (const [name, tier, crowd, home, seed, x] of CASES) {
    const r = await play(tier, crowd, home, seed, { x }), W = r.said.filter((s) => s.word && kindOf(s.n) === 'line').sort((a, b) => a.at - b.at), town = tier === 0 || tier === 1;
    const again = W.filter((w, i) => { for (let j = i - 1; j >= 0; j--) if (W[j].n === w.n) return w.at - W[j].at < 60 || i - j < 15; return false; }), who = W.filter((w, i) => w.n.startsWith('town_') && W.slice(0, i).some((v) => v.n.split('_')[1] === w.n.split('_')[1] && w.at - v.at < 7 && !v.n.startsWith('pa_')));
    const onHit = r.said.filter((s) => s.word && s.at > 0 && r.contacts.some((c) => s.at - c > 0.001 && s.at - c < 0.3)), most = Math.max(0, ...r.said.map((s) => r.said.filter((q) => !q.n.startsWith('whistle') && q.at <= s.at && q.end > s.at).length));
    ok(`${name}: 끝까지 오류 없이`, !r.errs.length && r.st && r.st.live, r.errs.join(' | ') || `말 ${W.length} · 소리 ${r.said.length} · 부름 ${r.calls.length} · 골 ${r.goals.length}`);
    ok(`${name}: 합성 관중은 쉰다 · 끝나면 아나운서가 돌아온다`, r.hush === true && !r.claps && r.off === town && !r.back);
    ok(`${name}: 같은 말은 1분 · 열네 마디 뒤에 · 한 사람은 7초 뒤에`, !again.length && !who.length, [...again, ...who].map((x) => x.n).join());
    ok(`${name}: 강한 타격 0.3초 안에 말을 꺼내지 않는다 · 한꺼번에 여덟까지`, !onHit.length && most <= 8, onHit.map((x) => x.n).join() + ' 최대 ' + most);
    ok(`${name}: 멈춤 동안 조용하다`, r.frozen === 0, String(r.frozen));
    if (town) { const need = crowd >= 12 ? 18 : 8; ok(`${name}: 이웃이 말한다`, W.length >= need, `${W.length}줄, 사람 ${new Set(W.map((w) => w.n.split('_')[1])).size}`); ok(`${name}: 골마다 0.3초 안에 떼 소리, 징은 우리 골에만`, r.goals.every((g) => r.said.some((s) => /^town_(go|aww)/.test(s.n) && s.at - g.at < 0.3 && s.at >= g.at - 0.02)) && r.goals.every((g) => r.said.some((s) => s.n === 'jing_1' && s.at - g.at < 1 && s.at >= g.at) === g.ours)); }
    else { const C = r.said.filter((s) => /^call_[1-6]$/.test(s.n)), late = C.map((c) => { const x = (c.at + 0.1 - r.g0) / 2; return Math.abs(x - Math.round(x)) * 2000; }); ok(`${name}: 구호는 북의 마디에 (15 ms 안)`, tier === 6 ? C.length === 0 : C.length >= 3 && Math.max(...late) < 15, `${C.length}번, 어긋남 ${late.length ? Math.max(...late).toFixed(2) : '-'} ms`); ok(`${name}: 골마다 함성이나 탄식`, r.goals.every((g) => r.said.some((s) => /^(roar|groan|away_cheer)/.test(s.n) && s.at - g.at < 0.3 && s.at >= g.at - 0.02))); if (tier === 6) ok('해외: 우리말 구호와 노래가 없다', !r.said.some((s) => /^(call_[1-6]|song_)/.test(s.n))); }
    ok(`${name}: 응원석도 노래를 부르지 않는다 (응원가 · 낱말 없는 토막 모두)`, !r.said.some((s) => /song_|chant_/.test(s.n)) && !log.some((e) => e.k === 'src' && /song_|chant_/.test(e.name || '')) && log.some((e) => e.k === 'src'), [...new Set(log.filter((e) => /song_|chant_/.test(e.name || '')).map((e) => e.name))].join());
    if (x) told(name, r, x);
    if (!town && tier !== 6 && !(x && (x.venue.neutral || !home))) { const G = r.goals.filter((g) => g.ours && g.at < r.t0 + r.len - 9 && !r.goals.some((h) => h.at > g.at && h.at < g.at + 9)); ok(`${name}: 우리 골 뒤에는 '한 번 더' 를 두 번 외친다`, G.every((g) => r.said.filter((s) => s.n === 'call_5' && s.at > g.at + 2 && s.at < g.at + 9).length === 2), `우리 골 ${G.length}`); }
    const P = r.plan.filter((p) => typeof p === 'string'), any = (re) => P.some((p) => re.test(p));
    ok(`${name}: 경기의 노래와 스피커의 트로트를 받지 않는다`, !any(/music\/(match_|golden)|music\/.*#lo/) && !any(/music\/(?!town|victory|defeat)/), P.filter((p) => /music\//.test(p)).map((p) => p.split('/').pop()).join());
    ok(`${name}: 말하는 동안 발소리만 물러서고 타격과 킥은 그대로`, r.under.join() === (town ? '0.5,0.5,1,1,1,1' : '1,1,1,1,1,1'), r.under.join());
    if (town) ok(`${name}: 위 리그의 소리와 골든골 곡을 받지 않는다`, !any(/crowd_[sml]|support|song_|voice_ann|golden|match_a/) && any(/pack\/town\.mp3/) && any(/music\/town\.mp3/)); else ok(`${name}: 제 크기의 관중과 응원을 받는다`, any(/crowd_[sml]/) && any(/support/) && P.filter((p) => /crowd_[sml]\.mp3/.test(p)).every((p, _, a) => p === a[0]) && (tier === 'hero' ? !any(/pack\/town/) : !any(/golden/)));
  }
  for (const [name, tier, crowd] of [['0단계', 0, 18], ['5단계', 5, 15000]]) { const r = await play(tier, crowd, true, 3, { near: true }); ok(`${name}: 아깝게 빗나가면 0.5초 안에 탄식`, r.near && r.near.length > 0 && r.near[0] <= 0.5, JSON.stringify(r.near)); }
  // 골의 함성은 리그가 올라도 핫케이크 리그와 2 dB 안이다: 큰 구장은 크게가 아니라 넓게 들린다 (TOP_SPEC 9.2)
  if (!process.env.HK_ONLY) { const at = {}; for (const [name, tier, crowd, x] of [['3단계', 3, 2000], ['4단계', 4, 6500, CASES.find((c) => c[0] === '4단계 우리 구장')[5]], ['5단계', 5, 26000, CASES.find((c) => c[0] === '5단계 맞수')[5]], ['컵의 결승', 5, 30000, CASES.find((c) => c[0] === '컵의 결승')[5]]]) {
    const r = await play(tier, crowd, true, 6, { x }), g = r.goals.find((q) => q.ours), S = r.said.filter((q) => q.at >= g.at && q.at < g.at + 1); at[name] = loud(S); if (name !== '3단계') ok(`${name}: 골의 함성이 3단계와 2 dB 안`, Math.abs(at[name] - at['3단계']) <= 2, `${at[name].toFixed(1)} 대 ${at['3단계'].toFixed(1)} LUFS (${S.map((q) => q.n + ' ' + q.lufs.toFixed(0)).join(' · ')})`); } }
  // '응원 목소리' 를 끄면 낱말이 든 소리가 0번, 떼 함성과 박수는 남는다
  for (const [name, tier, crowd, seed] of [['0단계', 0, 18, 3], ['5단계', 5, 15000, 3]]) { const r = await play(tier, crowd, true, seed, { words: false }); ok(`응원 목소리 끔 (${name})`, !r.errs.length && !r.said.some((s) => s.word || /^song_/.test(s.n) || kindOf(s.n) === 'line') && r.said.length > 10, `${r.said.length}번: ${[...new Set(r.said.map((s) => s.n.replace(/_\d$/, '')))].slice(0, 8).join()}`); }
  // 묶음이 하나씩 없어도 경기가 끝나고, 관중의 뼈대가 없으면 옛 합성 관중이 맡는다
  for (const [tier, crowd, packs] of [[0, 18, ['town', 'town_more', 'calls', 'sfx_play']], [1, 45, ['region', 'pa']], [5, 15000, ['crowd_l', 'support', 'voice_ann', 'pa']]]) for (const p of packs) { const r = await play(tier, crowd, true, 3, { without: [p] }), core = p === 'town' || p === 'crowd_l'; ok(`${tier}단계에서 ${p} 묶음 없이`, !r.errs.length && r.hush !== core && (core ? !r.said.length && r.off !== true : r.said.length > 5), r.errs.join() || `소리 ${r.said.length}번`); }
  // 모르는 이름의 알림 소리는 조용히 지나가고, 미션의 두 소리는 난다
  { const S = new AudioSys({ ...ctx }); await S.unlock(); clearInterval(S._timer); await S.load({}).catch(() => {}); log.length = 0; ok('모르는 이름', !S.play('no.such.sound', { ui: true }) && !log.length); ok('미션의 소리', !!S.play('mission.done', { ui: true }) && !!S.play('mission.special', { ui: true })); } }
console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
