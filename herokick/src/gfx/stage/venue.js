// src/gfx/stage/venue.js — 도전 모드의 구장과 구경꾼 (CAREER_SPEC 11장). 담당 career-venue.
// resolveVenue(context) 가 경기의 맥락(intent.context)에서 구장을 정하고, applyVenue 가 arena.js 의 조립 재료(색 · 배치 · 소품 목록 · 관중)를 바꿔 준다.
// 구장이 null 이면 arena.js 는 지금과 똑같이 짓는다. 이 파일은 구장이 있을 때만 literal 동적 import 로 온다 (R11).
// 단계마다 다른 것은 모두 src/data/career/venues.js 의 줄에 있다: V2 … V7 은 줄을 더하면 되고 여기서는 단계 번호를 보지 않는다.
// 결정적: 같은 맥락이면 같은 구장 · 같은 사람이다 (hashF · seeded). 시뮬레이션은 읽기만 한다.

import * as THREE from '../three.js';
import { BufferGeometryUtils } from '../three.js';
import { canvasTexture, disposeObject, loadGLB } from '../gltf.js';
import { BALANCE } from '../../data/index.js';
import { getClub } from '../../data/career/leagues.js';
import { SKIN } from '../../data/career/look_paint.js';
import { CAST, CROWD_PALETTE, LIGHT, SHOPS, venueRow } from '../../data/career/venues.js';
import { hashF } from './crowdmood.js';
import { buildCatalog, entryMatrix } from './props.js';
import { teamPalette } from './teamcolors.js';
import { PLATE } from './pitch.js';
import { createGoalStage, sightsOf } from './venuecam.js';
import { col, createStripBuilder, mixHex, seeded, shadeHex } from './util.js';

export const VENUE_INDEX = 'props/index.venue.json';
export const PEOPLE_PATH = 'props/venue_people.glb';
const F = BALANCE.field;
const PARTS = 7;                                             // 살 · 머리 · 윗옷 · 아래옷 · 신 · 모자 · 눈
const [SKIN_, HAIR_, TOP_, BOTTOM_, SHOES_, HAT_, EYES_] = [0, 1, 2, 3, 4, 5, 6];
const SHADE_K = 1.36;                                        // venue_people.glb 의 음영은 흰색이 0.71 (props_venue.py fig_object)

// ── 맥락 → 구장 (순수) ────────────────────────────────────────────────────────

function hashText(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 1;
}

/**
 * resolveVenue(intent.context) → Venue | null
 * Venue = { key, tier, id, row, told, count, club, dong, city, nick, homeTeam, seed, cast }   (관중 소리는 venues.js 의 soundOf)
 *   told 화면이 말한 수 · count 그릴 수 있는 수(표의 max 까지) · homeTeam 이 구장의 주인이 sim 의 몇 번 팀인가 (내 팀은 언제나 0번)
 *   seed 구장의 씨앗(같은 구단이면 늘 같은 운동장) · cast 그날 온 사람들의 씨앗(라운드마다 다르다)
 * 맥락이 없거나(영웅 경기) 표에 줄이 없는 단계면 null → 지금의 경기장 그대로.
 */
export function resolveVenue(context) {
  const v = context && context.venue;
  if (!v || typeof v !== 'object') return null;
  const row = venueRow(v.tier);
  if (!row) return null;
  const told = Number.isFinite(v.crowd) ? Math.max(0, Math.round(v.crowd)) : 0;
  const count = Math.min(told, row.crowd.max);
  const club = typeof v.club === 'string' ? v.club : '';
  const c = getClub(club);
  const career = context.career || {};
  const homeTeam = career.home === false ? 1 : 0;
  const seed = hashText('venue:' + row.id + ':' + club);
  const cast = hashText(['cast', club, career.seed ?? '', career.season ?? '', career.round ?? ''].join(':'));
  return {
    key: ['v' + row.tier, club, count, homeTeam, cast.toString(36)].join('.'),
    tier: row.tier, id: row.id, row, told, count, club, dong: (c && c.dong) || '', city: (c && c.city) || '', nick: (c && c.nick) || '',
    homeTeam, seed, cast,
  };
}

/** 객체는 안쪽까지, 배열 · 값은 통째로 덮는다. 두 번 덮어도 같다 (품질이 바뀌어 다시 지을 때 덮은 pitch 가 또 들어온다) */
export function overlay(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
  const out = { ...(base && typeof base === 'object' && !Array.isArray(base) ? base : {}) };
  for (const k of Object.keys(over)) out[k] = overlay(out[k], over[k]);
  return out;
}

/** 표의 소품 줄 → layouts.json 과 같은 모양의 배치. 순수 함수 */
export function venueEntries(row, count) {
  const out = [];
  const L = F.halfLength, W = F.halfWidth, Q = Math.PI / 2;
  const add = (prop, x, z, rotationY, group, o = {}) => out.push({ prop, position: [x, 0, z], rotationY, scale: o.s || 1, group, extra: !!o.soft, opt: o });
  add('goal', -L, 0, Q, 'kit');
  add('goal', L, 0, -Q, 'kit');
  const e = row.edge;
  if (e) {
    // 둘레: 옆줄 전체 + 골대 옆의 끝줄. 묶음 이름 'edge' 는 가까운 그림자 목록에 없다 (낮은 소품 서른 개의 그림자 삼각형을 아낀다)
    const off = 0.35, half = e.step / 2, skip = new Set((e.skip || []).map((p) => p.join(',')));
    for (let x = -L + half; x < L; x += e.step) for (const s of [-1, 1]) if (!skip.has([x, s * (W + off)].join(','))) add(e.prop, x, s * (W + off), s < 0 ? 0 : Math.PI, 'edge');
    const g0 = F.goal.halfWidth + 0.45, n = Math.round((W + 0.2 - g0) / e.step);
    for (let i = 0; i < n; i++) for (const sz of [-1, 1]) for (const sx of [-1, 1]) add(e.prop, sx * (L + off), sz * (W + 0.2 - half - i * e.step), sx < 0 ? Q : -Q, 'edge');
  }
  for (const [prop, x, z, yaw, o = {}] of row.props) {
    if (o.min !== undefined && count < o.min) continue;
    if (o.max !== undefined && count > o.max) continue;
    add(prop, x, z, yaw, o.g || 'theme', o);
  }
  return out;
}

// ── 사람 배치 (순수) ──────────────────────────────────────────────────────────

const pick = (list, r) => list[Math.min(list.length - 1, (r * list.length) | 0)];
function pickWeighted(list, r) {
  let sum = 0;
  for (const [, w] of list) sum += w;
  let t = r * sum;
  for (const [v, w] of list) { t -= w; if (t < 0) return v; }
  return list[list.length - 1][0];
}

