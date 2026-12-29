// tools/career/ship_all.mjs — 증거 도구가 '모두 내보낸 판' 또는 '모두 끈 판' 을 잰다: src/data/career/loop.js 의 SHIP 표만 메모리에서 바꿔 읽는다 (파일은 고치지 않는다). 담당 career.
//   import { ship } from './ship_all.mjs';  ship('on' | 'off' | 'tree', { hunt: false });     둘째 값은 그 줄만 다르게.      다른 모듈을 읽기 앞에 한 번. 'tree' 는 트리에 적힌 그대로
//   SHIP_ALL=on node --import ./tools/career/ship_all.mjs tools/career/career_proof.mjs     다른 증거 도구를 고치지 않고 그 판에서 돌린다
//   SHIP_ALL=grow · SHIP_ALL=gk    시험판 11 을 미리 켠 판 (docs/GROW_SPEC.md 10.5): 'on' 에 yard names body sp3 을 켜고(gk 는 골키퍼까지) 그 판에서 함께 고칠 값(LEVEL 5, 잠긴 능력치 없음)도 메모리에서 바꾼다.
//     node 의 도구는 위의 줄 그대로, 브라우저의 도구와 serve.mjs 는 SHIP_ALL=grow 를 앞에 붙이기만 하면 된다 (serve.mjs 가 같은 함수로 바꿔 내준다)
//   SHIP_ALL=third   트리에 적힌 그대로에서 잠근 셋째 필살기 칸(SHIP.third)만 연 판. 잠근 동안에도 그 규칙이 성한지 본다: SHIP_ALL=third node --import ./tools/career/ship_all.mjs tools/career/career_proof.mjs
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLOCK = /export const SHIP = Object\.freeze\(\{[\s\S]*?\n\}\);/;
const GROW = ['yard', 'names', 'body', 'sp3'];
/** 시험판 11 의 판에서 SHIP 과 함께 고치는 값: 파일 → [찾는 글, 바꾸는 글] */
const WITH = {
  'src/career/state.js': [[/export const LEVEL = \d+;/, 'export const LEVEL = 5;']],
  'src/core/store_migrate.js': [[/(career: \{ v: \d+, level: )\d+/, '$15']],
  'src/data/career/career_balance.js': [[/(\n {2}soon: )\[[^\]]*\]/, '$1[]'], [/(\n {2}locked: )\[[^\]]*\]/, '$1[]']],
};
const KEEPER = [/(\n {4}closed: )\[[^\]]*\]/, '$1[]'];

export function shipText(mode, more = {}) {
  const grow = mode === 'grow' || mode === 'gk', on = mode === 'on' || grow;
  if (grow) more = { ...Object.fromEntries([...GROW, ...(mode === 'gk' ? ['gk'] : [])].map((k) => [k, true])), ...more };
  const ids = [...fs.readFileSync(path.join(ROOT, 'src/data/abilities.js'), 'utf8').matchAll(/\{ id: '(ab_[a-z]+)', cat:/g)].map((m) => m[1]);
  const row = { leagues: true, abil: on ? ids : [], gear: on ? ['bt', 'ar', 'tt', 'sk'] : [], hats: on, kits: on, lessons: on, special: on, sponsor: on, sets: on, hunt: on, titles: on, nearest: on, yard: false, names: false, body: false, sp3: false, third: false, gk: false, ...more };
  return `const FULL = ${JSON.stringify(row)}; export const SHIP = Object.freeze({ ...FULL, abil: Object.freeze(FULL.abil), gear: Object.freeze(FULL.gear) });`;
}

/** 파일 하나의 글을 그 판의 것으로 → 바뀐 글 | null (바꿀 것이 없는 파일) */
export function asShipped(rel, src, mode, more = {}) {
  if (rel === 'src/data/career/loop.js') {
    if (!BLOCK.test(src)) throw new Error('ship_all: SHIP 표를 찾지 못했다');
    if (mode === 'third') return src.replace(/(\n {2}third: )\w+/, '$1true');
    return src.replace(BLOCK, shipText(mode, more));
  }
  const list = mode === 'grow' || mode === 'gk' ? WITH[rel] : null;
  if (!list) return null;
  return [...list, ...(mode === 'gk' && rel.endsWith('career_balance.js') ? [KEEPER] : [])].reduce((s, [a, b]) => { if (!a.test(s)) throw new Error(`ship_all: ${rel} 에 ${a} 가 없다`); return s.replace(a, b); }, src);
}

let shipped = false;      // 한 번만 바꾼다: --import 와 SHIP_ALL 로 이미 켰으면 도구가 제 손으로 부르는 ship 은 지나간다 (환경 변수가 이긴다)
export function ship(mode, more = {}) {
  if (mode === 'tree' || shipped) return;
  shipped = true;
  registerHooks({
    load(url, context, next) {
      const r = next(url, context);
      const rel = (/\/(src\/(?:data\/career|career|core)\/\w+\.js)(?:\?|$)/.exec(url) || [])[1];
      const text = rel ? asShipped(rel, String(r.source), mode, more) : null;
      return text === null ? r : { ...r, source: text };
    },
  });
}

// on-hunt · grow-hunt = 모자 사냥만 끈 켠 판: 스페셜의 차례가 시험판 7 과 같아 옛 규칙과 경기마다 견줄 수 있다 (league_proof)
const LESS = /^(\w+)-hunt$/.exec(process.env.SHIP_ALL || '');
if (LESS) ship(LESS[1], { hunt: false }); else if (process.env.SHIP_ALL) ship(process.env.SHIP_ALL);
