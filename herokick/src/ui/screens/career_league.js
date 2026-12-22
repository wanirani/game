// src/ui/screens/career_league.js — '리그' 탭: 순위표, 일정, 득점 · 도움, 스카우트 보고서, 지난 기사 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 왼쪽 쪽 이름에 머물면 오른쪽이 바로 바뀐다(결정이 필요 없다). params = { state, page } → 'back' | 'tab.*' | { act: 'news', index }

import { t, clean } from '../text.js';
import { el, frame, plate, hints, meter } from '../kitx.js';
import { crest } from '../career_art.js';
import { getClub, leagueOfTier, clubsOf } from '../../data/career/leagues.js';
import { standings, calendar, leaders } from '../../career/season.js';
import { scoutReport } from '../../career/transfer.js';
import { renderArticle } from '../../career/news.js';
import { headOf } from '../career_view.js';
import { tableBox } from './career_hub.js';

const PAGES = ['table', 'fixtures', 'goals', 'scout', 'news'];

function fixtures(box, st) {
  const cal = calendar(st);
  const wrap = el('div', 'cr-fix', box);
  cal.forEach((round, k) => {
    const now = k === st.season.round;
    const c = el('div', 'cr-fix-r' + (now ? ' cr-fix-now' : ''), wrap);
    el('div', 'cr-fix-h', c, t('career.hub.round', { n: k + 1 }));
    for (const f of round) {
      const a = getClub(f.home), b = getClub(f.away);
      const l = el('div', 'cr-oth' + (f.mine ? ' cr-oth-me' : ''), c);
      el('span', 'cr-oth-a', l, a.nick);
      el('b', null, l, f.score ? `${f.score[0]} : ${f.score[1]}` : 'VS');
      el('span', 'cr-oth-b', l, b.nick);
    }
  });
}

function scorers(box, st) {
  const wrap = el('div', 'cr-lead', box);
  for (const kind of ['g', 'a']) {
    const col = el('div', 'cr-lead-col', wrap);
    el('div', 'cr-lead-h', col, t(kind === 'g' ? 'career.league.goals' : 'career.league.assists'));
    const list = leaders(st, kind, 8);
    if (!list.length) el('div', 'cr-none', col, t('career.league.none'));
    const top = list.length ? list[0].n : 1;
    for (const x of list) {
      const c = getClub(x.club);
      const r = el('div', 'cr-lead-r' + (x.me ? ' cr-tr-me' : ''), col);
      el('span', 'cr-lead-n', r, String(x.rank));
      r.appendChild(crest(c, 'cr-td-crest'));
      const w = el('span', 'cr-lead-w', r);
      el('span', 'cr-lead-name', w, x.name);
      el('span', 'cr-lead-club', w, c.nick);
      meter(r, x.n, top, 'cr-lead-m');
      el('b', 'cr-lead-v', r, String(x.n));
    }
  }
}

function scout(box, st) {
  const s = scoutReport(st);
  const w = el('div', 'cr-scout', box);
  el('div', 'cr-scout-lead', w, t(s.open ? 'career.scout.lead' : 'career.scout.end'));
  const row = (label, v, need, ready) => {
    const r = el('div', 'cr-scout-row', w);
    el('span', 'cr-scout-l', r, label);
    meter(r, ready ? v : 0, 100, 'cr-meter-big' + (ready && v >= need ? ' cr-meter-ok' : ''), need);
    el('b', 'cr-scout-v', r, ready ? String(Math.floor(v)) : '-');
    el('span', 'cr-scout-n' + (ready && v >= need ? ' cr-up' : ''), r, ready && v >= need ? t('career.scout.ok') : t('career.scout.need', { n: need }));
  };
  if (s.open) {
    row(t('career.scout.rep'), s.rep, s.repNeed, s.ready);
    row(t('career.scout.pop'), s.pop, s.popNeed, true);
    // 지켜보는 팀들
    const up = leagueOfTier(st.club.tier + 1)[0];
    const rowBox = el('div', 'cr-scout-clubs', w);
    for (const id of clubsOf(up.id)) { const c = getClub(id); const x = el('div', 'cr-scout-club', rowBox); x.appendChild(crest(c, 'cr-scout-crest')); el('span', null, x, c.nick); }
    const tips = el('div', 'cr-scout-tips', w);
    if (!s.ready) el('div', null, tips, t('career.scout.early'));
    el('div', null, tips, t('career.scout.title'));
    if (s.skipOpen) el('div', null, tips, t('career.scout.skip', { n: s.skipRep }));
  } else if (s.ready) row(t('career.scout.rep'), s.rep, Math.min(100, s.repNeed), true);
}

export default function careerLeague(ui, { state: st, page = 'table' }) {
  return ui.screen({
    name: 'career_league', cls: 'cr-scr cr-league', back: 'back', focusKey: 'p.' + page,
    build(panel, kit) {
      frame(ui, kit, headOf(st, 'league'));
      const body = el('div', 'cr-league-body', panel);
      const nav = el('div', 'cr-league-nav', body);
      const main = plate(body, 'cr-league-main');
      const boxes = {};
      const btn = {};
      const show = (id) => { for (const p of PAGES) { boxes[p].classList.toggle('ui-hidden', p !== id); btn[p].classList.toggle('cr-navb-on', p === id); } };
      for (const p of PAGES) {
        const b = el('button', 'cr-navb', nav, t(p === 'goals' ? 'career.league.lead' : 'career.league.' + p));
        b.type = 'button';
        btn[p] = b;
        boxes[p] = el('div', 'cr-page cr-page-' + p, main);
        kit.item(b, { key: 'p.' + p, onFocus: () => show(p), onActivate: () => undefined });
      }
      tableBox(boxes.table, st, standings(st), true);
      fixtures(boxes.fixtures, st);
      scorers(boxes.goals, st);
      scout(boxes.scout, st);
      const list = el('div', 'cr-clip', boxes.news);
      const all = st.news.map((a, index) => ({ a, index })).reverse().slice(0, 12);
      if (!all.length) el('div', 'cr-none', list, t('career.league.none'));
      for (const { a, index } of all) {
        const r = renderArticle(a);
        const b = el('button', 'cr-clip-i cr-clip-' + r.fmt.toLowerCase(), list);
        b.type = 'button';
        el('span', 'cr-clip-p', b, `${r.paper}, ${t('career.hub.season', { n: r.season })}`);
        el('span', 'cr-clip-h', b, clean(r.head));
        kit.item(b, { key: 'n.' + index, value: { act: 'news', index } });
      }
      show(page);
      hints(ui, kit, [[['prev', 'next'], t('career.hint.tab')]]);
    },
  });
}
