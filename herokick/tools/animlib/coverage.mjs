// 풍운축구 animlib: 배정표(clip_plan.json)가 가리키는 모든 이름이 index.json 으로 풀리는지, 필살기 동작이 서로 · 기본 동작과 겹치지 않는지 단언한다.
//   node tools/animlib/coverage.mjs [--json=파일] [--quiet]        종료 코드 0 = 통과, 1 = 실패
// 보는 것 (실패 = 종료 코드 1):
//   1. states 의 모든 값, launches · guards · dribbleSpecials · defenseSpecials 의 clip · pre · post · alt · then 이
//      index.json 에서 (그대로 · alias · mirror 를 따라) 자료가 든 진짜 클립으로 풀리고, 그 클립이 묶음 GLB 안에 실제로 들어 있다.
//   2. launch 는 BRIEF 5.1 의 11종, guard 는 6종, 돌파 5종, 수비 5종이 모두 있다.
//   3. 주 동작(clip) 27개가 모두 **서로 다른 클립**으로 풀린다 (소유자 요청: 필살기는 서로 달라야 한다).
//   4. 주 동작이 기본 동작(슛 · 패스 · 발리 · 헤더 · 주먹 · 태클 · 골키퍼 기본 세이브 …)과 같은 클립으로 풀리지 않는다 (기본 슛과 달라야 한다).
//   5. 주 동작이 "대신 트는 줄"(fallback)이 아니다 — 필살기 동작이 임시 클립이면 안 된다.
//   6. 판정 이벤트(contactEvent · preEvent · event · hitEvent)가 그 클립의 ev 에 있다. startAt 이 클립 길이 안이다.
// 알리기만 하는 것 (실패 아님): 기본 상태가 fallback 줄을 가리킨다 · pre/post/alt 가 다른 필살기의 주 동작과 같다.
import fs from 'node:fs';
import path from 'node:path';
import * as C from './core.mjs';

const { opt } = C.opts();
const plan = C.readJSON(C.DIRS.plan), index = C.readJSON(path.join(C.DIRS.clips, 'index.json'));
if (!plan || !index) { console.error('clip_plan.json 또는 assets/clips/index.json 이 없습니다'); process.exit(1); }

const LAUNCHES = ['overhead', 'volley', 'spin', 'stomp', 'charge', 'heel', 'flying', 'header', 'skyfall', 'rapid', 'summon'];
const GUARDS = ['palm', 'rampart', 'slash', 'vortex', 'roar', 'timestop'];
const DRIBBLES = ['dash', 'whirl', 'blink', 'ride', 'clone'];
const DEFENSES = ['shock', 'rush', 'pull', 'wall', 'freeze'];
/** 기본 동작 상태 — 필살기 주 동작이 이것들과 같은 클립이면 안 된다 */
const BASIC = ['pass_short', 'pass_short_l', 'pass_long', 'cross', 'shot', 'shot_l', 'chip', 'volley', 'volley_l', 'header_stand', 'header_jump', 'overhead_kick',
  'punch1', 'punch2', 'punch3', 'kick_finisher', 'counter', 'air_spike', 'shoulder_charge', 'shoulder_charge_r', 'slide_tackle', 'slide_tackle_l', 'stand_tackle',
  'dodge_roll', 'spin_move', 'spin_move_l', 'gk_dive_l', 'gk_dive_r', 'gk_catch', 'gk_catch_high', 'gk_scoop', 'gk_punch', 'gk_kick_out', 'gk_throw_out'];

