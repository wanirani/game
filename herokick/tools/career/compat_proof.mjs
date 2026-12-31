#!/usr/bin/env node
// tools/career/compat_proof.mjs — 옛 판에서 하던 도전 모드가 지금 판에서 그대로 열리는가. 담당 career.
//   node tools/career/compat_proof.mjs                     saves/ 의 표본을 모두 연다 (고치지 않고 열려야 하고, 선수 · 구단 · 순위 · 돈이 같아야 하고, 한 시즌을 더 할 수 있어야 한다)
//   node tools/career/compat_proof.mjs --make <게임 폴더> <이름>   그 폴더의 코드로 표본을 만든다 (시험판을 올릴 때마다 한 번)
//   node tools/career/compat_proof.mjs --against <시험판 9 의 폴더>   옛 표본의 이번 시즌 · 제안 · 서명 · 다음 시즌이 그 폴더의 코드가 낸 것과 같은지 잎마다 견준다 (다르면 자리와 값을 보인다)
//   node tools/career/compat_proof.mjs --base <시험판 9 의 폴더>      같은 것의 지문을 saves/base_t9.json 에 적는다. 아무 이름 없이 돌리면 그 지문과 견준다. 시험판 9 의 코드가 바뀌었을 때에만 다시 만든다
//   node tools/career/compat_proof.mjs --next               시험판 11 · 12 의 칸을 채운 표본 saves/next.json 을 만든다 (한 번. 있으면 거절한다)
//   node tools/career/compat_proof.mjs --next2              종류가 서로 다른 필살기 셋을 가진 표본 saves/next2.json 을 만든다 (next.json 은 '같은 종류가 셋인 저장' 이다. GROW_SPEC 9.6)
//   … --up [--part 1/3]                     시험판 11 의 세 판(11.0 · 11.1 · 11.2)을 메모리에서 켜고(파일은 고치지 않는다) 옛 표본을 차례로 올려 본다: GROW_SPEC 9장. 이름 없이 돌리면 표본 셋에 하나만 본다
//   … --all [--part 1/4]                    칸 하나가 상한 저장을 빠짐없이 (다른 때는 열한 벌에 하나): 열고, 한 경기를 마치고, 다시 연다
//   … --play [--part 1/4] [--half 30]       표본마다 진짜 시뮬레이션으로 한 경기를 하고 다시 연다 (이 트리와 11.0 · 11.1 · 11.2). 오래 걸린다: 나누어 돌린다
//   … --strict                              아직 몸이 없는 규칙(메달의 셈 같은 껍데기) 때문에 건너뛴 검사도 실패로 센다: 여섯 묶음을 합친 뒤에는 언제나 이렇게 돌린다
// 표본은 한 번 만들면 고치지 않는다. 여기서 실패하면 표본이 아니라 게임(state.js 의 MIGRATE · repair)을 고친다.
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { asShipped } from './ship_all.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(HERE, 'saves');

