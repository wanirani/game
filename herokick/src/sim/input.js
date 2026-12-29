// src/sim/input.js — 입력 명령 (ARCHITECTURE 6장, 7장 1단계).
//# allFunctionsCalledOnLoad
//
//   neutralInput()                    중립 명령 (8장 공개 API)
//   routeInputs(match, inputs)        7장 1단계: 사람의 명령을 6.3절의 "누가 받는가" 대로 나눠 주고 prev · hold · buf 를 갱신
//   latchAI(match)                    5단계 뒤: AI 가 채운 cmd 의 가장자리(누름 · 뗌)를 같은 규칙으로 찾는다
//   switchControl(match, team, id, auto, why)   조종 선수를 바꾼다 (switchPlayer 사건, why = button|owner|pass|defence|intercept|loose)
//   전환 버튼 · 자동 전환의 규칙은 switching.js (GAMEPLAY_SPEC §2)
//
// 뗌의 "누른 길이"는 match.core.pl[i].relA/relB/relS 에 두었다가 6단계가 쓴다.
// 사람 i 의 직전 버튼 비트(건너뛰기 · 타이밍 버튼의 가장자리)는 match.core.hprev[i], 동시 누름 대기는 match.core.chord[i].
// F-37 (FEEL_SPEC): 선입력 · 원터치 창은 그 선수의 개체 시간(inputDt: 정지 0 · 슬로 배율)만큼 줄고, 정지 틱에는 누른 길이 hold · ha · hl 이 늘지 않는다.
//
// 조작 방식 (FOOTBALL2_SPEC 부록 B.5): 입력 기록의 단추는 a · b · c · s · ult · sprint · switch 에 lob · through · mod1 · mod2 를 더한 것이다.
// 선수의 cmd(6단계가 읽는 말)는 예전 그대로 a · b · c · s · ult 이고, 여기서 프리셋 match.cfg.controlScheme 과 누른 틱의 상황으로 푼다.
//   'classic'(그 밖의 값 · 없음 포함)  a · b · c · s 가 그대로 간다 = 지금까지의 동작. lob · through 는 전용 패스 단추로만 더해진다.
//   'football'                           a = 패스, b = 슛, lob = 로빙 · 크로스, through = 스루. 누른 틱의 상황 contextOf() 로 뜻을 정하고 뗄 때까지 지킨다:
//       상황        a (패스)               b (슛)                lob                    through   mod2
//       공을 가짐   짧은 패스(길게 = 센)   슛 모으기              로빙 · 크로스(길이 = 거리)  스루      (슛 모으는 중 = 칩)
//       받을 공     원터치 패스            원터치 슛              받자마자 로빙            받자마자 스루
//       공중볼      헤딩 패스              헤딩 · 발리 슛          헤딩 패스
//       수비 · 흐른 공  선수 바꾸기          타격(달리며 = 어깨치기)  슬라이딩 태클                      선수 바꾸기
//       연타(격돌 · 넉다운 · 얼음)  A 연타   B 연타
//     궁극기는 ult 단추뿐이다 (S + A 동시 누름의 4틱 기다림이 없다). c = 회피 · 스핀(슛 모으는 중 = 감아차기), s = 필살기는 두 프리셋이 같다.
//     뜻은 누른 틱에 정해지므로 누르고 있는 동안 공 주인이 바뀌어도 다른 행동이 되지 않는다 (패스를 누른 채 뺏겨도 선수 바꾸기가 아니다).
//     조종 선수가 바뀌면 누르고 있던 단추는 뗄 때까지 아무 뜻도 없다.
//   두 프리셋 공통 (5.2): 슛을 모으는 중의 A = 칩슛(cmd.shotMod 'chip' — 조합 지연 없이, 그 A 는 뗄 때까지 삼킨다), 입력 기록의 shotMod(터치 밀기)는 그대로 전한다.
//     mod1 · mod2 를 누른 채면 core.pl[id].fbMod = 'curl' · 'chip' (뗄 때의 슛이 그 종류 — shoot.tickCharge).
//   전용 패스의 요청은 core.pl[id].fbK · fbH · fbT (shoot.js 의 buttonPass 가 찬다), 사람 i 의 단추 기록은 core.hx[i].
//   공을 가진 채 몸이 묶인 동안(슬라이딩 · 타격 · 어깨치기로 공을 딴 직후, 제 돌파 필살기 · 스핀)의 패스는 버리지 않는다 (N1): 요청은 묶인 동안 늙지 않고
//     풀리는 첫 틱에 찬다. classic 의 A 는 뗀 길이를 rqA 에 맡긴다(actions.startFromFree 가 relA 처럼 쓴다). 나중에 누른 다른 단추가 앞의 요청을 지운다 — holdRequest().

import { BALANCE } from '../data/index.js';
import { clamp, hyp2 } from '../core/math.js';
import { emit, modsOf } from './events.js';
import { slowScaleOf } from './time.js';
import { pressSwitch } from './switching.js';
import { goalSkipFrom } from './rules.js';
import { aerialNear, aerialMeet, crossArmable } from './shoot.js';
import { eatHeld, keeperHand, HAND } from './human_gk.js';

