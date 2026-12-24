// src/ui/blades.js — 화면 바꾸기: 칼날 두 장이 덮고 연다 (docs/UI_KIT.md 5장, SPEC 5장). 담당 ui. 타이틀 뒤에 받는다.
//   'go'      앞으로: 번쩍 + 칼날이 오른쪽에서 (0.20초)     'back'  뒤로: 왼쪽에서, 번쩍임 없음 (0.19초)
//   'strike'  영웅의 일격: 띠가 열리고 영웅과 이름이 꽂힌 뒤 칼날 (0.32초). 메인 메뉴에서 모드로 들어갈 때
//   'cut'     덮개 없이 제자리에서 갈아 끼운다 (탭 · 값이 바뀐 화면)     'none'  바로 지운다 (경기 위의 덮개)
// 떠나는 화면은 칼날이 다 덮을 때까지 남아 있고, 새 화면은 그 밑에서 지어진다. 새 화면의 큰 그림은 0.12초까지만 기다린다.
// 바뀌는 동안의 누름은 하나만 남겨 두었다가 다 열린 뒤에 한다. 번쩍임 줄이기 · 움직임 줄이기면 짧게 어두워졌다 밝아지는 것으로 대신한다.

import { el } from './hud.js';
import { src, bigPath, nightPath, groundPath, hasPic } from './menupics.js';

const CLOSE = 'cubic-bezier(.5,0,.2,1)';
const OPEN = 'cubic-bezier(.6,0,.2,1)';
const SNAP = 'cubic-bezier(.16,1,.3,1)';
const D = 85;                 // 칼날 한 장이 지나가는 시간
const LAG_IN = 18, LAG_OUT = 14, LAG_BACK = 8;       // 뒤 칼날이 늦는 만큼
const PRE = 120;              // 일격의 앞부분
const CALM = 60;              // 번쩍임 줄이기: 어두워지고 밝아지는 시간
const LOST_MS = 2500;         // 새 화면이 이만큼 오지 않으면 그냥 연다
const KEEP_MS = 900;          // 남겨 둔 누름이 살아 있는 시간
const TWICE_MS = 320;         // 누른 뒤 이 안에 다시 누른 것은 두 번 두드린 것이다: 새 화면의 누름으로 세지 않는다
const ECHO_MS = 420, ECHO_PX = 48;                   // 새 화면이 빨리 떴어도 같은 자리를 이 안에 다시 누른 것은 마찬가지다
const TAN = 0.3;              // 기울기 16.699도

/** 움직임 줄이기 (운영 체제의 설정) */
export const stillMode = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 번쩍임을 쓰지 않는가: 게임의 '번쩍임 줄이기' 또는 움직임 줄이기 */
export const calmMode = (ctx) => !!(ctx.settings && ctx.settings.reduceFlash) || stillMode();

export class Blades {
  constructor(ui) {
    this.ui = ui;
    this.st = 'idle';        // idle · armed(이번 프레임에 시작) · held(묻는 창이 그 위에 떠 있다) · in(덮는 중) · shut(다 덮었다) · out(여는 중)
    this.job = null;
    this.from = null;        // 이 화면을 연 손가락의 자리와 때 (echo)
    this.down = null;
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', (ev) => { this.down = { x: ev.clientX, y: ev.clientY, at: performance.now() }; }, true);
    this.last = null;        // 마지막 바꿈을 잰 것 { how, shut, ready, open, end } (누른 때부터의 밀리초) — 시험이 읽는다
    this.box = null;
  }

  get busy() { return this.st === 'armed' || this.st === 'in' || this.st === 'shut'; }

