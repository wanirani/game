#!/usr/bin/env node
// tools/career/wordplay_check.mjs — 말장난 이름(src/data/career/wordplay.js)을 검사한다. 담당 career.
//   node tools/career/wordplay_check.mjs                      모두 본다. 하나라도 어긋나면 FAIL 과 종료값 1
//   node tools/career/wordplay_check.mjs --list               이름을 모두 적는다 (갈래 · 길이 · 드문 음절)
//   node tools/career/wordplay_check.mjs --near <평문 목록>    이름마다 소리가 가장 가까운 진짜 이름을 적는다 (사람이 눈으로 볼 것)
//   node tools/career/wordplay_check.mjs --build <평문 목록>   진짜 이름의 목록을 해시로 바꿔 이 파일의 REAL 에 적는다
// 진짜 이름의 평문은 저장소에 넣지 않는다 (build_avoid.mjs 와 같은 규칙). 목록 한 줄: 갈래|이름|이름 …  갈래 = league comp award paper brand club code player
//
// 겹침을 보는 자
//   같다      빈칸 · 문장 부호 · 발음 부호 · 큰 글자를 가리지 않는다. 앞뒤의 FC 는 떼고도 본다
//   소리      한글은 된소리와 예사소리, ㅐ와 ㅔ, ㅚ ㅙ ㅞ 를 같게 보고 받침을 뒤로 이어 읽은 꼴도 본다 (글자만 바꾼 같은 이름을 잡는다)
//   들어 있다  한글 세 글자 이상, 로마자 다섯 글자 이상인 진짜 이름이 통째로 들어 있으면 안 된다. 그보다 짧은 것(성 · 도시 두 글자)은 --near 로 사람이 본다

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(SELF), '../..');
const use = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || ''; };

// 진짜 이름의 해시 (앞 다섯 바이트를 이어 붙인 것). --build 가 적는다. 손으로 고치지 않는다
const REAL = {
  name: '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',
  code: 'ABqQDIIIajPUIgiJOVYmCY3uEMoMnGzuyBGDEfV/EqxcKoIVuDk3IhtuFFAsG/X7tEwcvw0T4h0kuSN7KJx6HcEwqimkNTCqy+JHMWSoeecxgth2yzKRqufTNXxa8LY11jBK/DZkfqL8OkDn37I6xUu4cT6p/SDAPs3+kSk/ECacZEGdobZnQhd9uERCbJ5WCELafwXPRWOkz05If24ZmEoqbnueSvV6qLFMWrVeoEx0SlesUqm+Cn5YrB04pFmbTEP5X6Bysp1f6K11EWTK7rXCZi+RkRRmezr+HGaFFe1EZtv0ezhog91h3GtIq+8ebMoNz2xttn706m65zWT5cLvEXuly1ISvlHRw7ulpdtv7r3F30j1783ntCdw6egn/pnd9wAtImoFvblnUhIxKcl6HTSZZ/4q8p3YOiw1qmr2RY2Wy+pW8xnp3lrXuc2WXXAXLL5pgvVUjmwhtbM2cT8bibJ054772oubpokWm/itmu6iHDz49rqv1AJOwUaexxLDndvPXsalexIKyn/XGSbaT7bRauzvewlO7rTWO0cGYHDeLxIrDaSnKLSZqM8to1jB5z2qIgbvTcGGEmNXlxj1/24ljb8PcU33TEtyqdh3L4oPb9zDkDcKJnOT4Xdy75rceUFHoRjqHe+ndFNX56hsQiJjqs8lwJ+rHk+dp7G6ivifuOBvcPO9Fjcdv8ZqGs83xpTGFffQ97/OF9T1KP0n3YCX6AvhOpXBt+Lh+V/X/gloyFv/genXI',
};

// ── 글자꼴 ────────────────────────────────────────────────────────────────────

