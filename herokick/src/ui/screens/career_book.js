// src/ui/screens/career_book.js — 기록장: 시즌마다 한 줄, 받은 상, 한 경기 최고 다섯, 기억에 남는 장면(있을 때만), 가장 많이 이긴 상대와 진 상대 (POLISH_SPEC 6.2). 담당 ui.
//# allFunctionsCalledOnLoad
// '선수' 탭의 '기록장' 에서 온다. 읽기만 한다: 적는 일은 career/book.js 가 경기와 시즌이 끝날 때 한다. params = { state } → 닫히면 끝

import { t } from '../text.js';
import { el, tint, crest, cupMark, fig } from './career_parts.js';
import { SB, AWARDS, TOP_GOALS } from '../../data/career/season_balance.js';
import { topClub } from '../../data/career/clubs_top.js';
import { wpThing } from '../../data/career/wordplay.js';
import { getClub, leagueOfTier, leagueTag, clubShort } from '../../data/career/leagues.js';
import { bookOf, bigOf, SCENES } from '../../career/book.js';
import { myClub } from '../career_view.js';

const BEST = [['g', 'g'], ['a', 'a'], ['st', 'steal'], ['sv', 'sv'], ['rt', 'rate']];
const PRIZE = [['champ', 'career.book.champ'], ['mvp', 'career.goal.mvp'], ['scorer', 'career.goal.scorer']];

const TOP = 5;                                      // 정상의 목표판이 열리는 리그: 케이크
const arr = (x) => (Array.isArray(x) ? x : []), count = (x) => (Number.isInteger(x) && x > 0 ? x : 0);

/** 정상의 목표 여섯 줄 (TOP_SPEC 5.5) → [{ text, done }]. 책에 이미 있는 기록만으로 센다 */
function topGoals(st) {
  const B = st.book, T = B.top || {}, S = B.seasons.filter((x) => x.tier === TOP).sort((a, b) => a.s - b.s), clubs = st.leagues[leagueOfTier(TOP)[0].id].clubs;
  let run = 0, best = 0, was = -9;
  for (const x of S) { run = x.champ ? (x.s === was + 1 ? run + 1 : 1) : 0; was = x.s; best = Math.max(best, run); }
  const won = clubs.filter((id) => id === st.club.id || (B.vs[id] && B.vs[id][0] > 0)).length, stars = Math.min(11, arr(B.stars).filter((id) => topClub(id)).length), rec = arr(T.season);
  const row = { run: [{ n: [2, 3, 5].find((n) => n > best) || 5 }, best >= 5], double: [{}, count(T.double) > 0], unbeaten: [{}, count(T.unbeaten) > 0], stars: [{ n: stars }, stars >= 11], clubs: [{ n: won }, won >= clubs.length], best: [{ g: count(rec[0]), a: count(rec[1]), v: count(rec[2]) }, false] };
  return TOP_GOALS.map((id) => ({ text: t('career.top.' + id, row[id][0]), done: row[id][1], stars: id === 'run' ? [2, 3, 5].filter((n) => best >= n).length : 0 }));
}

