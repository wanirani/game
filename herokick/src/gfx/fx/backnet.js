// src/gfx/fx/backnet.js — 골대 뒤 높은 그물 (FEEL_SPEC F-09). 담당 feel-build 그림 줄기.
// 골문 위 · 옆으로 벗어난 공은 끝줄 위의 보이지 않는 벽(sim 의 ballWall part 'upper')에 튕긴다 — 그 자리에 보이는 그물을 세워
// 공이 닿으면 출렁이게 한다. 골문 입구(골대 안쪽)는 뚫어 둔다. 크기 · 색은 BALANCE.feel.backNet, 자리는 BALANCE.field (경기장 크기를 따라간다).
// 선 한 묶음(LineSegments) 둘. 물결이 없을 때는 아무것도 고치지 않는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';

const CFG = (BALANCE.feel && BALANCE.feel.backNet) || { height: 6, halfWidth: 6, back: 0.35, cols: 16, rows: 8, color: '#E9EEF5', alpha: 0.2, ripple: 0.5, damp: 3.2 };
const RIPPLES = 3;

export class BackNet {
  constructor(quality) {
    this.group = new THREE.Group();
    this.group.name = 'backnet';
    this.nets = [];
    this.material = new THREE.LineBasicMaterial({ color: new THREE.Color(CFG.color), transparent: true, opacity: CFG.alpha, depthWrite: false });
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
      const pos = new Float32Array(n * 3);
      const base = new Float32Array(n * 2);
      const x = side * (F.halfLength + CFG.back * 0.15);
      for (let i = 0; i < n; i++) { pos[i * 3] = x; pos[i * 3 + 1] = pts[i * 2]; pos[i * 3 + 2] = pts[i * 2 + 1]; base[i * 2] = pts[i * 2]; base[i * 2 + 1] = pts[i * 2 + 1]; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = this.material.clone();              // 쪽마다 따로: 출렁이는 쪽만 밝아진다
      const lines = new THREE.LineSegments(geo, mat);
      lines.frustumCulled = false;
      lines.renderOrder = 2;
      this.group.add(lines);
      const rip = [];
      for (let i = 0; i < RIPPLES; i++) rip.push({ on: false, y: 0, z: 0, t: 0, amp: 0 });
      this.nets.push({ side, x, lines, mat, pos, base, n, rip, live: false });
    }
  }

  reset() {
    for (const net of this.nets) { for (const r of net.rip) r.on = false; this._flat(net); }
  }

  _flat(net) {
    if (!net.live) return;
    net.live = false;
    net.mat.opacity = CFG.alpha;
    for (let i = 0; i < net.n; i++) net.pos[i * 3] = net.x;
    net.lines.geometry.attributes.position.needsUpdate = true;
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
    for (const net of this.nets) {
      let any = false;
      let glow = 0;
      for (const r of net.rip) { if (!r.on) continue; r.t += wdt; if (r.t > 1.6) r.on = false; else { any = true; glow = Math.max(glow, Math.exp(-CFG.damp * r.t) * Math.min(1, r.amp / (CFG.ripple || 0.5))); } }
      if (!any) { this._flat(net); continue; }
      net.live = true;
      net.mat.opacity = Math.min(1, CFG.alpha + (CFG.flash ?? 0.5) * glow);   // 닿은 순간 그물이 밝게 드러났다가 잦아든다
      const pos = net.pos, base = net.base, out = net.side;
      for (let i = 0; i < net.n; i++) {
        const y = base[i * 2], z = base[i * 2 + 1];
        let d = 0;
        for (const r of net.rip) {
          if (!r.on) continue;
          const dist = Math.hypot(y - r.y, z - r.z);
          // 닿은 자리가 뒤로 밀렸다가(불룩) 물결이 바깥으로 퍼지며 잦아든다
          const env = Math.exp(-CFG.damp * r.t) * Math.exp(-(dist * dist) / 9);
          d += r.amp * env * Math.cos(dist * 2.4 - r.t * 16) * (dist < 5 ? 1 : 0.5);
        }
        pos[i * 3] = net.x + out * Math.max(-0.2, d);
      }
      net.lines.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    for (const net of this.nets) { net.lines.geometry.dispose(); net.mat.dispose(); }
    this.material.dispose();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
