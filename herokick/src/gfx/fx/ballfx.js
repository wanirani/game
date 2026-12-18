// src/gfx/fx/ballfx.js — 공 이펙트 (ARCHITECTURE 12.4절). 담당 gfx-fx.
// 상태에서 그린다(resync 뒤에도 같다):
//   보통 공 — 빠르기가 fx.trailSpeed.streak 이상이면 흰 줄기, flame 이상이면 마지막에 찬 팀 색의 불꽃 줄기
//   필살 공 — ball.sp 가 있으면 원소 색(c1 · c2)의 꼬리 + 빛무리. 발동 동작(launch)은 떠오르는 기둥 빛,
//             비행(fly)은 원형의 모습(archetypes.js), 격돌(clash)은 크게 부푼 빛무리
// 공중 공의 낙하지점 고리는 gfx-chars 의 공(chars/ball.js)이 이미 그린다 — 여기서는 drop 원형의 과녁 고리만 (archetypes.js).
// 세계 시간(worldDt)으로 흐른다: 슬로모션 · 히트스톱에서 꼬리도 멈춘다.

import { FXB, col, rnd, brush } from './elements.js';
import { SHAPE } from './particles.js';
import { specialColors } from './feel.js';
import { Trail } from './trails.js';
import { archetypeLook, trailSeconds, flightFrame, launchFrame } from './archetypes.js';

const MODE = Object.freeze({ none: 0, streak: 1, flame: 2, special: 3, launch: 4, clash: 5 });
const HALO_PER_M = 0.09;       // 빛무리 반지름의 상한 = 카메라 거리(m) × 이 값 (5 m 에서 0.45 m)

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
  }

  reset() { this.trail.reset(); this.mode = MODE.none; this.spId = null; this.st.acc = 0; }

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
      else {
        mode = MODE.special;
        this.trail.style(trailSeconds(look), look.trail.w * this.st.scale, this.c1, this.c2, look.trail.stripe, 0.15);
      }
      this.halo = b.hidden ? 0 : (sp.stage === 'clash' ? 1.6 : look.halo) * this.st.scale;
    } else {
      this.spId = null;
      if (b.mode === 'free' && !b.hidden) {
        const speed = Math.hypot(this.vx, this.vy, this.vz);
        if (speed >= FXB.trailSpeed.flame) {
          mode = MODE.flame;
          const t = m.teams && m.teams[b.lastTouchTeam];
          this.trail.style(FXB.trailLength.normalShot * 1.4, 0.15, t ? t.colors.primary : '#FFB040', '#FFFFFF', false, 0.2);
          this.c1 = this.trail.c1; this.c2 = this.trail.c2;
          this.halo = 0.5;
        } else if (speed >= FXB.trailSpeed.streak) {
          mode = MODE.streak;
          this.trail.style(FXB.trailLength.normalShot, 0.08, '#FFFFFF', '#FFFFFF', false, 0);
        }
      }
    }
    this.mode = mode;
    if (mode !== MODE.none && !(sp && b.hidden)) this.trail.push(this.bx, this.by, this.bz, wtime);
  }

  /** update 안 (풀을 비운 뒤): 꼬리 · 빛무리 · 원형의 무늬 */
  draw(fx, wtime, wdt) {
    const hidden = this.st.hidden && this.mode >= MODE.special;
    if (this.mode !== MODE.none) this.trail.draw(fx.streak, fx._cam, wtime, hidden ? NaN : this.bx, this.by, this.bz);
    if (this.mode < MODE.special && this.mode !== MODE.flame) return;
    const st = this.st;
    st.x = this.bx; st.y = this.by; st.z = this.bz; st.vx = this.vx; st.vy = this.vy; st.vz = this.vz;
    st.c1 = this.c1; st.c2 = this.c2; st.wdt = wdt;
    let halo = this.halo;
    if (this.mode === MODE.launch) halo = launchFrame(fx, st, this.launch);
    else if (this.mode === MODE.special) flightFrame(fx, st);
    if (halo > 0 && !hidden) {
      // 가까운 샷(격돌 · 세이브)에서 빛무리가 골키퍼 · 시전자를 덮지 않게, 카메라 거리에 비례해 줄인다
      const cam = fx._cam;
      if (cam) halo = Math.min(halo, HALO_PER_M * Math.hypot(cam.x - this.bx, cam.y - this.by, cam.z - this.bz));
      brush(fx.glow, this.c1, 1.1, 0.06, halo, halo * 0.55, SHAPE.dot, 0, 0, false, false, 0.8);
      fx.glow.brush.lifeJitter = 0;
      fx.glow.emit(this.bx, this.by, this.bz, 0, 0, 0);
      if (wdt > 0 && Math.random() < 0.6) {
        brush(fx.glow, Math.random() < 0.5 ? this.c1 : this.c2, 1.1, 0.4, 0.18, 0.03, SHAPE.dot, 2, this.mode === MODE.flame ? 2 : 0, true);
        fx.glow.emit(this.bx + rnd(-0.1, 0.1), this.by + rnd(-0.1, 0.1), this.bz + rnd(-0.1, 0.1), rnd(-0.6, 0.6), rnd(-0.3, 0.8), rnd(-0.6, 0.6));
      }
    }
  }
}
