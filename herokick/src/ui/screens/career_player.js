// src/ui/screens/career_player.js — '선수' 탭: 능력치와 포인트, 자동 훈련, 특별 훈련, 외형 (docs/CAREER_SPEC.md 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 포인트는 여기서 임시로 나누고 [이대로 올리기] 에서 한꺼번에 정한다. 문서를 바꾸는 것은 컨트롤러다.
// 올리거나 훈련하고 나면 이 화면에 머물며 무엇이 얼마나 올랐는지 하나씩 세어 보인다(told). 나눌 포인트가 없으면 결정 판이 앞으로 가는 길이다.
// params = { state, focus, told: null | { was, bars } | { train }, next: 앞으로 가는 단추를 늘 보일까, onDrill(id): 훈련 종목은 화면을 닫지 않고 바로 저장한다 }
// → 'back' | 'tab.*' | { act: 'spend', pts } | { act: 'train' } | { act: 'reset' } | { act: 'look' } | { act: 'style' } | { act: 'name' } | { act: 'book' }(기록장) | { act: 'onward' }

import { t } from '../text.js';
import { el, cue, num, tint, shirtOf, careerBar, fig, pf, attrRow, lookRows, lookView, bodyOf, reel, pop } from './career_parts.js';
import { CB } from '../../data/career/career_balance.js';
import { ATTRS, attrOrder, isLocked, ovrOf } from '../../career/attrs.js';
import { nameOpen } from '../../career/state.js';
import { attrCap, recommendAp, canSpend, drills, trainPrice, resetCost, gaugeNeed } from '../../career/growth.js';
import { getNation } from '../../data/career/nations.js';
import { seasonOver } from '../../career/season.js';
import { cardOf, wornKit, xpOf, myClub, attrName, popText } from '../career_view.js';

