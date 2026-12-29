#!/usr/bin/env node
// tools/owners.mjs — 시험판 11 을 만드는 여섯 묶음과 재기 담당의 파일 주인 표 (docs/GROW_SPEC.md 13.3). 담당 합치는 사람.
//   node tools/owners.mjs                       표를 보인다. 두 주인이 있는 파일, 없는 파일이 있으면 실패(1)
//   node tools/owners.mjs --of <파일> …          그 파일의 주인
//   node tools/owners.mjs --pack 가 --against <시작한 나무>      내 나무에서 바뀐 파일이 모두 내 것인가. 남의 파일을 고쳤으면 실패(1)
// 표에 줄이 없는 파일은 모두 합치는 사람(합)의 것이고 묶음들은 읽기만 한다. 고쳐야 하면 REQUESTS.md 에 파일:줄, 바꿀 글, 까닭을 적는다. check.mjs 도 이 표를 읽는다 (--pack).

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const all = (dir, names, ext = '.js') => names.trim().split(/\s+/).map((n) => `${dir}/${n}${n.includes('.') ? '' : ext}`);
const T = 'tools/career';

export const OWNERS = Object.freeze({
  // 몸: 능력치의 셈과 표, 경기가 읽는 줄의 값 (2장 · 7장)
  가: ['src/career/body.js', 'src/data/career/body_balance.js', ...all('src/sim', 'players acthelp shoot actions physics combat'), ...all(T, 'attr_proof ability_proof ability_kit', '.mjs')],
  // 규칙과 저장: 배우기와 숙련, 상, 저장 (3장 · 4.3 · 9장)
  나: [...all('src/career', 'state ability growth match attrs loop gear season'), ...all('src/data/career', 'career_balance loop'), 'src/core/store_migrate.js', 'src/sim/specials/request.js',
    ...all(T, 'career_proof compat_proof file_proof store_proof gear_proof goods_check', '.mjs'), `${T}/saves/`],
  // 훈련 놀이 (4장)
  다: [...all('src/ui', 'drills practice index flow'), ...all('src/ui/screens', 'drill practice'), 'src/gfx/drillkit.js', 'src/data/text_drills.js', 'css/drill.css', 'src/sim/debug.js', `${T}/drill_proof.mjs`],
  // 골키퍼의 손 (5장)
  라: [...all('src/sim', 'human_gk keeper switching input rules'), 'src/sim/ai/index.js', ...all('src/career', 'rating counter'), ...all('src/data/career', 'missions text_missions'), 'tools/simtest/gk_hand.mjs'],
  // 생김새와 이름, 마디의 그림과 소리 (6장 · 2.4)
  마: [...all('src/data/career', 'people names look_paint'), ...all('src/career', 'gen names'), 'src/data/playerdef.js', ...all('src/gfx/chars', 'generic generic_paint'), ...all('src/ui/screens', 'career_parts career_create'), 'src/ui/career_art.js',
    ...all('src/gfx/fx', 'index trails shotfx'), ...all('src/audio', 'index sfx_match matchfx'), ...all(T, 'gen_proof generic_shots wordplay_check build_avoid playerdef_proof', '.mjs')],
  // 화면과 컷인 (8장)
  바: [...all('src/ui', 'career misline hud hudhelp touch cutin_frame cutin_art text text_body'), ...all('src/ui/screens', 'career_player career_body career_abil career_hub career_shop career_post career_prematch'),
    'src/gfx/portrait.js', 'src/data/career/text_career.js', ...all('css', 'career cutin hud touch', '.css')],
  // 재기 담당 (12장)
  재: [...all(T, 'real_sim human_setup econ_sim career_sim mission_sim ability_same match_cache climb style_proof star_proof grown bot shop_bot measured.json climb_base.json mission_rates.json', '.mjs'), 'tools/simtest/humanplay.mjs'],
});
/** 이번에 생기는 파일: 아직 없어도 된다 (0단계가 빈 틀을 모두 만들었으므로 지금은 없다) */
export const NEW_FILES = new Set([]);
/** 어느 묶음의 줄에도 들어올 수 없는 것: 고치면 다른 묶음의 셈과 잰 값이 함께 움직인다. 꼭 고쳐야 하면 합치는 사람에게 부탁한다. src/sim 의 나머지는 가 · 나 · 다 · 라가 자기 줄만 고친다 */
export const FROZEN = Object.freeze([/^src\/sim\/(ability|clock|core|drama|events|fallback|hazards|index|match|step|time)\.js$/, /^src\/sim\/ai\/(field|gk|spuse|team|util)\.js$/, /^src\/sim\/specials\/(?!request\.js$)/, /^src\/data\/balance\w*\.js$/, /^src\/data\/abilities\.js$/, /^src\/career\/rng\.js$/]);

