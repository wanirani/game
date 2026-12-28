#!/usr/bin/env node
// 풍운축구 로스터 검증기 — node herokick/tools/validate_roster.mjs [roster.json 경로]
// 외부 의존성 없음(필살기 위력 범위는 src/data/balance.js 를 읽는다). 규칙을 하나라도 어기면 목록을 찍고 종료 코드 1, 모두 통과하면 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BALANCE } from '../src/data/balance.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const LOOK = JSON.parse(fs.readFileSync(path.join(here, 'pipeline', 'look_prompts.json'), 'utf8'));      // 외형 프롬프트는 그림을 만들 때만 쓴다: 게임이 받는 roster.json 에는 없다 (docs/TOP_SPEC.md 18.1 의 0-7)
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(here, '..', 'src', 'data', 'roster.json');

// ── 규칙 상수 (BRIEF 5·6·7절과 로스터 과제 규칙) ─────────────────────────────
const TEAM_IDS = ['kor', 'jpn', 'chn', 'fra', 'eng', 'ita', 'gre', 'egy'];
const PITCHES = ['grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert'];
const ROLES = ['GK', 'DF', 'MF', 'FW'];
const LINEUP_ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];
const STAT_KEYS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];
const BUILDS = ['slim', 'normal', 'big'];
const ATK_STYLES = ['fist', 'kick', 'sword', 'heavy', 'magic'];
const KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];
const SHOT_ARCH = ['blast', 'curve', 'drop', 'split', 'ground', 'zigzag', 'giant', 'vanish'];
const ARCH = {
  shot: SHOT_ARCH,
  dribble: ['dash', 'whirl', 'blink', 'ride', 'clone'],
  defense: ['shock', 'rush', 'pull', 'wall', 'freeze'],
  save: ['wall', 'catch', 'punch', 'time'],
  ultimate: SHOT_ARCH,
};
const ELEMENTS = ['fire', 'water', 'wind', 'earth', 'thunder', 'light', 'dark', 'ice', 'steel', 'spirit'];
// 필살기 연출 (BRIEF 5.1)
const LAUNCHES = ['overhead', 'volley', 'spin', 'stomp', 'charge', 'heel', 'flying', 'header', 'skyfall', 'rapid', 'summon'];
const GUARDS = ['palm', 'rampart', 'slash', 'vortex', 'roar', 'timestop'];
const IMPACTS = ['flash', 'shock', 'crack', 'burst', 'freeze'];
const CAMERAS = ['orbit', 'low', 'top', 'side', 'dolly'];
const SLOTS_BY_ROLE = { GK: ['save'], DF: ['shot', 'defense'], MF: ['shot', 'dribble', 'defense'], FW: ['shot', 'dribble', 'defense'] };
// 필살기 위력: 큰 범위는 balance.js 의 BALANCE.special.powerGuide(GDD 9절)가 기준이다.
// 필살 슛은 그 안에서 포지션별로 더 좁힌다. 시간 정지 세이브는 다른 세이브 평균보다 5–10 낮게 준다(GDD 9.8).
const POWER_GUIDE = BALANCE.special.powerGuide;
const SHOT_POWER = { FW: [74, 85], MF: [66, 78], DF: [60, 70] };
const KIND_POWER = { save: POWER_GUIDE.save, defense: POWER_GUIDE.defense, dribble: POWER_GUIDE.dribble, ultimate: POWER_GUIDE.ultimate };
const TIME_SAVE_GAP = [5, 10];
const TEAM_BALANCE_MAX = 1.05; // 팀끼리 능력치 합·종류별 위력 합의 (최대 ÷ 최소) 상한
for (const [role, r] of Object.entries(SHOT_POWER)) if (r[0] < POWER_GUIDE.shot[0] || r[1] > POWER_GUIDE.shot[1]) throw new Error(`SHOT_POWER.${role} 가 balance.js powerGuide.shot 밖`);
const ROLE_KEY_STAT = { GK: 'defense', DF: 'defense', MF: 'pass', FW: 'shot' }; // 포지션다운 능력치: 8 이상
const STAT_SUM = [38, 44];
const CAPTAIN_MIN_SUM = 42;
const SUMMON_COUNT = [10, 14];
const REQUIRED = { kor: { captain: '이순신', members: ['이순신', '세종대왕'] }, fra: { captain: '나폴레옹', members: ['나폴레옹', '잔 다르크'] } };
// 제외 인물 안전망(이름 일부 일치). 한일 근현대사의 가해 인물·임진왜란 침략 인물 등.
const DENY_NAMES = [
  // 한국 침략·식민 지배와 얽힌 인물
  '도요토미', '히데요시', '가토 기요마사', '고니시', '이토 히로부미', '도조', '히로히토', '진구 황후',
  // 막부 말기·메이지 유신 인물(정한론·울릉도 개척 계획 등과 얽혀 초등 대상 게임에 맞지 않음)
  '사카모토 료마', '사이고 다카모리', '요시다 쇼인', '가쓰 가이슈',
  // 20세기 이후 인물
  '히틀러', '무솔리니', '스탈린', '마오쩌둥',
  // 종교 창시자·성직자 (BRIEF 제외 규칙)
  '예수', '석가모니', '부처', '무함마드', '모세', '공자', '노자', '교황',
];
// 3D 생성·리깅 규칙(BRIEF 6장): 무릎 아래로 내려오는 옷, 어깨 아래로 내려오는 머리, 가슴까지 오는 수염, 늘어지는 망토, 손에 든 물건
const LOOK_BANNED = [
  [/\b(knee|calf|mid-calf|shin)-length (tunic|coat|robe|dress|skirt|gown|surcoat|kimono|jacket|apron|cloak|cape|vest)\b/, '무릎까지 오는 웃옷·치마'],
  [/\b(tunic|coat|robe|skirt|surcoat|kimono|jacket|apron|panels|hem)\b[^,]*\b(ending|reaching|falling|hanging) (at|to|below|past|down to) the (knees?|calf|calves|shins?|ankles?)\b/, '무릎 아래로 내려오는 옷자락'],
  [/\b((shoulder|waist|chest|back)-length|long( flowing| straight| wavy| curly)?) hair\b|\bhair (reaching|falling|flowing|hanging) (to|past|over|down)\b|\bpast the shoulders\b/, '어깨 아래로 내려오는 머리'],
  [/\b(long|flowing) beard\b|\bbeard[^,]*\b(chest|waist|belly|stomach)\b/, '가슴까지 오는 수염'],
  [/\b(capes?|cloaks?)\b/, '망토(“no cape” 금지 문구 말고는 쓸 수 없음)'],
  [/\b(quiver|fan|scabbard|sheath|sword|spear|bow|staff|scroll|banner|flag|shield|wand|torch)\b/, '손에 들거나 매단 무기·도구'],
  [/\b(hanging|dangling|trailing|flowing|streamers?|plume|tall crown|tall hat|horned|wings? (spread )?above)\b/, '늘어지거나 높이 솟는 장식'],
];
const LOOK_ALLOWED = [/\bno capes?\b/g, /\bno cloaks?\b/g, /\bno hanging (sleeves|beads)\b/g, /\bempty hands\b/g];
// 팀 색 포인트(BRIEF 6장): lookPrompt 에 팀 주색 낱말이 하나 이상 들어가야 한다
const TEAM_COLOR_WORD = { kor: /\bred\b/, jpn: /\bindigo-violet\b/, chn: /\bimperial yellow\b/, fra: /\broyal blue\b/, eng: /\brose-pink\b/, ita: /\bpurple\b/, gre: /\bcyan\b/, egy: /\borange\b/ };
// 오너 예시(BRIEF 5.1): "공을 띄워서 오버헤드킥을 하는 순간 엄청난 임팩트와 섬광 후 불꽃 슛" — 이 조합의 슛이 적어도 하나 있어야 한다
const OWNER_EXAMPLE = { element: 'fire', launch: 'overhead', impact: 'flash' };
// 아이 눈높이(BRIEF 1장): 피·죽음을 말하는 낱말은 화면 문구에 쓰지 않는다
const GORE = /피투성이|피가|피를|선혈|유혈|죽여|죽인|죽음|죽었|죽는|살해|목을 베|목을 쳐|베어 죽|시체|해골|학살|처형|참수/;
const PITCH_GREENS = ['#2E7D32', '#4CAF50']; // 잔디 기준색(어두운 곳·밝은 곳)
const MIN_HUE_GAP = 20;       // 팀 주색끼리 색상각 최소 차이(도)
const GREEN_BAND = [70, 170]; // 팀 주색이 들어가면 안 되는 색상각 구간
const MIN_SAT = 0.45;
const MIN_PITCH_DIST = 110;   // 잔디 기준색과의 RGB 거리 하한

