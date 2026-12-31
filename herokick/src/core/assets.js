// src/core/assets.js — 에셋 목록과 받기 (ARCHITECTURE 11.7 · 13.1절).
//# allFunctionsCalledOnLoad
// 던지지 않는다. 목록에 없는 파일은 네트워크에 가지 않는다. 같은 경로는 한 번만 받는다(Promise 캐시).
// 끊긴 것과 없는 것을 가른다: 없는 파일(4xx)은 다시 묻지 않고, 끊긴 파일은 몇 번 더 받아 본 뒤 그래도 안 되면 null 을 주되 잊는다 — 다음에 부르면 새로 받는다.

import { rest } from './retry.js';

const MANIFEST = 'manifest.json';
const RETRY = [500, 2000];          // 끊긴 뒤 쉬는 시간(ms). 모두 세 번
const QUIET = 15;                   // 이만큼(초) 어느 파일에서도 한 바이트가 오지 않으면 매달린 요청을 끊고 다시 받는다
const DOWN_MS = 8000;               // 한 파일을 포기한 뒤 이만큼은 다른 파일도 한 번씩만: 끊긴 채로 파일마다 기다리는 시간이 쌓이지 않는다
const FORGET_MS = 4000;             // 포기한 파일은 이만큼 지난 뒤부터 다시 받는다: 프레임마다 묻는 곳이 있어도 몰아치지 않는다

