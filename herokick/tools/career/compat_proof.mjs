#!/usr/bin/env node
// tools/career/compat_proof.mjs — 옛 판에서 하던 도전 모드가 지금 판에서 그대로 열리는가. 담당 career.
//   node tools/career/compat_proof.mjs                     saves/ 의 표본을 모두 연다 (고치지 않고 열려야 하고, 선수 · 구단 · 순위 · 돈이 같아야 하고, 한 시즌을 더 할 수 있어야 한다)
//   node tools/career/compat_proof.mjs --make <게임 폴더> <이름>   그 폴더의 코드로 표본을 만든다 (시험판을 올릴 때마다 한 번)
// 표본은 한 번 만들면 고치지 않는다. 여기서 실패하면 표본이 아니라 게임(state.js 의 MIGRATE · repair)을 고친다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(HERE, 'saves');
const from = async (root) => {
  const g = (f) => import(pathToFileURL(path.join(root, 'src/career', f)).href);
  const [state, season, match, transfer, growth] = await Promise.all(['state.js', 'season.js', 'match.js', 'transfer.js', 'growth.js'].map(g));
  return { ...state, ...season, ...match, ...transfer, ...growth };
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
  const r = G.applySummary(ko.state, { score, players, events: [], goals: [], timeline: [] }, ctx);
  if (!r.ok) throw new Error('applySummary refused');
  return r.state;
}
const clubOf = (G, s, n) => { const L = Object.keys(s.leagues).filter((l) => { try { return G.joinClub(s, s.leagues[l].clubs[0]); } catch { return false; } }); const c = L.flatMap((l) => s.leagues[l].clubs); return c[n % c.length]; };
function season(G, s) { let n = 0; while (!G.seasonOver(s) && n < 60) { s = playOne(G, s, n); n += 1; } return s; }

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
  if (fs.existsSync(path.join(root, 'tools/career/climb.mjs'))) for (const t of [2, 3]) { const s = await (await g('tools/career/climb.mjs')).climb(t); out['FW_tier' + t] = playOne(G, s, 0); }
  if (out.FW_tier3 && fs.existsSync(path.join(root, 'src/career/gear.js'))) {
    const [GE, AB, D] = await Promise.all(['src/career/gear.js', 'src/career/ability.js', 'src/data/career/gear.js'].map(g));
    let s = JSON.parse(JSON.stringify(out.FW_tier3)); s.wallet.coin = 9000;
    let n = 0; for (const slot of D.GEAR_SLOTS) for (const x of D.gearIn(slot)) { const r = GE.buyGear(s, x.id); if (r.ok) { s = r.state; n += 1; break; } }
    for (const x of ['shot', 'drib', 'play'].flatMap((k) => AB.abilList(s, k).slice(0, 2))) { const r = AB.buyAbil(s, x.id); if (r.ok) { s = r.state; n += 1; } }
    for (let k = 0; k < 3 && !G.seasonOver(s); k++) s = playOne(G, s, k);
    if (n) out.FW_shop = s;
  }
  const file = path.join(DIR, process.argv[i + 2] + '.json');
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(file, Object.keys(out).length, '표본', Math.round(fs.statSync(file).size / 1024) + ' KB');
  process.exit(0);
}

const G = await from(ROOT);
const { slotSummary, goodSummary } = await import(pathToFileURL(path.join(ROOT, 'src/core/store_migrate.js')).href);
const MI = await import(pathToFileURL(path.join(ROOT, 'src/career/missions.js')).href);
let pass = 0; let fail = 0;
/** 저장에 있던 리그의 칸만 (이 판에서 새로 열린 리그의 표는 더해지는 것이 맞다: league_proof.mjs 가 본다) */
const held = (a, x) => Object.fromEntries(Object.keys(a.leagues).filter((l) => l in x).map((l) => [l, x[l]]));
const check = (name, ok, more = '') => { if (ok) pass += 1; else { fail += 1; console.log('FAIL', name, more); } };
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  for (const [name, doc] of Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')))) {
    const tag = f.replace('.json', '') + ' ' + name;
    const m = G.migrate(doc);
    check(tag + ': 열린다', m.ok, JSON.stringify([m.code, m.errors]));
    if (!m.ok) continue;
    const a = doc; const b = m.doc;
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
      let q = JSON.parse(JSON.stringify(b)), first = a.quest ? 4 : 2;       // 스페셜이 이미 도는 저장(시험판 7)은 하나를 끝낸 뒤 두셋에서 네 라운드를 쉰다
      if (!q.club) { q = G.joinClub(q, clubOf(G, q, 0)).state; first = 4; } else if (G.seasonOver(q)) q = G.acceptOffer(q, q.season.end.pick).state;
      else if (!a.quest && a.season.tries === 0) {
        const rest = (d) => { const x = JSON.parse(JSON.stringify(d.season)); delete x.missions; x.tables = held(a, x.tables); x.scores = held(a, x.scores); return JSON.stringify([x, d.season.missions.season]); };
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
      check(tag + ': 다음 라운드부터 새 미션 셋', fresh(q) && MI.okMissions(q.season.missions.match, q.me.role) && G.preview(q).swap, q.season.missions.match.join());
      let met = null; const seen = [q.season.missions.match.join()];
      for (let i = 0; i < first && !met; i++) { met = G.preview(q).special; if (!met) { q = playOne(G, q, 0); if (G.seasonOver(q)) q = G.acceptOffer(q, q.season.end.pick).state; seen.push(q.season.missions.match.join()); } }
      check(tag + ': 스페셜 미션이 곧 나온다', met && met.prize && met.len >= 1 && new Set(seen).size === seen.length, JSON.stringify(q.quest));
    } catch (e) { check(tag + ': 이어서 시즌 끝까지 한다', false, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
}
console.log(`compat_proof: PASS ${pass}  FAIL ${fail}`);
process.exit(fail || !pass ? 1 : 0);
