#!/usr/bin/env node
// tools/owners.mjs — 시험판 10 을 만드는 여섯 묶음의 파일 주인 표 (docs/TOP_SPEC.md 18.3). 담당 합치는 사람.
//   node tools/owners.mjs                       표를 보인다. 두 주인이 있는 파일, 없는 파일이 있으면 실패(1)
//   node tools/owners.mjs --of <파일> …          그 파일의 주인
//   node tools/owners.mjs --pack 가 --against <시작한 나무>      내 나무에서 바뀐 파일이 모두 내 것인가. 남의 파일을 고쳤으면 실패(1)
// 표에 줄이 없는 파일은 모두 합치는 사람(합)의 것이고 여섯 묶음은 읽기만 한다. 고쳐야 하면 REQUESTS.md 에 파일:줄, 바꿀 글, 까닭을 적는다. check.mjs 도 이 표를 읽는다 (--pack).

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const all = (dir, names, ext = '.js') => names.trim().split(/\s+/).map((n) => `${dir}/${n}${n.includes('.') ? '' : ext}`);
const T = 'tools/career';

export const OWNERS = Object.freeze({
  // 시즌과 컵의 규칙
  가: [...all('src/career', 'cup stake season match transfer quest book table fixtures loop counter style gear'),              // style · gear 는 통산을 세는 줄만 (3.6)
    ...all('src/data/career', 'season_balance specials'), ...all(T, 'cup_proof career_proof league_proof join_proof career_bot career_sim gear_proof league_base.json', '.mjs')],
  // 리그와 세기
  나: [...all('src/career', 'quicksim gen ability missions'), ...all('src/data/career', 'career_balance foe_balance leagues leagues_later club_style missions loop gear wordplay clubs_top'),
    ...all(T, 'real_sim mission_sim econ_sim bot climb match_cache style_proof star_proof wordplay_check gen_proof climb_base.json human_setup shop_bot measure_matches old_missions harness.html harness.js harness_node.js', '.mjs')],
  // 구장과 하늘
  다: [...all('src/gfx/stage', 'venue standplans stands boards crowd crowdmood lights sky ambient arena weather jumbo shapes'), 'src/gfx/stage.js', 'src/gfx/camera.js', 'src/gfx/camera/shots.js',
    ...all('src/gfx/chars', 'markers generic generic_paint'), 'src/data/career/venues.js', ...all('src/audio', 'stands stands_table'), 'assets/tex/stands/ads_town.webp', 'assets/tex/stands/ads_nation.webp',
    ...all('tools/stands', 'ads sight_check', '.mjs'), ...all('tools', 'steady hitch stadium_check', '.mjs'), ...all(T, 'venue_check generic_shots', '.mjs'), 'tools/simtest/audio_files_test.mjs'],
  // 도전 모드의 화면
  라: [...all('src/ui/screens', 'career_hub career_league career_parts career_post career_prematch career_season_end career_slots career_book career_player career_cup halftime'),
    ...all('src/ui', 'career_art hud misline'), 'css/career.css'],
  // 신문과 글
  마: ['src/career/news.js', ...all('src/data/career', 'news_text text_career text_screens text_missions text_cup text_top'), ...all('src/ui/screens', 'career_news career_sign'), 'css/career_front.css'],
  // 저장과 흐름
  바: ['src/career/state.js', ...all('src/core', 'store_migrate store_file store store_carry store_wire'), ...all('src/ui', 'career career_view practice'),                // practice 는 기록의 at 만 (13.5)
    ...all('src/ui/screens', 'career career_file career_save menu'), ...all(T, 'compat_proof file_proof store_proof flow_proof hooked_proof hookup_check', '.mjs'), `${T}/saves/`],
});
/** 이번에 생기는 파일: 아직 없어도 된다 */
export const NEW_FILES = new Set([`${T}/cup_proof.mjs`, `${T}/star_proof.mjs`, 'assets/tex/stands/ads_town.webp', 'assets/tex/stands/ads_nation.webp']);
/** 0단계 뒤에는 합치는 사람도 고치지 않는 것: 고치면 잰 값이 모두 낡는다 */
export const FROZEN = Object.freeze([/^src\/sim\//, /^src\/data\/balance\w*\.js$/, /^src\/data\/abilities\.js$/, /^src\/career\/rng\.js$/]);

/** 그 파일의 주인 → '가' … '바' | '합' */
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
    if (FROZEN.some((re) => re.test(r))) out.push([r, `0단계 뒤에는 아무도 고치지 않는 파일이 ${who} 의 줄에 있다`]);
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
  if (process.argv.includes('--of')) for (const r of process.argv.slice(process.argv.indexOf('--of') + 1)) console.log(`${packOf(r)}${FROZEN.some((re) => re.test(r)) ? ' (고치지 않는다)' : ''}  ${r}`);
  else if (arg('--against')) {
    const who = arg('--pack'); if (who !== '합' && !OWNERS[who]) { console.error('--pack 은 가 나 다 라 마 바 합 가운데 하나다'); process.exit(2); }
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
