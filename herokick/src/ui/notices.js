// src/ui/notices.js — 경기 중 알림의 그림 (FEEL_SPEC F-16 · F-17 · F-18 · F-19 · F-30 · F-37). 담당 ui-hud.
//
// 규칙(티어 · 빈도 상한 · 칭찬 고르기 · 해설 고르기 · 찬스)은 순수 모듈 src/ui/tiers.js 에 있고, 여기는 그것을 그린다:
//   T1 · T2  → hud.banner (가운데 띠, 기존 그대로)          T3 → 칭찬 팝업 (사람 팀 왼쪽 · 상대 오른쪽 A 만, 연타는 hud._combo)
//   결과     → 수비 필살기 · 특수 세이브의 결과: 점수판 바로 아래에 필살기 이름 + 큰 글자 (PLAY3 2.8, .nt-sp)
//   T4       → 점수판 아래 작은 알림 줄 (아이콘 + 글)       연계 → 레이더 위 '패스 ×n' 칩 (늘 때 음이 한 단씩)
//   해설     → 화면 아래 자막 띠 (설정 '해설 자막') + audio.comment(목소리 자리)
//   긴장     → 시계 주황(60초) · 맥박(30초), 골든골 배지 · 가장자리 어둡게, 찬스 · 1대1 → audio.tension
//   정지 중 누름 → 버튼 안내의 단추가 4프레임 반짝 (p.buf 가 오른 프레임, F-37)
//   수련     → 슛 타이밍 안내 (빨랐다 / 늦었다 / 퍼펙트 n/10, F-30)
// Hud.load 가 동적 import 로 부른다 — 타이틀까지의 길에는 없다. 모양은 css/notices.css (머리말 nt-).
// 프레임마다 부르는 sync · update 는 아무것도 만들지 않는다(사건 때만 객체가 생긴다).

import { BALANCE_HUD } from '../data/balance_hud.js';
import { COMMENTARY } from '../data/commentary.js';
import { t, keyDevice, KEY_NAMES, addText } from './text.js';
import { NOTICE_TEXT } from '../data/text_notices.js';
import { noticeTier, commentaryPick, CommentaryGate, chanceLevel, newNoticeState, humanTeamOf } from './tiers.js';
import { RESULT_NOTICE } from './cuelook.js';

addText(NOTICE_TEXT);

const F = BALANCE_HUD;
const PR = F.praise || {};
const CM = F.commentary || {};
const TS = F.tension || {};
const CSS_HREF = 'css/notices.css';
const BUF_KEYS = ['a', 'b', 'c', 's', 'ult'];
const SIZE = PR.size || { small: 0.85, normal: 1, big: 1.2 };
const HEIGHT = PR.height || { B: 0.064, A: 0.078, S: 0.11 };
const CHAIN_NOTES = PR.chainNotes || [1, 1.26, 1.5, 2];
const ICON = { steal: '奪', hazard: '!', ki: '氣', tip: '力' };
const RANK = { 1: 'big', 2: 'normal' };

// 칭찬 팝업의 움직임 (들어감 .1 · 머묾 .5 · 나감 .2 — 0.8초 기준). 경기 틱으로 JS 가 고른다(CSS 애니메이션은 쓰지 않는다:
// 시험 도구의 step 과 정지 중에도 같은 모습). 문자열은 미리 만든 표에서 — 프레임마다 만들지 않는다.
const POP_STEPS = 24;
function popFrame(k, sign) {
  let sc, op, dy;
  if (k < 0.12) { const u = k / 0.12; sc = 1.6 - 0.66 * u; op = u; dy = 0; }
  else if (k < 0.24) { const u = (k - 0.12) / 0.12; sc = 0.94 + 0.06 * Math.sin(u * Math.PI * 0.5); op = 1; dy = 0; }
  else if (k < 0.75) { sc = 1; op = 1; dy = 0; }
  else { const u = (k - 0.75) / 0.25; sc = 1 - 0.02 * u; op = 1 - u; dy = -12 * u; }
  const rot = sign * (k < 0.12 ? 4 - 2 * (k / 0.12) : 2);
  return [`translate(-50%, ${(-50 + dy).toFixed(1)}%) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`, op.toFixed(2)];
}
const POP_TABLE = [-1, 1].map((sign) => Array.from({ length: POP_STEPS + 1 }, (_, i) => popFrame(i / POP_STEPS, sign)));   // 첫 차지 안내 (F-04 · F-30): 세션에 한 번

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function setText(e, v) { const s = String(v); if (e.__t !== s) { e.__t = s; e.textContent = s; } }
function toggle(e, cls, on) { const k = '__c_' + cls; if (e[k] !== on) { e[k] = on; e.classList.toggle(cls, on); } }
function setVar(e, name, v) { const k = '__v_' + name; if (e[k] !== v) { e[k] = v; e.style.setProperty(name, v); } }
/** 애니메이션을 처음부터 다시 */
function restart(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); e['__c_' + cls] = true; }

