// src/core/loop.js — 고정 60Hz 시뮬레이션 + rAF 렌더 루프 (ARCHITECTURE 11.1 · 10.4 · 10.5절).
//# allFunctionsCalledOnLoad
// 누적기에 '보여 줄 시간' × speed 를 더하고 1/hz 마다 tick(). sim 의 틱은 하나도 달라지지 않는다: 언제 그리느냐와 한 그림에 몇 틱이냐만 여기서 정한다.
//
//   박자 (createPace)  고른 박자가 높은 숫자보다 중요하다. 화면이 새로 그려지는 간격(V)의 배수로만 그린다: 120 Hz 화면이면 60 · 40 · 30, 60 Hz 면 60 · 30.
//                      그림이 자꾸 늦으면 한 단계 느린 박자로 내려가 고르게 가고, 넉넉해진 것이 오래 이어질 때만 한 번 다시 올려 본다.
//                      두 번 넘게 건너 그리는 박자에서는 일을 rAF 안이 아니라 그 바로 뒤에 한다 (later). 그러면 일이 화면 간격의 경계를 넘나들어도 늘 같은 신호에 나타난다.
//   보여 줄 시간 (createClock)  그림 하나가 늦으면 그동안 밀린 시간을 다음 그림 하나에 몰아 뛰지 않고 여러 장에 나눠 따라잡는다. 두 틱 넘게 밀린 것은 버린다.
//   느긋하게 (setCalm)  필살기가 날아가고 만나는 동안에는 한 그림에 CALM_STEPS 틱까지만 돌고 밀린 시간은 버린다. 공이 뛰는 대신 경기가 그만큼 천천히 흐른다.
//                      카메라와 효과(f.dt)도 같은 만큼만 흘러 공과 어긋나지 않는다.

const MAX_RAW_DT = 0.1;
const CALM_STEPS = 2;          // 1 이면 30 fps 로 그리는 기기에서 경기가 절반 빠르기가 된다

const raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(() => fn(nowMs()), 16));
const caf = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));
const CLOCK = typeof performance !== 'undefined' ? performance : Date, nowMs = () => CLOCK.now();      // 온 세상의 이름 performance 를 묻는 것이 시각을 묻는 것보다 비싸다

/** 이번 화면 갱신(모양 · 자리 · 넘기기) 바로 뒤에 fn 을 부른다. setTimeout 은 몇 ms 씩 늦어 쓰지 않는다 */
function createLater(fn) {
  if (typeof MessageChannel !== 'function') return null;
  const c = new MessageChannel();
  c.port1.onmessage = fn;
  return { go() { c.port2.postMessage(0); }, close() { c.port1.onmessage = null; c.port1.close(); c.port2.close(); } };
}

// ── 화면의 간격과 박자 ───────────────────────────────────────────────────────

const V_N = 24;                // 화면 간격을 정하는 표본 수
const WIN_MS = 1500;           // 이만큼씩 묶어서 판단한다
const KEEP = 128;              // 한 묶음에 적어 두는 그림의 수 (일한 ms 의 90 % 자리를 잡는다)
const MIN_FPS = 28, TOUCH_FPS = 95;      // 고를 수 있는 박자: 초에 28장 이상. 손으로 만지는 기기는 95장까지 (120 Hz 화면은 둘에 한 번 = 60)
const SLOT = 60;               // 손으로 만지는 기기의 처음 박자는 60 에 가장 가까운 것부터
const MISS_BAD = 0.34, MISS_SOME = 0.12, MISS_NONE = 0.03;      // 늦은 그림의 몫
const ROOM = 0.62;             // 빠른 박자에서 일한 ms 가 한 박자의 이만큼 안이어야 다시 올려 본다 (나머지는 브라우저와 그림 칩의 몫)
const UP_WINS = 8;             // 넉넉한 묶음이 이만큼 이어지면 (12초)
const HELD_WINS = 8;           // 빠른 박자를 이만큼(12초) 지켜 냈으면 그 박자는 이 기기의 것이다: 필살기 하나에 내려왔어도 다시 올려 본다
const ROOM_HELD = 0.85;        // 지켜 낸 적이 있는 박자는 이만큼만 비어도 된다 (느린 박자의 그림에는 틱이 하나 더 들어 있다)
const UPS_MAX = 3;             // 그렇게 다시 올리는 것은 한 경기에 이만큼까지. 올릴 때마다 두 배로 기다린다
const FORCE_MS = 1500;         // 내리기는 조용한 때를 이만큼만 기다린다
const TRY_MS = 30000;          // 올린 뒤 이 안에 다시 내렸으면 이 경기에서는 더 올리지 않는다