const plain = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toUpperCase().replace(/[^0-9A-Z가-힣]/g, '');
const noFc = (t) => t.replace(/^(FC|에프씨|에프시)(?=..)/, '').replace(/(FC|에프씨|에프시)$/, '') || t;
const hangul = (c) => c >= '가' && c <= '힣';
const LEAD = [0, 0, 2, 3, 3, 5, 6, 7, 7, 9, 9, 11, 12, 12, 14, 15, 16, 17, 18];                    // ㄲ→ㄱ ㄸ→ㄷ ㅃ→ㅂ ㅆ→ㅅ ㅉ→ㅈ
const VOW = [0, 5, 2, 7, 4, 5, 6, 7, 8, 9, 15, 15, 12, 13, 14, 15, 16, 17, 18, 19, 20];             // ㅐ→ㅔ ㅒ→ㅖ ㅙ ㅚ→ㅞ
const LINK = { 1: 0, 2: 1, 4: 2, 7: 3, 8: 5, 16: 6, 17: 7, 19: 9, 20: 10, 22: 12, 23: 14, 24: 15, 25: 16, 26: 17, 27: 11 };   // 받침이 뒤의 ㅇ 자리로 간다
const split = (c) => { const n = c.charCodeAt(0) - 0xAC00; return [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28]; };
const join = ([a, b, c]) => String.fromCharCode(0xAC00 + a * 588 + b * 28 + c);
/** 소리의 꼴: 받침을 잇고, 된소리와 비슷한 홀소리를 하나로 모은다 */
function sound(t, link = true) {
  const s = Array.from(t).map((c) => (hangul(c) ? split(c) : c));
  for (let i = 0; link && i + 1 < s.length; i++) if (Array.isArray(s[i]) && Array.isArray(s[i + 1]) && s[i + 1][0] === 11 && s[i][2] in LINK) { s[i + 1][0] = LINK[s[i][2]]; s[i][2] = 0; }
  return s.map((x) => (Array.isArray(x) ? join([LEAD[x[0]], VOW[x[1]], x[2]]) : x)).join('');
}
const forms = (t) => { const p = plain(t); return [...new Set([p, sound(p), sound(p, false)])]; };
/** 같은지 볼 때만: FC 를 떼거나 붙인 꼴까지 */
const withFc = (t) => { const p = plain(t), q = noFc(p); return [...new Set([p, q, q + 'FC', 'FC' + q].flatMap(forms))]; };
const BYTES = 5;
const hash = (t) => crypto.createHash('sha256').update('wp:' + t).digest().subarray(0, BYTES).toString('hex');

const readPlain = (file) => {
  if (path.resolve(file).startsWith(ROOT + path.sep)) { console.error('평문 목록은 저장소 밖에 두어야 한다'); process.exit(2); }
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((x) => x && !x.startsWith('#')).flatMap((x) => { const [kind, ...names] = x.split('|'); return names.filter((v) => plain(v)).map((name) => ({ kind, name })); });
};

if (arg('--build') !== null) {
  const set = { name: new Set(), code: new Set() }, list = readPlain(arg('--build'));
  for (const { kind, name } of list) if (kind === 'code') set.code.add(hash(plain(name))); else for (const f of forms(name)) set.name.add(hash(f));
  const pack = (x) => Buffer.from([...x].sort().join(''), 'hex').toString('base64');
  const text = fs.readFileSync(SELF, 'utf8');
  fs.writeFileSync(SELF, text.replace(/\nconst REAL = \{\n.*\n.*\n\};\n/, () => `\nconst REAL = {\n  name: '${pack(set.name)}',\n  code: '${pack(set.code)}',\n};\n`));
  console.log(`진짜 이름 ${list.length}개 → 이름 꼴 ${set.name.size}, 약자 ${set.code.size}`);
  process.exit(0);
}

// ── 자료 ──────────────────────────────────────────────────────────────────────

const W = await use('src/data/career/wordplay.js');
const D = await use('src/data/index.js');
const N = await use('src/career/names.js');
const { BAD_KO, BAD_EN } = await use('src/data/career/name_rules.js');
const { CLUBS, LEAGUES } = await use('src/data/career/leagues.js');
const { STYLES } = await use('src/data/career/styles.js');
const { ABILITIES } = await use('src/data/abilities.js');
const { GEAR, BRANDS } = await use('src/data/career/gear.js');
const { LESSONS, TITLES, TEXT_LOOP } = await use('src/data/career/loop.js');
const { TEXT_CUP } = await use('src/data/career/text_cup.js');            // 칭호 넷의 글은 컵의 글과 함께 산다
const { TOP_CLUBS, topClub } = await use('src/data/career/clubs_top.js');
const { CLUB_STYLE } = await use('src/data/career/club_style.js');
const { getNation } = await use('src/data/career/nations.js');
const { isRare } = await use('src/ui/rarefont.js');
await D.loadData();
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/career/leagues.draft.json'), 'utf8'));
const KEEP = ['kr_l5', 'kr_l6'];                                       // 이름을 그대로 두는 두 리그
const paint = fs.readFileSync(path.join(ROOT, 'src/data/career/look_paint.js'), 'utf8');