export default function careerPlayer(ui, { state: st, focus = null, told = null, next = false, onDrill = null }) {
  const m = st.me;
  const add = ATTRS.map(() => 0);
  const spent = () => add.reduce((a, b) => a + b, 0);
  const can = m.ap > 0, go = !!(told || next);
  const order = attrOrder();
  let auto = () => {};
  return ui.screen({
    k2: 'dense', name: 'career_player', cls: 'cr-me', back: 'back', focusKey: focus || (can ? 'a.' + ATTRS[order[0]] : 'drill'),
    onAlt: () => auto(),
    onNav: (dir, kit) => {                                   // 나눌 포인트가 없으면 왼쪽 · 오른쪽은 옆 칸으로
      const g = kit.at && kit.at.g;
      if (can || !kit.grid || g !== kit.grid || (dir !== 'left' && dir !== 'right') || kit.at.change) return false;
      const k = g.items.indexOf(kit.at) + (dir === 'left' ? -kit.rows : kit.rows);
      if (g.items[k]) g.choose(k);
      return true;
    },
    build(s, kit) {
      const club = myClub(st), p = cardOf(st, false);
      kit.bg('locker').classList.add('cr-room');
      tint(s, club);
      careerBar(kit, st, { tab: 'player' });
      kit.rows = kit.phone ? 5 : 7;

      // 능력치
      const A = el('div', 'cr-at-grid', s);
      const g = kit.grid = kit.group(A, { axis: 'y', follow: true, wrap: false });
      const note = el('p', 'cr-me-note', s);
      const grew = told && told.was ? m.attr.map((v, i) => v - told.was[i]) : told && told.train ? ATTRS.map((a) => { const r = told.train.find((z) => z.attr === a); return r ? r.up : 0; }) : null;      // 방금 오른 만큼: 막대의 끝과 +n
      const rows = [];
      const explain = (i) => {
        const a = ATTRS[i];
        note.textContent = isLocked(i) ? t('career.attr.soon.note')
          : `${attrName(a)}: ${t('career.me.gauge', { a: Math.round(m.gauge[i]), b: gaugeNeed(m.attr[i]) })}, ${CB.soon.includes(a) ? t('career.attr.part.note') : t('career.attr.cap', { n: attrCap(m.lv) })}`;
      };
      for (const i of order) {                                // 지금 경기에 쓰이는 능력치 먼저
        const a = ATTRS[i];
        rows[i] = attrRow(kit, g, {
          key: 'a.' + a, label: attrName(a), value: m.attr[i], max: 99, locked: isLocked(i), tag: isLocked(i) ? t('career.attr.soon') : null, onFocus: () => explain(i),
          step: can ? (d) => { add[i] += d; if (add[i] < 0 || (d > 0 && !canSpend(st, add))) { add[i] -= d; return false; } paint(true); return true; } : null,
        });
      }
      // 자동 훈련: 마지막 칸에서 종목을 고르면 바로 저장된다
      const dl = drills(), dn = el('div', 'cr-at cr-drill', A);
      el('span', 'cr-at-l', dn, t('career.me.drill'));
      const fx = (id) => { const d = dl.find((z) => z.id === id); return `${t('career.drill.' + id)}: ${t('career.me.drill.fx', { a: attrName(d.main), b: attrName(d.sub) })}`; };
      const dit = kit.item(dn, { group: g, key: 'drill', onFocus: () => { note.textContent = fx(dl[dit.choice.at].id); } });
      kit.choice(dit, { options: dl.map((d) => ({ value: d.id, label: t('career.drill.' + d.id) })), at: Math.max(0, dl.findIndex((d) => d.id === st.train.last)), as: 'step', onChange: (id) => { if (onDrill) onDrill(id); note.textContent = fx(id); } });
      A.querySelectorAll('.cr-at').forEach((n) => kit.enter(n, 'row'));

      // 오른쪽: 내 유니폼과 지금의 나 — 방금 무언가 했으면 그 결과가 그 자리에 선다
      const R = kit.enter(el('div', 'cr-me-r', s), 'right');
      let ovr = null;
      const rl = reel(kit);
      if (told) gains(kit, rl, R, told, m, p.role);
      else {
        shirtOf(kit, R, { club, gear: wornKit(st), name: p.name, no: p.no, w: kit.phone ? 90 : 132 });
        const f = el('div', 'cr-figs', R);
        ovr = fig(f, p.ovr, t('career.look.ovr'));
        fig(f, st.season.my.m ? (st.season.my.rateSum / st.season.my.m).toFixed(1) : '-', t('career.look.rating'));
        fig(f, popText(m.pop), t('career.hub.pop'));
      }
      const x = xpOf(st);
      pf(R, t('career.hub.lv', { n: m.lv }), x.capped ? t('career.hub.full') : `${num(x.v)} / ${num(x.max)}`, 'cr-me-xp');
      kit.meter(R, x.max ? x.v / x.max : 1);
      const left = el('div', 'cr-left', R);
      el('span', null, left, t('career.make.leftWord'));
      const pts = el('b', 'k2-num', left, String(m.ap));
      const nation = getNation(p.nation), tot = total(st);
      const facts = el('div', 'cr-me-facts', R);
      el('p', null, facts, [nation ? nation.ko : '', t('career.me.age', { n: m.age })].filter(Boolean).join(', '));
      el('p', null, facts, `${t('career.foot.' + p.foot)}, ${p.h}cm ${p.w}kg`);
      el('p', null, facts, `${t('career.look.total')} ${t('career.me.total.line', { m: tot.m, g: tot.g, a: tot.a })}`);
      kit.item(el('button', 'k2-item cr-link cr-soft cr-tobook', facts, t('career.book.title')), { key: 'book', value: { act: 'book' } });

      // 결정 판과 곁 단추
      const price = trainPrice(st), poor = st.wallet.coin < price, used = m.apUsed.some((v) => v > 0);
      const onward = { label: t(seasonOver(st) ? 'career.hub.toEnd' : 'career.post.next'), key: 'onward', value: { act: 'onward' } };
      const list = [
        can && { label: t('career.look.auto'), key: 'auto', cls: 'cr-soft', press: () => auto(), sfx: '' },
        { label: t('career.look.train'), key: 'train', d: st.train.paid ? t('career.look.done') : t('career.look.coin', { n: price }), disabled: st.train.paid || poor, value: { act: 'train' }, say: st.train.paid ? 'career.me.extra.done' : poor ? 'career.me.poor' : 'career.me.extra.note', sfx: 'ui_start' },
        { label: t('career.make.s5'), key: 'look', value: { act: 'look' }, say: 'career.me.look.note' },
        { label: t('career.style.entry'), key: 'style', value: { act: 'style' }, say: 'career.style.honest' },
        { label: t('career.look.tag'), key: 'name', value: { act: 'name' }, say: nameOpen(st) ? 'career.me.name.open' : 'career.me.name.no' },
        { label: t('career.look.reset'), key: 'reset', d: used && m.freeReset ? t('career.look.free') : t('career.look.coin', { n: resetCost(st) }), disabled: !used, value: { act: 'reset' }, say: used ? '' : 'career.me.empty', cls: used && m.freeReset ? 'cr-free' : '' },
        can && go && onward,
      ].filter(Boolean);
      const act = can ? kit.act(t('career.me.ok'), { key: 'spend', press: () => (spent() ? { act: 'spend', pts: [...add] } : false), sfx: 'ui_start' }) : kit.act(onward.label, { ...onward, sfx: 'ui_ok' });
      act.el.classList.add('cr-btn', 'cr-btn-main');
      const sg = kit.subs(list.map((o) => ({ label: o.label, key: o.key, value: o.value, press: o.press, disabled: o.disabled, sfx: o.sfx, onFocus: o.say === undefined ? undefined : () => { note.textContent = o.say ? t(o.say) : ''; } })));
      sg.items.forEach((it, i) => { it.el.classList.add('cr-sub'); for (const c of (list[i].cls || '').split(' ')) if (c) it.el.classList.add(c); if (list[i].d) el('i', null, it.el, list[i].d); });

      function paint(live) {
        const n = m.ap - spent();
        pts.textContent = String(n);
        left.classList.toggle('cr-left-some', n > 0);
        if (live) pop(pts, 1.35, 140);
        const now = m.attr.map((v, i) => v + add[i]);
        order.forEach((i) => rows[i].set(now[i], add[i] || (grew && !spent() ? grew[i] : 0)));
        if (ovr) { const o = String(Math.round(ovrOf(now, m.role))); if (o !== ovr.textContent) { ovr.textContent = o; ovr.classList.toggle('cr-up', Number(o) > p.ovr); if (live) pop(ovr); } }
        if (can) act.el.classList.toggle('k2-off', !spent());
      }
      auto = () => { if (!can) return; const r = recommendAp(st); r.forEach((v, i) => { add[i] = v; }); cue(kit, 'bar'); paint(true); kit.focusOn(act, true); };
      paint();
      explain(order[0]);
    },
  });
}

