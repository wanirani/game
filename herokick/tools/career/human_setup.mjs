// tools/career/human_setup.mjs — '사람 대신' 이 도전 모드의 경기를 뛴다. 담당 tools.
//
//   node tools/simtest/humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --n 0.7 --seed 1 [--role FW] [--tier 0] [--model plain|weak] [--level -1|soft|0|1] [--spend no] [--set tiers.0.half=90,…] [--json a.json]
//   컵: … --cup 을 더한다 (--n 은 세 판이 한 커리어: --n 1.9 = 114판). 표는 real_sim.mjs --cup-table
//
// 사람 대신은 진짜 입력 코드(core/input.js)로 방향키와 단추를 누른다: 12–18틱 늦게 보고, 8방향으로만 밀고, 게이지를 틀리게 뗀다. 우리 팀의 나머지 넷과 상대 다섯은 게임의 AI 다.
// real_sim.mjs 의 '내 팀도 AI' 는 승률과 포지션 균형을 재고, 이 파일은 사람이 손쓸 수 있는지를 잰다: 슛 · 골 · 내 선수가 공을 만지는 횟수.
// 한 커리어가 한 시즌을 이어서 뛴다(경험치와 포인트도 게임의 규칙대로). 시즌이 끝나면 다음 커리어로 간다. --n 1 이 60판이다.
// --spend no = 만들 때의 60점도, 레벨로 받은 포인트도 하나도 쓰지 않은 선수 (자라면 이기는지를 견줄 때).
// --body fresh|carried|none, --hand gold, --set BB.gain=0.8, --abil two|three : 시험판 11 의 갈래 (grown.mjs 의 머리글). --role GK 는 SHIP.gk 가 켜진 판에서 사람 대신이 골키퍼를 직접 몬다 (tools/simtest/gk_hand.mjs 의 손)
// model weak = 처음 잡아 보는 사람이나 어린이의 대신: 늦게 보고(20–32틱) 게이지를 크게 틀리고 방향을 드물게 고친다. 두 모형 모두 가정이다. 사람을 재지는 않았다.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setNumbers } from './match_cache.mjs';
import { branches, prepare, growth } from './grown.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const GROW = branches(arg);
await setNumbers(load, [arg('set', ''), prepare(GROW, ROOT)].filter(Boolean).join(','));            // real_sim.mjs 의 --set 과 같다
const G11 = await growth(load, GROW);
const [S, T, M, GR, SE, R, CU] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'rng', 'cup'].map((x) => load(`src/career/${x}.js`)));
const L = await load('src/data/career/leagues.js');
const sim = await load('src/sim/index.js');
const { newCounter, feed, countsAt } = await load('src/career/counter.js');
const { abilitiesOf } = await load('src/data/abilities.js');
const { playSeason, cupDays } = await import('./bot.mjs');

const PRESETS = { FW: ['striker', 'winger'], MF: ['passer', 'allround'], DF: ['stopper'], GK: ['keeper'] };
const role = arg('role', 'FW');
const tier = Number(arg('tier', 0));
const model = arg('model', 'plain');
const level = arg('level', '0') === 'soft' ? 'soft' : Number(arg('level', 0));
if (![-1, 0, 1, 'soft'].includes(level)) { console.error('--level 은 -1, soft, 0, 1 가운데 하나다: ' + arg('level')); process.exit(2); }      // easy 라고 적으면 조용히 보통으로 뛰었다
const spend = arg('spend', 'yes') !== 'no';
// --try thr|slide|barge|curl|far|one|block : 그 미션을 고른 사람처럼 그 동작을 일부러 자주 한다 (humanplay.mjs 의 HUMAN.try). AI 가 누르지 않는 단추의 미션은 이것으로 잰다
const TRY = arg('try', '');
// --kit light|play|full : 기술을 고른 선수. 게임의 규칙(ability.js)이 내 것과 상대의 것을 함께 싣는다. 커리어마다 다른 기술 셋이고 full 은 모두 3단계다 (real_sim.mjs 의 --abil 과 같다)
const KIT = arg('kit', '');
// --foe-style press|counter|… : 그 색깔의 구단만 만난다 (문 K7). 시즌을 이어 가지 않고 한 커리어가 그 구단들과 여섯 판. --go wide|mid|far|near|quick|slow|hug|hang : 풀어 가는 길
const FOE = arg('foe-style', ''), GO = arg('go', '');
export const HUMAN = { ...(model === 'weak' ? { reaction: [20, 32], gaugeSd: 8, steerEvery: [12, 20], headerSd: 14, promptSd: 11, through: [15, 55] } : {}), ...(TRY ? { try: TRY } : {}), ...(KIT ? { try: 'ability', kit: true } : {}), ...(GO ? { go: GO } : {}) };

