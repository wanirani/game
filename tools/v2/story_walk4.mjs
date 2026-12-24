// Chapter 5 (docs/v2/PIECE4.md) walked in Node, after the manner of story_walk2.mjs: the rooms, bells, exits, fights and movers of sheet 4, 5 and 9 as a small model of the world, the real tables and the
// real runner on top. An action that is not there to be done is an error.
//   node tools/v2/story_walk4.mjs [--story] [--cut] [--old] [--bran-bells] [--verbose]
//     (nothing)      the main road (cut and full version), the save shapes of 11.1, the strays, and the search: from every state that can be reached the card r4 can still be reached
//     --story        prints the main road with its words (who, what, minute), to be read as a story; with --cut the version without Bran played
//     --old          the search goes through the graveyard, the hill, the convent and the crypt as well (slow; nothing of chapter 5 listens there)
// Exports: Walk4, routes4, strays4, starts4 (the four save shapes), search4, answers4, PRESS4. can = { playAs, armour, 'playAs.bran' }.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Walk, routes } from './story_walk2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const F = (f) => (w) => !!w.st.state.flags[f], N = (f) => (w) => !w.st.state.flags[f], D = (id) => (w) => w.st.isDone(id), ND = (id) => (w) => !w.st.isDone(id), open = () => true;
const and = (...L) => (w) => L.every((f) => f(w)), or = (...L) => (w) => L.some((f) => f(w));
const past = (w) => w.area.endsWith('_past'), now = (w) => !past(w), kael = (w) => w.st.state.hero === 'kael';
// a guard for the bell and the way to the yard of the night of 1697 (exits and interact `shutIf`, sheet 9)
const pastDoor = and(F('p4_clasp_set'), or(ND('ev6_chain_talk'), D('ev6_let_go')));
// from, to, when (both ways unless `one`)
const EDGES = {
  west: [['road', 'ranch', (w) => past(w) || w.lit.has('fog_1')], ['ranch', 'yard', open], ['yard', 'far', F('p4_slab_over')]],
  forge: [['guard', 'hub', (w) => past(w) || F('p4_hall_thaw')(w)], ['hub', 'sidegate', open], ['hub', 'furnace', past],
    ['sidegate', 'scale', and(now, F('p4_rolf_sent'))], ['scale', 'rail', and(now, F('p4_scale_open'))], ['rail', 'hub', now, 'one'], ['hub', 'rail', and(now, F('p4_chain_cut'), kael), 'one'],   // (up again only by the whip ring: Bran has no whip)
    ['rail', 'corridor', and(now, F('p4_chain_cut'))], ['corridor', 'cooling', and(now, F('p4_corridor_out'))], ['cooling', 'rail', and(now, F('p4_cool_open'))],
    ['cooling', 'furnace', now, 'one'], ['furnace', 'cooling', and(now, or(F('p4_gareth_sent'), N('p4_corridor_out'))), 'one']],
};
const SECTION = { road: 'road', ranch: 'ranch', yard: 'yard', far: 'yard', guard: 'guard', hub: 'hub', sidegate: 'sidegate', scale: 'scale', rail: 'rail', corridor: 'corridor', cooling: 'cooling', furnace: 'furnace' };
const SPAWN = { west: { default: 'road', from_eshville: 'road', bell: 'ranch', yard: 'yard', from_forge: 'far' }, forge: { default: 'guard', stair: 'guard', bell: 'hub', rail: 'rail', cooling: 'cooling', anchor: 'furnace' } };
// bell, node, when it can be rung
const BELLS = { west: [['ranch_bell', 'ranch', open], ['yard_bell', 'yard', open]], forge: [['hub_bell', 'hub', (w) => (past(w) ? pastDoor(w) : w.st.isDone('ev6_gate_clear'))]] };
// area, node, exit id, to, node there, when
const EXITS = [
  ['eshville_now', 'street', 'to_west', 'west_now', 'road', F('p4_pot_given')], ['eshville_past', 'street', 'to_west', 'west_past', 'road', F('p4_pot_given')],
  ['west_now', 'road', 'to_eshville', 'eshville_now', 'street', open], ['west_past', 'road', 'to_eshville', 'eshville_past', 'street', open],
  ['west_now', 'far', 'to_forge', 'forge_now', 'guard', open], ['west_past', 'far', 'to_forge', 'forge_past', 'guard', D('ev6_gate_clear')],
  ['forge_now', 'guard', 'to_yard', 'west_now', 'far', open], ['forge_past', 'guard', 'to_yard', 'west_past', 'far', pastDoor],
];
const TRIGGERS = [
  ['west_now', 'road', 'ghosts_near', 'road.ghosts', (w) => w.lit.has('fog_1')], ['west_now', 'ranch', 'chain_near', 'ranch.chain'], ['west_now', 'yard', 'ditch_near', 'yard.ditch'], ['west_past', 'ranch', 'cart_near', 'cart.near'], ['west_past', 'yard', 'slab_near', 'slab.near'],
  ['forge_now', 'guard', 'rolf_near', 'post.rolf'], ['forge_now', 'guard', 'fire_near', 'fire.still'], ['forge_past', 'hub', 'stair_top', 'stair.down'],
  ['forge_now', 'corridor', 'voice_1', 'fire.voice1'], ['forge_now', 'corridor', 'loren_near', 'post.loren'], ['forge_now', 'corridor', 'markus_near', 'post.markus'], ['forge_now', 'corridor', 'fire_last', 'fire.last'], ['forge_now', 'corridor', 'fire_end', 'fire.end'],
  ['inn_now', 'room', 'bran_post', 'inn.post'],
];
const HOT = [['west_now', 'far', 'fort_wall', 'sign.wall'], ['forge_now', 'guard', 'roster', 'sign.roster'], ['forge_now', 'furnace', 'anchor_forge', 'anchor.forge', N('p4_forge_rung')], ['forge_past', 'furnace', 'anchor_forge', 'anchor.forge', N('p4_forge_rung')],
  ['forge_past', 'furnace', 'oath_answer', 'oath.answer', (w) => w.st.state.actors['forge_past/oath_answer'] === 'show'], ['forge_now', 'furnace', 'osvin_stone', 'sign.osvin', F('p4_osvin_rung')], ['eshville_past', 'street', 'tavern', 'door.tavern']];
