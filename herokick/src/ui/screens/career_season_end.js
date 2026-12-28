// src/ui/screens/career_season_end.js — 시즌 끝 한 화면 (docs/CAREER_SPEC.md 14장 · 6.2). 담당 ui.
//# allFunctionsCalledOnLoad
// 최종 순위가 세어 내려가고, 우승이면 한 방, 그다음 들어온 제안이 하나씩 드러난다. 추천 제안이 골라져 있어 결정 한 번이면 서명으로 간다.
// 받은 시즌 상이 있으면 시상식 한 장이 먼저 나온다. 받은 상이 없으면 그 장 없이 옆줄에 누가 받았는지만 적는다. 지키지 못한 약속은 말하지 않는다 (TOP_SPEC 11.5).
// 손가락은 다른 제안을 고르기만 하고, 고른 제안을 한 번 더 누르거나 결정 판을 누르면 간다. params = { state, fresh(방금 끝났는가) } → { act: 'sign', index } | 'hub'

import { t } from '../text.js';
import { el, careerBar, crest, tint, groundOf, fig, pf, reel, pop, strike, gate, cue, num, clubName, headName, say, stillMode, calmMode } from './career_parts.js';
import { rareFont } from '../rarefont.js';
import { topClub } from '../../data/career/clubs_top.js';
import { AWARDS } from '../../data/career/season_balance.js';
import { wpThing } from '../../data/career/wordplay.js';
import { levelCap } from '../../career/growth.js';
import { awardsOf } from '../../career/season.js';
import { getClub, LEAGUES, clubLines, clubShort, leagueTag } from '../../data/career/leagues.js';
import { standings, myLeague } from '../../career/season.js';
import { needText, goalText } from '../career_view.js';

const REC = { FW: [['g', 'g'], ['a', 'a']], MF: [['g', 'g'], ['a', 'a']], DF: [['st', 'steal'], ['a', 'a']], GK: [['sv', 'sv'], ['p', 'p']] };

const TOP = 4, LAST = 5;                             // 구장 · 서포터스 · 이야기를 적는 리그 (컵케이크부터) · 지금의 마지막 리그
const awardName = (id) => (wpThing(id) || { name: '' }).name;
const CUP_END = ['win', 'second', 'semi', 'quarter', 'rest'];

/** 시즌 끝의 새 칸 셋 { awards: 내가 받은 상의 id, list: 일곱 상의 줄, wish, cup }. 옛 저장에는 없고, 꼴이 다르면 없는 것으로 본다 */
function endNews(st) {
  const E = st.season.end, got = (Array.isArray(E.awards) ? E.awards : []).filter((id) => AWARDS.includes(id) && awardName(id));
  const w = E.wish && typeof E.wish === 'object' && E.wish.ok === true && Number.isFinite(E.wish.coin) ? E.wish : null;
  return { got, list: awardsOf(st).filter((x) => x && awardName(x.id)), wish: w, cup: CUP_END.includes(E.cup) ? E.cup : '' };
}

/** 시즌 끝: 시상식(받은 상이 있을 때만) → 결과와 제안 */
export default async function careerSeasonEnd(ui, o) {
  const N = endNews(o.state);
  if (o.fresh !== false && N.got.length) await ceremony(ui, o.state, N);
  return seasonEnd(ui, o, N);
}

