// src/ui/screens/career_hub.js — 도전 모드 허브의 '운동장' 탭과 도전 모드 설정 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 스페셜 미션이 걸린 경기면 금색 띠와 일정의 금색 칸이 먼저 알린다.
// 뒤 그림이 우리 동네 운동장이고 리그가 오르면 자란다. 왼쪽에 다음 상대가 가장 크고, 가운데 내 유니폼, 오른쪽에 순위표. 들어오자마자 결정 한 번이면 경기 전 화면이다.
// params = { state, memory(저장되지 않는 곳) } → 'play' | 'end' | 'tab.player' | 'tab.league' | 'style' | 'options' | 'news' | 'keep'(저장하기) | 'back'

import { t } from '../text.js';
import { el, num, careerBar, leagueTable, shirtOf, groundOf, tint, crest, clubName } from './career_parts.js';
import { getClub, clubLines } from '../../data/career/leagues.js';
import { preview } from '../../career/match.js';
import { fixtureAt, roundCount, seasonOver, rankOf, standings } from '../../career/season.js';
import { CB } from '../../data/career/career_balance.js';
import { scoutReport } from '../../career/transfer.js';
import { wantOf } from '../../career/style.js';
import { cardOf, rankText, goalText, scoutLine } from '../career_view.js';

/** 내 이번 시즌 한 줄: 포지션마다 세는 것이 다르다 */
export function recordLine(st) {
  const r = st.season.my.raw;
  if (!r.m) return t('career.look.rec.none');
  const s = t('career.look.rec.' + st.me.role, { m: r.m, g: r.g, a: r.a, st: r.st, sv: r.sv, p: r.p });
  return st.season.my.m ? `${s}, ${t('career.look.rate', { n: (st.season.my.rateSum / st.season.my.m).toFixed(1) })}` : s;
}

/** 일정 띠: 지난 경기는 결과(이기면 초록, 지면 빨강), 다음 경기는 하얀 칸 */
export function calendarStrip(parent, st) {
  const box = el('div', 'cr-cal', parent);
  const n = roundCount(st);
  for (let k = 0; k < n; k++) {
    const f = fixtureAt(st, k), r = st.season.results[k];
    const cell = el('div', 'cr-cd' + (r ? ' cr-cd-' + r[0].toLowerCase() : k === st.season.round ? ' cr-cd-now' : ''), box);
    el('span', null, cell, t(f.home ? 'career.cal.home' : 'career.cal.away'));
    cell.appendChild(crest(getClub(f.opp), 'cr-cd-crest'));
    el('b', 'k2-num', cell, r ? r.slice(1).replace('-', ':') : `${k + 1}R`);
    if (!r && k === st.season.round && st.quest && st.quest.on) cell.classList.add('cr-cd-sp');      // 스페셜 경기의 날
  }
  return box;
}

/** 두 줄로 크게 적는 이름 */
function twoLines(kit, parent, a, b) {
  const n = kit.enter(el('b', 'k2-cut cr-big', parent), 'left');
  n.append(a);
  if (b) n.append(document.createElement('br'), b);
  return n;
}

/** 상대의 승 무 패 */
const wdl = (st, id) => { const r = standings(st).find((x) => x.club === id); return r && r.p ? t('career.look.wdl', { w: r.w, d: r.d, l: r.l }) : ''; };