let k = Number(arg('seed', 0)) * 100 - 1;
let s = null;
let ctx = null;
let cnt = null;                                   // 게임이 미션을 세는 것과 같은 코드
let c = null;
let meet = null;                                  // 컵케이크부터: 누구를 만났나

async function fresh() {
  k += 1;
  const d = S.presetDraft(PRESETS[role][k % PRESETS[role].length]);
  G11.draft(d); d.name = '가온'; d.nameEn = 'GAON';
  if (!spend) d.pts = d.pts.map(() => 0);
  const clubs = L.clubsOf('kr_l6');
  let x = T.joinClub(S.createCareer(d, `human.${role}.${k}`), clubs[k % clubs.length]).state;
  for (let g = 0; tier > x.club.tier && g < Math.max(12, 4 * tier); g++) { x = await playSeason(x, 'good', R.hashRng('human-climb', role, k, g), { spend: spend && (G11.spend || true), goal: tier });        // 컵케이크 위로 오를 때만 얼린 값을 쓴다 (climb_base.json 의 goal)
    const e = x.season.end, up = e.offers.filter((o) => o.tier <= tier && o.tier > x.club.tier).sort((a, b) => b.tier - a.tier)[0];        // 두 단계를 건너뛰는 제안이 잴 단계를 지나치지 않게 (real_sim.mjs 와 같다)
    x = T.acceptOffer(x, up && e.offers[e.pick].tier !== up.tier ? e.offers.indexOf(up) : e.offers[e.pick].tier > tier ? e.offers.findIndex((o) => o.tier <= tier) : e.pick).state;
  }
  x = G11.entered(x);
  if (KIT) {
    const a = x.me.abil;
    x.me.lv = Math.max(6, x.me.lv); a.own = {};
    ['drib', 'shot', 'play'].forEach((c, i) => { const l = abilitiesOf(c), id = l[(k + i * (1 + Math.floor(k / l.length))) % l.length].id; a.own[id] = [KIT === 'full' ? 3 : (k + i) % 3 === 0 ? 2 : 1, 0]; a.wear[c] = id; });
  }
  return level ? M.setOption(x, level === 'soft' ? 'level' : 'difficulty', level) : x;      // 옛 판의 트리(--root)도 세 칸은 안다
}
// --cup: 리그 대신 골이야컵을 뛴다 (docs/TOP_SPEC.md 3장). 한 커리어가 8강 · 4강 · 결승을 한 판씩, 진 뒤에도 뛴다. 리그의 경기는 결과 모델 봇이 지나간다. 기록은 real_sim.mjs --cup-table 이 읽는다
const CUP = process.argv.includes('--cup'), stock = [], days = [];
let day = null;
if (CUP) for (let i = 0; i < Math.ceil(Math.max(4, Math.round(60 * Number(arg('n', 1)))) / 3); i++) days.push(...(await cupDays(await fresh(), 'normal', R.hashRng('human-cup', role, k), { goal: tier, opts: { device: 'kb', autoSwitch: true, intro: false } })).map((x) => ({ ...x, k })));
else for (let i = 0; i < (FOE ? Math.ceil(10 * Number(arg('n', 1))) + 12 : 40); i++) stock.push(await fresh());

const blank = () => { const g = () => ({ shots: 0, on: 0, goals: 0 }); return { me: { ctrl: 0, ball: 0, got: 0, kicks: 0, ...g() }, hand: g(), team: g(), opp: g(), ticks: 0, hold: 0, last: -1, dist: [] }; };

/** 그 색깔의 구단과 만나는 날만 골라 한 커리어에서 여섯 판: 라운드를 옮기고 씨앗만 바꾼다. 결과는 저장에 적용하지 않는다. 컵은 쉰다: 컵의 날이 된 라운드에서 미리 보기는 컵의 상대를 말한다 */
let foeAt = 0;
const foeDays = [];
function foeDay(autoSwitch) {
  while (!foeDays.length) {
    const b = stock.shift(), n = SE.roundCount(b), hit = [];
    for (let r = 0; r < n; r++) { let x = structuredClone(b); x.season.round = r; x = CU.restCup(x).state; const p = M.preview(x); if (p && p.foeStyle === FOE) hit.push(x); }
    if (hit.length) for (let i = 0; i < 6; i++) foeDays.push([hit[i % hit.length], i]);
  }
  const [x, i] = foeDays.shift();
  s = structuredClone(x); s.season.tries = 100 + i; foeAt += 1;
  const ko = M.kickoff(s, { device: 'kb', autoSwitch, intro: false });
  s = ko.state; ctx = ko.intent.context.career; cnt = newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace }); c = blank();
  return ko.intent.config;
}

