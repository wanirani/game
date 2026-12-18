// src/ui/index.js — UI: 화면 관리 · 로딩 · 오류 · 초상 · 알림 띠 · HUD · 컷인 (ARCHITECTURE 12.6 · 13.4 · 20.8절). 담당 ui.
// 화면의 내용은 screens/*.js, 화면 사이의 흐름은 flow.js 가 맡는다. 이 파일은 화면 틀(패널 · 단추 · 고르기 줄 · 카드)과
// 고르기 이동(키보드 · 게임패드는 bus 'menu:nav', 마우스 · 터치는 포인터)을 가진다. 단추 소리는 bus 'ui:sfx' { name } 로 audio 에 맡긴다.
// 컷인 · 격돌 막대 · 타이밍 고리는 cutin.js, 초상은 portrait.js (13.4절).
// 터치 패드는 touch.js (12.6 · 20.12절). 메뉴 화면은 마우스 · 터치로 모두 누를 수 있다.

import { t as text } from './text.js';
import { Hud, el } from './hud.js';
import { Cutin } from './cutin.js';
import { portraitEl } from './portrait.js';
import { Touch } from './touch.js';
import { runFlow, afterMatch, SCREENS } from './flow.js';

const MOVE = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * 고르기 이동: 지금 칸의 가운데에서 dir 쪽에 있는 칸 가운데 가장 가까운 것 (어긋남은 세 배로 친다). 없으면 −1.
 * rects = [{ x, y, w, h } | null] (null 은 고를 수 없는 칸)
 */
export function spatialPick(rects, from, dir) {
  const d = MOVE[dir];
  const a = rects[from];
  if (!d || !a) return -1;
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
  let best = -1, score = Infinity;
  for (let i = 0; i < rects.length; i++) {
    const b = rects[i];
    if (i === from || !b) continue;
    const dx = b.x + b.w / 2 - ax, dy = b.y + b.h / 2 - ay;
    const along = dx * d[0] + dy * d[1];
    if (along <= 2) continue;
    const across = Math.abs(dx * d[1] - dy * d[0]);
    const s = along + across * 3;
    if (s < score) { score = s; best = i; }
  }
  return best;
}

export class UI {
  constructor(ctx) {
    this.ctx = ctx;
    this.cur = null;                 // 지금 떠 있는 화면 { name, el, items, focus, done, silent, back }
    this.hud = new Hud(ctx, this);
    this.cutin = new Cutin(ctx, this);
    this.touch = new Touch(ctx, this);
    this.loadingEl = null;
    this.errorEl = null;
    if (ctx.bus) ctx.bus.on('menu:nav', (ev) => this._nav(ev && ev.dir));
  }

  t(key, vars) { return text(key, vars); }

  // ── 흐름 (flow.js) ──

  flow(start = 'title') { return runFlow(this, start); }

  after(summary, intent) { return afterMatch(this, summary, intent); }

  /** → Promise<값>. 화면 하나를 띄우고 닫힐 때 값을 준다. 모르는 화면은 첫 화면 */
  show(screen, params) {
    this._close(null);
    const fn = SCREENS[screen] || SCREENS.title;
    return fn(this, params || {});
  }

  hide(screen) {
    if (this.cur && (!screen || this.cur.name === screen)) this._close(null);
  }

  loading(progress, label) {
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (progress === null || progress === undefined) {
      if (this.loadingEl) { this.loadingEl.remove(); this.loadingEl = null; }
      return;
    }
    if (!host) return;
    if (!this.loadingEl) {
      const L = el('div', 'ui-loading', host);
      this.loadingLabel = el('div', 'ui-loading-label', L);
      this.loadingBar = el('div', 'ui-bar-fill', el('div', 'ui-bar', L));
      this.loadingEl = L;
    }
    this.loadingLabel.textContent = label || text('loading.boot');
    this.loadingBar.style.transform = `scaleX(${Math.max(0, Math.min(1, Number(progress) || 0)).toFixed(3)})`;
  }

