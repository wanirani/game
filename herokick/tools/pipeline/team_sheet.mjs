#!/usr/bin/env node
// tools/pipeline/team_sheet.mjs — 팀 확인 그림 (FABLE_PLAN 5.1-9, 검수 C4): 5명 × (디자인 · 3D 4방향 · 초상 · 컷인 · 선택 화면 전신)을 한 장에.
//
//   node tools/pipeline/team_sheet.mjs <teamId> [--out FILE.png] [--assets DIR[,DIR2]] [--inbox DIR] [--work DIR] [--no-render] [--json]
//
// 칸마다 그림을 이 순서로 찾는다 (처음 찾은 것):
//   디자인   작업 폴더 .work/<id>/design.* → 받은 함 <inbox>/<team>/<id>/design.*
//   3D 4방향 .work/<id>/views4.png (run_team 이 싼 GLB 로 그린 것) → 없고 heroes/<id>.glb 가 있으면 Blender 로 그려 둔다 (--no-render 면 안 그림)
//   초상     <assets>/portraits/<id>.webp → 받은 함 portrait.*
//   컷인     <assets>/cutins/<id>.webp → 받은 함 cutin.*
//   전신     <assets>/portraits/<id>_full.webp → 받은 함 full.*
// 없으면 점선 자리표에 "없음 — 받을 파일 · 만들 모델" 을 적는다. 받은 함 meta.json 의 standin 에 든 파일(과 그것으로 만든 에셋)은 "대역" 딱지.
// --assets 는 쉼표로 여러 뿌리 (기본: herokick/assets, tools/pipeline/.work/_stage/assets — 뒤의 것은 "시험용" 딱지).
// 결과: 기본 tools/pipeline/.work/_sheets/team_<teamId>.png (PNG, 약 2400×1700). 글꼴은 assets/fonts 의 woff2 를 그대로 넣는다.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { HK, PIPE, readJSON, gameNames } from './lib/names.mjs';

const HELP = `쓰는 법: node tools/pipeline/team_sheet.mjs <teamId> [선택]
  팀 확인 그림(검수 C4) 한 장: 5명 × 디자인 · 3D 4방향 · 초상 · 컷인 · 선택 화면 전신. 없는 칸은 자리표.
  --out FILE        결과 PNG (기본 tools/pipeline/.work/_sheets/team_<teamId>.png)
  --assets A[,B]    그림을 찾을 에셋 뿌리들 (기본 herokick/assets,tools/pipeline/.work/_stage/assets)
  --inbox DIR       받은 함 (기본 tools/pipeline/.work/inbox)
  --work DIR        작업 폴더 (기본 tools/pipeline/.work)
  --no-render       3D 4방향이 없을 때 Blender 로 그리지 않는다
  --json            칸마다 쓴 파일을 JSON 으로 표준 출력에
팀 id 는 src/data/roster.json 의 teams[].id.`;

const argv = process.argv.slice(2);
const opt = { _: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--help' || a === '-h') { console.log(HELP); process.exit(0); }
  if (a.startsWith('--')) {
    const [k, v] = a.slice(2).split('=');
    if (v !== undefined) opt[k] = v;
    else if (['no-render', 'json'].includes(k)) opt[k] = true;
    else opt[k] = argv[++i];
  } else opt._.push(a);
}
const teamId = opt._[0];
if (!teamId) { console.log(HELP); process.exit(2); }

const NAMES = await gameNames();
const team = (Array.isArray(NAMES.teams) ? NAMES.teams : Object.values(NAMES.teams)).find((t) => t.id === teamId);
if (!team) { console.error(`모르는 팀: ${teamId}`); process.exit(2); }
const WORK = path.resolve(opt.work ?? path.join(PIPE, '.work'));
const INBOX = path.resolve(opt.inbox ?? path.join(WORK, 'inbox'));
const STAGE = path.join(PIPE, '.work/_stage/assets');
const ROOTS = (opt.assets ? String(opt.assets).split(',') : [path.join(HK, 'assets'), STAGE]).map((p) => path.resolve(p));
const OUT = path.resolve(opt.out ?? path.join(WORK, '_sheets', `team_${teamId}.png`));
const PROMPTS = readJSON(path.join(PIPE, 'prompts.json'));
const SPECS = readJSON(path.join(PIPE, 'asset_specs.json'));
const BLENDER_PY = process.env.HK_BLENDER_PY ?? '/opt/hk-venv/bin/python';
const exists = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const rel = (f) => path.relative(HK, f);
const IMG_EXT = ['.png', '.webp', '.jpg', '.jpeg'];
const findIn = (dir, base) => { for (const e of IMG_EXT) { const f = path.join(dir, base + e); if (exists(f)) return f; } return null; };
const isStage = (f) => !f.startsWith(path.join(HK, 'assets') + path.sep);

