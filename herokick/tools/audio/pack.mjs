#!/usr/bin/env node
// tools/audio/pack.mjs — 짧은 소리를 몇 개의 묶음 mp3 로 (ARCHITECTURE 13.6). 담당 audio.
//   node tools/audio/pack.mjs            tools/audio/src/** → assets/audio/pack/*.mp3 + assets/audio/packs.json
//       src/sfx · src/voice     효과음과 영웅의 녹음 (묶음은 받는 때 · 나라로 — packOf)
//       src/ann                 아나운서 열여섯 마디 → voice_ann (열쇠는 audio/voice/ann_*)
//       src/stands/<묶음>/      관중석 · 구호 · 장내 방송 · 선수의 부름 → 폴더 이름의 묶음 (열쇠는 audio/stands/*, 심판 휘슬만 audio/sfx/whistle_*)
//   tools/audio/old/sfx 는 새 판으로 바뀌기 전의 효과음이다: 묶지 않고 견줄 때만 쓴다
//   node tools/audio/pack.mjs --check    만들지 않고, 지금 묶음을 풀어 낱개와 표본 하나하나를 견준다 (만든 뒤에도 늘 한다). ffmpeg 가 있어야 한다
//
// 다시 줄이지 않는다: mp3 의 조각(frame)을 그대로 이어 붙이므로 소리는 낱개와 한 표본도 다르지 않다. 낱개마다 첫 조각의 앞 1105 표본(부호기와 풀이의 지연)은
// 앞 소리의 꼬리가 섞이는 자리이고, 그 뒤부터가 소리다. 그래서 자르는 자리에서 딸깍거리지 않는다.
// 풀이마다 앞을 잘라 내는 길이가 다르다 (크롬 · 사파리 · 파이어폭스). 그래서 묶음은 맨 앞에 짧은 표시음 하나를 갖고, 푼 뒤에 그 자리를 재서 표 전체를 옮긴다 (src/audio/files.js).
// packs.json: { v, rate, mark: 표시음을 찾는 범위(표본), packs: { 'audio/pack/<이름>.mp3': { at: 표시음의 자리, items: { 'audio/sfx/<이름>.mp3': [처음, 길이] } } } } — 모두 44,100 Hz 의 표본 수
// 고리(loop)도 그대로 들어간다: 자른 길이가 표본 하나까지 원본의 길이라 이어 돌려도 박이 밀리지 않는다.
// 변형: <이름>_2.mp3 · _3 · _4 를 <이름>.mp3 옆에 두면 게임이 섞은 주머니에서 골라 낸다 (src/audio/files.js _file).
// 새 소리: src 에 넣고 다시 돌린다. 급하면 assets/audio/sfx/<이름>.mp3 로 바로 두어도 된다: 낱개가 목록에 있으면 그것이 이긴다.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHero, getSpecial, loadData } from '../../src/data/index.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, 'src');
const ASSETS = path.join(HERE, '../../assets');
const OUT = 'audio/pack/';
const RATE = 44100;
const FRAME = 1152;
const LEAD = 576 + 529;          // LAME 의 지연 + 풀이의 지연: 이 뒤부터가 원본의 첫 표본
const MARK_FRAMES = 7;           // 표시음이 차지하는 조각
const MARK_AT = 2600;            // 표시음의 봉우리 (표시음 원본의 표본)
const MARK_SPAN = 5200;          // 푼 묶음의 앞 이만큼에서 가장 큰 표본을 찾는다. 첫 소리는 7 × 1152 + 1105 = 9169 뒤에 있다

/** 필살기에서만 나는 소리 (컷인 · 소환물 · 상태 이상까지) */
const SPECIAL = /^(sp_|cutin_|ent_|stun_|summon_|clash)/;
const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const HZ = [44100, 48000, 32000];