export class Notices {
  constructor(hud) {
    this.hud = hud;
    this.ctx = hud.ctx;
    this.root = null;
    this.st = null;
    this.gate = new CommentaryGate();
    this.pending = [null, null, null, null, null];       // 자리별 대기 (0 가운데 · 1 왼쪽 · 2 오른쪽 · 3 알림 줄)
    this.life = [0, 0, 0, 0, 0, 0];                // 사라질 match.tick (… 4 해설 띠 · 5 필살기 결과). 0 = 없음
    this.bufPrev = new Int32Array(BUF_KEYS.length);
    this.flash = new Int8Array(BUF_KEYS.length);
    this.chance = { level: 0, cool: -1e9, said: 0 };
    this.lateSaid = 0;
    this.chainShown = 0;
    this.lineSeed = 0;
    this.lineCount = Object.create(null);
    this.practice = { shots: 0, perfect: 0 };
  }

  // ── 생명 주기 ──

  build(R, match) {
    if (typeof document === 'undefined' || !R) return;
    if (!document.getElementById('nt-style')) {
      const st = document.createElement('link');
      st.id = 'nt-style';
      st.rel = 'stylesheet';
      st.href = CSS_HREF;
      document.head.appendChild(st);
    }
    this.root = R;
    this.vig = el('div', 'nt-vig', R);
    this.pops = [null, this._pop(R, 'nt-left'), this._pop(R, 'nt-right')];
    const al = el('div', 'nt-alert', R);
    this.alert = { box: al, icon: el('i', 'nt-alert-i', al), text: el('span', 'nt-alert-t', al) };
    const sp = el('div', 'nt-sp', R);
    this.sp = { box: sp, name: el('div', 'nt-sp-n', sp), text: el('div', 'nt-sp-t', sp) };
    this.chainEl = el('div', 'nt-chain', R);
    this.goldEl = el('div', 'nt-golden', R, t('banner.golden'));
    const cm = el('div', 'nt-comm', R);
    this.comm = { box: cm, text: el('span', 'nt-comm-t', cm) };
    this.begin(match);
  }

  _pop(R, side) {
    const box = el('div', 'hud-popup nt-pop ' + side, R);
    const text = el('div', 'nt-pop-t', box);
    const sub = el('div', 'nt-pop-s', box);
    box.style.display = 'none';
    return { box, text, sub };
  }

  begin(match) {
    this.st = newNoticeState(humanTeamOf(match));
    this.gate.reset();
    this.pending.fill(null);
    this.life.fill(0);
    this.bufPrev.fill(0);
    this.flash.fill(0);
    this.chance.level = 0; this.chance.cool = -1e9; this.chance.said = 0;
    this.lateSaid = 0;
    this.chainShown = 0;
    this.lineSeed = (match && match.cfg && match.cfg.seed) >>> 0;
    this.lineCount = Object.create(null);
    this.practice.shots = 0; this.practice.perfect = 0;
    if (this.root) this._hideAll();
  }

  resync() {
    if (!this.root) return;
    this.pending.fill(null);
    this.life.fill(0);
    this._hideAll();
  }

  _hideAll() {
    for (let i = 1; i <= 2; i++) this.pops[i].box.style.display = 'none';
    toggle(this.alert.box, 'nt-on', false);
    toggle(this.comm.box, 'nt-on', false);
    toggle(this.sp.box, 'nt-on', false);
    toggle(this.chainEl, 'nt-on', false);
  }

