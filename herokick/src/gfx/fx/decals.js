// src/gfx/fx/decals.js — 바닥 자국 (ARCHITECTURE 12.4 · 20.9절 crack, STADIUM_SPEC 7장). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// 얇은 껍데기: 자국 그리기(marks.js)와 땅에서 튀는 것(kickup.js)은 경기 불러오기(setPitch) 때 동적 import 로 들어온다
// — 타이틀 경로 바이트를 늘리지 않는다. 불러오기 전에는 아무것도 그리지 않고, onEvent 가 false 를 돌려 index.js 의 예전 먼지가 그대로 난다.
// 자국: 발자국 · 미끄럼 자국 · 그을음 · 금 · 구덩이/잔디 뜯김 · 물 자국 — 한 InstancedMesh (그리기 1번), 시간은 세계 시간(worldDt).
// addCrack / addScorch 의 모양(인자)은 예전 그대로다 (impacts.js · archetypes.js · hazardfx.js · index.js 가 부른다). 색 인자는 이제
// 경기장 바닥색에서 정한 색이 대신한다 (얼음은 흰 금, 현무암은 검은 금).

import * as THREE from '../three.js';
import { FXB } from './elements.js';
import { again } from '../../core/retry.js';

export class Decals {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'fx-decals';
    this.impl = null;
    this.kick = null;
    this.fx = null;
    this._cap = 64;
    this._pitch = null;
    this._loading = null;
  }

  /** 경기장이 정해질 때 (fx.load). 자국 모듈을 불러오고 바닥 종류를 맞춘다 — Promise */
  setPitch(pitch) {
    this._pitch = pitch || null;
    if (this.impl) { this.impl.setPitch(this._pitch); return Promise.resolve(); }
    if (!this._loading) {
      this._loading = again(() => Promise.all([import('./marks.js'), import('./kickup.js')])).then(([mk, ku]) => {
        const impl = mk.createMarks(this._cap);
        impl.setCap(this._cap);
        impl.setPitch(this._pitch);
        this.kick = ku.kickUp;
        this.impl = impl;
        this.group.add(impl.mesh);
      }).catch((e) => { this._loading = null; console.warn('[hk:gfx-fx] marks module failed', e && e.message); });
    }
    return this._loading;
  }

  /** 품질: 자국 전체 수 (= maxDecals × 2, 종류별 몫은 marks.js 표) */
  setCap(n) {
    this._cap = n > 0 ? n : 64;
    if (this.impl) this.impl.setCap(this._cap);
  }

  /** 갈라진 금 하나: (x,z) 에서 방향 a(라디안, +X 기준 XZ 평면) 로 길이 len */
  addCrack(x, z, a, len, color, seconds = FXB.decalSeconds) { if (this.impl) this.impl.addCrack(x, z, a, len, seconds); }

  /** 밀려나는 몸의 끌린 자국: 선수 id 를 따라 길어진다 (wake.js) */
  skid(id, x, z, dx, dz) { if (this.impl && this.impl.skid) this.impl.skid(id, x, z, dx, dz); }

  /** 그을음 하나 (지름 d). 돌림은 위치의 해시로 정한다 (Math.random 을 쓰지 않는다) */
  addScorch(x, z, d, color, seconds = FXB.decalSeconds) { if (this.impl) this.impl.addScorch(x, z, d, seconds); }

  /** 사건 → 자국 + 땅에서 튀는 것. true = 먼지까지 여기서 처리했다 (index.js 의 예전 먼지를 건너뛴다) */
  onEvent(ev, m, fx) {
    if (!this.impl) return false;
    this.fx = fx || this.fx;
    return this.impl.onEvent(ev, m, fx, this.kick);
  }

  update(wdt) { if (this.impl) this.impl.update(wdt, this.fx && this.fx.match); }
  /** stadium_check / 실험실: 모든 칸을 상한까지 채운다 */
  fill() { if (this.impl) this.impl.fill(); }
  get count() { return this.impl ? this.impl.alive : 0; }
  clear() { if (this.impl) this.impl.clear(); }
  dispose() { if (this.impl) this.impl.dispose(); }
}
