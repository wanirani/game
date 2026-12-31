#!/usr/bin/env node
// tools/trial_verify.mjs — 올린 시험판이 원본 폴더와 한 바이트도 다르지 않은지 본다.
// 쓰는 법: node tools/trial_verify.mjs <올린 폴더> <list_files 답을 담은 파일>
// 왜: 2026-12-20 시험판은 index.html 과 assets/manifest.json 이 옛것으로 남아 오프닝 배치와 그림 97개가 빠졌다.
//     올린 뒤에는 늘 이것을 돌리고, 다르면 그 파일을 다시 올린다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [dir, list] = process.argv.slice(2);
if (!dir || !list) { console.error('node tools/trial_verify.mjs <올린 폴더> <list_files 답 파일>'); process.exit(2); }

/** 답 앞뒤에 다른 글이 붙어 있어도 첫 JSON 객체만 읽는다 */
function firstJson(s) {
  const from = s.indexOf('{');
  let depth = 0; let str = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return JSON.parse(s.slice(from, i + 1));
  }
  throw new Error('JSON 이 없습니다: ' + list);
}
const online = new Map(firstJson(fs.readFileSync(list, 'utf8')).files.map((f) => [f.path, f]));
const local = new Map();
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else local.set(path.relative(dir, p).split(path.sep).join('/'), p);
  }
})(dir);
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const missing = [...local.keys()].filter((k) => !online.has(k));
const extra = [...online.keys()].filter((k) => !local.has(k));
const differ = [...local].filter(([k, p]) => online.has(k) && online.get(k).sha256 !== sha(p)).map(([k]) => k);
for (const [name, a] of [['안 올라간 파일', missing], ['내용이 다른 파일', differ], ['원본에 없는 파일', extra]]) {
  console.log(`${a.length ? 'FAIL' : 'PASS'}  ${name} ${a.length}`); a.slice(0, 20).forEach((k) => console.log('      ' + k));
}
console.log(`원본 ${local.size} · 올라간 것 ${online.size}`);
process.exit(missing.length || differ.length || extra.length ? 1 : 0);
