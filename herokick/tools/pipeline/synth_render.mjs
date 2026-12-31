#!/usr/bin/env node
// tools/pipeline/synth_render.mjs — 게임의 합성음을 오프라인으로 WAV 로 그린다 (Chromium OfflineAudioContext, 0 크레딧).
// 쓰임: (1) audio_finish.py 의 크기 기준(파일이 합성음을 갈음할 때 같은 크기로 들리게), (2) 소리 도구를 시험할 대역 입력,
//       (3) 만든 MP3 를 진짜 브라우저로 풀어 길이 · 순환 이음매를 재기(--decode).
//
//   node tools/pipeline/synth_render.mjs --out DIR [--sfx all|a,b] [--music all|a,b] [--music-sec N] [--amb all|a,b] [--amb-sec N]
//                                        [--voice heroId[,heroId]] [--layers] [--json]
//   node tools/pipeline/synth_render.mjs --decode a.mp3[,b.mp3]     → Chromium decodeAudioData 길이 · 꼭짓점 · 순환 이음매 튐
//
// 결과 파일 (32비트 실수 WAV, 44.1 kHz): sfx/<name>.wav (모노, 소리 끝 + 0.05초), music/<id>.wav (스테레오, 한 바퀴 + 넘침 2마디),
// amb/<id>.wav (스테레오), voice/<heroId>_<shout|goal|hit>.wav · voice/ann_<key>.wav (모노), layers/<재료>.wav (세 겹 재료 대역).
// index.json 에 곡의 한 바퀴 길이(loopSec, bpm, bars)와 파일 목록을 적는다 — audio_finish.py loop 가 읽는다.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { HK } from './lib/names.mjs';

const HELP = `쓰는 법: node tools/pipeline/synth_render.mjs --out DIR [선택]
  게임 합성음을 WAV 로 (Chromium OfflineAudioContext). 크기 기준 · 소리 도구 시험용 대역.
  --sfx all|a,b        효과음 (src/audio/sfx.js 의 SFX_NAMES) → DIR/sfx/<name>.wav (모노)
  --music all|a,b      음악 (music.js 의 MUSIC_IDS) → DIR/music/<id>.wav (스테레오, 한 바퀴 + 2마디 넘침)
  --music-sec N        한 바퀴 대신 N 초
  --amb all|a,b        배경음 합성 바닥 (crowd.js 의 AMBIENCE) → DIR/amb/<id>.wav
  --amb-sec N          배경음 길이 (기본 20)
  --voice a,b          영웅 목소리 합성(shout · goal · hit) + 해설 4줄 → DIR/voice/
  --layers             세 겹 효과음 재료 대역 (몸통 · 날 · 꼬리 · 원소 색) → DIR/layers/
  --json               결과 목록을 JSON 으로
  --decode a.mp3,b     만든 파일을 Chromium 으로 풀어 길이 · 꼭짓점 · 순환 이음매(끝 → 처음) 튐을 잰다 (herokick/ 안의 파일)`;

const argv = process.argv.slice(2);
const opt = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--help' || a === '-h') { console.log(HELP); process.exit(0); }
  if (!a.startsWith('--')) continue;
  const [k, v] = a.slice(2).split('=');
  if (v !== undefined) opt[k] = v;
  else if (['layers', 'json'].includes(k)) opt[k] = true;
  else opt[k] = argv[++i];
}
if (!opt.out && !opt.decode) { console.log(HELP); process.exit(2); }

