// src/ui/screens/career_abil.js — 상점의 기술 탭: 슛 · 드리블 · 플레이 · 필살기의 칸 넷에 기술을 고르고, 사고, 수업을 듣고, 써 본다 (docs/SHOP_SPEC.md 5.4). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽 위의 칸 넷이 갈래, 그 아래가 그 갈래의 기술, 맨 아래가 듣고 있는 수업이다. '바꾸기'를 누르면 목록 자리에 들을 수 있는 수업이 나온다. 규칙은 career/{ability,loop}.js.
// params = { state, save(state), focus(먼저 보일 기술이나 필살기) } → 'back' | 'shop.gear' | 'shop.style' | { try: 기술이나 필살기 id }

import { t } from '../text.js';
import { el, num, tint, reel, pop, cue } from './career_parts.js';
import { SEEN_MS, shopBar, shortLine, abilMark, roomOf, meDef, sideways } from './career_shop.js';
import { SHIP, LESSONS } from '../../data/career/loop.js';
import { ABILITIES, abilityOf, AB_CATS, AB_SLOT, AB_GROW } from '../../data/abilities.js';
import { abilList, slotOpen, buyAbil, wearAbil, spChoices, pickSp, spDef } from '../../career/ability.js';
import { lessonList, setLesson, lessonNow } from '../../career/loop.js';
import { wantAny, wantAll, sawAny } from '../../career/gear.js';
import { preview } from '../../career/match.js';
import { seasonOver } from '../../career/season.js';
import { getSpecial } from '../../data/index.js';
import { howText } from '../missionkit.js';
import { myClub } from '../career_view.js';
import { rareFont } from '../rarefont.js';

const CELLS = [...AB_CATS, 'sp'];
const lessonOf = (id) => LESSONS.find((x) => x.id === id);
/** 방이 기술의 동작을 아직 모를 때 대신 보일 것 (스타일 상점의 동작) */
const POSE = {
  ab_phantom: ['drib', 'dr_drag'], ab_step: ['drib', 'dr_scissor'], ab_burst: ['drib', 'dr_bull'], ab_roulette: ['drib', 'dr_drag'],
  ab_cannon: ['shot', 'sh_cannon'], ab_banana: ['shot', 'sh_bend', 'curl'], ab_knuckle: ['shot', 'sh_stance', 'knuckle'], ab_long: ['shot', 'sh_blast'], shot: ['shot', 'sh_cannon'], dribble: ['drib', 'dr_bull'],
};

