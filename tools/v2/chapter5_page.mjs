// ENGINE lane (piece 4): what chapter 5 adds to the page of chapter4_page.mjs: the acts of tools/v2/story_walk4.mjs ("lean:seat", "relief:rolf", "heat:clasp", "plates:scale" ..) done in the REAL page.
// Not honest play: the hunter is set down where each thing begins and foes are felled by the rules' own _kill. But a stone is leaned on with the stick, a brother is brought to his knee and Bran is called beside him, the white heat is struck in
// its moment, both plates are stood on. Where the world owes something the event is raised by hand and the act says "hand".
import { openGame, argsOf } from './chapter4_page.mjs';
export { argsOf };

export const AT = {   // where a node of story_walk4 lies: area without its night -> node -> [x, z]
  west: { road: [740, 160], ranch: [620, 900], yard: [420, 2140], far: [900, 2860] },
  forge: { guard: [460, 860], hub: [1200, 1220], sidegate: [1262, 330], scale: [1900, 380], rail: [2060, 1010], furnace: [1400, 1840], corridor: [2900, 930], cooling: [2330, 1890] },
};
const SEC = { road: 'road', ranch: 'ranch', yard: 'yard', far: 'yard', guard: 'guard', hub: 'hub', sidegate: 'sidegate', scale: 'scale', rail: 'rail', corridor: 'corridor', cooling: 'cooling', furnace: 'furnace' };
export const EVT = { ghosts_near: 'road.ghosts', chain_near: 'ranch.chain', ditch_near: 'yard.ditch', cart_near: 'cart.near', slab_near: 'slab.near', rolf_near: 'post.rolf', fire_near: 'fire.still', stair_top: 'stair.down', voice_1: 'fire.voice1', loren_near: 'post.loren', markus_near: 'post.markus', fire_last: 'fire.last', fire_end: 'fire.end', bran_post: 'inn.post' };
const HOTS = { fort_wall: 'sign.wall', roster: 'sign.roster', anchor_forge: 'anchor.forge', oath_answer: 'oath.answer', osvin_stone: 'sign.osvin', smithy: 'shop.smithy', inn_table: 'inn.table' };
const BOSS = { clasp: ['play.clasp', { id: 'gareth', n: 1 }], two: ['boss.phase', { boss: 'gareth', phase: 2 }], three: ['boss.phase', { boss: 'gareth', phase: 3 }], kneel: ['boss.phase', { boss: 'gareth', phase: 'kneel' }], knell: ['boss.phase', { boss: 'gareth', phase: 'sent' }] };

