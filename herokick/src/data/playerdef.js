// src/data/playerdef.js — 선수 정의 (docs/CAREER_SPEC.md 15.1). 담당 data.
//# allFunctionsCalledOnLoad
//
// 영웅이 아닌 선수(내 선수 · 일반 선수 · 명인)는 정의 객체를 경기 설정에 실어 경기에 넣는다. 전역 등록소는 없다.
// CustomLineup.lineup[i] 는 영웅 id 글자(지금 그대로) 또는 정의 객체이고, 정의는 JSON 으로 오가도 똑같다.
//
//   playerDefOf(match, who)      경기의 그 선수(번호 0 … 9 또는 Player)의 정의
//   defOfSlot(slot)              팀 칸 { slot, role, heroId, def? } 의 정의
//   heroToDef(id, grade, cap)    영웅 → 정의. 등급이 없으면 로스터의 값 그대로
//   resolveSpecial(id)           로스터 id 또는 공용 필살기 id 'c_<종류>_<원형>@<속성>' → 필살기 객체
//   validateDef(def)             → { ok, errors }
//
// 이 파일은 경기를 고른 뒤에 받는다. 타이틀 길(index.js · gfx · ui · audio)에서 정적으로 들이지 않는다.

import * as DATA from './index.js';
import { abilityOf, AB_HAND } from './abilities.js';
import { ARCHETYPES, ATK_STYLES, BUILDS, ELEMENTS, KINDS, ROLES } from './enums.js';

export const DEF_KINDS = Object.freeze(['hero', 'generic', 'custom', 'master']);
export const STAT_KEYS = Object.freeze(['speed', 'power', 'shot', 'pass', 'defense', 'tech']);
export const EXT_KEYS = Object.freeze(['footR', 'footL', 'dribble', 'shotPower', 'shotAcc', 'heading', 'pass', 'speed', 'stamina', 'tackle', 'strength', 'keeper', 'touch']);
export const GRADES = Object.freeze(['C', 'B', 'A', 'S', 'SS', 'SSS']);

function deepFreeze(v) {
  if (v === null || typeof v !== 'object' || Object.isFrozen(v)) return v;
  Object.freeze(v);
  for (const k of Object.keys(v)) deepFreeze(v[k]);
  return v;
}

// ── 공용 필살기 (4.6) ─────────────────────────────────────────────────────────
// 원형 22 × 속성 10 + 속성마다 궁극기 하나. 연출은 원형의 지금 연출이고 색은 속성 색이다. 소환물은 없다.
// 줄: [이름, 영문, 던지기 · 막기 동작, 맞는 순간, 카메라, 설명, 박자]