/** 관중석의 자리: 소품 meta.seatRows 의 줄마다 0.53 m 간격, 가운데 통로는 비운다 */
export function standSeats(entries, prop, meta) {
  const out = [];
  if (!meta || !meta.seatRows) return out;
  const step = 0.53, half = (meta.half || 6) - 0.2, aisle = (meta.aisle || 0) + 0.12;
  const v = new THREE.Vector3();
  entries.filter((e) => e.prop === prop).forEach((e, si) => {
    const M = entryMatrix(e);
    meta.seatRows.forEach((r, ri) => {
      for (const s of [-1, 1]) for (let k = 0; aisle + step * (k + 0.5) < half; k++) {
        v.set(s * (aisle + step * (k + 0.5)), r.y, r.z).applyMatrix4(M);
        out.push({ x: v.x, y: v.y, z: v.z, yaw: e.rotationY || 0, si, ri, side: s, k });
      }
    });
  });
  return out;
}

/**
 * placePeople({ venue, n, stands: { prop → { seats } } }) → Person[]   (순수 · 결정적)
 * Person = { kind, x, y, z, yaw, group, i }  y = 발바닥(앉은 사람은 의자 높이 − 0.45)
 * 자리는 w 차례로 차고 한 무리는 2 … cap 명이다. 관중석은 share 만큼 받아 서너 명씩 뭉쳐 앉는다.
 */
export function placePeople({ venue, n, stands = {} }) {
  const row = venue.row, out = [];
  const count = venue.count;
  const spots = row.people.filter((s) => (s.max === undefined || count <= s.max) && (s.min === undefined || count >= s.min));
  const H = (a, b) => hashF(venue.cast % 100003 + a * 131, b);
  let left = n;
  const plan = spots.map((s, i) => ({ s, i, cap: s.kind === 'seats' ? ((stands[s.prop] || {}).seats || []).length : s.cap, take: 0 }));
  // 1) 관중석의 몫
  for (const p of plan) if (p.s.kind === 'seats') { p.take = Math.min(p.cap, Math.round(n * p.s.share)); left -= p.take; }
  // 2) 나머지는 차례대로 무리를 지어: 먼저 무리의 크기(2 … cap)만큼, 남으면 다시 돌며 채운다
  const rest = plan.filter((p) => p.s.kind !== 'seats').sort((a, b) => (a.s.w + H(a.i, 5) * 1.6) - (b.s.w + H(b.i, 5) * 1.6));
  for (const p of rest) {
    if (left <= 0) break;
    let want = Math.min(p.cap, 2 + ((H(p.i, 7) * Math.max(1, p.cap - 1)) | 0));
    if (left - want === 1 && want < p.cap) want++;            // 혼자 남는 사람이 없게
    p.take = Math.min(left, want); left -= p.take;
  }
  for (let turn = 0; left > 0 && turn < 40; turn++) for (const p of rest) if (left > 0 && p.take < p.cap) { p.take++; left--; }
  for (const p of plan) if (left > 0 && p.s.kind === 'seats') { const k = Math.min(left, p.cap - p.take); p.take += k; left -= k; }
  // 3) 자리 → 사람
  for (const p of plan) {
    const s = p.s, gid = p.i * 1000;
    if (!p.take) continue;
    if (s.kind === 'seats') {
      const seats = stands[s.prop].seats;
      const score = seats.map((q, i) => {
        const g = q.si * 4001 + q.ri * 211 + (q.side + 1) * 37 + ((q.k / 3) | 0);
        return [H(g, 11) * 0.72 + H(i, 13) * 0.2 - Math.abs(q.x) * 0.012 + (q.ri === 0 ? -0.1 : 0), i, g];
      }).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      for (let k = 0; k < p.take; k++) { const q = seats[score[k][1]]; out.push({ kind: 'seats', x: q.x, y: q.y - 0.45, z: q.z, yaw: q.yaw, group: gid + (score[k][2] % 997) }); }
      continue;
    }
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);         // 오른쪽(접선) = (cos, −sin), 앞 = (sin, cos)
    const rows = s.rows || (p.take > 4 && s.kind === 'stand' ? 2 : 1), per = Math.ceil(p.take / rows);
    for (let k = 0; k < p.take; k++) {
      const r = (k / per) | 0, i = k - r * per, inRow = Math.min(per, p.take - r * per);
      let u, f, turn = 0;
      if (s.kind === 'bench') { u = [-0.58, 0.02, 0.6][(k + ((H(p.i, 3) * 3) | 0)) % 3]; f = 0.02; turn = (H(gid + k, 19) - 0.5) * 0.3; }
      else {
        const gap = s.kind === 'floor' ? 0.92 : 0.74;
        // 서넛씩 뭉치고 무리 사이를 띄운다. 가운데가 조금 뒤로 물러난 활 모양이라 서로를 보며 선다
        const band = (i / 4) | 0, bands = Math.ceil(inRow / 4);
        u = (i - (inRow - 1) / 2) * gap + (band - (bands - 1) / 2) * 0.75 + (H(gid + k, 17) - 0.5) * 0.24 + (r ? 0.36 : 0);
        const a = inRow > 1 ? (i - (inRow - 1) / 2) / Math.max(1, (inRow - 1) / 2) : 0;
        f = -r * 0.85 + (s.kind === 'floor' ? 0 : a * a * 0.22) + (H(gid + k, 23) - 0.5) * 0.3;
        turn = (inRow <= 4 ? -a * 0.42 : 0) + (H(gid + k, 19) - 0.5) * 0.44;
      }
      out.push({ kind: s.kind, x: s.x + u * c + f * sn, y: 0, z: s.z - u * sn + f * c, yaw: s.yaw + turn, group: gid + ((i / 4) | 0) });
    }
  }
  out.forEach((q, i) => { q.i = i; });
  return out;
}

// ── 사람 몸 (venue_people.glb → 배열) ─────────────────────────────────────────

let figures = null;                                          // 이름 → 배열 묶음. 경기마다 다시 풀지 않는다 (서른 개, 약 1 MB)

async function loadFigures() {
  if (figures) return figures;
  const glb = await loadGLB(PEOPLE_PATH);
  if (!glb) return null;
  const map = new Map();
  glb.scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  glb.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    const M = g.morphAttributes.position || [], k = o.matrixWorld.elements[0], n = P.count;
    const f = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), shade: new Float32Array(n), part: new Uint8Array(n), cheer: new Float32Array(n * 3), clap: new Float32Array(n * 3), index: Array.from(g.index.array), top: 0 };
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i).multiplyScalar(k).toArray(f.pos, i * 3);
      f.top = Math.max(f.top, v.y);
      v.fromBufferAttribute(N, i).normalize().toArray(f.nor, i * 3);
      f.shade[i] = C.getX(i) * SHADE_K;
      f.part[i] = Math.min(PARTS - 1, (C.getW(i) * 8) | 0);
      if (M[0]) v.fromBufferAttribute(M[0], i).multiplyScalar(k).toArray(f.cheer, i * 3);
      if (M[1]) v.fromBufferAttribute(M[1], i).multiplyScalar(k).toArray(f.clap, i * 3);
    }
    map.set(o.name, f);
  });
  disposeObject(glb.scene);
  figures = map;
  return map;
}

