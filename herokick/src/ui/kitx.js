// src/ui/kitx.js — 도전 모드 화면의 부품 (docs/CAREER_SPEC.md 14장의 새 부품). 담당 ui.
// 화면의 뼈대는 그대로 ui.screen(spec) 이다. 여기는 그 안에 놓는 것들: 위 띠와 탭, 판, 숫자 세기, 차례로 흐르는 장면, 알림 띠,
// 저장 표시, 막대와 증감, 색 견본, 길이 자, 그리고 새 이동 글쇠(prev · next · alt)를 듣는 줄.
// 색은 css/career.css 가 css/kit.css 의 토큰으로 낸다. 구단 색만 --c1 · --c2 로 넘긴다.

import { el } from './hud.js';
import { t, keyDevice } from './text.js';
import { crest, inkOn } from './career_art.js';

/** 지금 있는 소리로 붙인 신호. 전용 소리(ui_pen · ui_stamp …)가 src/audio/sfx.js 에 들어오면 이 표만 바꾼다 (docs/career/HOOKUP.md F절) */
export const CUES = Object.freeze({
  tick: 'count_tick', total: 'count_zero', level: 'ui_levelup', reveal: 'ui_reveal', pen: 'ui_pen', stamp: 'ui_stamp', paper: 'ui_paper',
  coin: 'ki_bar', good: 'prompt_perfect', bad: 'ui_error', cheer: 'crowd_cheer', start: 'whistle_start', full: 'whistle_full', move: 'ui_move', ok: 'ui_ok', tab: 'ui_switch',
});
export function cue(ui, name) { const n = CUES[name]; if (n && ui.ctx.bus) ui.ctx.bus.emit('ui:sfx', { name: n }); }

/** 움직임 줄이기 */
export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** css/career.css 를 한 번 건다 (sheets.js 의 묶음에 들어가면 이미 걸려 있어 그냥 지나간다) → Promise */
let sheet = null;
export function careerSheet() {
  if (sheet || typeof document === 'undefined') return sheet || Promise.resolve();
  if ([...document.styleSheets].some((x) => x.href && x.href.endsWith('css/career.css'))) { sheet = Promise.resolve(); return sheet; }
  sheet = new Promise((resolve) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.id = 'cr-style';
    l.href = 'css/career.css';
    const timer = setTimeout(resolve, 8000);
    const end = () => { clearTimeout(timer); resolve(); };
    l.onload = end;
    l.onerror = () => { console.warn('[hk:ui] 스타일시트를 받지 못함: css/career.css'); l.remove(); sheet = null; end(); };
    document.head.appendChild(l);
  });
  return sheet;
}

// ── 이동 글쇠 ─────────────────────────────────────────────────────────────────

/** 메뉴 이동을 흉내 낸다: 화면 위의 단추도 키보드 · 패드와 같은 길로 간다 */
export const press = (ui, dir) => { if (ui.ctx.bus) ui.ctx.bus.emit('menu:nav', { dir }); };

/**
 * 이 화면이 떠 있는 동안 메뉴 이동을 함께 듣는다. on = { prev, next, alt, back, ok, any(dir) }.
 * ui._nav 는 prev · next · alt 를 모르므로 그대로 흘려보낸다. 화면이 닫히면 스스로 떼어진다.
 */
export function navKeys(ui, kit, on) {
  const bus = ui.ctx.bus;
  if (!bus) return () => {};
  const off = bus.on('menu:nav', (ev) => {
    if (!kit.root.isConnected) { off(); return; }
    if (!kit.alive()) return;
    const dir = ev && (ev.dir === 'pause' ? 'back' : ev.dir);          // Esc 는 'pause' 로 온다 = 뒤로
    if (on.any && on.any(dir) === true) return;
    if (on[dir]) on[dir]();
  });
  return off;
}

const CAPS = { kb: { prev: 'Q', next: 'E', alt: 'Tab', back: 'Esc' }, pad: { prev: 'LB', next: 'RB', alt: 'Y', back: 'B' } };
/** 이 장치의 글쇠 이름 (터치는 null) */
export function capOf(ui, dir) { const d = keyDevice(ui.ctx); return d === 'touch' ? null : (CAPS[d] || CAPS.kb)[dir] || null; }

