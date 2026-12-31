// src/ui/screens/cup.js — 컵 대회 화면들 (GDD 16.1 토너먼트, ARCHITECTURE 12.6). 담당 ui. 부품은 stagekit.js, 자리는 css/modes.css.
//# allFunctionsCalledOnLoad
// 처음 열 때 flow.js 가 import() 로 받는다. 로직은 tournament.js (대진 · 결과 · 저장 herokick.cup), 이 파일은 화면과 흐름:
//   runCup(ui)            : 이어 할 컵이 있으면 대진표, 없으면 팀 고르기 → 대회 설정 → 새 컵 → 대진표 → Intent | null
//   afterCup(ui, s, it)   : 사람의 경기 결과를 넣고 → 결과 화면 → 같은 라운드의 다른 경기를 화면 없이 돌림 → 대진표
//   default(ui, params)   : 한 화면. params.mode = 'bracket' | 'setup' | 'sim' | 'champion' (uilab 은 가짜 대진표로 'bracket')
// 다른 경기도 같은 대진표 위에서 돈다: 도는 경기에 하얀 테가 서고 점수가 그 자리에서 오르며, 끝나면 이긴 팀이 다음 칸으로 간다.
// 시뮬레이션의 createRunner 로 프레임마다 조금씩 돌리고(12.6절), 시뮬레이션 모듈은 메뉴 장면이 ctx.loadSim 으로 준다.

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import * as T from '../tournament.js';
import { runFlow, freshSeed, humanDevice, matchPrefs, recordResult, coachOf, tryDrill, HALF_OPTIONS, DIFFICULTIES, FIRST } from '../flow.js';
import { halfLabel } from './pitchselect.js';
import { el, anim, crest, dialog, calmMode } from '../stagekit.js';
import '../text_modes.js';

const FRAME_BUDGET_MS = 12;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function diffName(id) { return (BALANCE.ai.difficulty[id] && BALANCE.ai.difficulty[id].name) || id; }
function pitchName(data, id) { try { return clean(data.getPitch(id).name); } catch { return String(id); } }
/** 칸에 서는 이름: '이탈리아(로마)' → '이탈리아' */
const short = (name) => clean(name).replace(/\s*\(.+\)$/, '');
function teamName(data, id) { try { return clean(data.getTeam(id).name); } catch { return String(id); } }

// ── 대진표 ──────────────────────────────────────────────────────────────────

/**
 * 세 라운드의 칸과 그것을 잇는 선 → { set(cup, now: [칸 id]) 다시 그린다, live(id, [a, b]) 도는 경기의 점수, won(id) 이긴 줄이 번쩍인다 }.
 * now = 지금 누르면 치러질 경기(하얀 테). 선의 자리는 재서 긋고, 내 팀이 지나온 길은 팀 색이다.
 */
