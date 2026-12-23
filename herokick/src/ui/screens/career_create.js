// src/ui/screens/career_create.js — 선수 만들기: 시작 고르기 → 여섯 걸음 → 선수 카드 → 첫 팀 (docs/CAREER_SPEC.md 3장 · 14장). 담당 ui.
// 걸음마다 화면 하나(ui.screen)다. 왼쪽에 걸음의 차례, 가운데에서 고르고, 오른쪽의 유니폼(외형 걸음은 선수, 몸 걸음은 키 재는 그림자)이 고르는 대로 바뀐다.
// 다음 걸음은 결정 판 또는 next(E · RB), 앞 걸음은 뒤로 또는 prev(Q · LB). 저장은 여기서 하지 않는다: 첫 팀까지 고르면 초안을 돌려준다.

import { t, keyDevice } from '../text.js';
import { toast } from '../toast.js';
import { el, cue, num, tint, shirtOf, crest, fig, pf, attrRow, lookRows, bodyOf, reel, clubName } from './career_parts.js';
import { figure, s as svg, kitOf } from '../career_art.js';
import { keysScreen } from '../career_keys.js';
import { CB } from '../../data/career/career_balance.js';
import { CONTINENTS, NATIONS, getNation, stripesOf } from '../../data/career/nations.js';
import { clubsOf, getClub, LEAGUES } from '../../data/career/leagues.js';
import { defaultDraft, presetIds, presetDraft, suggestName, randomDraft, checkDraft } from '../../career/state.js';
import { ATTRS, ROLES, weightRange, weightBase, bodyId, buildOf, attrSources, startAttrs, roomFor, attrOrder, isLocked, checkPoints, draftAttrs, recommendPoints, ovrOf, zeros } from '../../career/attrs.js';
import { checkName, checkBackName, backName, familyBack } from '../../career/names.js';
import { rareFont } from '../rarefont.js';

export { lookRows };

const HOLD_GAP = 150, HOLD_ONES = 4, HOLD_TEN = 170;      // 등 번호를 길게 누를 때: 이 사이(ms)로 이어지면 누르고 있는 것, 하나씩 가는 횟수, 10씩 가는 빠르기(ms)
const FULL = ['s1', 's2', 's3', 's4', 's5', 's6', 's7'], QUICK = ['s2', 's7'];
const ROLE_ROWS = ['FW', 'MF', 'DF', 'GK'], FEET = ['L', 'B', 'R'];
const copy = (d) => ({ ...d, look: { ...d.look }, pts: [...d.pts] });
const shirtW = (kit) => (kit.phone ? 220 : 268);

/** 걸음 하나의 틀. o = { step: 's1' …, quick, focus, check() → true | 막힘, alt(kit), solo: 단추 글(만들기 밖에서 이 걸음만), club, title }. fill(가운데 칸, kit, { go, s }) */
function step(ui, o, fill) {
  const rail = o.quick ? QUICK : FULL, at = rail.indexOf(o.step);
  const go = () => (!o.check || o.check() === true ? { go: 'next' } : false);
  return ui.screen({
    k2: 'dense', name: 'career_create', cls: `cr-make cr-make-${o.step}` + (o.solo ? ' cr-solo' : ''), back: { go: 'back' }, focusKey: o.focus,
    onAlt: o.alt || null,
    onNav(dir, kit) {
      if (o.solo || (dir !== 'next' && dir !== 'prev')) return false;
      if (dir === 'prev') { kit.goBack(); return true; }
      const v = go();
      if (v) { cue(kit, 'ok'); kit.close(v); } else kit.refuse(kit.main.el);
      return true;
    },
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, o.club || null);
      const bar = kit.bar(o.solo ? o.title : t('career.make.title'), { note: o.solo ? '' : t('career.make.step', { n: at + 1, all: rail.length }) });
      bar.querySelector('.k2-back').classList.add('cr-back');
      if (!o.solo) {
        const r = el('ol', 'cr-rail', s);
        rail.forEach((k, i) => { const d = el('li', i === at ? 'cr-rl-on' : i < at ? 'cr-rl-ok' : null, r); el('b', 'k2-num', d, String(i + 1)); el('span', null, d, t('career.make.' + k)); });
      }
      const mk = kit.enter(el('div', 'cr-mk', s), 'left');
      const act = kit.act(o.solo || t('common.next'), { key: 'next', press: go });
      act.el.classList.add('cr-btn-main');
      fill(mk, kit, { go, s, act });
    },
  });
}
/** 오른쪽의 유니폼 */
const shirtSide = (kit, s, d, club) => shirtOf(kit, kit.enter(el('div', 'cr-mr', s), 'right'), { club: club || null, name: d.name, no: d.no, w: shirtW(kit) });
/** 아래 왼쪽의 설명 한 줄 */
const foot = (s, text = '') => el('p', 'cr-foot-l', s, text);

// ── 0. 시작 고르기 ─────────────────────────────────────────────────────────────────

