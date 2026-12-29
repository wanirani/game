#!/usr/bin/env node
// tools/career/build_avoid.mjs — 실존 선수 이름 회피 목록을 해시(블룸 필터)로 바꾼다 (CAREER_SPEC 15.3).
//   node tools/career/build_avoid.mjs <평문 목록 파일> [--dry]
//   node tools/career/build_avoid.mjs <평문 목록 파일> --stop [--dry]      둘째 목록(STOP): 새 표의 사람(11.0)만 본다. 한글 이름만, 이름 묶음으로 지을 수 있고 첫 목록이 모르는 것만 넣는다
// 평문 목록은 저장소에 넣지 않는다. 한 줄에 한 사람: "한글 이름<TAB>로마자 표기(성 먼저, 없어도 됨)". '#' 줄은 건너뛴다.
// '=' 로 시작하는 줄은 한 낱말로도 누구인지 아는 아주 유명한 외국 선수다: 탭으로 나눈 꼴을 적은 그대로 넣는다.
// '-' 로 시작하는 줄은 다른 종목의 선수다: 한글 이름만 넣는다 (로마자 꼴까지 넣으면 표가 세 배로 커진다. 이름은 어느 종목이든 유명하면 피한다).
// 쓰는 곳: src/data/career/avoid_hash.js (해시만. 이름은 되돌릴 수 없다). 게임과 같은 함수(names.js avoidForms · avoidSlots)를 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'src/data/career/avoid_hash.js');
const file = process.argv[2];
if (!file || file.startsWith('--')) { console.error('usage: build_avoid.mjs <plain list outside the repository> [--dry]'); process.exit(2); }
if (path.resolve(file).startsWith(ROOT + path.sep)) { console.error('the plain list must stay outside the repository'); process.exit(2); }
const NONE = "{ m: 0, k: 0, n: 0, data: '' }", stop = process.argv.includes('--stop');
if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, `export const AVOID = ${NONE};\nexport const STOP = ${NONE};\n`);

const N = await import(pathToFileURL(path.join(ROOT, 'src/career/names.js')).href);

export function readList(text) {
  const by = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || /^[#=-]/.test(line)) continue;
    const [ko, ...rest] = line.split('\t').map((s) => s.trim());
    const row = by.get(ko) || { ko, romans: [] };
    for (const r of rest) if (r && !row.romans.includes(r)) row.romans.push(r);
    by.set(ko, row);
  }
  return [...by.values()];
}
/** '-' 줄: 한글 이름만 */
export const readBare = (text) => text.split(/\r?\n/).filter((l) => l.startsWith('-')).map((l) => l.slice(1).trim()).filter(Boolean);
export const readSingles = (text) => text.split(/\r?\n/).filter((l) => l.startsWith('=')).flatMap((l) => l.slice(1).split('\t').map((s) => s.trim()).filter(Boolean));

const lines = fs.readFileSync(file, 'utf8');
const people = readList(lines);
const forms = new Set();
// 한국 선수는 성과 이름을 다 쓴 꼴만 넣는다. 이름만(민재 · 강인 …) 막으면 흔한 이름 여섯에 하나가 걸린다
for (const p of people) for (const f of N.avoidForms(p.ko, p.romans)) forms.add(f);
const alone = readSingles(lines);
for (const x of alone) forms.add(N.normalizeName(x));
const bare = readBare(lines);
for (const x of bare) forms.add(N.normalizeName(x));
if (stop) {
  const { POOLS } = await import(pathToFileURL(path.join(ROOT, 'src/data/career/names.js')).href), P = POOLS.ko, words = new Set([...P.given.young.split(' '), ...P.given.senior.split(' ')]);
  const all = new Set([...people.map((p) => p.ko), ...bare]); forms.clear();
  for (const f of P.family) for (const g of words) if (all.has(f[0] + g) && !N.inAvoid(f[0] + g)) forms.add(f[0] + g);
}

const FP = stop ? 0.03 : 0.001;                       // 오탐 0.1%: 생성기가 이름마다 세 번 보므로 낮게. 둘째 목록의 오탐은 한 번 더 뽑을 뿐이라 3% 로 작게
const n = forms.size;
const m = Math.ceil((-n * Math.log(FP)) / (Math.LN2 * Math.LN2) / 6) * 6;
const k = Math.max(1, Math.round((m / n) * Math.LN2));
const cells = new Uint8Array(m / 6);
for (const f of forms) for (const v of N.avoidSlots(f, m, k)) cells[Math.floor(v / 6)] |= 1 << (v % 6);
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const data = Array.from(cells, (v) => B64[v]).join('');
const text = `// src/data/career/avoid_hash.js — 실존 선수 이름 회피 목록의 해시 (CAREER_SPEC 15.3). tools/career/build_avoid.mjs 가 만든다. 손으로 고치지 않는다.
//# allFunctionsCalledOnLoad
// STOP = 새 표의 사람만 보는 둘째 목록: 보낸 뒤에는 고치지 않는다 (고치면 PEOPLE.v 를 올린다). WHY vjdc
${['AVOID', 'STOP'].map((x) => ((x === 'STOP') === stop ? `export const ${x} = { m: ${m}, k: ${k}, n: ${n}, data: '${data}' };` : new RegExp(`^export const ${x} = .*$`, 'm').exec(fs.readFileSync(OUT, 'utf8'))[0])).join('\n')}
`;
if (!process.argv.includes('--dry')) fs.writeFileSync(OUT, text);
console.log(`people ${people.length} + ${bare.length} by Hangul name only, forms ${n}, one-word ${alone.length}, bits ${m}, k ${k}, file ${Buffer.byteLength(text)} bytes${process.argv.includes('--dry') ? ' (dry run)' : ''}`);
