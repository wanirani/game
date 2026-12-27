#!/usr/bin/env node
// tools/pipeline/brush_font.mjs — 붓글씨 글꼴을 게임에 필요한 글자만 남겨 assets/fonts/brush.woff2 로 만든다 (FABLE_PLAN 5.1 의 10번).
// 글자 목록은 그때그때 데이터에서 모은다: roster.json(영웅 · 팀 · 필살기 · 궁극기 이름과 대사), src/ui/text.js(외침 · 의성어 · 컷인),
// 도전 모드의 기술(src/data/abilities.js)과 공용 필살기의 이름(src/data/playerdef.js), fx · 컷인 코드 안의 한글 글자, 숫자 · 라틴 · 문장부호, 자주 쓰는 한글 200자. 그래서 이름이 바뀌어도 다시 돌리기만 하면 된다.
// 사용법은 --help.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HELP = `brush_font.mjs — 붓글씨 글꼴 부분 집합 만들기 (woff2)

  node tools/pipeline/brush_font.mjs --pkg east-sea-dokdo            @fontsource/<이름> 을 npm pack 으로 받아(임시 폴더) 만든다
  node tools/pipeline/brush_font.mjs --src <글꼴.woff2|ttf|otf> --license <LICENSE>   가진 파일로 만든다
  node tools/pipeline/brush_font.mjs --text                          모은 글자만 찍는다 (글꼴 없이)

  --pkg <이름>[@판]    @fontsource 패키지 (예: east-sea-dokdo, nanum-brush-script, dokdo). 기본 판 5.3.1
  --src <파일>         원본 글꼴 (한글 전체가 든 파일: @fontsource 의 files/<이름>-korean-400-normal.woff2)
  --license <파일>     원본의 OFL 라이선스 (--pkg 면 패키지의 LICENSE)
  --family <이름>      라이선스 파일 이름에 쓸 글꼴 이름 (기본: --pkg 이름, 또는 --src 파일 이름 앞부분)
  --out <파일>         기본 assets/fonts/brush.woff2. 라이선스는 같은 폴더의 LICENSE-<family>.txt (이 폴더의 이름 짓기)
  --python <경로>      fontTools + brotli 가 깔린 python (기본: $HK_FT_PYTHON, 없으면 python3)
  --work <폴더>        내려받기 · 임시 파일 자리 (기본: OS 임시 폴더 아래 hk-brush)
  --max-kb <수>        크기 한도 (기본 100)
  --extra <글자>       더 넣을 글자
  --no-common          자주 쓰는 한글 200자를 넣지 않는다
  --allow-missing      원본에 없는 글자가 있어도 만든다 (없는 글자는 시스템 글꼴로 넘어간다)
  --dry                글자 수 · 빠진 글자만 보고 파일은 쓰지 않는다

