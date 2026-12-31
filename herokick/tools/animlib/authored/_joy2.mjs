// joy2 묶음이 함께 쓰는 재료 (이 파일은 클립을 만들지 않는다)
// go = 게임이 몸을 앞으로 옮기는 빠르기 [[초, m/s] …]. 클립의 sim 과 같은 표를 index 에도 적어, src/gfx/chars/joy.js 가 그대로 옮긴다 (발이 미끄러지지 않는다)
export const GO = [[0, 2.6], [0.2, 2.3], [0.35, 2.0], [0.5, 1.15], [0.65, 0.85], [0.8, 0.5], [0.95, 0.25], [1.1, 0]];
/** 달려와 서는 녹화: 0.24 오른발 · 0.60 왼발. d 초까지 선다 */
export const stop = (d) => ({ take: 'stop_a', cut: [0.5, 1.95], warp: [[0.5, 0], [1.42, 0.92], [1.94, d]] });
/** 서는 발: 오른발은 녹화의 자리에, 마지막 왼발은 옆으로 x (m) 벌려 디디고 발끝을 yaw 만큼 연다 */
export const feet = (d, x = 0.15, yaw = 18, from = 0.62) => [{ at: 'footR', lock: [0.4, d], ease: [0.2, 0.1] }, { at: 'footL', lock: [from, d], pos: [x, null], yaw, ease: [0.18, 0.1] }];
export const PH = 0.76;                 // 이 클립들의 첫 자세 = 달리는 고리(joy_run_*)의 이 자리(0 … 1)
/** 서서 버티는 동안에도 숨을 쉬고 무게를 옮기고 고개를 돌린다: 거의 같은 값 사이가 0.8초 넘게 비면 그 사이에 작은 흔들림을 넣는다 */
const SWAY = { rootX: [0.045, 0], spineLean: [4.5, 0.25], spineBend: [3.4, 0.5], spineTwist: [6, 0.1], neckTwist: [12, 0.35], neckBend: [5, 0.6], neckLean: [4, 0.2] };
const near = { rootX: 0.03, spineLean: 5, spineBend: 5, spineTwist: 6, neckTwist: 8, neckBend: 6, neckLean: 5 };
const still = (tr, amp, ph, ok, dt = 0.42) => {
  const out = [];
  for (let i = 0; i < tr.length; i++) {
    out.push(tr[i]); const a = tr[i], b = tr[i + 1]; if (!b || a[1] === null || b[1] === null || b[0] - a[0] < 0.8 || a[2] || b[2]) continue;
    const x = Number(a[1]), y = Number(b[1]), rel = typeof a[1] === 'string'; if (!(Math.abs(y - x) <= ok) || rel !== (typeof b[1] === 'string')) continue;
    const n = Math.max(2, Math.round((b[0] - a[0]) / dt));
    for (let k = 1; k < n; k++) { const u = k / n, v = x + (y - x) * u + amp * Math.sin(2 * Math.PI * (ph + k * 0.31)) * Math.min(1, 2 * u, 2 - 2 * u + 0.4); out.push([+(a[0] + (b[0] - a[0]) * u).toFixed(3), rel ? (v < 0 ? '-' : '+') + Math.abs(v).toFixed(4) : +v.toFixed(2)]); }
  }
  return out;
};
const armStill = (tr, sg) => {
  const out = [];
  for (let i = 0; i < tr.length; i++) {
    out.push(tr[i]); const a = tr[i], b = tr[i + 1]; if (!b || !a[1] || !b[1] || b[0] - a[0] < 0.8 || Math.abs(a[1].raise - b[1].raise) > 12 || Math.abs(a[1].bend - b[1].bend) > 16) continue;
    const n = Math.max(2, Math.round((b[0] - a[0]) / 0.46));
    for (let k = 1; k < n; k++) { const u = k / n, w = Math.sin(2 * Math.PI * (0.31 * k + (sg > 0 ? 0.1 : 0.32))); out.push([+(a[0] + (b[0] - a[0]) * u).toFixed(3), { ...a[1], raise: a[1].raise + (b[1].raise - a[1].raise) * u + 7 * w, bend: Math.max(4, a[1].bend + (b[1].bend - a[1].bend) * u - 9 * w) }]); }
  }
  return out;
};
export const alive = (o) => {
  if (!o.keys) return o;
  const keys = { ...o.keys }; for (const k in SWAY) if (Array.isArray(keys[k])) keys[k] = still(keys[k], SWAY[k][0], SWAY[k][1], near[k]);
  const arms = o.arms && { ...o.arms }; if (arms) for (const k in arms) if (Array.isArray(arms[k])) { if (k === 'both') { arms.R = armStill(arms.both, 1); arms.L = armStill(arms.both, -1); delete arms.both; } else arms[k] = armStill(arms[k], k === 'R' ? 1 : -1); }
  return { ...o, keys, ...(arms ? { arms } : {}) };
};
/** 달려와 서서 하는 세리머니 한 줄 */
export const act = (n, use, d, { st = [], goals = [], keys = {}, meta = {}, ...o }) => alive({
  n, g: 'joy2', kind: 'emote', use, base: stop(d), sim: GO, noEv: ['swing'], ...o,
  goals: [...(st ? feet(d, ...st) : []), ...goals], keys: { ...(st ? { rootY: [[0.5, null], [0.9, `-${(0.004 + (st[0] ?? 0.15) * 0.08).toFixed(3)}`], [d, `-${(0.004 + (st[0] ?? 0.15) * 0.08).toFixed(3)}`]] } : {}), ...keys }, meta: { go: GO, ph: PH, ...meta }, mirror: n + '_l',
});
export default [];
