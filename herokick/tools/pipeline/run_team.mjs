#!/usr/bin/env node
// tools/pipeline/run_team.mjs — 영웅 파이프라인의 로컬 절반을 팀 하나에 한 번에 (FABLE_PLAN 5.1-9 · 8장, PIPELINE.md ③ ⑥ ⑦).
// Higgsfield 가 만든 파일을 받은 함(inbox)에 넣고 돌리면, 로컬에서 할 일(다듬기 · 검사 · 클립 · 싸기 · 시험 · 검수 그림 · 2D 다듬기)을
// 모두 하고 게임이 읽는 열쇠(assets/…)에 쓴다. 영웅마다 무엇이 빠졌는지 알려 준다. 이 스크립트는 Higgsfield 를 부르지 않는다.
//
//   node tools/pipeline/run_team.mjs <teamId> [--hero a,b] [--inbox DIR] [--assets DIR] [--work DIR] [--skip loadtest,preview,clips] [--force] [--json FILE]
//   node tools/pipeline/run_team.mjs <teamId> --dry-run [--prompts] [--multiview] [--json FILE]    아직 필요한 Higgsfield 호출 목록 (부르지 않는다)
//   node tools/pipeline/run_team.mjs <teamId> --init                                              받은 함 폴더와 안내문 만들기
//   node tools/pipeline/run_team.mjs <teamId> --standin <heroId>                                  기존 파일로 대역 받은 함 만들기 (시험용)
//
// 받은 함(기본 tools/pipeline/.work/inbox — git 밖): <inbox>/<teamId>/<heroId>/ 아래
//   design.png|jpg|webp   ① 디자인 그림 (정면 A자세)            sheet.png   (선택) 턴어라운드 시트
//   model.glb             ② Tripo 3D (리깅 전)                  rigged.glb  ⑤ Meshy 리깅 (+ 덤 클립 1개)    clips/*.glb (선택) 클립만 더 든 리깅 GLB
//   portrait.*  cutin.*  cutin_ult.* (주장)  full.*             2D 그림                                    meta.json   (선택) job_id · 크레딧 · actionId
// 자세한 표와 예시는 tools/pipeline/README.md.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { HK, PIPE, readJSON, gameNames } from './lib/names.mjs';
import { inspectStatic, inspectRigged, clipSrcName } from './lib/heroglb.mjs';
import { phaseStatus } from './ledger.mjs';

const BLENDER_PY = process.env.HK_BLENDER_PY || '/opt/hk-venv/bin/python';
const PY = process.env.HK_PY || 'python3';
const SPECS = readJSON(path.join(PIPE, 'asset_specs.json'));
const PROMPTS = readJSON(path.join(PIPE, 'prompts.json'));
const KB = 1024;
const IMG_EXT = ['.png', '.jpg', '.jpeg', '.webp'];

// ───────────────────────── 인자 ─────────────────────────
function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const [k, v] = a.slice(2).split('=');
    const flags = ['dry-run', 'prompts', 'multiview', 'init', 'force', 'help', 'apply-clips', 'quiet', 'record'];
    if (v !== undefined) o[k] = v;
    else if (flags.includes(k)) o[k] = true;
    else o[k] = argv[++i];
  }
  return o;
}
const opt = parseArgs(process.argv.slice(2));
const HELP = `쓰는 법: node tools/pipeline/run_team.mjs <teamId> [선택]
  (선택 없음)          받은 함의 파일로 로컬 단계를 모두 돌려 게임 열쇠에 쓴다
  --dry-run            영웅마다 아직 필요한 Higgsfield 호출(모델 id · params · 프롬프트 틀 · 예상 크레딧)만 적는다. 아무것도 부르지 않는다
     --prompts         틀을 채운 프롬프트 글까지 적는다
     --multiview       C1 에서 다면 입력을 고른 경우로 (시트 + tripo_h3_1_multiview_to_3d)
  --init               받은 함 폴더 <inbox>/<teamId>/<heroId>/ 와 안내문(_받을것.txt)을 만든다
  --standin <heroId>   기존 파일(.work/<id>/, assets/heroes/<id>.glb)과 Blender 렌더로 대역 받은 함을 만든다 (시험용)
  --hero a,b           그 영웅만
  --inbox DIR          받은 함 (기본 tools/pipeline/.work/inbox)
  --assets DIR         결과를 쓸 에셋 뿌리 (기본 herokick/assets). 시험은 tools/pipeline/.work/_stage/assets
  --work DIR           작업 폴더 (기본 tools/pipeline/.work)
  --skip a,b           건너뛸 단계: static, albedo, clips, pack, loadtest, preview, images
  --apply-clips        덤 클립을 assets/clips 에 실제로 짓는다 (tools/animlib/build.mjs). 없으면 --dry 로 지어 보기만
  --force              작업 폴더의 다른 파일을 .bak 로 옮기고 덮어쓴다 · 이미 꺼낸 클립도 다시
  --json FILE          보고서를 JSON 으로
  --record             시험용 뿌리에 쓸 때도 기록 manifest/<heroId>.json 을 쓴다 (HK_MANIFEST_DIR 로 다른 폴더)
팀 id 는 src/data/roster.json 의 teams[].id (8장의 새 팀도 roster 에 넣으면 그대로 된다).`;
if (opt.help || !opt._[0]) { console.log(HELP); process.exit(opt.help ? 0 : 2); }

