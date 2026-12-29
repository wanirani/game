// src/ui/cutin_frame.js — 겹으로 쌓은 필살기 컷인의 틀 (FEEL_SPEC F-02 의 보여 주는 쪽 · ARCHITECTURE 12.6 · 13.4절). 담당 ui.
//# allFunctionsCalledOnLoad
// cutin.js 가 경기 길에서 import() 로 받는다(타이틀까지 받는 양에 들지 않는다). 완성된 영웅 그림은 파일만 넣으면 이 틀에 들어온다
// (찾는 차례는 cutin_art.js). 글자는 DOM, 모양은 css/cutin.css 의 ci-f-.
//
// 겹 (아래 → 위): 옻칠 어둠 · 뒤의 속도선 → 비스듬한 띠(검은 옻칠 + 팀 색 붓 자국 + 속도선 + 금박 조각, 금박 테) →
//   영웅 그림(먹 그림자가 뒤따르는 시차, 띠 위로 튀어나온다) → 붓글씨(영웅 이름 · 기술 이름이 찍힌다) · 대사 자막 → 넘겨주는 빛.
// 갈래:
//   big    슛 · 세이브 필살기의 큰 컷인
//   ult    궁극기: 띠 둘(그림 띠 + 이름 띠) + 화면 가득 붓 제목
//   clash  두 필살기가 처음 만나는 순간(슛 대 세이브 · 돌파 대 수비): 먼저 쓴 쪽(위)과 맞선 쪽(아래, 반대편에서)이 맞부딪는 갈라진 화면
//   band   돌파 · 수비 필살기, 30초 안의 되풀이, 셋째로 쌓인 컷인: 좁은 그림 띠가 정지 뒤에도 경기 위로 흘러 나간다.
//          상대의 필살기에 맞서는 것과 두 번째부터의 돌파 · 수비는 정지 없이 띠만 흐른다 — 공과 골키퍼가 없는 가장자리에
//   strip  설정 '짧게': 더 좁은 띠, 정지가 풀리면 바로 빠진다.   설정 '끔' = 아무것도 띄우지 않는다
// 시간: 정지 길이는 sim 이 준 것(special{cutin}.len · match.cine.len)만 쓴다 — 늘리지 않는다. 정지 동안은 cine.t 로, 정지가
//   풀린 뒤(넘겨주기 · 흐르는 꼬리)는 match.tick 으로 간다. 일시정지 · 프레임 밀림에도 맞다(20.8절).
// 넘겨주기: 정지가 풀리기 전에 글자 · 그림이 빠지고 어둠이 걷히며, 띠는 장면 효과 위에서 시전자 쪽으로 닫혀 금빛 한 줄로 사라진다.
// 값: 박자 · 세기 = BALANCE.feel.cutin, 자리 · 크기 = 아래 LOOK. 매 프레임 쓰는 것은 transform · opacity 뿐이다.

import { BALANCE } from '../data/index.js';
import { cutinVariant, cutinPace, onStage } from '../data/cutin_rule.js';
import { breathe } from '../core/slice.js';
import { t } from './text.js';
import { cleanText, drawnKit } from './hud.js';
import { artNow, preloadArt, warmSilhouette, textures, streaks } from './cutin_art.js';
import { Gauges } from './cutin_gauges.js';
import { setText, setStyle, setVar } from './domset.js';

const CUT = BALANCE.special.cutin;
const F = BALANCE.feel.cutin;
const TPS = 60;
const BAND_W = 1.4;                        // 띠의 폭 ÷ 화면 폭 (css 의 140%)
const CHAIN = 300;                         // 내 필살 돌파가 끝나고 이 틱 안의 필살 슛은 '이어서!' (GROW_SPEC 3.3)

/** 갈래별 자리 · 크기 (720p 기준 px). y = 띠 가운데의 세로 자리(화면 높이 비), h = 띠 높이, zoom = 그림 높이 ÷ 띠 높이,
 *  up = 그림이 띠 위로 솟을 수 있는 높이 ÷ 띠 높이, faceY = 얼굴의 자리(띠 높이 비), faceX = 얼굴 ↔ 화면 끝, textX = 글자 칸 ↔ 그림 쪽 화면 끝 */
export const LOOK = Object.freeze({
  big: { y: [0.5], h: [300], zoom: 1.62, up: 0.46, faceY: 0.37, faceX: 240, textX: 455, fs: 100, lines: 2, gen: 1.28 },
  ult: { y: [0.4, 0.86], h: [330, 96], zoom: 1.56, up: 0.42, faceY: 0.36, faceX: 265, textX: 60, fs: 60, lines: 1, title: 208, gen: 1.28 },
  clash: { y: [0.3, 0.7], h: [236, 236], zoom: 1.72, up: 0.2, faceY: 0.4, faceX: 205, textX: 400, fs: 68, lines: 2, gen: 1.18 },
  band: { y: [0.215, 0.7], h: [118], zoom: 2.6, up: 0.3, faceY: 0.45, faceX: 150, textX: 305, fs: 58, lines: 1, gen: 1.06 },
  strip: { y: [0.215, 0.7], h: [86], zoom: 3.0, up: 0.16, faceY: 0.47, faceX: 118, textX: 240, fs: 46, lines: 1, gen: 1 },
});

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const seg = (x, a, b) => (x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a));
const out3 = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const in2 = (x) => x * x;
const io = (x) => x * x * (3 - 2 * x);
const back = (x) => { const y = x - 1; return 1 + 2.70158 * y * y * y + 1.70158 * y * y; };
const bell = (x, a, b) => { const k = seg(x, a, b); return k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI); };

