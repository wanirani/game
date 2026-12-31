// src/ui/notices.js — 경기 중 알림의 그림 (FEEL_SPEC F-16 · F-17 · F-18 · F-19 · F-30 · F-37). 담당 ui-hud.
//# allFunctionsCalledOnLoad
//
// 규칙(티어 · 빈도 상한 · 칭찬 고르기 · 해설 고르기 · 찬스)은 순수 모듈 src/ui/tiers.js 에 있고, 여기는 그것을 그린다:
//   T1 · T2  → hud.banner (점수판 아래의 낱말)              T3 → 칭찬 판 (사람 팀은 왼쪽 끝 · 상대는 오른쪽 끝에 A 만, 연타는 hud._combo)
//   결과     → 수비 필살기 · 특수 세이브의 결과: 점수판 바로 아래에 필살기 이름 + 큰 글자 (PLAY3 2.8, .nt-sp)
//   T4       → 점수판 아래 한 줄 (왼쪽 세로 줄의 색이 뜻)   연계 → 레이더 위 '3 연속 패스' (늘 때 음이 한 단씩)
//   해설     → 화면 아래 자막 띠 (설정 '해설 자막') + audio.comment(목소리 자리)
//   공       → 공이 글자 자리를 지나는 동안 그 판이 비친다 (_clearBall): 어떤 알림도 공을 가리지 않는다
//   긴장     → 시계 금색(60초) · 맥박(30초), 골든골 배지 · 가장자리 어둡게, 찬스 · 1대1 → audio.tension
//   정지 중 누름 → 버튼 안내의 단추가 4프레임 반짝 (p.buf 가 오른 프레임, F-37)
//   수련     → 슛 타이밍 안내 (빨랐다 / 늦었다 / 퍼펙트 n/10, F-30)
// Hud.load 가 동적 import 로 부른다 — 타이틀까지의 길에는 없다. 모양은 css/notices.css (머리말 nt-).
// 프레임마다 부르는 sync · update 는 아무것도 만들지 않는다(사건 때만 객체가 생긴다).

import { BALANCE_HUD } from '../data/balance_hud.js';
import { COMMENTARY } from '../data/commentary.js';
import { t, keyDevice, KEY_NAMES, addText } from './text.js';
import { NOTICE_TEXT } from '../data/text_notices.js';
import { noticeTier, holdNotice, commentaryPick, CommentaryGate, chanceLevel, newNoticeState, humanTeamOf, endsGrade, isGrade } from './tiers.js';
import { RESULT_NOTICE } from './cuelook.js';
import './text_hud.js';
import { AB_WORD, abilityWord, abilityWordNow } from '../data/ability_show.js';
import { setText, setVar, toggle, mark, isOn } from './domset.js';

addText(NOTICE_TEXT);

const F = BALANCE_HUD;
const PR = F.praise || {};
const CM = F.commentary || {};
const TS = F.tension || {};
const CSS_HREF = 'css/notices.css';
const BUF_KEYS = ['a', 'b', 'c', 's', 'ult'];
const SIZE = PR.size || { small: 0.85, normal: 1, big: 1.2 };
/** 칭찬 글자의 크기 (u) · 판이 설 수 있는 높이 (u, 위에서부터 — 공이나 과제 판이 있으면 다음 자리) */
const POP_U = { B: 26, A: 36, S: 44, P: 56, W: 32 };      // P = 퍼펙트 슛 · 완벽한 태클: 그 선수 곁에 크게 찍힌다 (_popNear) · W = 빗나간 까닭: 위 가운데 (_popMid)
const POP_AT = [72, 146, 220, 294];
const BANNER = 6;                                        // boxes 에서 위 가운데 알림 띠의 차례
const UNDER = 18;                                        // 도전 모드의 미션 줄(misline.js)이 서 있으면 칭찬은 그만큼 아래에서
const SURGED = 18;                                       // 그쪽 얼굴 줄 밑에 기세의 글(hud.js)이 달려 있으면 또 그만큼
const CHAIN_NOTES = PR.chainNotes || [1, 1.26, 1.5, 2];
const RANK = { 1: 'big', 2: 'normal' };
/** 기술의 붓글씨('팬텀!' · '쾅!' …)가 찍힌 동안 내지 않는 말: 같은 플레이를 다시 말하는 칭찬과 해설. 나머지 작은 말은 글자가 걷힌 뒤로 미룬다 */
const BRUSH = AB_WORD.ticks + 4;
const SAME_PRAISE = new Set(['perfect', 'aerial', 'style', 'power', 'breakaway', 'beat', 'tackle', 'perfectTackle', 'oneTouch', 'dodge', 'combo']);
const SAME_LINE = new Set(['beat', 'perfectShot', 'powerShot', 'volley', 'overhead', 'header', 'cleanTackle', 'breakaway', 'chance', 'chip']);
/** '골!!' 의 아래 줄로 옮겨 적는 칭찬: 그 슛을 말하는 것만 ('골대!' · '공을 뺏었다!' 를 붙이면 '이다한 득점 골대!' 처럼 읽힌다) */
const GOAL_WORDS = new Set(['banner.perfect', 'banner.volley', 'banner.header', 'banner.oneTouch', 'banner.breakaway']);