// ── 도구 ────────────────────────────────────────────────────────────────────
const errors = [];
const err = (where, msg) => errors.push(`[${where}] ${msg}`);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isInt = (v) => Number.isInteger(v);
const HEX = /^#[0-9A-Fa-f]{6}$/;
const SNAKE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const HANGUL = /[\uAC00-\uD7A3]/;
const PLACEHOLDER = /TODO|TBD|FIXME|placeholder|lorem|\?\?\?|미정|추후 작성/i;
const sameKeys = (where, obj, keys) => {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) { err(where, '객체가 아님'); return false; }
  const got = Object.keys(obj);
  for (const k of keys) if (!got.includes(k)) err(where, `필드 없음: ${k}`);
  for (const k of got) if (!keys.includes(k)) err(where, `정의되지 않은 필드: ${k}`);
  return true;
};
// 문장 수: 마침표·느낌표·물음표 뒤에 공백이나 끝이 오는 곳만 센다(소수점 2.6 은 세지 않음).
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
const rgbDist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const inRange = (v, [lo, hi]) => typeof v === 'number' && v >= lo && v <= hi;
const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});

// ── 읽기 ────────────────────────────────────────────────────────────────────
let data;
try {
  const raw = fs.readFileSync(file);
  if (raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) err('file', 'UTF-8 BOM 이 있음');
  const text = raw.toString('utf8');
  if (text.includes('\uFFFD')) err('file', '깨진 UTF-8 문자가 있음');
  if (PLACEHOLDER.test(text)) err('file', `자리 표시 문구가 있음: ${text.match(PLACEHOLDER)[0]}`);
  data = JSON.parse(text);
} catch (e) {
  console.error(`로스터를 읽지 못함: ${file}\n${e.message}`);
  process.exit(1);
}
sameKeys('root', data, ['teams', 'heroes', 'specials', 'summons']);
for (const k of ['teams', 'heroes', 'specials', 'summons']) if (!Array.isArray(data[k])) { console.error(`root.${k} 가 배열이 아님`); process.exit(1); }
const { teams, heroes, specials, summons } = data;

