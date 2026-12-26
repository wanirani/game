// src/gfx/endview.js — 이긴 경기의 끝 (종료 휘슬 뒤): 카메라가 위에서 내려와 우리 편의 한 사람과 달려온 동료를 본다. gfx/replay.js 가 프레임마다 부른다.
//# allFunctionsCalledOnLoad
//   누가   도전 모드는 내 선수, 영웅들의 경기는 우리 편에서 골 · 도움이 가장 많은 사람(같으면 주장). 산 세리머니가 있으면 그것을, 없으면 그 사람의 축하를 한다
//   언제   휘슬 뒤 CUT 틱에 한 번 겹쳐 넘기고 LEN 틱 동안 본다. sim 의 종료 단계(whistleTicks)보다 긴 몫은 장면이 기다린다 (scenes/match.js — ctx.fx.endHold)
//   넘기기 새로 누른 단추 하나 (넘어간 뒤 SKIP 틱부터). 진 경기 · 비긴 경기 · 관전 · 수련에는 없다. 골 장면이 끝나자마자 휘슬이 울렸고 주인공이 그 골을 넣은 사람이어도 없다
// 골 장면의 '넣은 선수' 토막을 그대로 빌려 쓴다: 진짜 경기 위에 골 단계인 척하는 껍데기를 씌우므로 사람들의 자리 · 카메라 · 동작이 한 벌이다.
// 보기 전용이다. sim 의 값은 하나도 고치지 않고 경기의 결과 · 길이(틱)도 그대로다.

import { BALANCE } from '../data/index.js';
import { NET, CELEB } from './goalplan.js';
import { Shell, ACTING, STAGED } from './shell.js';

const WHISTLE = (BALANCE.match && BALANCE.match.fulltime && BALANCE.match.fulltime.whistleTicks) || 120;
const F = BALANCE.field;
export const CUT = 56, LEN = Math.min(CELEB, 164), SKIP = 40;
const FRESH = 90;                             // 골 장면이 끝난 지 이만큼 안에 경기가 끝나면 그 사람의 환호를 방금 본 것이다 (틱)
const INSIDE = [6.5, 4.5];                    // 영웅 경기장: 주인공이 설 자리의 한계 = 필드의 반에서 이만큼 안쪽 m (골대와 광고판이 렌즈 앞에 서지 않게)
const BALL = 1.5;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const turnOf = (match, id) => { const c = match.cfg[id < 5 ? 'home' : 'away'], s = c && c.slots && c.slots[id % 5]; return (s && s.def && s.def.style && s.def.style.turn) | 0; };

/** 이긴 우리 편의 주인공 { team, star } | null. 순수 함수 */
export function winnerOf(match) {
  const humans = (match && match.cfg && match.cfg.humans) || [], s = match && match.score;
  if (!humans.length || !s || match.cfg.mode === 'practice') return null;
  const team = s[0] !== s[1] ? (s[0] > s[1] ? 0 : 1) : match.golden && match.golden.judged ? match.golden.winner : -1;
  if (team < 0 || !humans.some((h) => h.team === team)) return null;
  const mine = match.cfg.options && match.cfg.options.mySlot;
  const on = match.players.filter((p) => p.team === team && p.state !== 'out');
  const worth = (p) => p.rec.goals * 10 + p.rec.assists * 6 + (p.isCaptain ? 3 : 0) - (p.isGK ? 2 : 0);
  const star = (Number.isInteger(mine) && on.find((p) => p.id === team * 5 + mine)) || on.sort((a, b) => worth(b) - worth(a) || a.id - b.id)[0];
  // 골든골: 넣은 사람의 축하를 방금 보았다 (막판 골은 _who 가 가린다)
  if (!star || (match.period === 3 && match.goal && match.goal.scorer === star.id)) return null;
  return { team, star: star.id };
}

export class EndView {
  constructor(ctx, fx) { this.ctx = ctx; this.fx = fx; this.reset(); }

  /** wait = 종료 단계가 끝난 뒤 장면이 기다린 틱 */
  reset() { this.win = undefined; this.view = null; this.shells = []; this.plan = null; this.wait = 0; this.seen = -1; this.seenAt = -Infinity; }

  /** 골 장면이 흐르는 동안 프레임마다: 지금 누구의 환호를 보고 있는가 */
  saw(match, star) { this.seen = star; this.seenAt = match.tick; }