  end() {
    this._stash();
    if (this.ctx.audio && typeof this.ctx.audio.tension === 'function') this.ctx.audio.tension(0);
    this.root = null;
  }

  /** 결과 화면(F-38)이 읽을 아케이드 기록 — ctx.arcade */
  _stash() {
    const st = this.st;
    if (!st) return;
    const h = st.humanTeam >= 0 ? st.humanTeam : 0;
    const s = st.stats[h];
    this.ctx.arcade = { team: h, human: st.humanTeam >= 0, speed: s.speed, perfect: s.perfect, superSaves: s.superSaves, chain: s.chain, goals: s.goals };
  }

  // ── 사건 ──

  /** 사건 하나. 알림 · 해설 · 수련 안내를 고른다 */
  onEvent(ev, match) {
    if (!this.st) return;
    const n = noticeTier(ev, match, this.st);
    if (ev.type === 'goal') this._yieldGoal(ev);        // 골의 글자를 걸기 앞: 플레이의 글자는 모두 물러난다
    if (n) this._queue(n, match);
    const c = commentaryPick(ev, match, this.st);
    if (c) { const go = this.gate.offer(c, match.tick | 0); if (go) this._say(go, match); }
    switch (ev.type) {
      case 'passDone': this._chain(match); break;
      case 'goal': this._chainOff(); break;
      case 'possession': case 'kickoff': if (this.st.chain.n < (PR.chainShow ?? 3)) this._chainOff(); break;
      case 'shotCharged': if (ev.stage === 'start') this._chargeTip(ev, match); break;
      case 'shotThrough': this._yieldAt(ev); break;
      case 'shot': this._practiceShot(ev, match); break;
      case 'matchEnd': this._stash(); break;
      default: break;
    }
  }

  _queue(n, match) {
    if (n.side === 'result') { this._result(n, match); return; }
    const slot = n.tier <= 2 ? 0 : n.tier === 4 ? 3 : n.side === 'theirs' ? 2 : n.side === 'hit' ? -1 : 1;
    if (slot < 0) { this.hud._combo(n.vars ? n.vars.n : 3); return; }        // 연타는 맞은 쪽 옆 (기존 그림)
    if (n.icon === 'steal' && n.delay > 12) return;      // 늦은 '공을 뺏었다!' 는 내지 않는다 (큰 글자 뒤에서 기다리는 사이 공이 다시 넘어가면 거꾸로 읽힌다)
    if (n.delay > 0) { n.dueAt = (match.tick | 0) + n.delay; this.pending[slot] = n; return; }
    this._show(slot, n, match);
  }

  _show(slot, n, match) {
    if (slot === 0) return this._center(n, match);
    if (slot === 3) return this._alertShow(t(n.key, n.vars), n.icon, n.color, n.ticks);
    this._popup(slot, n, match);
  }

  _center(n, match) {
    let sub = '';
    if (n.key === 'banner.goal' || n.key === 'banner.ownGoal') {
      const p = match.players[n.scorer];
      let name = '';
      if (p) { try { name = this.ctx.data.getHero(this.ctx.data.whoOf(match, p)).name; } catch { name = ''; } }
      sub = name ? t(n.own ? 'banner.ownScorer' : 'banner.scorer', { name }) : '';
      const extra = n.hatTrick ? t('banner.hatTrick') : n.chain ? t('banner.chainGoal', { n: n.chain }) : this.goalExtra || '';
      if (extra) sub = sub ? sub + '  ' + extra : extra;
      const tm = match.teams[n.team];
      this.hud.banner(t(n.key), { rank: 'goal', color: tm ? tm.colors.primary : '#FFFFFF', ticks: n.ticks, sub });
      return;
    }
    let vars = n.vars;
    if (n.prompt) vars = { key: (KEY_NAMES[keyDevice(this.ctx)] || KEY_NAMES.kb).S };
    const won = n.winner >= 0 ? match.teams[n.winner] : null;
    this.hud.banner(t(n.key, vars), { rank: n.tier === 1 ? 'big' : (n.key.startsWith('banner.golden') ? 'big' : RANK[n.tier]), color: n.color, ticks: n.ticks, sub: won ? t('result.teamWin', { team: won.name }) : '' });
  }