const TALK = [['eshville_now', 'street', 'hadwin.smithy.now'], ['eshville_past', 'street', 'smith_son.smithy', F('p4_open')], ['eshville_now', 'street', 'bran.village', F('p4_inn_night_2')], ['inn_now', 'room', 'bran.inn', and(F('p4_hammer_home'), N('p4_inn_night_2'))],
  ['west_now', 'ranch', 'greta.ranch', N('p4_bran_joined')], ['west_now', 'road', 'sera.road', F('p4_bran_joined')], ['west_past', 'ranch', 'carter.ranch', N('p4_slab_over')], ['west_past', 'yard', 'carter.ranch', F('p4_slab_over')], ['west_past', 'yard', 'osvin.yard', N('p4_slab_over')],
  ['forge_past', 'sidegate', 'osvin.gate', and(F('p4_slab_over'), N('p4_seat_stone'))], ['forge_past', 'furnace', 'osvin.forge', F('p4_seat_stone')], ['forge_past', 'furnace', 'hadwin1.forge', N('p4_chain_cut')],
  ['forge_now', 'sidegate', 'bran.gate', N('p4_bran_free')], ['forge_now', 'cooling', 'bran.cooling', and(F('p4_corridor_out'), N('p4_gareth_sent'))]];
// group: area, node, the sequence that wakes it (woken once, it wakes by sight on every return: storyhost.js _stirred), stands while
const GROUPS = {
  road_bones: ['west_now', 'road', 'ev6_fog'], road_ghosts: ['west_now', 'road', 'ev6_road_ghosts'], ranch_chain: ['west_now', 'ranch', 'ev6_chain_first'], cart_corpses: ['west_past', 'ranch', 'ev6_cart'], yard_smiths: ['west_now', 'far', 'ev6_yard_now'],
  gate_rush: ['forge_now', 'sidegate', 'ev6_gate'], side_dead: ['forge_past', 'sidegate', 'ev6_side_past'], stair_armor: ['forge_past', 'hub', 'ev6_stair'], forge_dead: ['forge_past', 'furnace', 'ev6_heat_1'], coal_bones: ['forge_now', 'sidegate', 'ev6_bran_seat'],
  gap_bats: ['forge_now', 'hub', 'ev6_breathes'], corridor_bones: ['forge_now', 'corridor', 'ev6_voice_1'], fire_bones: ['forge_now', 'corridor', 'ev6_dawn', N('p4_corridor_out')], door_dead: ['forge_past', 'furnace', 'ev6_anchor_past'], road_dead: ['west_now', 'road', 'ev6_road_dead'],
};
// a brother: node, the sequence that wakes him, his group, the flag of his relief
const KNIGHTS = { rolf: ['guard', 'ev6_rolf_2', 'rolf_again', 'p4_rolf_sent'], ian: ['scale', 'ev6_scale', 'post_twins', 'p4_ian_sent'], dit: ['scale', 'ev6_scale', 'post_twins', 'p4_dit_sent'], bern: ['rail', 'ev6_rail', 'post_bern', 'p4_bern_sent'], loren: ['corridor', 'ev6_loren', 'post_loren', 'p4_loren_sent'], markus: ['corridor', 'ev6_markus', 'post_markus', 'p4_markus_sent'] };
const NEW = ['captain', 'chain_waves', 'post_rolf', ...Object.keys(GROUPS), ...Object.values(KNIGHTS).map((q) => q[2])];
/** the presses of sheet 10.2: at most ONE sequence may answer each of them, in every state: [area, node, event name, data] */
export const PRESS4 = [
  ['eshville_now', 'street', 'interact', { event: 'shop.smithy' }], ['inn_now', 'room', 'interact', { event: 'inn.table' }], ['forge_now', 'furnace', 'interact', { event: 'anchor.forge' }], ['forge_past', 'furnace', 'interact', { event: 'anchor.forge' }],
  ['eshville_now', 'church', 'talk', { talk: 'elise.promise' }], ['eshville_now', 'church', 'talk', { talk: 'alberto.church' }], ...TALK.map(([a, n, talk]) => [a, n, 'talk', { talk }]),
];
/** the sequences that would answer this event now (run.js dispatch, read from outside). mute(id) = count it even when it has been told: the search does not remember whether it was */
export function answers4(w, on, d, mute) {
  const L = (w.S._byOn ??= new Map()); if (!L.size) for (const e of w.S.EVENTS) if (e.on) { if (!L.has(e.on)) L.set(e.on, []); L.get(e.on).push(e); }
  return (L.get(on) ?? []).filter((e) => !(e.once !== false && w.st.isDone(e.id) && !mute?.(e.id)) && Object.entries(e.match ?? {}).every(([k, v]) => d[k] === v) && w.st.test(e.if, e.ifAny)).map((e) => e.id);
}

