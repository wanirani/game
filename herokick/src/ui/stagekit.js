// src/ui/stagekit.js — 새 화면의 한 벌: 틀 · 부품 · 고르기 (docs/UI_KIT.md, 모양은 css/k2.css). 담당 ui. 타이틀 뒤에 받는다.
//# allFunctionsCalledOnLoad
//
//   ui.screen({ k2: 'picture' | 'dense', name, back, build(s, kit) { … } }) → Promise<닫힐 때의 값>
//
// 규칙 넷: ① 하얀 것은 "지금 누르면 되는 것" 하나  ② 기울기는 그림을 자르는 선에만  ③ 고른 영웅만 제 색  ④ 상자 · 테두리 · 그러데이션 단추 없음.
// 고르기: 칸(item)은 묶음(group)에 들고, 묶음 안에서 먼저 움직인 뒤 끝에서 옆 묶음으로 간다. 확인(Enter · A)은 고른 칸의 일, 없으면 결정 판(act)의 일이다.
// 키보드 · 패드는 index.js 의 _nav 가, 손가락 · 마우스는 여기의 포인터가 같은 함수(focusOn · fire)를 부른다.

import { t as text, keyDevice } from './text.js';
import { el } from './hud.js';
import { stillMode, calmMode } from './blades.js';
import { rareFont } from './rarefont.js';
import { fz } from '../core/textzoom.js';
import * as P from './menupics.js';

export { el, stillMode, calmMode };
export { SLAB, BIG, MAIN_HEROES, focusOf, nightPath, bigPath, duoPath, grayPath, menuPath, groundPath, fetchPic, hasPic, warmTeams, warmIdle, warmHero, warmMain, teamPics } from './menupics.js';

export const SNAP = 'cubic-bezier(.16,1,.3,1)';
export const TAN = 0.3;                    // 기울기의 탄젠트
const DECODE_MS = 120;                     // 새 화면의 큰 그림을 기다리는 가장 긴 시간
const HOLD_MS = 350, REPEAT_MS = 60;       // 화살표를 누르고 있을 때
const STEADY_MS = 1000;                    // 제 일이 바뀐 결정 판이 다시 눌리기까지 (steady)
const SWIPE = 70;                          // 옆으로 이만큼(u) 밀면 다음 묶음