const uniq = (where, list) => {
  const seen = new Set();
  for (const x of list) {
    if (!isStr(x.id) || !SNAKE.test(x.id)) err(where, `id 가 snake_case 가 아님: ${JSON.stringify(x.id)}`);
    if (seen.has(x.id)) err(where, `id 중복: ${x.id}`);
    seen.add(x.id);
  }
  return new Map(list.map((x) => [x.id, x]));
};
const teamById = uniq('teams', teams);
const heroById = uniq('heroes', heroes);
const specialById = uniq('specials', specials);
const summonById = uniq('summons', summons);

// ── 팀 ──────────────────────────────────────────────────────────────────────
if (teams.length !== TEAM_IDS.length) err('teams', `팀 수가 ${TEAM_IDS.length} 이 아님: ${teams.length}`);
for (const id of TEAM_IDS) if (!teamById.has(id)) err('teams', `팀 없음: ${id}`);
for (const t of teams) {
  const w = `team ${t.id}`;
  sameKeys(w, t, ['id', 'name', 'nameEn', 'colors', 'flagDesc', 'motto', 'homePitch', 'captain', 'lineup']);
  if (!TEAM_IDS.includes(t.id)) err(w, '허용되지 않은 팀 id');
  for (const k of ['name', 'flagDesc', 'motto']) if (!isStr(t[k]) || !HANGUL.test(t[k])) err(w, `${k} 가 비었거나 한국어가 아님`);
  if (!isStr(t.nameEn) || !/^[A-Z][A-Z ]*$/.test(t.nameEn)) err(w, 'nameEn 은 영문 대문자여야 함');
  if (sameKeys(`${w}.colors`, t.colors, ['primary', 'secondary', 'accent'])) {
    for (const k of ['primary', 'secondary', 'accent']) if (!HEX.test(t.colors[k] || '')) err(w, `colors.${k} 가 #RRGGBB 가 아님`);
  }
  if (!PITCHES.includes(t.homePitch)) err(w, `homePitch 가 경기장 id 가 아님: ${t.homePitch}`);
  if (!Array.isArray(t.lineup) || t.lineup.length !== 5) { err(w, 'lineup 은 5명이어야 함'); continue; }
  if (new Set(t.lineup).size !== 5) err(w, 'lineup 에 중복');
  t.lineup.forEach((hid, i) => {
    const h = heroById.get(hid);
    if (!h) return err(w, `lineup 의 영웅 없음: ${hid}`);
    if (h.team !== t.id) err(w, `lineup 의 ${hid} 는 다른 팀(${h.team}) 소속`);
    if (h.role !== LINEUP_ROLES[i]) err(w, `lineup[${i}] 은 ${LINEUP_ROLES[i]} 여야 하는데 ${hid} 는 ${h.role}`);
  });
  const members = heroes.filter((h) => h.team === t.id);
  if (members.length !== 5) err(w, `소속 영웅이 5명이 아님: ${members.length}`);
  for (const h of members) if (!t.lineup.includes(h.id)) err(w, `소속 영웅 ${h.id} 가 lineup 에 없음`);
  const roleCount = count(members, (h) => h.role);
  for (const [r, n] of [['GK', 1], ['DF', 1], ['MF', 1], ['FW', 2]]) if ((roleCount[r] || 0) !== n) err(w, `${r} 는 ${n}명이어야 함: ${roleCount[r] || 0}`);
  if (!t.lineup.includes(t.captain)) err(w, `captain ${t.captain} 이 lineup 에 없음`);
  const req = REQUIRED[t.id];
  if (req) {
    for (const n of req.members) if (!members.some((h) => h.name === n)) err(w, `필수 영웅 없음: ${n}`);
    if (heroById.get(t.captain)?.name !== req.captain) err(w, `주장은 ${req.captain} 이어야 함`);
  }
}
// 팀 색: 서로 다른 색상각 8개, 잔디 위에서 잘 보일 것
const prim = teams.filter((t) => HEX.test(t.colors?.primary || '')).map((t) => ({ id: t.id, hex: t.colors.primary, ...hsv(t.colors.primary) }));
for (const p of prim) {
  if (p.s < MIN_SAT) err(`team ${p.id}`, `주색 채도가 낮아 색상 구분이 안 됨 (${p.s.toFixed(2)})`);
  if (p.h >= GREEN_BAND[0] && p.h <= GREEN_BAND[1]) err(`team ${p.id}`, `주색이 잔디와 같은 초록 계열 (색상각 ${p.h.toFixed(0)}°)`);
  for (const g of PITCH_GREENS) if (rgbDist(p.hex, g) < MIN_PITCH_DIST) err(`team ${p.id}`, `주색이 잔디색 ${g} 와 너무 가까움`);
}
for (let i = 0; i < prim.length; i++) for (let j = i + 1; j < prim.length; j++) {
  const gap = hueGap(prim[i].h, prim[j].h);
  if (gap < MIN_HUE_GAP) err('teams', `${prim[i].id} 와 ${prim[j].id} 의 주색 색상각 차이가 ${gap.toFixed(1)}° (최소 ${MIN_HUE_GAP}°)`);
}