export class Walk4 extends Walk {
  base() { return this.area.replace(/_(now|past)$/, ''); }
  mine() { return this.base() === 'west' || this.base() === 'forge'; }
  _api() {
    const w = this, api = super._api(), old = api.wakeGroup;
    const line = (k, t) => { if (w.o.tape) w.o.tape.push([k, t, w.st.running]); };
    return Object.assign(api, {
      wakeGroup(g) { if (!NEW.includes(g)) { old(g); return; } const q = GROUPS[g]; if (q && q[0] !== w.area) w.warn.push(`group ${g} is woken in ${w.area}`); },
      gotoArea(id, sp) { const b = id.replace(/_(now|past)$/, ''), m = SPAWN[b]; if (m && !m[sp ?? 'default']) w.warn.push(`${id} has no spawn ${sp}`); w.go = [id, m ? m[sp ?? 'default'] : b === 'inn' ? 'room' : 'street']; },
      showDialog(d) { w.said.add(d.text); line(d.name || '해설', d.text); if (d.choices) { const k = w.o.pick ? w.o.pick(d.choices) : 0; line('선택', d.choices.join(' / ')); d.onChoice(k); } else d.onDone(); },
      toast(t) { w.said.add(t); line('알림', t); }, prompt(t) { if (t) line('배움', t); }, banner(k, a, b) { line('이름판', `${a ?? ''}${b ? ' · ' + b : ''}`); }, letter(...a) { line('종 편지', a.filter((x) => typeof x === 'string').join(' ')); }, chronicle(e) { line('연대기', e?.title ?? e); },
      objective(t, id) { w.objectives.push(id ?? t); line('할 일', t); }, camera(s, n, done) { if (s) { w.shots.push(s); line('화면', `[${s}]`); } done?.(); },
      onItem(id) { (w.itemsSeen ??= new Set()).add(id); }, hold(o, done) { done?.(); }, heldBy() {}, reliefTell(o, done) { done?.(); }, callLevel(n, who) { if (who) (w.lvs ??= {})[who] = n; else w.level = n; },
    });
  }
  _sec(force) { if (!this.mine()) { super._sec(force); return; } const s = SECTION[this.node]; if (force || s !== this.sec) { this.sec = s; this._in(); this.tell('section.enter', { id: s }); this._after(); } }
  /** he steps into a room: what the host and the rules set up there before the story hears of it */
  _in() { this.stroke = 0; this.heat = 0; if (!(this.area === 'forge_now' && this.node === 'furnace')) this.boss = 0; }
  /** and after it: the captain is awake (ch.boss: woken again by the door once ev6_captain is told; a kneeling one still kneels) */
  _after() { const f = this.st.state.flags; if (this.area === 'forge_now' && this.node === 'furnace' && this.st.isDone('ev6_captain') && !f.p4_gareth_sent && !this.boss) this.boss = f.p4_gareth_knelt ? 4 : this.st.state.hero === 'bran' ? 3 : 1; }
  awakeOf(g) { const q = GROUPS[g]; return !this.dead.has(g) && this.st.isDone(q[2]) && (!q[3] || q[3](this)); }
  list() {
    const a = this.area, n = this.node, f = this.st.state.flags, L = this.mine() ? [] : super.list().filter((x) => !(f.p4_open && /^talk:(hadwin1\.smithy|edmund\.tavern)$/.test(x)) && !/^(fight|light|ring|trigger):/.test(x)), done = (id) => this.st.isDone(id), b = this.base(), bran = this.st.state.hero === 'bran', bells = !bran || this.o.branBells;
    if (!bells) for (let i = L.length - 1; i >= 0; i--) if (L[i].startsWith('bell:')) L.splice(i, 1);
    if (this.mine()) {
      for (const [x, y, ok, one] of EDGES[b]) { if (x === n && ok(this)) L.push('go:' + y); if (y === n && !one && ok(this)) L.push('go:' + x); }
      if (bells && !this.boss) for (const [id, at, ok] of BELLS[b] ?? []) if (at === n && ok(this)) L.push('bell:' + id);
    }
    for (const [ar, at, id, , , ok] of EXITS) if (ar === a && at === n && ok(this)) L.push('exit:' + id);
    if (bells && !this.boss) for (const m of this.S.MAP.bells) if (this._atBell(m) && this.st.test(m.awake)) { for (const q of this.S.MAP.bells) if (q !== m && this.st.test(q.awake) && this._bellNode(q)) L.push('map:' + q.id); }
    for (const [ar, at, id, , ok] of TRIGGERS) if (ar === a && at === n && (!ok || ok(this))) L.push('trigger:' + id);
    for (const [ar, at, id, , ok] of HOT) if (ar === a && at === n && (!ok || ok(this)) && !(id === 'anchor_forge' && (this.boss || !bells))) L.push('do:' + id);
    for (const [ar, at, k, ok] of TALK) if (ar === a && at === n && (!ok || ok(this))) L.push('talk:' + k);
    for (const [g, q] of Object.entries(GROUPS)) if (q[0] === a && q[1] === n && this.awakeOf(g)) L.push('fight:' + g);
    if (a === 'west_now' && n === 'road' && !this.lit.has('fog_1')) L.push('light:fog_1');
    if (a === 'west_past' && n === 'yard' && done('ev6_slab_ready') && !f.p4_slab_over) L.push('lean:slab');
    if (a === 'forge_past' && n === 'sidegate' && done('ev6_side_clear') && !f.p4_seat_stone) L.push('lean:seat');
    if (a === 'forge_past' && n === 'furnace' && done('ev6_smith') && !f.p4_clasp_set) L.push('heat:clasp');
    if (a === 'forge_past' && n === 'furnace' && done('ev6_chain_talk') && !f.p4_chain_cut) L.push('stroke:chain');
    if (a === 'forge_now') {
      if (n === 'guard' && !f.p4_hall_thaw) L.push('thaw:r1');
      if (n === 'guard' && done('ev6_rolf') && !f.p4_seat_stone && !this.back) L.push('fight:post_rolf');
      if (f.p4_bran_free) for (const [id, [at, wake, , flag]] of Object.entries(KNIGHTS)) if (at === n && done(wake) && !this.dead.has('k_' + id) && !f[flag]) L.push('relief:' + id);
      if (n === 'scale' && done('ev6_scale_clear') && !f.p4_scale_open) L.push('plates:scale');
      if (n === 'cooling' && f.p4_corridor_out && !f.p4_cool_open) L.push('ally:cool_door');
      if (n === 'furnace' && this.boss) { if (this.boss < 4) L.push('boss:clasp', 'fall'); L.push(['', 'boss:two', 'boss:three', 'boss:kneel', 'boss:knell'][this.boss]); }
    }
    return L;
  }
  _bellNode(m) { const area = (m.area ?? m.place) + '_' + (past(this) ? 'past' : 'now'), b = m.area ?? m.place; const node = { big_bell: 'church', road_bell: 'field', hill_bell: 'gorge', bridge_bell: 'far', ranch_bell: 'ranch', yard_bell: 'yard' }[m.id]; return node && (this.o.old !== false || !/graveyard|rosehill/.test(b)) ? [area, node] : null; }
  _atBell(m) { const q = this._bellNode(m); return !!q && q[0] === this.area && q[1] === this.node; }
  act(name) {
    const L = this.o.search ? null : this.list(); if (L && !L.includes(name)) throw new Error(`"${name}" cannot be done in ${this.area} / ${this.node} (there: ${L.join(' ')})`);
    const [k, id] = name.split(':'), line = () => this.log.push(`${this.area}/${this.node} ${name}`);
    if (this.o.tape) this.o.tape.push(['>', `${this.area} / ${this.node}: ${name}`, null]);
    if (k === 'map') { line(); const [area, node] = this._bellNode(this.S.MAP.bells.find((q) => q.id === id)); this.area = area; this.node = node; this._arrive(); return; }
    if (k === 'exit' && EXITS.some((q) => q[0] === this.area && q[2] === id)) { line(); const x = EXITS.find((q) => q[0] === this.area && q[2] === id); this.tell('exit', { id, to: x[3] }); this.area = x[3]; this.node = x[4]; this._arrive(); return; }
    const t = k === 'trigger' && TRIGGERS.find((q) => q[0] === this.area && q[2] === id); if (t) { line(); this.tell('trigger', { id, event: t[3] }); return; }
    const h = k === 'do' && HOT.find((q) => q[0] === this.area && q[2] === id); if (h) { line(); this.tell('interact', { id, kind: 'x', event: h[3] }); this._after(); return; }
    if (k === 'talk') { line(); this.tell('talk', { id: null, talk: id }); return; }
    if (!this.mine()) { super.act(name); return; }
    line();
    if (k === 'go') { this.node = id; this._sec(); }
    else if (k === 'bell') this.tell('interact', { id, kind: 'bell', event: 'bell.ring' });
    else if (k === 'light') { this.lit.add(id); this.tell('play.light', { id, kind: 'fog', group: 'road' }); }
    else if (k === 'lean') this.tell('play.lean', { id });
    else if (k === 'thaw') this.tell('play.thaw', { id });
    else if (k === 'plates') this.tell('play.plates', { id });
    else if (k === 'ally') this.tell('play.ally', { who: 'bran', how: 'sun', id });
    else if (k === 'heat') this.tell('play.heat', { id, n: ++this.heat });
    else if (k === 'stroke') this.tell('play.stroke', { id, n: ++this.stroke });
    else if (k === 'fight' && id === 'post_rolf') { this.back = true; this.tell('play.backToPost', { id: 'rolf' }); }
    else if (k === 'fight') { this.dead.add(id); this.tell('group.clear', { group: id }); }
    else if (k === 'relief') { this._down(id); this.tell('play.relief', { id }); }
    else if (k === 'fall') { this.tell('hero.dead', {}); this.node = 'cooling'; this._sec(true); this.tell('hero.respawn', {}); }
    else if (k === 'boss') {
      if (id === 'clasp') this.tell('play.clasp', { id: 'gareth', n: 1 });
      else { this.boss++; const phase = { two: 2, three: 3, kneel: 'kneel', knell: 'sent' }[id]; if (id === 'knell') this.boss = 0; this.tell('boss.phase', { boss: 'gareth', phase }); }
    } else throw new Error('no such act: ' + name);
  }
  /** a relieved brother is a dead one in the rules' memory; the last of a group clears it */
  _down(id) { this.dead.add('k_' + id); const g = KNIGHTS[id][2]; if (Object.entries(KNIGHTS).every(([k, q]) => q[2] !== g || this.dead.has('k_' + k))) this.tell('group.clear', { group: g }); }
  /** closed and opened again here. cut = the app died in the middle of what this act had started: the world remembers the act, the story does not */
  reload(cut) {
    const s = JSON.stringify(this.st.save());
    if (cut) { const [k, id] = cut.split(':'); if (k === 'fight') this.dead.add(id); if (k === 'relief') { this.dead.add('k_' + id); } if (k === 'light') this.lit.add(id); }
    this.st = this._st(); this.st.load(JSON.parse(s)); if (JSON.stringify(this.st.save()) !== s) this.warn.push('save -> load -> save is not the same');
    this.log.push(`(reload in ${this.area}/${this.node}${cut ? ', cut off in ' + cut : ''})`); this.card = false; this.boss = 0; this.stroke = 0; this.heat = 0;
    this._arrive(true); if (!this.mine()) return;
    for (const g of [...this.dead]) if (GROUPS[g]?.[0] === this.area) this.tell('group.clear', { group: g, again: true });
    if (this.area === 'forge_now') {
      for (const g of new Set(Object.values(KNIGHTS).map((q) => q[2]))) if (Object.entries(KNIGHTS).every(([k, q]) => q[2] !== g || this.dead.has('k_' + k))) this.tell('group.clear', { group: g, again: true });
      if (this.o.raise !== false) for (const [id, q] of Object.entries(KNIGHTS)) if (this.dead.has('k_' + id) && !this.st.state.flags[q[3]]) this.tell('play.relief', { id, again: true });   // (host: a brother who lies empty and whose flag does not stand is told again)
    }
  }
  run(list) { for (const x of list) { if (x === 'reload') this.reload(); else if (x.startsWith('cut:')) this.reload(x.slice(4)); else this.act(x); } return this; }
  get done() { return this.end === 'r4' && !!this.st.state.flags.p4_inn_night_2; }
}

