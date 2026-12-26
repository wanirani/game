// src/gfx/stage/proxies.js — ?dev=1 에서 Chars 가 빈 구현일 때만 쓰는 선수 · 공 대역 (검수용). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 진짜 Chars 가 서면 만들지 않는다. 캡슐 열(팀 색) + 공 하나, 그리기 둘.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';

const P = BALANCE.player || { radius: 0.4, height: 1.8 };

/** → { group, sync(match, alpha) } */
export function buildProxies() {
  const group = new THREE.Group();
  group.name = 'devProxies';
  const r = P.radius || 0.4, h = P.height || 1.8;
  const body = new THREE.CapsuleGeometry(r * 0.8, h - r * 1.6, 4, 10).translate(0, h / 2, 0);
  const players = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 10);
  players.castShadow = true;
  players.frustumCulled = false;
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
  ball.castShadow = true;
  group.add(players, ball);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  let colored = null;
  const lerp = (a, b, t) => a + (b - a) * t;
  return {
    group,
    sync(match, alpha = 1) {
      if (!match || !match.players) { group.visible = false; return; }
      group.visible = true;
      if (colored !== match) {
        colored = match;
        match.players.forEach((pl, i) => {
          const t = match.teams && match.teams[pl.team];
          c.set((t && t.colors && t.colors.primary) || (pl.team ? '#D84A3A' : '#3A6FD8'));
          if (pl.isGK) c.lerp(new THREE.Color('#FFD84A'), 0.5);
          players.setColorAt(i, c);
        });
        if (players.instanceColor) players.instanceColor.needsUpdate = true;
      }
      for (let i = 0; i < 10; i++) {
        const pl = match.players[i];
        if (!pl) { m.makeScale(0, 0, 0); players.setMatrixAt(i, m); continue; }
        const tp = pl.tp;
        p.set(tp ? pl.x : lerp(pl.px ?? pl.x, pl.x, alpha), pl.y || 0, tp ? pl.z : lerp(pl.pz ?? pl.z, pl.z, alpha));
        q.setFromAxisAngle(up, pl.yaw || 0);
        players.setMatrixAt(i, m.compose(p, q, s));
      }
      players.instanceMatrix.needsUpdate = true;
      const b = match.ball;
      if (b) {
        ball.visible = !b.hidden;
        ball.position.set(lerp(b.px ?? b.x, b.x, alpha), lerp(b.py ?? b.y, b.y, alpha), lerp(b.pz ?? b.z, b.z, alpha));
        ball.scale.setScalar(b.scale || 1);
      }
    },
  };
}
