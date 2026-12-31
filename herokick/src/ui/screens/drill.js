// src/ui/screens/drill.js — 훈련장: 종목 카드, 경기 위의 판, 결과 판 (docs/GROW_SPEC.md 4.1 · 4.6 · 4.12). 담당 ui.
//# allFunctionsCalledOnLoad
// 상은 판이 끝나는 틱에 적는다: 앱이 꺼져도 딴 메달을 잃지 않는다.
// 결과 판은 일시정지의 길로 뜬다(menu). '한 번 더' 는 run 만 갈아 끼운다.

import { addText, t } from '../text.js';
import { TEXT_DRILLS } from '../../data/text_drills.js';
import { loadSheets } from '../../core/sheets.js';
import { el, anim, pairOf } from '../stagekit.js';
import { moveTo, setText, setVar, toggle } from '../domset.js';
import { DRILL, DRILLS, drillList, yardIntent, newRun, stepRun } from '../drills.js';
import { handTrain, handUp, gaugeNeed } from '../../career/growth.js';
import { attrName } from '../career_view.js';
import { getClub } from '../../data/career/leagues.js';
import { handsOf, writeKeys } from './practice.js';
import { humanDevice } from '../flow.js';
import { createDrillKit } from '../../gfx/drillkit.js';

const TIP = 360, OVER = 40, WORD = 54, POPS = 6;
const FULL = 1.08;      // 메달 줄의 끝 = 금 × 이만큼

/** 지금 열린 훈련장 { state, save, back } */
let yard = null;
const played = {};

const svg = (tag, at, parent) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) n.setAttribute(k, at[k]); if (parent) parent.appendChild(n); return n; };
const ball = (x, y) => `M${x - 4} ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`;
const cone = (x, y) => `M${x - 4} ${y}L${x} ${y - 10}L${x + 4} ${y}Z`;
const GOAL = 'M22 42V8H98V42';
/** 카드의 그림: [흰 선, 금색 선, 금색 면] (120 × 48) */
const ART = {
  d_aim: [GOAL + 'M47 8V42M73 8V42M22 25H98', 'M30 46Q60 44 80 20', 'M74 9H97V24H74Z'],
  d_slalom: [[14, 30, 46, 62, 78, 94].map((x, i) => cone(x, i % 2 ? 44 : 20) + cone(x + 12, i % 2 ? 44 : 20)).join(''), 'M4 30Q20 2 36 26T68 28T100 26T116 14', ball(112, 16)],
  d_volley: [GOAL, 'M6 14Q30 -4 50 20L82 16', ball(50, 21)],
  d_wall: ['M88 6V42M92 6V42M88 6H92M88 42H92', 'M16 34L86 24L22 14', ball(16, 36)],
  d_steal: ['M6 44L30 40M12 47L36 43M58 6a6 6 0 1 0 .1 0M58 18L52 32L62 44M52 32L40 44M56 22L68 28', 'M66 40H102M94 32L102 40L94 48M112 2V46', ball(46, 42)],
  d_duel: [GOAL + 'M54 42V28M66 42V28M60 26V18M50 16L60 22L70 16', 'M10 42Q30 8 86 12', ball(88, 13)],
  d_ring: ['M10 44L24 44M100 44H114', 'M14 40Q60 -18 106 40', 'M52 14a9 13 0 1 0 18 0a9 13 0 1 0 -18 0M56 14a5 9 0 1 0 10 0a5 9 0 1 0 -10 0'],
  d_save: [GOAL + 'M50 40V30L44 22V14M54 27V12M60 26V10M66 27V12M70 40V30L76 24M50 40H70', 'M34 30a26 22 0 0 1 52 0', ball(60, 20)],
};
function art(parent, id) {
  const s = svg('svg', { viewBox: '0 0 120 48', class: 'dr-art', 'aria-hidden': 'true' }, parent), a = ART[id];
  svg('path', { d: a[0], class: 'dr-line' }, s); svg('path', { d: a[1], class: 'dr-line dr-gold' }, s); svg('path', { d: a[2], class: 'dr-fill', 'fill-rule': 'evenodd' }, s);
}
/** m = 0 이면 빈 자리 */
const medalEl = (parent, m, k = m) => el('i', 'dr-medal' + (m ? ' dr-m' + m : ''), parent, t('drill.res.' + k)[0]);

