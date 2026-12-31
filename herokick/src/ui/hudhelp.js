// src/ui/hudhelp.js — 조작을 보이게 하는 HUD 조각 (FOOTBALL2_SPEC 4.5 · 부록 B.4 · FEEL F-04 UI · PLAY3_SPEC 2.9). 담당 S 흐름(S5) · PRES-3.
//# allFunctionsCalledOnLoad
// Hud.load 가 동적 import 로 부른다 — 타이틀까지의 길에는 없다. 모양은 css/hudhelp.css (머리말 hud-, 경기 장면에서 붙인다).
// 그림에만 쓰는 값과 3D 표시(gfx/chars/markers.js)와 나눠 쓰는 셈은 ui/cuelook_hud.js.
//
//   슛 게이지   슈터 발밑의 반듯한 칸(폭 92u, 높이 13u, 흰 테). 0–54 틱이 흰색으로 차고 바늘이 앞선다. 금색 칸(pf–pt)은 0 틱부터 보인다.
//               금색 칸이 17 px 아래로 좁아지면 막대를 늘린다. 발밑이 골문 · 판을 가리면 그 한 번은 머리 위에 놓는다.
//               흰색 → 칸 안 금색 → 지나치면 주황 · 빨강(깜빡). 뗀 자리를 18틱 보이고 사라진다, 등급 번쩍.
//               소리 · 빛 · 금빛 테는 feel-build 몫이다 — 여기는 그리지 않는다. 진입 틱은 hud.help.gauge.enterTick 으로 읽을 수 있다.
//   거리 표시   게이지 곁의 작은 판(12.1): 여기서 쏘면 가까운지 · 중거리인지 · 먼지, 필살 슛은 남는 힘까지. 셈은 sim/range.js shotRange (장면이 ctx.shotRange 로 건넨다).
//               멀어서 좁아진 금색 칸은 옅은 줄무늬로 본디 폭을 함께 보인다. 판정하는 칸은 언제나 sim 이 준 pf–pt 이다.
//   단추 안내   전 · 후반의 킥오프 뒤 8초 동안 오른쪽 아래의 네 칸(공이 있으면 패스 · 슛 · 회피 · 필살기, 없으면 전환 · 타격 · 슬라이딩 · 필살 수비). 장치를 바꾸면 다시 8초.
//               그 뒤에는 지금 말할 것이 있는 칸만 남는다: 켜진 필살기 · 궁극기(금색), 연타, 골키퍼의 던지기 · 킥. 연습에서는 늘 보인다.
//               키 이름은 지금 장치와 조작 방식의 실제 배치(ctx.input.bindings)에서, 패드는 엑스박스 색 단추를 CSS 로. 터치는 화면 단추가 안내라 숨긴다.
//   이름표     조종 선수의 머리 위 삼각표(gfx/chars/markers.js)에 얹은 흰 판. 삼각표가 숨으면 같이 숨고, 공이나 알림에 겹치면 비운다. 다른 선수의 이름은 띄우지 않는다.
//   받을 동료   사람이 공을 가진 동안 늘(hint.passTo) 머리 위의 파란 표시. 누르는 동안과 공이 가는 동안은 크고 진하게, 화면 밖이면 가장자리 화살표와 거리.
//   패스 꼬리표 패스 · 로빙 · 스루를 누르는 동안 슈터 옆에 종류 (passAim 사건).
//   헤딩 창     동료의 크로스가 오는 동안(hint.hd) 조종 선수의 머리 위에서 고리가 줄어든다. 금색 띠 안이 정확한 때, 옆에 단추 이름.
//   태클 단추   공 가진 상대가 가까우면(hint.tk) 그 머리 위에 권하는 단추, 닿으면 이름까지 진하게.
//   필살기      켜지는 순간 안내 칸이 금색으로 부푼다 · 못 쓴 까닭을 선수 곁에 90틱 · 수비 때 멀면 거리와 '더 가까이'. hint.dOk · dWhy · dDist 만 읽는다.
//   체력 막대   조종 선수 발밑. 달리면 줄어드는 것이 보인다 (부록 B.4 '달리기를 찾을 수 있게').
//   첫 경기 안내 열두 줄을 세 경기에 걸쳐 한 경기에 넷까지 (차례는 cuelook_hud.js). 사람이 그 일을 해내면 체크가 차고 끝나고(설정 tips.<이름>), 못 해낸 줄은 다음 경기에 먼저 나온다.
//               안내가 나온 경기의 수는 tips.games, 다 끝났으면 tips.intro. 공격의 줄은 우리 공일 때, 수비의 줄은 상대 공일 때 꺼낸다. 조작법 화면에서 처음부터 다시 볼 수 있다.
//               첫 차지의 '금색에서 떼면 퍼펙트 슛' 한 줄은 tips.gauge.
// 글자는 한 화면에 둘까지(알림 띠 · 칭찬도 센다): 헤딩 → 필살 거부 → 게이지 안내 → 태클 → 첫 안내 → 패스 종류 → 거리 순으로 준다.
// 옮길 수 있는 글자는 공 · 골문 · HUD 판 · 터치 단추를 비켜 놓는다. 읽기만 한다 (match · 입력 기록 core.hx). DOM 은 값이 바뀔 때만 고친다.

import { BALANCE, getSpecial } from '../data/index.js';
import { t, tk, keyDevice, addText, KEY_NAMES } from './text.js';
import { keyCapName, PAD_GLYPHS } from './keycaps.js';
import { HUD_TEXT } from '../data/text_hud.js';
import { hintAb } from './text_hud.js';
import { emOf } from './hud.js';
import { setText, setStyle, setVar, toggle, mark, isOn, moveTo, scaleTo } from './domset.js';
import * as CUES from './cuelook_hud.js';
import { CUE_HUD, Glide, humanPlayer, notePassAim, noteTouchPass, passCue, plainTeam, pressedPass, tackleCue, humanRec } from './cuelook_hud.js';

addText(HUD_TEXT);

const CSS_HREF = 'css/hudhelp.css';
const SH = BALANCE.shot;
const IN = BALANCE.input;
const H5 = IN.hud;
const GA = H5.gauge;
const PH = H5.passHint;
const ST = H5.stamina;
const TP = H5.tips;                    // startTicks · gapTicks. 차례와 보이는 시간은 cuelook_hud.js 의 tips
const TIP = CUE_HUD.tips;
/** 연출이 화면을 가진 동안 (컷인 · 필살 슛의 준비와 비행 · 격돌): 안내 글과 화면 밖 화살표를 걷는다 */
const staged = (m) => !!(m.cine || m.clash || (m.ball && m.ball.mode === 'special'));
/** 돌파 · 수비 필살기까지: 어느 쪽이든 필살기를 쓰고 있는 동안 (첫 경기 안내는 그 위에 뜨지 않는다) */
const special = (m) => staged(m) || !!(m.spx && m.spx.live && m.spx.live.length);
const REF_H = BALANCE.hud.refHeight;
const STA_MAX = (BALANCE.player && BALANCE.player.stamina && BALANCE.player.stamina.max) || 100;
const OVER = SH.overchargeTicks;
const C = CUE_HUD;
const HL = BALANCE.field.halfLength;
const GOAL = BALANCE.field.goal;
/** 화면 밖 동료의 작은 화살표: 이보다 먼 동료(m)는 가리키지 않는다 · 이만큼의 프레임을 밖에 있어야 뜬다 · 다른 화살표와 이보다 가까우면 하나로(720 기준 px) */
const MATE = Object.freeze({ far: 24, wait: 10, apart: 46 });
const ZONE_EVERY = 60;                 // HUD 판 · 터치 단추의 자리는 바뀌었다고 들은 다음 그림(moved)에, 아니면 이만큼의 그림마다 다시 잰다
const ZONE_SEL = '.hud-card, .hud-radar, .hud-score, .hud-panel, .hud-pausebtn, .hud-hints, .k2-drill-box, .nt-sp.nt-on, .nt-alert.nt-on, .nt-chain.nt-on';
const DENY = ['ki', 'range', 'zone', 'state', 'busy', 'calm', 'kickoff', 'none'];
const CAPS_TICKS = 480;                // 단추 안내를 다 보이는 때: 킥오프 · 장치 바꿈 뒤 8초
const FILL = { low: '#ffffff', gold: '#ffc93c', late: '#ff9a2e', over: '#ff4a3c' };      // 게이지 채움: 칸 앞 · 칸 안 · 지나침 · 넘침
const GRADES = ['perfect', 'good', 'weak', 'over'];
const ROW = ['a', 'b', 'lob', 'c', 's', 'ult'];
const ZONES = ['near', 'middle', 'far'];          // 거리의 갈래 (sim/range.js shotRange)
/** 필살 슛의 공이 단추를 뗀 자리보다 몇 m 앞에서 나가는가: 발동 동작의 걸음 + 차는 점 (BALANCE.special.choreo, sim/specials/choreo.js 와 같은 표) */
const leadOf = (p) => { const L = BALANCE.special.choreo.launch, id = p.d.sp && p.d.sp.shot, c = id && getSpecial(id).choreo, d = L[c && c.launch] || L.volley; return d.advance + d.at[2] - C.range.aside; };
const SW = SH.sweet;
const PAD_FACE = { A: 'a', B: 'b', X: 'x', Y: 'y' };
const PASS_KEYS = { ground: 'hint.pass', firm: 'hint.firm', lob: 'hint.lob', cross: 'hint.cross', through: 'hint.through', chip: 'hint.lob' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, u) => a + (b - a) * u;

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const px = (v) => (Math.round(v * 2) / 2) + 'px';

/** 두 네모 { x0, y0, x1, y1 } 가 겹친 넓이 */
function overlap(a, b) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

/** 볼록 사각형 q = [x, y, …] (네 점) 가운데 네모 r 안에 든 넓이 (네 변으로 차례로 자른다) */
export function quadIn(q, r) {
  let P = q;
  for (let side = 0; side < 4 && P.length; side++) {
    const ax = side & 1, lim = side === 0 ? r.x0 : side === 1 ? r.y0 : side === 2 ? r.x1 : r.y1, sg = side < 2 ? 1 : -1;
    const out = [];
    for (let i = 0; i < P.length; i += 2) {
      const j = (i + 2) % P.length;
      const da = sg * (P[i + ax] - lim), db = sg * (P[j + ax] - lim);
      if (da >= 0) out.push(P[i], P[i + 1]);
      if ((da >= 0) !== (db >= 0)) { const u = da / (da - db); out.push(P[i] + (P[j] - P[i]) * u, P[i + 1] + (P[j + 1] - P[i + 1]) * u); }
    }
    P = out;
  }
  let a = 0;
  for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length; a += P[i] * P[j + 1] - P[j] * P[i + 1]; }
  return Math.abs(a) / 2;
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

const spot = () => ({ x: 0, y: 0, on: false }), rect = () => ({ x0: 0, y0: 0, x1: 0, y1: 0 });

