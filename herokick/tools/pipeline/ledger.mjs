#!/usr/bin/env node
// tools/pipeline/ledger.mjs — Higgsfield 견적 · 청구 장부 (FABLE_PLAN 4 "견적 먼저, 장부 기록", 5.1-13). 이 도구는 Higgsfield 를 부르지 않는다.
//   장부 파일: tools/pipeline/manifest/ledger.json (단계 상한 = FABLE_PLAN 4 의 표)
//
//   node tools/pipeline/ledger.mjs add --phase 2 --model seedream_5_5 --args "1k 3:4 design_front" --quoted 1.0 [--charged 1.0] [--keys portraits/x.webp,…] [--hero id] [--job id] [--date YYYY-MM-DD] [--note …]
//   node tools/pipeline/ledger.mjs charge <entryId> --charged 1.0 [--job id]       견적만 적어 둔 줄에 실제 청구를 넣는다
//   node tools/pipeline/ledger.mjs list [--phase P] [--model M] [--hero H] [--date D] [--json]
//   node tools/pipeline/ledger.mjs summary [--json]                                단계별 견적 · 청구 · 상한 · 남은 것, 모델별 · 영웅별 합
//   node tools/pipeline/ledger.mjs check                                           상한을 넘은 단계가 있으면 종료 코드 1
// 단계 이름: pre(페이블 전 기록) · 0 · 1 · 2 · 3 · 4 · opt(선택 항목) · reserve(예비). 상한의 warnAt(ledger.json, 0.8 = 80%) 에 닿으면 경고, 넘으면 "멈추고 보고".
// 종료 코드: 0 통과 · 2 인자/입력 오류 (적지 않음) · 3 add/charge 가 적었지만 그 단계나 그 영웅이 상한을 넘음 → `ledger charge … && 다음 호출` 이 멈춘다.
// 숫자(--quoted · --charged)는 0 이상의 수만, --hero 는 roster.json 의 영웅 id 만 받는다. 주장(상한 55)은 roster 의 teams[].captain 에서 정한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LEDGER = process.env.HK_LEDGER ? path.resolve(process.env.HK_LEDGER) : path.join(HERE, 'manifest', 'ledger.json');

export const DEFAULT_CAPS = { 0: 100, 1: 310, 2: 650, 3: 1500, 4: 700, opt: 450, reserve: 300 };
const PHASE_NAME = { pre: '페이블 전', 0: '0 가격·접근 확인 + 시범', 1: '1 메뉴 · 문장 · 주장 디자인', 2: '2 수직 조각', 3: '3 나머지 30명', 4: '4 소환물 · 소리 · 마무리', opt: '선택 항목', reserve: '예비' };
const HERO_CAP = { hero: 50, captain: 55 };
/** 목소리의 값은 한 명 상한(그림 · 3D 의 다시 만들기를 막는 선) 밖에 따로 적는다. 단계의 합에는 그대로 들어간다 (2026-12-23) */
const isVoice = (e) => /audio|elevenlabs|tts/i.test(String(e.model));
const ROSTER_FILE = path.resolve(HERE, '../../src/data/roster.json');
let _roster;
/** roster.json → { heroes: Set, captains: Set } (못 읽으면 null — 검사를 건너뛴다) */
export function rosterIds() {
  if (_roster === undefined) {
    try {
      const r = JSON.parse(fs.readFileSync(ROSTER_FILE, 'utf8'));
      _roster = { heroes: new Set(r.heroes.map((h) => h.id)), captains: new Set(r.teams.map((t) => t.captain).filter(Boolean)) };
    } catch { _roster = null; }
  }
  return _roster;
}
const isCaptain = (h, e) => { const R = rosterIds(); return R ? R.captains.has(h) : !!e?.captain; };

