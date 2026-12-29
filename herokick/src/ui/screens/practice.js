// src/ui/screens/practice.js — 수련 · 연습 화면 (GDD 16.1 연습). 담당 ui. 부품은 stagekit.js, 자리는 css/modes.css.
//# allFunctionsCalledOnLoad
// 처음 열 때 flow.js 가 import() 로 받는다. 과제 데이터 · 판정 · 기록(herokick.practice)은 practice.js, 이 파일은 화면과 흐름:
//   runPractice(ui)           : 과제 12개 + 자유 연습 목록 → 설명 · 목표 · 최고 기록 → 시작 | 시범 보기 → Intent | null
//   afterPractice(ui, s, it)  : 과제 결과(통과 · 시간 초과 · 새 최고 기록) → 다시 하기 | 다음 과제 | 과제 목록 → Intent.
//                               코치의 '30초 해 보기'(context.back | context.trial.drill)는 결과 화면 없이 떠나온 자리로 돌아간다
//   drillSession(ui, it, sim) : 경기 장면의 고리(ui.matchHook) — 매 sim.step 뒤 drillTick · freeTick, 끝나면 경기를 닫는다.
//                               경기 위의 과제 판(남은 시간 · 목표 셈 · 지금 할 일 한 줄)을 #hk-hud 에 그린다: 점수판이 있던 위 가운데에만 선다.
//   default(ui, params)       : 한 화면. params.mode = 'list' (기본) | 'result'

import { t, addText, keyDevice, clean } from '../text.js';
import * as P from '../practice.js';
import * as D from '../dreamteam.js';
import { el, anim, pairOf, crest } from '../stagekit.js';
import { fz } from '../../core/textzoom.js';
import { humanDevice, dreamSlotOf, runFlow, modeModule, backToResult } from '../flow.js';
import { sideOf } from '../sides.js';
import { capTable } from './help_body.js';
import { listBalls, hasBall, ballIcon, BALL_DEFAULT } from '../../data/balls.js';
import { BALL_TEXT } from '../../data/text_ball.js';
import { abilityOf } from '../../data/abilities.js';
import { getSpecial } from '../../data/index.js';
import { PRACTICE_TEXT } from '../../data/text_practice.js';
import '../text_modes.js';

addText(PRACTICE_TEXT);
addText(BALL_TEXT);

const END_DELAY_TICKS = 90;           // 통과 · 실패 알림을 보여 주고 경기를 닫기까지
const QUIT_TICKS = 480;               // 그만두는 법은 시작하고 8초 동안만 보인다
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

