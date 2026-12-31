// src/gfx/fx/backnet.js — 골대 뒤 높은 그물 (FEEL_SPEC F-09). 담당 feel-build 그림 줄기.
//# allFunctionsCalledOnLoad
// 골문 위 · 옆으로 벗어난 공은 끝줄 위의 보이지 않는 벽(sim 의 ballWall part 'upper')에 튕긴다 — 그 자리에 보이는 그물을 세워
// 공이 닿으면 출렁이게 한다. 골문 입구(골대 안쪽)는 뚫어 둔다. 크기 · 색은 BALANCE.feel.backNet, 자리는 BALANCE.field (경기장 크기를 따라간다).
// 두 끝의 그물이 선 한 묶음(LineSegments)이다: 드로 콜 하나. 출렁이는 쪽만 밝아지도록 진하기는 점마다 든다. 물결이 없을 때는 아무것도 고치지 않는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { unseenWhen } from '../unseen.js';
import { hyp2 } from '../../core/math.js';

const CFG = (BALANCE.feel && BALANCE.feel.backNet) || { height: 6, halfWidth: 6, back: 0.35, cols: 16, rows: 8, color: '#E9EEF5', alpha: 0.2, ripple: 0.5, damp: 3.2 };
const RIPPLES = 3;

export class BackNet {
  constructor(quality) {
    this.group = new THREE.Group();
    this.group.name = 'backnet';
    this.nets = [];
    this.material = new THREE.LineBasicMaterial({ color: new THREE.Color(CFG.color), vertexColors: true, transparent: true, depthWrite: false });
    this._build(quality);
  }

