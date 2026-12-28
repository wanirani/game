// src/ui/screens/career_news.js — 기사 (docs/CAREER_SPEC.md 6.8). 담당 ui.
//# allFunctionsCalledOnLoad
// 그 리그의 운동장 앞에 새 유니폼과 큰 제목. 동네 게시판(N0)은 게시판의 이름과 총무의 인사, 주간지(N1)는 호수와 선수 정보가 함께 있다.
// 지방 일간지(N2)는 컵케이크 리그에서 큰 판이 된다: 옷과 제목이 커지고 구단의 두 색 띠와 둘째 문단이 붙는다 (cr-news-big).
// 전국 신문(N3)은 1면 한 장이다 (TOP_SPEC 10.3): 크림색 종이에 사진 칸, 큰 제목, 내 대답, 숫자, 옆 칸 소식. 케이크 리그의 기사와 어느 리그든 컵 우승 · 2관왕. 처음 볼 때 한 바퀴 돌며 놓인다.
// 누를 때까지 그대로 있다. 처음 0.6초의 누름만 흘린다. 리그 탭에서 다시 볼 때(view)는 단추가 '뒤로' 다.
// params = { article, me, view, next: 단추 글의 열쇠, spon: 지금 내 후원 상표의 id(없으면 사진의 뒤 벽이 빈다) } → 'ok'

import { t, clean } from '../text.js';
import { el, clubName, crest, tint, pf, shirtOf, gate, groundOf, cue, anim, calmMode } from './career_parts.js';
import { groundPath } from '../stagekit.js';
import { cupMark } from '../career_art.js';
import { getClub, getLeague } from '../../data/career/leagues.js';
import { wpThing } from '../../data/career/wordplay.js';
import { renderArticle } from '../../career/news.js';
import { rareFont } from '../rarefont.js';

/** 서명의 기사: 숫자는 지난 시즌의 것이다. 나머지는 이번 시즌 */
const MOVES = ['join', 'up', 'stay'];
/** 1면의 제목 크기: 글자 수로 시작하고, 두 줄을 넘으면 한 칸씩 줄인다 */
const HEADS = ['', 'cr-n3-mid', 'cr-news-long'];

/** 전국 신문의 1면 → 종이 */
function frontPage(s, kit, a, { club, who, spon }) {
  const P = el('article', 'cr-n3', s), moved = MOVES.includes(a.kind), cup = a.kind === 'cupwin' || a.kind === 'double';
  const top = el('header', null, P);
  el('b', 'k2-cut', top, a.paper);
  el('span', null, top, `${t('career.hub.season', { n: a.season })}, ${t('career.news.issue', { n: a.issue })}`);
  const H = el('h2', 'cr-n3-head k2-cut', P), text = clean(a.head);
  el('i', null, H, t(moved ? 'career.news.solo' : 'career.news.front'));
  el('span', null, H, text);

  const F = el('div', 'cr-n3-photo', P), B = wpThing(spon);
  if (!kit.phone) kit.back(el('i', null, F), groundPath('night'));
  if (B && B.name && !kit.phone) { const w = el('div', 'cr-n3-wall k2-cut', F); for (let i = 0; i < 4; i++) el('span', null, w, B.name); }
  shirtOf(kit, F, { club, name: who.name, no: who.no, w: kit.phone ? 200 : 300 });
  if (cup) F.appendChild(cupMark('cr-n3-cup'));

  const R = el('div', 'cr-n3-text', P);
  if (a.sub) el('b', 'cr-n3-sub', R, clean(a.sub));
  el('p', null, R, clean(a.body));
  const more = a.more ? el('p', null, R, clean(a.more)) : null;
  const by = el('p', 'cr-n3-by', R, t('career.news.by3'));
  const N = el('div', 'cr-n3-box', R);
  el('b', null, N, t('career.news.box', { name: who.name }));
  const cells = el('div', null, N);
  const season = moved ? 'last' : 'now', league = a.tally && `${t('career.news.f.league')} ${a.tally}`;      // 옛 기사에는 기록 하나뿐이다
  for (const [k, v] of [[league || a.stat ? season : 'role', league || a.stat || t('career.role.' + who.role)], a.cup ? ['cup', a.cup] : null, ['no', t('career.sign.no.v', { n: who.no })], a.cup ? null : ['foot', t('career.foot.' + who.foot)]].filter(Boolean)) pf(cells, t('career.news.f.' + k), v);
  const S = el('div', 'cr-n3-side', P);
  const lines = [...(moved && a.ground ? [t('career.news.come3', { ground: a.ground })] : []), ...a.side].slice(0, 2).map((x) => el('p', null, S, clean(x)));
  kit.onLay(() => {
    let k = text.length > 40 ? 2 : text.length > 26 ? 1 : 0;
    const put = () => HEADS.forEach((c, i) => c && H.classList.toggle(c, i === k)), rows = () => Math.round(H.offsetHeight / (parseFloat(getComputedStyle(H).lineHeight) || 1));
    put();
    while (k < 2 && (rows() > 2 || S.offsetTop + S.offsetHeight > P.clientHeight - 6 * kit.U)) { k += 1; put(); }   // 두 줄이 넘거나 아래의 소식이 종이 밖으로 밀리면 한 칸 작게
    lines[1].hidden = false;
    if (S.scrollWidth > S.clientWidth + 1) lines[1].hidden = true;
    const spare = [by, more].filter(Boolean), over = () => R.scrollHeight > R.clientHeight + 1;       // 본문은 들어가는 가장 큰 글자로. 그래도 넘치면 글쓴이 · 둘째 문단의 차례로 접는다
    for (const x of spare) x.hidden = false;
    R.className = 'cr-n3-text cr-n3-xl';
    if (over()) R.className = 'cr-n3-text cr-n3-l';
    if (over()) R.className = 'cr-n3-text';
    for (const x of spare) { if (!over()) break; x.hidden = true; }
  });
  return P;
}