let screenMs = 0;              // 이 기기의 화면 간격: 경기가 바뀌어도 남는다

/** 사이들의 빠른 쪽 4분의 1 자리와 그 둘레의 평균. 표본의 6할이 그 둘레에 없으면 0 */
function cluster(gaps) {
  gaps.sort();
  const q = gaps[gaps.length >> 2];
  let sum = 0, n = 0;
  for (let i = 0; i < gaps.length; i++) if (Math.abs(gaps[i] - q) < q * 0.12) { sum += gaps[i]; n += 1; }
  return n >= gaps.length * 0.6 ? sum / n : 0;
}

/** 첫 화면이 한가할 때 화면 간격을 미리 재 둔다 (경기 중에는 늘 바빠서 진짜 간격이 보이지 않는 기기가 있다). 끝나면 스스로 멈춘다 */
export function watchScreen(tries = 6) {
  if (screenMs || tries <= 0 || typeof requestAnimationFrame !== 'function' || typeof document === 'undefined') return;
  const gaps = new Float32Array(V_N);
  let n = 0, last = 0;
  const on = (now) => {
    if (screenMs) return;
    const g = now - last; last = now;
    if (g > 3 && g < 40) gaps[n++] = g;
    if (n < V_N) { requestAnimationFrame(on); return; }
    const v = document.hidden ? 0 : cluster(gaps);
    if (v && v < 21) { screenMs = v; return; }
    setTimeout(() => watchScreen(tries - 1), 2500);
  };
  requestAnimationFrame(on);
}

/**
 * 박자 고르기. 시계도 화면도 만지지 않는 셈이다 (증명: tools/simtest/pace_proof.mjs).
 *   raf(now, busy)       rAF 마다: 지난 부름에서 busy ms 일했다 → 이번에 그릴 차례면 true
 *   drew(gap, work)      그림 하나를 그렸다: 앞 그림과의 사이 gap ms, 앞 그림에 일한 work ms
 *   settle(now, quiet)   조용한 때면 정한 박자로 바꾼다 → 바뀌었으면 true
 */