export function config(half, autoSwitch) {
  if (CUP) {
    day = days.shift(); ctx = day.intent.context.career; cnt = newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace }); c = blank();
    return { ...day.intent.config, options: { ...day.intent.config.options, autoSwitch } };
  }
  if (FOE) return foeDay(autoSwitch);
  if (!s || SE.seasonOver(s)) s = stock.shift();
  if (GROW.hand) { const cup = CU.dayOf(s); s = G11.day(cup && cup.kind === 'cup' ? G11.cupDay(s) : s); }
  s = CU.restCup(s).state;                                        // 재는 것은 리그의 경기다 (컵은 --cup)
  const ko = M.kickoff(s, { device: 'kb', autoSwitch, intro: false });
  s = ko.state; ctx = ko.intent.context.career; meet = tier > 3 ? { opp: ko.intent.config.away.id, style: ko.intent.config.options.foeStyle || null, mix: ko.intent.config.options.aiMix || null } : null;
  cnt = newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace });
  c = blank();
  if (GROW.sp) { const h = ko.intent.config.home, i = ctx.mySlot, sp = G11.armSp(s, GROW.sp, k), d = h.lineup[i]; return { ...ko.intent.config, home: { ...h, lineup: h.lineup.map((x, j) => (j === i ? { ...d, specials: { ...d.specials, ...sp.specials }, spPow: { ...d.spPow, ...sp.spPow }, ...(sp.kiMul ? { kiMul: sp.kiMul } : null) } : x)) } }; }
  return ko.intent.config;
}

export function watch(m, evs) {
  feed(cnt, m);
  const my = ctx.mySlot;
  const T0 = m.teams[0];
  for (const e of evs) {
    if (e.type === 'shot') {
      const boxes = e.team === 1 ? [c.opp] : [c.team, ...(e.by === my ? [c.me] : []), ...(e.by === T0.ctrl ? [c.hand] : [])];
      for (const b of boxes) { b.shots += 1; b.on += e.onTarget ? 1 : 0; }
      c.last = e.by === T0.ctrl ? e.by : -1;
      if (e.by === my) c.dist.push(Math.round(e.dist * 10) / 10);
    } else if (e.type === 'goal') {
      const boxes = e.team === 1 ? [c.opp] : [c.team, ...(!e.own && e.scorer === my ? [c.me] : []), ...(!e.own && e.scorer === c.last ? [c.hand] : [])];
      for (const b of boxes) b.goals += 1;
    } else if (e.type === 'possession' && e.player === my && e.how !== 'kickoff') c.me.got += 1;
    else if (e.type === 'kick' && e.by === my) c.me.kicks += 1;
  }
  if (m.phase !== 'play') return;
  c.ticks += 1;
  if (T0.ctrl === my) c.me.ctrl += 1;
  if (m.players[my].hasBall) c.me.ball += 1;
  if (T0.ctrl >= 0 && m.players[T0.ctrl].hasBall) c.hold += 1;
}

/** 컵의 한 판 → real_sim.mjs 의 --cup 과 같은 줄. 사람 대신의 고리는 200초의 골든골보다 짧아서, 남은 것은 손을 뗀 채로 끝까지 간다 */
function doneCup(m) {
  while (m.phase !== 'ended') { sim.step(m, []); feed(cnt, m); }
  const x = sim.summarize(m), r2 = (v) => Math.round(v * 100) / 100, { stage, opp, lid, boost, ours, foe, up, intent } = day;
  const cup = { t: 'c', role, k: day.k, tier, drive: model, abil: 'gift', stage, opp, ft: L.getLeague(lid).tier, boost: r2(boost), ours: r2(ours), foe: r2(foe), up, half: ctx.half, mix: intent.config.options.aiMix || null, s: x.score, win: x.winner === 0, gold: x.golden, judged: x.judged, gt: x.golden ? m.golden.ticks : 0, mis: countsAt(cnt), rec: x.players[ctx.mySlot].rec };
  return { ...c, half: ctx.half, counts: cup.mis, score: x.score, rec: cup.rec, rate: 0, xp: 0, coin: 0, sp: null, mis: false, lv: 0, end: null, cup };
}