// ── 영웅 ────────────────────────────────────────────────────────────────────
for (const id of Object.keys(LOOK)) if (!heroes.some((h) => h.id === id)) err('look_prompts.json', `없는 영웅의 프롬프트: ${id}`);
if (heroes.length !== TEAM_IDS.length * 5) err('heroes', `영웅 수가 ${TEAM_IDS.length * 5} 이 아님: ${heroes.length}`);
const captainIds = new Set(teams.map((t) => t.captain));
const slotOwner = new Map(); // specialId → "heroId.slot"
for (const h of heroes) {
  const w = `hero ${h.id}`;
  sameKeys(w, h, ['id', 'name', 'nameEn', 'team', 'role', 'era', 'title', 'bio', 'stats', 'height', 'build', 'look', 'voice', 'specials', 'atkStyle']);
  for (const k of ['name', 'era', 'title', 'bio', 'look']) if (!isStr(h[k]) || !HANGUL.test(h[k])) err(w, `${k} 가 비었거나 한국어가 아님`);
  if (!isStr(h.nameEn) || !/^[\x20-\x7E\u00C0-\u017F]+$/.test(h.nameEn)) err(w, 'nameEn 이 비었거나 로마자가 아님');
  if (isStr(h.era) && !h.era.includes(' · ')) err(w, 'era 는 "시대 · 연대" 꼴이어야 함');
  if (DENY_NAMES.some((n) => String(h.name).includes(n))) err(w, `제외 대상 인물: ${h.name}`);
  if (!teamById.has(h.team)) err(w, `팀 없음: ${h.team}`);
  if (!ROLES.includes(h.role)) err(w, `role 오류: ${h.role}`);
  if (sameKeys(`${w}.stats`, h.stats, STAT_KEYS)) {
    for (const k of STAT_KEYS) if (!isInt(h.stats[k]) || h.stats[k] < 1 || h.stats[k] > 10) err(w, `stats.${k} 는 1–10 정수여야 함: ${h.stats[k]}`);
    const sum = STAT_KEYS.reduce((a, k) => a + (h.stats[k] || 0), 0);
    if (!inRange(sum, STAT_SUM)) err(w, `능력치 합이 ${STAT_SUM.join('–')} 밖: ${sum}`);
    const key = ROLE_KEY_STAT[h.role];
    if (key && h.stats[key] < 8) err(w, `${h.role} 인데 ${key} 가 8 미만: ${h.stats[key]}`);
    if (captainIds.has(h.id)) {
      if (sum < CAPTAIN_MIN_SUM) err(w, `주장의 능력치 합이 ${CAPTAIN_MIN_SUM} 미만: ${sum}`);
      const mates = heroes.filter((x) => x.team === h.team && x.id !== h.id && x.stats);
      for (const m of mates) if (STAT_KEYS.reduce((a, k) => a + (m.stats[k] || 0), 0) > sum) err(w, `주장보다 능력치 합이 큰 팀원: ${m.id}`);
    }
  }
  if (!inRange(h.height, [1.6, 2.0])) err(w, `height 가 1.6–2.0 밖: ${h.height}`);
  if (!BUILDS.includes(h.build)) err(w, `build 오류: ${h.build}`);
  if (!ATK_STYLES.includes(h.atkStyle)) err(w, `atkStyle 오류: ${h.atkStyle}`);
  if (isStr(h.look) && !inRange(sentences(h.look), [3, 4])) err(w, `look 은 3–4문장이어야 함: ${sentences(h.look)}`);
  if (isStr(h.bio) && !inRange(sentences(h.bio), [1, 2])) err(w, `bio 는 1–2문장이어야 함: ${sentences(h.bio)}`);
  if (!isStr(LOOK[h.id]) || !/^[\x20-\x7E]+$/.test(LOOK[h.id])) err(w, 'lookPrompt 는 영어(ASCII)여야 함');
  else {
    const p = LOOK[h.id].toLowerCase();
    if (!p.includes('empty hands')) err(w, 'lookPrompt 에 "empty hands" 가 없음');
    if (!p.includes('legs clearly separated')) err(w, 'lookPrompt 에 "legs clearly separated" 가 없음');
    if (!/\b(trousers|breeches)\b/.test(p)) err(w, 'lookPrompt 에 바지(trousers/breeches)가 없음');
    if (!/\bboots\b/.test(p)) err(w, 'lookPrompt 에 장화(boots)가 없음');
    if (!/\bno (long )?(cape|coat tails|robe)\b/.test(p) || !/\bno long (skirt|coat tails|robe)\b/.test(p)) err(w, 'lookPrompt 에 긴 망토·치마 금지 문구가 없음');
    const bad = p.match(/\b(standing|running|kicking|jumping|pose|posing|holding|wielding|carrying|background|scene|anime|cartoon|render|illustration|photoreal\w*|cinematic|low[- ]poly|3d|ankle-length|floor-length)\b/);
    if (bad) err(w, `lookPrompt 에 자세·배경·화풍·금지 복식 낱말: ${bad[0]}`);
    if (p.length < 200) err(w, `lookPrompt 가 너무 짧음 (${p.length}자)`);
    const q = LOOK_ALLOWED.reduce((acc, re) => acc.replace(re, ' '), p);
    for (const [re, what] of LOOK_BANNED) { const m = q.match(re); if (m) err(w, `lookPrompt 가 3D 생성 규칙을 어김 (${what}): "${m[0]}"`); }
    if (/\b(mantle|hood collar|fur hood|pelt)\b/.test(q) && !/covering only the (shoulders|shoulders and upper back)\b/.test(q)) err(w, 'lookPrompt 의 어깨 덮개·두건은 "covering only the shoulders" 로 길이를 묶어야 함');
    if (TEAM_COLOR_WORD[h.team] && !TEAM_COLOR_WORD[h.team].test(q)) err(w, `lookPrompt 에 팀 색 낱말이 없음: ${TEAM_COLOR_WORD[h.team]}`);
  }
  for (const k of ['bio', 'title', 'look']) if (isStr(h[k]) && GORE.test(h[k])) err(w, `${k} 에 피·죽음 낱말: ${h[k].match(GORE)[0]}`);
  if (h.voice) for (const k of ['shout', 'goal', 'hit']) if (isStr(h.voice[k]) && GORE.test(h.voice[k])) err(w, `voice.${k} 에 피·죽음 낱말: ${h.voice[k].match(GORE)[0]}`);
  if (sameKeys(`${w}.voice`, h.voice, ['shout', 'goal', 'hit'])) for (const k of ['shout', 'goal', 'hit']) if (!isStr(h.voice[k]) || !HANGUL.test(h.voice[k])) err(w, `voice.${k} 가 비었거나 한국어가 아님`);
  if (sameKeys(`${w}.specials`, h.specials, KINDS)) {
    const want = new Set(SLOTS_BY_ROLE[h.role] || []);
    if (captainIds.has(h.id)) want.add('ultimate');
    for (const k of KINDS) {
      const sid = h.specials[k];
      if (want.has(k)) {
        const s = specialById.get(sid);
        if (!s) { err(w, `specials.${k} 가 없거나 없는 필살기를 가리킴: ${sid}`); continue; }
        if (s.hero !== h.id) err(w, `specials.${k} = ${sid} 의 hero 가 ${s.hero}`);
        if (s.kind !== k) err(w, `specials.${k} = ${sid} 의 kind 가 ${s.kind}`);
        if (slotOwner.has(sid)) err(w, `필살기 ${sid} 가 두 군데서 쓰임 (${slotOwner.get(sid)})`);
        slotOwner.set(sid, `${h.id}.${k}`);
      } else if (sid !== null) err(w, `${h.role}${captainIds.has(h.id) ? '(주장)' : ''} 은 specials.${k} 가 null 이어야 함: ${sid}`);
    }
  }
}
for (const c of captainIds) if (heroById.get(c)?.role === 'GK') err(`hero ${c}`, '주장이 골키퍼면 궁극기(슛)를 쓸 수 없음');

