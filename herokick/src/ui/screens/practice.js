// src/ui/screens/practice.js — 수련 · 연습 화면 (GDD 16.1 연습). 담당 ui.
// 처음 열 때 flow.js 가 import() 로 받는다. 과제 데이터 · 판정 · 기록(herokick.practice)은 practice.js, 이 파일은 화면과 흐름:
//   runPractice(ui)           : 과제 10개 + 자유 연습 목록 → 설명 · 목표 · 최고 기록 → 시작 | 시범 보기 → Intent | null
//   afterPractice(ui, s, it)  : 과제 결과(통과 · 시간 초과 · 새 최고 기록) → 다시 하기 | 다음 과제 | 과제 목록 → Intent
//   drillSession(ui, it, sim) : 경기 장면의 고리(ui.matchHook) — 매 sim.step 뒤 drillTick · freeTick, 끝나면 경기를 닫는다.
//                               경기 위의 과제 판(남은 시간 · 목표 셈 · 지금 할 일 한 줄)을 #hk-hud 에 그린다.
//   default(ui, params)       : 한 화면. params.mode = 'list' (기본) | 'result'

import { t, addText, keyDevice, clean } from '../text.js';
import * as P from '../practice.js';
import * as D from '../dreamteam.js';
import { el } from '../hud.js';
import { humanDevice, dreamSlotOf, runFlow } from '../flow.js';
import { ballRow } from './ballpick.js';
import { capTable } from './help_body.js';
import { PRACTICE_TEXT } from '../../data/text_practice.js';

addText(PRACTICE_TEXT);

const END_DELAY_TICKS = 90;           // 통과 · 실패 알림을 보여 주고 경기를 닫기까지
const DUMMIES = ['still', 'defend', 'attack'];

// 화면을 오가도 남는 고르기 (이번 실행 동안)
const prefs = { home: 'kor', focus: 'move', dummy: 'still', infiniteKi: true };

function teamValue(ctx, value) {
  const slot = dreamSlotOf(value);
  if (slot >= 0) {
    const d = D.loadDream(ctx.save, slot);
    return d ? D.toTeam(d) : 'kor';
  }
  try { ctx.data.getTeam(value); return value; } catch { return 'kor'; }
}

// ── 과제의 글: 지금 조작 방식 · 장치의 단추로 ─────────────────────────────────────

/** 지금 사람이 쥔 것 → { scheme, device, caps }. 단추 이름은 늘 쓰고 있는 배치에서 온다 (바꾼 단추도 그대로) */
function handsOf(ctx) {
  const input = ctx.input || {};
  const scheme = input.scheme === 'football' ? 'football' : 'classic';
  const device = humanDevice(ctx) === 'touch' ? 'touch' : keyDevice(ctx);
  const caps = capTable(scheme, device, input.bindings);
  caps.CMOD = device === 'kb' ? caps.CURL.slice(1) : [];      // 슛 단추와 함께 누르는 감아차기 단추 (있는 배치만)
  return { scheme, device, caps };
}

/** 열쇠.<장치>.<방식> → .<장치> → .<방식> → 열쇠 가운데 처음 있는 글 (data/text_practice.js 머리말) */
function pick(key, hands) {
  for (const k of [`${key}.${hands.device}.${hands.scheme}`, `${key}.${hands.device}`, `${key}.${hands.scheme}`, key]) { const s = t(k); if (s !== k) return s; }
  return key;
}

const JOSA = [['을', '를'], ['은', '는'], ['이나', '나'], ['으로', '로']];
const JOSA_AT = /^(을|를|은|는|이나|나|으로|로)(?=[\s,.]|$)/;

/** 이름의 끝소리에 맞는 조사 (L을 · A를 · 방향키로 · 왼쪽 스틱으로). 글자 · 숫자는 한국어로 읽은 소리를 따른다 */
function josa(name, word) {
  const pair = JOSA.find((x) => x.includes(word));
  const ch = String(name).slice(-1);
  const code = ch.charCodeAt(0) - 0xAC00;
  let tail = 0;                                  // 0 받침 없음 · 1 ㄹ · 2 그 밖
  if (code >= 0 && code < 11172) { const k = code % 28; tail = k === 0 ? 0 : k === 8 ? 1 : 2; }
  else if (String(name).length === 1 || /^(Num |[A-Z]+$)/.test(name)) tail = 'LR178'.includes(ch) ? 1 : 'MN036'.includes(ch) ? 2 : 0;
  return pair[tail === 0 || (tail === 1 && pair[1] === '로') ? 1 : 0];
}

