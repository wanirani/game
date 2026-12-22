#!/usr/bin/env node
// tools/career/career_sim.mjs — 도전 모드 한 시즌을 진짜 시뮬레이션으로 끝까지 (CAREER_SPEC 15.5 · CA1 수용 ② 의 덧붙임).
//   node tools/career/career_sim.mjs [--careers 2] [--from 0] [--root <나무>] [--json]
// 만들기 → 가입 → kickoff 의 의도 그대로 createMatch → summarize → applySummary × 7 → 제안 → 서명 → 권역 리그 첫 경기.
// 사람 대신 AI 가 내 팀을 몬다('normal'). 선수 정의를 싣는 S-1 이 있어야 돈다(없으면 SKIP. HOOKUP.md 의 S1 토막).
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const data = await load('src/data/index.js');
if (typeof data.whoOf !== 'function') { console.log('SKIP career_sim: S-1 이 아직 들어오지 않았다 (data.whoOf 없음)'); process.exit(0); }
await data.loadData();
const sim = await load('src/sim/index.js');
const [S, T, M, GR, SE, N] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'news'].map((x) => load(`src/career/${x}.js`)));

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

const from = Number(arg('from', 0));
for (let i = from; i < from + Number(arg('careers', 2)); i++) {
  const d = S.presetDraft(IDS[i % IDS.length]);
  d.name = '가온'; d.nameEn = 'GAON';
  let s = T.joinClub(S.createCareer(d, 'sim' + i), CLUBS[i % CLUBS.length]).state;
  const rates = [];
  while (!SE.seasonOver(s)) {
    const r = play(s);
    s = r.state;
    rates.push(r.report.rate);
    if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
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
