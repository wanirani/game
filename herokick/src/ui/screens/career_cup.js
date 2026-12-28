// src/ui/screens/career_cup.js — 골이야컵의 대진표와 우승 장면 (docs/TOP_SPEC.md 3.8 · 11.4 · 16.4). 담당 라(화면).
//# allFunctionsCalledOnLoad
// 이 파일은 늦게 받는다: 흐름은 src/ui/career.js 의 cupScreens, 구단 화면과 리그 탭은 career_parts.js 의 openBoard 가 처음 열 때 받는다. 바로 들이는 화면은 없다.
// 왼쪽에서 오른쪽으로 8강 넷 · 4강 둘 · 결승 하나. 진 구단은 색이 빠지고 이긴 구단만 색이 남는다. 아직 오지 않은 날의 칸은 비어 있고 언제 열리는지만 적는다.

import { t } from '../text.js';
import { el, careerBar, crest, tint, groundOf, cupMark, cupRound, shirtOf, gate, cue, pop, reel, anim, stillMode, calmMode, say } from './career_parts.js';
import { getClub, getLeague, clubShort, clubName, leagueTag } from '../../data/career/leagues.js';
import { leagueOf } from '../../career/gen.js';
import { cupBoard, calendarOf } from '../../career/cup.js';
import { cardOf, wornKit } from '../career_view.js';
import { rareFont } from '../rarefont.js';
import { prizeText } from './career_prematch.js';

/** 대진표를 그린다. league(id) → 다른 리그에서 온 구단의 리그 이름 | '' → { el, cols: 줄마다의 상자 } */
function drawBoard(kit, parent, board, me, league) {
  const B = el('div', 'cr-cup', parent);
  const cols = board.cols.map((col, c) => {
    const box = el('div', `cr-cup-col cr-cup-c${c}`, B);
    el('h3', 'cr-cup-h', box, cupRound(c));
    for (const x of col) {
      const n = el('div', 'cr-cup-tie' + (x.home === me || x.away === me ? ' cr-cup-mine' : ''), box);
      [x.home, x.away].forEach((id, i) => {
        const l = el('div', 'cr-cup-side', n);
        if (!id) return;
        const club = getClub(id), lg = league(id);
        l.appendChild(crest(club, 'cr-cup-crest'));
        const name = el('span', null, l, clubShort(club));
        rareFont(kit.ctx, clubShort(club));
        if (id === me) l.classList.add('cr-cup-me');
        if (lg) el('i', null, name, lg);
        el('b', 'k2-num', l, x.open && x.score ? String(x.score[i]) : '');
        if (x.open && x.win && x.win !== id) l.classList.add('cr-cup-out');
      });
    }
    return box;
  });
  return { el: B, cols };
}

/** 아직 오지 않은 날의 말: '4라운드가 끝나면 열립니다.' */
const waitText = (st, stage) => {
  const all = calendarOf(st), i = all.findIndex((d) => d.kind === 'cup' && d.stage === stage), n = i < 0 ? 0 : all.slice(0, i).filter((d) => d.kind === 'league').length;
  return n > st.season.round ? t('career.cup.board.wait', { n }) : '';
};

/** 대진표. params = { state } → 'back' */
export async function careerCup(ui, { state: st }) {
  const board = cupBoard(st), me = getClub(st.club.id);
  if (!board) return 'back';
  await ui.screen({
    k2: 'dense', name: 'career_cup', cls: 'cr-cupw', back: 'back', focusKey: 'ok',
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, me);
      careerBar(kit, st, { note: t('career.cup.name') });
      const home = st.club.tier;
      const b = drawBoard(kit, kit.enter(el('div', 'cr-cup-box', s), 'fade'), board, me.id, (id) => { const lg = getLeague(leagueOf(st, id)); return lg && lg.tier !== home ? leagueTag(lg) : ''; });
      board.cols.forEach((col, c) => { const w = col.every((x) => !x.open) ? waitText(st, c) : ''; if (w) el('i', 'cr-cup-when', b.cols[c].firstChild, w); });
      const last = board.cols[2][0], won = last.open && last.win === me.id;
      const M = el('div', 'cr-cup-prize' + (won ? ' cr-cup-lit' : ''), b.el);
      M.appendChild(cupMark(''));
      if (last.open && last.win) { const c = getClub(last.win); el('b', 'k2-cut', M, clubShort(c)); el('span', null, M, t('career.cup.r.3')); }
      const f = el('p', 'cr-foot-l', s), w = el('span', null, f);
      for (const x of [t('career.cup.about'), ...(st.season.cup.end === null ? [prizeText(st)] : [])]) { el('span', 'cr-line', w, x); w.append(' '); }
      kit.act(t('common.ok'), { key: 'ok', value: 'back', how: 'back', sfx: 'ui_back' }).el.classList.add('cr-btn-main');
    },
  });
  return 'back';
}
export default careerCup;

