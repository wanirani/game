#!/usr/bin/env node
// tools/pipeline/run_team.mjs — 영웅 파이프라인의 로컬 절반을 팀 하나에 한 번에 (FABLE_PLAN 5.1-9 · 8장, PIPELINE.md ③ ⑥ ⑦).
// Higgsfield 가 만든 파일을 받은 함(inbox)에 넣고 돌리면, 로컬에서 할 일(다듬기 · 검사 · 클립 · 싸기 · 시험 · 검수 그림 · 2D 다듬기)을
// 모두 하고 게임이 읽는 열쇠(assets/…)에 쓴다. 영웅마다 무엇이 빠졌는지 알려 준다. 이 스크립트는 Higgsfield 를 부르지 않는다.
//
//   node tools/pipeline/run_team.mjs <teamId> [--hero a,b] [--inbox DIR] [--assets DIR] [--work DIR] [--skip loadtest,preview,clips] [--replace] [--force] [--json FILE]
//   node tools/pipeline/run_team.mjs <teamId> --dry-run [--prompts] [--single-view] [--json FILE]  아직 필요한 Higgsfield 호출 목록 (부르지 않는다)
//   node tools/pipeline/run_team.mjs <teamId> --init                                              받은 함 폴더와 안내문 만들기
//   node tools/pipeline/run_team.mjs <teamId> --standin <heroId>                                  기존 파일로 대역 받은 함 만들기 (시험용)
//
// 받은 함(기본 tools/pipeline/.work/inbox — git 밖): <inbox>/<teamId>/<heroId>/ 아래
//   design.png|jpg|webp   ① 디자인 그림 (정면 A자세)            sheet.png   (선택) 턴어라운드 시트
//   model.glb             ② Tripo 3D (리깅 전)                  rigged.glb  ⑤ Meshy 리깅 (+ 덤 클립 1개)    clips/*.glb (선택) 클립만 더 든 리깅 GLB
//   portrait.*  cutin.*  cutin_ult.* (주장)  full.*             2D 그림                                    meta.json   (선택) job_id · 크레딧 · rig.clipId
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
const PROMPTS = readJSON(process.env.HK_PROMPTS ? path.resolve(process.env.HK_PROMPTS) : path.join(PIPE, 'prompts.json'));   // HK_PROMPTS: 시험용 다른 틀 파일 (selftest 의 가격 미확인 사례)
const KB = 1024;
const IMG_EXT = ['.png', '.jpg', '.jpeg', '.webp'];

// ───────────────────────── 인자 ─────────────────────────
function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const [k, v] = a.slice(2).split('=');
    const flags = ['dry-run', 'prompts', 'multiview', 'single-view', 'init', 'force', 'help', 'apply-clips', 'quiet', 'record', 'replace'];
    if (v !== undefined) o[k] = v;
    else if (flags.includes(k)) o[k] = true;
    else o[k] = argv[++i];
  }
  return o;
}
const opt = parseArgs(process.argv.slice(2));
opt.multiview = !opt['single-view'];   // 네 면 입력이 기본 (2026-12-22 아트 2단계 확정). 옛 --multiview 는 받아 주되 하는 일이 없다
const HELP = `쓰는 법: node tools/pipeline/run_team.mjs <teamId> [선택]
  (선택 없음)          받은 함의 파일로 로컬 단계를 모두 돌려 게임 열쇠에 쓴다
  --dry-run            영웅마다 아직 필요한 Higgsfield 호출(모델 id · params · 프롬프트 틀 · 예상 크레딧)만 적는다. 아무것도 부르지 않는다
     --prompts         틀을 채운 프롬프트 글까지 적는다
     (기본)            네 면 입력: 시트 + tripo_h3_1_multiview_to_3d (--multiview 는 적어도 되고 안 적어도 같다)
     --single-view     옛 방식 한 장 입력으로 (시트 없이 tripo_h3_1_image_to_3d)
  --init               받은 함 폴더 <inbox>/<teamId>/<heroId>/ 와 안내문(_받을것.txt)을 만든다
  --standin <heroId>   기존 파일(.work/<id>/, assets/heroes/<id>.glb)과 Blender 렌더로 대역 받은 함을 만든다 (시험용)
  --hero a,b           그 영웅만
  --inbox DIR          받은 함 (기본 tools/pipeline/.work/inbox)
  --assets DIR         결과를 쓸 에셋 뿌리 (기본 herokick/assets). 시험은 tools/pipeline/.work/_stage/assets
  --work DIR           작업 폴더 (기본 tools/pipeline/.work)
  --skip a,b           건너뛸 단계: static, albedo, clips, pack, loadtest, preview, images
  --apply-clips        덤 클립을 <assets>/clips 에 실제로 짓는다 (tools/animlib/build.mjs). 없으면 --dry 로 지어 보기만
  --replace            이 도구가 쓰지 않은(또는 그 뒤 바뀐) 게임 파일도 바꾼다 — 이전 것은 <work>/_replaced/ 에 남고 보고서에 REPLACED 줄
  --force              --replace + 받은 함과 작업 폴더가 엇갈려도 받은 함 것을 쓴다(작업 폴더 것은 .bak) · 이미 꺼낸 클립도 다시
  --json FILE          보고서를 JSON 으로
  --record             시험용 뿌리에 쓸 때도 기록 manifest/<heroId>.json 을 쓴다 (HK_MANIFEST_DIR 로 다른 폴더)
받은 함 → 작업 폴더: 받은 함에 새(다른) 파일이 오면 작업 폴더 것을 .bak 로 남기고 바꾼다. 작업 폴더 것이 받은 뒤 손으로 바뀌었고
  받은 함도 바뀌었으면(어느 쪽이 맞는지 모름) 그 단계를 FAIL 로 멈추고 --force 를 알려 준다.
작업 폴더 → 게임 열쇠: 새 열쇠는 그냥 쓴다. 이미 있는 열쇠는 이 도구가 지난번에 쓴 그대로일 때만 바꾸고(REPLACED 줄 + 백업),
  다른 데서 온 파일(예: 지금의 heroes/yi_sunsin.glb)은 --replace 없이는 덮지 않는다(KEPT 줄, 끝 코드 3).
--work 와 --assets 는 모든 쓰기를 가둔다: 클립 캐시는 <work>/_clips (ANIMLIB_RAW), --apply-clips 의 묶음은 <assets>/clips (ANIMLIB_CLIPS).
끝 코드: 0 = 문제 없음 · 1 = 어느 영웅에 FAIL · 2 = 인자 오류 · 3 = FAIL 은 없지만 덮지 않은(KEPT) 게임 파일이 있음.
팀 id 는 src/data/roster.json 의 teams[].id (8장의 새 팀도 roster 에 넣으면 그대로 된다).`;
if (opt.help || !opt._[0]) { console.log(HELP); process.exit(opt.help ? 0 : 2); }

