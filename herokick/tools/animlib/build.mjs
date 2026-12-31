// 풍운축구 animlib: 꺼내 둔 정규 클립(raw.json)들을 게임이 싣는 묶음 GLB 로 만들고 index.json 에 합친다. tools/animlib/README.md
//   node tools/animlib/build.mjs [--only=이름,이름] [--report=파일.json] [--quiet] [--no-extract] [--no-fallback] [--plan=다른 배정표.json] [--overrides=다른 덮어쓰기.json] [--dry]
// 읽는 것: spec.mjs (clip_plan.json + overrides.json), tools/pipeline/.work/_clips/<id>/raw.json, 기준 뼈대(옛 묶음 GLB 에 든 것)
// 쓰는 것: assets/clips/{soccer,fight,keeper,special,emote,react}.glb (클립이 있는 묶음만) 와 assets/clips/index.json
//   · 옛 묶음 6개(locomotion combat reactions magic story enemy)와 그 클립 71줄은 한 글자도 바꾸지 않는다. 새 묶음의 줄만 갈아 끼운다 → 몇 번을 돌려도 결과가 같다.
//   · 재사용 이름은 {n, alias:<있는 클립>}, 좌우 거울상은 {n, mirror:<있는 클립>} + 뒤집은 메타 한 줄로 들어간다 (자료를 굽지 않는다 — 런타임 로더가 읽을 때 뒤집는다).
//   · 원본을 아직 사지 않은(raw.json 이 없는) 클립은 만들지 않고 알려 준다. 그 줄에 fallback 이 있으면 {n, alias:<fallback>, fallback:true} 로 대신한다 (--no-fallback 으로 끔)
//     → 게임은 처음부터 마지막 이름으로 부르면 되고, 사서 다시 만들면 진짜 클립으로 바뀐다. 꺼내 두었지만 어느 줄도 쓰지 않는 원본도 알려 준다.
import fs from 'node:fs';
import path from 'node:path';
import * as C from './core.mjs';
import { loadSpec, NEW_GROUPS, KINDS, guessKind } from './spec.mjs';
import { extractAll, describe } from './extract.mjs';

const { opt } = C.opts();
const OUT = C.DIRS.clips, INDEX = path.join(OUT, 'index.json');
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const log = (...a) => { if (!opt.quiet) console.log(...a); };
const warnings = [];

// ── 0) 아직 꺼내지 않은 rigged.glb 를 꺼낸다 ──
if (!opt['no-extract']) for (const r of extractAll()) { if (r.skipped) warnings.push(describe(r)); else if (!r.cached) log(describe(r)); }

// ── 1) 목록 · 옛 index · 기준 뼈대 ──
const spec = loadSpec({ plan: opt.plan, overrides: opt.overrides });
warnings.push(...spec.warnings);
const old = C.readJSON(INDEX);
if (!old) { console.error('assets/clips/index.json 이 없습니다 — 옛 묶음을 먼저 복사해 두어야 합니다'); process.exit(1); }
const keepGroups = old.groups.filter((g) => !NEW_GROUPS.includes(g.g)), keepClips = old.clips.filter((c) => !NEW_GROUPS.includes(c.g) && !c.alias && !c.mirror);
const REF = C.loadRig(path.join(OUT, keepGroups[0].file)), ref = REF.rig, HIP = ref.restHipY;   // 기준 뼈대: 키 1.8 m, 골반 1.05 m — 이동 · 접촉점을 m 로 적을 때의 몸
const only = opt.only ? new Set(opt.only.split(',')) : null;

const rawCache = new Map();
function frames(id) {
  if (!rawCache.has(id)) { const j = C.readJSON(path.join(C.DIRS.raw, String(id), 'raw.json'), null); rawCache.set(id, j ? C.framesFromJSON(j) : null); }
  return rawCache.get(id);
}

// ── 검수에서 더한 가공 (모두 안 적으면 예전과 같다) ──
const keyAt = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0] || 1), w = u * u * (3 - 2 * u); return keys[i - 1][1] * (1 - w) + keys[i][1] * w; } return keys[keys.length - 1][1]; };
const qmul3 = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** 뼈 bone 의 회전 앞에 축(axis 0=X 1=Y 2=Z) 회전을 곱한다: D' = R(각) · D. keys [[초, 도], …], w = 각에 곱할 몫 */
function preRot(F, bone, axis, keys, w = 1) {
  const r = F.rot[bone]; if (!r) return;
  for (let k = 0; k < F.n; k++) {
    const a = (keyAt(keys, k * F.dt) * w * Math.PI) / 180; if (!a) continue;
    const q = [0, 0, 0, Math.cos(a / 2)]; q[axis] = Math.sin(a / 2);
    const o = qmul3(q, [r[k * 4], r[k * 4 + 1], r[k * 4 + 2], r[k * 4 + 3]]), l = Math.hypot(...o) || 1;
    for (let i = 0; i < 4; i++) r[k * 4 + i] = o[i] / l;
  }
  for (let k = 1; k < F.n; k++) { let d = 0; for (let i = 0; i < 4; i++) d += r[k * 4 + i] * r[k * 4 - 4 + i]; if (d < 0) for (let i = 0; i < 4; i++) r[k * 4 + i] = -r[k * 4 + i]; }   // 부호를 이어 붙인다
}
const BEND = { spine: 0.3, spine1: 0.25, spine2: 0.2, neck: 0.25 };   // bend 의 각을 나눠 갖는 몫 (합 1)