  /** 수비 필살기 · 특수 세이브의 결과 (PLAY3 2.8): 필살기 이름 한 줄 + 결과 글자. 성공은 밝게, 실패는 잿빛, 상대에게 당한 것은 붉게, 30초 안에 되풀이되면 작게 */
  _result(n, match) {
    if (!this.root) return;
    const S = this.sp;
    let name = '', color = '#FFFFFF', big = false;
    try { const sp = this.ctx.data.getSpecial(n.special); name = sp.name.replace(' · ', ', '); big = sp.kind === 'save'; color = (sp.fx && sp.fx.color) || color; } catch { name = ''; }
    setText(S.name, n.foe && name ? t('banner.sp.foeName', { name }) : name);
    setText(S.text, t(n.key));
    setVar(S.box, '--nt-c', color);
    S.box.className = 'nt-sp' + (n.good ? '' : n.foe ? ' nt-foe' : ' nt-fail') + (big ? ' nt-big' : '') + (n.small ? ' nt-small' : '') + (match && match.phase === 'goal' ? ' nt-under' : '');      // 필살 슛과 붙은 세이브는 경기에서 가장 큰 순간이라 글자도 크다
    S.box['__c_nt-on'] = false;
    void S.box.offsetWidth;                                            // 움직임을 처음부터
    toggle(S.box, 'nt-on', true);
    // 물러나는 컷인 띠가 글자를 덮는 동안은 보인 것으로 치지 않는다 (얼림은 띠가 남은 틱에 맞는다)
    const len = n.ticks || 48;
    this.life[5] = this._now() + Math.max(len, this._bandLeft() + RESULT_NOTICE.clear);
    toggle(this.root, 'nt-has-sp', true);
  }

  /** 골이 났다: '골!!' 은 공이 그물에 닿을 때 뜬다 (match.goal.bannerDelay). 그 앞에 플레이에서 남은 글자는 모두 거둔다 — 칭찬 팝업 · 수비 결과 · 연타 · 알림 줄 · 앞의 큰 글자.
   *  넣은 팀에 떠 있던 칭찬('퍼펙트!')은 '골!!' 의 아래 줄로 옮겨 적는다 (글자 하나로 합친다) */
  _yieldGoal(ev) {
    const now = this._now(), H = this.hud, lost = this.st && 1 - ev.team === this.st.mine ? 1 : 2, won = 3 - lost;
    this.goalExtra = this.life[won] > now && !ev.own && this.pops[won] ? this.pops[won].text.textContent || '' : '';
    this.pending.fill(null);
    this._fadePop(1); this._fadePop(2);
    if (this.life[3] > now + 12) this.life[3] = now + 12;
    if (H.banners && H.banners.life > 0) H.banners.life = Math.min(H.banners.life, H.banners.t + 0.2);
    if (H.combo && H.combo.life > 0) H.combo.life = Math.min(H.combo.life, H.combo.t + 0.2);
    if (!this.sp || !(this.life[5] > 0)) return;
    this.sp.box.classList.add('nt-under');
    this.life[5] = Math.min(this.life[5], now + 20);
  }

  /** 떠 있는 칭찬 팝업을 지금부터 12틱에 걸쳐 거둔다 (popFrame 의 흐려지는 구간, 마지막 4분의 1만 남긴다) */
  _fadePop(slot) {
    const now = this._now(), P = this.pops[slot];
    if (P && this.life[slot] > now + 12) { P.len = 48; P.t0 = now - 36; this.life[slot] = now + 12; }
  }

  /** 슛이 몸을 뚫은 자리의 글자('뚫었다!')를 앞서 뜬 '퍼펙트!' 가 덮고 있으면 팝업이 비켜 준다 */
  _yieldAt(ev) {
    const s = this.hud._toScreen ? this.hud._toScreen(ev.x, ev.y, ev.z) : null;
    if (!s || !s.on) return;
    for (let i = 1; i <= 2; i++) {
      if (!(this.life[i] > 0)) continue;
      const r = this.pops[i].box.getBoundingClientRect(), m = r.height * 1.1;
      if (s.x > r.left - m && s.x < r.right + m && s.y > r.top - m && s.y < r.bottom + m) this._fadePop(i);
    }
  }