export function createPace({ touch = false, from = 0, fromWork = 0, screen = 0 } = {}) {
  const gaps = new Float32Array(V_N), works = new Float32Array(KEEP), sorted = new Float32Array(KEEP);
  const s = {
    v: screen || screenMs || 1000 / 60, known: !!(screen || screenMs), gn: 0, last: 0, alike: 0, cand: 0, tries: 0, half: 0,
    every: 1, low: 1, high: 1, cap: 0, lock: 0, start: from,
    n: 0, miss: 0, ms: 0, wn: 0, bad: 0, good: 0, want: 0, wantAt: 0, upAt: -1e9, stuck: false, fine: 0, held: 0, ups: 0, dropWork: fromWork, changes: 0, drawn: 0, wins: 0, clean: 0,
  };

  /** 이 화면에서 고를 수 있는 박자의 끝 둘 (몇 번마다 한 번) */
  function range() {
    const hz = 1000 / s.v;
    s.low = 1;
    if (touch) while (hz / s.low > TOUCH_FPS) s.low += 1;
    s.high = s.low;
    while (hz / (s.high + 1) >= MIN_FPS) s.high += 1;
    if (s.cap) { s.low = 1; while (hz / s.low > s.cap * 1.05) s.low += 1; s.high = Math.max(s.low, s.high); }
  }
  function first() {
    range();
    s.every = s.low;
    if (s.start) while (s.every < s.high && 1000 / (s.v * s.every) > s.start * 1.1) s.every += 1;      // 지난 경기가 머문 박자에서
    clear();
  }
  function clear() { s.n = 0; s.miss = 0; s.ms = 0; s.wn = 0; s.bad = 0; s.good = 0; s.want = 0; }

  /**
   * 화면 간격. 우리가 막지 않은 부름 사이만 센다. 두 묶음이 같은 값을 말하면 바꾼다 (화면이 스스로 120 → 60 으로 바꾸는 기기가 있다).
   * 늘 바빠서 짧은 사이를 못 보는 기기: 사이가 V 의 반 배수(1.5배 · 2.5배)로 나오면 화면은 두 배 빠른 것이다.
   */
  function learn(gap, busy) {
    if (!(gap > 3 && gap < 60)) return false;
    const m = gap / s.v, off = Math.abs(m - Math.round(m));
    s.tries += 1; if (off > 0.38 && m > 1.2) s.half += 1;
    if (s.tries >= V_N) { const h = s.half; s.tries = 0; s.half = 0; if (h >= V_N * 0.2 && s.v > 11) return take(s.v / 2); }
    if (busy > gap * 0.3 && gap > 18) return false;
    gaps[s.gn++] = gap;
    if (s.gn < V_N) return false;
    s.gn = 0;
    const v = cluster(gaps);
    if (!v && s.known) return false;                               // 고르지 않은 묶음은 믿지 않는다
    if (!v) return false;
    if (Math.abs(v - s.v) < s.v * 0.04) { s.v += (v - s.v) * 0.25; s.known = true; s.alike = 0; screenMs = s.v; return false; }
    if (v > s.v && Math.abs(v / s.v - Math.round(v / s.v)) < 0.06 && busy > 1.5) return false;      // 배수로 느린 것은 우리가 늦어서일 수 있다
    s.alike = Math.abs(v - s.cand) < v * 0.04 ? s.alike + 1 : 1;
    s.cand = v;
    return s.alike >= (s.known ? 2 : 1) && take(v);
  }
  function take(v) { s.v = v; s.known = true; s.alike = 0; s.gn = 0; screenMs = v; return true; }

  /** 이 경기에서 지켜 낸 적이 있는 더 빠른 박자로 다시 올려 볼 수 있나 */
  function again() { return s.held > 0 && s.held < s.every && !s.stuck && s.ups < UPS_MAX; }

  first();
  return {
    get every() { return s.lock || s.every; },
    get screen() { return s.v; },
    get period() { return s.v * (s.lock || s.every); },
    get rate() { return Math.round(1000 / (s.v * (s.lock || s.every))); },
    get changes() { return s.changes; },
    get slowest() { return s.every >= s.high; },
    get pending() { return s.want !== 0; },
    /** 다음 경기에 넘길 것: 머문 박자 · 내려올 때 한 장에 일한 ms (빠른 박자를 지켜 낸 적이 있고 다시 해 볼 틈이 없었으면 0: 다음 경기가 해 본다) · 늦은 그림이 거의 없던 경기였나 */
    get memory() { return { fps: s.every > s.low ? Math.round(1000 / (s.v * s.every)) : 0, work: s.every > s.low && !again() ? Math.round(s.dropWork * 10) / 10 : 0, clean: s.wins >= 8 && s.clean >= s.wins * 0.8 }; },
    lock(n) { s.lock = Math.max(0, n | 0); clear(); },
    cap(fps) { const free = s.cap && !fps, was = s.every; s.cap = fps || 0; range(); s.every = free ? s.low : Math.min(Math.max(s.every, s.low), s.high); if (was !== s.every) clear(); },
    /** 쉬었다 이어 간다: 묶음을 새로 */
    rest() { clear(); s.gn = 0; s.last = 0; },
    raf(now, busy, since) {
      const gap = s.last ? now - s.last : 0;
      s.last = now;
      if (gap > 0 && learn(gap, busy) && !s.lock) {
        const fps = 1000 / (s.v * s.every);
        range();
        if (s.drawn < 90) first();
        else { let k = s.low; while (k < s.high && 1000 / (s.v * k) > fps * 1.15) k += 1; s.every = k; clear(); }      // 화면이 바뀌어도 보이던 박자에 가장 가깝게
      }
      if (since === null) return true;
      const p = s.v * (s.lock || s.every);
      if (!touch && (s.lock || s.every) === 1) return true;
      return now - since >= p - Math.min(s.v / 2, 4);
    },
    drew(gap, work) {
      s.drawn += 1;
      if (s.lock || !(gap > 0) || gap > 400) return;
      const p = s.v * s.every;
      if (s.wn < KEEP) works[s.wn++] = work;
      s.n += 1; s.ms += gap;
      if (gap > p + s.v * 0.6) s.miss += 1;
      if (s.ms < WIN_MS || s.n < 16) return;
      const share = s.miss / s.n, n = s.wn;
      for (let i = 0; i < KEEP; i++) sorted[i] = i < n ? works[i] : 1e9;
      sorted.sort();
      const w90 = sorted[Math.min(n - 1, Math.floor(n * 0.9))];
      s.n = 0; s.miss = 0; s.ms = 0; s.wn = 0;
      s.wins += 1; if (share <= MISS_NONE) s.clean += 1;
      s.bad = share > MISS_BAD ? s.bad + 2 : share > MISS_SOME ? s.bad + 1 : 0;
      if (share <= MISS_SOME && ++s.fine >= HELD_WINS && !(s.held && s.held < s.every)) s.held = s.every;
      if (s.bad >= 3 && s.every < s.high) { s.want = s.every + 1; s.wantAt = 0; s.dropWork = w90; s.bad = 0; s.good = 0; return; }
      // 다시 올리기: 늦은 그림이 없고 빠른 박자에서도 넉넉할 때. 내려올 때보다 분명히 가벼워졌으면 한 단계, 이 경기에서 지켜 낸 박자가 있으면 그 박자로 곧장.
      // 처음부터 버거웠던 기기(그림 칩이 모자라면 일한 ms 가 그대로다)는 올라가지 않는다. 필살기 하나에 내려온 기기는 올라간다: 남은 경기를 모두 30 으로 보내지 않는다
      const calm = s.every > s.low && !s.stuck && share <= MISS_NONE;
      const light = calm && (!s.dropWork || w90 < s.dropWork * 0.75) && w90 < ROOM * s.v * (s.every - 1), back = calm && again() && w90 < ROOM_HELD * s.v * s.held;
      s.good = light || back ? s.good + 1 : 0;
      if (s.good >= (light ? UP_WINS : UP_WINS << s.ups)) { s.good = 0; s.want = back ? s.held : s.every - 1; s.wantAt = 0; }
    },
    settle(now, quiet) {
      if (!s.want || s.lock) return false;
      if (!s.wantAt) s.wantAt = now;
      const down = s.want > s.every;
      if (!quiet && !(down && now - s.wantAt > FORCE_MS)) return false;
      if (down && now - s.upAt < TRY_MS) s.stuck = true;
      if (!down) { s.upAt = now; s.ups += 1; }
      s.fine = 0;
      s.every = Math.min(s.high, Math.max(s.low, s.want));
      s.want = 0; s.changes += 1;
      clear();
      return true;
    },
  };
}