/** 시각 t(초)에 부위 limb 의 자리 · 속도 (손으로 접촉 시각을 정했을 때) */
function pointAt(F, J, limb, t) {
  const pos = C.limbTrack(J, limb), { v } = C.velocity(pos, F.n, F.dt), kf = Math.max(0, Math.min(F.n - 1, t / F.dt)), i0 = Math.min(F.n - 2, Math.floor(kf)), u = kf - i0;
  const L = (a, c) => a[i0 * 3 + c] * (1 - u) + a[i0 * 3 + 3 + c] * u, vv = [L(v, 0), L(v, 1), L(v, 2)], sp = Math.hypot(...vv) || 1;
  return { k: kf, t, limb, p: [L(pos, 0), L(pos, 1), L(pos, 2)], dir: vv.map((x) => x / sp), spd: sp, strike: [Math.max(0, t - 0.08), Math.min((F.n - 1) * F.dt, t + 0.08)] };
}

/** 이벤트 · 접촉점 찾기. J = 다 가공한 클립의 관절 위치, Jt = 높이를 손대기 전의 관절 위치 (뜀을 찾을 때) */
function events(F, c, J, Jt, rvAt = null) {
  const K = KINDS[c.kind], n = F.n, dt = F.dt, dur = (n - 1) * dt, ev = [], pts = [], out = {};
  const auto = (name) => !(c.noAuto === true || (Array.isArray(c.noAuto) && c.noAuto.includes(name)));
  const limbs = c.limb ? c.limb.split(',') : K.limbs;
  // 이동을 뺀 클립(travel 이 있는 것)의 접촉 방향: 몸 기준 속도에 뺀 이동의 속도(rv, m/s)를 도로 더해 세계 기준으로 적는다 — 날아차기 · 다이빙 헤더 · 슬라이딩 태클에서 공이 나갈 쪽이 맞게
  const world = (s) => { const rv = rvAt ? rvAt(s.t) : null; if (!rv || Math.hypot(rv[0], rv[1]) < 0.3) return s; const v = [s.dir[0] * s.spd + rv[0], s.dir[1] * s.spd, s.dir[2] * s.spd + rv[1]], sp = Math.hypot(...v) || 1; return { ...s, dir: v.map((x) => x / sp), spd: sp, rv: [r2(rv[0]), 0, r2(rv[1])] }; };
  // 타격 · 접촉
  if (K.strike && auto(K.strike)) {
    let S;
    if (c.tContact != null) S = [].concat(c.tContact).map((t) => { const cand = limbs.map((l) => pointAt(F, J, l, t)); return cand.sort((a, b) => b.spd - a.spd)[0]; });
    else S = C.detectStrikes(F, J, { limbs, hits: c.hits ?? 1, at: c.at ?? K.at, from: c.from ?? 0, to: c.to ?? Infinity });
    S = S.map(world);
    S.forEach((s, i) => {
      const t = r3(s.t);
      if (K.strike !== 'release') ev.push([r2(Math.max(0, s.strike[0] - 0.03)), 'swing']);
      ev.push([t, K.strike === 'release' && i < S.length - 1 ? 'charge' : K.strike]);
      pts.push({ ev: K.strike, t, limb: s.limb, p: s.p.map(r3), dir: s.dir.map(r3), spd: r1(s.spd), ...(s.rv ? { rv: s.rv } : {}) });
      if (i === S.length - 1) out.strike = [r2(s.strike[0]), r2(s.strike[1])];
    });
    out.tHit = S.length ? S[0].t : null;
  }
  // 뜀: 도약 · 착지
  let airs = K.air && !c.loop ? C.detectAir(F, Jt) : [];
  if (c.air === 1 && airs.length > 1) { const top = (a) => { let m = -1e9; for (let k = a.takeoff ?? 0; k <= (a.land ?? n - 1); k++) m = Math.max(m, Jt.hips[k * 3 + 1]); return m; }; airs = [airs.reduce((b, a) => (top(a) > top(b) ? a : b))]; }   // 가장 높이 뜬 구간만 (일어나며 발이 잠깐 뜨는 것 등을 버린다)
  if (auto('land')) for (const a of airs) {
    if (a.takeoff != null) ev.push([r2(a.takeoff * dt), 'takeoff']);
    if (a.land == null || Jt.hips[a.land * 3 + 1] < HIP * 0.5) continue;   // 발로 내려설 때만 land — 눕거나 엎어지며 닿는 것은 body 가 알린다
    const t = r3(a.land * dt), tr = C.limbTrack(J, a.limb), k = a.land; ev.push([t, 'land']); pts.push({ ev: 'land', t, limb: a.limb, p: [r3(tr[k * 3]), 0, r3(tr[k * 3 + 2])] });
  }
  // 몸이 바닥에 닿음 (쓰러짐 · 다이빙)
  if (K.body && auto('body')) { const k = C.bodyDown(F, Jt, HIP); if (k >= 0) { const t = r3(k * dt); ev.push([t, 'body']); pts.push({ ev: 'body', t, limb: 'body', p: [r3(J.hips[k * 3]), 0, r3(J.hips[k * 3 + 2])] }); } }
  // 발 디딤
  if (K.feet && auto('foot')) for (const s of ['L', 'R']) for (const k of C.footPlants(J, n, s, !!c.loop)) ev.push([r2(k * dt), 'foot' + s]);
  for (const e of c.ev ?? []) {   // 손으로 적은 이벤트. 셋째 칸에 부위를 적으면([초, 이름, 'footR']) 그 순간의 자리 · 방향도 pts 에 잰다
    ev.push([e[0], e[1]]);
    if (typeof e[2] === 'string') { const s = world(pointAt(F, J, e[2], Math.min(dur, e[0]))); pts.push({ ev: e[1], t: r3(e[0]), limb: s.limb, p: s.p.map(r3), dir: s.dir.map(r3), spd: r1(s.spd), ...(s.rv ? { rv: s.rv } : {}) }); }
  }
  // 뜀 통계 (오버헤드 · 날아차기 · 낙하 · 헤더): 가장 높이 뜬 구간의 {t:[도약, 착지], apex 골반이 가장 높을 때의 높이 m, rise 서 있을 때보다 얼마나, tApex}
  if (auto('air')) {
    let best = null;
    for (const a of airs) {
      const k0 = a.takeoff ?? 0, k1 = a.land ?? n - 1; let kA = k0;
      for (let k = k0; k <= k1; k++) if (Jt.hips[k * 3 + 1] > Jt.hips[kA * 3 + 1]) kA = k;
      const o = { t: [r2(k0 * dt), r2(k1 * dt)], apex: r2(Jt.hips[kA * 3 + 1]), rise: r2(Jt.hips[kA * 3 + 1] - HIP), tApex: r2(kA * dt), k0, k1 };
      if (!best || o.apex > best.apex) best = o;
    }
    if (best) { out.airK = [best.k0, best.k1]; delete best.k0; delete best.k1; out.air = best; }
  }
  for (const e of ev) e[0] = Math.max(0, Math.min(r3(dur), e[0]));
  ev.sort((a, b) => a[0] - b[0]); pts.sort((a, b) => a.t - b.t);
  return { ev, pts, ...out };
}

