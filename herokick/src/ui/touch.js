// src/ui/touch.js — 터치 패드 (ARCHITECTURE 12.6 · 17.5 · 20.12절, GDD 17.2). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽 45% 의 떠 있는 가상 스틱 + 오른쪽 엄지 호의 단추 일곱(A 패스 · B 슛 · C 회피 / S 필살기 / 궁극기 / 전환 / 달리기).
// 단추에는 지금 하는 일의 이름만 적는다 (A · B 는 이 파일 안의 이름이고 화면에는 나오지 않는다).
// 입력은 Pointer Events 로만 받고(17.5절), 바뀔 때마다 그리고 렌더 프레임마다 ctx.input.setTouch() 에 넣는다.
// 스프린트는 스틱을 미는 거리로: setTouch 의 길이가 BALANCE.input.autoSprintThreshold 이상이면 input.sample('touch') 가 sprint 를 켠다.
// 단추의 글자 · 빛 · 연타 맥박은 team.hint 에서, S 위의 타이밍 고리는 match.prompt 에서 읽는다 (읽기만 — 20.13절).
//
// 손가락: 포인터 넷까지(스틱 하나 + 단추 셋), 다섯째부터 버린다. 단추 구역은 한 판이 받아 손가락 자리로 단추를 고르므로,
// 한 손가락이 단추에서 단추로 미끄러지면 앞 단추는 뗌 · 새 단추는 누름이다 (20.12절).
// 연출 단계(intro · goal · halftime · 경기 끝)에서 단추 밖을 누르면 그 틱의 a 누름으로 넣는다 (20.12절의 건너뛰기).
// 단추의 뜻은 누른 순간의 상황이 정한다 (touchContext — sim/input.js contextOf 와 같은 차례. PLAY3 2.9):
//   공을 가졌거나 내게 오는 공   A 톡 = 패스(a) · 누르고 있기(BALANCE.input.touch.lobHoldTicks 경기 틱) = 로빙, 측면이면 크로스(lob) · 위로 밀기 = 스루
//                              B = 슛 (누른 채 위로 밀기 = 칩슛 · 옆 = 감아차기)
//   공중볼 · 연타 · 골키퍼가 든 공  A = a · B = b (헤딩 패스 · 헤딩 / 연타 / 던지기 · 길게 차기)
//   우리 편이 가진 공            A = 그 선수로 바꾸기(a)
//   그 밖 (수비 · 흐른 공)       축구게임식: A = 슬라이딩(lob 비트를 sim 이 슬라이딩으로 읽는다) · B = 타격, 달리는 중이면 어깨치기(b)
//                              WASD 이동식: A = 타격(a) · B = 슬라이딩(b)
//   선수 바꾸기는 늘 전환 단추. hint.tkBy 가 권하는 태클 단추는 hint.tk 가 2(지금 누르면 닿는다)일 때 켜진다.
// A · B 를 쓴 손가락은 다른 단추로 미끄러지지 않는다 (위로 민 스루가 S 까지 누르지 않게).
//
// 계약과 다름: 12.6절은 "ctx.input.lastDevice === 'touch' 일 때만 보인다" 고 하지만, 경기의 사람 장치가 'touch' 가 아니면
//   패드가 보내는 명령을 아무도 읽지 않고(sample('touch') 를 부르지 않는다), 'touch' 면 첫 손가락이 닿기 전에도 보여야 어디를 누를지 안다.
//   그래서 "이 경기의 사람 장치가 'touch'" 일 때 보이고 — 사람 장치는 마지막에 만진 것을 따라 'kb' ↔ 'touch' 로 바꾼다(_follow): 손가락으로 시작했거나
//   경기 중에 화면을 만지면 첫 순간부터 단추가 있고, 다시 글자판을 치면 글자판이 듣는다 — ?touch=1 이면 늘(관전 경기에서도 — 배치 확인용), ?touch=0 이면 늘 숨긴다.
// 계약과 다름: GDD 17장의 크기는 높이 720 기준 비례(--hk-scale)지만, 폰 가로(높이 390 안팎)에서는 A 단추가 45 px 로 엄지보다 작아진다.
//   그래서 터치 패드만 배율에 바닥 0.72 를 두고, 설정의 크기를 곱한 뒤에도 가장 작은 단추가 MIN_PX 아래로 줄지 않게 한다.
// 계약과 다름: 단추 자리는 BALANCE 가 아니라 아래 PAD 에 있다 — GDD 의 표로는 1000 x 609 에서 전환 44 · 달리기 52 · 궁극기 54 px 이었다.

import { BALANCE } from '../data/index.js';
import { t } from './text.js';
import { plateOf, emOf } from './hud.js';
import { setText, setVar, toggle, mark, isOn, scaleTo } from './domset.js';

