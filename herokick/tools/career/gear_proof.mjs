#!/usr/bin/env node
// tools/career/gear_proof.mjs — 상점 · 기술 · 후원 · 수업의 규칙을 증명한다 (docs/SHOP_SPEC.md 8장 · 10.2 의 R). 담당 career.
//   node tools/career/gear_proof.mjs            모두 내보낸 판(ship_all.mjs)에서 재고, 끈 판을 다른 프로세스에서 돌려 견준다
//   node tools/career/gear_proof.mjs --off      끈 판만: 새 규칙이 아무 일도 하지 않는가 (위의 명령이 스스로 부른다)
// 재는 것: 두 번 셈하지 않는가(결과를 두 번 적용, 가운데에서 다시 읽기) · 기권 · 모르는 id · 옛 저장 · 망가진 칸 · 난수를 더 뽑지 않는가 · 두 번 열어도 같은가 · 소유자의 저녁(레벨 11, 644 코인)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ship } from './ship_all.mjs';

const OFF = process.argv.includes('--off'), PLAIN = process.argv.includes('--plain');
ship(OFF ? 'off' : 'on', OFF || PLAIN ? { hunt: false } : {});                       // --plain: 켠 판이지만 모자 사냥만 끔. 끈 판과 스페셜의 차례가 같아 끝까지 견줄 수 있다
const HERE = path.dirname(fileURLToPath(import.meta.url));
const { load, playBot, playSeason } = await import('./bot.mjs');
const { live, shelf, seeCounts } = await import('./shop_bot.mjs');
const { TEXT_CUP } = await load('src/data/career/text_cup.js');      // 컵의 칭호
const [G, A, L, ST, M, T, S, SE, GR, R, CN, QU, D, PD, DG, DL, DA, DS, LG, CBM, SP, STY, TXG] = await Promise.all(['src/career/gear.js', 'src/career/ability.js', 'src/career/loop.js', 'src/career/style.js', 'src/career/match.js', 'src/career/transfer.js',
  'src/career/state.js', 'src/career/season.js', 'src/career/growth.js', 'src/career/rng.js', 'src/career/counter.js', 'src/career/quest.js', 'src/data/index.js', 'src/data/playerdef.js', 'src/data/career/gear.js', 'src/data/career/loop.js', 'src/data/abilities.js',
  'src/data/career/styles.js', 'src/data/career/leagues.js', 'src/data/career/career_balance.js', 'src/data/career/specials.js', 'src/career/style.js', 'src/data/career/text_career.js'].map(load));
await D.loadData();
const { CB } = CBM;

let pass = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass += 1; else fails.push(what); return cond; };
const js = (x) => JSON.stringify(x);
const eq = (a, b, what) => ok(js(a) === js(b), `${what}: ${String(js(a)).slice(0, 220)} != ${String(js(b)).slice(0, 220)}`);
const section = (name, fn) => { const p = pass, f = fails.length, t = Date.now(); fn(); console.log(`${fails.length === f ? 'ok  ' : 'FAIL'} ${name} (${pass - p} checks, ${Date.now() - t} ms)`); for (const x of fails.slice(f, f + 6)) console.log('     ' + x); };
const cp = (x) => JSON.parse(JSON.stringify(x));
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) freeze(v); } return o; };
const NEWCOLS = ['gear', 'teach', 'spon'];
/** 새 칸을 뺀 문서 */
const without = (d) => { const x = cp(d); for (const k of [...NEWCOLS, 'call']) delete x[k]; delete x.me.abil; delete x.me.sp; delete x.sum; delete x.updatedAt; return x; };
const again = (s) => { const m = S.migrate(cp(s)); if (!m.ok) throw new Error('reload ' + js(m.errors)); return m.doc; };