/** in the page, after chapter4_page's own */
export function install5() {
  const C = window.__c4, sc = window.__v2.scene, H = sc.host; C.top = 1000; C.stick = null;
  // the stick of a tick comes from here while C.stick is set (the same door the story's own walk uses)
  const wt = H._walkTick; H._walkTick = function (w, dt) { if (w.stick === true) return; return wt.call(this, w, dt); };
  C.push = (mx, mz) => { H.walk = mx || mz ? { stick: true, mx, mz, x: 0, z: 0, done: null } : null; };
  C.mv = (l, id) => { const M = sc.sim.mv, q = M?.[l]?.find((v) => v.id === id); return q ? { on: q.on !== false, done: !!q.done, state: q.state, k: q.k, p: q.p ?? 0, n: q.n ?? 0, x: q.x, z: q.z, w: q.w, d: q.d, y: q.y ?? 0, axis: q.axis ?? null, lit: q.lit ?? null } : null; };
  C.bro = (id) => { const e = sc.sim.enemies.find((q) => q.brother === id); return e ? { state: e.state, dead: !!e.dead, active: !!e.active, x: e.x, z: e.z, low: !!e.low, kneels: e.kneelRelief ?? 0, hp: e.hp } : null; };
  C.low = (id) => { const e = sc.sim.enemies.find((q) => q.brother === id); if (!e) return false; e.active = true; e.hid = false; e.hp = 1; return true; };
  /** a tap of the skill button with Bran on it (a cell is given) */
  C.bran = () => { const S = sc.sim, h = S.hero; h.reso = Math.max(h.reso, 4); h.callCd = 0; const q = S.chooser; if (q) { for (let i = 0; i < q.n; i++) { q.rest[i] = 0; if (q.list[i] === 'bran') { q.who = i; q.pick = i; q.wish = i; } } } sc.inp.skill = true; return S.caller ?? null; };
  C.face = (x, z) => { const h = sc.sim.hero, d = Math.hypot(x - h.x, z - h.z) || 1; h.dirX = (x - h.x) / d; h.dirZ = (z - h.z) / d; };
  C.hit = (x, z) => { C.face(x, z); sc.inp.attack = true; };
  C.set = (x, z, y) => { const h = sc.sim.hero, q = C.free(x, z, 0, 0); if (q) { sc._enterAt(null, y === undefined ? q : { ...q, y }); return true; } return false; };
  // every page of a talk, just before it is turned: who says it, is he in the free part of the picture, how much of his head is behind something. C.pages = the list the tool takes; true = a picture may be taken now
  C.pages = []; let last = ''; C.onPage = () => {
    const D = H.dir, d = D.d ?? C.last, run = H.st.running ?? '', key = run + '|' + (d?.who ?? '') + '|' + (d?.text ?? '') + '|' + (sc.hud.metrics?.().dialog?.page ?? 0); if (key === last || !d) return false; last = key;
    const c = sc.cam, A = sc.sim.ally, b = d.who && d.who !== 'narrator' ? D._body(d.who) ?? (d.who === 'bran' && A?.on ? { x: A.x, y: A.y, z: A.z, hy: A.y + 104 } : null) : null, o = { row: run, who: d.who ?? '', text: String(d.text ?? '').slice(0, 24), mode: D.kind ?? '', body: !!b, in: null, head: null };
    if (b) { D._geom(); const fl = Math.hypot(c.fx, c.fz) || 1, dx = b.x - c.px, dy = b.hy - 8 - c.py, dz = b.z - c.pz, w = dx * c.fx + dy * c.fy + dz * c.fz, u = (dx * c.fz - dz * c.fx) / fl / w * D.F / D.Vw, v = (dy * fl - (dx * c.fx + dz * c.fz) * c.fy / fl) / w * D.F / D.Vh; o.at = [Math.round((u + 0.5) * 100), Math.round((0.5 - v) * 100), Math.round(w)]; o.in = w > 20 && Math.abs(u) < 0.46 && 0.5 - v > 0.05 && 0.5 - v < D.boxTop; try { D.S = D.S ?? b; const q = D.seen(); o.head = q ? q.S[0] : null; o.clut = q ? q.clut : null; } catch { /* a set picture without a speaker */ } }
    { const r = Math.round, dir = (x, z) => r(Math.atan2(z, x) * 57.3), h = sc.sim.hero; o.pos = `cam ${r(c.px)},${r(c.py)},${r(c.pz)}>${dir(c.fx, c.fz)} hero ${r(h.x)},${r(h.z)}>${dir(h.dirX, h.dirZ)}` + sc.people.list.filter((p) => p.on && Math.hypot(p.x - h.x, p.z - h.z) < 420).map((p) => ` ${p.id} ${r(p.x)},${r(p.z)}>${dir(p.a3.dx, p.a3.dz)}`).join('') + sc.sim.enemies.filter((e) => (e.def.boss || e.brother) && e._a3).map((e) => ` ${e.brother ?? e.kid ?? e.kind}(${e.state}) ${r(e.x)},${r(e.z)}>${dir(e._a3.dx, e._a3.dz)}`).join(''); }   // (--where: 0 = he looks east, 90 = into the picture, -90 = at us)
    C.pages.push(o); return true;
  };
  /** the captain at the end of his third part, by his own rules: he kneels before the hunter; then the long ring */
  C.captain = (what) => { const S = sc.sim, e = S.enemies.find((q) => q.kind === 'gareth' && !q.dead && q.state !== 'dead'), c = S.cap; if (!e || !c || c.e !== e) return false; if (what === 'knell') return S.knell(e); e.active = true; e.hid = false; e.hp = Math.round(e.def.kneelAt * e.def.hp); c.part = 3; c.met = 3; C.put(e.x, e.z, 110, 190); return true; };
  /** the three parts of him by his own rules (HOLD): a charge that Bran's shield meets, the first lock, the second lock. His health is set by hand, the words come from the rules' own events */
  C.part = (what) => {
    const S = sc.sim, e = S.enemies.find((q) => q.kind === 'gareth' && !q.dead && q.state !== 'dead'), c = S.cap; if (!e || !c) return 'gone'; if (!e.active) { C.put(e.x, e.z, 150, 240); return 'asleep'; }
    if (what === 'clasp' && sc.host.dir.mode !== '') return 'asleep';   // (nobody opens his collar in the very tick after his last word: the camera has gone back first, or the next talk is only a page of this one and Bran is not brought to it)
    if (what === 'clasp') { C.put(e.x, e.z, 170, 240); { const B = sc.people.byId('bran'), h = S.hero, D = sc.host.dir, a0 = Math.atan2(h.z - e.z, h.x - e.x); if (B && B.on) for (const [r, a] of [[104, 0], [104, 0.6], [104, -0.6], [120, 1.1], [120, -1.1], [120, 1.7], [120, -1.7], [130, 3.1]]) { const x = e.x + Math.cos(a0 + a) * r, z = e.z + Math.sin(a0 + a) * r; if (Math.hypot(x - h.x, z - h.z) > 54 && D._stand(h, x, z, { y: h.y, p: B }) && !D._ray(x, h.y + 60, z, e.x, h.y + 60, e.z)) { sc.people.standAt(B, x, h.y, z, e.x - x, e.z - z); break; } } } /* (as in play: the shield is before him on free floor, not at the other end of the hall) */ if (e.state === 'attack') S._cancelAttack(e, 0.1); e.def.onGuard(S, e, { charge: true }, 'ally', 'block'); } else { c.opened = true; e.hp = Math.floor(e.def.hp * (what === 'two' ? 0.6 : 0.25)); } return 'set';
  };
  // (a row of one toast that waits for its turn behind another toast begins and ends in one tick and says nothing then: ev6_fire_waits right after the loan was called missing)
  { const H = sc.host, turn = H._turn; H._turn = function () { if (H.st.running) H.note('turn', H.st.running); return turn.apply(this, arguments); }; }
  C.putAway = () => { for (const e of sc.sim.enemies) if (e.kind === 'gareth' && !e.dead) { e.dead = true; e.state = 'dead'; e.active = false; } };
  C.twins = () => { const L = [], P = sc.people.list.filter((p) => p.on).map((p) => p.def.model ?? p.id); for (const m of new Set(P)) { const Q = sc.people.list.filter((p) => p.on && (p.def.model ?? p.id) === m); if (Q.length > 1 && !/villager|smith|carter/.test(m) && Q.some((a, i) => Q.some((b, j) => j > i && Math.hypot(a.x - b.x, a.z - b.z) < 900))) L.push(m); }   // (twice within one picture: Osvin at the gate and Osvin at the anvil are never seen together)
    if (sc.ally?.st && P.includes('bran')) L.push('bran (the called one as well)'); return L; };
}

