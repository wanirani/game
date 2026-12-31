// tools/career/shop_bot.mjs — 상점까지 쓰는 봇 (docs/SHOP_SPEC.md 6.4). 규칙은 모두 게임의 것이다: 사기 · 계약 · 수업 · 경기 뒤의 셈을 src/career 의 함수로 한다. 담당 career.
//   seeCounts(sum, role, skill, r)   결과 모델의 요약(bot.mjs)에 수업과 후원이 세는 칸을 채운다
//   live({ state, skill, matches, r, reach })   도전 모드를 matches 경기 뛰며 사는 사람 → { log: [[경기, 종류, id, 값]], coins: [[단계, 그 경기 코인, 후원금, 세트의 상]], early 두 경기 안에 지갑으로 살 수 있던 가짓수, state }
// ship_all.mjs 의 ship('on') 뒤에 읽는다.
import { load, playBot } from './bot.mjs';

const { SHIP, SP_KINDS, SP_PRICE } = await load('src/data/career/loop.js');
const [G, A, L, ST, M, T, S, GR, R, DG, { STYLES }] = await Promise.all(['src/career/gear.js', 'src/career/ability.js', 'src/career/loop.js', 'src/career/style.js', 'src/career/match.js', 'src/career/transfer.js', 'src/career/season.js',
  'src/career/growth.js', 'src/career/rng.js', 'src/data/career/gear.js', 'src/data/career/styles.js'].map(load));

// 권역 리그 112경기씩을 진짜 시뮬레이션에서 잰 한 경기 평균 (humanplay 의 능숙한 대신 plain 과 처음 하는 대신 weak, 시험판 8 의 첫 필살기를 들고, 2026-12-27).
// 감아차기 · 먼 슛 · 몸을 돌려 제치기는 봇이 거의 하지 않아 사람의 값으로 적게 잡았다
const KEYS = ['p.key', 'beat', 'st', 'st.slide', 'ball', 'sh.on', 'sh.air', 'sh.curl', 'sh.far', 'beat.spin', 'head'];
const SEEN = {
  FW: { weak: [1.3, 3.7, 1.2, 0.4, 794, 3.8, 0.8, 0.15, 0.1, 0.5, 0.8], good: [1.4, 4.4, 2.3, 1.2, 745, 5.0, 1.1, 0.4, 0.3, 0.9, 1.0] },
  MF: { weak: [1.8, 5.2, 2.2, 0.9, 976, 1.4, 0.5, 0.1, 0.05, 0.4, 0.5], good: [2.0, 4.9, 4.2, 2.1, 935, 2.3, 0.9, 0.3, 0.2, 0.7, 0.9] },
  DF: { weak: [0.6, 1.4, 2.0, 0.2, 448, 0, 0, 0, 0, 0.15, 0.2], good: [0.7, 0.7, 1.9, 0.4, 460, 0, 0, 0, 0, 0.2, 0.1] },
};

export function seeCounts(sum, role, skill, r) {
  const D = SEEN[role];
  if (D) KEYS.forEach((k, i) => {
    const v = skill === 'weak' ? D.weak[i] : skill === 'good' ? D.good[i] : (D.weak[i] + D.good[i]) / 2;
    const n = k === 'ball' ? Math.round(v * (0.6 + 0.8 * R.rand(r))) : R.poisson(r, v);
    sum.mis[k] = Math.max(sum.mis[k] || 0, n);
  });
  return sum;
}

/** 지금 살 수 있는(조건이 된) 것 모두 [종류, id, 값] */
export function shelf(st) {
  const out = [];
  for (const slot of DG.GEAR_SLOTS) for (const x of G.goodsList(st, slot)) if (x.state === 'can' || x.state === 'coin') out.push(['gear', x.id, G.couponFor(st, x.full).price]);
  for (const c of ['shot', 'drib', 'play']) for (const x of A.abilList(st, c)) if (x.state === 'can' || x.state === 'coin') out.push(['abil', x.id, x.price]);
  for (const x of STYLES) if (x.price > 0 && !ST.ownsStyle(st, x.id) && ST.isOpen(st, x.id)) out.push(['style', x.id, ST.priceOf(st, x.id).price]);
  // 코인으로 배우는 필살기 (GROW_SPEC 3.3): SHIP.sp3 이 켜진 판에서만. 코인만 모자란 것도 목표로 삼는다
  if (SHIP.sp3) for (const K of Object.values(SP_KINDS)) for (const id of [...K.learn, ...K.shop]) { const x = A.buySp(st, id); if (x.ok || x.code === 'coin' || x.code === 'poor') out.push(['sp', id, SP_PRICE]); }
  return out;
}
const buy = (st, [kind, id]) => (kind === 'sp' ? A.buySp(st, id) : kind === 'gear' ? G.buyGear(st, id) : kind === 'abil' ? A.buyAbil(st, id) : ST.buyStyle(st, id));