/** 가벼운 판의 이름. 없으면 null (그 사람은 온전한 판으로 남는다) */
function lightName(figs, name, tail) {
  const alt = LIGHT[tail][name];
  if (alt === null) return null;
  const id = (alt || name) + '_' + tail;
  return figs.has(id) ? id : null;
}

/** 자리의 사람에게 몸 · 색 · 키를 준다. 색은 선형 [r,g,b] × 7 */
function dressPeople(people, venue, figs) {
  const row = venue.row, P = CROWD_PALETTE;
  const H = (i, b) => hashF(venue.cast % 100003 + i * 131 + 7, b);
  const used = new Map();
  const rgb = (hex) => col(hex).toArray();
  for (const q of people) {
    const i = q.i, stand = q.kind === 'stand';
    let list = CAST[q.kind] || CAST.stand;
    if (stand && H(i, 31) < row.crowd.kids) list = CAST.kid;
    let name = pick(list, H(i, 33));
    if (used.get(q.group) === name) name = pick(list, H(i, 35));   // 곁의 사람과 같은 몸을 되도록 피한다
    used.set(q.group, name);
    q.fig = figs.has(name) ? name : figs.keys().next().value;
    const kid = CAST.kid.includes(name), grey = CAST.greyish.includes(name) && H(i, 37) < 0.7;
    q.sy = kid ? 0.88 + H(i, 41) * 0.22 : stand ? 0.94 + H(i, 41) * 0.12 : 0.98 + H(i, 41) * 0.05;
    q.sx = 0.93 + H(i, 43) * 0.17;
    q.ph = H(i, 47);
    const g = H(q.group, 53);
    q.fan = g < row.crowd.home ? 0 : g < row.crowd.home + row.crowd.away ? 1 : -1;
    q.wear = q.fan >= 0 && H(i, 59) < row.crowd.wear;
    q.pal = [rgb(SKIN[pickWeighted(P.skin, H(i, 61))]), rgb(pick(grey ? P.grey : P.hair, H(i, 67))), rgb(pick(P.top, H(i, 71))),
      rgb(pick(P.bottom, H(i, 73))), rgb(pick(P.shoes, H(i, 79))), rgb(pick(P.hat, H(i, 83))), rgb(P.eyes)];
  }
}

/** 삼각형 한도 안에서 가까운 사람부터 온전한 몸을 준다. tail = '' | '_lo' | '_xs' */
function chooseDetail(people, figs, budget, hiCap) {
  const tris = (name) => figs.get(name).index.length / 3;
  const light = people.map((q) => { const xs = lightName(figs, q.fig, 'xs'), lo = lightName(figs, q.fig, 'lo'); return { q, lo: lo || q.fig, base: xs || lo || q.fig }; });
  let sum = 0;
  for (const l of light) { l.name = l.base; l.near = Math.abs(l.q.x) * 0.55 + Math.abs(-15 - l.q.z) + (l.q.z > 0 ? 6 : 0); sum += tris(l.name); }
  const order = light.slice().sort((a, b) => a.near - b.near || a.q.i - b.q.i);
  let hi = 0;
  for (const l of order) { const d = tris(l.q.fig) - tris(l.name); if (hi < hiCap && sum + d <= budget) { l.name = l.q.fig; sum += d; hi++; } }
  for (const l of order) if (l.name === l.base && l.lo !== l.base) { const d = tris(l.lo) - tris(l.base); if (sum + d <= budget) { l.name = l.lo; sum += d; } }
  for (const l of light) { l.q.hi = l.name === l.q.fig; l.q.body = l.name; }
  return sum;
}

const PEOPLE_HEAD = `
attribute vec3 aCheer; attribute vec3 aClap; attribute vec4 aWho; attribute vec4 aAt;
uniform float uT; uniform vec2 uArms, uClap, uJoy, uSad, uLean;`;
// aWho = (박자 0…1, 응원하는 쪽 0 · 1 · 0.5, 앉음 0 · 1, 안 씀)  aAt = (발 x, y, z, 보는 방향)
const PEOPLE_BODY = `
  { float ph = aWho.x, s = aWho.y, mid = 1.0 - abs(s * 2.0 - 1.0), sit = aWho.z;
    #define HKSIDE(v) mix(mix(v.x, v.y, step(0.5, s)), max(v.x, v.y) * 0.72, mid)
    float arms = HKSIDE(uArms), clap = HKSIDE(uClap), joy = HKSIDE(uJoy), sad = HKSIDE(uSad), lean = HKSIDE(uLean);
    float up = smoothstep(ph * 0.5, ph * 0.5 + 0.45, max(arms, joy * 0.95)) * (0.9 + 0.1 * sin(uT * (7.0 + ph * 3.0) + ph * 41.0));
    float beat = sin(uT * (15.0 + ph * 4.0) + ph * 37.0);
    float cl = (1.0 - up) * smoothstep(ph * 0.55, ph * 0.55 + 0.3, clap) * (0.8 + 0.2 * beat);
    vec3 hkm = aCheer * up + aClap * cl;
    float h = max(0.0, position.y - aAt.y);
    float hop = abs(sin(uT * (5.4 + ph * 1.8) + ph * 29.0)) * joy;
    hkm.y += hop * mix(0.17, 0.035, sit);
    vec2 fw = vec2(sin(aAt.w), cos(aAt.w));
    float k = (lean * 0.075 + sad * 0.10) * (1.0 - joy) + 0.010 * sin(uT * (0.55 + ph * 0.5) + ph * 50.0);
    hkm.xz += fw * k * h * h + vec2(fw.y, -fw.x) * 0.012 * h * sin(uT * (0.42 + ph * 0.4) + ph * 23.0);
    hkm.y -= sad * 0.03 * h;
    transformed += hkm; }`;

function peopleMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PEOPLE_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + PEOPLE_BODY);
  };
  m.customProgramCacheKey = () => 'venue-people';
  return m;
}