// 글줄 속의 칩: 크기는 둘레 글자를 따른다 (kit.css 의 .ui-cap 은 아래 안내 띠의 크기라 글줄에서는 줄 높이를 벌린다)
const CAP_INLINE = 'height:1.45em;min-width:1.45em;padding:0 .4em;margin:0 .15em 0 0;font-size:.95em;vertical-align:baseline;box-shadow:0 .12em 0 var(--kit-sky);';

/** 글을 box 에 쓴다: {이름} 은 단추 칩, 칩 뒤의 조사는 그 단추 이름에 맞춘다. look = 칩의 덧 꾸밈 (밝은 판 위에서는 어두운 칩) */
function writeKeys(box, text, hands, look = '') {
  box.textContent = '';
  let last = '';
  for (const part of text.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    if (m) {
      last = (hands.caps[m[1]] || [])[0] || '';
      const cap = el('span', 'ui-cap', box, last || '-');
      cap.style.cssText = CAP_INLINE + look;
    } else if (part) {
      box.append(last ? part.replace(JOSA_AT, (w) => josa(last, w)) : part);
      last = '';
    }
  }
}

function goalText(g, hands) {
  const name = pick(g.key, hands);
  if (g.need <= 0) return { name, count: t('practice.skip') };
  return { name, count: t(g.unit === 'm' ? 'practice.countM' : 'practice.count', { n: g.shown, need: g.need }) };
}

function drillTitle(id) {
  const d = P.getDrill(id);
  return `${d.n}. ${t('practice.drill.' + id)}`;
}

// ── 목록 ─────────────────────────────────────────────────────────────────────

function renderDrill(kit, box, id, records, hands) {
  box.textContent = '';
  const d = P.getDrill(id);
  const keys = P.drillKeys(id);
  const head = kit.el('div', 'ui-detail-head', box);
  kit.el('span', 'ui-detail-name', head, t(keys.name));
  kit.el('span', 'ui-tag', head, t('practice.limit', { s: d.limitSec }));
  const desc = kit.el('div', 'ui-detail-desc', box);
  desc.style.lineHeight = '1.7';
  writeKeys(desc, pick(keys.desc, hands), hands, 'background:var(--kit-ink);color:var(--kit-white);box-shadow:none;');
  kit.el('div', 'ui-detail-label', box, t('practice.goals'));
  const goals = kit.el('div', 'ui-goal-list', box);
  for (const g of d.goals) {
    const row = kit.el('div', 'ui-goal', goals);
    kit.el('span', 'ui-goal-name', row, pick(keys.goals[g.id], hands));
    kit.el('span', 'ui-goal-count', row, t(g.unit === 'm' ? 'practice.countM' : 'practice.count', { n: 0, need: g.need }));
  }
  const line = P.recordLine(records[id]);
  kit.el('div', 'ui-detail-tip', box, t(line.key, line.vars));
}

function renderFree(kit, box, ui, home) {
  box.textContent = '';
  const head = kit.el('div', 'ui-detail-head', box);
  kit.el('span', 'ui-detail-name', head, t('practice.free'));
  kit.el('div', 'ui-detail-desc', box, t('practice.freeDesc'));
  let lineup = [];
  try { lineup = ui.ctx.data.resolveTeam(home).slots.map((s) => s.heroId); } catch { lineup = []; }
  const heroId = lineup[2];
  if (!heroId) return;
  kit.el('div', 'ui-detail-label', box, t('practice.moves', { name: clean(P.heroName(heroId)) }));
  const sp = kit.el('div', 'ui-sp-list', box);
  for (const m of P.heroMoves(heroId)) {
    const row = kit.el('div', 'ui-sp-row', sp);
    kit.el('span', 'ui-sp-kind', row, t('cutin.kind.' + m.kind));
    kit.el('span', 'ui-sp-name', row, clean(m.name));
  }
}

