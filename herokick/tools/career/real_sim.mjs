#!/usr/bin/env node
// tools/career/real_sim.mjs — 도전 모드의 시즌을 진짜 시뮬레이션으로 뛰고 G6 · G7 · G8 과 미션 달성률을 잰다 (CAREER_SPEC 15.4 · 15.5). 담당 tools.
//
//   재기    node tools/career/real_sim.mjs --role FW [--careers 8] [--from 0] [--seasons 1] [--tier 0] [--drive normal] [--spend no] [--set tiers.0.half=60,…] --out a.jsonl
//   모으기  node tools/career/real_sim.mjs --merge a.jsonl b.jsonl … [--save]        --save 는 tools/career/measured.json 에 쓴다.
//           경기를 다시 뛰지 않고, 적어 둔 경기 요약을 지금의 규칙과 숫자에 다시 넣어 센다: rate · rep · missions 를 고친 효과가 바로 보인다
//   맞추기  … --merge … --fit                                                         평점 바탕과 기여의 배수, 미션 횟수의 추천 값을 보인다
//   문      node tools/career/real_sim.mjs --gate [--file measured.json]              범위를 벗어났거나, 잰 뒤에 sim · 데이터가 바뀌었으면 실패(1)
//   다 하기 네 포지션을 따로 돌린다: HOOKUP.md 의 '다시 재기' 에 명령이 그대로 있다. 한 판에 0.5초쯤이다
//
// --drive 는 내 팀을 모는 AI 의 세기다. 사람을 재지는 못한다: 'normal' 을 "보통 실력인 사람" 의 대신으로 쓴다.
// --abil 은 내 선수가 무엇을 가지고 뛰는가다 (docs/SHOP_SPEC.md 10.4). 규칙이 정한 대로 상대 에이스도 함께 쓴다. AI 가 모는 경기라 동료가 빌려 쓰는 기술(abilHand)은 나오지 않는다.
//   none   기술도 필살기도 없이 (적지 않으면 이것. 동네 첫 시즌의 문 G6 · G7 · G8 과 미션은 이 값으로 본다)
//   gift   기술은 없고 첫 필살기(힘 62)만: 아무것도 사지 않은 사람이 레벨 5 부터 받는 것. 상대 에이스는 그대로다
//   light  기술 셋, 단계는 1 · 1 · 2          play  light 에 첫 필살기(힘 62)까지          full  기술 셋 모두 3단계와 다 키운 필살기
//   견주기  node tools/career/real_sim.mjs --abil-table a.jsonl … [--save]      단계마다 네 묶음을 나란히 놓고 G9 를 본다. --save 는 measured.json 의 abil 칸에만 쓴다
// --drama 0|1 은 골문 앞과 막판의 규칙(options.drama, docs/POLISH_SPEC.md 2.1)을 모두 끄거나 모두 켠다. 적지 않으면 게임이 도전 모드에 주는 처음 값이다. 기록의 첫 줄에 적히고, 서로 다른 기록은 합치지 않는다
// --spend no 는 포인트를 하나도 쓰지 않은 선수(만들 때의 60점까지)로 뛴다. 쓴 선수와의 승률 차이가 '크면 이긴다' 의 잣대다. --save 할 값에는 쓰지 않는다.
// 선수 정의를 싣는 S-1 이 없어도 돈다: 자리만 잡아 둔 영웅 열 명의 능력치를 이 과정 안에서 판마다 바꿔 끼운다(파일은 고치지 않는다).
// 규칙(kickoff · applySummary · spendAp · acceptOffer)은 게임과 같은 코드다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const has = (name) => process.argv.includes('--' + name);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(arg('root', path.join(HERE, '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const FILE = arg('file', path.join(HERE, 'measured.json'));
const ROLES = ['FW', 'MF', 'DF', 'GK'];

const DRAMA = arg('drama', null);                                               // null = 게임의 처음 값
if (![null, '0', '1'].includes(DRAMA)) { console.error('--drama 는 0 이나 1 이다'); process.exit(2); }

const { CB } = await load('src/data/career/career_balance.js');
const { BALANCE } = await load('src/data/balance.js');

// ── 무엇을 쟀는가: 이 파일들이 바뀌면 잰 값은 낡은 것이다 ─────────────────────

