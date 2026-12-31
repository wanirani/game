// src/sim/drama.js — 골문 앞과 막판의 규칙이 함께 쓰는 도우미 (POLISH_SPEC 2장 · 9.3. 숫자는 BALANCE.drama = data/balance_drama.js). 담당 sim (골문 묶음).
//# allFunctionsCalledOnLoad
//
//   dramaOf(match, key)              이 경기에서 켜진 규칙 한 토막, 꺼져 있으면 null. 경기를 바꾸는 규칙은 여기로만 묻고, null 이면 난수를 하나도 더 뽑지 않는다
//   watchDrama(match)                매 틱의 끝(step.js 의 watchShot 바로 뒤)에 이번 틱의 사건을 읽어 이야기 칸을 적는다: core.alive · core.story · 사건 lineClear.
//                                    스위치를 보지 않고 늘 돌며 공 · 선수 · 난수를 건드리지 않는다. 골라인의 멈춤(thud)과 느림(lineSlow)만 스위치를 본다
//   reboundOf(match, team)           → '' | 'spill' | 'post' | 'block'   지금 그 팀이 차면 튀어나온 공을 다시 찬 것인가 (shoot.finishShot 이 shot.rebound 에 적는다)
//   goalStory(match, goal)           → { rebound } | {}   rules.scoreGoal 이 goal 사건에 펼쳐 넣는다. goal = { team, scorer, own, special }
//   loneOnGoal(match, gk, carrier)   → bool   1대1 셈 (2.7). keeper.js 의 smother 가 공을 골키퍼에게 넘기기 전에 부른다
//   savedAgain(match, gk)            → bool   연속 선방 (2.7): 같은 골키퍼가 쳐내거나 막거나 골대가 막아 준 뒤 hero.twice 틱 안인가
//   standing(p)                      → bool   서 있는가 (경기장 밖 · 넘어짐 · 일어남 · 날아감이 아닌가)
//
// core.story = 마지막 흘림 · 골대 · 막힘 { how 'spill'|'post'|'block'|'', team 다시 찰 수 있는 팀 | −1, tick 그때의 simTick, gk 막은(골대면 그 골문의) 골키퍼 | −1 }.
//   막는 팀이 그 공을 가지거나 차 내면 team 이 −1 이 된다: 그 뒤의 슛은 튀어나온 공이 아니다.
// 셈에만 쓰는 칸은 core.shotFx (keeper.shotFx) 에 함께 둔다: looseT · holdT(막는 팀마다 마지막 틱) · lineT · aliveT(사건의 간격) · on1 · pre1 · tm1(지난 틱의 슛) ·
//   par(아직 적지 않은 쳐내기). 필살 슛을 쳐낸 틱은 연출 정지가 끝나는 틱이라 step 이 watchDrama 까지 오지 않는다: keeper.gkParry 가 par 를 적어 두면 다음 틱에 읽는다.
// 화면의 셈(ui/tiers.js 의 chanceLevel)과 수가 같지만 sim 은 ui 를 들여오지 않으므로 여기에 작게 다시 적는다.

import { BALANCE } from '../data/index.js';
import { hyp2 } from '../core/math.js';
import { emitLineClear } from './events.js';
import { requestHitStop, requestSlow, SLOW_TAG } from './time.js';

const NONE = Object.freeze({});
const F = BALANCE.field;
const L = F.halfLength;
const AL = BALANCE.drama.alive;
const LC = BALANCE.drama.lineClear;
const HE = BALANCE.drama.hero;
const NEVER = -99999;

const dirOf = (team) => (team === 0 ? 1 : -1);

/** 켜진 규칙 한 토막 | null. 정해진 값은 cfg.options.drama 에 있다 (match.js 의 normDrama: 참 · 거짓 · 켤 토막의 목록). 칸이 없는 옛 경기는 꺼진 것으로 본다 */
export function dramaOf(match, key) {
  const D = match.cfg.options.drama;
  if (!D || (D !== true && !D.includes(key))) return null;
  const R = BALANCE.drama[key];
  return R && R.on ? R : null;
}

/** 서 있는 선수인가 */
export function standing(p) {
  const s = p.state;
  return s !== 'out' && s !== 'down' && s !== 'getup' && s !== 'launched';
}

/** 살아 있는 공인가: 주인이 없고 team 이 노리는 골문에서 dist m 안, 아직 골라인을 넘지 않았다. 필살 슛이 나는 동안과 연출 정지 동안은 아니다 */
function liveNear(match, team) {
  const b = match.ball;
  return team >= 0 && b.mode === 'free' && b.owner < 0 && !b.sp && !match.cine && Math.abs(b.x) <= L && hyp2(L * dirOf(team) - b.x, b.z) <= AL.dist;
}

function tell(match, fx, how, team, gk) {
  const S = match.core.story; const now = match.simTick;
  S.how = how; S.team = team; S.tick = now; S.gk = gk;
  fx.looseT[1 - team] = now;
  if (gk >= 0) fx.holdT[1 - team] = now;
  if (match.core.alive <= 0 && now - fx.aliveT >= AL.gap && liveNear(match, team)) { match.core.alive = AL.ticks; fx.aliveT = now; }
}

/** 자기 골라인 앞 depth m · 두 골대 사이(+ side m)에 있는 필드 선수인가 */
function atLine(p) {
  return !p.isGK && L + p.x * dirOf(p.team) <= LC.depth && Math.abs(p.z) <= F.goal.halfWidth + LC.side;
}

