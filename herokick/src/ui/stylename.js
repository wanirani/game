// src/ui/stylename.js — 산 슛 폼 · 드리블의 이름을 내 선수의 머리 위에 잠깐 보인다 (STYLE_SPEC 1.3 · 1.4). 담당 ui.
//# allFunctionsCalledOnLoad
//   createStyleName(ui) → { sync(match, hud), end() }        misline.js 가 도전 모드의 경기에서만 부른다. 읽기만 한다
//   경기 카메라에서는 선수가 작아 폼만으로는 무엇을 샀는지 알기 어렵다. 그래서 두 때에만 이름을 붙인다:
//     슛을 모으기 시작한 때(논스톱이면 찬 때), 그리고 우리 공이 된 뒤 처음으로 공을 몰고 달릴 때. 처음부터 가진 기본 폼에는 뜨지 않는다.
//   내 이름표(gfx/chars/markers.js)의 바깥쪽에 붙고, 의성어 · 알림 · 화면 끝에 걸리면 물러난다. 공이 지나가면 비친다.

import { el, anim } from './stagekit.js';
import { rareFont } from './rarefont.js';
import { styleOf } from '../data/career/styles.js';

/** 보이는 틱 · 공을 몰기 시작한 뒤 이만큼 달리면 · 그 빠르기 m/s · 드리블 이름 사이의 가장 짧은 틱 · 모으기 시작한 뒤의 틱 */
const S = Object.freeze({ show: 48, run: 12, speed: 2, rest: 600, charge: 4 });
const nameOf = (id) => { const x = id && !/_basic$/.test(id) ? styleOf(id) : null; return x ? x.name : ''; };

export function createStyleName(ui) {
  let box = null, tick = -1, t0 = -1, fresh = true, run = 0, last = -1e9, shot = false, size = null, w = 0, h = 0;

  function show(host, text, now) {
    if (!text) return;
    if (!box || box.parentNode !== host) { if (box) box.remove(); box = el('div', 'hud-move hud-hidden', host); }
    if (box.textContent !== text) { box.textContent = text; rareFont(ui.ctx, text); size = null; }
    t0 = now;
    anim(box, [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 110 });
  }

  function place(match, hud, me) {
    const M = ui.ctx.chars && ui.ctx.chars.markers, k = M && M.list && M.list[me.id], g = k && k.group ? k.group.position : me, help = hud.help, u = hud.u || 1;
    const foot = hud._toScreen(g.x, 0, g.z);
    if (!foot || !foot.on) return false;
    const fy = foot.y, tag = help && help._meBox && help._meBox(M, hud, 0) ? help._mb : null, head = hud._toScreen(g.x, (me.y || 0) + 2.1, g.z);
    if (size !== u) { size = u; w = box.offsetWidth || 90; h = box.offsetHeight || 22; }
    const W = hud.W || 1280, x = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, head.x));
    // 이름표가 머리 위면 그 위, 발밑이면 그 아래. 위가 점수판에 닿으면 발밑으로
    const low = tag && (tag.y0 + tag.y1) / 2 > fy;
    let y = low ? tag.y1 + 3 * u : (tag ? tag.y0 : head.y) - 3 * u - h;
    if (y < 84 * u) y = fy + 16 * u;
    const R = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h }, hit = (b) => b.x0 < R.x1 && b.x1 > R.x0 && b.y0 < R.y1 && b.y1 > R.y0;
    const words = ui.ctx.fx && ui.ctx.fx.screen;
    if (words && words.wordTop && words.wordTop(R.x0, R.x1, R.y0, R.y1) < Infinity) return false;
    if (hud.notices) for (const b of hud.notices.boxes) if (b.was && hit(b)) return false;
    if (help) for (const z of help.zones) if (hit(z)) return false;
    box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 0)`;
    const b = help && help.ballBox;
    box.classList.toggle('hud-ace-dim', !!b && b.on && hit(b));
    return true;
  }

  return {
    sync(match, hud, host) {
      const me = hud && hud.meId >= 0 ? match.players[hud.meId] : null, A = me && ui.ctx.chars && ui.ctx.chars.actors && ui.ctx.chars.actors[me.id], st = A && A.st;
      if (!st || !host) { this.end(); return; }
      const now = match.tick, dt = tick < 0 || now < tick ? 0 : now - tick;
      if (now < tick) { t0 = -1; last = -1e9; fresh = true; }                    // 경기를 다시 시작했다
      tick = now;
      const live = match.phase === 'play' && !match.cine && !match.clash, own = match.ball.owner >= 0 ? match.players[match.ball.owner] : null;
      if (own && own.team !== me.team) fresh = true;
      run = live && own === me && me.state === 'move' && Math.hypot(me.vx, me.vz) > S.speed ? run + dt : 0;
      const aim = (me.state === 'charge' || me.state === 'kick') && me.sub === 'shot';
      if (!aim) shot = false;
      else if (live && !shot && (me.state === 'kick' || me.stateTick >= S.charge)) { shot = true; show(host, nameOf(st.shot), now); }
      if (fresh && run >= S.run && now - last > S.rest) { fresh = false; last = now; show(host, nameOf(st.drib), now); }
      if (!box) return;
      const on = live && t0 >= 0 && now - t0 < S.show && place(match, hud, me);
      box.classList.toggle('hud-hidden', !on);
    },
    end() { if (box) box.remove(); box = null; tick = t0 = -1; fresh = true; run = 0; last = -1e9; shot = false; size = null; },
  };
}