function bracket(ui, kit) {
  const data = ui.ctx.data;
  const root = el('div', 'k2-cup-brk', kit.root);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'k2-cup-join');
  const lines = ['k2-cup-way', 'k2-cup-way k2-cup-mine'].map((c) => { const p = document.createElementNS(svg.namespaceURI, 'path'); p.setAttribute('class', c); svg.appendChild(p); return p; });
  let boxes = new Map(), view = [];

  function fixture(f, parent, on) {
    const box = el('div', 'k2-cup-fix' + (on ? ' k2-cup-now' : '') + (f.a || f.b ? '' : ' k2-cup-tbd'), el('div', 'k2-cup-tie', parent));
    const rows = [f.a, f.b].map((side, k) => {
      const won = f.played && side && f.winner === side.id;
      const r = el('div', 'k2-cup-ft' + (side && side.human ? ' k2-cup-you' : '') + (f.played && !won ? ' k2-cup-out' : ''), box);
      const slot = el('span', 'k2-cup-crest', r);
      if (side) crest(ui.ctx, slot, side.id);
      el('span', 'k2-cup-name', r, side ? short(side.name) : t('cup.tbd'));
      // 연장 골 · 판정은 이긴 줄에, 기권은 물러난 줄에
      if (f.played && (won ? f.golden || f.judged : f.forfeit)) el('em', null, r, t(f.forfeit ? 'cup.forfeit' : f.judged ? 'cup.judged' : 'cup.golden'));
      const score = el('b', 'k2-num', r, f.played ? String(f.score[k]) : '');
      return { r, score };
    });
    boxes.set(f.id, { box, rows, f });
    return box;
  }

  function draw() {
    const d = ['', ''];
    for (let r = 0; r + 1 < view.length; r++) {
      view[r].fixtures.forEach((f, k) => {
        const a = boxes.get(f.id).box, b = boxes.get(view[r + 1].fixtures[k >> 1].id).box;
        const x0 = a.offsetLeft + a.offsetWidth, x1 = b.offsetLeft, y0 = a.offsetTop + a.offsetHeight / 2, y1 = b.offsetTop + b.offsetHeight / 2;
        const human = f.played && f.human && (f.winner === (f.a && f.a.human ? f.a.id : f.b && f.b.id));
        d[human ? 1 : 0] += `M${x0} ${y0}H${((x0 + x1) / 2).toFixed(1)}V${y1}H${x1}`;
      });
    }
    lines.forEach((p, i) => p.setAttribute('d', d[i]));
  }

  const api = {
    el: root,
    set(cup, at = []) {
      view = T.bracketView(cup);
      boxes = new Map();
      root.textContent = '';
      root.appendChild(svg);
      for (const r of view) {
        const col = el('div', 'k2-cup-col', root), head = el('div', 'k2-cup-rh', col);
        el('b', 'k2-cut', head, r.name);
        el('span', 'k2-sm', head, pitchName(data, r.pitch));
        const list = el('div', 'k2-cup-fx', col);
        for (const f of r.fixtures) fixture(f, list, at.includes(f.id));
      }
      draw();
    },
    live(id, score) {
      const b = boxes.get(id);
      if (b) b.rows.forEach((x, k) => { const s = String(score[k]); if (x.score.textContent !== s) { x.score.textContent = s; anim(x.score, [{ scale: 1.5 }, { scale: 1 }], { duration: 160 }); } });
    },
    won(id) {
      const b = boxes.get(id);
      if (!b || calmMode(ui.ctx)) return;
      const r = b.rows[b.f.winner === (b.f.a && b.f.a.id) ? 0 : 1].r;
      anim(el('i', 'k2-cup-flash', r), [{ opacity: 0.9 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'both' });
    },
    enter() { [...boxes.values()].forEach((b) => kit.enter(b.box, 'row')); },
  };
  kit.onLay(() => { if (view.length) draw(); });
  return api;
}

/** 떨어진 컵 → 한 칸 쉬운 새 대회의 단추 (쉬움이었으면 없다). 누르면 'easier': 같은 팀 · 같은 설정으로 난이도만 한 칸 낮춘 새 컵이다. 진행 중인 컵의 난이도는 바꾸지 않는다 */
const easierSub = (cup) => (DIFFICULTIES.indexOf(cup.difficulty) > 0 ? [{ label: t('cup.easier'), key: 'easier', value: 'easier', sfx: 'ui_start' }] : []);
const easierCup = (ui, cup) => T.startCup(ui.ctx.save, { human: cup.human, seed: freshSeed(), difficulty: DIFFICULTIES[DIFFICULTIES.indexOf(cup.difficulty) - 1], halfSeconds: cup.halfSeconds, hazards: cup.hazards });

const trophy = (kit, cls = '') => kit.enter(kit.pic(kit.root, 'ui/trophy.webp', 'k2-cup-trophy' + cls), 'fade');

