#!/usr/bin/env node
// tools/career/career_proof.mjs — 도전 모드 규칙의 증명 (CAREER_SPEC 15.5 · CA1 수용 ②).
//   node tools/career/career_proof.mjs [--show]        상점을 모두 켠 판에서도: SHIP_ALL=on node --import ./tools/career/ship_all.mjs tools/career/career_proof.mjs
// 만들기 → 가입 → 7경기 → 시즌 끝 → 서명 → 권역 리그 첫 경기. 시드 셋 × 포지션, 가운데에서 저장(JSON)하고 다시 읽은 것과 끝까지 같은가.
import fs from 'node:fs';
import path from 'node:path';
import { load, ROOT, playSeason, playBot, cupDays } from './bot.mjs';

const SHOW = process.argv.includes('--show');
//   … --lessons <테이프나 사람 대신의 폴더>,…      필살기 수업이 몇 경기에 끝나는가 (문 G11: 가운데 값이 3 ~ 6경기). 기록은 mission_sim.mjs 가 읽는 것과 같다: real_sim --out 의 .jsonl, humanplay --json 의 <포지션>.<단계>.<plain|weak>….json
if (process.argv.includes('--lessons')) {
  const { SP_LESSONS } = await load('src/data/career/loop.js'), { lessonKey } = await load('src/career/ability.js'), { hashRng, rand } = await load('src/career/rng.js'), got = {};
  const put = (role, tier, who, mis) => { if (mis && tier >= 1) (got[role] ||= {}), (got[role][who] ||= []).push(mis); };      // 레벨 15 는 권역 리그의 끝부터다: 동네 리그의 기록은 쓰지 않는다
  for (const d of process.argv[process.argv.indexOf('--lessons') + 1].split(',')) for (const f of fs.readdirSync(d)) {
    if (f.endsWith('.jsonl')) for (const l of fs.readFileSync(path.join(d, f), 'utf8').split('\n')) { let x = null; try { x = JSON.parse(l); } catch { continue; } if (x.t === 'm' && x.sum) put(x.role, x.tier, 'AI', x.sum.mis); }
    const m = /^(FW|MF|DF)\.(\d)\.(plain|weak)/.exec(f); if (m && f.endsWith('.json')) for (const x of JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).sections.MATCH.extra) put(m[1], Number(m[2]), m[3] === 'plain' ? '능숙' : '서툼', x.counts);
  }
  let bad = 0;
  for (const L of SP_LESSONS) for (const [role, n] of Object.entries(L.n)) {
    const key = lessonKey(L, role), runs = {};
    for (const [who, list] of Object.entries(got[role] || {})) { const r = hashRng('g11', L.id, role, who); runs[who] = Array.from({ length: 4000 }, () => { let a = 0, k = 0; while (a < n && k < 99) { a += list[Math.floor(rand(r) * list.length)][key] || 0; k += 1; } return k; }).sort((a, b) => a - b); }
    const mid = (l) => l[l.length >> 1], hands = ['능숙', '서툼'].filter((w) => runs[w]).flatMap((w) => runs[w]).sort((a, b) => a - b), at = hands.length ? mid(hands) : 0, fine = at >= 3 && at <= 6; if (!fine) bad += 1;
    console.log(`${fine ? 'PASS' : 'FAIL'} G11 ${L.id} ${role} ${key} ${n}번: 사람 대신의 가운데 값 ${at}경기  (${Object.entries(runs).map(([w, l]) => `${w} ${mid(l)} [${l[l.length / 10 | 0]} ~ ${l[l.length * 0.9 | 0]}], 한 경기 ${(got[role][w].reduce((q, x) => q + (x[key] || 0), 0) / got[role][w].length).toFixed(2)}, ${got[role][w].length}판`).join('  ')})`);
  }
  process.exit(bad ? 1 : 0);
}
const [A, G, GR, M, MI, N, NM, R, RT, S, SE, T, TB, L, NA, D, TXT, NT, CBM, PD, DM] = await Promise.all(['src/career/attrs.js', 'src/career/gen.js', 'src/career/growth.js', 'src/career/match.js',
  'src/career/missions.js', 'src/career/news.js', 'src/career/names.js', 'src/career/rng.js', 'src/career/rating.js', 'src/career/state.js', 'src/career/season.js', 'src/career/transfer.js', 'src/career/table.js',
  'src/data/career/leagues.js', 'src/data/career/nations.js', 'src/data/index.js', 'src/data/career/text_career.js', 'src/data/career/news_text.js', 'src/data/career/career_balance.js', 'src/data/playerdef.js', 'src/data/career/missions.js'].map(load));
const { CB, ATTRS } = CBM;
const [QU, CN, SP, TXM] = await Promise.all(['src/career/quest.js', 'src/career/counter.js', 'src/data/career/specials.js', 'src/data/career/text_missions.js'].map(load));
const [BK, GE, CS, { FOE_STYLES, ELEMENTS }, { TEXT_SCREENS: TXSC }] = await Promise.all(['src/career/book.js', 'src/career/gear.js', 'src/data/career/club_style.js', 'src/data/enums.js', 'src/data/career/text_screens.js'].map(load));
const TEXTS = { ...TXT.TEXT_CAREER, ...TXM.TEXT_MISSIONS, ...(await load('src/data/career/loop.js')).TEXT_LOOP, ...(await load('src/ui/text_body.js')).TEXT_BODY };       // 게임도 셋을 합쳐 쓴다 (ui/career.js). 모자 사냥(S21)의 글은 loop.js 에 있다
const TXB = Object.assign({}, ...Object.values(await load('src/ui/text_body.js')).filter((x) => x && typeof x === 'object'));      // 도전 모드를 열 때 받는 글 (GROW_SPEC 8장)
await D.loadData();

