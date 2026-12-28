#!/usr/bin/env node
// tools/career/compat_proof.mjs — 옛 판에서 하던 도전 모드가 지금 판에서 그대로 열리는가. 담당 career.
//   node tools/career/compat_proof.mjs                     saves/ 의 표본을 모두 연다 (고치지 않고 열려야 하고, 선수 · 구단 · 순위 · 돈이 같아야 하고, 한 시즌을 더 할 수 있어야 한다)
//   node tools/career/compat_proof.mjs --make <게임 폴더> <이름>   그 폴더의 코드로 표본을 만든다 (시험판을 올릴 때마다 한 번)
//   node tools/career/compat_proof.mjs --against <시험판 9 의 폴더>   옛 표본의 이번 시즌 · 제안 · 서명 · 다음 시즌이 그 폴더의 코드가 낸 것과 같은지 잎마다 견준다 (다르면 자리와 값을 보인다)
//   node tools/career/compat_proof.mjs --base <시험판 9 의 폴더>      같은 것의 지문을 saves/base_t9.json 에 적는다. 아무 이름 없이 돌리면 그 지문과 견준다. 시험판 9 의 코드가 바뀌었을 때에만 다시 만든다
//   node tools/career/compat_proof.mjs --next               시험판 11 · 12 의 칸을 채운 표본 saves/next.json 을 만든다 (한 번. 있으면 거절한다)
//   … --strict                              아직 몸이 없는 규칙(메달의 셈 같은 껍데기) 때문에 건너뛴 검사도 실패로 센다: 여섯 묶음을 합친 뒤에는 언제나 이렇게 돌린다
// 표본은 한 번 만들면 고치지 않는다. 여기서 실패하면 표본이 아니라 게임(state.js 의 MIGRATE · repair)을 고친다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(HERE, 'saves');
const from = async (root) => {
  const g = (f) => import(pathToFileURL(path.join(root, 'src/career', f)).href);
  const all = await Promise.all(['state.js', 'season.js', 'match.js', 'transfer.js', 'growth.js', 'gen.js', 'gear.js', 'ability.js', 'loop.js', 'news.js', '../data/career/gear.js', '../data/career/leagues.js'].map(g));
  if (fs.existsSync(path.join(root, 'src/career/cup.js'))) all.push(await g('cup.js'));                      // 골이야컵 (시험판 10 부터)
  await (await import(pathToFileURL(path.join(root, 'src/data/index.js')).href)).loadData();      // 필살기의 이름이 속성의 표를 읽는다
  return Object.assign({}, ...all.reverse());
};
/** 한 경기: 화면이 보내는 것과 같은 요약을 만들어 적용한다. k 로만 정해진다 (3경기에 한 번은 기권) */
function playOne(G, s, k) {
  const ko = G.kickoff(s);
  const ctx = ko.intent.context.career;
  if (k % 3 === 2) return G.applyForfeit(ko.state, ctx).state;
  const base = () => ({ goals: 0, assists: 0, shots: 0, passes: 3, steals: 1, knockdowns: 0, saves: 0, clashWins: 0, dodges: 0, specials: 0, ults: 0 });
  const players = Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1, rec: base() }));      // 경기 안의 번호: 팀마다 다섯
  const me = players[ctx.mySlot];
  const score = [k % 2 + 1, k % 2];
  Object.assign(me.rec, { goals: score[0] - 1, assists: 1, shots: 3, passes: 12 });
  const r = G.applySummary(ko.state, { score, winner: score[0] > score[1] ? 0 : 1, players, events: [], goals: [], timeline: [] }, ctx);
  if (!r.ok) throw new Error('applySummary refused');
  return r.state;
}
const clubOf = (G, s, n) => { const L = Object.keys(s.leagues).filter((l) => { try { return G.joinClub(s, s.leagues[l].clubs[0]); } catch { return false; } }); const c = L.flatMap((l) => s.leagues[l].clubs); return c[n % c.length]; };
function season(G, s) { let n = 0; while (!G.seasonOver(s) && n < 60) { s = playOne(G, s, n); n += 1; } return s; }
const cp = (x) => JSON.parse(JSON.stringify(x));
/** 컵의 날이면 컵 경기를 마쳐 리그의 날 앞에 선다: 미션을 고르는 것은 리그의 경기뿐이다 */
function toLeague(G, s) { for (let i = 0; i < 3 && G.dayOf && !G.seasonOver(s) && (G.dayOf(s) || {}).kind === 'cup'; i++) s = playOne(G, s, 0); return s; }
const samples = () => fs.readdirSync(DIR).filter((x) => /^t\d+\.json$/.test(x)).sort().map((f) => [f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))]);

// ── 시험판 9 와 글자까지 같은가 (K13 · 15.5) ─────────────────────────────────
/** 한 저장의 앞날을 조각마다: 연 때 · 시즌 끝 · 서명한 뒤 · 다음 시즌의 두 라운드 뒤. 컵은 뺀다(컵이 주는 경험치와 코인은 시험판 9 에 없던 것이다). 그 밖의 것은 모두 앞 판과 같아야 한다.
 * 새로 쓴 기사의 옆 칸(side)과 본문(body)의 번호, 장면(scene)은 견주지 않는다: 시험판 10 은 날에 맞는 소식을 고르고(심사 F12), 우승과 상을 셈보다 먼저 말한다(F8). 이미 저장된 기사는 '연 때' 에서 글자까지 견준다. 제목 · 신문 · 뽑는 흐름은 그대로다.
 * 다만 이번 판의 규칙으로 끝낸 시즌에서 상(12.3)을 받았으면 평판이 오르므로, 그 뒤의 돈 · 제안 · 상점 · 신문은 달라지는 것이 맞다: 순위표 · 결과 · 스페셜 · 미션 · 리그만 견준다.
 * 시험판 9 는 핫케이크까지 안다. 그 위가 열린 판에서는 핫케이크의 구단이 시즌마다 위와 바뀌므로 시즌 끝의 제안을, 그리고 서명한 뒤로는 핫케이크의 칸('3' 이 붙은 조각)과 핫케이크에서 뛰는 저장의 앞날을 견주지 않는다 */
