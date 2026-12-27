// src/ui/screens/career_gear.js — 상점의 꾸미기 탭: 머리 · 유니폼 · 팔 · 문신 · 양말 · 신발을 입어 보고, 사고, 입는다 (docs/SHOP_SPEC.md 5.3). 담당 ui.
//# allFunctionsCalledOnLoad
// 줄을 고르면 오른쪽의 내 선수가 그 자리에서 입는다(사지 않은 것도). 아래의 결정 판 하나가 사기 · 입기 · 벗기 · 목표로 삼기다. 규칙은 career/gear.js, 물건은 data/career/gear.js.
// 화면은 닫히지 않는다: 바뀔 때마다 새 문서를 save(state) 로 넘기고 그 자리에서 다시 그린다. 처음 온 날에는 모자 셋 가운데 하나를 고른다.
// params = { state, save(state), focus(먼저 보일 물건) } → 'back' | 'shop.abil' | 'shop.style' | 'shop.spon'

import { t } from '../text.js';
import { el, num, tint, reel, pop, cue } from './career_parts.js';
import { SEEN_MS, SLOTS, shopBar, shortLine, goodsPic, roomOf, meDef, sideways } from './career_shop.js';
import { SHIP, HUNT } from '../../data/career/loop.js';
import { GEAR, TATTOO_KEYS, FIRST_GIFT, gearOf, gearName, brandOf } from '../../data/career/gear.js';
import { goodsList, buyGear, wearGear, offGear, wantAny, sawAny, pickFirst, setsOf, gearDef, countOwn, wantAll } from '../../career/gear.js';
import { sponList } from '../../career/loop.js';
import { myClub } from '../career_view.js';
import { rareFont } from '../rarefont.js';

const VIEW = { hd: ['head'], kt: ['body'], ar: ['arm', 'L'], sk: ['feet'], bt: ['shoe'], tR: ['arm', 'R'], tL: ['arm', 'L'], tG: ['feet'], tN: ['head'] };
const NOTE = { hd: 'career.gear.capfly', kt: 'career.gear.kit', tt: 'career.gear.tattoo' };
const FIST_MS = 2300;                    // 산 뒤에 주먹을 쥐는 시간
const COUNT = { champ: 1, kd: 1, sv: 1 };

/** 값: 규칙이 가장 많이 깎이는 이용권까지 넣어 준다 → { full, cut 깎인 코인, price 낼 코인 } */
const costOf = (x) => ({ full: x.full, cut: x.full - x.price, price: x.price });
/** 방금 모은 세트의 한 줄 */
const setLine = (list) => { const x = (list || []).find((y) => y.kind === 'l') || (list || [])[0]; return x ? t(x.kind === 'l' ? 'career.gear.set.done' : 'career.gear.set.small', { brand: brandOf(x.brand).name, n: num(x.coin) }) : ''; };

/** 살 수 없는 까닭과 값 없이 받는 길 */
function whyLine(st, x) {
  const d = gearOf(x.id), out = [], n = st.gear.n || {};
  if (x.state === 'need') out.push(t('career.gear.need.' + d.need[0], { n: d.need[1] }));
  if (x.state === 'coin') out.push(shortLine(st, costOf(x).price - st.wallet.coin));
  if (!d.price) out.push(t('career.gear.only'));
  const other = st.me.role === 'GK' ? 'kd' : 'sv', gifts = (d.gift || []).filter(([k], i, all) => all.length !== 2 || k !== other);      // 넘어뜨리기와 선방 가운데 내 자리에서 하는 일만 적는다
  if (gifts.length > 2) out.push(t('career.gear.gift.gold'));
  else for (const [k, need] of gifts) {
    if (k === 'S21') { if (SHIP.hunt && HUNT.by[st.me.role]) out.push(t('career.gear.gift.S21')); } else if (COUNT[k]) out.push(t(k === 'champ' && need > 1 ? 'career.gear.gift.champ2' : 'career.gear.gift.' + k, { n: need, v: n[k] | 0 }));
  }
  return (d.price ? out : out.length > 1 ? out.slice(1) : out).join(' ');
}