function startScreen(ui, clubs) {
  const dice = { act: 'random' };
  return ui.screen({
    k2: 'dense', name: 'career_create', cls: 'cr-make cr-start', back: { act: 'back' }, focusKey: 'free',
    onAlt: (kit) => { cue(kit, 'start'); kit.close(dice); },
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, null);
      kit.bar(t('career.make.title'), { note: t('career.make.how') }).querySelector('.k2-back').classList.add('cr-back');
      const box = el('div', 'cr-start-box', s);
      const g = kit.group(box, { axis: 'free', follow: true, hover: true });
      const own = kit.enter(el('button', 'cr-start-own', box), 'left');
      const sh = el('div', 'cr-start-shirt', own);
      shirtOf(kit, sh, { club: getClub(clubs[0].id), name: '', no: '?', w: kit.phone ? 128 : 190 });
      el('b', 'k2-cut', own, t('career.make.free'));
      el('span', 'k2-sm', own, t('career.make.free.note'));
      own.dataset.label = t('career.make.free');
      kit.item(own, { group: g, key: 'free', value: { act: 'free' } });
      el('h3', 'cr-lg-h cr-start-h', box, `${t('career.make.quick')}, ${t('career.make.quick.note')}`);
      for (const id of presetIds()) {
        const p = presetDraft(id), shut = CB.create.closed.includes(p.role);       // 아직 고를 수 없는 포지션: 자리는 두고 언제 열리는지 적는다
        const c = kit.enter(el('button', 'cr-pre', box), 'row');
        el('b', 'k2-num cr-pre-role', c, p.role);
        const x = el('span', 'cr-pre-t', c);
        el('b', 'k2-cut', x, t('career.preset.' + id));
        el('span', 'k2-sm', x, t(`career.preset.${id}.d`));
        const top = draftAttrs(p).map((v, i) => [v, i]).filter(([, i]) => !isLocked(i)).sort((a, b) => b[0] - a[0]).slice(0, 2);
        el('span', 'cr-pre-top' + (shut ? ' cr-later' : ''), x, shut ? t('career.later') : top.map(([v, i]) => `${t('career.attr.' + ATTRS[i])} ${v}`).join(', '));
        c.dataset.label = t('career.preset.' + id);
        kit.item(c, { group: g, key: 'p.' + id, value: { act: 'preset', id }, disabled: shut, sfx: 'ui_start' });
      }
      foot(s, t('career.make.start.note')).classList.add('cr-start-note');
      kit.subs([{ label: t('career.make.dice'), key: 'dice', value: dice, sfx: 'ui_start' }]);
      kit.act(t('common.next'), { key: 'go', press: () => { const it = g.items[Math.max(0, g.at)]; return it.disabled ? false : it.value; }, sfx: 'ui_start' }).el.classList.add('cr-btn-main');
    },
  });
}

// ── 1. 나라 ──────────────────────────────────────────────────────────────────────

/** 나라의 색 줄무늬 (국기 그림이 아니라 색만) → CSS 바탕 */
function stripes(id) {
  const [way, ...c] = stripesOf(id);
  return `linear-gradient(${way === 'v' ? 90 : 180}deg, ${c.map((x, i) => `${x} ${Math.round(i * 100 / c.length)}% ${Math.round((i + 1) * 100 / c.length)}%`).join(', ')})`;
}

function nationStep(ui, d, env) {
  const now = getNation(d.nation);
  let conf = now ? now.conf : CONTINENTS[0].id, turn = () => {};
  return step(ui, { ...env.o, step: 's1', focus: 'n.' + d.nation, alt: () => turn(1) }, (mk, kit, { s }) => {
    foot(s, t('career.make.nation.note'));
    const tabs = el('div', 'cr-confs', mk), grid = el('div', 'cr-nations', mk);
    const g = kit.group(grid, { axis: 'free', follow: true, onPick: (i) => { d.nation = cells[i].n.id; } });
    const btns = CONTINENTS.map((c) => {
      const b = el('button', 'cr-conf-tab', tabs, c.ko);
      b.type = 'button'; b.tabIndex = -1;
      b.addEventListener('click', () => { if (kit.alive()) { cue(kit, 'tab'); show(c.id, true); } });
      return b;
    });
    for (const [dev, cap] of [['kb', 'Tab'], ['pad', 'Y']]) el('span', `k2-key cr-key-alt cr-key-${dev}`, tabs, cap).setAttribute('aria-hidden', 'true');      // 대륙을 넘기는 글쇠
    const cells = NATIONS.map((n) => {
      const b = el('button', 'cr-nation', grid);
      el('i', null, b).style.setProperty('background', stripes(n.id));
      el('b', null, b, n.ko);
      el('span', 'k2-sm', b, n.code);
      b.dataset.label = n.ko;
      return { n, it: kit.item(b, { group: g, key: 'n.' + n.id, value: { go: 'next' } }) };
    });
    function show(id, jump) {
      conf = id;
      btns.forEach((b, i) => b.classList.toggle('cr-conf-on', CONTINENTS[i].id === id));
      for (const c of cells) { c.it.hidden = c.n.conf !== id; c.it.el.hidden = c.it.hidden; }
      if (jump) { const f = cells.find((c) => c.n.conf === id); if (f) { kit.focusOn(f.it, true); kit.play(grid, 'fade'); } }
    }
    show(conf, false);
    turn = (k) => { const i = CONTINENTS.findIndex((c) => c.id === conf); cue(kit, 'tab'); show(CONTINENTS[(i + k + CONTINENTS.length) % CONTINENTS.length].id, true); };
  });
}

// ── 2. 이름 ──────────────────────────────────────────────────────────────────────

/** 이름 칸에 들어갈 만큼만: 한글 8자, 영문 12자 (띄어쓰기는 세지 않는다) */
function cutName(v) {
  const [ko, en] = [CB.create.name.ko, CB.create.name.en];
  let n = 0;
  const max = /[\u3131-\u318e\uac00-\ud7a3]/.test(v) ? ko : en;
  return [...v].filter((ch) => /\s/.test(ch) || ++n <= max).join('');
}

