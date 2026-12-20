// src/ui/touch.js — 터치 패드 (ARCHITECTURE 12.6 · 17.5 · 20.12절, GDD 17.2). 담당 ui.
// 왼쪽 45% 의 떠 있는 가상 스틱 + 오른쪽 엄지 호의 단추 여섯(A 패스·타격 / B 슛·태클 / C 회피 / S 필살기 / 궁극기 / 전환).
// 입력은 Pointer Events 로만 받고(17.5절), 바뀔 때마다 그리고 렌더 프레임마다 ctx.input.setTouch() 에 넣는다.
// 스프린트는 스틱을 미는 거리로: setTouch 의 길이가 BALANCE.input.autoSprintThreshold 이상이면 input.sample('touch') 가 sprint 를 켠다.
// 단추의 글자 · 빛 · 연타 맥박은 team.hint 에서, S 위의 타이밍 고리는 match.prompt 에서 읽는다 (읽기만 — 20.13절).
//
// 손가락: 포인터 넷까지(스틱 하나 + 단추 셋), 다섯째부터 버린다. 단추 구역은 한 판이 받아 손가락 자리로 단추를 고르므로,
// 한 손가락이 단추에서 단추로 미끄러지면 앞 단추는 뗌 · 새 단추는 누름이다 (20.12절).
// 연출 단계(intro · goal · halftime)에서 단추 밖을 누르면 그 틱의 a 누름으로 넣는다 (20.12절의 건너뛰기).
// 부록 B.5 (FOOTBALL2): 조종 선수가 공을 가졌을 때 A 는 바로 보내지 않고 손가락을 본다 — 짧게 톡 = 패스(a), BALANCE.input.touch.lobHoldTicks
//   넘게 누르고 있으면 그때부터 로빙(lob, 누른 길이 = 거리), 위로 밀면 스루(through). 공이 없을 때의 A 는 그대로 a (선수 바꾸기 · 타격 · 헤딩).
//   B 를 누른 채 손가락을 밀면 위 = 칩슛 · 옆 = 감아차기 (shotMod). A(공을 가졌을 때) · B 를 누른 손가락은 다른 단추로 미끄러지지 않는다.
//   달리기 단추(누르고 있기)를 더했다 — 스틱을 끝까지 미는 자동 달리기도 그대로 있다.
//
// 계약과 다름: 12.6절은 "ctx.input.lastDevice === 'touch' 일 때만 보인다" 고 하지만, 경기의 사람 장치가 'touch' 가 아니면
//   패드가 보내는 명령을 아무도 읽지 않고(sample('touch') 를 부르지 않는다), 'touch' 면 첫 손가락이 닿기 전에도 보여야 어디를 누를지 안다.
//   그래서 "이 경기의 사람 장치가 'touch'" 일 때 보이고, ?touch=1 이면 늘(관전 경기에서도 — 배치 확인용), ?touch=0 이면 늘 숨긴다.
// 계약과 다름: GDD 17장의 크기는 높이 720 기준 비례(--hk-scale)지만, 폰 가로(높이 390 안팎)에서는 A 단추가 45 px 로 엄지보다 작아진다.
//   그래서 터치 패드만 배율에 바닥 0.72 를 둔다 (설정의 크기 80–130% 는 그 위에 곱한다).

import { BALANCE } from '../data/index.js';
import { t } from './text.js';

const TOUCH = BALANCE.touch;
const GKP = BALANCE.special.gkPrompt;
const MAX_POINTERS = 4;
const SCALE_FLOOR = 0.72;
const HIT_SLOP = 1.18;                 // 단추의 둥근 판정은 그림보다 18% 넓다
const RUMBLE_MS = 12;
const SKIP_PHASES = new Set(['intro', 'goal', 'halftime']);
// 손가락이 없을 때 흐린 스틱을 보여 줄 자리 (720 기준 px, 가운데). 아래는 HUD 의 조종 선수 카드(왼쪽 아래) 위로 — 140 이면
// 가로 폰(844 × 390 · 932 × 430)에서 고리 아래쪽이 카드 윗변을 덮었다.
const STICK_HOME = { left: 150, bottom: 196 };