const NAMES = await gameNames();
const teamId = opt._[0];
const team = NAMES.teams.find((t) => t.id === teamId);
if (!team) { console.error(`모르는 팀: ${teamId} (있는 팀: ${NAMES.teams.map((t) => t.id).join(' ')})`); process.exit(2); }
const INBOX = path.resolve(opt.inbox ?? path.join(PIPE, '.work/inbox'));
const ASSETS = path.resolve(opt.assets ?? path.join(HK, 'assets'));
const REAL_ASSETS = ASSETS === path.join(HK, 'assets');
const WORK = path.resolve(opt.work ?? path.join(PIPE, '.work'));
const SKIP = new Set(String(opt.skip ?? '').split(',').filter(Boolean));
const heroIds = opt.hero ? String(opt.hero).split(',') : team.lineup;
for (const h of heroIds) if (!NAMES.heroes[h] || NAMES.heroes[h].team !== teamId) { console.error(`영웅 ${h} 는 팀 ${teamId} 에 없음`); process.exit(2); }

const rel = (p) => path.relative(HK, p) || '.';
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const exists = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const findIn = (dir, base) => { for (const e of IMG_EXT) { const f = path.join(dir, base + e); if (exists(f)) return f; } return null; };
const keyOf = (pattern, heroId) => pattern.replace('{heroId}', heroId);
const say = (...a) => { if (!opt.quiet) console.log(...a); };

function run(cmd, args, { timeout = 600000, cwd = HK } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status ?? (r.error ? 99 : 0), out: (r.stdout ?? '') + (r.stderr ?? ''), error: r.error?.message };
}
const lastJSON = (out, tag) => { const line = out.split('\n').reverse().find((l) => l.startsWith(tag + ' ')); try { return line ? JSON.parse(line.slice(tag.length + 1)) : null; } catch { return null; } };

// ───────────────────────── 받은 함 ─────────────────────────
function inboxFiles(heroId) {
  const dir = path.join(INBOX, teamId, heroId);
  const f = {
    dir, design: findIn(dir, 'design'), sheet: findIn(dir, 'sheet'),
    model: exists(path.join(dir, 'model.glb')) ? path.join(dir, 'model.glb') : null,
    rigged: exists(path.join(dir, 'rigged.glb')) ? path.join(dir, 'rigged.glb') : null,
    portrait: findIn(dir, 'portrait'), cutin: findIn(dir, 'cutin'), cutin_ult: findIn(dir, 'cutin_ult'), full: findIn(dir, 'full'),
    clips: [], meta: readJSON(path.join(dir, 'meta.json'), {}) ?? {},
  };
  try { f.clips = fs.readdirSync(path.join(dir, 'clips')).filter((n) => n.endsWith('.glb')).map((n) => path.join(dir, 'clips', n)); } catch { /* 없어도 된다 */ }
  return f;
}

/** 받은 파일을 작업 폴더로 (같으면 그대로, 다르면 --force 일 때만 .bak 로 옮기고 덮어씀) */
function intake(src, dst, log) {
  if (!src) return exists(dst) ? dst : null;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (exists(dst)) {
    if (sha(src) === sha(dst)) return dst;
    if (!opt.force) { log.warn(`${rel(dst)} 가 받은 파일과 다름 — 작업 폴더의 것을 씀 (--force 로 바꿈)`); return dst; }
    const bak = dst.replace(/(\.\w+)$/, `.${new Date().toISOString().replace(/[:.]/g, '').slice(0, 15)}.bak$1`);
    fs.renameSync(dst, bak); log.info(`이전 파일 → ${rel(bak)}`);
  }
  fs.copyFileSync(src, dst);
  return dst;
}

function bonusClipFor(heroId, meta) {
  if (meta?.rig?.actionId != null) return { actionId: meta.rig.actionId, src: meta.rig.clipName ?? null, from: 'meta.json' };
  const b = readJSON(path.join(PIPE, 'bonus_clips.json'), {}) ?? {};
  if (b.assign?.[heroId]) return { ...b.assign[heroId], from: 'bonus_clips.json assign' };
  return null;
}

// ───────────────────────── 한 영웅 ─────────────────────────
function makeLog(heroId) {
  const steps = [];
  const add = (st, step, msg, extra) => { steps.push({ st, step, msg, ...(extra ?? {}) }); say(`  [${st.padEnd(4)}] ${step.padEnd(9)} ${msg}`); };
  return {
    steps, ok: (s, m, e) => add('OK', s, m, e), fail: (s, m, e) => add('FAIL', s, m, e), warnS: (s, m, e) => add('WARN', s, m, e),
    miss: (s, m, e) => add('MISS', s, m, e), skip: (s, m, e) => add('SKIP', s, m, e),
    warn: (m) => add('WARN', '-', m), info: (m) => add('INFO', '-', m),
  };
}