/** 그 파일의 주인 → '가' … '바' | '재' | '합' */
export function packOf(r) {
  for (const [who, list] of Object.entries(OWNERS)) if (list.some((x) => (x.endsWith('/') ? r.startsWith(x) : x === r))) return who;
  return '합';
}

/** 표가 맞는가 → 틀린 것들. exists(길) 은 부르는 쪽이 준다 */
export function ownerFaults(exists) {
  const seen = new Map(), out = [];
  for (const [who, list] of Object.entries(OWNERS)) for (const r of list) {
    if (seen.has(r)) out.push([r, `주인이 둘이다: ${seen.get(r)} · ${who}`]);
    seen.set(r, who);
    if (FROZEN.some((re) => re.test(r))) out.push([r, `묶음이 가질 수 없는 파일이 ${who} 의 줄에 있다`]);
    if (!r.endsWith('/') && !NEW_FILES.has(r) && !exists(r)) out.push([r, `${who} 의 파일이 없다`]);
  }
  return out;
}

const SKIP = /(^|\/)(node_modules|\.git|\.work|REQUESTS\.md)(\/|$)/;
/** 두 나무에서 다른 파일들. assets 와 docs/img 는 같은 파일(hard link)이면 읽지 않는다 */
export function changed(root, base) {
  const list = (top) => { const out = new Map(), go = (d) => { for (const e of fs.readdirSync(path.join(top, d), { withFileTypes: true })) { const r = d ? `${d}/${e.name}` : e.name; if (SKIP.test(r)) continue; if (e.isDirectory()) go(r); else if (e.isFile()) out.set(r, fs.statSync(path.join(top, r))); } }; go(''); return out; };
  const a = list(root), b = list(base), sha = (top, r) => crypto.createHash('sha1').update(fs.readFileSync(path.join(top, r))).digest('hex');
  return [...new Set([...a.keys(), ...b.keys()])].filter((r) => { const x = a.get(r), y = b.get(r); return !x || !y || (x.ino !== y.ino && (x.size !== y.size || sha(root, r) !== sha(base, r))); }).sort();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
  let bad = 0;
  if (process.argv.includes('--of')) for (const r of process.argv.slice(process.argv.indexOf('--of') + 1)) console.log(`${packOf(r)}${FROZEN.some((re) => re.test(r)) ? ' (부탁만 한다)' : ''}  ${r}`);
  else if (arg('--against')) {
    const who = arg('--pack'); if (who !== '합' && !OWNERS[who]) { console.error('--pack 은 가 나 다 라 마 바 재 합 가운데 하나다'); process.exit(2); }
    const list = changed(ROOT, path.resolve(arg('--against')));
    for (const r of list) { const o = packOf(r), ok = o === who; if (!ok) bad += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${o}  ${r}`); }
    console.log(`바뀐 파일 ${list.length}개, 남의 것 ${bad}개`);
  } else {
    for (const [who, list] of Object.entries(OWNERS)) console.log(`${who}  ${list.length}개  ${list.join(' ')}`);
    for (const [r, msg] of ownerFaults((x) => fs.existsSync(path.join(ROOT, x)))) { bad += 1; console.log(`FAIL ${r}: ${msg}`); }
    console.log(`틀린 줄 ${bad}개`);
  }
  process.exit(bad ? 1 : 0);
}