/** 단추 표: 열쇠(setTouch 의 칸) · BALANCE.touch.buttons 의 이름 · hint 의 칸 · 단추 글자 */
export const TOUCH_BUTTONS = Object.freeze([
  { key: 'a', cfg: 'A', hint: 'a', letter: 'A', fallback: 'hint.pass' },
  { key: 'b', cfg: 'B', hint: 'b', letter: 'B', fallback: 'hint.shoot' },
  { key: 'c', cfg: 'C', hint: 'c', letter: 'C', fallback: 'hint.dodge' },
  { key: 's', cfg: 'S', hint: 's', letter: 'S', fallback: 'hint.spShot' },
  { key: 'ult', cfg: 'ultimate', hint: 'ult', letter: 'O', fallback: 'hud.ult' },
  { key: 'switch', cfg: 'switchPlayer', hint: 'sw', letter: '', fallback: 'hud.switch' },
  { key: 'sprint', cfg: 'sprint', hint: null, letter: '', fallback: 'touch.run' },
]);
const TIN = BALANCE.input.touch;
/** 단추 자리: BALANCE.touch.buttons (달리기는 BALANCE.input.touch.sprintButton) */
const buttonCfg = (B) => TOUCH.buttons[B.cfg] || (B.key === 'sprint' ? TIN.sprintButton : null);
const LOB_HOLD_MS = (TIN.lobHoldTicks * 1000) / 60;
const GAUGE_RING_PX = TIN.hud.gauge.ring.widthPx;
const GAUGE_WHITE_TO = TIN.hud.gauge.whiteTo;
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function neutralState() {
  return { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, switch: false, sprint: false, lob: false, through: false, shotMod: null };
}

/**
 * 스틱의 순수 계산: 손가락이 기준점에서 (dx, dy) CSS px 벗어남, 반지름 r → { mx, mz, len, kx, ky }.
 * mx 오른쪽 +, mz 아래 + (화면 아래 = 세계 +Z, 6.1절). 길이는 0…1 이고 중립 구간(deadzoneFrac) 안이면 0.
 * 길이를 다시 늘리지 않는다 — "92% 밀면 스프린트" 가 손가락의 거리 그대로 맞게. kx, ky 는 손잡이를 그릴 자리(반지름 안으로 자른 px).
 */
export function stickVector(dx, dy, r, deadzoneFrac = TOUCH.stick.deadzoneFrac) {
  const d = Math.hypot(dx, dy);
  const R = Math.max(1, r);
  const k = d > R ? R / d : 1;
  const kx = dx * k, ky = dy * k;
  const len = Math.min(1, d / R);
  if (!(len >= deadzoneFrac) || d < 1e-6) return { mx: 0, mz: 0, len: 0, kx, ky };
  return { mx: (dx / d) * len, mz: (dy / d) * len, len, kx, ky };
}

/** 단추 판정: rects = [{ key, cx, cy, r, live }] 에서 (x, y) 를 덮는 가장 가까운 것의 key, 없으면 null */
export function hitButton(rects, x, y, slop = HIT_SLOP) {
  let best = null, bestD = Infinity;
  for (const b of rects) {
    if (!b || !b.live) continue;
    const d = Math.hypot(x - b.cx, y - b.cy);
    if (d <= b.r * slop && d / b.r < bestD) { bestD = d / b.r; best = b.key; }
  }
  return best;
}

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

function setText(e, v) {
  const s = String(v);
  if (e.__t !== s) { e.__t = s; e.textContent = s; }
}

function toggle(e, cls, on) {
  const k = '__c_' + cls;
  if (e[k] !== on) { e[k] = on; e.classList.toggle(cls, on); }
}

function setVar(e, name, v) {
  const k = '__v_' + name;
  if (e[k] !== v) { e[k] = v; e.style.setProperty(name, v); }
}

/** 터치 패드. UI 가 하나 만든다: ui.touch = { setVisible(bool), relayout() } (12.6절) + 시험용 상태 읽기 */
/** 터치 기기(거친 포인터)이면서 세로인가 — main.js 의 가로 돌리기 덮개와 같은 규칙. portrait 가 null 이면 화면에서 잰다 */
function portraitTouch(portrait) {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !window.matchMedia) return false;
  const coarse = (navigator.maxTouchPoints || 0) > 0 && window.matchMedia('(pointer: coarse)').matches;
  const p = portrait == null ? window.matchMedia('(orientation: portrait)').matches : !!portrait;
  return coarse && p;
}

