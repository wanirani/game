// src/audio/reactions.js — 관중의 두 단계 반응 (FEEL_SPEC F-10). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 1단계 기대: 슛(또는 슛 사건 없이 골문으로 날아가는 공) → "오…".
// 2단계 결과: crowdFx.resultTicks 안에 반드시 하나 — 골 = 폭발, 선방 = "오/와" → 박수, 골대 = "헉" → "아~",
//   아까운 슛 = 탄식, 빗나감 = "어~", 몸으로 막음 = "오!", 아무 일도 없으면 웅성임으로 가라앉는다.
// 막는 문은 같은 종류끼리만(crowdFx.gateSec) — 기대 뒤의 결과는 막지 않는다.
// 틱으로만 센다(소리 시계를 쓰지 않는다): 소리가 잠겨 있어도 돌고, 관중 그림도 같은 반응을 읽는다
// (AudioSys 가 bus 'crowd:react' 로 내보내고 crowdState() 로 보여 준다). 프레임마다 도는 sync 는 아무것도 만들지 않는다.

import { BALANCE } from '../data/index.js';

const SAVE_KIND = { catch: 'catch', smother: 'catch', parry: 'parry', fingertip: 'parry', special: 'parry', block: 'block' };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Reactions {
  /** sink(kind, stage, level, side): stage 'hope' | 'result' | 'after'(결과 뒤의 여운 — 상태는 바꾸지 않는다) */
  constructor(sink) {
    this.sink = sink;
    this._gate = Object.create(null);     // kind → 마지막으로 낸 틱
    this.state = { stage: 'idle', kind: null, level: 0, side: -1, tick: 0 };
    this.reset();
  }

  reset() {
    this._on = false;        // 기대가 걸려 있다 (결과를 기다린다)
    this._braced = false;    // 이 기대에서 숨 죽임(골라인 직전의 부풂)을 이미 냈다
    this._tick0 = 0;
    this._side = -1;         // 공격하는 팀
    this._saveTick = -1;
    this._doneTick = -1000;
    this._doneKind = null;
    this._missOpen = false;  // 빗나간 공이 아직 뒤 울타리에 닿지 않았다 (닿으면 웅성임으로 가라앉는다)
    for (const k in this._gate) delete this._gate[k];
    const s = this.state;
    s.stage = 'idle'; s.kind = null; s.level = 0; s.side = -1; s.tick = 0;
  }

  _note(stage, kind, level, side, tick) {
    const s = this.state;
    s.stage = stage; s.kind = kind; s.level = level; s.side = side; s.tick = tick;
  }

  /** 기대를 건다. quiet 이면 소리 없이 결과만 기다린다(필살 슛 — 그 함성은 따로 난다) */
  hope(match, level, side, quiet) {
    const t = match ? match.tick : 0;
    if (this._on && t >= this._tick0 && t - this._tick0 < 30) return false;      // 한 슛에 한 번
    this._on = true;
    this._braced = false;
    this._tick0 = t;
    this._side = Number.isInteger(side) ? side : -1;
    this._note('hope', 'hope', level, this._side, t);
    if (!quiet) this.sink('hope', 'hope', level, this._side);
    return true;
  }

  /** 골라인 직전(테두리 예고 `edge` 또는 공이 braceSec 안에 닿을 때): 관중이 숨을 죽이며 부푼다 — 한 기대에 한 번 */
  brace(match) {
    if (!this._on || this._braced) return false;
    this._braced = true;
    this._note('hope', 'edge', 0.85, this._side, match ? match.tick : 0);
    this.sink('edge', 'hope', 0.85, this._side);
    return true;
  }

  /** 결과 반응. 기대가 걸려 있었으면 반드시, 아니면 같은 종류의 문을 지나야 난다 → 났는가 */
  result(match, kind, level = 1) {
    const t = match ? match.tick : 0;
    const had = this._on;
    this._on = false;
    const last = this._gate[kind];
    if (!had && last !== undefined && t >= last && t - last < BALANCE.feel.crowdFx.gateSec * 60) return false;
    this._gate[kind] = t;
    this._doneTick = t;
    this._doneKind = kind;
    this._missOpen = kind === 'miss' || kind === 'nearMiss';
    this._note('result', kind, level, this._side, t);
    this.sink(kind, 'result', level, this._side);
    return true;
  }

  /** 골라인 밖으로 나간 자리 → 'nearMiss' | 'miss' */
  _missKind(y, z) {
    const G = BALANCE.field.goal;
    const N = BALANCE.feel.crowdFx.nearMiss;
    const wide = Math.abs(z) - G.halfWidth;
    const over = (Number.isFinite(y) ? y : 0) - G.height;
    if (wide <= 0 && over <= 0) return 'nearMiss';       // 골문 안쪽인데 골이 아니다 — 가장 아까운 경우
    return wide <= N.wide && over <= N.over ? 'nearMiss' : 'miss';
  }

  onEvent(ev, m) {
    const t = m ? m.tick : 0;
    switch (ev.type) {
      case 'shot': {
        const danger = (ev.onTarget ? 1 : 0.5) * clamp((Number.isFinite(ev.speed) ? ev.speed : 20) / 30, 0, 1);
        this.hope(m, clamp(0.5 + 0.5 * danger, 0, 1), ev.team, false);
        break;
      }
      case 'special':
        if (ev.phase === 'release' && ev.kind === 'shot') this.hope(m, 1, ev.team, true);
        break;
      case 'edge':
        if (this._on) this.brace(m);
        else if (this.hope(m, 0.85, ev.team, false)) this._braced = true;
        break;
      case 'goal':
        this.result(m, ev.own ? 'ownGoal' : ev.team === 0 ? 'goal' : 'awayGoal');
        break;
      case 'save':
        this._saveTick = t;
        this.result(m, ev.super ? 'superSave' : SAVE_KIND[ev.kind] || 'catch');
        break;
      case 'catch':
        if (ev.from === 'shot' && this._saveTick !== t) this.result(m, 'catch');
        break;
      case 'parry':
        if (this._saveTick !== t) this.result(m, 'parry');
        break;
      case 'clash':
        if (ev.stage === 'result' && ev.result !== 'goal') this.result(m, 'parry');      // 뚫은 슛의 반응은 골이 낸다
        break;
      case 'ballPost':
        this.result(m, 'post');
        break;
      case 'nearMiss':
        // 같은 슛에 이미 빗나감 반응을 냈으면(골라인을 벗어난 것을 sync 가 먼저 봤다) 한 번 더 내지 않는다
        if (!(this._missOpen && t >= this._doneTick && t - this._doneTick < 45)) this.result(m, 'nearMiss');
        else this._on = false;
        break;
      case 'ballBody':
        if (ev.block && this._on) this.result(m, 'block');
        break;
      case 'ballWall':
        if (!(Number.isFinite(ev.x) && Math.abs(ev.x) >= BALANCE.field.halfLength - 0.6)) break;
        // 기대가 걸린 공이 골라인 쪽 벽에 맞았다 = 빗나갔다
        if (this._on) this.result(m, this._missKind(ev.y, ev.z));
        else if (this._missOpen && t > this._doneTick && t - this._doneTick <= BALANCE.feel.crowdFx.resultTicks) {
          // 이미 탄식한 공이 뒤 울타리에 닿는다: 웅성임으로 가라앉는다 (한 번. 상태는 탄식 그대로 둔다 — stage 'after')
          this._missOpen = false;
          this.sink('settle', 'after', 0.4, this._side);
        }
        break;
      case 'kickoff':
        this._on = false;
        break;
      default: break;
    }
  }

  /** 프레임마다: 슛 사건 없는 위험한 공의 기대 · 골라인을 벗어난 공 · 시간 초과 */
  sync(m) {
    if (!m || !m.ball) return;
    const b = m.ball;
    const F = BALANCE.feel.crowdFx;
    const L = BALANCE.field.halfLength;
    const free = !(b.owner >= 0);
    if (m.phase !== 'play') {
      if (this._on && m.phase !== 'goal' && m.tick - this._tick0 >= F.settleTicks) this._on = false;
      return;
    }
    if (!this._on) {
      const fb = F.freeBall;
      const sp = Math.abs(b.vx);
      if (free && sp >= fb.speed) {
        const sign = b.vx > 0 ? 1 : -1;
        const dist = L - sign * b.x;
        if (dist > 0.3 && dist <= fb.within && dist <= sp * fb.lookSec) {
          const z = b.z + (b.vz || 0) * (dist / sp);
          if (Math.abs(z) <= BALANCE.field.goal.halfWidth + fb.margin && !(this._doneTick <= m.tick && m.tick - this._doneTick < 30)) {
            const side = m.teams ? (m.teams[0].dir === sign ? 0 : 1) : -1;
            this.hope(m, clamp(0.4 + 0.4 * (sp / 30), 0, 0.9), side, false);
          }
        }
      }
      return;
    }
    const dt = m.tick - this._tick0;
    if (dt < 0) { this._on = false; return; }
    const G = BALANCE.field.goal;
    if (free && Math.abs(b.x) >= L - 0.3 && (Math.abs(b.z) > G.halfWidth || b.y > G.height) && b.x * b.vx >= 0) {
      this.result(m, this._missKind(b.y, b.z));
    } else if (dt >= F.settleTicks) {
      this.result(m, 'settle', 0.4);
    } else if (!this._braced && free) {
      const sp = Math.abs(b.vx);
      const dist = L - (b.vx > 0 ? b.x : -b.x);
      if (sp > 8 && dist > 0 && dist <= sp * F.braceSec) this.brace(m);
    }
  }
}