// ── 작은 정적 서버 (ES 모듈은 file:// 로 못 읽는다) ──
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/__blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8"><title>synth</title>'); return; }
  const f = path.join(HK, path.normalize(u));
  if (!f.startsWith(HK + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(base + '/__blank');

// 페이지 안: WAV(32비트 실수) 만들기 · 그리기 도우미
await page.evaluate(() => {
  window.__wav = (buf) => {
    const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
    const data = new ArrayBuffer(44 + n * ch * 4), v = new DataView(data);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 4, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 3, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 4, true); v.setUint16(32, ch * 4, true); v.setUint16(34, 32, true);
    w(36, 'data'); v.setUint32(40, n * ch * 4, true);
    const chans = [...Array(ch)].map((_, c) => buf.getChannelData(c));
    let o = 44, peak = 0, nan = 0;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
      let s = chans[c][i]; if (!Number.isFinite(s)) { s = 0; nan++; }
      peak = Math.max(peak, Math.abs(s)); v.setFloat32(o, s, true); o += 4;
    }
    let bin = ''; const u8 = new Uint8Array(data);
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { b64: btoa(bin), sec: n / sr, ch, peak, nan };
  };
  window.__render = async (ch, sec, fn) => {
    const ac = new OfflineAudioContext(ch, Math.max(1, Math.ceil(sec * 44100)), 44100);
    await fn(ac);
    return window.__wav(await ac.startRendering());
  };
});

const results = [];
const OUT = opt.out ? path.resolve(opt.out) : null;
const save = (sub, name, r) => {
  const dir = path.join(OUT, sub); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, name + '.wav');
  fs.writeFileSync(f, Buffer.from(r.b64, 'base64'));
  const row = { kind: sub, name, file: f, sec: Math.round(r.sec * 1000) / 1000, ch: r.ch, peak: Math.round(r.peak * 1000) / 1000, nan: r.nan, ...(r.extra ?? {}) };
  results.push(row);
  if (!opt.json) console.log(`  ${sub}/${name}.wav ${row.sec}s ${row.ch === 2 ? '스테레오' : '모노'} 꼭짓점 ${row.peak}${row.nan ? ' NaN ' + row.nan : ''}`);
};
const list = (v, all) => (v === true || v === 'all' ? all : String(v).split(',').filter(Boolean));