/** 시상식 한 장: 받은 상패가 0.35초 사이로 하나씩 올라오고, 다른 상은 누가 받았는지 작은 줄로. 한 번 두드리면 넘어간다 */
function ceremony(ui, st, N) {
  const me = getClub(st.club.id), open = gate(400), by = new Map(N.list.map((x) => [x.id, x]));
  const top = N.got.includes('best_player') ? 'best_player' : N.got[0], rest = N.list.filter((x) => !N.got.includes(x.id));
  return ui.screen({
    k2: 'dense', name: 'career_awards', cls: 'cr-awards', back: true, focusKey: 'next',
    build(s, kit) {
      kit.bg('night', 'deep');
      tint(s, me);
      kit.bar(t('career.award.title'), { back: false, note: t('career.hub.season', { n: st.season.n }) });
      const head = el('b', 'k2-cut cr-award-h', s, say('career.award.got', { name: st.me.name, award: awardName(top) }));
      rareFont(ui.ctx, st.me.name);
      const row = el('div', 'cr-award-row', s), rl = reel(kit);
      row.style.setProperty('--n', String(Math.max(3, N.got.length)));
      const plates = N.got.map((id) => {
        const p = el('div', 'cr-award-plate' + (id === top ? ' cr-award-top' : ''), row), x = by.get(id);
        p.appendChild(crest(me, 'cr-award-crest'));
        el('b', 'k2-cut', p, awardName(id));
        el('span', null, p, t('career.award.why.' + id, { n: x && x.n !== null ? x.n : '' }));
        el('i', null, p, st.me.name);
        return p;
      });
      const oth = el('div', 'cr-award-rest', s);
      for (const x of rest) { const q = t('career.award.other', { award: awardName(x.id), name: x.name, club: clubShort(getClub(x.club)) }); el('p', null, oth, q); rareFont(ui.ctx, q); }
      const next = kit.act(t('career.award.next'), { key: 'next', press: () => (open() ? true : undefined) });
      next.el.classList.add('cr-btn-main');
      s.addEventListener('click', (ev) => { if (!ev.target.closest('button') && kit.alive()) kit.fire(next); });
      if (stillMode() || calmMode(ui.ctx)) { cue(kit, 'cheer'); return; }
      for (const x of [head, ...plates]) x.classList.add('cr-wait');
      plates.forEach((p, i) => rl.at(160 + i * 350, () => { p.classList.remove('cr-wait'); kit.enter(p, 'up'); cue(kit, 'stamp'); }));
      rl.at(160 + plates.length * 350, () => { head.classList.remove('cr-wait'); pop(head, 1.3, 200); cue(kit, 'cheer'); });
    },
  });
}

