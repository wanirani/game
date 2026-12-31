// src/ui/screens/result.js — 결과 화면 (ARCHITECTURE 1.10 · 8.7절의 Summary). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽: 큰 낱말(승리! · 패배 · 무승부 · 이긴 팀) · 점수 · 두 팀의 기록 · 이 경기의 네 기록. 오른쪽: 비스듬한 칸에 선 최우수 선수 (진 경기면 상대 선수). 아래 단추는 모드마다(params.actions):
// 빠른 대전 → 'again' | 'next' | 'easier' | 'harder' | 'menu', 관전 → 'again' | 'menu', 컵 → 'bracket'. params = { summary, intent, actions, note, coach, plainly }
// coach = 진 까닭 한 줄 { text, drill, key } (../coach.js · 고르는 것은 flow.js 의 coachOf). 큰 낱말 옆에 서고, 연습할 것이 있으면 작은 단추 '30초 해 보기'('try')가 붙는다.
// plainly = 이미 본 결과를 다시 연다(30초 해 보기에서 돌아왔다): 박자와 아케이드 기록 없이 바로 다 보인다

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { el, px, anim, twoLines, nameLines, calmMode, fetchPic } from '../stagekit.js';
import { src } from '../menupics.js';
import { facesOf, markOf, plainId, fitText } from '../clash.js';
import { sidesOf } from '../sides.js';
import { nameParts } from './teamselect.js';
import '../text_front.js';
import { again } from '../../core/retry.js';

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

// ── 점수와 기록의 표 (하프타임도 같은 것을 쓴다) ──

/** 요약의 두 팀 → 경기 설정의 팀 (나라 id | 드림팀 · 구단 객체) */
function teamsOf(ui, s, cfg) {
  return [0, 1].map((i) => {
    const side = (i ? s.away : s.home) || {}, v = plainId(cfg ? (i ? cfg.away : cfg.home) : side.id);
    if (v && typeof v === 'object' && v.colors) return v;
    try { ui.ctx.data.resolveTeam(v); return v; } catch { return { id: null, name: side.name || '', colors: (s.colors && s.colors[i] && { primary: s.colors[i] }) || null }; }
  });
}

/** 문장 · 점수 · 문장 한 줄 → { el, nums: [홈, 원정], faces, lay() } */
export function scoreLine(ui, parent, s, cfg) {
  const two = teamsOf(ui, s, cfg), faces = facesOf(ui.ctx.data, two), box = el('div', 'k2-score', parent), nums = [], names = [];
  if (Math.max(...s.score) > 9) box.classList.add('k2-score-wide');
  two.forEach((v, i) => {
    const d = el('div', 'k2-score-team', box);
    markOf(ui, el('span', 'k2-score-mark', d), v, faces[i]);
    names.push(el('b', null, d, nameParts(sideName(s, i))[0]));
    nums.push(el('b', 'k2-num k2-score-num', null, String(s.score[i])));
    if (!i) { box.append(nums[0]); el('i', 'k2-num', box, ':'); }
  });
  box.insertBefore(nums[1], box.lastChild);
  return { el: box, nums, faces, lay: () => names.forEach((n) => fitText(n, n.parentNode.clientWidth + 14)) };
}

const share = (a, b) => { const x = parseFloat(a) || 0, y = parseFloat(b) || 0; return x + y > 0 ? x / (x + y) : 0; };

/** 두 팀의 기록: 가운데 이름, 양쪽으로 자라는 막대, 바깥에 숫자. 뒤진 숫자는 흐리다 → { el, rows: [{ el, meters }], set(rows) } */
export function statTable(parent, rows) {
  const box = el('div', 'k2-stats', parent);
  const out = rows.map(([k]) => {
    const r = el('div', 'k2-stats-row', box), a = el('b', 'k2-num', r), l = el('div', 'k2-meter k2-meter-r', r), lf = el('i', null, l);
    el('span', null, r, t(k));
    const m = el('div', 'k2-meter', r), rf = el('i', null, m), b = el('b', 'k2-num', r);
    return { el: r, meters: [lf, rf], a, b };
  });
  const set = (list) => list.forEach(([, x, y], i) => {
    const r = out[i], p = share(x, y), q = share(y, x);
    r.a.textContent = x; r.b.textContent = y;
    r.a.classList.toggle('k2-stats-long', x.length > 3); r.b.classList.toggle('k2-stats-long', y.length > 3);
    r.a.classList.toggle('k2-stats-low', p < q); r.b.classList.toggle('k2-stats-low', q < p);
    r.meters[0].style.transform = `scaleX(${p.toFixed(3)})`; r.meters[1].style.transform = `scaleX(${q.toFixed(3)})`;
  });
  set(rows);
  return { el: box, rows: out, set };
}

