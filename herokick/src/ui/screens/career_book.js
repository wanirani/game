// src/ui/screens/career_book.js — 기록장: 시즌마다 한 줄, 받은 상, 한 경기 최고 다섯, 기억에 남는 장면(있을 때만), 가장 많이 이긴 상대와 진 상대 (POLISH_SPEC 6.2). 담당 ui.
//# allFunctionsCalledOnLoad
// '선수' 탭의 '기록장' 에서 온다. 읽기만 한다: 적는 일은 career/book.js 가 경기와 시즌이 끝날 때 한다. params = { state } → 닫히면 끝

import { t } from '../text.js';
import { el, tint, crest, fig } from './career_parts.js';
import { getClub, leagueOfTier, leagueTag, clubShort } from '../../data/career/leagues.js';
import { bookOf, bigOf, SCENES } from '../../career/book.js';
import { myClub } from '../career_view.js';

const BEST = [['g', 'g'], ['a', 'a'], ['st', 'steal'], ['sv', 'sv'], ['rt', 'rate']];
const PRIZE = [['champ', 'career.book.champ'], ['mvp', 'career.goal.mvp'], ['scorer', 'career.goal.scorer']];

export default function careerBook(ui, { state: st }) {
  const b = bookOf(st), big = bigOf(st);
  return ui.screen({
    k2: 'dense', name: 'career_book', cls: 'cr-book', back: true, focusKey: 'ok',
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      kit.bar(t('career.book.title'), { note: st.me.name }).querySelector('.k2-back').classList.add('cr-back');
      const page = el('div', 'cr-page', s), L = kit.enter(el('div', 'cr-book-l', page), 'left'), R = kit.enter(el('div', 'cr-book-r', page), 'right');
      const head = (box, text) => el('h3', 'cr-lg-h', box, text);

      // 지난 시즌들: 새것부터
      head(L, t('career.look.last'));
      const past = [...b.seasons].reverse();
      if (!past.length) el('p', 'cr-none', L, t('career.league.none'));
      const list = kit.list('cr-book-list', { parent: L });
      for (const x of past) {
        const h = st.history.find((y) => y.s === x.s), c = h && getClub(h.club), r = kit.row(list, { key: 's.' + x.s, sfx: '' }).el;
        el('span', 'k2-sm cr-book-n', r, t('career.hub.season', { n: x.s }));
        if (c) r.appendChild(crest(c, 'cr-ld-crest'));
        const m = el('div', 'cr-book-t', r);
        el('b', null, m, leagueTag(leagueOfTier(x.tier)[0]));
        const got = PRIZE.filter(([k]) => x[k]).map(([, k]) => t(k));
        if (got.length) el('i', null, m, got.join(', '));
        el('b', 'k2-num cr-book-rk', r, t('career.post.rank', { n: x.rank }));
      }

      const top = head(R, t('career.book.best'));
      if (b.late) el('i', 'cr-book-late', top, t('career.book.late'));      // 이 칸이 없던 때의 경기는 다 적혀 있지 않다
      const f = el('div', 'cr-book-best', R);
      for (const [k, l] of BEST) fig(f, !b.games || b.best[k] === null || (k === 'rt' && !b.best.rt) ? '-' : k === 'rt' ? b.best.rt.toFixed(1) : b.best[k], t('career.post.' + l));
      head(R, t('career.book.prize'));
      const w = el('div', 'cr-book-best', R);
      for (const [k, l] of PRIZE) fig(w, b.awards[k], t(l), b.awards[k] ? 'cr-book-got' : '');
      if (big) {                                       // 마지막 공격 골 · 골라인 수비 · 1대1 선방 · 리바운드 골: 하나라도 해낸 뒤부터
        head(R, t('career.book.big'));
        const g = el('div', 'cr-book-best', R);
        for (const [k] of SCENES) if (big[k]) fig(g, big[k], t('career.big.' + k));
      }
      const two = big && kit.phone ? el('div', 'cr-book-two', R) : null;       // 폰에서 장면의 줄이 있으면 두 상대를 나란히: 아래의 단추에 가리지 않게
      for (const [k, z] of [['won', 'w'], ['lost', 'l']]) {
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
