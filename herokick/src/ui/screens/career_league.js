// src/ui/screens/career_league.js — '리그' 탭: 순위표 · 일정 · 득점과 도움 · 스카우트 보고서 · 지난 기사 (docs/CAREER_SPEC.md 6.3 · 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 첫 쪽에 순위표 전체와 득점 · 도움 셋, 이번 라운드가 함께 있다. 쪽 이름은 결정 판 옆 아래에 있고, 고르면 바로 바뀐다.
// 열두 구단의 리그에서는 표의 줄이 낮아지고, 긴 일정은 이 탭 안에서만 굴러간다. 일정 쪽에 대진표로 가는 단추가 있다 (TOP_SPEC 11.3).
// params = { state, page } → 'back' | 'tab.*' | 'play' | 'end' | { act: 'news', index }

import { t, clean } from '../text.js';
import { el, careerBar, leagueTable, game, tint, groundOf, crest, cupMark, cupRound, jump, openBoard } from './career_parts.js';
import { getClub, getLeague, leagueOfTier, clubShort, leagueTag } from '../../data/career/leagues.js';
import { SB } from '../../data/career/season_balance.js';
import { calendar, leaders, standings, seasonOver, myLeague } from '../../career/season.js';
import { leagueOf } from '../../career/gen.js';
import { cupBoard } from '../../career/cup.js';
import { scoutReport, wishOf, threeOf } from '../../career/transfer.js';
import { wishText } from './career_sign.js';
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

/** 이번 시즌의 약속 한 칸: 무엇을, 어디까지, 지키면 무엇을 */
export function wishRow(ctx, box, st) {
  const w = wishOf(st);
  if (!w) return false;
  const x = wishText(w.id, { club: st.club.id, tier: st.club.tier, three: threeOf(st) }, st.me.role), r = el('div', 'cr-wishrow cr-wishrow-' + w.state, box), h = el('p', null, r), b = el('p', null, r);
  el('span', null, h, t('career.wish.tab'));
  el('i', null, h, w.state === 'on' ? x.prize : t(w.state === 'ok' ? 'career.wish.done' : 'career.wish.lost'));
  el('b', null, b, x.text);
  el('b', 'k2-num', b, ['V01', 'V05', 'V10', 'V13'].includes(w.id) ? (w.now ? t('career.post.rank', { n: w.now }) : '') : w.id === 'V06' ? (w.now ? t('career.post.win') : '') : t('career.mis.count', { have: Math.min(w.now, w.need), need: w.need }));
  rareFont(ctx, x.text);
  return true;
}

function tablePage(kit, box, st) {
  const rows = standings(st), W = el('div', 'cr-lg-l', box), tr = leagueTable(kit, W, st, rows, true).body.children, lg = myLeague(st), n = rows.length;
  // 1위의 금색, 올라가는 자리 아래의 초록 선, 내려가는 자리 위의 붉은 선. 위나 아래의 리그가 없으면 그 선도 없다
  tr[0].classList.add('cr-tr-top');
  if (lg.up) tr[(SB.moves[lg.tier] || 1) - 1].classList.add('cr-tr-up');
  if (lg.down) tr[n - (SB.moves[lg.tier - 1] || 1)].classList.add('cr-tr-down');
  if (n > 8) { box.classList.add('cr-lg-12'); const me = tr[rows.findIndex((r) => r.club === st.club.id)]; box.view = () => { W.scrollTop = Math.max(0, me.offsetTop - (W.clientHeight - me.offsetHeight) / 2); }; }      // 넘치는 화면에서는 내 줄이 가운데에 온다
  const R = el('div', 'cr-lg-r', box);
  const tight = wishRow(kit.ctx, R, st) && kit.phone;
  lead(kit, R, st, 'g', 3);
  lead(kit, R, st, 'a', 3);
  if (tight) return;      // 낮은 화면: 이번 라운드는 바로 옆 쪽에 있다
  const all = calendar(st), k = Math.min(st.season.round, all.length - 1);
  head(R, t('career.hub.round', { n: k + 1 }));
  for (const f of all[k]) if (!f.mine) game(R, f);
}