/** 화면에 놓는 글쇠 단추: 누르면 그 글쇠와 같다. 이동 차례(위아래좌우)에는 들지 않는다 */
export function soft(ui, parent, dir, label, cls) {
  const b = el('button', 'cr-soft ' + (cls || ''), parent);
  b.type = 'button';
  b.tabIndex = -1;
  const cap = capOf(ui, dir);
  if (cap) el('span', 'ui-cap' + (cap === 'Y' || cap === 'B' ? ' ui-cap-pad' : ''), b, cap);
  el('span', 'cr-soft-label', b, label);
  b.addEventListener('click', () => press(ui, dir));
  return b;
}

/** 아래 안내 띠에 [글쇠, 말] 을 앞에 더한다 (띠는 build 뒤에 붙으므로 한 박자 늦게) */
export function hints(ui, kit, list) {
  queueMicrotask(() => {
    const bar = kit.root.querySelector(':scope > .ui-hint');
    if (!bar) return;
    for (const [dirs, label] of [...list].reverse()) {
      const it = el('span', 'ui-hint-item', null);
      for (const d of [].concat(dirs)) { const c = capOf(ui, d) || d; el('span', 'ui-cap' + (c === 'Y' ? ' ui-cap-pad' : ''), it, c); }
      el('span', 'ui-hint-label', it, label);
      bar.insertBefore(it, bar.firstChild);
    }
  });
}

// ── 뼈대 ─────────────────────────────────────────────────────────────────────

const TABS = [['home', 'career.hub.tab.home'], ['player', 'career.hub.tab.player'], ['league', 'career.hub.tab.league']];

/** 숫자에 세 자리마다 쉼표 */
export const num = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * 위 띠: 뒤로 단추, 문장과 제목, (탭), 오른쪽의 칩. o = { title, sub, club, back(기본 true), tab, chips: [[종류, 글]] }
 * 탭이 있으면 prev · next 가 이웃 탭으로 화면을 닫는다: 값 'tab.home' | 'tab.player' | 'tab.league'. badge = { player: 5 } 는 탭의 귀퉁이에 붙는 수
 */
export function frame(ui, kit, o) {
  const top = el('div', 'cr-top', kit.panel);
  if (o.back !== false) {
    const b = el('button', 'cr-back', top);
    b.type = 'button';
    b.tabIndex = -1;
    b.setAttribute('aria-label', t('nav.back'));
    b.addEventListener('click', () => press(ui, 'back'));
  }
  if (o.club) top.appendChild(crest(o.club, 'cr-top-crest'));
  const head = el('div', 'cr-top-head', top);
  el('div', 'cr-top-title', head, o.title);
  if (o.sub) el('div', 'cr-top-sub', head, o.sub);
  if (o.tab) {
    const box = el('div', 'cr-tabs', top);
    const at = TABS.findIndex((x) => x[0] === o.tab);
    const go = (i) => { const n = TABS[(i + TABS.length) % TABS.length][0]; if (n !== o.tab) { cue(ui, 'tab'); kit.close('tab.' + n); } };
    const cap = (d) => { const c = capOf(ui, d); if (c) el('span', 'ui-cap cr-tab-cap', box, c); };
    cap('prev');
    TABS.forEach(([id, key], i) => {
      const b = el('button', 'cr-tab' + (i === at ? ' cr-tab-on' : ''), box, t(key));
      b.type = 'button';
      b.tabIndex = -1;
      b.addEventListener('click', () => go(i));
      const n = o.badge && o.badge[id];
      if (n) el('span', 'cr-tab-badge', b, String(n));
    });
    cap('next');
    navKeys(ui, kit, { prev: () => go(at - 1), next: () => go(at + 1) });
  }
  const right = el('div', 'cr-chips', top);
  for (const [kind, label] of o.chips || []) chip(right, kind, label);
  return { top, right };
}

/** 작은 꼬리표. kind: lv · coin · ap · warn · … (모양은 CSS) */
export function chip(parent, kind, label) { return el('span', 'cr-chip cr-chip-' + kind, parent, label); }

