// src/data/validate.js — validateData() (ARCHITECTURE 3.5절).
//# allFunctionsCalledOnLoad
// tools/validate_roster.mjs 의 규칙 전부(그대로 옮김)에 더해 3.5절의 교차 검사와 BALANCE · PITCHES 검사를 한다.
// 던지지 않는다. → { ok, errors: string[], warnings: string[] }. 오류가 하나라도 있으면 ok: false.

import { BALANCE } from './balance.js';
import { PITCHES, PITCH_DEFAULT } from './pitches.js';
import {
  ROLES, KINDS, ARCHETYPES, ELEMENTS, LAUNCHES, GUARDS, IMPACTS, CAMERAS, ATK_STYLES,
  DIFFICULTIES, HAZARD_TYPES, BUILDS, RECV_ASSISTS, FLIGHT_SLOWS,
} from './enums.js';
import { rosterSource } from './index.js';

// ── 규칙 상수 (validate_roster.mjs 와 같은 값 — BRIEF 5·6·7절과 로스터 과제 규칙) ──
const TEAM_IDS = ['kor', 'jpn', 'chn', 'fra', 'eng', 'ita', 'gre', 'egy'];
const LINEUP_ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];
const STAT_KEYS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];
const ARCH = { ...ARCHETYPES, ultimate: ARCHETYPES.shot };
const SLOTS_BY_ROLE = { GK: ['save'], DF: ['shot', 'defense'], MF: ['shot', 'dribble', 'defense'], FW: ['shot', 'dribble', 'defense'] };
const SHOT_POWER = { FW: [74, 85], MF: [66, 78], DF: [60, 70] };
const TIME_SAVE_GAP = [5, 10];
const TEAM_BALANCE_MAX = 1.05;
const ROLE_KEY_STAT = { GK: 'defense', DF: 'defense', MF: 'pass', FW: 'shot' };
const STAT_SUM = [38, 44];
const CAPTAIN_MIN_SUM = 42;
const SUMMON_COUNT = [10, 14];
const REQUIRED = { kor: { captain: '이순신', members: ['이순신', '세종대왕'] }, fra: { captain: '나폴레옹', members: ['나폴레옹', '잔 다르크'] } };
const DENY_NAMES = [
  '도요토미', '히데요시', '가토 기요마사', '고니시', '이토 히로부미', '도조', '히로히토', '진구 황후',
  '사카모토 료마', '사이고 다카모리', '요시다 쇼인', '가쓰 가이슈',
  '히틀러', '무솔리니', '스탈린', '마오쩌둥',
  '예수', '석가모니', '부처', '무함마드', '모세', '공자', '노자', '교황',
];
const LOOK_BANNED = [
  [/\b(knee|calf|mid-calf|shin)-length (tunic|coat|robe|dress|skirt|gown|surcoat|kimono|jacket|apron|cloak|cape|vest)\b/, '무릎까지 오는 웃옷·치마'],
  [/\b(tunic|coat|robe|skirt|surcoat|kimono|jacket|apron|panels|hem)\b[^,]*\b(ending|reaching|falling|hanging) (at|to|below|past|down to) the (knees?|calf|calves|shins?|ankles?)\b/, '무릎 아래로 내려오는 옷자락'],
  [/\b((shoulder|waist|chest|back)-length|long( flowing| straight| wavy| curly)?) hair\b|\bhair (reaching|falling|flowing|hanging) (to|past|over|down)\b|\bpast the shoulders\b/, '어깨 아래로 내려오는 머리'],
  [/\b(long|flowing) beard\b|\bbeard[^,]*\b(chest|waist|belly|stomach)\b/, '가슴까지 오는 수염'],
  [/\b(capes?|cloaks?)\b/, '망토("no cape" 금지 문구 말고는 쓸 수 없음)'],
  [/\b(quiver|fan|scabbard|sheath|sword|spear|bow|staff|scroll|banner|flag|shield|wand|torch)\b/, '손에 들거나 매단 무기·도구'],
  [/\b(hanging|dangling|trailing|flowing|streamers?|plume|tall crown|tall hat|horned|wings? (spread )?above)\b/, '늘어지거나 높이 솟는 장식'],
];
const LOOK_ALLOWED = [/\bno capes?\b/g, /\bno cloaks?\b/g, /\bno hanging (sleeves|beads)\b/g, /\bempty hands\b/g];
const TEAM_COLOR_WORD = { kor: /\bred\b/, jpn: /\bindigo-violet\b/, chn: /\bimperial yellow\b/, fra: /\broyal blue\b/, eng: /\brose-pink\b/, ita: /\bpurple\b/, gre: /\bcyan\b/, egy: /\borange\b/ };
const OWNER_EXAMPLE = { element: 'fire', launch: 'overhead', impact: 'flash' };
const GORE = /피투성이|피가|피를|선혈|유혈|죽여|죽인|죽음|죽었|죽는|살해|목을 베|목을 쳐|베어 죽|시체|해골|학살|처형|참수/;
const PITCH_GREENS = ['#2E7D32', '#4CAF50'];
const MIN_HUE_GAP = 20;
const GREEN_BAND = [70, 170];
const MIN_SAT = 0.45;
const MIN_PITCH_DIST = 110;

const HEX = /^#[0-9A-Fa-f]{6}$/;
const SNAKE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const HANGUL = /[\uAC00-\uD7A3]/;
const PLACEHOLDER = /TODO|TBD|FIXME|placeholder|lorem|\?\?\?|미정|추후 작성/i;