  _who(match) {
    if (this.win === undefined) {
      this.win = winnerOf(match);
      if (this.win && this.win.star === this.seen && match.tick - match.phaseTick - this.seenAt < FRESH) this.win = null;      // 막판 골: 같은 환호를 두 번 보이지 않는다
    }
    return this.win;
  }

  /** 종료 단계 뒤에 장면이 더 기다릴 틱 (없으면 0) */
  hold(match) { return this._who(match) ? Math.max(0, CUT + LEN - WHISTLE) : 0; }

  /** 넘길 수 있는 때인가 */
  canSkip(match) { return !!this.view && this._t(match) >= CUT + SKIP; }

  _t(match) { return match.phase === 'ended' ? WHISTLE + this.wait : match.phaseTick; }

  /** 이번 프레임에 볼 경기 { match, alpha } | null (아직 위에서 본다). cut 은 화면이 넘어가는 프레임에 한 번 불린다 */
  frame(match, frame, cut) {
    if (!this._who(match)) return null;
    const pt = this._t(match) - CUT + NET;
    if (pt < NET) return null;
    if (!this.view) { cut(); this._cast(match); }
    for (const h of this.shells) h.renew();
    const E = this.view, chars = this.ctx.chars, arena = this.ctx.stage && this.ctx.stage.active, cam = this.ctx.camera;
    E.phaseTick = Math.min(pt, NET + CELEB - 1); E.tick = match.tick + this.wait;
    const plan = this.plan;
    if (plan && chars && chars.celeMove) plan.move = chars.celeMove(E, plan.star);
    if (cam && cam.goalPlan !== plan) cam.goalPlan = plan;
    return (arena && arena.goalCam && arena.goalCam.view(E, frame, E.phaseTick, plan)) || this.ctx.fx.replay.goalView.frame(E, frame);
  }

  _cast(match) {
    const { team, star } = this.win, put = (src, more, own) => { const h = new Shell(src, more); this.shells.push(h); return h.wear(own); }, E = this.view = put(match, STAGED, { phase: 'goal', phaseTick: NET, phaseLen: NET + CELEB, tick: match.tick, events: [] }), s = match.players[star], arena = this.ctx.stage && this.ctx.stage.active;
    const free = !(arena && arena.goalCam), x = free ? clamp(s.x, INSIDE[0] - F.halfLength, F.halfLength - INSIDE[0]) : s.x, z = free ? clamp(s.z, INSIDE[1] - F.halfWidth, F.halfWidth - INSIDE[1]) : s.z;
    const goal = { team, scorer: star, assist: -1, own: false, special: null, tick: match.tick, x, y: 0, z, replayTicks: 0 };
    const players = match.players.map((p) => {
      if (p.state === 'out') return p;
      const me = p.id === star, won = p.team === team, own = { state: 'emote', sub: won ? 'celebrate' + (1 + ((match.tick + star) % 4)) : 'lose', act: { lead: won ? me : p.isCaptain } };
      if (me) { own.x = own.px = x; own.z = own.pz = z; own.rec = { ...p.rec, goals: p.isGK ? 1 - turnOf(match, star) : (p.rec.goals | 0) + 1 }; }      // 산 세리머니: 골키퍼는 늘 1번, 필드 선수는 마지막 골의 다음 것 (chars.js 의 celeOf)
      return put(p, ACTING, own);
    });
    this.shells[0].wear({ goal, players });
    const cam = this.ctx.camera, seq = cam && cam._goalSeq;
    this.plan = seq && seq.onWin ? seq.onWin(cam, E) : null;
    const b = match.ball, P = this.plan;
    if (P && b && Math.hypot(b.x - x, b.z - z) < BALL) {                     // 발치의 공은 뒤로 비켜 둔다 (춤추는 발이 공을 뚫지 않게)
      const bx = x - Math.sin(P.yaw + 0.5) * BALL, bz = z - Math.cos(P.yaw + 0.5) * BALL;
      this.shells[0].wear({ ball: put(b, null, { x: bx, px: bx, z: bz, pz: bz, vx: 0, vz: 0, wx: 0, wy: 0, wz: 0, tp: true }) });
    }
    if (this.plan && this.fx.goalPaper) this.fx.goalPaper(x, z, this.plan.yaw, match.teams[team].colors ? match.teams[team].colors.primary : null);
  }
}