const TOUCH = BALANCE.touch;
const GKP = BALANCE.special.gkPrompt;
const MAX_POINTERS = 4;
const SCALE_FLOOR = 0.72;
const HIT_SLOP = 1.18;                 // 단추의 둥근 판정은 그림보다 18% 넓다
const RUMBLE_MS = 12;
const SKIP_PHASES = new Set(['intro', 'goal', 'halftime', 'fulltime', 'ended']);      // 뒤의 둘은 이긴 경기의 끝 (scenes/match.js 의 skipEnd). sim 은 그때 단추를 듣지 않는다
const VIEW_PHASES = new Set(['goal', 'fulltime', 'ended']);                           // 단추를 걷은 채 보는 장면: 스틱 자리를 톡 눌러도 넘긴다
const TAP_MS = 260, TAP_PX = 14;               // 골 장면에서 스틱 자리를 '톡' 친 것: 이보다 짧고 덜 움직인 손가락
// 손가락이 없을 때 흐린 스틱을 보여 줄 자리 (720 기준 px, 가운데). 아래는 HUD 의 조종 선수 카드(왼쪽 아래) 위로 — 140 이면
// 가로 폰(844 × 390 · 932 × 430)에서 고리 아래쪽이 카드 윗변을 덮었다.
const STICK_HOME = { left: 150, bottom: 196 };

const WORD_W = 0.8;                    // 단추 글꼴(--cut)의 폭 = 어림값(emOf)의 0.8 배

/** 단추 표: 열쇠(setTouch 의 칸) · hint 의 칸 · hint 가 없을 때의 이름 · 글자 크기 (720 기준 px, 긴 이름은 줄인다) */
export const TOUCH_BUTTONS = Object.freeze([
  { key: 'a', hint: 'a', fallback: 'hint.pass', fs: 26 },
  { key: 'b', hint: 'b', fallback: 'hint.shoot', fs: 27 },
  { key: 'c', hint: 'c', fallback: 'hint.dodge', fs: 21 },
  { key: 's', hint: 's', fallback: 'hint.special', fs: 21 },
  { key: 'ult', hint: 'ult', fallback: 'hud.ult', fs: 20 },
  { key: 'switch', hint: 'sw', fallback: 'hud.switch', fs: 20 },
  { key: 'sprint', hint: null, fallback: 'touch.run', fs: 20 },
]);
/** 단추 자리 (720 기준 px: 지름 · 가운데의 오른쪽 · 아래 거리). 엄지가 쉬는 A · B 가 가장 크고, 이웃한 단추는 5 px 넘게 떨어진다 */
const PAD = Object.freeze({
  a: { d: 92, x: 158, y: 64 }, b: { d: 92, x: 58, y: 122 }, s: { d: 84, x: 142, y: 192 }, c: { d: 80, x: 248, y: 132 },
  sprint: { d: 78, x: 254, y: 47 }, switch: { d: 78, x: 234, y: 219 }, ult: { d: 78, x: 51, y: 219 },
});
const MIN_PX = 56;                     // 가장 작은 단추의 지름 (CSS px)
const MIN_K = MIN_PX / Math.min(...Object.values(PAD).map((b) => b.d));
const TIN = BALANCE.input.touch;
const CROSS = BALANCE.pass.cross.zone;
const TRAP = BALANCE.trap;
const OT_S = BALANCE.pass.oneTouch.bufferTicks / 60;
const CLOCK = typeof performance !== 'undefined' ? performance : Date, nowMs = () => CLOCK.now();      // 온 세상의 이름 performance 를 묻는 것이 시각을 묻는 것보다 비싸다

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

/** 슛을 모으는 중인가 (필살 슛의 모으기는 아니다) */
function charging(p) { return !!p && p.state === 'charge' && p.sub === 'shot'; }

/** 공이 곧 이 선수의 발밑으로 오는가 — sim/input.js 의 expecting 과 같은 식 (읽기만) */
function expecting(m, p) {
  const b = m.ball;
  if (b.mode !== 'free') return false;
  const pass = b.pass;
  if (pass && pass.to === p.id && pass.from >= 0 && m.players[pass.from].team === p.team) return true;
  if (b.y > TRAP.footMaxY) return false;
  const rx = b.x - p.x, rz = b.z - p.z, v2 = b.vx * b.vx + b.vz * b.vz;
  if (v2 < 1) return false;
  const s = clamp(-(rx * b.vx + rz * b.vz) / v2, 0, OT_S);
  return Math.hypot(rx + b.vx * s, rz + b.vz * s) <= TRAP.radius;
}

/**
 * 지금 A · B 를 누르면 sim 이 무엇으로 읽는가: '' 경기 중이 아님 · 'gk' 우리 골키퍼가 공을 듦 · 'raw' 연타 · 'ball' 공을 가짐 ·
 * 'air' 공중볼(헤딩 · 발리) · 'expect' 공이 내 발밑으로 옴 · 'mate' 우리 편이 공을 가짐 · 'def' 수비 · 흐른 공.
 */
export function touchContext(m, ti) {
  const T = m && m.teams && ti >= 0 ? m.teams[ti] : null;
  if (!T) return '';
  const h = T.hint;
  if (h && (h.a === 'mash' || h.s === 'mash' || h.a === 'gkOut' || h.b === 'gkDive')) return 'raw';      // 골키퍼의 손 (GROW_SPEC 5.10): 길게 눌러도 로빙이 아니다
  const p = T.ctrl >= 0 ? m.players[T.ctrl] : null;
  if (!p || m.phase !== 'play') return '';
  if (h && h.a === 'gkThrow') return 'gk';
  if (p.hasBall) return 'ball';
  if (p.state === 'down' || p.state === 'stun') return 'raw';
  if (p.state === 'aerial' || (h && h.a === 'headerPass')) return 'air';
  if (expecting(m, p)) return 'expect';
  const own = m.ball.mode === 'owned' && m.ball.owner >= 0 ? m.players[m.ball.owner] : null;
  return own && own.team === ti ? 'mate' : 'def';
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

/** 터치 패드. UI 가 하나 만든다: ui.touch = { setVisible(bool), relayout() } (12.6절) + 시험용 상태 읽기 */
/** 터치 기기(거친 포인터)이면서 세로인가 — main.js 의 가로 돌리기 덮개와 같은 규칙. portrait 가 null 이면 화면에서 잰다 */
function portraitTouch(portrait) {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !window.matchMedia) return false;
  const coarse = (navigator.maxTouchPoints || 0) > 0 && window.matchMedia('(pointer: coarse)').matches;
  const p = portrait == null ? window.matchMedia('(orientation: portrait)').matches : !!portrait;
  return coarse && p;
}