/** 골라인에서 걷어냄. 멈춤이 먼저 서고(그 틱에는 느림도 흐르지 않는다) 이어서 느려진다. 이미 느려진 장면에는 느림을 겹치지 않는다 */
function clearedLine(match, fx, p, how, e, pre) {
  if (match.simTick - fx.lineT < LC.gap) return;
  fx.lineT = match.simTick;
  emitLineClear(match, p, how, e.x, e.y, e.z);
  const T = dramaOf(match, 'thud');
  if (T) requestHitStop(match, T.line, 'global');
  const W = dramaOf(match, 'lineSlow');
  if (W && !pre && !slowed(match)) requestSlow(match, W.scale, W.ticks, SLOW_TAG.line, -1);
}

function slowed(match) {
  if (match.core.req.slows.length > 0) return true;
  for (let i = 0, l = match.time.slows; i < l.length; i++) if (l[i].ticks > 0) return true;
  return false;
}

function forget(match, fx) {
  const S = match.core.story;
  match.core.alive = 0;
  S.how = ''; S.team = -1; S.tick = NEVER; S.gk = -1;
  fx.looseT[0] = NEVER; fx.looseT[1] = NEVER; fx.holdT[0] = NEVER; fx.holdT[1] = NEVER;
  fx.lineT = NEVER; fx.aliveT = NEVER; fx.on1 = false; fx.pre1 = ''; fx.tm1 = -1; fx.par = -1;
}

/** 이번 틱의 이야기를 읽는다. 경기 중(play)이 아니면 비운다: 골 연출의 길이가 달라도 다음 킥오프부터의 셈이 같다 (keeper.resetSlowGaps 와 같은 까닭) */
export function watchDrama(match) {
  const c = match.core; const S = c.story; const fx = c.shotFx;
  if (!S || !fx) return;                                              // 이 칸이 없던 때에 저장한 경기
  if (!fx.looseT) { fx.looseT = [NEVER, NEVER]; fx.holdT = [NEVER, NEVER]; forget(match, fx); }
  if (match.phase !== 'play') { forget(match, fx); return; }
  const b = match.ball; const now = match.simTick;
  if (c.alive > 0) c.alive = liveNear(match, S.team) ? c.alive - 1 : 0;
  if (fx.par >= 0 && fx.parT < now) { tell(match, fx, 'spill', 1 - match.players[fx.par].team, fx.par); fx.par = -1; }
  let on = fx.on1; let pre = fx.pre1; let by = fx.tm1;                // 지난 틱까지 날아가던 슛: 유효한가 · 걸린 느림 · 찬 팀
  for (let i = 0, l = match.events, n = l.length; i < n; i++) { const e = l[i];
    switch (e.type) {
      case 'shot': on = !!e.onTarget; pre = ''; by = e.team; break;
      case 'ballPost': tell(match, fx, 'post', 1 - e.goal, e.goal * 5); on = false; break;
      case 'parry': tell(match, fx, 'spill', 1 - match.players[e.gk].team, e.gk); fx.par = -1; on = false; break;
      case 'save': if (e.kind === 'block') tell(match, fx, 'block', 1 - match.players[e.gk].team, e.gk); break;
      case 'ballBody': {
        const p = match.players[e.victim];
        if (p.isGK) break;                                            // 골키퍼의 몸은 save{kind:'block'} 이 말한다
        const hit = !!e.block && on && by !== p.team;
        if ((hit || now - fx.looseT[p.team] <= LC.within) && atLine(p) && b.vx * dirOf(p.team) >= 0) clearedLine(match, fx, p, 'body', e, hit ? pre : '');
        if (hit) tell(match, fx, 'block', by, -1);
        if (e.block) on = false;
        break;
      }
      case 'kick': {
        const p = match.players[e.by];
        const hit = on && by !== p.team;
        if ((hit || now - fx.looseT[p.team] <= LC.within) && atLine(p) && e.vx * dirOf(p.team) > 0) clearedLine(match, fx, p, 'kick', e, hit ? pre : '');
        if (S.team >= 0 && p.team !== S.team) S.team = -1;
        on = false;
        break;
      }
      case 'possession': if (S.team >= 0 && e.team !== S.team) S.team = -1; on = false; break;
      default: break;
    }
  }
  const s = b.mode === 'free' ? b.shot : null;
  fx.on1 = !!(s && s.onTarget && !s.posted); fx.pre1 = s && s.pre ? s.pre : ''; fx.tm1 = s ? s.team : -1;
}

export function reboundOf(match, team) {
  const S = match.core.story;
  return S && S.how && S.team === team && match.simTick - S.tick <= AL.rebound ? S.how : '';
}

/** 골이 된 슛의 이야기 → goal 사건에 펼칠 칸 */
export function goalStory(match, goal) {
  const s = match.ball.shot;
  return s && s.rebound && !goal.own && !goal.special && s.team === goal.team ? { rebound: s.rebound } : NONE;
}

/** 골키퍼 앞에 carrier 혼자인가: 골문에서 hero.dist m 안이고, 골문 가운데까지의 길 옆 hero.lane m 안에 서 있는 수비가 없다 (화면의 '1대1' 과 같은 수) */
export function loneOnGoal(match, gk, carrier) {
  const gx = -L * dirOf(gk.team);
  const dx = gx - carrier.x; const dz = -carrier.z;
  const d = hyp2(dx, dz);
  if (d > HE.dist) return false;
  const ux = d > 1e-6 ? dx / d : 0; const uz = d > 1e-6 ? dz / d : 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== gk.team || q.isGK || !standing(q)) continue;
    const qx = q.x - carrier.x; const qz = q.z - carrier.z;
    const along = qx * ux + qz * uz;
    if (along >= -0.5 && along <= d && Math.abs(qx * uz - qz * ux) < HE.lane) return false;
  }
  return true;
}

export function savedAgain(match, gk) {
  const fx = match.core.shotFx;
  return !!(fx && fx.holdT) && match.simTick - fx.holdT[gk.team] <= HE.twice;
}
