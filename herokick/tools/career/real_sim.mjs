#!/usr/bin/env node
// tools/career/real_sim.mjs — 도전 모드의 시즌을 진짜 시뮬레이션으로 뛰고 G6 · G7 · G8 과 미션 달성률을 잰다 (CAREER_SPEC 15.4 · 15.5). 담당 tools.
//
//   재기    node tools/career/real_sim.mjs --role FW [--careers 8] [--from 0] [--seasons 1] [--tier 0] [--drive normal] [--spend no] [--set tiers.0.half=60,…] --out a.jsonl
//   모으기  node tools/career/real_sim.mjs --merge a.jsonl b.jsonl … [--save]        --save 는 tools/career/measured.json 에 쓴다.
//           경기를 다시 뛰지 않고, 적어 둔 경기 요약을 지금의 규칙과 숫자에 다시 넣어 센다: rate · rep · missions 를 고친 효과가 바로 보인다
//   맞추기  … --merge … --fit                                                         평점 바탕과 기여의 배수, 미션 횟수의 추천 값을 보인다
//   문      node tools/career/real_sim.mjs --gate [--file measured.json]              범위를 벗어났거나, 잰 뒤에 sim · 데이터가 바뀌었으면 실패(1)
//   창고    … --cache <저장소 밖의 폴더>      같은 설정의 경기는 다시 뛰지 않고 꺼낸다 (match_cache.mjs, docs/TOP_SPEC.md 17.3)
//   도장    node tools/career/real_sim.mjs --stamp a.jsonl b.jsonl …                  경기가 그대로임을 보이고 measured.json 의 지문만 새로 적는다. 기록은 고치기 전의 나무에서 --out 으로 뜬 것이고(지문이 measured.json 과 같아야 한다),
//           지금의 코드로 같은 선수들을 새로 뛰어 한 줄도 다르지 않아야 한다 (단계마다 7판 이상, 모두 40판 이상). 값은 한 글자도 고치지 않는다
//   오르는 값  … --merge … --climb [--goal 4]                                         위 단계까지 올려 주는 봇의 값 climb_base.json 에 그 단계들을 적는다. 시험판마다 한 번만. goal = 그 단계 이상으로 올라갈 때만 쓴다
//   컵      node tools/career/real_sim.mjs --cup --role FW --tier 2 [--careers 28] [--from 0] --out a.jsonl      커리어마다 8강 · 4강 · 결승을 한 판씩: 진 뒤에도 다음 단계를 뛴다 (docs/TOP_SPEC.md 3.3)
//           node tools/career/real_sim.mjs --cup-table a.jsonl … human.json …        이기는 비율(K2) · 골든골(K4) · 컵 스페셜의 비율. 잘하는 봇은 humanplay 의 --cup 기록이다 (human_setup.mjs)
//   별      node tools/career/real_sim.mjs --star-table 켠.jsonl … --off 끈.jsonl … [--save]                    끈 것은 --set FB.star.up=0,FB.star.rest=0 (문 K8)
//   색깔    node tools/career/real_sim.mjs --style-table a.jsonl … [--save]                                     --foe-style press 처럼 상대를 모두 한 색깔로 두고 뛴 기록 여섯 묶음 (문 K6)
//   차례    node tools/career/real_sim.mjs --plan 4 --dir <저장소 밖의 폴더> [--from 0] [--seed 1] [--only base,cup]      한 리그를 다시 재는 명령을 한 줄씩 적는다 (17.2 의 표). 한 줄이 한 토막이라 아무 차례로나 나누어 돌려도 된다
//           갈래: base 바탕 · abil 기술의 묶음 · hum 사람 대신 · try 노리고 뛰기 · lv 난이도 넷 · style 색깔(K6) · side 약점(K7) · cup 컵(K2 · K4) · star 별(K8, 단계 5). 끝에 모으는 명령이 # 로 붙는다
//   다 하기 네 포지션을 따로 돌린다: HOOKUP.md 의 '다시 재기' 에 명령이 그대로 있다. 한 판에 0.5초쯤이다
//
// --drive 는 내 팀을 모는 AI 의 세기다. 사람을 재지는 못한다: 'normal' 을 "보통 실력인 사람" 의 대신으로 쓴다.
// --abil 은 내 선수가 무엇을 가지고 뛰는가다 (docs/SHOP_SPEC.md 10.4). 규칙이 정한 대로 상대 에이스도 함께 쓴다. AI 가 모는 경기라 동료가 빌려 쓰는 기술(abilHand)은 나오지 않는다.
//   none   기술도 필살기도 없이 (적지 않으면 이것. 동네 첫 시즌의 문 G6 · G7 · G8 과 미션은 이 값으로 본다)
//   gift   기술은 없고 첫 필살기(힘 62)만: 아무것도 사지 않은 사람이 레벨 5 부터 받는 것. 상대 에이스는 그대로다
//   light  기술 셋, 단계는 1 · 1 · 2          play  light 에 첫 필살기(힘 62)까지          full  기술 셋 모두 3단계와 다 키운 필살기
//   견주기  node tools/career/real_sim.mjs --abil-table a.jsonl … [--save]      단계마다 네 묶음을 나란히 놓고 G9 를 본다. --save 는 measured.json 의 abil 칸에만 쓴다
//   two · three  산 기술 없이 필살기만 둘이나 셋 (시험판 11, 문 G10). --body · --build · --hand 와 함께 grown.mjs 의 머리글에 있다
// --drama 0|1 은 골문 앞과 막판의 규칙(options.drama, docs/POLISH_SPEC.md 2.1)을 모두 끄거나 모두 켠다. 적지 않으면 게임이 도전 모드에 주는 처음 값이다. 기록의 첫 줄에 적히고, 서로 다른 기록은 합치지 않는다
// --spend no 는 포인트를 하나도 쓰지 않은 선수(만들 때의 60점까지)로 뛴다. 쓴 선수와의 승률 차이가 '크면 이긴다' 의 잣대다. --save 할 값에는 쓰지 않는다.
// 선수 정의를 싣는 S-1 이 없어도 돈다: 자리만 잡아 둔 영웅 열 명의 능력치를 이 과정 안에서 판마다 바꿔 끼운다(파일은 고치지 않는다).
// 규칙(kickoff · applySummary · spendAp · acceptOffer)은 게임과 같은 코드다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { simPrint, tierPrinter, openCache, keyOf, setNumbers } from './match_cache.mjs';
import { branches, prepare, growth, SP3 } from './grown.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const has = (name) => process.argv.includes('--' + name);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(arg('root', path.join(HERE, '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const FILE = arg('file', path.join(HERE, 'measured.json')), CLIMB_FILE = arg('climb-file', path.join(HERE, 'climb_base.json'));
const CLIMB_NOTE = '위 단계까지 올려 주는 결과 모델 봇(bot.mjs)의 얼린 값. 시험판마다 한 번만 바꾼다: real_sim.mjs --merge … --climb. 반 60초로 고친 값, goal = 그 단계 이상으로 올라갈 때만 쓴다';
const ROLES = ['FW', 'MF', 'DF', 'GK'];

const DRAMA = arg('drama', null);                                               // null = 게임의 처음 값
if (![null, '0', '1'].includes(DRAMA)) { console.error('--drama 는 0 이나 1 이다'); process.exit(2); }

const GROW = branches(arg), { CB, FB } = await setNumbers(load, [arg('set', ''), prepare(GROW, ROOT)].filter(Boolean).join(','));      // 숫자를 바꿔 보며 고를 때: --set tiers.0.ai=normal,FB.cup.band.2.0=3
// --foe-style press: 그 리그의 상대가 모두 그 색깔이다 (문 K6: 같은 구단 · 같은 씨앗에서 색깔만 바꾸어 견준다. 구단의 세기와 섞인 몫이 색깔에 섞이지 않는다)
const FOE = arg('foe-style', ''), { CLUB_STYLE } = await (async () => { const freeze = Object.freeze; if (FOE) Object.freeze = (o) => o; try { return await load('src/data/career/club_style.js'); } finally { Object.freeze = freeze; } })(), OWN_STYLE = { ...CLUB_STYLE };
const { BALANCE } = await load('src/data/balance.js');
const { specialLine } = await load('src/career/quest.js');

// ── 무엇을 쟀는가: 이 파일들이 바뀌면 잰 값은 낡은 것이다 ─────────────────────

/** sim 의 지문과 단계마다의 지문(cfg 경기 설정 · rule 경기 뒤의 셈). measured.json 의 단계마다 print 칸에, 기술의 표는 abilPrint 칸에 적힌다. 파일이 아니라 단계로 재므로 컵이나 새 리그를 넣어도 옛 리그의 값이 낡지 않는다 */
const SIM = simPrint(ROOT, BALANCE), tiersNow = await tierPrinter(load);
const printOf = (t) => ({ sim: SIM, ...(tiersNow()[t] || { cfg: '', rule: '' }) });