/**
 * 컵 우승의 장면: 우리 유니폼 앞에 우승컵(ui/trophy.webp)이 0.26초에 내려앉고 이긴 글이 지나간다. params = { state(적용 뒤), report } → 'next'.
 * 저장은 이미 끝나 있다. 두드리면 넘어가고, 1면은 부른 쪽이 이어서 연다. 처음 0.5초의 누름은 흘린다
 */
export async function careerCupWin(ui, { state: st, report }) {
  const me = getClub(st.club.id), open = gate(500);
  await ui.screen({
    k2: 'dense', name: 'career_cup_win', cls: 'cr-cupwin', back: null, focusKey: 'next',
    build(s, kit) {
      kit.bg('night', 'deep');
      tint(s, me);
      const c = cardOf(st, false), rl = reel(kit);
      el('i', 'cr-cupwin-ray', el('div', 'cr-cupwin-sky', s));
      const M = el('div', 'cr-cupwin-me', s);
      shirtOf(kit, M, { club: me, gear: wornKit(st), name: c.name, no: c.no, w: kit.phone ? 218 : 280 });
      const cup = kit.pic(M, 'ui/trophy.webp', 'cr-cupwin-cup');
      const T = el('div', 'cr-cupwin-t', s);
      el('span', 'cr-hot', T, t('career.cup.day', { round: cupRound(2) }));
      const big = el('b', 'k2-cut', T, t('career.cup.win'));
      const sub = el('p', null, T, say('career.cup.win.sub', { club: clubName(me) }));
      rareFont(ui.ctx, clubName(me));
      if (report && report.score) { const r = el('p', 'cr-cupwin-s', T); r.append(clubShort(me), ' '); el('b', 'k2-num', r, `${report.score[0]} : ${report.score[1]}`); r.append(' ', clubShort(getClub(report.opp))); }
      const next = kit.act(t('career.award.next'), { key: 'next', press: () => (open() ? 'next' : undefined) });
      next.el.classList.add('cr-btn-main');
      // 두드리면 어디서나 넘어간다
      s.addEventListener('click', (ev) => { if (!ev.target.closest('button') && kit.alive()) kit.fire(next); });
      if (stillMode()) { cue(kit, 'cheer'); return; }
      for (const x of [cup, big, sub]) x.classList.add('cr-wait');
      const show = (x) => x.classList.remove('cr-wait');
      rl.at(220, () => {
        show(cup);
        const calm = calmMode(ui.ctx);
        const run = anim(cup, calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ translate: `0 ${(-260 * kit.U).toFixed(0)}px`, scale: '1.12', opacity: 0.2 }, { translate: '0 0', scale: '1', opacity: 1 }], { duration: 260, easing: calm ? 'linear' : 'cubic-bezier(.5,0,.9,.6)' });
        kit.after(250, () => { cue(kit, 'stamp'); cue(kit, 'cheer'); if (!calm) { anim(M, [{ translate: '0 0' }, { translate: `0 ${(7 * kit.U).toFixed(1)}px` }, { translate: '0 0' }], { duration: 150 }); } });
        return run;
      });
      rl.at(560, () => { show(big); pop(big, 1.7, 220); });
      rl.at(760, () => { show(sub); });
    },
  });
  return 'next';
}
