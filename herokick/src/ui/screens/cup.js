// src/ui/screens/cup.js — 컵 대회 화면들 (GDD 16.1 토너먼트, ARCHITECTURE 12.6). 담당 ui.
// 처음 열 때 flow.js 가 import() 로 받는다. 로직은 tournament.js (대진 · 결과 · 저장 herokick.cup), 이 파일은 화면과 흐름:
//   runCup(ui)            : 이어 할 컵이 있으면 대진표, 없으면 팀 고르기 → 대회 설정 → 새 컵 → 대진표 → Intent | null
//   afterCup(ui, s, it)   : 사람의 경기 결과를 넣고 → 결과 화면 → 같은 라운드의 다른 경기를 화면 없이 돌림(진행 막대) → 대진표
//   default(ui, params)   : 한 화면. params.mode = 'bracket' | 'setup' | 'sim' | 'champion' (uilab 은 가짜 대진표로 'bracket')
// 다른 경기는 시뮬레이션의 createRunner 로 프레임마다 조금씩 돌린다(12.6절). 시뮬레이션 모듈은 메뉴 장면이 ctx.loadSim 으로 준다.

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import * as T from '../tournament.js';
import * as K from '../kitart.js';
import { runFlow, freshSeed, humanDevice, matchPrefs, recordResult, HALF_OPTIONS, DIFFICULTIES } from '../flow.js';
import { halfLabel } from './pitchselect.js';

const FRAME_BUDGET_MS = 12;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function diffName(id) { return (BALANCE.ai.difficulty[id] && BALANCE.ai.difficulty[id].name) || id; }
function pitchName(data, id) { try { return clean(data.getPitch(id).name); } catch { return String(id); } }
function teamName(data, id) { try { return clean(data.getTeam(id).name); } catch { return String(id); } }

// ── 대진표 ──────────────────────────────────────────────────────────────────

/** 대진 한 칸. ui-tie 가 그 라운드 높이를 고르게 나눠 가져서, 다음 라운드로 가는 선(css)이 칸 가운데에서 만난다 */
function fixtureBox(kit, parent, f, ctx) {
  const box = kit.el('div', 'ui-fx' + (f.human ? ' ui-fx-human' : '') + (f.played ? ' ui-fx-played' : ''), kit.el('div', 'ui-tie', parent));
  for (let k = 0; k < 2; k++) {
    const side = k === 0 ? f.a : f.b;
    const row = kit.el('div', 'ui-fx-row', box);
    if (side) K.crest(ctx, side.id, side.colors, row);
    else kit.el('span', 'ui-fx-chip', row);
    const name = kit.el('span', 'ui-fx-name', row, side ? clean(side.name) : t('cup.tbd'));
    if (side && side.human) name.classList.add('ui-fx-you');
    if (f.played) {
      kit.el('span', 'ui-fx-score', row, String(f.score[k]));
      if (side && f.winner === side.id) row.classList.add('ui-fx-win');
      else row.classList.add('ui-fx-lose');
    }
  }
  if (f.played && (f.golden || f.judged || f.forfeit)) kit.el('div', 'ui-fx-note', box, t(f.forfeit ? 'cup.forfeit' : f.judged ? 'cup.judged' : 'cup.golden'));
  return box;
}