// ── 재기 ──────────────────────────────────────────────────────────────────────

const PRESETS = { FW: ['striker', 'winger'], MF: ['passer', 'allround'], DF: ['stopper'], GK: ['keeper'] };

const CACHE = arg('cache', null) ? openCache(arg('cache'), SIM) : null;                // --set 으로 바꾼 숫자는 경기 설정에 들어가므로 열쇠가 저절로 달라진다

let DATA = null;
async function ready() {
  if (DATA) return DATA;
  // 자리만 잡는 선수 열 명은 얼리지 않는다. 다른 것은 게임과 똑같이 얼린다
  const freeze = Object.freeze;
  Object.freeze = (o) => (o && o.__live ? o : freeze(o));
  const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8').replace(/^\uFEFF/, ''));
  const proto = roster.heroes[0];
  for (let i = 0; i < 10; i++) roster.heroes.push({ ...proto, id: 'live_' + i, stats: { ...proto.stats, __live: 1 }, specials: {}, __live: 1 });
  DATA = await load('src/data/index.js');
  await DATA.loadData({ roster });
  Object.freeze = freeze;
  return DATA;
}

/** 사람 대신으로 재는 줄인가 (표의 hand). 그 달성률은 mission_sim.mjs --save 가 적어 둔 것이다: 단계 → { 'N07.FW': % } */
const handBy = (m, role) => role !== 'GK' && (Array.isArray(m.hand) ? m.hand.includes(role) : Boolean(m.hand));
const HANDS = (() => {
  const f = path.join(HERE, 'mission_rates.json'), x = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { rows: {} }, out = CB.tiers.map(() => ({}));
  for (const [rows, at] of [[x.rows, 0], [x.pro ? x.pro.rows : {}, 2], [x.top ? x.top.rows : {}, 4]]) for (const [key, v] of Object.entries(rows)) if (v.by !== 'ai') [0, 1].forEach((i) => { out[at + i][key] = v.rate[i]; });
  return out;
})();

const ABIL = ['none', 'gift', 'light', 'play', 'full'];
const CATS = ['drib', 'shot', 'play'];
/** 묶음에 맞게 경기의 선수들에게 기술과 필살기를 싣거나 뺀다. 커리어 k 마다 다른 기술 셋이라 열둘이 고루 나온다. 레벨이 모자란 동네에서도 든 것으로 친다 → 경기 설정 */
function armed(cfg, state, ctx, k, mode, AB, abilitiesOf) {
  const bare = (d) => { const { abil, abilHand, spPow, kiMul, ...o } = d; return spPow ? { ...o, specials: Object.fromEntries(Object.entries(o.specials).map(([x, v]) => [x, x in spPow ? null : v])) } : o; };
  const home = cfg.home.lineup.map(bare), away = cfg.away.lineup.map(bare), me = ctx.mySlot, ace = ctx.ace - 5;
  if (SP3.includes(mode)) { const sp = AB.G.armSp(state, GROW.sp, k); home[me] = { ...home[me], specials: { ...home[me].specials, ...sp.specials }, spPow: { ...home[me].spPow, ...sp.spPow }, ...(sp.kiMul ? { kiMul: sp.kiMul } : null) }; } else if (mode === 'gift') { const s = structuredClone(state); s.me.lv = Math.max(6, s.me.lv); const sp = AB.spDef(s); if (sp) home[me] = { ...home[me], specials: { ...home[me].specials, ...sp.specials }, spPow: sp.spPow }; } else if (mode !== 'none') {
    const s = structuredClone(state), a = s.me.abil;
    s.me.lv = Math.max(6, s.me.lv);
    a.own = {};
    CATS.forEach((c, i) => { const l = abilitiesOf(c), id = l[(k + i * (1 + Math.floor(k / l.length))) % l.length].id; a.own[id] = [mode === 'full' ? 3 : (k + i) % 3 === 0 ? 2 : 1, 0]; a.wear[c] = id; });
    if (mode === 'full') for (const id of Object.values((AB.spDef(s) || { specials: {} }).specials)) s.me.sp.known[id.split('@')[0]] = 99;
    const mine = AB.abilDef(s), foe = AB.foeAbil(s, cfg.away.id, ace), put = (d, sp) => (sp ? { ...d, specials: { ...d.specials, ...sp.specials }, spPow: sp.spPow, ...(sp.kiMul ? { kiMul: sp.kiMul } : null) } : d);
    home[me] = { ...home[me], abil: mine.abil };
    foe.forEach((x, i) => { if (x) away[i] = { ...away[i], abil: x }; });
    if (mode !== 'light') { home[me] = put(home[me], AB.spDef(s)); const at = AB.spSeat(s, cfg.away.id, ace); away[at] = put(away[at], AB.foeSp(s, cfg.away.id, ace)); }
  }
  return { ...cfg, home: { ...cfg.home, lineup: home }, away: { ...cfg.away, lineup: away } };
}

/** 기록과 창고에 남기는 경기 요약: 규칙이 읽는 것만 */
const slim = (sum) => ({ score: sum.score, teams: sum.teams.map((t) => ({ shots: t.shots, onTarget: t.onTarget })), players: sum.players.map((p) => ({ id: p.id, team: p.team, rec: p.rec })), goals: sum.goals, mis: sum.mis, ...(sum.tr ? { tr: sum.tr } : null) });

