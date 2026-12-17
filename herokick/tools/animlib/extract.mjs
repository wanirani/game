// 풍운축구 animlib: 리깅된 GLB 에 든 클립 → 정규 클립 JSON (raw.json). tools/animlib/README.md
//   node tools/animlib/extract.mjs <rigged.glb> [--id=<actionId>] [--anim=<애니메이션 이름>] [--force] [--quiet]
//   node tools/animlib/extract.mjs --all [--force]        tools/pipeline/.work/<heroId>/rigged.glb 를 모두 (번호를 알 수 있는 것만)
// 쓰는 것: tools/pipeline/.work/_clips/<actionId>/raw.json — 30fps 정규 프레임(뼈 22개의 회전 차이 + 골반 이동) + 자를 곳을 정하는 데 쓸 분석(hint).
//   영웅을 리깅할 때 클립을 한 개씩 끼워 사므로(PIPELINE.md ⑤) 클립은 그 영웅의 rigged.glb 안에 들어 있다. 여기서 꺼내 두면 어느 영웅의 것이었는지와 무관해진다.
// Meshy 라이브러리 번호(actionId)는 GLB 안에 없다. 클립 이름으로 찾는다. 찾는 순서: --id → overrides.json 의 sources{이름: 번호}
//   → clip_plan.json (이름이 같은 줄) → tools/pipeline/meshy_actions.json (Meshy 전체 목록) → .work/_previews/list.txt · catalog.json → manifest/<heroId>.json 의 rig.clipId. 못 찾으면 건너뛴다(--all) 또는 오류.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './core.mjs';

const normName = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** 클립 이름 → 라이브러리 번호를 아는 곳들을 한 번에 읽는다 */
export function sourceTable() {
  const table = new Map(), add = (name, id, from) => { const k = normName(name), n = Number(id); if (k && Number.isFinite(n) && !table.has(k)) table.set(k, { id: n, from }); };
  const ov = C.readJSON(C.DIRS.overrides, {}) ?? {};
  for (const [name, id] of Object.entries(ov.sources ?? {})) add(name, id, 'overrides.json');
  const plan = C.readJSON(C.DIRS.plan, null);
  const walk = (o) => {   // 배정표의 모양을 가정하지 않는다: 번호와 이름이 함께 든 객체를 모두 줍는다
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    const id = [o.actionId, o.action_id, o.animation_action_id, o.clipId, o.clip_id, o.action, o.id].find((v) => typeof v === 'number');
    const name = [o.actionName, o.action_name, o.clipName, o.clip_name, o.srcName, o.src, o.source, o.meshy, o.action, o.name].find((v) => typeof v === 'string' && /[A-Za-z]/.test(v));
    if (id != null && name) add(name, id, 'clip_plan.json');
    Object.values(o).forEach(walk);
  };
  try { walk(plan); } catch { /* 쓰는 중인 파일일 수 있다 */ }
  try { for (const line of fs.readFileSync(path.join(C.DIRS.work, '_previews/list.txt'), 'utf8').split('\n')) { const m = line.match(/^\s*(\d+)\s+(\S+)/); if (m) add(m[2], m[1], '_previews/list.txt'); } } catch { /* 없어도 된다 */ }
  try { for (const a of C.readJSON(path.join(C.HK, 'tools/pipeline/meshy_actions.json'), {})?.actions ?? []) if (Array.isArray(a) && typeof a[1] === 'string') add(a[1], a[0], 'meshy_actions.json'); } catch { /* 없어도 된다 */ }   // Meshy 전체 목록 [번호, 이름, …]
  try { for (const [id, v] of Object.entries(C.readJSON(path.join(C.DIRS.work, '_previews/catalog.json'), {}) ?? {})) if (Array.isArray(v) && typeof v[0] === 'string') add(v[0], id, '_previews/catalog.json'); } catch { /* 없어도 된다 */ }
  return table;
}

function manifestId(file, animName) {
  const hero = path.basename(path.dirname(file)), m = C.readJSON(path.join(C.DIRS.manifest, hero + '.json'), null);
  const id = m?.rig?.clipId ?? m?.rig?.animation_action_id; if (typeof id !== 'number') return null;
  if (m.rig.clipName && normName(m.rig.clipName) !== normName(animName)) return null;
  return id;
}

/** 자를 곳 · 접촉 시각을 정할 때 볼 숫자들 (기준 뼈대에서, 이동은 빼지 않고) */
function analyse(F, refRig) {
  const G = C.slice(F, 0, F.n - 1); C.fixRoot(G, 'keep');
  const J = C.fk(G, refRig), r2 = (v) => Math.round(v * 100) / 100, hint = {};
  const [a, b] = C.autoTrim(F); hint.trim = [r2(a * F.dt), r2(b * F.dt)];
  hint.strikes = {};
  for (const limb of C.LIMBS) { const s = C.detectStrikes(G, J, { limbs: [limb], hits: 2 }); hint.strikes[limb] = s.map((x) => ({ t: r2(x.t), spd: r2(x.spd), p: x.p.map(r2) })); }
  hint.air = C.detectAir(G, J).map((x) => ({ takeoff: x.takeoff == null ? null : r2(x.takeoff * F.dt), land: x.land == null ? null : r2(x.land * F.dt), limb: x.limb }));
  hint.plants = { footL: C.footPlants(J, G.n, 'L').map((k) => r2(k * F.dt)), footR: C.footPlants(J, G.n, 'R').map((k) => r2(k * F.dt)) };
  const T = G.n - 1; hint.travel = [r2((F.root[T * 3] - F.root[0]) * refRig.restHipY), r2((F.root[T * 3 + 2] - F.root[2]) * refRig.restHipY)];
  let lo = 1e9, hi = -1e9; for (let k = 0; k < G.n; k++) { lo = Math.min(lo, J.hips[k * 3 + 1]); hi = Math.max(hi, J.hips[k * 3 + 1]); } hint.hipY = [r2(lo), r2(hi)];
  return hint;
}

