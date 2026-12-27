// src/gfx/fx/screen.js — 화면 2D 층 #hk-fx2d (ARCHITECTURE 12.4 · 20.9절). 담당 gfx-fx. 모양은 css/fx2d.css (fx2d- 머리말).
//# allFunctionsCalledOnLoad
// 번쩍임(두 단 이어 붙이기) · 회색 판(freeze 의 낮은 품질) · 붓 획 · 색이 돌아오는 쓸기 · 집중선 · 위아래 검은 띠 · 붓글씨 의성어.
// 시간은 실제 시간(frame.dt). 값이 바뀔 때만 style 을 고친다. DOM 이 없으면(노드) 모두 빈 동작이다.

import { BALANCE } from '../../data/index.js';
import { fz } from '../../core/textzoom.js';
import { TICK, OVER_PLAYERS, clamp, rnd } from './elements.js';

// 의성어는 한 번에 하나 (F-27): 높은 등급이 떠 있으면 낮은 것은 버리고, 같거나 높으면 갈아 끼운다.
const ONO_POOL = 1;
const ONO_GLYPH = 0.88;     // 글자 높이 ÷ font-size (붓글씨 제목 글꼴의 대략)
const ONO_HEIGHT = (BALANCE.feel && BALANCE.feel.onoHeight) || { C: 0.045, B: 0.054, A: 0.074, S: 0.104 };   // 글자 높이 ÷ 화면 높이
const ONO_LIFE = (BALANCE.feel && BALANCE.feel.onoLifeSec) || 0.37;
// 글자는 공을 가리지 않는다: 글자 상자와 공의 가운데 사이를 이만큼 비운다 (px, 화면 높이 720 기준). 필살 공이 나는 동안은 더 넓게
const ONO_CLEAR = 26, ONO_CLEAR_SPECIAL = 58;
const ONO_SIDES = Object.freeze([[0, -1], [-1, 0], [1, 0], [0, 1]]);

function div(parent, cls) {
  const el = document.createElement('div');
  el.className = cls;
  parent.appendChild(el);
  return el;
}

function set(el, prop, v) {
  const k = '__fx_' + prop;
  if (el[k] !== v) { el[k] = v; el.style[prop] = v; }
}

function show(el, on) { set(el, 'display', on ? 'block' : 'none'); }

export class Screen2D {
  constructor(root) {
    this.root = root && typeof document !== 'undefined' ? root : null;
    this.fl = { color: '#FFFFFF', alpha: 0, t: 0, dur: 0, next: null, edge: false };
    this.sl = { on: false, k: 0, color: '#FFFFFF', x: 50, y: 50, acc: 0 };
    this.lb = { k: 0, target: 0, rate: 4 };
    this.pl = { t: 0, dur: 0, alpha: 0.6 };
    this.st = { t: 1, dur: 0.6 };
    this.sw = { t: 1, dur: 0.35 };
    this.jd = { t: 1, dur: 0.25 };
    this.sh = { t: 1, dur: 0.3, x: 0, y: 0, ang: 0, ink: 0 };
    this.onos = [];
    this._scr = { x: 0, y: 0 };
    this._order = [];
    this._placed = Array.from({ length: ONO_POOL }, () => ({ x: 0, y: 0, w: 0, h: 0 }));
    this.placedN = 0;
    this.onoSeq = 0;
    this.ball = { on: false, special: false, x: 0, y: 0, z: 0, sx: 0, sy: 0, vx: 0, vy: 0, seen: false };   // 비켜 갈 공 (Fx.update 가 채운다)
    if (!this.root) return;
    this.flashEl = div(this.root, 'fx2d-flash');
    this.plateEl = div(this.root, 'fx2d-plate');
    this.sweepEl = div(this.root, 'fx2d-sweep');
    this.strokeEl = div(this.root, 'fx2d-stroke');
    this.inkEl = div(this.root, 'fx2d-ink');
    this.slashEl = div(this.root, 'fx2d-slash');
    div(this.slashEl, 'fx2d-slash-in');
    this.speedEl = div(this.root, 'fx2d-speed');
    this.judderEl = div(this.root, 'fx2d-judder');
    this.lbTop = div(this.root, 'fx2d-bar fx2d-bar-top');
    this.lbBot = div(this.root, 'fx2d-bar fx2d-bar-bot');
    this._solo = null;
    for (let i = 0; i < ONO_POOL; i++) this.onos.push({ el: div(this.root, 'fx2d-ono'), text: '', t: 0, life: 0, x: 0, y: 0, z: 0, rot: 0, scale: 1, seq: 0, rank: 0, frac: ONO_HEIGHT.B, side: -1 });
  }