/** 한 포지션의 커리어들을 뛴다. tape 가 있으면 경기를 다시 뛰지 않고 그 요약을 쓴다 */
async function play({ role, careers, seasons, drive, tier = 0, tape = null, spend = true, abil = 'none', cup = false }) {
  const data = await ready();
  const hooked = typeof data.whoOf === 'function';
  const sim = await load('src/sim/index.js');
  const { playSeason, force } = await import('./bot.mjs');
  const { goalOf } = await load('src/career/missions.js'), { MATCH_MISSIONS: LIST } = await load('src/data/career/missions.js');
  const [S, T, M, GR, SE, G, R, C] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'gen', 'rng', 'cup'].map((x) => load(`src/career/${x}.js`)));
  const L = await load('src/data/career/leagues.js');
  const { newCounter, feed, countsAt, abAt, spAt } = await load('src/career/counter.js');
  const G11 = await growth(load, GROW), AB = { ...await load('src/career/ability.js'), G: G11 }, { abilitiesOf, abilityOf } = await load('src/data/abilities.js');
  const clubs = L.clubsOf('kr_l6');
  const out = [];

  function run(cfg, ctx) {
    let c = { ...cfg, humans: [], headless: true, difficulty: [drive, cfg.difficulty[1]] };
    if (DRAMA !== null) c.options = { ...c.options, drama: DRAMA === '1' };
    if (!hooked) {
      const seat = (d, i) => {
        const h = data.getHero('live_' + i);
        Object.assign(h, { role: d.role, height: d.height, build: d.build, atkStyle: d.atkStyle });
        Object.assign(h.stats, d.stats);
        return h.id;
      };
      c = { ...c, mode: 'quick', home: { ...c.home, lineup: c.home.lineup.map(seat) }, away: { ...c.away, lineup: c.away.lineup.map((d, i) => seat(d, 5 + i)) } };
    }
    const key = CACHE && keyOf(SIM, [c, ctx.mySlot, ctx.half, ctx.ace, abil]), had = key ? CACHE.get(key) : undefined;
    if (had) return had;
    const m = sim.createMatch(c);
    const n = newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace });      // 게임이 미션을 세는 것과 같은 코드
    let guard = 0;
    const hit = tier > 3 ? Array(5).fill(0) : null;                                // 상대 다섯의 유효 슛 (K8: 별과 동료)
    const g = { drib: 0, perfect: 0, sp: 0 };                                     // 내 선수의 드리블 기술 가운데 좋음 · 완벽, 필살기를 쓴 횟수
    while (m.phase !== 'ended' && guard++ < 400000) {
      sim.step(m, []); feed(n, m);
      if (hit) for (const e of m.events) if (e.type === 'shot' && e.team === 1 && e.onTarget) hit[e.by - 5] += 1;
      if (GROW.sp) for (const e of m.events) if (e.type === 'specialResult') { if (g.last !== undefined) g.gap = Math.min(g.gap ?? 1e9, m.tick - g.last); g.last = m.tick; }
      if (abil !== 'none') for (const e of m.events) if (e.type === 'ability' && e.stage === 'end' && e.ok && e.by === ctx.mySlot && abilityOf(e.id).cat === 'drib') { g.drib++; if (e.grade === 'perfect') g.perfect++; }
    }
    const sum = sim.summarize(m);
    if (abil !== 'none') { g.sp = spAt(n); g.ab = abAt(n); }
    const out = { ...slim({ ...sum, mis: countsAt(n), ...(abil === 'none' ? null : { tr: g }) }), ...(hit ? { hit } : null), ...(cup ? { cup: { win: sum.winner === 0, gold: sum.golden, judged: sum.judged, gt: sum.golden ? m.golden.ticks : 0 } } : null) };
    return key ? CACHE.put(key, out) : out;
  }

  if (cup) return cupRun();
  for (const k of careers) {
    let s = await risen(k);
    for (let n = 1; n <= seasons; n++) {
      if (FOE) for (const id of s.leagues[G.leagueOf(s, s.club.id)].clubs) CLUB_STYLE[id] = id === s.club.id ? OWN_STYLE[id] : FOE;
      while (!SE.seasonOver(s)) {
        if (GROW.hand) { const cup = C.dayOf(s); s = G11.day(cup && cup.kind === 'cup' ? G11.cupDay(s) : s); }
        s = C.restCup(s).state;                                                   // 재는 것은 리그의 경기다. 컵의 날이 아니면 그대로다
        const pre = M.preview(s);
        const ko = M.kickoff(s);
        const sum = tape ? tape.get(`${role}.${k}.${n}.${pre.round}`) : run(armed(ko.intent.config, ko.state, ko.intent.context.career, k, abil, AB, abilitiesOf), ko.intent.context.career);
        if (!sum) throw new Error(`tape has no match ${role}.${k}.${n}.${pre.round}`);
        // 고른 미션이 AI 가 누르지 않는 단추의 것이면(hand) 되고 안 되고를 '사람 대신' 이 해낸 비율로 정한다. 그러지 않으면 그런 줄이 많은 포지션의 인기도와 경험치가 AI 의 손 탓에 낮게 나온다.
        // 규칙에 넣는 셈에만 쓰고, 적어 두는 셈(sum)은 AI 가 한 그대로다
        const pick = LIST.find((x) => x.id === ko.intent.context.career.mission), known = pick && handBy(pick, role) ? HANDS[tier]?.[`${pick.id}.${role}`] : null;
        const seen = known ? { ...sum, mis: { ...sum.mis } } : sum;
        if (known) force(seen.mis, goalOf(pick, role, pre.half), R.rand(R.hashRng('real-hand', role, k, n, pre.round)) < known / 100);
        const r = M.applySummary(ko.state, seen, ko.intent.context.career);
        if (!r.ok) throw new Error('summary refused');
        const gift = (r.report.special && r.report.special.prize && r.report.special.prize.pop) || 0;      // 스페셜의 상은 포지션을 견주는 값에 넣지 않는다 (기록의 한 줄에는 함께 보인다)
        const P = { from: r.report.pop.from + gift, gain: r.report.pop.gain - gift };        // 인기도는 단계의 배수와 상한 뒤의 깎기를 뺀 값으로 견준다
        const TT = CB.tiers[s.club.tier];
        const rec = sum.players[ko.intent.context.career.mySlot].rec;
        out.push({
          t: 'm', role, k, n, start: tier, r: pre.round, tier: s.club.tier, half: pre.half, ovr: pre.ovr, s: sum.score, sh: [sum.teams[0].shots, sum.teams[1].shots], on: sum.teams[0].onTarget + sum.teams[1].onTarget,
          rec, sum: { score: sum.score, teams: sum.teams, players: sum.players, goals: sum.goals, mis: sum.mis, ...(sum.hit ? { hit: sum.hit } : null) }, ...(sum.tr ? { tr: sum.tr } : null),
          mis: r.report.mission.done, rate: r.report.rate, contrib: r.report.contrib, xp: r.report.xp.gain, pop: P.gain / (TT.g * (P.from >= TT.pcap ? CB.pop.over : 1)), coin: r.report.coin.total, sp: r.report.special ? [r.report.special.id, r.report.special.state, r.report.special.coin] : null, lv: r.state.me.lv, myovr: Math.round(G.myDef(r.state).ovr),
          ...(s.club.tier > 3 ? { opp: pre.opp, style: pre.foeStyle, mix: ko.intent.config.options.aiMix || null, star: ko.intent.context.career.star ?? null } : null),      // 컵케이크부터: 구단과 색깔마다의 승률 (K1 · K6). 아래 단계의 줄은 옛 기록과 글자까지 같다
        });
        s = r.state;
        if (spend && s.me.ap > 0) s = G11.spend ? G11.spend(s) : GR.spendAp(s, GR.recommendAp(s)).state;
      }
      const e = s.season.end;
      out.push({ t: 's', role, k, n, start: tier, tier: s.club.tier, res: s.season.results, rank: e.rank, rep: e.rep, need: T.repNeed(s), pop: s.me.pop, popNeed: (CB.tiers[s.club.tier + 1] || {}).pneed, up: e.offers.some((o) => o.tier > s.club.tier), lv: s.me.lv, coin: s.wallet.coin, ...(s.club.tier > 3 ? { top: SE.leaders(s, role === 'MF' ? 'a' : 'g')[0]?.me === true } : null) });      // top = 득점(미드필더는 도움) 1위인가: 다른 구단끼리의 골(tiers[].goals)이 알맞은가 (TOP_SPEC 6.6)
      if (n < seasons) s = T.acceptOffer(s, e.pick).state;
    }
  }
  return out;

  /** 커리어 k 를 만들고 잴 단계까지 결과 모델 봇으로 올린다 */
  async function risen(k) {
    const d = S.presetDraft(PRESETS[role][k % PRESETS[role].length]);
    G11.draft(d); d.name = '가온'; d.nameEn = 'GAON';
    if (!spend) d.pts = d.pts.map(() => 0);
    let s = T.joinClub(S.createCareer(d, `real.${role}.${k}`), clubs[k % clubs.length]).state;
    for (let g = 0; tier > s.club.tier && g < Math.max(12, 4 * tier); g++) {                       // 위 단계를 잴 때: 거기까지는 결과 모델 봇이 올려 준다
      s = await playSeason(s, 'good', R.hashRng('real-climb', role, k, g), { spend: spend && (G11.spend || true), goal: tier });
      const e = s.season.end, up = e.offers.filter((o) => o.tier <= tier && o.tier > s.club.tier).sort((a, b) => b.tier - a.tier)[0];      // 두 단계를 건너뛰는 제안이 잴 단계를 지나치지 않게
      s = T.acceptOffer(s, up && e.offers[e.pick].tier !== up.tier ? e.offers.indexOf(up) : e.offers[e.pick].tier > tier ? e.offers.findIndex((o) => o.tier <= tier) : e.pick).state;
    }
    if (s.club.tier !== tier) throw new Error(`${role}.${k}: ${tier}단계에 닿지 못했다`);
    return G11.entered(s);
  }
  /** 컵: 커리어마다 단계 셋을 한 판씩 (bot.mjs 의 cupDays). 이긴 것은 골든골과 판정까지 본 것이다: summary.winner */
  async function cupRun() {
    const { cupDays } = await import('./bot.mjs');
    for (const k of careers) for (const day of await cupDays(await risen(k), 'normal', R.hashRng('real-cup', role, k), { goal: tier })) {
      const ctx = day.intent.context.career, x = run(armed(day.intent.config, day.state, ctx, k, abil, AB, abilitiesOf), ctx);
      out.push({ t: 'c', role, k, tier, drive, abil, stage: day.stage, opp: day.opp, ft: L.getLeague(day.lid).tier, boost: f2(day.boost), ours: f2(day.ours), foe: f2(day.foe), up: day.up, half: ctx.half, mix: day.intent.config.options.aiMix || null, s: x.score, ...x.cup, mis: x.mis, rec: x.players[ctx.mySlot].rec });
    }
    return out;
  }
}

// ── 셈 ────────────────────────────────────────────────────────────────────────

const { MATCH_MISSIONS } = await load('src/data/career/missions.js');
const { judgeMission, levelOf, skipped } = await load('src/career/missions.js');
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f2 = (x) => Math.round(x * 100) / 100;
const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : 0);