async function processHero(heroId) {
  const hero = NAMES.heroes[heroId];
  const W = path.join(WORK, heroId);
  fs.mkdirSync(W, { recursive: true });
  const inb = inboxFiles(heroId);
  say(`\n── ${hero.name} (${heroId}) ${hero.captain ? '· 주장 ' : ''}· ${hero.build} · ${hero.role} · 원소 ${hero.element}`);
  const log = makeLog(heroId);
  const out = { id: heroId, name: hero.name, captain: hero.captain, outputs: {}, missing: [], steps: log.steps, checks: {} };

  // ① 디자인 그림 → 작업 폴더 (모든 2D 그림 · 3D 입력의 참고)
  const designExt = inb.design ? path.extname(inb.design).toLowerCase() : null;
  const design = intake(inb.design, inb.design ? path.join(W, 'design' + (designExt === '.jpeg' ? '.jpg' : designExt)) : (findIn(W, 'design') ?? path.join(W, 'design.png')), log);
  if (design && exists(design)) {
    const ref = path.join(W, 'design_1024.webp');
    if (!exists(ref) || fs.statSync(ref).mtimeMs < fs.statSync(design).mtimeMs) {
      run(PY, ['-I', '-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB"); im.thumbnail((1024,1024)); im.save(sys.argv[2],"WEBP",quality=80,method=6)', design, ref]);
    }
    log.ok('design', `${rel(design)} (참고 그림 ${rel(ref)})`);
  } else { log.miss('design', '디자인 그림 없음 → design.png'); out.missing.push('design'); }

  // (C1 에서 다면 입력을 고른 경우) 턴어라운드 시트 → 앞 · 왼 · 뒤 · 오른 PNG (tripo_h3_1_multiview_to_3d 에 올릴 것)
  if (inb.sheet) {
    const sheet = intake(inb.sheet, path.join(W, 'sheet' + path.extname(inb.sheet).toLowerCase()), log);
    const r = run(PY, [path.join(PIPE, 'img_finish.py'), 'split', sheet, '--out', path.join(W, 'upload'), '--prefix', heroId + '_', '--json']);
    let j = null; try { j = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* 아래 */ }
    if (j?.ok) { log.ok('sheet', `${j.how} → ${j.views.map((v) => rel(v.path)).join(' · ')} (다면 3D 입력, media_upload)`); out.outputs.views = j.views.map((v) => rel(v.path)); }
    else log.warnS('sheet', `시트를 ${SPECS.hero?.views ?? 4}면으로 못 나눔 — ${j ? j.how : r.out.trim().split('\n').pop()}`);
  }

  // ②③ 정지 모델: Blender 다듬기 → 방향 맞추기 → 검사 → 명도 고치기 → 리깅에 올릴 파일
  const raw = intake(inb.model, path.join(W, 'raw.glb'), log);
  if (raw && exists(raw) && !SKIP.has('static')) {
    const clean = path.join(W, 'clean.glb'), oriented = path.join(W, 'oriented.glb');
    const c = run(BLENDER_PY, [path.join(PIPE, 'blender_clean.py'), raw, clean, '--max-tris', String(SPECS.hero.glb.maxTris), '--target-tris', String(SPECS.hero.glb.targetTris)]);
    const cr = lastJSON(c.out, 'CLEAN');
    if (c.code || !cr) log.fail('clean', 'blender_clean.py 실패: ' + c.out.split('\n').slice(-4).join(' / '));
    else (cr.ok ? log.ok : log.fail)('clean', `삼각형 ${cr.trisIn} → ${cr.trisOut}${cr.decimated ? ' (줄임)' : ''} · 겹친 점 ${cr.mergedVerts} 합침 · 섬 ${cr.islands}개 중 ${cr.islandsRemoved}개 지움 · 떨어진 점/선 ${cr.looseRemoved}`, { report: cr });
    if (cr) {
      const o = run('node', [path.join(PIPE, 'lib/orient.mjs'), clean, oriented, opt.front ?? 'auto']);
      if (o.code) log.fail('orient', 'orient.mjs 실패: ' + o.out.trim().split('\n').pop());
      else {
        const si = inspectStatic(oriented, { oriented: true }); out.checks.static = si;
        const front = (o.out.match(/앞 = (\S+)/) ?? [])[1] ?? opt.front;
        (si.ok ? log.ok : log.fail)('orient', `앞 ${front} → +Z · 발 y 0 · 키 ${si.size[1]} · A자세 폭/키 ${si.aPose} · 발끝 앞 ${si.toe.front}/뒤 ${si.toe.back}${si.problems.length ? ' · ' + si.problems.join(' · ') : ''}`);
        for (const w of si.warnings) log.warnS('orient', w);
        const up = path.join(W, 'upload', `${heroId}_oriented.glb`);
        fs.mkdirSync(path.dirname(up), { recursive: true });
        if (!SKIP.has('albedo')) {
          const a = run(PY, [path.join(PIPE, 'albedo.py'), 'fix', oriented, up, '--jpeg', '92', '--preview', path.join(W, 'albedo_static.png')]);
          const ar = lastJSON(a.out, 'ALBEDO'); out.checks.albedoStatic = ar;
          if (!ar) log.fail('albedo', 'albedo.py 실패: ' + a.out.split('\n').slice(-3).join(' / '));
          else if (ar.fixed) log.warnS('albedo', `어두운 텍셀 ${(ar.before.darkFrac * 100).toFixed(1)}% (기준 ≤ ${SPECS.hero.albedo.maxDarkFrac * 100}%) → 명도를 들어 올림 ${(ar.after.darkFrac * 100).toFixed(1)}% · 비교 ${rel(path.join(W, 'albedo_static.png'))}`);
          else log.ok('albedo', `어두운 텍셀 ${(ar.before.darkFrac * 100).toFixed(1)}% · 순백 ${(ar.before.whiteFrac * 100).toFixed(1)}%`);
        } else fs.copyFileSync(oriented, up);
        if (!SKIP.has('preview')) {
          const v = run(BLENDER_PY, [path.join(PIPE, 'render_hero.py'), up, path.join(W, 'static_views4.png'), '--mode', 'views4']);
          (v.code ? log.fail : log.ok)('static4', v.code ? 'render_hero.py 실패' : `리깅 전 4방향 ${rel(path.join(W, 'static_views4.png'))} — 0번(정면)이 앞인지 눈으로`);
        }
        out.outputs.upload = { path: rel(up), bytes: fs.statSync(up).size };
        if (!inb.rigged && !exists(path.join(W, 'rigged.glb'))) log.info(`리깅에 올릴 파일: ${rel(up)} (PIPELINE ④ media_upload → PUT → media_confirm, ⑤ meshy_rigging height_meters 1.8)`);
      }
    }
  } else if (!raw || !exists(raw)) {
    if (!inb.rigged && !exists(path.join(W, 'rigged.glb'))) { log.miss('model', '3D 모델 없음 → model.glb (tripo_h3_1_image_to_3d)'); out.missing.push('model'); }
    else log.skip('model', '리깅된 모델이 있어 정지 모델 단계는 건너뜀');
  }

  // ⑤ 리깅된 모델: 검사 → 명도 → 클립 → 싸기 → 시험 → 검수 그림
  const rigged = intake(inb.rigged, path.join(W, 'rigged.glb'), log);
  const glbKey = keyOf(SPECS.hero.glb.key, heroId);
  if (rigged && exists(rigged)) {
    const ri = inspectRigged(rigged); out.checks.rigged = ri;
    (ri.ok ? log.ok : log.fail)('rig', `뼈 ${ri.joints} · 삼각형 ${ri.tris} · 키 ${ri.height} m · 발 y ${ri.footY} · 발끝 +Z ${ri.toeZ?.join('/')} · 왼쪽 +X ${ri.leftX?.join('/')} · 클립 ${ri.anims.map((a) => clipSrcName(a.name)).join(', ') || '없음'}${ri.problems.length ? ' · ' + ri.problems.join(' · ') : ''}`);
    for (const w of ri.warnings) log.warnS('rig', w);
    let packIn = rigged;
    if (!SKIP.has('albedo')) {
      const fixed = path.join(W, 'rigged_fixed.glb');
      const a = run(PY, [path.join(PIPE, 'albedo.py'), 'fix', rigged, fixed, '--preview', path.join(W, 'albedo.png')]);
      const ar = lastJSON(a.out, 'ALBEDO'); out.checks.albedo = ar;
      if (!ar) log.fail('albedo', 'albedo.py 실패: ' + a.out.split('\n').slice(-3).join(' / '));
      else {
        packIn = fixed;
        if (ar.fixed) log.warnS('albedo', `어두운 텍셀 ${(ar.before.darkFrac * 100).toFixed(1)}% (V<${SPECS.hero.albedo.darkV}, 기준 ≤ ${SPECS.hero.albedo.maxDarkFrac * 100}%) → 들어 올림 ${(ar.after.darkFrac * 100).toFixed(1)}% · 중앙 명도 ${ar.before.vMedian} → ${ar.after.vMedian} · 비교 ${rel(path.join(W, 'albedo.png'))}`);
        else log.ok('albedo', `어두운 텍셀 ${(ar.before.darkFrac * 100).toFixed(1)}% · 순백 ${(ar.before.whiteFrac * 100).toFixed(1)}%`);
      }
    }
    // 덤 클립 → .work/_clips/<번호>/raw.json (animlib) → clip_plan 으로 지어 보기
    if (!SKIP.has('clips')) clipStep(heroId, rigged, inb, ri, log, out);
    if (!SKIP.has('pack') && ri.ok) {
      const dst = path.join(ASSETS, glbKey);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      const p = run('node', [path.join(PIPE, 'lib/pack.mjs'), packIn, dst, '--tex=1024', '--fmt=webp']);
      if (p.code) log.fail('pack', 'pack.mjs 실패: ' + p.out.trim().split('\n').pop());
      else {
        const pi = inspectRigged(dst), bytes = fs.statSync(dst).size, budget = SPECS.hero.glb.budgetKB;
        out.outputs[glbKey] = { path: rel(dst), bytes, budgetKB: budget, tris: pi.tris };
        (pi.ok && bytes <= budget * KB ? log.ok : log.fail)('pack', `${glbKey} ${(bytes / KB).toFixed(0)} KB / ${budget} KB · 삼각형 ${pi.tris} · ${p.out.match(/그림 [^\n]+/)?.[0] ?? ''}${pi.problems.length ? ' · ' + pi.problems.join(' · ') : ''}`);
        if (!SKIP.has('loadtest')) {
          const lt = run('node', [path.join(HK, 'tools/animlib/loadtest.mjs'), dst], { timeout: 900000 });
          const head = lt.out.split('\n').find((l) => l.includes('묶음')) ?? '';
          const tail = lt.out.trim().split('\n').pop();
          out.checks.loadtest = { code: lt.code, summary: head.trim(), result: tail };
          (lt.code === 0 ? log.ok : log.fail)('loadtest', `${tail}${head ? ' — ' + head.replace(/^[^:]+: /, '') : ''}`);
        }
        if (!SKIP.has('preview')) {
          const v4 = path.join(W, 'views4.png'), pv = path.join(W, 'preview.png'), pf = path.join(W, 'preview_f20.png');
          const a = run(BLENDER_PY, [path.join(PIPE, 'render_hero.py'), dst, v4, '--mode', 'views4']);
          const b = run(BLENDER_PY, [path.join(HK, 'tools/blender/preview_glb.py'), dst, pv, '--views', '4']);
          const c = run(BLENDER_PY, [path.join(HK, 'tools/blender/preview_glb.py'), dst, pf, '--views', '4', '--frame', '20']);
          const bad = [a, b, c].filter((r) => r.code);
          (bad.length ? log.fail : log.ok)('preview', bad.length ? 'Blender 렌더 실패' : `4방향 ${rel(v4)} · PIPELINE ⑦ ${rel(pv)} · 덤 클립 20프레임 ${rel(pf)} — 그림을 직접 열어 본다`);
          out.outputs.views4 = rel(v4);
        }
      }
    }
  } else if (exists(path.join(HK, 'assets', glbKey))) {
    log.skip('rig', `받은 리깅 모델 없음 — 게임에 이미 ${glbKey} 가 있다 (C1 에서 새 기준 통과면 다시 안 함, FABLE 3.2)`);
  } else { log.miss('rig', '리깅된 모델 없음 → rigged.glb (meshy_rigging)'); out.missing.push('rig'); }

  // 2D 그림 → WebP 열쇠 (img_finish.py)
  if (!SKIP.has('images')) {
    for (const st of PROMPTS.heroSteps.filter((s) => s.key)) {
      if (st.captainOnly && !hero.captain) continue;
      const src = inb[st.step], key = keyOf(st.key, heroId);
      if (!src) {
        if (exists(path.join(HK, 'assets', key))) log.skip(st.step, `받은 그림 없음 — 게임에 이미 ${key}`);
        else { log.miss(st.step, `${st.label} 없음 → ${st.inbox[0]}`); out.missing.push(st.step); }
        continue;
      }
      const isStandin = Array.isArray(inb.meta?.standin) && inb.meta.standin.includes(path.basename(src));
      if (isStandin && REAL_ASSETS) { log.warnS(st.step, `${path.basename(src)} 은 대역(meta.json standin) — 진짜 에셋 ${key} 에는 쓰지 않음`); out.missing.push(st.step); continue; }
      const r = run(PY, [path.join(PIPE, 'img_finish.py'), 'key', src, '--key', key, '--assets', ASSETS, '--json']);
      let j = null; try { j = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* 아래 */ }
      if (!j) { log.fail(st.step, 'img_finish.py 실패: ' + r.out.trim().split('\n').slice(-2).join(' / ')); continue; }
      out.outputs[key] = { path: rel(j.path), bytes: j.bytes, budgetKB: j.budgetKB, w: j.w, h: j.h, q: j.q, alpha: j.alpha };
      (j.ok ? log.ok : log.fail)(st.step, `${key} ${j.w}×${j.h} ${(j.bytes / KB).toFixed(1)} KB / ${j.budgetKB} KB · q${j.q}${j.alpha ? ' · 알파' : ''} ← ${path.basename(src)} ${j.srcSize.join('×')}${isStandin ? ' (대역)' : ''}`);
      for (const w of j.warnings ?? []) log.warnS(st.step, w);
    }
  }

  // 기록 (PIPELINE.md 의 manifest/<heroId>.json) — 진짜 에셋에 쓸 때만
  out.fail = log.steps.filter((s) => s.st === 'FAIL').length;
  out.warn = log.steps.filter((s) => s.st === 'WARN').length;
  if (REAL_ASSETS || opt.record) writeManifest(heroId, inb, out);
  return out;
}