const IN = BALANCE.input;
const PB = IN.passButtons;
const TR = BALANCE.trap;
const OT_TICKS = BALANCE.pass.oneTouch.bufferTicks;
export const BITS = Object.freeze({ a: 1, b: 2, c: 4, s: 8, ult: 16, sprint: 32, switch: 64, lob: 128, through: 256, mod1: 512, mod2: 1024 });
const SKIP_BITS = BITS.a | BITS.b | BITS.c | BITS.s | BITS.ult | BITS.lob | BITS.through;
// 골 단계는 토막마다 다르다 (rules.goalSkipFrom)
const SKIPPABLE = { intro: BALANCE.match.intro.skipAfter, halftime: BALANCE.match.halftime.skipAfter };

export function neutralInput() {
  return {
    mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false,
    lob: false, through: false, mod1: false, mod2: false, shotMod: null,
  };
}

/** 단추 비트. 선수의 cmd 에는 lob · through · mod 가 없으므로(undefined) p.prev 는 예전과 같은 7비트다. */
function bitsOf(c) {
  return (c.a ? 1 : 0) | (c.b ? 2 : 0) | (c.c ? 4 : 0) | (c.s ? 8 : 0) | (c.ult ? 16 : 0) | (c.sprint ? 32 : 0) | (c.switch ? 64 : 0)
    | (c.lob ? 128 : 0) | (c.through ? 256 : 0) | (c.mod1 ? 512 : 0) | (c.mod2 ? 1024 : 0);
}

/** 들어온 명령을 6.1절의 모양으로 (스틱 데드존 · 길이 1 상한, 불리언). 숫자가 아니면 0. */
function sanitize(input) {
  const c = neutralInput();
  if (!input || typeof input !== 'object') return c;
  let mx = Number.isFinite(input.mx) ? input.mx : 0;
  let mz = Number.isFinite(input.mz) ? input.mz : 0;
  const m = hyp2(mx, mz);
  if (m < IN.stickDeadzone) { mx = 0; mz = 0; } else if (m > 1) { mx /= m; mz /= m; }
  c.mx = mx; c.mz = mz;
  c.a = input.a === true; c.b = input.b === true; c.c = input.c === true; c.s = input.s === true;
  c.ult = input.ult === true; c.sprint = input.sprint === true; c.switch = input.switch === true;
  c.lob = input.lob === true; c.through = input.through === true; c.mod1 = input.mod1 === true; c.mod2 = input.mod2 === true;
  c.shotMod = input.shotMod === 'chip' || input.shotMod === 'curl' ? input.shotMod : null;
  return c;
}

function copyCmd(dst, src) {
  dst.mx = src.mx; dst.mz = src.mz;
  dst.a = src.a; dst.b = src.b; dst.c = src.c; dst.s = src.s;
  dst.ult = src.ult; dst.sprint = src.sprint; dst.switch = src.switch;
  // shotMod(5.2)는 슛 차지가 쓸 때까지 남긴다(정지 틱에 온 누름이 사라지지 않게) — routeInputs 가 차지가 아니면 지운다. 쓰인 적 없는 cmd 에는 칸을 만들지 않는다
  if (src.shotMod) dst.shotMod = src.shotMod;
  if (dst.gk !== undefined) dst.gk = null;
  // passTo 는 AI 전용 (4장 Cmd): 사람이 조종을 넘겨받은 선수에게 AI 가 적어 둔 패스 대상이 남지 않게 지운다
  if (dst.passTo !== undefined) dst.passTo = -1;
}

/**
 * FEEL F-37: 이번 틱에 선수 p 가 움직일 개체 시간 — 정지(전역 히트스톱 · 컷인 · 그 선수의 국소 정지) 0, 슬로는 배율, 평소 1.
 * 입력 단계(7장 1단계)는 시간 단계(2 · 3단계)보다 앞이라 이번 틱에 걸릴 값을 time.js 와 같은 규칙으로 미리 본다 (상태만 읽는다 — 결정적).
 */
export function inputDt(match, p) {
  const c = match.cine;
  if (c && (c.t < c.len || match.cineQ.length > 0)) return 0;
  const time = match.time;
  if (time.hitStop > 0 || p.hitStop > 0) return 0;
  let ts = 1;
  const slows = time.slows;
  for (let i = 0; i < slows.length; i++) {
    const s = slows[i];
    if (s.ticks > 0 && s.except !== p.id) { const k = slowScaleOf(s); if (k < ts) ts = k; }
  }
  return ts;
}

/** 격돌 연출의 연타는 정지 중에도 hold 로 센다 (F-37 3번의 예외 — specials/clash.js 가 hold === 1 을 누름으로 센다) */
function clashCine(match) { const c = match.cine; return !!(c && c.kind === 'clash'); }