/** 경기를 정하는 파일들의 지문. sim 전체 · 경기 숫자 · 도전 모드의 숫자와 규칙 */
function printOf() {
  const h = crypto.createHash('sha1');
  const out = {};
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []));
  const sum = (files) => { const x = crypto.createHash('sha1'); for (const f of files) x.update(f).update(fs.readFileSync(path.join(ROOT, f))); return x.digest('hex').slice(0, 10); };
  // balance.js 는 파일이 아니라 값으로 잰다: 화면에만 쓰이는 값(카메라의 시점과 필살기 구도, 골 장면의 순서, 골 다시 보기)이 바뀌었다고 다시 잴 까닭은 없다. src/sim 과 src/career 는 이 넷을 읽지 않는다
  // abilities.js 는 BALANCE 밖의 표다: 기술이 맞는 거리를 바꾸면 기술 표(G9)를 다시 재야 하는데 지문이 몰랐다
  const { views, special, ...camera } = BALANCE.camera, { goalSeq, replay, ...feel } = BALANCE.feel || {};
  out.sim = crypto.createHash('sha1').update(sum([...walk('src/sim'), 'src/data/pitches.js', 'src/data/abilities.js'])).update(JSON.stringify({ ...BALANCE, camera, feel })).digest('hex').slice(0, 10);
  out.career = sum(['src/data/career/career_balance.js', 'src/data/career/missions.js', 'src/career/attrs.js', 'src/career/gen.js', 'src/career/match.js', 'src/career/rating.js', 'src/career/missions.js', 'src/career/counter.js', 'src/career/quest.js', 'src/data/career/specials.js']);
  h.update(out.sim).update(out.career);
  return { ...out, all: h.digest('hex').slice(0, 10) };
}

// ── 재기 ──────────────────────────────────────────────────────────────────────

const PRESETS = { FW: ['striker', 'winger'], MF: ['passer', 'allround'], DF: ['stopper'], GK: ['keeper'] };

for (const kv of String(arg('set', '')).split(',').filter(Boolean)) {            // 숫자를 바꿔 보며 고를 때: tiers.0.ai=normal
  const [k, v] = kv.split('=');
  const keys = k.split('.');
  let o = CB;
  for (const x of keys.slice(0, -1)) o = o[x];
  o[keys[keys.length - 1]] = v === 'true' ? true : v === 'false' ? false : Number.isNaN(Number(v)) ? v : Number(v);
}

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
  const f = path.join(HERE, 'mission_rates.json'), x = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { rows: {} }, out = [{}, {}, {}, {}];
  for (const [rows, at] of [[x.rows, 0], [x.pro ? x.pro.rows : {}, 2]]) for (const [key, v] of Object.entries(rows)) if (v.by !== 'ai') [0, 1].forEach((i) => { out[at + i][key] = v.rate[i]; });
  return out;
})();

const ABIL = ['none', 'gift', 'light', 'play', 'full'];
const CATS = ['drib', 'shot', 'play'];
/** 묶음에 맞게 경기의 선수들에게 기술과 필살기를 싣거나 뺀다. 커리어 k 마다 다른 기술 셋이라 열둘이 고루 나온다. 레벨이 모자란 동네에서도 든 것으로 친다 → 경기 설정 */
function armed(cfg, state, ctx, k, mode, AB, abilitiesOf) {
  const bare = (d) => { const { abil, abilHand, spPow, ...o } = d; return spPow ? { ...o, specials: Object.fromEntries(Object.entries(o.specials).map(([x, v]) => [x, x in spPow ? null : v])) } : o; };
  const home = cfg.home.lineup.map(bare), away = cfg.away.lineup.map(bare), me = ctx.mySlot, ace = ctx.ace - 5;
  if (mode === 'gift') { const s = structuredClone(state); s.me.lv = Math.max(6, s.me.lv); const sp = AB.spDef(s); if (sp) home[me] = { ...home[me], specials: { ...home[me].specials, ...sp.specials }, spPow: sp.spPow }; } else if (mode !== 'none') {
    const s = structuredClone(state), a = s.me.abil;
    s.me.lv = Math.max(6, s.me.lv);
    a.own = {};
    CATS.forEach((c, i) => { const l = abilitiesOf(c), id = l[(k + i * (1 + Math.floor(k / l.length))) % l.length].id; a.own[id] = [mode === 'full' ? 3 : (k + i) % 3 === 0 ? 2 : 1, 0]; a.wear[c] = id; });
    if (mode === 'full') for (const id of Object.values((AB.spDef(s) || { specials: {} }).specials)) s.me.sp.known[id.split('@')[0]] = 99;
    const mine = AB.abilDef(s), foe = AB.foeAbil(s, cfg.away.id, ace), put = (d, sp) => (sp ? { ...d, specials: { ...d.specials, ...sp.specials }, spPow: sp.spPow } : d);
    home[me] = { ...home[me], abil: mine.abil };
    foe.forEach((x, i) => { if (x) away[i] = { ...away[i], abil: x }; });
    if (mode !== 'light') { home[me] = put(home[me], AB.spDef(s)); away[ace] = put(away[ace], AB.foeSp(s, cfg.away.id, ace)); }
  }
  return { ...cfg, home: { ...cfg.home, lineup: home }, away: { ...cfg.away, lineup: away } };
}

