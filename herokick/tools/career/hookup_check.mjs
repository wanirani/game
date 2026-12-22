// tools/career/hookup_check.mjs — docs/career/HOOKUP.md 의 '지금 → 바꿈' 토막이 지금 소스에 그대로 들어맞는지 본다. 담당 tools.
//   node tools/career/hookup_check.mjs                      토막마다: 넣을 수 있음 · 이미 들어감 · 어긋남
//   node tools/career/hookup_check.mjs --only S14           그 묶음만 (S1 · S14 · M …)
//   node tools/career/hookup_check.mjs --root <폴더>         다른 나무(사본)를 본다
//   node tools/career/hookup_check.mjs --root <폴더> --apply  그 나무에 토막을 넣는다. --root 없이는 넣지 않는다 (진짜 소스에는 --root . 을 적어야 한다)
//
// 토막 = '### <이름> `<파일>` …' 제목 하나와 그 아래 ```<말> 지금 / ```<말> 바꿈 한 쌍. '지금' 의 글은 그 파일에 꼭 한 번 나와야 한다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const root = path.resolve(opt('--root') || HERE);
const doc = path.resolve(opt('--doc') || path.join(HERE, 'docs/career/HOOKUP.md'));
const only = opt('--only');
const apply = args.includes('--apply');
if (apply && !opt('--root')) { console.log('--apply 에는 --root 가 있어야 한다'); process.exit(2); }

export function parseBlocks(text) {
  const out = [];
  let cur = null;
  let fence = null;
  for (const line of text.split('\n')) {
    if (fence) {
      if (line === '```') { cur[fence] = cur.buf.join('\n'); fence = null; } else cur.buf.push(line);
      continue;
    }
    const h = /^### (\S+) `([^`]+)`/.exec(line);
    if (h) { cur = { id: h[1], file: h[2], old: null, neu: null, buf: [] }; out.push(cur); continue; }
    if (/^#{1,3} /.test(line)) { cur = null; continue; }
    const f = /^```\w* (지금|바꿈)$/.exec(line);
    if (f && cur) { fence = f[1] === '지금' ? 'old' : 'neu'; cur.buf = []; }
  }
  return out.filter((b) => b.old !== null && b.neu !== null);
}

const count = (s, x) => s.split(x).length - 1;
const blocks = parseBlocks(fs.readFileSync(doc, 'utf8')).filter((b) => !only || b.id === only || b.id.startsWith(only + '-'));
const files = new Map();
const read = (f) => { if (!files.has(f)) files.set(f, fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : null); return files.get(f); };
const tally = { ready: 0, done: 0, off: 0 };
for (const b of blocks) {
  const src = read(b.file);
  const n = src === null ? 0 : count(src, b.old);
  const inNew = src !== null && b.neu !== '' && src.includes(b.neu);
  const state = inNew && (n === 0 || b.neu.includes(b.old)) ? 'done' : n === 1 ? 'ready' : 'off';
  tally[state] += 1;
  if (state === 'ready' && apply) files.set(b.file, src.replace(b.old, () => b.neu));
  if (state === 'off') console.log(`어긋남  ${b.id} ${b.file} — ${src === null ? '파일이 없음' : `'지금' 의 글이 ${n}번 나옴`}`);
}
if (apply) for (const [f, s] of files) if (s !== null) fs.writeFileSync(path.join(root, f), s);
console.log(`토막 ${blocks.length}: ${apply ? '넣음' : '넣을 수 있음'} ${tally.ready} · 이미 들어감 ${tally.done} · 어긋남 ${tally.off}  (${root})`);
process.exit(tally.off ? 1 : 0);
