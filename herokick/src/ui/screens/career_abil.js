// src/ui/screens/career_abil.js — 상점의 기술 탭: 칸 넷에 기술과 필살기를 고르고, 사고, 수업을 듣고, 써 본다 (SHOP_SPEC 5.4 · GROW_SPEC 8.3). 담당 ui.
//# allFunctionsCalledOnLoad
// WHY umkk

import { t } from '../text.js';
import { el, num, tint, reel, pop, cue } from './career_parts.js';
import { SEEN_MS, shopBar, shortLine, abilMark, bestOf, teachText, roomOf, meDef, sideways } from './career_shop.js';
import { SHIP, LESSONS, SP_LESSONS, SP_MASTER, SP_OPEN } from '../../data/career/loop.js';
import { ABILITIES, abilityOf, AB_CATS, AB_SLOT, AB_GROW } from '../../data/abilities.js';
import { abilList, slotOpen, buyAbil, wearAbil, spChoices, pickSp, buySp, pickCry, spPend, spMaster, spNew, spDef, spWhere } from '../../career/ability.js';
import { lessonList, setLesson, lessonNow, spWaits } from '../../career/loop.js';
import { wantAny, wantAll, sawAny } from '../../career/gear.js';
import { preview } from '../../career/match.js';
import { levelCap } from '../../career/growth.js';
import { seasonOver } from '../../career/season.js';
import { getSpecial } from '../../data/index.js';
import { howText } from '../missionkit.js';
import { myClub } from '../career_view.js';
import { rareFont } from '../rarefont.js';
import { fz } from '../../core/textzoom.js';

const CELLS = [...AB_CATS, 'sp'];
const lessonOf = (id) => [...LESSONS, ...SP_LESSONS].find((x) => x.id === id);
const AT = { first: 'sp', second: 'sp2', third: 'sp3' }, SPOTS = Object.keys(AT).filter((k) => k !== 'third' || SHIP.third);
const kindOf = (id) => String(id).split('@')[0].split('_')[1] || '';
const kindsOn = (st) => Object.keys((spDef(st) || { specials: {} }).specials);
/** 처음으로 둘을 함께 꼈다: 어디서 무엇이 … (WHY qnrx) */
const markWhere = (was, now) => (kindsOn(was).length < 2 && kindsOn(now).length > 1 && !now.gear.fresh.includes('up.where') ? { ...now, gear: { ...now.gear, fresh: [...now.gear.fresh, 'up.where'] } } : now);
/** 방이 기술의 동작을 아직 모를 때 대신 보일 것 (스타일 상점의 동작) */
const POSE = {
  ab_phantom: ['drib', 'dr_drag'], ab_step: ['drib', 'dr_scissor'], ab_burst: ['drib', 'dr_bull'], ab_roulette: ['drib', 'dr_drag'],
  ab_cannon: ['shot', 'sh_cannon'], ab_banana: ['shot', 'sh_bend', 'curl'], ab_knuckle: ['shot', 'sh_stance', 'knuckle'], ab_long: ['shot', 'sh_blast'], shot: ['shot', 'sh_cannon'], dribble: ['drib', 'dr_bull'],
};

