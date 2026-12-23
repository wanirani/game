// src/ui/screens/career_hub.js — 도전 모드 허브의 '운동장' 탭 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 다음 경기가 가장 크다: 들어오자마자 결정 한 번이면 경기 전 화면이다. params = { state, end(시즌이 끝났는가) }
// → 'play' | 'end' | 'tab.player' | 'tab.league' | 'options' | 'back'

import { t } from '../text.js';
import { el, frame, plate, soft, hints, navKeys, clubName, paintClub, meter, segments, button, num, tipLine } from '../kitx.js';
import { face as faceOf, crest } from '../career_art.js';
import { getClub } from '../../data/career/leagues.js';
import { preview } from '../../career/match.js';
import { fixtureAt, roundCount, seasonOver, rankOf, standings } from '../../career/season.js';
import { CB } from '../../data/career/career_balance.js';
import { scoutReport } from '../../career/transfer.js';
import { headOf, cardOf, xpOf, around, signed, rankText, popText, goalText, scoutLine } from '../career_view.js';

/** 순위표 (줄이 적은 것 · 온 것 모두). cols: 보일 칸 */
export function tableBox(parent, st, rows, full) {
  const tb = el('div', 'cr-table' + (full ? ' cr-table-full' : ''), parent);
  const line = (cls) => el('div', 'cr-tr ' + (cls || ''), tb);
  const H = line('cr-th');
  el('span', 'cr-td-rank', H, t('career.table.rank'));
  el('span', 'cr-td-club', H, t('career.table.club'));
  const cols = full ? [['p', 'career.table.p'], ['w', 'career.table.w'], ['d', 'career.table.d'], ['l', 'career.table.l'], ['gd', 'career.table.gd'], ['pts', 'career.table.pts']] : [['p', 'career.table.p'], ['pts', 'career.table.pts']];
  for (const [, k] of cols) el('span', 'cr-td', H, t(k));
  const begun = st.season.round > 0;                         // 아직 한 경기도 없으면 순위가 없다
  for (const r of rows) {
    const c = getClub(r.club);
    const mine = r.club === st.club.id;
    const L = line(mine ? 'cr-tr-me' : '');
    el('span', 'cr-td-rank', L, begun ? String(r.rank) : '-');
    const n = el('span', 'cr-td-club', L);
    n.appendChild(crest(c, 'cr-td-crest'));
    el('span', 'cr-td-name', n, full ? clubName(c) : c.nick);
    for (const [k] of cols) el('span', 'cr-td' + (k === 'pts' ? ' cr-td-pts' : ''), L, k === 'gd' ? signed(r.gd) : String(r[k]));
  }
  return tb;
}

/** 일정 띠: 지난 경기는 결과, 다음 경기는 크게 */
export function calendarStrip(parent, st) {
  const box = el('div', 'cr-cal', parent);
  const n = roundCount(st);
  for (let k = 0; k < n; k++) {
    const f = fixtureAt(st, k);
    const r = st.season.results[k];
    const now = k === st.season.round;
    const c = getClub(f.opp);
    const cell = el('div', 'cr-cal-i' + (r ? ' cr-cal-' + r[0].toLowerCase() : now ? ' cr-cal-now' : ''), box);
    el('span', 'cr-cal-n', cell, String(k + 1));
    cell.appendChild(crest(c, 'cr-cal-crest'));
    el('span', 'cr-cal-r', cell, r ? r.slice(1).replace('-', ':') : f.home ? t('career.cal.home') : t('career.cal.away'));
  }
  return box;
}