let pass = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass += 1; else fails.push(what); };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)?.slice(0, 160)} != ${JSON.stringify(b)?.slice(0, 160)}`);
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);
const section = (name, fn) => { const p0 = pass; const f0 = fails.length; fn(); console.log(`${fails.length === f0 ? 'ok  ' : 'FAIL'} ${name} (${pass - p0} checks)`); };
const later = async (name, fn) => { const p0 = pass; const f0 = fails.length; await fn(); console.log(`${fails.length === f0 ? 'ok  ' : 'FAIL'} ${name} (${pass - p0} checks)`); };
const cp = (o) => JSON.parse(JSON.stringify(o));
const sum = (a) => a.reduce((x, y) => x + y, 0);

section('creation tables: role and body modifiers sum to zero, ranges, presets', () => {
  for (const role of CBM.ROLES) eq(sum(Object.values(CB.create.role[role])), role === 'GK' ? 10 - 16 : 0, `role ${role} sum`);
  for (const r of CB.create.height) { eq(sum(Object.values(r.f)), 0, `height ${r.to} field`); eq(sum(Object.values(r.g)), 0, `height ${r.to} keeper`); }
  for (const r of CB.create.weight) eq(sum(Object.values(r.m)), 0, `weight ${r.to}`);
  for (const role of CBM.ROLES) ok(Math.abs(sum(Object.values(CB.ovr[role])) - 1) < 1e-9, `ovr weights ${role}`);
  for (let h = 160; h <= 200; h++) {
    const [lo, hi] = A.weightRange(h);
    ok(hi - lo >= 28 && lo > 0, `weights at ${h}`);
    for (let w = lo; w <= hi; w++) {
      const b = A.buildOf(h, w);
      ok(b >= 0.86 && b <= 1.22, `build ${h}/${w}`);
      for (const role of CBM.ROLES) { const s = A.startAttrs({ role, foot: 'R', h, w }); if (!s.every((v) => v >= 1 && v <= 60)) ok(false, `start ${role} ${h}/${w}: ${s}`); }
    }
  }
  for (const id of S.presetIds()) {
    const d = S.presetDraft(id);
    eq(sum(d.pts), 60, `preset ${id} points`);
    ok(A.checkPoints(d).ok, `preset ${id} legal ${JSON.stringify(A.checkPoints(d))}`);
    ok(!!TXT.TEXT_CAREER[`career.preset.${id}`], `preset text ${id}`);
    d.name = '가온'; d.nameEn = 'GAON';
    ok(S.checkDraft(d).ok, `preset draft ${id} ${JSON.stringify(S.checkDraft(d))}`);
    const o = A.ovrOf(A.draftAttrs(d), d.role);
    ok(o >= 38 && o <= 52, `preset ${id} ovr ${o}`);
  }
  eq(A.startAttrs({ role: 'FW', foot: 'R', h: 178, w: 70 })[A.attrIndex('shotPower')], 36, 'FW shot power 36');
  eq(A.startAttrs({ role: 'GK', foot: 'R', h: 192, w: 83 })[A.attrIndex('keeper')], 44, 'GK 192 cm keeper 44');
  eq(A.footMul(60), 1, 'foot 60 = 1'); ok(Math.abs(A.footMul(24) - 0.82) < 1e-9, 'foot 24');
  for (let k = 0; k < 60; k++) { const d = S.randomDraft(k); ok(S.checkDraft(d).ok, `random draft ${k} ${JSON.stringify(S.checkDraft(d))}`); eq(sum(d.pts), 60, `random draft ${k} points`); eq(d, S.randomDraft(k), `random draft ${k} repeat`); }
  const bad = S.presetDraft('striker'); bad.name = '가온'; bad.nameEn = 'GAON'; bad.pts[0] = 16;
  ok(!S.checkDraft(bad).ok, 'over the per-attribute limit is refused');
  eq(NA.NATIONS.length, 51, 'nations'); eq(new Set(NA.NATIONS.map((n) => n.id)).size, 51, 'nation ids'); ok(NA.NATIONS.every((n) => NA.CONTINENTS.some((c) => c.id === n.conf)), 'continents');
  eq(L.CLUBS.length, sum(L.LEAGUES.map((l) => CB.tiers[l.tier].n + 1)), 'clubs'); ok(L.CLUBS.every((c) => L.getClub(c.rival) && L.getClub(c.rival).league === c.league && L.getClub(c.rival).rival === c.id), 'rivals are mutual');
});

section('growth numbers: need, caps, points, gauges', () => {
  eq([1, 10, 20, 30, 40, 50, 59].map(GR.need), [53, 122, 203, 288, 377, 470, 557], 'need');
  let t = 0; let ap = 0;
  for (let l = 1; l < 60; l++) { t += GR.need(l); ap += GR.apFor(l + 1); }
  eq([t, ap], [17334, 272], 'totals'); eq([1, 20, 40, 55, 60].map(GR.attrCap), [61, 74, 88, 99, 99], 'attribute caps');
  eq([59, 60, 79, 80].map(GR.gaugeNeed), [100, 150, 150, 220], 'gauge needs');
});

section('names: checks, romanisation, back names', () => {
  const code = (x) => N ? NM.checkName(x).code : null;
  eq(['', '한결', 'A', 'Kim한', '가나다라마바사아자', '도담', '뷁', 'John Kim', 'J.Kim', '씨발놈', '이순신', '  한결  ', '노예림', '홍어진'].map(code), ['empty', null, 'short', 'mixed', 'long', null, 'chars', null, 'chars', 'word', 'hero', null, null, null], 'checkName codes');
  eq(['한결', '김한결', '남궁솔', '박서준', '솔'].map((x) => NM.backName(x)), ['HANGYEOL', 'HANGYEOL', 'NAMGOONG', 'SEOJUN', 'SOL'], 'back names');
  eq(['김아침햇살', '하늘별빛바다', '김 하늘별빛', '박하늘빛', '김솔'].map((x) => NM.backName(x)), ['KIMACHIM', 'HANEUL', 'KIM', 'HANEULBIT', 'KIMSOL'], 'long back names end at a syllable, KIM stays KIM');
  eq(['김한결', '이서연', '박도윤', '남궁솔', 'Kevin'].map((x) => NM.familyBack(x)), ['KIM', 'LEE', 'PARK', 'NAMGOONG', ''], 'family name on the shirt');
  for (const x of ['민재', '강인', '이서연', '한지민']) { const a = NM.checkName(x); const b = NM.checkBackName(NM.backName(x)); ok(a.ok && b.ok, `an ordinary name passes: ${x} ${a.code} ${b.code}`); }
  eq(['HANGYEOL', 'han', 'ABCDEFGHIJK', 'A1'].map((x) => NM.checkBackName(x).code), [null, null, 'backLong', 'back'], 'checkBackName');
  for (const h of D.listHeroes()) { const c = NM.checkName(h.name); ok(!c.ok && !c.soft, `hero name ${h.name}`); }
  eq([['한결', '을'], ['가온', '이'], ['서우', '과'], ['번개', '으로'], ['한별', '으로'], ['KEVIN', '은'], ['LEO', '을'], ['리그', '으로'], ['King', '을'], ['Jack', '은'], ['Bob', '과'], ['Kang', '으로'], ['Mark', '을']].map(([w, j]) => N.josa(w, j)), ['을', '이', '와', '로', '로', '은', '를', '로', '을', '은', '과', '으로', '를'], 'particles');
  eq([N.fill('{name|을} 데려왔다', { name: 'Jack' }), N.fill('{name|은} 등 번호', { name: 'King' }), N.fill('{name|과} 함께', { name: '한결' }), N.fill('{name}, 골을 넣다', { name: 'Leo' }), N.fill('{city|으로}', { city: '노원' }), N.fill('{city|으로}', { city: '신림동' }), N.fill('{city|으로}', { city: '대구' })],
    ['Jack 선수를 데려왔다', 'King 선수는 등 번호', '한결과 함께', 'Leo, 골을 넣다', '노원으로', '신림동으로', '대구로'], 'particles after Roman names go to the word behind them');
});

section('table order: points, difference, goals, head to head, lot', () => {
  const rows = [[2, 0, 1, 5, 3], [2, 0, 1, 5, 3], [1, 0, 2, 3, 5], [1, 0, 2, 2, 4]];
  const games = [[0, 1, 0, 1], [0, 2, 3, 1], [0, 3, 2, 1], [1, 2, 2, 1], [3, 1, 2, 2]];
  eq(TB.rankTable(['a', 'b', 'c', 'd'], rows, games, 'k').map((x) => x.club), ['b', 'a', 'c', 'd'], 'head to head breaks the tie');
  eq(TB.rankTable(['a', 'b'], [[1, 0, 0, 1, 0], [1, 0, 0, 1, 0]], [], 'k').map((x) => x.club), TB.rankTable(['a', 'b'], [[1, 0, 0, 1, 0], [1, 0, 0, 1, 0]], [], 'k').map((x) => x.club), 'lot is stable');
});

section('rating and contribution by role; seconds are normalised', () => {
  const rec = { goals: 2, assists: 0, shots: 3, passes: 8, steals: 1, knockdowns: 1, saves: 0, clashWins: 0, perfectDodges: 0 };
  eq(RT.ratingOf('FW', RT.countsOf(rec, 1, 60), 'W'), 8.21, 'FW 60 s');   // 5.5 + 2 + 0.25 + 0.15 + 0.16 − 0.15 + 0.3
  const twice = Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, v * 2]));
  eq(RT.ratingOf('FW', RT.countsOf(twice, 2, 120), 'W'), 8.21, 'FW 120 s, twice the counts');
  eq(RT.contribOf('GK', { sv: 2, conc: 1 }), 15, 'GK contribution'); eq(RT.contribOf('DF', { st: 1, kd: 1, conc: 0 }), 20, 'DF contribution');
  eq(RT.ratingOf('GK', RT.countsOf({}, 9, 60), 'L'), 4, 'floor');
  eq([60, 90, 120].map((h) => MI.missionInfo('M01', 'GK', h).n), [1, 2, 2], 'mission counts follow the half length');
  // 단계 보정: 단계를 주면 그 줄이 들어가고, 적지 않은 단계는 그대로다 (여섯 리그는 모두 줄이 있어 없는 단계 9 로 본다)
  const c = RT.countsOf({ ...rec, goals: 1 }, 1, 60);         // 어느 포지션도 위 끝(10)에 닿지 않는 기록
  for (const role of CBM.ROLES) for (const tier of [0, 1]) {
    const [base, mul] = CB.rate.tune[tier][role];
    near(RT.ratingOf(role, c, 'W', tier), Math.min(CB.rate.max, Math.max(CB.rate.min, RT.ratingOf(role, c, 'W') + base)), 0.011, `${role} rating shift in tier ${tier}`);
    near(RT.contribOf(role, c, tier), Math.min(CB.rate.contribMax, RT.contribOf(role, c) * mul), 0.2, `${role} contribution factor in tier ${tier}`);
  }
  eq([RT.ratingOf('FW', c, 'W', 9), RT.contribOf('FW', c, 9)], [RT.ratingOf('FW', c, 'W'), RT.contribOf('FW', c)], 'a tier without a row is left alone');
});

const POS = ['striker', 'passer', 'stopper', 'keeper'];
await later('create to the first regional match: 3 seeds x 4 roles, saved and loaded in the middle', async () => {
  for (const seed of ['alpha', 'beta', 'gamma']) for (const id of POS) {
    const tag = `${seed}/${id}`;
    const run = async (saveAt) => {
      const d = S.presetDraft(id); d.name = '가온'; d.nameEn = 'GAON';
      let s = S.createCareer(d, seed);
      ok(S.validateCareer(s).ok, `${tag} new document ${S.validateCareer(s).errors}`);
      s = T.joinClub(s, 'kr6_guwol').state;
      const r = R.hashRng('bot', seed, id);
      const load2 = (x) => { const m = S.migrate(JSON.parse(JSON.stringify(x))); ok(m.ok, `${tag} migrate ${m.code} ${m.errors}`); return m.doc; };
      if (saveAt !== null) { s = await playSeason(s, 'good', r, { stop: saveAt }); s = load2(s); }
      s = await playSeason(s, 'good', r);
      ok(!!s.season.end, `${tag} season closed`);
      if (saveAt !== null) s = load2(s);
      const first = s;
      const e = s.season.end;
      const pick = T.acceptOffer(s, e.pick);
      s = pick.state;
      ok(S.validateCareer(s).ok, `${tag} after signing ${S.validateCareer(s).errors}`);
      if (saveAt !== null) s = load2(s);
      const k = M.kickoff(s);
      const res = M.applySummary(k.state, playBot(k.intent, M.preview(s), 'good', r), k.intent.context.career);
      ok(res.ok && res.report.round === 0 && res.state.season.n === 2 && res.state.season.round === 1, `${tag} second season first match`);
      return { s: res.state, first, pick, res };
    };
    const a = await run(null);
    const b = await run(3);
    const c = await run(null);
    eq(a.s, b.s, `${tag} same document after save and load`); eq(a.s, c.s, `${tag} same document twice`);
    const F = a.first;
    const rounds = SE.roundCount(F); eq(F.season.my.raw.m, rounds, `${tag} a match every round`); eq(F.season.results.length, rounds, `${tag} results`);
    for (const lid of Object.keys(F.leagues)) {
      const rows = F.season.tables[lid], n = rows.length;
      ok(rows.every((x) => x[0] + x[1] + x[2] === n - 1), `${tag} ${lid} everybody played ${n - 1}`); eq(sum(rows.map((x) => x[3])), sum(rows.map((x) => x[4])), `${tag} ${lid} goals for = against`);
      eq(F.season.scores[lid].length, n * (n - 1), `${tag} ${lid} scores`);
    }
    const mine = SE.standings(F).find((x) => x.club === 'kr6_guwol');
    eq([mine.w, mine.d, mine.l], ['W', 'D', 'L'].map((x) => F.season.results.filter((q) => q[0] === x).length), `${tag} table row = my results`);
    ok(F.season.end.offers.length >= 1 && F.season.end.offers.length <= 5 && F.season.end.offers[F.season.end.pick], `${tag} offers`);
    ok(a.pick.article.fmt === ['N0', 'N1', 'N2'][Math.min(2, a.s.club.tier)], `${tag} article format`);
    const art = N.renderArticle(a.pick.article);
    ok(!/[{}|]|undefined|NaN/.test(art.head + art.body + art.paper) && art.head.length > 5, `${tag} article text ${art.head} / ${art.body}`);
    const size = Buffer.byteLength(JSON.stringify(a.s));
    ok(size < 40000, `${tag} document ${size} bytes`);
    if (SHOW) console.log(`     ${tag}: ${F.season.results.join(' ')} rank ${F.season.end.rank} rep ${F.season.end.rep} lv ${F.me.lv} coin ${F.wallet.coin} pop ${F.me.pop} -> ${a.pick.sign.kind} ${a.s.club.id} (${size} B)\n       [${art.paper}] ${art.head} | ${art.body}`);
  }
});

await later('the real store: written mid-season, read back by a fresh page, key order turned round, same season end', async () => {
  const { openStore } = await load('src/core/store.js');
  const turn = (v) => (Array.isArray(v) ? v.map(turn) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, turn(x)])) : v);
  const bare = (d) => { const o = cp(d); for (const k of ['rev', 'updatedAt', 'sum']) delete o[k]; const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v); return sort(o); };
  const m = new Map();
  const storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i], get length() { return m.size; } };
  const page = async () => { const x = await openStore({ claude: null, storage, now: () => 1e12 }); await x.read('profile'); return x; };
  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  const s0 = T.joinClub(S.createCareer(d, 'store'), 'kr6_guwol').state;
  const whole = await playSeason(s0, 'normal', R.hashRng('store'));
  const r = R.hashRng('store');
  let s = await playSeason(s0, 'normal', r, { stop: 4 });
  const a = await page();
  await a.read('career.1');
  const w = await a.write('career.1', s); await a.idle();
  ok(w.ok, `write ${w.err}`);
  const b = await page();
  const got = await b.read('career.1');
  ok(got.ok && !!got.doc, `read ${got.err}`);
  eq([b.slots()[1].name, b.slots()[1].club, b.slots()[1].round], ['가온', 'kr6_guwol', 4], 'slot summary');
  const mig = S.migrate(turn(got.doc));
  ok(mig.ok, `migrate ${mig.code} ${mig.errors}`);
  s = await playSeason(mig.doc, 'normal', r);
  eq(bare(s), bare(whole), 'same season end');
});

await later('match intent: shape, JSON round trip, seeds change with each kickoff', async () => {
  const d = S.presetDraft('winger'); d.name = '하람'; d.nameEn = 'HARAM';
  let s = T.joinClub(S.createCareer(d, 5), 'kr6_yeonsan').state;
  const k = M.kickoff(s);
  const c = k.intent.config;
  eq(JSON.parse(JSON.stringify(k.intent)), k.intent, 'intent is plain JSON');
  eq([c.home.lineup.length, c.away.lineup.length, c.mode, c.halfSeconds, c.pitch, c.options.golden], [5, 5, 'career', 60, 'dirt', false], 'config');
  eq(c.home.lineup.map((p) => p.role), ['GK', 'DF', 'MF', 'FW', 'FW'], 'roles'); eq(c.home.lineup[3].id, 'me', 'my slot');
  ok(c.home.lineup.concat(c.away.lineup).every((p) => p.name && p.nameEn && p.no >= 1 && p.no <= 99 && Object.values(p.stats).every((v) => v >= 1 && v <= 10) && Object.keys(p.ext).length === 13), 'definitions');
  for (const cl of L.CLUBS) for (const boost of [-3, 0, 3]) { const v = PD.validateLineup(G.squadOf(s, cl.id, boost)); ok(v.ok, `definitions of ${cl.id} pass playerdef.js ${v.errors.slice(0, 2)}`); }
  for (const side of [c.home, c.away]) { const v = PD.validateLineup(side.lineup); ok(v.ok, `the match line-up passes playerdef.js ${v.errors.slice(0, 2)}`); }
  eq(new Set(c.home.lineup.map((p) => p.no)).size, 5, 'numbers are unique'); eq(new Set(c.home.lineup.map((p) => p.name)).size, 5, 'names are unique');
  const k2 = M.kickoff(k.state);
  ok(k2.intent.config.seed !== c.seed && k.state.season.tries === 1 && k2.state.season.tries === 2, 'tries change the seed'); eq(s.season.tries, 0, 'input state untouched');
  const sm = playBot(k.intent, M.preview(s), 'normal', R.hashRng('x'));
  const before = JSON.stringify(k.state);
  const one = M.applySummary(k.state, sm, k.intent.context.career);
  eq(JSON.stringify(k.state), before, 'applySummary leaves its input alone');
  ok(!M.applySummary(one.state, sm, k.intent.context.career).ok, 'the same match cannot be entered twice');
  ok(!M.applySummary({ ...k.state, seed: 1 }, sm, k.intent.context.career).ok, 'a match of another save is refused');
  const with14 = cp(sm); with14.goals = [{ tick: 900, half: 1, team: 0, by: 3, assist: 2, kind: 'normal', foot: 'R' }]; with14.players[3].rec.spWins = 1;
  const w = M.applySummary(k.state, with14, k.intent.context.career);
  eq([one.report.goals, w.report.goals.length], [null, 1], 'goals[] is optional'); ok(w.state.me.pop > one.state.me.pop, 'spWins adds popularity');
  // 경기 뒤의 글은 뛴 길이로 고른다: 긴 경기에서는 미션의 횟수와 말이 다르다
  for (const [mul, half] of [[1, 60], [1.5, 90]]) { const z = M.kickoff(M.setOption(s, 'lengthMul', mul)), C = z.intent.context.career; eq([M.applySummary(z.state, sm, C).report.half, M.applyForfeit(z.state, C).report.half, C.half], [half, half, half], `length ${mul}: the report knows how long the match was`); }
  const holes = cp(sm); for (const p of holes.players) p.rec = {};
  ok(M.applySummary(k.state, holes, k.intent.context.career).ok, 'empty records do not break anything');
  const f = M.applyForfeit(k.state, k.intent.context.career);
  eq([f.state.season.results[0], f.report.xp.gain, f.report.coin.total, f.state.season.round, f.state.wallet.coin], ['L0-3', 0, 0, 1, 0], 'forfeit is a 0:3 loss without rewards');
  let q = f.state;
  for (let i = 0; i < 2; i++) { const z = M.kickoff(q); const y = M.applyForfeit(z.state, z.intent.context.career); q = y.state; eq(y.report.notes.some((n) => n.key === 'career.note.easier'), i === 0, `forfeit ${i + 2}: two losses in a row bring the advice, not the next one at once`); }
  s = M.setOption(M.setOption(s, 'difficulty', 1), 'lengthMul', 0.75);
  const h = M.kickoff(s).intent.config;
  eq([h.difficulty[0], h.halfSeconds], ['normal', 50], 'options'); eq(h.away.lineup.map((p) => p.name), c.away.lineup.map((p) => p.name), 'difficulty keeps the same people');
  eq(M.setOption(s, 'difficulty', 9), s, 'unknown option values are ignored');
  // 미션 값: 쉬움 · 보통 · 도전이 저마다 다른 코인이고, 고른 미션의 값이 그대로 들어온다
  const pv = M.preview(k.state).missions;
  eq(pv.map((m) => m.level), [1, 2, 3], 'easy, middle, challenge'); eq(pv.map((m) => m.hard), [false, false, true], 'the last one is the challenge');
  eq(pv.map((m) => m.reward.coin), CB.pay.mission.map((v) => Math.round(v * CB.tiers[0].W)), 'the harder the better paid'); ok(pv.every((m) => m.reward.xp > 0), 'every mission has a reward');
  const line = (id) => DM.MATCH_MISSIONS.find((m) => m.id === id);
  const paid = (pick) => {
    const z = M.kickoff(M.setMission(T.joinClub(S.createCareer({ ...d, pts: [...d.pts] }, 5), 'kr6_yeonsan').state, pick));
    const g = cp(playBot(z.intent, M.preview(z.state), 'normal', R.hashRng('pay'))); g.score = [3, 0];
    const G0 = MI.goalOf(line(z.intent.context.career.mission), 'FW', 60); g.mis = Object.fromEntries(CN.KEYS.map((key) => [key, 0])); g.mis['t.g'] = 3; for (const [key, v] of G0.need) g.mis[key.split('+')[0]] = v;
    const y = M.applySummary(z.state, g, z.intent.context.career).report;
    return [y.mission.done, (y.coin.parts.find((x) => x[0] === 'mission') || [])[1]];
  };
  eq([0, 1, 2].map(paid), pv.map((m) => [true, m.reward.coin]), 'the coins on the card are the coins that come in');
});

section('missions: the match shows the coins of the card, also at a club that pays more than its league; it knows who the ace is', () => {
  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  for (const wage of [CB.tiers[0].W, CB.tiers[0].W + 5, 50]) for (const pick of [0, 1, 2]) {
    const s = M.setMission(T.joinClub(S.createCareer(d, `pay.${wage}`), 'kr6_yeonsan').state, pick);
    s.club.wage = wage;
    const p = M.preview(s), k = M.kickoff(s), C = k.intent.context.career, g = cp(playBot(k.intent, p, 'normal', R.hashRng('pay2'))), role = s.me.role;
    const goal = MI.goalOf(DM.MATCH_MISSIONS.find((m) => m.id === C.mission), role, 60); g.score = [3, 0]; g.mis = Object.fromEntries(CN.KEYS.map((key) => [key, 0])); g.mis['t.g'] = 3; for (const [key, v] of goal.need) g.mis[key.split('+')[0]] = v;
    const got = (M.applySummary(k.state, g, C).report.coin.parts.find((x) => x[0] === 'mission') || [])[1];
    eq([C.pay, got], [p.missions[pick].reward.coin, p.missions[pick].reward.coin], `wage ${wage}, mission ${pick + 1}: match notice, payment and card`);
    eq([C.aceWho, C.ace], [{ no: p.squads[1][p.ace].no, name: p.squads[1][p.ace].name }, 5 + p.ace], 'the ace: his number and name on the card and in the match');
    ok(k.intent.config.away.lineup[p.ace].name === C.aceWho.name && C.aceWho.name.length > 1, 'the man on the pitch is the man on the card');
  }
  const star = DM.MATCH_MISSIONS.filter((m) => !m.old && CBM.ROLES.some((r) => m.at[r] && MI.missionInfo(m.id, r, 60).star)).map((m) => m.id);
  eq(star, DM.MATCH_MISSIONS.filter((m) => !m.old && TEXTS[`career.mission.${m.txt || m.id}`].includes('에이스')).map((m) => m.id), 'every mission that says ace is marked, no other');
});

section('missions: a chain of passes. the running number falls to nothing when the ball is lost, the best one stays for the verdict', () => {
  const c = CN.newCounter({ slot: 3, half: 60, star: 8 }), me = { hasBall: false, rec: { shots: 0, passes: 0 } }; let tick = 0;
  const feed = (...events) => CN.feed(c, { core: {}, tick: ++tick, period: 1, phase: 'play', clock: { ticks: tick, limit: 3600 }, score: [0, 0], events, ball: { shot: null }, players: Array.from({ length: 10 }, () => me), teams: [0, 1].map(() => ({ stats: { shots: 0, onTarget: 0, possessionTicks: 0 } })) });
  const pass = (by, to) => feed({ type: 'passDone', by, to, kind: 'ground' }, { type: 'possession', team: 0, player: to, how: 'trap' });
  const see = () => [CN.liveOf(c, 't.run'), CN.countsAt(c)['t.run'], CN.liveOf(c, 'p.run'), CN.countsAt(c)['p.run']];
  pass(3, 2); pass(2, 3); pass(3, 4); eq(see(), [3, 3, 2, 2], 'three passes, two of them mine');
  feed({ type: 'possession', team: 1, player: 7, how: 'intercept' }); eq(see(), [0, 3, 0, 2], 'the ball is lost: from nothing again, the best stays');
  pass(1, 2); eq(see(), [1, 3, 0, 2], 'a new chain'); eq(CN.liveOf(c, 'st'), null, 'other counts have no running number');
  // 뺏은 공을 동료에게: 뺏은 뒤 공을 잃지 않고 내 패스가 이어져야 한다
  const out = () => CN.countsAt(c)['st.out'];
  feed({ type: 'steal', by: 3, from: 8, how: 'poke', x: 0 }, { type: 'possession', team: 0, player: 3, how: 'steal' }); eq(out(), 0, 'a ball won is not yet a pass'); pass(3, 2); pass(2, 3); pass(3, 2); eq(out(), 1, 'won and passed on: once per ball won');
  feed({ type: 'steal', by: 3, from: 8, how: 'poke', x: 0 }, { type: 'possession', team: 0, player: 3, how: 'steal' }); feed({ type: 'possession', team: 1, player: 8, how: 'steal' }); feed({ type: 'possession', team: 0, player: 3, how: 'loose' }); pass(3, 2); eq(out(), 1, 'lost in between: it does not count');
  for (const role of CBM.ROLES) for (const m of DM.MATCH_MISSIONS.filter((x) => !x.old && x.at[role])) eq(MI.missionInfo(m.id, role, 60).run, m.need && m.need.length === 1 && /\.run$/.test(m.need[0][0]) ? m.need[0][0] : null, `${m.id} ${role}: the running number is shown for chains only`);
  eq(QU.specialLine({ id: 'S08', sum: 0, step: 0 }, 'FW', 60).run, 't.run', 'and for the special of the grandmothers');
});

await later('scout line: what is still missing for an offer (reputation, then popularity, then only the end of the season)', async () => {
  const { scoutLine } = await import('../../src/ui/career_view.js');
  const line = (ready, rep, pop) => scoutLine({ ready, rep, repNeed: 38, pop, popNeed: 4 });
  for (const [got, key] of [[line(false, 59, 9), 'goal'], [line(true, 37.9, 9), 'goal'], [line(true, 59, 3.7), 'fans'], [line(true, 38, 4), 'soon']]) eq(got, 'career.scout.' + key, 'scout line');
});

section('missions: the pool. enough different play for every position, every line has its words', () => {
  const live = DM.MATCH_MISSIONS.filter((m) => !m.old);
  eq(new Set(DM.MATCH_MISSIONS.map((m) => m.id)).size, DM.MATCH_MISSIONS.length, 'ids are unique');
  for (const role of CBM.ROLES) {
    const list = live.filter((m) => m.at[role]);
    ok(list.length >= (role === 'GK' ? 14 : 24), `${role}: ${list.length} missions`); if (role !== 'GK') for (const lv of [1, 2, 3]) ok(list.filter((m) => m.at[role][0] === lv && MI.isMine(m)).length >= 5, `${role} level ${lv}: things to do with my own player`); ok(new Set(list.map((m) => m.kind)).size >= 7, `${role}: kinds of play`);
    for (const lv of [1, 2, 3]) ok(list.filter((m) => m.at[role][0] === lv).length >= 5, `${role} level ${lv}: enough for a window of four rounds`);
    // 서로 다른 놀이인가: 묻는 칸이 다르다. 같은 칸을 묻는 두 줄은 수준이 다른 것 하나까지만
    const asks = {}; for (const m of list) { const g = MI.goalOf(m, role, 60); const key = JSON.stringify([g.need.map((x) => x[0]), g.most && g.most[0], g.win, g.gap > 0]); (asks[key] = asks[key] || []).push(m.id); }
    ok(Object.keys(asks).length >= (role === 'GK' ? 14 : 20) && CBM.CB.tiers.slice(0, 6).every((_, tier) => Object.values(asks).every((v) => v.filter((id) => !MI.skipped(id, role, tier)).length <= 2)), `${role}: ${Object.keys(asks).length} different asks, ${JSON.stringify(Object.values(asks).filter((v) => v.length > 1))}`);      // 어느 리그에서도 셋이 함께 나오지 않는다 (from 과 MISSION_SKIP 으로 리그마다 나오는 줄이 다르다)
  }
  for (const m of DM.MATCH_MISSIONS) for (const role of CBM.ROLES) for (const half of [60, 90, 120]) {
    const x = MI.missionInfo(m.id, role, half); if (!x) continue;
    const g = MI.goalOf(m, role, half);
    ok(Number.isInteger(x.n) && x.n > 0 && [x.key, x.short, x.how].every((k) => k === null || typeof TEXTS[k] === 'string'), `${role} ${m.id}: ${x.key} ${x.n}`);
    ok([...g.need.map((v) => v[0]), ...(g.most ? [g.most[0]] : [])].every((k) => k.split('+').every((v) => CN.KEYS.includes(v))), `${role} ${m.id}: everything it asks for is counted`);
    if (!m.old) { ok(!TEXTS[x.key].includes('{n}') || x.n >= 1, `${m.id} text`); ok(TEXTS[x.key].length <= 34 && TEXTS[x.short].length <= 12, `${m.id}: short words "${TEXTS[x.key]}" / "${TEXTS[x.short]}"`); }
  }
});

section('missions: longer matches. never fewer than in a normal match, a clean sheet becomes "one goal at most", every line has its words', () => {
  const at = (id, role, half) => MI.goalOf(DM.MATCH_MISSIONS.find((m) => m.id === id), role, half), rows = (id, role) => [60, 90, 120].map((h) => at(id, role, h));
  eq(rows('N34', 'FW').map((g) => g.n), [3, 4, 5], 'team goals'); eq(['N45', 'N56'].map((id) => rows(id, 'GK').map((g) => g.most[1])), [[2, 4, 5], [1, 3, 4]], 'shots of the other team: loose balls are shot again, so a long match allows one more');
  eq(rows('N42', 'FW').map((g) => g.most[1]), [0, 1, 1], 'goals against'); eq(rows('N44', 'FW').map((g) => [g.need[0][1], g.most[1]]), [[2, 1], [2, 1], [2, 1]], 'two goals and one against at most');
  for (const m of DM.MATCH_MISSIONS.filter((x) => !x.old)) for (const role of CBM.ROLES) {
    if (!m.at[role]) continue;
    const g = [45, 60, 90, 120].map((h) => MI.goalOf(m, role, h)), size = (x) => x.need.reduce((a, v) => a + v[1], 0) + (x.most ? x.most[1] : 0);
    eq(g[0], g[1], `${m.id} ${role}: a short match asks for the same as a normal one`); ok(size(g[2]) >= size(g[1]) && size(g[3]) >= size(g[2]), `${m.id} ${role}: ${g.map(size)}`);
    ok((MI.missionInfo(m.id, role, 90).key !== MI.missionInfo(m.id, role, 60).key) === Boolean(m.wide), `${m.id} ${role}: other words only when it is another task`);
  }
  for (const m of SP.SPECIALS) for (const role of CBM.ROLES) for (const half of [45, 60, 90, 120]) {
    const x = QU.specialLine({ id: m.id, sum: 0, step: 0 }, role, half); if (!x) continue;
    ok(typeof TEXTS[x.goal] === 'string' && typeof TEXTS[x.short] === 'string' && x.n >= 1 && (!TEXTS[x.goal].includes('{n}') || x.n > 0), `${m.id} ${role} ${half}: ${x.goal}`);
  }
  const home = SP.SPECIALS.find((x) => x.id === 'S07'); eq(home.when, 'last', 'the last whistle: the last round');
  ok(!/정든|이 운동장|여기서/.test(['t', 'story', 'win'].map((k) => TEXTS[`career.special.S07.${k}`]).join(' ')), 'its story also fits a match away from home');
  ok(!DM.MATCH_MISSIONS.some((m) => m.id === 'N39'), 'no mission that fulfils itself when nothing happens (answer a goal in 30 seconds)');
});

/** 봇의 커리어를 라운드마다 들여다본다: [{ clock, round, season, match, on, role, tier, res }] */
async function follow(role, seed, seasons, { swap = false, from = null } = {}) {
  const PRE = { FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' }, out = [];
  const d = S.presetDraft(PRE[role]); d.name = '가온'; d.nameEn = 'GAON';
  let s = from || T.joinClub(S.createCareer(d, seed), L.clubsOf('kr_l6')[R.hash(seed) % 8]).state;
  const r = R.hashRng('follow', seed, role);
  for (let y = 0; y < seasons; y++) {
    while (!SE.seasonOver(s)) {
      if (swap && R.rand(r) < 0.5) { const w = QU.swapMission(s, Math.floor(R.rand(r) * 3)); if (w.ok) s = w.state; }
      const k = M.kickoff(s), cup = Boolean(k.intent.context.career.cup), kept = JSON.stringify([s.season.missions, s.quest.on, s.quest.past, QU.clockOf(s)]);
      if (!cup) out.push({ clock: QU.clockOf(s), round: s.season.round, season: s.season.n, match: s.season.missions.match.slice(), off: cp(s.quest.off), swap: s.season.missions.swap, on: cp(s.quest.on), tier: s.club.tier });
      const x = M.applySummary(k.state, playBot(k.intent, M.preview(s), 'normal', r), k.intent.context.career);
      s = x.state;
      if (cup) { if (JSON.stringify([s.season.missions, s.quest.on, s.quest.past, QU.clockOf(s)]) !== kept) throw new Error('a cup day moved the missions of the league'); } else out[out.length - 1].special = x.report.special;      // 컵의 날에는 리그의 셋과 스페셜이 그대로 기다린다
    }
    s = T.acceptOffer(s, s.season.end.pick).state;
  }
  return { rows: out, state: s };
}

await later('missions: 200 careers over four seasons. nothing comes back too soon, neighbours differ in kind, specials now and then', async () => {
  const D0 = { same: 0, rounds: 0, four: 0, starts: 0, busy: 0, kinds: 0, slots: 0, early: 0, gaps: {}, firsts: {}, seen: {} };
  const all = { rep: 0, level: 0, three: 0, kind: 0, team: 0, swapBack: 0, row: 0, late: 0, dup: 0 };
  for (let c = 0; c < 200; c++) {
    const role = CBM.ROLES[c % 4], { rows } = await follow(role, `m200.${c}`, 4, { swap: c % 2 === 1 });
    let end = -9, start = null;
    rows.forEach((x, i) => {
      D0.rounds += 1;
      const back = (w) => x.match.some((id) => rows.slice(Math.max(0, i - w), i).some((y) => y.match.includes(id)));
      if (back(3)) all.rep += 1; if (!back(4)) D0.four += 1;
      if (new Set(x.match).size !== 3 || !MI.okMissions(x.match, role)) all.dup += 1;
      if (process.env.HK_MIS && ((x.swap === null && new Set(x.match.map(MI.kindOf)).size !== 3) || x.off.some(([id, k]) => k < x.clock && x.clock - k <= 3 && x.match.includes(id)))) console.log(role, c, x.clock, x.match.join(), x.swap, JSON.stringify(x.off), JSON.stringify(rows.slice(Math.max(0, i - 4), i).map((y) => y.match)));
      if (x.match.map((id) => MI.levelOf(id, role)).join() !== '1,2,3') all.level += 1;
      const kinds = x.match.map(MI.kindOf); if (x.swap === null && new Set(kinds).size !== 3) all.three += 1;
      if (role !== 'GK' && x.match.filter((id) => !MI.isMine(DM.MATCH_MISSIONS.find((m) => m.id === id))).length > 1) all.team += 1;
      if (i) { const was = rows[i - 1].match.map(MI.kindOf); kinds.forEach((k, j) => { D0.slots += 1; if (k === was[j]) D0.kinds += 1; }); }
      // 바꿔서 버린 것은 세 라운드 안에 돌아오지 않는다
      if (x.off.some(([id, k]) => k < x.clock && x.clock - k <= 3 && x.match.includes(id))) all.swapBack += 1;
      if (x.on) {
        D0.busy += 1;
        const sp = SP.SPECIALS.find((m) => m.id === x.on.id), asks = MI.asksOf(sp.by ? { ...sp, ...sp.by[role] } : sp); if (x.match.some((id) => MI.missionAsks(id).some((k) => asks.includes(k)))) D0.same += 1;
        if (x.on.from === x.clock) { D0.starts += 1; D0.seen[x.on.id] = (D0.seen[x.on.id] || 0) + 1; const g = x.clock - end - 1; if (start !== null) D0.gaps[g] = (D0.gaps[g] || 0) + 1; else D0.firsts[x.clock] = (D0.firsts[x.clock] || 0) + 1; if (g < 2 && start !== null) all.row += 1; start = x.clock; }
        end = x.clock;
      }
    });
    if (!rows.slice(0, 4).some((x) => x.on)) all.late += 1;
  }
  // 한 자리를 라운드마다 바꾸는 사람에게도 창 안의 것과 버린 것이 돌아오지 않는다 (한 수준에 여덟: 지난 셋 + 버린 셋 + 지금 하나 다음에도 하나가 남는다)
  let stale = 0;
  for (const role of CBM.ROLES) for (const slot of [0, 1, 2]) for (let seed = 0; seed < 20; seed++) {
    const past = [], off = [];
    for (let round = 0; round < 40; round++) {
      const q = { seed, season: 1, round, role, past: past.slice(-4), off: off.map(([id, k]) => [id, round - k]) };
      const three = MI.offerMissions(q), next = MI.swapFor(three, slot, q), recent = [...past.slice(-3).flat(), ...off.filter(([, k]) => round - k <= 3).map((x) => x[0])];
      if (three.some((id) => recent.includes(id)) || !next || recent.includes(next) || three.includes(next)) stale += 1;
      off.push([three[slot], round]); past.push(three.map((id, i) => (i === slot ? next : id)));
    }
  }
  eq(stale, 0, 'swapping the same place every round never brings back a recent or a rejected mission (9600 rounds)');
  eq(all, { rep: 0, level: 0, three: 0, kind: 0, team: 0, swapBack: 0, row: 0, late: 0, dup: 0 }, 'repeats inside three rounds, wrong levels, two of a kind, two missions that only the team can fulfil, swapped ones back, specials without a rest, no special in the first four rounds, bad threes');
  ok(D0.four / D0.rounds > 0.97, `four rounds without a repeat in ${(100 * D0.four / D0.rounds).toFixed(1)}% of the rounds`);
  ok(D0.kinds / D0.slots < 0.02, `the same place keeps its kind of play in ${(100 * D0.kinds / D0.slots).toFixed(1)}%`);
  const share = D0.starts / D0.rounds, busy = D0.busy / D0.rounds;
  ok(busy >= 0.2 && busy <= 0.33, `a special in ${(100 * busy).toFixed(1)}% of the rounds, ${(100 * share).toFixed(1)}% start one`);
  ok(D0.same / D0.busy < 0.03, `an ordinary mission asks for the same as the special in ${(100 * D0.same / D0.busy).toFixed(1)}% of the special rounds`);
  const low = SP.SPECIALS.filter((m) => m.tier[0] === 0).map((m) => m.id); ok(low.length >= 16 && SP.SPECIALS.length - low.length >= 8, `${low.length} specials below the professional leagues`);
  ok(low.every((id) => D0.seen[id]), `every special comes up: ${low.filter((id) => !D0.seen[id])}`);
  console.log(`     ${D0.rounds} rounds: special in ${(100 * busy).toFixed(1)}%, a new one every ${(1 / share).toFixed(1)} rounds, first in round ${JSON.stringify(D0.firsts)}, rest between ${JSON.stringify(D0.gaps)}, no repeat for four rounds ${(100 * D0.four / D0.rounds).toFixed(1)}%, the same ask beside a special ${(100 * D0.same / D0.busy).toFixed(1)}%, the same kind in the same place ${(100 * D0.kinds / D0.slots).toFixed(1)}%`);
});

await later('missions: the same seed gives the same offer, closing the game changes nothing, one swap per round', async () => {
  for (const role of CBM.ROLES) {
    const a = await follow(role, 'same', 2), b = await follow(role, 'same', 2), c = await follow(role, 'other', 2);
    eq(a.rows, b.rows, `${role}: twice the same`); ok(JSON.stringify(a.rows.map((x) => x.match)) !== JSON.stringify(c.rows.map((x) => x.match)), `${role}: another career, other missions`);
  }
  const d = S.presetDraft('winger'); d.name = '하람'; d.nameEn = 'HARAM';
  let s = T.joinClub(S.createCareer(d, 'swap'), 'kr6_guwol').state;
  const reopen = (x) => S.migrate(cp(x)).doc;
  for (let i = 0; i < 3; i++) {
    const three = s.season.missions.match.slice();
    ok(M.preview(s).swap && M.preview(s).swapped === null && M.preview(s).pick === 0, 'the easy one is chosen, a swap is open');
    const x = QU.swapMission(s, i), y = QU.swapMission(reopen(s), i);
    ok(x.ok && x.state.season.missions.match[i] !== three[i] && MI.levelOf(x.state.season.missions.match[i], 'FW') === i + 1, `place ${i}: another one of the same level`);
    eq(x.state.season.missions, y.state.season.missions, 'the same after opening the game again'); eq(s.season.missions.match, three, 'the input stays');
    eq([QU.swapMission(x.state, (i + 1) % 3).code, QU.swapMission(reopen(x.state), i).code, M.preview(x.state).swap, x.state.season.missions.pick], ['done', 'done', false, i], 'only once per round, also after opening again; the new one is chosen');
    // 킥오프만 하고 끈 경기: 미션도 스페셜도 그대로다
    const k = M.kickoff(x.state); eq([k.state.season.missions, k.state.quest], [x.state.season.missions, x.state.quest], 'a kick-off without an end changes neither the missions nor the special');
    s = M.applyForfeit(k.state, k.intent.context.career).state;
    ok(s.season.missions.swap === null && !s.season.missions.match.includes(three[i]), 'a new round, a new swap');
  }
  eq([QU.swapMission(s, 3).code, QU.swapMission(s, -1).code, QU.swapMission(s, 1.5).code], ['none', 'none', 'none'], 'odd places are refused');
});

await later('special missions: prizes come in once, chains go on across a season and a transfer, a forfeit ends them', async () => {
  const start = (id, preset = 'striker', seed = 'sp') => { const d = S.presetDraft(preset); d.name = '가온'; d.nameEn = 'GAON'; const s = T.joinClub(S.createCareer(d, seed), 'kr6_guwol').state; s.quest.on = { id, from: QU.clockOf(s), step: 0, sum: 0 }; return s; };
  /** 한 경기: win 이 참이면 스페셜이 시킨 일을 하고, 아니면 아무것도 안 한다 */
  const play = (s, doIt, score = [2, 0], over = {}) => {
    const k = M.kickoff(s), on = k.intent.context.career.special, sm = playBot(k.intent, M.preview(s), 'normal', R.hashRng('sp', s.season.round));
    sm.score = score; sm.mis = Object.fromEntries(CN.KEYS.map((x) => [x, 0])); sm.mis['t.g'] = score[0]; sm.mis['o.g'] = score[1];
    const row = on && SP.SPECIALS.find((x) => x.id === on.id), m = row && { ...row, ...(row.by ? row.by[s.me.role] : {}), by: null };
    if (m && doIt && !m.sum) for (const [key, v] of MI.goalOf(m, s.me.role, 60).need) sm.mis[key.split('+')[0]] = v;
    Object.assign(sm.mis, over);
    return M.applySummary(k.state, sm, k.intent.context.career);
  };
  const W = CB.tiers[0].W;
  for (const m of SP.SPECIALS.filter((x) => x.tier[0] === 0)) for (const [role, preset] of [['FW', 'striker'], ['MF', 'passer'], ['DF', 'stopper'], ['GK', 'keeper']]) {
    if (m.by && !m.by[role]) continue;
    let s = start(m.id, preset); const was = cp(s), info = QU.specialInfo(s, 60), len = m.len || 1; let x, coin = 0;
    ok([...['who', 't', 'story', 'win'].map((k) => `${info.key}.${k}`), info.goal, info.short].every((k) => typeof TEXTS[k] === 'string'), `${m.id} ${role}: all its words ${info.goal}`);
    const sum = m.by && m.by[role] && m.by[role].sum;
    for (let i = 0; i < len; i++) { x = play(s, true, [3, 0], sum ? { [sum[0]]: Math.ceil(sum[1] / len) } : {}); s = x.state; coin += (x.report.coin.parts.find((p) => p[0] === 'special') || [0, 0])[1]; if (x.report.special.state === 'done') break; ok(x.report.special.state === 'step' && s.quest.on, `${m.id} ${role}: goes on`); }
    eq([x.report.special.state, s.quest.on === null || s.quest.on.id !== m.id, s.quest.tally[1]], ['done', true, 1], `${m.id} ${role}: done`);
    eq(coin, Math.round((m.prize.coin || 0) * W) + (sum ? 0 : (len - 1) * Math.round(CB.quest.step * W)), `${m.id} ${role}: coins`);
    ok(m.prize.pop === undefined || x.report.special.prize.pop === m.prize.pop && s.me.pop >= was.me.pop + m.prize.pop, `${m.id} ${role}: popularity`);
    if (len === 1) eq([x.report.pop.from, x.report.pop.to, x.report.pop.gain], [was.me.pop, s.me.pop, Math.round((s.me.pop - was.me.pop) * 100) / 100], `${m.id} ${role}: the popularity row holds the prize of the special too`);
    ok(m.prize.boots === undefined || (s.me.ownBoots.includes(m.prize.boots) && s.me.look.boots === m.prize.boots), `${m.id} ${role}: boots on`);
    eq(s.quest.coupons.length, m.prize.coupon ? 1 : 0, `${m.id} ${role}: coupon`);
    const art = s.news.map((a) => ({ a, r: N.renderArticle(a) })).filter((v) => v.a.kind === 'special'); ok(art.length === 1 && !/[{}|]|undefined|NaN/.test(art[0].r.head + art[0].r.body), `${m.id} ${role}: one article ${art[0] && art[0].r.head}`);
    ok(S.validateCareer(s).ok, `${m.id} ${role}: a good save after it`);
    if (len === 1) { const y = play(start(m.id, preset), false, [0, 3], { 'o.sh': 9, 'o.g.h1': 2 }); eq([y.report.special.state, y.report.special.coin, y.report.special.prize, y.state.quest.on === null, y.report.coin.parts.some((p) => p[0] === 'special')], ['fail', 0, null, true, false], `${m.id} ${role}: failing costs nothing`); }
  }
  // 이어지는 스페셜이 시즌 끝과 이적을 넘는다
  for (const [id, sumKey] of [['S17', null], ['S18', 'g']]) {
    let s = start(id, 'striker', 'chain'); s.quest.on = null; s.quest.next = 99;
    while (s.season.round < SE.roundCount(s) - 1) s = play(s, false, [3, 0]).state;
    s.quest.next = QU.clockOf(s);
    s.quest.on = { id, from: QU.clockOf(s), step: 0, sum: 0 };
    let x = play(s, true, [0, 1], sumKey ? { g: 1 } : {});                                 // 진 경기도 할 일을 했으면 센다
    ok(x.report.ended && x.report.special.state === 'step' && x.state.quest.on.id === id, `${id}: goes on over the end of the season, after a defeat`);
    s = S.migrate(cp(x.state)).doc; eq(s.quest, x.state.quest, `${id}: the save keeps it`);
    const away = s.season.end.offers.findIndex((o) => o.club !== s.club.id); ok(away >= 0, `${id}: there is an offer from another club`);
    const was = s.club.id; s = T.acceptOffer(s, away).state;
    ok(s.club.id !== was && s.quest.on && s.quest.on.id === id && s.season.round === 0, `${id}: still there at the new club`); eq(QU.specialInfo(s, 60).turn, 2, `${id}: the second match of the chain`);
    ok(M.preview(s).special.id === id && M.kickoff(s).intent.context.career.special.sum === (sumKey ? 1 : 0), `${id}: on the card before the match`);
    x = play(s, true, [1, 1], sumKey ? { g: 0 } : {}); ok(x.report.special.state === 'step', `${id}: second match`);
    x = play(x.state, true, [1, 0], sumKey ? { g: SP.SPECIALS.find((m) => m.id === id).by.FW.sum[1] - 1 } : {}); eq(x.report.special.state, 'done', `${id}: done in the third match, at the new club`);
  }
  { let x = play(start('S17'), true); x = play(x.state, false); eq([x.report.special.state, x.state.quest.on === null || x.state.quest.on.id !== 'S17'], ['fail', true], 'a chain breaks when one match fails'); }
  { const s = play(start('S17'), true).state, k = M.kickoff(s), f = M.applyForfeit(k.state, k.intent.context.career); eq([f.report.special.state, f.report.special.coin, f.state.quest.on === null || f.state.quest.on.id !== 'S17', f.report.coin.total], ['fail', 0, true, 0], 'giving up a match ends it without a prize'); }
  { const s = start('S07'); s.me.ownBoots.push(6); const x = play(s, true); eq([x.report.special.prize.boots, x.report.special.coin], [null, CB.quest.again * W], 'boots that are already mine become coins'); }
});

await later('the counter: real matches. it agrees with the summary, own goals are nobody\'s, a restart begins at zero, feeding twice changes nothing', async () => {
  const sim = await load('src/sim/index.js'), UT = await load('src/ui/tiers.js');
  let live = 0, apart = 0;                                  // 미션 줄의 '지금 이어진 수' 와 경기의 '연속 패스' 알림이 같은 수인가
  const run = (config, slot, opt = {}) => {
    const m = sim.createMatch(config), c = CN.newCounter({ slot, half: config.halfSeconds, star: 8 }), st = UT.newNoticeState(0); let guard = 0, blown = 0;                 // blown 내 필살기가 날린 상대: 미션의 '넘어뜨리기' 는 세지 않는다
    while (m.phase !== 'ended' && guard++ < 60000) {
      sim.step(m, []); CN.feed(c, m); if (opt.twice) CN.feed(c, m);
      for (const e of m.events) if (e.type === 'knockdown' && e.by === slot && e.victim > 4 && e.cause === 'special') blown += 1;
      for (const e of m.events) UT.noticeTier(e, m, st);
      if (m.phase === 'play') { live += 1; if (CN.liveOf(c, 't.run') !== (st.chain.team === 0 ? st.chain.n : 0)) apart += 1; }
    }
    return { m, n: CN.countsAt(c), sum: sim.summarize(m), blown };
  };
  const HERO = D.listHeroes().map((h) => h.id), pick = (k) => HERO.slice(k * 5 % (HERO.length - 5)).slice(0, 5);
  let own = 0, goals = 0;
  for (let i = 0; i < 6; i++) {
    const side = (k) => ({ id: `t${k}`, name: `t${k}`, short: `t${k}`, colors: { primary: '#ff0000', secondary: '#ffffff', accent: '#ffffff' }, lineup: pick(k), captain: null });
    const config = { home: side(i), away: side(i + 3), pitch: 'dirt', halfSeconds: 60, difficulty: ['normal', 'normal'], seed: 900 + i, humans: [], mode: 'quick', options: { golden: i % 2 === 1 } };
    const slot = 1 + (i % 4), a = run(config, slot), b = run(config, slot, { twice: true });
    eq(a.n, b.n, `match ${i}: the same match, the same counts, and a tick counts once`);
    const rec = a.sum.players[slot].rec, mine = a.sum.goals ? a.sum.goals.filter((g) => g.by === slot && g.team === 0 && !g.own) : null;
    eq([a.n['t.g'], a.n['o.g'], a.n.st, a.n.kd, a.n['p.try'], a.n.a, a.n['t.sh'], a.n['o.sh']], [a.sum.score[0], a.sum.score[1], rec.steals, rec.knockdowns - a.blown, rec.passes, rec.assists, a.sum.teams[0].shots, a.sum.teams[1].shots], `match ${i}: goals, balls won, knock-downs without those of a special, passes, assists, shots of both teams`);
    eq([a.n.g, a.n.sh], [rec.goals, rec.shots], `match ${i}: my goals and shots`); ok(a.n['sh.on'] >= a.n.g && a.n['sh.on'] <= a.n.sh, `match ${i}: goals <= on target <= shots`); if (mine) eq(a.n.g, mine.length, `match ${i}: my goals in the list`);
    eq(a.n['t.g.h1'] + a.n['t.g.h2'], a.n['t.g'], `match ${i}: halves add up`); goals += a.sum.score[0] + a.sum.score[1];
    for (const g of a.m.core.goals) if (g.own) own += 1;
  }
  ok(live > 40000 && apart === 0, `the running chain is the number of the game's own notice: ${apart} of ${live} ticks apart`);
  console.log(`     six matches, ${goals} goals, ${own} own goals`);
});