// 칭찬 판의 움직임 (들어감 .1 · 머묾 .5 · 나감 .2 — 0.8초 기준): 화면 끝에서 밀려 들어오며 크게 찍힌다. 경기 틱으로 JS 가 고른다(CSS 애니메이션은 쓰지 않는다:
// 시험 도구의 step 과 정지 중에도 같은 모습). 문자열은 미리 만든 표에서 — 프레임마다 만들지 않는다.
const POP_STEPS = 24;
function popFrame(k, sign) {
  let sc, op = 1, dx = 0;
  if (k < 0.1) { const u = k / 0.1; sc = 1.5 - 0.54 * u; op = 0.35 + 0.65 * u; dx = -34 * (1 - u); }
  else if (k < 0.2) sc = 0.96 + 0.04 * ((k - 0.1) / 0.1);
  else if (k < 0.75) sc = 1;
  else { const u = (k - 0.75) / 0.25; sc = 1; op = 1 - u; dx = -14 * u; }
  return [`translateX(${(sign * dx).toFixed(1)}%) scale(${sc.toFixed(3)})`, op.toFixed(2)];
}
const POP_TABLE = [1, -1].map((sign) => Array.from({ length: POP_STEPS + 1 }, (_, i) => popFrame(i / POP_STEPS, sign)));
/** 퍼펙트의 도장: 7틱에 1.25배 → 1배로 내리찍고(더 크게 시작하면 맞는 순간의 공을 덮는다), 끝 12틱에 흐려진다 (틱마다 한 칸) */
const STAMP_IN = 7, STAMP_OUT = 12;
const STAMP_TABLE = Array.from({ length: STAMP_IN + 1 }, (_, i) => { const u = i / STAMP_IN; return [`scale(${(1.25 - 0.25 * u * u).toFixed(3)})`, (0.4 + 0.6 * u).toFixed(2)]; });

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
/** 애니메이션을 처음부터 다시 */
function restart(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); mark(e, cls, true); }