const STARS = [...W.WP_STARS, ...W.WP_BENCH], THINGS = [...W.WP_COMPS, ...W.WP_AWARDS, ...W.WP_BOOTS];
const papers = Object.values(W.WP_PAPERS).flat();
const HEADS = TOP_CLUBS.filter((c) => c.star).map((c) => ({ club: c.id, own: !c.star.id, ...(c.star.id ? W.wpStar(c.star.id) : null), ...c.star })), NEWBIES = HEADS.filter((x) => x.own);      // 별 11 과 간판 선수 12, 그 가운데 이 표에서 처음 나오는 사람
const bare = (t) => t.replace(/[.,!?"]/g, '');
/** 화면에 나오는 이름: [어디, 글]. town 은 땅 이름이라 넣지 않는다 */
const shown = [
  ...W.WP_LEAGUES.flatMap((x) => [[x.id, x.name], [x.id, x.short]]),
  ...W.WP_CLUBS.flatMap((x) => [[x.id, x.name], [x.id, x.short], [x.id, x.nick]]),
  ...STARS.flatMap((x) => [[x.id, x.name], [x.id, x.call], [x.id, x.back]]),
  ...THINGS.filter((x) => x.trick).flatMap((x) => [[x.id, x.name], [x.id, x.short]]),
  ...papers.filter((x) => !x.includes('{')).map((x) => ['paper', x]),
  ...STYLES.flatMap((x) => [[x.id, x.name], [x.id, x.desc.replace(/[.,]/g, '')]]),              // 스타일 상점의 물건 이름과 설명
  ...GEAR.flatMap((x) => [[x.id, x.name], [x.id, bare(x.desc)]]),                                 // 꾸미기 상점의 물건 이름과 설명
  ...BRANDS.flatMap((x) => [[x.id, bare(x.joke)], [x.id, bare(x.slogan)]]),                       // 상표의 농담과 구호 (이름은 위의 THINGS 에 있다)
  ...ABILITIES.flatMap((x) => [[x.id, x.name], [x.id, bare(x.word)]]),                            // 기술의 이름과 경기 중의 글자
  // 전수와 칭호의 이름
  ...LESSONS.map((x) => [x.id, TEXT_LOOP[`career.teach.${x.id}.t`]]), ...TITLES.map((x) => [x.id, TEXT_LOOP['career.title.' + x.id] || TEXT_CUP['career.title.' + x.id]]),
  // 컵케이크와 케이크: 구장 24 · 서포터스 24 · 새 별과 간판 선수
  ...TOP_CLUBS.flatMap((c) => [[c.id, c.ground], [c.id, c.fans[0]]]), ...NEWBIES.flatMap((x) => [[x.club, x.name], [x.club, x.call], [x.club, x.back]]),
];

// ── 사람이 볼 목록 ─────────────────────────────────────────────────────────────

const jamo = (t) => Array.from(sound(plain(t))).flatMap((c) => { if (!hangul(c)) return [c]; const [a, b, z] = split(c); return ['l' + a, 'v' + b, ...(z ? ['t' + z] : [])]; });
function apart(a, b) {
  let row = b.map((_, i) => i + 1); row.unshift(0);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); row = next; }
  return row[b.length];
}
if (arg('--near') !== null) {
  const real = readPlain(arg('--near')).filter((x) => x.kind !== 'code').map((x) => ({ ...x, j: jamo(x.name), p: sound(plain(x.name)) }));
  const rows = [], seen = new Set();
  for (const [who, text] of shown) {
    if (seen.has(text)) continue; seen.add(text);
    const j = jamo(text), p = sound(plain(text));
    let best = null;
    for (const r of real) { const d = apart(j, r.j), s = d / Math.max(j.length, r.j.length); if (!best || s < best.s) best = { s, d, name: r.name }; }
    const inside = [...new Set(real.filter((r) => r.p.length === 2 && hangul(r.p[0]) && p.includes(r.p)).map((r) => r.name))];
    rows.push({ who, text, ...best, inside });
  }
  rows.sort((a, b) => a.s - b.s);
  for (const r of rows.slice(0, 70)) console.log(`${r.s.toFixed(2)}  다른 소리 ${r.d}  ${r.text}  ~ ${r.name}  (${r.who})`);
  console.log('\n두 글자 진짜 이름이 들어 있는 것: ' + rows.filter((r) => r.inside.length).map((r) => `${r.text}[${r.inside}]`).join(', '));
  process.exit(0);
}
if (process.argv.includes('--list')) {
  for (const x of [...W.WP_LEAGUES, ...W.WP_CLUBS, ...STARS, ...THINGS]) console.log([x.id, x.name, x.short || x.call, x.code || x.back || '', x.trick || '-', Array.from(x.name).length, isRare(x.name + (x.short || x.call) + (x.nick || '')) ? '드묾' : ''].join('  '));
  process.exit(0);
}