section('missions of the older versions: known for ever, judged as they were', () => {
  for (const role of CBM.ROLES) for (const id of ['M01', 'M02', 'M03', 'M10', 'M19']) ok(MI.knownMission(id) && MI.missionInfo(id, role, 60) && MI.isHard(id, role) === ['M02', 'M10'].includes(id), `${role} ${id}`);
  const J = (id, x) => MI.judgeMission(id, { role: 'FW', half: 60, mis: { ...x.rec, 't.g': x.goals, 'o.g': x.conc } }).done;
  eq([J('M10', { goals: 3, conc: 1 }), J('M10', { goals: 2, conc: 1 }), J('M10', { goals: 1, conc: 3 })], [true, false, false], 'win by two');
  eq([J('M19', { goals: 2, conc: 5 }), J('M19', { goals: 1, conc: 0 })], [true, false], 'two goals of the team, even in a defeat');
  eq([J('M20', { goals: 0, conc: 0, rec: { kd: 1 } }), J('M20', { goals: 0, conc: 0 })], [true, false], 'one ball won'); eq([J('M21', { goals: 0, conc: 0, rec: { sh: 3 } }), J('M21', { goals: 0, conc: 0, rec: { sh: 2 } })], [true, false], 'three shots');
  eq([J('M03', { goals: 1, conc: 0 }), J('M03', { goals: 3, conc: 2 }), J('M03', { goals: 1, conc: 1 })], [true, false, false], 'win with one goal against at most');
});

