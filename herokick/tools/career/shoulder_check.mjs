// tools/career/shoulder_check.mjs — 어깨 검사: 팔을 들고 뻗을 때 어깨가 사람의 어깨로 보이는가. 담당 tools (tools/career).
//   node tools/career/shoulder_check.mjs [part,…] [--root=나무] [--gate] [--list] [--json=파일]
//     shape   (node, 20초)      일반 선수의 몸(짧은 소매 · 긴 소매 × 마름 · 보통 · 큼)을 열여덟 자세로 들어 본다
//     live    (브라우저, 1분)   같은 자세를 게임의 코드로 움직인 몸으로. src/gfx/chars/shoulder.js 나 도우미 뼈가 있는 나무에서는 shape 대신 이것이 판정한다
//     room    (브라우저, 1분)   스타일 상점의 방: 서른다섯 가지의 모든 틱 — 어깨뼈가 따라오는가 · 팔이 머리 뒤나 속으로 가는가 · 튀는가, 팔을 든 틱의 모양
//     match   (브라우저, 1분)   진짜 경기 둘(동네 선수 · 영웅): 열 사람의 모든 틱
//     heroes  (node, 20초)      영웅 마흔의 몸: 눈이 볼 값의 표. shoulder_heroes.json(12.0 의 값)보다 나빠진 것만 틀림
//     self    (node, 15초)      검사의 검사: 사람은 통과하고, 일부러 망친 것(조인 고리 · 막 · 멈춘 어깨뼈 · 머리를 뚫는 아래팔 · 한 프레임 튐)은 걸리는가
//   part 를 빼면 shape(또는 live), room, match, heroes, self. 브라우저 쪽은 heavy.sh 로 부른다
//   PASS/FAIL  이름  잰 값      --gate: FAIL 이 하나라도 있으면 끝나는 값 1
// 재는 법은 shoulder_shape.mjs(모양) · shoulder_motion.mjs(움직임), 몸은 shoulder_body.mjs, 화면 안은 shoulder_page.js · shoulder_live.mjs, 사람은 shoulder_human.glb (shoulder_human.py)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ordinary, hero, heroIds, human, raise, follow } from './shoulder_body.mjs';
import { topo, ruler, measure, faults, DIRS, POSES, WAY } from './shoulder_shape.mjs';
import { rowsOf, judge, say } from './shoulder_motion.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), arg = (k, d) => { const a = process.argv.slice(2).find((x) => x === '--' + k || x.startsWith('--' + k + '=')); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : d; };
const ROOT = path.resolve(arg('root', path.resolve(HERE, '../..'))), LIST = !!arg('list', false), ONLY = (process.argv.slice(2).find((a) => !a.startsWith('--')) || '').split(',').filter(Boolean);
let pass = 0, fail = 0; const ALL = [];
export const ok = (on, name, detail) => { on ? pass++ : fail++; ALL.push({ on: !!on, name, detail }); console.log((on ? 'PASS  ' : 'FAIL  ') + name + '  ' + detail); return on; };
const f2 = (x) => x.toFixed(2);

/** 한 몸을 열여덟 자세로 → [{ lift, way, side, m, bad }] */
export function shapeOf(body, { poses = POSES, warp = null, sides = 'LR' } = {}) {
  const T = topo(body), R = Object.fromEntries([...sides].map((s) => [s, ruler(T, body.restJ, s)])), out = [];
  for (const [lift, way] of poses) { const pos = raise(body, lift, way); if (warp) warp(pos, body); const J = body.joints(); for (const s of sides) { const m = measure(T, pos, J, R[s], s); out.push({ lift, way, side: s, m, bad: faults(m, lift) }); } }
  return out;
}
const worst = (rows, k, big = false) => rows.reduce((a, r) => (!a || (big ? r.m[k] > a.m[k] : r.m[k] < a.m[k]) ? r : a), null);
const tell = (r) => `${r.lift}도 ${WAY[r.way]}`, up = (rows) => rows.filter((r) => r.lift > 55);
export const brief = (rows) => { const U = up(rows), a = worst(U, 'root'), b = worst(U, 'waist'), c = worst(rows, 'cap'), d = worst(U, 'edge', true); return `가장 가는 어깨 ${f2(a.m.root)} (${tell(a)}) · 잘록 ${f2(b.m.waist)} (${tell(b)}) · 둥근 덩어리 ${f2(c.m.cap)} (${tell(c)}) · 모서리 ${d.m.edge.toFixed(0)}도 (${tell(d)})`; };
/** 몸 하나의 줄: 통과면 한 줄, 아니면 어긴 자세마다 한 줄 (같은 칸은 --list 가 아니면 가장 나쁜 셋) */
export function reportShape(name, rows) {
  const bad = rows.filter((r) => r.bad.length); if (!bad.length) return ok(true, name, brief(rows));
  const by = new Map(); for (const r of bad) { const k = r.lift + r.way; if (!by.has(k) || by.get(k).bad.length < r.bad.length) by.set(k, r); }
  const L = [...by.values()].sort((a, b) => b.bad.length - a.bad.length || b.lift - a.lift);
  for (const r of LIST ? L : L.slice(0, 4)) ok(false, `${name} · 팔을 ${tell(r)}`, r.bad.map((x) => x[2]).join(' · '));
  if (!LIST && L.length > 4) console.log(`      ${name}: 어긴 자세 ${L.length}/${new Set(rows.map((r) => r.lift + r.way)).size}. 모두 보려면 --list`); return false;
}
const ownDrive = (root) => fs.existsSync(path.join(root, 'src/gfx/chars/shoulder.js'));