function process1(c) {
  const F0 = frames(c.id); if (!F0) return null;
  const dt = F0.dt, K = KINDS[c.kind]; let a, b, loopCost = null;
  // aim: 타격 순간 부위가 움직이는 수평 방향이 +Z(캐릭터 앞)가 되게 몸을 Y 축으로 돌려 굽는다 → 게임은 어느 발동 클립이든 "접촉 순간 공이 모델의 앞으로 나간다"고 보면 된다.
  //   한 번 만들어 접촉 방향을 잰 뒤, 그 각으로 turn 키를 만들어 다시 만든다. 처음과 끝은 0°(= 앞을 봄)이고 접촉 앞뒤만 그 각이다 (180° 에 가까우면 끝은 한 바퀴를 마저 돈다).
  //   aim: true | { deg: 각을 손으로, in: [돌기 시작, 다 돎](초), out: [되돌기 시작, 다 되돎](초), hold: true = 끝까지 그 각으로 둔다, min: 이 각보다 작으면 돌리지 않음(기본 8) }
  if (c.aim && !c._aimed) {
    const o = typeof c.aim === 'object' ? c.aim : {}, r0 = process1({ ...c, aim: null, _aimed: true });
    const p0 = r0?.meta.pts?.find((x) => x.ev === K.strike && x.dir); if (!r0 || !p0) { warnings.push(`'${c.n}': aim 을 적었지만 접촉점이 없습니다`); return r0; }
    const deg = o.deg ?? (-Math.atan2(p0.dir[0], p0.dir[2]) * 180) / Math.PI, dur = r0.meta.dur;
    if (Math.abs(deg) < (o.min ?? 8) || c.turn != null) { if (c.turn != null) warnings.push(`'${c.n}': aim 과 turn 을 함께 쓸 수 없습니다 — aim 을 무시`); r0.meta.aim = 0; return r0; }
    const tin = o.in ?? [0, Math.max(0.06, p0.t - 0.16)], tout = o.out ?? [Math.min(dur - 0.25, p0.t + 0.3), dur - 0.03], end = o.hold ? deg : Math.abs(deg) > 150 ? Math.sign(deg) * 360 : 0;
    const keys = [[tin[0], 0], [tin[1], r1(deg)], [tout[0], r1(deg)], [tout[1], end]].filter((k, i, A) => i === 0 || k[0] > A[i - 1][0] + 1e-6);
    const r = process1({ ...c, aim: null, _aimed: true, _turnPath: true, turn: keys }); r.meta.aim = Math.round(deg); return r;
  }
  if (Array.isArray(c.cut)) { a = Math.round(c.cut[0] / dt); b = Math.round(c.cut[1] / dt); }
  else if (c.cut?.loop) { const to = Math.round((c.cut.to ?? 1e9) / dt); [a, b, loopCost] = C.findLoop(F0, c.cut.loop[0], c.cut.loop[1], Math.round((c.cut.from ?? 0) / dt), Math.min(to, F0.n - 1)); }
  else if (c.loop) { a = 0; b = F0.n - 1; }
  else [a, b] = C.autoTrim(F0);
  a = Math.max(0, Math.min(F0.n - 2, a)); b = Math.max(a + 1, Math.min(F0.n - 1, b));
  const F = c.mir ? C.mirror(C.slice(F0, a, b, !!c.rev)) : C.slice(F0, a, b, !!c.rev);
  const xz = c.xz ?? (c.loop ? 'loop' : 'auto'), y = c.y ?? 'keep';
  const root0 = c._turnPath ? Float32Array.from(F.root) : null;
  if (c.turn != null) C.turnY(F, typeof c.turn === 'number' ? [[0, 0], [(F.n - 1) * dt, c.turn]] : c.turn);   // 몸을 Y 축으로 더 돌린다: 수 = 처음 0 → 끝 그 각(도), [[초, 도], …] = 키를 따라
  if (root0 && Array.isArray(c.turn)) {   // aim: 골반이 간 길도 그때그때의 각으로 함께 돌린다 (몸만 돌고 가는 쪽이 그대로면 뒤공중제비가 제 등 쪽이 아닌 데로 간다)
    let x = root0[0], z = root0[2]; F.root[0] = x; F.root[2] = z;
    for (let k = 1; k < F.n; k++) { const an = (keyAt(c.turn, (k - 0.5) * dt) * Math.PI) / 180, ca = Math.cos(an), sa = Math.sin(an), dx = root0[k * 3] - root0[k * 3 - 3], dz = root0[k * 3 + 2] - root0[k * 3 - 1]; x += dx * ca + dz * sa; z += -dx * sa + dz * ca; F.root[k * 3] = x; F.root[k * 3 + 2] = z; }
  }
  if (c.roll) preRot(F, 'hips', 2, c.roll);                    // 골반을 세계 Z 축으로 기울인다 [[초, 도], …] — + = 머리가 캐릭터의 오른쪽(-X)으로. 선 자세를 옆으로 눕힐 때 (골키퍼 다이빙)
  if (c.pitch) preRot(F, 'hips', 0, c.pitch);                  // 골반을 세계 X 축으로 숙인다 [[초, 도], …] — + = 앞으로 엎어지는 쪽
  if (c.bend) for (const [bk, w] of Object.entries(BEND)) preRot(F, bk, 0, c.bend, w);   // 윗몸(척추 3마디 + 목)을 앞으로 숙인다 [[초, 도], …] — + = 앞으로. 헤더의 이마 찍기를 만들 때
  if (c.pose) for (const [bk, axis, keys] of c.pose) preRot(F, bk, axis, keys);   // 뼈 하나를 덧돌린다 [[뼈, 축, [[초, 도], …]], …] — 팔꿈치 굽히기 · 턱 당기기 같은 작은 고침
  const rootRaw = Float32Array.from(F.root);                  // 이동을 빼기 전의 골반 자리 (다이빙 거리를 잴 때)
  const info = C.fixRoot(F, xz, 'keep');
  // 뺀 이동의 속도 (m/s) — 접촉 방향을 세계 기준으로 적을 때 도로 더한다
  const rvAt = (t) => { const k = Math.max(1, Math.min(F.n - 2, Math.round(t / dt))), d = (i, c2) => (rootRaw[i * 3 + c2] - F.root[i * 3 + c2]); return [((d(k + 1, 0) - d(k - 1, 0)) / (2 * dt)) * HIP, ((d(k + 1, 2) - d(k - 1, 2)) / (2 * dt)) * HIP]; };
  if (typeof c.dy === 'number' && c.dy) for (let k = 0; k < F.n; k++) F.root[k * 3 + 1] += c.dy / HIP;   // 몸 전체를 위아래로 옮긴다 (m) — 원본이 바닥 밑에 잠겨 있을 때
  else if (Array.isArray(c.dy)) for (let k = 0; k < F.n; k++) F.root[k * 3 + 1] += keyAt(c.dy, k * dt) / HIP;   // [[초, m], …] 키를 따라 (옆으로 눕힌 몸을 바닥까지 내릴 때)
  if (Array.isArray(c.dx)) for (let k = 0; k < F.n; k++) F.root[k * 3] += keyAt(c.dx, k * dt) / HIP;        // [[초, m], …] 몸 전체를 옆으로 (+ = 왼쪽)
  if (c.walk != null) {                                       // 그때 몸이 보는 쪽(turn)으로 정말로 나아가게 한다: m/s 또는 [[초, m/s], …] — 제자리걸음 원본의 발이 미끄러지지 않게
    const vAt = (t) => (typeof c.walk === 'number' ? c.walk : keyAt(c.walk, t)), yawAt = (t) => ((c.turn == null ? 0 : typeof c.turn === 'number' ? keyAt([[0, 0], [(F.n - 1) * dt, c.turn]], t) : keyAt(c.turn, t)) * Math.PI) / 180;
    for (let k = 1, x = 0, z = 0; k < F.n; k++) { const t = (k - 0.5) * dt, v = (vAt(t) * dt) / HIP; x += v * Math.sin(yawAt(t)); z += v * Math.cos(yawAt(t)); F.root[k * 3] += x; F.root[k * 3 + 2] += z; }
  }
  const Jt = C.fk(F, ref);                                    // 높이를 손대기 전 (뜀 · 쓰러짐을 찾는다)
  const T = F.n - 1;
  if (y === 'detrend') { const y0 = F.root[1], y1 = F.root[T * 3 + 1]; for (let k = 0; k <= T; k++) F.root[k * 3 + 1] -= (y1 - y0) * (k / T); }
  else if (y === 'zero') for (let k = 0; k <= T; k++) F.root[k * 3 + 1] = 0;
  else if (y === 'clamp') for (let k = 0; k <= T; k++) F.root[k * 3 + 1] = Math.min(F.root[k * 3 + 1], 0.02);
  const loopErr = c.loop ? C.closeLoop(F, Math.min(6, Math.floor(F.n / 4))) : null;
  const J = y === 'keep' && !c.loop ? Jt : C.fk(F, ref), E = events(F, c, J, Jt, F.n > 2 ? rvAt : null);
  const G = C.resample(F, c.fps ?? 30), L = C.toLocal(G, ref);
  const dur = (F.n - 1) * dt;
  let speed = c.speed;
  if (speed == null) speed = c.loop ? 1 : K.lead && E.tHit ? Math.max(1, Math.min(K.max ?? 1.6, Math.round(E.tHit / K.lead / 0.05) * 0.05)) : K.speed ?? 1;
  const tr = [info.travel[0] * HIP, info.travel[1] * HIP], far = Math.hypot(tr[0], tr[1]) > 0.08 && xz !== 'keep';
  // 골키퍼 다이빙: 몸을 던진 쪽(dir = 접촉 순간 골반→머리의 수평 방향) · 공중에서 간 거리(원본의 이동, m) · 뜬 구간 · 손을 다 뻗은 시각(reach = contact)
  let dive = null;
  if (c.kind === 'save' && E.airK && E.tHit != null) {
    const [k0, k1] = E.airK, kh = Math.max(0, Math.min(F.n - 1, Math.round(E.tHit / dt))), hx = Jt.head[kh * 3] - Jt.hips[kh * 3], hz = Jt.head[kh * 3 + 2] - Jt.hips[kh * 3 + 2], hl = Math.hypot(hx, hz);
    const dist = Math.hypot(rootRaw[k1 * 3] - rootRaw[k0 * 3], rootRaw[k1 * 3 + 2] - rootRaw[k0 * 3 + 2]) * HIP;
    if (hl > 0.25) dive = { dir: [r2(hx / hl), r2(hz / hl)], dist: r2(dist), t: E.air.t, reach: r3(E.tHit) };
  }
  const meta = {
    n: c.n, g: c.g, id: c.id, src: c.src ?? F0.srcName, kind: c.kind, loop: !!c.loop, dur: r3(dur), keys: G.n, fps: Math.round((G.n - 1) / dur), speed: r2(speed), ev: E.ev,
    ...(E.pts.length ? { pts: E.pts } : {}), ...(E.strike ? { strike: E.strike } : {}),
    ...(far ? { travel: [r2(tr[0]), r2(tr[1])], ...(c.loop ? {} : { moveT: [r2(info.moveT[0]), r2(info.moveT[1])] }) } : {}),
    ...(c.loop && far ? { mps: r2(Math.hypot(tr[0], tr[1]) / dur) } : c.mps ? { mps: c.mps } : {}),
    ...(E.air ? { air: E.air } : {}), ...(dive ? { dive } : {}),
    cut: [r2(a * dt), r2(b * dt)], ...(c.rev ? { rev: true } : {}), ...(c.mir ? { mir: true } : {}), root: `${xz}/${y}`, ...(c.turn != null ? { turn: c.turn } : {}), ...(c.dy ? { dy: c.dy } : {}), ...(c.walk != null ? { walk: c.walk } : {}), ...(c.roll ? { roll: c.roll } : {}), ...(c.pitch ? { pitch: c.pitch } : {}), ...(c.bend ? { bend: c.bend } : {}), ...(c.use ? { use: c.use } : {}), ...(c.meta ?? {}),
  };
  return { c, L, F, meta, loopErr, loopCost, tracks: L.tracks.length };
}

