// src/ui/screens/career_prematch.js — 경기 전 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 미션은 미리 골라져 있다: 킥오프까지 결정 한 번. params = { state } → { act: 'go' | 'back', mission }

import { t } from '../text.js';
import { el, frame, plate, navKeys, button, clubName, paintClub, cue, num } from '../kitx.js';
import { bust, crest, kitOf, luma } from '../career_art.js';
import { getClub } from '../../data/career/leagues.js';
import { preview } from '../../career/match.js';
import { SLOT_ROLES } from '../../career/gen.js';

const BARS = ['attack', 'defense', 'speed', 'tech', 'special'];
/** 흰 판 위의 막대 색: 너무 밝지 않은 구단 색. 상대가 비슷한 색이면 null → 스킨의 색 */
const barColor = (c) => c.colors.find((x) => luma(x) < 0.8 && luma(x) > 0.06) || null;
const near = (a, b) => !a || !b || [1, 3, 5].reduce((n, i) => n + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 120;

export default function careerPrematch(ui, { state: st }) {
  const p = preview(st);
  const me = getClub(st.club.id);
  const opp = getClub(p.opp);
  let pick = p.pick;
  return ui.screen({
    name: 'career_prematch', cls: 'cr-scr cr-prem', back: { act: 'back' }, focusKey: 'm' + pick,
    build(panel, kit) {
      const pic = el('div', 'cr-prem-bg', null);
      kit.root.insertBefore(pic, kit.root.firstChild);
      if (ui.kx) ui.kx.img(ui.ctx, `ui/pitch_${p.pitch}.webp`, 'cr-prem-img', pic);
      const venueClub = p.home ? me : opp;
      frame(ui, kit, { title: t('career.hub.round', { n: p.round + 1 }), sub: st.club.tier ? t('career.pre.venue1', { city: venueClub.city }) : t('career.pre.venue', { dong: venueClub.dong }), chips: [...(p.rival ? [['hot', t('career.pre.rival')]] : []), ['crowd', p.crowd ? t('career.pre.crowd', { n: num(p.crowd) }) : t('career.pre.crowd0')]] });

      const vs = el('div', 'cr-vs', panel);
      const side = (c, i, right) => {
        const b = paintClub(el('div', 'cr-vs-side' + (right ? ' cr-vs-r' : ''), vs), c);
        b.appendChild(crest(c, 'cr-vs-crest'));
        const tx = el('div', 'cr-vs-text', b);
        el('div', 'cr-vs-name', tx, clubName(c));
        const ln = el('div', 'cr-vs-line', tx);
        el('span', null, ln, t('career.post.rank', { n: p.ranks[i] }));
        el('span', null, ln, `${t('career.ovr')} ${p.ovr[i]}`);
        el('span', null, ln, (i === 0) === p.home ? t('career.cal.home') : t('career.cal.away'));
      };
      side(me, 0, false);
      el('div', 'cr-vs-x', vs, 'VS');
      side(opp, 1, true);

      const body = el('div', 'cr-prem-body', panel);
      const cmp = plate(body, 'cr-cmp');
      const tone = [barColor(me), barColor(opp)];
      if (near(tone[0], tone[1])) tone[1] = null;
      BARS.filter((k) => p.bars[0][k] || p.bars[1][k]).forEach((k, i) => {
        const a = p.bars[0][k], b = p.bars[1][k];
        const row = el('div', 'cr-cmp-row', cmp);
        row.style.setProperty('--i', String(i));
        const bar = (v, left, win) => {
          const n = el('span', 'cr-cmp-num' + (win ? ' cr-cmp-win' : ''), null, String(v));
          const m = el('span', 'cr-cmp-bar' + (left ? ' cr-cmp-l' : ''), null);
          m.style.setProperty('--v', String((v / 99).toFixed(3)));
          const c = tone[left ? 0 : 1];
          if (c) m.style.setProperty('--c', c);
          else m.classList.add(left ? 'cr-cmp-own' : 'cr-cmp-foe');
          row.append(...(left ? [n, m] : [m, n]));
        };
        bar(a, true, a > b);
        el('span', 'cr-cmp-name', row, t('career.bar.' + k));
        bar(b, false, b > a);
      });
      const five = el('div', 'cr-five', cmp);
      p.squads[0].forEach((d, i) => {
        const c = el('div', 'cr-five-i' + (i === p.mySlot ? ' cr-five-me' : ''), five);
        c.appendChild(bust(d.look, kitOf(me), { build: d.build }));
        el('div', 'cr-five-name', c, d.name);
        el('div', 'cr-five-role', c, SLOT_ROLES[i]);
      });

      const mis = plate(body, 'cr-mis', t('career.pre.mission'));
      const cards = p.missions.map((m, i) => {
        const b = el('button', 'cr-ticket', mis);
        b.type = 'button';
        el('span', 'cr-ticket-n', b, String(i + 1));
        el('span', 'cr-ticket-text', b, t(m.key, { n: m.n }));
        el('span', 'cr-ticket-on', b, t('career.pre.picked'));
        // 손가락 · 마우스로 누르면 고르기만 한다 (시작은 큰 단추). 키보드 · 패드는 결정 한 번에 킥오프
        b.addEventListener('click', (ev) => { ev.stopImmediatePropagation(); if (pick !== i) cue(ui, 'move'); kit.focus(i); }, true);
        kit.item(b, { key: 'm' + i, onFocus: () => { pick = i; paint(); }, onActivate: () => ({ act: 'go', mission: i }), sfx: 'ui_start' });
        return b;
      });
      const rw = el('div', 'cr-mis-reward', mis);
      el('span', 'cr-mis-rl', rw, t('career.pre.rewardHead'));
      el('span', null, rw, t('career.pre.reward', { xp: p.reward.xp, coin: p.reward.coin }));
      const paint = () => cards.forEach((c, i) => c.classList.toggle('cr-ticket-pick', i === pick));
      paint();
      button(kit, mis, t('career.pre.go'), { key: 'go', cls: 'cr-kick', onActivate: () => ({ act: 'go', mission: pick }), sfx: 'ui_start' });
      navKeys(ui, kit, { prev: () => step(-1), next: () => step(1) });
      function step(k) { kit.focus((pick + k + cards.length) % cards.length); cue(ui, 'move'); }
    },
  });
}
