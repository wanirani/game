// src/scenes/match.js — 경기 장면의 배선 (ARCHITECTURE 12.8 · 18.3 · 16.3절).
//# allFunctionsCalledOnLoad
// 시뮬레이션(또는 ?mock=1 의 회전목마)이 상태와 사건을 만들고, 렌더 모듈 여섯이 12.1절의 차례로 받는다.
// 경기 장면은 match 를 고치지 않는다 — 고치는 것은 sim.step · sim.debugScenario (또는 회전목마) 뿐이다.

import { createLoop } from '../core/loop.js';
import { matchIntentFromParams, parseDoItem } from '../core/params.js';
import { rotateStick } from '../core/input.js';
import { cleanSetting } from '../core/save.js';
import { loadSheets } from '../core/sheets.js';
import { BALANCE } from '../data/index.js';
import { onStage } from '../data/cutin_rule.js';
import { Subtitle } from '../ui/subtitle.js';
import { again } from '../core/retry.js';
import { breathe } from '../core/slice.js';
import { warmUp, drawn } from '../gfx/warmup.js';
import { settleShapes } from './shapes.js';
import { createPerfNote, savePerf, LAP } from '../core/perfnote.js';      // [P] 끊김의 기록

const EVENT_RING = 600;
const WARM_TICKS = 600;              // 몸풀기 경기의 길이 (10초: 입장 장면 뒤의 첫 공방까지)
let warmed = false;
const LOADED = 0.8;                  // 로딩 막대에서 여기까지는 파일 받기, 나머지는 막 뒤의 준비 (ui/screens/loading.js 의 FILES 와 같은 값)
// 시점 단추가 도는 차례 (설정 cameraView 의 값 — gfx/camera.js 와 같은 BALANCE.camera.viewOrder)와 알림 길이 (실제 틱)
const VIEW_ORDER = (BALANCE.camera.viewOrder || ['diagonal', 'broadcast', 'close']).slice();
const VIEW_TOAST_TICKS = BALANCE.input.viewToastTicks;
const CLOCK = typeof performance !== 'undefined' ? performance : Date, perfNow = () => CLOCK.now();      // 온 세상의 이름 performance 를 묻는 것이 시각을 묻는 것보다 비싸다

let session = null;

// ── 시뮬레이션 받기 ──────────────────────────────────────────────────────────

// 계약과 다름: 12.8절은 `import * as sim from '../sim/index.js'` 를 맨 위에 둔다. 그러면 ?mock=1 (시뮬레이션 없이 도는 받침)도
// sim 파일이 다 있어야 뜬다. 그래서 진짜 경기를 열 때만 같은 파일을 글자 그대로의 import() 로 받는다 (내보내는 이름 · 쓰는 법은 같다).
async function loadSim(ctx) {
  const p = ctx.params;
  if (p.stub && !p.dev) console.warn('[hk:core] stub 은 dev=1 일 때만 듣는다 — 진짜 시뮬레이션을 씀');
  if (p.stub && p.dev) {
    const parts = String(p.stub).split(',');
    const [core, fb] = await again(() => Promise.all([import('../sim/core.js'), import('../sim/fallback.js')]));
    const ai = parts.includes('ai') ? fb.FallbackAI : await again(() => import('../sim/ai/index.js'));
    const specials = parts.includes('specials') ? fb.FallbackSpecials : await again(() => import('../sim/specials/index.js'));
    return core.makeSim({ ai, specials });
  }
  return again(() => import('../sim/index.js'));
}

function infoOf(match, data) {
  const specials = match.players.flatMap((p) => Object.values(p.d.sp).filter(Boolean).map((id) => data.getSpecial(id)));
  const unique = [...new Map(specials.map((s) => [s.id, s])).values()];
  return {
    home: match.cfg.home, away: match.cfg.away, pitch: data.getPitch(match.cfg.pitch),
    who: match.players.map((p) => data.whoOf(match, p)), heroIds: match.players.map((p) => p.heroId).filter(Boolean), specials: unique,
    summons: [...new Set(unique.map((s) => s.summon).filter(Boolean))],
  };
}