const COMMON = {
  shot: {
    base: 60, per: 2, cost: 1,
    rows: {
      curve: ['초승달 슛', 'Crescent Shot', 'spin', 'burst', 'orbit', '공이 초승달처럼 크게 휘어 골문 구석을 노린다.', '제자리에서 한 바퀴 돌아 공을 감아 찬다.'],
      split: ['갈래 슛', 'Forked Shot', 'rapid', 'flash', 'side', '공이 여러 갈래로 나뉘어 날아가고 그 가운데 하나만 진짜다.', '공을 연달아 차올리다 마지막에 힘껏 찬다.'],
      ground: ['땅 가르기 슛', 'Ground Splitter', 'stomp', 'crack', 'low', '공이 땅을 길게 가르며 골문까지 내달린다.', '땅을 쿵 디뎌 공을 튕겨 올리고 그대로 내려찬다.'],
      drop: ['뚝 떨어지는 슛', 'Plunging Shot', 'overhead', 'flash', 'orbit', '높이 솟은 공이 골문 앞에서 갑자기 뚝 떨어진다.', '공을 머리 위로 띄우고 몸을 뒤집어 찬다.'],
      blast: ['대포 슛', 'Cannon Shot', 'charge', 'burst', 'dolly', '공이 앞을 막는 상대까지 밀어내며 곧장 날아간다.', '몸을 낮춰 힘을 모았다가 정면으로 강하게 찬다.'],
      giant: ['거대 슛', 'Giant Shot', 'volley', 'shock', 'low', '집채만 해진 공이 느리지만 묵직하게 굴러간다.', '공을 툭 띄우고 몸을 틀어 발등으로 찬다.'],
      vanish: ['사라지는 슛', 'Vanishing Shot', 'heel', 'freeze', 'side', '날아가던 공이 사라졌다가 골문 앞에 다시 나타난다.', '돌아서며 뒤꿈치로 공을 툭 차 보낸다.'],
      zigzag: ['갈지자 슛', 'Zigzag Shot', 'flying', 'flash', 'side', '공이 좌우로 빠르게 꺾이며 골문으로 파고든다.', '도움닫기를 하고 뛰어올라 공을 찬다.'],
    },
  },
  dribble: {
    base: 58, per: 2, cost: 1,
    rows: {
      whirl: ['회오리 돌파', 'Whirl Run', null, 'burst', 'orbit', '공을 몰고 빙글 돌며 다가온 상대를 띄워 올린다.', '제자리에서 빙글 돌면 발밑에서 바람이 솟는다.'],
      ride: ['타고 넘기', 'Rolling Ride', null, 'shock', 'side', '기운을 타고 미끄러지듯 앞으로 내달린다.', '가볍게 뛰어올라 기운 위에 올라선다.'],
      blink: ['순간 이동', 'Blink', null, 'flash', 'side', '눈 깜짝할 사이에 몇 걸음 앞으로 옮겨 간다.', '몸을 낮추는 순간 모습이 사라진다.'],
      clone: ['분신 돌파', 'Double Run', null, 'flash', 'dolly', '양옆에 분신이 나타나 함께 달리며 상대를 헷갈리게 한다.', '한 걸음 내딛는 순간 분신 둘이 갈라져 나온다.'],
      dash: ['돌진', 'Charge', null, 'flash', 'dolly', '몸을 낮추고 곧장 뚫고 나간다. 태클이 닿지 않는다.', '몸을 바짝 숙이고 땅을 박찬다.'],
    },
  },
  defense: {
    base: 58, per: 2, cost: 1,
    rows: {
      wall: ['장벽', 'Barrier', null, 'crack', 'low', '앞에 벽이 솟아 공과 상대를 튕겨 낸다.', '한 손으로 땅을 짚으면 벽이 솟아오른다.'],
      freeze: ['멈춰 세우기', 'Standstill', null, 'freeze', 'top', '둘레의 상대를 잠깐 멈춰 세우고 공을 가져온다.', '숨을 고르고 한 발을 가만히 내디딘다.'],
      shock: ['충격파', 'Shockwave', null, 'shock', 'low', '둥근 충격파가 퍼지며 둘레의 상대를 넘어뜨린다.', '뛰어올라 주먹으로 땅을 내리친다.'],
      pull: ['끌어당기기', 'Pull', null, 'flash', 'side', '상대의 발에서 공을 떼어 자기 앞으로 끌어온다.', '두 손을 뻗었다가 휙 잡아당긴다.'],
      rush: ['급습', 'Raid', null, 'shock', 'dolly', '공 가진 상대에게 단숨에 달려들어 공을 빼앗는다.', '어깨를 앞세우고 땅을 박차 나간다.'],
    },
  },
  save: {
    base: 62, per: 2, cost: 1,
    rows: {
      punch: ['쳐내기', 'Fist Parry', 'palm', 'shock', 'low', '손바닥으로 공을 힘껏 밀어내 멀리 돌려보낸다.', '허리를 낮췄다가 손바닥을 정면으로 내지른다.'],
      wall: ['철벽', 'Iron Wall', 'rampart', 'crack', 'low', '골문 앞에 두꺼운 벽이 솟아 공을 막아 낸다.', '두 손을 들어 올리면 땅에서 벽이 솟는다.'],
      catch: ['움켜잡기', 'Firm Grip', 'vortex', 'burst', 'low', '날아든 공의 기세를 감아 두 손으로 붙잡는다.', '팔을 크게 휘저어 공을 품으로 끌어안는다.'],
      time: ['느린 시간', 'Slow Time', 'timestop', 'freeze', 'dolly', '시간이 멎은 듯 느려지고 그 사이 공을 집어 든다.', '눈을 감고 숨을 고르면 모든 것이 멈춘다.'],
    },
  },
};