function mergePeople(list, figs, center) {
  let nv = 0, ni = 0;
  for (const q of list) { const f = figs.get(q.body); q.at = nv; nv += f.n; ni += f.index.length; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), colr = new Float32Array(nv * 3), cheer = new Float32Array(nv * 3), clap = new Float32Array(nv * 3);
  const who = new Float32Array(nv * 4), at = new Float32Array(nv * 4), index = new Uint32Array(ni);
  let ip = 0;
  for (const q of list) {
    const f = figs.get(q.body), c = Math.cos(q.yaw), s = Math.sin(q.yaw), o = q.at;
    for (let i = 0; i < f.n; i++) {
      const a = i * 3, b = (o + i) * 3, d = (o + i) * 4;
      const x = f.pos[a] * q.sx, y = f.pos[a + 1] * q.sy, z = f.pos[a + 2] * q.sx;
      pos[b] = q.x + x * c + z * s; pos[b + 1] = q.y + y; pos[b + 2] = q.z - x * s + z * c;
      const nx = f.nor[a], nz = f.nor[a + 2];
      nor[d] = (nx * c + nz * s) * 127; nor[d + 1] = f.nor[a + 1] * 127; nor[d + 2] = (-nx * s + nz * c) * 127;
      for (const [src, dst] of [[f.cheer, cheer], [f.clap, clap]]) {
        const dx = src[a] * q.sx, dz = src[a + 2] * q.sx;
        dst[b] = dx * c + dz * s; dst[b + 1] = src[a + 1] * q.sy; dst[b + 2] = -dx * s + dz * c;
      }
      who[d] = q.ph; who[d + 1] = q.fan < 0 ? 0.5 : q.fan === 0 ? center.home : 1 - center.home; who[d + 2] = q.kind === 'stand' ? 0 : 1;
      at[d] = q.x; at[d + 1] = q.y; at[d + 2] = q.z; at[d + 3] = q.yaw;
    }
    for (let i = 0; i < f.index.length; i++) index[ip++] = o + f.index[i];
  }
  const g = new THREE.BufferGeometry();
  const A = (name, arr, size, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(arr, size, norm));
  A('position', pos, 3); A('normal', nor, 4, true); A('color', colr, 3); A('aCheer', cheer, 3); A('aClap', clap, 3); A('aWho', who, 4); A('aAt', at, 4);
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(index) : index, 1));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.8;                            // 팔을 들고 뛰는 만큼
  return g;
}

function paintPerson(q, f, arr) {
  for (let i = 0; i < f.n; i++) {
    const c = f.part[i] === TOP_ && q.shirt ? q.shirt : q.pal[f.part[i]], k = f.part[i] === EYES_ ? 1 : f.shade[i], b = (q.at + i) * 3;
    arr[b] = c[0] * k; arr[b + 1] = c[1] * k; arr[b + 2] = c[2] * k;
  }
}

/** 발밑과 소품 밑의 부드러운 그늘 (모든 품질): [x, z, 반지름 x, 반지름 z, 돌림각, 진하기][] → 메시 하나 */
function contactShade(list) {
  const SEG = 12, pos = [], colr = [], idx = [];
  for (const [x, z, rx, rz, yaw, a] of list) {
    const c = Math.cos(yaw), s = Math.sin(yaw), o = pos.length / 3;
    pos.push(x, 0.017, z); colr.push(0, 0, 0, a);
    for (let r = 1; r <= 2; r++) for (let i = 0; i < SEG; i++) {
      const t = (i / SEG) * Math.PI * 2, u = Math.cos(t) * rx * (r === 1 ? 0.55 : 1), w = Math.sin(t) * rz * (r === 1 ? 0.55 : 1);
      pos.push(x + u * c + w * s, 0.017, z - u * s + w * c); colr.push(0, 0, 0, r === 1 ? a * 0.72 : 0);
    }
    for (let i = 0; i < SEG; i++) {
      const a1 = o + 1 + i, b1 = o + 1 + ((i + 1) % SEG), a2 = a1 + SEG, b2 = b1 + SEG;
      idx.push(o, b1, a1, a1, b1, a2, b1, b2, a2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.name = 'venueShade';
  m.renderOrder = 2;
  return m;
}

/** 품질 단계 → 사람 { k 그릴 비율, tris 삼각형 한도, hi 온전한 몸의 수 } */
function peopleBudget(quality, row) {
  const d = quality.crowdDensity ?? 1;
  const t = d >= 1 ? { k: 1, tris: 72000, hi: 40 } : d >= 0.5 ? { k: 1, tris: 64000, hi: 24 } : { k: 0.65, tris: 40000, hi: 8 };
  if (row.crowd.exact) t.k = 1;
  return t;
}

/**
 * buildSpectators({ venue, quality, entries, catalog, mood }) → crowd.js 와 같은 쓰임의 관중
 * { group, count, seats, ultras, homeSign, stats: { fans, cards, tris }, setTeams(match), update(dt, realDt, match), dispose() }
 */
export async function buildSpectators({ venue, quality, entries, catalog, mood, assets = null }) {
  const group = new THREE.Group();
  group.name = 'venuePeople';
  const Z = () => new THREE.Vector2();
  const U = { uT: { value: 0 }, uArms: { value: Z() }, uClap: { value: Z() }, uJoy: { value: Z() }, uSad: { value: Z() }, uLean: { value: Z() } };
  const budget = peopleBudget(quality, venue.row);
  const n = venue.count > 0 ? Math.round(venue.count * (venue.count <= 40 ? 1 : budget.k)) : 0;
  const stands = {};
  for (const s of venue.row.people) if (s.kind === 'seats') stands[s.prop] = { seats: standSeats(entries, s.prop, (catalog.get(s.prop) || {}).meta) };
  const everybody = n ? placePeople({ venue, n, stands }) : [];
  // 앉거나 선 사람은 영웅 경기장의 관중과 같은 그림 사람(crowd.js)이고, 돗자리에 앉은 사람만 입체 몸이다
  const drawn = everybody.filter((q) => q.kind !== 'floor'), people = everybody.filter((q) => q.kind === 'floor');
  const figs = people.length ? await loadFigures() : null;
  if (!figs) people.length = 0;
  let tris = 0;
  const meshes = [];
  const crowd = drawn.length ? await paintedPeople(drawn) : null;
  if (crowd) { group.add(crowd.group); tris += drawn.length * 6; }
  if (people.length) {
    dressPeople(people, venue, figs);
    tris += chooseDetail(people, figs, budget.tris, budget.hi);
    // 묶음: 먼 옆줄의 온전한 몸(그림자를 드리운다) · 먼 옆줄 왼쪽 / 오른쪽의 가벼운 몸 · 왼쪽 끝 · 오른쪽 끝 · 가까운 쪽 — 카메라 밖의 묶음은 통째로 걸러진다
    const lots = new Map();
    for (const q of people) {
      const k = Math.abs(q.x) > F.halfLength + 1.5 && q.kind !== 'seats' ? (q.x < 0 ? 'left' : 'right') : q.z > 0 ? 'near' : q.hi ? 'front' : q.x < 0 ? 'farL' : 'farR';
      if (!lots.has(k)) lots.set(k, []);
      lots.get(k).push(q);
    }
    const mat = peopleMaterial(U), cast = quality.shadowCasters === 'near' || quality.shadowCasters === 'all';
    for (const [k, list] of lots) {
      const mesh = new THREE.Mesh(mergePeople(list, figs, { home: venue.homeTeam }), mat);
      mesh.name = 'people:' + k;
      mesh.castShadow = cast && k !== 'farL' && k !== 'farR';
      mesh.receiveShadow = true;
      group.add(mesh);
      meshes.push({ mesh, list });
    }
  }
  const fans = people.filter((q) => q.wear);
  const all = [...drawn, ...people];
  const seats = all.map((q) => ({ wx: q.x, wy: q.y + 0.9, wz: q.z }));
  const ultras = [0, 1].map((t) => all.map((q, k) => k).filter((k) => all[k].fan >= 0 && (all[k].fan === 0 ? venue.homeTeam : 1 - venue.homeTeam) === t));

  /** 자리의 사람 → 그림 사람: 옷 · 키 · 응원하는 쪽은 여기서 정하고, 몸과 얼굴은 crowd.js 가 고른다 */
  async function paintedPeople(list) {
    const row = venue.row, H = (i, b) => hashF(venue.cast % 100003 + i * 131 + 7, b);
    const given = list.map((q) => {
      const g = H(q.group, 53), kid = q.kind === 'stand' && H(q.i, 31) < row.crowd.kids;
      q.fan = g < row.crowd.home ? 0 : g < row.crowd.home + row.crowd.away ? 1 : -1;
      q.wear = q.fan >= 0 && H(q.i, 59) < row.crowd.wear;
      q.sx = kid ? 0.8 : 1; q.hi = true;
      return { M: new THREE.Matrix4().makeRotationY(q.yaw).setPosition(q.x, q.y, q.z), x: 0, y: 0.45, z: 0, row: 1, rk: q.group, col: q.i * 3, src: 5, stands: q.kind === 'stand',
        team: q.fan < 0 ? -1 : q.fan === 0 ? venue.homeTeam : 1 - venue.homeTeam, wear: q.wear, top: pick(CROWD_PALETTE.top, H(q.i, 71)), size: kid ? 0.70 + 0.12 * H(q.i, 41) : 0.93 + 0.10 * H(q.i, 41) };
    });
    return (await import('./crowd.js')).buildCrowd({ stands: [], given, pitchId: 'dirt', mood, assets, texMax: quality.textureMaxSize }).catch((e) => { console.warn('[hk:venue] people failed', e); return null; });
  }

  function paint(match) {
    const main = match ? teamPalette(match).main.map((c) => c.toArray()) : null;
    for (const q of fans) q.shirt = main ? main[q.fan === 0 ? venue.homeTeam : 1 - venue.homeTeam] : null;
    for (const { mesh, list } of meshes) {
      const a = mesh.geometry.attributes.color;
      for (const q of list) paintPerson(q, figs.get(q.body), a.array);
      a.needsUpdate = true;
    }
  }
  paint(null);

  return {
    group, count: all.length, seats, ultras, homeSign: venue.homeTeam === 0 ? 1 : -1, people: all,
    stats: { fans: all.length, cards: 0, tris: Math.round(tris), told: venue.told, hi: all.filter((q) => q.hi).length, wear: all.filter((q) => q.wear).length },
    shade: all.filter((q) => q.kind !== 'seats').map((q) => (q.kind === 'floor' ? [q.x, q.z, 0.5, 0.46, q.yaw, 0.42] : q.kind === 'bench' ? [q.x + Math.sin(q.yaw) * 0.4, q.z + Math.cos(q.yaw) * 0.4, 0.27, 0.24, q.yaw, 0.34] : [q.x, q.z, 0.34 * q.sx, 0.27, q.yaw, 0.46])),
    setTeams(match) { paint(match); if (crowd) crowd.setTeams(match); },
    update(dt, realDt, match) {
      if (crowd) crowd.update(dt, realDt, match);
      U.uT.value = (U.uT.value + dt) % 3600;
      U.uArms.value.set(mood.armsUp0, mood.armsUp1);
      U.uClap.value.set(mood.clap0, mood.clap1);
      U.uJoy.value.set(mood.celebrate0, mood.celebrate1);
      U.uSad.value.set(mood.despair0, mood.despair1);
      U.uLean.value.set(mood.lean0, mood.lean1);
    },
    dispose() { if (crowd) { group.remove(crowd.group); crowd.dispose(); } disposeObject(group); },
  };
}

// ── 손 글씨 현수막 · 가게 광고판 · 기둥 전광판 ─────────────────────────────────

const FONT_BIG = '"HK Title", "HK UI", sans-serif', FONT_HAND = '"HK UI", "HK Title", sans-serif';

/** 글자를 쓰는 캔버스 그림: 먼저 있는 글꼴로 그리고, 한글 글꼴이 오면 한 번 다시 그린다 */
function textPanel(w, h, text, draw) {
  const tex = canvasTexture(w, h, draw, { srgb: true, aniso: 8, flipY: true });
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('40px "HK Title"', text), document.fonts.load('40px "HK UI"', text)])
      .then(() => { draw(tex.image.getContext('2d'), tex.image.width, tex.image.height); tex.needsUpdate = true; }, () => {});
  }
  return tex;
}