  /** edge = 가장자리만 번쩍인다 ('번쩍임 줄이기'의 흰 섬광 — F-33) */
  flash(color, alpha, frames, edge = false) {
    const f = this.fl;
    const cur = f.dur > 0 ? f.alpha * Math.max(0, 1 - f.t / f.dur) : 0;
    if (alpha < cur) return;
    f.color = color || '#FFFFFF'; f.alpha = clamp(alpha, 0, 1); f.t = 0; f.dur = Math.max(1, frames || 4) * TICK; f.next = null;
    f.edge = !!edge;
  }

  /** 지금 번쩍임을 그대로 들고 있다가 (color, alpha, frames) 로 이어 간다 — flash 임팩트의 둘째 단 */
  chain(color, alpha, frames) {
    const f = this.fl;
    if (!(f.dur > 0)) return;
    f.next = { color, alpha, frames };
  }

  /** 첫 번쩍임(c1, a1, f1 프레임)을 그대로 들고 있다가 두 번째(c2, a2, f2)로 이어 간다 — flash 임팩트 */
  flashSeq(c1, a1, f1, c2, a2, f2) {
    const f = this.fl;
    f.color = c1 || '#FFFFFF'; f.alpha = clamp(a1, 0, 1); f.t = 0; f.dur = Math.max(1, f1) * TICK;
    f.next = { color: c2, alpha: a2, frames: f2 };
  }

  /** 회색 판 seconds 초 (freeze 의 낮은 품질 대체: α alpha) */
  plate(seconds, alpha = 0.6) { this.pl.t = 0; this.pl.dur = seconds; this.pl.alpha = alpha; }

  /** 색이 왼쪽에서 오른쪽으로 돌아오는 쓸기 (freeze 의 끝) */
  sweep(color, seconds = 0.35) {
    if (!this.root) return;
    this.sw.t = 0; this.sw.dur = seconds;
    set(this.sweepEl, 'background', `linear-gradient(90deg, rgba(0,0,0,0) 0%, ${color} 45%, rgba(255,255,255,0.9) 50%, ${color} 55%, rgba(0,0,0,0) 100%)`);
  }

  /** 붓 획: 화면을 가로지르는 c1 의 굵은 먹선 (at = 화면 자리 {x,y} px) */
  stroke(color, at, seconds = 0.6) {
    if (!this.root) return;
    this.st.t = 0; this.st.dur = seconds;
    // 가운데의 흰 결 하나와 붓털이 갈라진 가는 줄 위에 색: 판판한 띠가 아니라 획으로 보인다 (모양은 css/fx2d.css 의 clip-path)
    set(this.strokeEl, 'background', `linear-gradient(180deg, rgba(255,255,255,0) 34%, rgba(255,255,255,0.75) 47%, rgba(255,255,255,0) 58%), repeating-linear-gradient(181deg, rgba(0,0,0,0) 0 5px, rgba(0,0,0,0.16) 6px 7px), linear-gradient(90deg, rgba(0,0,0,0) 0%, ${color} 26%, ${color} 62%, rgba(0,0,0,0) 100%)`);
    const h = this.root.clientHeight || 720;
    set(this.strokeEl, 'top', `${clamp(at ? (at.y / h) * 100 - 3 : 40, 5, 80).toFixed(1)}%`);
  }