/** 속성: [이름 앞의 말, 영문, 궁극기의 원형] */
const ELEMENT_ROWS = {
  fire: ['화염', 'Flame', 'blast'],
  water: ['격류', 'Torrent', 'ground'],
  wind: ['질풍', 'Gale', 'curve'],
  earth: ['대지', 'Terra', 'giant'],
  thunder: ['뇌전', 'Thunder', 'zigzag'],
  light: ['섬광', 'Radiant', 'drop'],
  dark: ['그림자', 'Shadow', 'vanish'],
  ice: ['빙결', 'Frost', 'split'],
  steel: ['강철', 'Steel', 'blast'],
  spirit: ['기백', 'Spirit', 'curve'],
};
const ULTIMATE = { base: 92, per: 0, cost: 3, prefix: '진', prefixEn: 'True' };
const COMMON_ID = /^c_(shot|dribble|defense|save|ultimate)_([a-z]+)@([a-z]+)$/;

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const commonCache = new Map();      // id → 얼린 필살기 객체. id 만으로 정해지는 값이라 언제 만들어도 같다

/** 공용 필살기 id 의 조각 { kind, archetype, element } 또는 null */
export function parseCommonId(id) {
  const m = typeof id === 'string' ? COMMON_ID.exec(id) : null;
  if (!m) return null;
  const [, kind, archetype, element] = m;
  if (!own(ELEMENT_ROWS, element)) return null;
  if (kind === 'ultimate') return ELEMENT_ROWS[element][2] === archetype ? { kind, archetype, element } : null;
  return own(COMMON[kind].rows, archetype) ? { kind, archetype, element } : null;
}

export function commonId(kind, archetype, element) { return `c_${kind}_${archetype}@${element}`; }

/** 그 속성의 공용 궁극기 id (속성마다 하나) */
export function commonUltimateId(element) { return commonId('ultimate', ELEMENT_ROWS[element][2], element); }

/** 공용 필살기의 위력. 숙련 1 … 5 (4.6) */
export function commonPower(kind, mastery = 1) {
  if (kind === 'ultimate') return ULTIMATE.base;
  const K = COMMON[kind];
  return K.base + K.per * Math.max(1, Math.min(5, Math.round(mastery)));
}

/** 공용 필살기 id 전부 (원형 22 × 속성 10 + 궁극기 10) */
export function listCommonSpecials() {
  const out = [];
  for (const kind of ['shot', 'dribble', 'defense', 'save']) {
    for (const a of ARCHETYPES[kind]) for (const e of ELEMENTS) out.push(commonId(kind, a, e));
  }
  for (const e of ELEMENTS) out.push(commonUltimateId(e));
  return out;
}

/** 공용 필살기 id → 로스터의 필살기와 같은 모양의 객체. 공용 id 가 아니면 null. 위력은 숙련 1 의 값이다 */
export function commonSpecial(id) {
  const hit = commonCache.get(id);
  if (hit) return hit;
  const c = parseCommonId(id);
  if (!c) return null;
  const ult = c.kind === 'ultimate';
  const group = ult ? COMMON.shot : COMMON[c.kind];
  const [name, nameEn, move, impact, camera, desc, beat] = group.rows[c.archetype];
  const [word, wordEn] = ELEMENT_ROWS[c.element];
  const info = DATA.elementInfo(c.element);
  const choreo = { impact, camera, beat };
  const sp = deepFreeze({
    id, hero: null,
    name: `${ult ? ULTIMATE.prefix + ' ' : ''}${word} ${name}`,
    nameEn: `${ult ? ULTIMATE.prefixEn + ' ' : ''}${wordEn} ${nameEn}`,
    kind: c.kind, archetype: c.archetype, element: c.element,
    cost: ult ? ULTIMATE.cost : group.cost,
    power: commonPower(c.kind, 1),
    quote: '', summon: null, desc,
    fx: { color: info.primary, color2: info.secondary, motif: info.motif.join(', ') },
    choreo: c.kind === 'save' ? { guard: move, ...choreo } : move ? { launch: move, ...choreo } : choreo,
  });
  commonCache.set(id, sp);
  return sp;
}

/** 필살기 id → 필살기 객체. 로스터의 id 는 getSpecial 이 주는 바로 그 객체다. 모르는 id 는 던진다 */
export function resolveSpecial(id) { return commonSpecial(id) || DATA.getSpecial(id); }

// index.js 의 getSpecial 이 모르는 id 를 여기에 묻게 한다 (docs/career/HOOKUP.md S-1). 이음매가 없으면 아무 일도 하지 않는다
if (typeof DATA.linkSpecials === 'function') DATA.linkSpecials(commonSpecial, keeperColor);