function fitFont(g, text, px, max, font) {
  g.font = px + 'px ' + font;
  const w = g.measureText(text).width;
  if (w > max) g.font = Math.floor((px * max) / w) + 'px ' + font;
}

/** 손으로 쓴 천: 글자마다 크기 · 높이 · 기울기가 조금씩 다르다 */
function drawCloth(venue, text, ink) {
  return (g, w, h) => {
    const r = (i, b) => hashF(venue.seed % 99991 + i * 17, b) - 0.5;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#F3EFE2'; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.07; g.fillStyle = '#8A7A5C';
    for (let i = 0; i < 26; i++) g.fillRect((r(i, 1) + 0.5) * w, 0, 3 + (r(i, 2) + 0.5) * 16, h);   // 접힌 자국과 천의 결
    g.globalAlpha = 0.5; g.fillStyle = ink; g.fillRect(w * 0.03, h * 0.88, w * 0.94, h * 0.035);
    g.globalAlpha = 1;
    const chars = Array.from(text);
    fitFont(g, text, Math.round(h * 0.72), w * 0.86, FONT_HAND);
    const font = g.font, wide = g.measureText(text).width * 1.04;
    let x = (w - wide) / 2;
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = h * 0.018; g.lineJoin = 'round';
    chars.forEach((ch, i) => {
      g.font = font;
      const cw = g.measureText(ch).width * 1.04;
      g.save();
      g.translate(x + cw / 2, h * 0.47 + r(i, 3) * h * 0.09);
      g.rotate(r(i, 4) * 0.13);
      const k = 1 + r(i, 5) * 0.14; g.scale(k, k);
      g.fillText(ch, -cw / 2, 0); g.strokeText(ch, -cw / 2, 0);
      g.restore();
      x += cw;
    });
  };
}

function drawShop(g, x, y, w, h, [name, bg, fg, band, line]) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = bg; g.fillRect(x, y, w, h);
  g.fillStyle = band; g.fillRect(x, y, w * 0.035, h); g.fillRect(x + w * 0.965, y, w * 0.035, h);
  g.textBaseline = 'middle'; g.fillStyle = fg;
  g.textAlign = 'left'; fitFont(g, name, Math.round(h * 0.7), w * 0.56, FONT_BIG); g.fillText(name, x + w * 0.065, y + h * 0.53);
  g.textAlign = 'right'; fitFont(g, line, Math.round(h * 0.34), w * 0.31, FONT_HAND); g.fillText(line, x + w * 0.94, y + h * 0.55);
  g.restore();
}

