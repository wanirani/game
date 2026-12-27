// src/ui/screens/career_style.js — 상점의 스타일 탭: 세리머니 · 슛 폼 · 드리블을 보고, 사고, 쓴다 (docs/CAREER_SPEC.md 22장, 상점은 docs/SHOP_SPEC.md 5.2). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽 목록에서 고르면 오른쪽에 내 선수가 서고, 아래의 결정 판 하나가 사기 · 쓰기 · 목표로 삼기가 된다. 규칙은 career/style.js, 물건은 data/career/styles.js.
// 화면은 닫히지 않는다: 사고 쓸 때마다 새 문서를 save(state) 로 넘기고 그 자리에서 다시 그린다. params = { state, save(state), focus(먼저 보일 것) } → 'back' | 'shop.gear' | 'shop.abil'

import { t } from '../text.js';
import { el, num, tint, reel, pop } from './career_parts.js';
import { SEEN_MS, shopBar, shortLine, roomOf, meDef, sideways } from './career_shop.js';
import { SHELVES, shelfList, ownsStyle, needOf, canBuy, priceOf, wantOf, wornAt, buyStyle, wearStyle, wantStyle, sawStyle } from '../../career/style.js';
import { wantAll } from '../../career/gear.js';
import { styleOf, STYLES } from '../../data/career/styles.js';
import { wpStar } from '../../data/career/wordplay.js';
import { SHIP } from '../../data/career/loop.js';
import { myClub } from '../career_view.js';
import { rareFont } from '../rarefont.js';

const PAIRED = 'dr_scissor';              // 이 스타일을 사면 번개 헛다리 기술이 함께 온다 (career/ability.js)
const starLine = (x) => (x.star ? t('career.style.star', { name: wpStar(x.star).name }) : '');

/** 살 수 없는 까닭과 값 없이 받는 길을 한 줄로 */
function needLine(st, x) {
  if (ownsStyle(st, x.id)) return '';
  const c = canBuy(st, x.id), n = needOf(st, x.id), out = [];
  if (c.code === 'need') out.push(t('career.style.need.' + (n.kind === 'deed' ? 'deed.' + st.me.role : n.kind), { n: n.n, v: n.v }));
  else if (c.code === 'coin') out.push(shortLine(st, c.miss));
  if (x.gift) out.push(t('career.style.gift.' + x.gift[0], { v: st.style.n[x.gift[0]] }));
  return out.join(' ');
}

/** 처음 고를 줄: 목표 → 살 수 있는 가장 싼 것 → 쓰는 중인 것 */
function firstOf(st, shelf) {
  const list = shelfList(shelf);
  return (list.find((x) => x.id === wantAll(st)) || list.find((x) => canBuy(st, x.id).ok) || list.find((x) => wornAt(st, x.id) >= 0) || list[0]).id;
}