const KEEPER_MIN_DIST = 0.22;           // 일반 골키퍼의 옷: 두 필드 윗옷 · 상대 골키퍼와 이만큼은 멀다
const KEEPER_COLORS = ['#B4DC3A', '#8E56CC', '#E8488A', '#12B5C4', '#20242C'];

/** 일반 골키퍼의 옷: avoid 의 색 모두와 먼 첫 색. 될 수 있으면 두 팀의 둘째 색(trims)과도 멀다. 구단마다 고르기 시작하는 자리가 달라서 제 색이 있다 */
export function keeperColor(clubId, avoid, trims = []) {
  const n = KEEPER_COLORS.length;
  let at = 0;
  for (const ch of String(clubId)) at = (at * 7 + ch.charCodeAt(0)) % n;
  const list = KEEPER_COLORS.map((_, i) => KEEPER_COLORS[(at + i) % n]);
  const gap = (c, from = avoid) => Math.min(9, ...from.filter(Boolean).map((o) => DATA.kitDistance(c, o)));
  const far = list.filter((c) => gap(c) >= KEEPER_MIN_DIST);
  return far.find((c) => gap(c, trims) >= 0.16) || far[0] || list.reduce((x, y) => (gap(y) > gap(x) ? y : x));
}

// ── 영웅 → 정의 ──────────────────────────────────────────────────────────────

const GRADE_ROW = {                       // 7.6: 능력치 덤(99 눈금), 위력 덤, 여는 필살기 수
  C: { stat: 0, pow: 0, open: 1 }, B: { stat: 3, pow: 2, open: 2 }, A: { stat: 6, pow: 4, open: 3 },
  S: { stat: 9, pow: 6, open: 3 }, SS: { stat: 12, pow: 8, open: 4 }, SSS: { stat: 15, pow: 10, open: 4 },
};
const GRADE_OPEN = ['shot', 'defense', 'dribble'];     // 필드 영웅이 등급마다 하나씩 여는 차례
export const POWER_MAX = Object.freeze({ shot: 92, save: 92, dribble: 86, defense: 86, ultimate: 105 });

const heroDefs = new WeakMap();           // 로스터의 영웅 객체 → 등급 없는 정의

const r2 = (v) => Math.round(v * 100) / 100;

function gradeSpecials(hero, grade) {
  const G = GRADE_ROW[grade];
  const own5 = hero.specials;
  const sp = { shot: null, dribble: null, defense: null, save: null, ultimate: null };
  const pow = {};
  if (hero.role === 'GK') {
    sp.save = own5.save || null;          // 둘째 세이브 · 궁극 세이브는 sim 이 세이브를 여럿 다룰 때(S-13) 더한다
  } else {
    const element = own5.shot ? DATA.getSpecial(own5.shot).element : 'spirit';
    GRADE_OPEN.slice(0, G.open).forEach((k) => { sp[k] = own5[k] || (k === 'dribble' ? commonId('dribble', 'dash', element) : null); });
    if (G.open >= 4) sp.ultimate = own5.ultimate || commonUltimateId(element);
  }
  for (const k of KINDS) if (sp[k]) pow[k] = Math.min(POWER_MAX[k], resolveSpecial(sp[k]).power + G.pow);
  return { sp, pow };
}

/**
 * 영웅 id → 정의. grade 가 없으면 로스터의 값 그대로다 (stats · specials 는 로스터의 바로 그 객체).
 * grade 'C' … 'SSS' 는 도전 모드의 등급(7.6), cap 은 그 리그의 능력치 상한(7.7, 99 눈금).
 */
export function heroToDef(id, grade = null, cap = null) {
  const h = DATA.getHero(id);
  const plain = grade == null && cap == null;
  if (plain && heroDefs.has(h)) return heroDefs.get(h);
  if (grade != null && !own(GRADE_ROW, grade)) throw new Error(`data: unknown grade ${grade}`);
  const def = {
    id: h.id, kind: 'hero', heroId: h.id, name: h.name, nameEn: h.nameEn, no: null, role: h.role,
    stats: h.stats, height: h.height, build: h.build, atkStyle: h.atkStyle, look: null,
    specials: h.specials, spPow: null, cry: null, voice: null, ult: false, grade: grade == null ? null : grade,
  };
  if (!plain) {
    const add = grade == null ? 0 : GRADE_ROW[grade].stat / 10;
    const top = cap == null ? 10 : Math.max(1, Math.min(10, cap / 10));
    def.stats = {};
    for (const k of STAT_KEYS) def.stats[k] = r2(Math.min(top, h.stats[k] + add));
    if (grade != null) { const g = gradeSpecials(h, grade); def.specials = g.sp; def.spPow = g.pow; }
  }
  deepFreeze(def);
  if (plain) heroDefs.set(h, def);
  return def;
}