const entries = new Map(index.clips.map((c) => [c.n, c]));
const groupFile = new Map(index.groups.map((g) => [g.g, g.file]));
const glbAnims = new Map();   // 묶음 → Set(애니메이션 이름)
function animsOf(g) {
  if (!glbAnims.has(g)) {
    let names = null;
    try { const f = path.join(C.DIRS.clips, groupFile.get(g)); names = new Set((C.readGLB(f).json.animations ?? []).map((a) => a.name)); } catch { names = null; }
    glbAnims.set(g, names);
  }
  return glbAnims.get(g);
}
/** 이름 → {real(자료가 든 줄의 이름), mirrored, fallback(지나온 줄에 fallback 이 있었나), bad, chain, meta(풀어 쓴 메타), err} */
function resolve(name) {
  const chain = []; let e = entries.get(name), mirrored = false, fallback = false, bad = false, hops = 0;
  if (!e) return { err: `index.json 에 '${name}' 이 없습니다` };
  const lines = [e];
  while (e && (e.alias || e.mirror) && hops++ < 8) { chain.push(e.n); if (e.fallback) fallback = true; if (e.bad) bad = true; if (e.mirror) mirrored = !mirrored; e = entries.get(e.alias ?? e.mirror); if (e) lines.push(e); }
  if (!e) return { err: `'${name}' → ${chain.join(' → ')} 의 대상이 index.json 에 없습니다` };
  if (e.alias || e.mirror) return { err: `'${name}': alias · mirror 가 8번 넘게 이어집니다 (고리?)` };
  if (!groupFile.has(e.g)) return { err: `'${name}' → '${e.n}': 묶음 '${e.g}' 이 index.groups 에 없습니다` };
  const an = animsOf(e.g);
  if (!an) return { err: `'${name}' → '${e.n}': 묶음 파일 ${groupFile.get(e.g)} 을 읽지 못했습니다` };
  if (!an.has(e.n)) return { err: `'${name}' → '${e.n}': ${groupFile.get(e.g)} 안에 그 애니메이션이 없습니다` };
  // 메타: alias 는 대상에 자기 칸을 덮어쓴 것, mirror 줄은 이미 뒤집어 적은 것 (런타임 로더 lib.meta 와 같은 규칙)
  let meta = null; for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; meta = l.alias ? { ...(meta ?? {}), ...l } : l; }
  return { real: e.n, mirrored, sig: e.n + (mirrored ? '~m' : ''), fallback, bad, chain, meta };
}

const fails = [], notes = [], rows = [];
const fail = (s) => fails.push(s), note = (s) => notes.push(s);
const hasEv = (meta, ev) => (meta?.ev ?? []).some((e) => e[1] === ev);

// ── 1) states ──
const states = Object.entries(plan.states ?? {}).filter(([, v]) => typeof v === 'string');
if (!states.length) fail('clip_plan.json 에 states 가 없습니다');
const basicSig = new Map();   // sig → [상태…]
for (const [st, clip] of states) {
  const r = resolve(clip);
  if (r.err) { fail(`states.${st}: ${r.err}`); continue; }
  rows.push({ kind: 'state', key: st, clip, real: r.real, mirrored: r.mirrored, fallback: r.fallback });
  if (r.fallback) note(`states.${st} → ${clip} 은 대신 트는 줄입니다 (${r.chain.join(' → ')} → ${r.real}${r.bad ? ', 못 쓸 동작' : ''})`);
  if (BASIC.includes(st)) basicSig.set(r.sig, [...(basicSig.get(r.sig) ?? []), st]);
}
for (const b of BASIC) if (!(plan.states ?? {})[b]) fail(`states 에 기본 동작 '${b}' 이 없습니다`);

