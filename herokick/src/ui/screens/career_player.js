// src/ui/screens/career_player.js — '선수' 탭: 능력치와 포인트, 훈련, 외형 (CAREER_SPEC 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 76

import { t } from '../text.js';
import { el, cue, num, tint, shirtOf, careerBar, fig, pf, attrRow, lookRows, lookView, bodyOf, reel, pop } from './career_parts.js';
import { CB } from '../../data/career/career_balance.js';
import { SHIP } from '../../data/career/loop.js';
import { ATTRS, attrOrder, isLocked, ovrOf } from '../../career/attrs.js';
import { nameOpen } from '../../career/state.js';
import { attrCap, recommendAp, canSpend, drills, trainPrice, resetCost, gaugeNeed } from '../../career/growth.js';
import { getNation } from '../../data/career/nations.js';
import { seasonOver } from '../../career/season.js';
import { feelOf } from '../../career/body.js';
import { cardOf, wornKit, xpOf, myClub, attrName, popText } from '../career_view.js';
import { newsCards } from './career_hub.js';

/** 업데이트 뒤 이 탭의 첫 한 장: 훈련장 이야기(8.7), 헤딩과 지구력이 열린 것(8.2) */
function firstNews(st) {
  const F = (st.gear && st.gear.fresh) || [], a = F.includes('up.110'), b = SHIP.body && F.includes('up.rebuild');
  const say = [...(a ? ['', '.look', '.cut'].map((x) => t('career.up.110' + x)) : []), ...(b ? [t('career.body.open')] : []), ...(b && !a ? [t('career.up.111.drill')] : [])];
  return say.length ? [[['up.110', 'up.rebuild'], say, SHIP.yard && { act: 'yard' }]] : [];
}