function mk(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

function setClass(e, v) {
  if (e.__cls !== v) { e.__cls = v; e.className = v; }
}

const U = (n) => `calc(${n.toFixed(1)} * var(--ci-u))`;

/** 띠 하나: 옻칠 창 · 붓 자국 · 금박 테 · 그림 · 글자 */
const PREFIT = 12;                 // 막 뒤에서 한꺼번에 재는 이름의 수
const letters = (name) => name.replace(/\s/g, '').length;
/** 재기 전의 글자 크기 (720 기준): 긴 이름은 처음부터 작게 */
const nameSize = (name, lk) => { const n = letters(name); return lk.fs * (n <= 5 ? 1 : n <= 7 ? 0.9 : n <= 9 ? 0.8 : 0.7); };
const titleSize = (name, lk) => { const n = letters(name); return lk.title * (n <= 5 ? 1 : n <= 7 ? 0.86 : n <= 9 ? 0.74 : 0.66); };

class Slot {
  constructor(parent) {
    this.root = mk('div', 'ci-f-slot', parent);
    this.band = mk('div', 'ci-f-band', this.root);
    this.win = mk('div', 'ci-f-win', this.band);
    this.winIn = mk('div', 'ci-f-win-in', this.win);
    mk('div', 'ci-f-lacq', this.winIn);
    this.sweep = mk('div', 'ci-f-sweep', this.winIn);
    this.sweep2 = mk('div', 'ci-f-sweep ci-f-sweep2', this.winIn);
    this.lines = mk('canvas', 'ci-f-lines-in', mk('div', 'ci-f-lines', this.winIn));
    this.lines.width = 512; this.lines.height = 160;
    mk('div', 'ci-f-fleck-in', mk('div', 'ci-f-fleck', this.winIn));
    this.sheen = mk('div', 'ci-f-sheen', this.winIn);
    this.edgeT = mk('div', 'ci-f-edge ci-f-edge-t', this.band);
    this.pop = mk('div', 'ci-f-pop', this.band);
    this.popIn = mk('div', 'ci-f-pop-in', mk('div', 'ci-f-pop-up', this.pop));
    this.edgeB = mk('div', 'ci-f-edge ci-f-edge-b', this.band);
    this.text = mk('div', 'ci-f-text', this.band);
    this.tag = mk('div', 'ci-f-tag', this.text);
    this.hero = mk('div', 'ci-f-hero', this.text);
    this.nameW = mk('div', 'ci-f-name-w', this.text);
    this.ink = mk('div', 'ci-f-ink', this.nameW);
    this.name = mk('div', 'ci-f-name', this.nameW);
    this.quote = mk('div', 'ci-f-quote', this.text);
    this.note = mk('div', 'ci-f-note', this.text);      // 띠 아래에 매달리는 금빛 표: '처음 쓰는 필살기' · '이어서!' (내 선수의 것만)
    this.flip = false;
    this.tilt = 0;
    this.tdir = -1;
    this.ghost = null;
    this.cy = 0.5;
  }

  /**
   * L = 필살기의 모양 값(_look), o = { i, flip, y, h, tilt, lk(LOOK 의 한 줄), rec(그림 또는 null), ghost, tag, quote, own(내 선수의 것 { gold, note } 또는 없음) }
   */
  fill(L, o) {
    const rec = o.rec;
    this.flip = !!o.flip;
    this.tilt = o.flip ? -o.tilt : o.tilt;         // 뒤집힌 칸에서도 화면에 보이는 기울기는 같다
    this.tdir = o.flip ? 1 : -1;
    this.cy = o.y;
    this.c1 = L.c1; this.h = o.h;
    setClass(this.root, `ci-f-slot ci-f-s${o.i}` + (o.flip ? ' ci-f-flip' : '') + (rec ? (rec.pop ? '' : ' ci-f-panm') : ' ci-f-noart') + (o.own && o.own.gold ? ' ci-f-master' : ''));
    const R = this.root;
    setVar(R, '--ci-c1', L.c1);
    setVar(R, '--ci-c2', L.c2);
    setVar(R, '--ci-team', L.teamColor);
    setVar(R, '--ci-team2', L.teamColor2);
    setVar(R, '--ci-f-y', `${(o.y * 100).toFixed(1)}%`);
    setVar(R, '--ci-f-h', String(o.h));
    setVar(R, '--ci-f-tilt', `${this.tilt}deg`);
    setVar(R, '--ci-f-up', String(o.lk.up));
    setVar(R, '--ci-f-tx', String(o.lk.textX));
    setText(this.tag, o.tag);
    setText(this.hero, L.heroName);
    setText(this.name, L.name);
    if (this.name.dataset.t !== L.name) this.name.dataset.t = L.name;   // 검은 테의 밑겹 (css ::before)
    setText(this.quote, o.quote ? L.quote : '');
    setText(this.note, o.own ? o.own.note : '');
    // 그림
    this.popIn.textContent = '';
    this.ghost = null;
    if (rec) {
      if (rec.pop) this._place(rec, o);
      else {
        setVar(R, '--ci-f-fx', `${(rec.focus[0] * 100).toFixed(0)}%`);
        setVar(R, '--ci-f-fy', `${(rec.focus[1] * 100).toFixed(0)}%`);
        for (const k of ['width', 'height', 'top', 'right']) rec.el.style[k] = '';
      }
      if (rec.pop && rec.ghost && o.ghost) { this.ghost = rec.ghost; this.popIn.appendChild(rec.ghost); }
      this.popIn.appendChild(rec.el);
    }
  }

  /** 오려 낸 그림의 자리: 얼굴(focus)이 띠의 (faceX, faceY)에 오게, 띠 높이의 zoom 배로 */
  _place(rec, o) {
    const lk = o.lk, bandH = o.h;
    const zoom = lk.zoom * (rec.src === 'gen' ? (lk.gen || 1) : 1);   // 자리 표시 실루엣은 윗몸뿐이라 더 당겨 잡는다
    const artH = zoom * bandH, artW = artH * (rec.w / Math.max(1, rec.h));
    const fx = rec.focus[0], fy = rec.focus[1];
    // 띠가 기울어 있어 띠 아래 테의 화면 끝은 띠 안의 자리보다 안쪽이다 — 그만큼 밖으로 민다
    const th = Math.abs(o.tilt) * Math.PI / 180;
    const lean = 0.5 * bandH * Math.sin(th) + 540 * (1 - Math.cos(th));
    let right = lk.faceX - (1 - fx) * artW - lean;        // 그림의 오른쪽 끝 ↔ 화면 끝 (음수 = 화면 밖)
    if (rec.bleedR) right = Math.min(right, -lean - 14);  // 오른쪽에서 잘린 그림은 화면 끝 밖으로
    let top = (lk.up + lk.faceY - fy * zoom) * bandH;  // 그림 칸(띠 위로 up 만큼 솟은 칸)의 위에서
    if (rec.bleedB) top = Math.max(top, (lk.up + 1.04) * bandH - artH);   // 아래에서 잘린 그림은 띠 아래 테 밑으로
    const r = `calc(${(100 * (BAND_W - 1) / 2 / BAND_W).toFixed(3)}% + ${right.toFixed(1)} * var(--ci-u))`;
    for (const el of [rec.el, rec.ghost]) {
      if (!el) continue;
      el.style.width = U(artW);
      el.style.height = U(artH);
      el.style.top = U(top);
      el.style.right = r;
    }
  }

  /** x = 띠의 축을 따른 자리(띠 폭 %, + = 들어온 쪽), dy = 세로 px, open = 창이 열린 정도, a = 창 안의 진하기 */
  setBand(x, dy, open, a) {
    setStyle(this.band, 'transform', `translateY(-50%) translateY(${dy.toFixed(1)}px) rotate(${this.tilt}deg) translateX(${x.toFixed(2)}%)`);
    const o = open < 0.012 ? 0.012 : open;
    setStyle(this.win, 'transform', `scaleY(${o.toFixed(4)})`);
    setStyle(this.winIn, 'transform', `scaleY(${(1 / o).toFixed(3)})`);
    const e = ((1 - o) * 50).toFixed(2);
    setStyle(this.edgeT, 'transform', `translateY(${e}%)`);
    setStyle(this.edgeB, 'transform', `translateY(${-e}%)`);
    setStyle(this.win, 'opacity', a.toFixed(2));
  }

  setBandA(a) { setStyle(this.band, 'opacity', a.toFixed(2)); }

  /** k1 · k2 = 붓 자국 둘이 그어진 정도 0…1 */
  setSweep(k1, k2) {
    setStyle(this.sweep, 'transform', `translateX(${((1 - k1) * 118).toFixed(1)}%)`);
    setStyle(this.sweep2, 'transform', `translateX(${((1 - k2) * 118).toFixed(1)}%)`);
  }

  /** x = 그림의 자리(띠 폭 %), a = 진하기, gx = 먹 그림자가 뒤처진 거리(그림 폭 %), z = 배율 */
  setArt(x, a, gx, z = 1) {
    setStyle(this.popIn, 'transform', `translateX(${x.toFixed(2)}%) scale(${z.toFixed(3)})`);
    setStyle(this.popIn, 'opacity', clamp(a, 0, 1).toFixed(2));
    if (this.ghost) setStyle(this.ghost, 'transform', `translate(${gx.toFixed(2)}%, 2.5%) scale(1.05)`);
  }

  _fade(el, a) {
    const k = clamp(a, 0, 1);
    setStyle(el, 'opacity', k.toFixed(2));
    setStyle(el, 'transform', `translateX(${((1 - k) * 38 * this.tdir).toFixed(1)}%)`);
  }

  setTag(a) { this._fade(this.tag, a); }
  setHero(a) { this._fade(this.hero, a); }

  /** a = 진하기, s = 배율 (크게 떨어져 제 크기로 찍힌다), ink = 밑의 붓 자국이 그어진 정도 */
  setName(a, s, ink) {
    setStyle(this.name, 'opacity', clamp(a, 0, 1).toFixed(2));
    setStyle(this.name, 'transform', `scale(${s.toFixed(3)})`);
    setStyle(this.ink, 'transform', `scaleX(${clamp(ink, 0, 1).toFixed(3)})`);
    setStyle(this.ink, 'opacity', (clamp(a, 0, 1) * 0.9).toFixed(2));
  }

  setQuote(a) {
    const k = clamp(a, 0, 1);
    setStyle(this.quote, 'opacity', k.toFixed(2));
    setStyle(this.quote, 'transform', `translateY(${((1 - k) * 60).toFixed(1)}%)`);
  }

  /** 위에서 내려와 띠에 매달린다 */
  setNote(a) {
    if (!this.note.textContent) return;
    const k = clamp(a, 0, 1);
    setStyle(this.note, 'opacity', k.toFixed(2));
    setStyle(this.note, 'transform', `translateY(${((k - 1) * 60).toFixed(1)}%)`);
  }

  /** k = 금빛 윤이 띠를 한 번 훑는 진행 0…1 */
  setSheen(k, a) {
    setStyle(this.sheen, 'transform', `translateX(${(-110 + k * 900).toFixed(1)}%) skewX(-24deg)`);
    setStyle(this.sheen, 'opacity', (k <= 0 || k >= 1 ? 0 : a).toFixed(2));
  }
}

export class CutinFrame {
  constructor(ctx, ui) {
    this.ctx = ctx;
    this.ui = ui;
    this.root = null;
    this.late = [];            // 아직 받지 않은 궁극기 그림 (preloadArt)
    this.gauges = null;
    this.off = { x: 0, y: 0 };
    this.vp = { w: 0, h: 0 };           // #hk-cutin 의 크기 (px)
    this.scr = { x: 0, y: 0, on: false };
    this.measureAcc = 0;
    this.lastNow = 0;
    this.used = new Map();              // 필살기 id → 마지막으로 컷인이 뜬 틱 (되풀이 판정)
    this.usedOf = null;
    this.usedTick = 0;
    this.lastFlip = false;
    this.padDim = false;                // 큰 컷인 동안 터치 패드를 흐리게 했는가 (html.ci-dim)
    this.lastEndTick = -1e9;
    this.lastEndOf = null;
    this.warmOf = null;
    this.warmI = 0;
    this.fitCache = new Map();
    this.brush = true;
    // 내 선수의 필살기 (GROW_SPEC 3.5): slot 내 칸(-1 없음) · master 숙련 · fresh 아직 써 본 적 없는 종류 · run 돌파를 쓰는 중 · end 돌파가 끝난 틱. gold · note = 지금 뜨는 컷인의 것
    this.own = { slot: -1, master: null, fresh: null, run: false, end: -1e9, gold: false, note: '' };
    // 지금 떠 있는 컷인 하나 (다시 쓴다)
    this.run = {
      on: false, v: '', id: '', by: -1, len: 0, len0: 0, k: 1, lead: 0, tail: 0, tt: 0, lastT: 0, endTick: -1, cancel: false,
      dim: 0, shake: 0, quote: false, soft: false, flashed: false, hit: false, low: false, total: 0, outN: 0, drift: 0, dy: 0, cy: 0.5, sx: 0, sy: 0, son: false,
    };
  }

  // ── 준비 ──

  _ensure() {
    if (this.root) return this.root;
    if (!this.ctx.dom || !this.ctx.dom.cutin || typeof document === 'undefined') return null;
    const R = mk('div', 'ci-root', this.ctx.dom.cutin);
    this.root = R;
    const Fr = mk('div', 'ci-f ci-off', R);
    this.frame = Fr;
    this.dim = mk('div', 'ci-f-dim', Fr);
    this.rays = mk('div', 'ci-f-rays', Fr);
    this.raysIn = mk('canvas', 'ci-f-rays-in', this.rays);
    this.raysIn.width = 704; this.raysIn.height = 576;
    this.slots = [new Slot(Fr), new Slot(Fr)];
    this.seam = mk('div', 'ci-f-seam', Fr);
    this.title = mk('div', 'ci-f-title', Fr);
    this.titleInk = mk('div', 'ci-f-title-ink', this.title);
    this.titleIn = mk('div', 'ci-f-title-in', this.title);
    this.stamp = mk('div', 'ci-f-stamp', Fr);
    this.flare = mk('div', 'ci-f-flare', Fr);
    const tex = textures();
    setVar(Fr, '--ci-f-ink', tex.ink);
    setVar(Fr, '--ci-f-fleck', tex.fleck);
    this._measure();
    this.stale = false; this.beat = 0;
    if (!this.onSize) { this.onSize = () => { this.stale = true; }; addEventListener('resize', this.onSize); }
    this.gauges = new Gauges(this.ctx, this.ui, R, { off: this.off, vp: this.vp, measure: () => { if (this.stale) this._measure(); } });
    return R;
  }

  /** 경기의 load(info): 두 팀의 컷인 그림을 받아 디코딩하고, 붓 글꼴 · 무늬를 준비한다 (13.4절) */
  async load(info) {
    const ctx = this.ctx;
    const q = ctx.quality && ctx.quality.name;
    const jobs = [];
    const X = info && info.context, C = X && X.mode === 'career' ? X.career : null, O = this.own;
    O.slot = C && Number.isInteger(C.mySlot) ? C.mySlot : -1; O.master = (C && C.master) || null; O.fresh = C && C.spNew ? [...C.spNew] : null; O.run = false; O.end = -1e9;
    this.late = [];
    jobs.push(preloadArt(ctx, info, { ghost: q !== 'low' }).then((l) => { this.late = l || []; }, () => null));
    // 붓 글꼴 (css/fonts.css 의 'HK Brush'). 파일이 없다고 알려진 실행에서는 묻지 않고 제목 글꼴로 쓴다
    const A = ctx.assets;
    this.brush = !(A && typeof A.has === 'function' && A.has('fonts/brush.woff2') === false);
    if (this.brush && typeof document !== 'undefined' && document.fonts && document.fonts.load) {
      jobs.push(Promise.race([
        document.fonts.load("40px 'HK Brush'", t('banner.clash')).catch(() => null),
        new Promise((r) => setTimeout(r, 1500)),
      ]));
    }
    await Promise.all(jobs);
    this._ensure();
  }

  /**
   * 막 뒤에서 (scenes/match.js → hud.prepare): 이 경기에 나올 이름이 칸에 드는 글자 크기를 미리 잰다.
   * 재는 일은 글자를 놓고 읽기를 되풀이한다. 컷인이 뜨는 바로 그 그림에서 하면 필살기마다 한 번씩 멈칫한다
   */
  async prepare(match) {
    if (!this._ensure() || !match || this.run.on) return;
    this._measure();
    const fr = this.frame, S = this.slots[0], opt = match.cfg && match.cfg.options ? match.cfg.options.cutin : null;
    if (opt === 'off' || !(this.vp.h > 0)) return;
    // 갈래(글꼴 · 틀이 같은 것)마다 모아 한꺼번에 놓고 한꺼번에 읽는다: 하나씩 재면 이름마다 배치를 다시 계산해 경기마다 1초 넘게(×4) 걸렸다
    const groups = new Map(), seen = new Set();
    for (const p of match.players) for (const id of Object.values((p.d && p.d.sp) || {})) {
      if (!id) continue;
      const L = this._look(match, id, p.id), first = L.kind === 'ultimate' ? 'ult' : L.kind === 'shot' || L.kind === 'save' ? 'big' : null;
      for (const v of opt === 'short' ? ['strip', 'clash'] : [first, 'band', 'clash']) {
        const key = v === 'ult' ? `${L.name}|title` : `${L.name}|${v}|0`;
        if (!v || seen.has(key) || this.fitCache.has(key)) continue;
        seen.add(key);
        const cls = `ci-f ci-f-v-${v}` + (this.brush && typeof L.heroId === 'string' ? '' : ' ci-f-nobrush');
        if (!groups.has(cls)) groups.set(cls, []);
        groups.get(cls).push({ v, L, key });
      }
    }
    fr.style.visibility = 'hidden';
    try {
      for (const [cls, list] of groups) for (let i = 0; i < list.length; i += PREFIT) {
        setClass(fr, cls);
        const part = list.slice(i, i + PREFIT).map((q) => this._stand(S, q));
        for (const q of part) fr.appendChild(q.root);
        this._solve(part);
        for (const q of part) {
          q.root.remove();
          this.fitCache.set(q.key, q.fs);
          if (q.v !== 'ult') this.fitCache.set(`${q.L.name}|${q.v}|1`, q.fs);          // 뒤집힌 칸도 너비는 같다
        }
        await breathe();
        if (this.run.on) return;
      }
    } finally { fr.style.visibility = ''; if (!this.run.on) setClass(fr, 'ci-f ci-off'); }
  }

  _measure() {
    if (!this.root || !this.ctx.dom) return;
    this.stale = false;
    const rr = this.ctx.dom.cutin.getBoundingClientRect();
    const cv = this.ctx.dom.canvas ? this.ctx.dom.canvas.getBoundingClientRect() : rr;
    this.off.x = rr.left - cv.left;
    this.off.y = rr.top - cv.top;
    if (rr.width !== this.vp.w || rr.height !== this.vp.h) this.fitCache.clear();
    this.vp.w = rr.width;
    this.vp.h = rr.height;
  }

  /** 궁극기 그림은 그 영웅의 기력이 한 칸 모자라는 데까지 찼을 때 받는다 (한 경기에 한 번도 안 쓰는 일이 많다) */
  _lateArt(match) {
    const pr = match.cfg && match.cfg.practice, near = BALANCE.ki.cost.ultimate - 1;
    const ripe = new Set((match.players || []).filter((p) => (pr && pr.infiniteKi) || p.ki >= near).map((p) => this._data('whoOf', match, p)));
    this.late = this.late.filter((x) => { if (!ripe.has(x.heroId)) return true; x.get(); return false; });
  }

  _data(fn, ...args) {
    try { return this.ctx.data[fn](...args); } catch { return null; }
  }

  /** 필살기 하나의 모양 값 */
  _look(match, specialId, by) {
    const sp = this._data('getSpecial', specialId);
    const p = match && match.players ? match.players[by] : null;
    const heroId = p ? this._data('whoOf', match, p) : sp && sp.hero;
    const hero = this._data('getHero', heroId);
    const tm = p && match.teams ? match.teams[p.team] : null;
    const colors = tm ? (drawnKit(this.ctx, match, p.team) || tm.colors) : null;
    let info = null;
    if (sp) info = this._data('elementInfo', sp.element);
    const c1 = (sp && sp.fx && sp.fx.color) || (info && info.primary) || '#FFFFFF';
    const c2 = (sp && sp.fx && sp.fx.color2) || (info && info.secondary) || c1;
    const kind = sp ? sp.kind : 'shot';
    return {
      sp, p, hero, heroId, colors, teamIdx: p ? p.team : 0,
      c1, c2, teamColor: colors ? colors.primary : '#B8862B', teamColor2: colors && colors.secondary ? colors.secondary : '#22252C',
      kind, kindText: t('cutin.kind.' + kind),
      name: cleanText(sp ? sp.name : specialId),
      heroName: cleanText(hero ? hero.name : ''),
      quote: cleanText((sp && sp.quote) || (hero && hero.cry && hero.cry[kind]) || ''),
    };
  }

  _art(L, ultimate, flip) {
    return artNow(this.ctx, L.heroId, L.sp ? L.sp.id : null, ultimate, L.colors, !!flip);
  }

  _toScreen(x, y, z) {
    const st = this.ctx.stage;
    if (!st || typeof st.worldToScreen !== 'function') return null;
    let on = false;
    try { on = st.worldToScreen({ x, y, z }, this.scr); } catch { return null; }
    this.scr.x -= this.off.x; this.scr.y -= this.off.y;
    this.scr.on = on;
    return this.scr;
  }

  /** 내 선수의 필살기면 그 컷인에 더할 것 { gold 금빛 테, note 띠 아래의 표 }, 아니면 null. 돌파가 끝나고 chain 틱 안의 슛은 '이어서!' (화면만 센다. 힘은 같다) */
  _mine(by, kind, tick) {
    const O = this.own;
    if (by !== O.slot) return null;
    O.gold = !!O.master && O.master[kind] === 5; O.note = '';
    if (O.fresh && O.fresh.includes(kind)) O.note = t('career.sp.first.use');
    else if (O.master && kind === 'shot' && tick - O.end <= CHAIN) O.note = t('career.sp.chain');
    if (kind === 'dribble') { O.run = true; O.end = tick; } else { O.run = false; O.end = -1e9; }
    return O;
  }

  /** 어느 갈래로 띄울까 (F-02). → 'big' | 'ult' | 'clash' | 'band' | 'strip' | null(띄우지 않는다) */
  _variant(ev, match, L, len, repeat) {
    const opt = match && match.cfg && match.cfg.options ? match.cfg.options.cutin : null;
    return cutinVariant(F, CUT, ev, opt, ev.kind || L.kind, len, repeat);   // 소리(audio/matchfx.js)와 같은 식
  }

  // ── 12.6절: hud.onEvent 가 special{cutin} 에 부른다 ──

  show(ev, match) {
    if (!this._ensure()) return;
    const L = this._look(match, ev.id, ev.by);
    const len = ev.len || 0;
    const tick = match ? match.tick | 0 : 0;
    const own = this._mine(ev.by, ev.kind || L.kind, tick);
    if (this.usedOf !== match || tick < this.usedTick) { this.used.clear(); this.usedOf = match; this.lastEndTick = -1e9; }
    this.usedTick = tick;
    const last = this.used.get(ev.id);
    const repeat = last !== undefined && tick - last < F.repeatSec * TPS;
    this.used.set(ev.id, tick);
    const v = this._variant(ev, match, L, len, repeat);
    if (!v) { if (ev.len > 0) this._off(); return; }             // 그림 없이 지나가는 필살기는 앞의 그림을 지우지 않는다
    const chained = (ev.chainLen > 1 && (ev.order || 1) >= 2) || (this.lastEndOf === match && tick - this.lastEndTick < 20);
    // 팀 0(오른쪽으로 공격)은 왼쪽에서 들어와 오른쪽을 본다 = 그림을 뒤집는다. 팀 1 은 그림 그대로 오른쪽에서
    let flip = L.teamIdx !== 1;
    if (chained) flip = !this.lastFlip;
    const lk = LOOK[v];
    const q = this.ctx.quality && this.ctx.quality.name;
    const low = q === 'low';
    const soft = !!(this.ctx.settings && this.ctx.settings.reduceFlash);
    const r = this.run;
    r.on = true; r.v = v; r.id = ev.id; r.by = ev.by; r.split = ev.split > 0;
    r.len = r.len0 = Math.max(1, len);
    r.k = cutinPace(F, v, r.len);
    r.lead = Math.min((F.lead[v] || 0) * r.k, r.len * 0.3);
    r.tail = v === 'band' && !(len > 0) ? ev.band : v === 'band' ? clamp(F.flow.total - r.len, F.flow.minTail, F.flow.maxTail) : (F.handoff[v] || 0);
    r.total = r.len + r.tail;
    r.outN = v === 'band' ? F.flow.out : F.handoff.strip + 2;
    r.drift = v === 'band' ? F.flow.drift : 0;
    r.tt = 0; r.lastT = 0; r.endTick = -1; r.cancel = false; r.flashed = false; r.hit = false;
    r.dim = F.dim[v] || 0;
    r.shake = (F.shakePx[v] || 0) * (this.vp.h / 720 || 1);
    r.quote = (v === 'big' || v === 'ult') && r.len >= F.quoteMin && !!L.quote;
    r.soft = soft; r.dy = 0; r.son = false; r.low = false;
    const fr = this.frame;
    setClass(fr, `ci-f ci-f-v-${v}` + (low ? ' ci-f-low' : '') + (soft ? ' ci-f-soft' : '') + (this.brush && typeof L.heroId === 'string' ? '' : ' ci-f-nobrush'));
    setVar(fr, '--ci-c1', L.c1);
    setVar(fr, '--ci-c2', L.c2);
    setVar(fr, '--ci-f-rot', `${F.tilt[v]}deg`);
    const S = this.slots;
    const ghost = !low;
    const tilt = F.tilt[v] || 0;
    if (v === 'clash') {
      const A = this._look(match, ev.vs.id, ev.vs.by);     // 먼저 쓴 쪽
      const aFlip = A.teamIdx !== 1;
      S[0].fill(A, { i: 0, flip: aFlip, y: lk.y[0], h: lk.h[0], tilt, lk, rec: this._art(A, false, aFlip), ghost, tag: A.kindText, quote: false });
      S[1].fill(L, { i: 1, flip: !aFlip, y: lk.y[1], h: lk.h[1], tilt, lk, rec: this._art(L, false, !aFlip), ghost, tag: L.kindText, quote: false });
      setText(this.stamp, t('banner.clash'));
      this.stamp.dataset.t = t('banner.clash');
      setVar(fr, '--ci-c1', A.c1);
      setVar(fr, '--ci-c2', L.c1);
      flip = !aFlip;                                      // 막는 쪽이 들어온 쪽
      this._fit(S[0], `${A.name}|clash`, lk);
      this._fit(S[1], `${L.name}|clash`, lk);
    } else if (v === 'ult') {
      S[0].fill(L, { i: 0, flip, y: lk.y[0], h: lk.h[0], tilt, lk, rec: this._art(L, true, flip), ghost, tag: '', quote: false });
      // 이름 띠의 글자는 띠의 낮은 끝에 놓인다 — 화면이 넓을수록 더 내려가므로 그만큼 띠를 올린다 (글자가 화면 아래 끝에 걸리지 않게)
      const y1 = Math.min(lk.y[1], 0.925 - 0.44 * Math.tan(Math.abs(tilt) * Math.PI / 180) * (this.vp.h > 0 ? this.vp.w / this.vp.h : 16 / 9));
      S[1].fill(L, { i: 1, flip: !flip, y: y1, h: lk.h[1], tilt, lk, rec: null, ghost: false, tag: t('cutin.ultimate'), quote: r.quote });
      setText(this.titleIn, L.name);
      this.titleIn.dataset.t = L.name;
      setClass(this.title, 'ci-f-title' + (flip ? ' ci-f-tflip' : ''));
      this._fitTitle(L.name, lk);
    } else {
      // 좁은 띠는 시전자 · 공을 가리지 않는 쪽(위 · 아래)에 둔다
      // 터치는 늘 위다: 아래에는 스틱과 S 단추가 있고, 컷인 동안 카메라가 시전자를 화면 가운데로 옮겨 가운데도 비워 두어야 한다.
      // 시전자가 위쪽에 있던 때에는 컷인 뒤에 흘러 나가는 시간을 줄여 중계 화면의 그를 덜 가린다. S 를 박자에 맞춰 누르는 동안(타이밍 고리)도 위에 둔다
      let y = lk.y[0];
      r.low = false;
      if (v === 'band' && !(len > 0)) { y = this._bandEdge(match, lk); r.low = y > 0.5; }
      else if (lk.y.length > 1 && L.p && !this._promptOn(match)) {
        const s = this._toScreen(L.p.x, 1.0, L.p.z);
        if (s && s.on && this.vp.h > 0 && s.y / this.vp.h < 0.42) {
          if (this._touchPad()) { if (v === 'band') { r.tail = F.flow.minTail; r.total = r.len + r.tail; } }
          else { y = lk.y[1]; r.low = true; }
        }
      }
      if (own && own.fresh) own.fresh = own.fresh.filter((k) => k !== (ev.kind || L.kind));      // 이 경기에 두 번째부터는 처음이 아니다
      S[0].fill(L, { i: 0, flip, y, h: lk.h[0], tilt, lk, rec: this._art(L, false, flip), ghost, tag: L.kindText, quote: r.quote, own });
      setClass(S[1].root, 'ci-f-slot ci-off');
      this._fit(S[0], `${L.name}|${v}`, lk);
    }
    const asp = this.vp.h > 0 ? this.vp.w / this.vp.h : 16 / 9;
    for (let i = 0; i < (v === 'clash' || v === 'ult' ? 2 : 1); i++) streaks(S[i].lines, { color: S[i].c1, wide: 2.52, span: 1.12, tall: S[i].h, asp });
    if (v !== 'band' && v !== 'strip') streaks(this.raysIn, { color: v === 'clash' ? S[0].c1 : L.c1, wide: 2.3, span: 1.1, tall: 936, asp });
    r.cy = S[0].cy;
    this.lastFlip = flip;
    // 뜨는 순간의 섬광 — fx 의 문을 지난다(F-27: 세기 상한 · 초당 횟수 · '번쩍임 줄이기'). 격돌은 맞부딪는 박자에 낸다
    if (v === 'big') this._flash(L.c1, F.flash.big, 4);
    else if (v === 'ult') this._flash('#FFFFFF', F.flash.ult, 5);
    this._pose(0, match);
  }

  /** 멈추지 않는 띠의 자리: 공도 골키퍼도 없는 위쪽 가장자리, 거기 있으면 아래쪽 가장자리. 높이 솟은 공과 바닥의 골키퍼가 둘 다 차지했으면 그 사이.
   *  터치에서는 아래를 쓰지 않는다: 단추가 기술 이름을, 띠가 스틱과 내 선수의 카드를 덮는다. 늘 위다 — 돌파 · 수비 때는 카메라가 시전자와 공을 열 틱 안에 가운데로 옮겨 주므로 위에 있던 것도 곧 드러난다.
   *  날아가는 슛의 공이나 그 골키퍼가 정말 위쪽 띠 밑에 들 때만 가운데로 내린다 (가운데가 비었을 때) */
  _bandEdge(match, lk) {
    const b = match.ball, gk = b.sp ? match.players[(1 - b.sp.team) * 5] : null, H = this.vp.h, live = match.spx ? match.spx.live : [];
    if (live.some((R) => (R.kind === 'shot' || R.kind === 'ultimate') && R.phase === 'windup')) return lk.y[0];      // 차는 사람이 화면 아래에 크게 섰다: 막으러 온 영웅은 위로
    if (this._touchPad()) {
      const y0 = H < 430 ? 0.25 : lk.y[0];      // 작은 전화기: 제자리면 일시정지 단추를 반 초쯤 덮는다
      const half = (lk.h[0] / 1440 + 0.03) * H, tan = Math.tan((F.tilt.band * Math.PI) / 180);
      const under = (y) => [b, { x: gk.x, y: 1.6, z: gk.z }].some((q) => { const s = this._toScreen(q.x, q.y, q.z); return s && s.on && Math.abs(s.y - y * H - (s.x - this.vp.w / 2) * tan) < half; });
      return gk && H > 0 && under(y0) && !under(0.53) ? 0.53 : y0;
    }
    let top = false, low = false;
    for (const q of [b, gk && { x: gk.x, y: 1.6, z: gk.z }]) {
      const s = q && H > 0 ? this._toScreen(q.x, q.y, q.z) : null;
      if (!s) continue;
      if (!s.on || s.y / H < 0.4) top = true;
      if (s.on && s.y / H > 0.66) low = true;
    }
    return top ? low ? 0.53 : 0.83 : lk.y[0];
  }

  /** 필살기가 화면을 가진 동안 터치 단추를 흐리게. 막는 사람의 세이브 단추와 연타 단추는 또렷해야 하므로 그때는 그대로 둔다 */
  _quietPad(match) {
    if (!match || this._promptOn(match)) return false;
    // 컷인과 발사 사이의 준비 동작, 골의 첫머리에서 단추가 번쩍 밝아졌다 도로 흐려지지 않게
    if (!onStage(match)) return (this.padDim && match.phase === 'goal') || !!(match.spx && match.spx.live.some((r) => r.phase === 'windup' && (r.kind === 'shot' || r.kind === 'ultimate')));
    const c = match.clash;
    if (c && c.stage === 'struggle' && c.t > c.split) for (const id of [c.shooter, c.gk]) if (match.teams[match.players[id].team].human >= 0) return false;
    return true;
  }

  /** 사람 팀의 타이밍 고리가 떠 있는가 */
  _promptOn(match) {
    const pr = match && match.prompt, T = pr && match.teams ? match.teams[pr.team] : null;
    return !!(T && T.human >= 0 && !(pr.pressed >= 0));
  }

  /** 터치 패드가 화면에 있는가 */
  _touchPad() { const T = this.ui && this.ui.touch; return !!(T && T.visible); }

  _flash(color, alpha, frames) {
    const fx = this.ctx.fx;
    if (!(alpha > 0) || !fx || typeof fx.screenFlash !== 'function') return;
    try { fx.screenFlash(color, alpha, frames); } catch { /* 섬광 없이 간다 */ }
  }

  /** 막 뒤에서 재는 이름 하나의 자리: 글자에 드는 것만 베낀 빈 칸 (그림 · 무늬는 뺀다) */
  _stand(S, q) {
    const lk = LOOK[q.v];
    if (q.v === 'ult') {
      setText(this.titleIn, q.L.name); this.titleIn.dataset.t = q.L.name; setClass(this.title, 'ci-f-title');
      const root = this.title.cloneNode(true), name = root.lastElementChild;
      return { ...q, root, box: root, name, prop: '--ci-f-ts', fs: titleSize(q.L.name, lk), lines: 2.35, px: false };
    }
    S.fill(q.L, { i: 0, flip: false, y: lk.y[0], h: lk.h[0], tilt: F.tilt[q.v] || 0, lk, rec: null, ghost: false, tag: q.L.kindText, quote: false });
    const root = S.root.cloneNode(false), band = root.appendChild(S.band.cloneNode(false)), box = band.appendChild(S.text.cloneNode(true));
    return { ...q, root, box, name: box.querySelector('.ci-f-name'), prop: '--ci-f-fs', fs: nameSize(q.L.name, lk), lines: lk.lines + 0.35, px: true };
  }

  /** list = [{ root(크기를 거는 요소), prop, box(칸), name(글자), fs, lines, px }]: 칸에 들 때까지 최대 세 번 줄인다. 쓰기를 모두 한 다음 읽기를 모두 한다 */
  _solve(list) {
    const u = this.vp.h / 720 || 1;
    let open = list;
    for (let i = 0; i < 3 && open.length; i++) {
      for (const q of open) q.root.style.setProperty(q.prop, q.fs.toFixed(1));
      for (const q of open) {
        q.w = q.name.scrollWidth; q.h = q.name.offsetHeight; q.bw = q.box.clientWidth;
        q.line = q.px ? (parseFloat(getComputedStyle(q.name).fontSize) || q.fs * u) * 1.04 : q.fs * u;         // 줄 하나의 높이. 작은 화면에서는 css 의 바닥값이 더 클 수 있다
      }
      open = open.filter((q) => {
        if (!(q.bw > 0) || !(q.w > 0)) return false;
        if (q.w <= q.bw + 1 && q.h / Math.max(1, q.line) <= q.lines) return false;
        q.fs *= q.w > q.bw + 1 ? Math.max(0.62, (q.bw / q.w) * 0.97) : 0.85;
        return true;
      });
    }
  }

  /** 기술 이름이 글자 칸에 들게 글자 크기를 정한다 (한 번 재고 기억한다) */
  _fit(slot, key, lk) {
    const k = `${key}|${slot.flip ? 1 : 0}`;
    if (!this.fitCache.has(k)) {
      const q = { root: slot.root, box: slot.text, name: slot.name, prop: '--ci-f-fs', fs: nameSize(slot.name.textContent, lk), lines: lk.lines + 0.35, px: true };
      this._solve([q]);
      if (this.fitCache.size > 400) this.fitCache.clear();
      this.fitCache.set(k, q.fs);
    }
    slot.root.style.setProperty('--ci-f-fs', this.fitCache.get(k).toFixed(1));
  }

  _fitTitle(name, lk) {
    const k = `${name}|title`;
    if (!this.fitCache.has(k)) {
      const q = { root: this.title, box: this.title, name: this.titleIn, prop: '--ci-f-ts', fs: titleSize(name, lk), lines: 2.35, px: false };
      this._solve([q]);
      this.fitCache.set(k, q.fs);
    }
    this.title.style.setProperty('--ci-f-ts', this.fitCache.get(k).toFixed(1));
  }

  // ── 진행 ──

  _now() { return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000; }

  /** hud.sync 가 매 프레임 부른다 */
  /** 막 뒤에서, 두 팀의 옷이 정해진 뒤 (matchhud.js ready): 그림이 없는 선수의 실루엣을 한 사람씩 그려 둔다. 경기 첫머리의 그림마다 하나씩 그리면 킥오프가 무겁다 */
  async ready(match) {
    if (!match || !match.players) return;
    this.warmOf = match;
    for (this.warmI = 0; this.warmI < match.players.length;) { this._warmOne(match); await breathe(); }
  }

  _warmOne(match) {
    const p = match.players[this.warmI++], tm = p && match.teams ? match.teams[p.team] : null;
    if (p) warmSilhouette(this.ctx, this._data('whoOf', match, p), tm ? (drawnKit(this.ctx, match, p.team) || tm.colors) : null, p.team !== 1);
  }

  sync(match, alpha = 1) {
    if (!this._ensure() || !match) return;
    const now = this._now();
    const dt = this.lastNow ? clamp(now - this.lastNow, 0, 0.1) : 0;
    this.lastNow = now;
    this.measureAcc += dt;
    if (this.measureAcc > 0.5) {
      this.measureAcc = 0;
      // 자리 읽기는 화면 크기가 바뀐 뒤에만 (그리고 조용한 때에 4초마다 한 번): 컷인이 뜨는 그림에서 읽으면 배치를 두 번 셈한다
      if (this.stale || (++this.beat % 8 === 0 && !match.cine)) this._measure();
      if (this.late.length) this._lateArt(match);
    }
    const r = this.run, O = this.own;
    if (O.run) { const p = match.players[O.slot]; if (p.state === 'special' || match.cine) O.end = match.tick; else if (match.tick - O.end > 2) O.run = false; }      // 내 필살 돌파가 끝난 틱
    if (r.on) {
      const c = match.cine;
      const active = r.endTick < 0 && !!c && (r.split ? (c.kind === 'clash' || c.kind === 'duel') && c.t <= r.len0 : c.kind === 'cutin' && c.len > 0 && (!c.specialId || c.specialId === r.id));
      let tt;
      if (active) {
        if (c.len < r.len0 - 3) r.cancel = true;           // sim 이 일찍 끊었다 (시전자가 쓰러짐 등)
        r.len = Math.max(1, Math.min(r.len0, c.len));      // sim 의 길이 그대로 — 늘리지 않는다
        r.lastT = c.t;
        tt = c.t - 1 + alpha;
      } else {
        if (r.endTick < 0) {
          r.endTick = match.tick | 0;
          if (r.lastT < r.len0 - 3 && r.v !== 'band' && r.v !== 'strip') r.cancel = true;
          if (r.lastT < r.len) r.len = Math.max(1, r.lastT);
        }
        tt = r.len + ((match.tick | 0) - r.endTick) + alpha;
      }
      if (r.low && !active && !r.cancel && this._promptOn(match)) { r.cancel = true; r.len = Math.max(1, tt); r.endTick = match.tick | 0; }     // 흘러 나가던 아래 띠: 누를 때가 오면 바로 비킨다
      if (tt < r.tt) tt = r.tt;
      r.tt = tt;
      if (tt >= r.len + (r.cancel ? 4 : r.tail)) this._off(match);
      else this._pose(tt, match);
    } else if (this.padDim !== this._quietPad(match)) {
      this._padDim(!this.padDim);
    } else if (this.warmOf !== match) {
      this.warmOf = match; this.warmI = 0;
    } else if (match.players && this.warmI < match.players.length) {
      // 막 뒤에서 그리지 못한 경기(회전목마 · 실험실)는 첫머리에 한 프레임에 하나씩
      if (onStage(match)) this.warmI++; else this._warmOne(match);
    }
    this.gauges.sync(match, dt);
  }

  _shake(T, at, dur, px) {
    if (T <= at || T >= at + dur || !(px > 0)) return 0;
    const k = (T - at) / dur;
    return Math.sin((T - at) * 2.7) * px * (1 - k) * (1 - k);
  }

  _setDim(a) { setStyle(this.dim, 'opacity', clamp(a, 0, 1).toFixed(3)); }
  _setRays(a) { setStyle(this.rays, 'opacity', clamp(this.run.soft ? a * 0.5 : a, 0, 1).toFixed(2)); }

  /** 넘겨주기: 시전자의 화면 자리(띠가 닫혀 가는 곳)와 빛 */
  _handoff(o, match) {
    const r = this.run;
    if (o > 0 && match && match.players) {
      const p = match.players[r.by];
      const s = p ? this._toScreen(p.x, 1.0, p.z) : null;
      if (s && s.on) { r.sx = s.x; r.sy = s.y; r.son = true; }
      if (r.son && this.vp.h > 0) r.dy = clamp(r.sy - r.cy * this.vp.h, -0.3 * this.vp.h, 0.3 * this.vp.h);
    }
    const f = r.son ? bell(o, 0.5, 1) : 0;
    setStyle(this.flare, 'opacity', (f * (r.soft ? 0.3 : 0.65)).toFixed(2));
    if (f > 0) setStyle(this.flare, 'transform', `translate(${r.sx.toFixed(1)}px, ${r.sy.toFixed(1)}px) scale(${(0.25 + 1.1 * out3(seg(o, 0.5, 1))).toFixed(3)})`);
  }

  /** 큰 컷인이 떠 있는 동안 터치 패드를 흐리게 (그림 · 글자를 가리지 않게. 누르는 것은 그대로 된다) */
  _padDim(on) {
    if (this.padDim === on) return;
    this.padDim = on;
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.classList.toggle('ci-dim', on);
  }

  _pose(tt, match) {
    const r = this.run;
    this._padDim((r.dim > 0 && !r.cancel && tt < r.len - r.lead) || this._quietPad(match));
    if (r.cancel) setStyle(this.frame, 'opacity', (1 - seg(tt, r.len, r.len + 4)).toFixed(2));
    else setStyle(this.frame, 'opacity', '1');
    if (r.v === 'big') this._big(tt, match);
    else if (r.v === 'ult') this._ult(tt, match);
    else if (r.v === 'clash') this._clash(tt, match);
    else this._band(tt);
  }

  _big(tt, match) {
    const r = this.run, s = this.slots[0];
    const T = tt / r.k;
    const o = seg(tt, r.len - r.lead, r.len + r.tail);
    this._handoff(o, match);
    const close = io(seg(o, 0.1, 0.94));
    const open = (0.05 + 0.95 * back(seg(T, 1, 7))) * (1 - close);
    const x = (1 - out3(seg(T, 0, 5))) * 104 - in2(seg(o, 0.55, 1)) * 26;
    s.setBand(x, r.dy * io(seg(o, 0.12, 0.94)) + this._shake(T, F.beat.big, 7, r.shake), open, 1 - 0.6 * seg(o, 0.3, 0.9));
    s.setBandA(1 - seg(o, 0.9, 1));
    s.setSweep(out3(seg(T, 0.5, 7)), out3(seg(T, 2.5, 10)));
    const hold = tt / r.len;
    const artOut = seg(o, 0.03, 0.46);
    s.setArt((1 - out3(seg(T, 2, 11))) * 44 - hold * 1.4 - in2(artOut) * 30, seg(T, 2, 4.5) * (1 - artOut), 5 + (1 - out3(seg(T, 2, 16))) * 30 + hold * 3);
    const tOut = seg(o, 0, 0.3);
    s.setTag(out3(seg(T, 4, 8)) * (1 - tOut));
    s.setHero(out3(seg(T, 5, 9)) * (1 - tOut));
    s.setName(seg(T, 7, 8.6) * (1 - tOut), (2.3 - 1.3 * back(seg(T, 7, 12))) * (1 + 0.22 * in2(tOut)), out3(seg(T, 10.5, 15)));
    s.setQuote(r.quote ? out3(seg(T, 13, 19)) * (1 - tOut) : 0);
    s.setNote(out3(seg(T, 11, 16)) * (1 - tOut));
    s.setSheen(seg(T, 10.5, 19), r.soft ? 0.25 : 0.6);
    this._setDim(r.dim * io(seg(T, 1.5, 7)) * (1 - io(seg(o, 0, 0.5))));
    this._setRays((0.16 + 0.5 * (1 - seg(T, 0, 10))) * seg(T, 0, 2) * (1 - seg(o, 0, 0.4)));
  }

  _ult(tt, match) {
    const r = this.run, a = this.slots[0], b = this.slots[1];
    const T = tt / r.k;
    const o = seg(tt, r.len - r.lead, r.len + r.tail);
    this._handoff(o, match);
    const land = F.beat.ult + 1;                      // 제목이 찍히는 박자 (한 틱 앞에서 띠가 떨리고 소리가 터진다)
    const sh = this._shake(T, land - 1, 9, r.shake);
    const tOut = seg(o, 0, 0.3);
    const hold = tt / r.len;
    // 그림 띠
    const close = io(seg(o, 0.1, 0.94));
    a.setBand((1 - out3(seg(T, 0, 6))) * 104 - in2(seg(o, 0.55, 1)) * 26, r.dy * io(seg(o, 0.12, 0.94)) + sh,
      (0.04 + 0.96 * back(seg(T, 1, 9))) * (1 - close), 1 - 0.6 * seg(o, 0.3, 0.9));
    a.setBandA(1 - seg(o, 0.9, 1));
    a.setSweep(out3(seg(T, 0.5, 9)), out3(seg(T, 3, 13)));
    const artOut = seg(o, 0.03, 0.46);
    // 그림이 서 있는 2초 동안 천천히 다가오며 흐른다 (멈춘 그림으로 보이지 않게)
    a.setArt((1 - out3(seg(T, 3, 14))) * 46 + 1.5 - hold * 5 - in2(artOut) * 30, seg(T, 3, 6) * (1 - artOut), 5 + (1 - out3(seg(T, 3, 20))) * 34 + hold * 9, 1.02 + 0.13 * hold);
    a.setSheen(seg(T, land, land + 9), r.soft ? 0.25 : 0.6);
    // 이름 띠 (반대쪽에서)
    const outB = in2(seg(o, 0.1, 0.8));
    b.setBand((1 - out3(seg(T, 6, 11))) * 104 + outB * 108, -sh * 0.6, (0.06 + 0.94 * back(seg(T, 7, 13))) * (1 - 0.5 * outB), 1);
    b.setBandA(1 - seg(o, 0.6, 0.8));
    b.setSweep(out3(seg(T, 7, 14)), 0);
    b.setTag(out3(seg(T, 9, 13)) * (1 - tOut));
    b.setHero(out3(seg(T, 10, 14)) * (1 - tOut));
    b.setName(0, 1, 0);
    b.setQuote(r.quote ? out3(seg(T, land + 3, land + 10)) * (1 - tOut) : 0);
    b.setSheen(0, 0);
    // 화면 가득 붓 제목
    const nb = seg(T, land - 7, land);
    setStyle(this.titleIn, 'opacity', (seg(T, land - 7, land - 5) * (1 - tOut)).toFixed(2));
    setStyle(this.titleIn, 'transform', `scale(${((2.7 - 1.7 * back(nb)) * (1 + 0.03 * hold) * (1 + 0.3 * in2(tOut))).toFixed(3)})`);
    setStyle(this.titleInk, 'transform', `scaleX(${out3(seg(T, land - 1, land + 5)).toFixed(3)})`);
    setStyle(this.titleInk, 'opacity', (seg(T, land - 1, land) * (1 - tOut) * 0.92).toFixed(2));
    this._setDim(r.dim * io(seg(T, 1.5, 8)) * (1 - io(seg(o, 0, 0.5))));
    this._setRays((0.2 + 0.5 * (1 - seg(T, 0, 12)) + 0.3 * bell(T, land - 2, land + 8)) * seg(T, 0, 2) * (1 - seg(o, 0, 0.4)));
  }

  _clash(tt, match) {
    const r = this.run, a = this.slots[0], b = this.slots[1];
    const T = tt / r.k;
    const o = seg(tt, r.len - r.lead, r.len + r.tail);
    const hit = F.beat.clash;                         // 맞부딪는 박자
    if (!r.hit && T >= hit) { r.hit = true; this._flash('#FFFFFF', F.flash.clash, 3); }
    const sh = this._shake(T, hit, 8, r.shake);
    const push = T > hit ? Math.sin((T - hit) * 1.7) * 0.45 * (1 - seg(T, hit, hit + 16)) : 0;   // 서로 미는 떨림
    const split = in2(seg(o, 0.08, 1));               // 빠질 때는 온 쪽으로 물러난다
    const tOut = r.k < 1 ? seg(o, 0.3, 0.65) : seg(o, 0, 0.3);      // 짧은 격돌(되풀이한 세이브 18틱)은 이름이 그림과 함께 빠진다 — 먼저 빠지면 읽을 틈이 11틱뿐이다
    a.setBand((1 - out3(seg(T, 0, 4))) * 104 + split * 112 + push, sh, 0.06 + 0.94 * back(seg(T, 0, 5)), 1);
    b.setBand((1 - in2(seg(T, 2, hit))) * 104 + split * 112 + push, -sh, 0.06 + 0.94 * back(seg(T, 2.5, hit + 1)), 1);
    a.setBandA(1 - seg(o, 0.7, 1));
    b.setBandA(1 - seg(o, 0.7, 1));
    a.setSweep(out3(seg(T, 0, 5)), out3(seg(T, 1.5, 7)));
    b.setSweep(out3(seg(T, 2.5, hit + 1)), out3(seg(T, 4, hit + 3)));
    a.setArt((1 - out3(seg(T, 1, 7))) * 34, seg(T, 1, 3), 5 + (1 - out3(seg(T, 1, 10))) * 26);
    b.setArt((1 - out3(seg(T, 3, hit + 2))) * 34, seg(T, 3, 5), 5 + (1 - out3(seg(T, 3, hit + 5))) * 26);
    a.setTag(0); b.setTag(0);
    a.setHero(out3(seg(T, 2, 5)) * (1 - tOut));
    b.setHero(out3(seg(T, hit - 1, hit + 2)) * (1 - tOut));
    a.setName(seg(T, 2.5, 4) * (1 - tOut), 1.7 - 0.7 * back(seg(T, 2.5, 6.5)), out3(seg(T, 5, 9)));
    b.setName(seg(T, hit, hit + 1.5) * (1 - tOut), 1.7 - 0.7 * back(seg(T, hit, hit + 4)), out3(seg(T, hit + 2.5, hit + 6.5)));
    a.setQuote(0); b.setQuote(0);
    a.setSheen(0, 0); b.setSheen(seg(T, hit, hit + 7), r.soft ? 0.25 : 0.6);
    // 금빛 이음매 · 도장
    const seamA = seg(T, hit - 0.5, hit + 0.5) * (1 - seg(o, 0, 0.5));
    setStyle(this.seam, 'opacity', seamA.toFixed(2));
    setStyle(this.seam, 'transform', `translateY(-50%) rotate(${F.tilt.clash}deg) scaleX(${(0.15 + 0.85 * out3(seg(T, hit - 0.5, hit + 3))).toFixed(3)}) scaleY(${(1 + 2.2 * (1 - seg(T, hit, hit + 5))).toFixed(2)})`);
    const nb = seg(T, hit + 0.5, hit + 5.5);
    setStyle(this.stamp, 'opacity', (seg(T, hit + 0.5, hit + 1.8) * (1 - (r.k < 1 ? tOut : seg(o, 0, 0.35)))).toFixed(2));
    setStyle(this.stamp, 'transform', `translate(-50%, -50%) rotate(-7deg) scale(${((2.6 - 1.6 * back(nb)) * (1 + 0.35 * in2(seg(o, 0, 0.35)))).toFixed(3)})`);
    setStyle(this.flare, 'opacity', '0');
    this._setDim(r.dim * io(seg(T, 0, 4)) * (1 - 0.6 * bell(T, hit - 0.5, hit + 4)) * (1 - io(seg(o, 0, 0.6))));
    this._setRays(0.5 * bell(T, hit - 1, hit + 10) * (1 - seg(o, 0, 0.4)));
  }

  _band(tt) {
    const r = this.run, s = this.slots[0];
    const strip = r.v === 'strip';
    const inN = strip ? 3 : 4;
    const total = r.len + r.tail;
    const o = seg(tt, total - r.outN, total);
    const flow = seg(tt, inN, total) * r.drift / BAND_W;          // 경기 위로 천천히 흐른다
    const x = (1 - out3(seg(tt, 0, inN))) * 104 - flow - in2(o) * 112;
    s.setBand(x, this._shake(tt, F.beat.band, 6, r.shake), 0.08 + 0.92 * back(seg(tt, 0, inN + 1.5)), 1);
    s.setBandA(1 - seg(o, 0.5, 1));
    s.setSweep(out3(seg(tt, 0, inN + 2)), out3(seg(tt, 1.5, inN + 4)));
    s.setArt((1 - out3(seg(tt, 1, inN + 4))) * 30 - seg(tt, 0, total) * 1.2, seg(tt, 1, 2.6), 5 + (1 - out3(seg(tt, 1, inN + 8))) * 24);
    s.setTag(0);
    s.setHero(strip ? out3(seg(tt, 5.5, 8.5)) : out3(seg(tt, 2.5, 6)));   // 짧은 띠는 한 줄: 이름이 내려앉은 뒤 옆에 뜬다
    s.setName(seg(tt, 3, 4.3), 1.8 - 0.8 * back(seg(tt, 3, 7.5)), out3(seg(tt, 6, 10)));
    s.setQuote(0);
    s.setNote(out3(seg(tt, 5, 9)) * (1 - o));
    s.setSheen(seg(tt, 6, 14), r.soft ? 0.2 : 0.5);
    setStyle(this.flare, 'opacity', '0');
    this._setDim(0);
    this._setRays(0);
  }

  // ── 끝 ──

  _off(match) {
    const r = this.run;
    if (r.on) { this.lastEndTick = match ? match.tick | 0 : this.usedTick; this.lastEndOf = match || this.usedOf; }
    r.on = false;
    this._padDim(!!match && this._quietPad(match));
    if (this.frame) setClass(this.frame, 'ci-f ci-off');
  }

  hide() { this._off(null); }

  /** 경기가 끝날 때 (hud.end) — 고리 · 막대까지 */
  reset() {
    this._off(null);
    this.used.clear();
    this.usedOf = null;
    this.lastEndTick = -1e9;
    if (this.gauges) this.gauges.reset();
  }

  dispose() {
    this._padDim(false);
    if (this.onSize) { removeEventListener('resize', this.onSize); this.onSize = null; }
    if (this.root) this.root.remove();
    this.root = null;
    this.gauges = null;
    this.run.on = false;
    this.fitCache.clear();
  }
}
