// src/core/input.js — 키보드 · 게임패드 · 터치 · 대본 입력 (ARCHITECTURE 11.2 · 6장).
// sample(device) 가 step 직전에 6.1절의 Command 를 만든다. 짧은 탭(두 sample 사이에 눌렀다 뗌)은 한 번 참으로 남긴다.
// 게임패드(standard 배치): 꽂고 뽑기(gamepadconnected · gamepaddisconnected)를 듣고, 사건이 없는 단추는 rAF 로 훑는다.
// 탭이 가려진 동안에는 어떤 장치도 입력을 내지 않는다(키 · 패드 · 터치 모두 중립, 걸쇠는 비운다).
//
// 계약과 다름: 11.2절은 장치를 하나씩 따로 읽게 하지만, 메뉴에서 연 경기의 사람 장치는 늘 'kb'(터치 화면이면 'touch')다 —
//   장치 고르기 화면이 없다. 그래서 'kb' · 'touch' 를 읽을 때 다른 사람이 따로 잡지 않은 게임패드(cfg.humans 에 'padN' 으로
//   적히지 않은 것)를 함께 읽는다. 키보드 · 터치와 패드를 섞어 써도 되고, 둘이서 할 때 'pad0' 을 잡은 사람의 패드는 섞지 않는다.

import { BALANCE } from '../data/index.js';

export const BUTTONS = Object.freeze(['a', 'b', 'c', 's', 'ult', 'sprint', 'switch']);

/** 기본 배치 (BRIEF 4장 · 11.2절). keys 는 KeyboardEvent.code, pad 는 standard 배치의 단추 번호. */
export function defaultBindings() {
  return {
    keys: {
      up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
      a: ['KeyJ'], b: ['KeyK'], c: ['KeyL', 'Space'], s: ['KeyU', 'KeyI'], ult: ['KeyO'],
      switch: ['KeyE', 'KeyQ'], sprint: ['ShiftLeft', 'ShiftRight'], pause: ['Escape', 'KeyP'],
    },
    pad: { a: 0, b: 2, c: 1, s: 3, switch: 4, ult: 5, sprint: 7, pause: 9, up: 12, down: 13, left: 14, right: 15 },
  };
}

export function neutralCommand() {
  return { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false };
}

/** 키보드 스틱: 대각선은 길이 1 로 (11.2절). 화면 위 = mz −1. */
export function digitalStick(up, down, left, right) {
  const x = (right ? 1 : 0) - (left ? 1 : 0);
  const z = (down ? 1 : 0) - (up ? 1 : 0);
  if (x !== 0 && z !== 0) return { mx: x * Math.SQRT1_2, mz: z * Math.SQRT1_2 };
  return { mx: x, mz: z };
}

/** 아날로그 스틱: 둥근 데드존, 길이는 0…1 로 다시 맞춘다. */
export function analogStick(x, z, deadzone) {
  const len = Math.hypot(x, z);
  if (!(len > deadzone)) return { mx: 0, mz: 0 };
  const scaled = Math.min(1, (len - deadzone) / (1 - deadzone));
  return { mx: (x / len) * scaled, mz: (z / len) * scaled };
}

const NAV_KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyJ: 'ok', Backspace: 'back', KeyK: 'back',
};
const PAD_NAV = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 8: 'back', 9: 'pause' };
const PAD_TRIGGER_ON = 0.3;          // 아날로그 방아쇠(LT 6 · RT 7)는 이만큼 당기면 누름
const PAD_BUTTON_ON = 0.5;           // pressed 를 주지 않는 패드: 값이 이 이상이면 누름
const PAD_STICK_DEVICE = 0.5;        // 스틱을 이만큼 밀면 마지막 장치 = 패드
const NAV_REPEAT_DELAY = 400;
const NAV_REPEAT_EVERY = 120;
const MAX_PADS = 4;

function isTypingTarget(el) {
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true;
}

function makeLatch() { return { a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false }; }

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
  return out;
}