function bracketScreen(ui, cup, params) {
  const data = ui.ctx.data;
  const view = T.bracketView(cup);
  const status = T.cupStatus(cup);
  const hf = T.humanFixture(cup);
  const round = T.currentRound(cup);
  const actions = [];
  if (status === 'human') actions.push({ value: 'play', label: t('cup.play'), main: true, sfx: 'ui_start' });
  else if (status === 'sim') actions.push({ value: 'sim', label: t('cup.sim'), main: true });
  else if (status === 'lost' && !cup.champion) actions.push({ value: 'rest', label: t('cup.rest'), main: true });
  // 저장소에 들어가 있을 때만 "저장됨" (사생활 모드 · 가득 찬 저장소에서는 이번 실행에만 남는다)
  const stored = !ui.ctx.save || typeof ui.ctx.save.stored !== 'function' || ui.ctx.save.stored('cup');
  actions.push({ value: 'menu', label: t(stored ? 'cup.toMenu' : 'cup.toMenuTemp'), sfx: 'ui_back' });
  actions.push({ value: 'abandon', label: t('cup.abandon'), cls: 'ui-btn-danger' });
  let line = '';
  if (status === 'human' && hf) {
    const opp = hf.a === cup.human ? hf.b : hf.a;
    line = t('cup.status.human', { round: round.name, opp: teamName(data, opp) });
  } else line = t('cup.status.' + (status === 'won' ? 'won' : status));
  return ui.screen({
    name: 'cup',
    cls: 'ui-cup ui-split',
    title: t('cup.title'),
    back: params.back !== undefined ? params.back : 'menu',
    build: (panel, kit) => {
      // 다른 창이 대회를 바꾸면(결과 · 그만두기 · 새 대회) 이 대진표를 닫고 저장된 것으로 다시 그린다
      if (typeof window !== 'undefined' && params.watch) {
        const onStorage = (ev) => {
          if (!kit.alive()) { window.removeEventListener('storage', onStorage); return; }
          if (ev.key === null || ev.key === 'herokick.cup') { window.removeEventListener('storage', onStorage); kit.close('refresh'); }
        };
        window.addEventListener('storage', onStorage);
      }
      // 오른쪽: 대진표 그림(ui/bg_bracket.webp) 위에 우승컵. 왼쪽 판: 대진표(선으로 이은 세 라운드) → 다음 경기 → 할 일
      K.art(ui.ctx, kit.root, 'bracket');
      K.img(ui.ctx, 'ui/trophy.webp', 'ui-cup-trophy', kit.el('div', 'ui-cup-prize', kit.root));
      kit.el('div', 'ui-cup-status', panel, line);
      const tree = kit.el('div', 'ui-bracket', panel);
      for (const r of view) {
        const col = kit.el('div', 'ui-round' + (r.current ? ' ui-round-now' : ''), tree);
        const head = kit.el('div', 'ui-round-head', col);
        kit.el('span', 'ui-round-name', head, r.name);
        kit.el('span', 'ui-round-pitch', head, pitchName(data, r.pitch));
        const list = kit.el('div', 'ui-round-list', col);
        for (const f of r.fixtures) fixtureBox(kit, list, f, ui.ctx);
      }
      const side = kit.el('div', 'ui-cup-side', panel);
      if (status === 'human' && hf && round) {
        kit.el('div', 'ui-detail-label', side, t('cup.next'));
        const vs = kit.el('div', 'ui-cup-vs', side);
        for (const [i, id] of [cup.human, hf.a === cup.human ? hf.b : hf.a].entries()) {
          const team = data.getTeam(id);
          const chip = kit.el('span', 'ui-chip', vs, clean(team.name));
          chip.style.borderColor = team.colors.primary;
          chip.prepend(K.crest(ui.ctx, id, team.colors, null));
          if (i === 0) kit.el('span', 'ui-matchup-vs', vs, 'VS');
        }
        kit.el('div', 'ui-cup-info', side, t('cup.pitch', { name: pitchName(data, round.pitch) }));
        kit.el('div', 'ui-cup-info', side, t('cup.diff', { name: diffName(round.difficulty) }));
        kit.el('div', 'ui-cup-info', side, halfLabel(cup.halfSeconds));
      } else {
        kit.el('div', 'ui-detail-label', side, t('cup.title'));
        kit.el('div', 'ui-cup-info', side, teamName(data, cup.human));
        kit.el('div', 'ui-cup-info', side, t('cup.diff', { name: diffName(cup.difficulty) }));
      }
      const list = kit.el('div', 'ui-btnrow ui-cup-actions', panel);
      for (const a of actions) kit.row(list, { kind: 'button', label: a.label, value: a.value, main: a.main, sfx: a.sfx, cls: a.cls });
    },
  });
}

