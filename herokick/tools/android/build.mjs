// tools/android/build.mjs — 설치하는 안드로이드 앱(APK)을 만든다 (docs/ANDROID.md). node 와 JDK(java · javac · jar)와 인터넷만 있으면 된다.
//   node tools/android/build.mjs <나올 apk> --key <열쇠.p12> --pass <비밀번호가 든 파일> [--carry <저장 글>] [--code N --name X] [--cache <폴더>] [--debug]
// 저장소에 남는 것은 없다: 열쇠 · 비밀번호 · 담을 저장 · 나온 앱은 저장소 밖에 둔다 (안이면 멈춘다). 도구는 처음 한 번 받아 캐시(~/.cache/pungun-android)에 두고 SHA-256 을 확인한다.
// 차례: publish_tree(줄인 게임 파일) → index.html 에 host.js 와 담을 저장 → aapt2(자원 · 목록) → javac → d8 → Pack.java(묶기 · 서명 · 확인).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../..');
const MIN = 26, TARGET = 36, CODE = 1201, NAME = '12.0.1';      // 새 버전을 낼 때마다 CODE 를 올린다: 작으면 덮어 깔리지 않는다. 701 은 소유자에게 갔다
const MAVEN = 'https://dl.google.com/dl/android/maven2/com/android/tools/';
const TOOLS = {
  aapt2: {
    linux: ['aapt2-9.5.3-linux.jar', MAVEN + 'build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-linux.jar', 'fa1014cb1431622d292ef55ba870e75882ea19987bec541698b912f446a2d08f'],
    darwin: ['aapt2-9.5.3-osx.jar', MAVEN + 'build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-osx.jar', 'a43df4c45549e8a877a8d61b130ee255669eec8a36064f2fc8cd58206457f2a3'],
    win32: ['aapt2-9.5.3-windows.jar', MAVEN + 'build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-windows.jar', '0cca28660dd8f8ac75c28023c14e929392e6d094ddac1564945d6ceca8fc6df8'],
  }[process.platform],
  r8: ['r8-9.6.3.jar', MAVEN + 'r8/9.6.3/r8-9.6.3.jar', '1b6a1ae2e088c7821256c71e1e5df7b0d0b1e4ed397bede779bfe116754895ac'],
  apksig: ['apksig-9.5.3.jar', MAVEN + 'build/apksig/9.5.3/apksig-9.5.3.jar', '7ae2e5980c77d853e3513074ee7c822bbdcdcde1668889d17faa7fe8bc8aa821'],
  platform: ['platform-36_r02.zip', 'https://dl.google.com/android/repository/platform-36_r02.zip', '37607369a28c5b640b3a7998868d45898ebcb777565a0e85f9acf36f29631d2e'],
};

const die = (why) => { console.error(why); process.exit(1); };
const argv = process.argv.slice(2), opt = {}, rest = [];
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--debug') opt.debug = true; else if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else rest.push(argv[i]); }
const [target] = rest;
if (!target || !opt.key || !opt.pass || Object.keys(opt).some((k) => !['key', 'pass', 'carry', 'code', 'name', 'cache', 'debug'].includes(k) || opt[k] === undefined)) die('쓰는 법: node tools/android/build.mjs <나올 apk> --key <열쇠.p12> --pass <비밀번호가 든 파일> [--carry <저장 글>] [--code N --name X] [--cache <폴더>] [--debug]');
const out = path.resolve(target), inside = (p) => !path.relative(fs.realpathSync(ROOT), p).startsWith('..') && !path.isAbsolute(path.relative(fs.realpathSync(ROOT), p));
for (const [what, p] of [['나올 apk', out], ['열쇠', opt.key], ['비밀번호 파일', opt.pass], ['담을 저장', opt.carry]]) {
  if (!p) continue;
  if (what !== '나올 apk' && !fs.existsSync(p)) die(`${what}이(가) 없습니다: ${p}`);
  const real = path.join(fs.existsSync(path.dirname(path.resolve(p))) ? fs.realpathSync(path.dirname(path.resolve(p))) : path.dirname(path.resolve(p)), path.basename(p));
  if (inside(real) && !(what === '담을 저장' && real.includes(path.join('tools', 'career', 'saves')))) die(`${what}은(는) 저장소 밖에 두세요: 이 저장소는 공개입니다`);
}
const code = Number(opt.code || CODE), name = String(opt.name || NAME);
if (!Number.isInteger(code) || code < 1 || code > 2100000000 || !/^[\w.-]{1,20}$/.test(name)) die('--code 는 자연수, --name 은 7.1 같은 짧은 글입니다');
fs.mkdirSync(path.dirname(out), { recursive: true });

function run(cmd, args, o = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...o });
  const err = (r.stderr || '').split('\n').filter((l) => l.trim() && !l.startsWith('Picked up ')).join('\n');
  if (r.error || r.status !== 0) die(`실패: ${path.basename(cmd)} ${path.basename(args.find((a) => !a.startsWith('-')) || '')}\n${r.error ? r.error.message : ''}${err}\n${r.stdout || ''}`);
  if (err && o.loud !== false) console.error(err);
  return r.stdout || '';
}