  /** 금박 붓 획 (퍼펙트 슛 — F-03): 화면 자리 at 에서 angle(라디안, 화면 좌표) 쪽으로 한 획을 긋는다. 굵게 눌러 시작해 끝이 갈라지며 빠지고,
   *  꼬리부터 마르듯 사라진다. ink = 그 동안 화면 가장자리를 먹빛으로 눌러 금빛이 서게 한다 (0 이면 끔). 실제 시간으로 흐른다 (정지 중에도 그어진다) */
  slash(at, angle = 0, seconds = 0.3, ink = 0.5) {
    if (!this.root || !at) return;
    const s = this.sh;
    s.t = 0; s.dur = Math.max(0.1, seconds); s.x = at.x; s.y = at.y; s.ang = angle; s.ink = clamp(ink, 0, 1);
    const w = this.root.clientWidth || 1280, h = this.root.clientHeight || 720;
    this.inkEl.style.setProperty('--fx-x', `${clamp((at.x / w) * 100, 0, 100).toFixed(1)}%`);
    this.inkEl.style.setProperty('--fx-y', `${clamp((at.y / h) * 100, 0, 100).toFixed(1)}%`);
  }

  /** 화면 아래쪽 1/3 의 짧은 세로 떨림 (crack 임팩트) */
  judder(seconds = 0.25) { this.jd.t = 0; this.jd.dur = seconds; }

  speed(on, opts) {
    const s = this.sl;
    s.on = !!on;
    if (opts) {
      if (opts.color) s.color = opts.color;
      if (typeof opts.x === 'number') s.x = clamp(opts.x <= 1 ? opts.x * 100 : opts.x, 0, 100);
      if (typeof opts.y === 'number') s.y = clamp(opts.y <= 1 ? opts.y * 100 : opts.y, 0, 100);
    }
  }

  letterbox(on, seconds) {
    this.lb.target = on ? 1 : 0;
    this.lb.rate = 1 / Math.max(0.05, typeof seconds === 'number' ? seconds : 0.25);
  }

  ono(text, x, y, z, opts) {
    if (!this.root) return;
    const rank = (opts && opts.rank) || 0, solo = this._solo;
    if (solo && solo.life > 0 && rank < solo.rank) return;                       // 혼자 서는 글자(도전 모드의 기술)가 떠 있다: 다른 말은 겹치지 않는다
    // 같은 글자가 가까이에 아직 떠 있으면 그것을 다시 띄운다 — 잇단 타격에 의성어가 겹쳐 찍히지 않게
    let slot = this.onos.find((o) => o.life > 0 && o.text === text && Math.hypot(o.x - x, o.z - z) < 2.5);
    if (!slot) {
      slot = this.onos[0];
      for (const o of this.onos) { if (o.life <= 0) { slot = o; break; } if (o.t > slot.t) slot = o; }
    }
    if (slot.life > 0 && slot.t < slot.life * 0.6 && rank < slot.rank) return;   // 더 높은 등급이 막 떴다 — 낮은 것은 버린다
    slot.text = text;
    slot.el.textContent = text;
    set(slot.el, 'color', (opts && opts.color) || '#FFF3C4');
    slot.t = 0; slot.life = (opts && opts.life) || ONO_LIFE; slot.x = x; slot.y = y; slot.z = z;
    slot.rot = rnd(-9, 9); slot.scale = (opts && opts.scale) || 1;
    slot.rank = rank;
    slot.frac = (opts && opts.frac) || ONO_HEIGHT[(opts && opts.tier) || 'B'] || ONO_HEIGHT.B;      // 등급마다 제 크기 (BALANCE.feel.wordSize), 없으면 무게(tier)의 크기
    slot.seq = ++this.onoSeq;
    slot.side = -1;
    if (opts && opts.solo) { this._solo = slot; for (const o of this.onos) if (o !== slot && o.life > 0) { o.life = 0; show(o.el, false); } }
  }

  /** 혼자 선 글자를 0.1초 안에 걷는다 (골이 났다: 큰 글자의 자리다) */
  hushSolo() { const o = this._solo; if (o && o.life > 0) o.life = Math.min(o.life, o.t + 0.1); }

  /** 지금 떠 있는 의성어의 수 (화면의 글자 수를 세는 ui 가 읽는다) */
  words() { let n = 0; for (const o of this.onos) if (o.life > 0) n++; return n; }