export default function careerBook(ui, { state: st }) {
  const b = bookOf(st), big = bigOf(st), side = st.book || {}, cup = side.cup || {}, prizes = side.awards || {}, high = st.club.tier >= TOP;
  const named = arr(prizes.best_player);               // 이름이 있는 상으로 받은 시즌 최우수 선수: 한 상을 두 이름으로 적지 않는다
  return ui.screen({
    k2: 'dense', name: 'career_book', cls: 'cr-book', back: true, focusKey: 'ok',
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      kit.bar(t('career.book.title'), { note: st.me.name }).querySelector('.k2-back').classList.add('cr-back');
      const page = el('div', 'cr-page', s), L = kit.enter(el('div', 'cr-book-l', page), 'left'), R = kit.enter(el('div', 'cr-book-r', page), 'right');
      const head = (box, text) => el('h3', 'cr-lg-h', box, text);

      // 지난 시즌들: 새것부터
      const past = [...b.seasons].reverse(), skips = arr(st.season.skips).length, h = head(L, t('career.look.last'));
      if (skips) el('i', 'cr-book-skip', h, t('career.skip.book', { n: skips }));
      if (!past.length) el('p', 'cr-none', L, t('career.league.none'));
      const list = kit.list('cr-book-list', { parent: L });
      for (const x of past) {
        const h = st.history.find((y) => y.s === x.s), c = h && getClub(h.club), r = kit.row(list, { key: 's.' + x.s, sfx: '' }).el;
        el('span', 'k2-sm cr-book-n', r, t('career.hub.season', { n: x.s }));
        if (c) r.appendChild(crest(c, 'cr-ld-crest'));
        const m = el('div', 'cr-book-t', r);
        el('b', null, m, leagueTag(leagueOfTier(x.tier)[0]));
        const got = PRIZE.filter(([k]) => x[k]).map(([k, l]) => (k === 'mvp' && named.includes(x.s) && wpThing('best_player') ? wpThing('best_player').name : t(l)));
        if (got.length) el('i', null, m, got.join(', '));
        if (x.wish) el('i', 'cr-star', el('i', null, m, `${t('career.book.wish')} `));
        el('b', 'k2-num cr-book-rk', r, t('career.post.rank', { n: x.rank }));
      }

      const top = head(R, t('career.book.best'));
      if (b.late) el('i', 'cr-book-late', top, t('career.book.late'));      // 이 칸이 없던 때의 경기는 다 적혀 있지 않다
      const f = el('div', 'cr-book-best', R);
      for (const [k, l] of BEST) fig(f, !b.games || b.best[k] === null || (k === 'rt' && !b.best.rt) ? '-' : k === 'rt' ? b.best.rt.toFixed(1) : b.best[k], t('career.post.' + l));
      head(R, t('career.book.prize'));
      const w = el('div', 'cr-book-best', R);
      for (const [k, l] of PRIZE) { const n = b.awards[k] - (k === 'mvp' ? named.length : 0); if (n > 0 || k !== 'mvp' || !named.length) fig(w, Math.max(0, n), t(l), n > 0 ? 'cr-book-got' : ''); }
      if (big) {                                       // 마지막 공격 골 · 골라인 수비 · 1대1 선방 · 리바운드 골: 하나라도 해낸 뒤부터
        head(R, t('career.book.big'));
        const g = el('div', 'cr-book-best', R);
        for (const [k] of SCENES) if (big[k]) fig(g, big[k], t('career.big.' + k));
      }
      const cups = st.club.tier >= SB.cup.from || count(cup.w) + count(cup.f) + count(cup.s) > 0 || Object.values(prizes).some((x) => arr(x).length);
      // 골이야컵과 시즌 상: 컵에 나가는 리그부터. 받은 상은 이름 옆에 별이 하나씩
      if (cups) {
        const c = el('div', 'cr-book-cup', R);
        c.appendChild(cupMark('cr-book-mark'));
        const x = el('div', null, c);
        el('p', null, x, t('career.cup.book', { w: count(cup.w), f: count(cup.f), s: count(cup.s) }));
        const got = AWARDS.filter((id) => arr(prizes[id]).length && wpThing(id));
        if (got.length) { const g = el('p', 'cr-book-awards', x); for (const id of got) { const q = el('span', null, g, wpThing(id).name); for (let i = 0; i < Math.min(5, prizes[id].length); i++) el('i', 'cr-star', q); } }
      }
      const two = (big || cups) && kit.phone ? el('div', 'cr-book-two', R) : null;       // 폰에서 장면이나 컵의 줄이 있으면 두 상대를 나란히: 아래의 단추에 가리지 않게
      if (high) {                                             // 케이크 리그: 가장 많이 이긴 상대와 진 상대 대신 정상의 목표판
        const G = kit.phone ? L : R;                          // 전화기에서는 지난 시즌의 목록 아래로: 목록은 세 줄을 보이고 굴러간다
        if (kit.phone) L.classList.add('cr-book-high');
        head(G, t('career.top.head'));
        for (const g of topGoals(st)) { const r = el('div', 'cr-goal' + (g.done ? ' cr-goal-done' : ''), G); el('i', 'cr-star', r); el('span', null, r, g.text); for (let i = 0; i < g.stars; i++) el('i', 'cr-star cr-star-on', r); }
      } else for (const [k, z] of [['won', 'w'], ['lost', 'l']]) {
        const box = two ? el('div', null, two) : R;
        head(box, t('career.book.' + k));
        const x = b[k], c = x && getClub(x.club);
        if (!c) { el('p', 'cr-none', box, t('career.league.none')); continue; }
        const r = el('div', 'cr-ld', box);
        r.appendChild(crest(c, 'cr-ld-crest'));
        el('b', null, r, clubShort(c));
        el('b', 'k2-num cr-ld-v', r, `${x.n}${t('career.table.' + z)}`);
      }
      kit.act(t('common.ok'), { key: 'ok', value: true, sfx: 'ui_back' }).el.classList.add('cr-btn-main');
    },
  });
}