function stepOf(name) { return PROMPTS.heroSteps.find((s) => s.step === name); }

/** 칸 하나: { file, from, badges[], need } */
function cell(heroId, kind) {
  const inbDir = path.join(INBOX, teamId, heroId);
  const meta = readJSON(path.join(inbDir, 'meta.json'), {}) ?? {};
  const standins = Array.isArray(meta.standin) ? meta.standin : [];
  const badge = (f, fromInbox, inboxName) => {
    const b = [];
    if (inboxName && standins.includes(inboxName)) b.push('대역');
    if (!fromInbox && isStage(f)) b.push('시험용');
    if (fromInbox) b.push('받은 함');
    return b;
  };
  const W = path.join(WORK, heroId);
  if (kind === 'design') {
    const w = findIn(W, 'design'), i = findIn(inbDir, 'design');
    const f = w ?? i;
    if (!f) return { need: needText('design', heroId) };
    // 디자인은 에셋이 아니라 작업 폴더 · 받은 함에만 있다 → "시험용" 딱지는 없음
    const b = [];
    if (i && standins.includes(path.basename(i))) b.push('대역');
    if (!w) b.push('받은 함');
    return { file: f, from: rel(f), badges: b };
  }
  if (kind === 'views4') {
    const v = path.join(W, 'views4.png');
    if (exists(v)) return { file: v, from: rel(v), badges: [] };
    const glb = ROOTS.map((r) => path.join(r, 'heroes', heroId + '.glb')).find(exists);
    if (glb && !opt['no-render']) {
      fs.mkdirSync(W, { recursive: true });
      const r = spawnSync(BLENDER_PY, [path.join(PIPE, 'render_hero.py'), glb, v, '--mode', 'views4'], { encoding: 'utf8' });
      if (r.status === 0 && exists(v)) return { file: v, from: `${rel(glb)} → Blender`, badges: isStage(glb) ? ['시험용'] : [] };
    }
    return { need: needText('rig', heroId) };
  }
  const keyStep = { portrait: 'portrait', cutin: 'cutin', full: 'full' }[kind];
  const st = stepOf(keyStep);
  const key = st.key.replace('{heroId}', heroId);
  const inboxFile = findIn(inbDir, keyStep);
  for (const r of ROOTS) {
    const f = path.join(r, key);
    if (exists(f)) {
      const b = badge(f, false, null);
      // 시험용 뿌리의 에셋이 대역 받은 함 파일에서 나왔으면 대역 딱지
      if (inboxFile && standins.includes(path.basename(inboxFile)) && isStage(f)) b.unshift('대역');
      return { file: f, from: rel(f), badges: b, bytes: fs.statSync(f).size };
    }
  }
  if (inboxFile) return { file: inboxFile, from: rel(inboxFile), badges: badge(inboxFile, true, path.basename(inboxFile)) };
  return { need: needText(keyStep, heroId) };
}

function needText(step, heroId) {
  const st = stepOf(step);
  if (!st) return '';
  return `${st.inbox[0]} · ${st.model}${st.key ? ' → ' + st.key.replace('{heroId}', heroId) : step === 'rig' ? ' → heroes/' + heroId + '.glb' : ''}`;
}

// 지난 run_team 보고서 (있으면 줄마다 상태)
const report = readJSON(path.join(WORK, `report_${teamId}.json`), null);
const repOf = (id) => (report?.heroes ?? []).find((h) => h.id === id);

const heroes = team.lineup.map((id) => {
  const h = NAMES.heroes[id];
  const cells = { design: cell(id, 'design'), views4: cell(id, 'views4'), portrait: cell(id, 'portrait'), cutin: cell(id, 'cutin'), full: cell(id, 'full') };
  const r = repOf(id);
  const glb = ROOTS.map((root) => path.join(root, 'heroes', id + '.glb')).find(exists);
  const status = [];
  if (glb) status.push(`GLB ${(fs.statSync(glb).size / 1024).toFixed(0)} KB${isStage(glb) ? ' (시험용)' : ''}`);
  if (r) {
    const alb = r.steps.filter((s) => s.step === 'albedo').pop();
    const lt = r.steps.find((s) => s.step === 'loadtest');
    status.push(`run_team: 실패 ${r.fail} · 경고 ${r.warn}${r.missing.length ? ' · 빠짐 ' + r.missing.join(',') : ''}`);
    if (alb) status.push('명도 ' + (alb.msg.match(/어두운 텍셀 [\d.]+%/)?.[0] ?? '') + (alb.st === 'WARN' ? ' → 보정' : ''));
    if (lt) status.push(`loadtest ${lt.st === 'OK' ? '통과' : lt.st}`);
  }
  return { id, name: h.name, nameEn: h.nameEn, role: h.role, build: h.build, element: h.element, captain: id === team.captain, cells, status };
});