// ── 검사 ──────────────────────────────────────────────────────────────────────

let bad = 0;
const ok = (text, wrong, note = '') => { const good = !wrong.length; if (!good) bad += 1; console.log((good ? 'PASS  ' : 'FAIL  ') + text + (good ? note && ` (${note})` : ': ' + wrong.slice(0, 12).join(', ') + (wrong.length > 12 ? ` … 모두 ${wrong.length}` : ''))); };
const len = (t) => Array.from(t).length;
const twice = (list) => { const by = new Map(); for (const [who, v] of list) by.set(v, [...(by.get(v) || []), who]); return [...by].filter(([, w]) => w.length > 1).map(([v, w]) => `${v}(${w})`); };

// 1. 빠진 것이 없는가
const wantL = [...draft.korea, ...draft.overseas].filter((x) => !KEEP.includes(x.id));
const wantC = wantL.flatMap((x) => x.clubs.map((c) => `${c.id}@${x.id}`));
const haveC = W.WP_CLUBS.map((c) => `${c.id}@${c.league}`);
const miss = (want, have) => [...want.filter((x) => !have.includes(x)).map((x) => '없음 ' + x), ...have.filter((x) => !want.includes(x)).map((x) => '남음 ' + x)];
ok(`리그 ${W.WP_LEAGUES.length} · 구단 ${W.WP_CLUBS.length}: 초안(leagues.draft.json)의 id 와 하나씩 맞는다`, [...miss(wantL.map((x) => x.id), W.WP_LEAGUES.map((x) => x.id)), ...miss(wantC, haveC)]);
ok('아래 두 리그의 이름은 leagues.js 그대로이고 이 표에 없다', [...W.WP_LEAGUES, ...W.WP_CLUBS].filter((x) => KEEP.includes(x.id) || KEEP.includes(x.league)).map((x) => x.id));

// 2. 진짜 이름이 아닌가
const unpack = (b) => { const h = Buffer.from(b, 'base64').toString('hex'), s = new Set(); for (let i = 0; i < h.length; i += BYTES * 2) s.add(h.slice(i, i + BYTES * 2)); return s; };
const names = unpack(REAL.name), codes = unpack(REAL.code);
const same = [], inside = [];
for (const [who, text] of shown) {
  if (withFc(text).some((f) => names.has(hash(f)))) { same.push(`${text}(${who})`); continue; }
  const hit = forms(text).some((f) => { for (let i = 0; i < f.length; i++) for (let j = i + 3; j <= f.length; j++) { const p = f.slice(i, j); if ((/[가-힣]/.test(p) || p.length >= 5) && names.has(hash(p))) return true; } return false; });
  if (hit) inside.push(`${text}(${who})`);
}
ok(`이름 ${shown.length}개 가운데 진짜 구단 · 리그 · 대회 · 상 · 신문 · 회사 · 선수의 이름과 같거나 소리만 바꾼 것이 없다`, same, `견준 꼴 ${names.size}`);
ok('진짜 이름이 통째로 들어 있는 것도 없다 (한글 3자, 로마자 5자부터)', inside);
ok('세 글자 약자가 진짜 구단의 약자가 아니다', W.WP_CLUBS.filter((c) => codes.has(hash(c.code))).map((c) => `${c.code}(${c.id})`), `견준 약자 ${codes.size}`);
ok('이름 회피 목록(avoid_hash.js)에 걸리는 선수가 없다', STARS.flatMap((x) => [x.name, x.call, x.back].filter((t) => N.inAvoid(t)).map((t) => `${t}(${x.id})`)));
const heroes = new Set(D.listHeroes().map((h) => plain(h.name)));
ok(`게임의 영웅 ${heroes.size}명과 이름이 겹치지 않는다`, shown.filter(([, t]) => heroes.has(plain(t))).map(([w, t]) => `${t}(${w})`));
ok('금칙어가 없다', shown.filter(([, t]) => { const p = plain(t).toLowerCase(); return BAD_KO.some((w) => p.includes(w)) || BAD_EN.some((w) => p.includes(w)); }).map(([w, t]) => `${t}(${w})`));