fontTools 가 없으면 (프로젝트에 넣지 말고) 임시 venv 에:
  python3 -m venv /tmp/hk-ftvenv && /tmp/hk-ftvenv/bin/pip install fonttools brotli
  node tools/pipeline/brush_font.mjs --pkg east-sea-dokdo --python /tmp/hk-ftvenv/bin/python`;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(0); }
const val = (k, d = null) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const has = (k) => args.includes(k);
const rel = (p) => path.relative(ROOT, p) || '.';

// 자주 쓰는 한글 음절 200자 (빈도순) — 데이터에 없는 짧은 말을 나중에 넣어도 대개 글꼴 안에 있게
export const COMMON_200 = '이다는의에하고을가지기사서로리도를대자한어아일국정나시인수해적으보부들그주전상내제장화것여소생성거구원동경우만게비개무연니문공오관회위신했면저실방마과와요중미진말조학세되있없같때년월날라러려며모물민바발번법변별병본분불빠산살새선설속손송순스습승식심안않알야약양언업영예외용운울유육음응임입잘작잡재점접좋죠준증직집짜차참처천청체초최추출충치친큰타태터토통특파판편평포표품프피필할함합항행향허현형호확환활';
const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const PUNCT = ' !"#%&\'()*+,-./:;<=>?[]~\u00B7\u2026\u2014\u2013\u2018\u2019\u201C\u201D\u00D7';   // · … — – ‘ ’ “ ” ×

/** 글자 모으기 → { chars: Set, by: { 출처: Set } } */
export async function collectText({ common = true, extra = '' } = {}) {
  const by = {};
  const add = (k, s) => { const set = (by[k] ??= new Set()); for (const c of String(s ?? '')) if (c !== '\n' && c !== '\r' && c !== '\t') set.add(c); };
  const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8'));
  for (const h of roster.heroes) { add('영웅 이름', h.name); add('영웅 칭호', h.title); }
  for (const t of roster.teams) { add('팀 이름', t.name); add('팀 구호', t.motto); }
  for (const s of roster.specials) {
    add(s.kind === 'ultimate' ? '궁극기 이름' : '필살기 이름', s.name);
    add('필살기 대사', s.quote);
  }
  for (const s of roster.summons || []) add('소환물 이름', s.name);
  // 도전 모드: 기술 12개의 붓글씨(gfx/fx/abilityfx.js). 표의 모양이 바뀌면 여기서 알아차리게 빈 것은 잘못으로 친다
  const { ABILITIES } = await import(pathToFileURL(path.join(ROOT, 'src/data/abilities.js')).href);
  for (const a of ABILITIES) { if (!a.word) throw new Error('abilities.js: 글자가 없는 기술 ' + a.id); add('기술의 글자', a.word); }
  const D = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  await D.loadData();
  const { listCommonSpecials, commonSpecial } = await import(pathToFileURL(path.join(ROOT, 'src/data/playerdef.js')).href);
  // 첫 필살기(레벨 5)와 뒤 리그의 상대가 쓰는 공용 필살기: 이름이 컷인에 붓글씨로 찍힌다
  for (const id of listCommonSpecials()) add('공용 필살기 이름', commonSpecial(id).name);
  // text.js: 외침(banner) · 의성어(ono) · 컷인(cutin) · 연타(combo/mash) — 붓글씨로 쓸 만한 열쇠들
  try {
    const { TEXT } = await import(pathToFileURL(path.join(ROOT, 'src/ui/text.js')).href);
    for (const [k, v] of Object.entries(TEXT)) {
      // title.name · title.sub: 타이틀 로고와 낙관(src/ui/intro.js)이 붓글씨로 쓴다 — 빠지면 '축' 이 시스템 글꼴로 나온다
      if (/^(banner|ono|cutin|combo|grade)\./.test(k) || /(^|\.)mash$/.test(k) || /^title\.(name|sub)$/.test(k)) add('text.js', String(v).replace(/\{[a-zA-Z0-9_]+\}/g, ''));
    }
  } catch (e) {
    console.log(`주의: src/ui/text.js 를 들여오지 못함 (${e.message}) — 글자를 정규식으로 긁는다`);
    const src = fs.readFileSync(path.join(ROOT, 'src/ui/text.js'), 'utf8');
    for (const m of src.matchAll(/'((?:banner|ono|cutin|combo|grade)\.[^']*|[a-z]+\.mash|title\.(?:name|sub))'\s*:\s*'([^']*)'/g)) add('text.js', m[2].replace(/\{[a-zA-Z0-9_]+\}/g, ''));
  }
  // fx · 컷인 · 경기 화면 코드 안에 바로 적힌 한글 (지금은 거의 없지만 나중에 생겨도 잡히게)
  const scan = [];
  const fxDir = path.join(ROOT, 'src/gfx/fx');
  if (fs.existsSync(fxDir)) for (const f of fs.readdirSync(fxDir)) if (f.endsWith('.js')) scan.push(path.join(fxDir, f));
  for (const f of ['src/ui/cutin.js', 'src/ui/hud.js']) if (fs.existsSync(path.join(ROOT, f))) scan.push(path.join(ROOT, f));
  for (const f of scan) {
    const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');   // 주석 빼기
    for (const m of src.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*[가-힣](?:(?!\1)[^\\\n]|\\.)*)\1/g)) add('fx · 컷인 코드', m[2]);
  }
  add('숫자', DIGITS); add('라틴', LATIN); add('문장부호', PUNCT);
  if (common) add('자주 쓰는 한글 200', COMMON_200);
  if (extra) add('--extra', extra);
  const chars = new Set();
  for (const s of Object.values(by)) for (const c of s) chars.add(c);
  return { chars, by };
}

function findPython() {
  const cands = [val('--python'), process.env.HK_FT_PYTHON, 'python3'].filter(Boolean);
  for (const py of cands) {
    const r = spawnSync(py, ['-I', '-c', 'import fontTools, brotli; print(fontTools.version)'], { encoding: 'utf8' });
    if (r.status === 0) return { py, version: r.stdout.trim() };
  }
  return null;
}

const PY_CMAP = `import sys, json
from fontTools.ttLib import TTFont
f = TTFont(sys.argv[1])
cm = f.getBestCmap()
name = f['name']
print(json.dumps({'cmap': sorted(cm.keys()), 'glyphs': len(f.getGlyphOrder()), 'family': name.getDebugName(1), 'full': name.getDebugName(4), 'version': name.getDebugName(5), 'copyright': name.getDebugName(0), 'license': name.getDebugName(13), 'upem': f['head'].unitsPerEm}))`;
function fontInfo(py, file) {
  const out = execFileSync(py, ['-I', '-c', PY_CMAP, file], { encoding: 'utf8', maxBuffer: 64 << 20 });
  return JSON.parse(out);
}

function fetchPkg(spec, work) {
  const [name, ver = '5.3.1'] = spec.replace(/^@fontsource\//, '').split('@');
  if (!/^[a-z0-9-]+$/.test(name) || !/^[0-9][0-9a-z.-]*$/.test(ver)) throw new Error('패키지 이름 · 판이 이상함: ' + spec);
  const dir = path.join(work, `${name}-${ver}`);
  const pkgDir = path.join(dir, 'package');
  if (!fs.existsSync(path.join(pkgDir, 'package.json'))) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`내려받기: @fontsource/${name}@${ver} → ${dir}`);
    const r = spawnSync('npm', ['pack', `@fontsource/${name}@${ver}`, '--silent', '--pack-destination', dir], { cwd: dir, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('npm pack 실패: ' + (r.stderr || r.stdout));
    const tgz = fs.readdirSync(dir).find((f) => f.endsWith('.tgz'));
    if (!tgz) throw new Error('npm pack 이 tgz 를 만들지 않음');
    execFileSync('tar', ['-xzf', path.join(dir, tgz), '-C', dir]);
  }
  const files = path.join(pkgDir, 'files');
  const src = path.join(files, `${name}-korean-400-normal.woff2`);
  if (!fs.existsSync(src)) throw new Error(`${rel(src)} 이 없음 — 한글 전체 파일이 든 @fontsource 패키지가 아니다`);
  return { src, license: path.join(pkgDir, 'LICENSE'), family: name, pkg: `@fontsource/${name}@${ver}` };
}

const hex = (c) => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');

async function main() {
  const { chars, by } = await collectText({ common: !has('--no-common'), extra: val('--extra', '') });
  const hangul = [...chars].filter((c) => c >= '가' && c <= '힣');
  console.log(`글자 ${chars.size}개 (한글 음절 ${hangul.length})`);
  for (const [k, s] of Object.entries(by)) console.log(`  ${k.padEnd(14)} ${String(s.size).padStart(4)}`);
  if (has('--text')) { console.log([...chars].sort().join('')); return 0; }

  const work = path.resolve(val('--work', path.join(os.tmpdir(), 'hk-brush')));
  fs.mkdirSync(work, { recursive: true });
  let src = val('--src'), license = val('--license'), family = val('--family'), pkg = null;
  if (val('--pkg')) {
    const p = fetchPkg(val('--pkg'), work);
    src = src || p.src; license = license || p.license; family = family || p.family; pkg = p.pkg;
  }
  if (!src) { console.log('--pkg 또는 --src 가 필요하다 (--help)'); return 2; }
  src = path.resolve(src);
  family = family || path.basename(src).replace(/-korean-400-normal\.woff2$|\.(woff2?|ttf|otf)$/g, '');
  if (!/^[a-z0-9-]+$/.test(family)) { console.log(`--family '${family}' 는 영문 소문자 · 숫자 · - 만`); return 2; }

  const ft = findPython();
  if (!ft) { console.log('fontTools + brotli 가 든 python 을 찾지 못함. --help 의 임시 venv 안내를 본다.'); return 2; }
  console.log(`fontTools ${ft.version} (${ft.py})`);

  const info = fontInfo(ft.py, src);
  console.log(`원본: ${rel(src)}  ${(fs.statSync(src).size / 1024).toFixed(0)} KB · ${info.family} ${info.version || ''} · 글리프 ${info.glyphs} · 한글 ${info.cmap.filter((c) => c >= 0xac00 && c <= 0xd7a3).length}`);
  const have = new Set(info.cmap);
  const missing = [...chars].filter((c) => c !== ' ' && !have.has(c.codePointAt(0)));
  // 문장부호 · 라틴 · 자주 쓰는 200자 쪽은 없어도 된다. 데이터 · text.js 쪽이 빠지면 실패.
  // 다만 가운뎃점 · 말줄임 · 긴 줄표는 화면에 넣기 전에 src/ui/hud.js 의 cleanText 가 ', ' · '...' · '-' 로 바꾸므로 없어도 된다
  const OPT_GROUPS = ['문장부호', '자주 쓰는 한글 200', '라틴'];
  const CLEANED = new Set(['\u00B7', '\u2026', '\u2014']);
  const missReq = missing.filter((c) => !CLEANED.has(c) && Object.entries(by).some(([k, s]) => !OPT_GROUPS.includes(k) && s.has(c)));
  const missOpt = missing.filter((c) => !missReq.includes(c));
  if (missOpt.length) console.log(`원본에 없는 글자 (없어도 됨): ${missOpt.map((c) => `${c}(${hex(c)})`).join(' ')}`);
  if (missReq.length) {
    const where = missReq.map((c) => `${c}(${hex(c)}: ${Object.entries(by).filter(([, s]) => s.has(c)).map(([k]) => k).join(', ')})`);
    console.log(`${has('--allow-missing') ? '주의' : 'FAIL'}: 데이터에 쓰인 글자가 원본에 없음: ${where.join(' ')}`);
    if (!has('--allow-missing')) return 1;
  }
  if (has('--dry')) return 0;

  const out = path.resolve(val('--out', path.join(ROOT, 'assets/fonts/brush.woff2')));
  const textFile = path.join(work, 'brush_text.txt');
  fs.writeFileSync(textFile, [...chars].join(''), 'utf8');
  const sub = [
    '-I', '-m', 'fontTools.subset', src,
    `--text-file=${textFile}`, `--output-file=${out}`, '--flavor=woff2',
    '--layout-features=kern,liga,calt,locl,ccmp', '--no-hinting', '--desubroutinize',
    '--name-IDs=*', '--name-legacy', '--name-languages=*', '--notdef-outline', '--drop-tables+=DSIG',
  ];
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(ft.py, sub, { stdio: ['ignore', 'inherit', 'inherit'] });
  const size = fs.statSync(out).size;
  const outInfo = fontInfo(ft.py, out);
  const outHave = new Set(outInfo.cmap);
  const lost = [...chars].filter((c) => c !== ' ' && have.has(c.codePointAt(0)) && !outHave.has(c.codePointAt(0)));
  console.log(`만듦: ${rel(out)}  ${(size / 1024).toFixed(1)} KB · 글리프 ${outInfo.glyphs} · 글자 ${outInfo.cmap.length}`);
  let fail = 0;
  if (lost.length) { console.log(`FAIL: 부분 집합에서 빠진 글자: ${lost.join('')}`); fail++; }
  const maxKb = +val('--max-kb', 100);
  if (size > maxKb * 1024) { console.log(`FAIL: ${(size / 1024).toFixed(1)} KB > ${maxKb} KB (--no-common 이나 더 가벼운 글꼴)`); fail++; }

  // 라이선스: 이 폴더는 LICENSE-<family>.txt 로 이름 짓는다 (LICENSE-wanted-sans.txt 처럼)
  if (license && fs.existsSync(license)) {
    const lic = fs.readFileSync(license, 'utf8');
    if (!/SIL OPEN FONT LICENSE/i.test(lic)) { console.log('FAIL: 라이선스가 SIL OFL 이 아님 — 쓰지 않는다'); fail++; }
    const rfn = (lic.split(/-{10,}/)[0].match(/Reserved Font Name[s]?\s*["“]?([^"”\n]+)/i) || [])[1];
    if (rfn) console.log(`주의: 예약 글꼴 이름(Reserved Font Name) "${rfn.trim()}" — 부분 집합은 수정본이라 그 이름을 글꼴 이름으로 내세우지 않는다`);
    const head = [
      `assets/fonts/${path.basename(out)} 는 아래 글꼴의 부분 집합(게임에 쓰는 글자만 남김)이다. 글리프는 고치지 않았다.`,
      `원본: ${pkg ? pkg + ' (' + path.basename(src) + ')' : path.basename(src)} · ${info.family || ''} ${info.version || ''}`.trim(),
      `만든 도구: tools/pipeline/brush_font.mjs (fontTools ${ft.version} subset, woff2)`,
      '',
      '',
    ].join('\n');
    const licOut = path.join(path.dirname(out), `LICENSE-${family}.txt`);
    fs.writeFileSync(licOut, head + lic.replace(/\r\n/g, '\n'));
    console.log(`라이선스: ${rel(licOut)}`);
  } else {
    console.log('FAIL: 라이선스 파일이 없음 (--license) — OFL 글꼴은 라이선스를 같이 둔다'); fail++;
  }
  return fail ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (e) => { console.error(e.stack || String(e)); process.exit(1); });
}