/**
 * 경기를 만들 설정에 이 기기의 것 셋을 얹는다.
 *   controlScheme (FOOTBALL2 부록 B.5): 사람의 단추를 sim 이 어떤 뜻으로 풀지 ('football' | 'classic'). 장치 입력이 쓰는 방식(ctx.input.scheme =
 *     주소 scheme= · 설정 · 기본값)과 늘 같아야 한다. 수련의 시범('script' 장치)도 같다 — 대본(ui/practice.js createDemo)이 경기의 방식을 보고 단추를 고른다.
 *   options.recvAssist · flightSlow (PLAY3 2.1 · 2.7): 메뉴와 주소가 넣어 온다. 빠져 있으면(도전 모드처럼 의도를 스스로 만드는 곳) 설정에서 채운다.
 */
function withScheme(config, ctx) {
  const S = ctx.settings || {};
  const o = config.options || {};
  const from = (key) => o[key] ?? cleanSetting(key, S[key]) ?? BALANCE.modes.options[key];
  return {
    ...config,
    controlScheme: (ctx.input && ctx.input.scheme) || config.controlScheme || 'classic',
    options: { ...o, recvAssist: from('recvAssist'), flightSlow: from('flightSlow') },
  };
}

/**
 * 진짜 시뮬레이션을 감싼 몰이꾼: 회전목마와 같은 모양으로 장면이 다룬다.
 * hook (ui.matchHook 이 준 것, 수련 과제 · 자유 연습): 경기를 만들 때 begin(match), 매 sim.step 바로 뒤 step(match),
 * ended(match) 가 참이면 경기를 닫고, summary(요약) 가 있으면 요약이 그것을 거쳐 나온다(도전 모드의 미션 세기). hook 은 match 를 sim.debugScenario(8.7절)로만 고친다.
 */
function simDriver(ctx, sim, intent, hook = null) {
  let config = intent.config;
  const make = () => sim.createMatch(withScheme(config, ctx));      // config 는 받은 그대로 둔다 — 다시 할 때 그때의 설정을 얹는다
  let match = make();
  if (hook) hook.begin(match);
  return {
    kind: 'sim',
    intent,
    get match() { return match; },
    info() { return { ...infoOf(match, ctx.data), context: intent.context || null }; },
    step(inputs) { sim.step(match, inputs); if (hook) hook.step(match); return false; },
    skip(n) { for (let i = 0; i < n; i++) { sim.step(match, [], { skipCine: true }); if (hook) hook.step(match); } return false; },
    /**
     * 파일을 받는 동안: 같은 두 팀의 다른 경기를 WARM_TICKS 틱 굴려 버린다. 규칙과 컴퓨터의 생각은 처음 도는 몇 초가 훨씬 느려서
     * (브라우저가 그제야 코드를 짠다) 킥오프 휘슬에서 멈칫했다. 진짜 경기는 건드리지 않는다 (경기 상태는 모두 match 안에 있다)
     */
    async warm(stop) {
      if (warmed) return;                          // 한 번 방문에 한 번이면 된다
      warmed = true;
      try {
        const m = sim.createMatch(withScheme(config, ctx));
        for (let i = 0; i < WARM_TICKS && !stop(); i++) { sim.step(m, []); await breathe(); }
      } catch (err) { console.warn('[hk:core] 몸풀기 경기를 건너뜀:', err); }
    },
    scenario(sc) { return !!sim.debugScenario(match, sc); },
    hash() { return sim.hashMatch(match); },
    summary() { const s = sim.summarize(match); return hook && hook.summary ? hook.summary(s) : s; },
    ended() { return match.phase === 'ended' || !!(hook && hook.ended(match)); },
    reset(seed) {
      if (seed !== undefined) config = { ...config, seed };
      match = make();
      if (hook) hook.begin(match);
    },
    dispose() { if (hook) hook.dispose(); },
    nextArg(seed) { return { ...intent, config: seed === undefined ? config : { ...config, seed } }; },
  };
}