/** 한 포지션의 커리어들을 뛴다. tape 가 있으면 경기를 다시 뛰지 않고 그 요약을 쓴다 */
async function play({ role, careers, seasons, drive, tier = 0, tape = null, spend = true, abil = 'none' }) {
  const data = await ready();
  const hooked = typeof data.whoOf === 'function';
  const sim = await load('src/sim/index.js');
  const { playSeason, force } = await import('./bot.mjs');
  const { goalOf } = await load('src/career/missions.js'), { MATCH_MISSIONS: LIST } = await load('src/data/career/missions.js');
  const [S, T, M, GR, SE, G, R] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'gen', 'rng'].map((x) => load(`src/career/${x}.js`)));
  const L = await load('src/data/career/leagues.js');
  const { newCounter, feed, countsAt, abAt, spAt } = await load('src/career/counter.js');
  const AB = await load('src/career/ability.js'), { abilitiesOf, abilityOf } = await load('src/data/abilities.js');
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
    const m = sim.createMatch(c);
    const n = newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace });      // 게임이 미션을 세는 것과 같은 코드
    let guard = 0;
    const g = { drib: 0, perfect: 0, sp: 0 };                                     // 내 선수의 드리블 기술 가운데 좋음 · 완벽, 필살기를 쓴 횟수
    while (m.phase !== 'ended' && guard++ < 400000) {
      sim.step(m, []); feed(n, m);
      if (abil !== 'none') for (const e of m.events) if (e.type === 'ability' && e.stage === 'end' && e.ok && e.by === ctx.mySlot && abilityOf(e.id).cat === 'drib') { g.drib++; if (e.grade === 'perfect') g.perfect++; }
    }
    const sum = sim.summarize(m);
    if (abil !== 'none') { g.sp = spAt(n); g.ab = abAt(n); }
    return { ...sum, mis: countsAt(n), ...(abil === 'none' ? null : { tr: g }) };
  }

  for (const k of careers) {
    const d = S.presetDraft(PRESETS[role][k % PRESETS[role].length]);
    d.name = '가온'; d.nameEn = 'GAON';
    if (!spend) d.pts = d.pts.map(() => 0);
    let s = T.joinClub(S.createCareer(d, `real.${role}.${k}`), clubs[k % clubs.length]).state;
    for (let g = 0; tier > s.club.tier && g < 12; g++) {                       // 위 단계를 잴 때: 거기까지는 결과 모델 봇이 올려 준다
      s = await playSeason(s, 'good', R.hashRng('real-climb', role, k, g), { spend });
      const e = s.season.end, up = e.offers.filter((o) => o.tier <= tier && o.tier > s.club.tier).sort((a, b) => b.tier - a.tier)[0];      // 두 단계를 건너뛰는 제안이 잴 단계를 지나치지 않게
      s = T.acceptOffer(s, up && e.offers[e.pick].tier !== up.tier ? e.offers.indexOf(up) : e.offers[e.pick].tier > tier ? e.offers.findIndex((o) => o.tier <= tier) : e.pick).state;
    }
    if (s.club.tier !== tier) throw new Error(`${role}.${k}: ${tier}단계에 닿지 못했다`);
    for (let n = 1; n <= seasons; n++) {
      while (!SE.seasonOver(s)) {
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
          rec, sum: { score: sum.score, teams: sum.teams.map((t) => ({ shots: t.shots, onTarget: t.onTarget })), players: sum.players.map((p) => ({ id: p.id, team: p.team, rec: p.rec })), goals: sum.goals, mis: sum.mis }, ...(sum.tr ? { tr: sum.tr } : null),
          mis: r.report.mission.done, rate: r.report.rate, contrib: r.report.contrib, xp: r.report.xp.gain, pop: P.gain / (TT.g * (P.from >= TT.pcap ? CB.pop.over : 1)), coin: r.report.coin.total, sp: r.report.special ? [r.report.special.id, r.report.special.state, r.report.special.coin] : null, lv: r.state.me.lv, myovr: Math.round(G.myDef(r.state).ovr),
        });
        s = r.state;
        if (spend && s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
      }
      const e = s.season.end;
      out.push({ t: 's', role, k, n, start: tier, tier: s.club.tier, res: s.season.results, rank: e.rank, rep: e.rep, need: T.repNeed(s), pop: s.me.pop, popNeed: (CB.tiers[s.club.tier + 1] || {}).pneed, up: e.offers.some((o) => o.tier > s.club.tier), lv: s.me.lv, coin: s.wallet.coin });
      if (n < seasons) s = T.acceptOffer(s, e.pick).state;
    }
  }
  return out;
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
    const T = { ...box(here), roles: {} };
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
        rep: f2(mean(s1.map((x) => x.rep))), up: [s1.filter((x) => x.up).length, s1.length], rank: f2(mean(s1.map((x) => x.rank))), lv: f2(mean(s1.map((x) => x.lv))),
      };
    }
  }
  return res;
}