export class Touch {
  constructor(ctx, ui) {
    this.ctx = ctx;
    this.ui = ui;
    this.allowed = true;             // setVisible(false) 로 밖에서 끌 수 있다
    this.inMatch = false;
    this.portrait = portraitTouch(null);   // 세로 폰: main.js 의 '가로로 돌려 주세요' 덮개가 덮는 동안 패드를 숨긴다
    this.visible = false;
    this.root = null;
    this.state = neutralState();
    this.pointers = new Map();       // pointerId → { kind: 'stick'|'btn'|'none', key, skip }
    this.holds = { a: 0, b: 0, c: 0, s: 0, ult: 0, switch: 0, sprint: 0 };
    this.lobHolds = 0;               // 공을 가진 A 를 길게 눌러 로빙이 된 손가락 수
    this.pulse = { a: false, through: false };   // 한 번만 보낼 누름 (톡 친 패스 · 스루)
    this.skipA = 0;                  // 건너뛰기 누름을 붙들고 있는 손가락 수
    this.stick = { id: -1, x0: 0, y0: 0, r: 60 };
    this.rects = [];
    this.rectsDirty = true;
    this.btn = {};
    this.raf = 0;
    this.offs = [];
    this.lastHintTeam = -1;
    this._build();
    this._wire();
  }

  // ── 12.6절의 겉 ──

  setVisible(on) {
    this.allowed = !!on;
    this._updateVisible();
  }

  relayout() {
    if (!this.root) return;
    const s = this.ctx.settings && this.ctx.settings.touch ? this.ctx.settings.touch : {};
    const size = clamp(Number(s.size) || 1, TOUCH.sizeScale[0], TOUCH.sizeScale[1]);
    const opacity = clamp(Number(s.opacity ?? TOUCH.opacity) || TOUCH.opacity, 0.2, 1);
    setVar(this.root, '--tp-size', String(size));
    setVar(this.root, '--tp-floor', String(SCALE_FLOOR));
    setVar(this.root, '--tp-opacity', String(opacity));
    setVar(this.root, '--tp-press', String(TOUCH.pressScale));
    setVar(this.root, '--tp-zone', (TOUCH.stick.zoneWidthFrac * 100).toFixed(2) + '%');
    setVar(this.root, '--tp-stick-r', String(TOUCH.stick.radius));
    setVar(this.root, '--tp-home-l', String(STICK_HOME.left));
    setVar(this.root, '--tp-home-b', String(STICK_HOME.bottom));
    for (const B of TOUCH_BUTTONS) {
      const c = buttonCfg(B);
      const e = this.btn[B.key];
      if (!c || !e) continue;
      setVar(e.el, '--tp-d', String(c.size));
      setVar(e.el, '--tp-r', String(c.right));
      setVar(e.el, '--tp-b', String(c.bottom));
    }
    this.rectsDirty = true;
  }

  /** 시험 · 디버그용: 지금 보이는가, 지금 넣고 있는 상태, 단추의 화면 자리 (CSS px, 창 기준) */
  info() {
    this._measure();
    return {
      visible: this.visible,
      state: { ...this.state },
      pointers: this.pointers.size,
      stick: this._stickRect(),
      buttons: Object.fromEntries(this.rects.map((r) => [r.key, { x: r.cx, y: r.cy, r: r.r, live: r.live }])),
    };
  }

  dispose() {
    this._stopFrames();
    for (const off of this.offs) off();
    this.offs = [];
    this._releaseAll();
    if (this.root) { this.root.remove(); this.root = null; }
  }

  // ── 만들기 ──

  _build() {
    const host = this.ctx.dom && this.ctx.dom.touch;
    if (!host || typeof document === 'undefined') return;
    const R = el('div', 'tp-root', host);
    R.hidden = true;
    this.root = R;
    this.zoneStick = el('div', 'tp-zone tp-zone-stick', R);
    this.zoneBtns = el('div', 'tp-zone tp-zone-btns', R);
    const st = el('div', 'tp-stick tp-idle', this.zoneStick);
    this.stickEl = st;
    el('div', 'tp-stick-ring', st);
    this.knob = el('div', 'tp-stick-knob', st);
    for (const B of TOUCH_BUTTONS) {
      const b = el('div', 'tp-btn tp-btn-' + B.key, this.zoneBtns);
      b.dataset.key = B.key;
      const face = el('div', 'tp-btn-face', b);
      const letter = el('span', 'tp-btn-letter', face, B.letter);
      if (B.key === 'switch') { letter.classList.add('tp-btn-swicon'); el('i', 'tp-sw-a', letter); el('i', 'tp-sw-b', letter); }
      const label = el('span', 'tp-btn-label', face, t(B.fallback));
      const entry = { el: b, face, letter, label };
      if (B.key === 'b') entry.gauge = el('div', 'tp-gauge tp-off', b);   // 슛 게이지 고리 (FOOTBALL2 4.5 — 엄지가 머리 위 막대를 가려도 보이게)
      if (B.key === 's') {
        const dots = el('div', 'tp-ki', face);
        entry.dots = [0, 1, 2].map(() => el('i', 'tp-ki-dot', dots));
        entry.ring = el('div', 'tp-ring tp-off', b);
        entry.ringWin = el('div', 'tp-ring-win', entry.ring);
        entry.ringLine = el('div', 'tp-ring-line', entry.ring);
      }
      this.btn[B.key] = entry;
    }
    this.relayout();
  }

