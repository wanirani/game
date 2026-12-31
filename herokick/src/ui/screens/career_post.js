// src/ui/screens/career_post.js — 경기 뒤 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 77

import { t } from '../text.js';
import { el, careerBar, crest, cupMark, cupRound, stakeText, say, tint, groundOf, fig, pf, game, reel, pop, strike, gate, cue, num, softTip, clubName, anim, stillMode, calmMode } from './career_parts.js';
import { getClub, leagueTag } from '../../data/career/leagues.js';
import { SB } from '../../data/career/season_balance.js';
import { cupBoard, dayOf } from '../../career/cup.js';
import { stakeOf, heavy } from '../../career/stake.js';
import { CB } from '../../data/career/career_balance.js';
import { need } from '../../career/growth.js';
import { missionInfo } from '../../career/missions.js';
import { diffOf } from '../../career/gen.js';
import { softWord } from '../../career/match.js';
import { specialLine } from '../../career/quest.js';
import { roundCount, fixtureAt, standings, myLeague } from '../../career/season.js';
import { nearest, spWaits } from '../../career/loop.js';
import { slotOpen } from '../../career/ability.js';
import { SHIP } from '../../data/career/loop.js';
import { abilityOf } from '../../data/abilities.js';
import { getSpecial } from '../../data/index.js';
import { gearOf, gearName, brandOf } from '../../data/career/gear.js';
import { wantInfo, abilMark, brandMark, bestOf } from './career_shop.js';
import { styleOf } from '../../data/career/styles.js';
import { rareFont } from '../rarefont.js';
import { attrName, popText } from '../career_view.js';
import { prizeTexts, missionCue } from '../missionkit.js';

// 쪽지는 이 넷만, 아래 줄의 왼쪽 빈자리에 하나 (footLine)
const SAY = ['career.note.easier', 'career.note.harder', 'career.note.first', 'career.note.cap'];
/** 쓰지 않은 포인트가 이만큼 쌓였는데 레벨이 또 오르면 '포인트 쓰기' 에 초점을 둔다 */
const HEAP = CB.xp.ap * 2;
const WORD = { W: 'career.post.win', D: 'career.post.draw', L: 'career.post.loss' };
const REC = { GK: [['sv', 'sv'], ['p', 'p'], ['a', 'a']], DF: [['g', 'g'], ['a', 'a'], ['st', 'steal'], ['p', 'p']], MF: [['g', 'g'], ['a', 'a'], ['p', 'p'], ['st', 'steal']], FW: [['g', 'g'], ['a', 'a'], ['p', 'p'], ['st', 'steal']] };
const gaugeMax = (v) => { for (const [lt, n] of CB.train.need) if (v < lt) return n; return CB.train.need[CB.train.need.length - 1][1]; };
/** 막대 하나가 차는 시간과 다음 막대까지의 틈 (SPEC 5장) */
const FILL = 300, STEP = 390;

/** 다음 컵 상대 한 줄: 같은 단계의 경기는 그날 함께 끝나 이미 정해져 있다 */
function cupFoe(st, stage) {
  const me = st.club.id, B = stage > 2 ? null : cupBoard(st), x = B && B.cols[stage].find((y) => y.home === me || y.away === me), id = x && (x.home === me ? x.away : x.home);
  return id ? say('career.cup.foe', { round: cupRound(stage), club: clubName(getClub(id)) }) : '';
}

/** 오늘 가장 크게 말할 하나 (SHOP_SPEC 7.6) → [갈래, 큰 글, 작은 글, 위의 글] | null: 컵 승리 → 리그 우승 → 배운 기술 → 열린 칸 → 받은 물건 → 해낸 스페셜 → 전체 세트 → 오른 레벨 */
function bigOf(st, r) {
  const c = r.cup;
  if (c && c.won) return ['cup', c.stage === 2 ? t('career.cup.win') : t('career.cup.in', { round: cupRound(c.stage + 1) }), c.stage === 2 ? `${t('career.pay.cup')} ${t('career.hub.coin', { n: num(c.coin) })}` : cupFoe(st, c.stage + 1), c.how === 'golden' ? t('career.pay.golden') + '!' : ''];
  if (!c && r.ended && st.season.end && st.season.end.champ) return ['title', t('career.end.champ'), '', leagueTag(myLeague(st))];
  const T = r.teach, A = r.abil || { open: [] }, G = r.gear || { gift: [], set: [] }, full = (G.set || []).find((x) => x.kind === 'l');
  if (T && T.done) return ['teach', abilityOf(T.done).name, t(`career.teach.${T.id}.win`)];
  if (T && T.sp) return ['teach', t('career.sp.kind.' + T.sp), t(`career.teach.${T.id}.win`)];
  if ((A.open || []).length) { const k = ['sp3', 'sp2', 'sp'].find((x) => A.open.includes(x)) || A.open[0], sp = k.startsWith('sp'), name = t('career.abil.slot.' + (sp ? 'sp' : k)); return ['open', name, sp && k !== 'sp' ? t(st.me.role === 'GK' ? 'career.sp.gk.more' : 'career.sp.open' + k[2]) : sp ? t('career.post.big.sp') : t('career.abil.open', { name })]; }
  if (!c && (G.gift || []).length) return ['gift', gearName(gearOf(G.gift[0])), t('career.post.big.gift')];
  if (!c && r.special && r.special.state === 'done') return ['special'];
  if (full && !c) return ['set', brandOf(full.brand).name, setText(full)];
  return r.xp.levels.length ? ['level'] : null;
}