const NAMES = await gameNames();
const teamId = opt._[0];
const team = NAMES.teams.find((t) => t.id === teamId);
if (!team) { console.error(`모르는 팀: ${teamId} (있는 팀: ${NAMES.teams.map((t) => t.id).join(' ')})`); process.exit(2); }
const INBOX = path.resolve(opt.inbox ?? path.join(PIPE, '.work/inbox'));
const ASSETS = path.resolve(opt.assets ?? path.join(HK, 'assets'));
const REAL_ASSETS = ASSETS === path.join(HK, 'assets');
const DEFAULT_WORK = path.join(PIPE, '.work');
const WORK = path.resolve(opt.work ?? DEFAULT_WORK);
const SKIP = new Set(String(opt.skip ?? '').split(',').filter(Boolean));
const REPLACE = !!(opt.replace || opt.force);
const heroIds = opt.hero ? String(opt.hero).split(',') : team.lineup;
for (const h of heroIds) if (!NAMES.heroes[h] || NAMES.heroes[h].team !== teamId) { console.error(`영웅 ${h} 는 팀 ${teamId} 에 없음`); process.exit(2); }

const rel = (p) => path.relative(HK, p) || '.';
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const exists = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const findIn = (dir, base) => { for (const e of IMG_EXT) { const f = path.join(dir, base + e); if (exists(f)) return f; } return null; };
const keyOf = (pattern, heroId) => pattern.replace('{heroId}', heroId);
const say = (...a) => { if (!opt.quiet) console.log(...a); };

function run(cmd, args, { timeout = 600000, cwd = HK, env = null } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024, env: env ? { ...process.env, ...env } : process.env });
  return { code: r.status ?? (r.error ? 99 : 0), out: (r.stdout ?? '') + (r.stderr ?? ''), error: r.error?.message };
}
const lastJSON = (out, tag) => { const line = out.split('\n').reverse().find((l) => l.startsWith(tag + ' ')); try { return line ? JSON.parse(line.slice(tag.length + 1)) : null; } catch { return null; } };
const stamp = () => new Date().toISOString().replace(/[:.]/g, '').slice(0, 15);
/** 복사해서 이름 바꾸기 — 대상이 하드 링크여도 다른 쪽(받은 함 · 스냅숏)을 덮어쓰지 않고, 반쯤 쓴 파일이 게임 자리에 남지 않는다 */
function putFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const tmp = `${dst}.${process.pid}.tmp`;
  fs.copyFileSync(src, tmp);
  fs.renameSync(tmp, dst);
}
const inHK = (p) => path.resolve(p).startsWith(HK + path.sep);

// ───────────────────────── 쓰기 가두기 (--work · --assets) ─────────────────────────
// tools/animlib 은 클립 캐시(raw.json)와 묶음(clips/*.glb)의 자리를 환경 변수로만 바꾼다 (core.mjs DIRS).
// 시험용 --work 면 캐시를 <work>/_clips 에, 시험용 --assets 에 --apply-clips 면 묶음을 <assets>/clips 에 쓰게 한다.
let ANIM_ENV = null;
function animEnv(log) {
  if (ANIM_ENV) return ANIM_ENV;
  const env = {};
  const realRaw = path.join(DEFAULT_WORK, '_clips'), realClips = path.join(HK, 'assets/clips');
  if (WORK !== DEFAULT_WORK) {
    env.ANIMLIB_RAW = path.join(WORK, '_clips');
    fs.mkdirSync(env.ANIMLIB_RAW, { recursive: true });
    // --apply-clips 는 묶음 전체를 다시 짓는다 → 시험용 캐시에 없는 원본을 진짜 캐시에서 복사해 둔다 (진짜 캐시는 읽기만)
    if (opt['apply-clips'] && fs.existsSync(realRaw)) {
      let n = 0;
      for (const d of fs.readdirSync(realRaw)) {
        const to = path.join(env.ANIMLIB_RAW, d);
        if (!fs.existsSync(to) && fs.existsSync(path.join(realRaw, d, 'raw.json'))) { fs.cpSync(path.join(realRaw, d), to, { recursive: true }); n++; }
      }
      if (n) log?.info(`시험용 클립 캐시 ${rel(env.ANIMLIB_RAW)} 에 진짜 캐시의 원본 ${n}개를 복사 (--apply-clips 가 묶음 전체를 지으므로)`);
    }
  }
  if (!REAL_ASSETS) {
    const sc = path.join(ASSETS, 'clips');
    if (!exists(path.join(sc, 'index.json')) && opt['apply-clips']) { fs.cpSync(realClips, sc, { recursive: true }); log?.info(`시험용 뿌리에 assets/clips 를 복사 → ${rel(sc)} (--apply-clips 는 여기에만 쓴다)`); }
    if (exists(path.join(sc, 'index.json'))) env.ANIMLIB_CLIPS = sc;   // 없으면 진짜 clips 를 읽기만 한다 (extract 의 기준 뼈대 · build --dry --only 는 쓰지 않는다)
  }
  return (ANIM_ENV = env);
}