// ── 대회 설정 ────────────────────────────────────────────────────────────────

function setupScreen(ui, params) {
  const data = ui.ctx.data;
  const pick = params.pick || { human: 'kor', difficulty: 'normal', halfSeconds: 120, hazards: true };
  return ui.screen({
    name: 'cup',
    cls: 'ui-cup-setup ui-split',
    step: t('pick.step', { n: 2, total: 2 }),
    title: t('cup.setupTitle'),
    back: '',
    build: (panel, kit) => {
      const team = data.getTeam(pick.human);
      const head = kit.el('div', 'ui-matchup', panel);
      const chip = kit.el('span', 'ui-chip', head, clean(team.name));
      chip.style.borderColor = team.colors.primary;
      chip.prepend(K.crest(ui.ctx, team.id, team.colors, null));
      K.art(ui.ctx, kit.root, 'cup');
      kit.el('div', 'ui-desc', panel, t('menu.desc.cup'));
      const list = kit.el('div', 'ui-list ui-optlist', panel);
      kit.row(list, {
        kind: 'choice', label: t('opt.diff'), value: pick.difficulty, options: DIFFICULTIES.map((d) => ({ value: d, label: diffName(d) })),
        onChange: (v) => { pick.difficulty = v; },
      });
      kit.row(list, {
        kind: 'choice', label: t('opt.half'), value: pick.halfSeconds, options: HALF_OPTIONS.map((s) => ({ value: s, label: halfLabel(s) })),
        onChange: (v) => { pick.halfSeconds = v; },
      });
      kit.row(list, {
        kind: 'choice', label: t('opt.hazards'), value: pick.hazards !== false,
        options: [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], onChange: (v) => { pick.hazards = v; },
      });
      const buttons = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
      kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
      kit.row(buttons, { kind: 'button', label: t('cup.start'), value: 'start', main: true, cls: 'ui-btn-go', sfx: 'ui_start' });
    },
  });
}

// ── 다른 경기 돌리기 ─────────────────────────────────────────────────────────

