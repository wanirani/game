#!/usr/bin/env node
// tools/career/econ_sim.mjs — 16장의 표를 career_balance.js 와 규칙 모듈의 식으로 다시 계산한다 (CAREER_SPEC 15.5 · G8).
//   node tools/career/econ_sim.mjs [--part a|b|c|e|g|m|s|t] [--base measured.jsonl] [--model]
// 바탕: docs/career/econ_sim.draft.mjs. 그 초안의 식을 여기서는 src/career/{rating,growth,quicksim}.js 가 한다 — 게임과 같은 코드를 잰다.
// --base: measure_matches.mjs --json 을 포지션마다 한 줄씩 모은 파일. 지금 sim 의 기록으로 포지션 균형을 다시 본다(통과 판정은 하지 않고 보여 주기만).
// 재어 둔 단계(T0 · T1)의 기록은 measured.json 에서 온다(bot.mjs 의 baseAt). m 부분은 G8 과 미션 달성률을 진짜 시뮬레이션에서 잰 값에 댄다: 범위 밖이면 실패한다. --model 은 이 부분을 뺀다.
// g = 상점(docs/SHOP_SPEC.md 6.4): 꾸밈 · 기술 · 후원 · 수업을 모두 내보낸 판에서 게임의 규칙 그대로 사고 뛰는 사람(shop_bot.mjs)을 센다.
// h = 훈련장(docs/GROW_SPEC.md 4.3 · 문 G9): 안 함 · 동 · 금을 경기마다(컵의 날도) 딴 사람의 시즌 끝 능력치 합과 리그를 옮기는 때. 적어야 돈다: --part h [--careers 60]. 필살기까지 사는 봇은 SHIP_ALL=grow … --part g
// 파견 · 합성(16.2)은 CA5 에서 숫자가 들어온 뒤에 더한다.
import fs from 'node:fs';
import { ship } from './ship_all.mjs';

if (!process.env.SHIP_ALL) ship('tree');                                         // 트리에 적힌 판을 잰다. 11.1 까지는 'on'(시험판 10 의 판)이었는데, 몸과 둘째 필살기가 켜진 뒤로는 그 판이 이 게임이 아니다
const { load, BASE: BASE0, baseAt, MISSION_MUL, MISSION_MID } = await import('./bot.mjs');
const { gates, printGates } = await import('./real_sim.mjs');

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const part = arg('part', null);
const { CB } = await load('src/data/career/career_balance.js');
const { ratingOf, contribOf } = await load('src/career/rating.js');
const { rankScore } = await load('src/career/transfer.js');
const { need, apFor } = await load('src/career/growth.js');
const { STYLES } = await load('src/data/career/styles.js');
const Q = await load('src/career/quicksim.js');
const { rand, poisson } = await load('src/career/rng.js');
const r = { s: 20261220 };
const R = () => rand(r);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (a, q) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let BASE = JSON.parse(JSON.stringify(BASE0));
BASE.DF.g = 0;
const measured = arg('base', null);
let concK = 1;                                        // 잰 팀 실점 ÷ 6.2 의 1.49
if (measured) {
  const seen = [];
  for (const line of fs.readFileSync(measured, 'utf8').split('\n').filter(Boolean)) {
    const m = JSON.parse(line);
    const k = 60 / m.half;
    const x = m.me;
    seen.push(((m.goals[0] + m.goals[1]) / 2) * k);
    BASE[m.role] = { g: x.goals * k, a: x.assists * k, sh: x.shots * k, p: x.passes * k, st: x.steals * k, kd: x.knockdowns * k, sv: x.saves * k, cl: x.clashWins * k };
  }
  concK = mean(seen) / 1.49;
}
// 사람 실력의 가정 (16.6): 기록 배수 · 승 · 무 · 실점 · 최우수 선수 · 필살기 · 순위 확률.
// 미션(6.5)은 쉬움 · 보통 · 도전 가운데 하나를 고르게 고른 사람이다: 그 범위의 가운데 × 실력의 배수(bot.mjs). 평균은 전의 .25 · .40 · .70 과 같다.
// quest = 스페셜 미션을 한 경기에 해낼 확률(걸리는 라운드 × 달성률). 해내면 평균 QUEST.coin 배의 수당 · QUEST.pop, 이용권은 QUEST.cut 배의 물건값(상점 표에서만 돈으로 친다).
// bot.mjs 의 커리어를 세 시즌씩 돌려 얻은 값이다: 보통 0.06 · 잘하는 사람 0.115, 코인 1.3배, 이용권 1.3배
const QUEST = { coin: 1.3, pop: 0.7, cut: 1.3 };
const SK = {
  weak: { mul: 0.85, w: 0.30, d: 0.20, conc: 1.8, quest: 0.03, mvp: 0.06, sp: 0.15, rank: [0.05, 0.10, 0.15, 0.20], season: 0.8 },
  normal: { mul: 1.15, w: 0.45, d: 0.20, conc: 1.5, quest: 0.06, mvp: 0.12, sp: 0.30, rank: [0.15, 0.15, 0.20, 0.15], season: 1.5 },
  good: { mul: 1.8, w: 0.65, d: 0.15, conc: 1.0, quest: 0.115, mvp: 0.35, sp: 0.50, rank: [0.40, 0.25, 0.15, 0.10], season: 2.4 },
};
const POS = ['FW', 'MF', 'DF', 'GK'];
const T = CB.tiers;