// ── 필살기 ──────────────────────────────────────────────────────────────────
const expectSpecials = heroes.reduce((n, h) => n + (SLOTS_BY_ROLE[h.role] || []).length + (captainIds.has(h.id) ? 1 : 0), 0);
if (specials.length !== expectSpecials) err('specials', `필살기 수가 ${expectSpecials} 이 아님: ${specials.length}`);
const nameSeen = new Set();
for (const s of specials) {
  const w = `special ${s.id}`;
  sameKeys(w, s, ['id', 'hero', 'name', 'nameEn', 'kind', 'archetype', 'element', 'cost', 'power', 'quote', 'summon', 'desc', 'fx', 'choreo']);
  for (const k of ['name', 'quote', 'desc']) if (!isStr(s[k]) || !HANGUL.test(s[k])) err(w, `${k} 가 비었거나 한국어가 아님`);
  if (!isStr(s.nameEn) || !/^[\x20-\x7E\u00C0-\u017F]+$/.test(s.nameEn)) err(w, 'nameEn 이 비었거나 로마자가 아님');
  if (nameSeen.has(s.name)) err(w, `기술 이름 중복: ${s.name}`);
  nameSeen.add(s.name);
  const h = heroById.get(s.hero);
  if (!h) err(w, `hero 없음: ${s.hero}`);
  if (!slotOwner.has(s.id)) err(w, '어느 영웅의 specials 에도 연결되지 않음');
  if (!KINDS.includes(s.kind)) { err(w, `kind 오류: ${s.kind}`); continue; }
  if (!ARCH[s.kind].includes(s.archetype)) err(w, `${s.kind} 에 없는 archetype: ${s.archetype}`);
  if (!ELEMENTS.includes(s.element)) err(w, `element 오류: ${s.element}`);
  const cost = s.kind === 'ultimate' ? 3 : 1;
  if (s.cost !== cost) err(w, `${s.kind} 의 cost 는 ${cost} 이어야 함: ${s.cost}`);
  if (!isInt(s.power) || !inRange(s.power, [40, 100])) err(w, `power 는 40–100 정수여야 함: ${s.power}`);
  const range = s.kind === 'shot' ? SHOT_POWER[h?.role] : KIND_POWER[s.kind];
  if (!range) err(w, `${h?.role} 은 ${s.kind} 를 가질 수 없음`);
  else if (!inRange(s.power, range)) err(w, `${h.role} ${s.kind} 의 power 는 ${range.join('–')} 이어야 함: ${s.power}`);
  if (isStr(s.desc) && sentences(s.desc) !== 2) err(w, `desc 는 2문장이어야 함: ${sentences(s.desc)}`);
  for (const t of [s.name, s.quote, s.desc, s.fx?.motif, s.choreo?.beat]) if (isStr(t) && GORE.test(t)) err(w, `화면 문구에 피·죽음 낱말: ${t.match(GORE)[0]}`);
  if (s.summon !== null) {
    const sm = summonById.get(s.summon);
    if (!sm) err(w, `summon 없음: ${s.summon}`);
    else if (!Array.isArray(sm.usedBy) || !sm.usedBy.includes(s.id)) err(w, `summon ${s.summon} 의 usedBy 에 이 필살기가 없음`);
  }
  if (s.kind === 'ultimate') {
    if (s.summon === null) err(w, '궁극기에는 소환물이 있어야 함');
    if (h && !captainIds.has(h.id)) err(w, '주장이 아닌 영웅의 궁극기');
    const own = h && specialById.get(h.specials?.shot);
    if (own && own.archetype === s.archetype) err(w, `궁극기 원형이 자기 필살 슛과 같음: ${s.archetype}`);
  }
  if (sameKeys(`${w}.fx`, s.fx, ['color', 'color2', 'motif'])) {
    for (const k of ['color', 'color2']) if (!HEX.test(s.fx[k] || '')) err(w, `fx.${k} 가 #RRGGBB 가 아님`);
    if (!isStr(s.fx.motif) || !HANGUL.test(s.fx.motif)) err(w, 'fx.motif 가 비었거나 한국어가 아님');
  }
  const shotLike = s.kind === 'shot' || s.kind === 'ultimate';
  const cKeys = [...(shotLike ? ['launch'] : s.kind === 'save' ? ['guard'] : []), 'impact', 'camera', 'beat'];
  if (sameKeys(`${w}.choreo`, s.choreo, cKeys)) {
    const c = s.choreo;
    if (shotLike && !LAUNCHES.includes(c.launch)) err(w, `choreo.launch 오류: ${c.launch}`);
    if (s.kind === 'save' && !GUARDS.includes(c.guard)) err(w, `choreo.guard 오류: ${c.guard}`);
    if (!IMPACTS.includes(c.impact)) err(w, `choreo.impact 오류: ${c.impact}`);
    if (!CAMERAS.includes(c.camera)) err(w, `choreo.camera 오류: ${c.camera}`);
    if (!isStr(c.beat) || !HANGUL.test(c.beat) || sentences(c.beat) !== 1) err(w, 'choreo.beat 는 한국어 한 문장이어야 함');
    if (c.launch === 'summon' && s.summon === null) err(w, 'launch 가 summon 인데 소환물이 없음');
    if (s.kind === 'save' && (s.archetype === 'time') !== (c.guard === 'timestop')) err(w, 'time 원형과 timestop 방어 동작은 짝이어야 함');
  }
}
// 원형·원소 분포
const usage = {};
for (const k of ['shot', 'dribble', 'defense', 'save', 'ultimate']) usage[k] = count(specials.filter((s) => s.kind === k), (s) => s.archetype);
for (const k of ['shot', 'dribble', 'defense', 'save']) for (const a of ARCH[k]) if ((usage[k][a] || 0) < 2) err('specials', `${k}/${a} 원형이 2번 미만 쓰임: ${usage[k][a] || 0}`);
const elemUse = count(specials, (s) => s.element);
for (const e of ELEMENTS) if ((elemUse[e] || 0) < 2) err('specials', `원소 ${e} 가 2번 미만 쓰임: ${elemUse[e] || 0}`);
// 연출 분포 (BRIEF 5.1): 발동 동작 11종 각 2회 이상, 조합 중복 없음, 팀 안에서 발동 동작이 겹치지 않음
const shotLikes = specials.filter((s) => (s.kind === 'shot' || s.kind === 'ultimate') && s.choreo);
const saves = specials.filter((s) => s.kind === 'save' && s.choreo);
const launchUse = count(shotLikes, (s) => s.choreo.launch);
const guardUse = count(saves, (s) => s.choreo.guard);
for (const l of LAUNCHES) if ((launchUse[l] || 0) < 2) err('choreo', `발동 동작 ${l} 이 2번 미만 쓰임: ${launchUse[l] || 0}`);
// 방어 동작 6종을 각 2회 쓰려면 세이브가 12개 이상 있어야 한다. 그보다 적으면(8팀 = 세이브 8개) 각 1회 이상만 요구한다.
const guardMin = saves.length >= GUARDS.length * 2 ? 2 : 1;
for (const g of GUARDS) if ((guardUse[g] || 0) < guardMin) err('choreo', `방어 동작 ${g} 이 ${guardMin}번 미만 쓰임: ${guardUse[g] || 0}`);
const comboSeen = new Map();
for (const s of [...shotLikes, ...saves]) {
  const key = `${s.kind === 'save' ? 'save' : 'shot'}:${s.archetype}/${s.element}/${s.choreo.launch || s.choreo.guard}`;
  if (comboSeen.has(key)) err('choreo', `(원형, 원소, 동작) 조합이 겹침: ${key} — ${comboSeen.get(key)} 와 ${s.id}`);
  comboSeen.set(key, s.id);
}
for (const t of teams) {
  const ls = shotLikes.filter((s) => heroById.get(s.hero)?.team === t.id).map((s) => s.choreo.launch);
  if (new Set(ls).size !== ls.length) err(`team ${t.id}`, `팀 안에서 슛·궁극기의 발동 동작이 겹침: ${ls.join(', ')}`);
}
const impactUse = count(specials.filter((s) => s.choreo), (s) => s.choreo.impact);
const cameraUse = count(specials.filter((s) => s.choreo), (s) => s.choreo.camera);
for (const i of IMPACTS) if ((impactUse[i] || 0) < 2) err('choreo', `임팩트 ${i} 가 2번 미만 쓰임`);
for (const c of CAMERAS) if ((cameraUse[c] || 0) < 2) err('choreo', `카메라 ${c} 가 2번 미만 쓰임`);
// 팀 안에서 필살 슛 원형이 겹치지 않아야 팀 색깔이 산다
for (const t of teams) {
  const shots = specials.filter((s) => s.kind === 'shot' && heroById.get(s.hero)?.team === t.id).map((s) => s.archetype);
  if (new Set(shots).size !== shots.length) err(`team ${t.id}`, `팀 안에서 필살 슛 원형이 겹침: ${shots.join(', ')}`);
  const cap = heroById.get(t.captain);
  const ult = cap && specialById.get(cap.specials?.ultimate);
  if (!ult) err(`team ${t.id}`, '주장의 궁극기가 없음');
  else if (!ult.summon) err(`team ${t.id}`, '주장 궁극기에 소환물이 없음');
}