// ── 2) 클립 만들기 ──
const done = [], missing = [], rejected = [], stand = [], taken = new Set(keepClips.map((c) => c.n));   // stand = 아직 사지 않은 클립을 fallback 으로 대신하는 줄
for (const c of spec.clips) {
  if (only && !only.has(c.n)) continue;
  if (taken.has(c.n)) { warnings.push(`'${c.n}': 옛 클립과 이름이 같습니다 — 건너뜀 (다른 이름을 쓰거나 alias 로)`); continue; }
  const r = c.bad ? null : process1(c);
  if (c.bad) { rejected.push(c); if (c.fallback) stand.push({ n: c.n, alias: c.fallback, g: c.g, fallback: true, _c: c, ...(c.use ? { use: c.use } : {}), meta: { ...(c.meta ?? {}), bad: true, ...(c.why ? { why: c.why } : {}) } }); else warnings.push(`'${c.n}': bad 인데 fallback 이 없습니다 — 이 이름은 index 에 없습니다`); continue; }
  if (r) { done.push(r); taken.add(c.n); const lack = (c.expect ?? []).filter((e) => !r.meta.ev.some((x) => x[1] === e)); if (lack.length) warnings.push(`'${c.n}': 나와야 할 이벤트 ${lack.join(' · ')} 이 없습니다 (있는 것: ${r.meta.ev.map((x) => x[1]).join(' ') || '없음'}) — cut · kind · limb · from 을 고친다`); }
  else { missing.push(c); if (c.fallback && !opt['no-fallback']) stand.push({ n: c.n, alias: c.fallback, g: c.g, fallback: true, _c: c, ...(c.use ? { use: c.use } : {}), ...(c.meta ? { meta: c.meta } : {}) }); }
}