export function readLedger() {
  try { return JSON.parse(fs.readFileSync(LEDGER, 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return { v: 1, caps: { ...DEFAULT_CAPS }, warnAt: 0.8, entries: [] };
    throw new Error(`${LEDGER} 를 읽지 못했습니다: ${e.message}`);
  }
}
function writeLedger(L) { fs.mkdirSync(path.dirname(LEDGER), { recursive: true }); fs.writeFileSync(LEDGER, JSON.stringify(L, null, 1) + '\n'); }

const wid = (s) => [...String(s)].reduce((a, c) => a + (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 2 : 1), 0);
const padW = (s, n) => String(s) + ' '.repeat(Math.max(0, n - wid(s)));
const num = (v) => (v == null || v === '' ? null : Number(v));
/** 0 이상의 유한한 수인가 (견적 · 청구). 아니면 오류 문장 */
function badNum(name, v) {
  if (v == null) return null;
  if (v === true || v === '' || !/^\s*\d+(\.\d+)?\s*$/.test(String(v))) return `--${name} "${v === true ? '' : v}" 는 0 이상의 수여야 합니다 (예: 1, 2.5)`;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? null : `--${name} "${v}" 는 0 이상의 수여야 합니다`;
}
const r2 = (v) => Math.round(v * 100) / 100;
/** 한 줄의 셈: 청구가 있으면 청구, 없으면 견적(아직 청구 전) */
const cost = (e) => (e.charged != null ? e.charged : 0);
const pending = (e) => (e.charged == null && e.quoted != null ? e.quoted : 0);

export function phaseStatus(phase, L = readLedger()) {
  const p = String(phase), cap = (L.caps ?? DEFAULT_CAPS)[p] ?? null;
  const es = L.entries.filter((e) => String(e.phase) === p);
  const spent = r2(es.reduce((a, e) => a + cost(e), 0)), quotedOpen = r2(es.reduce((a, e) => a + pending(e), 0));
  const used = spent + quotedOpen;
  const level = cap == null ? 'none' : used > cap ? 'over' : used >= cap * (L.warnAt ?? 0.8) ? 'near' : 'ok';
  return { phase: p, name: PHASE_NAME[p] ?? p, cap, spent, quotedOpen, remaining: cap == null ? null : r2(cap - spent - quotedOpen), level, count: es.length };
}

export function summary(L = readLedger()) {
  const phases = [...new Set(['pre', ...Object.keys(L.caps ?? DEFAULT_CAPS), ...L.entries.map((e) => String(e.phase))])];
  const byModel = {}, byHero = {};
  for (const e of L.entries) {
    const m = (byModel[e.model] ??= { count: 0, quoted: 0, charged: 0 });
    m.count++; m.quoted = r2(m.quoted + (e.quoted ?? 0)); m.charged = r2(m.charged + cost(e));
    if (!e.hero) continue;
    const h = (byHero[e.hero] ??= { charged: 0, open: 0, voice: 0, captain: isCaptain(e.hero, e) });
    if (isVoice(e)) h.voice = r2(h.voice + cost(e) + pending(e));
    else { h.charged = r2(h.charged + cost(e)); h.open = r2(h.open + pending(e)); }
  }
  const fable = L.entries.filter((e) => String(e.phase) !== 'pre');
  return {
    phases: phases.map((p) => phaseStatus(p, L)), byModel, byHero,
    total: { charged: r2(L.entries.reduce((a, e) => a + cost(e), 0)), fableCharged: r2(fable.reduce((a, e) => a + cost(e), 0)), open: r2(L.entries.reduce((a, e) => a + pending(e), 0)) },
  };
}

/** 경고 · 초과 줄. only = { phase, hero } 를 주면 그 단계 · 그 영웅의 것만 (add/charge 의 종료 코드용) */
function warnLines(L, only = null) {
  const out = [], at = L.warnAt ?? 0.8;
  for (const s of summary(L).phases) {
    if (only && String(s.phase) !== String(only.phase)) continue;
    if (s.level === 'near') out.push(`경고: ${s.name} — 상한 ${s.cap} 의 ${Math.round(((s.spent + s.quotedOpen) / s.cap) * 100)}% (경고선 ${Math.round(at * 100)}%, 청구 ${s.spent} + 청구 전 견적 ${s.quotedOpen}). 남은 ${s.remaining}`);
    if (s.level === 'over') out.push(`초과: ${s.name} — 상한 ${s.cap} 를 넘음 (청구 ${s.spent} + 견적 ${s.quotedOpen}). 멈추고 소유자에게 보고 (FABLE 4)`);
  }
  for (const [h, v] of Object.entries(summary(L).byHero)) {
    if (only && h !== only.hero) continue;
    const cap = v.captain ? HERO_CAP.captain : HERO_CAP.hero;
    if (v.charged + v.open > cap) out.push(`초과: 영웅 ${h}${v.captain ? '(주장)' : ''} ${r2(v.charged + v.open)} > 한 명 상한 ${cap} (FABLE 7)`);
    else if (v.charged + v.open >= cap * at) out.push(`경고: 영웅 ${h}${v.captain ? '(주장)' : ''} ${r2(v.charged + v.open)} / 한 명 상한 ${cap} (경고선 ${Math.round(at * 100)}%)`);
  }
  return out;
}
const OVER = 3;

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); o[k] = v ?? (['json', 'help', 'captain'].includes(k) ? true : argv[++i]); } else o._.push(a);
  }
  return o;
}