// 3. 서로 다른가
const everyId = [...W.WP_LEAGUES, ...W.WP_CLUBS, ...STARS, ...THINGS].map((x) => [x.name, x.id]);
ok('id 가 모두 다르다', twice(everyId));
ok('온 이름이 모두 다르다', twice([...everyId.map(([name, id]) => [id, plain(name)]), ...papers.map((x) => [x, plain(x)]), ...CLUBS.map((c) => [c.id, plain(c.nick)]), ...LEAGUES.filter((x) => !W.WP_LEAGUES.some((w) => w.id === x.id)).map((x) => [x.id, plain(x.ko)])]));
ok('구단의 짧은 이름 · 별칭이 모두 다르다', [...twice(W.WP_CLUBS.map((c) => [c.id, plain(c.short)])), ...twice(W.WP_CLUBS.map((c) => [c.id, plain(c.nick)]))]);
ok('구단의 세 글자가 leagues.js 의 것까지 모두 다르다', twice([...W.WP_CLUBS.map((c) => [c.id, c.code]), ...CLUBS.filter((c) => !W.wpClub(c.id)).map((c) => [c.id, c.short])]));
ok('선수의 부르는 이름과 등 이름이 모두 다르다', [...twice(STARS.map((x) => [x.id, plain(x.call)])), ...twice(STARS.map((x) => [x.id, x.back]))]);

// 4. 화면의 길이와 글자
const lim = (list, key, lo, hi) => list.filter((x) => len(x[key]) < lo || len(x[key]) > hi).map((x) => `${x[key]}(${x.id} ${len(x[key])}자)`);
ok('길이: 리그 9 · 6, 구단 2–10 · 6 · 세 글자, 별칭 2–9, 땅 9, 선수 9 · 5, 대회와 상 9 · 6, 신문 9', [
  ...lim(W.WP_LEAGUES, 'name', 2, 9), ...lim(W.WP_LEAGUES, 'short', 2, 6), ...lim(W.WP_CLUBS, 'name', 2, 10), ...lim(W.WP_CLUBS, 'short', 2, 6), ...lim(W.WP_CLUBS, 'nick', 2, 9), ...lim(W.WP_CLUBS, 'town', 2, 9),
  ...lim(STARS, 'name', 2, 9), ...lim(STARS, 'call', 2, 5), ...lim(THINGS, 'name', 2, 9), ...lim(THINGS, 'short', 2, 6), ...papers.filter((x) => len(x) > 9 && !x.includes('{')),
  ...W.WP_CLUBS.filter((c) => !/^[A-Z]{3}$/.test(c.code)).map((c) => c.code), ...STARS.filter((x) => !/^[A-Z]{3,10}$/.test(x.back)).map((x) => x.back)]);