/** 글자 자리 하나: 칸을 처음부터 다 둔다 (여덟 개의 모양이 같게) */
const box = (el, on, seq = null) => ({ el, on, seq, was: false, dirty: false, last: 0, x0: 0, y0: 0, x1: 0, y1: 0 });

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
    this.brushTo = -1;                                   // 기술의 붓글씨가 걷히는 틱
    this.chance = { level: 0, cool: -1e9, said: 0, foe: false, foeCool: -1e9 };
    this.lateSaid = 0;
    this.chainShown = 0; this.chainWait = false;
    this.lastLine = null; this.goalExtra = '';
    this.lineSeed = 0;
    this.lineCount = Object.create(null);
    this.practice = { shots: 0, perfect: 0 };
    this.verdict = false; this.shown = false;            // 필살 슛의 판정이 떠 있는가 · 그동안 결과를 보여 주는 시간을 보았는가
    this.word = { key: '', seq: -1 };                    // 가운데 위에 마지막으로 낸 낱말의 열쇠 (골키퍼 등급을 컷인이 끊을 때 본다)
    this.boxes = [];                                     // 떠 있는 글자의 자리 { el, on(), x0 … y1 } — 뜰 때 한 번만 잰다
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
    this.alert = { box: al, text: el('span', 'nt-alert-t', al) };
    const sp = el('div', 'nt-sp', R);
    this.sp = { box: sp, name: el('div', 'nt-sp-n', sp), text: el('div', 'nt-sp-t', sp) };
    this.chainEl = el('div', 'nt-chain', R);
    this.chainNum = el('b', '', this.chainEl);
    el('span', '', this.chainEl, t('hud.chain'));
    this.goldEl = el('div', 'nt-golden', R, t('banner.golden'));
    const cm = el('div', 'nt-comm', R);
    this.comm = { box: cm, text: el('span', 'nt-comm-t', cm) };
    const L = this.life;
    this.boxes = [
      box(this.pops[1].box, () => L[1] > 0), box(this.pops[2].box, () => L[2] > 0),
      box(this.alert.box, () => L[3] > 0), box(this.sp.box, () => L[5] > 0),
      box(this.chainEl, () => this.chainShown > 0), box(this.comm.box, () => L[4] > 0),
      box(this.hud.bannerText, () => this.hud.banners.life > 0 && this.hud.banners.rank < 3, () => this.hud.banners.seq),      // '골!!' 은 제 자리 고르기가 따로 있다 (hud.js _goalSide)
      box(this.hud.comboEl, () => this.hud.combo.life > 0),
      ...this.hud.surge.map((e) => box(e, () => isOn(e, 'hud-on'))),
    ];
    this.begin(match);
  }

  _pop(R, side) {
    const box = el('div', 'hud-popup nt-pop ' + side, R);
    const text = el('div', 'nt-pop-t', box);
    const sub = el('div', 'nt-pop-s', box);
    box.style.display = 'none';
    return { box, text, sub, stamp: false, mid: false, t0: 0, len: 0, step: -1, key: '' };
  }

  begin(match) {
    this.st = newNoticeState(humanTeamOf(match));
    this.gate.reset();
    this.pending.fill(null);
    this.life.fill(0);
    this.bufPrev.fill(0);
    this.flash.fill(0);
    this.brushTo = -1;
    this.chance.level = 0; this.chance.cool = -1e9; this.chance.said = 0; this.chance.foe = false; this.chance.foeCool = -1e9;
    this.lateSaid = 0;
    this.chainShown = 0; this.chainWait = false;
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
    this.sayTo = 0;
    for (let i = 1; i <= 2; i++) this.pops[i].box.style.display = 'none';
    toggle(this.alert.box, 'nt-on', false);
    toggle(this.comm.box, 'nt-on', false);
    toggle(this.sp.box, 'nt-on', false);
    toggle(this.chainEl, 'nt-on', false);
    toggle(this.root, 'nt-has-mid', false);
  }

  end() {
    this._stash();
    this.boxes = [];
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
    if (endsGrade(ev)) this._endGrade(match);           // 컷인이 덮는다: 골키퍼 등급('완벽!')이 '격돌!' 과 겹쳐 찍히지 않게
    if (ev.type === 'ability' && abilityWord(ev, match)) this._brush(match);
    const n = noticeTier(ev, match, this.st), hush = (match.tick | 0) < this.brushTo || abilityWordNow(match);
    if (ev.type === 'goal') this._yieldGoal(ev);        // 골의 글자를 걸기 앞: 플레이의 글자는 모두 물러난다
    if (n && !(hush && this._sameWord(n, match))) this._queue(n, match);
    const c = commentaryPick(ev, match, this.st);
    if (c && !(hush && SAME_LINE.has(c.key))) { const go = this.gate.offer(c, match.tick | 0); if (go) this._say(go, match); }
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

  /** 기술의 붓글씨가 찍힌다: 떠 있던 작은 말은 물러나고, 기다리던 말은 글자가 걷힌 뒤로 간다 */
  _brush(match) {
    const now = match.tick | 0;
    this.brushTo = now + BRUSH;                          // 앞 글자가 서 있는 동안 새 글자가 찍히면 조용한 때도 새 글자까지 이어진다
    this._fadePop(1, 6); this._fadePop(2, 6);
    if (this.chainShown > 0) { this.chainWait = true; toggle(this.chainEl, 'nt-on', false); }
    if (this.life[3] > now + 6) this.life[3] = now + 6;
    if (this.life[4] > now + 6) this.life[4] = now + 6;
    for (let i = 1; i < 4; i++) { const n = this.pending[i]; if (!n) continue; if (this._sameWord(n, match)) this.pending[i] = null; }
  }

  /** 붓글씨와 같은 플레이를 말하는 작은 알림인가. 다른 일을 말하는 것이면 글자가 걷힌 뒤로 미룬다 */
  _sameWord(n, match) {
    if (n.tier < 3) return false;
    if (n.icon === 'steal' || SAME_PRAISE.has(n.pk)) return true;
    const left = Math.max(this.brushTo, (match.tick | 0) + BRUSH) - (match.tick | 0);
    n.delay = Math.max(n.delay || 0, left);
    n.dueAt = (match.tick | 0) + n.delay;
    return false;
  }

  /** 조용한 띠 한 줄 (기술의 단계가 올랐다 …). 붓글씨나 큰 글자가 떠 있으면 그 뒤에 */
  note(text, color, ticks = 72) {
    if (!this.st || !this.root) return;
    const now = this._now();
    this.pending[3] = { tier: 4, text, color, ticks, delay: 1, dueAt: Math.max(now + 1, this.brushTo, this.st.center.until) };
  }

  /** 떠 있거나 기다리는 골키퍼 낱말('막아라!' · '완벽!' …)을 지금 끝낸다 */
  _endGrade(match) {
    if (this.pending[0] && isGrade(this.pending[0].key)) this.pending[0] = null;
    const B = this.hud.banners;
    if (isGrade(this.word.key) && B.life > 0 && B.seq === this.word.seq) this.hud.endBanner();
    if (isGrade(this.word.key) || !(B.life > 0)) { this.st.center.tier = 0; this.st.center.until = match.tick | 0; }
    this.word.key = '';
  }

  _queue(n, match) {
    if (isGrade(n.key) && match.clash) return;            // 격돌이 이미 시작됐다: 등급은 격돌의 결과가 말한다
    if (n.side === 'result') { this._result(n, match); return; }
    const slot = n.tier <= 2 ? 0 : n.tier === 4 ? 3 : n.side === 'theirs' ? 2 : n.side === 'hit' ? -1 : 1;
    if (slot < 0) { this.hud._combo(n.vars ? n.vars.n : 3); return; }        // 연타는 맞은 쪽 옆 (기존 그림)
    if (n.icon === 'steal' && n.delay > 12) return;      // 늦은 '공을 뺏었다!' 는 내지 않는다 (큰 글자 뒤에서 기다리는 사이 공이 다시 넘어가면 거꾸로 읽힌다)
    if (this.pending[slot] && this.pending[slot].top && !n.top) return;      // 기다리는 까닭 한 줄과 완벽한 태클을 다른 칭찬이 밀어내지 않는다
    if (n.delay > 0) { n.dueAt = (match.tick | 0) + n.delay; this.pending[slot] = n; return; }
    this._show(slot, n, match);
  }

  _show(slot, n, match) {
    if (slot === 0) return this._center(n, match);
    if (slot === 3) return this._alertShow(n.text || t(n.key, n.vars), n.color, n.ticks);
    this._popup(slot, n, match);
  }

  _center(n, match) {
    let sub = '';
    if (n.goal) {
      const p = match.players[n.scorer];
      let name = '';
      if (p) { try { name = this.ctx.data.getHero(this.ctx.data.whoOf(match, p)).name; } catch { name = ''; } }
      sub = name ? t(n.own ? 'banner.ownScorer' : 'banner.scorer', { name }) : '';
      const extra = n.buzzer ? t('banner.buzzer') : n.hatTrick ? t('banner.hatTrick') : n.chain ? t('banner.chainGoal', { n: n.chain }) : this.goalExtra || '';
      if (extra) sub = sub ? sub + '  ' + extra : extra;
      const tm = match.teams[n.team];
      this.hud.banner(t(n.key), { rank: 'goal', color: tm ? tm.colors.primary : '#FFFFFF', ticks: n.ticks, sub });
      return;
    }
    let vars = n.vars, key = n.key;
    if (n.prompt) { const dev = this.hud.ui && this.hud.ui.touch && this.hud.ui.touch.visible ? 'touch' : keyDevice(this.ctx); vars = { key: (KEY_NAMES[dev] || KEY_NAMES.kb).S }; if (dev === 'touch') key = n.key + '.touch'; }      // 필살기로 막아라! · 맨손으로 막아라! (글은 text_hud.js)
    const won = n.winner >= 0 ? match.teams[n.winner] : null;
    this.hud.banner(t(key, vars), { rank: n.tier === 1 || n.cls === 'S' ? 'big' : (n.key.startsWith('banner.golden') ? 'big' : RANK[n.tier]), color: n.color, ticks: n.ticks, sub: won ? t('result.teamWin', { team: won.name }) : n.sub ? t(n.sub) : '' });
    this.word.key = n.key; this.word.seq = this.hud.banners.seq;
    this._reMid();
  }

  /** 수비 필살기 · 특수 세이브의 결과 (PLAY3 2.8): 필살기 이름 한 줄 + 결과 글자. 성공은 밝게, 실패는 잿빛, 상대에게 당한 것은 붉게, 30초 안에 되풀이되면 작게 */
  _result(n, match) {
    if (!this.root) return;
    const S = this.sp;
    let name = '', color = '#FFFFFF', big = false;
    if (n.special) { try { const sp = this.ctx.data.getSpecial(n.special); name = sp.name.replace(' · ', ', '); color = (sp.fx && sp.fx.color) || color; } catch { name = ''; } }
    big = !!n.verdict; this.verdict = big; this.shown = false;
    setText(S.name, n.foe && name ? t('banner.sp.foeName', { name }) : name);
    S.name.style.display = name ? '' : 'none';
    setText(S.text, t(n.key));
    setVar(S.box, '--nt-c', color);
    S.box.className = 'nt-sp' + (n.good ? '' : n.foe ? ' nt-foe' : ' nt-fail') + (big ? ' nt-big' : '') + (n.small ? ' nt-small' : '') + (n.best ? ' nt-gold' : '');      // 필살 슛의 판정은 경기에서 가장 큰 순간이라 글자도 크다
    mark(S.box, 'nt-on', false); mark(S.box, 'nt-ball', false);
    void S.box.offsetWidth;                                            // 움직임을 처음부터
    toggle(S.box, 'nt-on', true);
    // 물러나는 컷인 띠가 글자를 덮는 동안은 보인 것으로 치지 않는다 (얼림은 띠가 남은 틱에 맞는다)
    const len = n.ticks || 48;
    this.life[5] = this._now() + Math.max(len, this._bandLeft() + RESULT_NOTICE.clear);
    toggle(this.root, 'nt-has-sp', true);
    this._remeasure(3);
    this._reMid();
  }

  /** 골이 났다: '골!!' 은 공이 그물에 닿을 때 뜬다 (match.goal.bannerDelay). 그 앞에 플레이에서 남은 글자는 모두 거둔다 — 칭찬 팝업 · 수비 결과 · 연타 · 알림 줄 · 앞의 큰 글자.
   *  넣은 팀에 떠 있던 칭찬('퍼펙트!')은 '골!!' 의 아래 줄로 옮겨 적는다 (글자 하나로 합친다) */
  _yieldGoal(ev) {
    const now = this._now(), H = this.hud, lost = this.st && 1 - ev.team === this.st.mine ? 1 : 2, won = 3 - lost;
    this.goalExtra = this.life[won] > now && !ev.own && this.pops[won] && GOAL_WORDS.has(this.pops[won].key) ? this.pops[won].text.textContent || '' : '';
    this.pending.fill(null);
    this._fadePop(1); this._fadePop(2);
    if (this.life[3] > now + 12) this.life[3] = now + 12;
    if (H.banners && H.banners.life > 0) H.banners.life = Math.min(H.banners.life, H.banners.t + 0.2);
    if (H.combo && H.combo.life > 0) H.combo.life = Math.min(H.combo.life, H.combo.t + 0.2);
    if (!this.sp || !(this.life[5] > 0)) return;
    this.life[5] = Math.min(this.life[5], now + RESULT_NOTICE.out);      // 자리를 옮기지 않고 제자리에서 사라진다: 골문의 공을 덮지 않게
  }

  /** 결과를 보여 주는 시간을 단추로 건너뛰었다: 판정의 글자도 함께 물러난다 */
  _skipped(match, tick) {
    if (!this.verdict || !(this.life[5] > 0)) return;
    const on = !!(match.spx && match.spx.show);
    if (on) this.shown = true;
    else if (this.shown) { this.verdict = false; this.life[5] = Math.min(this.life[5], tick + RESULT_NOTICE.out); }
  }

  /** 떠 있는 칭찬 팝업을 지금부터 12틱에 걸쳐 거둔다 (popFrame 의 흐려지는 구간, 마지막 4분의 1만 남긴다) */
  _fadePop(slot, out = 12) {
    const now = this._now(), P = this.pops[slot];
    if (P && this.life[slot] > now + out) { P.len = 4 * out; P.t0 = now - 3 * out; this.life[slot] = now + out; }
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
    const best = slot === 1 && !!n.best && n.kmh > 0 && this.st.bestKmh >= (PR.bestFrom ?? 60);
    const o = match && match.cfg && match.cfg.options, my = n.kmh > 0 && (n.foot === 'L' || n.foot === 'R') && !!o && o.mySlot === n.at && !!match.players[n.at].d.foot;      // 도전 모드의 내 슛: 어느 발로 찼는가
    const sub = n.sub ? t(n.sub) : n.kmh > 0 ? (my ? t('career.body.by.' + n.foot) + ' ' : '') + t('banner.speed', { v: n.kmh }) + (best ? '  ' + t('banner.best') : '') : '';
    // hud.popup 을 거친다 (feelprobe 가 그 함수를 감싸 기록한다)
    this.hud.popup(t(n.key, n.vars), { side: slot === 2 ? 'theirs' : 'mine', cls: n.cls, sub, best, color: n.color, ticks: n.ticks, stampAt: (n.pk === 'perfect' || n.pk === 'perfectTackle') && slot === 1 ? n.at : -1, mid: !!n.top && slot === 1 });
    if (this.pops) this.pops[slot === 2 ? 2 : 1].key = n.key;
    if (n.top && this.pending[slot]) this.pending[slot] = null;      // 까닭이 선 자리로 앞의 칭찬이 뒤늦게 들어오지 않게
    // 짧은 스팅어 (F-17 · F-32): 내 편의 A 칭찬에만
    const au = this.ctx.audio;
    if (au && slot === 1 && n.cls !== 'B' && typeof au.stinger === 'function') {
      const kind = n.pk === 'perfect' ? 'perfect' : n.pk === 'superSave' || n.pk === 'twice' ? 'save' : n.pk === 'post' ? 'post' : null;
      if (kind) au.stinger(kind, 0.7);
    }
  }

  /** 칭찬 판 한 개 (hud.popup 이 부른다). opts = { side 'mine'|'theirs', cls, sub, best, color, ticks, stampAt = 이 선수 곁에 크게 찍는다, mid = 위 가운데에 선다 (stampAt 도 있으면 곁에 설 곳이 없을 때) } */
  popup(text, opts = {}) {
    if (!this.root || !text) return;
    const slot = opts.side === 'theirs' ? 2 : 1, P = this.pops[slot], u = this.hud.u || 1;
    const mul = SIZE[(this.ctx.settings || {}).popupSize] ?? 1, mine = this.st ? this.st.mine : 0;
    setVar(P.box, '--nt-fs', Math.max(18, (POP_U[opts.stampAt >= 0 ? 'P' : opts.mid && opts.cls === 'B' ? 'W' : opts.cls || 'A'] ?? POP_U.A) * mul * u).toFixed(1) + 'px');
    setVar(P.box, '--nt-bar', `var(--c${slot === 1 ? mine : 1 - mine})`);
    setText(P.text, text);
    setText(P.sub, opts.sub || '');
    P.sub.style.display = opts.sub ? '' : 'none';
    toggle(P.box, 'nt-best', !!opts.best);
    toggle(P.box, 'nt-a', opts.cls !== 'B');
    if (opts.color) P.box.style.setProperty('--nt-c', opts.color); else P.box.style.removeProperty('--nt-c');
    P.box.style.display = '';
    const B = this.boxes[slot - 1];
    P.stamp = opts.stampAt >= 0 || !!opts.mid; P.mid = false;
    toggle(P.box, 'nt-stamp', P.stamp);
    if (B && !(opts.stampAt >= 0 && this._popNear(P.box, B, u, opts.stampAt))) {
      if (opts.mid) { P.mid = true; toggle(P.box, 'nt-near', true); this._popMid(P.box, B, u); }
      else { toggle(P.box, 'nt-near', false); this._popAt(P.box, B, u); }
    }
    if (slot === 1) toggle(this.root, 'nt-has-mid', P.mid);
    P.t0 = this._now(); P.len = opts.ticks || 48; P.step = -1; P.key = '';
    this._animPop(P, slot, P.t0);
    this.life[slot] = P.t0 + P.len;
  }

  /** 퍼펙트의 자리: 찬 선수의 머리 위나 등 뒤. 공이 갈 길 · 그 선수와 이름표 · 골문 · 다른 판을 하나도 덮지 않는 곳만 쓴다. → 섰는가 (못 서면 늘 서던 구석에) */
  _popNear(box, B, u, id) {
    const m = this.hud.match, help = this.hud.help, W = this.hud.W || 1280, H = this.hud.H || 720;
    const p = m && m.players && m.players[id], b = m && m.ball, H2 = this.hud;
    if (!p || !b) return false;
    const f = H2._toScreen(p.x, 0, p.z);
    if (!f || !f.on) return false;
    const fx = f.x, fy = f.y, hy = H2._toScreen(p.x, 2.2, p.z).y - 40 * u;      // 40u = 이름표의 몫
    const path = [];
    for (let i = 0; i <= 12; i++) { const dt = i / 15, s = H2._toScreen(b.x + (b.vx || 0) * dt, Math.max(0.2, b.y + (b.vy || 0) * dt - 5 * dt * dt), b.z + (b.vz || 0) * dt); if (s) path.push(s.x, s.y); }
    toggle(box, 'nt-near', true);
    this._rect(B);
    const w = B.x1 - B.x0, h = B.y1 - B.y0, away = path.length > 2 && path[path.length - 2] < path[0] ? 1 : -1, pad = 16 * u;
    const zones = (help && help.zones) || [], hit = (z, R) => z.x0 < R.x1 && z.x1 > R.x0 && z.y0 < R.y1 && z.y1 > R.y0;
    const bn = this.boxes[BANNER], more = [];                          // 이름표 · 위의 알림 띠 · 대사 자막에도 붙지 않는다
    if (help && help.tagOn) more.push(help._tb);
    if (help && help.meOn) more.push(help._mb);
    if (bn && bn.on()) { this._rect(bn); more.push(bn); }
    const sub = this._subBox();
    if (sub) more.push(sub);
    const free = (x, y) => {
      const R = { x0: x - pad, y0: y - pad, x1: x + w + pad, y1: y + h + pad };
      if (x < 12 * u || x + w > W - 12 * u || y < 62 * u || y + h > H - 110 * u) return false;
      if (R.x0 < fx + 14 * u && R.x1 > fx - 14 * u && R.y0 < fy + pad && R.y1 - pad > hy) return false;
      for (let i = 0; i < path.length; i += 2) if (path[i] > R.x0 && path[i] < R.x1 && path[i + 1] > R.y0 && path[i + 1] < R.y1) return false;
      for (const z of zones) if (hit(z, R)) return false;
      for (const z of more) if (hit(z, R)) return false;
      return !(help && help._goalCover && help._goalCover({ x0: x, y0: y, x1: x + w, y1: y + h }) > 0);
    };
    const up = hy - h - 4 * u, side = away * (w / 2 + 30 * u);
    for (const [cx, y] of [[fx, up], [fx + away * w * 0.3, up], [fx + away * w * 0.55, up], [fx, up - 50 * u], [fx + away * w * 0.5, up - 50 * u], [fx + side, (hy + fy - h) / 2], [fx + side, fy - h * 0.3], [fx, fy + 26 * u], [fx + away * w * 0.5, fy + 26 * u]]) {
      const x = Math.min(W - 12 * u - w, Math.max(12 * u, cx - w / 2));
      if (!free(x, y)) continue;
      setVar(box, '--nt-x', x.toFixed(1) + 'px'); setVar(box, '--nt-y', y.toFixed(1) + 'px');
      B.x0 = x; B.x1 = x + w; B.y0 = y; B.y1 = y + h;
      return true;
    }
    return false;
  }

  /** 위 가운데: 점수판 바로 아래. 거기 낱말이나 결과 · 과제 판이 서 있으면 그 아래로 */
  _popMid(box, B, u) {
    const W = this.hud.W || 1280, R = this.root, zones = (this.hud.help && this.hud.help.zones) || [];
    this._rect(B);
    const w = B.x1 - B.x0, h = B.y1 - B.y0, x = (W - w) / 2;
    let y = (R.classList.contains('hud-practice') ? 126 : R.classList.contains('hud-tagged') ? 78 : 56) * u;
    for (const i of [3, BANNER]) { const Q = this.boxes[i]; if (Q && Q.on()) { this._rect(Q); if (Q.y0 < y + h) y = Math.max(y, Q.y1 + 6 * u); } }
    for (const z of zones) if (z.x0 < x + w && z.x1 > x && z.y0 < y + h && z.y1 > y) y = z.y1 + 6 * u;
    setVar(box, '--nt-x', x.toFixed(1) + 'px'); setVar(box, '--nt-y', y.toFixed(1) + 'px');
    B.x0 = x; B.x1 = x + w; B.y0 = y; B.y1 = y + h;
  }

  /** 가운데 위에 다른 큰 글자가 섰다: 거기 서 있던 까닭 한 줄은 그 아래로 비킨다 */
  _reMid() { const P = this.pops && this.pops[1]; if (P && P.mid && this.life[1] > 0) this._popMid(P.box, this.boxes[0], this.hud.u || 1); }

  /** 판의 높이: 얼굴 줄 바로 아래. 공이 거기 있거나 곧(40틱) 지나가면, 또는 과제 판이 서 있으면 한 칸씩 아래로 */
  _popAt(box, B, u) {
    const m = this.hud.match, help = this.hud.help, H = this.hud.H || 720, surge = this.hud.surge && this.hud.surge[box.classList.contains('nt-right') ? 1 : 0];
    const down = (this.hud.root && this.hud.root.classList.contains('hud-has-mis') ? UNDER : 0) + (surge && isOn(surge, 'hud-on') && surge.offsetWidth > 0 ? SURGED : 0);
    setVar(box, '--nt-y', (POP_AT[0] + down) * u + 'px');
    this._rect(B);
    const h = B.y1 - B.y0, pad = 12 * u;
    const clear = (y) => {
      const R = { x0: B.x0 - pad, x1: B.x1 + pad, y0: y - pad, y1: y + h + pad };
      if (m && m.ball && !m.ball.hidden) for (const dt of [0, 1 / 3, 2 / 3]) {
        const s = this.hud._toScreen(m.ball.x + (m.ball.vx || 0) * dt, m.ball.y, m.ball.z + (m.ball.vz || 0) * dt);
        if (s && s.on && s.x > R.x0 && s.x < R.x1 && s.y > R.y0 && s.y < R.y1) return false;
      }
      for (const z of (help && help.zones) || []) if (z.x0 < R.x1 && z.x1 > R.x0 && z.y0 < R.y1 - pad && z.y1 > R.y0 + pad) return false;
      return true;
    };
    let y = (POP_AT[0] + down) * u;
    for (const k of POP_AT) { const at = k + down; if (at * u + h < H * 0.7 && clear(at * u)) { y = at * u; break; } }
    setVar(box, '--nt-y', y.toFixed(1) + 'px');
    B.y0 = y; B.y1 = y + h;
  }

  /** 지금 떠 있는 대사 자막(ui/subtitle.js)의 자리, 없으면 null */
  _subBox() {
    const host = this.ctx.dom && this.ctx.dom.hud, e = this.subEl && this.subEl.isConnected ? this.subEl : (this.subEl = host ? host.querySelector('.hk-sub') : null);
    if (!e || !e.classList.contains('hk-sub-on')) return null;
    const o = host.getBoundingClientRect(), r = e.getBoundingClientRect();
    return { x0: r.left - o.left, y0: r.top - o.top, x1: r.right - o.left, y1: r.bottom - o.top };
  }

  /** 글자의 자리 (HUD 기준 px, 움직임을 빼고). 뜰 때 한 번만 잰다 */
  _rect(B) {
    let e = B.el, x = 0, y = 0;
    B.x1 = e.offsetWidth; B.y1 = e.offsetHeight;
    if (e.classList.contains('nt-sp') || e.classList.contains('nt-alert') || e.classList.contains('nt-comm')) x -= B.x1 / 2;       // translateX(-50%) 로 가운데에 선 것
    for (; e && e !== this.root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    B.x0 = x; B.y0 = y; B.x1 += x; B.y1 += y;
  }

  _remeasure(i) { const B = this.boxes[i]; if (B) B.dirty = true; }

  /** 공이 글자 자리를 지나는 동안 그 판을 비친다 */
  _clearBall() {
    const b = this.hud.help && this.hud.help.ballBox, pad = 6 * (this.hud.u || 1);
    for (const B of this.boxes) {
      const on = B.on();
      if (!on) { if (B.was) { B.was = false; toggle(B.el, 'nt-ball', false); } continue; }
      const seq = B.seq ? B.seq() : 0;
      if (!B.was || B.dirty || B.last !== seq) { B.was = true; B.dirty = false; B.last = seq; this._rect(B); }
      const px = pad + (B.x1 - B.x0) * 0.08, py = pad + (B.y1 - B.y0) * 0.08;      // 찍혀 들어오는 동안은 글자가 조금 더 크다
      toggle(B.el, 'nt-ball', !!(b && b.on) && b.x0 < B.x1 + px && b.x1 > B.x0 - px && b.y0 < B.y1 + py && b.y1 > B.y0 - py);
    }
  }

  _alertShow(text, color, ticks) {
    const A = this.alert, now = this._now(), long = ticks >= 100;
    if (!long && now < this.sayTo) return;                 // 읽을 문장(상대의 색깔 · 기세 · 수련의 도움말)이 서 있는 동안 짧은 알림이 그것을 밀어내지 않는다
    this.sayTo = long ? now + ticks : 0;
    setText(A.text, text);
    if (color) A.box.style.setProperty('--nt-c', color); else A.box.style.removeProperty('--nt-c');
    setVar(A.box, '--nt-d', ((ticks || 48) / 60 - 0.14).toFixed(2) + 's');
    restart(A.box, 'nt-on');
    this.life[3] = now + (ticks || 48);
    this._remeasure(2);
  }

  // ── 연계 칩 (F-17) ──

  _chain(match) {
    const ch = this.st.chain;
    const tm = ch.team;
    if (tm < 0 || tm !== this.st.mine || ch.n < (PR.chainShow ?? 3)) return;
    if (ch.n === this.chainShown) return;
    this.chainShown = ch.n;
    setText(this.chainNum, ch.n);
    this._remeasure(4);
    if (this._now() < this.brushTo) this.chainWait = true; else restart(this.chainEl, 'nt-on');      // 기술의 붓글씨와 함께 서지 않는다: 걷힌 뒤에 (sync)
    toggle(this.chainEl, 'nt-hot', ch.n >= (PR.chainGoal ?? 5));
    const bump = PR.chainBump || [3, 5, 8];
    const step = Math.min(CHAIN_NOTES.length - 1, Math.max(0, ch.n - (PR.chainShow ?? 3)));
    const au = this.ctx.audio;
    if (au && typeof au.play === 'function') au.play('ui_move', { ui: true, pitch: CHAIN_NOTES[step], gain: bump.includes(ch.n) ? 1.3 : 0.9 });
  }

  _chainOff() {
    this.chainShown = 0; this.chainWait = false;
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
    const sub = this._subBox();                                        // 대사 자막이 떠 있으면 해설은 그 위 한 칸에
    setVar(this.comm.box, '--nt-up', sub ? Math.max(0, Math.round((this.hud.H || 720) - sub.y0 - 130 * (this.hud.u || 1))) + 'px' : '0px');
    restart(this.comm.box, 'nt-on');
    this.life[4] = this._now() + (CM.lineTicks ?? 150);
    this._remeasure(5);
  }

  // ── 수련 안내 (F-30) ──

  _human(id, match) {
    const p = match.players && match.players[id];
    return !!p && p.ctrl >= 0;
  }

  _chargeTip(ev, match) {
    if (!this._human(ev.by, match)) return;
    if (!(match.cfg && match.cfg.mode === 'practice') || this.practice.shots > 0) return;      // 경기의 첫 게이지 안내는 hudhelp.js 가 한다
    this._alertShow(t('practice.tip'), '#FFC93C', 120);
  }

  _practiceShot(ev, match) {
    if (!(match.cfg && match.cfg.mode === 'practice') || !this._human(ev.by, match)) return;
    if (!(typeof ev.t === 'number') || !(ev.pf > 0)) return;
    const P = this.practice;
    if (P.shots >= 10) { P.shots = 0; P.perfect = 0; }
    P.shots++;
    if (ev.perfect || ev.band === 'perfect') { P.perfect++; this.hud.popup(t('practice.perfect', { n: P.perfect }), { cls: 'A', ticks: 60 }); }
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
    if (due && !(tick < this.brushTo && SAME_LINE.has(due.key))) this._say(due, match);
    if (this.chainWait && tick >= this.brushTo) { this.chainWait = false; if (this.chainShown > 0) restart(this.chainEl, 'nt-on'); }
    if (this.st.hold.id >= 0) { const h = holdNotice(match, this.st); if (h && tick >= this.brushTo) this._queue(h, match); }
    this._skipped(match, tick);
    this._expire(tick);
    for (let i = 1; i <= 2; i++) if (this.life[i] > 0) this._animPop(this.pops[i], i, tick);
    this._clearBall();
    this._presses(match);
    this._tension(match, tick);
  }

  /** 팝업 한 장의 지금 모습 (경기 틱 → 표의 한 칸) */
  _animPop(P, slot, tick) {
    if (P.stamp) {
      const age = Math.max(0, tick - P.t0) | 0, left = P.len - age, st = age <= STAMP_IN ? age : left < STAMP_OUT ? 100 + left : STAMP_IN;
      if (st === P.step) return;
      P.step = st;
      P.box.style.transform = st > 99 ? 'none' : STAMP_TABLE[st][0];
      P.box.style.opacity = st > 99 ? (Math.max(0, left) / STAMP_OUT).toFixed(2) : STAMP_TABLE[st][1];
      return;
    }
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
      if (i <= 2) { this.pops[i].box.style.display = 'none'; if (i === 1) toggle(this.root, 'nt-has-mid', false); }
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
    const clock = this.hud.clockEl, last = m.phase === 'play' && !!m.clock && m.clock.last >= 0;      // 마지막 공격: 0:00 에 선 시계 (붉은 색은 hud.js _score 가 끈다)
    if (clock) {
      toggle(clock, 'nt-late', last || (lateOn && left <= (L.orangeSec ?? 60) && left > 10));
      toggle(clock, 'nt-pulse', last || (lateOn && left <= (L.pulseSec ?? 30) && left > 10));
    }
    if (lateOn && this.lateSaid < 1 && left <= (L.orangeSec ?? 60) && left > (L.pulseSec ?? 30)) { this.lateSaid = 1; this._offer('last60', tick); }
    if (lateOn && this.lateSaid < 2 && left <= (L.pulseSec ?? 30) && left > 10) { this.lateSaid = 2; this._offer('last30', tick); }
    const tag = golden && m.phase !== 'end' && m.phase !== 'ended', watch = !!this.hud.watchEl;
    const B = this.hud.banners, big = this.word.key === 'banner.golden.0' && B.life > 0 && B.seq === this.word.seq;      // 큰 '골든골!' 아래에 같은 말이 서 있는 동안
    toggle(this.goldEl, 'nt-on', tag && !watch && !big);           // 관전이면 그 자리에 '관전 중' 이 있고, 골든골은 시계 밑의 글자가 말한다
    toggle(this.root, 'hud-tagged', watch || tag);
    // 찬스: 사람 팀이 있으면 그 팀의 공격만, 관전이면 누구든
    let lv = m.phase === 'play' ? chanceLevel(m, st.humanTeam) : 0;
    const C = this.chance;
    if (lv > 0 && C.level === 0 && tick < C.cool) lv = 0;          // 풀린 뒤 8초 쉼
    if (lv !== C.level) {
      if (lv === 0) C.cool = tick + (TS.coolTicks ?? 480);
      else if (lv > C.said) { C.said = lv; this._offer(lv >= 2 ? 'oneOnOne' : 'chance', tick); }
      if (lv === 0) C.said = 0;
      C.level = lv;
      this._pulse(C.foe ? 0 : lv, false);      // 상대의 1대1 에서 곧바로 내 찬스로: 소리 쪽은 같은 단계를 잇달아 받으면 무시하므로 0 을 한 번 거친다
      if (C.foe) { C.foe = false; if (lv > 0) this._pulse(lv, false); }
    }
    // 상대가 우리 골문 앞에 혼자 왔다: 말은 하지 않고, 어둠과 심장 박동을 절반으로 (POLISH_SPEC 4.1)
    const foe = lv === 0 && m.phase === 'play' && st.humanTeam >= 0 && (C.foe || tick >= C.foeCool) && chanceLevel(m, 1 - st.humanTeam) >= 2;
    if (foe !== C.foe) { C.foe = foe; if (!foe) C.foeCool = tick + (TS.coolTicks ?? 480); this._pulse(foe ? 2 : 0, foe); }
    const V = TS.vignette || {};
    const vig = golden ? (V.golden ?? 0.04) : C.level >= 2 ? (V.oneOnOne ?? 0.06) : foe ? (V.oneOnOne ?? 0.06) / 2 : 0;
    setVar(this.vig, '--nt-vig', String(vig));
    toggle(this.vig, 'nt-on', vig > 0);
  }

  _pulse(level, foe) { const au = this.ctx.audio; if (au && typeof au.tension === 'function') au.tension(level, foe); }

  _offer(key, tick) {
    const c = { key, prio: 30, interrupt: false, voiced: false, vars: null, at: 0 };
    const P = { chance: 30, oneOnOne: 60, last60: 60, last30: 60 };
    c.prio = P[key] || 30;
    const go = this.gate.offer(c, tick);
    if (go) this._say(go, this.hud.match);
  }
}