const stamp = (n, scale, duration, delay = 0) => anim(n, [{ opacity: delay ? 0 : 1, scale }, { opacity: 1, scale: 1 }], { duration, delay });

/** 카드 화면 → { state } | { state, intent } (고른 종목의 경기) */
export async function careerDrill(ui, { state, back = null, focus = '', base = null, save = null }) {
  addText(TEXT_DRILLS);
  await loadSheets('drill');
  yard = { state, save, back };
  const list = drillList(), T = state.train || {}, left = Math.max(0, DRILL.cap - (T.hand || 0));
  const pick = await ui.screen({
    k2: 'dense', name: 'career_drill', cls: 'dr-yard' + (list.length > 6 ? ' dr-eight' : ''), back: '', focusKey: focus || list[0].id, tint: getClub(state.club.id),
    build(s, kit) {
      kit.bg('training', 'deep');
      kit.bar(t('drill.yard'));
      el('p', 'dr-left', s, left ? t('drill.yard.left', { n: left }) : t('drill.yard.full'));
      const box = el('div', 'dr-cards', s), g = kit.group(box, { axis: 'free', scroll: true, follow: false });
      list.forEach((d, i) => {
        const c = el('button', 'dr-card k2-item', box), best = (T.rec && T.rec[d.id]) || 0, m = (T.best && T.best[d.id]) || 0, [a, b] = handUp(state, d.id);
        art(c, d.id);
        el('b', 'k2-cut', c, t(`drill.${d.id}.n`));
        el('span', 'dr-say', c, t(`drill.${d.id}.say`));
        el('span', 'dr-up', c, t('drill.card.up', { a: attrName(a), b: attrName(b) }));
        const foot = el('span', 'dr-best', c);
        for (const k of [1, 2, 3]) medalEl(foot, k <= m ? k : 0, k);
        el('em', best ? 'k2-num' : null, foot, best ? t('drill.card.best', { n: best }) : t('drill.card.none'));
        kit.item(c, { group: g, key: d.id, value: d.id, sfx: 'ui_start' });
        kit.enter(c, 'up', i);
      });
      el('p', 'dr-auto k2-sm', s, t('drill.yard.auto'));
    },
  });
  return pick && base ? { state: yard.state, intent: yardIntent(yard.state, pick, played[pick] | 0, { ...base(), back }) } : { state: yard.state };
}

/** 뛰는 동안 서 있는 단추의 이름 (ui/touch.js 의 _own). 뺏기와 막기는 하는 일이 바뀐다 */
const PAD = { a: 'hint.pass', b: 'hint.shoot', c: 'hint.spin', s: 'hint.special', sub: '' }, PADS = { d_volley: { ...PAD, b: 'hint.header' }, d_steal: null, d_save: null };
const ASK = ['drill.ring.0', 'drill.ring.1'], SEEN = { d_slalom: ['C', 'spin'], d_duel: ['C', 'spin'], d_volley: ['B', 'header'], d_save: ['B', 'gkDive'] };

/** k2-drill-box 는 화면 안내(hudhelp.js)가 비켜 가는 이름이다 */
function mountBoard(host, s, hands) {
  const root = el('div', 'k2-vars k2-drill dr-board dr-' + s.id, host), box = el('div', 'k2-drill-box dr-box', root), [c, on] = pairOf(s.config.home), d = DRILLS[s.id], top = d.medal[2] * FULL;
  root.style.setProperty('--c', c); root.style.setProperty('--on', on);
  host.classList.add('dr-on');
  const head = el('div', 'dr-head', box), v = { root, box, at: 0, marks: [], pops: [], pop: 0 };
  v.score = el('b', 'k2-num dr-score', head, '0');
  v.time = el('span', 'k2-num dr-time', head, String(d.sec));
  v.streak = el('span', 'dr-streak', head, '');
  const bar = el('div', 'dr-bar', box);
  v.fill = el('i', null, bar);
  d.medal.forEach((n, k) => { const m = medalEl(bar, 0, k + 1); m.style.setProperty('--at', (n / top * 100).toFixed(1) + '%'); v.marks.push(m); });
  v.short = s.id === 'd_duel' ? el('i', null, el('div', 'dr-short', box)) : null;
  v.tip = el('div', 'dr-tip', box);
  const tip = `drill.${s.id}.tip`, own = hands.device === 'touch' && t(tip + '.h') !== tip + '.h' ? tip + '.h' : tip;
  const seen = hands.device === 'touch' && SEEN[s.id];
  if (seen) hands.caps[seen[0]] = [t('hint.' + seen[1])];
  writeKeys(v.tip, t(own), hands);
  v.word = el('b', 'k2-cut dr-word', root, '');
  if (s.id === 'd_ring') { v.ask = el('b', 'k2-cut dr-ask', root, ''); v.ask.hidden = true; v.asks = [0, 1].map((k) => (hands.device !== 'touch' && (hands.caps[k ? 'LOB' : 'A'] || [])[0]) || t(ASK[k])); }
  for (let i = 0; i < POPS; i++) { const p = el('div', 'dr-pop', root); p.hidden = true; v.pops.push({ el: p, num: el('b', 'k2-num', p, ''), say: el('span', 'k2-cut', p, '') }); }
  return v;
}

