// The yard's page (forge_yard.html): the yard's areas are added to the world module, then the game starts as always.
const q = new URLSearchParams(location.search);
if (!q.has('scene')) { const a = q.get('yard') ?? 'yard_forge_now'; q.delete('yard'); for (const [k, v] of [['scene', 'v2g'], ['area', a], ['v2auto', '0'], ['v2story', '0'], ['piece', '4']]) q.set(k, v); history.replaceState(null, '', location.pathname + '?' + q); }
const [W, Y] = await Promise.all([import('../../src/v2/world/index.js'), import('./forge_yard_area.js')]);
for (const id of Object.keys(Y.YARDS)) W.AREAS[id] = async (flags = {}) => { await W.ensureWorldAssets?.(true); const a = W.finishArea(Y.YARDS[id](flags), flags); a.flags = flags; return a; };
await import('../../src/main.js');