/** 일정: 라운드마다 한 칸, 마지막 칸은 골이야컵(내 경기와 대진표로 가는 단추) → 누르는 칸들 */
function fixturesPage(kit, box, st) {
  const all = calendar(st);
  all.forEach((round, k) => {
    const c = el('div', 'cr-rd' + (k === st.season.round ? ' cr-rd-now' : ''), box);
    head(c, t('career.hub.round', { n: k + 1 }));
    for (const f of round) game(c, f);
  });
  if (all[0].length > 4) box.classList.add('cr-fx-12', 'k2-list-long');
  const now = box.children[Math.min(st.season.round, all.length - 1)];
  box.view = () => { box.scrollTop = Math.max(0, now.offsetTop - 8); };
  const early = st.club.tier < SB.cup.from, board = early ? null : cupBoard(st);
  if (!early && !board) return [];
  const c = el('div', 'cr-rd cr-rd-cup', box), h = head(c, t('career.cup.name'));
  h.prepend(cupMark('cr-eye-mark', true));
  if (early) { el('p', 'cr-none', c, t('career.cup.locked')); return []; }
  board.cols.forEach((col, stage) => {
    const x = col.find((y) => y.home === st.club.id || y.away === st.club.id);
    if (!x || !x.home || !x.away) return;
    const lg = getLeague(leagueOf(st, x.home === st.club.id ? x.away : x.home)), other = lg && lg.id !== myLeague(st).id;
    el('p', 'cr-rd-stage', c, cupRound(stage) + (other ? `, ${leagueTag(lg)}` : ''));      // 다른 리그에서 온 상대이면 그 리그의 이름까지
    game(c, { ...x, mine: true });
  });
  const b = el('button', 'k2-sub cr-rd-board', c, t('career.cup.board'));
  return [kit.item(b, { key: 'board', value: 'board' })];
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

export default async function careerLeague(ui, { state, page = 'table' }) {
  let o = { state, page: jump.league || page };
  jump.league = '';
  for (;;) {
    const v = await league(ui, o);
    if (v !== 'board') return v;
    await openBoard(ui, state);
    o = { state, page: 'fixtures', focus: 'board' };
  }
}

function league(ui, { state: st, page: want, focus = '' }) {
  const list = PAGES.filter((p) => p !== 'scout' || scoutReport(st).open);      // 위 무대가 없는 리그에는 지켜보는 팀도 없다
  const page = list.includes(want) ? want : 'table';
  const over = seasonOver(st);
  let long = null;
  return ui.screen({
    k2: 'dense', name: 'career_league', cls: 'cr-league', back: 'back', focusKey: focus || 'p.' + page,
    onNav: (dir) => {                                          // 굴러가는 쪽에서는 위아래 글쇠가 그 쪽을 굴린다
      const b = dir === 'up' || dir === 'down' ? long && !long.hidden && long.scrollHeight > long.clientHeight + 2 ? long : null : null, was = b ? b.scrollTop : 0;
      if (b) b.scrollTop += (dir === 'up' ? -0.6 : 0.6) * b.clientHeight;
      return !!b && Math.abs(b.scrollTop - was) > 1;
    },
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, getClub(st.club.id));
      careerBar(kit, st, { tab: 'league' });
      const boxes = {}, news = [];
      for (const p of list) boxes[p] = el('div', 'cr-page cr-page-' + p, s);
      tablePage(kit, boxes.table, st);
      const cup = fixturesPage(kit, boxes.fixtures, st);
      long = boxes.fixtures;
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
      let seen = page;
      const look = () => { const b = boxes[seen]; if (b.view) b.view(); };                // 굴러가는 쪽은 보일 때마다 지금의 자리에서
      const show = (id) => { for (const p of list) boxes[p].hidden = p !== id; for (const it of news) it.hidden = id !== 'news'; for (const it of cup) it.hidden = id !== 'fixtures'; seen = id; look(); };
      const g = kit.group(nav, { axis: 'x', follow: true, sfx: 'ui_switch', onPick: (i, it, quiet) => { show(list[i]); if (!quiet) kit.play(boxes[list[i]], 'fade'); } });
      for (const p of list) kit.item(el('button', 'k2-sub cr-navb', nav, t(p === 'goals' ? 'career.league.lead' : 'career.league.' + p)), { group: g, key: 'p.' + p });
      kit.act(over ? t('career.hub.toEnd') : t('career.hub.go'), { key: 'go', value: over ? 'end' : 'play' }).el.classList.add('cr-btn-main');
      show(page);
      kit.onLay(look);
    },
  });
}
