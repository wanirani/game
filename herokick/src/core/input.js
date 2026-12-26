// src/core/input.js — 키보드 · 게임패드 · 터치 · 대본 입력 (ARCHITECTURE 11.2 · 6장).
//# allFunctionsCalledOnLoad
// sample(device) 가 step 직전에 6.1절의 Command 를 만든다. 짧은 탭(두 sample 사이에 눌렀다 뗌)은 한 번 참으로 남긴다.
// 게임패드(standard 배치): 꽂고 뽑기(gamepadconnected · gamepaddisconnected)를 듣고, 사건이 없는 단추는 rAF 로 훑는다.
// 탭이 가려진 동안에는 어떤 장치도 입력을 내지 않는다(키 · 패드 · 터치 모두 중립, 걸쇠는 비운다).
//
// 조작 방식 (FOOTBALL2_SPEC 부록 B.5): 'football'(축구게임식, 기본) · 'classic'(WASD 이동식). 고르는 차례: 주소 scheme= (개발 · 시험) →
//   설정 controlScheme → BALANCE.input.schemeDefault. 장치는 논리 단추(a 패스 · b 슛 · lob · through · mod1 · mod2 · c · s · ult · sprint · switch)만
//   보내고 뜻(공을 가졌나 등)은 sim/input.js 가 cfg.controlScheme 으로 푼다 — 여기서는 경기 상태를 보지 않는다.
//   축구게임식 패드의 궁극기는 LB + RB 동시 누름(pad.ultChord): 어느 하나를 누른 채 다른 하나를 누르면 ult 이고 그 누름은 s · mod2 로 가지 않는다.
//   시점 단추(view: V · 패드 Back)는 sim 단추가 아니다 — 경기 중 누르면 bus 'input:view' 를 낸다 (scenes/match.js 가 시점을 돌린다).
//
// 계약과 다름: 11.2절은 장치를 하나씩 따로 읽게 하지만, 메뉴에서 연 경기의 사람 장치는 늘 'kb'(터치 화면이면 'touch')다 —
//   장치 고르기 화면이 없다. 그래서 'kb' · 'touch' 를 읽을 때 다른 사람이 따로 잡지 않은 게임패드(cfg.humans 에 'padN' 으로
//   적히지 않은 것)를 함께 읽는다. 키보드 · 터치와 패드를 섞어 써도 되고, 둘이서 할 때 'pad0' 을 잡은 사람의 패드는 섞지 않는다.

import { BALANCE } from '../data/index.js';

export const BUTTONS = Object.freeze(['a', 'b', 'c', 's', 'ult', 'sprint', 'switch', 'lob', 'through', 'mod1', 'mod2']);
export const SCHEMES = Object.freeze(['football', 'classic']);

/** 고를 수 있는 조작 방식인가 → 그 이름 | null */
export function schemeOf(v) { return typeof v === 'string' && SCHEMES.includes(v) ? v : null; }

/**
 * 기본 배치 (부록 B.5 · BRIEF 4장 · 11.2절). keys 는 KeyboardEvent.code, pad 는 standard 배치의 단추 번호.
 * 'classic' = 지금까지의 배치 + H 로빙 · I 스루 (I 는 필살기에서 뺐다), 'football' = 방향키 이동 · S 패스 · A 로빙 · W 스루 · D 슛 …
 */
export function defaultBindings(scheme = 'classic') {
  if (scheme === 'football') {
    return {
      keys: {
        up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
        a: ['KeyS'], lob: ['KeyA'], through: ['KeyW'], b: ['KeyD'], c: ['KeyC'], mod1: ['KeyZ'], mod2: ['KeyQ'],
        s: ['Space'], ult: ['KeyR'], switch: [], sprint: ['KeyE', 'ShiftLeft', 'ShiftRight'], view: ['KeyV'], pause: ['Escape', 'KeyP'],
      },
      // 엑스박스 패드: A 패스 · B 슛 · X 로빙 · Y 스루 · LB 보조(수비 = 선수 바꾸기, LB + B = 칩) · RB 필살기 · LT 회피(모으는 중 = 감아차기) · RT 달리기
      pad: { a: 0, b: 1, lob: 2, through: 3, mod2: 4, s: 5, c: 6, sprint: 7, view: 8, pause: 9, up: 12, down: 13, left: 14, right: 15, ultChord: [4, 5] },
    };
  }
  return {
    keys: {
      up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
      a: ['KeyJ'], b: ['KeyK'], c: ['KeyL', 'Space'], s: ['KeyU'], ult: ['KeyO'], lob: ['KeyH'], through: ['KeyI'],
      switch: ['KeyE', 'KeyQ'], sprint: ['ShiftLeft', 'ShiftRight'], view: ['KeyV'], pause: ['Escape', 'KeyP'],
    },
    pad: { a: 0, b: 2, c: 1, s: 3, switch: 4, ult: 5, sprint: 7, view: 8, pause: 9, up: 12, down: 13, left: 14, right: 15 },
  };
}

