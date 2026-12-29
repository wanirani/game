#!/usr/bin/env node
// tools/career/cup_proof.mjs — 골이야컵이 저장을 망가뜨리지 않고, 끝까지 가고, 적힌 대로 주는가 (docs/TOP_SPEC.md 15.5 · 19 의 K13). 담당 가.
//   node tools/career/cup_proof.mjs [--seeds 1000] [--from 0] [--part draw|season|open|sign|rest|wish|guard|level|skip|pay|plan|swap|medal|title|broken|stake] [-v]
// 여는 리그가 늘면(OPEN_TIER 4 · 5) 그 단계까지 함께 본다: 열두 구단의 일정(plan)은 그때부터 있다.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), on = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = Number(arg('seeds', 1000)), FROM = Number(arg('from', 0)), ONLY = arg('part', '');
const [S, SE, M, T, C, QU, ST, BK, L, { SB, WISHES }, { FB }, { CB }, R, G] = await Promise.all(['src/career/state.js', 'src/career/season.js', 'src/career/match.js', 'src/career/transfer.js', 'src/career/cup.js', 'src/career/quest.js', 'src/career/stake.js',
  'src/career/book.js', 'src/data/career/leagues.js', 'src/data/career/season_balance.js', 'src/data/career/foe_balance.js', 'src/data/career/career_balance.js', 'src/career/rng.js', 'src/career/gen.js'].map(on));
