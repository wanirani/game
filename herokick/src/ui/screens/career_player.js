// src/ui/screens/career_player.js — '선수' 탭: 능력치와 포인트, 자동 훈련, 특별 훈련, 외형 (docs/CAREER_SPEC.md 14장). 담당 ui.
// 포인트는 여기서 임시로 나누고 [이대로 올리기] 에서 한꺼번에 정한다. 문서를 바꾸는 것은 컨트롤러다.
// params = { state, focus, onDrill(id): 훈련 종목은 화면을 닫지 않고 바로 저장한다 } → 'back' | 'tab.*' | { act: 'spend', pts } | { act: 'train' } | { act: 'reset' } | { act: 'look' } | { act: 'name' }

import { t } from '../text.js';
import { el, frame, plate, soft, hints, navKeys, button, cue, num, meter, statRow, paintClub, segments } from '../kitx.js';
import { bust, kitOf, figure } from '../career_art.js';
import { lookRows } from './career_create.js';
import { CB } from '../../data/career/career_balance.js';
import { ATTRS, attrOrder, isLocked, buildOf, ovrOf } from '../../career/attrs.js';
import { nameOpen } from '../../career/state.js';
import { attrCap, recommendAp, canSpend, drills, trainPrice, resetCost, gaugeNeed } from '../../career/growth.js';
import { getNation } from '../../data/career/nations.js';
import { headOf, cardOf, xpOf, myClub, attrName } from '../career_view.js';

export default function careerPlayer(ui, { state: st, focus = null, onDrill = null }) {
  const m = st.me;
  const add = ATTRS.map(() => 0);
  const spent = () => add.reduce((a, b) => a + b, 0);
  const can = m.ap > 0;
  const ref = {};
  return ui.screen({
    name: 'career_player', cls: 'cr-scr cr-me', back: 'back', focusKey: focus || (can ? 'a.' + ATTRS[attrOrder()[0]] : 'drill'),
    build(panel, kit) {
      frame(ui, kit, headOf(st, 'player'));
      const body = el('div', 'cr-me-body', panel);
      const club = myClub(st);
      const p = cardOf(st, false);

      const L = paintClub(plate(body, 'cr-me-card'), club);
      const face = el('div', 'cr-me-face', L);
      face.appendChild(bust(p.look, kitOf(club), { build: buildOf(p.h, p.w) }));
      const o = el('div', 'cr-card-ovr', face);
      const ovr = el('b', null, o, String(p.ovr));
      el('span', null, o, p.role);
      const nm = el('div', 'cr-hub-name', L);
      el('b', null, nm, p.name);
      el('span', 'cr-hub-no', nm, String(p.no));
      const facts = el('div', 'cr-me-facts', L);
      const nation = getNation(p.nation);
      for (const f of [nation ? nation.ko : '', t('career.me.age', { n: m.age }), t('career.foot.' + p.foot), `${p.h}cm ${p.w}kg`]) if (f) el('span', null, facts, f);
      const bars = el('div', 'cr-hub-bars', L);
      const x = xpOf(st);
      const bar = (label, v, max, right, cls) => { const r = el('div', 'cr-bar', bars); el('span', 'cr-bar-l', r, label); meter(r, v, max, cls); el('span', 'cr-bar-r', r, right); };
      bar(t('career.hub.lv', { n: m.lv }), x.v, x.max, x.capped ? t('career.hub.full') : `${num(x.v)} / ${num(x.max)}`, 'cr-meter-xp');
      bar(t('career.hub.pop'), m.pop, CB.pop.max, String(Math.floor(m.pop)), 'cr-meter-pop');
      const tot = total(st);
      const sum = el('div', 'cr-me-total', L);
      el('span', null, sum, t('career.me.total'));
      el('b', null, sum, t('career.me.total.line', { m: tot.m, g: tot.g, a: tot.a }));

      // 능력치
      const M = plate(body, 'cr-me-stats');
      const head = el('div', 'cr-pts-head', M);
      const left = el('span', 'cr-pts-left', head);
      const note = el('span', 'cr-pts-note', head, t('career.attr.cap', { n: attrCap(m.lv) }));
      const grid = el('div', 'cr-pts', M);
      const rows = [];
      for (const i of attrOrder()) {                          // 지금 경기에 쓰이는 능력치 먼저
        const a = ATTRS[i];
        rows[i] = statRow(ui, kit, grid, {
          key: 'a.' + a, label: attrName(a), value: m.attr[i], cap: attrCap(m.lv), max: 99, locked: isLocked(i), tag: CB.soon.includes(a) ? t('career.attr.soon') : null,
          onFocus: () => {
            note.textContent = isLocked(i) ? t('career.attr.soon.note')
              : `${attrName(a)}: ${t('career.me.gauge', { a: Math.round(m.gauge[i]), b: gaugeNeed(m.attr[i]) })}, ${CB.soon.includes(a) ? t('career.attr.part.note') : t('career.attr.cap', { n: attrCap(m.lv) })}`;
          },
          step: can ? (dir) => { add[i] += dir; if (add[i] < 0 || (dir > 0 && !canSpend(st, add))) { add[i] -= dir; return false; } paint(); return true; } : null,
        });
      }
      const mfoot = el('div', 'cr-me-foot', M);
      if (can) ref.auto = soft(ui, mfoot, 'alt', t('career.me.auto'));
      const used = m.apUsed.some((v) => v > 0);                // 남은 포인트가 있어도 늘 보인다: 시즌 첫 경기 전의 공짜 기회를 놓치지 않게
      button(kit, mfoot, t('career.me.reset'), { key: 'reset', cls: 'cr-btn-small cr-btn-reset' + (used && m.freeReset ? ' cr-btn-free' : ''), note: used && m.freeReset ? t('career.me.reset.free') : t('career.me.reset.cost', { n: resetCost(st) }), disabled: !used, value: { act: 'reset' } });
      if (can) ref.ok = button(kit, mfoot, t('career.me.ok'), { key: 'spend', cls: 'cr-btn-go', onActivate: () => (spent() ? { act: 'spend', pts: [...add] } : undefined), sfx: 'ui_start' });
      function paint() {
        left.textContent = '';
        el('span', null, left, t('career.make.leftWord'));
        const n = m.ap - spent();
        el('b', n ? 'cr-hot' : '', left, String(n));
        const now = m.attr.map((v, i) => v + add[i]);
        rows.forEach((r, i) => r.set(now[i], add[i]));
        ovr.textContent = String(Math.round(ovrOf(now, m.role)));
        if (ref.ok) ref.ok.node.classList.toggle('cr-btn-dim', !spent());
      }
      paint();

      // 훈련과 꾸미기
      const R = plate(body, 'cr-me-side', t('career.me.drill'));
      segments(ui, kit, R, { key: 'drill', value: st.train.last, options: drills().map((d) => ({ value: d.id, label: t('career.drill.' + d.id) })), cls: 'cr-seg-two', onChange: (id) => { if (onDrill) onDrill(id); drillNote(id); } });
      const dn = el('div', 'cr-me-dn', R);
      const drillNote = (id) => { const d = drills().find((z) => z.id === id); dn.textContent = t('career.me.drill.fx', { a: attrName(d.main), b: attrName(d.sub) }); };
      drillNote(st.train.last);
      const price = trainPrice(st);
      const poor = st.wallet.coin < price;
      button(kit, R, t('career.me.extra', { n: price }), { key: 'train', note: st.train.paid ? t('career.me.extra.done') : poor ? t('career.me.poor') : t('career.me.extra.note'), disabled: st.train.paid || poor, value: { act: 'train' }, sfx: 'ui_start' });
      button(kit, R, t('career.me.look'), { key: 'look', note: t('career.me.look.note'), value: { act: 'look' } });
      button(kit, R, t('career.me.name'), { key: 'name', note: t(nameOpen(st) ? 'career.me.name.open' : 'career.me.name.no'), value: { act: 'name' } });
      navKeys(ui, kit, { alt: () => { if (!can) return; const r = recommendAp(st); r.forEach((v, i) => { add[i] = v; }); cue(ui, 'coin'); paint(); kit.focus(kitIndex(ui, 'spend')); } });
      hints(ui, kit, [...(can ? [['alt', t('career.me.auto')]] : []), [['prev', 'next'], t('career.hint.tab')]]);
    },
  });
}

