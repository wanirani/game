// src/core/store.js — 저장 인터페이스 하나와 뒷단 셋 (docs/CAREER_SPEC.md 13장). 담당 core. 타이틀이 뜬 뒤에 받는다.
//# allFunctionsCalledOnLoad
//
//   const store = await openStore();            뒷단을 한 번 고른다: 'db' 호스트 개인 저장 → 'local' localStorage → 'memory'
//   await store.read(id)                        → { ok, doc|null, rev, err, … }
//   await store.write(id, doc)                  → { ok, rev, err }
//   store.update(id, fn) · writeSoon(id, fn)    지금 문서에 fn 을 적용해 쓴다 · 잠깐 모았다가 한 번에 쓴다 (설정 막대)
//   store.writeSeason(id, doc)                  '.bak' 먼저, 그다음 본문 (첫 서명 · 세 경기마다 · 시즌 넘김)
//   store.replace(id, doc)                      칸의 선수를 바꾼다 (불러오기): 있던 선수는 '.old' 에 남고, 막히면 아무것도 바뀌지 않는다 · store.oldOf(id) → 그 선수 | null
//   store.resolve(id, 'mine'|'theirs')          충돌 · 고르기 대화 상자의 답
//   store.keepLocal(id)                         읽기 실패 대화 상자의 '이 기기에만 저장'
//   store.survey({ quick })                     커리어 칸 셋 → { 1: { sum, doc, err }, … }. 문서를 직접 본다. quick = 칸 요약이 온전한 칸은 요약만 쓴다
//   store.salvage(id, fits)                     규칙이 열지 못하는 문서를 사본으로 되살린다 (깨진 문서와 같은 길)
//   store.lift()                                이 기기에만 있던 문서를 계정에 올린다 → 올린 id 들
//   store.remove · list · slots · savedAt · exportText · importText · on('status', fn) · hold · flush · idle · migrateFrom(save)
//
// 규칙 (13.4): 읽기 전에는 쓰지 않는다. 문서마다 한 번에 한 쓰기, 기다리는 것은 마지막 하나. 쓰기 전에 저장된 것을 다시 읽어
// 다른 탭 · 기기가 쓴 것을 조용히 덮지 않는다. 깨진 문서는 거울 → 백업 순서로 살리고 원본은 '<id>.broken' 으로 남긴다.
// 던지지 않는다. err 는 짧은 열쇠다:
//   timeout read write space   저장소의 실패 (space = 저장 공간 부족)
//   unread blocked             아직 못 읽은 문서에 쓰려 함 · 막힌 문서에 쓰려 함
//   choose conflict            이 기기의 거울이 더 앞섬 · 그 사이 다른 곳에서 씀 → resolve
//   broken migrate newer       살릴 수 없이 깨짐 · 버전을 올릴 수 없음 · 게임보다 새 문서(읽기만)
//   match id json nolocal      경기 중 · 모르는 문서 id · JSON 이 안 됨 · 이 기기의 저장소가 없음

import { SAVE_PREFIX } from './save.js';
import { hashSeed } from './rng.js';
import { DOC_IDS, isDocId, kindOf, isObj, plain, canonical, seal, sumOf, faultOf, encodeText, decodeText } from './store_code.js';
import { SCHEMA, EMPTY_SLOTS, migrateDoc, profileFromSave, slotSummary, goodSummary, briefOf } from './store_migrate.js';

const READ_MS = 8000;
const SOON_MS = 400;
const CAREER = /^career\.\d$/;                    // 칸의 본문 (백업 '.bak' · 불러오기 전 '.old' 이 아닌 것)
export const BIG_BYTES = 200 * 1024;

const fault = (code) => Object.assign(new Error('store: ' + code), { code });
const later = () => { const d = {}; d.promise = new Promise((r) => { d.resolve = r; }); return d; };
const warn = (msg) => console.warn('[hk:core] store: ' + msg);

// ── 뒷단 ──────────────────────────────────────────────────────────────────────
// get(id) → null 없음 | { value } | { raw } 읽을 수 없는 글.  set(id, value).  drop(id, rev)

function probe() {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    ls.setItem(SAVE_PREFIX + '__probe', '1');
    ls.removeItem(SAVE_PREFIX + '__probe');
    return ls;
  } catch { return null; }
}

function localBack(ls) {
  if (!ls) return null;
  const key = (id) => SAVE_PREFIX + 'doc.' + id;
  return {
    kind: 'local', shared: true,
    async get(id) {
      const text = ls.getItem(key(id));
      if (text == null) return null;
      try { return { value: JSON.parse(text) }; } catch { return { raw: text }; }
    },
    async set(id, value) {
      const text = JSON.stringify(value);
      try { ls.setItem(key(id), text); } catch { throw fault('space'); }   // 실패하면 옛 값이 그대로 남는다
    },
    async drop(id) { ls.removeItem(key(id)); },
    /** 계정 저장에 마지막으로 맞춘 표. 이 기기의 문서가 '그 뒤로 이어 쓴 것' 인지 '갈라진 것' 인지 가른다 */
    mark(id, token) { try { if (token) ls.setItem(SAVE_PREFIX + 'up.' + id, token); else ls.removeItem(SAVE_PREFIX + 'up.' + id); } catch { /* 표가 없으면 묻는다 */ } },
    marked(id) { try { return ls.getItem(SAVE_PREFIX + 'up.' + id); } catch { return null; } },
  };
}