function future(G, doc) {
  const out = {}, tierOf = (id) => G.getLeague(id).tier, part = (o, ok) => Object.fromEntries(Object.entries(o).filter(([id]) => ok(tierOf(id)))), low = (o) => part(o, (t) => t < 3), hot = (o) => part(o, (t) => t === 3), high = G.OPEN_TIER > 3;
  const see = (at, s) => {
    const x = s.season, e = x && x.end;
    Object.assign(out, { [at + '.리그']: low(s.leagues), [at + '.리그3']: hot(s.leagues), [at + '.나']: [s.me, s.club && { ...s.club, card: 0 }, s.wallet, s.train.last, s.train.chances, s.playMin, s.rng, s.call && s.call.tier > 3 ? null : s.call], [at + '.스페셜']: s.quest, [at + '.신문']: at === '연 때' ? s.news : s.news.map(({ side, body, slots: { scene, ...slots } = {}, ...x }) => ({ ...x, slots })), [at + '.책']: [s.book.seasons, s.book.foes, s.history] });
    if (x) Object.assign(out, { [at + '.표']: [low(x.tables), low(x.scores), x.results, x.my, x.mates, x.log], [at + '.표3']: [hot(x.tables), hot(x.scores)], [at + '.미션']: x.missions });
    if (e) Object.assign(out, { [at + '.결산']: [e.rank, e.champ, e.mvp, e.rep, e.rate, e.prize, e.pop, e.moves.filter((m) => tierOf(m.from) < 4 && tierOf(m.to) < 4)], [at + '.제안']: [e.offers, e.pick] });
    if (s.club) out[at + '.상점'] = [G.GEAR_SLOTS.map((k) => G.goodsList(s, k)), ['shot', 'drib', 'play'].map((k) => G.abilList(s, k)), G.sponList(s), G.lessonList(s), G.spChoices(s)];
  };
  let prize = false, top = false;
  const dry = (s) => { if (s.season && s.season.cup) s.season.cup = null; return s; };
  let s = dry(G.migrate(cp(doc)).doc), k = 0;
  if (!s.club) s = dry(G.joinClub(s, clubOf(G, s, 0)).state);
  see('연 때', s);
  while (!G.seasonOver(s)) s = playOne(G, s, k++);
  prize = Array.isArray(s.season.end.awards) && s.season.end.awards.length > 0;
  see('시즌 끝', s); top = s.club.tier > 2; if (high && top) delete out['시즌 끝.나'];      // 위에서 오는 제안을 뽑는다
  s = dry(G.acceptOffer(s, s.season.end.pick).state);
  see('서명', s); top ||= s.club.tier > 2;
  for (let i = 0; i < 2; i++) s = playOne(G, s, k++);
  see('다음 시즌', s);
  if (high) for (const k of Object.keys(out)) if (/제안$|^(서명|다음 시즌).*3$/.test(k) || (top && /^(서명|다음 시즌)/.test(k))) delete out[k];
  if (prize) for (const at of ['시즌 끝', '서명', '다음 시즌']) for (const k of ['나', '신문', '책', '결산', '제안', '상점']) delete out[at + '.' + k];
  return out;
}
/** 앞 판에 있던 잎 가운데 지금 다른 것 [자리, 앞, 뒤]. 지금 더해진 칸은 보지 않는다 */
const moved = (a, b, at = '') => (a && typeof a === 'object' ? (Array.isArray(a) && Array.isArray(b) && a.length !== b.length ? [[at + '.length', a.length, b.length]] : []).concat(Object.keys(a).flatMap((k) => moved(a[k], b === null || b === undefined ? undefined : b[k], at + '.' + k))) : Object.is(a, b) || (a === undefined && b === undefined) ? [] : [[at, a, b]]);
/** 지문: 시험판 10 이 더한 칸의 이름을 어디에서든 빼고 적은 글의 해시 (앞 판의 문서에는 이 이름이 없거나 뜻이 없다) */
const NEW = new Set(['v', 'need', 'cup', 'skips', 'wish', 'fine', 'plan', 'card', 'awards', 'stars', 'top', 'best', 'medal', 'say', 'foeL', 'award', 'tally']);
const bare = (x) => (Array.isArray(x) ? x.map(bare) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter((k) => !NEW.has(k)).sort().map((k) => [k, bare(x[k])])) : x);
const print = async (x) => (await import('node:crypto')).createHash('sha1').update(JSON.stringify(bare(x))).digest('hex').slice(0, 7);
/** 선수단: 씨앗 1,000개, 리그마다 250개. 동료와 상대의 이름과 세기가 앞 판과 같은가 */
function squads(G) {
  const by = {};
  for (let i = 0; i < 1000; i++) {
    const s = { seed: 7919 * i + 13, me: { name: '' }, season: { n: 1 + (i % 5) }, leagues: G.initLeagues(7919 * i + 13) }, t = i % 4, L = Object.keys(s.leagues).filter((l) => G.getLeague(l).tier === t), c = s.leagues[L[0]].clubs;
    (by['선수단 T' + t] ||= []).push(G.squadOf(s, c[i % c.length], i % 3 ? 0 : 2));
  }
  return by;
}
const BASE9 = path.join(DIR, 'base_t9.json');

/**
 * 윗 리그의 여러 형편 (TOP_SPEC 15.5 의 여덟 가지). 컵은 '라운드와 킥오프' 로, 시즌 끝은 '순위' 로 갈리므로 그 갈림마다 하나씩 있다.
 * 실력이 정해진 봇(bot.mjs)이 규칙 그대로 뛴 저장이다. 손으로 적은 칸은 없다. 씨앗이 정해져 있어 같은 코드에서는 늘 같은 저장이 나온다
 */