export default function careerAbil(ui, { state, save, focus = '' }) {
  let st = state;
  const goal = focus || wantAll(st), spAt = (k = 'first') => (st.me.sp && st.me.sp.slots[k]) || '';
  const three = SHIP.sp3 && st.me.role !== 'GK', home = () => (three && spAt() ? '' : 'first');      // 칸 셋을 먼저 보이는가: 첫 필살기를 고른 뒤부터
  const freshSlot = CELLS.find((c) => (st.gear ? st.gear.fresh : []).some((k) => k === 'slot.' + c || (c === 'sp' && /^slot\.sp\d$/.test(k))));
  const goalAt = SPOTS.find((k) => spChoices(st, k).some((x) => x.id === goal || kindOf(x.id) === goal));
  let cell = abilityOf(focus) ? abilityOf(focus).cat : goalAt || goal === 'sp' || spPend(st).length || (!focus && spWaits(st)) ? 'sp' : abilityOf(goal) ? abilityOf(goal).cat : freshSlot || CELLS.find((c) => (c === 'sp' ? slotOpen(st, 'sp') && !spAt() : slotOpen(st, c) && !st.me.abil.wear[c])) || 'drib';
  let id = '', mode = 'abil', step = () => {}, leave = () => {}, side = null;
  let slot = goalAt && goal !== spAt(goalAt) ? goalAt : home();      // 필살기의 목록을 편 칸 | '' 칸 셋
  const spots = () => mode === 'abil' && cell === 'sp' && !slot, inside = () => cell === 'sp' && slot !== home();
  return ui.screen({
    k2: 'dense', name: 'career_abil', cls: 'cr-style cr-abil', back: 'back', onAlt: () => step(), onNav: (dir, kit) => sideways(kit, dir, side),
    onBack: () => (mode === 'teach' || inside() ? (leave(), undefined) : 'back'),
    build(s, kit) {
      rareFont(kit.ctx, ABILITIES.map((x) => x.name).join('') + SPOTS.flatMap((k) => spChoices(st, k)).map((x) => x.name).join(''));
      kit.bg('locker').classList.add('cr-room');
      tint(s, myClub(st));
      const top = shopBar(kit, st, 'abil'), rl = reel(kit);
      const keep = (x) => { st = x; save(x); };
      const fresh = (k) => !!st.gear && st.gear.fresh.includes(k);
      const saw = (k) => { if (!fresh(k)) return false; const r = sawAny(st, k); if (r.ok) keep(r.state); return r.ok; };

      // 칸 넷
      const cells = kit.enter(el('div', 'cr-ab-cells', s), 'left');
      const cg = kit.group(cells, { axis: 'x', follow: true, wrap: true, sfx: 'ui_switch', onPick: (i, it, quiet) => { cell = it.cell; mode = 'abil'; slot = home(); fill(quiet); } });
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
      /** 다음 상대 에이스의 기술 (키가 큰 화면에만). 내가 고르지 않았으면 상대도 쓰지 않는다 */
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
      const tell = el('p', 'cr-st-need cr-hot cr-sp-told', D), hl = el('span', 'cr-ab-how', D), how = el('p', null, D), does = el('p', 'cr-ab-does', D), why = el('p', 'cr-st-need', D);
      const note = el('p', 'cr-st-note', s);
      const act = kit.act('', { key: 'act', steady: true, press: () => press() });
      side = { list, left: () => cg.items[cg.at], right: () => act, more: (dir) => { if (dir !== 'down' || !kit.at || kit.at.g !== cg) return false; kit.focusOn(list.items[Math.max(0, list.at)]); return true; } };      // 이름표에서 아래로는 언제나 목록이다
      act.el.classList.add('cr-btn-main');
      const [offSub, trySub, crySub] = kit.subs([{ label: t('career.sp.off'), key: 'off', press: () => takeOff() }, { label: t('career.abil.try'), key: 'try', press: () => { kit.close({ try: mode === 'teach' ? lessonOf(id).abil : spots() ? spAt(id) : id }); } }, { label: t('career.sp.cry'), key: 'cry', press: () => { cryBox(); } }]).items;
      trySub.el.classList.add('cr-gr-far');
      const show = (it, on) => { it.hidden = it.el.hidden = !on; };

      let seeing = () => {}, seenCell = () => {}, data = [];
      const teachList = () => (SHIP.lessons ? lessonList(st).filter((x) => !x.done) : []);
      const rowsOf = () => (mode === 'teach' ? teachList() : cell !== 'sp' ? abilList(st, cell) : slot ? spChoices(st, slot) : SPOTS.map(spotOf));
      const wornIn = (c) => (c === 'sp' ? spAt() && getSpecial(spAt()).name : st.me.abil.wear[c] && abilityOf(st.me.abil.wear[c]).name);
      const used = (x) => (st.me.sp.known[x.split('@')[0]] || 0);
      /** 필살기 칸 하나의 형편 → { id 칸, sp 낀 것, kind, is … (WHY bzbn) */
      function spotOf(k) {
        const sp = spAt(k), list = spChoices(st, k), kind = list.length ? kindOf(list[0].id) : '';
        return { id: k, sp, kind: sp ? kindOf(sp) : kind, is: !slotOpen(st, AT[k]) ? 'shut' : sp ? 'on' : !kind ? 'lesson' : spPend(st).includes(kind) ? 'pick' : 'off' };
      }
      const upText = (x) => { const m = spMaster(st, x), n = SP_MASTER[m] - used(x); return m > 4 ? t('career.sp.max') : t(m > 3 ? 'career.sp.up5' : m > 2 ? 'career.sp.up4' : 'career.sp.up', { n, k: m + 1 }); };
      /** 이렇게 쓰세요: 슛과 돌파를 함께 배우면 자리가 갈린다 */
      const spHow = (kind) => { const h = [...kindsOn(st), kind], k = `career.sp.how.${kind}${kind !== 'defense' && h.includes('shot') && h.includes('dribble') ? 2 : ''}.h`; return howText(kit.ctx, { how: k }) || t(k); };
      const onSp = () => { const now = lessonNow(st); return now && lessonOf(now.id).sp ? { ...now, sp: lessonOf(now.id).sp } : null; };      // 듣고 있는 필살기 수업
      /** 수업을 끝내면: 수업이 둘 열려 있고 셋째 칸이 잠겨 있으면 먼저 끝낸 쪽뿐이다 */
      const lessonSays = () => t(!SHIP.third && lessonList(st).filter((x) => x.sp && !x.done).length > 1 ? 'career.sp.lesson.one' : 'career.sp.lesson');
      const zone = (kind) => (kind === 'dribble' && kindsOn(st).includes('shot') && !kindsOn(st).includes('dribble') ? ' ' + t('career.sp.where.zone') : '');      // 돌파를 배우기 전에 알린다 (3.2)

      function pose() {
        const x = spots() ? spotOf(id) : null, l = mode === 'teach' ? lessonOf(id) : null, a = l ? l.abil || l.sp : x ? x.kind : id, sp = abilityOf(a) ? '' : kindOf(a) || a;
        if (!sp && room.canAbil && a) { room.play({ shelf: 'abil', id: a }); return; }
        const p = POSE[sp || a];
        room.play(p ? { shelf: p[0], id: p[1], kick: p[2] || null } : null);
      }
      function paintRow(x) {
        const r = rows[x.id];
        let a = '', b = '', on = false, shut = false, can = false;
        if (mode === 'teach') {
          const now = lessonNow(st);
          on = !!now && now.id === x.id;
          a = t('career.teach.count', { a: x.a, b: x.b }); b = on ? t('career.teach.on') : x.best ? t('career.teach.best') : '';
        } else if (cell === 'sp' && !slot) {
          on = x.is === 'on'; shut = x.is === 'shut' || x.is === 'off'; can = x.is === 'pick' || x.is === 'lesson';
          const m = on ? spMaster(st, x.sp) : 0, L = onSp();
          a = on ? t('career.sp.stage', { n: m }) : x.is === 'pick' || (x.is === 'lesson' && !L) ? t('career.teach.pick') : x.is === 'lesson' ? t('career.teach.count', { a: L.a, b: L.b }) : '';
          r.dots.hidden = !on;
          [...r.dots.children].forEach((d, i) => d.classList.toggle('cr-on', i < m));
        } else if (cell === 'sp') {
          on = spAt(slot) === x.id; shut = !slotOpen(st, AT[slot]);
          a = on ? t('career.abil.using') : shut ? t('career.abil.lock.short', { n: AB_SLOT.sp }) : x.how === 'coin' ? t('career.style.price', { n: num(x.price) }) : x.how === 'have' ? t('career.abil.own') : x.how === 'pick' || !spAt() ? t('career.style.zero') : '';
          b = x.how === 'pick' && x.best ? t('career.teach.best') : '';
          can = x.how === 'coin' && st.wallet.coin >= x.price;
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
      /** 위의 네 칸: 이름이 칸보다 길면 들어갈 만큼만 글자를 줄인다. 1px 이 안 되는 넘침도 말줄임표가 되므로 소수까지 잰다 */
      function fitCells() {
        for (const { now: b } of cg.items) {
          b.style.fontSize = ''; b.style.width = 'max-content';
          const w = b.getBoundingClientRect().width, f = parseFloat(getComputedStyle(b).fontSize);
          b.style.width = '';
          const max = b.clientWidth;
          if (max && w > max) b.style.fontSize = fz(Math.max(13, (f * (max - 1)) / w)) + 'px';
        }
      }
      function paintTeach() {
        const now = SHIP.lessons ? lessonNow(st) : null, can = teachList(), gk = !can.length && !now, soon = Math.min(...AB_CATS.map((c) => AB_SLOT[c]).filter((n) => n > st.me.lv), 99) % 99;      // soon = 다음 칸이 열리는 레벨. 그때 새 수업이 온다
        T.hidden = !SHIP.lessons;
        tb.hidden = tb.el.hidden = !can.length;
        tb.el.textContent = tb.el.dataset.label = t(mode === 'teach' ? 'career.teach.back' : now ? 'career.teach.swap' : 'career.teach.pick');
        T.classList.toggle('cr-ab-none', !now);
        tt.textContent = now ? t(`career.teach.${now.id}.t`) : '';
        tw.textContent = now ? t(`career.teach.${now.id}.who`) : '';
        tg.textContent = now ? teachText(st, now) : (gk ? (soon ? t('career.teach.soon', { n: soon }) : t(st.teach && st.teach.done.length ? 'career.teach.all' : 'career.abil.no')) : can.length && can.every((l) => l.sp) ? lessonSays() : t('career.teach.none')) + (!gk && st.teach && st.teach.first && can.some((l) => !l.sp) ? ' ' + t('career.teach.first') : '');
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
          it.dot.hidden = !(fresh('slot.' + c) || lent || (c === 'sp' && (fresh('slot.sp2') || fresh('slot.sp3') || spWaits(st) || spPend(st).length > 0)) || (c !== 'sp' && st.gear && st.gear.fresh.some((k) => abilityOf(k) && abilityOf(k).cat === c)));
        }
        fitCells();
        paintTeach();
        const learned = Object.keys(st.me.abil.own).length;
        count.textContent = t('career.abil.count', { a: learned, b: ABILITIES.length });
        paintFoe();
        const x = data.find((y) => y.id === id);
        hl.textContent = mode === 'teach' ? '' : t('career.abil.how');
        level.textContent = tell.textContent = '';
        let label = '', off = false, canTry = true, cry = false, drop = '';      // drop = 빼는 작은 단추의 말
        const mine = SHIP.sp3 && cell === 'sp' && mode === 'abil' ? kindsOn(st) : [], both = mine.includes('shot') && mine.includes('dribble');
        note.textContent = '';                                   // 필살기가 둘이 되면 이 자리는 어디서 무엇이 나가는지를 말한다
        for (const q of mine.length > 1 ? [t('career.sp.where.' + spWhere(st)), both ? howText(kit.ctx, { how: 'career.sp.turn.h' }) || t('career.sp.turn.h') : t('career.sp.swap')] : [t('career.abil.honest')]) if (q) el('span', null, note, q);
        if (mode === 'teach') {
          const l = x, now = lessonNow(st), on = !!now && now.id === id;
          title.textContent = t(`career.teach.${id}.t`); level.textContent = t(`career.teach.${id}.who`);
          how.textContent = t(`career.teach.${id}.story`); does.textContent = teachText(st, l);
          why.textContent = told || (l.sp ? lessonSays() + zone(l.sp) : t('career.teach.gift', { name: abilityOf(l.abil).name }));
          label = t(on ? 'career.teach.on' : 'career.teach.take'); off = on; canTry = !l.sp;
        } else if (cell === 'sp' && !slot) {
          const n = SPOTS.indexOf(id), on = x.is === 'on', base = x.sp.split('@')[0], L = onSp(), learning = x.is === 'lesson' && !!L;
          title.textContent = on ? getSpecial(x.sp).name : t('career.sp.slot.' + (n + 1)); level.textContent = x.kind || learning ? t('career.sp.kind.' + (x.kind || L.sp)) : '';
          hl.textContent = x.kind ? hl.textContent : '';
          does.textContent = on ? t('career.sp.do.' + base) : n && x.is !== 'shut' ? t('career.sp.less') + (n > 1 ? ' ' + t('career.sp.share') : '') : ''; how.textContent = x.kind ? spHow(x.kind) : x.is === 'shut' ? t('career.sp.lesson') : learning ? teachText(st, L) : t('career.sp.open' + (n + 1));
          tell.textContent = told;
          why.textContent = x.is === 'shut' ? t(levelCap(st) < SP_OPEN[n] ? 'career.sp.lock.up' : 'career.sp.lock', { n: SP_OPEN[n] }) : x.is === 'lesson' ? lessonSays() : x.is === 'pick' ? t('career.sp.pick3') + zone(x.kind) : on ? (spMaster(st, x.sp) > 3 && !st.me.sp.cry ? t('career.sp.cry.new') : upText(x.sp)) + (mine.length > 2 && n > 1 ? ' ' + t('career.sp.share') : '') : t('career.sp.swap');
          label = x.is === 'shut' ? t('career.abil.lock.short', { n: SP_OPEN[n] }) : x.is === 'lesson' ? t(learning ? 'career.teach.on' : 'career.teach.take') : t(x.is === 'pick' ? 'career.teach.pick' : 'career.sp.more');
          off = x.is === 'shut' || learning; canTry = on; cry = on && spMaster(st, x.sp) > 3;
        } else if (cell === 'sp') {
          const open = slotOpen(st, AT[slot]), on = spAt(slot) === id, lent = slot === 'first' && open && !spAt() && spDef(st), extra = slot !== 'first', kind = kindOf(id), miss = x.price - st.wallet.coin;
          title.textContent = x.name; level.textContent = SHIP.sp3 ? t('career.sp.kind.' + kind) + (on || x.how === 'have' ? ' ' + t('career.sp.stage', { n: spMaster(st, id) }) : '') : ''; how.textContent = spHow(kind); does.textContent = t('career.sp.do.' + id.split('@')[0]);
          why.textContent = told || (!open ? t('career.abil.lock', { n: AB_SLOT.sp }) : x.how === 'pick' ? t(kind === 'save' ? 'career.sp.gk.more' : 'career.sp.pick3') + zone(kind) : x.how === 'coin' ? (miss > 0 ? t('career.sp.poor', { n: num(miss) }) : t('career.sp.swap')) : on && SHIP.sp3 ? upText(id) : x.how === 'have' ? t('career.sp.swap')
            : !spAt() ? (lent ? t('career.sp.lent', { name: getSpecial(Object.values(lent.specials)[0]).name }) : t('career.sp.first')) : st.me.sp.slots.at === st.season.n ? t('career.sp.change') : t('career.sp.once'));
          if (on && extra) drop = 'career.sp.off';
          label = on ? t('career.sp.now') : x.how === 'coin' ? t('career.sp.buy', { n: num(x.price) }) : t('career.sp.pick'); off = on || !open; cry = on && SHIP.sp3 && spMaster(st, id) > 3;
        } else {
          const own = x.level > 0, worn = x.state === 'worn', d = abilityOf(id), grow = own && x.level < 3;
          title.textContent = x.name; level.textContent = own ? t('career.abil.level', { n: x.level }) : '';
          how.textContent = howText(kit.ctx, { how: `career.abil.how.${id}.h` }) || t(`career.abil.how.${id}.h`);
          does.textContent = t('career.abil.do.' + id);
          const miss = x.state === 'coin' ? shortLine(st, x.price - st.wallet.coin) : x.state === 'need' ? t('career.abil.need.' + d.need[0], { n: d.need[1], v: d.need[0] === 'm' ? st.gear.n.m : st.me.lv }) : '';
          why.textContent = told || miss || (own ? (grow ? t('career.abil.next', { n: AB_GROW.at[x.level] - x.uses, k: x.level + 1 }) : t('career.abil.max')) : '') || (d.cat !== 'play' ? t('career.abil.hand') : '');
          if (worn) drop = 'career.abil.off';
          label = worn ? t('career.abil.using') : own ? t('career.abil.use') : x.state === 'can' ? t('career.abil.buy', { n: num(x.price) }) : t(wantAll(st) === id ? 'career.abil.wanted' : 'career.gear.want');
          off = worn || (!own && x.state !== 'can' && wantAll(st) === id);
        }
        why.classList.toggle('cr-hot', !!told && !tell.textContent);
        act.set({ label, disabled: !!off });
        if (drop) offSub.el.textContent = offSub.el.dataset.label = t(drop);
        show(offSub, !!drop); show(trySub, canTry); show(crySub, cry);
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
        const news = ['slot.' + cell, ...(cell === 'sp' ? ['slot.sp2', 'slot.sp3'] : [])].filter(fresh);
        if (mode === 'abil' && news.length) seenCell = kit.after(SEEN_MS, () => { if (news.filter(saw).length) paint(); });
        list.clear();
        for (const k of Object.keys(rows)) delete rows[k];
        s.classList.toggle('cr-ab-teaching', mode === 'teach');
        data = rowsOf();
        for (const x of data) {
          const it = kit.row(list, { key: 'i.' + x.id }), teach = mode === 'teach', spot = x.is || '', k = SPOTS.indexOf(x.id) + 1;
          it.aid = x.id;
          it.el.classList.add('cr-st-row');
          const name = teach ? t(`career.teach.${x.id}.t`) : !spot ? x.name : x.sp ? getSpecial(x.sp).name : spot === 'shut' ? t('career.sp.lock', { n: SP_OPEN[k - 1] }) : spot === 'lesson' ? (onSp() ? t(`career.teach.${onSp().id}.t`) : t('career.sp.open' + k)) : spot === 'pick' ? t('career.sp.kind.' + x.kind) : t('career.abil.empty');
          it.el.dataset.label = name;
          if (spot && spot !== 'on') it.el.classList.add('cr-sp-bare');
          abilMark(teach ? x.abil || bestOf(st, x.sp) : spot ? x.sp || (x.kind ? bestOf(st, x.kind) : '') : x.id, it.el) || (spot && el('b', 'cr-sp-nth', it.el, String(k)));
          const l = el('span', 'cr-st-l', it.el), r = el('span', 'cr-st-s', it.el), n = el('b', null, l, name);
          const dots = el('span', 'cr-ab-dots', spot ? r : n), mark = el('u', 'cr-st-new', n, t('career.style.newTag'));
          for (let i = 0; i < (spot ? 5 : 3); i++) el('i', null, dots);
          dots.hidden = mark.hidden = true;
          if (teach) el('i', null, l, x.sp ? t('career.sp.kind.' + x.sp) : abilityOf(x.abil).name);
          else if (spot) { const nw = spot === 'on' && spNew(st, x.sp), q = el('i', nw ? 'cr-hot' : null, l, t('career.sp.slot.' + k)); q.append(nw ? `, ${t('career.sp.first.use')}` : spot === 'lesson' && onSp() ? `, ${t('career.sp.kind.' + onSp().sp)}` : x.kind && spot !== 'pick' ? `, ${t('career.sp.kind.' + x.kind)}` : ''); }
          const state = el('b', null, r), sub = el('i', null, r);
          if (spot) r.append(dots);
          rows[x.id] = { row: it.el, dots, mark, state, sub };
        }
        const now = mode === 'teach' ? lessonNow(st) : null, w = wantAll(st);
        const go = data.find((x) => x.id === focus || (x.sp && x.sp === focus)) || (mode === 'teach' ? data.find((x) => now && x.id === now.id) || data.find((x) => x.best) : data.find((x) => x.id === w) || data.find((x) => (x.is ? x.is === 'pick' || x.is === 'lesson' : x.state === 'worn' || x.how === 'pick' || (slot && x.id === spAt(slot)))) || data.find((x) => x.state === 'can')) || data[0];
        focus = '';
        id = '';
        list.choose(data.indexOf(go), quiet);
      }
      leave = () => { const at = mode === 'teach' ? '' : slot; mode = 'abil'; slot = home(); focus = at; fill(true); kit.focusOn(at ? list.items[list.at] : tb, true); cue(kit, 'move'); };
      /** 필살기의 화면을 옮긴다: k = 펼 칸 | '' 칸 셋으로. on = 먼저 볼 줄 */
      const goTo = (k, on = '', told = '') => { slot = k; focus = on; fill(true); kit.focusOn(list.items[list.at], true); if (told) { paint(told); pop(rows[id].state, 1.5, 220); } };
      step = () => { const n = (CELLS.indexOf(cell) + 1) % CELLS.length; if (kit.at && kit.at.g === cg) kit.focusOn(cg.items[n]); else { cg.mark(n, false); kit.sfx('ui_switch'); kit.focusOn(list.items[list.at], true); } };

      function press() {
        if (mode === 'teach') {
          const r = setLesson(st, id);
          if (!r.ok) return false;
          keep(r.state); cue(kit, 'pen');
          mode = 'abil'; slot = home();
          focus = lessonOf(id).abil; cell = focus ? abilityOf(focus).cat : 'sp';
          cg.at = -1; const f = cg.onPick; cg.onPick = null; cg.mark(CELLS.indexOf(cell), true); cg.onPick = f;
          fill(true);
          kit.focusOn(tb, true);
          pop(tt, 1.2, 180);
          return undefined;
        }
        const x = data.find((y) => y.id === id);
        if (spots()) {                                           // 칸 셋: 수업으로, 또는 그 칸의 필살기로
          cue(kit, 'move');
          if (x.is !== 'lesson') { goTo(id); return undefined; }
          mode = 'teach'; focus = (teachList().find((l) => l.sp) || {}).id || ''; fill(true); kit.focusOn(list.items[list.at], true);
          return undefined;
        }
        if (cell === 'sp') {
          if (x.how === 'coin') { learn(x); return undefined; }
          const r = pickSp(st, id, slot), bare = home() !== '';
          if (!r.ok) { paint(t(r.code === 'same' ? 'career.sp.same' : 'career.sp.keep')); return false; }
          keep(x.how === 'pick' ? markWhere(st, r.state) : r.state); kit.sfx('ui_start');
          if (bare && home() === '' && spWaits(st)) goTo('', 'second'); else if (x.how === 'pick' && home() === '') goTo('', slot, t('career.sp.got', { name: x.name })); else { paint(x.how === 'pick' ? t('career.sp.got', { name: x.name }) : ''); pop(rows[id].state, 1.4, 180); pose(); }
          return undefined;
        }
        if (x.level) {
          const r = wearAbil(st, cell, id);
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
      /** 빼기는 따로 선 작은 단추로만 한다: 끼우는 단추가 그 자리에서 빼는 단추로 바뀌면, 두 번 두드린 손가락이 칸을 비우고도 모른다 */
      function takeOff() {
        const sp = cell === 'sp', r = sp ? pickSp(st, '', slot) : wearAbil(st, cell, '');
        if (!r.ok) return false;
        keep(r.state); kit.sfx('ui_ok');
        if (sp) goTo('', slot); else { paint(); pop(cg.items[CELLS.indexOf(cell)].now, 1.2, 160); kit.focusOn(list.items[list.at], true); }
        return undefined;
      }
      /** 코인으로 배우기: 배우면 바로 낀다 */
      async function learn(x) {
        if (st.wallet.coin < x.price) { kit.refuse(top.coin.el); return; }
        const yes = await kit.ask({ title: t('career.sp.buy.ask', { name: x.name, n: num(x.price) }), body: t('career.abil.ask.body', { m: num(st.wallet.coin - x.price) }), yes: t('career.gear.ask.yes'), no: t('career.gear.ask.no'), at: 1 });
        if (yes !== true || !kit.alive()) return;
        const from = st.wallet.coin, r = buySp(st, x.id);
        if (!r.ok) { kit.refuse(act.el); return; }
        keep(r.state); kit.sfx('ui_start');
        goTo(home(), home() ? x.id : slot, t('career.sp.got', { name: x.name }));
        rl.count(top.coin.el.querySelector('b'), from, st.wallet.coin, 400);
      }
      /** 구호 고르기: 구호 없음과 열둘 */
      async function cryBox() {
        const now = st.me.sp.cry || 0, list = [t('career.sp.cry.none'), ...t('career.sp.cry.list').split('|')];
        const n = await kit.ask({ title: t('career.sp.cry'), body: t('career.sp.cry.new'), cells: [{ label: t('common.back'), value: null, key: 'back' }], back: null, build: (box, k) => {
          k.root.classList.add('cr-crybox');
          const grid = el('div', 'cr-cries', box), g = k.group(grid, { axis: 'free' });
          list.forEach((x, i) => k.item(el('button', 'k2-cell' + (i === now ? ' cr-cry-on' : ''), grid, x), { group: g, key: 'cry.' + i, value: i }));
        } });
        const r = typeof n === 'number' && kit.alive() ? pickCry(st, n) : null;
        if (r && r.ok) { keep(r.state); kit.sfx('ui_start'); paint(); }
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
      kit.onLay(fitCells);
      kit.focusOn(list.items[list.at], true);
      kit.enter(note, 'fade');
    },
  });
}