/** 단계의 보정(rate.tune)은 그 단계에서 잰 기록에 맞춘 것이다. 영웅 경기의 기록으로 셈하는 단계(measured.json 에 없는 T2 부터)에는 넣지 않는다 */
const tuned = (t) => (baseAt(t) === BASE0 ? -1 : t);

function match(pos, sk, t) {
  const S = SK[sk];
  const len = T[t].half / 60;
  const c = {};
  const B = baseAt(t) === BASE0 ? BASE : baseAt(t);          // 잰 단계는 잰 기록으로
  for (const [k, v] of Object.entries(B[pos])) c[k] = poisson(r, v * (pos === 'GK' ? 1 : S.mul) * len) / len;
  if (pos === 'GK') c.sv = poisson(r, B.GK.sv * len * { weak: 0.9, normal: 1.05, good: 1.25 }[sk]) / len;
  c.conc = poisson(r, S.conc * concK * len) / len;
  c.sh = Math.max(c.sh, c.g);
  c.dodge = 0;
  const u = R();
  const res = u < S.w ? 'W' : u < S.w + S.d ? 'D' : 'L';
  const rt = ratingOf(pos, c, res, tuned(t));
  const co = contribOf(pos, c, tuned(t));
  const lv = Math.floor(R() * 3);
  const mis = R() < MISSION_MID[lv] * MISSION_MUL[sk] ? 1 : 0;
  const got = R() < S.quest ? 1 : 0;
  const mvp = R() < S.mvp ? 1 : 0;
  const sp = R() < S.sp ? 1 : 0;
  const X = CB.xp; const P = CB.pay; const O = CB.pop;
  return {
    c, rt, co, mis,
    xp: T[t].xf * (X.base + X.rate * clamp(rt - X.rateFrom, 0, X.rateMax) + X.contrib * co + (res === 'W' ? X.win : res === 'D' ? X.draw : 0) + X.mission * mis),
    coin: T[t].W * (1 + (res === 'W' ? P.win : res === 'D' ? P.draw : 0) + Math.min(P.contribMax, P.contrib * co) + P.mvp * mvp + P.mission[lv] * mis + QUEST.coin * got),
    cut: T[t].W * QUEST.cut * got,
    pop: O.contrib * co + O.mvp * mvp + (res === 'W' ? O.win : 0) + O.special * sp + O.mission * mis + QUEST.pop * got,
  };
}

function season(pos, sk, t) {
  const S = SK[sk];
  const n = T[t].n + T[t].cup;
  const ms = [];
  const agg = {};
  for (let i = 0; i < n; i++) { const m = match(pos, sk, t); ms.push(m); for (const k of Object.keys(m.c)) agg[k] = (agg[k] || 0) + m.c[k] / n; }
  const u = R();
  let rank = 8; let s = 0;
  for (let k = 0; k < 4; k++) { s += S.rank[k]; if (u < s) { rank = k + 1; break; } }
  const rt = mean(ms.map((m) => m.rt));
  const rep = clamp((rt - CB.rep.rateFrom) * CB.rep.rateMul + contribOf(pos, agg, tuned(t)) + rankScore(rank, 8) + Math.min(CB.rep.missionMax, (ms.reduce((a, m) => a + m.mis, 0) + S.season) * CB.rep.missionMul), 0, 100);
  return { rep, rank, ms };
}

const checks = [];
const check = (ok, what) => { checks.push([ok, what]); };
const near = (v, want, tol, what) => check(Math.abs(v / want - 1) <= tol, `${what}: ${Math.round(v * 100) / 100} against ${want} (+-${Math.round(tol * 100)}%)`);
const spread = (a) => (Math.max(...a) - Math.min(...a)) / mean(a);

