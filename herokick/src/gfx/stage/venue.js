// src/gfx/stage/venue.js — 도전 모드의 구장과 구경꾼 (CAREER_SPEC 11장). 담당 career-venue.
//# allFunctionsCalledOnLoad
// resolveVenue(context) 가 경기의 맥락(intent.context)에서 구장을 정하고, applyVenue 가 arena.js 의 조립 재료(색 · 배치 · 소품 목록 · 관중)를 바꿔 준다.
// 구장이 null 이면 arena.js 는 지금과 똑같이 짓는다. 이 파일은 구장이 있을 때만 literal 동적 import 로 온다 (R11).
// 단계마다 다른 것은 모두 src/data/career/venues.js 의 줄에 있다: V3 … V7 은 줄을 더하면 되고 여기서는 단계 번호를 보지 않는다.
// 결정적: 같은 맥락이면 같은 구장 · 같은 사람이다 (hashF · seeded). 시뮬레이션은 읽기만 한다.

import * as THREE from '../three.js';
import { BufferGeometryUtils } from '../three.js';
import { canvasTexture, disposeObject, loadGLB, renderer } from '../gltf.js';
import { ownDepth } from '../warmup.js';
import { BALANCE, getHero, whoOf } from '../../data/index.js';
import { getClub } from '../../data/career/leagues.js';
import { brandOf } from '../../data/career/gear.js';
import { CROWD_PALETTE, LIT_FROM, SHOPS, venueRow } from '../../data/career/venues.js';
import { hashF } from './crowdmood.js';
import { buildCatalog, entryMatrix } from './props.js';
import { PLATE } from './pitch.js';
import { dressFrame } from './goals.js';
import { createGoalStage, sightsOf } from './venuecam.js';
import { venuePlan } from './standplans.js';
import { col, createStripBuilder, mixHex, seeded, shadeHex } from './util.js';
import { again } from '../../core/retry.js';

export const VENUE_INDEX = 'props/index.venue.json';
const STOOL_PATH = 'props/venue_stool.glb';                  // 돗자리의 사람이 앉는 파란 의자 (앉는 높이 0.45 m = 그림 사람의 엉덩이)
const F = BALANCE.field;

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
  const cast = hashText(['cast', club, career.seed ?? '', career.season ?? '', career.round ?? '', ...(cupOf(v) === null ? [] : ['cup' + v.cup])].join(':'));      // 컵의 날은 라운드가 같다: 단계를 더해야 리그의 관중이 그대로 앉지 않는다
  return {
    key: ['v' + row.tier, club, count, homeTeam, cast.toString(36)].join('.'),
    tier: row.tier, id: row.id, row, told, count, club, dong: (c && c.dong) || '', city: (c && c.city) || '', nick: (c && c.nick) || '',
    homeTeam, seed, cast,
  };
}

/** 컵의 날의 단계 0 · 1 · 2(결승) | null 리그의 날 */
const cupOf = (v) => (v && Number.isInteger(v.cup) ? v.cup : null);

/** 하늘 → false 낮(경기장이 제 시간을 쓴다) | 'dusk' 노을 | 'lit' 조명을 켠 저녁. 도전 모드에서 큰 경기장을 쓰는 단계만: 맥락이 하늘을 말하지 않으면(핫케이크 리그) 언제나 'lit' (TOP_SPEC 8.2) */
export function skyOf(context) {
  const v = context && context.mode === 'career' && context.venue;
  if (!v || !(v.tier >= LIT_FROM) || venueRow(v.tier)) return false;
  return v.sky === false || v.sky === 'dusk' ? v.sky : 'lit';
}

// ── 큰 경기장을 빌려 쓰지 않는 단계의 관중석 (POLISH_SPEC 6.4) ────────────────
// 표에 줄이 없는 단계(핫케이크)는 영웅 경기의 길을 그대로 걷고 관중석의 설계만 제 것이다: 조명 · 골 장면 · 관중 소리는 빌려 쓰던 때와 같다.
// 줄: plan 설계 · full 화면이 말하는 가장 많은 수 (career_balance.js 의 crowd 의 끝) · floor 와 top 빈 날과 꽉 찬 날에 찬 자리의 몫 · cap 말한 수가 full 을 넘어도 여기까지 · ads 간판의 그림 (boards.js)
const GROUNDS = {
  3: { plan: 'V3', full: 2500, floor: 0, top: 0.96, cap: 1, ads: 'cloth' },
  4: { plan: 'V4', full: 8000, floor: 0.36, top: 0.96, cap: 0.96, ads: 'town' },
  5: { plan: 'V5', full: 30000, floor: 0.44, top: 0.90, cap: 0.90, ads: 'nation' },
};
const CLOTHS = ['s-L-', 'L-s-', '-sL-s', 'Ls--', 's-s-L'];     // 현수막의 차례
const FRAMES = [['#E8ECF2', '#22304E'], ['#F1E7CF', '#5A3A2A'], ['#E9EDE6', '#27463A'], ['#F0D9A0', '#33343B'], ['#DDE6EC', '#6B2F33']];      // 간판의 틀 [난간, 몸]

