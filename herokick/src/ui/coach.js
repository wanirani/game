// src/ui/coach.js — 코치의 한마디: 진 까닭 하나를 고른다 (POLISH_SPEC 7.2). 담당 ui (모드 묶음). 글은 text_coach.js.
//# allFunctionsCalledOnLoad
// sim 을 들여오지 않는 순수 함수다. 화면이 없다: 부르는 화면이 제 자리에 글과 단추를 넣는다. 타이틀에서 받지 않는다.
//
//   whyOf(summary, team, plain)                    → { key 'coach.…', vars, drill 연습할 과제의 id | '' } | null
//       summary = sim.summarize(match) 의 모양 (하프타임은 screens/halftime.js 의 halfSummary), team = 내 팀 0 | 1,
//       plain = 필살기를 배운 선수가 없는 팀인가 (cuelook_hud.js 의 plainTeam, halfSummary 의 plain 과 같은 말). 참이면 필살기 과제(special · clash)를 권하지 않는다: drill 이 ''
//   coachLine(summary, team, plain, { last, ace, half, mem, stole })  → { text, drill, key } | null. stole = 이 경기에서 뺏기의 미션을 해냈다: 뺏기가 적었다고 하지 않는다. last = 바로 전에 보인 까닭의 key (같은 말을 잇달아 하지 않는다), ace = 상대 에이스의 이름
//       저장하지 않는다: 돌려준 key 를 적어 두고 다음에 last 로 주는 것은 부르는 쪽의 일이다 (빠른 대전은 last.why, 도전 모드는 그 시즌 동안의 기억)
//       mem = SAID 를 주면 이 실행에서 한 말을 피한다: 하프타임에 보인 까닭은 그 경기의 끝에서 되풀이하지 않고, 같은 까닭이 다시 오면 둘째 글을 쓴다
//       half = true 면 하프타임의 글('전반에 …' 이 따로 있는 까닭은 HALVES)이다. 이긴 경기(summary.winner === team)에는 null. 비긴 경기를 넣을지는 부르는 쪽이 정한다

import { t } from './text.js';
import './text_coach.js';

// 문턱은 사람 대신이 진 경기 수백 판에서 골랐다 (tools/simtest/front_proof.mjs 의 pool): 진 경기의 절반쯤에서 할 일이 있는 까닭이 나오고, 한 까닭이 절반을 넘지 않는다
const FEW = 2;             // 슛이 이만큼 이하면 '차지 못했다'
const FEWER = 5;           // 이만큼 이하이고 상대의 절반 이하여도 같다 (긴 경기)
const MANY = 4;            // 슛이 이만큼 이상이면 '차기는 했는데' 를 따진다
const WIDE = 0.6;          // 유효 슛의 몫이 이보다 적다
const SP = 2;              // 필살기에 '많이' 내줬다: 둘 이상이고 내준 골의 셋 가운데 둘 이상
const SP_SHARE = 2 / 3;
const LESS = 0.9;          // 뺏기 · 패스가 상대의 이만큼보다 적다
const STOLE = 3;           // 내가 이만큼 뺏었으면 내 몫은 했는지 본다 (도전 모드의 셈 summary.mis 에만 있다)
const DONE = 0.7;          // 이어진 패스의 몫이 이보다 적다
const CLEAR = 1.25;        // 뺏기를 칭찬하려면 상대보다 이만큼 많아야 한다
const SAVES = 3;           // 선방을 칭찬하는 수
const NEAR = 2;            // 같은 까닭으로 골대에 맞거나 살짝 빗나간 슛이 이만큼이면 그 까닭을 말한다 (도전 모드의 셈 summary.mis 에만 있다: career/counter.js 의 near.*)
const NEARS = ['press', 'tap', 'late', 'far', 'over'];
const FAR = 3;             // 이만큼 벌어진 경기는 아까운 경기가 아니다
const HELD = 0.35;         // 공을 가진 시간의 몫이 이보다 적으면 경기를 끌고 간 것은 상대다 (고른 까닭으로 이미 슛을 말하지 않았을 때)

const n = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