/** 가게 두 곳 (이 구장에서는 늘 같은 가게다) */
export function shopsOf(venue) {
  const n = SHOPS.length, a = (hashF(venue.seed % 99991, 5) * n) | 0;
  return [SHOPS[a], SHOPS[(a + 1 + ((hashF(venue.seed % 99991, 6) * (n - 1)) | 0)) % n]];
}

export function clothText(venue) {
  const c = venue.row.cloth;
  if (!c) return '';
  const list = c.texts.filter((t) => (venue.nick || !t.includes('{nick}')) && (venue.dong || !t.includes('{dong}')));
  return pick(list, hashF(venue.seed % 99991, 7)).replace('{nick}', venue.nick).replace('{dong}', venue.dong);
}

const quad = (w, h, m, uv = null) => {
  const g = new THREE.PlaneGeometry(w, h);
  if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1])); }
  return g.applyMatrix4(m);
};
const panelAt = (e, meta, lift = 0.012) => entryMatrix(e).multiply(new THREE.Matrix4().makeTranslation(meta.panel.centre[0], meta.panel.centre[1], meta.panel.centre[2] + lift));

/** 기둥 전광판: 초록 판에 흰 숫자. 점수 · 초 · 팀 이름이 바뀔 때만 다시 그린다 */
function buildPost(e, meta) {
  const W = 512, H = Math.round((512 * meta.panel.size[1]) / meta.panel.size[0]);
  const s = { home: 'HOME', away: 'AWAY', a: 0, b: 0, clock: '00:00', c0: '#3A6FD8', c1: '#D84A3A' };
  const draw = (g) => {
    g.fillStyle = '#1D4A38'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#255A45'; g.fillRect(10, 10, W - 20, H - 20);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [x, name, c, v] of [[118, s.home, s.c0, s.a], [W - 118, s.away, s.c1, s.b]]) {
      g.fillStyle = c; g.fillRect(x - 82, 24, 164, 10);
      g.fillStyle = '#F4F1E4'; fitFont(g, name, 44, 168, FONT_BIG); g.fillText(name, x, 62);
      g.fillStyle = '#F4F1E4'; g.fillRect(x - 56, 92, 112, 150);                              // 넘기는 숫자판
      g.fillStyle = '#C9C4B2'; g.fillRect(x - 56, 166, 112, 3);
      g.fillStyle = '#20242A'; g.font = '132px ' + FONT_BIG; g.fillText(String(v), x, 172);
    }
    g.fillStyle = '#F4D36B'; g.font = '46px ' + FONT_BIG; g.fillText(s.clock, W / 2, 168);
  };
  const tex = textPanel(W, H, 'HOME0123456789:', draw);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });
  const mesh = new THREE.Mesh(quad(meta.panel.size[0], meta.panel.size[1], panelAt(e, meta)), mat);
  mesh.name = 'venuePost';
  mesh.receiveShadow = true;
  let key = -1, names = '';
  return {
    mesh,
    sync(m) {
      if (!m) return;
      const c = m.clock || { ticks: 0, limit: 0 }, sc = m.score || [0, 0], t = m.teams || [];
      const secs = c.limit > 0 ? Math.max(0, Math.ceil((c.limit - c.ticks) / 60)) : Math.floor((c.ticks || 0) / 60);
      const k = ((sc[0] | 0) * 64 + (sc[1] | 0)) * 8192 + secs;
      const nm = t[0] && t[1] ? t[0].short + '|' + t[1].short : '';
      if (k === key && nm === names) return;
      key = k; names = nm;
      s.a = sc[0] | 0; s.b = sc[1] | 0;
      s.clock = String((secs / 60) | 0).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
      if (t[0]) { s.home = t[0].short || 'HOME'; s.c0 = (t[0].colors && t[0].colors.primary) || s.c0; }
      if (t[1]) { s.away = t[1].short || 'AWAY'; s.c1 = (t[1].colors && t[1].colors.primary) || s.c1; }
      draw(tex.image.getContext('2d'));
      tex.needsUpdate = true;
    },
  };
}

/** 석회로 그은 줄: 조금씩 휘고 굵기가 다르고 군데군데 지워졌다. 규격(골 지역 · 원 · 점)은 pitch.js 의 lineGeometry 와 같다 */
export function limeLines(seed, { wobble = 0.05, gap = 0.05, width = 0.1 } = {}) {
  const b = createStripBuilder(0.012);
  const L = F.halfLength, W = F.halfWidth, ga = F.goalArea;
  let id = 0;
  const run = (point, len) => {                              // point(t 0…1) → [x, z]
    const me = ++id * 97, n = Math.max(3, Math.round(len / 0.55));
    const off = (t) => {                                    // 부드러운 휨: 값 잡음을 2.4 m 마다
      const u = (t * len) / 2.4, i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f);
      return ((hashF(seed + me, i) - 0.5) * (1 - s) + (hashF(seed + me, i + 1) - 0.5) * s) * 2 * wobble * Math.min(1, t * 8, (1 - t) * 8);
    };
    const at = (t) => {
      const [x, z] = point(t), [x1, z1] = point(Math.min(1, t + 1e-3)), [x0, z0] = point(Math.max(0, t - 1e-3));
      const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, o = off(t);
      return [x - (dz / l) * o, z + (dx / l) * o];
    };
    for (let i = 0; i < n; i++) {
      if (hashF(seed + me * 3, i) < gap) continue;
      const a = at(i / n), c = at((i + 1) / n + 0.002);
      b.segment(a[0], a[1], c[0], c[1], width * (0.78 + 0.44 * hashF(seed + me * 5, i)));
    }
  };
  const line = (x0, z0, x1, z1) => run((t) => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], Math.hypot(x1 - x0, z1 - z0));
  const arc = (cx, cz, r, a0, a1) => run((t) => { const a = a0 + (a1 - a0) * t; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }, Math.abs(a1 - a0) * r);
  line(-L, -W, L, -W); line(-L, W, L, W); line(-L, -W, -L, W); line(L, -W, L, W); line(0, -W, 0, W);
  arc(0, 0, F.centerCircleRadius, 0, Math.PI * 2);
  b.disc(0, 0, 0.17, 9);
  const small = { depth: 2.5, halfWidth: 3.75 }, spot = 5;
  for (const s of [-1, 1]) {
    const gx = s * L, fx = s * (L - ga.depth), sx = s * (L - small.depth), px = s * (L - spot), r = 3.2;
    line(fx, -ga.halfWidth, fx, ga.halfWidth); line(gx, -ga.halfWidth, fx, -ga.halfWidth); line(gx, ga.halfWidth, fx, ga.halfWidth);
    line(sx, -small.halfWidth, sx, small.halfWidth); line(gx, -small.halfWidth, sx, -small.halfWidth); line(gx, small.halfWidth, sx, small.halfWidth);
    b.disc(px, 0, 0.13, 8);
    const a = Math.acos(Math.min(1, (ga.depth - spot) / r));
    if (s > 0) arc(px, 0, r, Math.PI - a, Math.PI + a); else arc(px, 0, r, -a, a);
  }
  return b.geometry();
}

