// src/gfx/fx/ballfx.js — 공 이펙트 (ARCHITECTURE 12.4절). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// 날아가는 공의 꼬리와 지나간 길은 flightpath.js 가 킥 종류마다 그린다 (PLAY3 2.6 — 빠르기로 켜고 끄던 옛 꼬리는 없앴다). 여기 남은 것:
//   보통 공 — 슛 단계의 빛무리와 공 잔상, 감아차기의 나선 · 무회전의 떨리는 줄(슛 종류의 둘째 줄). 도전 모드의 슛 기술에는 둘째 줄이 없다: 길이 제 색을 입는다 (flightpath.js)
//   필살 공 — 발동 동작(launch)의 떠오르는 기둥 빛, 비행(fly)의 빛무리와 원형의 무늬(archetypes.js), 격돌(clash)의 부푼 빛무리
// 공중 공의 낙하지점 고리는 gfx-chars 의 공(chars/ball.js)이 이미 그린다 — 여기서는 drop 원형의 과녁 고리만 (archetypes.js).
// 세계 시간(worldDt)으로 흐른다: 슬로모션 · 히트스톱에서 꼬리도 멈춘다.

import { col, rnd, brush, specialColors } from './elements.js';
import { SHAPE } from './particles.js';
import { Trail } from './trails.js';
import { archetypeLook, flightFrame, launchFrame } from './archetypes.js';
import { BALANCE } from '../../data/index.js';
import { hyp2, hyp3 } from '../../core/math.js';

const FEEL = BALANCE.feel || {};

const MODE = Object.freeze({ none: 0, flame: 2, special: 3, launch: 4, clash: 5 });
const HALO_PER_M = 0.09;       // 빛무리 반지름의 상한 = 카메라 거리(m) × 이 값 (5 m 에서 0.45 m)
const HALO_LIFE = 0.06, HALO_SUM = 2.9, HALO_SUM_FLY = 0.9;   // 빛무리 하나의 수명(세계 초) · 겹친 진하기의 합 (비행은 공이 묻히지 않게 옅게)
// 슛 단계의 빛 (F-03): 찬 뒤 sec 초 동안 단계 색의 빛무리. after = 공 잔상 수. tap 은 없다. 꼬리의 폭 · 길이는 flightlook.js KICK_LOOK
const BAND_GLOW = Object.freeze({
  half: { sec: 0.35, c1: '#FFFFFF', c2: '#FFFFFF', halo: 0, after: 1 },
  full: { sec: 0.5, c1: '#FFF3C4', c2: '#FFFFFF', halo: 0.35, after: 2 },
  over: { sec: 0.45, c1: '#FF4A32', c2: '#FFB09A', halo: 0.3, after: 0 },
  perfect: { sec: 0.8, c1: '#FFD23C', c2: '#FFFFFF', halo: 0.6, after: 3 },
});
const BOOST_MIN_SPEED = 6;     // 이보다 느려지면 단계의 빛을 끈다 (m/s)
// 선방에 쳐낸 공의 빛 (F-08): 쳐낸 뒤 parryStreakTicks 틱
const PARRY_GLOW = Object.freeze({ sec: ((FEEL.saveLook && FEEL.saveLook.parryStreakTicks) || 20) / 60, c1: '#FFFFFF', c2: '#CFE6FF', halo: 0.3, after: 0 });
// 슛 종류의 꼬리 (F-31): ball.shot.style → 말씨. 상태에서 그린다 (resync 뒤에도 같다)
//   curl 감아차기 = 공 둘레를 도는 나선 줄 · knuckle 무회전 = 좌우로 떠는 줄. 칩슛 · 깔아차기는 길의 모양이 스스로 말한다
const STYLE_TRAIL = FEEL.styleTrail || {};
const STYLE_MIN_SPEED = 4;
const GHOST_GAP = 0.035;       // 잔상 사이 (세계 시간 초)

