// src/ui/hudhelp.js — 조작을 보이게 하는 HUD 조각 (FOOTBALL2_SPEC 4.5 · 부록 B.4 · FEEL F-04 UI). 담당 S 흐름(S5).
// Hud.load 가 동적 import 로 부른다 — 타이틀까지의 길에는 없다. 모양은 css/hudhelp.css (머리말 hud-, 경기 장면에서 붙인다).
//
//   슛 게이지   슈터 머리 위 8 px, 폭 max(72 px, 선수 화면 키 × 0.8)(터치 96 px), 0–66 틱 눈금. 금색 칸(pf–pt)은 0 틱부터 보인다.
//               흰색 → 노랑(0–35) · 주황(36–53) · 빨강(54–66, 깜빡) · 칸 안 금색. 뗀 자리를 10틱 보이고 15틱에 사라진다, 등급 번쩍.
//               소리 · 빛 · 금빛 테는 feel-build 몫이다 — 여기는 그리지 않는다. 진입 틱은 hud.help.gauge.enterTick 으로 읽을 수 있다.
//   단추 안내   두 줄: 위 = 지금 상황의 행동(패스 · 로빙 · 스루 · 슛 / 전환 · 태클 · 슬라이딩), 아래 = 달리기 · 회피 · 필살기 · 전환 · 궁극기.
//               키 이름은 지금 장치와 조작 방식의 실제 배치(ctx.input.bindings)에서, 패드는 엑스박스 색 단추를 CSS 로. 터치는 화면 단추가 안내라 숨긴다.
//   패스 꼬리표 사람이 공을 가진 채 패스 · 로빙 · 스루를 누르는 동안 슈터 옆에 종류, 받을 동료 머리 위에 표시 (passAim 사건).
//   체력 막대   조종 선수 발밑. 달리면 줄어드는 것이 보인다 (부록 B.4 '달리기를 찾을 수 있게').
//   첫 경기 안내 이동 → 패스 → 슛 게이지 → 달리기 → 전환 다섯 줄을 한 번만 (설정 tips.intro). 조작법 화면에서 다시 볼 수 있다.
//               첫 차지의 '금색에서 떼면 강슛' 한 줄은 tips.gauge.
// 읽기만 한다 (match · 입력 기록 core.hx). DOM 은 값이 바뀔 때만 고친다.

import { BALANCE } from '../data/index.js';
import { t, tk, keyDevice, addText } from './text.js';
import { keyCapName, PAD_GLYPHS } from './keycaps.js';
import { HUD_TEXT } from '../data/text_hud.js';

addText(HUD_TEXT);

