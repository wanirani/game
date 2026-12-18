// src/ui/hud.js — 경기 중 화면 글자와 표시 (ARCHITECTURE 12.6 · 20.8절, GDD 17장). 담당 ui.
// 상태를 읽어 그린다(점수판 · 시계 · 팀 초상 줄 · 조종 선수 카드 · 버튼 안내 · 레이더 · 타이밍 고리 · 격돌 막대 · 화면 밖 공 화살표 · 충전 막대).
// 알림 띠 · 연타 수 · 컷인 이름 띠는 사건에서 낸다. DOM 은 값이 바뀔 때만 고친다.
// 크기는 모두 css/hud.css 에서 var(--hk-scale) 를 곱한다 (BALANCE.hud 의 720px 기준값).

import { BALANCE } from '../data/index.js';
import { t } from './text.js';

const HUD = BALANCE.hud;
const TICK = 1 / BALANCE.tickRate;
const HL = BALANCE.field.halfLength;
const HW = BALANCE.field.halfWidth;
const KEY_LABEL = {
  kb: { a: 'J', b: 'K', c: 'L', s: 'U', ult: 'O', sw: 'E' },
  pad: { a: 'A', b: 'X', c: 'B', s: 'Y', ult: 'RB', sw: 'LB' },
};
const BANNER_RANK = { small: 0, normal: 1, big: 2, goal: 3 };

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
  // 아래 띠: 역할 약자
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, H * 0.8, W, H * 0.2);
  g.fillStyle = '#FFFFFF';
  g.font = `${Math.round(H * 0.15)}px 'HK UI', sans-serif`;
  g.fillText((hero && hero.role) || '', W * 0.5, H * 0.905);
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
    try {
      if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
        await Promise.race([
          Promise.all([document.fonts.load("40px 'HK Title'", t('title.name')), document.fonts.load("20px 'HK UI'", t('title.name'))]),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
      }
    } catch { /* 글꼴이 늦으면 시스템 글꼴로 그린다 */ }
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
    this.lastCard = -2;
    this.banners.life = 0;
    toggle(this.bannerEl, 'hud-on', false);
    this.combo.life = 0;
    toggle(this.comboEl, 'hud-on', false);
  }

  onEvent(ev, match) {
    if (!this.root) return;
    const B = (key, opts) => this.banner(t(key, opts && opts.vars), opts);
    switch (ev.type) {
      case 'kickoff': B('banner.kickoff', { rank: 'normal' }); break;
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
        if (scorer) { try { name = this.ctx.data.getHero(scorer.heroId).name; } catch { name = ''; } }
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
        if (ev.stage === 'show') B('banner.prompt', { rank: 'normal', color: '#FFE27A', ticks: 50 });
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
    this._score(match);
    this._teams(match);
    this._card(match);
    this._hints(match);
    this._prompt(match);
    this._clash(match);
    this._arrow(match);
    this._charge(match, alpha);
    this._board(match);
    if (this.ui && this.ui.cutin) this.ui.cutin.sync(match, alpha);
    this.radarAcc += frame && frame.rawDt !== undefined ? frame.rawDt : 1 / 60;
    if (this.radarAcc >= 1 / 30) { this.radarAcc = 0; this._radar(match); }
  }

  update(dt, frame) {
    if (!this.root) return;
    const rdt = frame && typeof frame.rawDt === 'number' ? frame.rawDt : dt;
    const b = this.banners;
    if (b.life > 0) {
      b.t += rdt;
      if (b.t >= b.life) { b.life = 0; b.rank = -1; toggle(this.bannerEl, 'hud-on', false); }
    }
    const c = this.combo;
    if (c.life > 0) { c.t += rdt; if (c.t >= c.life) { c.life = 0; toggle(this.comboEl, 'hud-on', false); } }
  }

  end() {
    if (this.ui && this.ui.cutin) this.ui.cutin.hide();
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
    b.rank = rank; b.t = 0;
    b.life = (opts.ticks || HUD.banner.ticks) * TICK;
    setText(this.bannerText, text);
    setText(this.bannerSub, opts.sub || '');
    toggle(this.bannerSub, 'hud-hidden', !opts.sub);
    setStyle(this.bannerEl, 'color', opts.color || '#FFFFFF');
    this.bannerEl.className = 'hud-banner hud-banner-' + (opts.rank || 'normal');
    void this.bannerEl.offsetWidth;            // 애니메이션을 처음부터
    this.bannerEl.classList.add('hud-on');
    this.bannerEl['__c_hud-on'] = true;
  }

  // ── 안쪽: 만들기 ──

  _build(match) {
    const host = this.ctx.dom && this.ctx.dom.hud;
    if (!host || typeof document === 'undefined') return;
    if (this.root) this.root.remove();
    const R = el('div', 'hud-root', host);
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
    const sta = el('div', 'hud-card-sta', info);
    this.cardSta = el('div', 'hud-card-sta-fill', sta);

    // 버튼 안내
    const hints = el('div', 'hud-hints', R);
    this.hintsEl = hints;
    this.hintRows = {};
    for (const k of ['s', 'c', 'b', 'a']) {
      const row = el('div', 'hud-hint hud-hint-' + k, hints);
      this.hintRows[k] = { row, key: el('span', 'hud-key', row), label: el('span', 'hud-label', row) };
    }
    const extra = el('div', 'hud-hint-extra', hints);
    for (const k of ['sw', 'ult']) {
      const row = el('div', 'hud-hint hud-hint-small hud-hint-' + k, extra);
      this.hintRows[k] = { row, key: el('span', 'hud-key', row), label: el('span', 'hud-label', row, t(k === 'sw' ? 'hud.switch' : 'hud.ult')) };
    }

    // 레이더
    this.radar = el('canvas', 'hud-radar', R);
    this.radar.width = HUD.radar.width * 2;
    this.radar.height = HUD.radar.height * 2;

    // 알림 띠 · 연타
    this.bannerEl = el('div', 'hud-banner', R);
    this.bannerText = el('div', 'hud-banner-text', this.bannerEl);
    this.bannerSub = el('div', 'hud-banner-sub', this.bannerEl);
    this.comboEl = el('div', 'hud-combo', R);

    // 타이밍 고리 · 격돌 막대 · 화면 밖 공 · 충전 막대
    this.promptEl = el('div', 'hud-prompt', R);
    el('div', 'hud-prompt-target', this.promptEl);
    this.promptRing = el('div', 'hud-prompt-ring', this.promptEl);
    el('span', 'hud-prompt-key', this.promptEl, 'S');
    this.clashEl = el('div', 'hud-clash', R);
    this.clashFill = el('div', 'hud-clash-fill', this.clashEl);
    el('div', 'hud-clash-mid', this.clashEl);
    this.clashLabel = el('div', 'hud-clash-label', this.clashEl, t('hud.mash'));
    this.arrowEl = el('div', 'hud-arrow', R);
    this.chargeEl = el('div', 'hud-charge', R);
    this.chargeZone = el('div', 'hud-charge-zone', this.chargeEl);
    this.chargeFill = el('div', 'hud-charge-fill', this.chargeEl);

    // 큰 판 (소개 · 하프타임)
    this.boardEl = el('div', 'hud-board', R);
    this.boardTitle = el('div', 'hud-board-title', this.boardEl);
    this.boardLine = el('div', 'hud-board-line', this.boardEl);

    for (const e of [this.promptEl, this.clashEl, this.arrowEl, this.chargeEl, this.boardEl]) toggle(e, 'hud-hidden', true);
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

  _portrait(heroId, team, size) {
    const key = heroId + '|' + (team ? team.colors.primary : '') + '|' + size;
    let c = this.portraitCache.get(key);
    if (!c) {
      c = el('canvas', 'hud-face');
      c.width = size; c.height = size;
      const look = heroLook(this.ctx.data, heroId, team);
      drawPortrait(c, look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' }, look.team, look.elementColor);
      this.portraitCache.set(key, c);
    }
    return c;
  }

  _teamLook(match, ti) {
    const m = match && match.teams && match.teams[ti];
    return m ? { colors: m.colors } : this.teamsLook[ti];
  }

  _teamColor(match, ti) {
    const tm = match && match.teams && match.teams[ti];
    return tm ? tm.colors.primary : '#FFFFFF';
  }

  _fillTeams(match) {
    if (!this.root || !match) return;
    for (let ti = 0; ti < 2; ti++) {
      const panel = this.panels[ti];
      panel.textContent = '';
      this.minis[ti] = [];
      const look = this._teamLook(match, ti);
      for (const p of match.players) {
        if (p.team !== ti) continue;
        const box = el('div', 'hud-mini', panel);
        const face = this._portrait(p.heroId, look, 80).cloneNode(false);
        const src = this._portrait(p.heroId, look, 80);
        face.getContext('2d').drawImage(src, 0, 0);
        box.appendChild(face);
        const kis = el('div', 'hud-mini-ki', box);
        const dots = [0, 1, 2].map(() => el('i', 'hud-dot', kis));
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
        for (let k = 0; k < 3; k++) toggle(mini.dots[k], 'hud-on', p.ki >= k + 1);
      }
    }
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
      const src = this._portrait(p.heroId, this._teamLook(m, p.team), 192);
      const c = src.cloneNode(false);
      c.getContext('2d').drawImage(src, 0, 0);
      this.cardFace.appendChild(c);
      let name = p.heroId;
      try { name = this.ctx.data.getHero(p.heroId).name; } catch { name = p.heroId; }
      setText(this.cardName, name);
      // 긴 이름(마르쿠스 아우렐리우스 · 알렉산드로스 대왕)은 칸(200)을 넘어 잘리므로 글자 크기를 한 단계씩 줄인다
      setStyle(this.cardName, 'fontSize', `calc(${nameFontU(name)} * var(--u))`);
      setText(this.cardRole, t('role.' + p.role));
      toggle(this.cardCap, 'hud-hidden', !p.isCaptain);
      setStyle(this.cardEl, 'borderColor', this._teamColor(m, p.team));
    }
    for (let k = 0; k < 3; k++) {
      const f = clamp(p.ki - k, 0, 1);
      setStyle(this.cardSegs[k], 'transform', `scaleX(${f.toFixed(3)})`);
      toggle(this.cardSegs[k], 'hud-full', f >= 1);
    }
    setStyle(this.cardSta, 'transform', `scaleX(${clamp((p.stamina ?? 100) / 100, 0, 1).toFixed(3)})`);
    toggle(this.cardSta, 'hud-tired', !!p.exhausted);
  }

  _hints(m) {
    let team = null;
    for (const tm of m.teams) if (tm.human >= 0 && tm.hint) { team = tm; break; }
    const device = this.ctx.input && this.ctx.input.lastDevice;
    const show = !!team && device !== 'touch' && (m.phase === 'play' || m.phase === 'kickoff');
    toggle(this.hintsEl, 'hud-hidden', !show);
    if (!show) return;
    const keys = KEY_LABEL[device === 'pad' ? 'pad' : 'kb'];
    const h = team.hint;
    for (const k of ['a', 'b', 'c', 's']) {
      const r = this.hintRows[k];
      const act = h[k] || 'none';
      setText(r.key, keys[k]);
      setText(r.label, act === 'none' ? '' : t('hint.' + act));
      toggle(r.row, 'hud-off', act === 'none');
      toggle(r.row, 'hud-mash', act === 'mash');
    }
    setText(this.hintRows.sw.key, keys.sw);
    setText(this.hintRows.ult.key, keys.ult);
    toggle(this.hintRows.sw.row, 'hud-off', !h.sw);
    toggle(this.hintRows.ult.row, 'hud-off', !h.ult);
    toggle(this.hintRows.ult.row, 'hud-ready', !!h.ult);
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
    toggle(this.promptEl, 'hud-now', k <= 0.12);
  }

  _clash(m) {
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

  _charge(m, alpha) {
    let p = null;
    for (const tm of m.teams) if (tm.human >= 0 && tm.ctrl >= 0) { p = m.players[tm.ctrl]; break; }
    const on = !!(p && p.state === 'charge' && p.act && p.act.max > 0);
    const s = on ? this._toScreen(p.px + (p.x - p.px) * alpha, HUD.chargeBar.offsetY, p.pz + (p.z - p.pz) * alpha) : null;
    toggle(this.chargeEl, 'hud-hidden', !s || !s.on);
    if (!s || !s.on) return;
    const a = p.act;
    const u = clamp(p.stateTick / a.max, 0, 1);
    setStyle(this.chargeEl, 'transform', `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`);
    setStyle(this.chargeFill, 'transform', `scaleX(${u.toFixed(3)})`);
    const z0 = typeof a.perfectFrom === 'number' ? clamp(a.perfectFrom / a.max, 0, 1) : 0;
    const z1 = typeof a.perfectTo === 'number' ? clamp(a.perfectTo / a.max, 0, 1) : 0;
    setStyle(this.chargeZone, 'left', `${(z0 * 100).toFixed(1)}%`);
    setStyle(this.chargeZone, 'width', `${((z1 - z0) * 100).toFixed(1)}%`);
    toggle(this.chargeFill, 'hud-perfect', u >= z0 && u <= z1 && z1 > z0);
  }

  _board(m) {
    const kind = m.phase === 'intro' ? 'intro' : m.phase === 'halftime' ? 'half' : '';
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
      g.arc(sx(p.x), sz(p.z), p.ctrl >= 0 ? 7 : 5, 0, Math.PI * 2);
      g.fill();
      if (p.ctrl >= 0) { g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.stroke(); }
    }
    if (m.ball && !m.ball.hidden) {
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.arc(sx(m.ball.x), sz(m.ball.z), 4, 0, Math.PI * 2); g.fill();
    }
  }
}

// ── 컷인 (기본판: 이름 띠) ───────────────────────────────────────────────────
// 계약과 다름: 12.6절의 cutin.js(그림 컷인 · css/cutin.css)는 이번 과제의 파일이 아니다. 여기서는 기술 이름 · 영웅 이름 · 대사를
//   띠 하나로 보인다. 진행은 match.cine 에서 읽는다(프레임이 밀려도 맞다 — 20.8절).

export class CutinBand {
  constructor(ctx, ui) {
    this.ctx = ctx;
    this.ui = ui;
    this.root = null;
    this.on = false;
    this.ult = false;
    this.len = 0;
  }

  _ensure() {
    if (this.root || !this.ctx.dom || !this.ctx.dom.cutin || typeof document === 'undefined') return this.root;
    const R = el('div', 'hud-cutin hud-hidden', this.ctx.dom.cutin);
    this.root = R;
    this.band = el('div', 'hud-cutin-band', R);
    this.face = el('div', 'hud-cutin-face', this.band);
    const txt = el('div', 'hud-cutin-text', this.band);
    this.kind = el('div', 'hud-cutin-kind', txt);
    this.name = el('div', 'hud-cutin-name', txt);
    this.hero = el('div', 'hud-cutin-hero', txt);
    this.quote = el('div', 'hud-cutin-quote', txt);
    return R;
  }

  show(ev, match) {
    if (!this._ensure()) return;
    const data = this.ctx.data;
    let sp = null, hero = null;
    try { sp = data.getSpecial(ev.id); } catch { sp = null; }
    const p = match && match.players[ev.by];
    try { hero = data.getHero(p ? p.heroId : sp && sp.hero); } catch { hero = null; }
    const team = p ? match.teams[p.team] : null;
    let color = '#FFFFFF';
    if (sp) { try { color = (sp.fx && sp.fx.color) || data.elementInfo(sp.element).primary; } catch { color = '#FFFFFF'; } }
    this.ult = !!(ev.ultimate || (sp && sp.kind === 'ultimate'));
    this.len = ev.len || 0;
    const short = this.len > 0 && this.len <= BALANCE.special.cutin.short;
    setText(this.kind, t('cutin.kind.' + ((sp && sp.kind) || 'shot')));
    setText(this.name, cleanText(sp ? sp.name : ev.id));
    setText(this.hero, hero ? hero.name : '');
    setText(this.quote, short ? '' : cleanText(sp ? sp.quote : ''));
    this.face.textContent = '';
    if (!short && p) {
      const hud = this.ui && this.ui.hud;
      const src = hud && hud._portrait ? hud._portrait(p.heroId, team ? { colors: team.colors } : null, 192) : null;
      if (src) { const c = src.cloneNode(false); c.getContext('2d').drawImage(src, 0, 0); this.face.appendChild(c); }
    }
    toggle(this.face, 'hud-hidden', short);
    this.band.style.setProperty('--hud-cut', color);
    this.band.style.setProperty('--hud-team', team ? team.colors.primary : '#333333');
    this.root.className = 'hud-cutin' + (this.ult ? ' hud-cutin-ult' : '') + (p && p.team === 1 ? ' hud-cutin-r' : '') + ((ev.order || 1) > 1 ? ' hud-cutin-alt' : '');
    this.on = true;
    this._progress(0);
  }

  sync(match, alpha) {
    if (!this.on || !this.root) return;
    const c = match && match.cine;
    if (!c || c.kind !== 'cutin') { this.hide(); return; }
    this._progress(clamp((c.t - 1 + alpha) / Math.max(1, c.len), 0, 1));
  }

  _progress(u) {
    const inK = clamp(u / 0.14, 0, 1), outK = clamp((u - 0.86) / 0.14, 0, 1);
    const x = (1 - inK) * 110 - outK * 110;
    setStyle(this.band, 'transform', `translateX(${x.toFixed(1)}%) skewY(-3deg)`);
    setStyle(this.root, 'opacity', (1 - outK).toFixed(3));
  }

  hide() {
    this.on = false;
    if (this.root) this.root.className = 'hud-cutin hud-hidden';
  }

  dispose() { if (this.root) this.root.remove(); this.root = null; this.on = false; }
}
