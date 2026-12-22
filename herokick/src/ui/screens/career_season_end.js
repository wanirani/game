// src/ui/screens/career_season_end.js — 시즌 끝 한 화면 (docs/CAREER_SPEC.md 14장 · 6.2). 담당 ui.
// 최종 순위 · 상 · 내 기록 · 승격과 강등 · 들어온 제안. 추천 제안이 골라져 있어 결정 한 번이면 서명으로 간다.
// params = { state, fresh(방금 끝났는가) } → { act: 'sign', index } | 'hub'

import { t } from '../text.js';
import { el, frame, plate, clubName, paintClub, cue, num, countUp, timeline, gate, chip, toast } from '../kitx.js';
import { bust, crest, kitOf, PAINT, s } from '../career_art.js';
import { getClub, LEAGUES } from '../../data/career/leagues.js';
import { buildOf } from '../../career/attrs.js';
import { standings, myLeague } from '../../career/season.js';
import { needText } from '../career_view.js';

/** 우승컵 (SVG). 색은 CSS 의 노랑 */
function cup() {
  const g = s('svg', { viewBox: '0 0 100 110', class: 'cr-art-cup', 'aria-hidden': 'true' });
  s('path', { d: 'M24 14H8C8 38 16 50 32 52M76 14H92C92 38 84 50 68 52', fill: 'none', stroke: 'currentColor', 'stroke-width': 6 }, g);
  s('path', { d: 'M22 6H78C78 44 70 60 56 64V80H70L74 96H26L30 80H44V64C30 60 22 44 22 6Z', fill: 'currentColor' }, g);
  s('path', { d: 'M32 14C32 38 36 50 44 56', fill: 'none', stroke: PAINT.white, 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0.75 }, g);
  s('path', { d: 'M22 96H78V106H22Z', fill: PAINT.ink }, g);
  return g;
}

export default function careerSeasonEnd(ui, { state: st, fresh = true }) {
  const E = st.season.end;
  const me = getClub(st.club.id);
  const raw = st.season.my.raw;
  const open = gate(400);
  const size = standings(st).length;
  return ui.screen({
    name: 'career_season_end', cls: 'cr-scr cr-end' + (E.champ ? ' cr-end-champ' : ''), back: 'hub', focusKey: 'o' + E.pick,
    build(panel, kit) {
      if (ui.kx && ui.kx.art) ui.kx.art(ui.ctx, kit.root, E.champ ? 'champion' : 'career');
      frame(ui, kit, { title: t('career.end.title', { n: st.season.n }), sub: clubName(me), club: me, chips: [['coin', num(st.wallet.coin)]] });
      const body = el('div', 'cr-end-body', panel);

      const L = paintClub(plate(body, 'cr-end-me'), me);
      const hero = el('div', 'cr-end-hero', L);
      hero.appendChild(bust(st.me.look, kitOf(me), { build: buildOf(st.me.h, st.me.w) }));
      if (E.champ) hero.appendChild(cup());
      const rank = el('div', 'cr-end-rank', hero);
      const rv = el('b', null, rank, String(fresh ? size : E.rank));
      el('span', null, rank, t('career.end.place'));
      const tags = el('div', 'cr-end-tags', L);
      if (E.champ) chip(tags, 'champ', t('career.end.champ'));
      if (E.mvp) chip(tags, 'mvp', t('career.end.mvp'));
      if (E.prize) chip(tags, 'coin', t('career.end.prize', { n: E.prize }));
      const facts = el('div', 'cr-post-rec', L);
      const mini = (v, l) => { const m = el('div', 'cr-mini', facts); const b = el('b', null, m, String(v)); el('span', null, m, l); return b; };
      mini(raw.m, t('career.table.p'));
      const role = { FW: [['g', 'g'], ['a', 'a']], MF: [['g', 'g'], ['a', 'a']], DF: [['st', 'steal'], ['a', 'a']], GK: [['sv', 'sv'], ['p', 'p']] }[st.me.role];
      for (const [k, l] of role) mini(raw[k], t('career.post.' + l));
      mini(E.rate.toFixed(1), t('career.end.rate'));
      const rep = mini('0', t('career.end.rep'));
      const moves = el('div', 'cr-end-moves', L);
      for (const mv of E.moves) {
        const up = getClub(mv.up), down = getClub(mv.down);
        const line = (c, cls, key) => { const r = el('div', 'cr-end-move ' + cls, moves); r.appendChild(crest(c, 'cr-td-crest')); el('span', null, r, clubName(c)); el('b', null, r, t(key)); };
        line(up, 'cr-up', 'career.end.up');
        line(down, 'cr-down', 'career.end.down');
      }

      const R = plate(body, 'cr-end-offers', t('career.end.offers'));
      if (!E.offers.some((o) => o.tier > st.club.tier)) {
        const box = el('div', 'cr-end-none', R);
        if (myLeague(st).up === null) {                        // 이 위의 무대는 아직 없다: 못 간 것이 아니라 끝까지 온 것이다
          box.classList.add('cr-end-top');
          el('b', null, box, t('career.end.top'));
          el('span', null, box, t('career.scout.end'));
        } else {
          const why = needText(st, E.rep);
          el('b', null, box, t('career.end.none'));
          if (why) el('span', null, box, why);
        }
      }
      E.offers.forEach((o, i) => {
        const c = getClub(o.club);
        const b = paintClub(el('button', 'cr-offer', R), c);
        b.type = 'button';
        b.appendChild(crest(c, 'cr-offer-crest'));
        const tx = el('span', 'cr-offer-text', b);
        const top = el('span', 'cr-offer-top', tx);
        el('span', 'cr-offer-kind cr-kind-' + o.kind, top, t('career.offer.' + o.kind));
        if (i === E.pick) el('span', 'cr-offer-pick', top, t('career.offer.pick'));
        el('span', 'cr-offer-name', tx, clubName(c));
        const sub = el('span', 'cr-offer-sub', tx);
        const lg = LEAGUES.find((l) => l.tier === o.tier);
        for (const x of [lg ? lg.short : '', o.rank ? t('career.offer.rank', { n: o.rank }) : '', t('career.offer.lv', { n: o.lvCap })]) if (x) el('span', null, sub, x);
        const pay = el('span', 'cr-offer-pay', b);
        el('b', null, pay, t('career.offer.wage', { n: num(o.wage * o.games) }));
        el('span', null, pay, o.fee ? t('career.offer.sign', { n: o.fee }) : t('career.offer.nofee'));
        kit.item(b, { key: 'o' + i, tapFirst: true, onActivate: () => (open() ? { act: 'sign', index: i } : undefined), sfx: 'ui_start' });
      });
      const foot = el('div', 'cr-foot cr-foot-clear', panel);
      el('div', 'cr-foot-note', foot, t('career.end.note'));

      const beats = [
        [120, (fast) => { cue(ui, E.champ ? 'cheer' : 'full'); if (fresh) countUp(rv, size, E.rank, fast ? 0 : 700, { fmt: (v) => String(Math.round(v)), step: () => cue(ui, 'tick'), done: () => { rank.classList.add('cr-hit'); cue(ui, 'stamp'); } }); }],
        [600, (fast) => countUp(rep, 0, Math.floor(E.rep), fast ? 0 : 500)],
        [1100, () => { if (E.champ || E.mvp) { cue(ui, 'reveal'); toast(ui, t(E.champ ? 'career.end.champ' : 'career.end.mvp'), 'good'); } }],
      ];
      timeline(kit, beats);
    },
  });
}
