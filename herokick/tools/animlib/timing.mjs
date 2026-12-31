// 풍운축구 animlib: 놀이에 쓰는 타이밍 검사 — 권장 배속으로 틀었을 때 "누른 뒤 몇 초에 닿는가". tools/animlib/README.md
//   node tools/animlib/timing.mjs [--md] [--quiet]
// 읽는 것: assets/clips/index.json, tools/pipeline/clip_plan.json (launches · guards · defenseSpecials 의 clip · 이벤트 · startAt)
// 기준 (검수에서 정한 것, docs/ANIM.md §12):
//   기본 패스 contact ≤ 0.25초 · 기본 슛 0.25–0.45초 · 슬라이딩 태클 contact ≤ 0.20초 · 주먹 연타 hit 0.12–0.20초 · 필살 발동(launch) 0.35–0.90초
// 기준을 벗어나면 0 이 아닌 값으로 끝난다. 세이브 · 수비 필살은 기준 없이 표에만 싣는다 (게임이 timeForImpact 로 맞춘다).
import path from 'node:path';
import * as C from './core.mjs';

const { opt } = C.opts();
const index = C.readJSON(path.join(C.DIRS.clips, 'index.json')), plan = C.readJSON(C.DIRS.plan, {}) ?? {};
if (!index) { console.error('assets/clips/index.json 이 없습니다'); process.exit(1); }
const by = new Map(index.clips.map((c) => [c.n, c]));
const meta = (n, hops = 0) => { const e = by.get(n); if (!e || hops > 8) return null; if (e.alias) { const t = meta(e.alias, hops + 1); return t ? { ...t, ...e } : null; } return e; };
const r2 = (v) => Math.round(v * 100) / 100, rows = [], fails = [];

/** 클립 name 의 이벤트 ev 가 권장 배속에서 몇 초에 오는가 (startAt = 클립을 그 시각부터 틀 때) */
function at(name, ev, startAt = 0) {
  const m = meta(name); if (!m) return null;
  const e = (m.ev ?? []).find((x) => x[1] === ev && x[0] >= startAt - 1e-6); if (!e) return null;
  return { clip: name, ev, t: e[0], speed: m.speed ?? 1, real: r2((e[0] - startAt) / (m.speed ?? 1)), dur: m.dur, total: r2((m.dur - startAt) / (m.speed ?? 1)) };
}
function row(group, label, name, ev, lo, hi, startAt = 0) {
  const x = at(name, ev, startAt);
  if (!x) { rows.push({ group, label, clip: name, ev, miss: true }); fails.push(`${label}: 클립 '${name}' 에 '${ev}' 이벤트가 없습니다`); return; }
  const ok = (lo == null || x.real >= lo - 1e-9) && (hi == null || x.real <= hi + 1e-9);
  rows.push({ group, label, ...x, lo, hi, ok, startAt });
  if (!ok) fails.push(`${label}: ${name} 의 ${ev} 가 ${x.real}초 (기준 ${lo ?? 0}–${hi ?? '∞'}초) — speed 나 cut 을 고친다`);
}

const S = plan.states ?? {};
row('기본', '짧은 패스', S.pass_short ?? 'pass', 'contact', null, 0.25);
row('기본', '짧은 패스 (왼발)', S.pass_short_l ?? 'pass_l', 'contact', null, 0.25);
row('기본', '슛', S.shot ?? 'shot', 'contact', 0.25, 0.45);
row('기본', '슛 (왼발)', S.shot_l ?? 'shot_l', 'contact', 0.25, 0.45);
row('기본', '슬라이딩 태클', S.slide_tackle ?? 'slide_tackle', 'contact', null, 0.2);
row('기본', '슬라이딩 태클 (반대)', S.slide_tackle_l ?? 'slide_tackle_l', 'contact', null, 0.2);
row('연타', '1타 잽', S.punch1 ?? 'punch1', 'hit', 0.12, 0.2);
row('연타', '2타 훅', S.punch2 ?? 'punch2', 'hit', 0.12, 0.2);
row('연타', '3타 어퍼컷', S.punch3 ?? 'punch3', 'hit', 0.12, 0.2);
for (const [k, o] of Object.entries(plan.launches ?? {})) row('발동', `launch ${k}`, o.clip, o.contactEvent ?? 'contact', 0.35, 0.9, o.startAt ?? 0);
// 기준 없이 싣는 것
row('기본', '막타 하이킥', S.kick_finisher ?? 'kick_high', 'hit', null, null);
row('기본', '헤더', S.header_stand ?? 'header', 'contact', null, null);
row('기본', '발리', S.volley ?? 'volley', 'contact', null, null);
row('기본', '칩', S.chip ?? 'chip', 'contact', null, null);
row('기본', '서서 태클', S.stand_tackle ?? 'tackle_stand', 'contact', null, null);
row('기본', '어깨치기', S.shoulder_charge ?? 'shoulder', 'hit', null, null);
row('골키퍼', '다이빙', S.gk_dive_r ?? 'gk_dive_r', 'contact', null, null);
row('골키퍼', '높은 공 잡기', S.gk_catch_high ?? 'gk_catch_high', 'contact', null, null);
row('골키퍼', '펀칭', S.gk_punch ?? 'gk_punch', 'contact', null, null);
for (const [k, o] of Object.entries(plan.guards ?? {})) row('세이브', `guard ${k}`, o.clip, o.event ?? 'release', null, null, o.startAt ?? 0);
for (const [k, o] of Object.entries(plan.defenseSpecials ?? {})) if (o.event) row('수비', `defense ${k}`, o.clip, o.event, null, null, o.startAt ?? 0);

const rng = (r) => (r.lo == null && r.hi == null ? '—' : `${r.lo ?? 0}–${r.hi}`);
if (opt.md) {
  console.log('| 쓰임 | 클립 | 이벤트 | 클립 안의 시각 | 권장 배속 | 실제 시각(초) | 기준(초) | 판정 |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(r.miss ? `| ${r.label} | \`${r.clip}\` | ${r.ev} | 없음 | | | | 실패 |` : `| ${r.label} | \`${r.clip}\` | ${r.ev} | ${r.t}${r.startAt ? ` (${r.startAt}초부터 틂)` : ''} | ×${r.speed} | **${r.real}** | ${rng(r)} | ${r.lo == null && r.hi == null ? '참고' : r.ok ? '통과' : '실패'} |`);
} else if (!opt.quiet) {
  for (const r of rows) console.log(r.miss ? `${r.label.padEnd(22)} ${r.clip.padEnd(16)} ${r.ev} 없음` : `${r.label.padEnd(22)} ${r.clip.padEnd(16)} ${r.ev.padEnd(8)} @${String(r.t).padEnd(6)} x${String(r.speed).padEnd(5)} → ${String(r.real).padEnd(5)}초  기준 ${rng(r).padEnd(10)} ${r.lo == null && r.hi == null ? '' : r.ok ? '통과' : '실패'}`);
}
if (fails.length) { for (const f of fails) console.error('실패  ' + f); console.error(`실패 ${fails.length}건`); process.exit(1); }
if (!opt.md) console.log(`통과: 기준이 있는 ${rows.filter((r) => r.lo != null || r.hi != null).length}줄 모두 범위 안 (참고 ${rows.filter((r) => r.lo == null && r.hi == null).length}줄)`);