  _popup(slot, n, match) {
    // 가로 자리: 그 선수의 화면 x 를 한쪽 띠(왼쪽 6–30% · 오른쪽 70–94%) 안으로
    let fx = slot === 1 ? 0.12 : 0.88;
    const p = Number.isInteger(n.at) && n.at >= 0 && match.players ? match.players[n.at] : null;
    const s = p && this.hud._toScreen ? this.hud._toScreen(p.x, 1.6, p.z) : null;
    const W = (this.ctx.dom && this.ctx.dom.hud && this.ctx.dom.hud.clientWidth) || 1280;
    if (s && s.on) fx = slot === 1 ? Math.min(0.3, Math.max(0.06, s.x / W - 0.08)) : Math.min(0.94, Math.max(0.7, s.x / W + 0.08));
    const best = slot === 1 && !!n.best && n.kmh > 0 && this.st.bestKmh >= (PR.bestFrom ?? 60);
    const sub = n.kmh > 0 ? t('banner.speed', { v: n.kmh }) + (best ? '  ' + t('banner.best') : '') : '';
    // hud.popup 을 거친다 (feelprobe 가 그 함수를 감싸 기록한다)
    this.hud.popup(t(n.key, n.vars), { side: slot === 2 ? 'theirs' : 'mine', cls: n.cls, sub, best, color: n.color, ticks: n.ticks, x: fx, who: s && s.on ? s : null });
    // 짧은 스팅어 (F-17 · F-32): 내 편의 A 칭찬에만
    const au = this.ctx.audio;
    if (au && slot === 1 && n.cls !== 'B' && typeof au.stinger === 'function') {
      const kind = n.pk === 'perfect' ? 'perfect' : n.pk === 'superSave' || n.pk === 'clashSave' ? 'save' : n.pk === 'post' ? 'post' : null;
      if (kind) au.stinger(kind, 0.7);
    }
  }

  /** 칭찬 팝업 한 개 (hud.popup 이 부른다). opts = { side 'mine'|'theirs', cls, sub, best, color, ticks, x 0…1, who {x, y} 그 선수의 화면 자리 } */
  popup(text, opts = {}) {
    if (!this.root || !text) return;
    const slot = opts.side === 'theirs' ? 2 : 1;
    const P = this.pops[slot];
    const H = (this.ctx.dom && this.ctx.dom.hud && this.ctx.dom.hud.clientHeight) || 720;
    const mul = SIZE[(this.ctx.settings || {}).popupSize] ?? 1;
    setVar(P.box, '--nt-fs', Math.max(14, Math.round((H * (HEIGHT[opts.cls || 'A'] ?? HEIGHT.A) * mul) / 1.12)) + 'px');
    setVar(P.box, '--nt-life', ((opts.ticks || 48) / 60).toFixed(2) + 's');
    const x = typeof opts.x === 'number' ? opts.x : slot === 2 ? 0.88 : 0.14;
    setText(P.text, text);
    setText(P.sub, opts.sub || '');
    P.sub.style.display = opts.sub ? '' : 'none';
    toggle(P.box, 'nt-best', !!opts.best);
    toggle(P.box, 'nt-a', opts.cls !== 'B');
    if (opts.color) P.box.style.setProperty('--nt-c', opts.color); else P.box.style.removeProperty('--nt-c');
    P.box.style.display = '';
    setVar(P.box, '--nt-x', (this._clearX(P.box, slot, x, H) * 100).toFixed(1) + '%');
    if (this._clearY(P.box, opts.who, H)) setVar(P.box, '--nt-x', (this._clearX(P.box, slot, x, H) * 100).toFixed(1) + '%');
    P.t0 = this._now(); P.len = opts.ticks || 48; P.step = -1;
    this._animPop(P, slot, P.t0);
    this.life[slot] = P.t0 + P.len;
  }

