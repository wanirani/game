#!/usr/bin/env node
// tools/onefile.mjs — 게임 전체를 HTML 파일 하나로 묶는다. 서버도 인터넷도 없이 브라우저로 바로 연다.
// node tools/onefile.mjs <게임 폴더> <나올 파일.html> [--carry <저장하기로 받은 저장 파일, 또는 글자 코드가 한 줄에 하나씩 든 파일>]
//   --carry: 저장을 담아 준다. 처음 열 때 도전 모드의 선수가 빈 칸에 들어간다. 기록과 설정은 담지 않는다 (src/core/store_carry.js). 그 사람의 저장이 파일에 들어가니 본인에게만 준다
// 게임 코드는 고치지 않는다: 모듈의 상대 경로만 이름으로 바꿔 import map 으로 잇고, 그림 · 소리 · 모델은 처음 쓸 때 풀어 blob 주소로 준다
// (assets/manifest.json 의 urls 자리 — src/core/assets.js).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const args = process.argv.slice(2), ci = args.indexOf('--carry');
const codes = ci < 0 ? [] : fs.readFileSync(args.splice(ci, 2)[1], 'utf8').split(/\s+/).filter((x) => x.startsWith('HK1.career.'));
const [root, out] = args;
if (!root || !out) { console.error('node tools/onefile.mjs <게임 폴더> <나올 파일.html>'); process.exit(2); }
const R = (p) => path.join(root, p);
const text = (p) => fs.readFileSync(R(p), 'utf8');
const must = (ok, msg) => { if (!ok) { console.error('실패:', msg); process.exit(1); } };

const html = text('index.html');
const imap = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
const bare = (s) => {
  if (imap[s]) return path.posix.normalize(imap[s]);
  for (const k of Object.keys(imap)) if (k.endsWith('/') && s.startsWith(k)) return path.posix.normalize(imap[k] + s.slice(k.length));
  return null;
};