function seasonEnd(ui, { state: st, fresh = true }, N) {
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
      if (E.mvp && !Array.isArray(E.awards)) el('em', null, of, t('career.end.mvp'));      // 상이 있는 리그에서는 발놀림도르가 그 상이다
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
      // 이번 시즌의 소식: 컵이 어디에서 끝났는지, 지킨 약속. 시상식이 없던 시즌에는 누가 상을 받았는지도 작게
      const tell = [[N.cup && t('career.cup.end.' + N.cup), ''], [N.wish && t('career.wish.ok', { n: num(N.wish.coin) }), 'cr-hot'], [N.got.length ? N.got.map(awardName).join(', ') : N.list.filter((x) => x.id === 'top_scorer' || x.id === 'best_player').map((x) => t('career.award.other', { award: awardName(x.id), name: x.name, club: clubShort(getClub(x.club)) })).join(', '), N.got.length ? 'cr-hot' : 'k2-sm']].filter((x) => x[0]);
      if (tell.length) { const b = el('div', 'cr-end-news', R); for (const [x, c] of tell) { el('p', c || null, b, x); rareFont(ui.ctx, x); } }
      el('h3', 'cr-lg-h', R, t('career.end.offers'));
      if (!E.offers.some((o) => o.tier > st.club.tier)) {
        const top = myLeague(st).up === null;                 // 이 위의 무대는 아직 없다: 못 간 것이 아니라 끝까지 온 것이다
        const sky = top && st.club.tier >= LAST;              // 케이크 리그: 지금 가장 높은 무대다. 레벨이 끝까지 찼으면 그다음에 할 일도
        const why = sky ? (st.me.lv >= levelCap(st) ? t('career.top.full') : '') : top ? t('career.scout.end') : needText(st, E.rep);
        const box = el('div', 'cr-end-none', R);
        if (sky && why) R.classList.add('cr-offs-full');
        el('b', null, box, sky ? t('career.top.sky') : top ? `${t('career.goal.next')}: ${goalText(st).join(', ')}` : t('career.end.none'));
        if (why) el('span', null, box, why);
      }
      const row = el('div', 'cr-offs-row' + (E.offers.some((o) => o.tier >= TOP && topClub(o.club)) ? ' cr-offs-who' : ''), R);
      row.style.setProperty('--n', String(Math.max(3, n)));
      const sign = () => (open() ? { act: 'sign', index: pick } : undefined);
      const g = kit.group(row, { axis: 'x', follow: true, onPick: (i) => { pick = i; } });
      const lines = {}, put = (b, k, v) => { const x = pf(b, t('career.look.' + k), v); (lines[k] = lines[k] || []).push(x.row); return x; };
      const cards = E.offers.map((o, i) => {
        const c = getClub(o.club), b = el('button', 'cr-offer', row), lg = LEAGUES.find((l) => l.tier === o.tier);
        tint(b, c, '--cc', '--con');
        const head = el('span', 'cr-offer-top', b);
        head.appendChild(crest(c, 'cr-offer-crest'));
        if (i === E.pick) el('em', 'cr-offer-pick', head, t('career.offer.pick'));
        for (const x of clubLines(c)) el('b', 'k2-cut', b, x);
        el('span', 'cr-offer-kind', b, t('career.offer.' + o.kind));
        el('span', 'cr-offer-lg', b, leagueTag(lg));
        const T = o.tier >= TOP ? topClub(o.club) : null;      // 어떤 구단인가: 구장과 별은 늘, 서포터스와 이야기는 자리가 넉넉할 때만 (css)
        if (T) {
          const w = el('span', 'cr-offer-who', b), who = o.tier >= LAST ? headName(o.club) : '';
          el('b', null, w, t('career.offer.ground', { ground: T.ground }));
          el('i', 'cr-offer-more', w, t('career.offer.fans', { fans: T.fans[0] }));
          el('i', 'cr-offer-more', w, T.lore[0]);
          if (o.tier >= LAST) el('i', 'cr-offer-star', w, who ? t('career.offer.star', { name: who }) : t('career.offer.nostar'));
          rareFont(ui.ctx, w.textContent);
        }
        el('span', 'cr-gap', b);
        put(b, 'pay', t('career.hub.coin', { n: num(o.wage * o.games) }));
        put(b, 'fee', o.fee ? t('career.hub.coin', { n: num(o.fee) }) : t('career.look.nofee'));
        if (o.rank) put(b, 'last', t('career.post.rank', { n: o.rank })).row.classList.add('cr-pf-last');
        put(b, 'cap', t('career.hub.lv', { n: o.lvCap }));
        b.dataset.label = clubName(c);
        let was = false;                                       // 이미 고른 제안을 다시 누르면 간다. 새로 고르는 누름은 고르기만 한다
        b.addEventListener('pointerdown', () => { was = kit.at === it; });
        const it = kit.item(b, { group: g, key: 'o' + i, press: sign, sfx: 'ui_start', tap: false });
        b.addEventListener('click', () => { if (was && kit.alive()) kit.fire(it); });
        return b;
      });
      // 이름과 값이 한 줄에 다 들어가지 않으면(다섯 장) 그 줄은 모든 장에서 두 줄이다. 가장 작은 글자가 13px 로 그려지는 폭으로 잰다
      kit.onLay(() => {
        const wide = (r) => (r.firstChild.offsetWidth + r.lastChild.offsetWidth) * Math.max(1, 13 / (parseFloat(getComputedStyle(r.firstChild).fontSize) || 13)) + 6 > r.clientWidth;
        for (const list of Object.values(lines)) {
          for (const two of [false, true]) if (!two || list.some(wide)) for (const r of list) { r.style.cssText = two ? 'flex-direction:column;justify-content:center;align-items:stretch;gap:0;' + (kit.phone ? 'line-height:1.1' : 'line-height:1.2;padding:calc(3 * var(--u)) 0 1px') : ''; r.lastChild.style.textAlign = two ? 'right' : ''; }
        }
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