// ───────────────────────── 파일 검사 ─────────────────────────
/** GLB 가 온전한가 (머리 · 길이 · 청크 · JSON · 버퍼 길이) → { ok, why } — 잘린 내려받기를 parseGLB 의 RangeError 대신 이름 붙은 FAIL 로 */
function glbHealth(file) {
  let b;
  try { b = fs.readFileSync(file); } catch (e) { return { ok: false, why: `읽지 못함 (${e.code ?? e.message})` }; }
  if (!b.length) return { ok: false, why: '0 바이트' };
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67) return { ok: false, why: `GLB 가 아님 (머리 'glTF' 없음, ${b.length} B)` };
  const ver = b.readUInt32LE(4), total = b.readUInt32LE(8);
  if (ver !== 2) return { ok: false, why: `glTF 판 ${ver} (2 여야 함)` };
  if (total > b.length) return { ok: false, why: `잘림 — 머리에 적힌 길이 ${total} B, 파일은 ${b.length} B` };
  let off = 12, json = null, binLen = 0;
  while (off + 8 <= total) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    if (off + 8 + len > total) return { ok: false, why: `잘림 — 청크(${len} B)가 파일 끝을 넘음` };
    if (type === 0x4e4f534a) { try { json = JSON.parse(b.subarray(off + 8, off + 8 + len).toString('utf8')); } catch (e) { return { ok: false, why: `JSON 청크가 깨짐 (${e.message})` }; } }
    else if (type === 0x004e4942) binLen = len;
    off += 8 + len;
  }
  if (!json) return { ok: false, why: 'JSON 청크가 없음' };
  const need = json.buffers?.[0]?.byteLength ?? 0;
  if (need > binLen) return { ok: false, why: `잘림 — 버퍼 ${need} B 가 필요한데 BIN 청크는 ${binLen} B` };
  return { ok: true, json };
}
/** 그림 파일이 열리는가 (PIL) → { ok, why, w, h } */
function imageHealth(file) {
  let size = 0;
  try { size = fs.statSync(file).size; } catch (e) { return { ok: false, why: `읽지 못함 (${e.code})` }; }
  if (!size) return { ok: false, why: '0 바이트' };
  const r = run(PY, ['-I', '-c', 'import sys,json\nfrom PIL import Image\ntry:\n im=Image.open(sys.argv[1]); im.load(); print(json.dumps({"ok":True,"w":im.size[0],"h":im.size[1],"fmt":im.format}))\nexcept Exception as e:\n print(json.dumps({"ok":False,"why":type(e).__name__+": "+str(e)[:160]}))', file]);
  try { return JSON.parse(r.out.trim().split('\n').pop()); } catch { return { ok: false, why: 'PIL 로 확인하지 못함: ' + r.out.trim().split('\n').pop() }; }
}

// ───────────────────────── 게임 열쇠에 쓰기 (덮어쓰기 지킴) ─────────────────────────
// <work>/<heroId>/.outputs.json = { "<에셋 뿌리>|<열쇠>": 이 도구가 마지막으로 쓴 sha }. 지금 게임 파일이 그 sha 와 같으면
// 이 도구가 쓴 것이므로 새 결과로 바꾼다(REPLACED + 백업). 다르면(손으로 넣었거나 다른 데서 옴) --replace 없이는 덮지 않는다(KEPT).
function promote(cand, key, W, log, out, step) {
  const dst = path.join(ASSETS, key), recF = path.join(W, '.outputs.json'), rec = readJSON(recF, {}) ?? {}, rk = `${ASSETS}|${key}`;
  const save = (s) => { rec[rk] = s; fs.writeFileSync(recF, JSON.stringify(rec, null, 1) + '\n'); };
  const cs = sha(cand), cb = fs.statSync(cand).size;
  if (!exists(dst)) { putFile(cand, dst); save(cs); out.written.push(key); return 'new'; }
  const ds = sha(dst), db = fs.statSync(dst).size;
  if (ds === cs) { save(cs); return 'same'; }
  const ours = rec[rk] === ds;
  if (!ours && !REPLACE) {
    out.kept.push({ key, game: { sha: ds.slice(0, 12), bytes: db }, candidate: { path: rel(cand), sha: cs.slice(0, 12), bytes: cb } });
    log.keep(step, `KEPT ${key} — 게임에 이 도구가 쓰지 않은 다른 파일이 있어 덮지 않음 (${db} B sha ${ds.slice(0, 8)} · 새것 ${cb} B sha ${cs.slice(0, 8)} = ${rel(cand)}). 바꾸려면 --replace`);
    return 'kept';
  }
  const bak = path.join(WORK, '_replaced', key.replace(/(\.\w+)$/, `.${stamp()}$1`));
  fs.mkdirSync(path.dirname(bak), { recursive: true });
  fs.copyFileSync(dst, bak); putFile(cand, dst); save(cs);
  const r = { key, old: { sha: ds.slice(0, 12), bytes: db, backup: rel(bak) }, new: { sha: cs.slice(0, 12), bytes: cb }, why: ours ? '이 도구가 지난번에 쓴 것' : '--replace' };
  out.replaced.push(r);
  log.repl(step, `REPLACED ${key} ${db} B sha ${ds.slice(0, 8)} → ${cb} B sha ${cs.slice(0, 8)} (${r.why}) · 이전 것 ${rel(bak)}`);
  return 'replaced';
}

// ───────────────────────── 받은 함 ─────────────────────────
function inboxFiles(heroId) {
  const dir = path.join(INBOX, teamId, heroId);
  const f = {
    dir, design: findIn(dir, 'design'), sheet: findIn(dir, 'sheet'),
    model: exists(path.join(dir, 'model.glb')) ? path.join(dir, 'model.glb') : null,
    rigged: exists(path.join(dir, 'rigged.glb')) ? path.join(dir, 'rigged.glb') : null,
    portrait: findIn(dir, 'portrait'), cutin: findIn(dir, 'cutin'), cutin_ult: findIn(dir, 'cutin_ult'), full: findIn(dir, 'full'),
    clips: [], meta: {}, metaError: null,
  };
  const mf = path.join(dir, 'meta.json');
  if (exists(mf)) {
    try { const m = JSON.parse(fs.readFileSync(mf, 'utf8')); if (m && typeof m === 'object' && !Array.isArray(m)) f.meta = m; else f.metaError = 'JSON 객체가 아님'; }
    catch (e) { f.metaError = e.message.split('\n')[0]; }
  }
  try { f.clips = fs.readdirSync(path.join(dir, 'clips')).filter((n) => n.toLowerCase().endsWith('.glb')).map((n) => path.join(dir, 'clips', n)); } catch { /* 없어도 된다 */ }
  return f;
}

/**
 * 받은 파일 → 작업 폴더. <work>/<heroId>/.intake.json 에 "작업 폴더 파일이 어느 받은 파일(sha)에서 왔나"를 적어 둔다.
 *   같음 → 그대로 · 받은 함이 새 파일(작업 폴더는 받은 그대로) → 작업 폴더 것을 .bak 로 남기고 바꾼다
 *   받은 함은 그대로, 작업 폴더만 손으로 고침 → 작업 폴더 것을 쓴다(WARN)
 *   둘 다 바뀜 · 기록 없는 옛 작업 폴더인데 받은 함 파일이 더 옛것 → 어느 쪽이 맞는지 몰라 FAIL 로 멈춘다 (--force = 받은 함 것)
 * 돌려주는 값: 쓸 파일 경로 | null (없음) | false (엇갈려 멈춤 — FAIL 은 이미 적음)
 */
