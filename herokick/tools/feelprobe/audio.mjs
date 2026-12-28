// tools/feelprobe/audio.mjs — feelprobe audio 모드 (FEEL_SPEC 4.4). 읽기만 한다.
// 경기 페이지(?auto=match)에서 소리 체계(__hk.audio)에 가짜 사건을 넣어 무엇을 play 하는지 받아 적고
// (이름이 바뀌어도 게임이 고른 소리를 그대로 잰다), 그 소리들을 /src/audio/sfx.js 의 renderSfx 로 OfflineAudioContext 에 그려
// node 에서 FFT 로 잰다. A1 3층 · A2 단계 구분 · A3 빠진 소리.
import path from 'node:path';
import { runMoments } from './moments.mjs';
import { createRequire } from 'node:module';
import { THRESHOLDS, ROOT, custom } from './lib.mjs';

const TA = THRESHOLDS.audio;
const RATE = 44100;

function loadPlaywright() {
  for (const t of [path.join(ROOT, 'package.json'), '/opt/node-tools/node_modules/', import.meta.url]) { try { return createRequire(t)('playwright'); } catch { /* 다음 */ } }
  throw new Error('playwright 를 찾지 못함');
}

// ── 가짜 사건 ─────────────────────────────────────────────────────────────
// 공격 2(팀 0), 수비 GK 5(팀 1). 자리 값은 경기장 안 아무 곳.
const P = { x: 10, y: 0.5, z: 0 };
const kick = (o) => ({ type: 'kick', by: 2, team: 0, foot: 'R', ...P, vx: 20, vy: 2, vz: 0, speed: 20, ...o });
export const A1_EVENTS = {
  kick_shot_half: kick({ kind: 'shot', cls: 'kick_shot', mag: 0.45, band: 'half' }),
  kick_shot_full: kick({ kind: 'shot', cls: 'kick_shot', mag: 0.85, band: 'full' }),
  kick_shot_over: kick({ kind: 'shot', cls: 'kick_shot', mag: 1, band: 'over', over: true }),
  kick_perfect: kick({ kind: 'shot', cls: 'kick_perfect', mag: 0.8, band: 'perfect', perfect: true }),
  volley: kick({ kind: 'volley', cls: 'volley', mag: 0.8 }),
  overhead: kick({ kind: 'overhead', cls: 'overhead', mag: 0.8 }),
  header_shot: kick({ kind: 'header', foot: 'head', cls: 'header_shot', mag: 0.6 }),
  steal: { type: 'steal', by: 2, from: 6, how: 'contest', ...P, cls: 'steal' },
  tackle_clean: { type: 'tackle', by: 2, result: 'clean', victim: 6, x: P.x, z: P.z, cls: 'tackle_clean' },
  body_block: { type: 'ballBody', victim: 6, by: 2, ...P, speed: 18, block: true, cls: 'body_block' },
  gk_block: { type: 'save', gk: 5, kind: 'block', by: 2, x: 21, y: 0.6, z: 0, speed: 22, cls: 'gk_block' },
  gk_catch: { type: 'catch', gk: 5, from: 'shot', x: 21, y: 1, z: 0, speed: 20, cls: 'gk_catch' },
  gk_parry: { type: 'parry', gk: 5, x: 21, y: 1, z: 0, vx: -5, vy: 3, vz: 4, speed: 24, cls: 'gk_parry' },
  post: { type: 'ballPost', x: 22, y: 1, z: 2.75, goal: 1, part: 'post', speed: 22, cls: 'post' },
  heavy: { type: 'hit', attacker: 2, victim: 6, source: 'strike', kind: 'roundhouse', ...P, dx: 1, dz: 0, poise: 30, poiseLeft: 0, cls: 'heavy' },
  counter: { type: 'hit', attacker: 2, victim: 6, source: 'strike', kind: 'hook', counter: true, ...P, dx: 1, dz: 0, poise: 30, poiseLeft: 0, cls: 'counter' },
  special_release: { type: 'special', phase: 'release', id: 'x', by: 2, team: 0, kind: 'shot', archetype: 'blast', element: 'fire', ultimate: false, impact: 'burst', cls: 'special_release' },
  clash: { type: 'clash', stage: 'result', shooter: 2, gk: 5, shotId: 'x', result: 'parry', ...P, cls: 'clash' },
  goal: { type: 'goal', team: 0, scorer: 2, assist: -1, own: false, score: [1, 0], golden: false, period: 1, x: 22.3, y: 1, z: 0, speed: 20, cls: 'goal' },
};
export const A2_GROUPS = {
  shot: [['tap', kick({ kind: 'shot', cls: 'kick_shot', mag: 0.1, band: 'tap' })], ['half', A1_EVENTS.kick_shot_half], ['full', A1_EVENTS.kick_shot_full], ['over', A1_EVENTS.kick_shot_over], ['perfect', A1_EVENTS.kick_perfect]],
  pass: ['ground', 'firm', 'through', 'lob'].map((k) => [k, kick({ kind: k, cls: 'kick_pass', mag: null, speed: 12 })]),
};
export const A3_EVENTS = {
  net: { type: 'net', goal: 1, x: 23, y: 1, z: 0, vx: 8, vy: 0, vz: 0, speed: 8 },
  gkDive: { type: 'gkDive', gk: 5, side: 'L', h: 'mid', ty: 1, tz: 2 },
  getup: { type: 'getup', by: 6, mashed: 0 },
  'shotCharged{start}': { type: 'shotCharged', by: 2, stage: 'start' },
  'shotCharged{perfect}': { type: 'shotCharged', by: 2, stage: 'perfect' },
  'shotCharged{over}': { type: 'shotCharged', by: 2, stage: 'over' },
  'shotCharged{auto}': { type: 'shotCharged', by: 2, stage: 'auto' },
  'shotCharged{cancel}': { type: 'shotCharged', by: 2, stage: 'cancel' },
  curve: { type: 'curve', by: 2, side: 1, top: 0 },
  loose: { type: 'loose', by: 2, cause: 'hit', ...P },
  touch: { type: 'touch', by: 2, ...P },
  edge: { type: 'edge', by: 2, team: 0, ...P },
  nearMiss: { type: 'nearMiss', by: 2, team: 0, x: 22, y: 1, z: 3.6, cls: 'near_miss' },
  passAim: { type: 'passAim', by: 2, to: 3 },
  oneTwo: { type: 'oneTwo', by: 2, to: 3, stage: 'arm' },
  beat: { type: 'beat', by: 2, victim: 6, ...P },
  'save{smother}': { type: 'save', gk: 5, kind: 'smother', by: 2, x: 20, y: 0.3, z: 0, speed: 8 },
  "shot{style:'chip'}": { type: 'shot', by: 2, team: 0, kind: 'normal', style: 'chip', charge: 0.4, perfect: false, over: false, speed: 14, ...P, tx: 22, ty: 2, tz: 0, onTarget: false, dist: 12 },
  'cls kick_clear': kick({ kind: 'clear', cls: 'kick_clear', mag: 0.6 }),
  'cls overhead': A1_EVENTS.overhead,
  'cls header_shot': A1_EVENTS.header_shot,
  'cls steal_light': { type: 'steal', by: 2, from: 6, how: 'intercept', ...P, cls: 'steal_light' },
  'cls tackle_clean': A1_EVENTS.tackle_clean,
  'cls gk_block': A1_EVENTS.gk_block,
  'cls near_miss': { type: 'nearMiss', by: 2, team: 0, x: 22, y: 1, z: 3.6, cls: 'near_miss' },
};

