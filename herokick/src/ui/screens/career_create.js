// src/ui/screens/career_create.js — 선수 만들기: 시작 고르기 → 여섯 걸음 → 선수 카드 → 첫 팀 (docs/CAREER_SPEC.md 3장 · 14장). 담당 ui.
// 걸음마다 화면 하나(ui.screen)다. 넘김 무늬 없이 판만 미끄러져 들어와 한 화면처럼 이어진다. 오른쪽 무대의 선수가 고르는 대로 바뀐다.
// 다음 걸음은 [다음] 단추 또는 next(E · RB), 앞 걸음은 뒤로 또는 prev(Q · LB). 저장은 여기서 하지 않는다: 첫 팀까지 고르면 초안을 돌려준다.

import { t, keyDevice } from '../text.js';
import { el, frame, plate, soft, hints, navKeys, button, chip, slider, swatches, statRow, paintClub, cue, toast, press } from '../kitx.js';
import { bust, face as faceOf, person, kitOf, crest, swatch, shirt, s } from '../career_art.js';
import { keysScreen } from '../career_keys.js';
import { CB } from '../../data/career/career_balance.js';
import { CONTINENTS, NATIONS, getNation, stripesOf } from '../../data/career/nations.js';
import { clubsOf, getClub, LEAGUES } from '../../data/career/leagues.js';
import { defaultDraft, presetIds, presetDraft, suggestName, randomDraft, checkDraft } from '../../career/state.js';
import { ATTRS, ROLES, weightRange, weightBase, bodyId, attrSources, startAttrs, roomFor, attrOrder, isLocked, checkPoints, draftAttrs, recommendPoints, ovrOf, zeros } from '../../career/attrs.js';
import { checkName, checkBackName, backName, familyBack } from '../../career/names.js';

const STEPS = 6;
const HOLD_GAP = 150, HOLD_ONES = 4, HOLD_TEN = 170;      // 등 번호를 길게 누를 때: 이 사이(ms)로 이어지면 누르고 있는 것, 하나씩 가는 횟수, 10씩 가는 빠르기(ms)
const HOLD_WAIT = 380, HOLD_EVERY = 110;                  // + − 단추를 손가락 · 마우스로 누르고 있을 때
const copy = (d) => ({ ...d, look: { ...d.look }, pts: [...d.pts] });

// ── 오른쪽 무대 ──────────────────────────────────────────────────────────────────

function stage(ui, parent, d, club) {
  const box = el('div', 'cr-stage', parent);
  const fig = el('div', 'cr-stage-fig', box);
  const cap = el('div', 'cr-stage-cap', box);
  const no = el('span', 'cr-stage-no', cap);
  const who = el('div', 'cr-stage-who', cap);
  const name = el('div', 'cr-stage-name', who);
  const line = el('div', 'cr-stage-line', who);
  const draw = (x, c = club, near = false) => {
    const me = { ...x, look: { ...x.look } }, prev = fig.classList.contains('cr-stage-near') === near ? fig.firstChild : null;
    fig.classList.toggle('cr-stage-near', near);
    fig.replaceChildren(near ? faceOf(ui, me, c, { prev }) : person(ui, me, c, { prev }));
    if (near) fig.firstChild.setAttribute('preserveAspectRatio', 'xMidYMax meet');
    paintClub(box, c);
    no.textContent = String(x.no);
    name.textContent = x.name || t('career.make.noname');
    line.textContent = `${t('career.role.' + x.role)}, ${x.h}cm ${x.w}kg`;
  };
  draw(d);
  return draw;
}

/** 걸음 하나의 틀. fill({ kit, main, foot, draw, next, note }) → Promise<{ go, d }>. opts.solo = 만들기 밖에서 이 걸음만 쓴다(이름 바꾸기): 걸음 표시가 없고 단추는 solo 의 글이다 */
function step(ui, n, d, title, fill, opts = {}) {
  return ui.screen({
    name: 'career_create', cls: `cr-scr cr-make cr-make-${n} cr-soft-in`, back: { go: 'back' }, focusKey: opts.focus,
    build(panel, kit) {
      frame(ui, kit, { title: opts.solo ? title : t('career.make.title'), sub: opts.solo ? null : title, chips: opts.solo ? [] : [['step', t('career.make.step', { n, all: STEPS })]] });
      if (!opts.solo) { const bar = el('div', 'cr-steps', panel); for (let i = 1; i <= STEPS; i++) el('span', 'cr-steps-i' + (i < n ? ' cr-steps-done' : i === n ? ' cr-steps-on' : ''), bar); }
      const body = el('div', 'cr-make-body', panel);
      const main = plate(body, 'cr-make-main', opts.solo ? null : title);
      const draw = stage(ui, body, d, opts.club);
      const foot = el('div', 'cr-foot', panel);
      const note = el('div', 'cr-foot-note', foot, opts.note || '');
      const go = (extra) => { const v = opts.check ? opts.check() : true; if (v !== true) { cue(ui, 'bad'); return undefined; } return { go: 'next', ...extra }; };
      const next = () => button(kit, foot, opts.solo || t('common.next'), { key: 'next', main: true, onActivate: () => go() });
      fill({ kit, main, foot, draw, next, note });
      navKeys(ui, kit, { next: () => { const v = go(); if (v) { cue(ui, 'ok'); kit.close(v); } }, prev: () => press(ui, 'back'), ...(opts.alt ? { alt: () => opts.alt(kit) } : {}) });
      hints(ui, kit, [...(opts.altLabel ? [['alt', opts.altLabel]] : []), ...(opts.solo ? [] : [[['prev', 'next'], t('career.make.hint.step')]])]);
    },
  });
}