  _wire() {
    if (!this.root) return;
    const opts = { passive: false };
    for (const z of [this.zoneStick, this.zoneBtns]) {
      z.addEventListener('pointerdown', (ev) => this._down(ev, z), opts);
      z.addEventListener('pointermove', (ev) => this._move(ev), opts);
      z.addEventListener('pointerup', (ev) => this._up(ev), opts);
      z.addEventListener('pointercancel', (ev) => this._up(ev), opts);
      z.addEventListener('lostpointercapture', (ev) => this._up(ev), opts);
      z.addEventListener('contextmenu', (ev) => ev.preventDefault());
    }
    const bus = this.ctx.bus;
    if (bus) {
      this.offs.push(bus.on('match', (ev) => this._onMatch(ev)));
      this.offs.push(bus.on('resize', (ev) => { this._onResize(ev); }));
      this.offs.push(bus.on('settings', (ev) => { if (!ev || ev.key === 'touch' || ev.key === undefined) this.relayout(); }));
      this.offs.push(bus.on('pause', (ev) => { if (ev && ev.paused) this._releaseAll(); }));
      this.offs.push(bus.on('input:device', () => this._updateVisible()));
    }
    if (typeof window !== 'undefined') {
      const onBlur = () => this._releaseAll();
      window.addEventListener('blur', onBlur);
      this.offs.push(() => window.removeEventListener('blur', onBlur));
    }
  }

  // ── 보이기 ──

  _onMatch(ev) {
    const phase = ev && ev.phase;
    if (phase === 'begin') this.inMatch = true;
    else if (phase === 'load' || phase === 'end') this.inMatch = false;
    else return;
    this._releaseAll();
    this.lastHintTeam = -1;
    this._updateVisible();
  }

  /** main.js 의 resize 소식 { w, h, dpr, portrait }. 덮개 규칙(터치 기기 + 세로)과 같게 숨긴다 */
  _onResize(ev) {
    const portrait = portraitTouch(ev && ev.portrait);
    if (portrait !== this.portrait) { this.portrait = portrait; this._updateVisible(); }
    this.relayout();
  }

  _humanTouchTeam(m) {
    const humans = m && m.cfg && Array.isArray(m.cfg.humans) ? m.cfg.humans : [];
    const h = humans.find((x) => x && x.device === 'touch');
    return h ? h.team : -1;
  }

  _wanted() {
    const p = this.ctx.params || {};
    if (p.touch === false || !this.allowed || !this.inMatch || this.portrait) return false;
    if (p.touch === true) return true;
    return this._humanTouchTeam(this.ctx.match) >= 0;
  }

  _updateVisible() {
    const on = !!this.root && this._wanted();
    if (on === this.visible) return;
    this.visible = on;
    if (!this.root) return;
    this.root.hidden = !on;
    if (on) { this.relayout(); this._startFrames(); } else { this._releaseAll(); this._stopFrames(); }
  }

