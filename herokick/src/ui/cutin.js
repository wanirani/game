// src/ui/cutin.js — 필살기 컷인 · 격돌 막대 · 골키퍼 타이밍 고리 (ARCHITECTURE 12.6 · 13.4 · 20.8절, BRIEF 5.1 의 1박자). 담당 ui.
// 첫 모습(단순하지만 깔끔한 자리 그림): 그림은 portrait.js 의 그려 낸 컷인(또는 받은 그림), 글자는 DOM(css/cutin.css, 머리말 ci-).
//   보통 컷인   — 팀 색 띠가 시전자 쪽에서 미끄러져 들어온다: 초상 카드 · 종류 · 기술 이름(붓으로 긋듯 드러남) · 영웅 이름 · 대사
//   짧은 컷인   — len ≤ cutin.short: 그림 없이 이름 띠만
//   궁극기      — 화면 전체 그림 + 검은 띠 + 큰 이름
//   격돌 컷인   — 필살 슛이 날아오는 중의 필살 세이브: 쏜 쪽 띠(위, 왼쪽에서)와 막는 쪽 띠(아래, 오른쪽에서)가 함께, 가운데 "격돌!"
//                  chainLen > 1 의 두 번째 컷인도 반대쪽에서 들어온다
//   격돌 막대   — match.clash: 쏜 쪽(왼쪽) · 골키퍼(오른쪽) 초상과 기술 이름, 막대의 경계 = clash.bar, 연타 수, 사람 쪽 "연타!"
//   타이밍 고리 — match.prompt (사람 팀만): 골키퍼 위에서 줄어드는 고리, 판정 창(gkPrompt.perfect/good/ok)에 들면 색이 바뀐다
// 진행은 모두 상태에서 읽는다(컷인 = (cine.t − 1 + alpha) / cine.len, 막대 = clash.bar, 고리 = prompt.ideal − simTick) —
// 프레임이 밀리거나 일시정지해도 맞다(20.8절). 떨림 · 흐르는 속도선 같은 잔움직임만 실제 시간 · CSS 애니메이션이다.
// 모양 값은 아래 표(TIMING · LAYOUT)에 모았다. 고품질 단계는 그림 파일과 css 만 갈아 끼우면 된다.

import { BALANCE } from '../data/index.js';
import { t } from './text.js';
import { cleanText, drawnKit } from './hud.js';
import { cutinImageNow, portraitCanvas, preloadPortraits } from './portrait.js';

const CUT = BALANCE.special.cutin;
const GKP = BALANCE.special.gkPrompt;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/** 컷인 한 번의 시간표 (진행 u 0…1 의 구간) */
export const TIMING = Object.freeze({
  slideIn: [0, 0.14],          // 띠가 들어온다
  face: [0.04, 0.2],           // 초상 카드가 튀어나온다
  name: [0.08, 0.42],          // 기술 이름이 왼쪽부터 드러난다
  quote: [0.3, 0.46],          // 대사가 떠오른다
  out: [0.86, 1],              // 빠져나간다
  ultFlash: [0, 0.06],         // 궁극기: 흰 번쩍임
  ultZoom: [0, 1],             // 궁극기: 그림이 1.12 → 1 로 다가온다
  ultText: [0.1, 0.26],
});

/** 띠의 자리 (화면 높이에 대한 비, 가운데 기준) */
export const LAYOUT = Object.freeze({
  normal: { top: 0.5 },
  short: { top: 0.24 },
  pair: [{ top: 0.36 }, { top: 0.66 }],
  // 격돌 막대의 세로 자리(가운데). 아래가 기본, 골키퍼 · 공 · 슈터가 그 띠에 들어오면 위(점수판 바로 밑)로 옮긴다.
  // 고정 79% 는 세이브 연출의 첫머리(카메라가 아직 중계 자리에서 옮겨 가는 동안)에 골키퍼를 가렸다.
  clashBarTops: [0.79, 0.2],
  clashHalfU: 36,              // 막대 묶음의 반 높이 (기준 px, 초상 60 + 테)
  clashLabelU: 66,             // '연타!' 글자가 막대 위로 솟는 높이 (기준 px)
  clashMarginU: 12,
  clashHoldSec: 0.3,           // 지금 띠가 이만큼 가려야 옮긴다 (막대가 떨지 않게)
  promptY: 1.0,                // 골키퍼 위 고리의 높이 (m)
  gradeSec: 0.7,               // 누른 뒤 등급 글자가 남는 실제 초
});