function intake(src, dst, log, step) {
  if (!src) return exists(dst) ? dst : null;
  const W = path.dirname(dst), recF = path.join(W, '.intake.json'), name = path.basename(dst);
  fs.mkdirSync(W, { recursive: true });
  const rec = readJSON(recF, {}) ?? {};
  const save = (s, d) => { rec[name] = { src: rel(src), srcSha: s, dstSha: d, at: new Date().toISOString() }; fs.writeFileSync(recF, JSON.stringify(rec, null, 1) + '\n'); };
  const s = sha(src);
  if (exists(dst)) {
    const d = sha(dst);
    if (s === d) { if (!rec[name]) save(s, d); return dst; }
    const r = rec[name];
    let why = null;
    if (opt.force) why = '--force';
    else if (r) {
      const inboxNew = s !== r.srcSha, workEdited = d !== r.dstSha;
      if (inboxNew && !workEdited) why = '받은 함에 새 파일';
      else if (!inboxNew && workEdited) { log.warnS(step, `작업 폴더의 ${rel(dst)} 는 받은 뒤 손으로 고친 것 — 그것을 씀 (받은 함 것으로 되돌리려면 --force)`); return dst; }
    } else if (fs.statSync(src).mtimeMs > fs.statSync(dst).mtimeMs) why = '받은 함 파일이 더 새것';
    if (!why) {
      log.fail(step, `${rel(dst)} 와 받은 함의 ${rel(src)} 가 다르고 어느 쪽이 맞는지 모름 (작업 폴더 것이 받은 뒤 바뀌었거나 받은 함 것이 더 옛것) — 받은 함 것을 쓰려면 --force (작업 폴더 것은 .bak 로 남음), 작업 폴더 것을 쓰려면 받은 함에서 지운다`);
      return false;
    }
    const bak = dst.replace(/(\.\w+)$/, `.${stamp()}.bak$1`);
    fs.renameSync(dst, bak);
    log.info(`${why} → 작업 폴더 ${name} 를 바꿈 (이전 것 ${rel(bak)})`);
  }
  putFile(src, dst);
  save(s, s);
  return dst;
}

/** meta.json 의 덤 클립 번호: PIPELINE.md 꼴(rig.clipId)과 옛 꼴(rig.actionId · animation_action_id) 둘 다 */
const metaClipId = (meta) => meta?.rig?.clipId ?? meta?.rig?.actionId ?? meta?.rig?.animation_action_id ?? null;

function bonusClipFor(heroId, meta) {
  if (metaClipId(meta) != null) return { actionId: metaClipId(meta), src: meta.rig.clipName ?? null, from: 'meta.json' };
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
    keep: (s, m, e) => add('KEPT', s, m, e), repl: (s, m, e) => add('REPL', s, m, e),
    warn: (m) => add('WARN', '-', m), info: (m) => add('INFO', '-', m),
  };
}

/** 영웅 하나를 돌리다 예외가 나도 팀 전체가 멈추지 않게: 그 영웅의 FAIL 한 줄로 바꾸고 다음 영웅으로 */
async function processHeroSafe(heroId) {
  try { return await processHero(heroId); } catch (e) {
    const hero = NAMES.heroes[heroId];
    const msg = `처리 중 예외: ${e?.name ?? 'Error'}: ${String(e?.message ?? e).split('\n')[0]} (${String(e?.stack ?? '').split('\n')[1]?.trim() ?? ''})`;
    say(`  [FAIL] crash     ${msg}`);
    return { id: heroId, name: hero.name, captain: hero.captain, outputs: {}, missing: [], steps: [{ st: 'FAIL', step: 'crash', msg }], checks: {}, written: [], replaced: [], kept: [], fail: 1, warn: 0 };
  }
}