function memoryBack() {
  const m = new Map();
  return {
    kind: 'memory', shared: false,
    async get(id) { return m.has(id) ? { value: JSON.parse(m.get(id)) } : null; },
    async set(id, value) { m.set(id, JSON.stringify(value)); },
    async drop(id) { m.delete(id); },
  };
}

const NOT_FOUND = /^(404|not[-_ ]?found)$/i;

/** 호스트가 돌려준 것에서 우리 값을 꺼낸다. 겉에 스냅숏(exists · data() · value)을 씌워 줘도 받는다. 모르는 모양은 '깨짐'이지 '없음'이 아니다 */
function unwrapHost(x) {
  for (let i = 0; i < 4; i++) {
    if (x == null) return null;
    if (!isObj(x)) return { raw: String(x) };
    if (x.v === 1 && ('json' in x || 'gone' in x || 'doc' in x)) return { value: x };
    if (typeof x.fmt === 'string') return { value: x };
    const exists = typeof x.exists === 'function' ? x.exists() : x.exists;
    if (exists === false) return null;
    if (typeof x.data === 'function') x = x.data();
    else if ('data' in x) x = x.data;
    else if ('value' in x) x = x.value;
    else break;
  }
  let raw = '';
  try { raw = JSON.stringify(x); } catch { raw = String(x); }
  return { raw };
}

/**
 * 13.3: claude.use('db') 가 null 이 아닐 때. 경로 data/users/<id>/<문서 id> (이 게임만의 저장소라 이름을 더 두지 않는다. 칸 수가 짝수여야 문서다).
 * 계약(0.2.111): db.doc(경로).get() → { exists, data(), metadata: { fromCache } } · .set(객체). 아직 확인되지 않은 답(fromCache)의 '없음' 은 없음이 아니다
 */
async function dbBack(claude, timed, wait) {
  if (!claude || typeof claude.use !== 'function') return null;
  try {
    const db = await timed(() => claude.use('db'));
    if (!db) return null;
    const user = await timed(() => claude.use('user'));
    const uid = user ? await timed(() => user.id()) : null;
    if (uid == null || uid === '') return null;
    const who = String(uid);
    if (!/^[\w.~:@+-]+$/.test(who)) return null;         // 경로에 쓸 수 있는 글자
    const ref = (id) => db.doc(`data/users/${who}/${id}`);
    /** 잠깐 닿지 않은 것은 한 번 더 */
    const twice = async (fn) => { try { return await fn(); } catch (e) { if (!e || e.code !== 'unavailable') throw e; await wait(500); return fn(); } };
    ref('profile');                                     // 경로가 맞지 않으면 여기서 던진다 → 이 기기의 저장으로
    return {
      kind: 'db', shared: true,
      async get(id) {
        let x;
        for (let i = 0; ; i++) {
          try { x = await twice(() => ref(id).get()); } catch (e) {
            if (e && (NOT_FOUND.test(String(e.code)) || NOT_FOUND.test(String(e.status)))) return null;
            throw e;
          }
          const cached = !!(x && x.metadata && x.metadata.fromCache);
          if (!cached) break;
          if (i >= 4) { if (x.exists) break; throw fault('read'); }
          await wait(300 * (i + 1));
        }
        return unwrapHost(x);
      },
      // 문서를 JSON 글 한 칸에 담는다: 호스트가 겹친 배열을 막거나 열쇠 순서를 바꿔도 내용이 그대로다
      async set(id, value) { const { doc, ...more } = value, body = doc ? { ...more, rev: doc.rev, updatedAt: doc.updatedAt, json: JSON.stringify(doc) } : value; await twice(() => ref(id).set(body)); },
      async drop(id, rev) { await twice(() => ref(id).set({ v: 1, gone: true, rev })); },   // 지우지 않고 빈 표지를 남긴다: 다른 기기의 거울이 되살리지 않게
    };
  } catch (e) {
    warn('host db unavailable (' + (e && e.message ? e.message : e) + ')');
    return null;
  }
}

function hostClaude() { return typeof window !== 'undefined' && window.claude ? window.claude : null; }

// ── 읽은 값 → { kind: 'none'|'gone'|'doc'|'broken', doc, rev, token, raw } ───────
// token 은 "저장된 것이 내가 아는 그것인가"를 재는 글자다. rev 만 재면 두 기기가 같은 rev 를 다르게 쓴 것을 놓친다

const NONE = Object.freeze({ kind: 'none', doc: null, rev: 0, token: 'none' });
const docGot = (doc) => ({ kind: 'doc', doc, rev: doc.rev, token: doc.rev + ':' + doc.sum });

function interpret(id, got) {
  if (!got) return NONE;
  const broken = (raw, rev = 0) => ({ kind: 'broken', doc: null, rev, raw, token: 'broken:' + hashSeed(raw) });
  if (got.raw != null) return broken(got.raw);
  let v = got.value;
  if (isObj(v) && v.gone === true) return { kind: 'gone', doc: null, rev: v.rev | 0, token: 'gone:' + (v.rev | 0) };
  if (isObj(v) && typeof v.json === 'string') { try { v = JSON.parse(v.json); } catch { return broken(got.value.json, got.value.rev | 0); } } else if (isObj(v) && isObj(v.doc)) v = v.doc;
  if (faultOf(id, v)) return broken(JSON.stringify(v) || '', isObj(v) && Number.isInteger(v.rev) ? v.rev : 0);
  return docGot(v);
}