export const px = (v) => v.toFixed(2) + 'px';
/** 움직임 하나. 움직임 줄이기면 하지 않는다 */
export const anim = (node, frames, opts) => (node && !stillMode() ? node.animate(frames, { fill: 'backwards', easing: SNAP, ...opts }) : null);
const luma = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; };
/** 이 색 위의 글자색 */
export const onColor = (hex) => (/^#[0-9a-f]{6}$/i.test(hex) && luma(hex) > 140 ? '#0b0c10' : '#fff');

/** 화면이 뜰 때의 장치. 손가락뿐인 기기에서 글쇠를 누른 적이 없으면 터치다 (아직 아무것도 만지지 않았을 때의 기본값은 키보드라서) */
const firstDevice = (ui) => { const d = keyDevice(ui.ctx); return d === 'kb' && !ui.keyed && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : d; };

const MOVE = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * 고르기 이동: 지금 칸의 가운데에서 dir 쪽에 있는 칸 가운데 가장 가까운 것 (어긋남은 세 배로 친다). 없으면 −1.
 * rects = [{ x, y, w, h } | null] (null 은 고를 수 없는 칸)
 */
function spatialPick(rects, from, dir) {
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

const NTH = / (\d+세)$/;                    // 임금의 차례: '엘리자베스 1세'
/** 두 줄 이름: 띄어쓴 곳 가운데 긴 줄이 가장 짧아지는 곳에서 한 번만 나눈다. 임금의 차례('1세')는 앞말에서 떼지 않는다 */
export function twoLines(name) {
  const n = String(name || '');
  if (n.length <= 6 || !n.includes(' ') || NTH.test(n)) return [n];
  let best = null;
  for (let i = n.indexOf(' '); i > 0; i = n.indexOf(' ', i + 1)) {
    const w = Math.max(i, n.length - i - 1);
    if (!best || w < best.w) best = { w, l: [n.slice(0, i), n.slice(i + 1)] };
  }
  return best.l;
}
/** 큰 이름을 한두 줄로 쓴다. 임금의 차례는 이름 옆에 작게 → 줄의 수 */
export function nameLines(parent, tag, cls, name) {
  const lines = twoLines(name);
  for (const q of lines) {
    const m = NTH.exec(q), n = el(tag, cls, parent, m ? q.slice(0, m.index) : q);
    if (m) el('small', 'k2-nth', n, ' ' + m[1]);
  }
  return lines.length;
}

const DREAM_SHIELD = [
  ['k2-dm-r', 'M30 0 58 7V36C58 52 46 62 30 68 14 62 2 52 2 36V7Z'], ['k2-dm-k', 'M30 4.4 54 10.4V36C54 49.4 44 58 30 63.6 16 58 6 49.4 6 36V10.4Z'],
  ['k2-dm-f', 'M30 7.6 51 12.8V36C51 47.6 42.4 55.2 30 60.4 17.6 55.2 9 47.6 9 36V12.8Z'], ['k2-dm-h', 'M30 7.6 51 12.8V36C51 47.6 42.4 55.2 30 60.4Z'],
  ['k2-dm-s', 'M30 16.5 34.3 27.1 45.7 27.9 37 35.3 39.7 46.4 30 40.4 20.3 46.4 23 35.3 14.3 27.9 25.7 27.1Z'],
];
/** 나라 팀 · 드림팀의 문장을 넣는다 → 요소. 구단의 문장은 career_art.js 의 crest() */
export function crest(ctx, parent, team, cls = '') {
  const url = P.SLAB[team] && team !== 'dream' ? P.src(ctx, `ui/emblem_${team}.webp`) : '';
  if (url) { const m = el('img', cls, parent); m.alt = ''; m.draggable = false; m.src = url; return m; }
  // 드림팀의 문장: 팀 색의 방패에 다섯 모 별 (다섯 영웅). 색은 clash.js 의 dreamMark 가 준다
  const m = el('span', 'k2-dm ' + cls, parent), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 60 68');
  for (const [c, d] of DREAM_SHIELD) { const x = document.createElementNS(NS, 'path'); x.setAttribute('class', c); x.setAttribute('d', d); svg.appendChild(x); }
  m.appendChild(svg);
  return m;
}

/** 받아야 할 것(스타일시트 말고): 얼굴 자리 표. index.js 의 k2() 가 기다린다 */
export const ready = (ctx) => P.loadFocus(ctx);

/** 화면 하나를 그린다. index.js 의 screen() 이 spec.k2 를 보고 부른다 */
export function mount(ui, spec) {
  const host = ui.ctx.dom && ui.ctx.dom.screens;
  if (!host) return Promise.resolve(spec.back ?? null);
  if (ui._load) { ui._load.finish(); ui._load = null; }
  if (!spec.under && ui.cur) ui._close(null);
  const kit = new Kit(ui, spec, host);
  return kit.open();
}

/** 묻는 창. held = 떠나려던 화면(그 위에 뜬다) · under = 떠 있는 채로 물은 화면. cells = [{ label, value }] (안전한 답을 맨 앞에) → Promise<value> */
export function dialog(ui, { title, body, cells, at = 0, back, overlay = false, held = null, under = null, build = null, name = 'confirm' }) {
  return mount(ui, {
    k2: 'dialog', name, back: back === undefined ? cells[0].value : back, overlay: overlay || !!held || !!under, under, modal: true,
    build(s, kit) {
      if (!held && !under && !overlay) kit.bg('night', 'flat'); else el('div', 'k2-veil', s);
      const from = held || (under && under.el);
      if (from) { const cs = getComputedStyle(from); s.style.setProperty('--c', cs.getPropertyValue('--c').trim()); s.style.setProperty('--on', cs.getPropertyValue('--on').trim()); }
      const box = el('div', 'k2-dlg', s);
      el('b', 'k2-cut', box, title);
      if (body) el('p', null, box, body);
      if (build) build(box, kit);
      if (cells.length > 3) {
        const list = kit.list('k2-dlg-list', { parent: box, go: true });
        cells.forEach((c) => kit.row(list, { label: c.label, value: c.value, key: c.key, sfx: c.sfx }));
        list.choose(at, true);
      } else {
        const row = el('div', 'k2-dlg-row', box);
        const g = kit.group(row, { axis: 'x', follow: true, wrap: true, hover: true });
        cells.forEach((c, i) => kit.item(el('button', 'k2-cell', row, c.label), { group: g, key: c.key || 'c' + i, value: c.value, sfx: c.sfx || (c.value === back || c.value === false ? 'ui_back' : 'ui_ok') }));
        g.choose(at, true);
      }
      if (!stillMode()) { anim(box, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 120 }); }
    },
  });
}

/** 예 | 아니요 (index.js 의 confirm): 방금 닫은 화면이 아직 떠 있으면 그 위에서 묻고, 답에 따라 떠나거나 제자리로 돌아온다 */
export function confirm(ui, { title, body, yes, no, overlay = false }) {
  if (ui.cur) ui._close(null);
  const held = overlay ? null : ui.bl.hold();
  return dialog(ui, {
    title, body, overlay, held, back: false,
    cells: [{ label: no || text('common.no'), value: false, key: 'no' }, { label: yes || text('common.yes'), value: true, key: 'yes' }],
  }).then((v) => { if (held) ui.bl.release(v === true ? 'go' : 'cut'); return v === true; });
}

// ── 묶음: 함께 움직이는 칸들 ───────────────────────────────────────────────────

class Group {
  constructor(kit, node, o) {
    this.kit = kit;
    this.el = node;
    this.axis = o.axis || 'free';          // 'y' 세로 목록 · 'x' 가로 줄 · 'free' 자리를 보고
    this.follow = !!o.follow;              // 고른 칸이 하얗다(k2-on): 다른 묶음으로 가도 남는다
    this.wrap = !!o.wrap;                  // 끝에서 처음으로
    this.go = !!o.go;                      // 누르면 바로 들어가는 줄 (일시정지 · 메뉴)
    this.hover = !!o.hover || this.go;     // 마우스가 올라오면 고른다
    this.sfx = o.sfx || 'ui_move';
    this.onPick = o.onPick || null;        // (번호, 칸, 조용히)
    this.scroll = !!o.scroll;
    this.items = [];
    this.at = -1;
  }

  /** 넘쳐서 굴러가는 목록인가: 그때는 누름이 아니라 뗌(click)에 고른다 */
  get long() { return this.scroll && this.el.scrollHeight > this.el.clientHeight + 2; }

  /** k 번째 칸을 고른다. quiet = 소리 · 움직임 없이 (처음 그릴 때). 글쇠의 자리가 다른 묶음(탭 · 곁 단추)에 있으면 표시만 옮긴다 */
  choose(k, quiet = false) {
    const it = this.items[k];
    if (!it) return;
    const f = this.kit.at;
    if (!f || f.g === this) this.kit.focusOn(it, quiet);
    else this.mark(k, quiet);
  }

  /** 고른 표시만 옮긴다 */
  mark(k, quiet) {
    if (k === this.at) return;
    this.at = k;
    if (this.follow) this.items.forEach((x, i) => x.el.classList.toggle('k2-on', i === k));
    if (this.long) this.items[k].el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (this.onPick) this.onPick(k, this.items[k], !!quiet);
  }

  /** 칸을 모두 지운다 (탭을 바꿔 새 줄을 놓을 때) */
  clear() {
    this.kit.forget(this.items);
    this.items = [];
    this.at = -1;
    this.el.textContent = '';
    this.el.scrollTop = 0;
  }
}

// ── 화면 하나 ─────────────────────────────────────────────────────────────────

export class Kit {
  constructor(ui, spec, host) {
    this.ui = ui;
    this.ctx = ui.ctx;
    this.spec = spec;
    this.host = host;
    this.live = true;
    this.el = el;
    this.t = text;
    const root = this.root = el('section', `ui-screen k2 k2-${spec.k2}${spec.cls ? ' ' + spec.cls : ''}${spec.overlay ? ' k2-over' : ''}`, null);
    root.dataset.screen = spec.name || '';
    root.dataset.dev = firstDevice(ui);
    this.c = {
      name: spec.name, el: root, items: [], focus: -1, silent: !!spec.silent, back: spec.back, overlay: !!spec.overlay, done: null, ptr0: ui._ptr, moved: false,
      k2: this, act: false, under: spec.under || null, nav: (dir) => this.nav(dir), leave: (v) => this._leave(v),
    };
    this.at = null;                        // 지금 고른 칸
    this.main = null;                      // 결정 판
    this.tabGroup = null;
    this.foot = null;                      // 아래의 곁 단추 묶음
    this._ins = [];                        // 들머리 움직임 [요소, 갈래, 차례]
    this._waits = [];                      // 기다릴 그림
    this._lays = [];
    this._offs = [];
  }

  /** 화면 폭 · 높이(px) · 1u 의 px · 폰인가 */
  measure() {
    const r = this.root;
    this.W = r.clientWidth || innerWidth;
    this.H = r.clientHeight || innerHeight;
    this.phone = this.H <= 480;
    this.U = this.phone ? Math.min(this.H / 440, this.W / 960) : Math.min(this.W / 1000, this.H / 609);
  }

  open() {
    const { ui, spec, root, c } = this;
    ui.bl.place(root, this.host);
    this.measure();
    const onSize = () => { if (!this.live) return; this.measure(); for (const f of this._lays) f(); };
    window.addEventListener('resize', onSize);
    this._offs.push(() => window.removeEventListener('resize', onSize));
    let pressed = false;                              // 이 화면에서 시작한 누름인가
    root.addEventListener('pointerdown', (ev) => { pressed = true; root.dataset.dev = ev.pointerType === 'mouse' ? 'kb' : 'touch'; }, true);
    root.addEventListener('contextmenu', (ev) => ev.preventDefault());
    // 앞 화면에서 누른 채 넘어와 여기서 뗀 것, 두 번 두드린 것의 뒤엣것은 이 화면의 누름이 아니다. detail 0 = 글쇠나 코드가 만든 누름
    root.addEventListener('click', (ev) => {
      const own = pressed;
      pressed = false;
      if (ev.detail && (!own || (ui.bl && ui.bl.echo(ev)))) { ev.stopPropagation(); ev.preventDefault(); }
    }, true);
    if (spec.tint) this.tint(spec.tint);
    if (!spec.under) ui.cur = null;
    spec.build(root, this);
    ui.cur = c;
    if (!this.at) {
      const by = spec.focusKey !== undefined ? c.items.find((x) => x.key === spec.focusKey && !x.hidden) : null;
      const first = by || c.items[spec.focus ?? -1] || this._first();
      if (first) this.focusOn(first, true);
    }
    const done = new Promise((resolve) => { c.done = resolve; });
    const show = (how) => {
      if (how !== 'cut') this._enter();
      if (spec.shown) spec.shown(how, this);
      if (!spec.silent) ui._markReady();
    };
    if (spec.overlay) show('over');
    else {
      const pics = Promise.race([Promise.all(this._waits), new Promise((r) => setTimeout(r, DECODE_MS))]);
      ui.bl.arrive(root, pics, show);
    }
    return done;
  }

  // ── 닫기 ──

  /** 닫는다. how: 'go' 앞으로(기본) · 'back' 뒤로 · 'cut' 제자리에서 갈아 끼움 */
  close(value, how = 'go') {
    if (!this.live || this.ui.cur !== this.c) return;
    this.c.how = how;
    this.ui._close(value);
  }

  _leave(value) {
    const { c, ui, root } = this;
    this.live = false;
    root.classList.add('k2-gone');
    for (const f of this._offs.splice(0)) f();
    const over = c.overlay;
    if (over) {
      root.remove();
      if (c.under) { ui.cur = c.under; if (c.how === undefined) ui._close(null); }      // 밖에서 닫았다(장면이 바뀜): 밑의 화면도 함께
      return;
    }
    root.classList.remove('ui-screen');        // 떠나는 화면은 더는 "떠 있는 화면"이 아니다 (시험이 이름으로 찾는다)
    delete root.dataset.screen;
    const how = c.how || 'cut';
    const hit = how === 'go' && this.spec.strike ? this.spec.strike(value) : null;
    ui.bl.leave(root, hit ? { how: 'strike', ...hit } : { how });
    if (how === 'go' && !c.silent) this._bus(hit ? 'cutin_in' : 'ui_blade', hit ? { beat: 0.1 } : null);
  }

  /** 처음 보이기 전에 기다린다 (0.12초까지만) */
  waitFor(p) { this._waits.push(Promise.resolve(p).catch(() => {})); return p; }
  /** 닫힐 때 부른다 */
  onClose(fn) { this._offs.push(fn); }
  /** ms 뒤에 부른다. 그 전에 닫히면 부르지 않는다 → 취소하는 함수 */
  after(ms, fn) { const id = setTimeout(() => { if (this.live) fn(); }, ms); const off = () => clearTimeout(id); this._offs.push(off); return off; }
  /** 창 크기가 바뀔 때 (그리고 지금 한 번) 부른다 */
  onLay(fn) { this._lays.push(fn); fn(); }
  alive() { return this.live && this.ui.cur === this.c; }

  _bus(name, more) { if (this.ctx.bus) this.ctx.bus.emit('ui:sfx', { name, ...more }); }
  sfx(name, more) { if (this.live && name && !this.c.silent) this._bus(name, more); }

  // ── 고르기 ──

  /** 칸들의 묶음. axis 'y' · 'x' · 'free', follow · wrap · go · hover · sfx · scroll · onPick(번호, 칸, 조용히) */
  group(node, opts = {}) { return new Group(this, node, opts); }

  /**
   * 고를 수 있는 칸. opts = { group, key, value | press() → 닫을 값 | undefined(머문다) | false(거절), how, sfx, main, disabled, change(dir, wrap), onFocus(조용히), tap: false(눌러도 고르기만), manual: true(포인터는 화면이 받는다),
   *   steady: true(결정 판이 누른 자리에서 다른 일의 단추로 바뀌면, 다른 것을 고르기 전에는 1초 동안 다시 받지 않는다. 그동안 또 누르면 그때부터 다시 1초, 모두 2초까지: 두 번 두드린 손가락이 바뀐 일까지 하지 않게) }
   */
  item(node, opts = {}) {
    const it = { el: node, g: opts.group || null, ...opts };
    if (node.tagName === 'BUTTON') node.type = 'button';
    this.c.items.push(it);
    if (it.g) it.g.items.push(it);
    if (it.disabled) node.classList.add('k2-off');
    const g = it.g;
    if (it.manual) return it;              // 화면이 스스로 포인터를 받는다 (메인 메뉴의 누르고 끌기)
    const acts = () => it.press || it.value !== undefined;
    node.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || !this.alive()) return; it.down = performance.now(); if (this.main && this.main !== it) this.main.hush = 0; if (g && g.follow && !g.long) this.focusOn(it); });
    const hover = (ev) => { if (ev.pointerType === 'mouse' && this.alive() && this.at !== it && (g ? g.hover : it.hover) && this.ui._moved(this.c, ev)) this.focusOn(it, true); };
    node.addEventListener('pointerenter', hover);
    node.addEventListener('pointermove', hover);
    node.addEventListener('click', () => {
      if (!this.alive()) return;
      if (it.disabled) { this.focusOn(it, true); this.refuse(it.el); return; }
      if (this.at !== it) this.focusOn(it, acts() && it.tap !== false);
      if (acts() && it.tap !== false) this.fire(it);
    });
    return it;
  }

  /** 칸을 잊는다 (요소를 지우기 전에) */
  forget(list) {
    const dead = new Set(list);
    this.c.items = this.c.items.filter((x) => !dead.has(x));
    if (dead.has(this.at)) this.at = null;
    this.c.focus = this.at ? this.c.items.indexOf(this.at) : -1;
  }

  /** 칸을 고른다 */
  focusOn(it, quiet = false) {
    if (!it || (this.at === it && (!it.g || it.g.at >= 0))) return;
    const old = this.at;
    if (old) old.el.classList.remove('k2-focus');
    this.at = it;
    this.c.focus = this.c.items.indexOf(it);
    it.el.classList.add('k2-focus');
    const g = it.g;
    if (g) g.mark(g.items.indexOf(it), quiet);
    if (it.onFocus) it.onFocus(!!quiet);
    if (!quiet) this.sfx(g ? g.sfx : 'ui_move');
  }

  focusKey(key, quiet = true) { const it = this.c.items.find((x) => x.key === key); if (it) this.focusOn(it, quiet); return !!it; }
  /** index.js 의 옛 이름들: 번호로 고르기 · 지금 번호 */
  focus(i) { this.focusOn(this.c.items[i], true); }
  focused() { return this.c.focus; }

  /** 칸의 일을 한다 */
  fire(it, byKey = false) {
    if (it.disabled) { this.refuse(it.el); return; }
    if (this.main && this.main !== it) this.main.hush = 0;                      // 다른 칸의 일을 했으면 결정 판은 새 일을 바로 받는다 (손가락 · 글쇠 · 코드가 모두 이 길로 온다)
    const now = performance.now();
    if (it.hush > now) { it.hush = Math.min(now + STEADY_MS, it.rest); return; }      // 쉬는 동안의 누름은 쉼을 늘린다: 천천히 세 번 두드린 손가락. 알고 누르는 사람이 갇히지 않게 두 배까지만
    const word = it.el.dataset.label, v = it.press ? it.press(byKey) : it.value;
    if (it.steady && it.el.dataset.label !== word) { it.hush = performance.now() + STEADY_MS; it.rest = it.hush + STEADY_MS; }
    if (v === false && it.press) { this.refuse(it.el); return; }
    if (byKey) this.flash(it.el);
    if (v === undefined) { if (it.sfx) this.sfx(it.sfx); return; }
    this.sfx(it.sfx || 'ui_ok');
    this.close(v, it.how || 'go');
  }

  /** 누름 표시 (글쇠 · 패드): 잠깐 --c 로 찬다 */
  flash(node) { node.classList.add('k2-down'); setTimeout(() => node.classList.remove('k2-down'), 90); }

  /** 거절: 두 번 흔들리고 낮은 소리 */
  refuse(node) {
    const u = 4 * this.U;
    if (node) anim(node, [0, -u, u, -u, u, 0].map((x) => ({ translate: px(x) })), { duration: 90, easing: 'linear' });
    this.sfx('ui_error');
  }

  /** 처음 설 칸: 목록 · 띠의 첫 칸 → 결정 판 → 아무 칸 (이름표와 곁 단추는 뒤로 미룬다) */
  _first() {
    const all = this.c.items.filter((x) => this._box(x));
    return all.find((x) => x.g && x.g !== this.foot && x.g !== this.tabGroup) || this.main || all[0] || null;
  }

  /** 글쇠 · 패드의 한 걸음 (index.js 의 _nav) */
  nav(dir) {
    if (!this.live) return;
    this.root.dataset.dev = keyDevice(this.ctx) === 'touch' ? 'kb' : keyDevice(this.ctx);
    this.ui.keyed = true;
    if (dir !== 'ok' && this.main) this.main.hush = 0;
    if (this.spec.onNav && this.spec.onNav(dir, this) === true) return;
    const it = this.at;
    switch (dir) {
      case 'back': case 'pause': this.goBack(); break;
      case 'ok':
        if (it && (it.press || it.value !== undefined || it.disabled)) this.fire(it, true);
        else if (this.main) this.fire(this.main, true);
        else if (it && it.change) it.change(1, true);
        break;
      case 'prev': case 'next': if (this.tabGroup) this.tabGroup.step(dir === 'prev' ? -1 : 1); break;
      case 'alt': if (this.spec.onAlt) this.spec.onAlt(this); break;
      case 'left': case 'right':
        if (it && it.change && !it.disabled) { it.change(dir === 'left' ? -1 : 1, false); break; }
        this._move(dir);
        break;
      default: this._move(dir);
    }
  }

  /** 뒤로. spec.onBack() 이 undefined 를 주면 머문다(안에서 한 걸음 물러났다), 없으면 spec.back 으로 닫는다 */
  goBack() {
    let v = this.c.back;
    if (this.spec.onBack) { v = this.spec.onBack(this); if (v === undefined) return; } else if (v === null || v === undefined) return;
    this.sfx('ui_back');
    this.close(v, 'back');
  }

  _box(it) { if (it.hidden) return null; const r = it.el.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }

  _move(dir) {
    const all = this.c.items;
    const it = this.at;
    if (!it) { const f = this._first(); if (f) this.focusOn(f); return; }
    const g = it.g;
    const d = dir === 'up' || dir === 'left' ? -1 : 1;
    const along = g && ((g.axis === 'y' && (dir === 'up' || dir === 'down')) || (g.axis === 'x' && (dir === 'left' || dir === 'right')));
    if (along) {
      for (let i = g.items.indexOf(it) + d; i >= 0 && i < g.items.length; i += d) if (this._box(g.items[i])) { this.focusOn(g.items[i]); return; }
      if (g.axis === 'x' && g.wrap) { this._wrap(g, d); return; }
    }
    const near = (list) => { const r = list.map((x) => (x === it ? this._box(it) : this._box(x))); const k = spatialPick(r, list.indexOf(it), dir); return k < 0 ? null : list[k]; };
    if (g && g.axis === 'free') { const k = near(g.items); if (k) { this.focusOn(k); return; } }
    const out = near([it, ...all.filter((x) => x.g !== g || !g)]);
    if (out && !(along && g.wrap && g.items.length > 1 && out === this.main)) {       // 목록의 끝에서 결정 판으로 가지는 않는다: 확인이 이미 그것이다
      const og = out.g;
      this.focusOn(og && og !== g && og.follow && og.at >= 0 ? og.items[og.at] : out);
      return;
    }
    if (along && g.wrap) this._wrap(g, d);
  }
  _wrap(g, d) {
    const k = (d > 0 ? g.items : g.items.slice().reverse()).find((x) => this._box(x));
    if (k && k !== this.at) this.focusOn(k);
  }

  // ── 바탕 · 색 ──

  /** 한 색: 팀 id · '#rrggbb' · 구단 { colors: [첫째, 둘째] } → --c · --on */
  tint(what) {
    const [c, on] = pairOf(what);
    this.root.style.setProperty('--c', c);
    this.root.style.setProperty('--on', on);
    if (P.SLAB[what]) this.root.dataset.team = what; else delete this.root.dataset.team;      // 화면을 떠날 때 칼날에 놓일 밤 경기장
    return [c, on];
  }
  /** 두 쪽의 색: --c0 · --on0 · --c1 · --on1 */
  sides(a, b) { [a, b].forEach((x, i) => { const [c, on] = pairOf(x); this.root.style.setProperty('--c' + i, c); this.root.style.setProperty('--on' + i, on); }); }

  /** 바탕 그림. name = 'night' · 'desk' … (key_<이름>.webp) 또는 assets/ 아래의 길, null 이면 어둠만 (경기 위에 뜨는 화면). shade: '' 왼쪽이 어둡다 · 'flat' · 'deep' · 'low' */
  bg(name, shade = '') {
    const b = el('div', 'k2-bg' + (shade ? ' k2-bg-' + shade : ''), null);
    this.root.insertBefore(b, this.root.firstChild);
    if (!name) return b;
    this.back(b, P.groundPath(name), true);
    return b;
  }

  /** 칸의 바탕에 그림을 깐다: 다 온 그림만 (느린 회선에서 위에서부터 조금씩 칠해지지 않게). 오기 전에는 칸의 색만 보인다 */
  back(n, path, wait = false) {
    const url = P.src(this.ctx, path), put = () => { if (n._back === path) n.style.backgroundImage = url ? `url("${url}")` : ''; };
    if (n._back === path) return;
    n._back = path;
    if (!url || P.hasPic(path)) { put(); return; }
    n.style.backgroundImage = '';
    const got = P.fetchPic(this.ctx, path).then(put);
    if (wait) this._waits.push(got);
  }

  /** 그림 한 장. path = assets/ 아래의 길. 처음 보일 때 기다린다 (wait: false 면 기다리지 않는다) */
  pic(parent, path, cls = '', wait = true) {
    const m = el('img', cls, parent);
    m.alt = ''; m.draggable = false;
    this.setPic(m, path, wait);
    return m;
  }
  setPic(m, path, wait = false) {
    const url = P.src(this.ctx, path);
    if (!url) m.removeAttribute('src');
    else if (m.getAttribute('src') !== url) {
      m.src = url;
      const done = () => { m.style.visibility = ''; };
      if (!m.complete) { m.style.visibility = 'hidden'; m.onload = m.onerror = done; } else done();      // 반쯤 온 그림은 보이지 않는다
    }
    m.hidden = !url;
    if (url && wait) this._waits.push(P.fetchPic(this.ctx, path));
  }

  /** 영웅의 큰 그림을 앉힌다: 얼굴이 (cx, cy) px 에 오게. hh = 그림의 높이 px, flip = 좌우로 뒤집는다. 아직 받지 못한 그림이면 올 때까지 앞의 그림이 어둡게 남는다(앞이 없으면 빈 칸) */
  seat(m, hero, hh, cx, cy, flip = false) {
    const f = P.focusOf(hero), w = hh * 16 / 9, path = P.bigPath(hero);
    if (m._path !== path) {
      m._path = path;
      m._late = !!P.src(this.ctx, path) && !P.hasPic(path);
      if (!m._late) { this.setPic(m, path); m.style.opacity = m.style.filter = ''; }
      else {
        if (m._put && !m.hidden && m.style.opacity !== '0') m.style.filter = 'brightness(.35)'; else m.style.opacity = '0';
        const got = P.fetchPic(this.ctx, path).then(() => {
          if (m._path !== path) return;
          m._late = false;
          this.setPic(m, path);
          m.style.opacity = m.style.filter = '';
          m._put();
          if (this.alive()) anim(m, [{ translate: px(90 * this.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 200 });
        });
        if (!this.alive()) this._waits.push(got);
      }
    }
    m._put = () => {
      m.style.width = px(w); m.style.height = px(hh);
      m.style.top = px(cy - f[1] * hh); m.style.left = px(cx - (flip ? 1 - f[0] : f[0]) * w);
      m.style.transform = flip ? 'scaleX(-1)' : '';
    };
    if (!m._late) m._put();
  }

  /** 들머리: 이 요소가 어떻게 들어오는가. 'row' 왼쪽에서 차례로 · 'pic' 오른쪽에서 크게 · 'left' · 'right' · 'up' 아래에서 · 'down' 위에서 · 'fade' */
  enter(node, kind, i = this._ins.filter((x) => x[1] === kind).length) { this._ins.push([node, kind, i]); return node; }
  _enter() { for (const [n, k, i] of this._ins) if (n.isConnected) this.play(n, k, i); this._ins.length = 0; }
  /** 들머리 움직임을 지금 튼다 (탭을 바꿔 새 줄을 놓았을 때) */
  play(node, kind, i = 0) {
    const U = this.U;
    const fly = (from, duration, delay) => anim(node, [{ translate: from }, { translate: '0px 0px' }], { duration, delay });
    if (kind === 'row') { const d = Math.min(i, 12) * 9; fly(px(-90 * U), 170, d); anim(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: d, easing: 'linear' }); }
    else if (kind === 'pic') fly(px(420 * U), 210, Math.min(i, 5) * 10);
    else if (kind === 'left') fly(px(-300 * U), 190, i * 14);
    else if (kind === 'right') fly(px(300 * U), 190, i * 14);
    else if (kind === 'up') fly('0px 100%', 170, 30);
    else if (kind === 'down') fly('0px -120%', 200, 0);
    else anim(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 100, delay: 70, easing: 'linear' });
  }

  // ── 부품 ──

  /** 위 띠: 돌아가기 · 제목 · 덧말. → 요소 (.end = 오른쪽 끝 칸을 만드는 함수). spec.back · onBack 이 없으면 돌아가기도 없다 */
  bar(title, { note = '', back } = {}) {
    const h = el('header', 'k2-bar', this.root);
    if (back ?? (this.spec.onBack || (this.spec.back !== null && this.spec.back !== undefined))) {
      const b = el('button', 'k2-back', h);
      b.type = 'button';
      el('i', 'k2-chev', b);
      b.setAttribute('aria-label', text('common.back'));
      b.addEventListener('click', () => { if (this.alive()) this.goBack(); });
    } else h.classList.add('k2-bar-bare');
    h.title2 = title ? el('h1', 'k2-cut', h, title) : null;
    h.note = note ? el('span', /^[\d\s/:]+$/.test(note) ? 'k2-num k2-note' : 'k2-note', h, note) : null;
    h.end = () => h.querySelector('.k2-bar-end') || el('div', 'k2-bar-end', h);
    return h;
  }

  /** 위 띠의 오른쪽 끝에 놓는 값 하나: 큰 숫자와 이름 */
  coin(bar, value, label) { const c = el('span', 'k2-coin', bar.end()); const b = el('b', 'k2-num', c, String(value)); el('span', null, c, label); return { el: c, set: (v) => { b.textContent = String(v); } }; }

  /** 묶음 이름표. names = ['조작', …], onPick(번호, 조용히). Q · E, LB · RB, 누름, 화면을 옆으로 밀기로 바꾼다 → { at, choose(i), step(d) } */
  tabs(bar, names, at, onPick, { swipe = true } = {}) {
    const n = el('nav', 'k2-tabs', bar);
    const cap = (cls, kb, pad) => { const k = el('span', 'k2-tabkey ' + cls, n); el('i', null, k, kb); el('b', null, k, pad); return k; };
    cap('k2-tabkey-l', 'Q', 'LB');
    const g = this.group(n, { axis: 'x', follow: true, wrap: true, sfx: 'ui_switch', onPick: (i, it, quiet) => { onPick(i, quiet); if (!this.at && this.live) this.focusOn(this._first(), true); } });
    names.forEach((x, i) => this.item(el('button', 'k2-tab', n, x), { group: g, key: 'tab' + i }));
    cap('k2-tabkey-r', 'E', 'RB');
    g.at = at;
    g.items[at].el.classList.add('k2-on');
    this.tabGroup = g;
    g.step = (d) => { const k = (g.at + d + names.length) % names.length; if (this.at && this.at.g === g) this.focusOn(g.items[k]); else { g.mark(k, false); this.sfx('ui_switch'); } };
    g.choose = (k, quiet) => g.mark(k, quiet);
    if (swipe) this._swipe(g);
    return g;
  }

  _swipe(g) {
    let s = null;
    this.root.addEventListener('pointerdown', (ev) => { s = ev.pointerType === 'mouse' || ev.target.closest('.k2-st, .k2-strip, .k2-noswipe') ? null : { x: ev.clientX, y: ev.clientY, at: performance.now() }; });
    const move = (ev) => {
      if (!s || !this.alive()) return;
      const dx = ev.clientX - s.x, dy = ev.clientY - s.y;
      if (Math.abs(dy) > 40 * this.U || performance.now() - s.at > 600) { s = null; return; }
      if (Math.abs(dx) > SWIPE * this.U && Math.abs(dx) > 2 * Math.abs(dy)) { s = null; this._swiped = performance.now(); g.step(dx < 0 ? 1 : -1); }
    };
    this.root.addEventListener('pointermove', move);
    this.root.addEventListener('click', (ev) => { if (performance.now() - (this._swiped || -1e9) < 350) { ev.stopPropagation(); ev.preventDefault(); } }, true);      // 밀고 뗀 자리의 단추는 누르지 않는다
  }

  /** 결정 판 (오른쪽 아래의 하얀 판): Enter · A 가 언제나 이것이다. opts = { value | press, how, sfx, disabled, wide } → { el, set({ label, disabled }) } */
  act(label, opts = {}) {
    const b = el('button', 'k2-act' + (opts.wide ? ' k2-act-wide' : ''), this.root);
    el('i', null, b);
    const s = el('span', 'k2-cut', b, label);
    b.dataset.label = label;
    const it = this.item(b, { key: 'act', ...opts });
    this.main = it;
    this.c.act = true;
    if (opts.wide) this.root.classList.add('k2-haswide');
    this.enter(b, 'up');
    it.set = (o) => { if (o.label !== undefined) { s.textContent = o.label; b.dataset.label = o.label; } if (o.disabled !== undefined) { it.disabled = o.disabled; b.classList.toggle('k2-off', !!o.disabled); } };
    return it;
  }

  /** 결정 판 옆의 곁 단추들. list = [{ label, value | press, key, how, sfx, disabled }] → 묶음 */
  subs(list) {
    const n = el('div', 'k2-subs', this.root);
    const g = this.foot = this.group(n, { axis: 'x' });
    for (const o of list) this.item(el('button', 'k2-sub', n, o.label), { ...o, group: g });
    this.enter(n, 'up');
    return g;
  }

  /** 세로 목록. cls = 자리의 클래스, opts = { parent, pick(고른 줄이 하얗다), go(누르면 바로 들어간다 · 하얗다), wrap, onPick(번호, 줄, 조용히), sfx } → 묶음 */
  list(cls = '', opts = {}) {
    const n = el('div', 'k2-list ' + cls + (opts.pick || opts.go ? ' k2-list-pick' : ''), opts.parent || this.root);
    const g = this.group(n, { axis: 'y', follow: true, wrap: true, scroll: true, ...opts });
    const thumb = el('i', 'k2-thumb', opts.parent || this.root);
    // 굴러가는 목록은 줄이 반쯤 잘려 보이지 않게 높이를 줄의 배수로 맞춘다 (줄의 높이가 모두 같을 때)
    const fit = () => {
      const y = n.scrollTop;
      n.style.height = '';
      const tall = (it) => it.el.getBoundingClientRect().height, h = g.items.length ? tall(g.items[0]) : 0;      // 소수점까지: 반올림하면 아래 줄이 몇 px 잘린다
      if (g.long && h && n.children.length === g.items.length && Math.abs(tall(g.items[g.items.length - 1]) - h) < 0.6) {
        const k = Math.floor((n.clientHeight + 1) / h);
        if (k > 1) n.style.height = px(k * h);
      }
      n.scrollTop = y;
      if (g.long && g.at >= 0) g.items[g.at].el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    const lay = () => {
      const long = g.long;
      thumb.hidden = !long;
      n.classList.toggle('k2-list-long', long);
      if (!long) return;
      const h = n.clientHeight, k = h / n.scrollHeight;
      thumb.style.left = px(n.offsetLeft + n.offsetWidth + 5 * this.U);
      thumb.style.top = px(n.offsetTop + n.scrollTop * k); thumb.style.height = px(h * k);
    };
    n.addEventListener('scroll', lay, { passive: true });
    g.relay = () => { if (g.soon) return; g.soon = true; requestAnimationFrame(() => { g.soon = false; if (this.live) { fit(); lay(); } }); };
    this._lays.push(() => { fit(); lay(); });
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(lay); ro.observe(n); this._offs.push(() => ro.disconnect()); }
    return g;
  }

  /**
   * 목록의 줄. opts = { label, note(이름 옆의 작은 글), end(오른쪽 끝의 작은 글), value | press, disabled, key, sfx, how, onFocus, choice: { options, at, onChange, as } } → 칸.
   * 칸에 더 넣을 것은 it.el 에 붙인다. choice 를 주면 좌우로 바꾸는 값이 붙고 it.choice 로 부른다.
   */
  row(list, opts = {}) {
    const n = el(opts.choice ? 'div' : 'button', 'k2-line', list.el);
    if (opts.label !== undefined) { el('span', 'k2-lb', n, opts.label); n.dataset.label = opts.label; }
    if (opts.note) el('span', 'k2-sm k2-line-note', n, opts.note);
    if (opts.end) el('span', 'k2-sm', n, opts.end);
    const it = this.item(n, { ...opts, group: list, choice: null });
    if (opts.choice) this.choice(it, opts.choice);
    if (this.alive()) this.play(n, 'row', list.items.length - 1); else this.enter(n, 'row');
    if (list.relay) list.relay();
    return it;
  }

  /** 줄에 붙는 값 하나: 다섯 이하는 칸, 여섯부터와 퍼센트는 화살표 (as: 'cells' | 'step' 로 정할 수 있다) */
  choice(it, { options, at = 0, onChange, as }) {
    const list = options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o }));
    const step = as ? as === 'step' : list.length > 5 || (list.length > 1 && /%$/.test(list[1].label));
    const v = (step ? this._stepper : this._cells).call(this, it.el, list, at, (i) => { if (onChange) onChange(list[i].value, i); }, () => { if (it.disabled) { this.refuse(it.el); return false; } this.focusOn(it, true); return true; });
    it.choice = v;
    it.change = (d, wrap) => {
      const n = list.length;
      const k = wrap || (!step && n > 2) || n === 2 ? (v.at + d + n) % n : v.at + d;      // 칸은 끝에서 처음으로 돈다. 화살표는 끝에서 멈춘다 (확인을 누르면 돈다)
      if (n > 1 && !v.set(k)) this.refuse(v.el);
    };
    return v;
  }

  _cells(parent, list, at, cb, grab) {
    const box = el('div', 'k2-cells', parent);
    const v = { el: box, at: -1, set: null };
    const cs = list.map((o, i) => {
      const b = el('button', 'k2-cell', box, o.label);
      b.type = 'button';
      b.tabIndex = -1;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); if (this.alive() && grab()) v.set(i); });
      return b;
    });
    v.set = (i, quiet) => {
      if (i < 0 || i >= list.length) return false;
      if (i === v.at) return true;
      v.at = i;
      cs.forEach((x, k) => x.classList.toggle('k2-on', k === i));
      if (!quiet) { this.sfx('ui_move'); cb(i); }
      return true;
    };
    v.set(at, true);
    return v;
  }

  _stepper(parent, list, at, cb, grab) {
    const box = el('div', 'k2-stepper', parent);
    const arrow = (cls, d) => { const b = el('button', 'k2-st', null); b.type = 'button'; b.tabIndex = -1; el('i', 'k2-chev ' + cls, b); this._hold(b, () => { if (grab()) { if (!v.set(v.at + d)) return false; } return true; }); return b; };
    const a = arrow('', -1);
    box.appendChild(a);
    const mid = el('div', 'k2-st-mid', box);
    const n = el('b', null, mid);
    const ticks = list.length > 1 && /%$/.test(list[1].label) ? el('div', 'k2-ticks', mid) : null;
    if (ticks) for (let j = 1; j < list.length; j++) el('i', null, ticks);
    const b = arrow('k2-chev-r', 1);
    box.appendChild(b);
    const v = { el: box, at: -1, set: null };
    v.set = (i, quiet) => {
      if (i < 0 || i >= list.length) return false;
      if (i === v.at) return true;
      v.at = i;
      n.textContent = list[i].label;
      if (ticks) [...ticks.children].forEach((e, j) => e.classList.toggle('k2-f', j < i));
      a.classList.toggle('k2-end', i === 0);
      b.classList.toggle('k2-end', i === list.length - 1);
      if (!quiet) { this.sfx('ui_move'); cb(i); }
      return true;
    };
    v.set(at, true);
    return v;
  }

  /** 누르고 있으면 되풀이하는 단추: 0.35초 뒤부터 0.06초마다. step() 이 false 를 주면 멈춘다 */
  _hold(node, step) {
    let t0 = 0, id = 0, ran = 0;
    const stop = () => { clearTimeout(t0); clearInterval(id); t0 = id = 0; };
    node.addEventListener('pointerdown', (ev) => {
      if (ev.button > 0 || !this.alive()) return;
      ran = 0;
      stop();
      t0 = setTimeout(() => { id = setInterval(() => { ran++; if (!this.alive() || step() === false) stop(); }, REPEAT_MS); }, HOLD_MS);
    });
    for (const k of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(k, stop);
    node.addEventListener('click', (ev) => { ev.stopPropagation(); if (!this.alive()) return; if (!ran && step() === false) this.refuse(node.parentNode); ran = 0; });
    this._offs.push(stop);
  }

  /** 한 줄로 선 고르기 (팀 · 경기장): 고른 칸만 하얗고 비스듬하다. items = [{ label, key, paint(자리), mine, disabled }], onPick(번호, 조용히) → 묶음 */
  strip(items, at, onPick) {
    const n = el('div', 'k2-strip', this.root);
    this.root.classList.add('k2-hasstrip');            // 결정 판이 띠와 키를 맞춘다
    const g = this.group(n, { axis: 'x', follow: true, wrap: true, sfx: 'ui_switch', onPick: (i, it, quiet) => onPick(i, quiet) });
    for (const x of items) {
      const b = el('button', 'k2-tile' + (x.mine ? ' k2-mine' : ''), n);
      el('i', null, b);
      const c = el('span', 'k2-tile-pic', b);
      if (x.paint) x.paint(c);
      el('span', 'k2-tile-name', b, x.label);
      b.dataset.label = x.label;
      this.item(b, { group: g, key: x.key, disabled: x.disabled });
    }
    this.enter(n, 'up');
    g.choose(at, true);
    return g;
  }

  /** 표. cols = [{ label, left, w(u) }], rows = [{ cells: [글 | 요소], me, low }] → { el, body, set(rows) } */
  table(parent, cols, rows, cls = '') {
    const tb = el('table', 'k2-tb ' + cls, parent);
    const hr = el('tr', null, el('thead', null, tb));
    for (const c of cols) { const h = el('th', c.left ? 'k2-l' : null, hr, c.label || ''); if (c.w) h.style.width = `calc(${c.w} * var(--u))`; }
    const body = el('tbody', null, tb);
    const set = (list) => {
      body.textContent = '';
      for (const r of list) {
        const tr = el('tr', (r.me ? 'k2-me' : '') + (r.low ? ' k2-low' : ''), body);
        r.cells.forEach((v, i) => {
          const td = el('td', (cols[i].left ? 'k2-l' : 'k2-n'), tr);
          if (v && v.nodeType) td.appendChild(v); else td.textContent = String(v ?? '');
        });
      }
    };
    set(rows);
    return { el: tb, body, set };
  }

  /** 막대. v = 0 … 1, add = 이어 붙는 늘어난 몫(--c) → { el, set(v, add) } */
  meter(parent, v, add = 0, cls = '') {
    const m = el('div', 'k2-meter ' + cls, parent);
    const more = el('i', 'k2-add', m), bar = el('i', null, m);
    const set = (a, b = 0) => { bar.style.transform = `scaleX(${clamp01(a).toFixed(4)})`; more.style.transform = `scaleX(${clamp01(a + b).toFixed(4)})`; };
    set(v, add);
    return { el: m, set };
  }

  /** 글쇠 그림 하나 */
  key(parent, label) { return el('span', 'k2-key', parent, label); }

  /**
   * 비스듬한 칸 하나에 선 영웅 (설정 · 조작법 · 결과): 화면 오른쪽에 붙는다. x = 칸의 왼쪽 아래(u), size = 그림 높이 ÷ 화면 높이, eye = 얼굴의 높이(0 … 1), nudge(u), flip.
   * → { set(영웅 | null, 팀(없으면 그 영웅의 팀), 조용히), foot(아래 어두운 자리에 글을 놓는 요소) }
   */
  hero(x, { size = 1.2, eye = 0.3, nudge = 0, flip = false } = {}) {
    const s = this.root;
    const slab = el('div', 'k2-bl k2-slab', s), paint = el('div', 'k2-paint', el('div', 'k2-in', slab));
    el('div', 'k2-lit', slab);
    const flash = el('div', 'k2-flash', slab);
    const he = el('div', 'k2-bl k2-hero', s), inn = el('div', 'k2-in', he), m = el('img', null, inn);
    m.alt = ''; m.draggable = false;
    el('div', 'k2-hero-foot', inn);
    this.enter(slab, 'pic', 0);
    this.enter(he, 'pic', 1);
    const f = {
      slab, el: he, img: m, id: null,
      set: (id, team, quiet) => {
        f.id = id;
        const T0 = team || this.teamOf(id) || 'dream';
        this.tint(T0);
        paint.style.backgroundImage = bgUrl(this.ctx, P.nightPath(T0));
        f.lay();
        if (!quiet && this.alive()) {
          if (!calmMode(this.ctx)) anim(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' });
          anim(m, [{ translate: px(110 * this.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 230, delay: 20 });
        }
      },
      lay: () => {
        const U = this.U, X = (typeof x === 'function' ? x() : x) * U, w = this.W - X + 10;
        for (const e of [slab, he]) { e.style.setProperty('--x', px(X)); e.style.width = px(w); }
        const cy = eye * this.H, l = X + TAN * (this.H - cy);
        if (f.id) this.seat(m, f.id, size * this.H, (l + this.W) / 2 - X + nudge * U, cy, flip);
      },
    };
    this._lays.push(f.lay);
    return f;
  }
  teamOf(hero) { try { return this.ctx.data.getHero(hero).team; } catch { return null; } }

  /**
   * 유니폼 등판: 회색 천에 색을 곱하고 무늬를 긋는다. kit = { colors: [첫째, 둘째], pattern 0 민무늬 · 1 세로 줄 · 2 가로 줄 · 3 어깨띠 }, w = 너비(u)
   * → { el, set({ name, no, kit, w }) }
   */
  shirt(parent, { kit, name = '', no = '', w = 300 }) {
    const b = el('div', 'k2-shirt', parent), cv = el('canvas', null, b), n1 = el('div', 'k2-shirt-name', b), n2 = el('div', 'k2-shirt-no', b);
    const st = { kit, name, no, w };
    const path = P.menuPath('shirt.webp');
    const paint = () => {
      const url = P.src(this.ctx, path);
      if (!url) return;
      const m = new Image();
      m.onload = () => { cv.width = m.width; cv.height = m.height; cloth(cv.getContext('2d'), m, st.kit); };
      m.src = url;
    };
    const lay = () => {
      const W = st.w * this.U;
      b.style.width = px(W);
      n1.textContent = st.name; n2.textContent = String(st.no);
      n1.style.fontSize = px(fz(W * Math.min(0.095, 0.62 / Math.max(4, [...st.name].length))));      // 긴 이름은 어깨 솔기 안에 든다
      n2.style.fontSize = px(fz(W * 0.47));
      const c1 = st.kit.colors[0];
      n1.style.color = n2.style.color = luma(c1) > 170 ? '#0b0c10' : '#fff';
      b.style.setProperty('--edge', st.kit.pattern === 1 || st.kit.pattern === 3 ? c1 : 'transparent');
      if (st.name) rareFont(this.ctx, st.name);
    };
    this._waits.push(P.fetchPic(this.ctx, path));
    paint();
    this.onLay(lay);
    return { el: b, set: (o) => { const re = o.kit && o.kit !== st.kit; Object.assign(st, o); if (re) paint(); lay(); } };
  }

  /** 떠 있는 채로 묻는다. { title, body, yes, no } 또는 { title, body, cells: [{ label, value }], back } → Promise<값> (yes · no 면 bool) */
  ask({ title, body, yes, no, cells, at = 0, back, build }) {
    const yn = !cells;
    const list = cells || [{ label: no || text('common.no'), value: false, key: 'no' }, { label: yes || text('common.yes'), value: true, key: 'yes' }];
    return dialog(this.ui, { title, body, cells: list, at, back: yn ? false : back, under: this.c, build });
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const bgUrl = (ctx, path) => { const u = P.src(ctx, path); return u ? `url("${u}")` : ''; };

/** 팀 id · '#rrggbb' · { colors } → [색, 글자색] */
export function pairOf(what) {
  if (P.SLAB[what]) return P.SLAB[what];
  const c = typeof what === 'string' ? what : what && what.colors ? (Array.isArray(what.colors) ? what.colors[0] : what.colors.primary) : null;
  return c ? [c, onColor(c)] : P.SLAB.kor;
}

/** 천에 색과 무늬를 입힌다 (회색 그림 m 의 밝기가 주름으로 남는다) */
function cloth(g, m, kit) {
  const W = m.width, H = m.height;
  const [c1, c2] = kit.colors;
  g.drawImage(m, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = c1;
  g.fillRect(0, 0, W, H);
  if (kit.pattern) {
    // 무늬는 따로 그려 곱한다: 첫째 색 위에 바로 곱하면 두 색이 섞여 탁해진다
    const o = document.createElement('canvas');
    o.width = W; o.height = H;
    const p = o.getContext('2d');
    p.beginPath();
    if (kit.pattern === 1) for (const x of [0.17, 0.77]) p.rect(W * x, 0, W * 0.06, H);
    else if (kit.pattern === 2) for (let y = 0.6; y < 1; y += 0.13) p.rect(W * 0.14, H * y, W * 0.72, H * 0.05);
    else { p.moveTo(W * 0.2, 0); p.lineTo(W * 0.31, 0); p.lineTo(W * 0.86, H); p.lineTo(W * 0.73, H); p.closePath(); }
    p.clip();
    p.drawImage(m, 0, 0);
    p.globalCompositeOperation = 'multiply';
    p.fillStyle = c2;
    p.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(o, 0, 0);
  }
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(m, 0, 0);
  g.globalCompositeOperation = 'source-over';
}