try {
  if (opt.decode) {
    const files = String(opt.decode).split(',').map((f) => path.resolve(f));
    for (const f of files) {
      if (!f.startsWith(HK + path.sep)) { console.error(`herokick/ 안의 파일만: ${f}`); continue; }
      const r = await page.evaluate(async (u) => {
        const ab = await (await fetch(u)).arrayBuffer();
        const ac = new OfflineAudioContext(2, 44100, 44100);
        const b = await ac.decodeAudioData(ab);
        const d = b.getChannelData(0), n = d.length;
        let peak = 0, sumd = 0;
        for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(d[i])); if (i) sumd += Math.abs(d[i] - d[i - 1]); }
        const meanStep = sumd / Math.max(1, n - 1);
        // 순환 이음매: 끝 → 처음으로 넘어갈 때의 튐을 보통 한 걸음과 견준다 (1~3 이면 매끈, 10 넘으면 딸깍)
        const seam = Math.abs(d[0] - d[n - 1]);
        // 앞뒤 무음 (LAME 앞 지연이 남았는지): 처음 · 끝에서 꼭짓점의 1% 를 넘는 첫 표본까지
        const thr = peak * 0.01;
        let lead = 0; while (lead < n && Math.abs(d[lead]) < thr) lead++;
        let trail = 0; while (trail < n && Math.abs(d[n - 1 - trail]) < thr) trail++;
        return { sec: n / b.sampleRate, samples: n, sr: b.sampleRate, ch: b.numberOfChannels, peak, seamRatio: meanStep ? seam / meanStep : 0, leadMs: lead / b.sampleRate * 1000, trailMs: trail / b.sampleRate * 1000 };
      }, base + '/' + path.relative(HK, f).split(path.sep).map(encodeURIComponent).join('/'));
      results.push({ file: f, ...r });
      if (!opt.json) console.log(`${path.relative(HK, f)}: ${r.sec.toFixed(4)}s (${r.samples} 표본, ${r.sr} Hz, ${r.ch}ch) 꼭짓점 ${r.peak.toFixed(3)} · 이음매 튐 ${r.seamRatio.toFixed(1)}× 보통 걸음 · 앞 무음 ${r.leadMs.toFixed(1)} ms · 뒤 무음 ${r.trailMs.toFixed(1)} ms`);
    }
  } else {
    const index = { v: 1, _doc: 'synth_render.mjs 가 그린 합성음 (게임 코드 그대로). music.loopSec = 한 바퀴(마디 경계), 파일은 그 뒤로 2마디 더 그려 순환 겹치기 시험에 쓴다.', music: {}, files: [] };
    if (opt.sfx) {
      const names = await page.evaluate(async () => (await import('/src/audio/sfx.js')).SFX_NAMES);
      for (const name of list(opt.sfx, names)) {
        if (!names.includes(name)) { console.error(`모르는 효과음: ${name}`); continue; }
        const r = await page.evaluate(async (nm) => {
          const { renderSfx } = await import('/src/audio/sfx.js');
          const probe = new OfflineAudioContext(1, 128, 44100);
          const end = renderSfx(probe, probe.destination, nm, 0, { pitch: 1 });
          return window.__render(1, Math.max(0.1, end + 0.05), (ac) => renderSfx(ac, ac.destination, nm, 0, { pitch: 1 }));
        }, name);
        save('sfx', name, r);
      }
    }
    if (opt.music) {
      const ids = await page.evaluate(async () => (await import('/src/audio/music.js')).MUSIC_IDS);
      for (const id of list(opt.music, ids)) {
        const r = await page.evaluate(async ({ id, sec }) => {
          const m = await import('/src/audio/music.js');
          const spec = m.TRACKS[id];
          let loopSec = 0; for (let n = 0; n < spec.bars * 16; n++) loopSec += m.stepSeconds(spec, n);
          let bar = 0; for (let n = 0; n < 16; n++) bar += m.stepSeconds(spec, n);
          const total = sec ? Number(sec) : spec.loop ? loopSec + 2 * bar : loopSec + 2;
          const out = await window.__render(2, total, (ac) => m.renderMusic(ac, ac.destination, id, { seconds: total }));
          out.extra = { loopSec: spec.loop ? loopSec : null, barSec: bar, bpm: spec.bpm, bars: spec.bars, loop: !!spec.loop };
          return out;
        }, { id, sec: opt['music-sec'] });
        index.music[id] = r.extra;
        save('music', id, r);
      }
    }
    if (opt.amb) {
      const ids = await page.evaluate(async () => Object.keys((await import('/src/audio/crowd.js')).AMBIENCE));
      for (const id of list(opt.amb, ids)) {
        const r = await page.evaluate(async ({ id, sec }) => {
          const { Crowd } = await import('/src/audio/crowd.js');
          return window.__render(2, sec, (ac) => { const c = new Crowd({ ac, out: ac.destination }); c.ambience(id); });
        }, { id, sec: Number(opt['amb-sec'] ?? 20) });
        save('amb', id, r);
      }
    }
    if (opt.voice) {
      for (const heroId of String(opt.voice).split(',')) {
        const rs = await page.evaluate(async (heroId) => {
          const roster = await (await fetch('/src/data/roster.json')).json();
          const heroes = roster.heroes ?? Object.values(roster).flat();
          const hero = (Array.isArray(heroes) ? heroes : []).find((h) => h.id === heroId) ?? { id: heroId, voice: { shout: '하앗!', goal: '골이다!', hit: '으윽' } };
          const { babble, heroVoice } = await import('/src/audio/voice.js');
          const v = heroVoice(hero), out = {};
          for (const kind of ['shout', 'goal', 'hit']) {
            const line = hero.voice?.[kind] ?? '';
            const o = kind === 'hit'
              ? [String(line).slice(0, 2), { f0: v.f0 * 1.1, rate: v.rate * 1.3, energy: 1, stretch: 1.6, gain: 0.26, contour: 'hurt', maxLen: 0.4 }]
              : [line, { f0: v.f0, rate: v.rate * (kind === 'shout' ? 1.15 : 1), energy: 1, stretch: kind === 'goal' ? 2.4 : 1.8, gain: 0.3, contour: kind === 'goal' ? 'call' : 'shout', maxLen: kind === 'shout' ? 1.1 : 1.3 }];
            const probe = new OfflineAudioContext(1, 128, 44100);
            const end = babble(probe, probe.destination, 0, o[0], o[1]);
            out[kind] = await window.__render(1, end + 0.1, (ac) => babble(ac, ac.destination, 0, o[0], o[1]));
          }
          return out;
        }, heroId);
        for (const [k, r] of Object.entries(rs)) save('voice', `${heroId}_${k}`, r);
      }
      // 해설 대역 4줄 (글은 고정 — text.js 는 다른 팀이 고치는 중이라 읽지 않는다)
      const ann = { goal: ['골! 골입니다!', 1.18, 1, 3.2], kickoff: ['경기 시작!', 1.0, 0.75, 1.4], clash: ['격돌!', 1.08, 0.95, 1.8], win: ['승리!', 1.1, 1, 2] };
      const rs = await page.evaluate(async (ann) => {
        const { babble } = await import('/src/audio/voice.js');
        const out = {};
        for (const [k, [line, pitch, energy, stretch]] of Object.entries(ann)) {
          const o = { f0: 150 * pitch, rate: 1.05, energy, stretch, gain: 0.34, contour: 'call', maxLen: 1.5 };
          const probe = new OfflineAudioContext(1, 128, 44100);
          const end = babble(probe, probe.destination, 0, line, o);
          out[k] = await window.__render(1, end + 0.1, (ac) => babble(ac, ac.destination, 0, line, o));
        }
        return out;
      }, ann);
      for (const [k, r] of Object.entries(rs)) save('voice', `ann_${k}`, r);
    }
    if (opt.layers) {
      // 세 겹 재료 대역: sfx_layers.json 의 materials[*].standin (synth.js 호출 목록). 앞 0.12초 무음과 −66 dBFS 잡음 바닥을 일부러 넣어 자르기를 시험한다.
      const rs = await page.evaluate(async () => {
        const s = await import('/src/audio/synth.js');
        const L = await (await fetch('/tools/pipeline/sfx_layers.json')).json();
        const pre = 0.12, out = {};
        for (const [name, m] of Object.entries(L.materials)) {
          const len = pre + Math.max(...m.standin.map(([, o]) => (o.attack ?? 0.004) + (o.decay ?? 0.3) + (o.spread ?? 0))) + 0.4;
          out[name] = await window.__render(1, len, (ac) => {
            for (const [fn, o] of m.standin) s[fn](ac, ac.destination, pre, { ...o });
            s.noise(ac, ac.destination, 0, { filter: 'lowpass', f0: 6000, attack: 0.001, hold: len, decay: 0.01, gain: 0.0005 });
          });
        }
        return out;
      });
      for (const [k, r] of Object.entries(rs)) save('layers', k, r);
    }
    if (OUT) {
      // 앞서 그린 것과 합친다 (같은 kind/name 은 새것으로)
      let prev = null; try { prev = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')); } catch { /* 처음 */ }
      const fresh = results.map((r) => ({ kind: r.kind, name: r.name, file: path.relative(OUT, r.file), sec: r.sec, ch: r.ch, peak: r.peak }));
      const seen = new Set(fresh.map((f) => f.kind + '/' + f.name));
      index.files = [...(prev?.files ?? []).filter((f) => !seen.has(f.kind + '/' + f.name)), ...fresh];
      index.music = { ...(prev?.music ?? {}), ...index.music };
      fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1));
      if (!opt.json) console.log(`${results.length}개 → ${OUT}/ (index.json)`);
    }
  }
  if (errors.length) console.error('페이지 오류: ' + errors.slice(0, 5).join(' | '));
  if (opt.json) console.log(JSON.stringify(results, null, 1));
} finally {
  await browser.close();
  server.close();
}
process.exit(errors.length ? 1 : 0);
