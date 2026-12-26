// src/ui/screens/career_style.js — 스타일 상점의 진열대: 세리머니 · 슛 폼 · 드리블을 보고, 사고, 쓴다 (docs/CAREER_SPEC.md 22장). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽 목록에서 고르면 오른쪽에 내 선수가 서고, 아래의 결정 판 하나가 사기 · 쓰기 · 목표로 삼기가 된다. 규칙은 career/style.js, 물건은 data/career/styles.js.
// 화면은 닫히지 않는다: 사고 쓸 때마다 새 문서를 save(state) 로 넘기고 그 자리에서 다시 그린다. params = { state, save(state) } → 'back'

import { t } from '../text.js';
import { el, num, tint, shirtOf, reel, pop, calmMode } from './career_parts.js';
import { SHELVES, shelfList, ownsStyle, needOf, canBuy, priceOf, gamesFor, wantOf, wornAt, buyStyle, wearStyle, wantStyle, sawStyle } from '../../career/style.js';
import { styleOf, STYLES } from '../../data/career/styles.js';
import { wpStar } from '../../data/career/wordplay.js';
import { buildOf } from '../../career/attrs.js';
import { cardOf, myClub } from '../career_view.js';
import { rareFont } from '../rarefont.js';

const SEEN_MS = 800;                     // 새로 열린 줄을 이만큼 보면 표시가 사라진다
const FAR = 40;                          // 이보다 많은 경기가 남았으면 경기 수를 적지 않는다
const starLine = (x) => (x.star ? t('career.style.star', { name: wpStar(x.star).name }) : '');

/** 살 수 없는 까닭과 값 없이 받는 길을 한 줄로 */
function needLine(st, x) {
  if (ownsStyle(st, x.id)) return '';
  const c = canBuy(st, x.id), n = needOf(st, x.id), out = [];
  if (c.code === 'need') out.push(t('career.style.need.' + (n.kind === 'deed' ? 'deed.' + st.me.role : n.kind), { n: n.n, v: n.v }));
  else if (c.code === 'coin') { const m = gamesFor(st, c.miss); out.push(t(m > FAR ? 'career.style.short.far' : 'career.style.short', { n: num(c.miss), m })); }
  if (x.gift) out.push(t('career.style.gift.' + x.gift[0], { v: st.style.n[x.gift[0]] }));
  return out.join(' ');
}

/** 처음 고를 줄: 목표 → 살 수 있는 가장 싼 것 → 쓰는 중인 것 */
function firstOf(st, shelf) {
  const list = shelfList(shelf);
  return (list.find((x) => x.id === st.style.want) || list.find((x) => canBuy(st, x.id).ok) || list.find((x) => wornAt(st, x.id) >= 0) || list[0]).id;
}

/**
 * 오른쪽에 선 내 선수. 방(gfx/lookroom.js)에 play 가 있으면 그 동작을 되풀이해 보이고, 없으면 서 있기만 하며, 방이 없으면 유니폼을 건다.
 * 동작 담당이 play({ shelf, id, kick, onKick }) 를 방에 더하면 이 파일은 고치지 않아도 움직인다 → { show(shelf, id), again() }
 */
function stage(ui, kit, parent, st) {
  const box = kit.enter(el('div', 'cr-st-view k2-noswipe', parent), 'fade');
  const kick = el('span', 'cr-st-kick', box), P = ui.ctx.portraits, club = myClub(st), p = cardOf(st, false);
  let room = null, shut = false, now = null, turned = false;
  const def = { id: 'me', kind: 'custom', ext: {}, look: p.look, build: buildOf(p.h, p.w), height: p.h / 100, role: p.role, no: p.no, name: p.name, nameEn: p.nameEn, club: club ? club.id : '' };
  const flat = () => { if (!shut) shirtOf(kit, box, { club, name: p.name, no: p.no, w: Math.min(box.clientHeight * 0.72, 230 * kit.U) }); };
  const face = () => {
    const o = { calm: calmMode(ui.ctx), ruler: null };
    if (turned) room.show(def, { ...o, view: 'head' });              // 돌려 본 뒤 줄을 바꾸면 정면으로: 보는 자리가 바뀔 때만 방이 각을 처음으로 되돌린다
    turned = false;
    room.show(def, { ...o, view: 'body' });
  };
  const play = () => {
    if (!room || !now || typeof room.play !== 'function') return;
    kick.textContent = '';
    room.play({ ...now, kick: null, onKick: (k) => { if (!shut) kick.textContent = k ? t('career.style.kick', { kind: t('career.style.kick.' + k) }) : ''; } });
  };
  if (P && P.lookRoom) {
    P.lookRoom().then((r) => {
      if (shut) { if (r) r.close(); return; }
      if (!r) { flat(); return; }
      room = r;
      r.el.className = 'cr-room3d';
      box.prepend(r.el);
      face(); play();
    }, flat);
    let x = 0, on = false, v = 0, at = 0;
    box.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || !kit.alive()) return; on = true; x = ev.clientX; v = 0; at = ev.timeStamp; try { box.setPointerCapture(ev.pointerId); } catch { /* 합성한 누름 */ } });
    box.addEventListener('pointermove', (ev) => {
      if (!on || !room) return;
      const d = (ev.clientX - x) * 0.55, dt = Math.max(1, ev.timeStamp - at);
      x = ev.clientX; at = ev.timeStamp; v = v * 0.6 + (d / dt) * 0.4;
      if (d) { room.turn(d); turned = true; }
    });
    const up = (ev) => { if (on && room && ev.timeStamp - at < 80) room.fling(v * 130); on = false; };
    for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, up);
  } else flat();
  kit.onClose(() => { shut = true; if (room) { if (typeof room.play === 'function') room.play(null); room.close(); } });
  return {
    show(shelf, id) { now = { shelf, id }; if (room) { if (turned) face(); play(); } },
    again: play,
  };
}