/** ?mock=1 — src/dev/mockmatch.js 의 회전목마 (18.3절). 끝나지 않고 돈다. */
function mockDriver(ctx, mock, seed) {
  const p = ctx.params;
  const known = (list, id) => (id && list.some((x) => x.id === id) ? id : undefined);
  const opts = () => ({
    seed, special: p.special ?? null,
    home: known(ctx.data.listTeams(), p.home), away: known(ctx.data.listTeams(), p.away), pitch: known(ctx.data.listPitches(), p.pitch),
  });
  let car = mock.createCarousel(opts());
  return {
    kind: 'mock',
    intent: null,
    get match() { return car.match; },
    get carousel() { return car; },
    info() { return mock.mockInfo(car.match); },
    step() { car.next(); return car.changed; },
    skip(n) {
      let changed = false;
      for (let i = 0; i < n; i++) { car.next(); changed = changed || car.changed; }
      return changed;
    },
    scenario() { return false; },
    hash() { return mock.mockHash(car.match); },
    summary() { return mock.mockSummary(car.match); },
    ended() { return false; },
    reset(s) { if (s !== undefined) seed = s; car = mock.createCarousel(opts()); },
    nextArg(s) { return { mock: true, seed: s === undefined ? seed : s }; },
  };
}

async function makeDriver(ctx, arg) {
  const p = ctx.params;
  if (p.mock) {
    const mock = await import('../dev/mockmatch.js');
    return mockDriver(ctx, mock, arg && arg.mock ? arg.seed : (p.seed ?? 1));
  }
  const intent = arg && arg.config ? arg : matchIntentFromParams(p, ctx.settings, ctx.save);
  // 화면의 거리 표시(ui/hudhelp.js)가 규칙과 같은 셈을 쓴다. ui 는 sim 을 들여오지 않으므로 장면이 건넨다 (이미 받은 묶음 안의 파일이다)
  const [sim, range] = await Promise.all([loadSim(ctx), again(() => import('../sim/range.js'))]);
  ctx.shotRange = range.shotRange;
  const hook = ctx.ui && typeof ctx.ui.matchHook === 'function' ? await ctx.ui.matchHook(intent, sim) : null;
  return simDriver(ctx, sim, intent, hook);
}

/** 짧은 문법 문자열(';' 로 이은 여럿도) 또는 8.7절의 객체 → Scenario[] */
function scenariosOf(s) {
  if (s && typeof s === 'object') return [s];
  if (typeof s !== 'string') return [];
  return s.split(';').map((item) => parseDoItem(item)).filter(Boolean);
}

// ── 한 경기의 세션 ───────────────────────────────────────────────────────────