export default function careerStyle(ui, { state, save, focus = '' }) {
  let st = state;
  const goal = wantOf(st);
  let shelf = styleOf(focus) ? styleOf(focus).shelf : goal ? styleOf(goal.id).shelf : 'cele';
  let id = styleOf(focus) ? focus : firstOf(st, shelf), slot = 0, next = -1;
  let step = () => {}, side = null;
  return ui.screen({
    k2: 'dense', name: 'career_style', cls: 'cr-style', back: 'back', focusKey: 'i.' + id, onAlt: () => step(), onNav: (dir, kit) => sideways(kit, dir, side),
    build(s, kit) {
      rareFont(kit.ctx, STYLES.map((x) => x.name + x.desc).join(''));
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const top = shopBar(kit, st, 'style'), coin = top.coin, rl = reel(kit);

      // 진열대 셋
      const shelves = kit.enter(el('div', 'cr-st-shelves', s), 'left');
      const hg = kit.group(shelves, { axis: 'x', follow: true, wrap: true, sfx: 'ui_switch', onPick: (i, it, quiet) => { shelf = SHELVES[i]; fill(firstOf(st, shelf), quiet); } });
      const dots = SHELVES.map((x) => { const b = el('button', 'cr-st-shelf', shelves, t('career.style.tab.' + x)); kit.item(b, { group: hg, key: 'h.' + x }); return el('i', 'cr-st-dot', b); });

      // 왼쪽: 물건들, 세리머니를 넣을 자리 셋, 이 상점이 무엇을 바꾸는가
      const list = kit.list('cr-st-list', { pick: true, onPick: (i, it) => choose(it.sid) });
      const rows = {};
      const sbox = kit.enter(el('div', 'cr-st-slots', s), 'left');
      const sg = kit.group(sbox, { axis: 'x', follow: true, sfx: 'ui_switch', onPick: (i) => { slot = i; next = -1; paint(); } });
      const names = [0, 1, 2].map((i) => {
        const b = el('button', 'cr-st-slot', sbox);
        el('span', null, b, t('career.style.slot', { n: i + 1 }));
        const n = el('b', null, b);
        kit.item(b, { group: sg, key: 's.' + i });
        return n;
      });
      step = () => { const n = (SHELVES.indexOf(shelf) + 1) % SHELVES.length; if (kit.at && kit.at.g === hg) kit.focusOn(hg.items[n]); else { hg.mark(n, false); kit.sfx('ui_switch'); kit.focusOn(list.items[list.at], true); } };
      const gk = st.me.role === 'GK' ? t(ui.ctx.portraits && ui.ctx.portraits.endScene ? 'career.style.gk' : 'career.style.gkPlain') : '';
      const note = el('p', 'cr-st-note', s);

      // 오른쪽: 내 선수와 고른 물건
      const R = el('div', 'cr-st-r', s);
      const view = roomOf(ui, kit, R, st);
      view.show(meDef(st), 'body');
      const D = kit.enter(el('div', 'cr-st-text', R), 'right');
      const head = el('div', 'cr-st-head', D);
      const title = el('b', 'k2-cut', head), star = el('span', null, head), desc = el('p', null, D), plus = el('p', 'cr-st-plus', D), need = el('p', 'cr-st-need', D);
      const act = kit.act('', { key: 'act', press: () => press() });
      side = { list, left: () => sg.items[slot], right: () => act, more: (dir) => { if (dir !== 'down' || !kit.at || kit.at.g !== hg) return false; kit.focusOn(list.items[Math.max(0, list.at)]); return true; } };      // 이름표에서 아래로는 언제나 목록이다
      act.el.classList.add('cr-btn-main');

      let look = () => {};                                    // 새로 열린 줄을 보는 시계를 멈춘다
      const keep = (x) => { st = x; save(x); };

      function dress(x) {
        const { state: a, sub: b, line, row, mark } = rows[x.id];
        const own = ownsStyle(st, x.id), at = wornAt(st, x.id), c = canBuy(st, x.id), n = needOf(st, x.id), locked = c.code === 'need';
        const pr = priceOf(st, x.id), price = !x.price ? t('career.style.free') : pr.price ? t('career.style.price', { n: num(pr.price) }) : t('career.style.zero');      // 이용권이 있으면 깎인 값
        a.textContent = at >= 0 ? t('career.style.using') : own ? t('career.style.own') : locked ? t('career.style.short.' + n.kind, { n: n.n }) : price;
        b.textContent = at >= 0 ? (x.shelf === 'cele' ? t('career.style.slot', { n: at + 1 }) : '') : own ? '' : locked ? price : pr.cut ? t('career.special.was', { n: num(pr.full) }) : wantAll(st) === x.id ? t('career.style.wanted') : '';
        const fresh = st.style.fresh.includes(x.id), seen = !own && st.style.seen.includes(x.id);
        line.textContent = starLine(x) || (fresh ? t('career.style.new') : seen ? t('career.style.seen') : '');      // 누구의 스타일인지가 늘 먼저다. 새로 열린 것은 이름 옆의 노란 표시로 안다
        line.classList.toggle('cr-hot', fresh && !x.star);
        mark.hidden = !fresh;
        row.classList.toggle('cr-st-on', at >= 0);
        row.classList.toggle('cr-st-can', c.ok);
        row.classList.toggle('cr-st-shut', locked);
      }
      function paint(told = '') {
        const x = styleOf(id), own = ownsStyle(st, id), at = wornAt(st, id), c = canBuy(st, id), cele = shelf === 'cele';
        for (const y of shelfList(shelf)) if (rows[y.id]) dress(y);
        dots.forEach((d, i) => { d.hidden = !st.style.fresh.some((k) => { const y = styleOf(k); return y && y.shelf === SHELVES[i]; }); });
        st.style.wear.cele.forEach((k, i) => { names[i].textContent = styleOf(k).name; });
        title.textContent = x.name;
        star.textContent = [starLine(x), !own && st.style.seen.includes(id) ? t('career.style.seen') : ''].filter(Boolean).join(', ');
        desc.textContent = x.desc;
        plus.textContent = id === PAIRED && !own && SHIP.abil.includes('ab_step') ? t('career.abil.gift') : '';
        need.textContent = told || needLine(st, x) || (kit.phone && cele ? gk : '');
        need.classList.toggle('cr-hot', !!told);
        const [label, off] = own ? (at === (cele ? slot : 0) ? ['career.style.using', true] : ['career.style.use', false])
          : c.ok ? ['career.style.buy', false] : wantAll(st) === id ? ['career.style.wanted', true] : ['career.style.want', false];
        const cost = priceOf(st, id);
        act.set({ label: c.ok && cost.cut && !cost.price ? t('career.style.take') : t(label, { n: num(cost.price) }), disabled: off });
        top.paint(st);
      }
      function choose(k) {
        id = k;
        if (next >= 0) { const n = next; next = -1; sg.mark(n, true); }       // 방금 산 것은 그 자리에 두고, 다음에 고를 것은 옆자리로
        look();
        if (st.style.fresh.includes(k)) look = kit.after(SEEN_MS, () => { const r = sawStyle(st, k); if (r.ok) { keep(r.state); paint(); } });
        paint();
        view.play({ shelf, id: k, names: true });
      }
      function fill(first, quiet = true) {
        list.clear();
        for (const k of Object.keys(rows)) delete rows[k];
        s.classList.toggle('cr-st-noslot', shelf !== 'cele');
        for (const x of shelfList(shelf)) {
          const it = kit.row(list, { key: 'i.' + x.id });
          it.sid = x.id;
          it.el.classList.add('cr-st-row');
          it.el.dataset.label = x.name;
          const l = el('span', 'cr-st-l', it.el), r = el('span', 'cr-st-s', it.el);
          const mark = el('u', 'cr-st-new', el('b', null, l, x.name), t('career.style.newTag'));
          rows[x.id] = { mark, row: it.el, line: el('i', null, l), state: el('b', null, r), sub: el('i', null, r) };
          if (x.star) rareFont(kit.ctx, wpStar(x.star).name);
        }
        sbox.hidden = shelf !== 'cele';
        for (const it of sg.items) it.hidden = shelf !== 'cele';
        note.textContent = '';
        el('span', null, note, t('career.style.honest'));
        if (gk && shelf === 'cele' && !kit.phone) el('span', null, note, gk);
        list.choose(shelfList(shelf).findIndex((x) => x.id === first), quiet);
      }
      function press() {
        const x = styleOf(id);
        if (ownsStyle(st, id)) {
          const r = wearStyle(st, id, slot);
          if (!r.ok) return false;
          keep(r.state); kit.sfx('ui_ok'); paint();
          pop(shelf === 'cele' ? names[slot] : rows[id].state, 1.3, 160);
          view.again();
          return undefined;
        }
        if (canBuy(st, id).ok) { buy(x); return undefined; }
        const r = wantStyle(st, id);
        if (!r.ok) return false;
        const short = canBuy(st, id).code === 'coin';
        keep(r.state);
        if (short) kit.refuse(coin.el); else kit.sfx('ui_ok');
        paint(t('career.style.set'));
        return undefined;
      }
      async function buy(x) {
        const pr = priceOf(st, x.id), left = num(st.wallet.coin - pr.price);
        const yes = await kit.ask(pr.cut && !pr.price ? { title: t('career.style.ask.take'), body: t('career.style.ask.take.body'), yes: t('career.style.ask.take.yes'), no: t('career.style.ask.no'), at: 1 } : { title: t('career.style.ask', { n: num(pr.price) }), body: pr.cut ? t('career.style.ask.coupon', { n: num(pr.cut), m: left }) : t('career.style.ask.body', { m: left }), yes: t('career.style.ask.yes'), no: t('career.style.ask.no'), at: 1 });
        if (yes !== true || !kit.alive()) return;
        const from = st.wallet.coin, r = buyStyle(st, x.id, slot);              // 규칙이 다시 본다: 두 번 눌러도 한 번만 산다
        if (!r.ok) { kit.refuse(act.el); return; }
        keep(r.state);
        kit.sfx('ui_start');
        rl.count(coin.el.querySelector('b'), from, st.wallet.coin, 400);
        paint();
        pop(rows[x.id].state, 1.6, 220);
        if (x.shelf === 'cele') { pop(names[slot], 1.4, 220); next = (slot + 1) % 3; }
        view.again();
      }
      sg.mark(0, true);
      hg.at = SHELVES.indexOf(shelf);
      hg.items[hg.at].el.classList.add('k2-on');
      fill(id);
    },
  });
}