function tally(rows) {
  const ms = rows.filter((x) => x.t === 'm');
  const ss = rows.filter((x) => x.t === 's');
  const box = (list) => {
    if (!list.length) return null;
    const k = 60 / list[0].half;
    const dif = list.map((m) => m.s[0] - m.s[1]);
    return {
      n: list.length, half: list[0].half, win: pct(dif.filter((x) => x > 0).length, list.length), draw: pct(dif.filter((x) => x === 0).length, list.length), loss: pct(dif.filter((x) => x < 0).length, list.length),
      goals: [f2(mean(list.map((m) => m.s[0])) * k), f2(mean(list.map((m) => m.s[1])) * k)], shots: [f2(mean(list.map((m) => m.sh[0])) * k), f2(mean(list.map((m) => m.sh[1])) * k)],
      onTarget: pct(list.reduce((a, m) => a + m.on, 0), list.reduce((a, m) => a + m.sh[0] + m.sh[1], 0)), zero: pct(list.filter((m) => !m.s[0] && !m.s[1]).length, list.length), absDiff: f2(mean(dif.map(Math.abs))),
    };
  };
  const res = { tiers: {} };
  for (const tier of [...new Set(ms.map((m) => m.tier))].sort()) {
    const here = ms.filter((m) => m.tier === tier);
    const T = { ...box(here), roles: {}, ...(tier > 3 ? { foes: foesOf(here) } : null) };
    res.tiers[tier] = T;
    for (const role of ROLES) {
      const mine = here.filter((m) => m.role === role && m.start === tier && m.n === 1);         // 그 단계의 첫 시즌만
      const s1 = ss.filter((x) => x.role === role && x.start === tier && x.n === 1);
      if (!mine.length) continue;
      const k = 60 / mine[0].half;
      const me = {};
      for (const key of Object.keys(mine[0].rec)) me[key] = f2(mean(mine.map((m) => m.rec[key])) * k);
      const missions = {};
      for (const mi of MATCH_MISSIONS) {
        if (mi.old || handBy(mi, role) || !mi.at[role] || skipped(mi.id, role, tier)) continue;            // 이제 나오지 않는 것 · AI 가 누르지 않는 단추의 것(mission_sim.mjs 가 사람 대신으로 잰다) · 이 포지션이나 이 리그에는 나오지 않는 것
        const ok = mine.filter((m) => judgeMission(mi.id, { role, half: m.half, mis: m.sum.mis }).done).length;
        missions[mi.id] = pct(ok, mine.length);
      }
      T.roles[role] = {
        ...box(mine), me, missions, rate: f2(mean(mine.map((m) => m.rate))), contrib: f2(mean(mine.map((m) => m.contrib))), xp: f2(mean(mine.map((m) => m.xp))), pop: f2(mean(mine.map((m) => m.pop))),
        rep: f2(mean(s1.map((x) => x.rep))), up: [s1.filter((x) => x.up).length, s1.length], rank: f2(mean(s1.map((x) => x.rank))), lv: f2(mean(s1.map((x) => x.lv))), ...(tier > 3 ? { top: pct(s1.filter((x) => x.top).length, s1.length) } : null),
      };
    }
  }
  return res;
}

/** 상대의 색깔과 구단마다의 승률 (문 K6 · K8): { style: { 색깔: [판, 승 %] }, club: { 구단: [판, 승 %, 색깔, 별이 선 구단 1 | 0] } } */
function foesOf(list) {
  const by = (key) => { const g = {}; for (const m of list) (g[m[key]] = g[m[key]] || []).push(m); return Object.entries(g).sort().map(([k, l]) => [k, l, [l.length, pct(l.filter((m) => m.s[0] > m.s[1]).length, l.length)]]); };
  return { style: Object.fromEntries(by('style').map(([k, , v]) => [k, v])), club: Object.fromEntries(by('opp').map(([k, l, v]) => [k, [...v, l[0].style, l[0].star === null || l[0].star === undefined ? 0 : 1]])) };
}

/**
 * 별을 켜고 끈 두 묶음 (문 K8): --star-table 켠.jsonl … --off 끈.jsonl … [--save]. 끈 묶음은 --set FB.star.up=0,FB.star.rest=0 으로 뛴다: 사람과 기술은 그대로이고 능력의 덤만 없다.
 * → { on: [판, 승 %], off: [판, 승 %], shots: 별의 유효 슛 ÷ 같은 팀 필드 선수의 평균 유효 슛 (골키퍼와 수비수인 별은 빼고) }
 */
function starRows(on, off) {
  const read = (files) => files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))).filter((x) => x.t === 'm' && x.tier >= 5);
  const win = (l) => [l.length, pct(l.filter((m) => m.s[0] > m.s[1]).length, l.length)], a = read(on), b = read(off), field = a.filter((m) => m.star > 6 && m.sum.hit);      // star = 경기 안의 번호(상대는 5 ~ 9), hit = 상대의 자리 0 ~ 4. 골키퍼(5)와 수비수(6)인 별은 별이 아니어도 슛을 하지 않는다
  const mine = mean(field.map((m) => m.sum.hit[m.star - 5])), mate = mean(field.flatMap((m) => m.sum.hit.filter((_, i) => i && i !== m.star - 5)));
  return { on: win(a), off: win(b), shots: f2(mine / mate) };
}

/** 상대를 모두 한 색깔로 두고 뛴 기록 → { press: [판, 승 %], … }. 구단의 세기 · 섞인 몫 · 씨앗이 여섯 묶음에서 같으므로 색깔과 모양의 차이만 남는다 (문 K6) */
function styleRows(files) {
  const by = {};
  for (const f of files) { const [h, ...rows] = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); if (h.sim !== SIM || !h.foe) throw new Error(`${f}: 지금의 sim 에서 --foe-style 로 잰 기록이 아니다`); (by[h.foe] ||= []).push(...rows.filter((x) => x.t === 'm')); }
  return Object.fromEntries(Object.entries(by).map(([k, l]) => [k, [l.length, pct(l.filter((m) => m.s[0] > m.s[1]).length, l.length)]]));
}

/** 한 리그를 다시 재는 명령들 (17.2): 한 줄이 한 토막이다 */
function plan(t) {
  const D = path.resolve(arg('dir', '.')), F = Number(arg('from', 0)), S = Number(arg('seed', 1)), only = arg('only', null), rows = [], ROLES4 = ['FW', 'MF', 'DF', 'GK'], MEN = ['FW', 'MF', 'DF'];
  const on = (k) => { const yes = (!only || only.split(',').includes(k)) && !(k === 'star' && t < 5) && !(['style', 'side'].includes(k) && t !== 4) && !(k === 'cup' && t < 2); if (yes) fs.mkdirSync(path.join(D, k), { recursive: true }); return yes; };
  const R = (k, name, x) => rows.push(`node tools/career/real_sim.mjs --tier ${t} ${x} --out ${D}/${k}/${name}.jsonl > /dev/null`), H = (k, name, x) => rows.push(`node tools/simtest/humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --tier ${t} ${x} --json ${D}/${k}/${name}.json > /dev/null`);
  const season = (r, from) => `--role ${r} --careers 16 --from ${F + from} --seasons 1`;
  if (on('base')) for (const k of [0, 16, 32, 48]) for (const r of ROLES4) R('base', `${r}.${k}`, season(r, k));
  if (on('abil')) for (const a of ['gift', 'light', 'play', 'full']) for (const r of ROLES4) R('abil', `${a}.${r}`, `${season(r, 0)} --abil ${a}`);
  if (on('hum')) for (const r of MEN) for (const m of ['plain', 'weak']) H('hum', `${r}.${t}.${m}`, `--role ${r} --model ${m} --n 2.8 --seed ${S}`);
  if (on('try')) for (const c of ['curl.FW', 'curl.MF', 'far.FW', 'one.MF', 'thr.FW', 'thr.DF', 'slide.FW', 'slide.MF', 'slide.DF', 'barge.FW']) for (const m of ['plain', 'weak']) H('try', `${c}.${t}.${m}`, `--role ${c.split('.')[1]} --model ${m} --n 0.94 --seed ${S} --try ${c.split('.')[0]}`);
  // 분석관의 노트(specials.js 의 foe): 그 색깔을 만난 날의 사람 대신. 한 색깔이 열두 구단 가운데 둘이라 위의 묶음만으로는 모자라다
  if (t === 4 && on('hum')) for (const k of ['press', 'short', 'body']) for (const m of ['plain', 'weak']) for (const r of MEN) H('hum', `${r}.${t}.${m}.${k}`, `--role ${r} --model ${m} --n 0.94 --seed ${S + 4} --foe-style ${k}`);
  if (on('lv')) for (const v of ['-1', 'soft', '0', '1']) for (const m of ['plain', 'weak']) for (const r of MEN) H('lv', `${m}.${v}.${r}`, `--role ${r} --model ${m} --level ${v} --n 1.87 --seed ${S + 2}`);
  if (on('style')) for (const k of ['press', 'counter', 'short', 'long', 'body', 'trick']) for (const r of ROLES4) R('style', `${k}.${r}`, `${season(r, 100)} --foe-style ${k}`);
  if (on('side')) for (const [k, ...go] of [['press', 'wide', 'mid'], ['counter', 'mid', 'wide'], ['short', 'hug', 'hang'], ['long', 'mid', 'wide'], ['body', 'far', 'near'], ['trick', 'quick', 'slow']]) for (const g of go) for (const r of ['FW', 'MF']) H('side', `${k}.${g}.${r}`, `--role ${r} --n 1.87 --seed ${S} --foe-style ${k} --go ${g}`);
  if (on('cup')) { for (const r of ROLES4) R('cup', `n.${t}.${r}`, `--cup --role ${r} --careers 56 --from ${F + 200}`); for (const r of MEN) H('cup', `h.${t}.${r}`, `--cup --role ${r} --n 3.8 --seed ${S + 1}`); }
  if (on('star')) for (const x of ['on', 'off']) for (const r of ROLES4) R('star', `${x}.${r}`, `${season(r, 300)}${x === 'off' ? ' --set FB.star.up=0,FB.star.rest=0' : ''}`);
  console.log(rows.join('\n') + `
# 모으기 (차례대로. 미션이 바탕의 인기도와 경험치에 들어가므로 미션이 먼저다)
# node tools/career/mission_sim.mjs --top --ai ${D}/base${t === 4 ? `,${D}/style` : ''} --human ${D}/hum --try ${D}/try --save
# node tools/career/real_sim.mjs --merge ${D}/base/*.jsonl --fit        → rate.tune[${t}] 을 넣고 다시
# node tools/career/real_sim.mjs --merge ${D}/base/*.jsonl --save
# node tools/career/real_sim.mjs --abil-table ${D}/base/*.0.jsonl ${D}/abil/*.jsonl --save
# node tools/career/real_sim.mjs --cup-table ${D}/cup/*
# node tools/career/real_sim.mjs --style-table ${D}/style/*.jsonl --save        (단계 4)
# node tools/career/style_proof.mjs --sides ${D}/side/*.json --save             (단계 4)
# node tools/career/real_sim.mjs --star-table ${D}/star/on.*.jsonl --off ${D}/star/off.*.jsonl --save        (단계 5)
# node tools/career/real_sim.mjs --gate`);
}

