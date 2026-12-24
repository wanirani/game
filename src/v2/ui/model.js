// v2 interface - the model of the screens: what the chronicle book, the bag, the shop, the cards and the HUD's small marks show.
// Everything is read from the story runner's state (src/v2/data/run.js) and the story's tables; what the screens themselves remember is five
// small things, kept in the save as `save.scr` (docs/v2/ENGINE_API.md 12.2): which entries have been on screen, whether the book chip is up,
// the draughts carried, the guide candle, and nothing else. docs/v2/UI_API.md 10.
// Pure: no DOM, no imports, no timers - `node tools/v2/screens_check.mjs --node` exercises it without a browser.
//
//   const model = createModel({ STORY, st, coins, setCoins, area, reso, fillReso });
//     st        the runner (createStory): st.state, st.chronicleList(), st.test(conds)
//     coins()   the silver the hero carries          setCoins(n)   after a purchase
//     area()    { id, era, twin } of where he stands (or null)
//     reso()    { v, max } the resonance gauge       fillReso()    Rook's bell oil
//   The story host owns one (storyhost.js `host.model`); the HUD reads it through createHud's `opts.model()`.

const strip = (s) => String(s ?? '').replace(/^(그 밤|오늘 밤) — /, '');
const place = (id) => String(id ?? '').replace(/_(now|past)$/, '');   // both nights of one place share a name