export function neutralCommand() {
  return {
    mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false,
    lob: false, through: false, mod1: false, mod2: false, shotMod: null,
  };
}

/** 키보드 스틱: 대각선은 길이 1 로 (11.2절). 화면 위 = mz −1. */
export function digitalStick(up, down, left, right) {
  const x = (right ? 1 : 0) - (left ? 1 : 0);
  const z = (down ? 1 : 0) - (up ? 1 : 0);
  if (x !== 0 && z !== 0) return { mx: x * Math.SQRT1_2, mz: z * Math.SQRT1_2 };
  return { mx: x, mz: z };
}

/** 카메라 기준 스틱 (FOOTBALL2 8.1, 순수): (mx, mz) 를 카메라 요만큼 돌린다 (길이 그대로). cmd 를 고쳐 돌려준다. sim 앞(scenes/match.js)에서만 */
export function rotateStick(cmd, yaw) {
  if (!cmd || !yaw || !(cmd.mx || cmd.mz)) return cmd;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const mx = cmd.mx, mz = cmd.mz;
  cmd.mx = mx * c - mz * s;
  cmd.mz = mx * s + mz * c;
  return cmd;
}

/** 아날로그 스틱: 둥근 데드존, 길이는 0…1 로 다시 맞춘다. */
export function analogStick(x, z, deadzone) {
  const len = Math.hypot(x, z);
  if (!(len > deadzone)) return { mx: 0, mz: 0 };
  const scaled = Math.min(1, (len - deadzone) / (1 - deadzone));
  return { mx: (x / len) * scaled, mz: (z / len) * scaled };
}

// 메뉴 이동: WASD 이동식은 WASD · 방향키 · J/Enter 정하기 · K 뒤로, 축구게임식은 방향키 · Enter 또는 S 정하기 · Esc 또는 D 뒤로 (Esc 는 'pause' = 뒤로)
/** 이동 · 정하기 · 뒤로 말고 화면이 골라 듣는 방향: 앞 · 뒤로 넘기기와 보조 기능 */
export const NAV_DIRS = Object.freeze(['prev', 'next', 'alt']);
const NAV_MORE = Object.freeze({ KeyQ: 'prev', PageUp: 'prev', KeyE: 'next', PageDown: 'next', Tab: 'alt' });
const NAV_KEYS_CLASSIC = Object.freeze({
  ...NAV_MORE,
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyJ: 'ok', Backspace: 'back', KeyK: 'back',
});
const NAV_KEYS_FOOTBALL = Object.freeze({
  ...NAV_MORE,
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyS: 'ok', Backspace: 'back', KeyD: 'back',
});
const PAD_NAV = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 3: 'alt', 4: 'prev', 5: 'next', 8: 'back', 9: 'pause' };
const PAD_TRIGGER_ON = BALANCE.input.pad.triggerOn;   // 아날로그 방아쇠(LT 6 · RT 7)는 이만큼 당기면 누름
const PAD_BUTTON_ON = 0.5;           // pressed 를 주지 않는 패드: 값이 이 이상이면 누름
const PAD_STICK_DEVICE = 0.5;        // 스틱을 이만큼 밀면 마지막 장치 = 패드
const NAV_REPEAT_DELAY = 400;
const NAV_REPEAT_EVERY = 120;
const MAX_PADS = 4;
const PAD_REST = 12;                 // 꽂힌 패드가 없으면 이만큼의 화면마다 한 번만 찾는다 (navigator.getGamepads 는 부를 때마다 새 목록을 만든다)
const PAD_IDS = Array.from({ length: MAX_PADS }, (_, i) => 'pad' + i);