const loose = [...shown, ...W.WP_CLUBS.map((c) => [c.id, c.town]), ...W.WP_LEAGUES.map((x) => [x.id, x.place])];
ok('이름의 글자는 게임 글꼴의 한글 2,350자와 로마자 · 빈칸뿐이다', loose.filter(([w, t]) => !Array.from(t).every((ch) => N.charOk(ch) || (/^kr|_l1$/.test(w) && /[0-9]/.test(ch))) || /^ | $|  /.test(t)).map(([w, t]) => `${t}(${w})`));
const prose = [...STARS.flatMap((x) => x.moves.map((m) => [x.id, m[1]])), ...THINGS.map((x) => [x.id, x.what])];
ok('동작을 적은 글: 가운뎃점이 없고 40자 이하이며 끝맺은 문장이다', STARS.flatMap((x) => x.moves.filter((m) => /·/.test(m[1]) || len(m[1]) > 40 || !/니다$/.test(m[1])).map((m) => `${x.id} ${m[1]}`)));
const rare = [...new Set([...loose, ...prose].flatMap(([, t]) => Array.from(t).filter((ch) => isRare(ch))))].sort();
console.log(`알림  화면 글꼴 두 벌에 아직 없는 음절 ${rare.length}: ${rare.join('')}  (rareFont 가 받거나 menu_fonts.py 를 다시 돌린다)`);

// 5. 옷 · 문장 · 맞수 · 세기
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const light = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const HEX = /^#[0-9A-F]{6}$/;
ok('색은 여섯 자리 두 개, 둘의 밝기 비는 2.0 이상', W.WP_CLUBS.filter((c) => c.colors.length !== 2 || !c.colors.every((x) => HEX.test(x)) || ratio(...c.colors) < 2).map((c) => `${c.name} ${ratio(...c.colors).toFixed(2)}`), `가장 낮은 ${Math.min(...W.WP_CLUBS.map((c) => ratio(...c.colors))).toFixed(2)}`);
ok('문장의 모양 0–5, 무늬 0–3, 그림은 look_paint.js 에 있는 것', W.WP_CLUBS.filter((c) => !(c.crest.shape >= 0 && c.crest.shape <= 5 && Number.isInteger(c.crest.shape)) || ![0, 1, 2, 3].includes(c.pattern) || !new RegExp(`(^|[^a-z])${c.crest.icon}([^a-z]|$)`, 'm').test(paint)).map((c) => c.id));
ok('한 리그 안에서 문장의 그림이 겹치지 않는다', W.WP_LEAGUES.flatMap((x) => twice(W.wpClubsOf(x.id).map((c) => [c.id, c.crest.icon]))));
ok('맞수는 같은 리그의 다른 구단이고 서로 가리킨다', W.WP_CLUBS.filter((c) => { const r = W.wpClub(c.rival); return !r || r === c || r.league !== c.league || r.rival !== c.id; }).map((c) => c.id));
ok('세기는 0 … 1 이고 리그마다 위(0.9 이상)와 아래(0.5 이하)가 있다', [...W.WP_CLUBS.filter((c) => !(c.base >= 0 && c.base <= 1)).map((c) => c.id), ...W.WP_LEAGUES.filter((x) => { const b = W.wpClubsOf(x.id).map((c) => c.base); return Math.max(...b) < 0.9 || Math.min(...b) > 0.5; }).map((x) => x.id)]);
const team = (c) => ({ id: c.id, colors: { primary: c.colors[0], secondary: c.colors[1], accent: c.colors[1] }, slots: [0, 1, 2, 3, 4].map(() => ({ def: { kind: 'generic', club: c.id } })) });
const close = [], worst = { d: 9 }; let swap = 0, pairs = 0;
for (const a of W.WP_CLUBS) for (const b of W.WP_CLUBS) {
  if (a === b) continue;
  const [h, w] = D.resolveKits(team(a), team(b)), d = D.kitDistance(h.primary, w.primary);
  pairs += 1; if (w.primary !== b.colors[0]) swap += 1;
  if (d < worst.d) Object.assign(worst, { d, who: `${a.name} ${b.name}` });
  if (d < 0.16) close.push(`${a.name}-${b.name} ${d.toFixed(3)}`);
}
ok(`두 구단의 윗옷이 경기에서 갈린다 (${pairs}쌍, 게임의 자로 0.16 이상)`, close, `가장 가까운 ${worst.d.toFixed(3)} ${worst.who}, 원정이 둘째 옷을 입는 쌍 ${Math.round((swap / pairs) * 100)}%`);

