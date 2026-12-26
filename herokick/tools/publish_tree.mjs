#!/usr/bin/env node
// tools/publish_tree.mjs — 온라인에 올릴 폴더를 만든다. 게임은 이것 없이도 그대로 돈다 (빌드가 아니다): 받는 양을 줄이려고 설명 주석과 들여쓰기만 걷어 낸 사본이다.
//   node tools/publish_tree.mjs <나올 폴더>      폴더는 없거나 비어 있어야 한다
// 담는 것: index.html · css · src · 게임이 정말 받는 vendor 파일과 LICENSE · assets (목록 assets/manifest.json 은 새로 만든다).
// js: vendor_slim.mjs 의 slim() — 앞뒤의 구문 나무가 글자 하나까지 같을 때만 쓴다. css: 문자열과 url 밖의 주석만. json: 빈칸만. 이름을 줄이거나 파일을 합치지 않는다.
// 올린 뒤에는 이 폴더로 견준다: node tools/trial_verify.mjs <이 폴더> <list_files 답>

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slim, used } from './vendor_slim.mjs';
import { buildManifest } from './manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 주석을 뺀 css. 따옴표와 url( ) 안은 그대로 */
export const slimCss = (s) => s.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)]*\))|\/\*[\s\S]*?\*\//g, (m, keep) => keep || ' ').replace(/[ \t]+(?=\n)/g, '').replace(/\n\s*\n+/g, '\n').replace(/\n[ \t]+/g, '\n').trim() + '\n';

const out = process.argv[2] && path.resolve(process.argv[2]);
if (!out) { console.error('node tools/publish_tree.mjs <나올 폴더>'); process.exit(2); }
if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error('폴더가 비어 있지 않다: ' + out); process.exit(2); }

const tally = {};
const put = (rel, body) => {
  const from = path.join(ROOT, rel), to = path.join(out, rel), raw = fs.readFileSync(from), k = rel.split('/')[0], t = tally[k] ||= [0, 0, 0];
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const b = body ? Buffer.from(body(raw.toString('utf8'), from), 'utf8') : raw;
  fs.writeFileSync(to, b);
  t[0]++; t[1] += raw.length; t[2] += b.length;
};
const walk = (rel) => fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(rel + '/' + e.name) : [rel + '/' + e.name]));
/** 브라우저에게 '읽을 때 모두 풀어 두라'고 알리는 줄은 주석이지만 남긴다 (처음 부르는 순간의 끊김을 막는다) */
const EAGER = '//# allFunctionsCalledOnLoad';
const slimJs = (s, from) => { const o = slim(s, from); return s.includes('\n' + EAGER) || s.startsWith(EAGER) ? EAGER + '\n' + o : o; };
const how = (f) => (f.endsWith('.js') ? slimJs : f.endsWith('.css') ? slimCss : f.endsWith('.json') ? (s) => JSON.stringify(JSON.parse(s)) : null);

put('index.html');
for (const f of [...walk('css'), ...walk('src'), ...used().map((x) => path.relative(ROOT, x)), 'vendor/three/LICENSE']) put(f, how(f));
for (const f of walk('assets')) if (f !== 'assets/manifest.json') put(f, f.endsWith('.json') ? how(f) : null);
fs.writeFileSync(path.join(out, 'assets/manifest.json'), JSON.stringify(await buildManifest(path.join(out, 'assets'))));
let n = 1, b = 0;
for (const [k, t] of Object.entries(tally)) { n += t[0]; b += t[2]; console.log(`${k.padEnd(11)} ${String(t[0]).padStart(4)}개  ${(t[1] / 1e6).toFixed(2)} → ${(t[2] / 1e6).toFixed(2)} MB`); }
console.log(`모두 ${n}개, ${(b / 1e6).toFixed(2)} MB → ${out}`);