export class HudHelp {
  constructor(hud) {
    this.hud = hud;
    this.ctx = hud.ctx;
    this.ctx.cueHud = CUES;                          // 바닥 표시(gfx/chars/markers.js)가 같은 셈을 쓴다
    this.root = null;
    // 공개: 지금 게이지 (소리 · 시험이 읽는다). enterTick = 막대가 금색 칸에 들어선 match.tick, overTick = 오버에 들어선 틱
    this.gauge = { lift: -1, wordY: Infinity, on: false, by: -1, t: 0, pf: 0, pt: 0, max: SH.autoReleaseTicks, enterTick: -1, overTick: -1, relTick: -1, relT: 0, grade: '', side: '', cut: 0 };
    // 거리 표시: by 누구의 슛 · sp 필살 슛 · zone 갈래 · n 남은 힘(%) · d 마지막으로 물은 거리 · put 게이지의 어느 쪽 · at 그쪽을 고른 틱 · off 단추를 뗀 틱 · w 판의 폭
    this.range = { lead: 0, on: false, by: -1, sp: false, zone: '', n: -1, d: -1e9, put: -1, at: -1e9, off: -1e9, w: 0 };
    this.pass = { by: -1, to: -1, kind: '', tick: -1 };
    this.sta = { lastBusy: -1e9 };
    // did 해낸 줄 · all 주소 tips=1 (적지 않는다) · old 벌써 끝낸 사람 · level 이번 경기가 몇째 경기의 안내인가 · check 체크가 남은 틱 · hold 체크를 보일 때를 기다린 틱 · ran 달린 틱 · me 앞 그림의 내 선수 · passBy 내가 찬 패스 · spBy 내가 시작한 필살기
    this.tips = { did: { move: false, pass: false, shoot: false, tackle: false, sprint: false, switch: false, cross: false, header: false, curl: false, through: false, special: false, view: false }, all: false, old: false, counted: false, level: 0, check: 0, hold: 0, rang: false, ran: 0, moved: 0, off: 0, me: -1, passBy: -1, spBy: -1,
      on: false, last: -1, now: '', age: 0, rest: TP.startTicks, waited: 0, left: [], done: false, w: 0, x1: undefined, wide: undefined, up: undefined, h: 0, y: 0, held: undefined, team: undefined };
    this.gaugeTip = { tick: -1 };
    this.deny = { reason: '', tick: -1e9 }; this.denyAt = -1;
    this.sp = { ready: false, t0: -1e9, far: 0, tick: -1, dist: 0 };
    this.cue = { pass: { to: -1, strong: false }, tackle: { to: -1, level: 0, by: '' }, glide: new Glide(C.pass.moveTicks) };
    this.tipDirty = '';                                               // 아직 저장소에 쓰지 않은 안내의 설정
    this.stick = { z: null, x: 0, y: 0, hx: 0, hy: 0 };                // 스틱의 판 · 창에서 HUD 의 자리 · 손을 뗀 스틱의 가운데
    this.zones = []; this.zoneAge = 1e9; this.zoneW = 0; this.zoneH = 0;
    this.ballBox = { x0: 0, y0: 0, x1: 0, y1: 0, on: false };
    this.goals = [{ on: false, q: new Array(8).fill(0) }, { on: false, q: new Array(8).fill(0) }];
    this.room = 0;                                   // 이번 프레임에 더 낼 수 있는 글자 수
    this.capKey = '';
    this.slots = {};
    // 화면 자리를 적는 그릇. 처음부터 다 둔다: 경기 중에 칸이 붙으면 물체의 모양이 바뀌어 엔진이 만들어 둔 빠른 코드를 버린다
    this._nt = spot(); this._mc = spot(); this._mu = spot(); this._bs = spot(); this._gs = spot(); this._f = spot(); this._b = spot(); this._h = spot(); this._p = spot(); this._pf = spot(); this._r = spot();
    this._e = spot(); this._es = spot(); this._e2 = spot(); this._es2 = spot(); this._hd = spot(); this._tk = spot(); this._tf = spot(); this._dn = spot(); this._s = spot(); this._t0 = spot(); this._t1 = spot();
    this._pr = rect(); this._tb = rect(); this._mb = rect(); this._rr = rect(); this._rb = rect(); this._rg = spot(); this._rf = spot(); this._rh = spot();
    this.tagName = undefined; this.tagEm = 0; this.tagNear = false; this.passKind = undefined; this.tackBy = undefined; this.tackDev = undefined; this.tackWord = undefined; this.farN = undefined; this.caps = null;
    this.capsUntil = -1; this.capsPeriod = -1; this.capsDev = '';      // 단추 안내를 다 보이는 끝 틱 · 이미 보인 전후반 · 그때의 장치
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
    // 단추 안내 (한 줄)
    const hints = el('div', 'hud-hints', R);
    this.hintsEl = hints;
    this.slots = {};
    for (const k of ROW) {
      const box = el('div', 'hud-hint hud-hint-' + k, hints);
      const caps = el('span', 'hud-caps', box);
      this.slots[k] = { box, caps: [el('span', 'hud-key', caps), el('span', 'hud-key', caps)], label: el('span', 'hud-label', box) };
    }
    this.capsUntil = -1; this.capsPeriod = -1; this.capsDev = '';
    // 이름표
    this.tagEl = el('div', 'hud-nametag', R);
    // ui/notices.js 의 F-37 누름 반짝(hud.hintRows[k].key)이 쓰는 칸
    this.hud.hintRows = { a: { key: this.slots.a.caps[0] }, b: { key: this.slots.b.caps[0] }, c: { key: this.slots.c.caps[0] }, s: { key: this.slots.s.caps[0] }, ult: { key: this.slots.ult.caps[0] } };
    // 슛 게이지 (R9 이 .hud-charge · .hud-charge-zone · .hud-charge-fill 을 잰다)
    const ch = el('div', 'hud-charge', R);
    this.chargeEl = ch;
    const bar = el('div', 'hud-charge-bar', ch);
    this.chargeGhost = el('div', 'hud-charge-ghost', bar);        // 멀어서 좁아진 만큼: 본디의 금색 칸을 옅은 줄무늬로
    this.chargeZone = el('div', 'hud-charge-zone', bar);
    this.chargeFill = el('div', 'hud-charge-fill', bar);
    this.chargeEdge = el('div', 'hud-charge-edge', bar);          // 금색 칸의 양 끝 금: 막대가 차오른 뒤에도 보인다
    this.chargeNeedle = el('div', 'hud-charge-needle', ch);
    this.chargeRel = el('div', 'hud-charge-rel', ch);
    this.chargeTip = el('div', 'hud-charge-tip', ch, t('tip.gauge'));
    // 거리 표시
    this.rangeEl = el('div', 'hud-range', R);
    this.rangeText = el('span', 'hud-range-t', this.rangeEl);
    this.rangeFill = el('b', '', el('i', 'hud-range-bar', this.rangeEl));
    this.range.zone = ''; this.range.n = -1; this.range.on = false;
    // 패스 꼬리표 · 받을 동료
    this.passEl = el('div', 'hud-passhint', R);
    this.recvEl = el('div', 'hud-recv', R);
    this.recvTri = el('div', 'hud-recv-tri', this.recvEl);
    this.bobT = -1;                                                // 또렷한 표시가 들썩이기 시작한 때 (ms). -1 = 가만히
    this.edgeEl = el('div', 'hud-edge', R);
    this.edgeTri = el('div', 'hud-edge-tri', this.edgeEl);
    this.edgeNum = el('div', 'hud-edge-num', this.edgeEl);
    this.mateEls = [0, 1].map(() => el('div', 'hud-edge-mate', R));
    this.mateAge = [];
    // 헤딩 창: 금색 띠 · 줄어드는 고리 · 단추 이름
    this.headEl = el('div', 'hud-head', R);
    this.headBand = el('div', 'hud-head-band', this.headEl);
    this.headRing = el('div', 'hud-head-ring', this.headEl);
    this.headCap = this._chip(R, 'hud-headcap');
    // 태클 단추 · 필살기 까닭 · 거리
    this.tackEl = this._chip(R, 'hud-tack');
    this.denyEl = el('div', 'hud-denyat', R);                     // 옮기는 칸. 떠는 것은 안의 칸이다: 한 번 떤 칸은 그 뒤로 옮길 때마다 브라우저가 규칙을 처음부터 다시 맞춘다
    this.denyIn = el('div', 'hud-deny', this.denyEl);
    this.farEl = el('div', 'hud-far', R);
    // 체력 막대
    this.staEl = el('div', 'hud-sta', R);
    this.staFill = el('div', 'hud-sta-fill', this.staEl);
    // 첫 경기 안내
    this.tipEl = el('div', 'hud-tip', R);
    this.tipCheck = el('span', 'hud-tip-check', this.tipEl);      // 해냈다는 체크: 판을 지을 때 만들어 숨겨 둔다
    this.tipFill = el('i', '', this.tipCheck);
    this.tipText = el('span', 'hud-tip-text', this.tipEl);
    for (const e of [this.hintsEl, this.tagEl, ch, this.rangeEl, this.chargeGhost, this.chargeTip, this.chargeRel, this.passEl, this.recvEl, this.edgeEl, ...this.mateEls, this.headEl, this.headCap.box, this.tackEl.box, this.denyEl, this.farEl, this.staEl, this.tipEl]) toggle(e, 'hud-hidden', true);
    this.zoneAge = 1e9;
    this.sp.ready = false; this.sp.far = 0; this.deny.tick = -1e9; this.cue.glide.reset();
    this.capKey = ''; this.caps = null;
    this._tipsBegin();
  }

  resync() {
    this.gauge.on = false; this.gauge.relTick = -1;
    this.range.on = false; this.range.put = -1; this.range.off = -1e9;
    this.pass.tick = -1;
    this.deny.tick = -1e9; this.sp.ready = false; this.sp.far = 0;
    this.cue.glide.reset();
    this.capsPeriod = -1;
  }

  /** 단추 이름(둘까지) + 짧은 말 한 묶음 */
  _chip(R, cls) {
    const box = el('div', 'hud-chip2 ' + cls, R);
    const caps = el('span', 'hud-caps', box);
    return { box, caps: [el('span', 'hud-key', caps), el('span', 'hud-key', caps)], label: el('span', 'hud-chip2-t', box) };
  }

  end() {
    this._tipFlush();
    this.root = null;
    this.tips.on = false;
    this.gauge.on = false; this.gauge.relTick = -1;
  }

  // ── 사건 ──

  onEvent(ev, m) {
    if (ev.type === 'kickoff' && (m.period || 1) !== this.capsPeriod) { this.capsPeriod = m.period || 1; this.capsUntil = m.tick + CAPS_TICKS; }
    const p = m && m.players ? m.players[ev.by] : null;
    const human = !!(p && p.ctrl >= 0 && m.teams[p.team] && m.teams[p.team].human >= 0);
    if (this.tips.on) this._tipEvent(ev, p, human);
    if (!human) return;
    const g = this.gauge;
    switch (ev.type) {
      case 'shotCharged':
        if (ev.stage === 'start') { g.lift = -1; g.enterTick = -1; g.overTick = -1; g.relTick = -1; g.grade = ''; this._gaugeTipMaybe(m); }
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
      case 'passAim': this.pass.by = ev.by; this.pass.to = ev.to; this.pass.kind = ev.kind || 'ground'; this.pass.tick = m.tick; notePassAim(m, ev); break;
      case 'specialDenied':
        this.deny.reason = !DENY.includes(ev.reason) ? 'state' : ev.reason === 'none' && ev.kind === 'ultimate' && !plainTeam(m, p.team) ? 'captain' : ev.reason;      // 궁극기의 고리는 주장의 것이라 금색인데 쓸 필살기가 없다고 하면 거짓말이다
        this.deny.tick = m.tick;
        break;
      default: break;
    }
  }

  // ── 프레임마다 ──

  sync(m, alpha) {
    if (!this.root || !m || !m.players) return;
    const p = humanPlayer(m);
    const play = m.phase === 'play' || m.phase === 'kickoff';
    this._measure(m, alpha);
    this.room = Math.max(0, C.texts.max - this._others(m));
    this._specialState(m, p);
    const tp = this._touchOn() ? this.hud.ui.touch : null;
    noteTouchPass(m, !!(tp && tp.btn && tp.btn.a && tp.btn.a.el && isOn(tp.btn.a.el, 'tp-held')));
    this._hints(m, p, play);
    const head = this._header(m, p, alpha);
    this._denied(m, p, alpha, play);
    this._charge(m, p, alpha);
    this._tackle(m, alpha);
    this._tips(m, play);
    if (this.tipDirty && (!play || (this.ctx.loop && this.ctx.loop.paused))) this._tipFlush();
    this._passHint(m, p, alpha, play);
    this._target(m, p, alpha, head);
    this._far(m, play);
    this._stamina(m, p, alpha, play);
    this._nameTag(m, p);
  }

  // ── 이름표 ──

