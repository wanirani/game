// src/ui/index.js — UI: 화면 관리 · 로딩 · 오류 · 초상 · 알림 띠 · HUD · 컷인 (ARCHITECTURE 12.6 · 13.4 · 20.8절). 담당 ui.
// 화면의 내용은 screens/*.js, 화면 사이의 흐름은 flow.js 가 맡는다. 이 파일은 화면 틀(패널 · 단추 · 고르기 줄 · 카드)과
// 고르기 이동(키보드 · 게임패드는 bus 'menu:nav', 마우스 · 터치는 포인터)을 가진다. 단추 소리는 bus 'ui:sfx' { name } 로 audio 에 맡긴다.
// 컷인 · 격돌 막대 · 타이밍 고리는 cutin.js, 초상은 portrait.js (13.4절), 터치 패드는 touch.js (12.6 · 20.12절).
// 메뉴 뒤의 2D 경기장 그림(backdrop.js)은 한 장을 화면들이 같이 쓴다. 경기 위의 덮개(일시정지 · 조작법)에서는 숨긴다.
// 경기 중의 하프타임 판 · 수련 과제 판은 HUD 의 생명 주기(begin · sync · end)를 따라 #hk-hud 에 붙는다 (아래 MatchHud).

import { t as text } from './text.js';
import { Hud, el } from './hud.js';
import { Cutin } from './cutin.js';
import { portraitEl } from './portrait.js';
import { mountBackdrop, backdropColors } from './backdrop.js';
import { runFlow, afterMatch, screenFn, modeModule } from './flow.js';
import { mountLoading } from './screens/loading.js';
import { mountHalftime } from './screens/halftime.js';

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

/** HUD + 경기 위의 판(하프타임 · 수련 과제). 판은 ui 가 그리고, 생명 주기는 HUD 를 따른다 */
class MatchHud extends Hud {
  async load(info) {
    const ui = this.ui;
    if (!ui.touch) {
      try {
        const { Touch } = await import('./touch.js');
        if (!ui.touch) ui.touch = new Touch(ui.ctx, ui);
      } catch (err) { console.warn('[hk:ui] touch:', err); }
    }
    return super.load(info);
  }
  begin(match) { super.begin(match); this.ui._overlaySync(match); }
  resync(match) { super.resync(match); this.ui._overlaySync(match); }
  sync(match, alpha, frame) { super.sync(match, alpha, frame); this.ui._overlaySync(match); }
  end() { this.ui._overlayEnd(); super.end(); }
}

export class UI {
  constructor(ctx) {
    this.ctx = ctx;
    this.cur = null;                 // 지금 떠 있는 화면 { name, el, items, focus, done, silent, back, overlay }
    this.pending = null;             // 흐름이 막 돌려준 경기 Intent (로딩 화면이 두 팀 · 경기장을 보여 준다)
    this.drill = null;               // 수련 경기의 세션 (screens/practice.js 의 drillSession) — 판을 그린다
    this.hud = new MatchHud(ctx, this);
    this.cutin = new Cutin(ctx, this);
    this.touch = null;               // 터치 패드 (touch.js) — 경기에 들어갈 때 MatchHud.load 가 받는다 (타이틀 예산)
    this.errorEl = null;
    this._load = null;
    this._half = null;
    this._bg = null;
    this._bgCheck = 0;
    this.kx = null;                  // 메뉴 화면의 몸통 · 그림 놓기 (screens/bodies.js) — 타이틀 뒤 첫 화면에서 받는다
    if (ctx.bus) ctx.bus.on('menu:nav', (ev) => this._nav(ev && ev.dir));
    // 마우스가 가만히 있는데 새 화면의 칸이 그 밑에 깔리면 브라우저가 pointerenter 를 낸다 — 그것으로 고르면
    // 키보드로 고른 칸을 빼앗는다(경기 설정에서 Enter 가 "다음" 대신 그 줄을 바꾼다). 마지막 포인터 자리를 기억해 두고
    // 화면이 뜬 뒤 실제로 움직였을 때만 마우스로 고른다.
    this._ptr = null;
    if (typeof document !== 'undefined' && document.addEventListener) {
      const at = (ev) => { if (ev.pointerType === 'mouse') this._ptr = { x: ev.clientX, y: ev.clientY }; };
      document.addEventListener('pointermove', at, true);
      document.addEventListener('pointerdown', at, true);
    }
  }