// ── 찾기 ──────────────────────────────────────────────────────────────────────

/** 팀 칸(ResolvedTeam.slots[i])의 정의 */
export function defOfSlot(slot) { return slot.def || heroToDef(slot.heroId); }

/** 경기의 그 선수의 정의. who = 선수 번호 0 … 9 또는 Player. 정의는 늘 경기 설정(match.cfg)에서 나온다 */
export function playerDefOf(match, who) {
  const id = typeof who === 'number' ? who : who.id;
  const side = id < 5 ? match.cfg.home : match.cfg.away;
  return defOfSlot(side.slots[id % 5]);
}

/** 정의의 필살기 다섯 칸 → { shot, dribble, defense, save, ultimate } 각각 필살기 객체 | null */
export function defSpecials(def) {
  const out = {};
  for (const k of KINDS) out[k] = def.specials[k] ? resolveSpecial(def.specials[k]) : null;
  return out;
}

// ── 검사 ──────────────────────────────────────────────────────────────────────

const REQUIRED = ['id', 'kind', 'heroId', 'name', 'role', 'stats', 'height', 'build', 'atkStyle', 'specials'];
const OPTIONAL = ['nameEn', 'no', 'ext', 'look', 'spPow', 'cry', 'voice', 'ult', 'grade', 'club', 'ovr', 'style', 'abil', 'abilHand', 'gear', 'cupStar', 'body', 'kiMul'];
// kiMul 은 필살기 셋을 낀 도전 모드 선수의 기력이 차는 빠르기(0.5 ~ 1). 없으면 1 이다
// abil · abilHand 는 도전 모드의 기술 [[id, 단계] …] 이고 sim/ability.js 만 읽는다. gear 는 꾸밈 { 자리: id } 이고 그림만 읽는다. 비어 있으면 칸 자체를 넣지 않는다 (SHOP_SPEC 8.4)
// club · ovr 는 화면이 쓰는 꼬리표 (gen.js), style 은 동작의 이름표 (career/style.js). sim 은 셋 다 읽지 않는다
/** 고를 수 있는 얼굴 · 머리 모양 · 수염의 수. 뽑기에 쓰는 career_balance.js 의 create.look 과 따로다: 그 수를 늘리면 뽑히는 사람이 모두 바뀐다 */
export const LOOK_PICK = Object.freeze({ face: 26, hair: 26, beard: 9 });
/** 머리띠가 고르게 놓이지 않는 머리: 땋은 머리 · 드레드 */
export const NO_BAND = Object.freeze([10, 16]);
/** 외형 칸과 [최소, 최대] (8.1). acc 는 장식(0 이면 없음). cele 는 세리머니(8.6), voice 는 만들기에서 고른 목소리(커리어 문서가 외형과 함께 담는다) */
export const LOOK_RANGE = Object.freeze({
  skin: Object.freeze([1, 5]), hair: Object.freeze([0, LOOK_PICK.hair - 1]), hairCol: Object.freeze([0, 10]), face: Object.freeze([0, LOOK_PICK.face - 1]),
  beard: Object.freeze([0, LOOK_PICK.beard - 1]), boots: Object.freeze([0, 11]), acc: Object.freeze([0, 9]), cele: Object.freeze([0, 2]), voice: Object.freeze([0, 2]),
  brow: Object.freeze([0, 2]), tint: Object.freeze([0, 3]), sock: Object.freeze([0, 2]), flip: Object.freeze([0, 1]),       // 눈썹 · 염색 · 양말 (GROW_SPEC 9.2) · 머리 모양의 좌우 뒤집기(생성된 선수만, 6.8). 없으면 0
});
/** 능력치로 셈한 내 선수의 몸 def.body 의 칸 이름 (GROW_SPEC 10.1). 도전 모드의 내 선수(kind 'custom')에게만 붙고 sim/players.js 가 읽는다. 셈은 career/body.js */
export const BODY_KEYS = Object.freeze({
  d: Object.freeze('runSpeed sprintSpeed mass poiseMax powerScale passMax shotMax trapMax turnBallRun turnBallSprint throughLead catchSpeed diveSpeed cleanSteal foot'.split(' ')),
  stats: Object.freeze(['power', 'pass', 'defense']),
  own: Object.freeze('drain regen ballRun slow guard acc accMul gold spin heavy passMul duel jump headV headE reach back down lock push stag'.split(' ')),
});
const LOOK_NEED = ['skin', 'hair', 'hairCol', 'face', 'beard', 'boots'];
/** 꾸밈의 자리와 id. 물건의 표(career/gear.js)는 도전 모드만 받으므로 여기에는 이름만 둔다. 둘이 같은지는 tools/career/goods_check.mjs 가 본다 */
const T = 'tt_bolt tt_cloud tt_wave tt_plum tt_fire tt_carp tt_dragon';
export const GEAR_IDS = Object.freeze(Object.fromEntries(Object.entries({
  hd: 'hd_rear hd_visor hd_pot hd_straw hd_pop hd_nice hd_lab hd_back hd_gat hd_lux',
  kt: 'kt_polo kt_pop kt_burst kt_grid kt_half kt_lux',
  ar: 'ar_towel ar_flower ar_black ar_guard ar_lab ar_scale ar_lux',
  sk: 'sk_half sk_odd sk_dot sk_fire',
  bt: 'bt_rear bt_gomu bt_bus bt_rain bt_pop bt_nice bt_lab bt_horse bt_gold bt_lux',
  tR: T, tL: T, tG: T, tN: T,
}).map(([k, v]) => [k, Object.freeze(v.split(' '))])));
const DEF_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,39}$/;
const HEIGHT = [1.6, 2.0];
const BUILD = [0.86, 1.22];
const NAME_MAX = 20;
const CRY_MAX = 6;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function hasHero(id) { try { return !!DATA.getHero(id); } catch { return false; } }

