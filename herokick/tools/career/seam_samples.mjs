#!/usr/bin/env node
// tools/career/seam_samples.mjs — 이음새마다의 본보기 값 (docs/TOP_SPEC.md 16장). 주인: 합치는 사람.
//   import { SEAMS } from './seam_samples.mjs'   아직 몸이 없는 이웃의 함수 대신 이 값으로 만들고 본다. 게임의 파일은 이 파일을 부르지 않는다
//   node tools/career/seam_samples.mjs           나무의 함수가 내는 값이 본보기와 같은 모양인가: 표본 저장을 모두 열어 부르고, 빈 값(null · [] · {} · '')이 아니면 칸의 이름과 꼴을 견준다
// 숫자와 이름은 본보기일 뿐이다. 굳은 것은 칸의 이름과 꼴이다. 바꿔야 하면 여기를 고치지 말고 합치는 사람에게 적어 보낸다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..');
const src = (f) => import(pathToFileURL(path.join(ROOT, 'src', f)).href);

/** 떡케이크 구단의 컵: 8강을 골든골로 이기고 4강을 기다린다 */
const CUP = {
  id: 'kr_cup', field: ['kr4_seogwipo', 'kr3_mokpo', 'kr3_pocheon', 'kr4_geoje', 'kr3_siheung', 'kr4_jinju', 'kr3_gyeongju', 'kr3_yangpyeong'], due: [2, 4, 6], at: 1, tries: 0,
  res: [2, 1, 1, 0, 3, 1, 1, 1], win: [0, 2, 4, 6], my: ['W2-1g'], sp: 'K03', end: null, coin: 0,
};
const cell = (home, away, score, win, open, how = null) => ({ home, away, score, win, open, how });
const BOARD = {
  cols: [
    [cell('kr4_seogwipo', 'kr3_mokpo', [2, 1], 'kr4_seogwipo', true, 'golden'), cell('kr3_pocheon', 'kr4_geoje', [1, 0], 'kr3_pocheon', true), cell('kr3_siheung', 'kr4_jinju', [3, 1], 'kr3_siheung', true), cell('kr3_gyeongju', 'kr3_yangpyeong', [1, 1], 'kr3_gyeongju', true, 'on')],
    [cell('kr4_seogwipo', 'kr3_pocheon', null, null, false), cell('kr3_siheung', 'kr3_gyeongju', null, null, false)],
    [cell(null, null, null, null, false)],
  ],
  my: [1, 0], next: 4,
};
const STAGE = { sky: 'dusk', air: 'petals', voice: { beat: 'run', call: 2, horn: 0.6 } };