section('repair: an odd side field is put right instead of losing the career', () => {
  const d = S.presetDraft('stopper'); d.name = '마루'; d.nameEn = 'MARU';
  const s = T.joinClub(S.createCareer(d, 21), 'kr6_dunsan').state;
  const bend = (what, fn, fixed) => {
    const x = cp(s); fn(x);
    const m = S.migrate(x);
    ok(m.ok && m.fixed.includes(fixed), `${what}: ${m.code} ${m.errors} fixed ${m.fixed}`);
    if (!m.ok) return;
    ok(CB.train.drills.some((v) => v.id === m.doc.train.last), `${what}: a known drill`);
    ok(M.preview(m.doc).missions.length === 3 && M.preview(m.doc).missions.every((v) => TEXTS[v.key]), `${what}: three missions`);
    for (const a of m.doc.news) ok(!!N.renderArticle(a).head, `${what}: articles render`);
    const k = M.kickoff(m.doc); ok(M.applySummary(k.state, playBot(k.intent, M.preview(m.doc), 'normal', R.hashRng('fix')), k.intent.context.career).ok, `${what}: a match can be played`);
  };
  eq(S.migrate(s).fixed, [], 'a sound save is left alone');
  { const x = cp(s); delete x.quest; x.season.missions = { match: ['M01', 'M02', 'M03'], pick: 1, season: [] }; const m = S.migrate(x); ok(S.validateCareer(x).ok && m.ok && m.doc.quest.next === QU.clockOf(m.doc) + 1, 'a save of the older version: accepted, a special in the next round'); const now = m.doc.season.missions; ok(now.match.every((id) => /^N/.test(id)) && MI.okMissions(now.match, x.me.role) && now.pick === 0 && !m.fixed.length && M.preview(m.doc).swap, 'a round without a kick-off gets new missions at once'); eq(S.migrate(m.doc).doc.season.missions, now, 'and keeps them'); x.season.tries = 1; const g = S.migrate(x); eq([g.fixed, g.doc.season.missions.match, g.doc.season.missions.pick], [[], ['M01', 'M02', 'M03'], 1], 'after a kick-off its three missions stay for the round that is open'); }
  bend('unknown drill', (x) => { x.train.last = 'nothing'; }, 'train');
  bend('no train block', (x) => { x.train = { last: null }; }, 'train');
  bend('missions gone', (x) => { x.season.missions = null; }, 'season.missions');
  bend('unknown mission', (x) => { x.season.missions.match = ['M01', 'M99', 'M03']; }, 'season.missions');
  bend('a mission this role cannot do', (x) => { x.season.missions.match = ['M01', 'M02', 'M20']; }, 'season.missions');
  bend('quest block bent', (x) => { x.quest = { past: [['M01']], off: 3, next: 1e9, on: { id: 'S99' }, seen: null, coupons: [{ off: 30, max: 5 }], tally: 'x' }; }, 'quest');
  bend('a special this role cannot do', (x) => { x.quest.on = { id: 'S10', from: 0, step: 0, sum: 0 }; x.me.role === 'DF' ? (x.quest.on.step = 7) : 0; }, 'quest');
  bend('pick outside', (x) => { x.season.missions.pick = 7; }, 'season.missions');
  bend('null article', (x) => { x.news.push(null); }, 'news');
  bend('article of an unknown club', (x) => { x.news[0].club = 'nowhere'; x.news[0].slots = null; }, 'news');
  // 기사의 시즌과 호수만 상했으면 기사를 버리지 않는다 (심사 S1: 화면 전체가 비고 뒤로 가기도 듣지 않았다)
  for (const v of [undefined, null, 'x', {}, -1, 1.5]) for (const key of ['s', 'issue']) {
    if (key === 'issue' && v === undefined) continue;
    bend(`article with ${key} ${JSON.stringify(v)}`, (x) => { if (v === undefined) delete x.news[0][key]; else x.news[0][key] = v; }, 'news');
    const x = cp(s); x.news[0][key] = v; ok(x.news.every((a) => /^[\d]+$/.test(`${N.renderArticle(a).issue}${N.renderArticle(a).season}`)), `the reader stands it too: ${key} ${JSON.stringify(v)}`);
    const y = S.migrate(x).doc; eq([y.news.length, S.migrate(cp(y)).fixed], [s.news.length, []], 'the article is kept, and mended once');
  }
  // 경기에서 나올 수 없는 골의 수는 상한 값이다 (심사 S2: 골마다 임자를 나누는 셈이 화면을 세운다). 순위표는 결과에서 다시 센다
  let one = s; for (let i = 0; i < 3; i++) { const k = M.kickoff(one); one = M.applySummary(k.state, playBot(k.intent, M.preview(one), 'good', R.hashRng('odd', i)), k.intent.context.career).state; }
  for (const lid of Object.keys(one.leagues)) for (const v of [1e9, 3e6, -1, 1.5]) {
    const x = cp(one), y = cp(one), full = one.season.scores[lid].length > 0; x.season.tables[lid][1][3] = v; const m = S.migrate(x);
    ok(m.ok && m.fixed.includes('season.tables.' + lid), `${lid}: ${v} goals of a club: ${m.fixed}`); eq(m.doc.season, one.season, `${lid}: counted again from the results`);
    if (!full) continue;
    y.season.scores[lid][0] = v; const n = S.migrate(y), at = Date.now(); ok(n.ok && n.fixed.includes('season.scores.' + lid) && Math.max(...n.doc.season.scores[lid]) < 100, `${lid}: a score of ${v}: ${n.fixed}`);
    N.lineOf(n.doc); SE.leaders(n.doc); SE.standings(n.doc, lid); ok(Date.now() - at < 5000, `${lid}: the screens do not stand still`);
  }
  eq(S.migrate(cp(one)).fixed, [], 'sound numbers are left alone');
  // 끝난 시즌은 라운드의 수가 상해도 서명까지 간다 (지난날에는 열리지만 어떤 제안도 받아들여지지 않았다). 시즌의 셈은 한 번에 낫고, 다시 열면 고칠 것이 없다
  let over = one; for (let i = 0; !SE.seasonOver(over); i++) { const k = M.kickoff(over); over = M.applySummary(k.state, playBot(k.intent, M.preview(over), 'good', R.hashRng('odd2', i)), k.intent.context.career).state; }
  for (const v of [0, 3, 99, 'x', null]) { const x = cp(over); x.season.round = v; const m = S.migrate(x); ok(m.ok && m.fixed.includes('season.round'), `an ended season, round ${JSON.stringify(v)}`); eq(m.doc.season.round, over.season.round, 'the last round'); ok(T.acceptOffer(m.doc, m.doc.season.end.pick).state.season.n === over.season.n + 1, 'and it can be signed'); }
  for (const v of [-1, 1e9]) for (const at of ['g', 'mvp', 'done']) { const x = cp(one); x.season.my[at] = v; if (at === 'g') x.season.my.raw.g = v; const m = S.migrate(x); ok(m.ok && m.fixed.includes('season.my'), `my ${at} ${v}`); eq(S.migrate(cp(m.doc)).fixed, [], `my ${at} ${v} is mended once`); eq(S.migrate(cp(m.doc)).doc, m.doc, 'the second opening changes nothing'); }
  ok(!S.migrate({ ...cp(s), me: null }).ok, 'a save without a player is still refused');
});

await later('the stored news stream: only the papers of trial 9 draw it (TOP_SPEC 0.1 no. 23, the judge of 10.0: S3)', async () => {
  const next = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/next.json'), 'utf8')), OLD = ['join', 'up', 'stay', 'champ', 'special'], seen = {}, off = [];
  for (let i = 0; i < 40; i++) {
    const e = S.migrate(next.T2_call_end).doc; e.seed = R.hash('stream', i) >>> 0; let s = T.acceptOffer(e, i % e.season.end.offers.length).state; const r = R.hashRng('stream', i);
    for (let y = 0; y < 2; y++) {
      while (!SE.seasonOver(s)) {
        const was = s, k = M.kickoff(s), cup = k.intent.context.career.cup, g = playBot(k.intent, M.preview(s), 'good', r); if (cup && g.score[0] === g.score[1]) { g.score[0] += 1; g.winner = 0; }
        s = M.applySummary(k.state, g, k.intent.context.career).state;
        const made = s.news.filter((a) => a.issue !== undefined && !was.news.some((b) => JSON.stringify(a) === JSON.stringify(b))).map((a) => a.kind), draws = cup ? 0 : made.filter((x) => OLD.includes(x) || (x === 'double' && SE.myLeague(s).up === null)).length, q = { s: was.rng.news >>> 0 };
        for (const x of made) seen[(cup ? 'cup ' : '') + x] = (seen[(cup ? 'cup ' : '') + x] || 0) + 1;
        for (let n = 0; n < draws * 4; n++) R.rand(q);
        if (q.s >>> 0 !== s.rng.news >>> 0) off.push(`${i} ${y} ${cup ? 'cup' : 'league'} ${made}`);
      }
      const q = { s: s.rng.news >>> 0 }, x = T.acceptOffer(s, s.season.end.pick).state; for (let n = 0; n < 4; n++) R.rand(q); if (q.s >>> 0 !== x.rng.news >>> 0) off.push(`${i} ${y} signing`); s = x;
    }
  }
  console.log(`     papers written: ${Object.entries(seen).map((x) => x.join(' ')).join(', ')}`);
  eq(off, [], 'a cup day never draws it, a league day only for the papers trial 9 had'); ok(seen['cup cupwin'] && seen['cup special'] && seen.award && seen.special && seen.double, 'all kinds were seen');
});

section('names and numbers after the start: name between seasons, number any time', () => {
  const d = S.presetDraft('winger'); d.name = '하람'; d.nameEn = 'HARAM';
  const s = T.joinClub(S.createCareer(d, 8), 'kr6_guwol').state;
  ok(S.nameOpen(s), 'open before the first match');
  const a = S.setName(s, '김도윤', ''); eq([a.ok, a.state.me.name, a.state.me.nameEn, s.me.name], [true, '김도윤', NM.backName('김도윤'), '하람'], 'setName writes both names into a copy');
  eq([S.setName(s, '뷁', '').code, S.setName(s, '이순신', '').code, S.setName(s, '하람', 'A1').code], ['chars', 'hero', 'back'], 'bad names are refused');
  const k = M.kickoff(s); const one = M.applySummary(k.state, playBot(k.intent, M.preview(s), 'normal', R.hashRng('nm')), k.intent.context.career).state;
  eq([S.nameOpen(one), S.setName(one, '가온', '').code], [false, 'closed'], 'closed after the first match');
  // 어떤 번호든 내가 고른 대로 간다(M11, 앞에는 빈 번호만 받았다). 같은 번호를 달던 동료가 비켜서 다섯의 번호는 늘 서로 다르다
  const wrong = [];
  for (let n = 1; n <= 99; n++) { const x = T.setNumber(one, n); const five = G.mySquad(x.state).map((q) => q.no); if (!x.ok || x.state.me.no !== n || new Set(five).size !== 5 || five[G.MY_SLOT[one.me.role]] !== n) wrong.push(`${n}: ${five.join(' ')}`); }
  eq(wrong, [], 'any number 1..99 can be taken in mid-season and the team-mate gives way');
  eq([0, 100, 7.5].map((n) => T.setNumber(one, n).ok), [false, false, false], 'odd numbers are refused');
});

await later('crowd and ground: grows with rank, derby and last round; the ground has a name', async () => {
  const seen = [[], [], [], []], by = { low: [], high: [], rival: [], plain: [], last: [], mid: [] };
  const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  for (let seed = 1; seed <= 24; seed++) {
    const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
    let s = T.joinClub(S.createCareer(d, seed), L.clubsOf('kr_l6')[seed % 8]).state;
    const r = R.hashRng('cr', seed), step = seed % 3 === 0;         // 잘하는 봇은 동네에서 곧바로 떡케이크로 올라간다: 셋에 하나는 권역의 제안을 고르게 해서 네 단계를 모두 본다
    for (let year = 0; year < 3; year++) {
      const tier = s.club.tier;
      while (!SE.seasonOver(s)) {
        const p = M.preview(s), k = M.kickoff(s), v = k.intent.context.venue, [lo, hi] = CB.tiers[v.tier].crowd, own = L.getClub(v.club);      // 컵은 그 구장의 리그를 따른다
        ok(p.crowd >= lo && p.crowd <= hi && v.crowd === p.crowd && (p.cup || v.tier === tier), `tier ${v.tier}: ${p.crowd} in ${lo}..${hi}`);
        if (v.tier < 4 || v.neutral) eq([v.name, p.venue], Array(2).fill(v.neutral ? '골이야 주경기장' : [`${own.dong} 학교 운동장`, `${own.city} 지역 구장`, `${own.city} 시민 운동장 보조구장`, `${own.city} 종합 운동장`][v.tier]), 'name of the ground, the same before the match');
        if (!p.cup) seen[tier].push(p.crowd);
        if (tier && !p.cup) {
          const at = (p.ranks[0] + p.ranks[1]) / 2;
          const full = p.crowd / hi;                         // 단계마다 사람 수가 다르므로 그 단계의 가장 많은 수에 견준다
          (p.round === SE.roundCount(s) - 1 ? by.last : by.mid).push(full); (p.rival ? by.rival : by.plain).push(full);
          if (at <= 3) by.high.push(full); else if (at >= 6) by.low.push(full);
        }
        s = M.applySummary(k.state, playBot(k.intent, p, tier ? 'normal' : 'good', r), k.intent.context.career).state;
      }
      const mid = step && tier === 0 ? s.season.end.offers.findIndex((o) => o.tier === 1) : -1;
      s = T.acceptOffer(s, mid >= 0 ? mid : s.season.end.pick).state;
    }
  }
  const [a, b, c2] = seen.map((x) => [Math.min(...x), Math.round(mean(x)), Math.max(...x)]);
  ok(seen[2].length > 20 && c2[1] > b[1] * 2, `the works league draws more than twice the region: ${c2} / ${b}`);
  ok(b[0] >= 80 && b[2] <= 300 && b[1] > a[1] * 5, 'the regional league is a clear step up');
  ok(mean(by.high) > mean(by.low) * 1.4, 'the top of the table draws more');
  ok(mean(by.last) > mean(by.mid), 'the last round draws more'); ok(!by.rival.length || mean(by.rival) > mean(by.plain), 'a derby draws more');
  console.log(`     crowd min/mean/max: neighbourhood ${a.join('/')}, regional ${b.join('/')}; works ${c2.join('/')}; full: top ${mean(by.high).toFixed(2)} bottom ${mean(by.low).toFixed(2)} last ${mean(by.last).toFixed(2)} other ${mean(by.mid).toFixed(2)} derby ${mean(by.rival).toFixed(2)} plain ${mean(by.plain).toFixed(2)}`);
});

