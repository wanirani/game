// src/ui/screens/result.js — 결과 화면 (ARCHITECTURE 1.10 · 8.7절의 Summary). 담당 ui.
// 점수 · 골든골 / 판정 · 최우수 선수 · 두 팀의 기록. 아래 단추는 모드마다(params.actions):
// 빠른 대전 · 관전 → 'again' | 'menu', 컵 → 'bracket'. params = { summary, intent, actions, note }

import { t, clean } from '../text.js';

const SLOT_ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];

/** 결과 화면의 머리글 열쇠: 사람 팀의 눈으로. 사람이 없으면(관전 · 둘 다 사람) 이긴 팀 이름을 넣는 열쇠 */
export function resultKey(summary, humanTeam) {
  if (!summary) return 'result.end';
  if (summary.winner === -1) return 'result.draw';
  if (humanTeam === 0 || humanTeam === 1) return summary.winner === humanTeam ? 'result.win' : 'result.lose';
  if (summary.winner === 0 || summary.winner === 1) return summary.judged ? 'result.teamJudged' : 'result.teamWin';
  return 'result.end';
}

/** 판정 · 골든골 한 줄의 열쇠: 판정이면 사람 팀의 눈으로 판정승 | 판정패, 사람이 없으면 중립 */
export function noteKey(summary, humanTeam) {
  if (!summary) return null;
  if (summary.judged) {
    if (humanTeam === 0 || humanTeam === 1) return summary.winner === humanTeam ? 'result.judgedWin' : 'result.judgedLose';
    return 'result.judgedBy';
  }
  return summary.golden ? 'result.golden' : null;
}

function sideName(s, i) {
  const side = (i === 0 ? s.home : s.away) || {};
  return clean(side.name || side.short || '');
}

/** Summary 의 두 팀 기록 → [열쇠, 홈 값, 원정 값] 줄 */
export function statRows(s) {
  const st = (i) => (s.teams && s.teams[i]) || {};
  const pct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
  return [
    ['stat.shots', st(0).shots, st(1).shots],
    ['stat.onTarget', st(0).onTarget, st(1).onTarget],
    ['stat.passes', st(0).passesDone, st(1).passesDone],
    ['stat.steals', st(0).steals, st(1).steals],
    ['stat.hits', st(0).hits, st(1).hits],
    ['stat.specials', st(0).specials, st(1).specials],
    ['stat.saves', st(0).saves, st(1).saves],
    ['stat.possession', pct(st(0).possession), pct(st(1).possession)],
  ].filter(([k]) => !(s.plain && k === 'stat.specials')).map(([k, a, b]) => [k, String(a ?? 0), String(b ?? 0)]);
}

function teamColor(ui, s, intent, i) {
  const cfg = intent && intent.config;
  const side = cfg ? (i === 0 ? cfg.home : cfg.away) : (i === 0 ? s.home : s.away).id;
  try { return ui.ctx.data.resolveTeam(side).colors.primary; } catch { return i === 0 ? '#E5283C' : '#1C3F94'; }
}

export default async function result(ui, params = {}) {
  const { summary, intent } = params;
  const humans = intent && intent.config && intent.config.humans;
  const humanTeam = humans && humans.length === 1 ? humans[0].team : null;
  // 박자 · 아케이드 기록 (FEEL F-38, ui/resultfx.js). 못 받으면 지금처럼 조용히
  let fxm = null, fx = null;
  try { fxm = await import('../resultfx.js'); } catch { fxm = null; }
  const lost = !!summary && (humanTeam === 0 || humanTeam === 1) && summary.winner >= 0 && summary.winner !== humanTeam;
  const s = summary || { home: { name: '' }, away: { name: '' }, score: [0, 0], teams: [{}, {}], players: [] };
  const actions = params.actions || [
    { value: 'again', label: t(lost ? 'result.again.lose' : 'result.again'), main: true, sfx: 'ui_start' },
    { value: 'menu', label: t('result.menu'), sfx: 'ui_back' },
  ];
  return ui.screen({
    name: 'result',
    cls: 'ui-result',
    step: params.note || null,
    title: t(resultKey(summary, humanTeam), { team: summary && summary.winner >= 0 ? sideName(s, summary.winner) : '' }),
    back: params.back !== undefined ? params.back : 'menu',
    build: (panel, kit) => {
      const sc = kit.el('div', 'ui-scoreline', panel);
      let num = null;
      for (let i = 0; i < 2; i++) {
        const name = kit.el('span', 'ui-sc-name', null, sideName(s, i));
        name.style.borderBottomColor = teamColor(ui, s, intent, i);
        if (i === 0) { sc.appendChild(name); num = kit.el('span', 'ui-sc-num', sc, `${s.score[0]} : ${s.score[1]}`); } else sc.appendChild(name);
      }
      const nk = noteKey(summary, humanTeam);
      if (nk) kit.el('div', 'ui-note', panel, t(nk));
      const mvp = (s.players || []).find((p) => p.id === s.mvp);
      if (mvp) {
        const row = kit.el('div', 'ui-mvp', panel);
        // 띠는 칸의 역할 (선수 id = 팀 x 5 + 칸 번호, 칸은 GK DF MF FW FW — 드림팀은 영웅의 본래 역할과 다를 수 있다)
        const d = mvp.def || null;
        row.appendChild(ui.portrait(d || mvp.heroId, 64, d ? { colors: { primary: teamColor(ui, s, intent, mvp.team), secondary: '#22252C' } } : undefined, SLOT_ROLES[mvp.id % 5]));
        let name = mvp.heroId;
        try { name = d ? d.name + (d.no ? ' ' + d.no : '') : ui.ctx.data.getHero(mvp.heroId).name; } catch { name = mvp.heroId; }
        const col = kit.el('div', 'ui-mvp-text', row);
        kit.el('div', 'ui-mvp-label', col, t('result.mvp'));
        kit.el('div', 'ui-mvp-name', col, clean(name));
      }
      const arc = fxm && summary ? fxm.buildArcade(panel, fxm.arcadeRows(ui.ctx)) : [];
      const tb = kit.el('div', 'ui-table ui-stats', panel);
      const trs = [];
      for (const [k, a, b] of statRows(s)) {
        const r = kit.el('div', 'ui-trow', tb);
        kit.el('span', 'ui-tcell ui-num', r, a);
        kit.el('span', 'ui-tcell ui-tcell-wide ui-center', r, t(k));
        kit.el('span', 'ui-tcell ui-num', r, b);
        trs.push(r);
      }
      if (fxm && summary) {
        const head = (panel.parentElement && panel.parentElement.querySelector('.ui-head')) || panel.querySelector('.ui-head');
        fx = fxm.resultBeats(ui.ctx, { head, host: kit.root, plate: sc, sealText: t(resultKey(summary, humanTeam), { team: '' }).trim(), score: num, final: s.score, mvp: panel.querySelector('.ui-mvp'), rows: arc.concat(trs), win: humanTeam === null || summary.winner < 0 ? null : !lost });
      }
    },
    // 한 판 더 (F-38 5): 박자가 도는 동안의 첫 누름은 끝까지 건너뛰기, 그다음 누름이 고른다(≤ 2번). 다시 하기는 입장 없이 킥오프로 (flow.js 의 afterMatch)
    rows: actions.map((a) => ({ kind: 'button', label: a.label, value: a.value, main: !!a.main, sfx: a.sfx, onActivate: () => {
      if (fx && fx.running()) { fx.finish(); return undefined; }
      return a.value;
    } })),
  });
}