// 6. 선수
const roles = ['GK', 'DF', 'MF', 'FW'], S = W.WP_STARS;
ok('선수 36명: 여자 4명 이상, 한국 5명 이상, 네 자리 모두, 나라 10곳 이상', [
  ...(S.length === 36 ? [] : [`${S.length}명`]), ...(S.filter((x) => x.women).length >= 4 ? [] : ['여자']), ...(S.filter((x) => x.nation === 'kor').length >= 5 ? [] : ['한국']), ...roles.filter((r) => !S.some((x) => x.role === r)), ...(new Set(S.map((x) => x.nation)).size >= 10 ? [] : ['나라'])],
`여자 ${S.filter((x) => x.women).length}, 한국 ${S.filter((x) => x.nation === 'kor').length}, 나라 ${new Set(S.map((x) => x.nation)).size}, ${roles.map((r) => `${r} ${S.filter((x) => x.role === r).length}`).join(' ')}`);
ok('선수의 나라 · 자리 · 키 160–200 · 몸 · 등 번호 1–99 · 동작 1–2개', STARS.filter((x) => { let n = null; try { n = getNation(x.nation); } catch { n = null; } return !n || !roles.includes(x.role) || !(x.h >= 160 && x.h <= 200) || !['thin', 'slim', 'normal', 'solid', 'big'].includes(x.body) || !(Number.isInteger(x.no) && x.no >= 1 && x.no <= 99) || !(x.moves.length >= 1 && x.moves.length <= 2) || x.moves.some((m) => !['cele', 'shot', 'drib', 'defend', 'save'].includes(m[0])); }).map((x) => x.id));
const lead = (k) => S.filter((x) => x.moves[0][0] === k).length;
ok('상점의 세 갈래마다 대표 동작이 있다', ['cele', 'shot', 'drib'].filter((k) => lead(k) < 5), `세리머니 ${lead('cele')}, 슛 ${lead('shot')}, 드리블 ${lead('drib')}`);

// 7. 대회 · 말장난의 갈래
ok('세계 대회의 이름은 세계 축구 대회 그대로다', W.wpThing('world') && W.wpThing('world').name === '세계 축구 대회' ? [] : ['world']);
const puns = [...W.WP_LEAGUES, ...W.WP_CLUBS, ...STARS, ...THINGS].filter((x) => x.trick), share = new Map();
for (const x of puns) share.set(x.trick, (share.get(x.trick) || 0) + 1);
const parts = [...share].sort((a, b) => b[1] - a[1]);
ok('말장난의 한 갈래가 넷 가운데 하나를 넘지 않는다', parts.filter(([, v]) => v / puns.length > 0.25).map(([k, v]) => `${k} ${v}/${puns.length}`), parts.map(([k, v]) => `${k} ${Math.round((v / puns.length) * 100)}%`).join(' '));

// 8. 컵케이크와 케이크 (TOP_SPEC 7장): 구장 · 서포터스 · 이야기 · 별 · 옷 색의 문 셋
const topOf = (l) => TOP_CLUBS.filter((c) => W.wpClub(c.id) && W.wpClub(c.id).league === l), TOPS = ['kr_l2', 'kr_l1'];
ok('두 리그의 구단 스물넷이 하나씩 있고, 색깔은 여섯 가지가 리그마다 둘씩이며 club_style.js 와 같다', [
  ...miss(W.WP_CLUBS.filter((c) => TOPS.includes(c.league)).map((c) => c.id), TOP_CLUBS.map((c) => c.id)), ...TOP_CLUBS.filter((c) => CLUB_STYLE[c.id] !== c.style).map((c) => `${c.id} ${c.style} ${CLUB_STYLE[c.id]}`),
  ...TOPS.flatMap((l) => ['press', 'counter', 'short', 'long', 'body', 'trick'].filter((k) => topOf(l).filter((c) => c.style === k).length !== 2).map((k) => `${l} ${k}`))]);