/** 이 물건이 드는 세트의 형편: '작은 세트 2 / 3' (다 모은 것은 그다음 세트를) */
function setText(st, id) {
  const b = gearOf(id).brand;
  if (!SHIP.sets || !b) return '';
  const all = setsOf(st).filter((x) => x.brand === b), s = all.find((x) => x.have < x.need) || all[all.length - 1];
  return s ? t('career.gear.set.' + s.kind, { a: s.have, b: s.need }) : '';
}

export default function careerGear(ui, { state, save, focus = '' }) {
  let st = state;
  let first = SHIP.hats && !!st.gear && !st.gear.first;                   // 처음 온 손님: 모자 셋 가운데 하나를 고르기 전
  const goal = wantAll(st), start = [focus, goal].map(gearOf).find((x) => x && SLOTS.includes(x.slot));
  let slot = first ? 'hd' : start ? start.slot : SLOTS[0], id = '', at = TATTOO_KEYS[0];
  let step = () => {}, side = null;
  return ui.screen({
    k2: 'dense', name: 'career_gear', cls: 'cr-style cr-gear' + (first ? ' cr-gr-isfirst' : ''), back: 'back', onAlt: () => step(), onNav: (dir, kit) => sideways(kit, dir, side),
    build(s, kit) {
      rareFont(kit.ctx, GEAR.map((x) => x.name + x.desc).join(''));
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const top = shopBar(kit, st, 'gear'), rl = reel(kit);

      // 왼쪽 끝: 자리 여섯, 후원, 모은 수
      const nav = kit.enter(el('div', 'cr-gr-nav', s), 'left');
      const sg = kit.group(el('div', 'cr-gr-slots', nav), { axis: 'y', follow: true, wrap: true, sfx: 'ui_switch', onPick: (i, it, quiet) => enter(it.slot, quiet) });
      for (const k of SLOTS) {
        const b = el('button', 'cr-gr-slot', sg.el, t('career.gear.slot.' + k));
        const it = kit.item(b, { group: sg, key: 's.' + k });
        it.slot = k; it.dot = el('i', 'cr-st-dot', b);
      }
      const spon = SHIP.sponsor ? sponList(st) : [];
      let sb = null, si = null;
      if (spon.length) {
        sb = el('button', 'cr-gr-spon', nav);
        el('span', null, sb, t('career.spon.title'));
        el('b', null, sb);
        si = kit.item(sb, { key: 'spon', value: 'shop.spon', how: 'cut' });
      }
      const got = el('p', 'cr-gr-count', nav);
      el('span', null, got, t('career.gear.have'));
      const count = el('b', 'k2-num', got);

      // 가운데: 물건
      const hello = el('p', 'cr-gr-hello', s, first ? t('career.gear.first') : '');
      const list = kit.list('cr-gr-list', { pick: true, onPick: (i, it) => { if (it.gid) choose(it.gid); } });
      const rows = {};

      // 오른쪽: 내 선수, 문신을 붙일 자리, 고른 물건
      const R = el('div', 'cr-st-r', s), stage = el('div', 'cr-gr-stage', R);
      const room = roomOf(ui, kit, stage, st);
      const places = el('div', 'cr-gr-places', stage);
      const pg = kit.group(places, { axis: 'x', follow: true, sfx: 'ui_switch', onPick: (i, it) => { at = it.at; if (id) { dress(); paint(); } } });
      for (const k of TATTOO_KEYS) {
        const b = el('button', 'cr-st-slot', places);
        el('span', null, b, t('career.gear.at.' + k));
        const it = kit.item(b, { group: pg, key: 'p.' + k });
        it.at = k; it.now = el('b', null, b);
      }
      const D = kit.enter(el('div', 'cr-st-text', R), 'right'), head = el('div', 'cr-st-head', D);
      const title = el('b', 'k2-cut', head), brand = el('span', null, head), desc = el('p', null, D), why = el('p', 'cr-st-need', D);
      const note = el('p', 'cr-st-note', s, t('career.gear.honest'));

      const act = kit.act('', { key: 'act', press: () => press() });
      side = { list, left: () => sg.items[sg.at], right: () => (slot === 'tt' && !first ? pg.items[Math.max(0, pg.at)] : act), more: (dir) => { if (!si || kit.at !== si || dir !== 'down') return false; kit.focusOn(sg.items[0]); return true; } };      // 자리 여섯과 후원은 한 줄로 돈다
      act.el.classList.add('cr-btn-main');
      let far = false;                                          // 경기의 거리에서 보는 중
      const look = kit.subs([{ label: t('career.gear.match'), key: 'match', press: () => { zoom(!far); } }]).items[0];
      look.el.classList.add('cr-gr-far');
      const showFar = () => { const on = room.canMatch && !first; look.hidden = !on; look.el.hidden = !on; };
      showFar();
      room.ready(showFar);
      function zoom(on) {
        if (far === on) return;
        far = on;
        look.el.textContent = look.el.dataset.label = t(on ? 'career.gear.toRoom' : 'career.gear.match');
        s.classList.toggle('cr-gr-out', on);
        if (on) { dress(); room.match({ slot, id }); } else { room.match(null); dress(); }
      }

      let seeing = () => {}, fist = () => {}, goods = [];
      const keep = (x) => { st = x; save(x); };
      const wear = () => st.gear.wear, keyFor = () => (slot === 'tt' ? at : slot), rowOf = (k) => goods.find((x) => x.id === k);
      const worn = (k) => (slot === 'tt' ? TATTOO_KEYS.filter((p) => wear()[p] === k) : wear()[slot] === k ? [slot] : []);

      /** 내 선수가 고른 것을 입고 선다. 다른 자리의 입어 본 것은 벗는다 */
      function dress() {
        const g = { ...(gearDef(st) || {}), [keyFor()]: id };
        if (first) g[FIRST_GIFT.at] = FIRST_GIFT.also;
        room.show(meDef(st, g), ...(first ? ['head'] : VIEW[keyFor()]));
      }
      function paintRow(x) {
        const r = rows[x.id], on = worn(x.id), own = on.length > 0 || x.state === 'own' || x.state === 'worn', c = costOf(x), price = t('career.style.price', { n: num(c.price) }), need = gearOf(x.id).need, want = wantAll(st) === x.id;
        r.state.textContent = first ? '' : on.length ? t(slot === 'tt' ? 'career.gear.stuck' : slot === 'kt' ? 'career.gear.wearing' : 'career.gear.on.' + slot) : own ? t('career.gear.own') : !x.price ? t('career.gear.get') : x.state === 'need' ? t('career.gear.short.' + need[0], { n: need[1] }) : c.price ? price : t('career.style.zero');
        r.sub.textContent = first ? '' : on.length ? (slot === 'tt' ? on.map((p) => t('career.gear.at.' + p)).join(', ') : '') : own ? '' : want ? t('career.style.wanted') : !x.price ? '' : x.state === 'need' ? price : c.cut ? t('career.special.was', { n: num(c.full) }) : '';
        r.mark.hidden = !st.gear.fresh.includes(x.id);
        r.row.classList.toggle('cr-st-on', on.length > 0);
        r.row.classList.toggle('cr-st-can', !own && x.state === 'can');
        r.row.classList.toggle('cr-st-shut', !own && (x.state === 'need' || x.state === 'gift'));
      }
      function paint(told = '') {
        goods = goodsList(st, slot);
        if (first) goods = goods.filter((x) => FIRST_GIFT.pick.includes(x.id));
        for (const x of goods) if (rows[x.id]) paintRow(x);
        for (const it of sg.items) it.dot.hidden = !st.gear.fresh.some((k) => { const g = gearOf(k); return g && g.slot === it.slot; });
        if (sb) { const b = sb.lastChild, now = sponList(st).find((x) => x.on); b.textContent = now ? brandOf(now.id).name : t('career.spon.in'); b.classList.toggle('cr-hot', !now); }
        count.textContent = t('career.gear.count', { x: countOwn(st)[0], y: countOwn(st)[1] });
        for (const it of pg.items) {
          const can = gearOf(id).slot === 'tt' && gearOf(id).at.includes(it.at), now = wear()[it.at];
          it.now.textContent = now ? gearOf(now).name : t('career.gear.at.none');
          it.disabled = !can; it.el.classList.toggle('k2-off', !can);
        }
        const x = rowOf(id), d = gearOf(id), own = x.state === 'own' || x.state === 'worn', on = wear()[keyFor()] === id, tt = slot === 'tt', c = costOf(x);
        title.textContent = gearName(d);
        brand.textContent = [d.brand ? brandOf(d.brand).name : '', setText(st, id)].filter(Boolean).join(', ');
        desc.textContent = d.desc;
        const gk = tt && st.me.role === 'GK' && (at === 'tR' || at === 'tL');
        why.textContent = told || (first ? t('career.gear.first.bolt') : (own ? '' : whyLine(st, x)) || (gk ? t('career.gear.gkArm') : NOTE[slot] ? t(NOTE[slot]) : ''));
        why.classList.toggle('cr-hot', !!told);
        act.set(first ? { label: t('career.gear.first.ok'), disabled: false }
          : on ? { label: t(tt ? 'career.gear.peel' : 'career.gear.off'), disabled: false }
            : own ? { label: t(tt ? 'career.gear.stick' : slot === 'kt' ? 'career.gear.wear' : 'career.gear.do.' + slot), disabled: false }
              : x.state === 'can' ? { label: c.price ? t('career.gear.buy', { n: num(c.price) }) : t('career.style.take'), disabled: false }
                : !x.price ? { label: t('career.gear.gone'), disabled: true }
                  : wantAll(st) === id ? { label: t('career.gear.wanted'), disabled: true } : { label: t('career.gear.want'), disabled: false });
        top.paint(st);
      }
      function choose(k) {
        id = k;
        seeing(); fist();
        const d = gearOf(k);
        if (d.slot === 'tt') {
          const on = worn(k)[0], to = on || (d.at.includes(at) ? at : d.at.find((p) => !wear()[p]) || d.at[0]);       // 붙어 있으면 그 자리, 아니면 보던 자리, 안 되면 빈 자리
          if (to !== at || pg.at < 0) { at = to; pg.at = -1; const f = pg.onPick; pg.onPick = null; pg.mark(TATTOO_KEYS.indexOf(at), true); pg.onPick = f; }
        }
        if (st.gear.fresh.includes(k)) seeing = kit.after(SEEN_MS, () => { const r = sawAny(st, k); if (r.ok) { keep(r.state); paint(); } });
        if (far) zoom(false); else dress();
        paint();
      }
      function fill(quiet = true) {
        list.clear();
        for (const k of Object.keys(rows)) delete rows[k];
        goods = goodsList(st, slot);
        if (first) goods = goods.filter((x) => FIRST_GIFT.pick.includes(x.id));
        if (kit.phone && sb && !first) {                              // 폰에는 왼쪽 끝에 후원의 자리가 없다: 목록의 맨 윗줄
          const it = kit.row(list, { key: 'i.spon', value: 'shop.spon', how: 'cut' }), now = sponList(st).find((x) => x.on);
          it.el.classList.add('cr-st-row'); it.el.dataset.label = t('career.spon.title');
          el('b', null, el('span', 'cr-st-l', it.el), t('career.spon.title'));
          el('b', now ? null : 'cr-hot', el('span', 'cr-st-s', it.el), now ? brandOf(now.id).name : t('career.spon.in'));
        }
        for (const x of goods) {
          const it = kit.row(list, { key: 'i.' + x.id }), d = gearOf(x.id);
          it.gid = x.id;
          it.el.classList.add('cr-st-row');
          it.el.dataset.label = gearName(d);
          goodsPic(kit, d, it.el, myClub(st));
          const l = el('span', 'cr-st-l', it.el), r = el('span', 'cr-st-s', it.el), n = el('b', null, l, x.name), mark = el('u', 'cr-st-new', n, t('career.style.newTag'));
          if (d.brand) el('i', null, l, brandOf(d.brand).name);
          rows[x.id] = { mark, row: it.el, state: el('b', null, r), sub: el('i', null, r) };
        }
        const w = wantAll(st), pickOf = () => goods.find((x) => x.id === focus) || goods.find((x) => x.id === w) || goods.find((x) => worn(x.id).length) || goods.filter((x) => x.state === 'can').sort((a, b) => a.price - b.price)[0] || goods[0];
        const go = first ? goods[0] : pickOf();
        focus = '';
        id = '';
        list.choose(list.items.findIndex((x) => x.gid === go.id), quiet);
      }
      function enter(k, quiet) {
        slot = k;
        if (far) { far = false; look.el.textContent = look.el.dataset.label = t('career.gear.match'); s.classList.remove('cr-gr-out'); room.match(null); }
        s.classList.toggle('cr-gr-tt', k === 'tt');
        for (const it of pg.items) it.hidden = k !== 'tt';
        pg.at = -1;
        fill(quiet);
      }
      step = () => {
        if (first) return;
        if (slot === 'tt' && gearOf(id).at.length > 1) { const L = gearOf(id).at, to = L[(L.indexOf(at) + 1) % L.length]; pg.mark(TATTOO_KEYS.indexOf(to), false); kit.sfx('ui_switch'); return; }
        const n = (SLOTS.indexOf(slot) + 1) % SLOTS.length;
        if (kit.at && kit.at.g === sg) kit.focusOn(sg.items[n]); else { sg.mark(n, false); kit.sfx('ui_switch'); kit.focusOn(list.items[list.at], true); }
      };

      function cheer() {
        room.play({ shelf: 'cele', id: 'ce_fist' });
        fist();
        const off = kit.after(FIST_MS, () => { fist = () => {}; room.play(null); dress(); });
        fist = () => { off(); fist = () => {}; room.play(null); };
      }
      function press() {
        if (first) { gift(); return undefined; }
        const x = rowOf(id), own = x.state === 'own' || x.state === 'worn', key = keyFor();
        if (own) {
          const off = wear()[key] === id, r = off ? offGear(st, key) : wearGear(st, id, key);
          if (!r.ok) return false;
          keep(r.state); kit.sfx('ui_ok'); paint();
          if (off) { room.show(meDef(st), ...VIEW[key]); } else { dress(); pop(rows[id].state, 1.3, 160); room.flash(); }
          return undefined;
        }
        if (x.state === 'can') { buy(x); return undefined; }
        if (!x.price) return false;
        const r = wantAny(st, id);
        if (!r.ok) return false;
        keep(r.state);
        if (x.state === 'coin') kit.refuse(top.coin.el); else kit.sfx('ui_ok');
        paint(t('career.gear.want.set'));
        return undefined;
      }
      async function buy(x) {
        const c = costOf(x), left = num(st.wallet.coin - c.price), key = keyFor(), free = c.cut && !c.price;
        const lines = [free ? t('career.style.ask.take.body') : c.cut ? t('career.style.ask.coupon', { n: num(c.cut), m: left }) : t('career.gear.ask.body', { m: left })];
        if (!st.gear.own.some((k) => gearOf(k) && !(gearOf(k).gift || []).length && k !== FIRST_GIFT.also)) lines.push(t('career.gear.ask.first'));      // 처음 사는 날에 한 번 말해 준다
        const yes = await kit.ask({ title: free ? t('career.style.ask.take') : t('career.gear.ask', { name: gearName(gearOf(x.id)), n: num(c.price) }), body: lines.join(' '), yes: t(free ? 'career.style.ask.take.yes' : 'career.gear.ask.yes'), no: t('career.gear.ask.no'), at: 1 });
        if (yes !== true || !kit.alive()) return;
        const from = st.wallet.coin;
        const r = buyGear(st, x.id, true, slot === 'tt' ? key : '');      // 산 것은 바로 걸친다. 규칙이 다시 본다: 두 번 눌러도 한 번만 산다
        if (!r.ok) { kit.refuse(act.el); return; }
        keep(r.state);
        kit.sfx('ui_start');
        rl.count(top.coin.el.querySelector('b'), from, st.wallet.coin, 400);
        dress();
        paint(setLine(r.set));
        if (r.set && r.set.length) cue(kit, 'cheer');
        pop(rows[x.id].state, 1.6, 220);
        room.flash();
        cheer();
      }
      function gift() {
        const r = pickFirst(st, id);
        if (!r.ok) { kit.refuse(act.el); return; }
        const got = id;
        keep(r.state);
        first = false;
        s.classList.remove('cr-gr-isfirst');
        hello.textContent = '';
        for (const it of [...sg.items, si]) if (it) it.hidden = false;
        cue(kit, 'cheer');
        focus = got;
        showFar();
        sg.at = -1;
        sg.mark(SLOTS.indexOf('hd'), true);
        kit.focusOn(list.items[list.at], true);
        room.show(meDef(st), 'body');
        room.flash();
        cheer();
      }

      if (first) for (const it of [...sg.items, si]) if (it) it.hidden = true;
      sg.at = SLOTS.indexOf(slot);
      sg.items[sg.at].el.classList.add('k2-on');
      enter(slot, true);
      kit.focusOn(list.items[list.at], true);
      kit.enter(note, 'fade');
    },
  });
}