async function processHero(heroId) {
  const hero = NAMES.heroes[heroId];
  const W = path.join(WORK, heroId);
  fs.mkdirSync(W, { recursive: true });
  const inb = inboxFiles(heroId);
  say(`\n── ${hero.name} (${heroId}) ${hero.captain ? '· 주장 ' : ''}· ${hero.build} · ${hero.role} · 원소 ${hero.element}`);
  const log = makeLog(heroId);
  const out = { id: heroId, name: hero.name, captain: hero.captain, outputs: {}, missing: [], steps: log.steps, checks: {}, written: [], replaced: [], kept: [] };
  // 작업 폴더 파일이 깨졌을 때: 받은 함에 같은 이름이 있으면 그것이 깨진 것(다시 받을 것), 없으면 작업 폴더에 남은 옛 파일(새로 받거나 지울 것)
  const where = (f, src) => (src ? `받은 함의 ${rel(src)} 를 다시 받을 것 (새 파일을 넣으면 작업 폴더 것은 .bak 로 남고 바뀐다)`
    : `작업 폴더에 남은 ${rel(f)} — 받은 함에 새 파일을 넣거나 이 파일을 지울 것`);

  if (inb.metaError) log.warnS('meta', `meta.json 을 읽지 못함 (${inb.metaError}) — job id · 크레딧 · 덤 클립 번호가 기록되지 않음. ${rel(path.join(inb.dir, 'meta.json'))} 를 고칠 것`);

  // ① 디자인 그림 → 작업 폴더 (모든 2D 그림 · 3D 입력의 참고)
  const designExt = inb.design ? path.extname(inb.design).toLowerCase() : null;
  const design = intake(inb.design, inb.design ? path.join(W, 'design' + (designExt === '.jpeg' ? '.jpg' : designExt)) : (findIn(W, 'design') ?? path.join(W, 'design.png')), log, 'design');
  if (design && exists(design)) {
    const ih = imageHealth(design);
    if (!ih.ok) { log.fail('design', `${path.basename(design)} 깨짐/그림 아님 (${ih.why}) — ${where(design, inb.design)}`); out.missing.push('design'); }
    else {
      const ref = path.join(W, 'design_1024.webp');
      let refOk = exists(ref) && fs.statSync(ref).mtimeMs >= fs.statSync(design).mtimeMs, why = '';
      if (!refOk) {
        const c = run(PY, ['-I', '-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB"); im.thumbnail((1024,1024)); im.save(sys.argv[2],"WEBP",quality=80,method=6)', design, ref]);
        refOk = c.code === 0 && exists(ref); why = c.out.trim().split('\n').pop();
      }
      if (refOk) log.ok('design', `${rel(design)} ${ih.w}×${ih.h} (참고 그림 ${rel(ref)})`);
      else log.fail('design', `참고 그림 ${rel(ref)} 를 만들지 못함 (${why})`);
    }
  } else if (design !== false) { log.miss('design', '디자인 그림 없음 → design.png'); out.missing.push('design'); }

  // (C1 에서 다면 입력을 고른 경우) 턴어라운드 시트 → 앞 · 왼 · 뒤 · 오른 PNG (tripo_h3_1_multiview_to_3d 에 올릴 것)
  if (inb.sheet) {
    const sheet = intake(inb.sheet, path.join(W, 'sheet' + path.extname(inb.sheet).toLowerCase()), log, 'sheet');
    const ih = sheet ? imageHealth(sheet) : null;
    if (sheet && !ih.ok) log.fail('sheet', `${path.basename(sheet)} 깨짐/그림 아님 (${ih.why})`);
    else if (sheet) {
      const r = run(PY, [path.join(PIPE, 'img_finish.py'), 'split', sheet, '--out', path.join(W, 'upload'), '--prefix', heroId + '_', '--json']);
      let j = null; try { j = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* 아래 */ }
      if (j?.ok) { log.ok('sheet', `${j.how} → ${j.views.map((v) => rel(v.path)).join(' · ')} (다면 3D 입력, media_upload)`); out.outputs.views = j.views.map((v) => rel(v.path)); }
      else log.warnS('sheet', `시트를 ${SPECS.hero?.views ?? 4}면으로 못 나눔 — ${j ? j.how : r.out.trim().split('\n').pop()}`);
    }
  }

  // ②③ 정지 모델: Blender 다듬기 → 방향 맞추기 → 검사 → 명도 고치기 → 리깅에 올릴 파일
  let raw = intake(inb.model, path.join(W, 'raw.glb'), log, 'model');
  if (raw && exists(raw)) {
    const gh = glbHealth(raw);
    if (!gh.ok) { log.fail('model', `model.glb 깨짐/잘림: ${gh.why} — ${where(raw, inb.model)}`); raw = false; }
  }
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
        out.checks.cleanTrisIn = cr.trisIn;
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
        } else putFile(oriented, up);
        if (!SKIP.has('preview')) {
          const v = run(BLENDER_PY, [path.join(PIPE, 'render_hero.py'), up, path.join(W, 'static_views4.png'), '--mode', 'views4']);
          (v.code ? log.fail : log.ok)('static4', v.code ? 'render_hero.py 실패' : `리깅 전 4방향 ${rel(path.join(W, 'static_views4.png'))} — 0번(정면)이 앞인지 눈으로`);
        }
        out.outputs.upload = { path: rel(up), bytes: fs.statSync(up).size };
        if (!inb.rigged && !exists(path.join(W, 'rigged.glb'))) log.info(`리깅에 올릴 파일: ${rel(up)} (PIPELINE ④ media_upload → PUT → media_confirm, ⑤ meshy_rigging height_meters 1.8)`);
      }
    }
  } else if (raw !== false && (!raw || !exists(raw))) {
    if (!inb.rigged && !exists(path.join(W, 'rigged.glb'))) { log.miss('model', '3D 모델 없음 → model.glb (tripo_h3_1_image_to_3d)'); out.missing.push('model'); }
    else log.skip('model', '리깅된 모델이 있어 정지 모델 단계는 건너뜀');
  }

  // ⑤ 리깅된 모델: 검사 → 명도 → 클립 → 싸기 → 시험 → 검수 그림
  let rigged = intake(inb.rigged, path.join(W, 'rigged.glb'), log, 'rig');
  const glbKey = keyOf(SPECS.hero.glb.key, heroId);
  let ri = null;
  if (rigged && exists(rigged)) {
    const gh = glbHealth(rigged);
    if (!gh.ok) { log.fail('rig', `rigged.glb 깨짐/잘림: ${gh.why} — ${where(rigged, inb.rigged)}`); rigged = false; }
    else {
      try { ri = inspectRigged(rigged); } catch (e) { log.fail('rig', `rigged.glb 를 읽지 못함 (${e.name}: ${e.message}) — ${where(rigged, inb.rigged)}`); rigged = false; }
    }
  }
  if (rigged && exists(rigged)) {
    out.checks.rigged = ri;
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
      // 먼저 작업 폴더에 싼다 → 검사 → 게임 열쇠로 옮기기는 promote() 가 (덮어쓰기 지킴)
      const cand = path.join(W, `${heroId}.packed.glb`);
      const p = run('node', [path.join(PIPE, 'lib/pack.mjs'), packIn, cand, '--tex=1024', '--fmt=webp']);
      let pi = null;
      if (!p.code) { try { pi = inspectRigged(cand); } catch (e) { pi = { ok: false, problems: [`싼 파일을 읽지 못함 (${e.message})`], tris: 0 }; } }
      if (p.code || !pi) log.fail('pack', 'pack.mjs 실패: ' + p.out.trim().split('\n').pop());
      else {
        const bytes = fs.statSync(cand).size, budget = SPECS.hero.glb.budgetKB, good = pi.ok && bytes <= budget * KB;
        out.outputs[glbKey] = { path: rel(path.join(ASSETS, glbKey)), bytes, budgetKB: budget, tris: pi.tris, candidate: rel(cand) };
        (good ? log.ok : log.fail)('pack', `${glbKey} ${(bytes / KB).toFixed(0)} KB / ${budget} KB · 삼각형 ${pi.tris} · ${p.out.match(/그림 [^\n]+/)?.[0] ?? ''}${pi.problems.length ? ' · ' + pi.problems.join(' · ') : ''} (싼 것 ${rel(cand)})`);
        let ltOk = true;
        if (!SKIP.has('loadtest')) {
          // loadtest 의 서버는 herokick/ 만 내준다 → 작업 폴더가 밖이면 잠깐 안쪽에 복사해 시험하고 지운다
          let ltFile = cand, tmpDir = null;
          if (!inHK(cand)) { tmpDir = fs.mkdtempSync(path.join(DEFAULT_WORK, '_lt-')); ltFile = path.join(tmpDir, `${heroId}.glb`); fs.copyFileSync(cand, ltFile); }
          const lt = run('node', [path.join(HK, 'tools/animlib/loadtest.mjs'), ltFile], { timeout: 900000, env: animEnv(log) });
          if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
          const head = lt.out.split('\n').find((l) => l.includes('묶음')) ?? '';
          const tail = lt.out.trim().split('\n').pop();
          out.checks.loadtest = { code: lt.code, summary: head.trim(), result: tail };
          ltOk = lt.code === 0;
          (ltOk ? log.ok : log.fail)('loadtest', `${tail}${head ? ' — ' + head.replace(/^[^:]+: /, '') : ''}`);
        }
        // 게임 열쇠: 예산 · 검사 · loadtest 를 통과한 것만
        if (good && ltOk) out.outputs[glbKey].result = promote(cand, glbKey, W, log, out, 'pack');
        else log.info(`검사를 통과하지 못해 ${glbKey} 에 쓰지 않음 (게임 파일은 그대로)`);
        if (!SKIP.has('preview')) {
          const v4 = path.join(W, 'views4.png'), pv = path.join(W, 'preview.png'), pf = path.join(W, 'preview_f20.png');
          const a = run(BLENDER_PY, [path.join(PIPE, 'render_hero.py'), cand, v4, '--mode', 'views4']);
          const b = run(BLENDER_PY, [path.join(HK, 'tools/blender/preview_glb.py'), cand, pv, '--views', '4']);
          const c = run(BLENDER_PY, [path.join(HK, 'tools/blender/preview_glb.py'), cand, pf, '--views', '4', '--frame', '20']);
          const bad = [a, b, c].filter((r) => r.code);
          (bad.length ? log.fail : log.ok)('preview', bad.length ? 'Blender 렌더 실패' : `4방향 ${rel(v4)} · PIPELINE ⑦ ${rel(pv)} · 덤 클립 20프레임 ${rel(pf)} — 그림을 직접 열어 본다`);
          out.outputs.views4 = rel(v4);
        }
      }
    }
  } else if (rigged === false) {
    /* FAIL 은 위에서 적었다 (깨진 파일 · 엇갈림) — 게임 파일은 그대로 */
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
      const ih = imageHealth(src);
      if (!ih.ok) { log.fail(st.step, `${path.basename(src)} 깨짐/그림 아님 (${ih.why}) — ${rel(src)} 를 다시 받을 것`); continue; }
      // 작업 폴더의 _out 에 먼저 쓰고, 게임 열쇠로 옮기기는 promote() 가 (덮어쓰기 지킴)
      const stageRoot = path.join(W, '_out');
      const r = run(PY, [path.join(PIPE, 'img_finish.py'), 'key', src, '--key', key, '--assets', stageRoot, '--json']);
      let j = null; try { j = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* 아래 */ }
      if (!j) { log.fail(st.step, `${path.basename(src)}: img_finish.py 실패 — ` + r.out.trim().split('\n').slice(-2).join(' / ')); continue; }
      if (j.error) { log.fail(st.step, `${path.basename(src)}: ${j.error}`); continue; }
      out.outputs[key] = { path: rel(path.join(ASSETS, key)), bytes: j.bytes, budgetKB: j.budgetKB, w: j.w, h: j.h, q: j.q, alpha: j.alpha };
      (j.ok ? log.ok : log.fail)(st.step, `${key} ${j.w}×${j.h} ${(j.bytes / KB).toFixed(1)} KB / ${j.budgetKB} KB · q${j.q}${j.alpha ? ' · 알파' : ''} ← ${path.basename(src)} ${j.srcSize.join('×')}${isStandin ? ' (대역)' : ''}`);
      for (const w of j.warnings ?? []) log.warnS(st.step, w);
      if (j.ok && j.written && exists(j.path)) out.outputs[key].result = promote(j.path, key, W, log, out, st.step);
    }
  }

  // 기록 (PIPELINE.md 의 manifest/<heroId>.json) — 진짜 에셋에 쓸 때만
  out.fail = log.steps.filter((s) => s.st === 'FAIL').length;
  out.warn = log.steps.filter((s) => s.st === 'WARN').length;
  if (REAL_ASSETS || opt.record) writeManifest(heroId, inb, out);
  return out;
}