  /** 이 포인터 사건이 화면이 뜬 뒤의 실제 움직임인가 (가만히 있는 마우스 밑에 칸이 깔린 것이 아닌가) */
  _moved(cur, ev) {
    if (cur.moved) return true;
    const o = cur.ptr0;
    if (!o || Math.abs(ev.clientX - o.x) > 2 || Math.abs(ev.clientY - o.y) > 2) cur.moved = true;
    return cur.moved;
  }

  t(key, vars) { return text(key, vars); }

  // ── 흐름 (flow.js) ──

  async flow(start = 'title') { return this._remember(await runFlow(this, start)); }

  async after(summary, intent) { return this._remember(await afterMatch(this, summary, intent)); }

  _remember(intent) { this.pending = intent && intent.type === 'match' ? intent : null; return intent; }

  /** → Promise<값>. 화면 하나를 띄우고 닫힐 때 값을 준다. 모르는 화면은 첫 화면. 모드 화면은 처음에 받아 온다 */
  async show(screen, params) {
    this._close(null);
    // 메뉴 화면의 몸통과 그림 놓기(screens/bodies.js · kitart.js)는 타이틀까지의 양에 넣지 않는다: 타이틀 뒤 첫 화면에서 받는다
    const [fn, kx] = await Promise.all([screenFn(screen), this.kx || screen === 'title' ? this.kx : import('./screens/bodies.js')]);
    if (kx) this.kx = kx;
    this._close(null);
    return fn(this, params || {});
  }

  hide(screen) {
    if (this.cur && (!screen || this.cur.name === screen)) this._close(null);
  }