/** [불꽃, 소리, 흔들림 px, 진동 ms, 시야각을 조이는 도]: 골의 느낌은 경기가 내지 않는다(noGoal) */
const NET = ['spark_heavy', 'ring_v'], FEEL = {
  d_aim: [NET, 'goal_net', 11, 45, -2], d_slalom: [['ring', 'dust'], 'near_whoosh', 0, 14, 0], d_volley: [NET, 'goal_net', 12, 60, -3], d_wall: [['spark_medium', 'kick_ring'], 'block_thud', 8, 24, -1],
  d_steal: [['ring'], '', 0, 0, 0], d_duel: [NET, 'goal_net', 12, 60, -3], d_ring: [['spark_medium', 'ring_v'], 'near_whoosh', 4, 18, 0], d_save: [['ring_v'], '', 4, 0, 0],
};
const BIG = ['center', 'over', 'past', 'hold', 'hit', 'wild'], WORDS = { center: 'center', first: 'first', over: 'over', past: 'past', hold: 'hold' };
const GOLD = '#FFD23C', FXO = { color: GOLD, scale: 1.2 }, AT = { x: 0, y: 0, z: 0 }, SCR = { x: 0, y: 0 };

/**
 * 경기의 고리 (practice.js 의 drillSession 과 같은 모양)
 * 소품과 판은 막 뒤의 첫 paint 에서 만든다: 킥오프 뒤에 새로 만드는 것이 없다.
 */