function isTypingTarget(el) {
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true;
}

function makeLatch() {
  return { a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false, lob: false, through: false, mod1: false, mod2: false };
}

/** standard 배치 패드의 단추 idx 가 눌렸는가. 방아쇠(6 · 7)는 아날로그 값으로 */
export function padButton(pad, idx) {
  const b = pad && pad.buttons ? pad.buttons[idx] : null;
  if (!b) return false;
  if (typeof b === 'number') return b >= PAD_BUTTON_ON;
  const v = typeof b.value === 'number' ? b.value : 0;
  if (idx === 6 || idx === 7) return v >= PAD_TRIGGER_ON || (!!b.pressed && v === 0);
  return !!b.pressed || v >= PAD_BUTTON_ON;
}

function pageHidden() { return typeof document !== 'undefined' && document.hidden === true; }

/** 두 명령을 하나로: 단추는 어느 쪽이든 누르면 참, 스틱은 앞(a)이 움직이면 앞, 아니면 뒤(b) */
export function mergeCommands(a, b) {
  const out = { ...a };
  if (!(a.mx || a.mz) && (b.mx || b.mz)) { out.mx = b.mx; out.mz = b.mz; }
  for (const k of BUTTONS) out[k] = !!(a[k] || b[k]);
  out.shotMod = a.shotMod || b.shotMod || null;
  return out;
}