  _build(quality) {
    const F = BALANCE.field, G = F.goal;
    const low = quality && (quality.id === 'low' || quality.name === 'low' || quality.particleScale < 0.6);
    const cols = Math.max(6, Math.round(CFG.cols * (low ? 0.5 : 1))), rows = Math.max(4, Math.round(CFG.rows * (low ? 0.5 : 1)));
    const y0 = F.fenceHeight ?? 1, y1 = CFG.height, hw = CFG.halfWidth;
    const inMouth = (y, z) => Math.abs(z) < G.halfWidth - 0.01 && y < G.height - 0.01;
    for (const side of [-1, 1]) {
      const pts = [];                                   // [y, z] 쌍의 선분들
      const cut = (ya, za, yb, zb) => {
        // 선분을 잘게 나눠 골문 입구에 든 조각은 버린다
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(yb - ya), Math.abs(zb - za)) / 0.5));
        for (let i = 0; i < n; i++) {
          const a = i / n, b = (i + 1) / n;
          const yA = ya + (yb - ya) * a, zA = za + (zb - za) * a, yB = ya + (yb - ya) * b, zB = za + (zb - za) * b;
          if (inMouth((yA + yB) / 2, (zA + zB) / 2)) continue;
          pts.push(yA, zA, yB, zB);
        }
      };
      for (let c = 0; c <= cols; c++) { const z = -hw + (2 * hw * c) / cols; cut(Math.abs(z) < G.halfWidth ? 0 : y0, z, y1, z); }
      for (let r = 0; r <= rows; r++) { const y = y0 + ((y1 - y0) * r) / rows; cut(y, -hw, y, hw); }
      const n = pts.length / 2;
      const base = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { base[i * 2] = pts[i * 2]; base[i * 2 + 1] = pts[i * 2 + 1]; }
      const rip = [];
      for (let i = 0; i < RIPPLES; i++) rip.push({ on: false, y: 0, z: 0, t: 0, amp: 0 });
      this.nets.push({ side, x: side * (F.halfLength + CFG.back * 0.15), at: this.nets.reduce((k, q) => k + q.n, 0), base, n, rip, live: false });
    }
    const all = this.nets.reduce((k, q) => k + q.n, 0), geo = new THREE.BufferGeometry();
    this.push = new Float64Array(this.nets.reduce((k, q) => Math.max(k, q.n), 0));      // 줄마다 뒤로 밀린 깊이
    this.pos = new THREE.BufferAttribute(new Float32Array(all * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(all * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
    for (const net of this.nets) for (let i = 0; i < net.n; i++) this.pos.setXYZ(net.at + i, net.x, net.base[i * 2], net.base[i * 2 + 1]);
    for (let i = 0; i < all; i++) this.col.setW(i, CFG.alpha);
    geo.setAttribute('position', this.pos); geo.setAttribute('color', this.col);
    this.lines = new THREE.LineSegments(geo, this.material);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 2;
    const deep = 0.3 + RIPPLES * CFG.ripple * 1.4;      // 가장 크게 출렁일 때 뒤로 밀리는 깊이
    unseenWhen(this.lines, (v) => { for (const q of this.nets) { const b = q.x + q.side * (q.live ? deep : 0.05), a = q.x - q.side * (q.live ? 0.5 : 0.05); if (!v.out(Math.min(a, b), -0.2, -hw - 0.2, Math.max(a, b), y1 + 0.2, hw + 0.2)) return false; } return true; });
    this.group.add(this.lines);
  }

  /** 한쪽 그물의 진하기 */
  _glow(net, a) { const c = this.col.array; for (let i = net.at * 4 + 3, e = (net.at + net.n) * 4; i < e; i += 4) c[i] = a; this.col.needsUpdate = true; }

  reset() {
    for (const net of this.nets) { for (const r of net.rip) r.on = false; this._flat(net); }
  }

  _flat(net) {
    if (!net.live) return;
    net.live = false;
    this._glow(net, CFG.alpha);
    for (let i = 0; i < net.n; i++) this.pos.array[(net.at + i) * 3] = net.x;
    this.pos.needsUpdate = true;
  }

  /** 공이 끝줄 위의 벽에 닿았다 (ballWall part 'upper' · 아까운 슛): 그 자리에서 그물이 출렁인다 */
  onEvent(ev) {
    if (!ev || (ev.type !== 'ballWall' && ev.type !== 'nearMiss')) return;
    if (ev.type === 'ballWall' && ev.part !== 'upper') return;
    const F = BALANCE.field;
    if (typeof ev.x !== 'number' || Math.abs(ev.x) < F.halfLength - 0.8) return;
    const y = typeof ev.y === 'number' ? ev.y : 2, z = ev.z || 0;
    if (Math.abs(z) > CFG.halfWidth + 0.5 || y > CFG.height + 0.5) return;
    const net = this.nets[ev.x >= 0 ? 1 : 0];
    let slot = net.rip[0];
    for (const r of net.rip) { if (!r.on) { slot = r; break; } if (r.t > slot.t) slot = r; }
    slot.on = true; slot.y = y; slot.z = z; slot.t = 0;
    slot.amp = CFG.ripple * Math.min(1.4, Math.max(0.35, (ev.speed || 16) / 24)) * (ev.type === 'nearMiss' ? 0.6 : 1);
  }

  /** 세계 시간으로 흐른다 (슬로모션 · 정지에서 그물도 멈춘다) */
  update(wdt) {
    const N = this.nets;
    for (let k = 0; k < N.length; k++) {
      const net = N[k], rip = net.rip;
      let any = false;
      let glow = 0;
      for (let q = 0; q < rip.length; q++) { const r = rip[q]; if (!r.on) continue; r.t += wdt; if (r.t > 1.6) r.on = false; else { any = true; glow = Math.max(glow, Math.exp(-CFG.damp * r.t) * Math.min(1, r.amp / (CFG.ripple || 0.5))); } }
      if (!any) { this._flat(net); continue; }
      net.live = true;
      this._glow(net, Math.min(1, CFG.alpha + (CFG.flash ?? 0.5) * glow));   // 닿은 순간 그물이 밝게 드러났다가 잦아든다
      const pos = this.pos.array, base = net.base, out = net.side, n = net.n, at = net.at, nx = net.x, D = this.push;
      for (let i = 0; i < n; i++) D[i] = 0;
      for (let q = 0; q < rip.length; q++) {
        const r = rip[q];
        if (!r.on) continue;
        // 닿은 자리가 뒤로 밀렸다가(불룩) 물결이 바깥으로 퍼지며 잦아든다
        const ry = r.y, rz = r.z, amp = r.amp, fade = Math.exp(-CFG.damp * r.t), run = r.t * 16;
        for (let i = 0; i < n; i++) {
          const dist = hyp2(base[i * 2] - ry, base[i * 2 + 1] - rz);
          D[i] += amp * (fade * Math.exp(-(dist * dist) / 9)) * Math.cos(dist * 2.4 - run) * (dist < 5 ? 1 : 0.5);
        }
      }
      for (let i = 0; i < n; i++) pos[(at + i) * 3] = nx + out * Math.max(-0.2, D[i]);
      this.pos.needsUpdate = true;
    }
  }

  dispose() {
    this.lines.geometry.dispose();
    this.material.dispose();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