function listScreen(ui, params) {
  const ctx = ui.ctx;
  const records = P.loadPracticeRecords(ctx.save);
  const dreams = D.listDreams(ctx.save);
  const teams = ctx.data.listTeams().map((x) => ({ value: x.id, label: clean(x.name) }));
  dreams.forEach((d, i) => { if (d) teams.push({ value: 'dream' + i, label: clean(d.name) }); });
  if (!teams.some((x) => x.value === prefs.home)) prefs.home = 'kor';
  let sel = params.focus || prefs.focus || 'move';
  let detail = null, freeBox = null, demoBtn = null;
  const showSel = (kit) => {
    if (!detail) return;
    if (sel === 'free') { renderFree(kit, detail, ui, teamValue(ctx, prefs.home)); freeBox.classList.remove('ui-hidden'); }
    else { renderDrill(kit, detail, sel, records, handsOf(ctx)); freeBox.classList.add('ui-hidden'); }
    // 자유 연습에는 시범이 없다: 단추를 흐리게 (누르면 그 까닭을 알린다)
    if (demoBtn) demoBtn.classList.toggle('ui-dim', sel === 'free');
  };
  return ui.screen({
    name: 'practice',
    cls: 'ui-wide ui-practice',
    title: t('practice.title'),
    back: { act: 'back' },
    focusKey: sel,
    build: (panel, kit) => {
      kit.el('div', 'ui-step', panel, t('practice.doneCount', { done: P.DRILLS.filter((d) => records[d.id].done).length, total: P.DRILLS.length }));
      const cols = kit.el('div', 'ui-cols', panel);
      const list = kit.el('div', 'ui-drill-list', cols);
      const side = kit.el('div', 'ui-side ui-practice-side', cols);
      detail = kit.el('div', 'ui-detail ui-practice-detail', side);
      for (const d of P.DRILLS) {
        const row = kit.el('div', 'ui-drill-row', list);
        kit.el('span', 'ui-drill-n', row, String(d.n));
        kit.el('span', 'ui-drill-name', row, t('practice.drill.' + d.id));
        if (records[d.id].done) kit.el('span', 'ui-tag ui-tag-done', row, t('practice.doneTag'));
        // tapFirst: 터치는 첫 누름에 과제를 골라 설명 · 목표를 보이고, 두 번째 누름(또는 시작)에 연다 — 팀 · 경기장 카드와 같다
        kit.item(row, { key: d.id, value: { act: 'start', id: d.id }, sfx: 'ui_start', tapFirst: true, onFocus: () => { sel = d.id; prefs.focus = d.id; showSel(kit); } });
      }
      const free = kit.el('div', 'ui-drill-row ui-drill-free', list);
      kit.el('span', 'ui-drill-n', free, '+');
      kit.el('span', 'ui-drill-name', free, t('practice.free'));
      kit.item(free, { key: 'free', value: { act: 'start', id: 'free' }, sfx: 'ui_start', tapFirst: true, onFocus: () => { sel = 'free'; prefs.focus = 'free'; showSel(kit); } });
      const opts = kit.el('div', 'ui-list ui-options', side);
      kit.row(opts, { kind: 'choice', key: 'team', label: t('practice.team'), value: prefs.home, options: teams, onChange: (v) => { prefs.home = v; showSel(kit); } });
      ballRow(kit, opts, ui, prefs, null, true);      // 경기 공 (FOOTBALL2 6.3) — 시범(demo)은 늘 기본 공
      freeBox = kit.el('div', 'ui-list ui-options', opts);
      kit.row(freeBox, { kind: 'choice', key: 'dummy', label: t('practice.dummy'), value: prefs.dummy, options: DUMMIES.map((v) => ({ value: v, label: t('practice.dummy.' + v) })), onChange: (v) => { prefs.dummy = v; } });
      kit.row(freeBox, { kind: 'choice', key: 'ki', label: t('practice.infiniteKi'), value: prefs.infiniteKi, options: [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], onChange: (v) => { prefs.infiniteKi = v; } });
      const buttons = kit.el('div', 'ui-btnrow', side);
      kit.row(buttons, { kind: 'button', key: 'back', label: t('common.back'), value: { act: 'back' }, sfx: 'ui_back' });
      const demoNote = () => { detail.querySelector('.ui-demo-none')?.remove(); kit.el('div', 'ui-detail-tip ui-demo-none', detail, t('practice.demoNone')); kit.sfx('ui_back'); };
      kit.row(buttons, { kind: 'button', key: 'demo', label: t('practice.demo'), onActivate: () => (sel === 'free' ? demoNote() : { act: 'demo', id: sel }) });
      demoBtn = buttons.lastElementChild;
      kit.row(buttons, { kind: 'button', key: 'start', label: t('practice.start'), cls: 'ui-btn-go', sfx: 'ui_start', onActivate: () => ({ act: 'start', id: sel }) });
      showSel(kit);
    },
  });
}