// 시간 정지 세이브는 위치·역동작을 무시하므로 power 를 다른 세이브 평균보다 5–10 낮게 준다 (GDD 9.8)
{
  const all = specials.filter((s) => s.kind === 'save' && isInt(s.power));
  const others = all.filter((s) => s.archetype !== 'time');
  const mean = others.reduce((a, s) => a + s.power, 0) / (others.length || 1);
  for (const s of all.filter((x) => x.archetype === 'time')) {
    const gap = mean - s.power;
    if (gap < TIME_SAVE_GAP[0] || gap > TIME_SAVE_GAP[1]) err(`special ${s.id}`, `시간 정지 세이브는 다른 세이브 평균(${mean.toFixed(1)})보다 ${TIME_SAVE_GAP.join('–')} 낮아야 함: ${s.power}`);
  }
}
// 오너 예시 조합 (BRIEF 5.1)
if (!shotLikes.some((s) => s.element === OWNER_EXAMPLE.element && s.choreo.launch === OWNER_EXAMPLE.launch && s.choreo.impact === OWNER_EXAMPLE.impact)) {
  err('choreo', `오너 예시(불 원소 + overhead 발동 + flash 임팩트) 슛이 하나도 없음`);
}
// 팀 균형: 어느 팀도 능력치 합·종류별 위력 합에서 다른 팀보다 5% 넘게 앞서지 않는다
const teamSums = teams.map((t) => {
  const hs = heroes.filter((h) => h.team === t.id);
  const sp = specials.filter((s) => heroById.get(s.hero)?.team === t.id);
  const by = (k) => sp.filter((s) => s.kind === k).reduce((a, s) => a + (s.power || 0), 0);
  return {
    id: t.id,
    stats: hs.reduce((a, h) => a + STAT_KEYS.reduce((b, k) => b + (h.stats?.[k] || 0), 0), 0),
    shot: by('shot'), dribble: by('dribble'), defense: by('defense'),
    power: sp.reduce((a, s) => a + (s.power || 0), 0),
  };
});
for (const key of ['stats', 'shot', 'dribble', 'defense', 'power']) {
  const vals = teamSums.map((x) => x[key]);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo <= 0 || hi / lo > TEAM_BALANCE_MAX) err('balance', `팀별 ${key} 합의 차이가 ${Math.round((TEAM_BALANCE_MAX - 1) * 100)}% 를 넘음: ${teamSums.map((x) => `${x.id} ${x[key]}`).join(' · ')}`);
}
// 기술 이름이 서로 헷갈리지 않게: 띄어쓰기를 뺀 이름이 같거나, 한쪽이 다른 쪽을 통째로 품으면 안 된다
{
  const norm = specials.map((s) => ({ id: s.id, n: String(s.name).replace(/\s+/g, '') }));
  for (let i = 0; i < norm.length; i++) for (let j = i + 1; j < norm.length; j++) {
    const a = norm[i].n, b = norm[j].n;
    if (a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a))) err('specials', `기술 이름이 너무 비슷함: ${norm[i].id} "${a}" / ${norm[j].id} "${b}"`);
  }
}