const PITCH_PHYSICS = ['gravity', 'ballFriction', 'ballBounce', 'airDrag', 'traction', 'moveScale', 'jumpScale'];
const PITCH_LOOK = ['sky', 'ground', 'lineColor', 'fog', 'lightColor', 'ambient', 'rim', 'propsTheme', 'props', 'crowd', 'weather', 'kickUp', 'surfaceSound'];
const ELEMENT_KEYS = ['name', 'primary', 'secondary', 'glow', 'motif', 'sound'];

// ── 작은 도구 ─────────────────────────────────────────────────────────────────
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isInt = (v) => Number.isInteger(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sentences = (s) => (String(s).match(/[.!?](?=\s|$)/g) || []).length;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hsv = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
};
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const rgbDist = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const inRange = (v, [lo, hi]) => typeof v === 'number' && v >= lo && v <= hi;
const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const statSum = (h) => STAT_KEYS.reduce((a, k) => a + ((h.stats && h.stats[k]) || 0), 0);

function makeReport() {
  const errors = [];
  const warnings = [];
  return {
    errors, warnings,
    err: (where, msg) => { errors.push(`[${where}] ${msg}`); },
    warn: (where, msg) => { warnings.push(`[${where}] ${msg}`); },
  };
}

function sameKeys(R, where, obj, keys) {
  if (!isObj(obj)) { R.err(where, '객체가 아님'); return false; }
  const got = Object.keys(obj);
  for (const k of keys) if (!got.includes(k)) R.err(where, `필드 없음: ${k}`);
  for (const k of got) if (!keys.includes(k)) R.err(where, `정의되지 않은 필드: ${k}`);
  return true;
}

function uniqIds(R, where, list) {
  const seen = new Set();
  for (const x of list) {
    if (!x || !isStr(x.id) || !SNAKE.test(x.id)) R.err(where, `id 가 snake_case 가 아님: ${JSON.stringify(x && x.id)}`);
    if (x && seen.has(x.id)) R.err(where, `id 중복: ${x.id}`);
    if (x) seen.add(x.id);
  }
  return new Map(list.filter(Boolean).map((x) => [x.id, x]));
}

// ── 원문 ──────────────────────────────────────────────────────────────────────
function checkRaw(R, rawText, bom) {
  if (bom) R.err('file', 'UTF-8 BOM 이 있음');
  if (rawText.includes('\uFFFD')) R.err('file', '깨진 UTF-8 문자가 있음');
  const m = rawText.match(PLACEHOLDER);
  if (m) R.err('file', `자리 표시 문구가 있음: ${m[0]}`);
}

// ── 팀 ────────────────────────────────────────────────────────────────────────
function checkTeams(R, C) {
  const { teams, heroes, teamById, heroById, pitchIds } = C;
  if (teams.length !== TEAM_IDS.length) R.err('teams', `팀 수가 ${TEAM_IDS.length} 이 아님: ${teams.length}`);
  for (const id of TEAM_IDS) if (!teamById.has(id)) R.err('teams', `팀 없음: ${id}`);
  for (const t of teams) {
    const w = `team ${t.id}`;
    sameKeys(R, w, t, ['id', 'name', 'nameEn', 'colors', 'flagDesc', 'motto', 'homePitch', 'captain', 'lineup']);
    if (!TEAM_IDS.includes(t.id)) R.err(w, '허용되지 않은 팀 id');
    for (const k of ['name', 'flagDesc', 'motto']) if (!isStr(t[k]) || !HANGUL.test(t[k])) R.err(w, `${k} 가 비었거나 한국어가 아님`);
    if (!isStr(t.nameEn) || !/^[A-Z][A-Z ]*$/.test(t.nameEn)) R.err(w, 'nameEn 은 영문 대문자여야 함');
    if (sameKeys(R, `${w}.colors`, t.colors, ['primary', 'secondary', 'accent'])) {
      for (const k of ['primary', 'secondary', 'accent']) if (!HEX.test(t.colors[k] || '')) R.err(w, `colors.${k} 가 #RRGGBB 가 아님`);
    }
    if (!pitchIds.has(t.homePitch)) R.err(w, `homePitch 가 경기장 id 가 아님: ${t.homePitch}`);
    if (!Array.isArray(t.lineup) || t.lineup.length !== 5) { R.err(w, 'lineup 은 5명이어야 함'); continue; }
    if (new Set(t.lineup).size !== 5) R.err(w, 'lineup 에 중복');
    t.lineup.forEach((hid, i) => {
      const h = heroById.get(hid);
      if (!h) { R.err(w, `lineup 의 영웅 없음: ${hid}`); return; }
      if (h.team !== t.id) R.err(w, `lineup 의 ${hid} 는 다른 팀(${h.team}) 소속`);
      if (h.role !== LINEUP_ROLES[i]) R.err(w, `lineup[${i}] 은 ${LINEUP_ROLES[i]} 여야 하는데 ${hid} 는 ${h.role}`);
    });
    const members = heroes.filter((h) => h.team === t.id);
    if (members.length !== 5) R.err(w, `소속 영웅이 5명이 아님: ${members.length}`);
    for (const h of members) if (!t.lineup.includes(h.id)) R.err(w, `소속 영웅 ${h.id} 가 lineup 에 없음`);
    const roleCount = count(members, (h) => h.role);
    for (const [r, n] of [['GK', 1], ['DF', 1], ['MF', 1], ['FW', 2]]) if ((roleCount[r] || 0) !== n) R.err(w, `${r} 는 ${n}명이어야 함: ${roleCount[r] || 0}`);
    if (!t.lineup.includes(t.captain)) R.err(w, `captain ${t.captain} 이 lineup 에 없음`);
    const req = REQUIRED[t.id];
    if (req) {
      for (const n of req.members) if (!members.some((h) => h.name === n)) R.err(w, `필수 영웅 없음: ${n}`);
      if (heroById.get(t.captain)?.name !== req.captain) R.err(w, `주장은 ${req.captain} 이어야 함`);
    }
  }
  const prim = teams.filter((t) => HEX.test(t.colors?.primary || '')).map((t) => ({ id: t.id, hex: t.colors.primary, ...hsv(t.colors.primary) }));
  for (const p of prim) {
    if (p.s < MIN_SAT) R.err(`team ${p.id}`, `주색 채도가 낮아 색상 구분이 안 됨 (${p.s.toFixed(2)})`);
    if (p.h >= GREEN_BAND[0] && p.h <= GREEN_BAND[1]) R.err(`team ${p.id}`, `주색이 잔디와 같은 초록 계열 (색상각 ${p.h.toFixed(0)}°)`);
    for (const g of PITCH_GREENS) if (rgbDist(p.hex, g) < MIN_PITCH_DIST) R.err(`team ${p.id}`, `주색이 잔디색 ${g} 와 너무 가까움`);
  }
  for (let i = 0; i < prim.length; i++) for (let j = i + 1; j < prim.length; j++) {
    const gap = hueGap(prim[i].h, prim[j].h);
    if (gap < MIN_HUE_GAP) R.err('teams', `${prim[i].id} 와 ${prim[j].id} 의 주색 색상각 차이가 ${gap.toFixed(1)}° (최소 ${MIN_HUE_GAP}°)`);
  }
}

