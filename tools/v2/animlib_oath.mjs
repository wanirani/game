// v2 animlib — 묶음 `oath` (조각 4) 를 굽고 목록에 붙인다: 옛 묶음 파일은 건드리지 않고, index.json 은 새 묶음 한 칸과 새 줄만 더해진다(옛 줄은 글자 그대로). 다시 돌려도 같다.
//   node tools/v2/animlib_oath.mjs [--out=폴더(기본 assets/v2/char3d/clips)]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (k, d) => process.argv.find((a) => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const out = path.resolve(root, arg('out', 'assets/v2/char3d/clips')), idx = path.join(out, 'index.json'), tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'oath-'));
execFileSync('node', [path.join(root, 'tools/v2/animlib_build.mjs'), '--spec=' + path.join(root, 'tools/v2/animlib_spec4.mjs'), '--out=' + tmp], { stdio: 'inherit' });
const add = JSON.parse(fs.readFileSync(path.join(tmp, 'index.json'), 'utf8'));
const lines = fs.readFileSync(idx, 'utf8').trimEnd().split('\n').filter((l) => !l.startsWith('{"n":') || !l.includes('"g":"oath"'));   // the rows of an earlier run go
lines[0] = lines[0].replace(/,\{"g":"oath"[^}]*\}/, '').replace(/\],$/, ',' + JSON.stringify(add.groups[0]) + '],');
let last = lines[lines.length - 1].replace(/\]\}$/, '').replace(/,$/, ''); lines[lines.length - 1] = last;
const text = lines.join('\n') + ',\n' + add.clips.map((c) => JSON.stringify(c)).join(',\n') + ']}\n'; JSON.parse(text);
fs.copyFileSync(path.join(tmp, 'oath.glb'), path.join(out, 'oath.glb')); fs.writeFileSync(idx, text); fs.rmSync(tmp, { recursive: true });
console.log('oath:', add.clips.length, '클립 ·', add.groups[0].bytes, 'B →', path.relative(root, out));