/** → Input (11.2절) */
export function createInput(ctx) {
  const bus = ctx && ctx.bus;
  const deadzone = BALANCE.input.stickDeadzone;
  const autoSprint = BALANCE.input.autoSprintThreshold;
  let bindings = mergeBindings(ctx && ctx.settings);
  let codeToAction = buildKeyMap(bindings.keys);

  const held = new Set();             // 지금 눌린 키 (code)
  const stale = new Set();            // 경기가 멈춘 동안(메뉴 · 일시정지) 누른 단추 키 — 뗄 때까지 경기에 넘기지 않는다
  const kbLatch = makeLatch();        // 지난 sample 뒤에 눌린 적 있는 단추
  const padHeld = Array.from({ length: MAX_PADS }, () => new Set());
  const padLatch = Array.from({ length: MAX_PADS }, () => makeLatch());
  const padStale = Array.from({ length: MAX_PADS }, () => new Set());   // stale 과 같은 뜻 (단추 번호)
  const padNav = Array.from({ length: MAX_PADS }, () => new Map());   // 단추 → 다음 반복 시각
  let touch = neutralCommand();
  const touchLatch = makeLatch();
  let script = null;
  let scriptTick = 0;
  let lastDevice = 'kb';
  let attached = false;
  let pollId = 0;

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
  }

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
    const action = codeToAction.get(ev.code);
    const typing = isTypingTarget(ev.target);
    if (!typing && (action || NAV_KEYS[ev.code])) setLastDevice('kb');
    if (typing) return;
    if (action) {
      if (!held.has(ev.code) && BUTTONS.includes(action)) { kbLatch[action] = true; stale.delete(ev.code); }
      held.add(ev.code);
      if (matchRunning() || ev.code === 'Space' || ev.code.startsWith('Arrow')) ev.preventDefault();
    }
    if (action === 'pause') { if (!ev.repeat) nav('pause'); return; }
    if (matchRunning()) return;
    const dir = NAV_KEYS[ev.code];
    if (dir && (!ev.repeat || ['up', 'down', 'left', 'right'].includes(dir))) nav(dir);
  }

  function onKeyUp(ev) { held.delete(ev.code); stale.delete(ev.code); }
  function onBlur() { held.clear(); stale.clear(); }
  function onPointerDown(ev) { if (ev.pointerType === 'touch' || ev.pointerType === 'pen') setLastDevice('touch'); }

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
    if (i >= 0 && i < MAX_PADS) { padHeld[i].clear(); padStale[i].clear(); padNav[i].clear(); for (const b of BUTTONS) padLatch[i][b] = false; }
    if (!pollId) poll();
  }

  function onPadDisconnect(ev) {
    const i = ev && ev.gamepad ? ev.gamepad.index : -1;
    if (i >= 0 && i < MAX_PADS) {
      const had = padHeld[i].size > 0 || lastDevice === 'pad';
      padHeld[i].clear(); padStale[i].clear(); padNav[i].clear();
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

  /** 게임패드는 사건이 없어 rAF 로 훑는다: 걸쇠 · 메뉴 이동 · 마지막 장치. */
  function poll() {
    pollId = 0;
    if (!attached) return;
    const pads = readPads();
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let any = false;
    for (let i = 0; i < MAX_PADS; i++) {
      const pad = pads && pads[i];
      if (!pad || !pad.connected) { padHeld[i].clear(); padStale[i].clear(); continue; }
      any = true;
      pollPad(i, pad, now);
    }
    if (any || attached) pollId = requestAnimationFrameSafe(poll);
  }

  function pollPad(i, pad, now) {
    const map = bindings.pad;
    for (const [action, idx] of Object.entries(map)) {
      const pressed = padButton(pad, idx);
      const was = padHeld[i].has(idx);
      if (pressed && !was) {
        padHeld[i].add(idx);
        setLastDevice('pad');
        if (BUTTONS.includes(action)) padLatch[i][action] = true;
      } else if (!pressed && was) { padHeld[i].delete(idx); padStale[i].delete(idx); }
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
    const btn = (idx) => padButton(pad, idx);
    const st = analogStick((pad.axes && pad.axes[0]) || 0, (pad.axes && pad.axes[1]) || 0, deadzone);
    const dpad = digitalStick(btn(map.up), btn(map.down), btn(map.left), btn(map.right));
    if (dpad.mx !== 0 || dpad.mz !== 0) { cmd.mx = dpad.mx; cmd.mz = dpad.mz; } else { cmd.mx = st.mx; cmd.mz = st.mz; }
    for (const b of BUTTONS) { cmd[b] = (btn(map[b]) && !padStale[i].has(map[b])) || padLatch[i][b]; padLatch[i][b] = false; }
    return cmd;
  }

  function sampleTouch() {
    const cmd = neutralCommand();
    const st = analogStick(touch.mx, touch.mz, 0);
    cmd.mx = st.mx;
    cmd.mz = st.mz;
    for (const b of BUTTONS) { cmd[b] = !!touch[b] || touchLatch[b]; touchLatch[b] = false; }
    if (Math.hypot(cmd.mx, cmd.mz) >= autoSprint) cmd.sprint = true;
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

  /** 다른 사람이 'padN' 으로 잡지 않은 패드 번호들 (11.2절 위의 "계약과 다름") */
  function freePads() {
    const humans = ctx && ctx.match && ctx.match.cfg && Array.isArray(ctx.match.cfg.humans) ? ctx.match.cfg.humans : [];
    const out = [];
    for (let i = 0; i < MAX_PADS; i++) if (!humans.some((h) => h && h.device === 'pad' + i)) out.push(i);
    return out;
  }

  /** 'kb' · 'touch' 에 섞을 패드 명령. 꽂힌 패드가 없으면 null (걸쇠만 비운다) */
  function sharedPads() {
    const pads = readPads();
    let out = null;
    for (const i of freePads()) {
      if (!(pads && pads[i] && pads[i].connected)) { for (const b of BUTTONS) padLatch[i][b] = false; continue; }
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
    for (const b of BUTTONS) if (state[b] && !touch[b]) touchLatch[b] = true;
    touch = { ...neutralCommand(), ...state };
    if (state.mx || state.mz || BUTTONS.some((b) => state[b])) setLastDevice('touch');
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
    try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern); } catch { /* 진동 없음 */ }
  }

  function setBindings(b) {
    bindings = mergeBindings({ keys: b && b.keys, pad: b && b.pad });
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
    get lastDevice() { return lastDevice; },
    get bindings() { return bindings; },
  };
}

function requestAnimationFrameSafe(fn) {
  return typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16);
}
function cancelAnimationFrameSafe(id) {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id); else clearTimeout(id);
}

function mergeBindings(settings) {
  const def = defaultBindings();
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