  error(message) {
    const host = (this.ctx.dom && this.ctx.dom.system) || (typeof document !== 'undefined' ? document.body : null);
    if (!host) return;
    if (this.errorEl) this.errorEl.remove();
    const box = el('div', 'ui-error', host);
    el('div', 'ui-error-title', box, text('error.title'));
    el('div', 'ui-error-msg', box, String(message ?? ''));
    const b = el('button', 'ui-btn ui-btn-main', box, text('error.reload'));
    b.type = 'button';
    b.addEventListener('click', () => location.reload());
    this.errorEl = box;
  }

  /** → 'resume' | 'restart' | 'quit'. 단추 소리를 내지 않는다 (20.8절) */
  pauseMenu() { return this.show('pause'); }

  portrait(heroId, size, team) { return portraitEl(this.ctx, heroId, size, team); }

  banner(textValue, opts = {}) { this.hud.banner(textValue, { color: opts.color, ticks: opts.ticks, rank: opts.rank || 'normal', sub: opts.sub }); }

  // ── 화면 틀 ──

  /**
   * 화면 하나를 그린다 → Promise<닫힐 때의 값>.
   * spec = { name, cls, title, sub, foot, back, silent, build(body, kit), rows: [{ kind: 'button'|'choice', … }] }
   *   back: 뒤로(Backspace · K · Esc · 게임패드 B)일 때 돌려줄 값. null 이면 뒤로가 없다.
   *   build 는 kit.item(el, opts) 로 고를 수 있는 칸(카드 등)을, kit.row(부모, 줄) 로 단추 · 고르기 줄을 원하는 자리에 더한다.
   *   spec.rows 는 그 뒤 패널 아래의 목록에 붙는다. spec.focus 는 build 가 정해도 된다(처음 고를 칸의 번호).
   */
  screen(spec) {
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (!host || typeof document === 'undefined') return Promise.resolve(spec.back ?? null);
    this.loading(null);
    const root = el('div', 'ui-screen ' + (spec.cls || ''), host);
    const panel = el('div', 'ui-panel', root);
    if (spec.step) el('div', 'ui-step', panel, spec.step);
    el('div', 'ui-head', panel, spec.title || '');
    if (spec.sub) el('div', 'ui-sub', panel, spec.sub);
    const cur = { name: spec.name, el: root, items: [], focus: -1, silent: !!spec.silent, back: spec.back, done: null };
    const kit = {
      el, t: text,
      item: (node, opts = {}) => this._addItem(cur, node, opts),
      row: (parent, r) => this._row(cur, parent, r),
      close: (value) => { if (this.cur === cur) this._close(value); },
      focus: (i) => { if (this.cur === cur) this._focus(i, true); },
      sfx: (name) => { if (this.cur === cur) this._sfx(name); },
    };
    if (spec.build) spec.build(panel, kit);
    if (spec.rows && spec.rows.length) {
      const list = el('div', 'ui-list', panel);
      for (const r of spec.rows) this._row(cur, list, r);
    }
    if (spec.foot) el('div', 'ui-foot', panel, spec.foot);
    return new Promise((resolve) => {
      cur.done = resolve;
      const first = spec.focus ?? cur.items.findIndex((it) => it.main && !it.disabled);
      this.cur = cur;
      this._focus(first >= 0 ? first : cur.items.findIndex((it) => !it.disabled), true);
      if (!spec.silent) this._markReady();
    });
  }

  /** 계약과 다름: 메뉴 화면의 markReady 를 누가 부르는지 계약에 없다(17.5절은 타이틀의 data-hk="ready" 를 잰다).
   *  화면을 그린 ui 가 글꼴을 받고 두 프레임 뒤에 부른다. 일시정지 메뉴(silent)는 부르지 않는다. */
  _markReady() {
    const dbg = this.ctx.debug;
    if (!dbg || typeof dbg.markReady !== 'function' || typeof requestAnimationFrame !== 'function') return;
    const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.ready : Promise.resolve();
    fonts.then(() => requestAnimationFrame(() => requestAnimationFrame(() => dbg.markReady('ui'))));
  }

