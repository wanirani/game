// src/ui/screens/halftime.js — 하프타임 판 (GDD 2.3 · BALANCE.match.halftime). 담당 ui.
// 경기의 phase 가 'halftime' 인 동안 HUD 위에 뜨는 판: 점수 · 두 팀의 전반 기록 · 넘기기 안내.
// 판은 읽기만 한다 — 넘기기는 시뮬레이션이 사람의 버튼(skipAfter 틱 뒤)으로 한다. 누를 수 있는 칸이 없다.
// mountHalftime 은 ui 의 MatchHud 가, default(ui.show('halftime')) 는 uilab 이 쓴다.

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { el } from '../hud.js';
import { statRows } from './result.js';

/** match → 결과 화면과 같은 모양의 요약 조각 { home, away, score, teams[{…stats, possession}] } */
export function halfSummary(match, plain = false) {
  const st = (i) => (match.teams[i] && match.teams[i].stats) || {};
  const pt = (st(0).possessionTicks || 0) + (st(1).possessionTicks || 0);
  const team = (i) => ({ ...st(i), possession: pt > 0 ? (st(i).possessionTicks || 0) / pt : 0.5 });
  return {
    home: { name: match.teams[0].name }, away: { name: match.teams[1].name },
    colors: [match.teams[0].colors && match.teams[0].colors.primary, match.teams[1].colors && match.teams[1].colors.primary],
    score: match.score.slice(), teams: [team(0), team(1)], plain,
  };
}

function build(root, s) {
  const panel = el('div', 'ui-half-panel', root);
  el('div', 'ui-half-title', panel, t('half.title'));
  const sc = el('div', 'ui-scoreline', panel);
  const a = el('span', 'ui-sc-name', sc, clean(s.home.name));
  const num = el('span', 'ui-sc-num', sc, `${s.score[0]} : ${s.score[1]}`);
  const b = el('span', 'ui-sc-name', sc, clean(s.away.name));
  if (s.colors) { a.style.borderBottomColor = s.colors[0] || ''; b.style.borderBottomColor = s.colors[1] || ''; }
  const tb = el('div', 'ui-table ui-stats', panel);
  const cells = [];
  for (const [k, x, y] of statRows(s)) {
    const r = el('div', 'ui-trow', tb);
    const cx = el('span', 'ui-tcell ui-num', r, x);
    el('span', 'ui-tcell ui-tcell-wide ui-center', r, t(k));
    const cy = el('span', 'ui-tcell ui-num', r, y);
    cells.push([cx, cy]);
  }
  const hint = el('div', 'ui-half-hint', panel, t('half.wait'));
  return { num, cells, hint };
}

/** 경기 위에 판을 붙인다 → { update(match), remove() } */
export function mountHalftime(ui, host, match) {
  const root = el('div', 'ui-halftime', host);
  root.dataset.screen = 'halftime';
  const F = ui.ctx.cueHud, plain = !!F && F.plainTeam(match, 0) && F.plainTeam(match, 1);
  const v = build(root, halfSummary(match, plain));
  const skipAfter = BALANCE.match.halftime.skipAfter;
  let last = '';
  return {
    update(m) {
      const s = halfSummary(m, plain);
      const humans = (m.cfg.humans || []).length > 0;
      const key = `${s.score[0]}:${s.score[1]}|${humans && m.phaseTick >= skipAfter}`;
      if (key === last) return;
      last = key;
      v.num.textContent = `${s.score[0]} : ${s.score[1]}`;
      statRows(s).forEach(([, x, y], i) => { v.cells[i][0].textContent = x; v.cells[i][1].textContent = y; });
      v.hint.textContent = t(humans && m.phaseTick >= skipAfter ? 'half.hint' : 'half.wait');
    },
    remove() { root.remove(); },
  };
}

/** ui.show('halftime', { match | summary }) — uilab · 스크린샷용 덮개 (닫히지 않는다) */
export default function halftime(ui, params = {}) {
  let s = params.match ? halfSummary(params.match) : params.summary;
  if (!s) {
    const teams = ui.ctx.data.listTeams();
    s = { home: { name: teams[0].name }, away: { name: teams[1].name }, colors: [teams[0].colors.primary, teams[1].colors.primary], score: [0, 0], teams: [{}, {}] };
  }
  return ui.screen({
    name: 'halftime',
    cls: 'ui-halfscreen',
    overlay: true,
    back: null,
    build: (panel, kit) => {
      kit.root.removeChild(panel);
      const v = build(el('div', 'ui-halftime', kit.root), s);
      v.hint.textContent = t('half.hint');
    },
  });
}
