// src/ui/screens/career_spon.js — 상점의 후원 화면: 네 상표를 견주어 보고 꾹 눌러 도장을 찍는다 (docs/SHOP_SPEC.md 5.5 · 7.3). 담당 ui.
//# allFunctionsCalledOnLoad
// 꾸미기 탭의 '후원'이나 운동장의 줄에서 온다. 이름표는 상점과 같은 자리이고, 돌아가면 꾸미기 탭이다. 결정 판이 계약서처럼 꾹 누르는 판이라 제 화면을 가진다.
// params = { state, save(state) } → 'shop.gear' | 'shop.abil' | 'shop.style'

import { t } from '../text.js';
import { el, num, tint, reel, cue, gate, holdOn, strike, anim, stillMode, calmMode } from './career_parts.js';
import { shopBar, sponText, brandMark, roomOf, meDef, sideways } from './career_shop.js';
import { seal, HOLD_MS } from './career_sign.js';
import { brandOf, gearOf, gearName } from '../../data/career/gear.js';
import { SPON_RULE } from '../../data/career/loop.js';
import { sponList, signSpon } from '../../career/loop.js';
import { gearDef, owned } from '../../career/gear.js';
import { myClub } from '../career_view.js';
import { rareFont } from '../rarefont.js';

export default function careerSpon(ui, { state, save }) {
  let st = state;
  const open = gate(300);
  let side = null;
  return ui.screen({
    k2: 'dense', name: 'career_spon', cls: 'cr-style cr-spon', back: 'shop.gear', onNav: (dir, kit) => sideways(kit, dir, side),
    build(s, kit) {
      const offers = sponList(st), had = offers.find((x) => x.on);
      rareFont(kit.ctx, offers.map((x) => { const b = brandOf(x.id); return b.name + b.slogan + b.joke; }).join(''));
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const top = shopBar(kit, st, 'gear'), rl = reel(kit);
      let id = had ? had.id : offers[0].id, stamped = false;

      el('p', 'cr-sp-head', s, had ? t('career.spon.title') : t('career.spon.come'));
      const list = kit.list('cr-sp-list', { pick: true, onPick: (i, it) => { if (!stamped) choose(it.bid); } });
      const rows = {};
      for (const x of offers) {
        const it = kit.row(list, { key: 'i.' + x.id }), b = brandOf(x.id);
        it.bid = x.id;
        it.el.classList.add('cr-st-row', 'cr-sp-row');
        it.el.dataset.label = b.name;
        brandMark(x.id, it.el);
        const l = el('span', 'cr-st-l', it.el);
        el('b', null, l, b.name);
        el('i', null, l, b.slogan);
        el('i', 'cr-sp-pay', l, sponText(x));
        rows[x.id] = el('span', 'cr-st-s', it.el);
      }

      const R = el('div', 'cr-st-r', s), stage = el('div', 'cr-gr-stage', R), room = roomOf(ui, kit, stage, st);
      const D = kit.enter(el('div', 'cr-st-text', R), 'right'), head = el('div', 'cr-st-head', D);
      const title = el('b', 'k2-cut', head), joke = el('span', null, head), pay = el('p', null, D), rule = el('p', 'cr-sp-rule', D), why = el('p', 'cr-st-need', D);
      const stampBox = el('div', 'cr-seal cr-sp-seal cr-wait', D);
      const note = el('p', 'cr-st-note', s, t('career.spon.cap', { n: num(Math.round(SPON_RULE.cap * st.club.wage)) }));

      const act = kit.act(t('career.sign.hold'), { key: 'act', sfx: '', press: () => press() });
      act.el.classList.add('cr-btn-main', 'cr-sp-ok');
      side = { list, right: () => act };

      function paint() {
        const x = offers.find((y) => y.id === id), b = brandOf(id), now = st.spon ? st.spon.id : '', gift = gearOf(x.gift);
        for (const y of offers) { rows[y.id].textContent = y.id === now ? t('career.spon.on') : ''; rows[y.id].parentNode.classList.toggle('cr-st-on', y.id === now); }
        title.textContent = b.name; joke.textContent = b.joke;
        pay.textContent = sponText(x);
        rule.textContent = t('career.spon.rule', { brand: b.name });
        why.textContent = now === id ? '' : now ? t('career.spon.swap', { brand: b.name }) : owned(st, x.gift) ? t('career.spon.gift.own', { n: num(st.club.wage) }) : t('career.spon.gift', { item: gearName(gift) });
        act.set({ label: t(now === id ? 'career.spon.on' : 'career.sign.hold'), disabled: now === id });
      }
      function choose(k) {
        id = k;
        const g = gearOf(offers.find((x) => x.id === k).gift);
        room.show(meDef(st, { ...(gearDef(st) || {}), [g.slot]: g.id }), 'arm', 'L');
        paint();
      }
      function doStamp() {
        const from = st.wallet.coin, r = signSpon(st, id);
        if (!r.ok) { kit.refuse(act.el); return; }
        stamped = true;
        s.classList.add('cr-sp-signed');
        st = r.state;
        save(st);
        const b = brandOf(id);
        stampBox.textContent = '';
        stampBox.appendChild(seal(b.name.slice(0, 2)));
        stampBox.classList.remove('cr-wait');
        cue(kit, 'stamp');
        if (!stillMode() && !calmMode(kit.ctx)) anim(stampBox, [{ scale: '2.6', opacity: 0 }, { scale: '.94', opacity: 1, offset: 0.6 }, { scale: '1', opacity: 1 }], { duration: 190 });
        paint();
        if (st.wallet.coin !== from) rl.count(top.coin.el.querySelector('b'), from, st.wallet.coin, 400);
        why.textContent = t('career.spon.done', { brand: b.name });
        kit.after(420, () => {
          cue(kit, 'cheer');
          strike(kit, b.name, r.gift ? t('career.gear.post.gift', { name: gearName(gearOf(r.gift)) }) : r.coin ? t('career.spon.gift.own', { n: num(r.coin) }) : t('career.spon.rule', { brand: b.name }), 900);
        });
        room.play({ shelf: 'cele', id: 'ce_fist' });
        kit.after(stillMode() ? 3200 : 2200, () => { if (kit.alive()) kit.close('shop.gear'); });
      }
      const press = holdOn(kit, act.el, {
        ms: HOLD_MS, ready: () => open() && !stamped && kit.alive() && (!st.spon || st.spon.id !== id),
        start: () => cue(kit, 'pen'), step: () => {}, done: doStamp,
        tap: () => { why.textContent = t('career.sign.hold.tip'); cue(kit, 'move'); },
      });
      list.choose(offers.findIndex((x) => x.id === id), true);
      kit.focusOn(list.items[list.at], true);
      kit.enter(note, 'fade');
    },
  });
}