// ── 3) 재사용 · 거울상 줄 ──
const real = new Map([...keepClips.map((c) => [c.n, c]), ...done.map((d) => [d.meta.n, d.meta])]);
const extra = [], pending = [...stand, ...spec.aliases, ...spec.mirrors].filter((e) => !only || only.has(e.n) || real.has(e.alias ?? e.mirror));
const allMeta = new Map(real), lineOf = new Map(real);   // allMeta = 풀어 쓴 메타 (alias 는 대상 + 자기 칸), lineOf = index 에 적히는 줄 그대로

// 대신 트는 줄(fallback)에 그 클립이 내야 할 타격 이벤트(contact · hit · release)와 접촉점이 없으면 채운다 — 게임이 진짜 클립과 같은 방법으로 쓸 수 있게.
//   시각 = 대신 트는 클립에 있는 같은 이름의 이벤트 → 다른 타격 이벤트(contact hit release grab) → 없으면 길이의 40%. 자리 = 그 순간 후보 부위 가운데 가장 빠른 것의 자리. pts 에 est:true 를 단다.
const groupCache = new Map(), frameCache = new Map(), filled = [];
function framesOfReal(name) {   // 자료가 있는 클립의 30fps 정규 프레임 (방금 만든 것 또는 옛 묶음 GLB 에서)
  if (frameCache.has(name)) return frameCache.get(name);
  let F = done.find((d) => d.meta.n === name)?.F ?? null;
  if (!F) { const e = keepClips.find((c) => c.n === name), g = e && keepGroups.find((x) => x.g === e.g); if (g) { if (!groupCache.has(g.g)) groupCache.set(g.g, C.readGroup(path.join(OUT, g.file)).clips); const c = groupCache.get(g.g)[name]; if (c) F = C.framesFromClip(c); } }
  frameCache.set(name, F); return F;
}
function framesOfLine(name) {   // alias · mirror 를 따라가서
  let e = lineOf.get(name), mir = false, hops = 0;
  while (e && (e.alias || e.mirror) && hops++ < 8) { if (e.mirror) mir = !mir; e = lineOf.get(e.alias ?? e.mirror); }
  const F = e && !e.alias && !e.mirror ? framesOfReal(e.n) : null; return F ? (mir ? C.mirror(F) : F) : null;
}
function fillStrike(line, c, tgt) {
  const K = KINDS[c.kind], E = K?.strike; if (!E || (c.expect && !c.expect.includes(E))) return;
  const ev = (tgt.ev ?? []).map((e) => [e[0], e[1]]), pts = tgt.pts ?? [];
  if (ev.some((e) => e[1] === E) && pts.some((x) => x.ev === E)) return;
  const F = framesOfLine(line.alias); if (!F) return;
  const dur = (F.n - 1) * F.dt, same = ev.find((e) => e[1] === E), other = ['contact', 'hit', 'release', 'grab'].map((x) => ev.find((e) => e[1] === x)).find(Boolean);
  const t = same ? same[0] : other ? other[0] : r3(dur * 0.4), borrowed = pts.find((x) => Math.abs(x.t - t) < 1e-6 && x.dir);
  let pt = borrowed ? { ...borrowed, ev: E, est: true } : null;
  if (!pt) { const J = C.fk(F, ref), limbs = c.limb ? c.limb.split(',') : K.limbs, sx = limbs.map((l) => pointAt(F, J, l, Math.min(dur, t))).sort((a, b) => b.spd - a.spd)[0]; pt = { ev: E, t, limb: sx.limb, p: sx.p.map(r3), dir: sx.dir.map(r3), spd: r1(sx.spd), est: true }; }
  if (!same) ev.push([t, E]);
  if (E !== 'release' && !ev.some((e) => e[1] === 'swing')) ev.push([r2(Math.max(0, t - 0.12)), 'swing']);
  ev.sort((a, b) => a[0] - b[0]);
  line.ev = ev; line.pts = [...pts.filter((x) => x.ev !== E), pt].sort((a, b) => a.t - b.t);
  filled.push(`${line.n}(${E}@${t} ${pt.limb})`);
}
for (let pass = 0; pass < 6 && pending.length; pass++) {   // 대상이 또 다른 alias · mirror 일 수 있다 → 풀리는 것부터 여러 번
  for (let i = pending.length - 1; i >= 0; i--) {
    const e = pending[i], tgtName = e.alias ?? e.mirror, tgt = allMeta.get(tgtName);
    if (!tgt) continue;
    pending.splice(i, 1);
    if (allMeta.has(e.n)) { warnings.push(`'${e.n}': 이미 있는 이름입니다 — 건너뜀`); continue; }
    const g = e.g ?? (NEW_GROUPS.includes(tgt.g) ? tgt.g : KINDS[guessKind(e.n)].g), over = { ...(e.speed != null ? { speed: e.speed } : {}), ...(e.use ? { use: e.use } : {}), ...(e.meta ?? {}) };
    let line;
    if (e.alias) line = { n: e.n, g, alias: e.alias, ...(e.fallback ? { fallback: true } : {}), ...over };
    else { const m = C.mirrorMeta(tgt); line = { n: e.n, g, mirror: e.mirror, kind: m.kind, loop: !!m.loop, dur: m.dur, speed: m.speed, ev: m.ev ?? [], ...(m.pts ? { pts: m.pts } : {}), ...(m.strike ? { strike: m.strike } : {}), ...(m.travel ? { travel: m.travel } : {}), ...(m.moveT ? { moveT: m.moveT } : {}), ...(m.mps ? { mps: m.mps } : {}), ...(m.air ? { air: m.air } : {}), ...(m.dive ? { dive: m.dive } : {}), ...(typeof m.aim === 'number' ? { aim: m.aim } : {}), ...(tgt.fallback ? { fallback: true } : {}), ...over }; if (line.kind === undefined) delete line.kind; }
    lineOf.set(e.n, line);
    if (e.fallback && e._c && e.alias) fillStrike(line, e._c, tgt);
    extra.push(line);
    allMeta.set(e.n, e.alias ? { ...tgt, ...line } : line);
  }
}
for (const e of pending) warnings.push(`'${e.n}': 대상 '${e.alias ?? e.mirror}' 이 없습니다 (아직 사지 않았거나 이름이 틀림) — 건너뜀`);
extra.sort((a, b) => NEW_GROUPS.indexOf(a.g) - NEW_GROUPS.indexOf(b.g) || (a.n < b.n ? -1 : 1));

