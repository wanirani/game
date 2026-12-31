// tools/career/hookup_check.mjs — docs/career/HOOKUP.md 의 '지금 → 바꿈' 토막이 지금 소스에 그대로 들어맞는지 본다. 담당 tools.
//   node tools/career/hookup_check.mjs                      토막마다: 넣을 수 있음 · 이미 들어감 · 어긋남
//   node tools/career/hookup_check.mjs --only S14           그 묶음만 (S1 · S14 · M …)
//   node tools/career/hookup_check.mjs --root <폴더>         다른 나무(사본)를 본다
//   node tools/career/hookup_check.mjs --root <폴더> --apply  그 나무에 토막을 넣는다. --root 없이는 넣지 않는다 (진짜 소스에는 --root . 을 적어야 한다)
//   … --apply --rest                                        이미 대부분 들어간 나무에 빠진 토막만 마저 넣는다. 이 말이 없으면 그런 나무에는 넣지 않는다
//
// 토막 = '### <이름> `<파일>` …' 제목 하나와 그 아래 ```<말> 지금 / ```<말> 바꿈 한 쌍. '지금' 의 글은 그 파일에 꼭 한 번 나와야 한다.
//
// 뒤의 토막이 앞의 토막이 넣은 글을 다시 고치기도 한다(S1-25 를 G 가 고친다). 그래서 '이미 들어감' 은 토막 하나의 글만 보고 정하지 않는다:
// 파일마다 문서의 마지막 토막부터 거꾸로 되돌려 보고, 되돌려진 것을 들어간 것으로 센다. 그렇게 얻은 넣기 전의 글에 앞에서부터 다시 넣은 것이 새 글이다.
// --ready 를 붙이면 아직 넣지 않은 토막의 이름을 적는다.
// 화면을 새로 써서 고칠 자리가 없어진 토막은 문서의 '- 새로 씀: <이름 …> → `<파일>` 의 `<글>` …' 줄이 맡는다: 그 글이 모두 그 파일에 있어야 하고, 없으면 어긋남이다.
// 다 들어간 나무에서 다시 돌리면 모두 '이미 들어감' 이고, 어긋난 토막이 하나라도 있으면 아무 파일도 쓰지 않는다.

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
const rest = args.includes('--rest');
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
  for (const b of out) if (b.old !== null && (b.old === '' || b.neu === '')) throw new Error(`${b.id}: 빈 토막은 되돌려 볼 수 없다. 앞뒤 줄을 함께 적는다`);
  return out.filter((b) => b.old !== null && b.neu !== null);
}

/** '- 새로 씀: A-1 A-2 → `파일` 의 `글` `글`' → Map(토막 이름 → { file, marks }) */
export function parseMoved(text) {
  const out = new Map();
  for (const m of text.matchAll(/^- 새로 씀: ([\w\- ]+?) → `([^`]+)` 의 (.+)$/gm)) {
    const marks = [...m[3].matchAll(/`([^`]+)`/g)].map((x) => x[1]);
    for (const id of m[1].split(' ')) out.set(id, { file: m[2], marks });
  }
  return out;
}

const count = (s, x) => (x === '' ? 0 : s.split(x).length - 1);

/** 들어간 토막 하나를 되돌린 글. 들어가 있지 않으면 null. 넣은 글이 여러 번 나오면 되돌렸을 때 '지금' 의 글이 꼭 한 번 나오는 자리를 고른다 */
function undo(src, b) {
  if (b.neu === '' || !src.includes(b.neu) || (count(src, b.old) && !b.neu.includes(b.old))) return null;
  for (let at = src.indexOf(b.neu); at >= 0; at = src.indexOf(b.neu, at + 1)) {
    const back = src.slice(0, at) + b.old + src.slice(at + b.neu.length);
    if (count(back, b.old) === 1) return back;
  }
  return null;
}

/** 한 파일의 토막들(문서 차례) → { out: 새 글, rows: [[토막, 'ready' | 'done' | 'off', 나온 수]] }. pick(토막) 이 거짓인 것은 새로 넣지 않는다 */
export function weave(src, list, pick = () => true) {
  let text = src;
  const done = new Set();
  for (const b of [...list].reverse()) {
    const back = undo(text, b);
    if (back !== null) { text = back; done.add(b); }
  }
  const rows = [];
  for (const b of list) {
    const n = count(text, b.old);
    const fits = n === 1 && (done.has(b) || pick(b));
    if (fits) text = text.replace(b.old, () => b.neu);
    if (pick(b)) rows.push([b, done.has(b) ? 'done' : fits ? 'ready' : 'off', n]);
  }
  return { out: text, rows };
}

function main() {
  const text = fs.readFileSync(doc, 'utf8');
  const all = parseBlocks(text);
  const pick = (b) => !only || b.id === only || b.id.startsWith(only + '-');
  const moved = parseMoved(text);
  const tally = { ready: 0, done: 0, off: 0, moved: 0 };
  for (const id of moved.keys()) if (!all.some((b) => b.id === id)) throw new Error(`새로 씀: 없는 토막 ${id}`);
  const write = [];
  for (const file of new Set(all.map((b) => b.file))) {
    const at = path.join(root, file);
    const src = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : null;
    const { out, rows } = weave(src || '', all.filter((b) => b.file === file && !moved.has(b.id)), pick);
    for (const [b, state, n] of rows) {
      tally[state] += 1;
      if (state === 'ready' && process.argv.includes('--ready')) console.log('빠짐  ' + b.id + ' ' + file);
      if (state === 'off') console.log(`어긋남  ${b.id} ${file} — ${src === null ? '파일이 없음' : `'지금' 의 글이 ${n}번 나옴`}`);
    }
    if (src !== null && out !== src) write.push([at, out]);
  }
  for (const b of all.filter((x) => moved.has(x.id) && pick(x))) {
    const { file, marks } = moved.get(b.id), at = path.join(root, file), src = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : '';
    const lost = marks.length ? marks.filter((x) => !src.includes(x)) : ['(적은 글이 없음)'];
    tally[lost.length ? 'off' : 'moved'] += 1;
    if (lost.length) console.log(`어긋남  ${b.id} ${file} — 새로 쓴 화면에 없음: ${lost.join('  ')}`);
  }
  const total = tally.ready + tally.done + tally.off + tally.moved;
  let code = tally.off ? 1 : 0;
  let word = apply ? '넣음' : '넣을 수 있음';
  if (apply && !rest && tally.done > total / 2) {
    console.log(`넣지 않았다: 토막 ${total}개 가운데 ${tally.done}개가 이미 들어 있는 나무다.${tally.ready ? ` 빠진 ${tally.ready}개만 마저 넣으려면 --rest 를 붙인다.` : ' 더 넣을 것이 없다.'}`);
    [word, code] = ['넣을 수 있음', 2];
  } else if (apply && tally.off) {
    console.log('넣지 않았다: 어긋난 토막이 있으면 아무 파일도 쓰지 않는다. 문서의 토막을 먼저 고친다.');
    word = '넣을 수 있음';
  } else if (apply) for (const [at, out] of write) fs.writeFileSync(at, out);
  console.log(`토막 ${total}: ${word} ${tally.ready} · 이미 들어감 ${tally.done} · 새로 씀 ${tally.moved} · 어긋남 ${tally.off}  (${root})`);
  const told = /--root \. --apply` → `넣음 (\d+) /.exec(text);
  if (told && Number(told[1]) !== all.length) { console.log(`문서의 '한 번에 넣기' 는 ${told[1]}개라고 적었는데 토막은 ${all.length}개다. 그 숫자를 고친다.`); code = code || 1; }
  process.exit(code);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