/** → Input (11.2절) */
export function createInput(ctx) {
  const bus = ctx && ctx.bus;
  const deadzone = BALANCE.input.stickDeadzone;
  const autoSprint = BALANCE.input.autoSprintThreshold;
  let scheme = pickScheme(ctx);
  let bindings = mergeBindings(ctx && ctx.settings, scheme);
  let codeToAction = buildKeyMap(bindings.keys);
  let navKeys = scheme === 'football' ? NAV_KEYS_FOOTBALL : NAV_KEYS_CLASSIC;

  const held = new Set();             // 지금 눌린 키 (code)
  const stale = new Set();            // 경기가 멈춘 동안(메뉴 · 일시정지) 누른 단추 키 — 뗄 때까지 경기에 넘기지 않는다
  const kbLatch = makeLatch();        // 지난 sample 뒤에 눌린 적 있는 단추
  const padHeld = Array.from({ length: MAX_PADS }, () => new Set());
  const padLatch = Array.from({ length: MAX_PADS }, () => makeLatch());
  const padStale = Array.from({ length: MAX_PADS }, () => new Set());   // stale 과 같은 뜻 (단추 번호)
  const padNav = Array.from({ length: MAX_PADS }, () => new Map());   // 단추 → 다음 반복 시각
  const padChord = Array.from({ length: MAX_PADS }, () => new Set());  // LB + RB 궁극기에 쓴 단추 — 뗄 때까지 s · mod2 로 보내지 않는다
  let touch = neutralCommand();
  const touchLatch = makeLatch();
  let script = null;
  let scriptTick = 0;
  let lastDevice = 'kb';
  let attached = false;
  let gestured = false;               // 사람이 화면이나 키를 만진 적이 있는가 (navigator.userActivation 이 없는 브라우저의 진동용)
  let pollId = 0;
  let noPad = false, padRest = 0;     // 마지막으로 훑었을 때 꽂힌 패드가 없었다 · 그 뒤로 지난 화면 수

  /** 경기가 (다시) 돌기 시작한다: 멈춘 동안 메뉴를 고르느라 누른 단추(J = 정하기, Space = 정하기 …)가
   *  경기의 패스 · 타격 · 회피로 새지 않게 걸쇠를 비우고, 아직 눌린 단추 키는 뗄 때까지 무시한다. 이동 · 달리기 키는 그대로 */
  function dropMenuPresses() {
    for (const b of BUTTONS) { kbLatch[b] = false; touchLatch[b] = false; for (const l of padLatch) l[b] = false; }
    for (const code of held) {
      const action = codeToAction.get(code);
      if (action && action !== 'sprint' && BUTTONS.includes(action)) stale.add(code);
    }
    const map = bindings.pad;
    for (let i = 0; i < MAX_PADS; i++) {
      for (const idx of padHeld[i]) if (idx !== map.sprint && BUTTONS.some((b) => map[b] === idx)) padStale[i].add(idx);
    }
  }
  if (bus) {
    bus.on('pause', (ev) => { if (ev && ev.paused === false) dropMenuPresses(); });
    bus.on('match', (ev) => { if (ev && ev.phase === 'begin') dropMenuPresses(); });
    // 설정에서 조작 방식을 바꾸면 배치를 바로 바꾼다 (주소의 scheme= 덮개가 있으면 그것이 이긴다)
    bus.on('settings', (ev) => { if (ev && ev.key === 'controlScheme') applyScheme(pickScheme(ctx)); });
  }

  /** 배치를 조작 방식에 맞게 다시 만든다. 눌린 것 · 걸쇠는 비운다(다른 뜻으로 새지 않게) */
  function applyScheme(next) {
    const s = schemeOf(next) || 'classic';
    if (s === scheme) return;
    scheme = s;
    bindings = mergeBindings(ctx && ctx.settings, scheme);
    codeToAction = buildKeyMap(bindings.keys);
    navKeys = scheme === 'football' ? NAV_KEYS_FOOTBALL : NAV_KEYS_CLASSIC;
    for (const code of held) stale.add(code);
    for (const b of BUTTONS) { kbLatch[b] = false; for (const l of padLatch) l[b] = false; }
    for (let i = 0; i < MAX_PADS; i++) { for (const idx of padHeld[i]) padStale[i].add(idx); padChord[i].clear(); }
    if (bus) bus.emit('input:scheme', { scheme });
  }

  function view() { if (bus && matchRunning()) bus.emit('input:view', { scheme }); }

  function setLastDevice(d) {
    if (d === lastDevice) return;
    lastDevice = d;
    if (bus) bus.emit('input:device', { device: d });
  }

  function matchRunning() {
    return !!(ctx && ctx.match && ctx.loop && ctx.loop.running && !ctx.loop.paused);
  }

  function nav(dir) { if (bus) bus.emit('menu:nav', { dir }); }

  function onKeyDown(ev) {
    gestured = true;
    const action = codeToAction.get(ev.code);
    const typing = isTypingTarget(ev.target);
    if (!typing && (action || navKeys[ev.code])) setLastDevice('kb');
    if (typing) return;
    if (action) {
      if (!held.has(ev.code) && BUTTONS.includes(action)) { kbLatch[action] = true; stale.delete(ev.code); }
      held.add(ev.code);
      if (matchRunning() || ev.code === 'Space' || ev.code.startsWith('Arrow')) ev.preventDefault();
    }
    if (action === 'pause') { if (!ev.repeat) nav('pause'); return; }
    if (action === 'view' && !ev.repeat) view();
    if (matchRunning()) return;
    const dir = navKeys[ev.code];
    if (NAV_MORE[ev.code]) {
      if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
      ev.preventDefault();
    }
    if (dir && (!ev.repeat || ['up', 'down', 'left', 'right'].includes(dir))) nav(dir);
  }

  function onKeyUp(ev) { held.delete(ev.code); stale.delete(ev.code); }
  function onBlur() { held.clear(); stale.clear(); }
  function onPointerDown(ev) { gestured = true; if (ev.pointerType === 'touch' || ev.pointerType === 'pen') setLastDevice('touch'); }

  /** 탭이 가려짐: 눌린 것 · 걸쇠를 모두 비운다. 돌아와서도 가려지기 전에 눌린 단추는 뗄 때까지 무시한다 */
  function onVisibility() {
    if (!pageHidden()) return;
    held.clear(); stale.clear();
    for (const b of BUTTONS) { kbLatch[b] = false; touchLatch[b] = false; for (const l of padLatch) l[b] = false; }
    touch = neutralCommand();
    for (let i = 0; i < MAX_PADS; i++) {
      padNav[i].clear();
      for (const idx of padHeld[i]) padStale[i].add(idx);
    }
  }

  /** 꽂기: 그 칸을 비우고 훑기를 (다시) 돌린다. 뽑기: 그 칸을 비우고, 그 패드로 하던 경기는 일시정지 메뉴로 */
  function onPadConnect(ev) {
    const i = ev && ev.gamepad ? ev.gamepad.index : -1;
    if (i >= 0 && i < MAX_PADS) { padHeld[i].clear(); padStale[i].clear(); padNav[i].clear(); padChord[i].clear(); for (const b of BUTTONS) padLatch[i][b] = false; }
    noPad = false;
    if (!pollId) poll();
  }

  function onPadDisconnect(ev) {
    const i = ev && ev.gamepad ? ev.gamepad.index : -1;
    if (i >= 0 && i < MAX_PADS) {
      const had = padHeld[i].size > 0 || lastDevice === 'pad';
      padHeld[i].clear(); padStale[i].clear(); padNav[i].clear(); padChord[i].clear();
      for (const b of BUTTONS) padLatch[i][b] = false;
      if (had && matchRunning() && padInUse(i)) nav('pause');
    }
    if (lastDevice === 'pad' && !anyPad()) setLastDevice('kb');
  }

  /** 지금 경기에서 패드 i 를 누가 쓰는가 ('padN' 으로 잡았거나, 'kb' · 'touch' 사람이 섞어 쓰거나) */
  function padInUse(i) {
    const humans = ctx && ctx.match && ctx.match.cfg && Array.isArray(ctx.match.cfg.humans) ? ctx.match.cfg.humans : [];
    return humans.some((h) => h && (h.device === 'pad' + i || h.device === 'kb' || h.device === 'touch'));
  }

  function anyPad() {
    const pads = readPads();
    for (let i = 0; i < MAX_PADS; i++) if (pads && pads[i] && pads[i].connected) return true;
    return false;
  }

  function readPads() {
    if (pageHidden()) return [];
    try { return typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() || [] : []; } catch { return []; }
  }

  /** 빈 것을 비우지 않는다: Set 을 비우면 V8 이 표를 새로 만들고 헌 표가 새 표를 가리킨다. 오래된 Set 에서 화면마다 하면 그 줄이 통째로 큰 쓰레기 치우기까지 남는다 */
  const drop = (s) => { if (s.size) s.clear(); };

  /** 게임패드는 사건이 없어 rAF 로 훑는다: 걸쇠 · 메뉴 이동 · 마지막 장치. */
  function poll() {
    pollId = 0;
    if (!attached) return;
    if (noPad && ++padRest < PAD_REST) { pollId = requestAnimationFrameSafe(poll); return; }
    padRest = 0;
    const pads = readPads();
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let any = false;
    for (let i = 0; i < MAX_PADS; i++) {
      const pad = pads && pads[i];
      if (!pad || !pad.connected) { drop(padHeld[i]); drop(padStale[i]); drop(padChord[i]); continue; }
      any = true;
      pollPad(i, pad, now);
    }
    if (!any && !noPad) for (const l of padLatch) for (const b of BUTTONS) l[b] = false;
    noPad = !any;
    if (any || attached) pollId = requestAnimationFrameSafe(poll);
  }

  function pollPad(i, pad, now) {
    const map = bindings.pad;
    const chord = Array.isArray(map.ultChord) ? map.ultChord : null;
    for (const [action, idx] of Object.entries(map)) {
      if (!Number.isInteger(idx)) continue;
      const pressed = padButton(pad, idx);
      const was = padHeld[i].has(idx);
      if (pressed && !was) {
        padHeld[i].add(idx);
        setLastDevice('pad');
        if (chord && chord.includes(idx) && chord.every((c) => c === idx || padHeld[i].has(c))) {
          // LB + RB: 둘째 누름 = 궁극기. 그 단추는 뗄 때까지 제 뜻(s · mod2)으로 가지 않는다
          padLatch[i].ult = true;
          padChord[i].add(idx);
        } else if (BUTTONS.includes(action)) padLatch[i][action] = true;
        if (action === 'view') view();
      } else if (!pressed && was) { padHeld[i].delete(idx); padStale[i].delete(idx); padChord[i].delete(idx); }
    }
    const ax = (pad.axes && pad.axes[0]) || 0;
    const az = (pad.axes && pad.axes[1]) || 0;
    if (Math.hypot(ax, az) > PAD_STICK_DEVICE) setLastDevice('pad');
    pollPadNav(i, pad, now, ax, az);
  }

  function pollPadNav(i, pad, now, ax, az) {
    const want = new Set();
    for (const [idx, dir] of Object.entries(PAD_NAV)) if (padButton(pad, Number(idx))) want.add(dir);
    if (az < -0.6) want.add('up'); else if (az > 0.6) want.add('down');
    if (ax < -0.6) want.add('left'); else if (ax > 0.6) want.add('right');
    const state = padNav[i];
    for (const dir of Array.from(state.keys())) if (!want.has(dir)) state.delete(dir);
    for (const dir of want) {
      const next = state.get(dir);
      const repeats = ['up', 'down', 'left', 'right'].includes(dir);
      if (next === undefined) {
        state.set(dir, repeats ? now + NAV_REPEAT_DELAY : Infinity);
        if (dir === 'pause' || !matchRunning()) nav(dir);
      } else if (repeats && now >= next) {
        state.set(dir, now + NAV_REPEAT_EVERY);
        if (!matchRunning()) nav(dir);
      }
    }
  }

  function keyDown(action) {
    const codes = bindings.keys[action] || [];
    for (const c of codes) if (held.has(c) && !stale.has(c)) return true;
    return false;
  }

  function sampleKb() {
    const cmd = neutralCommand();
    const st = digitalStick(keyDown('up'), keyDown('down'), keyDown('left'), keyDown('right'));
    cmd.mx = st.mx;
    cmd.mz = st.mz;
    for (const b of BUTTONS) { cmd[b] = keyDown(b) || kbLatch[b]; kbLatch[b] = false; }
    return cmd;
  }

  function samplePad(i) {
    const cmd = neutralCommand();
    const pads = readPads();
    const pad = pads && pads[i];
    if (!pad || !pad.connected) {
      for (const b of BUTTONS) padLatch[i][b] = false;
      return cmd;
    }
    const map = bindings.pad;
    const btn = (idx) => Number.isInteger(idx) && padButton(pad, idx);
    const st = analogStick((pad.axes && pad.axes[0]) || 0, (pad.axes && pad.axes[1]) || 0, deadzone);
    const dpad = digitalStick(btn(map.up), btn(map.down), btn(map.left), btn(map.right));
    if (dpad.mx !== 0 || dpad.mz !== 0) { cmd.mx = dpad.mx; cmd.mz = dpad.mz; } else { cmd.mx = st.mx; cmd.mz = st.mz; }
    const chord = padChord[i];
    for (const b of BUTTONS) {
      const idx = map[b];
      cmd[b] = (btn(idx) && !padStale[i].has(idx) && !chord.has(idx)) || padLatch[i][b];
      padLatch[i][b] = false;
    }
    // LB + RB 를 누르고 있는 동안은 궁극기 단추를 누르고 있는 것 (필살기 · 보조 단추가 아니다)
    if (chord.size > 0 && Array.isArray(map.ultChord) && map.ultChord.every((c) => btn(c))) cmd.ult = true;
    return cmd;
  }

  function sampleTouch() {
    const cmd = neutralCommand();
    const st = analogStick(touch.mx, touch.mz, 0);
    cmd.mx = st.mx;
    cmd.mz = st.mz;
    for (const b of BUTTONS) { cmd[b] = !!touch[b] || touchLatch[b]; touchLatch[b] = false; }
    if (Math.hypot(cmd.mx, cmd.mz) >= autoSprint) cmd.sprint = true;
    if (touch.shotMod === 'chip' || touch.shotMod === 'curl') cmd.shotMod = touch.shotMod;
    return cmd;
  }

  function sampleScript() {
    const t = ctx && ctx.match && Number.isInteger(ctx.match.tick) ? ctx.match.tick : scriptTick;
    scriptTick += 1;
    if (!script) return neutralCommand();
    let out = null;
    try { out = script(t); } catch (err) { console.warn('[hk:core] script input:', err); }
    return out ? { ...neutralCommand(), ...out } : neutralCommand();
  }

  /** 다른 사람이 'padN' 으로 잡지 않은 패드인가 (11.2절 위의 "계약과 다름"). 틱마다 부르므로 새 배열이나 함수를 만들지 않는다 */
  function padFree(i) {
    const humans = ctx && ctx.match && ctx.match.cfg && Array.isArray(ctx.match.cfg.humans) ? ctx.match.cfg.humans : null;
    if (humans) for (let k = 0; k < humans.length; k++) if (humans[k] && humans[k].device === PAD_IDS[i]) return false;
    return true;
  }

  /** 'kb' · 'touch' 에 섞을 패드 명령. 꽂힌 패드가 없으면 null (걸쇠만 비운다) */
  function sharedPads() {
    if (noPad && pollId) return null;               // 화면마다 도는 poll() 이 찾고 있다
    const pads = readPads();
    let out = null;
    for (let i = 0; i < MAX_PADS; i++) {
      if (!padFree(i)) continue;
      if (!(pads && pads[i] && pads[i].connected)) { for (let k = 0; k < BUTTONS.length; k++) padLatch[i][BUTTONS[k]] = false; continue; }
      const c = samplePad(i);
      out = out ? mergeCommands(out, c) : c;
    }
    return out;
  }

  function sample(device) {
    if (pageHidden()) {
      for (const b of BUTTONS) { kbLatch[b] = false; touchLatch[b] = false; for (const l of padLatch) l[b] = false; }
      return device === 'script' ? sampleScript() : neutralCommand();
    }
    if (device === 'kb' || device === 'touch') {
      const own = device === 'kb' ? sampleKb() : sampleTouch();
      const pad = sharedPads();
      return pad ? mergeCommands(own, pad) : own;
    }
    if (device === 'script') return sampleScript();
    const m = /^pad([0-3])$/.exec(device || '');
    if (m) return samplePad(Number(m[1]));
    return neutralCommand();
  }

  function setTouch(state) {
    if (!state) return;
    let on = !!(state.mx || state.mz);
    for (let i = 0; i < BUTTONS.length; i++) {
      const b = BUTTONS[i], v = !!state[b];
      if (v && !touch[b]) touchLatch[b] = true;
      touch[b] = v;
      if (v) on = true;
    }
    touch.mx = Number(state.mx) || 0; touch.mz = Number(state.mz) || 0; touch.shotMod = state.shotMod || null;
    if (on) setLastDevice('touch');
  }

  function devices() {
    const out = ['kb'];
    const touchScreen = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    if (touchScreen) out.push('touch');
    const pads = readPads();
    for (let i = 0; i < MAX_PADS; i++) if (pads && pads[i] && pads[i].connected) out.push('pad' + i);
    return out;
  }

  /**
   * 진동. pattern = ms | [켬, 끔, 켬…] ms.  strong = true(센 모터까지) | { weak, strong } 두 모터의 세기 0…1 (FEEL_SPEC F-28: 등급별 — gfx/fx/haptics.js).
   * 패드는 켬 구간마다 따로 울린다 (패턴이 한 덩어리로 뭉개지지 않게). 폰은 navigator.vibrate 가 패턴을 그대로 받는다.
   */
  function rumble(pattern, strong = false) {
    if (!ctx || !ctx.settings || ctx.settings.haptics === false) return;
    if (lastDevice === 'pad') {
      const mag = strong && typeof strong === 'object' ? strong : null;
      const weak = mag ? Number(mag.weak) || 0 : 0.6;
      const hard = mag ? Number(mag.strong) || 0 : strong ? 1.0 : 0;
      const pulse = (ms) => {
        for (const pad of readPads() || []) {
          const act = pad && pad.connected && pad.vibrationActuator;
          if (act && typeof act.playEffect === 'function') {
            act.playEffect('dual-rumble', { duration: ms, weakMagnitude: weak, strongMagnitude: hard }).catch(() => {});
          }
        }
      };
      const list = Array.isArray(pattern) ? pattern : [Number(pattern) || 0];
      let at = 0;
      for (let i = 0; i < list.length; i++) {
        const ms = Number(list[i]) || 0;
        if (i % 2 === 0 && ms > 0) { if (at === 0) pulse(ms); else setTimeout(pulse, at, ms); }
        at += ms;
      }
      return;
    }
    // 사람이 화면을 한 번도 만지지 않았으면 부르지 않는다: 브라우저가 막고 콘솔에 경고를 남긴다 (시연 경기 · 터치의 첫 누름은 손을 떼야 '만짐' 으로 친다)
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const ua = navigator.userActivation;
    if (ua ? !ua.hasBeenActive : !gestured) return;
    try { navigator.vibrate(pattern); } catch { /* 진동 없음 */ }
  }

  function setBindings(b) {
    bindings = mergeBindings({ keys: b && b.keys, pad: b && b.pad }, scheme);
    codeToAction = buildKeyMap(bindings.keys);
    if (ctx && ctx.save) {
      ctx.save.setSetting('keys', bindings.keys);
      ctx.save.setSetting('pad', bindings.pad);
    }
  }

  function attach() {
    if (attached || typeof window === 'undefined') return;
    attached = true;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('gamepadconnected', onPadConnect);
    window.addEventListener('gamepaddisconnected', onPadDisconnect);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    poll();
  }

  function detach() {
    if (!attached) return;
    attached = false;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    window.removeEventListener('gamepadconnected', onPadConnect);
    window.removeEventListener('gamepaddisconnected', onPadDisconnect);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
    if (pollId) cancelAnimationFrameSafe(pollId);
    pollId = 0;
    held.clear();
  }

  return {
    attach, detach, sample, devices, setTouch, rumble, setBindings,
    setScript(fn) { script = typeof fn === 'function' ? fn : null; scriptTick = 0; },
    /** 조작 방식을 바꾼다 (설정 화면은 save.setSetting('controlScheme') 만 하면 된다 — bus 'settings' 로 여기까지 온다) */
    setScheme(s) { applyScheme(s); },
    get lastDevice() { return lastDevice; },
    get bindings() { return bindings; },
    /** 지금 조작 방식 'football' | 'classic' — 경기 설정 cfg.controlScheme 에 넣는 값 */
    get scheme() { return scheme; },
  };
}

