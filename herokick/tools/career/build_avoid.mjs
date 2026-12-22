#!/usr/bin/env node
// tools/career/build_avoid.mjs — 실존 선수 이름 회피 목록을 해시(블룸 필터)로 바꾼다 (CAREER_SPEC 15.3).
//   node tools/career/build_avoid.mjs <평문 목록 파일> [--dry]
// 평문 목록은 저장소에 넣지 않는다. 한 줄에 한 사람: "한글 이름<TAB>로마자 표기(성 먼저, 없어도 됨)". '#' 줄은 건너뛴다.
// 쓰는 곳: src/data/career/avoid_hash.js (해시만. 이름은 되돌릴 수 없다). 게임과 같은 함수(names.js avoidForms · avoidSlots)를 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'src/data/career/avoid_hash.js');
const file = process.argv[2];
if (!file || file.startsWith('--')) { console.error('usage: build_avoid.mjs <plain list outside the repository> [--dry]'); process.exit(2); }
if (path.resolve(file).startsWith(ROOT + path.sep)) { console.error('the plain list must stay outside the repository'); process.exit(2); }
if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, 'export const AVOID = { m: 0, k: 0, n: 0, data: \'\' };\n');

const N = await import(pathToFileURL(path.join(ROOT, 'src/career/names.js')).href);
const { POOLS } = await import(pathToFileURL(path.join(ROOT, 'src/data/career/names.js')).href);

export function readList(text) {
  const by = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [ko, ...rest] = line.split('\t').map((s) => s.trim());
    const row = by.get(ko) || { ko, romans: [] };
    for (const r of rest) if (r && !row.romans.includes(r)) row.romans.push(r);
    by.set(ko, row);
  }
  return [...by.values()];
}

const people = readList(fs.readFileSync(file, 'utf8'));
const pool = new Set((POOLS.ko.given.young + ' ' + POOLS.ko.given.senior).split(' '));
const givenCount = new Map();
for (const p of people) { const g = N.splitName(p.ko).given; givenCount.set(g, (givenCount.get(g) || 0) + 1); }

const forms = new Set();
let alone = 0;
for (const p of people) {
  const g = N.splitName(p.ko).given;
  // 이름만으로도 넣는 것: 풀에 없고, 목록에서 한 사람뿐이고, 로마자 표기를 적어 둔 널리 알려진 사람
  const distinct = g.length >= 2 && !pool.has(g) && givenCount.get(g) === 1 && p.romans.length > 0;
  if (distinct) alone += 1;
  for (const f of N.avoidForms(p.ko, p.romans, distinct)) forms.add(f);
}

const FP = 0.001;                                     // 오탐 0.1%: 생성기가 이름마다 세 번 보므로 낮게
const n = forms.size;
const m = Math.ceil((-n * Math.log(FP)) / (Math.LN2 * Math.LN2) / 6) * 6;
const k = Math.max(1, Math.round((m / n) * Math.LN2));
const cells = new Uint8Array(m / 6);
for (const f of forms) for (const v of N.avoidSlots(f, m, k)) cells[Math.floor(v / 6)] |= 1 << (v % 6);
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const data = Array.from(cells, (v) => B64[v]).join('');
const text = `// src/data/career/avoid_hash.js — 실존 선수 이름 회피 목록의 해시 (CAREER_SPEC 15.3). tools/career/build_avoid.mjs 가 만든다. 손으로 고치지 않는다.
// 블룸 필터 하나다. 이름은 들어 있지 않고 되돌릴 수도 없다. m 칸 · k 번 · n 꼴, data 는 6칸씩 한 글자.
export const AVOID = { m: ${m}, k: ${k}, n: ${n}, data: '${data}' };
`;
if (!process.argv.includes('--dry')) fs.writeFileSync(OUT, text);
console.log(`people ${people.length}, forms ${n}, given-only ${alone}, bits ${m}, k ${k}, file ${Buffer.byteLength(text)} bytes${process.argv.includes('--dry') ? ' (dry run)' : ''}`);