export default function careerHub(ui, { state: st, memory = false }) {
  const over = seasonOver(st);
  const pre = over ? null : preview(st);
  const me = myClubOf(st);
  return ui.screen({
    name: 'career_hub', cls: 'cr-scr cr-hub', back: 'back', focusKey: 'go',
    build(panel, kit) {
      if (ui.kx && ui.kx.art) ui.kx.art(ui.ctx, kit.root, 'career');
      const head = headOf(st, 'home');
      if (memory) head.chips.unshift(['warn', t('career.save.memory.short')]);
      frame(ui, kit, head);
      const body = el('div', 'cr-hub-body', panel);

      // 다음 경기
      const go = paintClub(el('button', 'cr-next', body), pre ? getClub(pre.opp) : me);
      go.type = 'button';
      el('div', 'cr-next-head', go, over ? t('career.hub.season', { n: st.season.n }) : t('career.hub.next'));
      if (pre) {
        const opp = getClub(pre.opp);
        const vs = el('div', 'cr-next-vs', go);
        const side = (c, tag) => { const b = el('div', 'cr-next-side', vs); b.appendChild(crest(c, 'cr-next-crest')); el('div', 'cr-next-name', b, c.nick); el('div', 'cr-next-tag', b, tag); };
        const rk = (i) => rankText(st, pre.ranks[i]);
        const home = pre.home ? [me, opp] : [opp, me];
        side(home[0], rk(pre.home ? 0 : 1));
        el('div', 'cr-next-x', vs, 'VS');
        side(home[1], rk(pre.home ? 1 : 0));
        const line = el('div', 'cr-next-line', go);
        el('span', null, line, pre.round + 1 === roundCount(st) ? t('career.hub.last') : t('career.hub.round', { n: pre.round + 1 }));
        el('span', null, line, pre.home ? t('career.pre.home') : t('career.pre.away'));
        if (pre.rival) el('span', 'cr-hot', line, t('career.pre.rival'));
        el('div', 'cr-next-go', go, t('career.hub.go'));
      } else {
        const r = rankOf(st, st.club.id);
        const vs = el('div', 'cr-next-vs cr-next-over', go);
        vs.appendChild(crest(me, 'cr-next-crest'));
        el('div', 'cr-next-rank', vs, t('career.end.rank', { n: r }));
        el('div', 'cr-next-go', go, t('career.hub.toEnd'));
      }
      kit.item(go, { key: 'go', main: true, value: over ? 'end' : 'play', sfx: 'ui_ok' });

      // 내 선수
      const p = cardOf(st, false);
      const mid = paintClub(plate(body, 'cr-hub-me'), me);
      const face = el('div', 'cr-hub-face', mid);
      face.appendChild(faceOf(ui, p, me));
      const o = el('div', 'cr-card-ovr', face);
      el('b', null, o, String(p.ovr));
      el('span', null, o, p.role);
      const nm = el('div', 'cr-hub-name', mid);
      el('b', null, nm, p.name);
      el('span', 'cr-hub-no', nm, String(p.no));
      const bars = el('div', 'cr-hub-bars', mid);
      const x = xpOf(st);
      const bar = (label, v, max, right, cls) => { const r = el('div', 'cr-bar', bars); el('span', 'cr-bar-l', r, label); meter(r, v, max, cls); el('span', 'cr-bar-r', r, right); };
      bar(t('career.hub.lv', { n: st.me.lv }), x.v, x.max, x.capped ? t('career.hub.full') : `${num(x.v)} / ${num(x.max)}`, 'cr-meter-xp');
      bar(t('career.hub.pop'), st.me.pop, CB.pop.max, popText(st.me.pop), 'cr-meter-pop');
      const sc = scoutReport(st);                              // 위에서 제안이 오려면: 지금 평판 / 필요한 평판
      if (sc.open) bar(t('career.scout.rep'), sc.ready ? sc.rep : 0, sc.repNeed, sc.ready ? `${Math.floor(sc.rep)} / ${sc.repNeed}` : `- / ${sc.repNeed}`, 'cr-meter-rep');
      const goal = el('div', 'cr-hub-goal', mid);              // 위가 열려 있으면 제안이 오는 길, 맨 위 리그면 이번 시즌의 목표
      if (sc.open) goal.textContent = scoutLine(sc);
      else { el('span', null, goal, t('career.goal.head')); el('b', null, goal, goalText(st)[0]); }
      const raw = st.season.my.raw;
      const stat = el('div', 'cr-hub-stat', mid);
      const big = (n, label) => { const b = el('div', 'cr-mini', stat); el('b', null, b, String(n)); el('span', null, b, label); };
      big(raw.m, t('career.table.p'));
      const keys = { FW: [['g', 'g'], ['a', 'a']], MF: [['g', 'g'], ['a', 'a']], DF: [['st', 'steal'], ['a', 'a']], GK: [['sv', 'sv'], ['p', 'p']] }[st.me.role];
      for (const [k, l] of keys) big(raw[k], t('career.post.' + l));
      big(raw.m ? (st.season.my.rateSum / st.season.my.m).toFixed(1) : '-', t('career.post.rate'));

      // 순위
      const right = el('div', 'cr-hub-right', body);
      const tb = plate(right, 'cr-hub-table', t('career.league.table'));
      tableBox(tb, st, innerHeight < 500 ? around(st, 5) : standings(st), false);      // 낮은 화면에서는 내 둘레 다섯 줄

      tipLine(kit, panel, st, () => 'options');
      const cal = plate(panel, 'cr-hub-cal');
      calendarStrip(cal, st);
      soft(ui, cal, 'alt', t('career.opt.title'), 'cr-hub-opt');
      navKeys(ui, kit, { alt: () => kit.close('options') });
      hints(ui, kit, [['alt', t('career.opt.title')], [['prev', 'next'], t('career.hint.tab')]]);
    },
  });
}
const myClubOf = (st) => getClub(st.club.id);

/** 도전 모드 설정: 난이도 · 길이 · 자동 포인트. set(key, value) 은 바로 저장한다 */
export function careerOptions(ui, { state: st, set }) {
  return ui.screen({
    name: 'career_options', cls: 'cr-scr cr-opts cr-soft-in', back: 'back', focusKey: 'done',
    build(panel, kit) {
      frame(ui, kit, { title: t('career.opt.title'), sub: t('career.opt.same') });
      const main = plate(panel, 'cr-opts-main');
      const row = (key, label, options) => segments(ui, kit, main, { key, label, value: st.opts[key], options, cls: 'cr-seg-row', onChange: (v) => set(key, v) });
      row('difficulty', t('career.opt.diff'), [-1, 0, 1].map((v) => ({ value: v, label: t('career.opt.diff.' + v) })));
      row('lengthMul', t('career.opt.len'), CB.opts.lengths.map((v) => ({ value: v, label: t('career.opt.len.' + v) })));
      const onOff = [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }];
      row('autoAp', t('career.opt.autoAp'), onOff);
      const foot = el('div', 'cr-foot', panel);
      el('div', 'cr-foot-note', foot, t('career.opt.note'));
      button(kit, foot, t('common.ok'), { key: 'done', main: true, value: 'back' });
      navKeys(ui, kit, { alt: () => kit.close('back') });
    },
  });
}