const HELP = `쓰는 법: node tools/pipeline/ledger.mjs <add|charge|list|summary|check> [선택]
  add      --phase <pre|0|1|2|3|4|opt|reserve> --model <모델 id> --args "<요약>" --quoted <견적> [--charged <청구>]
           [--keys a,b] [--hero <heroId>] [--job <job_id>] [--tool generate_image] [--date YYYY-MM-DD] [--note …]
           청구를 빼면 "견적만"으로 적고 상한 계산에 미리 넣는다. 생성 전에 add, 끝나면 charge.
           --hero 는 roster.json 의 id 만 (주장 = 한 명 상한 55 는 roster 의 teams[].captain 에서 정함, --captain 은 필요 없음).
           목소리 모델(이름에 audio · elevenlabs · tts)의 값은 한 명 상한에 넣지 않고 따로 보인다. 단계 상한에는 들어간다.
  charge   <entryId> --charged <청구> [--job <job_id>]
  list     [--phase P] [--model M] [--hero H] [--date YYYY-MM-DD] [--json]
  summary  [--json]   단계별(상한 = FABLE_PLAN 4) · 모델별 · 영웅별 합. 상한의 warnAt(ledger.json, 기본 0.8 = 80%) 에 닿으면 경고
  check               상한을 넘은 단계 · 영웅이 있으면 종료 코드 1
종료 코드: 0 통과 · 2 인자 오류(적지 않음: 모르는 단계 · 수가 아닌 값 · 음수 · 모르는 영웅) · 3 적었지만 그 단계/영웅이 상한을 넘음 (멈추고 보고)
장부: ${path.relative(process.cwd(), LEDGER)} (환경 변수 HK_LEDGER 로 다른 파일)`;