async function more(G, g, out) {
  const [B, R, Q, LO, L] = await Promise.all(['tools/career/bot.mjs', 'src/career/rng.js', 'src/career/quest.js', 'src/career/loop.js', 'src/data/career/leagues.js'].map(g));
  const copy = (d) => JSON.parse(JSON.stringify(d));
  const upto = (s, skill, r, stop = 99) => B.playSeason(s, skill, r, { stop });
  /** 그 단계의 첫 라운드 앞에 선 저장: 시즌을 되풀이하다 그 단계의 제안이 오면 서명한다 */
  const rise = async (s, tier) => {
    for (let t = s.club.tier + 1; t <= tier; t++) {
      let end = G.seasonOver(s) ? s : null;
      for (let i = 0; !(end && end.season.end.offers.some((o) => o.tier === t)); i++) { if (i > 300) throw new Error('no offer from tier ' + t); end = await upto(s, 'good', R.hashRng('up9', t, i)); }
      s = G.acceptOffer(end, end.season.end.offers.findIndex((o) => o.tier === t)).state;
    }
    return s;
  };
  /** 조건에 맞는 시즌 끝이 나올 때까지 같은 시즌을 다른 씨앗으로 다시 뛴다 */
  const endWith = async (s, skill, tag, ok) => { for (let i = 0; i < 400; i++) { const e = await upto(s, skill, R.hashRng(tag, i)); if (ok(e.season.end, e)) return e; } throw new Error('no such season end: ' + tag); };
  const t7 = JSON.parse(fs.readFileSync(path.join(DIR, 't7.json'), 'utf8'));
  const two = await rise(G.migrate(t7.FW_end).doc, 2), three = await rise(two, 3);
  const size = (s) => s.leagues[G.myLeague(s).id].clubs.length;

  // 1. 핫케이크의 시즌 끝: 우승 · 우승 아님 · 꼴찌
  out.T3_end_champ = await endWith(three, 'good', 'c3', (e) => e.champ);
  out.T3_end_mid = await endWith(three, 'normal', 'm3', (e) => e.rank > 1 && e.rank < 6);
  out.T3_end_last = await endWith(three, 'weak', 'l3', (e, s) => e.rank === size(s));
  // 2. 핫케이크의 초대장을 든 떡케이크. 떡케이크까지만 열린 판에서 뛰던 저장이 핫케이크가 열린 판을 만난 것과 같게, 그 리그의 칸이 없는 채로 올라와 뛰다가 연다
  const lid = L.leagueOfTier(3)[0].id, less = copy(G.migrate(t7.FW_end).doc);
  delete less.leagues[lid]; delete less.season.tables[lid]; delete less.season.scores[lid];
  const alone = (d) => { if (d.season.cup) d.season.cup = null; return d; };      // 리그 하나가 빠진 채로 뽑은 대진은 진짜 저장에 없는 모양이다: 컵 없이 뛴다
  const start = alone(await rise(less, 2)), called = (d) => { const m = G.migrate(d); return m.ok && m.doc.call && m.doc.call.tier === 3 ? m.doc : null; };
  let call = null;
  for (let i = 0; !call && i < 100; i++) {
    let y = start;
    for (let n = 0; n < 4 && !call; n++) {
      const mid = await upto(y, 'good', R.hashRng('call9', i, n), 4);
      call = called(mid);
      if (call) break;
      const end = await upto(mid, 'good', R.hashRng('call9.', i, n)), k = end.season.end.offers.findIndex((o) => o.tier === 2);
      if (k < 0) break;
      y = alone(G.acceptOffer(end, k).state);
    }
  }
  if (!call) throw new Error('no invitation to tier 3');
  out.T2_call = call;
  out.T2_call_end = await upto(call, 'good', R.hashRng('call9end'));
  out.T2_call_early = G.finishEarly(call).state;
  // 3. 핫케이크에서 킥오프한 저장: 라운드 0, tries 1
  out.T3_r0_kickoff = G.kickoff(three).state;
  // 4. 떡케이크의 라운드 0 · 2 · 3 · 4 · 5 · 6 (킥오프 앞), 2 와 4 는 킥오프한 것도        5. 핫케이크의 라운드 2 · 3
  let s = two; const r2 = R.hashRng('r2');
  for (const k of [0, 2, 3, 4, 5, 6]) { s = await upto(s, 'normal', r2, k); out['T2_r' + k] = s; if (k === 2 || k === 4) out[`T2_r${k}_kickoff`] = G.kickoff(s).state; }
  s = three; const r3 = R.hashRng('r3');
  for (const k of [2, 3]) { s = await upto(s, 'normal', r3, k); out['T3_r' + k] = s; }
  // 6. 떡케이크의 골키퍼, 핫케이크의 수비수
  out.GK_T2 = await upto(await rise(G.migrate(t7.GK_mid).doc, 2), 'normal', R.hashRng('gk2'), 3);
  out.DF_T3 = await upto(await rise(G.migrate(t7.DF_title).doc, 3), 'normal', R.hashRng('df3'), 4);
  // 7. '조금 쉽게' 와 바꾼 미션
  const swap = [0, 1, 2].map((k) => Q.swapMission(G.setOption(out.T2_r3, 'level', 'soft'), k)).find((x) => x.ok);
  if (!swap) throw new Error('no swap');
  out.T2_soft_swap = swap.state;
  // 8. 상점의 물건과 후원이 든 핫케이크의 시즌 끝
  if (out.FW_shop) {
    const deal = LO.sponList(out.FW_shop)[0], got = deal && LO.signSpon(out.FW_shop, deal.id);
    if (!got || !got.ok) throw new Error('no sponsor');
    out.T3_shop_end = await upto(got.state, 'normal', R.hashRng('shop9'));
  }
  // 9. 시험판 10 부터의 것: 컵의 날 앞 · 킥오프 · 4강 앞 · 우승 · 졌음 · 쉬었음, 결과만 본 라운드, 약속이 든 시즌
  if (!G.dayOf || !out.T2_r2.season.cup) return;
  const cup = async (tag, ok) => { for (let i = 0; i < 400; i++) { let x = out.T2_r0; const r = R.hashRng(tag, i); while (!G.seasonOver(x)) { const pre = G.preview(x), k = G.kickoff(x); x = G.applySummary(k.state, B.playBot(k.intent, pre, 'good', r), k.intent.context.career).state; if (ok(x.season.cup)) return x; } } throw new Error('no such cup: ' + tag); };
  let day = out.T2_r0; const r9 = R.hashRng('day10');
  while (G.dayOf(day).kind !== 'cup') day = await upto(day, 'normal', r9, day.season.round + 1);
  Object.assign(out, { T2_cup_day: day, T2_cup_kickoff: G.kickoff(day).state, T2_cup_rest: G.restCup(day).state });
  out.T2_cup_semi = await cup('semi10', (c) => c.at === 2 && c.end === null);
  out.T2_cup_out = await cup('out10', (c) => c.end === 'out');
  out.T2_cup_won = await cup('won10', (c) => c.end === 'win');
  const cut = G.skipRound(out.T2_r3); if (cut.ok) out.T2_skip = cut.state;
  const from2 = out.T2_call_end, k = from2.season.end.offers.findIndex((o) => o.tier === 3), wish = G.wishesOf(from2, from2.season.end.offers[k]);
  if (wish.length) out.T3_wish = await upto(G.acceptOffer(from2, k, { pick: wish[1] }).state, 'normal', R.hashRng('wish10'), 2);
}