export default function careerPlayer(ui, { state: st, focus = null, told = null, next = false, onDrill = null, saw = null }) {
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
      const note = el('div', 'cr-me-note', s), n1 = el('p', null, note), g1 = el('i', 'k2-num', note), n2 = el('p', null, note);      // 고른 줄의 뜻과 숫자: 두 줄이 될 자리를 늘 비워 둔다
      const say = (a, b = '', c = '') => { n1.textContent = a; n2.textContent = b; g1.textContent = c; };
      const grew = told && told.was ? m.attr.map((v, i) => v - told.was[i]) : told && told.train ? ATTRS.map((a) => { const r = told.train.find((z) => z.attr === a); return r ? r.up : 0; }) : null;      // 방금 오른 만큼: 막대의 끝과 +n
      const rows = [];
      let held = !!(told && told.was);                       // 방금 올린 것의 글을 처음의 초점이 덮지 않게
      kit.after(80, () => { held = false; });
      const explain = (i) => {
        const a = ATTRS[i], v = m.attr[i], g = t('career.me.gauge', { a: Math.round(m.gauge[i]), b: gaugeNeed(v) });
        if (SHIP.body && !isLocked(i)) {                       // 뜻 한 문장, 그리고 제 단위로 된 숫자와 지금 레벨의 한도 (GROW_SPEC 2.4 · 8.2)
          const m2 = { ...m, attr: m.attr.map((w, k) => w + add[k]) }, x = numOf(m, a, v, v + add[i], m2), y = numOf(m2, a, v + add[i], v, m), foot = weakFoot(m2.attr, a), up = add[i] && x && y.n !== x.n, top = t(v + add[i] < attrCap(m.lv) ? 'career.body.cap' : 'career.body.full', { n: attrCap(m.lv) });
          say(foot ? `${foot} ${t('career.body.foot.mean')}` : t('career.body.mean.' + a + (a === 'keeper' && m.role === 'GK' ? '.GK' : '')), x ? `${up ? t(x.text.endsWith('다') ? 'career.body.if.s' : 'career.body.if', { now: x.text, then: y.n + y.unit }) : x.text}. ${top}` : top, g);
        } else say(isLocked(i) ? t('career.attr.soon.note') : `${attrName(a)}: ${g}, ${CB.soon.includes(a) ? t('career.attr.part.note') : t('career.attr.cap', { n: attrCap(m.lv) })}`);
      };
      for (const i of order) {                                // 지금 경기에 쓰이는 능력치 먼저
        const a = ATTRS[i];
        rows[i] = attrRow(kit, g, {
          key: 'a.' + a, label: attrName(a), value: m.attr[i], max: 99, locked: isLocked(i), tag: isLocked(i) ? t('career.attr.soon') : null, onFocus: () => { if (!held) explain(i); },
          step: can ? (d) => { add[i] += d; if (add[i] < 0 || (d > 0 && !canSpend(st, add))) { add[i] -= d; return false; } paint(true); explain(i); return true; } : null,
        });
        if (SHIP.yard && !isLocked(i)) el('u', 'cr-at-g', rows[i].el).style.setProperty('transform', `scaleX(${Math.min(1, m.gauge[i] / gaugeNeed(m.attr[i])).toFixed(3)})`);      // 훈련 막대: 가득 차면 +1
      }
      // 자동 훈련: 마지막 칸에서 종목을 고르면 바로 저장된다
      const dl = drills(), dn = el('div', 'cr-at cr-drill', A);
      el('span', 'cr-at-l', dn, t('career.me.drill'));
      const fx = (id) => { const d = dl.find((z) => z.id === id); return `${t('career.drill.' + id)}: ${t('career.me.drill.fx', { a: attrName(d.main), b: attrName(d.sub) })}`; };
      /** 두 능력치가 한도이고 막대도 가득 찼다: 이 훈련으로는 오를 것이 없다 */
      const full = (id) => { const d = dl.find((z) => z.id === id) || dl[0]; return [d.main, d.sub].every((a) => { const i = ATTRS.indexOf(a); return m.attr[i] >= attrCap(m.lv) && m.gauge[i] >= gaugeNeed(m.attr[i]); }); };
      const tell = (id) => say(fx(id), full(id) ? t('career.me.extra.full') : '');
      let extra = null;                                      // 고른 훈련이 바뀌면 특별 훈련의 단추도 따라간다
      const dit = kit.item(dn, { group: g, key: 'drill', onFocus: () => tell(dl[dit.choice.at].id) });
      kit.choice(dit, { options: dl.map((d) => ({ value: d.id, label: t('career.drill.' + d.id) })), at: Math.max(0, dl.findIndex((d) => d.id === st.train.last)), as: 'step', onChange: (id) => { if (onDrill) onDrill(id); tell(id); if (extra) extra(id); } });
      A.querySelectorAll('.cr-at').forEach((n) => kit.enter(n, 'row'));

      // 오른쪽: 내 유니폼과 지금의 나 … (WHY wmnv)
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
      let drill = st.train.last;
      /** 특별 훈련의 단추: 코인이 들지만 아무것도 오르지 않을 때에는 꺼 두고 까닭을 말한다 */
      const trainOf = () => {
        const end = full(drill), paid = st.train.paid;
        return { off: paid || poor || end, d: paid ? t('career.look.done') : end ? t('career.look.full') : t('career.look.coin', { n: price }), say: paid ? 'career.me.extra.done' : end ? 'career.me.extra.full' : poor ? 'career.me.poor' : 'career.me.extra.note', more: !paid && end && dl.some((d) => !full(d.id)) ? 'career.me.extra.other' : '' };
      };
      /** 나눈 포인트를 되돌리기 전에 한 번 묻는다: 손으로 나눈 것은 다시 돌아오지 않는다 */
      const askBack = () => {
        const cost = resetCost(st);
        kit.ask({ title: t('career.me.reset.ask', { n: m.apUsed.reduce((a, b) => a + b, 0) }), body: t('career.me.reset.body') + ' ' + (cost ? t('career.me.reset.coin', { n: num(cost) }) : t('career.me.reset.free')), yes: t('career.look.reset'), no: t('career.gear.ask.no') })
          .then((yes) => { if (yes === true && kit.alive()) { kit.sfx('ui_ok'); kit.close({ act: 'reset' }, 'go'); } });
      };
      const onward = { label: t(seasonOver(st) ? 'career.hub.toEnd' : 'career.post.next'), key: 'onward', value: { act: 'onward' } };
      const list = [
        can && { label: t('career.look.auto'), key: 'auto', cls: 'cr-soft', press: () => auto(), sfx: '' },
        SHIP.yard && { label: t('drill.yard'), key: 'yard', value: { act: 'yard' }, say: 'drill.yard.say', cls: (st.train.hand || 0) < CB.hand.cap ? 'cr-hub-yard' : '' },      // 훈련장 (GROW_SPEC 4.13)
        { label: t('career.look.train'), key: 'train', d: ' ', value: { act: 'train' }, tell: () => { const w = trainOf(); say(t(w.say), w.more ? t(w.more) : ''); }, sfx: 'ui_start' },
        { label: t('career.make.s5'), key: 'look', value: { act: 'look' }, say: 'career.me.look.note' },
        SHIP.body && m.rebuild === 1 && { label: t('career.rebuild.open'), key: 'rebuild', d: t('career.rebuild.open.d'), value: { act: 'rebuild' }, say: 'career.rebuild.keep' },      // 몸 다시 정하기 (GROW_SPEC 7장)
        { label: t('career.style.entry'), key: 'style', value: { act: 'style' }, say: 'career.style.honest' },
        !SHIP.yard && { label: t('career.look.tag'), key: 'name', value: { act: 'name' }, say: nameOpen(st) ? 'career.me.name.open' : 'career.me.name.no' },      // 훈련장이 서면 일곱이 되어 외형 방으로 옮긴다 (4.13)
        { label: t('career.look.reset'), key: 'reset', d: used && m.freeReset ? t('career.look.free') : t('career.look.coin', { n: resetCost(st) }), disabled: !used, press: () => (st.wallet.coin < resetCost(st) ? { act: 'reset' } : askBack()), say: used ? '' : 'career.me.empty', cls: used && m.freeReset ? 'cr-free' : '' },
        can && go && onward,
      ].filter(Boolean);
      const act = can ? kit.act(t('career.me.ok'), { key: 'spend', press: () => (spent() ? { act: 'spend', pts: [...add] } : false), sfx: 'ui_start' }) : kit.act(onward.label, { ...onward, sfx: 'ui_ok' });
      act.el.classList.add('cr-btn', 'cr-btn-main');
      const sg = kit.subs(list.map((o) => ({ label: o.label, key: o.key, value: o.value, press: o.press, disabled: o.disabled, sfx: o.sfx, onFocus: o.tell || (o.say === undefined ? undefined : () => say(o.say ? t(o.say) : '')) })));
      sg.items.forEach((it, i) => { it.el.classList.add('cr-sub'); for (const c of (list[i].cls || '').split(' ')) if (c) it.el.classList.add(c); if (list[i].d) el('i', null, it.el, list[i].d); });
      extra = (id) => { drill = id; const it = sg.items.find((x) => x.key === 'train'), w = trainOf(); it.disabled = w.off; it.el.classList.toggle('k2-off', w.off); it.el.lastChild.textContent = w.d; };
      extra(drill);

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
      auto = () => { if (!can) return; const r = recommendAp(st); r.forEach((v, i) => { add[i] = v; }); cue(kit, 'bar'); paint(true); kit.focusOn(act, true); explain(big(add)); };
      paint();
      const up = SHIP.body && told && told.was ? m.attr.map((v, i) => v - told.was[i]) : null, top = up ? big(up) : -1;
      if (up && up[top] > 0) {                                 // 방금 올렸다: 마디에 올라선 것과, 다음 경기에서 볼 것
        const over = ATTRS.map((_, i) => i).filter((i) => markOf(told.was[i], m.attr[i])).sort((a, b) => up[b] - up[a])[0], foot = weakFoot(m.attr, ATTRS[top]), next = t('career.body.next.' + ATTRS[top]) + (foot && ' ' + foot);
        if (over === undefined) say(next); else say(t('career.body.mark', { name: attrName(ATTRS[over]), n: markOf(told.was[over], m.attr[over]) }), next);
      } else explain(order[0]);
      newsCards(ui, kit, firstNews(st), saw);
    },
  });
}