if (typeof document !== 'undefined') setTimeout(watchScreen, 1200);      // 첫 화면이 떠 있는 동안

// ── 보여 줄 시간 ─────────────────────────────────────────────────────────────

const DEBT_MAX = 2 / 60;       // 이보다 많이 밀린 시간은 버린다 (경기가 그 순간만큼 천천히 흐른다)

/**
 * 그림 사이의 진짜 시간 → 이번 그림에서 흐를 시간 (초).
 * rAF 의 시각은 '그리기 시작한 때' 다. 한 장이 늦으면 그 장이 늦게 보이고 다음 장은 제때 보이므로, 사이의 시간을 그대로 쓰면 멈췄다가 뛴다.
 * 그래서 고르게 흐르는 빠르기(avg)를 따라가고, 밀린 것은 한 장에 절반까지만 더 얹어 갚는다.
 */
export function createClock() {
  let avg = 0, debt = 0;
  return {
    get debt() { return debt; },
    reset() { avg = 0; debt = 0; },
    /** 흐르지 않은 시간을 잊는다 (느긋하게) */
    forgive() { debt = 0; },
    step(gap, period, screen) {
      const k = Math.round(gap / screen);
      const g = k >= 1 && Math.abs(gap - k * screen) < screen * 0.15 ? k * screen : gap;      // 시각의 잔떨림을 지운다
      if (!avg) avg = Math.max(g, 1e-4);
      const top = 3 * Math.max(period, 1 / 60);
      avg += (Math.min(g, top) - avg) * 0.12;
      if (Math.abs(avg - period) < period * 0.02) avg = period;
      debt += gap;
      const extra = debt - avg;
      const go = Math.max(0, avg + Math.max(-0.4 * avg, Math.min(0.5 * avg, extra * 0.4)));
      debt -= go;
      if (debt > DEBT_MAX) debt = DEBT_MAX;
      return go;
    },
  };
}