/**
 * groundPlan(intent.context) → { key, plan, share } | null   (순수 · 결정적)
 *   plan 관중석 설계(standplans.js)의 사본: 현수막의 차례와 간판의 색은 구장 주인의 이름이 고른다 · share 말한 수만큼 찬 자리의 몫 (floor … top)
 *   exact 그린 사람의 몫이 share 와 꼭 같다 (crowd.js. 컵케이크부터)
 *   plan 에 더하는 칸(있을 때만): air 날씨(weather.js) · host 원정석을 한쪽 끝에만 두는 날의 홈 팀 0 | 1 (crowd.js) · cup 컵의 결승: 어느 구장이든 전광 간판이고 센터서클 옆에 우승컵이 선다
 */
export function groundPlan(context) {
  const v = context && context.mode === 'career' && context.venue, row = v && !venueRow(v.tier) ? GROUNDS[v.tier] : null, base = row && venuePlan(row.plan);
  if (!base) return null;
  const club = typeof v.club === 'string' ? v.club : '', h = hashText('ground:' + club), cup = cupOf(v), air = typeof v.air === 'string' && v.air ? v.air : null;
  const share = Math.min(row.cap, row.floor + ((row.top - row.floor) * Math.max(0, Number(v.crowd) || 0)) / row.full);
  const host = v.tier >= 4 && cup === null && !v.neutral ? (context.career && context.career.home === false ? 1 : 0) : null;
  return {
    key: [row.plan, club, Math.round(share * 1000), ...(v.sky === undefined ? [] : [v.sky || 'day']), ...(air ? [air] : []), ...(host === 1 ? ['away'] : []), ...(cup === null ? [] : ['cup' + cup])].join('.'), share, ...(v.tier >= 4 ? { exact: true } : {}),
    plan: {
      ...base, ads: v.neutral ? (row.ads === 'cloth' ? 'led' : row.ads) : row.ads, cloth: { ...base.cloth, seq: CLOTHS[h % CLOTHS.length] }, board: FRAMES[((h / 97) | 0) % FRAMES.length],
      ...(air ? { air } : {}), ...(host === null ? {} : { host }), ...(v.neutral ? { cup: true } : {}),
    },
  };
}

/**
 * seatShares(anchors, share, taken) — 관중석 덩이마다 찬 자리의 몫을 적는다: 합은 share 그대로이고, 사람은 본부석 가운데부터 모인다
 *   anchors = stands.js 의 { stand, standEnd, standMeta } · taken = crowd.js 가 모든 자리에 곱하는 몫(takenShare)
 */
export function seatShares({ stand, standEnd, standMeta }, share, taken = 1) {
  const seats = standMeta.per.map((p) => p.seatRows.reduce((n, r) => n + r.blocks.reduce((m, [a, b]) => m + Math.round((b - a) / 0.5), 0), 0));
  const pull = stand.map((M, i) => { const x = Math.abs(M.elements[12]), z = M.elements[14]; return !standEnd[i] ? 1.45 - 0.35 * Math.min(1, x / 26) : z < -14.5 ? 0.6 : 0.95; });
  const all = seats.reduce((a, b) => a + b, 0) * share, at = (k) => pull.map((w) => Math.min(0.985, w * k)), sum = (k) => at(k).reduce((n, f, i) => n + f * seats[i], 0);
  let lo = 0, hi = 4;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (sum(mid) < all) lo = mid; else hi = mid; }
  at(hi).forEach((f, i) => { standMeta.per[i].fill = f / taken; });
}