/** 최우수 선수가 한 일. 많아야 둘: 골 · 도움이 먼저 */
function deeds(p) {
  const r = p.rec || {}, n = (v) => v | 0;
  return [['result.goals', n(r.goals)], ['result.assists', n(r.assists)], ['result.saves', n(r.saves)], ['result.steals', n(r.steals)], ['result.hits', n(r.knockdowns)]]
    .filter(([, v]) => v > 0).slice(0, 2).map(([k, v]) => t(k, { n: v })).join(', ');
}

const HARDER_BY = 3;                    // 쉬움에서 이만큼 차이로 이기면 한 칸 어렵게를 권한다

/**
 * 빠른 대전 · 관전의 단추 (POLISH_SPEC 7.1 · 7.3). main = 하얀 판(초점), small = 점수 옆의 작은 줄, 나머지는 아래의 곁 단추.
 * 이긴 뒤에는 '다음 상대', 진 뒤에는 '한 판 더!' 가 하얀 판이다. 다음 상대와 난이도 한 칸은 사람 혼자 한 경기에만, 난이도 한 칸은 상대가 나라 팀일 때만
 */
export function quickActions(summary, cfg) {
  const h = (cfg && cfg.humans) || [], me = h.length === 1 ? h[0].team : -1, side = summary ? summary.winner : -1;
  const won = me >= 0 && side === me, lost = me >= 0 && side === 1 - me;
  const again = { value: 'again', label: t(lost ? 'result.again.lose' : 'result.again'), sfx: 'ui_start' }, menu = { value: 'menu', label: t('result.menu'), sfx: 'ui_back' };
  if (me < 0) return [{ ...again, main: true }, menu];
  const next = { value: 'next', label: t('result.next'), sfx: 'ui_start' }, out = won ? [{ ...next, main: true }, again, menu] : [{ ...again, main: true }, next, menu];
  const foe = me ? cfg.home : cfg.away, level = Object.keys(BALANCE.ai.difficulty).indexOf(cfg.difficulty);
  if (typeof foe !== 'string') return out;
  if (lost && level > 0) out.push({ value: 'easier', label: t('result.easier'), sfx: 'ui_start', small: true });
  if (won && level === 0 && summary.score[me] - summary.score[1 - me] >= HARDER_BY) out.push({ value: 'harder', label: t('result.harder'), sfx: 'ui_start', small: true });
  return out;
}