function show(x) {
  for (const [t, b] of Object.entries(x.tiers)) {
    console.log(`T${t} ${b.n}판 ${b.half}초: 승 ${b.win} 무 ${b.draw} 패 ${b.loss}% | 골 ${b.goals.join(' 대 ')} | 슛 ${b.shots.join(' 대 ')}, 유효 ${b.onTarget}% | 0 대 0 ${b.zero}%, 골 차 ${b.absDiff}`);
    if (b.foes) { console.log(`     색깔 ${Object.entries(b.foes.style).map(([k, [n, w]]) => `${k} ${w}(${n})`).join(' · ')}`); console.log(`     구단 ${Object.entries(b.foes.club).sort((p, q) => p[1][1] - q[1][1]).map(([k, [, w, st, star]]) => `${k.replace(/^kr._/, '')}${star ? '*' : ''}(${st}) ${w}`).join(' · ')}`); }
    for (const [r, b] of Object.entries(x.tiers[t].roles)) {
      console.log(`T${t} ${r} ${b.n}판: 승 ${b.win} 무 ${b.draw} 패 ${b.loss}% 골 ${b.goals.join(' 대 ')} | 평점 ${b.rate} 기여 ${b.contrib} 경험치 ${b.xp} 인기도 ${b.pop} | 평판 ${b.rep} 순위 ${b.rank} 레벨 ${b.lv} 윗단계 제안 ${b.up.join('/')} | 미션 ${Object.entries(b.missions).map(([k, v]) => `${k} ${v}%`).join(' ')}`);
      console.log(`     한 판 기록 ${JSON.stringify(b.me)}`);
    }
  }
}

/** 단계마다 네 묶음을 나란히: 기술이 경기를 얼마나 쉽게 만드는가 (docs/SHOP_SPEC.md 10.4) */
function abilRows(files) {
  const out = {};
  for (const f of files) {
    const rows = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)), h = rows.find((x) => x.t === 'h');
    if (h.sim !== SIM) throw new Error(`${f}: 지금의 sim 에서 잰 기록이 아니다`);
    if ((h.drama ?? null) !== DRAMA) throw new Error(`${f}: --drama ${h.drama ?? '없이'} 로 잰 기록이다`);
    for (const m of rows.filter((x) => x.t === 'm')) ((out[m.start] = out[m.start] || {})[h.abil || 'none'] = out[m.start][h.abil || 'none'] || []).push(m);
  }
  const res = {};
  for (const [t, by] of Object.entries(out)) {
    res[t] = {};
    for (const a of [...ABIL, ...SP3].filter((x) => by[x])) {
      const l = by[a], dif = l.map((m) => m.s[0] - m.s[1]), k = 60 / l[0].half, tr = l.filter((m) => m.tr);
      res[t][a] = { n: l.length, win: pct(dif.filter((x) => x > 0).length, l.length), draw: pct(dif.filter((x) => !x).length, l.length), goals: [f2(mean(l.map((m) => m.s[0])) * k), f2(mean(l.map((m) => m.s[1])) * k)], ...(tr.length ? { drib: f2(mean(tr.map((m) => m.tr.drib))), perfect: pct(tr.reduce((q, m) => q + m.tr.perfect, 0), tr.reduce((q, m) => q + m.tr.drib, 0)), sp: f2(mean(tr.map((m) => m.tr.sp))) } : null) };
    }
  }
  return res;
}
function showAbil(x) { for (const [t, by] of Object.entries(x)) for (const [a, b] of Object.entries(by)) console.log(`T${t} ${a.padEnd(5)} ${b.n}판: 승 ${b.win} 무 ${b.draw}% | 골 ${b.goals.join(' 대 ')}${b.drib === undefined ? '' : ` | 경기마다 드리블 기술 ${b.drib}번 성공 (완벽 ${b.perfect}%), 필살기 ${b.sp}번`}`); }

// ── 컵 (TOP_SPEC 3.3 · 12.3 · 17.2) ───────────────────────────────────────────

/** 3.3 의 목표: 재는 봇(보통)과 잘하는 봇(human_setup.mjs 의 plain)이 8강 · 4강 · 결승에서 이기는 비율. 골든골과 판정까지 */
const CUP_WANT = { normal: [[55, 70], [45, 60], [38, 55]], good: [[75, 85], [65, 78], [55, 70]] }, STAGE = ['8강', '4강', '결승'], BOT = { normal: '보통', good: '잘함', weak: '처음' };
/** 컵 스페셜(12.3)을 이뤘는가 → { K01: 참 | 거짓 | null 그날 나오지 않는 줄 }. 골든골은 후반의 골이 아니다 */
function cupMarks(x) {
  const m = x.mis, h2 = m['t.g'] - m['t.g.h1'] - (x.gold && !x.judged && x.win ? 1 : 0), by = x.role === 'GK' ? m.sv : 0, n = (id) => specialLine({ id, sum: 0, step: 0 }, x.role, x.half).n;      // 횟수는 표(specials.js)에서 읽는다: 여기에 따로 적으면 표를 고친 뒤에 다른 것을 잰다
  const own = { FW: m.g, MF: m.g + m.a, DF: m['p.key'], GK: by }[x.role];
  return { K01: x.win && m['t.g.first'] > 0, K02: m['t.g.h1'] > 0, K03: x.win && x.s[1] <= 1, [`K04.${x.role}`]: (x.role === 'GK' ? by : m['t.st.star']) >= n('K04'), [`K05.${x.role}`]: own >= n('K05'), K06: x.up ? x.win : null, [`K07.${x.role}`]: x.stage > 0 ? m['t.kd'] >= n('K07') : null, K08: x.stage === 2 ? x.win && h2 > 0 : null };
}
/** 컵의 기록(real_sim 의 --cup --out 과 humanplay 의 --json) → 줄들 */
function cupRows(files) {
  return files.flatMap((f) => {
    const text = fs.readFileSync(f, 'utf8');
    if (f.endsWith('.json')) return JSON.parse(text).sections.MATCH.extra.map((x) => x.cup);
    const rows = text.split('\n').filter(Boolean).map((l) => JSON.parse(l)), h = rows.find((x) => x.t === 'h');
    if (h && h.sim !== SIM) throw new Error(`${f}: 지금의 sim 에서 잰 기록이 아니다`);
    return rows.filter((x) => x.t === 'c');
  });
}
/** 컵의 표와 문 K2 · K4 → [[문, 통과, 말]] */
function cupTable(rows) {
  const out = [], mid = (a) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0), who = (x) => (x.drive === 'plain' ? 'good' : x.drive), wide = (p, n) => f2(196 * Math.sqrt((p / 100) * (1 - p / 100) / n));
  for (const t of [...new Set(rows.map((x) => x.tier))].sort()) for (const b of ['normal', 'good', 'weak']) {
    const all = rows.filter((x) => x.tier === t && who(x) === b);
    if (!all.length) continue;
    const wins = [];
    for (const g of [0, 1, 2]) {
      const l = all.filter((x) => x.stage === g), win = pct(l.filter((x) => x.win).length, l.length), [lo, hi] = (CUP_WANT[b] || [])[g] || [0, 100];
      if (!l.length) continue;
      wins.push(win / 100);
      const drew = l.filter((x) => x.gold), far = [2, 3, 4, 5].map((q) => [q, l.filter((x) => x.ft === q)]).filter((q) => q[1].length).map(([q, y]) => `T${q} ${pct(y.filter((x) => x.win).length, y.length)}% (${y.length})`);
      console.log(`T${t} ${BOT[b]} ${STAGE[g]} ${l.length}판: 이김 ${win}% ±${wide(win, l.length)} (목표 ${lo}–${hi}) | 골 ${f2(mean(l.map((x) => x.s[0])))} 대 ${f2(mean(l.map((x) => x.s[1])))} | 골든골 ${pct(drew.length, l.length)}%, 판정 ${pct(l.filter((x) => x.judged).length, l.length)}% | 세기 ${f2(mean(l.map((x) => x.ours)))} 대 ${f2(mean(l.map((x) => x.foe)))} (더함 ${f2(mean(l.map((x) => x.boost)))}) | ${far.join(', ')}`);
      if (CUP_WANT[b]) out.push(['K2', win >= lo && win <= hi, `K2 T${t} ${BOT[b]} ${STAGE[g]} ${win}% (${lo}–${hi}, 95% 폭 ±${wide(win, l.length)})`]);
    }
    if (wins.length === 3) console.log(`T${t} ${BOT[b]} 우승까지 ${pct(wins[0] * wins[1] * wins[2], 1)}%`);
    const marks = {};
    for (const x of all) for (const [k, v] of Object.entries(cupMarks(x))) if (v !== null) (marks[k] = marks[k] || []).push(v);
    console.log(`T${t} ${BOT[b]} 컵 스페셜: ${Object.keys(marks).sort().map((k) => `${k} ${pct(marks[k].filter(Boolean).length, marks[k].length)}%`).join(' ')}`);
  }
  const gold = rows.filter((x) => x.gold), len = mid(gold.map((x) => x.gt / 60)), judged = pct(rows.filter((x) => x.judged).length, rows.length);
  out.push(['K4', len <= 90, `K4 골든골의 가운데 길이 ${f2(len)}초 (90 이하, ${gold.length}판)`], ['K4', judged <= 5, `K4 200초 판정 ${judged}% (5 이하, 컵 ${rows.length}판)`]);
  return out;
}