/** 흰 판 하나. title 이 있으면 파란 머리띠 */
export function plate(parent, cls, title) {
  const p = el('section', 'cr-plate ' + (cls || ''), parent);
  if (title) el('h3', 'cr-plate-head', p, title);
  return p;
}

/** 구단 색을 이 칸에 */
export function paintClub(node, club) {
  if (club) { node.style.setProperty('--c1', club.colors[0]); node.style.setProperty('--c2', club.colors[1]); node.style.setProperty('--ci', inkOn(club.colors[0])); }
  return node;
}
export const clubName = (c) => `${c.city} ${c.nick}`;

// ── 막대 · 증감 ───────────────────────────────────────────────────────────────

/** 가로 막대. v · max, mark = 끝 표시(상한) 자리 */
export function meter(parent, v, max, cls, mark) {
  const m = el('span', 'cr-meter ' + (cls || ''), parent);
  const set = (x, y) => {
    m.style.setProperty('--cr-v', String(Math.max(0, Math.min(1, x / max)).toFixed(4)));
    if (y !== undefined) m.style.setProperty('--cr-w', String(Math.max(0, Math.min(1, y / max)).toFixed(4)));
  };
  set(v);
  if (mark !== undefined && mark < max) { m.classList.add('cr-meter-cap'); m.style.setProperty('--m', String((mark / max).toFixed(4))); }
  m.set = set;
  return m;
}

/** 늘고 준 값: +3 · -1 (0 은 그리지 않는다) */
export function delta(parent, n, cls) { return n ? el('span', 'cr-delta ' + (n > 0 ? 'cr-up' : 'cr-down') + (cls ? ' ' + cls : ''), parent, (n > 0 ? '+' : '-') + Math.abs(n)) : null; }

// ── 시간 ─────────────────────────────────────────────────────────────────────

/** 숫자가 올라간다. 끝내기 함수를 돌려준다 (부르면 바로 끝 값). step 은 값이 바뀔 때마다 */
export function countUp(node, from, to, ms, { fmt = num, step = null, done = null } = {}) {
  let raf = 0, t0 = 0, last = null, over = false;
  const put = (v) => { const s = fmt(v); if (s !== last) { last = s; node.textContent = s; if (step) step(v); } };
  const finish = () => { if (over) return; over = true; if (raf) cancelAnimationFrame(raf); const q = step; step = null; put(to); step = q; if (done) done(); };
  if (ms <= 0 || still() || typeof requestAnimationFrame !== 'function') { finish(); return finish; }
  put(from);
  const run = (now) => {
    if (over) return;
    if (!node.isConnected) { over = true; return; }
    if (!t0) t0 = now;
    const k = Math.min(1, (now - t0) / ms);
    if (k >= 1) { finish(); return; }
    put(from + (to - from) * (1 - (1 - k) * (1 - k)));
    raf = requestAnimationFrame(run);
  };
  raf = requestAnimationFrame(run);
  return finish;
}

/**
 * 차례로 흐르는 장면. beats = [[언제(ms), 할 일(fast)]] — fast 는 건너뛰기로 한꺼번에 부를 때 true.
 * → { skip(): 남은 것을 모두 바로, done: 끝났는가, stop() }. 움직임 줄이기면 처음부터 모두 바로.
 */
export function timeline(kit, beats) {
  let i = 0, timer = 0, t0 = 0;
  const run = (fast) => {
    timer = 0;
    if (!kit.root.isConnected) return;
    if (!t0) t0 = performance.now();
    while (i < beats.length && (fast || performance.now() - t0 >= beats[i][0] - 3)) beats[i++][1](fast);
    if (i < beats.length) timer = setTimeout(() => run(false), Math.max(8, beats[i][0] - (performance.now() - t0)));
  };
  setTimeout(() => run(still()), 0);
  return {
    skip() { if (timer) clearTimeout(timer); run(true); },
    stop() { if (timer) clearTimeout(timer); i = beats.length; },
    get done() { return i >= beats.length; },
    get at() { return t0 ? performance.now() - t0 : 0; },
  };
}