export function live({ state, skill, matches, r, reach = 8, each = null }) {
  let s = state, want = null, bought = 0, early = 0;
  const log = [], coins = [], years = [];      // years = 처음부터 끝까지 뛴 시즌 [단계, 경기 수, 온 수입]: 경기의 코인 + 계약금 + 순위의 상금
  let year = null;
  const role = s.me.role;
  // 사는 습관: 대개 작은 것, 다섯에 두 번은 400 코인이 넘는 것을 모아서 산다. 스타일은 세 번에 한 번만 눈에 든다 (6.4 의 셈과 같다).
  // reach = 목표로 삼는 것의 끝: 상점이 말하는 "앞으로 {m}경기쯤" 이 이보다 긴 것은 다른 것이 있는 동안 고르지 않는다. Infinity 면 3,800 코인짜리도 목표로 삼고 끝까지 모은다
  const choose = () => {
    const all = shelf(s), near = all.filter((x) => x[2] <= s.wallet.coin || ST.gamesFor(s, x[2] - s.wallet.coin) <= reach), a = near.length ? near : all, big = bought % 5 === 2 || bought % 5 === 4;
    const z = a.filter((x) => (big ? x[2] >= 400 : x[2] < 400) && (x[0] !== 'style' || R.rand(r) < 0.35)), l = z.length ? z : a;
    return l.length ? l[Math.floor(R.rand(r) * l.length)] : null;
  };
  const shop = (k) => {
    for (let n = 0; n < 40; n++) {
      const a = shelf(s);
      want = (want && a.find((x) => x[1] === want[1])) || choose();
      if (!want || want[2] > s.wallet.coin) return;
      const res = buy(s, want);
      if (!res.ok) throw new Error(`shop_bot: ${want} ${res.code}`);
      s = res.state; log.push([k, want[0], want[1], want[2]]); bought += 1; want = null;
    }
  };
  if (!s.gear.first) { const f = G.pickFirst(s, DG.FIRST_GIFT.pick[Math.floor(R.rand(r) * DG.FIRST_GIFT.pick.length)]); if (f.ok) s = f.state; }
  shop(0);
  for (let k = 1; k <= matches; k++) {
    if (S.seasonOver(s)) { const had = s.wallet.coin; const at = s.season.end.pick; s = T.acceptOffer(s, at, { pick: T.wishesOf(s, s.season.end.offers[at])[(s.seed + s.season.n) % 3] || null }).state; year = [s.club.tier, 0, s.wallet.coin - had]; }
    else if (k === 1 && !s.season.round) year = [s.club.tier, 0, 0];
    const offers = L.sponList(s);
    if (offers.length && !s.spon.id) { const c = L.signSpon(s, offers[0].id); if (c.ok) { s = c.state; if (c.gift) log.push([k, 'gift', c.gift, 0]); } }
    if (L.spWaits(s)) { const c = L.lessonList(s).filter((x) => x.sp && !x.done), x = L.setLesson(s, c[s.seed % c.length].id); if (!x.ok) throw new Error('shop_bot: ' + x.code); s = x.state; }      // 필살기 수업 둘 가운데 하나는 사람이 고른다. 반반으로
    const pre = M.preview(s), go = M.kickoff(s), tier = s.club.tier;
    const sum = seeCounts(playBot(go.intent, pre, skill, r), role, skill, r), ab = {};
    for (const id of go.intent.context.career.abil || []) ab[id] = R.poisson(r, 2);
    sum.ab = ab;
    const res = M.applySummary(go.state, sum, go.intent.context.career);
    if (!res.ok) throw new Error('shop_bot: ' + res.code);
    if (year) { year[1] += 1; year[2] += res.state.wallet.coin - s.wallet.coin; }
    s = res.state;
    if (year && S.seasonOver(s)) { years.push(year); year = null; }
    const rep = res.report;
    if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
    coins.push([tier, rep.coin.total, rep.spon ? rep.spon.coin : 0, rep.gear.set.reduce((a, x) => a + x.coin, 0)]);
    if (rep.teach && rep.teach.done) log.push([k, 'learn', rep.teach.done, 0]);
    if (SHIP.sp3) for (const slot of ['second', 'third']) if (A.spPend(s).length) { const c = A.spChoices(s, slot), p = c.length ? A.pickSp(s, c[0].id, slot) : { ok: false }; if (p.ok) { s = p.state; log.push([k, 'learn', c[0].id, 0]); } }      // 수업을 끝낸 필살기를 그 자리에서 고른다
    for (const id of [...rep.gear.gift, ...rep.style.gift]) log.push([k, 'gift', id, 0]);
    if (each) each(s, rep);
    if (k <= 2) early = Math.max(early, shelf(s).filter((x) => x[2] <= s.wallet.coin).length);
    shop(k);
  }
  return { log, coins, years, early, state: s };
}

/** 가장 오래 새것 없이 지낸 경기 수 (끝까지의 남은 시간도 넣는다) */
export function longest(log, matches) {
  const at = [0, ...new Set(log.map((x) => x[0])), matches + 1].sort((a, b) => a - b);
  return Math.max(...at.slice(1).map((v, i) => v - at[i])) - 0;
}