// 1. main.js 에서 닿는 모듈을 모두 모은다. 따옴표 안의 './x.js' 는 정적 · 동적 · 목록(boot.js SLOTS) 어느 것이든 이름으로 바꾼다
const mods = new Map(), queue = ['src/main.js'];
while (queue.length) {
  const p = queue.pop();
  if (mods.has(p)) continue;
  const dir = path.posix.dirname(p);
  let raw = text(p);
  if (p === 'src/core/scenes.js') {                             // 장면 이름은 달릴 때 정해진다: 놀이에 쓰는 셋을 넣고 이름으로 잇는다
    const n = raw.length; raw = raw.replaceAll("import('../scenes/' + id", "import('hk/src/scenes/' + id");
    must(raw.length !== n, 'scenes.js 의 import 모양이 바뀜');
    for (const id of ['boot', 'menu', 'match']) queue.push(`src/scenes/${id}.js`);
  }
  const code = raw.replace(/(['"])(\.{1,2}\/[^'"\n]*?\.js)\1/g, (m, q, s) => {
    const t = path.posix.normalize(path.posix.join(dir, s));
    if (!fs.existsSync(R(t))) return m;
    queue.push(t);
    return q + 'hk/' + t + q;
  }).replace(/((?:from|import)\s*\(?\s*)(['"])(three(?:\/[^'"\n]*)?)\2/g, (m, a, q, s) => {
    const t = bare(s);
    if (!t || !fs.existsSync(R(t))) return m;
    queue.push(t);
    return a + q + 'hk/' + t + q;
  });
  // 자기 주소를 쓰는 곳은 data/index.js 의 roster.json 하나다: 가짜 주소를 주고, 아래의 fetch 가 그 이름을 알아본다
  mods.set(p, code.replace(/import\.meta\.url/g, () => `'https://onefile.invalid/${p}'`));
}
for (const [p, code] of mods) must(!/import\.meta/.test(code.replace(/\/\/.*$/gm, '')), 'import.meta: ' + p);

// 2. 스타일시트: 글꼴 주소는 열 때 바꾼다
const css = fs.readdirSync(R('css')).filter((f) => f.endsWith('.css')).map((f) => 'css/' + f);
const manifest = JSON.parse(text('assets/manifest.json'));
const files = Object.keys(manifest.files);
for (const f of files) must(fs.existsSync(R('assets/' + f)), '없는 파일: ' + f);
const MIME = { webp: 'image/webp', mp3: 'audio/mpeg', mp4: 'video/mp4', glb: 'model/gltf-binary', json: 'application/json', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', txt: 'text/plain' };
for (const f of files) must(MIME[f.split('.').pop()], '모르는 종류: ' + f);

// 줄어드는 것(글 · 모델)은 gzip 으로 줄여 넣는다. 푸는 일은 비동기라서 모델은 fetch 를 지날 때, 글은 시작할 때 푼다
const ZIP = /\.(js|css|json|txt|glb)$|^manifest$/;
const pack = (id, buf) => {
  const z = ZIP.test(id), b = z ? zlib.gzipSync(buf, { level: 9 }) : Buffer.from(buf);
  return `<script type="text/plain" data-hk-file="${id}"${z ? ' data-z="1"' : ''}>${b.toString('base64')}</script>\n`;
};

const loader = `
(async () => {
  const MIME = ${JSON.stringify(MIME)}, MODS = ${JSON.stringify([...mods.keys()])};
  const els = new Map(), blobs = new Map();
  for (const s of document.querySelectorAll('script[data-hk-file]')) els.set(s.dataset.hkFile, s);
  function bytes(id) {
    const el = els.get(id); if (!el) return null;
    const bin = atob(el.textContent), n = bin.length, u = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) u[i] = bin.charCodeAt(i);
    return u;
  }
  async function open(id) {                                     // gzip 을 푼 내용 (한 번 쓰고 글에서 지운다)
    const el = els.get(id), b = bytes(id); if (!b) return null;
    el.remove(); els.delete(id);
    return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  const dec = new TextDecoder(), T = new Map();
  await Promise.all([...els.keys()].filter((k) => !k.startsWith('assets/')).map(async (k) => { T.set(k, dec.decode(await open(k))); }));
  const str = (id) => T.get(id);
  function url(id, type, body) {
    if (!blobs.has(id)) {
      blobs.set(id, URL.createObjectURL(new Blob([body === undefined ? bytes(id) : body], { type })));
      const el = els.get(id); if (el) { el.remove(); els.delete(id); }      // 푼 것은 글에서 지워 메모리를 돌려준다
    }
    return blobs.get(id);
  }
  const files = JSON.parse(str('manifest')), urls = {};
  const zipped = (p) => /\\.(json|txt|glb)$/.test(p), boxes = new Map();
  for (const p of Object.keys(files)) if (!zipped(p)) Object.defineProperty(urls, p, { enumerable: true, get: () => url('assets/' + p, MIME[p.split('.').pop()]) });
  const roster = str('src/data/roster.json');

  const realFetch = window.fetch.bind(window);
  window.fetch = (u, o) => {
    const s = String((u && u.url) || u);
    if (/(^|\\/)assets\\/manifest\\.json$/.test(s)) return Promise.resolve({ ok: true, status: 200, json: async () => ({ v: ${manifest.v}, files, urls }) });
    if (/(^|\\/)src\\/data\\/roster\\.json$/.test(s)) return Promise.resolve(new Response(roster, { headers: { 'content-type': 'application/json' } }));
    const m = s.match(/(?:^|\\/)assets\\/(.+)$/);
    if (m && files[m[1]] !== undefined && zipped(m[1])) {
      const p = m[1];
      if (!boxes.has(p)) boxes.set(p, open('assets/' + p).then((b) => new Blob([b], { type: MIME[p.split('.').pop()] })));
      return boxes.get(p).then((b) => new Response(b));
    }
    if (m && files[m[1]] !== undefined) return realFetch(urls[m[1]], o);
    return realFetch(u, o);
  };

  // css/x.css 를 거는 link 는 그 자리에서 blob 주소로 바꾼다. getAttribute('href') 는 원래 이름을 돌려준다 (core/sheets.js 의 차례 판정)
  const sheet = (p) => url(p, 'text/css', str(p).replace(/url\\((['"]?)\\.\\.\\/assets\\/([^'")]+)\\1\\)/g, (m, q, f) => 'url("' + urls[f] + '")'));
  const names = new WeakMap(), proto = HTMLLinkElement.prototype;
  const href = Object.getOwnPropertyDescriptor(proto, 'href');
  const getAttr = proto.getAttribute;
  Object.defineProperty(proto, 'href', { configurable: true, enumerable: true,
    get() { return href.get.call(this); },
    set(v) { const p = String(v); if (T.has(p)) { names.set(this, p); href.set.call(this, blobs.get(p) || sheet(p)); } else href.set.call(this, v); } });
  proto.getAttribute = function (k) { return k === 'href' && names.has(this) ? names.get(this) : getAttr.call(this, k); };
  for (const p of ${JSON.stringify([...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]))}) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = p; document.head.append(l);
  }

  const imports = {};
  for (const p of MODS) imports['hk/' + p] = url(p, 'text/javascript', str(p));
  const im = document.createElement('script'); im.type = 'importmap'; im.textContent = JSON.stringify({ imports }); document.head.append(im);
  const go = document.createElement('script'); go.type = 'module'; go.textContent = "import 'hk/src/main.js';";
  document.body.append(go);
  const wait = document.getElementById('hk-onefile'); if (wait) wait.remove();
})().catch((err) => {
  const wait = document.getElementById('hk-onefile');
  if (wait) wait.textContent = '이 앱에서는 게임을 열지 못했습니다. 파일을 크롬 브라우저로 열어 주세요. (' + (err && err.message ? err.message : err) + ')';
});
`;
must(!/<\/script/i.test(loader), 'loader 안의 </script');

const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/\s*<link rel="stylesheet"[^>]*>/g, '').replace(/\s*<script[\s\S]*?<\/script>/g, '');
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const fd = fs.openSync(out, 'w');
const w = (s) => fs.writeSync(fd, s);
w(`<!doctype html>\n<html lang="ko" data-hk="loading">\n<head>${head}</head>\n<body>${body}`);
w('<div id="hk-onefile" style="position:fixed;inset:0;z-index:99;display:grid;place-content:center;background:#0b0d12;color:#fff;font:600 18px/1.5 sans-serif;text-align:center;padding:24px"><div>풍운축구를 여는 중입니다.<br><small style="font-weight:400;opacity:.75">30초가 지나도 그대로이면 이 파일을 크롬 브라우저로 열어 주세요.</small></div><noscript>이 앱에서는 게임을 열 수 없습니다. 파일을 크롬 브라우저로 열어 주세요.</noscript></div>\n');
for (const [p, code] of mods) w(pack(p, code));
for (const p of css) w(pack(p, text(p)));
w(pack('src/data/roster.json', text('src/data/roster.json')));
w(pack('manifest', JSON.stringify(manifest.files)));
for (const f of files) w(pack('assets/' + f, fs.readFileSync(R('assets/' + f))));
must(ci < 0 || codes.length, '--carry 파일에 저장 코드가 없다');
for (const c of codes) must(/^HK1\.career\.[123]\.[A-Za-z0-9_-]+\.[0-9a-f]{8}$/.test(c), '저장 코드의 모양');
if (codes.length) w(`<script>globalThis.HK_CARRY = ${JSON.stringify(codes)};</script>\n`);
w(`<script>${text('src/core/bootguard.js')}</script>\n<script>${loader}</script>\n</body>\n</html>\n`);
fs.closeSync(fd);
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`모듈 ${mods.size} · 스타일 ${css.length} · 에셋 ${files.length} → ${out} ${mb(fs.statSync(out).size)}`);