function shape() {
  const helpers = new Set();
  for (const long of [false, true]) for (const b of ['slim', 'normal', 'big']) {
    const body = ordinary(ROOT, b, long); for (const n of body.extra) helpers.add(n);
    reportShape(body.name, shapeOf(body));
  }
  return helpers;
}

function heroes() {
  const file = path.join(HERE, 'shoulder_heroes.json'), base = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null, now = {}; let worse = 0;
  for (const id of heroIds(ROOT)) {
    const rows = shapeOf(Object.assign(hero(ROOT, id), { many: true })), U = up(rows), q = (k, big) => +worst(U, k, big).m[k].toFixed(3), v = (now[id] = { root: q('root'), waist: q('waist'), cap: q('cap'), edge: q('edge', true), turned: q('turned', true), web: Math.round(worst(U, 'web', true).m.web), bad: new Set(rows.filter((r) => r.bad.some((x) => /root|waist|cap|web/.test(x[0]))).map((r) => r.lift + r.way)).size });
    const b = base && base[id], w = b ? [v.root < b.root - 0.06 && `가늘기 ${f2(b.root)} → ${f2(v.root)}`, v.waist < b.waist - 0.08 && `잘록 ${f2(b.waist)} → ${f2(v.waist)}`, v.cap < b.cap - 0.1 && `둥근 덩어리 ${f2(b.cap)} → ${f2(v.cap)}`, v.edge > b.edge + 20 && `모서리 ${b.edge.toFixed(0)} → ${v.edge.toFixed(0)}도`, v.web > b.web * 1.15 + 40 && `막 ${b.web} → ${v.web} cm²`].filter(Boolean) : [];
    if (w.length) { worse++; ok(false, `영웅 ${id} 이(가) 12.0 보다 나빠졌다`, w.join(' · ')); }
    if (LIST) console.log(`      ${id.padEnd(22)} ${brief(rows)} · 막 ${v.web} cm² · 어긴 자세 ${v.bad}/${POSES.length}`);
  }
  if (arg('write-base', false)) fs.writeFileSync(file, JSON.stringify(now, null, 1) + '\n');
  if (!worse) ok(!!base || !!arg('write-base', false), '영웅 마흔의 어깨가 12.0 보다 나빠지지 않았다', `${Object.keys(now).length}명 · 값은 --list`);
  return now;
}

// ───────────────────────── 검사의 검사 ─────────────────────────