function cleanPath(path) {
  return String(path || '').replace(/^\/+/, '').replace(/^assets\//, '');
}

/** createAssets({ base = 'assets/', empty = false, fetchFn }) → Assets */
export function createAssets({ base = 'assets/', empty = false, fetchFn = null } = {}) {
  const root = base.endsWith('/') ? base : base + '/';
  const doFetch = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  let files = null;                 // null = 모름 모드
  let urls = null;                  // 목록의 urls: 경로 → 실제 주소 (glb 를 따로 올리는 정적 호스팅용)
  let ready = null;                 // 한 파일로 묶은 판(tools/onefile.mjs)만: 경로 → 그 파일을 다 푼 때의 Promise. 이것을 기다리면 푸는 일이 화면의 실에서 일어나지 않는다
  let mode = empty ? 'empty' : 'unknown';
  let requested = 0;
  let bytes = 0;
  const missing = new Set();
  const progress = { total: 0, done: 0 };
  const cache = new Map();          // kind:path → Promise
  const kept = new Map();           // path → Blob: 다 푼 뒤 페이지의 힙에서 내려놓은 바이트 (stow)

  const lost = new Map();           // kind:path → 포기한 때
  const live = new Set();           // 받는 중인 요청 { age(초), cut, stop() }
  let quiet = 0;                    // 마지막 바이트 뒤로 흐른 시간(초). 벽시계가 아니라 똑딱임을 센다: 화면이 꺼져 있던 시간은 들지 않는다
  let ticker = 0;
  let downAt = -Infinity;
  let givenUp = 0;                  // 지금까지 포기한 파일 수: 무엇을 만드는 사이에 이것이 늘었으면 그것은 다시 만든다 (gfx/stage.js)

  function enter(job) {
    if (!live.size) quiet = 0;
    live.add(job);
    if (ticker) return;
    ticker = setInterval(() => {
      quiet += 1;
      for (const j of live) j.age += 1;
      if (quiet < QUIET) return;
      quiet = 0;
      for (const j of [...live]) if (j.age >= QUIET) { j.cut = true; j.stop(); }
    }, 1000);
    if (typeof ticker.unref === 'function') ticker.unref();
  }
  function leave(job) {
    live.delete(job);
    quiet = 0;
    if (!live.size) { clearInterval(ticker); ticker = 0; }
  }

  /** run(job) 을 몇 번 해 본다 → 그 값. 끝내 안 되면 던진다. 두 번 매달린 파일은 더 기다리지 않는다 */
  async function tries(run) {
    for (let i = 0, cuts = 0; ; i++) {
      const job = { age: 0, cut: false, stop() {} };
      enter(job);
      try {
        const v = await run(job);
        downAt = -Infinity;
        return v;
      } catch (err) {
        if (job.cut) cuts += 1;
        if (i >= RETRY.length || cuts > 1 || Date.now() - downAt < DOWN_MS) { downAt = Date.now(); throw err; }
      } finally { leave(job); }
      await rest(RETRY[i]);
    }
  }

  /** 받아서 read(res) 로 읽는다 → 값 | null (그런 파일이 없다) */
  const pull = (at, read, opts) => tries(async (job) => {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    if (ctl) job.stop = () => ctl.abort();
    const res = await doFetch(at, ctl ? { ...opts, signal: ctl.signal } : opts);
    quiet = 0;
    if (!res.ok) {
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) return null;
      throw new Error('HTTP ' + res.status);
    }
    return read(res);
  });

  /** 몸통을 조각마다 읽는다: 바이트가 오고 있는지 알아야 느린 것과 매달린 것을 가른다 → ArrayBuffer */
  async function body(res) {
    const rd = res.body && typeof res.body.getReader === 'function' ? res.body.getReader() : null;
    if (!rd) return res.arrayBuffer();
    const parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      quiet = 0;
      parts.push(value);
      n += value.byteLength;
    }
    if (parts.length === 1 && parts[0].byteLength === parts[0].buffer.byteLength) return parts[0].buffer;
    const all = new Uint8Array(n);
    let at = 0;
    for (const x of parts) { all.set(x, at); at += x.byteLength; }
    return all.buffer;
  }

  async function text(res) {
    if (!res.body || typeof res.body.getReader !== 'function') return res.text();
    return new TextDecoder().decode(await body(res));            // BOM 은 여기서 떨어진다
  }

  const parse = (s) => JSON.parse(s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);

  async function init() {
    if (empty) { files = {}; mode = 'empty'; return mode; }
    if (!doFetch) return mode;
    try {
      const m = await pull(root + MANIFEST, async (res) => (typeof res.text === 'function' ? parse(await text(res)) : res.json()), { cache: 'no-store' });
      if (m && m.v === 1 && m.files && typeof m.files === 'object') { files = m.files; mode = 'manifest'; }
      if (m && m.urls && typeof m.urls === 'object') urls = m.urls;
      if (m && typeof m.ready === 'function') ready = m.ready;
    } catch { /* 모름 모드 */ }
    return mode;
  }

  function has(path) {
    if (files === null) return null;
    return Object.prototype.hasOwnProperty.call(files, cleanPath(path));
  }

  function url(path) {
    const p = cleanPath(path);
    return (urls && typeof urls[p] === 'string') ? urls[p] : root + p;
  }

  /** url(path) 과 같은 주소 → Promise. 한 파일 판에서는 그 파일을 다 풀 때까지 기다린다: 화면의 실에서 풀지 않으려면 url 대신 이것을 쓴다 */
  const locate = async (path) => { if (ready) await ready(cleanPath(path)); return url(path); };

  function track(kind, path, run) {
    const p = cleanPath(path);
    const key = kind + ':' + p;
    if (lost.has(key) && Date.now() - lost.get(key) > FORGET_MS) { lost.delete(key); cache.delete(key); }
    if (cache.has(key)) return cache.get(key);
    let promise;
    if (has(p) === false) {
      missing.add(p);
      promise = Promise.resolve(null);
    } else {
      progress.total += 1;
      requested += 1;
      promise = run(p).then((v) => {
        if (v === null) missing.add(p); else missing.delete(p);
        return v;
      }, () => { missing.add(p); lost.set(key, Date.now()); givenUp += 1; return null; }).finally(() => { progress.done += 1; });
    }
    cache.set(key, promise);
    return promise;
  }

  const get = async (p, read) => { if (!doFetch) return null; if (ready) await ready(p); return pull(url(p), read); };

  function json(path) {
    return track('json', path, (p) => get(p, async (res) => {
      const s = await text(res);
      bytes += s.length;
      return parse(s);
    }));
  }

  function buffer(path) {
    const at = cleanPath(path), key = 'buffer:' + at;
    if (kept.has(at) && !cache.has(key)) cache.set(key, kept.get(at).arrayBuffer().catch(() => { kept.delete(at); cache.delete(key); return buffer(at); }));
    return track('buffer', path, (p) => get(p, async (res) => {
      const buf = await body(res);
      bytes += buf.byteLength;
      return buf;
    }));
  }

  /**
   * 다 풀어 쓴 바이트를 페이지의 힙에서 내려놓는다. 버리지는 않는다: 브라우저가 맡는 Blob 으로 두었다가 다시 부르면 거기서 꺼낸다 — 같은 파일을 네트워크에서 두 번 받지 않는다.
   * 받는 중이거나 받은 적이 없으면 아무 일도 없다
   */
  async function stow(path) {
    const at = cleanPath(path), key = 'buffer:' + at, p = cache.get(key), raw = p && await p;
    if (!raw || cache.get(key) !== p || typeof Blob === 'undefined') return;
    if (!ready && !kept.has(at) && raw.byteLength) kept.set(at, new Blob([raw]));     // 한 파일 판은 푼 것을 이미 Blob 으로 갖고 있다: 두 벌 두지 않는다
    cache.delete(key);
  }

  /** <img> 는 까닭을 말해 주지 않는다: 목록에 있는 파일의 실패만 끊긴 것으로 본다 */
  function image(path) {
    if (typeof Image === 'undefined') return track('image', path, async () => null);
    const one = (p) => (job) => new Promise((resolve, reject) => {
      const img = new Image();
      const end = (fn, v) => { img.onload = img.onerror = null; fn(v); };
      job.stop = () => { end(reject, new Error('stalled')); img.src = ''; };
      img.decoding = 'async';
      img.onload = () => end(resolve, img);
      img.onerror = () => (has(p) ? end(reject, new Error('image')) : end(resolve, null));
      img.src = url(p);
    });
    return track('image', path, async (p) => {
      if (ready) await ready(p);
      const img = await tries(one(p));
      if (img && typeof img.decode === 'function') await img.decode().catch(() => {});
      return img;
    });
  }

  return {
    init, has, url, locate, json, buffer, stow, image, missing, progress,
    get mode() { return mode; },
    get givenUp() { return givenUp; },
    /** 16.3절 Info.assets 의 모양 */
    stats() { return { mode, requested, missing: Array.from(missing), bytes }; },
  };
}
