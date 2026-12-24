// Chapter 2 walked in Node: the rooms, bells, exits, fights and lights of docs/v2/PIECE2.md 4-5 as a small model of the world, the real tables and the real runner on top.
// Used by tools/v2/story_check.mjs --piece 2 (route A, the wood branch, the ways off the route, the flag walk). An action that is not there to be done is an error.
// Piece 4 (chapter 5, 「5장 — 새벽의 서약」, `chapter: 5`, docs/v2/PIECE4.md): this file walks chapter 2 in its tables too; chapter 5 has no model yet. chapter5() says so in one line; its walk is to be written
// in the manner of this file (rooms, bells, exits, fights of `west` and `forge`) in a file of its own, story_walk4.mjs, once its sequences stand.
// The model: a node = a section (or a side of one); EDGES say what can be walked from where; BELLS which bell stands in which node; a group fights when the story has woken it
// (after leaving and coming back, a group that was woken once wakes by sight: storyhost.js _stirred).

const F = (f) => (w) => !!w.st.state.flags[f], N = (f) => (w) => !w.st.state.flags[f], open = () => true;
const past = (w) => w.area.endsWith('_past'), now = (w) => !past(w);
// from, to, when (both ways unless `one`)
const EDGES = {
  eshville: [['street', 'church', open]], graveyard: [['field', 'gate', open]], ossuary: [['oss', 'oss', open]], inn: [['room', 'room', open]],
  rosehill: [['lane', 'gorge', open], ['gorge', 'far', past], ['far', 'gorge', now, 'one'], ['far', 'wall', open]],
  convent: [['court', 'garth', (w) => past(w) || F('thorn_court')(w)], ['garth', 'cloister', open], ['cloister', 'west', open], ['west', 'middle', past], ['middle', 'ward', open], ['middle', 'east', now], ['east', 'chapel', now],
    ['chapel', 'hall', (w) => past(w) || F('candles_lit')(w)], ['hall', 'rest', (w) => past(w) || F('stilled_freed')(w)], ['rest', 'boss', (w) => past(w) || F('prop_stone')(w)]],
};
const SECTION = { court: 'court', garth: 'court', cloister: 'cloister', west: 'mirrors', middle: 'mirrors', east: 'mirrors', ward: 'ward', chapel: 'chapel', hall: 'stilled', rest: 'rest', boss: 'boss', lane: 'lane', gorge: 'gorge', far: 'gorge', wall: 'wall', street: 'street', church: 'church', field: 'field', gate: 'field', oss: 'oss', room: 'room' };
const BELLS = { eshville: { big_bell: 'church' }, graveyard: { grave_bell: 'field' }, ossuary: { bell_entry: 'oss' }, rosehill: { hill_bell: 'gorge', bridge_bell: 'far' }, convent: { bell_cloister: 'cloister', bell_mirrors: 'middle', bell_chapel: 'chapel' } };
// area, node, exit id, to, node there, when
const EXITS = [
  ['eshville_now', 'street', 'to_graveyard', 'graveyard_now', 'field', open], ['graveyard_now', 'field', 'to_eshville', 'eshville_now', 'street', open],
  ['graveyard_now', 'field', 'to_ossuary', 'ossuary_now', 'oss', open], ['ossuary_now', 'oss', 'to_graveyard', 'graveyard_now', 'field', open],
  ['graveyard_now', 'gate', 'to_rosehill', 'rosehill_now', 'lane', F('p2_open')], ['graveyard_past', 'gate', 'to_rosehill', 'rosehill_past', 'lane', F('p2_open')],
  ['rosehill_now', 'lane', 'to_graveyard', 'graveyard_now', 'gate', open], ['rosehill_past', 'lane', 'to_graveyard', 'graveyard_past', 'gate', open],
  ['rosehill_now', 'wall', 'to_convent', 'convent_now', 'court', (w) => w.unlocked('rosehill_now', 'to_convent')], ['rosehill_past', 'wall', 'to_convent', 'convent_past', 'court', (w) => w.unlocked('rosehill_past', 'to_convent')],
  ['convent_now', 'court', 'to_rosehill', 'rosehill_now', 'wall', open], ['convent_past', 'court', 'to_rosehill', 'rosehill_past', 'wall', open],
  ['eshville_now', 'street', 'to_inn', 'inn_now', 'room', F('sera_joined')], ['inn_now', 'room', 'to_eshville', 'eshville_now', 'street', open],
];
const TRIGGERS = [
  ['graveyard_now', 'gate', 'side_gate', 'side.gate'],
  ['rosehill_now', 'lane', 'hill_enter', 'hill.enter'], ['rosehill_now', 'gorge', 'gorge_edge', 'gorge.edge'], ['rosehill_now', 'far', 'ring_near', 'gorge.ring'], ['rosehill_past', 'gorge', 'bridge_mid', 'bridge.mid'], ['rosehill_past', 'far', 'bridge_mid', 'bridge.mid'],
  ['rosehill_past', 'wall', 'gate_press', 'gate.press'], ['convent_now', 'court', 'hedge_near', 'hedge.near'], ['convent_now', 'garth', 'court_enter', 'court.enter'], ['convent_now', 'cloister', 'cloister_enter', 'cloister.enter'],
  ['convent_now', 'west', 'corridor_gap', 'corridor.gap'], ['convent_now', 'east', 'corridor_east', 'corridor.east'], ['convent_now', 'chapel', 'chapel_enter', 'chapel.enter'], ['convent_now', 'hall', 'stilled_enter', 'stilled.enter'],
  ['convent_now', 'rest', 'door_guard', 'door.guard'], ['convent_now', 'boss', 'bride_enter', 'bride.enter'], ['convent_past', 'ward', 'ward_burst', 'ward.burst'], ['convent_past', 'middle', 'grille_near', 'grille.near'], ['convent_past', 'hall', 'table_past', 'table.past'],
];
const HOT = [
  ['eshville_now', 'street', 'smithy', 'shop.smithy'], ['rosehill_now', 'gorge', 'bridge_sign', 'sign.bridge'], ['rosehill_past', 'far', 'bridge_bell', 'hill.hang', N('bridge_bell')], ['convent_now', 'chapel', 'reliquary', 'chapel.case', N('lantern_found')], ['convent_now', 'rest', 'mirror_door', 'door.mirror', N('prop_stone')],
  ['convent_now', 'middle', 'ward_names', 'sign.ward'], ['convent_past', 'middle', 'night_grille', 'door.grille'], ['convent_past', 'chapel', 'shutter_n', 'chapel.shutter', N('shutter_n')], ['convent_past', 'chapel', 'shutter_s', 'chapel.shutter', N('shutter_s')], ['convent_past', 'chapel', 'reliquary', 'chapel.case', N('lantern_left')],
  ['convent_past', 'boss', 'mirror_prop', 'mirror.prop', (w) => w.st.isDone('ev4_table_past') && !w.st.state.flags.prop_stone], ['convent_now', 'boss', 'anchor_bell', 'anchor.ring', F('elsebeth_sent')], ['convent_past', 'boss', 'anchor_bell', 'anchor.ring', F('elsebeth_sent')], ['inn_now', 'room', 'inn_table', 'inn.table'],
];
const TALK = [['eshville_now', 'church', 'elise.promise'], ['eshville_now', 'church', 'alberto.church'], ['eshville_past', 'street', 'hadwin1.smithy'], ['eshville_past', 'street', 'edmund.tavern'],
  ['rosehill_past', 'gorge', 'sister.watch'], ['rosehill_past', 'wall', 'agnes.gate', F('gate_held')], ['rosehill_now', 'wall', 'sera.wall', F('sera_convent')],
  ['convent_now', 'court', 'sera.court', F('sera_convent')], ['convent_past', 'court', 'agnes.court'], ['convent_past', 'court', 'sister.cart'], ['convent_past', 'cloister', 'sister.cat'], ['convent_past', 'middle', 'sister.ward'], ['convent_past', 'hall', 'sister.young'], ['convent_past', 'hall', 'sister.table']];