  /**
   * 고를 수 있는 칸 하나. opts = { value, main, disabled, sfx, onFocus(), onActivate() → 닫을 값 | undefined,
   *   change(dir) (좌우로 값을 바꾸는 줄), tapFirst (터치는 첫 누름에 고르기만 하고 두 번째에 정한다) }
   */
  _addItem(cur, node, opts) {
    const i = cur.items.length;
    const item = { el: node, ...opts, lastPointer: 'mouse' };
    cur.items.push(item);
    if (item.disabled) node.classList.add('ui-disabled');
    node.addEventListener('pointerdown', (ev) => { item.lastPointer = ev.pointerType || 'mouse'; });
    node.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse' && this.cur === cur) this._focus(i, true); });
    node.addEventListener('click', () => {
      if (this.cur !== cur || item.disabled) return;
      const wasFocused = cur.focus === i;
      this._focus(i);
      if (item.change) return;
      if (item.tapFirst && !wasFocused && item.lastPointer !== 'mouse') return;
      this._activate();
    });
    return i;
  }

  _row(cur, list, r) {
    if (r.kind === 'choice') {
      const box = el('div', 'ui-row ui-choice', list);
      el('span', 'ui-row-label', box, r.label);
      const ctl = el('span', 'ui-row-ctl', box);
      const left = el('button', 'ui-arrow', ctl, '<');
      const valueEl = el('span', 'ui-row-value', ctl);
      const right = el('button', 'ui-arrow', ctl, '>');
      left.type = 'button'; right.type = 'button';
      let index = Math.max(0, r.options.findIndex((o) => o.value === r.value));
      const paint = () => { valueEl.textContent = r.options[index] ? r.options[index].label : ''; };
      paint();
      const change = (dir) => {
        index = (index + dir + r.options.length) % r.options.length;
        paint();
        if (r.onChange) r.onChange(r.options[index].value);
        this._sfx('ui_move');
      };
      const i = this._addItem(cur, box, { change, main: r.main, onFocus: r.onFocus });
      left.addEventListener('click', (ev) => { ev.stopPropagation(); this._focus(i, true); change(-1); });
      right.addEventListener('click', (ev) => { ev.stopPropagation(); this._focus(i, true); change(1); });
      return i;
    }
    const b = el('button', 'ui-btn' + (r.main ? ' ui-btn-main' : '') + (r.cls ? ' ' + r.cls : ''), list, r.label);
    b.type = 'button';
    return this._addItem(cur, b, { value: r.value, main: r.main, sfx: r.sfx, disabled: r.disabled, onActivate: r.onActivate, onFocus: r.onFocus });
  }

  _sfx(name) { if (this.cur && !this.cur.silent && this.ctx.bus) this.ctx.bus.emit('ui:sfx', { name }); }

  _focus(i, quiet) {
    const c = this.cur;
    if (!c || i < 0 || i >= c.items.length || i === c.focus) return;
    const prev = c.items[c.focus];
    if (prev) prev.el.classList.remove('ui-focus');
    c.focus = i;
    const it = c.items[i];
    it.el.classList.add('ui-focus');
    if (typeof it.el.scrollIntoView === 'function') it.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (it.onFocus) it.onFocus();
    if (!quiet) this._sfx('ui_move');
  }

  _activate() {
    const c = this.cur;
    if (!c) return;
    const it = c.items[c.focus];
    if (!it || it.disabled) return;
    if (it.change) { it.change(1); return; }
    const v = it.onActivate ? it.onActivate() : it.value;
    if (v === undefined) return;
    this._sfx(it.sfx || 'ui_ok');
    this._close(v);
  }

  _close(value) {
    const c = this.cur;
    if (!c) return;
    this.cur = null;
    c.el.remove();
    if (c.done) c.done(value);
  }

  _move(dir) {
    const c = this.cur;
    const rects = c.items.map((it) => {
      if (it.disabled && !it.focusable) return null;
      const r = it.el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    });
    const next = spatialPick(rects, c.focus, dir);
    if (next >= 0) this._focus(next);
  }

  _nav(dir) {
    const c = this.cur;
    if (!c || !dir) return;
    const it = c.items[c.focus];
    switch (dir) {
      case 'up': case 'down': this._move(dir); break;
      case 'left': case 'right':
        if (it && it.change) it.change(dir === 'left' ? -1 : 1);
        else this._move(dir);
        break;
      case 'ok': this._activate(); break;
      case 'back': case 'pause':
        if (c.back !== null && c.back !== undefined) { this._sfx('ui_back'); this._close(c.back); }
        break;
      default: break;
    }
  }
}