// ── 루프 ─────────────────────────────────────────────────────────────────────

/**
 * createLoop({ tick, frame, hz = 60, maxSteps = 5, fps = 60, pace = false, from = 0, fromWork = 0, screen = 0, note = null, onError })
 * → { start, stop, running, paused, setPaused, speed, setSpeed, calm, setCalm, setQuiet, stepOnce, renderOnce, frameNo, fps, setFps, pace, lock }
 * pace: 손으로 만지는 기기 (박자의 처음을 60 에 맞춘다). from · fromWork: 지난 경기가 머문 박자와 그때 한 장에 일한 ms (pace.memory, 0 이면 모름). screen: 화면 간격을 알면 ms (시험용).
 * note: 그림의 처음과 끝에 begin(f) · end(f) 가 불리는 것 (core/perfnote.js). onError(err, where) 는 tick · frame 이 던졌을 때(루프를 세운 뒤) 불린다. 없으면 console.error.
 * f 에 얹는 것: gap 앞 그림과의 사이(ms) · work 앞 그림에 이 루프가 일한 ms · lag 화면의 신호에서 이 부름까지 밀린 ms · period 지금 박자(ms) · screen 화면 간격(ms) ·
 *   slowest 박자가 더 내려갈 곳이 없다 · pace 박자 · tickMs 틱에 쓴 ms · spent 이번 그림에 일한 ms (끝난 뒤) · chip 앞 그림을 칩이 아직 그리고 있었나 (1 · 0, 모르면 -1. note 가 적는다)
 */