const GROUPS = { st_deep: ['eshville_past', F('p2_open')], side_gate: ['graveyard_now', F('p2_open')], hill_ghosts: ['rosehill_now', open], wall_bones: ['rosehill_now', F('bridge_bell')], hill_corpses: ['rosehill_past', open], gate_corpses: ['rosehill_past', N('gate_held')], court_well: ['convent_now', open], cloister: ['convent_now', open], corridor_maids: ['convent_now', open],
  chapel_weep_1: ['convent_now', open], chapel_weep_2: ['convent_now', open], chapel_door: ['convent_now', open], door_guard: ['convent_now', open], ward_dead: ['convent_past', open], chapel_bats_n: ['convent_past', N('shutter_n')], chapel_bats_s: ['convent_past', N('shutter_s')], mirror_maid_past: ['convent_past', open] };
const AT = { st_deep: 'street', side_gate: 'gate', hill_ghosts: 'lane', wall_bones: 'wall', hill_corpses: 'far', gate_corpses: 'wall', court_well: 'garth', cloister: 'cloister', corridor_maids: 'east', chapel_weep_1: 'chapel', chapel_weep_2: 'chapel', chapel_door: 'chapel', door_guard: 'rest', ward_dead: 'ward', chapel_bats_n: 'chapel', chapel_bats_s: 'chapel', mirror_maid_past: 'boss' };
const LIGHTS = { court: ['court', 'thorn', ['hedge_court'], N('thorn_court')], corridor: ['east', 'mirror', ['m3', 'm4'], open], chapel: ['chapel', 'candle', ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'], N('candles_lit')], bride: ['boss', 'mirror', ['b1', 'b2', 'b3', 'b4'], (w) => w.boss === 1] };

export class Walk {
  /** S = the tables, createStory, from = a save object of the story (the end of chapter 1), node, can = { playAs, armour }, pick = (choices) -> index */
  constructor(S, createStory, from, area, node, o = {}) {
    this.S = S; this.make = createStory; this.o = o; this.log = []; this.warn = []; this.said = new Set(); this.saves = 0; this.end = null; this.finished = new Set(); this.flagsSeen = new Set(); this.objectives = []; this.shots = [];
    this.dead = new Set(); this.woken = new Set(); this.awake = new Set(); this.fired = new Set(); this.lit = new Set(); this.freed = false; this.boss = 0; this.bound = 0; this.fell = 0; this.lastSave = null; this.card = false;
    this.st = this._st(); this.st.load(JSON.parse(JSON.stringify(from))); this.api = this._api(); this.area = area; this.node = node; this._arrive(true);
  }
  _st() { return this.make(this.S, { warn: (m) => this.warn.push(m), log: (m) => { const [k, id] = m.split(' '); if (k !== 'begin') { this.finished.add(id); this.log.push('  = ' + id); } }, can: (w) => !!this.o.can?.[w] }); }
  unlocked(area, id) { return this.un?.has(area + '/' + id) || !!(area.endsWith('_now') ? this.st.state.flags.sera_convent : this.st.state.flags.gate_held); }
  _api() {
    const w = this;
    return {
      showDialog(d) { w.said.add(d.text); if (d.choices) { const k = w.o.pick ? w.o.pick(d.choices) : 0; d.onChoice(k); } else d.onDone(); }, banner() {}, toast(t) { w.said.add(t); }, prompt() {}, lock() {}, sound() {}, fx() {}, music() {}, spawn() {}, letter() {}, objective(t, id) { w.objectives.push(id ?? t); }, chronicle() {}, candle() {}, moon() {}, ring() {}, onFlag(n, v) { if (v) w.flagsSeen.add(n); }, onItem() {},
      moveActor(i, t, o, done) { done?.(); }, moveHero(t, o, done) { done?.(); }, putActor() {}, hideActor() {}, showActor() {}, camera(s, n, done) { if (s) w.shots.push(s); done?.(); }, wait(s, done) { done?.(); }, shop(i, done) { done?.(); },
      unlockExit(id, a) { (w.un ??= new Set()).add(a + '/' + id); }, lockExit() {},
      wakeGroup(g) { const q = GROUPS[g]; if (!q) { w.warn.push('no such group: ' + g); return; } if (q[0] !== w.area) { w.warn.push(`group ${g} is woken in ${w.area}`); return; } if (!q[1](w) || w.dead.has(g)) return; w.awake.add(g); w.woken.add(g); },
      gotoArea(id, sp) { w.go = [id, sp === 'inn' ? 'street' : 'street']; }, bellCross() { w.go = [w.twin(), w.node]; },
      caller(id) { w.callerId = id; }, callLevel(n) { w.level = n; }, playAs(id, done) { w.hero = id; done?.(); },
      save(o) { w.saves++; w.lastSave = JSON.stringify(o); }, end(id) { w.end = id; w.card = true; },
    };
  }
  twin() { return past(this) ? this.area.replace('_past', '_now') : this.area.replace('_now', '_past'); }
  tell(name, d) { this.st.story(name, d, this.api); for (let i = 0; this.go && i < 9; i++) { const [a, n] = this.go; this.go = null; this.area = a; this.node = n; this._arrive(); } if (this.st.busy) this.warn.push(`${this.st.running} is still waiting after ${name}`); }
  _arrive(load) {
    this.awake.clear(); this.fired.clear(); if (this.boss === 1) this.boss = 0; this.bound = 0; if (!this.st.state.flags.mirrors_lit) for (const b of LIGHTS.bride[2]) this.lit.delete(b);
    if (!this.st.state.flags.lantern_found) for (const c of LIGHTS.chapel[2]) this.lit.delete(c);
    if (!load || !this.held) this.tell('area.enter', { area: this.area }); this._sec(true);
  }
  _sec(force) { const s = SECTION[this.node]; if (force || s !== this.sec) { this.sec = s; if (s) this.tell('section.enter', { id: s }); } }
  /** everything that can be done here now: [name, …] (a bell, an exit, a step to the next room, a hot spot, a trigger, a fight, a light, the boss) */
  list() {
    const L = [], base = this.area.replace(/_(now|past)$/, ''), a = this.area, n = this.node;
    for (const [x, y, ok, one] of EDGES[base]) { if (x === y) continue; if (x === n && ok(this)) L.push('go:' + y); if (y === n && !one && ok(this)) L.push('go:' + x); }
    for (const [b, at] of Object.entries(BELLS[base] ?? {})) if (at === n && (b !== 'bridge_bell' || this.st.state.flags.bridge_bell) && this.boss !== 1) L.push('bell:' + b);
    for (const [ar, at, id, , , ok] of EXITS) if (ar === a && at === n && ok(this)) L.push('exit:' + id);
    for (const [ar, at, id] of TRIGGERS) if (ar === a && at === n && !this.fired.has(id)) L.push('trigger:' + id);
    for (const [ar, at, id, , ok] of HOT) if (ar === a && at === n && (!ok || ok(this))) L.push('do:' + id);
    for (const [ar, at, k, ok] of TALK) if (ar === a && at === n && (!ok || ok(this))) L.push('talk:' + k);
    for (const [g, [ar, ok]] of Object.entries(GROUPS)) if (ar === a && AT[g] === n && this.woken.has(g) && !this.dead.has(g) && ok(this)) L.push('fight:' + g);
    if (now(this) && base === 'convent') {
      for (const [g, [at, , ids, ok]] of Object.entries(LIGHTS)) if (at === n && ok(this) && (g !== 'chapel' || !this.st.state.flags.candles_lit)) for (const id of ids) if (!this.lit.has(id)) L.push('light:' + id);
      if (n === 'hall' && !this.st.state.flags.stilled_freed) L.push('ring:hall');
      if (n === 'boss' && this.boss === 1) { L.push('fall', this.st.state.flags.mirrors_lit ? 'boss:tie' : 'boss:clamp'); if (this.bound === 1) L.push('boss:nobell'); if (this.st.state.flags.mirrors_lit && !this.bound && this.o.can?.playAs) L.push('boss:bind'); if (this.bound === 1) L.push('boss:unbind'); else if (this.st.state.flags.mirrors_lit) L.push('boss:kneel'); }
      if (n === 'boss' && this.boss === 2) L.push('boss:knell');
    }
    return L;
  }
  act(name) {
    if (!this.list().includes(name)) throw new Error(`"${name}" cannot be done in ${this.area} / ${this.node} (there: ${this.list().join(' ')})`);
    this.log.push(`${this.area}/${this.node} ${name}`);
    const [k, id] = name.split(':');
    if (k === 'go') { for (const t of TRIGGERS) if (t[0] === this.area && t[1] === this.node && !TRIGGERS.some((q) => q[0] === this.area && q[2] === t[2] && q[1] === id)) this.fired.delete(t[2]);   /* (once: false: it arms again when he has left its box) */ this.node = id; if (this.boss === 1 && id !== 'boss') this.boss = 0; this._sec(); }
    else if (k === 'bell') this.tell('interact', { id, kind: 'bell', event: 'bell.ring' });   // (ev_bell_cross of chapter 1 crosses)
    else if (k === 'exit') { const x = EXITS.find((q) => q[0] === this.area && q[2] === id); this.tell('exit', { id, to: x[3] }); this.area = x[3]; this.node = x[4]; this._arrive(); }
    else if (k === 'trigger') { this.fired.add(id); if (id === 'bride_enter' && !this.st.state.flags.elsebeth_sent && this.st.state.flags.prop_stone) { this.boss = 1; if (this.st.state.flags.mirrors_lit) for (const b of LIGHTS.bride[2]) this.lit.add(b); } this.tell('trigger', { id, event: TRIGGERS.find((q) => q[2] === id && q[0] === this.area)[3] }); }
    else if (k === 'do') this.tell('interact', { id, kind: 'x', event: HOT.find((q) => q[2] === id && q[0] === this.area)[3] });
    else if (k === 'talk') this.tell('talk', { id: null, talk: id });
    else if (k === 'fight') { this.dead.add(id); this.awake.delete(id); this.tell('group.clear', { group: id }); }
    else if (k === 'light') {
      const [g, q] = Object.entries(LIGHTS).find(([, v]) => v[2].includes(id)), f = this.st.state.flags;
      this.tell('play.light', { id, kind: q[1], group: g });
      if (g === 'chapel' && !f.lantern_found) { if (!f.shutter_n || !f.shutter_s) this.tell('play.blown', { id }); return; }   // (before the lantern no candle holds)
      this.lit.add(id); const n = q[2].filter((x) => this.lit.has(x)).length; this.tell('play.lightCount', { group: g, n }); if (n === q[2].length) this.tell('play.lightClear', { group: g });
    }
    else if (k === 'ring') { for (let i = 1; i <= 7; i++) { this.tell('play.stilled', { id: 's' + i }); if (i === 1) this.tell('play.stilledHit', { id: 's1' }); } this.freed = true; this.tell('play.stilledClear', { group: 'hall' }); }
    else if (k === 'fall') { this.fell++; this.tell('hero.dead', {}); this.tell('hero.respawn', {}); }
    else if (k === 'boss') {
      if (id === 'bind') { this.bound = 1; this.tell('play.bossBind', { id: 'elsebeth' }); } else if (id === 'unbind') { this.bound = 2; this.tell('play.bossUnbind', { id: 'elsebeth' }); }
      else if (id === 'clamp') this.tell('play.bossClamp', { id: 'elsebeth' }); else if (id === 'tie') this.tell('play.tie', { id: 'elsebeth' }); else if (id === 'nobell') this.tell('play.noBell', {});
      else if (id === 'kneel') { this.boss = 2; this.tell('boss.phase', { boss: 'elsebeth', phase: 'kneel' }); } else { this.boss = 3; this.tell('boss.phase', { boss: 'elsebeth', phase: 'sent' }); }
    }
  }
  /** the app is closed and opened again here: the story from its own save, the dead stay dead, the scene raises again what was won (index.js _raiseCleared) */
  reload() {
    const s = JSON.stringify(this.st.save()); this.st = this._st(); this.st.load(JSON.parse(s)); if (JSON.stringify(this.st.save()) !== s) this.warn.push('save -> load -> save is not the same');
    this.log.push(`(reload in ${this.area}/${this.node})`); this.card = false; if (this.boss === 2) this.boss = 1;
    this._arrive(true); for (const g of [...this.dead]) if (GROUPS[g]?.[0] === this.area) this.tell('group.clear', { group: g, again: true });
    if (this.area === 'convent_now') { if (this.boss === 3) this.tell('boss.phase', { boss: 'elsebeth', phase: 'sent', again: true }); for (const [g, q] of Object.entries(LIGHTS)) if (q[2].every((x) => this.lit.has(x))) this.tell('play.lightClear', { group: g, again: true }); if (this.freed) this.tell('play.stilledClear', { group: 'hall', again: true }); }
  }
  run(list) { for (const x of list) { if (x === 'reload') this.reload(); else { if (!this.list().includes(x) && this.list().includes('trigger:bride_enter')) this.act('trigger:bride_enter'); this.act(x); } } return this; }
  get done() { return this.end === 'r2' && !!this.st.state.flags.inn_night_1; }
}

// ───────────────────────── the routes ─────────────────────────
const S_ = (s) => s.trim().split(/\s+/);
const T_FORGE = 'bell:big_bell go:street fight:st_deep talk:edmund.tavern talk:hadwin1.smithy go:church bell:big_bell talk:elise.promise talk:alberto.church';
const T_ROAD = 'go:street exit:to_graveyard go:gate trigger:side_gate fight:side_gate exit:to_rosehill trigger:hill_enter fight:hill_ghosts go:gorge trigger:gorge_edge do:bridge_sign';
const T_HANG = 'bell:hill_bell talk:sister.watch trigger:bridge_mid go:far fight:hill_corpses do:bridge_bell';
const T_GATE = 'go:wall trigger:gate_press fight:gate_corpses talk:agnes.gate';
const T_COURT = 'exit:to_convent talk:agnes.court talk:sister.cart exit:to_rosehill';
const T_BONES = 'go:far bell:bridge_bell trigger:ring_near go:wall fight:wall_bones talk:sera.wall exit:to_convent';
const T_IN = 'trigger:hedge_near light:hedge_court talk:sera.court go:garth trigger:court_enter fight:court_well go:cloister trigger:cloister_enter fight:cloister go:west trigger:corridor_gap go:cloister bell:bell_cloister talk:sister.cat go:west go:middle trigger:grille_near do:night_grille go:ward trigger:ward_burst fight:ward_dead go:middle talk:sister.ward bell:bell_mirrors do:ward_names go:east trigger:corridor_east light:m3 fight:corridor_maids light:m4 go:chapel';
const T_WIND = 'trigger:chapel_enter do:reliquary light:c3 bell:bell_chapel fight:chapel_bats_n fight:chapel_bats_s';
const T_DEEDS = 'do:shutter_n do:shutter_s do:reliquary go:hall talk:sister.young trigger:table_past talk:sister.young talk:sister.table go:rest go:boss do:mirror_prop fight:mirror_maid_past go:rest go:hall go:chapel bell:bell_chapel';
const T_CANDLES = 'do:reliquary light:c1 fight:chapel_weep_1 light:c2 light:c3 light:c4 fight:chapel_weep_2 light:c5 light:c6 light:c7';
const T_HALL = 'go:hall trigger:stilled_enter ring:hall go:rest trigger:door_guard fight:door_guard';
const T_BOSS = 'go:boss trigger:bride_enter boss:clamp fall light:b1 light:b2 fall light:b3 light:b4';
const T_END = 'boss:kneel boss:knell do:anchor_bell do:anchor_bell exit:to_inn do:inn_table do:inn_table';
const door = (can) => (can.playAs ? ' fight:chapel_door ' : ' '), bind = (can) => ' boss:tie' + (can.playAs && can.bind !== false ? ' boss:bind boss:nobell boss:unbind ' : ' ');
const all = (can, o = {}) => S_([o.forge ?? T_FORGE, o.road ?? T_ROAD, o.hang ?? T_HANG, o.gate ?? T_GATE, o.court ?? T_COURT, o.bones ?? T_BONES, o.in ?? T_IN, o.wind ?? T_WIND, o.deeds ?? T_DEEDS, T_CANDLES + door(can), o.hall ?? T_HALL, T_BOSS + bind(can), o.end ?? T_END].join(' '));
/** name -> { pick, steps } (can = what the scene can do) */
export function routes(can) {
  const back = 'go:rest go:hall go:chapel bell:bell_chapel', toBoss = 'go:hall go:rest go:boss';
  return {
    'route A': { steps: all(can) },
    'the wood': { pick: 1, steps: all(can, { hall: `${T_HALL} do:mirror_door go:hall go:chapel bell:bell_chapel ${toBoss} do:mirror_prop ${back} go:hall go:rest` }) },
  };
}
export function strays(can) {
  const toChapelPast = 'go:rest go:hall go:chapel';
  return {
    'the forge skipped, done after the lantern': { steps: all(can, { forge: '', deeds: `${T_DEEDS} go:east go:middle bell:bell_mirrors go:west go:cloister go:garth go:court exit:to_rosehill go:far go:gorge go:lane exit:to_graveyard go:field bell:grave_bell exit:to_eshville go:church bell:big_bell go:street fight:st_deep talk:hadwin1.smithy go:church bell:big_bell go:street exit:to_graveyard go:gate exit:to_rosehill go:gorge bell:hill_bell go:far bell:bridge_bell go:wall exit:to_convent go:garth go:cloister bell:bell_cloister go:west go:middle bell:bell_mirrors go:east go:chapel` }) },
    'past the empty post to the gate': { steps: all(can, { hang: 'bell:hill_bell trigger:bridge_mid go:far go:wall trigger:gate_press go:far fight:hill_corpses do:bridge_bell' }) },
    'home before the gate is held': { steps: all(can, { gate: 'bell:bridge_bell go:wall go:far bell:bridge_bell go:wall trigger:gate_press go:far bell:bridge_bell bell:bridge_bell go:wall fight:gate_corpses' }) },
    'from the gate straight back': { steps: all(can, { court: '' }) },
    'one shutter, then no lantern, then no prop': { steps: all(can, { deeds: `do:shutter_n bell:bell_chapel do:reliquary light:c1 bell:bell_chapel do:shutter_s bell:bell_chapel do:reliquary light:c2 bell:bell_chapel do:reliquary bell:bell_chapel`,
      hall: `${T_HALL} do:mirror_door go:hall go:chapel bell:bell_chapel go:hall trigger:table_past go:rest go:boss do:mirror_prop fight:mirror_maid_past ${toChapelPast} bell:bell_chapel go:hall go:rest` }) },
    'through the hall of 1697 before the lantern is in the glass': { steps: all(can, { deeds: `go:hall trigger:table_past go:rest go:boss go:rest go:hall go:chapel ${T_DEEDS}` }) },
    "after Agnes's ring home by another bell": { steps: all(can, { end: `boss:kneel boss:knell do:anchor_bell ${toChapelPast} bell:bell_chapel go:hall go:rest go:boss do:anchor_bell exit:to_inn do:inn_table` }) },
    'the case asked first, the door asked first, both nights walked twice': { steps: all(can, { wind: `do:reliquary light:c1 trigger:chapel_enter bell:bell_chapel bell:bell_chapel bell:bell_chapel fight:chapel_bats_s fight:chapel_bats_n` }) },
    'the app closed after every room': { steps: all(can).flatMap((x) => (/^(go|bell|exit|fight|light|do|boss|ring)/.test(x) && !/^(light:b[123]|boss:(clamp|kneel|bind|nobell))$/.test(x) ? [x, 'reload'] : [x])).flatMap((x, i, L) => (x === 'reload' && L[i + 1] && /^trigger/.test(L[i + 1]) ? [] : [x])) },
  };
}
/** a player who does whatever comes for a while (0-1500 actions, some of them long held back, the app closed now and then), then looks for the end: whatever he has not tried since the
 *  last change, else the way he has gone least. No hint of the route anywhere in it. -> the walk (w.done = he got to the end; w.wild = where the looking began) */
export function wander(S, createStory, from, area, node, can, seed, cap = 6000) {
  let s = (seed * 2654435761) >>> 0; const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const w = new Walk(S, createStory, from, area, node, { can, pick: (c) => Math.floor(R() * c.length) }), shy = new Map(), n = new Map(), move = (x) => /^(go|bell|exit)/.test(x);
  w.wild = Math.floor(R() * 1500);
  for (w.steps = 0; w.steps < w.wild && !w.done; w.steps++) {
    if (R() < 0.01) { w.reload(); continue; }
    const L = w.list(); const wt = L.map((x) => { if (!shy.has(x)) shy.set(x, R() < 0.25 ? 0.02 : 1); return shy.get(x) * (move(x) ? 1 : 3) / (1 + (n.get(w.area + w.node + x) ?? 0) * (move(x) ? 0.6 : 1)); }), sum = wt.reduce((a, b) => a + b, 0);
    let r = R() * sum, i = 0; while (i < L.length - 1 && (r -= wt[i]) > 0) i++;
    const k = w.area + w.node + L[i]; n.set(k, (n.get(k) ?? 0) + 1); w.act(L[i]);
  }
  w.from = `${w.area} / ${w.node}, objective ${w.st.state.objective}`;
  const tried = new Set(), way = new Map(); let was = w.finished.size + w.dead.size + w.lit.size;
  for (; w.steps < cap && !w.done; w.steps++) {
    const now_ = w.finished.size + w.dead.size + w.lit.size; if (now_ !== was) { was = now_; tried.clear(); way.clear(); }
    const L = w.list(), k = (x) => w.area + w.node + x, D = L.filter((x) => !move(x) && !tried.has(k(x)));
    let x; if (D.length) { x = D[Math.floor(R() * D.length)]; tried.add(k(x)); } else { const M = L.filter(move); let best = 1e9; for (const m of M) { const v = (way.get(k(m)) ?? 0) + R() * 0.5; if (v < best) { best = v; x = m; } } if (!x) break; way.set(k(x), (way.get(k(x)) ?? 0) + 1); }
    w.act(x);
  }
  return w;
}
/** what there is of chapter 5 to be walked, in one line (story_check --piece 4) */
export function chapter5(EVENTS) {
  const n = EVENTS.filter((e) => e.id.startsWith('ev6_')).length;
  return n ? `chapter 5 「5장 — 새벽의 서약」: ${n} sequences checked, NOT WALKED: there is no walk of it yet (tools/v2/story_walk4.mjs)` : 'chapter 5 「5장 — 새벽의 서약」: NOTHING TO TEST YET - src/v2/data/p4_events.js has no sequence; chapter 2 was walked in the tables of piece 4';
}
