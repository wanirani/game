// src/gfx/fx/trails.js — 꼬리 (ARCHITECTURE 12.4절). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// 지나간 자리를 고리 버퍼에 모아 StreakPool 의 띠 조각으로 그린다. 공 꼬리(ballfx.js)와 개체의 꼬리가 같이 쓴다.
// 모양 하나 = { len 초, w 굵기, c1 · c2 색, taper 끝 가늘어짐, stripe 두 색 번갈아 }. 프레임마다 객체를 만들지 않는다.

import { col } from './elements.js';

export class Trail {
  constructor(n = 64) {
    this.n = n;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.t = new Float64Array(n);
    this.head = 0; this.count = 0;
    this.len = 0.35; this.w = 0.1; this.stripe = false; this.flicker = 0;
    this.c1 = col('#FFFFFF'); this.c2 = this.c1;
  }

  reset() { this.head = 0; this.count = 0; }

  /** 모양을 정한다 (색은 '#RRGGBB' 또는 THREE.Color) */
  style(len, w, c1, c2, stripe = false, flicker = 0) {
    this.len = len; this.w = w; this.c1 = col(c1); this.c2 = col(c2 || c1); this.stripe = stripe; this.flicker = flicker;
  }

  push(x, y, z, t) {
    if (this.count > 0) {
      const i = (this.head - 1 + this.n) % this.n;
      if (t - this.t[i] < 1 / 90 && Math.hypot(x - this.x[i], y - this.y[i], z - this.z[i]) < 0.3) return;
    }
    const i = this.head;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.t[i] = t;
    this.head = (i + 1) % this.n;
    if (this.count < this.n) this.count++;
  }

  /** 머리(hx,hy,hz)에서 꼬리 끝까지. 머리가 NaN 이면 버퍼의 첫 점부터 */
  draw(streak, cam, now, hx, hy, hz) {
    if (this.count < 1) return;
    let px = hx, py = hy, pz = hz;
    for (let k = 0; k < this.count; k++) {
      const i = (this.head - 1 - k + this.n * 2) % this.n;
      const age = now - this.t[i];
      if (age > this.len) break;
      const u = 1 - age / this.len;
      if (!Number.isNaN(px)) {
        const c = this.stripe && k % 2 ? this.c2 : this.c1;
        const f = this.flicker > 0 ? 1 - this.flicker * Math.random() : 1;
        const b = u * f;
        streak.segment(this.x[i], this.y[i], this.z[i], px, py, pz, this.w * u, c.r * b, c.g * b, c.b * b, cam);
      }
      px = this.x[i]; py = this.y[i]; pz = this.z[i];
    }
  }
}