/** 가장 많이 오른 능력치의 번호 */
const big = (list) => list.reduce((k, v, i) => (v > list[k] ? i : k), 0);
/** 50 · 60 · 70 · 80 · 90 에 올라섰는가 → 그 수 | 0 */
const markOf = (from, to) => { const n = Math.min(90, Math.floor(to / 10) * 10); return n >= 50 && from < n ? n : 0; };
/** 이 값일 때의 경기 속 숫자 { n, unit, text } | null … (WHY bjme) */
const numOf = (m, id, a, b, other) => { if (id === 'keeper' && m.role !== 'GK') return null; const x = feelOf(m, id, a, b, other); return x.text ? { n: x.n, unit: t(x.unit), text: t(x.text, { n: x.n }) } : null; };
/** 약한 발이면 그 발로 차는 법. 센 발은 앞으로 찰 때도 나가므로 따로 말하지 않는다 */
const weakFoot = (attr, id) => { const k = id === 'footL' ? 'L' : id === 'footR' ? 'R' : '', of = (x) => attr[ATTRS.indexOf('foot' + x)]; return k && of(k) <= of(k === 'L' ? 'R' : 'L') ? t('career.body.foot.' + k) : ''; };
const BARS = ['attack', 'defense', 'speed', 'tech'], MOST = 6;
/** 방금 한 일의 결과: 포인트를 쓴 뒤에는 올린 … (WHY adfu) */
function gains(kit, rl, parent, told, m, role) {
  const box = el('div', 'cr-gains', parent);
  if (told.was) {
    const a = Math.round(ovrOf(told.was, role)), b = Math.round(ovrOf(m.attr, role));
    const o = el('div', 'cr-gains-o', box);
    el('span', null, o, t('career.look.ovr'));
    const v = el('b', 'k2-num', o, String(a));
    if (b > a) rl.at(560, () => { v.textContent = String(b); v.classList.add('cr-up'); pop(v, 1.6); cue(kit, 'level'); });
  }
  el('p', 'cr-gains-h', box, t(told.train ? 'career.me.told.train' : SHIP.body ? 'career.body.told' : 'career.me.told.spend'));
  /** 능력치 하나가 제 단위로 얼마나 좋아졌는가 … (WHY pfss) */
  const old = { ...m, attr: told.was || m.attr.map((v, i) => { const x = told.train.find((z) => z.attr === ATTRS[i]); return v - (x ? x.up : 0); }) };      // 하기 전의 선수: 발과 슛 강도는 함께 오르면 서로의 숫자를 바꾼다
  const feel = (k, id, was, now) => {
    const a = numOf(old, id, was, now, m), b = numOf(m, id, now, was, old), r = el('div', 'cr-gains-r cr-gains-f' + (markOf(was, now) ? ' cr-gains-mark' : ''), box), f = pf(r, attrName(id), '');
    if (!b || a.n === b.n) { f.textContent = '+' + (now - was); return; }      // 숫자가 없는 것(필드 선수의 골키퍼)과 1점이 작아 숫자가 서 있는 것은 오른 점수로
    const dec = (String(b.n).split('.')[1] || '').length, fmt = (v) => v.toFixed(dec);
    el('span', null, f, fmt(a.n));
    el('u', 'cr-arw', f);
    const v = el('em', 'k2-num', f, fmt(a.n));
    f.append(b.unit);
    el('p', null, r, t('career.body.short.' + id));
    rl.at(200 + k * 170, () => { rl.count(v, a.n, b.n, 420, { fmt }); r.classList.add('cr-gains-go'); pop(v, 1.4); cue(kit, 'bar'); });
  };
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
  if (SHIP.body && told.train) told.train.filter((x) => x.up).forEach((x, k) => feel(k + 2, x.attr, x.now - x.up, x.now));
  else if (SHIP.body) m.attr.map((v, i) => [i, v - told.was[i]]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, MOST).forEach(([i], k, all) => { box.classList.toggle('cr-gains-many', all.length > 3); feel(k, ATTRS[i], told.was[i], m.attr[i]); });
  else if (!told.train) BARS.forEach((k, i) => line(i, t('career.bar.' + k), told.bars[0][k], told.bars[1][k], told.bars[1][k] - told.bars[0][k], told.bars[0][k] / 99, told.bars[1][k] / 99));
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
export function careerLook(ui, { state: st, draft = null }) {
  const m = st.me;
  const look = { ...m.look, ...draft };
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
      kit.subs([
        ...(SHIP.yard ? [{ label: t('career.look.tag'), key: 'name', press: () => ({ act: 'name', look }), onFocus: () => { note.classList.remove('cr-bad'); note.textContent = t(nameOpen(st) ? 'career.me.name.open' : 'career.me.name.no'); } }] : []),
        { label: t('common.back'), key: 'cancel', value: false, sfx: 'ui_back', how: 'back' },
      ]).items.at(-1).el.classList.add('cr-keys-only');
      lookRows(kit, list, look, paint, (key) => draw(lookView(key)), m.ownBoots);
      paint();
    },
  }).then((v) => v || null);
}