function clipStep(heroId, rigged, inb, ri, log, out) {
  const sources = [{ file: rigged, anims: ri.anims.map((a) => a.name), meta: bonusClipFor(heroId, inb.meta) }];
  for (const f of inb.clips) {
    try { const r = inspectRigged(f); sources.push({ file: f, anims: r.anims.map((a) => a.name), meta: null }); } catch (e) { log.fail('clips', `${path.basename(f)}: ${e.message}`); }
  }
  const plan = readJSON(path.join(PIPE, 'clip_plan.json'), {});
  const actions = readJSON(path.join(PIPE, 'meshy_actions.json'), {})?.actions ?? [];
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ids = [];
  for (const s of sources) for (const an of s.anims) {
    const src = clipSrcName(an);
    let id = s.meta && s.anims.length === 1 ? s.meta.actionId : null;
    if (id == null) id = actions.find((a) => norm(a[1]) === norm(src))?.[0] ?? null;
    if (id == null) { log.warnS('clips', `${src}: Meshy 번호를 찾지 못함 — meta.json 의 rig.actionId 로 알려 줄 것`); continue; }
    const rawJson = path.join(WORK, '_clips', String(id), 'raw.json');
    const had = exists(rawJson);
    if (!had || opt.force) {
      const args = [path.join(HK, 'tools/animlib/extract.mjs'), s.file, `--id=${id}`, '--quiet'];
      if (s.anims.length > 1) args.push(`--anim=${an}`);
      if (opt.force) args.push('--force');
      const r = run('node', args);
      if (r.code) { log.fail('clips', `extract.mjs ${id} 실패: ${r.out.trim().split('\n').pop()}`); continue; }
    }
    const owned = (plan.owned ?? []).find((o) => o.actionId === id);
    const buy = (plan.buy ?? []).find((b) => b.actionId === id);
    const names = owned?.have ?? buy?.clips?.map((c) => c.n ?? c.name) ?? [];
    ids.push({ id, src, names, file: rel(s.file), raw: rel(rawJson), extracted: !had || !!opt.force });
    log.ok('clips', `${src} = Meshy ${id} → ${rel(rawJson)}${had && !opt.force ? ' (이미 있음)' : ''} · clip_plan: ${owned ? '이미 산 것(owned) → ' + names.join(', ') : buy ? '배정표 buy 슬롯 ' + buy.slot + ' → ' + names.join(', ') : '배정표에 없음 — 새 덤 클립 (overrides.json · clip_plan.json 에 줄을 더하면 build.mjs 가 짓는다)'}`);
  }
  const buildable = [...new Set(ids.flatMap((x) => x.names))];
  if (buildable.length) {
    const args = [path.join(HK, 'tools/animlib/build.mjs'), '--no-extract', '--quiet'];
    if (!opt['apply-clips']) args.push('--dry', `--only=${buildable.join(',')}`);
    const r = run('node', args, { timeout: 900000 });
    const line = r.out.trim().split('\n').filter((l) => /클립|묶음/.test(l)).pop() ?? r.out.trim().split('\n').pop();
    (r.code ? log.fail : log.ok)('clipmerge', `${opt['apply-clips'] ? 'assets/clips 에 지음' : '지어 보기(--dry, 쓰지 않음)'}: ${buildable.join(', ')} — ${line}`);
  }
  out.clips = ids;
}