const CSS_HREF = 'css/hudhelp.css';
const SH = BALANCE.shot;
const IN = BALANCE.input;
const H5 = IN.hud;
const GA = H5.gauge;
const PH = H5.passHint;
const ST = H5.stamina;
const TP = H5.tips;
const REF_H = BALANCE.hud.refHeight;
const STA_MAX = (BALANCE.player && BALANCE.player.stamina && BALANCE.player.stamina.max) || 100;
const OVER = SH.overchargeTicks;
const M_ACT = 1;                       // sim/input.js 의 입력 기록: 그 단추의 공격 행동을 누르고 있다
// 게이지 채움: 0…whiteTo 틱 흰색 → 노랑 (9단계 미리 만든 색 — 프레임마다 글자를 만들지 않게)
const LOW_COLORS = Array.from({ length: 9 }, (_, i) => `rgb(255, ${Math.round(255 - 30 * i / 8)}, ${Math.round(255 - 181 * i / 8)})`);
const GRADES = ['perfect', 'good', 'weak', 'over'];
const ROW1 = ['a', 'lob', 'through', 'b'];
const ROW2 = ['sprint', 'c', 's', 'sw', 'ult'];
const PAD_FACE = { A: 'a', B: 'b', X: 'x', Y: 'y' };
const PASS_KEYS = { ground: 'hint.pass', firm: 'hint.firm', lob: 'hint.lob', cross: 'hint.cross', through: 'hint.through', chip: 'hint.lob' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function setText(e, v) { const s = String(v); if (e.__t !== s) { e.__t = s; e.textContent = s; } }
function setStyle(e, prop, v) { const k = '__s_' + prop; if (e[k] !== v) { e[k] = v; e.style[prop] = v; } }
function setVar(e, name, v) { const k = '__v_' + name; if (e[k] !== v) { e[k] = v; e.style.setProperty(name, v); } }
function toggle(e, cls, on) { const k = '__c_' + cls; if (e[k] !== on) { e[k] = on; e.classList.toggle(cls, on); } }
const px = (v) => (Math.round(v * 2) / 2) + 'px';

/** 사람 팀의 조종 선수 (없으면 null) */
function humanCtrl(m) {
  if (!m || !m.teams) return null;
  for (const tm of m.teams) if (tm.human >= 0 && tm.ctrl >= 0) return m.players[tm.ctrl] || null;
  return null;
}

/** 그 팀 사람의 입력 기록 (sim/input.js core.hx[i]) — 없으면 null */
function humanRec(m, team) {
  const hs = m && m.cfg && m.cfg.humans;
  const hx = m && m.core && m.core.hx;
  if (!hs || !hx) return null;
  for (let i = 0; i < hs.length; i++) if (hs[i] && hs[i].team === team) return hx[i] || null;
  return null;
}

/**
 * 지금 장치 · 조작 방식에서 논리 단추의 키 모자 이름 (배열 — 둘까지). bindings = ctx.input.bindings.
 * 키보드는 그 행동의 첫 키, 패드는 단추 번호의 엑스박스 이름. 없으면 [].
 */
export function capsOf(bindings, device, action) {
  if (!bindings) return [];
  if (device === 'pad') {
    const map = bindings.pad || {};
    if (action === 'ult' && Array.isArray(map.ultChord)) return map.ultChord.map((i) => PAD_GLYPHS[i] || '');
    const idx = map[action];
    return Number.isInteger(idx) && PAD_GLYPHS[idx] ? [PAD_GLYPHS[idx]] : [];
  }
  const codes = bindings.keys && bindings.keys[action];
  if (!Array.isArray(codes) || !codes.length) return [];
  const name = keyCapName(codes[0]);
  return name ? [name] : [];
}

export class HudHelp {
  constructor(hud) {
    this.hud = hud;
    this.ctx = hud.ctx;
    this.root = null;
    // 공개: 지금 게이지 (소리 · 시험이 읽는다). enterTick = 막대가 금색 칸에 들어선 match.tick, overTick = 오버에 들어선 틱
    this.gauge = { on: false, by: -1, t: 0, pf: 0, pt: 0, max: SH.autoReleaseTicks, enterTick: -1, overTick: -1, relTick: -1, relT: 0, grade: '' };
    this.pass = { by: -1, to: -1, kind: '', tick: -1 };
    this.sta = { lastBusy: -1e9 };
    this.tips = { on: false, clock: 0, last: -1, idx: -1, done: false };
    this.gaugeTip = { tick: -1 };
    this.capKey = '';
    this.slots = {};
  }

  async load() {
    if (typeof document === 'undefined' || document.getElementById('hudhelp-style')) return;
    const st = document.createElement('link');
    st.id = 'hudhelp-style';
    st.rel = 'stylesheet';
    st.href = CSS_HREF;
    const ready = new Promise((r) => { st.onload = r; st.onerror = r; setTimeout(r, 1500); });
    document.head.appendChild(st);
    await ready;
  }

  build(R) {
    if (typeof document === 'undefined' || !R) return;
    this.root = R;
    // 단추 안내 (두 줄)
    const hints = el('div', 'hud-hints', R);
    this.hintsEl = hints;
    this.slots = {};
    for (const row of [ROW1, ROW2]) {
      const line = el('div', 'hud-hint-line', hints);
      for (const k of row) {
        const box = el('div', 'hud-hint hud-hint-' + k, line);
        const caps = el('span', 'hud-caps', box);
        this.slots[k] = { box, caps: [el('span', 'hud-key', caps), el('span', 'hud-key', caps)], label: el('span', 'hud-label', box) };
      }
    }
    // ui/notices.js 의 F-37 누름 반짝(hud.hintRows[k].key)이 쓰는 칸
    this.hud.hintRows = { a: { key: this.slots.a.caps[0] }, b: { key: this.slots.b.caps[0] }, c: { key: this.slots.c.caps[0] }, s: { key: this.slots.s.caps[0] }, ult: { key: this.slots.ult.caps[0] } };
    // 슛 게이지 (R9 이 .hud-charge · .hud-charge-zone · .hud-charge-fill 을 잰다)
    const ch = el('div', 'hud-charge', R);
    this.chargeEl = ch;
    const bar = el('div', 'hud-charge-bar', ch);
    this.chargeZone = el('div', 'hud-charge-zone', bar);
    this.chargeFill = el('div', 'hud-charge-fill', bar);
    for (const tk0 of [GA.whiteTo + 1, OVER]) { const mk = el('i', 'hud-charge-tick', bar); mk.style.left = ((tk0 / SH.autoReleaseTicks) * 100).toFixed(2) + '%'; }
    this.chargeRel = el('div', 'hud-charge-rel', bar);
    this.chargeTip = el('div', 'hud-charge-tip', ch, t('tip.gauge'));
    // 패스 꼬리표 · 받을 동료
    this.passEl = el('div', 'hud-passhint', R);
    this.recvEl = el('div', 'hud-recv', R);
    // 체력 막대
    this.staEl = el('div', 'hud-sta', R);
    this.staFill = el('div', 'hud-sta-fill', this.staEl);
    // 첫 경기 안내
    this.tipEl = el('div', 'hud-tip', R);
    this.tipText = el('span', 'hud-tip-text', this.tipEl);
    for (const e of [this.hintsEl, ch, this.chargeTip, this.chargeRel, this.passEl, this.recvEl, this.staEl, this.tipEl]) toggle(e, 'hud-hidden', true);
    this.capKey = ''; this.caps = null;
    this._tipsBegin();
  }

  resync() {
    this.gauge.on = false; this.gauge.relTick = -1;
    this.pass.tick = -1;
  }

  end() {
    this.root = null;
    this.tips.on = false;
    this.gauge.on = false; this.gauge.relTick = -1;
  }

  // ── 사건 ──

  onEvent(ev, m) {
    const p = m && m.players ? m.players[ev.by] : null;
    const human = !!(p && p.ctrl >= 0 && m.teams[p.team] && m.teams[p.team].human >= 0);
    if (!human) return;
    const g = this.gauge;
    switch (ev.type) {
      case 'shotCharged':
        if (ev.stage === 'start') { g.enterTick = -1; g.overTick = -1; g.relTick = -1; g.grade = ''; this._gaugeTipMaybe(m); }
        else if (ev.stage === 'perfect') g.enterTick = m.tick;
        else if (ev.stage === 'over') g.overTick = m.tick;
        else if (ev.stage === 'cancel') g.relTick = -1;
        break;
      case 'shot':
        if (typeof ev.t === 'number' && typeof ev.pf === 'number' && ev.pf > 0) {
          g.by = ev.by; g.relTick = m.tick; g.relT = ev.t; g.pf = ev.pf; g.pt = ev.pt;
          g.grade = GRADES.includes(ev.grade) ? ev.grade : '';
        }
        break;
      case 'passAim': this.pass.by = ev.by; this.pass.to = ev.to; this.pass.kind = ev.kind || 'ground'; this.pass.tick = m.tick; break;
      default: break;
    }
  }

  // ── 프레임마다 ──

  sync(m, alpha) {
    if (!this.root || !m || !m.players) return;
    const p = humanCtrl(m);
    const play = m.phase === 'play' || m.phase === 'kickoff';
    this._hints(m, p, play);
    this._charge(m, p, alpha);
    this._passHint(m, p, alpha, play);
    this._stamina(m, p, alpha, play);
    this._tips(m, play);
  }

  _touchOn() { const tp = this.hud.ui && this.hud.ui.touch; return !!(tp && tp.visible); }

  /** 화면 자리 (CSS px, HUD 기준) → [x, y, on] 을 out 에 */
  _scr(x, y, z, out) {
    const s = this.hud._toScreen(x, y, z);
    if (!s) { out.on = false; return out; }
    out.x = s.x; out.y = s.y; out.on = !!s.on;
    return out;
  }

  // ── 단추 안내 ──

  _caps(slot, list, pad) {
    for (let i = 0; i < 2; i++) {
      const c = slot.caps[i];
      const name = list[i] || '';
      setText(c, name);
      toggle(c, 'hud-hidden', !name);
      const face = pad ? PAD_FACE[name] || (name ? 'sh' : '') : '';
      const cls = 'hud-key' + (pad ? ' hud-pad' + (face ? ' hud-pad-' + face : '') : '');
      if (c.__cls !== cls) { c.__cls = cls; c.className = cls + (name ? '' : ' hud-hidden'); c['__c_hud-hidden'] = !name; }
    }
  }

  /** 장치 · 방식 · 배치(ctx.input.bindings — 바꾸면 새 객체)가 바뀌었을 때만 모자를 다시 고른다 */
  _capSet(device, scheme) {
    const inp = this.ctx.input;
    const b = inp && inp.bindings;
    if (this.caps && this.capKey === device + scheme && this.capB === b) return this.caps;
    this.capKey = device + scheme; this.capB = b;
    const fb = scheme === 'football';
    const C = (a) => capsOf(b, device, a);
    const sw = fb ? C('mod2') : C('switch');
    this.caps = {
      a: C('a'), b: C('b'), lob: C('lob'), through: C('through'), c: C('c'), s: C('s'), ult: C('ult'),
      sprint: C('sprint'), sw, defSwitch: fb ? [...C('a'), ...sw].slice(0, 2) : sw,
    };
    return this.caps;
  }

  _slot(k, caps, label, pad, off, active, ready, mash) {
    const s = this.slots[k];
    if (!s) return;
    const gone = !caps.length || label === null;
    toggle(s.box, 'hud-gone', gone);
    if (gone) return;
    this._caps(s, caps, pad);
    setText(s.label, label);
    toggle(s.box, 'hud-off', off);
    toggle(s.box, 'hud-active', active);
    toggle(s.box, 'hud-ready', ready);
    toggle(s.box, 'hud-mash', mash);
  }

  _hints(m, p, play) {
    let team = null;
    for (const tm of m.teams) if (tm.human >= 0 && tm.hint) { team = tm; break; }
    const inp = this.ctx.input;
    const device = keyDevice(this.ctx);
    const show = !!team && device !== 'touch' && !this._touchOn() && play;
    toggle(this.hintsEl, 'hud-hidden', !show);
    if (!show) return;
    const scheme = inp && inp.scheme === 'football' ? 'football' : 'classic';
    const fb = scheme === 'football';
    const pad = device === 'pad';
    const K = this._capSet(device, scheme);
    const h = team.hint;
    const lab = (act) => (act && act !== 'none' ? t('hint.' + act) : '');
    const ball = !!(p && p.hasBall);
    const raw = h.a === 'mash' || h.a === 'headerPass' || h.a === 'gkThrow' || h.s === 'mash';
    if (ball || raw || !fb) {
      // 공을 가졌을 때 · 공중볼 · 연타 · 골키퍼 · WASD 이동식: 단추 뜻 = 안내 그대로
      this._slot('a', K.a, lab(h.a), pad, h.a === 'none', false, false, h.a === 'mash');
      this._slot('b', K.b, lab(h.b), pad, h.b === 'none', false, false, false);
      this._slot('lob', K.lob, ball && h.a === 'pass' ? t('hint.lob') : null, pad, false, false, false, false);
      this._slot('through', K.through, ball && h.a === 'pass' ? t('hint.through') : null, pad, false, false, false, false);
    } else {
      // 축구게임식 수비: 패스 단추 = 선수 바꾸기(Q 도), 슛 단추 = 태클 · 타격 · 어깨치기, 로빙 단추 = 슬라이딩
      this._slot('a', K.defSwitch, t('hint.switch'), pad, !h.sw, false, false, false);
      this._slot('b', K.b, lab(h.a), pad, h.a === 'none', false, false, false);
      this._slot('lob', K.lob, h.b === 'tackle' ? t('hint.slide') : null, pad, false, false, false, false);
      this._slot('through', K.through, null, pad, false, false, false, false);
    }
    this._slot('sprint', K.sprint, t('hint.run'), pad, !!(p && p.exhausted), !!(p && p.sprinting), false, false);
    this._slot('c', K.c, lab(h.c) || t('hint.dodge'), pad, h.c === 'none', false, false, false);
    this._slot('s', K.s, lab(h.s) || t('hint.special'), pad, h.s === 'none', false, false, h.s === 'mash');
    this._slot('sw', K.sw, fb ? null : t('hint.switch'), pad, !h.sw, false, false, false);
    this._slot('ult', K.ult, t('hint.ultReady'), pad, !h.ult, false, !!h.ult, false);
  }

  // ── 슛 게이지 ──

  _gaugeTipMaybe(m) {
    const S = this.ctx.settings;
    if (!S || !S.tips || S.tips.gauge || (m.cfg && m.cfg.mode === 'practice')) return;
    this.gaugeTip.tick = m.tick;
    if (this.ctx.save) this.ctx.save.setSetting('tips.gauge', true);
  }

  /** 터치 B 단추 둘레의 슛 게이지 고리 (FOOTBALL2 4.5 — 엄지가 머리 위 막대를 가려도 보이게). 막대와 같은 규칙, 모양은 hudhelp.css .tp-gauge */
  _ring(p) {
    const tp = this.hud.ui && this.hud.ui.touch;
    const b = tp && tp.btn && tp.btn.b;
    if (!b || !b.el) return;
    if (!this.ringEl || this.ringEl.parentNode !== b.el) { this.ringEl = el('div', 'tp-gauge tp-off', b.el); setVar(this.ringEl, '--g-w', GA.ring.widthPx + 'px'); }
    const e = this.ringEl;
    const a = p && p.state === 'charge' && p.sub === 'shot' ? p.act : null;
    const on = !!(a && a.max > 0);
    toggle(e, 'tp-off', !on);
    if (!on) return;
    const t0 = p.stateTick, max = a.max;
    const inWin = a.perfectFrom > 0 && t0 >= a.perfectFrom && t0 <= a.perfectTo;
    const over = t0 >= OVER;
    setVar(e, '--g-u', clamp(t0 / max, 0, 1).toFixed(3));
    setVar(e, '--g-a0', (a.perfectFrom / max).toFixed(3));
    setVar(e, '--g-a1', ((a.perfectTo + 1) / max).toFixed(3));
    setVar(e, '--g-col', inWin ? '#FFD23C' : over ? '#FF3B30' : t0 > GA.whiteTo ? '#FF9A2E' : '#FFFFFF');
    toggle(e, 'tp-over', over);
  }

  _charge(m, p, alpha) {
    this._ring(p);
    const g = this.gauge;
    const max = SH.autoReleaseTicks;
    const charging = !!(p && p.state === 'charge' && p.sub === 'shot' && p.act && p.act.max > 0);
    const relAge = g.relTick >= 0 ? m.tick - g.relTick : 1e9;
    const relOn = !charging && relAge <= GA.releaseHold + GA.releaseFade;
    const q = charging ? p : relOn ? m.players[g.by] : null;
    g.on = charging;
    if (charging) { g.by = p.id; g.t = p.stateTick; g.pf = p.act.perfectFrom; g.pt = p.act.perfectTo; g.max = p.act.max; }
    if (!q) { toggle(this.chargeEl, 'hud-hidden', true); return; }
    const x = q.px + (q.x - q.px) * alpha, z = q.pz + (q.z - q.pz) * alpha;
    const foot = this._scr(x, 0, z, this._f || (this._f = {}));
    const fy = foot.y, fx = foot.x;
    const body = this._scr(x, GA.bodyHeight, z, this._b || (this._b = {}));
    const head = this._scr(x, GA.headY, z, this._h || (this._h = {}));
    if (!head.on && !foot.on) { toggle(this.chargeEl, 'hud-hidden', true); return; }
    toggle(this.chargeEl, 'hud-hidden', false);
    const host = this.ctx.dom && this.ctx.dom.hud;
    const W = (host && host.clientWidth) || 1280, H = (host && host.clientHeight) || 720;
    const touch = this._touchOn();
    const scale = H / REF_H;
    const w = Math.max(touch ? GA.minWidthTouch : GA.minWidth, Math.abs(fy - body.y) * GA.bodyFrac);
    const hh = touch ? Math.max(GA.heightTouch, GA.height720 * scale) : Math.max(GA.heightMin, GA.height720 * scale);
    const cx = clamp(fx, GA.edgePx + w / 2, W - GA.edgePx - w / 2);
    const cy = clamp(head.y - GA.gapPx - hh / 2, GA.edgePx + hh / 2, H - GA.edgePx - hh / 2);
    setStyle(this.chargeEl, 'width', px(w));
    setStyle(this.chargeEl, 'height', px(hh));
    setStyle(this.chargeEl, 'transform', `translate(${px(cx - w / 2)}, ${px(cy - hh / 2)})`);
    const tt = charging ? g.t : g.relT;
    const u = clamp(tt / max, 0, 1);
    setStyle(this.chargeFill, 'transform', `scaleX(${u.toFixed(3)})`);
    const pf = g.pf, pt = g.pt;
    const zoneOk = pf > 0 && pt >= pf;
    setStyle(this.chargeZone, 'left', zoneOk ? ((pf / max) * 100).toFixed(2) + '%' : '0%');
    setStyle(this.chargeZone, 'width', zoneOk ? (((pt - pf + 1) / max) * 100).toFixed(2) + '%' : '0%');
    const inZone = zoneOk && tt >= pf && tt <= pt;
    const over = tt >= OVER;
    let bg;
    if (inZone) bg = '#ffd23c';
    else if (over) bg = '#ff3b30';
    else if (tt > GA.whiteTo) bg = '#ff9a2e';
    else bg = LOW_COLORS[Math.round(clamp(tt / GA.whiteTo, 0, 1) * 8)];
    setStyle(this.chargeFill, 'background', bg);
    toggle(this.chargeFill, 'hud-perfect', inZone);
    toggle(this.chargeEl, 'hud-over', charging && over);
    toggle(this.chargeFill, 'hud-over', charging && over);
    // 뗀 자리 · 등급 번쩍
    toggle(this.chargeRel, 'hud-hidden', !relOn);
    if (relOn) {
      setStyle(this.chargeRel, 'left', (u * 100).toFixed(2) + '%');
      const fade = relAge <= GA.releaseHold ? 1 : clamp(1 - (relAge - GA.releaseHold) / GA.releaseFade, 0, 1);
      setStyle(this.chargeEl, 'opacity', fade.toFixed(2));
    } else setStyle(this.chargeEl, 'opacity', '1');
    const flash = relOn && relAge <= GA.flashTicks ? g.grade : '';
    for (const gr of GRADES) toggle(this.chargeEl, 'hud-g-' + gr, flash === gr);
    // 첫 차지 한 줄 안내
    const tipOn = this.gaugeTip.tick >= 0 && m.tick - this.gaugeTip.tick <= GA.tipTicks && (charging || relOn);
    toggle(this.chargeTip, 'hud-hidden', !tipOn);
  }

  // ── 패스 꼬리표 · 받을 동료 ──

  _passHint(m, p, alpha, play) {
    const P = this.pass;
    let kind = '';
    let live = false;
    const recent = P.tick >= 0 && m.tick - P.tick <= PH.holdTicks && P.by >= 0;
    if (p && play && p.hasBall) {
      const x = humanRec(m, p.team);
      const fb = m.cfg && m.cfg.controlScheme === 'football';
      if (x && x.lob === M_ACT) { kind = P.kind === 'cross' ? 'cross' : 'lob'; live = true; }
      else if (fb && x && x.a === M_ACT) { kind = x.ha >= IN.passHoldTicks ? 'firm' : 'ground'; live = true; }
      else if (!fb && p.hold && p.hold.a > 0) { kind = recent && P.by === p.id ? P.kind : p.hold.a >= IN.passHoldTicks ? 'firm' : 'ground'; live = true; }
    }
    if (!live && recent) kind = P.kind;
    const by = live ? p.id : P.by;
    const q = (live || recent) && kind ? m.players[by] : null;
    toggle(this.passEl, 'hud-hidden', !q);
    if (q) {
      const s = this._scr(q.px + (q.x - q.px) * alpha, PH.labelY, q.pz + (q.z - q.pz) * alpha, this._p || (this._p = {}));
      toggle(this.passEl, 'hud-hidden', !s.on);
      if (s.on) {
        const key = PASS_KEYS[kind] || 'hint.pass';
        setText(this.passEl, t(key));
        setStyle(this.passEl, 'transform', `translate(${px(s.x)}, ${px(s.y)})`);
        this.passEl.dataset.kind = kind;
      }
    }
    // 받을 동료: passAim 의 to (찬 뒤에는 3D 의 갈매기 표시가 ball.pass.to 를 맡는다)
    const r = q && P.by === by && P.to >= 0 ? m.players[P.to] : null;
    const kicked = !!(m.ball && m.ball.pass && m.ball.pass.to === P.to);
    const showR = !!r && !kicked;
    toggle(this.recvEl, 'hud-hidden', !showR);
    if (showR) {
      const s = this._scr(r.px + (r.x - r.px) * alpha, PH.markY, r.pz + (r.z - r.pz) * alpha, this._r || (this._r = {}));
      toggle(this.recvEl, 'hud-hidden', !s.on);
      if (s.on) setStyle(this.recvEl, 'transform', `translate(${px(s.x)}, ${px(s.y)})`);
      const tm = m.teams[r.team];
      setStyle(this.recvEl, 'color', tm && tm.colors ? tm.colors.primary : '#ffffff');
    }
  }

  // ── 체력 막대 ──

  _stamina(m, p, alpha, play) {
    const busy = !!(p && (p.sprinting || (p.stamina ?? STA_MAX) < STA_MAX - 0.5));
    if (busy) this.sta.lastBusy = m.tick;
    const show = !!p && play && m.tick - this.sta.lastBusy <= ST.hideTicks;
    toggle(this.staEl, 'hud-hidden', !show);
    if (!show) return;
    const f = this._scr(p.px + (p.x - p.px) * alpha, 0, p.pz + (p.z - p.pz) * alpha, this._s || (this._s = {}));
    toggle(this.staEl, 'hud-hidden', !f.on);
    if (!f.on) return;
    const host = this.ctx.dom && this.ctx.dom.hud;
    const scale = ((host && host.clientHeight) || REF_H) / REF_H;
    const w = Math.max(ST.widthMin, ST.width720 * scale), h = Math.max(ST.heightMin, ST.height720 * scale);
    setStyle(this.staEl, 'width', px(w));
    setStyle(this.staEl, 'height', px(h));
    setStyle(this.staEl, 'transform', `translate(${px(f.x - w / 2)}, ${px(f.y + ST.offsetPx)})`);
    setStyle(this.staFill, 'transform', `scaleX(${clamp((p.stamina ?? STA_MAX) / STA_MAX, 0, 1).toFixed(3)})`);
    toggle(this.staEl, 'hud-run', !!p.sprinting);
    toggle(this.staEl, 'hud-tired', !!p.exhausted);
  }

  // ── 첫 경기 안내 ──

  /** 이번 경기에 안내를 띄울까: 본 적이 없고(tips.intro), 사람이 장치로 하는 보통 경기. 주소 tips=1 이면 늘, tips=0 이면 안 띄운다.
   *  개발 바로 시작(auto=match — 시험 도구)은 tips=1 일 때만 */
  _tipsBegin() {
    const T = this.tips;
    T.on = false; T.clock = 0; T.last = -1; T.idx = -1; T.done = false;
    const m = this.hud.match;
    const p = this.ctx.params || {};
    const S = this.ctx.settings || {};
    if (!m || !m.cfg || p.tips === false) return;
    const humans = Array.isArray(m.cfg.humans) ? m.cfg.humans : [];
    const real = humans.some((h) => h && h.device && h.device !== 'script');
    const mode = m.cfg.mode || 'quick';
    if (!real || mode === 'practice' || mode === 'demo') return;
    if (p.tips === true) { T.on = true; return; }
    if (p.auto || (S.tips && S.tips.intro)) return;
    T.on = true;
  }

  _tipText(id) {
    const device = keyDevice(this.ctx);
    if (device === 'touch') return t('tip.' + id + '.touch');
    const fb = this.ctx.input && this.ctx.input.scheme === 'football';
    let key = 'tip.' + id;
    if (id === 'pass' && !fb) key = 'tip.pass.classic';
    if (id === 'switch' && fb) key = 'tip.switch.football';
    let s = tk(key, device);
    if (id === 'pass' && device === 'pad' && !fb) s = s.split(',')[0];   // WASD 이동식 패드에는 로빙 · 스루 단추가 없다 (길게 누르면 멀리)
    return s;
  }

  _tips(m, play) {
    const T = this.tips;
    if (!T.on || T.done) { toggle(this.tipEl, 'hud-hidden', true); return; }
    if (T.last < 0) T.last = m.tick;
    if (m.phase === 'play') T.clock += Math.max(0, m.tick - T.last);
    T.last = m.tick;
    const span = TP.showTicks + TP.gapTicks;
    const k = T.clock - TP.startTicks;
    const idx = k < 0 ? -1 : Math.floor(k / span);
    if (idx >= TP.order.length) {
      T.done = true;
      if (this.ctx.save && this.ctx.settings && this.ctx.settings.tips && !this.ctx.settings.tips.intro) this.ctx.save.setSetting('tips.intro', true);
      toggle(this.tipEl, 'hud-hidden', true);
      return;
    }
    const showing = idx >= 0 && k - idx * span < TP.showTicks && play;
    toggle(this.tipEl, 'hud-hidden', !showing);
    if (!showing) return;
    if (idx !== T.idx) {
      T.idx = idx;
      setText(this.tipText, this._tipText(TP.order[idx]));
      this.tipEl.dataset.tip = TP.order[idx];
      this.tipEl.classList.remove('hud-tip-in');
      void this.tipEl.offsetWidth;
      this.tipEl.classList.add('hud-tip-in');
    }
  }
}
