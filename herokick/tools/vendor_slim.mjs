#!/usr/bin/env node
// tools/vendor_slim.mjs — vendor/three 에서 설명 주석과 줄 앞의 들여쓰기만 걷어 낸다 (받는 양 줄이기: 2.4 MB → 1.3 MB). three 를 새 판으로 바꿀 때 한 번 돌린다.
//   node tools/vendor_slim.mjs [--check]
// 게임이 정말 받는 파일만 고친다 (src/gfx/three.js 에서 import 로 닿는 것). 저작권 · 사용 허락 주석(@license · Copyright)은 남긴다. 이름을 바꾸거나 코드를 고치지 않는다:
// 고치기 앞뒤를 저마다 구문 나무로 풀어 자리와 주석을 뺀 나머지가 글자 하나까지 같을 때만 쓴다 (문자열 · 셰이더 글은 그대로). --check 는 쓰지 않고 걷어 낼 것이 남았는지만 본다.
// 구문 풀이는 Playwright 에 든 것을 쓴다 (따로 설치하지 않는다).

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { babelParse } = require(path.join(path.dirname(require.resolve('playwright')), 'lib/transform/babelBundle.js'));
const VENDOR = path.join(ROOT, 'vendor/three');
const KEEP = /@license|copyright/i;

/** 게임이 받는 벤더 파일 */
export function used() {
  const seen = new Set(), todo = [];
  const map = (from, spec) => (spec === 'three' ? path.join(VENDOR, 'three.module.js') : spec.startsWith('three/addons/') ? path.join(VENDOR, 'addons', spec.slice(13)) : spec.startsWith('.') ? path.resolve(path.dirname(from), spec) : null);
  const scan = (f) => { for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)) { const t = map(f, m[1]); if (t && t.startsWith(VENDOR) && fs.existsSync(t) && !seen.has(t)) { seen.add(t); todo.push(t); } } };
  scan(path.join(ROOT, 'src/gfx/three.js'));
  while (todo.length) scan(todo.pop());
  return [...seen].sort();
}

const parse = (code, file) => babelParse(code, file, true);
const DROP = new Set(['start', 'end', 'loc', 'range', 'comments', 'leadingComments', 'trailingComments', 'innerComments', 'errors', 'extra', 'tokens']);
/** 구문 나무에서 자리와 주석을 뺀 글. extra 는 원문 표기(raw)만 남긴다 */
const bare = (ast) => JSON.stringify(ast.program, (k, v) => (k === 'extra' && v ? (v.raw === undefined ? undefined : v.raw) : DROP.has(k) ? undefined : typeof v === 'bigint' ? String(v) : v));

export function slim(code, file) {
  const ast = parse(code, file);
  // 글이 든 자리 (여러 줄 문자열 · 템플릿): 그 안의 줄은 건드리지 않는다
  const text = [];
  (function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { for (const x of n) walk(x); return; }
    if (n.type === 'TemplateElement' || n.type === 'StringLiteral' || n.type === 'DirectiveLiteral' || n.type === 'RegExpLiteral') text.push([n.start, n.end]);
    for (const k in n) if (k !== 'loc' && k !== 'extra' && !/omments$/.test(k)) walk(n[k]);
  })(ast.program);
  text.sort((a, b) => a[0] - b[0]);
  const cuts = (ast.comments || []).filter((c) => !KEEP.test(c.value)).map((c) => [c.start, c.end, c.value.includes('\n') || c.type === 'CommentLine' ? '\n' : ' ']);
  // 주석 → 빈칸이나 줄바꿈 하나. 글 밖에서만 빈 줄과 들여쓰기를 지운다
  const parts = [];
  let at = 0;
  for (const [a, b, r] of cuts) { parts.push([at, a]); parts.push(r); at = b; }
  parts.push([at, code.length]);
  let out = '', ti = 0;
  const plain = (s) => { out += s; };
  for (const p of parts) {
    if (typeof p === 'string') { plain(p); continue; }
    let i = p[0];
    while (i < p[1]) {
      while (ti < text.length && text[ti][1] <= i) ti++;
      const t = text[ti] && text[ti][0] < p[1] ? text[ti] : null;
      if (!t) { plain('\u0001' + code.slice(i, p[1]) + '\u0002'); break; }
      if (t[0] > i) plain('\u0001' + code.slice(i, t[0]) + '\u0002');
      out += code.slice(Math.max(i, t[0]), t[1]);
      i = t[1];
    }
  }
  if (/[\u0001\u0002]/.test(code)) throw new Error(file + ': 표지 글자가 원문에 있다');
  // \u0001 … \u0002 사이만 글이 아닌 코드다
  out = out.replace(/\u0002([ \n]*)\u0001/g, '$1').replace(/\u0001([^\u0002]*)\u0002/g, (_, s) => s.replace(/[ \t]+(?=\n)/g, '').replace(/\n\s*\n+/g, '\n').replace(/\n[ \t]+/g, '\n'));
  out = out.trim() + '\n';
  if (bare(parse(out, file)) !== bare(ast)) throw new Error(file + ': 걷어 낸 뒤의 코드가 원문과 다르다');
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let a = 0, b = 0, left = 0;
  for (const f of used()) {
    const code = fs.readFileSync(f, 'utf8'), out = slim(code, f);
    a += Buffer.byteLength(code); b += Buffer.byteLength(out);
    if (out === code) continue;
    left++;
    console.log(path.relative(ROOT, f), Buffer.byteLength(code), '→', Buffer.byteLength(out));
    if (!check) { fs.writeFileSync(f + '.new', out); fs.renameSync(f + '.new', f); }
  }
  console.log(`벤더 ${used().length}개: ${(a / 1e6).toFixed(2)} MB → ${(b / 1e6).toFixed(2)} MB`);
  if (check && left) { console.log(`걷어 낼 것이 남은 파일 ${left}개 — node tools/vendor_slim.mjs`); process.exit(1); }
}