  /** 상자에 닿는 의성어의 위쪽 끝 y (닿는 것이 없으면 Infinity). 뗀 슛 게이지가 '뻥!' 위로 비켜설 때 읽는다 (ui/hudhelp.js) */
  wordTop(x0, x1, y0, y1) {
    let top = Infinity;
    for (let i = 0; i < this.placedN; i++) {
      const p = this._placed[i], hh = p.h * 0.6;
      if (p.x + p.w / 2 > x0 && p.x - p.w / 2 < x1 && p.y + hh > y0 && p.y - hh < y1) top = Math.min(top, p.y - hh);
    }
    return top;
  }

  /** 비켜 갈 공의 화면 자리와 흐르는 방향 */
  _trackBall(stage) {
    const b = this.ball;
    if (!b.on || !stage || !stage.worldToScreen || !stage.worldToScreen(b, this._scr)) { b.seen = false; return; }
    const x = this._scr.x, y = this._scr.y;
    if (b.seen) { b.vx += (x - b.sx - b.vx) * 0.4; b.vy += (y - b.sy - b.vy) * 0.4; } else { b.vx = 0; b.vy = 0; }
    b.sx = x; b.sy = y; b.seen = true;
  }

  /** 글자 상자(가운데 x, y · 반폭 hw · 반높이 hh)가 공에 닿으면 비켜 세운다. 한 번 고른 쪽은 그 글자가 사라질 때까지 지킨다 */
  _dodge(o, pt, hw, hh, W, H) {
    const b = this.ball;
    if (!b.seen) return;
    const c = (b.special ? ONO_CLEAR_SPECIAL : ONO_CLEAR) * (H / 720);
    if (Math.abs(pt.x - b.sx) >= hw + c || Math.abs(pt.y - b.sy) >= hh + c) return;
    if (o.side < 0) {
      const v = Math.hypot(b.vx, b.vy);
      let best = Infinity;
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = ONO_SIDES[i];
        const x = dx ? b.sx + dx * (hw + c) : pt.x, y = dy ? b.sy + dy * (hh + c) : pt.y;
        const out = x < hw || x > W - hw || y < hh || y > H - hh;
        const ahead = v > 0.5 ? Math.max(0, (dx * b.vx + dy * b.vy) / v) : 0;      // 공이 가는 쪽은 피한다 (곧 다시 덮인다)
        const cost = Math.abs(x - pt.x) + Math.abs(y - pt.y) + (out ? 4000 : 0) + ahead * 600;
        if (cost < best) { best = cost; o.side = i; }
      }
    }
    const [dx, dy] = ONO_SIDES[o.side];
    if (dx) pt.x = b.sx + dx * (hw + c);
    if (dy) pt.y = b.sy + dy * (hh + c);
  }

  reset() {
    this.ball.on = this.ball.seen = false;
    this.fl.dur = 0; this.fl.next = null; this.sl.on = false; this.sl.k = 0; this.lb.k = 0; this.lb.target = 0;
    this.pl.dur = 0; this.st.t = this.st.dur; this.sw.t = this.sw.dur; this.jd.t = this.jd.dur;
    for (const o of this.onos) o.life = 0;
    this._solo = null;
    if (this.root) this.update(0, null, true);
  }

  update(dt, stage, force = false) {
    if (!this.root) return;
    // 번쩍임
    const f = this.fl;
    if (f.dur > 0) {
      f.t += dt;
      if (f.t >= f.dur) {
        if (f.next) { const n = f.next; f.next = null; this.flash(n.color, n.alpha, n.frames, f.edge); }
        else f.dur = 0;
      }
    }
    const fa = f.dur > 0 ? f.alpha * (f.next ? 1 : Math.max(0, 1 - f.t / f.dur)) : 0;
    show(this.flashEl, fa > 0.003);
    if (fa > 0.003) {
      set(this.flashEl, 'background', f.color); set(this.flashEl, 'opacity', fa.toFixed(3));
      const edge = f.edge ? 'fx2d-flash fx2d-flash-edge' : 'fx2d-flash';
      if (this.flashEl.__fx_cls !== edge) { this.flashEl.__fx_cls = edge; this.flashEl.className = edge; }
    }
    // 회색 판
    const p = this.pl;
    if (p.dur > 0) { p.t += dt; if (p.t >= p.dur) p.dur = 0; }
    show(this.plateEl, p.dur > 0);
    if (p.dur > 0) set(this.plateEl, 'opacity', p.alpha.toFixed(2));
    // 색 쓸기
    const w = this.sw;
    if (w.t < w.dur) {
      w.t += dt;
      const u = clamp(w.t / w.dur, 0, 1);
      show(this.sweepEl, u < 1);
      set(this.sweepEl, 'transform', `translateX(${(-100 + 200 * u).toFixed(1)}%)`);
      set(this.sweepEl, 'opacity', (0.55 * (1 - u * 0.5)).toFixed(3));
    } else if (force) show(this.sweepEl, false);
    // 세로 떨림
    const j = this.jd;
    if (j.t < j.dur) {
      j.t += dt;
      const u = clamp(j.t / j.dur, 0, 1);
      show(this.judderEl, u < 1);
      set(this.judderEl, 'opacity', (0.5 * (1 - u)).toFixed(3));
      set(this.judderEl, 'transform', `translateY(${(Math.sin(j.t * 90) * 6 * (1 - u)).toFixed(1)}px)`);
    } else if (force) show(this.judderEl, false);
    // 붓 획
    const s = this.st;
    if (s.t < s.dur) {
      s.t += dt;
      const u = clamp(s.t / s.dur, 0, 1);
      show(this.strokeEl, u < 1);
      set(this.strokeEl, 'opacity', (0.85 * (1 - u * u)).toFixed(3));
      set(this.strokeEl, 'transform', `skewY(-4deg) scaleX(${Math.min(1, u * 5).toFixed(3)})`);
    } else if (force) show(this.strokeEl, false);
    // 금박 붓 획 + 먹빛 가장자리
    const g = this.sh;
    if (g.t < g.dur) {
      g.t += dt;
      const u = clamp(g.t / g.dur, 0, 1);
      const on = u < 1;
      show(this.slashEl, on); show(this.inkEl, on && g.ink > 0);
      if (on) {
        const grow = Math.min(1, u / 0.12), k = 1 - (1 - grow) * (1 - grow) * (1 - grow);   // 두세 프레임에 다 긋는다
        const dry = u < 0.48 ? 0 : (u - 0.48) / 0.52;                                    // 뒤 절반: 꼬리부터 마른다 (공이 떠날 때)
        set(this.slashEl, 'transform', `translate(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px) translateY(-50%) rotate(${g.ang.toFixed(3)}rad) scaleX(${(0.12 + 0.88 * k).toFixed(3)})`);
        set(this.slashEl, 'opacity', (dry > 0.6 ? 1 - (dry - 0.6) / 0.4 : 1).toFixed(3));
        const m = dry > 0 ? `linear-gradient(90deg, rgba(0,0,0,0) ${(dry * 118 - 18).toFixed(1)}%, #000 ${(dry * 118 + 6).toFixed(1)}%)` : 'none';
        set(this.slashEl, 'webkitMaskImage', m); set(this.slashEl, 'maskImage', m);
        if (g.ink > 0) set(this.inkEl, 'opacity', (g.ink * (u < 0.08 ? u / 0.08 : u < 0.45 ? 1 : Math.max(0, 1 - (u - 0.45) / 0.4))).toFixed(3));
      }
    } else if (force) { show(this.slashEl, false); show(this.inkEl, false); }
    // 집중선
    const sl = this.sl;
    const before = sl.k;
    sl.k = clamp(sl.k + (sl.on ? dt * 6 : -dt * 4), 0, 1);
    if (sl.k > 0) {
      sl.acc += dt;
      if (sl.acc > 0.05 || before === 0 || force) {
        sl.acc = 0;
        const a0 = rnd(0, 6).toFixed(1);
        set(this.speedEl, 'background', `repeating-conic-gradient(from ${a0}deg at ${sl.x}% ${sl.y}%, rgba(255,255,255,0) 0deg 2.6deg, ${sl.color} 2.9deg 3.3deg, rgba(255,255,255,0) 3.6deg 7.5deg)`);
        const mask = `radial-gradient(circle at ${sl.x}% ${sl.y}%, rgba(0,0,0,0) 30%, rgba(0,0,0,1) 78%)`;
        set(this.speedEl, 'maskImage', mask);
        set(this.speedEl, 'webkitMaskImage', mask);
      }
      show(this.speedEl, true);
      set(this.speedEl, 'opacity', (sl.k * OVER_PLAYERS).toFixed(3));
    } else if (before > 0 || force) show(this.speedEl, false);
    // 검은 띠
    const lb = this.lb;
    if (lb.k !== lb.target || force) {
      lb.k = lb.target > lb.k ? Math.min(lb.target, lb.k + dt * lb.rate) : Math.max(lb.target, lb.k - dt * lb.rate);
      const h = `${(lb.k * 11).toFixed(2)}%`;
      set(this.lbTop, 'height', h); set(this.lbBot, 'height', h);
    }
    // 의성어: 먼저 난 것부터 놓고, 뒤에 난 것이 겹치면 위로 쌓는다. 화면 가장자리 밖으로 나가지 않게 당긴다
    const order = this._order;
    order.length = 0;
    for (const o of this.onos) {
      if (o.life <= 0) { if (force) show(o.el, false); continue; }
      o.t += dt;
      if (o.t >= o.life) { o.life = 0; show(o.el, false); continue; }
      order.push(o);
    }
    order.sort((a, b) => a.seq - b.seq);
    const W = stage && stage.size && stage.size.w ? stage.size.w : 1280;
    const H = stage && stage.size && stage.size.h ? stage.size.h : 720;
    let placed = 0;
    this._trackBall(stage);
    for (const o of order) {
      const scr = this._scr;
      const on = stage && stage.worldToScreen ? stage.worldToScreen(o, scr) : false;
      if (!on) { show(o.el, false); continue; }
      const u = o.t / o.life;
      const pop = u < 0.12 ? 0.4 + (u / 0.12) * 0.85 : u < 0.22 ? 1.25 - ((u - 0.12) / 0.1) * 0.25 : 1;
      // 글자 크기는 화면 높이에 비례 (등급별 — B 5.4% · A 7.4% · S 10.4%, 하한 4 · 6 · 10%)
      const font = Math.round((o.frac * H) / ONO_GLYPH);
      set(o.el, 'fontSize', fz(font) + 'px');
      const w = Math.max(2, o.text.length) * font * 0.95 * o.scale, h = font * 1.1 * o.scale;
      let x = scr.x, y = scr.y - u * 30;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < placed; i++) {
          const p = this._placed[i];
          if (Math.abs(p.x - x) < w && Math.abs(p.y - y) < h) y = p.y - h;
        }
      }
      x = Math.min(Math.max(x, w * 0.55), W - w * 0.55);
      y = Math.min(Math.max(y, h * 0.9), H - h * 0.9);
      scr.x = x; scr.y = y;
      this._dodge(o, scr, w * 0.5, h * 0.5, W, H);
      x = Math.min(Math.max(scr.x, w * 0.5), W - w * 0.5);
      y = Math.min(Math.max(scr.y, h * 0.5), H - h * 0.5);
      const q = this._placed[placed]; q.x = x; q.y = y; q.w = w; q.h = h; placed += 1;
      show(o.el, true);
      set(o.el, 'opacity', (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3).toFixed(3));
      set(o.el, 'transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${o.rot.toFixed(1)}deg) scale(${(pop * o.scale).toFixed(3)})`);
    }
    this.placedN = placed;
  }

  dispose() {
    if (!this.root) return;
    for (const el of [this.flashEl, this.plateEl, this.sweepEl, this.strokeEl, this.inkEl, this.slashEl, this.speedEl, this.judderEl, this.lbTop, this.lbBot, ...this.onos.map((o) => o.el)]) el.remove();
    this.root = null;
  }
}
