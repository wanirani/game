// 풍운축구 animlib: 산 원본 액션 "전체"를 판으로 찍는다 — 자를 곳을 정하기 전에 보는 것. tools/animlib/README.md
//   node tools/animlib/rawsheet.mjs <번호[,번호…] | all> [--step=0.13] [--xz=auto|keep] [--from=초 --to=초] [--cols=9] [--w=170 --h=210] [--yaw=35] [--dist=4.6]
// 하는 일: .work/_clips/<번호>/raw.json 을 자르지 않고(또는 --from/--to 구간만) 클립 raw_<번호> 로 만들어 시험용 라이브러리
//   tools/pipeline/.work/_rawlib/ 에 짓고(assets/clips 는 건드리지 않는다), shot.mjs 로 칸 간격 step 초의 판을 찍는다.
//   → tools/pipeline/.work/_sheets/raw/raw_<번호>.png   (윗줄들 = 비스듬한 앞, 아랫줄들 = 옆. 칸 아래 글자 = 원본의 시각)
// --xz=auto(기본) 는 느린 수평 이동을 빼서 멀리 가는 동작도 칸 안에서 자세가 보이게 한다. 이동량은 extract.mjs 가 찍는 hint 에 있다.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as C from './core.mjs';

const { args, opt } = C.opts();
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(C.DIRS.work, '_rawlib'), OUT = path.join(C.DIRS.sheets, 'raw');
const ids = !args[0] || args[0] === 'all'
  ? fs.readdirSync(C.DIRS.raw).filter((d) => /^\d+$/.test(d) && fs.existsSync(path.join(C.DIRS.raw, d, 'raw.json'))).sort((a, b) => a - b)
  : args[0].split(',');
if (!ids.length) { console.error('raw.json 이 없습니다 — extract.mjs 를 먼저'); process.exit(1); }

// 시험용 라이브러리: 옛 묶음 하나(기준 뼈대)만 든 index
fs.mkdirSync(LIB, { recursive: true });
const real = C.readJSON(path.join(C.HK, 'assets/clips/index.json'));
const g0 = real.groups.find((g) => g.g === 'locomotion') ?? real.groups[0];
fs.copyFileSync(path.join(C.HK, 'assets/clips', g0.file), path.join(LIB, g0.file));
fs.writeFileSync(path.join(LIB, 'index.json'), JSON.stringify({ ...real, groups: [g0], clips: real.clips.filter((c) => c.g === g0.g && !c.alias && !c.mirror), ext: undefined }));

const step = Number(opt.step ?? 0.13), clips = {}, byN = new Map();
for (const id of ids) {
  const j = C.readJSON(path.join(C.DIRS.raw, String(id), 'raw.json'), null); if (!j) { console.error(`${id}: raw.json 없음`); continue; }
  const a = Number(opt.from ?? 0), b = Math.min(j.dur, Number(opt.to ?? j.dur));
  clips['raw_' + id] = { g: 'emote', id: Number(id), kind: 'story', cut: [a, b], xz: opt.xz ?? 'auto', noAuto: true, _off: a };
  const n = Math.max(8, Math.min(36, Math.round((b - a) / step) + 1));
  byN.set(n, [...(byN.get(n) ?? []), 'raw_' + id]);
  const h = j.hint ?? {};
  console.log(`raw_${id}  ${j.name}  ${j.dur}초${a || b < j.dur ? ` (구간 ${a}–${b})` : ''}  칸 ${n}  순이동 ${h.travel?.join(', ')} m  골반 ${h.hipY?.join('–')} m`);
}
const ovFile = path.join(LIB, 'overrides.raw.json');
fs.writeFileSync(ovFile, JSON.stringify({ clips }, null, 1));
const env = { ...process.env, ANIMLIB_CLIPS: LIB };
const run = (script, a) => spawnSync(process.execPath, [path.join(HERE, script), ...a], { env, cwd: C.HK, encoding: 'utf8' });
const b = run('build.mjs', ['--no-extract', '--quiet', '--plan=' + path.join(LIB, 'no_plan.json'), '--overrides=' + ovFile]);
if (b.status !== 0) { console.error(b.stdout, b.stderr); process.exit(1); }
let bad = 0;
for (const [n, names] of byN) {
  const r = run('shot.mjs', ['clip', names.join(','), '--lib=' + LIB, '--out=' + OUT, '--n=' + n, '--cols=' + (opt.cols ?? Math.min(n, 9)), '--w=' + (opt.w ?? 170), '--h=' + (opt.h ?? 210), '--yaw=' + (opt.yaw ?? 35), '--dist=' + (opt.dist ?? 4.6), '--t0=' + Number(opt.from ?? 0)]);
  process.stdout.write(r.stdout.split('\n').filter((l) => l && !/^NO ERRORS/.test(l)).join('\n') + '\n');
  if (r.status !== 0) { bad++; console.error(r.stderr); }
}
process.exit(bad ? 1 : 0);