// ── 소환물 ──────────────────────────────────────────────────────────────────
if (!inRange(summons.length, SUMMON_COUNT)) err('summons', `소환물 수가 ${SUMMON_COUNT.join('–')} 밖: ${summons.length}`);
for (const sm of summons) {
  const w = `summon ${sm.id}`;
  sameKeys(w, sm, ['id', 'name', 'usedBy', 'modelDesc']);
  if (!isStr(sm.name) || !HANGUL.test(sm.name)) err(w, 'name 이 비었거나 한국어가 아님');
  if (!Array.isArray(sm.usedBy) || sm.usedBy.length === 0) { err(w, 'usedBy 가 비어 있음'); continue; }
  if (new Set(sm.usedBy).size !== sm.usedBy.length) err(w, 'usedBy 에 중복');
  for (const sid of sm.usedBy) {
    const s = specialById.get(sid);
    if (!s) err(w, `usedBy 의 필살기 없음: ${sid}`);
    else if (s.summon !== sm.id) err(w, `usedBy 의 ${sid} 는 summon 이 ${s.summon}`);
  }
  if (!isStr(sm.modelDesc) || !HANGUL.test(sm.modelDesc)) err(w, 'modelDesc 가 비었거나 한국어가 아님');
  else {
    if (!inRange(sentences(sm.modelDesc), [3, 5])) err(w, `modelDesc 는 3–5문장이어야 함: ${sentences(sm.modelDesc)}`);
    if (!/\d(\.\d+)?\s?m(?![a-zA-Z])/.test(sm.modelDesc)) err(w, 'modelDesc 에 m 단위 크기가 없음');
  }
}