/** o = { solo: 단추 글(만들기 밖), club, locked: 이름은 못 바꾸고 번호만 } */
function nameStep(ui, d, env, o = {}) {
  const ref = {};
  const auto = () => { d.nameEn = backName(d.name) || ''; };
  const err = (code) => t('career.name.err.' + code);
  /** 지금 이름의 탈: null | { code, soft(한 번 묻고 받아 준다), back(유니폼 이름의 탈) }. 못 쓰는 것이 먼저, 실존 선수와 같은 것은 그다음 */
  const fault = () => {
    const a = checkName(d.name);
    if (!a.ok && !a.soft) return { code: a.code, soft: false };
    if (!d.nameEn) auto();
    const b = checkBackName(d.nameEn);
    if (!b.ok && !b.soft) return { code: b.code, soft: false, back: true };
    if (!a.ok) return { code: a.code, soft: true };
    if (b.ok) return null;
    const fam = familyBack(d.name);
    return { code: fam && fam !== d.nameEn ? 'realBack' : 'realBack0', soft: true, back: true };
  };
  const sameAs = () => `${d.name}/${d.nameEn}`;
  const show = (f) => {
    ref.say(err(f.code), f.soft, f.back);
    ref.fam.hidden = f.code !== 'realBack';
    if (f.soft) { env.kept = sameAs(); ref.act.set({ label: t('career.name.keep') }); }      // 이 한 번으로 이름과 유니폼 이름을 함께 받는다
  };
  const check = () => {
    if (o.locked) return true;
    const f = fault();
    if (!f || (f.soft && env.kept === sameAs())) return true;
    show(f);
    return false;
  };
  const pool = !!suggestName(d.nation, 0) && !o.locked;
  const alt = (kit) => (pool ? ref.dice() : kit.sfx('ui_error'));
  return step(ui, { ...env.o, step: 's2', title: t('career.me.name'), solo: o.solo, club: o.club, check, alt, focus: o.solo ? (o.locked ? 'no' : 'name') : d.name && !env.given ? 'next' : 'name' }, (mk, kit, { s, act }) => {
    ref.act = act;
    const word = o.solo || t('common.next');
    const sh = shirtSide(kit, s, d, o.club);
    let inBack = false;                                       // 유니폼 이름을 고치는 동안에는 등에 그 글자를 보인다
    const wear = () => sh.set({ name: inBack ? d.nameEn : d.name, no: d.no });
    const two = el('div', 'cr-names', mk);
    const idle = o.locked ? t('career.me.name.shut') : t('career.make.name.note');
    const msg = el('p', 'cr-field-msg', mk, idle);
    msg.setAttribute('role', 'alert');
    ref.say = (text, soft, back) => {
      msg.textContent = text || idle;
      msg.className = 'cr-field-msg' + (text ? (soft ? ' cr-msg-soft' : ' cr-msg-bad') : '');
      for (const [i, b] of [[nameIn, false], [backIn, true]]) i.parentNode.classList.toggle('cr-field-bad', !!text && !!back === b);
      if (text) kit.refuse((back ? backIn : nameIn).parentNode);
    };
    const typed = () => keyDevice(ui.ctx) === 'kb';
    const field = (key, label, value, max, onSet) => {
      const w = el('div', 'cr-fbox cr-fbox-' + key, two), h = el('div', 'cr-fhead', w);
      el('span', null, h, label);
      const cnt = el('span', 'k2-num', h);
      const row = el('div', 'cr-field cr-field-' + key, w), inp = el('input', 'cr-field-input', row);
      inp.type = 'text'; inp.value = value; inp.maxLength = max; inp.spellcheck = false; inp.autocomplete = 'off'; inp.tabIndex = -1;
      inp.setAttribute('aria-label', label);
      inp.count = () => { const v = inp.value.replace(/\s/g, ''); cnt.textContent = `${[...v].length}/${key === 'back' ? 10 : /^[A-Za-z]/.test(v) ? CB.create.name.en : CB.create.name.ko}`; };
      if (o.locked) { row.classList.add('cr-field-shut'); inp.disabled = true; return inp; }
      inp.count();
      const it = kit.item(row, { key, press: () => { if (typed()) { inp.readOnly = false; inp.focus(); inp.select(); return undefined; } return { go: 'keys', field: key }; }, onFocus: () => { inBack = key === 'back'; wear(); } });
      inp.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch') { inp.readOnly = true; ev.preventDefault(); } });
      inp.addEventListener('click', (ev) => { if (typed()) { ev.stopPropagation(); kit.focusOn(it); } });
      const typing = (ev) => {
        if (key === 'name' && !(ev && ev.isComposing)) { const v = cutName(inp.value); if (v !== inp.value) { inp.value = v; cue(kit, 'bad'); } }      // 모으는 중인 한글은 다 모인 뒤에 자른다
        onSet(inp.value, false);
      };
      inp.addEventListener('input', typing);
      inp.addEventListener('compositionend', () => typing(null));
      inp.addEventListener('blur', () => { onSet(inp.value, true); });
      inp.addEventListener('keydown', (ev) => {
        if (ev.isComposing) return;
        if (ev.key === 'Enter' || ev.key === 'Escape' || ev.key === 'ArrowDown' || ev.key === 'Tab') { ev.preventDefault(); ev.stopPropagation(); inp.blur(); if (ev.key !== 'Escape') kit.focusOn(act); }
      });
      return inp;
    };
    const change = () => {
      ref.say('');
      act.set({ label: word });
      ref.fam.hidden = true;
      nameIn.count(); backIn.count();
      picks.forEach((b) => b.classList.toggle('k2-on', b.textContent === d.name));
      wear();
    };
    const nameIn = field('name', t('career.make.name'), d.name, 16, (v, end) => {
      const c = checkName(v);
      d.name = end ? c.name || v.trim() : v.trim();
      d.nameEn = '';
      auto();
      backIn.value = d.nameEn;
      if (end) nameIn.value = d.name;
      change();
      if (v.trim() && !c.ok) ref.say(err(c.code), c.soft);
    });
    const backIn = field('back', t('career.make.back'), d.nameEn, 10, (v, end) => {
      d.nameEn = v.toUpperCase().trim();
      if (end) { if (!d.nameEn) auto(); backIn.value = d.nameEn; }
      change();
      const f = end && fault();
      if (f && f.back) ref.say(err(f.code), f.soft, true);
    });

    // 추천 이름: 셋과 [다른 이름]
    const picks = [];
    const put = (x) => { d.name = x.name; d.nameEn = x.nameEn; nameIn.value = d.name; backIn.value = d.nameEn; env.kept = null; inBack = false; change(); cue(kit, 'reveal'); };
    if (pool) {
      const row = el('div', 'cr-picks', mk), g = kit.group(row, { axis: 'x' });
      let names = [];
      const roll = () => {
        names = [];
        for (let i = 0; i < 12 && names.length < 3; i++) { const x = suggestName(d.nation, `${env.seed}.${env.dice = (env.dice || 0) + 1}`); if (x && x.name !== d.name && !names.some((y) => y.name === x.name)) names.push(x); }
        picks.forEach((b, i) => { b.textContent = names[i] ? names[i].name : ''; if (names[i]) rareFont(ui.ctx, names[i].name); });
      };
      for (let i = 0; i < 3; i++) { const b = el('button', 'k2-cell', row); picks.push(b); kit.item(b, { group: g, key: 'pick' + i, press: () => { if (names[i]) put(names[i]); }, sfx: '' }); }
      ref.dice = () => { roll(); put(names[0]); };
      kit.item(el('button', 'k2-cell cr-soft', row, t('career.make.random')), { group: g, key: 'dice', press: () => ref.dice(), sfx: '' });
      roll();
    }

    // 등 번호: 20번까지는 칸에서, 그 뒤는 − + 로
    const nh = el('div', 'cr-fhead cr-nohead', mk);
    el('span', null, nh, t('career.make.no'));
    el('span', null, nh, t('career.make.no.tip'));
    const grid = el('div', 'cr-nogrid', mk), g = kit.group(grid, { axis: 'free' }), cells = [];
    const setNo = (n) => { d.no = n; val.textContent = String(n); cells.forEach((c, i) => c.classList.toggle('k2-on', i + 1 === n)); no.classList.toggle('k2-on', n > cells.length); wear(); cue(kit, 'move'); };
    for (let i = 1; i <= 20; i++) { const c = el('button', 'k2-cell k2-num', grid, String(i)); cells.push(c); kit.item(c, { group: g, key: 'no.' + i, press: () => setNo(i), sfx: '' }); }
    const no = el('div', 'cr-numpick', grid);
    const minus = el('button', 'cr-pm cr-stat-minus', no), val = el('b', 'k2-num cr-numpick-v', no, String(d.no)), plus = el('button', 'cr-pm cr-stat-plus', no);
    const one = (k) => setNo(((d.no - 1 + k + 99) % 99) + 1);
    /** 길게 누르는 동안: 처음 몇 번은 하나씩, 그다음은 10, 20, 30 … 으로 건너뛴다. 끝(1 · 99)에서 멈춘다 */
    const ten = (k) => { const n = k > 0 ? Math.min(99, d.no + 10 - (d.no % 10)) : Math.max(1, d.no - (d.no % 10 || 10)); if (n !== d.no) setNo(n); };
    const hold = { at: 0, way: 0, n: 0, jump: 0 };
    const turn = (k) => {
      const now = performance.now();
      hold.n = k === hold.way && now - hold.at < HOLD_GAP ? hold.n + 1 : 0;
      hold.at = now; hold.way = k;
      if (hold.n < HOLD_ONES) { one(k); return; }
      if (now - hold.jump >= HOLD_TEN) { hold.jump = now; ten(k); }
    };
    const noIt = kit.item(no, { group: g, key: 'no', change: turn });
    for (const [b, k] of [[minus, -1], [plus, 1]]) {
      b.type = 'button'; b.tabIndex = -1;
      b.setAttribute('aria-label', t('career.make.no') + (k > 0 ? ' +1' : ' -1'));
      b.addEventListener('pointerdown', () => { hold.way = 0; });      // 새로 누른 것은 하나부터
      kit._hold(b, () => { if (kit.at !== noIt) kit.focusOn(noIt, true); turn(k); return true; });
    }
    cells.forEach((c, i) => c.classList.toggle('k2-on', i + 1 === d.no));
    no.classList.toggle('k2-on', d.no > cells.length);

    const subs = kit.subs([{ label: t('career.name.family'), key: 'family', press: () => { d.nameEn = familyBack(d.name); backIn.value = d.nameEn; env.kept = null; change(); kit.focusOn(act, true); }, sfx: 'ui_ok' }]);
    ref.fam = subs.items[0].el;
    ref.fam.classList.add('cr-btn-small');
    ref.fam.hidden = true;
    if (env.typed) { env.typed = false; const f = fault(); if (f) show(f); }      // 글자판에서 돌아왔다: 탈이 있으면 바로 알린다
  });
}