  /** 팝업의 가운데 x(0…1): 화면 밖으로 나가지 않고, 터치면 엄지의 스틱(내 편)과 단추(상대 편)를 비켜선다 */
  _clearX(box, slot, x, H) {
    const W = (this.ctx.dom && this.ctx.dom.hud && this.ctx.dom.hud.clientWidth) || 1280;
    const hw = box.offsetWidth / 2 + 14, r = box.getBoundingClientRect(), hh = box.offsetHeight / 2 + 8;
    let lo = hw + 6, hi = W - hw - 6;
    const touch = this.hud.ui && this.hud.ui.touch, I = touch && touch.info ? touch.info() : null;
    if (I && I.visible && H > 0) {
      const y = r.top + r.height / 2, hit = (o, rr) => Math.abs(o.y - y) < hh + rr;
      const k = I.stick.r * 1.45;                                       // 손잡이가 밖으로 나가는 만큼 더
      if (slot !== 2 && I.stick.r > 0 && hit(I.stick, k)) lo = Math.max(lo, I.stick.x + k + hw);
      if (slot === 2) for (const b of Object.values(I.buttons)) if (b.r > 0 && hit(b, b.r)) hi = Math.min(hi, b.x - b.r - hw);
    }
    return Math.min(Math.max(x * W, lo), Math.max(hi, lo)) / W;
  }

  /** 팝업의 세로 자리: 그 선수를 덮게 되면 머리 위 게이지보다 높이 올린다. 찬 순간의 몸짓과 공, 곁에 뜨는 글자('뻥!' · '뚫었다!')가 가려지지 않게.
   *  카메라가 공을 따라가면 찬 선수는 화면 높이의 0.2 남짓 밀려 오므로, 지금 겹치지 않아도 그만큼 가까우면 올린다.
   *  그 선수가 화면 위쪽에 있어 게이지 위에 자리가 없으면 발밑 아래로 내린다 (true: 내렸으니 스틱 · 단추를 다시 비켜선다) */
  _clearY(box, who, H) {
    box.style.top = '';
    if (!who || !(H > 0)) return false;
    const hh = box.offsetHeight / 2, cx = box.offsetLeft, cy = box.offsetTop;
    if (Math.abs(who.x - cx) > box.offsetWidth / 2 + H * 0.34 || Math.abs(who.y - cy) > hh + H * 0.22) return false;
    const up = who.y - H * 0.16 - hh, low = up < H * 0.16 + hh - 4;
    box.style.top = Math.round(low ? who.y + H * 0.2 + hh : up) + 'px';
    return low;
  }

  _alertShow(text, icon, color, ticks) {
    const A = this.alert;
    setText(A.icon, ICON[icon] || '!');
    setText(A.text, text);
    if (color) A.box.style.setProperty('--nt-c', color); else A.box.style.removeProperty('--nt-c');
    restart(A.box, 'nt-on');
    this.life[3] = this._now() + (ticks || 48);
  }

  // ── 연계 칩 (F-17) ──

  _chain(match) {
    const ch = this.st.chain;
    const tm = ch.team;
    if (tm < 0 || tm !== this.st.mine || ch.n < (PR.chainShow ?? 3)) return;
    if (ch.n === this.chainShown) return;
    this.chainShown = ch.n;
    setText(this.chainEl, t('banner.chain', { n: ch.n }));
    restart(this.chainEl, 'nt-on');
    toggle(this.chainEl, 'nt-hot', ch.n >= (PR.chainGoal ?? 5));
    const bump = PR.chainBump || [3, 5, 8];
    const step = Math.min(CHAIN_NOTES.length - 1, Math.max(0, ch.n - (PR.chainShow ?? 3)));
    const au = this.ctx.audio;
    if (au && typeof au.play === 'function') au.play('ui_move', { ui: true, pitch: CHAIN_NOTES[step], gain: bump.includes(ch.n) ? 1.3 : 0.9 });
  }

  _chainOff() {
    this.chainShown = 0;
    if (this.chainEl) toggle(this.chainEl, 'nt-on', false);
  }

  // ── 해설 (F-18) ──