const NONE = Object.freeze([]);
const SHOW_IDLE = 6;
/** 이름 → 글자표의 열쇠 (틱마다 이어 붙이지 않게) */
const HINT = Object.create(null);
const hintKey = (name) => HINT[name] || (HINT[name] = 'hint.' + name);
const HINT_AB = Object.create(null);
const hintAb = (id) => HINT_AB[id] || (HINT_AB[id] = 'hint.ab.' + id);        // 회피 단추가 기술일 때의 이름표 (data/abilities.js 의 tag)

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
    this.holds = { a: 0, b: 0, c: 0, s: 0, ult: 0, switch: 0, sprint: 0, lob: 0 };   // lob: 슬라이딩으로 누른 A
    this.pulse = { a: false, lob: false, through: false };   // 한 번만 보낼 누름 (톡 친 패스 · 로빙 · 스루)
    this.skipA = 0;                  // 건너뛰기 누름을 붙들고 있는 손가락 수
    this.stick = { id: -1, x0: 0, y0: 0, r: 60 };
    this.rects = [];
    this.rectsDirty = true;
    this.btn = {};
    this.raf = 0;
    this.idle = 0;                   // HUD 가 마지막으로 그린 뒤로 지난 화면 수
    this.offs = [];
    this.lastHintTeam = -1;
    this.counterKey = ''; this.capOf = null; this.capTeam = -2; this.capId = -1; this._corner = null; this._names = { a: '', b: '', c: '', s: '' };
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
    setVar(this.root, '--tp-min', MIN_K.toFixed(4));
    setVar(this.root, '--tp-opacity', String(opacity));
    setVar(this.root, '--tp-press', String(TOUCH.pressScale));
    setVar(this.root, '--tp-zone', (TOUCH.stick.zoneWidthFrac * 100).toFixed(2) + '%');
    setVar(this.root, '--tp-stick-r', String(TOUCH.stick.radius));
    setVar(this.root, '--tp-home-l', String(STICK_HOME.left));
    setVar(this.root, '--tp-home-b', String(STICK_HOME.bottom));
    for (const B of TOUCH_BUTTONS) {
      const c = PAD[B.key];
      const e = this.btn[B.key];
      if (!e) continue;
      setVar(e.el, '--tp-d', String(c.d));
      setVar(e.el, '--tp-r', String(c.x - c.d / 2));
      setVar(e.el, '--tp-b', String(c.y - c.d / 2));
    }
    this._dirty();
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
    const R = el('div', 'tp-root k2-vars', host);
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
      const label = el('span', 'tp-btn-label', face);
      const entry = { el: b, face, label, fs: B.fs, d: PAD[B.key].d };
      if (B.key !== 's') this._label(entry, t(B.fallback));      // 필살기의 이름은 경기의 글자표에 있다 (src/data/text_hud.js)
      if (B.key === 'a') {
        entry.sub = el('span', 'tp-btn-sub', face);   // 누르고 있으면 되는 것 (길게 로빙 · 길게 크로스)
        entry.up = el('div', 'tp-btn-up', b, t('touch.swipeThrough'));   // 밀면 되는 것: 단추 위의 화살표와 '스루'
        entry.up.hidden = true;
        entry.fill = el('div', 'tp-btn-fill', b);     // 누르는 동안 차오르는 고리. 제 칸이라야 값이 바뀔 때 단추 안을 다 다시 맞추지 않는다
      }
      if (B.key === 's') {
        const dots = el('div', 'tp-ki', face);
        entry.dots = [0, 1, 2].map(() => { const d = el('i', 'tp-ki-dot', dots); el('i', 'tp-ki-fill', d); return d; });
        entry.up = el('div', 'tp-btn-up tp-btn-side', b, t('hint.spTurn'));      // 옆으로 밀면 돌파 (처음 몇 번만, hud.spTurn)
        entry.up.hidden = true;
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
      this.offs.push(bus.on('settings', (ev) => { if (!ev || ev.key === undefined || String(ev.key).startsWith('touch')) this.relayout(); }));
      this.offs.push(bus.on('pause', (ev) => { if (ev && ev.paused) this._releaseAll(); }));
      this.offs.push(bus.on('input:device', (ev) => { this._follow(ev && ev.device); this._updateVisible(); }));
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
    if (phase === 'begin') this._follow(this.ctx.input && this.ctx.input.lastDevice === 'touch' ? 'touch' : '', ev.match);
    this._updateVisible();
    if (phase === 'begin' && this.visible) { this._fingers(); this._show(); }      // 첫 장면부터 이름과 색이 맞게
  }

  /** 사람의 장치를 방금 만진 것으로: 손가락이면 'touch', 글자판이면 'kb' (패드는 두 쪽이 다 함께 읽는다). 주소가 장치를 정했거나 둘이 하는 경기는 그대로 둔다 */
  _follow(to, match) {
    if (to !== 'touch' && to !== 'kb') return;
    const m = match || this.ctx.match, P = this.ctx.params || {}, humans = m && m.cfg && Array.isArray(m.cfg.humans) ? m.cfg.humans : [], h = humans[0];
    if (!this.inMatch || P.device || typeof P.touch === 'boolean' || humans.length !== 1 || (h.device !== 'kb' && h.device !== 'touch')) return;
    h.device = to;
  }

  /** main.js 의 resize 소식 { w, h, dpr, portrait }. 덮개 규칙(터치 기기 + 세로)과 같게 숨긴다 */
  _onResize(ev) {
    const portrait = portraitTouch(ev && ev.portrait);
    if (portrait !== this.portrait) { this.portrait = portrait; this._updateVisible(); }
    this.relayout();
  }

  _humanTouchTeam(m) {
    const humans = (m && m.cfg && m.cfg.humans) || NONE;
    for (let i = 0; i < humans.length; i++) if (humans[i] && humans[i].device === 'touch') return humans[i].team;
    return -1;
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
      this._fingers();
      if (++this.idle > SHOW_IDLE) this._show();       // HUD 가 그리지 않는 동안(일시정지 · HUD 없는 장면)에만 스스로 고친다
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  _stopFrames() {
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  // ── 자리 재기 ──

  /** 단추의 자리가 바뀌었다: 여기와 HUD 의 비켜서기(hudhelp.js)가 다시 잰다 */
  _dirty() { this.rectsDirty = true; const h = this.ui && this.ui.hud && this.ui.hud.help; if (h) h.moved(); }

  _measure() {
    if (!this.rectsDirty || !this.root) return;
    this.rectsDirty = false;
    this.rects = TOUCH_BUTTONS.map((B) => {
      const e = this.btn[B.key];
      const r = e ? e.el.getBoundingClientRect() : null;
      if (!r || !(r.width > 0)) return { key: B.key, cx: 0, cy: 0, r: 0, live: false };
      return { key: B.key, cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: r.width / 2, live: !e.el.classList.contains('tp-gone') };
    });
    const W = window.innerWidth, H = window.innerHeight;
    let x = Infinity, y = Infinity;
    for (const r of this.rects) if (r.r > 0) { x = Math.min(x, r.cx - r.r); y = Math.min(y, r.cy - r.r); }
    this._corner = x < Infinity && W > 0 && H > 0 ? { x: x / W, y: y / H } : null;
  }

  /** 오른쪽 아래 단추 묶음의 왼쪽 위 모서리 (화면의 몫 0–1) — 추적 카메라가 공과 선수를 이 안에 두지 않는다. 잴 수 없으면 null */
  corner() {
    this._measure();
    return this._corner || null;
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
    const rec = { kind: 'none', key: null, skip: false, mode: '' };
    this.pointers.set(ev.pointerId, rec);
    if (zone === this.zoneStick && this.stick.id < 0) {
      rec.kind = 'stick';
      this._stickStart(ev.pointerId, ev.clientX, ev.clientY);
    } else {
      this._measure();
      const key = zone === this.zoneBtns ? hitButton(this.rects, ev.clientX, ev.clientY) : null;
      if (key) { rec.kind = 'btn'; this._press(rec, key, ev.clientX, ev.clientY); }
    }
    // 연출 단계: 단추 밖 아무 곳이나 누르면 a 누름 (20.12절). 골 장면의 스틱 자리는 다르다: 다음 플레이를 기다리며 엄지를 다시 얹는
    // 것은 넘기려는 뜻이 아니다 → 짧게 톡 친 것만 (_up)
    if (rec.kind === 'stick' && VIEW_PHASES.has(this._phase())) { rec.tap = true; rec.x0 = ev.clientX; rec.y0 = ev.clientY; rec.t0 = nowMs(); } else if (rec.kind !== 'btn' && this._skippable()) { rec.skip = true; this.skipA += 1; }
    this._push();
  }

  _move(ev) {
    const rec = this.pointers.get(ev.pointerId);
    if (!rec) return;
    ev.preventDefault();
    if (rec.kind === 'stick') {
      if (rec.tap && Math.hypot(ev.clientX - rec.x0, ev.clientY - rec.y0) > TAP_PX) rec.tap = false;
      this._stickMove(ev.clientX, ev.clientY); this._push(); return;
    }
    if (rec.kind === 'btn' && (rec.key === 'b' || rec.mode === 'defer' || rec.mode === 'done' || (rec.key === 's' && this._spTurn()))) { this._swipe(rec, ev.clientX, ev.clientY); this._push(); return; }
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
    if (rec.kind === 'stick') {
      this._stickEnd();
      if (rec.tap && nowMs() - rec.t0 <= TAP_MS && VIEW_PHASES.has(this._phase())) this.pulse.a = true;
    }
    if (rec.key) this._release(rec);
    if (rec.skip) this.skipA = Math.max(0, this.skipA - 1);
    this._push();
  }

  _releaseAll() {
    this.pointers.clear();
    for (const k of Object.keys(this.holds)) this.holds[k] = 0;
    this.skipA = 0;
    this.pulse.a = false; this.pulse.lob = false; this.pulse.through = false;
    this.state.shotMod = null;
    this._stickEnd();
    for (const B of TOUCH_BUTTONS) { const e = this.btn[B.key]; if (e) toggle(e.el, 'tp-held', false); }
    this._push(true);
  }

  /**
   * 손가락 하나의 일(rec.mode): 'hold' 누르는 동안 그 칸이 참(rec.slot — 슬라이딩으로 누른 A 는 lob) · 'defer' 공을 가진 A: 톡 · 길게 · 위로 밀기를
   * 가릴 때까지 기다린다 · 'done' 할 일을 마친 손가락(뗄 때까지 아무 일도 없다).
   */
  _press(rec, key, x = 0, y = 0) {
    const m = this.ctx.match;
    rec.key = key; rec.slot = key; rec.mode = 'hold';
    rec.x0 = x; rec.y0 = y; rec.t0 = nowMs(); rec.k0 = m ? m.tick : -1; rec.lob = '';
    if (key === 'a') {
      const ti = this._team(m), at = touchContext(m, ti);
      const p = ti >= 0 ? m.players[m.teams[ti].ctrl] : null;
      if (at === 'expect' || (at === 'ball' && !charging(p))) rec.mode = 'defer';   // 슛을 모으는 중의 A 는 바로 (칩슛)
      else if (at === 'def' && this._football(m) && !this._own()) rec.slot = 'lob';      // 훈련장의 단추는 적힌 이름대로다: '패스' 가 슬라이딩이 되지 않는다
    }
    if (rec.mode === 'hold') this.holds[rec.slot] += 1;
    const e = this.btn[key];
    if (e) toggle(e.el, 'tp-held', true);              // 누르는 동안 12% 커진다 (css: --tp-press)
    if (this.ctx.input && typeof this.ctx.input.rumble === 'function') this.ctx.input.rumble(RUMBLE_MS);
  }

  _release(rec) {
    const key = rec.key, mode = rec.mode;
    rec.key = null; rec.mode = ''; rec.lob = '';
    if (!key) return;
    if (mode === 'defer') {
      // 톡: 짧은 패스 한 번. 누르고 있는 사이에 공을 뺏겼으면 버린다 (패스 하려던 손가락이 선수를 바꾸지 않게)
      const at = touchContext(this.ctx.match, this._team(this.ctx.match));
      if (at === 'ball' || at === 'expect' || at === 'air' || at === 'gk') this.pulse.a = true;
    } else if (mode === 'hold') this.holds[rec.slot] = Math.max(0, this.holds[rec.slot] - 1);
    if (key === 'b' && this.holds.b === 0) this.state.shotMod = null;
    for (const r of this.pointers.values()) if (r !== rec && r.key === key) return;
    const e = this.btn[key];
    if (e) toggle(e.el, 'tp-held', false);
  }

  /** 공을 가진 A 를 누르고 있기: lobHoldTicks 가 지난 순간 로빙(측면이면 크로스)을 한 번 보낸다 — 누른 길이는 거리를 바꾸지 않는다 (PLAY3 2.1).
   *  경기 틱으로 센다: 기기가 느려도 '톡' 이 '길게' 로 바뀌지 않는다 */
  _deferTick(m, p) {
    for (const rec of this.pointers.values()) {
      if (rec.mode !== 'defer') continue;
      const held = m && rec.k0 >= 0 ? m.tick - rec.k0 : ((nowMs() - rec.t0) * 60) / 1000;
      if (held < TIN.lobHoldTicks) continue;
      const at = touchContext(m, this._team(m));
      rec.mode = 'done';
      if (at !== 'ball' && at !== 'expect') continue;
      rec.lob = this._crossSpot(m, p) ? 'cross' : 'lob';
      this.pulse.lob = true;
    }
  }

  /** 단추를 누른 채 미는 손가락: 공을 가진 A 를 위로 = 스루, B 를 위 = 칩슛 · 옆 = 감아차기 */
  _swipe(rec, x, y) {
    const dx = x - rec.x0, dy = y - rec.y0;
    const k = Math.max(SCALE_FLOOR, this._scale());
    if (rec.mode === 'defer') {
      if (-dy >= TIN.throughSwipePx * k && -dy > Math.abs(dx)) { rec.mode = 'done'; this.pulse.through = true; }
      return;
    }
    if (rec.key === 'b' && !this.state.shotMod && Math.hypot(dx, dy) >= TIN.swipePx * k) {
      if (-dy > Math.abs(dx)) this.state.shotMod = 'chip';
      else if (Math.abs(dx) > Math.abs(dy)) this.state.shotMod = 'curl';
    } else if (rec.key === 's' && !this.state.shotMod && Math.abs(dx) >= TIN.swipePx * k && Math.abs(dx) > Math.abs(dy)) this.state.shotMod = 'curl';      // 필살 슛 대신 필살 돌파
  }

  /** 필살기 단추를 옆으로 미는 손짓을 읽는가 (GROW_SPEC 3.2): 내 선수를 잡았고 슛과 돌파를 함께 가졌다. 다른 경기의 필살기 단추는 지금과 같다 */
  _spTurn() {
    const m = this.ctx.match, ti = m && m.core && m.core.own === true ? this._team(m) : -1, p = ti >= 0 && m.teams[ti].ctrl >= 0 ? m.players[m.teams[ti].ctrl] : null;
    return !!(p && p.d.own && p.d.sp && p.d.sp.shot && p.d.sp.dribble);
  }

  /** 패드 배율 (CSS 의 --tp-k 와 같은 값: 720 기준 배율, 바닥 SCALE_FLOOR) — 밀기 거리를 화면 크기에 맞춘다 */
  _scale() {
    if (typeof window === 'undefined' || !window.innerHeight) return 1;
    return Math.max(window.innerHeight / 720, SCALE_FLOOR);
  }

  /** 이 패드를 쓰는 팀 (?touch=1 의 관전 · 다른 장치의 경기에서는 첫 사람 팀), 없으면 -1 */
  _team(m) {
    if (!m || !m.teams) return -1;
    const ti = this._humanTouchTeam(m);
    if (ti >= 0) return ti;
    const h = m.cfg && m.cfg.humans && m.cfg.humans[0];
    return h ? h.team : -1;
  }

  _football(m) {
    const s = m && m.cfg && m.cfg.controlScheme;
    return (s || (this.ctx.input && this.ctx.input.scheme)) === 'football';
  }

  /** 여기서 띄우면 크로스가 되는 자리(상대 진영 측면 — BALANCE.pass.cross.zone)인가 */
  _crossSpot(m, p) {
    return !!p && p.x * m.teams[p.team].dir >= CROSS.minX && Math.abs(p.z) >= CROSS.minAbsZ;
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
    this._stickAt(this.stick.x0, this.stick.y0);
    this._stickMove(x, y);
  }

  /** 이름표가 비켜설 자리로 스틱의 자리를 알린다 (ui/hudhelp.js) */
  _stickAt(x, y) { const h = this.ui && this.ui.hud && this.ui.hud.help; if (h && h.stickAt) h.stickAt(x, y); }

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
    mark(this.stickEl, 'left', undefined); mark(this.stickEl, 'top', undefined);
    setVar(this.knob, 'transform', 'translate(-50%, -50%)');
    this._stickAt(null, 0);
  }

  _phase() { const m = this.ctx.match; return m ? m.phase : ''; }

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
    s.lob = this.holds.lob > 0;
    s.through = false;
    if (!s.b && !(s.s && s.shotMod === 'curl' && this._spTurn())) s.shotMod = null;
    const input = this.ctx.input;
    const P = this.pulse;
    if (!(input && typeof input.setTouch === 'function' && (this.visible || force))) { P.a = false; P.lob = false; P.through = false; return; }
    // 한 번만 보낼 누름: 눌렀다 뗀 두 상태를 잇달아 넣으면 장치 입력의 걸쇠가 다음 sample 에 한 번 참으로 남긴다
    if (P.a || P.lob || P.through) {
      const a = s.a, lob = s.lob;
      s.a = a || P.a; s.lob = lob || P.lob; s.through = P.through;
      input.setTouch(s);
      s.a = a; s.lob = lob; s.through = false;
      P.a = false; P.lob = false; P.through = false;
    }
    input.setTouch(s);                  // 받은 쪽이 값만 옮겨 적는다 (이 물건을 붙들지 않는다)
  }

  // ── 프레임마다: 글자 · 빛 · 고리 ──

  /** 단추의 이름. 긴 낱말은 단추 안에 들어올 만큼 줄인다 (띄어쓰기가 있으면 두 줄) */
  _label(e, text) {
    if (e.label.__t === text) return;
    setText(e.label, text);
    const em = Math.max(...text.split(' ').map(emOf)) * WORD_W, room = e.d * (text.includes(' ') ? 0.74 : 0.84);
    const fs = Math.min(e.fs, room / Math.max(1, em));
    setVar(e.label, '--tp-fs', fs.toFixed(1));
    toggle(e.label, 'tp-two', text.includes(' ') && emOf(text) * WORD_W * fs > e.d * 0.72);
  }

  /** 주장의 기력 0–1 (궁극기 고리). 주장이 없으면 -1 */
  _captainKi(m, ti) {
    if (this.capOf !== m || this.capTeam !== ti) { this.capOf = m; this.capTeam = ti; this.capId = ti >= 0 ? m.players.findIndex((p) => p.team === ti && p.isCaptain) : -1; }
    const id = this.capId;
    return id < 0 || m.players[id].state === 'out' ? -1 : clamp((m.players[id].ki || 0) / 3, 0, 1);
  }

  /** 화면마다: 누르고 있는 손가락의 때를 재고 입력을 넣는다. 닿은 손가락이 없어도 '없음' 을 넣는다 (놓친 떼기가 있어도 다음 화면에 스스로 풀린다) */
  _fingers() {
    if (!this.pointers.size) { this._push(); return; }
    const m = this.ctx.match, ti = this._team(m), T = ti >= 0 ? m.teams[ti] : null;
    this._deferTick(m, T && T.ctrl >= 0 ? m.players[T.ctrl] : null);
    this._push();
  }

  /** 그림 한 장에 한 번, HUD 가 부른다 (ui/matchhud.js): 단추의 글자 · 빛 · 고리 */
  picture() { if (this.visible) this._show(); }

  _show() {
    this.idle = 0;
    const m = this.ctx.match;
    const ti = this._team(m);
    const team = ti >= 0 ? m.teams[ti] : null;
    const hint = team && team.hint ? team.hint : null;
    const ctrl = team && team.ctrl >= 0 ? m.players[team.ctrl] : null;
    if (!m || !m.teams) return;
    if (ti !== this.lastHintTeam) {
      this.lastHintTeam = ti;
      const tone = plateOf(team && team.colors ? team.colors.primary : '#262a35');
      setVar(this.root, '--tp-team', tone.bg); setVar(this.root, '--tp-on', tone.on);
    }
    const mash = !!(hint && (hint.a === 'mash' || hint.s === 'mash'));
    const play = m.phase === 'play';
    const plain = ti >= 0 && !!this.ctx.cueHud && this.ctx.cueHud.plainTeam(m, ti);      // 필살기를 배운 선수가 없는 팀 (도전 모드)
    toggle(this.root, 'tp-scene', VIEW_PHASES.has(m.phase));
    toggle(this.root, 'tp-mashing', mash);
    const wait = m.phase === 'intro' || m.phase === 'kickoff';      // 시작을 기다리는 동안: 아직 듣지 않아도 흐리게 하지 않고 공을 가진 이름을 보인다 (첫 순간부터 또렷하게)
    const at = touchContext(m, ti);
    this.counterKey = '';
    const act = hint ? this._acts(m, at, hint, ctrl) : null, own = this._own();
    for (const B of TOUCH_BUTTONS) {
      const e = this.btn[B.key];
      if (!e) continue;
      let label, off = false, gone = false;
      if (B.key === 'sprint') {
        label = t('touch.run');
      } else if (B.key === 'ult') {
        const full = !!(hint && hint.ult), ki = plain || !hint ? -1 : this._captainKi(m, ti);
        gone = !full && ki < 0;                         // 주장의 기력이 고리로 차오르고, 쓸 수 있을 때 금색이 된다
        label = t('hud.ult');
        if (!gone) { const q = full ? 100 : Math.round(ki * 100); if (e.ult !== q) { e.ult = q; setVar(e.el, '--tp-ult', String(q / 100)); } }
        toggle(e.el, 'tp-full', full);
        toggle(e.el, 'tp-wait', !full && ki >= 0.999);      // 기력은 다 찼는데 지금 조종하는 선수로는 쓸 수 없다: 금빛 고리를 어둡게
      } else if (B.key === 's' && plain && !(hint && hint.s === 'gkSave')) {
        gone = true; label = t(B.fallback);
      } else if (B.key === 'switch') {
        off = !!hint && !hint.sw && !wait;
        label = t('hud.switch');
      } else if (act) {
        const name = B.key === 's' && act.s === 'gkSave' && m.prompt && m.prompt.kind === 'bare' ? 'gkBare' : act[B.key] || 'none';      // 기력이 없는 골키퍼의 고리: 필살 세이브가 아니라 맨손이다 (hudhelp.js _hints 와 같다)
        const none = name === 'none';
        off = none && !wait;
        label = t(name === 'ab' ? hintAb(hint.ab) : !none ? hintKey(name) : wait ? B.fallback : this._offName(B, at, m, ti));
        toggle(e.el, 'tp-mash', name === 'mash');
        if (B.key === 'c') toggle(e.el, 'tp-ab', name === 'ab');            // 기술이 나갈 자리: 단추가 켜진다
      } else {
        label = t(B.fallback);
      }
      if (own && own[B.key]) { label = t(own[B.key]); if (B.key !== 's') off = false; }
      if (!(B.key === 'a' && this._sent())) this._label(e, label);      // 나간 로빙의 이름은 _passA 가 적는다
      toggle(e.el, 'tp-off', off || (!play && !wait && !mash && !!hint));
      toggle(e.el, 'tp-dim', mash && !isOn(e.el, 'tp-mash'));
      if (isOn(e.el, 'tp-gone') !== gone) { toggle(e.el, 'tp-gone', gone); this._dirty(); }
    }
    this._passA(m, at, ctrl);
    this._reach(m, hint);
    this._special(m, hint, ctrl);
    this._prompt(m, ti);
  }

  /** 지금 상황에서 A · B · C · S 가 하는 일의 이름 ('hint.' 뒤). hint 의 a · b 는 WASD 이동식의 뜻이라 축구게임식 수비 때는 바꿔 적는다 */
  _acts(m, at, h, p) {
    const o = this._names;
    o.a = h.a; o.b = h.b; o.c = h.c; o.s = h.s;
    if (at === 'expect') { o.a = 'pass'; o.b = 'shoot'; }
    else if (at === 'ball' && charging(p)) { o.a = 'chip'; o.c = 'curl'; }      // 슛을 모으는 중: A 칩슛 · C 감아차기 (두 방식 공통)
    else if (at === 'mate' && this._football(m)) { o.a = 'switch'; o.b = h.a; }
    else if (at === 'def' && this._football(m)) { o.a = h.b === 'none' ? 'none' : 'slide'; o.b = h.a; }
    else if ((at === 'raw' || at === 'air') && h.b === 'tackle' && this._football(m)) { o.a = 'slide'; o.b = h.a; }   // 넘어졌거나 공중에 뜬 동안에도 A 는 슬라이딩, B 는 타격이다
    if (p && p.counter > 0 && !p.hasBall) for (const k of ['a', 'b']) if (o[k] === 'strike') o[k] = 'counter';      // 절묘한 회피 뒤의 짧은 때: 타격 단추가 반격이 된다
    this.counterKey = o.a === 'counter' ? 'a' : o.b === 'counter' ? 'b' : '';
    return o;
  }

  /** 지금 눌러도 아무 일이 없는 단추(컷인 · 연출 동안)에 적어 둘 이름: 상대가 공을 가졌으면 수비의 이름이다 */
  _offName(B, at, m, ti) {
    if (B.key === 's') return at !== 'ball' && at !== 'expect' ? 'hint.spDefense' : B.fallback;
    const b = m.ball, own = b && b.owner >= 0 ? m.players[b.owner] : null;
    if (!own || own.team === ti || (B.key !== 'a' && B.key !== 'b')) return B.fallback;
    const fb = this._football(m);
    return B.key === 'a' ? (fb ? 'hint.slide' : 'hint.strike') : (fb ? 'hint.strike' : 'hint.tackle');
  }

  /** 누르고 있는 A 가 벌써 로빙 · 크로스를 보냈는가 */
  _sent() {
    if (this.pointers.size) for (const rec of this.pointers.values()) if (rec.key === 'a' && rec.lob) return true;
    return false;
  }

  /** 공을 가진 A: 작은 글자로 '길게 로빙' · '길게 크로스', 누르는 동안 차오르는 고리(로빙이 나가는 때), 나간 뒤 손을 떼기 전에는 그 이름 */
  /** 훈련장: 단추의 이름은 뛰는 동안 바뀌지 않는다 { a, b, c, s, sub } (ui/screens/drill.js 의 pad) */
  _own() { const d = this.ctx.ui && this.ctx.ui.drill; return (d && d.pad) || null; }
  _passA(m, at, p) {
    const e = this.btn.a;
    if (!e || !e.sub) return;
    const own = this._own(), feet = !own && ((at === 'ball' && !charging(p)) || at === 'expect');
    let k = 0, sent = '';
    for (const rec of this.pointers.values()) {
      if (rec.key !== 'a') continue;
      if (rec.mode === 'defer') k = clamp((m.tick - rec.k0) / TIN.lobHoldTicks, 0, 1);
      if (rec.lob) sent = rec.lob;
    }
    if (sent && !own) this._label(e, t(hintKey(sent)));
    setText(e.sub, own ? (own.sub ? t(own.sub) : '') : feet && !sent ? t(this._crossSpot(m, p) ? 'touch.holdCross' : 'touch.holdLob') : '');
    if (e.up.hidden === feet) e.up.hidden = !feet;                       // 위로 밀면 스루
    toggle(e.el, 'tp-two', own ? !!own.sub : feet && !sent);
    toggle(e.el, 'tp-filling', k > 0);
    if (k > 0) setVar(e.fill, '--tp-fill', k.toFixed(2));
  }

  /** 닿는 태클(hint.tk 2)의 단추와, 퍼펙트로 맞는 헤딩의 단추를 켠다. 다가가는 중(tk 1 · 크로스가 오는 중)이면 테두리만 밝힌다 */
  _reach(m, h) {
    let on = '', soon = '';
    if (h && h.hd >= 0) { if (h.hd >= h.hdLo && h.hd <= h.hdHi) on = 'b'; else soon = 'b'; }
    else if (h && h.tk && h.tkBy) {
      const key = (h.tkBy === 'slide') === this._football(m) ? 'a' : 'b';
      if (h.tk === 2) on = key; else soon = key;
    }
    if (this.counterKey) { on = this.counterKey; soon = ''; }
    for (const key of ['a', 'b']) {
      const e = this.btn[key];
      if (!e) continue;
      toggle(e.el, 'tp-now', on === key);
      toggle(e.el, 'tp-soon', soon === key);
    }
  }

  /** S: 쓸 수 있으면(sim 의 안내 hint.s) 금빛 테와 글자. 칸 셋은 기력 — 소수는 그만큼 차오르고, 필살 수비(hint.dCost)는 첫 칸이 다 차기 전에도 켜진다 */
  _special(m, hint, ctrl) {
    const e = this.btn.s;
    if (!e) return;
    const ki = ctrl ? (ctrl.ki || 0) + 1e-6 : 0;
    const ready = !!hint && hint.s !== 'none' && hint.s !== 'mash';
    const cost = hint && ready && hint.dOk ? hint.dCost : 1;
    for (let i = 0; i < 3; i++) {
      const f = clamp(ki - i, 0, 1);
      scaleTo(e.dots[i].firstChild, f, 40);
      toggle(e.dots[i], 'tp-on', f >= (i ? 1 : cost));
    }
    toggle(e.el, 'tp-ready', ready);
    // 기력은 있는데 상대가 멀어 못 쓰는 필살 수비: 흐리게 하지 않고 빛만 끈다 (이유는 HUD 가 말한다)
    toggle(e.el, 'tp-far', !!hint && hint.s === 'none' && hint.dWhy === 'range');
    const H = this.ui && this.ui.hud, on = !!(H && hint && H.spTurn && H.spTurn(m, ctrl, hint.s));
    if (e.up.hidden === on) e.up.hidden = !on;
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
