#!/usr/bin/env node
// tools/career/style_proof.mjs — 스타일 상점의 증명: 값 · 조건 · 사기 · 쓰기 · 선물 · 저장 올리기와 고치기 · 내보내기 · sim 이 스타일을 모른다는 것. 담당 career.
//   node tools/career/style_proof.mjs              모두 (1분 안쪽)
//   node tools/career/style_proof.mjs --quick      경기를 돌리지 않는다
//   node tools/career/style_proof.mjs --sides a.json b.json … [--save]     상대의 색깔마다 말한 쪽과 다른 쪽으로 풀어 간 사람 대신의 골 (문 K7)
//        기록은 humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --tier 4 --foe-style press --go wide --json a.json. --save 는 measured.json 의 sides 에 적는다
// 상대의 색깔(문 K6 · K7)은 여기서 뛰지 않고 measured.json 에 적어 둔 값을 본다: 색깔마다의 승률은 real_sim.mjs --merge … --save 가 적는다
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { load, ROOT, playSeason, playBot } from './bot.mjs';

const QUICK = process.argv.includes('--quick');
const [Y, ST, S, T, M, SE, GR, G, R, W, L, TXT, MOVE, CBM, D, PD] = await Promise.all(['src/data/career/styles.js', 'src/career/style.js', 'src/career/state.js', 'src/career/transfer.js', 'src/career/match.js', 'src/career/season.js',
  'src/career/growth.js', 'src/career/gen.js', 'src/career/rng.js', 'src/data/career/wordplay.js', 'src/data/career/leagues.js', 'src/data/career/text_screens.js', 'src/gfx/chars/stylemove.js', 'src/data/career/career_balance.js',
  'src/data/index.js', 'src/data/playerdef.js'].map(load));
await D.loadData();
const { STYLES, FREE, styleOf } = Y;