const kitIndex = (ui, key) => (ui.cur ? ui.cur.items.findIndex((it) => it.key === key) : -1);

/** 통산: 지난 시즌들 + 이번 시즌 */
export function total(st) {
  const o = { m: 0, g: 0, a: 0 };
  for (const h of st.history) { o.m += h.m; o.g += h.g; o.a += h.a; }
  if (!st.season.end) { const r = st.season.my.raw; o.m += r.m; o.g += r.g; o.a += r.a; }
  return o;
}

/** 외형 바꾸기: 머리 · 얼굴은 무료, 가지지 않은 축구화 색은 코인 → { look } | null */
export function careerLook(ui, { state: st }) {
  const m = st.me;
  const look = { ...m.look };
  return ui.screen({
    name: 'career_look', cls: 'cr-scr cr-make cr-make-5 cr-soft-in', back: false, focusKey: 'skin',
    build(panel, kit) {
      frame(ui, kit, { title: t('career.me.look'), sub: m.name, chips: [['coin', num(st.wallet.coin)]] });
      const body = el('div', 'cr-make-body', panel);
      const main = plate(body, 'cr-make-main');
      const stage = paintClub(el('div', 'cr-stage', body), myClub(st));
      const fig = el('div', 'cr-stage-fig', stage);
      const foot = el('div', 'cr-foot', panel);
      const note = el('div', 'cr-foot-note', foot);
      const cost = () => (m.ownBoots.includes(look.boots) ? 0 : CB.shop.boots);
      const paint = () => {
        fig.textContent = '';
        fig.appendChild(figure(look, kitOf(myClub(st)), { h: m.h, build: buildOf(m.h, m.w), ruler: false }));
        const c = cost();
        note.textContent = !c ? t('career.me.look.free') : c > st.wallet.coin ? t('career.me.poor') : t('career.me.boots', { n: c });
        note.className = 'cr-foot-note' + (c > st.wallet.coin ? ' cr-note-bad' : '');
      };
      lookRows(ui, kit, main, look, paint);
      button(kit, foot, t('common.back'), { key: 'cancel', value: false, sfx: 'ui_back' });
      const done = () => { if (cost() > st.wallet.coin) { cue(ui, 'bad'); return undefined; } return { look }; };
      button(kit, foot, t('career.me.look.ok'), { key: 'done', main: true, onActivate: done, sfx: 'ui_start' });
      navKeys(ui, kit, { next: () => { const v = done(); if (v) { cue(ui, 'ok'); kit.close(v); } } });
      paint();
    },
  }).then((v) => v || null);
}