function createSession(ctx, driver) {
  const p = ctx.params;
  const frameOrder = [ctx.stage, ctx.chars, ctx.fx, ctx.camera, ctx.ui.hud, ctx.audio, new Subtitle(ctx)];      // 자막은 소리 뒤에: 이번 프레임에 나온 대사까지
  const eventOrder = [ctx.camera, ctx.stage, ctx.chars, ctx.fx, ctx.ui.hud, ctx.audio];
  const ring = [];
  const s = {
    loop: null, begun: 0, done: false, firstFrame: false, pausing: false, menuPaused: false,
    reloading: null, reloadAgain: false, pending: [], offs: [], resolve: null, cmds: null,
  };

  const promise = new Promise((resolve) => { s.resolve = resolve; });

  function remember(evs) {
    for (let i = 0; i < evs.length; i++) ring.push(evs[i]);
    if (ring.length > EVENT_RING) ring.splice(0, ring.length - EVENT_RING);
  }

  function deliver(evs, match) {
    remember(evs);
    if (s.note) for (let i = 0; i < evs.length; i++) { const e = evs[i]; s.note.saw(e.type); if (e.type === 'special') s.note.sawSpecial(e.id); }      // [P]
    for (let i = 0; i < evs.length; i++) for (const m of eventOrder) m.onEvent(evs[i], match);
  }

  let early = null;                       // 파일이 오는 동안 prepare 까지 마친 모듈
  /** first: 경기를 처음 여는 때. HUD 의 준비(얼굴 · 컷인 글자의 크기)는 다른 모듈을 기다리지 않으므로 나머지 파일이 오는 동안 해 둔다 */
  async function loadAll(first = false) {
    const info = driver.info(), hud = ctx.ui.hud, match = driver.match;
    early = null;
    ctx.ui.loading(0, ctx.ui.t('loading.match'));
    await Promise.all(frameOrder.map(async (m) => {
      await m.load(info);
      if (first && m === hud && m.prepare && !s.done) { await m.prepare(match); early = m; }
    }));
  }
  /** 내 선수의 마디 (GROW_SPEC 2.4 · 10.3): 도전 모드의 경기가 킥오프 앞에 한 번 넘긴다. 없으면 모두 0 이다. sim 은 이 칸을 받지 않는다 */
  function grown() {
    const X = driver.info().context, C = X && X.career ? X.career : null, grow = C && C.grow ? C.grow : null, slot = grow ? C.mySlot : -1;
    if (ctx.fx.setGrow) ctx.fx.setGrow(grow, slot);
    if (ctx.audio.setGrow) ctx.audio.setGrow(grow, slot);
  }

  /** 모듈마다 begin. 사이사이 숨을 쉬어 로딩 화면이 멈추지 않는다. prepare(match) 가 있는 모듈은 begin 이 쓸 것을 먼저, ready(match) 가 있는 모듈은 begin 뒤에 할 일을 토막 내어 한다 */
  async function beginAll(match) {
    ctx.match = match;
    s.begun = 0;
    grown();
    for (const m of frameOrder) {
      ctx.ui.loading(LOADED + (0.95 - LOADED) * s.begun / frameOrder.length);
      if (m.prepare && m !== early) await m.prepare(match);
      await breathe();
      if (s.done) return;
      m.begin(match);
      s.begun += 1;
      if (m.ready) await m.ready(match);
      if (s.done) return;
    }
  }

  function endAll() {
    const n = s.begun;
    s.begun = 0;
    for (let i = 0; i < n; i++) frameOrder[i].end();
  }

  /** 막(로딩 화면)을 걷는다. 첫 그림이 할 일 — 셰이더 짜기 · 그림 올리기 · 글자판 짓기 — 을 막 뒤에서 다 하고, 안 보이는 그림 두 장을 그려 본 다음에 (17.3절) */
  const still = { now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: false, silent: true };
  async function lift() {
    const over = () => s.done, hold = ctx.dom && ctx.dom.hud;
    if (hold) hold.classList.add('hk-hold');              // HUD 의 등장 동작은 막이 걷힌 뒤에 흐른다
    try {
      for (let i = 0; i < 2 && !s.done; i++) {
        settleShapes(ctx, driver.match);
        await warmUp(ctx.stage, over);                     // 둘째 번: 첫 그림이 새로 세운 것(소환물 …)까지
        await breathe(0);
        if (s.done) break;
        ctx.ui.loading(0.96 + 0.02 * i);
        still.now = perfNow();
        for (const m of frameOrder) { m.sync(driver.match, 1, still); await breathe(); if (s.done) break; }
        if (s.done) break;
        for (const m of frameOrder) m.update(0, still);
        await breathe();
        if (s.done) break;
        if (!i) await rehearse();
        ctx.stage.render(still);
      }
      await drawn(ctx.stage, over);
    } catch (err) { console.warn('[hk:core] 막 뒤의 준비를 건너뜀:', err); }
    if (hold) hold.classList.remove('hk-hold');
    ctx.ui.loading(null);
  }

  /** 골 장면의 셈을 막 뒤에서 미리 해 본다 (첫 골이 끊기지 않게). 실패해도 경기는 그대로 연다 */
  async function rehearse() {
    if (!ctx.camera.rehearse) return;
    try { for (const _ of ctx.camera.rehearse(driver.match)) { await breathe(); if (s.done) return; } } catch (err) { console.warn('[hk:core] 골 장면의 연습을 건너뜀:', err); }
  }

  function resyncAll() { for (const m of frameOrder) m.resync(driver.match); }

  /** 회전목마가 경기를 바꿨다 (18.3절): end → load(mockInfo) → begin. 그동안 쌓인 사건은 새 경기의 것만 넘긴다. */
  function reload() {
    if (s.reloading) { s.reloadAgain = true; return s.reloading; }
    s.reloading = (async () => {
      do {
        s.reloadAgain = false;
        endAll();
        ctx.match = driver.match;
        await loadAll();
        if (s.done) return;
        await beginAll(driver.match);
        if (s.done) return;
      } while (s.reloadAgain);
      ctx.ui.loading(null);
      const evs = s.pending.filter((e) => e.match === driver.match);
      s.pending = [];
      for (const e of evs) deliver(e.evs, e.match);
    })().finally(() => { s.reloading = null; });
    return s.reloading;
  }

  /**
   * 카메라 기준 스틱 (FOOTBALL2 8.1): 사람 장치의 스틱을 카메라 요만큼 돌려 sim 에 넘긴다 — 논리 명령이 되기 전 이 한 곳에서만.
   * 대본('script' — 수련 시범 · 시험)과 설정 stickFrame 'world' 는 돌리지 않는다. 입력 기록 · AI · 리플레이는 경기장 좌표 그대로.
   */
  function stickYaw() {
    if (ctx.settings && ctx.settings.stickFrame === 'world') return 0;
    const cam = ctx.camera;
    return cam && typeof cam.stickYaw === 'function' ? Number(cam.stickYaw()) || 0 : 0;
  }

  function sampleInputs(match) {
    const humans = match.cfg.humans || [];
    const yaw = stickYaw();
    return (s.cmds = humans.map((h) => {
      const cmd = ctx.input.sample(h.device);
      return yaw && h.device !== 'script' ? rotateStick(cmd, yaw) : cmd;
    }));
  }

  // ── 이긴 경기의 끝 (gfx/endview.js) ──
  // 종료 단계에 들어서면 우리 편의 한 사람 곁으로 간다. 그 그림이 종료 단계보다 길어서, 경기가 끝난 뒤 end.left 틱을 더 기다렸다 닫는다.
  // 넘기기는 골 장면과 같다: 새로 누른 단추 하나. 아직 종료 단계면 남은 틱을 이 자리에서 다 돌린다 (사건은 모두 전한다)
  const end = { on: false, left: 0, was: true };
  const SKIP_KEYS = ['a', 'b', 'c', 's', 'ult', 'lob', 'through'];
  function skipEnd() {
    const down = driver.kind === 'sim' && (s.cmds || []).some((c) => c && SKIP_KEYS.some((k) => c[k])), hit = down && !end.was;
    end.was = down;
    return hit;
  }

  function endTick(match) {
    const can = ctx.fx.endTick(match), hit = skipEnd();
    if (can && hit) { while (!driver.ended()) { driver.step([]); deliver(driver.match.events, driver.match); } end.left = 0; }
    else if (driver.ended()) end.left -= 1;
    if (driver.ended() && end.left <= 0) finish(driver.summary());
  }

  function tick() {
    if (s.done) return;
    if (end.on && driver.ended()) { sampleInputs(driver.match); endTick(driver.match); return; }
    const t0 = perfNow();
    const before = driver.match;
    const changed = driver.step(driver.kind === 'sim' ? sampleInputs(before) : []);
    const match = driver.match;
    if (changed || s.reloading) {
      s.pending.push({ match, evs: match.events.slice() });
      if (s.pending.length > EVENT_RING) s.pending.shift();
      if (changed) reload();
    } else {
      deliver(match.events, match);
    }
    if (s.loop) s.loop.setQuiet(!match.cine && !(match.ball && match.ball.sp));      // [P] 박자는 조용한 때에만 바꾼다
    if (s.loop) s.loop.setCalm(onStage(match));        // 필살기가 날고 만나는 동안 그림이 밀리면 공이 뛰는 대신 천천히 흐른다 (core/loop.js)
    if (ctx.fx.replayTick) ctx.fx.replayTick(match);   // 다시 보기 버퍼 (FEEL F-12 — gfx/replay.js: 읽기만 한다)
    ctx.debug.sampleTick((perfNow() - t0) * 1000, 1);
    if (!changed && match.phase === 'fulltime' && !end.on && ctx.fx.endHold) { end.left = ctx.fx.endHold(match); end.on = end.left > 0; end.was = true; }
    if (end.on) { endTick(match); return; }
    if (driver.ended()) finish(driver.summary());
  }

  // stepUntil 의 한 틱 뒤: 그리지 않고 렌더 모듈의 상태만 실제 한 틱(1/60 초)만큼 흘린다. 끝에 한 번 그리는 장면이
  // 실제로 돌던 화면과 같아진다(번쩍임 · 글자 띠 · 컷인 · 카메라가 그동안 흐른 만큼). silent 는 자동 품질이 재지 않게.
  const quiet = { now: 0, rawDt: 1 / 60, dt: 1 / 60, worldDt: 0, alpha: 1, steps: 1, paused: false, silent: true };
  function quietFrame() {
    const match = driver.match;
    quiet.now = perfNow();
    quiet.worldDt = quiet.dt * match.time.vis;
    for (const m of frameOrder) m.sync(match, 1, quiet);
    for (const m of frameOrder) m.update(quiet.dt, quiet);
  }

  const lapOf = (m) => (m === ctx.chars ? LAP.chars : m === ctx.stage ? LAP.render : m === (ctx.ui && ctx.ui.hud) ? LAP.hud : LAP.rest);      // [P]

  function frame(f) {
    if (s.done || s.reloading) return;
    const match = driver.match;
    f.worldDt = f.dt * match.time.vis;
    const note = s.note;      // [P] 갈래마다 쓴 시간을 적는다 (core/perfnote.js)
    if (note) { note.lap(LAP.tick); note.quality(ctx.quality); }
    // 다시 보기 · 골 축하: chars · fx · camera 만 '보기 전용 경기'를 본다 (FEEL F-12 — sim 은 그대로, HUD · 소리 · 경기장은 진짜 경기)
    const rv = ctx.fx.replayView ? ctx.fx.replayView(match, f) : null;
    for (const m of frameOrder) {
      if (rv && (m === ctx.chars || m === ctx.fx || m === ctx.camera)) m.sync(rv.match, rv.alpha, f);
      else m.sync(match, f.alpha, f);
      if (note) note.lap(lapOf(m));
    }
    for (const m of frameOrder) { m.update(f.dt, f); if (note) note.lap(lapOf(m)); }
    ctx.stage.render(f);
    if (note) note.lap(LAP.render);
    if (f.rawDt > 0 && !f.paused) ctx.debug.sampleFrame(f.rawDt * 1000);
    if (!s.firstFrame) {
      s.firstFrame = true;
      ctx.debug.markReady('match');
      // ?perf=1 — 성능 판을 펴고 첫 프레임부터 잰다 (16.1절 (바)). 결과는 __hk.perf.stop() · __hk.perf.last
      const hk = typeof window !== 'undefined' ? window.__hk : null;
      if (p.perf && hk && hk.perf && !ctx.debug.perfOn) hk.perf.start();
      if (p.freeze) s.loop.setPaused(true);
    }
  }

  function finish(summary) {
    if (s.done) return;
    close(summary);
  }

  /** 세션을 닫는다. result 는 장면의 결과(Summary · null · 다시 연 장면의 Promise) */
  function close(result) {
    if (s.done) return;
    s.done = true;
    if (s.loop) { s.loop.dispose(); if (ctx.loop === s.loop) ctx.loop = null; }
    for (const off of s.offs) off();
    s.offs = [];
    const match = driver.match;
    endAll();
    if (s.note) { savePerf(ctx, s.note.close({ mode: match.cfg && match.cfg.mode, gpu: ctx.stage && ctx.stage.env ? ctx.stage.env.gpu : '' })); s.note = null; }      // [P] 저장은 결과 화면이 자리를 잡은 뒤에
    if (driver.dispose) driver.dispose();
    ctx.match = null;
    const summary = result && typeof result === 'object' && typeof result.then !== 'function' ? result : null;
    // 일시정지 메뉴에서 나가도(메뉴로 · 장면 바꿈) 일시정지를 푼다: bus 'pause' {paused:false} 가 소리를 깨우고
    // HUD · 컷인의 hk-paused 를 벗긴다(main.js). 빼먹으면 메뉴와 다음 경기가 소리 없이 흐린 HUD 로 남는다
    if (s.menuPaused) { s.menuPaused = false; ctx.bus.emit('pause', { paused: false, reason: 'menu' }); }
    ctx.bus.emit('match', { phase: 'end', match, summary });
    s.resolve(result);
  }

  async function settle() { while (s.reloading) await s.reloading; }

  // ── 일시정지 (12.8절) ──
  async function pauseFlow() {
    if (s.pausing || s.done || !s.loop) return;
    s.pausing = true;
    s.loop.setPaused(true);
    s.menuPaused = true;
    ctx.bus.emit('pause', { paused: true, reason: 'menu' });
    let choice = 'resume';
    try { choice = await ctx.ui.pauseMenu(); } catch (err) { ctx.debug.error('core', err); }
    s.pausing = false;
    if (s.done) return;
    if (choice === 'quit') { close(null); return; }
    if (choice === 'restart') await restartInPlace();
    if (s.done) return;
    s.loop.setPaused(false);
    s.menuPaused = false;
    ctx.bus.emit('pause', { paused: false, reason: 'menu' });
  }

  /** 일시정지 메뉴의 "다시 하기": 정지 중이어도 createMatch 부터 새로 (20.8절) */
  async function restartInPlace() {
    endAll();
    driver.reset();
    ring.length = 0;
    end.on = false; end.left = 0; end.was = true;
    s.pending = [];
    ctx.bus.emit('match', { phase: 'load', match: driver.match });
    await loadAll();
    if (s.done) return;
    await beginAll(driver.match);
    if (s.done) return;
    resyncAll();
    await lift();
    if (s.done) return;
    ctx.bus.emit('match', { phase: 'begin', match: driver.match });
  }

  /** 시점 단추(V · 패드 Back): 추적 시점 셋을 차례로 돌리고 새 시점 이름을 잠깐 띄운다. 설정 cameraView 에 저장된다(카메라는 bus 'settings' 로 바꾼다) */
  function cycleView() {
    if (s.done || !s.loop || s.loop.paused || !ctx.save) return;
    const order = VIEW_ORDER;
    const cur = order.indexOf(ctx.settings && ctx.settings.cameraView);
    const next = order[(cur + 1 + order.length) % order.length];
    ctx.save.setSetting('cameraView', next);
    const hud = ctx.ui && ctx.ui.hud;
    if (hud && typeof hud.banner === 'function') {
      hud.banner(ctx.ui.t('view.toast', { name: ctx.ui.t('set.view.' + next) }), { rank: 'small', ticks: VIEW_TOAST_TICKS });
    }
  }

  // ── __hk 의 경기 API (16.3절). register 는 함수 값을 getter 로 걸므로 함수는 () => fn 으로 넘긴다 ──
  function registerApi() {
    const api = {
      async step(n = 1) {
        s.loop.setPaused(true);
        s.loop.stepOnce(n);
        await settle();
        const m = driver.match;
        return { tick: m.tick, simTick: m.simTick, phase: m.phase };
      },
      async stepUntil(pred, maxTicks = 1800) {
        s.loop.setPaused(true);
        let used = -1;
        for (let i = 1; i <= maxTicks; i++) {
          tick();
          if (s.reloading) await settle();
          if (s.done) break;
          quietFrame();
          const m = driver.match;
          if (pred(m, m.events)) { used = i; break; }
        }
        if (!s.done) s.loop.stepOnce(0);
        return used;
      },
      async ffwd(seconds) {
        s.loop.setPaused(true);
        const changed = driver.skip(Math.round(Number(seconds) * 60));
        if (changed) await reload();
        resyncAll();
        s.loop.stepOnce(0);
        return driver.hash();
      },
      scenario(sc) {
        const list = scenariosOf(sc);
        let ok = list.length > 0;
        for (const one of list) ok = driver.scenario(one) && ok;
        resyncAll();
        if (s.loop.paused) s.loop.stepOnce(0);
        return ok;
      },
      resume() { s.loop.setPaused(false); },
      hash() { return driver.hash(); },
      summary() { return driver.summary(); },
      restart(seed) {
        const next = window.__hk.nextReady();
        close(ctx.scenes.go('match', driver.nextArg(seed)));
        return next;
      },
    };
    for (const [name, fn] of Object.entries(api)) ctx.debug.register(name, () => fn);
    ctx.debug.register('events', ring);
  }

  async function run() {
    ctx.bus.emit('match', { phase: 'load', match: driver.match });
    ctx.match = driver.match;
    await Promise.all([loadAll(true), driver.warm ? driver.warm(() => s.done) : null]);
    if (s.done) return promise;
    await beginAll(driver.match);
    if (s.done) return promise;

    const n = Math.round((p.ffwd ?? 0) * 60);
    if (n > 0 && driver.skip(n)) await reload();
    if (driver.kind === 'sim') for (const d of p.do ?? []) driver.scenario(d);
    else if (p.do && p.do.some((d) => d.type !== 'special')) console.warn('[hk:core] 회전목마(mock)는 do 를 듣지 않는다');
    resyncAll();
    await lift();
    if (s.done) return promise;

    s.offs.push(ctx.bus.on('menu:nav', (ev) => { if (ev && ev.dir === 'pause') pauseFlow(); }));
    s.offs.push(ctx.bus.on('input:view', () => cycleView()));
    // 설정(일시정지 → 설정)에서 조작 방식을 바꾸면 이 경기의 단추 뜻도 바로 바꾼다 (장치 배치는 core/input.js 가 바꾼다)
    s.offs.push(ctx.bus.on('input:scheme', () => { if (driver.kind === 'sim') driver.match.cfg.controlScheme = ctx.input.scheme; }));
    if (driver.kind === 'sim') s.note = createPerfNote({ renderer: ctx.stage && ctx.stage.renderer });      // [P]
    s.loop = createLoop({
      tick, frame, fps: p.fps ?? 60, pace: !!(ctx.stage && ctx.stage.env && ctx.stage.env.touch), note: s.note, ...(ctx.stage && ctx.stage.beat),      // [P] 지난 경기가 머문 박자에서
      onError(err) { ctx.debug.fatal('core', err); },
    });
    ctx.loop = s.loop;
    s.loop.setSpeed(p.speed ?? 1);
    registerApi();
    // 루프를 만든 뒤에 알린다 — 탭 가림 · 세로 덮개가 이미 떠 있으면 main 이 이 루프를 멈춘 채로 둔다 (17.5절)
    ctx.bus.emit('match', { phase: 'begin', match: driver.match });
    s.loop.start();
    return promise;
  }

  return { run, close, get done() { return s.done; } };
}

export default {
  id: 'match',
  async enter(ctx, arg) {
    // 경기의 스타일시트는 타이틀에서 받지 않는다 — 로딩 화면 · HUD 가 뜨기 전에 다 받는다 (core/sheets.js)
    const [driver] = await Promise.all([makeDriver(ctx, arg), loadSheets('match')]);
    const mine = createSession(ctx, driver);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close(null);
    session = null;
  },
};