// ── 4) 묶음 GLB · index.json ──
const index = { ...old, groups: [...keepGroups], clips: [...keepClips] };
index.ext = {
  generator: 'herokick/tools/animlib/build.mjs', groups: NEW_GROUPS,
  note: '새 묶음의 줄에 더 있는 칸: kind · pts = 접촉점 [{ev, t(초), limb, p:[x 왼쪽+, y 위, z 앞+] m, dir:[그 순간 부위가 움직이는 방향], spd m/s}] (기준 몸: 키 1.8 m · 골반 1.05 m, 원점 = 캐릭터 발밑). ' +
    '{n, alias} = 그 클립을 다른 이름으로 다시 씀 (같은 줄에 적힌 칸만 덮어씀). {n, mirror} = 그 클립의 좌우 거울상 (메타는 이미 뒤집어 적혀 있고, 자세는 로더가 읽을 때 뒤집는다). ' +
    'fallback:true = 원본을 아직 사지 않아 다른 클립으로 대신하는 줄 (사고 나서 다시 만들면 진짜 클립으로 바뀐다). 그런 줄의 pts 에 est:true 가 있으면 대신 트는 클립에서 어림으로 잰 접촉점이다.',
};
let total = 0; const written = [];
if (!opt.dry && !only) {
  for (const g of NEW_GROUPS) {
    const items = done.filter((d) => d.c.g === g), file = path.join(OUT, g + '.glb');
    if (!items.length) { if (fs.existsSync(file)) { fs.rmSync(file); log(`지움 ${g}.glb (클립 없음)`); } continue; }
    const bytes = C.writeClipGLB(file, REF.g.json, items.map((it) => ({ name: it.meta.n, L: it.L, it }))); total += bytes;
    index.groups.push({ g, file: g + '.glb', bytes, clips: items.length }); written.push(`${g} ${items.length}개 ${(bytes / 1024).toFixed(0)}KB`);
    for (const it of items) index.clips.push(it.meta);
  }
  index.clips.push(...extra);
  { const has = new Set(index.clips.map((c) => c.n)); for (const c of old.clips) if ((c.alias || c.mirror) && !NEW_GROUPS.includes(c.g) && !has.has(c.n)) index.clips.push(c); }   // author.mjs 가 만든 묶음의 alias · mirror 줄은 그대로 남긴다
  const js = JSON.stringify(index).replace(/\{"n":/g, '\n{"n":').replace(/\],"clips":\[/, '],\n"clips":[').replace(/\],"ext":/, '\n],"ext":');
  fs.writeFileSync(INDEX + '.tmp', js + '\n'); fs.renameSync(INDEX + '.tmp', INDEX);
}