export const SEAMS = {
  /** season.cup (15.2) */
  cup: CUP,
  cupRaw: { m: 2, g: 1, a: 1, st: 3, sv: 0 },
  /** S-1 dayOf: 셋 가운데 하나. 시즌이 끝났으면 null */
  day: [{ kind: 'cup', stage: 1, opp: 'kr3_pocheon', lid: 'kr_l3', home: true }, { kind: 'cup', stage: 2, opp: 'kr3_siheung', lid: 'kr_l3', home: null }, { kind: 'league', round: 3 }],
  /** S-2 preview 에 더하는 두 칸. cup 은 컵의 날에만, stage 는 컵케이크 리그의 구장부터(값이 있을 때만) */
  preview: { cup: { stage: 1, home: true, due: 4, up: true, say: 'big', board: BOARD, lid: 'kr_l3' }, stage: STAGE },
  /** S-3 report 에 더하는 칸. cup 은 컵의 날에만, news 는 이번에 기사를 만들었을 때만 */
  report: { cup: { stage: 2, won: true, how: 'golden', end: 'win', coin: 420, next: null, up: true }, news: 'cupwin' },
  /** S-4 */
  board: BOARD,
  /** S-5: 일곱 라운드와 컵 셋. res 는 내 결과의 글자, rest 는 뛰지 않고 닫힌 날 */
  calendar: [{ kind: 'league', round: 0, skip: false }, { kind: 'league', round: 1, skip: true }, { kind: 'cup', stage: 0, res: 'W2-1g', rest: false }, { kind: 'league', round: 2, skip: false }, { kind: 'league', round: 3, skip: false }, { kind: 'cup', stage: 1, res: null, rest: false }, { kind: 'league', round: 4, skip: false }, { kind: 'league', round: 5, skip: false }, { kind: 'cup', stage: 2, res: null, rest: false }, { kind: 'league', round: 6, skip: false }],
  /** S-7. why: null 쓸 수 있다 | 'tier' | 'none' | 'cup' | 'rival' | 'last' | 'tries' */
  skip: [{ left: 2, why: null }, { left: 1, why: 'cup' }],
  skipReport: { skip: true, season: 3, round: 2, home: true, opp: 'kr3_mokpo', res: 'D', score: [1, 1], coin: 70, xp: 24, rank: { from: 4, to: 3 }, others: [{ home: 'kr3_siheung', away: 'kr3_pocheon', score: [2, 0] }], ended: false },
  /** S-8: 글은 career.stake.<id>, 자리의 값은 이미 화면에 쓸 글자다 */
  stake: [{ id: 'cup', vars: { round: '4강', next: '결승' } }, { id: 'title.need', vars: { club: '구단의 이름' } }, { id: 'safe.near', vars: { n: 2 } }, { id: 'wish', vars: { what: '2승' } }],
  /** S-8: 전반까지의 점수. 화면은 clubName(getClub(club)) 으로 쓴다 */
  other: { club: 'kr3_siheung', gf: 1, ga: 0 },
  /** S-9 state: 'on' | 'ok' | 'lost' */
  wish: { id: 'V02', need: 2, now: 1, left: 1, state: 'on' },
  /** S-10: 쉬움 · 보통 · 도전 하나씩 */
  wishes: ['V02', 'V05', 'V11'],
  cards: ['pay', 'grow', 'fame'],
  /** S-12: 시즌 끝에 더하는 칸 */
  end: { cup: 'win', awards: ['top_scorer', 'best_player'], wish: { id: 'V02', ok: true, coin: 70 } },
  /** S-24 */
  awards: [{ id: 'top_scorer', me: true, name: '내 선수', club: 'kr4_seogwipo', n: 9 }, { id: 'best_assist', me: false, name: '다른 선수', club: 'kr3_mokpo', n: 5 }, { id: 'best_defender', me: false, name: '다른 선수', club: 'kr3_mokpo', n: null }],
  /** S-13 */
  mix: [0.15, 0.3, 0.3],
  /** S-15: tip 은 career.star.tip.<갈래>.<0 | 1> 의 갈래. abil 은 기술 id 둘까지, sp 는 필살기 id */
  star: { slot: 3, name: '나만빼고', no: 17, role: 'FW', abil: ['ab_step', 'ab_banana'], sp: 'c_shot_zigzag@water', tip: 'fast' },
  /** S-16 */
  stage: STAGE,
  /** S-17 */
  judge: { ok: true, got: 1, reward: { coin: 140, xp: 40 } },
  /** S-19 */
  line: { id: 'run', text: '구단, 3연승. 다음은 상대' },
  /** S-20 */
  records: { guard: { m: 2, at: [1798300000000, 1798300000000, 0] } },
  medals: { state: {}, n: 2, coin: 50 },
  /** 16.1: 경기로 넘기는 칸. 값이 있을 때만 적힌다 */
  options: { golden: true, aiMix: [0.15, 0.3, 0.3], stylePow: 1.25 },
  career: { cup: { id: 'kr_cup', stage: 2, final: true }, star: 8, other: { club: 'kr3_siheung', gf: 1, ga: 0 } },
  venue: { tier: 3, crowd: 2425, club: 'kr4_seogwipo', name: '골이야 주경기장', sky: 'lit', air: null, voice: { beat: 'base', call: 1, horn: 0.4 }, cup: 2, neutral: true },
};

// ── 모양 견주기 ───────────────────────────────────────────────────────────────

const kind = (x) => (x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x);
/** 값 b 가 본보기 a 와 같은 모양인가 → 다른 자리들. null 과 빈 배열은 어디에나 올 수 있다 */
export function shapeDiff(a, b, at = '') {
  if (a === null || b === null || a === undefined) return [];
  if (kind(a) !== kind(b)) return typeof a === 'string' && typeof b === 'boolean' ? [] : [`${at || '값'}: ${kind(a)} 이어야 하는데 ${kind(b)}`];      // 하늘은 글자이거나 false 다
  if (Array.isArray(a)) return a.length && b.length ? b.flatMap((x, i) => { const all = a.map((y) => shapeDiff(y, x, `${at}[${i}]`)); return all.sort((p, q) => p.length - q.length)[0]; }) : [];
  if (kind(a) !== 'object') return [];
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  if (String(ka) !== String(kb)) return [`${at || '값'}: 칸 [${ka}] 이어야 하는데 [${kb}]`];
  return ka.flatMap((k) => (k === 'vars' ? [] : shapeDiff(a[k], b[k], `${at}.${k}`)));
}

