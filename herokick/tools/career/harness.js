// tools/career/harness.js — 도전 모드의 시험대 (게임에 들지 않는다). 진짜 ui · input · save · store 위에서 도전 모드를 처음부터 끝까지 돌린다.
//
//   node tools/serve.mjs 8123            그리고 브라우저에서 http://127.0.0.1:8123/tools/career/harness.html
//   ?skill=weak|normal|good              결과 모델의 실력 (없으면 normal)
//   ?seed=글                              새 선수의 시드를 정한다 (같은 글 → 같은 선수 · 같은 리그)
//   ?fast=1                              경기 대역을 바로 끝낸다
//   ?sound=1                             진짜 소리를 켠다
//   ?s14=0                               S-14 가 없는 요약(지금 게임의 모양)으로 넣는다
//   ?textzoom=1.3                        기기의 글자 크기 설정 (core/textzoom.js, 게임의 main.js 와 같은 길)
//
// 타이틀과 메뉴는 결정 횟수를 재기 위한 대역이다. 경기는 bot.mjs 의 결과 모델이 만든 점수를 1.4초 보여 주고 끝난다(Esc = 기권).
// 시험 도구는 window.__cr 을 쓴다: { ui, store, env, oks, sfx, errors, screens, pad(단추), last }.

const params = new URLSearchParams(location.search);
history.replaceState(null, '', '/' + location.search);           // 에셋과 스타일의 상대 주소를 게임과 같은 자리에서 푼다

if (Number(params.get('textzoom')) > 0) (await import('../../src/core/textzoom.js')).installTextZoom(Number(params.get('textzoom')));
const { createBus } = await import('../../src/core/bus.js');
const { createSave } = await import('../../src/core/save.js');
const { createAssets } = await import('../../src/core/assets.js');
const { createInput } = await import('../../src/core/input.js');
const { parseParams, withOverrides } = await import('../../src/core/params.js');
const data = await import('../../src/data/index.js');
const { UI } = await import('../../src/ui/index.js');
const { t } = await import('../../src/ui/text.js');
const inputMod = await import('../../src/core/input.js');
const bot = await import('./bot.mjs');
const { hashRng } = await import('../../src/career/rng.js');

const cr = window.__cr = { ui: null, ctx: null, oks: 0, clicks: 0, sfx: [], errors: [], screens: [], pad: null, last: null, matches: 0 };
window.addEventListener('error', (ev) => cr.errors.push(String(ev.message)));
window.addEventListener('unhandledrejection', (ev) => cr.errors.push(String((ev.reason && ev.reason.stack) || ev.reason)));

const setScale = () => document.documentElement.style.setProperty('--hk-scale', String(innerHeight / 720));
setScale();
addEventListener('resize', setScale);

const $ = (id) => document.getElementById(id);
const dom = { root: $('hk-root'), canvas: $('hk-canvas'), fx2d: $('hk-fx2d'), hud: $('hk-hud'), cutin: $('hk-cutin'), touch: $('hk-touch'), screens: $('hk-screens'), system: $('hk-system') };
const bus = createBus();
const save = createSave({ bus });
const gp = parseParams('');
const ctx = { params: gp, settings: withOverrides(save.settings, gp, bus), bus, save, assets: createAssets({}), input: null, scenes: null, loop: null, data, dom, quality: null, debug: null, stage: null, chars: null, fx: null, camera: null, ui: null, audio: null, match: null };

