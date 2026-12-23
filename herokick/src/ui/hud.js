// src/ui/hud.js — 경기 중 화면 글자와 표시 (ARCHITECTURE 12.6 · 20.8절, GDD 17장). 담당 ui.
// 선수 조각과 카드의 얼굴은 assets/portraits/<id>.webp (경기에 들어갈 때만 받는다). 그림이 없는 영웅은 이름 첫 글자를 그린다.
// 상태를 읽어 그린다(점수판 · 시계 · 팀 초상 줄 · 조종 선수 카드 · 버튼 안내 · 레이더 · 타이밍 고리 · 격돌 막대 · 화면 밖 공 화살표 · 충전 막대).
// 알림 띠 · 연타 수 · 컷인 이름 띠는 사건에서 낸다. DOM 은 값이 바뀔 때만 고친다.
// 크기는 모두 css/hud.css 에서 var(--hk-scale) 를 곱한다 (BALANCE.hud 의 720px 기준값).

import { BALANCE } from '../data/index.js';
import { t, keyDevice, KEY_NAMES } from './text.js';

const HUD = BALANCE.hud;
const TICK = 1 / BALANCE.tickRate;
const HL = BALANCE.field.halfLength;
const HW = BALANCE.field.halfWidth;
const BANNER_RANK = { small: 0, normal: 1, big: 2, goal: 3 };
/** 초상 그림(512 정사각)에서 얼굴이 크게 보이게 잘라 쓸 몫: 작은 조각일수록 바짝. x 는 가운데, y 는 위에서부터 */
const FACE_CROP = { small: { size: 0.72, y: 0.04 }, big: { size: 0.86, y: 0 } };

// ── 작은 도우미 ──────────────────────────────────────────────────────────────

export function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

/** 값이 바뀔 때만 글자를 고친다 */
function setText(e, v) {
  const s = String(v);
  if (e.__t !== s) { e.__t = s; e.textContent = s; }
}

function setStyle(e, prop, v) {
  const k = '__s_' + prop;
  if (e[k] !== v) { e[k] = v; e.style[prop] = v; }
}

function toggle(e, cls, on) {
  const k = '__c_' + cls;
  if (e[k] !== on) { e[k] = on; e.classList.toggle(cls, on); }
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** '골!!' 의 글자 색: 팀 색 그대로. 어두운 색(남색 · 보라)만 먹 테두리와 갈리도록 흰색을 조금씩 섞는다 (밝기 비 4.2 이상) */
export function litColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16), lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  let c = [n >> 16, (n >> 8) & 255, n & 255];
  for (let k = 0; k < 12 && (0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]) + 0.05) / 0.053 < 4.2; k++) c = c.map((v) => v + (255 - v) * 0.08);
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** 조종 선수 카드의 이름 글자 크기 (1280 × 720 기준 px). 주장 꼬리표까지 한 줄 200 안에 들게 */
export function nameFontU(name) {
  const n = String(name || '').length;
  return n <= 5 ? 24 : n <= 7 ? 21 : n <= 9 ? 17 : 14;
}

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

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ── 그려 낸 초상 (13.4절의 drawPortrait — 그림 파일이 없을 때) ──────────────