const { SPECIALS } = await on('src/data/career/specials.js'), LP = await on('src/career/loop.js'), LT = (await on('src/data/career/loop.js')).TITLES || [];
const J = JSON.stringify, cp = (x) => JSON.parse(J(x)), same = (a, b) => J(a) === J(b);
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) pass += 1; else fail += 1; if (!ok || process.argv.includes('-v')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${info !== '' ? ': ' + info : ''}`); return ok; };
/** 여러 씨앗을 도는 검사: 어긋난 것을 세고 처음 하나를 보인다 */
const tally = () => { const bad = new Map(); return { bad: (what, info) => { const x = bad.get(what); if (x) x.n += 1; else bad.set(what, { n: 1, info }); }, end: (name, n) => check(`${name} (${n})`, !bad.size, [...bad].map(([k, x]) => `${k} ×${x.n} [${x.info}]`).join(' · ')) }; };
const part = (id, name, fn) => { if (ONLY && ONLY !== id) return; console.log('── ' + name); fn(); };

const ROLES = ['FW', 'MF', 'DF', 'GK'], DRAFT = Object.fromEntries(S.presetIds().map(S.presetDraft).map((d) => [d.role, { ...d, name: '가온', nameEn: 'GAON' }]));
const TIERS = L.LEAGUES.map((l) => l.tier).filter((t) => t >= SB.cup.from);
const league = (s, tier) => s.leagues[L.leagueOfTier(tier).find((l) => s.leagues[l.id]).id];
/** 가온의 저장을 그 단계의 구단에 세운다: 동네의 한 시즌을 기권으로 닫고, 그 구단의 제안에 진짜로 서명한다 */
function at(tier, seed, { role = ROLES[seed % 4], card = null, wish = false } = {}) {
  let s = T.joinClub(S.createCareer(DRAFT[role], seed), L.clubsOf('kr_l6')[seed % 8]).state;
  while (!SE.seasonOver(s)) { const k = M.kickoff(s); s = M.applyForfeit(k.state, k.intent.context.career).state; }
  return sign(s, tier, seed, { card, wish });
}
/** 끝난 시즌에서 그 단계의 구단 하나로 옮긴다 */
function sign(s, tier, seed, { card = null, wish = false } = {}) {
  const x = cp(s), moving = new Set(SE.swaps(x).flatMap((m) => [m.up, m.down])), stay = league(x, tier).clubs.filter((id) => !moving.has(id) && id !== x.club.id), club = stay[seed % stay.length];
  const o = { club, tier, kind: tier > x.club.tier ? 'promo' : 'join', wage: CB.tiers[tier].W, fee: 0 };
  x.season.end.offers = [o]; x.season.end.pick = 0;
  return T.acceptOffer(x, 0, { card, pick: wish ? T.wishesOf(x, o)[seed % 3] : null }).state;
}
const REC = () => ({ goals: 0, assists: 0, shots: 0, passes: 3, steals: 1, hits: 0, knockdowns: 0, saves: 0, clashWins: 0, perfectDodges: 0 });
/** 정한 점수의 요약. how 'golden' 골든골 | 'on' 판정 */
function summaryOf(ctx, [gf, ga], how = null, win = gf > ga) {
  const players = Array.from({ length: 10 }, (_, id) => ({ id, heroId: null, team: id < 5 ? 0 : 1, rec: REC(), mvp: 0 })), me = players[ctx.mySlot], who = players[ctx.mySlot === 0 ? 3 : ctx.mySlot].rec;
  Object.assign(who, { goals: gf, shots: gf + 2, passes: 9 }); me.rec.steals += 3;
  const goals = Array.from({ length: gf }, (_, i) => ({ tick: 600 + i * 300, half: how === 'golden' && win && i === gf - 1 ? 3 : 1, team: 0, by: ctx.mySlot === 0 ? 3 : ctx.mySlot, assist: -1, kind: 'normal', foot: 'R' }));
  return { score: [gf, ga], winner: gf === ga && how === null ? -1 : win ? 0 : 1, golden: how !== null, judged: how === 'on', ticks: 7200, players, goals, events: [], timeline: [], mvp: 0, teams: [{ onTarget: win ? 5 : 1, shots: 6, goals: gf }, { onTarget: win ? 1 : 5, shots: 6, goals: ga }] };
}
/** 오늘의 경기 하나: preview → kickoff → applySummary. want 'W' | 'L' | 'golden' | 'lost' 골든골을 먹었다 | 'on' 판정승 | 'out' 판정패 | 'D' | 'F' 기권 */
function play(s, want, see = null) {
  const pre = M.preview(s), k = M.kickoff(s), ctx = cp(k.intent.context.career);
  if (see) see(pre, k);
  if (want === 'F') return M.applyForfeit(k.state, ctx);
  const [score, how, win] = { W: [[2, 0]], L: [[0, 2]], D: [[1, 1]], golden: [[2, 1], 'golden'], lost: [[1, 2], 'golden'], on: [[1, 1], 'on', true], out: [[1, 1], 'on', false] }[want];
  const r = M.applySummary(k.state, summaryOf(ctx, score, how, win ?? score[0] > score[1]), ctx);
  if (!r.ok) throw new Error(`the result was refused (${want}, round ${s.season.round})`);
  return r;
}
const open = (d) => { const m = S.migrate(cp(d)); if (!m.ok) throw new Error('refused: ' + J(m.errors)); return m; };
const ranks = (s) => L.LEAGUES.map((l) => SE.standings(s, l.id));

// ── 1. 대진 (3.2) ─────────────────────────────────────────────────────────────

part('draw', '대진: 여덟 구단, 자리의 수, 두 번 뽑아도 같다, 날, 관중, 세기', () => {
  for (const tier of TIERS) {
    const t = tally(), met = {}, up = { n: 0, k: 0 };
    let homes = 0, says = {}, sps = new Set();
    const base = Array.from({ length: 8 }, (_, i) => at(tier, i + 1));
    for (let i = FROM; i < FROM + SEEDS; i++) {
      const s = cp(base[i % 8]); s.seed = R.hash('cup_proof', tier, i) >>> 0; s.me.role = ROLES[i % 4];
      const rng = J(s.rng), days = SB.cup.days[SE.roundCount(s)];
      C._drawCup(s, days);
      const c = s.season.cup, again = cp(s); C._drawCup(again, days);
      const tiers = c.field.map((id) => L.getLeague(G.leagueOf(s, id)).tier), seats = SB.cup.seats[L.OPEN_TIER], f = C.cupFixture({ ...s, season: { ...s.season, round: c.due[0] } });
      if (new Set(c.field).size !== 8 || c.field[0] !== s.club.id) t.bad('구단 여덟', J(c.field));
      if (Object.keys(seats).some((k) => tiers.filter((x) => x === Number(k)).length !== seats[k])) t.bad('리그마다의 자리', J(tiers));
      if (!same(again, s)) t.bad('두 번 뽑으면 다르다', i);
      if (J(s.rng) !== rng) t.bad('저장의 난수를 썼다', i);
      if (!(c.due[0] < c.due[1] && c.due[1] < c.due[2] && c.due[2] < SE.roundCount(s))) t.bad('컵의 날', J(c.due));
      const rest = c.field.slice(2).map((id) => G.clubOvr(s, id));
      if (rest[2] < Math.max(...rest)) t.bad('가장 강한 구단이 내 반대쪽 줄에 없다', J(rest));
      if (!SPECIALS.some((m) => m.id === c.sp && m.when === 'cup')) t.bad('컵의 스페셜', c.sp);
      const [lo, hi] = CB.tiers[f.tier].crowd, real = G.clubOvr(s, f.opp) + f.boost, ours = G.clubOvr(s, s.club.id), [a, b] = G.cupForce(tier, 0).band;
      if (!(f.crowd >= lo && f.crowd <= hi) || !f.venue) t.bad('관중과 구장', J(f));
      if (real < ours + a - 0.02 || real > ours + b + 0.02) t.bad('상대의 띠', J([real, ours]));
      if (f.home !== (tiers[1] === tier ? f.home : tier < tiers[1])) t.bad('낮은 리그의 홈이 아니다', J([tier, tiers[1], f.home]));
      if (tiers[1] === tier) { up.n += 1; up.k += f.home ? 1 : 0; }
      met[tiers[1]] = (met[tiers[1]] || 0) + 1; homes += f.home ? 1 : 0; says[f.say] = (says[f.say] || 0) + 1; sps.add(c.sp);
    }
    t.end(`T${tier}: 씨앗마다의 대진`, SEEDS);
    const W = SB.cup.foe[tier], known = Object.keys(SB.cup.seats[L.OPEN_TIER]).map(Number), all = known.reduce((x, k) => x + W[k], 0), off = known.map((k) => Math.abs((met[k] || 0) / SEEDS - W[k] / all));
    if (SEEDS >= 500) check(`T${tier}: 8강 상대의 리그가 적힌 무게로 나온다`, Math.max(...off) < 0.05, J(met));
    console.log(`     T${tier}: 8강 상대의 단계 ${J(met)} · 홈 ${(homes * 100 / SEEDS).toFixed(0)}% (같은 리그끼리 ${(up.k * 100 / Math.max(1, up.n)).toFixed(0)}%) · 말 ${J(says)} · 스페셜 ${[...sps].sort().join(' ')}`);
  }
  for (const tier of [0, 1]) { const s = tier ? sign((() => { let x = T.joinClub(S.createCareer(DRAFT.FW, 5), L.clubsOf('kr_l6')[0]).state; while (!SE.seasonOver(x)) x = play(x, 'F').state; return x; })(), 1, 3) : T.joinClub(S.createCareer(DRAFT.FW, 5), L.clubsOf('kr_l6')[0]).state; check(`T${tier}: 컵이 없다`, s.season.cup === null && C.dayOf(s).kind === 'league' && C.cupBoard(s) === null); }
});

// ── 2. 시즌이 끝까지 간다 ─────────────────────────────────────────────────────────

const ENDS = [['W', 'W', 'W'], ['W', 'W', 'L'], ['W', 'L'], ['L'], ['golden', 'on', 'W'], ['W', 'golden', 'out'], ['W', 'lost'], ['F'], ['on', 'F'], ['W', 'W', 'golden'], 'rest'];
const WIN = { 2: 4, 3: 6, 4: 6, 5: 6 };      // 우승의 상금(W): 떡케이크만 4 (13.3 의 차례)
const PAY = (x, W, tier) => { if (x === 'rest') return 0; const lost = x.findIndex((w) => 'LFout lost'.includes(w) && w !== 'on'); return Math.round(W * (lost < 0 ? WIN[tier] : [0, SB.cup.pay.semi, SB.cup.pay.second][lost])); };
part('season', '이겨도 져도 쉬어도 시즌이 끝나고, 시계가 뒤로 가지 않고, 언제 닫아도 같은 문서로 열린다', () => {
  for (const tier of TIERS) {
    const t = tally(), n = Math.ceil(SEEDS / TIERS.length); let games = 0, cups = 0; const marks = [0, 0, 0, 0, 0];
    for (let i = FROM; i < FROM + n; i++) {
      const way = ENDS[i % ENDS.length], W = CB.tiers[tier].W, r = R.hashRng('season', tier, i);
      let s = at(tier, i + 1), clock = QU.clockOf(s), coin = 0, stage = 0, gold = 0;
      const days = C.calendarOf(s), seen = [];
      while (!SE.seasonOver(s)) {
        const d = C.dayOf(s), before = s;
        seen.push(d.kind === 'cup' ? 'c' + d.stage : 'l' + d.round);
        if (d.kind === 'cup' && way === 'rest') { const x = C.restCup(s); if (!x.ok) t.bad('쉴 수 없다', i); s = x.state; if (C.dayOf(s).kind !== 'league') t.bad('쉬었는데 컵의 날', i); seen.pop(); for (let k = 0; k < 3; k++) if (s.season.cup.due[k] >= s.season.round) seen.rest = true; continue; }
        const want = d.kind === 'cup' ? way[d.stage] : ['W', 'D', 'L'][Math.floor(R.rand(r) * 3)];
        const x = play(s, want, (pre, k) => {
          const c = k.intent.context.career, cfg = k.intent.config;
          if (!same(cp(k.intent), k.intent)) t.bad('의도가 JSON 으로 오가지 않는다', i);
          if (d.kind === 'cup' ? !cfg.options.golden || !pre.cup || pre.missions.length || c.mission !== null || c.pay !== 0 || !c.cup || c.cup.stage !== d.stage || k.intent.context.venue.cup !== d.stage || pre.swap || (d.stage === 2) !== (pre.home === null) || (d.stage === 2) !== Boolean(k.intent.context.venue.neutral) : cfg.options.golden || pre.cup || pre.missions.length !== 3 || c.cup) t.bad('오늘의 경기', J([d, cfg.options, c.cup]));
          if (cfg.home.squad && cfg.home.squad.length !== 5) t.bad('다섯 명', i);
        });
        s = x.state; games += 1;
        const now = QU.clockOf(s);
        if (now < clock) t.bad('시계가 뒤로 갔다', `${clock} → ${now}`);
        clock = now;
        if (d.kind === 'cup') {
          cups += 1; stage += 1;
          const got = x.report.coin.parts.filter((p) => p[0] === 'cup').reduce((a, p) => a + p[1], 0), g = x.report.coin.parts.find((p) => p[0] === 'golden');
          coin += got; if (g) { gold += 1; if (g[1] !== Math.round(W * SB.cup.pay.golden) || want !== 'golden') t.bad('골든골의 상금', J([want, g])); }
          if (now !== QU.clockOf(before) || s.season.round !== before.season.round || !same(s.season.my, before.season.my) || !same(ranks(s), ranks(before)) || !same(s.quest.on, before.quest.on) || !same(s.season.missions, before.season.missions) || !same(s.season.results, before.season.results)) t.bad('컵의 날이 리그를 건드렸다', i);
          if (!x.report.cup || x.report.cup.won !== !'LFoutlost'.includes(want) || x.report.ended) t.bad('컵의 보고', J([want, x.report.cup]));
          if (x.report.cup.how !== ({ golden: 'golden', lost: 'golden', on: 'on', out: 'on' }[want] || null)) t.bad('어떻게 이겼는가', J([want, x.report.cup.how]));
          if (x.report.res === 'D') t.bad('컵에 비긴 경기가 있다', want);
        }
        const again = S.migrate(cp(s)); if (!again.ok || again.fixed.length || again.note || !same(again.doc, s)) t.bad('다시 열면 다르다', J([again.ok, again.fixed, again.note, again.errors]));
      }
      const c = s.season.cup, e = s.season.end;
      if (!e || c.end === null || c.win.length !== 7 || c.res.length !== 14 || c.at !== 3) t.bad('닫히지 않은 컵', J(c));
      const mark = C.cupMark(c); marks[mark] += 1;
      if (coin !== PAY(way, W, tier) || c.coin !== coin) t.bad('상금의 합', J([way, coin, PAY(way, W, tier), c.coin]));
      if (way !== 'rest' && mark !== (way.length === 3 && !'LFoutlost'.includes(way[2]) ? 4 : way.length)) t.bad('끝낸 자리', J([way, mark]));
      if ((s.history.at(-1).cup || 0) !== mark || (s.book.seasons.at(-1).cup || 0) !== mark || e.cup !== c.end) t.bad('기록에 적힌 자리', J([mark, s.history.at(-1), s.book.seasons.at(-1), e.cup]));
      if (((s.book.cup.raw || {}).m || 0) !== (way === 'rest' ? 0 : way.length) || (s.book.cup.w || 0) !== (mark === 4 ? 1 : 0)) t.bad('책의 컵', J(s.book.cup));
      const board = C.cupBoard(s); if (board.cols.flat().some((x) => !x.open || !x.home || !x.away || !x.win || (x.score && x.score[0] === x.score[1] && !x.how)) || board.next !== null) t.bad('끝난 대진표', J(board));
      const want = days.filter((x) => x.kind === 'league').length; if (seen.filter((x) => x[0] === 'l').length !== want || (way !== 'rest' && seen.filter((x) => x[0] === 'c').length !== way.length)) t.bad('날의 수', J(seen));
    }
    t.end(`T${tier}: ${games}경기, 그 가운데 컵 ${cups}`, `${n}시즌`);
    console.log(`     T${tier}: 뛰지 않음 ${marks[0]} · 8강 ${marks[1]} · 4강 ${marks[2]} · 준우승 ${marks[3]} · 우승 ${marks[4]}`);
  }
});

// ── 3. 컵이 없던 저장을 시즌 가운데에 연다: 열네 경우 (15.3) ───────────────────────────────

part('open', '버전 2 의 저장: 끝난 라운드 0 … 6 × 킥오프 0 · 1 의 열네 경우와 그 둘레', () => {
  const WANT = { 0: [2, 4, 6], 1: [2, 4, 6], 2: [2, 4, 6], 3: [3, 5, 6], 4: [4, 5, 6] };
  /** 버전 3 의 문서를 버전 2 의 모양으로 되돌린다 */
  const old = (s) => { const d = cp(s); d.v = 2; delete d.need; for (const k of ['skips', 'wish', 'fine', 'plan', 'cup']) delete d.season[k]; for (const k of ['best', 'medal', 'from']) delete d.train[k]; for (const k of ['cup', 'stars', 'awards', 'top']) delete d.book[k]; return d; };
  for (const tier of TIERS.filter((t) => t <= 3)) for (let seed = 1; seed <= 4; seed++) {
    let s = at(tier, seed); s.season.cup = null;                 // 버전 2 에는 컵이 없었다: 리그만 뛴다
    for (let round = 0; round < 7; round++) {
      for (const tries of [0, 1]) {
        const d = old(tries ? M.kickoff(s).state : s), m = S.migrate(d), k = round + tries, name = `T${tier} 씨앗 ${seed}, ${round}라운드, 킥오프 ${tries}`, c = m.doc.season.cup;
        const good = m.ok && !m.fixed.length && (k <= 4 ? c && same(c.due, WANT[k]) && m.note === 'cup' && c.due[0] >= round : c === null && m.note === 'cup.next');
        const next = C.dayOf(m.doc), first = tries || !c || c.due[0] > round ? 'league' : 'cup';
        if (!(good && next.kind === first)) check(name, false, J([m.ok, m.fixed, m.note, c && c.due, next])); else pass += 1;
        const twice = S.migrate(cp(m.doc)); if (!(twice.ok && twice.note === null && same(twice.doc, m.doc))) check(name + ': 두 번 열면 다르다', false); else pass += 1;
        // 하던 리그 경기는 그 씨앗 그대로다
        if (tries) { const a = M.kickoff({ ...cp(m.doc) }).intent.config.seed, b = R.hash(s.seed, s.season.n, round, 2); if (a !== b) check(name + ': 아까 그 상대와 다시', false, `${a} ${b}`); else pass += 1; }
        let x = m.doc; while (!SE.seasonOver(x)) x = play(x, 'W').state;
        if (!(x.season.end && (!c || x.season.cup.end === 'win'))) check(name + ': 끝까지 뛴다', false); else pass += 1;
      }
      s = play(s, 'W').state;
    }
    const m = S.migrate(old(s)); if (!(m.ok && m.doc.season.cup === null && m.note === 'cup.next')) check(`T${tier}: 닫힌 시즌`, false, m.note); else pass += 1;
  }
  { const s = T.joinClub(S.createCareer(DRAFT.MF, 9), L.clubsOf('kr_l6')[2]).state, m = S.migrate(old(s)); check('동네: 컵도 알림도 없다', m.ok && m.doc.season.cup === null && m.note === null); }
  const f = path.join(HERE, 'saves/t9.json');
  if (fs.existsSync(f)) { const t = tally(); let n = 0; for (const [name, d] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) { n += 1; let s = open(d).doc; if (!s.club) continue; for (let k = 0; !SE.seasonOver(s) && k < 20; k++) s = play(s, k % 3 ? 'W' : 'L').state; if (!s.season.end) t.bad(name, '끝나지 않는다'); else { const y = T.acceptOffer(s, s.season.end.pick).state; if (!S.validateCareer(y).ok || (y.club.tier >= 2) !== Boolean(y.season.cup)) t.bad(name, '다음 시즌'); } } t.end('시험판 9 의 표본: 끝까지 뛰고 다음 시즌에 서명한다', n); }
});

// ── 4. 이적한 시즌 (R2) ───────────────────────────────────────────────────────────

part('sign', '이적한 시즌: 대진과 일정이 새 구단의 것이다', () => {
  const t = tally(); let n = 0;
  for (const tier of TIERS) for (let i = 1; i <= Math.min(120, SEEDS); i++) {
    let s = at(tier, i, { wish: true }); const was = s.club.id;
    s = C.restCup({ ...s, season: { ...s.season, round: s.season.cup.due[0] } }).state; s = { ...s, season: { ...s.season, round: 0 } };
    while (!SE.seasonOver(s)) s = play(s, 'F').state;
    const x = sign(s, tier, i + 3, { wish: true }), c = x.season.cup; n += 1;
    if (x.club.id === was || c.field[0] !== x.club.id || !league(x, tier).clubs.includes(x.club.id) || c.field.filter((id) => id === x.club.id).length !== 1) t.bad('대진의 0번', J([was, x.club.id, c.field]));
    if (!same(x.season.missions.match.length, 3) || x.season.skips.length || x.season.fine !== 0 || C.dayOf(x).kind !== 'league') t.bad('새 시즌의 칸', i);
    if (!x.season.wish || x.season.wish.show.length !== 3 || !x.season.wish.show.every((id, k) => WISHES.find((w) => w.id === id).lv === k) || !T.wishOf(x)) t.bad('약속', J(x.season.wish));
  }
  t.end('새 구단의 대진과 약속', n);
});

part('wish', '약속 셋: 수준마다 하나, 같은 일을 시키는 둘은 없다, 다시 열어도 같다, 지난 시즌의 줄은 피한다', () => {
  const KIN = [['V01', 'V05', 'V10'], ['V03', 'V08'], ['V04', 'V09', 'V11']];
  for (const tier of TIERS) {
    const t = tally(), seen = {}, n = Math.min(300, SEEDS); let sheets = 0;
    for (let i = 1; i <= n; i++) {
      let s = at(tier, i, { wish: true }); const had = s.season.wish.show;
      while (!SE.seasonOver(s)) s = C.dayOf(s).kind === 'cup' ? C.restCup(s).state : play(s, ['W', 'D', 'L', 'W'][(i + s.season.round) % 4]).state;
      for (const o of s.season.end.offers) {
        const show = T.wishesOf(s, o); if (o.tier < SB.wish.from) { if (show.length) t.bad('약속이 없는 리그', J(show)); continue; }
        sheets += 1; for (const id of show) seen[id] = (seen[id] || 0) + 1;
        if (show.length !== 3 || show.some((id, lv) => WISHES.find((w) => w.id === id).lv !== lv)) t.bad('수준마다 하나', J(show));
        if (KIN.some((k) => show.filter((id) => k.includes(id)).length > 1)) t.bad('같은 일을 시키는 둘', J(show));
        if (show.some((id) => had.includes(id))) t.bad('지난 시즌의 줄이 또 나왔다', J([had, show]));
        if (!same(show, T.wishesOf(open(s).doc, o))) t.bad('다시 열면 다르다', J(show));
        for (const id of show) { const w = WISHES.find((x) => x.id === id), need = w.by ? w.by[s.me.role][o.tier] : w.n[o.tier]; if (!(need > 0)) t.bad('이룰 수가 없다', J([id, o.tier])); }
      }
    }
    t.end(`T${tier}: 구단이 내민 약속 ${sheets}장`, n);
    const low = Object.entries(seen).sort((x, y) => x[1] - y[1])[0]; check(`T${tier}: 열세 줄이 모두 나온다 (가장 드문 ${low[0]} 이 ${low[1]}장)`, Object.keys(seen).length === WISHES.length, J(seen));
  }
});

// ── 5. 컵을 뛴 시즌과 쉰 시즌 (R26) ──────────────────────────────────────────────────

part('rest', '컵을 뛴 시즌과 쉰 시즌: 리그의 결과 · 기록 · 시계 · 평판의 평점 몫이 같다', () => {
  const t = tally(); let n = 0;
  for (const tier of TIERS) for (let i = 1; i <= Math.min(60, SEEDS); i++) {
    let a = at(tier, i), b = cp(a); const r = R.hashRng('restcmp', i), plan = Array.from({ length: 20 }, () => ['W', 'D', 'L'][Math.floor(R.rand(r) * 3)]);
    while (!SE.seasonOver(a) || !SE.seasonOver(b)) {
      const k = a.season.round;
      while (!SE.seasonOver(a) && C.dayOf(a).kind === 'cup') a = play(a, 'W').state;
      while (!SE.seasonOver(b) && C.dayOf(b).kind === 'cup') b = C.restCup(b).state;
      const bonus = [0, 0, 0, SB.cup.rep.second, SB.cup.rep.win][C.cupMark(a.season.cup)];
      if (QU.clockOf(a) !== QU.clockOf(b)) t.bad('시계', k);
      if (k && Math.abs(Math.min(100, T.repOf(b) + bonus) - T.repOf(a)) > 0.11) t.bad('평판', J([T.repOf(a), T.repOf(b), bonus]));
      if (!same(a.season.missions, b.season.missions) || !same(a.season.my.raw, b.season.my.raw)) t.bad('미션과 기록', k);
      if (plan[k]) { a = play(a, plan[k]).state; b = play(b, plan[k]).state; }
    }
    n += 1;
    if (!same(ranks(a), ranks(b)) || !same(a.season.results, b.season.results) || !same(a.season.tables, b.season.tables)) t.bad('순위표', i);
    if (T.repOf(a) < T.repOf(b)) t.bad('컵이 평판을 깎았다', i);
    if (a.season.cup.end !== 'win' || b.season.cup.end !== 'rest') t.bad('끝', i);
  }
  t.end('같은 결과로 뛴 두 시즌', n);
});

// ── 6. 악용 (K13) ────────────────────────────────────────────────────────────────

part('guard', '닫고 다시 하기 · 두 번 넣기 · 다른 날의 결과 · 킥오프한 뒤의 결과만 보기를 막는다', () => {
  for (const tier of TIERS) for (let seed = 1; seed <= 6; seed++) {
    let s = at(tier, seed); const nm = `T${tier} ${seed}`; while (C.dayOf(s).kind === 'league') s = play(s, 'W').state;
    const k1 = M.kickoff(s), back = open(k1.state).doc, k2 = M.kickoff(back), c1 = k1.intent.context.career, c2 = k2.intent.context.career;
    check(`${nm}: 닫고 다시 열어도 같은 상대, 다른 씨앗, 리그의 킥오프 수는 그대로`, c1.opp === c2.opp && k1.intent.config.seed !== k2.intent.config.seed && back.season.cup.tries === 1 && k2.state.season.cup.tries === 2 && k2.state.season.tries === s.season.tries && same(k1.intent.context.career.special, k2.intent.context.career.special));
    check(`${nm}: 킥오프한 컵은 쉴 수 없다`, !C.restCup(back).ok && C.restCup(s).ok);
    check(`${nm}: 앞의 킥오프의 결과는 물리친다`, !M.applySummary(k2.state, summaryOf(c1, [3, 0]), c1).ok && !M.applyForfeit(k2.state, c1).ok);
    const won = M.applySummary(k2.state, summaryOf(c2, [3, 0]), c2), done = won.state;
    check(`${nm}: 같은 결과를 두 번 넣지 못한다`, won.ok && !M.applySummary(done, summaryOf(c2, [3, 0]), c2).ok && !M.applyForfeit(done, c2).ok);
    const lg = M.kickoff(done), lc = lg.intent.context.career;
    check(`${nm}: 리그의 날에 컵의 결과, 컵의 날에 리그의 결과를 물리친다`, !lc.cup && !M.applySummary(lg.state, summaryOf(c2, [3, 0]), { ...lc, cup: c2.cup }).ok && !M.applySummary(k1.state, summaryOf(lc, [3, 0]), { ...lc, round: k1.state.season.round }).ok);
    check(`${nm}: 컵의 날에는 결과만 볼 수 없다`, M.skipOf(s).why === 'cup' && !M.skipRound(s).ok);
    check(`${nm}: 다시 열어도 다른 짝의 결과가 같다`, same(M.applySummary(k2.state, summaryOf(c2, [3, 0]), c2).state.season.cup, done.season.cup) && same(M.applySummary(open(k2.state).doc, summaryOf(c2, [3, 0]), c2).state, done));
    const plain = M.kickoff(s, { plain: true }).intent; check(`${nm}: 써 보기는 컵의 날에도 리그의 설정이다`, plain.config.options.golden === false && !plain.context.career.cup && plain.context.venue.cup === undefined);
  }
});

part('level', '난이도: 섞은 세기가 있는 경기의 어려움은 줄을 건너뛰지 않고 몫이 올린다 (6.1). 없는 경기는 지금 그대로', () => {
  let mixed = 0;
  for (const tier of TIERS) {
    const t = tally();
    for (let seed = 1; seed <= 4; seed++) {
      let s = at(tier, seed);
      while (!SE.seasonOver(s)) {
        const day = C.dayOf(s), see = [-1, 'soft', 0, 1].map((v) => { const x = M.setOption(s, 'level', v), k = M.kickoff(x).intent.config; return { v, ai: k.difficulty, mix: k.options.aiMix || null, bare: M.kickoff(x, { plain: true }).intent.config }; });
        const [easy, soft, mid, hard] = see, what = `${day.kind} ${day.stage ?? ''} ${J(see.map((x) => [x.ai[1], x.mix]))}`;
        if (easy.ai[1] !== 'easy' || soft.ai[1] !== 'normal' || mid.ai[1] !== 'normal') t.bad('쉬움 · 조금 쉽게 · 보통의 줄', what);
        if (hard.ai[1] !== (hard.mix ? 'normal' : 'hard')) t.bad('어려움의 줄', what);
        // 전반에 조는 구단(6.2)이 있어서 센 쪽의 반을 본다
        if (hard.mix) { mixed += 1; const up = (x) => (x.mix ? Math.max(x.mix[1], x.mix[2]) : 0); if (!(up(hard) > up(mid) && up(mid) >= up(soft) && up(easy) === 0)) t.bad('몫은 난이도를 따라 오른다', what); }
        if (see.some((x) => x.bare.options.aiMix) || hard.bare.difficulty[1] !== 'hard') t.bad('써 보기에는 섞은 세기가 없다', what);
        s = play(s, 'W').state;
      }
    }
    t.end(`T${tier}: 네 시즌의 모든 날`, 4);
  }
  console.log(mixed ? `     섞은 경기 ${mixed}` : '     섞은 경기가 아직 없다: mixOf 가 null 이다 (나의 몫). 합친 뒤에 다시 돌린다');
});

// ── 7. 결과만 보기 (4장) ───────────────────────────────────────────────────────────

part('skip', '결과만 보기: 횟수, 못 쓰는 날, 적은 상, 다시 열어도 같은 결과', () => {
  const t = tally(); let n = 0, w = 0, d = 0, lostXp = 0;
  for (const tier of TIERS) for (let i = 1; i <= Math.min(150, SEEDS); i++) {
    let s = at(tier, i), used = 0; const rounds = SE.roundCount(s), most = Math.floor(rounds * SB.skip.share);
    while (!SE.seasonOver(s)) {
      const k = M.skipOf(s), f = SE.currentFixture(s), day = C.dayOf(s);
      const why = used >= most ? 'none' : day.kind === 'cup' ? 'cup' : f.round >= rounds - SB.skip.lastKeep ? 'last' : f.rival ? 'rival' : null;
      if (k.left !== most - used || k.why !== why) t.bad('쓸 수 있는가', J([k, why, used, f.round]));
      if (!k.why) {
        const kicked = M.kickoff(s).state; if (M.skipOf(kicked).why !== 'tries' || M.skipRound(kicked).ok) t.bad('킥오프한 뒤에 넘겼다', f.round);
        const x = M.skipRound(s), y = M.skipRound(open(s).doc), r = x.report;
        if (!x.ok || !same(x.state, y.state)) t.bad('같은 결과', f.round);
        if (r.coin !== s.club.wage || x.state.wallet.coin !== s.wallet.coin + s.club.wage) t.bad('수당', J(r));
        if (x.state.me.pop !== s.me.pop || !same(x.state.season.my, s.season.my) || !same(x.state.book, s.book) || x.state.season.log.length !== s.season.log.length || x.state.season.results.length !== f.round + 1) t.bad('내 기록이 늘었다', f.round);
        if (x.state.season.missions.match.length !== 3 || same(x.state.season.missions.match, s.season.missions.match)) t.bad('다음 라운드의 미션', J([f.round, s.me.role, s.season.missions.match, x.state.season.missions.match]));
        if (x.state.train.chances !== s.train.chances) t.bad('훈련이 늘었다', f.round);
        if (!S.validateCareer(x.state).ok || !same(open(x.state).doc, x.state)) t.bad('문서', f.round);
        const wl = r.res; n += 1; w += wl === 'W' ? 1 : 0; d += wl === 'D' ? 1 : 0; lostXp += r.xp > 0 ? 0 : 1;
        s = x.state; used += 1;
      } else s = play(s, 'W').state;
    }
    if (used !== most) t.bad('쓴 횟수', used);
    if ((s.history.at(-1).k || 0) !== used || s.season.my.raw.m !== rounds - used || SE.standings(s).some((x) => x.w + x.d + x.l !== rounds)) t.bad('시즌의 기록', J(s.history.at(-1)));
  }
  t.end('넘긴 라운드', n);
  check('경험치는 조금이라도 받는다', lostXp === 0, lostXp);
  console.log(`     넘긴 라운드의 결과: 승 ${(w * 100 / n).toFixed(0)}% · 무 ${(d * 100 / n).toFixed(0)}% · 패 ${((n - w - d) * 100 / n).toFixed(0)}% (맡기면 질 때가 더 많아야 한다)`);
  const low = T.joinClub(S.createCareer(DRAFT.FW, 5), L.clubsOf('kr_l6')[0]).state; check('동네에서는 쓸 수 없다', M.skipOf(low).why === 'tier' && !M.skipRound(low).ok);
});

// ── 8. 상금의 합 (3.6 · 5.4) ────────────────────────────────────────────────────────

part('pay', '상금과 인기도: 컵 6(떡케이크 5) · 3 · 2W, 리그 열두 구단 12 · 6 · 3W, 여덟 구단 8 · 4 · 2W, 약속과 상', () => {
  for (const tier of TIERS) {
    const W = CB.tiers[tier].W, rounds = (s) => SE.roundCount(s);
    for (const [way, coin, pop] of [[['W', 'W', 'W'], WIN[tier] * W, 4], [['W', 'W', 'L'], 3 * W, 1.5], [['W', 'L'], 2 * W, 0], [['L'], 0, 0]]) {
      let s = at(tier, 2), got = 0, extra = 0;
      while (!SE.seasonOver(s)) { const d = C.dayOf(s); if (d.kind === 'cup') { const x = play(s, way[d.stage]), line = x.report.coin.parts.find((p) => p[0] === 'cup'); got += line ? line[1] : 0; extra = x.report.pop.gain; s = x.state; if (s.season.cup.end) break; } else s = play(s, 'W').state; }
      check(`T${tier} 컵 ${way.join('')}: ${coin} 코인`, got === Math.round(coin) && s.season.cup.coin === got && extra >= pop, J([got, coin, extra]));
    }
    for (const [res, rank] of [['W', 1]]) {
      let s = at(tier, 3, { wish: true }); s = { ...s, season: { ...s.season, cup: null } }; while (s.season.round < rounds(s) - 1) s = play(s, res).state;
      const x = play(s, res), e = x.state.season.end, size = league(x.state, tier).clubs.length, table = size === 12 ? [12, 6, 3] : [8, 4, 2];
      check(`T${tier} 리그 ${size}구단의 우승 상금 ${table[0]}W`, e.rank === rank && e.prize === Math.round(table[0] * W), J([e.rank, e.prize, W]));
      check(`T${tier} 표에 적힌 2위와 3위`, same((SB.prize[size] || CB.pay.rank).slice(0, 3), table));
      check(`T${tier} 약속의 값과 상이 끝난 시즌에 적힌다`, e.wish && typeof e.wish.ok === 'boolean' && e.wish.coin === (e.wish.ok ? Math.round(SB.wish.pay[WISHES.find((w) => w.id === e.wish.id).lv] * W) : 0) && Array.isArray(e.awards) && x.state.season.wish.done === e.wish.ok, J([e.wish, e.awards]));
    }
    const base = at(tier, 7), five = L.OPEN_TIER >= SB.card.from && tier >= SB.card.from ? ['pay', 'grow', 'fame'] : [];
    for (const card of five) { const s = at(tier, 7, { card }), a = play(base, 'W').report, b = play(s, 'W').report, part = (r, k) => (r.coin.parts.find((p) => p[0] === k) || [0, 0])[1];
      check(`T${tier} 계약 카드 ${card}`, s.club.card === card && s.club.wage === base.club.wage && part(b, 'card') - part(a, 'card') === (card === 'pay' ? Math.round(W * 0.15) - part(a, 'card') : -part(a, 'card')) && (card !== 'grow' || b.xp.gain > a.xp.gain) && (card !== 'fame' || b.pop.gain > a.pop.gain), J([a.xp.gain, b.xp.gain, a.pop.gain, b.pop.gain, b.coin.parts])); }
  }
});

// ── 9. 열두 구단의 일정 (2.1) ─────────────────────────────────────────────────────────

part('plan', '열두 구단의 일정: 맞수전 7라운드, 가장 강한 구단 11라운드, 모두 한 번씩', () => {
  const big = TIERS.filter((t) => L.clubsOf(L.leagueOfTier(t)[0].id).length === 12);
  if (!big.length) { console.log('     SKIP: 열두 구단의 리그가 아직 닫혀 있다 (OPEN_TIER ' + L.OPEN_TIER + ')'); return; }
  for (const tier of big) {
    const t = tally(), n = Math.min(300, SEEDS); let derby = 0, both = 0, runs = 0, homes = [0, 0], moved = 0;
    for (let i = 1; i <= n; i++) {
      const s = at(tier, i), lid = SE.myLeague(s).id, sched = SE.scheduleOf(s, lid), clubs = s.leagues[lid].clubs, me = clubs.indexOf(s.club.id);
      const mine = sched.map((round) => round.find((g) => g.includes(me))), foes = mine.map((g) => clubs[g[0] === me ? g[1] : g[0]]), sides = mine.map((g) => g[0] === me);
      if (sched.length !== 11 || new Set(foes).size !== 11 || foes.includes(s.club.id)) t.bad('모두 한 번씩', J(foes));
      if (sched.some((round) => new Set(round.flat()).size !== 12)) t.bad('라운드마다 모두 한 경기', i);
      const pairs = new Set(sched.flat().map(([a, b]) => Math.min(a, b) + '-' + Math.max(a, b))); if (pairs.size !== 66) t.bad('짝의 수', pairs.size);
      const rival = L.getClub(s.club.id).rival, strong = clubs.filter((id) => id !== s.club.id).sort((a, b) => G.clubOvr(s, b) - G.clubOvr(s, a) || (a < b ? -1 : 1));      // 가장 강한 구단이 맞수이면 마지막 라운드가 맞수전이고, 7라운드에는 두 번째로 강한 구단이다
      derby += clubs.includes(rival) ? 1 : 0; both += strong[0] === rival ? 1 : 0;
      if (foes[10] !== strong[0]) t.bad('11라운드의 가장 강한 구단', J([foes[10], strong[0]]));
      if (clubs.includes(rival) && foes[6] !== (strong[0] === rival ? strong[1] : rival)) t.bad('7라운드의 맞수전', J([foes[6], rival, strong[0]]));
      let run = 1; for (let k = 1; k < 11; k++) { run = sides[k] === sides[k - 1] ? run + 1 : 1; runs = Math.max(runs, run); } homes[0] += sides.filter(Boolean).length; homes[1] += 1;
      if (run > 3) t.bad('같은 쪽이 넷', J(sides));
      // 구단의 세기를 억지로 바꾼 표로 열어도 시즌 가운데의 순위표와 남은 상대가 그대로다: 차례를 저장이 갖고 있다
      if (i <= 20) { let x = s; for (let k = 0; k < 5; k++) x = C.dayOf(x).kind === 'cup' ? C.restCup(x).state : play(x, 'W').state; const saw = (z) => J([SE.standings(z), SE.scheduleOf(z, lid), SE.calendar(z, lid), SE.gamesOf(z, lid)]), before = saw(x), was = L.CLUBS.map((c) => c.base);
        L.CLUBS.forEach((c) => { c.base = 1 - c.base; });
        const y = S.migrate(cp(x)), none = cp(x); delete none.season.plan; SE._planSeason(none);
        if (!y.ok || y.fixed.length || saw(y.doc) !== before || !Array.isArray(x.season.plan)) t.bad('저장된 차례가 순위표를 지키지 못했다', J(x.season.plan));
        moved += same(none.season.plan, x.season.plan) ? 0 : 1;
        L.CLUBS.forEach((c, j) => { c.base = was[j]; }); }
    }
    t.end(`T${tier}: 일정`, n);
    console.log(`     T${tier}: 맞수가 같은 리그에 있는 시즌 ${derby}/${n}, 그 맞수가 가장 강한 시즌 ${both} · 세기를 뒤집어 다시 셈했다면 달라졌을 차례 ${moved}/${Math.min(20, n)} · 같은 쪽이 가장 길게 이어진 것 ${runs} · 홈 경기 평균 ${(homes[0] / homes[1]).toFixed(2)}`);
  }
});

// ── 10. 상한 칸 (15.1) ──────────────────────────────────────────────────────────────

part('swap', '시즌이 끝난 자리바꿈: 사이마다 적힌 수만큼 오르내리고 모든 리그의 구단 수가 그대로다', () => {
  for (const tier of TIERS) {
    const t = tally(), N = Math.max(8, Math.round(SEEDS / 20)), pairs = {};
    for (let i = FROM; i < FROM + N; i++) {
      let s = at(tier, i + 1);
      const size = Object.fromEntries(Object.entries(s.leagues).map(([id, l]) => [id, l.clubs.length])), all = Object.values(s.leagues).flatMap((l) => l.clubs).sort();
      for (let year = 0; year < 3; year++) {
        for (let n = 0; !SE.seasonOver(s); n++) s = play(s, C.dayOf(s).kind === 'cup' ? 'L' : ['W', 'L', 'D', 'W'][(i + n + year) % 4]).state;
        const table = Object.fromEntries(L.LEAGUES.filter((l) => s.leagues[l.id]).map((l) => [l.id, SE.standings(s, l.id).map((x) => x.club)])), mv = s.season.end.moves;
        for (const l of L.LEAGUES) {
          if (!s.leagues[l.id] || !l.up || !s.leagues[l.up]) continue;
          const n = SB.moves[l.tier] || 1, x = mv.filter((m) => m.from === l.id && m.to === l.up), key = `${l.tier}↔${L.getLeague(l.up).tier}`;
          pairs[key] = Math.max(pairs[key] || 0, x.length);
          if (x.length !== n) t.bad('오르내리는 수', `${key} ${x.length}`);
          if (!same(x.map((m) => m.up), table[l.id].slice(0, n)) || !same(x.map((m) => m.down), table[l.up].slice(-n))) t.bad('위의 자리와 아래의 자리가 아니다', J(x));
        }
        const pick = s.season.end.pick;
        s = T.acceptOffer(s, pick).state;
        if (!same(Object.fromEntries(Object.entries(s.leagues).map(([id, l]) => [id, l.clubs.length])), size)) t.bad('구단 수가 달라졌다', J(Object.values(s.leagues).map((l) => l.clubs.length)));
        if (!same(Object.values(s.leagues).flatMap((l) => l.clubs).sort(), all)) t.bad('구단이 겹치거나 빠졌다', i);
        if (!league(s, s.club.tier).clubs.includes(s.club.id)) t.bad('내 구단이 제 리그에 없다', s.club.id);
        const m = S.validateCareer(s); if (!m.ok) t.bad('문서', J(m.errors));
      }
    }
    t.end(`T${tier}: 세 시즌씩`, N);
    console.log(`     오르내린 구단: ${Object.entries(pairs).map(([k, n]) => `T${k} ${n}`).join(' · ')}`);
  }
});

part('medal', '연습 메달의 코인: 한 번만, 새 저장은 만든 뒤에 딴 것만', () => {
  const LOOP = LP, base = at(TIERS[0], 1), now = 1798300000000, with0 = (from, medal = {}) => { const s = cp(base); s.train.from = from; s.train.medal = medal; return s; }, gold = (at3) => ({ m: 3, at: at3 });
  const all = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`d${i}`, gold([0, 0, 0])])), coins = (s, r) => LOOP.settleMedals(s, r);
  const a = coins(with0(0), all), again = coins(a.state, all);
  check('옛 저장: 열두 종목의 금이 1,200 코인이고 두 번째는 없다', a.coin === 1200 && a.n === 12 && a.state.wallet.coin === base.wallet.coin + 1200 && again.coin === 0 && again.n === 0 && again.state === a.state, `${a.coin} ${again.coin}`);
  check('옛 저장: 저장을 닫았다 열어도 다시 주지 않는다', coins(open(a.state).data || open(a.state).doc, all).coin === 0);
  check('새 저장: 만들기 전에 딴 금은 0', coins(with0(now), { d1: gold([now - 5, now - 5, now - 5]) }).coin === 0 && coins(with0(now), all).coin === 0);
  check('새 저장: 그 뒤에 다시 딴 금은 100', coins(with0(now), { d1: gold([now + 9, now + 9, now + 9]) }).coin === 100);
  const s1 = coins(with0(now), { d1: gold([now + 9, 0, now - 9]) });
  check('새 저장: 옛 금을 뒤에 동으로 다시 통과하면 동만, 그다음 금이면 나머지 80', s1.coin === 20 && s1.state.train.medal.d1 === 1 && coins(s1.state, { d1: gold([now + 20, now + 20, now + 20]) }).coin === 80, String(s1.coin));
  const b = coins(with0(0), { d1: { m: 1, at: [0, 0, 0] } }), c = coins(b.state, { d1: { m: 2, at: [0, 0, 0] } }), d = coins(c.state, { d1: { m: 1, at: [0, 0, 0] } });
  check('동 20 → 은 30 → 메달이 내려가도 그대로', b.coin === 20 && c.coin === 30 && d.coin === 0 && d.state.train.medal.d1 === 2);
  const odd = [undefined, null, 7, [], { d1: null }, { d1: { m: 9, at: null } }, { d1: { m: '3' } }, { d1: { m: -1 } }].map((r) => { try { return coins(with0(0), r).coin; } catch (e) { return String(e); } });
  check('상한 기록에도 오류가 없다 (9 는 금으로 본다)', same(odd, [0, 0, 0, 0, 0, 100, 0, 0]), J(odd));
  check('경험치 · 인기도 · 난수는 그대로', same([a.state.me, a.state.rng, a.state.season], [base.me, base.rng, base.season]));
});

part('title', '칭호: 컵 · 별 · 무패 · 2관왕은 책에서 센다', () => {
  const s = at(TIERS[0], 2), rows = LT.filter((x) => ['cup', 'stars', 'unbeaten', 'double'].includes(x.key));
  if (!rows.length) { console.log('     SKIP: TITLES 에 책에서 세는 줄이 아직 없다 (나의 몫, src/data/career/loop.js). 합친 뒤에 다시 돌린다'); return; }
  for (const x of rows) {
    const has = (n) => { const y = cp(s); y.book.cup = { raw: {}, ...(x.key === 'cup' ? { w: n } : null) }; y.book.stars = x.key === 'stars' ? L.CLUBS.slice(0, n).map((c) => c.id) : []; y.book.top = ['unbeaten', 'double'].includes(x.key) ? { [x.key]: n } : {}; return LP.titleOf(y); };
    check(`${x.id || x.key}: ${x.n}번이면 받고 하나 모자라면 아니다`, has(x.n) !== has(x.n - 1), `${has(x.n - 1)} → ${has(x.n)}`);
  }
});

part('broken', '칸을 하나씩 지우거나 망가뜨린 저장: 오류를 던지지 않고, 열리면 끝까지 뛸 수 있다', () => {
  const t = tally(); let n = 0, opened = 0;
  for (const tier of TIERS) {
    let s = at(tier, 11, { wish: true }); for (let k = 0; k < 4; k++) s = play(s, 'W').state;
    const junk = [undefined, null, 'x', -1, 1.5, [], {}, [null], 99], keys = [...Object.keys(s.season.cup).map((k) => ['cup', k]), ['cup'], ['skips'], ['wish'], ['fine'], ['plan'], ['wish', 'show'], ['wish', 'pick']];
    for (const key of keys) for (const v of junk) {
      const d = cp(s); let o = d.season; for (const k of key.slice(0, -1)) o = o[k]; const k = key.at(-1); if (v === undefined) delete o[k]; else o[k] = v;
      n += 1;
      try {
        const m = S.migrate(d); if (!m.ok) { if (m.code !== 'broken') t.bad('까닭', J([key, v, m.code])); continue; }
        opened += 1; let x = m.doc; while (!SE.seasonOver(x)) { C.cupBoard(x); C.calendarOf(x); ST.stakeOf(x); T.wishOf(x); x = play(x, 'W').state; } const y = S.migrate(cp(x)); if (!y.ok || !same(y.doc, x)) t.bad('다시 열면 다르다', J([key, v]));
      } catch (e) { t.bad('오류를 던진다', `${key.join('.')} = ${J(v)}: ${e.message}`); }
    }
  }
  t.end('망가뜨린 저장', `${n}벌, 그 가운데 열린 것 ${opened}`);
});

// ── 11. 걸린 것 한 줄 (2.4) ─────────────────────────────────────────────────────────────

part('stake', '걸린 것 한 줄: 확정이라는 말은 다른 경기가 어떻게 끝나도 참이다', () => {
  const t = tally(), ids = {}; let days = 0, others = 0, last = 0, top = 0;
  for (const tier of [0, 1, ...TIERS]) for (let i = 1; i <= Math.min(150, SEEDS); i++) {
    let s = tier >= 2 ? at(tier, i, { wish: true }) : tier ? sign((() => { let x = T.joinClub(S.createCareer(DRAFT[ROLES[i % 4]], i), L.clubsOf('kr_l6')[i % 8]).state; while (!SE.seasonOver(x)) x = play(x, 'F').state; return x; })(), 1, i) : T.joinClub(S.createCareer(DRAFT[ROLES[i % 4]], i), L.clubsOf('kr_l6')[i % 8]).state;
    const r = R.hashRng('stake', tier, i);
    while (!SE.seasonOver(s)) {
      const was = J(s), k = ST.stakeOf(s), o = ST.otherOf(s), d = C.dayOf(s), lid = SE.myLeague(s).id; days += 1; if (J(s) !== was) t.bad('저장을 고쳤다', i);
      if (k) ids[k.id] = (ids[k.id] || 0) + 1;
      { const T0 = SE.standings(s, lid), my = T0.findIndex((x) => x.club === s.club.id), pts = T0[my].pts, cut = T0.length - (SB.moves[tier - 1] || 1);      // 선두에게는 늘 걸린 것이 있고, 승점 0점 차이라는 말은 없다
        if (tier >= 2 && d.kind === 'league' && s.season.round && !my) { top += 1; if (!k) t.bad('선두의 줄이 비었다', J([tier, i, s.season.round])); }
        if (k && ['safe.near', 'scorer'].includes(k.id) && !(k.vars.n > 0)) t.bad('0점 차이라고 했다', J(k));
        if (k && k.id.startsWith('lead') && (my || !s.season.round || (k.id === 'lead.tie' && T0[1].pts !== pts))) t.bad('선두의 말이 틀리다', J(k));
        if (k && k.id === 'safe.tie' && !(my < cut && T0[cut].pts === pts)) t.bad('승점이 같지 않다', J(k)); }
      if (tier < 2 && k && !k.id.startsWith('title.')) t.bad('동네와 권역의 줄', k.id);
      if (o) { others += 1; const fin = SE._playRound(cp(s), [0, 0]).find((g) => g.home === o.club || g.away === o.club), full = fin.home === o.club ? fin.score : [fin.score[1], fin.score[0]]; if (o.gf > full[0] || o.ga > full[1] || o.club === s.club.id || o.club === SE.currentFixture(s).opp) t.bad('다른 구장', J([o, fin])); }
      if (d.kind === 'league' && s.season.round === SE.roundCount(s) - 1) last += 1;
      // 내 결과를 정하고 다른 경기를 아무렇게나 끝낸 표 200가지에서 그 말이 참인가
      if (k && d.kind === 'league' && ['title.draw', 'title.win', 'title.need', 'up.win', 'safe', 'rise', 'lead'].includes(k.id)) {
        const clubs = s.leagues[lid].clubs, me = clubs.indexOf(s.club.id), T0 = SE.standings(s, lid), pts0 = clubs.map((c) => T0.find((x) => x.club === c).pts); let hit = false;
        for (let z = 0; z < 200; z++) {
          const p = pts0.slice(); let needed = null;
          for (const [h, a] of SE.scheduleOf(s, lid)[s.season.round]) { let q = Math.floor(R.rand(r) * 3); if (h === me || a === me) q = k.id === 'title.draw' ? (z % 2 ? 1 : h === me ? 0 : 2) : h === me ? 0 : 2; p[h] += [3, 1, 0][q]; p[a] += [0, 1, 3][q]; if (k.id === 'title.need') { const c = clubs.find((id) => L.clubShort(L.getClub(id)) === k.vars.club && id !== s.club.id), ci = clubs.indexOf(c); if (h === ci || a === ci) needed = (h === ci ? q === 0 : q === 2); } }
          const above = p.filter((x, j) => j !== me && x >= p[me]).length, over = p.filter((x, j) => j !== me && x > p[me]).length, size = clubs.length;
          if ((k.id === 'title.draw' || k.id === 'title.win') && above) t.bad('확정이 아닌데 우승이라고 했다', k.id);
          if (k.id === 'title.need' && !needed && above) t.bad('그 구단이 못 이겨도 우승이 아니다', J(k));
          if (k.id === 'up.win' && above >= 2) t.bad('2위 안이 확정이 아니다', J(k));
          if (k.id === 'safe' && above > size - 1 - (SB.moves[tier - 1] || 1)) t.bad('벗어나는 것이 확실하지 않다', J([above, size]));
          if (k.id === 'lead' && over) t.bad('이겨도 선두가 아니다', J(k));
          if (k.id === 'rise') hit = hit || over + 1 <= k.vars.n;
        }
        if (k.id === 'rise' && !(k.vars.n < T0.find((x) => x.club === s.club.id).rank)) t.bad('오를 수 있다는 말', J(k));
      }
      s = play(s, d.kind === 'cup' ? (i % 2 ? 'W' : 'L') : R.rand(r) < [0.7, 0.45, 0.25][i % 3] ? 'W' : R.rand(r) < 0.35 ? 'D' : 'L').state;
    }
  }
  if (!top || !ids.lead) t.bad('선두인 날이 없다', top);
  t.end(`시즌의 하루마다`, days);
  console.log(`     나온 줄: ${Object.entries(ids).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ')} · 다른 구장의 소식 ${others}/${last} 마지막 라운드`);
});

console.log(`cup_proof: PASS ${pass}  FAIL ${fail}`);
process.exit(fail || !pass ? 1 : 0);