export default function careerHub(ui, { state: st, memory = false }) {
  const over = seasonOver(st);
  const pre = over ? null : preview(st);
  const me = getClub(st.club.id);
  return ui.screen({
    k2: 'dense', name: 'career_hub', cls: 'cr-hub', back: 'back', focusKey: 'go', onAlt: (kit) => kit.close('options'),
    build(s, kit) {
      kit.bg(groundOf(st.club.tier)).classList.add('cr-hub-bg');
      tint(s, me);
      careerBar(kit, st, { tab: 'home', memory, keep: true });
      if (pre) kit.after(1200, () => ui.warmMatch({ tier: st.club.tier }));      // 여기서 쉬는 동안 다음 경기의 것을

      // 다음 상대
      const L = el('div', 'cr-foe', s);
      if (pre) {
        const opp = getClub(pre.opp);
        const last = pre.round + 1 === roundCount(st);
        const eye = el('div', 'cr-foe-eye', L);
        el('span', null, eye, `${last ? `${t('career.hub.season', { n: st.season.n })} ${t('career.hub.last')}` : t('career.hub.season.now', { season: st.season.n, round: pre.round + 1 })}, ${t(pre.home ? 'career.look.homeGame' : 'career.look.awayGame')}`);
        if (pre.rival) el('b', 'cr-hot', eye, t('career.pre.rival'));
        twoLines(kit, L, ...clubLines(opp));
        const r = el('div', 'cr-foe-row', L);
        r.appendChild(crest(opp, 'cr-foe-crest'));
        const tx = el('div', null, r);
        const rec = st.season.round ? wdl(st, pre.opp) : '';
        el('b', null, tx, rankText(st, pre.ranks[1]) + (rec ? ', ' + rec : ''));
        el('span', 'k2-sm', tx, pre.crowd ? t('career.pre.crowd', { n: pre.crowd }) : t('career.pre.crowd0'));
      } else {
        el('div', 'cr-foe-eye', L, t('career.hub.season', { n: st.season.n }));
        twoLines(kit, L, t('career.look.final'), t('career.post.rank', { n: rankOf(st, st.club.id) }));
        const r = el('div', 'cr-foe-row', L);
        r.appendChild(crest(me, 'cr-foe-crest'));
        el('b', null, el('div', null, r), wdl(st, st.club.id));
      }
      // 감독님의 말씀이 있으면 그것을, 없으면 이번 시즌에 바라볼 것을
      const sp = pre && pre.special, tip = st.season.tip;
      const say = el('div', 'cr-aim' + (sp ? ' cr-aim-sp' : ''), L);
      if (sp) {
        const r = kit.enter(el('div', 'cr-spday', say), 'left');
        el('b', 'k2-cut', r, t('career.special.hub'));
        el('span', null, r, `${t(sp.key + '.who')}: ${t(sp.key + '.t')}`);
      }
      if (tip) {
        el('p', 'cr-tip-t', say, t('career.note.' + tip));
        kit.item(el('button', 'k2-item cr-link', say, t('career.tip.go')), { key: 'tip', value: 'options' });
      } else if (!sp) {
        const sc = scoutReport(st);
        el('span', 'k2-sm', say, t('career.goal.head'));
        el('p', null, say, sc.open ? scoutLine(sc) : goalText(st)[0]);
      }
      calendarStrip(L, st);

      // 내 유니폼
      const p = cardOf(st, false);
      const M = kit.enter(el('div', 'cr-hub-me', s), 'fade');
      shirtOf(kit, M, { club: me, name: p.name, no: p.no, w: kit.phone ? 200 : 236 });
      el('div', 'cr-hub-cap', M, t('career.look.role', { role: t('career.role.' + p.role), n: p.ovr }));

      // 순위
      const R = kit.enter(el('div', 'cr-hub-r k2-plate', s), 'right');
      leagueTable(kit, R, st, standings(st), false);
      const ld = el('div', 'cr-hub-rec', R);
      el('span', 'k2-sm', ld, t('career.look.mine'));
      el('b', null, ld, recordLine(st));

      kit.act(over ? t('career.hub.toEnd') : t('career.hub.go'), { key: 'go', value: over ? 'end' : 'play' }).el.classList.add('cr-next');
      const g = kit.subs([{ label: t('career.style.title'), key: 'style', value: 'style' }, ...(st.news.length ? [{ label: t('career.look.news'), key: 'news', value: 'news' }] : []), { label: t('career.look.opts'), key: 'opt', value: 'options' }]);
      g.items[g.items.length - 1].el.classList.add('cr-hub-opt');
      const want = wantOf(st), fresh = st.style.fresh.length;      // 살 수 있는 목표가 먼저, 그다음 새로 열린 것, 없으면 목표까지 남은 코인
      const shop = g.items[0].el, tell = want && want.ready ? t('career.style.ready') : fresh ? t('career.style.newN', { n: fresh }) : want && want.left ? t('career.style.toGo', { n: num(want.left) }) : '';
      shop.classList.add('cr-sub', 'cr-hub-shop');
      if (tell) el('i', fresh || (want && want.ready) ? 'cr-hot' : null, shop, tell);
    },
  });
}

/** 도전 모드 설정: 난이도 · 길이 · 자동 포인트. set(key, value) 은 바로 저장한다 */
export function careerOptions(ui, { state: st, set }) {
  return ui.screen({
    k2: 'dense', name: 'career_options', cls: 'cr-opts', back: 'back', focusKey: 'difficulty', onAlt: (kit) => kit.close('back', 'back'),
    build(s, kit) {
      kit.bg(groundOf(st.club.tier), 'deep');
      tint(s, getClub(st.club.id));
      kit.bar(t('career.opt.title'), { note: clubName(getClub(st.club.id)) }).querySelector('.k2-back').classList.add('cr-back');
      const list = kit.list('cr-opts-list');
      const row = (key, label, options) => {
        const it = kit.row(list, { key, label, choice: { options, at: Math.max(0, options.findIndex((o) => o.value === st.opts[key])), as: 'cells', onChange: (v) => set(key, v) } });
        for (const c of it.el.querySelectorAll('.k2-cell')) c.classList.add('cr-seg-cell');
      };
      row('difficulty', t('career.opt.diff'), [-1, 0, 1].map((v) => ({ value: v, label: t('career.opt.diff.' + v) })));
      row('lengthMul', t('career.opt.len'), CB.opts.lengths.map((v) => ({ value: v, label: t('career.opt.len.' + v) })));
      row('autoAp', t('career.opt.autoAp'), [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }]);
      const n = el('div', 'cr-opts-note', s);
      el('p', null, n, t('career.opt.same'));
      el('p', null, n, t('career.opt.note'));
      kit.act(t('common.ok'), { key: 'done', value: 'back', how: 'back' }).el.classList.add('cr-btn-main');
    },
  });
}
