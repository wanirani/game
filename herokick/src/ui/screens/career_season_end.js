// src/ui/screens/career_season_end.js — 시즌 끝 한 화면 (docs/CAREER_SPEC.md 14장 · 6.2). 담당 ui.
//# allFunctionsCalledOnLoad
// 최종 순위가 세어 내려가고, 우승이면 한 방, 그다음 들어온 제안이 하나씩 드러난다. 추천 제안이 골라져 있어 결정 한 번이면 서명으로 간다.
// 손가락은 다른 제안을 고르기만 하고, 고른 제안을 한 번 더 누르거나 결정 판을 누르면 간다. params = { state, fresh(방금 끝났는가) } → { act: 'sign', index } | 'hub'

import { t } from '../text.js';
import { el, careerBar, crest, tint, groundOf, fig, pf, reel, pop, strike, gate, cue, num, clubName } from './career_parts.js';
import { getClub, LEAGUES, clubLines, leagueTag } from '../../data/career/leagues.js';
import { standings, myLeague } from '../../career/season.js';
import { needText, goalText } from '../career_view.js';

const REC = { FW: [['g', 'g'], ['a', 'a']], MF: [['g', 'g'], ['a', 'a']], DF: [['st', 'steal'], ['a', 'a']], GK: [['sv', 'sv'], ['p', 'p']] };

