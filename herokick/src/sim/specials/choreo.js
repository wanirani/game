// src/sim/specials/choreo.js — 발동 동작 표와 준비 동작 동안의 몸 · 공의 자리 (ARCHITECTURE 14.5절 (가), 10.2절 launch).
//# allFunctionsCalledOnLoad
//
// 정본은 BALANCE.special.choreo 다 (20.14절). 여기서는 그 표를 CHOREO 로 내보내고, 14.5절의 식을 그대로 옮긴
// 두 함수를 둔다 — launchSetup (준비 동작의 길이 · 슬로 배율) 과 launchPose (준비 동작의 진행 v 에서 선수 · 공의 자리).
// 난수를 쓰지 않는다: 같은 필살기는 언제나 같은 길로 뜬다.

import { BALANCE } from '../../data/index.js';
import { clamp, lerp, smoothstep } from '../../core/math.js';

export const CHOREO = BALANCE.special.choreo;

const SP = BALANCE.special;
const F = BALANCE.field;
const PR = BALANCE.player.radius;
const BR = BALANCE.ball.radius;
const FALLBACK_LAUNCH = 'volley';

/** 발동 동작의 표 한 줄 (없는 이름이면 volley). */
export function launchDef(name) {
  return CHOREO.launch[name] || CHOREO.launch[FALLBACK_LAUNCH];
}

/**
 * 14.5절: W = round(windup × (궁극기 ? windupScale : 1)), L = lead + (궁극기 ? ultPre : 0),
 * slow = clamp(W / L, 0.25, 1), ultPre(비율) = 궁극기 ? CHOREO.ultPre / L : 0.
 */
export function launchSetup(archetype, launchName, ultimate) {
  const def = launchDef(launchName);
  const base = SP.shot[archetype] ? SP.shot[archetype].windup : 20;
  const W = Math.max(1, Math.round(base * (ultimate ? SP.ultimate.windupScale : 1)));
  const L = def.lead + (ultimate ? CHOREO.ultPre : 0);
  return {
    W, L, def,
    slow: clamp(W / L, 0.25, 1),
    pre: def.pre,
    ultPre: ultimate ? CHOREO.ultPre / L : 0,
  };
}

/** 선수의 자리를 경기장 안으로 (players.clampToField 와 같은 한계). */
function clampPlayerX(x) { const XL = F.halfLength - PR; return clamp(x, -XL, XL); }
function clampPlayerZ(z) { const ZL = F.halfWidth - PR; return clamp(z, -ZL, ZL); }

/**
 * st = { x0, z0, fx, fz, launch, ultPre, P0:{x,y,z} } — 준비 동작이 시작될 때 정한 값.
 * u = stateTick / W. out = { px, pz, bx, by, bz, cx, cy, cz, v } 를 채운다:
 *   px, pz  선수의 자리(v)     bx, by, bz  공의 자리     cx, cy, cz  차는 점 Pc (20.1절의 공 영역 안으로 자른 값)
 */
export function launchPose(st, u, out) {
  const def = launchDef(st.launch);
  const fx = st.fx; const fz = st.fz;
  const lx = fz; const lz = -fx;                          // l = (f.z, 0, −f.x) — 왼쪽
  const v = st.ultPre > 0 ? clamp((u - st.ultPre) / (1 - st.ultPre), 0, 1) : clamp(u, 0, 1);
  const adv = def.advance * smoothstep(def.pre, 1, v);
  out.px = clampPlayerX(st.x0 + fx * adv);
  out.pz = clampPlayerZ(st.z0 + fz * adv);
  // 차는 점: 실제로 멈춘 자리(1)에서 잰다 (20.5절)
  const ex = clampPlayerX(st.x0 + fx * def.advance);
  const ez = clampPlayerZ(st.z0 + fz * def.advance);
  const at = def.at;
  const r = BR;
  out.cx = clamp(ex + lx * at[0] + fx * at[2], -(F.halfLength - r), F.halfLength - r);
  out.cy = Math.max(r, at[1]);
  out.cz = clamp(ez + lz * at[0] + fz * at[2], -(F.halfWidth - r), F.halfWidth - r);
  out.v = v;
  const P0 = st.P0;
  if (st.ultPre > 0 && u < st.ultPre) { out.bx = P0.x; out.by = P0.y; out.bz = P0.z; return out; }
  let w; let h = 0;
  switch (def.pop) {
    case 'high': w = smoothstep(0.10, 1, v); h = 0.6 * at[1]; break;
    case 'bounce': w = def.pre < 1 ? clamp((v - def.pre) / (1 - def.pre), 0, 1) : (v >= 1 ? 1 : 0); h = 0.5; break;
    case 'hover': {
      w = smoothstep(0.1, 0.5, v);
      out.bx = lerp(P0.x, out.cx, w); out.bz = lerp(P0.z, out.cz, w);
      out.by = lerp(P0.y, out.cy, w) + 0.05 * Math.sin(6 * Math.PI * v) * w;
      out.by = Math.max(r, out.by);
      return out;
    }
    case 'spiral': {
      w = smoothstep(0.1, 1, v);
      const k = 0.35 * Math.sin(Math.PI * w);
      const c = Math.cos(3 * Math.PI * w); const s = Math.sin(3 * Math.PI * w);
      out.bx = lerp(P0.x, out.cx, w) + (lx * c + fx * s) * k;
      out.bz = lerp(P0.z, out.cz, w) + (lz * c + fz * s) * k;
      out.by = Math.max(r, lerp(P0.y, out.cy, w));
      return out;
    }
    case 'pin': {
      const hx = out.px + fx * 0.6; const hy = 1.1; const hz = out.pz + fz * 0.6;
      if (v < 0.2) {
        const k = smoothstep(0, 0.2, v);
        out.bx = lerp(P0.x, hx, k); out.by = lerp(P0.y, hy, k); out.bz = lerp(P0.z, hz, k);
      } else if (v < 0.85) {
        out.bx = hx; out.bz = hz; out.by = hy + 0.06 * Math.sin((8 * Math.PI * (v - 0.2)) / 0.65);
      } else {
        const k = smoothstep(0.85, 1, v);
        out.bx = lerp(hx, out.cx, k); out.by = lerp(hy, out.cy, k); out.bz = lerp(hz, out.cz, k);
      }
      out.by = Math.max(r, out.by);
      return out;
    }
    default: w = smoothstep(0.15, 1, v); h = Math.max(0.3, 0.25 * at[1]); break;   // 'lob'
  }
  out.bx = lerp(P0.x, out.cx, w);
  out.bz = lerp(P0.z, out.cz, w);
  out.by = Math.max(r, lerp(P0.y, out.cy, w) + h * 4 * w * (1 - w));
  return out;
}