async function main() {
  const st = await src('career/state.js'), cup = await src('career/cup.js'), match = await src('career/match.js'), stake = await src('career/stake.js'), tr = await src('career/transfer.js'), gen = await src('career/gen.js'), se = await src('career/season.js'), news = await src('career/news.js'), loop = await src('career/loop.js');
  const bad = new Map(), seen = {};
  const see = (name, sample, value) => { if (value === null || value === undefined || value === '' || (typeof value === 'object' && !Object.keys(value).length)) return; seen[name] = (seen[name] || 0) + 1; const list = Array.isArray(sample) && !Array.isArray(value) ? sample.map((x) => shapeDiff(x, value)).sort((a, b) => a.length - b.length)[0] : shapeDiff(sample, value); for (const x of list) bad.set(`${name} ${x}`, (bad.get(`${name} ${x}`) || 0) + 1); };
  const derby = (x) => (x.voice && x.voice.rival === true ? { ...x, voice: (({ rival, ...v }) => v)(x.voice) } : x);      // voice.rival 은 맞수의 날에만 붙는 표다 (9.4: 원정 응원석이 더 자주 되받는다). 다른 날에는 칸이 없다
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
  let n = 0;
  for (const f of fs.readdirSync(path.join(HERE, 'saves')).filter((x) => /^t\d+\.json$/.test(x)).sort()) for (const doc of Object.values(JSON.parse(fs.readFileSync(path.join(HERE, 'saves', f), 'utf8')))) {
    const m = st.migrate(JSON.parse(JSON.stringify(doc))), s = m.doc; n += 1;
    if (!m.ok || !s.club || !s.season) continue;
    const { raw: mine, ...bracket } = s.season.cup || {};      // raw = 이번 시즌의 컵에서 뛴 내 기록 (book.js 의 bookCup). 컵의 경기를 한 번이라도 뛴 뒤에만 있고, 0 인 칸은 적지 않는다
    see('cup', SEAMS.cup, bracket); see('cup.raw', pick(SEAMS.cupRaw, Object.keys(mine || {})), mine); see('dayOf', SEAMS.day, cup.dayOf(s)); see('cupBoard', SEAMS.board, cup.cupBoard(s)); see('calendarOf', SEAMS.calendar, cup.calendarOf(s));
    see('skipOf', SEAMS.skip, match.skipOf(s)); see('stakeOf', SEAMS.stake, stake.stakeOf(s)); see('otherOf', SEAMS.other, stake.otherOf(s)); see('wishOf', SEAMS.wish, tr.wishOf(s)); see('awardsOf', SEAMS.awards, se.awardsOf(s)); see('lineOf', SEAMS.line, news.lineOf(s)); see('settleMedals', { ...SEAMS.medals, state: s }, loop.settleMedals(s, {}));
    if (s.season.end) { for (const o of s.season.end.offers) { see('wishesOf', SEAMS.wishes, tr.wishesOf(s, o)); see('cardsOf', SEAMS.cards, tr.cardsOf(o)); } continue; }
    const p = match.preview(s), k = match.kickoff(s).intent, c = k.context.career;
    if (p.cup) see('preview.cup', SEAMS.preview.cup, p.cup);
    if (p.stage) see('preview.stage', SEAMS.stage, derby(p.stage));
    see('starOf', SEAMS.star, gen.starOf(s, p.opp)); see('mixOf', SEAMS.mix, gen.mixOf(s, p.opp, cup.dayOf(s)));
    see('options', pick(SEAMS.options, Object.keys(k.config.options)), pick(k.config.options, Object.keys(SEAMS.options)));
    see('context.career', pick(SEAMS.career, Object.keys(c)), pick(c, Object.keys(SEAMS.career)));
    see('context.venue', pick(SEAMS.venue, Object.keys(k.context.venue)), derby(k.context.venue));
    const r = match.skipRound(s); if (r.ok) see('skipRound', SEAMS.skipReport, r.report);
  }
  console.log(`표본 ${n}개. 값이 나온 이음새: ${Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  for (const [k, v] of bad) console.log(`FAIL ${k} (${v}번)`);
  console.log(`seam_samples: ${bad.size ? `FAIL ${bad.size}` : 'PASS'}`);
  process.exitCode = bad.size ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