// ── 도구 ──
const cache = path.resolve(opt.cache || path.join(os.homedir(), '.cache/pungun-android'));
if (inside(cache)) die('캐시는 저장소 밖에 두세요');
fs.mkdirSync(cache, { recursive: true });
const sha = (f) => { const h = crypto.createHash('sha256'); h.update(fs.readFileSync(f)); return h.digest('hex'); };
function tool(key) {
  if (!TOOLS[key]) die('이 컴퓨터에서 쓸 aapt2 가 없습니다: ' + process.platform);
  const [file, url, want] = TOOLS[key], at = path.join(cache, file);
  if (fs.existsSync(at) && sha(at) === want) return at;
  console.log(`받기 ${file}`);
  // 따로 띄운 node 가 받는다: 프록시가 필요한 곳에서는 환경 변수(HTTPS_PROXY)를 따른다
  run(process.execPath, ['--input-type=module', '-e', `import fs from 'node:fs'; const r = await fetch(${JSON.stringify(url)}); if (!r.ok) { console.error('HTTP ' + r.status); process.exit(1); } fs.writeFileSync(${JSON.stringify(at + '.part')}, Buffer.from(await r.arrayBuffer()));`], { env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } });
  const got = sha(at + '.part');
  if (got !== want) { fs.rmSync(at + '.part'); die(`${file} 의 SHA-256 이 다릅니다: ${got}`); }
  fs.renameSync(at + '.part', at);
  return at;
}
function unpack(key, inner, as) {
  const zip = tool(key), at = path.join(cache, `${path.basename(zip)}.d`, as);
  if (!fs.existsSync(at)) {
    const dir = path.dirname(at);
    fs.mkdirSync(dir, { recursive: true });
    run('jar', ['xf', zip, inner], { cwd: dir });
    if (path.join(dir, inner) !== at) fs.renameSync(path.join(dir, inner), at);
    fs.chmodSync(at, 0o755);
  }
  return at;
}
const exe = process.platform === 'win32' ? 'aapt2.exe' : 'aapt2';
const aapt2 = unpack('aapt2', exe, exe), android = unpack('platform', 'android-36/android.jar', 'android.jar'), r8 = tool('r8'), apksig = tool('apksig');

// ── 만들기 ──
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pungun-apk-')), at = (...p) => path.join(tmp, ...p);
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
console.log(run(process.execPath, [path.join(ROOT, 'tools/publish_tree.mjs'), at('www')]).trim().split('\n').pop());

let codes = [];
if (opt.carry) {
  codes = fs.readFileSync(opt.carry, 'utf8').split(/\s+/).filter((w) => w.startsWith('HK1.career.'));
  if (!codes.length || !codes.every((c) => /^HK1\.career\.[123]\.[A-Za-z0-9_-]+\.[0-9a-f]{8}$/.test(c))) die('담을 저장을 읽을 수 없습니다: HK1.career. 으로 시작하는 코드가 든 글이어야 합니다');
}
const index = at('www', 'index.html'), first = '  <link rel="stylesheet"', page = fs.readFileSync(index, 'utf8').replace(/^.*<meta name="[a-z]+:search".*\n/m, '');
if (!page.includes(first)) die('index.html 의 모양이 달라졌습니다: host.js 를 넣을 자리가 없습니다');
const host = fs.readFileSync(path.join(HERE, 'host.js'), 'utf8').replace(/^\/\/.*\n/gm, '');
fs.writeFileSync(index, page.replace(first, () => `  <meta http-equiv="Content-Security-Policy" content="default-src 'self' blob: data: 'unsafe-inline'; object-src 'none'; frame-src 'none'; form-action 'none'">
  <script>
${host}  </script>
${codes.length ? `  <script>globalThis.HK_CARRY = ${JSON.stringify(codes)};</script>\n` : ''}${first}`));

run(aapt2, ['compile', '--dir', path.join(HERE, 'res'), '-o', at('res.zip')]);
run(aapt2, ['link', '-o', at('link.apk'), '-I', android, '--manifest', path.join(HERE, 'AndroidManifest.xml'), '--java', at('gen'), '--auto-add-overlay', '--min-sdk-version', String(MIN), '--target-sdk-version', String(TARGET),
  '--version-code', String(code), '--version-name', name, '--no-xml-namespaces', ...(opt.debug ? ['--debug-mode'] : []), at('res.zip')]);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
fs.mkdirSync(at('cls')); fs.mkdirSync(at('dex'));
run('javac', ['-encoding', 'UTF-8', '--release', '11', '-g:source,lines', '-Xlint:-options', '-nowarn', '-cp', android, '-d', at('cls'), ...walk(at('gen')), ...walk(path.join(HERE, 'java')).filter((f) => f.endsWith('.java'))], { loud: false });
run('java', ['-cp', r8, 'com.android.tools.r8.D8', opt.debug ? '--debug' : '--release', '--min-api', String(MIN), '--lib', android, '--output', at('dex'), ...walk(at('cls'))]);
console.log(run('java', ['-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-cp', apksig, path.join(HERE, 'Pack.java'), at('link.apk'), at('dex', 'classes.dex'), at('www'), out, opt.key, opt.pass, String(MIN)]).trim());
console.log(`${path.basename(out)}  ${(fs.statSync(out).size / 1e6).toFixed(2)} MB  판 ${name} (${code})${codes.length ? `  담은 저장 ${codes.length}개` : ''}${opt.debug ? '  시험용(debuggable)' : ''}\nsha256 ${sha(out)}`);