const KEY_LABEL = { kb: 'U', pad: 'Y', touch: 'S' };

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

/** 띠 하나 (보통 · 짧은 · 격돌의 반쪽) */
class Card {
  constructor(parent) {
    this.root = mk('div', 'ci-card ci-off', parent);
    this.band = mk('div', 'ci-band', this.root);
    this.artBox = mk('div', 'ci-art-box', this.root);
    this.lines = mk('div', 'ci-lines', this.root);
    mk('div', 'ci-edge ci-edge-top', this.root);
    mk('div', 'ci-edge ci-edge-bot', this.root);
    this.face = mk('div', 'ci-face', this.root);
    const txt = mk('div', 'ci-text', this.root);
    this.kind = mk('div', 'ci-kind', txt);
    this.name = mk('div', 'ci-name', txt);
    this.hero = mk('div', 'ci-hero', txt);
    this.quote = mk('div', 'ci-quote', txt);
    this.right = false;
    this.mode = 'normal';
  }

  /** look = { kindText, name, hero, quote, c1, c2, team, right, mode('normal'|'short'|'pair'), slot, art, face } */
  fill(look) {
    this.right = look.right;
    this.mode = look.mode;
    setText(this.kind, look.kindText);
    setText(this.name, look.name);
    setText(this.hero, look.hero);
    setText(this.quote, look.mode === 'short' ? '' : look.quote);
    setVar(this.root, '--ci-c1', look.c1);
    setVar(this.root, '--ci-c2', look.c2);
    setVar(this.root, '--ci-team', look.team);
    const pos = look.mode === 'short' ? LAYOUT.short : look.mode === 'pair' ? LAYOUT.pair[look.slot || 0] : LAYOUT.normal;
    setStyle(this.root, 'top', `${(pos.top * 100).toFixed(1)}%`);
    this.root.className = 'ci-card ci-' + look.mode + (look.right ? ' ci-r' : '');
    this.artBox.textContent = '';
    if (look.art && look.mode !== 'short') this.artBox.appendChild(look.art);
    this.face.textContent = '';
    if (look.face && look.mode !== 'short') this.face.appendChild(look.face);
  }

  /** u = 진행 0…1 */
  progress(u) {
    const T = TIMING;
    const inK = smooth(T.slideIn[0], T.slideIn[1], u);
    const outK = smooth(T.out[0], T.out[1], u);
    const dir = this.right ? 1 : -1;                         // 들어오는 쪽
    const x = dir * (1 - inK) * 115 - dir * outK * 115;
    const skew = this.right ? 4 : -4;
    setStyle(this.root, 'transform', `translate(${x.toFixed(2)}%, -50%) skewY(${skew}deg)`);
    setStyle(this.root, 'opacity', (1 - outK).toFixed(3));
    const fk = smooth(T.face[0], T.face[1], u);
    setStyle(this.face, 'transform', `translateY(-50%) scale(${(0.6 + 0.4 * fk).toFixed(3)}) rotate(${((1 - fk) * dir * -12).toFixed(2)}deg)`);
    setStyle(this.face, 'opacity', fk.toFixed(3));
    const nk = smooth(T.name[0], T.name[1], u);
    const cut = ((1 - nk) * 100).toFixed(1);
    setStyle(this.name, 'clipPath', this.right ? `inset(0 0 0 ${cut}%)` : `inset(0 ${cut}% 0 0)`);
    setStyle(this.quote, 'opacity', smooth(T.quote[0], T.quote[1], u).toFixed(3));
  }

  hide() { this.root.className = 'ci-card ci-off'; }
}

/** 궁극기의 화면 전체 컷인 */
class FullCut {
  constructor(parent) {
    this.root = mk('div', 'ci-ult ci-off', parent);
    this.artBox = mk('div', 'ci-ult-art', this.root);
    this.lines = mk('div', 'ci-ult-lines', this.root);
    mk('div', 'ci-ult-dim', this.root);
    mk('div', 'ci-ult-bar ci-ult-bar-top', this.root);
    mk('div', 'ci-ult-bar ci-ult-bar-bot', this.root);
    const txt = mk('div', 'ci-ult-text', this.root);
    this.tag = mk('div', 'ci-ult-tag', txt);
    this.name = mk('div', 'ci-ult-name', txt);
    this.hero = mk('div', 'ci-ult-hero', txt);
    this.quote = mk('div', 'ci-ult-quote', txt);
    this.txt = txt;
    this.flash = mk('div', 'ci-ult-flash', this.root);
  }