/** 만들어 낸 움직임: 60틱에 걸쳐 두 팔을 옆으로 top 도까지. clav = 어깨뼈가 따라가는 몫, bend(u) = 팔꿈치 */
function swing({ top = 150, clav = 1, kink = null, through = false } = {}) {
  const b = ordinary(path.resolve(HERE, '../..')), F = [], I = [0, 0, 0, 1];
  for (let i = 0; i <= 60; i++) { const u = i / 60, l = top * (3 * u * u - 2 * u * u * u), c = follow(l, DIRS.side).map((x) => x * clav); raise(b, kink === i ? l - 40 : l, 'side', { clav: c }); const p = JSON.parse(JSON.stringify(b.joints())); if (through && l > 90) for (const s of ['L', 'R']) { const h = p.head; p['hand' + s] = [h[0], h[1] + 0.06, h[2] - 0.05]; } F.push({ p, chest: I, head: I }); }
  return judge(rowsOf(F, b.restJ));
}
function self() {
  const H = human(), rows = shapeOf(H), bad = rows.filter((r) => r.bad.length); ok(!bad.length, '검사의 검사 · 사람의 몸(MakeHuman)은 통과한다', bad.length ? bad.map((r) => tell(r) + ' ' + r.bad.map((x) => x[0]).join('+')).join(', ') : brief(rows));
  const few = [[60, 'side'], [90, 'side'], [125, 'side'], [90, 'fwd']], expect = (name, warp, keys) => { const r = shapeOf(H, { poses: few, warp }), k = new Set(r.flatMap((x) => x.bad.map((y) => y[0]))); ok(keys.every((x) => k.has(x)), `검사의 검사 · ${name}은 걸린다`, `걸린 칸 [${[...k].join(' ')}] · 걸려야 할 칸 [${keys.join(' ')}]`); };
  const local = (fn) => (pos, b) => { const J = b.joints(); for (const s of ['L', 'R']) { const A = J['arm' + s], E = J['forearm' + s], d = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], l = Math.hypot(...d); d.forEach((x, i) => { d[i] = x / l; }); for (let v = 0; v < b.count; v++) { const q = [pos[v * 3] - A[0], pos[v * 3 + 1] - A[1], pos[v * 3 + 2] - A[2]], t = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], w = q.map((x, i) => x - t * d[i]), r = Math.hypot(...w); if (r < 0.13) fn(pos, v, A, d, t, w, r); } } };
  expect('팔뿌리를 반지처럼 조인 몸', local((p, v, A, d, t, w) => { const k = 1 - 0.45 * Math.exp(-(((t - 0.035) / 0.018) ** 2)); if (t > -0.02 && t < 0.09) for (let i = 0; i < 3; i++) p[v * 3 + i] = A[i] + d[i] * t + w[i] * k; }), ['root', 'waist']);
  expect('둥근 덩어리를 눌러 버린 몸', local((p, v, A, d, t, w, r) => { if (Math.abs(t) < 0.05) for (let i = 0; i < 3; i++) p[v * 3 + i] = A[i] + d[i] * t + w[i] * (w[1] > 0 ? Math.min(1, 0.02 / r) : 1); }), ['cap']);
  expect('옆구리의 점이 팔에 묶인 몸', (pos, b) => { const J = b.joints(), R = b.rest; for (const s of ['L', 'R']) { const m = s === 'L' ? 1 : -1, A = b.restJ['arm' + s], E = J['forearm' + s]; for (let v = 0; v < b.count; v += 6) if (R[v * 3] * m > 0.07 && R[v * 3] * m < A[0] * m && A[1] - R[v * 3 + 1] > 0.1 && A[1] - R[v * 3 + 1] < 0.2) for (let i = 0; i < 3; i++) pos[v * 3 + i] += (E[i] - pos[v * 3 + i]) * 0.6; } }, ['web']);
  const J = H.restJ.armL, turnedIdx = H.idx.slice(); for (let t = 0; t < turnedIdx.length; t += 3) { const v = turnedIdx[t] * 3; if (Math.hypot(Math.abs(H.rest[v]) - J[0], H.rest[v + 1] - J[1], H.rest[v + 2] - J[2]) < 0.07) { const x = turnedIdx[t]; turnedIdx[t] = turnedIdx[t + 1]; turnedIdx[t + 1] = x; } }
  const g = shapeOf({ ...H, idx: turnedIdx }, { poses: few }); ok(g.every((r) => r.bad.some((x) => x[0] === 'turned')), '검사의 검사 · 어깨의 면이 뒤집힌 몸은 걸린다', `뒤집힌 면 ${Math.min(...g.map((r) => r.m.turned)).toFixed(0)} cm² 부터`);
  const has = (b, w) => b.some((x) => x.what === w), show = (b) => (b.length ? b.slice(0, 2).map(say).join(' / ') : '어긴 것 없음');
  let r = swing(); ok(!r.length, '검사의 검사 · 어깨뼈가 따라간 팔 들기는 통과한다', show(r));
  r = swing({ clav: 0 }); ok(has(r, '어깨뼈'), '검사의 검사 · 멈춘 어깨뼈는 걸린다', show(r));
  r = swing({ clav: 2.2 }); ok(has(r, 'over'), '검사의 검사 · 귀까지 솟은 어깨뼈는 걸린다', show(r));
  r = swing({ through: true }); ok(has(r, 'inside') || has(r, 'behind'), '검사의 검사 · 머리를 뚫는 아래팔은 걸린다', show(r));
  r = swing({ kink: 25 }); ok(has(r, 'jump'), '검사의 검사 · 한 프레임 튀는 팔은 걸린다', show(r));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const want = (k) => !ONLY.length || ONLY.includes(k), t0 = Date.now(), drive = ownDrive(ROOT); let live = ONLY.includes('live') || (!ONLY.length && drive), helpers = new Set();
  if (want('shape')) {
    if (drive && !ONLY.length) console.log('      shape: 이 나무는 run-time 에 어깨를 움직인다 (src/gfx/chars/shoulder.js) → 게임의 코드로 잰다 (live)');
    else { helpers = shape(); if (helpers.size) console.log(`      도우미 뼈 ${[...helpers].join(' ')}: node 에서는 부모를 따라 가만히 있는 것으로 셈했다. 게임이 움직이는 모양은 live 가 잰다`); if (helpers.size && !ONLY.length) live = true; }
  }
  if (live || want('room') || want('match')) { const L = await import('./shoulder_live.mjs'); await L.run({ ROOT, HERE, LIST, live, room: want('room'), match: want('match'), ok, reportShape, arg }); }
  if (want('heroes')) heroes();
  if (want('self')) self();
  if (arg('json', '')) fs.writeFileSync(String(arg('json')), JSON.stringify(ALL, null, 1));
  console.log(`\nshoulder_check: ${pass} PASS, ${fail} FAIL (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
  process.exit(arg('gate', false) && fail ? 1 : 0);
}