// ── FFT · 측정 ─────────────────────────────────────────────────────────────
function fftMag(sig, n = 4096) {
  const re = new Float64Array(n); const im = new Float64Array(n);
  const L = Math.min(sig.length, n);
  for (let i = 0; i < L; i++) re[i] = sig[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, L - 1)));
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len; const wr = Math.cos(ang); const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1; let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const ar = re[i + j]; const ai = im[i + j]; const br = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci; const bi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ar + br; im[i + j] = ai + bi; re[i + j + len / 2] = ar - br; im[i + j + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  const p = new Float64Array(n / 2); for (let k = 0; k < n / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
  return p; // 파워, 칸 폭 = RATE / n
}
const seg = (d, ms0, ms1) => d.subarray(Math.floor((ms0 / 1000) * RATE), Math.floor((ms1 / 1000) * RATE));
function band(p, n, lo, hi) { let s = 0; const k0 = Math.floor((lo * n) / RATE); const k1 = Math.min(p.length - 1, Math.ceil((hi * n) / RATE)); for (let k = k0; k <= k1; k++) s += p[k]; return s; }
function total(p) { let s = 0; for (let k = 1; k < p.length; k++) s += p[k]; return s; }
function rms(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return a.length ? Math.sqrt(s / a.length) : 0; }
function peakRms(d, winMs = 10) { const w = Math.floor((winMs / 1000) * RATE); let best = 0; for (let i = 0; i + w <= d.length; i += w >> 1) best = Math.max(best, rms(d.subarray(i, i + w))); return best; }

/** 3층 재기 */
export function layers(d) {
  const A = TA.A1;
  const n = 4096;
  const c = seg(d, A.click.ms[0], A.click.ms[1]);
  const pc = fftMag(c, n);
  const clickFrac = band(pc, n, A.click.hz[0], A.click.hz[1]) / Math.max(1e-20, total(pc));
  const clickRms = rms(c);
  const b = seg(d, A.body.ms[0], A.body.ms[1]);
  const pb = fftMag(b, 8192);
  const bodyFrac = band(pb, 8192, A.body.hz[0], A.body.hz[1]) / Math.max(1e-20, total(pb));
  const pk = peakRms(d);
  const tailDb = 20 * Math.log10(Math.max(1e-9, rms(seg(d, A.tail.atMs - 10, A.tail.atMs + 10))) / Math.max(1e-9, pk));
  const click = clickFrac >= 0.05 && clickRms >= pk * 0.03;
  const body = bodyFrac >= 0.25;
  const tail = tailDb >= A.tail.minDb;
  return { click, body, tail, clickFrac: +clickFrac.toFixed(3), bodyFrac: +bodyFrac.toFixed(3), tailDb: +tailDb.toFixed(1), peak: +pk.toFixed(4) };
}

/** 바디 중심 주파수 (40–500 Hz, 30–150 ms) · 길이 (최대 창 RMS 에서 −40 dB 까지) · 핑 봉우리 (1–5 kHz 의 최대 칸) */
export function bodyStats(d) {
  const pb = fftMag(seg(d, 30, 150), 8192);
  let s = 0; let w = 0;
  for (let k = Math.floor((40 * 8192) / RATE); k <= Math.ceil((500 * 8192) / RATE); k++) { const f = (k * RATE) / 8192; s += pb[k] * f; w += pb[k]; }
  const centroid = w > 0 ? s / w : 0;
  const pk = peakRms(d); const win = Math.floor(0.01 * RATE); let last = 0;
  for (let i = 0; i + win <= d.length; i += win) if (rms(d.subarray(i, i + win)) >= pk * 0.01) last = i + win;
  const pp = fftMag(seg(d, 0, 150), 8192);
  let bk = 0; let bv = 0;
  for (let k = Math.floor((1000 * 8192) / RATE); k <= Math.ceil((5000 * 8192) / RATE); k++) if (pp[k] > bv) { bv = pp[k]; bk = k; }
  return { centroid: +centroid.toFixed(1), lenMs: Math.round((last / RATE) * 1000), pingHz: Math.round((bk * RATE) / 8192) };
}

// ── 페이지 쪽 ──────────────────────────────────────────────────────────────
async function capture(page, events) {
  return page.evaluate(async (events) => {
    const hk = window.__hk; const au = hk.audio; const m = hk.match;
    const log = [];
    const wrap = (obj, name, k) => { if (!obj || typeof obj[name] !== 'function') return () => {}; const o = obj[name]; obj[name] = function (...a) { log.push({ k, n: a[0], o: a[1] && typeof a[1] === 'object' ? { pitch: a[1].pitch, gain: a[1].gain, delay: a[1].delay } : null }); return o.apply(this, a); }; return () => { obj[name] = o; }; };
    const un = [wrap(au, 'play', 'sfx'), wrap(au.crowd, 'react', 'crowd'), wrap(au.voice, 'announce', 'voice')];
    const out = {};
    for (const [key, ev] of Object.entries(events)) {
      log.length = 0;
      if (au._lastPlay && au._lastPlay.clear) au._lastPlay.clear();
      let err = null;
      try { au.onEvent(Object.assign({ tick: m.tick, simTick: m.simTick }, ev), m); } catch (e) { err = e.message; }
      out[key] = { calls: log.slice(), err };
    }
    for (const f of un) f();
    return { out, ready: !!au._ready, muted: !!au.muted, ac: au.ac ? au.ac.state : null };
  }, events);
}

async function renderMixes(page, mixes, seconds = 0.8) {
  return page.evaluate(async ({ mixes, seconds, RATE }) => {
    const sfx = await import('/src/audio/sfx.js');
    const res = {};
    for (const [key, list] of Object.entries(mixes)) {
      const ac = new OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE);
      let n = 0;
      for (const c of list) {
        const g = ac.createGain(); g.gain.value = c.gain != null ? c.gain : 1; g.connect(ac.destination);
        if (sfx.renderSfx(ac, g, c.n, Math.max(0, c.delay || 0), { pitch: c.pitch || 1 }) >= 0) n++;
      }
      const d = (await ac.startRendering()).getChannelData(0);
      res[key] = { n, data: Array.from(d) };
    }
    return res;
  }, { mixes, seconds, RATE });
}

