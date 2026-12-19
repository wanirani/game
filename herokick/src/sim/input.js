// src/sim/input.js — 입력 명령 (ARCHITECTURE 6장, 7장 1단계).
//
//   neutralInput()                    중립 명령 (8장 공개 API)
//   routeInputs(match, inputs)        7장 1단계: 사람의 명령을 6.3절의 "누가 받는가" 대로 나눠 주고 prev · hold · buf 를 갱신
//   latchAI(match)                    5단계 뒤: AI 가 채운 cmd 의 가장자리(누름 · 뗌)를 같은 규칙으로 찾는다
//   switchControl(match, team, id, auto, why)   조종 선수를 바꾼다 (switchPlayer 사건, why = button|owner|pass|defence|intercept|loose)
//   전환 버튼 · 자동 전환의 규칙은 switching.js (GAMEPLAY_SPEC §2)
//
// 뗌의 "누른 길이"는 match.core.pl[i].relA/relB/relS 에 두었다가 6단계가 쓴다.
// 사람 i 의 직전 버튼 비트(건너뛰기 · 타이밍 버튼의 가장자리)는 match.core.hprev[i], 동시 누름 대기는 match.core.chord[i].

import { BALANCE } from '../data/index.js';
import { emit, modsOf } from './events.js';
import { pressSwitch } from './switching.js';

const IN = BALANCE.input;
const OT_TICKS = BALANCE.pass.oneTouch.bufferTicks;
const BITS = { a: 1, b: 2, c: 4, s: 8, ult: 16, sprint: 32, switch: 64 };
const SKIPPABLE = { intro: BALANCE.match.intro.skipAfter, goal: BALANCE.match.goal.skipAfter, halftime: BALANCE.match.halftime.skipAfter };

export function neutralInput() {
  return { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false };
}

function bitsOf(c) {
  return (c.a ? 1 : 0) | (c.b ? 2 : 0) | (c.c ? 4 : 0) | (c.s ? 8 : 0) | (c.ult ? 16 : 0) | (c.sprint ? 32 : 0) | (c.switch ? 64 : 0);
}

/** 들어온 명령을 6.1절의 모양으로 (스틱 데드존 · 길이 1 상한, 불리언). 숫자가 아니면 0. */
function sanitize(input) {
  const c = neutralInput();
  if (!input || typeof input !== 'object') return c;
  let mx = Number.isFinite(input.mx) ? input.mx : 0;
  let mz = Number.isFinite(input.mz) ? input.mz : 0;
  const m = Math.hypot(mx, mz);
  if (m < IN.stickDeadzone) { mx = 0; mz = 0; } else if (m > 1) { mx /= m; mz /= m; }
  c.mx = mx; c.mz = mz;
  for (const k of ['a', 'b', 'c', 's', 'ult', 'sprint', 'switch']) c[k] = input[k] === true;
  return c;
}

function copyCmd(dst, src) {
  dst.mx = src.mx; dst.mz = src.mz;
  dst.a = src.a; dst.b = src.b; dst.c = src.c; dst.s = src.s;
  dst.ult = src.ult; dst.sprint = src.sprint; dst.switch = src.switch;
  if (dst.gk !== undefined) dst.gk = null;
  // passTo 는 AI 전용 (4장 Cmd): 사람이 조종을 넘겨받은 선수에게 AI 가 적어 둔 패스 대상이 남지 않게 지운다
  if (dst.passTo !== undefined) dst.passTo = -1;
}

/** 6.2절: 누름 · 누르고 있음 · 뗌 · 선입력. 선입력의 남은 틱은 실제 틱으로 준다. */
export function latch(match, p, cmd) {
  const pl = match.core.pl[p.id];
  const bits = bitsOf(cmd);
  const pressed = bits & ~p.prev;
  const released = p.prev & ~bits;
  const buf = p.buf;
  if (buf.a > 0) buf.a -= 1;
  if (buf.b > 0) buf.b -= 1;
  if (buf.c > 0) buf.c -= 1;
  if (buf.s > 0) buf.s -= 1;
  if (buf.ult > 0) buf.ult -= 1;
  if (pressed & BITS.a) buf.a = IN.bufferTicks;
  if (pressed & BITS.b) buf.b = IN.bufferTicks;
  if (pressed & BITS.c) buf.c = IN.bufferTicks;
  if (pressed & BITS.s) buf.s = IN.bufferTicks;
  if (pressed & BITS.ult) buf.ult = IN.bufferTicks;
  // 원터치 창 (GDD 6.3: 받기 직전 12틱 안의 A · B) — 선입력(10틱)과 길이가 달라 따로 센다
  if (pl.otA > 0) pl.otA -= 1;
  if (pl.otB > 0) pl.otB -= 1;
  if (pressed & BITS.a) pl.otA = OT_TICKS;
  // 상대가 공을 가진 동안 누른 B 는 태클이다: 공이 그 틱에 풀려 굴러와도 원터치 슛 창을 열지 않는다 (하프라인 원터치 슛 방지)
  if (pressed & BITS.b) { const b = match.ball; pl.otB = b.mode === 'owned' && b.owner >= 0 && match.players[b.owner].team !== p.team ? 0 : OT_TICKS; }
  if (released & BITS.a) pl.relA = p.hold.a;
  if (released & BITS.b) pl.relB = p.hold.b;
  if (released & BITS.s) pl.relS = p.hold.s;
  p.hold.a = cmd.a ? p.hold.a + 1 : 0;
  p.hold.b = cmd.b ? p.hold.b + 1 : 0;
  p.hold.c = cmd.c ? p.hold.c + 1 : 0;
  p.hold.s = cmd.s ? p.hold.s + 1 : 0;
  p.prev = bits;
  const m = Math.hypot(cmd.mx, cmd.mz);
  if (m >= IN.aimNeutral) { p.aimX = cmd.mx / m; p.aimZ = cmd.mz / m; pl.aimT = match.simTick; }
}