  /** 로딩 화면 (screens/loading.js). 메뉴 장면 · 경기 장면이 차례로 불러도 막대는 뒤로 가지 않는다 */
  loading(progress, label) {
    if (progress === null || progress === undefined) {
      if (this._load) { this._load.finish(); this._load = null; }
      this._bgLater();
      return;
    }
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (!host || typeof document === 'undefined') return;
    if (!this._load) {
      this._close(null);
      this._bgShow(true);
      this._load = mountLoading(this, host, { intent: this.pending, label });
    }
    this._load.set(Number(progress) || 0, label);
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
  pauseMenu() { return this.show('pause', { drill: this.drill }); }

  portrait(heroId, size, team, role) { return portraitEl(this.ctx, heroId, size, team, role); }

  banner(textValue, opts = {}) { this.hud.banner(textValue, { color: opts.color, ticks: opts.ticks, rank: opts.rank || 'normal', sub: opts.sub }); }

  /**
   * 경기 장면의 고리 (src/scenes/match.js 가 경기를 만들 때 부른다) → { begin(match), step(match), ended(match), dispose() } | null.
   * 수련(context.mode 'practice')만 고리를 가진다: 과제 진행(practice.js 의 drillTick · freeTick)을 매 sim.step 뒤에 돌린다.
   */
  async matchHook(intent, sim) {
    const mode = intent && intent.context && intent.context.mode;
    if (mode !== 'practice') return null;
    const mod = await modeModule('practice');
    return mod.drillSession(this, intent, sim);
  }

  /** 예 | 아니요 묻기 → Promise<bool>. 기본으로 고르는 것은 "아니요"(실수로 지우지 않게) */
  confirm({ title, body, yes, no, overlay = false }) {
    this._close(null);
    return this.screen({
      name: 'confirm', cls: 'ui-confirm', overlay, title, sub: body, back: false,
      rows: [
        { kind: 'button', label: no || text('common.no'), value: false, main: true, sfx: 'ui_back' },
        { kind: 'button', label: yes || text('common.yes'), value: true, cls: 'ui-btn-danger' },
      ],
    }).then((v) => v === true);
  }

  // ── 경기 위의 판 (MatchHud 가 부른다) ──

  _overlaySync(match) {
    const host = this.ctx.dom && this.ctx.dom.hud;
    if (!host || !match || typeof document === 'undefined') return;
    if (match.phase === 'halftime') {
      if (!this._half) this._half = mountHalftime(this, host, match);
      if (this._half) this._half.update(match);
    } else if (this._half) { this._half.remove(); this._half = null; }
    if (this.drill && this.drill.paint) this.drill.paint(match, host);
  }

  _overlayEnd() {
    if (this._half) { this._half.remove(); this._half = null; }
    if (this.drill && this.drill.unpaint) this.drill.unpaint();
  }

  // ── 메뉴 뒤 그림 ──

  _bgShow(on) {
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (!host || typeof document === 'undefined') return;
    if (on && !this._bg) {
      const box = el('div', 'ui-bg', null);
      host.insertBefore(box, host.firstChild);
      mountBackdrop(box, backdropColors(this.ctx.data));
      this._bg = box;
    }
    if (this._bg) this._bg.classList.toggle('ui-hidden', !on);
  }

  /** 화면이 닫힌 뒤 다음 프레임에도 아무 화면이 없으면 그림을 숨긴다 (화면이 바뀌는 사이에 깜빡이지 않게) */
  _bgLater() {
    if (!this._bg || typeof requestAnimationFrame !== 'function') return;
    const n = ++this._bgCheck;
    requestAnimationFrame(() => {
      if (n !== this._bgCheck) return;
      const keep = (this.cur && !this.cur.overlay) || !!this._load;
      this._bgShow(keep);
    });
  }

  // ── 화면 틀 ──

  /**
   * 화면 하나를 그린다 → Promise<닫힐 때의 값>.
   * spec = { name, cls, step, title, sub, foot, back, silent, overlay, focus, focusKey, build(panel, kit), rows: [{ kind: 'button'|'choice', … }] }
   *   back: 뒤로(Backspace · K · Esc · 게임패드 B)일 때 돌려줄 값. null 이면 뒤로가 없다.
   *   overlay: 경기 위의 덮개(뒤 그림 없이 반투명). silent: 단추 소리 없음 · markReady 없음(일시정지).
   *   build 는 kit.item(el, opts) 로 고를 수 있는 칸(카드 등)을, kit.row(부모, 줄) 로 단추 · 고르기 줄을 원하는 자리에 더한다.
   *   spec.rows 는 그 뒤 패널 아래의 목록에 붙는다. 처음 고를 칸: spec.focus(번호) → spec.focusKey(칸의 key) → main 인 칸.
   */
  screen(spec) {
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (!host || typeof document === 'undefined') return Promise.resolve(spec.back ?? null);
    if (this._load) { this._load.finish(); this._load = null; }
    const root = el('div', 'ui-screen ' + (spec.cls || '') + (spec.overlay ? ' ui-overlay' : ''), host);
    root.dataset.screen = spec.name || '';
    if (spec.title) root.classList.add('ui-titled');     // 패널 위의 파란 제목 띠 (css/ui.css)
    const panel = el('div', 'ui-panel', root);
    if (spec.step) el('div', 'ui-step', panel, spec.step);
    if (spec.title) el('div', 'ui-head', panel, spec.title);
    if (spec.sub) el('div', 'ui-sub', panel, spec.sub);
    const cur = { name: spec.name, el: root, items: [], focus: -1, silent: !!spec.silent, back: spec.back, overlay: !!spec.overlay, done: null, ptr0: this._ptr, moved: false };
    const kit = {
      el, t: text, root, panel,
      item: (node, opts = {}) => this._addItem(cur, node, opts),
      row: (parent, r) => this._row(cur, parent, r),
      close: (value) => { if (this.cur === cur) this._close(value); },
      focus: (i) => { if (this.cur === cur) this._focus(i, true); },
      focused: () => (this.cur === cur ? cur.focus : -1),
      sfx: (name) => { if (this.cur === cur) this._sfx(name); },
      alive: () => this.cur === cur,
    };
    if (spec.build) spec.build(panel, kit);
    if (spec.rows && spec.rows.length) {
      const list = el('div', 'ui-list', panel);
      for (const r of spec.rows) this._row(cur, list, r);
    }
    if (spec.foot) el('div', 'ui-foot', panel, spec.foot);
    // 아래 안내 띠: 패널을 쓰는 화면에만 (타이틀 · 로딩은 패널을 떼어 낸다). 경기 위의 조용한 덮개(일시정지)에는 없다
    if (this.kx && panel.parentNode === root && !spec.silent) this.kx.hint(this, root, cur);
    this._bgShow(!spec.overlay);
    return new Promise((resolve) => {
      cur.done = resolve;
      let first = spec.focus ?? -1;
      if (first < 0 && spec.focusKey !== undefined) first = cur.items.findIndex((it) => it.key === spec.focusKey && !(it.disabled && !it.focusable));
      if (first < 0) first = cur.items.findIndex((it) => it.main && !it.disabled);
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
   * 고를 수 있는 칸 하나. opts = { key, value, main, disabled, focusable, sfx, onFocus(), onActivate() → 닫을 값 | undefined,
   *   change(dir) (좌우로 값을 바꾸는 줄), tapFirst (터치는 첫 누름에 고르기만 하고 두 번째에 정한다) }
   */
  _addItem(cur, node, opts) {
    const i = cur.items.length;
    const item = { el: node, ...opts, lastPointer: 'mouse' };
    cur.items.push(item);
    if (item.disabled) node.classList.add('ui-disabled');
    node.addEventListener('pointerdown', (ev) => { item.lastPointer = ev.pointerType || 'mouse'; });
    const hover = (ev) => { if (ev.pointerType === 'mouse' && this.cur === cur && cur.focus !== i && this._moved(cur, ev)) this._focus(i, true); };
    node.addEventListener('pointerenter', hover);
    node.addEventListener('pointermove', hover);
    node.addEventListener('click', () => {
      if (this.cur !== cur || (item.disabled && !item.focusable)) return;
      const wasFocused = cur.focus === i;
      this._focus(i);
      if (item.change || item.disabled) return;
      if (item.tapFirst && !wasFocused && item.lastPointer !== 'mouse') return;
      this._activate();
    });
    return i;
  }

  _row(cur, list, r) {
    if (r.kind === 'choice') {
      const box = el('div', 'ui-row ui-choice' + (r.cls ? ' ' + r.cls : ''), list);
      el('span', 'ui-row-label', box, r.label);
      const ctl = el('span', 'ui-row-ctl', box);
      const left = el('button', 'ui-arrow', ctl, '<');
      const valueEl = el('span', 'ui-row-value', ctl);
      const right = el('button', 'ui-arrow', ctl, '>');
      left.type = 'button'; right.type = 'button';
      // 고를 것이 하나뿐이면(언어 등) 화살표는 아무 일도 하지 않으니 감춘다 (자리는 남겨 줄을 맞춘다)
      if (r.options.length < 2) box.classList.add('ui-choice-one');
      let index = Math.max(0, r.options.findIndex((o) => o.value === r.value));
      const paint = () => { valueEl.textContent = r.options[index] ? r.options[index].label : ''; };
      paint();
      const change = (dir) => {
        if (r.options.length < 2) return;
        index = (index + dir + r.options.length) % r.options.length;
        paint();
        if (r.onChange) r.onChange(r.options[index].value);
        this._sfx('ui_move');
      };
      const i = this._addItem(cur, box, { key: r.key, change, main: r.main, onFocus: r.onFocus });
      left.addEventListener('click', (ev) => { ev.stopPropagation(); this._focus(i, true); change(-1); });
      right.addEventListener('click', (ev) => { ev.stopPropagation(); this._focus(i, true); change(1); });
      return i;
    }
    const b = el('button', 'ui-btn' + (r.main ? ' ui-btn-main' : '') + (r.cls ? ' ' + r.cls : ''), list, r.label);
    b.type = 'button';
    return this._addItem(cur, b, { key: r.key, value: r.value, main: r.main, sfx: r.sfx, disabled: r.disabled, onActivate: r.onActivate, onFocus: r.onFocus });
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
    this._bgLater();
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