/**
 * 6.2절: 누름 · 누르고 있음 · 뗌 · 선입력.
 * F-37: 선입력 · 원터치 창의 남은 틱은 그 선수의 개체 시간 dt 만큼 준다 (정지 0 · 슬로 배율 — 소수는 그대로 쌓인다).
 * grow 가 거짓(정지 틱)이면 누르고 있는 길이 hold 가 늘지 않는다. 누름(0 → 1) · 뗌(→ 0, relA 등)은 그 틱에 그대로 기록하고,
 * 정지 중에 뗀 길이 relA · relB · relS 는 6단계가 도는 첫 틱(정지가 풀린 틱)까지 남는다 (actions.stepPlayer 가 ts 0 이면 지우지 않는다).
 */
export function latch(match, p, cmd, dt = 1, grow = true) {
  const pl = match.core.pl[p.id];
  const bits = bitsOf(cmd);
  const pressed = bits & ~p.prev;
  const released = p.prev & ~bits;
  const buf = p.buf;
  if (dt > 0) {
    if (buf.a > 0) buf.a = buf.a > dt ? buf.a - dt : 0;
    if (buf.b > 0) buf.b = buf.b > dt ? buf.b - dt : 0;
    if (buf.c > 0) buf.c = buf.c > dt ? buf.c - dt : 0;
    if (buf.s > 0) buf.s = buf.s > dt ? buf.s - dt : 0;
    if (buf.ult > 0) buf.ult = buf.ult > dt ? buf.ult - dt : 0;
    // 원터치 창 (GDD 6.3: 받기 직전 12틱 안의 A · B) — 선입력(10틱)과 길이가 달라 따로 센다
    if (pl.otA > 0) pl.otA = pl.otA > dt ? pl.otA - dt : 0;
    if (pl.otB > 0) pl.otB = pl.otB > dt ? pl.otB - dt : 0;
  }
  if (pressed & BITS.a) buf.a = IN.bufferTicks;
  if (pressed & BITS.b) buf.b = IN.bufferTicks;
  if (pressed & BITS.c) buf.c = IN.bufferTicks;
  if (pressed & BITS.s) buf.s = IN.bufferTicks;
  if (pressed & BITS.ult) buf.ult = IN.bufferTicks;
  if (pressed & BITS.a) pl.otA = OT_TICKS;
  // 상대가 공을 가진 동안 누른 B 는 태클이다: 공이 그 틱에 풀려 굴러와도 원터치 슛 창을 열지 않는다 (하프라인 원터치 슛 방지)
  if (pressed & BITS.b) { const b = match.ball; pl.otB = b.mode === 'owned' && b.owner >= 0 && match.players[b.owner].team !== p.team ? 0 : OT_TICKS; }
  if (released & BITS.a) pl.relA = p.hold.a;
  if (released & BITS.b) pl.relB = p.hold.b;
  if (released & BITS.s) pl.relS = p.hold.s;
  const hold = p.hold;
  hold.a = cmd.a ? (grow || hold.a === 0 ? hold.a + 1 : hold.a) : 0;
  hold.b = cmd.b ? (grow || hold.b === 0 ? hold.b + 1 : hold.b) : 0;
  hold.c = cmd.c ? (grow || hold.c === 0 ? hold.c + 1 : hold.c) : 0;
  hold.s = cmd.s ? (grow || hold.s === 0 ? hold.s + 1 : hold.s) : 0;
  p.prev = bits;
  const m = hyp2(cmd.mx, cmd.mz);
  if (m >= IN.aimNeutral) { p.aimX = cmd.mx / m; p.aimZ = cmd.mz / m; pl.aimT = match.simTick; }
}

export function clearPlayerInput(match, p) {
  copyCmd(p.cmd, NEUTRAL);
  p.prev = 0;
  p.hold.a = 0; p.hold.b = 0; p.hold.c = 0; p.hold.s = 0;
  p.buf.a = 0; p.buf.b = 0; p.buf.c = 0; p.buf.s = 0; p.buf.ult = 0;
  const pl = match.core.pl[p.id];
  pl.relA = 0; pl.relB = 0; pl.relS = 0;
  pl.otA = 0; pl.otB = 0;
  pl.aimT = -999;
  if (p.cmd.shotMod) p.cmd.shotMod = null;
  if (pl.fbK) pl.fbK = '';
  if (pl.fbP) pl.fbP = '';
  if (pl.fbMod) pl.fbMod = '';
  if (pl.rqA) pl.rqA = 0;
  if (pl.lkA) pl.lkA = false;
  if (pl.lkB) pl.lkB = false;
}

const NEUTRAL = Object.freeze(neutralInput());

/** play 밖에서는 모든 명령을 버린다 (6.3절 5번, 선입력도 쌓이지 않는다). */
export function clearAllInputs(match) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; clearPlayerInput(match, p); }
}