// ── 영웅 ──────────────────────────────────────────────────────────────────────
function checkLookPrompt(R, w, h) {
  if (!isStr(h.lookPrompt) || !/^[\x20-\x7E]+$/.test(h.lookPrompt)) { R.err(w, 'lookPrompt 는 영어(ASCII)여야 함'); return; }
  const p = h.lookPrompt.toLowerCase();
  if (!p.includes('empty hands')) R.err(w, 'lookPrompt 에 "empty hands" 가 없음');
  if (!p.includes('legs clearly separated')) R.err(w, 'lookPrompt 에 "legs clearly separated" 가 없음');
  if (!/\b(trousers|breeches)\b/.test(p)) R.err(w, 'lookPrompt 에 바지(trousers/breeches)가 없음');
  if (!/\bboots\b/.test(p)) R.err(w, 'lookPrompt 에 장화(boots)가 없음');
  if (!/\bno (long )?(cape|coat tails|robe)\b/.test(p) || !/\bno long (skirt|coat tails|robe)\b/.test(p)) R.err(w, 'lookPrompt 에 긴 망토·치마 금지 문구가 없음');
  const bad = p.match(/\b(standing|running|kicking|jumping|pose|posing|holding|wielding|carrying|background|scene|anime|cartoon|render|illustration|photoreal\w*|cinematic|low[- ]poly|3d|ankle-length|floor-length)\b/);
  if (bad) R.err(w, `lookPrompt 에 자세·배경·화풍·금지 복식 낱말: ${bad[0]}`);
  if (p.length < 200) R.err(w, `lookPrompt 가 너무 짧음 (${p.length}자)`);
  const q = LOOK_ALLOWED.reduce((acc, re) => acc.replace(re, ' '), p);
  for (const [re, what] of LOOK_BANNED) { const m = q.match(re); if (m) R.err(w, `lookPrompt 가 3D 생성 규칙을 어김 (${what}): "${m[0]}"`); }
  if (/\b(mantle|hood collar|fur hood|pelt)\b/.test(q) && !/covering only the (shoulders|shoulders and upper back)\b/.test(q)) R.err(w, 'lookPrompt 의 어깨 덮개·두건은 "covering only the shoulders" 로 길이를 묶어야 함');
  if (TEAM_COLOR_WORD[h.team] && !TEAM_COLOR_WORD[h.team].test(q)) R.err(w, `lookPrompt 에 팀 색 낱말이 없음: ${TEAM_COLOR_WORD[h.team]}`);
}

function checkHeroSpecials(R, C, w, h) {
  if (!sameKeys(R, `${w}.specials`, h.specials, KINDS)) return;
  const want = new Set(SLOTS_BY_ROLE[h.role] || []);
  if (C.captainIds.has(h.id)) want.add('ultimate');
  for (const k of KINDS) {
    const sid = h.specials[k];
    if (want.has(k)) {
      const s = C.specialById.get(sid);
      if (!s) { R.err(w, `specials.${k} 가 없거나 없는 필살기를 가리킴: ${sid}`); continue; }
      if (s.hero !== h.id) R.err(w, `specials.${k} = ${sid} 의 hero 가 ${s.hero}`);
      if (s.kind !== k) R.err(w, `specials.${k} = ${sid} 의 kind 가 ${s.kind}`);
      if (C.slotOwner.has(sid)) R.err(w, `필살기 ${sid} 가 두 군데서 쓰임 (${C.slotOwner.get(sid)})`);
      C.slotOwner.set(sid, `${h.id}.${k}`);
    } else if (sid !== null) R.err(w, `${h.role}${C.captainIds.has(h.id) ? '(주장)' : ''} 은 specials.${k} 가 null 이어야 함: ${sid}`);
  }
}

