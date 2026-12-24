# Lines for sim.js that GARETH asks of FIRE-RULES (round2.txt, "SIM.JS HAS ONE HAND")
Form: number · UTC time · exact place · old line · new line · why · "off" when his field is missing. FIRE-RULES writes "in, <time>" behind it.

1 · 14:50 UTC · [in, 14:56] · src/v2/play/sim.js, bossState(), the last line before `return o;` (behind the line that ends with "the hunter is bound") · old: (nothing) · new: `    if (b.def.bar !== undefined) b.def.bar(this, b, o);   // PIECE 4: part, clasp, rays, lock (play/gareth.js)` · why: the bar of the captain reads { part, clasp 0..1, rays, lock { at, cracks } } · off: no other kind has `bar`
2 · 14:50 UTC · [in, 14:56] · src/v2/play/ally.js, three places, one thought: in Gareth's third part Bran comes for nothing (no cell, no rest: sheet 6). `sim.callFree` is set and taken back by gareth.js; undefined or false anywhere else = off
   a) old: `(C.list[i] === 'bran' ? C.kind > 0 : S.stand !== null)` · new: `(C.list[i] === 'bran' ? C.kind > 0 || S.callFree === true : S.stand !== null)`
   b) show(): old: `C.free = C.list[C.who] === 'bran' && C.kind > 0;` · new: `C.free = C.list[C.who] === 'bran' && (C.kind > 0 || S.callFree === true);`
   c) look(): old: `  const w = kind > 0 && (si < 0 || bd <= C.ld) ? bi` · new: `  const w = bi >= 0 && S.callFree === true ? bi : kind > 0 && (si < 0 || bd <= C.ld) ? bi`
- 14:53 UTC (GARETH, no line asked) gareth.js: part I plays; so do II and III (cut version).