export function switchControl(match, team, id, auto, why) {
  const T = match.teams[team];
  if (T.human < 0 || T.ctrl === id) return false;
  const q = match.players[id];
  if (!q || q.team !== team || (q.isGK && match.core.mineGK !== true) || q.state === 'out') return false;          // 골키퍼는 골키퍼를 넘겨받는 경기에서만 (human_gk.js)
  const from = T.ctrl;
  if (from >= 0) { const old = match.players[from]; old.ctrl = -1; clearPlayerInput(match, old); if (match.core.ab === true) match.core.pl[from].abHT = -999; }          // 놓아 준 선수의 단추 이름표도 지운다
  T.ctrl = id;
  q.ctrl = T.human;
  emit(match, 'switchPlayer', { team, human: T.human, from, to: id, auto, why: why || (auto ? 'owner' : 'button') });
  if (auto) T.autoSwitchCd = IN.autoSwitchCooldownTicks;
  else T.switchCd = IN.switchCooldownTicks;
  return true;
}

/** S + A 동시 누름 (6.3절). 궁극기를 쓸 수 있을 때만 먼저 온 누름을 최대 ultimateChordTicks 틱 미룬다. */
function chord(match, i, team, cmd, pressed) {
  const core = match.core;
  const hint = match.teams[team].hint;
  const ch = core.chord[i];
  if (ch) {
    const partner = ch.btn === 'a' ? 's' : 'a';
    if (pressed & BITS[partner]) {
      core.chord[i] = null;
      cmd.ult = true; cmd.a = false; cmd.s = false;
      return;
    }
    ch.left -= 1;
    if (ch.left <= 0) { core.chord[i] = null; cmd[ch.btn] = true; return; }
    cmd[ch.btn] = false;
    return;
  }
  if (!hint || !hint.ult || cmd.ult) return;
  // 20.12절: 터치에는 궁극기 단추가 따로 있으므로 S · A 를 미루지 않는다 (S 가 4틱 늦게 나가지 않게)
  const human = match.cfg.humans[i];
  if (human && human.device === 'touch') return;
  const a = (pressed & BITS.a) !== 0;
  const s = (pressed & BITS.s) !== 0;
  if (a && s) { cmd.ult = true; cmd.a = false; cmd.s = false; return; }
  if (a || s) {
    const btn = a ? 'a' : 's';
    core.chord[i] = { btn, left: IN.ultimateChordTicks };
    cmd[btn] = false;
  }
}

// ── 조작 방식: 단추의 뜻 (부록 B.5) ─────────────────────────────────────────────

// 누른 틱의 상황
const CTX_DEF = 0;      // 수비 · 흐른 공 · 동료가 공을 가짐
const CTX_BALL = 1;     // 조종 선수가 공을 가짐 (슛 모으는 중 포함)
const CTX_EXPECT = 2;   // 공이 곧 발밑으로 온다 (동료의 패스 · 굴러오는 공)
const CTX_AIR = 3;      // 공중볼 (헤딩 · 발리 안내와 같은 조건)
const CTX_RAW = 4;      // 연타 (격돌 연출 · 넉다운 · 얼음)
// 누르고 있는 단추의 뜻 (core.hx[i].a · b · lob)
const M_NONE = 0;
const M_ACT = 1;        // 그 단추의 공격 행동 (패스 · 슛 · 로빙) — 뗄 때 · 누르는 동안 처리
const M_RAW = 2;        // classic 단추로 그대로 넘김 (a · lob → A, b → B)
const M_USED = 3;       // 누른 틱에 끝난 행동 (선수 바꾸기 · 타격 · 슬라이딩 · 칩슛) — 뗄 때까지 아무 일도 없다
const POST_STRIKE = 1; const POST_SLIDE = 2; const POST_OTA = 4; const POST_OTB = 8;
const CTX_BITS = BITS.a | BITS.b | BITS.lob | BITS.through | BITS.mod2;

/** 사람 i 의 단추 기록 (숫자만 — JSON 으로 저장된다). pid = 뜻을 정한 조종 선수, ha · hl = 누른 틱, eat = 삼키는 classic 비트, inj = 넣어 준 수비 선입력. */
function humanRec(core, i) {
  const list = core.hx || (core.hx = []);
  return list[i] || (list[i] = { pid: -1, a: 0, b: 0, lob: 0, ha: 0, hl: 0, eat: 0, inj: 0 });
}

function resetRec(core, i) {
  const x = core.hx && core.hx[i];
  if (!x) return;
  x.pid = -1; x.a = 0; x.b = 0; x.lob = 0; x.ha = 0; x.hl = 0; x.eat = 0; x.inj = 0;
}

/**
 * 공이 곧(원터치 창 안에) 이 선수의 발밑으로 오는가 — actions.js 의 expectingBall 과 같은 식(그 파일이 내보내지 않아 여기 둔다):
 * 동료가 이 선수에게 찬 패스가 날아가는 중이거나, 낮게 굴러오는 자유 공의 직선 경로가 원터치 창 안에 받는 반경을 지난다.
 */