function checkHeroes(R, C) {
  const { heroes, teams, heroById, teamById } = C;
  if (heroes.length !== TEAM_IDS.length * 5) R.err('heroes', `영웅 수가 ${TEAM_IDS.length * 5} 이 아님: ${heroes.length}`);
  for (const h of heroes) {
    const w = `hero ${h.id}`;
    sameKeys(R, w, h, ['id', 'name', 'nameEn', 'team', 'role', 'era', 'title', 'bio', 'stats', 'height', 'build', 'look', 'lookPrompt', 'voice', 'specials', 'atkStyle']);
    for (const k of ['name', 'era', 'title', 'bio', 'look']) if (!isStr(h[k]) || !HANGUL.test(h[k])) R.err(w, `${k} 가 비었거나 한국어가 아님`);
    if (!isStr(h.nameEn) || !/^[\x20-\x7E\u00C0-\u017F]+$/.test(h.nameEn)) R.err(w, 'nameEn 이 비었거나 로마자가 아님');
    if (isStr(h.era) && !h.era.includes(' · ')) R.err(w, 'era 는 "시대 · 연대" 꼴이어야 함');
    if (DENY_NAMES.some((n) => String(h.name).includes(n))) R.err(w, `제외 대상 인물: ${h.name}`);
    if (!teamById.has(h.team)) R.err(w, `팀 없음: ${h.team}`);
    if (!ROLES.includes(h.role)) R.err(w, `role 오류: ${h.role}`);
    if (sameKeys(R, `${w}.stats`, h.stats, STAT_KEYS)) {
      for (const k of STAT_KEYS) if (!isInt(h.stats[k]) || h.stats[k] < 1 || h.stats[k] > 10) R.err(w, `stats.${k} 는 1–10 정수여야 함: ${h.stats[k]}`);
      const sum = statSum(h);
      if (!inRange(sum, STAT_SUM)) R.err(w, `능력치 합이 ${STAT_SUM.join('–')} 밖: ${sum}`);
      const key = ROLE_KEY_STAT[h.role];
      if (key && h.stats[key] < 8) R.err(w, `${h.role} 인데 ${key} 가 8 미만: ${h.stats[key]}`);
      if (C.captainIds.has(h.id)) {
        if (sum < CAPTAIN_MIN_SUM) R.err(w, `주장의 능력치 합이 ${CAPTAIN_MIN_SUM} 미만: ${sum}`);
        for (const m of heroes) if (m.team === h.team && m.id !== h.id && m.stats && statSum(m) > sum) R.err(w, `주장보다 능력치 합이 큰 팀원: ${m.id}`);
      }
    }
    if (!inRange(h.height, [1.6, 2.0])) R.err(w, `height 가 1.6–2.0 밖: ${h.height}`);
    if (!BUILDS.includes(h.build)) R.err(w, `build 오류: ${h.build}`);
    if (!ATK_STYLES.includes(h.atkStyle)) R.err(w, `atkStyle 오류: ${h.atkStyle}`);
    if (isStr(h.look) && !inRange(sentences(h.look), [3, 4])) R.err(w, `look 은 3–4문장이어야 함: ${sentences(h.look)}`);
    if (isStr(h.bio) && !inRange(sentences(h.bio), [1, 2])) R.err(w, `bio 는 1–2문장이어야 함: ${sentences(h.bio)}`);
    checkLookPrompt(R, w, h);
    for (const k of ['bio', 'title', 'look']) if (isStr(h[k]) && GORE.test(h[k])) R.err(w, `${k} 에 피·죽음 낱말: ${h[k].match(GORE)[0]}`);
    if (isObj(h.voice)) for (const k of ['shout', 'goal', 'hit']) if (isStr(h.voice[k]) && GORE.test(h.voice[k])) R.err(w, `voice.${k} 에 피·죽음 낱말: ${h.voice[k].match(GORE)[0]}`);
    if (sameKeys(R, `${w}.voice`, h.voice, ['shout', 'goal', 'hit'])) for (const k of ['shout', 'goal', 'hit']) if (!isStr(h.voice[k]) || !HANGUL.test(h.voice[k])) R.err(w, `voice.${k} 가 비었거나 한국어가 아님`);
    checkHeroSpecials(R, C, w, h);
  }
  for (const c of C.captainIds) if (heroById.get(c)?.role === 'GK') R.err(`hero ${c}`, '주장이 골키퍼면 궁극기(슛)를 쓸 수 없음');
  // 3.5절: 주장은 그 팀 선수이고 궁극기를 가졌는가
  for (const t of teams) {
    const cap = heroById.get(t.captain);
    if (!cap) { R.err(`team ${t.id}`, `주장 영웅이 없음: ${t.captain}`); continue; }
    if (cap.team !== t.id) R.err(`team ${t.id}`, `주장 ${t.captain} 이 다른 팀(${cap.team}) 소속`);
    if (!cap.specials || !C.specialById.has(cap.specials.ultimate)) R.err(`team ${t.id}`, `주장 ${t.captain} 에게 궁극기가 없음`);
  }
}

// ── 필살기 ────────────────────────────────────────────────────────────────────
function checkChoreo(R, w, s) {
  const shotLike = s.kind === 'shot' || s.kind === 'ultimate';
  const cKeys = [...(shotLike ? ['launch'] : s.kind === 'save' ? ['guard'] : []), 'impact', 'camera', 'beat'];
  if (!sameKeys(R, `${w}.choreo`, s.choreo, cKeys)) return;
  const c = s.choreo;
  if (shotLike && !LAUNCHES.includes(c.launch)) R.err(w, `choreo.launch 오류: ${c.launch}`);
  if (s.kind === 'save' && !GUARDS.includes(c.guard)) R.err(w, `choreo.guard 오류: ${c.guard}`);
  if (!IMPACTS.includes(c.impact)) R.err(w, `choreo.impact 오류: ${c.impact}`);
  if (!CAMERAS.includes(c.camera)) R.err(w, `choreo.camera 오류: ${c.camera}`);
  if (!isStr(c.beat) || !HANGUL.test(c.beat) || sentences(c.beat) !== 1) R.err(w, 'choreo.beat 는 한국어 한 문장이어야 함');
  if (c.launch === 'summon' && s.summon === null) R.err(w, 'launch 가 summon 인데 소환물이 없음');
  if (s.kind === 'save' && (s.archetype === 'time') !== (c.guard === 'timestop')) R.err(w, 'time 원형과 timestop 방어 동작은 짝이어야 함');
}