// ── 마당 그림 ─────────────────────────────────────────────────────────────────

const rgba = (hex, a) => { const c = new THREE.Color(hex), v = Math.round(c.getHex(THREE.SRGBColorSpace)); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
/** 가장자리가 사라지는 얼룩. 같은 색의 투명으로 끝나 검은 테가 생기지 않는다 */
function smudge(g, x, y, rx, ry, hex, a, turn = 0) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(rx, ry);
  const d = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  d.addColorStop(0, rgba(hex, a)); d.addColorStop(0.55, rgba(hex, a * 0.6)); d.addColorStop(1, rgba(hex, 0));
  g.fillStyle = d; g.fillRect(-1, -1, 2, 2); g.restore();
}
function grit(g, w, h, rnd, n, size, colors, a) {
  g.globalAlpha = a;
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(rnd() * colors.length) | 0]; const s = size * (0.5 + rnd()); g.fillRect(rnd() * w, rnd() * h, s, s * (0.6 + rnd() * 0.5)); }
  g.globalAlpha = 1;
}
function blades(g, w, h, rnd, n, len, colors, a) {
  g.globalAlpha = a; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, l = len * (0.5 + rnd());
    g.strokeStyle = colors[(rnd() * colors.length) | 0]; g.lineWidth = Math.max(1, len * 0.18);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * l, y - l); g.stroke();
  }
  g.globalAlpha = 1;
}

/** 경기장 판(50 × 32 m): 흙바닥, 닳은 골문 앞과 가운데, 발자국, 비질 자국. edge 'grass' 면 줄 밖을 풀로 덮는다 */
function yardTexture(venue, look, w) {
  const y = venue.row.ground.yard, [c0, c1] = look.ground.colors, h = Math.round((w * PLATE.halfZ) / PLATE.halfX), m = w / (PLATE.halfX * 2);
  const rnd = seeded('yard:' + venue.seed), X = (x) => (x + PLATE.halfX) * m, Z = (z) => (z + PLATE.halfZ) * m;
  return canvasTexture(w, h, (g) => {
    g.fillStyle = c0; g.fillRect(0, 0, w, h);
    const light = shadeHex(c0, 1.09), dark = c1;
    for (let i = 0; i < 46; i++) smudge(g, rnd() * w, rnd() * h, (2.2 + rnd() * 5) * m, (1.2 + rnd() * 2.6) * m, rnd() < 0.5 ? light : dark, 0.3 * y.mottle, (rnd() - 0.5) * 0.8);
    // 많이 밟은 곳: 골문 앞 · 가운데 · 골 지역 앞은 흙이 파여 밝고 매끈하다
    for (const [x, z, rx, rz, a] of [[-22.4, 0, 2.6, 3.6, 0.7], [22.4, 0, 2.6, 3.6, 0.7], [0, 0, 3.4, 2.6, 0.45], [-15.5, 0.6, 4, 3.4, 0.35], [15.5, -0.6, 4, 3.4, 0.35], [-8, 11.5, 6, 1.6, 0.3], [8, -11.5, 6, 1.6, 0.3]]) {
      smudge(g, X(x), Z(z), rx * m, rz * m, light, a * y.wear);
      for (let i = 0; i < 5; i++) smudge(g, X(x + (rnd() - 0.5) * rx * 1.4), Z(z + (rnd() - 0.5) * rz * 1.4), (0.3 + rnd() * 0.6) * m, (0.2 + rnd() * 0.3) * m, shadeHex(c1, 0.86), 0.34 * y.wear, rnd() * 3);
    }
    // 비질 자국: 옅은 줄이 나란히
    g.lineWidth = Math.max(1, 0.05 * m);
    for (let i = 0; i < y.rake; i++) {
      const x = rnd() * w, z = rnd() * h, a = -0.25 + rnd() * 0.5, len = (3 + rnd() * 5) * m;
      g.strokeStyle = rgba(shadeHex(c1, 0.9), 0.16);
      for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(x - Math.sin(a) * k * 0.14 * m, z + Math.cos(a) * k * 0.14 * m); g.lineTo(x + Math.cos(a) * len - Math.sin(a) * k * 0.14 * m, z + Math.sin(a) * len + Math.cos(a) * k * 0.14 * m); g.stroke(); }
    }
    grit(g, w, h, rnd, 2600, 0.055 * m, [shadeHex(c0, 1.14), shadeHex(c1, 0.8), shadeHex(c1, 0.9)], 0.55);
    grit(g, w, h, rnd, y.stones, 0.09 * m, ['#D8CDB8', '#8F867A', '#A79C8B'], 0.7);
    for (let i = 0; i < 150; i++) { const x = rnd() * w, z = rnd() * h, a = rnd() * 6.28; smudge(g, x, z, 0.15 * m, 0.06 * m, shadeHex(c1, 0.78), 0.4, a); smudge(g, x + Math.cos(a) * 0.4 * m, z + Math.sin(a) * 0.4 * m + 0.12 * m, 0.15 * m, 0.06 * m, shadeHex(c1, 0.78), 0.34, a); }
    if (y.edge === 'grass') {
      // 줄 밖 0.25 m 부터 풀. 가장자리는 들쭉날쭉하고 안쪽으로 몇 포기가 번진다
      const o = look.ground.outer, L = F.halfLength + 0.25, W = F.halfWidth + 0.25;
      g.fillStyle = o;
      for (const [x, z, a, b] of [[-PLATE.halfX, -PLATE.halfZ, PLATE.halfX * 2, PLATE.halfZ - W], [-PLATE.halfX, W, PLATE.halfX * 2, PLATE.halfZ - W], [-PLATE.halfX, -PLATE.halfZ, PLATE.halfX - L, PLATE.halfZ * 2], [L, -PLATE.halfZ, PLATE.halfX - L, PLATE.halfZ * 2]]) g.fillRect(X(x), Z(z), a * m, b * m);
      for (let i = 0; i < 900; i++) {
        const along = rnd() < 0.62, s = rnd() < 0.5 ? -1 : 1, x = along ? (rnd() * 2 - 1) * PLATE.halfX : s * (L + (rnd() - 0.42) * 0.5), z = along ? s * (W + (rnd() - 0.42) * 0.5) : (rnd() * 2 - 1) * PLATE.halfZ;
        smudge(g, X(x), Z(z), (0.12 + rnd() * 0.3) * m, (0.1 + rnd() * 0.2) * m, rnd() < 0.5 ? o : shadeHex(o, 0.9), 0.9);
      }
    }
  }, { srgb: true, flipY: true, aniso: 8 });
}