/** 시작한 뒤에 이름과 등 번호를 고친다 (만들기의 둘째 걸음을 그대로 쓴다). 동료가 달고 있던 번호도 고를 수 있다: 동료가 비켜 준다. open = 이름도 바꿀 수 있는 때인가 → { name, nameEn, no } | null */
export async function careerName(ui, { state: st, club, open }) {
  const m = st.me;
  const d = { nation: m.nation, name: m.name, nameEn: m.nameEn, no: m.no, role: m.role, foot: m.foot, h: m.h, w: m.w, look: { ...m.look }, pts: zeros() };
  const env = { seed: `${st.seed}.${st.season.n}`, kept: `${m.name}/${m.nameEn}`, dice: 0, o: {} };
  for (;;) {
    const v = await nameStep(ui, d, env, { solo: t('career.me.look.ok'), club, locked: !open });
    if (!v || v.go === 'back') return null;
    if (v.go !== 'keys') return { name: d.name, nameEn: d.nameEn, no: d.no };
    await typeName(ui, d, env, v.field, club);
  }
}

/** 글자판으로 이름을 적는다 (패드 · 터치) */
async function typeName(ui, d, env, field, club = null) {
  const back = field === 'back';
  const text = await keysScreen(ui, { value: back ? d.nameEn : d.name, title: t(back ? 'career.make.back' : 'career.make.name'), note: t(back ? 'career.name.err.backLong' : 'career.make.name.note'), max: back ? 10 : 8, only: back ? 'en' : null, club, no: d.no });
  if (text === null) return;
  if (back) d.nameEn = text; else { d.name = checkName(text).name || text; d.nameEn = backName(d.name) || ''; }
  env.kept = null;
  env.typed = true;
}