function checkSpecial(R, C, s, nameSeen) {
  const w = `special ${s.id}`;
  const powerGuide = BALANCE.special.powerGuide;
  const kindPower = { save: powerGuide.save, defense: powerGuide.defense, dribble: powerGuide.dribble, ultimate: powerGuide.ultimate };
  sameKeys(R, w, s, ['id', 'hero', 'name', 'nameEn', 'kind', 'archetype', 'element', 'cost', 'power', 'quote', 'summon', 'desc', 'fx', 'choreo']);
  for (const k of ['name', 'quote', 'desc']) if (!isStr(s[k]) || !HANGUL.test(s[k])) R.err(w, `${k} 가 비었거나 한국어가 아님`);
  if (!isStr(s.nameEn) || !/^[\x20-\x7E\u00C0-\u017F]+$/.test(s.nameEn)) R.err(w, 'nameEn 이 비었거나 로마자가 아님');
  if (nameSeen.has(s.name)) R.err(w, `기술 이름 중복: ${s.name}`);
  nameSeen.add(s.name);
  const h = C.heroById.get(s.hero);
  if (!h) R.err(w, `hero 없음: ${s.hero}`);
  if (!C.slotOwner.has(s.id)) R.err(w, '어느 영웅의 specials 에도 연결되지 않음');
  if (!KINDS.includes(s.kind)) { R.err(w, `kind 오류: ${s.kind}`); return; }
  // 3.5절: special.hero ↔ hero.specials 가 서로 맞는가
  if (h && (!isObj(h.specials) || h.specials[s.kind] !== s.id)) R.err(w, `hero ${s.hero} 의 specials.${s.kind} 가 이 필살기가 아님: ${h.specials && h.specials[s.kind]}`);
  if (!ARCH[s.kind].includes(s.archetype)) R.err(w, `${s.kind} 에 없는 archetype: ${s.archetype}`);
  if (!ELEMENTS.includes(s.element)) R.err(w, `element 오류: ${s.element}`);
  const cost = s.kind === 'ultimate' ? 3 : 1;
  if (s.cost !== cost) R.err(w, `${s.kind} 의 cost 는 ${cost} 이어야 함: ${s.cost}`);
  if (!isInt(s.power) || !inRange(s.power, [40, 100])) R.err(w, `power 는 40–100 정수여야 함: ${s.power}`);
  const range = s.kind === 'shot' ? SHOT_POWER[h?.role] : kindPower[s.kind];
  if (!range) R.err(w, `${h?.role} 은 ${s.kind} 를 가질 수 없음`);
  else if (!inRange(s.power, range)) R.err(w, `${h?.role} ${s.kind} 의 power 는 ${range.join('–')} 이어야 함: ${s.power}`);
  if (isStr(s.desc) && sentences(s.desc) !== 2) R.err(w, `desc 는 2문장이어야 함: ${sentences(s.desc)}`);
  for (const t of [s.name, s.quote, s.desc, s.fx?.motif, s.choreo?.beat]) if (isStr(t) && GORE.test(t)) R.err(w, `화면 문구에 피·죽음 낱말: ${t.match(GORE)[0]}`);
  if (s.summon !== null) {
    const sm = C.summonById.get(s.summon);
    if (!sm) R.err(w, `summon 없음: ${s.summon}`);
    else if (!Array.isArray(sm.usedBy) || !sm.usedBy.includes(s.id)) R.err(w, `summon ${s.summon} 의 usedBy 에 이 필살기가 없음`);
  }
  if (s.kind === 'ultimate') {
    if (s.summon === null) R.err(w, '궁극기에는 소환물이 있어야 함');
    if (h && !C.captainIds.has(h.id)) R.err(w, '주장이 아닌 영웅의 궁극기');
    const own = h && C.specialById.get(h.specials?.shot);
    if (own && own.archetype === s.archetype) R.err(w, `궁극기 원형이 자기 필살 슛과 같음: ${s.archetype}`);
  }
  if (sameKeys(R, `${w}.fx`, s.fx, ['color', 'color2', 'motif'])) {
    for (const k of ['color', 'color2']) if (!HEX.test(s.fx[k] || '')) R.err(w, `fx.${k} 가 #RRGGBB 가 아님`);
    if (!isStr(s.fx.motif) || !HANGUL.test(s.fx.motif)) R.err(w, 'fx.motif 가 비었거나 한국어가 아님');
  }
  checkChoreo(R, w, s);
}

function checkSpecials(R, C) {
  const { heroes, specials } = C;
  const expect = heroes.reduce((n, h) => n + (SLOTS_BY_ROLE[h.role] || []).length + (C.captainIds.has(h.id) ? 1 : 0), 0);
  if (specials.length !== expect) R.err('specials', `필살기 수가 ${expect} 이 아님: ${specials.length}`);
  const nameSeen = new Set();
  for (const s of specials) checkSpecial(R, C, s, nameSeen);
}