// ── 결과 ─────────────────────────────────────────────────────────────────────

function resultScreen(ui, params) {
  const run = params.run || P.createDrillRun(params.lesson || 'move');
  const prog = P.drillProgress(run);
  const hands = handsOf(ui.ctx);
  const passed = run.status === 'passed';
  const idx = P.DRILLS.findIndex((d) => d.id === run.drill);
  const next = P.DRILLS[idx + 1];
  const actions = [];
  if (params.demo) actions.push({ act: 'try', key: 'try', label: t('practice.tryIt'), main: true, sfx: 'ui_start' });
  if (passed && next && !params.demo) actions.push({ act: 'next', key: 'next', label: t('practice.next'), main: true, sfx: 'ui_start' });
  actions.push({ act: 'retry', key: 'retry', label: t(params.demo ? 'practice.demoAgain' : 'practice.retry'), main: !actions.length, sfx: 'ui_start' });
  actions.push({ act: 'list', key: 'list', label: t('practice.list'), sfx: 'ui_back' });
  const head = params.demo ? 'practice.demoDone' : passed ? 'practice.passed' : 'practice.failed';
  return ui.screen({
    name: 'practice',
    cls: 'ui-practice-result' + (passed ? ' ui-passed' : ''),
    step: drillTitle(run.drill),
    title: t(head),
    back: { act: 'list' },
    build: (panel, kit) => {
      if (passed) {
        const line = kit.el('div', 'ui-note', panel, t('practice.time', { s: Math.round((run.ticks / 60) * 10) / 10 }));
        if (params.rec && params.rec.newBest && !params.demo) kit.el('span', 'ui-tag ui-tag-captain ui-newbest', line, t('practice.newBest'));
      }
      const goals = kit.el('div', 'ui-goal-list ui-goal-big', panel);
      for (const g of prog.goals) {
        const row = kit.el('div', 'ui-goal' + (g.done ? ' ui-goal-done' : ''), goals);
        const gt = goalText(g, hands);
        kit.el('span', 'ui-goal-name', row, gt.name);
        kit.el('span', 'ui-goal-count', row, gt.count);
      }
      const r = params.rec && params.rec.record;
      if (r && r.done) { const line = P.recordLine(r); kit.el('div', 'ui-detail-tip ui-center', panel, t(line.key, line.vars)); }
    },
    rows: actions.map((a) => ({ kind: 'button', key: a.key, label: a.label, value: { act: a.act }, main: a.main, sfx: a.sfx })),
  });
}

// ── 경기 위의 과제 판 ────────────────────────────────────────────────────────