// ── 3. 포지션과 주발 ─────────────────────────────────────────────────────────────────

const SPOT = { GK: [[50, 136]], DF: [[50, 106]], MF: [[50, 72]], FW: [[30, 34], [70, 34]] };
/** 운동장 위의 다섯 자리. 고른 자리만 색이 든다 */
function pitchOf(role) {
  const g = svg('svg', { viewBox: '0 0 100 150', class: 'cr-pitch', 'aria-hidden': 'true' });
  svg('path', { d: 'M1 1H99V149H1ZM1 75H99M50 61a14 14 0 1 1-.1 0M26 1V24H74V1M26 149V126H74V149', class: 'cr-pitch-l' }, g);
  for (const r of ROLES) SPOT[r].forEach(([x, y], i) => {
    const on = r === role && !i;
    svg('circle', { cx: x, cy: y, r: on ? 9 : 5, class: on ? 'cr-pitch-on' : 'cr-pitch-d' }, g);
    if (on) { const n = svg('text', { x, y: y + 3, 'text-anchor': 'middle', 'font-size': 8, class: 'cr-pitch-t' }, g); n.textContent = r; }
  });
  return g;
}

function roleStep(ui, d, env) {
  return step(ui, { ...env.o, step: 's3', focus: 'r.' + d.role }, (mk, kit, { s }) => {
    const side = kit.enter(el('div', 'cr-mr cr-pitch-box', s), 'right');
    const list = el('div', 'k2-list k2-list-pick cr-roles', mk);
    const note = foot(s), feet = {};
    const paint = () => { side.replaceChildren(pitchOf(d.role)); note.textContent = t(`career.foot.${d.foot}.d`); };
    const g = kit.group(list, { axis: 'y', follow: true, onPick: (i) => { d.role = roles[i]; paint(); } }), roles = [];
    for (const r of ROLE_ROWS) {
      const shut = CB.create.closed.includes(r), c = el('button', 'k2-line cr-role' + (shut ? ' cr-role-shut' : ''), list);
      el('b', 'k2-num cr-role-id', c, r);
      const x = el('span', 'cr-role-t', c);
      el('b', null, x, t('career.role.' + r));
      el('span', 'k2-sm', x, t(`career.role.${r}.d`));
      c.dataset.label = t('career.role.' + r);
      if (shut) { el('span', 'k2-sm cr-later', c, t('career.later')); c.type = 'button'; c.tabIndex = -1; c.addEventListener('click', () => { if (kit.alive()) kit.refuse(c); }); continue; }      // 지나가는 줄: 글쇠의 자리가 서지 않는다
      roles.push(r);
      // 포지션에서 결정하면 주발로, 주발에서 결정하면 다음 걸음으로: 주발을 모르고 지나치지 않게. 손가락 · 마우스는 고르기만 한다
      kit.item(c, { group: g, key: 'r.' + r, press: (byKey) => { if (byKey) kit.focusOn(feet[d.foot], true); }, sfx: 'ui_ok', tap: false });
    }
    el('h3', 'cr-lg-h cr-foot-h', mk, t('career.make.foot'));
    const row = el('div', 'cr-feet', mk), fg = kit.group(row, { axis: 'x', follow: true, onPick: (i) => { d.foot = FEET[i]; paint(); } });
    for (const f of FEET) feet[f] = kit.item(el('button', 'k2-cell cr-seg-cell', row, t('career.foot.' + f)), { group: fg, key: 'f.' + f, value: { go: 'next' }, tap: false });
    g.mark(roles.indexOf(d.role), true);
    fg.mark(FEET.indexOf(d.foot), true);
    paint();
  });
}

// ── 4. 키와 몸무게 ─────────────────────────────────────────────────────────────────