const setText = (x) => t(x.kind === 'l' ? 'career.gear.set.done' : 'career.gear.set.small', { brand: brandOf(x.brand).name, n: num(x.coin) });

/** 수업의 형편 한 줄: '사라지는 공 수업 13 / 20' */
const teachText = (T) => t('career.teach.hub', { title: t(`career.teach.${T.id}.t`), a: Math.min(T.a, T.b), b: T.b });

/** 아래 한 줄 → [글, 눈에 띄게, 연습할 과제의 id]. (WHY 78) */
function footLine(st, r, said, big, coach, rise) {
  const S = r.style || { gift: [], open: [], seen: [] }, G = { gift: [], open: [], seen: [], set: [], ...r.gear }, A = { up: [], ...r.abil }, want = wantInfo(st), name = (id) => styleOf(id).name, goods = (id) => gearName(gearOf(id));
  const gifts = big === 'gift' ? G.gift.slice(1) : G.gift, small = G.set.find((x) => x.kind === 's' || big !== 'set');
  if (S.gift.length) return [t('career.style.post.gift', { name: name(S.gift[0]) }), true];
  if (gifts.length) return [t('career.gear.post.gift', { name: goods(gifts[0]) }), true];
  if (rise && rise[1] === 4 && !st.me.sp.cry) return [t('career.sp.post.cry', { name: getSpecial(rise[0]).name, n: 4 }), true];      // 내 구호가 열린 날
  if (said) return [said, true];
  if (rise) return [t('career.sp.post.up', { name: getSpecial(rise[0]).name, n: rise[1] }), true];      // 드문 소식이라 진 날에도 까닭보다 먼저다
  const why = coach && r.res !== 'W' && !r.forfeit ? coach() : null;
  if (why) return [why.text, true, why.drill];
  if (r.teach && r.special && !r.teach.done && !r.teach.sp) return [teachText(r.teach), false];                 // 스페셜의 날에는 수업의 줄이 없다
  if (A.up.length) return [t('career.abil.up', { name: abilityOf(A.up[0][0]).name, n: A.up[0][1] }), true];
  if (r.title) return [t('career.title.new', { title: t(r.title) }), true];
  if (small) return [setText(small), true];
  if (want && want.ready && st.wallet.coin - r.coin.total - G.set.reduce((n, x) => n + (x.coin || 0), 0) < want.price) return [t('career.gear.post.ready', { name: want.name }), true];      // 오늘 번 코인으로 값이 모인 날에 한 번만
  if (r.story) return [t(r.story.key, { n: r.story.n }), true];
  if (spWaits(st)) return [t('career.sp.wait.post'), true];      // 고르지 않으면 시작하지 않는 수업이라, 고를 때까지 더 급한 소식이 없는 날마다 말한다
  const near = SHIP.nearest ? nearest(st, r) : null;
  if (near) return [t(near.key, Object.fromEntries(Object.entries(near.vars || {}).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('career.') ? t(v) : v]))), false];
  if (r.xp.capped) return [t('career.post.bank'), false];
  if (S.open.length) return [t('career.style.post.open', { name: name(S.open[0]) }), false];
  if (G.open.length) return [t('career.gear.post.open', { name: goods(G.open[0]) }), false];
  if (S.seen.length) return [S.seen.length > 1 ? t('career.style.post.seen2', { a: name(S.seen[0]), b: name(S.seen[1]) }) : t('career.style.post.seen', { name: name(S.seen[0]) }), false];
  if (G.seen.length) return [t('career.gear.post.seen', { name: goods(G.seen[0]) }), false];
  if (want && want.ready) return [t('career.gear.post.ready', { name: want.name }), false];
  return [want && want.left ? t('career.style.post.toGo', { name: want.name, n: num(want.left) }) : '', false];
}

