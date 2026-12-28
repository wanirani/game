// src/gfx/stage/crowd.js — the crowd (STADIUM_SPEC 4.1–4.4, 4.9, 4.10). Owner gfx-stage.
//# allFunctionsCalledOnLoad
// Seat model (the rows stands.js hands over), team sections, who sits where (body, head, clothes, things in the hand), mosaic cards. How a person is drawn and what they do lives in crowdpeople.js (look v2, 2026-12-23: painted people
// from our own player body instead of boxes and discs); the mood comes from crowdmood.js.
// fix-stadium: one mesh per chunk (each end, and each side in four 15 m bays) with real bounding spheres, so the stands the camera does
// not see cost nothing (RV-09); colours from teamcolors.js (V2); each team's section sits behind the goal it attacks, where the goal
// cameras look (V1, 계약과 다름). Loaded lazily by arena.js (RV-10).

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { hashF } from './crowdmood.js';
import { teamPalette, standColor, closeColors } from './teamcolors.js';
import { HEAD } from './crowdatlas.js';
import { Shown } from './onedraw.js';
import { PROP, STANDS, SCARF, STAFF, LOOSE, peopleMaterial, peopleGeometry, metaTexture, acquireAtlas, releaseAtlas } from './crowdpeople.js';

// everyday clothes, quiet on purpose: the team colours have to carry the picture. navy, charcoal, slate, cream, camel, olive, burgundy, denim, light grey, black
const NEUTRAL = ['#26324A', '#33343B', '#5C6472', '#CDC4AE', '#94795A', '#50563E', '#592A33', '#435A78', '#A9ACB2', '#1F2024'];
/** the light of the ground on its people, where the lamps alone leave them too clean: red glow of the crater */
const TONE = { volcano: [0.92, 0.74, 0.68] };
/** share of the seats that are taken: about nine of ten; low quality leaves a few more seats empty (6 triangles a person), not worse people */
export const TAKEN = 0.92;
export const takenShare = (density) => (density >= 0.5 ? TAKEN : TAKEN * 0.78);
/** chunk of a seat: 0 −x end, 1 +x end, then each side in four 15 m bays along x — 2…5 far side, 6…9 near side (one mesh per
 *  chunk, frustum-culled; a whole side as one sphere reached the centre circle and was never culled) */
export const CHUNKS = 10;
const ORDER = (c) => (c < 2 ? c + 4 : c < 6 ? c - 2 : c);      // drawn: far side, both ends, near side
export function chunkOf(wx, wz) {
  if (Math.abs(wx) > BALANCE.field.halfLength + 2) return wx < 0 ? 0 : 1; // behind the goal lines (P6: 44 m gave 24)
  const bay = Math.max(0, Math.min(3, Math.floor((wx + 30) / 15)));
  return (wz > 0 ? 6 : 2) + bay;
}

// ── seats ──────────────────────────────────────────────────────────────────

/** rk = whole row number, col = number of the seat in its row (gaps counted): what the neighbour rule goes by. row = 0…5, for the pictures and the singers */
function rowsOf(out, M, rows) {
  rows.forEach((row, r) => {
    for (const [x0, x1] of row.blocks) {
      const n = Math.round((x1 - x0) / 0.5), w = (x1 - x0) / n;
      for (let k = 0; k < n; k++) out.push({ M, x: x0 + w * (k + 0.5), y: row.y, z: row.z, row: row.row ?? r, rk: r, col: Math.round(x0 * 2) + k, src: 0, shade: row.shade ?? 1 });
    }
  });
}

const _m2 = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _o = new THREE.Matrix4();

/** Seat list of a ground with stands (pure apart from three math).
 *  stands = Matrix4[], meta.per[i] = { seatRows: [{ y, z, row, blocks, shade }], fill 0–1 taken seats, chunk? } of stand i (stands.js anchors)
 *  staff = [{ role, x, z, y, yaw }]: people who work at the boards and on the benches (src 5), always there */