export function createLoop({ tick, frame, hz = 60, maxSteps = 5, fps = 60, pace = false, from = 0, fromWork = 0, screen = 0, note = null, onError = null } = {}) {
  const stepDt = 1 / hz;
  let running = false;
  let paused = false;
  let speed = 1;
  let calm = false;
  let quiet = true;
  const beat = createPace({ touch: pace, from, fromWork, screen });
  const clock = createClock();
  if (fps === 30) beat.cap(30);
  let due = false;             // 그림 하나가 갱신 바로 뒤에 불리기를 기다린다
  const later = createLater(picture);
  let rafId = 0;
  let lastNow = null;
  let acc = 0;
  let alpha = 0;
  let frameNo = 0;
  let busy = 0, work = 0;      // 지난 부름에 일한 ms · 지난 그림에 일한 ms
  let skipDt = false;          // 탭이 가려졌다 돌아온 첫 프레임은 rawDt = 0
  const f = { now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 0, steps: 0, paused: false, gap: 0, work: 0, lag: 0, period: 0, screen: 0, slowest: true, pace: beat, spent: 0, tickMs: 0, chip: -1 };

  const onVisibility = () => { if (typeof document !== 'undefined' && document.hidden) skipDt = true; };
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVisibility);

  function fail(err, where) {
    stop();
    if (onError) {
      try { onError(err, where); } catch (e2) { console.error('[hk:core] loop onError:', e2); }
    } else {
      console.error('[hk:core] loop ' + where + ':', err);
    }
  }

  function runTicks(n) {
    for (let i = 0; i < n; i++) tick();
  }

  function emitFrame(now, rawDt, dt, a, steps) {
    f.now = now;
    f.rawDt = rawDt;
    f.dt = dt;
    f.worldDt = dt;
    f.alpha = a;
    f.steps = steps;
    f.paused = paused;
    frameNo += 1;
    frame(f);
  }

  function onRaf(now) {
    if (!running) return;
    rafId = raf(onRaf);
    const draw = beat.raf(now, busy, lastNow);
    busy = 0;
    if (!draw || due) return;
    let rawDt = lastNow === null ? 0 : (now - lastNow) / 1000;
    lastNow = now;
    if (skipDt) { rawDt = 0; skipDt = false; beat.rest(); }
    f.gap = Math.max(rawDt, 0) * 1000; f.lag = Math.max(0, nowMs() - now); f.now = now;
    if (!paused) { beat.drew(f.gap, work); beat.settle(now, quiet); }
    if (later && !paused && beat.every > 1) { due = true; later.go(); } else picture();
  }

  /** 그림 하나: 밀린 틱을 돌고 그린다 */
  function picture() {
    due = false;
    if (!running) return;
    const t0 = nowMs(), now = f.now, rawDt = f.gap / 1000;
    f.work = work; f.period = beat.period; f.screen = beat.screen; f.slowest = beat.slowest;
    if (note && !paused) note.begin(f);
    let runDt = 0, steps = 0;
    if (!paused) {
      if (rawDt > 0) {
        runDt = clock.step(Math.min(rawDt, MAX_RAW_DT), beat.period / 1000, beat.screen / 1000);
        if (calm) { runDt = Math.min(runDt, CALM_STEPS * stepDt); clock.forgive(); }      // 밀린 시간은 쌓지 않고 버린다
      }
      acc += runDt * speed;
      // 10.5절: 배속 k 면 실제 1초에 60 × k 번. 한 프레임의 한도(maxSteps)도 k 배로 늘린다 — 보통 속도(k ≤ 1)에서는 그대로 5
      const cap = Math.ceil(maxSteps * Math.max(1, speed)), near = stepDt * 0.02;      // near: 틱의 경계에서 한 장에 0번 · 2번이 번갈아 나오지 않게
      while (acc >= stepDt - near && steps < cap) {
        acc -= stepDt;
        steps += 1;
        try { tick(); } catch (err) { fail(err, 'tick'); return; }
        if (!running || paused) break;
      }
      if (acc >= stepDt) acc %= stepDt;   // 밀린 step 은 버린다 (10.5절)
      alpha = Math.min(1, Math.max(0, acc * hz));
    }
    f.tickMs = nowMs() - t0;
    try { emitFrame(now, Math.min(rawDt, MAX_RAW_DT), paused ? 0 : runDt, alpha, steps); } catch (err) { fail(err, 'frame'); return; }
    busy = work = f.spent = nowMs() - t0;
    if (note && !paused) note.end(f);
  }

  function start() {
    if (running) return;
    running = true;
    lastNow = null;
    rafId = raf(onRaf);
  }

  function stop() {
    running = false;
    if (rafId) caf(rafId);
    rafId = 0;
  }

  function setPaused(v) {
    paused = !!v;
    if (!paused) { lastNow = null; clock.reset(); beat.rest(); }
  }

  function setSpeed(k) {
    const n = Number(k);
    if (Number.isFinite(n) && n > 0) speed = Math.min(8, Math.max(0.1, n));
  }

  /** 멈춘 채 tick() n 번 + frame() 한 번 (alpha = 1). 자동화가 쓴다 (16.3절의 __hk.step). */
  function stepOnce(n = 1) {
    const count = Math.max(0, Math.floor(n));
    try { runTicks(count); } catch (err) { fail(err, 'tick'); return false; }
    acc = 0;
    alpha = 1;
    const dt = Math.min(count * stepDt, MAX_RAW_DT);
    try { emitFrame(nowMs(), dt, dt, 1, count); } catch (err) { fail(err, 'frame'); return false; }
    return true;
  }

  /** frame() 만 한 번 (dt = 0). */
  function renderOnce() {
    try { emitFrame(nowMs(), 0, 0, alpha, 0); } catch (err) { fail(err, 'frame'); return false; }
    return true;
  }

  function dispose() {
    stop();
    if (later) later.close();
    if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', onVisibility);
  }

  return {
    start, stop, setPaused, setSpeed, stepOnce, renderOnce, dispose,
    setCalm(on) { calm = !!on; },
    /** 지금 박자를 바꿔도 되는 때인가 (공이 멈췄거나 필살기 · 컷인이 없는 때). 경기 장면이 틱마다 알린다 */
    setQuiet(on) { quiet = !!on; },
    get calm() { return calm; },
    setFps(v) { beat.cap(Number(v) === 30 ? 30 : 0); },
    /** 시험용: 박자를 n 번마다 한 번으로 묶는다 (0 이면 푼다) */
    lock(n) { beat.lock(n); },
    get pace() { return beat; },
    get running() { return running; },
    get paused() { return paused; },
    get speed() { return speed; },
    get frameNo() { return frameNo; },
    get fps() { return beat.rate <= 31 ? 30 : 60; },
    get alpha() { return alpha; },
  };
}