export function done(m) {
  if (CUP) return doneCup(m);
  const sum = { ...sim.summarize(m), mis: countsAt(cnt) };
  if (FOE) return { ...c, half: ctx.half, counts: sum.mis, score: sum.score, rec: sum.players[ctx.mySlot].rec, rate: 0, xp: 0, coin: 0, sp: null, mis: false, lv: s.me.lv, end: null, foe: FOE, go: GO };
  const lv = s.me.lv;
  const r = M.applySummary(s, sum, ctx);
  if (!r.ok) throw new Error('summary refused');
  s = r.state;
  if (spend && s.me.ap > 0) s = G11.spend ? G11.spend(s) : GR.spendAp(s, GR.recommendAp(s)).state;
  const e = SE.seasonOver(s) ? s.season.end : null;
  for (const n of r.report.notes) { const w = /career\.note\.(easier|harder)/.exec(n.key); if (w) c.adv = w[1]; }        // 난이도 조언 (시즌에 한 번씩)
  return { ...c, half: ctx.half, counts: sum.mis, score: sum.score, rec: sum.players[ctx.mySlot].rec, rate: r.report.rate, xp: r.report.xp.gain, coin: r.report.coin.total, sp: r.report.special ? [r.report.special.id, r.report.special.state, r.report.special.coin] : null, mis: r.report.mission.done, lv, end: e ? { rank: e.rank, rep: e.rep, up: e.offers.some((o) => o.tier > s.club.tier) } : null, ...meet };
}

/** 판들의 셈 → 줄 넷. 비율의 뒤 숫자는 95% 폭 */
export function report(list) {
  const n = list.length;
  const mean = (f) => list.reduce((a, x) => a + f(x), 0) / n;
  const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
  const pct = (f) => { const p = mean((x) => (f(x) ? 1 : 0)); return `${(100 * p).toFixed(1)}±${(196 * Math.sqrt((p * (1 - p)) / n)).toFixed(0)}%`; };
  const d = (x) => x.score[0] - x.score[1];
  console.log(`\n  도전 모드 T${tier} ${role} (${model}${level ? `, 난이도 ${level}` : ''}${spend ? '' : ', 포인트 안 씀'}) ${n}판: 승 ${pct((x) => d(x) > 0)} 무 ${pct((x) => d(x) === 0)} 패 ${pct((x) => d(x) < 0)} | 골 ${f2(mean((x) => x.score[0]))} 대 ${f2(mean((x) => x.score[1]))}, 골 차 ${f2(mean((x) => Math.abs(d(x))))}, 0 대 0 ${pct((x) => !x.score[0] && !x.score[1])}, 석 점 넘게 짐 ${pct((x) => d(x) < -3)}`);
  console.log(`  슛 ${f2(mean((x) => x.team.shots))} (유효 ${f2(mean((x) => x.team.on))}) 대 ${f2(mean((x) => x.opp.shots))} (유효 ${f2(mean((x) => x.opp.on))}) · 사람이 직접 찬 슛 ${f2(mean((x) => x.hand.shots))}, 골 ${f2(mean((x) => x.hand.goals))}`);
  console.log(`  내 선수: 공을 잡음 ${f2(mean((x) => x.me.got))}번, 참 ${f2(mean((x) => x.me.kicks))}번, 공을 가진 시간 ${f2(mean((x) => x.me.ball / 60))}초, 내가 조종한 시간 ${f2(mean((x) => (100 * x.me.ctrl) / x.ticks))}% · 슛 ${f2(mean((x) => x.me.shots))} 골 ${f2(mean((x) => x.me.goals))} 도움 ${f2(mean((x) => x.rec.assists))} · 한 번도 못 만진 판 ${pct((x) => !x.me.got)}`);
  const ends = list.filter((x) => x.end).map((x) => x.end);
  console.log(`  평점 ${f2(mean((x) => x.rate))} 경험치 ${f2(mean((x) => x.xp))} 미션 ${pct((x) => x.mis)} 코인 ${f2(mean((x) => x.coin))}${ends.length ? ` · 시즌 ${ends.length}번: 순위 ${f2(ends.reduce((a, e) => a + e.rank, 0) / ends.length)}, 평판 ${f2(ends.reduce((a, e) => a + e.rep, 0) / ends.length)}, 윗단계 제안 ${ends.filter((e) => e.up).length}/${ends.length}` : ''} · 난이도 조언: 낮추기 ${list.filter((x) => x.adv === 'easier').length}번, 올리기 ${list.filter((x) => x.adv === 'harder').length}번`);
}
