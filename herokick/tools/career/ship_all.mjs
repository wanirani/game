// tools/career/ship_all.mjs — 증거 도구가 '모두 내보낸 판' 또는 '모두 끈 판' 을 잰다: src/data/career/loop.js 의 SHIP 표만 메모리에서 바꿔 읽는다 (파일은 고치지 않는다). 담당 career.
//   import { ship } from './ship_all.mjs';  ship('on' | 'off' | 'tree', { hunt: false });     둘째 값은 그 줄만 다르게.      다른 모듈을 읽기 앞에 한 번. 'tree' 는 트리에 적힌 그대로
//   SHIP_ALL=on node --import ./tools/career/ship_all.mjs tools/career/career_proof.mjs     다른 증거 도구를 고치지 않고 그 판에서 돌린다
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLOCK = /export const SHIP = Object\.freeze\(\{[\s\S]*?\n\}\);/;

export function shipText(mode, more = {}) {
  const on = mode === 'on';
  const ids = [...fs.readFileSync(path.join(ROOT, 'src/data/abilities.js'), 'utf8').matchAll(/\{ id: '(ab_[a-z]+)', cat:/g)].map((m) => m[1]);
  const row = { leagues: true, abil: on ? ids : [], gear: on ? ['bt', 'ar', 'tt', 'sk'] : [], hats: on, kits: on, lessons: on, special: on, sponsor: on, sets: on, hunt: on, titles: on, nearest: on, ...more };
  return `const FULL = ${JSON.stringify(row)}; export const SHIP = Object.freeze({ ...FULL, abil: Object.freeze(FULL.abil), gear: Object.freeze(FULL.gear) });`;
}

export function ship(mode, more = {}) {
  if (mode === 'tree') return;
  registerHooks({
    load(url, context, next) {
      const r = next(url, context);
      if (!/\/src\/data\/career\/loop\.js(\?|$)/.test(url)) return r;
      const src = String(r.source);
      if (!BLOCK.test(src)) throw new Error('ship_all: SHIP 표를 찾지 못했다');
      return { ...r, source: src.replace(BLOCK, shipText(mode, more)) };
    },
  });
}

// on-hunt = 모자 사냥만 끈 켠 판: 스페셜의 차례가 시험판 7 과 같아 옛 규칙과 경기마다 견줄 수 있다 (league_proof)
if (process.env.SHIP_ALL === 'on-hunt') ship('on', { hunt: false }); else if (process.env.SHIP_ALL) ship(process.env.SHIP_ALL);