// ───────────────────────── the road ─────────────────────────
const S_ = (s) => s.trim().split(/\s+/).filter(Boolean);
const R_TOWN = 'do:smithy exit:to_west';
const R_WEST = 'light:fog_1 fight:road_bones trigger:ghosts_near fight:road_ghosts go:ranch trigger:chain_near fight:ranch_chain go:yard trigger:ditch_near';
const R_X1 = 'bell:yard_bell go:ranch trigger:cart_near fight:cart_corpses go:yard trigger:slab_near lean:slab bell:yard_bell';
const R_YARD = 'go:far fight:yard_smiths do:fort_wall exit:to_forge';
const R_GUARD = 'trigger:rolf_near fight:post_rolf do:roster trigger:fire_near thaw:r1 go:hub go:sidegate fight:gate_rush go:hub';
const R_X2 = 'bell:hub_bell go:sidegate fight:side_dead lean:seat go:hub trigger:stair_top fight:stair_armor go:furnace heat:clasp fight:forge_dead heat:clasp heat:clasp go:hub bell:hub_bell';
const R_BRAN = 'go:sidegate fight:coal_bones go:hub go:guard trigger:rolf_near relief:rolf go:hub go:sidegate go:scale';
const R_TWINS = 'relief:ian relief:dit plates:scale go:rail relief:bern go:hub';
const R_X3 = 'bell:hub_bell go:furnace stroke:chain stroke:chain stroke:chain go:hub bell:hub_bell';
const R_FIRE = 'fight:gap_bats go:rail go:corridor trigger:voice_1 fight:corridor_bones trigger:loren_near relief:loren trigger:markus_near relief:markus trigger:fire_last';
const R_COOL = 'trigger:fire_end go:cooling ally:cool_door go:furnace';
const R_BOSS = 'boss:clasp boss:two boss:three boss:kneel boss:knell';
const R_X4A = 'do:anchor_forge fight:door_dead do:oath_answer', R_X4B = 'do:anchor_forge';
const R_HOME = 'go:road fight:road_dead exit:to_eshville do:smithy exit:to_inn do:inn_table trigger:bran_post';
const all = (can, o = {}) => S_([o.town ?? R_TOWN, o.west ?? R_WEST, o.x1 ?? R_X1, o.yard ?? R_YARD, o.guard ?? R_GUARD, o.x2 ?? R_X2, o.bran ?? R_BRAN, o.twins ?? R_TWINS, o.x3 ?? R_X3, o.fire ?? (R_FIRE + (can['playAs.bran'] ? ' fight:fire_bones' : '')), o.cool ?? R_COOL, o.boss ?? R_BOSS, o.x4a ?? R_X4A, o.x4b ?? R_X4B, o.home ?? R_HOME].join(' '));
const FROM = { a: 'exit:to_eshville go:street', c: 'go:street' };
/** the main road, from the inn (the shape a) -> name -> { steps } */
export function routes4(can) { return { 'main road': { steps: [...S_('exit:to_eshville'), ...all(can)] } }; }
export function strays4(can) {
  const go = (o) => [...S_('exit:to_eshville'), ...all(can, o)];
  const L = {
    'into 1697 before anything was told': { steps: go({ town: `go:church bell:big_bell go:street talk:smith_son.smithy do:tavern go:church bell:big_bell talk:elise.promise talk:alberto.church go:street talk:hadwin.smithy.now do:smithy talk:hadwin.smithy.now exit:to_west` }) },
    'over the slab country by the ranch bell first': { steps: go({ x1: 'go:ranch bell:ranch_bell trigger:cart_near talk:carter.ranch go:yard trigger:slab_near talk:osvin.yard bell:yard_bell trigger:ditch_near go:ranch bell:ranch_bell trigger:cart_near fight:cart_corpses bell:ranch_bell go:yard bell:yard_bell trigger:slab_near lean:slab go:ranch bell:ranch_bell go:yard' }) },
    'home by another bell after the stone': { steps: go({ x2: R_X2.replace(/go:hub bell:hub_bell$/, 'go:hub go:guard exit:to_yard go:yard bell:yard_bell go:far exit:to_forge go:hub') }) },
    'home by the west after the chain': { steps: go({ x3: R_X3.replace(/go:hub bell:hub_bell$/, 'go:hub go:guard exit:to_yard go:yard go:ranch go:road exit:to_eshville talk:smith_son.smithy go:church bell:big_bell go:street exit:to_west go:ranch go:yard go:far exit:to_forge go:hub') }) },
    'the map at the open moments': { steps: go({ west: `${R_WEST} go:ranch map:big_bell go:street exit:to_west go:ranch go:yard`, x1: `bell:yard_bell map:big_bell go:street talk:smith_son.smithy go:church map:ranch_bell trigger:cart_near fight:cart_corpses bell:ranch_bell map:yard_bell bell:yard_bell trigger:slab_near lean:slab map:big_bell bell:big_bell map:yard_bell`,
      home: 'map:big_bell go:street do:smithy exit:to_inn do:inn_table trigger:bran_post' }) },
    'past every fight that does not hold him': { steps: go({ west: 'light:fog_1 go:ranch go:yard', yard: 'go:far exit:to_forge', guard: 'thaw:r1 go:hub go:sidegate fight:gate_rush go:hub', x2: 'bell:hub_bell go:sidegate fight:side_dead lean:seat go:hub go:furnace heat:clasp heat:clasp heat:clasp go:hub bell:hub_bell', bran: 'go:guard trigger:rolf_near go:hub go:sidegate go:hub go:guard trigger:rolf_near relief:rolf go:hub go:sidegate go:scale',
      twins: 'relief:dit relief:ian plates:scale go:rail relief:bern go:hub', fire: 'go:rail go:corridor trigger:fire_end trigger:markus_near relief:markus trigger:fire_end trigger:loren_near relief:loren', cool: 'trigger:fire_end go:cooling go:furnace', home: 'go:road exit:to_eshville do:smithy exit:to_inn do:inn_table trigger:bran_post' }) },
    'down the stair before the stone': { steps: go({ x2: `bell:hub_bell trigger:stair_top go:furnace do:anchor_forge talk:hadwin1.forge go:hub ${R_X2.slice('bell:hub_bell '.length)}` }) },
    'the chain scene left and entered again': { steps: go({ x3: 'bell:hub_bell go:furnace stroke:chain go:hub go:sidegate go:hub go:furnace stroke:chain stroke:chain go:hub go:furnace reload stroke:chain stroke:chain stroke:chain go:hub bell:hub_bell' }) },
    'a load between the two halves of the oath': { steps: go({ x4a: 'do:anchor_forge reload fight:door_dead reload do:anchor_forge reload', x4b: 'do:anchor_forge' }) },
    'four falls before the captain': { steps: go({ boss: 'fall go:furnace boss:clasp boss:two fall go:furnace boss:two boss:three fall go:furnace ' + (can['playAs.bran'] ? '' : 'boss:two boss:three ') + 'reload ' + (can['playAs.bran'] ? '' : 'boss:two boss:three ') + 'boss:kneel reload boss:knell' }) },
    'every scene cut off by a closed app': { steps: all(can).flatMap((x, i) => (/^(fight|relief|light)/.test(x) && x !== 'fight:post_rolf' ? ['cut:' + x, ...(/forge_dead/.test(x) ? ['heat:clasp'] : [])] : [x])), pre: S_('exit:to_eshville') },
    'everybody spoken to, every sign read twice': { steps: go({ guard: R_GUARD.replace('do:roster', 'do:roster do:roster').replace('go:sidegate fight', 'go:sidegate talk:bran.gate fight'), x1: R_X1.replace('trigger:cart_near', 'talk:greta.ranch bell:ranch_bell talk:carter.ranch trigger:cart_near').replace('bell:yard_bell go:ranch', 'bell:yard_bell talk:osvin.yard bell:yard_bell go:ranch'),
      x2: R_X2.replace('lean:seat', 'talk:osvin.gate lean:seat').replace('heat:clasp fight', 'talk:osvin.forge talk:hadwin1.forge heat:clasp fight'), boss: `fall talk:bran.cooling go:furnace ${R_BOSS}`, home: 'go:road talk:sera.road fight:road_dead go:ranch go:yard go:far exit:to_forge go:hub go:sidegate go:scale go:rail go:corridor go:cooling go:furnace do:osvin_stone do:osvin_stone go:cooling go:rail go:hub go:guard exit:to_yard go:yard go:ranch go:road exit:to_eshville talk:hadwin.smithy.now do:smithy exit:to_inn talk:bran.inn do:inn_table trigger:bran_post do:inn_table exit:to_eshville talk:bran.village do:smithy' }) },
    'the app closed after every step': { steps: go({}).flatMap((x) => (/^(heat|stroke|boss)/.test(x) ? [x] : [x, 'reload', ...(/forge_dead/.test(x) ? ['heat:clasp'] : [])])) },
  };
  for (const r of Object.values(L)) if (r.pre) { r.steps = [...r.pre, ...r.steps]; delete r.pre; }
  return L;
}

