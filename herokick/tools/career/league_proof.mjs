#!/usr/bin/env node
// tools/career/league_proof.mjs — 새 리그(떡케이크 T2 · 핫케이크 T3)가 옛 저장에서 바로 열리고 끝까지 돌아가는가 (docs/SHOP_SPEC.md 7.1 · 8.6). 담당 leagues.
//   node tools/career/league_proof.mjs                   모두 (10초쯤)
//   node tools/career/league_proof.mjs --make <게임 폴더>   그 폴더(시험판 7)의 코드로 권역 리그의 저장 표본 saves/t7.json 을 만든다. 만든 것은 고치지 않는다
//   node tools/career/league_proof.mjs --base <게임 폴더>   그 폴더의 규칙으로 표본마다 스무 경기를 더 하고 순위표와 난수의 지문을 league_base.json 에 적는다
// 옛 규칙과 견주는 법: 동네 · 권역 리그의 표와 state.rng 의 지문이 경기마다 같아야 한다. 사다리를 이은 뒤로는 권역 리그의 우승 팀이 올라가고 다른 팀이 내려오므로
// 시즌이 바뀐 다음의 권역 리그는 구단이 다르다(당연하다). 그래서 (1) 있는 그대로는 시즌이 바뀔 때까지, (2) 사다리만 끊고는 스무 경기 끝까지 같은지 본다.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ship } from './ship_all.mjs';

// 모자 사냥(S21)은 끄고 잰다: 스페셜이 하나 늘면 고르는 차례가 달라져, 리그만 견주려는 앞 판(league_base.json)과 경기마다 맞댈 수 없다. 나머지 상점은 트리에 적힌 그대로 켠다
ship('on', { hunt: false });

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), DIR = path.join(HERE, 'saves'), BASE = path.join(HERE, 'league_base.json');
const cp = (x) => JSON.parse(JSON.stringify(x)), J = JSON.stringify, same = (a, b) => J(a) === J(b);
async function game(root) {
  const g = (f) => import(pathToFileURL(path.join(root, f)).href);
  const [S, SE, M, T, R, L, B, GR, bot] = await Promise.all(['src/career/state.js', 'src/career/season.js', 'src/career/match.js', 'src/career/transfer.js', 'src/career/rng.js', 'src/data/career/leagues.js', 'src/data/career/career_balance.js', 'src/career/growth.js', 'tools/career/bot.mjs'].map(g));
  return { ...S, ...SE, ...M, ...T, ...R, ...GR, L, CB: B.CB, playBot: bot.playBot };
}
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };

/** 한 경기: 결과가 k 로만 정해진다 (compat_proof 의 playOne 과 같다). win 이면 늘 이긴다 */
function one(G, s, k, win = null) {
  const ko = G.kickoff(s), ctx = ko.intent.context.career;
  if (win === null && k % 3 === 2) return G.applyForfeit(ko.state, ctx).state;
  const base = () => ({ goals: 0, assists: 0, shots: 0, passes: 3, steals: 1, knockdowns: 0, saves: 0, clashWins: 0, dodges: 0, specials: 0, ults: 0 });
  const players = Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1, rec: base() })), me = players[ctx.mySlot];
  const score = win === null ? [(k % 2) + 1, k % 2] : win ? [4, 0] : [0, 4];
  Object.assign(me.rec, win === false ? { passes: 1, steals: 0 } : { goals: score[0] - 1, assists: 1, shots: 5, passes: 14, steals: 4 });
  const r = G.applySummary(ko.state, { score, players, events: [], goals: [], timeline: [] }, ctx);
  if (!r.ok) throw new Error('applySummary refused');
  return r.state;
}
const bySkill = (G, s, skill, r) => { const pre = G.preview(s), k = G.kickoff(s), x = G.applySummary(k.state, G.playBot(k.intent, pre, skill, r), k.intent.context.career).state; return x.me.ap > 0 ? G.spendAp(x, G.recommendAp(x)).state : x; };
const LOW = ['kr_l6', 'kr_l5'];
const mark = (s) => createHash('sha1').update(J([LOW.map((l) => s.season.tables[l]), LOW.map((l) => s.leagues[l].clubs), s.rng])).digest('hex').slice(0, 10);
/** 경기마다의 지문. 시즌이 끝나면 추천 제안에 서명한다 */
function marks(G, s, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    if (G.seasonOver(s)) s = G.acceptOffer(s, s.season.end.pick).state;
    s = one(G, s, k);
    out.push(mark(s) + (G.seasonOver(s) ? '|' : ''));                        // '|' = 이 경기로 시즌이 끝났다
  }
  return out;
}
// 새 리그가 들어오기 앞의 저장만 (시험판 6 · 7). 그 뒤의 표본(t72 · t8)은 compat_proof 가 연다
const samples = () => Object.fromEntries(fs.readdirSync(DIR).filter((x) => /^t[67]\.json$/.test(x)).sort().flatMap((f) => Object.entries(cp(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')))).map(([k, d]) => [f.replace('.json', '') + '.' + k, d])));

if (arg('--make')) {
  const G = await game(path.resolve(arg('--make'))), out = {};
  const want = {                                                             // 이름: [포지션, 실력, 저장할 때]
    FW_mid: ['FW', 'good', (s) => s.season.n === 2 && s.season.round === 4 && s.me.lv >= 9 && s.me.pop >= 12],                        // 시즌 2, 4라운드: 이번 시즌의 활약만으로 초대받는다
    MF_mid: ['MF', 'good', (s) => s.season.n === 2 && s.season.round === 3 && s.me.pop >= 12],
    DF_title: ['DF', 'good', (s) => s.season.n === 3 && s.season.round === 2 && s.me.pop >= 12 && s.history.some((h) => h.tier === 1 && h.rank === 1)],
    GK_mid: ['GK', 'good', (s) => s.season.n === 2 && s.season.round === 5 && s.me.pop >= 11],
    FW_plain: ['FW', 'weak', (s) => s.season.round === 4 && s.me.pop < 9],     // 아직 조건이 모자란 선수: 초대장이 없다
    FW_end: ['FW', 'good', (s) => s.season.end && s.season.end.rank === 1 && s.me.pop >= 12],
    MF_end: ['MF', 'good', (s) => s.season.end && s.season.end.rank === 2 && s.me.pop >= 12 && s.season.end.rep >= 40],
    DF_endlow: ['DF', 'weak', (s) => s.season.end && s.season.end.rank >= 5 && s.me.pop < 9],
  };
  for (const [name, [role, skill, ok]] of Object.entries(want)) {
    for (let seed = 1; !out[name] && seed < 400; seed++) {
      const d = Array.from({ length: 40 }, (_, i) => G.randomDraft(seed * 100 + i)).find((x) => x.role === role && G.checkDraft(x).ok) || { ...G.presetIds().map(G.presetDraft).find((x) => x.role === role), name: '가람', nameEn: 'GARAM' }, r = G.hashRng('t7', name, seed);
      let s = G.joinClub(G.createCareer(d, seed), G.L.clubsOf('kr_l6')[seed % 8]).state;
      for (let k = 0; k < 40 && !out[name]; k++) {
        if (s.club.tier === 1 && ok(s)) { out[name] = s; break; }
        s = s.season.end ? G.acceptOffer(s, s.season.end.pick).state : bySkill(G, s, skill, r);
      }
    }
    if (!out[name]) throw new Error('no sample for ' + name);
    const x = out[name]; console.log(name, x.me.role, 'lv', x.me.lv, 'pop', x.me.pop, 'season', x.season.n, 'round', x.season.round, J(x.history.map((h) => [h.tier, h.rank, h.rate])));
  }
  fs.writeFileSync(path.join(DIR, 't7.json'), J(out));
  process.exit(0);
}
if (arg('--base')) {
  const G = await game(path.resolve(arg('--base'))), out = {};
  for (const [name, d] of Object.entries(samples())) { let s = G.migrate(d).doc; if (!s.club) s = G.joinClub(s, G.L.clubsOf('kr_l6')[0]).state; out[name] = marks(G, s, 20); }
  fs.writeFileSync(BASE, J(out));
  console.log(BASE, Object.keys(out).length, '표본');
  process.exit(0);
}

// ── 여기부터 증명 ─────────────────────────────────────────────────────────────

const G = await game(ROOT), { L, CB } = G;
const NT = await import(pathToFileURL(path.join(ROOT, 'src/data/career/news_text.js')).href), N = await import(pathToFileURL(path.join(ROOT, 'src/career/news.js')).href), Q = await import(pathToFileURL(path.join(ROOT, 'src/career/quest.js')).href);
const { validSummary } = await import(pathToFileURL(path.join(ROOT, 'src/core/store_migrate.js')).href).then((x) => ({ validSummary: (s) => x.goodSummary({ ...x.slotSummary(s), rev: 1 }) }));
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) pass += 1; else fail += 1; if (!ok || process.argv.includes('-v')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${info ? ': ' + info : ''}`); return ok; };
const part = (t) => console.log('── ' + t);
const ALL = samples(), NEW = L.LEAGUES.filter((l) => l.tier >= 2).map((l) => l.id), KO_N = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
/** 그 리그의 구단 수. 시즌은 거기서 하나를 뺀 라운드다 */
const sizeOf = (lid) => L.clubsOf(lid).length;
const open = (d) => { const m = G.migrate(cp(d)); if (!m.ok) throw new Error('refused: ' + J(m.errors)); return m; };
const t2 = (o) => o.tier === 2;
/** 순위표가 말이 되는가: 리그의 구단이 모두 있고, 1위부터 꼴찌까지, 이긴 수 = 진 수, 넣은 골 = 먹은 골, 치른 경기 수 = m */
function tableOk(s, lid, m) {
  const rows = G.standings(s, lid), N = sizeOf(lid), sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  return rows.length === N && new Set(rows.map((r) => r.club)).size === N && rows.every((r, i) => r.rank === i + 1 && r.w + r.d + r.l === m && L.getClub(r.club)) && sum('w') === sum('l') && sum('gf') === sum('ga') && s.season.scores[lid].length === m * N;
}
/** 저장에 넣었다 다시 여는 것 */
const reopen = (s) => { const m = G.migrate(cp(s)); return m.ok && !m.fixed.length && !m.opened.length && same(m.doc, s); };

const kept = (a, b) => (a && typeof a === 'object' && !Array.isArray(a) ? !!b && Object.keys(a).every((k) => kept(a[k], b[k])) : same(a, b));      // 새 칸은 더해질 뿐이다 (GROW_SPEC 9.2)
const bare = (d) => { const { abil, ...me } = d.me; if (G.LEVEL >= 5) delete me.rebuild; return me; };
const mine = (a, b) => (G.LEVEL >= 4 ? kept(bare(a), bare(b)) : same(bare(a), bare(b)));      // 시험판 8 이 더한 칸(me.abil) 말고는 그대로여야 한다
part('표본: 옛 저장이 열리고 새 리그가 들어온다. 두 번 열어도 같다');
for (const [name, d] of Object.entries(ALL)) {
  const m = open(d), s = m.doc;
  check(`${name}: 새 리그 ${KO_N[NEW.length]}이 들어왔다`, same(m.opened, NEW) && m.from === 1 && s.v === G.VERSION && !m.fixed.length, J([m.opened, m.fixed]));
  check(`${name}: 동네 · 권역 리그와 난수 · 내 선수 · 돈은 그대로`, same(LOW.map((l) => [d.leagues[l], d.season && d.season.tables[l], d.season && d.season.scores[l]]), LOW.map((l) => [s.leagues[l], s.season && s.season.tables[l], s.season && s.season.scores[l]])) && same([d.rng, d.wallet, d.club, d.history], [s.rng, s.wallet, s.club, s.history]) && mine(d, s));
  if (s.season) for (const l of NEW) { const m = Math.floor((d.season.round * (sizeOf(l) - 1)) / (sizeOf(G.myLeague(s).id) - 1)); check(`${name}: ${l} 도 ${m} 라운드까지 치렀다`, tableOk(s, l, m), J(s.season.tables[l])); }      // 라운드 수가 다른 리그는 같은 비율까지
  check(`${name}: 다시 열어도 같다`, reopen(s) && same(open(d).doc, s) && validSummary({ ...s, club: s.club || { id: 'kr6_guwol', tier: 0 }, season: s.season || { n: 1, round: 0 } }));
  const half = cp(s); delete half.leagues.kr_l3; if (half.season) { delete half.season.tables.kr_l3; delete half.season.scores.kr_l3; }
  const full = open(half).doc, each = (a, b) => same(Object.keys(a).sort(), Object.keys(b).sort()) && Object.keys(a).every((l) => same(a[l], b[l]));      // 채운 리그는 칸의 끝에 붙는다: 칸의 차례는 보지 않고 리그마다 견준다
  check(`${name}: 한 리그만 빠져도 그 리그만 같은 값으로 채운다`, each(full.leagues, s.leagues) && (!s.season || each(full.season.tables, s.season.tables)));
}
{ const d = cp(ALL['t7.FW_mid']); delete d.leagues.kr_l5; check('권역 리그가 없는 상한 저장은 지어내지 않고 물리친다', !G.migrate(d).ok);
  const e = open(ALL['t7.FW_mid']).doc; e.call = { tier: 'x' }; const m = G.migrate(e); check('이상한 초대장은 없는 것으로 고친다', m.ok && m.doc.call === null && same(m.fixed, ['call']));
  check('이상한 문서를 넣어도 죽지 않는다', [{ fmt: 'herokick-career', v: 1 }, { fmt: 'herokick-career', v: 1, seed: 3, leagues: {} }, { fmt: 'herokick-career', v: 1, seed: 3, leagues: { kr_l5: null }, season: {}, club: {} }].every((x) => !G.migrate(x).ok)); }

part('옛 규칙과 견주기: 스무 경기 동안 동네 · 권역 리그의 표와 state.rng');
{
  // 시험판 8 이 다시 맞춘 미션의 줄만 옛 값으로 두고 견준다: 표 말고는 아무것도 달라지지 않았다는 시험이다 (old_missions.mjs)
  const { asTrial7 } = await import('./old_missions.mjs'), back = asTrial7({ ...(await import(pathToFileURL(path.join(ROOT, 'src/data/career/missions.js')).href)), ...(await import(pathToFileURL(path.join(ROOT, 'src/data/career/specials.js')).href)) });
  const old = JSON.parse(fs.readFileSync(BASE, 'utf8')), up = L.LEAGUES.find((l) => l.id === 'kr_l5'), need = [2, 3].map((t) => CB.tiers[t].pneed);
  let free = 0, games = 0;
  for (const [name, d] of Object.entries(ALL)) {
    const from = () => { const s = open(d).doc; return s.club ? s : G.joinClub(s, L.clubsOf('kr_l6')[0]).state; }, want = old[name];
    const a = marks(G, from(), 20), first = d.season && d.season.end ? 0 : want.findIndex((x) => x.endsWith('|')) + 1, k = a.findIndex((x, i) => x !== want[i]);
    if (first) check(`${name}: 이번 시즌의 마지막 경기 앞까지 있는 그대로 같다 (${first - 1}경기)`, k < 0 || k >= first - 1, `${k}번째부터 다르다`);      // 마지막 경기에서는 새 리그의 제안을 뽑느라 offer 흐름만 달라진다
    free += k < 0 ? 20 : k; games += 20;
    up.up = null; CB.tiers[2].pneed = CB.tiers[3].pneed = 999;                              // 사다리만 끊는다: 새 리그는 옆에서 그대로 돌아간다
    const s = from(); s.call = null;
    const b = marks(G, s, 20);
    up.up = 'kr_l4'; [2, 3].forEach((t, i) => { CB.tiers[t].pneed = need[i]; });
    check(`${name}: 사다리를 끊으면 스무 경기 끝까지 같다 (새 리그가 옆에서 돌아가도 난수를 쓰지 않는다)`, same(b, want), `${b.findIndex((x, i) => x !== want[i])}번째부터 다르다`);
  }
  back();
  console.log(`     있는 그대로 두고 처음 달라질 때까지: ${free}/${games} 경기 (달라지는 것은 권역 리그의 우승 팀이 올라간 다음 시즌부터다)`);
}

part('A: 권역 리그의 시즌이 끝난 화면에서 저장했다. 제안만 다시 뽑는다');
for (const [name, d] of Object.entries(ALL).filter(([, d]) => d.club && d.club.tier === 1 && d.season.end)) {
  const s = open(d).doc, e = s.season.end, was = d.season.end, ready = was.rep >= G.repNeed(d) && d.me.pop >= CB.tiers[2].pneed, a = { ...e }, b = { ...was };
  for (const x of [a, b]) for (const k of ['moves', 'offers', 'pick']) delete x[k];
  check(`${name}: 상금 · 인기도 · 기록 · 난수는 그대로, 승격과 강등에 권역 리그의 줄이 생겼다`, same(a, b) && e.moves.some((m) => m.from === 'kr_l5' && m.to === 'kr_l4') && same([s.wallet, s.history, s.news, s.rng], [d.wallet, d.history, d.news, d.rng]) && mine(d, s));
  check(`${name}: 떡케이크 리그의 제안이 ${ready || was.rank === 1 ? '있다' : '없다 (아직 조건이 모자란다)'}`, e.offers.some(t2) === (ready || was.rank === 1) && e.pick < e.offers.length, J(e.offers.map((o) => [o.kind, o.tier])));
  check(`${name}: 다시 열어도 같은 제안`, reopen(s));
  if (!e.offers.some(t2)) continue;
  const i = e.offers.findIndex(t2), n = G.acceptOffer(s, i).state;
  check(`${name}: 서명하면 떡케이크 리그의 여덟 팀 사이에 있다`, n.club.tier === 2 && G.myLeague(n).id === 'kr_l4' && n.call === null && G.preview(n).venue !== undefined && n.leagues.kr_l4.clubs.includes(n.club.id) && reopen(n), J(n.club));
}

part('B: 시즌 도중인데 이미 조건을 보여 주었다. 초대장과 두 가지 답');
const MID = Object.entries(ALL).filter(([, d]) => d.club && !d.season.end);
for (const [name, d] of MID) {
  const s = open(d).doc, call = G.callOf(s), row = d.history.some((h) => h.tier === 1 && (h.rank === 1 || (h.rate - 5.5) * 14 + G.rankScore(h.rank, 8) + 8 >= 38)), now = d.season.my.m >= 3 && G.repOf(d) >= G.repNeed(d);
  const want = d.club.tier === 1 && d.me.pop >= 10 && (row || now);
  check(`${name}: 초대장이 ${want ? '있다' : '없다'}`, !!call === want && (!call || (call.tier === 2 && call.from === d.season.n)), J([d.club.tier, Math.round(d.me.pop), row, now, call]));
  if (!call) { check(`${name}: 초대장이 없으면 지금 가기도 없다`, !G.finishEarly(s).ok); continue; }
  const left = G.roundCount(s) - s.season.round;
  // 지금 가기
  const f = G.finishEarly(s), x = f.state, e = x.season.end;
  check(`${name}: 지금 가기. 남은 ${left}경기가 끝나고 시즌이 닫힌다`, f.ok && f.report.games.length === left && G.seasonOver(x) && !!e && e.offers.some(t2) && L.LEAGUES.every((l) => tableOk(x, l.id, sizeOf(l.id) - 1)) && x.season.results.length === G.roundCount(s), J(e && e.offers.map((o) => [o.kind, o.tier])));
  check(`${name}: 내 기록 · 경험치 · 능력치는 늘지 않고 수당은 경기마다 받는다`, same([s.season.my, s.me.attr, s.me.xp, s.me.lv, s.season.log], [x.season.my, x.me.attr, x.me.xp, x.me.lv, x.season.log]) && x.wallet.coin === s.wallet.coin + left * s.club.wage + e.prize && f.report.coin === left * s.club.wage);
  check(`${name}: 동료의 골을 더하면 우리 팀의 골이다`, (() => { const g = f.report.games.reduce((a, y) => a + y.score[0], 0), sum = (st) => st.season.mates.reduce((a, m) => a + m[0], 0); return sum(x) - sum(s) === g; })());
  check(`${name}: 같은 저장이면 같은 결과, 두 번 누를 수 없다, 저장하고 다시 열 수 있다`, same(G.finishEarly(cp(s)).state, x) && !G.finishEarly(x).ok && reopen(x));
  check(`${name}: 동네 리그의 결과는 뛰었을 때와 같은 흐름을 쓴다 (난수는 sim 만 움직인다)`, same({ ...s.rng, sim: 0, offer: 0, news: 0 }, { ...x.rng, sim: 0, offer: 0, news: 0 }));
  const i = e.offers.findIndex(t2), n = G.acceptOffer(x, i);
  check(`${name}: 떡케이크 리그에 입단한다`, n.state.club.tier === 2 && n.state.call === null && G.seasonOver(n.state) === false && n.state.season.round === 0 && G.preview(n.state).crowd >= CB.tiers[2].crowd[0] && reopen(n.state));
  { const stay = e.offers.findIndex((o) => o.tier === 1); if (stay >= 0) { const y = G.acceptOffer(x, stay).state; check(`${name}: 남기로 해도 되고, 그러면 초대장은 끝난다`, y.club.tier === 1 && y.call === null && !G.finishEarly(y).ok && !open(y).doc.call); } }
  // 다 뛰고 가기
  let y = s, held = true;
  for (let k = 0; !G.seasonOver(y); k++) { held = held && !!G.callOf(y) && reopen(y); y = one(G, y, k, false); }      // 남은 경기를 모두 크게 져도
  check(`${name}: 다 뛰고 가기. 초대장은 시즌이 끝날 때까지 남고, 남은 경기를 다 져도 제안이 온다`, held && y.season.end.offers.some(t2) && y.season.my.m === s.season.my.m + left && reopen(y), J(y.season.end.offers.map((o) => [o.kind, o.tier])));
}
check('초대장이 있는 표본과 없는 표본이 모두 있다', MID.some(([, d]) => G.callOf(open(d).doc)) && MID.some(([, d]) => d.club.tier === 1 && !G.callOf(open(d).doc)));

part('추천: 새 리그를 모르고 건너뛰지 않는다. 초대를 받았으면 그 리그, 아니면 바로 위의 리그, 떡케이크부터 꼴찌 둘레로 마쳤으면 남는 줄');
{
  // 끝난 시즌 하나가 추천의 규칙(transfer.js 의 recommend)을 지키는가 → 어긋난 말 | null
  const wrong = (s) => {
    const e = s.season.end, o = e.offers[e.pick], tier = s.club.tier, call = G.callOf(s), up = e.offers.some((x) => x.tier === tier + 1), low = tier >= 2 && e.rank >= sizeOf(G.myLeague(s).id) - 1;
    if (!o) return '고른 줄이 없다';
    if (e.offers.some((x) => x.tier === tier + 2) && !up) return '두 단계 위의 제안뿐이다';
    if (call) return o.tier === call.tier ? null : '초대한 리그가 추천이 아니다';
    if (low) return o.tier === tier ? null : '꼴찌 둘레인데 위의 리그를 권한다';
    return o.tier === (up ? tier + 1 : tier) ? null : '바로 위의 리그가 추천이 아니다';
  };
  let bad = [], skips = 0, n = 0;
  const see = (tag, s) => { const w = wrong(s), e = s.season.end; n++; if (e.offers.some((o) => o.kind === 'skip')) skips++; if (w) bad.push(`${tag}: ${w} ${J([e.rank, e.pick, e.offers.map((o) => [o.kind, o.tier])])}`); };
  for (const [name, d] of MID) for (let i = 0; i < 60; i++) {
    const c = cp(d); c.seed = (c.seed + i * 7919) >>> 0;
    const s = open(c).doc; if (!G.callOf(s)) break;
    see(name + ' 지금 가기 ' + i, G.finishEarly(s).state);
    if (i < 12) { let y = s; const r = G.hashRng('rec', i); while (!G.seasonOver(y)) y = bySkill(G, y, 'normal', r); see(name + ' 다 뛰기 ' + i, y); }
  }
  check(`초대장을 받은 저장: 골라져 있는 줄은 늘 떡케이크 리그다 (${n}번, 그 가운데 핫케이크의 제안도 온 것 ${skips}번)`, n > 200 && skips > 100 && !bad.length, bad[0]);
  bad = [];
  for (const [name, d] of Object.entries(ALL).filter(([, d]) => d.club && d.season.end)) see(name, open(d).doc);
  check('시즌이 끝난 화면에서 저장한 것도 같다', !bad.length, bad[0]);
  // 여러 시즌을 추천대로만 옮긴다: 한 번에 한 단계씩만 오르고, 떡케이크 · 핫케이크에서 낮은 순위로 마치면 위의 제안이 있어도 이 리그가 골라져 있다
  bad = []; n = 0; skips = 0;
  let jumped = 0, kept = 0, top = 0;
  const YEARS = 2 * L.OPEN_TIER - 1;                                    // 맨 위의 리그까지 갈 만큼
  for (let k = 0; k < 60; k++) {
    const skill = ['good', 'normal', 'weak'][k % 3], r = G.hashRng('climb', k), names = ['t7.FW_mid', 't7.MF_mid', 't7.DF_title', 't7.GK_mid'];
    let s = open(ALL[names[k % 4]]).doc;
    for (let y = 0; y < YEARS; y++) {
      while (!G.seasonOver(s)) s = bySkill(G, s, s.club.tier < 2 ? 'good' : skill, r);
      const e = s.season.end, was = s.club.tier; see(`${skill} ${k}.${y}`, s);
      if (was >= 2 && e.rank >= sizeOf(G.myLeague(s).id) - 1 && e.offers.some((o) => o.tier > was && o.kind !== 'promo')) kept++;
      s = G.acceptOffer(s, e.pick).state; if (s.club.tier > was + 1) jumped++; top = Math.max(top, s.club.tier);
    }
  }
  check(`추천대로만 옮긴 예순 커리어 ${KO_N[YEARS]} 시즌씩: 규칙이 맞고 한 번에 한 단계만 오른다 (건너뛰는 제안 ${skips}번, 낮은 순위에 온 위의 제안 ${kept}번)`, !bad.length && jumped === 0 && top === L.OPEN_TIER && skips > 0 && kept > 0, bad[0] || J([jumped, top, skips, kept]));
}

part('미션: 재어 보니 너무 쉽거나 너무 어려운 줄은 그 리그에 나오지 않는다. 단계를 모르는 옛 부름은 동네의 것이고, 두 리그는 빼는 표만 다르다');
{
  const { offerMissions, swapFor, skipped } = await import(pathToFileURL(path.join(ROOT, 'src/career/missions.js')).href);
  const { MISSION_SKIP, MATCH_MISSIONS } = await import(pathToFileURL(path.join(ROOT, 'src/data/career/missions.js')).href);
  const known = new Set(MATCH_MISSIONS.filter((m) => !m.old).map((m) => m.id));
  check('빼는 표는 단계 0 – 3 에 있고 컵케이크와 케이크의 줄은 둘이 함께 있거나 없다(동네는 여섯 줄, 권역은 공격수의 한 줄과 수비수의 네 줄: 11.1 의 새 몸으로 다시 잰 것). 아는 줄만 적는다', ['0,1,2,3', '0,1,2,3,4,5'].includes(Object.keys(MISSION_SKIP).join()) && same(MISSION_SKIP[0], { FW: ['N08', 'N33b'], MF: ['N27', 'N57b'], DF: ['N47'], GK: ['N71'] }) && same(MISSION_SKIP[1], { FW: ['N15'], DF: ['N17', 'N23', 'N23b', 'N28'] }) && Object.values(MISSION_SKIP).every((t) => Object.values(t).flat().every((id) => known.has(id))));
  let bad = 0, moved = 0, n = 0;
  for (const role of ['FW', 'MF', 'DF', 'GK']) for (let seed = 1; seed <= 30; seed++) {
    const past = [[], [], [], []];
    for (let round = 0; round < 14; round++) for (const tier of [0, 1, 2, 3]) {
      const o = { seed, season: 1, round, role, past: past[tier].slice(-6) }, ids = offerMissions({ ...o, tier });
      const all = [...ids, ...[0, 1, 2].map((i) => swapFor(ids, i, { ...o, tier }))];
      if (all.some((id) => id === null || skipped(id, role, tier))) bad++;
      // 단계를 모르는 부름은 동네로 본다. 권역은 두 표의 줄을 잠깐 비우고 견준다: 빼는 표 말고 다른 것은 없어야 한다 (9.1 부터 동네는 네 포지션 모두 뺀 줄이 있다)
      if (tier === 0 && !same(ids, offerMissions(o))) moved++;
      if (tier === 1) { const lists = [MISSION_SKIP[0][role], MISSION_SKIP[1][role]].filter(Boolean), was = lists.map((l) => l.splice(0)); if (!same(offerMissions({ ...o, tier }), offerMissions(o))) moved++; lists.forEach((l, i) => l.push(...was[i])); }
      past[tier].push(ids); n++;
    }
  }
  check(`셋과 바꾼 것에 뺀 줄이 없고 늘 셋이 찬다 (${n}번)`, bad === 0, bad);
  check('단계를 모르는 부름은 동네와 같고, 빼는 표를 비우면 권역도 같다', moved === 0, moved);
}

part('C: 새 커리어와 조건이 모자란 저장은 지금의 규칙대로. 떡케이크 리그의 한 시즌, 그 위와 아래');
{
  const strong = (s) => { for (let k = 0; !G.seasonOver(s); k++) s = one(G, s, k, true); return s; }, weak = (s) => { for (let k = 0; !G.seasonOver(s); k++) s = one(G, s, k, false); return s; };
  const news = [], arts = [];
  const sign = (s, i) => { const r = G.acceptOffer(s, i); if (r.article) { news.push(r.article); arts.push([r.article, r.state]); } return r.state; };
  let s = open(ALL['t7.FW_plain']).doc;
  check('조건이 모자란 저장: 초대장이 없다', G.callOf(s) === null);
  s = strong(s);
  if (!s.season.end.offers.some(t2)) { s = sign(s, s.season.end.offers.findIndex((o) => o.tier === 1)); s = strong(s); }
  check('좋은 시즌을 보내면 떡케이크 리그의 제안이 온다', s.season.end.offers.some(t2), J(s.season.end.offers.map((o) => [o.kind, o.tier])));
  s = sign(s, s.season.end.offers.findIndex(t2));
  const first = s;
  check('떡케이크 리그의 첫날: 여덟 구단, 일곱 라운드, 60초, 프로 스페셜 묶음', G.myLeague(s).id === 'kr_l4' && G.roundCount(s) === 7 && G.preview(s).half === 60 && G.standings(s, 'kr_l4').length === 8);
  { const x = strong(s), e = x.season.end; check('떡케이크에서 우승: 올라가는 제안이 있고 핫케이크 리그다', e.champ && e.offers.some((o) => o.tier === 3) && e.moves.some((m) => m.from === 'kr_l4' && m.up === x.club.id && m.to === 'kr_l3') && L.LEAGUES.every((l) => tableOk(x, l.id, sizeOf(l.id) - 1)) && reopen(x), J(e.offers.map((o) => [o.kind, o.tier])));
    let h = sign(x, e.offers.findIndex((o) => o.tier === 3));
    check('핫케이크 리그의 첫날: 90초', G.myLeague(h).id === 'kr_l3' && G.preview(h).half === 90 && reopen(h));
    h = strong(h);
    while (h.club.tier < L.OPEN_TIER) {
      const from = G.myLeague(h), i = h.season.end.offers.findIndex((o) => o.tier === h.club.tier + 1), up = h.season.end.moves.some((m) => m.from === from.id && m.to === from.up && m.up === h.club.id);
      check(`${from.id} 에서 우승: 위의 리그가 열려 있으면 올라가고, 우승 기사 대신 새 구단의 기사가 난다`, h.season.end.champ && up && i >= 0 && !h.news.some((a) => a.kind === 'champ' && a.s === h.season.n), J(h.season.end.offers.map((o) => [o.kind, o.tier])));
      if (i < 0) break;
      h = strong(sign(h, i));
    }
    const last = h.news.find((a) => ['champ', 'double'].includes(a.kind) && a.s === h.season.n), both = h.season.cup && h.season.cup.end === 'win';      // 컵까지 들었으면 2관왕의 기사가 앞선다 (10.4). 그 틀이 아직 없으면 우승 기사다
    check('꼭대기 리그에서 우승: 더 올라갈 곳이 없어 우승 기사가 남고, 남는 제안이 있다', h.club.tier === L.OPEN_TIER && h.season.end.champ && !h.season.end.moves.some((m) => m.from === G.myLeague(h).id) && last && (both || last.kind === 'champ') && h.season.end.offers.some((o) => o.tier === L.OPEN_TIER) && !h.season.end.offers.some((o) => o.tier > L.OPEN_TIER), J(h.season.end.offers.map((o) => [o.kind, o.tier])));
    arts.push([last, h]);
    const low = weak(sign(x, e.offers.findIndex((o) => o.tier === 3))), down = low.season.end;
    check('핫케이크에서 꼴찌: 같은 단계의 구단이 하나는 손을 내민다', down.rank === 8 && down.moves.some((m) => m.down === low.club.id && m.to === 'kr_l3') && down.offers.some((o) => o.tier === 3), J(down.offers.map((o) => [o.kind, o.tier]))); }
  { const x = weak(s), e = x.season.end; check('떡케이크에서 꼴찌: 구단은 권역 리그로 내려가고 같은 단계의 제안이 하나는 있다', e.rank === 8 && e.moves.some((m) => m.from === 'kr_l5' && m.down === x.club.id) && e.offers.some((o) => o.kind === 'safe' && o.tier === 2) && reopen(x), J(e.offers.map((o) => [o.kind, o.tier])));
    const n = sign(x, e.offers.findIndex((o) => o.kind === 'safe')); check('떡케이크에 남는다', n.club.tier === 2 && G.preview(n).venue !== undefined && reopen(n)); }
  { let x = s; const r = G.hashRng('mid', 5); while (!G.seasonOver(x)) x = bySkill(G, x, 'normal', r); const e = x.season.end, i = e.offers.findIndex((o) => o.kind === 'stay'); check('보통 실력의 한 시즌: 끝까지 돌아가고 표가 맞다', L.LEAGUES.every((l) => tableOk(x, l.id, sizeOf(l.id) - 1)) && reopen(x), J([e.rank, e.rep, e.offers.map((o) => [o.kind, o.tier])]));
    if (i >= 0) { const n = sign(x, i); check('재계약하면 문턱이 5 낮아진다', G.repNeed(n) === 33 && n.club.years === 2); } }
  // 여러 시즌: 32 구단이 늘 네 리그에 여덟씩, 한 번씩
  let x = first; const r = G.hashRng('years', 1), all = J(L.CLUBS.map((c) => c.id).sort());
  let ok = true, up = 0;
  for (let y = 0; y < 8; y++) { while (!G.seasonOver(x)) x = bySkill(G, x, y % 3 ? 'normal' : 'good', r); ok = ok && J(L.LEAGUES.flatMap((l) => x.leagues[l.id].clubs).sort()) === all && L.LEAGUES.every((l) => x.leagues[l.id].clubs.length === sizeOf(l.id) && tableOk(x, l.id, sizeOf(l.id) - 1)) && reopen(x); up = Math.max(up, x.club.tier); x = sign(x, x.season.end.pick); }
  check(`여덟 시즌을 더 해도 ${L.CLUBS.length} 구단이 ${['', '', '두', '세', '네', '다섯', '여섯'][L.LEAGUES.length]} 리그에 ${[...new Set(L.LEAGUES.map((l) => sizeOf(l.id)))].map((n) => ({ 8: '여덟', 12: '열둘' })[n]).join(' 또는 ')}씩 한 번씩 있다`, ok, '가장 높이 간 단계 ' + up);
  // 기사: 어느 리그의 것이든 빈칸 · 낯선 칸이 없고, 떡케이크부터는 권역 · 동네 · 조기축구 이야기가 아니다
  const bad = [];
  for (const [a, st] of arts) {
    const sel = { role: a.slots.pos, home: true, kind: a.kind, from: a.slots.from, stat: a.slots.stat, climb: true, aka: !!L.getClub(a.slots.club).name };
    const heads = N.usable(NT.HEADLINES[a.fmt], sel), bodies = N.usable(NT.BODIES[a.fmt], sel);
    check(`${a.fmt} ${a.kind}: 고를 줄이 넉넉하다`, a.fmt === N.formatOf(st.club.tier, a.kind) && heads.length >= 2 && bodies.length >= 2, `${heads.length} ${bodies.length}`);
    for (let i = 0; i < Math.max(heads.length, bodies.length); i++) {
    const t = N.renderArticle({ ...a, tpl: heads[i % heads.length], body: bodies[i % bodies.length] }), all2 = [t.head, t.body, t.sub, t.photo].flat().filter(Boolean).join(' ');
    if (/[{}]|undefined|null| {2}| (에는|에|은|는) /.test(all2)) bad.push(all2);
    if (st.club.tier >= 2 && a.kind !== 'stay' && /권역|조기축구/.test(all2) && !/권역 리그(를 떠나|에서)/.test(all2)) bad.push(all2);
  } }
  check(`기사 ${arts.length}편: 빈칸도, 아래 리그의 말도 없다`, arts.length >= 5 && !bad.length, bad[0]);
  // 스페셜 미션: 프로 묶음에서 나온다
  const pro = new Set(), odd = []; let z = first; const rr = G.hashRng('pro', 2);
  for (let k = 0; k < 90; k++) { if (G.seasonOver(z)) { const t2i = z.season.end.offers.findIndex(t2), i = t2i < 0 ? z.season.end.offers.findIndex((o) => o.tier >= 2) : t2i; if (i < 0) break; z = G.acceptOffer(z, i).state; } const p = G.preview(z); if (p.cup ? !p.special || p.special.id[0] !== 'K' : p.special && !/^[PQ]/.test(p.special.id)) odd.push([z.season.round, p.cup, p.special && p.special.id]); if (!p.cup && p.special && z.quest.on && z.quest.on.step === 0) pro.add(p.special.id); z = bySkill(G, z, 'normal', rr); }
  check('떡케이크 리그부터의 스페셜 미션은 프로 묶음(P · Q)에서, 컵의 날에는 컵 묶음(K)에서 나온다', pro.size >= 4 && !odd.length, J([[...pro], odd[0]]));
}
console.log(`league_proof: PASS ${pass}  FAIL ${fail}`);
process.exit(fail || !pass ? 1 : 0);
