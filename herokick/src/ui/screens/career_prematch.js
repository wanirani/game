// src/ui/screens/career_prematch.js — 경기 전 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽에 상대와 두 팀의 힘, 가운데 미션 셋, 오른쪽에 내 유니폼과 오늘의 다섯. 미션은 미리 골라져 있고 초점은 킥오프에 있다: 결정 한 번에 시작.
// 미션 줄은 머물면 골라지고, 누르면 초점을 킥오프로 돌려준다. '다른 미션으로' 는 고른 줄을 그 자리에서 바꾼다 (한 경기에 한 번).
// 스페셜 미션이 걸린 날은 미션 셋 위에 금색 띠를 두른 카드가 선다: 누가, 왜, 무엇을, 무엇을 주는가. params = { state, swap(칸) → 새 state | null, level(난이도의 칸) → 새 state } → { act: 'go' | 'back' | 'options', mission }

import { t } from '../text.js';
import { el, careerBar, shirtOf, tint, crest, reel, groundOf, cue, pop, gate, softTip } from './career_parts.js';
import { getClub, clubLines, leagueTag } from '../../data/career/leagues.js';
import { preview, softWord } from '../../career/match.js';
import { myLeague } from '../../career/season.js';
import { SLOT_ROLES, diffOf } from '../../career/gen.js';
import { cardOf, wornKit, rankText, crowdText, vsText } from '../career_view.js';
import { rareFont } from '../rarefont.js';
import { howText, prizeTexts, aceText } from '../missionkit.js';
import { sponList } from '../../career/loop.js';
import { spDef } from '../../career/ability.js';
import { SHIP } from '../../data/career/loop.js';
import { abilityOf } from '../../data/abilities.js';
import { brandOf, gearOf } from '../../data/career/gear.js';
import { sponText, brandMark } from './career_shop.js';

/** 상대 에이스(쓰는 기술이 있으면 그 이름까지)와 오늘의 후원금: 많아야 두 줄 (SHOP_SPEC 5.7). 상대의 기술은 경기에 나가는 그 다섯(p.squads)에 적힌 것이다 */
function newsLines(st, p) {
  const ace = p.squads[1][p.ace], out = [], foe = ace && ace.abil && ace.abil[0];
  if (ace) out.push(foe ? t('career.abil.foe', { name: ace.name, ability: abilityOf(foe[0]).name }) : t('career.pre.ace', { name: ace.name }));
  const s = SHIP.sponsor && st.spon && st.spon.id ? sponList(st).find((x) => x.on) : null;
  if (s) out.push(Object.values(st.gear.wear).some((id) => id && gearOf(id) && gearOf(id).brand === s.id) ? [s.id, `${t('career.spon.by', { brand: brandOf(s.id).name })} ${sponText(s, 'pre')}`] : t('career.spon.bare', { brand: brandOf(s.id).name }));
  return out;
}

/** 스페셜 미션의 카드 */
function specialCard(ui, kit, parent, x) {
  const c = kit.enter(el('section', 'cr-sp', parent), 'up');
  const h = el('div', 'cr-sp-h', c);
  el('b', 'cr-sp-tag', h, t('career.special.tag'));
  if (x.len > 1) el('span', null, h, `${t('career.special.chain', { len: x.len })}, ${t('career.special.step', { step: x.turn })}`);
  else el('span', null, h, t('career.special.free'));
  el('b', 'k2-cut cr-sp-t', c, t(x.key + '.t'));
  el('p', 'cr-sp-story', c, t(x.key + '.story'));
  el('p', 'cr-sp-goal', c, t(x.goal, { n: x.n }) + (x.want && x.turn > 1 ? ` (${t('career.mis.count', { have: x.sum, need: x.want })})` : ''));
  const g = el('p', 'cr-sp-prize', c);
  el('span', null, g, t('career.special.prize'));
  el('b', null, g, prizeTexts(x.prize).join(', '));
  for (const k of ['.t', '.story']) rareFont(ui.ctx, t(x.key + k));
  return c;
}

const BARS = ['attack', 'defense', 'speed', 'tech', 'special'];

