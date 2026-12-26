// src/ui/celepick.js — 도전 모드에서 내 선수가 골을 넣었을 때 세리머니를 고르는 단추 셋 (docs/CAREER_SPEC.md 22장). 담당 ui.
//# allFunctionsCalledOnLoad
// 골 장면의 16틱부터 120틱까지만 화면 아래 가운데에 뜬다. 누르지 않으면 하얗게 켜진 것이 나온다. 고른 것은 그림에만 간다: ctx.chars.pickCele(선수, id).
// 시뮬레이션에는 아무것도 보내지 않는다. 손가락은 터치 패드보다 위의 층이 받아서 건너뛰기가 되지 않고, 단추 밖을 누르면 지금처럼 건너뛴다.
// 경기의 HUD(index.js 의 MatchHud)가 도전 모드의 경기에서만 들여와 프레임마다 sync 를 부른다 → { sync(match), skip(match), end() }

import { t, keyDevice } from './text.js';
import { el, anim } from './stagekit.js';
import { STYLES, styleOf } from '../data/career/styles.js';
import { rareFont } from './rarefont.js';

const FROM = 16, TO = 120;                          // 골 장면의 틱. 산 세리머니는 128틱에 시작한다
const KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };
const PADS = [14, 12, 15];                          // 십자 단추의 왼쪽 · 위 · 오른쪽
const CAPS = { kb: ['1', '2', '3'], pad: ['l', 'u', 'r'] };

/** 고를 수 있는 골이면 { pid, cele, auto } | null: 사람이 하는 팀의 내 선수가 넣었고 자책골이 아니며 세리머니를 셋 가졌다 */
function chance(ctx, match) {
  const g = match.goal;
  if (!g || g.own || !(g.scorer >= 0)) return null;
  const p = match.players[g.scorer], T = p && match.teams[p.team];
  if (!p || !T || T.human < 0) return null;
  const slot = (p.team ? match.cfg.away : match.cfg.home).slots[p.id - p.team * 5], def = slot && slot.def, st = def && def.id === 'me' ? def.style : null;
  if (!st || !Array.isArray(st.cele) || st.cele.length < 2) return null;
  const own = ctx.chars && ctx.chars.celeOf ? ctx.chars.celeOf(p.id) : null, n = st.cele.length;
  const auto = st.cele.indexOf(own);
  return { pid: p.id, cele: st.cele, auto: auto >= 0 ? auto : ((((st.turn | 0) + p.rec.goals - 1) % n) + n) % n };
}

export function createPick(ui) {
  const ctx = ui.ctx;
  rareFont(ctx, STYLES.map((x) => (x.shelf === 'cele' ? x.name : '')).join(''));      // 드문 글자는 경기를 받을 때 미리: 골 장면에서 글꼴을 풀지 않는다
  let box = null, cells = [], now = null, over = -1, held = [false, false, false], dev = '';

  function pick(i) {
    if (!box || !cells[i] || ui.cur) return;
    box.classList.add('hud-cp-picked');
    cells.forEach((c, k) => c.classList.toggle('hud-cp-on', k === i));
    anim(cells[i], [{ scale: '1' }, { scale: '1.06', offset: 0.5 }, { scale: '1' }], { duration: 120 });
    if (ctx.bus) ctx.bus.emit('ui:sfx', { name: 'ui_ok' });
    if (ctx.chars && ctx.chars.pickCele) ctx.chars.pickCele(now.pid, now.cele[i]);
  }
  const onKey = (ev) => { const i = KEYS[ev.code]; if (i !== undefined && !ev.repeat) pick(i); };
  /** 패드의 십자 단추: 새로 눌린 것만. 단추가 뜰 때 이미 누르고 있던 것은 넘긴다 */
  function pads(first) {
    let list = [];
    try { list = navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected) : []; } catch { return; }
    PADS.forEach((b, i) => {
      const down = list.some((g) => g.buttons[b] && g.buttons[b].pressed);
      if (down && !held[i] && !first) pick(i);
      held[i] = down;
    });
  }
  /** 자판이나 패드를 쓰고 있을 때만 단추에 글쇠를 작게 적는다 */
  function caps() {
    const d = keyDevice(ctx);
    if (d === dev) return;
    dev = d;
    cells.forEach((c, i) => { const k = c.firstChild; k.className = 'hud-cp-key' + (d === 'pad' ? ' hud-cp-dir hud-cp-' + CAPS.pad[i] : ''); k.textContent = d === 'kb' ? CAPS.kb[i] : ''; k.hidden = d === 'touch'; });
  }

  function mount(host) {
    box = el('div', 'k2-vars hud-cp', host);
    el('span', 'hud-cp-name', box, t('career.style.tab.cele'));
    const row = el('div', 'hud-cp-row', box);
    cells = now.cele.map((id, i) => {
      const b = el('button', 'hud-cp-btn' + (i === now.auto ? ' hud-cp-on' : ''), row), x = styleOf(id);
      b.type = 'button'; b.tabIndex = -1;
      el('i', 'hud-cp-key', b);
      el('b', null, b, x ? x.name : '');
      b.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); ev.preventDefault(); if (!(ev.button > 0)) pick(i); });
      for (const k of ['pointerup', 'pointercancel', 'click']) b.addEventListener(k, (ev) => ev.stopPropagation());
      return b;
    });
    dev = '';
    caps(); pads(true);
    window.addEventListener('keydown', onKey);
    anim(row, [{ translate: '0 40px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 130 });
  }
  function end() {
    if (!box) return;
    window.removeEventListener('keydown', onKey);
    box.remove();
    box = null; cells = []; now = null;
  }

  return {
    sync(match) {
      const at = match.phase === 'goal' && match.goal ? match.phaseTick : -1;
      if (at < FROM || at >= TO || over === match.goal.tick) { end(); return; }
      if (!box) {
        const host = ctx.dom && ctx.dom.hud && ctx.dom.hud.parentNode;
        now = host ? chance(ctx, match) : null;
        if (!now) { over = match.goal.tick; return; }
        mount(host);
      } else if (!ui.cur) { caps(); pads(false); }
    },
    /** 골 장면을 넘겼다: 그 프레임에 사라지고, 이 골에는 다시 뜨지 않는다 */
    skip(match) { if (match.goal) over = match.goal.tick; end(); },
    end() { over = -1; end(); },
  };
}