// 패드 흉내: __cr.pad(단추) → 누름, __cr.pad(null) → 뗌. 진짜 input.js 가 훑어 읽는다
let held = null;
let fake = null;
if (navigator.getGamepads) {
  const real = navigator.getGamepads.bind(navigator);
  navigator.getGamepads = () => (fake ? [{ ...fake, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === held, value: i === held ? 1 : 0 })) }] : real());
}
cr.pad = (b) => { fake = { index: 0, id: 'harness pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: performance.now() }; held = b; };

await ctx.assets.init();
if (data.loadData) await data.loadData();                        // 게임에서는 첫 장면이 받는다. 상점의 필살기 칸이 이 표를 읽는다
ctx.input = createInput(ctx);
if (ctx.input.attach) ctx.input.attach();
bus.on('menu:nav', (ev) => { if (ev && ev.dir === 'ok') cr.oks += 1; });
bus.on('ui:sfx', (ev) => { cr.sfx.push(ev.name); if (cr.sfx.length > 400) cr.sfx.shift(); });
if (document.fonts) document.fonts.load('20px "HK UI"').catch(() => {});

// prev · next · alt: core/input.js 가 아직 내지 않는다 (HOOKUP.md I절). 들어오면 이 다리는 저절로 빠진다
if (!inputMod.NAV_DIRS) {
  const KEYS = { KeyQ: 'prev', KeyE: 'next', Tab: 'alt' };
  addEventListener('keydown', (ev) => {
    const d = KEYS[ev.code];
    if (!d || ev.repeat || /^(INPUT|TEXTAREA)$/.test(ev.target.tagName || '')) return;
    ev.preventDefault();
    bus.emit('menu:nav', { dir: d });
  });
  const PAD = { 4: 'prev', 5: 'next', 3: 'alt' };
  const was = new Set();
  const loop = () => {
    requestAnimationFrame(loop);
    const p = navigator.getGamepads && navigator.getGamepads()[0];
    if (!p) return;
    for (const [i, d] of Object.entries(PAD)) {
      const on = !!(p.buttons[i] && p.buttons[i].pressed);
      if (on && !was.has(i)) { was.add(i); bus.emit('menu:nav', { dir: d }); } else if (!on) was.delete(i);
    }
  };
  loop();
}

const ui = new UI(ctx);
ctx.ui = ui;
cr.ui = ui;
cr.ctx = ctx;
const screen0 = ui.screen.bind(ui);
ui.screen = (spec) => { cr.screens.push(spec.name || ''); return screen0(spec); };
if (params.get('sound') === '1') {
  const { AudioSys } = await import('../../src/audio/index.js');
  ctx.audio = new AudioSys(ctx);
  if (ctx.audio.init) ctx.audio.init();
}

const { runCareer, afterCareer, afterTry } = await import('../../src/ui/screens/career.js');
const { loadSheets } = await import('../../src/core/sheets.js');
const { preview } = await import('../../src/career/match.js');
await loadSheets('menu');

// ── 대역: 타이틀 · 메뉴 · 경기 ──

const plain = (name, title, back, rows) => ui.screen({
  k2: 'dense', name, back,
  build(s, kit) { kit.bg('night', 'flat'); kit.bar(title); const list = kit.list('', { go: true }); list.el.style.cssText = 'position:absolute;left:40px;top:130px;width:360px'; for (const r of rows) kit.row(list, r); },
});
const title = () => plain('title', '시험대', undefined, [{ key: 'go', label: t('common.ok'), value: 'menu' }]);
const menu = () => plain('menu', '시험대 메뉴', undefined, [{ key: 'career', label: '도전 모드', value: 'career' }]);

/** 경기 대역: 점수가 오르는 판 한 장. Esc(뒤로) = 기권 → null */
async function match(intent) {
  if (intent.context.mode === 'practice') { cr.trials = (cr.trials || 0) + 1; cr.lastTry = intent; return Promise.resolve({ score: [0, 0] }); }      // 상점의 '써 보기': 수련 경기. 여기서는 바로 끝난다
  if (cr.hook) { const h = cr.hook; cr.hook = null; await h(intent); }      // 시험이 경기 자리에 다른 화면을 끼운다 (경기 기록의 여러 소식)
  const c = intent.context.career;
  const state = cr.stateOf(intent);
  const pre = preview(state);
  const r = hashRng('bot', intent.config.seed);
  const skill = cr.skill || params.get('skill') || 'normal';
  const sum = bot.playBot(intent, pre, skill, r, { s14: params.get('s14') !== '0' });
  cr.last = { intent, summary: sum, career: c };
  cr.matches += 1;
  if (params.get('fast') === '1' && !cr.slow) return Promise.resolve(sum);
  return ui.screen({
    k2: 'dense', name: 'match', onBack: () => null,
    build(s, kit) {
      kit.bg('night', 'flat');
      kit.bar(`${intent.config.home.short} : ${intent.config.away.short}`);
      const n = s.appendChild(document.createElement('div'));
      n.className = 'k2-cut k2-num';
      n.style.cssText = 'position:absolute;left:0;right:0;top:44%;text-align:center;font-size:calc(80 * var(--u))';
      n.textContent = '0 : 0';
      const goals = (sum.goals || []).map((g) => g.team);
      const list = goals.length ? goals : [];
      const score = [0, 0];
      const step = 1100 / (list.length + 1);
      list.forEach((side, i) => setTimeout(() => { if (kit.alive()) { score[side] += 1; n.textContent = `${score[0]} : ${score[1]}`; } }, step * (i + 1)));
      setTimeout(() => kit.close(sum), 1400);
    },
  }).then((v) => v || null);
}

cr.slots = async () => (await (await import('../../src/core/store_wire.js')).gameStore(ctx)).store.slots();
let stateNow = null;
const { loadCareer } = await import('../../src/ui/career.js').then((m) => ({ loadCareer: m.careerState }));
cr.stateOf = () => { stateNow = loadCareer(ctx); return stateNow; };
cr.state = () => loadCareer(ctx);

document.documentElement.dataset.hk = 'ready';
if (params.get('at') !== 'menu') await title();
for (;;) {
  await menu();
  let intent = await runCareer(ui, { seed: params.get('seed') });
  while (intent && intent.type === 'match') { const sum = await match(intent); intent = intent.context.trial ? await afterTry(ui, intent, () => null) : await afterCareer(ui, sum, intent, () => null); }
}
