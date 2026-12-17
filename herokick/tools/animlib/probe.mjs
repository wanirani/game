// 풍운축구 animlib: 원본(raw.json)의 프레임별 숫자를 찍는다 — 자를 곳 · 접촉 시각을 눈으로 본 판과 맞춰 볼 때. tools/animlib/README.md
//   node tools/animlib/probe.mjs <번호> [--limbs=footR,handL,…] [--from=초 --to=초] [--step=프레임(기본 2)] [--xz=keep|auto]
// 찍는 것 (기준 몸, m): 시각 · 골반 [x y z] · 골반이 +Z 에서 돌아선 각(도) · 두 발바닥 높이(서 있을 때보다) · 부위마다 자리 [x y z] 와 빠르기 m/s
import path from 'node:path';
import * as C from './core.mjs';
import { refRig } from './extract.mjs';

const { args, opt } = C.opts();
const id = args[0]; if (!id) { console.error('usage: probe.mjs <번호> [--limbs=footR,footL,handR,handL,head] [--from= --to=] [--step=2] [--xz=keep]'); process.exit(2); }
const j = C.readJSON(path.join(C.DIRS.raw, String(id), 'raw.json'), null); if (!j) { console.error('raw.json 없음: ' + id); process.exit(1); }
const F = C.framesFromJSON(j), ref = refRig().rig;
C.fixRoot(F, opt.xz ?? 'keep');
const J = C.fk(F, ref), limbs = (opt.limbs ?? 'footR,footL,handR,handL').split(','), step = Number(opt.step ?? 2);
const a = Math.max(0, Math.round(Number(opt.from ?? 0) / F.dt)), b = Math.min(F.n - 1, Math.round(Number(opt.to ?? 1e9) / F.dt));
const hL = C.soleHeight(J, F.n, 'L'), hR = C.soleHeight(J, F.n, 'R');
const tr = limbs.map((l) => ({ l, pos: C.limbTrack(J, l), ...C.velocity(C.limbTrack(J, l), F.n, F.dt) }));
const f2 = (v) => (v >= 0 ? ' ' : '') + v.toFixed(2);
// 골반이 보는 방향: 두 넓적다리 뿌리를 잇는 선(왼쪽 − 오른쪽 = +x 가 정면일 때)의 수평 회전
const yaw = (k) => { const dx = J.uplegL[k * 3] - J.uplegR[k * 3], dz = J.uplegL[k * 3 + 2] - J.uplegR[k * 3 + 2]; return Math.round((Math.atan2(-dz, dx) * 180) / Math.PI); };
console.log(`${id} ${j.name} · ${j.dur}초 · hint ${JSON.stringify(j.hint)}`);
console.log('   t   | hips x    y     z   yaw | soleL soleR | ' + limbs.map((l) => `${l}: x     y     z    spd`.padEnd(30)).join('| '));
for (let k = a; k <= b; k += step) {
  console.log(`${(k * F.dt).toFixed(2).padStart(6)} | ${f2(J.hips[k * 3])} ${f2(J.hips[k * 3 + 1])} ${f2(J.hips[k * 3 + 2])} ${String(yaw(k)).padStart(4)} | ${f2(hL[k])} ${f2(hR[k])} | ` +
    tr.map((t) => `${f2(t.pos[k * 3])} ${f2(t.pos[k * 3 + 1])} ${f2(t.pos[k * 3 + 2])} ${t.s[k].toFixed(1).padStart(5)}`.padEnd(30)).join('| '));
}