section('difficulty: a middle step that only the opponents feel, offered after two losses or one heavy one', () => {
  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  const s = T.joinClub(S.createCareer(d, 'soft'), 'kr6_yeonsan').state, at = (tier) => { const x = cp(s); x.club = { ...x.club, tier }; return x; };
  ok(!('soft' in s.opts), 'a new career has no such field');
  for (const v of [-1, 0, 1]) { const a = M.setOption(s, 'level', v), b = M.setOption(s, 'difficulty', v); eq(a, b, `level ${v} is the old option`); ok(!('soft' in a.opts) && G.diffOf(a) === v, `level ${v}: no trace of the new field`); }
  const soft = M.setOption(s, 'level', 'soft');
  eq([soft.opts.difficulty, soft.opts.soft, G.diffOf(soft)], [0, true, 'soft'], 'an older version reads it as normal'); eq(M.setOption(soft, 'level', 0), s, 'undo writes the same save again'); eq(M.setOption(M.setOption(M.setOption(s, 'level', 1), 'level', 'soft'), 'level', 1), M.setOption(s, 'level', 1), 'undo from hard goes back to hard');
  eq([M.setOption(s, 'level', 'easy'), M.setOption(s, 'difficulty', 'soft'), M.setOption(s, 'soft', true)], [s, s, s], 'unknown values are ignored'); eq(G.diffOf({ opts: { difficulty: 1, soft: true } }), 1, 'a leftover soft beside another level counts for nothing');
  for (const tier of [0, 1, 2, 3]) {
    const x = at(tier), lid = L.LEAGUES.find((l) => l.tier === tier).id; x.club.id = x.leagues[lid].clubs[0];
    for (const foe of x.leagues[lid].clubs.slice(1)) {
      const lv = Object.fromEntries(G.DIFFS.map((v) => [v, M.setOption(x, 'level', v)])), sq = Object.fromEntries(G.DIFFS.map((v) => [v, M.oppSquad(lv[v], foe)])), mean = (v) => sum(sq[v].map((p) => sum(Object.values(p.stats))));
      ok(mean(-1) <= mean('soft') && mean('soft') < mean(0) && mean(0) < mean(1), `tier ${tier} ${foe}: easy <= soft < normal < hard`); if (!tier) ok(mean(-1) < mean('soft'), `${foe}: in the first league soft is not easy`);
      eq(sq.soft.map((p) => [p.name, p.no]), sq[0].map((p) => [p.name, p.no]), `${foe}: the same people`);
      for (const v of G.DIFFS) { const raw = G.squadOf(lv[v], foe, G.boostOf(lv[v])), star = GE.starSlot(lv[v], foe), soft = v === 'soft'; ok(raw.every((p, i) => !i || p.ovr <= raw[star].ovr + (soft ? 2 : 0)), `${foe} at ${v}: the announced ace is the strongest`); if (soft) ok(star === GE.starSlot(lv[0], foe), `${foe}: the easier level keeps the ace`); }
    }
    eq(M.aiOf(M.setOption(x, 'level', 'soft')), M.aiOf(x), `tier ${tier}: the opponents think as before`);
  }
  const pay = (v) => { const z = M.kickoff(M.setOption(s, 'level', v)), g = playBot(z.intent, M.preview(M.kickoff(s).state), 'normal', R.hashRng('softpay')); const y = M.applySummary(z.state, g, z.intent.context.career).report; return [y.coin, y.xp.gain, y.pop, y.mission]; };
  eq(pay('soft'), pay(0), 'the same match pays the same');
  // 권하는 때
  const run = (x, scores) => scores.map((c) => { const z = M.kickoff(x), C = z.intent.context.career; let y; if (c === 'F') y = M.applyForfeit(z.state, C); else { const g = playBot(z.intent, M.preview(z.state), 'normal', R.hashRng('adv', c)); g.score = c.split('-').map(Number); y = M.applySummary(z.state, g, C); } x = y.state; return [y.report.notes.some((n) => n.key === 'career.note.easier'), M.softWord(x) === 'career.note.easier']; }).map((p) => (p[0] === p[1] ? Number(p[0]) : 'odd')).join('');
  for (const [scores, want, what] of [[['0-1', '1-2'], '01', 'two losses'], [['0-1', '1-1', '0-2', '0-1'], '0001', 'a draw in between'], [['0-3'], '1', 'one heavy loss'], [['F'], '0', 'one forfeit is not a heavy loss'], [['F', '0-1'], '01', 'a forfeit counts as one of two'],
    [['0-3', '0-4', '0-1'], '101', 'after a heavy loss: not at once again, but after two more'], [['0-1', '0-1', '0-1', '0-1', '0-1'], '01010', 'every second loss'], [['2-0', '1-0', '3-0'], '000', 'never while winning'], [['0-1', '2-1', '0-1'], '000', 'one narrow loss at a time']]) eq(run(s, scores), want, `advice: ${what}`);
  for (const v of ['soft', -1]) eq(run(M.setOption(s, 'level', v), ['0-1', '0-4', '0-3']), '000', `never at ${v}`); eq(run(M.setOption(s, 'level', 1), ['0-1', '0-2']), '01', 'also at hard');
  let x = s; for (const c of ['0-1', '0-2']) { const z = M.kickoff(x), g = playBot(z.intent, M.preview(z.state), 'normal', R.hashRng('adv2')); g.score = c.split('-').map(Number); x = M.applySummary(z.state, g, z.intent.context.career).state; }
  eq([x.season.advised, x.season.advisedAt, x.season.tip], [true, 1, 'easier'], 'what is written'); const y = M.setOption(x, 'level', 'soft'); eq([y.season.tip, M.softWord(y)], [undefined, ''], 'one tap: the word is gone'); ok(sum(M.preview(y).bars[1] ? Object.values(M.preview(y).bars[1]) : []) < sum(Object.values(M.preview(x).bars[1])), 'and the bars of the next opponent are lower');
  // 너무 쉽다는 말씀: 말만 하지 않고 한 칸 위를 그 자리에서 권한다
  let e = s; for (const c of ['3-0', '4-1', '2-0']) { const z = M.kickoff(e), g = playBot(z.intent, M.preview(z.state), 'normal', R.hashRng('adv3')); g.score = c.split('-').map(Number); e = M.applySummary(z.state, g, z.intent.context.career).state; }
  const low = cp(e); low.opts.difficulty = -1; const top = cp(e); top.opts.difficulty = 1;
  eq([e.season.tip, M.softWord(e), M.softWord(low), M.softWord(top)], ['harder', 'career.note.harder', 'career.note.harder', ''], 'three easy wins: the word that offers one step up, but not at the top step');
  const h = M.setOption(e, 'level', 1); eq([h.season.tip, M.softWord(h)], [undefined, ''], 'one tap: the word is gone'); ok(sum(Object.values(M.preview(h).bars[1])) > sum(Object.values(M.preview(e).bars[1])), 'and the bars of the next opponent are higher');
  // 새 무대의 첫 경기 앞
  const up = cp(s); up.history = [{ s: 1, club: 'kr6_yeonsan', tier: 0, rank: 1, m: 7, g: 5, a: 1, rate: 7 }]; up.club.tier = 1;
  eq([M.softWord(s), M.softWord(up)], ['', 'career.tip.stage'], 'a new stage, not the very first one'); const been = cp(up); been.history.push({ ...up.history[0], s: 2, tier: 1 }); const down = cp(up); down.history = [{ ...up.history[0], tier: 2 }]; const later1 = cp(up); later1.season.round = 1;
  eq([been, down, later1, M.setOption(up, 'level', 'soft'), M.setOption(up, 'level', -1)].map(M.softWord), ['', '', '', '', ''], 'not where I have been, not after going down, only before the first match, not at soft or easy');
});

section('club styles: every league from the third up has them, the first two stay as they were', () => {
  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  const base = T.joinClub(S.createCareer(d, 'style'), 'kr6_yeonsan').state; let seen = 0;
  for (const lg of L.LEAGUES) {
    const of = {}; for (const c of base.leagues[lg.id].clubs) { const y = CS.styleOfClub(c); if (y) of[y] = (of[y] || 0) + 1; eq(!!y, lg.tier >= CB.styleFrom, `${c} ${y}`); if (y) { ok(FOE_STYLES.includes(y) && !!TXSC[`career.foe.${y}`], `${c}: ${y} is known and has its line`); seen += 1; } }
    ok(Object.values(of).every((n) => n <= 2), `${lg.id}: no style more than twice`);
    const s = cp(base); s.club = { ...s.club, id: s.leagues[lg.id].clubs[0], tier: lg.tier }; s.season.sched = s.season.sched;
    for (let r = 0; r < SE.roundCount(s); r++) { s.season.round = r; const k = M.kickoff(s), f = SE.currentFixture(s), want = lg.tier >= CB.styleFrom ? CS.styleOfClub(f.opp) : null; eq([k.intent.config.options.foeStyle || null, 'foeStyle' in k.intent.config.options, M.preview(s).foeStyle], [want, !!want, want], `${lg.id} round ${r + 1}: the match knows the style of its opponent`); }
  }
  eq(seen, L.LEAGUES.filter((lg) => lg.tier >= CB.styleFrom).reduce((n, lg) => n + base.leagues[lg.id].clubs.length, 0), 'every club from the third league up has a style');      // 두 리그면 열여섯, 여섯 리그가 다 열리면 마흔
  const low = cp(base), away = 'kr4_geoje'; low.leagues.kr_l4.clubs[low.leagues.kr_l4.clubs.indexOf(away)] = low.leagues.kr_l5.clubs[1]; low.leagues.kr_l5.clubs[1] = away; low.club = { ...low.club, id: low.leagues.kr_l5.clubs[0], tier: 1 };
  let met = 0; for (let r = 0; r < SE.roundCount(low); r++) { low.season.round = r; if (SE.currentFixture(low).opp === away) { met += 1; ok(!('foeStyle' in M.kickoff(low).intent.config.options), 'a relegated club has no style in the league below'); } } eq(met, 1, 'it was met');
});

section('the book: every match once, forfeits as 0:3, skipped rounds only in the season line; old saves start with what they know', () => {
  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON'; let games = 0, forfeits = 0;
  const vs = {}, best = { g: 0, a: 0, st: 0, sv: 0, rt: 0 }, rng = R.hashRng('book');
  let s = T.joinClub(S.createCareer(d, 'book'), 'kr6_yeonsan').state; eq(BK.bookOf(s), BK.bookOf({ book: BK.freshBook() }), 'a new career starts with an empty book');
  const marks = [];
  const play = (forfeit) => {
    const z = M.kickoff(s), C = z.intent.context.career, f = SE.currentFixture(s), g = playBot(z.intent, M.preview(z.state), 'good', rng), y = forfeit ? M.applyForfeit(z.state, C) : M.applySummary(z.state, g, C), sc = forfeit ? [0, 3] : g.score;
    const v = vs[f.opp] || (vs[f.opp] = [0, 0, 0, 0, 0, '']), res = sc[0] > sc[1] ? 'W' : sc[0] < sc[1] ? 'L' : 'D'; v['WDL'.indexOf(res)] += 1; v[3] += sc[0]; v[4] += sc[1]; v[5] = `${res}${sc[0]}-${sc[1]}`;
    if (!forfeit) { const r = y.report.rec, now = { g: r.g, a: r.a, st: r.st, sv: r.sv, rt: y.report.rate }, over = Object.keys(now).filter((k) => now[k] > best[k]); eq(y.report.fresh, games ? over : [], `match ${games + 1}: the new bests`); marks.push(over.length); for (const k of over) best[k] = now[k]; } else eq(y.report.fresh, [], 'a forfeit has no new best');
    games += 1; forfeits += forfeit ? 1 : 0; const again = M.applySummary(y.state, g, C); ok(!again.ok && JSON.stringify(again.state.book) === JSON.stringify(y.state.book), 'the same summary a second time writes nothing'); s = y.state;
  };
  for (let n = 1; n <= 3; n++) {
    let k = 0;
    if (n === 3) { for (; k < 3; k++) play(false); s.call = { from: s.season.n, tier: s.club.tier + 1 }; ok(!!SE.callOf(s), 'the letter is there'); const e = M.finishEarly(s); ok(e.ok && e.report.games.length > 0, 'left early'); eq(e.state.book.vs, s.book.vs, 'rounds that were not played are in no record'); eq(e.state.book.best, s.book.best, 'and beat no best'); s = e.state; }
    else while (!SE.seasonOver(s)) play(n === 2 && ++k === 3);
    if (n < 3) s = T.acceptOffer(s, s.season.end.offers.findIndex((o) => o.kind === 'stay' || o.kind === 'safe' || o.kind === 'promo')).state;
  }
  const b = BK.bookOf(s); eq(forfeits, 1, 'one forfeit'); eq(b.games, games, 'the sum of the records = played + forfeited'); eq(Object.fromEntries(Object.entries(s.book.vs).sort()), Object.fromEntries(Object.entries(vs).sort()), 'every record'); eq(s.book.best, best, 'the five bests');
  eq(s.book.seasons.map((x) => [x.s, x.tier, x.rank, x.champ]), s.history.map((h) => [h.s, h.tier, h.rank, h.rank === 1]), 'one line for every season'); eq(s.book.seasons.length, 3, 'three seasons'); eq(s.book.seasons.at(-1).mvp, s.season.end.mvp, 'the award of the season');
  const most = (k) => Math.max(...Object.values(vs).map((v) => v[k])); eq([b.won && b.won.n, b.lost && b.lost.n], [most(0) || null, most(2) || null], 'most beaten and most lost to'); const lost = Object.keys(vs).find((id) => vs[id][5][0] === 'L'); eq([b.vs(lost).last.res, b.vs('kr3_yeosu')], ['L', null], 'the last meeting; never met');
  // 옛 저장: 칸이 없으면 아는 것만
  const old = cp(s); delete old.book; const m = S.migrate(old); ok(m.ok && !m.fixed.includes('book'), 'an old save is filled in without a word'); eq(m.doc.book.seasons.map((x) => x.champ), s.history.map((h) => h.rank === 1), 'past titles');
  const mid = cp(T.acceptOffer(s, s.season.end.pick).state); s = mid; play(false); play(true); const cut = cp(s); delete cut.book; const c = BK.bookOf(S.migrate(cut).doc); eq([c.games, c.seasons.length], [2, 3], 'this season is known match by match');
  // 옛 저장에서 말하는 최고는 '시즌 최고' 다: 업데이트 전의 경기를 모두 아는 사람이 세어도 이번 시즌의 어느 경기보다 크다. 뺏기와 선방은 말하지 않는다
  {
    const seasons = (z) => z.season.n, truth = [], early = cp(s); let y = early, told = 0; delete y.book; y = S.migrate(y).doc; ok(y.book.late === true, 'a book made later says so');
    const one = () => { const z = M.kickoff(y), g = playBot(z.intent, M.preview(z.state), 'good', rng), q = M.applySummary(z.state, g, z.intent.context.career), r = q.report, now = { g: r.rec.g, a: r.rec.a, rt: r.rate }, was = truth.filter((x) => x.s === seasons(y)); ok(!r.fresh.includes('st') && !r.fresh.includes('sv'), 'nothing is claimed that the old save never wrote down'); for (const k of r.fresh) { told += 1; ok(was.every((x) => now[k] > x[k]) && y.season.log.every((x) => now[k] > ({ g: x.g, a: x.a, rt: x.rate })[k]), `best of this season: ${k}`); } truth.push({ s: seasons(y), ...now }); y = q.state; };
    for (let n = 0; n < 4; n++) { while (!SE.seasonOver(y)) one(); y = T.acceptOffer(y, y.season.end.offers.findIndex((o) => o.kind === 'stay' || o.kind === 'safe' || o.kind === 'promo')).state; }
    ok(told > 0, 'and the best of the season is still told'); ok(TXSC['career.book.new'] !== TXSC['career.book.season'] && !!TXSC['career.book.season'], 'two different words');
  }
  // 상한 칸
  for (const [mess, what] of [[[], 'a list'], [{ best: 3, vs: 'x', seasons: null }, 'wrong kinds'], [{ ...s.book, vs: { kr6_yeonsan: [1, 2] } }, 'a short record'], [{ ...s.book, best: { ...s.book.best, g: -1 } }, 'a negative best']]) { const y = cp(s); y.book = cp(mess); const z = S.migrate(y); ok(z.ok && z.fixed.includes('book'), `${what}: put right, the career is kept`); eq(z.doc.book.seasons.length, s.history.length, `${what}: the seasons come back`); const w = M.kickoff(z.doc); ok(M.applyForfeit(w.state, w.intent.context.career).ok || SE.seasonOver(z.doc), `${what}: it plays on`); }
  eq(S.migrate(cp(s)).fixed, [], 'a sound book is left alone'); const turned = cp(s); turned.book = { seasons: turned.book.seasons, vs: turned.book.vs, best: turned.book.best }; eq(S.migrate(turned).fixed, [], 'the order of the fields does not matter');
});

