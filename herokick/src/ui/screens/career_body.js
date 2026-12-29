// src/ui/screens/career_body.js — 몸 다시 정하기의 세 걸음: 키와 몸무게 → 점수 나누기 → 앞뒤 견주기 (docs/GROW_SPEC.md 7장 · 8.6). 담당 ui.
//# allFunctionsCalledOnLoad
// WHY ppug

import { t } from '../text.js';
import { el, tint, pf, attrRow, bodyOf, cue, fig, num } from './career_parts.js';
import { CB } from '../../data/career/career_balance.js';
import { ATTRS, attrOrder, attrSources, ovrOf, weightBase, weightRange } from '../../career/attrs.js';
import { rebuildPlan, applyRebuild } from '../../career/body.js';
import { attrName, myClub } from '../career_view.js';
import { slide } from './career_create.js';

const sum = (list) => list.reduce((a, b) => a + b, 0), FEET = ['R', 'L', 'B'];
const bodyText = (d) => `${d.height}cm ${d.weight}kg, ${t('career.foot.' + d.foot)}`;

/** → { ok: true, state } | null(그만둠). (WHY rzfu) */
export default async function careerBody(ui, { state: st }) {
  const m = st.me, d = { height: m.h, weight: m.w, foot: m.foot, pts: null };
  if (m.rebuild !== 1) return null;
  for (let at = 0; ;) {
    const v = await [bodyStep, pointStep, lastStep][at](ui, st, d);
    if (v === 'next') at += 1; else if (v === 'back' && at) at -= 1; else return v && v.ok ? v : null;
  }
}

/** 걸음 하나의 틀. look = 만들기의 어느 걸음처럼 생겼는가 */
function frame(ui, st, at, { look, focus, alt = null, next, press = () => 'next' }, fill) {
  return ui.screen({
    k2: 'dense', name: 'career_body', cls: `cr-make cr-rb cr-make-${look}`, back: 'back', focusKey: focus, onAlt: alt,
    onNav: (dir, kit) => { if (dir === 'prev') kit.goBack(); else if (dir === 'next' && at < 2) { cue(kit, 'ok'); kit.close('next'); } else return false; return true; },
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      kit.bar(t('career.rebuild.open'), { note: t('career.make.step', { n: at + 1, all: 3 }) }).querySelector('.k2-back').classList.add('cr-back');
      const r = el('ol', 'cr-rail', s);
      [1, 2, 3].forEach((n) => { const x = el('li', n === at + 1 ? 'cr-rl-on' : n <= at ? 'cr-rl-ok' : null, r); el('b', 'k2-num', x, String(n)); el('span', null, x, t('career.rebuild.s' + n)); });
      const mk = kit.enter(el('div', 'cr-mk', s), 'left');
      kit.act(next || t('common.next'), { key: 'next', press }).el.classList.add('cr-btn-main');
      fill(mk, kit, s, el('p', 'cr-foot-l', s));
    },
  });
}
const later = () => ({ label: t('career.rebuild.stay'), key: 'stay', value: 'stay', sfx: 'ui_back' });

/** 첫째: 키, 몸무게, 주발. (WHY qtgk) */
function bodyStep(ui, st, d) {
  return frame(ui, st, 0, { look: 's4', focus: 'h' }, (mk, kit, s, note) => {
    const m = st.me, H = CB.create.h, draw = bodyOf(ui, kit, s, () => ({ ...m, h: d.height, w: d.weight }), myClub(st), { ruler: true, cls: 'cr-tall' });
    const g = kit.group(el('div', 'k2-list cr-slides', mk), { axis: 'y', follow: true });
    const row = el('div', 'cr-feet', mk), box = el('div', 'cr-body-lists', mk);
    let first = true, ws = null;
    const paint = () => {
      draw('tall');
      const list = attrSources({ role: m.role, foot: d.foot, h: d.height, w: d.weight, t2: true }).map((x, i) => [ATTRS[i], x.height + x.weight]).filter((x) => x[1]);
      box.textContent = '';
      for (const [cls, up] of [['good', 1], ['bad', -1]]) {
        const rows = list.filter((x) => x[1] * up > 0).sort((a, b) => (b[1] - a[1]) * up).slice(0, 4), c = rows.length && el('div', 'cr-body-' + cls, box);
        if (c) { el('h3', 'cr-lg-h', c, t('career.make.' + cls)); for (const [a, v] of rows) pf(c, attrName(a), (up > 0 ? '+' : '') + v); }
      }
      if (!list.length) el('p', 'cr-rb-even', box, t('career.make.even'));
      if (!first) d.pts = null;
    };
    ws = (() => {
      const [lo, hi] = weightRange(d.height);
      slide(kit, g, { key: 'h', label: t('career.make.height'), unit: 'cm', min: H[0], max: H[1], value: d.height, onChange: (h) => { const lean = d.weight - weightBase(d.height), [a, b] = weightRange(h); d.height = h; d.weight = Math.max(a, Math.min(b, Math.round(weightBase(h) + lean))); ws(d.weight, a, b); paint(); } });
      return slide(kit, g, { key: 'w', label: t('career.make.weight'), unit: 'kg', min: lo, max: hi, value: d.weight, onChange: (w) => { d.weight = w; paint(); } });
    })();
    const fg = kit.group(row, { axis: 'x', follow: true, onPick: (i) => { d.foot = FEET[i]; if (!first) paint(); } });
    for (const f of FEET) kit.item(el('button', 'k2-cell cr-seg-cell', row, t('career.foot.' + f)), { group: fg, key: 'f.' + f, tap: false });
    fg.mark(FEET.indexOf(d.foot), true);
    kit.subs([later()]);
    note.textContent = t('career.rebuild.keep');
    paint();
    first = false;
  });
}