// ── 0. 시작 고르기 ─────────────────────────────────────────────────────────────────

function startScreen(ui, seed) {
  return ui.screen({
    name: 'career_create', cls: 'cr-scr cr-make cr-start', back: { act: 'back' }, focusKey: 'free',
    build(panel, kit) {
      frame(ui, kit, { title: t('career.make.title'), sub: t('career.make.how') });
      const body = el('div', 'cr-start-body', panel);
      const own = el('button', 'cr-start-own', body);
      own.type = 'button';
      const row = el('div', 'cr-start-row', own);
      [0, 1, 2].forEach((i) => {
        const x = randomDraft(`${seed}.${i}`);
        row.appendChild(person(ui, x, null, { ruler: false }));
      });
      for (const v of row.children) v.setAttribute('viewBox', '28 0 152 420');      // 세 사람이 카드의 너비에 모두 들게 옆의 빈자리를 자른다
      const tx = el('div', 'cr-start-text', own);
      el('div', 'cr-start-title', tx, t('career.make.free'));
      el('div', 'cr-start-desc', tx, t('career.make.free.note'));
      kit.item(own, { key: 'free', main: true, value: { act: 'free' } });
      const right = el('div', 'cr-start-quick', body);
      const head = el('div', 'cr-start-head', right);
      el('span', 'cr-start-htitle', head, t('career.make.quick'));
      el('span', 'cr-start-hnote', head, t('career.make.quick.note'));
      const grid = el('div', 'cr-start-grid', right);
      for (const id of presetIds()) {
        const p = presetDraft(id);
        const shut = CB.create.closed.includes(p.role);       // 아직 고를 수 없는 포지션: 자리는 두고 언제 열리는지 적는다
        const c = el('button', 'cr-pre', grid);
        c.type = 'button';
        c.appendChild(faceOf(ui, p, null));
        const info = el('div', 'cr-pre-info', c);
        el('div', 'cr-pre-name', info, t('career.preset.' + id));
        el('div', 'cr-pre-desc', info, t(`career.preset.${id}.d`));
        const top = draftAttrs(p).map((v, i) => [v, ATTRS[i]]).filter((x, i) => !isLocked(i)).sort((a, b) => b[0] - a[0]).slice(0, 2);
        const line = el('div', 'cr-pre-top', info);
        if (shut) el('span', 'cr-later', line, t('career.later'));
        else for (const [v, a] of top) el('span', 'cr-pre-stat', line, `${t('career.attr.' + a)} ${v}`);
        kit.item(c, { key: 'p.' + id, value: { act: 'preset', id }, disabled: shut, sfx: 'ui_start' });
      }
      const foot = el('div', 'cr-foot', panel);
      el('div', 'cr-foot-note', foot, t('career.make.start.note'));
      button(kit, foot, t('career.make.dice'), { key: 'dice', value: { act: 'random' }, sfx: 'ui_start' });
      navKeys(ui, kit, { alt: () => { cue(ui, 'start'); kit.close({ act: 'random' }); } });
      hints(ui, kit, [['alt', t('career.make.dice')]]);
    },
  });
}

// ── 1. 나라 ──────────────────────────────────────────────────────────────────────

/** 나라의 색 줄무늬 (국기 그림이 아니라 색만) → CSS 바탕 */
function stripes(id) {
  const [way, ...c] = stripesOf(id);
  return `linear-gradient(${way === 'v' ? 90 : 180}deg, ${c.map((x, i) => `${x} ${Math.round(i * 100 / c.length)}% ${Math.round((i + 1) * 100 / c.length)}%`).join(', ')})`;
}

