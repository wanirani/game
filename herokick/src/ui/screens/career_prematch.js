// src/ui/screens/career_prematch.js — 경기 전 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 왼쪽에 상대와 두 팀의 힘, 가운데 미션 셋, 오른쪽에 내 유니폼과 오늘의 다섯. 미션은 미리 골라져 있고 초점은 킥오프에 있다: 결정 한 번에 시작.
// 미션 줄은 머물면 골라지고, 누르면 초점을 킥오프로 돌려준다. params = { state } → { act: 'go' | 'back' | 'options', mission }

import { t } from '../text.js';
import { el, careerBar, shirtOf, tint, crest, num, reel, groundOf } from './career_parts.js';
import { getClub, clubLines } from '../../data/career/leagues.js';
import { preview } from '../../career/match.js';
import { SLOT_ROLES } from '../../career/gen.js';
import { cardOf, rankText } from '../career_view.js';
import { rareFont } from '../rarefont.js';

const BARS = ['attack', 'defense', 'speed', 'tech', 'special'];

export default function careerPrematch(ui, { state: st }) {
  const p = preview(st);
  const me = getClub(st.club.id), opp = getClub(p.opp);
  let list = null;
  return ui.screen({
    k2: 'dense', name: 'career_prematch', cls: 'cr-prem', back: { act: 'back' }, focusKey: 'go',
    onNav: (dir) => { if (dir !== 'prev' && dir !== 'next') return false; const n = list.items.length; list.choose((list.at + (dir === 'next' ? 1 : n - 1)) % n); return true; },
    build(s, kit) {
      kit.bg(groundOf(st.club.tier)).classList.add('cr-prem-bg');
      tint(s, me);
      careerBar(kit, st, { note: `${t('career.hub.round', { n: p.round + 1 })}, ${p.venue || t('career.pre.venue', { city: (p.home ? me : opp).city })}` });

      // 상대와 두 팀의 힘
      const L = kit.enter(el('div', 'cr-pre-l', s), 'left');
      const eye = el('div', 'cr-foe-eye', L);
      el('span', null, eye, t(p.home ? 'career.look.homeGame' : 'career.look.awayGame'));
      if (p.rival) el('b', 'cr-hot', eye, t('career.pre.rival'));
      const o = el('div', 'cr-pre-foe', L);
      o.appendChild(crest(opp, 'cr-pre-crest'));
      const nm = el('div', null, o);
      for (const x of clubLines(opp)) if (x) el('b', 'k2-cut', nm, x);
      el('p', 'cr-pre-sub', L, `${rankText(st, p.ranks[1])}, ${p.crowd ? t('career.pre.crowd', { n: num(p.crowd) }) : t('career.pre.crowd0')}`);
      const cmp = el('div', 'cr-cmp', L), rl = reel(kit);
      const row = (name, a, b, mine, up) => {
        const r = el('div', 'cr-cmp-r', cmp), x = el('b', 'k2-num' + (a >= b ? '' : ' cr-cmp-less'), r, String(a));
        const ma = kit.meter(r, 0, 0, 'k2-meter-r cr-cmp-a');
        el('span', null, r, name);
        const mb = kit.meter(r, 0, 0, 'cr-cmp-b');
        el('b', 'k2-num' + (b >= a ? '' : ' cr-cmp-less'), r, String(b));
        if (mine !== undefined) el('u', null, ma.el).style.setProperty('right', `${(mine / 99 * 100).toFixed(1)}%`);      // 내 선수의 자리
        if (up > 0) { el('i', 'k2-num cr-cmp-up', r, '+' + up); x.classList.add('cr-cmp-rose'); }
        rl.at(120, () => rl.sweep(320, (k) => { ma.set(a / 99 * k); mb.set(b / 99 * k); }));
      };
      row(t('career.look.ovr'), p.ovr[0], p.ovr[1]);
      for (const k of BARS) if (p.bars[0][k] || p.bars[1][k]) row(t('career.bar.' + k), p.bars[0][k], p.bars[1][k], p.mine[k], p.was ? p.bars[0][k] - p.was.team[k] : 0);

      // 미션 셋
      const M = el('div', 'cr-mis', s);
      el('h3', 'cr-lg-h', M, t('career.pre.mission'));
      const gain = el('p', 'cr-mis-gain', s);
      list = kit.list('cr-mis-list', { parent: M, pick: true, onPick: (i) => { gain.textContent = `${t('career.pre.rewardHead')} ${t('career.pre.reward', p.missions[i].reward)}`; } });
      p.missions.forEach((m, i) => {
        const it = kit.row(list, { key: 'm' + i, press: () => { kit.focusOn(go, true); }, sfx: '' });
        it.el.classList.add('cr-ticket');
        el('span', 'k2-num cr-ticket-n', it.el, String(i + 1));
        const tx = el('span', 'cr-ticket-t', it.el);
        el('b', null, tx, t(m.key, { n: m.n }));
        el('span', 'k2-sm', tx, `${m.hard ? t('career.pre.hard') + ', ' : ''}${t('career.pre.coin', { n: m.reward.coin })}`);
        it.el.dataset.label = t(m.key, { n: m.n });
      });
      list.mark(p.pick, true);

      // 내 유니폼과 오늘의 다섯
      const c = cardOf(st, false);
      const R = kit.enter(el('div', 'cr-pre-r', s), 'right');
      shirtOf(kit, R, { club: me, name: c.name, no: c.no, w: kit.phone ? 100 : 172 });
      const five = el('div', 'cr-five', R);
      p.squads[0].forEach((d, i) => {
        const f = el('div', i === p.mySlot ? 'cr-five-me' : null, five);
        el('span', null, f, SLOT_ROLES[i]);
        el('b', null, f, d.name);
        rareFont(ui.ctx, d.name);
      });

      // 감독님의 말씀, 없으면 막대의 하얀 금이 무엇인지
      const rise = p.was ? Object.keys(p.mine).reduce((n, k) => n + Math.max(0, p.mine[k] - p.was.mine[k]), 0) : 0;
      const say = el('div', 'cr-pre-say', s), tip = st.season.tip;
      if (tip) { el('p', 'cr-tip-t', say, t('career.note.' + tip)); kit.item(el('button', 'k2-item cr-link', say, t('career.tip.go')), { key: 'tip', value: { act: 'options' } }); }
      else { el('u', null, say); el('p', null, say, t(rise ? 'career.pre.key.up' : 'career.pre.key')); }
      const go = kit.act(t('career.pre.go'), { key: 'go', press: () => ({ act: 'go', mission: list.at }), sfx: 'ui_start' });
      go.el.classList.add('cr-kick');
    },
  });
}