function writeManifest(heroId, inb, out) {
  const dir = process.env.HK_MANIFEST_DIR ? path.resolve(process.env.HK_MANIFEST_DIR) : path.join(PIPE, 'manifest');
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, heroId + '.json');
  const m = readJSON(f, { id: heroId }) ?? { id: heroId };
  for (const k of ['design', 'model', 'rig']) if (inb.meta?.[k]) m[k] = { ...(m[k] ?? {}), ...inb.meta[k] };
  const g = out.outputs[keyOf(SPECS.hero.glb.key, heroId)];
  if (g) m.files = { ...(m.files ?? {}), glb: g.path, bytes: g.bytes };
  m.local = { date: new Date().toISOString().slice(0, 10), outputs: out.outputs, missing: out.missing, fail: out.fail, warn: out.warn,
    albedo: out.checks.albedo ? { before: out.checks.albedo.before?.darkFrac, after: out.checks.albedo.after?.darkFrac ?? null } : undefined, loadtest: out.checks.loadtest?.result };
  const credits = ['design', 'model', 'rig'].reduce((a, k) => a + (Number(m[k]?.credits) || 0), 0);
  if (credits) m.creditsTotal = credits;
  fs.writeFileSync(f, JSON.stringify(m, null, 1) + '\n');
}