/** the state a player has at the end of chapter 4, walked there with the tables of piece 4 from the save of a finished chapter 1. grip = he had the grip forged */
export function chapter4End(S, createStory, grip = true) {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/v2/fixtures/saves_p2/b_dismissed.json'), 'utf8')).save.story, can = { playAs: true, armour: true };
  const w = new Walk(S, createStory, { ...base, area: 'eshville_now', era: 'now' }, 'eshville_now', 'church', { can }), L = routes(can)['route A'].steps;
  w.run(grip ? L : L.slice(L.indexOf('exit:to_graveyard') - 1)); if (!w.done || w.warn.length) throw new Error('chapter 4 did not end: ' + (w.warn[0] ?? w.area)); return JSON.parse(JSON.stringify(w.st.save()));
}
/** the four shapes of 11.1 (d in five places): name -> { area, node, steps before the road } */
export function starts4() {
  return {
    'a card r2 just closed': ['inn_now', 'room', S_('exit:to_eshville'), true], 'b loaded in the inn': ['inn_now', 'room', S_('exit:to_eshville')], 'c in Eshville tonight': ['eshville_now', 'church', S_('go:street')],
    'd on the hill': ['rosehill_now', 'far', S_('map:big_bell go:street')], 'd in the crypt': ['ossuary_now', 'oss', S_('exit:to_graveyard exit:to_eshville')], 'd in the convent of 1697': ['convent_past', 'chapel', S_('bell:bell_chapel go:east go:middle bell:bell_mirrors go:west go:cloister go:garth go:court exit:to_rosehill go:far map:big_bell bell:big_bell go:street')],
    'd in Eshville of 1697': ['eshville_past', 'church', S_('bell:big_bell go:street')], 'd in the graveyard of 1697': ['graveyard_past', 'field', S_('map:big_bell bell:big_bell go:street')],
  };
}