/** mp3 바이트 → { frames: [Buffer], total: 원본의 표본 수, kbps }. 첫 Info 조각은 뺀다 */
function split(buf, name) {
  const frames = [];
  let kbps = 0;
  let info = null;
  let p = buf.toString('latin1', 0, 3) === 'ID3' ? 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]) : 0;
  while (p + 4 <= buf.length && buf[p] === 0xff && (buf[p + 1] & 0xfe) === 0xfa) {      // MPEG-1 Layer III
    const br = KBPS[buf[p + 2] >> 4];
    const hz = HZ[(buf[p + 2] >> 2) & 3];
    if (hz !== RATE || (buf[p + 3] >> 6) !== 3) throw new Error(`${name}: 44,100 Hz 모노가 아니다`);
    const len = Math.floor((144000 * br) / hz) + ((buf[p + 2] >> 1) & 1);
    const f = buf.subarray(p, p + len);
    const tag = f.toString('latin1', 21, 25);
    if (!frames.length && !info && (tag === 'Info' || tag === 'Xing')) info = f;
    else { frames.push(f); if (kbps && br !== kbps) throw new Error(`${name}: 비트율이 한결같지 않다`); kbps = br; }
    p += len;
  }
  if (!info || !frames.length) throw new Error(`${name}: LAME 의 Info 조각이 없다`);
  const lame = 21 + 4 + 4 + 4 + 4 + 100 + 4;                                             // Info · flags · frames · bytes · toc · quality
  const d = info.readUIntBE(lame + 21, 3);
  const delay = d >> 12;
  const pad = d & 0xfff;
  if (delay !== 576 && delay !== 1105) throw new Error(`${name}: 지연이 ${delay}`);
  return { frames, total: frames.length * FRAME - delay - pad, delay, kbps };
}