function nationStep(ui, d) {
  const now = getNation(d.nation);
  let conf = now ? now.conf : CONTINENTS[0].id;
  return step(ui, 1, d, t('career.make.s1'), ({ kit, main, draw, note }) => {
    note.textContent = t('career.make.nation.note');
    const tabs = el('div', 'cr-conf', main);
    const grid = el('div', 'cr-nations', main);
    const cells = [];
    const btns = CONTINENTS.map((c) => {
      const b = el('button', 'cr-conf-tab', tabs, c.ko);
      b.type = 'button';
      b.tabIndex = -1;
      b.addEventListener('click', () => { cue(ui, 'tab'); show(c.id, true); });
      return b;
    });
    function show(id, jump) {
      conf = id;
      btns.forEach((b, i) => b.classList.toggle('cr-conf-on', CONTINENTS[i].id === id));
      for (const c of cells) c.node.classList.toggle('ui-hidden', c.n.conf !== id);
      const many = cells.filter((c) => c.n.conf === id).length;
      const cols = many > 12 ? 4 : many > 3 ? 3 : 2;           // 나라가 적은 대륙은 칸을 크게
      grid.style.setProperty('--cols', String(cols));
      grid.style.setProperty('--rows', String(Math.ceil(many / cols)));
      if (jump) { const f = cells.find((c) => c.n.conf === id); if (f) kit.focus(f.at); }
    }
    for (const n of NATIONS) {
      const b = el('button', 'cr-nation' + (n.id === d.nation ? ' cr-nation-on' : ''), grid);
      b.type = 'button';
      el('span', 'cr-nation-flag', b).style.setProperty('--f', stripes(n.id));
      el('span', 'cr-nation-name', b, n.ko);
      el('span', 'cr-nation-code', b, n.code);
      const at = kit.item(b, { key: 'n.' + n.id, main: n.id === d.nation, onFocus: () => { if (d.nation !== n.id) { d.nation = n.id; draw(d); } }, onActivate: () => { d.nation = n.id; return { go: 'next' }; } });
      cells.push({ node: b, n, at });
    }
    show(conf, false);
    const turn = (k) => { const i = CONTINENTS.findIndex((c) => c.id === conf); cue(ui, 'tab'); show(CONTINENTS[(i + k + CONTINENTS.length) % CONTINENTS.length].id, true); };
    kit.root.addEventListener('cr-turn', (ev) => turn(ev.detail));
  }, { focus: 'n.' + d.nation, altLabel: t('career.make.hint.conf'), alt: (kit) => kit.root.dispatchEvent(new CustomEvent('cr-turn', { detail: 1 })) });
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
  const word = o.solo || t('common.next');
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
    ref.say(err(f.code), f.soft ? 'soft' : 'bad', f.back);
    ref.fam.node.classList.toggle('ui-hidden', f.code !== 'realBack');
    if (f.soft) { env.kept = sameAs(); ref.next.label.textContent = t('career.name.keep'); }      // 이 한 번으로 이름과 유니폼 이름을 함께 받는다
  };
  const check = () => {
    if (o.locked) return true;
    const f = fault();
    if (!f || (f.soft && env.kept === sameAs())) return true;
    show(f);
    return false;
  };
  return step(ui, 2, d, o.solo ? t('career.me.name') : t('career.make.s2'), ({ kit, main, foot, draw, next, note }) => {
    const idle = o.locked ? t('career.me.name.shut') : t('career.make.name.note');
    note.textContent = idle;
    // 이름의 탈은 그 칸 바로 아래에 붉은 글로 (멀리 있는 안내 줄이 아니라)
    const msg = el('div', 'cr-field-msg ui-hidden', null);
    msg.setAttribute('role', 'alert');
    ref.say = (text, tone, inBack) => {
      msg.classList.toggle('ui-hidden', !text);
      msg.textContent = text || '';
      msg.className = 'cr-field-msg' + (text ? ' cr-msg-' + (tone || 'soft') : ' ui-hidden');
      if (!text) return;
      (inBack ? backIn : nameIn).parentNode.after(msg);
      msg.classList.remove('cr-nudge'); void msg.offsetWidth; msg.classList.add('cr-nudge');
    };
    const typed = () => keyDevice(ui.ctx) === 'kb';
    const field = (key, label, value, max, onSet) => {
      const row = el('div', 'cr-field cr-field-' + key, main);
      el('span', 'cr-field-label', row, label);
      const inp = el('input', 'cr-field-input', row);
      inp.type = 'text'; inp.value = value; inp.maxLength = max; inp.spellcheck = false; inp.autocomplete = 'off'; inp.tabIndex = -1;
      inp.setAttribute('aria-label', label);
      if (o.locked) { row.classList.add('cr-field-shut'); inp.disabled = true; return inp; }
      const cnt = el('span', 'cr-field-count', row);
      inp.count = () => { const v = inp.value.replace(/\s/g, ''); cnt.textContent = `${[...v].length}/${key === 'back' ? 10 : /^[A-Za-z]/.test(v) ? CB.create.name.en : CB.create.name.ko}`; };
      inp.count();
      const open = () => {
        if (typed()) { inp.readOnly = false; inp.focus(); inp.select(); return undefined; }
        return { go: 'keys', field: key };
      };
      const at = kit.item(row, { key, onActivate: open });
      inp.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch') { inp.readOnly = true; ev.preventDefault(); } });
      inp.addEventListener('click', (ev) => { if (typed()) { ev.stopPropagation(); kit.focus(at); } });
      const typing = (ev) => {
        if (key === 'name' && !(ev && ev.isComposing)) { const v = cutName(inp.value); if (v !== inp.value) { inp.value = v; cue(ui, 'bad'); } }      // 모으는 중인 한글은 다 모인 뒤에 자른다
        onSet(inp.value, false);
      };
      inp.addEventListener('input', typing);
      inp.addEventListener('compositionend', () => typing(null));
      inp.addEventListener('blur', () => { onSet(inp.value, true); });
      inp.addEventListener('keydown', (ev) => {
        if (ev.isComposing) return;
        if (ev.key === 'Enter' || ev.key === 'Escape' || ev.key === 'ArrowDown' || ev.key === 'Tab') { ev.preventDefault(); ev.stopPropagation(); inp.blur(); if (ev.key !== 'Escape') kit.focus(ref.next.at); }
      });
      return inp;
    };
    const back = el('div', 'cr-name-shirt', null);
    const wear = () => { back.textContent = ''; back.appendChild(shirt(kitOf(o.club || null), { name: d.nameEn, no: d.no })); };
    const change = () => { ref.say(''); ref.next.label.textContent = word; ref.fam.node.classList.add('ui-hidden'); if (!o.locked) { nameIn.count(); backIn.count(); } draw(d); wear(); };
    const nameIn = field('name', t('career.make.name'), d.name, 16, (v, end) => {
      const c = checkName(v);
      d.name = end ? c.name || v.trim() : v.trim();
      d.nameEn = '';
      auto();
      backIn.value = d.nameEn;
      if (end) nameIn.value = d.name;
      change();
      if (v.trim() && !c.ok) ref.say(err(c.code), c.soft ? 'soft' : 'bad');
    });
    const backIn = field('back', t('career.make.back'), d.nameEn, 10, (v, end) => {
      d.nameEn = v.toUpperCase().trim();
      if (end) { if (!d.nameEn) auto(); backIn.value = d.nameEn; }
      change();
      const f = end && fault();
      if (f && f.back) ref.say(err(f.code), f.soft ? 'soft' : 'bad', true);
    });
    const no = el('div', 'cr-field cr-field-no', main);
    el('span', 'cr-field-label', no, t('career.make.no'));
    const ctl = el('div', 'cr-numpick', no);
    const minus = el('button', 'cr-stat-btn cr-stat-minus', ctl);
    const val = el('b', 'cr-numpick-v', ctl, String(d.no));
    const plus = el('button', 'cr-stat-btn cr-stat-plus', ctl);
    el('span', 'cr-numpick-tip', ctl, t('career.make.no.tip'));
    const put = (n) => { d.no = n; val.textContent = String(n); draw(d); wear(); cue(ui, 'move'); };
    const one = (k) => put(((d.no - 1 + k + 99) % 99) + 1);
    /** 길게 누르는 동안: 처음 몇 번은 하나씩, 그다음은 10, 20, 30 … 으로 건너뛴다. 끝(1 · 99)에서 멈춘다 */
    const ten = (k) => { let n = k > 0 ? Math.min(99, d.no + 10 - (d.no % 10)) : Math.max(1, d.no - (d.no % 10 || 10)); if (n !== d.no) put(n); };
    const hold = { at: 0, way: 0, n: 0, jump: 0 };
    const turn = (k) => {
      const now = performance.now();
      hold.n = k === hold.way && now - hold.at < HOLD_GAP ? hold.n + 1 : 0;
      hold.at = now; hold.way = k;
      if (hold.n < HOLD_ONES) { one(k); return; }
      if (now - hold.jump >= HOLD_TEN) { hold.jump = now; ten(k); }
    };
    const noAt = kit.item(no, { key: 'no', change: turn });
    for (const [b, k] of [[minus, -1], [plus, 1]]) {
      b.type = 'button'; b.tabIndex = -1;
      b.setAttribute('aria-label', t('career.make.no') + (k > 0 ? ' +1' : ' -1'));
      let timer = 0, held = false;
      const stop = () => { clearTimeout(timer); clearInterval(timer); timer = 0; };
      b.addEventListener('pointerdown', () => { stop(); held = false; timer = setTimeout(() => { held = true; kit.focus(noAt); timer = setInterval(() => { if (b.isConnected) turn(k); else stop(); }, HOLD_EVERY); }, HOLD_WAIT); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
      b.addEventListener('click', (ev) => { ev.stopPropagation(); if (held) { held = false; return; } kit.focus(noAt); one(k); });
    }
    main.appendChild(back);
    wear();
    const pool = !!suggestName(d.nation, 0);
    const dice = () => {
      const x = suggestName(d.nation, `${env.seed}.${env.dice = (env.dice || 0) + 1}`);
      if (!x) { ref.say(t('career.make.random.off')); return; }
      d.name = x.name; d.nameEn = x.nameEn;
      nameIn.value = d.name; backIn.value = d.nameEn;
      env.kept = null;
      change();
      cue(ui, 'reveal');
    };
    ref.dice = dice;
    if (pool && !o.locked) soft(ui, foot, 'alt', t('career.make.random'));
    ref.fam = button(kit, foot, t('career.name.family'), { key: 'family', cls: 'cr-btn-small ui-hidden', onActivate: () => { d.nameEn = familyBack(d.name); backIn.value = d.nameEn; env.kept = null; change(); cue(ui, 'ok'); kit.focus(ref.next.at); return undefined; } });
    ref.next = next();
    if (env.typed) { env.typed = false; const f = fault(); if (f) show(f); }      // 글자판에서 돌아왔다: 탈이 있으면 바로 알린다
  }, { focus: o.solo ? (o.locked ? 'no' : 'name') : d.name && !env.given ? 'next' : 'name', check, alt: () => { if (!o.locked) ref.dice(); }, altLabel: !o.locked && suggestName(d.nation, 0) ? t('career.make.random') : null, solo: o.solo, club: o.club });
}

/** 시작한 뒤에 이름과 등 번호를 고친다 (만들기의 둘째 걸음을 그대로 쓴다). 동료가 달고 있던 번호도 고를 수 있다: 동료가 비켜 준다. open = 이름도 바꿀 수 있는 때인가 → { name, nameEn, no } | null */
export async function careerName(ui, { state: st, club, open }) {
  const m = st.me;
  const d = { nation: m.nation, name: m.name, nameEn: m.nameEn, no: m.no, role: m.role, foot: m.foot, h: m.h, w: m.w, look: { ...m.look }, pts: zeros() };
  const env = { seed: `${st.seed}.${st.season.n}`, kept: `${m.name}/${m.nameEn}`, dice: 0 };
  for (;;) {
    const v = await nameStep(ui, d, env, { solo: t('career.me.look.ok'), club, locked: !open });
    if (!v || v.go === 'back') return null;
    if (v.go !== 'keys') return { name: d.name, nameEn: d.nameEn, no: d.no };
    await typeName(ui, d, env, v.field);
  }
}

/** 글자판으로 이름을 적는다 (패드 · 터치) */
async function typeName(ui, d, env, field) {
  const back = field === 'back';
  const text = await keysScreen(ui, { value: back ? d.nameEn : d.name, title: t(back ? 'career.make.back' : 'career.make.name'), max: back ? 10 : 8, only: back ? 'en' : null });
  if (text === null) return;
  if (back) d.nameEn = text; else { d.name = checkName(text).name || text; d.nameEn = backName(d.name) || ''; }
  env.kept = null;
  env.typed = true;
}

// ── 3. 포지션과 주발 ─────────────────────────────────────────────────────────────────

const SPOT = { GK: [50, 134], DF: [50, 104], MF: [50, 70], FW: [50, 32] };
function miniPitch(role) {
  const g = s('svg', { viewBox: '0 0 100 150', class: 'cr-art-pitch', 'aria-hidden': 'true' });
  s('rect', { x: 2, y: 2, width: 96, height: 146, class: 'cr-pitch-g' }, g);
  s('path', { d: 'M2 75H98M50 61a14 14 0 1 1-.1 0M26 2V24H74V2M26 148V126H74V148', class: 'cr-pitch-l' }, g);
  for (const r of ROLES) { const [x, y] = SPOT[r]; if (r === 'FW') { s('circle', { cx: 30, cy: y, r: 7, class: 'cr-pitch-d' + (r === role ? ' cr-pitch-on' : '') }, g); s('circle', { cx: 70, cy: y, r: 7, class: 'cr-pitch-d' }, g); } else s('circle', { cx: x, cy: y, r: 7, class: 'cr-pitch-d' + (r === role ? ' cr-pitch-on' : '') }, g); }
  return g;
}

const FEET = ['L', 'B', 'R'];
function roleStep(ui, d) {
  return step(ui, 3, d, t('career.make.s3'), ({ kit, main, draw, next, note }) => {
    const row = el('div', 'cr-roles', main);
    const cards = {};
    const feet = {};
    const paint = () => { for (const r of ROLES) cards[r].classList.toggle('cr-role-on', r === d.role); for (const f of FEET) feet[f].node.classList.toggle('cr-seg-on', f === d.foot); note.textContent = t(`career.foot.${d.foot}.d`); };
    const tap = (node, at, now) => node.addEventListener('click', (ev) => { ev.stopImmediatePropagation(); if (!now()) cue(ui, 'move'); kit.focus(at()); }, true);      // 손가락 · 마우스는 고르기만 한다. 키보드 · 패드의 결정은 앞으로 간다
    for (const r of ['FW', 'MF', 'DF', 'GK']) {
      const c = el('button', 'cr-role', row);
      c.type = 'button';
      c.appendChild(miniPitch(r));
      el('div', 'cr-role-name', c, t('career.role.' + r));
      el('div', 'cr-role-desc', c, t(`career.role.${r}.d`));
      cards[r] = c;
      if (CB.create.closed.includes(r)) { c.classList.add('cr-role-shut'); el('div', 'cr-later', c, t('career.later')); kit.item(c, { key: 'r.' + r, disabled: true }); continue; }
      tap(c, () => at, () => r === d.role);
      // 포지션에서 결정하면 주발로, 주발에서 결정하면 다음 걸음으로: 주발을 모르고 지나치지 않게
      const at = kit.item(c, { key: 'r.' + r, main: r === d.role, onFocus: () => { d.role = r; paint(); draw(d); }, onActivate: () => { cue(ui, 'ok'); kit.focus(feet[d.foot].at); return undefined; } });
    }
    const seg = el('div', 'cr-seg cr-seg-big', main);
    el('span', 'cr-seg-label', seg, t('career.make.foot'));
    const list = el('div', 'cr-seg-list', seg);
    for (const f of FEET) {
      const b = el('button', 'cr-seg-cell', list, t('career.foot.' + f));
      b.type = 'button';
      tap(b, () => feet[f].at, () => f === d.foot);
      feet[f] = { node: b, at: kit.item(b, { key: 'f.' + f, onFocus: () => { d.foot = f; paint(); }, onActivate: () => ({ go: 'next' }) }) };
    }
    paint();
    next();
  }, { focus: 'r.' + d.role });
}

// ── 4. 키와 몸무게 ─────────────────────────────────────────────────────────────────

function bodyStep(ui, d) {
  return step(ui, 4, d, t('career.make.s4'), ({ kit, main, draw, next, note }) => {
    const H = CB.create.h;
    let ws;
    const pros = el('div', 'cr-body-lists', null);
    const paint = () => {
      const src = attrSources(d);
      const sum = src.map((x, i) => [ATTRS[i], x.height + x.weight]).filter((x) => x[1]);
      pros.textContent = '';
      if (!sum.length) {
        // 치우치지 않은 몸: 무엇을 바꾸면 무엇이 좋아지는지
        const g = d.role === 'GK' ? 'g' : 'f';
        const top = (m) => Object.entries(m).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
        const Hs = CB.create.height, Ws = CB.create.weight;
        for (const [k, m] of [['tall', Hs[Hs.length - 1][g]], ['short', Hs[0][g]], ['heavy', Ws[Ws.length - 1].m], ['light', Ws[0].m]]) {
          const c = el('div', 'cr-body-col cr-body-tip', pros);
          el('div', 'cr-body-title', c, t('career.make.tip.' + k));
          const l = el('div', 'cr-body-tipv', c);
          for (const [a, v] of top(m)) { const n = el('span', 'cr-body-tipi', l, t('career.attr.' + a)); el('b', null, n, '+' + v); }
        }
      }
      const col = (cls, title, list) => {
        if (!list.length) return;
        const c = el('div', 'cr-body-col ' + cls, pros);
        el('div', 'cr-body-title', c, title);
        const l = el('div', 'cr-body-items', c);
        for (const [a, v] of list) { const n = el('span', 'cr-body-item', l); el('span', null, n, t('career.attr.' + a)); el('b', null, n, (v > 0 ? '+' : '-') + Math.abs(v)); }
      };
      col('cr-good', t('career.make.good'), sum.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6));
      col('cr-bad', t('career.make.bad'), sum.filter((x) => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 6));
      note.textContent = `${t('career.make.body')}: ${t('career.body.' + bodyId(d.h, d.w))}${sum.length ? '' : '. ' + t('career.make.even')}`;
      draw(d);
    };
    slider(ui, kit, main, {
      key: 'h', label: t('career.make.height'), unit: 'cm', min: H[0], max: H[1], value: d.h,
      onChange: (h) => { const lean = d.w - weightBase(d.h); d.h = h; const [lo, hi] = weightRange(h); d.w = Math.max(lo, Math.min(hi, Math.round(weightBase(h) + lean))); ws.set(d.w, lo, hi); paint(); },
    });
    const [lo, hi] = weightRange(d.h);
    ws = slider(ui, kit, main, { key: 'w', label: t('career.make.weight'), unit: 'kg', min: lo, max: hi, value: d.w, onChange: (w) => { d.w = w; paint(); } });
    main.appendChild(pros);
    paint();
    next();
  }, { focus: 'h' });
}