function bracketScreen(ui, cup, params) {
  const data = ui.ctx.data;
  const status = T.cupStatus(cup);
  const hf = T.humanFixture(cup);
  const round = T.currentRound(cup);
  // 저장소에 들어가 있을 때만 "저장됨" (사생활 모드 · 가득 찬 저장소에서는 이번 실행에만 남는다)
  const stored = !ui.ctx.save || typeof ui.ctx.save.stored !== 'function' || ui.ctx.save.stored('cup');
  let line = '';
  if (status === 'human' && hf) {
    const opp = hf.a === cup.human ? hf.b : hf.a;
    line = t('cup.status.human', { round: round.name, opp: short(teamName(data, opp)) });
  } else line = cup.champion && status === 'lost' ? t('cup.championTitle', { team: teamName(data, cup.champion) }) : t('cup.status.' + status);
  return ui.screen({
    k2: 'dense', name: 'cup', cls: 'k2-cup', tint: cup.human,
    back: params.back !== undefined ? params.back : 'menu',
    build(s, kit) {
      // 다른 창이 대회를 바꾸면(결과 · 그만두기 · 새 대회) 이 대진표를 닫고 저장된 것으로 다시 그린다
      if (typeof window !== 'undefined' && params.watch) {
        const onStorage = (ev) => { if (ev.key === null || ev.key === 'herokick.cup') kit.close('refresh', 'cut'); };
        window.addEventListener('storage', onStorage);
        kit.onClose(() => window.removeEventListener('storage', onStorage));
      }
      kit.bg('night', 'deep');
      kit.bar(t('cup.title'), { note: line });
      trophy(kit);
      const pending = status === 'human' && hf ? [hf.id] : cup.champion ? [] : T.pendingFixtures(cup).filter((f) => f.round === cup.round).map((f) => f.id);
      const b = bracket(ui, kit);
      b.set(cup, pending);
      b.enter();
      const diff = t('cup.diff', { name: diffName(status === 'human' && round ? round.difficulty : cup.difficulty) });
      el('p', 'k2-cup-info', s, status === 'human' ? `${diff}, ${halfLabel(cup.halfSeconds)}` : `${short(teamName(data, cup.human))}, ${diff}`);
      const menu = { label: t(stored ? 'cup.toMenu' : 'cup.toMenuTemp'), key: 'menu', value: 'menu', how: 'back', sfx: 'ui_back' };
      const quit = {
        label: t('cup.abandon'), key: 'abandon',
        press: () => { kit.ask({ title: t('cup.confirmTitle'), body: t('cup.confirmBody'), yes: t('cup.confirmYes'), no: t('cup.confirmNo') }).then((yes) => { if (yes) kit.close('abandon', 'back'); }); },
      };
      if (status === 'human') kit.act(t('cup.play'), { value: 'play', sfx: 'ui_start' });
      else if (status === 'sim') kit.act(t('cup.sim'), { value: 'sim', how: 'cut' });
      else if (status === 'lost' && !cup.champion) kit.act(t('cup.rest'), { value: 'rest', how: 'cut' });
      else { kit.act(t('result.menu'), { value: 'menu', how: 'back', sfx: 'ui_back' }); return; }      // 우승 팀이 가려졌다: 그만둘 대회가 없다
      kit.subs([...(status === 'lost' ? easierSub(cup) : []), menu, quit]);
    },
  });
}

// ── 대회 설정 ────────────────────────────────────────────────────────────────

/** 칸에 들어가는 짧은 시간 */
const halfCell = (s) => (s % 60 ? t('cup.halfSec', { s }) : t('cup.halfMin', { m: s / 60 }));

function setupScreen(ui, params) {
  const data = ui.ctx.data;
  const pick = params.pick || { human: 'kor', difficulty: 'normal', halfSeconds: 120, hazards: true };
  return ui.screen({
    k2: 'dense', name: 'cup', cls: 'k2-cup k2-cup-setup', tint: pick.human, back: '',
    build(s, kit) {
      const team = data.getTeam(pick.human);
      kit.bg('night', 'deep');
      kit.bar(t('cup.setupTitle'), { note: t('pick.step', { n: 2, total: 2 }) });
      trophy(kit);
      const head = kit.enter(el('div', 'k2-cup-head', s), 'left');
      crest(ui.ctx, head, team.id);
      const names = el('div', null, head);
      el('b', 'k2-cut', names, short(team.name));
      el('p', null, names, t('menu.desc.cup'));
      const list = kit.list('k2-cup-opts');
      const say = (key) => () => { desc.textContent = t(key); };
      const desc = el('p', 'k2-cup-desc', s);
      kit.row(list, {
        key: 'diff', label: t('opt.diff'), onFocus: say('opt.desc.diff'),
        choice: { options: DIFFICULTIES.map((d) => ({ value: d, label: diffName(d) })), at: DIFFICULTIES.indexOf(pick.difficulty), onChange: (v) => { pick.difficulty = v; } },
      });
      kit.row(list, {
        key: 'half', label: t('opt.half'), onFocus: say('opt.desc.half'),
        choice: { options: HALF_OPTIONS.map((x) => ({ value: x, label: halfCell(x) })), at: HALF_OPTIONS.indexOf(pick.halfSeconds), onChange: (v) => { pick.halfSeconds = v; } },
      });
      kit.row(list, {
        key: 'hazards', label: t('cup.hazards'), onFocus: say('opt.desc.hazards'),
        choice: { options: [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], at: pick.hazards !== false ? 0 : 1, onChange: (v) => { pick.hazards = v; } },
      });
      kit.enter(desc, 'fade');
      kit.act(t('cup.start'), { value: 'start', sfx: 'ui_start' });
      say('opt.desc.diff')();
    },
  });
}