if (!part || part === 'a') {
  console.log(`== A. position balance${measured ? ' (records measured from the current simulation)' : ''}: per match, season reputation at tier 2`);
  const box = {};
  for (const sk of ['weak', 'normal', 'good']) for (const pos of POS) {
    const ms = Array.from({ length: 5000 }, () => match(pos, sk, 2));
    const ss = Array.from({ length: 2500 }, () => season(pos, sk, 2));
    const reps = ss.map((x) => x.rep);
    const o = { rt: mean(ms.map((m) => m.rt)), co: mean(ms.map((m) => m.co)), xp: mean(ms.map((m) => m.xp)) / T[2].xf, coin: mean(ms.map((m) => m.coin)) / T[2].W, pop: mean(ms.map((m) => m.pop)), rep: mean(reps) };
    (box[sk] = box[sk] || {})[pos] = o;
    console.log(`${sk.padEnd(6)} ${pos} rating ${o.rt.toFixed(2)} contribution ${o.co.toFixed(1)} xp/xf ${o.xp.toFixed(1)} coin/W ${o.coin.toFixed(2)} popularity ${o.pop.toFixed(2)} | reputation ${o.rep.toFixed(1)} (${pct(reps, 0.1).toFixed(0)}-${pct(reps, 0.9).toFixed(0)}), offers from above ${Math.round((100 * reps.filter((x) => x >= CB.rep.up).length) / reps.length)}%`);
  }
  for (const sk of ['normal', 'good']) for (const k of ['rep', 'pop', 'xp', 'coin']) {
    const v = spread(POS.map((p) => box[sk][p][k]));
    if (measured) console.log(`   ${sk} ${k}: spread between roles ${(100 * v).toFixed(1)}%`); else check(v <= 0.15, `${sk} ${k}: spread between roles ${(100 * v).toFixed(1)}% (at most 15%)`);
  }
  if (!measured) { const want = { normal: [47, 48, 45, 44], good: [68, 70, 69, 64] }; for (const sk of Object.keys(want)) POS.forEach((p, i) => near(box[sk][p].rep, want[sk][i], 0.05, `reputation ${sk} ${p}`)); }
}

if (!part || part === 'c') {
  console.log('== C. per tier (forward, normal / good). 기록을 잰 단계(T0 · T1)는 16.1 의 표와 10% 까지 다를 수 있다: 표는 영웅 경기의 기록으로 셈한 것');
  const wantXp = [[67, 83], [80, 100], [97, 120], [117, 147], [141, 175], [168, 210], [198, 246], [224, 279], [257, 320]];
  const wantCoin = [[47, 56], [70, 84], [109, 131], [156, 188], [234, 281], [375, 450], [594, 716], [816, 978], [1251, 1504]];
  for (let t = 0; t < T.length; t++) {
    const v = ['normal', 'good'].map((sk) => { const ms = Array.from({ length: 4000 }, () => match('FW', sk, t)); return [mean(ms.map((m) => m.xp)), mean(ms.map((m) => m.coin))]; });
    const min = (T[t].half * 2 * CB.clock.play + CB.clock.extra) / 60;
    console.log(`T${t} matches ${T[t].n + T[t].cup}, ${min.toFixed(1)} min each, xp ${v[0][0].toFixed(0)} / ${v[1][0].toFixed(0)}, coins ${v[0][1].toFixed(0)} / ${v[1][1].toFixed(0)}`);
    for (const i of [0, 1]) { near(v[i][0], wantXp[t][i], baseAt(t) === BASE0 ? 0.05 : 0.1, `T${t} xp ${i ? 'good' : 'normal'}`); if (t !== 1) near(v[i][1], wantCoin[t][i], 0.05, `T${t} coins ${i ? 'good' : 'normal'}`); }
    // T1 만은 표의 값(70 / 84)이 아니라 후원이 들어간 새 범위로 본다 (SHOP_SPEC 6.4): 권역 리그의 기록을 다시 잰 뒤로 잘하는 사람이 88.46 이 되어 늘 실패하던 검사다. 후원이 든 값은 아래 g 가 잰다
    if (t === 1) { near(v[0][1], wantCoin[1][0], 0.05, 'T1 coins normal'); check(v[1][1] >= 40 && v[1][1] <= 150, `T1 coins good ${v[1][1].toFixed(2)} (40 to 150)`); }
  }
}