  _startFrames() {
    if (this.raf || typeof requestAnimationFrame !== 'function') return;
    const step = () => {
      this.raf = 0;
      if (!this.visible) return;
      this._frame();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  _stopFrames() {
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  // ── 자리 재기 ──

  _measure() {
    if (!this.rectsDirty || !this.root) return;
    this.rectsDirty = false;
    this.rects = TOUCH_BUTTONS.map((B) => {
      const e = this.btn[B.key];
      const r = e ? e.el.getBoundingClientRect() : null;
      if (!r || !(r.width > 0)) return { key: B.key, cx: 0, cy: 0, r: 0, live: false };
      return { key: B.key, cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: r.width / 2, live: !e.el.classList.contains('tp-gone') };
    });
  }

  _stickRect() {
    const r = this.stickEl ? this.stickEl.getBoundingClientRect() : null;
    const z = this.zoneStick ? this.zoneStick.getBoundingClientRect() : null;
    return {
      x: r ? r.left + r.width / 2 : 0, y: r ? r.top + r.height / 2 : 0, r: this.stick.r,
      zone: z ? { left: z.left, top: z.top, right: z.right, bottom: z.bottom } : null,
    };
  }

  /** 스틱의 반지름 (CSS px) = 60 × 패드 배율 */
  _stickRadius() {
    const z = this.zoneStick;
    if (!z || typeof getComputedStyle !== 'function') return TOUCH.stick.radius;
    const k = parseFloat(getComputedStyle(this.stickEl).width) / 2;
    return k > 0 ? k : TOUCH.stick.radius;
  }

  // ── 손가락 ──

  _down(ev, zone) {
    if (!this.visible) return;
    ev.preventDefault();
    if (this.pointers.has(ev.pointerId)) return;
    if (this.pointers.size >= MAX_POINTERS) return;          // 다섯째 손가락부터 버린다 (20.12절)
    try { zone.setPointerCapture(ev.pointerId); } catch { /* 이미 떨어진 손가락 */ }
    const rec = { kind: 'none', key: null, skip: false };
    this.pointers.set(ev.pointerId, rec);
    if (zone === this.zoneStick && this.stick.id < 0) {
      rec.kind = 'stick';
      this._stickStart(ev.pointerId, ev.clientX, ev.clientY);
    } else {
      this._measure();
      const key = zone === this.zoneBtns ? hitButton(this.rects, ev.clientX, ev.clientY) : null;
      if (key) { rec.kind = 'btn'; this._press(rec, key, ev.clientX, ev.clientY); }
    }
    // 연출 단계: 단추 밖 아무 곳이나 누르면 a 누름 (20.12절)
    if (rec.kind !== 'btn' && this._skippable()) { rec.skip = true; this.skipA += 1; }
    this._push();
  }

  _move(ev) {
    const rec = this.pointers.get(ev.pointerId);
    if (!rec) return;
    ev.preventDefault();
    if (rec.kind === 'stick') { this._stickMove(ev.clientX, ev.clientY); this._push(); return; }
    if (rec.kind === 'btn' && (rec.defer || rec.key === 'b' || rec.lob)) { this._swipe(rec, ev.clientX, ev.clientY); this._push(); return; }
    if (rec.kind === 'btn' || rec.kind === 'none') {
      this._measure();
      const key = hitButton(this.rects, ev.clientX, ev.clientY);
      if (key === rec.key) return;
      if (rec.key) this._release(rec);               // 미끄러져 나감: 앞 단추는 뗌
      if (key) { rec.kind = 'btn'; this._press(rec, key, ev.clientX, ev.clientY); }   // 새 단추는 누름
      this._push();
    }
  }

  _up(ev) {
    const rec = this.pointers.get(ev.pointerId);
    if (!rec) return;
    this.pointers.delete(ev.pointerId);
    if (rec.kind === 'stick') this._stickEnd();
    if (rec.key) this._release(rec);
    if (rec.skip) this.skipA = Math.max(0, this.skipA - 1);
    this._push();
  }

  _releaseAll() {
    this.pointers.clear();
    for (const k of Object.keys(this.holds)) this.holds[k] = 0;
    this.skipA = 0;
    this.lobHolds = 0;
    this.pulse.a = false; this.pulse.through = false;
    this.state.shotMod = null;
    this._stickEnd();
    for (const B of TOUCH_BUTTONS) { const e = this.btn[B.key]; if (e) toggle(e.el, 'tp-held', false); }
    this._push(true);
  }

  _press(rec, key, x = 0, y = 0) {
    rec.key = key;
    rec.x0 = x; rec.y0 = y; rec.t0 = nowMs(); rec.defer = false; rec.lob = false;
    // 공을 가진 A: 톡 · 길게 · 위로 밀기를 가릴 때까지 기다린다 (B.5). 그 밖의 A 는 바로 a
    if (key === 'a' && this._ctrlHasBall()) rec.defer = true;
    else this.holds[key] += 1;
    const e = this.btn[key];
    if (e) toggle(e.el, 'tp-held', true);              // 누르는 동안 12% 커진다 (css: --tp-press)
    if (this.ctx.input && typeof this.ctx.input.rumble === 'function') this.ctx.input.rumble(RUMBLE_MS);
  }

  _release(rec) {
    const key = rec.key;
    rec.key = null;
    if (!key) return;
    if (rec.defer) { rec.defer = false; this.pulse.a = true; }          // 톡: 짧은 패스 한 번
    else if (rec.lob) { rec.lob = false; this.lobHolds = Math.max(0, this.lobHolds - 1); }
    else if (!rec.used) this.holds[key] = Math.max(0, this.holds[key] - 1);
    rec.used = false;
    if (key === 'b' && this.holds.b === 0) this.state.shotMod = null;
    const e = this.btn[key];
    let still = this.holds[key] > 0;
    if (key === 'a' && !still) {
      still = this.lobHolds > 0;
      for (const r of this.pointers.values()) if (r !== rec && r.key === 'a') still = true;
    }
    if (e && !still) toggle(e.el, 'tp-held', false);
  }

  /** 공을 가진 A 를 길게 누름: 로빙으로 바꾼다 (프레임마다 _frame 이 본다) */
  _deferTick() {
    if (!this.pointers.size) return;
    const t = nowMs();
    for (const rec of this.pointers.values()) {
      if (rec.defer && t - rec.t0 >= LOB_HOLD_MS) { rec.defer = false; rec.lob = true; this.lobHolds += 1; }
    }
  }

  /** 단추를 누른 채 미는 손가락: 공을 가진 A 를 위로 = 스루, B 를 위 = 칩슛 · 옆 = 감아차기 */
  _swipe(rec, x, y) {
    const dx = x - rec.x0, dy = y - rec.y0;
    const k = Math.max(SCALE_FLOOR, this._scale());
    if (rec.key === 'a' && rec.defer) {
      if (-dy >= TIN.throughSwipePx * k && -dy > Math.abs(dx)) { rec.defer = false; rec.used = true; this.pulse.through = true; }
      return;
    }
    if (rec.key === 'b' && !this.state.shotMod && Math.hypot(dx, dy) >= TIN.swipePx * k) {
      if (-dy > Math.abs(dx)) this.state.shotMod = 'chip';
      else if (Math.abs(dx) > Math.abs(dy)) this.state.shotMod = 'curl';
    }
  }

  /** 패드 배율 (CSS 의 --tp-k 와 같은 값: 720 기준 배율, 바닥 SCALE_FLOOR) — 밀기 거리를 화면 크기에 맞춘다 */
  _scale() {
    if (typeof window === 'undefined' || !window.innerHeight) return 1;
    return Math.max(window.innerHeight / 720, SCALE_FLOOR);
  }

  /** 이 패드를 쓰는 팀의 조종 선수가 지금 공을 가졌는가 (읽기만 — 누른 순간의 뜻을 고를 때) */
  _ctrlHasBall() {
    const m = this.ctx.match;
    if (!m || !m.teams || m.phase !== 'play') return false;
    let ti = this._humanTouchTeam(m);
    if (ti < 0) { const h = m.cfg && m.cfg.humans && m.cfg.humans[0]; ti = h ? h.team : -1; }
    const team = ti >= 0 ? m.teams[ti] : null;
    const p = team && team.ctrl >= 0 ? m.players[team.ctrl] : null;
    return !!(p && p.hasBall);
  }

  _stickStart(id, x, y) {
    const zr = this.zoneStick.getBoundingClientRect();
    const r = this._stickRadius();
    this.stick.id = id;
    this.stick.r = r;
    // 떠 있는 스틱: 누른 자리가 기준점. 판이 구역 밖으로 나가지 않게 안으로 민다
    this.stick.x0 = clamp(x, zr.left + r * 0.6, Math.max(zr.left + r * 0.6, zr.right - r * 0.6));
    this.stick.y0 = clamp(y, zr.top + r * 0.6, Math.max(zr.top + r * 0.6, zr.bottom - r * 0.6));
    toggle(this.stickEl, 'tp-idle', false);
    toggle(this.stickEl, 'tp-live', true);
    setVar(this.stickEl, 'left', (this.stick.x0 - zr.left).toFixed(1) + 'px');
    setVar(this.stickEl, 'top', (this.stick.y0 - zr.top).toFixed(1) + 'px');
    this._stickMove(x, y);
  }

  _stickMove(x, y) {
    if (this.stick.id < 0) return;
    const v = stickVector(x - this.stick.x0, y - this.stick.y0, this.stick.r);
    this.state.mx = v.mx;
    this.state.mz = v.mz;
    setVar(this.knob, 'transform', `translate(calc(-50% + ${v.kx.toFixed(1)}px), calc(-50% + ${v.ky.toFixed(1)}px))`);
    toggle(this.stickEl, 'tp-sprint', v.len >= BALANCE.input.autoSprintThreshold);
  }

  _stickEnd() {
    this.stick.id = -1;
    this.state.mx = 0;
    this.state.mz = 0;
    if (!this.stickEl) return;
    toggle(this.stickEl, 'tp-live', false);
    toggle(this.stickEl, 'tp-idle', true);
    toggle(this.stickEl, 'tp-sprint', false);
    this.stickEl.style.removeProperty('left');
    this.stickEl.style.removeProperty('top');
    this.stickEl.__v_left = undefined;
    this.stickEl.__v_top = undefined;
    setVar(this.knob, 'transform', 'translate(-50%, -50%)');
  }

  _skippable() {
    const m = this.ctx.match;
    return !!(m && SKIP_PHASES.has(m.phase));
  }

  /** 지금 손가락들 → setTouch. 연출 단계의 건너뛰기 누름은 a 에 더한다 */
  _push(force = false) {
    const s = this.state;
    s.a = this.holds.a > 0 || this.skipA > 0;
    s.b = this.holds.b > 0;
    s.c = this.holds.c > 0;
    s.s = this.holds.s > 0;
    s.ult = this.holds.ult > 0;
    s.switch = this.holds.switch > 0;
    s.sprint = this.holds.sprint > 0;
    s.lob = this.lobHolds > 0;
    s.through = false;
    if (!s.b) s.shotMod = null;
    const input = this.ctx.input;
    if (!(input && typeof input.setTouch === 'function' && (this.visible || force))) { this.pulse.a = false; this.pulse.through = false; return; }
    // 한 번만 보낼 누름: 눌렀다 뗀 두 상태를 잇달아 넣으면 장치 입력의 걸쇠가 다음 sample 에 한 번 참으로 남긴다
    if (this.pulse.a || this.pulse.through) {
      const on = { ...s };
      if (this.pulse.a) on.a = true;
      if (this.pulse.through) on.through = true;
      this.pulse.a = false; this.pulse.through = false;
      input.setTouch(on);
    }
    input.setTouch({ ...s });
  }

  // ── 프레임마다: 글자 · 빛 · 고리 ──

  _frame() {
    this._deferTick();
    this._push();
    const m = this.ctx.match;
    if (!m || !m.teams) return;
    let ti = this._humanTouchTeam(m);
    if (ti < 0) { const h = m.cfg && m.cfg.humans && m.cfg.humans[0]; ti = h ? h.team : -1; }
    const team = ti >= 0 ? m.teams[ti] : null;
    const hint = team && team.hint ? team.hint : null;
    const ctrl = team && team.ctrl >= 0 ? m.players[team.ctrl] : null;
    if (ti !== this.lastHintTeam) {
      this.lastHintTeam = ti;
      setVar(this.root, '--tp-team', team && team.colors ? team.colors.primary : '#E8B84A');
    }
    const mash = !!(hint && (hint.a === 'mash' || hint.s === 'mash'));
    const play = m.phase === 'play' || m.phase === 'kickoff';
    for (const B of TOUCH_BUTTONS) {
      const e = this.btn[B.key];
      if (!e) continue;
      let label, off = false, gone = false;
      if (B.key === 'sprint') {
        label = t('touch.run');
      } else if (B.key === 'ult') {
        gone = !(hint && hint.ult);                     // 주장이 3칸일 때만 나타난다 (GDD 17.2)
        label = t('hud.ult');
      } else if (B.key === 'switch') {
        off = !!hint && !hint.sw;
        label = t('hud.switch');
      } else if (hint) {
        const act = hint[B.hint] || 'none';
        off = act === 'none';
        label = off ? t(B.fallback) : t('hint.' + act);
        toggle(e.el, 'tp-mash', act === 'mash');
      } else {
        label = t(B.fallback);
      }
      setText(e.label, label);
      toggle(e.el, 'tp-off', off || (!play && !mash && !!hint));
      toggle(e.el, 'tp-dim', mash && !e.el.classList.contains('tp-mash'));
      if (e.el.classList.contains('tp-gone') !== gone) { toggle(e.el, 'tp-gone', gone); this.rectsDirty = true; }
    }
    this._special(m, hint, ctrl);
    this._prompt(m, ti);
    this._gauge(ctrl);
  }

  /** B 단추 둘레의 슛 게이지 고리: 0–66 틱 채움, 금색 호 = 스윗스팟 창(pf–pt), 오버는 빨강 깜빡 (HUD 막대와 같은 규칙 — ui/hudhelp.js) */
  _gauge(ctrl) {
    const e = this.btn.b;
    if (!e || !e.gauge) return;
    const a = ctrl && ctrl.state === 'charge' && ctrl.sub === 'shot' ? ctrl.act : null;
    const on = !!(a && a.max > 0);
    toggle(e.gauge, 'tp-off', !on);
    if (!on) return;
    const t0 = ctrl.stateTick, max = a.max;
    const inWin = a.perfectFrom > 0 && t0 >= a.perfectFrom && t0 <= a.perfectTo;
    const over = t0 >= BALANCE.shot.overchargeTicks;
    setVar(e.gauge, '--g-u', clamp(t0 / max, 0, 1).toFixed(3));
    setVar(e.gauge, '--g-a0', (a.perfectFrom / max).toFixed(3));
    setVar(e.gauge, '--g-a1', ((a.perfectTo + 1) / max).toFixed(3));
    setVar(e.gauge, '--g-w', GAUGE_RING_PX + 'px');
    setVar(e.gauge, '--g-col', inWin ? '#FFD23C' : over ? '#FF3B30' : t0 > GAUGE_WHITE_TO ? '#FF9A2E' : '#FFFFFF');
    toggle(e.gauge, 'tp-over', over);
  }

  /** S: 기력이 1칸 이상이면 원소 색으로 빛나고 남은 칸을 점으로 (GDD 17.2) */
  _special(m, hint, ctrl) {
    const e = this.btn.s;
    if (!e) return;
    const ki = ctrl ? Math.floor((ctrl.ki || 0) + 1e-6) : 0;
    for (let i = 0; i < 3; i++) toggle(e.dots[i], 'tp-on', i < ki);
    let color = null;
    if (hint && hint.sId) {
      try {
        const sp = this.ctx.data.getSpecial(hint.sId);
        color = sp && sp.element ? this.ctx.data.elementInfo(sp.element).primary : null;
      } catch { color = null; }
    }
    setVar(e.el, '--tp-elem', color || '#FFD23F');
    toggle(e.el, 'tp-ready', ki >= 1 && !!hint && hint.s !== 'none');
  }

  /** 사람 팀 골키퍼의 타이밍 고리를 S 단추 위에 겹친다 (20.12절). 크기는 (prompt.ideal − simTick) 에서 */
  _prompt(m, ti) {
    const e = this.btn.s;
    if (!e || !e.ring) return;
    const pr = m.prompt;
    const live = !!(pr && ti >= 0 && pr.team === ti && !(pr.pressed >= 0));
    toggle(e.ring, 'tp-off', !live);
    if (!live) return;
    const span = Math.max(1, pr.ideal - pr.start);
    const left = pr.ideal - m.simTick;
    const k = clamp(left / span, -0.25, 1);
    const zone = Math.abs(left) <= GKP.perfectTicks ? 'perfect' : Math.abs(left) <= GKP.goodTicks ? 'good' : Math.abs(left) <= GKP.okTicks ? 'ok' : 'wait';
    setVar(e.ringLine, 'transform', `translate(-50%, -50%) scale(${(1 + 1.8 * Math.max(0, k)).toFixed(3)})`);
    setVar(e.ringWin, 'transform', `translate(-50%, -50%) scale(${(1 + 1.8 * (GKP.okTicks / span)).toFixed(3)})`);
    e.ring.className = 'tp-ring tp-z-' + zone;
  }

  /** 다른 모듈이 묻는다: 타이밍 고리를 터치 패드가 그리고 있는가 (cutin.js 가 골키퍼 위 고리를 숨긴다) */
  get ownsPrompt() { return this.visible; }
}