export class BallFx {
  constructor() {
    this.trail = new Trail(72);
    this.mode = MODE.none;
    this.bx = 0; this.by = 0; this.bz = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.halo = 0;
    this.c1 = col('#FFFFFF'); this.c2 = this.c1;
    this.spId = null;
    this.sp = null;
    this.launch = null;
    this.st = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, c1: this.c1, c2: this.c2, element: null, sp: null, look: null, acc: 0, wdt: 0, target: null, scale: 1, hidden: false, t2: 0, ang: 0 };
    this._target = { x: 0, z: 0 };
    this.boost = null;             // 슛 단계의 빛 (BAND_GLOW 의 한 줄)
    this.boostUntil = 0;
    this.ghosts = 0;
    this.ghostAt = 0;
    this.trail2 = new Trail(72);   // 슛 종류의 둘째 줄 (나선 · 떨림)
    this.style = null;             // STYLE_TRAIL 의 한 줄 (지금 공의 shot.style)
    this.style2 = false;
  }

  reset() { this.trail.reset(); this.trail2.reset(); this.style = null; this.style2 = false; this.mode = MODE.none; this.spId = null; this.st.acc = 0; this.boost = null; this.ghosts = 0; }

  /** parry 사건: 쳐낸 공의 흰 빛 (F-08 — 꼬리는 flightpath.js 의 bounce) */
  parry(wtime) {
    this.boost = PARRY_GLOW;
    this.boostUntil = wtime + PARRY_GLOW.sec;
    this.ghosts = 0;
  }

  /** kick 사건: 슛 단계(kick.band · kick_perfect)면 그 색의 빛과 잔상을 켠다. 다른 킥은 끈다 */
  kick(ev, wtime) {
    const B = BAND_GLOW[ev.cls === 'kick_perfect' ? 'perfect' : ev.band] || null;
    this.boost = ev.kind === 'shot' ? B : null;
    this.ghosts = 0;
    if (!this.boost) return;
    this.boostUntil = wtime + B.sec;
    this.ghosts = B.after;
    this.ghostAt = wtime + GHOST_GAP;
  }

  get active() { return this.mode !== MODE.none; }

  sync(m, alpha, wtime) {
    const b = m.ball;
    this.halo = 0;
    if (!b) { this.mode = MODE.none; return; }
    if (b.tp) this.trail.reset();
    const a = b.tp ? 1 : alpha;
    this.bx = b.px + (b.x - b.px) * a; this.by = b.py + (b.y - b.py) * a; this.bz = b.pz + (b.z - b.pz) * a;
    this.vx = b.vx || 0; this.vy = b.vy || 0; this.vz = b.vz || 0;
    const sp = b.sp;
    let mode = MODE.none;
    // 슛 종류 (F-31): 날아가는 슛의 style 이 바뀌면 둘째 줄을 새로 긋는다
    const sty = !sp && b.mode === 'free' && !b.hidden && b.shot && b.shot.style && !b.shot.ab ? STYLE_TRAIL[b.shot.style] || null : null;
    if (sty !== this.style) { this.style = sty; this.trail2.reset(); }
    this.style2 = false;
    if (sp) {
      if (this.spId !== sp.id) {
        const c = specialColors(sp.id, sp.element);
        this.spId = sp.id; this.sp = c.sp; this.c1 = col(c.c1); this.c2 = col(c.c2);
        this.launch = c.sp && c.sp.choreo ? c.sp.choreo.launch || null : null;
        this.trail.reset();
        this.st.acc = 0;
      }
      const look = archetypeLook(sp.archetype);
      this.st.look = look;
      this.st.element = sp.element;
      this.st.sp = this.sp;
      this.st.scale = b.scale || 1;
      this.st.hidden = !!b.hidden;
      const tg = sp.target;
      this.st.target = tg && Number.isFinite(tg.x) ? (this._target.x = tg.x, this._target.z = tg.z, this._target) : null;
      if (sp.stage === 'launch') { mode = MODE.launch; this.trail.style(0.25, 0.12, this.c1, this.c2, false, 0.2); }
      else if (sp.stage === 'clash') { mode = MODE.clash; this.trail.style(0.3, 0.3 * this.st.scale, this.c1, this.c2, true, 0.4); }
      else mode = MODE.special;                                  // 비행의 꼬리 · 길은 flightpath.js
      this.halo = b.hidden ? 0 : (sp.stage === 'clash' ? 1.6 : look.halo) * this.st.scale;
    } else {
      this.spId = null;
      if (b.mode === 'free' && !b.hidden) {
        const speed = hyp3(this.vx, this.vy, this.vz);
        const B = this.boost;
        if (B && (wtime >= this.boostUntil || speed < BOOST_MIN_SPEED)) this.boost = null;
        if (this.boost) {
          mode = MODE.flame;
          this.c1 = col(B.c1); this.c2 = col(B.c2);
          this.halo = B.halo;
        }
      }
    }
    this.mode = mode;
    if (mode >= MODE.launch && !b.hidden) this.trail.push(this.bx, this.by, this.bz, wtime);
    // 둘째 줄: 감아차기의 나선 · 무회전의 떨림 (슛 단계 꼬리 위에도 얹는다)
    const S = this.style;
    if (S && (S.helix || S.wobble)) {
      const v = hyp3(this.vx, this.vy, this.vz);
      if (v >= STYLE_MIN_SPEED) {
        // 날아가는 방향에 수직인 두 축: 옆(수평) · 위
        const h = hyp2(this.vx, this.vz) || 1;
        const sx = -this.vz / h, sz = this.vx / h;
        const ux = (-this.vy * this.vx) / (v * h), uy = h / v, uz = (-this.vy * this.vz) / (v * h);
        let a = 0, c = 0;
        if (S.helix) { const ph = wtime * ((S.turns || 3) * Math.PI * 2) / Math.max(0.1, S.sec); a = Math.cos(ph) * S.helix; c = Math.sin(ph) * S.helix; }
        else { a = Math.sin(wtime * Math.PI * 2 * (S.hz || 9)) * S.wobble; c = Math.sin(wtime * Math.PI * 2 * (S.hz || 9) * 0.63 + 1.3) * S.wobble * 0.5; }
        this.trail2.style(S.sec, S.w * 0.55, S.c2 || S.c1, S.c1, false, 0);
        this.trail2.push(this.bx + sx * a + ux * c, this.by + uy * c, this.bz + sz * a + uz * c, wtime);
        this.style2 = true;
      }
    }
  }

  /** update 안 (풀을 비운 뒤): 꼬리 · 빛무리 · 원형의 무늬 */
  draw(fx, wtime, wdt) {
    if (fx.match) fx.feel.ability.draw(fx.match, wtime, wdt);
    const hidden = this.st.hidden && this.mode >= MODE.special;
    if (this.mode >= MODE.launch) this.trail.draw(fx.streak, fx._cam, wtime, hidden ? NaN : this.bx, this.by, this.bz);
    if (this.style2 || (this.style && this.trail2.count > 0)) this.trail2.draw(fx.streak, fx._cam, wtime, NaN, NaN, NaN);
    // 공 잔상 (F-03): 찬 뒤 몇 프레임, 공이 지나간 자리에 옅은 공 하나씩
    if (this.ghosts > 0 && this.boost && wtime >= this.ghostAt) {
      this.ghosts -= 1;
      this.ghostAt = wtime + GHOST_GAP;
      brush(fx.glow, this.boost.c1, 1.0, 0.2, 0.42, 0.24, SHAPE.dot, 0, 0, true, false, 0.75);
      fx.glow.brush.lifeJitter = 0;
      fx.glow.emit(this.bx, this.by, this.bz, 0, 0, 0);
    }
    if (this.mode < MODE.special && this.mode !== MODE.flame) return;
    const st = this.st;
    st.x = this.bx; st.y = this.by; st.z = this.bz; st.vx = this.vx; st.vy = this.vy; st.vz = this.vz;
    st.c1 = this.c1; st.c2 = this.c2; st.wdt = wdt;
    let halo = this.halo;
    if (this.mode === MODE.launch) halo = launchFrame(fx, st, this.launch);
    else if (this.mode === MODE.special) flightFrame(fx, st);
    if (halo > 0 && !hidden && wdt > 0) {
      // 가까운 샷(격돌 · 세이브)에서 빛무리가 골키퍼 · 시전자를 덮지 않게, 카메라 거리에 비례해 줄인다
      const cam = fx._cam;
      if (cam) halo = Math.min(halo, HALO_PER_M * hyp3(cam.x - this.bx, cam.y - this.by, cam.z - this.bz));
      // 빛무리는 프레임마다 하나씩 겹친다: 느린 비행 · 정지에서는 세계 시간이 덜 흘러 몇 배로 쌓이므로, 겹친 합이 같게 진하기를 줄인다
      const a = Math.min(0.8, (this.mode === MODE.special ? HALO_SUM_FLY : HALO_SUM) * wdt / HALO_LIFE);
      brush(fx.glow, this.c1, 1.1, HALO_LIFE, halo, halo * 0.55, SHAPE.dot, 0, 0, false, false, a);
      fx.glow.brush.lifeJitter = 0;
      fx.glow.emit(this.bx, this.by, this.bz, 0, 0, 0);
      if (wdt > 0 && Math.random() < 0.6) {
        brush(fx.glow, Math.random() < 0.5 ? this.c1 : this.c2, 1.1, 0.4, 0.18, 0.03, SHAPE.dot, 2, this.mode === MODE.flame ? 2 : 0, true);
        fx.glow.emit(this.bx + rnd(-0.1, 0.1), this.by + rnd(-0.1, 0.1), this.bz + rnd(-0.1, 0.1), rnd(-0.6, 0.6), rnd(-0.3, 0.8), rnd(-0.6, 0.6));
      }
    }
  }
}