// ── 전광 띠가 하는 말 (TOP_SPEC 8.4) ─────────────────────────────────────────
const LED_TICK = { goal: '{name} 골!', star: '{club}의 별 {name}', last: '끝까지 함께!', cup: '골이야컵 {round}', brand: '{brand}{와} 함께', win: '이겼습니다!' };
const put = (key, vars) => LED_TICK[key].replace(/\{(\S+?)\}/g, (m, k) => vars[k] ?? '');
const andOf = (word) => { const c = word.charCodeAt(word.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? '과' : '와'; };
const LAP = 72;                                               // 초: 간판 여덟 칸이 한 바퀴 도는 시간 (boards.js 9초 × 8)
const LAST = 20 * 60;                                         // 틱: 마지막 20초

/**
 * ledVoice(boards, intent.context, text) → { onEvent(ev, match), sync(match) } | null 전광 간판이 아닌 구장
 * 이 경기에서 띠가 하는 말. 감독(director.js)이 부르는 골과 끝의 글은 우리말의 짧은 글로 바꾸고(점수는 그대로), 별의 첫 볼 · 마지막 20초 · 내 후원 상표(홈에서 간판이 한 바퀴 돌 때마다 한 번)를 더한다.
 * 컵의 날에는 금색 바탕에 '골이야컵 결승' 이 늘 흐르고, 다른 글이 끝나면 되돌아온다. 그림은 글이 바뀌는 때에만 다시 그린다
 */
export function ledVoice(boards, context, text) {
  const v = context && context.mode === 'career' ? context.venue : null, c = (context && context.career) || {};
  if (!boards || !boards.led || !v || venueRow(v.tier)) return null;
  const T = (k, x) => { try { return (text && text(k, x)) || ''; } catch { return ''; } };
  const whoIs = (m, id) => { try { return getHero(whoOf(m, m.players[id])).name || ''; } catch { return ''; } };
  const cup = cupOf(v), ours = c.home !== false || !!v.neutral, brand = cup === null && c.home !== false && c.spon ? brandOf(c.spon) : null, sponsor = brand ? put('brand', { brand: brand.name, 와: andOf(brand.name) }) : '';
  const S = { scorer: '', won: false, star: false, last: false, lap: 0 };
  const round = cup === null ? '' : T('career.cup.r.' + cup);
  boards.hold(cup === null ? null : put('cup', { round: /[a-z]/.test(round) ? '' : round }).trim());      // 이 화면의 글이 아직 없으면 대회의 이름만
  boards.words = (s) => {
    const cut = s.indexOf('   '), tail = cut > 0 ? s.slice(cut) : '', goal = T('banner.goal'), full = T('banner.full');
    if (S.scorer && goal && s.startsWith(goal)) return put('goal', { name: S.scorer }) + tail;
    if (S.won && ours && full && s.startsWith(full)) return LED_TICK.win + '   ' + tail.trim().split('   ')[0];
    return s;
  };
  return {
    onEvent(ev, m) {
      if (ev.type === 'goal') S.scorer = m && !ev.own && ev.scorer >= 0 ? whoIs(m, ev.scorer) : '';
      else if (ev.type === 'matchEnd') S.won = ev.winner === 0;
      else if (ev.type === 'whistle' && ev.kind === 'full') S.won = !!(m && m.score && m.score[0] > m.score[1]);
      else if (ev.type === 'possession' && c.star >= 0 && ev.player === c.star && !S.star && m) {
        S.star = true;
        const side = m.teams && m.teams[1];
        if (side) boards.say(put('star', { club: side.short || side.name || '', name: whoIs(m, c.star) }), 5, 1);
      }
    },
    sync(m) {
      if (!m || m.phase !== 'play' || !m.clock) return;
      if (!S.last && m.period === 2 && m.clock.limit - m.clock.ticks <= LAST) { S.last = true; boards.say(LED_TICK.last, 5, -1); }
      else if (sponsor) { const lap = Math.floor(boards.now / LAP); if (!S.lap) S.lap = lap; else if (lap !== S.lap && !boards.busy) { S.lap = lap; boards.say(sponsor, 7, -1); } }
    },
  };
}

// ── 컵의 결승: 센터서클 옆 받침대 위의 우승컵 (TOP_SPEC 3.8) ───────────────────
const CUP_AT = [0, 0, 9.4], CUP_DOWN = 26;                    // 센터서클과 옆줄 사이: 킥오프의 두 선수(z 6.6) 앞을 비운다. 자리 · 여는 장면의 끝에서 내려가는 틱
/** → Promise<{ mesh, sync(match) }>. 불러오는 동안 메시 하나로 지어 두고 여는 장면에서만 보인다 */
export async function cupStand(quality) {
  const parts = [], paint = (g, hex) => { const n = g.attributes.position.count, k = new THREE.Color(hex), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const drum = (r0, r1, h, y, hex) => parts.push(paint(new THREE.CylinderGeometry(r1, r0, h, 24).translate(0, y + h / 2, 0), hex));
  drum(1.15, 1.15, 0.14, 0, '#E8B93C'); drum(0.98, 0.86, 0.78, 0.14, '#14233F'); drum(0.92, 0.92, 0.08, 0.92, '#E8B93C'); drum(0.6, 0.52, 0.16, 1.0, '#F2F2F2');
  const gltf = await loadGLB('props/trophy.glb').catch(() => null);
  let cup = null;
  if (gltf) gltf.scene.traverse((o) => { if (o.isMesh && !cup) cup = o; });
  if (cup) {
    const src = cup.geometry, k = src.attributes.color, col = new Float32Array(src.attributes.position.count * 3), g = new THREE.BufferGeometry();
    for (let i = 0; i < col.length / 3; i++) col.set([k.getX(i), k.getY(i), k.getZ(i)], i * 3);
    for (const n of ['position', 'normal']) { const a = src.attributes[n], b = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) b.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute(n, new THREE.BufferAttribute(b, 3)); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(src.index ? src.index.clone() : null);
    cup.updateWorldMatrix(true, false);
    parts.push((g.index ? g.toNonIndexed() : g).applyMatrix4(cup.matrixWorld).scale(1.95, 1.95, 1.95).translate(0, 1.16, 0));
  } else parts.push(paint(new THREE.SphereGeometry(0.5, 16, 12).translate(0, 1.75, 0), '#E8B93C'));
  const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.15, emissive: '#2A1A04' }));
  mesh.name = 'stage:cup'; mesh.position.set(...CUP_AT); mesh.userData.live = true;      // 묶어 그리기(onedraw.js)에 들지 않는다: 여는 장면 뒤에는 그리지 않는다
  mesh.castShadow = quality.shadowCasters === 'near' || quality.shadowCasters === 'all'; mesh.receiveShadow = true;
  return {
    mesh,
    sync(m) {
      const on = !!m && m.phase === 'intro', left = on && m.phaseLen > 0 ? m.phaseLen - m.phaseTick : 1e3, k = left < CUP_DOWN ? 1 - left / CUP_DOWN : 0;
      if (mesh.visible !== on) mesh.visible = on;
      if (on) mesh.position.y = -3.4 * k * k;
    },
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
  const add = (prop, x, z, rotationY, group, o = {}) => out.push({ prop, position: [x, o.y || 0, z], rotationY, scale: o.s || 1, group, extra: !!o.soft, opt: o });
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

/** 낮은 품질에서 사람이 마흔 명을 넘으면 셋에 둘만 그린다 (수가 정해진 구장은 그대로) */
const drawShare = (quality, row) => ((quality.crowdDensity ?? 1) >= 0.5 || row.crowd.exact ? 1 : 0.65);

/**
 * buildSpectators({ venue, quality, entries, catalog, mood }) → crowd.js 와 같은 쓰임의 관중
 * { group, count, seats, ultras, homeSign, stats: { fans, cards, tris }, setTeams(match), update(dt, realDt, match), dispose() }
 */
export async function buildSpectators({ venue, quality, entries, catalog, mood, assets = null }) {
  const group = new THREE.Group();
  group.name = 'venuePeople';
  const n = venue.count > 0 ? Math.round(venue.count * (venue.count <= 40 ? 1 : drawShare(quality, venue.row))) : 0;
  const stands = {};
  for (const s of venue.row.people) if (s.kind === 'seats') stands[s.prop] = { seats: standSeats(entries, s.prop, (catalog.get(s.prop) || {}).meta) };
  // 모두 영웅 경기장의 관중과 같은 그림 사람(crowd.js)이다. 돗자리의 사람은 낮은 의자에 앉는다: 그림에는 바닥에 앉은 자세가 없다
  const all = n ? placePeople({ venue, n, stands }) : [];
  const crowd = all.length ? await paintedPeople(all) : null;
  if (crowd) group.add(crowd.group);
  let tris = crowd ? all.length * 6 : 0;
  const onMat = all.filter((q) => q.kind === 'floor'), glb = onMat.length ? await loadGLB(STOOL_PATH) : null;
  if (glb) {
    glb.scene.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    glb.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mesh = new THREE.InstancedMesh(o.geometry, o.material, onMat.length);
      mesh.name = 'stools';
      onMat.forEach((q, i) => mesh.setMatrixAt(i, m.makeRotationY(q.yaw).setPosition(q.x, q.y, q.z).multiply(o.matrixWorld)));
      ownDepth(mesh).castShadow = quality.shadowCasters === 'near' || quality.shadowCasters === 'all'; mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
      tris += ((o.geometry.index || o.geometry.attributes.position).count / 3) * onMat.length;
    });
  }
  const seats = all.map((q) => ({ wx: q.x, wy: q.y + 0.9, wz: q.z }));
  const ultras = [0, 1].map((t) => all.map((q, k) => k).filter((k) => all[k].fan >= 0 && (all[k].fan === 0 ? venue.homeTeam : 1 - venue.homeTeam) === t));

  /** 자리의 사람 → 그림 사람: 옷 · 키 · 응원하는 쪽은 여기서 정하고, 몸과 얼굴은 crowd.js 가 고른다 */
  async function paintedPeople(list) {
    const row = venue.row, H = (i, b) => hashF(venue.cast % 100003 + i * 131 + 7, b);
    const given = list.map((q) => {
      const g = H(q.group, 53), kid = q.kind === 'stand' ? H(q.i, 31) < row.crowd.kids : q.kind === 'floor' && H(q.i, 31) < 0.3;
      q.fan = g < row.crowd.home ? 0 : g < row.crowd.home + row.crowd.away ? 1 : -1;
      q.wear = q.fan >= 0 && H(q.i, 59) < row.crowd.wear;
      q.sx = kid ? 0.8 : 1; q.hi = true;
      return { M: new THREE.Matrix4().makeRotationY(q.yaw).setPosition(q.x, q.y, q.z), x: 0, y: 0.45, z: 0, row: 1, rk: q.group, col: q.i * 3, src: 5, stands: q.kind === 'stand',
        team: q.fan < 0 ? -1 : q.fan === 0 ? venue.homeTeam : 1 - venue.homeTeam, wear: q.wear, top: pick(CROWD_PALETTE.top, H(q.i, 71)), size: kid ? 0.70 + 0.12 * H(q.i, 41) : 0.93 + 0.10 * H(q.i, 41) };
    });
    return (await again(() => import('./crowd.js'))).buildCrowd({ stands: [], given, pitchId: 'dirt', mood, assets, texMax: quality.textureMaxSize }).catch((e) => { console.warn('[hk:venue] people failed', e); return null; });
  }

  return {
    group, count: all.length, seats, ultras, homeSign: venue.homeTeam === 0 ? 1 : -1, people: all,
    stats: { fans: all.length, cards: 0, tris: Math.round(tris), told: venue.told, hi: all.filter((q) => q.hi).length, wear: all.filter((q) => q.wear).length },
    shade: all.filter((q) => q.kind !== 'seats').map((q) => (q.kind === 'floor' ? [q.x + Math.sin(q.yaw) * 0.16, q.z + Math.cos(q.yaw) * 0.16, 0.36, 0.42, q.yaw, 0.42] : q.kind === 'bench' ? [q.x + Math.sin(q.yaw) * 0.4, q.z + Math.cos(q.yaw) * 0.4, 0.27, 0.24, q.yaw, 0.34] : [q.x, q.z, 0.34 * q.sx, 0.27, q.yaw, 0.46])),
    setTeams(match) { if (crowd) crowd.setTeams(match); },
    update(dt, realDt, match) {
      if (crowd) crowd.update(dt, realDt, match);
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

/** 광고판의 가게들. 서로 다르고, 이 구장에서는 늘 같은 가게다. 앞의 둘은 want 와 상관없이 같다 */
export function shopsOf(venue, want = 2) {
  const n = SHOPS.length, a = (hashF(venue.seed % 99991, 5) * n) | 0, at = [a, (a + 1 + ((hashF(venue.seed % 99991, 6) * (n - 1)) | 0)) % n];
  for (let k = 1; at.length < Math.min(want, n); k++) if (!at.includes((at[1] + k * 3) % n)) at.push((at[1] + k * 3) % n);      // 셋씩 건너뛰면 열 곳을 모두 돈다
  return at.map((i) => SHOPS[i]);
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

/**
 * 판의 한 토막만 그림 칩에 올린다: put(x, y, w, h) = 판의 캔버스에서 그 네모만 (캔버스 px, 왼쪽 위에서). 초마다 바뀌는 시계 때문에 판을 통째로 올리면 그때마다 그림 한 장이 늦어진다 (17.7절).
 * 크기마다 작은 캔버스 하나를 두고 다시 쓴다. 그림 칩이 아직 없으면 판을 통째로 올린다
 */
function patcher(tex, H) {
  const cuts = new Map(), at = new THREE.Vector2();
  return (x, y, w, h) => {
    const r = renderer();
    if (!r || typeof document === 'undefined') { tex.needsUpdate = true; return; }
    let c = cuts.get(w * 4096 + h);
    if (!c) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; c = { g: cv.getContext('2d'), t: new THREE.CanvasTexture(cv) }; cuts.set(w * 4096 + h, c); }
    c.g.drawImage(tex.image, x, y, w, h, 0, 0, w, h);
    r.copyTextureToTexture(c.t, tex, null, at.set(x, H - y - h));
  };
}

/** 기둥 전광판: 초록 판에 흰 숫자. 점수 · 초 · 팀 이름이 바뀔 때만, 바뀐 토막만 다시 그린다 */
function buildPost(e, meta) {
  const W = 512, H = Math.round((512 * meta.panel.size[1]) / meta.panel.size[0]);
  const s = { home: 'HOME', away: 'AWAY', a: 0, b: 0, clock: '00:00', c0: '#3A6FD8', c1: '#D84A3A' };
  const XS = [118, W - 118], CARD = [112, 150, 92], CLOCK = [152, 60, 138];                    // 숫자판 [너비, 높이, 위] · 시계 [너비, 높이, 위] (px)
  const digits = (g, i) => {                                                                  // 넘기는 숫자판
    const x = XS[i];
    g.save(); g.beginPath(); g.rect(x - 56, CARD[2], CARD[0], CARD[1]); g.clip();
    g.fillStyle = '#F4F1E4'; g.fillRect(x - 56, CARD[2], CARD[0], CARD[1]);
    g.fillStyle = '#C9C4B2'; g.fillRect(x - 56, 166, 112, 3);
    g.fillStyle = '#20242A'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, String(i ? s.b : s.a), 132, 106, FONT_BIG); g.fillText(String(i ? s.b : s.a), x, 172);
    g.restore();
  };
  const clock = (g) => {
    g.fillStyle = '#255A45'; g.fillRect((W - CLOCK[0]) / 2, CLOCK[2], CLOCK[0], CLOCK[1]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#F4D36B'; g.font = '46px ' + FONT_BIG; g.fillText(s.clock, W / 2, 168);
  };
  const draw = (g) => {
    g.fillStyle = '#1D4A38'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#255A45'; g.fillRect(10, 10, W - 20, H - 20);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [x, name, c] of [[XS[0], s.home, s.c0], [XS[1], s.away, s.c1]]) {
      g.fillStyle = c; g.fillRect(x - 82, 24, 164, 10);
      g.fillStyle = '#F4F1E4'; fitFont(g, name, 44, 168, FONT_BIG); g.fillText(name, x, 62);
    }
    digits(g, 0); digits(g, 1); clock(g);
  };
  const tex = textPanel(W, H, 'HOME0123456789:', draw);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });
  const mesh = new THREE.Mesh(quad(meta.panel.size[0], meta.panel.size[1], panelAt(e, meta)), mat);
  mesh.name = 'venuePost';
  mesh.receiveShadow = true;
  const put = patcher(tex, H);
  let key = -1, nameA = null, nameB = null;
  return {
    mesh,
    sync(m) {
      if (!m) return;
      const c = m.clock || { ticks: 0, limit: 0 }, sc = m.score || [0, 0], t = m.teams || [];
      const secs = c.limit > 0 ? Math.max(0, Math.ceil((c.limit - c.ticks) / 60)) : Math.floor((c.ticks || 0) / 60);
      const k = ((sc[0] | 0) * 64 + (sc[1] | 0)) * 8192 + secs;
      const na = (t[0] && t[0].short) || 'HOME', nb = (t[1] && t[1].short) || 'AWAY', all = na !== nameA || nb !== nameB;
      if (k === key && !all) return;
      const a = sc[0] | 0, b = sc[1] | 0, up = [a !== s.a, b !== s.b];
      key = k; nameA = na; nameB = nb;
      s.a = a; s.b = b;
      s.clock = String((secs / 60) | 0).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
      s.home = na; s.away = nb;
      if (t[0]) { s.c0 = (t[0].colors && t[0].colors.primary) || s.c0; }
      if (t[1]) { s.c1 = (t[1].colors && t[1].colors.primary) || s.c1; }
      const g = tex.image.getContext('2d');
      if (all) { draw(g); tex.needsUpdate = true; return; }                                    // 팀 이름은 막 뒤에서 한 번 정해진다
      for (let i = 0; i < 2; i++) if (up[i]) { digits(g, i); put(XS[i] - 56, CARD[2], CARD[0], CARD[1]); }
      clock(g); put((W - CLOCK[0]) / 2, CLOCK[2], CLOCK[0], CLOCK[1]);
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
    const T = y.turf || null;                                  // 듬성듬성한 잔디: 풀 위에 결을 깔고, 많이 밟은 곳은 흙이 드러난다
    if (T) { g.fillStyle = shadeHex(c0, T.stripe); for (let x = -PLATE.halfX; x < PLATE.halfX; x += T.band * 2) g.fillRect(X(x), 0, T.band * m, h); }
    const light = T ? T.soil : shadeHex(c0, 1.09), dark = c1;
    for (let i = 0; i < 46; i++) smudge(g, rnd() * w, rnd() * h, (2.2 + rnd() * 5) * m, (1.2 + rnd() * 2.6) * m, rnd() < 0.5 ? (T ? shadeHex(c0, 1.08) : light) : dark, 0.3 * y.mottle, (rnd() - 0.5) * 0.8);
    if (T) blades(g, w, h, rnd, T.blades, 0.16 * m, [shadeHex(c0, 1.14), shadeHex(c0, 0.84), mixHex(c0, '#D2C36A', 0.3)], 0.42);
    // 많이 밟은 곳: 골문 앞 · 가운데 · 골 지역 앞은 흙이 파여 밝고 매끈하다
    for (const [x, z, rx, rz, a] of [[-22.4, 0, 2.6, 3.6, 0.7], [22.4, 0, 2.6, 3.6, 0.7], [0, 0, 3.4, 2.6, 0.45], [-15.5, 0.6, 4, 3.4, 0.35], [15.5, -0.6, 4, 3.4, 0.35], [-8, 11.5, 6, 1.6, 0.3], [8, -11.5, 6, 1.6, 0.3]]) {
      smudge(g, X(x), Z(z), rx * m, rz * m, light, a * y.wear);
      for (let i = 0; i < 5; i++) smudge(g, X(x + (rnd() - 0.5) * rx * 1.4), Z(z + (rnd() - 0.5) * rz * 1.4), (0.3 + rnd() * 0.6) * m, (0.2 + rnd() * 0.3) * m, T ? shadeHex(T.soil, 0.84) : shadeHex(c1, 0.86), 0.34 * y.wear, rnd() * 3);
    }
    // 비질 자국: 옅은 줄이 나란히
    g.lineWidth = Math.max(1, 0.05 * m);
    for (let i = 0; i < y.rake; i++) {
      const x = rnd() * w, z = rnd() * h, a = -0.25 + rnd() * 0.5, len = (3 + rnd() * 5) * m;
      g.strokeStyle = rgba(shadeHex(c1, 0.9), 0.16);
      for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(x - Math.sin(a) * k * 0.14 * m, z + Math.cos(a) * k * 0.14 * m); g.lineTo(x + Math.cos(a) * len - Math.sin(a) * k * 0.14 * m, z + Math.sin(a) * len + Math.cos(a) * k * 0.14 * m); g.stroke(); }
    }
    if (T) for (let i = 0; i < T.bare; i++) smudge(g, rnd() * w, rnd() * h, (0.5 + rnd() * 1.3) * m, (0.25 + rnd() * 0.5) * m, T.soil, 0.5, (rnd() - 0.5) * 0.6);      // 군데군데 벗겨진 자리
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
  // 가게 광고판: 그림 한 장에 이 구장의 가게를 모두
  const be = entries.filter((e) => e.opt && e.opt.board !== undefined);
  if (row.boards && be.length) {
    const meta = metaOf(be[0].prop), shops = shopsOf(venue, row.boards.count);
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
          dressFrame(glb.scene, cast);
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
