// src/core/store_file.js — 저장 파일 하나에 모든 것을 담고, 읽어서 어디에 놓을지 정한다 (docs/CAREER_SPEC.md 13.8). 담당 core. 모두 순수 함수다: 저장소도 화면도 모른다.
//# allFunctionsCalledOnLoad
//
//   packSave(lines, codes) → 글             위에는 사람이 읽는 말, 그 아래에 글자 코드(store_code.js)가 한 줄에 하나(profile 이 맨 앞), 끝에 끝표
//   readSave(글, { schema, career })        → { ok, err, careers: [{ slot, doc }], docs: { profile, … }, lost, more, slots, torn }
//   fileName(앞말, 선수 이름, 날짜)          → '풍운축구_저장_김혜성_2026-12-25.txt'
//   planLoad(careers, seen, { prefer })     → 선수마다 갈 곳과 고를 것 (아래). pickPlace(rows, i, k) 로 고른다 · keepPicks(rows, 앞의 rows, 막힌 칸) 다시 놓아 볼 때 고른 것을 옮긴다
//   mergeProfile(cur, inc, defaults)        → 이 기기에 없는 것과 더 좋은 기록만
//
// 파일은 게임의 판이 바뀌어도 열려야 한다: 코드 한 줄의 모양(HK1)과 store_migrate.js 의 사슬은 앞으로도 지우지 않는다.
// 더 새로운 게임의 파일이면 한 줄이라도 모르는 것이 있을 때 통째로 받지 않는다: 반만 넣으면 잃은 것을 모르게 된다.

import { decodeText, sumOf, kindOf, isObj, isDocId, plain } from './store_code.js';
import { SCHEMA, migrateDoc, settingsDiff, slotSummary } from './store_migrate.js';
import { hashSeed } from './rng.js';

/** 이보다 큰 파일은 열어 보지 않는다. 저장 파일은 백 KB 안팎이고, 게임 파일은 수십 MB 다 */
export const FILE_MAX = 4 * 1024 * 1024;
const hex8 = (n) => (n >>> 0).toString(16).padStart(8, '0');

// ── 담기 ──────────────────────────────────────────────────────────────────────

/** 끝표: 코드의 수와 그 확인 값들. 줄과 줄 사이에서 잘린 파일을 알아본다 */
function endMark(codes) {
  const body = `${codes.length}-${hex8(hashSeed(codes.map((c) => c.slice(-8)).join('')))}`;
  return `HK1.end.${body}.${hex8(hashSeed('end.' + body))}`;
}

export function packSave(lines, codes) {
  const list = codes.filter(Boolean).sort((a, b) => b.startsWith('HK1.profile.') - a.startsWith('HK1.profile.'));      // 끝이 잘린 파일인지는 profile 이 있는데 끝표가 없는 것으로 안다
  return [...lines.map((x) => String(x).replace(/\s+/g, ' ')), '', ...list, endMark(list), ''].join('\n');
}

const pad2 = (n) => String(n).padStart(2, '0');
/** 어느 기기의 파일 목록에서도 되는 글자만. 전체 60자 안 */
export function fileName(head, name, date) {
  const who = String(name || '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
  const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  const cut = [...who].slice(0, 60 - head.length - 2 - day.length - 4).join('');
  return `${head}_${cut ? cut + '_' : ''}${day}.txt`;
}

// ── 읽기 ──────────────────────────────────────────────────────────────────────

/** 파일의 바이트 → 글. 메모장이 UTF-16 으로 다시 저장한 것도 읽는다 */
export function textOf(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const enc = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(enc).decode(b);
}

const TOKEN = /^HK(\d+)\.([a-z0-9.]+?)\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})/;