export function seatList({ stands, meta, staff = [] }) {
  const out = [];
  stands.forEach((M, i) => {
    const p = meta.per[i], from = out.length;
    rowsOf(out, M, p.seatRows);
    for (let j = from; j < out.length; j++) { const s = out[j]; s.st = i; s.fill = p.fill; if (p.chunk !== undefined) s.chunk = p.chunk; }
  });
  const HL = BALANCE.field.halfLength;
  staff.forEach((q, i) => {
    const end = Math.abs(q.x) > HL + 0.9;
    out.push({ M: new THREE.Matrix4().makeRotationY(q.yaw || 0).setPosition(q.x, q.y || 0, q.z), x: 0, y: 0.45, z: 0, row: 1, rk: 9, col: i * 4, src: 5, fill: 9, role: q.role, chunk: end ? (q.x < 0 ? 0 : 1) : undefined });
  });
  return { seats: out, ringLen: placeSeats(out) };
}

/** world position, chunk and ring coordinate of every seat → length of the ring */
export function placeSeats(out) {
  for (const s of out) {
    _v.set(s.x, s.y, s.z).applyMatrix4(s.M);
    s.wx = _v.x; s.wy = _v.y; s.wz = _v.z;
    if (s.chunk === undefined) s.chunk = chunkOf(s.wx, s.wz);
  }
  // compact ring coordinate (the wave jumps gaps between stands)
  const order = out.map((s, i) => i).sort((a, b) => Math.atan2(out[a].wz, out[a].wx) - Math.atan2(out[b].wz, out[b].wx));
  let acc = 0, prev = null;
  for (const i of order) {
    const s = out[i], ang = Math.atan2(s.wz, s.wx) * 30;
    if (prev !== null) acc += Math.min(Math.max(ang - prev, 0), 1.5);
    s.ring = acc; prev = ang;
  }
  return acc + 1.5;
}

// ── who comes to which ground ───────────────────────────────────────────────

/** who works at the pitch: clothes stay the same whoever plays; coach and substitutes wear their team's jacket and live with it */
const JOBS = {
  photo_sit: { cam: true, body: [3, 4], top: '#3E93B8', trim: '#23262C' }, photo_kneel: { cam: true, body: [0, 5], top: '#3E93B8', trim: '#2B2F36' },
  ballkid: { body: [0], top: '#F0C93A', trim: '#1D2A4A', head: [HEAD.crew, HEAD.bowl, HEAD.pony, HEAD.spiky] }, steward: { stands: true, body: [3], top: '#B9CE2C', trim: '#20242B', head: [HEAD.cap, HEAD.beanie, HEAD.shaved_beard] },
  camop: { stands: true, body: [4], top: '#2C3038', trim: '#8A9099', head: [HEAD.cap_back, HEAD.beanie_beard] }, coach: { stands: true, body: [5], top: '#D9DBDF', trim: '#1B2233', head: [HEAD.side_part, HEAD.elder, HEAD.bald] }, sub: { team: true, body: [3, 4, 3] },
};
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
/** bodies: 0 shirt · 1 big man, scarf · 2 woman's shirt · 3 padded jacket · 4 hooded sweater · 5 open jacket · 6 striped shirt, long sleeves */
function wardrobe(pitchId) {
  const h = HEAD, him = [h.side_part, h.shaved_beard, h.crew, h.spiky, h.bowl, h.curls, h.braids, h.undercut, h.elder, h.crew_beard, h.cap, h.cap_back, h.paint, h.bald, h.band];
  const her = [h.pony, h.bun, h.long, h.long_glass, h.pony, h.long, h.cap_long, h.curls];
  if (pitchId === 'ice') return { bodies: [3, 1, 3, 4, 3, 5, 1, 4], him: [h.beanie, h.beanie_beard, h.hood, h.beanie, h.crew_beard, h.elder, h.side_part, h.beanie_beard, h.cap, h.curls], her: [h.beanie_long, h.hood, h.beanie_long, h.long, h.long_glass, h.hood, h.bun] };
  if (pitchId === 'beach') return { bodies: [0, 2, 6, 0, 2, 0, 5], him: [...him, h.bucket, h.cap, h.band, h.bucket], her: [...her, h.sunhat, h.sunhat, h.cap_long] };
  return { bodies: [0, 2, 5, 1, 4, 6, 0, 2, 4, 3], him: [...him, h.bucket, h.beanie], her: [...her, h.beanie_long, h.sunhat] };
}