function main() {
  const o = parse(process.argv.slice(2)), cmd = o._[0];
  if (!cmd || o.help) { console.log(HELP); return cmd ? 0 : (o.help ? 0 : 2); }
  const L = readLedger();
  if (cmd === 'add') {
    for (const k of ['phase', 'model', 'quoted']) if (o[k] == null) { console.error(`add: --${k} 가 필요합니다\n\n${HELP}`); return 2; }
    const phase = String(o.phase);
    if (!(phase in (L.caps ?? DEFAULT_CAPS)) && phase !== 'pre') { console.error(`모르는 단계: ${phase} (pre · ${Object.keys(L.caps ?? DEFAULT_CAPS).join(' · ')})`); return 2; }
    for (const k of ['quoted', 'charged']) { const b = badNum(k, o[k]); if (b) { console.error(`add: ${b} — 적지 않음`); return 2; } }
    const R = rosterIds();
    if (o.hero != null) {
      if (o.hero === true || !/^[a-z0-9_]+$/.test(String(o.hero))) { console.error(`add: --hero "${o.hero === true ? '' : o.hero}" 가 영웅 id 가 아님 — 적지 않음`); return 2; }
      if (R && !R.heroes.has(o.hero)) {
        const near = [...R.heroes].filter((h) => h.startsWith(String(o.hero).slice(0, 3)) || h.includes(String(o.hero))).slice(0, 4);
        console.error(`add: 영웅 "${o.hero}" 이 roster.json 에 없음 — 적지 않음${near.length ? ` (혹시 ${near.join(' / ')} ?)` : ''}`); return 2;
      }
    }
    if (o.captain && o.hero && R && !R.captains.has(o.hero)) console.warn(`주의: --captain 을 줬지만 ${o.hero} 는 roster 의 주장이 아님 — 한 명 상한은 50 (roster 를 따른다)`);
    if (/get_cost/.test(String(o.args ?? '')) && num(o.charged)) console.warn('주의: get_cost 견적 줄에 청구가 있다 — get_cost:true 가 빠져 실제로 청구된 것이 아닌지 확인 (FABLE 7)');
    const id = 'L' + String((L.entries.reduce((m, e) => Math.max(m, Number(String(e.id).slice(1)) || 0), 0)) + 1).padStart(4, '0');
    const e = { id, date: o.date ?? new Date().toISOString().slice(0, 10), phase, tool: o.tool ?? null, model: o.model, args: o.args ?? '', quoted: num(o.quoted), charged: num(o.charged),
      keys: o.keys ? String(o.keys).split(',').filter(Boolean) : [], hero: o.hero ?? null, captain: o.hero && isCaptain(o.hero, { captain: !!o.captain }) ? true : undefined, job_id: o.job ?? null, note: o.note ?? undefined };
    L.entries.push(e); writeLedger(L);
    const s = phaseStatus(phase, L);
    console.log(`적음 ${id}: ${e.date} ${s.name} · ${e.model} · 견적 ${e.quoted}${e.charged != null ? ` · 청구 ${e.charged}` : ' · (청구 전)'}${e.keys.length ? ' · ' + e.keys.join(' ') : ''}`);
    console.log(`  ${s.name}: 청구 ${s.spent} + 청구 전 견적 ${s.quotedOpen} / 상한 ${s.cap ?? '-'} · 남은 ${s.remaining ?? '-'}`);
    for (const w of warnLines(L)) console.log('  ' + w);
    const over = warnLines(L, { phase, hero: e.hero }).filter((w) => w.startsWith('초과'));
    if (over.length) { console.error(`멈춤: 이 줄로 상한을 넘음 (종료 코드 ${OVER}) — 다음 호출 전에 소유자에게 보고 (FABLE 4)`); return OVER; }
    return 0;
  }
  if (cmd === 'charge') {
    const e = L.entries.find((x) => x.id === o._[1]);
    if (!e) { console.error(`없는 줄: ${o._[1]}`); return 2; }
    if (o.charged == null) { console.error('charge: --charged 가 필요합니다'); return 2; }
    { const b = badNum('charged', o.charged); if (b) { console.error(`charge: ${b} — 적지 않음`); return 2; } }
    e.charged = num(o.charged); if (o.job) e.job_id = o.job; writeLedger(L);
    const s = phaseStatus(e.phase, L);
    console.log(`청구 ${e.id}: ${e.model} 견적 ${e.quoted} → 청구 ${e.charged}${e.quoted != null && e.charged > e.quoted ? ' (견적보다 큼!)' : ''} · ${s.name} 남은 ${s.remaining ?? '-'}`);
    for (const w of warnLines(L)) console.log('  ' + w);
    const over = warnLines(L, { phase: e.phase, hero: e.hero }).filter((w) => w.startsWith('초과'));
    if (over.length) { console.error(`멈춤: 이 청구로 상한을 넘음 (종료 코드 ${OVER}) — 다음 호출 전에 소유자에게 보고 (FABLE 4)`); return OVER; }
    return 0;
  }
  if (cmd === 'list') {
    const es = L.entries.filter((e) => (o.phase == null || String(e.phase) === String(o.phase)) && (!o.model || e.model === o.model) && (!o.hero || e.hero === o.hero) && (!o.date || e.date === o.date));
    if (o.json) { console.log(JSON.stringify(es, null, 1)); return 0; }
    for (const e of es) console.log(`${e.id} ${e.date} ${String(e.phase).padEnd(7)} ${String(e.model).padEnd(28)} 견적 ${String(e.quoted ?? '-').padStart(5)} 청구 ${String(e.charged ?? '-').padStart(5)}  ${e.args}${e.keys?.length ? ' → ' + e.keys.join(' ') : ''}${e.job_id ? ' · job ' + e.job_id : ''}`);
    console.log(`${es.length}줄 · 청구 합 ${r2(es.reduce((a, e) => a + cost(e), 0))} · 청구 전 견적 ${r2(es.reduce((a, e) => a + pending(e), 0))}`);
    return 0;
  }
  if (cmd === 'summary' || cmd === 'check') {
    const S = summary(L), warns = warnLines(L);
    if (o.json) { console.log(JSON.stringify({ ...S, warnings: warns }, null, 1)); return 0; }
    if (cmd === 'summary') {
      console.log(`${padW('단계', 28)} ${'청구'.padStart(6)} ${padW('청구 전 견적', 12)} ${'상한'.padStart(5)} ${'남은'.padStart(5)}  상태`);
      for (const s of S.phases) if (s.count || s.cap != null) console.log(`${padW(s.name, 28)} ${String(s.spent).padStart(8)} ${String(s.quotedOpen).padStart(12)} ${String(s.cap ?? '-').padStart(7)} ${String(s.remaining ?? '-').padStart(7)}  ${{ ok: '', near: `${Math.round((L.warnAt ?? 0.8) * 100)}% 넘음`, over: '상한 초과', none: '' }[s.level]}`);
      console.log('\n모델                           줄    견적 합   청구 합');
      for (const [m, v] of Object.entries(S.byModel).sort((a, b) => b[1].charged - a[1].charged)) console.log(`${m.padEnd(28)} ${String(v.count).padStart(4)} ${String(v.quoted).padStart(9)} ${String(v.charged).padStart(9)}`);
      if (Object.keys(S.byHero).length) { console.log('\n영웅 (한 명 상한 50 · 주장 55, 주장은 roster 에서. 목소리는 상한 밖)'); for (const [h, v] of Object.entries(S.byHero)) console.log(`${h.padEnd(22)} 청구 ${v.charged} · 청구 전 ${v.open} / ${v.captain ? '55 (주장)' : '50'}${v.voice ? ` · 목소리 ${v.voice}` : ''}`); }
      console.log(`\n전체 청구 ${S.total.charged} (페이블 ${S.total.fableCharged}) · 청구 전 견적 ${S.total.open}`);
    }
    for (const w of warns) console.log(w);
    if (cmd === 'check') { console.log(warns.some((w) => w.startsWith('초과')) ? '상한 초과 있음' : `상한 초과 없음 (경고 ${warns.length})`); return warns.some((w) => w.startsWith('초과')) ? 1 : 0; }
    return 0;
  }
  console.error(`모르는 명령: ${cmd}\n\n${HELP}`); return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main());