/** 기술의 목록: [id, 단계 1–3] 이고 한 갈래에 하나. cats 가 있으면 그 갈래만, level 이 있으면 그 단계만 */
function checkAbil(list, where, bad, { cats = null, level = 0 } = {}) {
  if (!Array.isArray(list) || !list.length) { bad(where, '[[id, 단계] …] 이고 비어 있지 않아야 함'); return; }
  const seen = new Set();
  list.forEach((row, i) => {
    const at = `${where}[${i}]`;
    if (!Array.isArray(row) || row.length !== 2) { bad(at, '[id, 단계] 여야 함'); return; }
    const A = typeof row[0] === 'string' ? abilityOf(row[0]) : null;
    if (!A) { bad(at, `모르는 기술 ${row[0]}`); return; }
    if (level ? row[1] !== level : !int(row[1], 1, 3)) bad(at, `단계는 ${level || '1–3'} 이어야 함`);
    if (cats && !cats.includes(A.cat)) bad(at, `${A.cat} 갈래는 쓸 수 없음`);
    if (seen.has(A.cat)) bad(at, `같은 갈래가 둘 ${A.cat}`);
    seen.add(A.cat);
  });
}

function checkGear(gear, bad) {
  const keys = isObj(gear) ? Object.keys(gear) : [];
  if (!keys.length) { bad('gear', '{ 자리: id } 이고 비어 있지 않아야 함'); return; }
  for (const k of keys) {
    if (!own(GEAR_IDS, k)) bad(`gear.${k}`, '모르는 자리');
    else if (!GEAR_IDS[k].includes(gear[k])) bad(`gear.${k}`, `모르는 물건 ${gear[k]}`);
  }
}

/** 내 선수의 몸: 세 묶음의 이름이 빠짐없이 있고 모르는 이름이 없고 값이 모두 유한한 수 */
function checkBody(body, bad) {
  if (!isObj(body)) { bad('body', '객체가 아님'); return; }
  for (const k of Object.keys(body)) if (!own(BODY_KEYS, k)) bad(`body.${k}`, '모르는 묶음');
  for (const part of Object.keys(BODY_KEYS)) {
    const o = body[part];
    if (!isObj(o)) { bad(`body.${part}`, '객체가 아님'); continue; }
    for (const k of Object.keys(o)) if (!BODY_KEYS[part].includes(k)) bad(`body.${part}.${k}`, '모르는 칸');
    for (const k of BODY_KEYS[part]) {
      const v = o[k], foot = part === 'd' && k === 'foot';
      if (foot ? !(isObj(v) && Object.keys(v).length === 4 && num(v.R, 0.5, 1.5) && num(v.L, 0.5, 1.5) && (v.main === 'R' || v.main === 'L') && typeof v.both === 'boolean') : !Number.isFinite(v)) bad(`body.${part}.${k}`, foot ? '{ R, L, main, both } 여야 함' : '유한한 수여야 함');
    }
  }
}