/** 이만큼 지나기 전의 누름은 흘린다 (경기 끝에 연타하던 손이 화면을 넘기지 않게) */
export function gate(ms) { const t0 = performance.now(); return () => performance.now() - t0 >= ms; }

// ── 화면이 바뀌어도 남는 것: 알림 띠와 저장 표시 ───────────────────────────────────────────

function layer(ui) {
  const host = ui.ctx.dom && ui.ctx.dom.screens;
  if (!host) return null;
  let box = host.querySelector(':scope > .cr-layer');
  if (!box) {
    box = el('div', 'cr-layer', host);
    const list = el('div', 'cr-toasts', box);
    list.setAttribute('role', 'status');
    el('div', 'cr-save', box);
  } else if (box.nextElementSibling) host.appendChild(box);           // 늘 맨 위
  return box;
}

const TOAST_MS = 2500;
/** 위에서 내려오는 알림 띠. 누름을 받지 않고 화면을 막지 않는다. 한 번에 셋까지 */
export function toast(ui, text, tone = '') {
  const box = layer(ui);
  if (!box || !text) return;
  const list = box.firstChild;
  while (list.children.length >= 3) list.firstChild.remove();
  const n = el('div', 'cr-toast' + (tone ? ' cr-toast-' + tone : ''), list);
  el('span', 'cr-toast-text', n, text);
  setTimeout(() => n.remove(), TOAST_MS);
}

/** 오른쪽 위의 저장 표시: 저장하는 중 0.8초, 막히면 붉게 남는다 */
export function saveSign(ui, status) {
  const box = layer(ui);
  if (!box) return;
  const n = box.lastChild;
  clearTimeout(n.timer);
  n.className = 'cr-save cr-save-' + status;
  n.textContent = status === 'blocked' ? t('career.save.blocked') : status === 'saving' ? t('career.save.ing') : status === 'saved' ? t('career.save.done') : '';
  if (status === 'saved' || status === 'saving') n.timer = setTimeout(() => { n.className = 'cr-save'; n.textContent = ''; }, 800);
}
/** 도전 모드를 나갈 때 두 가지를 치운다 */
export function clearLayer(ui) { const host = ui.ctx.dom && ui.ctx.dom.screens; const box = host && host.querySelector(':scope > .cr-layer'); if (box) box.remove(); }

/** 감독님의 난이도 조언 한 줄 + 단추. 경기를 한 번 더 뛰거나 난이도를 만지면 사라진다 (season.tip). 없으면 아무것도 만들지 않는다 */
export function tipLine(kit, parent, st, onActivate) {
  const k = st.season && st.season.tip;
  if (!k) return null;
  const box = el('div', 'cr-tip', parent);
  el('span', 'cr-tip-t', box, t('career.note.' + k));
  button(kit, box, t('career.tip.go'), { key: 'tip', cls: 'cr-tip-b', onActivate });
  return box;
}

// ── 고르는 줄 ─────────────────────────────────────────────────────────────────

/** 흰 단추 하나 (ui-btn 과 같은 말씨, 가운데 글). o = { key, main, value, sfx, disabled, onActivate, onFocus, tone, note } */
export function button(kit, parent, label, o = {}) {
  const b = el('button', 'cr-btn' + (o.main ? ' cr-btn-main' : '') + (o.tone ? ' cr-btn-' + o.tone : '') + (o.cls ? ' ' + o.cls : ''), parent);
  b.type = 'button';
  const tx = el('span', 'cr-btn-label', b, label);
  if (o.note) el('span', 'cr-btn-note', b, o.note);
  const at = kit.item(b, o);
  return { node: b, label: tx, at };
}

/**
 * 꾹 누르는 단추 (서명). 누르고 있는 동안 step(0 … 1) 이 차고, 다 차면 done() 이 한 번 온다. 놓으면 빠르게 비워지고, 살짝 누르기만 했으면 tap().
 * 손가락 · 마우스, 키보드의 결정 글쇠, 패드의 A 를 모두 받는다. ready() 가 거짓이면 누름을 흘린다. o = { key, ms, ready, start, step, done, tap }
 */