// ───────────────────────── --dry-run ─────────────────────────
function fill(tpl, hero) {
  const els = PROMPTS.elementColors;
  return PROMPTS.templates[tpl]
    .replaceAll('{look}', hero.lookPrompt ?? '')
    .replaceAll('{element_color}', els[hero.element] ?? 'golden')
    .replaceAll('{team_colors}', `${team.colors.primary} and ${team.colors.secondary}`);
}

function dryRun() {
  const prevReport = readJSON(path.join(WORK, `report_${teamId}.json`), null);
  const bonus = readJSON(path.join(PIPE, 'bonus_clips.json'), {}) ?? {};
  const queue = [...(bonus.queue ?? [])];
  const report = { team: teamId, heroes: [], totals: { min: 0, max: 0 } };
  const phase = PROMPTS.teamPhase[teamId] ?? PROMPTS.teamPhase._default;
  console.log(`팀 ${team.name} (${teamId}) — 아직 필요한 Higgsfield 호출 (부르지 않음, 단가 FABLE 4.1)${opt.multiview ? ' · 다면 입력' : ' · 한 장 입력'}\n`);
  for (const heroId of heroIds) {
    const hero = NAMES.heroes[heroId], W = path.join(WORK, heroId);
    const inb = { ...inboxFiles(heroId) };
    // meta.json 의 standin 목록에 든 파일은 대역(Blender 렌더) — 있어도 "필요"로 센다
    const standins = Array.isArray(inb.meta?.standin) ? inb.meta.standin : [];
    const standinNote = {};
    for (const [k, f] of Object.entries(inb)) if (typeof f === 'string' && standins.includes(path.basename(f))) { standinNote[k] = path.basename(f); delete inb[k]; }
    const prevAlbedo = (prevReport?.heroes ?? []).find((h) => h.id === heroId)?.steps?.filter((x) => x.step === 'albedo').pop();
    const haveDesign = !!(inb.design || findIn(W, 'design'));
    const haveRig = !!(inb.rigged || exists(path.join(W, 'rigged.glb')));
    const haveGame = (k) => exists(path.join(HK, 'assets', k)) || exists(path.join(ASSETS, k));
    const haveGLB = haveGame(keyOf(SPECS.hero.glb.key, heroId));
    const haveModel = !!(inb.model || exists(path.join(W, 'raw.glb'))) || haveRig;
    const calls = [], have = [];
    const lines = { model: [0, 0], '2d': [0, 0] };
    for (const st of PROMPTS.heroSteps) {
      if (st.captainOnly && !hero.captain) continue;
      let status = null;
      if (st.step === 'design') status = haveDesign ? `있음 (${rel(inb.design ?? findIn(W, 'design'))})` : null;
      else if (st.step === 'sheet') { if (!opt.multiview) continue; status = inb.sheet ? '있음' : null; }
      else if (st.step === 'model') status = haveModel ? '있음 (받은 함 / 작업 폴더)' : haveGLB ? `게임에 ${keyOf(SPECS.hero.glb.key, heroId)} 있음 — C1 에서 새 기준(2.1) 통과면 다시 안 함` : null;
      else if (st.step === 'rig') status = haveRig ? '있음 (받은 함 / 작업 폴더)' : haveGLB ? `게임에 ${keyOf(SPECS.hero.glb.key, heroId)} 있음` : null;
      else status = inb[st.step] ? `받은 함에 있음 (${path.basename(inb[st.step])})` : haveGame(keyOf(st.key, heroId)) ? `게임에 ${keyOf(st.key, heroId)} 있음` : null;
      if (status && (st.step === 'model' || st.step === 'rig') && prevAlbedo) status += ` · 지난 실행 albedo: ${prevAlbedo.msg.split(' · 비교')[0]}${st.step === 'model' ? ' — FABLE 3.2: 새 기준(2.1) 통과면 3D·리깅 다시 안 함, C1 에서 결정' : ''}`;
      if (status) { have.push(`${st.step}: ${status}`); continue; }
      const model = st.step === 'model' && opt.multiview ? st.alt.model : st.model;
      const unit = st.step === 'model' && opt.multiview ? st.alt.unit : st.unit;
      const params = { ...st.params };
      if (st.step === 'rig') {
        const as = bonusClipFor(heroId, inb.meta) ?? (queue.length ? { ...queue.shift(), from: 'bonus_clips.json queue (가배정)' } : null);
        params.animation_action_id = as ? as.actionId : '미정 (FABLE 6.1: 일요일 animation_actions 로 정함)';
        if (as) params._bonus = `${as.src ?? ''} ${as.for ? '— ' + as.for : ''} (${as.from})`.trim();
      }
      if (standinNote[st.step]) params._standin = standinNote[st.step];
      const c = { step: st.step, label: st.label, tool: st.tool, model, params, template: st.template ?? null, refs: (st.step === 'model' && opt.multiview ? st.alt.refs : null) ?? st.refs ?? [], unit, tries: st.tries, note: (st.step === 'model' && opt.multiview ? st.alt.note : st.note) ?? null,
        estimate: st.tool === 'generate_3d' ? 'generate_3d 에 같은 params + get_cost:true (두 번 확인)' : `estimate_image_cost(같은 params)`, src: st.src, needs: st.needs ?? null, optional: st.optional ?? null };
      if (opt.prompts && st.template) c.prompt = fill(st.template, hero);
      calls.push(c);
      if (unit != null) { lines[st.line][0] += unit * st.tries[0]; lines[st.line][1] += unit * st.tries[1]; }
    }
    const min = lines.model[0] + lines['2d'][0], max = lines.model[1] + lines['2d'][1];
    const caps = PROMPTS.heroCaps, cap2d = hero.captain ? caps['2dCaptain'] : caps['2d'], capHero = hero.captain ? caps.captain : caps.hero;
    const warn = [];
    if (lines.model[1] > caps.model) warn.push(`모델 줄 최대 ${lines.model[1]} > 상한 ${caps.model}`);
    if (lines['2d'][1] > cap2d) warn.push(`2D 줄 최대 ${lines['2d'][1]} > 상한 ${cap2d}`);
    if (max > capHero) warn.push(`영웅 최대 ${max} > 상한 ${capHero}`);
    report.heroes.push({ id: heroId, name: hero.name, captain: hero.captain, calls, have, credits: { min, max, model: lines.model, '2d': lines['2d'] }, warn });
    report.totals.min += min; report.totals.max += max;
    console.log(`■ ${hero.name} (${heroId})${hero.captain ? ' · 주장' : ''} — 호출 ${calls.length}개 · 예상 ${min} ~ ${max} 크레딧 (모델 줄 ${lines.model.join('~')}/${caps.model} · 2D 줄 ${lines['2d'].join('~')}/${cap2d} · 영웅 상한 ${capHero})`);
    for (const h of have) console.log(`    있음  ${h}`);
    for (const c of calls) {
      const ps = Object.entries(c.params).filter(([k]) => !k.startsWith('_')).map(([k, v]) => `${k}:${JSON.stringify(v)}`).join(' ');
      console.log(`    필요  ${c.step.padEnd(9)} ${c.tool} model:'${c.model}' ${ps}${c.template ? ` · 틀 ${c.template}` : ''}${c.refs.length ? ` · 참고 ${c.refs.join(',')}(image_references)` : ''} · ${c.unit ?? '미확인'} × ${c.tries.join('~')}회${c.optional ? ` · ${c.optional}` : ''}`);
      console.log(`          견적 먼저: ${c.estimate}${c.params._bonus ? ` · 덤 클립 ${c.params._bonus}` : ''}${c.params._standin ? ` · 받은 함의 ${c.params._standin} 은 대역(Blender 렌더)` : ''}${c.needs ? `\n          준비: ${c.needs}` : ''}${c.note ? `\n          메모: ${c.note}` : ''}`);
      if (c.prompt) console.log(`          프롬프트: ${c.prompt}`);
    }
    for (const w of warn) console.log(`    경고  ${w}`);
  }
  const st = phaseStatus(phase);
  report.phase = { phase, cap: st.cap, spent: st.spent, remaining: st.remaining };
  console.log(`\n합계 ${report.totals.min} ~ ${report.totals.max} 크레딧 · ${phase}단계 상한 ${st.cap} (장부의 청구 ${st.spent}, 남음 ${st.remaining})${report.totals.max > st.remaining ? ' — 최대로 가면 남은 상한을 넘음: 멈추고 보고 (FABLE 4)' : ''}`);
  console.log('규칙: 생성마다 같은 params 로 견적 → 생성 → node tools/pipeline/ledger.mjs add 로 청구 기록 (FABLE 4). 이 명령은 아무것도 부르지 않았다.');
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(report, null, 1));
  return report;
}