function requestAnimationFrameSafe(fn) {
  return typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16);
}
function cancelAnimationFrameSafe(id) {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id); else clearTimeout(id);
}

/**
 * 설정 controlScheme (ctx.settings 는 주소 scheme= 덮개를 이미 얹은 보기 — params.withOverrides) → 주소 scheme= → BALANCE.input.schemeDefault.
 * 경기 중 설정에서 바꾸면 덮개가 벗겨져 새 값이 이긴다.
 */
export function pickScheme(ctx) {
  const p = ctx && ctx.params;
  const fromSettings = schemeOf(ctx && ctx.settings && ctx.settings.controlScheme);
  const fromUrl = p ? schemeOf(p.scheme) || schemeOf(p.raw && p.raw.scheme) : null;
  return fromSettings || fromUrl || schemeOf(BALANCE.input.schemeDefault) || 'classic';
}

/** 기본 배치 위에 저장된 바꾼 키(설정 keys · pad)를 얹는다. 저장된 키는 WASD 이동식에서 만든 것이라 그 방식에만 얹는다 */
function mergeBindings(settings, scheme = 'classic') {
  const def = defaultBindings(scheme);
  if (scheme !== 'classic') return def;
  const keys = settings && settings.keys && typeof settings.keys === 'object' ? settings.keys : null;
  const pad = settings && settings.pad && typeof settings.pad === 'object' ? settings.pad : null;
  if (keys) for (const k of Object.keys(def.keys)) if (Array.isArray(keys[k]) && keys[k].every((c) => typeof c === 'string')) def.keys[k] = keys[k].slice();
  if (pad) for (const k of Object.keys(def.pad)) if (Number.isInteger(pad[k])) def.pad[k] = pad[k];
  return def;
}

function buildKeyMap(keys) {
  const map = new Map();
  for (const [action, codes] of Object.entries(keys)) for (const c of codes) if (!map.has(c)) map.set(c, action);
  return map;
}