if (process.argv.includes('--make')) {
  const i = process.argv.indexOf('--make');
  const G = await from(path.resolve(process.argv[i + 1]));
  const out = {};
  const seeds = { FW: 11, MF: 22, DF: 33 };
  for (const role of Object.keys(seeds)) {
    let d = null;
    for (let k = seeds[role]; !d; k++) { const x = G.randomDraft(k); if (x.role === role && G.checkDraft(x).ok) d = x; }
    let s = G.createCareer(d, seeds[role]);
    out[role + '_new'] = s;
    s = G.joinClub(s, clubOf(G, s, seeds[role])).state;
    out[role + '_joined'] = s;
    for (let k = 0; k < 3; k++) s = playOne(G, s, k);
    out[role + '_round3'] = s;
    out[role + '_kickoff'] = G.kickoff(s).state;            // 경기 도중에 닫은 저장
    s = season(G, s);
    out[role + '_seasonend'] = s;
    const offers = s.season.end.offers;
    if (offers.length) { s = G.acceptOffer(s, 0).state; for (let k = 0; k < 2; k++) s = playOne(G, s, k); out[role + '_season2'] = s; }
  }
  // 윗 리그까지 올라간 저장 (그 판에 climb.mjs 가 있으면), 상점이 있는 판이면 신발 · 문신 · 기술을 사서 걸친 저장
  const root = path.resolve(process.argv[i + 1]), g = (f) => import(pathToFileURL(path.join(root, f)).href);
  if (fs.existsSync(path.join(root, 'tools/career/climb.mjs'))) for (let t = 2, { OPEN_TIER } = await g('src/data/career/leagues.js'); t <= OPEN_TIER; t++) { const s = await (await g('tools/career/climb.mjs')).climb(t); out['FW_tier' + t] = playOne(G, s, 0); }      // 그 판에 열린 리그까지
  if (out.FW_tier3 && fs.existsSync(path.join(root, 'src/career/gear.js'))) {
    const [GE, AB, D] = await Promise.all(['src/career/gear.js', 'src/career/ability.js', 'src/data/career/gear.js'].map(g));
    let s = JSON.parse(JSON.stringify(out.FW_tier3)); s.wallet.coin = 9000;
    let n = 0; for (const slot of D.GEAR_SLOTS) for (const x of D.gearIn(slot)) { const r = GE.buyGear(s, x.id); if (r.ok) { s = r.state; n += 1; break; } }
    for (const x of ['shot', 'drib', 'play'].flatMap((k) => AB.abilList(s, k).slice(0, 2))) { const r = AB.buyAbil(s, x.id); if (r.ok) { s = r.state; n += 1; } }
    for (let k = 0; k < 3 && !G.seasonOver(s); k++) s = playOne(G, s, k);
    if (n) out.FW_shop = s;
  }
  if (fs.existsSync(path.join(root, 'tools/career/climb.mjs')) && fs.existsSync(path.join(root, 'src/career/loop.js'))) await more(G, g, out);
  const file = path.join(DIR, process.argv[i + 2] + '.json');
  if (fs.existsSync(file)) { console.log(file, '이미 있다. 표본은 고치지 않는다'); process.exit(1); }
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(file, Object.keys(out).length, '표본', Math.round(fs.statSync(file).size / 1024) + ' KB');
  process.exit(0);
}

if (process.argv.includes('--base')) {
  const O = await from(path.resolve(process.argv[process.argv.indexOf('--base') + 1])), out = {};
  if (O.VERSION !== 2) { console.log('시험판 9(저장 버전 2)의 폴더가 아니다'); process.exit(1); }
  for (const [f, docs] of samples()) for (const [name, doc] of Object.entries(docs)) out[f + ' ' + name] = Object.fromEntries(await Promise.all(Object.entries(future(O, doc)).map(async ([k, x]) => [k, await print(x)])));
  out[''] = Object.fromEntries(await Promise.all(Object.entries(squads(O)).map(async ([k, x]) => [k, await print(x)])));
  const keys = [...new Set(Object.values(out).flatMap((x) => Object.keys(x)))];
  fs.writeFileSync(BASE9, JSON.stringify({ keys, rows: Object.fromEntries(Object.entries(out).map(([k, x]) => [k, keys.map((q) => x[q] || '').join(' ')])) }));
  console.log(BASE9, Object.keys(out).length, '줄', Math.round(fs.statSync(BASE9).size / 1024) + ' KB');
  process.exit(0);
}