const ff = (args, input) => execFileSync('ffmpeg', ['-v', 'error', '-nostdin', ...args], { input, maxBuffer: 1 << 28 });
/** 어떤 앞자르기도 하지 않은 풀이 (조각 수 × 1152 표본) */
const pcm = (buf) => { const b = ff(['-flags2', '+skip_manual', '-f', 'mp3', '-i', 'pipe:0', '-f', 'f32le', '-ac', '1', 'pipe:1'], buf); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

/** 표시음: 고요 사이의 짧은 봉우리 하나 */
function mark(kbps) {
  const n = MARK_FRAMES * FRAME - 1105 - 200;
  const w = new Float32Array(n);
  for (let i = -5; i <= 5; i++) w[MARK_AT + i] = 0.7 * (0.5 + 0.5 * Math.cos((Math.PI * i) / 6)) ** 2;
  const f = path.join(os.tmpdir(), `hk_mark_${process.pid}.mp3`);
  ff(['-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', kbps + 'k', '-reservoir', '0', f], Buffer.from(w.buffer));
  const m = split(fs.readFileSync(f), 'mark');
  fs.unlinkSync(f);
  while (m.frames.length > MARK_FRAMES) m.frames.pop();
  if (m.frames.length !== MARK_FRAMES) throw new Error('표시음의 길이');
  return m.frames;
}

const loudest = (x, n) => { let k = 0; for (let i = 1; i < n; i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i; return k; };

/** 원본의 자리들 → [{ file, key, pack }]: 한 폴더 안은 이름 차례 */
function sources() {
  const out = [];
  const add = (dir, keyOf, pack) => {
    const d = path.join(SRC, dir);
    for (const f of fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith('.mp3')).sort() : []) { const name = f.slice(0, -4); out.push({ file: path.join(d, f), key: `audio/${keyOf(name)}/${f}`, pack: pack(name) }); }
  };
  add('sfx', () => 'sfx', (n) => packOf('sfx', n));
  add('voice', () => 'voice', (n) => packOf('voice', n));
  add('ann', () => 'voice', () => 'voice_ann');
  const st = path.join(SRC, 'stands');
  for (const p of fs.existsSync(st) ? fs.readdirSync(st).sort() : []) add('stands/' + p, (n) => (/^whistle_(?!vol_)/.test(n) ? 'sfx' : 'stands'), () => p);
  const seen = new Set();
  for (const x of out) { if (seen.has(x.key)) throw new Error('같은 이름의 소리가 둘: ' + x.key); seen.add(x.key); }
  return out;
}

/** 묶음의 이름: 소리는 받는 때로, 목소리는 나라로 */
function packOf(dir, name) {
  if (dir === 'sfx') return SPECIAL.test(name) ? 'sfx_special' : 'sfx_play';
  if (/^com_/.test(name)) return 'voice_com';
  const h = getHero(name.startsWith('sp_') ? getSpecial(name.slice(3)).hero : name.replace(/_(shout|goal|hit)$/, ''));
  return 'voice_' + h.team;
}

function build() {
  const groups = new Map();
  for (const x of sources()) {
    if (!groups.has(x.pack)) groups.set(x.pack, []);
    groups.get(x.pack).push({ key: x.key, ...split(fs.readFileSync(x.file), path.basename(x.file)) });
  }
  const table = { v: 1, rate: RATE, mark: MARK_SPAN, packs: {} };
  fs.mkdirSync(path.join(ASSETS, OUT), { recursive: true });
  for (const [g, list] of [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const kbps = list[0].kbps;
    if (list.some((x) => x.kbps !== kbps)) throw new Error(`${g}: 비트율이 섞였다`);
    const frames = mark(kbps);
    const items = {};
    for (const x of list) { items[x.key] = [frames.length * FRAME + x.delay + 529, x.total]; frames.push(...x.frames); }
    frames.push(frames[0]);                                                               // 끝의 고요: 마지막 소리의 꼬리가 풀이의 끝에서 잘리지 않게
    const buf = Buffer.concat(frames);
    const file = path.join(ASSETS, OUT + g + '.mp3');
    fs.writeFileSync(file + '.new', buf);
    fs.renameSync(file + '.new', file);
    table.packs[OUT + g + '.mp3'] = { at: loudest(pcm(buf), MARK_SPAN), items };
  }
  const t = path.join(ASSETS, 'audio/packs.json');
  fs.writeFileSync(t + '.new', JSON.stringify(table).replace(/"audio\/pack\//g, '\n"audio/pack/').replace(/"audio\/(sfx|voice|stands)\//g, '\n "audio/$1/') + '\n');
  fs.renameSync(t + '.new', t);
}

/** 묶음의 조각과 낱개의 풀이를 견준다 */
function check() {
  const table = JSON.parse(fs.readFileSync(path.join(ASSETS, 'audio/packs.json'), 'utf8'));
  let bad = 0;
  let n = 0;
  const has = new Set();
  const src = new Map(sources().map((x) => [x.key, x.file]));
  for (const [p, pack] of Object.entries(table.packs)) {
    const buf = fs.readFileSync(path.join(ASSETS, p));
    const x = pcm(buf);
    let worst = 0;
    let sec = 0;
    if (loudest(x, table.mark) !== pack.at) { bad++; console.log('FAIL 표시음의 자리', p); }
    for (const [key, [from, len]] of Object.entries(pack.items)) {
      has.add(key);
      if (!src.has(key)) { bad++; console.log('FAIL 원본이 없는 소리', key); continue; }
      const single = split(fs.readFileSync(src.get(key)), key);
      const y = pcm(Buffer.concat(single.frames)).subarray(single.delay + 529);
      let d = from + len > x.length || single.total !== len ? 1 : 0;
      for (let i = 0; i < Math.min(len, y.length); i++) d = Math.max(d, Math.abs(y[i] - x[from + i]));
      worst = Math.max(worst, d);
      sec += len / table.rate;
      n++;
      if (d > 1e-6) { bad++; console.log('FAIL', key, '차이', d); }
    }
    console.log(`${p}: 소리 ${Object.keys(pack.items).length}개, ${sec.toFixed(1)}초, ${(buf.length / 1024).toFixed(0)} KB, 가장 큰 차이 ${worst}`);
  }
  for (const key of src.keys()) if (!has.has(key)) { bad++; console.log('FAIL 묶음에 없는 소리', key); }
  console.log(bad ? `실패 ${bad}` : `PASS 소리 ${n}개가 낱개와 같다`);
  process.exit(bad ? 1 : 0);
}

await loadData();
if (!process.argv.includes('--check')) build();
check();