/** canvas 에 영웅의 초상을 그린다. 같은 영웅은 언제나 같은 그림 */
export function drawPortrait(canvas, hero, team, elementColor) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const c1 = (team && team.colors && team.colors.primary) || '#555A66';
  const c2 = (team && team.colors && team.colors.secondary) || '#22252C';
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // 체형별 어깨 실루엣 (둥근 사다리꼴 + 머리 원)
  const build = (hero && hero.build) || 'normal';
  const sw = build === 'big' ? 0.86 : build === 'slim' ? 0.62 : 0.74;
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  const top = H * 0.7, bot = H * 1.02;
  g.moveTo(W * (0.5 - sw * 0.32), top);
  g.lineTo(W * (0.5 + sw * 0.32), top);
  g.quadraticCurveTo(W * (0.5 + sw * 0.5), top + H * 0.04, W * (0.5 + sw * 0.55), bot);
  g.lineTo(W * (0.5 - sw * 0.55), bot);
  g.quadraticCurveTo(W * (0.5 - sw * 0.5), top + H * 0.04, W * (0.5 - sw * 0.32), top);
  g.fill();
  g.beginPath();
  g.arc(W * 0.5, H * 0.56, W * (build === 'big' ? 0.17 : 0.15), 0, Math.PI * 2);
  g.fill();
  // 가운데 이름 첫 글자
  const name = (hero && hero.name) || '?';
  g.fillStyle = '#FFFFFF';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.round(H * 0.55)}px 'HK Title', sans-serif`;
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = H * 0.04;
  g.shadowOffsetY = H * 0.02;
  g.fillText(name.charAt(0), W * 0.5, H * 0.44);
  g.shadowColor = 'transparent';
  // 아래 띠: 역할 약자 (role 이 빈 글자면 띠를 그리지 않는다 — HUD 의 작은 초상은 글자가 읽히지 않을 만큼 작다)
  if (hero && hero.role) {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, H * 0.8, W, H * 0.2);
    g.fillStyle = '#FFFFFF';
    g.font = `${Math.round(H * 0.15)}px 'HK UI', sans-serif`;
    g.fillText(hero.role, W * 0.5, H * 0.905);
  }
  // 원소 색 테두리 (그 영웅의 첫 필살기 원소)
  g.strokeStyle = elementColor || '#FFFFFF';
  g.lineWidth = Math.max(2, W * 0.06);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  // 같은 영웅이면 같은 결: 이름에서 얻은 사선 무늬 하나
  const h = hashStr((hero && hero.id) || name);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = W * 0.03;
  g.beginPath();
  const off = (h % 100) / 100;
  g.moveTo(W * off, 0);
  g.lineTo(W * (off - 0.6), H);
  g.stroke();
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

/** 영웅 정보 묶음 { hero, team(colors), elementColor } — 데이터가 없으면 빈 값 */
export function heroLook(data, heroId, teamOverride) {
  let hero = null, team = teamOverride || null, elementColor = null;
  try { hero = data.getHero(heroId); } catch { hero = null; }
  if (!team && hero) { try { team = data.resolveTeam(hero.team); } catch { team = null; } }
  try {
    const sps = data.heroSpecials(heroId) || {};
    const sp = ['shot', 'dribble', 'defense', 'save', 'ultimate'].map((k) => sps[k]).find(Boolean) || null;
    if (sp && sp.element) elementColor = data.elementInfo(sp.element).primary;
  } catch { elementColor = null; }
  return { hero, team, elementColor };
}

/** → div.ui-portrait (정사각). size 는 기준 px (HUD 는 CSS 가 크기를 정한다) */
export function portraitEl(data, heroId, size, team) {
  const box = el('div', 'ui-portrait');
  box.style.setProperty('--ui-size', String(size || 64));
  const c = el('canvas', 'ui-portrait-canvas', box);
  const px = Math.max(16, Math.round((size || 96) * Math.min(2, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1))));
  c.width = px; c.height = px;
  const look = heroLook(data, heroId, team);
  drawPortrait(c, look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' }, look.team, look.elementColor);
  return box;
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
    this.faces = new Map();              // 영웅 id → 받아 둔 초상 그림
    this.banners = { rank: -1, t: 0, life: 0 };
    this.combo = { t: 0, life: 0 };
    this.cutinState = { on: false, ev: null };
    this.radarAcc = 0;
    this.scr = { x: 0, y: 0 };
    this.off = { x: 0, y: 0 };
    this.lastCard = -2;
  }

  // ── 생명 주기 ──

  async load(info) {
    this.teamsLook = [info && info.home ? info.home : null, info && info.away ? info.away : null];
    const faces = this._loadFaces(info && info.heroIds);
    if (this.ui && this.ui.cutin && typeof this.ui.cutin.load === 'function') await this.ui.cutin.load(info);
    await faces;
    // 알림 티어 · 칭찬 팝업 · 해설 자막 · 긴장 (FEEL F-16–F-19, ui/notices.js) — 경기 길에서만 받는다. 못 받으면 아래 옛 띠로
    if (!this.notices) { try { const { Notices } = await import('./notices.js'); this.notices = new Notices(this); } catch { this.notices = null; } }
    // 슛 게이지 · 단추 안내 · 패스 꼬리표 · 체력 막대 · 첫 경기 안내 (FOOTBALL2 4.5 · 부록 B.4, ui/hudhelp.js) — 경기 길에서만 받는다
    if (!this.help) { try { const { HudHelp } = await import('./hudhelp.js'); this.help = new HudHelp(this); await this.help.load(); } catch (err) { console.warn('[hk:ui] hudhelp:', err); this.help = null; } }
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

  begin(match) {
    this.match = match;
    if (this.ui && this.ui.clubArt) this.portraitCache.clear();
    this._build(match);
    this.resync(match);
  }

  resync(match) {
    this.match = match;
    if (!this.root) return;
    this._fillTeams(match);
    this.lastCard = -2;
    this.banners.life = 0;
    toggle(this.bannerEl, 'hud-on', false);
    this.combo.life = 0;
    toggle(this.comboEl, 'hud-on', false);
    if (this.notices) this.notices.resync(match);
    if (this.help) this.help.resync(match);
  }

  onEvent(ev, match) {
    if (!this.root) return;
    if (this.help) this.help.onEvent(ev, match);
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
        this.banner(t(ev.own ? 'banner.ownGoal' : 'banner.goal'), {
          rank: 'goal', color: this._teamColor(match, ev.team), ticks: BALANCE.match.goal.bannerTicks,
          sub: name ? t(ev.own ? 'banner.ownScorer' : 'banner.scorer', { name }) : '',
        });
        break;
      }
      case 'golden': B('banner.golden.' + ev.stage, { rank: 'big', color: '#FFD23C' }); break;
      case 'clock': if (ev.kind === 'buzzer') B('banner.buzzer', { rank: 'big', color: '#FF6A4A' }); break;
      case 'gkPrompt': {
        const team = match.teams[ev.team];
        if (!team || team.human < 0) break;
        if (ev.stage === 'show') B('banner.prompt', { rank: 'normal', color: '#FFE27A', ticks: 50, vars: { key: KEY_NAMES[keyDevice(this.ctx)].S } });
        else if (ev.stage === 'press' && ev.grade) B('banner.grade.' + ev.grade, { rank: 'normal', ticks: 50 });
        else if (ev.stage === 'expire') B('banner.grade.miss', { rank: 'normal', ticks: 50 });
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
        else if (ev.kind === 'full') B('banner.full', { rank: 'big' });
        break;
      case 'duel': B('banner.duel', { rank: 'normal', color: '#FFD23C' }); break;
      case 'special':
        if (ev.phase === 'cutin' && this.ui && this.ui.cutin) this.ui.cutin.show(ev, match);
        break;
      default: break;
    }
  }

  sync(match, alpha, frame) {
    this.match = match;
    if (!this.root) return;
    // 하프타임 판(ui 의 덮개)이 떠 있는 동안 HUD 의 알림 띠 · 판은 숨긴다 (두 판이 겹쳐 비치지 않게)
    toggle(this.root, 'hud-in-half', match.phase === 'halftime' && !!this.ui);
    toggle(this.root, 'hud-in-goal', match.phase === 'goal');      // 세리머니 · 다시보기: 왼쪽 아래 판과 작은 지도가 득점자를 가리지 않게
    this._score(match);
    this._teams(match);
    this._card(match);
    this._prompt(match);
    this._clash(match);
    this._arrow(match);
    this._board(match);
    if (this.ui && this.ui.cutin) this.ui.cutin.sync(match, alpha);
    if (this.notices) this.notices.sync(match);
    if (this.help) this.help.sync(match, alpha);          // 알림 뒤에: 이번 프레임에 뜬 글자까지 세어 둘을 넘기지 않는다
    this.radarAcc += frame && frame.rawDt !== undefined ? frame.rawDt : 1 / 60;
    if (this.radarAcc >= 1 / 30) { this.radarAcc = 0; this._radar(match); }
  }

  update(dt, frame) {
    if (!this.root) return;
    const rdt = frame && typeof frame.rawDt === 'number' ? frame.rawDt : dt;
    const b = this.banners;
    if (b.life > 0) {
      if (b.at >= 0 && this.match && this.match.phase === 'goal') b.t = (this.match.tick - b.at) * TICK;      // '골!!' 은 골 장면의 틱에 맞춘다
      else b.t += rdt;
      if (b.t >= b.life) { b.life = 0; b.rank = -1; toggle(this.bannerEl, 'hud-on', false); }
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
    b.rank = rank; b.t = 0; b.at = rank === BANNER_RANK.goal && this.match ? this.match.tick : -1;
    b.life = (opts.ticks || HUD.banner.ticks) * TICK;
    setText(this.bannerText, text);
    setText(this.bannerSub, opts.sub || '');
    toggle(this.bannerSub, 'hud-hidden', !opts.sub);
    if (rank >= BANNER_RANK.big) this.bannerText.dataset.t = text;      // 큰 글자의 바깥 테 (css/hud.css ::before)
    setStyle(this.bannerEl, 'color', rank === BANNER_RANK.goal ? litColor(opts.color) : opts.color || '#FFFFFF');
    this.bannerEl.className = 'hud-banner hud-banner-' + (opts.rank || 'normal') + (opts.rank === 'goal' ? this._goalSide() : '');
    if (rank === BANNER_RANK.goal) this._goalNudge();
    void this.bannerEl.offsetWidth;            // 애니메이션을 처음부터
    this.bannerEl.classList.add('hud-on');
    this.bannerEl['__c_hud-on'] = true;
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
    const R = el('div', 'hud-root' + (this._practice(match) ? ' hud-practice' : ''), host);
    this.root = R;

    // 점수판
    const sb = el('div', 'hud-score', R);
    this.sbHome = el('div', 'hud-side hud-side-home', sb);
    this.chipHome = el('span', 'hud-chip', this.sbHome);
    this.nameHome = el('span', 'hud-short', this.sbHome);
    this.goalsHome = el('div', 'hud-goals', sb);
    const mid = el('div', 'hud-mid', sb);
    this.clockEl = el('div', 'hud-clock', mid);
    this.periodEl = el('div', 'hud-period', mid);
    this.goalsAway = el('div', 'hud-goals', sb);
    this.sbAway = el('div', 'hud-side hud-side-away', sb);
    this.nameAway = el('span', 'hud-short', this.sbAway);
    this.chipAway = el('span', 'hud-chip', this.sbAway);

    // 관전: 단추도 조종 표시도 없으니 '보는 경기' 라고 적어 둔다 (시연은 제 띠 '시연 중' 이 있다)
    if (!((match.cfg && match.cfg.humans) || []).length && !(match.cfg && match.cfg.mode === 'demo')) el('div', 'hud-watch', R, t('hud.watch'));

    // 팀 초상 줄
    this.panels = [el('div', 'hud-panel hud-panel-l', R), el('div', 'hud-panel hud-panel-r', R)];
    this.minis = [[], []];

    // 일시정지 단추 (HUD 에서 포인터를 받는 유일한 것)
    const pb = el('button', 'hud-pausebtn', R);
    pb.type = 'button';
    pb.setAttribute('aria-label', t('hud.pause'));
    el('span', 'hud-pausebar', pb);
    el('span', 'hud-pausebar', pb);
    pb.addEventListener('click', (ev) => { ev.preventDefault(); this.ctx.bus.emit('menu:nav', { dir: 'pause', source: 'hud' }); });

    // 조종 선수 카드
    const card = el('div', 'hud-card', R);
    this.cardEl = card;
    this.cardFace = el('div', 'hud-card-face', card);
    const info = el('div', 'hud-card-info', card);
    const nameRow = el('div', 'hud-card-row', info);
    this.cardName = el('span', 'hud-card-name', nameRow);
    this.cardRole = el('span', 'hud-card-role', nameRow);
    this.cardCap = el('span', 'hud-card-cap', nameRow, t('hud.captain'));
    const ki = el('div', 'hud-card-ki', info);
    this.cardSegs = [0, 1, 2].map(() => el('div', 'hud-fill', el('div', 'hud-seg', ki)));
    this.cardCost = el('i', 'hud-cost', ki);
    const sta = el('div', 'hud-card-sta', info);
    this.cardSta = el('div', 'hud-card-sta-fill', sta);

    // 레이더
    this.radar = el('canvas', 'hud-radar', R);
    this.radar.width = HUD.radar.width * 2;
    this.radar.height = HUD.radar.height * 2;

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
    this.arrowEl = el('div', 'hud-arrow', R);
    if (this.help) this.help.build(R, match);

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
    const hr = this.ctx.dom.hud.getBoundingClientRect();
    const cv = this.ctx.dom.canvas ? this.ctx.dom.canvas.getBoundingClientRect() : hr;
    this.off.x = hr.left - cv.left;
    this.off.y = hr.top - cv.top;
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
      const art = this.ui && this.ui.clubArt;       // 도전 모드: 구워 둔 얼굴
      if (art) art.paint(c, heroId, team);
      if (heroId.ext && this.ctx.portraits) this.ctx.portraits.paint(c, heroId, team);   // 일반 선수: 경기의 그 몸
      this.portraitCache.set(key, c);
    }
    return c;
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
        if (who.kind === 'custom') { el('i', 'hud-mini-me', box, '★'); this.meId = p.id; }
        const src = this._portrait(who, look, 80, '');
        const face = src.cloneNode(false);
        face.getContext('2d').drawImage(src, 0, 0);
        box.appendChild(face);
        const kis = el('div', 'hud-mini-ki', box);
        const dots = [0, 1, 2].map(() => { const d = el('i', 'hud-dot', kis); d.fill = el('b', '', d); return d; });
        // 필살 수비에 드는 기력의 눈금 (사람 팀만 — 컴퓨터가 쓰는 비용은 다르다)
        if (match.teams[ti].human >= 0) { const cost = this._cost(match, ti); setStyle(el('i', 'hud-mini-cost', dots[Math.floor(cost)] || dots[0]), 'left', Math.round((cost % 1) * 100) + '%'); }
        if (p.isCaptain) el('span', 'hud-mini-cap', box, t('hud.captain'));
        this.minis[ti].push({ id: p.id, box, dots });
      }
    }
    const h = match.teams[0], a = match.teams[1];
    setStyle(this.chipHome, 'background', h.colors.primary);
    setStyle(this.chipAway, 'background', a.colors.primary);
    setStyle(this.sbHome, 'borderColor', h.colors.primary);
    setStyle(this.sbAway, 'borderColor', a.colors.primary);
    setText(this.nameHome, h.short || h.name);
    setText(this.nameAway, a.short || a.name);
  }

  // ── 안쪽: 상태 읽기 ──

  _score(m) {
    setText(this.goalsHome, m.score[0]);
    setText(this.goalsAway, m.score[1]);
    setText(this.clockEl, clockText(m.clock));
    setText(this.periodEl, t('hud.period.' + (m.period || 1)));
    const left = m.clock && m.clock.limit > 0 ? (m.clock.limit - m.clock.ticks) * TICK : 99;
    toggle(this.clockEl, 'hud-hot', m.phase === 'play' && left <= 10);
  }

  _teams(m) {
    for (let ti = 0; ti < 2; ti++) {
      const ctrl = m.teams[ti].ctrl;
      for (const mini of this.minis[ti]) {
        const p = m.players[mini.id];
        if (!p) continue;
        toggle(mini.box, 'hud-down', p.state === 'down');
        toggle(mini.box, 'hud-ctrl', ctrl === p.id);
        for (let k = 0; k < 3; k++) {
          const f = clamp(p.ki + 1e-6 - k, 0, 1);
          setStyle(mini.dots[k].fill, 'transform', `scaleX(${f.toFixed(2)})`);
          toggle(mini.dots[k], 'hud-on', f >= 1);
        }
      }
    }
  }

  /** 필살기를 배운 선수가 없는 팀인가 (도전 모드) */
  _plain(m, ti) { const F = this.ctx.cueHud; return !!F && F.plainTeam(m, ti); }

  /** 필살 수비에 드는 기력 (hint.dCost — 규칙이 정한 값. 안내가 없으면 표의 값) */
  _cost(m, ti) {
    const h = m.teams[ti] && m.teams[ti].hint;
    const c = h && h.dCost > 0 ? h.dCost : BALANCE.ki.cost.defenseSpecial;
    return c > 0 && c < 3 ? c : 1;
  }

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
      this.cardFace.textContent = '';
      const who = this.ctx.data.whoOf(m, p);
      const src = this._portrait(who, this._teamLook(m, p.team), 192, p.role || '');
      const c = src.cloneNode(false);
      c.getContext('2d').drawImage(src, 0, 0);
      this.cardFace.appendChild(c);
      let name = p.heroId;
      try { const h = this.ctx.data.getHero(who); name = p.heroId || !h.no ? h.name : h.no + ' ' + h.name; } catch { name = p.heroId || ''; }
      setText(this.cardName, name);
      toggle(this.cardName, 'hud-plain', !p.heroId);
      // 긴 이름(마르쿠스 아우렐리우스 · 알렉산드로스 대왕)은 칸(200)을 넘어 잘리므로 글자 크기를 한 단계씩 줄인다
      setStyle(this.cardName, 'fontSize', `calc(${nameFontU(name)} * var(--u))`);
      setText(this.cardRole, t('role.' + p.role));
      toggle(this.cardEl, 'hud-noki', this._plain(m, p.team));
      toggle(this.cardCap, 'hud-hidden', !p.isCaptain);
      setStyle(this.cardEl, 'borderColor', this._teamColor(m, p.team));
    }
    for (let k = 0; k < 3; k++) {
      const f = clamp(p.ki - k, 0, 1);
      setStyle(this.cardSegs[k], 'transform', `scaleX(${f.toFixed(3)})`);
      toggle(this.cardSegs[k], 'hud-full', f >= 1);
    }
    const cost = this._cost(m, p.team);
    toggle(this.cardCost, 'hud-hidden', !(m.teams[p.team].human >= 0) || cost % 1 < 0.01);
    if (this.cardCost.__cost !== cost) { this.cardCost.__cost = cost; this.cardCost.style.left = `calc(${(Math.floor(cost) * 58 + (cost % 1) * 54).toFixed(1)} * var(--u))`; }
    setStyle(this.cardSta, 'transform', `scaleX(${clamp((p.stamina ?? 100) / 100, 0, 1).toFixed(3)})`);
    toggle(this.cardSta, 'hud-tired', !!p.exhausted);
  }

  _toScreen(x, y, z) {
    const st = this.ctx.stage;
    if (!st || typeof st.worldToScreen !== 'function') return null;
    const on = st.worldToScreen({ x, y, z }, this.scr);
    this.scr.x -= this.off.x; this.scr.y -= this.off.y;
    this.scr.on = on;
    return this.scr;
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

  _clash(m) {
    if (this.ui && this.ui.cutin && this.ui.cutin.ownsGauges) { toggle(this.clashEl, 'hud-hidden', true); return; }    // cutin.js 가 그린다
    const c = m.clash;
    const show = !!(c && c.stage !== 'result');
    toggle(this.clashEl, 'hud-hidden', !show);
    if (!show) return;
    const u = clamp(((c.bar || 0) + 1) / 2, 0, 1);
    const sh = m.players[c.shooter], gk = m.players[c.gk];
    setStyle(this.clashFill, 'transform', `scaleX(${u.toFixed(3)})`);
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
    const host = this.ctx.dom.hud;
    const W = host.clientWidth || 1280, H = host.clientHeight || 720;
    const cx = W / 2, cy = H / 2;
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
      setText(this.boardLine, '');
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
    this.comboEl['__c_hud-on'] = true;
  }

  _radar(m) {
    const radarOn = !this.ctx.settings || this.ctx.settings.radar !== false;
    toggle(this.radar, 'hud-hidden', !radarOn);
    if (!radarOn) return;
    const g = this.radar.getContext('2d');
    if (!g) return;
    const W = this.radar.width, H = this.radar.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,16,12,0.55)';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    g.strokeRect(3, 3, W - 6, H - 6);
    g.beginPath(); g.moveTo(W / 2, 3); g.lineTo(W / 2, H - 3); g.stroke();
    const sx = (x) => 6 + ((x + HL) / (2 * HL)) * (W - 12);
    const sz = (z) => 6 + ((z + HW) / (2 * HW)) * (H - 12);
    for (const p of m.players) {
      g.fillStyle = this._teamColor(m, p.team);
      g.beginPath();
      if (p.id === this.meId) {
        g.fillStyle = '#FFD23F';
        for (let i = 0; i < 10; i++) { const a = (i / 5 - 0.5) * Math.PI, r = i % 2 ? 5 : 11; g.lineTo(sx(p.x) + Math.cos(a) * r, sz(p.z) + Math.sin(a) * r); }
        g.closePath();
      } else g.arc(sx(p.x), sz(p.z), p.ctrl >= 0 ? 7 : 5, 0, Math.PI * 2);
      g.fill();
      if (p.ctrl >= 0) { g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.stroke(); }
    }
    if (m.ball && !m.ball.hidden) {
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.arc(sx(m.ball.x), sz(m.ball.z), 4, 0, Math.PI * 2); g.fill();
    }
  }
}