export function holdButton(ui, kit, node, o) {
  let v = 0, on = false, over = false, pad = false, raf = 0, last = 0, t0 = 0, upAt = -1e9;
  const put = (x) => { v = x; node.style.setProperty('--h', x.toFixed(3)); o.step(x); };
  const frame = (now) => {
    raf = 0;
    if (over || !node.isConnected) return;
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;
    if (on && pad && !padOk()) up();
    put(Math.max(0, Math.min(1, v + (on ? dt : -4 * dt) / o.ms)));
    if (v >= 1) { over = true; node.classList.remove('cr-holding'); o.done(); return; }
    if (on || v > 0) raf = requestAnimationFrame(frame);
  };
  const down = (byPad) => {
    if (on || !o.ready() || over) return;          // ready 를 먼저 묻는다: 다 채운 뒤의 누름은 화면이 받아 다음으로 간다
    on = true; pad = byPad; t0 = last = performance.now();
    node.classList.add('cr-holding');
    o.start();
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const up = () => {
    if (!on) return;
    on = false;
    node.classList.remove('cr-holding');
    if (performance.now() - t0 < 260 && !over) o.tap();
  };
  const keyUp = () => { if (!node.isConnected) window.removeEventListener('keyup', keyUp); else if (!pad) up(); };
  window.addEventListener('keyup', keyUp);
  node.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; try { node.setPointerCapture(ev.pointerId); } catch { /* 합성한 누름 */ } down(false); });
  for (const k of ['pointerup', 'pointercancel']) node.addEventListener(k, () => { upAt = performance.now(); up(); });
  node.addEventListener('contextmenu', (ev) => ev.preventDefault());        // 안드로이드의 길게 누르기 메뉴
  return kit.item(node, { key: o.key, main: true, onActivate: () => { if (performance.now() - upAt > 350) down(!!(ui.ctx.input && ui.ctx.input.lastDevice === 'pad')); return undefined; } });      // 손가락을 뗀 뒤의 click 은 누름이 아니다
}
const padOk = () => typeof navigator !== 'undefined' && !!navigator.getGamepads && [...navigator.getGamepads()].some((p) => p && p.buttons[0] && p.buttons[0].pressed);

/**
 * 좌우로 고르는 견본 줄 (색 · 머리 모양). opts = [{ value, paint(칸), label }] → { set(v) }
 * 견본은 바로 눌러도 된다. 줄 끝에서는 처음으로 돈다.
 */
export function swatches(ui, kit, parent, { key, label, options, value, onChange }) {
  const row = el('div', 'cr-sw', parent);
  const head = el('div', 'cr-sw-head', row);
  el('span', 'cr-sw-label', head, label);
  const name = el('span', 'cr-sw-name', head);
  if (options.length > 9) row.classList.add('cr-sw-two');
  const list = el('div', 'cr-sw-list', row);
  let at = Math.max(0, options.findIndex((o) => o.value === value));
  const cells = options.map((o, i) => {
    const c = el('button', 'cr-sw-cell', list);
    c.type = 'button';
    c.tabIndex = -1;
    c.setAttribute('aria-label', o.label);
    o.paint(c);
    c.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(me); pick(i); });
    return c;
  });
  const paint = () => { cells.forEach((c, i) => c.classList.toggle('cr-sw-on', i === at)); name.textContent = options[at].label; };
  const pick = (i) => { const n = (i + options.length) % options.length; if (n === at) return; at = n; paint(); onChange(options[at].value); cue(ui, 'move'); };
  const me = kit.item(row, { key, change: (dir) => pick(at + dir) });
  paint();
  return { set(v) { const i = options.findIndex((o) => o.value === v); if (i >= 0) { at = i; paint(); } } };
}