  fill(look) {
    setText(this.tag, t('cutin.ultimate'));
    setText(this.name, look.name);
    setText(this.hero, look.hero);
    setText(this.quote, look.quote);
    setVar(this.root, '--ci-c1', look.c1);
    setVar(this.root, '--ci-c2', look.c2);
    setVar(this.root, '--ci-team', look.team);
    this.artBox.textContent = '';
    if (look.art) this.artBox.appendChild(look.art);
    this.root.className = 'ci-ult';
  }

  progress(u) {
    const T = TIMING;
    const z = 1.12 - 0.12 * smooth(T.ultZoom[0], T.ultZoom[1], u);
    setStyle(this.artBox, 'transform', `scale(${z.toFixed(4)})`);
    const f = 1 - smooth(T.ultFlash[0], T.ultFlash[1], u);
    setStyle(this.flash, 'opacity', (u < T.ultFlash[1] ? f : 0).toFixed(3));
    const tk = smooth(T.ultText[0], T.ultText[1], u);
    setStyle(this.txt, 'transform', `translateX(${((1 - tk) * -30).toFixed(2)}%)`);
    setStyle(this.txt, 'opacity', tk.toFixed(3));
    const nk = smooth(T.name[0] + 0.06, T.name[1] + 0.06, u);
    setStyle(this.name, 'clipPath', `inset(0 ${((1 - nk) * 100).toFixed(1)}% 0 0)`);
    setStyle(this.quote, 'opacity', smooth(T.quote[0] + 0.08, T.quote[1] + 0.08, u).toFixed(3));
    const outK = smooth(T.out[0] + 0.04, T.out[1], u);
    setStyle(this.root, 'opacity', (1 - outK).toFixed(3));
  }

  hide() { this.root.className = 'ci-ult ci-off'; }
}

export class Cutin {
  constructor(ctx, ui) {
    this.ctx = ctx;
    this.ui = ui;
    this.root = null;
    this.on = false;
    this.ownsGauges = true;          // hud.js 는 이것이 참이면 자기의 단순한 고리 · 막대를 숨긴다
    this.cur = null;                 // { id, by, full, pair, len }
    this.lastEnd = -1e9;             // 앞 컷인이 끝난 실제 시각 (연달아 뜨는 컷인 = 반대쪽에서)
    this.lastSide = 0;
    this.artCache = new Map();
    this.faceCache = new Map();
    this.off = { x: 0, y: 0 };
    this.vp = { w: 0, h: 0 };          // #hk-cutin 의 크기 (px)
    this.scr = { x: 0, y: 0 };
    this.clashSlot = { i: 0, key: '', blocked: 0 };
    this.measureAcc = 0;
    this.clock = 0;
    this.lastNow = 0;
    this.mashSeen = [0, 0];
    this.pulse = [0, 0];
    this.grade = { key: '', t: 0, x: 0, y: 0 };
  }

  // ── 준비 ──

  _ensure() {
    if (this.root) return this.root;
    if (!this.ctx.dom || !this.ctx.dom.cutin || typeof document === 'undefined') return null;
    const R = mk('div', 'ci-root', this.ctx.dom.cutin);
    this.root = R;
    this.full = new FullCut(R);
    this.cards = [new Card(R), new Card(R)];
    this.vs = mk('div', 'ci-vs ci-off', R);
    this.vsText = mk('span', 'ci-vs-text', this.vs);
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
    this._measure();
    return R;
  }

  /** 경기의 load(info): 열 명의 초상과 컷인 그림을 미리 받는다(13.4절) */
  async load(info) {
    try { await preloadPortraits(this.ctx, (info && info.heroIds) || []); } catch { /* 그려 낸 그림을 쓴다 */ }
  }