function show(x) {
  for (const [t, b] of Object.entries(x.tiers)) {
    console.log(`T${t} ${b.n}판 ${b.half}초: 승 ${b.win} 무 ${b.draw} 패 ${b.loss}% | 골 ${b.goals.join(' 대 ')} | 슛 ${b.shots.join(' 대 ')}, 유효 ${b.onTarget}% | 0 대 0 ${b.zero}%, 골 차 ${b.absDiff}`);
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
    if (h.sim !== printOf().sim) throw new Error(`${f}: 지금의 sim 에서 잰 기록이 아니다`);
    if ((h.drama ?? null) !== DRAMA) throw new Error(`${f}: --drama ${h.drama ?? '없이'} 로 잰 기록이다`);
    for (const m of rows.filter((x) => x.t === 'm')) ((out[m.start] = out[m.start] || {})[h.abil || 'none'] = out[m.start][h.abil || 'none'] || []).push(m);
  }
  const res = {};
  for (const [t, by] of Object.entries(out)) {
    res[t] = {};
    for (const a of ABIL.filter((x) => by[x])) {
      const l = by[a], dif = l.map((m) => m.s[0] - m.s[1]), k = 60 / l[0].half, tr = l.filter((m) => m.tr);
      res[t][a] = { n: l.length, win: pct(dif.filter((x) => x > 0).length, l.length), draw: pct(dif.filter((x) => !x).length, l.length), goals: [f2(mean(l.map((m) => m.s[0])) * k), f2(mean(l.map((m) => m.s[1])) * k)], ...(tr.length ? { drib: f2(mean(tr.map((m) => m.tr.drib))), perfect: pct(tr.reduce((q, m) => q + m.tr.perfect, 0), tr.reduce((q, m) => q + m.tr.drib, 0)), sp: f2(mean(tr.map((m) => m.tr.sp))) } : null) };
    }
  }
  return res;
}
function showAbil(x) { for (const [t, by] of Object.entries(x)) for (const [a, b] of Object.entries(by)) console.log(`T${t} ${a.padEnd(5)} ${b.n}판: 승 ${b.win} 무 ${b.draw}% | 골 ${b.goals.join(' 대 ')}${b.drib === undefined ? '' : ` | 경기마다 드리블 기술 ${b.drib}번 성공 (완벽 ${b.perfect}%), 필살기 ${b.sp}번`}`); }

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
    for (const [k, name] of [['rep', '시즌 평판'], ['pop', '인기도'], ['xp', '경험치']]) {
      const v = spread(R.map((r) => box.roles[r][k]));
      add('G8', v <= LIMITS.spread, `T${t} 포지션 사이의 ${name} 차 ${Math.round(100 * v)}% (${100 * LIMITS.spread}% 이하): ${R.map((r) => `${r} ${box.roles[r][k]}`).join(', ')}`);
    }
    for (const r of R) for (const [id, v] of Object.entries(box.roles[r].missions)) {
      const [lo, top] = LIMITS.mission[levelOf(id, r) - 1], hi = +t === 3 && levelOf(id, r) === 3 ? 50 : top;      // 핫케이크 리그는 늘 반 90초: '도전' 만 50% 까지 (mission_sim.mjs 의 inPro 와 같은 문)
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
  return out;
}