// ───────────────────────── the search ─────────────────────────
/** what of the story can change what can be done: sequences that set, give, wake or are asked for by one that does (found from the tables, to the end). Words, pictures and signs alone change nothing */
function weight(S) {
  const model = [EDGES, BELLS, EXITS, HOT, GROUPS, KNIGHTS].length && ['ev6_gate_clear', 'ev6_chain_talk', 'ev6_let_go', 'ev6_slab_ready', 'ev6_side_clear', 'ev6_smith', 'ev6_scale_clear', 'ev6_captain'];   // (asked for by the model above: D(...), done(...))
  const ids = new Set(model), asks = (x) => [...JSON.stringify(x ?? '').matchAll(/!?done:(\w+)/g)].map((m) => m[1]), acts = (L, out = []) => { for (const s of L ?? []) { out.push(s); if (s[0] === 'if') { acts(s[2], out); acts(s[3], out); } } return out; };
  for (const x of asks(S.MAP.bells)) if (x.startsWith('ev6_')) ids.add(x);
  const knights = Object.values(KNIGHTS).map((q) => q[2]), heavy = (e) => acts(e.steps).some((s) => (['setFlag', 'clearFlag'].includes(s[0]) && s[1] !== 'pending_change') || ['give', 'take', 'playAs', 'gotoArea', 'end', 'showActor'].includes(s[0]) || (s[0] === 'run' && ids.has(s[1])) || (s[0] === 'wakeGroup' && (['chain_waves', 'captain', ...knights].includes(s[1]) || S.EVENTS.some((q) => q.on === 'group.clear' && q.match.group === s[1] && ids.has(q.id)))));
  for (let n = -1; n !== ids.size;) { n = ids.size; for (const e of S.EVENTS) { if (!e.id.startsWith('ev6_')) continue; if (heavy(e)) ids.add(e.id); if (ids.has(e.id)) for (const x of asks([e.if, e.ifAny])) if (x !== e.id && x.startsWith('ev6_')) ids.add(x); } }
  const groups = new Set(knights), asked = new Set(model), shut = new Map(); for (const e of S.EVENTS) { if (e.on === 'group.clear' && ids.has(e.id)) groups.add(e.match.group); for (const x of asks([e.if, e.ifAny])) if (x !== e.id) asked.add(x); if (ids.has(e.id)) shut.set(e.id, (e.if ?? []).filter((c) => /^!p4_/.test(c)).map((c) => c.slice(1))); } for (const x of asks(S.MAP.bells)) asked.add(x);
  /** is it worth remembering that this one is done? not when nobody asks for it and a flag that stands for good keeps it from ever starting again */
  return { ids, groups, keep: (id, f) => ids.has(id) && (asked.has(id) || !shut.get(id)?.some((x) => f[x])), flag: (f) => /^p4_/.test(f) || f === 'whip_left' };
}
/** every state that can be reached from these starts, by every act, a load after every act and a load in the middle of every fight and relief; then backwards from the card: who cannot get there?
 *  -> { states, edges, ends, stuck: [{ way, area, node }], twice: [press answered by more than one], silent: Map(press -> n), seen: Set(sequences finished) } */
