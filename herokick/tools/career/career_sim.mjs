#!/usr/bin/env node
// tools/career/career_sim.mjs — 도전 모드 한 시즌을 진짜 시뮬레이션으로 끝까지 (CAREER_SPEC 15.5 · CA1 수용 ② 의 덧붙임).
//   node tools/career/career_sim.mjs [--careers 2] [--from 0] [--root <나무>] [--json]
// 만들기 → 가입 → kickoff 의 의도 그대로 createMatch → summarize → applySummary × 7 → 제안 → 서명 → 권역 리그 첫 경기.
// 사람 대신 AI 가 내 팀을 몬다('normal'). 선수 정의를 싣는 S-1 이 있어야 돈다(없으면 SKIP. HOOKUP.md 의 S1 토막).
//   --book [--careers 120] [--from 0]   결과 모델의 봇(bot.mjs)으로 떡케이크 위의 시즌들을 뛰어 약속 · 시즌 상(문 K3)과 새것의 간격(문 K5)을 센다 (TOP_SPEC 19). 컵도 뛴다. 진짜 경기는 돌리지 않는다
//   --cup [--careers 4] [--tier 2] [--half 12: 짧은 경기로 비기게 해서 골든골과 판정을 많이 본다]      그 단계의 시즌을 진짜 시뮬레이션으로: 컵의 날과 골든골, 책과 상금이 요약과 맞는가
//   --body fresh|carried · --hand bronze|silver|gold · --build <능력치>   시험판 11 의 새 선수와 이어 온 선수 · 훈련장 · 몰아 키운 선수 (grown.mjs). 두 기본 갈래(진짜 시즌과 --book)에 붙는다. 적지 않으면 앞 판과 같다
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { branches, growth, prepare } from './grown.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href), WAY = branches(arg);
if (WAY.any) await (await import('./match_cache.mjs')).setNumbers(load, prepare(WAY, ROOT));
const data = await load('src/data/index.js');
if (typeof data.whoOf !== 'function') { console.log('SKIP career_sim: S-1 이 아직 들어오지 않았다 (data.whoOf 없음)'); process.exit(0); }
await data.loadData();
const sim = await load('src/sim/index.js');
const [S, T, M, GR, SE, N] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'news'].map((x) => load(`src/career/${x}.js`)));
const Y = WAY.any ? await growth(load, WAY) : { spend: null, draft: (d) => d, entered: (s) => s, day: (s) => s }, grow = Y.spend || ((s) => GR.spendAp(s, GR.recommendAp(s)).state);
// ── 책: 결과 모델의 봇이 여러 시즌을 (문 K3 · K5) ─────────────────────────────────────
// 가정: 리그의 경기는 bot.mjs 의 결과 모델(떡케이크와 핫케이크는 잰 골과 기록)이다. 컵의 경기는 3.3 이 겨눈 이기는 비율의 가운데로 정한다(진짜 비율은 real_sim.mjs --cup 이 잰다).
// 수비수의 공 뺏기는 AI 가 거의 하지 않는다(0.3번). 약속(V03 · V08)에는 사람 대신의 값을 따로 뽑아 댄다: 약속의 수를 정한 그 평균이다 (5.2, mission_rates.json 의 N23). 평점과 상에는 넣지 않는다
const STEALS = [0, 0, 1.9, 2.2, 2.2, 2.2];
// 아직 재지 않은 단계(컵케이크 위)는 핫케이크의 잰 기록에 문 K1 이 겨눈 승률이 나오는 골을 넣어 본다: 62% 와 57%. 잰 값이 climb_base.json 에 들어오면 그것을 쓴다
const GUESS = { 4: [1.6, 0.92], 5: [1.5, 0.98] };
const CUP_WIN = { weak: [0.45, 0.35, 0.28], normal: [0.625, 0.525, 0.465], good: [0.8, 0.715, 0.625] };
async function book({ careers, from, skill }) {
  const [{ playBot, CLIMB }, SB, { WISHES }, L, ST, DG, C, R, LO] = await Promise.all([import('./bot.mjs'), import('./shop_bot.mjs'), load('src/data/career/season_balance.js'), load('src/data/career/leagues.js'), load('src/career/stake.js'), load('src/data/career/gear.js'),
    load('src/career/cup.js'), load('src/career/rng.js'), load('src/career/loop.js')]);
  const [G, A, STY] = await Promise.all(['src/career/gear.js', 'src/career/ability.js', 'src/career/style.js'].map(load));
  for (const [t, goals] of Object.entries(GUESS)) if (CLIMB && CLIMB.tiers[3] && !CLIMB.tiers[t]) CLIMB.tiers[t] = { ...CLIMB.tiers[3], goals, guess: true };
  const TIERS = L.LEAGUES.map((l) => l.tier).filter((t) => t >= 2), OWN = { FW: 'top_scorer', MF: 'best_assist', DF: 'best_defender', GK: 'best_keeper' }, YEARS = 3, pct = (a, b) => (b ? (100 * a) / b : 0), f0 = (v) => v.toFixed(0).padStart(3);
  const play1 = (k, pre, r) => playBot(k.intent, pre, skill, r, { goal: 9, s14: true }), OFFER = {}, SHOWN = {};
  const W = {}, AW = {}, NEW = {}, RUN = {}, PLACE = {}, STAKES = {}, FROM = {}, put = (o, k, d) => o[k] || (o[k] = d());
  const cupBot = (k, pre, r) => {                                       // 이길지 질지를 먼저 정하고, 그 결과가 나올 때까지 요약을 다시 만든다. 비긴 요약에는 골든골 하나를 더한다
    const win = R.rand(r) < CUP_WIN[skill][pre.cup.stage];
    for (let n = 0; ; n++) {
      const x = play1(k, pre, r), d = x.score[0] - x.score[1];
      if (n < 60 && (win ? d < 0 : d > 0)) continue;
      const team = win ? 0 : 1, by = team * 5 + 3;
      if (!d || (win ? d < 0 : d > 0)) { while (win ? x.score[0] <= x.score[1] : x.score[1] <= x.score[0]) x.score[team] += 1; x.players[by].rec.goals += 1; x.players[by].rec.shots += 1; x.goals.push({ tick: 9000, half: 3, team, by, assist: -1, kind: 'normal', foot: 'R' }); x.golden = true; }
      x.winner = team;
      return x;
    }
  };
  for (let c = from; c < from + careers; c++) {
    const role = ['FW', 'MF', 'DF', 'FW', 'MF', 'DF', 'GK'][c % 7], r = R.hashRng('book', skill, c), d = S.presetDraft({ FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' }[role]);
    d.name = '가온'; d.nameEn = 'GAON';
    let s = Y.entered(T.joinClub(S.createCareer(Y.draft(d), `book-${c}`), L.clubsOf('kr_l6')[c % 8]).state), years = 0;
    const can = (x) => new Set(SB.shelf(x).filter((y) => y[2] <= x.wallet.coin).map((y) => y[1]));
    if (!s.gear.first) { const f = G.pickFirst(s, DG.FIRST_GIFT.pick[c % DG.FIRST_GIFT.pick.length]); if (f.ok) s = f.state; }
    for (let year = 0; year < 40; year++) {
      const { tier } = s.club, seen = tier >= 2, rows = [], hr = R.hashRng('hand', c, year);
      let hand = 0, said = '';
      years = seen ? years + 1 : 0;
      let had = can(s);
      while (!SE.seasonOver(s)) {
        s = Y.day(s);
        const pre = M.preview(s), k = M.kickoff(s), cup = Boolean(pre.cup), was = T.wishOf(s), met = Boolean(s.book && s.book.vs[pre.opp]), st = ST.stakeOf(s);
        if (seen) { const o = put(STAKES, tier, () => ({ n: 0 })); o.n += 1; o[st ? st.id : '-'] = (o[st ? st.id : '-'] || 0) + 1; }
        const x = M.applySummary(k.state, cup ? cupBot(k, pre, r) : play1(k, pre, r), k.intent.context.career), rep = x.report;
        s = x.state;
        if (!cup) hand += R.poisson(hr, STEALS[tier]);
        const now = can(s), w = T.wishOf(s), more = [...now].some((id) => !had.has(id));
        // 새것의 원천 (문 K5): 이번 시즌에 처음 만나는 구단 · 스페셜 · 컵의 날 · 레벨 · 살 수 있게 된 물건 · 신문(경기마다 하나, 10.5) · 배운 기술 · 칭호(1.4) · 약속의 진행
        const list = [!met && 'club', (pre.special || rep.special) && 'special', cup && 'cup', rep.xp.levels.length && 'level', more && 'shop', rep.news && 'article', rep.teach && rep.teach.done && 'learn', rep.title && 'title', w && was && (w.now !== was.now || w.state !== was.state) && 'wish'].filter(Boolean);
        const line = st ? st.id + JSON.stringify(st.vars) : '';           // '지금 걸린 것' 한 줄이 지난 경기와 다른 말인가 (1.4 의 표)
        if (line && line !== said) list.push('stake');
        if (rep.star) list.push('star');                                   // 별 잡은 날 (6.5)
        if (cup && x.report.cup.how) list.push('golden');
        if (!cup && k.intent.context.career.other) list.push('other');     // 마지막 라운드의 다른 구장 소식 (2.5)
        said = line;
        rows.push(list);
        if (s.me.ap > 0) s = grow(s);
        for (let n = 0; n < 3; n++) {                                    // 사는 습관: 살 수 있는 것이 있으면 셋에 둘은 하나 산다
          const a = SB.shelf(s).filter((y) => y[2] <= s.wallet.coin);
          if (!a.length || R.rand(r) < 1 / 3) break;
          const [kind, id] = a[Math.floor(R.rand(r) * a.length)], b = kind === 'gear' ? G.buyGear(s, id) : kind === 'abil' ? A.buyAbil(s, id) : STY.buyStyle(s, id);
          if (b.ok) s = b.state;
        }
        had = can(s);
      }
      ok(S.validateCareer(s).ok, `document ${S.validateCareer(s).errors}`);
      const e = s.season.end;
      if (seen) {
        const club = s.club.id, a = put(AW, tier, () => ({})), z = put(a, role, () => ({ n: 0, own: 0, all: 0, best: 0, young: 0, fine: 0 }));
        z.n += 1; z.own += e.awards.includes(OWN[role]) ? 1 : 0; z.all += e.awards.length ? 1 : 0; z.best += e.awards.includes('best_player') ? 1 : 0; z.young += e.awards.includes('young_player') ? 1 : 0; z.fine += e.awards.includes('best_goal') ? 1 : 0;
        const p = put(PLACE, tier, () => ({ n: 0, rank: 0, champ: 0, cup: [0, 0, 0, 0, 0] })); p.n += 1; p.rank += e.rank; p.champ += e.champ ? 1 : 0; p.cup[C.cupMark(s.season.cup)] += 1;
        const league = s.leagues[SE.myLeague(s).id], ok2 = { cup: Boolean(s.season.cup), rival: league.clubs.includes(L.getClub(club).rival), last: league.last.filter((x) => x !== club && league.clubs.includes(x)).length >= 3 };
        for (const w of WISHES) if (!w.when || ok2[w.when]) {             // 약속 열셋을 모두 이 시즌에 대어 본다
          const my = role === 'DF' && w.by ? { ...s.season.my, raw: { ...s.season.my.raw, st: hand } } : s.season.my, x = T.wishOf({ ...s, season: { ...s.season, my, wish: { show: [w.id], pick: w.id, done: null } } });
          if (role !== 'GK' && s.season.wish && s.season.wish.show.includes(w.id)) { const f = put(put(OFFER, tier, () => [[0, 0], [0, 0], [0, 0]]), w.lv, () => [0, 0]); f[0] += 1; f[1] += x.state === 'ok' ? 1 : 0; const g = put(put(SHOWN, tier, () => ({})), w.id, () => [0, 0]); g[0] += 1; g[1] += x.state === 'ok' ? 1 : 0; }      // 정말로 내민 약속만의 비율
          const o = put(put(W, tier, () => ({})), w.id, () => ({ lv: w.lv, n: 0, ok: 0, by: {} })), y = put(o.by, role, () => [0, 0]);
          if (role !== 'GK') { o.n += 1; o.ok += x.state === 'ok' ? 1 : 0; }                       // 새 골키퍼는 만들 수 없다: 따로 센다
          y[0] += 1; y[1] += x.state === 'ok' ? 1 : 0;
        }
        for (const x of new Set(rows.flat())) { const o = put(FROM, tier, () => ({ n: 0 })); o[x] = (o[x] || 0) + rows.filter((y) => y.includes(x)).length; }
        put(FROM, tier, () => ({ n: 0 })).n += rows.length;
        for (const name of ['gate', 'list', 'first', 'was']) {           // list = 19장의 일곱 가지: 상대(이번 시즌에 처음 만난다) · 스페셜 · 컵 · 레벨 · 물건 · 신문의 오늘 한 줄 · 약속. gate = 1.4 의 표: 거기에 새 말의 '지금 걸린 것' · 별 잡은 날 · 골든골 · 다른 구장 소식. 표의 '미션 셋 가운데 하나' 는 경기마다 있어서 넣지 않는다(넣으면 언제나 셋을 넘는다), first = 태어나서 처음 만나는 구단만, was = 컵 · 약속 · 신문이 없던 시험판 9
          let run = 0, most = 0; const o = put(put(NEW, tier, () => ({})), name, () => [0, 0, 0, 0, 0, 0]);
          for (const list of rows) { if (name === 'was' && list.includes('cup')) continue; const v = name === 'was' ? 1 + list.filter((x) => !['club', 'wish', 'article', 'stake', 'star', 'golden', 'other'].includes(x)).length : list.filter((x) => name === 'gate' || !['stake', 'star', 'golden', 'other'].includes(x)).length + 1 + (name !== 'first' && !list.includes('club') ? 1 : 0); o[Math.min(5, v)] += 1; run = v < 3 ? run + 1 : 0; most = Math.max(most, run); }
          put(put(RUN, tier, () => ({})), name, () => []).push(most);
        }
      }
      // 한 리그에서 세 시즌을 보내고 위로. 약속은 제안이 내민 셋 가운데 하나를 차례로 고른다
      const to = years >= YEARS || !seen ? tier + 1 : tier, i = e.offers.findIndex((o) => o.tier === to), at = i >= 0 ? i : e.offers.findIndex((o) => o.tier === tier) >= 0 ? e.offers.findIndex((o) => o.tier === tier) : e.pick;
      if (seen && tier === TIERS.at(-1) && years >= YEARS) break;
      const next = T.acceptOffer(s, at, { pick: T.wishesOf(s, e.offers[at])[(c + year) % 3] || null }).state;
      if (next.club.tier !== tier) years = 0;
      s = next;
    }
  }
  const BAND = { V09: [25, 45], V11: [9, 25] }, LV = [[55, 75], [35, 55], [12, 30]], NAME = ['쉬움', '보통', '도전'], gate = (v, [a, b], what) => { const good = v >= a && v <= b; ok(good, `K3 ${what}: ${v.toFixed(1)}% (${a} … ${b})`); return good ? '' : ' <'; };
  for (const tier of TIERS) {
    if (!PLACE[tier]) { console.log(`T${tier}: no season`); continue; }
    const p = PLACE[tier]; console.log(`\n== T${tier}, ${p.n} seasons (${skill}): rank ${(p.rank / p.n).toFixed(1)}, title ${f0(pct(p.champ, p.n))}% · cup: quarter ${f0(pct(p.cup[1], p.n))}% semi ${f0(pct(p.cup[2], p.n))}% second ${f0(pct(p.cup[3], p.n))}% won ${f0(pct(p.cup[4], p.n))}%`);
    for (const lv of [0, 1, 2]) {
      const ids = WISHES.filter((w) => w.lv === lv && W[tier][w.id]), one = ids.map((w) => { const o = W[tier][w.id]; return [w.id, pct(o.ok, o.n), o]; });
      const mean = pct(OFFER[tier][lv][1], OFFER[tier][lv][0]);          // 구단들이 내민 약속이 이뤄진 비율
      console.log(`  ${NAME[lv]} ${mean.toFixed(1)}%${skill === 'normal' ? gate(mean, LV[lv], `T${tier} ${NAME[lv]} 약속`) : ''}   ${one.map(([id, v, o]) => `${id} ${v.toFixed(0)}%${SHOWN[tier][id] ? `[${SHOWN[tier][id][1]}/${SHOWN[tier][id][0]}]` : ''}${skill === 'normal' ? (BAND[id] ? gate(v, BAND[id], `T${tier} ${id}`) : v < LV[lv][0] || v > LV[lv][1] ? '*' : '') : ''} (${Object.entries(o.by).map(([k, y]) => `${k} ${pct(y[1], y[0]).toFixed(0)}`).join(' ')})`).join(' · ')}`);
    }
    let own = 0, n = 0; for (const [k, z] of Object.entries(AW[tier])) if (k !== 'GK') { own += z.own; n += z.n; }
    console.log(`  상: 제 포지션 ${pct(own, n).toFixed(1)}%${skill === 'normal' ? gate(pct(own, n), [10, 30], `T${tier} 제 포지션의 상`) : ''} · ${Object.entries(AW[tier]).map(([k, z]) => `${k} 제 것 ${f0(pct(z.own, z.n))}% 하나라도 ${f0(pct(z.all, z.n))}% 최우수 ${f0(pct(z.best, z.n))}% 첫 시즌 ${f0(pct(z.young, z.n))}% 멋진 골 ${f0(pct(z.fine, z.n))}%`).join(' | ')}`);
    const g = FROM[tier]; console.log(`  새것이 나온 경기: ${Object.entries(g).filter(([k]) => k !== 'n').sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${pct(v, g.n).toFixed(0)}%`).join(' · ')}`);
    for (const name of ['gate', 'list', 'first', 'was']) { const a = RUN[tier][name], bad2 = a.filter((x) => x > 1).length, o = NEW[tier][name], all2 = o.reduce((x, y) => x + y, 0); console.log(`  새것(${name}): 0 … 5+ ${o.map((v) => f0(pct(v, all2)) + '%').join('')} · 셋보다 적은 경기가 둘 이상 이어진 시즌 ${pct(bad2, a.length).toFixed(1)}% (가장 길게 ${Math.max(...a)})`); if (name === 'gate') ok(tier >= 4 ? bad2 === 0 : pct(bad2, a.length) <= 5, `K5 T${tier}: ${bad2} of ${a.length} seasons`); }      // 1.4 의 기준은 컵케이크와 케이크의 것이다. 떡케이크와 핫케이크는 스무 시즌에 한 번까지
    const q = STAKES[tier]; console.log(`  걸린 것: ${Object.entries(q).filter(([k]) => k !== 'n').sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${pct(v, q.n).toFixed(0)}%`).join(' · ')}`);
  }
  console.log(`\ncareer_sim --book: ${careers} careers, ${bad} failed`);
  return bad ? 1 : 0;
}
const IDS = ['striker', 'keeper', 'passer', 'stopper', 'winger', 'allround'];
const CLUBS = ['kr6_guwol', 'kr6_yeonsan', 'kr6_dunsan', 'kr6_mangwon'];
let bad = 0;
const ok = (c, what) => { if (!c) { bad += 1; console.log('FAIL ' + what); } };
const all = { m: 0, w: 0, d: 0, gf: 0, ga: 0, goals: 0, sp: 0 };

function play(state) {
  const k = M.kickoff(state);
  const intent = JSON.parse(JSON.stringify(k.intent));               // 의도는 JSON 으로 오갈 수 있어야 한다
  const c = intent.config;
  const m = sim.createMatch({ ...c, humans: [], headless: true, difficulty: ['normal', c.difficulty[1]] });
  let guard = 0;
  while (m.phase !== 'ended' && guard++ < 200000) sim.step(m, []);
  const sum = sim.summarize(m);
  const r = M.applySummary(k.state, sum, intent.context.career);
  ok(r.ok, 'summary accepted');
  const me = sum.players[intent.context.career.mySlot];
  ok(me.team === 0 && me.heroId === null, 'my player stands in my slot');
  ok(r.report.rec.g === me.rec.goals && r.report.rec.p === me.rec.passes, 'my record is taken over');
  ok(r.report.rate >= 3 && r.report.rate <= 10 && r.report.players.length === 10, 'ratings');
  if (Array.isArray(sum.goals)) ok(r.report.goals.length === me.rec.goals + me.rec.assists, `goals[] lists my goals and assists: ${JSON.stringify(r.report.goals)}`);
  all.m += 1; all.w += sum.score[0] > sum.score[1] ? 1 : 0; all.d += sum.score[0] === sum.score[1] ? 1 : 0; all.gf += sum.score[0]; all.ga += sum.score[1];
  all.goals += Array.isArray(sum.goals) ? 1 : 0; all.sp += Number.isInteger(me.rec.spWins) ? 1 : 0;
  return r;
}

/** 컵이 있는 시즌을 진짜 시뮬레이션으로: 결과 모델의 봇이 단계 --tier(처음 2)까지 오르고, 그 시즌의 모든 날을 진짜로 뛴다. 요약과 책 · 상금 · 대진표가 맞는가, 리그의 셈은 그대로인가 */
async function cupSeasons({ careers, from, tier, half = 0 }) {
  const [B, L, CUP, R, { SB }, { CB }, ST] = await Promise.all([import('./bot.mjs'), load('src/data/career/leagues.js'), load('src/career/cup.js'), load('src/career/rng.js'), load('src/data/career/season_balance.js'), load('src/data/career/career_balance.js'), load('src/career/stake.js')]);
  const CN = await load('src/career/counter.js');
  const SPS = {}, n = { days: 0, won: 0, golden: 0, judged: 0, mine: 0, up: 0, sp: 0, spDone: 0, league: 0 }, ends = {};
  for (let i = from; i < from + careers; i++) {
    const d = S.presetDraft(IDS[i % IDS.length]), r = R.hashRng('cupseason', i);
    d.name = '가온'; d.nameEn = 'GAON';
    let s = T.joinClub(S.createCareer(d, 'cup' + i), CLUBS[i % CLUBS.length]).state;
    for (let year = 0; s.club.tier < tier && year < 24; year++) {        // 오르는 길은 결과 모델로
      s = await B.playSeason(s, 'good', r, { goal: tier, s14: true });
      const { offers, pick } = s.season.end, best = offers.reduce((a, o, k) => (o.tier <= tier && (o.tier > offers[a].tier || offers[a].tier > tier) ? k : a), pick);      // 잘한 시즌에는 두 단계 위의 제안도 온다: 재려는 리그를 건너뛰지 않는다
      s = T.acceptOffer(s, best, { pick: T.wishesOf(s, offers[best])[i % 3] || null }).state;
    }
    if (s.club.tier !== tier) { ok(false, `career ${i} never reached tier ${tier}`); continue; }
    s = S.migrate(JSON.parse(JSON.stringify(s))).data || s;               // 앱을 껐다 켠 저장으로 시작한다
    const book0 = JSON.stringify(s.book.cup || {}), W = CB.tiers[tier].W, says = [];
    let paid = 0, cupDays = 0;
    while (!SE.seasonOver(s)) {
      const day = CUP.dayOf(s), before = s, pre = M.preview(s), k = M.kickoff(s), st = ST.stakeOf(s);
      const c = JSON.parse(JSON.stringify(k.intent)).config, ctx = k.intent.context.career;
      ok(c.options.golden === (day.kind === 'cup'), `golden goal is on only on a cup day (${day.kind})`);
      if (st) says.push(st.id);
      const m = sim.createMatch({ ...c, ...(half ? { halfSeconds: half } : {}), humans: [], headless: true, difficulty: ['normal', c.difficulty[1]] });
      let guard = 0;
      const cnt = CN.newCounter({ slot: ctx.mySlot, half: ctx.half, star: Number.isInteger(ctx.ace) ? ctx.ace : -1 });      // 경기 화면(misline.js)과 같이 틱마다 센다
      while (m.phase !== 'ended' && guard++ < 200000) { sim.step(m, []); CN.feed(cnt, m); }
      const sum = { ...JSON.parse(JSON.stringify(sim.summarize(m))), mis: CN.countsAt(cnt) }, x = M.applySummary(k.state, sum, ctx), rep = x.report;
      ok(x.ok, 'summary accepted');
      s = x.state;
      ok(S.validateCareer(s).ok, `document after the ${day.kind} day ${S.validateCareer(s).errors}`);
      if (day.kind !== 'cup') { n.league += 1; ok(!rep.cup && s.season.round === before.season.round + 1, 'a league day moves the round'); }
      else {
        const me = sum.players[ctx.mySlot], won = sum.winner === 0, how = sum.judged ? 'j' : sum.golden ? 'g' : '', cup = s.season.cup, P = SB.cup.pay;
        const own = how === 'g' && sum.goals.some((g) => g.half === 3 && g.by === ctx.mySlot), prize = won ? (day.stage === 2 ? CUP.cupWinOf(tier) : 0) : [0, P.semi, P.second][day.stage];
        const part = (id) => (rep.coin.parts.find((p) => p[0] === id) || [0, 0])[1];
        n.days += 1; cupDays += 1; n.won += won ? 1 : 0; n.golden += how === 'g' ? 1 : 0; n.judged += how === 'j' ? 1 : 0; n.mine += own ? 1 : 0; n.up += pre.cup.up ? 1 : 0; n.sp += rep.special ? 1 : 0; n.spDone += rep.special && rep.special.state === 'done' ? 1 : 0;
        if (rep.special) { const z = SPS[rep.special.id] || (SPS[rep.special.id] = [0, 0]); z[1] += 1; z[0] += rep.special.state === 'done' ? 1 : 0; }
        ok(sum.winner === 0 || sum.winner === 1, `a cup day always has a winner (${sum.score}, ${sum.winner})`);
        ok(how || sum.score[0] !== sum.score[1], 'equal scores end in the golden goal or the judges');
        ok(rep.cup.won === won && rep.res === (won ? 'W' : 'L'), 'the report says who won');
        ok(cup.my[day.stage] === `${won ? 'W' : 'L'}${sum.score.join('-')}${how}`, `the cup keeps the score (${cup.my[day.stage]})`);
        ok(part('cup') === Math.round(prize * W) && part('golden') === (own ? Math.round(P.golden * W) : 0), `prize ${part('cup')} + ${part('golden')} (stage ${day.stage}, ${won}, ${how})`);
        ok(rep.rec.g === me.rec.goals && rep.goals.length === me.rec.goals + me.rec.assists, 'my goals of the cup day');
        ok(s.season.round === before.season.round && JSON.stringify([s.season.my, s.season.results, s.season.missions, SE.standings(s)]) === JSON.stringify([before.season.my, before.season.results, before.season.missions, SE.standings(before)]), 'the league table, my league record and the missions do not move');
        paid += prize * W;
        const cell = CUP.cupBoard(s).cols[day.stage][0];
        ok(cell.open && [s.club.id, day.opp].includes(cell.win) && (cell.win === s.club.id) === won, 'the board shows the same winner');
      }
      if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
    }
    const cup = s.season.cup, e = s.season.end, was = JSON.parse(book0);
    ok(cupDays === cup.my.length && cup.end !== null && s.season.log.length === SE.roundCount(s), 'every day was played');
    ok(Math.round(paid) === cup.coin, `the season's cup money ${paid} = ${cup.coin}`);
    ok(((s.book.cup.raw || {}).m || 0) - ((was.raw || {}).m || 0) === cupDays, 'the book counts the cup days');
    const end = cup.end === 'win' ? 'champion' : ['quarter', 'semi', 'second'][Math.max(0, cup.my.length - 1)]; ends[end] = (ends[end] || 0) + 1;
    console.log(`career ${i} ${d.role} T${tier}: ${s.season.results.join(' ')} | cup ${cup.my.join(' ')} → ${end}, coins ${cup.coin} | rank ${e.rank}, awards ${(e.awards || []).join(' ') || '-'}, promise ${e.wish ? `${e.wish.id} ${e.wish.ok}` : '-'} | ${[...new Set(says)].join(' ')}`);
    const a = T.acceptOffer(s, e.pick);
    ok(S.validateCareer(a.state).ok && (a.state.club.tier < SB.cup.from || (a.state.season.cup && a.state.season.cup.end === null)), 'the next season opens with a new draw');
  }
  console.log(`career_sim --cup: ${careers} seasons, ${n.league} league + ${n.days} cup matches, cup win ${Math.round((100 * n.won) / n.days)}%, golden goals ${n.golden} (mine ${n.mine}), judged ${n.judged}, against a higher league ${n.up}, specials ${n.spDone}/${n.sp} (${Object.entries(SPS).sort().map(([k, z]) => `${k} ${z[0]}/${z[1]}`).join(' ')}), ends ${JSON.stringify(ends)}, ${bad} failed`);
  return bad ? 1 : 0;
}

if (process.argv.includes('--cup')) process.exit(await cupSeasons({ careers: Number(arg('careers', 4)), from: Number(arg('from', 0)), tier: Number(arg('tier', 2)), half: Number(arg('half', 0)) }));
if (process.argv.includes('--book')) process.exit(await book({ careers: Number(arg('careers', 120)), from: Number(arg('from', 0)), skill: arg('skill', 'normal') }));
const from = Number(arg('from', 0));
for (let i = from; i < from + Number(arg('careers', 2)); i++) {
  const d = S.presetDraft(IDS[i % IDS.length]);
  d.name = '가온'; d.nameEn = 'GAON';
  let s = Y.entered(T.joinClub(S.createCareer(Y.draft(d), 'sim' + i), CLUBS[i % CLUBS.length]).state);
  const rates = [];
  while (!SE.seasonOver(s)) {
    const r = play(Y.day(s));
    s = r.state;
    rates.push(r.report.rate);
    if (s.me.ap > 0) s = grow(s);
  }
  ok(S.validateCareer(s).ok, `document after the season ${S.validateCareer(s).errors}`);
  const e = s.season.end;
  const a = T.acceptOffer(s, e.pick);
  const art = N.renderArticle(a.article);
  console.log(`career ${i} ${d.role}: ${s.season.results.join(' ')} | rank ${e.rank}, reputation ${e.rep}, ratings ${rates.join(' ')} | level ${s.me.lv}, coins ${s.wallet.coin} | ${a.sign.kind} ${a.state.club.id}`);
  console.log(`   [${art.paper}] ${art.head}`);
  const first = play(a.state);
  ok(first.report.season === 2 && first.report.round === 0 && S.validateCareer(first.state).ok, 'first match of the second season');
  console.log(`   first match, tier ${a.state.club.tier}: ${first.state.season.results[0]}`);
}
console.log(`career_sim: ${all.m} matches, win ${Math.round((100 * all.w) / all.m)}%, draw ${Math.round((100 * all.d) / all.m)}%, goals ${(all.gf / all.m).toFixed(2)}-${(all.ga / all.m).toFixed(2)}, with goals[] ${all.goals}, with spWins ${all.sp}, ${bad} failed`);
process.exit(bad ? 1 : 0);