const BARS = ['attack', 'defense', 'speed', 'tech'];
/** 방금 한 일의 결과를 하나씩 세어 보인다: 포인트를 쓴 뒤에는 경기에서 쓰는 값 넷의 전과 뒤, 훈련한 뒤에는 능력치와 차오른 막대 */
function gains(kit, rl, parent, told, m, role) {
  const box = el('div', 'cr-gains', parent);
  if (told.was) {
    const a = Math.round(ovrOf(told.was, role)), b = Math.round(ovrOf(m.attr, role));
    const o = el('div', 'cr-gains-o', box);
    el('span', null, o, t('career.look.ovr'));
    const v = el('b', 'k2-num', o, String(a));
    if (b > a) rl.at(560, () => { v.textContent = String(b); v.classList.add('cr-up'); pop(v, 1.6); cue(kit, 'level'); });
  }
  el('p', 'cr-gains-h', box, t(told.train ? 'career.me.told.train' : 'career.me.told.spend'));
  const line = (i, name, from, to, plus, a, b) => {
    const r = el('div', 'cr-gains-r', box);
    const f = pf(r, name, from);
    const up = el('i', 'k2-num', f.row);
    const bar = kit.meter(r, a, 0);
    rl.at(140 + i * 90, () => {
      rl.sweep(300, (k) => bar.set(b < a ? 0 : a, (b < a ? b : b - a) * k));
      if (to !== from) rl.count(f, from, to, 300, { tick: false });
      if (plus > 0) { up.textContent = '+' + plus; pop(up); }
      cue(kit, 'bar');
    });
  };
  if (told.train) told.train.forEach((x, i) => line(i, attrName(x.attr), x.now - x.up, x.now, x.up, x.up ? 0 : Math.max(0, x.gauge - x.add) / gaugeNeed(x.now), x.gauge / gaugeNeed(x.now)));
  else BARS.forEach((k, i) => line(i, t('career.bar.' + k), told.bars[0][k], told.bars[1][k], told.bars[1][k] - told.bars[0][k], told.bars[0][k] / 99, told.bars[1][k] / 99));
}