if (!part || part === 'b') {
  const want = {
    normal: [[7, 415], [12, 1045], [17, 2229], [22, 3936], [30, 7400], [36, 12940], [41, 19602], [46, 28535], [51, 42163], [56, 55790]],
    good: [[8, 569], [13, 1421], [20, 2994], [25, 5263], [33, 9792], [40, 17120], [46, 25715], [51, 37564], [57, 55817], [60, 74069]],
  };
  console.log('== B. one tier per season (forward): level and coins. "CA1" = this slice: no season missions, but the signing fee of 6.4 (the table of chapter 16 did not count the fee)');
  for (const sk of ['normal', 'good']) {
    let L = 1; let xp = 0; let coin = 0; let coin1 = 0; let P = 0; const out = [];
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 8].forEach((t, i) => {
      const ms = Array.from({ length: 500 }, () => match('FW', sk, t));
      const q = { xp: mean(ms.map((m) => m.xp)), coin: mean(ms.map((m) => m.coin)), pop: mean(ms.map((m) => m.pop)) };
      for (let k = 0; k < T[t].n + T[t].cup; k++) {
        xp += q.xp; coin += q.coin; coin1 += q.coin; P += q.pop * T[t].g * (P >= T[t].pcap ? CB.pop.over : 1);
        while (xp >= need(L)) { if (L >= T[t].lvCap) { xp = Math.min(xp, need(L)); break; } xp -= need(L); L += 1; }
      }
      const S = SK[sk];
      const prize = CB.pay.rank.reduce((a, v, k) => a + v * S.rank[k], 0) * T[t].W;
      coin += prize + (S.season / 3) * 4 * T[t].W * 0.4;
      coin1 += prize + (i > 0 ? CB.pay.sign * T[t].W : 0);
      P += S.rank[0] * CB.pop.title;
      out.push({ season: i + 1, tier: 'T' + t, level: L, coins: Math.round(coin), coinsCA1: Math.round(coin1), popularity: Math.round(P * 10) / 10 });
      if (sk === 'normal' && (i === 4 || i === 5)) { const box = i === 4 ? [30, 33] : [36, 39]; check(L >= box[0] && L <= box[1], `after a season in T${i} the normal player is at level ${L} (${box.join(' to ')}, K10)`); }
      check(Math.abs(L - want[sk][i][0]) <= 1, `season ${i + 1} ${sk} level ${L} against ${want[sk][i][0]} (+-1)`);
      near(coin, want[sk][i][1], 0.05, `season ${i + 1} ${sk} coins`);
    });
    console.log(sk); for (const o of out) console.log('  ', JSON.stringify(o));
  }
  let ap = 0; let all = 0; for (let l = 1; l < CB.xp.maxLv; l++) { ap += apFor(l + 1); all += need(l); }
  check(ap === 272 && all === 17334, `points ${ap}, experience ${all}`);
}

if (!part || part === 'e') {
  console.log('== E. quick results: win / draw / loss of the home side');
  const want = { '60easy': [[39, 28, 33], [50, 26, 24], [58, 23, 18], [75, 17, 8]], '60normal': [[41, 24, 35], [53, 22, 24], [62, 20, 18], [80, 13, 8]], '90normal': [[44, 19, 37], [59, 17, 24], [69, 15, 16], [88, 7, 5]], '90hard': [[41, 25, 35], [53, 23, 24], [61, 21, 19], [79, 13, 8]], '120hard': [[43, 21, 36], [57, 19, 24], [66, 17, 17], [85, 9, 6]], '120legend': [[42, 22, 36], [56, 20, 24], [65, 18, 17], [83, 10, 7]] };
  for (const [key, rows] of Object.entries(want)) {
    const half = parseInt(key, 10); const ai = key.replace(/^\d+/, '');
    const line = [0, 6, 10, 20].map((d, i) => {
      const n = 12000; let w = 0; let e = 0;
      for (let k = 0; k < n; k++) { const [a, b] = Q.quickResult(r, 50 + d, 50, half, ai); if (a > b) w += 1; else if (a === b) e += 1; }
      const v = [w, e, n - w - e].map((x) => (100 * x) / n);
      check(v.every((x, j) => Math.abs(x - rows[i][j]) <= 3), `${key} gap ${d}: ${v.map((x) => x.toFixed(0)).join('/')} against ${rows[i].join('/')} (+-3 points)`);
      return `gap ${d}: ${v.map((x) => x.toFixed(0)).join('/')}`;
    });
    console.log(`${key.padEnd(10)} ${line.join('   ')}`);
  }
}