// ── 앞으로의 판을 메모리에서 켠다 (ship_all.mjs 의 표): 주소 끝의 ?v4 … ?v6 이 들여오는 모든 모듈로 이어져, 한 프로그램 안에 판마다 따로 선다 ──
const VERS = { v4: ['11.0', 'on', { yard: true, names: true }, 4], v5: ['11.1', 'grow', {}, 5], v6: ['11.2', 'gk', {}, 5], v7: ['11.1 에서 셋째 칸을 연 판', 'grow', { third: true }, 5], v8: ['미션의 표만 시험판 9 의 것인 이 판', ''] }, TAIL = /\?(v[4-8])$/;
// 11.1 은 새 몸으로 다시 재어 미션 몇 줄을 뺐다 (GROW_SPEC 12.7). 줄이 빠지면 뽑기의 순서가 모두 달라져 시험판 9 와 견줄 수 없으므로, 견줄 때에는 그 줄만 메모리에서 옛 표로 돌려 놓는다: 표 말고 다른 것이 달라지면 여전히 붉다
const OLD_ROWS = {
  'src/data/career/missions.js': [["0: { FW: ['N08', 'N33b'],", "0: { FW: ['N08'],"], ["1: { FW: ['N15'], DF: ['N17', 'N23', 'N23b', 'N28'] },", "1: { DF: ['N23', 'N28'] },"], [/\n {2}3: \{ \.\.\.LONG, .*/, '\n  3: LONG,'], ['at: { FW: [2, 1], MF: [2, 2, 2], DF: [1] }', 'at: { FW: [2, 1, 2], MF: [2, 2, 2], DF: [1] }']],
  'src/data/career/specials.js': [["0: { FW: ['S14', 'S15'], DF: ['S05', 'S15', 'S16'], GK: ['S03'] },", "0: { FW: ['S15'], DF: ['S05', 'S15', 'S16'] },"]],
};
const oldRows = (rel, src) => (OLD_ROWS[rel] || []).reduce((s, [a, b]) => { const x = s.replace(a, b); if (x === s) throw new Error(`compat_proof: ${rel} 에 ${a} 가 없다`); return x; }, src);
registerHooks({
  resolve(spec, ctx, next) { const r = next(spec, ctx), v = (TAIL.exec(ctx.parentURL || '') || [])[1]; return v && r.url.startsWith('file:') && !r.url.includes('?') ? { ...r, url: r.url + '?' + v } : r; },
  load(url, ctx, next) {
    const v = (TAIL.exec(url) || [])[1]; if (!v) return next(url, ctx);
    const file = fileURLToPath(url.replace(TAIL, '')), rel = path.relative(ROOT, file).split(path.sep).join('/'), [, mode, more, level] = VERS[v], src = fs.readFileSync(file, 'utf8');
    if (!rel.startsWith('src/')) return next(url, ctx);
    if (!mode) return { format: 'module', shortCircuit: true, source: oldRows(rel, src) };
    const text = asShipped(rel, src, mode, more) || src;
    return { format: 'module', shortCircuit: true, source: rel === 'src/career/state.js' ? text.replace(/export const LEVEL = \d+;/, `export const LEVEL = ${level};`) : rel === 'src/core/store_migrate.js' ? text.replace(/(career: \{ v: \d+, level: )\d+/, '$1' + level) : text };
  },
});
const from = async (root, tail = '') => {
  const g = (f) => import(pathToFileURL(path.join(root, 'src/career', f)).href + tail);
  const all = await Promise.all(['state.js', 'season.js', 'match.js', 'transfer.js', 'growth.js', 'gen.js', 'gear.js', 'ability.js', 'loop.js', 'news.js', '../data/career/gear.js', '../data/career/leagues.js'].map(g));
  if (fs.existsSync(path.join(root, 'src/career/cup.js'))) all.push(await g('cup.js'));                      // 골이야컵 (시험판 10 부터)
  if (tail) all.push(...await Promise.all(['../data/career/loop.js', '../data/career/people.js', '../data/career/career_balance.js', '../data/playerdef.js', '../core/store_migrate.js', '../sim/index.js'].map(g)));
  await (await import(pathToFileURL(path.join(root, 'src/data/index.js')).href + tail)).loadData();      // 필살기의 이름이 속성의 표를 읽는다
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
 * 시험판 11 을 켠 판에서는 새로 더한 칸(외형의 셋, 몸, 다시 정할 권리, 필살기 수업)을 빼고 견준다. 레벨 15 부터는 필살기 수업이 먼저 오므로 연 날의 것만 견준다.
 * 시험판 11.1 은 새 몸으로 핫케이크 리그를 다시 재어 내 평점의 기준(rate.tune)을 고쳤다. 핫케이크에서 끝낸 시즌은 내 평점이 든 조각(책 · 표 · 결산)을 견주지 않는다: 앞의 기준을 넣은 나무와 --against 로 잎마다 견주면 다른 것은 내 평점뿐이다(6.53 → 6.41). 순위표와 다른 경기의 결과(표3)는 그대로 견준다.
 * 시험판 9 는 핫케이크까지 안다. 그 위가 열린 판에서는 핫케이크의 구단이 시즌마다 위와 바뀌므로 시즌 끝의 제안을, 그리고 서명한 뒤로는 핫케이크의 칸('3' 이 붙은 조각)과 핫케이크에서 뛰는 저장의 앞날을 견주지 않는다 */
function future(G, doc) {
  const out = {}, tierOf = (id) => G.getLeague(id).tier, part = (o, ok) => Object.fromEntries(Object.entries(o).filter(([id]) => ok(tierOf(id)))), low = (o) => part(o, (t) => t < 3), hot = (o) => part(o, (t) => t === 3), high = G.OPEN_TIER > 3, was = doc.me.look || {};
  const mine = (me) => { if (!(G.LEVEL >= 4)) return me; const { body, ...x } = me, look = { ...me.look }; for (const k of ['brow', 'tint', 'sock']) if (!(k in was) && !look[k]) delete look[k]; return { ...x, look, ...('rebuild' in me ? { rebuild: 0 } : null) }; };
  const plain = (l) => (G.LEVEL >= 5 ? l.slice(0, 3).map(({ id, name, desc }) => ({ id, name, desc })) : l), taught = (l) => (G.LEVEL >= 5 ? l.filter((x) => !x.sp).map((x, i) => ({ ...x, best: i === 0 && !x.done })) : l);
  const see = (at, s) => {
    const x = s.season, e = x && x.end;
    Object.assign(out, { [at + '.리그']: low(s.leagues), [at + '.리그3']: hot(s.leagues), [at + '.나']: [mine(s.me), s.club && { ...s.club, card: 0 }, s.wallet, s.train.last, s.train.chances, s.playMin, s.rng, s.call && s.call.tier > 3 ? null : s.call], [at + '.스페셜']: s.quest, [at + '.신문']: at === '연 때' ? s.news : s.news.map(({ side, body, slots: { scene, ...slots } = {}, ...x }) => ({ ...x, slots })), [at + '.책']: [s.book.seasons, s.book.foes, s.history] });
    if (x) Object.assign(out, { [at + '.표']: [low(x.tables), low(x.scores), x.results, x.my, x.mates, x.log], [at + '.표3']: [hot(x.tables), hot(x.scores)], [at + '.미션']: x.missions });
    if (e) Object.assign(out, { [at + '.결산']: [e.rank, e.champ, e.mvp, e.rep, e.rate, e.prize, e.pop, e.moves.filter((m) => tierOf(m.from) < 4 && tierOf(m.to) < 4)], [at + '.제안']: [e.offers, e.pick] });
    if (s.club) out[at + '.상점'] = [G.GEAR_SLOTS.map((k) => G.goodsList(s, k)), ['shot', 'drib', 'play'].map((k) => G.abilList(s, k)), G.sponList(s), taught(G.lessonList(s)), plain(G.spChoices(s))];
    if (G.LEVEL >= 5 && at !== '연 때' && s.me.lv >= 15) for (const k of ['.나', '.상점']) delete out[at + k];
  };
  let prize = false, top = false;
  const dry = (s) => { if (s.season && s.season.cup) s.season.cup = null; return s; };
  let s = dry(G.migrate(cp(doc)).doc), k = 0;
  if (!s.club) s = dry(G.joinClub(s, clubOf(G, s, 0)).state);
  see('연 때', s);
  while (!G.seasonOver(s)) s = playOne(G, s, k++);
  prize = Array.isArray(s.season.end.awards) && s.season.end.awards.length > 0;
  see('시즌 끝', s); top = s.club.tier > 2; if (high && top) delete out['시즌 끝.나'];      // 위에서 오는 제안을 뽑는다
  if (G.LEVEL >= 5 && top) for (const k of ['책', '표', '결산']) delete out['시즌 끝.' + k];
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
  const less = copy(G.migrate(t7.FW_end).doc);
  for (const { id: lid, tier } of L.LEAGUES) if (tier > 2) { delete less.leagues[lid]; delete less.season.tables[lid]; delete less.season.scores[lid]; }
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
  if (L.OPEN_TIER > 3) await cakes(G, g, out, { endWith, upto, size, R, B });
}

/**
 * 10. 시험판 10.1 부터의 것: 컵케이크 리그(열두 구단 · 11라운드)의 저장. 카드와 약속을 고른 서명, 라운드 0 과 킥오프, 리그의 한가운데, 컵의 날 · 4강 앞 · 우승,
 * 시즌 끝의 우승 · 가운데 · 꼴찌(케이크 리그를 여는 판이 제안을 다시 뽑는다), 케이크의 조건을 이미 채운 시즌 도중(그 판에서 초대장을 받는다), 상점의 물건을 걸친 저장, 네 포지션
 */
async function cakes(G, g, out, { endWith, upto, size, R, B }) {
  const rise = async (s) => { let e = G.seasonOver(s) ? s : null; for (let i = 0; !(e && e.season.end.offers.some((o) => o.tier === 4)); i++) { if (i > 400) throw new Error('no offer from tier 4'); e = await upto(e ? G.acceptOffer(e, Math.max(0, e.season.end.offers.findIndex((o) => o.tier === 3))).state : s, 'good', R.hashRng('up101', i)); } return e; };
  const sign = (e, cards) => { const E = e.season.end, k = E.offers.findIndex((o) => o.tier === 4), w = G.wishesOf(e, E.offers[k]), c = G.cardsOf(E.offers[k]); return G.acceptOffer(e, k, { card: cards ? c[cards % c.length] : null, pick: w[cards % w.length] || null }).state; };
  const end3 = await rise(out.T3_end_champ), four = sign(end3, 1);
  Object.assign(out, { T4_offer: end3, T4_r0: four, T4_r0_kickoff: G.kickoff(four).state });
  let s = four; const r = R.hashRng('r101');
  for (const k of [3, 5, 8, 10]) { s = await upto(s, 'normal', r, k); out['T4_r' + k] = s; }
  out.T4_r5_kickoff = G.kickoff(out.T4_r5).state;
  let day = four; while (G.dayOf(day).kind !== 'cup') day = await upto(day, 'normal', R.hashRng('day101'), day.season.round + 1);
  Object.assign(out, { T4_cup_day: day, T4_cup_kickoff: G.kickoff(day).state, T4_cup_rest: G.restCup(day).state });
  const cup = async (tag, ok) => { for (let i = 0; i < 400; i++) { let x = four; const q = R.hashRng(tag, i); while (!G.seasonOver(x)) { const pre = G.preview(x), k = G.kickoff(x); x = G.applySummary(k.state, B.playBot(k.intent, pre, 'good', q), k.intent.context.career).state; if (ok(x.season.cup)) return x; } } throw new Error('no such cup: ' + tag); };
  out.T4_cup_semi = await cup('semi101', (c) => c.at === 2 && c.end === null);
  out.T4_cup_won = await cup('won101', (c) => c.end === 'win');
  out.T4_end_champ = await endWith(four, 'good', 'c4', (e) => e.champ);
  out.T4_end_mid = await endWith(four, 'normal', 'm4', (e) => e.rank > 3 && e.rank < 8);
  out.T4_end_last = await endWith(four, 'weak', 'l4', (e, x) => e.rank === size(x));
  const { OPEN_TIER } = await g('src/data/career/leagues.js');
  if (OPEN_TIER < 5) { const next = JSON.parse(JSON.stringify(await upto(sign(out.T4_end_champ, 2), 'good', R.hashRng('go5'), 7))); next.me.pop = Math.max(next.me.pop, 60); out.T4_ready5 = next; }      // 케이크가 닫힌 판만: 인기도만 채워 준다, 케이크의 문턱(36)을 넘긴 우승자. 열린 판에서는 우승자의 제안이 모두 케이크에서 온다
  if (out.T3_shop_end) out.T4_shop = await upto(sign(await rise(out.T3_shop_end), 3), 'normal', R.hashRng('shop101'), 4);
  for (const [k, from] of [['GK', out.GK_T2], ['DF', out.DF_T3]]) out[k + '_T4'] = await upto(sign(await rise(from), 1), 'normal', R.hashRng(k + '101'), 6);
  if (OPEN_TIER > 4) await summit(G, g, out, { endWith, upto, size, R, B });
}

/**
 * 11. 시험판 10.2 부터의 것: 케이크 리그(가장 높은 리그, 별이 있는 구단)의 저장. 제안을 받은 시즌 끝, 라운드 0 과 킥오프, 별을 잡은 시즌 도중, 더비와 마지막 라운드 앞,
 * 컵의 날 · 4강 앞 · 결승 앞 · 우승, 시즌 끝의 우승 · 가운데 · 강등, 우승한 다음 시즌(기록실의 정상의 판), 상점의 물건을 걸친 저장, 다른 포지션
 */
async function summit(G, g, out, { endWith, upto, size, R, B }) {
  const top = (e) => e.season.end.offers.some((o) => o.tier === 5);
  const rise = async (s) => { let e = G.seasonOver(s) ? s : null; for (let i = 0; !(e && top(e)); i++) { if (i > 400) throw new Error('no offer from tier 5'); e = await upto(e ? G.acceptOffer(e, Math.max(0, e.season.end.offers.findIndex((o) => o.tier === 4))).state : s, 'good', R.hashRng('up102', i)); } return e; };
  const sign = (e, cards, tier = 5) => { const E = e.season.end, k = E.offers.findIndex((o) => o.tier === tier), w = G.wishesOf(e, E.offers[k]), c = G.cardsOf(E.offers[k]); return G.acceptOffer(e, k, { card: cards ? c[cards % c.length] : null, pick: w[cards % w.length] || null }).state; };
  const end4 = await rise(out.T4_end_champ), five = sign(end4, 1);
  Object.assign(out, { T5_offer: end4, T5_r0: five, T5_r0_kickoff: G.kickoff(five).state });
  let s = five; const r = R.hashRng('r102');
  for (const k of [2, 5, 6, 8, 10]) { s = await upto(s, 'good', r, k); out['T5_r' + k] = s; }
  out.T5_r5_kickoff = G.kickoff(out.T5_r5).state;
  let day = five; while (G.dayOf(day).kind !== 'cup') day = await upto(day, 'normal', R.hashRng('day102'), day.season.round + 1);
  Object.assign(out, { T5_cup_day: day, T5_cup_kickoff: G.kickoff(day).state, T5_cup_rest: G.restCup(day).state });
  const cup = async (tag, ok) => { for (let i = 0; i < 400; i++) { let x = five; const q = R.hashRng(tag, i); while (!G.seasonOver(x)) { const pre = G.preview(x), k = G.kickoff(x); x = G.applySummary(k.state, B.playBot(k.intent, pre, 'good', q), k.intent.context.career).state; if (ok(x.season.cup, x)) return x; } } throw new Error('no such cup: ' + tag); };
  out.T5_cup_semi = await cup('semi102', (c) => c.at === 1 && c.end === null);
  out.T5_cup_final = await cup('final102', (c, x) => c.at === 2 && c.end === null && G.dayOf(x).kind === 'cup');
  out.T5_cup_won = await cup('won102', (c) => c.end === 'win');
  out.T5_end_champ = await endWith(five, 'good', 'c5', (e) => e.champ);
  out.T5_end_mid = await endWith(five, 'normal', 'm5', (e) => e.rank > 3 && e.rank < 8);
  out.T5_end_last = await endWith(five, 'weak', 'l5', (e, x) => e.rank === size(x));
  out.T5_champ_next = await upto(sign(out.T5_end_champ, 2), 'good', R.hashRng('next102'), 2);
  if (out.T4_shop) out.T5_shop = await upto(sign(await rise(out.T4_shop), 3), 'normal', R.hashRng('shop102'), 4);
  for (const [k, from] of [['GK', out.GK_T4], ['DF', out.DF_T4]]) out[k + '_T5'] = await upto(sign(await rise(from), 1), 'normal', R.hashRng(k + '102'), 6);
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
  // 시험판 11 의 칸을 채운 저장 (GROW_SPEC 9.6): 훈련장의 셋, 그 판에 필살기 셋이 있으면 레벨 18 과 30 의 필살기까지. 판이 LEVEL 4 보다 낮으면 만들지 않는다
  if (G.LEVEL >= 4) for (const [name, key, lv] of [['FW_yard', 'FW_shop', 1], ['FW_two', 'T2_r3', 18], ['FW_three', 'FW_shop', 30], ['GK_yard', 'GK_T2', 30], ['FW_new_yard', 'FW_joined', 1]]) if (out[key]) {
    let s = cp(out[key]); s.me.lv = Math.max(s.me.lv, lv); const one = G.spChoices(s)[0]; if (one && !s.me.sp.slots.first) s = G.pickSp(s, one.id).state;
    s = fill11(G, s); const m = G.migrate(cp(s)); if (!m.ok || m.fixed.length) throw new Error(name + ' ' + (m.fixed || m.errors)); out[name] = s;
  }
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
/** 시험판 11 의 칸을 규칙대로 채운 저장 (g = 켠 판의 함수들): 훈련장의 셋, 수업과 코인으로 배운 필살기 셋, 구호. --make 와 --next2 와 크기 재기가 함께 쓴다 */
function fill11(g, s) {
  if (g.handTrain) for (const [id, n] of [['d_aim', 1000], ['d_wall', 700], ['d_slalom', 900]]) s = g.handTrain(s, id, n).state;
  if (g.LEVEL < 5 || s.me.role === 'GK' || s.me.lv < 15) return s;
  s = cp(s);
  for (const [slot, lv] of [['second', 15], ['third', 28]]) {
    const L = s.me.lv >= lv ? g.lessonsFor(s).find((x) => x.sp) : null; if (!L) continue;
    s.teach.on = L.id; g._teach(s, { teach: { id: L.id } }, { [g.lessonKey(L, s.me.role)]: 99 }); const r = g.pickSp(s, g.spChoices(s, slot)[0].id, slot); if (r.ok) s = r.state;
  }
  s.me.sp.known = Object.fromEntries(Object.entries(s.me.sp.known).map(([k, n], i) => [k, i ? n : Math.max(n, 31)]));
  return g.pickCry(s, 6).state;
}
if (process.argv.includes('--next2')) {                      // 종류가 서로 다른 세 칸 (GROW_SPEC 9.6). 시험판 10 의 저장처럼 need 는 1 이다: 이 트리는 모르는 칸을 글자까지 남기고, 11.1 은 그대로 쓴다
  const file = path.join(DIR, 'next2.json'), N = await from(ROOT, '?v5'), src = JSON.parse(fs.readFileSync(path.join(DIR, 't9.json'), 'utf8')), out = {};
  if (fs.existsSync(file)) { console.log(file, '이미 있다. 표본은 고치지 않는다'); process.exit(1); }
  for (const [name, key, lv] of [['FW_three', 'FW_shop', 30], ['FW_two_end', 'T2_call_end', 18], ['FW_kickoff', 'T2_r4_kickoff', 31]]) {
    let s = N.migrate(cp(src[key])).doc; s.me.lv = Math.max(s.me.lv, lv); if (!N.seasonOver(s)) s.me.ap = 0;
    s = N.pickSp(s, N.spChoices(s)[0].id).state; s = fill11(N, s);
    const d = cp(s); d.need = 1; d.names = 1; d.me.rebuild = 0; delete d.me.body; d.gear.fresh = d.gear.fresh.filter((k) => !/^(up|body)\./.test(k)); d.opts.later = 'x'; d.me.sp.slots.turn2 = 4;
    out[name] = d;
  }
  fs.writeFileSync(file, JSON.stringify(out)); console.log(file, Object.keys(out).length, '표본', Math.round(fs.statSync(file).size / 1024) + ' KB'); process.exit(0);
}
const { slotSummary, goodSummary, migrateDoc, SCHEMA } = await import(pathToFileURL(path.join(ROOT, 'src/core/store_migrate.js')).href);
const MI = await import(pathToFileURL(path.join(ROOT, 'src/career/missions.js')).href);
let pass = 0; let fail = 0; let skip = 0;
const ALL = process.argv.includes('--all'), UP = ALL || process.argv.includes('--up'), PLAY = process.argv.includes('--play'), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, [NTH, OF] = arg('--part', '1/1').split('/').map(Number);
const later = (name, why) => { if (process.argv.includes('--strict')) check(name, false, why); else { skip += 1; console.log('SKIP', name, why); } };
/** 저장에 있던 리그의 칸만 (이 판에서 새로 열린 리그의 표는 더해지는 것이 맞다: league_proof.mjs 가 본다) */
const held = (a, x) => Object.fromEntries(Object.keys(a.leagues).filter((l) => l in x).map((l) => [l, x[l]]));
/** 저장 버전 3 (TOP_SPEC 15.3): 옛 저장의 잎(값) 가운데 새 문서의 같은 자리에 같은 값으로 있지 않은 것 */
const lost = (a, b, at = '') => (a && typeof a === 'object' ? Object.keys(a).flatMap((k) => (at === '' && ['v', 'need', 'sum'].includes(k) ? [] : lost(a[k], b === null || b === undefined ? undefined : b[k], at + '.' + k))) : Object.is(a, b) ? [] : [at]);
/** 15.3 의 표: 끝난 라운드와 킥오프한 경기 → 컵의 날 | null */
const dueOf = (d) => { const s = d.season, k = s && s.round + (s.tries > 0 ? 1 : 0); return !s || s.end || d.club.tier < 2 || k > 4 ? null : k < 3 ? [2, 4, 6] : [k, 5, 6]; };
const check = (name, ok, more = '') => { if (ok) pass += 1; else { fail += 1; console.log('FAIL', name, more); } };
if (!UP && !PLAY) for (const [f, docs] of samples()) {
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
    const gone = lost(a, b).filter((x) => !(redrawn && /^\.season\.end\.(offers|pick|moves)/.test(x)) && !(G.LEVEL >= 5 && x === '.me.rebuild') && !(m.opened.length && a.call === null && x === '.call')), turn = a.quest === undefined && a.season && !a.season.end && a.season.tries === 0;       // 시험판 6 의 뛰지 않은 라운드만 미션 셋이 새것이다 (아래)
    check(tag + ': 있던 값이 글자까지 그대로', !gone.filter((x) => !(turn && /^\.season\.missions\.(match\.[012]|pick)$/.test(x))).length, gone.slice(0, 5).join());
    const v3 = a.v >= 3;                                 // 시험판 10 부터의 표본: 채울 칸이 없고, 도는 컵은 그대로다
    if (v3) check(tag + ': 도는 컵이 그대로, 알림도 없다', m.note === null && b.need === SCHEMA.career.level && JSON.stringify(a.season && a.season.cup) === JSON.stringify(b.season && b.season.cup));
    else check(tag + ': 버전 3 의 빈 칸', b.v === 3 && b.need === SCHEMA.career.level && b.train.from === 0 && [b.train.best, b.train.medal, b.book.cup, b.book.awards, b.book.top].every((x) => JSON.stringify(x) === '{}') && !b.book.stars.length && (!b.season || (JSON.stringify([b.season.skips, b.season.wish, b.season.fine, b.season.plan]) === '[[],null,0,null]' && b.season.cup !== undefined)));
    if (b.season && !v3) { const due = dueOf(a); check(tag + ': 하던 시즌의 컵', b.season.cup === null ? m.note === (due || a.club.tier < 2 ? null : 'cup.next') : due && m.note === 'cup' && JSON.stringify(b.season.cup.due) === JSON.stringify(due), JSON.stringify([m.note, due, b.season.cup && b.season.cup.due])); }
    const again = G.migrate(JSON.parse(JSON.stringify(b)));
    check(tag + ': 연 것을 다시 열어도 같고 알림도 다시 뜨지 않는다', JSON.stringify(again.doc) === JSON.stringify(b) && again.note === null && !again.fixed.length && !again.opened.length);
    // 새 리그가 열리면 자리바꿈이 하나 늘어, 제안한 구단이 다른 리그로 갈 수 있다: 어느 제안을 받아도 선수의 단계와 구단의 리그가 같고, 그런 제안이 아니면 줄이 그대로다 (바로 위의 리그가 열려 모두 다시 뽑은 때는 빼고)
    if (redrawn) {
      const E = b.season.end, go = new Map(G.swaps(b).flatMap((x) => [[x.up, x.to], [x.down, x.from]])), off = (o) => go.has(o.club) && G.getLeague(go.get(o.club)).tier !== o.tier;
      check(tag + ': 어느 제안을 받아도 구단이 그 단계의 리그에 있다', E.offers.every((o, i) => { const x = G.acceptOffer(b, i).state; return x.club.tier === o.tier && G.myLeague(x).tier === o.tier; }), JSON.stringify(E.offers.map((o) => [o.kind, o.tier, o.club])));
      if (!G.leagueOfTier(a.club.tier + 1).some((l) => m.opened.includes(l.id))) check(tag + ': 옮겨 가지 않는 제안은 그대로다', E.pick === a.season.end.pick && a.season.end.offers.every((o, i) => (off(o) ? E.offers[i].kind === o.kind && E.offers[i].wage === o.wage && E.offers[i].club !== o.club : JSON.stringify(E.offers[i]) === JSON.stringify(o))), JSON.stringify([a.season.end.offers, E.offers]).slice(0, 400));
    }
    check(tag + ': 선수가 그대로', JSON.stringify([a.me.name, a.me.nameEn, a.me.role, a.me.lv, a.me.attr, a.me.h, a.me.w, a.me.no]) === JSON.stringify([b.me.name, b.me.nameEn, b.me.role, b.me.lv, b.me.attr, b.me.h, b.me.w, b.me.no]) && !lost(a.me.look, b.me.look).length && (G.LEVEL >= 4 || JSON.stringify(a.me.look) === JSON.stringify(b.me.look)));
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
if (!UP && !PLAY) {
  const { SHIP } = await import(pathToFileURL(path.join(ROOT, 'src/data/career/loop.js')).href), W = G.LEVEL >= 5 ? await from(ROOT, '?v8') : G;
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
      try { const now = future(W, doc); if (SHIP.gk && doc.me.role === 'GK') for (const k of Object.keys(now)) if (/^(시즌 끝|서명|다음 시즌)\.(스페셜|미션)$/.test(k)) delete now[k];      // 11.2: 골키퍼의 새 미션(손)이 뽑기에 든다. 여는 날의 것은 그대로여야 한다
        await same(tag, now, old && future(old, doc), base && base[tag]); } catch (e) { check(tag + ': 시험판 9 와 견준다', false, e.stack.split('\n').slice(0, 3).join(' | ')); }
    }
    await same('선수단 1,000 씨앗', squads(G), old && squads(old), base && base['']);
  }
}

// ── 앞날의 저장: 시험판 11 · 12 의 칸은 시험판 10 이 몰라도 글자까지 남는다 ──────────────────
const ahead = ['next', 'next2'].flatMap((f) => (fs.existsSync(path.join(DIR, f + '.json')) ? Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8'))).map(([k, d]) => [f + ' ' + k, d]) : []));
if (!UP && !PLAY) for (const [tag, doc] of ahead) {
  const m = G.migrate(cp(doc)), by = migrateDoc('career', cp(doc));
  check(tag + ': 고침 없이 열리고 글자까지 같다', m.ok && !m.fixed.length && !m.note && !by.err && (m.opened.length || G.LEVEL >= 4 ? !lost(doc, m.doc).filter((x) => x !== '.call' && !(G.LEVEL >= 5 && x === '.me.rebuild') && !(m.opened.length && /^\.season\.end\.(offers|pick|moves)/.test(x))).length : JSON.stringify(m.doc) === JSON.stringify(doc)) && JSON.stringify(G.migrate(by.doc).doc) === JSON.stringify(m.doc), JSON.stringify([m.code, m.errors, m.fixed, m.ok && moved(doc, m.doc).slice(0, 5)]));
  if (!m.ok) continue;
  const keep = (d) => JSON.stringify([d.names, Object.entries(d.me.sp.slots).filter(([k]) => /2|3|second|third/.test(k)), d.me.look.acc, d.me.look.tint, d.opts.lock, d.opts.later, d.train.best, d.train.later, d.heroes, d.scout, d.wallet.ticket, d.wallet.stamp, d.wallet.token, d.wallet.scroll, d.book.later, d.quest.later, d.me.abil.later, d.me.sp.cry, Object.keys(d.train.rec || {}).length ? d.train.rec : null, d.teach.done.filter((x) => /^T2[123]$/.test(x))]);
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

// ── 시험판 11 로 올라가는 길 (GROW_SPEC 9장): 11.0 → 11.1 → 11.2 를 메모리에서 켠다 ─────────────────
const NEW11 = /^\.(me\.rebuild|me\.body|gear\.fresh)/;
if (!ALL && (UP || !PLAY)) {
  const V = { v4: await from(ROOT, '?v4'), v5: await from(ROOT, '?v5'), v6: await from(ROOT, '?v6') }, all = [...samples().flatMap(([f, docs]) => Object.entries(docs).map(([k, d]) => [f + ' ' + k, d])), ...ahead].filter((_, i) => (UP ? i % OF === NTH - 1 : i % 3 === 0));
  check('11: 세 판이 켜졌다', V.v4.LEVEL === 4 && V.v5.LEVEL === 5 && V.v6.LEVEL === 5 && V.v4.SHIP.yard && !V.v4.SHIP.sp3 && V.v5.SHIP.sp3 && !V.v5.SHIP.gk && V.v6.SHIP.gk && [V.v4, V.v5, V.v6].every((g) => g.SCHEMA.career.level === g.LEVEL));
  /** 동료 넷과 상대 다섯, 경기의 씨앗과 정해진 값. 내 선수는 11.1 부터 몸이 얹히므로 따로 본다 */
  const others = (k) => { const c = k.intent.config, me = k.intent.context.career.mySlot; return JSON.stringify([c.seed, c.pitch, c.halfSeconds, c.difficulty, c.away.lineup, c.home.lineup.filter((_, i) => i !== me)]); };
  const at = (d) => (d.club && !d.season.end ? d : null), quiet = (g, d) => { for (const k of d.gear.fresh.filter((x) => x.startsWith('up.'))) d = g.sawAny(d, k).state; return d; };
  { const g = await from(ROOT, '?v7'), old = all.filter(([, d]) => (d.need || 1) < 5 && d.me.role !== 'GK' && d.me.lv >= 15), say = (x) => g.migrate(cp(x)).doc.gear.fresh.filter((k) => /^up\.sp/.test(k)).join();      // 잠근 셋째 칸의 소식: 열면 레벨 28 부터 둘째 대신 셋째의 말 한 장
    check('11: 셋째 칸을 연 판의 소식', g.SHIP.third && !V.v5.SHIP.third && old.length > 0 && old.every(([, d]) => say(d) === (d.me.lv >= 28 ? 'up.sp3' : 'up.sp2') && say({ ...cp(d), me: { ...cp(d.me), lv: 28 } }) === 'up.sp3' && say({ ...cp(d), me: { ...cp(d.me), lv: 27 } }) === 'up.sp2'), old.map(([k, d]) => k + ' ' + d.me.lv + ' ' + say(d)).join(' | ')); }
  let big = 0;
  for (const [tag, doc] of all) {
    const base = G.migrate(cp(doc)); if (!base.ok) { check(tag + ': 이 트리에서 열린다', false, base.code); continue; }
    let below = doc;                                       // 앞의 판이 저장해 둔 문서 (처음에는 옛 표본)
    for (const v of ['v4', 'v5', 'v6']) {
      const g = V[v], [name] = VERS[v], T = `${tag} → ${name}`;
      try {
        for (const [how, src] of below === doc ? [['', doc]] : [[' (옛 저장에서 바로)', doc], [' (앞의 판을 거쳐)', below]]) {
          const was = src.need || 1, m = g.migrate(cp(src)), b = m.doc, by = g.migrateDoc('career', cp(src));
          if (was > g.LEVEL) { check(T + how + ': 뒤의 판의 저장은 새 판이라 말하고 그대로 둔다', m.code === 'newer' && by.err === 'newer' && JSON.stringify(m.doc) === JSON.stringify(src)); continue; }      // 11.1 의 표본을 11.0 이 읽을 때
          if (!m.ok) { check(T + how + ': 열린다', false, JSON.stringify([m.code, m.errors])); continue; }
          check(T + how + ': 고친 칸 없이 열리고 두 길이 같다', !m.fixed.length && !by.err && JSON.stringify(g.migrate(by.doc).doc) === JSON.stringify(b), m.fixed.join());
          const redrawn = m.opened.length > 0, gone = lost(src, b).filter((x) => !NEW11.test(x) && !(redrawn && /^\.(season\.end\.(offers|pick|moves)|call)/.test(x)) && !(src.quest === undefined && /^\.season\.missions/.test(x)));
          check(T + how + ': 있던 값이 글자까지 그대로', !gone.length, gone.slice(0, 5).join());
          const L = b.me.look, want = was < 4 ? ['up.110'] : [];
          if (g.LEVEL >= 5 && was < 5) want.push('up.111', 'up.rebuild', ...(b.me.role !== 'GK' && b.me.lv >= 15 ? [g.SHIP.third && b.me.lv >= 28 ? 'up.sp3' : 'up.sp2'] : []), ...(g.SHIP.gk && b.me.role === 'GK' ? ['up.gk'] : []));
          check(T + how + ': 새 칸과 소식', b.need === g.LEVEL && [L.brow, L.sock].every(Number.isInteger) && Number.isInteger(L.tint) && b.train.hand >= 0 && b.train.rec && JSON.stringify(b.gear.fresh.filter((x) => x.startsWith('up.') && !(src.gear && src.gear.fresh || []).includes(x))) === JSON.stringify(want) && b.names === src.names, JSON.stringify([b.need, L, b.train, b.gear.fresh]));
          if (g.LEVEL >= 5) check(T + how + ': 업데이트한 날의 몸과 한 번의 권리', JSON.stringify(b.me.body) === JSON.stringify(was < 5 ? { at: src.me.attr } : src.me.body) && b.me.rebuild === (was < 5 && !src.me.rebuild ? 1 : src.me.rebuild) && JSON.stringify([b.me.attr, b.me.ap, b.me.apUsed]) === JSON.stringify([src.me.attr, src.me.ap, src.me.apUsed]));
          else check(T + how + ': 11.0 은 몸의 칸을 건드리지 않는다', JSON.stringify([b.me.body, b.me.rebuild]) === JSON.stringify([src.me.body, src.me.rebuild]));
          const q = quiet(g, b), again = g.migrate(cp(q)); check(T + how + ': 두 번 열어도 한 번만 한다', JSON.stringify(again.doc) === JSON.stringify(q) && !again.fixed.length && !again.note);
          check(T + how + ': 저장 칸 요약', !b.club || g.goodSummary({ ...g.slotSummary(b), rev: 1 }));
          for (const old of [G, V.v4]) if (old.LEVEL < g.LEVEL) check(T + how + ': 앞의 판은 읽기만 한다', old.migrate(b).code === 'newer' && JSON.stringify(old.migrate(b).doc) === JSON.stringify(b));
          if (at(b)) { check(T + how + ': 뛰던 시즌의 사람과 경기가 그대로', others(g.kickoff(b)) === others(G.kickoff(base.doc))); const k = g.kickoff(b); check(T + how + ': 훈련 기회와 수업이 그대로', JSON.stringify([k.state.train.chances, b.teach && src.teach ? b.teach.on : 0]) === JSON.stringify([G.kickoff(base.doc).state.train.chances, src.teach ? src.teach.on : 0])); }
          // 한 시즌을 뛰고 서명한 뒤: 새 사람의 표, 모르는 칸
          let s = q; if (!s.club) s = g.joinClub(s, clubOf(g, s, 0)).state; const names = s.names;
          if (!g.seasonOver(s)) s = season(g, s);
          check(T + how + ': 시즌 끝까지 하고 이름의 판은 그대로다', g.seasonOver(s) && g.validateCareer(s).ok && s.names === names && s.train.hand === (g.seasonOver(q) ? q.train.hand : 0));
          s = g.acceptOffer(s, s.season.end.pick).state; s = playOne(g, s, 0);
          const re = g.migrate(cp(s)); check(T + how + ': 서명하면 새 표의 사람이고, 다시 열어도 그대로다', s.names === g.PEOPLE.v && re.ok && !re.fixed.length && JSON.stringify(re.doc) === JSON.stringify(s) && (doc.opts.later === undefined || s.opts.later === doc.opts.later), JSON.stringify([s.names, re.fixed]));
          // 새 칸을 모두 채워도 저장은 조금만 자란다
          if (g.LEVEL >= 5) { const full = cp(fill11(g, q)); Object.assign(full.train, { hand: 30, rec: Object.fromEntries(Object.keys(g.CB ? g.CB.hand.drills : { d_aim: 1, d_slalom: 1, d_volley: 1, d_wall: 1, d_steal: 1, d_duel: 1, d_ring: 1, d_save: 1 }).map((k) => [k, 9999])) }); const less = cp(full); for (const k of ['hand', 'rec']) delete less.train[k]; for (const k of ['brow', 'tint', 'sock']) delete less.me.look[k]; delete less.me.body; delete less.names; if (less.me.sp) delete less.me.sp.cry; delete less.me.sp.slots.base; full.names = 1; full.me.sp.cry = 12; full.me.body = { at: full.me.attr.slice() }; big = Math.max(big, Buffer.byteLength(JSON.stringify(full)) + 90 - Buffer.byteLength(JSON.stringify(less))); check(T + how + ': 채운 저장도 그대로 열린다', g.migrate(full).ok && !g.migrate(full).fixed.length, g.migrate(full).fixed.join()); }
          if (how !== ' (옛 저장에서 바로)') below = cp(q);      // 저장된 글 그대로: 기억의 -0 은 저장되면 0 이다
        }
      } catch (e) { check(T, false, e.stack.split('\n').slice(0, 4).join(' | ')); }
    }
  }
  check(`11: 새 칸을 모두 채워도 ${big} B (350 B 까지)`, big > 0 && big <= 350);
  console.log(`     11: 표본 ${all.length}벌 × 세 판, 새 칸을 모두 채운 저장은 ${big} B 자란다`);
  // 11.0 에서 만든 선수는 11.1 에서 다른 옛 저장과 똑같이 옮겨지고, 11.1 에서 만든 선수는 새 식만 쓴다
  const some = (g) => { for (let k = 9; ; k++) { const x = g.randomDraft(k); if (g.checkDraft(x).ok) return x; } };
  const b0 = V.v4.createCareer(some(V.v4), 9), b1 = V.v5.createCareer(some(V.v5), 9), up = V.v5.migrate(cp(b0));
  check('11: 11.0 의 새 커리어', b0.need === 4 && b0.names === V.v4.PEOPLE.v && b0.train.hand === 0 && !b0.me.body && b0.me.rebuild === 0 && V.v4.migrate(cp(b0)).fixed.length === 0 && JSON.stringify(V.v4.migrate(cp(b0)).doc) === JSON.stringify(b0));
  check('11: 그것을 11.1 이 연다', up.ok && up.doc.me.rebuild === 1 && JSON.stringify(up.doc.me.body.at) === JSON.stringify(b0.me.attr)); check('11: 11.1 의 새 커리어', b1.me.rebuild === 2 && b1.me.body.at === null && b1.need === 5 && JSON.stringify(V.v5.migrate(cp(b1)).doc) === JSON.stringify(b1) && !b1.gear.fresh.length);

  // 새 칸이 상한 저장: 언제나 열리고, 안전한 쪽으로 읽고, 한 경기를 마치고, 다시 열면 고칠 것이 없다
  const by = Object.fromEntries([...samples().flatMap(([f, docs]) => Object.entries(docs).map(([k, x]) => [f + ' ' + k, x])), ...ahead]), BAD = [undefined, null, -1, 'x', '', [], {}, 1e9, 1.5, true, [1], { x: 1 }];
  const CELLS = ['train.rec', 'train.rec.d_aim', 'train.hand', 'train.best.d_aim', 'me.look.brow', 'me.look.tint', 'me.look.sock', 'me.look.beard', 'me.look.acc', 'names', 'me.rebuild', 'me.body', 'me.body.at', 'me.body.at.3', 'me.sp.cry', 'me.sp', 'me.sp.known', 'me.sp.known.c_dribble_dash', 'me.sp.slots', 'me.sp.slots.first', 'me.sp.slots.at', 'me.sp.slots.base', 'me.sp.slots.second', 'me.sp.slots.at2', 'me.sp.slots.third', 'me.sp.slots.at3', 'teach', 'teach.on', 'teach.n', 'teach.n.T21', 'teach.done', 'teach.done.0', 'gear.fresh', 'gear.fresh.0', 'me.abil.told', 'need'];
  const ODD = { 'me.sp.slots.first': ['c_dribble_dash@ice', 'c_save_wall@fire', 'c_ultimate_x@fire', 'yi_sunsin_shot'], 'me.sp.slots.base': ['c_dribble_dash@ice', 'c_shot_curve@fire'], 'me.sp.slots.second': ['c_shot_curve@fire', 'c_save_wall@fire', 'c_defense_rush@fire', 'c_dribble_nope@fire', 'c_dribble_dash@nope', 'yi_sunsin_dribble'], 'me.sp.slots.third': ['c_dribble_dash@ice', 'c_shot_curve@fire', 'c_save_wall@fire'], 'teach.on': ['T21', 'T22', 'T23', 'T99', 'T04'], 'teach.done': [['T21', 'T23'], ['T21', 'T21', 'T99', 7], ['T22']], 'me.sp.cry': [12, 13], 'me.rebuild': [0, 1, 2, 3], 'names': [0, 9, 10], 'train.hand': [30, 31], 'gear.fresh': [['up.sp2', 'body.footL_52', 'slot.sp2', '나쁨']] };
  let n = 0; const bad = [];
  for (const [v, names] of [['v4', ['t9 FW_shop', 't9 GK_T2', 'next2 FW_three']], ['v5', ['t9 FW_shop', 't9 GK_T2', 't8 FW_seasonend', 'next FW_shop', 'next2 FW_three', 'next2 FW_kickoff']], ['v6', ['next GK_T2', 'next2 FW_three']]]) for (const name of names.filter((k) => by[k])) {
    const g = V[v], whole = fill11(g, g.migrate(cp(by[name])).doc);
    for (const cell of CELLS) for (const x of [...BAD, ...(ODD[cell] || [])]) {
      const doc = cp(whole), p = cell.split('.'), k = p.pop(), at = p.reduce((o, q) => (o === undefined || o === null ? o : o[q]), doc), tag = `${v} ${name} ${cell} ← ${x === undefined ? '없음' : JSON.stringify(x)}`;
      if (at === undefined || at === null || typeof at !== 'object') continue;
      if (x !== undefined) at[k] = cp(x); else if (Array.isArray(at)) at.splice(Number(k), 1); else delete at[k];
      n += 1;
      try {
        const m = g.migrate(g.migrateDoc('career', doc).doc); if (cell === 'need' && x === 1e9) { if (m.code !== 'newer') bad.push(tag + ' newer'); continue; }
        if (!m.ok) { bad.push(tag + ' ' + JSON.stringify(m.errors)); continue; }
        const b = m.doc, look = b.me.look, two = g.migrate(cp(b));
        if (two.fixed.length || JSON.stringify(two.doc) !== JSON.stringify(b)) bad.push(tag + ' 두 번째에도 고친다 ' + two.fixed);
        if (![look.brow, look.tint, look.sock, look.beard, look.acc].every((y) => Number.isInteger(y) && y >= 0 && y < 10) || !Number.isInteger(b.train.hand) || b.train.hand < 0 || b.train.hand > 30) bad.push(tag + ' 범위');
        if (cell === 'train.hand' && x !== undefined && !(x === 30) && b.train.hand !== 30) bad.push(tag + ' 상을 두 번 준다'); if (g.LEVEL >= 5 && /^me\.body/.test(cell) && !(b.me.body && (Array.isArray(b.me.body.at) ? b.me.body.at.length === 13 : cell === 'me.body.at' && x === null))) bad.push(tag + ' 새 몸이 되었다');
        if (cell === 'me.rebuild' && g.LEVEL >= 5 && ![0, 1].includes(x) && b.me.rebuild !== 2) bad.push(tag + ' 권리를 두 번 준다'); if (JSON.stringify([b.me.attr, b.me.ap, b.wallet, b.club]) !== JSON.stringify([whole.me.attr, whole.me.ap, whole.wallet, whole.club])) bad.push(tag + ' 선수가 달라졌다');
        let s = b; if (g.seasonOver(s)) s = g.acceptOffer(s, s.season.end.pick).state; g.preview(s); g.lessonList(s); g.nearest(s); for (const q of ['first', 'second', 'third']) g.spChoices(s, q); g.spPend(s); g.spDef(s); g.handTrain(s, 'd_aim', 1000);
        const ko = g.kickoff(s); g.validateDef(ko.intent.config.home.lineup[ko.intent.context.career.mySlot]); s = playOne(g, s, 0);
        const re = g.migrate(cp(s)); if (!re.ok || re.fixed.length) bad.push(tag + ' 다시 열기 ' + JSON.stringify([re.code, re.fixed]));
      } catch (e) { bad.push(tag + ' ' + e.stack.split('\n').slice(0, 2).join(' | ')); }
    }
  }
  console.log(`     11: 새 칸이 상한 저장 ${n}벌`);
  check(`11: 새 칸이 상한 저장 ${n}벌이 모두 열리고, 경기를 마치고, 다시 열린다`, n > 3000 && !bad.length, bad.length + '벌 ' + bad.slice(0, 8).join('\n     '));
}

// ── 진짜 경기 (--play): 표본마다 한 경기를 시뮬레이션으로 하고, 요약을 적용하고, 다시 연다 ─────────────────
if (PLAY) {
  const half = Number(arg('--half', 30)), V = { 이판: Object.assign({}, G, await import(pathToFileURL(path.join(ROOT, 'src/sim/index.js')).href)), v4: await from(ROOT, '?v4'), v5: await from(ROOT, '?v5'), v6: await from(ROOT, '?v6') };
  const all = [...samples().flatMap(([f, docs]) => Object.entries(docs).map(([k, d]) => [f + ' ' + k, d])), ...ahead].filter((_, i) => i % OF === NTH - 1); let n = 0, goals = 0, used = 0;
  for (const [tag, doc] of all) for (const [v, g] of Object.entries(V)) {
    if (v === 'v6' && doc.me.role !== 'GK') continue;
    const T = `${tag} ${VERS[v] ? VERS[v][0] : v} 진짜 경기`;
    try {
      let s = g.migrate(cp(doc)).doc; if (!s.club) s = g.joinClub(s, clubOf(g, s, 0)).state; if (g.seasonOver(s)) s = g.acceptOffer(s, s.season.end.pick).state;
      if (VERS[v]) s = fill11(g, s);
      const k = g.kickoff(s), it = cp(k.intent), m = g.createMatch({ ...it.config, headless: true, humans: [], halfSeconds: half, difficulty: ['normal', it.config.difficulty[1]] }); let i = 0; while (m.phase !== 'ended' && i++ < 60000) g.step(m, []);
      const sum = cp(g.summarize(m)), r = g.applySummary(k.state, sum, it.context.career), re = g.migrate(cp(r.state)), ab = sum.players[it.context.career.mySlot].ab || sum.ab || {};
      n += 1; goals += sum.score[0] + sum.score[1]; used += sum.players[it.context.career.mySlot].rec.specials || 0;
      check(T, m.phase === 'ended' && r.ok && re.ok && !re.fixed.length && JSON.stringify(re.doc) === JSON.stringify(r.state), JSON.stringify([m.phase, r.ok, re.code, re.fixed, ab]));
    } catch (e) { check(T, false, e.stack.split('\n').slice(0, 4).join(' | ')); }
  }
  console.log(`     진짜 경기 ${n}판, 골 ${goals}, 내 필살기 ${used}`);
}

// ── 상한 저장 (15.1 · K13): 칸을 하나씩 지우거나 망가뜨린다. 어떤 것도 오류를 던지지 않는다. 열린 것은 한 경기를 마치고 다시 열린다 ──────────
if (ALL || (!UP && !PLAY)) {
  const BAD = [undefined, null, -1, 'x', [], {}, 1e9, true], by = Object.fromEntries(samples().flatMap(([f, docs]) => Object.entries(docs).map(([k, d]) => [f + ' ' + k, d])));
  const paths = (o, at = []) => (o && typeof o === 'object' && at.length < 4 ? Object.keys(o).slice(0, Array.isArray(o) ? 2 : undefined).flatMap((k) => [[...at, k], ...paths(o[k], [...at, k])]) : []);
  let n = 0, open = 0, i = 0; const threw = [], stuck = [], codes = new Set();
  // 이 판의 저장 (컵이 도는 중 · 컵까지 마친 시즌 끝): 컵의 칸도 망가뜨린다
  { let s = G.migrate(cp(by['t9 T2_r2'])).doc; s = toLeague(G, s); if (!G.seasonOver(s)) s = playOne(G, s, 0); by['지금 컵'] = G.kickoff(s).state; by['지금 시즌 끝'] = season(G, s); }
  // 컵케이크 리그 (10.1)와 케이크 리그 (10.2): 카드와 약속을 고른 시즌의 한가운데, 컵의 4강 앞, 시즌 끝. 표본이 없으면 저 위의 셋만 본다
  const NEWEST = ['t102 T5_r5_kickoff', 't102 T5_cup_semi', 't102 T5_end_champ', 't101 T4_r5_kickoff', 't101 T4_cup_semi', 't101 T4_end_mid', 't101 T4_shop'];
  // 심사가 찾은 것은 언제나 본다 (S1 기사의 시즌과 호수 · S2 경기에서 나올 수 없는 골): 열린 저장의 리그 화면이 비거나 서지 않는다
  const FOUND = [undefined, null, 'x', {}, -1, 1.5].flatMap((v) => [['news.0.s', v], ['news.0.issue', v]]).concat([3e6, 1e9].flatMap((v) => [['season.scores.kr_l3.0', v], ['season.tables.kr_l3.2.3', v]])).map(([p, v]) => ['t8 FW_shop', p.split('.'), v]);
  const found = FOUND.length;
  const every = function* () { yield* FOUND; for (const name of [...NEWEST, '지금 컵', '지금 시즌 끝', 't6 FW_kickoff', 't7 FW_title', 't72 FW_shop', 't8 FW_seasonend', 't9 FW_shop', 't9 T2_call_end', 't9 T2_r4_kickoff', 't9 GK_T2', 't10 T2_cup_kickoff', 't10 T2_cup_won', 't10 T3_shop_end', 't10 GK_T2'].filter((k) => by[k])) for (const p of paths(by[name])) for (const v of BAD) if ((i += 1) % (ALL ? OF : 11) === (ALL ? NTH - 1 : 0) || p.join('.') === 'season.n') yield [name, p, v]; };
  // 시즌의 번호는 사람들이 드나든 해를 하나씩 세는 끝이다: 값마다 다 본다
  // 11.0 의 저장(훈련장의 칸 · 얼굴 · 이름)도 같은 촘촘함으로
  const all = function* () { yield* every(); for (const name of ['t110 FW_yard', 't110 T2_cup_kickoff', 't110 T3_shop_end', 't110 GK_yard'].filter((k) => by[k])) for (const p of paths(by[name])) for (const v of BAD) if ((i += 1) % (ALL ? OF : 11) === (ALL ? NTH - 1 : 0)) yield [name, p, v]; };
  for (const [name, p, v] of all()) {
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
  const lostYear = samples().flatMap(([f, docs]) => Object.entries(docs).filter(([, d]) => d.season).flatMap(([k, d]) => BAD.map((v) => { const x = cp(d); x.season.n = v; const r = G.migrate(x); return r.ok && r.doc.season.n === d.season.n && r.fixed.includes('season.n') ? '' : `${f} ${k} ← ${JSON.stringify(v)}: ${r.code} ${r.ok && r.doc.season.n}`; }))).filter(Boolean);
  check('상한 저장: 시즌의 번호가 상해도 끝난 시즌들에서 바른 번호를 되찾는다 (모든 표본)', !lostYear.length, lostYear.length + ' ' + lostYear.slice(0, 5).join(' | '));
  check('상한 저장: 못 여는 것은 언제나 broken 이나 format 이다', [...codes].every((c) => c === 'broken' || c === 'format'), [...codes].join());
}

// ── 연습장의 메달 (13.5 · K13) ──────────────────────────────────────────
if (!UP && !PLAY) {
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
{ const sent = Object.fromEntries(samples()), t10 = Object.values(sent.t10 || {});
  check('표본: 보낸 판마다 있다 (6 · 7 · 7.2 · 8 · 9 의 앞선 판 · 9 · 10)', ['t6', 't7', 't72', 't8', 't9', 't90', 't10'].every((k) => sent[k]), Object.keys(sent).join());
  check('표본: 10.0 의 것은 버전 3 · 단계 1 로 적힌 그대로다', t10.length >= 40 && t10.every((d) => d.v === 3 && d.need === 1), String(t10.length));
  // 계약의 칸 셋(club.loyal · years · since)이 상한 저장: 열고 끝이 아니라 시즌이 끝날 때까지 뛰고, 그 자리에서 껐다 켜고, 서명하고, 또 켠다 (보낸 10.0 은 loyal 이 상하면 시즌 끝의 저장이 다시 열리지 않았다)
  { const off = []; let k = 0;
    for (const [name, doc] of Object.entries(sent.t10 || {})) if (doc.club && doc.club.tier < 2 && doc.season && !doc.season.end) for (const key of ['loyal', 'years', 'since']) for (const v of [undefined, {}, 'x', -1]) {
      const d = cp(doc), tag = `${name} club.${key} ← ${v === undefined ? '없음' : JSON.stringify(v)}`; if (v === undefined) delete d.club[key]; else d.club[key] = v; k += 1;
      try { let st = G.migrate(d).doc; for (let g = 0; g < 30 && !G.seasonOver(st); g++) st = playOne(G, st, g); const end = G.migrate(cp(st)); if (!end.ok) { off.push(tag + ' 시즌 끝'); continue; } st = G.acceptOffer(end.doc, end.doc.season.end.pick).state; if (!Number.isFinite(st.club.wage) || !Number.isFinite(st.wallet.coin) || !G.migrate(cp(st)).ok) off.push(tag + ' 서명 뒤'); } catch (e) { off.push(tag + ' ' + e.message); }
    }
    check(`상한 저장: 계약의 칸이 상한 ${k}벌은 시즌 끝과 서명 뒤에도 다시 열린다`, k >= 24 && !off.length, off.length + ' ' + off.slice(0, 4).join(' | ')); }
  // --against 가 버전 3 의 판(시험판 10 부터)이면, 위에서 건너뛴 그 판의 저장도 앞날을 잎마다 견준다
  const i = process.argv.indexOf('--against'), old = i > 0 ? await from(path.resolve(process.argv[i + 1])) : null; let n = 0;
  if (old && old.VERSION >= 3) for (const [f, docs] of Object.entries(sent)) for (const [name, doc] of Object.entries(docs)) {
    if (doc.v < 3) continue; n++;
    try { const was = future(old, doc), now = future(G, doc), d = moved(Object.fromEntries(Object.entries(was).filter(([k]) => k in now)), now); check(`${f} ${name}: 견주는 판과 잎마다 같은 앞날`, Object.keys(was).length > 3 && !d.length, d.length + '곳 ' + d.slice(0, 4).map((x) => x[0] + ' ' + JSON.stringify(x[1]) + ' → ' + JSON.stringify(x[2])).join(' | ')); } catch (e) { check(`${f} ${name}: 견주는 판과 잎마다 같은 앞날`, false, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  if (old && old.VERSION >= 3) check('앞날: 버전 3 의 표본을 모두 견주었다', n >= t10.length && t10.length >= 40, String(n)); }
console.log(`compat_proof: PASS ${pass}  FAIL ${fail}  SKIP ${skip}`);
process.exit(fail || !pass ? 1 : 0);