// ── 다른 경기 돌리기 ─────────────────────────────────────────────────────────

/**
 * 이번 라운드의 다른 경기를(all 이면 우승 팀이 날 때까지 모든 라운드를) 대진표 위에서 돌린다. 경기 하나가 끝날 때마다 저장한다.
 * 끝나면 스스로 닫힌다 → 새 Cup. 시뮬레이션이 없으면(받지 못하면) 그대로 돌려준다.
 */
async function simulate(ui, cup, all) {
  const sim = ui.ctx.loadSim ? await ui.ctx.loadSim().catch(() => null) : null;
  if (!sim) return cup;
  let c = cup;
  let gone = false;                 // 다른 창이 대회를 바꿨다 — 더 돌리지도 저장하지도 않는다
  const startRound = cup.round;
  // all 이 아니면 이번 라운드만 (사람의 경기가 끝난 뒤의 나머지). 탈락한 뒤에도 다음 라운드로 넘어가지 않고 대진표로 돌아온다
  const queue = () => {
    const list = T.pendingFixtures(c);
    if (all) return list;
    return T.humanFixture(c) === null ? list.filter((f) => f.round === startRound) : [];
  };
  let begin = () => {};
  return ui.screen({
    k2: 'dense', name: 'cup', cls: 'k2-cup k2-cup-sim', tint: cup.human, back: null,
    shown: () => begin(),
    build(s, kit) {
      kit.bg('night', 'deep');
      kit.bar(t('cup.title'), { note: t('cup.simming'), back: false });
      trophy(kit);
      const b = bracket(ui, kit);
      b.set(c, queue().slice(0, 1).map((f) => f.id));
      const bar = kit.meter(s, 0, 0, 'k2-cup-bar');
      let runner = null;
      let doneCount = 0;
      const step = () => {
        if (!kit.alive()) return;
        if (!runner) {
          const next = gone ? null : queue()[0];
          if (!next) { bar.set(1); kit.after(all || c.champion ? 420 : 260, () => kit.close(gone ? T.loadCup(ui.ctx.save) : c, c.champion && !gone ? 'go' : 'cut')); return; }
          runner = T.createFixtureRunner(c, next.id, sim);
          b.set(c, [next.id]);
          if (doneCount) b.won(last);
          b.live(next.id, [0, 0]);
        }
        const finished = runner.run(FRAME_BUDGET_MS, now);
        b.live(runner.fixtureId, runner.match.score);
        if (finished) {
          const sum = runner.summary();
          if (T.isStale(ui.ctx.save, c)) { gone = true; runner = null; requestAnimationFrame(step); return; }
          last = runner.fixtureId;
          c = T.recordResult(c, last, sum);
          T.saveCup(ui.ctx.save, c);
          kit.sfx('ui_ok');
          runner = null;
          doneCount += 1;
          b.set(c);
          b.won(last);
        }
        const total = doneCount + queue().length;     // queue 에는 지금 도는 경기도 들어 있다
        const part = runner ? runner.progress() : 0;
        bar.set(total > 0 ? Math.min(1, (doneCount + part) / total) : 1);
        requestAnimationFrame(step);
      };
      let last = null;
      begin = () => requestAnimationFrame(step);
    },
  });
}

// ── 우승 ────────────────────────────────────────────────────────────────────