/** 정의 하나를 검사한다. 던지지 않는다 → { ok, errors: string[] } */
export function validateDef(def) {
  const errors = [];
  const bad = (where, why) => errors.push(`${where}: ${why}`);
  if (!isObj(def)) return { ok: false, errors: ['def: 객체가 아님'] };
  for (const k of REQUIRED) if (!own(def, k)) bad(k, '빠졌음');
  for (const k of Object.keys(def)) if (!REQUIRED.includes(k) && !OPTIONAL.includes(k)) bad(k, '모르는 칸');
  const hero = def.kind === 'hero';
  if (!DEF_KINDS.includes(def.kind)) bad('kind', `${DEF_KINDS.join(' | ')} 가운데 하나여야 함`);
  if (typeof def.id !== 'string' || !DEF_ID.test(def.id)) bad('id', '영문 · 숫자로 시작하는 40자 이하의 글자여야 함');
  if (hero) {
    if (!hasHero(def.heroId)) bad('heroId', '없는 영웅');
    else if (def.id !== def.heroId) bad('id', '영웅의 정의는 id 와 heroId 가 같아야 함');
  } else {
    if (def.heroId !== null) bad('heroId', '영웅이 아닌 선수는 null 이어야 함');
    if (typeof def.id === 'string' && hasHero(def.id)) bad('id', '영웅 id 와 겹침');
  }
  if (typeof def.name !== 'string' || !def.name.trim() || Array.from(def.name).length > NAME_MAX) bad('name', `1–${NAME_MAX}자여야 함`);
  if (def.nameEn != null && typeof def.nameEn !== 'string') bad('nameEn', '글자여야 함');
  if (def.no != null && !int(def.no, 1, 99)) bad('no', '1–99 정수여야 함');
  if (!ROLES.includes(def.role)) bad('role', `${ROLES.join(' | ')} 가운데 하나여야 함`);

  if (!isObj(def.stats)) bad('stats', '객체가 아님');
  else {
    for (const k of STAT_KEYS) if (!num(def.stats[k], 1, 10)) bad(`stats.${k}`, '1–10 이어야 함');
    for (const k of Object.keys(def.stats)) if (!STAT_KEYS.includes(k)) bad(`stats.${k}`, '모르는 칸');
  }
  if (hero) { if (def.ext != null) bad('ext', '영웅에게는 없어야 함'); } else if (!isObj(def.ext)) bad('ext', '영웅이 아닌 선수에게는 있어야 함');
  else {
    for (const k of EXT_KEYS) if (!num(def.ext[k], 0, 99)) bad(`ext.${k}`, '0–99 여야 함');
    for (const k of Object.keys(def.ext)) if (!EXT_KEYS.includes(k)) bad(`ext.${k}`, '모르는 칸');
  }

  if (!num(def.height, HEIGHT[0], HEIGHT[1])) bad('height', `${HEIGHT.join('–')} m 여야 함`);
  if (!BUILDS.includes(def.build) && !num(def.build, BUILD[0], BUILD[1])) bad('build', `${BUILD.join('–')} 또는 ${BUILDS.join(' | ')}`);
  if (!ATK_STYLES.includes(def.atkStyle)) bad('atkStyle', '모르는 싸움새');
  if (!hero) {
    if (!isObj(def.look)) bad('look', '영웅이 아닌 선수에게는 있어야 함');
    else {
      for (const k of LOOK_NEED) if (!own(def.look, k)) bad(`look.${k}`, '빠졌음');
      for (const k of Object.keys(def.look)) {
        const R = LOOK_RANGE[k];
        if (!R) bad(`look.${k}`, '모르는 칸');
        else if (!int(def.look[k], R[0], R[1])) bad(`look.${k}`, `${R[0]}–${R[1]} 정수여야 함`);
      }
    }
  } else if (def.look != null) bad('look', '영웅에게는 없어야 함');

  if (!isObj(def.specials)) bad('specials', '객체가 아님');
  else {
    for (const k of Object.keys(def.specials)) if (!KINDS.includes(k)) bad(`specials.${k}`, '모르는 칸');
    for (const k of KINDS) {
      const id = def.specials[k];
      if (id == null) continue;
      let sp = null;
      try { sp = resolveSpecial(id); } catch { sp = null; }
      if (!sp) bad(`specials.${k}`, `없는 필살기 ${id}`);
      else if (sp.kind !== k) bad(`specials.${k}`, `${id} 는 ${sp.kind} 필살기`);
      else if (def.role === 'GK' ? k !== 'save' && k !== 'ultimate' : k === 'save') bad(`specials.${k}`, `${def.role} 는 쓸 수 없는 칸`);
    }
  }
  if (def.spPow != null) {
    if (!isObj(def.spPow)) bad('spPow', '객체가 아님');
    else for (const k of Object.keys(def.spPow)) if (!KINDS.includes(k) || !num(def.spPow[k], 40, POWER_MAX[k])) bad(`spPow.${k}`, '필살기 칸이 아니거나 위력이 범위 밖');
  }
  if (def.kiMul != null && (def.kind !== 'custom' || !num(def.kiMul, 0.5, 1))) bad('kiMul', '도전 모드의 내 선수에게만, 0.5–1');
  if (def.cry != null) {
    if (!isObj(def.cry)) bad('cry', '객체가 아님');
    else for (const k of Object.keys(def.cry)) if (!KINDS.includes(k) || typeof def.cry[k] !== 'string' || Array.from(def.cry[k]).length > CRY_MAX) bad(`cry.${k}`, `${CRY_MAX}자 이하의 글자여야 함`);
  }
  if (hero ? def.voice != null : !int(def.voice, 0, 2)) bad('voice', hero ? '영웅에게는 없어야 함' : '0–2 여야 함');
  if (def.ult != null && typeof def.ult !== 'boolean') bad('ult', '참 · 거짓이어야 함');
  if (def.ult && !(isObj(def.specials) && def.specials.ultimate)) bad('ult', '궁극기가 없는 선수의 완장');
  if (def.club != null && typeof def.club !== 'string') bad('club', '글자여야 함');
  if (def.ovr != null && !num(def.ovr, 0, 99)) bad('ovr', '0–99 여야 함');
  if (def.style != null && !(isObj(def.style) && Array.isArray(def.style.cele))) bad('style', '{ cele: [], shot, drib, turn } 이어야 함');
  for (const k of ['abil', 'abilHand', 'gear']) if (hero && def[k] != null) bad(k, '영웅에게는 없어야 함');
  if (!hero) {
    if (def.abil != null) checkAbil(def.abil, 'abil', bad);
    if (def.abilHand != null) checkAbil(def.abilHand, 'abilHand', bad, AB_HAND);
    if (def.gear != null) checkGear(def.gear, bad);
  }
  if (def.body != null) { if (def.kind !== 'custom') bad('body', '도전 모드의 내 선수에게만 있어야 함'); else checkBody(def.body, bad); }
  if (def.grade != null && (!hero || !GRADES.includes(def.grade))) bad('grade', hero ? '모르는 등급' : '영웅만 등급이 있음');
  return { ok: errors.length === 0, errors };
}

