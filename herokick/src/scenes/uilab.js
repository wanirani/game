// src/scenes/uilab.js — UI 실험실 (ARCHITECTURE 16.2절). 담당 ui.
//# allFunctionsCalledOnLoad
// 항목: 화면 15개(1.10절) + 화면의 갈래(컵 설정 · 우승, 드림팀 영웅 고르기, 수련 결과, 묻기 창, 수련 과제 판)
//       + hud:<회전목마 장면> + cutin:<영웅 id> + cutin:<영웅 id>@<갈래> (컷인의 갈래 표본: 슛 · 돌파 · 수비 · 세이브 · 격돌 · 짧은 띠).
// 화면은 가짜 자료(mockSummary · 가짜 경기 · 가짜 대진표 T.sampleCup)로 채워 띄운다. 화면을 닫는 누름(고르기 · 뒤로)이 와도
// 같은 항목을 다시 띄운다(실험실이니 흐름으로 넘어가지 않는다). 일시정지 · 하프타임 덮개 뒤에는 회전목마 경기를 돌린다.
// HUD · 컷인 항목은 회전목마(18.3절)를 진짜 렌더 모듈(stage · chars · fx · camera · HUD)로 돌린다. 컷인은 그 영웅의
// 궁극기(없으면 첫 필살기) 장면이다. ?touch=1 이면 HUD 항목에 터치 패드를 띄운다.
// check(): 화면 · 갈래 · 수련 과제 판 · 컷인 카드(영웅 40명)를 차례로 띄워 잰다 —
//   넘침  : ui- hud- ci- tp- 클래스 요소 가운데 scrollWidth > clientWidth + 1, 화면 판이 세로로 넘치는 것, 고를 칸이 창 밖인 것
//   없는 글자: t() 가 열쇠를 그대로 돌려준 것(글자가 열쇠 모양 · 채워지지 않은 {이름}), 번들 글꼴에 없는 글자(아래 GLYPH_OK 밖)
// 조작판 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외).

import { createLoop } from '../core/loop.js';
import { loadSheets } from '../core/sheets.js';
import { PARAM_SPEC } from '../core/params.js';
import { initialPick, buildQuickIntent } from '../ui/flow.js';

const SCREEN_IDS = Object.freeze(PARAM_SPEC.screen.values.slice());
/** 화면의 갈래 (같은 화면 파일의 다른 모습). 'drill:<과제 id>' 는 경기 위의 수련 과제 판 */
const VARIANTS = Object.freeze(['cup.setup', 'cup.champion', 'dream.pick', 'practice.result', 'practice.failed', 'confirm']);
const DRILL_IDS = Object.freeze(['move', 'pass', 'shot', 'curve', 'aerial', 'combo', 'tackle', 'dodge', 'special', 'clash', 'cross', 'guard']);   // practice.js 의 DRILLS 순서
/** 덮개 화면 뒤에서 돌리는 회전목마 장면 */
const BEHIND = Object.freeze({ pause: 'move', halftime: 'end', confirm: null });
const RESHOW_MS = 400;
const KEYLIKE = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;
const HOLE = /\{[a-zA-Z]+\}/;
const OWN_CLASS = /(^|\s)(ui|hud|ci|tp)-/;
const UI_CLASS = /(^|\s)ui-/;

/** 번들 글꼴(HK UI · HK Title 의 한국어 · 라틴 부분 집합)이 가진 글자: 인쇄 가능한 ASCII, 한글 음절, 한글 호환 자모, 빈칸 */
export function glyphOk(ch) {
  const c = ch.codePointAt(0);
  return (c >= 0x20 && c <= 0x7e) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0x3131 && c <= 0x318e) || c === 0x0a || c === 0x09 || c === 0xa0;
}

/** 글자 하나하나 → 글꼴에 없는 글자들 (겹침 없이) */
export function badGlyphs(s) {
  const out = new Set();
  for (const ch of String(s || '')) if (!glyphOk(ch)) out.add(ch);
  return Array.from(out);
}

let session = null;

