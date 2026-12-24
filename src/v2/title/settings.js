// Settings of the 3D game that the shell does not know (TITLE lane): remembered on the device, read where they are used.
//   'bn.v2.quality'  auto (absent) | high | light   -> the scene's tier (game/perf.js), from the next time the game is opened
//   'bn.v2.talk'     normal (absent) | large        -> the letters of the dialogue box (ui/dialog.js), at once
//   'bn.v2.bright'   absent | 1 | 2                 -> how much the finished picture is lifted (fx/post.js lift, set by game/index.js), at once
// Music, effects, vibration and screen shake are the shell's own settings (core/save.js), shared by key with everything that already reads them.
const get = (k) => { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } };
const put = (k, v) => { try { if (v === null) globalThis.localStorage?.removeItem(k); else globalThis.localStorage?.setItem(k, v); } catch { /* private mode */ } };
export const quality = () => { const v = get('bn.v2.quality'); return v === 'high' || v === 'light' ? v : 'auto'; };
export const setQuality = (v) => put('bn.v2.quality', v === 'high' || v === 'light' ? v : null);
let talk = null;   // (read once: the dialogue box asks while it lays itself out)
export const talkSize = () => talk ?? (talk = get('bn.v2.talk') === 'large' ? 'large' : 'normal');
export const talkK = () => (talkSize() === 'large' ? 1.22 : 1);
export const setTalkSize = (v) => { talk = v === 'large' ? 'large' : 'normal'; put('bn.v2.talk', talk === 'large' ? 'large' : null); };
let brt = null;
export const bright = () => brt ?? (brt = Math.max(0, [null, '1', '2'].indexOf(get('bn.v2.bright'))));
/** the share of itself that every colour gets on top (the pictures were drawn for a dark room; by a window the unlit floors went black) */
export const brightK = () => (bright() === 2 ? 0.7 : bright() === 1 ? 0.32 : 0);
export const setBright = (v) => { brt = v === 1 || v === 2 ? v : 0; put('bn.v2.bright', brt ? String(brt) : null); };
export const newButtons = () => get('bn.v2.ui') !== '0';
export const setNewButtons = (on) => put('bn.v2.ui', on ? '1' : '0');
/** how much the camera shakes: 0, 0.5 or 1 (the shell's screenShake; reduceMotion = none) */
export const shake = (g) => { const s = g?.settings ?? {}; if (s.reduceMotion) return 0; const v = Number(s.screenShake); return !Number.isFinite(v) ? 1 : v > 0.75 ? 1 : v > 0.01 ? 0.5 : 0; };