/** 숫자를 고를 때 보는 표: 네 포지션의 평균에 맞추려면 평점 바탕을 얼마 옮기고 기여를 몇 배로 할지, 그리고 횟수마다의 달성률 */
function fit(rows) {
  for (const tier of [...new Set(rows.map((x) => x.start))]) fitTier(tier, rows.filter((x) => x.t === 'm' && x.n === 1 && x.start === tier));
}
function fitTier(tier, ms) {
  const by = (r) => ms.filter((m) => m.role === r);
  const R = ROLES.filter((r) => by(r).length);
  const [rate, con] = String(arg('goal', '6.85,11.5')).split(',').map(Number);         // 네 포지션이 닿아야 할 평균 평점과 기여 (6.2 의 표 '보통' 줄 근처)
  const now = (r) => (CB.rate.tune[tier] && CB.rate.tune[tier][r]) || [0, 1];
  const row = R.map((r) => { const l = by(r); return `${r}: [${f2(now(r)[0] + rate - mean(l.map((m) => m.rate)))}, ${f2((now(r)[1] * con) / mean(l.map((m) => m.contrib)))}]`; });
  console.log(`rate.tune[${tier}] = { ${row.join(', ')} }     평점 ${rate}, 기여 ${con} 에 맞춘 값. 한 번 넣고 다시 --merge 하면 거의 맞는다`);
  for (const r of R) {
    const list = by(r);
    console.log(`T${tier} ${r}`);
    const v = { g: (m) => m.rec.goals, a: (m) => m.rec.assists, ga: (m) => m.rec.goals + m.rec.assists, sh: (m) => m.rec.shots, steal: (m) => m.rec.steals + m.rec.knockdowns, sv: (m) => m.rec.saves, p: (m) => m.rec.passes, 무실점: (m) => (m.s[1] ? 0 : 1), '무실점+이김': (m) => (!m.s[1] && m.s[0] ? 1 : 0), 안짐: (m) => (m.s[0] >= m.s[1] ? 1 : 0), 팀골: (m) => m.s[0], 상대슛: (m) => m.sh[1] };
    for (const [k, fn] of Object.entries(v)) {
      const seen = [];
      for (let n = 1; n <= 20; n++) { const q = pct(list.filter((m) => fn(m) >= n).length, list.length); if (!q) break; seen.push(`${n}↑ ${q}`); }
      if (seen.length) console.log(`   ${k}: ${seen.join(' | ')}`);
    }
  }
}

// ── 문 ────────────────────────────────────────────────────────────────────────

const LIMITS = CB.gates;
const spread = (a) => (Math.max(...a) - Math.min(...a)) / mean(a);

/** 잰 값 → [[문, 통과, 말]]. 문 = G6 | G7 | G8 | 미션 */
export function judge(x) {
  const out = [];
  const add = (gate, ok, what) => out.push([gate, ok, `${gate} ${what}`]);
  const within = (v, [lo, hi]) => v >= lo && v <= hi;
  const T0 = x.tiers[0];
  if (!T0 || T0.n < LIMITS.min) { add('G6', false, `T0 에서 잰 판이 모자라다: ${T0 ? T0.n : 0} (${LIMITS.min} 이상)`); return out; }
  add('G6', within(T0.goals[0] + T0.goals[1], LIMITS.goals), `동네 경기의 한 판 골 ${f2(T0.goals[0] + T0.goals[1])} (${LIMITS.goals.join('–')})`);
  add('G6', T0.draw <= LIMITS.draw, `동네 경기의 무승부 ${T0.draw}% (${LIMITS.draw}% 이하)`);
  add('G6', T0.onTarget >= LIMITS.onTarget, `동네 경기의 유효 슛 ${T0.onTarget}% (${LIMITS.onTarget}% 이상)`);
  add('G7', within(T0.win, LIMITS.win), `동네 첫 시즌의 승률 ${T0.win}% (${LIMITS.win.join('–')}%)`);
  add('G7', T0.absDiff <= LIMITS.diff, `평균 골 차 ${T0.absDiff} (${LIMITS.diff} 이하)`);
  for (const [t, box] of Object.entries(x.tiers)) {
    const R = ROLES.filter((r) => box.roles[r]);
    if (!R.length) continue;
    add('G8', R.length === 4, `T${t} 포지션 넷을 모두 쟀다 (${R.join(' ')})`);
    if (t > 0) {                                                  // 동네는 위에서 보았다. 리그마다의 띠가 있으면 그것 (TOP_SPEC 6.1)
      const W = (LIMITS.winBy || {})[t] || LIMITS.win, g = f2(box.goals[0] + box.goals[1]);
      add('G7', within(box.win, W), `T${t} 승률 ${box.win}% (${W.join('–')}%)`);
      add('G7', within(g, LIMITS.goals) && box.draw <= LIMITS.draw, `T${t} 한 판 골 ${g} (${LIMITS.goals.join('–')}), 무승부 ${box.draw}% (${LIMITS.draw}% 이하)`);
    }
    for (const [k, name] of [['rep', '시즌 평판'], ['pop', '인기도'], ['xp', '경험치']]) {
      const v = spread(R.map((r) => box.roles[r][k]));
      add('G8', v <= LIMITS.spread, `T${t} 포지션 사이의 ${name} 차 ${Math.round(100 * v)}% (${100 * LIMITS.spread}% 이하): ${R.map((r) => `${r} ${box.roles[r][k]}`).join(', ')}`);
    }
    for (const r of R) for (const [id, v] of Object.entries(box.roles[r].missions)) {
      const [lo, top] = LIMITS.mission[levelOf(id, r) - 1], hi = CB.tiers[t].half >= 90 && t < 5 && levelOf(id, r) === 3 ? 50 : top;      // 핫케이크와 컵케이크는 늘 반 90초: '도전' 만 50% 까지, 케이크는 다시 40% (mission_sim.mjs 의 inPro 와 같은 문)
      add('미션', v >= Math.max(20, lo - LIMITS.slack) && v <= hi + LIMITS.slack, `T${t} ${id} ${r} 달성률 ${v}% (${['쉬움', '보통', '도전'][levelOf(id, r) - 1]} ${lo}–${hi}, 재는 흔들림 ${LIMITS.slack})`);
    }
  }
  // G9: 기술과 필살기가 경기를 쉽게 만들어 버리지 않는다. 표본 흔들림 = 두 묶음의 차의 표준 오차. 문턱에는 넣지 않고 함께 적기만 한다
  for (const [t, by] of Object.entries(x.abil || {})) {
    const se = (...b) => 100 * Math.sqrt(b.reduce((q, y) => q + ((y.win / 100) * (1 - y.win / 100)) / y.n, 0)), G = LIMITS.abil, base = by.none;
    if (!base) { add('G9', false, `T${t} 기술 없이 잰 값이 없다`); continue; }
    for (const a of ABIL.slice(1)) {
      const b = by[a];
      if (!b) { add('G9', false, `T${t} ${a} 를 재지 않았다`); continue; }
      const top = G.top[a] ?? 100, up = f2(b.win - base.win);
      add('G9', b.win <= top && (a !== 'light' || up <= G.up), `T${t} ${a} 승률 ${b.win}% (${a === 'light' ? `기술 없이 ${base.win}% 보다 ${up >= 0 ? '+' : ''}${up}, ${G.up} 이하, ` : `기술 없이 ${base.win}%, `}${top}% 이하, 표본 흔들림 ${f2(se(b, base))})`);
      add('G9', within(b.goals[0] + b.goals[1], LIMITS.goals) && b.draw <= LIMITS.draw, `T${t} ${a} 한 판 골 ${f2(b.goals[0] + b.goals[1])}, 무승부 ${b.draw}%`);
    }
  }
  // G10 (GROW_SPEC 12.5): 필살기 둘 · 셋을 낀 묶음. 잰 리그가 있을 때만 본다. +3%p 는 모은 값으로, 80% 는 리그마다
  for (const a of SP3) {
    const rows = Object.entries(x.abil || {}).filter(([, by]) => by[a]);
    if (!rows.length) continue;
    for (const [t, by] of rows) { add('G10', by[a].win <= 80, `T${t} 필살기 ${a} 승률 ${by[a].win}% (80% 이하)`); add('G10', (by[a].sp ?? 0) <= 2, `T${t} 필살기 ${a} 한 경기에 ${by[a].sp ?? 0}번 (2번까지)`); }
    const both = rows.filter(([, by]) => by.gift), all = (k) => both.reduce((q, [, by]) => q + by[k].win * by[k].n, 0) / (both.reduce((q, [, by]) => q + by[k].n, 0) || 1), up = f2(all(a) - all('gift'));
    add('G10', both.length === rows.length && up <= 3, `필살기 ${a} 는 첫 필살기만 낀 묶음보다 ${up >= 0 ? '+' : ''}${up}%p (리그 ${both.map(([t]) => 'T' + t).join(' ')}, +3 까지)`);
  }
  return out;
}