export async function runAudio(opts = {}) {
  const t0 = Date.now();
  const pw = loadPlaywright();
  const { startServer } = await import(path.join(ROOT, 'tools/serve.mjs'));
  const srv = await startServer({ port: opts.port || 0, quiet: true, ...(opts.root ? { root: opts.root } : null) });
  const browser = await pw.chromium.launch();
  const notes = []; const metrics = []; const detail = {};
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.goto(srv.url + '?auto=match&human=0&home=kor&away=fra&pitch=grass&seed=7&hazards=0&autoswitch=off&cutin=full');
    await page.waitForFunction(() => window.__hk && window.__hk.readyState === 'ready', null, { timeout: 120000 });
    await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play', 3000));
    await page.keyboard.press('Control');
    await page.mouse.click(5, 5).catch(() => {});
    await page.evaluate(() => window.__hk.step(2));
    await page.waitForFunction(() => window.__hk.audio && window.__hk.audio._ready, null, { timeout: 10000 }).catch(() => {});

    // A3 빠진 소리
    const c3 = await capture(page, A3_EVENTS);
    detail.audioState = { ready: c3.ready, muted: c3.muted, ac: c3.ac };
    if (!c3.ready) notes.push('소리 체계가 잠금 상태(_ready false) — 사건이 소리로 이어지는지 잴 수 없음');
    const missing = [];
    detail.A3 = {};
    for (const [k, v] of Object.entries(c3.out)) {
      const isCls = k.startsWith('cls ');
      const sound = isCls ? v.calls.filter((c) => c.k === 'sfx' && !/^crowd_/.test(c.n)) : v.calls;
      detail.A3[k] = v.calls.map((c) => c.k + ':' + c.n);
      if (!sound.length) missing.push(k);
    }
    metrics.push(custom('A3', TA.A3.label, missing.length, '0', !c3.ready ? 'n/a — needs 소리 잠금 풀림' : missing.length === 0 ? 'PASS' : 'FAIL', { unit: 'count', note: missing.length ? '빠짐: ' + missing.join(', ') : '' }));

    // A1 3층: 사건이 내는 세계 소리(관중·해설 빼고)를 섞어 그린다
    const c1 = await capture(page, A1_EVENTS);
    const mixes = {};
    for (const [k, v] of Object.entries(c1.out)) {
      const list = v.calls.filter((c) => c.k === 'sfx' && !/^crowd_|^whistle|^goal_horn|^ui_/.test(c.n)).map((c) => ({ n: c.n, pitch: c.o && c.o.pitch, gain: c.o && c.o.gain, delay: c.o && c.o.delay }));
      if (list.length) mixes[k] = list;
    }
    // A2 그룹
    const c2 = {};
    for (const [g, arr] of Object.entries(A2_GROUPS)) {
      const cap = await capture(page, Object.fromEntries(arr));
      c2[g] = arr.map(([k]) => [k, cap.out[k].calls.filter((c) => c.k === 'sfx' && !/^crowd_/.test(c.n)).map((c) => ({ n: c.n, pitch: c.o && c.o.pitch, gain: c.o && c.o.gain, delay: c.o && c.o.delay }))]);
      for (const [k, list] of c2[g]) if (list.length) mixes['A2:' + g + ':' + k] = list;
    }
    const rendered = await renderMixes(page, mixes);
    detail.A1 = {};
    for (const k of Object.keys(A1_EVENTS)) {
      const r = rendered[k];
      if (!r) { metrics.push(custom('A1 ' + k, '3층 · ' + k, null, '클릭·바디·꼬리', 'n/a — needs ' + (k in { overhead: 1, header_shot: 1, tackle_clean: 1, gk_block: 1 } ? `cls ${k} (소리 없음)` : `${k} 소리`))); continue; }
      const L3 = layers(Float32Array.from(r.data));
      detail.A1[k] = { sounds: mixes[k].map((c) => c.n), ...L3 };
      const miss = [!L3.click && '클릭', !L3.body && '바디', !L3.tail && '꼬리'].filter(Boolean);
      metrics.push(custom('A1 ' + k, '3층 · ' + mixes[k].map((c) => c.n).join('+'), `${L3.click ? 'C' : '-'}${L3.body ? 'B' : '-'}${L3.tail ? 'T' : '-'}`, '클릭·바디·꼬리', miss.length ? 'FAIL' : 'PASS', { note: (miss.length ? '빠짐: ' + miss.join('·') + ' · ' : '') + `click ${L3.clickFrac} body ${L3.bodyFrac} tail ${L3.tailDb} dB` }));
    }
    // A2 단계 구분
    detail.A2 = {};
    for (const [g, arr] of Object.entries(c2)) {
      const st = arr.map(([k, list]) => {
        const r = rendered['A2:' + g + ':' + k];
        return [k, r ? { ...bodyStats(Float32Array.from(r.data)), sounds: list.map((c) => c.n + (c.pitch && c.pitch !== 1 ? '@' + c.pitch : '')) } : null];
      });
      detail.A2[g] = Object.fromEntries(st);
      for (let i = 0; i + 1 < st.length; i++) {
        const [ka, a] = st[i]; const [kb, b] = st[i + 1];
        const id = `A2 ${g} ${ka}-${kb}`;
        if (!a || !b) { metrics.push(custom(id, '단계 구분', null, '≥12% 또는 ≥25%', 'n/a — needs ' + (!a ? ka : kb) + ' 소리')); continue; }
        const df = Math.abs(a.centroid - b.centroid) / Math.max(1, Math.min(a.centroid, b.centroid));
        const dl = Math.abs(a.lenMs - b.lenMs) / Math.max(1, Math.min(a.lenMs, b.lenMs));
        const ok = df >= TA.A2.minFreqDiff || dl >= TA.A2.minLenDiff;
        metrics.push(custom(id, `단계 구분 (${a.sounds.join('+')} / ${b.sounds.join('+')})`, `주파수 ${(df * 100).toFixed(0)}% · 길이 ${(dl * 100).toFixed(0)}%`, '≥12% 또는 ≥25%', ok ? 'PASS' : 'FAIL'));
      }
      if (g === 'shot') {
        const pf = detail.A2.shot.perfect;
        const ok = pf && pf.pingHz >= TA.A2.pingHz[0] && pf.pingHz <= TA.A2.pingHz[1];
        metrics.push(custom('A2 perfect ping', '퍼펙트 2–3 kHz 핑 봉우리', pf ? pf.pingHz : null, '2000–3000 Hz', !pf ? 'n/a — needs kick_perfect 소리' : ok ? 'PASS' : 'FAIL', { unit: 'Hz' }));
      }
    }
    // M 골문 앞의 큰 순간들 (POLISH_SPEC 4.1 · 4.2)
    const mo = await runMoments(page, { custom, renderMixes, rate: RATE });
    metrics.push(...mo.metrics); detail.moments = mo.detail;
  } finally {
    await browser.close();
    await srv.close();
  }
  return { metrics, notes, detail, seconds: (Date.now() - t0) / 1000 };
}