function nextFrame() { return new Promise((r) => requestAnimationFrame(() => r())); }
async function frames(n) { for (let i = 0; i < n; i++) await nextFrame(); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function createSession(ctx) {
  const p = ctx.params || {};
  const ui = ctx.ui;
  const data = ctx.data;
  const frameOrder = [ctx.stage, ctx.chars, ctx.fx, ctx.camera, ui.hud].filter(Boolean);
  const eventOrder = [ctx.camera, ctx.stage, ctx.chars, ctx.fx, ui.hud].filter(Boolean);
  const heroes = data.listHeroes();
  const s = {
    item: null, seq: 0, mods: null, car: null, begun: false, reloading: null,
    loop: null, offs: [], panel: null, done: false, resolve: null,
    drill: null, touchOn: false, paused: false, cut: null,
  };
  const promise = new Promise((res) => { s.resolve = res; });

  // ── 모듈 (실험실 안에서만 받는다) ──

  async function mods() {
    if (!s.mods) {
      const [mock, T, P, practiceScreen] = await Promise.all([
        import('../dev/mockmatch.js'), import('../ui/tournament.js'), import('../ui/practice.js'), import('../ui/screens/practice.js'),
      ]);
      s.mods = { mock, T, P, practiceScreen };
    }
    return s.mods;
  }

  /** 컷인의 갈래 표본 'cutin:<영웅 id>@<갈래>': 갈래마다 이름이 가장 긴 필살기(넘침의 가장 나쁜 경우) + 격돌 · 짧은 띠 */
  function cutinVariants() {
    const out = [];
    for (const kind of ['shot', 'dribble', 'defense', 'save']) {
      let best = null;
      for (const h of heroes) {
        const sp = (data.heroSpecials(h.id) || {})[kind];
        if (sp && (!best || sp.name.length > best.n)) best = { id: h.id, n: sp.name.length };
      }
      if (!best) continue;
      out.push(`cutin:${best.id}@${kind}`);
      if (kind === 'save') out.push(`cutin:${best.id}@clash`);
      if (kind === 'shot') out.push(`cutin:${best.id}@short`);
    }
    return out;
  }
  function cutinItems() { return [...heroes.map((h) => 'cutin:' + h.id), ...cutinVariants()]; }
  function hudItems() { return s.mods ? s.mods.mock.CAROUSEL_SCENES.map((id) => 'hud:' + id) : []; }
  function allItems() {
    return [...SCREEN_IDS, ...VARIANTS, ...DRILL_IDS.map((d) => 'drill:' + d), ...hudItems(), ...cutinItems()];
  }

  // ── 가짜 자료 ──

  function quickIntent() {
    const pick = initialPick(data, null);
    return buildQuickIntent(ctx, pick, 7, null);
  }

  function playedMatch(M, phase) {
    const m = M.mock.createMockMatch({ phase, seed: 7 });
    const st = [
      { shots: 9, onTarget: 5, passesDone: 41, steals: 7, hits: 12, specials: 4, saves: 1, possessionTicks: 3900 },
      { shots: 6, onTarget: 2, passesDone: 33, steals: 9, hits: 10, specials: 3, saves: 3, possessionTicks: 3300 },
    ];
    m.teams.forEach((tm, i) => Object.assign(tm.stats, st[i]));
    m.score = [2, 1];
    m.tick = phase === 'halftime' ? 7200 : 14400;
    const recs = [[2, 'goals', 2], [2, 'assists', 0], [3, 'assists', 1], [7, 'goals', 1], [1, 'steals', 3], [6, 'knockdowns', 2], [5, 'saves', 3]];
    for (const [id, k, v] of recs) if (m.players[id] && m.players[id].rec) m.players[id].rec[k] = v;
    return m;
  }

  function passedRun(P, id, status) {
    const run = P.createDrillRun(id);
    run.status = status;
    run.ticks = status === 'passed' ? Math.round(run.limit * 0.42) : run.limit;
    run.goals.forEach((g, i) => { g.n = status === 'passed' || i === 0 ? g.need : Math.max(0, g.need - 1); });
    return run;
  }

  /** 화면 항목 → [화면 이름, params] */
  async function screenCall(id) {
    const M = await mods();
    const intent = quickIntent();
    const pick = { home: intent.config.home, away: intent.config.away, pitch: intent.config.pitch, half: intent.config.halfSeconds, diff: intent.config.difficulty, hazards: true, kiSpeed: 'normal', kiFull: false, watch: false };
    switch (id) {
      case 'teamselect': return ['teamselect', { side: 0, n: 1, total: 5, value: pick.home, random: false, dreams: [] }];
      case 'pitchselect': return ['pitchselect', { pick, n: 3, total: 5, dreams: [] }];
      case 'matchoptions': return ['matchoptions', { pick, n: 4, total: 5, dreams: [] }];
      case 'vs': return ['vs', { intent, auto: false, n: 5, total: 5 }];
      case 'loading': return ['loading', { intent, progress: 0.45 }];
      case 'halftime': return ['halftime', { match: playedMatch(M, 'halftime') }];
      case 'result': {
        const m = playedMatch(M, 'ended');
        return ['result', { summary: M.mock.mockSummary(m), intent: { type: 'match', config: { ...intent.config, home: m.cfg.home.id, away: m.cfg.away.id } } }];
      }
      case 'cup': return ['cup', { mode: 'bracket', cup: M.T.sampleCup(7, 5) }];
      case 'cup.setup': return ['cup', { mode: 'setup' }];
      case 'cup.champion': return ['cup', { mode: 'champion', cup: M.T.sampleCup(7, 7), cups: 2 }];
      case 'dream': return ['dream', { mode: 'edit', slot: 0 }];
      case 'dream.pick': return ['dream', { mode: 'pick', index: 1 }];
      case 'practice': return ['practice', { mode: 'list' }];
      case 'practice.result': return ['practice', { mode: 'result', run: passedRun(M.P, 'pass', 'passed'), rec: { newBest: true, record: { done: true, bestSec: 21.4, clears: 3 } } }];
      case 'practice.failed': return ['practice', { mode: 'result', run: passedRun(M.P, 'combo', 'failed'), rec: null }];
      case 'pause': return ['pause', {}];
      case 'help': return ['help', {}];
      default: return [id, {}];
    }
  }

  // ── 렌더 모듈 (HUD · 컷인 · 덮개 뒤) ──

  async function loadAll(info) { await Promise.all(frameOrder.map((m) => m.load(info))); }
  function beginAll(match) {
    ctx.match = match;
    for (const m of frameOrder) m.begin(match);
    s.begun = true;
    if (p.touch === true && ctx.bus) { ctx.bus.emit('match', { phase: 'begin', match }); s.touchOn = true; }
  }
  function endAll() {
    if (s.touchOn && ctx.bus) { ctx.bus.emit('match', { phase: 'load', match: ctx.match }); s.touchOn = false; }
    if (!s.begun) return;
    s.begun = false;
    for (const m of frameOrder) m.end();
    ctx.match = null;
  }

  function deliver(evs, match) { for (const ev of evs) for (const m of eventOrder) m.onEvent(ev, match); }

  function tick() {
    if (s.done || s.reloading || !s.car) return;
    const car = s.car;
    car.next();
    const m = car.match;
    if (car.changed) {
      const evs = m.events.slice();
      s.reloading = (async () => {
        endAll();
        await loadAll(s.mods.mock.mockInfo(m));
        if (s.done || s.car !== car) return;
        beginAll(m);
        deliver(evs, m);
      })().catch((err) => ctx.debug.error('ui', err)).finally(() => { s.reloading = null; });
      return;
    }
    deliver(m.events, m);
  }

  function frame(f) {
    if (s.done || s.reloading || !s.car || !s.begun) return;
    const m = s.car.match;
    f.worldDt = f.dt * (m.time ? m.time.vis : 1);
    for (const mod of frameOrder) mod.sync(m, f.alpha, f);
    for (const mod of frameOrder) mod.update(f.dt, f);
    if (ctx.stage && ctx.stage.render) ctx.stage.render(f);
  }

  /** 회전목마를 띄운다. opts = { scenes } | { special } */
  async function runCarousel(opts, seq) {
    const M = await mods();
    if (seq !== s.seq || s.done) return false;
    const car = M.mock.createCarousel({ seed: p.seed ?? 1, loop: true, ...opts });
    car.next();
    await loadAll(M.mock.mockInfo(car.match));
    if (seq !== s.seq || s.done) return false;
    s.car = car;
    beginAll(car.match);
    deliver(car.match.events, car.match);
    if (s.loop) { s.loop.setPaused(s.paused); s.loop.renderOnce(); }
    return true;
  }

  function stopCarousel() {
    endAll();
    s.car = null;
  }

  function heroSpecial(heroId) {
    const sp = data.heroSpecials(heroId);
    if (sp.ultimate) return sp.ultimate;
    return sp.shot || sp.dribble || sp.defense || sp.save || null;
  }

  /** 컷인 항목의 속: '<영웅 id>' (궁극기, 없으면 첫 필살기) 또는 '<영웅 id>@<갈래>' (shot · dribble · defense · save · ultimate · clash · short) */
  function cutinSpec(spec) {
    const [heroId, kind] = String(spec).split('@');
    let sps = null;
    try { sps = data.heroSpecials(heroId); } catch { sps = null; }
    if (!sps) return { heroId, kind: kind || '', sp: null };
    const sp = kind === 'clash' ? sps.save : kind === 'short' ? (sps.shot || heroSpecial(heroId)) : kind ? sps[kind] : heroSpecial(heroId);
    return { heroId, kind: kind || '', sp: sp || null };
  }

  // ── 화면 ──

  function clearScreen() {
    ui.hide();
    ui.loading(null);
    if (s.drill) { s.drill.unpaint(); if (ui.drill === s.drill) ui.drill = null; s.drill = null; }
    if (ui.cutin && ui.cutin.hide) ui.cutin.hide();
  }

  /** 화면 항목을 띄운다. 닫히면(고르기 · 뒤로) 같은 seq 동안 다시 띄운다 */
  async function openScreen(id, seq) {
    const [name, params] = await screenCall(id);
    if (seq !== s.seq || s.done) return;
    const open = () => {
      if (seq !== s.seq || s.done) return;
      let done;
      if (id === 'confirm') done = ui.confirm({ title: ui.t('dream.deleteAsk', { n: 1 }), body: ui.t('dream.deleteBody'), yes: ui.t('dream.delete'), no: ui.t('common.back') });
      else done = ui.show(name, params);
      Promise.resolve(done).then(() => { if (seq === s.seq && !s.done) setTimeout(open, RESHOW_MS); })
        .catch((err) => ctx.debug.error('ui', err));
    };
    open();
    // 화면이 실제로 붙을 때까지 (모드 화면은 처음에 받아 온다)
    for (let i = 0; i < 120 && seq === s.seq; i++) {
      if (id === 'loading' ? ctx.dom.screens.querySelector('.k2-load') : ui.cur) break;
      await nextFrame();
    }
  }

  async function openDrill(id, seq) {
    const M = await mods();
    if (seq !== s.seq || s.done) return;
    const intent = M.P.drillIntent(id, { home: 'kor', device: 'kb' });
    const sess = M.practiceScreen.drillSession(ui, intent, null);
    sess.run.ticks = Math.round(sess.run.limit * 0.35);
    sess.run.goals.forEach((g, i) => { g.n = i === 0 ? g.need : Math.floor(g.need / 2); });
    s.drill = sess;
    await runCarousel({ scenes: ['move'] }, seq);
    if (seq !== s.seq || s.done) return;
    sess.paint(s.car.match, ctx.dom.hud);
  }

  async function show(id, opts = {}) {
    const items = allItems();
    const item = items.includes(id) || id.startsWith('hud:') || id.startsWith('cutin:') ? id : null;
    if (!item) { ctx.debug.warn('ui', 'uilab: 모르는 항목 ' + id); return; }
    const seq = ++s.seq;
    while (s.reloading) await s.reloading;
    if (seq !== s.seq || s.done) return;
    clearScreen();
    stopCarousel();
    s.item = item;
    lab.current = item;
    if (s.panel) s.panel.set('item', item);
    if (item.startsWith('hud:')) {
      await runCarousel({ scenes: [item.slice(4)] }, seq);
    } else if (item.startsWith('cutin:')) {
      const sp = cutinSpec(item.slice(6)).sp;
      if (sp) await runCarousel({ special: sp.id }, seq);
    } else if (item.startsWith('drill:')) {
      await openDrill(item.slice(6), seq);
    } else {
      const behind = BEHIND[item];
      if (behind && !opts.noBehind) await runCarousel({ scenes: [behind] }, seq);
      await openScreen(item, seq);
    }
    if (seq !== s.seq || s.done) return;
    if (typeof document !== 'undefined' && document.fonts) await document.fonts.ready;
    await frames(2);
    await settleAnimations();
  }

  /** 끝이 있는 CSS 움직임(들어오는 화면의 미끄러짐 등)이 끝날 때까지 (최대 2초). 움직이는 중의 자리는 넘침으로 재지 않는다 */
  async function settleAnimations() {
    if (typeof document === 'undefined' || typeof document.getAnimations !== 'function') return;
    const finite = document.getAnimations().filter((a) => {
      const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity;
      return Number.isFinite(end) && a.playState === 'running';
    });
    if (!finite.length) return;
    await Promise.race([Promise.all(finite.map((a) => a.finished.catch(() => null))), sleep(2000)]);
    await frames(1);
  }

  // ── 검사 ──

  /** 눈에 보이는가 (display · visibility · 투명도 0 인 조상까지) */
  function seen(e) {
    if (!e.getClientRects().length) return false;
    if (typeof e.checkVisibility === 'function') return e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const cs = getComputedStyle(e);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  }

  /** 글자 마디를 바로 아래에 가졌는가 */
  function ownText(e) {
    if (e.tagName === 'INPUT') return true;
    for (const c of e.childNodes) if (c.nodeType === 3 && c.nodeValue.trim()) return true;
    return false;
  }

  /** 지금 화면에 붙은 우리 요소들을 잰다 → { overflow: [...], missing: [...], glyphs: [...], offscreen: [...] } */
  function measure(roots) {
    const out = { overflow: [], missing: [], glyphs: [], offscreen: [] };
    const vw = window.innerWidth, vh = window.innerHeight;
    const label = (e) => (e.className && typeof e.className === 'string' ? e.className.split(/\s+/).filter((c) => OWN_CLASS.test(' ' + c)).slice(0, 2).join('.') : e.tagName) + ' "' + (e.textContent || '').trim().slice(0, 24) + '"';
    for (const root of roots) {
      if (!root) continue;
      const all = root.querySelectorAll('*');
      for (const e of all) {
        if (!OWN_CLASS.test(' ' + (typeof e.className === 'string' ? e.className : ''))) continue;
        if (!seen(e)) continue;
        const cs = getComputedStyle(e);
        // 글자를 직접 가진 요소는 잘려도(overflow: hidden) 넘침. 글자 없는 틀은 화면(ui-)의 틀이 내용을 밖으로 삐져나오게 할 때만
        // (overflow: visible). HUD · 컷인 · 터치의 글자 없는 틀은 카드가 미끄러져 들어오는 무대라 밖에 둔 것이 일부러다.
        if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && (ownText(e) || (cs.overflowX === 'visible' && UI_CLASS.test(' ' + e.className)))) out.overflow.push(label(e) + ` ${e.scrollWidth}>${e.clientWidth}`);
        // 화면 판: 세로로 넘치면(스크롤해야 보이면) 넘침으로 친다
        if (e.classList.contains('ui-screen') && e.clientHeight > 0 && e.scrollHeight > e.clientHeight + 1) out.overflow.push(label(e) + ` 세로 ${e.scrollHeight}>${e.clientHeight}`);
      }
      // 글자: 보이는 글자 마디만
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const txt = n.nodeValue;
        if (!txt || !txt.trim()) continue;
        const host = n.parentElement;
        if (!host || !seen(host)) continue;
        const word = txt.trim();
        if (KEYLIKE.test(word) || HOLE.test(word)) out.missing.push(word.slice(0, 40));
        const bad = badGlyphs(txt);
        if (bad.length) out.glyphs.push(bad.map((ch) => 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ') + ' "' + word.slice(0, 24) + '"');
      }
      // 입력 칸의 글자 (드림팀 이름)
      for (const inp of root.querySelectorAll('input')) {
        const bad = badGlyphs(inp.value);
        if (bad.length) out.glyphs.push('input "' + inp.value.slice(0, 24) + '"');
      }
    }
    // 고를 칸이 창 밖에 있으면 (스크롤해야 닿으면) 넘침
    if (ui.cur) {
      for (const it of ui.cur.items) {
        const r = it.el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.offscreen.push(label(it.el) + ` ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
      }
    }
    return out;
  }

  function rootsFor(item) {
    const d = ctx.dom || {};
    if (item.startsWith('cutin:')) return [d.cutin];
    if (item.startsWith('drill:') || item.startsWith('hud:')) return [d.hud, d.cutin];
    return [d.screens];
  }

  /** 컷인 카드만 (3D 없이): 가짜 경기 위에 show → 정지의 at(0…1) 쯤으로 sync. spec = cutinSpec 의 글자 */
  async function cutinCard(spec, at = 0.45) {
    const M = await mods();
    const c = cutinSpec(spec);
    const sp = c.sp;
    if (!sp || !ui.cutin) return false;
    const hero = data.getHero(c.heroId);
    const m = M.mock.createMockMatch({ home: hero.team, seed: 3 });
    const pl = m.players.find((x) => x.heroId === c.heroId);
    if (!pl) return false;
    if (c.kind === 'short') m.cfg.options.cutin = 'short';
    let meet = null;
    if (c.kind === 'clash') {   // 상대의 필살 슛과 만났다 → 두 영웅의 반반 그림 (data/cutin_rule.js splitCard)
      const foe = m.players.find((x) => x.team !== pl.team && (data.heroSpecials(x.heroId) || {}).shot);
      if (foe) { m.ball.sp = { id: data.heroSpecials(foe.heroId).shot.id, by: foe.id }; meet = { id: m.ball.sp.id, by: foe.id }; }
    }
    const len = c.kind === 'short' ? 30 : 90;
    m.cine = { kind: 'cutin', t: Math.max(1, Math.round(len * at)), len, specialId: sp.id, by: pl.id };
    if (typeof ui.cutin.load === 'function') await ui.cutin.load({ heroIds: m.players.map((x) => x.heroId) });   // 틀 · 그림을 받는다 (경기의 load 가 하는 일)
    ui.cutin.show({ type: 'special', phase: 'cutin', id: sp.id, by: pl.id, kind: sp.kind, ultimate: sp.kind === 'ultimate', len, ...(meet ? { split: len, vs: meet } : {}) }, m);
    ui.cutin.sync(m, 1);
    s.cut = { m, cine: m.cine, len, tick0: m.tick };
    await frames(2);
    return true;
  }

  /** 띄운 컷인 카드를 틱 t 의 모습으로 (정지 길이를 넘으면 장면으로 넘겨주는 꼬리) — 프레임 띠를 찍을 때 */
  function cutinAt(t) {
    const c = s.cut;
    if (!c || !ui.cutin) return false;
    if (t <= c.len) { c.m.cine = c.cine; c.cine.t = Math.max(1, Math.round(t)); c.m.tick = c.tick0; }
    else {
      if (c.m.cine) { c.m.cine = null; c.m.tick = c.tick0; ui.cutin.sync(c.m, 0); }
      c.m.tick = c.tick0 + Math.round(t - c.len);
    }
    ui.cutin.sync(c.m, 0);
    return true;
  }

  /**
   * 화면 · 갈래 · 과제 판 · 컷인 카드를 차례로 띄워 잰다 → LabCheck.
   * opts = { items: [항목 id] (없으면 위 모두), hud: true 면 HUD 장면도 (3D 를 돌리므로 느리다) }
   */
  async function check(opts = {}) {
    await mods();
    const keep = s.item;
    const list = opts.items || [...SCREEN_IDS, ...VARIANTS, ...DRILL_IDS.map((d) => 'drill:' + d), ...(opts.hud ? hudItems() : []), ...cutinItems()];
    const items = [];
    const counts = { overflow: 0, missing: 0, glyphs: 0, offscreen: 0 };
    for (const id of list) {
      if (s.done) break;
      let r;
      if (id.startsWith('cutin:')) {
        const seq = ++s.seq;
        clearScreen();
        stopCarousel();
        if (seq !== s.seq) break;
        const ok = await cutinCard(id.slice(6));
        if (!ok) { items.push({ name: id, ok: true, value: 0, limit: 0, skipped: true, note: '필살기 없음' }); continue; }
        r = measure(rootsFor(id));
        ui.cutin.hide();
      } else {
        await show(id, { noBehind: true });
        if (id.startsWith('hud:')) { s.loop.setPaused(true); s.loop.stepOnce(30); await frames(2); }
        r = measure(rootsFor(id));
      }
      const n = r.overflow.length + r.missing.length + r.glyphs.length + r.offscreen.length;
      counts.overflow += r.overflow.length;
      counts.missing += r.missing.length;
      counts.glyphs += r.glyphs.length;
      counts.offscreen += r.offscreen.length;
      const note = [
        r.overflow.length ? '넘침 ' + r.overflow.slice(0, 4).join(' | ') : '',
        r.offscreen.length ? '창 밖 ' + r.offscreen.slice(0, 3).join(' | ') : '',
        r.missing.length ? '열쇠 ' + r.missing.slice(0, 4).join(' | ') : '',
        r.glyphs.length ? '글꼴에 없음 ' + r.glyphs.slice(0, 4).join(' | ') : '',
      ].filter(Boolean).join(' / ');
      items.push({ name: id, ok: n === 0, value: n, limit: 0, skipped: false, note });
    }
    const size = typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '';
    items.push({ name: 'overflow', ok: counts.overflow + counts.offscreen === 0, value: counts.overflow + counts.offscreen, limit: 0, skipped: false, note: size });
    items.push({ name: 'missingGlyph', ok: counts.missing + counts.glyphs === 0, value: counts.missing + counts.glyphs, limit: 0, skipped: false, note: `열쇠 ${counts.missing}, 글꼴 ${counts.glyphs}` });
    const res = { ok: items.every((it) => it.skipped || it.ok), items, counts, size };
    lab.last = res;
    if (s.panel) s.panel.set('info', `${res.ok ? '통과' : '실패'} ${size} 넘침 ${counts.overflow + counts.offscreen} 없는 글자 ${counts.missing + counts.glyphs}`);
    if (keep && !s.done) await show(keep);
    return res;
  }

  // ── Lab ──

  const lab = {
    id: 'uilab',
    items() { return allItems().map((id) => ({ id, label: id })); },
    current: null,
    show,
    pause(on) {
      s.paused = !!on;
      if (s.loop) s.loop.setPaused(s.paused);
      if (s.panel) s.panel.set('pause', s.paused);
    },
    seek() { /* 회전목마는 되감을 수 없다 */ },
    check,
    last: null,
    measure: () => measure([ctx.dom.screens, ctx.dom.hud, ctx.dom.cutin]),
    cutinCard, cutinAt,
  };

  function nextItem(dir) {
    const list = allItems();
    const i = list.indexOf(s.item);
    show(list[(i + dir + list.length) % list.length]).catch((err) => ctx.debug.error('ui', err));
  }

  function onKey(e) {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    switch (e.key) {
      case '[': nextItem(-1); break;
      case ']': nextItem(1); break;
      case ' ': if (s.car) { lab.pause(!s.paused); e.preventDefault(); } break;
      case '.': if (s.loop && s.paused) s.loop.stepOnce(1); break;
      case ',': if (s.loop && s.paused) s.loop.renderOnce(); break;
      default: break;
    }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('uilab', {
      title: '화면 실험실',
      rows: [
        { id: 'item', label: '항목', kind: 'select', value: s.item, options: allItems(), onChange: (v) => show(v).catch((err) => ctx.debug.error('ui', err)) },
        { id: 'pause', label: '멈춤', kind: 'toggle', value: false, onChange: (v) => lab.pause(!!v) },
        { id: 'check', label: '검사', kind: 'button', onChange: () => { check().catch((err) => ctx.debug.error('ui', err)); } },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  function provideSim() {
    if (ctx.loadSim) return;
    let pr = null;
    ctx.loadSim = () => {
      if (!pr) pr = import('../sim/index.js').catch((err) => { pr = null; throw err; });
      return pr;
    };
  }

  async function run() {
    provideSim();
    s.loop = createLoop({ tick, frame, onError(err) { ctx.debug.error('ui', err); } });
    ctx.loop = s.loop;
    await mods();
    const items = allItems();
    const want = p.item || p.screen || 'title';
    if (!items.includes(want)) ctx.debug.warn('ui', 'uilab: 모르는 항목 ' + want);
    s.panel = makePanel();
    s.loop.start();
    await show(items.includes(want) ? want : 'title');
    if (s.done) return promise;
    ctx.debug.register('lab', lab);
    ctx.debug.register('uilab', lab);
    window.addEventListener('keydown', onKey);
    s.offs.push(() => window.removeEventListener('keydown', onKey));
    ctx.debug.markReady('lab');
    return promise;
  }

  function close() {
    if (s.done) return;
    s.done = true;
    s.seq++;
    clearScreen();
    if (s.loop) { s.loop.dispose(); if (ctx.loop === s.loop) ctx.loop = null; }
    for (const off of s.offs) off();
    s.offs = [];
    if (s.panel) { s.panel.remove(); s.panel = null; }
    endAll();
    s.resolve(null);
  }

  return { run, close };
}

export default {
  id: 'uilab',
  async enter(ctx) {
    await loadSheets('match');      // HUD · 컷인 · 화면 이펙트의 스타일시트는 타이틀에서 받지 않는다 (core/sheets.js)
    const mine = createSession(ctx);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close();
    session = null;
  },
};
