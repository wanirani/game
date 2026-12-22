// src/ui/screens/career_news.js — 환영 기사 (docs/CAREER_SPEC.md 6.8). 담당 ui.
// N0 아파트 게시판 전단: 코르크 판에 압정 넷, 조금씩 기운 줄, 색연필 밑줄, 아래에 떼어 가는 쪽지.  N1 지역 주간지: 흑백 1단, 망점 사진, 동네 광고.
// 이적 뒤에는 4초 보이고 저절로 넘어간다. 리그 탭에서 다시 볼 때(view)는 뒤로를 기다린다.
// params = { article, me, view, stop } → 'ok'

import { t, clean } from '../text.js';
import { el, clubName, paintClub, cue, timeline, gate, still, button } from '../kitx.js';
import { bust, crest, kitOf } from '../career_art.js';
import { getClub } from '../../data/career/leagues.js';
import { renderArticle } from '../../career/news.js';
import { buildOf } from '../../career/attrs.js';

const SHOW_MS = 4000;

function photo(parent, me, club, cls) {
  const p = paintClub(el('div', 'cr-photo ' + cls, parent), club);
  p.appendChild(bust(me.look, kitOf(club), { build: buildOf(me.h, me.w) }));
  return p;
}

/** N0: 전단 한 장 */
function flyer(host, a, me, club) {
  const board = el('div', 'cr-board', host);
  const other = (cls, text) => { const o = el('div', 'cr-other ' + cls, board); el('span', null, o, text); return o; };
  other('cr-other-a', a.side[0]);
  other('cr-other-b', a.side[1]);
  const p = el('div', 'cr-flyer', board);
  for (const k of ['a', 'b', 'c', 'd']) el('i', 'cr-pin cr-pin-' + k, p);
  const top = el('div', 'cr-flyer-top', p);
  el('span', null, top, a.paper);
  el('b', null, top, t('career.news.notice'));
  const h = el('div', 'cr-flyer-head', p);
  for (const w of clean(a.head).split(/(?<=[!,.])\s+/)) el('span', 'cr-flyer-line', h, w);
  const mid = el('div', 'cr-flyer-mid', p);
  photo(mid, me, club, 'cr-photo-copy');
  const tx = el('div', 'cr-flyer-body', mid);
  for (const line of clean(a.body).split(/(?<=\.)\s+/)) el('p', null, tx, line);
  const sg = el('div', 'cr-flyer-from', tx);
  sg.appendChild(crest(club, 'cr-flyer-crest'));
  el('span', null, sg, t('career.news.from', { club: clubName(club) }));
  const tabs = el('div', 'cr-tearoffs', p);
  for (let i = 0; i < 8; i++) el('span', i === 2 || i === 5 ? 'cr-torn' : '', tabs, club.nick);
}

/** N1: 주간지 한 면 */
function weekly(host, a, me, club) {
  const p = el('div', 'cr-weekly', host);
  const mast = el('div', 'cr-mast', p);
  el('span', 'cr-mast-side', mast, t('career.news.issue', { n: a.season * 7 + 12 }));
  el('b', 'cr-mast-name', mast, a.paper);
  el('span', 'cr-mast-side', mast, t('career.news.weekly'));
  const grid = el('div', 'cr-weekly-grid', p);
  const art = el('div', 'cr-weekly-main', grid);
  el('div', 'cr-weekly-kicker', art, t('career.news.kicker'));
  el('div', 'cr-weekly-head', art, clean(a.head));
  const row = el('div', 'cr-weekly-row', art);
  const fig = el('div', 'cr-weekly-fig', row);
  photo(fig, me, club, 'cr-photo-dots');
  el('div', 'cr-weekly-cap', fig, t('career.news.caption', { name: me.name, no: me.no }));
  const tx = el('div', 'cr-weekly-body', row);
  for (const line of clean(a.body).split(/(?<=[.다"])\s+(?=[가-힣"])/).reduce((o, x) => { if (o.length && (o[o.length - 1] + x).length < 60) o[o.length - 1] += ' ' + x; else o.push(x); return o; }, [])) el('p', null, tx, line);
  el('p', 'cr-weekly-by', tx, t('career.news.by'));
  const facts = el('div', 'cr-weekly-facts', tx);
  el('b', null, facts, t('career.news.facts'));
  for (const [k, v] of [['role', t('career.role.' + me.role)], ['foot', t('career.foot.' + me.foot)], ['body', `${me.h}cm ${me.w}kg`], ['no', t('career.sign.no.v', { n: me.no })]]) { const r = el('div', null, facts); el('span', null, r, t('career.news.f.' + k)); el('span', null, r, v); }
  const side = el('div', 'cr-weekly-side', grid);
  el('div', 'cr-weekly-sideh', side, t('career.news.town'));
  for (const [i, x] of a.side.entries()) { const ad = el('div', 'cr-ad cr-ad-' + i, side); el('b', null, ad, clean(x)); el('span', null, ad, t('career.news.ad.' + i)); }
  const box = el('div', 'cr-ad cr-ad-club', side);
  box.appendChild(crest(club, 'cr-ad-crest'));
  el('span', null, box, t('career.news.come', { nick: club.nick }));
}

export default function careerNews(ui, { article, me, view = false, stop = false }) {
  const a = renderArticle(article);
  const club = getClub(a.club);
  const open = gate(400);
  const wait = view || stop;
  // 기사는 그때의 이름과 번호로 보인다 (선수의 모습은 지금 것)
  const who = { ...me, name: article.slots.name, no: article.slots.no };
  return ui.screen({
    name: 'career_news', cls: 'cr-scr cr-news cr-news-' + a.fmt.toLowerCase(), back: view ? 'ok' : null, focusKey: 'ok',
    build(panel, kit) {
      const desk = el('div', 'cr-newsdesk', panel);
      (a.fmt === 'N0' ? flyer : weekly)(desk, a, who, club);
      const foot = el('div', 'cr-sign-foot', panel);
      const b = button(kit, foot, t(view ? 'common.back' : 'career.news.next'), { key: 'ok', main: true, cls: 'cr-sign-ok', onActivate: () => (open() ? 'ok' : undefined), sfx: 'ui_ok' });
      if (!wait) { const m = el('span', 'cr-auto', b.node); m.style.setProperty('--ms', SHOW_MS + 'ms'); }
      kit.root.addEventListener('pointerdown', (ev) => { if (!view && !ev.target.closest('button') && open()) kit.close('ok'); });
      timeline(kit, [[30, () => { desk.classList.add('cr-in'); cue(ui, 'paper'); }]]);
      if (!wait) setTimeout(() => kit.close('ok'), SHOW_MS + (still() ? 2000 : 0));
    },
  });
}