  _say(c, match) {
    const def = COMMENTARY[c.key];
    if (!def) return;
    const k = (this.lineCount[c.key] = (this.lineCount[c.key] || 0) + 1);
    let line = def.lines[(this.lineSeed + k) % def.lines.length];
    if (c.vars && c.vars.heroId) {
      let name = c.vars.heroId;
      try { name = this.ctx.data.getHero(c.vars.heroId).name; } catch { /* id 그대로 */ }
      line = line.replace('{hero}', name);
    }
    this.lastLine = { key: c.key, line, tick: match ? match.tick | 0 : 0 };
    const au = this.ctx.audio;
    if (au && typeof au.comment === 'function') au.comment(c.key, line, { style: def.style });
    if (!this.root || (this.ctx.settings || {}).commentary !== true) return;
    setText(this.comm.text, line);
    restart(this.comm.box, 'nt-on');
    this.life[4] = this._now() + (CM.lineTicks ?? 150);
  }

  // ── 수련 안내 (F-30) ──

  _human(id, match) {
    const p = match.players && match.players[id];
    return !!p && p.ctrl >= 0;
  }

  _chargeTip(ev, match) {
    if (!this._human(ev.by, match)) return;
    if (!(match.cfg && match.cfg.mode === 'practice') || this.practice.shots > 0) return;      // 경기의 첫 게이지 안내는 hudhelp.js 가 한다
    this._alertShow(t('practice.tip'), 'tip', '#F3D27A', 120);
  }

  _practiceShot(ev, match) {
    if (!(match.cfg && match.cfg.mode === 'practice') || !this._human(ev.by, match)) return;
    if (!(typeof ev.t === 'number') || !(ev.pf > 0)) return;
    const P = this.practice;
    if (P.shots >= 10) { P.shots = 0; P.perfect = 0; }
    P.shots++;
    if (ev.perfect || ev.band === 'perfect') { P.perfect++; this.hud.popup(t('practice.perfect', { n: P.perfect }), { cls: 'A', ticks: 60, color: '#FFD86A' }); }
    else if (ev.t < ev.pf) this.hud.popup(t('practice.early'), { cls: 'B', ticks: 54, sub: t('practice.earlySub') });
    else if (ev.t > ev.pt) this.hud.popup(t('practice.late'), { cls: 'B', ticks: 54, sub: t('practice.lateSub') });
  }

  // ── 프레임마다 ──

  sync(match) {
    if (!this.root || !this.st || !match) return;
    const tick = match.tick | 0;
    for (let i = 0; i < 4; i++) {
      const n = this.pending[i];
      if (n && n.dueAt <= tick) { this.pending[i] = null; this._show(i, n, match); }
    }
    const due = this.gate.due(tick);
    if (due) this._say(due, match);
    this._expire(tick);
    for (let i = 1; i <= 2; i++) if (this.life[i] > 0) this._animPop(this.pops[i], i, tick);
    this._presses(match);
    this._tension(match, tick);
  }

  /** 팝업 한 장의 지금 모습 (경기 틱 → 표의 한 칸) */
  _animPop(P, slot, tick) {
    const k = Math.min(1, Math.max(0, (tick - P.t0) / Math.max(1, P.len)));
    const step = Math.round(k * POP_STEPS);
    if (step === P.step) return;
    P.step = step;
    const f = POP_TABLE[slot === 2 ? 1 : 0][step];
    P.box.style.transform = f[0];
    P.box.style.opacity = f[1];
  }

  /** 지금 경기 틱 (알림의 길이는 경기 틱으로 잰다 — 정지 중에도 흐르고, 일시정지에는 멈춘다) */
  _now() { const m = this.hud.match; return m ? m.tick | 0 : 0; }

  /** 컷인 띠가 화면에서 다 물러날 때까지 남은 틱 (없으면 0) */
  _bandLeft() {
    const c = this.hud.ui && this.hud.ui.cutin, r = c && c.impl && c.impl.run;
    return r && r.on ? Math.max(0, Math.ceil(r.len + r.tail - r.tt)) : 0;
  }

  update() {}