export default async function result(ui, params = {}) {
  const { summary, intent } = params, { ctx } = ui, cfg = (intent && intent.config) || null;
  const humans = cfg && cfg.humans;
  const humanTeam = humans && humans.length === 1 ? humans[0].team : null;
  const nameOf = (p) => { try { return p.def ? p.def.name + (p.def.no ? ' ' + p.def.no : '') : ctx.data.getHero(p.heroId).name; } catch { return p.heroId; } };
  // 박자 · 아케이드 기록 (FEEL F-38, ui/resultfx.js). 못 받으면 조용히 다 보인다
  let fxm = null, fx = null, arcade = [];
  try { fxm = await again(() => import('../resultfx.js')); arcade = summary && !params.plainly ? fxm.arcadeRows(ctx) : []; } catch { fxm = null; }
  const lost = !!summary && (humanTeam === 0 || humanTeam === 1) && summary.winner >= 0 && summary.winner !== humanTeam;
  const s = summary || { home: { name: '' }, away: { name: '' }, score: [0, 0], teams: [{}, {}], players: [] };
  const actions = params.actions || quickActions(summary, cfg), coach = params.coach || null;
  const main = actions.find((a) => a.main) || actions[0], rest = actions.filter((a) => a !== main && !a.small);
  const small = [...(coach && coach.drill ? [{ value: 'try', label: t('coach.try'), sfx: 'ui_start' }] : []), ...actions.filter((a) => a.small)];
  // 한 판 더 (F-38 5): 박자가 도는 동안의 첫 누름은 끝까지 건너뛰기, 그다음 누름이 고른다(≤ 2번). 다시 하기는 입장 없이 킥오프로 (flow.js 의 afterMatch)
  const press = (a) => () => { if (fx && fx.running()) { fx.finish(); return undefined; } return a.value; };
  let start = () => {};

  return ui.screen({
    k2: 'picture', name: 'result', cls: 'k2-result', back: params.back !== undefined ? params.back : 'menu', focusKey: main.value,
    shown: () => start(),
    build: (root, kit) => {
      kit.bg('night', 'deep');
      const seat = kit.hero(() => (kit.phone ? 484 : 516), { size: 1.24, eye: 0.3, nudge: 10 });
      seat.el.classList.add('k2-result-hero');

      const top = el('div', 'k2-result-top', root);
      const word = el('h1', 'k2-cut', top, t(resultKey(summary, humanTeam), { team: summary && summary.winner >= 0 ? nameParts(sideName(s, summary.winner))[0] : '' }));
      const nk = noteKey(summary, humanTeam), notes = [params.note, nk && t(nk)].filter(Boolean);
      const note = el('div', 'k2-result-note', top);
      for (const x of notes) el('span', null, note, x);
      // 코치의 한마디: 두 문장이 한 줄씩 (까닭 · 할 일)
      const said = coach ? el('p', 'k2-result-coach', note) : null;
      if (said) for (const x of coach.text.split(/(?<=\.) /)) el('span', null, said, x);
      const sc = scoreLine(ui, root, s, cfg);
      root.style.setProperty('--c0', sc.faces[0].pair[0]); root.style.setProperty('--c1', sc.faces[1].pair[0]);
      const tb = statTable(root, statRows(s));

      // 최우수 선수. 없으면 이긴 팀(비기면 내 팀)의 주장이 이름 없이 선다
      const mvp = (s.players || []).find((p) => p.id === s.mvp);
      const side = mvp ? mvp.team : s.winner === 0 || s.winner === 1 ? s.winner : humanTeam || 0, face = sc.faces[side];
      const sides = cfg ? sidesOf(ctx.data, cfg) : null, d = mvp && mvp.def;
      const lead = mvp ? (d ? null : mvp.heroId) : sides && typeof sides[side].captain === 'string' ? sides[side].captain : null;
      const night = src(ctx, face.night), paint = seat.slab.querySelector('.k2-paint');
      seat.set(lead, null, true);
      kit.waitFor(fetchPic(ctx, face.night));
      kit.tint(face.pair[0]);
      paint.style.backgroundImage = (face.wash ? `linear-gradient(${face.wash}, ${face.wash}), ` : '') + (night ? `url("${night}")` : 'none');
      paint.classList.toggle('k2-clash-washed', !!face.wash);
      const nodes = [seat.el];
      if (mvp && !d && twoLines(clean(nameOf(mvp))).length > 1) seat.el.classList.add('k2-result-tall');
      if (d) {      // 얼굴 그림이 없는 선수(도전 모드): 그 구단의 등판
        const c = (sides && sides[side].colors) || {};
        const shirt = kit.shirt(root, { kit: { colors: [c.primary || face.pair[0], c.secondary || '#ffffff'], pattern: 0 }, name: clean(d.name), no: d.no ?? '', w: kit.phone ? 216 : 300 });
        shirt.el.classList.add('k2-result-shirt');
        nodes.push(shirt.el);
      }
      if (mvp) {
        const name = nameOf(mvp), who = el('div', 'k2-result-mvp', root), b = el('b', 'k2-cut', null);
        el('span', null, who, t('result.mvp'));
        who.append(b);
        if (d) el('i', null, b, clean(name)); else nameLines(b, 'i', null, clean(name));
        const what = deeds(mvp);
        if (what) el('p', null, who, what);
        nodes.push(who);
      }
      const tail = fxm ? fxm.buildArcade(root, arcade) : [];
      if (said) tail.unshift(said);

      kit.act(main.label, { key: main.value, press: press(main), sfx: main.sfx });
      if (rest.length) kit.subs(rest.map((a) => ({ label: a.label, key: a.value, press: press(a), sfx: a.sfx, ...(a.sfx === 'ui_back' ? { how: 'back' } : null) })));
      if (small.length) {
        const n = el('div', 'k2-result-small', root), g = kit.group(n, { axis: 'y' });
        for (const a of small) kit.item(el('button', 'k2-sub', n, a.label), { group: g, key: a.value, press: press(a), sfx: a.sfx });
        tail.push(n);
      }
      const fit = () => { word.style.fontSize = ''; const max = (kit.phone ? 590 : 650) * kit.U - note.offsetWidth - (notes.length || said ? 18 * kit.U : 0); fitText(word, max, 26); sc.lay(); };
      kit.onLay(fit);
      if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (kit.live) fit(); });

      if (fxm && summary && !params.plainly) {
        start = () => {
          fx = fxm.resultBeats(ctx, {
            kit, word: top, nums: sc.nums, final: s.score, rows: tb.rows, tail, win: humanTeam === null || summary.winner < 0 ? null : !lost,
            seat: { nodes, enter: () => { anim(seat.img, [{ translate: px(130 * kit.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 230 }); for (const n of nodes.slice(1)) anim(n, [{ translate: px(90 * kit.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 230, delay: 50 }); if (!calmMode(ctx)) anim(seat.slab.querySelector('.k2-flash'), [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' }); } },
          });
        };
        // 칼날이 열리는 동안 먼저 보이지 않게: 박자가 시작될 때까지 숨겨 둔다
        for (const n of [top, ...nodes, ...tb.rows.map((r) => r.el), ...tail]) n.classList.add('rf-wait');
      }
    },
  });
}