export async function yardSession(ui, intent, sim) {
  const ctx = ui.ctx, { id, no } = intent.context.drill, [sparks, hit, px, buzz, zoom] = FEEL[id], need = DRILLS[id].medal;
  addText(TEXT_DRILLS);
  await loadSheets('drill');
  let view = null, kit = null, last = 0, live = 0, over = 0, medal = 0, word = 0, got = null;
  const sfx = (name, more) => { if (ctx.bus && name) ctx.bus.emit('ui:sfx', { name, ...more }); };
  const shake = (ms, hard) => { if (ms && ctx.input && ctx.input.rumble) ctx.input.rumble(ms, hard); };
  const fresh = (n, again) => { s.run = newRun(id, n, again); live = 0; over = 0; medal = 0; word = 0; got = null; if (view) for (const p of view.pops) p.el.hidden = true; };
  const say = (key) => { word = WORD; if (!view) return; setText(view.word, t(key)); toggle(view.word, 'dr-au', /res/.test(key)); anim(view.word, [{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1, offset: 0.16 }, { opacity: 1, scale: 1, offset: 0.76 }, { opacity: 0, scale: 0.96 }], { duration: WORD * 1000 / 60, fill: 'both', easing: 'linear' }); };

  function pop(e, key) {
    if (!view || !ctx.stage || !ctx.stage.worldToScreen) return;
    ctx.stage.worldToScreen(e, SCR);
    const p = view.pops[view.pop++ % POPS], W = view.W, H = view.H, x = Math.min(W * 0.86, Math.max(W * 0.12, SCR.x - W * 0.13 * Math.sign(s.run.mem.ux || 0))), y = Math.min(H * 0.8, Math.max(H * (word > 0 ? 0.36 : 0.26), SCR.y - H * 0.06)), up = H * 0.05;
    setText(p.num, '+' + e.pts); setText(p.say, key ? t('drill.pop.' + key) : ''); toggle(p.el, 'dr-big', !!key || s.run.left <= DRILL.rush * 60);
    p.el.hidden = false;
    const at = (a, b) => `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px) translate(-50%, -50%)`;
    anim(p.el, [{ transform: at(x, y) + ' scale(.5)', opacity: 0 }, { transform: at(x, y - up) + ' scale(1.25)', opacity: 1, offset: 0.12 }, { transform: at(x, y - up) + ' scale(1)', opacity: 1, offset: 0.2 }, { transform: at(x, y - up * 1.25) + ' scale(1)', opacity: 1, offset: 0.62, easing: 'ease-in' }, { opacity: 0.8, offset: 0.84 }, { opacity: 0, offset: 0.93 }, { transform: at(view.sx, view.sy) + ' scale(.5)', opacity: 0 }], { duration: 900, fill: 'both', easing: 'linear' });
  }
  /** 고리와 단추에 붙은 말: 길게 | 짧게 */
  function ask(r, q) {
    const on = !!q && q.on && !r.air && r.status !== 'over', high = r.mem.high;
    if (on) {
      s.pad.sub = ASK[high];
      setText(view.ask, view.asks[high]); toggle(view.ask, 'dr-long', !!high);
      AT.x = q.x; AT.y = q.y + (high ? -1.75 : 1.7); AT.z = q.z; ctx.stage.worldToScreen(AT, SCR);
      moveTo(view.ask, SCR.x, SCR.y, ' translate(-50%, -50%)');
    }
    if (view.ask.hidden === on) view.ask.hidden = !on;
  }
  function burst(names, x, y, z, k) {
    AT.x = x; AT.y = y; AT.z = z; FXO.scale = k;
    if (!ctx.fx || !ctx.fx.fovKick) return false;
    for (const n of names) ctx.fx.spawn(n, AT, FXO);
    return true;
  }
  /** 이 종목에서 아직 금을 딴 적이 없다 */
  const gold = () => !!yard && !!yard.state && !((yard.state.train && yard.state.train.best || {})[id] > 2);
  function felt(e) {
    if (e.kind === 'miss') { sfx('prompt_miss', { pitch: 0.9 }); return; }
    const small = e.kind === 'small', big = BIG.includes(e.kind);
    if (!small) { if (e.kind !== 'dash') sfx(hit); shake(e.kind === 'dash' ? 40 : big ? buzz * 1.5 : buzz, big); }
    if (big || e.kind === 'dash') { sfx('prompt_perfect'); sfx('charge_ching'); } else sfx('prompt_good', { pitch: small ? 0.8 : 1 + 0.06 * Math.min(8, Math.max(0, e.streak - 2)) });
    pop(e, WORDS[e.kind] || (id === 'd_volley' && e.kind === 'hit' ? 'fit' : ''));
    if (small) return;
    if (burst(sparks, e.x, Math.max(0.3, e.y), e.z, big ? 1.5 : 1.1)) {
      if (px) ctx.fx.shake(px * (big ? 1.5 : 1), 0.18, AT.x, AT.y, AT.z, 1);
      if (zoom) ctx.fx.fovKick(zoom * (big ? 1.5 : 1), 0.05, 0.25);
    }
    if (view) stamp(view.score, 1.45, 220);
  }
  function settle() {
    played[id] = s.run.no + 1;
    say('drill.end'); sfx('whistle_full');
    if (!yard || !yard.state) return;
    const was = yard.state, r = handTrain(was, id, s.run.score);
    got = r;
    if (r.state !== was) { yard.state = r.state; if (yard.save) yard.save(r.state); }
  }
  const s = {
    id, no, config: intent.config, run: newRun(id, no), yard: true, pad: id in PADS ? PADS[id] : { ...PAD },
    /** 킥오프 앞의 단계는 막 뒤에서 다 돌린다 */
    begin(m) {
      fresh(Math.max(no, played[id] | 0));
      for (let i = 0; i < 600 && !s.run.laid; i++) { sim.step(m, []); stepRun(s.run, m, sim); }
    },
    step(m) {
      const r = s.run, was = r.status, had = r.left;
      const now = stepRun(r, m, sim);
      if (r.status === 'count' && r.laid) {
        const at = r.wait, two = Math.floor(DRILL.count / 3);
        if (at === two * 2 || at === two) sfx('count_tick');
        if (r.t === 1) say('drill.go');
      }
      if (r.status === 'live') {
        if (was === 'count') { say('drill.go2'); sfx('whistle_start'); }
        live += 1;
        const L = r.left;
        if (had > DRILL.rush * 60 && L <= DRILL.rush * 60) say('drill.double');
        if (L > 0 && L <= DRILL.rush * 60 && L % 120 === 0) sfx('crowd_drums');
        if (L > 0 && L <= 180 && L % 60 === 0) sfx('count_tick', { pitch: 1.2 });
      }
      for (let k = medal; k < 3 && r.score >= need[k]; k++) { medal = k + 1; sfx(k ? 'crowd_wow' : 'crowd_applause'); if (r.left) say('drill.res.' + medal); shake(70); if (view) stamp(view.marks[k], 2.2, 320); if (k > 1 && gold()) { sfx('goal_horn'); burst([...NET, 'ring'], m.players[r.me].x, 1.4, m.players[r.me].z, 2.2); } }
      for (const e of now) felt(e);
      if (r.status === 'over') {
        if (was !== 'over') settle();
        over += 1;
        if (over >= OVER && (over - OVER) % 120 === 0) queueMicrotask(() => { if (ctx.bus) ctx.bus.emit('menu:nav', { dir: 'pause', source: 'drill' }); });      // 결과 판이 뜰 때까지 2초마다 다시 부른다
      }
    },
    ended() { return false; },
    dispose() { s.unpaint(); if (ui.drill === s) ui.drill = null; },
    paint(m, host) {
      const r = s.run;
      if (!view) {
        view = mountBoard(host, s, handsOf(ctx, humanDevice(ctx) === 'touch' ? 'touch' : undefined));
        const lay = () => { if (!view) return; const a = host.getBoundingClientRect(), b = view.score.getBoundingClientRect(); view.W = a.width; view.H = a.height; view.sx = b.left + b.width / 2 - a.left; view.sy = b.top + b.height / 2 - a.top; };
        lay(); view.off = () => window.removeEventListener('resize', lay); window.addEventListener('resize', lay);
      }
      if (!kit && ctx.stage) { kit = createDrillKit(ctx, id); for (const q of r.look) q.seen = 0; }
      const now = performance.now(), dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (kit) {
        for (const q of r.look) if (q.seen !== q.n) { q.seen = q.n; kit.set(q.name, q.i, q.on, q.x, q.y, q.z, q.w); if (q.name === 'ring') view.ring = q; }
        kit.update(dt);
      }
      if (view.ask) ask(r, view.ring);
      const sec = Math.ceil(r.left / 60), rush = r.status !== 'count' && r.left <= DRILL.rush * 60;
      setText(view.time, sec);
      if (view.sum !== r.score) {
        view.sum = r.score;
        setText(view.score, r.score);
        setVar(view.fill, '--v', Math.min(1, r.score / (need[2] * FULL)).toFixed(3));
        for (let k = 0; k < 3; k++) toggle(view.marks[k], 'dr-m' + (k + 1), r.score >= need[k]);
      }
      if (view.at !== r.streak) { view.at = r.streak; setText(view.streak, r.streak > 1 ? t('drill.streak', { n: r.streak }) : ''); }
      toggle(view.root, 'dr-rush', rush);
      toggle(view.word, 'dr-side', rush && r.status === 'live');
      toggle(view.root, 'dr-hot', r.streak >= DRILL.combo[1] / DRILL.combo[0]);
      const part = r.status === 'live' ? Math.ceil(r.short * 60) : 0;
      if (view.short && view.part !== part) { view.part = part; setVar(view.short, '--v', part / 60); }
      toggle(view.tip, 'dr-off', r.status === 'over' || live > TIP || r.no > no + 1);
      if (word > 0) word -= 1;
    },
    unpaint() {
      if (view) { view.off(); view.root.parentNode.classList.remove('dr-on'); view.root.remove(); view = null; }
      if (kit) { kit.dispose(); kit = null; }
    },
    /** 결과 판 → 'resume' 한 번 더 | 'quit' 훈련장으로. 뛰는 중이면 null (여느 일시정지) */
    menu() { return s.run.status === 'over' ? result(ui, s, got).then((v) => { if (v === 'resume') fresh(s.run.no + 1, true); return v; }) : null; },
  };
  ui.drill = s;
  return s;
}