let pass = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass += 1; else fails.push(what); };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)?.slice(0, 200)} != ${JSON.stringify(b)?.slice(0, 200)}`);
const section = async (name, fn) => { const p0 = pass; const f0 = fails.length; await fn(); console.log(`${fails.length === f0 ? 'ok  ' : 'FAIL'} ${name} (${pass - p0} checks)`); };
const cp = (o) => JSON.parse(JSON.stringify(o));
const start = (preset = 'striker', seed = 'style') => { const d = S.presetDraft(preset); d.name = '가온'; d.nameEn = 'GAON'; return T.joinClub(S.createCareer(d, seed), 'kr6_guwol').state; };
/** 골키퍼는 만들기 화면에서 아직 닫혀 있지만 규칙은 안다 */
const keeper = (seed) => { const d = S.presetDraft('striker'); Object.assign(d, { role: 'GK', h: 188, w: 80, name: '가온', nameEn: 'GAON', pts: S.randomDraft(1).pts }); return T.joinClub(S.createCareer(d, seed), 'kr6_guwol').state; };
const byRole = Object.fromEntries(S.presetIds().map((id) => [S.presetDraft(id).role, id]));
const rich = (st, coin = 1e6) => { const s = cp(st); s.wallet.coin = coin; s.me.lv = 60; s.me.pop = 100; s.history.push({ s: 0, club: 'kr6_guwol', tier: 0, rank: 5, m: 60, g: 60, a: 60, rate: 7 }); return s; };
const distinct = (st) => new Set(st.style.wear.cele).size === 3 && st.style.wear.cele.every((id) => styleOf(id) && ST.ownsStyle(st, id));

await section('the shelf: 35 items, unique ids and names, prices, stars, moves, texts', () => {
  eq(STYLES.length, 35, 'items');
  eq(Y.SHELVES.map((k) => ST.shelfList(k).length), [17, 9, 9], 'per shelf');
  eq([new Set(STYLES.map((x) => x.id)).size, new Set(STYLES.map((x) => x.name)).size], [35, 35], 'ids and names');
  eq(STYLES.reduce((a, x) => a + x.price, 0), 33330, 'sum of prices');
  eq(STYLES.filter((x) => x.price === 0).map((x) => x.id), [...FREE.cele, FREE.shot, FREE.drib], 'the five free ones');
  for (const k of Y.SHELVES) { const p = ST.shelfList(k).map((x) => x.price); ok(p.every((v, i) => !i || v >= p[i - 1]), `${k} is sorted by price`); }
  const badEnd = CBM.CB.tiers[1].lvCap;
  for (const x of STYLES) {
    ok(/^(ce|sh|dr)_[a-z]{2,16}$/.test(x.id) && x.id.startsWith({ cele: 'ce', shot: 'sh', drib: 'dr' }[x.shelf]), `id ${x.id}`);
    ok(x.star === null ? x.price === 0 : !!W.wpStar(x.star), `star of ${x.id}`);
    ok(MOVE.hasMove(x.id), `move of ${x.id}`);
    ok(/니다\.$/.test(x.desc) && !/·/.test(x.name + x.desc) && Array.from(x.desc).length <= 32 && Array.from(x.name).length <= 10, `words of ${x.id}`);
    if (x.need) { ok(['lv', 'pop', 'deed', 'm'].includes(x.need[0]), `need of ${x.id}`); ok(x.need[0] !== 'lv' || x.need[1] <= badEnd, `${x.id} can be reached in the leagues of today`); ok(x.need[0] !== 'pop' || x.need[1] <= CBM.CB.tiers[1].pcap, `${x.id} popularity can be reached today`); }
    ok(Object.isFrozen(x), `${x.id} is frozen`);
  }
  eq(STYLES.filter((x) => x.gift).map((x) => [x.id, x.gift[0], x.gift[1]]), [['ce_phone', 'champ', 1], ['ce_flip', 'hat', 1], ['sh_volley', 'air', 3], ['dr_twotouch', 'mis', 10]], 'gifts');
  eq([styleOf('zz_none'), styleOf(undefined), styleOf(null), styleOf(7)], [null, null, null, null], 'unknown id');
  const texts = Object.entries(TXT.TEXT_SCREENS || {}).filter(([k]) => k.startsWith('career.style.'));
  ok(texts.length >= 55, `texts ${texts.length}`);
  ok(texts.every(([, v]) => !/·|—|\s\s|undefined/.test(v)), 'texts have no stray marks');
  const code = ['src/ui/screens/career_style.js', 'src/ui/celepick.js', 'src/ui/screens/career_post.js', 'src/ui/screens/career_hub.js', 'src/ui/career.js'].filter((f) => fs.existsSync(path.join(ROOT, f))).map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  for (const [, k] of code.matchAll(/'(career\.style\.[a-zA-Z0-9.]+[a-zA-Z0-9])'/g)) ok(k in TXT.TEXT_SCREENS, `text ${k}`);
});

await section('buying: exact coins, one short, twice, locked, unknown, and nothing else in the save moves', () => {
  const s0 = start();
  eq([s0.style.want, s0.style.own.length, s0.wallet.coin], ['', 0, 0], 'a new career');
  eq(ST.buyStyle(s0, 'ce_punch').code, 'coin', 'no coins');
  const a = cp(s0); a.wallet.coin = 119;
  const r0 = ST.buyStyle(a, 'ce_punch', 0);
  eq([r0.ok, r0.code, r0.state.wallet.coin, r0.state.style.own], [false, 'coin', 119, []], 'one coin short'); ok(r0.state === a, 'a refusal hands back the very same state');
  eq(ST.canBuy(a, 'ce_punch').miss, 1, 'missing one');
  a.wallet.coin = 120;
  const before = JSON.stringify(a);
  const r1 = ST.buyStyle(a, 'ce_punch', 1);
  eq([r1.ok, r1.cost, r1.state.wallet.coin, r1.state.style.own, r1.state.style.wear.cele, r1.state.style.want], [true, 120, 0, ['ce_punch'], ['ce_fist', 'ce_punch', 'ce_clap'], ''], 'exact coins');
  eq(JSON.stringify(a), before, 'the old state is not touched');
  const rest = (x) => { const c = cp(x); delete c.style; delete c.wallet; return c; };
  eq(rest(r1.state), rest(a), 'only coins and style change');
  const b = cp(r1.state); b.wallet.coin = 5000;
  const r2 = ST.buyStyle(b, 'ce_punch', 0);
  eq([r2.ok, r2.code, r2.state.wallet.coin, r2.state.style.own.length], [false, 'have', 5000, 1], 'twice');
  for (const id of [...FREE.cele, FREE.shot, FREE.drib]) eq(ST.buyStyle(b, id).code, 'have', `free ${id}`);
  for (const id of ['nope', '', null, undefined, 'ce_', '__proto__', 'constructor']) { const x = ST.buyStyle(b, id); eq([x.ok, x.code, x.state.wallet.coin], [false, 'unknown', 5000], `unknown ${id}`); }
  for (const x of STYLES.filter((y) => y.need)) { const p = cp(s0); p.wallet.coin = 99999; const q = ST.buyStyle(p, x.id); eq([q.ok, q.code, q.state.wallet.coin], [false, 'need', 99999], `locked ${x.id}`); ok(!ST.isOpen(p, x.id), `${x.id} is shut on the first day`); }
  let all = rich(s0, 33330);
  for (const x of STYLES.filter((y) => y.price)) { const q = ST.buyStyle(all, x.id, 0); ok(q.ok, `buy ${x.id} ${q.code}`); all = q.state; ok(ST.wornAt(all, x.id) === 0, `${x.id} is worn at once`); ok(distinct(all), `three different after ${x.id}`); }
  eq([all.wallet.coin, all.style.own.length], [0, 30], 'the whole shelf costs 33,330');
  const m = S.migrate(all); ok(m.ok && !m.fixed.includes('style'), 'a full shelf is a sound save'); eq(m.doc.style, all.style, 'and is read back the same');
  ok(JSON.stringify(all.style).length < 1024, `style block ${JSON.stringify(all.style).length} bytes`);
});

await section('needs: each kind opens exactly at its number', () => {
  const at = { lv: (s, n) => { s.me.lv = n; }, pop: (s, n) => { s.me.pop = n; }, deed: (s, n) => { s.season.my.raw.g = n - 1; s.season.my.raw.a = 1; }, m: (s, n) => { s.season.my.raw.m = n; } };
  for (const x of STYLES.filter((y) => y.need)) {
    const [kind, n] = x.need; const s = start(); s.wallet.coin = x.price;
    at[kind](s, n - 1 || 1); if (n > 1) ok(!ST.isOpen(s, x.id), `${x.id} at ${n - 1}`);
    at[kind](s, n); ok(ST.isOpen(s, x.id) && ST.buyStyle(s, x.id).ok, `${x.id} at ${n}`);
  }
  const df = start(byRole.DF); df.season.my.raw.st = 4; df.season.my.raw.g = 1; eq(ST.deedOf(df), 5, 'a defender counts steals');
  const fw = start(byRole.FW); fw.season.my.raw.st = 4; fw.season.my.raw.g = 1; eq(ST.deedOf(fw), 1, 'a forward does not');
  const gk = keeper('k'); gk.season.my.raw.sv = 6; eq(ST.deedOf(gk), 6, 'a goalkeeper counts saves');
  const p = start(); p.me.pop = 9.99; ok(!ST.isOpen(p, 'ce_fold'), 'popularity 9.99 is not 10');
});

await section('wearing: three different celebrations whatever is pressed, swap, one shot, one dribble', () => {
  let s = rich(start());
  for (const id of ['ce_punch', 'ce_tea', 'sh_toe', 'dr_bull']) s = ST.buyStyle(s, id, 2).state;
  eq([s.style.wear.cele, s.style.wear.shot, s.style.wear.drib], [['ce_fist', 'ce_hop', 'ce_tea'], 'sh_toe', 'dr_bull'], 'worn');
  const sw = ST.wearStyle(s, 'ce_tea', 0); eq(sw.state.style.wear.cele, ['ce_tea', 'ce_hop', 'ce_fist'], 'two places change over');
  eq(ST.wearStyle(s, 'ce_tea', 2).code, 'using', 'the same place again');
  eq(ST.wearStyle(s, 'ce_zen', 0).code, 'none', 'not owned'); eq(ST.wearStyle(s, 'zz', 0).code, 'unknown', 'unknown');
  eq(ST.wearStyle(s, 'sh_basic').state.style.wear.shot, 'sh_basic', 'back to the plain shot');
  const r = R.hashRng('wear'); const mine = STYLES.filter((x) => ST.ownsStyle(s, x.id)).map((x) => x.id);
  for (let i = 0; i < 400; i++) { const q = ST.wearStyle(s, mine[Math.floor(R.rand(r) * mine.length)], Math.floor(R.rand(r) * 5) - 1); s = q.state; ok(distinct(s) && s.style.wear.shot.startsWith('sh_') && s.style.wear.drib.startsWith('dr_'), `step ${i} ${JSON.stringify(s.style.wear)}`); }
  const w = ST.wantStyle(start(), 'dr_close'); eq([w.ok, w.state.style.want], [true, 'dr_close'], 'goal'); eq(ST.wantStyle(w.state, 'dr_close').code, 'using', 'already the goal'); eq(ST.wantStyle(w.state, 'ce_hop').code, 'have', 'a free one is no goal');
  const near = cp(w.state); eq([ST.wantOf(near).left, ST.wantOf(near).ready], [3600, false], 'coins to go');
});

await section('after a match: gifts once, newly open once, counters, the title on a forfeit, seasons are not counted twice', async () => {
  const r = R.hashRng('gift');
  const play = (s, edit) => { const pre = M.preview(s); const k = M.kickoff(s); const sum = playBot(k.intent, pre, 'normal', r, { s14: true }); if (edit) edit(sum, k); return M.applySummary(k.state, sum, k.intent.context.career); };
  let s = start();
  const me = G.MY_SLOT.FW;
  const three = (kind) => (sum) => { sum.goals = [0, 1, 2].map((i) => ({ tick: 600 + i, half: 1, team: 0, by: me, assist: -1, kind, foot: 'R' })); sum.players[me].rec.goals = 3; sum.score = [Math.max(3, sum.score[0]), 0]; };
  let x = play(s, three('header'));
  eq([x.report.style.gift, x.state.style.n.hat, x.state.style.n.air], [['ce_flip', 'sh_volley'], 1, 3], 'three headers in one match');
  eq(x.state.wallet.coin, x.report.coin.total, 'gifts cost nothing');
  ok(ST.ownsStyle(x.state, 'ce_flip') && x.state.style.wear.cele.join() === FREE.cele.join(), 'a gift is owned, not put on by itself');
  x = play(x.state, three('volley')); eq(x.report.style.gift, [], 'the same gift does not come twice');
  let own = rich(start()); own = ST.buyStyle(own, 'ce_flip').state; const y = play(own, three('normal')); eq([y.report.style.gift, y.state.style.own.filter((k) => k === 'ce_flip').length], [[], 1], 'a bought one is not given again');
  const as = play(start(), (sum) => { sum.goals = [0, 1, 2, 3].map((i) => ({ tick: 600 + i, half: 1, team: 0, by: 4, assist: me, kind: 'header', foot: 'R' })); sum.players[me].rec.goals = 0; }); eq(as.state.style.n.air, 0, 'an assist to a header is not a header');
  // 새로 열림은 한 번만 알린다
  let o = start(); o.me.lv = 3; const news = [];
  for (let i = 0; i < 6; i++) { const q = play(o); news.push(...q.report.style.open); o = q.state; if (i === 1) o.me.lv = Math.max(o.me.lv, 5); }
  ok(news.length && new Set(news).size === news.length, `opened once each: ${news}`); ok(news.every((id) => o.style.open.includes(id) && o.style.fresh.includes(id)), 'and marked in the shop');
  const seen = ST.sawStyle(o, news[0]); ok(seen.ok && !seen.state.style.fresh.includes(news[0]), 'the mark goes away');
  // 시즌의 끝: 활약과 경기 수가 두 번 세어지지 않는다
  for (const role of ['FW', 'DF', 'GK']) {
    const p0 = role === 'GK' ? keeper('gk') : start(byRole[role]);
    let q = await playSeason(p0, 'good', r, { stop: 6, s14: true });
    const last = play(q); q = last.state;
    ok(!!q.season.end, `${role} the season is closed`);
    const sum = q.history[0];
    const a = [ST.deedOf(q), ST.playedOf(q), ST.goalsOf(q)];
    eq([a[1], a[2]], [7, sum.g], `${role} seven matches`);
    const next = T.acceptOffer(q, q.season.end.pick).state;
    eq([ST.deedOf(next), ST.playedOf(next), ST.goalsOf(next)], a, `${role} the same after signing`);
  }
  // 마지막 경기를 기권하고도 우승하면 선물이 온다
  let c = await playSeason(start(), 'good', r, { stop: 6 });
  c.season.tables[SE.myLeague(c).id] = c.season.tables[SE.myLeague(c).id].map((row, i) => (c.leagues[SE.myLeague(c).id].clubs[i] === c.club.id ? [18, 6, 0, 40, 2] : row));
  c.season.tables = cp(c.season.tables);
  const k = M.kickoff(c); const f = M.applyForfeit(k.state, k.intent.context.career);
  ok(f.ok && f.report.ended, 'forfeit closes the season');
  if (f.state.season.end.champ) eq([f.report.style.gift, f.state.style.n.champ], [['ce_phone'], 1], 'champion by forfeit gets the phone'); else console.log('     (the forfeit test did not end as champion: rank ' + f.state.season.end.rank + ')');
  ok(f.state.season.end.champ, 'the forced table makes a champion');
  const coin = f.state.wallet.coin - k.state.wallet.coin; eq(coin, f.state.season.end.prize, 'only the prize was paid');
});

await section('saves of trial 6 (no style block): coins, attributes, schedule and the next seed stay', async () => {
  const r = R.hashRng('old');
  const old = (s) => { const c = cp(s); delete c.style; return c; };
  const list = [['new', start()], ['mid season', await playSeason(start(), 'normal', r, { stop: 4 })]];
  const one = await playSeason(start(), 'good', r); list.push(['season closed', one]);
  list.push(['second season', await playSeason(T.acceptOffer(one, one.season.end.pick).state, 'normal', r, { stop: 3 })]);
  const df = await playSeason(start(byRole.DF), 'normal', r); list.push(['DF', await playSeason(T.acceptOffer(df, df.season.end.pick).state, 'normal', r, { stop: 2 })]);
  list.push(['GK', await playSeason(keeper('old'), 'normal', r)]);
  for (const [name, s] of list) {
    const was = old(s); const m = S.migrate(was);
    ok(m.ok, `${name}: ${m.code} ${m.errors}`); if (!m.ok) continue;
    ok(!m.fixed.includes('style'), `${name}: a missing block is not damage`);
    eq(old(m.doc), was, `${name}: everything else is the same`);
    const next = (d) => { if (SE.seasonOver(d)) return null; const k = M.kickoff(d); const c = k.intent.config; return [c.seed, c.home.lineup, c.away.lineup].map((v) => JSON.stringify(v, (key, val) => (key === 'style' ? undefined : val))); };
    eq(next(m.doc), next(s), `${name}: the same next match`);
    ok(distinct(m.doc), `${name}: wearing`);
    eq(m.doc.style.n.champ, s.history.filter((h) => h.rank === 1).length, `${name}: titles`);
    eq(m.doc.style.own, s.history.some((h) => h.rank === 1) ? ['ce_phone'] : m.doc.style.own.filter((id) => id !== 'ce_phone'), `${name}: a champion of the past has the phone`);
    const past = s.history.reduce((a, h) => a + h.m, 0);
    if (s.me.role === 'DF') eq(m.doc.style.n.st, Math.ceil(past * 0.6), `${name}: steals of the past`);
    if (s.me.role === 'GK') eq(m.doc.style.n.sv, Math.ceil(past * 0.6), `${name}: saves of the past`);
    const twice = S.migrate(m.doc); eq(twice.doc, m.doc, `${name}: a second reading changes nothing`); ok(!twice.fixed.includes('style'), `${name}: no notice`);
  }
});

await section('damaged saves: always opens, three different celebrations, coins stay, one notice', () => {
  const base = ST.buyStyle(ST.buyStyle(rich(start(), 5000), 'ce_punch', 0).state, 'sh_toe').state;
  const coin = base.wallet.coin;
  const cases = {
    number: () => 7, text: () => 'x', null: () => null, array: () => [1, 2],
    'unknown id worn': (x) => ({ ...x, wear: { cele: ['ce_moon', 'ce_hop', 'ce_clap'], shot: 'sh_moon', drib: 7 } }),
    'odd ids owned': (x) => ({ ...x, own: ['ce_punch', 'ce_punch', 'DROP TABLE', 5, null, 'xx_no', 'ce_9'] }),
    'same twice': (x) => ({ ...x, wear: { ...x.wear, cele: ['ce_hop', 'ce_hop', 'ce_hop'] } }),
    'not owned': (x) => ({ ...x, wear: { cele: ['ce_zen', 'ce_spin', 'ce_flip'], shot: 'sh_cannon', drib: 'dr_close' } }),
    'mixed shelves': (x) => ({ ...x, wear: { cele: ['sh_toe', 'dr_basic', 'ce_punch'], shot: 'ce_punch', drib: 'sh_toe' } }),
    'negative and odd numbers': (x) => ({ ...x, n: { st: -4, sv: 1.5, air: '3', mis: 1e9, hat: null } }),
    'wear is gone': (x) => { const c = { ...x }; delete c.wear; return c; },
    'too many': (x) => ({ ...x, own: Array.from({ length: 200 }, (_, i) => 'ce_' + 'abcdefghij'[i % 10] + 'abcdefghijklmnopqrst'[Math.floor(i / 10)] + 'x') }),
    'goal already owned': (x) => ({ ...x, want: 'ce_punch' }),
  };
  for (const [name, fn] of Object.entries(cases)) {
    const d = cp(base); d.style = fn(d.style);
    const m = S.migrate(d);
    ok(m.ok && m.fixed.includes('style'), `${name}: opens and tells (${m.code})`);
    ok(distinct(m.doc), `${name}: three different ${JSON.stringify(m.doc.style.wear)}`);
    ok(ST.ownsStyle(m.doc, m.doc.style.wear.shot) && styleOf(m.doc.style.wear.shot).shelf === 'shot' && styleOf(m.doc.style.wear.drib).shelf === 'drib', `${name}: shot and dribble`);
    eq(m.doc.wallet.coin, coin, `${name}: coins`);
    ok(Object.values(m.doc.style.n).every((v) => Number.isInteger(v) && v >= 0), `${name}: numbers`);
    ok(m.doc.style.own.length <= 60, `${name}: length`);
    const again = S.migrate(m.doc); ok(!again.fixed.includes('style'), `${name}: the notice comes once`); eq(again.doc.style, m.doc.style, `${name}: stable`);
    ok(!!M.kickoff(m.doc).intent.config.home.lineup[3].style, `${name}: the next match opens`);
  }
  const later = cp(base); later.style.own.push('ce_moonwalk'); const m = S.migrate(later);
  ok(!m.fixed.includes('style') && m.doc.style.own.includes('ce_moonwalk'), 'an id of a later version is kept, not thrown away'); eq(ST.wearStyle(m.doc, 'ce_moonwalk').code, 'unknown', 'and cannot be worn here');
  const empty = cp(base); empty.style.want = ''; ok(!S.migrate(empty).fixed.includes('style'), 'no goal is not damage');
});

await section('export and import through the real store', async () => {
  const { openStore } = await load('src/core/store.js');
  const page = async () => { const m = new Map(); const storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i], get length() { return m.size; } }; const x = await openStore({ claude: null, storage, now: () => 1e12 }); await x.read('profile'); return x; };
  let s = rich(start(), 9000); for (const id of ['ce_punch', 'ce_fold', 'sh_bend', 'dr_samba']) s = ST.buyStyle(s, id, 1).state; s = ST.wantStyle(s, 'ce_zen').state;
  const a = await page(); await a.read('career.1'); const w = await a.write('career.1', s); await a.idle(); ok(w.ok, `write ${w.err}`);
  const text = a.exportText('career.1'); ok(typeof text === 'string' && text.length > 100, 'export');
  const b = await page(); const im = await b.importText(text); ok(im.ok, `import ${im.err || im.code}`);
  const doc = im.doc || (await b.read('career.1')).doc; const m = S.migrate(doc);
  ok(m.ok && !m.fixed.includes('style'), 'sound'); eq(m.doc.style, s.style, 'the same style block'); eq(m.doc.wallet.coin, s.wallet.coin, 'the same coins');
});

await section('styles of others: one mate, four clubs, no celebration twice in a league, no random stream touched', async () => {
  const r = R.hashRng('stars');
  for (let k = 0; k < 12; k++) {
    const s = start(k % 2 ? byRole.MF : byRole.FW, 'stars' + k); if (k % 3 === 2) s.season.n = k;
    const rng = JSON.stringify(s.rng); const list = ST.starsOf(s);
    eq(list.length, 5, 'five of them'); eq(new Set(list.map((x) => x.club)).size, 5, 'five clubs'); eq(list[0].club, s.club.id, 'mine first');
    ok(list.every((x) => [2, 3, 4].includes(x.slot)) && list[0].slot !== G.MY_SLOT[s.me.role], 'outfield, not my place');
    const ce = list.map((x) => x.style.cele[0]); eq(new Set(ce).size, 5, 'celebrations differ');
    ok(list.every((x) => [x.style.cele[0], x.style.shot, x.style.drib].filter((id) => styleOf(id).price >= 600).length === 2), 'two showy moves each');
    eq(JSON.stringify(s.rng), rng, 'streams'); eq(ST.starsOf(s), list, 'the same every time');
    const c = M.kickoff(s).intent.config; const all = [...c.home.lineup, ...c.away.lineup];
    ok(all.every((d) => PD.validateDef(d).ok), `definitions are valid ${JSON.stringify(all.map((d) => PD.validateDef(d).errors).filter((e) => e.length)[0] || '')}`);
    eq(c.home.lineup[G.MY_SLOT[s.me.role]].style, { cele: FREE.cele, shot: 'sh_basic', drib: 'dr_basic', turn: 0 }, 'mine');
  }
  // 본 것은 그 경기에서 실제로 나온 것만
  let s = start(byRole.FW, 'seen'); const mate = ST.starsOf(s)[0];
  const k = M.kickoff(s); const sum = playBot(k.intent, M.preview(s), 'normal', r, { s14: true }); const defs = [...k.intent.config.home.lineup, ...k.intent.config.away.lineup];
  sum.players.forEach((p, i) => { p.def = defs[i]; for (const key of Object.keys(p.rec)) p.rec[key] = 0; });
  const quiet = M.applySummary(k.state, sum, k.intent.context.career); eq(quiet.report.style.seen, [], 'nothing was shown');
  sum.players[mate.slot].rec.goals = 1; sum.players[mate.slot].rec.shots = 1; const q = M.applySummary(k.state, sum, k.intent.context.career);
  eq(q.report.style.seen[0], mate.style.cele[0], 'the celebration of my mate'); ok(q.state.style.seen.includes(mate.style.cele[0]), 'is remembered in the shop');
  sum.players[G.MY_SLOT.FW].rec.goals = 2; ok(!M.applySummary(k.state, sum, k.intent.context.career).report.style.seen.some((id) => FREE.cele.includes(id)), 'my own free moves are not news');
});

if (!QUICK) await section('the simulation does not know styles: the same hash with and without def.style', async () => {
  const SIM = await load('src/sim/index.js');
  const bare = (c) => { const x = cp(c); for (const t of [x.home, x.away]) t.lineup = t.lineup.map((d) => { const y = { ...d }; delete y.style; return y; }); return x; };
  const run = (config, ticks) => { const m = SIM.createMatch({ ...config, humans: [] }); const out = []; for (let i = 0; i < ticks && m.phase !== 'ended'; i++) { SIM.step(m, []); if (i % 300 === 299) out.push(SIM.hashMatch(m)); } return [out, SIM.hashMatch(m)]; };
  const t0 = process.hrtime.bigint(); let goals = 0;
  for (let k = 0; k < 20; k++) {
    let s = rich(start([byRole.FW, byRole.MF, byRole.DF][k % 3], 'sim' + k)); s = ST.buyStyle(ST.buyStyle(ST.buyStyle(s, 'ce_zen').state, 'sh_cannon').state, 'dr_close').state;
    const c = M.kickoff(s).intent.config; ok([...c.home.lineup, ...c.away.lineup].some((d) => d.style), 'styles are there');
    const long = k < 3 ? 9000 : 1500; const a = run(c, long); const b = run(bare(c), long); eq(a, b, `match ${k}`); goals += a[0].length;
  }
  console.log(`     20 matches twice in ${Number((process.hrtime.bigint() - t0) / 1000000n) / 1000} s`);
});

if (!QUICK) await section('the simulation does not know the clothes: the same hash with everything worn and with nothing worn', async () => {
  const { randInt } = R, SIM = await load('src/sim/index.js'), GE = await load('src/data/career/gear.js');
  const pick = (r, slot) => { const L = GE.gearIn(slot); return L[randInt(r, 0, L.length - 1)].id; }, SLOTS = ['hd', 'kt', 'ar', 'sk', 'bt'], INK = ['tR', 'tL', 'tG', 'tN'], TT = GE.gearIn('tt').map((x) => x.id);
  const run = (config, ticks) => { const m = SIM.createMatch({ ...config, humans: [] }); const out = []; for (let i = 0; i < ticks && m.phase !== 'ended'; i++) { SIM.step(m, []); if (i % 300 === 299) out.push(SIM.hashMatch(m)); } return [out, SIM.hashMatch(m)]; };
  for (let k = 0; k < 8; k++) {
    const r = R.hashRng('clothes' + k), c = M.kickoff(start([byRole.FW, byRole.MF, byRole.DF][k % 3], 'gear' + k)).intent.config, w = cp(c), n = cp(c);
    for (const t of [w.home, w.away]) for (const d of t.lineup) d.gear = { ...Object.fromEntries(SLOTS.map((x) => [x, pick(r, x)])), ...Object.fromEntries(INK.map((x) => [x, TT[randInt(r, 0, TT.length - 1)]])) };
    for (const t of [n.home, n.away]) for (const d of t.lineup) delete d.gear;
    const long = k < 2 ? 9000 : 1500; eq(run(w, long), run(n, long), `match ${k}`);
  }
  const used = fs.readdirSync(path.join(ROOT, 'src/sim'), { recursive: true }).filter((f) => f.endsWith('.js') && /(def|hero)\.gear\b|career\/gear/.test(fs.readFileSync(path.join(ROOT, 'src/sim', f), 'utf8').replace(/\/\/.*$/gm, '')));
  eq(used, [], 'sim files that mention the clothes');
});

await section('later leagues: the word-play leagues fit the ladder, and the two leagues of today stay as they are', async () => {
  const L = await load('src/data/career/leagues.js'), W = await load('src/data/career/leagues_later.js'), FX = await load('src/career/fixtures.js'), N = await load('src/career/news.js'), NT = await load('src/data/career/news_text.js');
  const { CB } = await load('src/data/career/career_balance.js'), { getNation } = await load('src/data/career/nations.js');
  const LADDER = [['kr_l6', '동네 조기축구'], ['kr_l5', '생활축구 권역 리그'], ['kr_l4', '떡케이크 리그'], ['kr_l3', '핫케이크 리그'], ['kr_l2', '컵케이크 리그'], ['kr_l1', '케이크 리그']].slice(0, L.OPEN_TIER + 1);
  eq(L.LEAGUES.map((l) => [l.id, l.ko, l.up, l.down]), LADDER.map(([id, ko], i) => [id, ko, i + 1 < LADDER.length ? LADDER[i + 1][0] : null, i ? LADDER[i - 1][0] : null]), 'the leagues of today'); eq(L.CLUBS.length, LADDER.reduce((n, _, i) => n + (i < 4 ? 8 : 12), 0), 'their clubs');
  eq(W.LATER_LEAGUES.length, 14, 'fourteen leagues'); eq(W.LATER_CLUBS.length, 120, 'their clubs');
  eq([2, 3, 4, 5, 6, 7, 8].map((t) => W.LATER_LEAGUES.filter((l) => l.tier === t).length), [1, 1, 1, 1, 3, 3, 4], 'leagues per tier');
  let id = 'kr_l4'; const way = []; while (id) { way.push(id); id = W.LATER_LEAGUES.find((l) => l.id === id).up; } eq(way, ['kr_l4', 'kr_l3', 'kr_l2', 'kr_l1'], 'the way up in Korea');
  const ids = new Set([...L.CLUBS, ...W.LATER_CLUBS].map((c) => c.id)); eq(ids.size, 136, 'no club twice');
  const shape = Object.keys(L.CLUBS[0]);
  for (const l of W.LATER_LEAGUES) {
    const cl = W.LATER_CLUBS.filter((c) => c.league === l.id), T = CB.tiers[l.tier];
    ok(!!T && !!getNation(l.country), `${l.id} tier and country`); eq(cl.length, T.n + 1, `${l.id} has one opponent for each round`);
    const rounds = FX.roundRobin(cl.length, 1, l.id), met = new Set(rounds.flat().map(([a, b]) => [a, b].sort((x, y) => x - y).join())); eq([rounds.length, met.size], [T.n, (cl.length * T.n) / 2], `${l.id} everybody meets once`);
    for (const c of cl) {
      ok(shape.every((k) => c[k] !== undefined) && c.name && c.label && cl.some((x) => x.id === c.rival), `${c.id} shape`);
      eq(L.clubLines(c).filter(Boolean).join(' '), L.clubName(c), `${c.id} lines`); ok(L.clubShort(c).length <= 6, `${c.id} short`);
    }
  }
  eq([L.clubName(L.getClub('kr6_mangwon')), L.clubLines(L.getClub('kr6_mangwon')), L.clubShort(L.getClub('kr6_mangwon'))], ['망원동 새벽회', ['망원동', '새벽회'], '새벽회'], 'the clubs of today read as before');
  eq(W.openLeagues(2).leagues.map((l) => l.id), ['kr_l4'], 'open one tier'); eq(W.openLeagues(5).clubs.length, 40, 'open Korea');
  // 기사 옆의 소식: 빈칸이 남지 않고 짧으며, 옛 기사의 차례 번호는 그대로다
  const st = start(byRole.FW, 'news'), base = st.news[0]; eq(NT.SIDES.N0[5], '줄넘기 교실 새 학기', 'old numbers N0'); eq(NT.SIDES.N1[5], '골목 화분 가꾸기 모집', 'old numbers N1');
  for (const fmt of ['N0', 'N1', 'N2']) NT.SIDES[fmt].forEach((_, i) => { const a = { ...base, fmt, tpl: 0, body: 0, paper: 0, side: i }; ok(N.okArticle(a), 'can be drawn'); const [x] = N.renderArticle(a).side; ok(x.length <= 18 && !/[{}|]|undefined/.test(x), `side line ${x}`); });
});

await section('the pose writer: every celebration is written as three writes it, and the cup and the camera are in the hand', async () => {
  const { registerHooks } = await import('node:module'), at = (f) => pathToFileURL(path.join(ROOT, f)).href, addons = at('vendor/three/addons/');
  registerHooks({ resolve: (q, c, next) => (q === 'three' ? { url: at('vendor/three/three.module.js'), shortCircuit: true } : q.startsWith('three/addons/') ? { url: addons + q.slice(13), shortCircuit: true } : next(q, c)) });
  const [THREE, PA, AN, PM] = await Promise.all(['src/gfx/three.js', 'src/gfx/chars/procanim.js', 'src/gfx/chars/animator.js', 'src/gfx/chars/posemix.js'].map(load)); await load('src/gfx/chars/procparty.js');
  // 일반 선수의 뼈대만 GLB 에서 (겉면은 필요 없다)
  const b = fs.readFileSync(path.join(ROOT, 'assets/chars/generic.glb')), len = b.readUInt32LE(12), J = JSON.parse(b.toString('utf8', 20, 20 + len)), bin = 20 + len + 8, skin = J.skins[0], ac = J.accessors[skin.inverseBindMatrices], bv = J.bufferViews[ac.bufferView];
  const inv = (i) => new THREE.Matrix4().fromArray(Array.from({ length: 16 }, (_, k) => b.readFloatLE(bin + (bv.byteOffset || 0) + (ac.byteOffset || 0) + i * (bv.byteStride || 64) + k * 4)));
  const body = () => {
    const N = J.nodes.map((n, i) => { const o = skin.joints.includes(i) ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name || 'n' + i; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
    J.nodes.forEach((n, i) => (n.children || []).forEach((c) => N[i].add(N[c])));
    const model = new THREE.Group(); for (const i of J.scenes[J.scene || 0].nodes) model.add(N[i]);
    const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); m.bind(new THREE.Skeleton(skin.joints.map((i) => N[i]), skin.joints.map((_, i) => inv(i))), new THREE.Matrix4()); model.add(m);
    return { model, rig: PA.readRig(model), id: 0 };
  };
  const src = AN.createClipSource(null, PA.createProcAnim(THREE)), A = new AN.Animator(body(), src), B = new AN.Animator(body(), src);      // A 는 three 가, B 는 우리 것이 쓴다
  B.mo = { mix: new PM.PoseMixer(B.mixer), invalidate() {} };
  const state = (x) => { const out = []; x.actor.model.traverse((o) => { if (o.isBone || o.name === 'cup' || o.name === 'cam') out.push([o.name, o.visible, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()]); }); return out; };
  const differ = () => { const p = state(A), q = state(B); if (p.length !== q.length) return 'other bones'; for (let i = 0; i < p.length; i++) { const s = p[i][5] * q[i][5] + p[i][6] * q[i][6] + p[i][7] * q[i][7] + p[i][8] * q[i][8] < 0 ? -1 : 1; for (let k = 0; k < p[i].length; k++) if (k < 2 ? p[i][k] !== q[i][k] : Math.abs(p[i][k] - q[i][k] * (k >= 5 && k < 9 ? s : 1)) > 2e-6) return `${p[i][0]}[${k}] ${p[i][k]} != ${q[i][k]}`; } return ''; };
  const names = PA.createProcAnim(THREE).names().filter((n) => /^(st_|mt_)/.test(n)); ok(names.length >= 30, `clips ${names.length}`);
  const seen = { cup: 0, cam: 0 }, hand = (k) => B.actor.rig[k] && B.actor.rig[k].visible;
  for (const n of names) {
    const d = src.dur('proc:' + n); let bad = '';
    for (const u of [0, 0.13, 0.37, 0.5, 0.81, 1]) { for (const x of [A, B]) x.pose('proc:' + n, d * u); bad = bad || differ(); if (hand('cup')) seen.cup += 1; if (hand('cam')) seen.cam += 1; }
    ok(!bad, `${n}: ${bad}`);
    ok(!!hand('cup') === (n === 'st_tea') && !!hand('cam') === (n === 'st_photo'), `${n}: in the hand cup ${hand('cup')} camera ${hand('cam')}`);
  }
  eq(seen, { cup: 6, cam: 6 }, 'moments with the cup and with the camera');
  // 섞는 동안: 무게가 절반을 넘는 동작의 것이 손에 있다
  for (const [n, other, k] of [['st_tea', 'st_clap', 'cup'], ['st_photo', 'mt_fist', 'cam'], ['st_tea', 'st_photo', 'cup']]) for (const w of [1, 0.75, 0.52, 0.48, 0.2, 0]) {
    const two = [A, B].map((x) => { for (const a of x.actions.values()) a.setEffectiveWeight(0); const l = [[n, w], [other, 1 - w]].map(([q, v]) => { const a = x._action('proc:' + q, 0); a.time = 0.6; a.setEffectiveWeight(v); return a; }); if (x.mo) x.mo.mix.update(l); else x.mixer.update(0); return l; });
    ok(two.length === 2 && !differ(), `${n} ${w} with ${other}: ${differ()}`); eq(!!hand(k), w > 0.5, `${n} ${w}: ${k}`);
  }
});

await section('purity: the rules and the data stay away from the screen, the clock and chance', () => {
  const text = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok(!/from '.*(gfx|ui|sim)\//.test(text('src/data/career/styles.js') + text('src/career/style.js')), 'no gfx, ui or sim');
  ok(!/data\/career/.test(text('src/gfx/chars/stylemove.js').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')), 'the moves do not read the shop');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const used = walk(path.join(ROOT, 'src/sim')).filter((f) => /def\.style\b|\.cele\b|styles?\.js|data\/career|src\/career/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '')));
  eq(used.map((f) => path.basename(f)), [], 'sim files that mention it');
  ok(!/Math\.random|Date\b/.test(text('src/career/style.js')), 'no chance, no clock');
});

/** 약점의 말이 권하는 길과 그 반대 (문 K7, humanplay 의 --go): 측면으로 · 가운데로 · 받는 순간에 붙기 · 멀리서 차기 · 뺏으면 바로 앞으로 */
const SIDE = { press: ['wide', 'mid'], counter: ['mid', 'wide'], short: ['hug', 'hang'], long: ['mid', 'wide'], body: ['far', 'near'], trick: ['quick', 'slow'] };
const NUMBERS = new URL('./measured.json', import.meta.url), took = JSON.parse(fs.readFileSync(NUMBERS, 'utf8'));
if (process.argv.includes('--sides')) {
  const by = {};
  for (const f of process.argv.slice(process.argv.indexOf('--sides') + 1).filter((x) => x.endsWith('.json'))) for (const x of JSON.parse(fs.readFileSync(f, 'utf8')).sections.MATCH.extra) if (x.foe) (by[`${x.foe}.${x.go}`] ||= []).push(x);
  const cell = (l) => (l ? [l.length, Math.round((100 * l.reduce((a, x) => a + x.score[0], 0)) / l.length) / 100, Math.round((1000 * l.filter((x) => x.score[0] > x.score[1]).length) / l.length) / 10] : null);
  const sides = Object.fromEntries(Object.entries(SIDE).map(([k, [a, b]]) => [k, { said: cell(by[`${k}.${a}`]), other: cell(by[`${k}.${b}`]) }]).filter(([, v]) => v.said && v.other));
  for (const [k, v] of Object.entries(sides)) console.log(`${k.padEnd(8)} ${SIDE[k][0]} ${v.said[0]}판 골 ${v.said[1]} 승 ${v.said[2]}% · ${SIDE[k][1]} ${v.other[0]}판 골 ${v.other[1]} 승 ${v.other[2]}% → ${(v.said[1] / v.other[1]).toFixed(2)}배 ${v.said[1] >= 1.1 * v.other[1] ? 'ok' : '글을 색깔의 한 줄로 되돌린다'}`);
  if (process.argv.includes('--save')) { fs.writeFileSync(NUMBERS, JSON.stringify({ ...took, sides: { ...took.sides, ...sides } }, null, 1) + '\n'); console.log('썼다'); }
  process.exit(0);
}
await section('foe styles (measured)', async () => {
  const { OPEN_TIER } = L, w = Object.entries(took.styles || {}), v = w.map(([, x]) => x[1]);
  if (OPEN_TIER < 4) return;                                        // 컵케이크를 연 판부터 본다
  ok(w.length === 6 && w.every(([, x]) => x[0] >= 600) && Math.max(...v) - Math.min(...v) <= 8, `K6 win rates by style ${w.map(([k, x]) => `${k} ${x[1]}`).join(', ') || 'unmeasured'} (8 points apart at most)`);
  // K7: 말한 쪽의 골이 10% 넘게 많은 색깔에만 '빈 곳' 의 글이 있어야 한다
  const { TEXT_CUP } = await load('src/data/career/text_cup.js');
  for (const k of Object.keys(SIDE)) { const v = (took.sides || {})[k], said = Boolean(TEXT_CUP[`career.foe.weak.${k}`]); ok(v && (!said || v.said[1] >= 1.1 * v.other[1]), `K7 ${k}: the weak side pays ${v ? (v.said[1] / v.other[1]).toFixed(2) : 'unmeasured'} (1.10 where the line is shown)`); }
});

for (const f of fails) console.log('  FAIL ' + f);
console.log(`style_proof: ${pass} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
