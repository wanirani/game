// src/ui/screens/career_news.js — 기사 (docs/CAREER_SPEC.md 6.8). 담당 ui.
//# allFunctionsCalledOnLoad
// 그 리그의 운동장 앞에 새 유니폼과 큰 제목. 동네 게시판(N0)은 게시판의 이름과 총무의 인사, 주간지(N1)는 호수와 선수 정보가 함께 있다.
// 누를 때까지 그대로 있다. 처음 0.6초의 누름만 흘린다. 리그 탭에서 다시 볼 때(view)는 단추가 '뒤로' 다.
// params = { article, me, view, next: 단추 글의 열쇠 } → 'ok'

import { t, clean } from '../text.js';
import { el, clubName, crest, tint, pf, shirtOf, gate, groundOf, cue } from './career_parts.js';
import { getClub, getLeague } from '../../data/career/leagues.js';
import { renderArticle } from '../../career/news.js';
import { rareFont } from '../rarefont.js';

export default function careerNews(ui, { article, me, view = false, next = 'career.news.next' }) {
  const a = renderArticle(article), club = getClub(a.club), weekly = a.fmt !== 'N0';
  const open = gate(600);
  // 기사는 그때의 이름과 번호로 보인다 (선수의 모습은 지금 것)
  const who = { ...me, name: article.slots.name, no: article.slots.no };
  const done = () => (open() ? 'ok' : undefined);
  return ui.screen({
    k2: 'picture', name: 'career_news', cls: 'cr-news cr-news-' + a.fmt.toLowerCase(), back: view ? 'ok' : null, focusKey: 'ok',
    build(s, kit) {
      kit.bg(groundOf(weekly ? Math.max(1, getLeague(article.slots.league).tier) : 0)).classList.add('cr-news-bg');
      tint(s, club);
      shirtOf(kit, kit.enter(el('div', 'cr-news-shirt', s), 'pic'), { club, name: who.name, no: who.no, w: kit.phone ? 250 : 336 });
      const bar = kit.bar(a.paper, { note: weekly ? `${t('career.hub.season', { n: a.season })}, ${t('career.news.issue', { n: a.season * 7 + 12 })}` : t('career.news.notice') });
      const back = bar.querySelector('.k2-back');
      if (back) back.classList.add('cr-back');

      // 동네 소식, 그리고 선수 한눈에 보기
      const L = kit.enter(el('div', 'cr-news-side', s), 'fade');
      el('h3', 'cr-lg-h', L, t(weekly ? 'career.news.short' : 'career.news.town'));
      for (const x of a.side) el('p', null, L, clean(x));
      rareFont(ui.ctx, a.side.join(''));
      const c = el('p', 'cr-news-club', L);
      c.appendChild(crest(club, 'cr-game-crest'));
      el('span', null, c, a.fmt === 'N2' ? t('career.news.come2', { club: clubName(club) }) : weekly ? t('career.news.come', { nick: club.name ? clubName(club) : club.nick }) : t('career.news.from', { club: clubName(club) }));
      if (weekly) {
        const F = kit.enter(el('div', 'cr-news-facts', s), 'fade');
        el('h3', 'cr-lg-h', F, t('career.news.facts'));
        for (const [k, v] of [['role', t('career.role.' + who.role)], ['foot', t('career.foot.' + who.foot)], ['body', `${who.h}cm ${who.w}kg`], ['no', t('career.sign.no.v', { n: who.no })]]) pf(F, t('career.news.f.' + k), v);
      }

      const f = kit.enter(el('div', 'cr-news-text', s), 'left'), text = clean(a.head);
      const h = el('b', 'k2-cut' + (text.length > 26 ? ' cr-news-long' : ''), f);
      for (const x of text.split(/(?<=[,!]|\.\.\.)\s+/)) el('span', null, h, x);
      const p = el('p', null, f, clean(a.body));
      if (weekly) el('span', 'k2-sm', p, t(a.fmt === 'N2' ? 'career.news.by2' : 'career.news.by'));
      rareFont(ui.ctx, who.name);
      kit.act(t(view ? 'common.back' : next), { key: 'ok', press: done, sfx: 'ui_ok', wide: !view }).el.classList.add('cr-btn-main');
      s.addEventListener('pointerdown', (ev) => { if (!view && !ev.target.closest('button') && open()) kit.close('ok'); });
      kit.after(30, () => cue(kit, 'paper'));
    },
  });
}