section('scenes in front of goal and at the last whistle (trial 9.1): counted, rated, told in one line, kept in the book, written in the paper', () => {
  // 세기: 사건 한 줄씩 (내 선수 3 · 상대 8)
  const c = CN.newCounter({ slot: 3, half: 60, star: 8 }), me = { hasBall: false, rec: { shots: 0, passes: 0 } }; let tick = 0;
  const feed = (over, ...events) => CN.feed(c, { core: {}, tick: ++tick, period: 1, phase: 'play', clock: { ticks: tick, limit: 3600 }, score: [0, 0], events, ball: { shot: null }, players: Array.from({ length: 10 }, () => me), teams: [0, 1].map(() => ({ stats: { shots: 0, onTarget: 0, possessionTicks: 1 } })), core: { goals: [{ kind: 'normal' }] }, ...over });
  const see = (...k) => k.map((x) => CN.countsAt(c)[x]);
  feed({}, { type: 'lineClear', by: 3, team: 0 }, { type: 'lineClear', by: 2, team: 0 }, { type: 'lineClear', by: 7, team: 1 }); eq(see('line', 't.line'), [1, 2], 'a clearance off the line: mine, and the team');
  feed({}, { type: 'nearMiss', by: 3, why: 'tap', mine: true }, { type: 'ballPost', why: 'tap', mine: true }, { type: 'nearMiss', by: 8, why: 'far', mine: false }, { type: 'nearMiss', by: 3 }); eq(see('near', 'near.tap', 'near.far'), [2, 2, 0], 'a near miss counts only with a reason and from a human foot');
  feed({}, { type: 'save', gk: 3, by: 8, kind: 'smother', lone: true, twice: true }, { type: 'save', gk: 0, by: 8, kind: 'smother', lone: true }); eq(see('sv', 'sv.lone', 'sv.twice'), [1, 1, 1], 'a one-on-one and a double save are mine only when I am the keeper');
  feed({ score: [1, 0] }, { type: 'goal', team: 0, scorer: 3, assist: -1, own: false, rebound: 'spill' }); feed({ score: [1, 1], clock: { ticks: 3600, limit: 3600 } }, { type: 'goal', team: 1, scorer: 8, assist: -1, own: false, rebound: 'post' }); feed({ score: [2, 1], clock: { ticks: 3650, limit: 3600 } }, { type: 'goal', team: 0, scorer: 2, assist: -1, own: false });
  eq(see('g.re', 't.g.re', 'o.g.re', 't.g.last', 'o.g.last', 't.g.last.h1', 'o.g.last.h1'), [1, 1, 1, 1, 1, 1, 1], 'rebounds, and goals after the clock ran out, in the first half');
  feed({ period: 2, score: [2, 2], clock: { ticks: 3600, limit: 3600 } }, { type: 'goal', team: 1, scorer: 8, assist: -1, own: false }); feed({ period: 3, score: [3, 2], clock: { ticks: 200, limit: 0 } }, { type: 'goal', team: 0, scorer: 2, assist: -1, own: false });
  eq(see('t.g.last', 'o.g.last', 't.g.last.h1', 'o.g.last.h1'), [1, 2, 1, 1], 'the end of the second half is not the first half, and a golden goal is not a last attack');
  // 평점: 내 선수의 걷어내기와 1대1 만, 반 길이에 맞추어
  const rec = { saves: 2, steals: 2, passes: 5 }, none = RT.ratingOf('DF', RT.countsOf(rec, 1, 60), 'W');
  near(RT.ratingOf('DF', RT.countsOf(rec, 1, 60, { line: 1, 'sv.lone': 1 }), 'W'), none + CB.rate.line + CB.rate.lone, 0.011, 'both are worth something'); near(RT.ratingOf('DF', RT.countsOf(rec, 1, 60, {}), 'W'), none, 0.001, 'a tally without them changes nothing');
  // 한 줄: 큰 것부터, 내 것이 먼저
  eq([BK.storyOf(null), BK.storyOf({}), BK.storyOf({ near: 1 }), BK.storyOf({ near: 2 }).key, BK.storyOf({ line: 1, 't.line': 1 }).key, BK.storyOf({ line: 1, 't.g.last': 1 }).key, BK.storyOf({ 't.g.last': 1, 't.g.last.h1': 1 }).key, BK.storyOf({ 't.g.last': 2, 't.g.last.h1': 1 }).key, BK.storyOf({ 't.line': 1 }).key], [null, null, null, 'career.story.near', 'career.story.line', 'career.story.last', 'career.story.last.h1', 'career.story.last', 'career.story.tline'], 'one scene of the day');
  for (const k of ['last', 'last.h1', 'line', 'lone', 're', 'twice', 'tline', 'tre', 'near']) ok(/[가-힣]\.$/.test(TXSC['career.story.' + k] || ''), `text career.story.${k}`);
  for (const [k] of BK.SCENES) ok(TXSC['career.big.' + k] && NT.SCENE[k], `the book and the paper have a word for ${k}`);
  // 저장: 장면이 있던 날에만 칸이 생기고, 옛 저장은 그대로 둔다
  const d = S.presetDraft('stopper'); d.name = '가온'; d.nameEn = 'GAON'; let s = T.joinClub(S.createCareer(d, 'scene'), 'kr6_yeonsan').state; const rng = R.hashRng('scene');
  const play = (mis) => { const z = M.kickoff(s), g = playBot(z.intent, M.preview(z.state), 'good', rng), y = M.applySummary(z.state, { ...g, ...(mis ? { mis: { ...CN.countsFrom(g, 1), ...mis } } : {}) }, z.intent.context.career); s = y.state; return y.report; };
  play(); ok(!('big' in s.book) && !('big' in s.season), 'no scene, no field'); eq(S.migrate(cp(s)).fixed, [], 'an old save is left as it is'); eq(S.migrate(cp(s)).doc, s, 'to the letter');
  eq(play({ line: 2, 't.line': 2 }).story, { key: 'career.story.line', n: 2 }, 'the report tells it'); play({ 'sv.lone': 1 });
  eq([s.book.big, s.season.big, BK.bigOf(s).line], [{ last: 0, line: 2, lone: 1, re: 0 }, { last: 0, line: 2, lone: 1, re: 0 }, 2], 'kept for the career and for the season'); eq(S.migrate(cp(s)).fixed, [], 'a sound field is left alone');
  { const y = cp(s); y.book.big = { line: -1, x: 3 }; const z = S.migrate(y); ok(z.ok && z.fixed.includes('book'), 'a damaged field is put right'); eq(z.doc.book.big, { last: 0, line: 0, lone: 0, re: 0 }, 'only what can be read'); }
  // 기사: 장면이 있던 시즌의 기사에만 그 줄이 나올 수 있다
  while (!SE.seasonOver(s)) play();
  s.season.end = { ...s.season.end, champ: false, awards: [] };      // 우승과 상은 장면보다 먼저다 (아래에서 본다)
  const i = s.season.end.offers.findIndex((o) => o.kind !== 'promo'), old = cp(s); delete old.season.big;
  eq(T.acceptOffer(s, i).article.slots.scene, ['line', 2], 'the paper hears of it'); ok(!('scene' in T.acceptOffer(old, i).article.slots) && !T.acceptOffer(s, i).state.season.big, 'and only of that season');
  for (const f of ['N0', 'N1', 'N2']) for (const [j, x] of NT.BODIES[f].entries()) if (x.t.includes('{scene')) for (const [k] of BK.SCENES) {
    const a = { fmt: f, kind: x.kind || 'join', tpl: 0, body: j, paper: 0, side: 0, s: 2, slots: { club: 'kr6_yeonsan', league: 'kr_l6', from: 'kr6_yeonsan', name: '가온', pos: 'DF', age: 18, nation: 'kor', no: 4, stat: ['DF', 7, 9], rank: 2, wage: 30, scene: [k, 3] } }, t = N.renderArticle(a).body;
    ok(N.okArticle(a) && /3[개번]/.test(t) && !/[{}]|undefined| {2}/.test(t), `news with a scene: ${t}`); ok(!N.okArticle({ ...a, slots: { ...a.slots, scene: ['x', 1] } }), 'an unknown scene is not drawn');
  }
});

section('the papers tell the right thing on the right day (the judge of 10.0: F8, F9, F12)', () => {
  // F8 떠올리는 것: 2관왕 · 컵 · 우승 · 상이 먼저고, 세는 장면은 두 번부터
  const big = { last: 0, line: 0, lone: 0, re: 1 }, of = (end, b = big) => BK.sceneOf({ big: b, end });
  eq([of(null), of({ champ: false, cup: 'out', awards: [] }), of(null, { ...big, re: 2 })], [null, null, ['re', 2]], 'one rebound is no memory, two are');
  eq([of({ champ: true, cup: 'win', awards: ['best_player'] }), of({ champ: false, cup: 'win', awards: ['best_player'] }), of({ champ: true, cup: 'out' }), of({ champ: false, cup: null, awards: ['best_player'] })], [['both', 1], ['cup', 1], ['title', 1], ['award', 1, 'best_player']], 'the great things first');
  const base = { club: 'kr6_yeonsan', league: 'kr_l6', from: 'kr6_yeonsan', name: '가온', pos: 'MF', age: 18, nation: 'kor', no: 4, stat: ['MF', 7, 6], rank: 1, wage: 30 };
  for (const [scene, word] of [[['both', 1], '2관왕'], [['cup', 1], '골이야컵 우승'], [['title', 1], '리그 우승'], [['award', 1, 'best_player'], '발놀림도르 수상']]) for (const f of ['N0', 'N1', 'N2', 'N3']) for (const [j, x] of NT.BODIES[f].entries()) if (x.t.includes('{scene')) {
    const a = { fmt: f, kind: x.kind || 'join', tpl: 0, body: j, paper: 0, side: 0, s: 2, slots: { ...base, scene } }, t = N.renderArticle(a).body; ok(N.okArticle(a) && t.includes(word) && !/[{}]|undefined| {2}/.test(t), `the memory reads well: ${t}`);
  }
  // F9 1면의 숫자: 골과 도움을 함께, 컵은 따로. 옛 기사에는 없다
  const box = (pos, tally) => { const r = N.renderArticle({ fmt: 'N3', kind: 'cupwin', tpl: 0, body: 0, paper: 0, side: 0, s: 2, slots: { ...base, pos, tally } }); return [r.tally, r.cup]; };
  eq([box('MF', { l: [5, 9, 6, 3, 0], c: [3, 4, 0, 1, 0] }), box('DF', { l: [7, 1, 0, 22, 0] }), box('GK', { l: [7, 0, 0, 0, 31], c: [1, 0, 0, 0, 0] }), box('FW', undefined), box('FW', { l: 'x' })], [['5경기 9골 도움 6개', '3경기 4골'], ['7경기 1골 공 뺏기 22번', ''], ['7경기 선방 31번', '1경기 출전'], ['', ''], ['', '']], 'goals and assists, league and cup');
  eq([N.tallyOf(null), N.tallyOf({ my: { raw: { m: 0 } } }), N.tallyOf({ my: { raw: { m: 5, g: 9, a: 6, st: 3, sv: 0 } }, cup: { raw: { m: 3, g: 4 } } })], [null, null, { l: [5, 9, 6, 3, 0], c: [3, 4, 0, 0, 0] }], 'what is written down');
  // F12 옆 칸의 소식: 날에 맞고, 한 시즌에 두 번 나오지 않는다. F9 컵의 기록은 그 시즌의 것만
  const s = S.migrate(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/next.json'), 'utf8')).GK_T2).doc; ok(s && s.club.tier === 2, 'a sample of the third league');
  for (let seed = 0; seed < 40; seed++) {
    const d = cp(s); d.rng = { ...d.rng, news: ((d.rng && d.rng.news) | 0) + seed * 7919 }; d.news = []; const seen = [];
    for (const [kind, info] of [['join', { from: 'kr6_yeonsan', stat: ['FW', 7, 3] }], ['special', { sp: 'S01' }], ['special', { sp: 'S02' }], ['special', { sp: 'S03' }], ['cupwin', { foe: d.club.id, foeL: 2 }], ['double', { stat: ['FW', 7, 3] }]]) {
      const a = N._makeArticle(d, kind, info); if (!a) continue;
      const texts = N.renderArticle(a).side, L = NT.SIDES[a.fmt], at = [a.side, (a.side + 1) % L.length];
      ok(!texts.some((x) => seen.includes(x)), `no short item twice in a season: ${texts.join(' / ')}`); seen.push(...texts);
      const open = ['join', 'up', 'stay'].includes(kind), end = ['double', 'champ', 'award'].includes(kind), w = at.map((k) => (NT.SIDE_WHEN[a.fmt] || {})[k]);
      ok(!w.includes(open ? 'run' : 'open') && !(end && w.includes('run')), `fits the day (${kind}): ${texts.join(' / ')}`);
    }
  }
  for (const x of NT.EVE) ok(!/전날|내일/.test(x) && x.length <= 34, `the club screen of the cup day: ${x}`);
});

await later('a cup day is a big day (the judge of 10.0: F13, F14, F15)', async () => {
  const next = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/next.json'), 'utf8')), low = [[], [], []], top = [];
  for (let i = 0; i < 24; i++) {
    const e = S.migrate(next.T2_call_end).doc; e.seed = R.hash('bigday', i) >>> 0; const s = T.acceptOffer(e, i % e.season.end.offers.length).state, [lo, hi] = CB.tiers[s.club.tier].crowd, share = (n, [a, b]) => (n - a) / (b - a);
    if (!s.season.cup) continue;
    for (let k = 0; k < SE.roundCount(s); k++) low[0].push(share(SE.crowdAt(s, k), [lo, hi]));
    for (const d of await cupDays(s, 'good', R.hashRng('bigday', i))) {
      const V = d.intent.context.venue, T = CB.tiers[V.tier].crowd; ok(V.crowd <= T[1] && d.stage === V.cup, `T${s.club.tier} ${d.stage}: ${V.crowd} people`);
      if (V.neutral) top.push(V.crowd / T[1]); else (d.stage ? low[2] : low[1]).push(share(V.crowd, T));
    }
  }
  const mean = (a) => sum(a) / Math.max(1, a.length), [league, q, h] = low.map(mean); console.log(`     filled of the ground: league ${league.toFixed(2)}, first cup day ${q.toFixed(2)}, second ${h.toFixed(2)}, final ${mean(top).toFixed(2)} (${low.map((a) => a.length)}, ${top.length})`);
  ok(q > league + 0.2 && h >= q && h < mean(top) + 0.001, `clearly more people than in the league, the most in the final: ${[league, q, h, mean(top)].map((x) => x.toFixed(2))}`);
  ok(/intro: !!cup \|\|/.test(fs.readFileSync(path.join(ROOT, 'src/ui/career.js'), 'utf8')), 'every cup day opens with the band of the final');
  // K07: 수비수는 몸싸움이 적어서 횟수가 다르다. 90초 반은 60초 반의 한 배 반 안
  for (const role of ['FW', 'MF', 'DF', 'GK']) { const [a, b] = [60, 90].map((x) => QU.specialLine({ id: 'K07', sum: 0, step: 0 }, role, x).n); ok(a <= 7 && b <= 10 && b <= a * 1.5 && (role !== 'DF' || a < 7), `K07 ${role}: ${a} / ${b}`); }
  // 약속: 쉬운 것과 보통도 한 경기 값에 가깝다. 도전 약속의 별은 정말로 기록실에 남는다. 세 구단의 이름을 말한다
  const { SB, WISHES } = await load('src/data/career/season_balance.js'), hard = WISHES.find((x) => x.lv === 2).id; eq(SB.wish.pay, [1.3, 1.7, 2.5], 'the pay of the promises');
  const line = (wish) => { const s = S.migrate(next.T2_call_end).doc, n = s.book.seasons.length; s.season.end = { ...s.season.end, wish }; BK.bookSeason(s); return s.book.seasons[n].wish; };
  eq([line({ id: hard, ok: true, coin: 9 }), line({ id: hard, ok: false, coin: 0 }), line({ id: 'V01', ok: true, coin: 9 }), line(null)], [1, undefined, undefined, undefined], 'a kept hard promise leaves its star in the book');
  const e = S.migrate(next.T2_call_end).doc, x = T.acceptOffer(e, 0); eq([x.sign.three.length, x.sign.three.includes(x.state.club.id), T.threeOf(x.state)], [3, false, x.sign.three], 'the three clubs of the last season');
});

section('stats that do not count yet: last in the list, no points go in', () => {
  const order = A.attrOrder().map((i) => ATTRS[i]);
  eq([...order].sort(), [...ATTRS].sort(), 'every attribute once'); eq(order.slice(order.length - CB.soon.length), ATTRS.filter((x) => CB.soon.includes(x)), 'the later ones come last');
  for (const id of S.presetIds()) { const d = S.presetDraft(id); ok(CB.soon.every((x) => !d.pts[A.attrIndex(x)]), `preset ${id} spends on working stats`); }
  const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
  const s = T.joinClub(S.createCareer(d, 3), 'kr6_guwol').state; s.me.ap = 5;
  for (const x of CB.locked) { const pts = A.zeros(); pts[A.attrIndex(x)] = 1; ok(!GR.spendAp(s, pts).ok, `${x} takes no points yet`); eq(A.roomFor(A.startAttrs(d), A.attrIndex(x)), 0, `${x} has no room at creation`); }
  ok(CB.locked.every((x) => !GR.recommendAp(s)[A.attrIndex(x)]), 'the recommendation skips them');
});

section('signing: my number wins, stay, relegation, promotion, bank release', () => {
  const d = S.presetDraft('passer'); d.name = '도담'; d.nameEn = 'DODAM';
  let s = T.joinClub(S.createCareer(d, 77), 'kr6_chipyeong').state;
  // 여덟 팀 어디에 들어가도 고른 번호 그대로다(M11, 앞에는 팀이 빈 번호를 주었다). 동료가 쓰던 번호도 받을 수 있다
  let clash = 0;
  for (const c of L.clubsOf('kr_l6')) for (const no of [1, 7, 9, 10]) {
    const j = T.joinClub(S.createCareer({ ...d, no }, 77), c), five = G.mySquad(j.state).map((x) => x.no);
    if (G.squadOf({ ...j.state, names: undefined }, c).some((x, i) => i !== 2 && x.no === no)) clash += 1;      // names 가 있는 저장은 동료의 번호가 처음부터 비켜 간다: 비키기 앞의 번호로 센다
    ok(j.state.me.no === no && j.sign.no === no && five[2] === no && new Set(five).size === 5, `${c}: number ${no} is mine (${five.join(' ')})`);
  }
  ok(clash > 0 || S.createCareer(d, 77).names, 'at least one of these numbers was worn by a team-mate');
  const used = G.squadOf(s, s.club.id).filter((_, i) => i !== 2).map((x) => x.no);
  ok(T.setNumber(s, used[0]).ok && T.setNumber(s, 77).ok, 'setNumber');
  const force = (mine, other) => {                         // 원하는 순위로 시즌을 끝낸다: 내 경기만 정해 준다
    let x = s;
    for (let i = 0; i < 7; i++) {
      const k = M.kickoff(x);
      const sm = playBot(k.intent, M.preview(x), 'normal', R.hashRng('f', i));
      sm.score = [mine, other];
      if (mine > other) { sm.players[2].rec.goals = 2; sm.players[2].rec.steals = 3; sm.players[2].rec.assists = 1; }
      x = M.applySummary(k.state, sm, k.intent.context.career).state;
    }
    return x;
  };
  const top = force(6, 0);
  eq(top.season.end.rank, 1, 'champion'); ok(top.season.end.offers.some((o) => o.kind === 'promo' && o.tier === 1), 'promotion row'); ok(top.season.end.offers.some((o) => o.kind === 'skip' && o.tier === 2), 'offers from above: a perfect season skips a tier (CAREER_SPEC 6.3) now that the works league is open');
  const up = T.acceptOffer(top, top.season.end.offers.findIndex((o) => o.kind === 'promo'));
  eq([up.state.club.id, up.state.club.tier, SE.myLeague(up.state).id, up.article.kind, up.sign.kind], ['kr6_chipyeong', 1, 'kr_l5', 'up', 'up'], 'goes up with the club');
  ok(up.state.leagues.kr_l5.clubs.length === 8 && up.state.leagues.kr_l6.clubs.length === 8, 'league sizes stay');
  const low = force(0, 9);
  eq(low.season.end.rank, 8, 'last'); ok(low.season.end.offers.some((o) => o.kind === 'stay'), 'the lowest league keeps its last club');
  const again = T.acceptOffer(low, low.season.end.offers.findIndex((o) => o.kind === 'stay'));
  eq([again.sign.kind, again.state.club.loyal, again.state.club.wage, again.state.season.n, T.repNeed(again.state)], ['renew', 1, 33, 2, 33], 'staying: wage +10 %, threshold 38 -> 33');
  s = up.state;                                            // 권역 리그에서 꼴찌: 구단만 내려가고 나는 같은 단계의 손길을 받는다
  const down = force(0, 9);
  ok(down.season.end.rank === 8 && down.season.end.offers.every((o) => o.tier === 1 && o.club !== 'kr6_chipyeong') && down.season.end.offers.length >= 1, `relegated club: a hand from the same league ${JSON.stringify(down.season.end.offers.map((o) => o.id))}`);
  const moved = T.acceptOffer(down, down.season.end.pick);
  eq([moved.state.club.tier, SE.myLeague(moved.state).id, G.leagueOf(moved.state, 'kr6_chipyeong')], [1, 'kr_l5', 'kr_l6'], 'I stay in the tier, the club goes down');
  const cap = cp(top); cap.me.lv = 8; cap.me.xp = 0; cap.me.bank = 0; GR._addXp(cap, 500);
  eq([cap.me.lv, cap.me.bank], [8, GR.need(8)], 'bank holds one level');
  const rel = T.acceptOffer(cap, cap.season.end.offers.findIndex((o) => o.tier === 1));
  ok(rel.state.me.lv === 9 && rel.state.me.bank === 0 && rel.bank.levels.length === 1, 'the bank opens on the way up');
});

section('spending: points, reset, training, boots', () => {
  const d = S.presetDraft('stopper'); d.name = '마루'; d.nameEn = 'MARU';
  const s = T.joinClub(S.createCareer(d, 9), 'kr6_dunsan').state;
  s.wallet.coin = 500; s.me.ap = 12; s.me.lv = 4;
  const rec = GR.recommendAp(s); eq(sum(rec), 12, 'recommended points use everything');
  const a = GR.spendAp(s, rec); ok(a.ok && a.state.me.ap === 0 && s.me.ap === 12, 'spend');
  ok(!GR.spendAp(s, rec.map((v) => v * 3)).ok, 'cannot spend more than there is');
  const b = GR.resetAp(a.state); eq([b.ok, b.cost, b.state.me.attr, b.state.me.ap], [true, 80, s.me.attr, 12], 'reset gives the points back');
  const t = GR.buyTraining(s); eq([t.cost, t.state.wallet.coin, t.train.map((x) => x.add), GR.buyTraining(t.state).code], [45, 455, [30, 15], 'done'], 'special training once');
  const q = GR.buyBoots(s, 3); eq([q.cost, q.state.me.look.boots, GR.buyBoots(q.state, 3).cost, GR.buyBoots(q.state, 99).code], [60, 3, 0, 'bad'], 'boots');
  s.wallet.coin = 0; eq([GR.buyTraining(s).code, GR.buyBoots(s, 2).code], ['poor', 'poor'], 'no coins');
  let g = cp(s); let ups = 0; for (let i = 0; i < 10; i++) for (const x of GR._autoTrain(g)) ups += x.up;
  eq(ups, 4, 'ten B drills: main 300, second 150 of gauge = +3 and +1');
});

// ── 시험판 11 (docs/GROW_SPEC.md). 켠 판: SHIP_ALL=grow | gk node --import ./tools/career/ship_all.mjs tools/career/career_proof.mjs ──
const [AB, LO, DL, PE, BO, CU] = await Promise.all(['src/career/ability.js', 'src/career/loop.js', 'src/data/career/loop.js', 'src/data/career/people.js', 'src/career/body.js', 'src/career/cup.js'].map(load));
const { SHIP, SP_KINDS, SP_LESSONS, SP_MASTER } = DL;
const born = (id, seed, lv = 1) => { const d = S.presetDraft(id); d.name = '가온'; d.nameEn = 'GAON'; const s = T.joinClub(S.createCareer(d, seed), 'kr6_guwol').state; s.me.lv = lv; return s; };
const baseId = (id) => id.split('@')[0], EL = (id) => id.split('@')[1], kindOf = (id) => id.split('_')[1];
const report = (k, rec = {}, mis = null, more = {}) => ({ score: [1, 0], winner: 0, players: Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1, rec: id === k.intent.context.career.mySlot ? { goals: 0, assists: 0, shots: 0, passes: 3, steals: 0, knockdowns: 0, saves: 0, ...rec } : { goals: 0, passes: 3 } })), events: [], goals: [], timeline: [], ...(mis ? { mis } : null), ...more });

