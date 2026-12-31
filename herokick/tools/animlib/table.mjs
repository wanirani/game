// 풍운축구 animlib: index.json → 마크다운 표 (문서에 붙여 넣을 것). tools/animlib/README.md
//   node tools/animlib/table.mjs [--all] [--fallback]        표준 출력으로 낸다
//   기본: 새 묶음(soccer fight keeper special emote react)의 진짜 클립 + alias + mirror. --all 옛 묶음도 · --fallback 대신 트는 줄(아직 사지 않았거나 못 쓸 동작이라)도
//   이동 · 뜀 칸: 뺀 이동 travel [x, z] m (순환은 m/s) · air = 뜬 구간과 골반이 가장 높을 때 · dive = 골키퍼가 몸을 던지는 쪽과 거리. 판정 칸은 tools/pipeline/manifest/clip_quality.json 에서 읽는다
import path from 'node:path';
import * as C from './core.mjs';
import { NEW_GROUPS, GROUP_KO } from './spec.mjs';

const { opt } = C.opts();
const index = C.readJSON(path.join(C.DIRS.clips, 'index.json'));
if (!index) { console.error('assets/clips/index.json 이 없습니다'); process.exit(1); }
const by = new Map(index.clips.map((c) => [c.n, c]));
const meta = (n) => { const e = by.get(n); return e?.alias ? { ...meta(e.alias), ...e } : e; };
const cell = (s) => String(s ?? '').replace(/\|/g, '/');
const ev = (m) => (m.ev ?? []).map((e) => `${e[1]}@${e[0]}`).join(' ');
const pt = (m) => (m.pts ?? []).filter((p) => p.dir).map((p) => `${p.ev} ${p.limb} @${p.t}초 (${p.p.join(', ')}) m`).join('<br>');
const QUAL = new Map(); { const q = C.readJSON(path.join(C.DIRS.manifest, 'clip_quality.json'), null); for (const x of [...(q?.clips ?? []), ...(q?.derived ?? [])]) QUAL.set(x.name, x.verdict); }
const move = (m) => [m.travel ? (m.loop ? `${m.mps} m/s (${m.travel.join(', ')})` : `이동 (${m.travel.join(', ')}) m${m.moveT ? ` @${m.moveT.join('–')}초` : ''}`) : '', m.air ? `뜸 ${m.air.t.join('–')}초 · 골반 ${m.air.apex} m (+${m.air.rise}) @${m.air.tApex}초` : '', m.dive ? `다이빙 (${m.dive.dir.join(', ')}) ${m.dive.dist} m · 손 뻗음 @${m.dive.reach}초` : ''].filter(Boolean).join('<br>');
const groups = [...new Set(index.clips.map((c) => c.g))].filter((g) => opt.all || NEW_GROUPS.includes(g));

console.log(`클립 ${index.clips.length}줄 · 묶음 ${index.groups.map((g) => `${g.g} ${g.clips}개 ${(g.bytes / 1024).toFixed(0)} KB`).join(' · ')} · 기준 몸: 키 1.8 m · 골반 ${index.hip} m\n`);
let nStand = 0;
for (const g of groups) {
  const rows = index.clips.filter((c) => c.g === g), real = rows.filter((c) => !c.fallback), stand = rows.filter((c) => c.fallback); nStand += stand.length;
  if (!real.length && !(opt.fallback && stand.length)) continue;
  console.log(`### ${g} — ${GROUP_KO[g] ?? ''}\n`);
  console.log('| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |\n|---|---|---|---|---|---|---|---|');
  for (const c of opt.fallback ? rows : real) {
    const m = meta(c.n), from = c.fallback ? `${c.bad ? '못 씀 → ' : '대신: '}${c.alias ?? '⇋ ' + c.mirror}` : c.alias ? `= ${c.alias}` : c.mirror ? `⇋ ${c.mirror} (좌우 거울상)` : `${c.id ?? ''} ${c.src ?? ''}${c.cut ? ` [${c.cut.join('–')}]` : ''}`;
    console.log(`| \`${c.n}\` | ${QUAL.get(c.n) ?? ''} | ${cell(from)} | ${m.dur}초${m.loop ? ' 순환' : ''} × ${m.speed ?? 1} | ${cell(ev(m))} | ${cell(pt(m))} | ${cell(move(m))} | ${cell(m.use)} |`);
  }
  console.log('');
}
if (nStand && !opt.fallback) console.log(`(다른 클립으로 대신하는 줄 ${nStand}개는 뺐다 — --fallback 을 주면 함께 낸다)`);