/** measured.json 을 읽어 문을 통과하는지. want = 볼 문의 이름들 → { list: [[문, 통과, 말]], data } */
export function gates(want = null, file = FILE) {
  if (!fs.existsSync(file)) return { list: [['잰 값', false, '잰 값이 없다: ' + file]], data: null };
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const now = printOf();
  const old = [];
  if (data.print.sim !== now.sim) old.push('sim');
  if (data.print.career !== now.career) old.push('도전 모드의 숫자나 규칙');
  const list = judge(data).filter((c) => !want || want.includes(c[0]));
  list.unshift(['잰 값', !old.length, old.length ? `${data.date} 에 잰 뒤로 바뀐 것이 있어 다시 재야 한다: ${old.join(', ')} (HOOKUP.md '다시 재기')` : `${data.date} 에 진짜 시뮬레이션으로 쟀고 그 뒤로 sim 과 숫자가 그대로다 (${now.all})`]);
  return { list, data };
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
  if (!ABIL.includes(abil)) { console.error(`--abil 은 ${ABIL.join(' · ')} 가운데 하나다`); process.exit(2); }
  if (has('abil-table')) {
    const files = [];
    for (let i = process.argv.indexOf('--abil-table') + 1; i < process.argv.length && !process.argv[i].startsWith('--'); i++) files.push(process.argv[i]);
    const t = abilRows(files);
    showAbil(t);
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    printGates(judge({ ...data, abil: t }).filter((c) => c[0] === 'G9'));
    if (has('save')) { fs.writeFileSync(FILE, JSON.stringify({ ...data, abil: t }, null, 1) + '\n'); console.log('썼다: ' + FILE); }
    process.exit(0);
  }
  let rows;
  let simPrint = arg('sim-print', null) || printOf().sim;          // 이 기록이 돌아간 sim 의 지문. 기록 파일의 첫 줄에 적히고, 합칠 때는 거기 적힌 것을 쓴다
  if (has('merge')) {
    const files = [];
    for (let i = process.argv.indexOf('--merge') + 1; i < process.argv.length && !process.argv[i].startsWith('--'); i++) files.push(process.argv[i]);
    const old = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
    const from = [...new Set(old.filter((x) => x.t === 'h').map((x) => x.sim))];
    if (from.length > 1) { console.error(`서로 다른 sim 에서 잰 기록이 섞였다: ${from.join(', ')}`); process.exit(2); }
    if (from.length) [simPrint] = from;
    if (old.some((x) => x.t === 'h' && (x.drama ?? null) !== DRAMA)) { console.error('--drama 가 다른 기록이다: 잴 때와 같은 값을 적어 준다'); process.exit(2); }
    if (old.some((x) => x.t === 'h' && (x.abil || 'none') !== 'none')) { console.error('기술을 들고 뛴 기록은 합치지 않는다: --abil-table 로 본다'); process.exit(2); }
    rows = [];
    for (const tier of [0, 1, 2, 3, 4, 5, 6, 7, 8]) for (const role of ROLES) {
      const mine = old.filter((x) => x.t === 's' && x.role === role && x.start === tier);
      const tape = new Map(old.filter((x) => x.t === 'm' && x.role === role && x.start === tier).map((x) => [`${x.role}.${x.k}.${x.n}.${x.r}`, x.sum]));
      if (mine.length) rows.push(...await play({ role, careers: [...new Set(mine.map((x) => x.k))], seasons: Math.max(...mine.map((x) => x.n)), drive, tier, tape, spend }));
    }
  } else {
    const from = Number(arg('from', 0));
    rows = await play({ role: arg('role', 'FW'), careers: Array.from({ length: Number(arg('careers', 8)) }, (_, i) => from + i), seasons: Number(arg('seasons', 1)), drive, tier: Number(arg('tier', 0)), spend, abil });
    if (arg('out', null)) fs.writeFileSync(arg('out'), [{ t: 'h', sim: simPrint, drive, abil, ...(DRAMA === null ? null : { drama: DRAMA }) }, ...rows].map((x) => JSON.stringify(x)).join('\n') + '\n');
  }
  const x = tally(rows);
  show(x);
  if (has('fit')) fit(rows);
  if (has('gate-now')) printGates(judge(x));
  if (has('save') && DRAMA !== null) { console.error('--drama 로 잰 값은 저장하지 않는다: measured.json 은 게임의 처음 값으로 잰 것이다'); process.exit(2); }
  if (has('save')) {
    const was = fs.existsSync(FILE) && JSON.parse(fs.readFileSync(FILE, 'utf8')).abil;      // 기술 묶음의 값은 --abil-table --save 만 고친다
    fs.writeFileSync(FILE, JSON.stringify({ date: new Date().toISOString().slice(0, 10), print: { sim: simPrint, career: printOf().career }, drive, ...x, ...(was ? { abil: was } : null) }, null, 1) + '\n');
    console.log('썼다: ' + FILE);
  }
}