// ── 결과 ────────────────────────────────────────────────────────────────────
const line = (obj, keys) => keys.map((k) => `${k} ${obj[k] || 0}`).join(' · ');
console.log(`로스터: ${path.relative(process.cwd(), file) || file}`);
console.log(`팀 ${teams.length} · 영웅 ${heroes.length} · 필살기 ${specials.length} · 소환물 ${summons.length}`);
for (const k of ['shot', 'dribble', 'defense', 'save', 'ultimate']) console.log(`  ${k.padEnd(8)} ${line(usage[k], ARCH[k])}`);
console.log(`  원소     ${line(elemUse, ELEMENTS)}`);
console.log(`  발동     ${line(launchUse, LAUNCHES)}`);
console.log(`  방어     ${line(guardUse, GUARDS)}  (세이브 ${saves.length}개 → 종류마다 최소 ${guardMin}회)`);
console.log(`  임팩트   ${line(impactUse, IMPACTS)}`);
console.log(`  카메라   ${line(cameraUse, CAMERAS)}`);
console.log(`  팀 주색  ${prim.map((p) => `${p.id} ${p.hex} ${p.h.toFixed(0)}°`).join(' · ')}`);
console.log(`  팀 합계  ${teamSums.map((x) => `${x.id} 능력치 ${x.stats}/위력 ${x.power}`).join(' · ')}`);
if (errors.length) {
  console.error(`\n실패: 규칙 위반 ${errors.length}건`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n통과: 모든 규칙을 만족합니다.');
