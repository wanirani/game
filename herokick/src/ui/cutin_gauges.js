// src/ui/cutin_gauges.js — 격돌 막대 · 골키퍼 타이밍 고리 (ARCHITECTURE 12.6 · 20.8절). 담당 ui.
// cutin.js 에서 그대로 옮겼다(동작 · 모양 값은 같다) — 컷인 틀(cutin_frame.js)이 만들고 매 프레임 sync 를 부른다.
//   격돌 막대   — match.clash: 쏜 쪽(왼쪽) · 골키퍼(오른쪽) 초상과 기술 이름, 막대의 경계 = clash.bar, 연타 수, 사람 쪽 "연타!"
//   타이밍 고리 — match.prompt (사람 팀만): 골키퍼 위에서 줄어드는 고리, 판정 창(gkPrompt.perfect/good/ok)에 들면 색이 바뀐다
// 진행은 상태에서 읽는다(막대 = clash.bar, 고리 = prompt.ideal − simTick). 떨림만 실제 시간이다.

import { BALANCE } from '../data/index.js';
import { t, keyDevice, keyNamesOf } from './text.js';
import { cleanText, drawnKit, plateOf } from './hud.js';
import { portraitCanvas } from './portrait.js';
import { gradeKey } from './cuelook.js';

const GKP = BALANCE.special.gkPrompt;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const GAUGE_LAYOUT = Object.freeze({
  // 격돌 막대의 세로 자리(가운데). 아래가 기본, 골키퍼 · 공 · 슈터가 그 띠에 들어오면 위(점수판 바로 밑)로 옮긴다.
  // 고정 79% 는 세이브 연출의 첫머리(카메라가 아직 중계 자리에서 옮겨 가는 동안)에 골키퍼를 가렸다.
  clashBarTops: [0.79, 0.2],
  clashHalfU: 36,              // 막대 묶음의 반 높이 (기준 px, 초상 60 + 테)
  clashLabelU: 66,             // '연타!' 글자가 막대 위로 솟는 높이 (기준 px)
  clashMarginU: 12,
  promptY: 1.0,                // 골키퍼 위 고리의 높이 (m)
  gradeSec: 0.7,               // 누른 뒤 등급 글자가 남는 실제 초
  gradeCut: [0.5, 0.84],       // 컷인이 뜨면 등급 글자가 비키는 자리 (화면의 몫): 가운데의 '격돌!' 과 기술 이름 아래
});
const LAYOUT = GAUGE_LAYOUT;