/** 밀어서 고르는 줄. o = { key, label, unit, min, max, value, onChange(값) } → set(값, 낮은 끝, 높은 끝) */
function slide(kit, group, o) {
  const n = el('div', 'k2-line cr-slide k2-noswipe', group.el);
  el('span', 'k2-lb', n, o.label);
  const minus = el('button', 'cr-pm cr-stat-minus', n), track = el('div', 'cr-slide-track', n), plus = el('button', 'cr-pm cr-stat-plus', n);
  const m = kit.meter(track, 0), knob = el('i', 'cr-slide-knob', track);
  const v = el('b', 'k2-num cr-slide-v', n), num1 = el('span', null, v);
  el('span', 'k2-sm', v, o.unit);
  let val = o.value, lo = o.min, hi = o.max;
  const paint = () => { const k = (val - lo) / Math.max(1, hi - lo); m.set(k); knob.style.left = `${(k * 100).toFixed(2)}%`; num1.textContent = String(val); };
  const put = (x) => { const y = Math.max(lo, Math.min(hi, x)); if (y === val) return false; val = y; paint(); cue(kit, 'tick'); o.onChange(y); return true; };
  const it = kit.item(n, { group, key: o.key, change: (d) => { if (!put(val + d)) kit.refuse(n); } });
  for (const [b, d] of [[minus, -1], [plus, 1]]) { b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', `${o.label} ${d > 0 ? '+1' : '-1'}`); kit._hold(b, () => { if (kit.at !== it) kit.focusOn(it, true); return put(val + d); }); }
  const at = (ev) => { const r = track.getBoundingClientRect(); put(Math.round(lo + Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (hi - lo))); };
  let on = false;
  track.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || !kit.alive()) return; on = true; try { track.setPointerCapture(ev.pointerId); } catch { /* 합성한 누름 */ } at(ev); });
  track.addEventListener('pointermove', (ev) => { if (on) at(ev); });
  for (const k of ['pointerup', 'pointercancel']) track.addEventListener(k, () => { on = false; });
  paint();
  return (x, a, b) => { val = x; lo = a; hi = b; paint(); };
}

function bodyStep(ui, d, env) {
  return step(ui, { ...env.o, step: 's4', focus: 'h' }, (mk, kit, { s }) => {
    const H = CB.create.h, side = kit.enter(el('div', 'cr-mr cr-tall', s), 'right');
    const g = kit.group(el('div', 'k2-list cr-slides', mk), { axis: 'y', follow: true });
    const box = el('div', 'cr-body-lists', mk), note = foot(s);
    let ws = null;
    const paint = () => {
      side.replaceChildren(figure(d.look, kitOf(null), { h: d.h, build: buildOf(d.h, d.w), ruler: true, cls: 'cr-sil' }));
      const sum = attrSources(d).map((x, i) => [ATTRS[i], x.height + x.weight]).filter((x) => x[1]);
      box.textContent = '';
      const col = (cls, title, list) => { if (!list.length) return; const c = el('div', cls, box); el('h3', 'cr-lg-h', c, title); for (const [a, v] of list) pf(c, t('career.attr.' + a), (v > 0 ? '+' : '-') + Math.abs(v)); };
      if (!sum.length) {                                     // 치우치지 않은 몸: 무엇을 바꾸면 무엇이 좋아지는지
        const k = d.role === 'GK' ? 'g' : 'f', Hs = CB.create.height, Ws = CB.create.weight;
        const top = (m) => Object.entries(m).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2);
        for (const [id, m] of [['tall', Hs[Hs.length - 1][k]], ['short', Hs[0][k]], ['heavy', Ws[Ws.length - 1].m], ['light', Ws[0].m]]) col('cr-body-good', t('career.make.tip.' + id), top(m));
      }
      col('cr-body-good', t('career.make.good'), sum.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5));
      col('cr-body-bad', t('career.make.bad'), sum.filter((x) => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 5));
      note.textContent = `${t('career.make.body')}: ${t('career.body.' + bodyId(d.h, d.w))}${sum.length ? '' : '. ' + t('career.make.even')}`;
    };
    slide(kit, g, { key: 'h', label: t('career.make.height'), unit: 'cm', min: H[0], max: H[1], value: d.h, onChange: (h) => { const lean = d.w - weightBase(d.h); d.h = h; const [lo, hi] = weightRange(h); d.w = Math.max(lo, Math.min(hi, Math.round(weightBase(h) + lean))); ws(d.w, lo, hi); paint(); } });
    const [lo, hi] = weightRange(d.h);
    ws = slide(kit, g, { key: 'w', label: t('career.make.weight'), unit: 'kg', min: lo, max: hi, value: d.w, onChange: (w) => { d.w = w; paint(); } });
    paint();
  });
}

// ── 5. 외형 ─────────────────────────────────────────────────────────────────────

function lookStep(ui, d, env) {
  let mix = () => {};
  return step(ui, { ...env.o, step: 's5', focus: 'skin', alt: () => mix() }, (mk, kit, { s }) => {
    const list = kit.list('cr-look-list', { parent: mk });
    el('p', 'cr-make-note', mk, t('career.make.look.note'));
    const draw = bodyOf(ui, kit, s, () => ({ ...d, look: { ...d.look } }), null);
    const again = lookRows(kit, list, d.look, (key) => draw(key === 'face'));      // 얼굴은 가까이에서, 머리와 축구화는 온몸으로 본다
    mix = () => { env.mix = (env.mix || 0) + 1; const x = randomDraft(`${env.seed}.look${env.mix}`).look; for (const k of ['skin', 'face', 'hair', 'hairCol', 'boots']) d.look[k] = x[k]; again(); draw(false); cue(kit, 'reveal'); };
    kit.subs([{ label: t('career.look.mix'), key: 'mix', press: () => mix(), sfx: '' }]);
    draw(false);
  });
}

// ── 6. 포인트 ────────────────────────────────────────────────────────────────────

