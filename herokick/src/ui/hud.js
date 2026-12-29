// src/ui/hud.js — 경기 중 화면 글자와 표시 (ARCHITECTURE 12.6 · 20.8절, GDD 17장). 담당 ui.
//# allFunctionsCalledOnLoad
// 선수 조각과 카드의 얼굴은 assets/portraits/<id>.webp (경기에 들어갈 때만 받는다). 그림이 없는 영웅은 이름 첫 글자를 그린다.
// 상태를 읽어 그린다(점수판 · 시계 · 두 팀의 얼굴과 기력 · 조종 선수 판 · 레이더 · 타이밍 고리 · 격돌 막대 · 화면 밖 공 화살표).
// 알림 띠 · 연타 수 · 컷인 이름 띠는 사건에서 낸다. DOM 은 값이 바뀔 때만 고친다.
// 모양: 전부 반듯한 판, 흰색은 '지금 내 것' 하나, 나머지는 두 구단의 색. 화면 가운데에는 아무것도 두지 않는다. 크기는 새 메뉴의 단위 --u (css/k2.css 의 k2-vars: 1000 × 609 에서 1px).

import { BALANCE } from '../data/index.js';
import { t, keyDevice, KEY_NAMES } from './text.js';
import { heroLook, drawPortrait } from './portrait.js';
import { fz } from '../core/textzoom.js';
import { el } from './dom.js';
import { setText, setStyle, toggle, mark, isOn, moveTo, kiTo, scaleTo, setRatio } from './domset.js';
import { again } from '../core/retry.js';
import { breathe } from '../core/slice.js';
import { gradeKey } from './cuelook.js';
import { splitCard } from '../data/cutin_rule.js';

const HUD = BALANCE.hud;
const TICK = 1 / BALANCE.tickRate;
const SURGE = BALANCE.ki.comeback.scaleByDeficit;            // 뒤진 점수 → 기력이 차는 배율
const HL = BALANCE.field.halfLength;
const HW = BALANCE.field.halfWidth;
/** 아래 두 판의 자리 (u): 가운데 줄에서의 거리 · 높이. css/hud.css 의 .hud-card · .hud-radar 와 같은 값 */
const DOCK = { card: { right: 34, h: 54 }, radar: { left: 40, w: 122, h: 76 }, bottom: 10, near: 90 };
/** 얼굴을 그릴 때 쓰고 마는 캔버스: 곧바로 읽어 낸다 */
const STILL = Object.freeze({ willReadFrequently: true });
/** 시계 옆의 작은 금색 컵: 오늘은 골이야컵이다 */
const CUP = '<svg class="hud-cup" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v2h4v4a5 5 0 0 1-5 5 6 6 0 0 1-3.600 2.800V19H17v3H7v-3h3.600v-3.200A6 6 0 0 1 7 13a5 5 0 0 1-5-5V4h4zM4 6v2a3 3 0 0 0 2 2.800V6zm16 0h-2v4.800A3 3 0 0 0 20 8z" fill="#E8B93C"/></svg>';
const DOT = 40;                          // 레이더의 점 그림 한 칸 (화소)
const BANNER_RANK = { small: 0, normal: 1, big: 2, goal: 3 };
/** 초상 그림(512 정사각)에서 얼굴이 크게 보이게 잘라 쓸 몫: 작은 조각일수록 바짝. x 는 가운데, y 는 위에서부터 */
const FACE_CUT = { mini: { size: 0.667, y: 0.093 }, card: { size: 0.74, y: 0.04 } };      // 얼굴 줄 · 조종 선수 판: 얼굴이 칸을 채우게
const FACE_CROP = { small: { size: 0.72, y: 0.04 }, big: { size: 0.86, y: 0 } };

// ── 작은 도우미 ──────────────────────────────────────────────────────────────

export { el };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** 점 (x, y) 에서 바닥에 앉은 네모 l … r x 0 … h 까지의 거리 */
function apart(x, y, l, r, h) { const dx = l > x ? l - x : x > r ? x - r : 0, dy = y < 0 ? -y : y > h ? y - h : 0; return Math.sqrt(dx * dx + dy * dy); }

/** '골!!' 의 글자 색: 팀 색 그대로. 어두운 색(남색 · 보라)만 먹 테두리와 갈리도록 흰색을 조금씩 섞는다 (밝기 비 4.2 이상) */
export function litColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16), lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  let c = [n >> 16, (n >> 8) & 255, n & 255];
  for (let k = 0; k < 12 && (0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]) + 0.05) / 0.053 < 4.2; k++) c = c.map((v) => v + (255 - v) * 0.08);
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** 새 단위 1u 의 화소 수 (css/k2.css 의 k2-vars 와 같은 셈) */
export function unit(W, H) { return H <= 480 ? Math.min(H / 440, W / 960) : Math.min(W / 1000, H / 609); }

const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };

/** 구단 색 판 { bg, on }: 흰 글자가 어울리는 색은 흰 글자가 읽힐 때까지(밝기 비 4.6) 조금 눌러 쓰고, 밝은 색은 먹 글자를 얹는다 */
export function plateOf(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return { bg: '#434958', on: '#fff' };
  const n = parseInt(m[1], 16);
  let c = [n >> 16, (n >> 8) & 255, n & 255];
  if (1.05 / (lum(c) + 0.05) < 3) return { bg: '#' + m[1], on: '#0b0c10' };
  while (1.05 / (lum(c) + 0.05) < 4.6) c = c.map((v) => v * 0.97);
  return { bg: '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), on: '#fff' };
}

/** 한 줄 글의 너비 (글자 크기 1 기준 어림) */
export const emOf = (text) => [...String(text || '')].reduce((w, c) => w + (c === ' ' ? 0.28 : c > '\u2E7F' ? 0.93 : 0.6), 0);

/** 데이터 글자를 화면 글꼴이 가진 글자로 (가운뎃점 · 말줄임 · 긴 줄표) */
export function cleanText(s) {
  return String(s ?? '').replace(/\u2026/g, '...').replace(/\s*\u00B7\s*/g, ', ').replace(/\u2014/g, '-');
}

/** 경기 시계의 글자: 남은 시간(전 · 후반) 또는 흐른 시간(골든골) */
export function clockText(clock) {
  if (!clock) return '0:00';
  const up = !(clock.limit > 0);
  const ticks = up ? clock.ticks : Math.max(0, clock.limit - clock.ticks);
  const sec = up ? Math.floor(ticks * TICK) : Math.ceil(ticks * TICK - 1e-6);
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * 경기에서 팀 ti 가 입은 색 { primary, secondary, accent }. match.teams[ti].colors 는 sim 의 resolveKits 결과(원정이 겹치면
 * 윗옷 · 바지를 맞바꾼 색)이고, 그림은 거기에 바지 색을 한 번 더 가린다(gfx 의 clarifyKits). 초상 · 칩이 경기장의 선수와 같은
 * 색이 되도록 Chars 가 입힌 색(ctx.chars.kits)을 먼저 쓰고, 없거나 윗옷이 다르면 resolveKits 결과를 쓴다. ui 는 gfx 를 들이지 않는다.
 */
export function drawnKit(ctx, match, ti) {
  const m = match && match.teams && match.teams[ti];
  const base = m && m.colors ? m.colors : null;
  const kits = ctx && ctx.chars && Array.isArray(ctx.chars.kits) ? ctx.chars.kits : null;
  const k = kits && kits[ti];
  if (k && base && k.primary === base.primary && typeof k.secondary === 'string') return k;
  return base;
}

// ── HUD ──────────────────────────────────────────────────────────────────────

export class Hud {
  constructor(ctx, ui) {
    this.ctx = ctx;
    this.ui = ui;
    this.root = null;
    this.match = null;
    this.teamsLook = [null, null];
    this.portraitCache = new Map();
    this.faceCache = new Map();
    this.u = 1;                          // 1u 의 화소 수 (_measure)
    this.cardW = 206;                    // 조종 선수 판의 너비 (u). 긴 이름이면 왼쪽으로 늘어난다
    this.faces = new Map();              // 영웅 id → 받아 둔 초상 그림
    this.banners = { rank: -1, t: 0, life: 0, seq: 0 };
    this.combo = { t: 0, life: 0 };
    this.cutinState = { on: false, ev: null };
    this.radarAcc = 0;
    this.scr = { x: 0, y: 0 };
    this.off = { x: 0, y: 0 };
    this.lastCard = -2;
    this._made = {};
  }

  // ── 생명 주기 ──

  async load(info) {
    this.teamsLook = [info && info.home ? info.home : null, info && info.away ? info.away : null];
    const X = info && info.context;
    this.venue = X && X.mode === 'career' && X.venue && X.venue.name ? X.venue : null;      // 도전 모드의 구장: 이름과 관중, 컵이면 그 단계
    const C = X && X.mode === 'career' ? X.career : null;
    this.mast = C ? C.master || null : null;      // 내 필살기의 숙련 { 종류: 1 … 5 } (GROW_SPEC 10.3)
    this.breath = C && C.grow ? C.grow[8] : 0;                     // 지구력(ATTRS 의 9번째)의 마디: 체력 막대 끝의 푸른 빛 (GROW_SPEC 2.4)
    const faces = this._loadFaces(info && info.heroIds);
    if (this.ui && this.ui.cutin && typeof this.ui.cutin.load === 'function') await this.ui.cutin.load(info);
    await faces;
    // 알림 티어 · 칭찬 팝업 · 해설 자막 · 긴장 (FEEL F-16–F-19, ui/notices.js) — 경기 길에서만 받는다. 못 받으면 아래 옛 띠로
    if (!this.notices) { try { const { Notices } = await again(() => import('./notices.js')); this.notices = new Notices(this); } catch { this.notices = null; } }
    // 슛 게이지 · 단추 안내 · 패스 꼬리표 · 체력 막대 · 첫 경기 안내 (FOOTBALL2 4.5 · 부록 B.4, ui/hudhelp.js) — 경기 길에서만 받는다
    if (!this.help) { try { const { HudHelp } = await again(() => import('./hudhelp.js')); this.help = new HudHelp(this); await this.help.load(); } catch (err) { console.warn('[hk:ui] hudhelp:', err); this.help = null; } }
    try {
      if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
        await Promise.race([
          Promise.all([document.fonts.load("40px 'HK Title'", t('title.name')), document.fonts.load("20px 'HK UI'", t('title.name'))]),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
      }
    } catch { /* 글꼴이 늦으면 시스템 글꼴로 그린다 */ }
  }

  /** 두 팀의 초상 그림. 컷인이 받는 것과 같은 길 · 같은 캐시라 두 번 받지 않는다. 없으면 글자 조각으로 간다 */
  async _loadFaces(ids) {
    const A = this.ctx.assets;
    if (!A || typeof A.image !== 'function' || !Array.isArray(ids)) return;
    await Promise.all([...new Set(ids)].filter((id) => id && !this.faces.has(id)).map(async (id) => {
      try { const img = await A.image(`portraits/${id}.webp`); if (img) this.faces.set(id, img); } catch { /* 글자로 */ }
    }));
  }

  /** begin 앞에 얼굴 열 개를 하나씩 그려 둔다 (한꺼번에 그리면 로딩 화면이 멈칫한다) */
  async prepare(match) {
    if (typeof document === 'undefined') return;
    if (this.ui && this.ui.clubArt) { this.portraitCache.clear(); this.faceCache.clear(); }
    const humans = match.teams.some((x) => x.human >= 0);
    for (const p of match.players) {
      const who = this.ctx.data.whoOf(match, p), img = this.faces.get(who);
      if (img && img.decode) { try { await img.decode(); } catch { /* 그릴 때 푼다 */ } }        // 그림 풀기는 다른 줄기에서: drawImage 가 처음 만나면 그 자리에서 기다린다
      const look = this._teamLook(match, p.team);
      this._face(who, look, 37, 32, FACE_CUT.mini);
      await breathe();
      if (match.teams[p.team].human >= 0 || !humans) this._face(who, look, 54, 54, FACE_CUT.card);      // 조종 선수 판의 얼굴도 미리: 선수를 바꾸는 순간에 그리지 않는다
      await breathe();
    }
    if (this.ui && this.ui.cutin && this.ui.cutin.prepare) await this.ui.cutin.prepare(match);
  }

  begin(match) {
    this.match = match;
    this._build(match);
    this.resync(match);
  }

  resync(match) {
    this.match = match;
    if (!this.root) return;
    this._fillTeams(match);
    this.surgeTell = -1; this.surgeMine = this._surgeNew(match);
    this.lastCard = -2;
    this.banners.life = 0;
    toggle(this.bannerEl, 'hud-on', false); toggle(this.root, 'hud-worded', false);
    this.combo.life = 0;
    toggle(this.comboEl, 'hud-on', false);
    if (this.notices) this.notices.resync(match);
    if (this.help) this.help.resync(match);
  }

  /** 기세의 뜻을 아직 읽지 않은 사람의 팀 | −1 (둘이서 하는 경기 · 수련 · 시험 도구 · 기력 막대가 없는 팀에는 말하지 않는다) */
  _surgeNew(match) {
    const c = this.ctx, T = c.settings && c.settings.tips, P = c.params || {}, H = (match.cfg && match.cfg.humans) || [];
    return c.save && T && !T.surge && P.tips !== false && !P.auto && H.length === 1 && H[0].device !== 'script' && !this._practice(match) && !this._plain(match, H[0].team) ? H[0].team : -1;
  }

  onEvent(ev, match) {
    if (!this.root) return;
    if (this.help) this.help.onEvent(ev, match);
    const card = ev.type === 'clash' || ev.type === 'duel' ? splitCard(ev) : null;       // 두 필살기가 처음 만났다: 두 영웅의 반반 그림
    if (card && this.ui && this.ui.cutin) this.ui.cutin.show(card, match);
    if (this.notices) {                     // 티어 · 빈도 상한을 거친다 (ui/tiers.js · ui/notices.js)
      if (ev.type === 'special' && ev.phase === 'cutin' && this.ui && this.ui.cutin) this.ui.cutin.show(ev, match);
      if (ev.type === 'specialDenied' && this.help) return;      // 필살기를 못 쓴 까닭은 선수 곁에 90틱 (ui/hudhelp.js, PLAY3 2.9) — 위의 알림 줄에 겹쳐 내지 않는다
      this.notices.onEvent(ev, match);
      return;
    }
    const B = (key, opts) => this.banner(t(key, opts && opts.vars), opts);
    switch (ev.type) {
      case 'kickoff': if (!this._practice(match)) B('banner.kickoff', { rank: 'normal' }); break;   // 수련에는 킥오프가 뜻이 없다
      case 'steal': B('banner.steal', { rank: 'small', color: this._teamColor(match, match.players[ev.by] ? match.players[ev.by].team : 0) }); break;
      case 'perfectDodge': B('banner.perfectDodge', { rank: 'normal', color: '#6FD6FF' }); break;
      case 'combo': if (ev.count >= 3) this._combo(ev.count); break;
      case 'clash':
        if (ev.stage === 'start') B('banner.clash', { rank: 'normal', color: '#FFD23C' });
        else if (ev.stage === 'result' && ev.result && ev.result !== 'goal') B('banner.' + ev.result, { rank: 'normal' });
        break;
      case 'goal': {
        const scorer = match.players[ev.scorer];
        let name = '';
        if (scorer) { try { name = this.ctx.data.getHero(this.ctx.data.whoOf(match, scorer)).name; } catch { name = ''; } }
        this.banner(t(ev.own ? 'banner.ownGoal' : match.period === 3 ? 'banner.golden.0' : 'banner.goal'), {
          rank: 'goal', color: this._teamColor(match, ev.team), ticks: BALANCE.match.goal.bannerTicks,
          sub: name ? t(ev.own ? 'banner.ownScorer' : 'banner.scorer', { name }) : '',
        });
        break;
      }
      case 'golden': B('banner.golden.' + ev.stage, { rank: 'big', color: '#FFD23C' }); break;
      case 'gkPrompt': {
        const team = match.teams[ev.team];
        if (!team || team.human < 0) break;
        if (ev.stage === 'show') {
          const dev = this.ui && this.ui.touch && this.ui.touch.visible ? 'touch' : keyDevice(this.ctx);
          B((ev.kind === 'bare' ? 'banner.prompt.bare' : 'banner.prompt') + (dev === 'touch' ? '.touch' : ''), { rank: 'normal', color: '#FFE27A', ticks: 50, vars: { key: KEY_NAMES[dev].S } });
        }
        else if (ev.stage === 'press' && ev.grade) B(gradeKey(ev.grade, match.simTick, ev.ideal), { rank: 'normal', ticks: 50 });
        break;
      }
      case 'hazard': if (ev.stage === 'warn' && ['meteor', 'vent', 'tide', 'gust'].includes(ev.kind)) B('banner.hazard.' + ev.kind, { rank: 'normal', color: '#FF9A3C' }); break;
      case 'specialDenied': {
        const p = match.players[ev.by];
        if (p && p.ctrl >= 0 && (ev.reason === 'ki' || ev.reason === 'zone')) B('banner.denied.' + ev.reason, { rank: 'small', color: '#C9CED8', ticks: 45 });
        break;
      }
      case 'whistle':
        if (ev.kind === 'half' && this.ui) break;      // 하프타임 판(ui)이 곧 같은 것을 크게 보여 준다 — 띠가 판 뒤로 비치지 않게
        if (ev.kind === 'half') B('banner.half', { rank: 'big' });
        else if (ev.kind === 'full' && match.period !== 3) B('banner.full', { rank: 'big' });
        break;
      case 'duel': if (ev.stage === 'start' && !(ev.split > 0)) B('banner.duel', { rank: 'normal', color: '#FFD23C' }); break;
      case 'special':
        if (ev.phase === 'cutin' && this.ui && this.ui.cutin) this.ui.cutin.show(ev, match);
        break;
      default: break;
    }
  }

  sync(match, alpha, frame) {
    this.match = match;
    if (!this.root) return;
    const cam = this.ctx.stage && this.ctx.stage.camera;
    if (cam && cam.updateMatrixWorld) cam.updateMatrixWorld();      // _toScreen 이 이번 프레임의 카메라를 쓴다
    if (this.help && this.help.early) this.help.early();            // 자리 읽기는 쓰기 앞에
    // 하프타임 판(ui 의 덮개)이 떠 있는 동안 HUD 의 알림 띠 · 판은 숨긴다 (두 판이 겹쳐 비치지 않게)
    toggle(this.root, 'hud-in-half', match.phase === 'halftime' && !!this.ui);
    toggle(this.root, 'hud-in-goal', match.phase === 'goal' || match.phase === 'fulltime' || match.phase === 'ended');      // 세리머니 · 다시보기: 왼쪽 아래 판과 작은 지도가 득점자를 가리지 않게
    this._score(match);
    this._teams(match);
    this._card(match);
    this._dock(match);
    this._prompt(match);
    this._clash(match);
    this._arrow(match);
    this._board(match);
    if (this.ui && this.ui.cutin) this.ui.cutin.sync(match, alpha);
    if (this.notices) this.notices.sync(match);
    if (this.gk) this._gate(match, match.core.gate);      // 알림 뒤에: 때의 말이 같은 틱의 다른 칭찬에 덮이지 않는다
    if (this.help) this.help.sync(match, alpha);          // 알림 뒤에: 이번 프레임에 뜬 글자까지 세어 둘을 넘기지 않는다
    this.radarAcc += frame && frame.rawDt !== undefined ? frame.rawDt : 1 / 60;
    if (this.radarAcc >= 1 / 34) { this.radarAcc = 0; this._radar(match); }      // 초에 서른 번 (60 으로 그리면 두 장에 한 번, 30 이면 장마다)
  }

  update(dt, frame) {
    if (!this.root) return;
    const rdt = frame && typeof frame.rawDt === 'number' ? frame.rawDt : dt;
    const b = this.banners;
    if (b.life > 0) {
      if (b.at >= 0 && this.match && this.match.phase === 'goal') b.t = (this.match.tick - b.at) * TICK;      // '골!!' 은 골 장면의 틱에 맞춘다
      else b.t += rdt;
      if (b.t >= b.life) this.endBanner();
    }
    const c = this.combo;
    if (c.life > 0) { c.t += rdt; if (c.t >= c.life) { c.life = 0; toggle(this.comboEl, 'hud-on', false); } }
    if (this.notices) this.notices.update(rdt);
  }

  end() {
    if (this.notices) this.notices.end();
    if (this.help) this.help.end();
    if (this.ui && this.ui.cutin) { if (typeof this.ui.cutin.reset === 'function') this.ui.cutin.reset(); else this.ui.cutin.hide(); }
    if (this.root) { this.root.remove(); this.root = null; }
    this.match = null;
  }

  dispose() { this.end(); }
  setQuality() {}
  resize() { this._measure(); }

  // ── 공개: 알림 띠 ──

  banner(text, opts = {}) {
    if (!this.root || !text) return;
    const rank = BANNER_RANK[opts.rank || 'normal'] ?? 1;
    const b = this.banners;
    if (b.life > 0 && rank < b.rank) return;
    b.seq++;
    b.rank = rank; b.t = 0; b.at = rank === BANNER_RANK.goal && this.match ? this.match.tick : -1;
    b.life = (opts.ticks || HUD.banner.ticks) * TICK;
    setText(this.bannerText, text);
    setText(this.bannerSub, opts.sub || '');
    toggle(this.bannerSub, 'hud-hidden', !opts.sub);
    if (rank >= BANNER_RANK.big) this.bannerText.dataset.t = text;      // 큰 글자의 바깥 테 (css/hud.css ::before)
    setStyle(this.bannerEl, 'color', rank === BANNER_RANK.goal ? litColor(opts.color) : opts.color || '#FFFFFF');
    toggle(this.root, 'hud-worded', rank >= BANNER_RANK.normal && rank < BANNER_RANK.goal);      // 가운데 위의 낱말이 서 있는 동안 작은 줄은 비킨다 (css)
    this.bannerEl.className = 'hud-banner hud-banner-' + (opts.rank || 'normal') + (opts.rank === 'goal' ? this._goalSide() : '');
    if (rank === BANNER_RANK.goal) { this.bannerEl.style.setProperty('--gc', plateOf(opts.color).bg); this._goalNudge(); }
    void this.bannerEl.offsetWidth;            // 애니메이션을 처음부터
    this.bannerEl.classList.add('hud-on');
    mark(this.bannerEl, 'hud-on', true);
  }

  /** 떠 있는 띠를 지금 끝낸다 (컷인이 덮을 때 — ui/notices.js) */
  endBanner() {
    const b = this.banners;
    b.life = 0; b.rank = -1;
    if (this.bannerEl) toggle(this.bannerEl, 'hud-on', false);
    if (this.root) toggle(this.root, 'hud-worded', false);
  }

  /** '골!!' 은 그물 속 공을 덮지 않게 화면에서 공의 반대쪽에 선다 */
  _goalSide() {
    const b = this.match && this.match.ball, s = b && this._toScreen ? this._toScreen(b.x, b.y || 0.3, b.z) : null;
    const W = (this.ctx.dom && this.ctx.dom.hud && this.ctx.dom.hud.clientWidth) || 1280;
    const right = !!(s && s.on && s.x < W * 0.47);
    // 넣은 선수나 골을 내준 골키퍼가 글자 자리에 서 있으면(가까운 골) 글자를 위로 올린다: 치켜든 팔과 얼굴을 덮지 않게
    const H = (this.ctx.dom && this.ctx.dom.hud && this.ctx.dom.hud.clientHeight) || 720, m = this.match, plan = this.ctx.camera && this.ctx.camera.goalPlan;
    const star = plan ? plan.star : m && m.goal ? m.goal.scorer : -1;
    let up = false;
    for (const p of s && m.goal ? m.players : []) {
      if (up || p.state === 'out' || (p.id !== star && !(p.isGK && p.team !== m.goal.team))) continue;
      const q = this._toScreen(p.x, 2.4, p.z), x = q.on ? q.x : -1, y = q.y, f = this._toScreen(p.x, 0, p.z);      // (같은 객체를 돌려쓴다 — 머리의 값을 먼저 읽는다)
      up = x >= 0 && Math.abs(x - W * (right ? 0.76 : 0.24)) < W * 0.2 && y < H * 0.46 && f.y > H * 0.2;
    }
    return (right ? ' hud-side-r' : ' hud-side-l') + (up ? ' hud-side-up' : '');
  }

  /** 그래도 넣은 선수와 겹치면 글자를 옆으로 조금 비킨다. 카메라가 다 다가선 자리에서 그가 보일 곳(gfx/camera/goalseq.js 의 plan.seen)으로 잰다 */
  _goalNudge() {
    const plan = this.ctx.camera && this.ctx.camera.goalPlan, s = plan && plan.seen, host = this.ctx.dom && this.ctx.dom.hud;
    let dx = 0;
    this.bannerEl.style.setProperty('--nx', '0px');
    if (s && host && document.createRange) {
      const r = document.createRange(); r.selectNodeContents(this.bannerText);
      const g = r.getBoundingClientRect(), o = host.getBoundingClientRect(), W = o.width, H = o.height;
      const cx = o.left + (0.5 + s.x / 2) * W, cy = o.top + (0.5 - s.y / 2) * H, m = s.m * H;          // 가슴의 자리 · 1 m 의 화소 수
      const pad = g.height * 0.09, half = m * 0.6, left = g.left - pad, right = g.right + pad;            // 바깥 테 · 벌린 팔
      if (cy - m * 1.3 < g.bottom + pad && cy + m > g.top - pad && cx + half > left && cx - half < right) dx = cx > (left + right) / 2 ? cx - half - right : cx + half - left;
      dx = clamp(dx, -0.08 * W, 0.08 * W);
    }
    if (dx) this.bannerEl.style.setProperty('--nx', dx.toFixed(1) + 'px');
  }

  /** 칭찬 팝업 한 개 (F-17 — ui/notices.js). opts = { side 'mine'|'theirs', cls 'B'|'A'|'S', sub, ticks, color } */
  popup(text, opts) { if (this.notices) this.notices.popup(text, opts); }

  // ── 안쪽: 만들기 ──

  _build(match) {
    const host = this.ctx.dom && this.ctx.dom.hud;
    if (!host || typeof document === 'undefined') return;
    if (this.root) this.root.remove();
    const R = el('div', 'hud-root k2-vars' + (this._practice(match) ? ' hud-practice' : ''), host);
    this.root = R;
    this.secNow = this.periodNow = -1;

    // 점수판: [문장 이름] 1 [시계] 2 [이름 문장] — 두 구단의 색 칸, 점수는 흰 칸, 시계는 먹 칸
    const sb = el('div', 'hud-score', R);
    this.sbHome = el('div', 'hud-side hud-side-home', sb);
    this.nameHome = el('span', 'hud-short', this.sbHome);
    this.goalsHome = el('div', 'hud-goals', sb);
    const mid = el('div', 'hud-mid', sb);
    this.clockEl = el('div', 'hud-clock', mid);
    if (this.venue && Number.isInteger(this.venue.cup)) mid.insertAdjacentHTML('beforeend', CUP);
    const V = this.venue;                                    // 여는 장면의 안내판에 한 줄: 어디에서, 몇 명 앞에서. 글은 여기서 한 번만 짓는다
    this.venueLine = !V ? '' : [Number.isInteger(V.cup) ? t('career.cup.day', { round: t('career.cup.r.' + V.cup) }) : '', V.name, V.crowd > 0 ? t('career.stage.crowd', { n: String(V.crowd).replace(/\B(?=(\d{3})+$)/g, ',') }) : ''].filter(Boolean).join(', ');
    this.periodEl = el('div', 'hud-period', mid);
    this.goalsAway = el('div', 'hud-goals', sb);
    this.sbAway = el('div', 'hud-side hud-side-away', sb);
    this.nameAway = el('span', 'hud-short', this.sbAway);

    // 관전: 단추도 조종 표시도 없으니 '보는 경기' 라고 적어 둔다 (시연은 제 띠 '시연 중' 이 있다)
    const watching = !((match.cfg && match.cfg.humans) || []).length && !(match.cfg && match.cfg.mode === 'demo');
    this.watchEl = watching ? el('div', 'hud-watch', R, t('hud.watch')) : null;
    toggle(R, 'hud-tagged', watching);

    // 두 팀의 얼굴과 기력
    this.panels = [el('div', 'hud-panel hud-panel-l', R), el('div', 'hud-panel hud-panel-r', R)];
    this.minis = [[], []];
    this.surge = [el('div', 'hud-surge'), el('div', 'hud-surge')]; this.surgeNow = [0, 0]; this.surgeTell = -1; this.surgeMine = -1;

    // 일시정지 단추 (HUD 에서 포인터를 받는 유일한 것)
    const pb = el('button', 'hud-pausebtn', R);
    pb.type = 'button';
    pb.setAttribute('aria-label', t('hud.pause'));
    el('span', 'hud-pausebar', pb);
    el('span', 'hud-pausebar', pb);
    pb.addEventListener('click', (ev) => { ev.preventDefault(); this.ctx.bus.emit('menu:nav', { dir: 'pause', source: 'hud' }); });

    // 조종 선수 판: 얼굴 · 이름 · 기력 세 칸 · 체력
    const card = el('div', 'hud-card', R);
    this.cardEl = card;
    this.cardFace = el('div', 'hud-card-face', card);
    const info = el('div', 'hud-card-info', card);
    const nameRow = el('div', 'hud-card-row', info);
    this.cardName = el('span', 'hud-card-name', nameRow);
    this.cardCap = el('span', 'hud-card-cap', nameRow, t('hud.captain'));
    this.cardKi = el('div', 'hud-card-ki', info); el('b', '', this.cardKi);
    const sta = el('div', 'hud-card-sta', info);
    this.cardSta = el('div', 'hud-card-sta-fill', sta);

    // 레이더: 줄은 한 번만 그려 두고 점만 다시 찍는다
    this.radar = el('canvas', 'hud-radar', R);
    this.radar.width = DOCK.radar.w * 2;
    this.radar.height = DOCK.radar.h * 2;
    this.radarBase = this.radarG = null;

    // 알림 띠 · 연타
    this.bannerEl = el('div', 'hud-banner', R);
    this.bannerText = el('div', 'hud-banner-text', this.bannerEl);
    this.bannerSub = el('div', 'hud-banner-sub', this.bannerEl);
    this.comboEl = el('div', 'hud-combo', R);
    if (this.notices) this.notices.build(R, match);

    // 타이밍 고리 · 격돌 막대 · 화면 밖 공 (단추 안내 · 슛 게이지는 ui/hudhelp.js)
    this.promptEl = el('div', 'hud-prompt', R);
    el('div', 'hud-prompt-target', this.promptEl);
    this.promptRing = el('div', 'hud-prompt-ring', this.promptEl);
    this.promptKey = el('span', 'hud-prompt-key', this.promptEl, 'S');
    this.clashEl = el('div', 'hud-clash', R);
    this.clashFill = el('div', 'hud-clash-fill', this.clashEl);
    el('div', 'hud-clash-mid', this.clashEl);
    this.clashLabel = el('div', 'hud-clash-label', this.clashEl, t('hud.mash'));
    // 골문의 순간 (골키퍼로 뛰는 경기에만): 예고의 느낌표, 닿을 자리의 고리, 엄지에 가릴 때 공 위에 서는 같은 고리
    this.gk = null;
    if (match.core && match.core.gate) {
      const ring = (cls) => { const box = el('div', 'hud-prompt hud-gk-ring hud-hidden' + cls, R); el('div', 'hud-prompt-target', box); return { box, line: el('div', 'hud-prompt-ring', box) }; };
      this.gk = { warn: el('div', 'hud-gk-warn hud-hidden', R, '!'), at: ring(''), up: ring(' hud-gk-small'), turn: match.core.gate.turn, by: -1, say: match.core.gate.sayAt };
    }
    this.arrowEl = el('div', 'hud-arrow', R);
    if (this.help) { this.help.build(R, match); if (this.breath) { const S = this.help.staEl; S.classList.add('hud-breath'); S.style.setProperty('--g', this.breath); } }

    // 큰 판 (소개 · 하프타임)
    this.boardEl = el('div', 'hud-board', R);
    this.boardTitle = el('div', 'hud-board-title', this.boardEl);
    this.boardLine = el('div', 'hud-board-line', this.boardEl);

    for (const e of [this.promptEl, this.clashEl, this.arrowEl, this.boardEl]) toggle(e, 'hud-hidden', true);
    this._fillTeams(match);
    this._measure();
  }

  _measure() {
    if (!this.root || !this.ctx.dom || !this.ctx.dom.hud) return;
    this.W = this.ctx.dom.hud.clientWidth || 1280; this.H = this.ctx.dom.hud.clientHeight || 720;
    this.u = unit(innerWidth, innerHeight);
    setRatio(window.devicePixelRatio);
    this._fitNames();
    this._cardWidth();
    const hr = this.ctx.dom.hud.getBoundingClientRect();
    const cv = this.ctx.dom.canvas ? this.ctx.dom.canvas.getBoundingClientRect() : hr;
    this.off.x = hr.left - cv.left;
    this.off.y = hr.top - cv.top;
    this.cvW = this.ctx.dom.canvas ? this.ctx.dom.canvas.clientWidth : 0; this.cvH = this.ctx.dom.canvas ? this.ctx.dom.canvas.clientHeight : 0;
  }

  /** role: 띠에 쓸 역할 — 경기의 칸 역할(드림팀은 영웅의 본래 역할과 다를 수 있다). '' 이면 띠 없이 */
  _portrait(heroId, team, size, role) {
    const face = this.faces.get(heroId) || null;
    const id = heroId.id || heroId;
    const key = id + '|' + (team && team.colors ? team.colors.primary + team.colors.secondary : '') + '|' + size + '|' + role + (face ? '|img' : '');
    let c = this.portraitCache.get(key);
    if (!c) {
      c = el('canvas', 'hud-face');
      c.width = size; c.height = size;
      if (face) this._drawFace(c, face, team);
      else {
        const look = heroLook(this.ctx.data, heroId, team);
        drawPortrait(c, look.hero ? { ...look.hero, id, role } : { id, name: '?', role }, look.team, look.elementColor);
      }
      if (heroId.ext && this.ctx.portraits && !this.ctx.portraits.paint(c, heroId, team, () => this._faceCame(c))) c.hkLate = [];   // 일반 선수: 경기의 그 몸. 아직 못 찍었으면 글자를 두었다가 찍히는 대로 바꾼다
      this.portraitCache.set(key, c);
    }
    return c;
  }

  /** 늦게 찍힌 초상: 이 캔버스의 글자를 굳혀 둔 얼굴들을 다시 그린다. 느린 기기가 기다리는 한도(chars.js 의 FACE_WAIT_MS)를 넘긴 경기에서만 온다 */
  _faceCame(c) {
    const late = c.hkLate || [];
    c.hkLate = null;
    for (const f of late) { const url = f.draw(); for (const im of f.imgs) im.src = url; f.imgs[0].hkTwins = null; }
  }

  /** 초상 그림을 정사각 칸에: 얼굴 쪽으로 자르고 팀 색 테두리를 두른다 */
  _drawFace(c, img, team) {
    const g = c.getContext('2d');
    if (!g) return;
    const S = c.width, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const K = S > 120 ? FACE_CROP.big : FACE_CROP.small, side = Math.min(w, h) * K.size;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (w - side) / 2, h * K.y, side, side, 0, 0, S, S);
    const line = Math.max(3, S * 0.055);
    g.strokeStyle = (team && team.colors && team.colors.primary) || '#FFFFFF';
    g.lineWidth = line;
    g.strokeRect(line / 2, line / 2, S - line, S - line);
  }

  /**
   * HUD 의 얼굴 (w × h u): 초상에서 얼굴만 크게, 테두리 없이. 그림이 없거나 구워 쓰는 얼굴이면 정사각 초상에서 잘라 온다 → img.
   * 캔버스는 한 장마다 제 층을 얻어 그림마다 하나씩 겹쳐진다(얼굴 열한 장 = 층 열한 개). 그려서 그림 파일로 바꾸면 HUD 의 한 층에 함께 칠해진다
   */
  _face(who, look, w, h, crop) {
    const id = who.id || who, k = 2.4, key = [id, w, h, look && look.colors ? look.colors.primary : '', this.faces.has(who) ? 'img' : ''].join('|');
    let out = this.faceCache.get(key);
    if (!out) {
      const c = el('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext('2d', STILL), img = this.faces.get(who), own = who.ext || (who.kind === 'custom');
      const src = img && !own ? img : this._portrait(who, look, 192, '');
      const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height, cut = img && !own ? crop : { size: 0.86, y: 0.07 };
      const pw = Math.min(sw, sh * (w / h)) * cut.size, ph = pw * (h / w);
      const draw = () => { if (g) { g.imageSmoothingQuality = 'high'; g.drawImage(src, (sw - pw) / 2, Math.min(sh - ph, sh * cut.y), pw, ph, 0, 0, c.width, c.height); } return c.toDataURL(); };
      out = el('img', 'hud-face');
      out.alt = ''; out.draggable = false; out.decoding = 'sync'; out.src = draw();
      if (src.hkLate) { out.hkTwins = [out]; src.hkLate.push({ imgs: out.hkTwins, draw }); }      // 글자가 굳었다: 초상이 오면 _faceCame 이 바꾼다
      this.faceCache.set(key, out);
    }
    if (!(out.parentNode && out.isConnected)) return out;
    const twin = out.cloneNode(false);      // 두 팀에 같은 얼굴이 서면 하나 더
    if (out.hkTwins) out.hkTwins.push(twin);
    return twin;
  }

  _teamLook(match, ti) {
    const m = match && match.teams && match.teams[ti];
    return m ? { colors: drawnKit(this.ctx, match, ti) } : this.teamsLook[ti];
  }

  _teamColor(match, ti) {
    const tm = match && match.teams && match.teams[ti];
    return tm ? tm.colors.primary : '#FFFFFF';
  }

  _fillTeams(match) {
    if (!this.root || !match) return;
    const made = [0, 1].map((ti) => { const l = this._teamLook(match, ti); return match.teams[ti].id + (l && l.colors ? l.colors.primary + l.colors.secondary : ''); }).join('|') + match.players.map((p) => p.heroId || p.id).join();
    if (this._made.match === match && this._made.root === this.root && this._made.key === made) return;      // 같은 경기의 같은 판: 얼굴을 다시 그리지 않는다
    this._made = { match, root: this.root, key: made };
    this.meId = -1;
    for (let ti = 0; ti < 2; ti++) {
      const panel = this.panels[ti];
      panel.textContent = '';
      this.minis[ti] = [];
      toggle(panel, 'hud-noki', this._plain(match, ti));
      const look = this._teamLook(match, ti);
      for (const p of match.players) {
        if (p.team !== ti) continue;
        const box = el('div', 'hud-mini', panel);
        const who = this.ctx.data.whoOf(match, p);
        box.appendChild(this._face(who, look, 37, 32, FACE_CUT.mini));
        if (who.kind === 'custom') { el('i', 'hud-mini-me', box, '★'); this.meId = p.id; }
        const ki = el('div', 'hud-mini-ki', box); el('b', '', ki);
        this.minis[ti].push({ id: p.id, box, ki });
      }
      // 기세 (POLISH_SPEC 5.6): 뒤진 팀은 기력이 더 빨리 찬다. 기력 막대 바로 밑에 달아 둔다
      panel.appendChild(this.surge[ti]);
      // 구단 색은 뿌리의 변수로: 점수판 · 얼굴 줄 · 칭찬 판의 세로 줄이 같이 쓴다
      const tone = plateOf(match.teams[ti].colors.primary);
      this.root.style.setProperty('--c' + ti, tone.bg);
      this.root.style.setProperty('--on' + ti, tone.on);
    }
    const h = match.teams[0], a = match.teams[1];
    this._side(this.sbHome, this.nameHome, h);
    this._side(this.sbAway, this.nameAway, a);
    this._fitNames();
  }

  /** 점수판의 한쪽: 문장과 이름. 나라는 문장 그림, 구단은 구단 문장, 드림팀은 메뉴와 같은 방패 (그 팀의 색으로) */
  _side(box, name, team) {
    setText(name, cleanText(team.name || team.short));
    if (box.__id === team.id) return;
    box.__id = team.id;
    const old = box.querySelector('.hud-crest');
    if (old) old.remove();
    const A = this.ctx.assets, id = String(team.id || ''), path = `ui/emblem_${id}_s.webp`;
    if (/^[a-z]{3}$/.test(id) && A && A.has(path) !== false) { const im = el('img', 'hud-crest'); im.alt = ''; im.src = A.url(path); box.prepend(im); return; }
    const art = this.ui && this.ui.clubArt;
    if (id.startsWith('dream')) this._shield(box, team);
    else if (art) { try { art.crest(id, box, 'hud-crest'); } catch { /* 문장 없이 */ } }
    if (team.name) import('./rarefont.js').then((m) => m.rareFont(this.ctx, team.name)).catch(() => {});      // 손으로 지은 이름의 드문 글자
  }

  /** 드림팀의 방패 (ui/stagekit.js 의 문장 + ui/clash.js 의 색). 메뉴의 그림 모듈이라 쓸 때 받는다 */
  async _shield(box, team) {
    try {
      const [K, D] = await Promise.all([import('./stagekit.js'), import('./clash.js')]);
      if (box.__id !== team.id || !box.isConnected || box.querySelector('.hud-crest')) return;
      box.prepend(D.dreamMark(K.crest(this.ctx, box, null, 'hud-crest'), D.faceOf({ colors: team.colors })));
      this._fitNames();
    } catch { /* 방패 없이 이름만 */ }
  }

  /** 긴 구단 이름은 얼굴 줄에 닿지 않을 만큼만 글자를 줄인다 (13px 아래로는 줄이지 않는다) */
  _fitNames() {
    if (!this.nameHome || !this.W) return;
    // 두 칸은 너비가 같으므로 좁은 쪽(멈춤 단추가 있는 오른쪽)이 정한다. 세로 화면의 얼굴 줄은 점수판 아래라 닿지 않는다
    const u = this.u, half = (this.W / u) / 2 - 73 - (this.W / this.H < 0.8 ? 8 : 213 + 18 + Math.max(44 / u, 48) + 6);
    for (const e of [this.nameHome, this.nameAway]) {
      const room = Math.min(half, 210) - 20 - (e.parentNode.querySelector('.hud-crest') ? 39 : 0);
      setStyle(e, 'fontSize', fz(Math.max(13, Math.min(19, room / Math.max(1, emOf(e.textContent) * 0.8)) * u)).toFixed(2) + 'px');
    }
  }

  // ── 안쪽: 상태 읽기 ──

  _score(m) {
    setText(this.goalsHome, m.score[0]);
    setText(this.goalsAway, m.score[1]);
    for (let ti = 0; ti < 2; ti++) {                          // 숫자는 규칙의 표를 그대로 읽는다 (sim/players.js kiScale). 뒤지지 않으면 없다
      const d = m.phase === 'goal' || m.phase === 'fulltime' || m.phase === 'ended' ? 0 : clamp(m.score[1 - ti] - m.score[ti], 0, SURGE.length - 1), e = this.surge[ti];   // 골 장면에는 숨는다: 휴대폰에서 '골!!' 과 겹쳤다. 끝 휘슬이 울린 뒤에는 뜻이 없다
      if (this.surgeNow[ti] === d) continue;
      this.surgeNow[ti] = d;
      if (d > 0) setText(e, t('hud.surge', { n: SURGE[d] }));
      toggle(e, 'hud-on', d > 0);
      if (d > 0 && ti === this.surgeMine) { this.surgeMine = -1; this.surgeTell = m.tick + 90; }
    }
    // 기세가 무엇인지: 내 팀에 처음 붙은 경기에서 한 번만 (골 장면이 끝나고 공이 돌기 시작한 뒤, 1.5초쯤 지나)
    if (this.surgeTell > 0) {
      if (m.phase !== 'play') this.surgeTell = m.tick + 90;
      else if (m.tick >= this.surgeTell) { this.surgeTell = -1; if (this.notices) this.notices.note(t('hud.surge.tip'), '#FFD23C', 170); if (this.help) this.help.know('surge'); }
    }
    const c = m.clock, sec = !c ? -1 : c.limit > 0 ? Math.ceil(Math.max(0, c.limit - c.ticks) * TICK - 1e-6) : 1e6 + Math.floor(c.ticks * TICK);      // 초가 바뀔 때만 글자를 짓는다
    if (sec !== this.secNow) { this.secNow = sec; setText(this.clockEl, clockText(c)); }
    if (this.periodNow !== (m.period || 1)) { this.periodNow = m.period || 1; setText(this.periodEl, t('hud.period.' + this.periodNow)); }
    const left = m.clock && m.clock.limit > 0 ? (m.clock.limit - m.clock.ticks) * TICK : 99;
    toggle(this.clockEl, 'hud-hot', m.phase === 'play' && left <= 10 && !(c && c.last >= 0));      // 마지막 공격(clock.last = 그 팀, 없으면 −1) 동안은 금색 맥박 (notices.js _tension)
  }

  _teams(m) {
    for (let ti = 0; ti < 2; ti++) {
      const ctrl = m.teams[ti].ctrl;
      for (const mini of this.minis[ti]) {
        const p = m.players[mini.id];
        if (!p) continue;
        toggle(mini.box, 'hud-down', p.state === 'down');
        toggle(mini.box, 'hud-ctrl', ctrl === p.id);
        kiTo(mini.ki, clamp(p.ki, 0, 3), 24);
      }
    }
  }

  /** 필살기를 배운 선수가 없는 팀인가 (도전 모드) */
  _plain(m, ti) { const F = this.ctx.cueHud; return !!F && F.plainTeam(m, ti); }

  /** 카드에 보일 선수: 사람 팀의 조종 선수, 사람이 없으면 공을 가진 선수 */
  _cardPlayer(m) {
    for (const tm of m.teams) if (tm.human >= 0 && tm.ctrl >= 0) return tm.ctrl;
    return m.ball && m.ball.owner >= 0 ? m.ball.owner : this.lastCard >= 0 ? this.lastCard : -1;
  }

  _card(m) {
    const id = this._cardPlayer(m);
    toggle(this.cardEl, 'hud-hidden', id < 0);
    if (id < 0) return;
    const p = m.players[id];
    if (!p) return;
    if (id !== this.lastCard) {
      this.lastCard = id;
      const who = this.ctx.data.whoOf(m, p);
      this.cardFace.replaceChildren(this._face(who, this._teamLook(m, p.team), 54, 54, FACE_CUT.card));
      let name = p.heroId;
      try { const h = this.ctx.data.getHero(who); name = p.heroId || !h.no ? h.name : h.no + ' ' + h.name; } catch { name = p.heroId || ''; }
      setText(this.cardName, cleanText(name));
      this.nameNow = cleanText(name);                      // 머리 위 이름표도 이 이름을 쓴다 (ui/hudhelp.js)
      toggle(this.cardEl, 'hud-noki', this._plain(m, p.team));
      toggle(this.cardCap, 'hud-hidden', !p.isCaptain);
      setStyle(this.cardFace, 'background', `var(--c${p.team})`);
      this._cardWidth();
    }
    kiTo(this.cardKi, clamp(p.ki, 0, 3), 60);
    scaleTo(this.cardSta, clamp((p.stamina ?? 100) / 100, 0, 1), 64);
    toggle(this.cardSta, 'hud-tired', !!p.exhausted);
  }

  /** 판의 너비는 이름을 따라 왼쪽으로 늘어난다 (글을 재지 않고 어림해서 정한다 — 틱마다 배치를 묻지 않게) */
  _cardWidth() {
    if (!this.cardEl) return;
    const px = Math.max(13, 18 * this.u) / this.u, cap = this.cardCap && !isOn(this.cardCap, 'hud-hidden') ? Math.max(13, 13 * this.u) / this.u * 1.9 + 7 : 0;
    this.cardW = Math.round(clamp(54 + 22 + emOf(this.nameNow || '') * px + cap, 206, 290));
    setStyle(this.cardEl, 'width', `calc(${this.cardW} * var(--u))`);
    if (this.help) this.help.moved();
  }

  /** 공이 아래 두 판 가까이(90u)에 오면 판이 비친다: 아래 줄에서 벌어지는 일을 가리지 않게 */
  _dock(m) {
    const b = m.ball, s = b && !b.hidden && m.phase === 'play' ? this._toScreen(b.x, b.y, b.z) : null, u = this.u;
    let card = false, radar = false;
    if (s && s.on) {
      const x = (s.x - this.W / 2) / u, y = (this.H - s.y) / u - DOCK.bottom;
      card = apart(x, y, -DOCK.card.right - this.cardW, -DOCK.card.right, DOCK.card.h) < DOCK.near;
      radar = apart(x, y, DOCK.radar.left, DOCK.radar.left + DOCK.radar.w, DOCK.radar.h) < DOCK.near;
    }
    if (m.clash) card = radar = true;                         // 격돌의 두 사람과 막대 앞에서는 물러난다
    toggle(this.cardEl, 'hud-near', card);
    toggle(this.radar, 'hud-near', radar);
    let under = false;                                        // 레이더 뒤에 선 사람은 비쳐 보인다 (작은 화면에서 아래 줄의 동료가 덮인다)
    if (!radar && m.phase === 'play') for (let i = 0; i < m.players.length; i++) {
      const p = m.players[i];
      if (p.state === 'out') continue;
      const q = this._toScreen(p.x, 0.9, p.z);
      if (!q || !q.on) continue;
      const x = (q.x - this.W / 2) / u, y = (this.H - q.y) / u - DOCK.bottom;
      if (x > DOCK.radar.left - 8 && x < DOCK.radar.left + DOCK.radar.w + 8 && y < DOCK.radar.h + 14) { under = true; break; }
    }
    toggle(this.radar, 'hud-under', under);
  }

  _toScreen(x, y, z) {
    const st = this.ctx.stage;
    if (!st || typeof st.worldToScreen !== 'function') return null;
    // stage.worldToScreen 과 같은 셈. 그쪽은 부를 때마다 화면 크기를 읽어(배치를 다시 셈한다) 한 프레임에 스무 번씩 묻는 여기서는 잰 값을 쓴다
    const cam = st.camera, o = this.scr;
    if (cam && cam.matrixWorldInverse && this.cvW > 0 && this.cvH > 0) {
      const v = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
      const a = v[0] * x + v[4] * y + v[8] * z + v[12], b = v[1] * x + v[5] * y + v[9] * z + v[13], c = v[2] * x + v[6] * y + v[10] * z + v[14];
      const w = p[3] * a + p[7] * b + p[11] * c + p[15] || 1e-6;
      const nx = (p[0] * a + p[4] * b + p[8] * c + p[12]) / w, ny = (p[1] * a + p[5] * b + p[9] * c + p[13]) / w;
      o.x = (nx * 0.5 + 0.5) * this.cvW - this.off.x; o.y = (-ny * 0.5 + 0.5) * this.cvH - this.off.y;
      o.on = c < 0 && nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1;
      return o;
    }
    o.on = st.worldToScreen({ x, y, z }, o);
    o.x -= this.off.x; o.y -= this.off.y;
    return o;
  }

  _prompt(m) {
    if (this.ui && this.ui.cutin && this.ui.cutin.ownsGauges) { toggle(this.promptEl, 'hud-hidden', true); return; }   // cutin.js 가 그린다
    const pr = m.prompt;
    const team = pr && m.teams[pr.team];
    const gk = pr && m.players[pr.gk];
    const show = !!(pr && team && team.human >= 0 && pr.pressed < 0 && gk);
    const s = show ? this._toScreen(gk.x, 1.0, gk.z) : null;
    toggle(this.promptEl, 'hud-hidden', !s || !s.on);
    if (!s || !s.on) return;
    const span = Math.max(1, pr.ideal - pr.start);
    const k = clamp((pr.ideal - m.simTick) / span, -0.2, 1);
    setStyle(this.promptEl, 'transform', `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`);
    setStyle(this.promptRing, 'transform', `translate(-50%, -50%) scale(${(1 + 1.6 * Math.max(0, k)).toFixed(3)})`);
    setText(this.promptKey, KEY_NAMES[keyDevice(this.ctx)].S);      // 지금 장치에서 누를 단추 (키보드 U · 패드 Y · 터치 S)
    toggle(this.promptEl, 'hud-now', k <= 0.12);
  }

  /** 모으는 동안 옆으로 밀면 돌파라는 안내를 보일 때인가 (GROW_SPEC 3.2): 슛과 돌파를 함께 끼웠고, 둘 가운데 덜 써 본 것이 아직 다섯 번이 안 됐고(숙련 1), 지금 누르면 슛이다 */
  spTurn(m, p, s) {
    const K = this.mast;
    return !!(K && p && p.hasBall && p.d.own && m.core.own === true && p.d.sp.shot && p.d.sp.dribble && Math.min(K.shot || 1, K.dribble || 1) === 1 && (s === 'spShot' || (p.state === 'charge' && p.sub === 'special')));
  }

  /** 골문의 순간 (GROW_SPEC 5.2 · 5.5): 예고의 느낌표, 닿을 자리의 고리, 짧은 말. g 의 칸은 sim/human_gk.js 의 머리에 있다. DOM 은 _build 에서 만들고 여기서는 달라진 것만 적는다 */
  _gate(m, g) {
    const G = this.gk;
    if (g.turn !== G.turn) { if (g.turn > G.turn) this._gkSay(g.turn <= 3 ? 'turn' : '', 40, 'duel', 0.5); G.turn = g.turn; }
    if (g.sayAt !== G.say) { G.say = g.sayAt; if (g.sayAt >= 0 && m.tick - g.sayAt < 30) this._gkSay(g.say, 66); }
    // 예고: 모으는 상대의 머리 위
    if (g.warn >= 0 && g.warn !== G.by) this._gkSay('', 0, 'charge_start', 1.1);
    G.by = g.warn;
    const q = g.warn >= 0 ? m.players[g.warn] : null, a = q ? this._toScreen(q.x, 2.35, q.z) : null;
    toggle(G.warn, 'hud-hidden', !(a && a.on));
    if (a && a.on) setStyle(G.warn, 'transform', `translate(-50%, -100%) translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) scale(${(0.7 + 0.6 * g.warnK).toFixed(2)})`);
    // 닿을 자리의 고리. 엄지나 단추가 덮는 자리이거나 화면 밖이면 같은 고리를 날아오는 공 위에도 작게
    const s = g.ring ? this._toScreen(g.x, g.y, g.z) : null, on = !!(s && s.on);
    let hid = !!s && !on;
    if (on) for (const z of (this.help && this.help.zones) || []) if (s.x > z.x0 && s.x < z.x1 && s.y > z.y0 && s.y < z.y1) hid = true;
    this._gkRing(G.at, on ? s : null, g.k);
    const b = hid ? this._toScreen(m.ball.x, m.ball.y + 0.9, m.ball.z) : null;
    this._gkRing(G.up, b && b.on ? b : null, g.k);
  }

  _gkSay(key, ticks, sfx, gain) {
    const au = this.ctx.audio;
    if (sfx && au && typeof au.play === 'function') au.play(sfx, { ui: true, gain });
    if (key) this.popup(t('banner.gk.' + key), { side: 'mine', cls: 'A', mid: true, ticks });
  }

  _gkRing(o, s, k) {
    toggle(o.box, 'hud-hidden', !s);
    if (!s) return;
    setStyle(o.box, 'transform', `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`);
    setStyle(o.line, 'transform', `translate(-50%, -50%) scale(${(1 + 1.6 * k).toFixed(3)})`);
    toggle(o.box, 'hud-now', k <= 0.12);
  }

  _clash(m) {
    if (this.ui && this.ui.cutin && this.ui.cutin.ownsGauges) { toggle(this.clashEl, 'hud-hidden', true); return; }    // cutin.js 가 그린다
    const c = m.clash;
    const show = !!(c && c.stage !== 'result');
    toggle(this.clashEl, 'hud-hidden', !show);
    if (!show) return;
    const u = clamp(((c.bar || 0) + 1) / 2, 0, 1);
    const sh = m.players[c.shooter], gk = m.players[c.gk];
    scaleTo(this.clashFill, u, 500);
    setStyle(this.clashFill, 'background', sh ? this._teamColor(m, sh.team) : '#FFFFFF');
    setStyle(this.clashEl, 'background', gk ? this._teamColor(m, gk.team) : '#333333');
    const humanIn = (sh && m.teams[sh.team].human >= 0) || (gk && m.teams[gk.team].human >= 0);
    toggle(this.clashLabel, 'hud-hidden', !(c.stage === 'struggle' && humanIn));
  }

  _arrow(m) {
    const b = m.ball;
    const play = m.phase === 'play' && b && !b.hidden;
    const s = play ? this._toScreen(b.x, b.y, b.z) : null;
    const off = !!(s && !s.on);
    toggle(this.arrowEl, 'hud-hidden', !off);
    if (!off) return;
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2;
    const dx = s.x - cx, dy = s.y - cy;
    const a = Math.atan2(dy, dx);
    const pad = 36 * (H / HUD.refHeight);
    const k = Math.min((cx - pad) / Math.max(1e-3, Math.abs(dx)), (cy - pad) / Math.max(1e-3, Math.abs(dy)));
    const x = cx + dx * Math.min(1, k), y = cy + dy * Math.min(1, k);
    setStyle(this.arrowEl, 'transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(a * 180 / Math.PI).toFixed(1)}deg)`);
  }

  /** 수련(과제 · 자유 연습): 시계 · 점수가 뜻이 없어 점수판과 킥오프 띠를 빼고, 과제 판(ui)이 그 자리를 쓴다 */
  _practice(m) {
    const cfg = m && m.cfg;
    return !!cfg && cfg.mode === 'practice';
  }

  _board(m) {
    // 하프타임은 ui 의 하프타임 판이 맡는다 (HUD 만 있을 때만 이 판에 적는다)
    const kind = m.phase === 'intro' ? 'intro' : m.phase === 'halftime' && !this.ui ? 'half' : '';
    toggle(this.boardEl, 'hud-hidden', !kind);
    if (!kind) return;
    const h = m.teams[0], a = m.teams[1];
    if (kind === 'intro') {
      setText(this.boardTitle, `${h.name}  VS  ${a.name}`);
      setText(this.boardLine, this.venueLine);
    } else {
      setText(this.boardTitle, t('hud.halftime'));
      setText(this.boardLine, `${h.name}  ${m.score[0]} : ${m.score[1]}  ${a.name}`);
    }
  }

  _combo(n) {
    setText(this.comboEl, t('banner.combo', { n }));
    this.combo.t = 0;
    this.combo.life = HUD.banner.comboHoldTicks * TICK;
    this.comboEl.classList.remove('hud-on');
    void this.comboEl.offsetWidth;
    this.comboEl.classList.add('hud-on');
    mark(this.comboEl, 'hud-on', true);
  }

  _radar(m) {
    const radarOn = !this.ctx.settings || this.ctx.settings.radar !== false;
    toggle(this.radar, 'hud-hidden', !radarOn);
    if (!radarOn || m.phase === 'goal' || m.phase === 'ended') return;       // 골 장면에는 걷혀 있다 (css .hud-in-goal)
    const g = this.radarG || (this.radarG = this.radar.getContext('2d'));
    if (!g) return;
    const W = this.radar.width, H = this.radar.height, kx = (W - 16) / (2 * HL), kz = (H - 16) / (2 * HW);
    const tone = this._radarTone(m), hs = m.cfg && m.cfg.humans;
    this.foe = hs && hs.length ? 1 - hs[0].team : 1;
    const mis = this.ui && this.ui.mission, star = mis ? mis.starNow() : -1;      // 도전 모드의 미션이 말하는 상대 에이스 (misline.js)
    const S = this._dotSheet(tone);
    g.globalCompositeOperation = 'copy';                     // 바탕 그림이 지난 그림을 통째로 갈아 끼운다
    g.drawImage(this.radarBase || (this.radarBase = radarLines(W, H)), 0, 0);
    g.globalCompositeOperation = 'source-over';
    const put = (n, x, z) => g.drawImage(S, n * DOT, 0, DOT, DOT, 8 + (x + HL) * kx - DOT / 2, 8 + (z + HW) * kz - DOT / 2, DOT, DOT);      // 반올림하지 않는다: 느린 점도 매끄럽게 흐른다
    let own = null;
    for (let i = 0; i < m.players.length; i++) {
      const p = m.players[i];
      if (p.state === 'out') continue;
      if (p.ctrl >= 0) { own = p; continue; }
      put(p.id === star ? 5 : p.id === this.meId ? 4 : p.team === this.foe ? 1 : 0, p.x, p.z);
    }
    if (own) put(own.id === this.meId ? 3 : own.team === this.foe ? 6 : 2, own.x, own.z);
    if (m.ball && !m.ball.hidden) put(7, m.ball.x, m.ball.z);
  }

  /** 레이더의 점 여덟 가지를 한 줄에 그려 둔 그림: 우리 · 상대 · 내가 움직이는 우리 · 그 별 · 별 · 에이스 · 내가 움직이는 상대 · 공. 색이나 편이 바뀔 때만 다시 그린다 */
  _dotSheet(tone) {
    const key = tone[0] + tone[1] + this.foe;
    if (this.dots && this.dotKey === key) return this.dots;
    this.dotKey = key;
    const c = this.dots || (this.dots = document.createElement('canvas'));
    c.width = DOT * 8; c.height = DOT;
    const g = c.getContext('2d'), foe = this.foe, us = 1 - foe, at = (n) => n * DOT + DOT / 2, y = DOT / 2;
    if (!g) return c;
    const dot = (n, team, mine, me) => this._dot(g, at(n), y, { team, mine, me }, tone[team]);
    dot(0, us, false, false); dot(1, foe, false, false); dot(2, us, true, false); dot(3, us, true, true); dot(4, us, false, true); dot(6, foe, true, false);
    this._ace(g, at(5), y);
    g.fillStyle = '#ffc93c'; g.strokeStyle = '#0b0c10'; g.lineWidth = 2;
    g.beginPath(); g.arc(at(7), y, 6, 0, Math.PI * 2); g.stroke(); g.fill();
    return c;
  }

  /** 상대 에이스: 흰 테의 빨간 마름모 (얼굴 줄 · 머리 위의 표시와 같은 모양) */
  _ace(g, x, y) {
    g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 13, y); g.lineTo(x, y + 13); g.lineTo(x - 13, y); g.closePath();
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = '#e5202b'; g.fill();
  }

  _radarTone(m) {
    if (this.toneOf !== m.teams[0].colors) { this.toneOf = m.teams[0].colors; this.tones = m.teams.map((T) => plateOf(T.colors.primary).bg); }
    return this.tones;
  }

  /** 점 하나: 구단 색에 흰 테, 상대는 네모 (두 팀의 색이 비슷하게 보이는 눈을 위해), 내가 움직이는 선수는 두꺼운 흰 테, 내가 만든 선수는 금색 별 */
  _dot(g, x, y, p, color) {
    const mine = p.mine;
    g.beginPath();
    if (p.me) for (let i = 0; i < 10; i++) { const a = (i / 5 - 0.5) * Math.PI, r = i % 2 ? 5 : 11; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    else if (p.team === this.foe) g.rect(x - 6, y - 6, 12, 12);
    else g.arc(x, y, mine ? 8 : 7, 0, Math.PI * 2);
    g.closePath();
    g.strokeStyle = mine ? '#fff' : 'rgba(255,255,255,.75)'; g.lineWidth = mine ? 9 : 3; g.lineJoin = 'round';
    g.stroke();
    g.fillStyle = p.me ? '#ffc93c' : color;
    g.fill();
  }
}

/** 레이더의 바탕: 반듯한 칸 · 가운데 줄 · 가운데 원 · 두 벌칙 구역 */
function radarLines(W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return c;
  g.fillStyle = 'rgba(11,12,16,.5)'; g.fillRect(0, 0, W, H);
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 22, 0, Math.PI * 2); g.stroke();
  g.strokeRect(-2, H * 0.28, W * 0.12, H * 0.44); g.strokeRect(W * 0.88 + 2, H * 0.28, W * 0.12, H * 0.44);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.strokeRect(1, 1, W - 2, H - 2);
  return c;
}
