#!/usr/bin/env node
// tools/check.mjs — 정적 검사 (ARCHITECTURE 16.7절 · 18.4절 · 20.13절 · 20.14절).
//   node tools/check.mjs [--require M0|M1|M2|M3|M4|M5] [--json <파일>] [--pack 가|나|다|라|마|바|재|0]
//     --pack   시험판 11 을 만드는 동안에만 쓴다: 다른 묶음의 파일(tools/owners.mjs, GROW_SPEC 13.3)에서 난 FAIL 을 INFO 로 낮춘다. 0 은 합치는 사람과 묶음 모두의 것을. 합친 나무는 --pack 없이 초록이어야 한다
// 파일을 읽기만 하고 고치지 않는다. 바깥 패키지 없이 돈다: 주석 · 문자열 · 템플릿 글자를 걷어 낸 사본에서 토큰을 찾고,
// import … from '…' · export … from '…' · import('…') 를 뽑아 상대 경로를 푼다.
// 보는 곳은 index.html · css/** · src/** 이고 vendor/** · assets/** 는 json · size · choreo 규칙에서만 본다.
// 출력은 한 줄에 하나: "FAIL layer  src/gfx/fx/feel.js:3  '../../ui/text.js' 를 들여옴 — gfx 는 ui 를 들여오지 않는다 (2.2절)".
// 등급: FAIL(종료 코드 1) · WARN · INFO · MISS(아직 없는 파일 — --require 를 주면 FAIL 로 센다).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ownerFaults, packOf } from './owners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const RULES = ['layer', 'dynamic-import', 'sim-pure', 'sim-order', 'ext-url', 'csp', 'html', 'console', 'exports',
  'node-load', 'names', 'text', 'size', 'render-ro', 'json', 'choreo', 'resolve', 'app', 'wording', 'glyph', 'career', 'owner', 'check'];
const LEVELS = ['FAIL', 'WARN', 'MISS', 'INFO'];
const MILESTONES = ['M0', 'M1', 'M2', 'M3', 'M4', 'M5'];
const PACKS = ['가', '나', '다', '라', '마', '바', '재', '0'];

// ── 작은 도구 ─────────────────────────────────────────────────────────────────

const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');
const abs = (r) => path.join(ROOT, ...r.split('/'));
const exists = (r) => { try { return fs.statSync(abs(r)).isFile(); } catch { return false; } };
const readText = (r) => fs.readFileSync(abs(r), 'utf8');

function walkFiles(dirRel, out = []) {
  let ents;
  try { ents = fs.readdirSync(abs(dirRel), { withFileTypes: true }); } catch { return out; }
  ents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const e of ents) {
    if (e.name.startsWith('.')) continue;
    const r = dirRel ? `${dirRel}/${e.name}` : e.name;
    if (e.isDirectory()) walkFiles(r, out);
    else if (e.isFile()) out.push(r);
  }
  return out;
}

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return starts;
}
function lineOf(starts, offset) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

// ── 결과 ──────────────────────────────────────────────────────────────────────

const results = [];
function report(rule, level, file, line, msg) { results.push({ rule, level, file: file || '', line: line || 0, msg }); }

// ── JS 걷어 내기: 주석 · 문자열 · 템플릿 · 정규식 ───────────────────────────────

const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);
const isIdentChar = (c) => /[\w$]/.test(c);

/**
 * src → { code, nc, strings }
 *   code    주석 · 문자열 내용 · 템플릿 글자 · 정규식 몸을 빈칸으로 (따옴표와 줄바꿈은 남긴다)
 *   nc      주석만 빈칸으로 (import 경로 · console.warn 의 첫 인자를 읽을 때)
 *   strings [{ start, end, value, kind: 'str'|'tpl'|'regex' }]  — start · end 는 내용의 위치
 */
export function scanJs(src) {
  const n = src.length;
  const code = src.split('');
  const nc = src.split('');
  const strings = [];
  const blank = (arr, a, b) => { for (let k = a; k < b; k++) if (arr[k] !== '\n') arr[k] = ' '; };
  const modes = [{ kind: 'code', depth: 0 }];
  let prevSig = '';      // 마지막 의미 있는 글자 (정규식/나눗셈 가리기)
  let prevWord = '';
  let tplStart = -1;
  let i = 0;
  while (i < n) {
    const top = modes[modes.length - 1];
    const c = src[i];
    if (top.kind === 'tpl') {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') {
        if (i > tplStart) { strings.push({ start: tplStart, end: i, value: src.slice(tplStart, i), kind: 'tpl' }); blank(code, tplStart, i); }
        modes.pop(); i += 1; prevSig = '`'; prevWord = ''; continue;
      }
      if (c === '$' && src[i + 1] === '{') {
        if (i > tplStart) { strings.push({ start: tplStart, end: i, value: src.slice(tplStart, i), kind: 'tpl' }); blank(code, tplStart, i); }
        modes.push({ kind: 'code', depth: 0 }); i += 2; prevSig = '{'; prevWord = ''; continue;
      }
      i += 1; continue;
    }
    // 코드
    if (c === '/' && src[i + 1] === '/') {
      let j = i; while (j < n && src[j] !== '\n') j++;
      blank(code, i, j); blank(nc, i, j); i = j; continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2;
      blank(code, i, j); blank(nc, i, j); i = j; continue;
    }
    if (c === '\'' || c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      const end = Math.min(j, n);
      strings.push({ start: i + 1, end, value: src.slice(i + 1, end), kind: 'str' });
      blank(code, i + 1, end);
      i = end + 1; prevSig = c; prevWord = ''; continue;
    }
    if (c === '`') { modes.push({ kind: 'tpl' }); i += 1; tplStart = i; continue; }
    if (c === '/') {
      const regexOk = prevSig === '' || '(,=:[!&|?{};+-*%<>~^}'.includes(prevSig) || REGEX_AFTER_WORD.has(prevWord);
      if (regexOk) {
        let j = i + 1, inClass = false;
        while (j < n && src[j] !== '\n') {
          const d = src[j];
          if (d === '\\') { j += 2; continue; }
          if (d === '[') inClass = true; else if (d === ']') inClass = false;
          else if (d === '/' && !inClass) break;
          j += 1;
        }
        strings.push({ start: i + 1, end: j, value: src.slice(i + 1, j), kind: 'regex' });
        blank(code, i + 1, j);
        j += 1;
        while (j < n && /[a-z]/i.test(src[j])) j++;
        i = j; prevSig = ')'; prevWord = ''; continue;
      }
    }
    if (c === '{') top.depth += 1;
    if (c === '}') {
      if (modes.length > 1 && top.depth === 0) { modes.pop(); tplStart = i + 1; i += 1; continue; }
      top.depth -= 1;
    }
    if (!/\s/.test(c)) {
      if (isIdentChar(c)) {
        let j = i; while (j < n && isIdentChar(src[j])) j++;
        prevWord = src.slice(i, j); prevSig = 'a'; i = j; continue;
      }
      prevSig = c; prevWord = '';
    }
    i += 1;
  }
  return { code: code.join(''), nc: nc.join(''), strings };
}

// ── import · export 뽑기 ──────────────────────────────────────────────────────