let _ref = null;
export function refRig() {   // 기준 뼈대 = 옛 묶음 GLB 에 든 뼈대 (키 1.8 m, 골반 1.05 m) — build.mjs 와 같다
  if (!_ref) { const index = C.readJSON(path.join(C.DIRS.clips, 'index.json')); _ref = C.loadRig(path.join(C.DIRS.clips, index.groups[0].file)); }
  return _ref;
}

/**
 * rigged.glb 하나에서 클립들을 꺼내 raw.json 으로 쓴다. 돌려주는 값: [{id, name, file, n, dur, skipped?}]
 * o: {id(파일에 클립이 하나일 때 그 번호), anim(이 이름만), force(이미 있어도 다시), table(sourceTable())}
 */
export function extractFile(file, o = {}) {
  const { model, rig } = C.loadRig(file), table = o.table ?? sourceTable(), out = [];
  if (!model.anims.length) return [{ file, skipped: '애니메이션 없음' }];
  for (const anim of model.anims) {
    const name = C.cleanAnimName(anim.name);
    if (o.anim && normName(o.anim) !== normName(name)) continue;
    const id = o.id != null && (model.anims.length === 1 || o.anim) ? Number(o.id) : table.get(normName(name))?.id ?? manifestId(file, name);
    if (id == null || !Number.isFinite(id)) { out.push({ name, file, skipped: '라이브러리 번호를 모름 (--id=번호 또는 overrides.json 의 sources 에 적는다)' }); continue; }
    const dir = path.join(C.DIRS.raw, String(id)), dst = path.join(dir, 'raw.json');
    if (!o.force && fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= fs.statSync(file).mtimeMs) { const old = C.readJSON(dst); out.push({ id, name, file: dst, n: old.n, dur: old.dur, cached: true, hint: old.hint }); continue; }
    const F = C.framesFromAnim(rig, anim);
    const j = C.framesToJSON(F, { id, name, from: path.relative(C.HK, file).split(path.sep).join('/'), srcHip: Math.round(rig.restHipY * 1e4) / 1e4, hint: analyse(F, refRig().rig) });
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dst, JSON.stringify(j));
    out.push({ id, name, file: dst, n: F.n, dur: j.dur, hint: j.hint });
  }
  return out;
}

/** .work/<heroId>/rigged.glb 를 모두 꺼낸다 (이미 꺼낸 것은 건너뜀) */
export function extractAll(o = {}) {
  const table = sourceTable(), out = [];
  if (!fs.existsSync(C.DIRS.work)) return out;
  for (const d of fs.readdirSync(C.DIRS.work).sort()) {
    if (d.startsWith('_')) continue;
    const f = path.join(C.DIRS.work, d, 'rigged.glb'); if (!fs.existsSync(f)) continue;
    try { out.push(...extractFile(f, { ...o, table })); } catch (e) { out.push({ file: f, skipped: '읽지 못함: ' + e.message }); }
  }
  return out;
}

export function describe(r) {
  if (r.skipped) return `건너뜀  ${r.name ?? ''} ${path.relative(C.HK, r.file)} — ${r.skipped}`;
  const h = r.hint ?? {}, top = Object.entries(h.strikes ?? {}).flatMap(([limb, a]) => a.map((x) => ({ limb, ...x }))).sort((a, b) => b.spd - a.spd).slice(0, 3);
  return `${r.cached ? '그대로 ' : '꺼냄   '} ${String(r.id).padStart(4)} ${r.name} · ${Number(r.dur).toFixed(2)}초 ${r.n}프레임 → ${path.relative(C.HK, r.file)}\n` +
    `         움직이는 구간 ${h.trim?.join('–')}초 · 순이동 [옆 ${h.travel?.[0]}, 앞 ${h.travel?.[1]}] m · 골반 높이 ${h.hipY?.join('–')} m\n` +
    `         빠른 부위: ${top.map((x) => `${x.limb} ${x.spd} m/s @${x.t}초 (${x.p.join(', ')})`).join(' · ') || '없음'}\n` +
    `         발 디딤: 왼 ${h.plants?.footL.join(' ') || '—'} / 오른 ${h.plants?.footR.join(' ') || '—'}${h.air?.length ? ' · 뜀: ' + h.air.map((a) => `${a.takeoff ?? '처음'}→${a.land ?? '끝'}${a.limb ? '(' + a.limb + ')' : ''}`).join(' ') : ''}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { args, opt } = C.opts();
  if (!opt.all && !args[0]) { console.error('usage: extract.mjs <rigged.glb> [--id=<actionId>] [--anim=이름] [--force]   |   extract.mjs --all [--force]'); process.exit(2); }
  const res = opt.all ? extractAll({ force: !!opt.force }) : extractFile(path.resolve(args[0]), { id: opt.id, anim: opt.anim, force: !!opt.force || opt.id != null });
  if (!opt.quiet) for (const r of res) console.log(describe(r));
  const bad = res.filter((r) => r.skipped).length;
  console.log(`꺼낸 클립 ${res.filter((r) => !r.skipped && !r.cached).length} · 이미 있던 것 ${res.filter((r) => r.cached).length} · 건너뜀 ${bad}`);
  process.exit(!opt.all && bad ? 1 : 0);
}