/** 글 속의 코드를 모두 찾는다 → [{ v, id, body, sum, code } | { bad: 앞머리에 적힌 문서 id | '' }(깨진 것)]. 줄바꿈 · 빈칸이 코드 가운데에 끼어도, 앞뒤에 다른 말이 있어도 된다 */
function tokens(text) {
  const s = text.replace(/[\s\u200B-\u200D\u2060\uFEFF]+/g, '');
  const at = [...s.matchAll(/HK\d+\./g)].map((m) => m.index);
  const out = [];
  for (let i = 0; i < at.length; i++) {
    let hit = null;
    for (let j = i + 1; j <= Math.min(i + 2, at.length) && !hit; j++) {                 // 코드의 알맹이가 우연히 'HK1' 로 끝나면 다음 것까지 이어 본다
      const m = TOKEN.exec(s.slice(at[i], at[j] ?? s.length));
      if (m && hex8(hashSeed(m[2] + '.' + m[3])) === m[4]) { hit = { v: +m[1], id: m[2], body: m[3], sum: m[4], code: m[0] }; if (j > i + 1) i++; }
    }
    out.push(hit || (/^HK(\d+)\./.exec(s.slice(at[i]))[1] !== '1' ? { v: 99 } : { v: 1, bad: (/^HK1\.(career\.\d|[a-z]+)\./.exec(s.slice(at[i])) || [])[1] || '' }));
  }
  return out;
}

/** JSON 으로 내보낸 것: 문서 하나, 또는 { 문서 id: 문서 } → 문서들 | null */
function fromJson(text) {
  let v;
  try { v = JSON.parse(text); } catch { return text.includes('"herokick-') ? { cut: true, got: [] } : null; }
  const list = isObj(v) && typeof v.fmt === 'string' ? [[null, v]] : isObj(v) ? Object.entries(v).filter(([, d]) => isObj(d) && typeof d.fmt === 'string') : [];
  if (!list.length) return null;
  return { cut: false, got: list.map(([id, d]) => { const x = decodeText(JSON.stringify(d)); return x.ok && id && isDocId(id) && kindOf(id) === kindOf(x.docId) ? { ...x, docId: id } : x; }) };
}

/**
 * 저장 파일 · 붙여 넣은 글 · 옛 코드 한 줄 · 내보낸 JSON 을 읽는다. 아무것도 쓰지 않는다.
 * career(doc) → { ok, doc, code } 는 src/career/state.js 의 migrate 다 (core 는 그쪽을 들여오지 않는다).
 * err: 'empty' 빈 글 · 'foreign' 우리 것이 아님 · 'cut' 성한 것이 하나도 없음 · 'newer' 더 새로운 게임의 것. lost = 깨져서 못 읽은 것의 수 (끝이 잘렸으면 1 이상)
 * slots = 읽은 선수들의 칸 번호 · torn = 있기는 한데 깨진 선수들의 칸 번호 (아주 잘려 나간 선수는 어디에도 없다)
 */
export function readSave(text, { schema = SCHEMA, career = null } = {}) {
  const no = (err, lost = 0) => ({ ok: false, err, careers: [], docs: {}, lost, more: 0, slots: [], torn: [] });
  const raw = typeof text === 'string' ? text.replace(/^\uFEFF/, '').trim() : '';
  if (!raw) return no('empty');
  let got = [];
  let lost = 0;
  if (raw[0] === '{' && !/HK\d+\./.test(raw)) {
    const j = fromJson(raw);
    if (!j) return no('foreign');
    if (j.cut) return no('cut', 1);
    got = j.got;
  } else {
    const list = tokens(raw);
    if (!list.length) return no('foreign');
    if (list.some((x) => x.v !== 1)) return no('newer');
    if (list.some((x) => x.id && x.id !== 'end' && !isDocId(x.id))) return no('newer');      // 글자는 성한데 모르는 문서다
    let run = [], open = 0;                                                            // 끝표마다 그 앞의 코드들과 견준다 (글을 두 번 붙였을 수도 있다)
    for (const x of list) {
      if (x.id === 'end') { open--; if (run.every((y) => y.id) && endMark(run.map((y) => y.code)) !== x.code) lost++; run = []; continue; }      // 줄이 통째로 빠졌다
      run.push(x);
      if (x.id === 'profile') open++;
      got.push(x.id ? { ...decodeText(x.code), from: x.id } : { ok: false, err: 'cut', from: x.bad });
    }
    if (open > 0) lost++;                                                              // 끝이 없다
  }
  const careers = [];
  const docs = {};
  const slots = [], torn = [];
  const slotOf = (id) => (/^career\.\d/.test(id || '') ? Number(id[7]) : 0);
  const drop = (id) => { lost++; const n = slotOf(id); if (n && !torn.includes(n)) torn.push(n); };
  for (const x of got) {
    if (!x.ok) { drop(x.from); continue; }
    const kind = kindOf(x.docId);
    const m = migrateDoc(kind, x.doc, schema);
    if (m.err === 'newer') return no('newer');
    if (m.err) { drop(x.docId); continue; }
    if (kind !== 'career') { if (!docs[kind] || docs[kind].updatedAt < m.doc.updatedAt) docs[kind] = m.doc; continue; }
    const c = career ? career(m.doc) : { ok: true, doc: m.doc };
    if (!c.ok) { if (c.code === 'newer') return no('newer'); drop(x.docId); continue; }
    careers.push({ slot: slotOf(x.docId), doc: c.doc });
    slots.push(slotOf(x.docId));
  }
  // 같은 선수가 둘이면(글을 두 번 붙였다) 더 나아간 쪽만
  const uniq = [];
  for (const c of careers) { const k = uniq.findIndex((o) => samePlayer(o.doc, c.doc)); if (k < 0) uniq.push(c); else if (ahead(c.doc, uniq[k].doc) > 0) uniq[k] = c; }
  const kept = uniq.length > 3 ? [...uniq].sort((a, b) => ahead(b.doc, a.doc)).slice(0, 3) : uniq;
  if (!kept.length && !Object.keys(docs).length) return no('cut', lost);
  return { ok: true, err: null, careers: kept, docs, lost, more: uniq.length - kept.length, slots, torn: torn.filter((n) => !slots.includes(n)) };
}