function clearPlayerInput(match, p) {
  copyCmd(p.cmd, NEUTRAL);
  p.prev = 0;
  p.hold.a = 0; p.hold.b = 0; p.hold.c = 0; p.hold.s = 0;
  p.buf.a = 0; p.buf.b = 0; p.buf.c = 0; p.buf.s = 0; p.buf.ult = 0;
  const pl = match.core.pl[p.id];
  pl.relA = 0; pl.relB = 0; pl.relS = 0;
  pl.otA = 0; pl.otB = 0;
  pl.aimT = -999;
}

const NEUTRAL = Object.freeze(neutralInput());

/** play 밖에서는 모든 명령을 버린다 (6.3절 5번, 선입력도 쌓이지 않는다). */
export function clearAllInputs(match) {
  for (const p of match.players) clearPlayerInput(match, p);
}

export function switchControl(match, team, id, auto, why) {
  const T = match.teams[team];
  if (T.human < 0 || T.ctrl === id) return false;
  const q = match.players[id];
  if (!q || q.team !== team || q.isGK || q.state === 'out') return false;
  const from = T.ctrl;
  if (from >= 0) { const old = match.players[from]; old.ctrl = -1; clearPlayerInput(match, old); }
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

/** 7장 1단계. */
export function routeInputs(match, inputs) {
  const core = match.core;
  const humans = match.cfg.humans;
  const play = match.phase === 'play';
  if (!play) clearAllInputs(match);
  for (let i = 0; i < humans.length; i++) {
    const team = humans[i].team;
    const T = match.teams[team];
    const cmd = sanitize(inputs ? inputs[i] : null);
    const bits = bitsOf(cmd);
    let pressed = bits & ~core.hprev[i];
    core.hprev[i] = bits;
    // 1. 건너뛸 수 있는 연출 단계
    const skipAfter = SKIPPABLE[match.phase];
    if (skipAfter !== undefined) {
      if ((pressed & (BITS.a | BITS.b | BITS.c | BITS.s | BITS.ult)) && match.phaseTick >= skipAfter && match.phaseLen > match.phaseTick) {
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
      const m = Math.hypot(cmd.mx, cmd.mz);
      if (m >= IN.aimNeutral) { c.aimX = cmd.mx / m; c.aimZ = cmd.mz / m; }
    }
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
    // 4. 우리 골키퍼가 공을 들었을 때: A 던지기 · B 길게 차기
    const gk = match.players[team * 5];
    if (gk.state === 'gkHold') {
      if (pressed & BITS.a) { core.gkReq[team] = 'throw'; cmd.a = false; }
      else if (pressed & BITS.b) { core.gkReq[team] = 'punt'; cmd.b = false; }
    }
    chord(match, i, team, cmd, pressed);
    // 6. 조종 선수의 상태 기계로. 전환은 세계가 도는 틱에만.
    // 전환 누름은 쿨다운 · 연출 정지(히트스톱) 동안 잠깐 맡아 두었다가 풀리는 틱에 쓴다 — 누름이 사라지지 않는다
    if (pressed & BITS.switch) T.swReq = IN.switchBufferTicks;
    if (T.swReq > 0) {
      if (T.switchCd <= 0 && !c) { T.swReq = 0; pressSwitch(match, team, cmd); } else T.swReq--;
    }
    const q = T.ctrl >= 0 ? match.players[T.ctrl] : p;
    if (!q) continue;
    copyCmd(q.cmd, cmd);
    latch(match, q, q.cmd);
    // 격돌 정지의 연타(쏜 쪽 A · 골키퍼 쪽 S)는 specials 가 hold 로 센다. 선입력으로는 쌓지 않는다 —
    // 쌓으면 격돌이 끝난 틱에 마지막 연타가 조종 선수의 패스 · 필살기로 새어 나간다(기력을 모르는 새 쓴다).
    if (c && c.kind === 'clash') { q.buf.a = 0; q.buf.s = 0; }
  }
}

/** 7장 5단계 뒤: ctrl === −1 인 선수의 cmd 를 같은 규칙으로 잠근다. */
export function latchAI(match) {
  for (const p of match.players) {
    if (p.ctrl >= 0) continue;
    latch(match, p, p.cmd);
  }
}