/** 한 팀의 다섯 칸(영웅 id 글자 또는 정의)을 검사한다: 같은 선수 둘, GK 칸, 완장 하나 → { ok, errors } */
export function validateLineup(lineup) {
  const errors = [];
  if (!Array.isArray(lineup) || lineup.length !== 5) return { ok: false, errors: ['lineup: 다섯 명이어야 함'] };
  const seen = new Set();
  let ults = 0;
  lineup.forEach((m, i) => {
    let d = null;
    if (typeof m === 'string') { if (hasHero(m)) d = heroToDef(m); else errors.push(`lineup[${i}]: 없는 영웅 ${m}`); } else {
      const v = validateDef(m);
      for (const e of v.errors) errors.push(`lineup[${i}].${e}`);
      if (v.ok) d = m;
    }
    if (!d) return;
    if (seen.has(d.id)) errors.push(`lineup[${i}]: 같은 선수가 둘 ${d.id}`);
    seen.add(d.id);
    if ((i === 0) !== (d.role === 'GK')) errors.push(`lineup[${i}]: ${i === 0 ? '골키퍼 칸에 필드 선수' : '필드 칸에 골키퍼'} ${d.id}`);
    if (d.ult) ults += 1;
  });
  if (ults > 1) errors.push(`lineup: 완장이 ${ults}개. 한 팀에 하나여야 함`);
  return { ok: errors.length === 0, errors };
}