// ── 5. 외형 ─────────────────────────────────────────────────────────────────────

export function lookRows(ui, kit, main, look, onChange) {
  const color = (fn) => (i) => (c) => { c.style.setProperty('--c', fn(i)); c.classList.add('cr-sw-color'); };
  const close = (over) => { const b = bust({ ...look, ...over }, kitOf(null), {}); b.setAttribute('viewBox', 'face' in over ? '62 60 76 76' : '44 14 112 124'); return b; };      // 얼굴 견본은 눈 · 코 · 입만 크게
  const face = (over) => (c) => { c.classList.add('cr-sw-face'); c.appendChild(close(over)); };
  const list = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);
  const row = (key, label, options) => swatches(ui, kit, main, { key, label, options, value: look[key], onChange: (v) => { look[key] = v; onChange(key); repaint(key); } });
  const skinC = color(swatch.skin), hairC = color(swatch.hairCol), bootC = color(swatch.boots);
  row('skin', t('career.look.skin'), list(5, 1).map((i) => ({ value: i, label: t('career.look.skin.n', { n: i }), paint: skinC(i) })));
  row('face', t('career.look.face'), list(6).map((i) => ({ value: i, label: t('career.look.face.n', { n: i + 1 }), paint: face({ face: i }) })));
  row('hair', t('career.look.hair'), list(CB.create.look.hair).map((i) => ({ value: i, label: t('career.look.hair.' + i), paint: face({ hair: i }) })));
  row('hairCol', t('career.look.hairCol'), list(8).map((i) => ({ value: i, label: t('career.look.col.' + i), paint: hairC(i) })));
  row('boots', t('career.look.boots'), list(6).map((i) => ({ value: i, label: t('career.look.boots.' + i), paint: bootC(i) })));
  // 견본의 얼굴도 지금 고른 피부 톤 · 머리 색을 따라간다
  function repaint(key) {
    if (key === 'boots') return;
    const rows = main.querySelectorAll('.cr-sw-list');
    [['face', 1], ['hair', 2]].forEach(([k, r]) => {
      if (k === key) return;
      [...rows[r].children].forEach((c, i) => { c.textContent = ''; c.appendChild(close({ [k]: i })); });
    });
  }
}