function expecting(match, p) {
  const b = match.ball;
  if (b.mode !== 'free') return false;
  const pass = b.pass;
  if (pass && pass.to === p.id && pass.from >= 0 && match.players[pass.from].team === p.team) return true;
  if (b.y > TR.footMaxY) return false;
  const rx = b.x - p.x; const rz = b.z - p.z;
  const v2 = b.vx * b.vx + b.vz * b.vz;
  if (v2 < 1) return false;
  const t = clamp(-(rx * b.vx + rz * b.vz) / v2, 0, OT_TICKS / 60);
  return hyp2(rx + b.vx * t, rz + b.vz * t) <= TR.radius;
}

function contextOf(match, p) {
  const c = match.cine;
  if (c && c.kind === 'clash') return CTX_RAW;
  if (p.hasBall) return CTX_BALL;
  if (p.state === 'down' || p.state === 'stun') return CTX_RAW;
  // aerialMeet: 상태 기계가 이 누름을 곧바로 공중 동작으로 바꿀 자리가 있다 — 이때 슛을 '타격' 으로 풀면 헤딩 슛 대신 헤딩 패스가 나갔다
  if (p.state === 'aerial' || aerialNear(match, p) || crossArmable(match, p) || aerialMeet(match, p)) return CTX_AIR;
  return expecting(match, p) ? CTX_EXPECT : CTX_DEF;
}

function requestPass(match, pl, kind, hold) {
  pl.fbK = kind; pl.fbH = hold; pl.fbT = match.tick + PB.reqTicks; pl.fbN = 1;
}

/**
 * 단추를 푼다: cmd.a · cmd.b 를 classic 뜻으로 고쳐 쓰고, 전용 패스의 요청 · 전환 요청을 낸다. 돌려주는 값 = 잠금(latch) 뒤에 조종 선수에게
 * 넣어 줄 것(POST_*). football = 축구게임식(a · b · mod2 의 뜻까지), 아니면 lob · through 만. used = 이 틱에 골키퍼 던지기 · 차기로 쓴 단추.
 * grow = 조종 선수의 시간이 흐르는 틱인가 (F-37: 거짓이면 누른 길이 ha · hl 이 늘지 않는다).
 */
function resolveButtons(match, T, p, cmd, bits, pressed, x, football, used, grow) {
  let post = 0;
  if (used) {
    if (used & BITS.a) x.a = M_USED;
    if (used & BITS.b) x.b = M_USED;
    if (used & BITS.lob) x.lob = M_USED;
    pressed &= ~used;
  }
  const live = (pressed & CTX_BITS) !== 0 || x.a === M_ACT || x.b === M_ACT || x.lob === M_ACT;
  const ctx = live && p ? contextOf(match, p) : CTX_DEF;
  const pl = p ? match.core.pl[p.id] : null;
  const feet = ctx === CTX_BALL || ctx === CTX_EXPECT;
  if (football) {
    // ── 패스 (a)
    if (pressed & BITS.a) {
      if (ctx === CTX_RAW || ctx === CTX_AIR) x.a = M_RAW;
      else if (feet) { x.a = M_ACT; x.ha = 0; pl.fbP = 'ground'; if (ctx === CTX_EXPECT) post |= POST_OTA; }
      else { x.a = M_USED; T.swReq = IN.switchBufferTicks; }
    }
    if (x.a === M_ACT) {
      if (bits & BITS.a) {
        if (grow) x.ha += 1;            // F-37: 정지 틱에는 누른 길이가 늘지 않는다 (정지 중에 잠깐 누른 패스가 센 패스로 바뀌지 않게)
        if (x.ha >= IN.passHoldTicks && p && p.hasBall) { requestPass(match, pl, 'firm', x.ha); x.a = M_USED; }
      } else {
        if (p && feet) requestPass(match, pl, 'ground', x.ha);
        x.a = M_NONE;
      }
    } else if (!(bits & BITS.a)) x.a = M_NONE;
    cmd.a = x.a === M_RAW && (bits & BITS.a) !== 0;
    // ── 슛 (b): 공을 가졌거나 공중볼 · 연타일 때만 classic B 로 넘긴다 — 뺏긴 뒤까지 누르고 있어도 슬라이딩이 되지 않는다
    if (pressed & BITS.b) {
      if (ctx === CTX_DEF) { x.b = M_USED; post |= POST_STRIKE; }
      else { x.b = M_ACT; if (ctx === CTX_EXPECT) post |= POST_OTB; }
    }
    if (!(bits & BITS.b)) x.b = M_NONE;
    cmd.b = x.b === M_ACT && ctx !== CTX_DEF && ctx !== CTX_EXPECT;
    // ── 보조 단추 mod2: 수비 때는 선수 바꾸기
    if ((pressed & BITS.mod2) && (ctx === CTX_DEF || (ctx === CTX_RAW && !match.cine))) T.swReq = IN.switchBufferTicks;
  }
  // ── 로빙 · 크로스 (lob): 누른 길이 = 거리. 뗄 때(또는 hold[1] 틱) 요청
  if (pressed & BITS.lob) {
    if (feet) { x.lob = M_ACT; x.hl = 0; pl.fbP = 'lob'; }
    else if (ctx === CTX_AIR) x.lob = M_RAW;
    else { x.lob = M_USED; if (football && ctx === CTX_DEF) post |= POST_SLIDE; }
  }
  if (x.lob === M_ACT) {
    if (bits & BITS.lob) {
      if (grow) x.hl += 1;
      if (x.hl >= PB.lob.hold[1] && p && p.hasBall) { requestPass(match, pl, 'lob', x.hl); x.lob = M_USED; }
    } else {
      if (p && feet) requestPass(match, pl, 'lob', x.hl);
      x.lob = M_NONE;
    }
  } else if (!(bits & BITS.lob)) x.lob = M_NONE;
  if (x.lob === M_RAW && (bits & BITS.lob)) cmd.a = true;
  // ── 스루 (through): 누른 틱에 요청
  if ((pressed & BITS.through) && feet) { requestPass(match, pl, 'through', 0); pl.fbP = 'through'; }
  return post;
}