// ── 견주기 · 놓기 ─────────────────────────────────────────────────────────────

/** 같은 선수인가: 만들 때 받은 시드는 선수마다 하나뿐이고 바뀌지 않는다 */
export const samePlayer = (a, b) => !!(a && b && a.seed && a.seed === b.seed);
/** 내용이 똑같은가 (겉봉의 번호와 때는 보지 않는다) */
export const sameDoc = (a, b) => sumOf(a) === sumOf(b);

/** 어느 쪽이 더 나아갔나: 시즌 → 라운드 → 컵에서 뛴 경기 → 뛴 시간 → 레벨 → 저장한 때. 양수면 a */
export function ahead(a, b) {
  const key = (d) => [d.season && d.season.n, d.season && d.season.round, d.season && d.season.cup && Array.isArray(d.season.cup.my) ? d.season.cup.my.length : 0, Math.round((d.playMin || 0) * 10), d.me && d.me.lv, d.updatedAt].map((v) => Number(v) || 0);
  const x = key(a), y = key(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const MEND = ['broken', 'migrate'];                // 열 수 없는 칸이지만 깨진 원본은 '.broken' 에 남아 있어 새로 써도 되는 것

/**
 * 파일의 선수들을 칸에 놓아 본다. seen = { 1: { doc, sum, err }, … } (store.survey() 의 답. doc 은 같은 migrate 를 거친 것).
 * → [{ doc, sum, state, at, options: [{ to, kind, ahead }], pick }]      to = 들어갈 칸(0 이면 넣지 않는다)
 *   'equal' 똑같은 기록이 at 칸에 있다 · 'empty' 빈 칸에 · 'same' 같은 선수가 at 칸에 있다: 'file' | 'here' · 'full' 빈 칸이 없다: 칸마다 'swap'(깨진 칸은 'mend') | 'skip'
 * 차 있는 칸은 저절로 고르지 않는다. 같은 선수면 더 나아간 쪽을, 비겼으면 지금 것을 골라 둔다.
 */
export function planLoad(careers, seen, { prefer = 0 } = {}) {
  const N = [1, 2, 3];
  const taken = new Set();
  const rows = careers.map((c) => ({ slot: c.slot, doc: c.doc, sum: slotSummary(c.doc), state: '', at: 0, options: [], pick: 0 }));
  for (const r of rows) {
    const mine = N.filter((n) => !taken.has(n) && seen[n].doc && samePlayer(seen[n].doc, r.doc)).sort((a, b) => sameDoc(seen[b].doc, r.doc) - sameDoc(seen[a].doc, r.doc) || ahead(seen[b].doc, seen[a].doc))[0];
    if (mine) {
      taken.add(mine);
      r.at = mine;
      if (sameDoc(seen[mine].doc, r.doc)) { r.state = 'equal'; r.options = [{ to: 0, kind: 'here' }]; continue; }
      const d = ahead(r.doc, seen[mine].doc);
      r.state = 'same'; r.options = [{ to: mine, kind: 'file', ahead: d > 0 }, { to: 0, kind: 'here', ahead: d < 0 }]; r.pick = d > 0 ? 0 : 1;
      continue;
    }
    const torn = N.find((n) => !taken.has(n) && MEND.includes(seen[n].err) && seen[n].sum && seen[n].sum.name === r.sum.name && JSON.stringify(seen[n].sum.look) === JSON.stringify(r.sum.look));
    if (torn) { taken.add(torn); r.at = torn; r.state = 'same'; r.options = [{ to: torn, kind: 'mend', ahead: true }, { to: 0, kind: 'skip' }]; }      // 깨진 칸의 그 선수다: 되살린다
  }
  const free = (n) => !taken.has(n) && !seen[n].doc && !seen[n].err;
  for (const r of rows) {
    if (r.state) continue;
    const n = [prefer, r.slot, ...N].find((x) => N.includes(x) && free(x));
    if (n) { taken.add(n); r.at = n; r.state = 'empty'; r.options = [{ to: n, kind: 'empty' }]; continue; }
    r.state = 'full';
    r.options = [...N.filter((x) => !taken.has(x) && (seen[x].doc || MEND.includes(seen[x].err))).map((x) => ({ to: x, kind: seen[x].doc ? 'swap' : 'mend' })), { to: 0, kind: 'skip' }];
    r.pick = r.options.length - 1;
  }
  for (const [i, r] of rows.entries()) { if (r.state === 'full') { const k = r.options.findIndex((o) => o.kind === 'mend' && !rows.some((q) => q !== r && toOf(q) === o.to)); if (k >= 0) pickPlace(rows, i, k); } }
  return rows;
}

const toOf = (r) => r.options[r.pick].to;
/** i 번째 선수의 고른 것을 k 로. 두 선수가 한 칸에 들어갈 수는 없으므로 앞서 그 칸을 고른 쪽은 '넣지 않기' 가 된다 */
export function pickPlace(rows, i, k) {
  rows[i].pick = k;
  const to = toOf(rows[i]);
  if (to) rows.forEach((r, j) => { if (j !== i && toOf(r) === to) r.pick = r.options.length - 1; });
  return rows;
}

/** 가운데서 막힌 뒤 같은 파일을 다시 놓아 본 것(rows)에 앞서 고른 것(was)을 옮긴다. at = 다른 창이 바꾼 칸: 그 칸은 다시 고르게 둔다 */
export function keepPicks(rows, was, at = 0) {
  rows.forEach((r, i) => { const o = was[i].options[was[i].pick], k = o.to && o.to === at ? -1 : r.options.findIndex((x) => x.to === o.to && x.kind === o.kind); if (k >= 0) pickPlace(rows, i, k); });
  return rows;
}

// ── 설정과 기록 ───────────────────────────────────────────────────────────────

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const int = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

/** 이긴 나라의 표(records.teams[…].beat = { 상대: 가장 높은 난이도 0 ~ 3 }) 둘을 합친다: 나라마다 큰 쪽. 둘 다 없으면 null (옛 저장에 새 칸을 만들지 않는다) */
function bestBeat(a, b) {
  const out = {};
  for (const x of [a, b]) for (const [id, v] of Object.entries(isObj(x) ? x : {})) if (Number.isInteger(v) && v >= 0) out[id] = Math.max(v, id in out ? out[id] : 0);
  return Object.keys(out).length ? { beat: out } : null;
}

/** 팀마다: 승과 우승은 큰 쪽, 패는 승이 많은 쪽의 것, 이긴 나라의 표는 나라마다 큰 쪽 */
export function bestRecords(a, b) {
  const teams = { ...((a && a.teams) || {}) };
  for (const [id, y] of Object.entries((b && isObj(b.teams) && b.teams) || {})) {
    if (!isObj(y)) continue;
    const x = teams[id];
    if (!isObj(x)) { teams[id] = y; continue; }
    const top = int(y.w) > int(x.w) || (int(y.w) === int(x.w) && int(y.l) < int(x.l)) ? y : x;
    teams[id] = { ...x, w: int(top.w), l: int(top.l), cups: Math.max(int(x.cups), int(y.cups)), ...bestBeat(x.beat, y.beat) };
  }
  return { ...(a || b), teams };
}

/** 과제마다: 해낸 것은 남고, 시간은 빠른 쪽, 횟수는 많은 쪽, 메달을 딴 때(at)는 늦은 쪽 */
function bestDrills(a, b) {
  const drills = { ...((a && a.drills) || {}) };
  for (const [id, y] of Object.entries((b && isObj(b.drills) && b.drills) || {})) {
    if (!isObj(y)) continue;
    const x = drills[id];
    if (!isObj(x)) { drills[id] = y; continue; }
    const secs = [x.bestSec, y.bestSec].filter((v) => Number.isFinite(v) && v > 0);
    drills[id] = { ...x, done: !!(x.done || y.done), clears: Math.max(int(x.clears), int(y.clears)), bestSec: secs.length ? Math.min(...secs) : x.bestSec ?? null, ...(x.at || y.at ? { at: [0, 1, 2].map((i) => Math.max(int(x.at && x.at[i]), int(y.at && y.at[i]))) } : null) };
  }
  return { ...(a || b), drills };
}

function bestArcade(a, b) {
  const out = { ...(a || b) };
  for (const [k, y] of Object.entries(b || {})) if (k !== 'v' && Number.isFinite(y)) out[k] = Math.max(Number.isFinite(out[k]) ? out[k] : y, y);
  return out;
}

/**
 * 지금의 profile 내용(cur, store_migrate.js 의 profileFromSave)에 파일의 것(inc)을 더한다 → { set: [[열쇠, 값]], settings: [[열쇠, 값]], gained: [이름], left }
 * 없는 것은 채우고, 기록은 더 좋은 쪽을, 드림팀은 빈자리에만. 설정은 이 기기에서 한 번도 바꾸지 않았을 때만 파일의 것을 쓴다.
 * left = 빈자리가 없어 넣지 못한 드림팀의 수. 그래픽 자동 단계(autoTier)는 기기마다 다시 재는 값이라 옮기지 않는다.
 */
export function mergeProfile(cur, inc, defaults) {
  const out = { set: [], settings: [], gained: [], left: 0 };
  if (!isObj(inc)) return out;
  const put = (key, value, name) => { out.set.push([key, plain(value)]); if (name && !out.gained.includes(name)) out.gained.push(name); };
  const best = { records: bestRecords, practice: bestDrills, arcade: bestArcade };
  for (const k of Object.keys(best)) { if (!isObj(inc[k])) continue; const v = best[k](cur[k], inc[k]); if (!same(v, cur[k])) put(k, v, k); }
  // 고른 것이 아직 없으면(모드만 적혀 있어도) 파일의 것. 이 기기에서 마지막으로 한 모드는 남긴다
  if (isObj(inc.last) && !(isObj(cur.last) && cur.last.home)) put('last', { ...inc.last, ...(isObj(cur.last) ? cur.last : null) }, null);
  if (!cur.cup && isObj(inc.cup) && inc.cup.kind !== 'none') put('cup', inc.cup, 'cup');
  const dream = [0, 1, 2].map((i) => (cur.dream && cur.dream[i]) || null);
  (Array.isArray(inc.dream) ? inc.dream : []).slice(0, 3).forEach((d, i) => {
    if (!isObj(d) || dream.some((x) => x && same(x, d))) return;
    const to = !dream[i] ? i : dream.findIndex((x) => !x);
    if (to < 0) { out.left++; return; }
    dream[to] = d;
    put('dream.' + to, d, 'dream');
  });
  if (isObj(inc.settings) && isObj(cur.settings)) {
    const bare = ({ tips, ...rest }) => rest;
    const pristine = same(bare(cur.settings), bare(defaults));
    out.settings = settingsDiff(inc.settings, cur.settings).filter(([k, v]) => (k.startsWith('tips.') ? v === true : pristine));
    if (out.settings.some(([k]) => !k.startsWith('tips.'))) out.gained.push('settings');
  }
  return out;
}

/** mergeProfile 의 답을 save.js 에 쓴다 */
export function applyProfile(save, plan) {
  for (const [k, v] of plan.set) save.set(k, v);
  for (const [k, v] of plan.settings) save.setSetting(k, v);
}