/** 지금 사람이 쥔 것 → { scheme, device, caps }. dev = 화면이 아는 장치(root 의 data-dev: 아직 아무것도 만지지 않은 태블릿은 터치다). 단추 이름은 늘 쓰고 있는 배치에서 온다 (바꾼 단추도 그대로) */
const trialName = (id) => (abilityOf(id) || getSpecial(id)).name;
export function handsOf(ctx, dev) {
  const input = ctx.input || {};
  const scheme = input.scheme === 'football' ? 'football' : 'classic';
  const device = dev || (humanDevice(ctx) === 'touch' ? 'touch' : keyDevice(ctx));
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

/** 글을 box 에 쓴다: {이름} 은 단추 그림, 그 뒤의 조사는 단추 이름에 맞춘다 (조사는 단추와 한 줄에 붙어 다닌다) */
export function writeKeys(box, text, hands) {
  box.textContent = '';
  let last = '', cap = null;
  for (const part of text.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    if (m) {
      last = (hands.caps[m[1]] || [])[0] || '';
      cap = el('span', 'k2-prac-cap', box);
      el('span', 'k2-key', cap, last || '-');
    } else if (part) {
      const said = last ? part.replace(JOSA_AT, (w) => josa(last, w)) : part;
      const n = cap ? (/^\S+/.exec(said) || [''])[0].length : 0;
      if (n) cap.append(said.slice(0, n));
      box.append(said.slice(n));
      last = '';
      cap = null;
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

/** 처음 보여 줄 공: 이번에 고른 것 → 설정 'ball' → 기본 공 (모르는 id 는 건너뛴다) */
function firstBall(ctx) {
  if (hasBall(prefs.ball)) return prefs.ball;
  const b = ctx.settings ? ctx.settings.ball : null;
  return hasBall(b) ? b : BALL_DEFAULT;
}

function listScreen(ui, params) {
  const ctx = ui.ctx;
  const records = P.loadPracticeRecords(ctx.save);
  const dreams = D.listDreams(ctx.save);
  const teams = ctx.data.listTeams().map((x) => ({ value: x.id, label: clean(x.name).replace(/\s*\(.+\)$/, '') }));
  dreams.forEach((d, i) => { if (d) teams.push({ value: 'dream' + i, label: clean(d.name) }); });
  if (!teams.some((x) => x.value === prefs.home)) prefs.home = 'kor';
  prefs.ball = firstBall(ctx);
  const ids = [...P.DRILLS.map((d) => d.id), 'free'];
  let sel = [params.focus, prefs.focus].find((x) => ids.includes(x)) || 'move';
  const tintOf = (home) => (dreamSlotOf(home) >= 0 ? sideOf(ctx.data, teamValue(ctx, home)) : home);
  return ui.screen({
    k2: 'dense', name: 'practice', cls: 'k2-practice', tint: tintOf(prefs.home), back: { act: 'back' }, focusKey: sel,
    build(s, kit) {
      kit.bg('training');
      kit.bar(t('practice.title'), { note: t('practice.doneCount', { done: P.DRILLS.filter((d) => records[d.id].done).length, total: P.DRILLS.length }) });
      const right = el('div', 'k2-prac-info', s);
      const name = el('b', 'k2-cut', right), text = el('p', null, right), body = el('div', 'k2-prac-goals', right), note = el('div', 'k2-prac-note', right);
      const opts = kit.list('k2-prac-opts', { follow: false });
      let demo = null, dummy = null, ki = null;

      const list = kit.list('k2-prac-list', { pick: true, onPick: (i, it, quiet) => { sel = prefs.focus = ids[i]; show(quiet); } });
      ids.forEach((id, i) => {
        const rec = records[id];
        const it = kit.row(list, {
          key: id,
          // 손가락은 첫 누름에 과제를 골라 설명 · 목표를 보고, 이미 고른 줄을 다시 누르면(또는 시작) 연다
          press: (byKey) => { const go = byKey || it.chosen < it.down; it.sfx = go ? 'ui_start' : undefined; return go ? { act: 'start', id } : undefined; },
          onFocus: () => { it.chosen = performance.now(); },
        });
        el('span', 'k2-num k2-prac-n', it.el, rec ? String(i + 1) : '');
        el('span', 'k2-lb', it.el, t(rec ? 'practice.drill.' + id : 'practice.free'));
        if (!rec) return;
        el('span', 'k2-sm', it.el, rec.bestSec === null ? '' : t('practice.sec', { s: rec.bestSec.toFixed(1) }));
        // 통과한 과제의 동 · 은 · 금: 이미 적힌 가장 빠른 시간으로 셈한다 (옛 기록에도 붙는다)
        const medal = P.medalOf(id, rec);
        el('i', 'k2-prac-box' + (medal ? ' k2-prac-medal k2-prac-m' + medal : ''), it.el, medal ? t('practice.medal.' + medal) : '');
      });

      // 수련 팀 · 경기 공은 어느 과제에나, 허수아비 · 기력은 자유 연습에만
      const team = kit.row(opts, {
        key: 'team', label: t('practice.team'),
        choice: { as: 'step', options: teams, at: Math.max(0, teams.findIndex((x) => x.value === prefs.home)), onChange: (v) => { prefs.home = v; kit.tint(tintOf(v)); badge(); if (sel === 'free') show(true); } },
      });
      const teamPic = el('span', 'k2-prac-ball', null);
      const badge = () => { teamPic.textContent = ''; crest(ctx, teamPic, prefs.home); };
      badge();
      team.el.insertBefore(teamPic, team.choice.el);
      const balls = listBalls();
      const ball = kit.row(opts, {
        key: 'ball', label: t('opt.ball'), onFocus: () => { note.textContent = t('opt.ball.next'); },
        choice: {
          as: 'step', options: balls.map((b) => ({ value: b.id, label: clean(b.name) })), at: Math.max(0, balls.findIndex((b) => b.id === prefs.ball)),
          onChange: (v) => { prefs.ball = v; if (ctx.save) ctx.save.setSetting('ball', v); kit.setPic(ballPic, ballIcon(v)); note.textContent = t('opt.ball.next'); },
        },
      });
      const ballPic = kit.pic(null, ballIcon(prefs.ball), 'k2-prac-ball', false);
      ball.el.insertBefore(ballPic, ball.choice.el);
      dummy = kit.row(opts, {
        key: 'dummy', label: t('practice.dummy'),
        choice: { options: DUMMIES.map((v) => ({ value: v, label: t('practice.dummy.' + v) })), at: DUMMIES.indexOf(prefs.dummy), onChange: (v) => { prefs.dummy = v; } },
      });
      ki = kit.row(opts, {
        key: 'ki', label: t('practice.infiniteKi'),
        choice: { options: [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], at: prefs.infiniteKi ? 0 : 1, onChange: (v) => { prefs.infiniteKi = v; } },
      });
      team.el.classList.add('k2-prac-team');
      ball.el.classList.add('k2-prac-kick');
      ki.el.classList.add('k2-prac-ki');

      kit.act(t('practice.start'), { press: () => ({ act: 'start', id: sel }), sfx: 'ui_start' });
      // 자유 연습에는 시범이 없다: 단추를 흐리게 하고, 누르면 까닭을 알린다
      demo = kit.subs([{ label: t('practice.demo'), key: 'demo', press: () => { if (sel !== 'free') return { act: 'demo', id: sel }; (kit.phone ? text : note).textContent = t('practice.demoNone'); return false; } }]).items[0];

      function show(quiet) {
        const free = sel === 'free', hands = handsOf(ctx, s.dataset.dev);
        for (const it of [dummy, ki]) { it.hidden = !free; it.el.hidden = !free; }
        demo.el.classList.toggle('k2-off', free);
        s.classList.toggle('k2-prac-free', free);
        name.textContent = t(free ? 'practice.free' : 'practice.drill.' + sel);
        fit();
        body.textContent = '';
        if (free) {
          text.textContent = t('practice.freeDesc');
          note.textContent = '';
          const lineup = sideOf(ctx.data, teamValue(ctx, prefs.home)).lineup;
          const hero = lineup[2] && (lineup[2].id || lineup[2]);
          if (hero) {
            el('span', 'k2-hd', body, t('practice.moves', { name: clean(P.heroName(hero)) }));
            const moves = P.heroMoves(hero), box = el('div', 'k2-prac-moves' + (moves.length > 3 ? ' k2-prac-many' : ''), body);
            for (const m of moves) { const r = el('div', null, box); el('span', null, r, t('practice.kind.' + m.kind)); el('b', null, r, clean(m.name)); }
          }
        } else {
          const d = P.getDrill(sel), keys = P.drillKeys(sel), line = P.recordLine(records[sel]);
          writeKeys(text, pick(keys.desc, hands), hands);
          for (const g of d.goals) goalRow(body, pick(keys.goals[g.id], hands), g.unit === 'm' ? t('practice.meter', { n: g.need }) : String(g.need));
          goalRow(body, t('practice.timeLimit'), t('practice.sec', { s: d.limitSec }));
          note.textContent = t(line.key, line.vars);
        }
        if (!quiet) anim(right, [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 120 });
      }
      /** 긴 이름은 한 줄에 들 만큼만 줄인다 */
      function fit() {
        name.style.fontSize = '';
        const k = right.clientWidth / name.scrollWidth;
        if (k < 1) name.style.fontSize = `${fz(parseFloat(getComputedStyle(name).fontSize) * k).toFixed(2)}px`;
      }
      kit.onLay(fit);
      kit.enter(right, 'right', 0);
      list.mark(ids.indexOf(sel), true);
      // 손에 쥔 것이 바뀌면 설명 속의 단추도 바뀐다
      let held = s.dataset.dev;      // 누를 때마다 같은 값이 다시 적힌다: 정말 바뀌었을 때만
      const mo = new MutationObserver(() => { if (kit.live && s.dataset.dev !== held) { held = s.dataset.dev; show(true); } });
      mo.observe(s, { attributes: true, attributeFilter: ['data-dev'] });
      kit.onClose(() => mo.disconnect());
    },
  });
}

function goalRow(parent, label, value) {
  const r = el('div', 'k2-prac-goal', parent);
  el('span', null, r, label);
  el('b', 'k2-num', r, value);
  return r;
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
  if (params.demo) actions.push({ act: 'try', label: t('practice.tryIt') });
  if (passed && next && !params.demo) actions.push({ act: 'next', label: t('practice.next') });
  actions.push({ act: 'retry', label: t(params.demo ? 'practice.demoAgain' : 'practice.retry') });
  actions.push({ act: 'list', label: t('practice.list') });
  const side = sideOf(ui.ctx.data, params.home || teamValue(ui.ctx, prefs.home));
  const capt = side.captain && (side.captain.id || side.captain);
  const team = typeof params.home === 'object' && params.home ? side : (params.home || prefs.home);
  return ui.screen({
    k2: 'picture', name: 'practice', cls: 'k2-practice k2-prac-result' + (passed ? ' k2-prac-passed' : ''), back: { act: 'list' },
    shown: (how, kit) => {
      if (passed && !params.demo) kit.sfx('ui_start');
      anim(kit.root.querySelector('.k2-prac-word'), [{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170 });
    },
    build(s, kit) {
      kit.bg('training');
      kit.hero(() => (kit.phone ? 560 : 540), { size: 1.2, eye: 0.3 }).set(capt || 'yi_sunsin', dreamSlotOf(team) >= 0 ? 'dream' : team, true);
      const box = el('div', 'k2-prac-end', s);
      kit.enter(el('span', 'k2-sm k2-prac-which', box, drillTitle(run.drill)), 'left', 0);
      el('strong', 'k2-cut k2-prac-word', box, t(params.demo ? 'practice.demoDone' : passed ? 'practice.passed' : 'practice.failed'));
      const goals = kit.enter(el('div', 'k2-prac-goals', box), 'left', 1);
      const bars = [];
      for (const g of prog.goals) {
        const gt = goalText(g, hands);
        const r = goalRow(goals, gt.name, gt.count);
        if (g.done) r.classList.add('k2-prac-ok');
        if (g.need <= 0) continue;
        const m = kit.meter(r, 0);
        r.insertBefore(m.el, r.children[1]);
        el('i', 'k2-prac-box' + (g.done ? ' k2-prac-done' : ''), r);
        m.set(g.n / g.need);
        bars.push(m.el.lastElementChild);
      }
      bars.forEach((b, i) => { const to = b.style.transform; anim(b, [{ transform: 'scaleX(0)' }, { transform: to }], { duration: 300, delay: 80 + i * 40 }); });
      const facts = kit.enter(el('div', 'k2-prac-facts', box), 'left', 2);
      if (passed) {
        const r = goalRow(facts, t('practice.timeTaken'), t('practice.sec', { s: (Math.round((run.ticks / 60) * 10) / 10).toFixed(1) }));
        r.classList.add('k2-prac-time');
        if (params.rec && params.rec.newBest && !params.demo) r.insertBefore(el('em', null, null, t('practice.newBest')), r.lastElementChild);
      }
      const r = params.rec && params.rec.record;
      if (r && r.done) { const line = P.recordLine(r); el('p', 'k2-prac-note', facts, t(line.key, line.vars)); }
      const item = (a) => ({ label: a.label, key: a.act, value: { act: a.act }, sfx: a.act === 'list' ? 'ui_back' : 'ui_start', how: a.act === 'list' ? 'back' : 'go' });
      const [main, ...rest] = actions;
      kit.act(main.label, item(main));
      kit.subs(rest.reverse().map(item));
    },
  });
}

// ── 경기 위의 과제 판 ────────────────────────────────────────────────────────

/**
 * 점수판이 있던 위 가운데: 과제 이름(팀 색) | 남은 시간(흰 칸) → 목표 셈 → 지금 할 일 한 줄. 경기장 가운데로는 내려오지 않는다.
 * 그만두는 법은 멈춤 단추 바로 밑에 잠깐 선다. k2-drill-box 는 화면 안내(hudhelp.js)가 비켜 가는 자리의 이름이다.
 */
function mountPanel(host, session, hands) {
  const root = el('div', 'k2-vars k2-drill', host), box = el('div', 'k2-drill-box', root);
  const [c, on] = pairOf(session.config.home);
  root.style.setProperty('--c', c);
  root.style.setProperty('--on', on);
  const head = el('div', 'k2-drill-head', box);
  el('b', 'k2-cut', head, session.trial ? trialName(session.trial.id) : session.lesson ? t('practice.drill.' + session.lesson) : t('practice.free'));
  const v = { root, rows: [], time: null, fill: null, how: null, foot: null };
  if (session.lesson) {
    v.time = el('span', 'k2-num k2-drill-time', head);
    if (session.demo) el('em', null, head, t('practice.hudDemo'));
    v.fill = el('i', null, el('div', 'k2-drill-bar', head));
    const list = el('div', 'k2-drill-goals', box);
    for (let i = 0; i < session.run.goals.length; i++) {
      const row = el('div', 'k2-drill-goal', list);
      el('i', null, row);
      v.rows.push({ row, name: el('span', null, row, ''), count: el('b', 'k2-num', row, ''), n: null });
    }
    // 지금 할 일 한 줄: 아직 남은 첫 목표를 어느 단추로 이루는가
    v.how = el('div', 'k2-drill-how' + (session.trial ? ' k2-drill-low' : ''), session.trial ? root : box);      // 써 보기는 왼쪽 위 얼굴 줄 아래에: 머리 위의 붓글씨와 이름을 가리지 않는다
  } else {
    const dummy = (session.config.practice && session.config.practice.dummy) || 'still';
    el('span', 'k2-drill-dummy', head, `${t('practice.dummy')} ${t('practice.dummy.' + dummy)}`);
  }
  v.foot = el('div', 'k2-drill-quit', root);
  writeKeys(v.foot, pick('practice.hudQuit', hands), hands);
  return v;
}

/**
 * 수련 경기의 고리 (ui.matchHook 이 부른다) → { begin, step, ended, dispose, paint, unpaint }.
 * 과제: 매 sim.step 뒤 drillTick(run, match, sim). 통과 · 실패가 나면 알림 띠를 띄우고 END_DELAY_TICKS 뒤 경기를 닫는다.
 * 자유 연습: freeTick (공 되돌리기). 끝나지 않는다 — 일시정지의 "메뉴로" 로 나간다. 시범: 'script' 장치에 createDemo 를 잇는다.
 * 시범의 경기도 사람이 고른 조작 방식으로 연다(scenes/match.js withScheme). 대본(createDemo)은 cfg.controlScheme 을 보고 단추를 고르고,
 * 과제 판의 한 줄은 그 방식 · 장치의 단추로 쓴다 — 화면은 match 에 쓰지 않는다 (20.13절).
 */
export function drillSession(ui, intent, sim) {
  const ctx = ui.ctx;
  // trial = 도전 모드 상점의 '써 보기' (id = 기술 · 필살기). 코치의 '30초 해 보기'도 돌아갈 저장을 trial 에 달지만(drill 이 있다) 이름 · 셈 · 안내는 여느 과제의 것이다
  const lesson = intent.context.lesson || null, asked = intent.context.trial || null, trial = asked && !asked.drill ? asked : null;
  const demo = !!intent.context.demo && !!lesson;
  const home = intent.config.home;
  let match = null;
  let endAt = -1;
  let view = null;
  let painted = '';
  let began = -1;                 // 판을 처음 그린 틱
  let hands = handsOf(ctx);
  let bound = ctx.input && ctx.input.bindings;
  const fresh = () => (lesson ? P.createDrillRun(lesson, { home, scheme: hands.scheme, device: hands.device, trial, short: !!intent.context.short, mine: intent.config.options.mySlot }) : P.createFreeRun());
  /** 조작 방식 · 장치 · 단추를 도중에 바꾸면(일시정지의 설정, 패드 잡기) 글과 판정을 맞춘다 */
  const sync = () => {
    const input = ctx.input || {};
    const device = humanDevice(ctx) === 'touch' ? 'touch' : keyDevice(ctx);
    if (device !== hands.device || (input.scheme === 'football') !== (hands.scheme === 'football') || input.bindings !== bound) {
      hands = handsOf(ctx);
      bound = input.bindings;
      if (view) { view.root.remove(); view = null; }
    }
  };
  const s = {
    lesson, demo, trial, config: intent.config, run: fresh(),
    begin(m) {
      match = m;
      sync();
      s.run = fresh();
      endAt = -1;
      began = -1;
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
        ui.banner(t(trial ? 'practice.trialDone' : demo ? 'practice.demoDone' : passed ? 'practice.passed' : 'practice.failed'), { rank: 'big', color: passed ? '#FFD23C' : '#FF6A4A', ticks: END_DELAY_TICKS });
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
      if (began < 0) began = m.tick;
      view.foot.hidden = m.tick - began > QUIT_TICKS;
      // 점수판 아래의 낱말(HUD 의 알림 · 통과)이 뜨면 그 자리를 비켜 준다: 한 자리에 알림이 둘 서지 않는다
      const word = host.querySelector('.hud-banner.hud-on');
      view.root.classList.toggle('k2-drill-quiet', endAt >= 0 || (!!word && !word.classList.contains('hud-banner-goal')));
      if (!lesson) return;
      const p = P.drillProgress(s.run), why = trial ? P.trialWhy(s.run, m) : '';
      const key = `${why}|${p.secondsLeft}|${p.goals.map((g) => g.shown).join(',')}`;
      if (key === painted) return;
      painted = key;
      view.time.textContent = String(p.secondsLeft);
      view.root.classList.toggle('k2-drill-late', p.secondsLeft <= 10);
      view.fill.style.transform = `scaleX(${(1 - p.timeRatio).toFixed(3)})`;
      p.goals.forEach((g, i) => {
        const r = view.rows[i];
        if (!r) return;
        const count = trial ? t('practice.count.plain', { n: g.shown }) : g.need <= 0 ? t('practice.skipShort') : t(g.unit === 'm' ? 'practice.countM' : 'practice.count', { n: g.shown, need: g.need });
        r.name.textContent = trial ? t(g.key, { name: trialName(trial.id) }) : pick(g.key, hands);
        if (r.n !== null && g.shown > r.n && g.unit !== 'm') anim(r.count, [{ scale: 1.7 }, { scale: 1 }], { duration: 200 });
        r.n = g.shown;
        r.count.textContent = count;
        r.row.classList.toggle('k2-drill-done', g.done);
      });
      const now = P.nextGoal(s.run);
      view.how.hidden = !now;
      view.how.classList.toggle('k2-drill-why', !!why);
      if (now) writeKeys(view.how, why ? t('career.abil.why.' + why) : trial ? t(`${abilityOf(trial.id) ? 'career.abil.how.' + trial.id : 'career.sp.how.' + trial.id.split('_')[1]}.${hands.device === 'touch' ? 'h' : 'k'}`) : pick(P.drillKeys(lesson).how[now], hands), hands);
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
  if (intent && intent.context && intent.context.trial) return (await modeModule('career', ui)).afterTry(ui, intent);
  if (intent && intent.context && intent.context.back) return backToResult(ui, intent.context.back);
  const lesson = intent && intent.context && intent.context.lesson;
  if (!lesson || !last || last.lesson !== lesson || last.run.status === 'running') {
    return (await runPractice(ui, { focus: lesson || 'free' })) || runFlow(ui, 'menu');
  }
  const rec = last.demo ? null : P.recordDrill(ui.ctx.save, last.run);
  const a = await resultScreen(ui, { run: last.run, rec, demo: last.demo, home: intent.config.home });
  if (a && a.act === 'retry') return { ...intent, config: { ...intent.config }, context: { ...intent.context } };
  if (a && a.act === 'try') { prefs.focus = lesson; return drillIntentFor(ui, lesson, false); }
  if (a && a.act === 'next') {
    const idx = P.DRILLS.findIndex((d) => d.id === lesson);
    const next = P.DRILLS[idx + 1];
    if (next) { prefs.focus = next.id; return drillIntentFor(ui, next.id, false); }
  }
  return (await runPractice(ui, { focus: lesson })) || runFlow(ui, 'menu');
}