// ── 2) 필살기 표 ──
const mains = new Map();   // sig → 'launches.overhead' …
const sides = [];          // [where, sig]
function table(tname, want, evKeys) {
  const T = plan[tname];
  if (!T || typeof T !== 'object') { fail(`clip_plan.json 에 ${tname} 가 없습니다`); return; }
  for (const k of want) if (!T[k]) fail(`${tname}.${k} 가 없습니다`);
  for (const k of Object.keys(T)) if (!want.includes(k)) fail(`${tname}.${k}: 모르는 이름입니다 (${want.join(' ')})`);
  for (const [k, o] of Object.entries(T)) {
    const where = `${tname}.${k}`;
    if (typeof o?.clip !== 'string') { fail(`${where}: clip 이 없습니다`); continue; }
    const R = {};
    for (const role of ['clip', 'pre', 'post', 'alt', 'then']) {
      if (typeof o[role] !== 'string') continue;
      const r = resolve(o[role]);
      if (r.err) { fail(`${where}.${role}: ${r.err}`); continue; }
      R[role] = r; rows.push({ kind: tname, key: k, role, clip: o[role], real: r.real, mirrored: r.mirrored, fallback: r.fallback });
      if (role === 'clip') {
        if (mains.has(r.sig)) fail(`${where} 와 ${mains.get(r.sig)} 가 같은 클립(${r.real})으로 풀립니다 — 필살기 동작은 서로 달라야 합니다`); else mains.set(r.sig, where);
        if (basicSig.has(r.sig)) fail(`${where} 의 클립 ${o.clip}(→ ${r.real}) 이 기본 동작 ${basicSig.get(r.sig).map((s) => 'states.' + s).join(' · ')} 과 같습니다 — 필살기는 기본 동작과 달라야 합니다`);
        if (r.fallback) fail(`${where} 의 클립 ${o.clip} 이 대신 트는 줄입니다 (→ ${r.real}) — 필살기 주 동작은 진짜 클립이어야 합니다`);
      } else { sides.push([`${where}.${role}`, r.sig, r.real]); if (r.fallback) note(`${where}.${role} → ${o[role]} 은 대신 트는 줄입니다 (→ ${r.real})`); }
    }
    // 판정 이벤트
    for (const [field, role] of evKeys) {
      if (typeof o[field] !== 'string') continue;
      const r = R[role]; if (!r) { fail(`${where}.${field}: 그 이벤트를 낼 ${role} 클립이 없습니다`); continue; }
      if (!hasEv(r.meta, o[field])) fail(`${where}: ${role} 클립 ${o[role]} 에 이벤트 '${o[field]}' 이 없습니다 (있는 것: ${(r.meta.ev ?? []).map((e) => e[1]).join(' ') || '없음'})`);
    }
    if (typeof o.startAt === 'number' && R.clip && !(o.startAt >= 0 && o.startAt < R.clip.meta.dur)) fail(`${where}.startAt ${o.startAt} 이 클립 길이 ${R.clip.meta.dur} 밖입니다`);
    if (typeof o.startAt === 'number' && R.clip && typeof o.event === 'string') { const e = (R.clip.meta.ev ?? []).find((x) => x[1] === o.event && x[0] >= o.startAt); if (!e) fail(`${where}: startAt ${o.startAt} 뒤에 이벤트 '${o.event}' 이 없습니다`); }
  }
}
table('launches', LAUNCHES, [['contactEvent', 'clip'], ['hitEvent', 'clip'], ['preEvent', 'pre']]);
table('guards', GUARDS, [['event', 'clip']]);
table('dribbleSpecials', DRIBBLES, [['event', 'clip']]);
table('defenseSpecials', DEFENSES, [['event', 'clip']]);
for (const [where, sig, real] of sides) if (mains.has(sig) && !where.startsWith(mains.get(sig) + '.')) note(`${where} 이 ${mains.get(sig)} 의 주 동작(${real})과 같은 클립입니다`);

// ── 3) 보고 ──
const nL = Object.keys(plan.launches ?? {}).length, nG = Object.keys(plan.guards ?? {}).length;
if (!opt.quiet) {
  const show = (t) => rows.filter((r) => r.kind === t && r.role === 'clip').map((r) => `${r.key}→${r.clip}${r.real !== r.clip ? '(' + r.real + (r.mirrored ? ' 거울' : '') + ')' : ''}`).join('  ');
  console.log(`states ${states.length}개 → 진짜 클립 ${new Set(rows.filter((r) => r.kind === 'state').map((r) => r.real + (r.mirrored ? '~m' : ''))).size}개`);
  console.log(`launches ${nL}: ${show('launches')}`);
  console.log(`guards ${nG}: ${show('guards')}`);
  console.log(`dribbleSpecials: ${show('dribbleSpecials')}`);
  console.log(`defenseSpecials: ${show('defenseSpecials')}`);
  for (const n of notes) console.log('알림  ' + n);
}
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ ok: !fails.length, fails, notes, rows }, null, 1));
for (const f of fails) console.log('실패  ' + f);
console.log(fails.length ? `실패 ${fails.length}건` : `통과: 상태 ${states.length} · 발동 ${nL} · 세이브 ${nG} · 돌파 ${Object.keys(plan.dribbleSpecials ?? {}).length} · 수비 ${Object.keys(plan.defenseSpecials ?? {}).length} — 모두 index.json 으로 풀리고, 주 동작 ${mains.size}개가 서로 · 기본 동작과 다르다 (알림 ${notes.length}건)`);
process.exit(fails.length ? 1 : 0);