ok('구장 24 · 서포터스 24 · 별과 간판 선수 23 의 이름이 서로 다르고 스타 48 명과도 겹치지 않는다', twice([...TOP_CLUBS.flatMap((c) => [[c.id, plain(c.ground)], [c.id, plain(c.fans[0])]]), ...HEADS.map((x) => [x.club, plain(x.name)]), ...STARS.filter((x) => !HEADS.some((h) => h.id === x.id)).map((x) => [x.id, plain(x.name)])]));
ok('별이 없는 케이크 구단은 꼭 하나, 컵케이크의 구단에는 모두 간판 선수가 있다', [...(topOf('kr_l1').filter((c) => !c.star).length === 1 ? [] : ['케이크']), ...topOf('kr_l2').filter((c) => !c.star).map((c) => c.id)], topOf('kr_l1').filter((c) => !c.star).map((c) => W.wpClub(c.id).name).join());
ok('새 이름이 이름 회피 목록에 걸리지 않고, 표의 값이 맞다 (이름 9 · 부르는 말 5, 등의 글자 3–10, 키 160–200, 번호 1–99, 기술은 필드의 선수 둘)', [
  ...NEWBIES.flatMap((x) => [x.name, x.call, x.back].filter((t) => N.inAvoid(t))), ...lim(NEWBIES, 'name', 2, 9), ...lim(NEWBIES, 'call', 2, 5),
  ...HEADS.filter((x) => !/^[A-Z]{3,10}$/.test(x.back) || !roles.includes(x.role) || !(x.h >= 160 && x.h <= 200) || !(x.no >= 1 && x.no <= 99) || !['thin', 'slim', 'normal', 'solid', 'big'].includes(x.body) || x.abil.length !== (x.role === 'GK' ? 0 : 2) || !/^c_(shot|dribble|defense|save)_[a-z]+@[a-z]+$/.test(x.sp)).map((x) => x.club)]);
const tales = TOP_CLUBS.flatMap((c) => [...c.lore, c.fans[1], ...(c.star ? [c.star.line] : [])].map((t) => [c.id, t]));
ok(`구단의 이야기와 한 줄 ${tales.length}개: 38자 이하, 끝맺은 문장, 가운뎃점과 긴 줄표가 없다. 구장과 서포터스의 이름은 9자 이하`, [...tales.filter(([, t]) => len(t) > 38 || !/니다$/.test(t) || /[·—–]/.test(t)).map(([w, t]) => `${w} ${t}`), ...twice(tales), ...lim(TOP_CLUBS, 'ground', 3, 9), ...TOP_CLUBS.filter((c) => len(c.fans[0]) > 9).map((c) => c.fans[0])]);
const strange = [...new Set(tales.flatMap(([, t]) => Array.from(t).filter((ch) => !(ch >= ' ' && ch <= '~') && !N.charOk(ch))))];
ok('이야기의 글자는 게임 글꼴에 있는 것뿐이다', strange);
/** OKLab 의 거리: 눈에 보이는 차이에 가깝다 (게임의 자 kitDistance 는 RGB 거리라서 어두운 색에 박하다) */
const lab = (h) => { const [r, g, b] = rgb(h).map(lin), [l, m, q] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q]; };
const far = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const GRASS = ['#3FA34D', '#2F8F45'], tops = W.WP_CLUBS.filter((c) => TOPS.includes(c.league)), green = [], shirts = [];
let lowGreen = 9, lowShirt = 9;
for (const c of tops) for (const x of c.colors) for (const g of GRASS) { const d = far(x, g); lowGreen = Math.min(lowGreen, d); if (d < 0.20) green.push(`${c.name} ${x} ${d.toFixed(3)}`); }
for (const l of TOPS) for (const a of W.wpClubsOf(l)) for (const b of W.wpClubsOf(l)) if (a !== b) { const [h, w] = D.resolveKits(team(a), team(b)), d = far(h.primary, w.primary); lowShirt = Math.min(lowShirt, d); if (d < 0.16) shirts.push(`${a.name}-${b.name} ${d.toFixed(3)}`); }
ok('옷 색의 문 셋: 두 색이 잔디와 0.20 이상, 두 색의 밝기 비 2.0 이상, 한 리그 안의 모든 쌍 0.16 이상', [...green, ...tops.filter((c) => ratio(...c.colors) < 2).map((c) => c.name), ...shirts], `잔디 ${lowGreen.toFixed(3)}, 쌍 ${lowShirt.toFixed(3)}`);

console.log(bad ? `실패 ${bad}` : '실패 0');
process.exit(bad ? 1 : 0);