const SAVES = [];
for (const f of ['t6.json', 't7.json']) for (const [k, d] of Object.entries(JSON.parse(fs.readFileSync(path.join(HERE, 'saves', f), 'utf8')))) SAVES.push([`${f.slice(0, 2)}/${k}`, d]);
const save = (name) => S.migrate(SAVES.find((x) => x[0] === name)[1]).doc;
const PRESET = { FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' };
const born = (role, seed, k = 0) => { const d = S.presetDraft(PRESET[role]); d.name = '가온'; d.nameEn = 'GAON'; return T.joinClub(S.createCareer(d, seed), LG.clubsOf('kr_l6')[k % 8]).state; };
const defOk = (sq, what) => { for (const q of sq) for (const d of q) { const v = PD.validateDef(d); ok(v.ok !== false, `${what} ${d.id}: ${js(v.errors || v)}`); } };
const rngOf = (seed) => ({ s: R.hash('gear-proof', seed) >>> 0 });

/** 한 경기의 요약을 손으로 만든다: rec 와 mis 와 ab 만 준다 */
function summary(intent, { score = [1, 0], rec = {}, mis = {}, ab = {} } = {}) {
  const H = intent.config.home, W = intent.config.away, zero = { goals: 0, assists: 0, shots: 0, passes: 0, steals: 0, hits: 0, knockdowns: 0, saves: 0, perfectDodges: 0, clashWins: 0, specials: 0 };
  const players = Array.from({ length: 10 }, (_, id) => ({ id, heroId: null, team: id < 5 ? 0 : 1, rec: { ...zero }, mvp: 0 }));
  Object.assign(players[intent.context.career.mySlot].rec, rec);
  const all = Object.fromEntries([...CN.KEYS, ...DL.NEW_KEYS].map((k) => [k, 0]));
  return { home: { id: H.id, name: H.name, short: H.short }, away: { id: W.id, name: W.name, short: W.short }, pitch: intent.config.pitch, seed: intent.config.seed, ball: 'classic', score, winner: score[0] > score[1] ? 0 : score[0] < score[1] ? 1 : -1,
    golden: false, judged: false, ticks: 7200, teams: [{}, {}], players, mvp: 0, goals: [], mis: { ...all, 't.g': score[0], 'o.g': score[1], 'o.g.h1': score[1], ...mis }, ab };
}
const go = (s, x) => { const k = M.kickoff(s), ctx = k.intent.context.career, sum = summary(k.intent, x), res = M.applySummary(k.state, sum, ctx); return { k, ctx, sum, res, s: res.state, rep: res.report }; };

/** 시즌 셋을 같은 봇이 뛴다: 새 규칙이 있는 판과 없는 판이 같은 길을 가는가 (새 칸을 뺀 문서의 해시) */
async function road() {
  const out = {};
  for (const role of ['FW', 'MF', 'DF']) {
    let s = born(role, `road-${role}`);
    const r = R.hashRng('road', role);
    for (let n = 0; n < 3; n++) { s = await playSeason(s, 'good', r); s = T.acceptOffer(s, s.season.end.pick).state; }
    out[role] = { rng: s.rng, coin: s.wallet.coin, tier: s.club.tier, lv: s.me.lv, hash: R.hash(js(without(s))) >>> 0 };
  }
  return out;
}
if (OFF || PLAIN) {
  const out = { road: await road(), off: [] };
  if (OFF) {
    const s = save('t7/FW_mid');
    const say = (name, v) => out.off.push([name, v]);
    say('goods', DG.GEAR_SLOTS.flatMap((k) => G.goodsList(s, k)).length + DA.AB_CATS.flatMap((k) => A.abilList(s, k)).length);
    say('loop', [L.sponList(s).length, L.lessonList(s).length, L.lessonNow(s), L.nearest(s), L.titleOf(s), A.spChoices(s).length]);
    say('codes', [G.buyGear(s, 'hd_nice').code, G.pickFirst(s, 'hd_nice').code, G.wearGear(s, 'hd_gat').code, A.buyAbil(s, 'ab_phantom').code, L.signSpon(s, 'boot_b').code, L.setLesson(s, 'T01').code, A.pickSp(s, 'c_shot_blast').code]);
    const p = M.preview(s);
    say('defs', p.squads.flat().some((d) => d.gear || d.abil || d.abilHand || Object.keys(d.spPow).length || Object.values(d.specials).some(Boolean)));
    const m = go(s, { score: [3, 0], rec: { goals: 3, shots: 5 }, mis: { g: 3, beat: 9, 'sh.on': 5, st: 4 }, ab: { ab_phantom: 4 } });
    say('report', [m.rep.gear, m.rep.teach, m.rep.spon, m.rep.abil, m.rep.title]);
    say('context', Object.keys(m.ctx).filter((k) => ['wear', 'spon', 'W', 'teach', 'abil', 'sp'].includes(k)));
    // 켠 판이 쓴 저장을 끈 판이 열고 한 경기 뛴다: 가진 것이 그대로 남는다
    const rich = JSON.parse(fs.readFileSync(0, 'utf8')), back = S.migrate(cp(rich)), after = go(back.doc, { rec: { goals: 1, shots: 1 }, mis: { g: 1 } });
    say('rich', [back.ok, back.fixed, js(after.s.gear.own) === js(rich.gear.own), js(after.s.gear.wear) === js(rich.gear.wear), js(after.s.me.abil.own) === js(rich.me.abil.own), js(after.s.teach.done) === js(rich.teach.done), after.s.spon.id === rich.spon.id, after.rep.spon]);
  }
  process.stdout.write(js(out)); process.exit(0);
}

// ── 옛 저장 ───────────────────────────────────────────────────────────────────
section('every old save opens quietly: coins, level, records, styles, luck stay; two opens equal one', () => {
  for (const [name, old] of SAVES) {
    const frozen = js(old), m = S.migrate(old), d = m.doc;
    if (!ok(m.ok, `${name} opens: ${js(m.errors)}`)) continue;
    eq(js(old), frozen, `${name} the read document is left alone`);
    eq(m.fixed.filter((x) => ['gear', 'abil', 'teach', 'spon', 'call', 'style'].includes(x)), [], `${name} nothing is called mended`);
    eq([d.wallet, d.me.lv, d.me.xp, d.me.ap, d.me.attr, d.me.pop, d.me.role, d.me.name, d.rng, d.seed, d.history, d.club && d.club.id], [old.wallet, old.me.lv, old.me.xp, old.me.ap, old.me.attr, old.me.pop, old.me.role, old.me.name, old.rng, old.seed, old.history, old.club && old.club.id], `${name} coins, level, records`);
    if (old.style) eq([d.style.own, d.style.wear, d.style.n], [old.style.own, old.style.wear, old.style.n], `${name} styles`);
    ok(NEWCOLS.every((k) => d[k] && typeof d[k] === 'object') && d.me.abil, `${name} has the new columns`);
    const two = S.migrate(cp(d));
    eq(two.doc, d, `${name} two opens equal one`); eq(two.fixed, [], `${name} the second open mends nothing`); eq(two.opened, [], `${name} the second open opens no league again`);
    eq(S.migrate(cp(two.doc)).doc, d, `${name} three opens`);
    ok(d.gear.own.every((id) => DG.gearOf(id).gift), `${name} only earned gifts are inside: ${d.gear.own}`);
    eq(Object.values(d.gear.wear).filter(Boolean), [], `${name} nothing is put on by itself`);
    eq(d.gear.gift, d.gear.own, `${name} every gift waits to be told`);
    if (!d.club) continue;
    const played = d.history.reduce((a, h) => a + (h.raw ? h.raw.m : h.my ? h.my.m || 0 : 0), 0);
    ok(d.gear.n.m >= played && d.gear.n.g >= 0, `${name} past deeds ${js(d.gear.n)}`);
    if (!SE.seasonOver(d)) { const p = M.preview(d); defOk(p.squads, name); ok(!p.squads[0][p.mySlot].gear && !p.squads[0][p.mySlot].abil, `${name} the old player looks and plays as before`); }
  }
});

section('past deeds: the numbers of the earned gifts come from the closed seasons and this one', () => {
  for (const name of ['t7/DF_title', 't7/FW_end', 't7/MF_end', 't7/GK_mid']) {
    const d = save(name);
    eq([d.gear.n.hat, d.gear.n.mis], [d.style.n.hat, d.style.n.mis], `${name} hat-tricks and missions as the styles counted them`);
    ok(d.gear.n.g >= STY.goalsOf(d) && d.gear.n.m === STY.playedOf(d), `${name} goals and matches ${js(d.gear.n)} ${STY.goalsOf(d)} ${STY.playedOf(d)}`);
    ok((d.gear.n.champ >= 1) === d.gear.own.includes('hd_gat'), `${name} the champion's hat for ${d.gear.n.champ} titles`);
  }
});

// ── 두 번 셈하지 않는다 ───────────────────────────────────────────────────────
const dressed = (name = 't7/FW_mid', brand = 'boot_b') => {
  let s = save(name);
  s.wallet.coin = 3000;
  s = G.pickFirst(s, 'hd_nice').state;
  s = L.signSpon(s, brand).state;
  for (const id of ['bt_nice', 'kt_pop']) { const b = G.buyGear(s, id); ok(b.ok, `buy ${id} ${b.code}`); s = b.state; }
  for (const id of ['ab_phantom', 'ab_cannon']) { const b = A.buyAbil(s, id); ok(b.ok, `buy ${id} ${b.code}`); s = b.state; }
  return s;
};
section('nothing is counted twice: the summary twice, a reload before and after the whistle, an old tab', () => {
  const s0 = freeze(dressed());
  const k = M.kickoff(s0), ctx = k.intent.context.career;
  eq(ctx.abilUse, Object.fromEntries(ctx.abil.map((id) => [id, s0.me.abil.own[id][1]])), 'the match knows how often each ability has worked so far');
  ok(ctx.spon === 'boot_b' && ctx.wear.brand.includes('boot_b') && ctx.teach && ctx.abil.length === 2 && ctx.sp && ctx.W === CB.tiers[s0.club.tier].W, `context ${js(ctx)}`);
  const sum = summary(k.intent, { score: [3, 0], rec: { goals: 3, shots: 5, specials: 3 }, mis: { g: 3, 'sh.on': 5, beat: 4, st: 7, 'p.key': 2, ball: 900 }, ab: { ab_phantom: 9, ab_cannon: 2 } });
  const one = M.applySummary(freeze(cp(k.state)), sum, ctx);
  ok(one.ok, 'the match counts');
  const two = M.applySummary(one.state, sum, ctx);
  ok(!two.ok && two.report === null, 'the second time is refused'); eq(two.state, one.state, 'and changes nothing');
  eq(M.applySummary(again(k.state), cp(sum), cp(ctx)).state, one.state, 'a reload between kick-off and the whistle gives the same document');
  eq(again(one.state), one.state, 'a reload behind the match changes nothing');
  ok(!M.applySummary(again(one.state), sum, ctx).ok, 'after the reload the match is still closed');
  eq(one.report.abil.up, [], 'one match cannot lift a level: at most three uses count');
  eq(one.state.me.abil.own.ab_phantom, [1, 3], 'nine uses count as three'); eq(one.state.me.abil.own.ab_cannon, [1, 2], 'two uses count as two');
  const n0 = s0.gear.n, n1 = one.state.gear.n;
  eq([n1.g - n0.g, n1.m - n0.m, n1.hat - n0.hat, n1.st - n0.st], [3, 1, 1, 0], 'totals rise once (steals come from the record)');
  const w = CB.tiers[s0.club.tier].W;
  ok(one.report.spon && one.report.spon.coin === one.report.coin.parts.find((x) => x[0] === 'sponsor')[1] && one.report.spon.coin <= Math.round(w * 0.6), `the sponsor pays once and within the limit ${js(one.report.spon)}`);
  eq(one.state.wallet.coin - s0.wallet.coin, one.report.coin.total + one.report.gear.set.reduce((a, x) => a + x.coin, 0), 'the purse grows by what the screen says');
  // 다시 하기: 경기를 다시 시작해도(나갔다 들어옴) 그 라운드의 결과는 한 번만 들어간다
  const re = M.kickoff(k.state), late = M.applySummary(re.state, sum, ctx); ok(late.ok && !M.applySummary(late.state, summary(re.intent), re.intent.context.career).ok, 'a match started over still counts one time');
});

section('a match given up pays nothing: no sponsor, no lesson, no levels, no goods seen', () => {
  const s0 = dressed(), k = M.kickoff(s0), f = M.applyForfeit(k.state, k.intent.context.career);
  ok(f.ok && f.report.forfeit, 'given up');
  eq([f.report.coin.total, f.report.spon, f.report.teach, f.report.abil.up, f.report.gear.seen, f.report.gear.open], [0, null, null, [], [], []], 'the report is empty');
  eq([f.state.wallet.coin, f.state.teach.n, f.state.teach.done, f.state.me.abil.own, f.state.gear.last], [s0.wallet.coin, k.state.teach.n, k.state.teach.done, s0.me.abil.own, s0.gear.last], 'nothing moved');
  eq({ ...f.state.gear.n, m: 0 }, { ...s0.gear.n, m: 0 }, 'no deed'); eq(f.state.gear.n.m, s0.gear.n.m + 1, 'the match itself counts as played, as in the season table');
  ok(!M.applyForfeit(f.state, k.intent.context.career).ok, 'the second time is refused');
});

// ── 돈 ────────────────────────────────────────────────────────────────────────
section('buying: the price, one time only, conditions, coupons, sets paid once', () => {
  let s = save('t7/FW_mid'); s.wallet.coin = 200;
  ok(G.buyGear(s, 'bt_nice').code === 'coin' && G.buyGear(s, 'bt_lab').code === 'need' && G.buyGear(s, 'hd_none').code === 'unknown' && G.buyGear(s, 'hd_gat').code === 'have', 'refusals');
  let b = G.buyGear(freeze(cp(s)), 'hd_pop');
  ok(b.ok && b.cost === 180 && b.state.wallet.coin === 20 && b.state.gear.wear.hd === 'hd_pop', 'bought and worn');
  eq(G.buyGear(b.state, 'hd_pop').code, 'have', 'the same thing is not sold twice');
  s = save('t7/FW_mid'); s.wallet.coin = 5000; s.quest = s.quest || {};
  // 세트: 마지막 하나를 갖는 순간에 한 번
  const small = DG.SETS.find((x) => x.kind === 's' && x.items.every((id) => { const y = DG.gearOf(id); return !y.gift && (!y.need || G.needOf(s, y).ok); }));
  let paid = 0, coin = s.wallet.coin, cost = 0;
  for (const id of small.items) { b = G.buyGear(s, id); ok(b.ok, `set item ${id} ${b.code}`); s = b.state; cost += b.cost; paid += b.set.reduce((a, x) => a + x.coin, 0); }
  ok(paid >= small.coin && s.gear.sets.includes(small.id), `the set pays ${paid}`); eq(s.wallet.coin, coin - cost + paid, 'the purse');
  eq(G._sets(s), [], 'not a second time'); eq(again(s), s, 'nor after a reload');
  const dup = cp(s); dup.gear.sets = []; const fixed = S.migrate(dup); ok(fixed.ok && fixed.doc.wallet.coin === s.wallet.coin, 'opening a save never pays a set');
  // 이용권
  s = save('t7/FW_mid'); s.wallet.coin = 1000; s.quest.coupons = [{ off: 50, max: 600 }, { off: 100, max: 180 }]; const c = G.couponFor(s, 600), g = G.buyGear(s, 'bt_nice', c.at);
  ok(c.at === 0 && c.price === 300 && g.ok && g.cost === 300 && g.state.wallet.coin === 700 && js(g.state.quest.coupons) === js([{ off: 100, max: 180 }]), `the better coupon, used once ${js(c)}`);
  eq(ST.priceOf(s, 'bt_nice'), c, 'the screen reads the same price'); eq([G.buyGear(s, 'bt_nice', -1).cost, G.buyGear(s, 'bt_nice', -1).state.quest.coupons.length], [600, 2], 'or without it');
  const free = G.buyGear(g.state, 'hd_pop'); ok(free.cost === 0 && free.state.wallet.coin === 700 && !free.state.quest.coupons.length, 'the free one takes a hat of 180'); eq(A.buyAbil(s, 'ab_step').cost, 260, 'abilities take no coupon');
  const p = L.signSpon(save('t7/FW_mid'), 'boot_b'); ok(p.ok && p.gift === 'ar_guard' && L.signSpon(L.signSpon(p.state, 'boot_a').state, 'boot_b').gift === '', 'the gift of a sponsor comes once');
});

section('wearing: on and off, a tattoo on several places, only what one owns', () => {
  let s = dressed();
  eq(G.wearGear(s, 'hd_lab').code, 'none', 'not owned');
  const b = G.buyGear(s, 'tt_cloud', true, 'tG'); ok(b.ok && b.state.gear.wear.tG === 'tt_cloud' && b.state.gear.wear.tR === 'tt_bolt', `the tattoo goes where it was asked ${js(b.state.gear.wear)}`);
  const c = G.wearGear(b.state, 'tt_cloud', 'tL'); ok(c.ok && c.state.gear.wear.tL === 'tt_cloud' && c.state.gear.wear.tG === 'tt_cloud', 'one tattoo on two places'); eq(G.wearGear(b.state, 'tt_cloud', 'hd').code, 'place', 'not on the head');
  const o = G.offGear(c.state, 'hd'); ok(o.ok && !o.state.gear.wear.hd && o.state.gear.own.includes('hd_nice'), 'taken off, still owned');
  const p = M.preview(o.state), me = p.squads[0][p.mySlot]; ok(!('hd' in me.gear) && me.gear.kt === 'kt_pop', 'an empty place is no key'); ok(p.squads[0].every((d, i) => i === p.mySlot || js(d.gear) === js({ kt: 'kt_pop' })), 'the whole team wears the kit');
  s = o.state; for (const k of DG.GEAR_PLACES || Object.keys(s.gear.wear)) if (s.gear.wear[k]) s = G.offGear(s, k).state;
  const q = M.preview(s); ok(q.squads[0].every((d) => !('gear' in d)), 'nothing worn, no column');
});

// ── 수업 · 단계 · 필살기 ──────────────────────────────────────────────────────
section('lessons: start by themselves, carry over, end exactly, teach the ability, the price falls', () => {
  let s = born('FW', 'lesson'); s.me.lv = 5;
  const k = M.kickoff(s); eq(k.state.teach.on, 'T01', 'the first lesson starts at kick-off'); eq(k.intent.context.career.teach, { id: 'T01', abil: 'ab_phantom', key: 'beat', need: 10, have: 0 }, 'the first one asks half');
  const full = A.priceNow(s, DA.abilityOf('ab_phantom'));
  let m = go(s, { mis: { beat: 4 } }); eq([m.rep.teach.a, m.rep.teach.b, m.rep.teach.add, m.rep.teach.done], [4, 10, 4, ''], 'four of ten');
  ok(A.priceNow(m.s, DA.abilityOf('ab_phantom')) < full, 'learning lowers the price');
  const other = L.setLesson(m.s, 'T02'); ok(other.ok && L.setLesson(other.state, 'T01').state.teach.n.T01 === 4, 'changing keeps the count');
  m = go(again(m.s), { mis: { beat: 5 } }); eq(m.rep.teach.done, '', 'nine');
  m = go(m.s, { mis: { beat: 1, 'sh.on': 9 } }); eq([m.rep.teach.done, m.s.me.abil.own.ab_phantom, m.s.me.abil.wear.drib], ['ab_phantom', [1, 0], 'ab_phantom'], 'ten: learned and put into the empty place');
  ok(m.rep.teach.next === m.s.teach.on && m.s.teach.on && !m.s.teach.n[m.s.teach.on], 'the next lesson begins at nothing'); eq(m.rep.gear.gift, [], 'one feast at a time');
  ok(!A.lessonsFor(m.s).some((x) => x.id === 'T01'), 'a finished lesson is over'); ok(L.lessonList(m.s).some((x) => x.id === 'T01' && x.done), 'and stays on the list');
  let b = born('FW', 'lesson2'); b.me.lv = 5; b.wallet.coin = 900; b = M.kickoff(b).state; const c = A.buyAbil(b, 'ab_phantom'); ok(c.ok && c.state.teach.on && c.state.teach.on !== 'T01', 'buying the ability moves on to the next lesson');
  const g = go(born('GK', 'lesson3'), {}); eq([g.s.teach.on, g.rep.teach], ['', null], 'a keeper of an old save has no lessons');
});

section('levels: 5 and 15 uses, three a match; the special the same; one change of the special a season', () => {
  let s = dressed('t7/FW_mid'); const ups = [];
  const p0 = M.preview(s).squads[0][3]; ok(Object.values(p0.specials).filter(Boolean).length === 1, 'a special of level 5 is lent until one is chosen');
  const [blast, curve, zig] = A.spChoices(s).map((x) => x.id);
  let c = A.pickSp(s, curve); ok(c.ok, `first choice ${c.code}`); s = c.state; eq(A.pickSp(s, curve).code, 'using', 'the same');
  c = A.pickSp(A.pickSp(s, zig).state, curve); ok(c.ok, 'as often as one likes in the season of the first choice'); const later = cp(s); later.me.sp.slots.at -= 1; c = A.pickSp(later, zig); ok(c.ok, 'one change in a later season'); eq(A.pickSp(c.state, blast).code, 'done', 'not two'); eq(A.pickSp(s, 'c_save_wall').code, 'unknown', 'not a keeper\'s');
  for (let i = 0; i < 6 && !SE.seasonOver(s); i++) { const m = go(s, { rec: { specials: 9 }, ab: { ab_phantom: 9 } }); if (m.rep.abil.up.length) ups.push([i + 1, ...m.rep.abil.up.map((x) => x.join('='))]); s = m.s; if (SE.seasonOver(s)) s = T.acceptOffer(s, s.season.end.pick).state; }
  eq(s.me.abil.own.ab_phantom[0], 3, `levels ${js(ups)}`); ok(ups.length === 2 && ups[0][0] === 2 && ups[1][0] === 5, `level 2 after the 2nd, level 3 after the 5th match ${js(ups)}`);
  const d = M.preview(s).squads[0][3]; eq(d.abil.find((x) => x[0] === 'ab_phantom')[1], 3, 'the level is on the definition'); eq(Object.values(d.spPow).find(Boolean), 70, 'the power of the third level'); defOk(M.preview(s).squads, 'levels');
});

section('level 5 brings the special, 3 the first abilities: told once', () => {
  let s = born('MF', 'five'); s.me.lv = 2; s.me.xp = 0;
  ok(!Object.values(M.preview(s).squads[0][2].specials).some(Boolean) && !A.slotOpen(s, 'drib'), 'level 2 has neither');
  let m = go(s, { score: [4, 0], rec: { goals: 2, assists: 2, passes: 20 } }); ok(m.s.me.lv === 3 && js(m.rep.abil.open.slice().sort()) === js(['drib', 'shot']), `level 3 opens two places ${js(m.rep.abil)}`); ok(m.s.gear.fresh.includes('slot.drib'), 'marked as new');
  s = m.s; s.me.lv = 4; s.me.xp = 0; ok(!Object.values(M.preview(s).squads[0][2].specials).some(Boolean), 'level 4 has no special');
  m = go(s, { score: [4, 0], rec: { goals: 2, assists: 2, passes: 20 } }); ok(m.s.me.lv === 5 && m.rep.abil.open.includes('sp') && Object.values(M.preview(m.s).squads[0][2].specials).some(Boolean), `level 5 brings it ${js(m.rep.abil)}`);
  const n = go(m.s, {}); ok(!n.rep.abil.open.some((x) => ['drib', 'shot', 'sp'].includes(x)), 'not told again');
});

section('foes: abilities only when I use one, never my own hat on the ace, the same foe twice', () => {
  for (const name of ['t7/FW_mid', 't7/MF_mid', 't7/DF_title']) {
    const bare = save(name), p = M.preview(bare); ok(p.squads[1].every((d) => !d.abil && !Object.values(d.specials).some(Boolean)), `${name} foes play as before while I use nothing`);
    let s = cp(bare); s.wallet.coin = 9000; s = A.buyAbil(s, 'ab_burst').state; s = G.pickFirst(s, 'hd_nice').state;
    const q = M.preview(s); ok(q.squads[1][q.ace].abil && q.squads[1].filter((d) => d.abil).length >= 1, `${name} the ace answers`); eq(M.preview(s).squads, q.squads, `${name} the same`); defOk(q.squads, name);
    for (const c of LG.clubsOf(bare.club.league || LG.CLUBS.find((x) => x.id === bare.club.id).league)) { const f = G.foeGear(s, c, 3 - 0); ok(!f.some((x) => x && x.hd === 'hd_nice' && f.indexOf(x) === 3), `${c} the ace does not wear my hat`); }
  }
});

// ── 모르는 것과 망가진 것 ─────────────────────────────────────────────────────
section('unknown ids of a newer version survive opening, playing and shopping, and never reach the match', () => {
  const s = dressed();
  s.gear.own.push('hd_future', 'zz_thing'); s.gear.wear.ar = 'ar_future'; s.gear.own.push('ar_future'); s.gear.sets.push('future.s'); s.gear.seen.push('kt_future'); s.gear.want = 'hd_future2';
  s.me.abil.own.ab_future = [2, 7]; s.me.abil.wear.play = 'ab_future'; s.teach.on = 'T99'; s.teach.n.T99 = 3; s.teach.done.push('T98'); s.spon.id = 'boot_future'; s.style.own.push('ce_future');
  const m = S.migrate(cp(s)); ok(m.ok, js(m.errors)); eq(m.fixed, [], 'nothing to mend');
  const keeps = (d, what) => { ok(['hd_future', 'zz_thing', 'ar_future'].every((x) => d.gear.own.includes(x)) && d.gear.wear.ar === 'ar_future' && d.gear.sets.includes('future.s') && d.gear.seen.includes('kt_future'), `${what}: goods`); ok(js(d.me.abil.own.ab_future) === '[2,7]' && d.me.abil.wear.play === 'ab_future', `${what}: abilities`); ok(d.teach.on === 'T99' && d.teach.n.T99 === 3 && d.teach.done.includes('T98') && d.spon.id === 'boot_future', `${what}: lesson and sponsor`); };
  keeps(m.doc, 'opened'); const p = M.preview(m.doc), me = p.squads[0][p.mySlot]; ok(!me.gear.ar && !me.abil.some((x) => x[0] === 'ab_future'), 'not on the pitch'); defOk(p.squads, 'unknown');
  const k = go(m.doc, { rec: { goals: 1 }, mis: { g: 1, beat: 5 } }); ok(k.res.ok && k.rep.spon === null && k.rep.teach === null && !k.ctx.spon && !k.ctx.teach, 'neither pays nor counts'); keeps(again(k.s), 'played');
  const b = G.buyGear(k.s, 'sk_dot'); ok(b.ok, 'shopping works'); keeps(again(b.state), 'shopped'); eq([L.lessonNow(m.doc), L.sponList(m.doc).some((x) => x.on)], [null, false], 'not shown');
  ok(shelf(m.doc).length > 5 && L.nearest(m.doc) !== undefined && L.titleOf(m.doc) !== undefined, 'the shop opens');
});

section('damaged columns: always mended, never a coin lost, mended once', () => {
  const s = dressed(), junk = [null, 5, 'x', [], {}, true, -1, [null], [[1]], { a: 1 }, 1e99];
  const cols = [];
  for (const top of ['gear', 'teach', 'spon']) { cols.push([top]); for (const k of Object.keys(s[top])) { cols.push([top, k]); if (s[top][k] && typeof s[top][k] === 'object' && !Array.isArray(s[top][k])) for (const j of Object.keys(s[top][k])) cols.push([top, k, j]); } }
  cols.push(['me', 'abil'], ['me', 'abil', 'own'], ['me', 'abil', 'wear'], ['me', 'abil', 'told'], ['me', 'abil', 'own', 'ab_phantom'], ['me', 'abil', 'wear', 'shot'], ['me', 'sp'], ['me', 'sp', 'slots'], ['me', 'sp', 'known']);
  let n = 0;
  for (const c of cols) for (const j of [...junk, undefined]) {
    const d = cp(s); let o = d; for (const k of c.slice(0, -1)) o = o[k]; if (j === undefined) delete o[c.at(-1)]; else o[c.at(-1)] = cp(j);
    const m = S.migrate(d); n += 1;
    if (!ok(m.ok, `${c.join('.')} = ${js(j)}: ${js(m.errors)}`)) continue;
    ok(m.doc.wallet.coin === s.wallet.coin && m.doc.me.lv === s.me.lv && js(m.doc.history) === js(s.history), `${c.join('.')} = ${js(j)}: coins and level`);
    const two = S.migrate(cp(m.doc)); ok(!two.fixed.length && js(two.doc) === js(m.doc), `${c.join('.')} = ${js(j)}: mended once ${two.fixed}`);
    let fine = true, why = ''; try { const p = M.preview(m.doc); shelf(m.doc); L.lessonList(m.doc); L.sponList(m.doc); L.nearest(m.doc); L.titleOf(m.doc); const g = go(m.doc, { rec: { goals: 1 }, mis: { g: 1 } }); fine = g.res.ok && S.validateCareer(g.s).ok && p.squads.flat().every((d2) => PD.validateDef(d2).ok !== false); } catch (e) { fine = false; why = e.stack.split('\n').slice(0, 3).join(' '); }
    ok(fine, `${c.join('.')} = ${js(j)}: plays on ${why}`);
  }
  console.log(`     ${n} damaged documents`);
  const d = cp(s); d.gear.wear = 5; const m = S.migrate(d); ok(m.fixed.includes('gear') && s.gear.own.every((id) => m.doc.gear.own.includes(id)), 'what is still readable stays');
});

// ── 긴 길: 사고 배우고 뛰는 사람 ──────────────────────────────────────────────
const RICH = [];
section('long careers of a buyer: valid at every step, money adds up, reload anywhere is the same, texts are whole', () => {
  let lines = 0; const keys = new Set();
  for (const [role, skill, k] of [['FW', 'good', 0], ['MF', 'normal', 1], ['DF', 'weak', 2], ['GK', 'normal', 3], ['DF', 'good', 4]]) {
    let open = null;      // 경기가 남아 있는 마지막 저장: 컵의 날이 끼면 마흔 판째가 시즌의 끝일 수 있다
    const run = (every) => { const seen = []; const x = live({ state: born(role, `long-${role}`, k), skill, matches: 40, r: rngOf(role + skill), each: (st, rep) => {
      if (every) return;
      if (SE.currentFixture(st)) open = st;
      const v = S.validateCareer(st); ok(v.ok, `${role} ${v.errors}`); eq(again(st), st, `${role} reload`);
      ok(new Set(st.gear.own).size === st.gear.own.length, `${role} nothing owned twice`); ok(st.gear.last.length <= 5 && st.gear.fresh.length <= 90, `${role} lists stay short`);
      const n = L.nearest(st, rep), t = L.titleOf(st); if (n) { lines += 1; keys.add(n.key); seen.push(n.key); const tx = DL.TEXT_LOOP[n.key]; ok(tx && [...tx.matchAll(/\{(\w+)/g)].every((q) => n.vars[q[1]] !== undefined && n.vars[q[1]] !== ''), `${role} text ${n.key} ${js(n.vars)}`); } if (t) ok(DL.TEXT_LOOP[t] || TEXT_CUP[t], `${role} title ${t}`);
    } }); return x; };
    const a = run(0), b = run(1); eq(a.state, b.state, `${role} ${skill} the same twice`);
    const spent = a.log.reduce((x, e) => x + e[3], 0), got = a.coins.reduce((x, c) => x + c[1], 0); ok(got > 0 && spent > 0, 'played and bought');
    eq(a.log.filter((e) => e[1] === 'gift').length, new Set(a.log.filter((e) => e[1] === 'gift').map((e) => e[2])).size, `${role} every gift is told once`);
    ok(js(a.state).length < 60000, `${role} the document stays small: ${js(a.state).length}`);
    RICH.push(open);
  }
  console.log(`     ${lines} lines about the next thing: ${[...keys].join(' ')}`);
});

section('luck: no function of the shop touches state.rng, and what I wear or use does not change the career', () => {
  const s = freeze(dressed()), rng = js(s.rng);
  const calls = { buyGear: G.buyGear(s, 'sk_dot'), wearGear: G.wearGear(s, 'tt_bolt', 'tL'), offGear: G.offGear(s, 'hd'), wantAny: G.wantAny(s, 'kt_half'), sawAny: G.sawAny(s, 'hd_gat'), buyAbil: A.buyAbil(s, 'ab_burst'), wearAbil: A.wearAbil(s, 'shot', ''), pickSp: A.pickSp(s, A.spChoices(s)[1].id), signSpon: L.signSpon(s, 'boot_e'), setLesson: L.setLesson(s, 'T04') };
  for (const [k, r] of Object.entries(calls)) ok(r.ok && js(r.state.rng) === rng && S.validateCareer(r.state).ok, `${k} ${r.code}`);
  M.preview(s); L.nearest(s); ok(js(s.rng) === rng, 'reading');
  const bare = save('t7/FW_mid'); bare.wallet.coin = s.wallet.coin; const x = { score: [2, 1], rec: { goals: 1, shots: 3 }, mis: { g: 1 } }, a = go(s, x), b = go(bare, x);
  eq([a.s.rng, a.s.season.table, a.s.season.results, a.s.quest, a.rep.xp, a.rep.mission], [b.s.rng, b.s.season.table, b.s.season.results, b.s.quest, b.rep.xp, b.rep.mission], 'dressed and bare: the same draws, results of the others, missions and experience');
  for (const f of ['gear', 'ability', 'loop']) { const src = fs.readFileSync(path.join(HERE, '../../src/career', f + '.js'), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); ok(!/Math\.random|Date\b|\bdraw\(|\.rng\b|setTimeout|performance/.test(src), `${f}.js: no chance, no clock`); }
});

section('the owner\'s evening: level 11, 644 coins', () => {
  let s = save('t7/FW_mid'); s.me.lv = 11; s.wallet.coin = 644;
  const all = shelf(s), can = all.filter((x) => x[2] <= 644);
  ok(can.filter((x) => x[0] === 'gear').length >= 20 && can.filter((x) => x[0] === 'abil').length >= 4, `at once ${can.length} of ${all.length}`);
  const f = G.pickFirst(s, 'hd_lab'); ok(f.ok && f.got.length === 2 && f.state.wallet.coin === 644, 'a hat and a tattoo as a present'); eq(G.pickFirst(f.state, 'hd_nice').code, 'have', 'once');
  s = A.buyAbil(f.state, 'ab_phantom').state; s = G.buyGear(s, 'kt_pop').state; eq(s.wallet.coin, 4, 'the ability and a kit in the first minute'); s = L.signSpon(s, 'boot_e').state;
  s = G.wantAny(s, 'bt_bus').state; let n = 0; for (; n < 9 && s.wallet.coin < 260; n++) s = go(s, { score: [2, 1], rec: { goals: 1, shots: 3 }, mis: { g: 1, beat: 4, 'sh.on': 2, st: 1 } }).s;
  ok(n <= 3, `the wanted shoes (260) after ${n} matches`); ok(s.gear.want === 'bt_bus' && G.buyGear(s, 'bt_bus').ok, 'and they can be bought'); console.log(`     affordable at once: ${can.length} of ${all.length} open things; next goal after ${n} matches`);
});

section('the hat hunt: the prize is worn only on a bare head, and pays instead when it is owned', () => {
  ok(SP.SPECIALS.some((x) => x.id === 'S21') && DL.SHIP.hunt, 'in the list when it ships'); ok(!DL.HUNT.by.GK && ['FW', 'MF', 'DF'].every((r) => DL.HUNT.by[r]), 'never asked of a keeper: he knocks nobody over');
  const hunted = (dress) => { const s = save('t7/FW_mid'); dress(s); s.quest.on = { id: 'S21', from: QU.clockOf(s), sum: 0, step: 0, day: false }; const k = go(s, { score: [2, 0], mis: { cap: 3, 't.cap': 3 } }); return [k.rep.special && k.rep.special.state, k.s.gear.wear.hd, k.s.gear.own.filter((x) => x === 'hd_straw').length, k.rep.special && k.rep.special.coin, k.s]; };
  const w = CB.tiers[1].W, a = hunted(() => {}), b = hunted((s) => { s.gear.own.push('hd_nice'); s.gear.wear.hd = 'hd_nice'; }), c = hunted((s) => { s.gear.own.push('hd_straw'); });
  eq(a.slice(0, 3), ['done', 'hd_straw', 1], 'won and worn'); eq(b.slice(0, 3), ['done', 'hd_nice', 1], 'won, the worn hat stays'); ok(c[2] === 1 && c[3] >= CB.quest.again * w, `owned already: coins instead ${c[3]}`); eq(again(a[4]), a[4], 'the news about it survives a reload');
});

// ── 끈 판과 견주기 ────────────────────────────────────────────────────────────
const child = (flag, input = '') => JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), flag], { input, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, SHIP_ALL: '' } }));      // 바깥에서 켠 판(SHIP_ALL=grow)은 이어받지 않는다: 끈 판은 언제나 끈 판이다
{
  const offRun = child('--off', js({ ...RICH[0], need: 1 })), on = child('--plain');
  section('switched off nothing happens, and three seasons with the shop unused are the same career as without it', () => {
    for (const role of ['FW', 'MF', 'DF']) eq(on.road[role], offRun.road[role], `${role} rng, coins, level, league and the whole document without the new columns`);
    const v = Object.fromEntries(offRun.off);
    eq(v.goods, 0, 'no goods'); eq(v.loop, [0, 0, null, null, null, 0], 'no loop'); ok(v.codes.every((c) => c === 'off'), `codes ${v.codes}`); eq(v.defs, false, 'no column on any definition'); eq(v.context, [], 'nothing in the context');
    eq(v.report, [{ gift: [], open: [], seen: [], set: [] }, null, null, { up: [], open: [], gift: '', lesson: '' }, null], 'empty reports');
    eq([v.rich[0], v.rich[1].filter((x) => x !== 'quest' && !(process.env.SHIP_ALL && x === 'me.attr')), ...v.rich.slice(2)], [true, [], true, true, true, true, true, null], 'a save with everything keeps it all in a version without the shop');
  });
}

for (const f of fails.slice(0, 40)) console.log('  FAIL ' + f);
console.log(`gear_proof: PASS ${pass}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