export default function careerPrematch(ui, { state: st, swap = null, level = null }) {
  let p = preview(st);
  const me = getClub(st.club.id), opp = getClub(p.opp);
  let list = null;
  return ui.screen({
    k2: 'dense', name: 'career_prematch', cls: 'cr-prem' + (p.special ? ' cr-has-sp' : ''), back: { act: 'back' }, focusKey: 'go',
    onNav: (dir) => { if (dir !== 'prev' && dir !== 'next') return false; const n = list.items.length; list.choose((list.at + (dir === 'next' ? 1 : n - 1)) % n); return true; },
    build(s, kit) {
      kit.bg(groundOf(st.club.tier)).classList.add('cr-prem-bg');
      tint(s, me);
      kit.after(700, () => ui.warmMatch({ tier: st.club.tier, special: !!spDef(st) }));
      careerBar(kit, st, { note: `${t('career.hub.round', { n: p.round + 1 })}, ${p.venue || t('career.pre.venue', { city: (p.home ? me : opp).city })}` });

      // 상대와 두 팀의 힘
      const L = kit.enter(el('div', 'cr-pre-l', s), 'left');
      const eye = el('div', 'cr-foe-eye', L);
      el('span', null, eye, `${leagueTag(myLeague(st))}, ${t(p.home ? 'career.look.homeGame' : 'career.look.awayGame')}`);
      if (p.rival) el('b', 'cr-hot', eye, t('career.pre.rival'));
      const diff = el('span', 'cr-pre-diff', eye), putDiff = () => { diff.textContent = t('career.pre.diff', { name: t('career.opt.diff.' + diffOf(st)) }); };
      putDiff();
      const o = el('div', 'cr-pre-foe', L);
      o.appendChild(crest(opp, 'cr-pre-crest'));
      const nm = el('div', null, o);
      for (const x of clubLines(opp)) if (x) el('b', 'k2-cut', nm, x);
      el('p', 'cr-pre-sub', L, `${rankText(st, p.ranks[1])}, ${crowdText(st, p)}`);
      const vs = vsText(st, p.opp, p.rival);
      if (vs) el('p', 'cr-pre-sub cr-pre-vs', L, vs);
      const n = el('div', 'cr-pre-news', L), putNews = () => {
        const news = newsLines(st, p), P = ui.ctx.portraits;
        n.textContent = '';
        n.hidden = !news.length;
        if (n.hidden) return;
        if (P && P.paint) { const c = el('canvas', 'cr-pre-ace', n); c.width = c.height = 128; P.paint(c, p.squads[1][p.ace], opp); }      // 오늘의 모자를 쓴 상대 에이스. 경기에 쓰는 그 초상이라 여기서 찍어 두면 경기에서 다시 찍지 않는다
        const tx = el('div', null, n);
        for (const x of news) { const q = el('p', null, tx), say = Array.isArray(x) ? x[1] : x; if (say !== x) brandMark(x[0], q); q.append(say); rareFont(ui.ctx, say); }
      };
      putNews();
      // 상대의 색깔 (6.3): 늘 제자리에 선다. 아래의 한 줄은 난이도의 제안과 감독님의 말씀이 쓰는데, 그것이 서는 날(진 다음)이 이 말이 가장 필요한 날이다
      if (p.foeStyle) el('p', 'cr-pre-style', p.special && kit.phone ? s : L, t('career.foe.' + p.foeStyle).replace('. ', '.\n'));      // 두 문장을 한 줄씩. 전화의 스페셜 미션 날에는 왼쪽을 그 카드가 쓴다: 카드 아래에
      const cmp = el('div', 'cr-cmp', L), rl = reel(kit), theirs = {};
      const row = (key, a, b, mine, up) => {
        const r = el('div', 'cr-cmp-r', cmp), x = el('b', 'k2-num' + (a >= b ? '' : ' cr-cmp-less'), r, String(a));
        const ma = kit.meter(r, 0, 0, 'k2-meter-r cr-cmp-a');
        el('span', null, r, t('career.bar.' + key));
        const mb = kit.meter(r, 0, 0, 'cr-cmp-b');
        const y = el('b', 'k2-num' + (b >= a ? '' : ' cr-cmp-less'), r, String(b));
        theirs[key] = (v) => { if (v === b) return; const was = b; b = v; y.textContent = String(v); x.classList.toggle('cr-cmp-less', a < v); y.classList.toggle('cr-cmp-less', v < a); pop(y, 1.3); rl.sweep(260, (k) => mb.set((was + (v - was) * k) / 99)); };      // 난이도를 바꾸면 상대의 막대만 움직인다
        if (mine !== undefined) el('u', null, ma.el).style.setProperty('right', `${(mine / 99 * 100).toFixed(1)}%`);      // 내 선수의 자리
        if (up > 0) { el('i', 'k2-num cr-cmp-up', r, '+' + up); x.classList.add('cr-cmp-rose'); }
        rl.at(120, () => rl.sweep(320, (k) => { ma.set(a / 99 * k); mb.set(b / 99 * k); }));
      };
      for (const k of BARS) if (p.bars[0][k] || p.bars[1][k]) row(k, p.bars[0][k], p.bars[1][k], p.mine[k], p.was ? p.bars[0][k] - p.was.team[k] : 0);

      // 스페셜 미션, 그리고 미션 셋
      if (p.special) specialCard(ui, kit, s, p.special);
      const M = el('div', 'cr-mis', s);
      el('h3', 'cr-lg-h', M, t('career.pre.mission'));
      const gain = el('div', 'cr-mis-gain', s), how = el('p', 'k2-sm', gain), pay = el('p', null, gain);
      const tell = (i) => {
        const m = p.missions[i], h = m.star ? t('career.mis.aceMark') : howText(ui.ctx, m);
        how.textContent = h; how.hidden = !h;
        pay.textContent = t('career.mis.gain', { coin: m.reward.coin, xp: m.reward.xp });
      };
      list = kit.list('cr-mis-list', { parent: M, pick: true, onPick: tell });
      const rows = p.missions.map((m, i) => {
        const it = kit.row(list, { key: 'm' + i, press: () => { kit.focusOn(go, true); }, sfx: '' });
        it.el.classList.add('cr-ticket');
        const lv = el('span', 'cr-ticket-n', it.el), tx = el('b', 'cr-ticket-t', it.el), co = el('span', 'cr-ticket-c', it.el), n = el('b', 'k2-num', co);
        el('i', null, co, t('career.coin'));
        const put = () => {
          const x = p.missions[i];
          lv.textContent = t('career.mis.lv' + x.level); lv.dataset.lv = x.level;
          tx.textContent = it.el.dataset.label = t(x.key, { n: x.n });
          if (x.star) { const who = aceText(p.squads[1][p.ace]); tx.append(' '); el('span', 'k2-ace', tx, who); it.el.dataset.label += ` ${who}`; rareFont(ui.ctx, who); }
          n.textContent = String(x.reward.coin);
        };
        put();
        return { it, tx, put };
      });
      list.mark(p.pick, true);
      tell(p.pick);

      // 내 유니폼과 오늘의 다섯
      const c = cardOf(st, false);
      const R = kit.enter(el('div', 'cr-pre-r', s), 'right');
      shirtOf(kit, R, { club: me, gear: wornKit(st), name: c.name, no: c.no, w: kit.phone ? 100 : 172 });
      const five = el('div', 'cr-five', R);
      p.squads[0].forEach((d, i) => {
        const f = el('div', i === p.mySlot ? 'cr-five-me' : null, five);
        el('span', null, f, SLOT_ROLES[i]);
        el('b', null, f, d.name);
        rareFont(ui.ctx, d.name);
      });

      // 난이도의 제안이나 감독님의 말씀, 없으면 막대의 하얀 금이 무엇인지
      const rise = p.was ? Object.keys(p.mine).reduce((n, k) => n + Math.max(0, p.mine[k] - p.was.mine[k]), 0) : 0;
      const say = el('div', 'cr-pre-say', s), tip = st.season.tip, word = level ? softWord(st) : '';
      if (word) softTip(kit, say, { say: word, was: diffOf(st), set: level, open: gate(300), changed: (x) => { st = x; p = preview(st); putDiff(); pop(diff, 1.2); putNews(); for (const k of Object.keys(theirs)) theirs[k](p.bars[1][k]); rows.forEach((o) => o.put()); } });
      else if (tip) { el('p', 'cr-tip-t', say, t('career.note.' + tip)); kit.item(el('button', 'k2-item cr-link', say, t('career.tip.go')), { key: 'tip', value: { act: 'options' } }); }
      else { el('u', null, say); el('p', null, say, t(rise ? 'career.pre.key.up' : 'career.pre.key')); }
      const go = kit.act(t('career.pre.go'), { key: 'go', press: () => ({ act: 'go', mission: list.at }), sfx: 'ui_start' });
      go.el.classList.add('cr-kick');
      if (swap && (p.swap || p.swapped !== null)) {
        const sub = kit.subs([{ label: t('career.mis.swap'), key: 'swap', sfx: '', press: () => {
          const i = list.at, got = p.swap ? swap(i) : null;
          if (!got) { cue(kit, 'bad'); return; }
          st = got; p = preview(st);
          rows[i].put(); tell(i);
          cue(kit, 'paper'); pop(rows[i].tx, 1.25, 220);
          shut();
          kit.focusOn(go, true);
        } }]).items[0];
        sub.el.classList.add('cr-sub');
        const small = el('i', null, sub.el);
        const shut = () => { small.textContent = t(p.swap ? 'career.mis.swapSub' : 'career.mis.swap.none'); sub.el.classList.toggle('k2-off', !p.swap); sub.disabled = !p.swap; };
        shut();
      }
    },
  });
}