  _expire(tick) {
    const L = this.life;
    for (let i = 1; i <= 5; i++) {
      if (L[i] <= 0 || tick < L[i]) continue;
      L[i] = 0;
      if (i <= 2) this.pops[i].box.style.display = 'none';
      else if (i === 5) { toggle(this.sp.box, 'nt-on', false); toggle(this.root, 'nt-has-sp', false); }
      else if (i === 3) toggle(this.alert.box, 'nt-on', false);
      else toggle(this.comm.box, 'nt-on', false);
    }
  }

  /** F-37: 정지(히트스톱 · 컷인) 중 사람 선수의 선입력이 오른 프레임 → 그 단추 4프레임 반짝 */
  _presses(m) {
    const rows = this.hud.hintRows;
    if (!rows || !m.teams) return;
    const frozen = (m.time && m.time.hitStop > 0) || !!m.cine;
    const T = m.teams[this.st.humanTeam >= 0 ? this.st.humanTeam : 0];
    const p = T && T.human >= 0 && T.ctrl >= 0 ? m.players[T.ctrl] : null;
    const buf = p ? p.buf : null;
    const frames = PR.pressFlashFrames ?? 4;
    for (let i = 0; i < BUF_KEYS.length; i++) {
      const v = buf ? buf[BUF_KEYS[i]] | 0 : 0;
      if (v > this.bufPrev[i] && frozen) this.flash[i] = frames;
      this.bufPrev[i] = v;
      const r = rows[BUF_KEYS[i]];
      if (!r) continue;
      toggle(r.key, 'nt-press', this.flash[i] > 0);
      if (this.flash[i] > 0) this.flash[i]--;
    }
  }

  /** F-19: 찬스 · 1대1 · 막판 · 골든골 */
  _tension(m, tick) {
    const st = this.st;
    const golden = m.period === 3;
    const L = TS.late || {};
    let left = 99;
    if (m.clock && m.clock.limit > 0) left = (m.clock.limit - m.clock.ticks) / 60;
    const close = m.score ? Math.abs(m.score[0] - m.score[1]) <= (L.maxDiff ?? 1) : false;
    const lateOn = m.phase === 'play' && m.period === 2 && close;
    const clock = this.hud.clockEl;
    if (clock) {
      toggle(clock, 'nt-late', lateOn && left <= (L.orangeSec ?? 60) && left > 10);
      toggle(clock, 'nt-pulse', lateOn && left <= (L.pulseSec ?? 30) && left > 10);
    }
    if (lateOn && this.lateSaid < 1 && left <= (L.orangeSec ?? 60) && left > (L.pulseSec ?? 30)) { this.lateSaid = 1; this._offer('last60', tick); }
    if (lateOn && this.lateSaid < 2 && left <= (L.pulseSec ?? 30) && left > 10) { this.lateSaid = 2; this._offer('last30', tick); }
    toggle(this.goldEl, 'nt-on', golden && m.phase !== 'end');
    // 찬스: 사람 팀이 있으면 그 팀의 공격만, 관전이면 누구든
    let lv = m.phase === 'play' ? chanceLevel(m, st.humanTeam) : 0;
    const C = this.chance;
    if (lv > 0 && C.level === 0 && tick < C.cool) lv = 0;          // 풀린 뒤 8초 쉼
    if (lv !== C.level) {
      if (lv === 0) C.cool = tick + (TS.coolTicks ?? 480);
      else if (lv > C.said) { C.said = lv; this._offer(lv >= 2 ? 'oneOnOne' : 'chance', tick); }
      if (lv === 0) C.said = 0;
      C.level = lv;
      const au = this.ctx.audio;
      if (au && typeof au.tension === 'function') au.tension(lv);
    }
    const V = TS.vignette || {};
    const vig = golden ? (V.golden ?? 0.04) : C.level >= 2 ? (V.oneOnOne ?? 0.06) : 0;
    setVar(this.vig, '--nt-vig', String(vig));
    toggle(this.vig, 'nt-on', vig > 0);
  }

  _offer(key, tick) {
    const c = { key, prio: 30, interrupt: false, voiced: false, vars: null, at: 0 };
    const P = { chance: 30, oneOnOne: 60, last60: 60, last30: 60 };
    c.prio = P[key] || 30;
    const go = this.gate.offer(c, tick);
    if (go) this._say(go, this.hud.match);
  }
}