export default function careerSeasonEnd(ui, { state: st, fresh = true }) {
  const E = st.season.end, me = getClub(st.club.id), raw = st.season.my.raw;
  const open = gate(400);
  const table = standings(st), mine = table.find((x) => x.club === me.id);
  const n = E.offers.length;
  let pick = Math.max(0, E.pick);
  return ui.screen({
    k2: 'dense', name: 'career_season_end', cls: 'cr-end' + (E.champ ? ' cr-end-champ' : ''), back: 'hub', focusKey: 'o' + pick,
    build(s, kit) {
      kit.bg(groundOf(st.club.tier)).classList.add('cr-end-bg');
      tint(s, me);
      careerBar(kit, st, { note: t('career.end.title', { n: st.season.n }) });
      const rl = reel(kit);

      const L = el('div', 'cr-end-l', s);
      const rank = el('div', 'cr-end-rank', L), rv = el('b', 'k2-num', rank, String(fresh ? table.length : E.rank));
      const of = el('div', null, rank);
      if (E.mvp) el('em', null, of, t('career.end.mvp'));
      const at = el('p', null, of);
      el('span', 'k2-cut', at, t('career.end.place'));
      const prize = el('span', 'k2-cut cr-end-prize', at, E.champ ? t('career.end.champ') : '');
      const f = el('div', 'cr-post-figs', L);
      fig(f, t('career.look.win', { n: mine.w }), t('career.look.games', { n: raw.m }));
      for (const [k, l] of REC[st.me.role]) fig(f, raw[k], t('career.post.' + l));
      fig(f, E.rate.toFixed(2), t('career.end.rate'));
      fig(f, '+' + num(E.prize || 0), t('career.look.prize'));
      const rep = fig(f, '0', t('career.end.rep'));
      const mv = el('div', 'cr-end-moves', L);
      const lid = myLeague(st).id;                                // 내 리그가 얽힌 자리바꿈만: 위의 리그와 한 쌍, 아래의 리그와 한 쌍
      for (const m of E.moves) if (m.from === lid || m.to === lid) for (const [id, cls, key] of [[m.up, 'cr-up', 'career.end.up'], [m.down, 'cr-down', 'career.end.down']]) {
        const c = getClub(id), x = el('div', null, mv);
        x.appendChild(crest(c, 'cr-game-crest'));
        el('span', null, x, clubName(c));
        el('b', cls, x, t(key));
      }

      // 들어온 제안
      const R = el('div', 'cr-offs', s);
      el('h3', 'cr-lg-h', R, t('career.end.offers'));
      if (!E.offers.some((o) => o.tier > st.club.tier)) {
        const top = myLeague(st).up === null;                 // 이 위의 무대는 아직 없다: 못 간 것이 아니라 끝까지 온 것이다
        const why = top ? t('career.scout.end') : needText(st, E.rep);
        const box = el('div', 'cr-end-none', R);
        el('b', null, box, top ? `${t('career.goal.next')}: ${goalText(st).join(', ')}` : t('career.end.none'));
        if (why) el('span', null, box, why);
      }
      const row = el('div', 'cr-offs-row', R);
      row.style.setProperty('--n', String(Math.max(3, n)));
      const sign = () => (open() ? { act: 'sign', index: pick } : undefined);
      const g = kit.group(row, { axis: 'x', follow: true, onPick: (i) => { pick = i; } });
      const cards = E.offers.map((o, i) => {
        const c = getClub(o.club), b = el('button', 'cr-offer', row), lg = LEAGUES.find((l) => l.tier === o.tier);
        tint(b, c, '--cc', '--con');
        const head = el('span', 'cr-offer-top', b);
        head.appendChild(crest(c, 'cr-offer-crest'));
        if (i === E.pick) el('em', 'cr-offer-pick', head, t('career.offer.pick'));
        for (const x of clubLines(c)) el('b', 'k2-cut', b, x);
        el('span', 'cr-offer-kind', b, t('career.offer.' + o.kind));
        el('span', 'cr-offer-lg', b, leagueTag(lg));
        el('span', 'cr-gap', b);
        pf(b, t('career.look.pay'), t('career.hub.coin', { n: num(o.wage * o.games) }));
        pf(b, t('career.look.fee'), o.fee ? t('career.hub.coin', { n: num(o.fee) }) : t('career.look.nofee'));
        if (o.rank) pf(b, t('career.look.last'), t('career.post.rank', { n: o.rank }));
        pf(b, t('career.look.cap'), t('career.hub.lv', { n: o.lvCap }));
        b.dataset.label = clubName(c);
        let was = false;                                       // 이미 고른 제안을 다시 누르면 간다. 새로 고르는 누름은 고르기만 한다
        b.addEventListener('pointerdown', () => { was = kit.at === it; });
        const it = kit.item(b, { group: g, key: 'o' + i, press: sign, sfx: 'ui_start', tap: false });
        b.addEventListener('click', () => { if (was && kit.alive()) kit.fire(it); });
        return b;
      });
      const act = kit.act(t('career.offer.go'), { key: 'go', press: sign, sfx: 'ui_start', wide: true, disabled: !n });
      act.el.classList.add('cr-btn-main');
      el('p', 'cr-foot-l', s, t('career.end.note'));

      // 흐름
      if (fresh) {
        for (const c of cards) c.classList.add('cr-wait');
        for (const x of [prize, mv]) x.classList.add('cr-wait');
      }
      const show = (x, how) => { x.classList.remove('cr-wait'); if (!rl.fast) kit.enter(x, how); };
      rl.at(120, () => {
        cue(kit, E.champ ? 'cheer' : 'paper');
        if (!fresh) return;
        rl.count(rv, table.length, E.rank, table.length === E.rank ? 0 : 620, { fmt: (v) => String(Math.round(v)), done: () => { if (rl.fast) return; cue(kit, 'stamp'); pop(rv, 1.5, 240); if (E.champ) strike(kit, t('career.end.champ'), clubName(me), 760); } });
      });
      const t0 = fresh ? (E.champ ? 1380 : 820) : 0;
      rl.at(t0, () => { show(prize, 'left'); show(mv, 'fade'); rl.count(rep, 0, Math.floor(E.rep), 420); });
      cards.forEach((c, i) => rl.at(t0 + 120 + i * 90, (fast) => { show(c, 'up'); if (!fast) cue(kit, i ? 'tab' : 'reveal'); }));
      s.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('button')) rl.skip(); });
    },
  });
}