/** the plan of the convent: [room, x, y, w, h] in the house's own measures (src/v2/world/convent.js sections, the depth drawn double), the rooms' own bells [room, x, y], and the room each errand is in */
export const HOUSE = {
  w: 11240, h: 3780, rooms: [['court', 0, 0, 1220, 1840], ['cloister', 1220, 740, 1240, 1880], ['mirrors', 2460, 1820, 3040, 800], ['ward', 3390, 2620, 760, 1040], ['chapel', 5500, 1460, 2080, 1160], ['stilled', 7580, 1460, 1540, 1160], ['rest', 9120, 1260, 1040, 1540], ['boss', 10160, 1260, 1080, 1760]],
  bells: [['cloister', 2140, 2130], ['mirrors', 3340, 2400], ['chapel', 6350, 2430]], anchor: [10700, 2640],
  doors: [[1220, 1300], [2460, 2220], [3770, 2620], [5500, 2100], [7580, 2100], [9120, 2100], [10160, 2100], [610, 0]],
  goal: { part_thorns: 'court', meet_agnes: 'court', to_convent: 'court', through_cloister: 'cloister', read_mirrors: 'cloister', corridor_bell: 'mirrors', light_glass: 'mirrors', past_table: 'boss', prop_shutters: 'boss', prop_again: 'boss', to_chapel: 'chapel', try_candle: 'chapel', close_shutters: 'chapel', leave_lantern: 'chapel', to_chapel_bell: 'chapel', open_case: 'chapel', sera_candles: 'chapel', kael_candles: 'chapel', wake_stilled: 'stilled', to_door: 'rest', face_bride: 'boss', light_mirrors: 'boss', sera_last: 'boss', send_bride: 'boss', to_anchor_past: 'boss', ring_anchor_now: 'boss' },
};
/** PIECE 4: the plan of the forge (docs/v2/PIECE4.md 4.2), in HOUSE's shape: x as it is, y = how far from the camera, the far side up. The anchor's room is `anchor`'s own */
export const FORGE = {
  w: 3100, h: 2700, rooms: [['guard', 100, 1300, 700, 650], ['hub', 900, 1300, 700, 500], ['sidegate', 900, 2200, 650, 400], ['scale', 1650, 2060, 700, 540], ['rail', 1900, 1300, 700, 500], ['corridor', 2700, 300, 400, 1700], ['cooling', 2200, 300, 450, 700], ['furnace', 900, 0, 1200, 1200]],
  bells: [['hub', 1000, 1660]], anchor: [1500, 860],
  doors: [[350, 1950], [800, 1550], [900, 1550], [1020, 1800], [1020, 2200], [1550, 2400], [1650, 2400], [2000, 2060], [2000, 1800], [2600, 1700], [2700, 1700], [2700, 560], [2650, 560], [2420, 1000], [2420, 1300], [2200, 700], [2100, 700]],
  goal: { find_groan: 'sidegate', guard_bran: 'sidegate', gate_to_past: 'hub', lean_seat: 'sidegate', to_smith_past: 'furnace', beat_clasp: 'furnace', hub_back: 'hub', see_bran: 'sidegate', relieve_rolf: 'guard', to_scale: 'scale', hold_plates: 'scale', to_rail: 'rail', chain_to_past: 'hub', guard_smith: 'furnace', carry_hammer: 'hub', swing_gap: 'hub', walk_fire: 'corridor', walk_fire_cut: 'corridor', to_cool: 'cooling', to_captain: 'furnace', open_collar: 'furnace', bran_captain: 'furnace', send_captain: 'furnace', anchor_to_past: 'furnace', hold_door: 'furnace', answer_oath: 'furnace', anchor_to_now: 'furnace' },
};
/** which places have a plan of their own (the map lays it on the sheet while he is in one of them) */
export const PLANS = { convent: HOUSE, forge: FORGE };
export function createModel(env) {
  const S = env.STORY ?? {}, C = S.CHRONICLE ?? {}, I = S.ITEMS ?? {}, SH = S.SHOP ?? {}, T = (S.TEXT && S.TEXT.screens) || {}, st = env.st;
  const read = new Set();
  const M = {
    rev: 1,            // changes whenever something a screen shows may have changed (the screens bake again)
    dr: 0,             // draughts carried
    first: {},         // 12-24: the tools he has used once and been told about (storyhost.js firstUse); in the save only once there is one
    burst: false,      // ULT: the lesson of the great blow has been shown (in the save only once it has: an older app does not look at it)
    guide: null,       // the place (both nights) the guide candle burns in, or null
    chip: false,       // something was written and the book has not been opened since
    T,
  };
  // PIECE 2: who answers the call and how far her light reaches (pad.js draws the bust and the pips), the names of the boss's faces (hud.js); null in a game of chapter 1
  const two = !!S.GROWTH, CALLER = { id: null, level: 1, portrait: null, all: [], key: null };   // PIECE 4: all = everybody who can be called, in order [{ id, portrait }] (a state that says 'sera+bran' knows two); id, portrait = the first of them
  function called() {
    const s = st.state; if (!two || !s.caller) return null;
    if (CALLER.key !== s.caller) { CALLER.key = s.caller; const ids = Array.isArray(s.caller) ? s.caller : String(s.caller).split('+'); CALLER.all = ids.map((id) => ({ id, portrait: (S.PEOPLE ?? {})[id]?.portrait ?? null })); CALLER.id = ids[0]; CALLER.portrait = CALLER.all[0].portrait; }
    CALLER.level = s.callLv | 0; return CALLER;
  }
  let bookC = null, bookRev = 0, bagC = null, bagRev = 0, guideC = '', guideRev = -1, guideArea = null;
  const test = (conds) => { try { return !conds || !conds.length ? true : !!st.test(conds); } catch { return false; } };
  const written = (id) => st.state.chronicle.indexOf(id) >= 0;
  const touch = () => { M.rev++; };

  /**
   * the rows of the book, in order. A row:
   *   { id, kind: 'line' | 'pair' | 'half' | 'blank' | 'sealed', era ('past' | 'now' - a line's page), title, isNew, key (its read mark),
   *     L: { title, text } | null   the page of that night (1697)        R: { title, text } | null   the page of tonight (1797)
   *     hint }                       a blank: the one line that hints without telling (the chronicle's own gap)
   *   line    a written line, on the page of its era          sealed   a line the chronicle has not finished yet (title only)
   *   blank   nothing done: an empty frame on the left, the hint on the right
   *   half    the deed of that night is done (L), tonight has not been seen (an empty frame on the right)
   *   pair    cause and consequence, joined across the fold
   */
  function book() {
    if (bookC && bookRev === M.rev) return bookC;
    const out = []; let list = [];
    try { list = st.chronicleList(); } catch { list = []; }
    for (const e of list) {
      const c = C[e.id] ?? {}, wr = written(e.id);
      let row;
      if (e.kind !== 'blank') {
        const era = c.era === 'past' ? 'past' : 'now', ok = wr || e.filled, cell = { title: e.title, text: ok ? e.body : '' };
        row = { id: e.id, kind: ok ? 'line' : 'sealed', era, title: e.title, L: era === 'past' ? cell : null, R: era === 'now' ? cell : null, hint: '', key: e.id };
      } else {
        const seen = wr || (e.filled && !c.did), did = seen || (c.did ? test(c.did) : false);
        const kind = seen ? 'pair' : did ? 'half' : 'blank';
        row = { id: e.id, kind, era: 'past', title: e.title, hint: e.body,
          L: did ? { title: c.pastTitle || e.title, text: strip(c.past) } : null,
          R: seen ? { title: c.nowTitle || e.title, text: strip(c.now) } : null, key: kind === 'half' ? e.id + '~' : e.id };
      }
      row.isNew = (row.kind === 'line' || row.kind === 'pair' || row.kind === 'half') && !read.has(row.key);
      out.push(row);
    }
    bookC = out; bookRev = M.rev;
    return out;
  }
  /** MEND2: the row the book opens at: the newest one not looked at yet, else the last one written; -1 = none (index in book()) */
  function newest() {
    const B = book(), W = st.state.chronicle; let last = -1;
    for (let i = W.length - 1; i >= 0; i--) { const k = B.findIndex((r) => r.id === W[i]); if (k < 0) continue; if (last < 0) last = k; if (B[k].isNew) return k; }
    for (let i = B.length - 1; i >= 0; i--) if (B[i].isNew) return i;
    return last;
  }
  /** the bag: { story: [...], use: [...] } - a thing = { id, name, desc, icon, n, kind } */
  function bag() {
    if (bagC && bagRev === M.rev) return bagC;
    const story = [], use = [], it = st.state.items ?? {};
    for (const id in I) {
      const n = it[id] | 0; if (n <= 0) continue;
      const d = I[id], o = { id, name: d.name, desc: d.desc ?? '', icon: d.icon ?? 'pouch', n, kind: d.kind };
      (d.kind === 'food' ? use : story).push(o);
    }
    if (M.dr > 0) { const g = good('draught'); if (g) use.push({ id: g.id, name: g.name, desc: g.line, icon: g.icon, n: M.dr, kind: 'draught' }); }
    bagC = { story, use }; bagRev = M.rev;
    return bagC;
  }
  /** the page of the buttons: { left, right, rows: [{ L, R }] } for the one who is played now (TEXT.screens.moves) - a cell = { id, name, desc, icon } */
  function moves(of) {
    const K = T.moves ?? {}, who = of ?? (env.who ? env.who() : null) ?? 'kael', k = K[who] ?? (who === 'bran' ? branMoves() : null) ?? K.kael; if (!k) return null;
    const cell = (m, i, s) => (m ? { id: s + i, name: m.name, desc: m.say, icon: m.icon } : null), rows = [];
    const Q = who === 'kael' && /bran/.test(String(st.state.caller ?? '')) ? [...k.R, { icon: 'i_shield_sun', name: '방패와 교대', say: '브란을 불러 앞을 막습니다. 무릎 꿇은 기사 곁에서는 「교대」가 됩니다. 단추를 길게 누르면 세라와 브란 가운데 부를 사람을 고릅니다.' }] : k.R;
    for (let i = 0; i < Math.max(k.L.length, Q.length); i++) rows.push({ L: cell(k.L[i], i, 'L'), R: cell(Q[i], i, 'R') });
    return { left: k.left, right: k.right, rows };
  }
  /** PIECE 4: Bran's page as long as TEXT.screens.moves has none for him: the names of his buttons and the sentences of his own lessons, nothing new written (Kael's page would teach him a whip) */
  function branMoves() {
    const P = S.TEXT?.prompts ?? {}, N = T.played?.bran, C4 = T.callers?.bran; if (!N || !P.bran_guard || !P.dawn_wall) return null;
    const m = (icon, name, id) => (P[id] ? { icon, name, say: P[id].tip } : null);
    return { left: C4?.button ?? '', right: P.dawn_wall.label, L: [m('guard', N.dash, 'bran_guard'), m('guard', P.bran_ram?.label, 'bran_ram')].filter(Boolean), R: [m('i_hammer', N.attack, 'bran_push'), m('i_shield_sun', N.skill2, 'dawn_wall')].filter(Boolean) };
  }
  function good(use) { for (const k in SH) for (const g of SH[k].goods ?? []) if (g.use === use) return g; return null; }
  /** the blank the guide candle names: shown, its deed not done, and it can be done now - in this area first, then in its twin, then the first in order */
  function nearestBlank() {
    const a = env.area ? env.area() : null; let best = null, rank = 9;
    for (const r of book()) {
      if (r.kind !== 'blank') continue;
      const p = C[r.id] && C[r.id].place; if (!p || !p.at || !test(p.if)) continue;
      const k = a && p.area === a.id ? 0 : a && p.area === a.twin ? 1 : 2;
      if (k < rank) { rank = k; best = p; }
    }
    return best;
  }
  /** what a row of the shop says about itself: 'ok' or why it cannot be bought now */
  function goodState(g) {
    if (g.use === 'draught') { if (g.limit > 0 && M.dr >= g.limit) return 'full'; }
    else if (g.use === 'reso') { const r = env.reso ? env.reso() : null; if (!r || !(r.max > 0) || r.v >= Math.floor(r.max + 1e-6) - 1e-6) return 'fullReso'; }   // (whole cells: of 3.4 he can fill 3)
    else if (g.use === 'guide') { if (M.guide) return 'lit'; if (!nearestBlank()) return 'noBlank'; }
    return (env.coins ? env.coins() : 0) >= g.price ? 'ok' : 'poor';
  }
  /** what the shop screen shows (made when it opens and after every purchase, never per frame) */
  function shop(id) {
    const s = SH[id]; if (!s) return null;
    const a = env.area ? env.area() : null, p = (S.PEOPLE ?? {})[s.keeper] ?? {};
    return {
      id, title: s.title ?? '', keeper: p.name ?? '', portrait: p.portrait ?? null, line: (s.line && (s.line[a && a.era === 'past' ? 'past' : 'now'] ?? s.line.now)) || '', say: s.say ?? {},
      goods: (s.goods ?? []).map((g) => ({ id: g.id, name: g.name, line: g.line, price: g.price, icon: g.icon, limit: g.limit | 0, have: g.use === 'draught' ? M.dr : g.use === 'guide' ? (M.guide ? 1 : 0) : 0, state: goodState(g) })),
    };
  }
  /** buy one. -> { ok, why: 'ok' | 'poor' | 'full' | 'fullReso' | 'lit' | 'noBlank' | 'none', good } */
  function buy(id, goodId) {
    const s = SH[id], g = s && (s.goods ?? []).find((q) => q.id === goodId); if (!g) return { ok: false, why: 'none', good: null };
    const why = goodState(g); if (why !== 'ok') return { ok: false, why, good: g };
    env.setCoins((env.coins() | 0) - g.price);
    if (g.use === 'draught') M.dr++;
    else if (g.use === 'reso') env.fillReso();
    else if (g.use === 'guide') { const a = env.area ? env.area() : null; M.guide = a ? place(a.id) : null; }
    touch();
    return { ok: true, why: 'ok', good: g };
  }

  // ───── MAP: the valley, the bells, the letters (src/v2/data/map.js; UI_API 10.6) ─────
  const MP = S.MAP ?? null, LT = S.LETTERS ?? [];
  const eraNow = () => { const a = env.area ? env.area() : null; return a && a.era === 'past' ? 'past' : 'now'; };
  const blocked = () => { try { return env.travelBlock ? env.travelBlock() : 'busy'; } catch { return 'busy'; } };
  /** the state of a bell in the story: 'awake' · 'post' (an empty post) · 'asleep' · null (he does not know of it yet) */
  function bellState(b) { return test(b.awake) ? 'awake' : b.post ? (test(b.post) ? 'post' : null) : 'asleep'; }
  /** may he go to this bell now? 'ok' or the first reason that applies: here · post · asleep · nobell · shut · fight | busy */
  function bellGo(b, at) {
    const s = bellState(b); if (at === b.id) return 'here'; if (s !== 'awake') return s === 'post' ? 'post' : 'asleep';
    if (!at) return inRoom() ? 'room' : 'nobell';   // PIECE 2: a bell of a room joins the two nights, it does not travel
    const r = b.reach && b.reach[eraNow()]; if (r && !test(r)) return 'shut';
    if (test(['keepers_promised', '!elise_home'])) return 'busy';   // (the two keepers at the bell: the way home is the crossing, nothing else)
    return blocked() || 'ok';
  }
  /** the place of the map he is at: a row 'west/yard' (a part of a large area) before the row of the area itself */
  function placeOf(a) { if (!a) return null; const k = env.section ? env.section() : null; return (k ? MP.areas[place(a.id) + '/' + k] : null) ?? MP.areas[place(a.id)] ?? null; }
  function bellAt() {   // the awake bell of the map he stands at
    const id = env.bellAt ? env.bellAt() : null, a = env.area ? env.area() : null; if (!id || !a || !MP) return null;
    const pl = placeOf(a), b = MP.bells.find((q) => q.spot === id && q.place === pl); return b && bellState(b) === 'awake' ? b.id : null;
  }
  /** PIECE 2: how many rings the valley has heard (the ending card draws them) */
  const ringsHeard = () => (two ? st.state.ring | 0 : 0);
  /** PIECE 2: he stands at a bell that is not on the map (a room's own) */
  const inRoom = () => two && !!(env.bellAt && env.bellAt());
  /** the rings of sound of now; PIECE 4: the third ring is heard as far as the pass, which lies beyond the last of the three in the table: one more, just past it */
  function ringsNow(reach) { const r = MP.rings.slice(0, Math.min(MP.rings.length, Math.max(0, reach) + 1)), far = reach >= 3 && MP.rings.length <= 3 ? MP.places.find((p) => p.ring === 3) : null; if (far) r.push(Math.hypot(far.x, far.y) * 1.05); return r; }
  /** what the map shows (made when it opens and when something changed, never per frame) */
  function map() {
    if (!MP) return null;
    const a = env.area ? env.area() : null, at = bellAt(), over = /^r[24]_end$/.test(st.state.objective), O = (S.OBJECTIVES ?? {})[st.state.objective], G = over ? null : MP.goals[st.state.objective] ?? null;   // over: the last chapter of this edition is told, nowhere to send him
    const bells = []; for (const b of MP.bells) { const s = bellState(b), at0 = MP.places.find((p) => p.id === b.place); if (!s || !at0 || (at0.open && !test(at0.open))) continue;   // (a bell whose place is not on the sheet yet has nowhere to stand)
      bells.push({ id: b.id, name: b.name, place: b.place, mine: !!b.mine && s === 'awake', state: s, go: bellGo(b, at) }); }
    const reach = st.state.ring | 0, here = placeOf(a), X = S.TEXT ?? {};
    return {
      wide: MP.rings.length > 2 && reach >= 2, room: !at && inRoom() ? X.toasts?.room_bell ?? '' : '', house: two && a && PLANS[place(a.id)] ? X.sections?.[place(a.id)] ?? null : null, plan: a ? PLANS[place(a.id)] ?? null : null, objective: G ? st.state.objective : null,   // PIECE 2 (mapview.js)
      era: eraNow(), here: placeOf(a), at, rings: ringsNow(reach), west: MP.places.some((p) => p.id === 'pass') && reach >= 2, roads: MP.roads,
      places: MP.places.filter((p) => (!p.open || test(p.open)) && !(p.ring >= 2 && reach < 2)).map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, art: p.art, far: !!p.far, now: !!p.seen && test(p.seen.now), past: !!p.seen && test(p.seen.past) })),
      bells, awake: bells.filter((b) => b.state === 'awake').length, night: test(['done:ev_past_wake']),   // night: he has been in the other one
      goal: G ? { place: G[0], era: G[1], bell: G[2] ?? null, text: O ? O.text : '' } : null, rest: over && O ? O.text : '', letters: letters(),
    };
  }
  /** the journey, asked for on the map: -> 'ok' (it is under way) or the reason */
  function travel(id) {
    const b = MP && MP.bells.find((q) => q.id === id); if (!b) return 'busy';
    const why = bellGo(b, bellAt()); if (why !== 'ok') return why;
    let r = false; try { r = !!env.travel && env.travel(b) !== false; } catch { r = false; }
    return r ? 'ok' : 'busy';
  }
  function letters() { const out = [], seen = st.state.seen ?? {}; for (const l of LT) if (seen['letter:' + l.id]) out.push({ id: l.id, title: l.title, text: l.text, isNew: !read.has('letter:' + l.id) }); return out; }

  return Object.assign(M, {
    book, newest, bag, moves, shop, buy, touch, map, travel, letters, called, ringsHeard, bossText: two ? S.TEXT?.boss ?? null : null,
    /** the letters have been on the map's page */
    lettersSeen() { for (const l of LT) if ((st.state.seen ?? {})['letter:' + l.id]) read.add('letter:' + l.id); },
    coins: () => (env.coins ? env.coins() | 0 : 0),
    /** the second line under the objective while the guide candle burns ('' = none) */
    guideLine() {
      if (!M.guide) return '';
      const a = env.area ? env.area() : null, id = a ? a.id : null;
      if (M.rev !== guideRev || id !== guideArea) { guideRev = M.rev; guideArea = id; const p = nearestBlank(); guideC = p ? String(T.guide ?? '{at}').replace('{at}', p.at) : ''; }   // (made again only when something changed: nothing is built per frame)
      return guideC;
    },
    /** a row has been on screen: it stops glowing */
    seen(row) { if (row && row.isNew) { row.isNew = false; read.add(row.key); } },
    unread() { let n = 0; for (const r of book()) if (r.isNew) n++; return n; },
    /** the story's chronicle step wrote an entry: the chip comes up (the HUD plays its chime) */
    wrote() { M.chip = true; touch(); },
    /** the book was opened */
    opened() { M.chip = false; },
    /** the rules used a draught (sim.js _die) */
    draughtUsed() { if (M.dr > 0) M.dr--; touch(); },
    /** the hero arrived somewhere: the guide candle goes out when he has left the place it was lit in */
    enterArea(id) { if (M.guide && place(id) !== M.guide) { M.guide = null; } touch(); },
    // ───── the save (save.scr) ─────
    out() { const o = { read: Array.from(read), chip: M.chip, dr: M.dr, guide: M.guide }; if (M.burst) o.burst = true; const F = Object.keys(M.first); if (F.length) o.first = F; return o; },
    /** o = save.scr; a save of an earlier build has none: the chip is up when anything was ever written (the book has never been opened) */
    load(o) {
      read.clear(); M.dr = 0; M.guide = null; M.chip = false; M.burst = !!o && typeof o === 'object' && o.burst === true; M.first = {}; if (o && Array.isArray(o.first)) for (const k of o.first) if (typeof k === 'string' && k.length < 12) M.first[k] = true;
      if (o && typeof o === 'object' && !Array.isArray(o)) {
        if (Array.isArray(o.read)) for (const k of o.read) if (typeof k === 'string' && read.size < 400) read.add(k);
        M.dr = Number.isFinite(o.dr) && o.dr > 0 ? Math.min(9, Math.floor(o.dr)) : 0;
        M.guide = typeof o.guide === 'string' && o.guide ? o.guide : null;
        M.chip = !!o.chip;
      } else M.chip = (st.state.chronicle ?? []).length > 0;
      touch();
    },
    reset() { read.clear(); M.dr = 0; M.guide = null; M.chip = false; M.burst = false; M.first = {}; touch(); },
  });
}