/** 둘째: 돌려받은 점수를 나눈다. 남기면 포인트로 간다 */
function pointStep(ui, st, d) {
  let run = () => {};
  return frame(ui, st, 1, { look: 's6', focus: 'a.' + ATTRS[attrOrder()[0]], alt: () => run() }, (mk, kit, s, note) => {
    const P = rebuildPlan(st.me, d), rows = [], side = kit.enter(el('div', 'cr-pts-r', s), 'right');
    d.pts = d.pts || P.pts.slice();
    const left = el('b', 'k2-num cr-pts-left', side);
    el('span', 'cr-pts-l', side, t('career.make.leftWord'));
    const ovr = fig(side, '', t('career.ovr'), 'cr-pts-ovr');
    el('p', 'k2-sm', side, t('career.rebuild.back', { n: P.give }));
    const g = kit.group(el('div', 'cr-at-grid', mk), { axis: 'free', follow: true });
    let sub = null;
    const paint = () => {
      const now = P.keep.map((v, i) => v + d.pts[i]), n = P.give - sum(d.pts);
      now.forEach((v, i) => rows[i].set(v, d.pts[i]));
      left.textContent = String(n);
      left.classList.toggle('cr-hot', n > 0);
      ovr.textContent = String(Math.round(ovrOf(now, st.me.role)));
      if (sub) sub.items[0].el.classList.toggle('k2-off', !n);
      note.textContent = n ? t('career.make.left.note') : t('career.rebuild.keep');
    };
    for (const i of attrOrder()) rows[i] = attrRow(kit, g, { key: 'a.' + ATTRS[i], label: attrName(ATTRS[i]), value: P.keep[i], max: 99, step: (k) => { if (k > 0 ? sum(d.pts) >= P.give || d.pts[i] >= P.room[i] : d.pts[i] < 1) return false; d.pts[i] += k; paint(); return true; } });
    run = () => { d.pts = P.pts.slice(); cue(kit, 'good'); paint(); };
    sub = kit.subs([{ label: t('career.make.auto'), key: 'auto', press: () => run(), sfx: '' }, { label: t('career.make.clear'), key: 'clear', press: () => { d.pts = d.pts.map(() => 0); paint(); }, sfx: 'ui_move' }, later()]);
    sub.items[0].el.classList.add('cr-soft');
    paint();
  });
}

/** 셋째: 두 몸이 나란히 서고 열세 줄의 앞뒤. 여기서 확인해야 바뀐다 */
function lastStep(ui, st, d) {
  const m = st.me, P = rebuildPlan(m, d), now = P.keep.map((v, i) => v + d.pts[i]);
  let kit0 = null;
  const press = () => {
    kit0.ask({ title: t('career.rebuild.ask'), body: t('career.rebuild.keep'), yes: t('career.rebuild.ok'), no: t('common.back') }).then((yes) => {
      if (yes !== true || !kit0.alive()) return;
      const r = applyRebuild(st, { height: d.height, weight: d.weight, foot: d.foot }, d.pts);
      if (!r.ok) { kit0.refuse(kit0.main.el); return; }
      cue(kit0, 'reveal');
      kit0.close({ ok: true, state: r.state });
    });
  };
  return frame(ui, st, 2, { look: 'cmp', focus: 'next', next: t('career.rebuild.ok'), press }, (mk, kit, s, note) => {
    kit0 = kit;
    const side = (cls, word, b, attr) => {
      const c = el('div', 'cr-rb-side ' + cls, s);
      el('b', 'cr-rb-word', c, t(word));
      el('span', 'k2-sm', c, bodyText(b));
      fig(c, String(Math.round(ovrOf(attr, m.role))), t('career.ovr'), 'cr-rb-ovr');
      return () => bodyOf(ui, kit, c, () => ({ ...m, h: b.height, w: b.weight }), myClub(st), { ruler: true })('tall');
    };
    const one = side('cr-rb-was', 'career.rebuild.was', { height: m.h, weight: m.w, foot: m.foot }, m.attr), two = side('cr-rb-now', 'career.rebuild.now', d, now);
    // 방은 하나다: 앞의 몸을 다 그리면 새 손잡이를 … (WHY pgde)
    one();
    let n = 0;
    const wait = () => { const c = s.querySelector('.cr-rb-was canvas'); if (n++ > 40 || (c && c.dataset.shown && n > 14)) two(); else kit.after(90, wait); };
    if (ui.ctx.portraits && ui.ctx.portraits.lookRoom) wait();
    const grid = el('div', 'cr-rb-grid', mk);
    for (const i of attrOrder()) {
      const a = m.attr[i], b = now[i], r = el('p', 'cr-rb-r' + (b > a ? ' cr-rb-up' : b < a ? ' cr-rb-down' : ''), grid);
      el('span', null, r, attrName(ATTRS[i]));
      el('i', 'k2-num', r, num(a));
      el('u', 'cr-arw', r);
      el('b', 'k2-num', r, num(b));
    }
    kit.subs([later()]);
    const n1 = P.give - sum(d.pts);
    note.textContent = n1 ? t('career.make.left', { n: n1 }) : '';
  });
}
