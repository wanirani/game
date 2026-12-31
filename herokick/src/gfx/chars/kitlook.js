// src/gfx/chars/kitlook.js — 산 유니폼의 색과 진하기 (docs/SHOP_SPEC.md 3.3). 담당 gfx-chars. 순수 함수뿐이라 node 와 화면(ui)도 부른다.
//# allFunctionsCalledOnLoad
//   kitLook(id, P, S) → { P, G 무늬 밑의 옷감, A 둘째 색의 자리, T 옷감보다 조금 짙거나 옅은 색, k 진하기 0–1, see 멀리서 보이는 만큼, lite 무늬 없이 깃과 상표만, shift 앞면의 평균색이 움직이는 크기 }
//   kitLite(id, colors) → 이 구단에서는 깃과 상표만 바뀌는가 (글 career.gear.kitLite). colors = 구단의 [첫 색, 둘째 색]
// 앞면의 평균색이 민무늬에서 KIT_LOOK.limit 넘게 움직이면 두 팀이 헷갈린다. 무늬마다 색이 차지하는 넓이(COVER)를 알고 있으므로,
// 넘칠 구단에서는 무늬의 진하기를 그만큼만 낮춘다. 낮춘 무늬가 보이지 않을 만큼 옅어지면(FAINT) 깃과 상표만 남긴다.

import { KIT_LOOK } from '../../data/career/gear.js';
import { kitPaint } from './generic_paint.js';

const rgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
const luma = (h) => { const c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };

/** 둘째 색의 가장 맑은 빛깔: 흰 옷에 섞어도 잿빛이 되지 않는다. 빛깔이 없는 색(검정 · 회색)이면 null */
const pure = (S) => { const c = rgb(S), m = Math.max(...c), n = Math.min(...c); return m - n < 40 ? null : hex(c.map((v) => ((v - n * 0.85) / (m - n * 0.85)) * 255)); };
/** 흰 천인가 (천으로 칠할 때 조금 어두워진 흰색까지) */
const pale = (P) => { const c = rgb(P); return luma(P) > 0.74 && Math.max(...c) - Math.min(...c) < 40; };
/** 주황 · 노랑: 흰색을 섞으면 살색처럼 보이므로 볕의 색으로 밝히는 길을 먼저 본다 */
const SUN = '#ffeb8c';
const warm = (P) => { const c = rgb(P); return c[0] > 200 && c[1] > c[0] * 0.35 && c[2] < c[0] * 0.6; };
/** 옷감에서 옮긴 색: 어두운 옷은 밝게, 밝은 옷은 어둡게 (t = 옮기는 몫). 흰 옷은 잿빛 대신 둘째 색의 맑은 빛깔로 물들인다: 얼룩이 아니라 무늬로 보인다 */
export const tone = (P, t, S, way = 0) => { const c = S && pale(P) && pure(S); return c ? mix(P, c, t * (1.1 + 0.9 * luma(c))) : mix(P, way === 2 ? SUN : (luma(P) < 0.5) !== (way === 1) ? '#ffffff' : '#000000', t); };

/** 무늬마다: a 둘째 색이 덮는 앞면의 몫 · t 옮긴 색이 덮는 몫 · deep 가장 진할 때의 옮기는 몫 · half 둘째 색을 섞는 몫 (tools/career/gear_shots.mjs 의 color 가 그린 그림을 재어 맞춘다) */
export const COVER = Object.freeze({
  kt_polo: { a: 0.012, t: 0, deep: 0, half: 1 },
  kt_pop: { a: 0.112, t: 0.23, deep: 0.24, half: 0.72 },
  kt_burst: { a: 0.146, t: 0.352, deep: 0.26, half: 1 },
  kt_grid: { a: 0.122, t: 0.18, deep: 0.26, half: 1 },
  kt_half: { a: 0.044, t: 0.478, deep: 0.26, half: 1 },
  kt_lux: { a: 0, t: 0.29, deep: 0.32, half: 1 },
});
const AIM = KIT_LOOK.limit - 0.012;      // 재는 법의 어긋남(주름 · 가장자리)만큼 안쪽을 겨눈다
const FAINT = 0.3;
const BEND = 0.075;                      // 무늬가 옮긴 평균을 옷감이 되돌리는 한도. 이만큼은 눈에 띄지 않는다

/** 진하기 k 일 때의 색들과 남는 이동. 넘칠 때는 넓은 자리(T)가 먼저 옅어지고 줄(A)은 천천히 옅어진다: 멀리서 읽히는 것은 줄이다. 무늬가 밝아진 만큼 옷감을 조금 어둡게(또는 그 반대로) 하면 멀리서 본 색은 구단의 색 그대로이고 무늬만 또렷하다 */
function at(P, C, k, A1, S, way) {
  const p = rgb(P), A = mix(P, A1, 1 - 0.62 * (1 - k)), T = tone(P, C.deep * k, S, way), a = rgb(A), t = rgb(T), left = 1 - C.a - C.t;
  const sum = p.map((v, i) => C.a * (a[i] - v) + C.t * (t[i] - v)), want = sum.map((v) => -v / left), far = Math.hypot(...want) / 255 / Math.sqrt(3), cut = far > BEND ? BEND / far : 1;
  const g = p.map((v, i) => Math.max(0, Math.min(255, v + want[i] * cut)));
  return { A, T, G: hex(g), shift: Math.hypot(...p.map((v, i) => sum[i] + left * (g[i] - v))) / 255 / Math.sqrt(3) };
}

/** 멀리서 보이는 만큼: 줄과 넓은 자리가 옷감과 얼마나 다른가 */
const SEE = Object.freeze({ a: 0.5, t: 1 });
const gap = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 441; };

/** G = 무늬 밑의 옷감 */
export function kitLook(id, P, S) {
  const C = COVER[id];
  if (!C) return null;
  const A1 = mix(P, S, C.half);
  // 밝고 맑은 옷감(주황 · 노랑)은 더 밝아질 수 없어 어두운 줄과 어두운 자리를 함께 이기지 못한다. 넓은 자리를 거꾸로 밝게 하면 줄과 서로 지운다: 그 길들 가운데 멀리서 가장 또렷한 쪽
  let best = null;
  for (const way of pale(P) ? [0] : warm(P) ? [0, 1, 2] : [0, 1]) {
    let k = 1, R = at(P, C, 1, A1, S, way);
    if (R.shift > AIM) { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (at(P, C, m, A1, S, way).shift > AIM) hi = m; else lo = m; } k = lo; R = at(P, C, k, A1, S, way); }
    const see = SEE.a * gap(R.A, R.G) + SEE.t * gap(R.T, R.G) - (way === 1 ? (warm(P) ? 0.12 : 0.03) : 0);
    if (!best || see > best.see) best = { see, k, R };
  }
  const { k, R } = best, lite = k < FAINT;
  return { P, A: R.A, T: R.T, G: lite ? P : R.G, k, lite, see: best.see, shift: lite ? 0 : R.shift };
}

export function kitLite(id, colors) {
  if (!colors || !colors[0]) return false;
  const c = kitPaint({ primary: colors[0], secondary: colors[1] || colors[0] }), K = kitLook(id, c.P, c.trim);      // 몸에 칠하는 그 색으로 셈한다
  return !!K && K.lite;
}
