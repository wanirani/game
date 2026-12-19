// src/ui/screens/result.js — 결과 화면 (ARCHITECTURE 1.10 · 8.7절의 Summary). 담당 ui.
// 점수 · 골든골 / 판정 · 최우수 선수 · 두 팀의 기록. 아래 단추는 모드마다(params.actions):
// 빠른 대전 · 관전 → 'again' | 'menu', 컵 → 'bracket'. params = { summary, intent, actions, note }

import { t, clean } from '../text.js';

/** 결과 화면의 머리글 열쇠: 사람 팀의 눈으로 (사람이 없으면 '경기 종료') */
export function resultKey(summary, humanTeam) {
  if (!summary) return 'result.end';
  if (summary.winner === -1) return 'result.draw';
  if (humanTeam === 0 || humanTeam === 1) return summary.winner === humanTeam ? 'result.win' : 'result.lose';
  return 'result.end';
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
  ].map(([k, a, b]) => [k, String(a ?? 0), String(b ?? 0)]);
}

function teamColor(ui, s, intent, i) {
  const cfg = intent && intent.config;
  const side = cfg ? (i === 0 ? cfg.home : cfg.away) : (i === 0 ? s.home : s.away).id;
  try { return ui.ctx.data.resolveTeam(side).colors.primary; } catch { return i === 0 ? '#E5283C' : '#1C3F94'; }
}

export default function result(ui, params = {}) {
  const { summary, intent } = params;
  const humans = intent && intent.config && intent.config.humans;
  const humanTeam = humans && humans.length === 1 ? humans[0].team : null;
  const s = summary || { home: { name: '' }, away: { name: '' }, score: [0, 0], teams: [{}, {}], players: [] };
  const actions = params.actions || [
    { value: 'again', label: t('result.again'), main: true, sfx: 'ui_start' },
    { value: 'menu', label: t('result.menu'), sfx: 'ui_back' },
  ];
  return ui.screen({
    name: 'result',
    cls: 'ui-result',
    step: params.note || null,
    title: t(resultKey(summary, humanTeam)),
    back: params.back !== undefined ? params.back : 'menu',
    build: (panel, kit) => {
      const sc = kit.el('div', 'ui-scoreline', panel);
      for (let i = 0; i < 2; i++) {
        const side = (i === 0 ? s.home : s.away) || {};
        const name = kit.el('span', 'ui-sc-name', null, clean(side.name || side.short || ''));
        name.style.borderBottomColor = teamColor(ui, s, intent, i);
        if (i === 0) { sc.appendChild(name); kit.el('span', 'ui-sc-num', sc, `${s.score[0]} : ${s.score[1]}`); } else sc.appendChild(name);
      }
      if (s.judged) kit.el('div', 'ui-note', panel, t('result.judged'));
      else if (s.golden) kit.el('div', 'ui-note', panel, t('result.golden'));
      const mvp = (s.players || []).find((p) => p.id === s.mvp);
      if (mvp) {
        const row = kit.el('div', 'ui-mvp', panel);
        row.appendChild(ui.portrait(mvp.heroId, 64));
        let name = mvp.heroId;
        try { name = ui.ctx.data.getHero(mvp.heroId).name; } catch { name = mvp.heroId; }
        const col = kit.el('div', 'ui-mvp-text', row);
        kit.el('div', 'ui-mvp-label', col, t('result.mvp'));
        kit.el('div', 'ui-mvp-name', col, clean(name));
      }
      const tb = kit.el('div', 'ui-table ui-stats', panel);
      for (const [k, a, b] of statRows(s)) {
        const r = kit.el('div', 'ui-trow', tb);
        kit.el('span', 'ui-tcell ui-num', r, a);
        kit.el('span', 'ui-tcell ui-tcell-wide ui-center', r, t(k));
        kit.el('span', 'ui-tcell ui-num', r, b);
      }
    },
    rows: actions.map((a) => ({ kind: 'button', label: a.label, value: a.value, main: !!a.main, sfx: a.sfx })),
  });
}