if (!part || part === 't') {
  // 여섯 리그의 한 시즌 (TOP_SPEC 13장 · 문 K9 · K10): 리그의 경기에 컵 · 약속 · 순위의 상금 · 계약금을 더하고(컵의 상금은 하나만 받는다) 뛴 경기로 나눈다. 컵의 확률은 잰 값(문 K2, 처음 하는 사람은 짐작)이고 GOLD 는 이긴 컵 경기 가운데 골든골의 몫이다, 약속은 13.2 의 셈(수당의 배수)
  const { SB: SE0, SX } = await load('src/data/career/season_balance.js'), SE = structuredClone(SE0), low = { ...((SX || {}).cupWin) };      // SX.cupWin = 컵 우승의 상금이 다른 단계
  if (arg('wish', null)) SE.wish.pay = arg('wish').split(',').map(Number);              // --wish 1,1.5,3 · --cupwin 5 : 13.3 의 차례로 낮추어 본다
  if (arg('cupwin', null)) low[2] = Number(arg('cupwin'));
  const CUP = { weak: [0.45, 0.33, 0.25], normal: [0.68, 0.57, 0.48], good: [0.80, 0.67, 0.63] }, WISH = { weak: 0.95, normal: 1.05, good: 1.26 }, WMUL = mean(SE.wish.pay) / mean([1, 2, 3.5]), GOLD = 0.2;
  console.log('== T. six leagues: a season with the cup and the promise, coins for one match and the step from league to league');
  for (const sk of ['weak', 'normal', 'good']) {
    const S = SK[sk], per = [], text = [];
    for (let t = 0; t <= 5; t++) {
      const W = T[t].W, one = mean(Array.from({ length: 60000 }, () => match('FW', sk, t).coin)), cup = t >= SE.cup.from, [p8, p4, pf] = CUP[sk], P = SE.cup.pay;
      const games = T[t].n + (cup ? 1 + p8 + p8 * p4 : 0), rank = (SE.prize[T[t].n + 1] || CB.pay.rank).reduce((a, v, k) => a + v * S.rank[k], 0);
      const prize = cup ? p8 * (1 - p4) * P.semi + p8 * p4 * (pf * (low[t] || P.win) + (1 - pf) * P.second) + GOLD * (p8 + p8 * p4 + p8 * p4 * pf) * P.golden : 0;
      const sum = games * one + W * (rank + prize + (t >= SE.wish.from ? WISH[sk] * WMUL : 0) + (t ? CB.pay.sign / 2 : 0));        // 계약금은 두 시즌에 한 번으로 본다
      per.push(sum / games); text.push(`T${t} ${sum.toFixed(0)} (한 경기 ${(sum / games).toFixed(0)})`);
    }
    const up = per.slice(1).map((v, i) => v / per[i]);
    console.log(`  ${sk.padEnd(6)} ${text.join(' · ')}\n         오를 때 ${up.map((v, i) => `T${i}→T${i + 1} ${v.toFixed(2)}`).join(', ')}`);
    up.forEach((v, i) => { if (i > 0) check(v >= 1.35 && v <= 1.7, `T${i + 1} pays ${v.toFixed(2)} times T${i} with the cup and the promise (${sk}, 1.35 to 1.7)`); });
  }
}