const G = await from(ROOT);
if (process.argv.includes('--next')) {                       // 손으로 채운 앞날의 저장 (15.5): 둘째 · 셋째 필살기, 훈련의 등급, 영웅 셋, 스카우트의 줄, 처음 보는 칸
  const file = path.join(DIR, 'next.json');
  if (fs.existsSync(file)) { console.log(file, '이미 있다. 표본은 고치지 않는다'); process.exit(1); }
  const t9 = JSON.parse(fs.readFileSync(path.join(DIR, 't9.json'), 'utf8')), out = {};
  for (const name of ['FW_shop', 'T2_call_end', 'GK_T2']) {
    const d = G.migrate(t9[name]).doc, sp = G.spChoices(d).map((x) => x.id);
    d.names = 1; d.need = G.LEVEL;
    d.me.sp = { ...d.me.sp, slots: { first: sp[0], at: 1, second: sp[1], at2: 3, turn2: 4, third: sp[2], at3: 5, turn3: 5 } };
    d.me.look.acc = 3; d.me.look.tint = 2; d.opts.lock = true; d.opts.later = 'x';
    d.train = { ...d.train, best: { tr_run: 3, tr_shot: 2 }, later: [1, 2] };
    d.heroes = [{ id: 'yi_sunsin', g: 2, bond: 30, slot: 1, at: 3 }, { id: 'khufu', g: 0, bond: 0, slot: -1, at: 4 }, { id: 'roland', g: 5, bond: 100, slot: -1, at: 4 }];
    d.scout = { ...d.scout, count: 12, sinceHero: 2, seed: 123456789, named: 'roland', log: [[4, 1, 'khufu'], [4, 0, ''], [4, 2, 'roland']] };
    d.wallet = { ...d.wallet, ticket: 2, stamp: 1, token: 4, scroll: 7 };
    d.book = { ...d.book, later: { w: 1 } }; d.quest = { ...d.quest, later: 1 }; d.me.abil = { ...d.me.abil, later: 'y' };
    out[name] = d;
  }
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(file, Object.keys(out).length, '표본', Math.round(fs.statSync(file).size / 1024) + ' KB');
  process.exit(0);
}
const { slotSummary, goodSummary, migrateDoc, SCHEMA } = await import(pathToFileURL(path.join(ROOT, 'src/core/store_migrate.js')).href);
const MI = await import(pathToFileURL(path.join(ROOT, 'src/career/missions.js')).href);
let pass = 0; let fail = 0; let skip = 0;
const later = (name, why) => { if (process.argv.includes('--strict')) check(name, false, why); else { skip += 1; console.log('SKIP', name, why); } };
/** 저장에 있던 리그의 칸만 (이 판에서 새로 열린 리그의 표는 더해지는 것이 맞다: league_proof.mjs 가 본다) */
const held = (a, x) => Object.fromEntries(Object.keys(a.leagues).filter((l) => l in x).map((l) => [l, x[l]]));
/** 저장 버전 3 (TOP_SPEC 15.3): 옛 저장의 잎(값) 가운데 새 문서의 같은 자리에 같은 값으로 있지 않은 것 */
const lost = (a, b, at = '') => (a && typeof a === 'object' ? Object.keys(a).flatMap((k) => (at === '' && ['v', 'need', 'sum'].includes(k) ? [] : lost(a[k], b === null || b === undefined ? undefined : b[k], at + '.' + k))) : Object.is(a, b) ? [] : [at]);
/** 15.3 의 표: 끝난 라운드와 킥오프한 경기 → 컵의 날 | null */
const dueOf = (d) => { const s = d.season, k = s && s.round + (s.tries > 0 ? 1 : 0); return !s || s.end || d.club.tier < 2 || k > 4 ? null : k < 3 ? [2, 4, 6] : [k, 5, 6]; };
const check = (name, ok, more = '') => { if (ok) pass += 1; else { fail += 1; console.log('FAIL', name, more); } };
for (const [f, docs] of samples()) {
  for (const [name, doc] of Object.entries(docs)) {
    const tag = f + ' ' + name;
    const m = G.migrate(doc);
    check(tag + ': 열린다', m.ok, JSON.stringify([m.code, m.errors]));
    if (!m.ok) continue;
    const a = doc; const b = m.doc;
    // 버전 3: 게임의 길(store.js 의 migrateDoc 이 먼저 v 를 올린다)과 바로 여는 길이 글자까지 같다
    const by = migrateDoc('career', JSON.parse(JSON.stringify(doc))), m2 = G.migrate(by.doc);
    check(tag + ': 두 길이 글자까지 같다', !by.err && m2.ok && JSON.stringify([m2.doc, m2.note, m2.opened, m2.fixed]) === JSON.stringify([m.doc, m.note, m.opened, m.fixed]));
    check(tag + ': 고친 칸이 없다', !m.fixed.length, m.fixed.join());
    const redrawn = m.opened.length > 0 && a.season && a.season.end;            // 시즌이 끝난 화면에서 새 리그가 열렸다: 제안을 다시 뽑는 것이 맞다 (transfer.js 의 _inviteNow, league_proof.mjs 가 본다)
    const gone = lost(a, b).filter((x) => !(redrawn && /^\.season\.end\.(offers|pick|moves)/.test(x)) && !(m.opened.length && a.call === null && x === '.call')), turn = a.quest === undefined && a.season && !a.season.end && a.season.tries === 0;       // 시험판 6 의 뛰지 않은 라운드만 미션 셋이 새것이다 (아래)
    check(tag + ': 있던 값이 글자까지 그대로', !gone.filter((x) => !(turn && /^\.season\.missions\.(match\.[012]|pick)$/.test(x))).length, gone.slice(0, 5).join());
    const v3 = a.v >= 3;                                 // 시험판 10 부터의 표본: 채울 칸이 없고, 도는 컵은 그대로다
    if (v3) check(tag + ': 도는 컵이 그대로, 알림도 없다', m.note === null && b.need === SCHEMA.career.level && JSON.stringify(a.season && a.season.cup) === JSON.stringify(b.season && b.season.cup));
    else check(tag + ': 버전 3 의 빈 칸', b.v === 3 && b.need === SCHEMA.career.level && b.train.from === 0 && [b.train.best, b.train.medal, b.book.cup, b.book.awards, b.book.top].every((x) => JSON.stringify(x) === '{}') && !b.book.stars.length && (!b.season || (JSON.stringify([b.season.skips, b.season.wish, b.season.fine, b.season.plan]) === '[[],null,0,null]' && b.season.cup !== undefined)));
    if (b.season && !v3) { const due = dueOf(a); check(tag + ': 하던 시즌의 컵', b.season.cup === null ? m.note === (due || a.club.tier < 2 ? null : 'cup.next') : due && m.note === 'cup' && JSON.stringify(b.season.cup.due) === JSON.stringify(due), JSON.stringify([m.note, due, b.season.cup && b.season.cup.due])); }
    const again = G.migrate(JSON.parse(JSON.stringify(b)));
    check(tag + ': 연 것을 다시 열어도 같고 알림도 다시 뜨지 않는다', JSON.stringify(again.doc) === JSON.stringify(b) && again.note === null && !again.fixed.length && !again.opened.length);
    check(tag + ': 선수가 그대로', JSON.stringify([a.me.name, a.me.nameEn, a.me.role, a.me.lv, a.me.attr, a.me.look, a.me.h, a.me.w, a.me.no]) === JSON.stringify([b.me.name, b.me.nameEn, b.me.role, b.me.lv, b.me.attr, b.me.look, b.me.h, b.me.w, b.me.no]));
    check(tag + ': 구단과 돈이 그대로', JSON.stringify([a.club, a.wallet]) === JSON.stringify([b.club, b.wallet]));
    if (a.season) check(tag + ': 시즌이 그대로', a.season.n === b.season.n && a.season.round === b.season.round && JSON.stringify([a.season.tables, a.season.results, a.season.my]) === JSON.stringify([held(a, b.season.tables), b.season.results, b.season.my]));
    const kept = Object.keys(a).every((k) => k in b) && a.history.length === b.history.length;
    check(tag + ': 사라진 칸이 없다', kept);
    if (a.club) check(tag + ': 저장 칸 요약', goodSummary({ ...slotSummary(b), rev: 1 }), JSON.stringify(slotSummary(b)));
    try {
      let s = JSON.parse(JSON.stringify(b));
      if (!s.club) s = G.joinClub(s, clubOf(G, s, 0)).state;
      if (!G.seasonOver(s)) { G.preview(s); s = season(G, s); }
      check(tag + ': 이어서 시즌 끝까지 한다', G.seasonOver(s) && G.validateCareer(s).ok, JSON.stringify(G.validateCareer(s).errors));
      check(tag + ': 다시 저장하고 열어도 같다', G.migrate(JSON.parse(JSON.stringify(s))).ok);
      // 기록장: 옛 경기의 한 경기 최고는 다 적혀 있지 않다. 평범한 첫 경기를 최고라 하지 않고, 그 뒤로는 저장에 경기마다 적혀 있는 것(골 · 도움 · 평점)만 '시즌 최고' 라 한다. 공 뺏기와 선방은 옛 경기를 몰라 말하지 않는다
      if (!a.book && a.club && !G.seasonOver(b) && (a.history.length || a.season.my.m > 0)) {
        const run = (st, rec) => { const k = G.kickoff(st), c = k.intent.context.career, L = Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1, rec: { goals: 0, assists: 0, shots: 0, passes: 3, steals: 0, knockdowns: 0, saves: 0, clashWins: 0, dodges: 0, specials: 0, ults: 0 } })); Object.assign(L[c.mySlot].rec, rec); return G.applySummary(k.state, { score: [1, 2], players: L, events: [], goals: [], timeline: [] }, c); };
        const one = run(JSON.parse(JSON.stringify(b)), { goals: 1, shots: 2, steals: 1 });
        check(tag + ': 옛 저장의 첫 경기는 신기록이 아니다', one.ok && one.report.fresh.length === 0, JSON.stringify(one.report.fresh));
        if (!G.seasonOver(one.state)) { const two = run(one.state, { goals: 12, shots: 14, steals: 40 }); check(tag + ': 그다음의 큰 골은 말하고, 모르는 뺏기는 말하지 않는다', two.ok && two.report.fresh.includes('g') && !two.report.fresh.includes('st') && two.state.book.late === true, JSON.stringify(two.report.fresh)); }
      }
      // 미션 (CAREER_SPEC 6.5): 킥오프한 라운드는 저장에 적힌 셋 그대로, 아직 뛰지 않은 라운드는 열자마자 새 셋, 스페셜은 두 라운드 안에
      const old = (st) => st.season.missions.match.every((id) => /^M/.test(id)), fresh = (st) => st.season.missions.match.every((id) => /^N/.test(id));
      let q = JSON.parse(JSON.stringify(b)); if (q.club && !q.season.end && a.quest) q = toLeague(G, q); let first = a.quest ? 5 : 2;       // 스페셜이 이미 도는 저장(시험판 7 부터)은 하나를 끝낸 뒤 둘에서 네 라운드를 쉰다: 네 라운드를 다 쉰 날까지 본다
      if (!q.club) { q = G.joinClub(q, clubOf(G, q, 0)).state; first = 4; } else if (G.seasonOver(q)) q = G.acceptOffer(q, q.season.end.pick).state;
      else if (!a.quest && a.season.tries === 0) {
        const rest = (d) => { const x = JSON.parse(JSON.stringify(d.season)); delete x.missions; for (const k of ['cup', 'skips', 'wish', 'fine', 'plan']) delete x[k]; x.tables = held(a, x.tables); x.scores = held(a, x.scores); return JSON.stringify([x, d.season.missions.season]); };
        check(tag + ': 뛰지 않은 라운드는 바로 새 셋, 바꿀 수도 있다', fresh(q) && MI.okMissions(q.season.missions.match, q.me.role) && G.preview(q).swap && !G.preview(q).special && G.preview(q).missions.every((v) => v.n > 0 && v.reward.coin > 0), q.season.missions.match.join());
        check(tag + ': 다시 열어도 같은 셋, 시즌의 다른 칸은 그대로', JSON.stringify(G.migrate(JSON.parse(JSON.stringify(a))).doc.season.missions) === JSON.stringify(q.season.missions) && JSON.stringify(G.migrate(JSON.parse(JSON.stringify(q))).doc.season.missions) === JSON.stringify(q.season.missions) && rest(a) === rest(q));
        q = playOne(G, q, 0);
        if (G.seasonOver(q)) q = G.acceptOffer(q, q.season.end.pick).state;
      } else if (a.season.missions.match.every((id) => /^M/.test(id))) {
        check(tag + ': 하던 라운드의 미션 셋이 그대로', JSON.stringify([a.season.missions.match, a.season.missions.pick]) === JSON.stringify([q.season.missions.match, q.season.missions.pick]) && old(q));
        check(tag + ': 옛 미션도 화면에 뜬다', G.preview(q).missions.every((v) => v.n > 0 && v.reward.coin > 0) && !G.preview(q).swap && !G.preview(q).special);
        const k = G.kickoff(q), was = k.intent.context.career.mission; check(tag + ': 옛 미션을 끝까지 센다', MI.knownMission(was) && G.applySummary(k.state, { score: [9, 0], players: Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1, rec: { goals: id < 5 ? 2 : 0, assists: 2, shots: 9, passes: 30, steals: 5, knockdowns: 5, saves: 3 } })) }, k.intent.context.career).report.mission.done, was);
        q = playOne(G, q, 0);
        if (G.seasonOver(q)) q = G.acceptOffer(q, q.season.end.pick).state;
      }
      q = toLeague(G, q);
      check(tag + ': 다음 라운드부터 새 미션 셋', fresh(q) && MI.okMissions(q.season.missions.match, q.me.role) && (G.preview(q).swap || Number.isInteger(q.season.missions.swap)), q.season.missions.match.join());
      let met = null; const seen = [q.season.missions.match.join()];
      for (let i = 0; i < first && !met; i++) { met = G.preview(q).special; if (!met) { q = toLeague(G, playOne(G, q, 0)); if (G.seasonOver(q)) q = G.acceptOffer(q, q.season.end.pick).state; seen.push(q.season.missions.match.join()); } }
      check(tag + ': 스페셜 미션이 곧 나온다', met && met.prize && met.len >= 1 && new Set(seen).size === seen.length, JSON.stringify(q.quest));
    } catch (e) { check(tag + ': 이어서 시즌 끝까지 한다', false, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
}

// ── 시험판 9 와 같은 앞날 ─────────────────────────────────────────────
{
  const i = process.argv.indexOf('--against'), old = i > 0 ? await from(path.resolve(process.argv[i + 1])) : null, file = !old && fs.existsSync(BASE9) ? JSON.parse(fs.readFileSync(BASE9, 'utf8')) : null;
  const base = file && Object.fromEntries(Object.entries(file.rows).map(([k, x]) => [k, Object.fromEntries(x.split(' ').map((v, j) => [file.keys[j], v]).filter(([, v]) => v))]));
  check('앞날: 견줄 것이 있다 (saves/base_t9.json 이나 --against)', old || base);
  const same = async (tag, now, was, fp) => {
    if (was) { const d = moved(Object.fromEntries(Object.entries(was).filter(([k]) => k in now)), now); check(tag + ': 시험판 9 와 잎마다 같다', !d.length, d.length + '곳 ' + d.slice(0, 4).map((x) => x[0] + ' ' + JSON.stringify(x[1]) + ' → ' + JSON.stringify(x[2])).join(' | ')); return; }
    const bad = []; for (const k of Object.keys(fp)) if (k in now && await print(now[k]) !== fp[k]) bad.push(k);
    check(tag + ': 시험판 9 와 지문이 같다', !bad.length, bad.join(' · '));
  };
  if (old || base) {
    for (const [f, docs] of samples()) for (const [name, doc] of Object.entries(docs)) {
      const tag = f + ' ' + name;
      if (doc.v >= 3) continue;                          // 시험판 9 가 열지 못하는 저장이다
      try { const now = future(G, doc); await same(tag, now, old && future(old, doc), base && base[tag]); } catch (e) { check(tag + ': 시험판 9 와 견준다', false, e.stack.split('\n').slice(0, 3).join(' | ')); }
    }
    await same('선수단 1,000 씨앗', squads(G), old && squads(old), base && base['']);
  }
}

// ── 앞날의 저장: 시험판 11 · 12 의 칸은 시험판 10 이 몰라도 글자까지 남는다 ──────────────────
for (const [name, doc] of Object.entries(fs.existsSync(path.join(DIR, 'next.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'next.json'), 'utf8')) : {})) {
  const tag = 'next ' + name, m = G.migrate(cp(doc)), by = migrateDoc('career', cp(doc));
  check(tag + ': 고침 없이 열리고 글자까지 같다', m.ok && !m.fixed.length && !m.note && !by.err && (m.opened.length ? !lost(doc, m.doc).filter((x) => x !== '.call' && !/^\.season\.end\.(offers|pick|moves)/.test(x)).length : JSON.stringify(m.doc) === JSON.stringify(doc)) && JSON.stringify(G.migrate(by.doc).doc) === JSON.stringify(m.doc), JSON.stringify([m.code, m.errors, m.fixed, m.ok && moved(doc, m.doc).slice(0, 5)]));
  if (!m.ok) continue;
  const keep = (d) => JSON.stringify([d.names, Object.entries(d.me.sp.slots).filter(([k]) => /2|3|second|third/.test(k)), d.me.look.acc, d.me.look.tint, d.opts.lock, d.opts.later, d.train.best, d.train.later, d.heroes, d.scout, d.wallet.ticket, d.wallet.stamp, d.wallet.token, d.wallet.scroll, d.book.later, d.quest.later, d.me.abil.later]);
  let s = m.doc;
  if (!G.seasonOver(s)) s = season(G, s);
  check(tag + ': 한 시즌을 뛰어도 그대로', keep(s) === keep(doc), keep(s) + ' ← ' + keep(doc));
  s = G.acceptOffer(s, s.season.end.pick).state;
  s = playOne(G, s, 0);
  check(tag + ': 서명하고 다음 시즌을 뛰어도 그대로', keep(s) === keep(doc), keep(s));
  const re = G.migrate(cp(s));
  check(tag + ': 다시 열어도 그대로', re.ok && !re.fixed.length && keep(re.doc) === keep(doc), re.fixed.join());
  const hurt = cp(s); hurt.train.chances = 'x'; hurt.quest.gap = 'x'; hurt.me.abil.wear = 0; hurt.book.seasons = 0; hurt.gear.n = 0;
  const mended = G.migrate(hurt);
  check(tag + ': 곁의 칸이 상해 고칠 때에도 모르는 칸은 남는다', mended.ok && mended.fixed.length > 0 && keep(mended.doc) === keep(doc), JSON.stringify([mended.code, mended.errors, mended.fixed, mended.ok && keep(mended.doc)]));
  const high = { ...cp(doc), need: G.LEVEL + 1 };
  check(tag + ': 더 높은 단계의 저장은 깨졌다고 하지 않는다', G.migrate(high).code === 'newer' && migrateDoc('career', high).err === 'newer' && JSON.stringify(G.migrate(high).doc) === JSON.stringify(high));
}

// ── 상한 저장 (15.1 · K13): 칸을 하나씩 지우거나 망가뜨린다. 어떤 것도 오류를 던지지 않는다. 열린 것은 한 경기를 마치고 다시 열린다 ──────────
{
  const BAD = [undefined, null, -1, 'x', [], {}, 1e9, true], by = Object.fromEntries(samples().flatMap(([f, docs]) => Object.entries(docs).map(([k, d]) => [f + ' ' + k, d])));
  const paths = (o, at = []) => (o && typeof o === 'object' && at.length < 4 ? Object.keys(o).slice(0, Array.isArray(o) ? 2 : undefined).flatMap((k) => [[...at, k], ...paths(o[k], [...at, k])]) : []);
  let n = 0, open = 0, i = 0; const threw = [], stuck = [], codes = new Set();
  // 이 판의 저장 (컵이 도는 중 · 컵까지 마친 시즌 끝): 컵의 칸도 망가뜨린다
  { let s = G.migrate(cp(by['t9 T2_r2'])).doc; s = toLeague(G, s); if (!G.seasonOver(s)) s = playOne(G, s, 0); by['지금 컵'] = G.kickoff(s).state; by['지금 시즌 끝'] = season(G, s); }
  // 심사가 찾은 것은 언제나 본다 (S1 기사의 시즌과 호수 · S2 경기에서 나올 수 없는 골): 열린 저장의 리그 화면이 비거나 서지 않는다
  const FOUND = [undefined, null, 'x', {}, -1, 1.5].flatMap((v) => [['news.0.s', v], ['news.0.issue', v]]).concat([3e6, 1e9].flatMap((v) => [['season.scores.kr_l3.0', v], ['season.tables.kr_l3.2.3', v]])).map(([p, v]) => ['t8 FW_shop', p.split('.'), v]);
  const found = FOUND.length;
  const every = function* () { yield* FOUND; for (const name of ['지금 컵', '지금 시즌 끝', 't6 FW_kickoff', 't7 FW_title', 't72 FW_shop', 't8 FW_seasonend', 't9 FW_shop', 't9 T2_call_end', 't9 T2_r4_kickoff', 't9 GK_T2'].filter((k) => by[k])) for (const p of paths(by[name])) for (const v of BAD) if ((i += 1) % 11 === 0) yield [name, p, v]; };
  for (const [name, p, v] of every()) {
    const d = cp(by[name]), at = p.slice(0, -1).reduce((o, k) => o[k], d), k = p[p.length - 1], tag = `${name} ${p.join('.')} ← ${v === undefined ? '없음' : JSON.stringify(v)}`;
    if (v !== undefined) at[k] = v; else if (Array.isArray(at)) at.splice(k, 1); else delete at[k];
    n += 1;
    let m;
    try { m = G.migrate(migrateDoc('career', d).doc || d); } catch (e) { threw.push(tag + ' ' + e.message); continue; }
    if (!m.ok) { if (p[0] !== 'need' && p[0] !== 'v') codes.add(m.code); continue; }      // 큰 수가 든 need · v 는 새 버전의 저장과 가릴 수 없다: 읽기만 한다
    open += 1;
    try {
      let s = m.doc;
      if (!s.club) s = G.joinClub(s, clubOf(G, s, 0)).state;
      const from = Date.now(); for (const a of s.news) if (!Number.isInteger(G.renderArticle(a).season + G.renderArticle(a).issue)) throw new Error('news');
      G.standings(s); G.leaders(s); G.awardsOf(s); G.lineOf(s); if (Date.now() - from > 3000) throw new Error('the league screen stands still');
      if (G.seasonOver(s)) s = G.acceptOffer(s, s.season.end.pick).state;
      G.preview(s);
      s = playOne(G, s, 0);
      if (!G.migrate(cp(s)).ok) throw new Error('reopen');
    } catch (e) { stuck.push(tag + ' ' + e.message); }
  }
  check(`상한 저장 ${n}벌: 여는 일이 오류를 던지지 않는다`, n >= 100 + found && !threw.length, threw.length + ' ' + threw.slice(0, 4).join(' | '));
  check(`상한 저장: 열린 ${open}벌은 경기를 마치고 다시 열린다`, open >= 100 && !stuck.length, stuck.length + ' ' + stuck.slice(0, 4).join(' | '));
  check('상한 저장: 못 여는 것은 언제나 broken 이나 format 이다', [...codes].every((c) => c === 'broken' || c === 'format'), [...codes].join());
}

// ── 연습장의 메달 (13.5 · K13) ──────────────────────────────────────────
{
  const rec = (at) => Object.fromEntries(['cross', 'guard'].map((id) => [id, { m: 3, at }])), old = G.migrate(cp(samples().find(([f]) => f === 't8')[1].FW_season2)).doc, one = G.settleMedals(cp(old), rec([0, 0, 0]));
  const T = 1.8e12;
  let d = null; for (let k = 5; !d; k++) { const x = G.randomDraft(k); if (G.checkDraft(x).ok) d = x; }
  const born = G.createCareer(d, 5, T);
  check('메달: 새 저장은 만든 때를 적고 옛 저장은 0 이다', born.train.from === T && old.train.from === 0);
  if (!one.n) later('메달의 코인', 'loop.js 의 settleMedals 가 아직 껍데기다 (가)');
  else {
    check('메달: 옛 저장은 옛 메달의 값을 받는다', one.coin > 0 && one.state.wallet.coin === old.wallet.coin + one.coin && one.state.train.medal.cross === 3, JSON.stringify([one.n, one.coin]));
    const two = G.settleMedals(G.migrate(cp(one.state)).doc, rec([0, 0, 0]));
    check('메달: 두 번 열어도 한 번만 받는다', two.n === 0 && two.coin === 0 && two.state.wallet.coin === one.state.wallet.coin);
    const none = G.settleMedals(cp(born), rec([T - 5, T - 5, T - 5])), gold = G.settleMedals(none.state, { cross: { m: 3, at: [T + 9, T + 9, T + 9] } });
    check('메달: 새로 만든 저장이 옛 금메달로 받는 코인은 0', none.coin === 0 && none.state.wallet.coin === born.wallet.coin, JSON.stringify([none.n, none.coin]));
    check('메달: 그 뒤에 다시 딴 금은 100', gold.coin === 100 && gold.state.wallet.coin === born.wallet.coin + 100, JSON.stringify([gold.n, gold.coin]));
  }
}
console.log(`compat_proof: PASS ${pass}  FAIL ${fail}  SKIP ${skip}`);
process.exit(fail || !pass ? 1 : 0);