// ── 분포 · 균형 (validate_roster 의 전체 규칙) ─────────────────────────────────
function checkDistribution(R, C) {
  const { teams, heroes, specials, heroById } = C;
  const usage = {};
  for (const k of KINDS) usage[k] = count(specials.filter((s) => s.kind === k), (s) => s.archetype);
  for (const k of ['shot', 'dribble', 'defense', 'save']) for (const a of ARCH[k]) if ((usage[k][a] || 0) < 2) R.err('specials', `${k}/${a} 원형이 2번 미만 쓰임: ${usage[k][a] || 0}`);
  const elemUse = count(specials, (s) => s.element);
  for (const e of ELEMENTS) if ((elemUse[e] || 0) < 2) R.err('specials', `원소 ${e} 가 2번 미만 쓰임: ${elemUse[e] || 0}`);
  const shotLikes = specials.filter((s) => (s.kind === 'shot' || s.kind === 'ultimate') && isObj(s.choreo));
  const saves = specials.filter((s) => s.kind === 'save' && isObj(s.choreo));
  const launchUse = count(shotLikes, (s) => s.choreo.launch);
  const guardUse = count(saves, (s) => s.choreo.guard);
  for (const l of LAUNCHES) if ((launchUse[l] || 0) < 2) R.err('choreo', `발동 동작 ${l} 이 2번 미만 쓰임: ${launchUse[l] || 0}`);
  const guardMin = saves.length >= GUARDS.length * 2 ? 2 : 1;
  for (const g of GUARDS) if ((guardUse[g] || 0) < guardMin) R.err('choreo', `방어 동작 ${g} 이 ${guardMin}번 미만 쓰임: ${guardUse[g] || 0}`);
  const comboSeen = new Map();
  for (const s of [...shotLikes, ...saves]) {
    const key = `${s.kind === 'save' ? 'save' : 'shot'}:${s.archetype}/${s.element}/${s.choreo.launch || s.choreo.guard}`;
    if (comboSeen.has(key)) R.err('choreo', `(원형, 원소, 동작) 조합이 겹침: ${key} — ${comboSeen.get(key)} 와 ${s.id}`);
    comboSeen.set(key, s.id);
  }
  for (const t of teams) {
    const ls = shotLikes.filter((s) => heroById.get(s.hero)?.team === t.id).map((s) => s.choreo.launch);
    if (new Set(ls).size !== ls.length) R.err(`team ${t.id}`, `팀 안에서 슛·궁극기의 발동 동작이 겹침: ${ls.join(', ')}`);
  }
  const withChoreo = specials.filter((s) => isObj(s.choreo));
  const impactUse = count(withChoreo, (s) => s.choreo.impact);
  const cameraUse = count(withChoreo, (s) => s.choreo.camera);
  for (const i of IMPACTS) if ((impactUse[i] || 0) < 2) R.err('choreo', `임팩트 ${i} 가 2번 미만 쓰임`);
  for (const c of CAMERAS) if ((cameraUse[c] || 0) < 2) R.err('choreo', `카메라 ${c} 가 2번 미만 쓰임`);
  for (const t of teams) {
    const shots = specials.filter((s) => s.kind === 'shot' && heroById.get(s.hero)?.team === t.id).map((s) => s.archetype);
    if (new Set(shots).size !== shots.length) R.err(`team ${t.id}`, `팀 안에서 필살 슛 원형이 겹침: ${shots.join(', ')}`);
    const cap = heroById.get(t.captain);
    const ult = cap && C.specialById.get(cap.specials?.ultimate);
    if (!ult) R.err(`team ${t.id}`, '주장의 궁극기가 없음');
    else if (!ult.summon) R.err(`team ${t.id}`, '주장 궁극기에 소환물이 없음');
  }
  const allSaves = specials.filter((s) => s.kind === 'save' && isInt(s.power));
  const others = allSaves.filter((s) => s.archetype !== 'time');
  const mean = others.reduce((a, s) => a + s.power, 0) / (others.length || 1);
  for (const s of allSaves.filter((x) => x.archetype === 'time')) {
    const gap = mean - s.power;
    if (gap < TIME_SAVE_GAP[0] || gap > TIME_SAVE_GAP[1]) R.err(`special ${s.id}`, `시간 정지 세이브는 다른 세이브 평균(${mean.toFixed(1)})보다 ${TIME_SAVE_GAP.join('–')} 낮아야 함: ${s.power}`);
  }
  if (!shotLikes.some((s) => s.element === OWNER_EXAMPLE.element && s.choreo.launch === OWNER_EXAMPLE.launch && s.choreo.impact === OWNER_EXAMPLE.impact)) {
    R.err('choreo', '오너 예시(불 원소 + overhead 발동 + flash 임팩트) 슛이 하나도 없음');
  }
  const teamSums = teams.map((t) => {
    const sp = specials.filter((s) => heroById.get(s.hero)?.team === t.id);
    const by = (k) => sp.filter((s) => s.kind === k).reduce((a, s) => a + (s.power || 0), 0);
    return {
      id: t.id,
      stats: heroes.filter((h) => h.team === t.id).reduce((a, h) => a + statSum(h), 0),
      shot: by('shot'), dribble: by('dribble'), defense: by('defense'),
      power: sp.reduce((a, s) => a + (s.power || 0), 0),
    };
  });
  for (const key of ['stats', 'shot', 'dribble', 'defense', 'power']) {
    const vals = teamSums.map((x) => x[key]);
    if (vals.length === 0) continue;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    if (lo <= 0 || hi / lo > TEAM_BALANCE_MAX) R.err('balance', `팀별 ${key} 합의 차이가 ${Math.round((TEAM_BALANCE_MAX - 1) * 100)}% 를 넘음: ${teamSums.map((x) => `${x.id} ${x[key]}`).join(' · ')}`);
  }
  const norm = specials.map((s) => ({ id: s.id, n: String(s.name).replace(/\s+/g, '') }));
  for (let i = 0; i < norm.length; i++) for (let j = i + 1; j < norm.length; j++) {
    const a = norm[i].n, b = norm[j].n;
    if (a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a))) R.err('specials', `기술 이름이 너무 비슷함: ${norm[i].id} "${a}" / ${norm[j].id} "${b}"`);
  }
}