if (!part || part === 's') {
  // 스타일 상점(data/career/styles.js): 살 수 있는 가장 싼 것부터 사는 사람. 훈련 = 특별 훈련에 돈을 쓰는 빈도 (0 안 함 · 2 두 경기에 한 번 · 1 경기마다)
  console.log('== S. style shop: cheapest open style first; special training never / every second match / every match');
  const paid = STYLES.filter((x) => x.price > 0);
  const total = paid.reduce((a, x) => a + x.price, 0);
  const tiersA = [0, 1, 2, 3, 4, 5, 6, 7, 8, 8];
  const life = (sk, train, tiers) => {
    const S = SK[sk]; const left = paid.slice().sort((a, b) => a.price - b.price);
    let coin = 0; let L = 1; let xp = 0; let P = 0; let played = 0; let deed = 0; let first = 0; let spentTrain = 0; const by = [];
    const open = (x) => !x.need || ({ lv: L, pop: P, m: played, deed })[x.need[0]] >= x.need[1];
    for (const t of tiers) {
      const n = T[t].n + T[t].cup; let got = 0;
      const shop = () => { for (;;) { const i = left.findIndex((x) => x.price <= coin && open(x)); if (i < 0) return; coin -= left.splice(i, 1)[0].price; got += 1; if (!first) first = played; } };
      for (let k = 1; k <= n; k++) {
        const m = match('FW', sk, t);
        played += 1; coin += Math.round(m.coin + m.cut); xp += m.xp; P += m.pop * T[t].g * (P >= T[t].pcap ? CB.pop.over : 1); deed += Math.round((m.c.g + m.c.a) * (T[t].half / 60));
        while (xp >= need(L)) { if (L >= T[t].lvCap) { xp = Math.min(xp, need(L)); break; } xp -= need(L); L += 1; }
        shop();
        const drill = Math.round(CB.train.paid * T[t].W);
        if (train && k < n && k % train === 0 && coin >= drill) { coin -= drill; spentTrain += drill; }
      }
      coin += Math.round(CB.pay.rank.reduce((a, v, k) => a + v * S.rank[k], 0) * T[t].W + (t ? CB.pay.sign * T[t].W : 0));
      shop(); by.push(got);
    }
    return { first, by, left: left.length, coin, spentTrain };
  };
  const mid = (a) => pct(a, 0.5);
  for (const [who, tiers] of [['one league up per season', tiersA], ['stays in the two leagues of today', [0, ...Array(11).fill(1)]]]) {
    console.log('  ' + who);
    for (const sk of ['normal', 'good']) for (const train of [0, 2, 1]) {
      const runs = Array.from({ length: 300 }, () => life(sk, train, tiers));
      const first = mid(runs.map((x) => x.first || 99)); const by = tiers.map((_, i) => mid(runs.map((x) => x.by[i])));
      const own = paid.length - mid(runs.map((x) => x.left));
      console.log(`    ${sk.padEnd(6)} training ${train === 0 ? 'never ' : train === 2 ? 'half  ' : 'always'} first buy after match ${first} (9 of 10 by ${pct(runs.map((x) => x.first || 99), 0.9)}), per season ${by.join(' ')}, ${own} of ${paid.length} in the end, ${Math.round(mid(runs.map((x) => x.coin)))} coins left`);
      if (train !== 1) check(first >= 2 && first <= 5, `style: first buy after match ${first} (${sk}, training ${train})`);
      if (train !== 1 && tiers === tiersA) check(by.slice(1, 5).every((v) => v >= 2), `style: two or more per season from the second to the fifth (${sk}, training ${train}): ${by}`);
    }
  }
  check(total === 33330, `style prices add up to ${total}`);
}