export default function careerNews(ui, { article, me, view = false, next = 'career.news.next', spon = '' }) {
  const a = renderArticle(article), club = getClub(a.club), weekly = a.fmt !== 'N0', tier = getLeague(article.slots.league).tier, front = a.fmt === 'N3', big = a.fmt === 'N2' && tier === 4;
  let sheet = null;
  const open = gate(600);
  // 기사는 그때의 이름과 번호로 보인다 (선수의 모습은 지금 것)
  const who = { ...me, name: article.slots.name, no: article.slots.no };
  const done = () => (open() ? 'ok' : undefined);
  return ui.screen({
    k2: 'picture', name: 'career_news', cls: 'cr-news cr-news-' + a.fmt.toLowerCase() + (big ? ' cr-news-big' : ''), back: view ? 'ok' : null, focusKey: 'ok',
    shown(how, kit) {
      if (!sheet || view || calmMode(kit.ctx)) return;
      anim(sheet, [{ rotate: '-360deg', scale: '.08', opacity: 0 }, { rotate: '-90deg', scale: '.7', opacity: 1, offset: 0.62 }, { rotate: '0deg', scale: '1', opacity: 1 }], { duration: 450 });
    },
    build(s, kit) {
      kit.bg(groundOf(weekly ? Math.max(1, tier) : 0)).classList.add('cr-news-bg');
      tint(s, club);
      rareFont(ui.ctx, who.name);
      const turn = () => {
        kit.act(t(view ? 'common.back' : next), { key: 'ok', press: done, sfx: 'ui_ok', wide: !view }).el.classList.add('cr-btn-main');
        s.addEventListener('pointerdown', (ev) => { if (!view && !ev.target.closest('button') && open()) kit.close('ok'); });
        kit.after(30, () => cue(kit, 'paper'));
      };
      if (front) {
        sheet = frontPage(s, kit, a, { club, who, spon: tier >= 5 ? spon : '' });
        rareFont(ui.ctx, a.head + a.body + a.more + a.side.join(''));
        turn();
        return;
      }
      if (big) { const b = el('i', 'cr-news-band', s); club.colors.slice(0, 2).forEach((c, i) => b.style.setProperty('--b' + i, c)); }
      shirtOf(kit, kit.enter(el('div', 'cr-news-shirt', s), 'pic'), { club, name: who.name, no: who.no, w: kit.phone ? 250 : big ? 384 : 336 });
      const bar = kit.bar(a.paper, { note: weekly ? `${t('career.hub.season', { n: a.season })}, ${t('career.news.issue', { n: a.issue })}` : t('career.news.notice') });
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
      const cut = text.split(/(?<=[,!]|\.\.\.)\s+/), line = (list) => { h.textContent = ''; for (const x of list) el('span', null, h, x); };
      while (cut.length > 2) { const i = cut[0].length + cut[1].length <= cut[1].length + cut[2].length ? 0 : 1; cut.splice(i, 2, cut[i] + ' ' + cut[i + 1]); }      // 제목은 두 줄까지다
      line(cut);
      if (cut.length > 1) kit.onLay(() => { line(cut); if ([...h.children].reduce((n, x) => n + Math.round(x.offsetHeight / (parseFloat(getComputedStyle(x).lineHeight) || 1)), 0) > 2) line([text]); });
      const p = el('p', null, f, clean(a.body));
      if (big && a.more) el('p', 'cr-news-more', f, clean(a.more));
      if (weekly) el('span', 'k2-sm', f.lastChild, t(a.fmt === 'N2' ? 'career.news.by2' : 'career.news.by'));
      turn();
    },
  });
}
