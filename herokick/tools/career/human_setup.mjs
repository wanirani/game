// tools/career/human_setup.mjs — '사람 대신' 이 도전 모드의 경기를 뛴다. 담당 tools.
//
//   node tools/simtest/humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --n 0.7 --seed 1 [--role FW] [--tier 0] [--model plain|weak] [--level -1|soft|0|1] [--spend no] [--set tiers.0.half=90,…] [--json a.json]
//
// 사람 대신은 진짜 입력 코드(core/input.js)로 방향키와 단추를 누른다: 12–18틱 늦게 보고, 8방향으로만 밀고, 게이지를 틀리게 뗀다. 우리 팀의 나머지 넷과 상대 다섯은 게임의 AI 다.
// real_sim.mjs 의 '내 팀도 AI' 는 승률과 포지션 균형을 재고, 이 파일은 사람이 손쓸 수 있는지를 잰다: 슛 · 골 · 내 선수가 공을 만지는 횟수.
// 한 커리어가 한 시즌을 이어서 뛴다(경험치와 포인트도 게임의 규칙대로). 시즌이 끝나면 다음 커리어로 간다. --n 1 이 60판이다.
// --spend no = 만들 때의 60점도, 레벨로 받은 포인트도 하나도 쓰지 않은 선수 (자라면 이기는지를 견줄 때).
// model weak = 처음 잡아 보는 사람이나 어린이의 대신: 늦게 보고(20–32틱) 게이지를 크게 틀리고 방향을 드물게 고친다. 두 모형 모두 가정이다. 사람을 재지는 않았다.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { CB } = await load('src/data/career/career_balance.js');
for (const kv of String(arg('set', '')).split(',').filter(Boolean)) {            // real_sim.mjs 의 --set 과 같다
  const [k, v] = kv.split('=');
  const keys = k.split('.');
  let o = CB;
  for (const x of keys.slice(0, -1)) o = o[x];
  o[keys[keys.length - 1]] = v === 'true' ? true : v === 'false' ? false : Number.isNaN(Number(v)) ? v : Number(v);
}
const [S, T, M, GR, SE, R] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'rng'].map((x) => load(`src/career/${x}.js`)));
const L = await load('src/data/career/leagues.js');
const sim = await load('src/sim/index.js');
const { newCounter, feed, countsAt } = await load('src/career/counter.js');
const { playSeason } = await import('./bot.mjs');

const PRESETS = { FW: ['striker', 'winger'], MF: ['passer', 'allround'], DF: ['stopper'], GK: ['keeper'] };
const role = arg('role', 'FW');
const tier = Number(arg('tier', 0));
const model = arg('model', 'plain');
const level = arg('level', '0') === 'soft' ? 'soft' : Number(arg('level', 0));
const spend = arg('spend', 'yes') !== 'no';
// --try thr|slide|barge|curl|far|one|block : 그 미션을 고른 사람처럼 그 동작을 일부러 자주 한다 (humanplay.mjs 의 HUMAN.try). AI 가 누르지 않는 단추의 미션은 이것으로 잰다
const TRY = arg('try', '');
export const HUMAN = { ...(model === 'weak' ? { reaction: [20, 32], gaugeSd: 8, steerEvery: [12, 20], headerSd: 14, promptSd: 11, through: [15, 55] } : {}), ...(TRY ? { try: TRY } : {}) };

let k = Number(arg('seed', 0)) * 100 - 1;
let s = null;
let ctx = null;
let cnt = null;                                   // 게임이 미션을 세는 것과 같은 코드
let c = null;

async function fresh() {
  k += 1;
  const d = S.presetDraft(PRESETS[role][k % PRESETS[role].length]);
  d.name = '가온'; d.nameEn = 'GAON';
  if (!spend) d.pts = d.pts.map(() => 0);
  const clubs = L.clubsOf('kr_l6');
  let x = T.joinClub(S.createCareer(d, `human.${role}.${k}`), clubs[k % clubs.length]).state;
  for (let g = 0; tier > x.club.tier && g < 12; g++) { x = await playSeason(x, 'good', R.hashRng('human-climb', role, k, g), { spend });
    const e = x.season.end, up = e.offers.filter((o) => o.tier <= tier && o.tier > x.club.tier).sort((a, b) => b.tier - a.tier)[0];        // 두 단계를 건너뛰는 제안이 잴 단계를 지나치지 않게 (real_sim.mjs 와 같다)
    x = T.acceptOffer(x, up && e.offers[e.pick].tier !== up.tier ? e.offers.indexOf(up) : e.offers[e.pick].tier > tier ? e.offers.findIndex((o) => o.tier <= tier) : e.pick).state;
  }
  return level ? M.setOption(x, level === 'soft' ? 'level' : 'difficulty', level) : x;      // 옛 판의 트리(--root)도 세 칸은 안다
}
const stock = [];
for (let i = 0; i < 40; i++) stock.push(await fresh());

export function config(half, autoSwitch) {
  if (!s || SE.seasonOver(s)) s = stock.shift();
  const ko = M.kickoff(s, { device: 'kb', autoSwitch, intro: false });
  s = ko.state; ctx = ko.intent.context.career;
  cnt = newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace });
  const g = () => ({ shots: 0, on: 0, goals: 0 });
  c = { me: { ctrl: 0, ball: 0, got: 0, kicks: 0, ...g() }, hand: g(), team: g(), opp: g(), ticks: 0, hold: 0, last: -1, dist: [] };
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

export function done(m) {
  const sum = { ...sim.summarize(m), mis: countsAt(cnt) };
  const lv = s.me.lv;
  const r = M.applySummary(s, sum, ctx);
  if (!r.ok) throw new Error('summary refused');
  s = r.state;
  if (spend && s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
  const e = SE.seasonOver(s) ? s.season.end : null;
  for (const n of r.report.notes) { const w = /career\.note\.(easier|harder)/.exec(n.key); if (w) c.adv = w[1]; }        // 난이도 조언 (시즌에 한 번씩)
  return { ...c, half: ctx.half, counts: sum.mis, score: sum.score, rec: sum.players[ctx.mySlot].rec, rate: r.report.rate, xp: r.report.xp.gain, coin: r.report.coin.total, sp: r.report.special ? [r.report.special.id, r.report.special.state, r.report.special.coin] : null, mis: r.report.mission.done, lv, end: e ? { rank: e.rank, rep: e.rep, up: e.offers.some((o) => o.tier > s.club.tier) } : null };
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