function result(ui, s, got) {
  const ctx = ui.ctx, r = s.run, d = DRILLS[s.id], medal = got ? got.medal : 0;
  let open = false;
  const sfx = (name) => { if (ctx.bus) ctx.bus.emit('ui:sfx', { name }); };
  const press = (v, sound) => () => { if (!open) return undefined; sfx(sound); return v; };
  return ui.screen({
    k2: 'dense', name: 'drill_result', cls: 'dr-end', overlay: true, silent: true, onBack: () => press('quit', 'ui_back')(),
    build(root, kit) {
      kit.bg(null);
      kit.tint(s.config.home);
      for (const n of ctx.dom ? [ctx.dom.hud, ctx.dom.touch] : []) if (n) { n.classList.add('k2-pause-on'); kit.onClose(() => n.classList.remove('k2-pause-on')); }
      if (ctx.bus) ctx.bus.emit('pause', { paused: false, reason: 'drill' });
      kit.after(DRILL.wait * 1000 / 60, () => { open = true; });
      const box = el('div', 'dr-res', root);
      el('span', 'dr-name', box, t(`drill.${s.id}.n`));
      const line = el('div', 'dr-total', box), num = el('strong', 'k2-num', line, t('drill.res.score', { n: 0 }));
      if (got && got.best) stamp(el('em', 'k2-cut', line, t('drill.res.new')), 1.8, 200, 620);
      const row = el('div', 'dr-medals', box);
      for (const k of [1, 2, 3]) {
        const c = el('div', 'dr-win' + (k <= medal ? ' dr-got' : ''), row), m = medalEl(c, k <= medal ? k : 0, k);
        el('span', 'k2-num', c, d.medal[k - 1]);
        if (k <= medal) { stamp(m, 2.6, 190, 260 + k * 150); kit.after(300 + k * 150, () => sfx(['', 'crowd_applause', 'crowd_wow', 'ui_levelup'][k])); }
      }
      if (medal === 3) kit.after(780, () => sfx('crowd_wow'));
      if (medal === 3 && got.coin) {      // 이 종목의 첫 금
        const g = el('div', 'dr-first', root);
        medalEl(g, 3); el('b', 'k2-cut', g, t('drill.res.3'));
        kit.after(480, () => { sfx('crowd_cheer'); sfx('ui_stamp'); });
        anim(g, [{ opacity: 0, scale: 3 }, { opacity: 1, scale: 0.92, offset: 0.12 }, { opacity: 1, scale: 1, offset: 0.2 }, { opacity: 1, scale: 1.03, offset: 0.8 }, { opacity: 0, scale: 1.15 }], { duration: 1500, delay: 440, fill: 'both' });
      }
      el('p', 'dr-to', box, medal < 3 ? t('drill.res.to.' + (medal + 1), { n: d.medal[medal] - r.score }) : t('drill.res.3'));
      if (got && got.gain) {
        const ups = el('div', 'dr-ups', box);
        for (const x of got.train) {
          const b = el('div', 'dr-bars', ups), need = gaugeNeed(x.now), from = x.up ? 0 : Math.max(0, x.gauge - x.add) / need;
          el('span', null, b, attrName(x.attr));
          kit.meter(b, from, x.gauge / need - from);
          el('b', x.up ? 'dr-plus' : null, b, x.up ? t('drill.res.up', { attr: attrName(x.attr) }) : t('drill.res.bar', { n: x.add }));
        }
      }
      if (got && got.coin) el('p', 'dr-coin', box, t('drill.res.coin', { n: got.coin }));

      const t0 = performance.now(), run = () => { if (!kit.live) return; const k = Math.min(1, (performance.now() - t0) / 400); setText(num, t('drill.res.score', { n: Math.round(r.score * k) })); if (k < 1) requestAnimationFrame(run); };
      run();
      kit.act(t('drill.again'), { press: press('resume', 'ui_start'), wide: true });
      kit.subs([{ label: t('drill.back'), key: 'back', press: press('quit', 'ui_back'), how: 'back' }]);
    },
  });
}