// ── build ──────────────────────────────────────────────────────────────────

function instAttr(geo, name, n) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  geo.setAttribute(name, a);
  return a;
}

/**
 * buildCrowd({ stands, standEnd, meta, staff, density, pitchId, mood, assets, texMax }) → Promise<Crowd>
 * exact = the taken seats come out at their share to the person (the big career grounds)
 * host = the team (0 | 1) the ground belongs to in a career league match: the visitors get one end only. -1: both teams have an end and half of the sides
 * given = seats made by somebody else (venue.js: the people of a career ground), each { M, x, y, z, team 0 | 1 | -1, wear, top, size, stands }: nobody is added or left out
 * Crowd = { group, count, seats, ultras: [idx[], idx[]], ringLen, setTeams(match), update(dt, realDt, match), dispose(), stats }
 */
export async function buildCrowd({ stands, standEnd = [], meta, staff = [], given = null, density = 1, host = -1, exact = false, pitchId, mood, assets = null, texMax = 2048 }) {
  const group = new THREE.Group();
  group.name = 'crowd';
  const list0 = given ? { seats: given, ringLen: placeSeats(given) } : seatList({ stands, meta, staff }), { ringLen } = list0;
  const share = takenShare(density);
  list0.seats.forEach((s, i) => { s.id = i; });
  const luck = (s) => hashF(s.id, 11) / (share * (s.fill ?? 1));
  let line = 1;
  if (exact) {                                             // as many people as the screen said, not about as many: the line moves until the number is right
    const block = list0.seats.filter((s) => s.fill !== undefined), n = Math.round(block.reduce((k, s) => k + Math.min(1, share * s.fill), 0));
    line = block.map(luck).sort((a, b) => a - b)[n] ?? Infinity;
  }
  const seats = list0.seats.filter((s) => given || (exact ? luck(s) < (s.fill === undefined ? 1 : line) : hashF(s.id, 11) < share * (s.fill ?? 1)));   // `seats` = the people; empty seats are not in it
  const half = (texMax || 1024) < 1024;                    // low: the same people at half the pixels
  const atlas = acquireAtlas(assets, half), { tex, art } = await atlas.p;
  const uniforms = {
    uCT: { value: 0 }, uA: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uB: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
    uG: { value: [new THREE.Vector4(0, 0, -9, 0), new THREE.Vector4(0, 0, -9, 0)] }, uW: { value: new THREE.Vector4(0, 0, ringLen, 0) },
    uBall: { value: new THREE.Vector4() }, uMo: { value: new THREE.Vector4(0, 0, 0, -99) }, uSC: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()) },
    uAtlas: { value: tex }, uMeta: { value: metaTexture() },
  };
  const mat = peopleMaterial(uniforms);                    // one program, shared by every chunk
  if (TONE[pitchId]) mat.color.setRGB(...TONE[pitchId]);
  const matrixOf = (s, h, out) => {
    _o.makeTranslation(s.x, s.y, s.z);
    _m.multiplyMatrices(s.M, _o).decompose(_v, _q, _s);
    return out.compose(_v, _q, _s.set(h, h, h));
  };
  // everybody in one draw call (ARCHITECTURE 17.7): the sections one after the other, the near side (hidden in play) last.
  // A section is a name in the group (crowd:people:N) whose `visible` stands.js sets; the shader folds the hidden ones away
  const chunks = [], geo = peopleGeometry(), attrs = {}, N = Math.max(1, seats.length), order = Array.from({ length: CHUNKS }, (_, i) => i).sort((a, b) => ORDER(a) - ORDER(b));
  for (const k of ['aSeat', 'aLook', 'aCol', 'aTrim', 'aCard']) attrs[k] = instAttr(geo, k, N);
  const aChunk = new THREE.InstancedBufferAttribute(new Uint8Array(N * 4), 4);
  geo.setAttribute('aChunk', aChunk);
  const inst = new THREE.InstancedMesh(geo, mat, N);
  let base = 0;
  for (const ch of order) {
    const list = seats.filter((s) => s.chunk === ch).sort((a, b) => (a.rk ?? a.row) - (b.rk ?? b.row));   // front rows first: what they hide is not shaded
    if (!list.length) continue;
    const box = new THREE.Box3(), mark = new THREE.Object3D();
    list.forEach((s, j) => {
      const i = s.i = base + j;
      aChunk.array[i * 4] = chunks.length;
      box.expandByPoint(_v.set(s.wx, s.wy, s.wz));
      const k = hashF(s.src * 1000 + s.id, 7);
      s.h = s.size ? s.size : s.role ? (s.role === 'ballkid' ? 0.80 : 0.94 + 0.08 * k) : k < 0.05 ? 0.74 + k : 0.90 + 0.15 * hashF(s.id, 8);   // a few children
      inst.setMatrixAt(i, matrixOf(s, s.h, _m2));
    });
    base += list.length;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius += 3.6;                                  // a body round the seat, standing, jumping, raised arms, flags, cards
    mark.name = 'crowd:people:' + ch;
    group.add(mark);
    chunks.push({ sphere, end: base, shown: () => mark.visible });
  }
  const shown = new Shown(chunks, 16);                     // RV-09: an end or side the camera does not see costs no vertices
  uniforms.uShow = { value: shown.on };
  inst.count = base;
  inst.castShadow = inst.receiveShadow = false;
  inst.frustumCulled = false;
  inst.name = 'crowd:people';
  inst.raycast = () => {};
  inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  inst.onBeforeRender = (r, s, camera) => { const end = shown.test(camera); inst.count = end ? chunks[end - 1].end : 0; };
  inst.visible = base > 0;
  group.add(inst);
  const ultras = [[], []];
  let desat = 0, released = false;
  const crowd = {
    group, seats, ringLen, ultras, uniforms,
    count: seats.length,
    /** +1 when team 0's section is the +x end (it attacks +x), −1 otherwise; crowdfx / director / boards read it */
    homeSign: 1,
    /** cards = people drawn (pictures), fans = 3D bodies (none any more) */
    stats: { fans: 0, cards: seats.length, places: list0.seats.length, art: !!art, chunks: chunks.length, ends: standEnd.filter(Boolean).length },
    /** Sections, shirts, looks and tifo for this match (null = title backdrop defaults). Allocates; once per match. */
    setTeams(match) {
      const T = match && match.teams;
      const P = teamPalette(match);
      // 계약과 다름 (STADIUM_SPEC 4.2 puts Home behind the goal it defends): each team's fans sit behind the goal it ATTACKS, so the
      // goal cameras (net cam, orbit toward the scored-into end), the director's shells (sign of ev.x) and the confetti all land on
      // the celebrating section (V1). Teams do not swap ends at half time (team.dir is constant).
      const homeSign = T && T[0] && T[0].dir ? Math.sign(T[0].dir) : 1;
      crowd.homeSign = homeSign;
      const pal = [0, 1].map((t) => [P.main[t], P.second[t], P.third[t]]);
      const sc = uniforms.uSC.value;
      sc[0].copy(pal[0][0]); sc[1].copy(pal[1][0]); sc[2].set('#6A6E76');
      // flags and cloths need two colours that read apart: a tone-on-tone team waves its main colour with white
      const two = (t) => { const a = pal[t][0], b = pal[t][1]; return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) > 0.45 ? b : sc[5].set(0.88, 0.88, 0.88); };
      sc[3].copy(two(0)); sc[4].copy(two(1)); sc[5].set('#2A2D33');
      // neutral shirts that read like either team's colour would blur the sections: drop them
      let neutral = NEUTRAL.map((h) => new THREE.Color(h)).filter((c) => !closeColors(c, P.main[0]) && !closeColors(c, P.main[1]));
      if (neutral.length < 4) neutral = ['#5C6472', '#33343B', '#CDC4AE', '#94795A'].map((h) => new THREE.Color(h));
      const weights = (s) => {
        const u = s.wx * homeSign;
        if (host === 0 || host === 1) { const out = host ? u > 0 : u < 0; return Math.abs(s.wx) > BALANCE.field.halfLength && out ? (host ? [0.94, 0] : [0, 0.94]) : host ? [0.02, 0.8] : [0.8, 0.02]; }      // a league match at a big ground: the visitors have the one end they attack, the rest wears the club's colours
        if (Math.abs(s.wx) > BALANCE.field.halfLength) return u > 0 ? [0.94, 0] : [0, 0.94];
        return u > 2.5 ? [0.82, 0.02] : u < -2.5 ? [0.02, 0.82] : [0.36, 0.36];
      };
      seats.forEach((s, i) => {
        const w = weights(s), k = hashF(i, 17);
        if (given) { s.side = s.team === 0 || s.team === 1 ? s.team : 2; s.w = 0; return; }
        if (s.role) { s.side = s.role === 'coach' || s.role === 'sub' ? (s.wx * homeSign > 0 ? 0 : 1) : 2; s.w = 0; return; }
        s.side = k < w[0] ? 0 : k < w[0] + w[1] ? 1 : 2;
        s.w = s.side < 2 ? w[s.side] : 0;
      });
      for (const t of [0, 1]) {
        const end = t === 0 ? homeSign : -homeSign;
        // the singing block: the middle of the end, from the front row up
        const cost = (s) => (Math.abs(s.wz) < 6.3 ? 0 : 60) + (s.src ? 30 : 0) + (s.rk ?? s.row) * 3 + Math.abs(s.wz) * 0.2 - Math.max(-60, Math.min(0, s.wx * end - BALANCE.field.halfLength)) * 10;
        ultras[t] = seats.map((s, i) => i).filter((i) => seats[i].side === t && seats[i].w >= 0.7 && seats[i].src < 4)
          .sort((a, b) => cost(seats[a]) - cost(seats[b])).slice(0, Math.max(30, Math.min(110, Math.round(seats.length * 0.07))));
      }
      const ultra = new Map();
      for (const t of [0, 1]) ultras[t].forEach((i, k) => ultra.set(i, k));
      const WHITE = new THREE.Color(0.9, 0.9, 0.9), c = new THREE.Color(), tr = new THREE.Color();
      const tifB = [0, 1].map((t) => { const k = pal[t][1]; return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b < 0.05 ? WHITE : k; });
      const pattern = [0, 1].map((t) => {
        const id = (T && T[t] && T[t].id) || 'ab';
        if (!id.includes('_')) return Math.floor(hashF(id.charCodeAt(0) + t * 7, 5) * 6);
        let n = 7; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 99991;      // career clubs all begin with the same letter: the whole id picks
        return Math.floor(hashF(n, 5) * 6);
      });
      if (T && T[0] && T[1] && pattern[0] === pattern[1] && String(T[1].id).includes('_')) pattern[1] = (pattern[1] + 1) % 6;      // two ends never hold up the same picture
      const W = wardrobe(pitchId), taken = new Map();
      // front row of each singing block: a lettered cloth over the rail, drums beside it
      const front = [0, 1].map((t) => ultras[t].filter((i) => seats[i].row === 0));
      seats.forEach((s, i) => {
        const j = s.i * 4, side = s.side, H = (n) => hashF(s.id, n);
        const u = ultra.has(i) ? ultra.get(i) : -1, isU = u >= 0;
        // clothes: team colours in the team's section, everyday colours in between, never two shades of the same people side by side
        const k = H(23), own = side < 2 && k < (isU ? 0.90 : 0.74);
        if (given && !s.wear) c.set(s.top).multiplyScalar(0.9);
        else if (given) c.copy(pal[side][0]);
        else if (!own) c.copy(neutral[Math.floor(H(31) * neutral.length)]);
        else c.copy(pal[side][k < (isU ? 0.74 : 0.56) ? 0 : k < (isU ? 0.88 : 0.72) ? 1 : 2]);
        const lum = 0.80 + 0.34 * H(33);
        if (side < 2 && H(35) < (own ? 0.72 : 0.5)) tr.copy(k < 0.48 ? pal[side][1] : pal[side][0]);   // scarf, hat, sleeves
        else tr.copy(H(36) < 0.4 ? WHITE : neutral[Math.floor(H(37) * neutral.length)]);
        // who: body and head, not the same as the neighbours'
        const key = (r, x) => (s.src * 4096 + (s.st ?? 0)) * 8192 + r * 256 + x + 64, col = s.col ?? 0;
        const near = [taken.get(key(s.rk, col - 1)), taken.get(key(s.rk, col - 2)), taken.get(key(s.rk - 1, col)), taken.get(key(s.rk - 1, col - 1)), taken.get(key(s.rk - 1, col + 1))];
        let body = 0, head = 0;
        for (let n = 0; n < 8; n++) {
          body = pick(W.bodies, H(60 + n));
          const she = body === 2 || (body !== 1 && H(70 + n) < 0.36);
          head = pick(she ? W.her : W.him, H(80 + n));
          if (!near.some((q) => q && (q.head === head || (q.body === body && n < 5)))) break;
        }
        taken.set(key(s.rk, col), { body, head });
        const old = head === HEAD.elder, young = s.h < 0.85, hk = H(59);
        const hair = old ? 9 + (H(58) < 0.6 ? 1 : 0) : young ? Math.floor(hk * 6) : hk < 0.9 ? Math.floor(hk * 9.4) : 9;
        let prop = PROP.none;
        if (isU) {
          const f = front[side].indexOf(i);
          prop = f === Math.floor(front[side].length / 2) ? PROP.banner : f === 1 || f === front[side].length - 2 ? PROP.drum
            : s.row > 0 && u % 11 === 7 ? PROP.bigFlag : u % 4 === 0 ? PROP.flag : s.row > 1 && u % 7 === 4 ? PROP.cloth : PROP.none;
        } else { const h = H(43); prop = h < 0.36 ? PROP.phone : side < 2 && h < 0.42 && s.w > 0.6 ? PROP.flag : side < 2 && h < 0.44 && s.row > 1 ? PROP.cloth : PROP.none; }
        const scarf = side < 2 && !s.role && H(41) < (isU ? 0.8 : 0.4);
        let bits = (isU ? STANDS : s.src > 2 && !s.role ? STANDS + LOOSE : 0) + (scarf ? SCARF : 0);
        if (given) { prop = H(43) < 0.26 ? PROP.phone : s.wear && H(43) < 0.42 ? PROP.flag : PROP.none; bits = (s.stands ? STANDS + LOOSE : 0) + (s.wear && H(41) < 0.4 ? SCARF : 0); }
        if (s.role) {
          const job = JOBS[s.role];
          body = pick(job.body, H(91)); prop = job.cam ? PROP.camera : PROP.none; bits = STAFF + (job.stands ? STANDS : 0);
          if (job.head) head = pick(job.head, H(92));
          if (job.team) { c.copy(pal[side][0]); tr.copy(two(side)); } else { c.set(job.top); tr.set(job.trim); }
        }
        attrs.aSeat.array.set([s.ring, side, H(47), H(53)], j);
        attrs.aLook.array.set([body, head, Math.floor(H(57) * 7) + 8 * hair + 128 * Math.floor(H(61) * 8), prop + bits], j);
        attrs.aCol.array.set([c.r * lum, c.g * lum, c.b * lum, s.shade ?? 1], j);
        attrs.aTrim.array.set([tr.r, tr.g, tr.b, s.rk === 0 && s.src < 3 ? 1 : 0], j);   // w = front row
        // tifo: picture by the end the seat looks from; (u, v) inside its stand module
        const ts = s.wx * homeSign > 0 ? 0 : 1, pt = pattern[ts];
        const tu = Math.min(1, Math.max(0, s.x / 12 + 0.5)), v = s.row / 5;
        const du = tu - 0.5, dv = v - 0.5, rr = Math.hypot(du * 2.2, dv * 2);
        const alt = pt === 0 ? Math.floor(tu * 6) % 2 : pt === 1 ? (tu * 3 + Math.abs(dv)) % 1 < 0.5 : pt === 2 ? (rr > 0.45 && rr < 0.8) : pt === 3 ? Math.abs(du) * 2 + Math.abs(dv) < 0.55 : pt === 4 ? v < 0.5 : (Math.floor(tu * 6) + s.row) % 2;
        const cc = alt ? (pt === 3 || pt === 2 ? WHITE : tifB[ts]) : pal[ts][0];
        attrs.aCard.array.set([cc.r, cc.g, cc.b, s.src > 2 ? 9 : tu], j);
      });
      for (const a of Object.values(attrs)) a.needsUpdate = true;
      if (mood) mood.ringLen = ringLen;
    },
    /** dt = crowd clock (0 in time-stop), realDt for the desaturate ease */
    update(dt, realDt, match) {
      const md = mood;
      if (!md) return;
      const u = uniforms;
      u.uCT.value = md.t;
      const A = u.uA.value, B = u.uB.value, G = u.uG.value;
      A[0].set(md.lean0, md.stand0, md.celebrate0, md.despair0);
      A[1].set(md.lean1, md.stand1, md.celebrate1, md.despair1);
      A[2].set(md.tension * 0.6, md.standN, Math.max(md.celebrate0, md.celebrate1) * 0.4, 0);
      B[0].set(md.armsUp0, md.clap0, md.celebrate0, Math.max(md.celebrate0, md.hype0));
      B[1].set(md.armsUp1, md.clap1, md.celebrate1, Math.max(md.celebrate1, md.hype1));
      B[2].set(Math.max(md.armsUp0, md.armsUp1) * 0.5, Math.max(md.clap0, md.clap1) * 0.7, Math.max(md.celebrate0, md.celebrate1) * 0.3, 0);
      // w = how strong, + 2 when it was a near miss (hands on the head) and not a blow (they rise)
      G[0].set(md.gasp0x, md.gasp0z, md.gasp0t, md.gasp0a + 2 * md.gasp0k);
      G[1].set(md.gasp1x, md.gasp1z, md.gasp1t, md.gasp1a + 2 * md.gasp1k);
      u.uMo.value.set(md.chant, md.beat, md.phones, md.goalT);
      u.uW.value.set(md.wavePos, md.waveK, ringLen, md.tifo);
      const stop = !!(match && match.cine && match.cine.kind === 'timestop');
      desat += ((stop ? 0.6 : 0) - desat) * Math.min(1, realDt * 8);
      const b = match && match.ball;
      u.uBall.value.set(b ? b.x : 0, b ? b.z : 0, desat, md.tifoGold);
    },
    /** frees what disposeObject cannot see: the shared atlas reference (RV-04). Meshes / materials go with the arena root. */
    dispose() {
      if (released) return;
      released = true;
      releaseAtlas(half, atlas);
    },
  };
  crowd.setTeams(null);
  return crowd;
}