  _measure() {
    if (!this.root || !this.ctx.dom) return;
    const rr = this.ctx.dom.cutin.getBoundingClientRect();
    const cv = this.ctx.dom.canvas ? this.ctx.dom.canvas.getBoundingClientRect() : rr;
    this.off.x = rr.left - cv.left;
    this.off.y = rr.top - cv.top;
    this.vp.w = rr.width;
    this.vp.h = rr.height;
  }

  _data(fn, ...args) {
    try { return this.ctx.data[fn](...args); } catch { return null; }
  }

  /** 필살기 하나의 모양 값 */
  _look(match, specialId, by) {
    const sp = this._data('getSpecial', specialId);
    const p = match && match.players ? match.players[by] : null;
    const hero = this._data('getHero', p ? p.heroId : sp && sp.hero);
    const tm = p && match.teams ? match.teams[p.team] : null;
    const team = tm ? { ...tm, colors: drawnKit(this.ctx, match, p.team) || tm.colors } : null;
    let info = null;
    if (sp) info = this._data('elementInfo', sp.element);
    const c1 = (sp && sp.fx && sp.fx.color) || (info && info.primary) || '#FFFFFF';
    const c2 = (sp && sp.fx && sp.fx.color2) || (info && info.secondary) || c1;
    const kind = sp ? (sp.kind === 'ultimate' ? 'ultimate' : sp.kind) : 'shot';
    return {
      sp, p, hero, team, heroId: p ? p.heroId : sp && sp.hero, teamIdx: p ? p.team : 0,
      c1, c2, teamColor: team && team.colors ? team.colors.primary : '#333844',
      kindText: t('cutin.kind.' + kind),
      name: cleanText(sp ? sp.name : specialId),
      heroName: cleanText(hero ? hero.name : ''),
      quote: cleanText(sp ? sp.quote : ''),
    };
  }

  _art(L, ultimate) {
    const key = `${L.heroId}|${L.sp ? L.sp.id : ''}|${ultimate ? 1 : 0}|${L.teamColor}|${L.team && L.team.colors ? L.team.colors.secondary : ''}`;
    let a = this.artCache.get(key);
    if (!a) {
      a = cutinImageNow(this.ctx, L.heroId, ultimate, L.sp, L.team ? { colors: L.team.colors } : null).el;
      if (this.artCache.size > 24) this.artCache.clear();
      this.artCache.set(key, a);
    }
    return a;
  }

  _face(L, size = 192) {
    const key = `${L.heroId}|${L.teamColor}|${L.team && L.team.colors ? L.team.colors.secondary : ''}|${size}`;
    let f = this.faceCache.get(key);
    if (!f) {
      f = portraitCanvas(this.ctx, L.heroId, size, L.team ? { colors: L.team.colors } : null);
      if (this.faceCache.size > 40) this.faceCache.clear();
      this.faceCache.set(key, f);
    }
    return f;
  }

  _cardLook(L, mode, right, slot) {
    return {
      kindText: L.kindText, name: L.name, hero: L.heroName, quote: L.quote,
      c1: L.c1, c2: L.c2, team: L.teamColor, right, mode, slot,
      art: mode === 'short' ? null : this._art(L, false),
      face: mode === 'short' ? null : this._face(L),
    };
  }

  // ── 12.6절: hud.onEvent 가 special{cutin} 에 부른다 ──

