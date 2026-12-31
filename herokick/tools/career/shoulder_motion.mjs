// tools/career/shoulder_motion.mjs — 움직이는 어깨의 판정. 순수한 셈: 프레임마다 적은 뼈의 자리에서 팔 · 어깨뼈 · 머리와의 사이를 잰다. 담당 tools.
//   한 프레임 f = { p: { 뼈: [x, y, z] 세계 m }, chest · head: 쉬는 자세에서 세계로 돈 양 [x, y, z, w], cut: 앞 프레임과 이어지지 않음 }
//   rest = { 뼈: [x, y, z] } 쉬는 자세 (크기 1), k = 몸의 크기 배수
//   rowsOf(F, rest, k) → 팔마다 프레임마다의 값 · judge(rows, { still }) → 어긴 것 [{ what, side, at, n, v }]
// 값 (도, m): lift 위팔을 든 각(가슴 기준, 0 내림 · 90 수평) · up 어깨뼈가 올라온 각 · need 사람이면 올라와 있을 각 · fore 어깨뼈가 앞으로 간 각
//   behind 아래팔 · 손이 머리나 목의 뒤에 있는 깊이 · inside 머리 · 목 속에 든 깊이 · trunk 몸통 속에 든 깊이 · back 위팔이 사람의 한계보다 더 등 뒤로 간 각 · step 위팔이 한 프레임에 돈 각 · jump 그 빠르기가 한 프레임에 바뀐 양
import { pastBack } from './shoulder_shape.mjs';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.sqrt(dot(a, a)), un = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rot = (q, v) => { const t = cross(q, v), u = [2 * t[0], 2 * t[1], 2 * t[2]], w = cross(q, u); return [v[0] + q[3] * u[0] + w[0], v[1] + q[3] * u[1] + w[1], v[2] + q[3] * u[2] + w[2]]; }, inv = (q) => [-q[0], -q[1], -q[2], q[3]], R2D = 180 / Math.PI, cl = (x) => Math.max(-1, Math.min(1, x));

/** 사람의 어깨뼈: 팔이 30도를 넘으면 그 위의 0.19 만큼 올라온다 (30도까지) */
export const needOf = (lift) => Math.max(0, Math.min(30, (lift - 30) * 0.19));
/** 넘으면 틀림. [값, 이어지는 프레임] */
export const MOTION = Object.freeze({
  lag: [0.6, 5],            // 어깨뼈가 사람의 0.6 배에 못 미친 채 (3도는 봐준다)
  over: [45, 4],            // 어깨뼈가 사람이 올릴 수 있는 것(30~40도)보다 높이: 어깨가 귀를 덮는다
  behind: [0.05, 3],        // 아래팔 · 손의 가운데 줄이 머리 · 목 뒤로 5 cm 넘게
  inside: [0.03, 3],        // 머리 · 목 속으로 3 cm 넘게
  trunk: [0.045, 4],        // 몸통 속으로 4.5 cm 넘게
  high: [100, 4],           // 팔을 드는 동작이 아닌데 팔꿈치가 어깨 위로 (차는 순간의 균형 팔은 125도까지)
  back: [4, 4],             // 위팔이 사람이 갈 수 있는 것보다 4도 넘게 등 뒤로
  jump: [30, 1],            // 한 프레임에 빠르기가 30도 넘게 바뀜
});