function pointStep(ui, d, env) {
  let run = () => {};
  return step(ui, { ...env.o, step: 's6', focus: 'a.' + ATTRS[attrOrder()[0]], alt: () => run() }, (mk, kit, { s }) => {
    const src = attrSources(d), start = startAttrs(d), rows = [];
    const side = kit.enter(el('div', 'cr-pts-r', s), 'right');
    const left = el('b', 'k2-num cr-pts-left', side);
    el('span', 'cr-pts-l', side, t('career.make.leftWord'));
    const ovr = fig(side, '', t('career.ovr'), 'cr-pts-ovr');
    el('p', 'k2-sm', side, t('career.make.max'));
    const note = foot(s);
    const explain = (i) => {
      const a = ATTRS[i], x = src[i], name = t('career.attr.' + a);
      const later = isLocked(i) ? '. ' + t('career.attr.soon.note') : CB.soon.includes(a) ? '. ' + t('career.attr.part.note') : '';
      if (!x.base) { note.textContent = `${name} ${x.foot}${d.foot === 'B' || (a === 'footR') === (d.foot === 'R') ? ` (${t('career.make.foot')})` : ''}${later}`; return; }      // 발: 주발에서만 온다
      const parts = [['role', x.role], ['height', x.height], ['weight', x.weight], ['foot', x.foot]].filter((y) => y[1]).map(([k, v]) => `${t('career.make.src.' + k)} ${v > 0 ? '+' : '-'}${Math.abs(v)}`);
      note.textContent = `${name}: ${t('career.make.base', { n: x.base })}${parts.length ? ', ' + parts.join(', ') : ''}${later}`;
    };
    const grid = el('div', 'cr-at-grid', mk), g = kit.group(grid, { axis: 'free', follow: true });
    const paint = () => {
      const now = draftAttrs(d), c = checkPoints(d);
      now.forEach((v, i) => rows[i].set(v, d.pts[i]));
      left.textContent = String(c.left);
      left.classList.toggle('cr-hot', c.left > 0);
      ovr.textContent = String(Math.round(ovrOf(now, d.role)));
      if (subs) subs.items[0].el.classList.toggle('k2-off', c.left === 0);
    };
    let subs = null;
    for (const i of attrOrder()) {
      const a = ATTRS[i];
      rows[i] = attrRow(kit, g, {
        key: 'a.' + a, label: t('career.attr.' + a), value: start[i], max: 70, locked: isLocked(i), tag: CB.soon.includes(a) ? t(isLocked(i) ? 'career.attr.soon' : 'career.look.part') : null, onFocus: () => explain(i),
        step(k) {
          const c = checkPoints(d);
          if (k > 0 ? c.left < 1 || d.pts[i] >= roomFor(start, i) : d.pts[i] < 1) return false;
          d.pts[i] += k;
          paint();
          return true;
        },
      });
    }
    run = () => { d.pts = recommendPoints(d); cue(kit, 'good'); paint(); };
    subs = kit.subs([{ label: t('career.make.auto'), key: 'auto', press: () => run(), sfx: '' }, { label: t('career.make.clear'), key: 'clear', press: () => { d.pts = zeros(); paint(); }, sfx: 'ui_move' }]);
    subs.items[0].el.classList.add('cr-soft');
    paint();
  });
}

// ── 7. 선수 카드 ───────────────────────────────────────────────────────────────────

/** 선수 카드의 속: 종합 · 이름 · 몸 · 능력치. p = { ovr, role, foot, name, nameEn, nation, h, w, attr } → 종합 숫자 요소 */
export function playerCard(ui, parent, p) {
  const c = el('div', 'cr-card', parent), top = el('div', 'cr-card-top', c);
  const ovr = el('b', 'k2-num cr-card-ovr', top, String(p.ovr));
  const nm = el('div', 'cr-card-names', top);
  el('b', 'k2-cut', nm, p.name);
  rareFont(ui.ctx, p.name);
  el('span', null, nm, `${t('career.role.' + p.role)}, ${p.nameEn}`);
  const nation = getNation(p.nation);
  el('span', 'k2-sm', nm, [nation && nation.ko, t('career.foot.' + p.foot), `${p.h}cm ${p.w}kg`].filter(Boolean).join(', '));
  const grid = el('div', 'cr-card-stats', c);
  attrOrder().forEach((i) => pf(grid, t('career.attr.' + ATTRS[i]), p.attr[i], p.attr[i] >= 50 ? 'cr-hi' : ''));
  return ovr;
}

function cardStep(ui, d, env) {
  const attr = draftAttrs(d), rail = env.o.quick ? QUICK : FULL;
  return ui.screen({
    k2: 'dense', name: 'career_create', cls: 'cr-make cr-make-s7', back: { go: 'back' }, focusKey: 'done',
    onNav: (dir, kit) => { if (dir === 'prev') { kit.goBack(); return true; } if (dir === 'next') { cue(kit, 'ok'); kit.close({ go: 'next' }); return true; } return false; },
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, null);
      kit.bar(t('career.make.title'), { note: t('career.make.step', { n: rail.length, all: rail.length }) }).querySelector('.k2-back').classList.add('cr-back');
      const r = el('ol', 'cr-rail', s);
      rail.forEach((k, i) => { const x = el('li', i === rail.length - 1 ? 'cr-rl-on' : 'cr-rl-ok', r); el('b', 'k2-num', x, String(i + 1)); el('span', null, x, t('career.make.' + k)); });
      const mk = kit.enter(el('div', 'cr-mk', s), 'left'), n = Math.round(ovrOf(attr, d.role));
      const ovr = playerCard(ui, mk, { ...d, attr, ovr: 0 });
      shirtSide(kit, s, d);
      const left = checkPoints(d).left;
      foot(s, left ? `${t('career.make.left', { n: left })}. ${t('career.make.left.note')}` : t('career.make.card.note'));
      kit.subs([{ label: t('career.make.edit'), key: 'edit', value: { go: 'edit' } }]);
      kit.act(t('career.make.done'), { key: 'done', value: { go: 'next' }, sfx: 'ui_start', wide: true }).el.classList.add('cr-btn-main');
      const rl = reel(kit);
      rl.at(60, () => { cue(kit, 'reveal'); rl.count(ovr, 0, n, 420, { fmt: (v) => num(Math.round(v)) }); });
    },
  });
}