/** 다른 운동장: 구단이 열둘인 리그에서는 내 순위에 가까운 셋만 */
function nearGames(st, list) {
  if (list.length <= 3) return list;
  const at = new Map(standings(st).map((x) => [x.club, x.rank])), me = at.get(st.club.id), far = (g) => Math.min(Math.abs(at.get(g.home) - me), Math.abs(at.get(g.away) - me));
  const top = list.slice().sort((a, b) => far(a) - far(b)).slice(0, 3);
  return list.filter((g) => top.includes(g));
}

/** 다음 날 한 줄: 다음은 골이야컵 4강입니다. (WHY sqzd) */
function nextText(st, cup) {
  const d = dayOf(st);
  if (!d) return '';
  return d.kind === 'cup' ? t('career.post.next.cup', { round: cupRound(d.stage) }) : say(cup ? 'career.post.next.league' : 'career.post.next.club', { n: d.round + 1, club: clubName(getClub(fixtureAt(st, d.round).opp)) });
}

const HOW = { golden: 'g', on: 'on', shots: 'sh', poss: 'po' };
/** 작은 대진표: 문장과 점수뿐이다 … (WHY mqfc) */
export function cupTree(kit, parent, st, c, rl) {
  const board = cupBoard(st), me = st.club.id;
  if (!board) return () => {};
  const B = el('div', 'cr-tree', parent), late = [], seats = new Map();
  let mine = null;
  board.cols.forEach((col, k) => {
    const box = el('div', 'cr-tree-col', B);
    for (const x of col) {
      const n = el('div', 'cr-tree-tie', box), now = k === c.stage, wait = k > c.stage;
      const side = (id) => {
        if (k > c.stage + 1) id = null;                          // 아직 오지 않은 날은 비어 있다
        const m = id ? crest(getClub(id), 'cr-tree-crest') : el('i', 'cr-tree-none', null);
        n.appendChild(m);
        if (id === me && k <= c.stage) { m.classList.add('cr-tree-me'); if (now) mine = m; }
        if (id && wait) { m.classList.add('cr-wait'); if (k === c.stage + 1) seats.set(id, m); if (id === me) m.classList.add('cr-tree-me'); }
        if (id && x.open && x.win && x.win !== id) { if (now) late.push(() => m.classList.add('cr-tree-out')); else if (!wait) m.classList.add('cr-tree-out'); }
        return m;
      };
      side(x.home);
      const v = el('b', 'k2-num', n, x.open && x.score && !wait ? x.score.join(':') : '');
      if (now && x.open) { v.classList.add('cr-wait'); late.push(() => v.classList.remove('cr-wait')); }
      side(x.away);
    }
  });
  const M = cupMark('cr-tree-cup', true);
  B.appendChild(M);
  const fill = () => {
    for (const f of late) f();
    seats.forEach((m, id) => {
      m.classList.remove('cr-wait');
      if (rl.fast || stillMode()) return;
      if (id !== me || !mine || calmMode(kit.ctx)) { pop(m, 1.4, 200); return; }
      const a = mine.getBoundingClientRect(), b = m.getBoundingClientRect();
      anim(m, [{ translate: `${(a.left - b.left).toFixed(0)}px ${(a.top - b.top).toFixed(0)}px`, scale: '1.5' }, { translate: '0 0', scale: '1' }], { duration: 420, delay: 160, easing: 'cubic-bezier(.4,0,.2,1)' });
    });
    if (c.won && c.stage === 2) { M.classList.add('cr-tree-lit'); if (!rl.fast) pop(M, 1.8, 260); }
    if (!c.won && mine) mine.classList.add('cr-tree-out');
  };
  return fill;
}

/** 못 해낸 스페셜의 한 줄: 어디까지 갔는지를 먼저 말한다 */
function missText(sp, line, forfeit) {
  if (forfeit) return t('career.special.fail');
  const what = t(line.short, { n: line.n });
  if (line.show === 'most' && sp.have <= sp.need) return t('career.special.lost');          // 막기는 했는데 졌다
  if (line.show === 'most') return t(line.goals ? 'career.special.overGoal' : 'career.special.over', { what, have: sp.have });
  if (sp.step > 0 && !sp.want) return t('career.special.chainEnd', { n: sp.step });
  if (line.show === 'count' && sp.have >= sp.need) return t('career.special.notWon');
  if (line.show === 'count' && sp.have > 0) return t('career.special.near', { what, have: sp.have, need: sp.need });
  return t('career.special.fail');
}

