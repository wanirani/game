#!/usr/bin/env node
// tools/career/career_bot.mjs — 결과 모델 봇이 규칙 모듈로 커리어를 끝까지 돌린다 (CAREER_SPEC G7 · CA1 수용 ⑤).
//   node tools/career/career_bot.mjs [--careers 50] [--seasons 6] [--skill normal] [--model]
// 권역 리그에 오르기까지의 시즌 수, 두 단계의 살림, 막다른 길이 없는지. 경기는 bot.mjs 의 결과 모델이다(잰 단계는 measured.json 의 골과 기록으로 뽑는다).
// 끝에 G6 · G7 을 진짜 시뮬레이션에서 잰 값(real_sim.mjs → measured.json)에 댄다: 범위 밖이거나 잰 뒤에 sim 이 바뀌었으면 실패(1)한다. --model 은 이 문을 빼고 규칙만 본다.
import { load, playSeason } from './bot.mjs';
import { gates, printGates } from './real_sim.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const N = Number(arg('careers', 50));
const MAX = Number(arg('seasons', 6));
const only = arg('skill', null);
const [S, T, SE, R, L, D] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/career/season.js', 'src/career/rng.js', 'src/data/career/leagues.js', 'src/data/index.js'].map(load));
await D.loadData();
const IDS = ['striker', 'passer', 'stopper', 'keeper', 'winger', 'allround'];
const clubs = L.clubsOf('kr_l6');
const f1 = (x) => Math.round(x * 10) / 10;
const f2 = (x) => Math.round(x * 100) / 100;
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

async function run(skill) {
  const t0 = { m: 0, w: 0, d: 0, gd: 0, abs: 0, big: 0 };
  const s1 = [];
  const reach = [];
  let stuck = 0;
  const ranks = [];
  const t1 = { m: 0, w: 0, d: 0, gd: 0, abs: 0, big: 0 };
  const s2 = [];
  for (let k = 0; k < N; k++) {
    const d = S.presetDraft(IDS[k % IDS.length]);
    d.name = '가온'; d.nameEn = 'GAON';
    let s = T.joinClub(S.createCareer(d, `career-bot-${k}`), clubs[k % 8]).state;
    const r = R.hashRng('career-bot', skill, k);
    let up = 0;
    let c1 = 0;
    for (let n = 1; n <= MAX; n++) {
      const tier = s.club.tier;
      const box = n === 1 ? t0 : tier === 1 && !s2[k] ? t1 : null;
      s = await playSeason(s, skill, r, { each: (rep) => {
        if (!box) return;
        const g = rep.score[0] - rep.score[1];
        box.m += 1; box.w += g > 0 ? 1 : 0; box.d += g === 0 ? 1 : 0; box.gd += g; box.abs += Math.abs(g); box.big += Math.abs(g) >= 4 ? 1 : 0;
      } });
      const e = s.season.end;
      if (n === 1) { s1.push({ lv: s.me.lv, coin: s.wallet.coin, pop: s.me.pop, rep: e.rep }); ranks.push(e.rank); }
      if (box === t1) { s2[k] = { lv: s.me.lv, coin: s.wallet.coin, pop: s.me.pop, rep: e.rep }; if (n === 2) c1 = 1; }
      if (!e.offers.length || !e.offers[e.pick]) stuck += 1;
      s = T.acceptOffer(s, e.pick).state;
      if (!up && s.club.tier >= 1) up = n;
    }
    reach.push(up || MAX + 1);
  }
  const sorted = reach.slice().sort((a, b) => a - b);
  const line = (b) => `win ${f1((100 * b.w) / b.m)}% draw ${f1((100 * b.d) / b.m)}% | goal difference mean ${f2(b.gd / b.m)}, absolute ${f2(b.abs / b.m)}, 4+ goals ${f1((100 * b.big) / b.m)}% (${b.m} matches)`;
  const s2x = s2.filter(Boolean);
  console.log(`== ${skill}, ${N} careers x ${MAX} seasons`);
  console.log(`T0 first season: ${line(t0)}`);
  console.log(`   final rank mean ${f1(mean(ranks))}, title ${Math.round((100 * ranks.filter((x) => x === 1).length) / N)}% | level ${f1(mean(s1.map((x) => x.lv)))}, coins ${Math.round(mean(s1.map((x) => x.coin)))}, popularity ${f1(mean(s1.map((x) => x.pop)))}, reputation ${f1(mean(s1.map((x) => x.rep)))}`);
  if (t1.m) console.log(`T1 first season: ${line(t1)}\n   level ${f1(mean(s2x.map((x) => x.lv)))}, coins ${Math.round(mean(s2x.map((x) => x.coin)))}, popularity ${f1(mean(s2x.map((x) => x.pop)))}`);
  console.log(`   moving up after season: 1 = ${Math.round((100 * reach.filter((x) => x === 1).length) / N)}%, 2 = ${Math.round((100 * reach.filter((x) => x === 2).length) / N)}%, later = ${Math.round((100 * reach.filter((x) => x > 2 && x <= MAX).length) / N)}%, not in ${MAX} = ${Math.round((100 * reach.filter((x) => x > MAX).length) / N)}% | median ${sorted[N >> 1]}, 9 of 10 by ${sorted[Math.floor(N * 0.9)]} | dead ends ${stuck}`);
  return { win: (100 * t0.w) / t0.m, abs: t0.abs / t0.m, gd: Math.abs(t0.gd / t0.m), median: sorted[N >> 1], stuck };
}

const res = {};
for (const k of only ? [only] : ['weak', 'normal', 'good']) res[k] = await run(k);
const n = res.normal;
let bad = 0;
if (n) {
  const checks = [[n.gd <= 2 && n.abs <= 2, `average goal difference ${f2(n.gd)} (absolute ${f2(n.abs)}) at most 2`], [n.median <= 2, `median season of moving up ${n.median}`], [n.stuck === 0, 'no dead ends']];
  for (const [ok, what] of checks) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad += 1; }
}
if (!process.argv.includes('--model')) {
  console.log('== G6, G7 on the real simulation (measured.json)');
  bad += printGates(gates(['G6', 'G7']).list);
}
console.log(bad ? `career_bot: ${bad} failed` : 'career_bot ok');
process.exit(bad ? 1 : 0);
