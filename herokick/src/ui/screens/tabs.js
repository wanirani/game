// src/ui/screens/tabs.js — 제목 띠 안의 탭 줄 (조작법의 쪽 · 설정의 묶음). 담당 ui.
// 탭을 넘기는 길: 탭 줄에 올라가 좌우 · 어디서든 Q / E(PageUp · PageDown) · 패드 LB / RB · 탭 누르기 · 손가락으로 옆으로 밀기.
// 좌우 단추와 정하기 · 뒤로는 index.js 의 메뉴 이동(bus 'menu:nav')이 그대로 맡고, 여기서는 그 길에 없는 Q / E · LB / RB · 밀기만 듣는다 —
// 화면이 떠 있는 동안만(start … stop). 쓰는 장치가 바뀌면(bus 'input:device') 탭 줄 양끝의 단추 이름과 아래 안내 띠를 다시 그린다.

import { keyDevice } from '../text.js';
import { padButton } from '../../core/input.js';

const KEY_STEP = Object.freeze({ KeyQ: -1, PageUp: -1, KeyE: 1, PageDown: 1 });
const PAD_STEP = Object.freeze({ 4: -1, 5: 1 });          // standard 배치의 LB · RB
const CAPS = Object.freeze({ kb: ['Q', 'E'], pad: ['LB', 'RB'] });
const SWIPE_PX = 48;                                      // 이만큼 옆으로 밀면 넘긴다 (세로보다 1.5배 넘게)

/**
 * 탭 줄을 패널의 제목 띠에 단다 (build 안에서 부른다).
 * opts = { tabs: [{ id, label }], index, hint (안내 띠 글자), onTab(i, dir, onStrip), onStrip(), onDevice(device) }
 * → { index, go(i), by(dir), leave(), start(), stop() }. leave 는 다른 칸을 골랐을 때 화면이 부른다. start 는 화면을 띄운 뒤, stop 은 닫힌 뒤에.
 */