const oval = (x, z, a, b) => { const r = Math.sqrt((x / a) ** 2 + (z / b) ** 2); return r >= 1 ? 0 : (1 - r) * Math.min(a, b); };
export function rowsOf(F, rest, k = 1) {
  const out = { L: [], R: [] }, big = len(sub(rest.forearmL, rest.armL)) / 0.229;                 // 일반 선수의 위팔 = 1
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? 1 : -1, c0 = un(sub(rest['arm' + s], rest['shoulder' + s])), rows = out[s]; let d0 = null, v0 = null;
    for (const f of F) {
      const ci = inv(f.chest), hi = inv(f.head), p = f.p, S = p['arm' + s], E = p['forearm' + s], H = p['hand' + s], d = un(rot(ci, sub(E, S))), fo = un(sub(H, E)), c = un(rot(ci, sub(S, p['shoulder' + s])));
      const lift = Math.acos(cl(-d[1])) * R2D, up = (Math.asin(cl(c[1])) - Math.asin(cl(c0[1]))) * R2D, fore = (Math.atan2(c[2], m * c[0]) - Math.atan2(c0[2], m * c0[0])) * R2D;
      const tip = [0, 1, 2].map((i) => H[i] + fo[i] * 0.11 * k * big); let behind = 0, inside = 0, trunk = 0;
      for (let i = 0; i <= 9; i++) {
        const P = i <= 6 ? lerp(E, H, i / 6) : lerp(H, tip, (i - 6) / 3), a = rot(hi, sub(P, p.head)).map((v) => v / k / big), b = rot(ci, sub(P, p.spine2)).map((v) => v / k / big);
        if (a[1] > -0.1 && a[1] < 0.24 && a[2] < 0) behind = Math.max(behind, Math.min(0.12 - Math.abs(a[0]), -a[2] - 0.01));
        const h = (a[1] - 0.11) / 0.12; if (h > -1 && h < 1) { const r = Math.sqrt(1 - h * h); inside = Math.max(inside, oval(a[0], a[2] - 0.01, 0.075 * r + 0.015, 0.095 * r + 0.015)); }
        if (a[1] <= 0.02 && a[1] > -0.09) inside = Math.max(inside, oval(a[0], a[2] + 0.01, 0.065, 0.065));
        if (i > 1 && b[1] < 0.03 && b[1] > -0.34) trunk = Math.max(trunk, oval(b[0], b[2] + 0.005, 0.15, 0.105));
      }
      let step = 0, jump = 0; const v = d0 && !f.cut ? cross(d0, d) : null;
      if (v) { const l = len(v), w = Math.atan2(l, dot(d0, d)) * R2D, q = l > 1e-7 ? v.map((x) => x * w / l) : [0, 0, 0]; step = w; if (v0) jump = len(sub(q, v0)); v0 = q; } else v0 = null;
      d0 = d; rows.push({ back: pastBack(d, lift), lift, up, need: needOf(lift), fore, behind, inside, trunk, step, jump, d });
    }
  }
  return out;
}

/** 이어진 프레임에서 어긴 것. body = 일반 선수의 몸통(영웅은 갑옷과 허리가 저마다라 몸통 속을 재지 않는다), raise = 팔을 드는 동작(환호 · 머리받기 · 문지기)이라 팔꿈치가 어깨 위로 가도 된다 */
export function judge(rows, { raise = () => true, kick = () => false, skip = () => false, body = true } = {}) {
  const bad = [], M = MOTION;
  for (const s of ['L', 'R']) {
    const R = rows[s], run = (what, on, val) => { const [, n] = M[what === '어깨뼈' ? 'lag' : what]; let c = 0, best = null, at = 0; for (let i = 0; i <= R.length; i++) { const r = R[i]; if (r && !skip(i) && on(r, i)) { if (!c++) best = null; const v = val(r); if (!best || v > best.v) { best = { v, r }; at = i; } } else { if (c >= n) bad.push({ what, side: s, at, n: c, v: best.v, r: best.r }); c = 0; } } };
    run('어깨뼈', (r) => r.lift > 60 && r.up < M.lag[0] * r.need - 3 * Math.min(1, (120 - Math.min(120, r.lift)) / 60), (r) => r.need - r.up);
    run('over', (r) => r.up > M.over[0], (r) => r.up);
    run('behind', (r) => r.behind > M.behind[0], (r) => r.behind);
    run('inside', (r) => r.inside > M.inside[0], (r) => r.inside);
    run('trunk', (r) => body && r.trunk > M.trunk[0], (r) => r.trunk);
    run('back', (r) => r.back > M.back[0], (r) => r.back);
    run('high', (r, i) => !raise(i) && r.lift > M.high[0] + (kick(i) ? 25 : 0), (r) => r.lift);
    run('jump', (r) => r.jump > M.jump[0], (r) => r.jump);
  }
  return bad;
}
const SAY = { over: (b) => `어깨뼈가 ${b.v.toFixed(0)}도까지 솟는다 (사람은 30~40도)`, 어깨뼈: (b) => `팔을 ${b.r.lift.toFixed(0)}도 드는데 어깨뼈는 ${b.r.up.toFixed(0)}도 (사람 ${b.r.need.toFixed(0)}도)`, behind: (b) => `아래팔이 머리 · 목 뒤로 ${(b.v * 100).toFixed(0)} cm`, inside: (b) => `아래팔이 머리 · 목 속으로 ${(b.v * 100).toFixed(0)} cm`, trunk: (b) => `아래팔이 몸통 속으로 ${(b.v * 100).toFixed(0)} cm`, high: (b) => `드는 동작이 아닌데 위팔이 ${b.v.toFixed(0)}도`, back: (b) => `위팔(${b.r.lift.toFixed(0)}도)이 사람의 한계보다 ${b.v.toFixed(0)}도 더 등 뒤로`, jump: (b) => `한 프레임에 위팔의 빠르기가 ${b.v.toFixed(0)}도 바뀜` };
export const say = (b) => `${b.side === 'L' ? '왼팔' : '오른팔'} ${b.at}번째 ${SAY[b.what](b)}${b.n > 1 ? ` · 이어서 ${b.n}프레임` : ''}`;