  _nodes() {
    if (this.box && this.box.isConnected) return;
    const host = this.ui.ctx.dom.screens;
    this.box = el('div', 'k2-vars k2-wipe', host);
    this.a = el('i', 'k2-wipe-a', this.box);
    this.b = el('i', 'k2-wipe-b', this.box);
    this.pic = el('b', null, this.b);
    this.box.hidden = true;
    // 덮는 동안의 손가락: 결정 판이나 돌아가기 위였으면 새 화면에서 같은 일을 한다. 다른 곳을 누른 것은 새 화면에서 뜻이 달라지므로 버린다
    this.box.addEventListener('pointerdown', (ev) => {
      if (!this.busy || performance.now() - this.job.t0 < TWICE_MS || this.echo(ev)) return;
      const hit = document.elementsFromPoint(ev.clientX, ev.clientY).map((n) => n.closest && n.closest('.k2-act, .k2-back')).find(Boolean);
      if (hit) this.job.keep = { dir: hit.classList.contains('k2-back') ? 'back' : 'ok', at: performance.now(), tap: true };
    });
  }

  /** 방금 화면을 바꾼 그 자리를 곧바로 다시 누른 것인가 (손가락 · 마우스. 글쇠와 패드는 아니다): 두 번 두드려도 한 화면만 간다 */
  echo(ev) {
    const f = this.from;
    return !!f && performance.now() - f.at < ECHO_MS && Math.hypot(ev.clientX - f.x, ev.clientY - f.y) < ECHO_PX;
  }

  /** 화면 하나가 닫혔다. root 는 아직 붙어 있다. o = { how, hero, name, team, soft(번쩍임 없이: 타이틀은 스스로 번쩍였다) } */
  leave(root, o) {
    const j = this.job;
    if (j && j.next && j.next.root === root) { root.remove(); j.next = null; return; }     // 아직 보이지도 않은 화면이 닫혔다: 칼날은 덮은 채 다음을 기다린다
    if (j) this._end(j, true);
    const p = this.down, now = performance.now();
    this.from = p && now - p.at < 700 ? { x: p.x, y: p.y, at: now } : null;
    this.down = null;
    this._nodes();
    const cs = getComputedStyle(root);
    const g = this.job = { root, how: o.how, o, c: cs.getPropertyValue('--c').trim() || '#d6182c', team: o.team || root.dataset.team || null, next: null, keep: null, t0: performance.now(), go: null, started: null, extra: [] };
    g.started = new Promise((r) => { g.go = r; });
    this.last = { how: g.how, shut: 0, ready: 0, open: 0, end: 0 };
    this.st = 'armed';
    g.calm = calmMode(this.ui.ctx);
    this.box.hidden = false;
    this.box.classList.toggle('k2-wipe-calm', g.calm);
    this.box.classList.remove('k2-wipe-open');
    this.a.hidden = this.b.hidden = true;
    if (!g.calm && g.how === 'strike') this._strike(g);
    else if (!g.calm && g.how === 'go' && !o.soft) this._flash(g);
    if (g.how === 'strike' && g.calm) g.how = 'go';
    const start = () => { if (this.job === g && this.st === 'armed') this._in(g); };
    if (document.hidden || typeof requestAnimationFrame !== 'function') start(); else requestAnimationFrame(start);
  }

  /** 새 화면을 짓기 전에 기다린다: 누름의 반응(번쩍임 · 칼날)이 먼저 화면에 나간 뒤에 풀린다 */
  started() { return this.job && this.st === 'armed' ? this.job.started : Promise.resolve(); }

  /** 칼날 밑에 까는 것 (번쩍임 · 일격): 칼날은 그 위를 가른다 */
  _under(cls, g) { const n = el('div', cls, null); this.box.insertBefore(n, this.a); g.extra.push(n); return n; }