function mountPanel(host, session, hands) {
  const root = el('div', 'ui-drill', host);
  const head = el('div', 'ui-drill-head', root);
  const title = el('span', 'ui-drill-title', head, session.lesson ? drillTitle(session.lesson) : t('practice.free'));
  if (session.demo) el('span', 'ui-tag ui-tag-captain', head, t('practice.hudDemo'));
  const v = { root, title, rows: [], time: null, fill: null, how: null, foot: null };
  if (session.lesson) {
    v.time = el('div', 'ui-drill-time', root);
    v.fill = el('div', 'ui-bar-fill', el('div', 'ui-bar ui-drill-bar', root));
    const list = el('div', 'ui-drill-goals', root);
    for (let i = 0; i < session.run.goals.length; i++) {
      const row = el('div', 'ui-drill-goal', list);
      v.rows.push({ row, name: el('span', 'ui-goal-name', row, ''), count: el('span', 'ui-goal-count', row, '') });
    }
    // 지금 할 일 한 줄: 아직 남은 첫 목표를 어느 단추로 이루는가
    v.how = el('div', 'ui-drill-how', root);
    v.how.style.cssText = 'padding-top:var(--s6);border-top:1px solid rgba(255,255,255,.28);font-size:var(--f15);line-height:1.6;word-break:keep-all;';
  } else {
    const dummy = (session.config.practice && session.config.practice.dummy) || 'still';
    v.time = el('div', 'ui-drill-time', root, t('practice.hudFree', { dummy: t('practice.dummy.' + dummy) }));
  }
  v.foot = el('div', 'ui-drill-foot', root);
  writeKeys(v.foot, pick('practice.hudQuit', hands), hands);
  return v;
}

/**
 * 수련 경기의 고리 (ui.matchHook 이 부른다) → { begin, step, ended, dispose, paint, unpaint }.
 * 과제: 매 sim.step 뒤 drillTick(run, match, sim). 통과 · 실패가 나면 알림 띠를 띄우고 END_DELAY_TICKS 뒤 경기를 닫는다.
 * 자유 연습: freeTick (공 되돌리기). 끝나지 않는다 — 일시정지의 "메뉴로" 로 나간다. 시범: 'script' 장치에 createDemo 를 잇는다.
 * 시범의 경기는 장면이 늘 'classic' 으로 연다(scenes/match.js withScheme). 대본(createDemo)은 cfg.controlScheme 을 보고 단추를 고르므로 어느
 * 방식이든 되고, 과제 판의 한 줄은 사람이 고른 방식 · 장치의 단추로 쓴다 — 화면은 match 에 쓰지 않는다 (20.13절).
 */
export function drillSession(ui, intent, sim) {
  const ctx = ui.ctx;
  const lesson = intent.context.lesson || null;
  const demo = !!intent.context.demo && !!lesson;
  const home = intent.config.home;
  let match = null;
  let endAt = -1;
  let view = null;
  let painted = '';
  let hands = handsOf(ctx);
  let bound = ctx.input && ctx.input.bindings;
  const fresh = () => (lesson ? P.createDrillRun(lesson, { home, scheme: hands.scheme, device: hands.device }) : P.createFreeRun());
  /** 조작 방식 · 장치 · 단추를 도중에 바꾸면(일시정지의 설정, 패드 잡기) 글과 판정을 맞춘다 */
  const sync = () => {
    const input = ctx.input || {};
    const device = humanDevice(ctx) === 'touch' ? 'touch' : keyDevice(ctx);
    if (device !== hands.device || (input.scheme === 'football') !== (hands.scheme === 'football') || input.bindings !== bound) {
      hands = handsOf(ctx);
      bound = input.bindings;
      if (lesson) s.run.mem.noSlide = P.lacksSlide(hands.scheme, hands.device);
      if (view) { view.root.remove(); view = null; }
    }
  };
  const s = {
    lesson, demo, config: intent.config, run: fresh(),
    begin(m) {
      match = m;
      sync();
      s.run = fresh();
      endAt = -1;
      painted = '';
      if (demo && ctx.input && ctx.input.setScript) {
        const fn = P.createDemo(lesson);
        ctx.input.setScript(() => fn(match, s.run));
      }
    },
    step(m) {
      match = m;
      sync();
      if (!lesson) { P.freeTick(s.run, m, sim); return; }
      P.drillTick(s.run, m, sim);
      if (s.run.status !== 'running' && endAt < 0) {
        endAt = m.tick + END_DELAY_TICKS;
        const passed = s.run.status === 'passed';
        ui.banner(t(demo ? 'practice.demoDone' : passed ? 'practice.passed' : 'practice.failed'), { rank: 'big', color: passed ? '#FFD23C' : '#FF6A4A', ticks: END_DELAY_TICKS });
      }
    },
    ended(m) { return endAt >= 0 && m.tick >= endAt; },
    dispose() {
      if (demo && ctx.input && ctx.input.setScript) ctx.input.setScript(null);
      s.unpaint();
      ui.lastDrill = { lesson, demo, run: s.run, intent };
      if (ui.drill === s) ui.drill = null;
    },
    paint(m, host) {
      if (!view) { view = mountPanel(host, s, hands); painted = ''; }
      if (!lesson) return;
      const p = P.drillProgress(s.run);
      const key = `${p.secondsLeft}|${p.goals.map((g) => g.shown).join(',')}`;
      if (key === painted) return;
      painted = key;
      view.time.textContent = t('practice.left', { s: p.secondsLeft });
      view.fill.style.transform = `scaleX(${(1 - p.timeRatio).toFixed(3)})`;
      p.goals.forEach((g, i) => {
        const r = view.rows[i];
        if (!r) return;
        const gt = goalText(g, hands);
        r.name.textContent = gt.name;
        r.count.textContent = gt.count;
        r.row.classList.toggle('ui-goal-done', g.done);
      });
      const now = P.nextGoal(s.run);
      view.how.hidden = !now;
      if (now) writeKeys(view.how, pick(P.drillKeys(lesson).how[now], hands), hands);
    },
    unpaint() { if (view) { view.root.remove(); view = null; } },
  };
  ui.drill = s;
  return s;
}