// ── 저장소 ────────────────────────────────────────────────────────────────────

/** opts (시험용): { claude, storage, now, setTimer, clearTimer, readMs, schema } */
export async function openStore(opts = {}) {
  const now = opts.now || (() => Date.now());
  const setTimer = opts.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer || ((t) => clearTimeout(t));
  const readMs = opts.readMs || READ_MS;
  const schema = opts.schema || SCHEMA;
  const timed = (fn) => new Promise((ok, no) => {
    const t = setTimer(() => no(fault('timeout')), readMs);
    Promise.resolve().then(fn).then((v) => { clearTimer(t); ok(v); }, (e) => { clearTimer(t); no(e); });
  });

  const local = localBack(opts.storage === undefined ? probe() : opts.storage);
  const db = await dbBack(opts.claude === undefined ? hostClaude() : opts.claude, timed, (ms) => new Promise((r) => { setTimer(r, ms); }));
  const main = db || local || memoryBack();
  const mirror = db ? local : null;            // db 일 때만: 같은 문서를 이 기기에도 쓴다

  const recs = new Map();
  const listeners = new Set();
  let held = false;

  const recOf = (id) => {
    let r = recs.get(id);
    if (!r) {
      r = { id, state: 'unread', why: null, doc: null, rev: 0, base: 'none', attempt: null, readOnly: false, local: false,
        reading: null, busy: null, queued: null, sending: null, soon: null, timer: null, theirs: null, mine: null, spare: null };
      recs.set(id, r);
    }
    return r;
  };
  const backOf = (r) => (r.local ? local : main);
  const emit = (status, info) => { if (info && info.docId === 'perf') return; for (const fn of [...listeners]) { try { fn(status, info); } catch (e) { warn('status listener: ' + e.message); } } };
  const fetchDoc = async (back, id) => interpret(id, await timed(() => back.get(id)));
  const peek = async (back, id) => { try { return back ? await fetchDoc(back, id) : NONE; } catch { return NONE; } };
  const codeOf = (e, def) => (e && (e.code === 'timeout' || e.code === 'space') ? e.code : def);
  /** token = 계정 저장과 맞춘 표. 없으면(쓰기 실패 · 충돌) 앞의 표를 그대로 둔다 */
  const toMirror = async (r, doc, token) => {
    if (!mirror || r.local) return;
    try { await (doc ? mirror.set(r.id, { v: 1, doc }) : mirror.drop(r.id)); if (token || !doc) mirror.mark(r.id, token); } catch { /* 거울은 덤이다 */ }
  };

  // ── 읽기 ──

  function block(r, why, extra) {
    r.state = 'blocked'; r.why = why;
    emit(why === 'conflict' || why === 'choose' ? 'conflict' : 'blocked', { docId: r.id, err: why, ...(r.reading ? { read: true } : null), ...extra });      // read: 읽다가 막혔다. 저장이 실패한 것이 아니다
    return { ok: false, doc: null, rev: r.rev, err: why, ...extra };
  }

  /** 읽은 문서를 받아들인다: 버전을 올리고 쓸 수 있는 상태로 */
  function accept(r, got, extra) {
    const m = got.doc ? migrateDoc(kindOf(r.id), got.doc, schema) : { doc: null, from: 0, err: null };
    r.rev = Math.max(got.rev, (extra && extra.floor) || 0);
    r.base = (extra && extra.base) || got.token;
    r.attempt = null; r.theirs = null; r.mine = null; r.spare = null;
    if (m.err === 'migrate') { r.spare = got.doc; return block(r, 'migrate'); }
    r.state = 'ready'; r.why = null; r.doc = m.doc; r.readOnly = m.err === 'newer';
    const out = { ok: true, doc: m.doc ? plain(m.doc) : null, rev: r.rev, err: m.err };
    if (m.doc && m.from !== m.doc.v) out.from = m.from;
    if (extra && extra.recovered) out.recovered = extra.recovered;
    if (extra && extra.fresh) out.fresh = true;
    if (CAREER.test(r.id)) syncSlot(r.id, r.doc);
    arm(r);
    return out;
  }

  /** 13.4 의 6: 깨진 문서를 거울 → .bak 순서로 살린다 */
  async function recover(r, bad, mir, fits = () => true) {
    for (const back of new Set([backOf(r), mirror].filter(Boolean))) { try { await back.set(r.id + '.broken', { v: 1, raw: bad.raw }); } catch { /* 남기지 못해도 살리기는 한다 */ } }
    const tries = [['mirror', async () => mir]];
    if (CAREER.test(r.id)) tries.push(['bak', () => peek(backOf(r), r.id + '.bak')], ['bak', () => peek(r.local ? null : mirror, r.id + '.bak')]);
    for (const [name, get] of tries) {
      const got = await get();
      if (got.kind === 'doc' && fits(got.doc)) { warn(`${r.id} was damaged, recovered from ${name}`); return accept(r, got, { recovered: name, base: bad.token, floor: Math.max(bad.rev, got.rev) }); }
    }
    r.base = bad.token; r.rev = bad.rev;
    return block(r, 'broken');
  }

  /**
   * 확인 값은 맞는데 규칙이 열지 못하는 문서 (ui/career.js 의 load 가 migrate 로 안다): 깨진 문서와 같은 길로 살린다. 상한 것은 '.broken' 에 남는다.
   * fits(doc) = 그 사본은 열 수 있는가. 살릴 사본이 없으면 'broken' 으로 막힌 칸이 되고, 상한 문서는 exportText 로 꺼낼 수 있다
   */
  async function salvage(id, fits) {
    const r = recOf(id), doc = r.doc;
    if (r.state !== 'ready' || !doc || r.readOnly || r.busy) return { ok: false, doc: null, rev: r.rev, err: r.why || 'broken' };
    r.reading = (async () => recover(r, { raw: JSON.stringify(doc), token: r.base, rev: r.rev }, r.local ? NONE : await peek(mirror, id), fits))().finally(() => { r.reading = null; });      // 읽기의 이어짐이다: 막혀도 '저장하지 못했습니다' 가 뜨지 않는다
    return r.reading;
  }

  async function readNow(r) {
    r.state = 'reading'; r.why = null;
    let got;
    try { got = await fetchDoc(backOf(r), r.id); } catch (e) {
      const m = r.local ? NONE : await peek(mirror, r.id);
      r.spare = m.doc;
      return block(r, codeOf(e, 'read'), { mirror: briefOf(m.doc) });
    }
    const mir = r.local ? NONE : await peek(mirror, r.id);
    if (got.kind === 'broken') return recover(r, got, mir);
    if (mir.kind === 'doc' && (mir.rev > got.rev || (mir.rev === got.rev && mir.token !== got.token))) {
      // 계정에는 아직 없거나, 마지막으로 맞춘 뒤 이 기기에서만 이어 쓴 것: 갈라지지 않았으니 묻지 않고 올린다
      if (got.kind === 'none' || (got.kind === 'doc' && mir.rev > got.rev && mirror.marked(r.id) === got.token)) return adopt(r, got, mir);
      if (r.id === 'profile' && got.kind === 'doc') { await toMirror(r, got.doc, got.token); return accept(r, got, { floor: mir.rev }); }      // 설정은 묻지 않는다: 이 기기에서 바꾼 값은 store_wire 의 sync 가 마저 보낸다
      r.theirs = got; r.mine = mir.doc; r.spare = mir.doc; r.rev = got.rev;
      return block(r, 'choose', { mine: briefOf(mir.doc), theirs: briefOf(got.doc) });
    }
    const fresh = !!db && got.kind === 'doc' && got.rev > mir.rev;
    if (!r.local && got.kind === 'doc' && got.token !== (mir.doc ? mir.token : '')) await toMirror(r, got.doc, got.token);       // 다음에 계정에 닿지 못해도 여기서 이어 한다
    else if (mirror && !r.local && got.kind === 'doc') mirror.mark(r.id, got.token);
    return accept(r, got, { fresh });
  }

  /** 이 기기의 문서를 정본으로 삼고 계정에 올린다. 올리는 것은 기다리지 않는다(실패해도 이 기기에 남아 있고, 다음 쓰기나 다음에 열 때 다시 올린다) */
  function adopt(r, got, mir) {
    const out = accept(r, mir, { base: got.token, floor: got.rev });
    if (out.ok && out.doc && !r.readOnly) { out.lifted = true; write(r.id, out.doc, { slots: true, kickoff: true }); }
    return out;
  }

  function read(id) {
    if (!isDocId(id)) return Promise.resolve({ ok: false, doc: null, rev: 0, err: 'id' });
    const r = recOf(id);
    if (!r.reading) r.reading = (async () => { while (r.busy) await r.busy; return readNow(r); })().finally(() => { r.reading = null; });
    return r.reading;
  }

  // ── 쓰기 ──

  const refuse = (r, o) => (r.state === 'unread' || r.state === 'reading' ? 'unread' : r.state === 'blocked' ? r.why || 'blocked' : r.readOnly ? 'newer' : held && !(o && o.kickoff) ? 'match' : null);

  async function writeNow(r, job) {
    const { snap } = job;
    const back = backOf(r);
    const no = (err, extra) => { emit('blocked', { docId: r.id, err, ...extra }); return { ok: false, rev: r.rev, err, ...extra }; };
    emit('saving', { docId: r.id });
    if (back.shared) {
      let cur;
      try { cur = await fetchDoc(back, r.id); } catch (e) { return no(codeOf(e, 'write')); }
      if (cur.token === r.attempt) { r.rev = cur.rev; r.base = cur.token; }       // 지난번에 답을 못 받은 쓰기가 실은 들어갔다
      else if (cur.token !== r.base && job.opts && job.opts.swap) return no('conflict');
      else if (cur.token !== r.base && !rebase(r, job, cur)) {
        const last = r.queued ? r.queued.snap : snap;
        r.theirs = cur; r.mine = last; r.spare = last;
        const mine = seal(r.id, last, schema[kindOf(r.id)].v, Math.max(cur.rev, r.rev) + 1, Math.floor(now() / 1000));
        await toMirror(r, mine);                                                 // 고르기 전에 창을 닫아도 이쪽 진행이 남는다
        const out = block(r, 'conflict', { mine: briefOf(mine), theirs: briefOf(cur.doc) });
        return { ok: false, rev: r.rev, err: out.err, mine: out.mine, theirs: out.theirs };
      }
    }
    const doc = seal(r.id, job.snap, schema[kindOf(r.id)].v, r.rev + 1, Math.floor(now() / 1000));
    r.attempt = doc.rev + ':' + doc.sum;
    try { await timed(() => back.set(r.id, { v: 1, doc })); } catch (e) {
      if (!(job.opts && job.opts.swap)) await toMirror(r, doc);                 // 바꾸기는 여기에도 남기지 않는다: 바꾸지 않았다고 말한 칸이 다음에 열 때 바뀌어 있으면 안 된다
      return no(codeOf(e, 'write'), { mirrored: !!mirror && !r.local });
    }
    r.rev = doc.rev; r.base = r.attempt; r.attempt = null; r.doc = doc;
    await toMirror(r, doc, r.base);
    const bytes = JSON.stringify(doc).length;
    if (bytes > BIG_BYTES) warn(`${r.id} is ${Math.round(bytes / 1024)} KB`);
    emit('saved', { docId: r.id, rev: r.rev, bytes });
    return { ok: true, rev: r.rev, err: null };
  }

  /**
   * profile 은 설정 · 기록 · 칸 요약이 모인 문서라 기기마다 다른 칸을 고친다. 함수로 고친 것(update)은 묻지 않고
   * 다른 곳에서 쓴 새 문서 위에 다시 얹는다. 커리어처럼 한 흐름인 문서는 언제나 사람에게 묻는다.
   */
  function rebase(r, job, cur) {
    if (r.id !== 'profile' || !job.fn || cur.kind === 'broken') return false;
    const m = cur.doc ? migrateDoc('profile', cur.doc, schema) : { doc: null, err: null };
    if (m.err) return false;
    r.doc = m.doc; r.base = cur.token; r.rev = Math.max(r.rev, cur.rev); r.attempt = null;
    job.snap = shape(r, job.fn(m.doc ? plain(m.doc) : null), job.opts, m.doc);
    return true;
  }

  /** 쓸 내용: JSON 으로 한 번 오간 사본. profile 의 칸 요약은 이 파일만 고친다 */
  function shape(r, doc, o, cur) {
    const snap = plain(doc);
    if (!isObj(snap)) throw fault('json');
    if (r.id === 'profile' && !(o && o.slots)) snap.slots = plain((cur && cur.slots) || EMPTY_SLOTS);
    snap.v = schema[kindOf(r.id)].v;
    return snap;
  }

  /** 한 문서에 한 번에 하나. 쓰는 동안 온 것은 마지막 하나만 이어서 쓴다. job = { snap, fn, opts } */
  function run(r, job) {
    const done = later();
    r.busy = done.promise; r.sending = job;
    writeNow(r, job).then((res) => {
      const q = r.queued;
      r.queued = null; r.busy = null; r.sending = null;
      if (res.ok && CAREER.test(r.id)) syncSlot(r.id, r.doc);
      if (q) {
        const err = refuse(r, q.opts);
        if (!err) {
          if (q.fn && !res.ok && job.fn) { const f = q.fn; q.fn = (d) => f(job.fn(d)); }       // 앞의 쓰기가 실패했으면 그 몫까지
          if (q.fn && res.ok) q.snap = shape(r, q.fn(plain(r.doc)), q.opts, r.doc);
          run(r, q).then(q.resolve);
        } else { if (r.mine) { r.mine = q.snap; r.spare = q.snap; } q.resolve({ ok: false, rev: r.rev, err }); }
      }
      done.resolve(res);
    });
    return done.promise;
  }

  function submit(id, make, fn, o) {
    if (!isDocId(id)) return Promise.resolve({ ok: false, rev: 0, err: 'id' });
    const r = recOf(id);
    const err = refuse(r, o);
    if (err) return Promise.resolve({ ok: false, rev: r.rev, err });
    const cur = latest(r);
    let snap;
    try { snap = shape(r, make(cur), o, cur); } catch { return Promise.resolve({ ok: false, rev: r.rev, err: 'json' }); }
    if (!r.busy) return run(r, { snap, fn, opts: o });
    const q = r.queued;
    if (!q) r.queued = { ...later(), snap, fn, opts: o };
    else { const f = q.fn; q.snap = snap; q.opts = o; q.fn = f && fn ? (d) => fn(f(d)) : null; }
    return r.queued.promise;
  }

  /** 지금까지 쓰라고 한 것 가운데 가장 새 내용 */
  const latest = (r) => (r.queued ? r.queued.snap : r.sending ? r.sending.snap : r.doc);

  function write(id, doc, o) { return submit(id, () => doc, null, o); }

  function update(id, fn, o) { return submit(id, (cur) => fn(cur ? plain(cur) : null), fn, o); }

  function writeSoon(id, fn, ms = SOON_MS) {
    const r = recOf(id);
    const prev = r.soon;
    r.soon = prev ? (d) => fn(prev(d)) : fn;
    if (r.timer != null) clearTimer(r.timer);
    r.timer = held ? null : setTimer(() => fire(r), ms);
  }

  /** 읽는 동안 모아 둔 것이 있으면 다시 시계를 건다 */
  function arm(r) { if (r.soon && r.timer == null && !held) r.timer = setTimer(() => fire(r), SOON_MS); }

  function fire(r) {
    if (r.timer != null) clearTimer(r.timer);
    r.timer = null;
    if (!r.soon || held) return null;
    const fn = r.soon;
    if (refuse(r)) return null;                // 아직 못 읽은 문서: 읽고 나면 arm 이 다시 건다
    r.soon = null;
    return update(r.id, fn);
  }

  async function writeSeason(id, doc) {
    const r = recOf(id);
    const err = isDocId(id) && !id.endsWith('.bak') ? refuse(r) : 'id';
    if (err) return { ok: false, rev: r.rev, err, bak: false };
    let bak = true;
    const copy = seal(id, plain(doc), schema[kindOf(id)].v, r.rev + 1, Math.floor(now() / 1000));
    try { await timed(() => backOf(r).set(id + '.bak', { v: 1, doc: copy })); } catch { bak = false; }
    if (mirror && !r.local) { try { await mirror.set(id + '.bak', { v: 1, doc: copy }); } catch { /* 덤 */ } }
    return { ...(await write(id, doc)), bak };
  }

  // ── 칸의 선수를 바꾸기 (불러오기 · 되돌리기) ──
  // 'career.N.old' = { doc: 바꾸기 전의 선수, before: 그때 되돌릴 수 있던 선수(글), to: 들어올 선수의 seed }. 본문보다 먼저 쓴다.
  // 본문을 쓰다 막히면 바꾸기는 없던 일이고, 되돌릴 선수는 before 그대로다. 그래서 어느 걸음에서 끊겨도 사라지는 선수가 없다

  const spots = (r) => [backOf(r), r.local ? null : mirror].filter(Boolean);
  /** 문서 → 지금 판의 겉봉까지 갖춘 문서 | null */
  const fresh = (doc) => { const m = doc ? migrateDoc('career', doc, schema) : null; return m && m.doc && !m.err ? seal('career.1', m.doc, schema.career.v, doc.rev, doc.updatedAt) : null; };

  /** '.old' 에 있는 것 → 되돌릴 선수 | null. cur = 지금 칸의 선수: 바꾸기가 끝나지 못한 채면 before 가 답이다 */
  function undoOf(id, got, cur) {
    const doc = fresh(interpret(id, got).doc);
    if (!doc) return null;
    const stayed = cur && (sumOf(cur) === doc.sum || (got.value.to !== doc.seed && cur.seed === doc.seed));      // 그대로거나, 그 선수로 더 뛰었다
    if (!stayed) return doc;
    try { return fresh(interpret(id, { value: JSON.parse(got.value.before) }).doc); } catch { return null; }
  }

  /** 되돌릴 선수와 '.old' 의 글 그대로. strict = 정본을 읽지 못하면 던진다 */
  async function undoFrom(r, strict = false) {
    const was = new Map(), cur = latest(r);
    let doc = null;
    for (const b of spots(r)) {
      try { const got = await timed(() => b.get(r.id + '.old')); was.set(b, got); doc = doc || undoOf(r.id, got, cur); } catch (e) { if (strict && b === backOf(r)) throw e; }
    }
    return { doc, was };
  }

  /** 백업(.bak)을 새 선수의 것으로 */
  async function newBak(r) { for (const b of spots(r)) { try { await timed(() => b.set(r.id + '.bak', { v: 1, doc: r.doc })); } catch { /* 다음 백업 때 다시 */ } } }

  /**
   * 칸의 선수를 다른 문서로 바꾼다 (불러오기) → { ok, rev, err, kept, same }. ok 가 아니면 그 칸은 있던 그대로다. same = 이미 똑같은 것이 있어 쓰지 않았다.
   * 있던 선수는 '.old' 에 먼저 남기고, 남기지 못하면 바꾸지 않는다. 그 사이 다른 창이 쓴 칸이면 아무것도 건드리지 않고 다시 읽어 둔다('conflict').
   * 열리지 않는 칸(broken · migrate)에도 넣을 수 있다: 깨진 원본은 '.broken' 에 남아 있다
   */
  async function replace(id, doc) {
    if (!CAREER.test(id)) return { ok: false, rev: 0, err: 'id', kept: false };
    const r = recOf(id);
    if (r.state === 'unread') await read(id);
    const shut = r.state === 'blocked' && (r.why === 'broken' || r.why === 'migrate');
    if (shut) { r.state = 'ready'; r.why = null; r.doc = null; }
    const out = await swapIn(r, doc);
    if (!out.ok && (shut || out.err === 'conflict')) await read(id);
    return out;
  }

  async function swapIn(r, doc) {
    const { id } = r, v = schema.career.v, back = backOf(r);
    const no = (err) => ({ ok: false, rev: r.rev, err, kept: false });
    while (r.busy) await r.busy;
    const err = refuse(r);
    if (err) return no(err);
    let next, undo;
    try { next = seal(id, shape(r, doc), v, 0, 0); } catch { return no('json'); }
    try {
      const cur = back.shared ? await fetchDoc(back, id) : null;
      if (cur && cur.doc && cur.token === r.attempt) { r.doc = cur.doc; r.rev = cur.rev; r.base = cur.token; r.attempt = null; syncSlot(id, r.doc); }      // 지난번에 답을 못 받은 쓰기가 실은 들어갔다
      else if (cur && cur.token !== r.base) return no('conflict');
      undo = await undoFrom(r, true);
    } catch (e) { return no(codeOf(e, 'write')); }
    const was = r.doc;
    if (was && sumOf(was) === next.sum) { await newBak(r); return { ok: true, rev: r.rev, err: null, kept: false, same: true }; }
    if (was) {
      const old = { v: 1, doc: seal(id, plain(was), v, r.rev, was.updatedAt), to: next.seed || 0, ...(undo.doc ? { before: JSON.stringify(undo.doc) } : null) };
      try { await timed(() => back.set(id + '.old', old)); } catch (e) { return no(codeOf(e, 'write')); }
      if (mirror && !r.local) { try { await mirror.set(id + '.old', old); } catch { /* 덤 */ } }
    }
    const w = await write(id, next, { swap: true });
    if (!w.ok) {
      if (was && w.err === 'space') for (const [b, got] of undo.was) { try { await (got && got.value ? b.set(id + '.old', got.value) : b.drop(id + '.old', 0)); } catch { /* 남아 있어도 undoOf 가 가려 본다 */ } }      // 쓰이지 않은 것이 분명하다: 있던 대로
      return { ...w, kept: false };
    }
    r.spare = null;
    await newBak(r);
    return { ...w, kept: !!was };
  }

  /** 불러오기 전의 선수 → 문서 | null. 지금 판으로 올리지 못하는 것이면 null */
  async function oldOf(id) {
    if (!CAREER.test(id)) return null;
    const { doc } = await undoFrom(recOf(id));
    return doc ? plain(doc) : null;
  }

  // ── 칸 요약 (13.2): 커리어 문서가 늘 이긴다 ──

  function syncSlot(id, doc) {
    const p = recOf('profile');
    if (refuse(p, { kickoff: true })) return;
    const n = id.slice(-1);
    const sum = doc ? slotSummary(doc) : null;
    const cur = latest(p);
    if (canonical(((cur && cur.slots) || EMPTY_SLOTS)[n]) === canonical(sum)) return;
    update('profile', (d) => ({ ...(d || {}), slots: { ...EMPTY_SLOTS, ...(d && d.slots), [n]: sum } }), { slots: true, kickoff: true });
  }

  /**
   * 세 칸을 본다. 요약이 사라졌다고 선수가 사라진 것으로 보이면 안 되므로, 요약이 없는 칸은 언제나 커리어 문서를 읽어 확인한다.
   * quick(칸 고르기 화면, 13.2)은 요약이 온전한 칸의 문서를 읽지 않는다. 요약이 문서보다 뒤처졌으면 칸을 여는 때 문서가 이긴다. quick 이 아니면 셋을 모두 읽는다.
   * 읽힌 문서의 요약은 accept 가 profile 에 다시 적는다. sum 이 null 인데 err 가 있으면 '열 수 없는 저장이 있다' 는 뜻이지 빈 칸이 아니다
   */
  async function survey({ quick = false } = {}) {
    const all = await Promise.all([1, 2, 3].map(async (n) => {
      const known = () => { const d = latest(recOf('profile')); return (d && d.slots && d.slots[n]) || null; };
      if (quick && goodSummary(known())) return { sum: plain(known()), doc: null, err: null };
      const r = await read('career.' + n);
      const sum = r.doc ? slotSummary(r.doc) : r.err ? r.mine || r.theirs || r.mirror || known() : null;
      return { sum: sum ? plain(sum) : null, doc: r.doc || null, err: r.err || null };
    }));
    return { 1: all[0], 2: all[1], 3: all[2] };
  }

  /** 이 기기에만 있는 문서를 모두 읽어 계정에 올린다 (저장소를 연 뒤 한 번). 묻지 않고 되는 것만 */
  async function lift() {
    if (!mirror) return [];
    const up = [];
    for (const id of DOC_IDS) {
      if (id.includes('.bak') || mirror.marked(id) || recOf(id).state !== 'unread') continue;
      if ((await peek(mirror, id)).kind !== 'doc') continue;
      const r = await read(id);
      if (r.lifted) up.push(id);
    }
    return up;
  }

  // ── 고르기 · 지우기 ──

  async function resolve(id, choice) {
    const r = recOf(id);
    if (r.state !== 'blocked' || (r.why !== 'conflict' && r.why !== 'choose')) return { ok: false, doc: null, rev: r.rev, err: r.why || 'blocked' };
    const { theirs, mine } = r;
    if (choice === 'mine') {
      r.state = 'ready'; r.why = null; r.readOnly = false; r.base = theirs.token; r.attempt = null; r.theirs = null; r.mine = null;
      r.rev = Math.max(theirs.rev, r.rev, Number.isInteger(mine.rev) ? mine.rev : 0);
      const m = migrateDoc(kindOf(id), { ...mine, v: Number.isInteger(mine.v) ? mine.v : schema[kindOf(id)].v }, schema);
      if (m.err) return block(r, m.err);
      const w = await write(id, m.doc, { slots: true });
      return { ...w, doc: w.ok ? plain(r.doc) : null };
    }
    if (theirs.kind === 'broken') return recover(r, theirs, NONE);
    await toMirror(r, theirs.doc, theirs.token);
    return accept(r, theirs);
  }

  async function keepLocal(id) {
    if (!isDocId(id) || !local) return { ok: false, doc: null, rev: 0, err: isDocId(id) ? 'nolocal' : 'id' };
    recOf(id).local = true;
    return read(id);
  }

  async function remove(id) {
    if (!isDocId(id)) return { ok: false, rev: 0, err: 'id' };
    const r = recOf(id);
    while (r.busy) await r.busy;
    const err = r.why === 'broken' || r.why === 'migrate' ? null : refuse(r);
    if (err) return { ok: false, rev: r.rev, err };
    const back = backOf(r);
    try {
      const cur = back.shared ? await fetchDoc(back, id) : null;
      if (cur && cur.token !== r.base && cur.token !== r.attempt) return { ok: false, rev: r.rev, err: 'conflict' };
      if (CAREER.test(id)) {           // 백업과 불러오기 전의 선수도 지운다: 남기면 다음 선수의 문서가 깨졌을 때 옛 선수가 되살아난다
        for (const b of new Set([back, mirror].filter(Boolean))) for (const x of ['.bak', '.old']) await timed(() => b.drop(id + x, 0));
      }
      await timed(() => back.drop(id, r.rev + 1));
    } catch (e) { return { ok: false, rev: r.rev, err: codeOf(e, 'write') }; }
    await toMirror(r, null);
    accept(r, back.kind === 'db' ? { kind: 'gone', doc: null, rev: r.rev + 1, token: 'gone:' + (r.rev + 1) } : NONE);
    return { ok: true, rev: r.rev, err: null };
  }

  async function list() {
    const out = [];
    for (const id of DOC_IDS) {
      let got;
      try { got = await fetchDoc(backOf(recOf(id)), id); } catch (e) { out.push({ docId: id, rev: 0, updatedAt: 0, err: codeOf(e, 'read') }); continue; }
      if (got.kind === 'doc') out.push({ docId: id, rev: got.rev, updatedAt: got.doc.updatedAt });
      else if (got.kind === 'broken') out.push({ docId: id, rev: got.rev, updatedAt: 0, err: 'broken' });
    }
    return out;
  }

  // ── 코드 ──

  /** 읽어 둔 문서의 글자 코드. 막힌 문서는 이 기기에 남은 것(거울 · 쓰려던 것)으로 만든다. 없으면 '' */
  function exportText(id) {
    const r = recOf(id);
    let doc = r.state === 'blocked' ? r.spare || r.doc : r.doc;
    if (!doc) return '';
    if (faultOf(id, doc)) doc = seal(id, doc, schema[kindOf(id)].v, r.rev, Math.floor(now() / 1000));
    return encodeText(id, doc);
  }

  /** 코드를 푼다. 쓰지는 않는다: 받을 칸을 읽고 고르게 한 뒤 write 로 넣는다 */
  async function importText(text) {
    const got = decodeText(text);
    if (!got.ok) return got;
    const m = migrateDoc(kindOf(got.docId), got.doc, schema);
    return m.err ? { ok: false, docId: got.docId, doc: null, err: m.err } : { ...got, doc: m.doc };
  }

  // ── 지금 저장에서 옮기기 (13.7): 한 번만 ──

  async function migrateFrom(save) {
    const p = await read('profile');
    if (!p.ok) return { ok: false, err: p.err, moved: [] };
    if (p.err === 'newer' || (p.doc && p.doc.migratedFrom)) return { ok: true, err: null, moved: [], fresh: !!p.fresh };
    const old = profileFromSave(save);
    const body = { ...old };
    for (const k of Object.keys(p.doc || {})) if (p.doc[k] != null) body[k] = p.doc[k];
    const moved = Object.keys(old).filter((k) => k !== 'slots' && old[k] != null && (k !== 'dream' || old.dream.some(Boolean)));
    const w = await write('profile', { ...body, migratedFrom: 1 });              // 표지는 맨 끝에: 가운데서 끊기면 다음에 다시 한다
    return { ok: w.ok, err: w.err, moved: w.ok ? moved : [] };
  }

  async function idle() {
    for (;;) {
      const busy = [...recs.values()].flatMap((r) => [r.reading, r.busy, r.queued && r.queued.promise]).filter(Boolean);
      if (!busy.length) return;
      await Promise.all(busy);
    }
  }

  return {
    backend: main.kind, mirrored: !!mirror,
    read, write, update, writeSoon, writeSeason, replace, oldOf, resolve, keepLocal, remove, list, survey, salvage, exportText, importText, migrateFrom, lift, idle,
    slots() { const d = latest(recOf('profile')); return plain((d && d.slots) || EMPTY_SLOTS); },
    state(id) { const r = recOf(id); return { state: r.state, err: r.why, rev: r.rev, readOnly: r.readOnly, local: r.local }; },
    /** 마지막으로 저장된 때(초). id 가 없으면 읽어 둔 문서 가운데 가장 늦은 것. 모르면 0 */
    savedAt(id) { return Math.max(0, ...(id ? [recOf(id)] : [...recs.values()]).map((r) => (r.doc && r.doc.updatedAt) || 0)); },
    /** 경기 중(참)에는 쓰지 않는다. 킥오프의 season.tries 만 write(id, doc, { kickoff: true }) 로 쓴다. 끝나면 모아 둔 것을 쓴다 */
    hold(on) { held = !!on; if (!held) for (const r of recs.values()) if (r.soon) fire(r); },
    /** 모아 둔 것을 지금 쓴다 (창이 가려질 때) */
    flush() { for (const r of recs.values()) fire(r); return idle(); },
    on(type, fn) { if (type !== 'status') return () => {}; listeners.add(fn); return () => listeners.delete(fn); },
  };
}