if (!part || part === 'g') {
  const SB = await import('./shop_bot.mjs');
  const [S, TR, LG, RG, DI] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/data/career/leagues.js', 'src/career/rng.js', 'src/data/index.js'].map(load));
  await DI.loadData();
  check((await load('src/data/career/loop.js')).SHIP.sponsor, 'the shop is switched on for this part');
  const N = Number(arg('careers', 160)), GAMES = 30,                 // 60명으로는 '열에 아홉' 이 1%p 쯤 흔들려 문(90%)의 여유(약 1%p)와 같았다
    bought = (e) => e[1] === 'gear' || e[1] === 'abil' || e[1] === 'style';
  const saves = JSON.parse(fs.readFileSync(new URL('./saves/t7.json', import.meta.url), 'utf8'));
  const born = (role, k) => { const d = S.presetDraft({ FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' }[role]); d.name = '가온'; d.nameEn = 'GAON'; return TR.joinClub(S.createCareer(d, `shop-${role}-${k}`), LG.clubsOf('kr_l6')[k % 8]).state; };
  // 소유자의 저장과 같은 처지: 권역 리그 · 레벨 11 · 644 코인. 지어낸 시험판 7 의 저장에 그 두 수를 넣고 씨앗을 사람마다 달리한다
  const owner = (role, k) => { const s = S.migrate(saves[role + '_mid']).doc; s.me.lv = 11; s.wallet.coin = 644; s.seed += k; return s; };
  // 연습장에서 동 열둘과 은 넷을 따고 시작한 새 선수 (TOP_SPEC 13.5: 360 코인)
  const { SB: SEASON } = await load('src/data/career/season_balance.js');
  const medal = (role, k) => { const s = born(role, k); s.wallet.coin += 12 * SEASON.medal.bronze + 4 * SEASON.medal.silver; return s; };
  const SP3 = (await load('src/data/career/loop.js')).SHIP.sp3;
  const Y1 = {};      // 포지션 · 실력 → 새 선수가 권역 리그의 온 시즌에서 번 것 (한 경기)
  console.log(`== G. shop with the rules of the game, ${N} careers x ${GAMES} matches. 새것 = 산 것 · 배운 기술 · 받은 선물. 골키퍼(옛 저장)는 수업이 없어 보여 주기만`);
  for (const [who, start, roles] of [['new', born, ['FW', 'MF', 'DF', 'GK']], ['medal', medal, ['FW', 'MF', 'DF']], ['owner', owner, ['FW', 'MF']]]) for (const role of roles) for (const sk of ['weak', 'normal', 'good']) {
    // 소유자의 저장에서 서툰 사람은 '열에 아홉' 의 문턱에 바로 붙어 있다(640명으로 90.4%, 시험판 9 는 90.6%). 160명으로는 0.6%p 씩 흔들리므로 네 배로 잰다
    const runs = Array.from({ length: who === 'owner' && sk === 'weak' ? 4 * N : N }, (_, k) => SB.live({ state: start(role, k), skill: sk, matches: GAMES, r: RG.hashRng('shop', who, role, sk, k) }));
    const cnt = (a, b, f = bought) => pct(runs.map((x) => x.log.filter((e) => e[0] >= a && e[0] <= b && f(e)).length), 0.5);
    const waits = runs.map((x) => SB.longest(x.log, GAMES)), w9 = pct(waits, 0.9);
    const steps = runs.flatMap((x) => { const d = [0, ...new Set(x.log.map((e) => e[0]).filter(Boolean))]; return d.slice(1).map((v, i) => v - d[i]); });
    const at = (t) => { const c = runs.flatMap((x) => x.coins.filter((y) => y[0] === t)); return c.length >= 100 ? { coin: mean(c.map((y) => y[1])), spon: mean(c.map((y) => y[2])) } : null; };
    const by = CB.tiers.map((_, t) => at(t)), all = runs.flatMap((x) => x.coins), share = mean(all.map((y) => y[2])) / mean(all.map((y) => y[1]));
    const can = pct(runs.map((x) => x.early), 0.1);
    console.log(`  ${who.padEnd(5)} ${role} ${sk.padEnd(6)} coin ${by.map((x, t) => (x ? `T${t} ${x.coin.toFixed(0)}` : '')).filter(Boolean).join(' ')} · at once ${cnt(0, 0)}, 1-7 ${cnt(1, 7)}, 8-14 ${cnt(8, 14)}, 15-21 ${cnt(15, 21)}, 22-30 ${cnt(22, 30)} · learned ${cnt(0, 30, (e) => e[1] === 'learn')} · new every ${mean(steps).toFixed(1)} (9 of 10 within ${pct(steps, 0.9)}) · longest wait ${pct(waits, 0.5)} (9 of 10: ${w9}) · sponsor ${(100 * share).toFixed(0)}% · can buy after two ${can}`);
    if (role === 'GK') continue;
    // 필살기 수업 둘은 사람이 고른다. 봇이 고르지 않으면 이 셈이 둘째 필살기 없는 커리어를 재게 된다
    const grown = SP3 ? runs.filter((x) => x.state.me.lv >= 20) : [], two = grown.filter((x) => x.state.me.sp.slots.second).length;
    if (grown.length >= 10) check(two >= 0.95 * grown.length, `shop ${who} ${role} ${sk}: ${two} of ${grown.length} careers past level 20 have a second special (at least 95%)`);
    check(w9 <= 7, `shop ${who} ${role} ${sk}: nothing new for ${w9} matches in 9 of 10 careers (at most 7)`);
    check(share <= 0.25, `shop ${who} ${role} ${sk}: sponsor ${(100 * share).toFixed(1)}% of the income (at most 25%)`);
    check(can >= 1, `shop ${who} ${role} ${sk}: the first thing can be bought within two matches (${can} things in 9 of 10 careers)`);
    if (by[1]) check(by[1].coin >= 40 && by[1].coin <= 150, `shop ${who} ${role} ${sk}: T1 coins with the sponsor ${by[1].coin.toFixed(1)} (40 to 150)`);
    // 리그 사이의 수입 (문 K9): 끝까지 뛴 시즌의 온 수입을 그 경기 수로 나눈다. 컵의 상금은 경기의 코인에 들어 있으므로 순위의 상금과 계약금도 함께 센다. 경기의 코인만 견주면 컵이 있는 리그만 시즌의 상금까지 센 셈이 된다
    const year = (t) => { const y = runs.flatMap((x) => x.years.filter((q) => q[0] === t)), n = y.reduce((a, q) => a + q[1], 0); return n >= 100 ? y.reduce((a, q) => a + q[2], 0) / n : 0; }, y1 = year(1) || Y1[role + sk], y2 = year(2);
    if (who === 'new') Y1[role + sk] = y1;
    if (y1 && y2 && by[1] && by[2]) { console.log(`        온 수입 T1 ${y1.toFixed(0)} · T2 ${y2.toFixed(0)}: ${(y2 / y1).toFixed(2)}배 (경기의 코인만 ${(by[2].coin / by[1].coin).toFixed(2)}배)`); check(y2 / y1 >= 1.35 && y2 / y1 <= 1.7, `shop ${who} ${role} ${sk}: a whole season in T2 pays ${(y2 / y1).toFixed(2)} times T1 for one match (1.35 to 1.7)`); }
    if (who === 'owner') { check(cnt(0, 0) >= 2, `owner ${role} ${sk}: ${cnt(0, 0)} things bought in the first minute (at least 2)`); check(pct(steps, 0.9) <= 3, `owner ${role} ${sk}: the next new thing within ${pct(steps, 0.9)} matches in 9 of 10 (at most 3)`); }
  }
}

if (part === 'h') {
  const { playSeason } = await import('./bot.mjs'), { growth } = await import('./grown.mjs');
  const [S, TR, LG, RG, SE, CU] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/data/career/leagues.js', 'src/career/rng.js', 'src/career/season.js', 'src/career/cup.js'].map(load));
  await (await load('src/data/index.js')).loadData();
  const N = Number(arg('careers', 60)), sum = (s) => s.me.attr.reduce((a, v) => a + v, 0), mid = (a) => pct(a, 0.5), TOP = LG.OPEN_TIER, YEARS = 14, r1 = (v) => Math.round(v * 10) / 10;
  console.log(`== H. training yard: a medal before every match (cup days too), ${N} careers a role. sum of the 13 abilities gained in one season, and the season of reaching each league`);
  const live = async (role, sk, k, hand) => {
    const Y = await growth(load, { hand }), d = S.presetDraft({ FW: 'striker', MF: 'passer', DF: 'stopper' }[role]), got = {}, when = {};
    d.name = '가온'; d.nameEn = 'GAON';
    let s = TR.joinClub(S.createCareer(d, `yard-${role}-${k}`), LG.clubsOf('kr_l6')[k % 8]).state;
    for (let y = 1; y <= YEARS && when[TOP] === undefined; y++) {
      const t = s.club.tier, from = sum(s);
      if (when[t] === undefined) when[t] = y;
      while (!SE.seasonOver(s)) {                                          // 한 라운드씩: 그 앞에 훈련장
        const cup = CU.dayOf(s); s = Y.day(cup && cup.kind === 'cup' ? Y.cupDay(s) : s);
        s = await playSeason(s, sk, RG.hashRng('yard', role, k, y, s.season.round), { stop: s.season.round + 1, goal: 9 });
      }
      (got[t] = got[t] || []).push(sum(s) - from);
      const e = s.season.end, up = e.offers.findIndex((o) => o.tier > t);
      s = TR.acceptOffer(s, up >= 0 ? up : e.pick).state;
    }
    if (when[s.club.tier] === undefined) when[s.club.tier] = YEARS + 1;
    return { got, when };
  };
  for (const role of ['FW', 'MF', 'DF']) for (const sk of ['normal', 'good']) {
    const runs = {}; for (const h of ['', 'bronze', 'gold']) { runs[h] = []; for (let k = 0; k < N; k++) runs[h].push(await live(role, sk, k, h)); }
    const text = [], late = [];
    for (let t = 0; t <= TOP; t++) {
      const at = (h) => runs[h].flatMap((x) => x.got[t] || []), a = at(''), b = at('bronze'), c = at('gold');
      if (a.length < 10 || c.length < 10) continue;
      text.push(`T${t} ${r1(mean(a))} / ${r1(mean(b))} / ${r1(mean(c))}`);
      check(mean(c) - mean(a) <= 6, `yard ${role} ${sk} T${t}: gold before every match gives ${r1(mean(c) - mean(a))} more ability points in a season (at most 6)`);
      const w = (h) => mid(runs[h].map((x) => x.when[t] ?? YEARS + 1)); late.push(`T${t} ${w('')} ${w('gold')}`);
      check(Math.abs(w('gold') - w('')) <= 1, `yard ${role} ${sk}: reaches T${t} in season ${w('gold')} with gold, ${w('')} without (within 1)`);
    }
    console.log(`  ${role} ${sk.padEnd(6)} none / bronze / gold: ${text.join(' · ')} | season of arrival (none, gold): ${late.join(' · ')}`);
  }
}

if ((!part && !process.argv.includes('--model')) || part === 'm') {
  console.log('== M. G8 and mission rates on the real simulation (measured.json)');
  const { list } = gates(['G8', '미션']);
  printGates(list);
  for (const [, ok, what] of list) check(ok, what);
}

const bad = checks.filter((c) => !c[0]);
for (const [, what] of bad) console.log('  FAIL ' + what);
console.log(`econ_sim${part ? ' part ' + part : ''}: ${checks.length - bad.length} of ${checks.length} within bounds`);
process.exit(bad.length ? 1 : 0);