// ── 화면 · 흐름 ──────────────────────────────────────────────────────────────

/** 한 화면. params.mode = 'list' | 'result' ({ run, rec, demo }) */
export default function practice(ui, params = {}) {
  return params.mode === 'result' ? resultScreen(ui, params) : listScreen(ui, params);
}

function drillIntentFor(ui, id, demo) {
  const ctx = ui.ctx;
  const S = ctx.settings || {};
  const intent = P.drillIntent(id, { home: teamValue(ctx, prefs.home), device: demo ? 'script' : humanDevice(ctx), cutin: S.cutin, ball: demo ? null : prefs.ball });
  if (demo) intent.context.demo = true;
  return intent;
}

/** 메뉴의 "수련" → Intent | null */
export async function runPractice(ui, opts = {}) {
  const ctx = ui.ctx;
  const a = await listScreen(ui, { focus: opts.focus });
  if (!a || a.act === 'back') return null;
  if (a.id === 'free') {
    const S = ctx.settings || {};
    return P.practiceIntent({
      home: teamValue(ctx, prefs.home), device: humanDevice(ctx), dummy: prefs.dummy, infiniteKi: prefs.infiniteKi,
      cutin: S.cutin, autoSwitch: S.autoSwitch, ball: prefs.ball,
    });
  }
  return drillIntentFor(ui, a.id, a.act === 'demo');
}

/** 수련 경기 뒤 (flow.afterMatch) → Intent */
export async function afterPractice(ui, summary, intent) {
  const last = ui.lastDrill;
  ui.lastDrill = null;
  const lesson = intent && intent.context && intent.context.lesson;
  if (!lesson || !last || last.lesson !== lesson || last.run.status === 'running') {
    return (await runPractice(ui, { focus: lesson || 'free' })) || runFlow(ui, 'menu');
  }
  const rec = last.demo ? null : P.recordDrill(ui.ctx.save, last.run);
  const a = await resultScreen(ui, { run: last.run, rec, demo: last.demo });
  if (a && a.act === 'retry') return { ...intent, config: { ...intent.config }, context: { ...intent.context } };
  if (a && a.act === 'try') { prefs.focus = lesson; return drillIntentFor(ui, lesson, false); }
  if (a && a.act === 'next') {
    const idx = P.DRILLS.findIndex((d) => d.id === lesson);
    const next = P.DRILLS[idx + 1];
    if (next) { prefs.focus = next.id; return drillIntentFor(ui, next.id, false); }
  }
  return (await runPractice(ui, { focus: lesson })) || runFlow(ui, 'menu');
}