export default function careerAbil(ui, { state, save, focus = '' }) {
  let st = state;
  const goal = focus || wantAll(st), spAt = () => (st.me.sp && st.me.sp.slots.first) || '';
  const freshSlot = CELLS.find((c) => (st.gear ? st.gear.fresh : []).includes('slot.' + c));
  let cell = abilityOf(goal) ? abilityOf(goal).cat : spChoices(st).some((x) => x.id === goal) ? 'sp' : freshSlot || CELLS.find((c) => (c === 'sp' ? slotOpen(st, 'sp') && !spAt() : slotOpen(st, c) && !st.me.abil.wear[c])) || 'drib';
  let id = '', mode = 'abil', step = () => {}, leave = () => {}, side = null;
  return ui.screen({
    k2: 'dense', name: 'career_abil', cls: 'cr-style cr-abil', back: 'back', onAlt: () => step(), onNav: (dir, kit) => sideways(kit, dir, side),
    onBack: () => (mode === 'teach' ? (leave(), undefined) : 'back'),
    build(s, kit) {
      rareFont(kit.ctx, ABILITIES.map((x) => x.name).join('') + spChoices(st).map((x) => x.name).join(''));
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const top = shopBar(kit, st, 'abil'), rl = reel(kit);
      const keep = (x) => { st = x; save(x); };
      const fresh = (k) => !!st.gear && st.gear.fresh.includes(k);
      const saw = (k) => { if (!fresh(k)) return false; const r = sawAny(st, k); if (r.ok) keep(r.state); return r.ok; };

      // 칸 넷
      const cells = kit.enter(el('div', 'cr-ab-cells', s), 'left');
      const cg = kit.group(cells, { axis: 'x', follow: true, wrap: true, sfx: 'ui_switch', onPick: (i, it, quiet) => { cell = it.cell; mode = 'abil'; fill(quiet); } });
      for (const c of CELLS) {
        const b = el('button', 'cr-st-slot', cells);
        const tag = el('span', null, b, t('career.abil.slot.' + c));
        const it = kit.item(b, { group: cg, key: 'c.' + c });
        it.cell = c; it.tag = tag; it.now = el('b', null, b); it.dot = el('i', 'cr-st-dot', b);
      }

      const list = kit.list('cr-ab-list', { pick: true, onPick: (i, it) => choose(it.aid) });
      const rows = {};

      // 듣고 있는 수업
      const T = kit.enter(el('div', 'cr-ab-teach', s), 'left');
      const th = el('div', 'cr-ab-th', T), tl = el('span', null, th, t('career.teach.title'));
      const tb = kit.item(el('button', 'cr-ab-swap', T), { key: 'teach', press: () => { if (mode === 'teach') leave(); else { mode = 'teach'; fill(true); kit.focusOn(list.items[list.at], true); } } });
      const tt = el('b', 'k2-cut', T), tw = el('i', null, T), tg = el('p', null, T), tm = el('span', 'cr-ab-meter', T), tf = el('i', null, tm), tn = el('em', 'k2-num', T);

      const extra = el('div', 'cr-ab-count', s), count = el('p', null, extra), foe = el('p', null, extra);
      let seenBy = null;                                       // 상대 에이스의 한 줄을 셈한 저장
      /** 다음 경기의 상대 에이스가 쓰는 기술 (키가 큰 화면에만 자리가 있다). 내가 기술을 고르지 않았으면 상대도 쓰지 않는다 */
      const paintFoe = () => {
        if (seenBy === st) return;
        seenBy = st;
        const p = seasonOver(st) ? null : preview(st), ace = p && p.squads[1][p.ace], first = ace && ace.abil && ace.abil[0];
        foe.textContent = first ? t('career.abil.foe.next', { name: ace.name, ability: abilityOf(first[0]).name }) : '';
        if (first) rareFont(kit.ctx, ace.name);
      };

      // 오른쪽
      const R = el('div', 'cr-st-r', s), stage = el('div', 'cr-gr-stage', R), room = roomOf(ui, kit, stage, st);
      const D = kit.enter(el('div', 'cr-st-text', R), 'right'), head = el('div', 'cr-st-head', D);
      const title = el('b', 'k2-cut', head), level = el('span', null, head);
      const hl = el('span', 'cr-ab-how', D), how = el('p', null, D), does = el('p', 'cr-ab-does', D), why = el('p', 'cr-st-need', D);
      const note = el('p', 'cr-st-note', s, t('career.abil.honest'));
      const act = kit.act('', { key: 'act', press: () => press() });
      side = { list, left: () => cg.items[cg.at], right: () => act, more: (dir) => { if (dir !== 'down' || !kit.at || kit.at.g !== cg) return false; kit.focusOn(list.items[Math.max(0, list.at)]); return true; } };      // 이름표에서 아래로는 언제나 목록이다
      act.el.classList.add('cr-btn-main');
      const trySub = kit.subs([{ label: t('career.abil.try'), key: 'try', press: () => { kit.close({ try: mode === 'teach' ? lessonOf(id).abil : id }); } }]).items[0];
      trySub.el.classList.add('cr-gr-far');

      let seeing = () => {}, seenCell = () => {}, data = [];
      const teachList = () => (SHIP.lessons ? lessonList(st).filter((x) => !x.done) : []);
      const rowsOf = () => (mode === 'teach' ? teachList() : cell === 'sp' ? spChoices(st) : abilList(st, cell));
      const teachText = (l) => t(st.me.role === 'DF' && l.id === 'T08' ? 'career.teach.T08.g.DF' : `career.teach.${l.id}.g`, { n: l.b });
      const wornIn = (c) => (c === 'sp' ? spAt() && getSpecial(spAt()).name : st.me.abil.wear[c] && abilityOf(st.me.abil.wear[c]).name);

      function pose() {
        const a = mode === 'teach' ? lessonOf(id).abil : id, sp = abilityOf(a) ? null : getSpecial(a);
        if (!sp && room.canAbil) { room.play({ shelf: 'abil', id: a }); return; }
        const p = POSE[sp ? sp.cat : a];
        room.play(p ? { shelf: p[0], id: p[1], kick: p[2] || null } : null);
      }
      function paintRow(x) {
        const r = rows[x.id];
        let a = '', b = '', on = false, shut = false, can = false;
        if (mode === 'teach') {
          const now = lessonNow(st);
          on = !!now && now.id === x.id;
          a = t('career.teach.count', { a: x.a, b: x.b }); b = on ? t('career.teach.on') : x.best ? t('career.teach.best') : '';
        } else if (cell === 'sp') {
          on = spAt() === x.id; shut = !slotOpen(st, 'sp');
          a = on ? t('career.abil.using') : shut ? t('career.abil.lock.short', { n: AB_SLOT.sp }) : spAt() ? '' : t('career.style.zero');
        } else {
          const need = abilityOf(x.id).need, price = t('career.style.price', { n: num(x.price) }), L = x.lesson && teachList().find((l) => l.id === x.lesson);
          on = x.state === 'worn'; shut = x.state === 'need'; can = x.state === 'can';
          a = on ? t('career.abil.using') : x.level ? t('career.abil.own') : shut ? t('career.gear.short.' + need[0], { n: need[1] }) : price;
          b = x.level ? '' : wantAll(st) === x.id ? t('career.style.wanted') : shut ? price : x.price < x.full ? t('career.special.was', { n: num(x.full) }) : L ? t('career.teach.count.row', { a: L.a, b: L.b }) : '';
          r.dots.hidden = !x.level;
          [...r.dots.children].forEach((d, i) => d.classList.toggle('cr-on', i < x.level));
          r.mark.hidden = !fresh(x.id);
        }
        r.state.textContent = a; r.sub.textContent = b;
        r.row.classList.toggle('cr-st-on', on); r.row.classList.toggle('cr-st-shut', shut); r.row.classList.toggle('cr-st-can', can);
      }
      function paintTeach() {
        const now = SHIP.lessons ? lessonNow(st) : null, can = teachList(), gk = !can.length && !now, soon = Math.min(...AB_CATS.map((c) => AB_SLOT[c]).filter((n) => n > st.me.lv), 99) % 99;      // soon = 다음 칸이 열리는 레벨. 그때 새 수업이 온다
        T.hidden = !SHIP.lessons;
        tb.hidden = tb.el.hidden = !can.length;
        tb.el.textContent = tb.el.dataset.label = t(mode === 'teach' ? 'career.teach.back' : now ? 'career.teach.swap' : 'career.teach.pick');
        T.classList.toggle('cr-ab-none', !now);
        tt.textContent = now ? t(`career.teach.${now.id}.t`) : '';
        tw.textContent = now ? t(`career.teach.${now.id}.who`) : '';
        tg.textContent = now ? teachText(now) : (gk ? (soon ? t('career.teach.soon', { n: soon }) : t(st.teach && st.teach.done.length ? 'career.teach.all' : 'career.abil.no')) : t('career.teach.none')) + (!gk && st.teach && st.teach.first ? ' ' + t('career.teach.first') : '');
        tm.hidden = tn.hidden = !now;
        if (now) { tn.textContent = t('career.teach.count', { a: now.a, b: now.b }); tf.style.transform = `scaleX(${Math.min(1, now.a / now.b).toFixed(3)})`; }
      }
      function paint(told = '') {
        data = rowsOf();
        for (const x of data) if (rows[x.id]) paintRow(x);
        for (const it of cg.items) {
          const c = it.cell, open = slotOpen(st, c);
          const lent = c === 'sp' && open && !spAt() && spDef(st);
          if (c === 'sp') it.tag.textContent = t(lent ? 'career.abil.slot.lent' : 'career.abil.slot.sp');
          it.now.textContent = wornIn(c) || (lent ? getSpecial(Object.values(lent.specials)[0]).name : '') || t(open ? 'career.abil.empty' : 'career.abil.lock.short', { n: AB_SLOT[c] });
          it.el.classList.toggle('cr-ab-shut', !open);
          it.dot.hidden = !(fresh('slot.' + c) || lent || (c !== 'sp' && st.gear && st.gear.fresh.some((k) => abilityOf(k) && abilityOf(k).cat === c)));
        }
        paintTeach();
        const learned = Object.keys(st.me.abil.own).length;
        count.textContent = t('career.abil.count', { a: learned, b: ABILITIES.length });
        paintFoe();
        const x = data.find((y) => y.id === id);
        hl.textContent = mode === 'teach' ? '' : t('career.abil.how');
        level.textContent = '';
        let label = '', off = false;
        if (mode === 'teach') {
          const l = x, ab = abilityOf(l.abil), now = lessonNow(st), on = !!now && now.id === id;
          title.textContent = t(`career.teach.${id}.t`); level.textContent = t(`career.teach.${id}.who`);
          how.textContent = t(`career.teach.${id}.story`); does.textContent = teachText(l);
          why.textContent = told || t('career.teach.gift', { name: ab.name });
          label = t(on ? 'career.teach.on' : 'career.teach.take'); off = on;
        } else if (cell === 'sp') {
          const open = slotOpen(st, 'sp'), on = spAt() === id, lent = open && !spAt() && spDef(st);
          title.textContent = x.name; const base = id.split('@')[0], k = `career.sp.how.${base.split('_')[1]}.h`; how.textContent = howText(kit.ctx, { how: k }) || t(k); does.textContent = t('career.sp.do.' + base);
          why.textContent = told || (!open ? t('career.abil.lock', { n: AB_SLOT.sp }) : !spAt() ? (lent ? t('career.sp.lent', { name: getSpecial(Object.values(lent.specials)[0]).name }) : t('career.sp.first')) : st.me.sp.slots.at === st.season.n ? t('career.sp.change') : t('career.sp.once'));
          label = t(on ? 'career.sp.now' : 'career.sp.pick'); off = on || !open;
        } else {
          const own = x.level > 0, worn = x.state === 'worn', d = abilityOf(id), grow = own && x.level < 3;
          title.textContent = x.name; level.textContent = own ? t('career.abil.level', { n: x.level }) : '';
          how.textContent = howText(kit.ctx, { how: `career.abil.how.${id}.h` }) || t(`career.abil.how.${id}.h`);
          does.textContent = t('career.abil.do.' + id);
          const miss = x.state === 'coin' ? shortLine(st, x.price - st.wallet.coin) : x.state === 'need' ? t('career.abil.need.' + d.need[0], { n: d.need[1], v: d.need[0] === 'm' ? st.gear.n.m : st.me.lv }) : '';
          why.textContent = told || miss || (own ? (grow ? t('career.abil.next', { n: AB_GROW.at[x.level] - x.uses, k: x.level + 1 }) : t('career.abil.max')) : '') || (d.cat !== 'play' ? t('career.abil.hand') : '');
          label = worn ? t('career.abil.off') : own ? t('career.abil.use') : x.state === 'can' ? t('career.abil.buy', { n: num(x.price) }) : t(wantAll(st) === id ? 'career.abil.wanted' : 'career.gear.want');
          off = !own && x.state !== 'can' && wantAll(st) === id;
        }
        why.classList.toggle('cr-hot', !!told);
        act.set({ label, disabled: off });
        top.paint(st);
      }
      function choose(k) {
        const same = id === k;
        id = k;
        seeing();
        if (mode === 'abil' && cell !== 'sp' && fresh(k)) seeing = kit.after(SEEN_MS, () => { if (saw(k)) paint(); });
        paint();
        if (!same) pose();
      }
      function fill(quiet = true) {
        seenCell();
        if (mode === 'abil' && fresh('slot.' + cell)) seenCell = kit.after(SEEN_MS, () => { if (saw('slot.' + cell)) paint(); });
        list.clear();
        for (const k of Object.keys(rows)) delete rows[k];
        s.classList.toggle('cr-ab-teaching', mode === 'teach');
        data = rowsOf();
        for (const x of data) {
          const it = kit.row(list, { key: 'i.' + x.id }), teach = mode === 'teach';
          it.aid = x.id;
          it.el.classList.add('cr-st-row');
          const name = teach ? t(`career.teach.${x.id}.t`) : x.name;
          it.el.dataset.label = name;
          abilMark(teach ? x.abil : x.id, it.el);
          const l = el('span', 'cr-st-l', it.el), r = el('span', 'cr-st-s', it.el), n = el('b', null, l, name);
          const dots = el('span', 'cr-ab-dots', n), mark = el('u', 'cr-st-new', n, t('career.style.newTag'));
          for (let i = 0; i < 3; i++) el('i', null, dots);
          dots.hidden = mark.hidden = true;
          if (teach) el('i', null, l, abilityOf(x.abil).name);
          rows[x.id] = { row: it.el, dots, mark, state: el('b', null, r), sub: el('i', null, r) };
        }
        const now = mode === 'teach' ? lessonNow(st) : null, w = wantAll(st);
        const go = data.find((x) => x.id === focus) || (mode === 'teach' ? data.find((x) => now && x.id === now.id) || data.find((x) => x.best) : data.find((x) => x.id === w) || data.find((x) => x.state === 'worn' || x.id === spAt()) || data.find((x) => x.state === 'can')) || data[0];
        focus = '';
        id = '';
        list.choose(data.indexOf(go), quiet);
      }
      leave = () => { mode = 'abil'; fill(true); kit.focusOn(tb, true); cue(kit, 'move'); };
      step = () => { const n = (CELLS.indexOf(cell) + 1) % CELLS.length; if (kit.at && kit.at.g === cg) kit.focusOn(cg.items[n]); else { cg.mark(n, false); kit.sfx('ui_switch'); kit.focusOn(list.items[list.at], true); } };

      function press() {
        if (mode === 'teach') {
          const r = setLesson(st, id);
          if (!r.ok) return false;
          keep(r.state); cue(kit, 'pen');
          mode = 'abil';
          focus = lessonOf(id).abil; cell = abilityOf(focus).cat;
          cg.at = -1; const f = cg.onPick; cg.onPick = null; cg.mark(CELLS.indexOf(cell), true); cg.onPick = f;
          fill(true);
          kit.focusOn(tb, true);
          pop(tt, 1.2, 180);
          return undefined;
        }
        if (cell === 'sp') {
          const r = pickSp(st, id);
          if (!r.ok) { paint(t('career.sp.keep')); return false; }
          keep(r.state); kit.sfx('ui_start'); paint(); pop(rows[id].state, 1.4, 180); pose();
          return undefined;
        }
        const x = data.find((y) => y.id === id);
        if (x.level) {
          const r = wearAbil(st, cell, x.state === 'worn' ? '' : id);
          if (!r.ok) return false;
          keep(r.state); kit.sfx('ui_ok'); paint(); pop(cg.items[CELLS.indexOf(cell)].now, 1.2, 160);
          return undefined;
        }
        if (x.state === 'can') { buy(x); return undefined; }
        const r = wantAny(st, id);
        if (!r.ok) return false;
        keep(r.state);
        if (x.state === 'coin') kit.refuse(top.coin.el); else kit.sfx('ui_ok');
        paint(t(x.lesson ? 'career.abil.set' : 'career.abil.set.coin'));
        return undefined;
      }
      async function buy(x) {
        const body = t('career.abil.ask.body', { m: num(st.wallet.coin - x.price) }) + (x.price < x.full ? ' ' + t('career.abil.cut') : '');
        const yes = await kit.ask({ title: t('career.abil.ask', { name: x.name, n: num(x.price) }), body, yes: t('career.gear.ask.yes'), no: t('career.gear.ask.no'), at: 1 });
        if (yes !== true || !kit.alive()) return;
        const from = st.wallet.coin;
        let r = buyAbil(st, x.id);                                     // 규칙이 다시 본다: 두 번 눌러도 한 번만 산다
        if (!r.ok) { kit.refuse(act.el); return; }
        if (!r.state.me.abil.wear[cell]) { const w = wearAbil(r.state, cell, x.id); if (w.ok) r = w; }      // 칸이 비어 있으면 바로 쓴다
        keep(r.state);
        kit.sfx('ui_start');
        rl.count(top.coin.el.querySelector('b'), from, st.wallet.coin, 400);
        paint();
        pop(rows[x.id].state, 1.6, 220);
        pose();
      }

      room.show(meDef(st), 'body');
      room.ready(() => pose());
      cg.at = CELLS.indexOf(cell);
      cg.items[cg.at].el.classList.add('k2-on');
      fill(true);
      kit.focusOn(list.items[list.at], true);
      kit.enter(note, 'fade');
    },
  });
}