function mk(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

function setText(e, v) {
  const s = String(v ?? '');
  if (e.__t !== s) { e.__t = s; e.textContent = s; }
}

function setStyle(e, prop, v) {
  const k = '__s_' + prop;
  if (e[k] !== v) { e[k] = v; e.style[prop] = v; }
}

function setVar(e, name, v) {
  const k = '__v_' + name;
  if (e[k] !== v) { e[k] = v; e.style.setProperty(name, v); }
}

function setClass(e, v) {
  if (e.__cls !== v) { e.__cls = v; e.className = v; }
}

function toggle(e, cls, on) {
  const k = '__c_' + cls;
  if (e[k] !== on) { e[k] = on; e.classList.toggle(cls, on); }
}

export class Gauges {
  /** R = .ci-root. view = { off: {x, y}, vp: {w, h} } — 컷인 틀이 재어 둔 #hk-cutin 의 자리 · 크기 (함께 쓴다) */
  constructor(ctx, ui, R, view) {
    this.ctx = ctx;
    this.ui = ui;
    this.off = view.off;
    this.vp = view.vp;
    this.measure = view.measure;
    this.scr = { x: 0, y: 0 };
    this.clashSlot = { i: 0, key: '' };
    this.clashFit = null;
    this.clock = 0;
    this.mashSeen = [0, 0];
    this.pulse = [0, 0];
    this.grade = { key: '', t: 0, x: 0, y: 0 };
    // 타이밍 고리
    this.prompt = mk('div', 'ci-prompt ci-off', R);
    this.promptWin = mk('div', 'ci-prompt-win', this.prompt);
    this.promptRing = mk('div', 'ci-prompt-ring', this.prompt);
    this.promptKey = mk('div', 'ci-prompt-key', this.prompt);
    this.gradeEl = mk('div', 'ci-grade ci-off', R);
    // 격돌 막대
    const C = mk('div', 'ci-clash ci-off', R);
    setStyle(C, 'top', `${(LAYOUT.clashBarTops[0] * 100).toFixed(1)}%`);
    this.clash = C;
    this.clashSide = [0, 1].map((i) => {
      const s = mk('div', 'ci-clash-side ' + (i ? 'ci-clash-r' : 'ci-clash-l'), C);
      const face = mk('div', 'ci-clash-face', s);
      const txt = mk('div', 'ci-clash-txt', s);
      const name = mk('div', 'ci-clash-name', txt);
      const sp = mk('div', 'ci-clash-sp', txt);
      const mash = mk('div', 'ci-clash-mash', s);
      return { root: s, face, name, sp, mash, faceKey: '' };
    });
    const bar = mk('div', 'ci-clash-bar', C);
    this.clashBar = bar;
    this.clashFillL = mk('div', 'ci-clash-fill ci-clash-fill-l', bar);
    this.clashFillR = mk('div', 'ci-clash-fill ci-clash-fill-r', bar);
    this.clashSpark = mk('div', 'ci-clash-spark', bar);
    this.clashLabel = [0, 1].map((i) => mk('div', 'ci-clash-label ' + (i ? 'ci-clash-label-r' : 'ci-clash-label-l'), C, t('hud.mash')));
  }

  _data(fn, ...args) {
    try { return this.ctx.data[fn](...args); } catch { return null; }
  }

  /** 매 프레임. dt = 실제 초 */
  sync(m, dt) {
    this.clock += dt;
    this._prompt(m, dt);
    this._clash(m, dt);
  }

  /** 경기가 끝날 때 */
  reset() {
    setClass(this.prompt, 'ci-prompt ci-off');
    toggle(this.clash, 'ci-off', true);
    setClass(this.gradeEl, 'ci-grade ci-off');
    this.grade.t = 0;
  }

  // ── 타이밍 고리 (match.prompt) ──

  _toScreen(x, y, z) {
    const st = this.ctx.stage;
    if (!st || typeof st.worldToScreen !== 'function') return null;
    const on = st.worldToScreen({ x, y, z }, this.scr);
    this.scr.x -= this.off.x; this.scr.y -= this.off.y;
    this.scr.on = on;
    return this.scr;
  }

  _prompt(m, dt) {
    const pr = m.prompt;
    const team = pr && m.teams ? m.teams[pr.team] : null;
    const gk = pr && m.players ? m.players[pr.gk] : null;
    const human = !!(team && team.human >= 0);
    const onPad = !!(this.ui && this.ui.touch && this.ui.touch.ownsPrompt);   // 20.12절: 터치 패드가 S 단추 위에 그린다
    const live = !!(pr && gk && human && !(pr.pressed >= 0)) && !onPad;
    const s = live ? this._toScreen(gk.x, LAYOUT.promptY, gk.z) : null;
    if (!s || !s.on) setClass(this.prompt, 'ci-prompt ci-off');
    if (pr && human && pr.pressed >= 0 && pr.grade && this.grade.key !== pr.shotId + ':' + pr.pressed) {
      this.grade.key = pr.shotId + ':' + pr.pressed;
      this.grade.t = LAYOUT.gradeSec;
      const g = gk ? this._toScreen(gk.x, LAYOUT.promptY + 0.6, gk.z) : null;
      this.grade.x = g && g.on ? g.x : this.vp.w * 0.5; this.grade.y = g && g.on ? g.y : this.vp.h * 0.24;      // 골키퍼가 화면 밖이면 위쪽 가운데
      setText(this.gradeEl, t(gradeKey(pr.grade, pr.pressed, pr.ideal)));
      setClass(this.gradeEl, 'ci-grade ci-grade-' + pr.grade);
      // 골키퍼가 화면 끝에 서 있어도 말이 다 보이게 (1.25배로 커져서 뜨고, 뜨는 동안 30 px 오른다. 위는 점수판 아래)
      const w = this.gradeEl.offsetWidth * 0.625 + 12, h = this.gradeEl.offsetHeight * 0.625;
      this.grade.x = clamp(this.grade.x, Math.min(w, this.vp.w / 2), Math.max(this.vp.w - w, this.vp.w / 2)); this.grade.y = clamp(this.grade.y, this.vp.h * 0.1 + h + 30, this.vp.h - h - 12);
    }
    if (this.grade.t > 0) {
      this.grade.t -= dt;
      const k = clamp(this.grade.t / LAYOUT.gradeSec, 0, 1);
      const cut = !!(m.cine && m.cine.kind === 'cutin' && m.cine.len > 0 && this.vp.w > 0);
      const x = cut ? this.vp.w * LAYOUT.gradeCut[0] : this.grade.x, y = cut ? this.vp.h * LAYOUT.gradeCut[1] : this.grade.y - (1 - k) * 30;
      setStyle(this.gradeEl, 'transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(1 + 0.25 * k).toFixed(3)})`);
      setStyle(this.gradeEl, 'opacity', Math.min(1, k * 2).toFixed(3));
      if (this.grade.t <= 0) setClass(this.gradeEl, 'ci-grade ci-off');
    }
    if (!s || !s.on) return;
    const span = Math.max(1, pr.ideal - pr.start);
    const left = pr.ideal - m.simTick;
    const k = clamp(left / span, -0.25, 1);
    const zone = Math.abs(left) <= GKP.perfectTicks ? 'perfect' : Math.abs(left) <= GKP.goodTicks ? 'good' : Math.abs(left) <= GKP.okTicks ? 'ok' : 'wait';
    setStyle(this.prompt, 'transform', `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`);
    setStyle(this.promptRing, 'transform', `translate(-50%, -50%) scale(${(1 + 1.8 * Math.max(0, k)).toFixed(3)})`);
    const winScale = 1 + 1.8 * (GKP.okTicks / span);
    setStyle(this.promptWin, 'transform', `translate(-50%, -50%) scale(${winScale.toFixed(3)})`);
    // 단추 이름은 지금 쓰는 조작 방식 · 장치의 것 (축구게임식 Space · RB, WASD 이동식 U · Y, 터치 S). 긴 이름은 납작한 판에 쓴다
    const key = keyNamesOf(this.ctx.input && this.ctx.input.scheme, keyDevice(this.ctx)).S;
    setText(this.promptKey, key);
    setClass(this.promptKey, 'ci-prompt-key' + (key.length > 2 ? ' ci-key-long' : key.length > 1 ? ' ci-key-two' : ''));
    setClass(this.prompt, 'ci-prompt ci-z-' + zone);
  }

  // ── 격돌 막대 (match.clash) ──

  _clashFace(side, m, pid) {
    const man = m.players[pid];
    if (!man) return;
    const p = { team: man.team, heroId: this.ctx.data.whoOf(m, man) };     // 일반 선수는 정의, 영웅은 id
    const colors = m.teams[p.team] ? drawnKit(this.ctx, m, p.team) : null;
    const key = (p.heroId.id || p.heroId) + '|' + (colors ? colors.primary + colors.secondary : '');
    if (side.faceKey === key) return;
    side.faceKey = key;
    side.face.textContent = '';
    // 초상이 있는 영웅은 HUD 와 같은 얼굴 그림, 없으면 이름 글자 칸
    const hud = this.ui && this.ui.hud, team = colors ? { colors } : null;
    side.face.appendChild(hud && hud._portrait ? hud._portrait(p.heroId, team, 97, '') : portraitCanvas(this.ctx, p.heroId, 96, team));
    const hero = this._data('getHero', p.heroId);
    setText(side.name, cleanText(hero ? hero.name : ''));
  }

  /** 막대의 띠가 골키퍼(발 · 머리) · 공 · 슈터를 가리는가. tops[i] 자리, label = '연타!' 글자까지 */
  _clashBlocks(i, pts, label) {
    const h = this.vp.h, w = this.vp.w;
    if (!(h > 0 && w > 0)) return false;
    const u = h / 720;
    const cy = LAYOUT.clashBarTops[i] * h;
    const top = cy - (label ? LAYOUT.clashLabelU : LAYOUT.clashHalfU) * u - LAYOUT.clashMarginU * u;
    const bot = cy + (LAYOUT.clashHalfU + LAYOUT.clashMarginU) * u;
    const half = (this.clash.offsetWidth || 760 * u) / 2 + LAYOUT.clashMarginU * u;
    const cx = i === 0 && this.clashFit ? this.clashFit.x : w / 2;
    for (const q of pts) if (q.y >= top && q.y <= bot && Math.abs(q.x - cx) <= half) return true;
    return false;
  }

  /** 격돌이 서는 첫 그림에서 자리를 고르고(아래가 주인공을 가리고 위가 비면 위) 끝날 때까지 옮기지 않는다: 만남을 보는 동안 움직이는 것은 공과 두 선수뿐 */
  _clashPlace(m, c, sh, gk) {
    const S = this.clashSlot;
    const key = c.shooter + ':' + c.gk + ':' + c.shotId;
    if (S.key === key) return;
    S.key = key; this.measure(); this.clashFit = this._clashFit();
    const pts = [];
    const add = (x, y, z) => { const q = this._toScreen(x, y, z); if (q && q.on) pts.push({ x: q.x, y: q.y }); };
    if (gk) { add(gk.x, 0, gk.z); add(gk.x, 1.9, gk.z); }
    if (m.ball && !m.ball.hidden) add(m.ball.x, m.ball.y, m.ball.z);
    if (sh) { add(sh.x, 0, sh.z); add(sh.x, 1.8, sh.z); }
    const label = c.stage === 'struggle';
    S.i = this.clashFit || (this._clashBlocks(0, pts, label) && !this._clashBlocks(1, pts, label)) ? 1 : 0;      // 터치는 늘 위: 아래에는 두드릴 단추와 손이 있다
    this.clash.dataset.slot = String(S.i);
    setStyle(this.clash, 'top', `${(LAYOUT.clashBarTops[S.i] * 100).toFixed(1)}%`);
    const F = S.i === 0 ? this.clashFit : null;
    setStyle(this.clash, 'left', F ? `${F.x.toFixed(1)}px` : '50%');
    setStyle(this.clash, 'width', F ? `${F.w.toFixed(1)}px` : '');
  }

  /** 터치: 단추들이 아래 막대의 오른쪽 이름을 덮는다. 막대를 화면 왼쪽 끝과 단추 사이에 맞춘다 → { x 가운데, w 폭 } | null */
  _clashFit() {
    const T = this.ui && this.ui.touch;
    if (!T || !T.visible || !T.corner) return null;
    const u = this.vp.h / 720;
    if (!(this.vp.w > 0)) return null;
    const c = T.corner(), left = c ? Math.min(this.vp.w, c.x * window.innerWidth) : this.vp.w;      // 재어 둔 자리: 격돌이 뜨는 그림에서 다시 재지 않는다
    const x0 = 14 * u, x1 = left - 12 * u, w = Math.min(980 * u, x1 - x0);
    return { x: Math.min(this.vp.w / 2, x1 - w / 2), w };
  }

  _clash(m, dt) {
    const c = m.clash;
    const show = !!(c && c.stage === 'struggle' && c.t > (c.split || 0));      // 두 영웅의 반반 그림이 걷힌 뒤부터. 연타가 없는 만남에는 띄우지 않는다
    toggle(this.clash, 'ci-off', !show);
    if (!show) { this.mashSeen[0] = this.mashSeen[1] = 0; this.clashSlot.key = ''; return; }
    const sh = m.players[c.shooter], gk = m.players[c.gk];
    this._clashPlace(m, c, sh, gk);
    const L = this.clashSide[0], R = this.clashSide[1];
    this._clashFace(L, m, c.shooter);
    this._clashFace(R, m, c.gk);
    const spA = this._data('getSpecial', c.shotId), spB = c.saveId ? this._data('getSpecial', c.saveId) : null;
    setText(L.sp, cleanText(spA ? spA.name : ''));
    setText(R.sp, cleanText(spB ? spB.name : ''));
    const ca = (spA && spA.fx && spA.fx.color) || (sh ? m.teams[sh.team].colors.primary : '#FFFFFF');
    const cb = (spB && spB.fx && spB.fx.color) || (gk ? m.teams[gk.team].colors.primary : '#FFFFFF');
    setVar(this.clash, '--ci-a', ca);
    setVar(this.clash, '--ci-b', cb);
    setVar(this.clash, '--ci-ta', sh ? plateOf(m.teams[sh.team].colors.primary).bg : '#888888');      // 점수판과 같은 팀 색
    setVar(this.clash, '--ci-tb', gk ? plateOf(m.teams[gk.team].colors.primary).bg : '#888888');
    const u = clamp(((c.bar || 0) + 1) / 2, 0, 1);
    setStyle(this.clashFillL, 'transform', `scaleX(${u.toFixed(4)})`);
    setStyle(this.clashFillR, 'transform', `scaleX(${(1 - u).toFixed(4)})`);
    setStyle(this.clashSpark, 'left', `${(u * 100).toFixed(2)}%`);
    const mash = c.mash || [0, 0];
    for (let i = 0; i < 2; i++) {
      if ((mash[i] || 0) > this.mashSeen[i]) this.pulse[i] = 1;
      this.mashSeen[i] = mash[i] || 0;
      this.pulse[i] = Math.max(0, this.pulse[i] - dt * 6);
      const side = this.clashSide[i];
      setText(side.mash, mash[i] > 0 ? String(mash[i]) : '');                // 아직 두드리지 않은 쪽의 0 은 적지 않는다
      setStyle(side.mash, 'transform', `scale(${(1 + 0.45 * this.pulse[i]).toFixed(3)})`);
    }
    // 두드리기가 끝나 막대가 멈췄다: 떨림이 그치고 진 쪽이 어두워진다. 곧 뜨는 글자와 같은 말을 막대가 먼저 한다
    const still = !!c.end && c.t > c.end;
    toggle(this.clash, 'ci-clash-still', still);
    toggle(L.root, 'ci-clash-lost', still && c.bar < 0);
    toggle(R.root, 'ci-clash-lost', still && c.bar > 0);
    toggle(this.clashFillL, 'ci-clash-lost', still && c.bar < 0);
    toggle(this.clashFillR, 'ci-clash-lost', still && c.bar > 0);
    const shake = still ? 0 : 0.6 + 2.4 * Math.abs(c.bar || 0);
    const jx = Math.sin(this.clock * 61) * shake, jy = Math.cos(this.clock * 47) * shake * 0.6;
    setStyle(this.clashBar, 'transform', `translate(${jx.toFixed(2)}px, ${jy.toFixed(2)}px)`);
    const humA = !!(sh && m.teams[sh.team].human >= 0), humB = !!(gk && m.teams[gk.team].human >= 0);
    toggle(this.clashLabel[0], 'ci-off', still || !humA);
    toggle(this.clashLabel[1], 'ci-off', still || !humB);
  }
}