export function search4(S, createStory, starts, o = {}) {
  const W = weight(S), key = (w) => { const s = w.st.state; return [w.area, w.node, s.hero, w.boss, w.stroke | 0, w.heat | 0, w.lit.has('fog_1') ? 1 : 0, w.back ? 1 : 0, Object.keys(s.flags).filter((f) => s.flags[f] && W.flag(f)).sort().join(), s.done.filter((d) => W.keep(d, s.flags)).sort().join(), [...w.dead].filter((g) => W.groups.has(g) || g.startsWith('k_')).sort().join(), s.actors['forge_past/oath_answer'] ?? ''].join('|'); };
  const snap = (w) => ({ s: JSON.stringify(w.st.save()), area: w.area, node: w.node, sec: w.sec, boss: w.boss, stroke: w.stroke | 0, heat: w.heat | 0, lit: [...w.lit], dead: [...w.dead], back: !!w.back });
  const W0 = new Walk4(S, createStory, starts[0].save, 'inn_now', 'room', { can: o.can, old: o.old ?? false, raise: o.raise, branBells: o.branBells, search: true });
  const put = (q) => { const w = W0; w.st.load(JSON.parse(q.s)); w.area = q.area; w.node = q.node; w.sec = q.sec; w.boss = q.boss; w.stroke = q.stroke; w.heat = q.heat; w.lit = new Set(q.lit); w.dead = new Set(q.dead); w.back = q.back; w.end = null; w.warn.length = 0; w.log.length = 0; w.objectives.length = 0; w.go = null; w.fired.clear(); w.awake.clear(); w.bound = 0; w.finished = seen; return w; };
  const at = new Map(), Q = [], from = [], back = [], ends = [], twice = new Map(), silent = new Map(), warns = new Map(), seen = new Set(), here = new Map(PRESS4.map((p) => [p, 0])); let edges = 0;
  const add = (w, i, how) => {
    for (const m of w.warn) if (!warns.has(m)) warns.set(m, i < 0 ? how : way(i) + ' ' + how);
    const k = key(w), had = at.get(k); if (had !== undefined) { if (i >= 0) { back[had].push(i); edges++; } if (w.done) ends.push(had); return; }
    const n = Q.length; at.set(k, n); Q.push(snap(w)); from.push([i, how]); back.push(i >= 0 ? [i] : []); if (i >= 0) edges++; if (w.done) { ends.push(n); Q[n].end = true; }
    for (const p of PRESS4) if (p[0] === w.area && p[1] === w.node) { const A = answers4(w, p[2], p[3], (id) => id.startsWith('ev6_') && !W.ids.has(id)); here.set(p, here.get(p) + 1); const nm = p[3].event ?? p[3].talk; if (A.length > 1) twice.set(nm + ': ' + A.join(' + '), n); if (!A.length && p[2] === 'interact' && !(p[3].event === 'anchor.forge' && w.st.state.flags.p4_forge_rung)) silent.set(nm + '@' + p[0], [(silent.get(nm + '@' + p[0])?.[0] ?? 0) + 1, n]); }
  };
  const way = (i) => { const L = []; for (; i >= 0; i = from[i][0]) L.push(from[i][1]); return L.reverse().join(' '); };
  for (const q of starts) { const w = new Walk4(S, createStory, q.save, q.area, q.node, { can: o.can, old: o.old ?? false, raise: o.raise, branBells: o.branBells }); if (q.card) w.tell('card.closed', { id: 'r2' }); for (const e of w.finished) seen.add(e); add(w, -1, `[${q.name}]`); }
  const old = (x) => !(o.old ?? false) && /^exit:to_(graveyard|rosehill|convent|ossuary)$/.test(x);
  for (let i = 0; i < Q.length; i++) {
    if (i > (o.cap ?? 400000)) throw new Error('the search grows over ' + i); const q = Q[i]; if (q.end) continue;
    const L = put(q).list().filter((x) => !(old(x) && !/^(ossuary|rosehill|convent|graveyard)/.test(q.area)));
    for (const x of L) {
      add(((w) => (w.act(x), w))(put(q)), i, x); if (/^(fight|relief):/.test(x) && x !== 'fight:post_rolf') add(((w) => (w.reload(x), w))(put(q)), i, 'cut:' + x);
    }
    add(((w) => (w.reload(), w))(put(q)), i, 'reload');
  }
  const good = new Uint8Array(Q.length), B = [...new Set(ends)]; for (const e of B) good[e] = 1; while (B.length) for (const j of back[B.pop()]) if (!good[j]) { good[j] = 1; B.push(j); }
  const stuck = []; for (let i = 0; i < Q.length; i++) if (!good[i]) stuck.push({ i, area: Q[i].area, node: Q[i].node, way: way(i) });
  return { states: Q.length, edges, ends: new Set(ends).size, stuck, twice: [...twice].map(([k, n]) => `${k} (${way(n)})`), silent: [...silent].map(([k, [n, i]]) => `${k}: ${n} states, first after ${way(i)}`), warns: [...warns].map(([m, k]) => `${m} (${k})`), seen, weighed: W, here: [...here].map(([p, n]) => [p[3].event ?? p[3].talk, n]) };
}
/** the starts of the search: the shapes of 11.1, with the grip forged and without it */
export function searchStarts(S, createStory, old = false, grips = [true, false]) {
  const L = []; for (const grip of grips) { const save = chapter4End(S, createStory, grip); for (const [name, [area, node, , card]] of Object.entries(starts4())) { if (!old && /graveyard|rosehill|convent|ossuary/.test(area)) continue; const thin = { ...save, seen: {}, chronicle: [] }; L.push({ name: name + (grip ? '' : ', grip never forged'), save: { ...thin, area, era: area.endsWith('_past') ? 'past' : 'now' }, area, node, card }); } } return L;
}