  show(ev, match) {
    if (!this._ensure()) return;
    const L = this._look(match, ev.id, ev.by);
    const len = ev.len || (match && match.cine ? match.cine.len : 0) || 0;
    const short = len > 0 && len <= CUT.short;
    const ultimate = !!(ev.ultimate || (L.sp && L.sp.kind === 'ultimate'));
    const now = this._now();
    const chained = (ev.chainLen > 1 && ev.order >= 2) || (now - this.lastEnd < 0.35);
    let right = L.teamIdx === 1;
    if (chained) right = !this.lastSide;
    // 격돌 컷인: 날아오는 상대의 필살 슛을 막는 필살 세이브
    const b = match && match.ball;
    const incoming = b && b.sp && b.sp.id && b.sp.by !== ev.by && match.players[b.sp.by] && L.p && match.players[b.sp.by].team !== L.p.team;
    const pair = !short && !ultimate && ev.kind === 'save' && incoming;
    this.full.hide();
    this.cards[1].hide();
    toggle(this.vs, 'ci-off', true);
    if (ultimate && !short) {
      this.full.fill({ name: L.name, hero: L.heroName, quote: L.quote, c1: L.c1, c2: L.c2, team: L.teamColor, art: this._art(L, true) });
      this.cards[0].hide();
    } else if (pair) {
      const A = this._look(match, b.sp.id, b.sp.by);
      this.cards[0].fill(this._cardLook(A, 'pair', A.teamIdx === 1, 0));
      this.cards[1].fill(this._cardLook(L, 'pair', !(A.teamIdx === 1), 1));
      setText(this.vsText, t('banner.clash'));
      setVar(this.vs, '--ci-c1', A.c1);
      setVar(this.vs, '--ci-c2', L.c1);
      toggle(this.vs, 'ci-off', false);
      right = !(A.teamIdx === 1);
    } else {
      this.cards[0].fill(this._cardLook(L, short ? 'short' : 'normal', right, 0));
    }
    this.cur = { id: ev.id, by: ev.by, full: ultimate && !short, pair, len };
    this.lastSide = right ? 1 : 0;
    this.on = true;
    this._progress(0);
  }

  _progress(u) {
    const c = this.cur;
    if (!c) return;
    if (c.full) { this.full.progress(u); return; }
    this.cards[0].progress(u);
    if (c.pair) {
      this.cards[1].progress(u);
      const k = smooth(0.12, 0.26, u) * (1 - smooth(TIMING.out[0], TIMING.out[1], u));
      setStyle(this.vs, 'transform', `translate(-50%, -50%) scale(${(0.4 + 0.6 * k + 0.08 * Math.sin(u * 40) * k).toFixed(3)}) rotate(-8deg)`);
      setStyle(this.vs, 'opacity', k.toFixed(3));
    }
  }

  _now() { return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000; }

  /** hud.sync 가 매 프레임 부른다 */
  sync(match, alpha = 1) {
    if (!this._ensure() || !match) return;
    const now = this._now();
    const dt = this.lastNow ? clamp(now - this.lastNow, 0, 0.1) : 0;
    this.lastNow = now;
    this.clock += dt;
    this.measureAcc += dt;
    if (this.measureAcc > 0.5) { this.measureAcc = 0; this._measure(); }
    if (this.on) {
      const c = match.cine;
      if (!c || c.kind !== 'cutin' || (this.cur && c.specialId && c.specialId !== this.cur.id)) this.hide();
      else this._progress(clamp((c.t - 1 + alpha) / Math.max(1, c.len), 0, 1));
    }
    this._prompt(match, dt);
    this._clash(match, dt);
  }

  hide() {
    if (this.on) { this.lastEnd = this._now(); }
    this.on = false;
    this.cur = null;
    if (!this.root) return;
    this.full.hide();
    for (const c of this.cards) c.hide();
    toggle(this.vs, 'ci-off', true);
  }

  /** 경기가 끝날 때 (hud.end) — 고리 · 막대까지 */
  reset() {
    this.hide();
    if (!this.root) return;
    setClass(this.prompt, 'ci-prompt ci-off');
    toggle(this.clash, 'ci-off', true);
    setClass(this.gradeEl, 'ci-grade ci-off');
    this.grade.t = 0;
  }

  dispose() {
    if (this.root) this.root.remove();
    this.root = null;
    this.on = false;
    this.artCache.clear();
    this.faceCache.clear();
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
      this.grade.x = g ? g.x : 0; this.grade.y = g ? g.y : 0;
      setText(this.gradeEl, t('banner.grade.' + pr.grade));
      setClass(this.gradeEl, 'ci-grade ci-grade-' + pr.grade);
    }
    if (this.grade.t > 0) {
      this.grade.t -= dt;
      const k = clamp(this.grade.t / LAYOUT.gradeSec, 0, 1);
      setStyle(this.gradeEl, 'transform', `translate(${this.grade.x.toFixed(1)}px, ${(this.grade.y - (1 - k) * 30).toFixed(1)}px) translate(-50%, -50%) scale(${(1 + 0.25 * k).toFixed(3)})`);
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
    const dev = this.ctx.input && this.ctx.input.lastDevice;
    setText(this.promptKey, KEY_LABEL[dev] || KEY_LABEL.kb);
    setClass(this.prompt, 'ci-prompt ci-z-' + zone);
  }