const act = async ({ G, ev, name, k, id, s, until, hand }) => {
  const base = s.area.replace(/_(now|past)$/, ''), here = AT[base], wait = async (n, u) => G.run(n, u), heard = async (e) => (await ev(() => window.__c4.evs())).some((q) => q.startsWith(e));
  if (k === 'go' && here?.[id]) {
    const [x, z] = here[id]; let p = await ev(([a, b]) => window.__c4.put(a, b, 0, 240), [x, z]); await wait(12); const t = await ev(() => window.__c4.state());
    return p && (t.sec === SEC[id] || t.run || !t.idle) ? { how: 'real' } : { how: 'real', fail: p ? `he stands in ${t.sec}, not in ${id}` : 'no free floor at ' + id };
  }
  if (k === 'trigger' && EVT[id]) {
    const t = (await ev((q) => window.__c4.trig(q), id)) ?? (await ev((q) => window.__c4.trig(q), EVT[id])); if (!t) return hand('trigger', { id, event: EVT[id] }, `no trigger "${id}"`);
    await ev(([x, z]) => window.__c4.put(x, z, 0, 90), t); await wait(10); if (await heard('trigger:' + EVT[id])) return { how: 'real' };
    await ev(() => window.__c4.look()); return { how: 'real', soft: 'its box did not fire (he stood in it already, or was set down elsewhere)' };
  }
  if (k === 'do' && HOTS[id]) {
    const t = (await ev((q) => window.__c4.target(q), id)) ?? (await ev((q) => window.__c4.target(q), HOTS[id])); if (!t || !t.on) return hand('interact', { id, kind: 'x', event: HOTS[id], data: null }, `${t ? 'not shown now' : 'no'} "${id}"`);
    let fought = []; for (let turn = 0; turn < 2; turn++) {
      for (const [r0, r1] of [[20, 50], [44, 60], [0, 60], [60, 69]]) { const p = await ev(([x, z, a, b]) => window.__c4.put(x, z, a, b), [t.x, t.z, r0, r1]); if (!p) continue; await wait(16); if ((await ev((q) => window.__c4.use(q), t.id)) === true) return { how: 'real', ...(fought.length ? { why: 'after the foes he had run past: ' + fought.join(' ') } : {}) }; }
      // (no prompt in a fight: the foes a walk ran past stand by him now; they fall first, as a player would have it - a brother or the captain never does)
      fought = await ev(() => { const S = window.__v2.scene.sim; return S && !window.__v2.scene.people.calm ? [...new Set(S.enemies.filter((e) => e.active && !e.dead && !e.boss && !/^post_|captain/.test(e.group ?? '')).map((e) => e.group).filter(Boolean))] : []; }); if (!fought.length) break;
      for (const g of fought) for (let n = 0; n < 8; n++) { if (!(await ev((q) => window.__c4.fell(q, false), g))) break; await wait(40); } await wait(60);
    }
    return hand('interact', { id, kind: 'x', event: HOTS[id], data: null }, `the prompt of "${id}" was never offered (a fight near, or no floor within its circle)`);
  }
  if (k === 'lean') {
    const q = await ev((i) => window.__c4.mv('leans', i), id); if (!q) return hand('play.lean', { id }, `no stone "${id}"`); if (!q.on) return hand('play.lean', { id }, `the stone "${id}" does not listen yet`);
    const ax = q.axis[0] === 'x', sg = q.axis[1] === '-' ? -1 : 1, x = ax ? (sg > 0 ? q.x - 26 : q.x + q.w + 26) : q.x + q.w / 2, z = ax ? q.z + q.d / 2 : sg > 0 ? q.z - 26 : q.z + q.d + 26, ok = await ev(([a, b]) => window.__c4.set(a, b), [x, z]);
    if (!ok) return hand('play.lean', { id }, `nobody can stand on the marked side of "${id}"`);
    await ev(([a, b]) => window.__c4.push(a, b), ax ? [sg, 0] : [0, sg]); for (let n = 0; n < 12; n++) { await wait(15); if (/slide|home/.test((await ev((i) => window.__c4.mv('leans', i), id))?.state)) break; } await ev(() => window.__c4.push(0, 0)); await wait(150, 'play.lean:' + id);
    return (await ev((i) => window.__c4.mv('leans', i), id))?.done ? { how: 'real' } : { how: 'real', fail: 'the stone did not move: ' + JSON.stringify(await ev((i) => window.__c4.mv('leans', i), id)) };
  }
  if (k === 'map') {   // the journey from the bell he stands at, asked for as the map asks it (ui/model.js travel): a refusal says why
    const bells = await ev(() => window.__v2.scene.people.spots.filter((q) => q.def.kind === 'bell' && q.def.event === 'bell.ring').map((q) => [q.x, q.z])); if (!bells.length) return { how: 'real', fail: 'no bell in ' + s.area };
    let why = 'nobell'; for (const [x, z] of bells) { await ev(([a, b]) => window.__c4.put(a, b, 40, 130), [x, z]); await wait(16); why = await ev((q) => window.__v2.scene.host.model.travel(q), id); if (why !== 'nobell') break; }
    if (why !== 'ok') return { how: 'real', fail: `the map refuses "${id}": ${why}` };
    await wait(30); const z = await until((q) => q.ready && !q.go, 2400); return { how: 'real', why: 'by the map to ' + z.area }; }
  if (k === 'thaw') { const q = await ev((i) => window.__c4.mv('still', i), id); if (!q) return hand('play.thaw', { id }, `no still fire "${id}"`); await ev(([x, z]) => window.__c4.put(x, z, 40, 160), [q.x - 90, q.z + 75]); await wait(8); await ev(() => window.__c4.echo()); await wait(200, 'play.thaw'); return (await heard('play.thaw')) ? { how: 'real' } : { how: 'real', fail: 'the ring did not reach the fire ' + JSON.stringify(await ev((i) => window.__c4.mv('still', i), id)) }; }
  if (k === 'heat') {
    const q0 = await ev((i) => window.__c4.mv('heat', i), id); if (!q0) return hand('play.heat', { id, n: 1 }, `no white heat "${id}"`);
    for (let n = 0; n < 60; n++) {
      await ev(() => { for (const e of window.__v2.scene.sim.enemies) if (e.active && !e.dead && e.group !== 'forge_dead') window.__c4.fell(e.group, true); }); const q = await ev((i) => window.__c4.mv('heat', i), id); if (n % 12 === 0) { await ev(([x, z]) => window.__c4.set(x, z), [q.x + q.w / 2, q.z - 34]); }
      if (q.state === 'white') { await ev(([x, z]) => window.__c4.hit(x, z), [q.x + q.w / 2, q.z + q.d / 2]); await wait(40, 'play.heat'); if (await heard('play.heat')) return { how: 'real', why: 'stroke ' + ((await ev((i) => window.__c4.mv('heat', i), id))?.n) }; }
      else await wait(12);
    }
    return { how: 'real', fail: 'no stroke counted: ' + JSON.stringify(await ev((i) => window.__c4.mv('heat', i), id)) };
  }
  if (k === 'fight' && id === 'post_rolf') { if (!(await ev(() => window.__c4.low('rolf')))) return hand('play.backToPost', { id: 'rolf' }, 'no Rolf'); for (let n = 0; n < 40; n++) { await wait(60, 'play.backToPost'); if (await heard('play.backToPost')) return { how: 'real' }; } return { how: 'real', fail: 'he did not go back to his post: ' + JSON.stringify(await ev(() => window.__c4.bro('rolf'))) }; }
  if (k === 'relief') {
    const b0 = await ev((i) => window.__c4.bro(i), id); if (!b0) return hand('play.relief', { id }, `no "${id}"`); if (!b0.active && !b0.dead) await wait(60);
    for (let n = 0; n < 5; n++) {
      await ev((i) => window.__c4.low(i), id); await wait(10); const b = await ev((i) => window.__c4.bro(i), id); await ev(([x, z]) => window.__c4.put(x, z, 90, 170), [b.x, b.z]); await wait(12); const who = await ev(() => window.__c4.bran()); await wait(260, 'play.relief');
      if (await heard('play.relief')) return { how: 'real', why: n ? `called ${n + 1} times` : undefined }; if (n === 4) return { how: 'real', fail: `Bran did not relieve him (called ${who}): ` + JSON.stringify(await ev((i) => window.__c4.bro(i), id)) };
    }
  }
  if (k === 'plates') {
    const q = await ev((i) => window.__c4.mv('plates', i), id), M = await ev(() => (window.__v2.scene.sim.sunMarks ?? []).map((m) => [m.id, m.x, m.z])); if (!q) return hand('play.plates', { id }, `no plates "${id}"`); const P = await ev((i) => { const r = window.__v2.scene.sim.mv.plates.find((v) => v.id === i); return r.pads[0]; }, id), m = M.find((v) => v[0] === 'scale_w');
    if (!m) return hand('play.plates', { id }, 'no sun mark scale_w');
    for (let n = 0; n < 4; n++) { await ev(([x, z]) => window.__c4.put(x, z, 90, 150), [m[1] + 60, m[2]]); await wait(20); await ev(() => window.__c4.bran()); await wait(90); await ev(([x, z]) => window.__c4.set(x, z), [P.x, P.z]); await wait(150, 'play.plates'); if (await heard('play.plates')) return { how: 'real' }; }
    return { how: 'real', fail: 'the plates did not hold: ' + JSON.stringify(await ev((i) => window.__c4.mv('plates', i), id)) };
  }
  if (k === 'ally') { const t = await ev((i) => (window.__v2.scene.sim.sunMarks ?? []).filter((m) => m.id === i).map((m) => [m.x, m.z])[0], id); if (!t) return hand('play.ally', { who: 'bran', how: 'sun', id }, `no mark "${id}"`); for (let n = 0; n < 4; n++) { await ev(([x, z]) => window.__c4.put(x, z, 80, 150), t); await wait(20); await ev(() => window.__c4.bran()); await wait(200, 'play.ally:' + id); if (await heard('play.ally:' + id)) return { how: 'real' }; } return hand('play.ally', { who: 'bran', how: 'sun', id }, `Bran on the mark "${id}" told nobody`); }
  if (k === 'stroke') {
    const n0 = await ev(() => window.__v2.scene.sim.mv?.smith?.n ?? -1); if (n0 < 0) { G.strokes = (G.strokes ?? 0) + 1; return hand('play.stroke', { id, n: G.strokes }, 'no smith at the chain'); }
    for (let n = 0; n < 60; n++) { await ev((g) => window.__c4.fell(g, false), 'chain_waves'); if (n === 0) await ev(() => window.__c4.put(1500, 1900, 0, 120)); await wait(60, 'play.stroke'); if (await heard('play.stroke')) return { how: 'real' }; }
    return { how: 'real', fail: 'he did not strike: ' + JSON.stringify(await ev(() => { const q = window.__v2.scene.sim.mv.smith; return { n: q.n, state: q.state, wait: q.wait, left: window.__c4.group('chain_waves') }; })) };
  }
  if (k === 'boss' && BOSS[id]) { if (id === 'kneel' || id === 'knell') { const row = id === 'kneel' ? 'ev6_gareth_kneel' : 'ev6_gareth_sent'; if (await ev((w) => window.__c4.captain(w), id)) for (let n = 0; n < 40; n++) { await wait(30); if (await ev((q) => window.__v2.scene.host.st.isDone(q), row)) return { how: 'real', why: 'his health was set, he kneels by his own rules' }; } await ev(() => window.__c4.putAway()); }
    const ROW = { clasp: ['ev6_clasp_open'], two: ['ev6_captain_2'], three: ['ev6_handover_cut', 'ev6_handover'] }[id];
    if (ROW) { let set = false; for (let n = 0; n < 60; n++) { if (!set) { const r = await ev((q) => window.__c4.part(q), id); if (r === 'gone') break; set = r === 'set'; } await wait(30); if (await ev((L) => L.some((q) => window.__v2.scene.host.st.isDone(q)), ROW)) return { how: 'real', why: 'by his own rules: his health was set, the shield met his charge' }; } }
    return hand(BOSS[id][0], BOSS[id][1], 'the fight with the captain is not played by this tool'); }
  return null;
};
/** a page with the game of piece 4 open. o as openGame */
export const open5 = (o = {}) => openGame({ piece: 4, install: install5, act, ...o });
