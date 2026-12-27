// src/ui/screens/career_league.js — '리그' 탭: 순위표 · 일정 · 득점과 도움 · 스카우트 보고서 · 지난 기사 (docs/CAREER_SPEC.md 6.3 · 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 첫 쪽에 순위표 전체와 득점 · 도움 셋, 이번 라운드가 함께 있다. 쪽 이름은 결정 판 옆 아래에 있고, 고르면 바로 바뀐다.
// params = { state, page } → 'back' | 'tab.*' | 'play' | 'end' | { act: 'news', index }

import { t, clean } from '../text.js';
import { el, careerBar, leagueTable, game, tint, groundOf, crest } from './career_parts.js';
import { getClub, leagueOfTier, clubShort } from '../../data/career/leagues.js';
import { calendar, leaders, standings, seasonOver } from '../../career/season.js';
import { scoutReport } from '../../career/transfer.js';
import { renderArticle } from '../../career/news.js';
import { popText, scoutLine } from '../career_view.js';
import { rareFont } from '../rarefont.js';

const PAGES = ['table', 'fixtures', 'goals', 'scout', 'news'];
const head = (box, text) => el('h3', 'cr-lg-h', box, text);

/** 득점(g) · 도움(a) 순위 n 줄. big = 막대와 팀 이름까지 */
function lead(kit, box, st, kind, n, big) {
  head(box, t(kind === 'g' ? 'career.league.goals' : 'career.league.assists'));
  const list = leaders(st, kind, n);
  if (list.length > n) list.splice(n - 1, 1);                 // 순위 밖의 나는 맨 끝 줄로
  if (!list.length) el('p', 'cr-none', box, t('career.league.none'));
  for (const x of list) {
    const c = getClub(x.club), r = el('div', 'cr-ld' + (x.me ? ' cr-ld-me' : '') + (big ? ' cr-ld-big' : ''), box);
    if (big) el('span', 'k2-num cr-ld-n', r, String(x.rank));
    r.appendChild(crest(c, 'cr-ld-crest'));
    el('b', null, r, x.name);
    rareFont(kit.ctx, x.name);
    if (big) { el('span', 'k2-sm', r, clubShort(c)); kit.meter(r, x.n / list[0].n, 0, 'cr-ld-m'); }
    el('b', 'k2-num cr-ld-v', r, String(x.n));
  }
}

function tablePage(kit, box, st) {
  leagueTable(kit, el('div', 'cr-lg-l', box), st, standings(st), true);
  const R = el('div', 'cr-lg-r', box);
  lead(kit, R, st, 'g', 3);
  lead(kit, R, st, 'a', 3);
  const all = calendar(st), k = Math.min(st.season.round, all.length - 1);
  head(R, t('career.hub.round', { n: k + 1 }));
  for (const f of all[k]) if (!f.mine) game(R, f);
}

function fixturesPage(box, st) {
  calendar(st).forEach((round, k) => {
    const c = el('div', 'cr-rd' + (k === st.season.round ? ' cr-rd-now' : ''), box);
    head(c, t('career.hub.round', { n: k + 1 }));
    for (const f of round) game(c, f);
  });
}

function scoutPage(kit, box, st) {
  const s = scoutReport(st);
  const L = el('div', 'cr-sc-l', box), R = el('div', 'cr-sc-r', box);
  el('p', 'cr-sc-lead', L, seasonOver(st) ? t('career.goal.wait') : s.ready ? scoutLine(s) : t('career.scout.early'));
  const row = (label, v, need, ready, fmt = (x) => String(Math.floor(x))) => {
    const r = el('div', 'cr-sc-row', L), h = el('div', 'cr-sc-h', r), fine = ready && v >= need;
    el('span', null, h, label);
    el('span', 'k2-sm' + (fine ? ' cr-up' : ''), h, fine ? t('career.scout.ok') : t('career.scout.need', { n: need }));
    el('b', 'k2-num', h, ready ? fmt(v) : '-');
    const m = kit.meter(r, ready ? v / 100 : 0);
    el('u', null, m.el).style.setProperty('left', `${need}%`);
  };
  row(t('career.scout.rep'), s.rep, s.repNeed, s.ready);
  row(t('career.scout.pop'), s.pop, s.popNeed, true, popText);
  el('p', 'cr-sc-tip', L, t('career.scout.title'));
  if (s.skipOpen) el('p', 'cr-sc-tip', L, t('career.scout.skip', { n: s.skipRep }));
  head(R, t('career.scout.lead'));
  const g = el('div', 'cr-sc-clubs', R);
  for (const id of st.leagues[leagueOfTier(st.club.tier + 1)[0].id].clubs) { const c = getClub(id), x = el('div', null, g); x.appendChild(crest(c, 'cr-sc-crest')); el('span', null, x, clubShort(c)); }
}

export default function careerLeague(ui, { state: st, page: want = 'table' }) {
  const list = PAGES.filter((p) => p !== 'scout' || scoutReport(st).open);      // 위 무대가 없는 리그에는 지켜보는 팀도 없다
  const page = list.includes(want) ? want : 'table';
  const over = seasonOver(st);
  return ui.screen({
    k2: 'dense', name: 'career_league', cls: 'cr-league', back: 'back', focusKey: 'p.' + page,
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, getClub(st.club.id));
      careerBar(kit, st, { tab: 'league' });
      const boxes = {}, news = [];
      for (const p of list) boxes[p] = el('div', 'cr-page cr-page-' + p, s);
      tablePage(kit, boxes.table, st);
      fixturesPage(boxes.fixtures, st);
      for (const k of ['g', 'a']) lead(kit, el('div', 'cr-lg-half', boxes.goals), st, k, 8, true);
      if (boxes.scout) scoutPage(kit, boxes.scout, st);

      // 지난 기사: 새 것부터 열두 장, 그 옆에 지난 라운드의 결과
      const all = st.news.map((a, index) => ({ a, index })).reverse().slice(0, 12);
      if (!all.length) el('p', 'cr-none', boxes.news, t('career.league.none'));
      const nl = kit.list('cr-news-list', { parent: boxes.news, go: true });
      for (const { a, index } of all) {
        const r = renderArticle(a);
        const it = kit.row(nl, { key: 'n.' + index, value: { act: 'news', index } });
        el('span', 'k2-sm', it.el, `${r.paper}, ${t('career.hub.season', { n: r.season })}`);
        el('b', null, it.el, clean(r.head));
        it.el.dataset.label = clean(r.head);
        news.push(it);
      }
      const k = st.season.round - 1;
      if (k >= 0) { const w = el('div', 'cr-lg-r', boxes.news); head(w, t('career.league.last', { n: k + 1 })); for (const f of calendar(st)[k]) game(w, f); }

      const nav = el('div', 'cr-pages', s);
      const show = (id) => { for (const p of list) boxes[p].hidden = p !== id; for (const it of news) it.hidden = id !== 'news'; };
      const g = kit.group(nav, { axis: 'x', follow: true, sfx: 'ui_switch', onPick: (i, it, quiet) => { show(list[i]); if (!quiet) kit.play(boxes[list[i]], 'fade'); } });
      for (const p of list) kit.item(el('button', 'k2-sub cr-navb', nav, t(p === 'goals' ? 'career.league.lead' : 'career.league.' + p)), { group: g, key: 'p.' + p });
      kit.act(over ? t('career.hub.toEnd') : t('career.hub.go'), { key: 'go', value: over ? 'end' : 'play' }).el.classList.add('cr-btn-main');
      show(page);
    },
  });
}