function lookStep(ui, d) {
  return step(ui, 5, d, t('career.make.s5'), ({ kit, main, draw, next, note }) => {
    note.textContent = t('career.make.look.note');
    lookRows(ui, kit, main, d.look, (key) => draw(d, undefined, key !== 'boots'));      // 얼굴과 머리는 가까이에서, 축구화는 온몸으로 본다
    draw(d, undefined, true);
    next();
  }, { focus: 'skin' });
}

// ── 6. 포인트 ────────────────────────────────────────────────────────────────────

function pointStep(ui, d) {
  const ref = {};
  return step(ui, 6, d, t('career.make.s6'), ({ kit, main, foot, next, note }) => {
    const src = attrSources(d);
    const start = startAttrs(d);
    const head = el('div', 'cr-pts-head', main);
    const left = el('span', 'cr-pts-left', head);
    const ovr = el('span', 'cr-pts-ovr', head);
    el('span', 'cr-pts-note', head, t('career.make.max'));
    const grid = el('div', 'cr-pts', main);
    const rows = [];
    const explain = (i) => {
      const a = ATTRS[i];
      const later = isLocked(i) ? '. ' + t('career.attr.soon.note') : CB.soon.includes(a) ? '. ' + t('career.attr.part.note') : '';
      if (!src[i].base) { note.textContent = `${t('career.attr.' + a)} ${src[i].foot}${d.foot === 'B' || (a === 'footR') === (d.foot === 'R') ? ` (${t('career.make.foot')})` : ''}${later}`; return; }      // 발: 주발에서만 온다
      const parts = [['role', src[i].role], ['height', src[i].height], ['weight', src[i].weight], ['foot', src[i].foot]].filter((x) => x[1]).map(([k, v]) => `${t('career.make.src.' + k)} ${v > 0 ? '+' : '-'}${Math.abs(v)}`);
      note.textContent = `${t('career.attr.' + a)}: ${t('career.make.base', { n: src[i].base })}${parts.length ? ', ' + parts.join(', ') : ''}${later}`;
    };
    const paint = () => {
      const now = draftAttrs(d);
      now.forEach((v, i) => rows[i].set(v, d.pts[i]));
      const c = checkPoints(d);
      left.textContent = '';
      el('span', null, left, t('career.make.leftWord'));
      el('b', c.left ? 'cr-hot' : '', left, String(c.left));
      ovr.textContent = `${t('career.ovr')} ${Math.round(ovrOf(now, d.role))}`;
      ref.auto.classList.toggle('cr-soft-off', c.left === 0);
    };
    attrOrder().forEach((i) => {
      const a = ATTRS[i];
      rows[i] = statRow(ui, kit, grid, {
        key: 'a.' + a, label: t('career.attr.' + a), value: start[i], cap: CB.create.cap, max: 70, locked: isLocked(i), tag: CB.soon.includes(a) ? t('career.attr.soon') : null, onFocus: () => explain(i),
        step(dir) {
          const c = checkPoints(d);
          if (dir > 0 ? c.left < 1 || d.pts[i] >= roomFor(start, i) : d.pts[i] < 1) return false;
          d.pts[i] += dir;
          paint();
          return true;
        },
      });
    });
    ref.auto = soft(ui, foot, 'alt', t('career.make.auto'));
    button(kit, foot, t('career.make.clear'), { key: 'clear', cls: 'cr-btn-small', onActivate: () => { d.pts = zeros(); cue(ui, 'move'); paint(); return undefined; } });
    next();
    ref.run = () => { d.pts = recommendPoints(d); cue(ui, 'coin'); paint(); };
    paint();
  }, { focus: 'a.' + ATTRS[attrOrder()[0]], alt: () => ref.run(), altLabel: t('career.make.auto') });
}

