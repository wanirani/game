// src/ui/screens/halftime.js — 하프타임 판 (GDD 2.3 · BALANCE.match.halftime). 담당 ui.
//# allFunctionsCalledOnLoad
// 경기의 phase 가 'halftime' 인 동안 HUD 위에 뜨는 판: 점수 · 두 팀의 전반 기록 · 넘기기 안내.
// 판은 읽기만 한다 — 넘기기는 시뮬레이션이 사람의 버튼(skipAfter 틱 뒤)으로 한다. 누를 수 있는 칸이 없다.
// mountHalftime 은 ui 의 MatchHud 가, default(ui.show('halftime')) 는 uilab 이 쓴다.

import { t } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { el, anim } from '../stagekit.js';
import { statRows, scoreLine, statTable } from './result.js';
import '../text_front.js';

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

/** 판 하나: 낱말 · 점수 · 두 팀의 전반 기록 · 안내 */
function build(ui, root, s, cfg) {
  el('div', 'k2-half-shade', root);
  const word = el('h1', 'k2-cut k2-half-title', root, t('half.title'));
  const sc = scoreLine(ui, root, s, cfg), tb = statTable(root, statRows(s));
  root.style.setProperty('--c0', sc.faces[0].pair[0]); root.style.setProperty('--c1', sc.faces[1].pair[0]);
  const hint = el('p', 'k2-half-hint', root, t('half.wait'));
  const lay = () => sc.lay();
  lay();
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (root.isConnected) lay(); });
  // 휘슬에 맞춰: 낱말이 꽂히고 기록 줄이 14 ms 간격으로 들어온다
  const enter = () => {
    anim(word, [{ scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 170 });
    anim(sc.el, [{ translate: '-60px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 170, delay: 60 });
    tb.rows.forEach((r, i) => {
      anim(r.el, [{ translate: '-60px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 170, delay: 100 + i * 14 });
      for (const m of r.meters) anim(m, [{ transform: 'scaleX(0)' }, {}], { duration: 300, delay: 130 + i * 14 });
    });
  };
  return { sc, tb, hint, lay, enter };
}

/**
 * 경기 위에 판을 붙인다 → { update(match), remove() }. 붙일 때는 보이지 않는다: 문장과 글자의 자리를 재는 일은 로딩 막 뒤에서 끝내고, 첫 update 가 숫자만 넣고 보여 준다 —
 * 전반의 휘슬에 판을 처음부터 지으면 그 그림이 밀린다.
 */
export function mountHalftime(ui, host, match) {
  const root = el('div', 'k2-vars k2-half', host);
  root.style.visibility = 'hidden';
  root.setAttribute('aria-hidden', 'true');
  const F = ui.ctx.cueHud, plain = !!F && F.plainTeam(match, 0) && F.plainTeam(match, 1);
  const v = build(ui, root, halfSummary(match, plain), match.cfg);
  const skipAfter = BALANCE.match.halftime.skipAfter;
  let last = '', on = false;
  window.addEventListener('resize', v.lay);
  // 판이 떠 있는 동안 HUD 와 터치 패드는 보이지 않게만 한다: 단추도 빈 자리도 그대로 눌려 후반으로 넘어간다
  const pad = ui.ctx.dom && ui.ctx.dom.touch, hide = [host, pad].filter(Boolean);
  const show = () => {
    on = true;
    root.dataset.screen = 'halftime';
    root.style.visibility = '';
    root.removeAttribute('aria-hidden');
    hide.forEach((n) => n.classList.add('k2-half-on'));
    const stop = host.querySelector('.hud-pausebtn');
    if (stop) stop.classList.add('k2-half-keep');
    v.enter();
  };
  const hint = () => (ui.ctx.input && ui.ctx.input.lastDevice === 'touch' ? 'half.hint.touch' : 'half.hint');
  return {
    update(m) {
      const humans = (m.cfg.humans || []).length > 0, can = humans && m.phaseTick >= skipAfter;
      const key = `${m.score[0]}:${m.score[1]}|${can}`;
      if (key === last) return;
      last = key;
      if (!on) show();
      const s = halfSummary(m, plain);
      s.score.forEach((n, i) => { v.sc.nums[i].textContent = String(n); });
      v.tb.set(statRows(s));
      v.hint.textContent = t(can ? hint() : 'half.wait');
      v.hint.classList.toggle('k2-half-go', can);
    },
    remove() { window.removeEventListener('resize', v.lay); hide.forEach((n) => n.classList.remove('k2-half-on')); root.remove(); },
  };
}

/** ui.show('halftime', { match | summary }) — uilab · 스크린샷용 덮개 (닫히지 않는다) */
export default function halftime(ui, params = {}) {
  let s = params.match ? halfSummary(params.match) : params.summary;
  if (!s) {
    const [a, b] = ui.ctx.data.listTeams();
    s = { home: { id: a.id, name: a.name }, away: { id: b.id, name: b.name }, colors: [a.colors.primary, b.colors.primary], score: [0, 0], teams: [{}, {}] };
  }
  return ui.screen({
    k2: 'dense', name: 'halftime', cls: 'k2-half', overlay: true, back: null,
    build: (root) => {
      const v = build(ui, root, s, params.match && params.match.cfg);
      v.enter();
      v.hint.textContent = t('half.hint');
      v.hint.classList.add('k2-half-go');
    },
  });
}