/** 공을 가진 채 몸이 묶인 상태: 이 동안 누른 패스는 풀리는 틱까지 살아 있다 (N1). 차는 중 · 슛 모으는 중 · 얼음은 아니다. */
const LOCKED = { slide: 1, strike: 1, barge: 1, special: 1, spin: 1, stagger: 1 };

/**
 * 묶인 동안의 단추 (N1). latch 뒤에 부른다. down = 이 틱에 눌린 선수 cmd 의 비트, grow = 시간이 흐르는 틱인가. fbN = 이 틱에 전용 패스의 요청이 새로 들어왔다.
 *   전용 패스의 요청 fbK 는 늙지 않는다. classic 의 A 는 묶인 동안 누르고 뗀 것만 rqA(누른 길이)로 맡는다 — 공을 따기 전에 누른 연타의 A 는 패스가 아니다.
 *   맡아 둔 동안 놓은 스틱의 방향도 늙지 않는다 (누를 때 밀고 있던 쪽으로 간다).
 *   나중에 누른 다른 단추(슛 · 스핀 · 필살기)가 요청을 지운다. 묶인 동안 누른 채 있는 B 는 풀리는 틱에 슛을 모으기 시작한다(lkB). 공을 잃으면 다 지운다.
 */
function holdRequest(match, q, pl, down, grow) {
  const req = pl.fbN === 1;
  if (req) pl.fbN = 0;
  const lock = q.hasBall && match.ball.mode === 'owned' && LOCKED[q.state] === 1;
  if (!lock) {
    if (!q.hasBall) { if (pl.rqA) pl.rqA = 0; if (pl.lkB) pl.lkB = false; }
    if (pl.lkA && !(q.prev & BITS.a)) pl.lkA = false;
    if (pl.lkB && !(q.prev & BITS.b)) pl.lkB = false;
    // F-37: 정지 틱에는 전용 패스 요청(fbT 까지 남음)도 줄지 않는다 — 정지 중에 누른 스루 · 로빙이 풀리기 전에 사라지지 않게
    if (!grow && pl.fbK) pl.fbT += 1;
    return;
  }
  if (req) { pl.rqA = 0; pl.lkA = false; pl.lkB = false; }
  else if (down & (BITS.b | BITS.c | BITS.s | BITS.ult)) { pl.fbK = ''; pl.rqA = 0; pl.lkA = false; pl.lkB = (down & BITS.b) !== 0; }
  else if (down & BITS.a) { pl.lkA = true; pl.lkB = false; pl.rqA = 0; }
  if (pl.lkA && !(q.prev & BITS.a)) { pl.rqA = Math.max(1, pl.relA); pl.lkA = false; pl.fbK = ''; }
  if (pl.lkB && !(q.prev & BITS.b)) pl.lkB = false;
  if (!pl.fbK && !pl.rqA) return;
  if (pl.fbK) pl.fbT += 1;
  const age = match.simTick - pl.aimT;
  if (age > 0 && age <= Math.max(IN.aimLatchTicks, (pl.fbK ? pl.fbH : pl.rqA) + 1)) pl.aimT += 1;
}