/** 통산: 지난 시즌들 + 이번 시즌 + 골이야컵에서 뛴 경기 */
export function total(st) {
  const o = { m: 0, g: 0, a: 0 };
  for (const h of st.history) { o.m += h.m; o.g += h.g; o.a += h.a; }
  if (!st.season.end) { const r = st.season.my.raw; o.m += r.m; o.g += r.g; o.a += r.a; }
  const c = st.book && st.book.cup && st.book.cup.raw;
  if (c) for (const k of ['m', 'g', 'a']) o[k] += c[k] || 0;
  return o;
}

/** 외형 바꾸기: 머리 · 얼굴은 무료, 가지지 않은 축구화 색은 코인 → { look } | null */
export function careerLook(ui, { state: st }) {
  const m = st.me;
  const look = { ...m.look };
  const cost = () => (m.ownBoots.includes(look.boots) ? 0 : CB.shop.boots);
  const done = () => (cost() > st.wallet.coin ? false : { look });
  return ui.screen({
    k2: 'dense', name: 'career_look', cls: 'cr-lookroom', back: false, focusKey: 'skin',
    onNav: (dir, kit) => { if (dir === 'next') { const v = done(); if (v) { cue(kit, 'ok'); kit.close(v); } else kit.refuse(kit.main.el); return true; } return false; },
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const bar = kit.bar(t('career.me.look'), { note: m.name });
      bar.querySelector('.k2-back').classList.add('cr-back');
      kit.coin(bar, num(st.wallet.coin), t('career.coin')).el.classList.add('cr-coin');
      const list = kit.list('cr-look-list');
      const draw = bodyOf(ui, kit, s, () => ({ ...m, look: { ...look } }), myClub(st));
      const note = el('p', 'cr-look-note', s);
      const paint = (key) => {
        draw(lookView(key));
        const c = cost(), poor = c > st.wallet.coin;
        note.textContent = !c ? t('career.me.look.free') : poor ? t('career.me.poor') : t('career.me.boots', { n: c });
        note.classList.toggle('cr-bad', poor);
        act.el.classList.toggle('k2-off', poor);
      };
      const act = kit.act(t('career.me.look.ok'), { key: 'done', press: done, sfx: 'ui_start' });
      act.el.classList.add('cr-btn-main');
      kit.subs([{ label: t('common.back'), key: 'cancel', value: false, sfx: 'ui_back', how: 'back' }]).items[0].el.classList.add('cr-keys-only');
      lookRows(kit, list, look, paint, (key) => draw(lookView(key)), m.ownBoots);
      paint();
    },
  }).then((v) => v || null);
}