  /** 조종 선수의 삼각표 위에 얹는다. 삼각표의 자리와 숨는 때를 그대로 따른다 (읽기만) */
  _nameTag(m, p) {
    const M = this.ctx.chars && this.ctx.chars.markers, k = M && p && M.list ? M.list[p.id] : null, A = k && k.arrow, H = this.hud;
    let show = !!A && A.visible && !k.me && !m.clash && !m.cine && M.root.visible && !!H.nameNow && H.lastCard === p.id;
    const at = show ? this._scr(k.group.position.x, A.position.y + A.scale.y * 1.12, k.group.position.z, this._nt) : null;
    if (at && at.on) {
      const fs = Math.max(13, 14 * H.u), h = fs * 1.3 + 2 * H.u, R = this._pr;
      if (this.tagName !== H.nameNow) { this.tagName = H.nameNow; this.tagEm = emOf(H.nameNow); setText(this.tagEl, H.nameNow); }
      const w = this.tagEm * fs + 14 * H.u;
      at.x = clamp(at.x, w / 2 + 6, Math.max(w / 2 + 6, this.W - w / 2 - 6));      // 화면 옆 끝에 서도 이름이 잘리지 않는다
      R.x0 = at.x - w / 2; R.x1 = at.x + w / 2; R.y0 = at.y - h; R.y1 = at.y;
      show = !(this.ballBox.on && overlap(R, this.ballBox) > 0);
      if (show) for (const z of this.zones) if (overlap(R, z) > 0) { show = false; break; }
      const fx = this.ctx.fx && this.ctx.fx.screen;                     // 의성어('뻥!') 에 자리를 내준다
      if (show && fx && fx.wordTop && fx.wordTop(R.x0, R.x1, R.y0, R.y1) < Infinity) show = false;
      if (show && H.notices) for (const b of H.notices.boxes) if (b.was && overlap(R, b) > 0) { show = false; break; }
      if (show) { this.tagNear = this._meBox(M, H, (this.tagNear ? 10 : 2) * H.u) && overlap(R, this._mb) > 0; if (this.tagNear) show = false; }      // 도전 모드: 내 선수의 이름표가 늘 앞선다
    } else show = false;
    this.tagOn = show; this.meOn = !!M && !!M.root.visible && !m.cine && this._meBox(M, H, 0);
    if (show) { const R = this._pr, B = this._tb; B.x0 = R.x0; B.x1 = R.x1; B.y0 = R.y0; B.y1 = R.y1; }
    toggle(this.tagEl, 'hud-hidden', !show);
    if (show) moveTo(this.tagEl, at.x, at.y, ' translate(-50%, -100%)');
  }
  /** 도전 모드의 내 선수에게 늘 떠 있는 이름표(gfx/chars/markers.js 의 ME)의 화면 자리 → this._mb. 떠 있지 않으면 false */
  _meBox(M, H, pad) {
    const k = H.meId >= 0 && M.list ? M.list[H.meId] : null;
    if (!k || !k.me || !k.tag.visible) return false;
    const c = this._scr(k.group.position.x, k.tag.position.y, k.group.position.z, this._mc);
    if (!c.on) return false;
    const u = this._scr(k.group.position.x, k.tag.position.y + k.tag.scale.y, k.group.position.z, this._mu);
    const h = Math.abs(c.y - u.y) / 2 + pad, w = h * 3.2, dx = k.tagX || 0, B = this._mb;       // 그림의 폭은 높이의 네 배, 글자는 그 가운데에 선다
    B.x0 = c.x + dx - w; B.x1 = c.x + dx + w; B.y0 = c.y - h; B.y1 = c.y + h;
    return true;
  }

  // ── 자리: 글자 수 · HUD 판 · 공 · 골문 ──

  /** 다른 조각(알림 띠 · 알림 줄 · 칭찬 · 연계 칩 · 해설 · 연타)이 지금 낸 글자의 수 */
  /** 떠 있는 알림의 글자 수 (화면 안내와 의성어는 빼고). feel.js 가 의성어를 내기 전에 묻는다 — 이미 둘이면 내지 않는다 */
  noticeCount(m) {
    const H = this.hud, N = H.notices;
    let n = (H.banners && H.banners.life > 0 ? 1 : 0) + (H.combo && H.combo.life > 0 ? 1 : 0);
    if (N && N.life) {
      const tick = m.tick | 0;
      for (let i = 1; i < N.life.length; i++) if (N.life[i] > tick) n++;
      if (N.chainShown > 0) n++;
    }
    return n;
  }

  _others(m) {
    const N = this.hud.notices;
    let n = this.noticeCount(m);
    this.lowText = false;
    if (N && N.life) {
      const tick = m.tick | 0;
      const fx = this.ctx.fx && this.ctx.fx.screen;
      if (fx && fx.words) n += fx.words();                        // 붓글씨 의성어도 글자다 (PLAY3 4.4: 한 화면에 둘까지)
      this.lowText = N.chainShown > 0 || N.life[4] > tick;       // 레이더 위의 두 줄 (첫 안내가 비켜선다)
    }
    if (n !== this.othersN) { this.othersN = n; this.moved(); }   // 알림이 뜨거나 사라지면 비켜설 자리를 다시 잰다: 다음 그림의 첫머리(early)에서, 아무것도 쓰기 전에
    return n;
  }

  /** 판 · 단추 · 알림의 자리가 바뀌었다: 다음 그림의 첫머리에 다시 잰다 */
  moved() { if (this.zoneAge < ZONE_EVERY) this.zoneAge = ZONE_EVERY; }

  /** 글자 하나를 내도 되는가 — 되면 자리를 하나 쓴다 */
  _grant() { if (this.room <= 0) return false; this.room--; return true; }

  /**
   * hud.sync 가 이번 프레임의 첫 글자를 쓰기 앞에: 자리를 다시 잴 때가 됐으면 지금 잰다. 지난 그림의 배치가 그대로라 읽기만 한다
   * (쓴 뒤에 읽으면 스무 프레임마다 배치를 한 번 더 셈한다)
   */
  early() {
    if (this.zoneAge + 1 < ZONE_EVERY || this.zoneAge > 1e8 || !this.W || !this.ctx.dom) return;
    this.zoneAge = 0;
    this._zones(this.ctx.dom.hud);
  }

  _measure(m, alpha) {
    const host = this.ctx.dom && this.ctx.dom.hud;
    // 화면 크기는 hud 가 잰 값(시작 · 크기 바뀜)을 쓴다: 프레임마다 clientWidth 를 읽으면 그때마다 배치를 다시 셈한다
    const W = this.hud.W || 1280, H = this.hud.H || REF_H;
    this.W = W; this.H = H; this.scale = H / REF_H; this.goalsOld = true;
    if (++this.zoneAge >= ZONE_EVERY || W !== this.zoneW || H !== this.zoneH) { this.zoneAge = 0; this.zoneW = W; this.zoneH = H; this._zones(host); }
    const b = m.ball, B = this.ballBox;
    B.on = !!b && !b.hidden;
    if (B.on) {
      const s = this._scr(lerp(b.px ?? b.x, b.x, alpha), lerp(b.py ?? b.y, b.y, alpha), lerp(b.pz ?? b.z, b.z, alpha), this._bs);
      const r = Math.max(10, 13 * this.scale);
      B.on = s.on; B.x0 = s.x - r; B.x1 = s.x + r; B.y0 = s.y - r; B.y1 = s.y + r;
    }
  }

  /** 두 골문의 네 귀 (화면 px). 물을 때만, 한 프레임에 한 번 셈한다 */
  _goalQuads() {
    this.goalsOld = false;
    for (let g = 0; g < 2; g++) {
      const G = this.goals[g], x = g ? HL : -HL;
      let any = false;
      for (let i = 0; i < 4; i++) {
        const s = this._scr(x, i === 0 || i === 3 ? 0 : GOAL.height, i < 2 ? -GOAL.halfWidth : GOAL.halfWidth, this._gs);
        G.q[i * 2] = s.x; G.q[i * 2 + 1] = s.y;
        if (s.on) any = true;
      }
      G.on = any;
    }
  }

  /** 비켜야 할 판들 (HUD 기준 px). 터치면 단추와 스틱도 */
  _zones(host) {
    const out = this.zones;
    out.length = 0;
    if (!host || !this.root) return;
    const o = host.getBoundingClientRect();
    const add = (e) => {
      const r = e.getBoundingClientRect();
      if (r.width > 4 && r.height > 4) out.push({ x0: r.left - o.left, y0: r.top - o.top, x1: r.right - o.left, y1: r.bottom - o.top });
    };
    for (const e of this.root.querySelectorAll(ZONE_SEL)) add(e);
    const tp = this.hud.ui && this.hud.ui.touch;
    this.sBox = null; this.padBox = null;
    if (tp && tp.visible && tp.btn) {
      for (const k of Object.keys(tp.btn)) {
        const b = tp.btn[k];
        if (!b || !b.el || b.el.classList.contains('tp-gone')) continue;
        const n0 = out.length;
        add(b.el);
        const z = out.length > n0 ? out[n0] : null, P = this.padBox;
        if (z) this.padBox = P ? { x0: Math.min(P.x0, z.x0), y0: Math.min(P.y0, z.y0), x1: Math.max(P.x1, z.x1), y1: Math.max(P.y1, z.y1) } : { ...z };
        if (k === 's') this.sBox = out[out.length - 1] || null;
      }
      if (tp.stickEl) {
        const n0 = out.length, S = this.stick;
        add(tp.stickEl);
        S.z = out.length > n0 ? out[n0] : null; S.x = o.left; S.y = o.top;
        if (S.z && !(tp.stick && tp.stick.id >= 0)) { S.hx = (S.z.x0 + S.z.x1) / 2; S.hy = (S.z.y0 + S.z.y1) / 2; }
      }
    } else if (this.slots.s) {
      let r = this.hintsEl.getBoundingClientRect();
      if (!(r.width > 4) && this.hud.cardEl) r = this.hud.cardEl.getBoundingClientRect();        // 단추 안내가 물러난 뒤에는 조종 선수 판 곁에 말한다
      if (r.width > 4) this.sBox = { x0: r.left - o.left, y0: r.top - o.top, x1: r.right - o.left, y1: r.bottom - o.top };
    }
  }

  /** 떠 있는 스틱이 손가락 밑으로 옮겨 갔다(touch.js, 창의 px). 떼면 null: 제자리로. 재지 않고 그 자리의 판만 옮긴다 → 이름표가 스틱 위에 서지 않는다 */
  stickAt(x, y) {
    const S = this.stick, Z = S.z;
    if (!Z) return;
    const cx = x === null ? S.hx : x - S.x, cy = x === null ? S.hy : y - S.y, w = (Z.x1 - Z.x0) / 2, h = (Z.y1 - Z.y0) / 2;
    if (!(cx > 0)) { this.moved(); return; }
    Z.x0 = cx - w; Z.x1 = cx + w; Z.y0 = cy - h; Z.y1 = cy + h;
  }

  /** 골문을 가리는 넓이 */
  _goalCover(r) { if (this.goalsOld) this._goalQuads(); let a = 0; for (const G of this.goals) if (G.on) a += quadIn(G.q, r); return a; }

