// src/core/assets.js — 에셋 목록과 받기 (ARCHITECTURE 11.7 · 13.1절).
// 던지지 않는다. 목록에 없는 파일은 네트워크에 가지 않는다. 같은 경로는 한 번만 받는다(Promise 캐시).

const MANIFEST = 'manifest.json';

function cleanPath(path) {
  return String(path || '').replace(/^\/+/, '').replace(/^assets\//, '');
}

/** createAssets({ base = 'assets/', empty = false, fetchFn }) → Assets */
export function createAssets({ base = 'assets/', empty = false, fetchFn = null } = {}) {
  const root = base.endsWith('/') ? base : base + '/';
  const doFetch = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  let files = null;                 // null = 모름 모드
  let urls = null;                  // 목록의 urls: 경로 → 실제 주소 (glb 를 따로 올리는 정적 호스팅용)
  let mode = empty ? 'empty' : 'unknown';
  let requested = 0;
  let bytes = 0;
  const missing = new Set();
  const progress = { total: 0, done: 0 };
  const cache = new Map();          // kind:path → Promise
  const kept = new Map();           // path → Blob: 다 푼 뒤 페이지의 힙에서 내려놓은 바이트 (stow)

  async function init() {
    if (empty) { files = {}; mode = 'empty'; return mode; }
    if (!doFetch) return mode;
    try {
      const res = await doFetch(root + MANIFEST, { cache: 'no-store' });
      if (!res.ok) return mode;
      const m = await res.json();
      if (m && m.v === 1 && m.files && typeof m.files === 'object') { files = m.files; mode = 'manifest'; }
      if (m && m.urls && typeof m.urls === 'object') urls = m.urls;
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

  function track(kind, path, run) {
    const p = cleanPath(path);
    const key = kind + ':' + p;
    if (cache.has(key)) return cache.get(key);
    let promise;
    if (has(p) === false) {
      missing.add(p);
      promise = Promise.resolve(null);
    } else {
      progress.total += 1;
      requested += 1;
      promise = run(p).then((v) => {
        if (v === null) missing.add(p);
        return v;
      }, () => { missing.add(p); return null; }).finally(() => { progress.done += 1; });
    }
    cache.set(key, promise);
    return promise;
  }

  async function get(p) {
    if (!doFetch) return null;
    const res = await doFetch(url(p));
    if (!res.ok) return null;
    return res;
  }

  function json(path) {
    return track('json', path, async (p) => {
      const res = await get(p);
      if (!res) return null;
      const text = await res.text();
      bytes += text.length;
      return JSON.parse(text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text);
    });
  }

  function buffer(path) {
    const at = cleanPath(path), key = 'buffer:' + at;
    if (kept.has(at) && !cache.has(key)) cache.set(key, kept.get(at).arrayBuffer().catch(() => { kept.delete(at); cache.delete(key); return buffer(at); }));
    return track('buffer', path, async (p) => {
      const res = await get(p);
      if (!res) return null;
      const buf = await res.arrayBuffer();
      bytes += buf.byteLength;
      return buf;
    });
  }

  /**
   * 다 풀어 쓴 바이트를 페이지의 힙에서 내려놓는다. 버리지는 않는다: 브라우저가 맡는 Blob 으로 두었다가 다시 부르면 거기서 꺼낸다 — 같은 파일을 네트워크에서 두 번 받지 않는다.
   * 받는 중이거나 받은 적이 없으면 아무 일도 없다
   */
  async function stow(path) {
    const at = cleanPath(path), key = 'buffer:' + at, p = cache.get(key), raw = p && await p;
    if (!raw || cache.get(key) !== p || typeof Blob === 'undefined') return;
    if (!kept.has(at) && raw.byteLength) kept.set(at, new Blob([raw]));
    cache.delete(key);
  }

  function image(path) {
    return track('image', path, (p) => new Promise((resolve) => {
      if (typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const done = () => resolve(img);
        if (typeof img.decode === 'function') img.decode().then(done, done); else done();
      };
      img.onerror = () => resolve(null);
      img.src = url(p);
    }));
  }

  return {
    init, has, url, json, buffer, stow, image, missing, progress,
    get mode() { return mode; },
    /** 16.3절 Info.assets 의 모양 */
    stats() { return { mode, requested, missing: Array.from(missing), bytes }; },
  };
}