// ── 7. 선수 카드 ───────────────────────────────────────────────────────────────────

/** 선수 카드의 속: 흉상 · 종합 · 이름 · 몸 · 능력치. p = { look, kit, club, ovr, role, foot, name, nameEn, no, nation, h, w, attr, age, soon } */
export function playerCard(ui, parent, p) {
  const c = paintClub(el('div', 'cr-card', parent), p.club);
  const face = el('div', 'cr-card-face', c);
  face.appendChild(faceOf(ui, p, p.club));
  const o = el('div', 'cr-card-ovr', face);
  el('b', null, o, String(p.ovr));
  el('span', null, o, p.role);
  const info = el('div', 'cr-card-info', c);
  const top = el('div', 'cr-card-top', info);
  el('span', 'cr-card-no', top, String(p.no));
  const nm = el('div', 'cr-card-names', top);
  el('div', 'cr-card-name', nm, p.name);
  el('div', 'cr-card-back', nm, p.nameEn);
  const facts = el('div', 'cr-card-facts', info);
  const nation = getNation(p.nation);
  for (const x of [nation && nation.ko, t('career.role.' + p.role), t('career.foot.' + p.foot), `${p.h}cm ${p.w}kg`]) if (x) el('span', null, facts, x);
  if (p.attr) {
    const grid = el('div', 'cr-card-stats', info);
    ATTRS.forEach((a, i) => { const r = el('div', 'cr-card-stat', grid); el('span', null, r, t('career.attr.' + a)); el('b', p.attr[i] >= 50 ? 'cr-hi' : '', r, String(p.attr[i])); });
  }
  return c;
}