/** 잰 값의 지문이 지금과 다른 곳 → 말들. 경기 설정이 다르면 다시 뛰고(--cache 가 있으면 바뀐 경기만), 셈만 다르면 --merge 로 다시 센다 */
function stale(data) {
  const out = [], see = (t, was, what, rule) => { const now = printOf(t); if (!was) out.push(`T${t} ${what}의 지문이 없다`); else if (was.sim !== now.sim) out.push('sim'); else if (was.cfg !== now.cfg) out.push(`T${t} ${what}의 경기 설정`); else if (rule && was.rule !== now.rule) out.push(`T${t} ${what}의 셈(경기는 그대로다)`); };
  for (const [t, x] of Object.entries(data.tiers)) see(t, x.print, '바탕', true);
  for (const t of Object.keys(data.abil || {})) see(t, (data.abilPrint || {})[t], '기술 표', false);
  return [...new Set(out)];
}
/** 단계의 차례대로, 새로 잰 단계만 갈아 끼운다 */
const laid = (was, now) => Object.fromEntries(Object.entries({ ...was, ...now }).sort(([a], [b]) => a - b));

/** measured.json 을 읽어 문을 통과하는지. want = 볼 문의 이름들 → { list: [[문, 통과, 말]], data } */
export function gates(want = null, file = FILE) {
  if (!fs.existsSync(file)) return { list: [['잰 값', false, '잰 값이 없다: ' + file]], data: null };
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const old = stale(data);
  const list = judge(data).filter((c) => !want || want.includes(c[0]));
  list.unshift(['잰 값', !old.length, old.length ? `${data.date} 에 잰 뒤로 바뀐 것이 있어 다시 재야 한다: ${old.join(', ')} (HOOKUP.md '다시 재기')` : `${data.date} 에 진짜 시뮬레이션으로 쟀고 그 뒤로 sim 과 단계마다의 경기 설정, 셈이 그대로다 (${SIM}, T${[...new Set([...Object.keys(data.tiers), ...Object.keys(data.abilPrint || {})])].join(' T')})`]);
  return { list, data };
}
/** 도장: 고치기 전의 나무에서 뜬 기록을 지금의 코드로 새로 뛰어 견준다. 모두 같으면 지문만 새로 적는다 */
/**
 * 시즌 상(TOP_SPEC 5.3)이 시즌 끝의 인기도를 올리므로 떡케이크부터는 시작하는 인기도가 옛 기록과 다를 수 있다. 경기는 인기도를 보지 않는다.
 * 그래서 시즌 줄의 인기도는 견주지 않고, 경기 줄의 인기도(한 경기에 얻은 몫)는 소수 둘째 자리에서 자르는 자리만큼(0.02) 봐준다. 나머지는 한 글자도 다르면 안 된다
 */