/** 바깥 땅의 반복 무늬. 되풀이가 눈에 띄지 않게 큰 얼룩을 넣지 않는다 */
function outerTexture(venue, look) {
  const o = look.ground.outer, rnd = seeded('outer:' + venue.id), grass = venue.row.ground.yard.edge === 'grass';
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = o; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) smudge(g, 40 + rnd() * (w - 80), 40 + rnd() * (h - 80), 18 + rnd() * 24, 12 + rnd() * 18, shadeHex(o, rnd() < 0.5 ? 1.05 : 0.95), 0.4);
    if (grass) blades(g, w, h, rnd, 2600, 7, [shadeHex(o, 1.16), shadeHex(o, 0.86), mixHex(o, '#C9C06A', 0.25)], 0.5);
    else grit(g, w, h, rnd, 2200, 2.4, [shadeHex(o, 1.12), shadeHex(o, 0.86), '#A09684'], 0.45);
  }, { srgb: true, repeat: true, aniso: 4 });
  tex.repeat.set(66, 66);
  return tex;
}

function swapMap(mesh, tex) {
  const old = mesh.material.map;
  mesh.material.map = tex;
  if (old && old.isCanvasTexture) old.dispose();
}

// ── 조립 ─────────────────────────────────────────────────────────────────────

const LOUD_EVENTS = { goal: 'goal', kickoff: 'sweep' };

/**
 * applyVenue({ venue, pitch, catalog, quality, assets }) → Dress
 * Dress = { pitch, catalog, entries, group, show, people({ mood }) → 관중, dress({ ground, goals, props, crowd }) → Promise, mutes(ev), sync(match), info() }
 *   pitch   look 만 바뀐 사본 (id · 물리 · 해저드는 그대로라 시뮬레이션과 어긋나지 않는다)
 *   entries layoutFor 가 돌려주는 것과 같은 모양의 배치. 펜스 띠 · 장터 소품 · 큰 관중석 · 전광판이 들어 있지 않다
 */
export async function applyVenue({ venue, pitch, catalog, quality, assets = null }) {
  const row = venue.row;
  const own = assets ? await assets.json(VENUE_INDEX) : null;
  const cat = new Map(catalog);
  for (const [id, e] of buildCatalog([own])) cat.set(id, e);
  const entries = venueEntries(row, venue.count);
  const metaOf = (id) => (cat.get(id) || {}).meta || null;
  const group = new THREE.Group();
  group.name = 'venue:' + row.id;
  let post = null, goalCam = null;
  const texts = [];

  // 현수막
  const ce = row.cloth ? entries.find((e) => e.opt.cloth) : null, cm = ce ? metaOf(ce.prop) : null;
  if (cm && cm.panel) {
    const text = clothText(venue), ink = pick(row.cloth.ink, hashF(venue.seed % 99991, 8));
    const [w, h] = cm.panel.size, g = new THREE.PlaneGeometry(w, h, 14, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {                      // 가운데가 처지고 바람에 조금 부푼 천
      const u = (p.getX(i) / w) * 2;
      p.setY(i, p.getY(i) - 0.07 * (1 - u * u)); p.setZ(i, 0.05 * Math.sin(u * 4.4 + 1) * (1 - u * u));
    }
    g.computeVertexNormals();
    const tex = textPanel(1024, Math.round((1024 * h) / w), text, drawCloth(venue, text, ink));
    const m = new THREE.Mesh(g.applyMatrix4(panelAt(ce, cm, 0.02)), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
    m.name = 'venueCloth';
    m.castShadow = quality.shadowCasters === 'near' || quality.shadowCasters === 'all';
    group.add(m);
    texts.push(text);
  }
  // 가게 광고판: 그림 한 장에 두 가게
  const be = entries.filter((e) => e.opt && e.opt.board !== undefined);
  if (row.boards && be.length) {
    const meta = metaOf(be[0].prop), shops = shopsOf(venue);
    if (meta && meta.panel) {
      const [w, h] = meta.panel.size, k = be.length;
      const tex = textPanel(1024, Math.round((1024 * h * k) / w), shops.map((s) => s[0] + s[4]).join(''), (g, cw, ch) => be.forEach((e, i) => drawShop(g, 0, (ch * i) / k, cw, ch / k, shops[e.opt.board % shops.length])));
      const geo = BufferGeometryUtils.mergeGeometries(be.map((e, i) => quad(w, h, panelAt(e, meta), [0, 1 - (i + 1) / k, 1, 1 - i / k])));
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0 }));
      m.name = 'venueBoards';
      m.receiveShadow = true;
      group.add(m);
      texts.push(...be.map((e) => shops[e.opt.board % shops.length][0]));
    }
  }
  // 기둥 전광판
  const pe = entries.find((e) => e.opt && e.opt.post), pm = pe ? metaOf(pe.prop) : null;
  if (pm && pm.panel) { post = buildPost(pe, pm); group.add(post.mesh); }

  return {
    venue, pitch: { ...pitch, look: overlay(pitch.look, row.look) }, catalog: cat, entries, group, show: row.show,
    people: ({ mood }) => buildSpectators({ venue, quality, entries, catalog: cat, mood, assets }),
    /** 지어진 바닥 · 골대에 구장의 줄과 골대 틀을 입히고 발밑 그늘을 깐다 */
    async dress({ ground, goals, crowd = null }) {
      if (row.ground.yard && ground && ground.ground) {
        const look = overlay(pitch.look, row.look);
        swapMap(ground.ground, yardTexture(venue, look, Math.max(512, Math.min(1536, quality.textureMaxSize || 1024))));
        if (ground.outer) swapMap(ground.outer, outerTexture(venue, look));
      }
      if (row.ground.lines && ground && ground.lines) {
        ground.lines.geometry.dispose();
        ground.lines.geometry = limeLines(venue.seed % 65521, row.ground.lines);
      }
      if (row.goal && goals && cat.has(row.goal)) {
        for (const g of goals.goals) {
          const old = g.group.children.find((o) => /^goalFrame/.test(o.name)), glb = old ? await loadGLB(cat.get(row.goal).path) : null;
          if (!glb) continue;
          let cast = false;
          old.traverse((o) => { if (o.isMesh) cast = cast || o.castShadow; });
          glb.scene.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = true; } });
          glb.scene.name = 'goalFrame';
          g.group.remove(old);
          disposeObject(old);
          g.group.add(glb.scene);
        }
      }
      const shade = (crowd && crowd.shade ? crowd.shade : []).slice();
      for (const e of entries) if (e.opt.blob) shade.push([e.position[0], e.position[2], e.opt.blob[0], e.opt.blob[1], e.rotationY, 0.4]);
      if (shade.length) group.add(contactShade(shade));
      goalCam = createGoalStage(sightsOf(entries, cat, crowd ? crowd.people : []));
    },
    /** 골 장면의 카메라와 자리 (venuecam.js). arena.js 가 내놓는다 */
    get goalCam() { return goalCam; },
    /** 무대 연출에 넘기지 않을 사건 (골 폭죽 · 번쩍임 · 킥오프 빛줄기) */
    mutes(ev) { const k = LOUD_EVENTS[ev.type]; return !!k && !row.show[k]; },
    sync(match) { if (post) post.sync(match); },
    info: () => ({ key: venue.key, tier: venue.tier, id: row.id, told: venue.told, texts }),
  };
}