section('the training ground pays (GROW_SPEC 4.3): one gold between two matches, ten coins a medal once, nothing else', () => {
  const H = CB.hand, ids = Object.keys(H.drills), s = born('striker', 41), at = (x) => A.attrIndex(x);
  eq([H.gain, H.sub, H.cap, H.coin, ids.length], [[10, 20, 30], 0.5, 30, 10, 8], 'the table of the spec');
  for (const id of ids) {
    const D = H.drills[id], [b, si, g] = D.medal; ok(b > 0 && b < si && si < g && g <= H.max, `${id}: three medals in order`);
    let x = cp(s), coins = 0, last = null;
    for (const [score, medal, gain, coin, best] of [[b - 1, 0, 0, 0, true], [b, 1, 10, 10, true], [b, 1, 0, 0, false], [g, 3, 20, 20, true], [g + 5, 3, 0, 0, true], [si, 2, 0, 0, false]]) {
      const was = cp(x), r = GR.handTrain(x, id, score); eq(x, was, `${id}: the given state is not touched`);
      eq([r.medal, r.gain, r.coin, r.best], [medal, gain, coin, best], `${id} ${score}`);
      if (gain) { const [m, sub] = GR.handUp(was, id); ok([[m, gain], [sub, gain * H.sub]].every(([k, n], j) => r.train[j].attr === k && r.train[j].add === n), `${id}: ${m} and ${sub}`); }
      eq([r.state.me.xp, r.state.me.lv, r.state.me.ap, r.state.me.pop, r.state.train.chances, r.state.rng], [was.me.xp, was.me.lv, was.me.ap, was.me.pop, was.train.chances, was.rng], `${id}: no xp, points, fame, chance or number of the stored stream`);
      x = r.state; coins += r.coin; last = r;
    }
    eq([coins, x.train.rec[id], x.train.best[id], x.train.hand, x.wallet.coin - s.wallet.coin], [30, g + 5, 3, 30, 30], `${id}: thirty coins for ever, the best score, a full bar`);
    ok(S.validateCareer(x).ok && S.migrate(cp(x)).fixed.length === 0, `${id}: a sound save`);
  }
  eq(GR.handTrain(GR.handTrain(s, 'd_aim', H.drills.d_aim.medal[1]).state, 'd_wall', H.drills.d_wall.medal[1]).gain, 0, 'silver twice in two drills is one silver'); eq(GR.handTrain(s, 'd_none', 99).state, s, 'an unknown drill changes nothing');
  eq([GR.handUp(s, 'd_aim')[1], GR.handUp({ me: { ...s.me, attr: s.me.attr.map((v, i) => (i === at('footL') ? 60 : v)) } }, 'd_aim')[1], GR.handUp(born('keeper', 5), 'd_save'), GR.handUp(s, 'd_save')], ['footL', 'footR', ['keeper', 'strength'], ['stamina', 'strength']], 'the weaker foot; a keeper trains his hands');
  // 다음 경기까지: 리그의 경기 · 기권 뒤에 0. 컵과 결과만 보기는 compat_proof 의 표본이 본다
  const full = GR.handTrain(s, 'd_aim', 9999).state, k = M.kickoff(full), a = M.applySummary(k.state, report(k), k.intent.context.career), f = M.applyForfeit(k.state, k.intent.context.career);
  eq([full.train.hand, k.state.train.hand, a.state.train.hand, f.state.train.hand], [30, 30, 0, 0], 'the bar opens again after a match and after a forfeit, not at kick-off');
  eq(a.state.train.rec, full.train.rec, 'the record stays'); eq(GR.handTrain(a.state, 'd_aim', H.drills.d_aim.medal[2]).gain, 30, 'and pays again');
  const top = cp(s); top.me.attr[at('shotAcc')] = GR.attrCap(top.me.lv); const t2 = GR.handTrain(top, 'd_aim', H.drills.d_aim.medal[2]).state; ok(t2.me.attr[at('shotAcc')] === top.me.attr[at('shotAcc')] && t2.me.gauge[at('shotAcc')] <= GR.gaugeNeed(t2.me.attr[at('shotAcc')]), 'no attribute passes its limit');
});

section('the tag that waits for its first scene (GROW_SPEC 2.4): points by hand, five matches, the true numbers', () => {
  const num = BO.hitOf || ((me, id, a) => BO.feelOf(me, id, a).n), wait = (x) => x.gear.fresh.filter((k) => k.startsWith('body.')), at = (id) => A.attrIndex(id), pts = (o) => A.zeros().map((_, i) => o[ATTRS[i]] || 0);
  const play = (x, felt, rec = {}) => { const k = M.kickoff(x); return { ctx: k.intent.context.career, s: M.applySummary(k.state, report(k, rec, null, { felt }), k.intent.context.career).state }; };
  const s = born('striker', 43, 6); s.me.ap = 12; const was = (id) => s.me.attr[at(id)], a = GR.spendAp(s, pts({ footL: 3, shotPower: 2, speed: 1, strength: 1 })).state;
  if (!SHIP.body) { eq([wait(a), 'feel' in play(a, ['footL']).ctx], [[], false], 'nothing waits while the body is off'); return; }
  eq(wait(a).sort(), ['footL', 'shotPower', 'speed', 'strength'].map((id) => `body.${id}_${was(id)}`).sort(), 'one tag for every attribute points went into, with the value before');
  const one = play(a, ['footL', 'speed']); eq(one.ctx.feel.map((x) => x.id).sort(), ['footL', 'shotPower', 'speed', 'strength'], 'every waiting one goes to the match (it shows three at most, ui/misline.js)'); ok(one.ctx.feel.every((x) => x.was === num(a.me, x.id, was(x.id)) && x.now === num(a.me, x.id, a.me.attr[at(x.id)])), 'the numbers the ball will show in that scene');
  eq(wait(one.s).sort(), [`body.shotPower_${was('shotPower')}_2`, `body.strength_${was('strength')}_2`], 'shown ones are gone, the others wait on');
  let late = one.s; const ends = []; for (let i = 0; i < 4; i++) { late = play(late, []).s; ends.push(wait(late).map((x) => x.split('_')[2]).join('')); } eq(ends, ['33', '44', '55', ''], 'after five matches they leave quietly');
  const more = cp(one.s); more.me.ap = 2; const b = GR.spendAp(more, pts({ strength: 2 })).state; ok(wait(b).includes(`body.strength_${was('strength')}`), 'more points: five matches again, the first value stays');
  const back = GR.resetAp({ ...cp(a), wallet: { ...a.wallet, coin: 999 } }).state; eq([wait(back).length, 'feel' in play(back, []).ctx], [4, false], 'points taken back: no praise for them'); back.me.ap = 12; eq(play(GR.spendAp(back, pts({ footL: 1 })).state, []).ctx.feel.map((x) => x.id), ['footL'], 'and praise again once they are spent again');
  const f = M.kickoff(a); eq(wait(M.applyForfeit(f.state, f.intent.context.career).state), wait(a), 'a forfeit is no match');
  // 저절로 쓰기: 레벨이 오른 그 경기의 끝에 적은 꼬리표도 두 경기를 산다. 막 띄운 능력치가 다시 올라도 지워지지 않는다
  let auto = cp(s); auto.me.ap = 0; auto.opts.autoAp = true; auto.me.xp = GR.need(auto.me.lv) - 1; const won = play(auto, ATTRS).s;
  eq([won.me.lv > auto.me.lv, wait(won).length, wait(won).some((k) => k.endsWith('_2'))], [true, 1, false], 'automatic points: the strongest one, and it still has all its matches');
  ok(S.migrate(cp(won)).fixed.length === 0 && S.validateCareer(won).ok, 'a sound save');
});