function clipStep(heroId, rigged, inb, ri, log, out) {
  const env = animEnv(log);
  const sources = [{ file: rigged, anims: ri.anims.map((a) => a.name), meta: bonusClipFor(heroId, inb.meta) }];
  for (const f of inb.clips) {
    const nm = `clips/${path.basename(f)}`, gh = glbHealth(f);
    if (!gh.ok) { log.fail('clips', `${nm} 깨짐/잘림: ${gh.why} — 건너뜀`); continue; }
    let r;
    try { r = inspectRigged(f); } catch (e) { log.fail('clips', `${nm} 를 읽지 못함 (${e.message}) — 건너뜀`); continue; }
    if (!(r.joints > 0)) { log.warnS('clips', `${nm}: 뼈대(스킨)가 없음 — 클립을 꺼낼 수 없어 건너뜀 (리깅된 GLB 여야 함)`); continue; }
    if (!r.anims.length) { log.warnS('clips', `${nm}: 애니메이션이 없음 — 건너뜀`); continue; }
    sources.push({ file: f, anims: r.anims.map((a) => a.name), meta: null });
  }
  const plan = readJSON(path.join(PIPE, 'clip_plan.json'), {});
  const actions = readJSON(path.join(PIPE, 'meshy_actions.json'), {})?.actions ?? [];
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ids = [];
  for (const s of sources) for (const an of s.anims) {
    const src = clipSrcName(an);
    let id = s.meta && s.anims.length === 1 ? s.meta.actionId : null;
    if (id == null) id = actions.find((a) => norm(a[1]) === norm(src))?.[0] ?? null;
    if (id == null) { log.warnS('clips', `${src}: Meshy 번호를 찾지 못함 — meta.json 의 rig.clipId 로 알려 줄 것`); continue; }
    const rawJson = path.join(WORK, '_clips', String(id), 'raw.json');   // = env.ANIMLIB_RAW (시험용 --work) 또는 진짜 캐시
    // 리깅 파일이 캐시보다 새것이면(받은 함에 새 rigged.glb) 다시 꺼낸다
    const had = exists(rawJson) && fs.statSync(rawJson).mtimeMs >= fs.statSync(s.file).mtimeMs;
    if (!had || opt.force) {
      const args = [path.join(HK, 'tools/animlib/extract.mjs'), s.file, `--id=${id}`, '--quiet'];
      if (s.anims.length > 1) args.push(`--anim=${an}`);
      if (opt.force) args.push('--force');
      const r = run('node', args, { env });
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
    const r = run('node', args, { timeout: 900000, env });
    const line = r.out.trim().split('\n').filter((l) => /클립|묶음/.test(l)).pop() ?? r.out.trim().split('\n').pop();
    const into = rel(env.ANIMLIB_CLIPS ?? path.join(HK, 'assets/clips'));
    (r.code ? log.fail : log.ok)('clipmerge', `${opt['apply-clips'] ? `${into} 에 지음` : '지어 보기(--dry, 쓰지 않음)'}: ${buildable.join(', ')} — ${line}`);
  }
  out.clips = ids;
}

/** 기록 manifest/<heroId>.json — PIPELINE.md 꼴 { id, design:{job_id, prompt, credits}, sheet?:{job_id, prompt, credits}, model:{job_id, credits, tris, model?}, rig:{job_id, credits, clipId, clipName}, files:{glb, bytes}, notes, creditsTotal } + local.
 *  이미 있는 기록의 다른 열쇠(trial · notes 등 손으로 적은 것)는 그대로 둔다. */
function writeManifest(heroId, inb, out) {
  const dir = process.env.HK_MANIFEST_DIR ? path.resolve(process.env.HK_MANIFEST_DIR) : path.join(PIPE, 'manifest');
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, heroId + '.json');
  const m = readJSON(f, { id: heroId }) ?? { id: heroId };
  const meta = inb.meta ?? {}, hero = NAMES.heroes[heroId];
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
  // design: 받은 meta 의 job_id · prompt · credits. 프롬프트가 meta 에 없으면 prompts.json 의 틀을 채운 글(promptFrom 으로 표시)
  m.design = { job_id: null, prompt: null, credits: null, ...(m.design ?? {}), ...pick(meta.design, ['job_id', 'prompt', 'credits']) };
  if (!m.design.prompt && PROMPTS.templates?.design_front) { m.design.prompt = fill('design_front', hero); m.design.promptFrom = 'prompts.json design_front (meta.json 에 prompt 가 없어 틀을 채움)'; }
  else if (meta.design?.prompt) delete m.design.promptFrom;
  // model: tris = 받은 Tripo 모델의 삼각형 (blender_clean 의 trisIn) · 없으면 리깅 모델
  // sheet: 다면 3D(네 면)를 쓴 영웅만 — 턴어라운드 시트의 job_id · prompt · credits (2026-12-20: 시트 값이 합계에서 빠지던 것을 고침)
  if (meta.sheet && typeof meta.sheet === 'object') m.sheet = { job_id: null, prompt: null, credits: null, ...(m.sheet ?? {}), ...pick(meta.sheet, ['job_id', 'prompt', 'credits']) };
  m.model = { job_id: null, credits: null, tris: null, ...(m.model ?? {}), ...pick(meta.model, ['job_id', 'credits', 'tris', 'model']) };
  const tris = out.checks.cleanTrisIn ?? out.checks.static?.tris ?? out.checks.rigged?.tris;
  if (tris != null && meta.model?.tris == null) m.model.tris = tris;
  // rig: clipId (extract.mjs manifestId 가 읽는 이름) · clipName. 옛 꼴 actionId 는 clipId 로 옮긴다
  const prevRig = m.rig ?? {};
  m.rig = { job_id: null, credits: null, clipId: null, clipName: null, ...prevRig, ...pick(meta.rig, ['job_id', 'credits', 'clipName']) };
  const cid = metaClipId(meta) ?? prevRig.clipId ?? prevRig.actionId ?? null;
  if (cid != null) m.rig.clipId = Number(cid);
  if (m.rig.clipName == null && out.clips?.length) m.rig.clipName = out.clips.find((c) => c.id === m.rig.clipId)?.src ?? null;
  delete m.rig.actionId; delete m.rig.animation_action_id;
  const g = out.outputs[keyOf(SPECS.hero.glb.key, heroId)];
  if (g && (g.result === 'new' || g.result === 'same' || g.result === 'replaced')) m.files = { ...(m.files ?? {}), glb: g.path, bytes: g.bytes };
  if (Array.isArray(meta.standin) && meta.standin.length) m.notes = `받은 함의 ${meta.standin.join(', ')} 은 대역(Blender 렌더)`;
  m.local = { date: new Date().toISOString().slice(0, 10), outputs: out.outputs, missing: out.missing, fail: out.fail, warn: out.warn, replaced: out.replaced, kept: out.kept,
    albedo: out.checks.albedo ? { before: out.checks.albedo.before?.darkFrac, after: out.checks.albedo.after?.darkFrac ?? null } : undefined, loadtest: out.checks.loadtest?.result };
  const credits = ['design', 'sheet', 'model', 'rig'].reduce((a, k) => a + (Number(m[k]?.credits) || 0), 0);
  if (credits) m.creditsTotal = credits;
  fs.writeFileSync(f + '.tmp', JSON.stringify(m, null, 1) + '\n'); fs.renameSync(f + '.tmp', f);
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
  const report = { team: teamId, heroes: [], totals: { min: 0, max: 0, unknown: [] } };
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
    const calls = [], have = [], unknown = [];
    const lines = { model: [0, 0], '2d': [0, 0] };
    for (const st of PROMPTS.heroSteps) {
      if (st.captainOnly && !hero.captain) continue;
      let status = null;
      if (st.step === 'design') status = haveDesign ? `있음 (${rel(inb.design ?? findIn(W, 'design'))})` : null;
      else if (st.step === 'sheet') {
        if (!opt.multiview) continue;
        // 시트는 다면 3D 의 입력일 뿐 — 3D(또는 리깅 · 게임 GLB)가 이미 있으면 필요 없다
        status = inb.sheet ? '있음' : haveModel ? '필요 없음 — 3D 가 이미 있음 (받은 함 / 작업 폴더)' : haveGLB ? `필요 없음 — 게임에 ${keyOf(SPECS.hero.glb.key, heroId)} 있음 (C1 에서 다시 만들기로 하면 그때)` : null;
      }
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
      else unknown.push(`${st.step}:${model}`);   // 가격 미확인 — 합계는 하한일 뿐, 상한 비교는 열어 둔다
    }
    const min = lines.model[0] + lines['2d'][0], max = lines.model[1] + lines['2d'][1];
    const caps = PROMPTS.heroCaps, cap2d = hero.captain ? caps['2dCaptain'] : caps['2d'], capHero = hero.captain ? caps.captain : caps.hero;
    const warn = [], open = unknown.length > 0, ge = open ? '≥ ' : '';
    if (lines.model[1] > caps.model) warn.push(`모델 줄 최대 ${ge}${lines.model[1]} > 상한 ${caps.model}`);
    if (lines['2d'][1] > cap2d) warn.push(`2D 줄 최대 ${lines['2d'][1]} > 상한 ${cap2d}`);
    if (max > capHero) warn.push(`영웅 최대 ${ge}${max} > 상한 ${capHero}`);
    if (open) warn.push(`가격 미확인 ${unknown.join(', ')} — 합계는 하한(미확인을 0 으로 셈)이라 상한 안인지 판단할 수 없음. 일요일 get_cost:true 견적 뒤 다시 돌릴 것 (FABLE 4.1)`);
    report.heroes.push({ id: heroId, name: hero.name, captain: hero.captain, calls, have, credits: { min, max, model: lines.model, '2d': lines['2d'], open, unknown }, warn });
    report.totals.min += min; report.totals.max += max;
    if (open) report.totals.unknown.push(...unknown.map((u) => `${heroId}/${u}`));
    console.log(`■ ${hero.name} (${heroId})${hero.captain ? ' · 주장' : ''} — 호출 ${calls.length}개 · 예상 ${min} ~ ${ge}${max} 크레딧${open ? ` (+ 가격 미확인 ${unknown.length}개)` : ''} (모델 줄 ${lines.model.join('~')}${open ? '+?' : ''}/${caps.model} · 2D 줄 ${lines['2d'].join('~')}/${cap2d} · 영웅 상한 ${capHero}${open ? ' — 판단 보류' : ''})`);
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
  const open = report.totals.unknown.length > 0;
  report.totals.open = open;
  report.phase = { phase, cap: st.cap, spent: st.spent, remaining: st.remaining, verdict: report.totals.max > st.remaining ? 'over' : open ? 'open' : 'ok' };
  console.log(`\n합계 ${report.totals.min} ~ ${open ? '≥ ' : ''}${report.totals.max} 크레딧 · ${phase}단계 상한 ${st.cap} (장부의 청구 ${st.spent}, 남음 ${st.remaining})${report.totals.max > st.remaining ? ' — 최대로 가면 남은 상한을 넘음: 멈추고 보고 (FABLE 4)' : open ? ` — 가격 미확인 ${report.totals.unknown.length}개 (${[...new Set(report.totals.unknown.map((u) => u.split(':').pop()))].join(', ')}) 가 0 으로 셈해져 있어 상한 안인지는 판단 보류: 견적 뒤 다시` : ''}`);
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
    lines.push('meta.json                            (선택) {"design":{"job_id","prompt","credits"},"model":{"job_id","credits"},"rig":{"job_id","credits","clipId","clipName"}}');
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
  const cp = (src, name) => { if (src && exists(src)) { putFile(src, path.join(dir, name)); made.push(`${name} ← ${rel(src)}`); return true; } return false; };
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
    rig: { credits: paid('meshy_rigging'), ...(b ? { clipId: b.actionId, clipName: b.src } : {}) } };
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
for (const h of heroIds) results.push(await processHeroSafe(h));
console.log(`\n── 요약 (${((Date.now() - t0) / 1000).toFixed(0)}초)${SKIP.size ? ' · 건너뛴 단계: ' + [...SKIP].join(', ') : ''}`);
for (const r of results) {
  const outs = Object.entries(r.outputs).filter(([k]) => k.includes('/') && !k.startsWith('upload')).map(([k, v]) => `${k} ${(v.bytes / KB).toFixed(0)} KB${v.result && v.result !== 'new' ? ' (' + { same: '같음', kept: 'KEPT', replaced: 'REPLACED' }[v.result] + ')' : ''}`);
  console.log(`${r.fail ? 'FAIL' : r.kept?.length ? 'KEPT' : r.missing.length ? 'MISS' : 'OK  '} ${r.name} (${r.id}) · 실패 ${r.fail} · 경고 ${r.warn} · 빠진 것: ${r.missing.length ? r.missing.join(', ') : '없음'}${outs.length ? '\n     만든 것: ' + outs.join(' · ') : ''}`);
  for (const x of r.replaced ?? []) console.log(`     REPLACED ${x.key} (${x.old.bytes} B → ${x.new.bytes} B, ${x.why}) · 이전 것 ${x.old.backup}`);
  for (const x of r.kept ?? []) console.log(`     KEPT ${x.key} — 게임 파일을 덮지 않음, 새것 ${x.candidate.path} (바꾸려면 --replace)`);
}
if (!REAL_ASSETS) console.log(`(시험용 뿌리에 썼다 — 진짜로 넣으려면 --assets 없이 다시. 그 뒤 정적 호스팅 전에 node tools/manifest.mjs)`);
else console.log('기록: tools/pipeline/manifest/<heroId>.json · 정적 호스팅에 올리기 전에 node tools/manifest.mjs (serve.mjs 는 요청마다 새로 만든다)');
const report = { team: teamId, assets: rel(ASSETS), work: rel(WORK), date: new Date().toISOString(), skip: [...SKIP], replace: REPLACE,
  written: results.flatMap((r) => r.written ?? []), replaced: results.flatMap((r) => r.replaced ?? []), kept: results.flatMap((r) => r.kept ?? []), heroes: results };
fs.writeFileSync(path.join(WORK, `report_${teamId}.json`), JSON.stringify(report, null, 1));
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(report, null, 1));
console.log(`보고서: ${rel(path.join(WORK, `report_${teamId}.json`))}${opt.json ? ' · ' + rel(path.resolve(opt.json)) : ''}`);
process.exit(results.some((r) => r.fail) ? 1 : report.kept.length ? 3 : 0);