// ── 8. 첫 팀 ─────────────────────────────────────────────────────────────────────

function clubStep(ui, d, clubs, pick) {
  let now = clubs.some((c) => c.id === pick) ? pick : clubs[0].id;
  const done = () => ({ go: 'next', club: now });
  return ui.screen({
    k2: 'dense', name: 'career_create', cls: 'cr-make cr-clubstep', back: { go: 'back' }, focusKey: 'c.' + now,
    onNav: (dir, kit) => { if (dir !== 'prev') return false; kit.goBack(); return true; },
    build(s, kit) {
      kit.bg('dawn', 'deep');
      kit.bar(t('career.make.club'), { note: LEAGUES[0].ko }).querySelector('.k2-back').classList.add('cr-back');
      const box = el('div', 'cr-clubs', s);
      const sh = shirtSide(kit, s, d, getClub(now));
      const g = kit.group(box, { axis: 'free', follow: true, onPick: (i, it, quiet) => { now = clubs[i].id; const c = getClub(now); tint(s, c); sh.set({ club: c }); if (!quiet) kit.play(sh.el, 'fade'); } });
      for (const x of clubs) {
        const c = getClub(x.id), b = el('button', 'cr-clubcard', box);
        tint(b, c, '--cc', '--con');
        b.appendChild(crest(c, 'cr-clubcard-crest'));
        el('b', 'k2-cut', b, c.city);
        el('b', 'k2-cut', b, c.nick);
        el('span', 'k2-sm', b, t('career.offer.rank', { n: x.rank }));
        b.dataset.label = clubName(c);
        // 손가락은 첫 누름에 그 팀의 옷을 입어 보고, 두 번째 누름이나 결정 판으로 정한다
        let was = false;
        b.addEventListener('pointerdown', () => { was = kit.at === it; });
        const it = kit.item(b, { group: g, key: 'c.' + x.id, press: done, sfx: 'ui_start', tap: false });
        b.addEventListener('click', () => { if (was && kit.alive()) kit.fire(it); });
      }
      foot(s, t('career.make.club.note'));
      kit.act(t('career.make.club.go'), { key: 'go', press: done, sfx: 'ui_start', wide: true }).el.classList.add('cr-btn-main');
    },
  });
}

// ── 흐름 ─────────────────────────────────────────────────────────────────────────

/**
 * 만들기 전체 → { draft, club, quick(빠른 시작으로 골랐다) } | null(그만둠). params = { seed, clubs: [{ id, rank }] (지난 시즌 순위), from: 앞의 답 }
 */
export default async function careerCreate(ui, { seed, clubs = null, from = null }) {
  const env = { seed: String(seed), kept: null, dice: 0, given: false, club: from ? from.club : null, o: {} };
  const list = clubs || clubsOf(LEAGUES[0].id).map((id, i) => ({ id, rank: i + 1 }));
  let d = from ? copy(from.draft) : defaultDraft();
  let at = from ? 8 : 0;                                              // from = 서명에서 물러 나온 초안: 첫 팀부터 다시
  let quick = false;
  let touched = false;
  for (;;) {
    let v;
    env.o = { quick };
    if (at === 0) {
      v = await startScreen(ui, list);
      if (!v) return null;
      if (v.act === 'back') {
        if (touched && !(await ui.confirm({ title: t('career.make.quit'), body: '', yes: t('career.make.quit.yes'), no: t('career.make.quit.no') }))) continue;
        return null;
      }
      touched = true;
      quick = v.act !== 'free';
      if (v.act === 'preset') d = { ...presetDraft(v.id), ...(suggestName('kor', env.seed) || {}) };
      else if (v.act === 'random') d = randomDraft(`${env.seed}.r${env.dice += 1}`);
      at = quick ? 2 : 1;
      continue;
    }
    if (at === 1) v = await nationStep(ui, d, env);
    else if (at === 2) {
      // 직접 만드는 선수도 빈칸 둘로 시작하지 않는다: 추천 이름을 적어 두고 초점은 이름 칸에 둔다 (Enter 를 누르면 통째로 골라져 바로 자기 이름을 적는다)
      const x = d.name || env.asked ? null : suggestName(d.nation, `${env.seed}.first`);       // 처음 한 번만: 지운 이름을 몰래 채우지 않는다
      env.asked = true;
      if (x) { d.name = x.name; d.nameEn = x.nameEn; env.given = true; }
      v = await nameStep(ui, d, env);
      env.given = false;
    }
    else if (at === 3) v = await roleStep(ui, d, env);
    else if (at === 4) v = await bodyStep(ui, d, env);
    else if (at === 5) v = await lookStep(ui, d, env);
    else if (at === 6) v = await pointStep(ui, d, env);
    else if (at === 7) v = await cardStep(ui, d, env);
    else {
      v = await clubStep(ui, d, list, env.club || list[0].id);
      if (v && v.go === 'next') return { draft: copy(d), club: v.club, quick };
    }
    if (v === null || v === undefined) return null;                    // 다른 화면이 끼어들었다 (메뉴 장면이 닫힘)
    if (v.go === 'keys') {
      await typeName(ui, d, env, v.field);
      continue;
    }
    if (v.go === 'edit') { quick = false; at = 1; continue; }
    const seq = quick ? [0, 2, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const i = seq.indexOf(at);
    if (v.go === 'back') { at = seq[i - 1]; continue; }
    if (at === 6 || (quick && at === 2)) {
      const bad = checkDraft(d).errors[0];
      if (bad) { toast(ui, t(bad.step === 2 ? 'career.name.err.' + bad.code : 'career.make.check'), 'bad'); at = bad.step; quick = false; continue; }
    }
    at = seq[i + 1];
  }
}