// ───────────────────────── --init · --standin ─────────────────────────
function initInbox() {
  for (const heroId of heroIds) {
    const hero = NAMES.heroes[heroId], dir = path.join(INBOX, teamId, heroId);
    fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
    const lines = [`${hero.name} (${heroId}) — 받은 함. 파일을 이 이름으로 넣고 node tools/pipeline/run_team.mjs ${teamId} --hero ${heroId}`, ''];
    for (const st of PROMPTS.heroSteps) {
      if (st.captainOnly && !hero.captain) continue;
      lines.push(`${st.inbox.join(' | ').padEnd(36)} ${st.label} — ${st.model}${st.key ? ' → assets/' + keyOf(st.key, heroId) : st.step === 'rig' ? ' → assets/heroes/' + heroId + '.glb' : ''}${st.optional ? ' (' + st.optional + ')' : ''}`);
    }
    lines.push('clips/*.glb                          (선택) 클립만 더 든 리깅 GLB (meshy_multi_animation 등)');
    lines.push('meta.json                            (선택) {"design":{"job_id","prompt","credits"},"model":{...},"rig":{"job_id","credits","actionId","clipName"}}');
    fs.writeFileSync(path.join(dir, '_받을것.txt'), lines.join('\n') + '\n');
    say(`${rel(dir)}/`);
  }
}