  _flash(g) {
    const f = this._under('k2-hit', g);
    f.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 100, easing: 'ease-out', fill: 'both' });
  }

  /** 하얀 판이 띠로 열리고, 영웅은 오른쪽에서, 이름은 왼쪽에서 꽂힌다 */
  _strike(g) {
    const s = this._under('k2-strike', g);
    s.style.setProperty('--c', g.c === '#ffffff' || g.c === '#fff' ? '#434958' : g.c);
    const u = parseFloat(getComputedStyle(this.box).fontSize) / 10 || 1;      // .k2-wipe 의 글자 크기 = 10u
    const band = el('div', 'k2-strike-band', s), wedge = el('div', 'k2-strike-wedge', s);
    const url = src(this.ui.ctx, bigPath(g.o.hero));
    const an = (n, fr, duration) => n.animate(fr, { duration, easing: SNAP, fill: 'both' });
    an(band, [{ transform: 'scaleY(.16)' }, { transform: 'none' }], 80);
    an(wedge, [{ transform: 'translateX(100%)' }, { transform: 'none' }], 90);
    // 아직 받지 못한 그림(느린 회선에서 곧바로 누름)이면 온 때부터 날아든다. 칼날이 먼저 덮으면 띠와 이름만으로 지나간다
    if (url) {
      const m = el('img', null, s), go = () => an(m, [{ transform: `translateX(${420 * u}px) scale(1.12)` }, { transform: 'none' }], 105);
      m.alt = ''; m.src = url;
      if (m.complete || hasPic(bigPath(g.o.hero))) go(); else { m.style.opacity = '0'; m.onload = () => { if (m.isConnected) { m.style.opacity = ''; go(); } }; }
    }
    const b = el('b', null, s, g.o.name || '');
    an(b, [{ transform: `translate(${-300 * u}px, -50%)` }, { transform: 'translate(0, -50%)' }], 95);
  }

  _in(g) {
    setTimeout(g.go, 0);
    if (g.how === 'none') { this._end(g, true); return; }
    this.st = 'in';
    if (g.how === 'cut') { this._shut(g); return; }
    const W = this.box.clientWidth, H = this.box.clientHeight;
    const bg = src(this.ui.ctx, g.team && !g.calm && g.team !== 'dream' ? nightPath(g.team) : groundPath('night'));
    this.pic.style.backgroundImage = bg ? `linear-gradient(rgba(11,12,16,.34), rgba(11,12,16,.34)), url("${bg}")` : '';
    this.b.hidden = false;
    let last;
    if (g.calm) last = this.b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CALM, easing: 'linear', fill: 'both' });
    else {
      this.a.hidden = false;
      this.a.style.background = /^#f{3}(f{3})?$/i.test(g.c) ? '#434958' : g.c;
      g.far = (W + TAN * H) * 1.06 * (g.how === 'back' ? -1 : 1);
      const pre = g.how === 'strike' ? Math.max(0, PRE - (performance.now() - g.t0)) : 0;
      const cut = (n, lag) => n.animate([{ transform: at(g.far) }, { transform: at(0) }], { duration: D, delay: pre + lag, easing: CLOSE, fill: 'both' });
      cut(this.a, 0);
      last = cut(this.b, g.how === 'back' ? LAG_BACK : LAG_IN);
      if (pre) g.whoosh = setTimeout(() => { if (this.ui.ctx.bus) this.ui.ctx.bus.emit('ui:sfx', { name: 'ui_blade' }); }, pre);
    }
    settle(last, 400).then(() => { if (this.job === g && this.st === 'in') this._shut(g); });
  }

  _shut(g) {
    this.st = 'shut';
    this.last.shut = performance.now() - g.t0;
    for (const n of g.extra) n.remove();
    g.extra.length = 0;
    g.lost = setTimeout(() => { if (this.job === g && !g.next) { g.next = { root: null, ok: true, show: null }; this._open(g); } }, LOST_MS);
    this._open(g);
  }

  /** 새 화면을 붙인다: 바뀌는 중이면 떠나는 화면의 밑에 (나중에 옮기면 목록이 굴러간 자리를 잃는다) */
  place(root, host) {
    const g = this.job;
    if (g && this.st !== 'out' && this.st !== 'held' && g.root.parentNode === host) host.insertBefore(root, g.root);      // 붙잡힌(held) 화면이면 묻는 창은 그 위에
    else host.appendChild(root);
  }

  /** 새 화면이 붙었다. ready = 큰 그림을 기다리는 약속(0.12초 안에 풀린다), show(how) = 보이기 시작할 때 부른다. 바뀌는 중이 아니면 바로 보인다 */
  arrive(root, ready = Promise.resolve(), show = () => {}) {
    const g = this.job;
    if (!g || this.st === 'out' || this.st === 'held') {
      root.classList.add('k2-wait');
      ready.then(() => { root.classList.remove('k2-wait'); show('fresh'); });
      return;
    }
    if (g.root.parentNode && !(g.root.compareDocumentPosition(root) & 2)) g.root.parentNode.insertBefore(root, g.root);        // 떠나는 화면의 밑에서 그려지며 기다린다
    const n = g.next = { root, ok: false, show };
    ready.then(() => { n.ok = true; if (g.next === n) { this.last.ready = performance.now() - g.t0; this._open(g); } });
  }

  _open(g) {
    if (this.job !== g || this.st !== 'shut' || !g.next || !g.next.ok) return;
    clearTimeout(g.lost);
    this.st = 'out';
    this.last.open = performance.now() - g.t0;
    this.box.classList.add('k2-wipe-open');         // 새 화면은 열리는 동안에도 누름을 받는다
    g.root.remove();
    if (g.next.show) g.next.show(g.how);
    if (g.how === 'cut') { this._end(g); return; }
    let last;
    if (g.calm) last = this.b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CALM, easing: 'linear', fill: 'both' });
    else {
      const off = (n, delay) => n.animate([{ transform: at(0) }, { transform: at(-g.far) }], { duration: D, delay, easing: OPEN, fill: 'both' });
      off(this.b, 0);
      last = off(this.a, g.how === 'back' ? LAG_BACK : LAG_OUT);
    }
    settle(last, 400).then(() => { if (this.job === g) this._end(g); });
  }

  _end(g, now) {
    clearTimeout(g.lost);
    if (now) clearTimeout(g.whoosh);
    for (const n of g.extra) n.remove();
    g.root.remove();
    g.go();
    this.box.hidden = true;
    this.job = null;
    this.st = 'idle';
    this.last.end = performance.now() - g.t0;
    const k = g.keep;
    if (now || !k || performance.now() - k.at > KEEP_MS) return;
    const c = this.ui.cur;
    if (k.tap && !(c && c.k2 && (k.dir === 'back' || c.act))) return;
    this.ui._nav(k.dir);
  }

  /** 바뀌는 동안의 글쇠 · 패드: 마지막 하나를 남겨 둔다 → 받아 두었는가 */
  keep(dir) {
    if (!this.busy || !dir) return false;
    this.job.keep = { dir: dir === 'pause' ? 'back' : dir, at: performance.now(), tap: false };
    return true;
  }

  /** 떠나려던 화면 위에서 묻는다 (ui.confirm): 그 화면을 붙잡고 돌려준다 → root | null */
  hold() {
    const g = this.job;
    if (!g || this.st !== 'armed') return null;
    this.st = 'held';
    for (const n of g.extra) n.remove();
    g.extra.length = 0;
    this.box.hidden = true;
    return g.root;
  }

  /** 붙잡았던 화면을 놓는다: 이제 정말로 떠난다 */
  release(how) {
    const g = this.job;
    if (!g || this.st !== 'held') return;
    this.job = null;
    this.st = 'idle';
    g.go();
    this.leave(g.root, { ...g.o, how });
  }
}

const at = (x) => `translateX(${x.toFixed(1)}px) skewX(-16.699deg)`;

/** 움직임이 끝나거나(가려진 탭에서는 끝나지 않는다) ms 가 지나면 풀린다 */
function settle(anim, ms) {
  return new Promise((r) => { const t = setTimeout(r, ms); anim.finished.then(() => { clearTimeout(t); r(); }, () => { clearTimeout(t); r(); }); });
}
