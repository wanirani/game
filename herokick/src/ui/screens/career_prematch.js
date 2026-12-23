// src/ui/screens/career_prematch.js — 경기 전 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 미션은 미리 골라져 있고 초점은 킥오프에 있다: 결정 한 번에 시작. 미션 줄의 결정은 고르기만 하고 초점을 킥오프로 돌려준다. params = { state } → { act: 'go' | 'back' | 'options', mission }

import { t } from '../text.js';
import { el, frame, plate, navKeys, hints, button, clubName, paintClub, cue, num, tipLine } from '../kitx.js';
import { face, crest, luma } from '../career_art.js';
import { getClub } from '../../data/career/leagues.js';
import { preview } from '../../career/match.js';
import { SLOT_ROLES } from '../../career/gen.js';
import { resolveKits } from '../../data/index.js';
import { rankText } from '../career_view.js';

const BARS = ['attack', 'defense', 'speed', 'tech', 'special'];
/** 흰 판 위의 막대 색: 너무 밝지 않은 구단 색. 상대가 비슷한 색이면 null → 스킨의 색 */
const barColor = (c) => c.colors.find((x) => luma(x) < 0.8 && luma(x) > 0.06) || null;
const near = (a, b) => !a || !b || [1, 3, 5].reduce((n, i) => n + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 120;

export default function careerPrematch(ui, { state: st }) {
  const p = preview(st);
  const me = getClub(st.club.id);
  const opp = getClub(p.opp);
  let pick = p.pick;
  // 두 팀이 이 경기에서 정말 입는 색: 옷이 겹치면 상대가 둘째 옷을 입는다
  const worn = resolveKits(...[me, opp].map((c, i) => ({ id: c.id, colors: { primary: c.colors[0], secondary: c.colors[1], accent: c.colors[1] }, slots: p.squads[i].map((def) => ({ def })) })))
    .map((k) => ({ colors: [k.primary, k.secondary] }));
  return ui.screen({
    name: 'career_prematch', cls: 'cr-scr cr-prem', back: { act: 'back' }, focusKey: 'go',
    build(panel, kit) {
      const pic = el('div', 'cr-prem-bg', null);
      kit.root.insertBefore(pic, kit.root.firstChild);
      if (ui.kx) ui.kx.img(ui.ctx, 'ui/bg_career.webp', 'cr-prem-img', pic);      // 동네 운동장 (허브와 같은 그림이라 더 받지 않는다). 구장 그림(pitch_*)은 옛 장터라 맞지 않는다
      const venueClub = p.home ? me : opp;
      frame(ui, kit, { title: t('career.hub.round', { n: p.round + 1 }), sub: p.venue || t('career.pre.venue', { city: venueClub.city }), chips: [...(p.rival ? [['hot', t('career.pre.rival')]] : []), ['crowd', p.crowd ? t('career.pre.crowd', { n: num(p.crowd) }) : t('career.pre.crowd0')]] });

      const vs = el('div', 'cr-vs', panel);
      const side = (c, i, right) => {
        const b = paintClub(el('div', 'cr-vs-side' + (right ? ' cr-vs-r' : ''), vs), worn[i]);
        b.appendChild(crest(c, 'cr-vs-crest'));
        const tx = el('div', 'cr-vs-text', b);
        el('div', 'cr-vs-name', tx, clubName(c));
        const ln = el('div', 'cr-vs-line', tx);
        el('span', null, ln, rankText(st, p.ranks[i]));
        el('span', null, ln, `${t('career.ovr')} ${p.ovr[i]}`);
        el('span', null, ln, (i === 0) === p.home ? t('career.cal.home') : t('career.cal.away'));
      };
      side(me, 0, false);
      el('div', 'cr-vs-x', vs, 'VS');
      side(opp, 1, true);

      const body = el('div', 'cr-prem-body', panel);
      const cmp = plate(body, 'cr-cmp');
      const tone = worn.map(barColor);
      if (near(tone[0], tone[1])) tone[1] = null;
      const spare = tone[0] && !tone[1] && parseInt(tone[0].slice(1, 3), 16) > 150 && parseInt(tone[0].slice(3, 5), 16) < 110 ? 'cr-cmp-own' : 'cr-cmp-foe';      // 우리가 붉은 팀이면 상대는 파랑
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
          else m.classList.add(left ? 'cr-cmp-own' : spare);
          if (left && p.mine[k] !== undefined) {              // 내 선수의 자리, 그리고 지난 경기보다 오른 만큼
            el('i', 'cr-cmp-me', m).style.setProperty('--m', String((p.mine[k] / 99).toFixed(3)));
            const up = p.was ? v - p.was.team[k] : 0;
            if (up > 0) el('b', 'cr-cmp-up', m, '+' + up);
          }
          row.append(...(left ? [n, m] : [m, n]));
        };
        bar(a, true, a > b);
        el('span', 'cr-cmp-name', row, t('career.bar.' + k));
        bar(b, false, b > a);
      });
      const key = el('div', 'cr-cmp-key', cmp);
      el('i', 'cr-cmp-me', key);
      const rise = p.was ? Object.keys(p.mine).reduce((n, k) => n + Math.max(0, p.mine[k] - p.was.mine[k]), 0) : 0;
      el('span', null, key, t(rise ? 'career.pre.key.up' : 'career.pre.key'));
      const five = el('div', 'cr-five', cmp);
      p.squads[0].forEach((d, i) => {
        const c = el('div', 'cr-five-i' + (i === p.mySlot ? ' cr-five-me' : ''), five);
        c.appendChild(face(ui, d, me));
        el('div', 'cr-five-name', c, d.name);
        el('div', 'cr-five-role', c, SLOT_ROLES[i]);
      });

      const mis = plate(body, 'cr-mis', t('career.pre.mission'));
      let go = null;
      const cards = p.missions.map((m, i) => {
        const b = el('button', 'cr-ticket', mis);
        b.type = 'button';
        el('span', 'cr-ticket-n', b, String(i + 1));
        el('span', 'cr-ticket-text', b, t(m.key, { n: m.n }));
        const pay = el('span', 'cr-ticket-side', b);
        if (m.hard) el('span', 'cr-ticket-hard', pay, t('career.pre.hard'));
        el('span', 'cr-ticket-pay', pay, t('career.pre.coin', { n: m.reward.coin }));
        kit.item(b, { key: 'm' + i, onActivate: () => { choose(i); kit.focus(go.at); return undefined; }, sfx: null });
        return b;
      });
      const rw = el('div', 'cr-mis-reward', mis);
      el('span', 'cr-mis-rl', rw, t('career.pre.rewardHead'));
      const gain = el('span', null, rw);
      const paint = () => { cards.forEach((c, i) => c.classList.toggle('cr-ticket-pick', i === pick)); gain.textContent = t('career.pre.reward', p.missions[pick].reward); };
      function choose(i) { if (i !== pick) cue(ui, 'move'); pick = i; paint(); }
      paint();
      go = button(kit, mis, t('career.pre.go'), { key: 'go', cls: 'cr-kick', onActivate: () => ({ act: 'go', mission: pick }), sfx: 'ui_start' });
      tipLine(kit, panel, st, () => ({ act: 'options' }));
      const step = (k) => choose((pick + k + cards.length) % cards.length);
      navKeys(ui, kit, { prev: () => step(-1), next: () => step(1) });
      hints(ui, kit, [[['prev', 'next'], t('career.pre.mission.pick')]]);
    },
  });
}