export const CANS4 = [['cut (Bran called only)', { playAs: true, armour: true }], ['full (Bran played)', { playAs: true, armour: true, 'playAs.bran': true }]];
const ALWAYS = ['p4_open', 'p4_pot_given', 'p4_slab_over', 'p4_hall_thaw', 'p4_seat_stone', 'p4_clasp_set', 'p4_bran_free', 'p4_rolf_sent', 'p4_ian_sent', 'p4_dit_sent', 'p4_scale_open', 'p4_bern_sent', 'p4_chain_cut', 'p4_hammer_lent', 'p4_loren_sent', 'p4_markus_sent', 'p4_corridor_out', 'p4_gareth_knelt', 'p4_gareth_sent', 'p4_osvin_rung', 'p4_forge_rung', 'p4_bran_joined', 'p4_hammer_home', 'p4_inn_night_2'];
/** what must stand at the card of r4 -> a list of faults */
export function endFaults(w) {
  const L = [...w.warn], s = w.st.state; if (!w.done) { L.push(`the end r4 is not reached (${w.area} / ${w.node}, objective ${s.objective})`); return L; }
  const miss = ALWAYS.filter((f) => !s.flags[f]); if (miss.length) L.push('flags not set at the end: ' + miss); if (s.objective !== 'r4_end') L.push('last objective ' + s.objective);
  if (s.flags.pending_change) L.push('pending_change is still set at the end'); for (const it of ['old_hammer', 'ember_pot']) if (s.items[it]) L.push(it + ' is still in the bag');
  if (s.caller !== 'sera+bran' || s.callLv !== 3 || s.callLvs?.bran !== 3 || s.hero !== 'kael') L.push(`caller ${s.caller}, level ${s.callLv}, Bran ${s.callLvs?.bran}, hero ${s.hero} at the end (sera+bran, 3, 3, kael)`); return L;
}
/** every walk of chapter 5: -> { errors, lines, walks: [Walk4], seen } (story_check --piece 4 and the command line) */
export function walkAll(S, createStory, o = {}) {
  const errors = [], lines = [], walks = [], saves = [chapter4End(S, createStory, true), chapter4End(S, createStory, false)], seen = new Set();
  const go = (who, label, save, area, node, steps, can, card, tape) => { const w = new Walk4(S, createStory, { ...save, area, era: area.endsWith('_past') ? 'past' : 'now' }, area, node, { can, tape }); try { if (card) w.tell('card.closed', { id: 'r2' }); w.run(steps); } catch (e) { errors.push(`${who}, ${label}: ${e.message}`); if (o.verbose) console.log(w.log.join('\n')); }
    for (const m of endFaults(w)) errors.push(`${who}, ${label}: ${m}`); walks.push(w); lines.push(`${who} · ${label}: ${steps.length} acts, ${[...w.finished].filter((x) => x.startsWith('ev6_')).length} sequences, ${w.saves} saves, ${new Set(w.objectives).size} objectives${w.done ? '' : ' - NOT AT THE END'}`); return w; };
  for (const [who, can] of CANS4) {
    for (const [l, r] of Object.entries(routes4(can))) go(who, l, saves[0], 'inn_now', 'room', r.steps, can, true, o.tape && (o.cut ? !can['playAs.bran'] : can['playAs.bran']) ? o.tape : null);
    for (const [l, [area, node, pre, card]] of Object.entries(starts4())) go(who, 'save shape ' + l, saves[0], area, node, [...pre, ...all(can)], can, card);
    go(who, 'the grip errand never done', saves[1], 'inn_now', 'room', [...S_('exit:to_eshville'), ...all(can)], can, true);
    go(who, "the grip from the smith's son", saves[1], 'inn_now', 'room', [...S_('exit:to_eshville go:church bell:big_bell go:street talk:smith_son.smithy go:church bell:big_bell go:street'), ...all(can)], can, true);
    for (const [l, r] of Object.entries(strays4(can))) go(who, 'off the road: ' + l, saves[0], 'inn_now', 'room', r.steps, can, true);
    if (o.search === false) continue;
    const t = Date.now(), R = search4(S, createStory, searchStarts(S, createStory, o.old, o.grips), { can, old: o.old, branBells: o.branBells }); for (const x of R.seen) seen.add(x);
    lines.push(`${who} · search: ${R.states} states, ${R.edges} ways between them, ${R.ends} of them the card; ${R.stuck.length} without a way on (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    for (const q of R.stuck.slice(0, 5)) errors.push(`${who}, search: no way on from ${q.area} / ${q.node} after: ${q.way}`); for (const m of R.twice) errors.push(`${who}, search: two answers to one press: ${m}`); for (const m of R.warns.slice(0, 8)) errors.push(`${who}, search: ${m}`);
    (o.silent ??= []).push(...R.silent.map((x) => `${who}: nobody answers ${x}`)); lines.push(`${who} · one answer to every press: ${R.here.filter((q) => q[1]).length} of ${R.here.length} presses asked in ${R.here.reduce((a, q) => a + q[1], 0)} states, ${R.twice.length} with two answers`);
  }
  return { errors, lines, walks, seen, silent: o.silent ?? [] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const A = process.argv.slice(2), m = await import(pathToFileURL(path.join(ROOT, 'src/v2/data/index.js')).href), S = m.makeStory(4), tape = A.includes('--story') ? [] : null;
  const R = walkAll(S, m.createStory, { verbose: A.includes('--verbose'), old: A.includes('--old'), branBells: A.includes('--bran-bells'), cut: A.includes('--cut'), tape, search: !tape });
  if (tape) { const min = new Map(S.EVENTS.map((e) => [e.id, e.minute])); let last = ''; for (const [k, t, id] of tape) { if (k === '>') { console.log(`\n> ${t}`); continue; } if (id !== last && id) console.log(`  -- ${id} (${min.get(id) ?? ''})`); last = id; console.log(`     ${k}: ${String(t).replace(/\n/g, ' / ')}`); } }
  else for (const l of R.lines) console.log(l); for (const l of R.silent) console.log('note  ' + l);
  for (const e of R.errors) console.log('ERROR ' + e); console.log(R.errors.length ? `story_walk4 FAILED: ${R.errors.length} errors` : 'story_walk4 OK'); process.exitCode = R.errors.length ? 1 : 0;
}