export function tabBar(ui, kit, opts) {
  const { tabs } = opts;
  const ctx = ui.ctx;
  const bus = ctx.bus;
  kit.root.classList.add('ui-tabbed');
  const bar = kit.el('div', 'ui-tabbar', kit.panel);
  const capL = kit.el('button', 'ui-cap ui-tabcap', bar);
  const strip = kit.el('div', 'ui-tabs', bar);
  const capR = kit.el('button', 'ui-cap ui-tabcap', bar);
  const nodes = tabs.map((tab, i) => {
    const b = kit.el('button', 'ui-tab', strip);
    kit.el('span', 'ui-tab-label', b, tab.label);
    b.type = 'button';
    b.addEventListener('click', (ev) => { ev.stopPropagation(); go(i); });
    return b;
  });
  for (const [cap, dir] of [[capL, -1], [capR, 1]]) {
    cap.type = 'button';
    cap.addEventListener('click', (ev) => { ev.stopPropagation(); by(dir); });
  }
  const api = { index: Math.max(0, Math.min(tabs.length - 1, opts.index | 0)), go, by, leave, start, stop };
  let onStrip = false;
  let running = false;
  let raf = 0;
  let offDevice = null;
  let device = keyDevice(ctx);
  let swipe = null;
  let pads = 0;                    // 지난 프레임에 눌려 있던 LB · RB (비트). 화면이 뜰 때 이미 눌려 있던 단추는 세지 않는다

  kit.item(strip, { key: 'tabs', change: by, onFocus: () => { onStrip = true; if (opts.onStrip) opts.onStrip(); hint(); } });
  paint();

  function paint() {
    nodes.forEach((n, i) => n.classList.toggle('ui-tab-on', i === api.index));
    const caps = CAPS[device];
    for (const [i, cap] of [capL, capR].entries()) {
      cap.classList.toggle('ui-hidden', !caps);
      cap.classList.toggle('ui-tabcap-pad', device === 'pad');
      cap.textContent = caps ? caps[i] : '';
    }
  }

  function go(i, dir) {
    if (i === api.index || i < 0 || i >= tabs.length) return;
    const d = dir || Math.sign(i - api.index);
    api.index = i;
    paint();
    kit.sfx('ui_move');
    opts.onTab(i, d, onStrip);
  }

  function by(dir) { go((api.index + dir + tabs.length) % tabs.length, dir); }

  /** 다른 칸을 골랐다: 좌우가 더는 탭을 넘기지 않는다 */
  function leave() { if (onStrip) { onStrip = false; hint(); } }

  /** 아래 안내 띠를 지금 장치 · 고른 칸에 맞게 다시 그린다 (조용한 덮개와 터치에는 띠가 없다) */
  function hint() {
    const cur = ui.cur;
    if (!cur || cur.el !== kit.root || cur.silent || !ui.kx) return;
    const old = kit.root.querySelector(':scope > .ui-hint');
    if (old) old.remove();
    const box = ui.kx.hint(ui, kit.root, cur);
    const caps = CAPS[device];
    if (!box || !caps) return;
    const it = kit.el('span', 'ui-hint-item', null);
    for (const c of (onStrip ? ['<', '>', ...caps] : caps)) kit.el('span', 'ui-cap', it, c);
    kit.el('span', 'ui-hint-label', it, opts.hint);
    // 둘째 칸이 '< > 바꾸기'. 지금 좌우가 값을 바꾸지 않으면 그 자리를 쓰고, 바꾸면 그 뒤에 넣는다
    const change = box.children[1];
    if (onStrip) box.replaceChild(it, change); else box.insertBefore(it, change.nextSibling);
  }

  function onKey(ev) {
    const step = KEY_STEP[ev.code];
    if (!step || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || !kit.alive()) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target && ev.target.tagName)) return;
    ev.preventDefault();
    by(step);
  }

  function readPads() {
    let bits = 0;
    if (typeof document !== 'undefined' && document.hidden) return pads;
    try {
      for (const p of (navigator.getGamepads && navigator.getGamepads()) || []) {
        if (p && p.connected) for (const idx of [4, 5]) if (padButton(p, idx)) bits |= 1 << idx;
      }
    } catch { bits = 0; }
    return bits;
  }

  function poll() {
    if (!running) return;
    const now = readPads();
    const pressed = now & ~pads;
    pads = now;
    if (kit.alive()) for (const idx of [4, 5]) if (pressed & (1 << idx)) by(PAD_STEP[idx]);
    raf = requestAnimationFrame(poll);
  }

  function onDown(ev) { swipe = ev.pointerType === 'mouse' ? null : { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; }
  function onUp(ev) {
    const s = swipe;
    swipe = null;
    if (!s || s.id !== ev.pointerId || !kit.alive()) return;
    const dx = ev.clientX - s.x, dy = ev.clientY - s.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) by(dx < 0 ? 1 : -1);
  }

  function start() {
    if (running || typeof window === 'undefined') return;
    running = true;
    pads = readPads();
    window.addEventListener('keydown', onKey);
    kit.root.addEventListener('pointerdown', onDown);
    kit.root.addEventListener('pointerup', onUp);
    kit.root.addEventListener('pointercancel', () => { swipe = null; });
    if (bus) {
      offDevice = bus.on('input:device', () => {
        const d = keyDevice(ctx);
        if (d === device || !kit.alive()) return;
        device = d;
        paint();
        if (opts.onDevice) opts.onDevice(d);
        hint();
      });
    }
    hint();
    raf = requestAnimationFrame(poll);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    if (offDevice) offDevice();
  }

  return api;
}

/** 화면을 띄우고 탭 줄의 듣기를 그 화면과 함께 켜고 끈다 → ui.screen 의 약속. bar() = build 에서 만든 탭 줄 */
export function tabScreen(ui, spec, bar) {
  const done = ui.screen(spec);
  const b = bar();
  if (b) { b.start(); done.then(b.stop, b.stop); }
  return done;
}

/** 쪽 점: 지금 쪽만 길게 → { set(i) } */
export function pageDots(kit, parent, n) {
  const box = kit.el('span', 'ui-dots', parent);
  const dots = Array.from({ length: n }, () => kit.el('i', 'ui-dot', box));
  return { set: (i) => dots.forEach((d, k) => d.classList.toggle('ui-dot-on', k === i)) };
}

/** 쪽이 넘어간 쪽에서 살짝 밀려 들어온다 (0.12 초) */
export function slide(node, dir) {
  if (!dir || typeof node.animate !== 'function') return;
  node.animate([{ transform: `translateX(${dir * 36}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 120, easing: 'ease-out' });
}