// ── 소환물 ────────────────────────────────────────────────────────────────────
function checkSummons(R, C) {
  const { summons } = C;
  if (!inRange(summons.length, SUMMON_COUNT)) R.err('summons', `소환물 수가 ${SUMMON_COUNT.join('–')} 밖: ${summons.length}`);
  for (const sm of summons) {
    const w = `summon ${sm.id}`;
    sameKeys(R, w, sm, ['id', 'name', 'usedBy', 'modelDesc']);
    if (!isStr(sm.name) || !HANGUL.test(sm.name)) R.err(w, 'name 이 비었거나 한국어가 아님');
    if (!Array.isArray(sm.usedBy) || sm.usedBy.length === 0) { R.err(w, 'usedBy 가 비어 있음'); continue; }
    if (new Set(sm.usedBy).size !== sm.usedBy.length) R.err(w, 'usedBy 에 중복');
    for (const sid of sm.usedBy) {
      const s = C.specialById.get(sid);
      if (!s) R.err(w, `usedBy 의 필살기 없음: ${sid}`);
      else if (s.summon !== sm.id) R.err(w, `usedBy 의 ${sid} 는 summon 이 ${s.summon}`);
    }
    if (!isStr(sm.modelDesc) || !HANGUL.test(sm.modelDesc)) R.err(w, 'modelDesc 가 비었거나 한국어가 아님');
    else {
      if (!inRange(sentences(sm.modelDesc), [3, 5])) R.err(w, `modelDesc 는 3–5문장이어야 함: ${sentences(sm.modelDesc)}`);
      if (!/\d(\.\d+)?\s?m(?![a-zA-Z])/.test(sm.modelDesc)) R.err(w, 'modelDesc 에 m 단위 크기가 없음');
    }
  }
}

// ── 경기장 (3.5절의 해저드 type 과 모양) ───────────────────────────────────────
function checkPitches(R) {
  if (!Array.isArray(PITCHES) || PITCHES.length === 0) { R.err('pitches', 'PITCHES 가 비었음'); return; }
  const seen = new Set();
  for (const p of PITCHES) {
    const w = `pitch ${p && p.id}`;
    if (!p || !isStr(p.id) || !SNAKE.test(p.id)) { R.err('pitches', `id 오류: ${JSON.stringify(p && p.id)}`); continue; }
    if (seen.has(p.id)) R.err('pitches', `id 중복: ${p.id}`);
    seen.add(p.id);
    if (!isStr(p.name)) R.err(w, 'name 이 비었음');
    if (!isObj(p.physics)) R.err(w, 'physics 가 없음');
    else for (const k of PITCH_PHYSICS) if (typeof p.physics[k] !== 'number' || !Number.isFinite(p.physics[k])) R.err(w, `physics.${k} 가 수가 아님`);
    if (!isObj(p.look)) R.err(w, 'look 이 없음');
    else {
      for (const k of PITCH_LOOK) if (!(k in p.look)) R.err(w, `look.${k} 가 없음`);
      if (!Array.isArray(p.look.props)) R.err(w, 'look.props 가 배열이 아님');
    }
    if (!Array.isArray(p.hazards)) { R.err(w, 'hazards 가 배열이 아님'); continue; }
    p.hazards.forEach((hz, i) => {
      if (!isObj(hz) || !HAZARD_TYPES.includes(hz.type)) R.err(w, `hazards[${i}].type 이 ${HAZARD_TYPES.join(' ')} 중 하나가 아님: ${hz && hz.type}`);
      else if (typeof hz.optional !== 'boolean') R.err(w, `hazards[${i}].optional 이 불리언이 아님`);
    });
  }
  if (!seen.has(PITCH_DEFAULT)) R.err('pitches', `PITCH_DEFAULT 가 없는 경기장: ${PITCH_DEFAULT}`);
}

