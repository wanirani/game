// TITLE lane: the three places and the codes, without a browser.   node tools/v2/title_saves_check.mjs
import fs from 'node:fs';
const M = new Map(); globalThis.localStorage = { getItem: (k) => (M.has(k) ? M.get(k) : null), setItem: (k, v) => { M.set(k, String(v)); }, removeItem: (k) => { M.delete(k); } };
const S = await import('../../src/v2/game/saveslots.js'); let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
const dir = 'tools/v2/fixtures/saves_apk15', files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [], olds = files.map((f) => { const o = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')); return o.save ?? o; }).filter((o) => o && o.v === 1 && o.story);
const PS = JSON.parse(fs.readFileSync('assets/v2/portraits/title/scenes.json', 'utf8')).scenes, all = [...olds, ...PS.filter((s) => s.save).map((s) => s.save)];
ok(olds.length > 0, `old saves to try: ${olds.length} (APK 15), prepared scenes: ${PS.length}`);
M.set('bn.v2.save', JSON.stringify(olds[0])); ok(S.activeSlot() === 0 && S.readSlot(0)?.area === olds[0].area && S.lastSlot() === 0 && S.emptySlot() === 1, 'an old save, no slot key: it is place 1, being played, places 2 and 3 are empty');
S.setActiveSlot(1); ok(S.lastSlot() === 0, 'the active place is empty: continue goes to the saved one'); S.writeSlot(1, olds.at(-1)); ok(M.get('bn.v2.save') === JSON.stringify(olds[0]) && M.has('bn.v2.save2'), 'writing place 2 leaves place 1 as it was');
M.set('bn.v2.save3', '{"v":9,"story":{}}'); ok(S.slotState(2) === 'other' && S.emptySlot() === -1, 'a save of a newer build is not taken for an empty place'); M.set('bn.v2.save3', '{broken'); ok(S.slotState(2) === 'other' && S.readSlot(2) === null, 'broken data: not empty, not readable, no error');
let same = 0, len = 0; for (const o of all) { const c = await S.encodeSave(o); len = Math.max(len, c.length); const r = await S.decodeSave(' ' + c.replace(/(.{70})/g, '$1\n') + '\n'); if (r.save && JSON.stringify(r.save) === JSON.stringify(o)) same++; }
ok(same === all.length, `codes there and back, with line breaks in them: ${same} of ${all.length} identical, the longest ${len} characters`);
const c = await S.encodeSave(all[0]), T = { empty: ['', '   \n'], foreign: ['hello', '{"v":1}', 'BN2D-xyz', '가나다', 'x'.repeat(500000)], version: [c.replace('BN3D1', 'BN3D2')], broken: [c.slice(0, -5), c.slice(0, 40), c.replace(/-([A-Za-z0-9_-])/, '-Q$1'), c.slice(0, 30) + (c[30] === 'A' ? 'B' : 'A') + c.slice(31), 'BN3D1-d00000000-AAAA', 'BN3D1'] };
for (const [why, L] of Object.entries(T)) for (const t of L) { const r = await S.decodeSave(t); ok(!r.save && r.why === why, `${why}: ${JSON.stringify(t.slice(0, 26))} -> ${r.why}`); }
const evil = await S.encodeSave({ v: 1, story: {}, area: '../../x' }); ok((await S.decodeSave(evil)).why === 'broken', 'an area name that is not one is refused'); ok(!(await S.decodeSave(await S.encodeSave({ v: 1, story: [] }))).save, 'a story that is a list is refused');
console.log(bad ? `FAIL ${bad}` : 'PASS'); process.exit(bad ? 1 : 0);
