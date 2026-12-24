// v2g perf settings — reads localStorage['bn.v2.perf'] written by the bench scene (docs/v2/PERF_NOTES.md) + address options.
// The render size itself is chosen in res.js (device pixel ratio, tier caps, automatic step-down); resK here is the saved factor on top.
/**
 * Makes every number field of o a FRACTION field from birth (and an empty field one that takes anything). The engine gives a field that starts as 0 the layout of whole numbers and throws the
 * whole object layout away - with all the fast code that knew it - on the first fraction written to it, which for a whip's turn or a hit-stop may be minutes into the game: a stutter of
 * recompiling, and until then every number read is a 16-byte box. Fields named in skip (loop counts, indices) stay whole.
 */
export function frac(o, skip = '') {
  for (const k in o) { const v = o[k]; if (typeof v === 'number') { if (skip.indexOf(' ' + k + ' ') < 0) { o[k] = 0.5; o[k] = v; } } }
  return o;
}
export function readPerf() {
  const o = { resK: 1, everyFrame: true, post: false, tier: 'mid', debug: false, texCap: 1024, saved: false, hz: 0, ui: null, auto: true, aa: true, aniso: 0, area: null, spawn: null, story: null, ringaa: true };
  try { const u = globalThis.localStorage?.getItem('bn.v2.ui'); if (u === '1') o.ui = true; else if (u === '0') o.ui = false; } catch { /* private mode */ }
  try { if (globalThis.localStorage?.getItem('bn.v2.ringaa') === '0') o.ringaa = false; } catch { /* private mode */ }   // FX3: the multisampled copy of the ring pass (src/v2/fx/worldrings.js) - on unless switched off
  let P = null; try { P = JSON.parse(globalThis.localStorage?.getItem('bn.v2.perf') ?? 'null'); } catch { P = null; }
  if (P && P.v === 1) {
    o.saved = true;
    if (P.resK === 1 || P.resK === 0.75 || P.resK === 0.5) o.resK = P.resK;
    o.everyFrame = P.cap !== 60;
    if (typeof P.hz === 'number') o.hz = P.hz;
    if (P.post === true) o.post = true;
    if (P.tier === 'low' || P.tier === 'mid' || P.tier === 'high') o.tier = P.tier;
  }
  try { const q = globalThis.localStorage?.getItem('bn.v2.quality'); if (q === 'high') o.tier = 'high'; else if (q === 'light') o.tier = 'low'; } catch { /* private mode */ }   // TITLE: the player's own choice (설정 → 그림 품질; none = 자동: what the bench found, else mid)
  let Q = null; try { Q = new URLSearchParams(globalThis.location?.search ?? ''); } catch { Q = null; }
  if (Q) {
    const r = Number(Q.get('v2res')); if (r >= 0.4 && r <= 1) o.resK = r;
    const c = Q.get('v2cap'); if (c === '60') o.everyFrame = false; else if (c === '0') o.everyFrame = true;
    const p = Q.get('v2post'); if (p === '1') o.post = true; else if (p === '0') o.post = false;
    const t = Q.get('v2tier'); if (t === 'low' || t === 'mid' || t === 'high') o.tier = t;
    if (Q.get('v2dbg') === '1') o.debug = true;
    const x = Number(Q.get('v2tex')); if (x >= 256 && x <= 2048) o.texCap = x;
    const u = Q.get('v2ui'); if (u === '1') o.ui = true; else if (u === '0') o.ui = false;
    if (Q.get('v2auto') === '0') o.auto = false;   // keep the render size fixed (captures, measurements)
    if (Q.get('v2aa') === '0') o.aa = false;       // no antialiasing (to compare)
    const an = Number(Q.get('v2an')); if (an >= 1 && an <= 16) o.aniso = an;   // looks along a slanted face; 0 = by the quality: high 8, middle 4, light (and without antialiasing) 1
    const ra = Q.get('v2ringaa');   // FX3: v2ringaa=0 = rings of light go through the plain copy as before (jagged outlines while a ring lives), =1 = the multisampled copy again. Remembered
    if (ra === '0' || ra === '1') { o.ringaa = ra === '1'; try { globalThis.localStorage?.setItem('bn.v2.ringaa', ra); } catch { /* private mode */ } }   // ('bn.v2.ringaa'), so one visit with the option switches a phone for good
    const a = Q.get('area'); if (a && /^[a-z0-9_]+$/.test(a)) o.area = a;
    const sy = Q.get('v2story'); if (sy === '1') o.story = true; else if (sy === '0') o.story = false;   // the story plug-in (seams.js STORY_LOADER)
    const sp = Q.get('spawn'); if (sp && /^[a-z0-9_]+$/.test(sp)) o.spawn = sp;
  }
  return o;
}