// ── BALANCE (3.5절 + 다른 장이 기대는 표의 짝 맞추기) ──────────────────────────
function checkBalance(R, pitchIds) {
  const sp = BALANCE.special || {};
  for (const kind of ['shot', 'dribble', 'defense', 'save']) {
    const table = sp[kind];
    if (!isObj(table)) { R.err('balance', `BALANCE.special.${kind} 가 없음`); continue; }
    for (const a of ARCHETYPES[kind]) if (!isObj(table[a])) R.err('balance', `BALANCE.special.${kind}.${a} 값이 없음`);
  }
  const classes = BALANCE.feel && BALANCE.feel.classes;
  if (!isObj(classes)) R.err('balance', 'BALANCE.feel.classes 가 없음');
  else {
    for (const [k, c] of Object.entries(classes)) if (!isObj(c) || !isStr(c.sound)) R.err('balance', `feel.classes.${k}.sound 가 비었음`);
    if (Object.keys(classes).length !== 31) R.warn('balance', `feel.classes 가 31개가 아님: ${Object.keys(classes).length}`);
  }
  // 아래는 3.5절 밖 — 다른 장이 기대는 짝이라 어긋나면 경고로 알린다
  const launch = sp.choreo && sp.choreo.launch;
  for (const l of LAUNCHES) if (!launch || !isObj(launch[l])) R.warn('balance', `BALANCE.special.choreo.launch.${l} 가 없음`);
  const elements = BALANCE.fx && BALANCE.fx.elements;
  for (const e of ELEMENTS) {
    const info = elements && elements[e];
    if (!isObj(info)) { R.warn('balance', `BALANCE.fx.elements.${e} 가 없음`); continue; }
    for (const k of ELEMENT_KEYS) if (!(k in info)) R.warn('balance', `BALANCE.fx.elements.${e}.${k} 가 없음`);
    for (const k of ['primary', 'secondary', 'glow']) if (k in info && !HEX.test(info[k])) R.warn('balance', `BALANCE.fx.elements.${e}.${k} 가 #RRGGBB 가 아님`);
  }
  const diff = BALANCE.ai && BALANCE.ai.difficulty;
  for (const d of DIFFICULTIES) if (!diff || !isObj(diff[d])) R.warn('balance', `BALANCE.ai.difficulty.${d} 가 없음`);
  for (const k of KINDS) if (!sp.cutin || !isObj(sp.cutin[k])) R.warn('balance', `BALANCE.special.cutin.${k} 가 없음`);
  // PLAY3 의 새 칸: 이름이 늘 다 있어야 하는 표 (없으면 규칙이 조용히 undefined 로 돈다)
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  for (const d of DIFFICULTIES) {
    const D = (diff && diff[d]) || {}; const T = D.tackle || {};
    if (!num(D.passReact) || !num(T.aiWin) || !num(T.chargeReact) || !num(T.chargeScale)) R.err('balance', `BALANCE.ai.difficulty.${d} 의 passReact · tackle 이 모자람`);
    if (!num(((BALANCE.pass.cross.human || {}).clear || {})[d])) R.err('balance', `BALANCE.pass.cross.human.clear.${d} 가 없음`);
    if (!num(((sp.ai || {}).defCap || {})[d])) R.err('balance', `BALANCE.special.ai.defCap.${d} 가 없음`);
  }
  for (const a of ARCHETYPES.defense) if (!num(((sp.defense || {})[a] || {}).range)) R.err('balance', `BALANCE.special.defense.${a}.range 가 없음`);
  for (const s of FLIGHT_SLOWS) for (const k of ['way', 'split', 'resultShow']) if (!num(((sp.flight || {})[k] || {})[s])) R.err('balance', `BALANCE.special.flight.${k}.${s} 가 없음`);
  const opt = (BALANCE.modes || {}).options || {};
  if (!RECV_ASSISTS.includes(opt.recvAssist)) R.err('balance', `modes.options.recvAssist 오류: ${opt.recvAssist}`);
  if (!FLIGHT_SLOWS.includes(opt.flightSlow)) R.err('balance', `modes.options.flightSlow 오류: ${opt.flightSlow}`);
  const queue = sp.queuePriority;
  if (!Array.isArray(queue) || KINDS.some((k) => !queue.includes(k))) R.warn('balance', 'BALANCE.special.queuePriority 가 다섯 종류를 다 담지 않음');
  const modes = BALANCE.modes || {};
  if (modes.quick && !pitchIds.has(modes.quick.defaultPitch)) R.warn('balance', `modes.quick.defaultPitch 가 없는 경기장: ${modes.quick.defaultPitch}`);
  if (modes.cup) {
    for (const p of modes.cup.pitchPool || []) if (!pitchIds.has(p)) R.warn('balance', `modes.cup.pitchPool 에 없는 경기장: ${p}`);
    if (modes.cup.finalPitch && !pitchIds.has(modes.cup.finalPitch)) R.warn('balance', `modes.cup.finalPitch 가 없는 경기장: ${modes.cup.finalPitch}`);
  }
}

// ── 들머리 ────────────────────────────────────────────────────────────────────
function sourceFrom(input) {
  if (input === undefined) return rosterSource();
  if (input === null || typeof input !== 'object') return null;
  return { roster: input, rawText: JSON.stringify(input), bom: false };
}

/**
 * 데이터 전체를 검사한다. 인자 없이 부르면 loadData() 로 읽은 roster 를 본다.
 * 도구 · 시험은 roster 객체를 직접 넘길 수 있다 (그때 원문 검사는 JSON.stringify 결과로 한다).
 */
export function validateData(input) {
  const R = makeReport();
  const src = sourceFrom(input);
  if (!src) { R.errors.push('data: loadData() first'); return { ok: false, errors: R.errors, warnings: R.warnings }; }
  const pitchIds = new Set(PITCHES.map((p) => p && p.id));
  try {
    checkRaw(R, src.rawText, src.bom);
    const data = src.roster;
    sameKeys(R, 'root', data, ['teams', 'heroes', 'specials', 'summons']);
    const lists = ['teams', 'heroes', 'specials', 'summons'];
    const bad = lists.filter((k) => !isObj(data) || !Array.isArray(data[k]));
    if (bad.length) {
      for (const k of bad) R.err('root', `${k} 가 배열이 아님`);
    } else {
      const { teams, heroes, specials, summons } = data;
      const C = {
        teams, heroes, specials, summons, pitchIds,
        teamById: uniqIds(R, 'teams', teams),
        heroById: uniqIds(R, 'heroes', heroes),
        specialById: uniqIds(R, 'specials', specials),
        summonById: uniqIds(R, 'summons', summons),
        captainIds: new Set(teams.map((t) => t && t.captain)),
        slotOwner: new Map(),
      };
      checkTeams(R, C);
      checkHeroes(R, C);
      checkSpecials(R, C);
      checkDistribution(R, C);
      checkSummons(R, C);
    }
    checkPitches(R);
    checkBalance(R, pitchIds);
  } catch (e) {
    R.err('validate', `검사 중 예외 (데이터 모양이 크게 어긋남): ${e && e.message}`);
  }
  return { ok: R.errors.length === 0, errors: R.errors, warnings: R.warnings };
}