const RE_IMPORT_FROM = /import\s+(?:type\s+)?[\w$*{}\s,]*?\s*from\s*(['"])([^'"\n]*)\1/y;
const RE_IMPORT_BARE = /import\s*(['"])([^'"\n]*)\1/y;
const RE_IMPORT_DYN = /import\s*\(/y;
const RE_IMPORT_DYN_LIT = /import\s*\(\s*(?:(['"])([^'"\n]*)\1|`([^`$\n]*)`)\s*[,)]/y;
const RE_EXPORT_FROM = /export\s+(?:\*\s*(?:as\s+[\w$]+\s*)?|\{[^}]*\}\s*)from\s*(['"])([^'"\n]*)\1/y;

/** → [{ spec, kind: 'static'|'export'|'dynamic', literal: bool, offset }] */
function findImports(scan) {
  const out = [];
  const re = /\b(import|export)\b/g;
  let m;
  while ((m = re.exec(scan.code)) !== null) {
    const at = m.index;
    if (at > 0 && (scan.code[at - 1] === '.' || isIdentChar(scan.code[at - 1]))) continue;
    const tryRe = (r) => { r.lastIndex = at; return r.exec(scan.nc); };
    if (m[1] === 'import') {
      let x;
      if ((x = tryRe(RE_IMPORT_FROM))) out.push({ spec: x[2], kind: 'static', literal: true, offset: at });
      else if ((x = tryRe(RE_IMPORT_BARE))) out.push({ spec: x[2], kind: 'static', literal: true, offset: at });
      else if (tryRe(RE_IMPORT_DYN)) {
        const lit = tryRe(RE_IMPORT_DYN_LIT);
        if (lit) out.push({ spec: lit[2] !== undefined ? lit[2] : lit[3], kind: 'dynamic', literal: true, offset: at });
        else out.push({ spec: null, kind: 'dynamic', literal: false, offset: at });
      }
    } else {
      const x = tryRe(RE_EXPORT_FROM);
      if (x) out.push({ spec: x[2], kind: 'export', literal: true, offset: at });
    }
  }
  return out;
}

function splitNames(list) {
  return list.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const asM = /\bas\s+([\w$]+)\s*$/.exec(s);
    if (asM) return asM[1];
    const colon = s.split(':');
    return colon[colon.length - 1].replace(/=.*$/, '').replace(/^\.\.\./, '').trim();
  }).filter((s) => /^[\w$]+$/.test(s));
}

/** 파일이 내보내는 이름 (export * from 은 상대 경로면 따라간다). */
function exportedNames(fileRel, cache = new Map(), depth = 0) {
  if (cache.has(fileRel)) return cache.get(fileRel);
  const names = new Set();
  cache.set(fileRel, names);
  if (!exists(fileRel) || depth > 8) return names;
  const scan = scanJs(readText(fileRel));
  const code = scan.code;
  let m;
  const reDecl = /\bexport\s+(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s*([\w$]+)/g;
  while ((m = reDecl.exec(code)) !== null) names.add(m[1]);
  const reDestr = /\bexport\s+(?:const|let|var)\s*([{[])([\s\S]*?)[}\]]\s*=/g;
  while ((m = reDestr.exec(code)) !== null) for (const nm of splitNames(m[2])) names.add(nm);
  const reList = /\bexport\s*\{([^}]*)\}/g;
  while ((m = reList.exec(code)) !== null) for (const nm of splitNames(m[1])) names.add(nm);
  if (/\bexport\s+default\b/.test(code)) names.add('default');
  const reStarAs = /\bexport\s*\*\s*as\s+([\w$]+)/g;
  while ((m = reStarAs.exec(code)) !== null) names.add(m[1]);
  for (const imp of findImports(scan)) {
    if (imp.kind !== 'export' || !imp.spec || !imp.spec.startsWith('.')) continue;
    const head = scan.code.slice(imp.offset, imp.offset + 40);
    if (!/^export\s*\*\s*from/.test(head)) continue;
    const target = resolveSpec(fileRel, imp.spec);
    for (const nm of exportedNames(target, cache, depth + 1)) if (nm !== 'default') names.add(nm);
  }
  return names;
}

function resolveSpec(fromRel, spec) {
  const clean = spec.replace(/[?#].*$/, '');
  return path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), clean));
}

// ── 층 (2.2절 · 18.2절 · 18.3절) ──────────────────────────────────────────────

function layerOf(r) {
  if (r === 'src/main.js') return 'main';
  const m = /^src\/([^/]+)\//.exec(r);
  if (m) return m[1];
  return r.startsWith('src/') ? 'src' : 'outside';
}

const LAYER_ALLOW = {
  data: ['data'],
  sim: ['sim', 'data'],
  core: ['core', 'data'],
  gfx: ['gfx', 'core', 'data'],
  career: ['career', 'core', 'data'],     // 도전 모드의 순수 로직 (docs/CAREER_SPEC.md 15장)
  ui: ['ui', 'core', 'data', 'career'],
  audio: ['audio', 'core', 'data'],
};
const KNOWN_LAYERS = new Set(['data', 'sim', 'core', 'career', 'gfx', 'ui', 'audio', 'scenes', 'main', 'dev']);
const LAYER_NAME = { data: 'data', sim: 'sim', core: 'core', career: 'career', gfx: 'gfx', ui: 'ui', audio: 'audio', scenes: '장면', main: 'main', dev: 'dev', outside: 'src 밖', src: 'src 바로 아래' };

function layerVerdict(from, to) {
  const lf = layerOf(from);
  const lt = layerOf(to);
  const isSimCore = lf === 'sim' && !from.startsWith('src/sim/ai/') && !from.startsWith('src/sim/specials/');
  if (isSimCore && from !== 'src/sim/index.js' && (to.startsWith('src/sim/ai/') || to.startsWith('src/sim/specials/'))) {
    return 'sim-core 의 파일은 ./ai/ · ./specials/ 를 직접 들여오지 않는다 — 주입받는다 (18.2절)';
  }
  if ((from.startsWith('src/sim/ai/') || from.startsWith('src/sim/specials/')) && (to === 'src/sim/index.js' || to === 'src/sim/core.js')) {
    return 'sim-ai · sim-specials 는 sim 의 index.js · core.js 를 들여오지 않는다 (18.2절)';
  }
  if (lf === 'dev') return lt === 'sim' ? 'src/dev/** 는 src/sim/** 을 들여오지 않는다 (18.3절)' : null;
  if (lf === 'scenes' || lf === 'main') return null;
  if (!KNOWN_LAYERS.has(lf)) return `${from} 는 2.2절의 표에 없는 자리다`;
  if (lf === 'sim' && (to === 'src/core/rng.js' || to === 'src/core/math.js')) return null;
  if (lf === 'ui' && (from === 'src/ui/tournament.js' || from === 'src/ui/practice.js') && to === 'src/sim/index.js') return null;
  if (from === 'src/ui/screens/drill.js' && to === 'src/gfx/drillkit.js') return null;      // 훈련장의 소품은 판이 만들고 지운다 (GROW_SPEC 4.11)
  if (LAYER_ALLOW[lf].includes(lt)) return null;
  const extra = lf === 'sim' ? ' (core 는 rng.js · math.js 만)' : '';
  return `${LAYER_NAME[lf]} 는 ${LAYER_NAME[lt] || lt} 를 들여오지 않는다${extra} (2.2절)`;
}

// ── 대상 파일 ─────────────────────────────────────────────────────────────────

// FOOTBALL2_SPEC 9.2절 0단계: balance.js 를 balance.js + balance_shot.js + balance_ai.js 로 나눴다 — 셋이 함께 BALANCE 하나이므로
// (FEEL_SPEC 3.2절: 타격감 표 feel 도 balance_feel.js 로 옮겼다 — 같은 BALANCE 의 한 조각.)
// 17.4절의 "데이터 세 파일"(roster · balance · pitches) 예산에 같이 센다. 기술의 수(abilities.js, SHOP_SPEC 8.1)도 sim 이 읽는 표라서 여기에 센다.
// 골문 앞과 막판의 규칙(balance_drama.js, POLISH_SPEC 2.1)도 BALANCE 의 한 조각이다.
const DATA_FILES = new Set(['src/data/abilities.js', 'src/data/roster.json', 'src/data/balance.js', 'src/data/balance_shot.js', 'src/data/balance_ai.js', 'src/data/balance_feel.js', 'src/data/balance_drama.js', 'src/data/pitches.js']);
const LAB_SCENES = new Set(['viewer', 'fxlab', 'stagelab', 'camlab', 'uilab', 'audiolab', 'simview'].map((s) => `src/scenes/${s}.js`));
// 상점의 물건과 놀이 고리의 표 (SHOP_SPEC 8.1): 도전 모드만 받는다. src/data/career/ 의 다른 표처럼 위의 예산 밖이고, 대신 둘을 합친 상한을 따로 둔다.
const SHOP_FILES = ['src/data/career/gear.js', 'src/data/career/loop.js'];
/** 시험판 11 이 늦게 받는 두 묶음 (GROW_SPEC 11.3): 훈련장을 누를 때 · 도전 모드를 열 때. isCareer 의 이름에 걸리지 않으므로 상한을 따로 둔다 */
const DRILL_FILES = ['src/ui/drills.js', 'src/ui/screens/drill.js', 'src/gfx/drillkit.js', 'src/data/text_drills.js'], BODY_TEXT = ['src/ui/text_body.js'];
/** 도전 모드의 묶음: 규칙 · 표 · 화면의 js. 타이틀에서 받지 않는다 (상한은 TOP_SPEC 18.1) */
const isCareer = (r) => /^src\/(data\/career|career)\//.test(r) || /^src\/ui\/(screens\/)?career[a-z_]*\.js$/.test(r);
const DYNAMIC_OK = new Set(['src/core/scenes.js', 'src/scenes/boot.js', 'src/data/index.js']);
const XML_NS = ['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xhtml', 'http://www.w3.org/1999/xlink'];

function isSimPure(r) { return r.startsWith('src/sim/') || r === 'src/core/rng.js' || r === 'src/core/math.js'; }
function isRender(r) { return r.startsWith('src/gfx/') || r.startsWith('src/ui/') || r.startsWith('src/audio/'); }
function textChecked(r) {
  return !(/^src\/ui\/text(_\w+)?\.js$/.test(r) || r === BOOT_GUARD || r.startsWith('src/data/') || r.startsWith('src/dev/') || LAB_SCENES.has(r));
}

// ── 규칙: JS 파일 하나 ─────────────────────────────────────────────────────────

function checkJsFile(r, text) {
  const scan = scanJs(text);
  const starts = lineStarts(text);
  const at = (off) => lineOf(starts, off);
  const { code, nc } = scan;
  const imports = findImports(scan);

  // layer · dynamic-import · resolve
  for (const imp of imports) {
    const line = at(imp.offset);
    if (imp.kind === 'dynamic' && !imp.literal) {
      if (!DYNAMIC_OK.has(r)) report('dynamic-import', 'FAIL', r, line, '글자 그대로가 아닌 import(…) — 허용은 src/core/scenes.js · src/scenes/boot.js · src/data/index.js 뿐 (16.7절)');
      continue;
    }
    const spec = imp.spec;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(spec) || spec.startsWith('//')) { report('layer', 'FAIL', r, line, `'${spec}' 를 들여옴 — 바깥 주소에서 들여오지 않는다 (2.1절)`); continue; }
    if (spec === 'three' || spec.startsWith('three/')) {
      if (r !== 'src/gfx/three.js') report('layer', 'FAIL', r, line, `'${spec}' 를 들여옴 — three 는 src/gfx/three.js 에서만 들여온다 (2.2절)`);
      continue;
    }
    if (spec === 'node:fs/promises') {
      if (r !== 'src/data/index.js' || imp.kind !== 'dynamic') report('layer', 'FAIL', r, line, `'${spec}' 를 들여옴 — src/data/index.js 의 동적 import 만 된다 (2.2절)`);
      continue;
    }
    if (!spec.startsWith('.') && !spec.startsWith('/')) { report('layer', 'FAIL', r, line, `'${spec}' 를 들여옴 — 맨 이름은 three 만 (빌드 없음, 2.1절)`); continue; }
    const target = spec.startsWith('/') ? spec.slice(1) : resolveSpec(r, spec);
    const why = layerVerdict(r, target);
    if (why) report('layer', 'FAIL', r, line, `'${spec}' 를 들여옴 — ${why}`);
    if (!exists(target)) report('resolve', 'WARN', r, line, `'${spec}' → ${target} 이 아직 없음`);
  }

  // sim-pure · sim-order
  if (isSimPure(r)) {
    const banned = /(?<![.\w$])(Math\s*\.\s*random|Date|performance|window|document|globalThis|self|navigator|localStorage|setTimeout|setInterval|requestAnimationFrame|fetch|async|await)(?![\w$])|(?<![.\w$])import\s*\(/g;
    let m;
    while ((m = banned.exec(code)) !== null) {
      const objKey = /[{,]\s*$/.test(code.slice(Math.max(0, m.index - 40), m.index)) && /^\s*:/.test(code.slice(m.index + m[0].length));
      if (objKey) continue;   // { window: 1 } 같은 객체 열쇠는 전역을 읽지 않는다
      report('sim-pure', 'FAIL', r, at(m.index), `'${m[0].replace(/\s+/g, '')}' — 시뮬레이션은 순수하고 동기다 (8.3절 · 3.1절)`);
    }
  }
  if (r.startsWith('src/sim/')) {
    let m;
    const sortNoArg = /\.sort\s*\(\s*\)/g;
    while ((m = sortNoArg.exec(code)) !== null) report('sim-order', 'FAIL', r, at(m.index), '인자 없는 .sort() — 비교 함수와 같을 때의 id 가르기를 준다 (8.3절 2번)');
    const forIn = /\bfor\s*\(\s*(?:const|let|var)?\s*[\w$]+\s+in\b/g;
    while ((m = forIn.exec(code)) !== null) report('sim-order', 'WARN', r, at(m.index), 'for … in — 열쇠 순서에 기대지 않는지 본다 (8.3절 2번)');
    const objIter = /\bObject\s*\.\s*(keys|values|entries)\s*\(/g;
    while ((m = objIter.exec(code)) !== null) report('sim-order', 'WARN', r, at(m.index), `Object.${m[1]} — 상태에 쓰면 열쇠 순서에 기대지 않는지 본다 (8.3절 2번)`);
  }

  // ext-url (문자열 · 템플릿)
  for (const s of scan.strings) {
    if (s.kind === 'regex') continue;
    const urls = s.value.match(/https?:\/\/[^\s'"`)]*/gi) || [];
    for (const u of urls) if (!XML_NS.some((ns) => u === ns || u.startsWith(ns + '"'))) report('ext-url', 'FAIL', r, at(s.start), `'${u.slice(0, 60)}' — 바깥 주소를 쓰지 않는다 (2.1절)`);
    if (/^\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(s.value)) report('ext-url', 'FAIL', r, at(s.start), `'${s.value.slice(0, 60)}' — 프로토콜 없는 바깥 주소 (2.1절)`);
  }

  // csp
  {
    let m;
    const fails = [
      [/(?<![.\w$])eval\s*\(/g, 'eval('],
      [/\bnew\s+Function\b/g, 'new Function'],
      [/(?<![.\w$])Function\s*\(/g, 'Function('],
      [/\bdocument\s*\.\s*write(ln)?\s*\(/g, 'document.write'],
    ];
    for (const [re, what] of fails) while ((m = re.exec(code)) !== null) report('csp', 'FAIL', r, at(m.index), `${what} — CSP script-src 'self' 에서 막힌다 (2.1절)`);
    const strTimer = /\bset(Timeout|Interval)\s*\(\s*['"`]/g;
    while ((m = strTimer.exec(nc)) !== null) report('csp', 'FAIL', r, at(m.index), `문자열을 받은 set${m[1]} — 함수를 넘긴다 (2.1절)`);
    const setStyle = /\bsetAttribute\s*\(\s*['"`]style['"`]/g;
    while ((m = setStyle.exec(nc)) !== null) report('csp', 'FAIL', r, at(m.index), "setAttribute('style', …) — style-src 'self' 에서 막힌다. el.style.x = … 를 쓴다 (2.1절)");
    for (const s of scan.strings) {
      if (s.kind === 'regex') continue;
      const v = s.value;
      const hit = /javascript:/i.test(v) ? 'javascript:'
        : /<script/i.test(v) ? '<script' : /<style/i.test(v) ? '<style'
          : /\bstyle\s*=\s*["'\\]/i.test(v) ? 'style="' : /(^|[\s"'])on[a-z]+\s*=/i.test(v) && /</.test(v) ? 'on…= 속성' : null;
      if (hit) report('csp', 'FAIL', r, at(s.start), `글자 속의 ${hit} — CSP 에서 막힌다 (2.1절)`);
    }
    const inner = /\.\s*(innerHTML|outerHTML)\s*(\+?=)(?!=)/g;
    while ((m = inner.exec(code)) !== null) report('csp', 'WARN', r, at(m.index), `${m[1]} ${m[2]} — 바뀌지 않는 틀에만 쓰고 주소의 값을 넣지 않는다 (16.7절)`);
  }

  // console
  {
    let m;
    const bad = /\bconsole\s*\.\s*(log|debug|info)\b|(?<![.\w$])debugger(?![\w$])/g;
    while ((m = bad.exec(code)) !== null) report('console', 'FAIL', r, at(m.index), `${m[0].replace(/\s+/g, '')} 를 남기지 않는다 — 알림은 console.warn('[hk:<담당>] …') (2.5절)`);
    const warn = /\bconsole\s*\.\s*warn\s*\(/g;
    while ((m = warn.exec(code)) !== null) {
      const rest = nc.slice(m.index + m[0].length, m.index + m[0].length + 40);
      if (!/^\s*(['"`])\[hk:/.test(rest)) report('console', 'WARN', r, at(m.index), "console.warn 의 첫 인자가 '[hk:<담당>] …' 글자가 아님 (2.5절)");
    }
  }

  // text: 문자열 속 한글 (console.warn 의 인자는 괜찮다)
  if (textChecked(r)) {
    const warnRanges = [];
    const warnRe = /\bconsole\s*\.\s*warn\s*\(/g;
    let m;
    while ((m = warnRe.exec(code)) !== null) {
      let depth = 1, j = m.index + m[0].length;
      while (j < code.length && depth > 0) { if (code[j] === '(') depth++; else if (code[j] === ')') depth--; j++; }
      warnRanges.push([m.index, j]);
    }
    for (const s of scan.strings) {
      if (s.kind === 'regex' || !/[가-힣]/.test(s.value)) continue;
      if (warnRanges.some(([a, b]) => s.start >= a && s.start < b)) continue;
      report('text', 'WARN', r, at(s.start), `글자 속 한글 '${s.value.slice(0, 24)}' — 화면 글자는 src/ui/text.js 에 둔다 (2.4절)`);
    }
  }

  // render-ro
  if (isRender(r)) {
    let m;
    const assign = /(?<![.\w$])match\s*((?:\.\s*[\w$]+|\[[^\]\n]*\])+)\s*(\+\+|--|(?:[+\-*/%]|\*\*|<<|>>>?|&&?|\|\|?|\^|\?\?)?=(?!=))/g;
    while ((m = assign.exec(code)) !== null) report('render-ro', 'FAIL', r, at(m.index), `match${m[1].replace(/\s+/g, '')} ${m[2]} — 렌더 · UI · 소리는 match 에 쓰지 않는다 (20.13절)`);
    const pre = /(\+\+|--)\s*match\s*[.[]/g;
    while ((m = pre.exec(code)) !== null) report('render-ro', 'FAIL', r, at(m.index), `${m[1]}match… — 렌더 · UI · 소리는 match 에 쓰지 않는다 (20.13절)`);
  }
}

// ── 규칙: CSS 파일 하나 ────────────────────────────────────────────────────────

const CSS_PREFIX = { 'css/base.css': 'hk-', 'css/hud.css': 'hud-', 'css/touch.css': 'tp-', 'css/cutin.css': 'ci-', 'css/fx2d.css': 'fx2d-', 'css/intro.css': 'ti-', 'css/k2.css': 'k2-', 'css/menu.css': 'k2-', 'css/match_menus.css': 'k2-', 'css/modes.css': 'k2-', 'css/drill.css': 'dr-' };
// 새 메뉴의 한 벌(docs/UI_KIT.md)로 다시 쓰는 시트: 제 머리말과 함께 k2- 도 쓴다
const K2_TOO = new Set(['css/career.css', 'css/career_front.css', 'css/drill.css', 'css/hud.css', 'css/hudhelp.css', 'css/notices.css', 'css/touch.css', 'css/resultfx.css']);
// 뿌리 클래스 .k2 는 이 시트들 모두가, 그것과 같은 요소에 붙는 .ui-screen 은 k2.css 만 부른다
const k2Name = (r, prefix, name) => ((prefix === 'k2-' || K2_TOO.has(r)) && (name === 'k2' || name.startsWith('k2-'))) || (r === 'css/k2.css' && name === 'ui-screen');

function stripCss(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

function checkCssFile(r, text) {
  const clean = stripCss(text);
  const starts = lineStarts(text);
  let m;
  const urlRe = /https?:\/\/[^\s'")]*/gi;
  while ((m = urlRe.exec(clean)) !== null) if (!XML_NS.some((ns) => m[0].startsWith(ns))) report('ext-url', 'FAIL', r, lineOf(starts, m.index), `'${m[0].slice(0, 60)}' — 바깥 주소를 쓰지 않는다 (2.1절)`);
  const protoRel = /(url\(\s*['"]?|@import\s+['"])\/\//gi;
  while ((m = protoRel.exec(clean)) !== null) report('ext-url', 'FAIL', r, lineOf(starts, m.index), '프로토콜 없는 바깥 주소 (2.1절)');
  const prefix = CSS_PREFIX[r];
  if (!prefix) return;
  // 선택자 부분만: 문자열 · url() 을 지우고 { 앞의 글을 본다
  const sel = clean.replace(/(['"])(?:\\.|(?!\1)[^\\\n])*\1/g, (s) => s.replace(/[^\n]/g, ' ')).replace(/url\([^)]*\)/gi, (s) => s.replace(/[^\n]/g, ' '));
  let last = 0;
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === '{') {
      const prelude = sel.slice(last, i);
      if (!/^\s*@/.test(prelude)) {
        const cls = /\.(-?[a-zA-Z_][\w-]*)/g;
        let k;
        while ((k = cls.exec(prelude)) !== null) {
          if (!k[1].startsWith(prefix) && !k2Name(r, prefix, k[1])) report('names', 'WARN', r, lineOf(starts, last + k.index), `클래스 .${k[1]} — ${r} 의 클래스 머리말은 '${prefix}' (2.4절)`);
        }
      }
      last = i + 1;
    } else if (c === '}' || c === ';') last = i + 1;
  }
}

// ── 규칙: index.html ──────────────────────────────────────────────────────────

const HTML_IMPORT_MAP = { imports: { three: './vendor/three/three.module.js', 'three/addons/': './vendor/three/addons/' } };
const HTML_IDS = ['hk-root', 'hk-canvas', 'hk-fx2d', 'hk-hud', 'hk-cutin', 'hk-touch', 'hk-screens', 'hk-system'];
// 계약과 다름: 2.6절의 일곱 가운데 타이틀이 쓰는 것만 index.html 에 건다. 나머지(fx2d · ui · hud · touch · cutin …)는 쓰는 화면 앞에서
// src/core/sheets.js 가 같은 차례(ORDER)로 끼운다. intro = 타이틀 등장 연출.
const BOOT_GUARD = 'src/core/bootguard.js';      // 모듈보다 먼저 걸리는 보통 스크립트 하나: 다른 파일이 오지 않아도 혼자 안내해야 하므로 글자도 그 안에 있다 (17.5절)
const HTML_CSS = ['fonts', 'base', 'intro'].map((n) => `css/${n}.css`);

function deepEqual(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function checkHtml(r, text) {
  const starts = lineStarts(text);
  const at = (off) => lineOf(starts, off);
  const clean = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const fail = (line, msg) => report('html', 'FAIL', r, line, `${msg} (2.6절)`);
  if (!/<html\b(?=[^>]*\blang\s*=\s*["']ko["'])(?=[^>]*\bdata-hk\s*=\s*["']loading["'])[^>]*>/i.test(clean)) fail(1, '<html lang="ko" data-hk="loading"> 가 아님');
  const scripts = [];
  const sre = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let m;
  while ((m = sre.exec(clean)) !== null) scripts.push({ attrs: m[1], body: m[2], off: m.index });
  const maps = scripts.filter((s) => /\btype\s*=\s*["']?importmap/i.test(s.attrs));
  if (maps.length !== 1) fail(maps[0] ? at(maps[0].off) : 1, `import map 이 ${maps.length}개 — 1개여야 한다`);
  else {
    let json = null;
    try { json = JSON.parse(maps[0].body); } catch { /* 아래에서 알린다 */ }
    if (!json) fail(at(maps[0].off), 'import map 이 JSON 이 아님');
    else if (!deepEqual(json, HTML_IMPORT_MAP)) fail(at(maps[0].off), `import map 이 2.6절과 다름: ${JSON.stringify(json).slice(0, 120)}`);
  }
  const mains = scripts.filter((s) => /\btype\s*=\s*["']module["']/i.test(s.attrs) && /\bsrc\s*=\s*["'](\.\/)?src\/main\.js["']/i.test(s.attrs));
  if (mains.length !== 1) fail(1, `<script type="module" src="src/main.js"> 가 ${mains.length}개 — 1개여야 한다`);
  const guards = scripts.filter((s) => s.attrs.trim() === `src="${BOOT_GUARD}" defer` && !s.body.trim());
  if (guards.length !== 1 || (mains[0] && guards[0].off > mains[0].off)) fail(1, `<script src="${BOOT_GUARD}" defer> 가 main.js 앞에 하나 있어야 한다 (17.5절)`);
  for (const s of scripts) {
    if (maps.includes(s) || mains.includes(s) || guards.includes(s)) continue;
    fail(at(s.off), `다른 <script> 가 있음: <script${s.attrs.slice(0, 60)}>`);
  }
  for (const id of HTML_IDS) if (!new RegExp(`\\bid\\s*=\\s*["']${id}["']`).test(clean)) fail(1, `id="${id}" 가 없음`);
  const links = [];
  const lre = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*>/gi;
  while ((m = lre.exec(clean)) !== null) { const h = /\bhref\s*=\s*["']([^"']+)["']/i.exec(m[0]); links.push(h ? h[1].replace(/^\.\//, '') : '?'); }
  if (!deepEqual(links, HTML_CSS)) fail(1, `CSS 링크가 ${HTML_CSS.join(' ')} 와 순서가 아님: ${links.join(' ')} — 타이틀 뒤에 쓰는 것은 src/core/sheets.js 에 넣는다`);
  // ext-url · csp
  const urlRe = /https?:\/\/[^\s'"<>)]*/gi;
  while ((m = urlRe.exec(clean)) !== null) if (!XML_NS.some((ns) => m[0].startsWith(ns))) report('ext-url', 'FAIL', r, at(m.index), `'${m[0].slice(0, 60)}' — 바깥 주소를 쓰지 않는다 (2.1절)`);
  const protoRel = /\b(src|href)\s*=\s*["']\/\//gi;
  while ((m = protoRel.exec(clean)) !== null) report('ext-url', 'FAIL', r, at(m.index), '프로토콜 없는 바깥 주소 (2.1절)');
  const tags = /<[a-z][^>]*>/gi;
  while ((m = tags.exec(clean)) !== null) {
    const tag = m[0];
    if (/\son[a-z]+\s*=/i.test(tag)) report('csp', 'FAIL', r, at(m.index), `인라인 이벤트 속성: ${tag.slice(0, 60)} (2.1절)`);
    if (/\sstyle\s*=/i.test(tag)) report('csp', 'FAIL', r, at(m.index), `style="…" 속성: ${tag.slice(0, 60)} (2.1절)`);
    if (/javascript:/i.test(tag)) report('csp', 'FAIL', r, at(m.index), `javascript: 주소: ${tag.slice(0, 60)} (2.1절)`);
    if (/^<style\b/i.test(tag)) report('csp', 'FAIL', r, at(m.index), '<style> 요소 (2.1절)');
  }
}

/**
 * 스타일시트의 길: css 파일은 index.html · core/sheets.js 의 ORDER · 다른 css 의 @import · src 의 글자 'css/….css' 가운데 하나로 닿아야 한다.
 * 타이틀까지 받는 것 = index.html 의 링크와 그 @import. 경기 · 메뉴 것은 sheets.js 의 GROUPS. → { title, menu, match } (Set)
 */
function cssImports(r) {
  const out = [];
  const re = /@import\s+(?:url\(\s*)?['"]([^'"]+)['"]/g;
  let m;
  const text = stripCss(readText(r));
  while ((m = re.exec(text)) !== null) out.push(path.posix.join(path.posix.dirname(r), m[1]));
  return out;
}

function cssGroups(sheets) {
  const close = (list) => { const s = new Set(); const todo = [...list]; while (todo.length) { const r = todo.pop(); if (s.has(r) || !exists(r)) continue; s.add(r); todo.push(...cssImports(r)); } return s; };
  const title = close(HTML_CSS);
  const minus = (a, ...b) => new Set([...a].filter((r) => !b.some((x) => x.has(r))));
  const menu = minus(close(sheets.GROUPS.menu), title);
  return { title, menu, match: minus(close(sheets.GROUPS.match), title, menu) };
}

function checkSheets(sheets) {
  const F = 'src/core/sheets.js';
  const fail = (file, msg) => report('html', 'FAIL', file, 0, msg);
  const { ORDER, GROUPS } = sheets;
  if (!deepEqual(ORDER.filter((r) => HTML_CSS.includes(r)), HTML_CSS)) fail(F, 'ORDER 의 차례가 index.html 의 CSS 링크와 다름');
  // 도전 모드의 시트만 경기 묶음 밖에 있다: 영웅만 나오는 경기는 일반 선수의 파일을 받지 않는다(tools/career/generic_shots.mjs 의 hero). 대신 아래에서
  // 도전 모드가 스스로 먼저 받는지, 그 밖의 파일이 그 시트의 클래스(cr-)를 쓰지 않는지를 본다 — 둘 다 맞아야 경기에서 맨 글자가 나오지 않는다
  const own = new Set(GROUPS.career || []), drill = GROUPS.drill || [];      // 훈련장의 시트(dr-)도 경기 묶음 밖이다: 훈련장을 누를 때 ui/screens/drill.js 가 받는다 (GROW_SPEC 11.3)
  for (const r of ORDER) if (!HTML_CSS.includes(r) && !GROUPS.match.includes(r) && !own.has(r) && !drill.includes(r)) fail(F, `${r} 이 어느 묶음에도 없음 — 경기에서 입혀지지 않는다`);
  for (const [g, list] of Object.entries(GROUPS)) {
    for (const r of list) if (!ORDER.includes(r)) fail(F, `묶음 ${g} 의 ${r} 이 ORDER 에 없음`);
    if (g !== 'match' && g !== 'career' && g !== 'drill') for (const r of list) if (!GROUPS.match.includes(r)) fail(F, `묶음 match 에 ${r} 이 없음 — 경기는 ${g} 의 것도 쓴다`);
  }
  for (const r of [...own, ...drill]) if (GROUPS.match.includes(r)) fail(F, `묶음 match 에 ${r} 이 있음 — 영웅만 나오는 경기가 도전 모드의 시트를 받는다`);
  if (drill.length) {
    const yard = 'src/ui/screens/drill.js';
    if (!exists(yard) || !readText(yard).includes("await loadSheets('drill')")) fail(yard, "loadSheets('drill') 를 기다리지 않음 — 훈련장이 맨 글자로 나온다");
    for (const r of walkFiles('src')) if (r.endsWith('.js') && !DRILL_FILES.includes(r)) { const m = readText(r).match(/['"`\s.](dr-[a-z][\w-]*)(?=['"`\s.])/); if (m) fail(r, `훈련장 밖에서 클래스 ${m[1]} 을 씀 — css/drill.css 는 훈련장만 받는다`); }
  }
  if (own.size) {
    const mine = (r) => isCareer(r) || r === 'src/ui/toast.js';
    for (const r of ['src/ui/career.js', 'src/ui/screens/career_save.js']) if (!exists(r) || !readText(r).includes("await loadSheets('career')") && !readText(r).includes("loadSheets('career')])")) fail(r, "loadSheets('career') 를 기다리지 않음 — 도전 모드의 화면과 경기에 시트가 없다");
    for (const r of walkFiles('src')) {
      if (!r.endsWith('.js') || mine(r)) continue;
      const s = readText(r), m = s.match(/['"`\s.](cr-[a-z][\w-]*)(?=['"`\s.])/), t = /\/toast\.js['"]/.test(s);
      if (m) fail(r, `도전 모드 밖에서 클래스 ${m[1]} 을 씀 — css/career.css 는 도전 모드만 받는다`);
      if (t) fail(r, '도전 모드 밖에서 ui/toast.js 를 씀 — 그 모양은 css/career.css 에 있다');
    }
  }
  const reached = new Set([...HTML_CSS, ...ORDER]);
  for (const r of walkFiles('src')) if (r.endsWith('.js')) for (const m of readText(r).matchAll(/['"`](css\/[a-z0-9_]+\.css)['"`]/g)) { reached.add(m[1]); if (!exists(m[1])) fail(r, `${m[1]} 파일이 없음`); }
  for (const r of walkFiles('css')) for (const t of cssImports(r)) { reached.add(t); if (!exists(t)) fail(r, `@import 한 ${t} 이 없음`); }
  for (const r of walkFiles('css')) if (!reached.has(r)) report('html', 'WARN', r, 0, '아무도 걸지 않는 스타일시트 (index.html · src/core/sheets.js · @import · src 의 글자 어디에도 없음)');
}

// ── 18.4절: 이정표의 파일과 이름 ────────────────────────────────────────────────

const N = (s) => s.trim().split(/\s+/);
const MILESTONE_FILES = {
  M0: [
    ['index.html'], ['css/base.css'], ['css/fx2d.css'], ['css/k2.css'], ['css/hud.css'], ['css/touch.css'], ['css/cutin.css'],
    ['src/data/index.js', N('BALANCE PITCHES PITCH_DEFAULT loadData dataReady listTeams getTeam listHeroes getHero getSpecial heroSpecials getSummon listPitches getPitch getDifficulty elementInfo statLerp resolveTeam resolveKits')],   // validateData 는 validate.js 에서 바로 부른다 (타이틀까지의 바이트)
    ['src/data/enums.js', N('SLOTS ROLES PHASES STATES KINDS ARCHETYPES ELEMENTS LAUNCHES GUARDS IMPACTS CAMERAS ATK_STYLES DIFFICULTIES QUALITIES DEVICES EVENTS')],
    ['src/data/validate.js', ['validateData']],
    ['src/core/params.js', N('PARAM_SPEC parseParams matchIntentFromParams withOverrides paramsToSearch')],
    ['src/core/loop.js', ['createLoop']], ['src/core/input.js', ['createInput']], ['src/core/bus.js', ['createBus']], ['src/core/save.js', ['createSave']],
    ['src/core/rng.js', N('hashSeed makeRng rand randRange randInt randSign randPick chance')],
    ['src/core/math.js', N('clamp clamp01 lerp invLerp remap smoothstep wrapAngle angleDiff approach approachAngle damp hypot2 dist2 crossed')],
    ['src/core/assets.js', ['createAssets']], ['src/core/scenes.js', ['createScenes']], ['src/core/debug.js', ['installDebug']],
    ['src/main.js'], ['src/scenes/boot.js', ['default']], ['src/scenes/menu.js', ['default']], ['src/scenes/match.js', ['default']],
    ['src/dev/mockmatch.js', N('createMockMatch mockSummary mockInfo CAROUSEL_SCENES createCarousel checkMock')],
    ['src/dev/nullmods.js', N('NullModule NullStage NullChars NullFx NullCamera NullUI NullAudio NULLS isStub')],
    ['src/gfx/three.js', [], 'three'],
    ['src/sim/index.js', N('SIM_VERSION createMatch step neutralInput serialize deserialize hashMatch summarize createRunner debugScenario')],
    ['src/sim/core.js', ['makeSim']], ['src/sim/fallback.js', N('FallbackAI FallbackSpecials')],
    ['src/sim/ai/index.js', N('initAI thinkAI aiClashMash aiGkSpecial')],
    // 계약과 다름: 18.4절은 "8.6절의 열" 이라 적었지만 8.6절의 목록은 열하나다. 열하나를 다 본다.
    ['src/sim/specials/index.js', N('initSpecials specialKindFor canUseSpecial requestSpecial commitSpecialRequests interruptSpecial updateSpecials onCineStart onCineTick onCineEnd promptPress')],
    ['tools/serve.mjs', ['startServer']], ['tools/check.mjs'], ['tools/schema.mjs', N('EVENT_FIELDS checkMatch checkEvent diffMatch')], ['tools/manifest.mjs', ['buildManifest']],
  ],
  M1: [
    ...N('match step input actions rules hazards').map((f) => [`src/sim/${f}.js`]),
    ['src/sim/events.js', ['emit']],
    ['src/sim/time.js', N('requestHitStop requestSlow clearSlow applyFeel startCine')],
    ['src/sim/players.js', N('setState canAct isHittable teamX addKi spendKi stagger launch knockdown stun playersInRadius')],
    ['src/sim/physics.js', N('ballGive ballKick ballFree ballSpecial predictBall ballLanding')],
    ['src/sim/combat.js', ['applyHit']], ['src/sim/keeper.js', N('gkCatch gkParry')],
    ['src/sim/debug.js', ['worldHash']],
    ['src/sim/ai/index.js', N('initAI thinkAI aiClashMash aiGkSpecial'), 'real'],
    ...N('team field gk util').map((f) => [`src/sim/ai/${f}.js`]),
    ['tools/simtest.mjs'], ['tools/simtest/gdd18.json'], ['src/scenes/simview.js', ['default']],
  ],
  M2: [
    ['src/gfx/gltf.js', N('initGltf loadGLB loadTexture canvasTexture disposeObject')],
    ['src/gfx/quality.js', N('TIERS QUALITY detectTier resolveQuality createAutoQuality')],
    ['src/gfx/stage.js', ['Stage']], ['src/gfx/post.js'],
    ...N('pitch sky lights goals props stands standplans crowd crowdpeople crowdatlas weather hazards').map((f) => [`src/gfx/stage/${f}.js`]),
    ['src/gfx/chars.js', ['Chars']],
    ...N('actor animator procanim placeholder outline markers ball').map((f) => [`src/gfx/chars/${f}.js`]),
    ['src/gfx/chars/animmap.js', N('LAUNCH_ANIM GUARD_ANIM DRIBBLE_ANIM DEFENSE_ANIM')],
    ['src/gfx/camera.js', ['CameraDirector']], ['src/gfx/camera/follow.js'], ['src/gfx/camera/shake.js'],
    ['src/gfx/fx/index.js', ['Fx']], ['src/gfx/fx/feel.js'], ['src/gfx/fx/particles.js'],
    ['src/ui/index.js', ['UI']], ['src/ui/hud.js'], ['src/ui/text.js'],
    ['src/audio/index.js', ['AudioSys']], ['src/audio/synth.js'], ['src/audio/sfx.js'],
    ['src/scenes/viewer.js', ['default']], ['src/scenes/stagelab.js', ['default']], ['tools/shot.mjs'],
  ],
  M3: [
    ['src/sim/specials/index.js', N('initSpecials specialKindFor canUseSpecial requestSpecial commitSpecialRequests interruptSpecial updateSpecials onCineStart onCineTick onCineEnd promptPress'), 'real'],
    ['src/sim/specials/choreo.js', ['CHOREO']],
    ...N('shot dribble defense save clash prompt ultimate').map((f) => [`src/sim/specials/${f}.js`]),
    ...N('elements archetypes impacts summons summonrig ship ents ballfx hazardfx screen trails shock decals').map((f) => [`src/gfx/fx/${f}.js`]),
    ['src/gfx/ride.js', N('RIDE rideGait rideBody rideAt rideIn rideUp rideDown')],
    ['src/gfx/camera/director.js'], ['src/gfx/camera/shots.js'],
    ['src/ui/cutin.js'], ['src/ui/portrait.js'],
    ['src/scenes/fxlab.js', ['default']], ['src/scenes/camlab.js', ['default']],
  ],
  M4: [
    ['src/ui/flow.js'],
    ...N('title menu teamselect pitchselect matchoptions vs loading pause halftime result cup dream practice settings help').map((f) => [`src/ui/screens/${f}.js`]),
    ...N('tournament dreamteam practice touch').map((f) => [`src/ui/${f}.js`]),
    ...N('music crowd voice mixer').map((f) => [`src/audio/${f}.js`]),
    ['src/scenes/uilab.js', ['default']], ['src/scenes/audiolab.js', ['default']],
    // 시험판 9 의 약속 (POLISH_SPEC 9.3): 묶음들이 서로 부르는 이름
    ['src/data/balance_drama.js', ['BALANCE_DRAMA']], ['src/sim/drama.js', N('dramaOf watchDrama goalStory loneOnGoal')], ['src/sim/events.js', N('emitNearMiss emitBeat emitLineClear')],
    ['src/ui/coach.js', N('whyOf coachLine SAID')], ['src/ui/text_coach.js'], ['src/ui/practice.js', ['drillIntent']],
    ['src/data/career/club_style.js', N('CLUB_STYLE styleOfClub')], ['src/career/book.js', N('repairBook bookMatch bookSeason bookOf')], ['src/career/gen.js', N('boostOf mixOf starOf')],
    // 시험판 10 의 약속 (TOP_SPEC 16장)
    ['src/career/cup.js', N('dayOf cupFixture _drawCup _cupTurn _restCup restCup cupBoard calendarOf repairCup')], ['src/career/stake.js', N('stakeOf otherOf')], ['src/career/match.js', N('skipOf skipRound')],
    ['src/career/quest.js', N('cupSpecial judgeCup clockOf')], ['src/career/transfer.js', N('wishOf wishesOf cardsOf')], ['src/career/season.js', N('_planSeason awardsOf')], ['src/career/loop.js', ['settleMedals']],
    ['src/career/news.js', N('_makeArticle lineOf')], ['src/data/career/venues.js', ['stageOf']], ['src/audio/stands_table.js', ['BEATS']], ['src/ui/screens/career_cup.js', N('careerCup careerCupWin')], ['src/ui/screens/career_post.js', ['careerSkip']],
    ['src/data/career/season_balance.js', N('SB WISHES AWARDS TOP_GOALS')], ['src/data/career/foe_balance.js', ['FB']], ['src/data/career/text_cup.js', ['TEXT_CUP']], ['src/data/career/text_top.js', ['TEXT_TOP']],
    ['src/data/career/clubs_top.js', N('TOP_CLUBS topClub')],
  ],
  M5: [],
};

const THREE_LINES = [
  "export * from 'three';",
  "export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';",
  "export * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';",
  "export * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';",
  "export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';",
  "export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';",
  "export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';",
  "export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';",
  "export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';",
  "export { FXAAShader } from 'three/addons/shaders/FXAAShader.js';",
  "export { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';",
];

/** 파일의 주인 (1장의 표) — 없는 파일을 누구에게 물을지 보이려고. */
function ownerOf(r) {
  const rules = [
    [/^(index\.html|css\/base\.css|src\/main\.js|src\/core\/|src\/dev\/|src\/scenes\/(boot|menu|match)\.js)/, 'core'],
    [/^src\/data\//, 'data'], [/^src\/sim\/ai\//, 'sim-ai'], [/^src\/sim\/specials\//, 'sim-specials'], [/^src\/sim\//, 'sim-core'],
    [/^(src\/gfx\/(three|gltf|quality|stage|post)|src\/gfx\/stage\/|src\/scenes\/stagelab)/, 'gfx-stage'],
    [/^(src\/gfx\/chars|src\/scenes\/viewer)/, 'gfx-chars'], [/^(src\/gfx\/fx\/|css\/fx2d|src\/scenes\/fxlab)/, 'gfx-fx'],
    [/^(src\/gfx\/camera|src\/scenes\/camlab)/, 'gfx-camera'], [/^(src\/ui\/|css\/(k2|menu|match_menus|modes|career|hud|touch|cutin)\.css|src\/scenes\/uilab)/, 'ui'],
    [/^(src\/audio\/|src\/scenes\/audiolab)/, 'audio'], [/^(tools\/|src\/scenes\/simview)/, 'tools'],
  ];
  for (const [re, who] of rules) if (re.test(r)) return who;
  return '?';
}

function checkThreeContent() {
  const text = scanJs(readText('src/gfx/three.js')).nc;
  const stmts = text.split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean).map((s) => `${s};`);
  const want = THREE_LINES.map((s) => s.replace(/\s+/g, ' '));
  const missing = want.filter((w) => !stmts.includes(w));
  const extra = stmts.filter((s) => !want.includes(s));
  return [...missing.map((s) => `빠진 줄: ${s}`), ...extra.map((s) => `더한 줄: ${s.slice(0, 80)}`)];
}

function checkExports(required) {
  const reqIdx = required ? MILESTONES.indexOf(required) : -1;
  const cache = new Map();
  for (let mi = 0; mi < MILESTONES.length; mi++) {
    const ms = MILESTONES[mi];
    const isReq = mi <= reqIdx;
    const lvl = isReq ? 'FAIL' : 'MISS';
    const list = MILESTONE_FILES[ms];
    let have = 0;
    const seen = new Set();
    for (const [file, names = [], special] of list) {
      const key = `${file}|${special || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!exists(file)) { report('exports', lvl, file, 0, `${ms} 파일 없음 (담당 ${ownerOf(file)})`); continue; }
      have += 1;
      if (special === 'three') {
        for (const d of checkThreeContent()) report('exports', isReq || mi === 0 ? 'FAIL' : 'WARN', file, 0, `2.2절의 내용과 다름 — ${d}`);
        continue;
      }
      if (/\.(js|mjs)$/.test(file) && names.length) {
        const got = exportedNames(file, cache);
        const lack = names.filter((nm) => !got.has(nm));
        if (lack.length) report('exports', lvl, file, 0, `${ms} 이름이 없음: ${lack.join(' ')} (담당 ${ownerOf(file)})`);
      }
      if (special === 'real') {
        const imps = findImports(scanJs(readText(file)));
        if (imps.some((x) => x.spec && /(^|\/)fallback\.js$/.test(x.spec))) report('exports', lvl, file, 0, `${ms} 은 진짜 구현이어야 함 — 아직 첫날 자리 표시(../fallback.js) 그대로 (18.2절, 담당 ${ownerOf(file)})`);
      }
    }
    const total = seen.size;
    if (total) report('exports', 'INFO', ms, 0, `파일 ${have}/${total}${isReq ? ' (요구됨)' : ''}`);
  }
}

// ── node-load ─────────────────────────────────────────────────────────────────

const VALIDATE = 'src/data/validate.js';
const NODE_LOAD = ['src/data/index.js', 'src/sim/index.js', 'src/core/rng.js', 'src/core/math.js'];

function checkNodeLoad(required) {
  const lvl = required ? 'FAIL' : 'MISS';
  for (const file of NODE_LOAD) {
    if (!exists(file)) { report('node-load', lvl, file, 0, `파일 없음 — 불러 볼 수 없음 (담당 ${ownerOf(file)})`); continue; }
    const url = pathToFileURL(abs(file)).href;
    // 명단의 검사는 도구만 부른다(src 의 누구도 validate.js 를 들이지 않는다). 결과는 늘 한 줄로 찍게 해서 '검사가 돌지 않았다' 와 '오류가 없다' 를 가른다
    const data = file === 'src/data/index.js';
    const extra = data
      ? `const { validateData } = await import(${JSON.stringify(pathToFileURL(abs(VALIDATE)).href)}); await m.loadData(); const v = validateData(); process.stdout.write('VALIDATE ' + v.errors.length + ' ' + (v.errors[0] || '') + '\\n');`
      : '';
    const script = `const m = await import(${JSON.stringify(url)}); ${extra}`;
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: 15000, cwd: ROOT });
    if (res.error) { report('node-load', 'FAIL', file, 0, `node 에서 불러오지 못함: ${res.error.message}`); continue; }
    if (res.status !== 0) {
      const msg = (res.stderr || '').split('\n').find((l) => /Error|error/.test(l)) || (res.stderr || '').trim().split('\n')[0] || `종료 코드 ${res.status}`;
      report('node-load', 'FAIL', file, 0, `node 에서 던짐 — 시뮬레이션 쪽은 DOM 없이 떠야 한다 (BRIEF 3장): ${msg.trim().slice(0, 160)}`);
      continue;
    }
    const v = /VALIDATE (\d+) (.*)/.exec(res.stdout || '');
    if (data && !v) report('node-load', 'FAIL', VALIDATE, 0, 'validateData() 의 결과가 나오지 않음 — 명단의 검사가 돌지 않았다');
    else if (v && v[1] !== '0') report('node-load', 'WARN', file, 0, `불러왔지만 validateData() 오류 ${v[1]}건: ${v[2].slice(0, 120)}`);
    else if (v) report('node-load', 'INFO', VALIDATE, 0, 'validateData() 오류 0건');
  }
}

// ── names · size · json ───────────────────────────────────────────────────────

const KB = 1024;
const BUDGET_CODE = 1.2 * 1024 * 1024;   // 17.4절: src/** + css/**
const MARGIN_CODE = 50 * KB;             // 이만큼은 비워 둔다 (모자라면 WARN)
const BUDGET_DATA = 0.35 * 1024 * 1024;  // 17.4절: 데이터 세 파일
const BUDGET_SHOP = 64 * 1024;             // 상점의 물건과 놀이 고리의 표 (SHOP_SPEC 8.1)
const BUDGET_DRILL = 60 * KB, BUDGET_BODY_TEXT = 24 * KB;             // 늦게 받는 훈련 묶음 · 늦게 받는 도전 모드의 글 (GROW_SPEC 11.3)
const BUDGET_CAREER_DATA = 352 * KB, BUDGET_CAREER = 1100 * KB;      // 도전 모드의 표(src/data/career/**) · 도전 모드의 js 전부 (TOP_SPEC 18.1)

/** 보통 실행(메뉴 · 경기)에서는 받지 않는 파일: dev=1 · mock=1 의 받침과 주소로만 여는 실험실 장면 */
function isDevOnly(r) { return r.startsWith('src/dev/') || LAB_SCENES.has(r); }

/** 동적 import 도 그 묶음의 것으로 치는 파일: boot.js 는 모듈 넷을, 타이틀 화면은 등장 연출(ui/intro.js)을 바로 받는다. late.js 는 경기 앞의 이펙트 · 카메라 · HUD 를 받는다 (타이틀 뒤 — scene() 이 타이틀 묶음에서 막는다) */
const EAGER_DYNAMIC = new Set(['src/scenes/boot.js', 'src/ui/screens/title.js', 'src/scenes/late.js']);

/**
 * 그 파일의 정적 import · export from · 글자 그대로의 동적 import 가 가리키는 src 파일.
 * staticOnly = 참이면 동적 import 는 따라가지 않는다 (EAGER_DYNAMIC 의 것만 예외).
 */
function importTargets(r, staticOnly = false) {
  if (!r.endsWith('.js') || !exists(r)) return [];
  const out = [];
  for (const imp of findImports(scanJs(readText(r)))) {
    if (!imp.literal || !imp.spec || !imp.spec.startsWith('.')) continue;
    if (staticOnly && imp.kind === 'dynamic' && !EAGER_DYNAMIC.has(r)) continue;
    const t = resolveSpec(r, imp.spec);
    if (t.startsWith('src/') && exists(t)) out.push(t);
  }
  if (r === 'src/scenes/boot.js') {
    // boot.js 는 렌더 · UI · 소리 모듈 넷을 SLOTS 표의 글자 경로로 받는다(import(path)) — 그 경로도 따라간다
    const re = /\[\s*'[\w]+'\s*,\s*'(\.\.?\/[^']+\.js)'/g;
    let m;
    const text = readText(r);
    while ((m = re.exec(text)) !== null) { const t = resolveSpec(r, m[1]); if (exists(t)) out.push(t); }
  }
  return out;
}

/** start 들에서 import 를 따라 닿는 파일. stop(r) 이 참인 파일로는 들어가지 않는다. staticOnly 는 importTargets 와 같다. */
function reachable(starts, stop, staticOnly = false) {
  const seen = new Set();
  const todo = starts.filter((r) => exists(r) && !stop(r));
  while (todo.length) {
    const r = todo.pop();
    if (seen.has(r)) continue;
    seen.add(r);
    for (const t of importTargets(r, staticOnly)) if (!seen.has(t) && !stop(t)) todo.push(t);
  }
  return seen;
}

/**
 * 받는 때에 따라 src 파일을 가른다 (브라우저로 잰 받기와 맞는다 — tools/static_check.mjs 가 같은 묶음을 네트워크 기록과 견준다):
 *   title  타이틀이 누름을 받기 전까지: main.js · boot.js 와 그 모듈 넷 · 첫 장면 menu.js · 타이틀 화면의 정적 import 길
 *   match  타이틀 뒤, 경기 장면(scenes/match.js · late.js 의 이펙트 · 카메라 · HUD)과 시뮬레이션(sim/index.js — menu.js 의 loadSim)의 정적 import 길
 *   lazy   나머지 가운데 글자 그대로의 import() 로 닿는 것: 메뉴 화면 · 모드 화면 · 경기장 쇼 …
 */
export function codeGroups() {
  const scene = (r) => r.startsWith('src/scenes/') && r !== 'src/scenes/boot.js' && r !== 'src/scenes/menu.js';
  const T = [BOOT_GUARD, 'src/main.js', 'src/scenes/boot.js', 'src/scenes/menu.js'];
  const title = reachable(T, (r) => scene(r) || isDevOnly(r), true);
  const all = reachable([...T, 'src/scenes/match.js'], (r) => isDevOnly(r));
  const match = new Set([...reachable(['src/scenes/match.js', 'src/scenes/late.js', 'src/ui/matchhud.js', 'src/sim/index.js'], (r) => isDevOnly(r), true)].filter((r) => !title.has(r)));
  return { title, match, lazy: new Set([...all].filter((r) => !title.has(r) && !match.has(r))) };
}

/** 타이틀까지 받는 src + css (데이터 표는 빼고) → { files, bytes, limit } */
export async function titleBudget() {
  const css = cssGroups(await import(pathToFileURL(abs('src/core/sheets.js')).href));
  const files = [...codeGroups().title, ...css.title].filter((r) => !DATA_FILES.has(r)).sort();
  return { files, bytes: files.reduce((n, r) => n + fs.statSync(abs(r)).size, 0), limit: BUDGET_CODE, margin: MARGIN_CODE, isData: (r) => DATA_FILES.has(r) };
}

function checkNamesAndSize(files, sheets) {
  const sum = { title: 0, match: 0, lazy: 0, data: 0, dev: 0, tool: 0, none: 0 };
  const code = codeGroups();
  const css = sheets ? cssGroups(sheets) : { title: new Set(files.filter((r) => r.endsWith('.css'))), menu: new Set(), match: new Set() };
  for (const r of files) {
    if (r === 'index.html') continue;
    const base = r.split('/').pop();
    // 계약과 다름: roster.json 은 3장이 정한 데이터 파일이라 이름 규칙([a-z0-9_]+.(js|css))에서 뺀다.
    if (!DATA_FILES.has(r) && !/^[a-z0-9_]+\.(js|css)$/.test(base)) report('names', 'FAIL', r, 0, `파일 이름이 [a-z0-9_]+.(js|css) 가 아님 (2.4절)`);
    const size = fs.statSync(abs(r)).size;
    if (DATA_FILES.has(r)) { sum.data += size; continue; }
    if (size > 150 * KB) report('size', 'WARN', r, 0, `${(size / KB).toFixed(0)} KB — 파일 하나가 150 KB 를 넘음`);
    // 계약과 다름: 17.4절의 1.2 MB 는 "타이틀까지의 합" 의 한 줄이다 — 브라우저가 타이틀 앞에서 정말 받는 것만 센다. 경기를 고른 뒤 받는 것(시뮬레이션 ·
    // 경기 장면 · HUD 의 스타일시트), 화면을 열 때 받는 것(메뉴 · 모드 화면 · 경기장 쇼), 받침(src/dev/**)과 실험실 장면은 따로 적는다.
    // 표의 글자 그대로(전부 합쳐 1.2 MB)를 넘으면 WARN 으로 남긴다 — 예산을 정하는 것은 주인의 몫이다.
    const kind = isDevOnly(r) ? 'dev' : code.title.has(r) || css.title.has(r) ? 'title' : code.match.has(r) || css.match.has(r) ? 'match' : code.lazy.has(r) || css.menu.has(r) || r.endsWith('.css') ? 'lazy' : r === VALIDATE ? 'tool' : 'none';      // 누가 다시 들이면 그 묶음에 들어간다
    sum[kind] += size;
  }
  // 계약과 다름: 데이터 세 파일은 17.4절에서 따로 0.35 MB 예산을 가지므로 src+css 1.2 MB 와 파일당 150 KB 에서 빼고 따로 잰다.
  const mb = (n, d = 3) => (n / 1048576).toFixed(d);
  const all = sum.title + sum.match + sum.lazy;
  const dataTotal = sum.data;
  const room = BUDGET_CODE - sum.title;
  if (room < 0) report('size', 'FAIL', 'src+css', 0, `타이틀까지 받는 src+css ${mb(sum.title, 2)} MB — 17.4절의 예산 1.2 MB 를 넘음`);
  else report('size', 'INFO', 'src+css', 0, `타이틀까지 ${mb(sum.title)} MB / 1.2 MB (${sum.title.toLocaleString('en')} 바이트, 여유 ${(room / KB).toFixed(1)} KB) · 경기를 고른 뒤 더 받는 시뮬레이션 · 경기 장면 ${mb(sum.match)} MB · 그 화면을 열 때 받는 메뉴 · 모드 화면 · 경기장 쇼 ${mb(sum.lazy)} MB (데이터 세 파일 ${mb(dataTotal)} MB / 0.35 MB, 받침 · 실험실 ${mb(sum.dev)} MB, 도구만 부르는 검사 ${mb(sum.tool)} MB${sum.none ? `, 아직 아무도 부르지 않는 파일 ${mb(sum.none)} MB` : ''} 는 따로)`);
  if (room >= 0 && room < MARGIN_CODE) report('size', 'WARN', 'src+css', 0, `타이틀 예산의 여유가 ${(room / KB).toFixed(1)} KB — ${MARGIN_CODE / KB} KB 는 비워 둔다. 타이틀 뒤에 쓰는 것은 import() · src/core/sheets.js 로 미룬다`);
  if (all > BUDGET_CODE) report('size', 'WARN', 'src+css', 0, `보통 실행이 받는 src+css 전부 ${mb(all, 2)} MB — 17.4절 표의 글자 그대로(src/** + css/** ≤ 1.2 MB)로는 넘음. 타이틀까지는 ${mb(sum.title, 2)} MB (예산을 어떻게 읽을지는 주인 결정)`);
  if (dataTotal > BUDGET_DATA) report('size', 'FAIL', 'src/data', 0, `데이터 세 파일 ${(dataTotal / 1048576).toFixed(2)} MB — 17.4절의 예산 0.35 MB 를 넘음`);
  const shop = SHOP_FILES.filter(exists), shopTotal = shop.reduce((n, r) => n + fs.statSync(abs(r)).size, 0);
  report('size', shopTotal > BUDGET_SHOP ? 'FAIL' : 'INFO', 'src/data/career', 0, `상점의 표 ${shop.length}개 ${(shopTotal / KB).toFixed(1)} KB / ${BUDGET_SHOP / KB} KB (도전 모드만 받는다)`);
  const career = files.filter(isCareer), bytes = (list) => list.reduce((n, r) => n + fs.statSync(abs(r)).size, 0), tables = bytes(career.filter((r) => r.startsWith('src/data/'))), whole = bytes(career);
  for (const [what, n, top] of [['표(src/data/career)', tables, BUDGET_CAREER_DATA], ['js 전부(표 · 규칙 · 화면)', whole, BUDGET_CAREER]]) report('size', n > top ? 'FAIL' : 'INFO', '도전 모드', 0, `${what} ${(n / KB).toFixed(1)} KB / ${top / KB} KB (타이틀에서 받지 않는다. TOP_SPEC 18.1)`);
  for (const r of shop) if (code.title.has(r) || code.match.has(r)) report('size', 'FAIL', r, 0, '타이틀이나 모든 경기가 받는 길에 있음 — 상점의 표는 도전 모드만 받는다 (SHOP_SPEC 8.1)');
  for (const [what, list, top, when] of [['늦게 받는 훈련 묶음', DRILL_FILES, BUDGET_DRILL, '훈련장을 누를 때 받는다'], ['늦게 받는 도전 모드의 글', BODY_TEXT, BUDGET_BODY_TEXT, '도전 모드를 열 때 받는다']]) {
    const n = bytes(list.filter(exists));
    report('size', n > top ? 'FAIL' : 'INFO', what, 0, `파일 ${list.length}개 ${(n / KB).toFixed(1)} KB / ${top / KB} KB (${when}. GROW_SPEC 11.3)`);
    for (const r of list) if (!exists(r)) report('size', 'FAIL', r, 0, `${what}의 파일이 없음`); else if (code.title.has(r) || code.match.has(r)) report('size', 'FAIL', r, 0, `타이틀이나 모든 경기가 받는 길에 있음. ${when} (GROW_SPEC 11.3)`);
  }
  // 훈련장은 도전 모드의 화면이 열릴 때도 받지 않는다: 부르는 쪽은 import() 로만 부른다
  for (const r of files) if (/^src\/.*\.js$/.test(r) && !DRILL_FILES.includes(r)) for (const t of importTargets(r, true)) if (DRILL_FILES.includes(t)) report('size', 'FAIL', r, 0, `${t} 를 곧바로 들여옴. 훈련 묶음은 누를 때 import() 로 받는다 (GROW_SPEC 11.3)`);
  for (const r of walkFiles('assets/heroes')) {
    if (!r.endsWith('.glb')) continue;
    const size = fs.statSync(abs(r)).size;
    if (size > 600 * KB) report('size', 'WARN', r, 0, `${(size / KB).toFixed(0)} KB — 영웅 GLB 가 600 KB 를 넘음 (17.4절)`);
  }
}

function checkJson() {
  const targets = ['src/data/roster.json', ...walkFiles('assets').filter((r) => /\/index[^/]*\.json$/.test(r)), 'assets/props/layouts.json'];
  for (const r of [...new Set(targets)]) {
    if (!exists(r)) { report('json', 'MISS', r, 0, '파일 없음'); continue; }
    try { JSON.parse(readText(r)); } catch (e) { report('json', 'FAIL', r, 0, `JSON.parse 실패: ${e.message.slice(0, 120)}`); }
  }
}

// ── choreo (20.14절) ──────────────────────────────────────────────────────────

const DOC = 'docs/ARCHITECTURE.md';

/** 문서의 마크다운 표 → [{ h3, sub, header, rows, line, rowLines }] */
function parseDocTables(md) {
  const lines = md.split('\n');
  const tables = [];
  let h3 = '';
  let sub = '';
  const cells = (line) => line.replace(/\\\|/g, '\u0000').trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.replace(/\u0000/g, '|').trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = /^###\s+(\d+(?:\.\d+)*)\b/.exec(line);
    if (h) { h3 = h[1]; sub = ''; continue; }
    if (/^##\s/.test(line)) { h3 = ''; sub = ''; continue; }
    const s = /^\*\*\(([가-힣])\)/.exec(line);
    if (s) { sub = s[1]; continue; }
    if (line.startsWith('|') && i + 1 < lines.length && /^\|\s*:?-{3,}/.test(lines[i + 1])) {
      const t = { h3, sub, header: cells(line), rows: [], rowLines: [], line: i + 1 };
      let j = i + 2;
      while (j < lines.length && lines[j].startsWith('|')) { t.rows.push(cells(lines[j])); t.rowLines.push(j + 1); j++; }
      tables.push(t);
      i = j - 1;
    }
  }
  return tables;
}

const ticks = (cell) => [...String(cell || '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
const firstColTokens = (t) => new Set(t.rows.flatMap((r) => ticks(r[0])));

const CLIP_STOP = new Set(N('act loop state hold sync seg stride free contact hit release grab body move sub at rate windup active recovery takeoff swing'));

function checkChoreo(BALANCE, ENUMS) {
  const need = [DOC, 'src/data/roster.json', 'assets/clips/index.json'];
  for (const f of need) if (!exists(f)) { report('choreo', 'FAIL', f, 0, '파일 없음 — choreo 검사를 할 수 없음'); return; }
  const md = readText(DOC);
  const rosterText = readText('src/data/roster.json');
  let roster, clipIndex;
  try { roster = JSON.parse(rosterText); clipIndex = JSON.parse(readText('assets/clips/index.json')); } catch (e) { report('choreo', 'FAIL', 'src/data/roster.json', 0, `JSON 을 읽지 못함: ${e.message}`); return; }
  const clips = new Set((clipIndex.clips || []).map((c) => c.n));
  const tables = parseDocTables(md);
  const find = (h3, sub, pred = () => true) => tables.filter((t) => t.h3 === h3 && (sub === null || t.sub === sub) && pred(t));
  const one = (label, list) => { if (!list.length) report('choreo', 'FAIL', DOC, 0, `명세 표를 찾지 못함: ${label}`); return list[0] || null; };

  // (가)–(마), 20.6 · 20.9 · 20.10 · 13.5 의 줄
  const tLaunch = one('14.5 (나) LAUNCH_ANIM', find('14.5', '나'));
  const tGuard = one('14.5 (라) GUARD_ANIM', find('14.5', '라'));
  const tArch = one('14.5 (마) DRIBBLE_ANIM · DEFENSE_ANIM', find('14.5', '마'));
  const tImpact = one('20.9 임팩트', find('20.9', null));
  const tCamera = one('20.10 카메라', find('20.10', null));
  const tSummon = one('13.5 소환물', find('13.5', null, (t) => /summonId/.test(t.header[0])));
  const t206 = one('20.6 소환물의 등장 · 행동 · 퇴장', find('20.6', null));
  if (!tLaunch || !tGuard || !tArch || !tImpact || !tCamera || !tSummon || !t206) return;
  const launchRows = firstColTokens(tLaunch);
  const guardRows = firstColTokens(tGuard);
  const archRows = firstColTokens(tArch);
  const impactRows = firstColTokens(tImpact);
  const cameraRows = firstColTokens(tCamera);
  const summonRows = firstColTokens(tSummon);
  const kindWord = { shot: '필살 슛', dribble: '돌파', defense: '수비', save: '세이브' };
  const rows206 = t206.rows.map((r) => ({ text: r[0], toks: new Set(ticks(r[0])) }));

  const sp = BALANCE.special || {};
  const lineOfId = (id) => { const k = rosterText.search(new RegExp(`"id": ?"${id}"`)); return k < 0 ? 0 : rosterText.slice(0, k).split('\n').length; };
  const bad = (s, msg) => report('choreo', 'FAIL', 'src/data/roster.json', lineOfId(s.id), `${s.id}: ${msg}`);
  for (const s of roster.specials || []) {
    const c = s.choreo || {};
    const tableKind = s.kind === 'ultimate' ? 'shot' : s.kind;
    if (!sp[tableKind] || !sp[tableKind][s.archetype]) bad(s, `${s.kind}/${s.archetype} 의 줄이 BALANCE.special.${tableKind} 에 없음`);
    if (!BALANCE.fx || !BALANCE.fx.elements || !BALANCE.fx.elements[s.element]) bad(s, `원소 ${s.element} 의 줄이 BALANCE.fx.elements 에 없음`);
    if (c.launch !== undefined) {
      if (!sp.choreo || !sp.choreo.launch || !sp.choreo.launch[c.launch]) bad(s, `launch ${c.launch} 의 줄이 BALANCE.special.choreo.launch 에 없음 (14.5절 (가))`);
      if (!launchRows.has(c.launch)) bad(s, `launch ${c.launch} 의 줄이 14.5절 (나) 표에 없음`);
    }
    if (c.guard !== undefined && !guardRows.has(c.guard)) bad(s, `guard ${c.guard} 의 줄이 14.5절 (라) 표에 없음`);
    if ((s.kind === 'dribble' || s.kind === 'defense') && !archRows.has(s.archetype)) bad(s, `${s.kind} 원형 ${s.archetype} 의 줄이 14.5절 (마) 표에 없음`);
    if (c.impact !== undefined && !impactRows.has(c.impact)) bad(s, `impact ${c.impact} 의 줄이 20.9절 표에 없음`);
    if (c.camera !== undefined && !cameraRows.has(c.camera)) bad(s, `camera ${c.camera} 의 줄이 20.10절 표에 없음`);
    if (s.summon) {
      if (!summonRows.has(s.summon)) bad(s, `소환물 ${s.summon} 의 줄이 13.5절 소환물 표에 없음`);
      const ok = s.kind === 'ultimate'
        ? rows206.some((r) => r.text.startsWith('궁극기'))
        : rows206.some((r) => r.text.includes(kindWord[s.kind]) && (r.toks.has(s.archetype) || r.toks.has(s.id)));
      if (!ok) bad(s, `소환물이 붙은 ${s.kind}/${s.archetype} 의 등장 · 행동 · 퇴장 줄이 20.6절 표에 없음`);
    }
  }
  for (const sm of roster.summons || []) if (!summonRows.has(sm.id)) report('choreo', 'FAIL', 'src/data/roster.json', lineOfId(sm.id), `소환물 ${sm.id} 의 줄이 13.5절 소환물 표에 없음`);

  // 14장 표의 클립 칸 ↔ index.json
  const overlays = new Set([...md.matchAll(/덧입힘\s*`([a-z_][a-z0-9_]*)`/g)].map((m) => m[1]));
  const summonIds = new Set((roster.summons || []).map((x) => x.id));
  const enumNames = new Set([...ENUMS.LAUNCHES, ...ENUMS.GUARDS, ...ENUMS.IMPACTS, ...ENUMS.CAMERAS, ...ENUMS.STATES, ...ENUMS.KINDS, ...Object.values(ENUMS.ARCHETYPES).flat(), ...ENUMS.ELEMENTS]);
  const wanted = find('14.6', null, (t) => t.header.some((h) => h.includes('바라는 클립 이름')));
  const later = new Set(wanted.flatMap((t) => t.rows.flatMap((r) => ticks(r[1]))));
  const clipCols = [];
  for (const t of tables) {
    let cols = null;
    if (t.h3 === '14.3') cols = t.header.map((h, k) => (h.includes('클립') ? k : -1)).filter((k) => k >= 0);
    else if (t.h3 === '14.4') cols = [1, 2, 3, 4, 5, 6, 7];
    else if (t.h3 === '14.5' && t.sub === '나') cols = [1, 2, 6];
    else if (t.h3 === '14.5' && t.sub === '라') cols = [1, 3];
    else if (t.h3 === '14.5' && t.sub === '마') cols = [1, 2, 3];
    else if (t.h3 === '14.6' && t.header[0].includes('묶음')) cols = [1];
    // CLIP_FALLBACK: "없는 이름" 칸은 빠져도 되는 이름이라 보지 않고, 떨어질 곳("대신" 칸)만 index.json 에 있어야 한다.
    else if (t.h3 === '14.6' && t.header.some((h) => h.includes('없는 이름'))) cols = t.header.map((h, k) => (h.includes('대신') ? k : -1)).filter((k) => k >= 0);
    if (cols && cols.length) clipCols.push({ t, cols });
  }
  if (!clipCols.length) { report('choreo', 'FAIL', DOC, 0, '14장의 클립 표를 찾지 못함'); return; }
  const reported = new Set();
  for (const { t, cols } of clipCols) {
    t.rows.forEach((row, ri) => {
      for (const k of cols) {
        for (const tok of ticks(row[k])) {
          if (!/^[a-z][a-z0-9_]*$/.test(tok) || CLIP_STOP.has(tok) || overlays.has(tok) || summonIds.has(tok) || later.has(tok)) continue;
          if (clips.has(tok) || enumNames.has(tok)) continue;
          const key = `${t.h3}${t.sub}:${tok}`;
          if (reported.has(key)) continue;
          reported.add(key);
          report('choreo', 'FAIL', DOC, t.rowLines[ri], `${t.h3}${t.sub ? ` (${t.sub})` : ''} 표의 클립 '${tok}' 이 assets/clips/index.json 에 없음`);
        }
      }
    });
  }
}

// ── 규칙: 판의 번호와 설치하는 앱의 이음새 (POLISH_SPEC 11.1) ────────────────────

/** 설치하는 앱(tools/android/host.js)이 넣어 주는 HK_HOST 를 읽는 파일. 나무를 합칠 때 이 줄이 사라지면 앱이 말없이 웹처럼 돈다 */
const HOST_FILES = ['src/main.js', 'src/core/bootguard.js', 'src/core/perfnote.js', 'src/ui/text.js', 'src/ui/screens/career_file.js'];

function checkApp() {
  for (const r of HOST_FILES) if (!exists(r) || !scanJs(readText(r)).code.includes('HK_HOST')) report('app', 'FAIL', r, 0, 'HK_HOST 를 읽는 줄이 없음 (docs/ANDROID.md)');
  const note = 'src/core/perfnote.js', info = 'src/ui/text_modes.js';
  const app = (/PERF_APP\s*=\s*'([^']*)'/.exec(readText(note)) || [])[1], ver = (/'about\.ver':\s*'버전 ([\d.]+)/.exec(readText(info)) || [])[1];
  if (!app || app !== ver) report('app', 'FAIL', note, 0, `PERF_APP '${app}' 이 게임 정보(${info} 의 about.ver)의 버전 '${ver}' 과 다름`);
}

// ── 규칙: 고치기로 한 글 (POLISH_SPEC 8.2 · 8.3 · 5.3 · 5.8) ─────────────────────

/** [시험판 9 에서 고친 묶음, 파일, 남아 있으면 안 되는 옛 글 …]. 새 글과 줄 번호는 8.2 의 표에 있다 */
const OLD_WORDS = [
  ['라', 'src/ui/text.js', '불러오지 못했어요', '버튼', '빠름이면 기력이'],
  ['라', 'src/data/text_hud.js', '크로스가 올라갑니다', '{RUN} 달립니다', '밀어 움직입니다', '단추가 켜집니다', '끝까지 밀면 달립니다'],
  ['라', 'src/data/commentary.js', '슈퍼 세이브', '골은 없었다,'],
  ['라', 'src/data/roster.json', '되받아 치', '내딛으', '끌어 모'],
  ['바', 'src/ui/text_modes.js', '빈 칸'],
  ['바', 'src/data/text_practice.js', '헤딩 슛', '발리 슛'],
  ['마', 'src/data/career/text_screens.js', '빈 칸'],
  ['마', 'src/data/career/loop.js', '줄어들 때 헤딩을'],
  ['마', 'src/ui/text_shop.js', '막아 냅니다'],
  ['마', 'src/data/career/text_missions.js', '막아 내면'],
  ['마', 'src/data/career/wordplay.js', '휘황찬란'],
];

/** 파일 하나의 글자들 → [{ value, line }]. 주석은 빼고 본다 */
function wordsOf(r) {
  const text = readText(r), starts = lineStarts(text);
  if (r.endsWith('.json')) return text.split('\n').map((value, i) => ({ value, line: i + 1 }));
  return scanJs(text).strings.filter((s) => s.kind !== 'regex').map((s) => ({ value: s.value, line: lineOf(starts, s.start) }));
}
const isWords = (r) => r.startsWith('src/') && /\.js(on)?$/.test(r);

/** 화면에 나오는 글만 본다 (주석은 옛 말을 써도 된다) */
function checkWording(files) {
  const say = (who, r, line, msg) => report('wording', 'FAIL', r, line, msg);
  for (const [who, r, ...old] of OLD_WORDS) for (const s of wordsOf(r)) for (const w of old) if (s.value.includes(w)) say(who, r, s.line, `옛 글 '${w}' 이 남아 있음 (POLISH_SPEC 8.2)`);
  if (!readText('src/career/news.js').includes('/선수단 구단/g')) say('마', 'src/career/news.js', 0, "fill() 이 '계주 선수단 구단' 을 '계주 선수단' 으로 줄이지 않음 (POLISH_SPEC 8.2)");
  // 경기 중의 안내는 해요체다
  const hud = readText('src/data/text_hud.js'), hudAt = lineStarts(hud);
  for (const m of hud.matchAll(/'(tip\.[\w.]+)':\s*'([^'\n]*)'/g)) if (/니다\.?$/.test(m[2])) say('라', 'src/data/text_hud.js', lineOf(hudAt, m.index), `${m[1]} 이 '니다' 로 끝남: 경기 중의 안내는 해요체`);
  // 금색 칸에서 떼는 슛의 이름은 '퍼펙트 슛' 하나다
  for (const r of files.filter(isWords)) {
    for (const s of wordsOf(r)) if (s.value.includes('금색') && s.value.includes('강슛')) say(r === 'src/data/text_practice.js' ? '바' : '라', r, s.line, "'금색' 과 '강슛' 이 한 글에 있음: 금색 칸의 슛은 '퍼펙트 슛' (POLISH_SPEC 5.3)");
  }
  // 공의 설명
  const balls = readText('src/data/balls.js'), ballsAt = lineStarts(balls);
  for (const m of balls.matchAll(/\bdesc:\s*'([^'\n]*)'/g)) if (!/니다\.$/.test(m[1])) say('라', 'src/data/balls.js', lineOf(ballsAt, m.index), "공의 설명이 '니다.' 로 끝나지 않음 (POLISH_SPEC 8.3)");
}

// ── 규칙: 도전 모드의 숫자 파일과 단계 (TOP_SPEC 15.4 · 18.5) ─────────────────────

/** season_balance.js 의 SB · WISHES · AWARDS 와 foe_balance.js 의 FB 의 모양. 숫자는 두 묶음이 고쳐도 되지만 모양은 다른 묶음이 읽는다 */
async function checkCareer() {
  const load = (r) => import(pathToFileURL(abs(r)).href), SF = 'src/data/career/season_balance.js', FF = 'src/data/career/foe_balance.js';
  const [{ SB, WISHES, AWARDS, TOP_GOALS }, { FB }, L, LL, { CB }, M, ST] = await Promise.all([SF, FF, 'src/data/career/leagues.js', 'src/data/career/leagues_later.js', 'src/data/career/career_balance.js', 'src/core/store_migrate.js', 'src/career/state.js'].map(load));
  const need = (file, ok, msg) => { if (!ok) report('career', 'FAIL', file, 0, msg); };
  const num = Number.isFinite, int = Number.isInteger, sum = (a) => a.reduce((x, y) => x + y, 0), up = (a) => a.every((v, i) => !i || v > a[i - 1]), nums = (a, n) => Array.isArray(a) && a.length === n && a.every(num), keys = (o, s) => Object.keys(o).sort().join() === s.trim().split(/\s+/).sort().join();
  const clubs = (t) => { const l = [...L.LEAGUES, ...LL.LATER_LEAGUES].find((x) => x.tier === t); return l ? [...L.CLUBS, ...LL.LATER_CLUBS].filter((x, i, a) => x.league === l.id && a.findIndex((y) => y.id === x.id) === i) : []; };
  // 단계: 세 곳이 같은 수를 말한다
  need('src/data/career/leagues.js', ST.LEVEL >= L.OPEN_TIER - 2 && ST.LEVEL === M.SCHEMA.career.level, `state.js 의 LEVEL (${ST.LEVEL}) 이 OPEN_TIER − 2 (${L.OPEN_TIER - 2}) 보다 작거나 store_migrate.js 의 SCHEMA.career.level (${M.SCHEMA.career.level}) 과 다름 (15.4)`);
  need('src/career/state.js', ST.VERSION === M.SCHEMA.career.v, `VERSION ${ST.VERSION} 이 SCHEMA.career.v ${M.SCHEMA.career.v} 와 다름`);
  need('src/data/career/career_balance.js', L.LEAGUES.every((l) => clubs(l.tier).length === CB.tiers[l.tier].n + 1), 'tiers[].n 이 그 리그의 구단 수에서 하나를 뺀 것이 아님');
  // 시험판 11 의 스위치와 단계 (GROW_SPEC 9.1 · 10.5 · 13.5): 켠 것이 저장에 남기는 칸을 옛 앱이 열면 다치므로 LEVEL 이 먼저 오른다
  const LF = 'src/data/career/loop.js', { SHIP } = await load(LF), shipped = (k) => SHIP[k] === true;
  need(LF, ['yard', 'names', 'body', 'sp3', 'third', 'gk'].every((k) => typeof SHIP[k] === 'boolean'), 'SHIP 에 yard · names · body · sp3 · third · gk 가 없음 (GROW_SPEC 10.5)');
  need(LF, !(shipped('yard') || shipped('names')) || ST.LEVEL >= 4, `SHIP.yard · names 를 켜려면 LEVEL 이 4 이상이어야 함 (지금 ${ST.LEVEL})`);
  need(LF, !(shipped('body') || shipped('sp3') || shipped('gk')) || ST.LEVEL >= 5, `SHIP.body · sp3 · gk 를 켜려면 LEVEL 이 5 이상이어야 함 (지금 ${ST.LEVEL})`);
  need(LF, !shipped('third'), 'SHIP.third(셋째 필살기 칸)는 셋을 다시 재어 +3%p 안일 때만 켬 (GROW_SPEC 12.6 의 3번). 통과한 판에서 이 줄을 지운다');
  need('src/data/career/career_balance.js', shipped('body') === (CB.locked.length === 0) && shipped('body') === (CB.soon.length === 0), `CB.locked · CB.soon 은 SHIP.body 를 켜는 판에서 함께 비운다 (지금 SHIP.body ${SHIP.body}, ${CB.locked.length} · ${CB.soon.length})`);
  need('src/data/career/career_balance.js', shipped('gk') === !CB.create.closed.includes('GK'), 'CB.create.closed 의 GK 는 SHIP.gk 를 켜는 판에서 함께 뺀다');
  // def.ext 는 만들어진 선수 모두에게 있다. 규칙이나 sim 이 그것을 더 읽으면 상대까지 달라져 잰 승률이 모두 무너진다 (GROW_SPEC 2.1 · 16장의 R5): 새 몸은 def.body 로만 읽는다
  for (const r of walkFiles('src').filter((x) => /^src\/(sim|career|data\/career)\/.*\.js$/.test(x))) {
    const text = readText(r), n = (scanJs(text).code.match(/\.\s*ext\b/g) || []).length, ok = { 'src/sim/players.js': 2, 'src/career/body.js': 1 }[r] || 0;
    need(r, n <= ok, `def.ext 를 읽는 곳이 ${n}군데 (${ok}군데까지). 새 몸은 def.body 로 읽는다 (GROW_SPEC 16장의 R5)`);
  }
  // SB
  need(SF, keys(SB, 'moves prize cup skip card wish award medal') && keys(SB.cup, 'from to seats foe draw days late crowd final pay pop rep'), 'SB 의 칸이 18.5 와 다름');
  need(SF, Object.values(SB.moves).every((v) => int(v) && v >= 1 && v <= 3) && Object.entries(SB.prize).every(([n, a]) => int(+n) && nums(a, 3)), 'moves · prize');
  const C = SB.cup, tiers = Array.from({ length: C.to - C.from + 1 }, (_, i) => C.from + i);
  for (const [open, row] of Object.entries(C.seats)) need(SF, sum(Object.values(row)) === 8 && Object.keys(row).every((t) => tiers.includes(+t) && +t <= +open), `cup.seats[${open}] 의 자리가 여덟이 아니거나 열리지 않은 단계가 있음`);
  need(SF, L.OPEN_TIER in C.seats, `cup.seats 에 OPEN_TIER ${L.OPEN_TIER} 의 줄이 없음`);
  for (const t of tiers) need(SF, C.foe[t] && sum(Object.values(C.foe[t])) === 100, `cup.foe[${t}] 의 무게가 100 이 아님`);
  for (const [n, d] of Object.entries(C.days)) need(SF, nums(d, 3) && up(d) && d[0] >= 1 && d[2] < +n, `cup.days[${n}] 이 라운드 사이의 세 날이 아님`);
  for (const [r, d] of Object.entries(C.late)) need(SF, nums(d, 3) && up(d) && d[0] >= +r, `cup.late[${r}]`);
  need(SF, nums(C.crowd, 2) && C.final > 0 && C.final <= 1 && num(C.draw) && ['semi', 'second', 'win', 'golden'].every((k) => num(C.pay[k])) && ['second', 'win', 'golden', 'upMul'].every((k) => num(C.pop[k])) && ['second', 'win'].every((k) => num(C.rep[k])), 'cup 의 관중 · 상금 · 인기도 · 평판');
  need(SF, ['from', 'share', 'lastKeep', 'weak'].every((k) => num(SB.skip[k])) && ['from', 'pay', 'grow', 'fame'].every((k) => num(SB.card[k])) && num(SB.wish.from) && nums(SB.wish.pay, 3) && num(SB.wish.popHard) && ['from', 'play', 'pop', 'young'].every((k) => num(SB.award[k])) && ['bronze', 'silver', 'gold'].every((k) => int(SB.medal[k])), 'skip · card · wish · award · medal 의 칸');
  need(SF, WISHES.length === 13 && WISHES.every((w, i) => w.id === `V${String(i + 1).padStart(2, '0')}` && [0, 1, 2].includes(w.lv) && [undefined, 'cup', 'rival', 'last'].includes(w.when) && [w.n, ...(w.by ? ['FW', 'MF', 'DF', 'GK'].map((r) => w.by[r]) : [])].filter((x, k) => k || !w.by).every((x) => x && tiers.every((t) => int(x[t])))), 'WISHES 의 줄 (5.2)');
  need(SF, AWARDS.length === 7 && new Set(AWARDS).size === 7 && TOP_GOALS.length === 6, 'AWARDS 일곱 · TOP_GOALS 여섯');
  // FB
  need(FF, keys(FB, 'mixBy hardAdd softMul step doze stylePow shape star cup') && keys(FB.cup, 'band mix own goals'), 'FB 의 칸이 18.5 와 다름');
  const share = (v) => num(v) && v >= 0 && v <= 1 && Math.abs(v / FB.step - Math.round(v / FB.step)) < 1e-9;
  for (const [t, rows] of Object.entries(FB.mixBy)) need(FF, up(rows.map((r) => r[0])) && rows[rows.length - 1][0] === clubs(+t).length && rows.every((r) => share(r[1])), `mixBy[${t}] 가 그 리그의 끝 순위까지 덮지 않거나 몫이 ${FB.step} 의 눈금이 아님`);
  need(FF, [FB.hardAdd, FB.doze.first, FB.doze.second, ...FB.cup.mix].every(share) && num(FB.softMul) && clubs(4).some((c) => c.id === FB.doze.club), 'hardAdd · softMul · doze · cup.mix');
  need(FF, keys(FB.shape, 'press counter short long body trick') && Object.values(FB.shape).every((a) => nums(a, 5) && sum(a) === 0), 'shape 는 색깔 여섯마다 자리 다섯의 합이 0');
  need(FF, FB.cup.band.length === 3 && FB.cup.band.every((b) => nums(b, 2) && b[0] < b[1]) && FB.cup.mix.length === 3 && Object.values(FB.cup.own).every(({ cut = 0, ...o }) => [0, 1, 2, 3].includes(cut) && keys(o, 'band mix') && o.band.length === 3 && o.band.every((b) => nums(b, 2) && b[0] < b[1]) && o.mix.length === 3 && o.mix.every(share)) && num(FB.cup.goals) && Object.values(FB.stylePow).every(num) && ['tier', 'up', 'rest'].every((k) => num(FB.star[k])), 'cup.band · cup.mix · stylePow · star');
}

// ── 규칙: 화면 글꼴에 있는 음절 ─────────────────────────────────────────────────

/**
 * 화면 글꼴 두 벌은 게임의 글에 나온 음절만 가진다(tools/pipeline/menu_fonts.py). 거기 없는 음절을 글에 쓰면 그 한 글자만 시스템 글꼴로 보인다.
 * 없는 음절은 src/ui/rarefont.js 의 RARE 에 한 비트씩 적혀 있다 (차례는 KS X 1001). 그 길로 더 받는 것은 사람이 지은 이름뿐이다.
 */
function checkGlyphs(files) {
  const bits = Buffer.from((/const RARE = '([^']+)'/.exec(readText('src/ui/rarefont.js')) || [])[1] || '', 'base64'), dec = new TextDecoder('euc-kr'), have = new Set();
  if (!bits.length) { report('glyph', 'FAIL', 'src/ui/rarefont.js', 0, 'RARE 를 읽지 못함'); return; }
  for (let i = 0; i < 25 * 94; i++) if (!(bits[i >> 3] & (1 << (i & 7)))) have.add(dec.decode(new Uint8Array([0xB0 + Math.floor(i / 94), 0xA1 + (i % 94)])));
  for (const r of files.filter(isWords)) {
    for (const s of wordsOf(r)) {
      const no = [...new Set(s.value)].filter((c) => c >= '\uAC00' && c <= '\uD7A3' && !have.has(c));
      if (no.length) report('glyph', 'FAIL', r, s.line, `화면 글꼴에 없는 음절 ${no.join(' ')}: '${s.value.slice(0, 40)}'. 다른 말로 쓰거나 menu_fonts.py 를 다시 돌린다`);
    }
  }
}

// ── 실행 ──────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = { require: null, json: null, pack: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--require') opts.require = argv[++i];
    else if (a === '--json') opts.json = argv[++i];
    else if (a === '--pack') opts.pack = argv[++i];
    else if (a === '-h' || a === '--help') opts.help = true;
    else throw new Error(`모르는 인자: ${a}`);
  }
  if (opts.require !== null && !MILESTONES.includes(opts.require)) throw new Error(`--require 는 ${MILESTONES.join('|')} 중 하나: ${opts.require}`);
  if (opts.pack !== null && !PACKS.includes(opts.pack)) throw new Error(`--pack 은 ${PACKS.join('|')} 중 하나: ${opts.pack}`);
  return opts;
}

function safely(rule, file, fn) {
  try { fn(); } catch (e) { report('check', 'FAIL', file, 0, `${rule} 검사 중 예외: ${e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e}`); }
}

export async function runCheck({ require: required = null, pack = null } = {}) {
  results.length = 0;
  const files = [...(exists('index.html') ? ['index.html'] : []), ...walkFiles('css'), ...walkFiles('src')];
  let BALANCE = {}, ENUMS = null;
  try { ({ BALANCE } = await import(pathToFileURL(abs('src/data/balance.js')).href)); } catch (e) { report('check', 'FAIL', 'src/data/balance.js', 0, `읽지 못함: ${e.message}`); }
  try { ENUMS = await import(pathToFileURL(abs('src/data/enums.js')).href); } catch (e) { report('check', 'FAIL', 'src/data/enums.js', 0, `읽지 못함: ${e.message}`); }

  for (const r of files) {
    if (r === 'index.html') { safely('html', r, () => checkHtml(r, readText(r))); continue; }
    if (r.endsWith('.js') && r.startsWith('src/')) safely('js', r, () => checkJsFile(r, readText(r)));
    else if (r.endsWith('.css')) safely('css', r, () => checkCssFile(r, readText(r)));
  }
  if (!exists('index.html')) report('html', required ? 'FAIL' : 'MISS', 'index.html', 0, `파일 없음 (담당 ${ownerOf('index.html')})`);
  safely('exports', '', () => checkExports(required));
  safely('node-load', '', () => checkNodeLoad(required));
  let sheets = null;
  try { sheets = await import(pathToFileURL(abs('src/core/sheets.js')).href); } catch (e) { report('check', 'FAIL', 'src/core/sheets.js', 0, `읽지 못함: ${e.message}`); }
  if (sheets) safely('html', 'src/core/sheets.js', () => checkSheets(sheets));
  safely('size', '', () => checkNamesAndSize(files, sheets));
  safely('json', '', () => checkJson());
  if (ENUMS) safely('choreo', '', () => checkChoreo(BALANCE, ENUMS));
  safely('app', '', () => checkApp());
  safely('wording', '', () => checkWording(files));
  safely('glyph', '', () => checkGlyphs(files));
  try { await checkCareer(); } catch (e) { report('check', 'FAIL', '', 0, `career 검사 중 예외: ${e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e}`); }
  for (const [r, msg] of ownerFaults(exists)) report('owner', 'FAIL', r, 0, `${msg} (tools/owners.mjs, GROW_SPEC 13.3)`);
  if (pack !== null) for (const x of results) { const who = x.level === 'FAIL' && packOf(x.file); if (who && who !== pack && (pack === '0' || who !== '합')) { x.level = 'INFO'; x.msg = `[${who} 의 파일] ${x.msg}`; } }

  // M5: sim-order · console · text 의 WARN 도 0 이어야 한다 (18.4절)
  if (required === 'M5') for (const x of results) if (x.level === 'WARN' && ['sim-order', 'console', 'text'].includes(x.rule)) { x.level = 'FAIL'; x.msg += ' (M5 는 WARN 0)'; }
  results.sort((a, b) => RULES.indexOf(a.rule) - RULES.indexOf(b.rule) || LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
  return { files, results: results.slice() };
}

function printReport(files, res, required) {
  const out = [];
  out.push(`check: 파일 ${files.length}개 (index.html ${files.includes('index.html') ? 1 : 0} · css ${files.filter((f) => f.startsWith('css/')).length} · src ${files.filter((f) => f.startsWith('src/')).length})${required ? ` · --require ${required}` : ''}`);
  for (const x of res) out.push(`${x.level} ${x.rule}  ${x.file}${x.line ? `:${x.line}` : ''}  ${x.msg}`);
  out.push('');
  out.push('규칙별 개수 (FAIL · WARN · MISS · INFO):');
  for (const rule of RULES) {
    const c = LEVELS.map((lv) => res.filter((x) => x.rule === rule && x.level === lv).length);
    out.push(`  ${rule.padEnd(15)} ${c.join(' · ')}`);
  }
  const fails = res.filter((x) => x.level === 'FAIL').length;
  const warns = res.filter((x) => x.level === 'WARN').length;
  const miss = res.filter((x) => x.level === 'MISS').length;
  out.push(`합계: FAIL ${fails} · WARN ${warns} · MISS ${miss}${miss && !required ? '  (MISS = 아직 없는 파일. --require Mx 를 주면 그 이정표까지는 FAIL 로 센다)' : ''}`);
  process.stdout.write(out.join('\n') + '\n');
  return fails;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { process.stdout.write('node tools/check.mjs [--require M0|M1|M2|M3|M4|M5] [--json <파일>] [--pack 가|나|다|라|마|바|재|0]\n'); return 0; }
  const { files, results: res } = await runCheck({ require: opts.require, pack: opts.pack });
  const fails = printReport(files, res, opts.require);
  if (opts.json) fs.writeFileSync(path.resolve(opts.json), JSON.stringify({ v: 1, files, results: res }, null, 1) + '\n');
  return fails ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (e) => { process.stderr.write(`check: ${e.message}\n`); process.exitCode = 2; });
}