export default function careerPost(ui, { state: st, report: r, level = null, coach = null, rise = null, again = false }) {
  const me = getClub(st.club.id), opp = getClub(r.opp);
  const open = gate(400);
  const ap = st.me.ap, X = r.xp, big = bigOf(st, r), kind = big ? big[0] : '', got = (r.teach && (r.teach.done || r.teach.sp)) || '', T = r.special || got ? null : r.teach || null;
  // 처음 레벨이 오른 날과 쌓아 두기만 할 때는 … (WHY czyn)
  const cup = r.cup || null;
  const nudge = ap > 0 && X.levels.length > 0 && !r.ended && (X.from.lv === 1 || ap >= HEAP);
  return ui.screen({
    k2: 'dense', name: 'career_post', cls: `cr-post cr-res-${r.res.toLowerCase()}`, back: null, focusKey: nudge ? 'spend' : 'next',
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, me);
      const last = !cup && r.round + 1 === roundCount(st);
      const top = careerBar(kit, st, { back: false, lv: X.from.lv, coin: Math.max(0, st.wallet.coin - r.coin.total), note: last ? t('career.post.titleLast') : `${cup ? t('career.cup.day', { round: cupRound(cup.stage) }) : t('career.hub.round', { n: r.round + 1 })} ${t('career.post.title')}` });
      const rl = reel(kit);

      // 점수와 내 기록
      const L = el('div', 'cr-post-l', s), sc = el('div', 'cr-score', L);
      sc.appendChild(crest(me, 'cr-score-crest'));
      const g0 = el('b', 'k2-num', sc, String(r.score[0]));
      el('i', null, sc, ':');
      const g1 = el('b', 'k2-num', sc, String(r.score[1]));
      sc.appendChild(crest(opp, 'cr-score-crest'));
      const w = el('div', 'cr-post-word', L);
      el('b', 'k2-cut', w, t(r.forfeit ? 'career.post.forfeit' : WORD[r.res]));
      const mvp = r.mvp ? el('span', 'k2-cut cr-mvp cr-wait', w, t('career.post.mvp')) : null;
      const figs = el('div', 'cr-post-figs' + (cup ? ' cr-figs-one' : kit.phone && st.club.tier >= SB.cup.from ? ' cr-figs-one cr-figs-six' : ''), L), over = r.fresh || [], word = t(st.book && st.book.late ? 'career.book.season' : 'career.book.new'), best = (b, k) => { if (over.includes(k)) { b.parentNode.classList.add('cr-fig-new'); b.after(el('i', null, null, word)); } return b; };      // 내 최고를 넘은 숫자 옆에 '신기록'. 옛 경기를 다 모르는 책이면 '시즌 최고' (book.js 의 late)
      const rate = best(fig(figs, '0.0', t('career.post.rate'), r.rate >= 7.5 ? 'cr-rate-hi' : r.rate < 5.5 ? 'cr-rate-lo' : ''), 'rt');
      for (const [k, l] of REC[st.me.role]) best(fig(figs, r.rec[k], t('career.post.' + l)), k);
      const move = !cup && r.rank.from ? r.rank.from - r.rank.to : 0;
      const rank = cup ? null : fig(figs, t('career.post.rank', { n: (kind !== 'title' && r.rank.from) || r.rank.to }), kind === 'title' ? big[1] : !r.rank.from ? t('career.post.first') : move > 0 ? t('career.post.up', { n: move }) : move < 0 ? t('career.post.down', { n: -move }) : t('career.post.same'), kind === 'title' ? 'cr-rate-hi' : move > 0 ? 'cr-rk-up' : move < 0 ? 'cr-rk-down' : '');
      const star = r.star && (r.star.held || r.star.first) ? r.star : null;      // 골을 준 날에는 별 잡기의 셈만. 컵의 날에는 '윗리그 구단' 의 자리에
      const caught = (at, cls) => { const x = el('p', cls, at, star.held ? t('career.star.won', { name: star.name }) + ' ' : ''); if (star.first) el('span', 'cr-star-n', x, t('career.star.catch', { n: Math.min(11, st.book.stars.length) })); rareFont(ui.ctx, star.name); };
      const oth = el('div', 'cr-post-oth' + (cup ? ' cr-post-cup' : ''), s);
      if (cup) {
        // 컵: 어디까지 왔는지, 어떻게 정해졌는지, 그리고 대진표
        const text = cup.won ? (cup.stage === 2 ? t('career.cup.win') : t('career.cup.go', { round: cupRound(cup.stage + 1) })) : t(cup.stage === 2 ? 'career.cup.second' : 'career.cup.out');
        const h = el('p', 'cr-cup-word' + (cup.won ? ' cr-cup-won' : ''), oth, text), how = HOW[cup.how];
        if (how) el('p', 'cr-cup-how', oth, t(`career.cup.how.${how}.${cup.won ? 'w' : 'l'}`));
        const foe = cup.won ? cupFoe(st, cup.stage + 1) : '';
        if (foe) { el('p', 'cr-cup-how cr-cup-foe', oth, foe); rareFont(ui.ctx, foe); }
        if (star) caught(oth, 'cr-cup-how cr-up'); else if (cup.won && cup.up) el('p', 'cr-cup-how cr-up', oth, t('career.cup.up'));
        const fill = cupTree(kit, oth, st, cup, rl);
        h.classList.add('cr-wait');
        rl.at(420, () => { fill(); if (!rl.fast) cue(kit, cup.won ? 'good' : 'move'); });
        rl.at(900, () => { h.classList.remove('cr-wait'); if (!rl.fast) pop(h, 1.25, 200); });
      } else {
        el('h3', 'cr-lg-h', oth, t('career.post.others'));
        for (const g of nearGames(st, r.others)) game(oth, g);
      }
      // 다음 날, 그리고 지금 걸린 것: 많아야 두 줄
      const N = el('div', 'cr-post-next', L);
      if (star && !cup) caught(N, 'cr-hot');
      const hold = r.ended || (dayOf(st) || {}).kind !== 'league' || (cup ? !heavy(stakeOf(st)) : star) ? '' : stakeText(st);      // 컵을 뛴 날에는 시즌이 갈리는 말만
      if (!r.ended && st.club.tier >= SB.cup.from) for (const [x, c] of [[nextText(st, cup), ''], [hold, cup ? 'cr-hot' : 'k2-sm']]) if (x) { el('p', c || null, N, x); rareFont(ui.ctx, x); }
      if (!N.children.length) N.remove(); else L.classList.add('cr-post-tight');
      if (cup) L.classList.add('cr-post-cupday');
      if (figs.classList.contains('cr-figs-one') && figs.querySelector('.cr-fig-new')) L.classList.add('cr-post-fresh');      // 한 줄로 선 숫자 위에 '신기록' 이 설 자리

      // 자란 것들: 하나에 한 줄
      const R = el('div', 'cr-post-r' + (r.special || T || got ? ' cr-post-snug' : '') + (r.special && got ? ' cr-post-full' : ''), s);      // 스페셜 미션이 있는 날은 한 줄이 더 들어간다
      let at = 620;
      // 진출과 우승은 맨 먼저다. 비켜 주면 막대가 찬다
      const early = kind === 'cup' || kind === 'title', punch = (ms, x, stay = 1500) => rl.at(ms, (fast) => { if (!fast) { missionCue(ui.ctx, 'mission.special'); strike(kit, x[1], x[2], stay, x[3] || ''); } });
      if (early) { const go = cup ? 900 : at; punch(go, big); at = go + 1200; }
      const row = (label, value, { v, add, cls = '' } = {}) => {
        const e = el('div', 'cr-grow ' + cls, R), b = pf(e, label, value);
        const m = v === undefined ? null : kit.meter(e, v, 0);
        if (add !== undefined) { at += STEP; rl.at(at - STEP, () => { e.classList.add('cr-grow-on'); cue(kit, 'bar'); rl.sweep(FILL, (k) => m.set(v, add * k)); }); }
        return { e, b, m, l: b.row.firstChild };
      };

      // 경험치: 레벨마다 끝까지 찼다가 한 방, 그리고 다음 레벨로
      const share = (x) => x.xp / Math.max(1, need(x.lv));
      const xp = row(t('career.hub.lv', { n: X.from.lv }), t('career.post.xp', { n: 0 }), { v: share(X.from), cls: 'cr-grow-xp' });
      rl.at(at, () => { xp.e.classList.add('cr-grow-on'); rl.count(xp.b, 0, X.gain, 520, { fmt: (v) => t('career.post.xp', { n: Math.round(v) }) }); });
      let from = share(X.from);
      const fill = (a, b, ms) => { rl.at(at, () => { cue(kit, 'bar'); rl.sweep(ms, (k) => xp.m.set(a, (b - a) * k)); }); at += ms; };
      X.levels.forEach((v, i) => {
        fill(from, 1, 280);
        from = 0;
        rl.at(at, (fast) => {
          const name = t('career.hub.lv', { n: v.lv });
          xp.l.textContent = name; top.lv.set(v.lv);
          xp.m.set(0, 0);
          if (fast) return;
          cue(kit, 'level'); pop(xp.l, 1.6); pop(top.lv.el, 1.4);
          if (kind === 'level' && i === X.levels.length - 1) strike(kit, name, t('career.post.ap', { n: X.levels.reduce((n, x) => n + x.ap, 0) }));      // 크게 말하는 것은 하루에 하나
        });
        at += kind === 'level' && i === X.levels.length - 1 ? 520 : 240;                    // 한 방이 비켜 주면 이어서 찬다
      });
      const end = X.capped ? 1 : share(X.to);
      if (end > from) fill(from, end, X.levels.length ? 220 : FILL);
      at += 90;

      for (const x of r.train) {
        const max = gaugeMax(x.now), was = x.up ? 0 : Math.max(0, x.gauge - x.add) / max;
        const k = row(`${attrName(x.attr)} ${t('career.post.train')}`, String(x.now), { v: was, add: Math.min(1, x.gauge / max) - was });
        const up = el('i', 'k2-num', null, x.up ? '+' + x.up : '');
        k.b.row.insertBefore(up, k.b);
        if (x.up) { k.b.textContent = String(x.now - x.up); up.className += ' cr-wait'; rl.at(at - 90, (fast) => { k.b.textContent = String(x.now); up.classList.remove('cr-wait'); if (!fast) { cue(kit, 'good'); pop(k.b, 1.6); } }); }
      }
      const tens = Math.max(10, Math.ceil(r.pop.to / 10) * 10);
      const pp = row(t('career.hub.pop'), popText(r.pop.from), { v: r.pop.from / tens, add: Math.max(0, r.pop.to - r.pop.from) / tens });
      rl.at(at - STEP, () => rl.count(pp.b, r.pop.from, r.pop.to, FILL, { fmt: popText, tick: false }));
      const gained = Math.round((popText(r.pop.to) - popText(r.pop.from)) * 10) / 10;
      if (gained) pp.b.row.insertBefore(el('i', 'k2-num' + (gained < 0 ? ' cr-down' : ''), null, (gained > 0 ? '+' : '') + gained), pp.b);

      const coin = row(t('career.coin'), '+0', { cls: 'cr-grow-coin' });
      const pays = el('p', 'cr-pay', coin.e), by = st.spon && brandOf(st.spon.id);
      r.coin.parts.forEach(([k, n], i) => {
        if (i) pays.append(', ');
        const sp = k === 'sponsor' && by;                                  // 누가 주었는지: 상표의 그림과 이름
        if (sp) { const a = el('span', 'cr-pay-by', pays); brandMark(st.spon.id, a); a.append(`${t('career.pay.sponsor.by', { brand: by.name })} ${n}`); } else pays.append(`${t('career.pay.' + k)} ${n}`);
      });
      rl.at(at, (fast) => {
        coin.e.classList.add('cr-grow-on');
        rl.count(coin.b, 0, r.coin.total, 420, { fmt: (v) => '+' + num(v) });
        rl.sweep(420, (k) => top.coin.set(num(st.wallet.coin - r.coin.total * (1 - k))), () => { if (!fast && r.coin.total) { cue(kit, 'total'); pop(top.coin.el, 1.3); } });
      });
      at += 480;
      // 고른 미션과 스페셜 미션: 해냈는가, 무엇을 받았는가
      const verdict = (label, state, small, { cls = '', then } = {}) => {
        const good = state !== 'fail';
        const m = row(label, t(state === 'step' ? 'career.special.stepHit' : cls ? (good ? 'career.special.ok' : 'career.special.no') : good ? 'career.mission.done' : 'career.mission.fail'), { cls: `cr-grow-mis ${cls}${good ? ' cr-mis-done' : ''}` });
        if (small) el('p', 'cr-pay', m.e, small);
        m.b.classList.add('cr-wait');
        rl.at(at, (fast) => { m.e.classList.add('cr-grow-on'); m.b.classList.remove('cr-wait'); if (!fast) { cue(kit, good ? 'stamp' : 'move'); pop(m.b, good ? 2 : 1.2); } if (then) then(fast); });
        at += 240;
      };
      const half = r.half || CB.tiers[st.club.tier].half;                 // 뛴 길이의 말로: 긴 경기의 미션은 횟수와 글이 다르다
      const info = r.forfeit || !r.mission || !r.mission.id ? null : missionInfo(r.mission.id, st.me.role, half);
      if (info) {
        const n = r.mission.need || info.n, coin = (r.coin.parts.find((x) => x[0] === 'mission') || [0, 0])[1];
        verdict(t(info.key, { n }), r.mission.done ? 'done' : 'fail', r.mission.done ? t('career.mis.got', { coin, xp: Math.round(CB.xp.mission * CB.tiers[st.club.tier].xf) })
          : n > 1 && info.show === 'count' ? `${t(info.short, { n })} ${t('career.mis.count', { have: Math.max(0, r.mission.have), need: n })}` : '');
      }
      const sp = r.special, line = sp && specialLine({ id: sp.id, sum: 0, step: sp.step }, st.me.role, half);
      if (line) {
        const got = sp.prize ? prizeTexts(sp.prize).join(', ') : '';
        const small = sp.state === 'done' ? t('career.special.gotLine', { list: got }) : sp.state === 'step' ? (sp.want ? t('career.special.goingSum', { have: sp.have, need: sp.want }) : `${t('career.special.nextGame')}${sp.coin ? ` ${t('career.mis.pay', { n: sp.coin })}` : ''}`) : missText(sp, line, r.forfeit);
        verdict(t(line.goal, { n: sp.need || line.n }), sp.state === 'step' && sp.want ? 'step' : sp.state, small, {
          cls: 'cr-grow-sp', then: sp.state === 'done' ? (fast) => { if (!fast) { missionCue(ui.ctx, 'mission.special'); if (kind === 'special') strike(kit, t('career.special.done'), t(line.key + '.win'), 1500); } } : null,
        });
      }
      // 듣고 있는 수업: 스페셜이 없는 날에만 그 줄을 쓴다 (줄 수는 늘지 않는다)
      if (T) {
        row(teachText(T), `+${T.add}`, { v: Math.max(0, T.a - T.add) / T.b, add: Math.min(T.add, T.b) / T.b, cls: 'cr-grow-teach' });
      }
      // 배운 기술은 스페셜의 날에도 한 줄이 남고, 벌써 칸에 들어 있는지 말한다
      if (got) {
        const x = abilityOf(got), on = x && st.me.abil.wear[x.cat] === got && slotOpen(st, x.cat);      // 필살기 수업이면 종류만 정해졌다: 무엇을 배울지는 기술 화면에서 고른다
        const m = row(x ? t('career.post.learned') : t(`career.teach.${r.teach.id}.t`), x ? x.name : t('career.sp.kind.' + got), { cls: 'cr-grow-mis cr-grow-got cr-mis-done' });
        el('p', 'cr-pay', m.e, x ? t(on ? 'career.post.learned.on' : 'career.post.learned.off', { slot: t('career.abil.slot.' + x.cat) }) : t('career.sp.pick3'));
        abilMark(x ? got : bestOf(st, got), m.b.row, 'cr-got-mark'); m.b.row.prepend(m.b.row.lastChild);
        rl.at(at, (fast) => { m.e.classList.add('cr-grow-on'); if (!fast) { cue(kit, 'stamp'); pop(m.b, 1.8); } });
        at += 240;
      }
      // 오늘의 한 방: 배운 기술 · 열린 칸 · 받은 물건 · 전체 세트
      if (!early && big && big[1]) { punch(at, kind === 'teach' && abilityOf(got) ? [...big, t('career.post.learned')] : big, kind === 'teach' ? 2300 : 1500); at += 520; }
      if (move) rl.at(at, (fast) => { rank.textContent = t('career.post.rank', { n: r.rank.to }); if (!fast) { cue(kit, move > 0 ? 'good' : 'move'); pop(rank, 1.6); } });

      // 처음에: 점수, 평점, 오늘의 선수
      rl.at(0, (fast) => { if (r.res === 'W') cue(kit, 'cheer'); if (!fast) { pop(g0, 1.7, 240); pop(g1, 1.7, 240); } });
      rl.at(180, () => rl.count(rate, 0, r.rate, 360, { fmt: (v) => v.toFixed(1), done: () => { if (!rl.fast) { pop(rate, 1.4); if (r.rate >= 7.5) cue(kit, 'good'); } } }));
      if (mvp) rl.at(480, (fast) => { mvp.classList.remove('cr-wait'); if (!fast) { cue(kit, 'reveal'); pop(mvp, 2); } });
      s.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('button')) rl.skip(); });
      if (again) kit.after(0, () => rl.skip());

      // 아래: 감독님의 말씀이나 스타일 상점의 소식 한 줄, 그리고 갈 곳
      const said = SAY.find((k) => r.notes.some((n) => n.key === k) && (k !== 'career.note.easier' || softWord(st)));      // 이미 쉽게 바꾼 뒤에 다시 열면 권하지 않는다
      const [note, hot, drill] = footLine(st, r, said ? t(said) : '', kind, coach, rise);
      if (note) rareFont(ui.ctx, note);
      const foot = el('div', 'cr-foot-l' + (hot ? ' cr-foot-said' : ''), s);
      if (level && said && said === softWord(st) && note === t(said)) softTip(kit, foot, { say: said, was: diffOf(st), set: level, open });      // 받은 것을 먼저 알리는 날에는 운동장과 경기 앞에서 권한다
      else if (note) el('p', null, foot, note);
      if (drill) kit.item(el('button', 'k2-item cr-link cr-soft', foot, t('coach.try')), { key: 'try', press: () => (open() ? { act: 'drill', id: drill } : undefined), sfx: 'ui_start' });
      const go = (v) => () => (open() ? v : undefined);
      const list = [];
      if (!r.ended && !(got && ap > 0 && r.special && r.special.state === 'done')) list.push({ label: t('career.post.hub'), key: 'hub', press: go('hub') });
      if (r.news || (r.special && r.special.state === 'done')) list.push({ label: t('career.special.news'), key: 'news', press: go('news') });
      if (got) list.push({ label: t(abilityOf(got) ? 'career.teach.back' : 'career.abil.slot.sp'), key: 'abil', press: go('abil') });
      if (ap > 0) list.push({ label: t('career.me.spend'), key: 'spend', press: go('spend') });
      const subs = kit.subs(list);
      if (list.length > 2) foot.classList.add('cr-foot-3');
      list.forEach((o, i) => { subs.items[i].el.classList.add('cr-btn'); if (o.key === 'spend') el('b', 'k2-num cr-n', subs.items[i].el, String(ap)); });
      kit.act(r.ended ? t('career.hub.toEnd') : t('career.post.next'), { key: 'next', press: go(r.ended ? 'end' : 'next') }).el.classList.add('cr-btn-main');
    },
  });
}