function standin(heroId) {
  const hero = NAMES.heroes[heroId];
  if (!hero || hero.team !== teamId) { console.error(`영웅 ${heroId} 는 팀 ${teamId} 에 없음`); process.exit(2); }
  const W = path.join(WORK, heroId), dir = path.join(INBOX, teamId, heroId);
  fs.mkdirSync(dir, { recursive: true });
  const game = path.join(HK, 'assets/heroes', heroId + '.glb');
  const rig = exists(path.join(W, 'rigged.glb')) ? path.join(W, 'rigged.glb') : exists(game) ? game : null;
  if (!rig) { console.error(`대역을 만들 GLB 가 없음: ${rel(path.join(W, 'rigged.glb'))} · ${rel(game)}`); process.exit(1); }
  const made = [];
  const cp = (src, name) => { if (src && exists(src)) { fs.copyFileSync(src, path.join(dir, name)); made.push(`${name} ← ${rel(src)}`); return true; } return false; };
  const r = (mode, name, extra = []) => {
    const o = run(BLENDER_PY, [path.join(PIPE, 'render_hero.py'), rig, path.join(dir, name), '--mode', mode, ...extra]);
    if (o.code) { console.error(o.out.split('\n').slice(-5).join('\n')); process.exit(1); }
    made.push(`${name} ← Blender 렌더 (${mode})`);
  };
  if (!cp(findIn(W, 'design'), 'design' + path.extname(findIn(W, 'design') ?? '.png'))) r('design', 'design.png');
  cp(path.join(W, 'raw.glb'), 'model.glb');
  cp(rig, 'rigged.glb');
  r('portrait', 'portrait.png', ['--bg', team.colors.secondary, '--bg2', team.colors.primary]);
  r('cutin', 'cutin.png', ['--frame', '22']);
  if (hero.captain) r('cutin', 'cutin_ult.png', ['--frame', '26', '--size', '1920x1080', '--bg', team.colors.secondary, '--yaw', '20']);
  r('full', 'full.png');
  // 어느 파일이 Blender 대역이고 어느 것이 진짜 Higgsfield 결과(작업 폴더에 있던 것)인지 적는다 → --dry-run 은 대역을 "필요"로 센다
  const standinFiles = made.filter((m) => m.includes('Blender 렌더')).map((m) => m.split(' ')[0]);
  const ledger = readJSON(path.join(PIPE, 'manifest/ledger.json'), {}) ?? {};
  const paid = (model) => (ledger.entries ?? []).filter((e) => e.hero === heroId && e.model === model).reduce((a, e) => a + (Number(e.charged) || 0), 0) || undefined;
  const b = bonusClipFor(heroId, null);
  const meta = { standin: standinFiles, note: '대역 받은 함 — standin 에 적힌 파일은 Blender 렌더(시험용), 나머지는 작업 폴더에 있던 진짜 Higgsfield 결과. 진짜가 오면 그 파일을 바꾸고 standin 에서 이름을 지운다.', made,
    design: { credits: paid('seedream_5_5') }, model: { credits: paid('tripo_h3_1_image_to_3d') },
    rig: { credits: paid('meshy_rigging'), ...(b ? { actionId: b.actionId, clipName: b.src } : {}) } };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 1) + '\n');
  console.log(`대역 받은 함 ${rel(dir)}/\n  ` + made.join('\n  '));
}

// ───────────────────────── 시작 ─────────────────────────
if (opt.init) { initInbox(); process.exit(0); }
if (opt.standin) { standin(String(opt.standin)); process.exit(0); }
if (opt['dry-run']) { dryRun(); process.exit(0); }

console.log(`팀 ${team.name} (${teamId}) · 받은 함 ${rel(path.join(INBOX, teamId))} · 결과 ${rel(ASSETS)}${REAL_ASSETS ? '' : ' (시험용 뿌리)'} · 작업 ${rel(WORK)}`);
const t0 = Date.now();
const results = [];
for (const h of heroIds) results.push(await processHero(h));
console.log(`\n── 요약 (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
for (const r of results) {
  const outs = Object.entries(r.outputs).filter(([k]) => k.includes('/') && !k.startsWith('upload')).map(([k, v]) => `${k} ${(v.bytes / KB).toFixed(0)} KB`);
  console.log(`${r.fail ? 'FAIL' : r.missing.length ? 'MISS' : 'OK  '} ${r.name} (${r.id}) · 실패 ${r.fail} · 경고 ${r.warn} · 빠진 것: ${r.missing.length ? r.missing.join(', ') : '없음'}${outs.length ? '\n     쓴 것: ' + outs.join(' · ') : ''}`);
}
if (!REAL_ASSETS) console.log(`(시험용 뿌리에 썼다 — 진짜로 넣으려면 --assets 없이 다시. 그 뒤 정적 호스팅 전에 node tools/manifest.mjs)`);
else console.log('기록: tools/pipeline/manifest/<heroId>.json · 정적 호스팅에 올리기 전에 node tools/manifest.mjs (serve.mjs 는 요청마다 새로 만든다)');
const report = { team: teamId, assets: rel(ASSETS), date: new Date().toISOString(), heroes: results };
fs.writeFileSync(path.join(WORK, `report_${teamId}.json`), JSON.stringify(report, null, 1));
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(report, null, 1));
console.log(`보고서: ${rel(path.join(WORK, `report_${teamId}.json`))}${opt.json ? ' · ' + rel(path.resolve(opt.json)) : ''}`);
process.exit(results.some((r) => r.fail) ? 1 : 0);
