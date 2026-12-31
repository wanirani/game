// src/gfx/stage/util.js — 경기장 조립에 두루 쓰는 작은 도우미 (색 · 난수 · 기하). 담당 gfx-stage.
//# allFunctionsCalledOnLoad

import * as THREE from '../three.js';
import { makeRng, rand } from '../../core/rng.js';

/** '#RRGGBB' → 선형 THREE.Color (sRGB 로 읽는다) */
export function col(hex) { return new THREE.Color(hex || '#ffffff'); }

/** HDR 색: 선형 색에 k 를 곱한다 (블룸 문턱 1.0 을 넘기려면 k > 1) */
export function hdr(hex, k) { return col(hex).multiplyScalar(k); }

/** 두 '#RRGGBB' 를 sRGB 공간에서 섞은 '#RRGGBB' */
export function mixHex(a, b, t) {
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  return '#' + ca.lerp(cb, t).getHexString();
}

/** '#RRGGBB' 를 밝게(k > 1) · 어둡게(k < 1) — sRGB 공간 */
export function shadeHex(hex, k) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l * k)));
  return '#' + c.getHexString();
}

/** 문자열 씨앗의 결정적 난수 → () => [0,1) */
export function seeded(seed) {
  const r = makeRng(seed, 'stage');
  return () => rand(r);
}

/** 선분 · 호를 납작한 띠(삼각형)로 쌓는 기하 조립기. y 는 고정 */
export function createStripBuilder(y) {
  const pos = [];
  const idx = [];
  function quad(ax, az, bx, bz, cx, cz, dx, dz) {
    const i = pos.length / 3;
    pos.push(ax, y, az, bx, y, bz, cx, y, cz, dx, y, dz);
    idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  }
  return {
    /** (x0,z0)→(x1,z1) 굵기 w 의 띠 */
    segment(x0, z0, x1, z1, w) {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * w * 0.5, nz = (dx / len) * w * 0.5;
      quad(x0 + nx, z0 + nz, x0 - nx, z0 - nz, x1 + nx, z1 + nz, x1 - nx, z1 - nz);
    },
    /** 중심 (cx,cz) 반지름 r 의 호 a0→a1 (라디안, x 축에서 z 쪽으로) */
    arc(cx, cz, r, a0, a1, w, seg = 48) {
      const n = Math.max(2, Math.ceil(seg * Math.abs(a1 - a0) / (Math.PI * 2)));
      const ri = r - w * 0.5, ro = r + w * 0.5;
      for (let k = 0; k < n; k++) {
        const t0 = a0 + ((a1 - a0) * k) / n, t1 = a0 + ((a1 - a0) * (k + 1)) / n;
        const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        quad(cx + c0 * ri, cz + s0 * ri, cx + c0 * ro, cz + s0 * ro, cx + c1 * ri, cz + s1 * ri, cx + c1 * ro, cz + s1 * ro);   // 윗면이 +Y 를 보게
      }
    },
    /** 채운 원 (점) */
    disc(cx, cz, r, seg = 16) {
      const c = pos.length / 3;
      pos.push(cx, y, cz);
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2;
        pos.push(cx + Math.cos(t) * r, y, cz + Math.sin(t) * r);
        if (k > 0) idx.push(c, c + k + 1, c + k);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const n = new Float32Array(pos.length);
      for (let i = 1; i < n.length; i += 3) n[i] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      return g;
    },
  };
}

/** 흰 점 하나: 무늬가 없는 재질도 무늬 있는 재질과 같은 셰이더 프로그램을 쓰게 한다 (프로그램 하나 = 짤 때의 멈칫 하나) */
let dot = null;
export function whiteDot() {
  if (!dot) { dot = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dot.name = 'white'; dot.colorSpace = THREE.SRGBColorSpace; dot.needsUpdate = true; }
  return dot;
}

/** 오브젝트 아래 메시의 그림자 설정 */
export function setShadows(obj, cast, receive) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = !!cast; o.receiveShadow = !!receive; }
  });
}

/** 캔버스를 만든다 (브라우저 전용 · 없으면 null) */
export function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0);
  c.height = Math.max(1, h | 0);
  return c;
}

/** 텍스처 메모리(MB): w × h × 4 × (밉맵이면 4/3) */
export function textureBytes(tex) {
  const img = tex && tex.image;
  if (!img) return 0;
  const w = img.width || img.videoWidth || 0, h = img.height || img.videoHeight || 0;
  return w * h * (img.depth || 1) * (tex.format === THREE.RedFormat ? 1 : tex.internalFormat === 'RGB565' ? 2 : 4) * (tex.generateMipmaps ? 4 / 3 : 1);
}