export default function careerStyle(ui, { state, save }) {
  let st = state;
  const goal = wantOf(st);
  let shelf = goal ? styleOf(goal.id).shelf : 'cele';
  let id = firstOf(st, shelf), slot = 0, next = -1;
  let step = () => {};
  return ui.screen({
    k2: 'dense', name: 'career_style', cls: 'cr-style', back: 'back', focusKey: 'i.' + id, onAlt: () => step(),
    build(s, kit) {
      rareFont(kit.ctx, STYLES.map((x) => x.name + x.desc).join(''));
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const bar = kit.bar(t('career.style.title'));
      bar.querySelector('.k2-back').classList.add('cr-back');
      const tabs = kit.tabs(bar, SHELVES.map((x) => t('career.style.tab.' + x)), SHELVES.indexOf(shelf), (i, quiet) => { shelf = SHELVES[i]; fill(firstOf(st, shelf), quiet); });
      const dots = tabs.items.map((it) => el('i', 'cr-st-dot', it.el));
      const coin = kit.coin(bar, num(st.wallet.coin), t('career.coin'));
      coin.el.classList.add('cr-coin');
      const cards = el('span', 'cr-st-cards', bar);              // 스페셜 미션에서 받은 이용권
      const rl = reel(kit);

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
      step = () => { if (shelf === 'cele') sg.mark((slot + 1) % 3, false); };
      const gk = st.me.role === 'GK' ? t(ui.ctx.portraits && ui.ctx.portraits.endScene ? 'career.style.gk' : 'career.style.gkPlain') : '';
      const note = el('p', 'cr-st-note', s);

      // 오른쪽: 내 선수와 고른 물건
      const R = el('div', 'cr-st-r', s);
      const view = stage(ui, kit, R, st);
      const D = kit.enter(el('div', 'cr-st-text', R), 'right');
      const head = el('div', 'cr-st-head', D);
      const title = el('b', 'k2-cut', head), star = el('span', null, head), desc = el('p', null, D), need = el('p', 'cr-st-need', D);
      const act = kit.act('', { key: 'act', press: () => press() });
      act.el.classList.add('cr-btn-main');

      let look = () => {};                                    // 새로 열린 줄을 보는 시계를 멈춘다
      const keep = (x) => { st = x; save(x); };

      function dress(x) {
        const { state: a, sub: b, line, row, mark } = rows[x.id];
        const own = ownsStyle(st, x.id), at = wornAt(st, x.id), c = canBuy(st, x.id), n = needOf(st, x.id), locked = c.code === 'need';
        const pr = priceOf(st, x.id), price = !x.price ? t('career.style.free') : pr.price ? t('career.style.price', { n: num(pr.price) }) : t('career.style.zero');      // 이용권이 있으면 깎인 값
        a.textContent = at >= 0 ? t('career.style.using') : own ? t('career.style.own') : locked ? t('career.style.short.' + n.kind, { n: n.n }) : price;
        b.textContent = at >= 0 ? (x.shelf === 'cele' ? t('career.style.slot', { n: at + 1 }) : '') : own ? '' : locked ? price : pr.cut ? t('career.special.was', { n: num(pr.full) }) : st.style.want === x.id ? t('career.style.wanted') : '';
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
        need.textContent = told || needLine(st, x) || (kit.phone && cele ? gk : '');
        need.classList.toggle('cr-hot', !!told);
        const [label, off] = own ? (at === (cele ? slot : 0) ? ['career.style.using', true] : ['career.style.use', false])
          : c.ok ? ['career.style.buy', false] : st.style.want === id ? ['career.style.wanted', true] : ['career.style.want', false];
        const cost = priceOf(st, id);
        act.set({ label: c.ok && cost.cut && !cost.price ? t('career.style.take') : t(label, { n: num(cost.price) }), disabled: off });
        cards.textContent = [[100, 'career.style.coupon100'], [50, 'career.style.coupon50']].map(([o, k]) => [k, st.quest ? st.quest.coupons.filter((c) => c.off === o).length : 0]).filter((c) => c[1]).map(([k, n]) => t(k, { n })).join(', ');
      }
      function choose(k) {
        id = k;
        if (next >= 0) { const n = next; next = -1; sg.mark(n, true); }       // 방금 산 것은 그 자리에 두고, 다음에 고를 것은 옆자리로
        look();
        if (st.style.fresh.includes(k)) look = kit.after(SEEN_MS, () => { const r = sawStyle(st, k); if (r.ok) { keep(r.state); paint(); } });
        paint();
        view.show(shelf, k);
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
      fill(id);
    },
  });
}