/** 7장 1단계. */
export function routeInputs(match, inputs) {
  const core = match.core;
  const humans = match.cfg.humans;
  const play = match.phase === 'play';
  const football = match.cfg.controlScheme === 'football';
  if (!play) clearAllInputs(match);
  for (let i = 0; i < humans.length; i++) {
    const team = humans[i].team;
    const T = match.teams[team];
    const cmd = sanitize(inputs ? inputs[i] : null);
    let bits = bitsOf(cmd);
    let pressed = bits & ~core.hprev[i];
    core.hprev[i] = bits;
    if (core.mineGK === true) bits = eatHeld(match, cmd, bits);          // 골키퍼를 넘겨받거나 놓은 틱에 누르고 있던 단추
    if (!play) resetRec(core, i);
    // 1. 건너뛸 수 있는 연출 단계
    const skipAfter = match.phase === 'goal' ? goalSkipFrom(match.phaseTick) : SKIPPABLE[match.phase];
    if (skipAfter !== undefined) {
      if ((pressed & SKIP_BITS) && match.phaseTick >= skipAfter && match.phaseLen > match.phaseTick) {
        emit(match, 'skip', { phase: match.phase });
        match.phaseLen = match.phaseTick;
      }
      continue;
    }
    if (!play) continue;
    const p = T.ctrl >= 0 ? match.players[T.ctrl] : null;
    // 2. 연출 정지: 시전자의 스틱이 조준. 버튼은 선입력으로 쌓인다 (격돌의 연타는 specials 가 hold 를 본다)
    const c = match.cine;
    if (c && c.kind === 'cutin' && c.by >= 0 && match.players[c.by].team === team && match.players[c.by].ctrl === T.human) {
      const m = hyp2(cmd.mx, cmd.mz);
      if (m >= IN.aimNeutral) { c.aimX = cmd.mx / m; c.aimZ = cmd.mz / m; }
    }
    // 필살기의 결과를 보여 주는 중: 새로 누른 단추를 적어 둔다 (건너뛰기 — specials/common.js 의 tickShow). 단추는 그대로 제 일도 한다
    if ((pressed & SKIP_BITS) && match.spx && match.spx.show) match.spx.show.tap = true;
    // 선방 다시 보기의 창(specials/saveview.js)도 날것의 누름으로 센다: 축구게임식의 A · B 는 선수의 hold 에 남지 않는다. 창 동안 우리 골키퍼의 던지기 · 차기로는 쓰지 않는다
    const view = !!c && c.kind === 'replay';
    if (view && (pressed & SKIP_BITS)) c.data.tap = true;
    // 3. 타이밍 버튼
    const pr = match.prompt;
    if (pr && pr.team === team && pr.pressed === -1 && (pressed & BITS.s)) {
      modsOf(match).specials.promptPress(match, team);
      core.eatS[i] = true;
    }
    // 타이밍 버튼에 쓴 S 는 뗄 때까지 조종 선수에게 넘기지 않는다 — 누른 채로 있으면 다음 틱에 새 누름으로 잡혀
    // 필드 선수의 필살 수비(기력)로 새어 나간다. 동시 누름(S+A) 대기에도 넣지 않는다.
    if (core.eatS[i]) {
      if (cmd.s) { cmd.s = false; pressed &= ~BITS.s; } else core.eatS[i] = false;
    }
    // 4. 우리 골키퍼가 공을 들었을 때: A 던지기 · B 길게 차기 (로빙 단추도 길게 차기).
    //    필살 슛을 막 잡았으면 결과를 보여 주는 동안과 calmTicks 까지는 받지 않는다: 힘겨루기의 마지막 연타가 '잡아냈다!' 바로 뒤에 공을 내던졌다
    const gk = match.players[team * 5];
    let used = 0;
    const calm = gk.state === 'gkHold' && gk.act.calm > 0 && (gk.stateTick < gk.act.calm || !!(match.spx && match.spx.show));
    if (calm || (core.mineGK === true && gk.state === 'gkHold' && gk.stateTick < HAND.swallow)) {          // 몸을 던지던 손가락이 막 잡은 공을 내던지지 않게
      if (pressed & BITS.a) { cmd.a = false; used = BITS.a; } else if (pressed & BITS.b) { cmd.b = false; used = BITS.b; }
    } else if (gk.state === 'gkHold' && !view) {
      if (pressed & BITS.a) { core.gkReq[team] = 'throw'; cmd.a = false; used = BITS.a; }
      else if (pressed & BITS.b) { core.gkReq[team] = 'punt'; cmd.b = false; used = BITS.b; }
      else if (pressed & BITS.lob) { core.gkReq[team] = 'punt'; used = BITS.lob; }
    }
    // 골키퍼를 쥐고 있다 (GROW_SPEC 5.3): 스틱과 단추는 human_gk.js 가 적어 두고 thinkAI 때 쓴다. 전환 단추만 여기서. 격돌의 연타는 아래의 길로 간다
    if (core.mineGK === true && p && p.isGK && !clashCine(match)) {
      keeperHand(match, cmd, bits, pressed & ~used);
      if (pressed & (football ? BITS.switch | BITS.mod2 : BITS.switch)) T.swReq = IN.switchBufferTicks;
      if (T.swReq > 0) { if (T.switchCd <= 0 && !c) { T.swReq = 0; pressSwitch(match, team, cmd); } else T.swReq--; }
      resetRec(core, i); core.chord[i] = null;
      continue;
    }
    // 5. 단추의 뜻 (머리말). 사람의 단추 기록은 조종 선수가 바뀌면 버린다
    const x = humanRec(core, i);
    const pid = p ? p.id : -1;
    const dtP = p ? inputDt(match, p) : 1;
    const growP = dtP > 0 || clashCine(match);
    if (x.pid !== pid) {
      x.pid = pid; x.ha = 0; x.hl = 0; x.inj = 0;
      if (x.a) x.a = M_USED;
      if (x.b) x.b = M_USED;
      if (x.lob) x.lob = M_USED;
    }
    // 넣어 준 수비 선입력(타격 · 슬라이딩)이 남은 채 공을 갖게 됐으면 지운다 — 슛 · 패스로 바뀌지 않게
    if (x.inj) {
      if (!p || (p.buf.a <= 0 && p.buf.b <= 0)) x.inj = 0;
      else if (p.hasBall) { if (x.inj & POST_STRIKE) p.buf.a = 0; if (x.inj & POST_SLIDE) p.buf.b = 0; x.inj = 0; }
    }
    // 슛을 모으는 중의 A = 칩슛 (5.2 — 조합 지연 없이). 그 A 는 뗄 때까지 삼킨다
    if (x.eat) { if (cmd.a) { cmd.a = false; pressed &= ~BITS.a; } else x.eat = 0; }
    if ((pressed & BITS.a) && !(used & BITS.a) && p && p.state === 'charge' && p.sub === 'shot') {
      cmd.shotMod = 'chip'; cmd.a = false; pressed &= ~BITS.a; x.eat = BITS.a;
    }
    let post = 0;
    if (football) post = resolveButtons(match, T, p, cmd, x.eat ? bits & ~BITS.a : bits, pressed, x, true, used, growP);
    else {
      chord(match, i, team, cmd, pressed);
      if ((bits & (BITS.lob | BITS.through)) || x.lob) post = resolveButtons(match, T, p, cmd, bits, pressed, x, false, used, growP);
    }
    // 6. 조종 선수의 상태 기계로. 전환은 세계가 도는 틱에만.
    // 전환 누름은 쿨다운 · 연출 정지(히트스톱) 동안 잠깐 맡아 두었다가 풀리는 틱에 쓴다 — 누름이 사라지지 않는다
    if (pressed & BITS.switch) T.swReq = IN.switchBufferTicks;
    if (T.swReq > 0) {
      if (T.switchCd <= 0 && !c) { T.swReq = 0; pressSwitch(match, team, cmd); } else T.swReq--;
    }
    const q = T.ctrl >= 0 ? match.players[T.ctrl] : p;
    if (!q) continue;
    copyCmd(q.cmd, cmd);
    const dtQ = q === p ? dtP : inputDt(match, q);
    const growQ = q === p ? growP : dtQ > 0 || clashCine(match);
    const before = q.prev;
    latch(match, q, q.cmd, dtQ, growQ);
    // 격돌 정지의 연타(쏜 쪽 A · 골키퍼 쪽 S)는 specials 가 hold 로 센다. 선입력으로는 쌓지 않는다 —
    // 쌓으면 격돌이 끝난 틱에 마지막 연타가 조종 선수의 패스 · 필살기로 새어 나간다(기력을 모르는 새 쓴다).
    if (c && c.kind === 'clash') { q.buf.a = 0; q.buf.s = 0; }
    // 우리 팀의 컷인을 보는 동안 누른 필살기는 맡아 두지 않는다 (컷인이 끝난 틱에 거절 글만 뜬다). 상대의 컷인에 맞서는 누름은 남긴다
    if (c && c.kind === 'cutin' && c.team === team) { q.buf.s = 0; q.buf.ult = 0; }
    const plq = core.pl[q.id];
    holdRequest(match, q, plq, q.prev & ~before, growQ);
    const charging = q.state === 'charge' && (q.sub === 'shot' || (core.own === true && q.sub === 'special'));      // 필살 슛을 모으는 동안의 감아차기 손짓은 필살 돌파다 (shoot.tickCharge, GROW_SPEC 3.2)
    if (q.cmd.shotMod && !charging) q.cmd.shotMod = null;
    // 보조 단추 (mod2 = 칩, mod1 = 감아차기): 누르고 있는 동안 — 칸은 처음 쓸 때 만든다
    const mod = cmd.mod2 ? 'chip' : cmd.mod1 ? 'curl' : '';
    if (mod || plq.fbMod) plq.fbMod = mod;
    if (post) {
      // 수비 행동은 선입력으로 넣는다 (6단계의 자유 상태가 타격 · 어깨치기 · 슬라이딩으로 쓴다). 원터치 창은 받을 공을 기다리는 누름에
      if (post & POST_STRIKE) { q.buf.a = IN.bufferTicks; x.inj |= POST_STRIKE; }
      if (post & POST_SLIDE) { q.buf.b = IN.bufferTicks; x.inj |= POST_SLIDE; }
      if (post & POST_OTA) plq.otA = OT_TICKS;
      if (post & POST_OTB) plq.otB = OT_TICKS;
    }
  }
}

/** 7장 5단계 뒤: ctrl === −1 인 선수의 cmd 를 같은 규칙으로 잠근다. */
export function latchAI(match) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.ctrl >= 0 && !(p.isGK && match.core.mineGK === true)) continue;
    // 이 자리는 시간 단계 뒤라 p.ts 가 이번 틱의 값이다 (F-37 4번: AI 도 같은 규칙)
    latch(match, p, p.cmd, p.ts, p.ts > 0 || clashCine(match));
  }
}