/** 맞는 까닭을 차례대로 모두. 맨 뒤에는 언제나 하나가 있어 빈 목록이 없다: 크게 졌으면 그 점수 차, 밀렸으면 밀렸다는 말이고, 잘한 것과 '아까운 경기' 는 그 밖의 경기에만 말한다 */
function reasons(s, team, plain, stole = false) {
  const all = s.teams || [], a = all[team] || {}, b = all[1 - team] || {}, out = [];
  const add = (key, drill = '', vars = {}) => out.push({ key, vars, drill });
  const m = s.mis || {}, near = NEARS.reduce((q, k) => (n(m['near.' + k]) > n(m['near.' + q]) ? k : q), NEARS[0]);
  const behind = s.score ? s.score[1 - team] - s.score[team] : 0, shots = n(a.shots), lost = (s.goals || []).filter((g) => g && g.team === 1 - team), sp = lost.filter((g) => g.kind === 'special').length;
  if (n(m['o.g.last']) && behind <= 1) add(n(m['o.g.last.h1']) >= m['o.g.last'] ? 'coach.last.h1' : 'coach.last', 'guard');      // 시계가 0 이 된 뒤의 골이 승패를 갈랐다
  if (!shots) add('coach.few.none', 'shot'); else if (shots <= FEW || (shots <= FEWER && shots * 2 <= n(b.shots))) add('coach.few', 'shot', { n: shots });
  if (n(m['near.' + near]) >= NEAR) add('coach.near.' + near, 'shot'); else if (shots >= MANY && n(a.onTarget) < shots * WIDE) add('coach.wide', 'shot');
  if (sp >= SP && sp >= lost.length * SP_SHARE) add('coach.special', plain ? '' : 'clash');
  if (n(m['o.g.re'])) add('coach.rebound', 'guard');
  if (n(a.steals) < n(b.steals) * LESS && !stole && !(n(m.st) >= STOLE && n(m.st) * 5 > n(b.steals))) add('coach.steal', 'guard');      // 나는 상대의 한 사람 몫보다 많이 뺏었다: 뺏으라는 말이 틀린 말이 된다
  if (n(a.passesDone) < n(b.passesDone) * LESS || n(a.passesDone) < n(a.passes) * DONE) add('coach.pass', 'pass');
  if (s.mis && s.mis['o.star.g'] > 0) add('coach.ace');
  const under = a.possession < HELD || n(b.shots) >= 3 * Math.max(1, shots);
  if (behind >= FAR || under) {
    if (behind >= FAR) add('coach.lost.far', 'guard', { n: behind });
    if (under) add('coach.lost.under', 'pass');
    add('coach.lost.more');
    return out;
  }
  if (n(m.line)) add('coach.good.line'); else if (n(m['sv.lone'])) add('coach.good.lone');
  if (n(a.steals) > n(b.steals) * CLEAR) add('coach.good.steal', '', { n: a.steals });
  if (n(a.passesDone) > n(b.passesDone)) add('coach.good.pass', '', { n: a.passesDone });
  if (n(a.saves) >= SAVES) add('coach.good.save', '', { n: a.saves });
  add('coach.good.none');
  return out;
}

export function whyOf(summary, team, plain) {
  return summary && (team === 0 || team === 1) ? reasons(summary, team, !!plain)[0] : null;
}

/** 'coach.few.none' 과 'coach.few' 는 글만 다른 같은 까닭이다. 'coach.last' 와 그 전반의 글도 그렇다 */
const same = (a, b) => { const k = (x) => (/^coach\.few/.test(x) ? 'coach.few' : x === 'coach.last.h1' ? 'coach.last' : x); return k(a) === k(b); };

/** 이 실행에서 한 말의 기억 (저장하지 않는다): half = 이번 경기의 하프타임에 보인 까닭 · last = 마지막으로 보인 까닭 · n = 까닭마다 보인 횟수(글을 번갈아 고른다) */
const HALVES = ['coach.few', 'coach.lost.far', 'coach.lost.under', 'coach.lost.more'];      // 하프타임의 글이 따로 있는 까닭
export const SAID = { half: '', last: '', n: Object.create(null) };

export function coachLine(summary, team, plain, { last = '', ace = '', half = false, mem = null, stole = false } = {}) {
  if (mem && half) mem.half = '';
  if (!summary || (team !== 0 && team !== 1) || summary.winner === team) return null;
  const list = reasons(summary, team, !!plain, stole).filter((r) => (r.key !== 'coach.ace' || ace) && !(half && r.key === 'coach.good.none'));      // 이름을 모르면 이름을 부르는 글을 쓰지 않는다 · 전반이 끝났을 뿐인데 끝난 경기처럼 말하지 않는다
  const now = mem && !half ? mem.half : '', was = mem ? mem.last : '';
  const r = list.find((x) => !same(x.key, last) && !same(x.key, now) && !same(x.key, was)) || list.find((x) => !same(x.key, now)) || list[0];
  if (!r) return null;
  let key = half && HALVES.includes(r.key) ? r.key + '.half' : r.key;
  if (mem) {
    const k = mem.n[r.key] = (mem.n[r.key] || 0) + 1;
    mem.last = r.key;
    if (half) mem.half = r.key; else mem.half = '';
    if (k % 2 === 0) key += '.b';                        // 같은 까닭을 다시 말할 때는 다른 글로
  }
  return { text: t(key, r.key === 'coach.ace' ? { name: ace } : r.vars), drill: r.drill, key: r.key };
}