  /** 옮길 수 있는 글자의 자리: 후보 [cx, cy, …] 가운데 공 · 골문 · 판을 가장 덜 가리는 곳. 비슷하면 앞의 것, 있던 자리를 되도록 지킨다. stay = 고른 자리를 그대로 두고 공과 겹칠 때만 다시 고른다 */
  _place(e, cands, stay = false) {
    const key = e.__key === undefined ? e.textContent : e.__key;       // 부르는 쪽이 글자를 대신할 열쇠를 적어 둔다 (글자를 이어 붙이지 않게)
    if (e.__mk !== key || e.__mh !== this.H || !e.__w) { e.__mk = key; e.__mh = this.H; e.__w = e.offsetWidth; e.__h = e.offsetHeight; }
    const w = e.__w, h = e.__h, W = this.W, H = this.H, R = this._pr;
    let best = 0, bestC = Infinity, bx = 0, by = 0, over = 0;
    if (stay && e.__pick >= 0) {
      const i = e.__pick, cx = clamp(cands[i], w / 2 + 6, W - w / 2 - 6), cy = clamp(cands[i + 1], h / 2 + 6, H - h / 2 - 6);
      R.x0 = cx - w / 2; R.x1 = cx + w / 2; R.y0 = cy - h / 2; R.y1 = cy + h / 2;
      if (!this.ballBox.on || !(overlap(R, this.ballBox) > 0)) { moveTo(e, cx - w / 2, cy - h / 2); setStyle(e, 'visibility', ''); return; }
    }
    for (let i = 0; i < cands.length; i += 2) {
      const cx = clamp(cands[i], w / 2 + 6, W - w / 2 - 6), cy = clamp(cands[i + 1], h / 2 + 6, H - h / 2 - 6);
      R.x0 = cx - w / 2; R.x1 = cx + w / 2; R.y0 = cy - h / 2; R.y1 = cy + h / 2;
      let c = i * 12 + (Math.abs(cx - cands[i]) + Math.abs(cy - cands[i + 1])) * 8;
      const o = this.ballBox.on ? overlap(R, this.ballBox) : 0;
      c += o * 20;
      c += this._goalCover(R) * 10;
      for (const z of this.zones) c += overlap(R, z) * 6;
      if (this.tagOn) c += overlap(R, this._tb) * 6;                  // 내 이름표도 비켜선다 (지난 프레임의 자리)
      if (this.meOn) c += overlap(R, this._mb) * 6;
      if (i === e.__pick) c -= 60;
      if (c < bestC) { bestC = c; best = i; bx = cx; by = cy; over = o; }
    }
    e.__pick = best;
    moveTo(e, bx - w / 2, by - h / 2);
    setStyle(e, 'visibility', over > 0 ? 'hidden' : '');            // 갈 자리가 모두 공 위면 공이 지나가는 동안만 비운다
  }