/** 결과만 본 경기의 한 장 (TOP_SPEC 4.5): 점수 … (WHY ddrs) */
export async function careerSkip(ui, { state: st, report: r }) {
  const me = getClub(st.club.id), opp = getClub(r.opp), move = r.rank.from ? r.rank.from - r.rank.to : 0;
  await ui.screen({
    k2: 'dense', name: 'career_skip', cls: `cr-post cr-skip cr-res-${r.res.toLowerCase()}`, back: 'hub', focusKey: 'next',
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, me);
      careerBar(kit, st, { back: false, note: `${leagueTag(myLeague(st))} ${t('career.hub.round', { n: r.round + 1 })}` });
      const L = kit.enter(el('div', 'cr-post-l', s), 'left');
      el('p', 'cr-skip-t', L, t('career.skip.title'));
      const sc = el('div', 'cr-score', L);
      sc.appendChild(crest(me, 'cr-score-crest'));
      el('b', 'k2-num', sc, String(r.score[0])); el('i', null, sc, ':'); el('b', 'k2-num', sc, String(r.score[1]));
      sc.appendChild(crest(opp, 'cr-score-crest'));
      el('b', 'k2-cut', el('div', 'cr-post-word', L), t(WORD[r.res]));
      const f = el('div', 'cr-post-figs', L);
      fig(f, t('career.post.rank', { n: r.rank.to }), !r.rank.from ? t('career.post.first') : move > 0 ? t('career.post.up', { n: move }) : move < 0 ? t('career.post.down', { n: -move }) : t('career.post.same'), move > 0 ? 'cr-rk-up' : move < 0 ? 'cr-rk-down' : '');
      el('p', 'cr-skip-got', L, t('career.skip.got', { n: num(r.coin), x: r.xp }));
      const R = kit.enter(el('div', 'cr-skip-r', s), 'right');
      el('h3', 'cr-lg-h', R, t('career.post.others'));
      for (const g of r.others) game(R, g);
      cue(kit, 'paper');
      const next = kit.act(t('common.ok'), { key: 'next', value: 'hub' });
      next.el.classList.add('cr-btn-main');
      s.addEventListener('click', (ev) => { if (!ev.target.closest('button') && kit.alive()) kit.fire(next); });
    },
  });
  return 'hub';
}