section('three specials (GROW_SPEC 3): slots are kinds, lessons teach them, coins buy the rest', () => {
  const lesson = (s, id, n = 99) => { const x = cp(s), L = AB.lessonOf(id), key = AB.lessonKey(L, x.me.role); x.teach.on = id; const r = LO._teach(x, { teach: { id } }, { [key]: n }); return [x, r]; };
  const roles = [['striker', 'shot', ['T21', 'T23']], ['passer', 'dribble', ['T22', 'T23']], ['stopper', 'defense', ['T21', 'T22']]];
  // 표: 첫째 종류의 셋은 FIRST_SP 와 같고, 구호의 글은 화면의 것과 같다
  for (const [role, list] of Object.entries(DL.FIRST_SP.of)) eq(SP_KINDS[kindOf(list[0])].learn, list, `${role}: the first three`);
  eq([DL.SP_CRIES.length, DL.SP_CRY, SP_MASTER.slice(0, 3)], [12, 12, DL.FIRST_SP.at], 'cries and mastery'); eq(TXB['career.sp.cry.list'].split('|'), DL.SP_CRIES, 'the cries are the ones on the screen'); ok(DL.SP_CRIES.every((x) => Array.from(x).length <= 6), 'six letters at most');
  for (const L of SP_LESSONS) { for (const k of ['who', 't', 'story', 'g', 'win']) ok(DL.TEXT_LOOP[`career.teach.${L.id}.${k}`], `text ${L.id}.${k}`); ok([L.key, ...Object.values(L.keyOf || {})].every((k) => LO.REMEMBER.includes(k) && DL.TEXT_LOOP['career.near.what.' + k]), `${L.id}: counted, remembered, named`); }
  // 속성: 첫 셋은 앞 판과 같은 식, 낀 셋은 늘 다르다
  for (let seed = 0; seed < 150; seed++) for (const [id] of roles) {
    const s = born(id, seed, 28), el = R.shuffled(R.hashRng('sp1', s.seed), ELEMENTS); eq(AB.spChoices(s).slice(0, 3).map((x) => x.id), DL.FIRST_SP.of[s.me.role].map((b, i) => `${b}@${el[i]}`), 'the first three keep their element');
    if (!SHIP.sp3) continue;
    s.teach.done.push(...SP_LESSONS.filter((L) => L.n[s.me.role]).map((L) => L.id)); s.wallet.coin = 99999;
    const all = ['first', 'second', ...(SHIP.third ? ['third'] : [])].map((k) => { const l = AB.spChoices(s, k).map((x) => x.id); return l; });
    ok(all.every((l, a) => all.every((m, b) => a >= b || l.every((x) => m.every((y) => EL(x) !== EL(y))))), `seed ${seed} ${id}: three kinds, three elements`);
  }
  if (!SHIP.sp3) {
    const s = born('striker', 8, 40); s.me.sp.slots = { first: AB.spChoices(s)[1].id, at: 1, second: 'c_dribble_dash@ice', third: 'c_defense_rush@fire' }; s.me.sp.known = { c_shot_curve: 60 }; s.me.sp.cry = 3; s.teach.done = ['T21', 'T23'];
    eq([AB.spPend(s), AB.buySp(s, 'c_shot_ground').code, AB.pickCry(s, 1).code, AB.pickSp(s, 'c_dribble_dash@ice', 'second').code, AB.spChoices(s, 'second'), AB.lessonsFor(s).some((L) => L.sp)], [[], 'off', 'off', 'off', [], false], 'switched off: nothing opens');
    eq([Object.keys(AB.spDef(s)), Object.keys(AB.spDef(s).specials)], [['specials', 'spPow'], ['shot']], 'and only the first one plays'); eq(Object.keys(AB.spChoices(s)[0]), ['id', 'name', 'desc'], 'the list of the old kind');
    ok(!('master' in M.kickoff(s).intent.context.career) && typeof M.kickoff(s).intent.context.career.sp === 'string', 'the context of the old kind');
    return;
  }
  for (const [preset, one, two] of roles) {
    const tag = preset, s14 = born(preset, 77, 14), s15 = born(preset, 77, 15), kinds = two.map((id) => AB.lessonOf(id).sp), late = (s) => { const x = cp(s); x.me.lv = 28; return x; };
    ok(!AB.lessonsFor(s14).some((L) => L.sp) && AB.spChoices(s14).length === 3 && Object.keys(AB.spChoices(s14)[0]).length === 3, `${tag}: nothing new before level 15`); eq([AB.buySp(s14, SP_KINDS[one].shop[0]).code, AB.pickSp(s14, AB.spChoices(s15)[0].id, 'second').code], ['locked', 'need'], `${tag}: locked before 15`);
    eq(AB.lessonsFor(s15).slice(0, 2).map((L) => L.id).sort(), two, `${tag}: both lessons stand in front at 15`); eq([AB.spChoices(s15, 'second'), AB.spPend(s15), Object.keys(AB.spDef(s15).specials)], [[], [], [one]], `${tag}: nothing is lent`);
    const busy = cp(s15); busy.teach.on = 'T04'; eq([AB._startLesson(busy), busy.teach.on], ['', 'T04'], `${tag}: the lesson I take is not stopped`); const free = cp(s15), first = AB._startLesson(free); eq([!!first && !two.includes(first), LO.spWaits(free), LO.spWaits(busy)], [true, true, true], `${tag}: with two open the game never chooses for me, an ability lesson starts and the screen keeps telling`);
    const all = cp(s15); all.teach.done = DL.LESSONS.map((L) => L.id); eq([AB._startLesson(all), all.teach.on, LO.spWaits(all)], ['', '', true], `${tag}: nothing else to learn: it waits for me`);
    for (const id of two) eq([LO.spWaits(LO.setLesson(free, id).state), LO.lessonNow(LO.setLesson(free, id).state).id], [false, id], `${tag} ${id}: chosen, nothing to tell`);
    eq([AB.spWhere(s15), ...[0, 1].map((k) => { const x = lesson(s15, two[k])[0]; return AB.spWhere(AB.pickSp(x, AB.spChoices(x, 'second')[0].id, 'second').state); })], [one, ...kinds.map((k) => ['shot', 'dribble', 'defense'].filter((q) => q === one || q === k).join('.'))], `${tag}: the sentence names what I wear`);
    for (const id of two) eq(AB.lessonNeed(s15, AB.lessonOf(id)), AB.lessonOf(id).n[s15.me.role], `${tag} ${id}: no half price`);
    ok(s15.teach.first === true && LO.setLesson(s15, two[1]).ok && LO.lessonCtx(LO.setLesson(s15, two[1]).state).sp === kinds[1], `${tag}: I can choose either`);
    // 하나를 세다 말고 다른 하나를 끝낸다
    const [half] = lesson(s15, two[0], 1), [done, r] = lesson(half, two[1]);
    eq([r.sp, r.done, r.a, done.teach.first, done.teach.done.at(-1)], [kinds[1], '', r.b, true, two[1]], `${tag}: finished, nothing learned yet, the first lesson is still half price`); ok(r.next && !AB.lessonOf(r.next).sp, `${tag}: an ability lesson goes on`);
    eq([AB.spPend(done), AB.lessonsFor(done).some((L) => L.sp), done.teach.n[two[0]], LO.setLesson(done, two[0]).code], [[kinds[1]], false, 1, 'need'], `${tag}: one choice waits, the other lesson is closed and keeps its count`);
    eq(LO.lessonList(done).filter((x) => x.sp).map((x) => [x.id, x.sp, x.done]), [[two[1], kinds[1], true]], `${tag}: it stands among the finished ones`);
    if (SHIP.third) eq([AB.lessonsFor(late(done)).filter((L) => L.sp).map((L) => L.id), LO.lessonList(late(done)).find((x) => x.id === two[0]).a], [[two[0]], 1], `${tag}: level 28 opens it again with its count`);
    else eq([AB.lessonsFor(late(done)).some((L) => L.sp), LO.setLesson(late(done), two[0]).code, AB.slotOpen(late(done), 'sp3')], [false, 'need', false], `${tag}: the third slot is locked, level 28 opens nothing`);
    if (SHIP.third) { const x = late(done); x.teach.on = ''; eq([AB._startLesson(x), LO.spWaits(x)], [two[0], false], `${tag}: only one left at 28: it starts by itself`); }
    const stuck = cp(done); stuck.teach.on = two[0]; eq(LO.lessonNow(stuck), null, `${tag}: a closed lesson is not taken`); ok(AB._startLesson(stuck) && stuck.teach.on !== two[0], `${tag}: and does not hold the place for ever`);
    // 고르기
    const list = AB.spChoices(done, 'second'); eq([list.length, list.every((x) => x.how === 'pick' && x.price === 0 && kindOf(x.id) === kinds[1]), SP_KINDS[kinds[1]].best[done.me.role] === baseId(list[0].id)], [3, true, true], `${tag}: three to choose from, the advised one first`);
    eq([AB.buySp(done, SP_KINDS[kinds[1]].shop[0]).code, AB.pickSp(done, AB.spChoices(done)[0].id, 'second').code, AB.spChoices(done, 'third')], ['locked', 'same', []], `${tag}: buying waits for the choice`);
    const got = AB.pickSp(done, list[1].id, 'second').state; eq([got.me.sp.slots.second, got.me.sp.known[baseId(list[1].id)], AB.spPend(got), S.migrate(cp(got)).fixed], [list[1].id, 1, [], []], `${tag}: learned, once`);
    const def = AB.spDef(got); eq([Object.keys(def.specials).sort(), Object.values(def.spPow), 'cry' in def], [[one, kinds[1]].sort(), [62, 58], false], `${tag}: two kinds play`);
    const k = M.kickoff(got).intent.context.career; eq([k.sp.length, Object.values(k.master), k.spNew.sort()], [2, [1, 1], [one, kinds[1]].sort()], `${tag}: the match knows both`); ok(PD.validateDef ? PD.validateDef(M.kickoff(got).intent.config.home.lineup[k.mySlot]).ok !== false : true, `${tag}: a sound player`);
    if (!SHIP.third) {      // 잠근 셋째 칸: 레벨이 올라도, 저장에 셋이 들어 있어도 경기에는 둘만 나간다. 그 칸은 저장에 그대로 남는다
      let s = late(got); s.wallet.coin = 18000; let n = 0; for (const K of Object.values(SP_KINDS)) for (const b of [...K.learn, ...K.shop]) { const x = AB.buySp(s, b); if (x.ok) { n += 1; s = x.state; } }
      eq([n, s.wallet.coin, S.migrate(cp(s)).fixed, Object.keys(AB.spDef(s).specials).length], [6, 18000 - 6 * 1800, [], 2], `${tag}: coins buy the two kinds I have, no third`);
      const spare = AB.spChoices(s, 'second')[0].id, held = cp(s), third = `${SP_KINDS[AB.lessonOf(two[0]).sp].learn[0]}@water`; Object.assign(held.me.sp.slots, { third, at3: 1 }); held.me.sp.known[baseId(third)] = 7;
      eq([AB.pickSp(s, spare, 'third').code, AB.spChoices(held, 'third'), AB.pickSp(held, '', 'third').code], ['off', [], 'off'], `${tag}: nothing can be put there`);
      const def = AB.spDef(held), m = S.migrate(cp(held)); eq([Object.keys(def.specials).length, 'kiMul' in def, m.fixed, m.doc.me.sp.slots.third, M.kickoff(held).intent.context.career.sp.length], [2, false, [], third, 2], `${tag}: a third one in the save waits, untouched`);
      eq([AB.spTop(s, AB.spChoices(s)[0].id), AB.spTop(s, s.me.sp.slots.second)], [70, 66], `${tag}: the try-out is as strong as the slot can get`);
      continue;
    }
    // 코인: 모두 채우면 열 가지, 18,000
    let rich = late(got); rich.wallet.coin = 18000 + 1; { const [x] = lesson(rich, two[0]); rich = AB.pickSp(x, AB.spChoices(x, 'third')[0].id, 'third').state; }
    eq([Object.keys(AB.spDef(rich).specials).length, new Set(Object.values(AB.spDef(rich).specials).map(EL)).size], [3, 3], `${tag}: three kinds, three elements play`); { const d = AB.spDef(rich); eq([Object.values(d.spPow), d.kiMul, 'kiMul' in def, M.kickoff(rich).intent.config.home.lineup[k.mySlot].kiMul], [[62, 58, 58], 0.9, false, 0.9], `${tag}: three fill slower, two do not`); const v = PD.validateDef(M.kickoff(rich).intent.config.home.lineup[k.mySlot]); eq([v.ok, v.errors], [true, []], `${tag}: the match takes the player with three`); eq([AB.spTop(rich, AB.spChoices(rich)[0].id), AB.spTop(rich, rich.me.sp.slots.third)], [70, 66], `${tag}: the try-out is as strong as the slot can get`); }
    let n = 0; for (const K of Object.values(SP_KINDS)) for (const b of [...K.learn, ...K.shop]) { const x = AB.buySp(rich, b); if (x.ok) { n += 1; ok(x.cost === 1800 && Object.values(AB.spDef(x.state).specials).some((y) => baseId(y) === b), `${tag} ${b}: bought and worn`); rich = x.state; } }
    eq([n, rich.wallet.coin, S.migrate(cp(rich)).fixed], [10, 1, []], `${tag}: ten for 18,000`); eq(['drop', 'giant', 'vanish'].map((x) => AB.buySp({ ...rich, wallet: { coin: 9999 } }, 'c_shot_' + x).code), ['unknown', 'unknown', 'unknown'], `${tag}: never for sale`);
    eq(AB.buySp({ ...got, wallet: { ...got.wallet, coin: 1799 } }, SP_KINDS[one].shop[0]).code, 'coin', `${tag}: a coin short`);
    for (const slot of ['second', 'third']) { const l = AB.spChoices(rich, slot); eq([l.length, l.every((x) => x.how === 'have')], [5, true], `${tag} ${slot}: all five`); let x = rich; for (const y of l) { const z = AB.pickSp(x, y.id, slot); ok(z.ok || z.code === 'using', `${tag}: change any time`); if (z.ok) x = z.state; } }
    const bare = AB.pickSp(rich, '', 'third').state; eq('kiMul' in AB.spDef(bare), false, `${tag}: an empty slot gives the pace back`); eq([Object.keys(AB.spDef(bare).specials).length, 'at3' in bare.me.sp.slots, AB.pickSp(bare, '', 'third').code, AB.spPend(bare), AB.spChoices(bare, 'third').length], [2, false, 'using', [], 5], `${tag}: a slot can be left empty`);
  }
  // 첫째 칸: 처음 셋은 한 시즌에 한 번, 산 것은 언제든, 산 것에서 돌아오는 일은 세지 않는다
  let s = born('striker', 5, 15); const [a, b, c] = AB.spChoices(s).map((x) => x.id); s = AB.pickSp(s, a).state; s.season.n = 2; s.wallet.coin = 4000; s = AB.buySp(s, 'c_shot_ground').state;
  eq([baseId(s.me.sp.slots.first), s.me.sp.slots.base, s.me.sp.slots.turn], ['c_shot_ground', a, undefined], 'bought and worn'); const back = AB.pickSp(s, a).state; eq([back.me.sp.slots.first, back.me.sp.slots.base, back.me.sp.slots.turn], [a, undefined, undefined], 'coming back is no change');
  const turned = AB.pickSp(s, b).state; eq([turned.me.sp.slots.turn, AB.pickSp(turned, c).code, AB.pickSp(turned, s.me.sp.slots.first).ok, AB.pickSp(AB.pickSp(turned, s.me.sp.slots.first).state, c).code], [2, 'done', true, 'done'], 'another of the first three is the change of this season');
  const lent = born('striker', 6, 15); lent.wallet.coin = 1800; const l2 = AB.buySp(lent, 'c_shot_split').state; ok(AB.pickSp(l2, AB.spChoices(l2)[2].id).ok, 'who never chose may still choose'); ok(AB.spNew(l2, l2.me.sp.slots.first) && !AB.spNew(turned, 'c_shot_blast@fire') === false, 'a bought one is new until it is used');
  // 같은 종류가 둘: 저장은 그대로, 경기에는 앞의 것만. 숙련 · 구호
  const same = cp(back); same.me.sp.slots.second = b; eq([Object.values(AB.spDef(same).specials), S.migrate(cp(same)).doc.me.sp.slots.second, M.kickoff(same).intent.context.career.sp], [[a], b, a], 'two of a kind');
  const old = cp(turned); old.me.sp.slots.second = 'c_dribble_dash@ice'; old.teach.done.push('T21'); old.me.sp.known = { c_shot_curve: 4, c_dribble_dash: 29 };
  const k = M.kickoff(old), post = M.applySummary(k.state, report(k, {}, null, { sp: 3, spBy: { shot: 1, dribble: 2, defense: 9, save: 9 } }), k.intent.context.career).state; eq(post.me.sp.known, { c_shot_curve: 5, c_dribble_dash: 31 }, 'uses are counted by kind');
  eq([AB.spLevel(post, 'c_dribble_dash'), AB.spMaster(post, 'c_dribble_dash'), AB.spMaster(post, 'c_shot_curve'), Object.values(AB.spDef(post).spPow)], [3, 4, 2, [66, 66]], 'mastery'); eq([AB.pickCry(old, 1).code, AB.pickCry(post, 13).code, AB.pickCry(post, 0).code], ['need', 'unknown', 'using'], 'a cry needs stage four');
  const loud = AB.pickCry(post, 6).state; eq([AB.spDef(loud).cry, M.kickoff(loud).intent.config.home.lineup[3].cry], [{ dribble: '끝이다!' }, { dribble: '끝이다!' }], 'my cry, only on the stage-four one'); eq(Object.keys(AB.spDef(AB.pickCry(loud, 0).state)), ['specials', 'spPow'], 'and off again');
  ok(!M.kickoff(loud).intent.config.away.lineup.some((d) => Object.values(d.specials || {}).some(Boolean) || d.abil), 'a player with specials only does not arm the other side');
  // 레벨이 오른 날의 소식
  const up = born('striker', 9, 15); eq([AB._slots(cp(up), 14), AB._slots(cp(up), 15)], [['sp2'], []], 'the slot opened by this match is told, an older one is not');
  const kp = born('keeper', 9, 28); eq([AB.lessonsFor(kp).length, AB.spPend(kp), AB.buySp(kp, 'c_save_wall').code === 'have', AB.spChoices(kp, 'second'), AB.pickSp(kp, AB.spChoices(kp)[0].id, 'second').code], [0, SHIP.gk ? ['save'] : [], true, [], 'off'], 'a keeper has one slot and no lesson');
  if (SHIP.gk) { let g = AB.pickSp(kp, AB.spChoices(kp)[0].id).state; for (const n of SHIP.third ? [1, 2] : [1]) { eq(AB.spPend(g), ['save'], `keeper: choice ${n + 1}`); g = AB.pickSp(g, AB.spChoices(g).find((x) => x.how === 'pick').id).state; } eq([AB.spPend(g), Object.keys(g.me.sp.known).length], [[], SHIP.third ? 3 : 2], 'keeper: a save for every open slot'); g.season.n = 4; for (const x of AB.spChoices(g)) { const z = AB.pickSp(g, x.id); ok(z.ok || z.code === 'using', 'keeper: change before any match'); if (z.ok) g = z.state; } }
});

section('names of a season (GROW_SPEC 6.3) and the body of the first day (9.4)', () => {
  const s = born('striker', 12); eq([s.names, S.LEVEL >= 5 ? [s.me.rebuild, s.me.body] : 0], [SHIP.names ? PE.PEOPLE.v : undefined, S.LEVEL >= 5 ? [2, { at: null }] : 0], 'a new career');
  const old = cp(s); delete old.names; const k = M.kickoff(old), sq = G.mySquad(old).map((x) => x.name); eq([k.state.names, S.migrate(cp(old)).doc.names, G.mySquad(S.migrate(cp(old)).doc).map((x) => x.name)], [undefined, undefined, sq], 'opening and playing never writes it');
  const far = cp(s); far.names = 9; eq([S.migrate(cp(far)).doc.names, G.mySquad(far).map((x) => x.name)], [9, G.mySquad({ ...far, names: PE.PEOPLE.v }).map((x) => x.name)], 'a later table reads as mine and is kept');
  if (S.LEVEL < 5) return;
  const day = cp(s); delete day.me.body; day.me.rebuild = 0; day.need = 4; const m = S.migrate(day); eq([m.doc.me.body, m.doc.me.rebuild, m.fixed], [{ at: s.me.attr }, 1, []], 'an older player keeps the attributes of the day'); eq(S.migrate(cp(m.doc)).doc, m.doc, 'only once');
  const grown = GR.spendAp({ ...cp(m.doc), me: { ...cp(m.doc.me), ap: 3 } }, ATTRS.map((x) => (x === 'heading' || x === 'stamina' ? 1 : 0))); ok(grown.ok && S.migrate(cp(grown.state)).doc.me.body.at.join() === s.me.attr.join() && S.migrate(cp(grown.state)).fixed.length === 0, 'heading and stamina take points and stay');
});

const PLAN = BO.rebuildPlan(born('striker', 1).me, { height: 190, weight: 90, foot: 'L' }), planned = PLAN.start.join() !== PLAN.attr.join() || PLAN.give > 0 || PLAN.keep.join() !== PLAN.attr.join();
if (!SHIP.body || !planned) console.log('     G8 (body once more): waits for SHIP.body and rebuildPlan of career/body.js');
else section('the body once more (G8): nothing is lost, nothing twice', () => {
  const SAV = path.join(ROOT, 'tools/career/saves'), docs = fs.readdirSync(SAV).filter((x) => /^(t\d+|next2?)\.json$/.test(x)).flatMap((f) => Object.entries(JSON.parse(fs.readFileSync(path.join(SAV, f), 'utf8'))).map(([n, d]) => [f + ' ' + n, d])), r = R.hashRng('g8');
  const made = Array.from({ length: 1000 }, (_, i) => ['made ' + i, i]);
  for (const [name, doc] of [...docs, ...made]) {
    let st = typeof doc === 'number' ? null : S.migrate(doc).doc;
    if (!st) { let d = null; for (let q = doc * 7; !d; q++) { const x = S.randomDraft(q); if (S.checkDraft(x).ok) d = x; } st = S.createCareer(d, doc); st.me.rebuild = 1; st.me.lv = 1 + (doc % 40); st.me.attr = st.me.attr.map((v) => Math.min(99, v + R.randInt(r, 0, 25))); st.me.body = { at: st.me.attr.slice() }; }
    if (!st.me || st.me.rebuild !== 1) continue;
    const cap = GR.attrCap(st.me.lv), total = sum(st.me.attr) + st.me.ap, at = JSON.stringify(st.me.body); let bad = '';
    for (let q = 0; q < (typeof doc === 'number' ? 3 : 200) && !bad; q++) {
      const height = R.randInt(r, 160, 200), [lo, hi] = A.weightRange(height), body = { height, weight: R.randInt(r, lo, hi), foot: ['R', 'L', 'B'][q % 3] }, P = BO.rebuildPlan(st.me, body);
      if (!CB.create.foot[body.foot]) continue;
      if (!P.attr.every((v, i) => Number.isInteger(v) && v >= 1 && v <= Math.max(99, st.me.attr[i]) && v <= Math.max(cap, st.me.attr[i]))) bad = `limits ${JSON.stringify([body, P.attr])}`;
      const pts = P.attr.map((v, i) => v - P.keep[i]), mix = P.keep.map(() => 0), room = (i) => Math.max(0, Math.min(CB.create.perAttr, cap - P.keep[i]) - mix[i]);      // 추천, 아무렇게나 나눈 것, 반만 쓰고 남긴 것
      for (let left = q % 3 === 2 ? P.give >> 1 : P.give, n = 0; left > 0 && n < 999; n++) { const i = R.randInt(r, 0, 12), v = Math.min(left, room(i), R.randInt(r, 1, 9)); mix[i] += v; left -= v; }
      const x = BO.applyRebuild(st, body, [undefined, pts, mix][q % 3 ? 2 : (q / 3) % 2]); if (!x.ok) { bad = 'refused ' + x.code; break; }
      if (sum(pts) > P.give || BO.applyRebuild(st, body, P.keep.map((v, i) => (i ? 0 : P.give + 1))).ok || BO.applyRebuild(st, body, P.keep.map((v, i) => (i ? 0 : -1))).ok) bad = 'takes points that are not there';
      if (sum(x.state.me.attr) + x.state.me.ap !== total) bad = `sum ${sum(x.state.me.attr) + x.state.me.ap} != ${total}`; if (JSON.stringify(x.state.me.body) !== at) bad = 'at moved'; if (BO.applyRebuild(x.state, body, pts).code !== 'done') bad = 'twice';
      if (q % 40 === 0 && !(S.validateCareer(x.state).ok && S.migrate(cp(x.state)).fixed.length === 0)) bad = 'save';
    }
    ok(!bad, `${name}: ${bad}`);
  }
});

section('texts: every key the rules hand out exists; no stray marks', () => {
  const X = TEXTS;
  ok(Object.keys(TXM.TEXT_MISSIONS).every((k) => !(k in TXT.TEXT_CAREER)), 'the two tables of texts do not overlap');
  const need = [...ATTRS.map((k) => `career.attr.${k}`), ...CB.train.drills.map((x) => `career.drill.${x.id}`), ...CBM.ROLES.map((k) => `career.role.${k}`), ...CB.create.weight.map((x) => `career.body.${x.id}`),
    ...['first', 'lv', 'attr', 'cap', 'easier', 'bank', 'news'].map((k) => `career.note.${k}`), ...['up', 'skip', 'same', 'stay', 'promo', 'safe'].map((k) => `career.offer.${k}`), ...['base', 'result', 'draw', 'contrib', 'mvp', 'mission', 'special'].map((k) => `career.pay.${k}`),
    ...['empty', 'chars', 'mixed', 'short', 'long', 'word', 'hero', 'real', 'back', 'backLong'].map((k) => `career.name.err.${k}`), ...['book', 'join', 'renew', 'up'].map((k) => `career.sign.${k}`),
    ...DM.MATCH_MISSIONS.flatMap((m) => CBM.ROLES.filter((role) => MI.missionInfo(m.id, role, 60)).flatMap((role) => { const x = MI.missionInfo(m.id, role, 60); return [x.key, x.short, ...(x.how ? [x.how] : [])]; }))];
  for (const k of need) ok(typeof X[k] === 'string' && X[k].length > 0, `text ${k}`);
  for (const [k, v] of Object.entries(X)) ok(!/[·—→★]|월드컵/.test(v) && (v === v.trim() || k.startsWith('career.body.unit.')), `text ${k}: ${v}`);
  for (const f of ['N0', 'N1', 'N2']) for (const kind of ['join', 'stay', ...(f !== 'N0' ? ['up'] : [])]) for (const role of CBM.ROLES) for (const nation of ['kor', 'bra']) {
    const list = NT.HEADLINES[f].filter((x) => (x.kind || 'join') === kind && (!x.roles || x.roles.includes(role)));
    ok(list.length >= (kind === 'join' ? 6 : 2), `${f} ${kind} ${role} ${nation} headlines ${list.length}`);
  }
  for (const f of ['N0', 'N1', 'N2']) for (const x of [...NT.HEADLINES[f], ...NT.BODIES[f]]) {
    ok(!/[·—]|월드컵/.test(x.t), `news ${x.t}`);
    ok(!/\{\w+\}(으로|로|가|이|을|를|은|는|와|과)(?![가-힣])/.test(x.t), `news: a fixed particle after a slot, write {slot|…} instead: ${x.t}`);
  }
});

section('purity: src/career has no DOM, clock, Math.random, Korean text or loose imports', () => {
  const dir = path.join(ROOT, 'src/career');
  for (const f of fs.readdirSync(dir)) {
    const code = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
    ok(!/Math\.random|\bDate\b|performance\.|\bdocument\b|\bwindow\b|localStorage|setTimeout|from '.*three/.test(code), `${f} is pure`);
    ok(!/['"`][^'"`\n]*[\uAC00-\uD7A3]/.test(code), `${f} has no Korean strings`);
    for (const m of code.matchAll(/from '([^']+)'/g)) ok(/^(\.\/|\.\.\/data\/|\.\.\/core\/rng\.js)/.test(m[1]), `${f} imports ${m[1]}`);
  }
});

for (const f of fails.slice(0, 30)) console.log('  FAIL ' + f);
console.log(`career_proof: ${pass} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