const sameRow = (a, b) => !!a && !!b && a.t === b.t && (a.t === 's' || Math.abs(a.pop - b.pop) <= 0.02) && JSON.stringify({ ...a, pop: 0 }) === JSON.stringify({ ...b, pop: 0 });
async function stamp() {
  let pops = 0;
  const files = [], data = JSON.parse(fs.readFileSync(FILE, 'utf8')), n = {}; let bad = 0;
  for (let i = process.argv.indexOf('--stamp') + 1; i < process.argv.length && !process.argv[i].startsWith('--'); i++) files.push(process.argv[i]);
  const simWas = [...new Set([...Object.values(data.tiers).map((x) => x.print || data.print), ...Object.values(data.abilPrint || { 0: data.print || {} })].map((x) => x.sim))];
  if (simWas.length !== 1) { console.error(`measured.json 에 서로 다른 sim 의 값이 섞여 있다: ${simWas.join(', ')}`); process.exit(2); }
  for (const f of files) {
    const [h, ...was] = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    if (h.sim !== simWas[0] || (h.drama ?? null) !== DRAMA) { console.error(`${f}: measured.json 을 잰 sim(${simWas[0]})의 기록이 아니다 (${h.sim})`); process.exit(2); }
    const end = was.filter((x) => x.t === 's'), now = await play({ role: end[0].role, careers: [...new Set(end.map((x) => x.k))], seasons: Math.max(...end.map((x) => x.n)), drive: h.drive, tier: end[0].start, abil: h.abil || 'none' });
    pops += was.filter((x, i) => now[i] && x.pop !== now[i].pop).length;
    const off = was.findIndex((x, i) => !sameRow(x, now[i])), k = `${end[0].start}${(h.abil || 'none') === 'none' ? '' : ' 기술'}`;
    n[k] = (n[k] || 0) + was.length - end.length;
    if (off >= 0 || was.length !== now.length) { bad += 1; console.log(`FAIL ${path.basename(f)}: ${off + 1}째 줄이 다르다\n  앞  ${JSON.stringify(was[off]).slice(0, 400)}\n  지금 ${JSON.stringify(now[off]).slice(0, 400)}`); } else console.log(`같다 ${path.basename(f)} (${was.length}줄)`);
  }
  const all = Object.values(n).reduce((a, b) => a + b, 0), thin = [...Object.keys(data.tiers), ...Object.keys(data.abil || {}).map((t) => `${t} 기술`)].filter((t) => !(n[t] >= 7));
  if (bad || all < 40 || thin.length) { console.log(`도장을 찍지 않는다: 다른 기록 ${bad}, 견준 경기 ${all} (40 이상), 모자란 단계 ${thin.join(' ') || '없음'}`); process.exit(1); }
  const { print, ...rest } = data;
  fs.writeFileSync(FILE, JSON.stringify({ ...rest, tiers: Object.fromEntries(Object.entries(data.tiers).map(([t, { print: p, ...box }]) => [t, { print: printOf(t), ...box }])), ...(data.abil ? { abil: data.abil, abilPrint: Object.fromEntries(Object.keys(data.abil).map((t) => [t, { sim: SIM, cfg: printOf(t).cfg }])) } : null) }, null, 1) + '\n');
  console.log(`도장: 견준 ${all}판이 모두 같다 (시즌 상으로 시작하는 인기도가 달라진 줄 ${pops}). 지문 ${simWas[0]} → ${SIM} (${FILE})`);
  process.exit(0);
}
export function printGates(list) {
  for (const [, ok, what] of list) console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  return list.filter((c) => !c[1]).length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (has('gate')) {
    const { list, data } = gates();
    if (data) { show(data); showAbil(data.abil || {}); }
    const bad = printGates(list);
    console.log(`real_sim: ${list.length - bad} of ${list.length} gates`);
    process.exit(bad ? 1 : 0);
  }
  const drive = arg('drive', 'normal');
  const spend = arg('spend', 'yes') !== 'no';
  const abil = arg('abil', 'none');
  if (![...ABIL, ...SP3].includes(abil)) { console.error(`--abil 은 ${[...ABIL, ...SP3].join(' · ')} 가운데 하나다`); process.exit(2); }
  if (has('abil-table')) {
    const files = [];
    for (let i = process.argv.indexOf('--abil-table') + 1; i < process.argv.length && !process.argv[i].startsWith('--'); i++) files.push(process.argv[i]);
    const t = abilRows(files);
    showAbil(t);
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    printGates(judge({ ...data, abil: t }).filter((c) => c[0] === 'G9' || c[0] === 'G10'));
    if (has('save')) { fs.writeFileSync(FILE, JSON.stringify({ ...data, abil: laid(data.abil, t), abilPrint: laid(data.abilPrint, Object.fromEntries(Object.keys(t).map((k) => [k, { sim: SIM, cfg: printOf(k).cfg }]))) }, null, 1) + '\n'); console.log('썼다: ' + FILE); }
    process.exit(0);
  }
  if (has('print-now')) { for (const [t, x] of Object.entries(tiersNow())) console.log(`T${t} cfg ${x.cfg} rule ${x.rule}`); process.exit(0); }      // 지금의 규칙과 --set 의 지문 (재지 않는다)
  if (has('plan')) { plan(Number(arg('plan'))); process.exit(0); }
  const list = (name) => { const out = []; for (let i = process.argv.indexOf('--' + name) + 1; i && i < process.argv.length && !process.argv[i].startsWith('--'); i++) out.push(process.argv[i]); return out; };
  if (has('style-table')) {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8')), by = styleRows(list('style-table')), v = Object.values(by).map((x) => x[1]);
    console.log(Object.entries(by).map(([k, [n, w]]) => `${k} ${w}%(${n})`).join(' · ') + ` | 벌어진 폭 ${f2(Math.max(...v) - Math.min(...v))}%p (8 이하)`);
    if (has('save')) { fs.writeFileSync(FILE, JSON.stringify({ ...data, styles: by }, null, 1) + '\n'); console.log('썼다'); }
    process.exit(0);
  }
  if (has('star-table')) {
    const star = starRows(list('star-table'), list('off')), data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    console.log(`별을 켜고 ${star.on[0]}판 승 ${star.on[1]}% · 끄고 ${star.off[0]}판 승 ${star.off[1]}% (차 ${f2(Math.abs(star.on[1] - star.off[1]))}%p, 3 까지) · 별의 유효 슛은 동료의 ${star.shots}배 (1.5 부터)`);
    if (has('save')) { fs.writeFileSync(FILE, JSON.stringify({ ...data, star }, null, 1) + '\n'); console.log('썼다: ' + FILE); }
    process.exit(Math.abs(star.on[1] - star.off[1]) <= 3 && star.shots >= 1.5 ? 0 : 1);
  }
  if (has('cup-table')) {
    process.exit(printGates(cupTable(cupRows(list('cup-table')))) ? 1 : 0);
  }
  if (has('cup')) {
    const from = Number(arg('from', 0)), rows = await play({ role: arg('role', 'FW'), careers: Array.from({ length: Number(arg('careers', 8)) }, (_, i) => from + i), drive, tier: Number(arg('tier', 2)), spend, abil, cup: true });
    if (arg('out', null)) fs.writeFileSync(arg('out'), [{ t: 'h', sim: SIM, drive, abil, cup: 1, ...(DRAMA === null ? null : { drama: DRAMA }) }, ...rows].map((x) => JSON.stringify(x)).join('\n') + '\n');
    printGates(cupTable(rows));
    process.exit(0);
  }
  if (has('stamp')) await stamp();
  let rows;
  let simNow = arg('sim-print', null) || SIM;          // 이 기록이 돌아간 sim 의 지문. 기록 파일의 첫 줄에 적히고, 합칠 때는 거기 적힌 것을 쓴다
  if (has('merge')) {
    const files = list('merge');
    const old = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
    const from = [...new Set(old.filter((x) => x.t === 'h').map((x) => x.sim))];
    if (from.length > 1) { console.error(`서로 다른 sim 에서 잰 기록이 섞였다: ${from.join(', ')}`); process.exit(2); }
    if (from.length) [simNow] = from;
    if (old.some((x) => x.t === 'h' && (x.drama ?? null) !== DRAMA)) { console.error('--drama 가 다른 기록이다: 잴 때와 같은 값을 적어 준다'); process.exit(2); }
    if (old.some((x) => x.t === 'h' && (x.abil || 'none') !== 'none')) { console.error('기술을 들고 뛴 기록은 합치지 않는다: --abil-table 로 본다'); process.exit(2); }
    if (new Set([...old.filter((x) => x.t === 'h').map((x) => JSON.stringify(x.grow || null)), JSON.stringify(GROW.tag)]).size > 1) { console.error('--body · --build · --hand 가 다른 기록이다: 잴 때와 같은 갈래를 적어 준다'); process.exit(2); }
    rows = [];
    for (const tier of [0, 1, 2, 3, 4, 5, 6, 7, 8]) for (const role of ROLES) {
      const mine = old.filter((x) => x.t === 's' && x.role === role && x.start === tier);
      const tape = new Map(old.filter((x) => x.t === 'm' && x.role === role && x.start === tier).map((x) => [`${x.role}.${x.k}.${x.n}.${x.r}`, x.sum]));
      if (mine.length) rows.push(...await play({ role, careers: [...new Set(mine.map((x) => x.k))], seasons: Math.max(...mine.map((x) => x.n)), drive, tier, tape, spend }));
    }
  } else {
    const from = Number(arg('from', 0));
    rows = await play({ role: arg('role', 'FW'), careers: Array.from({ length: Number(arg('careers', 8)) }, (_, i) => from + i), seasons: Number(arg('seasons', 1)), drive, tier: Number(arg('tier', 0)), spend, abil });
    if (arg('out', null)) fs.writeFileSync(arg('out'), [{ t: 'h', sim: simNow, drive, abil, ...(FOE ? { foe: FOE } : null), ...(GROW.tag ? { grow: GROW.tag } : null), ...(DRAMA === null ? null : { drama: DRAMA }) }, ...rows].map((x) => JSON.stringify(x)).join('\n') + '\n');
  }
  const x = tally(rows);
  show(x);
  if (has('fit')) fit(rows);
  if (has('gate-now')) printGates(judge(x));
  if (has('save') && GROW.any) { console.error('시험판 11 의 갈래로 잰 값은 저장하지 않는다: measured.json 은 게임이 주는 그대로 잰 것이다'); process.exit(2); }
  if (has('save') && DRAMA !== null) { console.error('--drama 로 잰 값은 저장하지 않는다: measured.json 은 게임의 처음 값으로 잰 것이다'); process.exit(2); }
  if (has('save')) {
    const was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}, tiers = Object.fromEntries(Object.entries(x.tiers).map(([t, box]) => [t, { print: { ...printOf(t), sim: simNow }, ...box }]));
    fs.writeFileSync(FILE, JSON.stringify({ date: new Date().toISOString().slice(0, 10), drive, tiers: laid(was.tiers, tiers), ...(was.abil ? { abil: was.abil, abilPrint: was.abilPrint } : null), ...(was.star ? { star: was.star } : null), ...(was.styles ? { styles: was.styles } : null), ...(was.sides ? { sides: was.sides } : null) }, null, 1) + '\n');      // 잰 단계만 갈아 끼운다. 기술 묶음의 값은 --abil-table --save 만 고친다
    console.log('썼다: ' + FILE);
  }
  if (has('climb')) {
    const goal = Number(arg('goal', 0)), was = fs.existsSync(CLIMB_FILE) ? JSON.parse(fs.readFileSync(CLIMB_FILE, 'utf8')) : { tiers: {} };
    const now = Object.fromEntries(Object.entries(x.tiers).map(([t, box]) => [t, { ...(goal ? { goal } : null), n: box.n, half: box.half, goals: box.goals, roles: Object.fromEntries(Object.entries(box.roles).map(([r, y]) => [r, { me: y.me }])) }]));
    fs.writeFileSync(CLIMB_FILE, JSON.stringify({ note: CLIMB_NOTE, tiers: laid(was.tiers, now) }, null, 1) + '\n');
    console.log('썼다: ' + CLIMB_FILE);
  }
  if (CACHE) console.log(`창고: 꺼낸 경기 ${CACHE.hit}, 새로 뛴 경기 ${CACHE.miss}, 든 경기 ${CACHE.size}`);
}