// ── 5) 보고 ──
for (const d of done) {
  const m = d.meta;
  log(`${m.g.padEnd(8)} ${m.n.padEnd(18)} ${String(m.id).padStart(4)} ${String(m.src).padEnd(30)} ${m.kind.padEnd(6)} ${m.loop ? 'loop' : 'once'} ${m.dur.toFixed(2)}s ${String(m.keys).padStart(3)}k ${String(d.tracks).padStart(2)}tr ${d.bytes != null ? (d.bytes / 1024).toFixed(1).padStart(5) + 'KB' : ''} x${m.speed} cut ${m.cut.join('-')}${d.loopErr != null ? ' loopErr ' + d.loopErr.toFixed(4) : ''}${m.travel ? ' travel ' + m.travel.join(',') : ''}`);
  log(`           ev ${m.ev.map((e) => e[1] + '@' + e[0]).join(' ') || '—'}`);
  if (m.air || m.dive) log(`           ${m.air ? `air ${m.air.t.join('-')}s apex ${m.air.apex} m (+${m.air.rise}) @${m.air.tApex}s` : ''}${m.dive ? `  dive dir=(${m.dive.dir.join(', ')}) ${m.dive.dist} m reach@${m.dive.reach}s` : ''}`);
  for (const p of m.pts ?? []) log(`           ${p.ev} @${p.t}s ${p.limb} p=(${p.p.join(', ')}) m${p.dir ? ` dir=(${p.dir.join(', ')}) ${p.spd} m/s` : ''}`);
}
for (const e of extra) log(`${e.g.padEnd(8)} ${e.n.padEnd(18)} ${e.alias ? (e.fallback ? '대신   → ' : 'alias  → ') + e.alias : 'mirror → ' + e.mirror + (e.fallback ? ' (대신)' : '')}${e.pts ? '  ' + e.pts.map((p) => `${p.ev}@${p.t}s ${p.limb} p=(${p.p.join(', ')})`).join(' ') : ''}`);
if (opt.report) fs.writeFileSync(opt.report, JSON.stringify({ done: done.map((d) => ({ ...d.meta, tracks: d.tracks, bytes: d.bytes, loopErr: d.loopErr, loopCost: d.loopCost })), extra, missing: missing.map((c) => ({ n: c.n, id: c.id, src: c.src, fallback: c.fallback })), warnings }, null, 1));
const nStand = extra.filter((e) => e.fallback).length;
console.log(`${opt.dry || only ? '(쓰지 않음) ' : ''}새 묶음 ${written.join(' · ') || '없음'} · 클립 ${done.length} · alias ${extra.filter((e) => e.alias && !e.fallback).length} · mirror ${extra.filter((e) => e.mirror && !e.fallback).length}${nStand ? ' · 대신 트는 줄(fallback) ' + nStand : ''} · 옛 묶음 ${keepGroups.length}개 ${keepClips.length}클립 그대로 · index 전체 ${index.clips.length}줄${spec.havePlan ? '' : ' · clip_plan.json 없음 (overrides 만 씀)'}`);
if (missing.length) {
  const ids = new Map(); for (const c of missing) { const k = `${c.id}${c.src ? ' ' + c.src : ''}`; ids.set(k, [...(ids.get(k) ?? []), c.n + (c.fallback && !opt['no-fallback'] ? '' : '(대신할 것 없음)')]); }
  console.log(`아직 사지 않은 원본 ${ids.size}개 → 클립 ${missing.length}개는 만들지 않음${opt['no-fallback'] ? '' : ' (fallback 이 있으면 그 클립으로 대신하는 줄을 넣었다)'}:`);
  if (!opt.quiet) for (const [k, v] of ids) console.log(`   ${k} → ${v.join(' ')}`);
}
// 배정표가 이름으로 가리키는 클립이 실제로 있는가 (states 의 값 · launches 등의 clip)
if (!only) {
  const lostS = spec.states.filter(([, v]) => !allMeta.has(v)), lostR = spec.refs.filter((n) => !allMeta.has(n));
  if (spec.states.length) console.log(`배정표 states ${spec.states.length}개 → ${lostS.length ? 'index 에 없는 클립: ' + lostS.map(([k, v]) => `${k}→${v}`).join(', ') : '모두 index.json 에 있는 클립을 가리킨다'}`);
  if (lostR.length) warnings.push(`배정표가 가리키는 클립이 index 에 없습니다: ${lostR.join(', ')}`);
  if (lostS.length) warnings.push(`배정표 states 가 가리키는 클립 ${lostS.length}개가 index 에 없습니다`);
}
if (rejected.length) console.log(`알림  못 쓸 동작이라 만들지 않은 클립 ${rejected.length}개 (fallback 으로 대신): ` + rejected.map((c) => `${c.n}(${c.id} ${c.src ?? ''}) → ${c.fallback ?? '없음'}`).join(', '));
if (filled.length) console.log(`알림  대신 트는 줄 ${filled.length}개에 타격 이벤트 · 접촉점을 어림으로 채웠습니다 (pts 의 est:true): ` + filled.join(' '));
const guessed = done.filter((d) => d.c._kindGuessed).map((d) => `${d.meta.n} → ${d.meta.kind}`);
if (guessed.length) console.log('알림  kind 를 이름에서 짐작했습니다 (틀리면 overrides.json 에 kind 를 적는다): ' + guessed.join(', '));
const usedIds = new Set(spec.clips.map((c) => String(c.id))), unused = [];
try { for (const d of fs.readdirSync(C.DIRS.raw).sort((a, b) => a - b)) if (!usedIds.has(d)) { const j = C.readJSON(path.join(C.DIRS.raw, d, 'raw.json'), null); if (j) unused.push(`${d} ${j.name ?? ''}`.trim()); } } catch { /* 폴더가 없으면 넘어간다 */ }
if (unused.length) console.log('알림  꺼내 두었지만 어느 게임 클립도 쓰지 않는 원본: ' + unused.join(', ') + '  (clip_plan.json 이나 overrides.json 에 줄을 더한다)');
for (const w of warnings) console.log('경고  ' + w);
