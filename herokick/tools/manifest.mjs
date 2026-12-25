#!/usr/bin/env node
// tools/manifest.mjs — assets/manifest.json 만들기 (ARCHITECTURE 13.1절 · 16.4절).
//   export async function buildManifest(assetsDir)  → { v: 1, files: { '<assets/ 아래 상대 경로>': bytes } }  열쇠는 사전순, manifest.json 자신은 뺀다
//   node tools/manifest.mjs                → herokick/assets/manifest.json 을 쓴다 (정적 호스팅에 올리기 전에 한 번)
//   node tools/manifest.mjs --out <파일>   → 다른 곳에 쓴다 · --stdout → 표준 출력으로만
// 점으로 시작하는 파일 · 폴더(.DS_Store, .git …)와 폴더를 가리키는 심볼릭 링크는 넣지 않는다.

import { readdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ASSETS_DIR = path.join(HERE, '..', 'assets');

async function walk(dir, rel, files) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return;
    throw e;
  }
  for (const ent of entries) {
    if (ent.name.startsWith('.')) continue;
    const abs = path.join(dir, ent.name);
    const key = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) { await walk(abs, key, files); continue; }
    let st;
    try { st = await stat(abs); } catch { continue; }       // 끊어진 링크
    if (st.isFile()) files.push([key, st.size]);
  }
}

/** assetsDir(기본 herokick/assets) 를 훑은 목록. 폴더가 없으면 빈 목록. */
export async function buildManifest(assetsDir = DEFAULT_ASSETS_DIR) {
  const found = [];
  await walk(path.resolve(assetsDir), '', found);
  found.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const files = {};
  for (const [key, size] of found) if (key !== 'manifest.json') files[key] = size;
  return { v: 1, files };
}

function parseArgs(argv) {
  const opts = { dir: DEFAULT_ASSETS_DIR, out: null, stdout: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--stdout') opts.stdout = true;
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--dir') opts.dir = argv[++i];
    else throw new Error(`모르는 인자: ${a}  (쓰는 법: node tools/manifest.mjs [--dir <assets>] [--out <파일> | --stdout])`);
  }
  if (!opts.out) opts.out = path.join(opts.dir, 'manifest.json');
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const manifest = await buildManifest(opts.dir);
  const text = JSON.stringify(manifest, null, 1) + '\n';
  if (opts.stdout) { process.stdout.write(text); return; }
  await writeFile(opts.out + '.tmp', text); await rename(opts.out + '.tmp', opts.out);      // 다른 사본과 한 몸(하드 링크)일 수 있으니 그 자리에 쓰지 않는다
  const total = Object.values(manifest.files).reduce((a, b) => a + b, 0);
  const shown = path.relative(process.cwd(), opts.out);
  process.stdout.write(`${shown && !shown.startsWith('..') ? shown : opts.out}: 파일 ${Object.keys(manifest.files).length}개, ${(total / 1048576).toFixed(2)} MB\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { process.stderr.write(`manifest: ${e.message}\n`); process.exit(1); });
}
