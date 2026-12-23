// The three places of a saved game (TITLE lane). Light on purpose: the title reads it before the game itself is loaded.
//   place 1 is the key the game has always used ('bn.v2.save'), exactly as it was: a save of any earlier build is simply there.
//   'bn.v2.slot' says which place is being played (absent = place 1). readSave / writeSave / clearSave (storyhost.js) work on that one.
//   A place can leave the device as one line of text (exportCode) and come back (importCode): "BN3D1-<d|r><crc32>-<base64url>", d = deflated, r = plain.
import { understands } from './piece.js';   // PIECE 2: a saved game of a newer app is named as such (DATA_FORMAT 15)
export const SAVE_KEYS = ['bn.v2.save', 'bn.v2.save2', 'bn.v2.save3'];
export const SLOT_KEY = 'bn.v2.slot';
export const SAVE_V = 1;
const LS = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

/** is this a saved game this build can read? */
export function validSave(o) { return !!o && typeof o === 'object' && !Array.isArray(o) && o.v === SAVE_V && !!o.story && typeof o.story === 'object' && !Array.isArray(o.story); }
export function activeSlot() { let n = 0; try { n = Number(LS()?.getItem(SLOT_KEY) ?? 0); } catch { n = 0; } return n === 1 || n === 2 ? n : 0; }
export function setActiveSlot(i) { try { LS()?.setItem(SLOT_KEY, String(i === 1 || i === 2 ? i : 0)); return true; } catch { return false; } }
export function readSlot(i) { let o = null; try { o = JSON.parse(LS()?.getItem(SAVE_KEYS[i]) ?? 'null'); } catch { o = null; } return validSave(o) ? o : null; }
export function writeSlot(i, o) { try { const L = LS(); if (!L) return false; L.setItem(SAVE_KEYS[i], JSON.stringify(o)); return true; } catch { return false; } }
export function clearSlot(i) { try { LS()?.removeItem(SAVE_KEYS[i]); } catch { /* private mode */ } }
/** what lies in a place: 'empty' | 'save' | 'other' (something this build cannot read - it is never overwritten without asking) */
export function slotState(i) { let v = null; try { v = LS()?.getItem(SAVE_KEYS[i]) ?? null; } catch { v = null; } return v === null || v === '' || v === 'null' ? 'empty' : readSlot(i) ? 'save' : 'other'; }
/** first place with nothing in it, or -1 */
export function emptySlot() { for (let i = 0; i < SAVE_KEYS.length; i++) if (slotState(i) === 'empty') return i; return -1; }
/** the place 「이어 하기」 goes on with: the one last played, else the newest save; -1 = nothing saved */
export function lastSlot() {
  const a = activeSlot(); if (readSlot(a)) return a;
  let best = -1, t = -1; for (let i = 0; i < SAVE_KEYS.length; i++) { const s = readSlot(i); if (s && (Number(s.t) || 0) > t) { t = Number(s.t) || 0; best = i; } } return best;
}

// ───────── a place as text ─────────
const HEAD = 'BN3D1', MAX_CODE = 400000, MAX_JSON = 2000000;
let TAB = null;
function crc32(b) {
  if (!TAB) { TAB = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TAB[n] = c >>> 0; } }
  let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}
function b64(b) { let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64(s) { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
async function pipe(bytes, stream, max) {
  const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
  const r = stream.readable.getReader(), L = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (max && n > max) { r.cancel().catch(() => {}); throw new Error('too long'); } L.push(value); }
  const o = new Uint8Array(n); let p = 0; for (const q of L) { o.set(q, p); p += q.length; } return o;
}
/** a saved game -> its text */
export async function encodeSave(o) {
  const raw = new TextEncoder().encode(JSON.stringify(o)); let kind = 'r', body = raw;
  if (typeof CompressionStream === 'function') { try { body = await pipe(raw, new CompressionStream('deflate-raw')); kind = 'd'; } catch { body = raw; kind = 'r'; } }
  return `${HEAD}-${kind}${crc32(body)}-${b64(body)}`;
}
/** text -> { save } or { why: 'empty' | 'foreign' | 'version' | 'broken' | 'device' }. Never throws. */
export async function decodeSave(text) {
  try {
    const s = String(text ?? '').replace(/\s+/g, ''); if (!s) return { why: 'empty' }; if (s.length > MAX_CODE) return { why: 'foreign' };
    const m = /^BN3D(\d{1,3})-([dr])([0-9a-f]{8})-([A-Za-z0-9_-]+)$/.exec(s); if (!m) return { why: /^BN3D\d/.test(s) ? 'broken' : 'foreign' };
    if (m[1] !== HEAD.slice(4)) return { why: 'version' };
    const b = unb64(m[4]); if (crc32(b) !== m[3]) return { why: 'broken' };
    if (m[2] === 'd' && typeof DecompressionStream !== 'function') return { why: 'device' };
    const raw = m[2] === 'd' ? await pipe(b, new DecompressionStream('deflate-raw'), MAX_JSON) : b, o = JSON.parse(new TextDecoder().decode(raw));
    if (!validSave(o)) return { why: o && typeof o === 'object' && Number(o.v) > SAVE_V ? 'version' : 'broken' };
    if (typeof o.area !== 'string' || !/^[a-z0-9_]{1,40}$/.test(o.area)) return { why: 'broken' };
    if (!understands(o)) return { why: 'version' };
    return { save: o };
  } catch { return { why: 'broken' }; }
}