/**
 * 이번 라운드의 다른 경기를(all 이면 우승 팀이 날 때까지 모든 라운드를) 화면 없이 돌린다. 경기 하나가 끝날 때마다 저장한다.
 * 진행 화면을 띄우고 끝나면 닫는다 → 새 Cup. 시뮬레이션이 없으면(받지 못하면) 그대로 돌려준다.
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
  return ui.screen({
    name: 'cup',
    cls: 'ui-cup-sim',
    title: t('cup.simming'),
    back: null,
    build: (panel, kit) => {
      const listEl = kit.el('div', 'ui-sim-list', panel);
      const fill = kit.el('div', 'ui-bar-fill', kit.el('div', 'ui-bar ui-sim-bar', panel));
      const rows = new Map();
      const rowOf = (f) => {
        if (rows.has(f.id)) return rows.get(f.id);
        const r = kit.el('div', 'ui-sim-row', listEl);
        const tag = kit.el('span', 'ui-sim-round', r, T.roundName(f.round));
        const a = kit.el('span', 'ui-sim-team', r, teamName(ui.ctx.data, f.a));
        const sc = kit.el('span', 'ui-sim-score', r, '0 : 0');
        const b = kit.el('span', 'ui-sim-team ui-sim-team-b', r, teamName(ui.ctx.data, f.b));
        const v = { r, tag, a, sc, b };
        rows.set(f.id, v);
        return v;
      };
      let runner = null;
      let doneCount = 0;
      const step = () => {
        if (!kit.alive()) return;
        if (!runner) {
          const next = gone ? null : queue()[0];
          if (!next) { fill.style.transform = 'scaleX(1)'; kit.close(gone ? T.loadCup(ui.ctx.save) : c); return; }
          runner = T.createFixtureRunner(c, next.id, sim);
          rowOf(next).r.classList.add('ui-sim-now');
        }
        const finished = runner.run(FRAME_BUDGET_MS, now);
        const m = runner.match;
        const v = rows.get(runner.fixtureId);
        v.sc.textContent = `${m.score[0]} : ${m.score[1]}`;
        if (finished) {
          const s = runner.summary();
          if (T.isStale(ui.ctx.save, c)) { gone = true; runner = null; requestAnimationFrame(step); return; }
          c = T.recordResult(c, runner.fixtureId, s);
          T.saveCup(ui.ctx.save, c);
          v.r.classList.remove('ui-sim-now');
          v.r.classList.add(s.winner === 0 ? 'ui-sim-wina' : 'ui-sim-winb');
          runner = null;
          doneCount += 1;
        }
        const total = doneCount + queue().length;     // queue 에는 지금 도는 경기도 들어 있다
        const part = runner ? runner.progress() : 0;
        fill.style.transform = `scaleX(${total > 0 ? Math.min(1, (doneCount + part) / total).toFixed(3) : 1})`;
        requestAnimationFrame(step);
      };
      for (const f of queue()) rowOf(f);
      requestAnimationFrame(step);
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
    name: 'cup',
    cls: 'ui-cup-champ ui-split' + (won ? ' ui-cup-won' : ''),
    title: t('cup.championTitle', { team: clean(champ.name) }),
    back: 'menu',
    build: (panel, kit) => {
      // 우승은 영웅의 순간: 시상식 그림(ui/bg_hero_ceremony.webp)과 금 우승컵. 그림이 없으면 CSS 로 그린 컵
      K.art(ui.ctx, kit.root, 'hero_ceremony');
      const art = kit.el('div', 'ui-trophy', panel);
      K.img(ui.ctx, 'ui/trophy.webp', 'ui-trophy-img', art);
      kit.el('div', 'ui-trophy-cup', art);
      kit.el('div', 'ui-trophy-stem', art);
      kit.el('div', 'ui-trophy-base', art);
      art.style.setProperty('--ui-team', champ.colors.primary);
      kit.el('div', 'ui-sub', panel, t(won ? 'cup.youWin' : 'cup.youLose'));
      if (final.result) {
        const a = teamName(data, final.a), b = teamName(data, final.b);
        kit.el('div', 'ui-note', panel, `${T.roundName(final.round)}  ${a} ${final.result.score[0]} : ${final.result.score[1]} ${b}`);
      }
      if (mvp) kit.el('div', 'ui-cup-info ui-center', panel, t('cup.finalMvp', { name: clean(mvp) }));
      if (won) kit.el('div', 'ui-cup-info ui-center', panel, t('cup.cups', { team: clean(champ.name), n: cups }));
    },
    rows: [{ kind: 'button', label: t('result.menu'), value: 'menu', main: true }],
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
  return ui.screen({ name: 'cup', cls: 'ui-confirm', title, sub: body, back: 'ok', rows: [{ kind: 'button', label: t('common.ok'), value: 'ok', main: true }] });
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
      await championScreen(ui, c, { cups });
      return null;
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
    else if (v === 'abandon') {
      const yes = await ui.confirm({ title: t('cup.confirmTitle'), body: t('cup.confirmBody'), yes: t('cup.confirmYes'), no: t('cup.confirmNo') });
      if (yes) { T.abandonCup(ctx.save); return null; }
    } else return null;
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
    difficulty: DIFFICULTIES.includes(last.diff) ? last.diff : BALANCE.modes.quick.defaultDifficulty,
    halfSeconds: HALF_OPTIONS.includes(last.half) ? last.half : BALANCE.modes.quick.defaultHalfSeconds,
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

/** 컵 경기 뒤 (flow.afterMatch) → Intent */
export async function afterCup(ui, summary, intent) {
  const ctx = ui.ctx;
  let c;
  if (summary) {
    c = T.recordHumanResult(ctx.save, intent.context.cup, summary);
    const round = T.roundName(intent.context.cup.round);
    await ui.show('result', {
      summary, intent, note: t('result.round', { round }), back: 'bracket',
      actions: [{ value: 'bracket', label: t('result.toBracket'), main: true }],
    });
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