function cardStep(ui, d) {
  return ui.screen({
    name: 'career_create', cls: 'cr-scr cr-make cr-cardstep', back: { go: 'back' }, focusKey: 'done',
    build(panel, kit) {
      const attr = draftAttrs(d);
      frame(ui, kit, { title: t('career.make.s7'), sub: t('career.make.card.sub') });
      const body = el('div', 'cr-cardstep-body', panel);
      playerCard(ui, body, { ...d, attr, ovr: Math.round(ovrOf(attr, d.role)), club: null });
      const foot = el('div', 'cr-foot', panel);
      const left = checkPoints(d).left;
      el('div', 'cr-foot-note', foot, left ? `${t('career.make.left', { n: left })}. ${t('career.make.left.note')}` : t('career.make.card.note'));
      button(kit, foot, t('career.make.edit'), { key: 'edit', value: { go: 'edit' } });
      button(kit, foot, t('career.make.done'), { key: 'done', main: true, value: { go: 'next' }, sfx: 'ui_start' });
      setTimeout(() => { if (kit.alive()) cue(ui, 'reveal'); }, 60);
    },
  });
}

// ── 8. 첫 팀 ─────────────────────────────────────────────────────────────────────

function clubStep(ui, d, clubs, pick) {
  return ui.screen({
    name: 'career_create', cls: 'cr-scr cr-make cr-clubstep cr-soft-in', back: { go: 'back' }, focusKey: 'c.' + pick,
    build(panel, kit) {
      frame(ui, kit, { title: t('career.make.club'), sub: LEAGUES[0].ko });
      const body = el('div', 'cr-make-body', panel);
      const main = plate(body, 'cr-make-main cr-clubs');
      let now = pick;
      const draw = stage(ui, body, d, getClub(pick));
      clubs.forEach((c) => {
        const club = getClub(c.id);
        const b = paintClub(el('button', 'cr-clubcard', main), club);
        b.type = 'button';
        b.appendChild(crest(club, 'cr-clubcard-crest'));
        const tx = el('div', 'cr-clubcard-text', b);
        el('div', 'cr-clubcard-city', tx, club.city);
        el('div', 'cr-clubcard-nick', tx, club.nick);
        const ln = el('div', 'cr-clubcard-line', tx);
        chip(ln, 'rank', t('career.offer.rank', { n: c.rank }));
        // 손가락은 첫 누름에 그 팀의 옷을 입어 보고, 두 번째 누름이나 아래의 단추로 정한다 (팀 고르기 카드와 같다)
        kit.item(b, { key: 'c.' + c.id, tapFirst: true, onFocus: () => { now = c.id; draw(d, club); }, onActivate: () => ({ go: 'next', club: c.id }), sfx: 'ui_start' });
      });
      const foot = el('div', 'cr-foot', panel);
      el('div', 'cr-foot-note', foot, t('career.make.club.note'));
      button(kit, foot, t('career.make.club.go'), { key: 'go', main: true, onActivate: () => ({ go: 'next', club: now }), sfx: 'ui_start' });
    },
  });
}