function championScreen(ui, cup, params) {
  const data = ui.ctx.data;
  const champ = data.getTeam(cup.champion);
  const won = cup.champion === cup.human;
  const final = cup.rounds[cup.rounds.length - 1].fixtures[0];
  const mvp = T.mvpName(final);
  const cups = params.cups ?? ((T.loadRecords(ui.ctx.save)[cup.champion] || {}).cups | 0);
  return ui.screen({
    k2: 'picture', name: 'cup', cls: 'k2-cup k2-cup-champ' + (won ? ' k2-cup-won' : ''), tint: champ.id, back: 'menu',
    shown: (how, kit) => {
      if (won) kit.sfx('ui_start');
      const cupPic = kit.root.querySelector('.k2-cup-prize');
      anim(cupPic, [{ transform: 'translateY(-46%) scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: 90 });
      if (won && !calmMode(ui.ctx)) anim(kit.root.querySelector('.k2-cup-ray'), [{ opacity: 0.85 }, { opacity: 0 }], { duration: 260, delay: 230, fill: 'both', easing: 'ease-out' });
    },
    build(s, kit) {
      // 우승은 영웅의 순간: 우승 팀의 주장이 제 색으로 서고, 금 우승컵이 그 앞에 내려앉는다
      kit.bg('night', 'deep');
      const hero = kit.hero(() => (kit.phone ? 560 : 560), { size: 1.2, eye: 0.3, nudge: 46 });
      hero.set(champ.captain, champ.id, true);
      el('i', 'k2-cup-ray', s);
      kit.pic(s, 'ui/trophy.webp', 'k2-cup-prize');
      const box = kit.enter(el('div', 'k2-cup-text', s), 'left');
      const who = el('div', 'k2-cup-who', box);
      crest(ui.ctx, who, champ.id);
      el('b', 'k2-cut', who, short(champ.name));
      el('strong', 'k2-cut', box, t('cup.champ'));
      el('p', null, box, t(won ? 'cup.youWin' : 'cup.youLose'));
      const facts = el('div', 'k2-cup-facts', box);
      if (final.result) {
        const r = el('div', 'k2-cup-final', facts);
        el('span', null, r, T.roundName(final.round));
        crest(ui.ctx, r, final.a); el('i', null, r, short(teamName(data, final.a)));
        el('b', 'k2-num', r, `${final.result.score[0]} : ${final.result.score[1]}`);
        el('i', null, r, short(teamName(data, final.b))); crest(ui.ctx, r, final.b);
      }
      const fact = (label, value) => { const r = el('div', 'k2-cup-fact', facts); el('span', null, r, label); el('b', null, r, value); };
      if (mvp) fact(t('cup.mvpLabel'), clean(mvp));
      if (won) fact(t('cup.cupsLabel', { team: short(champ.name) }), t('cup.cupsN', { n: cups }));
      kit.act(t('result.menu'), { value: 'menu', how: 'back' });
      if (!won && easierSub(cup).length) kit.subs(easierSub(cup));
    },
  });
}

// ── 화면 · 흐름 ──────────────────────────────────────────────────────────────

/** 한 화면 (params.mode 로 고른다). 컵이 없으면 보기용 가짜 대진표(T.sampleCup) */
export default function cup(ui, params = {}) {
  const mode = params.mode || 'bracket';
  if (mode === 'setup') return setupScreen(ui, params);
  const c = params.cup || T.sampleCup(7, mode === 'champion' ? 7 : 5);
  if (mode === 'champion' && c.champion) return championScreen(ui, c, params);
  if (mode === 'sim') return simulate(ui, c, !!params.all);
  return bracketScreen(ui, c, params);
}

/** 알림 하나 (단추 하나) → Promise */
function notice(ui, title, body) {
  return dialog(ui, { name: 'cup', title, body, back: 'ok', cells: [{ label: t('common.ok'), value: 'ok', key: 'ok', sfx: 'ui_ok' }] });
}

/** 대진표에서 다음 일 → Intent | null (메뉴로) */
async function hub(ui, cup) {
  const ctx = ui.ctx;
  let c = cup;
  for (;;) {
    if (!c) return null;
    if (c.champion) {
      const done = T.finishCup(ctx.save, c);
      const cups = (T.loadRecords(ctx.save)[done.champion] || {}).cups | 0;
      if (await championScreen(ui, c, { cups }) !== 'easier') return null;
      c = easierCup(ui, c);
      continue;
    }
    const v = await bracketScreen(ui, c, { watch: true });
    // 다른 창에서 이 대회를 바꿨으면 저장된 것을 따른다: 같은 대회면 그것으로 다시 그리고, 없어졌거나 새 대회면 알리고 메뉴로
    if (v !== 'menu' && T.isStale(ctx.save, c)) {
      const s = T.loadCup(ctx.save);
      if (s && s.seed === c.seed) { c = s; continue; }
      await notice(ui, t('cup.goneTitle'), t('cup.goneBody'));
      return null;
    }
    if (v === 'refresh') continue;
    if (v === 'play') {
      const P = matchPrefs(ctx.settings);
      return T.cupIntent(c, { device: humanDevice(ctx), cutin: P.cutin, autoSwitch: P.autoSwitch, intro: true, ball: (ctx.settings || {}).ball });
    }
    if (v === 'sim') c = await simulate(ui, c, false);
    else if (v === 'rest') c = await simulate(ui, c, true);
    else if (v === 'easier') c = easierCup(ui, c);
    else if (v === 'abandon') { T.abandonCup(ctx.save); return null; }        // 대진표가 떠 있는 채로 이미 물었다
    else return null;
  }
}

/** 메뉴의 "컵 대회" → Intent | null */
export async function runCup(ui) {
  const ctx = ui.ctx;
  const saved = T.loadCup(ctx.save);
  if (saved) return hub(ui, saved);
  const last = (ctx.save && ctx.save.get('last', null)) || {};
  const nations = ctx.data.listTeams().map((x) => x.id);
  const pick = {
    human: nations.includes(last.home) ? last.home : 'kor',
    difficulty: DIFFICULTIES.includes(last.diff) ? last.diff : FIRST.diff,
    halfSeconds: HALF_OPTIONS.includes(last.half) ? last.half : FIRST.half,
    hazards: typeof last.hazards === 'boolean' ? last.hazards : true,
  };
  for (let step = 0; ;) {
    if (step === 0) {
      const v = await ui.show('teamselect', { side: 0, value: pick.human, title: t('team.cupTitle'), n: 1, total: 2 });
      if (!v) return null;
      pick.human = v;
      step = 1;
    } else {
      const v = await setupScreen(ui, { pick });
      if (v !== 'start') { step = 0; continue; }
      const c = T.startCup(ctx.save, { human: pick.human, seed: freshSeed(), difficulty: pick.difficulty, halfSeconds: pick.halfSeconds, hazards: pick.hazards });
      return hub(ui, c);
    }
  }
}

/** 컵 경기 뒤 (flow.afterMatch) → Intent. seen = { coach }: 이미 적은 경기의 결과 화면으로 돌아왔다 (30초 해 보기에서). 다시 적지 않는다 */
export async function afterCup(ui, summary, intent, seen = null) {
  const ctx = ui.ctx;
  let c;
  if (summary) {
    c = seen ? T.loadCup(ctx.save) : T.recordHumanResult(ctx.save, intent.context.cup, summary);
    const round = T.roundName(intent.context.cup.round), coach = seen ? seen.coach : await coachOf(ui, summary, intent);
    const v = await ui.show('result', {
      summary, intent, coach, plainly: !!seen, note: t('result.round', { round }), back: 'bracket',
      actions: [{ value: 'bracket', label: t('result.toBracket'), main: true }],
    });
    if (v === 'try') return tryDrill(ui, summary, intent, coach);
    if (c && !c.champion && T.humanFixture(c) === null && T.pendingFixtures(c).length) c = await simulate(ui, c, false);
  } else {
    // 일시정지의 "메뉴로": 기권패 (pause.js 가 먼저 묻는다). 0 : 3 으로 넣고 대진표로. 전적에도 1패로 센다
    const before = T.loadCup(ctx.save);
    c = T.forfeitHuman(ctx.save, intent && intent.context && intent.context.cup);
    const humans = (intent && intent.config && intent.config.humans) || [];
    if (c && before && c.rev !== before.rev && humans.length === 1) recordResult(ctx.save, { winner: 1 - humans[0].team }, intent);
  }
  const next = await hub(ui, c);
  return next || runFlow(ui, 'menu');
}