  _at(p, y, alpha, out) { return this._scr(p.px + (p.x - p.px) * alpha, y, p.pz + (p.z - p.pz) * alpha, out); }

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
      if (c.__cls !== cls) { c.__cls = cls; c.className = cls + (name ? '' : ' hud-hidden'); mark(c, 'hud-hidden', !name); }
    }
  }

  /** 묶음의 단추 이름: 키보드 · 패드는 지금 배치. 터치의 단추에는 글자가 없으므로 모자 없이 하는 일의 이름만 쓴다 */
  _chipCaps(chip, device, names) {
    if (device !== 'touch') { this._caps(chip, names, device === 'pad'); return; }
    for (let i = 0; i < 2; i++) { const c = chip.caps[i]; c.__cls = ''; toggle(c, 'hud-hidden', true); }
  }

  _device() { const d = keyDevice(this.ctx); return this._touchOn() ? 'touch' : d; }

  _fb() { return !!(this.ctx.input && this.ctx.input.scheme === 'football'); }

  /** 그 동작의 단추 이름 (slide · strike · barge · shoot) */
  _actCaps(act, device) {
    const fb = this._fb();
    if (device === 'touch') return [];
    const K = this._capSet(device, fb ? 'football' : 'classic');
    if (act === 'shoot') return K.b;
    if (act === 'slide') return fb ? K.lob : K.b;
    const hit = fb ? K.b : K.a;
    return act === 'barge' ? [...K.sprint, ...hit].slice(0, 2) : hit;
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

  /** 한 칸. show = 지금 보일까 */
  _slot(k, caps, label, pad, show, off, ready, mash) {
    const s = this.slots[k];
    if (!s) return false;
    const on = !!show && caps.length > 0 && !!label;
    toggle(s.box, 'hud-gone', !on);
    if (!on) return false;
    this._caps(s, caps, pad);
    setText(s.label, label);
    toggle(s.box, 'hud-off', !!off);
    toggle(s.box, 'hud-ready', !!ready);
    toggle(s.box, 'hud-mash', !!mash);
    return true;
  }

  _hints(m, p, play) {
    let team = null;
    for (let i = 0, L = m.teams; i < L.length; i++) { const tm = L[i]; if (tm.human >= 0 && tm.hint) { team = tm; break; } }
    const inp = this.ctx.input;
    const device = keyDevice(this.ctx);
    const can = !!team && device !== 'touch' && !this._touchOn() && play;
    if (!can) { toggle(this.hintsEl, 'hud-hidden', true); return; }
    if (device !== this.capsDev) { if (this.capsDev) this.capsUntil = m.tick + CAPS_TICKS; this.capsDev = device; }
    const scheme = inp && inp.scheme === 'football' ? 'football' : 'classic';
    const fb = scheme === 'football';
    const pad = device === 'pad';
    const K = this._capSet(device, scheme);
    const h = team.hint;
    const ball = !!(p && p.hasBall), hit = !ball && !!p && p.counter > 0;                                     // 절묘한 회피 뒤의 짧은 때: 타격이 반격이 된다
    const lab = (act) => (act && act !== 'none' ? t(hit && act === 'strike' ? 'hint.counter' : 'hint.' + act) : '');
    const all = m.tick < this.capsUntil || (m.phase === 'kickoff' && (m.period || 1) !== this.capsPeriod) || !!(m.cfg && m.cfg.mode === 'practice');
    const raw = h.a === 'mash' || h.a === 'headerPass' || h.a === 'gkThrow' || h.s === 'mash';
    const wait = m.phase === 'kickoff';                    // 킥오프를 기다리는 동안은 공을 가진 이름을 또렷하게
    const own = ball || raw || !fb || wait;                        // 단추 뜻 = 안내 그대로. 축구게임식 수비만 패스 단추 = 선수 바꾸기, 슛 단추 = 태클 · 타격, 로빙 단추 = 슬라이딩
    const gk = h.a === 'gkThrow';
    let any = false;
    const slot = (...a) => { if (this._slot(...a)) any = true; };
    if (own) {
      const hot = hit && h.a === 'strike';
      slot('a', K.a, lab(h.a) || t('hint.pass'), pad, all || gk || hot || h.a === 'mash', h.a === 'none' && !wait, hot, h.a === 'mash');
      slot('b', K.b, lab(h.b) || t('hint.shoot'), pad, all || gk, h.b === 'none' && !wait, false, false);
      slot('lob', K.lob, '', pad, false);
      slot('c', K.c, h.c === 'ab' ? t(hintAb(h.ab)) : lab(h.c) || t('hint.dodge'), pad, all || h.c === 'ab', h.c === 'none' && !wait, h.c === 'ab', false);
    } else {
      slot('a', K.defSwitch.slice(0, 1), t('hint.switch'), pad, all, !h.sw, false, false);
      slot('b', K.b, lab(h.a) || t('hint.strike'), pad, all || hit, h.a === 'none', hit && h.a === 'strike', false);
      slot('lob', K.lob, t('hint.slide'), pad, all, h.b !== 'tackle', false, false);
      slot('c', K.c, '', pad, false);
    }
    const plain = plainTeam(m, m.teams.indexOf(team));       // 필살기를 배운 선수가 없으면 두 칸을 비운다
    const bare = h.s === 'gkSave' && !!m.prompt && m.prompt.kind === 'bare';      // 기력이 없는 골키퍼의 고리: 필살 세이브가 아니라 맨손이다
    const turn = this.hud.spTurn(m, p, h.s);                // 모으는 동안 감아차기 단추를 누르면 필살 돌파 (처음 몇 번만)
    slot('s', K.s, plain && h.s !== 'gkSave' ? '' : bare ? t('hint.gkBare') : turn ? tk('hint.spTurn.k', device, { CURL: KEY_NAMES[device].C }) : lab(h.s) || t('hint.special'), pad, all || bare || this.sp.ready || h.s === 'mash', h.s === 'none' && !wait, this.sp.ready, h.s === 'mash');
    toggle(this.slots.s.box, 'hud-pop', this.sp.ready && m.tick - this.sp.t0 < C.special.popTicks);
    slot('ult', K.ult, plain ? '' : t('hint.ultReady'), pad, !!h.ult, false, true, false);
    if (isOn(this.hintsEl, 'hud-hidden') === any) this.moved();
    toggle(this.hintsEl, 'hud-hidden', !any);
  }

  // ── 슛 게이지 ──

  _gaugeTipMaybe(m) {
    const S = this.ctx.settings;
    if (!S || !S.tips || S.tips.gauge || (m.cfg && m.cfg.mode === 'practice')) return;
    this.gaugeTip.tick = m.tick;
    this._tipSeen('gauge');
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
    const t0 = p.stateTick, tj = Math.round(t0), max = a.max;                   // 판정은 뗀 틱의 값을 반올림해서 한다 (sim/shoot.js tickCharge)
    const inWin = a.perfectFrom > 0 && tj >= a.perfectFrom && tj <= a.perfectTo;
    const over = t0 >= OVER;
    setVar(e, '--g-u', clamp(t0 / max, 0, 1).toFixed(3));
    setVar(e, '--g-a0', (a.perfectFrom / max).toFixed(3));
    setVar(e, '--g-a1', ((a.perfectTo + 1) / max).toFixed(3));
    setVar(e, '--g-col', inWin ? FILL.gold : over ? FILL.over : a.perfectTo > 0 && tj > a.perfectTo ? FILL.late : FILL.low);
    toggle(e, 'tp-over', over);
  }

  _charge(m, p, alpha) {
    this._ring(p);
    const g = this.gauge;
    const max = SH.autoReleaseTicks;
    const charging = !!(p && p.state === 'charge' && p.sub === 'shot' && p.act && p.act.max > 0);
    const relAge = g.relTick >= 0 ? m.tick - g.relTick : 1e9;
    const relOn = !charging && m.phase !== 'goal' && relAge <= C.gauge.releaseHold + C.gauge.releaseFade;      // 골이 되면 막대는 곧바로 걷는다
    const q = charging ? p : relOn ? m.players[g.by] : null;
    const fresh = charging && !g.on;
    g.on = charging;
    if (charging) { g.by = p.id; g.t = p.stateTick; g.pf = p.act.perfectFrom; g.pt = p.act.perfectTo; g.max = p.act.max; }
    if (!q) { g.side = ''; toggle(this.chargeEl, 'hud-hidden', true); this._range(m, p, alpha, false, 0, 0, 0, 0, 0); return; }
    const x = q.px + (q.x - q.px) * alpha, z = q.pz + (q.z - q.pz) * alpha;
    const foot = this._scr(x, 0, z, this._f);
    const fy = foot.y, fx = foot.x;
    const body = this._scr(x, GA.bodyHeight, z, this._b);
    const head = this._scr(x, GA.headY, z, this._h);
    if (!head.on && !foot.on) { toggle(this.chargeEl, 'hud-hidden', true); toggle(this.rangeEl, 'hud-hidden', true); return; }
    toggle(this.chargeEl, 'hud-hidden', false);
    const W = this.W, H = this.H;
    const scale = H / REF_H, unit = this.hud.u || 1;
    // 폭 92u. 금색 칸이 zoneMin 보다 좁으면 막대를 늘린다 (칸만 부풀리면 거짓말이 된다)
    const span = g.pf > 0 && g.pt >= g.pf ? g.pt - g.pf + 1 : 0;
    const w = Math.max(C.gauge.width * unit, C.gauge.widthMin, span ? Math.min(C.gauge.widthMax, (C.gauge.zoneMin * max) / span) * Math.max(1, unit) : 0);
    const hh = Math.max(C.gauge.heightMin, C.gauge.height * unit);
    const cx = clamp(fx, GA.edgePx + w / 2, W - GA.edgePx - w / 2);
    const up = clamp(head.y - GA.gapPx - hh / 2, GA.edgePx + hh / 2, H - GA.edgePx - hh / 2);
    const down = clamp(fy + ST.offsetPx * scale + C.gauge.under * unit + hh / 2, GA.edgePx + hh / 2, H - GA.edgePx - hh / 2);
    if (fresh || !g.side) {                       // 누른 순간에 한 번 고르고 그 슛 동안은 그대로: 발밑이 먼저, 골문이나 아래 판을 더 많이 가리면 머리 위
      const R = { x0: cx - w / 2, x1: cx + w / 2, y0: down - hh / 2, y1: down + hh / 2 };
      const cover = () => { let a = this._goalCover(R); for (const z of this.zones) a += overlap(R, z); return a; };
      const a = cover();
      R.y0 = up - hh / 2; R.y1 = up + hh / 2;
      g.side = a > 0 && cover() < a ? 'up' : 'down';
    }
    let cy = g.side === 'down' ? down : up;
    if (charging) { g.lift = -1; g.wordY = Infinity; }
    else if (g.side === 'up') {                   // 뗀 뒤에는 머리 위의 의성어('뻥!')에 자리를 내주고 그 위로 비켜 뗀 자리를 보인다
      const to = cy - C.gauge.releaseLift * scale;
      if (g.lift < 0) g.lift = to - hh / 2 > 70 * scale && this._goalCover({ x0: cx - w / 2, x1: cx + w / 2, y0: to - hh / 2, y1: to + hh / 2 }) <= 0 ? 1 : 0;
      const e = 1 - clamp(relAge / C.gauge.releaseMove, 0, 1);
      cy += (to - cy) * g.lift * (1 - e * e);
      // 글자가 크거나 선수가 멀리 있으면 정한 만큼 비켜도 겹친다: 글자의 위쪽 끝에 맞춰 더 올린다 (한 번 올리면 그 슛 동안 그대로)
      const fx = this.ctx.fx && this.ctx.fx.screen;
      const top = fx && fx.wordTop ? fx.wordTop(cx - w / 2, cx + w / 2, Math.min(cy, g.wordY) - hh / 2, cy + hh / 2) : Infinity;
      if (top < Infinity && top - hh - 4 > 70 * scale) g.wordY = Math.min(g.wordY, top - hh / 2 - 4);
      cy = Math.min(cy, g.wordY);
    }
    // 공을 덮지 않는다: 모으는 동안은 공에서 먼 쪽으로 밀어 내고, 찬 공이 막대 자리를 지나는 동안은 막대를 비운다
    const B = this.ballBox;
    const hit = B.on && B.x0 < cx + w / 2 && B.x1 > cx - w / 2 && B.y0 < cy + hh / 2 && B.y1 > cy - hh / 2;
    if (hit && charging) cy = clamp(g.side === 'down' ? B.y1 + 5 * unit + hh / 2 : B.y0 - 5 * unit - hh / 2, GA.edgePx + hh / 2, H - GA.edgePx - hh / 2);
    setStyle(this.chargeEl, 'width', px(w));
    setStyle(this.chargeEl, 'height', px(hh));
    moveTo(this.chargeEl, cx - w / 2, cy - hh / 2);
    const tt = charging ? g.t : g.relT;
    const u = clamp(tt / max, 0, 1);
    scaleTo(this.chargeFill, u, 500);
    setStyle(this.chargeNeedle, 'transform', `translateX(${px(u * w)})`);
    toggle(this.chargeNeedle, 'hud-hidden', !charging);
    const pf = g.pf, pt = g.pt;
    const zoneOk = pf > 0 && pt >= pf;
    for (const e of [this.chargeZone, this.chargeEdge]) {
      setStyle(e, 'left', zoneOk ? ((pf / max) * 100).toFixed(2) + '%' : '0%');
      setStyle(e, 'width', zoneOk ? (((pt - pf + 1) / max) * 100).toFixed(2) + '%' : '0%');
    }
    toggle(this.chargeEdge, 'hud-hidden', !zoneOk);
    if (fresh) this._ghost(p, pf, pt, max);
    const tj = Math.round(tt), inZone = zoneOk && tj >= pf && tj <= pt;          // 판정과 같은 반올림
    const over = tt >= OVER;
    setStyle(this.chargeFill, 'background', inZone ? FILL.gold : over ? FILL.over : zoneOk && tj > pt ? FILL.late : FILL.low);
    toggle(this.chargeFill, 'hud-perfect', inZone);
    toggle(this.chargeEl, 'hud-over', charging && over);
    toggle(this.chargeFill, 'hud-over', charging && over);
    // 뗀 자리 · 등급 번쩍
    let see = 1;
    toggle(this.chargeRel, 'hud-hidden', !relOn);
    if (relOn) {
      setStyle(this.chargeRel, 'left', (u * 100).toFixed(2) + '%');
      const fade = relAge <= C.gauge.releaseHold ? 1 : clamp(1 - (relAge - C.gauge.releaseHold) / C.gauge.releaseFade, 0, 1);
      see = hit ? 0 : fade;
      setStyle(this.chargeEl, 'opacity', hit ? '0' : fade.toFixed(2));
    } else setStyle(this.chargeEl, 'opacity', '1');
    const flash = relOn && relAge <= GA.flashTicks ? g.grade : '';
    for (const gr of GRADES) toggle(this.chargeEl, 'hud-g-' + gr, flash === gr);
    // 첫 차지 한 줄 안내
    const tipOn = this.gaugeTip.tick >= 0 && m.tick - this.gaugeTip.tick <= GA.tipTicks && charging && this._grant();
    toggle(this.chargeTip, 'hud-hidden', !tipOn);
    this._range(m, p, alpha, true, cx, cy, w, hh, see);
  }

  /** 멀어서 금색 칸이 좁아졌으면 본디의 폭을 옅은 줄무늬로 함께 보인다 (차지를 시작한 그림에 한 번). 판정하는 칸은 그대로 pf–pt */
  _ghost(p, pf, pt, max) {
    const ask = this.ctx.shotRange, cut = ask && pf > 0 && pt >= pf ? ask(p, this._goalDist(p), false).cut : 0;
    const w = pt - pf + 1, w0 = cut > 0 ? Math.min(w + cut, SW.base + SW.perStat) : w, from = SW.centre - Math.floor((w0 - 1) / 2);
    this.gauge.cut = w0 - w;
    toggle(this.chargeGhost, 'hud-hidden', w0 <= w);
    if (w0 <= w) return;
    setStyle(this.chargeGhost, 'left', ((from / max) * 100).toFixed(2) + '%');
    setStyle(this.chargeGhost, 'width', ((w0 / max) * 100).toFixed(2) + '%');
  }

  // ── 거리 표시 (12.1) ──

  /** 선수가 노리는 골문의 가운데까지 (m) */
  _goalDist(p) { return Math.hypot((p.team === 0 ? HL : -HL) - p.x, p.z); }

  /**
   * 여기서 쏘면 어떤 슛인가. bar = 게이지가 (cx, cy) 에 폭 bw 높이 bh 로 서 있다, 아니면 필살 슛을 모으는 동안 발밑에 홀로 선다.
   * 놓는 쪽은 그 슛에 한 번 고른다: 게이지의 뒤(골문 반대쪽) · 앞 · 아래 가운데 공 · 골문 · 판 · 다른 선수를 가장 덜 가리는 곳.
   */
  _range(m, p, alpha, bar, cx, cy, bw, bh, see) {
    const r = this.range, K = C.range, ask = this.ctx.shotRange, sp = !bar && !!(p && p.state === 'charge' && p.sub === 'special' && p.act && p.act.kind === 'shot');
    const live = !!ask && !!p && (bar ? this.gauge.on : sp);
    if (live) {
      if (!r.on || r.by !== p.id || r.sp !== sp) { r.put = -1; r.d = -1e9; r.lead = sp ? leadOf(p) : 0; }
      r.by = p.id; r.sp = sp; r.off = m.tick;
      const d = this._goalDist(p);
      if (Math.abs(d - r.d) >= K.step) { r.d = d; const a = ask(p, sp ? Math.max(0, d - r.lead) : d, false); this._rangeSay(a.zone, sp ? Math.round(a.left * 10) * 10 : -1); }
    }
    r.on = live;
    const age = m.tick - r.off, u = this.hud.u || 1;
    let show = live ? bar || !this._bandOver() : r.put >= 0 && (bar ? !r.sp && r.by === this.gauge.by : r.sp && !m.cine && age <= K.hold + K.fade);
    const q = show ? m.players[r.by] : null;
    if (q && !bar) {
      const f = this._scr(q.px + (q.x - q.px) * alpha, 0, q.pz + (q.z - q.pz) * alpha, this._f);
      cx = f.x; cy = f.y + ST.offsetPx + ST.heightMin + C.gauge.under * u; bw = 0; bh = 0; see = clamp(1 - (age - K.hold) / K.fade, 0, 1);
      if (!f.on) show = false;
    }
    if (show) {
      if (live) this._grant();                       // 쏘는 동안은 이것이 먼저다: 자리가 남았으면 하나 쓰고, 뒤의 글이 그만큼 물러선다
      const w = r.w * Math.max(K.fontMin, K.font * u) + 2 * K.pad * u, h = Math.max(K.heightMin, K.height * u), R = this._rr;
      if (r.put < 0) { r.put = this._rangePick(m, q, cx, cy, bw, bh, w, h, u); r.at = m.tick; }
      this._rangeAt(r.put, cx, cy, bw, bh, w, h, u, R);
      if (m.tick - r.at >= K.stay && this._rangeHits(R)) { r.put = this._rangePick(m, q, cx, cy, bw, bh, w, h, u); r.at = m.tick; this._rangeAt(r.put, cx, cy, bw, bh, w, h, u, R); }      // 화면이 흘러 공이나 단추에 닿으면 다시 고른다
      if (this.ballBox.on && overlap(R, this.ballBox) > 0) show = false;      // 공은 가리지 않는다
      else { setStyle(this.rangeEl, 'width', px(w)); setStyle(this.rangeEl, 'height', px(h)); setStyle(this.rangeEl, 'opacity', see.toFixed(2)); moveTo(this.rangeEl, R.x0, R.y0); }
    }
    toggle(this.rangeEl, 'hud-hidden', !show);
  }

  /** 화면 가운데를 가로지르는 큰 컷인이 이미 펼쳐졌는가 (좁은 띠는 위로 비켜 있어 발밑이 보인다) */
  _bandOver() { const c = this.hud.ui && this.hud.ui.cutin, r = c && c.impl && c.impl.run; return !!r && r.on && r.v !== 'band' && r.v !== 'strip' && r.tt > C.range.wipe; }

  /** 자리 i 의 네모 → R. 게이지 곁: 0 · 1 화면 왼쪽 · 오른쪽 2 아래(머리 위면 위). 필살 슛: 0 · 1 발의 왼쪽 · 오른쪽 2 발밑 */
  _rangeAt(i, cx, cy, bw, bh, w, h, u, R) {
    const gap = C.range.gap * u, side = bw > 0 ? bw / 2 + gap + w / 2 : w / 2 + 26 * u;
    const x = clamp(cx + (i === 0 ? -side : i === 1 ? side : 0), w / 2 + 6, this.W - w / 2 - 6);
    const y = clamp(i < 2 ? (bw > 0 ? cy : cy - h / 2) : cy + (this.gauge.side === 'up' ? -1 : 1) * (bw > 0 ? bh / 2 + gap + h / 2 : h / 2), h / 2 + 6, this.H - h / 2 - 6);
    R.x0 = x - w / 2; R.x1 = x + w / 2; R.y0 = y - h / 2; R.y1 = y + h / 2;
  }

  _rangeHits(R) { if (this.ballBox.on && overlap(R, this.ballBox) > 0) return true; for (const z of this.zones) if (overlap(R, z) > 0) return true; return false; }

  _rangePick(m, q, cx, cy, bw, bh, w, h, u) {
    const g = this._scr(q.x + (q.team === 0 ? 2 : -2), 0, q.z, this._rg), back = g.on && g.x < cx ? 1 : 0, R = this._rr, B = this._rb, F0 = this._rf, H0 = this._rh;
    const tip = bw > 0 && this.gaugeTip.tick >= 0 && m.tick - this.gaugeTip.tick <= GA.tipTicks;       // 첫 차지의 한 줄이 게이지 아래에 있다
    let best = 0, low = Infinity;
    for (let k = 0; k < 3; k++) {
      const i = bw > 0 ? (k === 0 ? back : k === 1 ? 1 - back : 2) : (k === 0 ? 2 : k === 1 ? back : 1 - back);
      if (i === 2 && tip) continue;
      this._rangeAt(i, cx, cy, bw, bh, w, h, u, R);
      let c = k * 60 * u + 3 * this._goalCover(R);
      if (i < 2 && bw > 0) { B.x0 = cx - bw / 2 - 2; B.x1 = cx + bw / 2 + 2; B.y0 = cy - bh / 2; B.y1 = cy + bh / 2; c += 20 * overlap(R, B); }      // 화면 끝에서 밀려 게이지에 얹히면 다른 쪽
      if (this.ballBox.on) c += 20 * overlap(R, this.ballBox);
      B.x0 = R.x0 - C.range.room * u; B.x1 = R.x1 + C.range.room * u; B.y0 = R.y0 - 4; B.y1 = R.y1 + 4;      // 선수가 달리는 동안 화면이 흐른다
      for (const z of this.zones) c += 6 * overlap(R, z) + 2 * overlap(B, z);
      for (const o of m.players) {
        if (o.id === q.id || o.state === 'out') continue;
        this._scr(o.x, 0, o.z, F0); this._scr(o.x, 1.8, o.z, H0);
        if (!F0.on && !H0.on) continue;
        const half = Math.abs(F0.y - H0.y) * 0.24; B.x0 = F0.x - half; B.x1 = F0.x + half; B.y0 = Math.min(F0.y, H0.y); B.y1 = Math.max(F0.y, H0.y);
        c += overlap(R, B);
      }
      if (c < low) { low = c; best = i; }
    }
    return best;
  }

  /** 갈래나 남은 힘이 달라졌을 때만 글과 색을 바꾼다. n < 0 = 보통 슛 */
  _rangeSay(zone, n) {
    const r = this.range, e = this.rangeEl;
    if (r.zone === zone && r.n === n) return;
    r.zone = zone; r.n = n;
    const word = t('cue.range.' + zone), text = n < 0 ? word : t('cue.range.sp', { zone: word, n });
    r.w = emOf(text);
    setText(this.rangeText, text);
    for (const z of ZONES) toggle(e, 'hud-r-' + z, z === zone);
    toggle(e, 'hud-r-sp', n >= 0);
    scaleTo(this.rangeFill, n < 0 ? C.range.fill[zone] : n / 100, 60);
  }

  // ── 패스 꼬리표 ──

  _passHint(m, p, alpha, play) {
    const P = this.pass;
    let kind = '';
    let live = false;
    const recent = P.tick >= 0 && m.tick - P.tick <= PH.holdTicks && P.by >= 0;
    const key = p && play ? pressedPass(m, p) : '';
    if (key) {
      live = true;
      if (key === 'lob') kind = P.kind === 'cross' ? 'cross' : 'lob';
      else if (key === 'through') kind = 'through';
      else if (this._touchOn()) kind = recent && P.by === p.id ? P.kind : 'ground';     // 길게 눌러 로빙 · 크로스가 나간 순간부터 그 이름
      else if (m.cfg && m.cfg.controlScheme === 'football') { const x = humanRec(m, p.team); kind = x && x.ha >= IN.passHoldTicks ? 'firm' : 'ground'; }
      else kind = recent && P.by === p.id ? P.kind : p.hold.a >= IN.passHoldTicks ? 'firm' : 'ground';
    }
    if (!live && recent) kind = P.kind;
    const by = live ? p.id : P.by;
    const q = (live || recent) && kind ? m.players[by] : null;
    const s = q ? this._at(q, PH.labelY, alpha, this._p) : null;
    const on = !!s && s.on && this._grant();
    toggle(this.passEl, 'hud-hidden', !on);
    if (!on) return;
    setText(this.passEl, t(PASS_KEYS[kind] || 'hint.pass'));
    if (this.passKind !== kind) this.passEl.dataset.kind = this.passKind = kind;
    const f = this._at(q, 0, alpha, this._pf), dx = 46 * this.scale;
    const y = (s.y + f.y) / 2;
    const k = this.ctx.chars && this.ctx.chars.markers && this.ctx.chars.markers.list, low = !!(k && k[by] && k[by].me);      // 도전 모드의 내 선수는 머리 위에 늘 이름표가 있다: 몸 옆이 먼저
    const a = low ? y : s.y, b = low ? s.y : y;
    this._place(this.passEl, [f.x + dx, a, f.x - dx, a, f.x + dx, b, f.x - dx, b]);
  }

  // ── 받을 동료 (PLAY3 2.9): 머리 위 표시 · 화면 밖 화살표 ──

  _target(m, p, alpha, head) {
    const U = this.cue, K = C.pass;
    passCue(m, U.pass);
    const r = U.pass.to >= 0 ? m.players[U.pass.to] : null;
    U.glide.step(m.tick | 0, r ? r.id : -1, r ? r.px + (r.x - r.px) * alpha : 0, r ? r.pz + (r.z - r.pz) * alpha : 0);
    const s = r ? this._scr(U.glide.x, K.markY, U.glide.z, this._r) : null;
    const strong = U.pass.strong;
    const mk = strong ? K.markStrong : K.markFaint, k = Math.max(strong ? 0.92 : 0.85, this.scale);
    const w = mk[0] * k, h = mk[1] * k;
    let show = !!s && s.on && !(head && p && r.id === p.id);
    if (show && this.ballBox.on) {                   // 표시의 꼭짓점이 선수를 가리키므로 옮기지 못한다: 공이 지나는 동안만 비운다
      const R = this._pr;
      R.x0 = s.x - w / 2; R.x1 = s.x + w / 2; R.y0 = s.y - h; R.y1 = s.y;
      if (overlap(R, this.ballBox) > 0) show = false;
    }
    toggle(this.recvEl, 'hud-hidden', !show);
    if (!show || !strong) this.bobT = -1;
    if (show) {
      // 또렷한 표시의 들썩임(0.3초에 4u 오르고 0.3초에 내린다)은 자리에 더한다: 옮기는 칸 안에서 CSS 애니메이션이 돌면 브라우저가 그림마다 그 규칙을 다시 맞춘다
      const now = strong ? performance.now() : 0;
      if (strong && this.bobT < 0) this.bobT = now;
      moveTo(this.recvEl, s.x, strong ? s.y - 2 * (this.hud.u || 1) * (1 - Math.cos((Math.PI * (now - this.bobT)) / 300)) : s.y);
      setStyle(this.recvTri, 'width', px(w)); setStyle(this.recvTri, 'height', px(h));
      toggle(this.recvEl, 'hud-strong', strong);
    }
    this._edge(m, p, r, alpha, strong);
    this._mates(m, p, alpha, r ? r.id : -1);
  }

  _edge(m, p, r, alpha, strong) {
    const s = r ? this._at(r, 1, alpha, this._e) : null;
    const off = !!s && !s.on && !staged(m);      // 받을 사람이 나일 때도: 공이 갈 곳이 화면 밖이면 가리킨다
    this.edgeOn = off;
    toggle(this.edgeEl, 'hud-hidden', !off);
    if (!off) return;
    const at = this._edgeSpot(s, 20, this._es), bx = at.x, by = at.y;
    const a = Math.atan2(s.y - by, s.x - bx);
    moveTo(this.edgeEl, bx, by);
    setStyle(this.edgeTri, 'transform', `translate(-50%, -50%) rotate(${Math.round((a * 180) / Math.PI)}deg)`);
    toggle(this.edgeEl, 'hud-strong', strong);
    const num = !!p && p.id !== r.id && this._grant();
    toggle(this.edgeNum, 'hud-hidden', !num);
    if (!num) return;
    const txt = t('cue.dist', { n: Math.max(1, Math.round(Math.hypot(r.x - p.x, r.z - p.z))) });
    setText(this.edgeNum, txt);
    // 거리 판은 화살표의 뒤에, 닿지 않게 (판이 가로로 길어 옆으로는 더 물러난다)
    const U = this.hud.u || 1, ca = Math.cos(a), sa = Math.sin(a), hw = (txt.length * 0.55 * Math.max(13, 14 * U) + 12 * U) / 2, hh = Math.max(9, 9.5 * U);
    const back = (strong ? Math.max(13, 14.5 * U) : Math.max(10, 11 * U)) + 3 * U + Math.min(hw / Math.max(0.01, Math.abs(ca)), hh / Math.max(0.01, Math.abs(sa)));
    setStyle(this.edgeNum, 'transform', `translate(-50%, -50%) translate(${px(-ca * back)}, ${px(-sa * back)})`);
  }

  /** 화면 밖의 다른 동료: 내가 공을 가진 동안만, 가까운 둘까지, 작은 화살표로 (글자 없음). 화면에 드는 순간 걷힌다. 화면 밖의 나는 노란 화살표 */
  _mates(m, p, alpha, to) {
    const K = MATE, on = !!p && p.hasBall && m.phase === 'play' && !staged(m) && !m.goalScene && !(p.state === 'charge' && p.sub === 'shot');
    let a = null, b = null, ga = K.far, gb = K.far;
    if (on) for (const q of m.players) {
      if (q.team !== p.team || q.isGK || q.id === p.id || q.id === to || q.state === 'out') { this.mateAge[q.id] = 0; continue; }
      const g = Math.hypot(q.x - p.x, q.z - p.z);
      const s = g < K.far ? this._at(q, 1, alpha, this._e2) : null;
      this.mateAge[q.id] = s && !s.on ? (this.mateAge[q.id] || 0) + 1 : 0;
      if (this.mateAge[q.id] < K.wait) continue;
      if (g < ga) { b = a; gb = ga; a = q; ga = g; } else if (g < gb) { b = q; gb = g; }
    }
    if (p && !p.hasBall && p.id !== to && m.phase === 'play' && !staged(m) && !m.goalScene) {      // 공 없는 내 선수가 화면 밖이면 어디 있는지 가리킨다
      this.mateAge[p.id] = this._at(p, 1, alpha, this._e2).on ? 0 : (this.mateAge[p.id] || 0) + 1;
      if (this.mateAge[p.id] >= K.wait) a = p;
    }
    const U = this.hud.u || 1, near = K.apart * U;
    let lx = -1e9, ly = -1e9;
    for (let i = 0; i < 2; i++) {
      const e = this.mateEls[i], q = i ? b : a;
      let show = !!q;
      if (show) {
        const s = this._at(q, 1, alpha, this._e2), at = this._edgeSpot(s, 12, this._es2);
        const E = this._es;
        if ((this.edgeOn && E && Math.hypot(E.x - at.x, E.y - at.y) < near) || Math.hypot(lx - at.x, ly - at.y) < near) show = false;      // 같은 쪽이면 하나로
        else { lx = at.x; ly = at.y; setStyle(e, 'transform', `translate(${px(at.x)}, ${px(at.y)}) rotate(${Math.round((Math.atan2(s.y - at.y, s.x - at.x) * 180) / Math.PI)}deg)`); }
      }
      toggle(e, 'hud-hidden', !show);
      toggle(e, 'hud-me', q === p);
    }
  }

  /** 화면 밖의 점 s 를 가리킬 가장자리의 자리 → out { x, y }. half = 화살표의 반지름(720 기준 px) */
  _edgeSpot(s, radius, out) {
    const E = C.pass.edge;
    const W = this.W, H = this.H, k = this.scale;
    const x0 = E.inset * k, x1 = W - E.inset * k, y0 = E.top * k, y1 = H - E.bottom * k;
    const cx = W / 2, cy = H / 2, dx = s.x - cx, dy = s.y - cy;
    const u = Math.min(dx > 0 ? (x1 - cx) / dx : dx < 0 ? (x0 - cx) / dx : 1e9, dy > 0 ? (y1 - cy) / dy : dy < 0 ? (y0 - cy) / dy : 1e9);
    const ex = clamp(cx + dx * u, x0, x1), ey = clamp(cy + dy * u, y0, y1);
    // 판 · 터치 단추 무리 · 공 · 골문에 걸리면 화면 둘레를 따라 비켜선다 (o = 왼쪽 위 모서리부터 시계 방향으로 잰 둘레)
    const w = x1 - x0, h = y1 - y0, L = 2 * (w + h);
    const o = ey <= y0 + 0.5 ? ex - x0 : ex >= x1 - 0.5 ? w + ey - y0 : ey >= y1 - 0.5 ? w + h + x1 - ex : 2 * w + h + y1 - ey;
    const half = radius * k, step = 16 * k, g = E.gap * k, R = this._pr;
    let bx = ex, by = ey, bestC = Infinity;
    for (let i = 0; i <= 60; i++) {
      const d = ((i + 1) >> 1) * step * (i & 1 ? -1 : 1);
      const v = (((o + d) % L) + L) % L;
      const x = v < w ? x0 + v : v < w + h ? x1 : v < 2 * w + h ? x1 - (v - w - h) : x0;
      const y = v < w ? y0 : v < w + h ? y0 + (v - w) : v < 2 * w + h ? y1 : y1 - (v - 2 * w - h);
      // 화살표와 안쪽의 거리 글자까지
      const ix = x <= x0 ? 1 : x >= x1 ? -1 : 0, iy = y <= y0 ? 1 : y >= y1 ? -1 : 0;
      R.x0 = x - half + Math.min(0, ix) * 1.6 * g; R.x1 = x + half + Math.max(0, ix) * 1.6 * g;
      R.y0 = y - half + Math.min(0, iy) * g; R.y1 = y + half + Math.max(0, iy) * g;
      const far = Math.abs(d) * 0.5;
      let c = far + this._goalCover(R) * 4;
      if (this.ballBox.on) c += overlap(R, this.ballBox) * 8;
      for (const z of this.zones) c += overlap(R, z) * 4;
      if (this.padBox) c += overlap(R, this.padBox) * 2;
      if (c < bestC) { bestC = c; bx = x; by = y; }
      if (c <= far || far > bestC) break;
    }
    out.x = bx; out.y = by;
    return out;
  }

  // ── 헤딩 창 (hint.hd · hdLo · hdHi) → 그리고 있으면 true ──

  _header(m, p, alpha) {
    const T = p ? m.teams[p.team] : null, h = T && T.hint;
    const D = C.header;
    const on = !!h && h.hd >= 0 && h.hd <= D.showFrom && m.phase === 'play' && !m.cine;
    const s = on ? this._at(p, ((p.d && p.d.height) || 1.8) + D.headLift, alpha, this._hd) : null;
    const show = !!s && s.on;
    toggle(this.headEl, 'hud-hidden', !show);
    toggle(this.headCap.box, 'hud-hidden', !show);
    if (!show) return false;
    const touch = this._touchOn();
    const k = Math.max(0.9, this.scale) * (touch ? D.touchScale : 1);
    const rad = (n) => (D.base + D.perTick * n) * k;
    const now = h.hd >= h.hdLo && h.hd <= h.hdHi;
    const r1 = rad(h.hdHi), r0 = rad(h.hdLo), r = rad(h.hd);
    moveTo(this.headEl, s.x, s.y);
    setStyle(this.headEl, 'opacity', now ? '1' : h.hd < D.press ? '0.35' : String(D.faint));
    setStyle(this.headBand, 'width', px(r1 * 2)); setStyle(this.headBand, 'height', px(r1 * 2));
    setStyle(this.headBand, 'borderWidth', px(r1 - r0));
    setStyle(this.headRing, 'width', px(r * 2)); setStyle(this.headRing, 'height', px(r * 2));
    toggle(this.headEl, 'hud-now', now);
    this._chipCaps(this.headCap, this._device(), this._actCaps('shoot', this._device()));
    const txt = this._grant();
    setText(this.headCap.label, txt ? t('hint.header') : '');
    toggle(this.headCap.box, 'hud-now', now);
    const gx = r1 + 26 * k;
    this._place(this.headCap.box, [s.x + gx + (txt ? 14 * k : 0), s.y, s.x - gx - (txt ? 14 * k : 0), s.y, s.x, s.y - r1 - 20 * k]);
    return true;
  }

  // ── 태클 단추 (hint.tk · tkBy) ──

  _tackle(m, alpha) {
    const Q = tackleCue(m, this.cue.tackle), K = C.tackle;
    const q = Q.to >= 0 ? m.players[Q.to] : null;
    const s = q ? this._at(q, K.labelY, alpha, this._tk) : null;
    const hot = Q.level === 2, dev = this._device();
    const word = !!s && s.on && hot && this._grant();      // 터치는 단추에 글자가 없으니 닿을 때 이름만 (다가가는 동안은 단추의 금빛 테가 말한다)
    const show = !!s && s.on && (word || dev !== 'touch');
    toggle(this.tackEl.box, 'hud-hidden', !show);
    if (!show) return;
    this._chipCaps(this.tackEl, dev, this._actCaps(Q.by, dev));
    setText(this.tackEl.label, word ? t('hint.' + Q.by) : '');
    toggle(this.tackEl.box, 'hud-now', hot);
    if (this.tackBy !== Q.by || this.tackDev !== dev || this.tackWord !== word) { this.tackBy = Q.by; this.tackDev = dev; this.tackWord = word; this.tackEl.box.__key = Q.by + dev + word; }
    const f = this._at(q, 0, alpha, this._tf), k = this.scale;
    const mid = (s.y + f.y) / 2, dx = 56 * k;
    this._place(this.tackEl.box, [f.x, s.y, f.x + dx, mid, f.x - dx, mid, f.x, f.y + 34 * k]);
  }

  // ── 필살기: 켜짐 · 거부 까닭 · 거리 (hint.dOk · dWhy · dDist 와 specialDenied 만 읽는다) ──

  _specialState(m, p) {
    const T = p ? m.teams[p.team] : null, h = T && T.hint, S = this.sp;
    const dt = S.tick < 0 ? 1 : clamp(m.tick - S.tick, 0, 8);
    S.tick = m.tick;
    const ready = !!h && (p.hasBall ? h.s === 'spShot' || h.s === 'spDribble' : !!h.dOk);
    if (ready && !S.ready) S.t0 = m.tick;
    S.ready = ready;
    const far = !!h && !p.hasBall && h.dWhy === 'range' && h.dDist > 0 && h.dDist <= C.special.farMax && m.phase === 'play' && !m.cine;
    S.far = far ? S.far + dt : 0;
    if (far) S.dist = h.dDist;
  }

  _denied(m, p, alpha, play) {
    const age = m.tick - this.deny.tick;
    const s = play && p && !staged(m) && age >= 0 && age < C.special.deniedTicks ? this._at(p, 0, alpha, this._dn) : null;
    const on = !!s && s.on && this._grant();
    toggle(this.denyEl, 'hud-hidden', !on);
    if (!on) return;
    setText(this.denyIn, t('cue.deny.' + this.deny.reason));
    toggle(this.denyIn, 'hud-shake', age < 12);
    const f = { x: s.x, y: s.y }, up = this._at(p, 2.6, alpha, this._dn), k = this.scale;
    const stay = this.denyAt === this.deny.tick;                      // 새 거절에만 자리를 고른다: 매 그림 다시 고르면 글이 좌우로 뛴다
    if (!stay) { this.denyAt = this.deny.tick; this.denyEl.__pick = -1; }
    this._place(this.denyEl, [f.x, f.y + 40 * k, f.x, up.y - 14 * k, f.x + 96 * k, f.y, f.x - 96 * k, f.y], stay);
  }

  /** 필살 수비의 기력은 있는데 상대가 멀다: 필살기 단추 곁에 거리와 '더 가까이' */
  _far(m, play) {
    const B = this.sBox;
    const on = play && !staged(m) && this.sp.far >= C.special.farDelay && !!B && m.tick - this.deny.tick >= C.special.deniedTicks && this._grant();
    toggle(this.farEl, 'hud-hidden', !on);
    if (!on) return;
    if (this.farN !== Math.round(this.sp.dist)) { this.farN = Math.round(this.sp.dist); setText(this.farEl, t('cue.far', { n: this.farN })); }
    this.farEl.__key = Math.round(this.sp.dist);
    const w = this.farEl.__w || 150, k = this.scale;           // 폭은 _place 가 글자가 바뀔 때만 잰다
    this._place(this.farEl, [B.x1 - w / 2, B.y0 - 18 * k, B.x0 - w / 2 - 8 * k, B.y0 + 12 * k, B.x1 - w / 2, B.y0 - 90 * k]);
  }

  // ── 체력 막대 ──

  _stamina(m, p, alpha, play) {
    const busy = !!(p && (p.sprinting || (p.stamina ?? STA_MAX) < STA_MAX - 0.5));
    if (busy) this.sta.lastBusy = m.tick;
    const show = !!p && play && !this.gauge.side && m.tick - this.sta.lastBusy <= ST.hideTicks;      // 게이지가 발밑에 서 있는 동안은 비킨다
    const f = show ? this._scr(p.px + (p.x - p.px) * alpha, 0, p.pz + (p.z - p.pz) * alpha, this._s) : null;
    const on = !!f && f.on;                                      // 한 번에 정한다: 켰다가 끄면 발이 화면 밖인 그림마다 모양을 두 번 센다
    toggle(this.staEl, 'hud-hidden', !on);
    if (!on) return;
    const scale = this.scale;
    const w = Math.max(ST.widthMin, ST.width720 * scale), h = Math.max(ST.heightMin, ST.height720 * scale);
    setStyle(this.staEl, 'width', px(w));
    setStyle(this.staEl, 'height', px(h));
    moveTo(this.staEl, f.x - w / 2, f.y + ST.offsetPx);
    scaleTo(this.staFill, clamp((p.stamina ?? STA_MAX) / STA_MAX, 0, 1), 40);
    toggle(this.staEl, 'hud-run', !!p.sprinting);
    toggle(this.staEl, 'hud-tired', !!p.exhausted);
  }

  // ── 첫 경기 안내 (POLISH_SPEC 5.4) ──

  /** 이번 경기에 꺼낼 줄: 사람이 장치로 하는 보통 경기에서, 해내지 못한 줄을 앞 경기의 것부터 넷까지. 안내를 벌써 끝낸 사람(tips.intro)에게는 나중에 생긴 두 줄을 한 경기에 하나씩.
   *  주소 tips=1 은 열 줄을 늘 차례대로(적지 않는다), tips=0 은 없음. 개발 바로 시작(auto=match — 시험 도구)은 tips=1 일 때만 */
  _tipsBegin() {
    const T = this.tips;
    T.on = false; T.last = -1; T.now = ''; T.age = 0; T.rest = TP.startTicks; T.waited = 0; T.off = 0; T.moved = 0; T.ran = 0; T.left = []; T.done = false;
    T.all = false; T.old = false; T.counted = false; T.level = 0; T.check = 0; T.hold = 0; T.rang = false; T.passBy = -1; T.spBy = -1; T.me = -1;
    for (const id in T.did) T.did[id] = false;
    if (this.tipCheck) toggle(this.tipCheck, 'hud-hidden', true);
    const m = this.hud.match;
    const p = this.ctx.params || {};
    const S = this.ctx.settings || {};
    if (!m || !m.cfg || p.tips === false) return;
    const humans = Array.isArray(m.cfg.humans) ? m.cfg.humans : [];
    T.team = humans.length ? humans[0].team : 0;
    const plain = humans.length > 0 && plainTeam(m, T.team);      // 필살기를 배운 선수가 없는 팀에게 필살기 줄은 없다
    const real = humans.some((h) => h && h.device && h.device !== 'script');
    const mode = m.cfg.mode || 'quick';
    if (!real || mode === 'practice' || mode === 'demo') return;
    if (p.tips === true) { T.on = T.all = true; T.left = TIP.order.filter((id) => id !== 'special' || !plain); return; }
    if (p.auto) return;
    const did = S.tips || {}, games = did.games | 0;
    if (games >= TIP.games.length) { if (!did.intro) this._tipSeen('intro'); return; }      // 셋째 경기까지 다 물었다
    if (did.intro) {
      T.old = true;
      T.left = TIP.late.filter((id) => !did[id]).slice(0, 1);
    } else {
      if (!did.view && S.camera && S.camera !== 'normal') this._tipSeen('view');            // 거리를 바꿔 본 사람은 안다
      for (T.level = games; T.level < TIP.games.length && !T.left.length; T.level++) T.left = [].concat(...TIP.games.slice(0, T.level + 1)).filter((id) => !did[id] && (id !== 'special' || !plain)).slice(0, TIP.max);
    }
    for (const id in T.did) T.did[id] = !!did[id];
    T.on = T.left.length > 0;
  }

  /** 사람이 해낸 일 → 그 줄 (사건은 cuelook_hud.js tips 의 표). 움직이기와 달리기는 _tips 가 틱으로 센다 */
  _tipEvent(ev, p, human) {
    const T = this.tips, mine = human || (ev.by >= 0 && ev.by === T.me);      // 패스를 찬 틱에 조종이 받는 동료로 넘어가면 찬 사람은 이미 내 선수가 아니다
    switch (ev.type) {
      case 'pass': if (p && p.team === T.team) T.passBy = mine ? ev.by : -1; break;
      case 'passDone':
        if (ev.by !== T.passBy) break;
        T.passBy = -1;
        this._tipDid('pass');
        if (ev.kind === 'cross' || ev.kind === 'through') this._tipDid(ev.kind);
        break;
      case 'shot':
        if (!mine) break;
        if (ev.band === 'perfect' || ev.grade === 'perfect') this._tipDid('shoot');
        if (ev.kind !== 'normal') this._tipDid('header');
        break;
      case 'steal': if (mine && (ev.how === 'slide' || ev.how === 'strike' || ev.how === 'barge')) this._tipDid('tackle'); break;
      case 'switchPlayer': if (ev.team === T.team && ev.auto === false) this._tipDid('switch'); break;
      case 'curve': if (mine) this._tipDid('curl'); break;
      case 'special': if (mine && ev.phase === 'windup') T.spBy = ev.by; break;      // 컴퓨터 동료도 필살 수비를 쓴다: 내가 시작한 것만 해낸 것이다
      case 'specialResult': if (ev.team === T.team && ev.by === T.spBy) this._tipDid('special'); break;
      case 'matchEnd': if (!T.all && !T.old && T.counted && T.level >= TIP.games.length) this._tipSeen('intro'); break;
      default: break;
    }
  }

  /** 줄 하나를 해냈다: 적어 두고, 화면에 서 있던 줄이면 체크를 채우고, 아직 뜨지 않은 줄이면 띄우지 않는다 */
  _tipDid(id) {
    const T = this.tips, here = T.now === id && T.age > 0;
    if (!T.on || T.check > 0 && here) return;
    if (!T.all) {
      if (T.did[id] || (T.old && !TIP.late.includes(id))) return;
      T.did[id] = true;
      this._tipSeen(id);
      if (!T.old && Object.values(T.did).every(Boolean)) this._tipSeen('intro');
    } else if (!here && id !== 'move') return;
    if (here) { T.check = TIP.check; T.hold = 0; T.rang = false; return; }
    if (T.now === id) this._tipNext();
    else T.left = T.left.filter((x) => x !== id);
  }

  /** 서 있던 줄을 거두고 다음 줄까지 쉰다 */
  _tipNext() {
    const T = this.tips, id = T.now;
    T.left = T.left.filter((x) => x !== id);
    T.now = ''; T.rest = TP.gapTicks; T.waited = 0; T.check = 0;
    toggle(this.tipCheck, 'hud-hidden', true);
  }

  /** 안내 판의 자리: 터치 단추와 스틱 사이의 가운데에 서고, 공이나 내 선수가 그 밑을 지나면 비친다 */
  _tipRoom(m) {
    const T = this.tips, e = this.tipEl, W = this.W, B = this.padBox;
    const x1 = B ? Math.min(W * 0.8, B.x0 - 12) : W * 0.77, x0 = B ? W * 0.19 : W * 0.23;
    if (T.x1 !== x1 || T.wide !== W) { T.x1 = x1; T.wide = W; T.w = 0; setStyle(e, 'left', px((x0 + x1) / 2)); setStyle(e, 'maxWidth', px(x1 - x0)); }
    if (!T.w || T.up !== this.lowText) { T.up = this.lowText; T.w = e.offsetWidth; T.h = e.offsetHeight; T.y = e.offsetTop; }
    const R = this._pr, pad = 6 * this.scale;
    R.x0 = (x0 + x1 - T.w) / 2 - pad; R.x1 = R.x0 + T.w + pad * 2; R.y0 = T.y - pad; R.y1 = T.y + T.h + pad;
    let see = this.ballBox.on && overlap(R, this.ballBox) > 0;
    const p = humanPlayer(m);
    if (!see && p) {
      const f = this._at(p, 0, 1, this._t0), h = this._at(p, 1.8, 1, this._t1), w = Math.abs(f.y - h.y) * 0.25;
      see = f.x + w > R.x0 && f.x - w < R.x1 && f.y > R.y0 && h.y < R.y1;
    }
    toggle(e, 'hud-see', see);
  }

  _tipText(id) {
    const device = this._device();
    const fb = this._fb();
    if (device === 'touch') return t('tip.' + id + (id === 'tackle' && !fb ? '.touch.classic' : '.touch'));
    let key = 'tip.' + id;
    if ((id === 'pass' || id === 'cross' || id === 'through') && !fb) key += '.classic';      // 옛 방식의 패드에는 로빙 · 스루 단추가 없다
    if ((id === 'switch' || id === 'tackle') && fb) key += '.football';
    return tk(key, device);
  }

  /** 지금 꺼낼 줄: 남은 것 가운데 첫 줄. 그 줄이 말하는 단추가 지금 화면에 없으면 맞는 다른 줄을 먼저, 그것도 없으면 '' (다음에 다시 본다). 너무 오래 기다렸으면 공과 상관없는 줄 */
  _tipPick(m) {
    const T = this.tips, first = T.left[0], b = m.ball, own = !!b && b.owner >= 0;
    const bound = (id) => TIP.ours.includes(id) || TIP.theirs.includes(id), fits = (id) => own && this._tipFits(m, id);
    if (!bound(first) || fits(first)) return first;
    return T.left.find((id) => bound(id) && fits(id)) || (T.waited >= TIP.wait ? T.left.find((id) => !bound(id)) || '' : '');
  }

  /** 그 줄이 지금 맞는가: 공격의 줄은 우리가, 수비의 줄은 상대가 공을 가진 동안 (공이 비어 있으면 그대로 둔다) */
  _tipFits(m, id) {
    const b = m.ball, own = b && b.owner >= 0 ? m.players[b.owner] : null;
    return !own || !(own.team === this.tips.team ? TIP.theirs : TIP.ours).includes(id);
  }

  /** 안내의 설정 한 칸. 값은 곧바로 바꾸고, 저장소에 쓰는 일은 공이 멎은 때로 미룬다 (경기가 도는 그림에서 저장하지 않는다) */
  _tipSeen(id, v = true) { const S = this.ctx.settings; if (this.ctx.save && S && S.tips && S.tips[id] !== v) { S.tips[id] = v; this.tipDirty = id; } }
  /** 다른 판이 낸 한 번뿐인 안내(기세)를 보았다고 적는다 */
  know(id) { this._tipSeen(id); }
  _tipFlush() { const id = this.tipDirty, S = this.ctx.settings; if (id) { this.tipDirty = ''; this.ctx.save.setSetting('tips.' + id, S.tips[id]); } }

  _tips(m, play) {
    const T = this.tips;
    if (!T.on) { toggle(this.tipEl, 'hud-hidden', true); return; }
    if (T.last < 0) T.last = m.tick;
    const dt = Math.max(0, m.tick - T.last);
    T.last = m.tick;
    const live = m.phase === 'play' && !special(m);
    const me = humanPlayer(m);
    T.me = me ? me.id : -1;
    if (T.moved < TIP.moved && me && Math.hypot(me.moveX || 0, me.moveZ || 0) > 0.3 && (T.moved += dt) >= TIP.moved) this._tipDid('move');
    if (T.ran < TIP.ran && me && me.sprinting && (T.ran += dt) >= TIP.ran) this._tipDid('sprint');
    if (T.done) { toggle(this.tipEl, 'hud-hidden', true); return; }
    if (T.check > 0) {                                                       // 해냈다: 글 앞의 체크가 차고 사라진다
      const can = m.phase === 'play' && !staged(m) && this._grant();
      if (can) {
        if (!T.rang) { T.rang = true; const au = this.ctx.audio; if (au && typeof au.play === 'function') au.play('prompt_ok', { ui: true }); }
        T.check -= dt;
      } else if ((T.hold += dt) > TIP.hold) T.check = 0;                     // 골이 났거나 연출이 길다: 조용히 거둔다
      if (T.check > 0) {
        toggle(this.tipEl, 'hud-hidden', !can);
        if (!can) return;
        toggle(this.tipCheck, 'hud-hidden', false);
        scaleTo(this.tipFill, clamp((TIP.check - T.check) / TIP.fill, 0, 1), 24);
        toggle(this.tipEl, 'hud-up', this.lowText);
        this._tipRoom(m);
        return;
      }
      this._tipNext();
    }
    // 공이 다른 팀으로 넘어가 맞지 않게 된 줄은 거둔다. 읽을 만큼 보였으면 본 것으로 치고, 아니면 접어 두었다가 공이 돌아오면 이어서 보인다 (한 줄은 한 경기에 한 번)
    T.off = T.now && !this._tipFits(m, T.now) ? T.off + dt : 0;
    const away = T.off > TIP.off;
    if (away && (T.age >= TIP.read || T.off > TIP.wait)) T.age = TIP.show;
    else if (away) T.held = true;
    if (live && !T.held) { if (T.now) T.age += dt; else if (T.rest > 0) T.rest -= dt; else T.waited += dt; }
    T.held = false;
    if (T.now && !T.all && T.age >= TIP.read && (T.old || T.now === 'view') && !T.did[T.now]) { T.did[T.now] = true; this._tipSeen(T.now); }      // 해낼 일이 없는 줄(카메라)과 벌써 끝낸 사람의 새 줄은 읽을 만큼 보이면 끝이다
    if (T.now && T.age >= TIP.show) this._tipNext();                         // 해내지 못했다: 적지 않으므로 다음 경기에 다시 나온다
    if (!T.left.length) {
      T.done = true;
      toggle(this.tipEl, 'hud-hidden', true);
      return;
    }
    let fresh = false;
    if (!T.now && T.rest <= 0 && live && play) { T.now = this._tipPick(m); T.age = 0; fresh = !!T.now; }
    let showing = !!T.now && play && live;
    if (away) showing = false;
    if (showing && !this._grant()) { showing = false; T.held = true; }       // 다른 글자가 둘이면 비켜서고, 그동안 시계를 멈춘다
    if (fresh) {
      if (!T.counted) { T.counted = true; if (!T.all) this._tipSeen('games', T.old ? ((this.ctx.settings.tips || {}).games | 0) + 1 : T.level); }      // 안내가 나온 경기의 수
      setText(this.tipText, this._tipText(T.now));
      this.tipEl.dataset.tip = T.now;
      this.tipEl.classList.remove('hud-tip-in');
      void this.tipEl.offsetWidth;
      this.tipEl.classList.add('hud-tip-in');
      T.w = 0;
    }
    toggle(this.tipEl, 'hud-hidden', !showing);
    if (!showing) return;
    toggle(this.tipEl, 'hud-up', this.lowText);
    this._tipRoom(m);
  }
}