// ── 흐름 ─────────────────────────────────────────────────────────────────────────

/**
 * 만들기 전체 → { draft, club, quick(빠른 시작으로 골랐다) } | null(그만둠). params = { seed, clubs: [{ id, rank }] (지난 시즌 순위), from: 앞의 답 }
 */
export default async function careerCreate(ui, { seed, clubs = null, from = null }) {
  const env = { seed: String(seed), kept: null, dice: 0, given: false, club: from ? from.club : null };
  const list = clubs || clubsOf(LEAGUES[0].id).map((id, i) => ({ id, rank: i + 1 }));
  let d = from ? copy(from.draft) : defaultDraft();
  let at = from ? 8 : 0;                                              // from = 서명에서 물러 나온 초안: 첫 팀부터 다시
  let quick = false;
  let touched = false;
  for (;;) {
    let v;
    if (at === 0) {
      v = await startScreen(ui, env.seed);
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
    if (at === 1) v = await nationStep(ui, d);
    else if (at === 2) {
      // 직접 만드는 선수도 빈칸 둘로 시작하지 않는다: 추천 이름을 적어 두고 초점은 이름 칸에 둔다 (Enter 를 누르면 통째로 골라져 바로 자기 이름을 적는다)
      const x = d.name || env.asked ? null : suggestName(d.nation, `${env.seed}.first`);       // 처음 한 번만: 지운 이름을 몰래 채우지 않는다
      env.asked = true;
      if (x) { d.name = x.name; d.nameEn = x.nameEn; env.given = true; }
      v = await nameStep(ui, d, env);
      env.given = false;
    }
    else if (at === 3) v = await roleStep(ui, d);
    else if (at === 4) v = await bodyStep(ui, d);
    else if (at === 5) v = await lookStep(ui, d);
    else if (at === 6) v = await pointStep(ui, d);
    else if (at === 7) v = await cardStep(ui, d);
    else {
      v = await clubStep(ui, d, list, env.club || list[0].id);
      if (v.go === 'next') return { draft: copy(d), club: v.club, quick };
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