/** 길이 자: 좌우로 1씩, 손가락 · 마우스로 끌기. o = { key, label, unit, min, max, value, onChange } → { set(값, 최소, 최대) } */
export function slider(ui, kit, parent, o) {
  const row = el('div', 'cr-slide', parent);
  el('span', 'cr-slide-label', row, o.label);
  const track = el('div', 'cr-slide-track', row);
  el('span', 'cr-slide-knob', track);
  const val = el('span', 'cr-slide-val', row);
  let { min, max, value } = o;
  const paint = () => {
    track.style.setProperty('--v', String(((value - min) / Math.max(1, max - min)).toFixed(4)));
    val.textContent = '';
    el('b', null, val, String(value));
    el('span', 'cr-slide-unit', val, o.unit);
  };
  const put = (v, quiet) => { const n = Math.max(min, Math.min(max, Math.round(v))); if (n === value) return; value = n; paint(); o.onChange(value); if (!quiet) cue(ui, 'move'); };
  const me = kit.item(row, { key: o.key, change: (dir) => put(value + dir) });
  const drag = (ev) => { const r = track.getBoundingClientRect(); put(min + ((ev.clientX - r.left) / Math.max(1, r.width)) * (max - min), true); };
  track.addEventListener('pointerdown', (ev) => { kit.focus(me); track.setPointerCapture(ev.pointerId); drag(ev); });
  track.addEventListener('pointermove', (ev) => { if (ev.buttons) drag(ev); });
  paint();
  return { set(v, lo = min, hi = max) { min = lo; max = hi; value = Math.max(lo, Math.min(hi, v)); paint(); } };
}

/** 여러 칸 가운데 하나를 좌우로 (주발 · 난이도). options = [{ value, label }] */
export function segments(ui, kit, parent, { key, label, options, value, onChange, cls }) {
  const row = el('div', 'cr-seg ' + (cls || ''), parent);
  if (label) el('span', 'cr-seg-label', row, label);
  const list = el('div', 'cr-seg-list', row);
  let at = Math.max(0, options.findIndex((o) => o.value === value));
  const cells = options.map((o, i) => {
    const c = el('button', 'cr-seg-cell', list, o.label);
    c.type = 'button';
    c.tabIndex = -1;
    c.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(me); pick(i); });
    return c;
  });
  const paint = () => cells.forEach((c, i) => c.classList.toggle('cr-seg-on', i === at));
  const pick = (i) => { const n = (i + options.length) % options.length; if (n === at) return; at = n; paint(); onChange(options[at].value); cue(ui, 'move'); };
  const me = kit.item(row, { key, change: (dir) => pick(at + dir) });
  paint();
}

/** 능력치 한 줄: 이름, 막대, 값, (늘리고 줄이는 단추). o = { key, label, value, cap, max, tag, locked(포인트를 줄 수 없다: 단추 자리에 tag), step(dir) → 새 값 | false } → { set(값, 더한 만큼) } */
export function statRow(ui, kit, parent, o) {
  const row = el('div', 'cr-stat' + (o.step ? ' cr-stat-step' : '') + (o.locked ? ' cr-stat-locked' : ''), parent);
  const name = el('span', 'cr-stat-name', row, o.label);
  if (o.tag) el('span', 'cr-tag', o.locked ? row : name, o.tag);
  let me = -1;
  const btn = (dir) => {
    const b = el('button', 'cr-stat-btn cr-stat-' + (dir > 0 ? 'plus' : 'minus'), row);
    b.type = 'button';
    b.tabIndex = -1;
    b.setAttribute('aria-label', o.label + (dir > 0 ? ' +1' : ' -1'));
    b.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(me); turn(dir); });
  };
  const turn = (dir) => { const ok = o.step(dir); cue(ui, ok ? (dir > 0 ? 'tick' : 'move') : 'bad'); if (!ok) { row.classList.remove('cr-nudge'); void row.offsetWidth; row.classList.add('cr-nudge'); } };
  if (o.step && !o.locked) btn(-1);
  const bar = meter(row, o.value, o.max || 99, 'cr-meter-stat', o.cap);
  if (o.step && !o.locked) btn(1);
  const val = el('span', 'cr-stat-val', row, String(o.value));
  const add = el('span', 'cr-stat-add', row);
  if (o.step) me = kit.item(row, { key: o.key, change: turn, onFocus: o.onFocus });
  return {
    row,
    set(v, plus = 0) { bar.set(v - plus, v); val.textContent = String(v); add.textContent = plus ? '+' + plus : ''; row.classList.toggle('cr-stat-more', plus > 0); },
  };
}

export { el };