// ───────────── HTML ─────────────
const fontsDir = path.join(HK, 'assets/fonts');
const fontFace = (fam, file) => exists(path.join(fontsDir, file))
  ? `@font-face{font-family:'${fam}';src:url(data:font/woff2;base64,${fs.readFileSync(path.join(fontsDir, file)).toString('base64')}) format('woff2');}` : '';
const css = [
  fontFace('T-la', 'black-han-sans-latin-400-normal.woff2'), fontFace('T-ko', 'black-han-sans-korean-400-normal.woff2'),
  fontFace('B-la', 'gowun-dodum-latin-400-normal.woff2'), fontFace('B-ko', 'gowun-dodum-korean-400-normal.woff2'),
].join('\n');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const url = (f) => pathToFileURL(f).href;
const EL = NAMES.elements ?? {};
const ROLE = { GK: '골키퍼', DF: '수비', MF: '미드필더', FW: '공격' };
const BUILD = { slim: '날씬', normal: '보통', big: '큰 체형' };
const COLS = [
  ['design', '디자인 (정면)', 186, 248], ['views4', '3D 4방향 (앞 · 옆 · 뒤 · 옆)', 744, 248], ['portrait', '초상 512²', 248, 248],
  ['cutin', '컷인 1280×720', 441, 248], ['full', '선택 화면 전신', 186, 248],
];
const cellHtml = (c, w, h, kind) => {
  if (!c.file) return `<div class="cell need" style="width:${w}px;height:${h}px"><b>없음</b><span>${esc(c.need)}</span></div>`;
  const bg = kind === 'cutin' || kind === 'full' ? 'checker' : '';
  return `<div class="cell ${bg}" style="width:${w}px;height:${h}px"><img src="${url(c.file)}">${(c.badges ?? []).map((b) => `<i class="badge ${b === '대역' ? 'standin' : ''}">${esc(b)}</i>`).join('')}</div>`;
};
const rows = heroes.map((h) => {
  const el = EL[h.element] ?? {};
  return `<div class="row">
  <div class="who">
    <div class="pos">${esc(h.role)}${h.captain ? ' <em>주장</em>' : ''}</div>
    <div class="nm">${esc(h.name)}</div><div class="en">${esc(h.nameEn ?? h.id)}</div>
    <div class="meta">${esc(ROLE[h.role] ?? h.role)} · ${esc(BUILD[h.build] ?? h.build)} · <span class="el" style="background:${el.primary ?? '#888'}"></span>${esc(el.name ?? h.element)}</div>
    <div class="st">${h.status.map(esc).join('<br>')}</div>
  </div>
  ${COLS.map(([k, , w, hh]) => cellHtml(h.cells[k], w, hh, k)).join('\n  ')}
</div>`;
}).join('\n');
const have = heroes.reduce((a, h) => a + Object.values(h.cells).filter((c) => c.file).length, 0);
const total = heroes.length * COLS.length;
const today = new Date().toISOString().slice(0, 10);
const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>
${css}
*{box-sizing:border-box;margin:0}
body{background:#14161c;color:#e9e6df;font-family:'B-la','B-ko',sans-serif;padding:28px 32px;width:max-content}
h1{font-family:'T-la','T-ko',sans-serif;font-weight:400;font-size:44px;letter-spacing:1px;display:flex;align-items:center;gap:16px}
h1 .sw{width:22px;height:44px;display:inline-block;border-radius:3px}
.sub{color:#a9a59c;font-size:17px;margin:6px 0 18px}
.head,.row{display:flex;gap:12px;align-items:stretch}
.head{margin-bottom:8px;color:#a9a59c;font-size:15px}
.head div{text-align:center}
.row{margin-bottom:14px;padding:10px;border-radius:10px;background:#1c1f27;border-left:6px solid ${team.colors.primary}}
.row:nth-child(odd){border-left-color:${team.colors.secondary}}
.who{width:230px;display:flex;flex-direction:column;gap:4px}
.pos{font-family:'T-la','T-ko',sans-serif;font-size:20px;color:#c9c4b8}
.pos em{font-style:normal;background:#d9a531;color:#1a1408;padding:1px 8px;border-radius:4px;font-size:15px;margin-left:6px}
.nm{font-family:'T-la','T-ko',sans-serif;font-size:34px;line-height:1.05}
.en{color:#8e8a82;font-size:14px}
.meta{font-size:15px;color:#cfcabf;margin-top:4px}
.el{display:inline-block;width:11px;height:11px;border-radius:50%;margin:0 4px 0 2px;vertical-align:-1px}
.st{margin-top:auto;font-size:13px;color:#9d998f;line-height:1.45}
.cell{position:relative;border-radius:6px;overflow:hidden;background:#2a2e38;display:flex;align-items:center;justify-content:center}
.cell img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.checker{background:repeating-conic-gradient(#30343e 0% 25%,#262a33 0% 50%) 50%/24px 24px}
.need{border:2px dashed #4a4f5c;background:#1a1d24;flex-direction:column;gap:8px;padding:10px;text-align:center}
.need b{font-family:'T-la','T-ko',sans-serif;font-weight:400;font-size:22px;color:#6c7180}
.need span{font-size:12.5px;color:#7d8290;line-height:1.35;word-break:break-all}
.badge{position:absolute;top:6px;left:6px;font-style:normal;font-size:12px;background:rgba(10,12,16,.78);color:#e8e3d8;padding:2px 7px;border-radius:4px}
.badge+.badge{left:auto;right:6px}
.badge.standin{background:#c2410c;color:#fff}
.foot{color:#8e8a82;font-size:14px;margin-top:6px;line-height:1.5}
</style><body>
<h1><span class="sw" style="background:${team.colors.primary}"></span><span class="sw" style="background:${team.colors.secondary}"></span>${esc(team.name)} 팀 확인 그림 <span style="font-size:24px;color:#8e8a82">${esc(team.nameEn ?? '')} · 검수 C4</span></h1>
<div class="sub">${today} · 칸 ${have}/${total} 채움 · 주장 ${esc(NAMES.heroes[team.captain]?.name ?? team.captain)} · 보는 것: 화풍이 5명 모두 같은가 (FABLE 2.4), 검은 덩어리 없음 · 순백 없음 (2.1), 팀 색 ${esc(team.colors.primary)} / ${esc(team.colors.secondary)} 이 읽히는가, 3D 가 디자인과 같은 사람인가</div>
<div class="head"><div style="width:230px"></div>${COLS.map(([, t, w]) => `<div style="width:${w}px">${esc(t)}</div>`).join('')}</div>
${rows}
<div class="foot">딱지: <b>대역</b> = Blender 렌더로 만든 시험용 그림(Higgsfield 결과가 오면 바뀜) · <b>시험용</b> = ${esc(rel(STAGE))} 에 쓴 것 · <b>받은 함</b> = 아직 다듬기 전 원본. 빈 칸은 받을 파일 이름과 만들 모델.
만든 명령: node tools/pipeline/team_sheet.mjs ${esc(teamId)}</div>
</body></html>`;

const tmpHtml = path.join(path.dirname(OUT), `.team_${teamId}.html`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(tmpHtml, html);
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 1400, height: 900 } });
  await page.goto(pathToFileURL(tmpHtml).href);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((im) => im.decode().catch(() => null))); });
  const broken = await page.evaluate(() => [...document.images].filter((im) => !im.naturalWidth).map((im) => im.src));
  if (broken.length) console.error('읽지 못한 그림: ' + broken.join(', '));
  await page.screenshot({ path: OUT, fullPage: true });
  const size = await page.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]);
  console.log(`팀 확인 그림 ${rel(OUT)} ${size[0]}×${size[1]} · 칸 ${have}/${total} · ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
  for (const h of heroes) {
    const miss = Object.entries(h.cells).filter(([, c]) => !c.file).map(([k]) => k);
    const st = Object.entries(h.cells).filter(([, c]) => c.badges?.includes('대역')).map(([k]) => k);
    console.log(`  ${h.name.padEnd(6)} 있음 ${5 - miss.length}/5${miss.length ? ' · 없음 ' + miss.join(',') : ''}${st.length ? ' · 대역 ' + st.join(',') : ''}`);
  }
  if (opt.json) console.log(JSON.stringify({ team: teamId, out: rel(OUT), heroes: heroes.map((h) => ({ id: h.id, cells: Object.fromEntries(Object.entries(h.cells).map(([k, c]) => [k, c.file ? { file: rel(c.file), badges: c.badges } : { need: c.need }])) })) }, null, 1));
} finally {
  await browser.close();
  try { fs.unlinkSync(tmpHtml); } catch { /* 없어도 된다 */ }
}
