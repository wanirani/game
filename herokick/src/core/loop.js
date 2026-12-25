// src/core/loop.js — 고정 60Hz 시뮬레이션 + rAF 렌더 루프 (ARCHITECTURE 11.1 · 10.4 · 10.5절).
// 누적기에 rawDt × speed 를 더하고 1/hz 마다 tick(). 한 프레임에 maxSteps 까지, 나머지는 버린다.
// 느긋하게(setCalm): 필살기가 날아가고 만나는 동안에는 한 그림에 CALM_STEPS 틱까지만 돈다. 그림이 밀리면 공이 뛰는 대신 경기가 그만큼 천천히 흐른다.
//   sim 의 틱은 하나도 달라지지 않는다. 카메라와 효과(f.dt)도 같은 만큼만 흘러 공과 어긋나지 않는다.

const MAX_RAW_DT = 0.1;
const CALM_STEPS = 2;          // 1 이면 30 fps 로 그리는 기기에서 경기가 절반 빠르기가 된다

const raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(() => fn(nowMs()), 16));
const caf = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * 화면이 초에 몇 번 새로 그려지는가를 재서, 몇 번마다 한 번 그릴지 고른다 (손으로 만지는 기기만: pace).
 * 120 Hz 화면에서 매번 그리면 어떤 장은 8 ms, 어떤 장은 17 ms 걸려 고르지 않게 끊겨 보인다: 둘에 한 번씩 그리면 늘 60 으로 고르다.
 */
const PACE_N = 48;
function createPace(on) {
  const gaps = new Float32Array(PACE_N);
  let n = 0, last = 0, every = 1;
  return {
    get every() { return every; },
    tick(now) {
      if (!on) return;
      const gap = now - last;
      last = now;
      if (!(gap > 2 && gap < 60)) return;
      gaps[n++] = gap;
      if (n < PACE_N) return;
      n = 0;
      gaps.sort();
      const hz = 1000 / gaps[PACE_N >> 2];                   // 빠른 쪽 4분의 1 자리: 늦은 장에 속지 않는다
      every = Math.max(1, Math.floor(hz / 60 + 0.1));
    },
  };
}

/**
 * createLoop({ tick, frame, hz = 60, maxSteps = 5, fps = 60, pace = false, onError })
 * → { start, stop, running, paused, setPaused, speed, setSpeed, calm, setCalm, stepOnce, renderOnce, frameNo, fps, setFps }
 * onError(err, where) 는 tick · frame 이 던졌을 때(루프를 세운 뒤) 불린다. 없으면 console.error.
 */
export function createLoop({ tick, frame, hz = 60, maxSteps = 5, fps = 60, pace = false, onError = null } = {}) {
  const stepDt = 1 / hz;
  let running = false;
  let paused = false;
  let speed = 1;
  let calm = false;
  let renderEvery = fps === 30 ? 2 : 1;
  const beat = createPace(pace);
  let rafId = 0;
  let lastNow = null;
  let acc = 0;
  let alpha = 0;
  let rafCount = 0;
  let frameNo = 0;
  let skipDt = false;          // 탭이 가려졌다 돌아온 첫 프레임은 rawDt = 0
  const f = { now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 0, steps: 0, paused: false };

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
    rafCount += 1;
    beat.tick(now);
    const every = renderEvery * beat.every;
    if (every > 1 && rafCount % every !== 0 && lastNow !== null) return;
    let rawDt = lastNow === null ? 0 : (now - lastNow) / 1000;
    lastNow = now;
    if (skipDt) { rawDt = 0; skipDt = false; }
    rawDt = Math.min(Math.max(rawDt, 0), MAX_RAW_DT);
    const runDt = calm ? Math.min(rawDt, CALM_STEPS * stepDt) : rawDt;      // 밀린 시간은 쌓지 않고 버린다
    let steps = 0;
    if (!paused) {
      acc += runDt * speed;
      // 10.5절: 배속 k 면 실제 1초에 60 × k 번. 한 프레임의 한도(maxSteps)도 k 배로 늘린다 — 보통 속도(k ≤ 1)에서는 그대로 5
      const cap = Math.ceil(maxSteps * Math.max(1, speed));
      while (acc >= stepDt && steps < cap) {
        acc -= stepDt;
        steps += 1;
        try { tick(); } catch (err) { fail(err, 'tick'); return; }
        if (!running || paused) break;
      }
      if (acc >= stepDt) acc %= stepDt;   // 밀린 step 은 버린다 (10.5절)
      alpha = Math.min(1, acc * hz);
    }
    try { emitFrame(now, rawDt, paused ? 0 : runDt, alpha, steps); } catch (err) { fail(err, 'frame'); }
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
    if (!paused) lastNow = null;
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
    if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', onVisibility);
  }

  return {
    start, stop, setPaused, setSpeed, stepOnce, renderOnce, dispose,
    setCalm(on) { calm = !!on; },
    get calm() { return calm; },
    setFps(v) { renderEvery = Number(v) === 30 ? 2 : 1; },
    get running() { return running; },
    get paused() { return paused; },
    get speed() { return speed; },
    get frameNo() { return frameNo; },
    get fps() { return renderEvery === 2 ? 30 : 60; },
    get alpha() { return alpha; },
  };
}