  // ── 격돌 막대 (match.clash) ──

  _clashFace(side, m, pid) {
    const p = m.players[pid];
    if (!p) return;
    const colors = m.teams[p.team] ? drawnKit(this.ctx, m, p.team) : null;
    const key = p.heroId + '|' + (colors ? colors.primary + colors.secondary : '');
    if (side.faceKey === key) return;
    side.faceKey = key;
    side.face.textContent = '';
    side.face.appendChild(portraitCanvas(this.ctx, p.heroId, 96, colors ? { colors } : null));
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
    for (const q of pts) if (q.y >= top && q.y <= bot && Math.abs(q.x - w / 2) <= half) return true;
    return false;
  }

  /** 격돌이 서는 첫 그림에서 자리를 고르고(아래가 주인공을 가리고 위가 비면 위), 그 뒤에는 지금 띠가 clashHoldSec 동안
   *  가리고 다른 띠가 비어 있을 때만 옮긴다 (카메라가 격돌 샷으로 옮겨 가는 동안 막대가 떨지 않게) */
  _clashPlace(m, c, sh, gk, dt) {
    const S = this.clashSlot;
    const key = c.shooter + ':' + c.gk + ':' + c.shotId;
    const fresh = S.key !== key;
    if (fresh) { S.key = key; S.blocked = 0; this._measure(); }
    const pts = [];
    const add = (x, y, z) => { const q = this._toScreen(x, y, z); if (q && q.on) pts.push({ x: q.x, y: q.y }); };
    if (gk) { add(gk.x, 0, gk.z); add(gk.x, 1.9, gk.z); }
    if (m.ball && !m.ball.hidden) add(m.ball.x, m.ball.y, m.ball.z);
    if (sh) { add(sh.x, 0, sh.z); add(sh.x, 1.8, sh.z); }
    const label = c.stage === 'struggle';
    if (fresh) {
      S.i = this._clashBlocks(0, pts, label) && !this._clashBlocks(1, pts, label) ? 1 : 0;
    } else {
      const other = 1 - S.i;
      if (this._clashBlocks(S.i, pts, label) && !this._clashBlocks(other, pts, label)) S.blocked += dt;
      else S.blocked = 0;
      if (S.blocked >= LAYOUT.clashHoldSec) { S.i = other; S.blocked = 0; }
    }
    const want = String(S.i);
    if (fresh || this.clash.dataset.slot !== want) {
      this.clash.dataset.slot = want;
      setStyle(this.clash, 'top', `${(LAYOUT.clashBarTops[S.i] * 100).toFixed(1)}%`);
    }
  }

  _clash(m, dt) {
    const c = m.clash;
    const show = !!(c && c.stage !== 'result' && !(m.cine && m.cine.kind === 'cutin'));
    toggle(this.clash, 'ci-off', !show);
    if (!show) { this.mashSeen[0] = this.mashSeen[1] = 0; this.clashSlot.key = ''; return; }
    const sh = m.players[c.shooter], gk = m.players[c.gk];
    this._clashPlace(m, c, sh, gk, dt);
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
    setVar(this.clash, '--ci-ta', sh ? m.teams[sh.team].colors.primary : '#888888');
    setVar(this.clash, '--ci-tb', gk ? m.teams[gk.team].colors.primary : '#888888');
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
      setText(side.mash, String(mash[i] || 0));
      setStyle(side.mash, 'transform', `scale(${(1 + 0.45 * this.pulse[i]).toFixed(3)})`);
    }
    const shake = (0.6 + 2.4 * Math.abs(c.bar || 0)) * (c.stage === 'struggle' ? 1 : 0.3);
    const jx = Math.sin(this.clock * 61) * shake, jy = Math.cos(this.clock * 47) * shake * 0.6;
    setStyle(this.clashBar, 'transform', `translate(${jx.toFixed(2)}px, ${jy.toFixed(2)}px)`);
    const humA = !!(sh && m.teams[sh.team].human >= 0), humB = !!(gk && m.teams[gk.team].human >= 0);
    toggle(this.clashLabel[0], 'ci-off', !(c.stage === 'struggle' && humA));
    toggle(this.clashLabel[1], 'ci-off', !(c.stage === 'struggle' && humB));
  }
}
